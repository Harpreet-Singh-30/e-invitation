import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import {
  AdjustmentType,
  DiscountType,
  InvitationStatus,
  OrderStatus,
  PaymentStatus,
  Prisma,
  RefundScope,
  TemplateAvailability,
  UserStatus,
} from '@prisma/client';
import { ADMIN_ROLE_SLUGS, isAdminRole, normalizeSlug, passwordSchema } from '@invitehub/shared';
import { prisma, withDbRetry } from '../lib/prisma';
import {
  evaluateStaffPermissions,
  requireAuth,
  requirePermission,
  requireRole,
} from '../middleware/auth';
import { DEFAULT_TX_OPTIONS, DbClient } from '../modules/common/locks';
import { recordAuditLog } from '../modules/common/audit';
import {
  ADMIN_THEME_INCLUDE as themeInclude,
  formatAdminThemeResponse as formatThemeResponse,
  PUBLIC_INVITATION_VIEW_INCLUDE,
  formatPublicInvitationView,
} from '../modules/common/adminFormatters';
import { initiateRefund, settleRefundWebhook } from '../modules/refunds/refundService';
import { applyZeroCashEntitlementAdjustment } from '../modules/entitlements/entitlementService';
import { verifyAndPreparePublish } from '../modules/entitlements/quotaService';
import {
  adjustTemplateWithFeedback,
  generateTemplateFromRefinedPrompt,
  refineAdminPrompt,
} from '../services/geminiTemplateService';
import adminOpsRouter from './adminOps';
import adminPartnersRouter from './adminPartners';
import { clearPublicThemesCache } from './publicInvitations';

const router = Router();
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validateRequest<S extends z.ZodTypeAny>(schema: S, data: unknown): z.output<S> {
  return schema.parse(data);
}

function getActorRoleKey(userRoles: Array<{ role: { key: string; isStaffRole: boolean } }>): string {
  const staff = userRoles.find((ur) => ur.role.isStaffRole);
  return staff?.role.key || userRoles[0]?.role.key || 'HOST';
}

// Zod Schemas
const themeManifestSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z.string().min(2).max(100),
  name: z.string().min(2).max(140),
  description: z.string().nullable().optional(),
  category: z.string().min(1).max(64).default('wedding'),
  templateComponent: z.string().min(2).max(100).optional(),
  archetypeKey: z.string().min(2).max(100).optional(),
  previewImageUrl: z.string().nullable().optional(),
  ogPreviewImageUrl: z.string().nullable().optional(),
  defaultColors: z.record(z.unknown()).nullable().optional(),
  designTokens: z.record(z.unknown()).nullable().optional(),
  defaultFonts: z.record(z.unknown()).nullable().optional(),
  typography: z.record(z.unknown()).nullable().optional(),
  sampleData: z.record(z.unknown()).nullable().optional(),
  sampleContent: z.record(z.unknown()).nullable().optional(),
  features: z.array(z.string()).optional(),
  availability: z.nativeEnum(TemplateAvailability).optional(),
  isActive: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  priceTier: z.string().optional(),
  priceAmount: z.number().int().min(0).optional(),
  basePriceMinor: z.number().int().min(0).optional(),
  priceAmountUsd: z.number().int().min(0).nullable().optional(),
  currency: z.string().min(3).max(3).optional(),
});

const bulkImportSchema = z.union([
  z.object({ themes: z.array(themeManifestSchema).min(1).max(100) }),
  z.array(themeManifestSchema).min(1).max(100),
  themeManifestSchema,
]);

const themePricingSchema = z.object({
  currency: z.enum(['INR', 'USD']).default('INR'),
  basePriceMinor: z.number().int().min(0),
  promoDiscountType: z.nativeEnum(DiscountType).default(DiscountType.NONE),
  promoDiscountValue: z.number().int().min(0).default(0),
  promoStartsAt: z.string().datetime().nullable().optional(),
  promoEndsAt: z.string().datetime().nullable().optional(),
  isCouponEligible: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(160),
  email: z.string().trim().email('Invalid email address').max(255),
  password: passwordSchema,
  phone: z.string().trim().max(32).nullable().optional(),
  roleKey: z.string().trim().min(2).max(64).default('HOST'),
  status: z.nativeEnum(UserStatus).default(UserStatus.ACTIVE),
  markEmailVerified: z.boolean().default(true),
  reason: z.string().trim().max(500).optional(),
});

const updateUserSchema = z.object({
  roleKey: z.string().min(2).max(64).optional(),
  role: z.string().min(2).max(64).optional(),
  status: z.nativeEnum(UserStatus).optional(),
  name: z.string().min(1).max(160).optional(),
  phone: z.string().trim().max(32).nullable().optional(),
  reason: z.string().max(500).optional(),
});

const moderateInvitationSchema = z
  .object({
    status: z.nativeEnum(InvitationStatus).optional(),
    reason: z.string().max(500).optional(),
    field: z.enum(['isPublished', 'isLive']).optional(),
    value: z.boolean().optional(),
  })
  .optional();

const refundInitiateSchema = z.object({
  paymentId: z.string().uuid(),
  amountMinor: z.number().int().positive(),
  refundScope: z.enum(['FULL_PAYMENT_REFUND', 'PARTIAL_RETURN', 'PRICE_ADJUSTMENT_REFUND']),
  reason: z.string().min(3).max(500),
  idempotencyKey: z.string().min(4).max(120).optional(),
});

const refundSettleSchema = z.object({
  succeeded: z.boolean(),
  gatewayRefundId: z.string().max(120).optional(),
  failureReason: z.string().max(500).optional(),
});

const adjustmentSchema = z.object({
  invitationId: z.string().uuid(),
  adjustmentType: z.nativeEnum(AdjustmentType),
  afterRequiredBackingMinor: z.number().int().min(0),
  reason: z.string().min(3).max(500),
});

