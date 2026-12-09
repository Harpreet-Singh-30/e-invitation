import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { Server } from 'node:http';
import {
  EntitlementStatus,
  GuestbookStatus,
  InvitationStatus,
  OrderStatus,
  PaymentStatus,
  VisibilityMode,
} from '@prisma/client';
import { buildInvitationContentSchema, DEFAULT_INVITATION_QUOTAS } from '@invitehub/shared';
import { resetEnvCacheForTests } from '../src/config/env';
import { prisma } from '../src/lib/prisma';
import {
  decryptHouseholdCode,
  encryptHouseholdCode,
  generateAccessToken,
  generateFormChallengeToken,
  generateGateCookieToken,
  generatePreviewToken,
  hashGuestToken,
  hashInvitationScopedCode,
  verifyFormChallengeToken,
} from '../src/lib/jwt';
import { resolveRouteSeoMeta } from '../src/lib/seoMeta';
import { escapeCsvCell } from '../src/routes/hostOperations';
import { cleanupOrphanedInvitationMedia, collectReferencedMediaUrls } from '../src/routes/invitations';
import { createCheckoutOrder } from '../src/modules/checkout/checkoutService';
import { processRazorpayWebhookEvent } from '../src/modules/checkout/razorpayGateway';
import { settleRefundWebhook } from '../src/modules/refunds/refundService';
import { verifyAndPreparePublish } from '../src/modules/entitlements/quotaService';
import { gateCookieName } from '../src/routes/publicInvitations';

const STRONG_ACCESS = 'A1_test_access_secret_key_with_more_than_32_characters_0123456789';
const STRONG_REFRESH = 'B2_test_refresh_secret_key_with_more_than_32_characters_9876543210';
const TEST_WEBHOOK_SECRET = 'rzp_test_webhook_secret_0123456789abcdef';

let server: Server;
let baseUrl: string;

