import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import type { Server } from 'node:http';
import bcrypt from 'bcryptjs';
import {
  CommissionStatus,
  InvitationStatus,
  PartnerStatus,
  PrismaClient,
  UserStatus,
  WalletLedgerType,
  WithdrawalStatus,
} from '@prisma/client';

const THROWAWAY_ADMIN_URL = 'postgresql://wedding_admin:admin123@localhost:5432/wedding_saas';
const TEST_DB_NAME = 'invitehub_test_partner';
const TEST_DB_URL =
  process.env.TEST_PARTNER_DATABASE_URL ||
  `postgresql://wedding_admin:admin123@localhost:5432/${TEST_DB_NAME}?schema=public`;
const PSQL_TEST_DB_URL = TEST_DB_URL.replace(/\?.*$/, '');

const STRONG_ACCESS = 'A1_test_access_secret_key_with_more_than_32_characters_0123456789';
const STRONG_REFRESH = 'B2_test_refresh_secret_key_with_more_than_32_characters_9876543210';

let testPrisma: PrismaClient;
let server: Server;
let baseUrl: string;

let mods: {
  assertPublicTablesRlsEnabled: typeof import('../src/lib/rlsCheck').assertPublicTablesRlsEnabled;
  computePricingQuote: typeof import('../src/modules/pricing/pricingEngine').computePricingQuote;
  createCheckoutOrder: typeof import('../src/modules/checkout/checkoutService').createCheckoutOrder;
  captureAndSettleOrder: typeof import('../src/modules/checkout/checkoutService').captureAndSettleOrder;
  creditCommissionOnSettledOrder: typeof import('../src/modules/partners/partnerService').creditCommissionOnSettledOrder;
  initiateRefund: typeof import('../src/modules/refunds/refundService').initiateRefund;
  settleRefundWebhook: typeof import('../src/modules/refunds/refundService').settleRefundWebhook;
  setWhatsAppDispatcherForTests: typeof import('../src/lib/adminNotifications').setWhatsAppDispatcherForTests;
  generateAccessToken: typeof import('../src/lib/jwt').generateAccessToken;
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

async function jsonReq(
  pathname: string,
  options: { method?: string; token?: string; body?: unknown } = {}
): Promise<{ status: number; data: any }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  const res = await fetch(`${baseUrl}${pathname}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

before(async () => {
  setupThrowawayDatabase();

  process.env.NODE_ENV = 'test';
  process.env.SKIP_DOTENV = '1';
  process.env.DATABASE_URL = TEST_DB_URL;
  process.env.DIRECT_URL = TEST_DB_URL;
  process.env.JWT_SECRET = STRONG_ACCESS;
  process.env.JWT_REFRESH_SECRET = STRONG_REFRESH;
  process.env.CORS_ORIGIN = 'https://invitehub.example';
  process.env.RAZORPAY_WEBHOOK_SECRET = 'rzp_test_webhook_secret_0123456789';
  process.env.HOUSEHOLD_CODE_PEPPER = 'pepper_v1_secret_0123456789abcdef';
  process.env.HOUSEHOLD_CODE_ENCRYPTION_KEY = 'enc_key_v1_0123456789abcdef0123456789';
  process.env.HOUSEHOLD_CODE_KEY_VERSION = '1';
  process.env.ADMIN_EMAIL = 'admin-alerts@invitestudio.test';

  const [
    envMod,
    rlsMod,
    pricingMod,
    checkoutMod,
    partnerSvcMod,
    refundMod,
    notifMod,
    jwtMod,
    prismaMod,
    appMod,
  ] = await Promise.all([
    import('../src/config/env'),
    import('../src/lib/rlsCheck'),
    import('../src/modules/pricing/pricingEngine'),
    import('../src/modules/checkout/checkoutService'),
    import('../src/modules/partners/partnerService'),
    import('../src/modules/refunds/refundService'),
    import('../src/lib/adminNotifications'),
    import('../src/lib/jwt'),
    import('../src/lib/prisma'),
    import('../src/index'),
  ]);

  envMod.resetEnvCacheForTests();
  mods = {
    assertPublicTablesRlsEnabled: rlsMod.assertPublicTablesRlsEnabled,
    computePricingQuote: pricingMod.computePricingQuote,
    createCheckoutOrder: checkoutMod.createCheckoutOrder,
    captureAndSettleOrder: checkoutMod.captureAndSettleOrder,
    creditCommissionOnSettledOrder: partnerSvcMod.creditCommissionOnSettledOrder,
    initiateRefund: refundMod.initiateRefund,
    settleRefundWebhook: refundMod.settleRefundWebhook,
    setWhatsAppDispatcherForTests: notifMod.setWhatsAppDispatcherForTests,
    generateAccessToken: jwtMod.generateAccessToken,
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
  mods?.setWhatsAppDispatcherForTests(null);
  if (server) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  if (testPrisma) {
    await testPrisma.$disconnect();
  }
});

test('Partner Program E2E (migration, RBAC isolation, promo codes, wallet ledger, withdrawals, notifications & RLS)', async () => {
  // 1. Verify RLS is enabled across all public tables AND migration renamed legacy role/setting cleanly
  const rls = await mods.assertPublicTablesRlsEnabled(testPrisma);
  assert.ok(rls.totalTables >= 64, `Expected >= 64 tables with RLS, got ${rls.totalTables}`);
  assert.deepEqual(rls.disabledTables, []);

  const migratedPartnerRole = await testPrisma.role.findUnique({ where: { key: 'PARTNER' } });
  assert.ok(migratedPartnerRole, 'PARTNER role should be seeded by migration');
  assert.equal(migratedPartnerRole.name, 'Partner');
  const legacyRole = await testPrisma.role.findUnique({ where: { key: 'INFLUENCER' } });
  assert.equal(legacyRole, null, 'Legacy INFLUENCER role should no longer exist');

  const partnerSetting = await testPrisma.platformSetting.findUnique({
    where: { key: 'partner.min_withdrawal_minor' },
  });
  assert.ok(partnerSetting, 'partner.min_withdrawal_minor setting should exist');
  const legacySetting = await testPrisma.platformSetting.findUnique({
    where: { key: 'influencer.min_withdrawal_minor' },
  });
  assert.equal(legacySetting, null, 'Legacy influencer.min_withdrawal_minor setting should be migrated');

  // 2. Seed baseline Admin, Host customer, and ₹1000 Template in throwaway DB
  const passwordHash = await bcrypt.hash('StrongPass1', 10);
  const superAdminRole = await testPrisma.role.upsert({
    where: { key: 'SUPER_ADMIN' },
    create: { key: 'SUPER_ADMIN', name: 'Super Admin', isSystem: true, isStaffRole: true },
    update: {},
  });
  const hostRole = await testPrisma.role.upsert({
    where: { key: 'HOST' },
    create: { key: 'HOST', name: 'Host User', isSystem: true, isStaffRole: false },
    update: {},
  });

  const adminUser = await testPrisma.user.create({
    data: {
      name: 'Studio Master Admin',
      email: 'master@invitestudio.test',
      passwordHash,
      status: UserStatus.ACTIVE,
      emailVerifiedAt: new Date(),
    },
  });
  await testPrisma.userRole.create({
    data: { userId: adminUser.id, roleId: superAdminRole.id },
  });

  const hostUser = await testPrisma.user.create({
    data: {
      name: 'Meera Bride',
      email: 'meera@customer.test',
      phone: '+919988776655',
      passwordHash,
      status: UserStatus.ACTIVE,
      emailVerifiedAt: new Date(),
    },
  });
  await testPrisma.userRole.create({
    data: { userId: hostUser.id, roleId: hostRole.id },
  });

  const ct = await testPrisma.contentType.create({
    data: { slug: 'wedding-partner-test', name: 'Wedding Test' },
  });
  await testPrisma.contentTypeVersion.create({
    data: { contentTypeId: ct.id, schemaVersion: 1, fieldsSnapshotJson: [] },
  });
  const arch = await testPrisma.templateArchetype.create({
    data: { componentKey: 'GulabMahalArch', displayName: 'Gulab Mahal', supportedSections: ['HERO_BANNER'] },
  });
  await testPrisma.templateArchetypeVersion.create({
    data: { archetypeId: arch.id, schemaVersion: 1, supportedSections: ['HERO_BANNER'], tokenSchemaJson: {} },
  });
  const theme = await testPrisma.theme.create({
    data: {
      slug: 'gulab-partner-test',
      name: 'Gulab Mahal Luxury',
      archetypeId: arch.id,
      archetypeSchemaVersion: 1,
      primaryContentTypeId: ct.id,
      features: [],
      availability: 'AVAILABLE',
    },
  });
  await testPrisma.templatePricing.create({
    data: {
      themeId: theme.id,
      currency: 'INR',
      basePriceMinor: 100000,
      isActive: true,
      isCouponEligible: true,
    },
  });

  const inv1 = await testPrisma.invitation.create({
    data: {
      userId: hostUser.id,
      contentTypeId: ct.id,
      contentSchemaVersion: 1,
      draftThemeId: theme.id,
      title: 'Aarav & Meera Wedding',
      slug: 'aarav-meera-partner-test',
      status: InvitationStatus.DRAFT,
    },
  });

  // Authenticate Admin & Customer via real /api/auth/login
  const adminLoginRes = await jsonReq('/api/auth/login', {
    method: 'POST',
    body: { email: adminUser.email, password: 'StrongPass1' },
  });
  assert.equal(adminLoginRes.status, 200);
  const adminToken = adminLoginRes.data.accessToken as string;

  const hostLoginRes = await jsonReq('/api/auth/login', {
    method: 'POST',
    body: { email: hostUser.email, password: 'StrongPass1' },
  });
  assert.equal(hostLoginRes.status, 200);
  const hostToken = hostLoginRes.data.accessToken as string;

  // Verify generic /api/admin/users rejects PARTNER provisioning cleanly with 400
  const genericCreatePartnerRes = await jsonReq('/api/admin/users', {
    method: 'POST',
    token: adminToken,
    body: {
      name: 'Blocked Direct Partner',
      email: 'blocked-direct@partner.test',
      password: 'Password1',
      roleKey: 'PARTNER',
    },
  });
  assert.equal(genericCreatePartnerRes.status, 400);
  assert.equal(genericCreatePartnerRes.data.error, 'USE_PARTNER_PROVISIONING');

  // 3. Admin creates Partner ANSH20 (20% discount = 2000 bps, 40% commission = 4000 bps)
  const createPartnerRes = await jsonReq('/api/admin/partners', {
    method: 'POST',
    token: adminToken,
    body: {
      name: 'Ansh Verma',
      email: 'ansh@partner.test',
      password: 'Password1',
      phone: '+919876543210',
      promoCode: 'ANSH20',
      discountBps: 2000,
      commissionBps: 4000,
      status: PartnerStatus.ACTIVE,
      socialHandle: '@anshpartners',
    },
  });
  assert.equal(createPartnerRes.status, 201);
  assert.equal(createPartnerRes.data.partner.promoCode, 'ANSH20');
  const partnerId = createPartnerRes.data.partner.id as string;

  // Admin can update Partner promo code and details cleanly, then restore ANSH20
  const editPromoRes = await jsonReq(`/api/admin/partners/${partnerId}`, {
    method: 'PUT',
    token: adminToken,
    body: { promoCode: 'ANSHVIP', notes: 'Preferred studio partner' },
  });
  assert.equal(editPromoRes.status, 200);
  assert.equal(editPromoRes.data.partner.promoCode, 'ANSHVIP');

  const restorePromoRes = await jsonReq(`/api/admin/partners/${partnerId}`, {
    method: 'PUT',
    token: adminToken,
    body: { promoCode: 'ANSH20' },
  });
  assert.equal(restorePromoRes.status, 200);
  assert.equal(restorePromoRes.data.partner.promoCode, 'ANSH20');

  // Duplicate promo code rejected cleanly
  const dupPromoRes = await jsonReq('/api/admin/partners', {
    method: 'POST',
    token: adminToken,
    body: {
      name: 'Second Partner',
      email: 'second@partner.test',
      password: 'Password1',
      promoCode: 'ANSH20',
    },
  });
  assert.equal(dupPromoRes.status, 409);

  // 4. Authenticate as Partner via real /api/auth/login, verify refresh & logout, and enforce STRICT ROLE ISOLATION
  const partnerLoginRes = await jsonReq('/api/auth/login', {
    method: 'POST',
    body: { email: 'ansh@partner.test', password: 'Password1' },
  });
  assert.equal(partnerLoginRes.status, 200);
  assert.equal(partnerLoginRes.data.user.role, 'PARTNER');
  const partnerToken = partnerLoginRes.data.accessToken as string;
  const partnerRefreshToken = partnerLoginRes.data.refreshToken as string;

  const refreshRes = await jsonReq('/api/auth/refresh', {
    method: 'POST',
    body: { refreshToken: partnerRefreshToken },
  });
  assert.equal(refreshRes.status, 200);
  assert.ok(refreshRes.data.accessToken);

  // Partner blocked from Customer routes & Admin routes
  const partnerOnHostRes = await jsonReq('/api/host/invitations', { token: partnerToken });
  assert.equal(partnerOnHostRes.status, 403);
  assert.equal(partnerOnHostRes.data.error, 'FORBIDDEN_ROLE');

  const partnerOnAdminRes = await jsonReq('/api/admin/partners', { token: partnerToken });
  assert.equal(partnerOnAdminRes.status, 403);

  const partnerOnAdminUsersRes = await jsonReq('/api/admin/users', { token: partnerToken });
  assert.equal(partnerOnAdminUsersRes.status, 403);

  // Legacy INFLUENCER token cannot escalate to Host or Partner routes
  const legacyToken = mods.generateAccessToken({
    userId: hostUser.id,
    email: hostUser.email,
    role: 'INFLUENCER',
  });
  const legacyOnHostRes = await jsonReq('/api/host/invitations', { token: legacyToken });
  assert.equal(legacyOnHostRes.status, 403);
  const legacyOnPartnerRes = await jsonReq('/api/partner/dashboard', { token: legacyToken });
  assert.equal(legacyOnPartnerRes.status, 403);

  // Normal Customer, Admin & Unauthenticated blocked from Partner portal routes
  const hostOnPartnerRes = await jsonReq('/api/partner/dashboard', { token: hostToken });
  assert.equal(hostOnPartnerRes.status, 403);

  const adminOnPartnerRes = await jsonReq('/api/partner/dashboard', { token: adminToken });
  assert.equal(adminOnPartnerRes.status, 403);

  const anonOnPartnerRes = await jsonReq('/api/partner/dashboard');
  assert.equal(anonOnPartnerRes.status, 401);

  const anonOnAdminPartnerRes = await jsonReq('/api/admin/partners');
  assert.equal(anonOnAdminPartnerRes.status, 401);

  // Partner logout endpoint works cleanly
  const logoutRes = await jsonReq('/api/auth/logout', { method: 'POST', token: partnerToken });
  assert.equal(logoutRes.status, 200);

  // 5. Quote Engine: Customer gets exact 20% off (₹1000 -> ₹200 off -> ₹800 final payable)
  const quoteRes = await jsonReq(`/api/host/invitations/${inv1.id}/quote`, {
    method: 'POST',
    token: hostToken,
    body: { themeId: theme.id, currency: 'INR', couponCode: 'ANSH20' },
  });
  assert.equal(quoteRes.status, 200);
  assert.equal(quoteRes.data.quote.subtotalMinor, 100000);
  assert.equal(quoteRes.data.quote.couponDiscountMinor, 20000);
  assert.equal(quoteRes.data.quote.totalPayableMinor, 80000);
  assert.equal(quoteRes.data.quote.appliedCoupon.isPartnerPromo, true);
  assert.equal(quoteRes.data.quote.appliedCoupon.partnerId, partnerId);
  assert.equal(quoteRes.data.quote.appliedCoupon.discountBps, 2000);

  // Self-referral check on pricing engine (partner user cannot use own ANSH20)
  const partnerUserRow = await testPrisma.user.findUniqueOrThrow({ where: { email: 'ansh@partner.test' } });
  const partnerSelfInv = await testPrisma.invitation.create({
    data: {
      userId: partnerUserRow.id,
      contentTypeId: ct.id,
      contentSchemaVersion: 1,
      draftThemeId: theme.id,
      title: 'Self Referral Attempt',
      slug: 'self-ref-attempt-partner',
      status: InvitationStatus.DRAFT,
    },
  });
  await assert.rejects(
    () =>
      mods.computePricingQuote(testPrisma, {
        userId: partnerUserRow.id,
        invitationId: partnerSelfInv.id,
        themeId: theme.id,
        currency: 'INR',
        couponCode: 'ANSH20',
      }),
    (e: any) => e?.code === 'SELF_REFERRAL_FORBIDDEN'
  );

  // 6. Track WhatsApp & Email dispatch on Checkout Settlement + verify zero duplicate commission credits
  const whatsappAlerts: Array<{ toDigits: string; message: string; eventType: string }> = [];
  mods.setWhatsAppDispatcherForTests(async (payload) => {
    whatsappAlerts.push(payload);
  });

  const co1 = await mods.createCheckoutOrder(testPrisma, {
    userId: hostUser.id,
    invitationId: inv1.id,
    themeId: theme.id,
    currency: 'INR',
    couponCode: 'ANSH20',
    idempotencyKey: 'partner-co-1',
  });
  assert.equal(co1.order.totalPayableMinor, 80000);

  // Commission exists as PENDING (40% of 80000 = 32000) before payment settles
  const pendingComm = await testPrisma.partnerCommission.findUniqueOrThrow({
    where: { orderId: co1.order.id },
  });
  assert.equal(pendingComm.status, CommissionStatus.PENDING);
  assert.equal(pendingComm.commissionAmountMinor, 32000);

  await mods.captureAndSettleOrder(testPrisma, {
    paymentId: co1.order.payments[0].id,
    gatewayPaymentId: 'pay_partner_1',
    signatureVerified: true,
  });

  // Calling creditCommissionOnSettledOrder a second time MUST remain idempotent (never double credit!)
  await testPrisma.$transaction((tx) =>
    mods.creditCommissionOnSettledOrder(tx, {
      orderId: co1.order.id,
      orderNumber: co1.order.orderNumber,
      now: new Date(),
    })
  );

  const creditedProfile = await testPrisma.partnerProfile.findUniqueOrThrow({
    where: { id: partnerId },
  });
  assert.equal(creditedProfile.walletAvailableMinor, 32000);
  assert.equal(creditedProfile.totalEarnedMinor, 32000);
  assert.equal(whatsappAlerts.some((a) => a.eventType === 'PARTNER_SALE'), true);

  // Admin sales tracking & partner activity reflect exact sale
  const adminDirRes = await jsonReq('/api/admin/partners', { token: adminToken });
  assert.equal(adminDirRes.status, 200);
  assert.equal(adminDirRes.data.summary.totalPartners, 1);
  assert.equal(adminDirRes.data.summary.activePartners, 1);

  const adminActivityRes = await jsonReq(`/api/admin/partners/${partnerId}`, { token: adminToken });
  assert.equal(adminActivityRes.status, 200);
  assert.equal(adminActivityRes.data.partner.promoCode, 'ANSH20');
  assert.equal(adminActivityRes.data.commissions.length, 1);

  const adminSalesRes = await jsonReq(`/api/admin/partners/sales?partnerId=${partnerId}`, {
    token: adminToken,
  });
  assert.equal(adminSalesRes.status, 200);
  assert.equal(adminSalesRes.data.sales.length, 1);
  assert.equal(adminSalesRes.data.sales[0].promoCode, 'ANSH20');
  assert.equal(adminSalesRes.data.sales[0].partnerId, partnerId);
  assert.equal(adminSalesRes.data.sales[0].originalAmountMinor, 100000);
  assert.equal(adminSalesRes.data.sales[0].discountAmountMinor, 20000);
  assert.equal(adminSalesRes.data.sales[0].finalPaidMinor, 80000);
  assert.equal(adminSalesRes.data.sales[0].commissionAmountMinor, 32000);

  // 7. Partner UPI validation, dashboard read, and withdrawal reservation / duplicate protection
  const badUpiRes = await jsonReq('/api/partner/profile', {
    method: 'PUT',
    token: partnerToken,
    body: { upiId: 'not-valid-upi' },
  });
  assert.equal(badUpiRes.status, 400);

  const goodUpiRes = await jsonReq('/api/partner/profile', {
    method: 'PUT',
    token: partnerToken,
    body: { upiId: 'ansh.verma@okaxis', socialHandle: '@ansh.verified' },
  });
  assert.equal(goodUpiRes.status, 200);
  assert.equal(goodUpiRes.data.upiId, 'ansh.verma@okaxis');

  // Withdraw ₹200 (20000 paise) -> reserved immediately (avail drops 32000 -> 12000, reserved 20000)
  const wd1Res = await jsonReq('/api/partner/withdrawals', {
    method: 'POST',
    token: partnerToken,
    body: { amountMinor: 20000, upiId: 'ansh.verma@okaxis' },
  });
  assert.equal(wd1Res.status, 201);
  const wd1Id = wd1Res.data.withdrawal.id as string;
  assert.equal(whatsappAlerts.some((a) => a.eventType === 'WITHDRAWAL_REQUEST'), true);

  // Duplicate withdrawal exceeding remaining available (12000) blocked!
  const dupWdRes = await jsonReq('/api/partner/withdrawals', {
    method: 'POST',
    token: partnerToken,
    body: { amountMinor: 20000, upiId: 'ansh.verma@okaxis' },
  });
  assert.equal(dupWdRes.status, 409);
  assert.equal(dupWdRes.data.error, 'INSUFFICIENT_WALLET_BALANCE');

  // Withdraw remaining ₹120 (12000 paise) and test Admin REJECT -> refunds balance back cleanly!
  const wd2Res = await jsonReq('/api/partner/withdrawals', {
    method: 'POST',
    token: partnerToken,
    body: { amountMinor: 12000, upiId: 'ansh.verma@okaxis' },
  });
  assert.equal(wd2Res.status, 201);
  const wd2Id = wd2Res.data.withdrawal.id as string;

  const rejectWd2Res = await jsonReq(`/api/admin/partners/withdrawals/${wd2Id}/reject`, {
    method: 'POST',
    token: adminToken,
    body: { reason: 'Testing rejection refund flow' },
  });
  assert.equal(rejectWd2Res.status, 200);
  assert.equal(rejectWd2Res.data.withdrawal.status, WithdrawalStatus.REJECTED);

  // Admin approves wd1 & marks PAID with manual GPay UTR Reference
  const approveWd1Res = await jsonReq(`/api/admin/partners/withdrawals/${wd1Id}/approve`, {
    method: 'POST',
    token: adminToken,
  });
  assert.equal(approveWd1Res.status, 200);
  assert.equal(approveWd1Res.data.withdrawal.status, WithdrawalStatus.APPROVED);

  const markPaidRes = await jsonReq(`/api/admin/partners/withdrawals/${wd1Id}/mark-paid`, {
    method: 'POST',
    token: adminToken,
    body: { utrReference: 'GPAYUTR987654321', paymentNotes: 'Transferred manually via GPay' },
  });
  assert.equal(markPaidRes.status, 200);
  assert.equal(markPaidRes.data.withdrawal.status, WithdrawalStatus.PAID);
  assert.equal(markPaidRes.data.withdrawal.utrReference, 'GPAYUTR987654321');

  // Verify Partner Dashboard final financial totals & immutable Wallet Ledger
  const partnerDashRes = await jsonReq('/api/partner/dashboard', { token: partnerToken });
  assert.equal(partnerDashRes.status, 200);
  assert.equal(partnerDashRes.data.metrics.totalSalesMinor, 80000);
  assert.equal(partnerDashRes.data.metrics.totalOrders, 1);
  assert.equal(partnerDashRes.data.metrics.totalCommissionEarnedMinor, 32000);
  assert.equal(partnerDashRes.data.metrics.availableBalanceMinor, 12000);
  assert.equal(partnerDashRes.data.metrics.pendingWithdrawalMinor, 0);
  assert.equal(partnerDashRes.data.metrics.paidCommissionMinor, 20000);
  assert.equal(
    partnerDashRes.data.withdrawals.find((w: any) => w.id === wd1Id)?.utrReference,
    'GPAYUTR987654321'
  );
  assert.ok(
    partnerDashRes.data.walletLedger.some((l: any) => l.entryType === WalletLedgerType.WITHDRAWAL_PAID_DEBIT)
  );
  assert.ok(
    partnerDashRes.data.walletLedger.some((l: any) => l.entryType === WalletLedgerType.WITHDRAWAL_RELEASE_REJECTED)
  );

  // 8. Second checkout order -> Full Refund reverses credited commission cleanly!
  const inv2 = await testPrisma.invitation.create({
    data: {
      userId: hostUser.id,
      contentTypeId: ct.id,
      contentSchemaVersion: 1,
      draftThemeId: theme.id,
      title: 'Second Promo Order',
      slug: 'second-promo-order-partner',
      status: InvitationStatus.DRAFT,
    },
  });
  const co2 = await mods.createCheckoutOrder(testPrisma, {
    userId: hostUser.id,
    invitationId: inv2.id,
    themeId: theme.id,
    currency: 'INR',
    couponCode: 'ANSH20',
    idempotencyKey: 'partner-co-2',
  });
  await mods.captureAndSettleOrder(testPrisma, {
    paymentId: co2.order.payments[0].id,
    gatewayPaymentId: 'pay_partner_2',
    signatureVerified: true,
  });

  // Available should now be 12000 + 32000 = 44000
  const beforeRefundProfile = await testPrisma.partnerProfile.findUniqueOrThrow({
    where: { id: partnerId },
  });
  assert.equal(beforeRefundProfile.walletAvailableMinor, 44000);

  const refundInit = await mods.initiateRefund(testPrisma, {
    paymentId: co2.order.payments[0].id,
    amountMinor: 80000,
    refundScope: 'FULL_PAYMENT_REFUND',
    reason: 'Customer requested cancellation',
    idempotencyKey: 'partner-ref-2',
    initiatedByAdminId: adminUser.id,
  });
  await mods.settleRefundWebhook(testPrisma, {
    refundId: refundInit.refund.id,
    gatewayRefundId: 'rfnd_partner_2',
    succeeded: true,
  });

  const reversedComm = await testPrisma.partnerCommission.findUniqueOrThrow({
    where: { orderId: co2.order.id },
  });
  assert.equal(reversedComm.status, CommissionStatus.REVERSED);

  const afterRefundProfile = await testPrisma.partnerProfile.findUniqueOrThrow({
    where: { id: partnerId },
  });
  assert.equal(afterRefundProfile.walletAvailableMinor, 12000);

  // 9. Paused partner promo code cannot be used on a fresh checkout quote, and Suspended partner loses portal access
  const inv3 = await testPrisma.invitation.create({
    data: {
      userId: hostUser.id,
      contentTypeId: ct.id,
      contentSchemaVersion: 1,
      draftThemeId: theme.id,
      title: 'Paused Promo Check',
      slug: 'paused-promo-check-partner',
      status: InvitationStatus.DRAFT,
    },
  });
  const pauseRes = await jsonReq(`/api/admin/partners/${partnerId}`, {
    method: 'PUT',
    token: adminToken,
    body: { status: PartnerStatus.PAUSED },
  });
  assert.equal(pauseRes.status, 200);

  const pausedQuoteRes = await jsonReq(`/api/host/invitations/${inv3.id}/quote`, {
    method: 'POST',
    token: hostToken,
    body: { themeId: theme.id, currency: 'INR', couponCode: 'ANSH20' },
  });
  assert.equal(pausedQuoteRes.status, 400);

  const suspendRes = await jsonReq(`/api/admin/partners/${partnerId}`, {
    method: 'PUT',
    token: adminToken,
    body: { status: PartnerStatus.SUSPENDED },
  });
  assert.equal(suspendRes.status, 200);

  const suspendedDashRes = await jsonReq('/api/partner/dashboard', { token: partnerToken });
  assert.equal(suspendedDashRes.status, 403);
  assert.equal(suspendedDashRes.data.error, 'PARTNER_SUSPENDED');

  const reactivateRes = await jsonReq(`/api/admin/partners/${partnerId}`, {
    method: 'PUT',
    token: adminToken,
    body: { status: PartnerStatus.ACTIVE },
  });
  assert.equal(reactivateRes.status, 200);

  const reactivatedDashRes = await jsonReq('/api/partner/dashboard', { token: partnerToken });
  assert.equal(reactivatedDashRes.status, 200);

  // Admin notification feed recorded both Email & WhatsApp entries
  const notifRes = await jsonReq('/api/admin/partners/notifications', { token: adminToken });
  assert.equal(notifRes.status, 200);
  assert.ok(notifRes.data.notifications.length >= 4);
  assert.ok(notifRes.data.notifications.some((n: any) => n.channel === 'WHATSAPP' && Boolean(n.deepLinkUrl)));

  // Verify robots.txt blocks /partner/ and not legacy /influencer/
  const robotsRes = await fetch(`${baseUrl}/robots.txt`);
  assert.equal(robotsRes.status, 200);
  const robotsBody = await robotsRes.text();
  assert.match(robotsBody, /Disallow: \/partner\//);
  assert.doesNotMatch(robotsBody, /influencer/i);
});

test('Migration 20261211000000 safely preserves existing partner accounts & settings from legacy INFLUENCER state', async () => {
  // Simulate a pre-migration legacy state on a scratch user/setting, run the idempotent migration SQL, and assert zero data loss
  const migrationSql = fs.readFileSync(
    path.resolve(__dirname, '../prisma/migrations/20261211000000_rename_influencer_role_to_partner/migration.sql'),
    'utf8'
  );

  await testPrisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(`
      INSERT INTO "platform_settings" ("key", "value_json", "description", "updated_at")
      VALUES ('influencer.min_withdrawal_minor', '25000'::jsonb, 'Legacy setting', CURRENT_TIMESTAMP)
      ON CONFLICT ("key") DO UPDATE SET "value_json" = '25000'::jsonb;
    `);
    await tx.$executeRawUnsafe(`DELETE FROM "platform_settings" WHERE "key" = 'partner.min_withdrawal_minor';`);
  });

  // Execute the migration SQL against test DB via psql to verify idempotency and preservation
  execFileSync('psql', [PSQL_TEST_DB_URL, '-v', 'ON_ERROR_STOP=1'], {
    input: migrationSql,
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  const migratedSetting = await testPrisma.platformSetting.findUniqueOrThrow({
    where: { key: 'partner.min_withdrawal_minor' },
  });
  assert.equal(migratedSetting.valueJson, 25000);
  const oldSetting = await testPrisma.platformSetting.findUnique({
    where: { key: 'influencer.min_withdrawal_minor' },
  });
  assert.equal(oldSetting, null);

  // Restore standard test setting value
  await testPrisma.platformSetting.update({
    where: { key: 'partner.min_withdrawal_minor' },
    data: { valueJson: 10000 },
  });
});

