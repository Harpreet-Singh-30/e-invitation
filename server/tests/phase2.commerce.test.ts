import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { Server } from 'node:http';
import {
  CampaignStatus,
  DiscountType,
  EntitlementStatus,
  PromoTargetScope,
  StackingPolicy,
  TaxMode,
} from '@prisma/client';
import { resetEnvCacheForTests } from '../src/config/env';
import { generateAccessToken } from '../src/lib/jwt';
import { computePricingQuote } from '../src/modules/pricing/pricingEngine';
import {
  createRazorpayOrder,
  processRazorpayWebhookEvent,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../src/modules/checkout/razorpayGateway';

const STRONG_ACCESS = 'A1_test_access_secret_key_with_more_than_32_characters_0123456789';
const STRONG_REFRESH = 'B2_test_refresh_secret_key_with_more_than_32_characters_9876543210';
const TEST_WEBHOOK_SECRET = 'rzp_test_webhook_secret_0123456789abcdef';
const TEST_KEY_SECRET = 'rzp_test_key_secret_0123456789abcdef';

let server: Server;
let baseUrl: string;

function makeStubPricingDb(overrides?: {
  basePriceMinor?: number;
  promoDiscountType?: DiscountType;
  promoDiscountValue?: number;
  availableCreditMinor?: number;
  totalCreatedMinor?: number;
  totalRefundedMinor?: number;
  lateralSwapsUsed?: number;
  maxLateralSwapsAllowed?: number;
  entitlement?: { id: string; status: EntitlementStatus; shortfallMinor: number } | null;
  campaigns?: any[];
  coupon?: any | null;
}) {
  const settingsMap: Record<string, unknown> = {
    'tax.gst_sac_code': '997331',
    'tax.gst_rate_bps': 1800,
    'tax.default_mode': TaxMode.TAX_INCLUSIVE,
    'credits.free_lateral_swap_allowance': 2,
    'credits.post_allowance_switch_fee_minor': 14900,
  };

  return {
    platformSetting: {
      findUnique: async ({ where }: any) =>
        where?.key in settingsMap ? { key: where.key, valueJson: settingsMap[where.key] } : null,
      findMany: async ({ where }: any) => {
        const keys: string[] = where?.key?.in || [];
        return keys
          .filter((k) => k in settingsMap)
          .map((key) => ({ key, valueJson: settingsMap[key] }));
      },
    },
    invitation: {
      findFirst: async () => ({
        id: '11111111-1111-4111-8111-111111111111',
        userId: '22222222-2222-4222-8222-222222222222',
        creditAccount: {
          currency: 'INR',
          availableCreditMinor: overrides?.availableCreditMinor ?? 0,
          totalCreatedMinor: overrides?.totalCreatedMinor ?? (overrides?.availableCreditMinor ?? 0),
          totalRefundedMinor: overrides?.totalRefundedMinor ?? 0,
          lateralSwapsUsed: overrides?.lateralSwapsUsed ?? 0,
          maxLateralSwapsAllowed: overrides?.maxLateralSwapsAllowed ?? 2,
        },
      }),
    },
    theme: {
      findFirst: async () => ({
        id: '33333333-3333-4333-8333-333333333333',
        name: 'Royal Maroon Velvet',
        slug: 'royal-maroon',
        primaryContentTypeId: '44444444-4444-4444-8444-444444444444',
        pricing: [
          {
            currency: 'INR',
            isActive: true,
            basePriceMinor: overrides?.basePriceMinor ?? 199900,
            promoDiscountType: overrides?.promoDiscountType ?? DiscountType.NONE,
            promoDiscountValue: overrides?.promoDiscountValue ?? 0,
            promoStartsAt: null,
            promoEndsAt: null,
            isCouponEligible: true,
          },
        ],
        entityTerms: [{ termId: '55555555-5555-4555-8555-555555555555' }],
      }),
    },
    invitationEntitlement: {
      findFirst: async () => overrides?.entitlement ?? null,
    },
    promotionCampaign: {
      findMany: async () => overrides?.campaigns ?? [],
    },
    couponCode: {
      findUnique: async () => overrides?.coupon ?? null,
    },
    couponRedemption: {
      count: async () => 0,
    },
  } as any;
}

before(async () => {
  process.env.NODE_ENV = 'test';
  process.env.SKIP_DOTENV = '1';
  process.env.JWT_SECRET = STRONG_ACCESS;
  process.env.JWT_REFRESH_SECRET = STRONG_REFRESH;
  process.env.CORS_ORIGIN = 'https://invitehub.example';
  process.env.RAZORPAY_WEBHOOK_SECRET = TEST_WEBHOOK_SECRET;
  process.env.RAZORPAY_KEY_SECRET = TEST_KEY_SECRET;
  resetEnvCacheForTests();

  const { createApp } = await import('../src/index');
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        throw new Error('Failed to bind ephemeral HTTP test server');
      }
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    if (!server) return resolve();
    server.close((err) => (err ? reject(err) : resolve()));
  });
});

