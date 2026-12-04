import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import type { Server } from 'node:http';
import { EntitlementStatus, InvitationStatus, OrderStatus, PaymentGateway, PrismaClient, VisibilityMode } from '@prisma/client';

const THROWAWAY_ADMIN_URL = 'postgresql://wedding_admin:admin123@localhost:5432/wedding_saas';
const TEST_DB_NAME = 'invitehub_test';
const TEST_DB_URL =
  process.env.TEST_DATABASE_URL ||
  `postgresql://wedding_admin:admin123@localhost:5432/${TEST_DB_NAME}?schema=public`;

const STRONG_ACCESS = 'A1_test_access_secret_key_with_more_than_32_characters_0123456789';
const STRONG_REFRESH = 'B2_test_refresh_secret_key_with_more_than_32_characters_9876543210';
const PEPPER_V1 = 'pepper_v1_secret_0123456789abcdef';
const PEPPER_V2 = 'pepper_v2_rotated_0123456789abcdef';
const ENC_KEY_V1 = 'enc_key_v1_0123456789abcdef0123456789';
const ENC_KEY_V2 = 'enc_key_v2_0123456789abcdef0123456789';
const WEBHOOK_SECRET = 'rzp_test_webhook_secret_0123456789abcdef';

let testPrisma: PrismaClient;
let server: Server;
let baseUrl: string;
let mods: {
  loadEnvConfig: typeof import('../src/config/env').loadEnvConfig;
  resetEnvCacheForTests: typeof import('../src/config/env').resetEnvCacheForTests;
  assertSafeDatabaseTarget: typeof import('../src/lib/dbGuard').assertSafeDatabaseTarget;
  assertPublicTablesRlsEnabled: typeof import('../src/lib/rlsCheck').assertPublicTablesRlsEnabled;
  encryptHouseholdCode: typeof import('../src/lib/jwt').encryptHouseholdCode;
  decryptHouseholdCode: typeof import('../src/lib/jwt').decryptHouseholdCode;
  hashGuestToken: typeof import('../src/lib/jwt').hashGuestToken;
  hashInvitationScopedCode: typeof import('../src/lib/jwt').hashInvitationScopedCode;
  incrementGlobalSlugFailures: typeof import('../src/lib/pgRateLimitStore').incrementGlobalSlugFailures;
  purgeExpiredRateLimitEntries: typeof import('../src/lib/pgRateLimitStore').purgeExpiredRateLimitEntries;
  PgRateLimitStore: typeof import('../src/lib/pgRateLimitStore').PgRateLimitStore;
  formatPublicInvitationView: typeof import('../src/modules/common/adminFormatters').formatPublicInvitationView;
  createCheckoutOrder: typeof import('../src/modules/checkout/checkoutService').createCheckoutOrder;
  captureAndSettleOrder: typeof import('../src/modules/checkout/checkoutService').captureAndSettleOrder;
  processRazorpayWebhookEvent: typeof import('../src/modules/checkout/razorpayGateway').processRazorpayWebhookEvent;
  verifyAndPreparePublish: typeof import('../src/modules/entitlements/quotaService').verifyAndPreparePublish;
  lockInvitationForUpdate: typeof import('../src/modules/common/locks').lockInvitationForUpdate;
};

function setupThrowawayDatabase(): void {
  const parsed = new URL(TEST_DB_URL);
  if (parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
    throw new Error(`REFUSING to run tests against non-local host: ${parsed.hostname}`);
  }
  execFileSync('psql', [THROWAWAY_ADMIN_URL, '-c', `DROP DATABASE IF EXISTS ${TEST_DB_NAME} WITH (FORCE);`], {
    stdio: 'pipe',
  });
  execFileSync('psql', [THROWAWAY_ADMIN_URL, '-c', `CREATE DATABASE ${TEST_DB_NAME};`], {
    stdio: 'pipe',
  });

  const serverDir = path.resolve(__dirname, '..');
  const prismaBin =
    [
      path.join(serverDir, 'node_modules/.bin/prisma'),
      path.resolve(serverDir, '../node_modules/.bin/prisma'),
    ].find((p) => fs.existsSync(p)) || 'prisma';
  execFileSync(prismaBin, ['migrate', 'deploy'], {
    cwd: serverDir,
    env: {
      ...process.env,
      DATABASE_URL: TEST_DB_URL,
      DIRECT_URL: TEST_DB_URL,
    },
    stdio: 'pipe',
  });
}

