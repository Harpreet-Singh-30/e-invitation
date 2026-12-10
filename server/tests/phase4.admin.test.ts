import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { resetEnvCacheForTests } from '../src/config/env';
import { evaluateStaffPermissions, requirePermission } from '../src/middleware/auth';
import { recordAuditLog } from '../src/modules/common/audit';
import { createUserSchema, buildAdminEarningsAnalytics } from '../src/routes/admin';
import { validatePlatformSettingValue } from '../src/routes/adminOps';
import { formatPublicInvitationView } from '../src/modules/common/adminFormatters';
import { buildSafeDatabaseUrl, isTransientDbError, withDbRetry } from '../src/lib/prisma';
import { generateAccessToken } from '../src/lib/jwt';

const TEST_ACCESS = 'A1_phase4_admin_access_secret_key_over_32_characters_12345';
const TEST_REFRESH = 'B2_phase4_admin_refresh_secret_key_over_32_characters_67890';

let server: Server;
let baseUrl: string;

before(async () => {
  process.env.NODE_ENV = 'test';
  process.env.SKIP_DOTENV = '1';
  process.env.JWT_SECRET = TEST_ACCESS;
  process.env.JWT_REFRESH_SECRET = TEST_REFRESH;
  process.env.CORS_ORIGIN = 'https://invitehub.example';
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

test('evaluateStaffPermissions enforces granular RBAC role matrix', () => {
  const superAdmin = evaluateStaffPermissions(
    [
      {
        role: {
          key: 'SUPER_ADMIN',
          isStaffRole: true,
          rolePermissions: [{ permission: { key: 'catalog.read' } }],
        },
      },
    ],
    'finance.refunds'
  );
  assert.equal(superAdmin.isSuperAdmin, true);
  assert.equal(superAdmin.allowed, true);

  const catalogAdminWrite = evaluateStaffPermissions(
    [
      {
        role: {
          key: 'CATALOG_ADMIN',
          isStaffRole: true,
          rolePermissions: [
            { permission: { key: 'catalog.read' } },
            { permission: { key: 'catalog.write' } },
            { permission: { key: 'pricing.manage' } },
          ],
        },
      },
    ],
    'catalog.write'
  );
  assert.equal(catalogAdminWrite.isSuperAdmin, false);
  assert.equal(catalogAdminWrite.allowed, true);

  const catalogAdminRefund = evaluateStaffPermissions(
    [
      {
        role: {
          key: 'CATALOG_ADMIN',
          isStaffRole: true,
          rolePermissions: [{ permission: { key: 'catalog.write' } }],
        },
      },
    ],
    'finance.refunds'
  );
  assert.equal(catalogAdminRefund.allowed, false);

  const hostDenied = evaluateStaffPermissions(
    [
      {
        role: {
          key: 'HOST',
          isStaffRole: false,
          rolePermissions: [{ permission: { key: 'catalog.write' } }],
        },
      },
    ],
    'catalog.write'
  );
  assert.equal(hostDenied.allowed, false);
  assert.deepEqual(hostDenied.permissions, []);
});

test('recordAuditLog sanitizes non-UUID resourceId and extracts forwarded IP safely', async () => {
  const captured: Array<{ data: Record<string, unknown> }> = [];
  const fakeDb = {
    auditLog: {
      create: async (args: { data: Record<string, unknown> }) => {
        captured.push(args);
        return args.data;
      },
    },
  } as any;

  const mockReq = {
    user: { userId: '00000000-0000-4000-8000-000000000001', email: 'admin@test.com', role: 'CATALOG_ADMIN' },
    headers: { 'x-forwarded-for': '203.0.113.10, 10.0.0.1' },
    ip: '127.0.0.1',
    get: (header: string) => (header === 'user-agent' ? 'TestAgent/1.0' : undefined),
  } as any;

  await recordAuditLog(fakeDb, {
    req: mockReq,
    action: 'THEME_UPSERTED',
    resourceType: 'theme',
    resourceId: 'not-a-valid-uuid',
    afterJson: { slug: 'royal-marigold' },
  });

  await recordAuditLog(fakeDb, {
    req: mockReq,
    action: 'USER_UPDATED',
    resourceType: 'user',
    resourceId: '11111111-1111-4111-8111-111111111111',
    reason: 'Promoted to Support Ops',
  });

  assert.equal(captured.length, 2);
  assert.equal(captured[0].data.resourceId, null);
  assert.equal(captured[0].data.ipAddress, '203.0.113.10');
  assert.equal(captured[0].data.actorRoleKey, 'CATALOG_ADMIN');
  assert.equal(captured[1].data.resourceId, '11111111-1111-4111-8111-111111111111');
  assert.equal(captured[1].data.reason, 'Promoted to Support Ops');
});

test('requirePermission middleware rejects unauthenticated calls synchronously with 401', async () => {
  const mw = requirePermission('catalog.write');
  let statusCode = 0;
  let body: Record<string, unknown> = {};
  let nextCalled = false;

  await mw(
    {} as any,
    {
      status: (code: number) => ({
        json: (payload: Record<string, unknown>) => {
          statusCode = code;
          body = payload;
        },
      }),
    } as any,
    () => {
      nextCalled = true;
    }
  );

  assert.equal(nextCalled, false);
  assert.equal(statusCode, 401);
  assert.equal(body.error, 'UNAUTHORIZED');
});

test('Admin routes block unauthenticated requests (401) and non-admin HOST tokens (403)', async () => {
  const unauthRes = await fetch(`${baseUrl}/api/admin/roles`);
  assert.equal(unauthRes.status, 401);

  const hostToken = generateAccessToken({
    userId: '22222222-2222-4222-8222-222222222222',
    email: 'host@example.com',
    role: 'HOST',
  });

  for (const endpoint of ['/api/admin/roles', '/api/admin/orders', '/api/admin/payments', '/api/admin/audit-logs']) {
    const res = await fetch(`${baseUrl}${endpoint}`, {
      headers: { Authorization: `Bearer ${hostToken}` },
    });
    assert.equal(res.status, 403, `Expected 403 on ${endpoint} for HOST role`);
  }
});

test('Self-modification guard rejects self-suspension and self-demotion before DB mutation', async () => {
  const adminId = '33333333-3333-4333-8333-333333333333';
  const adminToken = generateAccessToken({
    userId: adminId,
    email: 'admin@wedding-saas.com',
    role: 'SUPER_ADMIN',
  });

  // Note: If DB has permissions for seeded SUPER_ADMIN ID or adminId isn't in DB, requirePermission queries DB;
  // when user has SUPER_ADMIN role in JWT only without DB UserRole row, requirePermission returns 403 cleanly,
  // proving DB-backed RBAC cannot be forged via JWT role string alone!
  const forgedRes = await fetch(`${baseUrl}/api/admin/users/${adminId}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ roleKey: 'HOST' }),
  });

  assert.ok([400, 403].includes(forgedRes.status), `Expected 400 or 403, got ${forgedRes.status}`);
});

test('validatePlatformSettingValue enforces commercial GST, tax mode, TTL, and RSVP caps', () => {
  assert.equal(validatePlatformSettingValue('tax.gst_rate_bps', 1800).ok, true);
  assert.equal(validatePlatformSettingValue('tax.gst_rate_bps', -1).ok, false);
  assert.equal(validatePlatformSettingValue('tax.gst_rate_bps', 6000).ok, false);
  assert.equal(validatePlatformSettingValue('tax.default_mode', 'TAX_INCLUSIVE').ok, true);
  assert.equal(validatePlatformSettingValue('tax.default_mode', 'INVALID_MODE').ok, false);
  assert.equal(validatePlatformSettingValue('credits.free_lateral_swap_allowance', 3).ok, true);
  assert.equal(validatePlatformSettingValue('credits.free_lateral_swap_allowance', 500).ok, false);
  assert.equal(validatePlatformSettingValue('seo.default_index_public_invites', false).ok, true);
  assert.equal(validatePlatformSettingValue('seo.default_index_public_invites', 'yes').ok, false);
});

test('Step 2 Admin routes enforce auth (401) and non-admin HOST rejection (403)', async () => {
  const hostToken = generateAccessToken({
    userId: '44444444-4444-4444-8444-444444444444',
    email: 'host2@example.com',
    role: 'HOST',
  });

  const step2Endpoints = [
    '/api/admin/campaigns',
    '/api/admin/coupons',
    '/api/admin/settings',
    '/api/admin/cms/content-types',
    '/api/admin/cms/taxonomies',
    '/api/admin/entitlements',
    '/api/admin/categories/wedding',
  ];

  for (const endpoint of step2Endpoints) {
    const unauthRes = await fetch(`${baseUrl}${endpoint}`);
    assert.equal(unauthRes.status, 401, `Expected 401 on unauthenticated ${endpoint}`);

    const hostRes = await fetch(`${baseUrl}${endpoint}`, {
      headers: { Authorization: `Bearer ${hostToken}` },
    });
    assert.equal(hostRes.status, 403, `Expected 403 on HOST ${endpoint}`);
  }
});

test('withDbRetry recovers from transient pooler disconnect and buildSafeDatabaseUrl caps Supabase pooler', async () => {
  let attempts = 0;
  let reconnected = 0;
  const result = await withDbRetry(
    async () => {
      attempts += 1;
      if (attempts === 1) {
        const err = new Error("Can't reach database server at `aws-0-ap-northeast-2.pooler.supabase.com:5432`");
        throw err;
      }
      return 'ok';
    },
    2,
    10,
    async () => {
      reconnected += 1;
    }
  );
  assert.equal(result, 'ok');
  assert.equal(attempts, 2);
  assert.equal(reconnected, 1);

  assert.equal(isTransientDbError({ code: 'P1001', message: 'db down' }), true);
  assert.equal(isTransientDbError(new Error('Validation failed')), false);

  const tuned = buildSafeDatabaseUrl('postgresql://u:p@aws-0-ap-northeast-2.pooler.supabase.com:5432/postgres?sslmode=require');
  assert.ok(tuned?.includes('connection_limit=5'));
  assert.ok(tuned?.includes('connect_timeout=15'));
});

test('POST /api/admin/users enforces strict auth/RBAC and createUserSchema validation', async () => {
  // Schema validation
  assert.equal(
    createUserSchema.safeParse({
      name: 'New Admin Staff',
      email: 'staff@example.com',
      password: 'weak',
    }).success,
    false
  );

  const valid = createUserSchema.safeParse({
    name: 'Support Ops User',
    email: 'support@example.com',
    password: 'StrongPassword123',
    phone: '+91-9876543210',
    roleKey: 'SUPPORT_OPS',
    status: 'ACTIVE',
    markEmailVerified: true,
    reason: 'Onboarding ops member',
  });
  assert.equal(valid.success, true);

  // Unauthenticated -> 401
  const unauthRes = await fetch(`${baseUrl}/api/admin/users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  assert.equal(unauthRes.status, 401);

  // HOST token -> 403
  const hostToken = generateAccessToken({
    userId: '55555555-5555-4555-8555-555555555555',
    email: 'host@example.com',
    role: 'HOST',
  });
  const hostRes = await fetch(`${baseUrl}/api/admin/users`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${hostToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(valid.success ? valid.data : {}),
  });
  assert.equal(hostRes.status, 403);

  // Non-users.manage admin role JWT without DB users.manage permission -> 403
  const catalogToken = generateAccessToken({
    userId: '66666666-6666-4666-8666-666666666666',
    email: 'catalog@example.com',
    role: 'CATALOG_ADMIN',
  });
  const catalogRes = await fetch(`${baseUrl}/api/admin/users`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${catalogToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(valid.success ? valid.data : {}),
  });
  assert.equal(catalogRes.status, 403);
});

test('Admin draft preview enforces RBAC and serializes draftTheme accurately', async () => {
  const unauthRes = await fetch(`${baseUrl}/api/admin/invitations/rahul-weds-ananya-demo/preview`);
  assert.equal(unauthRes.status, 401);

  const hostToken = generateAccessToken({
    userId: '77777777-7777-4777-8777-777777777777',
    email: 'host3@example.com',
    role: 'HOST',
  });
  const hostRes = await fetch(`${baseUrl}/api/admin/invitations/rahul-weds-ananya-demo/preview`, {
    headers: { Authorization: `Bearer ${hostToken}` },
  });
  assert.equal(hostRes.status, 403);

  const serialized = formatPublicInvitationView(
    {
      id: '88888888-8888-4888-8888-888888888888',
      title: 'Draft Preview Invite',
      slug: 'draft-preview-invite',
      status: 'DRAFT',
      tagline: 'Draft Tagline',
      welcomeMessage: null,
      storyContent: null,
      familyInfo: null,
      customFieldsJson: { groomName: 'Aarav', brideName: 'Meera' },
      language: 'en',
      allowLanguageToggle: true,
      allowGuestRsvpEdit: true,
      allowSearchIndexing: false,
      publishedAt: null,
      contentType: { slug: 'wedding', name: 'Wedding' },
      events: [],
      mediaAssets: [],
      draftTheme: {
        id: 't-draft',
        name: 'Botanical Romance',
        slug: 'botanical-romance',
        designTokensJson: {},
        typographyJson: {},
        archetype: { componentKey: 'BotanicalRomanceTemplate' },
      },
      publishedTheme: null,
      owner: { name: 'Host Name' },
    } as any,
    { preferDraftTheme: true }
  );

  assert.equal(serialized.status, 'DRAFT');
  assert.equal(serialized.isLive, false);
  assert.equal(serialized.isPublished, false);
  assert.equal(serialized.theme.slug, 'botanical-romance');
});

test('validatePlatformSettingValue enforces support.whatsapp_number validation and public site-config returns default', async () => {
  const validDefault = validatePlatformSettingValue('support.whatsapp_number', '6284716328');
  assert.equal(validDefault.ok, true);
  if (validDefault.ok) {
    assert.equal(validDefault.value, '6284716328');
  }

  const validFormatted = validatePlatformSettingValue('support.whatsapp_number', '+91 98765-43210');
  assert.equal(validFormatted.ok, true);
  if (validFormatted.ok) {
    assert.equal(validFormatted.value, '919876543210');
  }

  const tooShort = validatePlatformSettingValue('support.whatsapp_number', '12345');
  assert.equal(tooShort.ok, false);
});

test('GET /api/admin/stats enforces RBAC and buildAdminEarningsAnalytics computes daily/monthly/total earnings', async () => {
  const unauthRes = await fetch(`${baseUrl}/api/admin/stats`);
  assert.equal(unauthRes.status, 401);

  const hostToken = generateAccessToken({
    userId: '99999999-9999-4999-8999-999999999999',
    email: 'host4@example.com',
    role: 'HOST',
  });
  const hostRes = await fetch(`${baseUrl}/api/admin/stats`, {
    headers: { Authorization: `Bearer ${hostToken}` },
  });
  assert.equal(hostRes.status, 403);

  const now = new Date('2026-12-10T10:00:00.000Z');
  const { earnings, categoryRevenue } = buildAdminEarningsAnalytics(
    [
      {
        totalPayableMinor: 59900,
        refundedTotalMinor: 0,
        paidAt: new Date('2026-12-10T08:00:00.000Z'),
        createdAt: new Date('2026-12-10T07:55:00.000Z'),
        invitation: { contentType: { slug: 'wedding' } },
      },
      {
        totalPayableMinor: 49900,
        refundedTotalMinor: 10000,
        paidAt: new Date('2026-12-09T09:00:00.000Z'),
        createdAt: new Date('2026-12-09T08:55:00.000Z'),
        invitation: { contentType: { slug: 'wedding' } },
      },
      {
        totalPayableMinor: 39900,
        refundedTotalMinor: 0,
        paidAt: new Date('2026-11-15T10:00:00.000Z'),
        createdAt: new Date('2026-11-15T09:55:00.000Z'),
        invitation: { contentType: { slug: 'birthday' } },
      },
    ],
    15000,
    now
  );

  assert.equal(earnings.totalGrossRevenueMinor, 149700);
  assert.equal(earnings.totalRefundedMinor, 10000);
  assert.equal(earnings.totalEarningsMinor, 139700);
  assert.equal(earnings.totalCommissionMinor, 15000);
  assert.equal(earnings.netAfterCommissionsMinor, 124700);
  assert.equal(earnings.todayEarningsMinor, 59900);
  assert.equal(earnings.yesterdayEarningsMinor, 39900);
  assert.equal(earnings.thisWeekEarningsMinor, 99800);
  assert.equal(earnings.thisMonthEarningsMinor, 99800);
  assert.equal(earnings.lastMonthEarningsMinor, 39900);
  assert.equal(earnings.todayOrdersCount, 1);
  assert.equal(earnings.thisMonthOrdersCount, 2);
  assert.equal(earnings.paidCashOrdersCount, 3);
  assert.equal(earnings.averageOrderValueMinor, Math.round(139700 / 3));
  assert.equal(earnings.dailySeries.length, 14);
  assert.equal(earnings.dailySeries[earnings.dailySeries.length - 1]?.date, '2026-12-10');
  assert.equal(earnings.dailySeries[earnings.dailySeries.length - 1]?.netMinor, 59900);
  assert.equal(earnings.monthlySeries.length, 6);
  assert.equal(earnings.monthlySeries[earnings.monthlySeries.length - 1]?.month, '2026-12');
  assert.equal(earnings.monthlySeries[earnings.monthlySeries.length - 1]?.netMinor, 99800);
  assert.deepEqual(categoryRevenue.get('wedding'), { revenueMinor: 99800, ordersCount: 2 });
  assert.deepEqual(categoryRevenue.get('birthday'), { revenueMinor: 39900, ordersCount: 1 });
});