test('PricingEngine quotes ALREADY_OWNED, blocks unpaid FREE_TIER_DISABLED, and quotes BALANCE_SETTLEMENT cleanly', async () => {
  const ownedQuote = await computePricingQuote(
    makeStubPricingDb({
      entitlement: { id: 'ent-1', status: EntitlementStatus.ACTIVE, shortfallMinor: 0 },
    }),
    {
      userId: '22222222-2222-4222-8222-222222222222',
      invitationId: '11111111-1111-4111-8111-111111111111',
      themeId: '33333333-3333-4333-8333-333333333333',
    }
  );
  assert.equal(ownedQuote.action, 'ALREADY_OWNED');
  assert.equal(ownedQuote.requiresOrderPayment, false);
  assert.equal(ownedQuote.totalPayableMinor, 0);

  await assert.rejects(
    () =>
      computePricingQuote(makeStubPricingDb({ basePriceMinor: 0 }), {
        userId: '22222222-2222-4222-8222-222222222222',
        invitationId: '11111111-1111-4111-8111-111111111111',
        themeId: '33333333-3333-4333-8333-333333333333',
      }),
    (err: any) => err?.code === 'FREE_TIER_DISABLED'
  );

  const balanceQuote = await computePricingQuote(
    makeStubPricingDb({
      entitlement: { id: 'ent-2', status: EntitlementStatus.SUSPENDED_BALANCE_DUE, shortfallMinor: 59000 },
    }),
    {
      userId: '22222222-2222-4222-8222-222222222222',
      invitationId: '11111111-1111-4111-8111-111111111111',
      themeId: '33333333-3333-4333-8333-333333333333',
    }
  );
  assert.equal(balanceQuote.action, 'BALANCE_SETTLEMENT');
  assert.equal(balanceQuote.requiresOrderPayment, true);
  assert.equal(balanceQuote.totalPayableMinor, 59000);
  assert.equal(balanceQuote.taxableAmountMinor + balanceQuote.taxInvoiceMinor, 59000);
});