before(async () => {
  setupThrowawayDatabase();

  // Bind process.env BEFORE importing any server module so prisma singleton connects ONLY to invitehub_test
  process.env.NODE_ENV = 'test';
  process.env.SKIP_DOTENV = '1';
  process.env.DATABASE_URL = TEST_DB_URL;
  process.env.DIRECT_URL = TEST_DB_URL;
  process.env.JWT_SECRET = STRONG_ACCESS;
  process.env.JWT_REFRESH_SECRET = STRONG_REFRESH;
  process.env.CORS_ORIGIN = 'https://invitehub.example';
  process.env.RAZORPAY_WEBHOOK_SECRET = WEBHOOK_SECRET;
  process.env.HOUSEHOLD_CODE_PEPPER = PEPPER_V1;
  process.env.HOUSEHOLD_CODE_ENCRYPTION_KEY = ENC_KEY_V1;
  process.env.HOUSEHOLD_CODE_KEY_VERSION = '1';
  process.env.USE_PG_RATE_LIMIT = '1';

  const [envMod, dbGuardMod, rlsMod, jwtMod, rlMod, fmtMod, checkoutMod, rzpMod, quotaMod, locksMod, prismaMod, appMod] =
    await Promise.all([
      import('../src/config/env'),
      import('../src/lib/dbGuard'),
      import('../src/lib/rlsCheck'),
      import('../src/lib/jwt'),
      import('../src/lib/pgRateLimitStore'),
      import('../src/modules/common/adminFormatters'),
      import('../src/modules/checkout/checkoutService'),
      import('../src/modules/checkout/razorpayGateway'),
      import('../src/modules/entitlements/quotaService'),
      import('../src/modules/common/locks'),
      import('../src/lib/prisma'),
      import('../src/index'),
    ]);

  envMod.resetEnvCacheForTests();
  mods = {
    loadEnvConfig: envMod.loadEnvConfig,
    resetEnvCacheForTests: envMod.resetEnvCacheForTests,
    assertSafeDatabaseTarget: dbGuardMod.assertSafeDatabaseTarget,
    assertPublicTablesRlsEnabled: rlsMod.assertPublicTablesRlsEnabled,
    encryptHouseholdCode: jwtMod.encryptHouseholdCode,
    decryptHouseholdCode: jwtMod.decryptHouseholdCode,
    hashGuestToken: jwtMod.hashGuestToken,
    hashInvitationScopedCode: jwtMod.hashInvitationScopedCode,
    incrementGlobalSlugFailures: rlMod.incrementGlobalSlugFailures,
    purgeExpiredRateLimitEntries: rlMod.purgeExpiredRateLimitEntries,
    PgRateLimitStore: rlMod.PgRateLimitStore,
    formatPublicInvitationView: fmtMod.formatPublicInvitationView,
    createCheckoutOrder: checkoutMod.createCheckoutOrder,
    captureAndSettleOrder: checkoutMod.captureAndSettleOrder,
    processRazorpayWebhookEvent: rzpMod.processRazorpayWebhookEvent,
    verifyAndPreparePublish: quotaMod.verifyAndPreparePublish,
    lockInvitationForUpdate: locksMod.lockInvitationForUpdate,
  };

  testPrisma = prismaMod.prisma;
  await testPrisma.$connect();

  const app = appMod.createApp();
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
  if (server) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  if (testPrisma) {
    await testPrisma.$disconnect();
  }
});