async function upsertThemeFromManifest(
  db: DbClient,
  raw: z.infer<typeof themeManifestSchema>,
  actorUserId?: string,
  targetIdOrSlug?: string
) {
  const componentKey = raw.templateComponent || raw.archetypeKey || 'BotanicalRomanceTemplate';
  let archetype = await db.templateArchetype.findUnique({ where: { componentKey } });
  if (!archetype) {
    archetype = await db.templateArchetype.findFirst({ orderBy: { createdAt: 'asc' } });
  }
  if (!archetype) {
    throw new Error(`No TemplateArchetype found in database (requested ${componentKey})`);
  }

  const contentType =
    (await db.contentType.findUnique({ where: { slug: raw.category } })) ||
    (await db.contentType.findUnique({ where: { slug: 'other' } }));

  const existing = targetIdOrSlug
    ? await db.theme.findFirst({
        where: UUID_REGEX.test(targetIdOrSlug)
          ? { OR: [{ id: targetIdOrSlug }, { slug: targetIdOrSlug }] }
          : { slug: targetIdOrSlug },
      })
    : await db.theme.findUnique({ where: { slug: normalizeSlug(raw.slug) } });

  if (targetIdOrSlug && !existing) {
    return null;
  }

  const resolvedSlug = normalizeSlug(raw.slug);
  const availability =
    raw.availability ??
    (raw.isActive === false ? TemplateAvailability.HIDDEN : TemplateAvailability.AVAILABLE);
  const designTokens = (raw.defaultColors ?? raw.designTokens ?? {}) as Prisma.InputJsonValue;
  const typography = (raw.defaultFonts ?? raw.typography ?? {}) as Prisma.InputJsonValue;
  const sampleContent = (raw.sampleData ?? raw.sampleContent ?? {}) as Prisma.InputJsonValue;

  const basePriceMinor =
    raw.basePriceMinor ??
    raw.priceAmount ??
    (raw.priceTier === 'free' ? 0 : 49900);

  let savedTheme;
  if (existing) {
    const nextVersion = existing.version + 1;
    savedTheme = await db.theme.update({
      where: { id: existing.id },
      data: {
        slug: resolvedSlug,
        name: raw.name,
        description: raw.description ?? existing.description,
        archetypeId: archetype.id,
        archetypeSchemaVersion: archetype.latestSchemaVersion,
        primaryContentTypeId: contentType?.id ?? existing.primaryContentTypeId,
        previewImageUrl: raw.previewImageUrl ?? existing.previewImageUrl,
        ogPreviewImageUrl: raw.ogPreviewImageUrl ?? existing.ogPreviewImageUrl,
        designTokensJson: designTokens,
        typographyJson: typography,
        sampleContentJson: sampleContent,
        features: raw.features ?? existing.features,
        availability,
        isFeatured: raw.isFeatured ?? existing.isFeatured,
        deletedAt: availability === TemplateAvailability.ARCHIVED ? existing.deletedAt ?? new Date() : null,
        version: nextVersion,
      },
      include: themeInclude,
    });
  } else {
    savedTheme = await db.theme.create({
      data: {
        slug: resolvedSlug,
        name: raw.name,
        description: raw.description ?? null,
        archetypeId: archetype.id,
        archetypeSchemaVersion: archetype.latestSchemaVersion,
        primaryContentTypeId: contentType?.id ?? null,
        previewImageUrl: raw.previewImageUrl ?? `/themes/${resolvedSlug}-preview.jpg`,
        ogPreviewImageUrl: raw.ogPreviewImageUrl ?? null,
        designTokensJson: designTokens,
        typographyJson: typography,
        sampleContentJson: sampleContent,
        features: raw.features ?? ['animated_gate', 'countdown', 'rsvp_form', 'gallery', 'events_schedule'],
        availability,
        isFeatured: raw.isFeatured ?? false,
        version: 1,
      },
      include: themeInclude,
    });
  }

  await db.templatePricing.upsert({
    where: { themeId_currency: { themeId: savedTheme.id, currency: 'INR' } },
    update: {
      basePriceMinor,
      updatedById: actorUserId ?? null,
      isActive: true,
    },
    create: {
      themeId: savedTheme.id,
      currency: 'INR',
      basePriceMinor,
      isCouponEligible: true,
      isActive: true,
      updatedById: actorUserId ?? null,
    },
  });

  if (raw.priceAmountUsd !== undefined && raw.priceAmountUsd !== null) {
    await db.templatePricing.upsert({
      where: { themeId_currency: { themeId: savedTheme.id, currency: 'USD' } },
      update: {
        basePriceMinor: raw.priceAmountUsd,
        updatedById: actorUserId ?? null,
        isActive: true,
      },
      create: {
        themeId: savedTheme.id,
        currency: 'USD',
        basePriceMinor: raw.priceAmountUsd,
        isCouponEligible: true,
        isActive: true,
        updatedById: actorUserId ?? null,
      },
    });
  }

  const hydrated = await db.theme.findUniqueOrThrow({
    where: { id: savedTheme.id },
    include: themeInclude,
  });

  await db.themeRevision.create({
    data: {
      themeId: hydrated.id,
      version: hydrated.version,
      snapshotJson: {
        slug: hydrated.slug,
        name: hydrated.name,
        availability: hydrated.availability,
        archetype: hydrated.archetype.componentKey,
        designTokens: hydrated.designTokensJson,
        typography: hydrated.typographyJson,
        sampleContent: hydrated.sampleContentJson,
        features: hydrated.features,
        basePriceMinor,
      } as Prisma.InputJsonValue,
      note: existing ? `Updated theme to v${hydrated.version}` : 'Initial theme creation',
      editedById: actorUserId ?? null,
    },
  });

  return hydrated;
}

// Strict Admin Authentication Gate across every /api/admin/* route
router.use(requireAuth, requireRole([...ADMIN_ROLE_SLUGS]));
router.use(adminOpsRouter);
router.use('/partners', adminPartnersRouter);

// ============================================================================
// ADMIN PROFILE & OVERVIEW STATS
// ============================================================================

/** GET /api/admin/me — Return authenticated admin profile, active role key, and effective RBAC permissions. */
router.get('/me', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      include: {
        userRoles: {
          include: {
            role: {
              include: {
                rolePermissions: { include: { permission: true } },
              },
            },
          },
        },
      },
    });
    if (!user) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Admin user not found' });
    }

    const evalResult = evaluateStaffPermissions(user.userRoles, '*');
    res.json({
      id: user.id,
      email: user.email,
      name: user.name,
      status: user.status,
      role: getActorRoleKey(user.userRoles),
      roles: user.userRoles.map((ur) => ({
        key: ur.role.key,
        name: ur.role.name,
        isStaffRole: ur.role.isStaffRole,
      })),
      permissions: evalResult.permissions,
    });
  } catch (error) {
    next(error);
  }
});

const IST_DATE_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const IST_SHORT_DAY_FMT = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Kolkata',
  month: 'short',
  day: '2-digit',
});

const IST_SHORT_MONTH_FMT = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Kolkata',
  month: 'short',
  year: '2-digit',
});

export function buildAdminEarningsAnalytics(
  settledOrders: Array<{
    totalPayableMinor: number;
    refundedTotalMinor: number;
    paidAt: Date | null;
    createdAt: Date;
    invitation?: { contentType?: { slug: string } | null } | null;
  }>,
  totalCommissionMinor: number,
  now = new Date()
) {
  const dailyBuckets = new Map<
    string,
    { date: string; label: string; grossMinor: number; netMinor: number; ordersCount: number }
  >();
  const dailyKeys: string[] = [];

  for (let offset = 13; offset >= 0; offset--) {
    const d = new Date(now.getTime() - offset * 86_400_000);
    const key = IST_DATE_FMT.format(d);
    dailyKeys.push(key);
    dailyBuckets.set(key, {
      date: key,
      label: IST_SHORT_DAY_FMT.format(d),
      grossMinor: 0,
      netMinor: 0,
      ordersCount: 0,
    });
  }

  const todayKey = dailyKeys[dailyKeys.length - 1];
  const yesterdayKey = dailyKeys[dailyKeys.length - 2];
  const weekKeySet = new Set(dailyKeys.slice(-7));

  // Build 6 calendar months in IST ending with current month
  const [curYearStr, curMonthStr] = todayKey.split('-');
  const curYear = Number(curYearStr);
  const curMonthIdx = Number(curMonthStr) - 1;
  const monthlyBuckets = new Map<
    string,
    { month: string; label: string; grossMinor: number; netMinor: number; ordersCount: number }
  >();
  const monthlyKeys: string[] = [];

  for (let offset = 5; offset >= 0; offset--) {
    const refUtc = new Date(Date.UTC(curYear, curMonthIdx - offset, 15, 6, 30, 0));
    const key = IST_DATE_FMT.format(refUtc).slice(0, 7);
    monthlyKeys.push(key);
    monthlyBuckets.set(key, {
      month: key,
      label: IST_SHORT_MONTH_FMT.format(refUtc),
      grossMinor: 0,
      netMinor: 0,
      ordersCount: 0,
    });
  }

  const thisMonthKey = monthlyKeys[monthlyKeys.length - 1];
  const lastMonthKey = monthlyKeys[monthlyKeys.length - 2];

  let totalGrossRevenueMinor = 0;
  let totalRefundedMinor = 0;
  let todayEarningsMinor = 0;
  let yesterdayEarningsMinor = 0;
  let thisWeekEarningsMinor = 0;
  let thisMonthEarningsMinor = 0;
  let lastMonthEarningsMinor = 0;
  let todayOrdersCount = 0;
  let thisMonthOrdersCount = 0;
  let paidCashOrdersCount = 0;
  let paidCashNetSumMinor = 0;

  const categoryRevenue = new Map<string, { revenueMinor: number; ordersCount: number }>();

  for (const ord of settledOrders) {
    const gross = Math.max(0, ord.totalPayableMinor || 0);
    const refunded = Math.max(0, ord.refundedTotalMinor || 0);
    const net = Math.max(0, gross - refunded);
    const ts = ord.paidAt || ord.createdAt;
    const dayKey = IST_DATE_FMT.format(ts);
    const monthKey = dayKey.slice(0, 7);

    totalGrossRevenueMinor += gross;
    totalRefundedMinor += refunded;

    if (gross > 0) {
      paidCashOrdersCount += 1;
      paidCashNetSumMinor += net;
    }

    if (dayKey === todayKey) {
      todayEarningsMinor += net;
      todayOrdersCount += 1;
    } else if (dayKey === yesterdayKey) {
      yesterdayEarningsMinor += net;
    }
    if (weekKeySet.has(dayKey)) {
      thisWeekEarningsMinor += net;
    }
    if (monthKey === thisMonthKey) {
      thisMonthEarningsMinor += net;
      thisMonthOrdersCount += 1;
    } else if (monthKey === lastMonthKey) {
      lastMonthEarningsMinor += net;
    }

    const dBucket = dailyBuckets.get(dayKey);
    if (dBucket) {
      dBucket.grossMinor += gross;
      dBucket.netMinor += net;
      dBucket.ordersCount += 1;
    }

    const mBucket = monthlyBuckets.get(monthKey);
    if (mBucket) {
      mBucket.grossMinor += gross;
      mBucket.netMinor += net;
      mBucket.ordersCount += 1;
    }

    const catSlug = ord.invitation?.contentType?.slug;
    if (catSlug) {
      const prev = categoryRevenue.get(catSlug) || { revenueMinor: 0, ordersCount: 0 };
      prev.revenueMinor += net;
      prev.ordersCount += 1;
      categoryRevenue.set(catSlug, prev);
    }
  }

  const totalEarningsMinor = Math.max(0, totalGrossRevenueMinor - totalRefundedMinor);
  const netAfterCommissionsMinor = Math.max(0, totalEarningsMinor - totalCommissionMinor);
  const averageOrderValueMinor =
    paidCashOrdersCount > 0 ? Math.round(paidCashNetSumMinor / paidCashOrdersCount) : 0;

  return {
    earnings: {
      totalEarningsMinor,
      totalGrossRevenueMinor,
      totalRefundedMinor,
      totalCommissionMinor,
      netAfterCommissionsMinor,
      todayEarningsMinor,
      yesterdayEarningsMinor,
      thisWeekEarningsMinor,
      thisMonthEarningsMinor,
      lastMonthEarningsMinor,
      todayOrdersCount,
      thisMonthOrdersCount,
      paidCashOrdersCount,
      averageOrderValueMinor,
      dailySeries: dailyKeys.map((k) => dailyBuckets.get(k)!),
      monthlySeries: monthlyKeys.map((k) => monthlyBuckets.get(k)!),
    },
    categoryRevenue,
  };
}

