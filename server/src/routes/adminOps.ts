import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import {
  CampaignStatus,
  DiscountType,
  FieldType,
  InvitationStatus,
  Prisma,
  PromoTargetScope,
  StackingPolicy,
  TemplateAvailability,
} from '@prisma/client';
import {
  normalizeSlug,
  SUPPORT_WHATSAPP_SETTING_KEY,
  validateWhatsAppNumberInput,
} from '@invitehub/shared';
import { prisma } from '../lib/prisma';
import { requirePermission } from '../middleware/auth';
import { DEFAULT_TX_OPTIONS } from '../modules/common/locks';
import { recordAuditLog } from '../modules/common/audit';
import { ADMIN_THEME_INCLUDE, formatAdminThemeResponse } from '../modules/common/adminFormatters';

const router = Router();
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parseBody<S extends z.ZodTypeAny>(schema: S, data: unknown): z.output<S> {
  return schema.parse(data);
}

/** Validate known `PlatformSetting` keys to protect commercial pricing & safety invariants. */
export function validatePlatformSettingValue(key: string, value: unknown): { ok: true; value: unknown } | { ok: false; message: string } {
  switch (key) {
    case 'tax.gst_sac_code': {
      if (typeof value !== 'string' || value.trim().length < 2 || value.trim().length > 20) {
        return { ok: false, message: 'GST SAC code must be a 2-20 character string.' };
      }
      return { ok: true, value: value.trim() };
    }
    case 'tax.gst_rate_bps': {
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 5000) {
        return { ok: false, message: 'GST rate in basis points must be an integer between 0 and 5000.' };
      }
      return { ok: true, value };
    }
    case 'tax.default_mode': {
      if (value !== 'TAX_INCLUSIVE' && value !== 'TAX_EXCLUSIVE') {
        return { ok: false, message: 'Tax mode must be TAX_INCLUSIVE or TAX_EXCLUSIVE.' };
      }
      return { ok: true, value };
    }
    case 'credits.free_lateral_swap_allowance': {
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 100) {
        return { ok: false, message: 'Free lateral swap allowance must be an integer between 0 and 100.' };
      }
      return { ok: true, value };
    }
    case 'credits.post_allowance_switch_fee_minor': {
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
        return { ok: false, message: 'Post-allowance switch fee must be a non-negative integer in minor units.' };
      }
      return { ok: true, value };
    }
    case 'checkout.reservation_ttl_minutes': {
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 1440) {
        return { ok: false, message: 'Reservation TTL must be an integer between 1 and 1440 minutes.' };
      }
      return { ok: true, value };
    }
    case 'rsvp.public_max_guests_per_party': {
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 100) {
        return { ok: false, message: 'Public RSVP max guests per party must be an integer between 1 and 100.' };
      }
      return { ok: true, value };
    }
    case 'seo.default_index_public_invites': {
      if (typeof value !== 'boolean') {
        return { ok: false, message: 'seo.default_index_public_invites must be a boolean.' };
      }
      return { ok: true, value };
    }
    case 'platform.brand_name': {
      if (typeof value !== 'string' || value.trim().length < 2 || value.trim().length > 60) {
        return { ok: false, message: 'Platform brand name must be 2-60 characters.' };
      }
      return { ok: true, value: value.trim() };
    }
    case 'branding.require_paid_removal': {
      if (typeof value !== 'boolean') {
        return { ok: false, message: 'branding.require_paid_removal must be a boolean.' };
      }
      return { ok: true, value };
    }
    case 'publishing.validity_days': {
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 7 || value > 1825) {
        return { ok: false, message: 'Publishing validity days must be an integer between 7 and 1825.' };
      }
      return { ok: true, value };
    }
    case 'publishing.post_event_live_days': {
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 7 || value > 730) {
        return { ok: false, message: 'Post-event live days must be an integer between 7 and 730.' };
      }
      return { ok: true, value };
    }
    case 'publishing.retention_grace_days': {
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 7 || value > 730) {
        return { ok: false, message: 'Retention grace days must be an integer between 7 and 730.' };
      }
      return { ok: true, value };
    }
    case 'quotas.standard': {
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return { ok: false, message: 'quotas.standard must be a JSON object of positive integer limits.' };
      }
      const maxEvents = (value as Record<string, unknown>).maxEvents;
      if (typeof maxEvents !== 'number' || !Number.isInteger(maxEvents) || maxEvents < 1 || maxEvents > 20) {
        return { ok: false, message: 'quotas.standard.maxEvents must be an integer between 1 and 20.' };
      }
      return { ok: true, value };
    }
    case 'media.max_video_bytes': {
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 1048576 || value > 262144000) {
        return { ok: false, message: 'media.max_video_bytes must be an integer between 1 MB and 250 MB.' };
      }
      return { ok: true, value };
    }
    case SUPPORT_WHATSAPP_SETTING_KEY:
      return validateWhatsAppNumberInput(value);
    case 'influencer.min_withdrawal_minor': {
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 100 || value > 10000000) {
        return { ok: false, message: 'influencer.min_withdrawal_minor must be an integer between 100 paise (INR 1) and 10000000 paise.' };
      }
      return { ok: true, value };
    }
    case 'admin.notification_email': {
      if (typeof value !== 'string') {
        return { ok: false, message: 'admin.notification_email must be an email string or empty string.' };
      }
      const trimmed = value.trim();
      if (trimmed && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
        return { ok: false, message: 'admin.notification_email must be a valid email address.' };
      }
      return { ok: true, value: trimmed.toLowerCase() };
    }
    default:
      return { ok: true, value };
  }
}

