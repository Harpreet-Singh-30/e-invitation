import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { Server } from 'node:http';
import { EntitlementStatus, InvitationStatus, OrderStatus, PaymentStatus, VisibilityMode } from '@prisma/client';
import {
  archetypeTokenPresetsSchema,
  buildInvitationContentSchema,
  DEFAULT_INVITATION_QUOTAS,
  deriveRsvpEventIds,
  FIELD_REGISTRY,
  getUiStrings,
  ROYAL_WEDDING_DEFAULT_PRESETS,
} from '@invitehub/shared';
import { resetEnvCacheForTests } from '../src/config/env';
import {
  generateGateCookieToken,
  generatePreviewToken,
  verifyGateCookieToken,
  verifyPreviewToken,
} from '../src/lib/jwt';
import { renderInvitationGateHtml } from '../src/lib/gateHtml';
import { resolveRouteSeoMeta } from '../src/lib/seoMeta';
import { processRazorpayWebhookEvent } from '../src/modules/checkout/razorpayGateway';
import {
  getQuotas,
  isInvitationExpired,
  verifyAndPreparePublish,
} from '../src/modules/entitlements/quotaService';
import { formatPublicInvitationView } from '../src/modules/common/adminFormatters';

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
      if (!addr || typeof addr === 'string') {
        throw new Error('Failed to bind test HTTP server');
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

test('Shared registry enforces standard quotas, derived rsvpEventIds, and 2-5 presets', () => {
  assert.equal(DEFAULT_INVITATION_QUOTAS.maxEvents, 8);
  assert.equal(FIELD_REGISTRY.some((f) => f.key === 'rsvp.rsvp_events'), false);

  const presetsValid = archetypeTokenPresetsSchema.safeParse({
    schemaVersion: 2,
    defaultPresetId: 'maroon-gold',
    presets: ROYAL_WEDDING_DEFAULT_PRESETS,
  });
  assert.equal(presetsValid.success, true);

  const eventIds = deriveRsvpEventIds([
    { id: '11111111-1111-4111-8111-111111111111', show_event: true, rsvp_required_for_event: true },
    { id: '22222222-2222-4222-8222-222222222222', show_event: false, rsvp_required_for_event: true },
    { id: '33333333-3333-4333-8333-333333333333', show_event: true, rsvp_required_for_event: false },
  ]);
  assert.deepEqual(eventIds, ['11111111-1111-4111-8111-111111111111']);

  const validator = buildInvitationContentSchema(DEFAULT_INVITATION_QUOTAS);
  const parsed = validator.safeParse({
    story: { story_text: 'Para 1\n\nPara 2' },
    footer: { show_platform_branding: false },
  });
  assert.equal(parsed.success, true);
});

test('getUiStrings resolves en/hi/pa with English fallback and configurable platform brandName', () => {
  const en = getUiStrings('en', 'UtsavCraft');
  const pa = getUiStrings('pa', 'UtsavCraft');
  const unknown = getUiStrings('fr', 'UtsavCraft');

  assert.match(en['branding.footerLine'], /UtsavCraft/);
  assert.equal(en['ics.prodId'], '-//UtsavCraft//Celebration Invitation//EN');
  assert.match(pa['curtain.openCta'], /ਸੱਦਾ/);
  assert.equal(unknown['curtain.openCta'], en['curtain.openCta']);
});

test('getQuotas reads standard PlatformSetting without free-tier price checks', async () => {
  const stubDb = {
    platformSetting: {
      findUnique: async ({ where }: any) =>
        where.key === 'quotas.standard'
          ? { valueJson: { maxEvents: 8, maxPhotos: 75 } }
          : null,
    },
  } as any;
  const q = await getQuotas(stubDb, { id: 'inv-1' });
  assert.equal(q.maxEvents, 8);
  assert.equal(q.maxPhotos, 75);
});

test('verifyAndPreparePublish enforces PAID order, active entitlement, visible event, and sets expiry/retention', async () => {
  const now = new Date('2026-11-28T12:00:00Z');
  const makeStubTx = (opts: {
    hasEntitlement: boolean;
    orderStatus: OrderStatus | null;
    visibleEventCount: number;
    expiresAt?: Date | null;
  }) =>
    ({
      platformSetting: {
        findUnique: async () => null,
      },
      invitation: {
        findFirst: async () => ({
          id: 'inv-1',
          draftThemeId: 'theme-1',
          status: InvitationStatus.DRAFT,
          visibilityMode: VisibilityMode.PUBLIC_LINK,
          passcodeHash: null,
          expiresAt: opts.expiresAt ?? null,
          retentionUntil: null,
          events: Array.from({ length: opts.visibleEventCount }, (_, i) => ({
            id: `ev-${i}`,
            showEvent: true,
          })),
          _count: { guestParties: 1 },
        }),
      },
      invitationEntitlement: {
        findFirst: async () =>
          opts.hasEntitlement
            ? {
                id: 'ent-1',
                sourceType: 'PAID_ORDER',
                status: EntitlementStatus.ACTIVE,
                orderItem: opts.orderStatus ? { order: { status: opts.orderStatus } } : null,
              }
            : null,
      },
      order: {
        count: async () => (opts.orderStatus === OrderStatus.PAID ? 1 : 0),
      },
    }) as any;

  // Missing entitlement -> rejected 402
  await assert.rejects(
    () => verifyAndPreparePublish(makeStubTx({ hasEntitlement: false, orderStatus: null, visibleEventCount: 1 }), 'inv-1', now),
    (err: any) => err?.code === 'ENTITLEMENT_REQUIRED' && err?.statusCode === 402
  );

  // Active entitlement but order not PAID -> rejected 402
  await assert.rejects(
    () => verifyAndPreparePublish(makeStubTx({ hasEntitlement: true, orderStatus: OrderStatus.AWAITING_PAYMENT, visibleEventCount: 1 }), 'inv-1', now),
    (err: any) => err?.code === 'PAID_ORDER_REQUIRED' && err?.statusCode === 402
  );

  // Zero visible events -> rejected 422
  await assert.rejects(
    () => verifyAndPreparePublish(makeStubTx({ hasEntitlement: true, orderStatus: OrderStatus.PAID, visibleEventCount: 0 }), 'inv-1', now),
    (err: any) => err?.code === 'MIN_VISIBLE_EVENTS_REQUIRED' && err?.statusCode === 422
  );

  // Expired -> rejected 402
  await assert.rejects(
    () =>
      verifyAndPreparePublish(
        makeStubTx({
          hasEntitlement: true,
          orderStatus: OrderStatus.PAID,
          visibleEventCount: 1,
          expiresAt: new Date('2026-11-01T00:00:00Z'),
        }),
        'inv-1',
        now
      ),
    (err: any) => err?.code === 'INVITATION_EXPIRED'
  );

  // Valid -> computes 365d expiry & 90d retention grace
  const prep = await verifyAndPreparePublish(
    makeStubTx({ hasEntitlement: true, orderStatus: OrderStatus.PAID, visibleEventCount: 2 }),
    'inv-1',
    now
  );
  assert.ok(prep.expiresAt > now);
  assert.ok(prep.retentionUntil > prep.expiresAt);
  assert.equal(isInvitationExpired({ status: InvitationStatus.PUBLISHED, expiresAt: prep.expiresAt }, now), false);
});

test('Preview & gate tokens round-trip, and public requests block mutations in preview mode', async () => {
  const prevTok = generatePreviewToken('inv-123', 'aarav-meera', 'user-1', 24);
  const decodedPrev = verifyPreviewToken(prevTok);
  assert.equal(decodedPrev.invitationId, 'inv-123');
  assert.equal(decodedPrev.purpose, 'invitation_preview');

  const gateTok = generateGateCookieToken({
    invitationId: 'inv-123',
    slug: 'aarav-meera',
    visibilityMode: VisibilityMode.GUEST_TOKEN_ONLY,
    guestPartyId: 'party-1',
  });
  const decodedGate = verifyGateCookieToken(gateTok);
  assert.equal(decodedGate?.guestPartyId, 'party-1');

  const gateHtml = renderInvitationGateHtml({
    slug: 'aarav-meera',
    visibilityMode: VisibilityMode.PASSCODE_PROTECTED,
    language: 'en',
    brandName: 'InviteHub',
  });
  assert.match(gateHtml, /<meta name="robots" content="noindex, nofollow" \/>/);
  assert.doesNotMatch(gateHtml, /Aarav|Meera/);

  // Preview mode blocks RSVP lookup, submit, and guestbook write calls with 403
  for (const path of ['rsvp/lookup', 'rsvp', 'guestbook']) {
    const res = await fetch(`${baseUrl}/api/public/invitations/sample-slug/${path}?previewToken=${encodeURIComponent(prevTok)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'ABC', name: 'Guest', message: 'Hi' }),
    });
    assert.equal(res.status, 403);
    const body = (await res.json()) as any;
    assert.equal(body.error, 'PREVIEW_MODE_READONLY');
  }
});

test('Public view formatter & SEO metadata strip private fields and prevent gated leaks', async () => {
  const formatted = formatPublicInvitationView(
    {
      id: 'inv-1',
      title: 'Aarav & Meera',
      slug: 'aarav-meera',
      status: InvitationStatus.PUBLISHED,
      visibilityMode: VisibilityMode.PASSCODE_PROTECTED,
      tagline: 'Secret Tagline',
      welcomeMessage: null,
      storyContent: null,
      familyInfo: null,
      customFieldsJson: {
        settings: { password: 'plain-secret-must-strip', theme_color: 'royal-blue-silver' },
        rsvp: { rsvp_events: ['Haldi'], households: [{ code: 'SECRET' }], notify_email: 'host@secret.com' },
      },
      language: 'en',
      themePresetKey: 'royal-blue-silver',
      allowLanguageToggle: true,
      allowGuestRsvpEdit: true,
      allowSearchIndexing: true,
      rsvpDeadline: null,
      publishedAt: new Date(),
      expiresAt: null,
      contentType: { slug: 'wedding', name: 'Wedding' },
      events: [
        {
          id: 'ev-vis',
          name: 'Sangeet',
          showEvent: true,
          rsvpRequiredForEvent: true,
          hideFullAddressUntilRsvp: true,
          venueAddress: 'Private Palace Plot 14',
          mapLink: 'https://maps.example/secret',
        } as any,
        {
          id: 'ev-hid',
          name: 'Hidden Puja',
          showEvent: false,
          rsvpRequiredForEvent: true,
          hideFullAddressUntilRsvp: false,
          venueAddress: 'Hidden',
          mapLink: null,
        } as any,
      ],
      guestbookWishes: [
        { id: 'w1', authorName: 'Dadi', relation: 'Grandmother', message: 'Blessings!', createdAt: new Date() },
      ],
      mediaAssets: [],
      draftTheme: { id: 't1', name: 'Royal', slug: 'royal', designTokensJson: {}, typographyJson: {}, archetype: { componentKey: 'Royal', tokenSchemaJson: {} } } as any,
      publishedTheme: null,
      owner: { name: 'Host' },
    } as any,
    { unlockedAddresses: false, brandName: 'CustomBrand' }
  );

  assert.equal((formatted.customFieldsJson.settings as any).password, undefined);
  assert.equal((formatted.customFieldsJson.rsvp as any).households, undefined);
  assert.equal((formatted.customFieldsJson.rsvp as any).notify_email, undefined);
  assert.equal((formatted.customFieldsJson.rsvp as any).rsvp_events, undefined);
  assert.equal(formatted.events.length, 1);
  assert.equal(formatted.events[0].venueAddress, null);
  assert.equal(formatted.events[0].addressLocked, true);
  assert.deepEqual(formatted.derivedRsvpEventIds, ['ev-vis']);
  assert.equal(formatted.platformBrandName, 'CustomBrand');

  // SEO metadata hides gated invitation details cleanly
  const seo = await resolveRouteSeoMeta(
    {
      platformSetting: { findUnique: async () => null },
      invitation: {
        findUnique: async () => ({
          title: 'Private Couple Names',
          slug: 'gated-wedding',
          status: InvitationStatus.PUBLISHED,
          visibilityMode: VisibilityMode.PASSCODE_PROTECTED,
          expiresAt: null,
          deletedAt: null,
          tagline: 'Do not leak me',
          welcomeMessage: null,
          allowSearchIndexing: true,
          customFieldsJson: { share_image: '/uploads/private.jpg' },
          publishedTheme: null,
          draftTheme: null,
          mediaAssets: [],
          contentType: { name: 'Wedding' },
        }),
      },
    } as any,
    '/i/gated-wedding',
    'https://invitehub.example'
  );
  assert.doesNotMatch(seo.title, /Private Couple Names/);
  assert.doesNotMatch(seo.imageUrl, /private\.jpg/);
  assert.equal(seo.robots, 'noindex, nofollow');
});

test('Razorpay payment.dispute.created webhook immediately unpublishes live invitation', async () => {
  let updatedInvStatus: InvitationStatus | null = null;
  let updatedEntStatus: EntitlementStatus | null = null;

  const stubPrisma = {
    webhookEvent: {
      findUnique: async () => null,
      create: async ({ data }: any) => ({ id: 'wh-1', ...data }),
      update: async () => ({}),
    },
    payment: {
      findUnique: async () => ({
        id: 'pay-1',
        status: PaymentStatus.CAPTURED,
        order: { id: 'ord-1', invitationId: 'inv-dispute', currency: 'INR' },
      }),
    },
    $transaction: async (cb: any) =>
      cb({
        $queryRaw: async () => [{ id: 'row-1', currency: 'INR' }],
        invitationCreditAccount: {
          findUnique: async () => ({ id: 'acct-1', currency: 'INR' }),
        },
        invitation: {
          findUnique: async () => ({ id: 'inv-dispute', status: InvitationStatus.PUBLISHED }),
          update: async ({ data }: any) => {
            updatedInvStatus = data.status;
            return { id: 'inv-dispute', status: data.status };
          },
        },
        payment: {
          findUnique: async () => ({ id: 'pay-1', status: PaymentStatus.CAPTURED }),
        },
        invitationEntitlement: {
          findMany: async () => [{ id: 'ent-1', requiredBackingMinor: 199900 }],
          update: async ({ data }: any) => {
            updatedEntStatus = data.status;
            return { id: 'ent-1', ...data };
          },
        },
      }),
  } as any;

  const payload = JSON.stringify({
    event: 'payment.dispute.created',
    created_at: 1795850000,
    payload: {
      dispute: { entity: { id: 'disp_123', payment_id: 'pay_rzp_123' } },
    },
  });
  const sig = crypto.createHmac('sha256', TEST_WEBHOOK_SECRET).update(payload).digest('hex');

  const result = await processRazorpayWebhookEvent(stubPrisma, {
    rawBody: payload,
    signature: sig,
    eventIdHeader: 'evt_dispute_1',
    webhookSecret: TEST_WEBHOOK_SECRET,
  });

  assert.equal(result.status, 'PROCESSED');
  assert.equal(updatedEntStatus, EntitlementStatus.SUSPENDED_BALANCE_DUE);
  assert.equal(updatedInvStatus, InvitationStatus.SUSPENDED_UNPAID);
});