/** GET /api/admin/stats — Overview metrics, earnings telemetry, and recent activity for the admin console. */
router.get('/stats', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [
      totalUsers,
      activeUsers,
      totalInvitations,
      publishedInvitations,
      paidOrders,
      totalThemes,
      quarantinedPayments,
      settledOrders,
      commissionAgg,
      categoryRows,
      recentUsersRaw,
      recentInvitationsRaw,
    ] = await withDbRetry(() =>
      Promise.all([
        prisma.user.count({ where: { deletedAt: null } }),
        prisma.user.count({ where: { deletedAt: null, status: UserStatus.ACTIVE } }),
        prisma.invitation.count({ where: { deletedAt: null } }),
        prisma.invitation.count({ where: { deletedAt: null, status: InvitationStatus.PUBLISHED } }),
        prisma.order.count({
          where: { status: { in: [OrderStatus.PAID, OrderStatus.PARTIALLY_REFUNDED] } },
        }),
        prisma.theme.count({ where: { deletedAt: null } }),
        prisma.payment.count({
          where: { status: PaymentStatus.CAPTURED, wasAppliedToOrder: false },
        }),
        prisma.order.findMany({
          where: {
            status: {
              in: [OrderStatus.PAID, OrderStatus.PARTIALLY_REFUNDED, OrderStatus.REFUNDED],
            },
          },
          select: {
            totalPayableMinor: true,
            refundedTotalMinor: true,
            paidAt: true,
            createdAt: true,
            invitation: {
              select: {
                contentType: { select: { slug: true } },
              },
            },
          },
        }),
        prisma.partnerCommission.aggregate({
          where: { status: 'CREDITED' },
          _sum: { commissionAmountMinor: true },
        }),
        prisma.contentType.findMany({
          orderBy: { sortOrder: 'asc' },
          select: {
            slug: true,
            name: true,
            _count: { select: { invitations: { where: { deletedAt: null } } } },
          },
        }),
        prisma.user.findMany({
          where: { deletedAt: null },
          take: 6,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            name: true,
            email: true,
            status: true,
            createdAt: true,
            userRoles: { include: { role: { select: { key: true, isStaffRole: true } } } },
          },
        }),
        prisma.invitation.findMany({
          where: { deletedAt: null },
          take: 6,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            title: true,
            slug: true,
            status: true,
            createdAt: true,
            contentType: { select: { slug: true, name: true } },
            owner: { select: { name: true, email: true } },
            draftTheme: { select: { name: true } },
          },
        }),
      ])
    );

    const { earnings, categoryRevenue } = buildAdminEarningsAnalytics(
      settledOrders,
      commissionAgg._sum.commissionAmountMinor ?? 0
    );

    res.json({
      stats: {
        totalUsers,
        activeUsers,
        totalInvitations,
        publishedInvitations,
        liveInvitations: publishedInvitations,
        paidOrders,
        totalThemes,
        quarantinedPayments,
        totalRevenueMinor: earnings.totalEarningsMinor,
        earnings,
        categoryDistribution: categoryRows.map((c) => {
          const rev = categoryRevenue.get(c.slug);
          return {
            category: c.slug,
            name: c.name,
            count: c._count.invitations,
            revenueMinor: rev?.revenueMinor ?? 0,
            ordersCount: rev?.ordersCount ?? 0,
          };
        }),
        recentUsers: recentUsersRaw.map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          status: u.status,
          role: getActorRoleKey(u.userRoles),
          createdAt: u.createdAt,
        })),
        recentInvitations: recentInvitationsRaw.map((inv) => ({
          id: inv.id,
          title: inv.title,
          slug: inv.slug,
          status: inv.status,
          isPublished: inv.status === InvitationStatus.PUBLISHED || inv.status === InvitationStatus.PAUSED_BY_HOST,
          eventType: inv.contentType.slug,
          category: inv.contentType.slug,
          categoryName: inv.contentType.name,
          createdAt: inv.createdAt,
          ownerName: inv.owner.name,
          ownerEmail: inv.owner.email,
          user: { name: inv.owner.name, email: inv.owner.email },
          themeName: inv.draftTheme.name,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
});

// ============================================================================
// USER & RBAC MANAGEMENT
// ============================================================================

/** GET /api/admin/roles — List system & staff RBAC roles with attached permission keys. */
router.get('/roles', requirePermission('users.manage'), async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const roles = await prisma.role.findMany({
      orderBy: [{ isStaffRole: 'desc' }, { key: 'asc' }],
      include: {
        rolePermissions: {
          include: { permission: { select: { key: true, module: true, description: true } } },
        },
      },
    });
    res.json({
      roles: roles.map((r) => ({
        id: r.id,
        key: r.key,
        name: r.name,
        description: r.description,
        isSystem: r.isSystem,
        isStaffRole: r.isStaffRole,
        permissions: r.rolePermissions.map((rp) => rp.permission.key),
      })),
    });
  } catch (error) {
    next(error);
  }
});