// ============================================================================
// SCHEMAS
// ============================================================================

const targetInputSchema = z.object({
  themeId: z.string().uuid().optional(),
  contentTypeId: z.string().uuid().optional(),
  termId: z.string().uuid().optional(),
});

const discountRuleInputSchema = z.object({
  name: z.string().min(2).max(140),
  scopeType: z.nativeEnum(PromoTargetScope).default(PromoTargetScope.ALL_TEMPLATES),
  discountType: z.nativeEnum(DiscountType).default(DiscountType.PERCENTAGE),
  discountValue: z.number().int().min(0),
  maxDiscountMinor: z.number().int().min(0).nullable().optional(),
  minOrderAmountMinor: z.number().int().min(0).nullable().optional(),
  combinableWithTemplatePromo: z.boolean().default(false),
  combinableWithCoupons: z.boolean().default(false),
  priority: z.number().int().min(0).max(10000).default(100),
  isActive: z.boolean().default(true),
  targets: z.array(targetInputSchema).optional(),
});

const createCampaignSchema = z.object({
  name: z.string().min(2).max(140),
  slug: z.string().min(2).max(100).optional(),
  description: z.string().max(1000).nullable().optional(),
  status: z.nativeEnum(CampaignStatus).default(CampaignStatus.DRAFT),
  currency: z.enum(['INR', 'USD']).default('INR'),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  stackingPolicy: z.nativeEnum(StackingPolicy).default(StackingPolicy.EXCLUSIVE),
  priority: z.number().int().min(0).max(10000).default(100),
  maxTotalRedemptions: z.number().int().positive().nullable().optional(),
  budgetCapMinor: z.number().int().positive().nullable().optional(),
  rule: discountRuleInputSchema.optional(),
});

const updateCampaignStatusSchema = z.object({
  status: z.nativeEnum(CampaignStatus),
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional(),
});

const createCouponSchema = z.object({
  code: z.string().min(3).max(48),
  description: z.string().max(500).nullable().optional(),
  campaignId: z.string().uuid().nullable().optional(),
  currency: z.enum(['INR', 'USD']).default('INR'),
  discountType: z.nativeEnum(DiscountType).default(DiscountType.PERCENTAGE),
  discountValue: z.number().int().positive(),
  maxDiscountMinor: z.number().int().min(0).nullable().optional(),
  minOrderAmountMinor: z.number().int().min(0).nullable().optional(),
  scopeType: z.nativeEnum(PromoTargetScope).default(PromoTargetScope.ALL_TEMPLATES),
  isCombinableWithCampaign: z.boolean().default(false),
  maxTotalUses: z.number().int().positive().nullable().optional(),
  maxUsesPerUser: z.number().int().positive().nullable().optional(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  isActive: z.boolean().default(true),
  targets: z.array(targetInputSchema).optional(),
});

const toggleCouponSchema = z.object({
  isActive: z.boolean(),
});

const updateSettingSchema = z.object({
  valueJson: z.unknown(),
  description: z.string().max(500).nullable().optional(),
});

const createContentTypeSchema = z.object({
  slug: z.string().min(2).max(64),
  name: z.string().min(2).max(120),
  icon: z.string().max(32).nullable().optional(),
  description: z.string().max(500).nullable().optional(),
  supportsMultiEvent: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(1000).default(50),
  isActive: z.boolean().default(true),
});

const updateContentTypeSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  icon: z.string().max(32).nullable().optional(),
  description: z.string().max(500).nullable().optional(),
  supportsMultiEvent: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
  isActive: z.boolean().optional(),
});

const addFieldDefinitionSchema = z.object({
  key: z.string().min(2).max(80).regex(/^[a-zA-Z0-9_]+$/),
  label: z.string().min(1).max(120),
  fieldType: z.nativeEnum(FieldType).default(FieldType.SHORT_TEXT),
  uiGroup: z.string().min(1).max(50).default('details'),
  placeholder: z.string().max(255).nullable().optional(),
  helpText: z.string().max(500).nullable().optional(),
  isRequired: z.boolean().default(false),
  orderIndex: z.number().int().min(0).max(1000).default(10),
});

const updateFieldSchema = z.object({
  label: z.string().min(1).max(120).optional(),
  isRequired: z.boolean().optional(),
  isActive: z.boolean().optional(),
  orderIndex: z.number().int().min(0).max(1000).optional(),
});

const createTermSchema = z.object({
  slug: z.string().min(2).max(80).optional(),
  name: z.string().min(1).max(120),
  parentId: z.string().uuid().nullable().optional(),
  sortOrder: z.number().int().min(0).max(1000).default(0),
});

const updateTermSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
});

// ============================================================================
// PROMOTIONAL CAMPAIGNS & COUPON CODES
// ============================================================================

/** GET /api/admin/campaigns — List promotional campaigns with rules and reservation stats. */
router.get(
  '/campaigns',
  requirePermission('campaigns.manage'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const campaigns = await prisma.promotionCampaign.findMany({
        orderBy: [{ priority: 'asc' }, { createdAt: 'desc' }],
        include: {
          rules: {
            orderBy: { priority: 'asc' },
            include: { targets: true },
          },
          _count: { select: { coupons: true, reservations: true } },
        },
      });
      res.json({ campaigns });
    } catch (error) {
      next(error);
    }
  }
);

/** POST /api/admin/campaigns — Create a promotional campaign with an initial DiscountRule inside a transaction. */
router.post(
  '/campaigns',
  requirePermission('campaigns.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = parseBody(createCampaignSchema, req.body);
      const startsAt = new Date(body.startsAt);
      const endsAt = new Date(body.endsAt);
      if (endsAt <= startsAt) {
        return res.status(400).json({ error: 'INVALID_WINDOW', message: 'Campaign end time must be after start time.' });
      }
      const slug = normalizeSlug(body.slug || body.name);

      const campaign = await prisma.$transaction(async (tx) => {
        const created = await tx.promotionCampaign.create({
          data: {
            name: body.name,
            slug,
            description: body.description ?? null,
            status: body.status,
            currency: body.currency,
            startsAt,
            endsAt,
            stackingPolicy: body.stackingPolicy,
            priority: body.priority,
            maxTotalRedemptions: body.maxTotalRedemptions ?? null,
            budgetCapMinor: body.budgetCapMinor ?? null,
            createdById: req.user!.userId,
          },
        });

        if (body.rule) {
          const rule = await tx.discountRule.create({
            data: {
              campaignId: created.id,
              name: body.rule.name,
              scopeType: body.rule.scopeType,
              discountType: body.rule.discountType,
              discountValue: body.rule.discountValue,
              maxDiscountMinor: body.rule.maxDiscountMinor ?? null,
              minOrderAmountMinor: body.rule.minOrderAmountMinor ?? null,
              combinableWithTemplatePromo: body.rule.combinableWithTemplatePromo,
              combinableWithCoupons: body.rule.combinableWithCoupons,
              priority: body.rule.priority,
              isActive: body.rule.isActive,
            },
          });

          if (body.rule.targets && body.rule.targets.length > 0) {
            await tx.discountRuleTarget.createMany({
              data: body.rule.targets.map((t) => ({
                ruleId: rule.id,
                scopeType: rule.scopeType,
                themeId: t.themeId ?? null,
                contentTypeId: t.contentTypeId ?? null,
                termId: t.termId ?? null,
              })),
            });
          }
        }

        const hydrated = await tx.promotionCampaign.findUniqueOrThrow({
          where: { id: created.id },
          include: {
            rules: { include: { targets: true } },
            _count: { select: { coupons: true, reservations: true } },
          },
        });

        await recordAuditLog(tx, {
          req,
          action: 'CAMPAIGN_CREATED',
          resourceType: 'promotion_campaign',
          resourceId: created.id,
          afterJson: { slug: created.slug, status: created.status, currency: created.currency },
        });

        return hydrated;
      }, DEFAULT_TX_OPTIONS);

      res.status(201).json({ campaign, message: 'Campaign created cleanly' });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', details: error.errors });
      }
      next(error);
    }
  }
);

/** PUT /api/admin/campaigns/:id — Update campaign lifecycle status or active dates with AuditLog. */
router.put(
  '/campaigns/:id',
  requirePermission('campaigns.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      if (!UUID_REGEX.test(id)) {
        return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid campaign ID' });
      }
      const body = parseBody(updateCampaignStatusSchema, req.body);

      const updated = await prisma.$transaction(async (tx) => {
        const existing = await tx.promotionCampaign.findUnique({ where: { id } });
        if (!existing) return null;

        const nextStartsAt = body.startsAt ? new Date(body.startsAt) : existing.startsAt;
        const nextEndsAt = body.endsAt ? new Date(body.endsAt) : existing.endsAt;
        if (nextEndsAt <= nextStartsAt) {
          throw new Error('INVALID_WINDOW');
        }

        const next = await tx.promotionCampaign.update({
          where: { id },
          data: {
            status: body.status,
            startsAt: nextStartsAt,
            endsAt: nextEndsAt,
          },
          include: {
            rules: { include: { targets: true } },
            _count: { select: { coupons: true, reservations: true } },
          },
        });

        await recordAuditLog(tx, {
          req,
          action: 'CAMPAIGN_UPDATED',
          resourceType: 'promotion_campaign',
          resourceId: id,
          beforeJson: { status: existing.status, startsAt: existing.startsAt, endsAt: existing.endsAt },
          afterJson: { status: next.status, startsAt: next.startsAt, endsAt: next.endsAt },
        });

        return next;
      }, DEFAULT_TX_OPTIONS);

      if (!updated) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'Campaign not found' });
      }
      res.json({ campaign: updated, message: `Campaign status updated to ${updated.status}` });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', details: error.errors });
      }
      if (error?.message === 'INVALID_WINDOW') {
        return res.status(400).json({ error: 'INVALID_WINDOW', message: 'Campaign end time must be after start time.' });
      }
      next(error);
    }
  }
);