test('H1 & H2: Real DB has RLS enabled on every public table and guard blocks protected cloud hosts', async () => {
  const rls = await mods.assertPublicTablesRlsEnabled(testPrisma);
  assert.ok(rls.totalTables >= 59, `Expected >= 59 public tables, got ${rls.totalTables}`);
  assert.deepEqual(rls.disabledTables, []);

  assert.throws(
    () =>
      mods.assertSafeDatabaseTarget('Migrate', {
        DATABASE_URL: 'postgresql://postgres:pw@aws-0-ap-northeast-2.pooler.supabase.com:5432/postgres',
      }),
    /ABORTED/
  );
  assert.throws(
    () =>
      mods.assertSafeDatabaseTarget('Seed', {
        DATABASE_URL: 'postgresql://u:p@db.prod.example.com:5432/app',
        PRODUCTION_DATABASE_HOST: 'db.prod.example.com',
      }),
    /ABORTED/
  );
  const confirmed = mods.assertSafeDatabaseTarget('Migrate', {
    DATABASE_URL: 'postgresql://u:p@db.prod.example.com:5432/app',
    PRODUCTION_DATABASE_HOST: 'db.prod.example.com',
    CONFIRM_PRODUCTION_MIGRATION: 'yes',
  });
  assert.equal(confirmed.host, 'db.prod.example.com');

  const allowedDev = mods.assertSafeDatabaseTarget('Migrate', {
    DIRECT_URL: 'postgresql://postgres:pw@aws-0-ap-northeast-2.pooler.supabase.com:5432/postgres',
    DEV_DATABASE_HOSTS: 'aws-0-ap-northeast-2.pooler.supabase.com',
    PRODUCTION_DATABASE_HOST: '',
  });
  assert.equal(allowedDev.host, 'aws-0-ap-northeast-2.pooler.supabase.com');

  assert.throws(
    () =>
      mods.assertSafeDatabaseTarget('Migrate', {
        DIRECT_URL: 'postgresql://postgres:pw@aws-0-ap-northeast-2.pooler.supabase.com:5432/postgres',
        DEV_DATABASE_HOSTS: 'aws-0-ap-northeast-2.pooler.supabase.com',
        PRODUCTION_DATABASE_HOST: 'aws-0-ap-northeast-2.pooler.supabase.com',
      }),
    /ABORTED/
  );
});