/** GET /api/admin/users — Filterable list of platform accounts and staff assignments. */
router.get('/users', requirePermission('users.manage'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const roleFilter = typeof req.query.role === 'string' ? req.query.role.trim() : '';
    const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : '';

    const where: Prisma.UserWhereInput = { deletedAt: null };
    if (search) {
      where.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        { name: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (statusFilter && statusFilter !== 'ALL' && statusFilter in UserStatus) {
      where.status = statusFilter as UserStatus;
    }
    if (roleFilter && roleFilter.toLowerCase() !== 'all') {
      if (roleFilter.toLowerCase() === 'admin') {
        where.userRoles = { some: { role: { isStaffRole: true } } };
      } else if (roleFilter.toLowerCase() === 'host') {
        where.userRoles = {
          some: { role: { key: 'HOST' } },
          none: { role: { isStaffRole: true } },
        };
      } else {
        where.userRoles = { some: { role: { key: roleFilter.toUpperCase() } } };
      }
    }

    const users = await prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        status: true,
        emailVerifiedAt: true,
        lastLoginAt: true,
        createdAt: true,
        userRoles: { include: { role: true } },
        _count: { select: { invitations: true, orders: true } },
      },
    });

    res.json({
      users: users.map((u) => ({
        id: u.id,
        email: u.email,
        name: u.name,
        phone: u.phone,
        status: u.status,
        role: getActorRoleKey(u.userRoles),
        roles: u.userRoles.map((ur) => ({
          key: ur.role.key,
          name: ur.role.name,
          isStaffRole: ur.role.isStaffRole,
        })),
        emailVerifiedAt: u.emailVerifiedAt,
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
        invitationCount: u._count.invitations,
        orderCount: u._count.orders,
      })),
    });
  } catch (error) {
    next(error);
  }
});

/** POST /api/admin/users — Provision a new host or staff user account (strictly requires `users.manage`). */
router.post('/users', requirePermission('users.manage'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = validateRequest(createUserSchema, req.body);
    const normalizedEmail = body.email.toLowerCase();
    const rawRole = body.roleKey;
    const normalizedRoleKey =
      rawRole.toLowerCase() === 'host'
        ? 'HOST'
        : rawRole.toLowerCase() === 'admin'
          ? 'SUPER_ADMIN'
          : rawRole.toUpperCase();
    if (normalizedRoleKey === 'PARTNER' || normalizedRoleKey === 'INFLUENCER') {
      return res.status(400).json({
        error: 'USE_PARTNER_PROVISIONING',
        message: 'Create Partner accounts from Admin > Partners & Payouts so a unique promo code and wallet are initialized.',
      });
    }
    const cleanPhone = body.phone && body.phone.length > 0 ? body.phone : null;
    const passwordHash = await bcrypt.hash(body.password, 12);

    const created = await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({ where: { email: normalizedEmail } });
      if (existing) {
        throw new Error('EMAIL_ALREADY_EXISTS');
      }

      const targetRole = await tx.role.findUnique({ where: { key: normalizedRoleKey } });
      if (!targetRole) {
        throw new Error(`UNKNOWN_ROLE:${normalizedRoleKey}`);
      }

      const newUser = await tx.user.create({
        data: {
          email: normalizedEmail,
          name: body.name,
          phone: cleanPhone,
          passwordHash,
          status: body.status,
          emailVerifiedAt: body.markEmailVerified ? new Date() : null,
        },
      });

      await tx.userRole.create({
        data: {
          userId: newUser.id,
          roleId: targetRole.id,
          assignedById: req.user!.userId,
        },
      });

      const hydrated = await tx.user.findUniqueOrThrow({
        where: { id: newUser.id },
        select: {
          id: true,
          email: true,
          name: true,
          phone: true,
          status: true,
          emailVerifiedAt: true,
          lastLoginAt: true,
          createdAt: true,
          userRoles: { include: { role: true } },
        },
      });

      await recordAuditLog(tx, {
        req,
        action: 'USER_CREATED',
        resourceType: 'user',
        resourceId: hydrated.id,
        afterJson: {
          email: hydrated.email,
          name: hydrated.name,
          phone: hydrated.phone,
          status: hydrated.status,
          roleKey: targetRole.key,
          emailVerified: Boolean(hydrated.emailVerifiedAt),
        },
        reason: body.reason || 'Created by administrator',
      });

      return hydrated;
    }, DEFAULT_TX_OPTIONS);

    res.status(201).json({
      user: {
        id: created.id,
        email: created.email,
        name: created.name,
        phone: created.phone,
        status: created.status,
        role: getActorRoleKey(created.userRoles),
        roles: created.userRoles.map((ur) => ({
          key: ur.role.key,
          name: ur.role.name,
          isStaffRole: ur.role.isStaffRole,
        })),
        emailVerifiedAt: created.emailVerifiedAt,
        lastLoginAt: created.lastLoginAt,
        createdAt: created.createdAt,
        invitationCount: 0,
        orderCount: 0,
      },
      message: `User ${created.email} created cleanly`,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: error.errors[0]?.message || 'Validation failed',
        details: error.errors,
      });
    }
    if (error?.message === 'EMAIL_ALREADY_EXISTS') {
      return res.status(409).json({
        error: 'EMAIL_ALREADY_EXISTS',
        message: 'An account with this email already exists.',
      });
    }
    if (error?.message === 'USE_PARTNER_PROVISIONING') {
      return res.status(400).json({
        error: 'USE_PARTNER_PROVISIONING',
        message: 'Assigning the Partner role requires onboarding via Admin > Partners & Payouts so a promo code and wallet are initialized.',
      });
    }
    if (typeof error?.message === 'string' && error.message.startsWith('UNKNOWN_ROLE:')) {
      return res.status(400).json({
        error: 'UNKNOWN_ROLE',
        message: `Role ${error.message.replace('UNKNOWN_ROLE:', '')} does not exist`,
      });
    }
    next(error);
  }
});

/** PUT /api/admin/users/:id — Assign RBAC role or update account status with self-lockout protection & AuditLog. */
router.put('/users/:id', requirePermission('users.manage'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid user ID' });
    }

    const body = validateRequest(updateUserSchema, req.body);
    const rawRoleInput = body.roleKey ?? body.role;
    const normalizedRoleKey = rawRoleInput
      ? rawRoleInput.toLowerCase() === 'host'
        ? 'HOST'
        : rawRoleInput.toLowerCase() === 'admin'
          ? 'SUPER_ADMIN'
          : rawRoleInput.toUpperCase()
      : undefined;

    if (req.user!.userId === id) {
      if (body.status && body.status !== UserStatus.ACTIVE) {
        return res.status(400).json({
          error: 'CANNOT_MODIFY_SELF',
          message: 'You cannot suspend or deactivate your own administrator account.',
        });
      }
      if (normalizedRoleKey && !isAdminRole(normalizedRoleKey)) {
        return res.status(400).json({
          error: 'CANNOT_MODIFY_SELF',
          message: 'You cannot demote your own administrator role.',
        });
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: { id },
        include: { userRoles: { include: { role: true } } },
      });
      if (!existing) return null;

      const beforeSnapshot = {
        status: existing.status,
        name: existing.name,
        roles: existing.userRoles.map((ur) => ur.role.key),
      };

      let targetRole: { id: string; key: string; name: string } | null = null;
      if (normalizedRoleKey) {
        if (normalizedRoleKey === 'PARTNER' || normalizedRoleKey === 'INFLUENCER') {
          const existingProfile = await (tx as any).partnerProfile?.findUnique?.({
            where: { userId: id },
          });
          if (!existingProfile) {
            throw new Error('USE_PARTNER_PROVISIONING');
          }
        }
        targetRole = await tx.role.findUnique({ where: { key: normalizedRoleKey } });
        if (!targetRole) {
          throw new Error(`UNKNOWN_ROLE:${normalizedRoleKey}`);
        }
        await tx.userRole.deleteMany({ where: { userId: id } });
        await tx.userRole.create({
          data: {
            userId: id,
            roleId: targetRole.id,
            assignedById: req.user!.userId,
          },
        });
      }

      const nextUser = await tx.user.update({
        where: { id },
        data: {
          status: body.status ?? existing.status,
          name: body.name ?? existing.name,
        },
        include: { userRoles: { include: { role: true } } },
      });

      if (body.status && (tx as any).partnerProfile) {
        const partnerProfile = await (tx as any).partnerProfile.findUnique({ where: { userId: id } });
        if (partnerProfile) {
          const nextPartnerStatus = body.status === UserStatus.SUSPENDED ? 'SUSPENDED' : 'ACTIVE';
          await (tx as any).partnerProfile.update({
            where: { id: partnerProfile.id },
            data: { status: nextPartnerStatus },
          });
          await tx.couponCode.update({
            where: { id: partnerProfile.couponCodeId },
            data: { isActive: nextPartnerStatus === 'ACTIVE' },
          });
        }
      }

      await recordAuditLog(tx, {
        req,
        action: 'USER_UPDATED',
        resourceType: 'user',
        resourceId: id,
        beforeJson: beforeSnapshot,
        afterJson: {
          status: nextUser.status,
          name: nextUser.name,
          roles: nextUser.userRoles.map((ur) => ur.role.key),
        },
        reason: body.reason ?? null,
      });

      return nextUser;
    }, DEFAULT_TX_OPTIONS);

    if (!updated) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'User not found' });
    }

    res.json({
      user: {
        id: updated.id,
        email: updated.email,
        name: updated.name,
        status: updated.status,
        role: getActorRoleKey(updated.userRoles),
        roles: updated.userRoles.map((ur) => ({
          key: ur.role.key,
          name: ur.role.name,
          isStaffRole: ur.role.isStaffRole,
        })),
      },
      message: 'User updated cleanly',
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', details: error.errors });
    }
    if (error?.message === 'USE_PARTNER_PROVISIONING') {
      return res.status(400).json({
        error: 'USE_PARTNER_PROVISIONING',
        message: 'Assigning the Partner role requires onboarding via Admin > Partners & Payouts so a promo code and wallet are initialized.',
      });
    }
    if (typeof error?.message === 'string' && error.message.startsWith('UNKNOWN_ROLE:')) {
      return res.status(400).json({
        error: 'UNKNOWN_ROLE',
        message: `Role ${error.message.replace('UNKNOWN_ROLE:', '')} does not exist`,
      });
    }
    next(error);
  }
});