/** GET /api/admin/coupons — List coupon codes and redemption counts. */
router.get(
  '/coupons',
  requirePermission('campaigns.manage'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const coupons = await prisma.couponCode.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          campaign: { select: { id: true, name: true, slug: true } },
          targets: true,
          _count: { select: { redemptions: true, orders: true } },
        },
      });
      res.json({ coupons });
    } catch (error) {
      next(error);
    }
  }
);

/** POST /api/admin/coupons — Create a discount coupon code cleanly. */
router.post(
  '/coupons',
  requirePermission('campaigns.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = parseBody(createCouponSchema, req.body);
      const startsAt = new Date(body.startsAt);
      const endsAt = new Date(body.endsAt);
      if (endsAt <= startsAt) {
        return res.status(400).json({ error: 'INVALID_WINDOW', message: 'Coupon expiry must be after start time.' });
      }
      if (body.discountType === DiscountType.PERCENTAGE && body.discountValue > 10000) {
        return res.status(400).json({ error: 'INVALID_DISCOUNT', message: 'Percentage discount cannot exceed 100% (10000 bps).' });
      }
      if (
        body.discountType === DiscountType.PERCENTAGE &&
        body.discountValue === 10000 &&
        (!body.maxTotalUses || body.maxTotalUses < 1 || endsAt <= new Date())
      ) {
        return res.status(400).json({
          error: 'FULL_COUPON_REQUIRES_CAP_AND_EXPIRY',
          message: '100%-off coupons require a positive maxTotalUses cap and a valid future expiry date.',
        });
      }
      const normalizedCode = body.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (normalizedCode.length < 3) {
        return res.status(400).json({ error: 'INVALID_CODE', message: 'Coupon code must have at least 3 alphanumeric characters.' });
      }

      const coupon = await prisma.$transaction(async (tx) => {
        const created = await tx.couponCode.create({
          data: {
            code: normalizedCode,
            description: body.description ?? null,
            campaignId: body.campaignId ?? null,
            currency: body.currency,
            discountType: body.discountType,
            discountValue: body.discountValue,
            maxDiscountMinor: body.maxDiscountMinor ?? null,
            minOrderAmountMinor: body.minOrderAmountMinor ?? null,
            scopeType: body.scopeType,
            isCombinableWithCampaign: body.isCombinableWithCampaign,
            maxTotalUses: body.maxTotalUses ?? null,
            maxUsesPerUser: body.maxUsesPerUser ?? 1,
            startsAt,
            endsAt,
            isActive: body.isActive,
            createdById: req.user!.userId,
          },
        });

        if (body.targets && body.targets.length > 0) {
          await tx.couponTarget.createMany({
            data: body.targets.map((t) => ({
              couponId: created.id,
              scopeType: created.scopeType,
              themeId: t.themeId ?? null,
              contentTypeId: t.contentTypeId ?? null,
              termId: t.termId ?? null,
            })),
          });
        }

        const hydrated = await tx.couponCode.findUniqueOrThrow({
          where: { id: created.id },
          include: {
            campaign: { select: { id: true, name: true, slug: true } },
            targets: true,
            _count: { select: { redemptions: true, orders: true } },
          },
        });

        await recordAuditLog(tx, {
          req,
          action: 'COUPON_CREATED',
          resourceType: 'coupon_code',
          resourceId: created.id,
          afterJson: { code: created.code, discountType: created.discountType, discountValue: created.discountValue },
        });

        return hydrated;
      }, DEFAULT_TX_OPTIONS);

      res.status(201).json({ coupon, message: `Coupon ${coupon.code} created` });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', details: error.errors });
      }
      next(error);
    }
  }
);

/** PUT /api/admin/coupons/:id/toggle — Activate or deactivate a coupon code. */
router.put(
  '/coupons/:id/toggle',
  requirePermission('campaigns.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      if (!UUID_REGEX.test(id)) {
        return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid coupon ID' });
      }
      const body = parseBody(toggleCouponSchema, req.body);

      const updated = await prisma.$transaction(async (tx) => {
        const existing = await tx.couponCode.findUnique({ where: { id } });
        if (!existing) return null;

        const next = await tx.couponCode.update({
          where: { id },
          data: { isActive: body.isActive },
        });

        await recordAuditLog(tx, {
          req,
          action: 'COUPON_STATUS_UPDATED',
          resourceType: 'coupon_code',
          resourceId: id,
          beforeJson: { code: existing.code, isActive: existing.isActive },
          afterJson: { code: next.code, isActive: next.isActive },
        });

        return next;
      }, DEFAULT_TX_OPTIONS);

      if (!updated) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'Coupon not found' });
      }
      res.json({ coupon: updated, message: `Coupon ${updated.code} ${updated.isActive ? 'activated' : 'disabled'}` });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', details: error.errors });
      }
      next(error);
    }
  }
);