test('PricingEngine stacks template promo + OVERRIDE_PRICE campaign + credit upgrade + lateral swap allowance', async () => {
  // Initial purchase: base 200000 - 10% promo (20000) -> 180000, overridden to 149900 by campaign
  const initialQuote = await computePricingQuote(
    makeStubPricingDb({
      basePriceMinor: 200000,
      promoDiscountType: DiscountType.PERCENTAGE,
      promoDiscountValue: 1000,
      campaigns: [
        {
          id: 'camp-1',
          name: 'Launch Override',
          status: CampaignStatus.ACTIVE,
          stackingPolicy: StackingPolicy.EXCLUSIVE,
          maxTotalRedemptions: null,
          currentRedemptions: 0,
          reservedRedemptions: 0,
          budgetCapMinor: null,
          budgetUsedMinor: 0,
          reservedBudgetMinor: 0,
          rules: [
            {
              id: 'rule-1',
              name: 'Flat 1499 INR',
              scopeType: PromoTargetScope.ALL_TEMPLATES,
              discountType: DiscountType.OVERRIDE_PRICE,
              discountValue: 149900,
              maxDiscountMinor: null,
              minOrderAmountMinor: null,
              combinableWithTemplatePromo: true,
              combinableWithCoupons: true,
              targets: [],
            },
          ],
        },
      ],
    }),
    {
      userId: '22222222-2222-4222-8222-222222222222',
      invitationId: '11111111-1111-4111-8111-111111111111',
      themeId: '33333333-3333-4333-8333-333333333333',
    }
  );
  assert.equal(initialQuote.action, 'INITIAL_PURCHASE');
  assert.equal(initialQuote.templatePromoDiscountMinor, 20000);
  assert.equal(initialQuote.campaignDiscountMinor, 30100);
  assert.equal(initialQuote.totalPayableMinor, 149900);
  assert.equal(initialQuote.taxableAmountMinor + initialQuote.taxInvoiceMinor, 149900);

  // Upgrade from 149900 available credit to 249900 theme -> pays 100000 delta
  const upgradeQuote = await computePricingQuote(
    makeStubPricingDb({
      basePriceMinor: 249900,
      availableCreditMinor: 149900,
    }),
    {
      userId: '22222222-2222-4222-8222-222222222222',
      invitationId: '11111111-1111-4111-8111-111111111111',
      themeId: '33333333-3333-4333-8333-333333333333',
    }
  );
  assert.equal(upgradeQuote.action, 'TEMPLATE_UPGRADE');
  assert.equal(upgradeQuote.creditAppliedMinor, 149900);
  assert.equal(upgradeQuote.totalPayableMinor, 100000);

  // Free lateral swap when used (1) < max (2)
  const freeSwapQuote = await computePricingQuote(
    makeStubPricingDb({
      basePriceMinor: 129900,
      availableCreditMinor: 149900,
      lateralSwapsUsed: 1,
      maxLateralSwapsAllowed: 2,
    }),
    {
      userId: '22222222-2222-4222-8222-222222222222',
      invitationId: '11111111-1111-4111-8111-111111111111',
      themeId: '33333333-3333-4333-8333-333333333333',
    }
  );
  assert.equal(freeSwapQuote.action, 'FREE_LATERAL_SWAP');
  assert.equal(freeSwapQuote.requiresOrderPayment, false);
  assert.equal(freeSwapQuote.totalPayableMinor, 0);

  // Exhausted lateral swap allowance -> charges post-allowance switch fee (14900)
  const feeSwapQuote = await computePricingQuote(
    makeStubPricingDb({
      basePriceMinor: 129900,
      availableCreditMinor: 149900,
      lateralSwapsUsed: 2,
      maxLateralSwapsAllowed: 2,
    }),
    {
      userId: '22222222-2222-4222-8222-222222222222',
      invitationId: '11111111-1111-4111-8111-111111111111',
      themeId: '33333333-3333-4333-8333-333333333333',
    }
  );
  assert.equal(feeSwapQuote.action, 'LATERAL_SWITCH_FEE');
  assert.equal(feeSwapQuote.requiresOrderPayment, true);
  assert.equal(feeSwapQuote.switchFeeMinor, 14900);
  assert.equal(feeSwapQuote.totalPayableMinor, 14900);
});