// ============================================================================
// INVITATION MODERATION
// ============================================================================

/** GET /api/admin/invitations — Filterable directory of invitations across hosts. */
router.get(
  '/invitations',
  requirePermission('invitations.moderate'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      const statusParam = typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : '';
      const categoryParam = typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : '';

      const where: Prisma.InvitationWhereInput = {};
      if (statusParam === 'ARCHIVED') {
        where.status = InvitationStatus.ARCHIVED;
      } else {
        where.deletedAt = null;
        if (statusParam && statusParam !== 'ALL') {
          const aliasMap: Record<string, InvitationStatus> = {
            PUBLISHED: InvitationStatus.PUBLISHED,
            LIVE: InvitationStatus.PUBLISHED,
            DRAFT: InvitationStatus.DRAFT,
            TAKEN_DOWN: InvitationStatus.TAKEN_DOWN_BY_ADMIN,
            TAKEN_DOWN_BY_ADMIN: InvitationStatus.TAKEN_DOWN_BY_ADMIN,
            PAUSED_BY_HOST: InvitationStatus.PAUSED_BY_HOST,
            SUSPENDED_UNPAID: InvitationStatus.SUSPENDED_UNPAID,
          };
          if (aliasMap[statusParam]) {
            where.status = aliasMap[statusParam];
          }
        }
      }

      if (categoryParam && categoryParam !== 'all') {
        where.contentType = { slug: categoryParam };
      }

      if (search) {
        where.OR = [
          { title: { contains: search, mode: 'insensitive' } },
          { slug: { contains: search, mode: 'insensitive' } },
          { owner: { email: { contains: search, mode: 'insensitive' } } },
          { owner: { name: { contains: search, mode: 'insensitive' } } },
        ];
      }

      const invitations = await prisma.invitation.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          title: true,
          slug: true,
          status: true,
          moderationReason: true,
          publishedAt: true,
          createdAt: true,
          updatedAt: true,
          contentType: { select: { slug: true, name: true } },
          owner: { select: { id: true, name: true, email: true } },
          draftTheme: { select: { id: true, name: true, slug: true } },
          _count: { select: { guestParties: true, rsvpResponses: true } },
        },
      });

      res.json({
        invitations: invitations.map((inv) => ({
          id: inv.id,
          title: inv.title,
          slug: inv.slug,
          status: inv.status,
          isPublished: inv.status === InvitationStatus.PUBLISHED || inv.status === InvitationStatus.PAUSED_BY_HOST,
          isLive: inv.status === InvitationStatus.PUBLISHED,
          eventType: inv.contentType.slug,
          category: inv.contentType.slug,
          categoryName: inv.contentType.name,
          moderationReason: inv.moderationReason,
          publishedAt: inv.publishedAt,
          createdAt: inv.createdAt,
          updatedAt: inv.updatedAt,
          owner: inv.owner,
          user: inv.owner,
          theme: inv.draftTheme,
          guestCount: inv._count.guestParties,
          rsvpCount: inv._count.rsvpResponses,
        })),
      });
    } catch (error) {
      next(error);
    }
  }
);

/** GET /api/admin/invitations/:id/preview — Authorized Admin preview for DRAFT, paused, or taken-down invitations. */
router.get(
  '/invitations/:id/preview',
  requirePermission('invitations.moderate'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const param = String(req.params.id).trim();
      const invitation = await prisma.invitation.findFirst({
        where: UUID_REGEX.test(param) ? { OR: [{ id: param }, { slug: param }] } : { slug: param },
        include: PUBLIC_INVITATION_VIEW_INCLUDE,
      });

      if (!invitation) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'Invitation not found' });
      }

      return res.json({
        success: true,
        isAdminPreview: true,
        invitation: formatPublicInvitationView(invitation, {
          preferDraftTheme: invitation.status !== InvitationStatus.PUBLISHED,
        }),
      });
    } catch (error) {
      next(error);
    }
  }
);

/** PUT /api/admin/invitations/:id/toggle-status — Suspend, restore, or set moderation status on an invitation. */
router.put(
  '/invitations/:id/toggle-status',
  requirePermission('invitations.moderate'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      if (!UUID_REGEX.test(id)) {
        return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid invitation ID' });
      }
      const body = validateRequest(moderateInvitationSchema, req.body) ?? {};

      const updated = await prisma.$transaction(async (tx) => {
        const existing = await tx.invitation.findUnique({ where: { id } });
        if (!existing) return null;

        const nextStatus =
          body.status ??
          (body.field === 'isPublished'
            ? body.value
              ? InvitationStatus.PUBLISHED
              : InvitationStatus.DRAFT
            : body.field === 'isLive'
              ? body.value
                ? InvitationStatus.PUBLISHED
                : InvitationStatus.TAKEN_DOWN_BY_ADMIN
              : existing.status === InvitationStatus.TAKEN_DOWN_BY_ADMIN
                ? existing.publishedAt
                  ? InvitationStatus.PUBLISHED
                  : InvitationStatus.DRAFT
                : InvitationStatus.TAKEN_DOWN_BY_ADMIN);

        let expiresAt = existing.expiresAt;
        let retentionUntil = existing.retentionUntil;
        if (nextStatus === InvitationStatus.PUBLISHED) {
          const prep = await verifyAndPreparePublish(tx, id);
          expiresAt = prep.expiresAt;
          retentionUntil = prep.retentionUntil;
        }

        const nextInv = await tx.invitation.update({
          where: { id },
          data: {
            status: nextStatus,
            ...(nextStatus === InvitationStatus.PUBLISHED
              ? {
                  publishedThemeId: existing.publishedThemeId || existing.draftThemeId,
                  publishedAt: existing.publishedAt || new Date(),
                  expiresAt,
                  retentionUntil,
                }
              : {}),
            moderatedById: req.user!.userId,
            moderationReason:
              body.reason ??
              (nextStatus === InvitationStatus.TAKEN_DOWN_BY_ADMIN
                ? 'Moderated by platform administrator'
                : null),
          },
          select: { id: true, slug: true, title: true, status: true, moderationReason: true },
        });

        await recordAuditLog(tx, {
          req,
          action: 'INVITATION_STATUS_UPDATED',
          resourceType: 'invitation',
          resourceId: id,
          beforeJson: { status: existing.status },
          afterJson: { status: nextInv.status },
          reason: body.reason ?? nextInv.moderationReason,
        });

        return nextInv;
      }, DEFAULT_TX_OPTIONS);

      if (!updated) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'Invitation not found' });
      }

      res.json({ invitation: updated, message: `Invitation status set to ${updated.status}` });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', details: error.errors });
      }
      next(error);
    }
  }
);