// ============================================================================
// PLATFORM SETTINGS
// ============================================================================

/** GET /api/admin/settings — List commercial, RSVP, credit, and SEO platform settings. */
router.get(
  '/settings',
  requirePermission('pricing.manage'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const settings = await prisma.platformSetting.findMany({
        orderBy: { key: 'asc' },
        include: { updatedBy: { select: { name: true, email: true } } },
      });
      res.json({ settings });
    } catch (error) {
      next(error);
    }
  }
);

/** PUT /api/admin/settings/:key — Update a typed platform setting with validation & AuditLog. */
router.put(
  '/settings/:key',
  requirePermission('pricing.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const key = decodeURIComponent(String(req.params.key)).trim();
      const body = parseBody(updateSettingSchema, req.body);

      const validation = validatePlatformSettingValue(key, body.valueJson);
      if (!validation.ok) {
        return res.status(400).json({ error: 'INVALID_SETTING_VALUE', message: validation.message });
      }

      const setting = await prisma.$transaction(async (tx) => {
        const existing = await tx.platformSetting.findUnique({ where: { key } });
        const saved = await tx.platformSetting.upsert({
          where: { key },
          update: {
            valueJson: validation.value as Prisma.InputJsonValue,
            description: body.description !== undefined ? body.description : existing?.description ?? null,
            updatedById: req.user!.userId,
          },
          create: {
            key,
            valueJson: validation.value as Prisma.InputJsonValue,
            description: body.description ?? null,
            updatedById: req.user!.userId,
          },
          include: { updatedBy: { select: { name: true, email: true } } },
        });

        await recordAuditLog(tx, {
          req,
          action: 'PLATFORM_SETTING_UPDATED',
          resourceType: 'platform_setting',
          beforeJson: existing ? { key, valueJson: existing.valueJson } : null,
          afterJson: { key, valueJson: saved.valueJson },
        });

        return saved;
      }, DEFAULT_TX_OPTIONS);

      res.json({ setting, message: `Setting ${key} saved` });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', details: error.errors });
      }
      next(error);
    }
  }
);

// ============================================================================
// CMS CONTENT TYPES, FIELDS & TAXONOMIES
// ============================================================================

/** GET /api/admin/cms/content-types — List ContentTypes with field definitions & schema version counts. */
router.get(
  '/cms/content-types',
  requirePermission('cms.manage'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const contentTypes = await prisma.contentType.findMany({
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        include: {
          fields: { orderBy: [{ orderIndex: 'asc' }, { key: 'asc' }] },
          _count: { select: { invitations: true, primaryThemes: true, versions: true } },
        },
      });
      res.json({ contentTypes });
    } catch (error) {
      next(error);
    }
  }
);

/** POST /api/admin/cms/content-types — Create a new ContentType with an initial v1 immutable schema snapshot. */
router.post(
  '/cms/content-types',
  requirePermission('cms.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = parseBody(createContentTypeSchema, req.body);
      const slug = normalizeSlug(body.slug).replace(/-/g, '_');

      const created = await prisma.$transaction(async (tx) => {
        const ct = await tx.contentType.create({
          data: {
            slug,
            name: body.name,
            icon: body.icon ?? '✨',
            description: body.description ?? null,
            supportsMultiEvent: body.supportsMultiEvent,
            sortOrder: body.sortOrder,
            isActive: body.isActive,
            latestSchemaVersion: 1,
          },
        });

        await tx.contentTypeVersion.create({
          data: {
            contentTypeId: ct.id,
            schemaVersion: 1,
            fieldsSnapshotJson: [],
            changeSummary: 'Initial v1 content type schema',
            createdById: req.user!.userId,
          },
        });

        await recordAuditLog(tx, {
          req,
          action: 'CONTENT_TYPE_CREATED',
          resourceType: 'content_type',
          resourceId: ct.id,
          afterJson: { slug: ct.slug, name: ct.name },
        });

        return tx.contentType.findUniqueOrThrow({
          where: { id: ct.id },
          include: {
            fields: { orderBy: { orderIndex: 'asc' } },
            _count: { select: { invitations: true, primaryThemes: true, versions: true } },
          },
        });
      }, DEFAULT_TX_OPTIONS);

      res.status(201).json({ contentType: created, message: `Content type "${created.name}" created` });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', details: error.errors });
      }
      next(error);
    }
  }
);