test('Razorpay HMAC helpers verify valid signatures and reject forged or duplicate webhooks', async () => {
  const payload = JSON.stringify({
    event: 'payment.captured',
    created_at: 1764240000,
    payload: { payment: { entity: { id: 'pay_test_1', order_id: 'order_rzp_missing' } } },
  });
  const validSig = crypto
    .createHmac('sha256', TEST_WEBHOOK_SECRET)
    .update(payload)
    .digest('hex');

  assert.equal(verifyRazorpayWebhookSignature(payload, validSig, TEST_WEBHOOK_SECRET), true);
  assert.equal(verifyRazorpayWebhookSignature(payload + ' ', validSig, TEST_WEBHOOK_SECRET), false);
  assert.equal(verifyRazorpayWebhookSignature(payload, 'deadbeef', TEST_WEBHOOK_SECRET), false);

  const paySig = crypto
    .createHmac('sha256', TEST_KEY_SECRET)
    .update('order_123|pay_456')
    .digest('hex');
  assert.equal(verifyRazorpayPaymentSignature('order_123', 'pay_456', paySig, TEST_KEY_SECRET), true);
  assert.equal(verifyRazorpayPaymentSignature('order_123', 'pay_tampered', paySig, TEST_KEY_SECRET), false);

  // Deduplication check when WebhookEvent already has processedAt
  const dupResult = await processRazorpayWebhookEvent(
    {
      webhookEvent: {
        findUnique: async () => ({ id: 'wh-1', processedAt: new Date() }),
      },
    } as any,
    {
      rawBody: Buffer.from(payload),
      signature: validSig,
      eventIdHeader: 'evt_duplicate_1',
      webhookSecret: TEST_WEBHOOK_SECRET,
    }
  );
  assert.equal(dupResult.status, 'DUPLICATE_IGNORED');
  assert.equal(dupResult.eventId, 'evt_duplicate_1');
});

test('HTTP checkout/webhook security: deprecated /pay returns 410, bad webhook sig returns 400, simulated capture blocked in production', async () => {
  const hostToken = generateAccessToken({
    userId: '22222222-2222-4222-8222-222222222222',
    email: 'host@example.com',
    role: 'host',
  });

  // Legacy simulated /pay stays removed (410 Gone)
  const legacyRes = await fetch(
    `${baseUrl}/api/host/invitations/11111111-1111-4111-8111-111111111111/pay`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${hostToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ amount: 1 }),
    }
  );
  assert.equal(legacyRes.status, 410);

  // Webhook endpoint rejects invalid signature before DB access (400)
  const badWebhookRes = await fetch(`${baseUrl}/api/webhooks/razorpay`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-razorpay-signature': '0000000000000000000000000000000000000000000000000000000000000000',
    },
    body: JSON.stringify({ event: 'payment.captured' }),
  });
  assert.equal(badWebhookRes.status, 400);
  const badWebhookBody = (await badWebhookRes.json()) as { error: string };
  assert.equal(badWebhookBody.error, 'INVALID_WEBHOOK_SIGNATURE');

  // Simulated capture must fail startup if set in production and stay blocked in production
  const prevNodeEnv = process.env.NODE_ENV;
  const prevSim = process.env.ENABLE_SIMULATED_CHECKOUT;
  const prevSkipRls = process.env.SKIP_RLS_CHECK;
  const prevPepper = process.env.HOUSEHOLD_CODE_PEPPER;
  const prevEncKey = process.env.HOUSEHOLD_CODE_ENCRYPTION_KEY;
  try {
    process.env.NODE_ENV = 'production';
    process.env.SKIP_RLS_CHECK = '1';
    process.env.HOUSEHOLD_CODE_PEPPER = 'prod_pepper_min_16_chars_0123456';
    process.env.HOUSEHOLD_CODE_ENCRYPTION_KEY = 'prod_enc_key_min_32_chars_0123456789abcdef';
    delete process.env.ENABLE_SIMULATED_CHECKOUT;
    resetEnvCacheForTests();
    const { loadEnvConfig } = await import('../src/config/env');
    assert.throws(
      () =>
        loadEnvConfig({
          NODE_ENV: 'production',
          JWT_SECRET: STRONG_ACCESS,
          JWT_REFRESH_SECRET: STRONG_REFRESH,
          CORS_ORIGIN: 'https://invitehub.example',
          ENABLE_SIMULATED_CHECKOUT: 'true',
        }),
      /ENABLE_SIMULATED_CHECKOUT cannot be enabled/
    );

    const prodEnv = loadEnvConfig({
      NODE_ENV: 'production',
      JWT_SECRET: STRONG_ACCESS,
      JWT_REFRESH_SECRET: STRONG_REFRESH,
      CORS_ORIGIN: 'https://invitehub.example',
      HOUSEHOLD_CODE_PEPPER: 'prod_pepper_min_16_chars_0123456',
      HOUSEHOLD_CODE_ENCRYPTION_KEY: 'prod_enc_key_min_32_chars_0123456789abcdef',
    });
    assert.equal(prodEnv.ENABLE_SIMULATED_CHECKOUT, false);

    const { createApp } = await import('../src/index');
    const prodApp = createApp(prodEnv);
    const prodServer = await new Promise<Server>((resolve) => {
      const s = prodApp.listen(0, '127.0.0.1', () => resolve(s));
    });
    try {
      const addr = prodServer.address();
      if (!addr || typeof addr === 'string') throw new Error('Failed to bind prod test server');
      const simBlockedRes = await fetch(
        `http://127.0.0.1:${addr.port}/api/host/invitations/11111111-1111-4111-8111-111111111111/checkout/capture`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${hostToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            paymentId: '66666666-6666-4666-8666-666666666666',
            mode: 'simulated',
          }),
        }
      );
      assert.equal(simBlockedRes.status, 403);
      const simBody = (await simBlockedRes.json()) as { error: string };
      assert.equal(simBody.error, 'SIMULATED_CHECKOUT_DISABLED');
    } finally {
      await new Promise<void>((resolve) => prodServer.close(() => resolve()));
    }
  } finally {
    process.env.NODE_ENV = prevNodeEnv;
    if (prevSim === undefined) {
      delete process.env.ENABLE_SIMULATED_CHECKOUT;
    } else {
      process.env.ENABLE_SIMULATED_CHECKOUT = prevSim;
    }
    if (prevSkipRls === undefined) {
      delete process.env.SKIP_RLS_CHECK;
    } else {
      process.env.SKIP_RLS_CHECK = prevSkipRls;
    }
    if (prevPepper === undefined) {
      delete process.env.HOUSEHOLD_CODE_PEPPER;
    } else {
      process.env.HOUSEHOLD_CODE_PEPPER = prevPepper;
    }
    if (prevEncKey === undefined) {
      delete process.env.HOUSEHOLD_CODE_ENCRYPTION_KEY;
    } else {
      process.env.HOUSEHOLD_CODE_ENCRYPTION_KEY = prevEncKey;
    }
    resetEnvCacheForTests();
  }
});