/** DELETE /api/admin/invitations/:id — Soft-archive invitation (preserves PG immutability triggers). */
router.delete(
  '/invitations/:id',
  requirePermission('invitations.moderate'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      if (!UUID_REGEX.test(id)) {
        return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid invitation ID' });
      }

      const archived = await prisma.$transaction(async (tx) => {
        const existing = await tx.invitation.findUnique({ where: { id } });
        if (!existing) return null;

        const nextInv = await tx.invitation.update({
          where: { id },
          data: {
            status: InvitationStatus.ARCHIVED,
            deletedAt: existing.deletedAt ?? new Date(),
            moderatedById: req.user!.userId,
            moderationReason: 'Archived by administrator',
          },
          select: { id: true, slug: true, status: true, deletedAt: true },
        });

        await recordAuditLog(tx, {
          req,
          action: 'INVITATION_ARCHIVED',
          resourceType: 'invitation',
          resourceId: id,
          beforeJson: { status: existing.status, deletedAt: existing.deletedAt },
          afterJson: { status: nextInv.status, deletedAt: nextInv.deletedAt },
        });

        return nextInv;
      }, DEFAULT_TX_OPTIONS);

      if (!archived) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'Invitation not found' });
      }

      res.json({ invitation: archived, message: 'Invitation archived cleanly' });
    } catch (error) {
      next(error);
    }
  }
);

// ============================================================================
// CATALOG THEMES & STUDIO MANAGEMENT
// ============================================================================

/** GET /api/admin/themes — Filterable template catalog for Admin Dashboard & Studio. */
router.get('/themes', requirePermission('catalog.read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const category = typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const availability =
      typeof req.query.availability === 'string' ? req.query.availability.trim().toUpperCase() : '';
    const includeArchived = req.query.includeArchived === 'true';

    const where: Prisma.ThemeWhereInput = {};
    if (!includeArchived && availability !== TemplateAvailability.ARCHIVED) {
      where.deletedAt = null;
    }
    if (availability && availability !== 'ALL' && availability in TemplateAvailability) {
      where.availability = availability as TemplateAvailability;
    }
    if (category && category !== 'all') {
      where.primaryContentType = { slug: category };
    }
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { slug: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const themes = await prisma.theme.findMany({
      where,
      orderBy: [{ isFeatured: 'desc' }, { updatedAt: 'desc' }],
      include: themeInclude,
    });

    res.json({ themes: themes.map(formatThemeResponse) });
  } catch (error) {
    next(error);
  }
});

/** GET /api/admin/themes/:id/export — Export portable theme manifest JSON. */
router.get(
  '/themes/:id/export',
  requirePermission('catalog.read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const param = String(req.params.id);
      const theme = await prisma.theme.findFirst({
        where: UUID_REGEX.test(param) ? { OR: [{ id: param }, { slug: param }] } : { slug: param },
        include: themeInclude,
      });

      if (!theme) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'Theme not found' });
      }

      const formatted = formatThemeResponse(theme);
      res.setHeader('Content-Disposition', `attachment; filename="theme-${formatted.slug}.json"`);
      res.json({
        name: formatted.name,
        slug: formatted.slug,
        category: formatted.category,
        description: formatted.description,
        templateComponent: formatted.templateComponent,
        availability: formatted.availability,
        isActive: formatted.isActive,
        isFeatured: formatted.isFeatured,
        previewImageUrl: formatted.previewImageUrl,
        defaultColors: formatted.defaultColors,
        defaultFonts: formatted.defaultFonts,
        features: formatted.features,
        sampleData: formatted.sampleData,
        priceAmount: formatted.priceAmount,
        priceAmountUsd: formatted.priceAmountUsd,
        currency: formatted.currency,
      });
    } catch (error) {
      next(error);
    }
  }
);

/** GET /api/admin/themes/:id — Retrieve single theme by UUID or slug for Template Studio. */
router.get('/themes/:id', requirePermission('catalog.read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const param = String(req.params.id);
    const theme = await prisma.theme.findFirst({
      where: UUID_REGEX.test(param) ? { OR: [{ id: param }, { slug: param }] } : { slug: param },
      include: themeInclude,
    });
    if (!theme) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Theme not found' });
    }
    res.json({ theme: formatThemeResponse(theme) });
  } catch (error) {
    next(error);
  }
});

/** POST /api/admin/themes — Create or upsert a single theme manifest with pricing & ThemeRevision. */
router.post('/themes', requirePermission('catalog.write'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = validateRequest(themeManifestSchema, req.body);

    const saved = await prisma.$transaction(async (tx) => {
      const theme = await upsertThemeFromManifest(tx, body, req.user!.userId);
      if (!theme) return null;
      await recordAuditLog(tx, {
        req,
        action: 'THEME_UPSERTED',
        resourceType: 'theme',
        resourceId: theme.id,
        afterJson: { slug: theme.slug, name: theme.name, version: theme.version, availability: theme.availability },
      });
      return theme;
    }, DEFAULT_TX_OPTIONS);

    if (!saved) {
      return res.status(400).json({ error: 'UPSERT_FAILED', message: 'Unable to save theme' });
    }

    clearPublicThemesCache();
    res.status(201).json({ theme: formatThemeResponse(saved), message: 'Theme saved successfully' });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', details: error.errors });
    }
    next(error);
  }
});

/** POST /api/admin/themes/import — Bulk import JSON manifests inside a single transaction. */
router.post(
  '/themes/import',
  requirePermission('catalog.write'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = validateRequest(bulkImportSchema, req.body);
      const list = Array.isArray(parsed)
        ? parsed
        : 'themes' in parsed
          ? parsed.themes
          : [parsed];

      const imported = await prisma.$transaction(async (tx) => {
        const results = [];
        for (const item of list) {
          const saved = await upsertThemeFromManifest(tx, item, req.user!.userId);
          if (saved) results.push(saved);
        }
        await recordAuditLog(tx, {
          req,
          action: 'THEMES_BULK_IMPORTED',
          resourceType: 'theme',
          afterJson: { importedCount: results.length, slugs: results.map((t) => t.slug) },
        });
        return results;
      }, DEFAULT_TX_OPTIONS);

      clearPublicThemesCache();
      res.status(201).json({
        importedCount: imported.length,
        themes: imported.map(formatThemeResponse),
        message: `Imported ${imported.length} theme(s)`,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', details: error.errors });
      }
      next(error);
    }
  }
);

/** PUT /api/admin/themes/:id — Update theme configuration, tokens, sampleData & pricing from Template Studio. */
router.put('/themes/:id', requirePermission('catalog.write'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const param = String(req.params.id);
    const body = validateRequest(themeManifestSchema, req.body);

    const updated = await prisma.$transaction(async (tx) => {
      const theme = await upsertThemeFromManifest(tx, body, req.user!.userId, param);
      if (!theme) return null;
      await recordAuditLog(tx, {
        req,
        action: 'THEME_UPDATED',
        resourceType: 'theme',
        resourceId: theme.id,
        afterJson: { slug: theme.slug, name: theme.name, version: theme.version, availability: theme.availability },
      });
      return theme;
    }, DEFAULT_TX_OPTIONS);

    if (!updated) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Theme not found' });
    }

    clearPublicThemesCache();
    res.json({ theme: formatThemeResponse(updated), message: 'Theme updated successfully' });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', details: error.errors });
    }
    next(error);
  }
});