/** PUT /api/admin/cms/content-types/:id — Update ContentType metadata/status. */
router.put(
  '/cms/content-types/:id',
  requirePermission('cms.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      if (!UUID_REGEX.test(id)) {
        return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid ContentType ID' });
      }
      const body = parseBody(updateContentTypeSchema, req.body);

      const updated = await prisma.$transaction(async (tx) => {
        const existing = await tx.contentType.findUnique({ where: { id } });
        if (!existing) return null;

        const next = await tx.contentType.update({
          where: { id },
          data: {
            name: body.name ?? existing.name,
            icon: body.icon !== undefined ? body.icon : existing.icon,
            description: body.description !== undefined ? body.description : existing.description,
            supportsMultiEvent: body.supportsMultiEvent ?? existing.supportsMultiEvent,
            sortOrder: body.sortOrder ?? existing.sortOrder,
            isActive: body.isActive ?? existing.isActive,
          },
          include: {
            fields: { orderBy: { orderIndex: 'asc' } },
            _count: { select: { invitations: true, primaryThemes: true, versions: true } },
          },
        });

        await recordAuditLog(tx, {
          req,
          action: 'CONTENT_TYPE_UPDATED',
          resourceType: 'content_type',
          resourceId: id,
          beforeJson: { name: existing.name, isActive: existing.isActive },
          afterJson: { name: next.name, isActive: next.isActive },
        });

        return next;
      }, DEFAULT_TX_OPTIONS);

      if (!updated) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'ContentType not found' });
      }
      res.json({ contentType: updated, message: 'Content type updated' });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', details: error.errors });
      }
      next(error);
    }
  }
);

/** POST /api/admin/cms/content-types/:id/fields — Add field definition and bump ContentTypeVersion immutably. */
router.post(
  '/cms/content-types/:id/fields',
  requirePermission('cms.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const contentTypeId = String(req.params.id);
      if (!UUID_REGEX.test(contentTypeId)) {
        return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid ContentType ID' });
      }
      const body = parseBody(addFieldDefinitionSchema, req.body);

      const field = await prisma.$transaction(async (tx) => {
        const ct = await tx.contentType.findUnique({ where: { id: contentTypeId } });
        if (!ct) return null;

        const nextVer = ct.latestSchemaVersion + 1;
        await tx.contentType.update({
          where: { id: contentTypeId },
          data: { latestSchemaVersion: nextVer },
        });

        const createdField = await tx.fieldDefinition.create({
          data: {
            contentTypeId,
            key: body.key,
            label: body.label,
            fieldType: body.fieldType,
            uiGroup: body.uiGroup,
            placeholder: body.placeholder ?? null,
            helpText: body.helpText ?? null,
            isRequired: body.isRequired,
            orderIndex: body.orderIndex,
            introducedInVersion: nextVer,
          },
        });

        const allFields = await tx.fieldDefinition.findMany({
          where: { contentTypeId, isActive: true },
          orderBy: { orderIndex: 'asc' },
        });

        await tx.contentTypeVersion.create({
          data: {
            contentTypeId,
            schemaVersion: nextVer,
            fieldsSnapshotJson: allFields.map((f) => ({
              key: f.key,
              label: f.label,
              fieldType: f.fieldType,
              uiGroup: f.uiGroup,
              isRequired: f.isRequired,
              orderIndex: f.orderIndex,
            })),
            changeSummary: `Added field ${body.key} (v${nextVer})`,
            createdById: req.user!.userId,
          },
        });

        await tx.fieldDefinitionHistory.create({
          data: {
            fieldDefinitionId: createdField.id,
            contentTypeId,
            schemaVersion: nextVer,
            fieldKeySnapshot: createdField.key,
            action: 'CREATED',
            snapshotJson: {
              key: createdField.key,
              label: createdField.label,
              fieldType: createdField.fieldType,
              isRequired: createdField.isRequired,
            },
            changedById: req.user!.userId,
          },
        });

        await recordAuditLog(tx, {
          req,
          action: 'FIELD_DEFINITION_ADDED',
          resourceType: 'field_definition',
          resourceId: createdField.id,
          afterJson: { contentTypeId, key: createdField.key, schemaVersion: nextVer },
        });

        return createdField;
      }, DEFAULT_TX_OPTIONS);

      if (!field) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'ContentType not found' });
      }
      res.status(201).json({ field, message: `Field "${field.key}" added` });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', details: error.errors });
      }
      next(error);
    }
  }
);