test('H3: Production fails without HOUSEHOLD_CODE_PEPPER / ENCRYPTION_KEY, and rotated key verifies v1 & v2 on real DB', async () => {
  assert.throws(
    () =>
      mods.loadEnvConfig({
        NODE_ENV: 'production',
        JWT_SECRET: STRONG_ACCESS,
        JWT_REFRESH_SECRET: STRONG_REFRESH,
        CORS_ORIGIN: 'https://invitehub.example',
      }),
    /HOUSEHOLD_CODE_PEPPER/
  );

  const host = await testPrisma.user.create({
    data: { email: 'dbhost-rot@example.com', passwordHash: 'hash', name: 'DB Host' },
  });
  const ct = await testPrisma.contentType.create({
    data: { slug: 'wedding-db-test', name: 'Wedding Test' },
  });
  const arch = await testPrisma.templateArchetype.create({
    data: { componentKey: 'RoyalTestArch', displayName: 'Royal Test', supportedSections: ['HERO_BANNER'] },
  });
  await testPrisma.templateArchetypeVersion.create({
    data: { archetypeId: arch.id, schemaVersion: 1, supportedSections: ['HERO_BANNER'], tokenSchemaJson: {} },
  });
  const ctVer = await testPrisma.contentTypeVersion.create({
    data: { contentTypeId: ct.id, schemaVersion: 1, fieldsSnapshotJson: [] },
  });
  const theme = await testPrisma.theme.create({
    data: {
      slug: 'royal-db-test',
      name: 'Royal DB Test',
      archetypeId: arch.id,
      archetypeSchemaVersion: 1,
      primaryContentTypeId: ct.id,
      features: [],
    },
  });
  await testPrisma.templatePricing.create({
    data: { themeId: theme.id, currency: 'INR', basePriceMinor: 199900, isActive: true },
  });
  const inv = await testPrisma.invitation.create({
    data: {
      userId: host.id,
      contentTypeId: ct.id,
      contentSchemaVersion: ctVer.schemaVersion,
      draftThemeId: theme.id,
      title: 'Aarav & Meera Real DB',
      slug: 'real-db-gate-test',
      status: InvitationStatus.DRAFT,
      visibilityMode: VisibilityMode.GUEST_TOKEN_ONLY,
    },
  });
  const ent = await testPrisma.invitationEntitlement.create({
    data: {
      invitationId: inv.id,
      themeId: theme.id,
      userId: host.id,
      sourceType: 'ADMIN_COMP',
      status: EntitlementStatus.ACTIVE,
      requiredBackingMinor: 0,
    },
  });
  await testPrisma.auditLog.create({
    data: {
      actorUserId: host.id,
      action: 'ADMIN_COMP_GRANTED',
      resourceType: 'invitation_entitlement',
      resourceId: ent.id,
      reason: 'DB test setup',
    },
  });
  await testPrisma.invitation.update({
    where: { id: inv.id },
    data: {
      status: InvitationStatus.PUBLISHED,
      publishedThemeId: theme.id,
      publishedAt: new Date(),
      publishedRevision: 1,
      publishedSnapshotJson: { title: inv.title },
      expiresAt: new Date(Date.now() + 86_400_000 * 30),
    },
  });

  // Create v1 GuestParty while v1 keys are active
  const codeV1 = 'V1CODE-99';
  const encV1 = mods.encryptHouseholdCode(codeV1);
  const hashV1 = mods.hashInvitationScopedCode(inv.id, codeV1);
  await testPrisma.guestParty.create({
    data: {
      invitationId: inv.id,
      householdName: 'V1 Family',
      tokenHash: mods.hashGuestToken(crypto.randomBytes(16).toString('hex')),
      inviteCodeHash: hashV1,
      inviteCodeEncrypted: encV1,
      keyVersion: 1,
      maxGuests: 3,
      source: 'HOST_MANUAL',
    },
  });

  // Rotate to v2 keys (keeping v1 as _PREV)
  process.env.HOUSEHOLD_CODE_PEPPER = PEPPER_V2;
  process.env.HOUSEHOLD_CODE_PEPPER_PREV = PEPPER_V1;
  process.env.HOUSEHOLD_CODE_ENCRYPTION_KEY = ENC_KEY_V2;
  process.env.HOUSEHOLD_CODE_ENCRYPTION_KEY_PREV = ENC_KEY_V1;
  process.env.HOUSEHOLD_CODE_KEY_VERSION = '2';
  mods.resetEnvCacheForTests();

  const codeV2 = 'V2CODE-77';
  await testPrisma.guestParty.create({
    data: {
      invitationId: inv.id,
      householdName: 'V2 Family',
      tokenHash: mods.hashGuestToken(crypto.randomBytes(16).toString('hex')),
      inviteCodeHash: mods.hashInvitationScopedCode(inv.id, codeV2),
      inviteCodeEncrypted: mods.encryptHouseholdCode(codeV2),
      keyVersion: 2,
      maxGuests: 2,
      source: 'HOST_MANUAL',
    },
  });

  assert.equal(mods.decryptHouseholdCode(encV1), codeV1);

  for (const c of [codeV1, codeV2]) {
    const res = await fetch(`${baseUrl}/api/public/invitations/${inv.slug}/gate/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: c }),
    });
    assert.equal(res.status, 200, `Rotated key verification failed for ${c}`);
  }
});

test('H4, H5, H6 & H7 on real throwaway DB: Shared PG rate-limit escalation, PAID order + 100% coupon audit, event-floor expiry, dispute review', async () => {
  const storeA = new mods.PgRateLimitStore('sharedtest:');
  const storeB = new mods.PgRateLimitStore('sharedtest:');
  const r1 = await storeA.increment('ip1:slug1');
  const r2 = await storeB.increment('ip1:slug1');
  assert.equal(r1.totalHits, 1);
  assert.equal(r2.totalHits, 2);

  for (let i = 0; i < 21; i++) {
    await mods.incrementGlobalSlugFailures('real-db-gate-test');
  }
  const guestBlockedRes = await fetch(`${baseUrl}/api/public/invitations/real-db-gate-test/gate/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: 'V2CODE-77' }),
  });
  assert.equal(guestBlockedRes.status, 403);
  assert.equal(((await guestBlockedRes.json()) as any).error, 'CHALLENGE_REQUIRED');

  const guestChallengeRes = await fetch(`${baseUrl}/api/public/invitations/real-db-gate-test/gate/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: 'V2CODE-77', challengeProof: 'turnstile-ok' }),
  });
  assert.equal(guestChallengeRes.status, 200);

  const alertAudit = await testPrisma.auditLog.findFirst({
    where: { action: 'GATE_BRUTEFORCE_ESCALATED' },
  });
  assert.ok(alertAudit);

  const host = await testPrisma.user.create({
    data: { email: 'publish-db@example.com', passwordHash: 'hash', name: 'Pub Host' },
  });
  const ct = await testPrisma.contentType.findUniqueOrThrow({ where: { slug: 'wedding-db-test' } });
  const theme = await testPrisma.theme.findUniqueOrThrow({ where: { slug: 'royal-db-test' } });

  const farEventDate = new Date(Date.now() + 500 * 86_400_000);
  const inv2 = await testPrisma.invitation.create({
    data: {
      userId: host.id,
      contentTypeId: ct.id,
      contentSchemaVersion: 1,
      draftThemeId: theme.id,
      title: 'Far Wedding',
      slug: 'far-wedding-db',
      status: InvitationStatus.DRAFT,
      events: {
        create: { name: 'Reception', eventDate: farEventDate, showEvent: true },
      },
    },
  });

  await assert.rejects(
    () => testPrisma.$transaction((tx) => mods.verifyAndPreparePublish(tx, inv2.id)),
    (e: any) => e?.code === 'ENTITLEMENT_REQUIRED'
  );

  const cpn = await testPrisma.couponCode.create({
    data: {
      code: 'DBFREE100',
      currency: 'INR',
      discountType: 'PERCENTAGE',
      discountValue: 10000,
      maxTotalUses: 5,
      startsAt: new Date(Date.now() - 60_000),
      endsAt: new Date(Date.now() + 86_400_000),
      isActive: true,
    },
  });
  const checkout = await mods.createCheckoutOrder(testPrisma, {
    userId: host.id,
    invitationId: inv2.id,
    themeId: theme.id,
    couponCode: cpn.code,
    idempotencyKey: 'db-idem-free100',
  });
  assert.equal(checkout.order.status, OrderStatus.PAID);

  const couponAudit = await testPrisma.auditLog.findFirst({
    where: { resourceId: cpn.id, action: 'COUPON_REDEEMED' },
  });
  assert.ok(couponAudit);

  const prep = await testPrisma.$transaction(async (tx) => {
    await mods.lockInvitationForUpdate(tx, inv2.id);
    const p = await mods.verifyAndPreparePublish(tx, inv2.id);
    await tx.invitation.update({
      where: { id: inv2.id },
      data: {
        status: InvitationStatus.PUBLISHED,
        publishedThemeId: theme.id,
        publishedAt: new Date(),
        publishedRevision: 1,
        publishedSnapshotJson: { title: inv2.title },
        expiresAt: p.expiresAt,
        retentionUntil: p.retentionUntil,
      },
    });
    return p;
  });
  assert.ok(prep.expiresAt.getTime() > farEventDate.getTime() + 85 * 86_400_000);

  // Create a paid upgrade/fresh invitation via real checkout + captureAndSettleOrder so ledger lots & triggers match cleanly
  const inv3 = await testPrisma.invitation.create({
    data: {
      userId: host.id,
      contentTypeId: ct.id,
      contentSchemaVersion: 1,
      draftThemeId: theme.id,
      title: 'Paid Dispute Wedding',
      slug: 'paid-dispute-db',
      status: InvitationStatus.DRAFT,
      events: { create: { name: 'Wedding', eventDate: farEventDate, showEvent: true } },
    },
  });
  const coPaid = await mods.createCheckoutOrder(testPrisma, {
    userId: host.id,
    invitationId: inv3.id,
    themeId: theme.id,
    idempotencyKey: 'db-disp-co-1',
  });
  await mods.captureAndSettleOrder(testPrisma, {
    paymentId: coPaid.order.payments[0].id,
    gatewayPaymentId: 'pay_db_disp_1',
    signatureVerified: true,
  });
  await testPrisma.$transaction(async (tx) => {
    await mods.lockInvitationForUpdate(tx, inv3.id);
    const p3 = await mods.verifyAndPreparePublish(tx, inv3.id);
    await tx.invitation.update({
      where: { id: inv3.id },
      data: {
        status: InvitationStatus.PUBLISHED,
        publishedThemeId: theme.id,
        publishedAt: new Date(),
        publishedRevision: 1,
        publishedSnapshotJson: { title: inv3.title },
        expiresAt: p3.expiresAt,
        retentionUntil: p3.retentionUntil,
      },
    });
  });

  const dispCreated = JSON.stringify({
    event: 'payment.dispute.created',
    created_at: 1795852000,
    payload: { dispute: { entity: { id: 'dp1', payment_id: 'pay_db_disp_1' } } },
  });
  await mods.processRazorpayWebhookEvent(testPrisma, {
    rawBody: dispCreated,
    signature: crypto.createHmac('sha256', WEBHOOK_SECRET).update(dispCreated).digest('hex'),
    eventIdHeader: 'evt_db_dp1',
    webhookSecret: WEBHOOK_SECRET,
  });
  const afterDisputeCreated = await testPrisma.invitation.findUniqueOrThrow({ where: { id: inv3.id } });
  assert.equal(afterDisputeCreated.status, InvitationStatus.SUSPENDED_UNPAID);

  const dispWon = JSON.stringify({
    event: 'payment.dispute.won',
    created_at: 1795853000,
    payload: { dispute: { entity: { id: 'dp1', payment_id: 'pay_db_disp_1' } } },
  });
  await mods.processRazorpayWebhookEvent(testPrisma, {
    rawBody: dispWon,
    signature: crypto.createHmac('sha256', WEBHOOK_SECRET).update(dispWon).digest('hex'),
    eventIdHeader: 'evt_db_dpwon',
    webhookSecret: WEBHOOK_SECRET,
  });
  const afterDisputeWon = await testPrisma.invitation.findUniqueOrThrow({ where: { id: inv3.id } });
  assert.equal(afterDisputeWon.status, InvitationStatus.SUSPENDED_UNPAID);
  assert.match(afterDisputeWon.moderationReason || '', /review/i);
  const wonAudit = await testPrisma.auditLog.findFirst({
    where: { resourceId: inv3.id, action: 'DISPUTE_WON_NEEDS_REVIEW' },
  });
  assert.ok(wonAudit);
});

test('P4 & P5 on real throwaway DB: Expired rate_limit_entries cleanup, RLS verification on media_assets/rate_limit_entries, and timezone cascade', async () => {
  await testPrisma.$executeRaw`
    INSERT INTO "rate_limit_entries" ("key", "hits", "reset_at")
    VALUES
      ('purge-test:expired-1', 5, NOW() - INTERVAL '10 minutes'),
      ('purge-test:active-1', 2, NOW() + INTERVAL '30 minutes')
    ON CONFLICT ("key") DO UPDATE SET "hits" = EXCLUDED."hits", "reset_at" = EXCLUDED."reset_at"
  `;

  const deletedCount = await mods.purgeExpiredRateLimitEntries();
  assert.ok(deletedCount >= 1, `Expected at least 1 expired row purged, got ${deletedCount}`);

  const remaining = await testPrisma.$queryRaw<Array<{ key: string }>>`
    SELECT "key" FROM "rate_limit_entries" WHERE "key" LIKE 'purge-test:%'
  `;
  assert.deepEqual(remaining.map((r) => r.key), ['purge-test:active-1']);

  const rlsRows = await testPrisma.$queryRaw<Array<{ tablename: string; rowsecurity: boolean }>>`
    SELECT "tablename", "rowsecurity" FROM pg_tables
    WHERE schemaname = 'public' AND "tablename" IN ('rate_limit_entries', 'media_assets')
  `;
  assert.equal(rlsRows.length, 2);
  for (const row of rlsRows) {
    assert.equal(row.rowsecurity, true, `Expected RLS enabled on ${row.tablename}`);
  }

  // P4: settings.timezone fallback + per-event override serialization
  const publicView = mods.formatPublicInvitationView({
    id: 'tz-test-inv',
    slug: 'tz-test',
    title: 'Aarav & Meera',
    language: 'en',
    visibilityMode: VisibilityMode.PUBLIC_LINK,
    contentType: { slug: 'wedding' },
    owner: { name: 'Host' },
    mediaAssets: [],
    guestbookWishes: [],
    draftTheme: {
      id: 'theme-tz',
      slug: 'royal-jaipur',
      name: 'Royal Jaipur',
      category: 'wedding',
      archetype: { componentKey: 'RoyalJaipurTemplate', tokenSchemaJson: {} },
    },
    customFieldsJson: { settings: { timezone: 'America/New_York' } },
    events: [
      { id: 'ev-default', name: 'Mehendi', timezone: '', eventDate: new Date('2027-02-12T00:00:00Z'), showEvent: true },
      { id: 'ev-override', name: 'London Dinner', timezone: 'Europe/London', eventDate: new Date('2027-02-13T00:00:00Z'), showEvent: true },
    ],
  });
  assert.equal(publicView.timezone, 'America/New_York');
  assert.equal(publicView.events[0].timezone, 'America/New_York');
  assert.equal(publicView.events[1].timezone, 'Europe/London');
});