/** PUT /api/admin/themes/:id/toggle-active — Toggle AVAILABLE <-> HIDDEN (or set explicit availability). */
router.put(
  '/themes/:id/toggle-active',
  requirePermission('catalog.write'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const param = String(req.params.id);
      const updated = await prisma.$transaction(async (tx) => {
        const existing = await tx.theme.findFirst({
          where: UUID_REGEX.test(param) ? { OR: [{ id: param }, { slug: param }] } : { slug: param },
        });
        if (!existing) return null;

        const nextAvailability =
          existing.availability === TemplateAvailability.AVAILABLE
            ? TemplateAvailability.HIDDEN
            : TemplateAvailability.AVAILABLE;

        const nextTheme = await tx.theme.update({
          where: { id: existing.id },
          data: {
            availability: nextAvailability,
            deletedAt: null,
            version: existing.version + 1,
          },
          include: themeInclude,
        });

        await recordAuditLog(tx, {
          req,
          action: 'THEME_AVAILABILITY_UPDATED',
          resourceType: 'theme',
          resourceId: existing.id,
          beforeJson: { availability: existing.availability },
          afterJson: { availability: nextTheme.availability },
        });

        return nextTheme;
      }, DEFAULT_TX_OPTIONS);

      if (!updated) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'Theme not found' });
      }

      clearPublicThemesCache();
      res.json({ theme: formatThemeResponse(updated), message: `Theme visibility set to ${updated.availability}` });
    } catch (error) {
      next(error);
    }
  }
);

/** PUT /api/admin/themes/:id/pricing — Update theme pricing & promotional discount rules. */
router.put(
  '/themes/:id/pricing',
  requirePermission('pricing.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const param = String(req.params.id);
      const body = validateRequest(themePricingSchema, req.body);

      const result = await prisma.$transaction(async (tx) => {
        const theme = await tx.theme.findFirst({
          where: UUID_REGEX.test(param) ? { OR: [{ id: param }, { slug: param }] } : { slug: param },
        });
        if (!theme) return null;

        const existingPricing = await tx.templatePricing.findUnique({
          where: { themeId_currency: { themeId: theme.id, currency: body.currency } },
        });

        const pricing = await tx.templatePricing.upsert({
          where: { themeId_currency: { themeId: theme.id, currency: body.currency } },
          update: {
            basePriceMinor: body.basePriceMinor,
            promoDiscountType: body.promoDiscountType,
            promoDiscountValue: body.promoDiscountValue,
            promoStartsAt: body.promoStartsAt ? new Date(body.promoStartsAt) : null,
            promoEndsAt: body.promoEndsAt ? new Date(body.promoEndsAt) : null,
            isCouponEligible: body.isCouponEligible ?? true,
            isActive: body.isActive ?? true,
            updatedById: req.user!.userId,
          },
          create: {
            themeId: theme.id,
            currency: body.currency,
            basePriceMinor: body.basePriceMinor,
            promoDiscountType: body.promoDiscountType,
            promoDiscountValue: body.promoDiscountValue,
            promoStartsAt: body.promoStartsAt ? new Date(body.promoStartsAt) : null,
            promoEndsAt: body.promoEndsAt ? new Date(body.promoEndsAt) : null,
            isCouponEligible: body.isCouponEligible ?? true,
            isActive: body.isActive ?? true,
            updatedById: req.user!.userId,
          },
        });

        await recordAuditLog(tx, {
          req,
          action: 'THEME_PRICING_UPDATED',
          resourceType: 'template_pricing',
          resourceId: theme.id,
          beforeJson: existingPricing
            ? { currency: existingPricing.currency, basePriceMinor: existingPricing.basePriceMinor }
            : null,
          afterJson: {
            currency: pricing.currency,
            basePriceMinor: pricing.basePriceMinor,
            promoDiscountType: pricing.promoDiscountType,
            promoDiscountValue: pricing.promoDiscountValue,
          },
        });

        return pricing;
      }, DEFAULT_TX_OPTIONS);

      if (!result) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'Theme not found' });
      }

      clearPublicThemesCache();
      res.json({ pricing: result, message: 'Theme pricing updated' });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', details: error.errors });
      }
      next(error);
    }
  }
);

/** DELETE /api/admin/themes/:id — Soft-archive theme (preserves PG immutability triggers). */
router.delete(
  '/themes/:id',
  requirePermission('catalog.write'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const param = String(req.params.id);
      const archived = await prisma.$transaction(async (tx) => {
        const existing = await tx.theme.findFirst({
          where: UUID_REGEX.test(param) ? { OR: [{ id: param }, { slug: param }] } : { slug: param },
        });
        if (!existing) return null;

        const nextTheme = await tx.theme.update({
          where: { id: existing.id },
          data: {
            availability: TemplateAvailability.ARCHIVED,
            isFeatured: false,
            deletedAt: existing.deletedAt ?? new Date(),
            version: existing.version + 1,
          },
          include: themeInclude,
        });

        await recordAuditLog(tx, {
          req,
          action: 'THEME_ARCHIVED',
          resourceType: 'theme',
          resourceId: existing.id,
          beforeJson: { availability: existing.availability, deletedAt: existing.deletedAt },
          afterJson: { availability: nextTheme.availability, deletedAt: nextTheme.deletedAt },
        });

        return nextTheme;
      }, DEFAULT_TX_OPTIONS);

      if (!archived) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'Theme not found' });
      }

      res.json({ theme: formatThemeResponse(archived), message: 'Theme archived cleanly' });
    } catch (error) {
      next(error);
    }
  }
);

// ============================================================================
// AI TEMPLATE STUDIO ENDPOINTS
// ============================================================================

/** POST /api/admin/ai/refine-prompt — Step 1 AI brief refinement. */
router.post(
  '/ai/refine-prompt',
  requirePermission('catalog.write'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { prompt, category = 'wedding' } = z
        .object({ prompt: z.string().min(3).max(2000), category: z.string().optional() })
        .parse(req.body);
      const result = await refineAdminPrompt(prompt, category);
      res.json(result);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', details: error.errors });
      }
      next(error);
    }
  }
);

/** POST /api/admin/ai/generate-template — Single or multi-step AI theme manifest generation. */
router.post(
  '/ai/generate-template',
  requirePermission('catalog.write'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { prompt, refinedPrompt, category = 'wedding' } = z
        .object({
          prompt: z.string().min(3).max(2000),
          refinedPrompt: z.string().optional(),
          category: z.string().optional(),
        })
        .parse(req.body);

      const brief = refinedPrompt
        ? { refinedPrompt, creativeDirection: null }
        : await refineAdminPrompt(prompt, category);

      const generated = await generateTemplateFromRefinedPrompt(brief.refinedPrompt, category, prompt);
      await recordAuditLog(prisma, {
        req,
        action: 'AI_TEMPLATE_GENERATED',
        resourceType: 'theme',
        afterJson: { slug: generated.template?.slug, category },
      });

      res.json({
        refinedPrompt: generated.refinedPrompt,
        creativeDirection: brief.creativeDirection,
        template: generated.template,
        isFallback: generated.isFallback ?? false,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', details: error.errors });
      }
      next(error);
    }
  }
);

/** POST /api/admin/ai/adjust-template — Apply conversational design tweaks to draft manifest. */
router.post(
  '/ai/adjust-template',
  requirePermission('catalog.write'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { currentTemplate, feedback } = z
        .object({
          currentTemplate: z.record(z.unknown()),
          feedback: z.string().min(2).max(2000),
        })
        .parse(req.body);
      const result = await adjustTemplateWithFeedback(currentTemplate as any, feedback);
      res.json(result);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', details: error.errors });
      }
      next(error);
    }
  }
);

// ============================================================================
// FINANCE, REFUNDS, ENTITLEMENTS & AUDIT LOGS
// ============================================================================