/** PUT /api/admin/cms/fields/:fieldId — Toggle or update field definition with version & history snapshot. */
router.put(
  '/cms/fields/:fieldId',
  requirePermission('cms.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const fieldId = String(req.params.fieldId);
      if (!UUID_REGEX.test(fieldId)) {
        return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid FieldDefinition ID' });
      }
      const body = parseBody(updateFieldSchema, req.body);

      const updated = await prisma.$transaction(async (tx) => {
        const existing = await tx.fieldDefinition.findUnique({ where: { id: fieldId } });
        if (!existing) return null;

        const ct = await tx.contentType.findUniqueOrThrow({ where: { id: existing.contentTypeId } });
        const nextVer = ct.latestSchemaVersion + 1;
        await tx.contentType.update({ where: { id: ct.id }, data: { latestSchemaVersion: nextVer } });

        const nextIsActive = body.isActive ?? existing.isActive;
        const nextField = await tx.fieldDefinition.update({
          where: { id: fieldId },
          data: {
            label: body.label ?? existing.label,
            isRequired: body.isRequired ?? existing.isRequired,
            orderIndex: body.orderIndex ?? existing.orderIndex,
            isActive: nextIsActive,
            deprecatedInVersion: !nextIsActive ? nextVer : null,
            deactivatedAt: !nextIsActive ? existing.deactivatedAt ?? new Date() : null,
          },
        });

        const allFields = await tx.fieldDefinition.findMany({
          where: { contentTypeId: ct.id, isActive: true },
          orderBy: { orderIndex: 'asc' },
        });

        await tx.contentTypeVersion.create({
          data: {
            contentTypeId: ct.id,
            schemaVersion: nextVer,
            fieldsSnapshotJson: allFields.map((f) => ({
              key: f.key,
              label: f.label,
              fieldType: f.fieldType,
              uiGroup: f.uiGroup,
              isRequired: f.isRequired,
              orderIndex: f.orderIndex,
            })),
            changeSummary: `Updated field ${nextField.key} (v${nextVer})`,
            createdById: req.user!.userId,
          },
        });

        await tx.fieldDefinitionHistory.create({
          data: {
            fieldDefinitionId: nextField.id,
            contentTypeId: ct.id,
            schemaVersion: nextVer,
            fieldKeySnapshot: nextField.key,
            action: !nextIsActive ? 'DEACTIVATED' : 'UPDATED',
            snapshotJson: {
              key: nextField.key,
              label: nextField.label,
              isRequired: nextField.isRequired,
              isActive: nextField.isActive,
            },
            changedById: req.user!.userId,
          },
        });

        await recordAuditLog(tx, {
          req,
          action: 'FIELD_DEFINITION_UPDATED',
          resourceType: 'field_definition',
          resourceId: nextField.id,
          beforeJson: { label: existing.label, isActive: existing.isActive, isRequired: existing.isRequired },
          afterJson: { label: nextField.label, isActive: nextField.isActive, isRequired: nextField.isRequired, schemaVersion: nextVer },
        });

        return nextField;
      }, DEFAULT_TX_OPTIONS);

      if (!updated) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'Field definition not found' });
      }
      res.json({ field: updated, message: 'Field updated cleanly' });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', details: error.errors });
      }
      next(error);
    }
  }
);

/** GET /api/admin/cms/taxonomies — List taxonomies and their terms with entity usage counts. */
router.get(
  '/cms/taxonomies',
  requirePermission('cms.manage'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const taxonomies = await prisma.taxonomy.findMany({
        orderBy: { name: 'asc' },
        include: {
          terms: {
            orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
            include: { _count: { select: { entityTerms: true } } },
          },
        },
      });
      res.json({ taxonomies });
    } catch (error) {
      next(error);
    }
  }
);

/** POST /api/admin/cms/taxonomies/:taxonomyId/terms — Add a new TaxonomyTerm. */
router.post(
  '/cms/taxonomies/:taxonomyId/terms',
  requirePermission('cms.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const taxonomyId = String(req.params.taxonomyId);
      if (!UUID_REGEX.test(taxonomyId)) {
        return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid taxonomy ID' });
      }
      const body = parseBody(createTermSchema, req.body);
      const slug = normalizeSlug(body.slug || body.name);

      const term = await prisma.$transaction(async (tx) => {
        const taxonomy = await tx.taxonomy.findUnique({ where: { id: taxonomyId } });
        if (!taxonomy) return null;

        const created = await tx.taxonomyTerm.create({
          data: {
            taxonomyId,
            parentId: body.parentId ?? null,
            slug,
            name: body.name,
            sortOrder: body.sortOrder,
          },
          include: { _count: { select: { entityTerms: true } } },
        });

        await recordAuditLog(tx, {
          req,
          action: 'TAXONOMY_TERM_CREATED',
          resourceType: 'taxonomy_term',
          resourceId: created.id,
          afterJson: { taxonomyId, slug: created.slug, name: created.name },
        });

        return created;
      }, DEFAULT_TX_OPTIONS);

      if (!term) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'Taxonomy not found' });
      }
      res.status(201).json({ term, message: `Term "${term.name}" added` });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', details: error.errors });
      }
      next(error);
    }
  }
);

/** PUT /api/admin/cms/terms/:termId — Update or deactivate a TaxonomyTerm. */
router.put(
  '/cms/terms/:termId',
  requirePermission('cms.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const termId = String(req.params.termId);
      if (!UUID_REGEX.test(termId)) {
        return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid term ID' });
      }
      const body = parseBody(updateTermSchema, req.body);

      const term = await prisma.$transaction(async (tx) => {
        const existing = await tx.taxonomyTerm.findUnique({ where: { id: termId } });
        if (!existing) return null;

        const next = await tx.taxonomyTerm.update({
          where: { id: termId },
          data: {
            name: body.name ?? existing.name,
            isActive: body.isActive ?? existing.isActive,
            sortOrder: body.sortOrder ?? existing.sortOrder,
          },
          include: { _count: { select: { entityTerms: true } } },
        });

        await recordAuditLog(tx, {
          req,
          action: 'TAXONOMY_TERM_UPDATED',
          resourceType: 'taxonomy_term',
          resourceId: termId,
          beforeJson: { name: existing.name, isActive: existing.isActive },
          afterJson: { name: next.name, isActive: next.isActive },
        });

        return next;
      }, DEFAULT_TX_OPTIONS);

      if (!term) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'Term not found' });
      }
      res.json({ term, message: 'Term updated' });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', details: error.errors });
      }
      next(error);
    }
  }
);