test('createRazorpayOrder calls Razorpay Orders API with Basic auth and handles error responses', async () => {
  let capturedUrl = '';
  let capturedAuth = '';
  let capturedBody: any = null;

  const created = await createRazorpayOrder({
    keyId: 'rzp_test_123456',
    keySecret: 'secret_abc',
    amountMinor: 149900,
    currency: 'inr',
    receipt: 'ORD-1234567890123456789012345678901234567890-EXTRA',
    notes: { orderId: 'ord-1', paymentId: 'pay-1' },
    fetchImpl: (async (url: any, init: any) => {
      capturedUrl = String(url);
      capturedAuth = init?.headers?.Authorization || '';
      capturedBody = JSON.parse(String(init?.body || '{}'));
      return new Response(
        JSON.stringify({
          id: 'order_rzp_test_001',
          entity: 'order',
          amount: 149900,
          amount_paid: 0,
          amount_due: 149900,
          currency: 'INR',
          receipt: capturedBody.receipt,
          status: 'created',
          attempts: 0,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch,
  });

  assert.equal(capturedUrl, 'https://api.razorpay.com/v1/orders');
  assert.equal(
    capturedAuth,
    `Basic ${Buffer.from('rzp_test_123456:secret_abc').toString('base64')}`
  );
  assert.equal(capturedBody.amount, 149900);
  assert.equal(capturedBody.currency, 'INR');
  assert.equal(capturedBody.receipt.length, 40);
  assert.equal(created.id, 'order_rzp_test_001');

  await assert.rejects(
    () =>
      createRazorpayOrder({
        keyId: 'rzp_test_123456',
        keySecret: 'secret_abc',
        amountMinor: 149900,
        currency: 'INR',
        receipt: 'ORD-FAIL',
        fetchImpl: (async () =>
          new Response(
            JSON.stringify({ error: { description: 'Authentication failed' } }),
            { status: 401, headers: { 'Content-Type': 'application/json' } }
          )) as typeof fetch,
      }),
    /Authentication failed/
  );
});

test('Prototype HTTP Basic Auth protects routes while exempting Razorpay webhooks and health checks', async () => {
  const prevSkipRls = process.env.SKIP_RLS_CHECK;
  try {
    process.env.SKIP_RLS_CHECK = '1';
    const { loadEnvConfig } = await import('../src/config/env');
    const { createApp } = await import('../src/index');

    const gatedEnv = loadEnvConfig({
      NODE_ENV: 'production',
      JWT_SECRET: STRONG_ACCESS,
      JWT_REFRESH_SECRET: STRONG_REFRESH,
      CORS_ORIGIN: 'https://e-invitation-rosy.vercel.app',
      HOUSEHOLD_CODE_PEPPER: 'prod_pepper_min_16_chars_0123456',
      HOUSEHOLD_CODE_ENCRYPTION_KEY: 'prod_enc_key_min_32_chars_0123456789abcdef',
      BASIC_AUTH_USER: 'proto_user',
      BASIC_AUTH_PASS: 'proto:pass123',
      RAZORPAY_WEBHOOK_SECRET: TEST_WEBHOOK_SECRET,
    });

    const gatedApp = createApp(gatedEnv);
    const gatedServer = await new Promise<Server>((resolve) => {
      const s = gatedApp.listen(0, '127.0.0.1', () => resolve(s));
    });

    try {
      const addr = gatedServer.address();
      if (!addr || typeof addr === 'string') throw new Error('Failed to bind gated test server');
      const urlBase = `http://127.0.0.1:${addr.port}`;

      // Protected route without Basic Auth -> 401 challenge
      const unauthRes = await fetch(`${urlBase}/api/not-a-real-route`);
      assert.equal(unauthRes.status, 401);
      assert.match(unauthRes.headers.get('www-authenticate') || '', /^Basic /);

      // Protected route with valid Basic Auth (including ':' in password) -> passes Basic Auth & sets ih_proto_auth cookie
      const validCreds = Buffer.from('proto_user:proto:pass123').toString('base64');
      const authedRes = await fetch(`${urlBase}/api/not-a-real-route`, {
        headers: { Authorization: `Basic ${validCreds}` },
      });
      assert.equal(authedRes.status, 404);
      const setCookie = authedRes.headers.get('set-cookie') || '';
      const cookiePair = setCookie.split(';')[0] || '';
      assert.match(cookiePair, /^ih_proto_auth=[a-f0-9]{64}$/);

      // Subsequent API request carrying Authorization: Bearer <jwt> + ih_proto_auth cookie must NOT pop Basic Auth 401
      const bearerWithCookieRes = await fetch(`${urlBase}/api/not-a-real-route`, {
        headers: {
          Authorization: 'Bearer fake.jwt.token',
          Cookie: cookiePair,
        },
      });
      assert.equal(bearerWithCookieRes.status, 404);

      // Tampered cookie with Bearer token must still be challenged
      const tamperedCookieRes = await fetch(`${urlBase}/api/not-a-real-route`, {
        headers: {
          Authorization: 'Bearer fake.jwt.token',
          Cookie: 'ih_proto_auth=tampered',
        },
      });
      assert.equal(tamperedCookieRes.status, 401);

      // Webhook route bypasses Basic Auth so Razorpay servers can deliver signed events (hits sig check -> 400)
      const webhookRes = await fetch(`${urlBase}/api/webhooks/razorpay`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-razorpay-signature': '0000000000000000000000000000000000000000000000000000000000000000',
        },
        body: JSON.stringify({ event: 'payment.captured' }),
      });
      assert.equal(webhookRes.status, 400);
    } finally {
      await new Promise<void>((resolve) => gatedServer.close(() => resolve()));
    }
  } finally {
    if (prevSkipRls === undefined) {
      delete process.env.SKIP_RLS_CHECK;
    } else {
      process.env.SKIP_RLS_CHECK = prevSkipRls;
    }
  }
});