/** GET /api/admin/orders — Order ledger directory with payment summary. */
router.get('/orders', requirePermission('finance.refunds'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const statusParam = typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const where: Prisma.OrderWhereInput = {};
    if (statusParam && statusParam !== 'ALL') {
      where.status = statusParam as any;
    }
    if (search) {
      where.OR = [
        { orderNumber: { contains: search, mode: 'insensitive' } },
        { user: { email: { contains: search, mode: 'insensitive' } } },
        { invitation: { title: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const orders = await prisma.order.findMany({
      where,
      take: 100,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, name: true, email: true } },
        invitation: { select: { id: true, title: true, slug: true } },
        items: { select: { themeNameSnapshot: true, finalLineMinor: true } },
        payments: {
          select: {
            id: true,
            status: true,
            wasAppliedToOrder: true,
            amountMinor: true,
            refundedTotalMinor: true,
            refundPendingMinor: true,
          },
        },
      },
    });

    res.json({ orders });
  } catch (error) {
    next(error);
  }
});

/** GET /api/admin/payments — Inspect captured payments, including quarantined late captures. */
router.get(
  '/payments',
  requirePermission('finance.refunds'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const quarantinedOnly = req.query.quarantined === 'true';
      const where: Prisma.PaymentWhereInput = {};
      if (quarantinedOnly) {
        where.status = PaymentStatus.CAPTURED;
        where.wasAppliedToOrder = false;
      }

      const payments = await prisma.payment.findMany({
        where,
        take: 100,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, name: true, email: true } },
          order: { select: { id: true, orderNumber: true, status: true, invitationId: true } },
        },
      });

      res.json({ payments });
    } catch (error) {
      next(error);
    }
  }
);

/** GET /api/admin/refunds — List recent refund requests and settlements. */
router.get('/refunds', requirePermission('finance.refunds'), async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const refunds = await prisma.refund.findMany({
      take: 100,
      orderBy: { createdAt: 'desc' },
      include: {
        order: {
          select: {
            orderNumber: true,
            invitation: { select: { title: true, slug: true } },
            user: { select: { name: true, email: true } },
          },
        },
      },
    });
    res.json({ refunds });
  } catch (error) {
    next(error);
  }
});

/** POST /api/admin/refunds — Initiate idempotent refund with automatic credit lot & tax credit note debit. */
router.post('/refunds', requirePermission('finance.refunds'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = validateRequest(refundInitiateSchema, req.body);
    const idempotencyKey =
      body.idempotencyKey || `admin-refund:${body.paymentId}:${Date.now()}`;

    const result = await initiateRefund(prisma, {
      paymentId: body.paymentId,
      amountMinor: body.amountMinor,
      refundScope: body.refundScope as Exclude<RefundScope, 'LATE_CAPTURE_AUTO_REFUND'>,
      reason: body.reason,
      idempotencyKey,
      initiatedByAdminId: req.user!.userId,
    });

    await recordAuditLog(prisma, {
      req,
      action: 'REFUND_INITIATED',
      resourceType: 'refund',
      resourceId: result.refund.id,
      afterJson: {
        paymentId: body.paymentId,
        amountMinor: body.amountMinor,
        refundScope: body.refundScope,
        status: result.refund.status,
      },
      reason: body.reason,
    });

    res.status(result.idempotentReplay ? 200 : 201).json(result);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', details: error.errors });
    }
    next(error);
  }
});

/** POST /api/admin/refunds/:id/settle — Reconcile / settle a requested or processing refund. */
router.post(
  '/refunds/:id/settle',
  requirePermission('finance.refunds'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const refundId = String(req.params.id);
      if (!UUID_REGEX.test(refundId)) {
        return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid refund ID' });
      }
      const body = validateRequest(refundSettleSchema, req.body);

      const result = await settleRefundWebhook(prisma, {
        refundId,
        succeeded: body.succeeded,
        gatewayRefundId: body.gatewayRefundId ?? null,
        failureReason: body.failureReason ?? null,
      });

      await recordAuditLog(prisma, {
        req,
        action: 'REFUND_SETTLED',
        resourceType: 'refund',
        resourceId: refundId,
        afterJson: result,
        reason: body.failureReason ?? null,
      });

      res.json(result);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', details: error.errors });
      }
      next(error);
    }
  }
);

/** POST /api/admin/entitlements/:id/adjust — Grant immutable zero-cash entitlement waiver or override. */
router.post(
  '/entitlements/:id/adjust',
  requirePermission('finance.adjustments'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const entitlementId = String(req.params.id);
      if (!UUID_REGEX.test(entitlementId)) {
        return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid entitlement ID' });
      }
      const body = validateRequest(adjustmentSchema, req.body);

      const adjustment = await applyZeroCashEntitlementAdjustment(prisma, {
        invitationId: body.invitationId,
        entitlementId,
        adminUserId: req.user!.userId,
        adjustmentType: body.adjustmentType,
        afterRequiredBackingMinor: body.afterRequiredBackingMinor,
        reason: body.reason,
      });

      await recordAuditLog(prisma, {
        req,
        action: 'ENTITLEMENT_ADJUSTED',
        resourceType: 'invitation_entitlement',
        resourceId: entitlementId,
        afterJson: {
          invitationId: body.invitationId,
          adjustmentType: body.adjustmentType,
          afterRequiredBackingMinor: body.afterRequiredBackingMinor,
        },
        reason: body.reason,
      });

      res.status(201).json({ adjustment });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', details: error.errors });
      }
      next(error);
    }
  }
);

/** POST /api/admin/invitations/:id/comp-entitlement — Grant audited complimentary entitlement for an invitation. */
router.post(
  '/invitations/:id/comp-entitlement',
  requirePermission('finance.adjustments'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      if (!UUID_REGEX.test(id)) {
        return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid invitation ID' });
      }
      const body = validateRequest(
        z.object({
          reason: z.string().trim().min(5, 'Reason must be at least 5 characters').max(500),
          themeId: z.string().uuid().optional(),
        }),
        req.body
      );

      const result = await prisma.$transaction(async (tx) => {
        const inv = await tx.invitation.findFirst({ where: { id, deletedAt: null } });
        if (!inv) return null;
        const targetThemeId = body.themeId || inv.draftThemeId;
        const existingActive = await tx.invitationEntitlement.findFirst({
          where: { invitationId: id, themeId: targetThemeId, status: 'ACTIVE' },
        });
        const ent =
          existingActive ||
          (await tx.invitationEntitlement.create({
            data: {
              invitationId: id,
              themeId: targetThemeId,
              userId: inv.userId,
              sourceType: 'ADMIN_COMP',
              status: 'ACTIVE',
              requiredBackingMinor: 0,
              shortfallMinor: 0,
              currency: 'INR',
            },
          }));
        await recordAuditLog(tx, {
          req,
          action: 'ADMIN_COMP_GRANTED',
          resourceType: 'invitation_entitlement',
          resourceId: ent.id,
          afterJson: { invitationId: id, themeId: targetThemeId, sourceType: ent.sourceType },
          reason: body.reason,
        });
        return ent;
      }, DEFAULT_TX_OPTIONS);

      if (!result) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'Invitation not found' });
      }
      return res.status(201).json({ success: true, entitlement: result });
    } catch (error) {
      return next(error);
    }
  }
);

/** GET /api/admin/audit-logs — Read immutable audit trail across admin actions. */
router.get('/audit-logs', requirePermission('audit.read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const resourceType = typeof req.query.resourceType === 'string' ? req.query.resourceType.trim() : '';
    const action = typeof req.query.action === 'string' ? req.query.action.trim() : '';
    const rawLimit = Number(req.query.limit ?? 50);
    const take = Number.isFinite(rawLimit) ? Math.min(Math.max(1, rawLimit), 100) : 50;

    const where: Prisma.AuditLogWhereInput = {};
    if (resourceType) where.resourceType = resourceType;
    if (action) where.action = action;

    const logs = await prisma.auditLog.findMany({
      where,
      take,
      orderBy: { createdAt: 'desc' },
    });

    res.json({ logs });
  } catch (error) {
    next(error);
  }
});

export default router;