// ============================================================================
// ENTITLEMENTS LIST (FINANCE ADJUSTMENTS VIEW)
// ============================================================================

/** GET /api/admin/entitlements — Inspect invitation entitlements and shortfall balances for waivers. */
router.get(
  '/entitlements',
  requirePermission('finance.adjustments'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      const where: Prisma.InvitationEntitlementWhereInput = {};
      if (search) {
        where.OR = [
          { invitation: { title: { contains: search, mode: 'insensitive' } } },
          { invitation: { slug: { contains: search, mode: 'insensitive' } } },
          { user: { email: { contains: search, mode: 'insensitive' } } },
        ];
      }

      const entitlements = await prisma.invitationEntitlement.findMany({
        where,
        take: 100,
        orderBy: { grantedAt: 'desc' },
        include: {
          theme: { select: { id: true, name: true, slug: true } },
          user: { select: { id: true, name: true, email: true } },
          invitation: {
            select: {
              id: true,
              title: true,
              slug: true,
              creditAccount: {
                select: {
                  totalCreatedMinor: true,
                  totalRefundedMinor: true,
                  availableCreditMinor: true,
                },
              },
            },
          },
        },
      });
      res.json({ entitlements });
    } catch (error) {
      next(error);
    }
  }
);

// ============================================================================
// CATEGORY EXECUTIVE DRILLDOWN WORKSPACE
// ============================================================================

/** GET /api/admin/categories/:slug — Aggregated KPIs, invitations, templates, and fields for a vertical. */
router.get(
  '/categories/:slug',
  requirePermission('catalog.read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawSlug = String(req.params.slug).trim().toLowerCase();
      const category = await prisma.contentType.findUnique({
        where: { slug: rawSlug },
        include: {
          fields: {
            where: { isActive: true },
            orderBy: [{ orderIndex: 'asc' }, { key: 'asc' }],
          },
          _count: { select: { versions: true } },
        },
      });
      if (!category) {
        return res.status(404).json({ error: 'NOT_FOUND', message: `Category "${rawSlug}" not found` });
      }

      const [invitations, themes, guestCount, rsvpCount, orderAgg] = await Promise.all([
        prisma.invitation.findMany({
          where: { contentTypeId: category.id, deletedAt: null },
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
            owner: { select: { id: true, name: true, email: true } },
            draftTheme: { select: { id: true, name: true, slug: true } },
            _count: { select: { guestParties: true, rsvpResponses: true } },
          },
        }),
        prisma.theme.findMany({
          where: { primaryContentTypeId: category.id, deletedAt: null },
          orderBy: [{ isFeatured: 'desc' }, { updatedAt: 'desc' }],
          include: ADMIN_THEME_INCLUDE,
        }),
        prisma.guestParty.count({
          where: { invitation: { contentTypeId: category.id, deletedAt: null } },
        }),
        prisma.rsvpResponse.count({
          where: { invitation: { contentTypeId: category.id, deletedAt: null } },
        }),
        prisma.order.aggregate({
          where: {
            status: 'PAID',
            invitation: { contentTypeId: category.id, deletedAt: null },
          },
          _sum: { totalPayableMinor: true },
          _count: { id: true },
        }),
      ]);

      const publishedInvitations = invitations.filter(
        (i) => i.status === InvitationStatus.PUBLISHED
      ).length;
      const draftInvitations = invitations.filter((i) => i.status === InvitationStatus.DRAFT).length;
      const takenDownInvitations = invitations.filter(
        (i) => i.status === InvitationStatus.TAKEN_DOWN_BY_ADMIN
      ).length;
      const activeThemes = themes.filter(
        (t) => t.availability === TemplateAvailability.AVAILABLE
      ).length;

      res.json({
        category,
        kpis: {
          totalInvitations: invitations.length,
          publishedInvitations,
          draftInvitations,
          takenDownInvitations,
          totalThemes: themes.length,
          activeThemes,
          totalGuestParties: guestCount,
          totalRsvps: rsvpCount,
          paidOrdersCount: orderAgg._count.id,
          revenueMinor: orderAgg._sum.totalPayableMinor ?? 0,
        },
        invitations: invitations.map((inv) => ({
          id: inv.id,
          title: inv.title,
          slug: inv.slug,
          status: inv.status,
          moderationReason: inv.moderationReason,
          publishedAt: inv.publishedAt,
          createdAt: inv.createdAt,
          updatedAt: inv.updatedAt,
          owner: inv.owner,
          theme: inv.draftTheme,
          guestCount: inv._count.guestParties,
          rsvpCount: inv._count.rsvpResponses,
        })),
        themes: themes.map(formatAdminThemeResponse),
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