before(async () => {
  process.env.NODE_ENV = 'test';
  process.env.SKIP_DOTENV = '1';
  process.env.JWT_SECRET = STRONG_ACCESS;
  process.env.JWT_REFRESH_SECRET = STRONG_REFRESH;
  process.env.CORS_ORIGIN = 'https://invitehub.example';
  process.env.RAZORPAY_WEBHOOK_SECRET = TEST_WEBHOOK_SECRET;
  resetEnvCacheForTests();

  const { createApp } = await import('../src/index');
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') throw new Error('Bind failed');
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

function withPatchedPrisma(
  patches: Record<string, Record<string, (...args: any[]) => any>>,
  fn: () => Promise<void>
) {
  const originals: Array<{ model: any; key: string; val: any }> = [];
  for (const [modelName, methods] of Object.entries(patches)) {
    const model = (prisma as any)[modelName];
    for (const [methodName, impl] of Object.entries(methods)) {
      originals.push({ model, key: methodName, val: model[methodName] });
      model[methodName] = impl;
    }
  }
  return fn().finally(() => {
    for (const { model, key, val } of originals.reverse()) {
      model[key] = val;
    }
  });
}

function makeFullInvitationFixture(overrides: Partial<any> = {}) {
  const id = '11111111-1111-4111-8111-111111111111';
  return {
    id,
    userId: '22222222-2222-4222-8222-222222222222',
    title: 'Aarav & Meera Wedding',
    slug: 'aarav-meera-test',
    status: InvitationStatus.PUBLISHED,
    visibilityMode: VisibilityMode.PUBLIC_LINK,
    passcodeHash: null,
    deletedAt: null,
    tagline: 'Forever Starts Here',
    welcomeMessage: 'Welcome note',
    storyContent: 'Our story',
    familyInfo: null,
    allowSearchIndexing: false,
    allowLanguageToggle: true,
    allowGuestRsvpEdit: true,
    language: 'en',
    themePresetKey: 'maroon-gold',
    rsvpDeadline: null,
    publishedAt: new Date('2026-11-28T00:00:00Z'),
    expiresAt: new Date('2028-01-01T00:00:00Z'),
    publishedThemeId: '33333333-3333-4333-8333-333333333333',
    draftThemeId: '33333333-3333-4333-8333-333333333333',
    customFieldsJson: {
      settings: { password: 'plain-must-never-leak', theme_color: 'maroon-gold' },
      rsvp: {
        rsvp_events: ['Haldi'],
        households: [{ code: 'LEAK-CHECK', phone: '+919999999999', email: 'hh@leak.test' }],
        notify_email: 'owner-notify@leak.test',
        notify_whatsapp: '+918888888888',
      },
      guestbook: { allow_guest_wishes: true, require_approval: true },
    },
    contentType: { slug: 'wedding', name: 'Wedding' },
    events: [
      {
        id: '44444444-4444-4444-8444-444444444444',
        name: 'Royal Ceremony',
        eventDate: new Date('2027-02-26'),
        showEvent: true,
        rsvpRequiredForEvent: true,
        hideFullAddressUntilRsvp: true,
        venueName: 'Surya Bagh Haveli',
        venueAddress: 'SECRET_PLOT_14_AMER_ROAD',
        venueAreaPublic: 'Amer Road, Jaipur',
        mapLink: 'https://maps.example/secret-pin',
        posterImageUrl: null,
        orderIndex: 0,
      },
      {
        id: '55555555-5555-4555-8555-555555555555',
        name: 'Hidden Rehearsal',
        eventDate: new Date('2027-02-25'),
        showEvent: false,
        rsvpRequiredForEvent: true,
        hideFullAddressUntilRsvp: false,
        venueName: 'Hidden Room',
        venueAddress: 'HIDDEN_EVENT_ADDRESS',
        mapLink: null,
        posterImageUrl: null,
        orderIndex: 1,
      },
    ],
    mediaAssets: [],
    draftTheme: {
      id: '33333333-3333-4333-8333-333333333333',
      name: 'Imperial Burgundy',
      slug: 'imperial-burgundy',
      previewImageUrl: '/uploads/preview.jpg',
      designTokensJson: {},
      typographyJson: {},
      archetype: { componentKey: 'ImperialBurgundyTemplate', tokenSchemaJson: {} },
    },
    publishedTheme: null,
    owner: { name: 'Aarav & Meera' },
    collaborators: [],
    guestbookWishes: [
      {
        id: 'w-approved',
        authorName: 'Dadi',
        relation: 'Grandmother',
        message: 'Approved blessing!',
        createdAt: new Date(),
      },
    ],
    ...overrides,
  };
}

test('A1: Household codes use peppered HMAC-SHA256 for lookup and AES-256-GCM for host viewing', () => {
  const code = 'ABCD-EFGH';
  const hmac1 = hashInvitationScopedCode('inv-1', code);
  const hmac2 = hashInvitationScopedCode('inv-1', ' abcd-efgh ');
  const hmacOtherInv = hashInvitationScopedCode('inv-2', code);
  const plainSha256 = crypto.createHash('sha256').update(`inv-1:${code}`).digest('hex');

  assert.equal(hmac1, hmac2);
  assert.notEqual(hmac1, hmacOtherInv);
  assert.notEqual(hmac1, plainSha256);

  const enc1 = encryptHouseholdCode(code);
  const enc2 = encryptHouseholdCode(code);
  assert.notEqual(enc1, enc2); // unique random 96-bit IV per encryption
  assert.equal(decryptHouseholdCode(enc1), code);
  assert.equal(decryptHouseholdCode('tampered.iv.cipher'), null);
});

test('A4: Server-signed form challenge tokens reject forged or sub-2s submissions', () => {
  const fresh = generateFormChallengeToken('inv-1', Date.now());
  assert.equal(verifyFormChallengeToken(fresh, 'inv-1', 2000, Date.now() + 500).ok, false);
  assert.equal(verifyFormChallengeToken(fresh, 'inv-1', 2000, Date.now() + 2500).ok, true);
  assert.equal(verifyFormChallengeToken(fresh, 'inv-other', 2000, Date.now() + 3000).ok, false);
  assert.equal(verifyFormChallengeToken(undefined, 'inv-1', 2000).ok, false);
});

test('A7: ADMIN_COMP requires AuditLog & 100%-off coupon produces PAID order passing publish gate', async () => {
  const now = new Date('2026-11-28T12:00:00Z');
  const makeCompTx = (auditCount: number) =>
    ({
      platformSetting: { findUnique: async () => null },
      invitation: {
        findFirst: async () => ({
          id: 'inv-comp',
          draftThemeId: 'theme-1',
          status: InvitationStatus.DRAFT,
          visibilityMode: VisibilityMode.PUBLIC_LINK,
          passcodeHash: null,
          expiresAt: null,
          retentionUntil: null,
          events: [{ id: 'ev-1', showEvent: true, eventDate: new Date('2028-06-01') }],
          _count: { guestParties: 0 },
        }),
      },
      invitationEntitlement: {
        findFirst: async () => ({
          id: 'ent-comp',
          sourceType: 'ADMIN_COMP',
          status: EntitlementStatus.ACTIVE,
          orderItem: null,
        }),
      },
      order: { count: async () => 0 },
      auditLog: { count: async () => auditCount },
    }) as any;

  await assert.rejects(
    () => verifyAndPreparePublish(makeCompTx(0), 'inv-comp', now),
    (err: any) => err?.code === 'COMP_AUDIT_REQUIRED'
  );

  // Also verifies optional expiresAt = max(publishedAt+365d, lastEventDate+90d) -> 2028-06-01 + 90d!
  const prep = await verifyAndPreparePublish(makeCompTx(1), 'inv-comp', now);
  assert.ok(prep.expiresAt > new Date('2028-06-01T00:00:00Z'));

  // 100%-off coupon order settles atomically as OrderStatus.PAID with FREE_SETTLEMENT
  let orderStatusUpdated: OrderStatus | null = null;
  let grantedEntSource: string | null = null;
  const mockCouponDb: any = {
    order: { findUnique: async () => null },
    $transaction: async (cb: any) =>
      cb({
        $queryRaw: async () => [{ id: 'acct-1', currency: 'INR' }],
        invitationCreditAccount: {
          findUnique: async () => ({
            id: 'acct-1',
            currency: 'INR',
            availableCreditMinor: 0,
            totalCreatedMinor: 0,
            totalRefundedMinor: 0,
            lateralSwapsUsed: 0,
            maxLateralSwapsAllowed: 2,
          }),
        },
        platformSetting: {
          findUnique: async () => null,
          findMany: async () => [],
        },
        invitation: {
          findFirst: async () => ({
            id: 'inv-coupon',
            userId: 'user-1',
            creditAccount: {
              currency: 'INR',
              availableCreditMinor: 0,
              totalCreatedMinor: 0,
              totalRefundedMinor: 0,
              lateralSwapsUsed: 0,
              maxLateralSwapsAllowed: 2,
            },
          }),
          findUnique: async () => ({ id: 'inv-coupon' }),
        },
        theme: {
          findFirst: async () => ({
            id: 'theme-1',
            name: 'Royal Maroon',
            slug: 'royal-maroon',
            primaryContentTypeId: 'ct-1',
            pricing: [
              {
                currency: 'INR',
                isActive: true,
                basePriceMinor: 199900,
                promoDiscountType: 'NONE',
                promoDiscountValue: 0,
                promoStartsAt: null,
                promoEndsAt: null,
                isCouponEligible: true,
              },
            ],
            entityTerms: [],
          }),
        },
        invitationEntitlement: {
          findFirst: async () => null,
          create: async ({ data }: any) => {
            grantedEntSource = data.sourceType;
            return { id: 'ent-coupon', ...data };
          },
        },
        promotionCampaign: { findMany: async () => [] },
        couponCode: {
          findUnique: async () => ({
            id: 'cpn-100',
            code: 'FREE100',
            isActive: true,
            currency: 'INR',
            startsAt: new Date(Date.now() - 60_000),
            endsAt: new Date(Date.now() + 60_000),
            scopeType: 'ALL_TEMPLATES',
            discountType: 'PERCENTAGE',
            discountValue: 10000, // 100.00% off
            maxDiscountMinor: null,
            minOrderAmountMinor: null,
            maxTotalUses: null,
            currentUses: 0,
            reservedUses: 0,
            maxUsesPerUser: null,
            isCombinableWithCampaign: true,
            targets: [],
          }),
          findUniqueOrThrow: async () => ({
            id: 'cpn-100',
            code: 'FREE100',
            isActive: true,
            currency: 'INR',
            currentUses: 0,
            reservedUses: 0,
          }),
          update: async () => ({}),
        },
        couponRedemption: {
          count: async () => 0,
          create: async () => ({}),
          updateMany: async () => ({}),
        },
        auditLog: {
          create: async () => ({}),
        },
        order: {
          create: async () => ({
            id: 'ord-coupon',
            invitationId: 'inv-coupon',
            userId: 'user-1',
            orderType: 'INITIAL_PURCHASE',
            currency: 'INR',
            creditAppliedMinor: 0,
            items: [{ id: 'oi-1', themeId: 'theme-1', afterCouponMinor: 0 }],
            payments: [{ id: 'pay-0' }],
          }),
          update: async ({ data }: any) => {
            orderStatusUpdated = data.status;
            return {};
          },
          findUniqueOrThrow: async () => ({
            id: 'ord-coupon',
            status: orderStatusUpdated,
            items: [{ id: 'oi-1' }],
            payments: [{ id: 'pay-0' }],
          }),
        },
        payment: { update: async () => ({}) },
      }),
  };

  const checkout = await createCheckoutOrder(mockCouponDb, {
    userId: 'user-1',
    invitationId: 'inv-coupon',
    themeId: 'theme-1',
    couponCode: 'FREE100',
    idempotencyKey: 'idem-free100-1',
  });
  assert.equal(orderStatusUpdated, OrderStatus.PAID);
  assert.equal(grantedEntSource, 'PAID_ORDER');
  assert.equal(checkout.order.status, OrderStatus.PAID);
});

test('A8 & B: Public HTTP strips secrets/addresses, blocks DRAFT/SUSPENDED/EXPIRED/unpaid, and enforces gate + rate-limit', async () => {
  const hostPassHash = await bcrypt.hash('ROYAL-PASS-99', 10);
  const validCode = 'KAPOOR-9Z8X';
  const validPartyId = '77777777-7777-4777-8777-777777777777';
  const validToken = 'aabbccddeeff00112233445566778899aabbccddeeff00112233445566778899';

  let activeInv = makeFullInvitationFixture({ visibilityMode: VisibilityMode.GUEST_TOKEN_ONLY });
  let hasEntitlement = true;

  await withPatchedPrisma(
    {
      platformSetting: {
        findUnique: async () => null,
      },
      invitation: {
        findUnique: async () => activeInv,
        findFirst: async () =>
          activeInv.status === InvitationStatus.PUBLISHED && !activeInv.deletedAt ? activeInv : null,
      },
      invitationEntitlement: {
        findFirst: async () => (hasEntitlement ? { id: 'ent-active' } : null),
      },
      guestParty: {
        findFirst: async ({ where }: any) => {
          const or = where?.OR || [];
          const expectedCodeHash = hashInvitationScopedCode(activeInv.id, validCode);
          const expectedTokenHash = hashGuestToken(validToken);
          const matchedCode = or.some(
            (c: any) =>
              c.inviteCodeHash === expectedCodeHash ||
              (Array.isArray(c.inviteCodeHash?.in) && c.inviteCodeHash.in.includes(expectedCodeHash))
          );
          const matchedToken =
            where?.tokenHash === expectedTokenHash ||
            or.some((c: any) => c.tokenHash === expectedTokenHash);
          const byId = where?.id === validPartyId;
          if (matchedCode || matchedToken || byId) {
            return {
              id: validPartyId,
              householdName: 'Kapoor Household',
              maxGuests: 4,
              members: [{ id: 'm1', name: 'Siddharth Kapoor' }],
              allowedEvents: [{ eventId: activeInv.events[0].id }],
              rsvp: null,
            };
          }
          return null;
        },
        update: async () => ({ id: validPartyId }),
      },
    },
    async () => {
      // 1. DRAFT -> 403
      activeInv = makeFullInvitationFixture({ status: InvitationStatus.DRAFT });
      const draftRes = await fetch(`${baseUrl}/api/public/invitations/${activeInv.slug}`);
      assert.equal(draftRes.status, 403);

      // 2. SUSPENDED_UNPAID -> 403
      activeInv = makeFullInvitationFixture({ status: InvitationStatus.SUSPENDED_UNPAID });
      const suspRes = await fetch(`${baseUrl}/api/public/invitations/${activeInv.slug}`);
      assert.equal(suspRes.status, 403);

      // 3. EXPIRED -> 410
      activeInv = makeFullInvitationFixture({
        status: InvitationStatus.PUBLISHED,
        expiresAt: new Date('2020-01-01T00:00:00Z'),
      });
      const expRes = await fetch(`${baseUrl}/api/public/invitations/${activeInv.slug}`);
      assert.equal(expRes.status, 410);
      assert.equal(((await expRes.json()) as any).error, 'INVITATION_EXPIRED');

      // 4. PUBLISHED without active entitlement -> 403 ENTITLEMENT_INACTIVE
      activeInv = makeFullInvitationFixture({ status: InvitationStatus.PUBLISHED });
      hasEntitlement = false;
      const noEntRes = await fetch(`${baseUrl}/api/public/invitations/${activeInv.slug}`);
      assert.equal(noEntRes.status, 403);
      assert.equal(((await noEntRes.json()) as any).error, 'ENTITLEMENT_INACTIVE');

      // 5. PUBLISHED + GUEST_TOKEN_ONLY without cookie -> 401 GATE_REQUIRED & SSR gate hides private info
      hasEntitlement = true;
      activeInv = makeFullInvitationFixture({
        status: InvitationStatus.PUBLISHED,
        visibilityMode: VisibilityMode.GUEST_TOKEN_ONLY,
      });
      const gatedApiRes = await fetch(`${baseUrl}/api/public/invitations/${activeInv.slug}`);
      assert.equal(gatedApiRes.status, 401);
      assert.equal(((await gatedApiRes.json()) as any).error, 'GATE_REQUIRED');

      const ssrGateRes = await fetch(`${baseUrl}/i/${activeInv.slug}`);
      const ssrHtml = await ssrGateRes.text();
      assert.equal(ssrGateRes.headers.get('x-robots-tag'), 'noindex, nofollow');
      assert.doesNotMatch(ssrHtml, /Aarav|Meera|SECRET_PLOT_14/);

      // 6. Tampered/expired gate cookie -> 401 GATE_REQUIRED
      const expiredCookie = jwt.sign(
        {
          purpose: 'invite_gate',
          invitationId: activeInv.id,
          slug: activeInv.slug,
          visibilityMode: VisibilityMode.GUEST_TOKEN_ONLY,
        },
        STRONG_ACCESS,
        { expiresIn: -10, issuer: 'wedding-saas', audience: 'wedding-saas-api' }
      );
      const expiredCookieRes = await fetch(`${baseUrl}/api/public/invitations/${activeInv.slug}`, {
        headers: { Cookie: `${gateCookieName(activeInv.id)}=${expiredCookie}` },
      });
      assert.equal(expiredCookieRes.status, 401);

      // 7. Wrong secret -> 401, then valid code -> 200 with Set-Cookie + household unlock
      const badCodeRes = await fetch(`${baseUrl}/api/public/invitations/${activeInv.slug}/gate/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: 'WRONG-CODE' }),
      });
      assert.equal(badCodeRes.status, 401);

      const goodCodeRes = await fetch(`${baseUrl}/api/public/invitations/${activeInv.slug}/gate/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: validCode }),
      });
      assert.equal(goodCodeRes.status, 200);
      const setCookie = goodCodeRes.headers.get('set-cookie') || '';
      assert.match(setCookie, /HttpOnly/i);
      const cookiePair = setCookie.split(';')[0];

      // With cookie: opens invitation + pre-identifies household + unlocks address
      const unlockedRes = await fetch(`${baseUrl}/api/public/invitations/${activeInv.slug}`, {
        headers: { Cookie: cookiePair },
      });
      assert.equal(unlockedRes.status, 200);
      const unlockedJson = (await unlockedRes.json()) as any;
      assert.equal(unlockedJson.unlockedHousehold.id, validPartyId);
      assert.equal(unlockedJson.invitation.events[0].venueAddress, 'SECRET_PLOT_14_AMER_ROAD');

      // 8. A8 Leak Check on PUBLIC_LINK WITHOUT verified household cookie
      activeInv = makeFullInvitationFixture({
        status: InvitationStatus.PUBLISHED,
        visibilityMode: VisibilityMode.PUBLIC_LINK,
        passcodeHash: hostPassHash,
      });
      const publicNoUnlockRes = await fetch(`${baseUrl}/api/public/invitations/${activeInv.slug}`);
      const publicText = await publicNoUnlockRes.text();
      for (const secretStr of [
        'LEAK-CHECK',
        'hh@leak.test',
        '+919999999999',
        'owner-notify@leak.test',
        '+918888888888',
        'plain-must-never-leak',
        'SECRET_PLOT_14_AMER_ROAD',
        'maps.example/secret-pin',
        'HIDDEN_EVENT_ADDRESS',
      ]) {
        assert.equal(publicText.includes(secretStr), false, `Public response leaked forbidden string: ${secretStr}`);
      }

      // 9. A3 Magic link redirect sets Referrer-Policy: no-referrer & HttpOnly cookie cleanly
      const magicRes = await fetch(`${baseUrl}/i/${activeInv.slug}?guest=${validToken}`, {
        redirect: 'manual',
      });
      assert.equal(magicRes.status, 302);
      assert.equal(magicRes.headers.get('referrer-policy'), 'no-referrer');
      assert.equal(magicRes.headers.get('location'), `/i/${activeInv.slug}`);
      assert.match(magicRes.headers.get('set-cookie') || '', /HttpOnly/i);

      // 10. A2 Rate-limit trigger with enforced limiter header
      activeInv = makeFullInvitationFixture({
        status: InvitationStatus.PUBLISHED,
        visibilityMode: VisibilityMode.GUEST_TOKEN_ONLY,
      });
      let hit429 = false;
      for (let i = 0; i < 15; i++) {
        const rlRes = await fetch(`${baseUrl}/api/public/invitations/rl-slug-${i > 12 ? 'a' : 'b'}/gate/verify`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-test-enforce-ratelimit': '1',
          },
          body: JSON.stringify({ secret: 'BAD' }),
        });
        if (rlRes.status === 429) hit429 = true;
      }
      // Hit same slug 13 times under enforced limit
      let sameSlug429 = false;
      for (let i = 0; i < 14; i++) {
        const rlRes = await fetch(`${baseUrl}/api/public/invitations/brute-slug/gate/verify`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-test-enforce-ratelimit': '1',
          },
          body: JSON.stringify({ secret: 'BAD' }),
        });
        if (rlRes.status === 429) {
          sameSlug429 = true;
          break;
        }
      }
      assert.equal(sameSlug429 || hit429, true);
    }
  );
});

test('B: Owner/token draft preview visibility, CSV formula escaping, A9 orphaned media cleanup, and refund/dispute unpublish', async () => {
  const ownerId = '22222222-2222-4222-8222-222222222222';
  const strangerToken = generateAccessToken({ userId: '99999999-9999-4999-8999-999999999999', email: 'other@ex.com', role: 'host' });
  const ownerToken = generateAccessToken({ userId: ownerId, email: 'owner@ex.com', role: 'host' });
  const draftInv = makeFullInvitationFixture({ status: InvitationStatus.DRAFT });
  const previewTok = generatePreviewToken(draftInv.id, draftInv.slug, ownerId, 24);

  let deletedAttachments: string[] = [];
  let deletedAssets: string[] = [];
  let storageDeleted: string[] = [];

  await withPatchedPrisma(
    {
      platformSetting: { findUnique: async () => null },
      invitation: {
        findUnique: async () => draftInv,
        findFirst: async ({ where }: any) => {
          const or = where?.OR || [];
          if (where?.id === draftInv.id && (where?.userId === ownerId || or.some((o: any) => o.userId === ownerId))) {
            return draftInv;
          }
          return null;
        },
      },
      guestParty: {
        findMany: async () => [
          {
            householdName: '=cmd|" /C calc"!A0',
            email: '+evil@example.com',
            phone: '-1234',
            maxGuests: 2,
            rsvp: {
              isAttending: true,
              totalAttendingCount: 2,
              mealPreference: 'Veg',
              accommodationNeeded: false,
              customAnswer: '@SUM(A1:A2)',
              dietaryNotes: 'No nuts',
              wishesMessage: 'Congrats!',
              eventAttendance: [{ eventId: draftInv.events[0].id, isAttending: true, attendingCount: 2 }],
            },
          },
        ],
      },
      mediaAttachment: {
        findMany: async () => [
          { id: 'att-keep', mediaAssetId: 'ast-keep', mediaAsset: { cdnUrl: 'https://cdn.example/keep.jpg', storageKey: '1111/keep.jpg' } },
          { id: 'att-drop', mediaAssetId: 'ast-drop', mediaAsset: { cdnUrl: 'https://cdn.example/drop.jpg', storageKey: '1111/drop.jpg' } },
        ],
        delete: async ({ where }: any) => {
          deletedAttachments.push(where.id);
          return {};
        },
        count: async () => 0,
      },
      mediaAsset: {
        delete: async ({ where }: any) => {
          deletedAssets.push(where.id);
          return {};
        },
      },
    },
    async () => {
      // Stranger cannot preview draft -> 401 on ?preview=1 and 403 on draft
      const strangerPrev = await fetch(`${baseUrl}/api/public/invitations/${draftInv.slug}?preview=1`, {
        headers: { Authorization: `Bearer ${strangerToken}` },
      });
      assert.equal(strangerPrev.status, 401);

      // Owner CAN preview draft -> 200 watermarked + noindex
      const ownerPrev = await fetch(`${baseUrl}/api/public/invitations/${draftInv.slug}?preview=1`, {
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      assert.equal(ownerPrev.status, 200);
      assert.equal(ownerPrev.headers.get('x-robots-tag'), 'noindex, nofollow');
      const ownerJson = (await ownerPrev.json()) as any;
      assert.equal(ownerJson.isPreview, true);
      assert.equal(ownerJson.previewWatermark, 'Preview – not published');

      // Signed preview token works too
      const tokPrev = await fetch(`${baseUrl}/api/public/invitations/${draftInv.slug}?previewToken=${encodeURIComponent(previewTok)}`);
      assert.equal(tokPrev.status, 200);

      // CSV export formula-injection sanitization
      assert.equal(escapeCsvCell('=1+1'), `"'=1+1"`);
      const csvRes = await fetch(`${baseUrl}/api/host/invitations/${draftInv.id}/rsvps/export`, {
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      assert.equal(csvRes.status, 200);
      const csvBody = await csvRes.text();
      assert.match(csvBody, /"'=cmd/);
      assert.match(csvBody, /"'\+evil@example\.com"/);
      assert.match(csvBody, /"'-1234"/);
      assert.match(csvBody, /"'@SUM\(A1:A2\)"/);

      // A9 Orphaned media cleanup
      const refs = collectReferencedMediaUrls({ hero: { hero_photo: 'https://cdn.example/keep.jpg' } }, []);
      const removed = await cleanupOrphanedInvitationMedia(draftInv.id, refs, async (filename) => {
        storageDeleted.push(filename);
      });
      assert.equal(removed, 1);
      assert.deepEqual(deletedAttachments, ['att-drop']);
      assert.deepEqual(deletedAssets, ['ast-drop']);
      assert.deepEqual(storageDeleted, ['drop.jpg']);
    }
  );

  // B Refund + Dispute-Lost both unpublish live invitation (`SUSPENDED_UNPAID`)
  let invStatusAfterRefund: InvitationStatus | null = null;
  await settleRefundWebhook(
    {
      refund: {
        findUnique: async () => ({
          paymentId: 'p1',
          orderId: 'o1',
          invitationId: 'i1',
          currency: 'INR',
        }),
      },
      $transaction: async (cb: any) =>
        cb({
          $queryRaw: async () => [{ id: 'row', currency: 'INR' }],
          invitationCreditAccount: {
            findUnique: async () => ({
              id: 'acct-1',
              currency: 'INR',
              totalCreatedMinor: 199900,
              totalRefundedMinor: 0,
              availableCreditMinor: 199900,
              reservedCreditMinor: 0,
            }),
            findUniqueOrThrow: async () => ({
              id: 'acct-1',
              currency: 'INR',
              totalCreatedMinor: 199900,
              totalRefundedMinor: 0,
              availableCreditMinor: 199900,
              reservedCreditMinor: 0,
            }),
            update: async () => ({}),
          },
          invitation: {
            findUnique: async () => ({ id: 'i1', status: InvitationStatus.PUBLISHED, publishedThemeId: 't1' }),
            update: async ({ data }: any) => {
              invStatusAfterRefund = data.status;
              return {};
            },
          },
          order: {
            findUnique: async () => ({ id: 'o1', invitationId: 'i1', totalPayableMinor: 199900, orderType: 'INITIAL_PURCHASE', items: [{ id: 'oi1' }], creditReservation: null, campaignReservations: [], couponRedemption: null }),
            update: async () => ({}),
          },
          payment: {
            findUnique: async () => ({ id: 'p1', amountMinor: 199900, refundedTotalMinor: 0, refundPendingMinor: 199900, wasAppliedToOrder: true }),
            update: async () => ({}),
          },
          refund: {
            findUniqueOrThrow: async () => ({ id: 'r1', status: 'REQUESTED', amountMinor: 199900, netCreditDebitMinor: 199900, feeRefundMinor: 0, reason: 'Customer refund', refundScope: 'FULL_PAYMENT_REFUND' }),
            update: async () => ({}),
          },
          creditReservation: { findMany: async () => [] },
          purchaseCreditLot: {
            findUnique: async () => ({ id: 'lot-1', freshCashNetMinor: 199900, cashRefundedLifetimeMinor: 0 }),
            findMany: async () => [{ id: 'lot-1', remainingMinor: 199900, reservedMinor: 0, transferredOutMinor: 0, refundedOutMinor: 0, status: 'ACTIVE' }],
            findUniqueOrThrow: async () => ({ id: 'lot-1', remainingMinor: 199900, reservedMinor: 0, transferredOutMinor: 0, refundedOutMinor: 0, status: 'ACTIVE' }),
            update: async () => ({}),
          },
          creditLotLineage: { findMany: async () => [] },
          creditTransaction: { create: async () => ({}) },
          invitationEntitlement: {
            findMany: async () => [{ id: 'ent-1', orderItemId: 'oi1', requiredBackingMinor: 199900 }],
            findFirst: async () => null,
            update: async () => ({}),
          },
        }),
    } as any,
    { refundId: 'r1', succeeded: true }
  );
  assert.equal(invStatusAfterRefund, InvitationStatus.SUSPENDED_UNPAID);

  // Dispute lost webhook
  let invStatusAfterDisputeLost: InvitationStatus | null = null;
  let entStatusAfterDisputeLost: EntitlementStatus | null = null;
  const disputeLostBody = JSON.stringify({
    event: 'payment.dispute.lost',
    created_at: 1795851111,
    payload: { dispute: { entity: { id: 'disp_lost', payment_id: 'pay_rzp_lost' } } },
  });
  const sig = crypto.createHmac('sha256', TEST_WEBHOOK_SECRET).update(disputeLostBody).digest('hex');
  await processRazorpayWebhookEvent(
    {
      webhookEvent: { findUnique: async () => null, create: async ({ data }: any) => ({ id: 'wh-lost', ...data }), update: async () => ({}) },
      payment: { findUnique: async () => ({ id: 'p-lost', status: PaymentStatus.CAPTURED, order: { id: 'o-lost', invitationId: 'i-lost', currency: 'INR' } }) },
      $transaction: async (cb: any) =>
        cb({
          $queryRaw: async () => [{ id: 'r', currency: 'INR' }],
          invitationCreditAccount: { findUnique: async () => ({ id: 'a', currency: 'INR' }) },
          invitation: {
            findUnique: async () => ({ id: 'i-lost', status: InvitationStatus.PUBLISHED }),
            update: async ({ data }: any) => {
              invStatusAfterDisputeLost = data.status;
              return {};
            },
          },
          payment: { findUnique: async () => ({ id: 'p-lost' }) },
          invitationEntitlement: {
            findMany: async () => [{ id: 'ent-1', requiredBackingMinor: 199900 }],
            update: async ({ data }: any) => {
              entStatusAfterDisputeLost = data.status;
              return { id: 'ent-1', ...data };
            },
          },
        }),
    } as any,
    { rawBody: disputeLostBody, signature: sig, eventIdHeader: 'evt_disp_lost', webhookSecret: TEST_WEBHOOK_SECRET }
  );
  assert.equal(entStatusAfterDisputeLost, EntitlementStatus.REVOKED_REFUNDED);
  assert.equal(invStatusAfterDisputeLost, InvitationStatus.SUSPENDED_UNPAID);

  // B Quota enforcement via validator (maxEvents=8, maxPhotos=60, maxVideos=6)
  const contentValidator = buildInvitationContentSchema(DEFAULT_INVITATION_QUOTAS);
  assert.equal(
    contentValidator.safeParse({
      gallery: { photos: Array.from({ length: 61 }, () => ({ image: 'https://cdn.example/x.jpg' })) },
    }).success,
    false
  );
  assert.equal(
    contentValidator.safeParse({
      video: { videos: Array.from({ length: 7 }, () => ({ video_title: 'V', video_source: 'link' })) },
    }).success,
    false
  );
});

test('A4 HTTP: RSVP and Guestbook enforce server-signed _formToken, honeypot, and duplicate wish dedup', async () => {
  const pubInv = makeFullInvitationFixture({ status: InvitationStatus.PUBLISHED, visibilityMode: VisibilityMode.PUBLIC_LINK });
  let duplicateFound = false;

  await withPatchedPrisma(
    {
      platformSetting: { findUnique: async () => null },
      invitation: {
        findUnique: async () => pubInv,
        findFirst: async () => pubInv,
      },
      invitationEntitlement: { findFirst: async () => ({ id: 'ent-1' }) },
      guestbookWish: {
        findFirst: async () => (duplicateFound ? { id: 'w-dup' } : null),
        create: async ({ data }: any) => {
          duplicateFound = true;
          return { id: 'w-new', createdAt: new Date(), ...data };
        },
      },
    },
    async () => {
      // Missing server-signed _formToken -> 400 SPAM_REJECTED
      const noTokenRes = await fetch(`${baseUrl}/api/public/invitations/${pubInv.slug}/guestbook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Rohan', message: 'Best wishes!' }),
      });
      assert.equal(noTokenRes.status, 400);

      // Too-fast server-signed _formToken (< 2000ms) -> 400 SPAM_REJECTED
      const fastToken = generateFormChallengeToken(pubInv.id, Date.now());
      const fastRes = await fetch(`${baseUrl}/api/public/invitations/${pubInv.slug}/rsvp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Rohan', attending: true, _formToken: fastToken }),
      });
      assert.equal(fastRes.status, 400);

      // Mature server-signed token (> 2500ms) succeeds, then duplicate submission triggers 409
      const matureToken = generateFormChallengeToken(pubInv.id, Date.now() - 3500);
      const okWish = await fetch(`${baseUrl}/api/public/invitations/${pubInv.slug}/guestbook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Rohan', message: 'Warmest blessings!', _formToken: matureToken }),
      });
      assert.equal(okWish.status, 201);

      const dupWish = await fetch(`${baseUrl}/api/public/invitations/${pubInv.slug}/guestbook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Rohan', message: 'Warmest blessings!', _formToken: matureToken }),
      });
      assert.equal(dupWish.status, 409);
      assert.equal(((await dupWish.json()) as any).error, 'DUPLICATE_SUBMISSION');
    }
  );
});

test('Public contact endpoint validates inquiries, skips honeypot bots, and records AuditLog + support number', async () => {
  const capturedAuditLogs: any[] = [];

  await withPatchedPrisma(
    {
      platformSetting: {
        findUnique: async () => ({ valueJson: '919988776655' }),
      },
      auditLog: {
        create: async ({ data }: any) => {
          capturedAuditLogs.push(data);
          return { id: 'audit-contact-1', ...data };
        },
      },
    },
    async () => {
      // 1. Invalid email or too-short message rejected cleanly with 400
      const badRes = await fetch(`${baseUrl}/api/public/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'A',
          email: 'not-an-email',
          occasion: 'Wedding Suite',
          message: 'short',
        }),
      });
      assert.equal(badRes.status, 400);
      assert.equal(((await badRes.json()) as any).error, 'VALIDATION_ERROR');

      // 2. Honeypot bot payload returns synthetic 201 without persisting AuditLog
      const botRes = await fetch(`${baseUrl}/api/public/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Spam Bot',
          email: 'bot@spam.example',
          occasion: 'Wedding Suite',
          message: 'Buy crypto coins cheap online today!!',
          website: 'https://spam.example',
        }),
      });
      assert.equal(botRes.status, 201);
      assert.equal(capturedAuditLogs.length, 0);

      // 3. Valid host inquiry persists to AuditLog and returns Admin WhatsApp support number
      const okRes = await fetch(`${baseUrl}/api/public/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Ananya Sharma',
          email: 'Ananya@Example.com',
          phone: '+91 98765 43210',
          occasion: 'Wedding Suite',
          eventDate: 'Nov 2026',
          message: 'Looking for custom blush & gold floral theme customization for our Udaipur wedding.',
        }),
      });
      assert.equal(okRes.status, 201);
      const okData = (await okRes.json()) as any;
      assert.equal(okData.success, true);
      assert.match(okData.referenceId, /^TIS-[0-9A-F]{6}$/);
      assert.equal(okData.supportWhatsappNumber, '919988776655');
      assert.equal(capturedAuditLogs.length, 1);
      assert.equal(capturedAuditLogs[0].action, 'PUBLIC_CONTACT_INQUIRY');
      assert.equal(capturedAuditLogs[0].actorEmailSnapshot, 'ananya@example.com');
      assert.equal(capturedAuditLogs[0].afterJson.name, 'Ananya Sharma');
    }
  );
});
