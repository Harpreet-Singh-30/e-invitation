import express, { Router, Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import multer from 'multer';
import { nanoid } from 'nanoid';
import { InvitationStatus, OrderStatus, PaymentStatus, Prisma, TemplateAvailability } from '@prisma/client';
import {
  ALLOWED_VIDEO_MIME_TYPES,
  buildInvitationContentSchema,
  createInvitationSchema,
  DEFAULT_MAX_UPLOAD_BYTES,
  DEFAULT_MAX_VIDEO_UPLOAD_BYTES,
  getOccasionSampleData,
  getOccasionThemePresets,
  normalizeOccasionKey,
  normalizeSlug,
  ROYAL_WEDDING_DEFAULT_PRESETS,
  SUPPORTED_INVITATION_LANGUAGES,
  TEMPLATE_TO_VISIBILITY_MAP,
  TEMPLATE_VISIBILITY_MODES,
} from '@invitehub/shared';
import { prisma, withDbRetry } from '../lib/prisma';
import { requireHostAccess } from '../middleware/auth';
import { generatePreviewToken } from '../lib/jwt';
import {
  uploadMedia,
  deleteMedia,
  issueSignedDirectUploadTarget,
  verifyDirectUploadToken,
  getStorageProviderCapabilities,
} from '../lib/storage';
import {
  assertAllowedUploadHeader,
  MediaValidationError,
  validateUploadedMedia,
} from '../lib/mediaValidation';
import {
  enqueueAnimatedGifToMp4Job,
  enqueueVideoProcessJob,
  prepareImageUploadArtifacts,
} from '../lib/mediaProcessor';
import { getPlatformSetting } from '../modules/common/locks';
import { getEnvConfig } from '../config/env';
import { computePricingQuote } from '../modules/pricing/pricingEngine';
import { executeFreeSwitchOrClaim } from '../modules/entitlements/entitlementService';
import {
  computePublishedExpiryDates,
  getBrandingPolicy,
  getPublishingPolicy,
  getQuotas,
  verifyAndPreparePublish,
} from '../modules/entitlements/quotaService';
import { DEFAULT_TX_OPTIONS, lockInvitationForUpdate } from '../modules/common/locks';
import { formatPublicInvitationView, PUBLIC_INVITATION_VIEW_INCLUDE } from '../modules/common/adminFormatters';
import { captureAndSettleOrder, createCheckoutOrder } from '../modules/checkout/checkoutService';
import { createRazorpayOrder, verifyRazorpayPaymentSignature } from '../modules/checkout/razorpayGateway';
import { DomainError } from '../modules/common/errors';
import hostOperationsRouter from './hostOperations';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: DEFAULT_MAX_UPLOAD_BYTES,
  },
  fileFilter: (_req, file, cb) => {
    try {
      assertAllowedUploadHeader(file.mimetype, file.originalname);
      cb(null, true);
    } catch (err: any) {
      cb(err);
    }
  },
});

const router = Router();

function validateRequest<T>(schema: z.ZodSchema<T>, data: unknown): T {
  return schema.parse(data);
}

function generateSlug(title: string): string {
  return normalizeSlug(title) || `invite-${Date.now().toString(36)}`;
}

async function ensureUniqueSlug(baseSlug: string): Promise<string> {
  let slug = baseSlug;
  let counter = 1;
  while (true) {
    const existing = await prisma.invitation.findUnique({ where: { slug }, select: { id: true } });
    if (!existing) return slug;
    slug = `${baseSlug}-${counter}`;
    counter++;
  }
}

function formatInvitationSummary(inv: any) {
  const activeTheme = inv.publishedTheme || inv.draftTheme;
  const custom = (inv.customFieldsJson || {}) as Record<string, any>;
  return {
    id: inv.id,
    title: inv.title,
    slug: inv.slug,
    status: inv.status,
    occasionType: inv.contentType?.slug || 'other',
    themeId: inv.draftThemeId,
    draftThemeId: inv.draftThemeId,
    publishedThemeId: inv.publishedThemeId,
    tagline: inv.tagline ?? null,
    welcomeMessage: inv.welcomeMessage ?? null,
    storyContent: inv.storyContent ?? null,
    familyInfo: inv.familyInfo ?? null,
    groomName: custom.groomName ?? null,
    brideName: custom.brideName ?? null,
    musicUrl: custom.musicUrl ?? null,
    heroImageUrl: custom.heroImageUrl ?? null,
    language: inv.language ?? 'en',
    visibilityMode: inv.visibilityMode ?? 'PUBLIC_LINK',
    allowSearchIndexing: Boolean(inv.allowSearchIndexing),
    themePresetKey: inv.themePresetKey ?? null,
    rsvpDeadline: inv.rsvpDeadline ?? null,
    hasPasscode: Boolean(inv.passcodeHash),
    customFieldsJson: custom,
    isPublished: inv.status === InvitationStatus.PUBLISHED,
    isLive: inv.status === InvitationStatus.PUBLISHED,
    publishedAt: inv.publishedAt ?? null,
    expiresAt: inv.expiresAt ?? null,
    createdAt: inv.createdAt,
    updatedAt: inv.updatedAt,
    theme: activeTheme
      ? {
          id: activeTheme.id,
          name: activeTheme.name,
          slug: activeTheme.slug,
          category: inv.contentType?.slug || 'other',
          templateComponent: activeTheme.archetype?.componentKey,
          previewImageUrl: activeTheme.previewImageUrl,
          archetypeTokenPresetsJson: {
            presets: getOccasionThemePresets(inv.contentType?.slug, activeTheme.slug),
          },
        }
      : undefined,
  };
}

// ============================================================================
// CREATE & LIST HOST INVITATIONS
// ============================================================================

router.post('/', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { title, occasionType, themeId } = validateRequest(createInvitationSchema, req.body);
    const userId = req.user!.userId;

    const contentType =
      (await prisma.contentType.findUnique({ where: { slug: occasionType } })) ||
      (await prisma.contentType.findUnique({ where: { slug: 'other' } }));
    if (!contentType) {
      throw new DomainError(500, 'CONTENT_TYPE_MISSING', 'Catalog content types are not seeded');
    }

    const uuidLike = themeId ? z.string().uuid().safeParse(themeId).success : false;
    let resolvedTheme = themeId
      ? await prisma.theme.findFirst({
          where: {
            OR: [
              ...(uuidLike ? [{ id: themeId }] : []),
              { slug: themeId },
              { archetype: { componentKey: themeId } },
            ],
            deletedAt: null,
          },
          include: { archetype: { select: { componentKey: true } } },
        })
      : null;

    if (!resolvedTheme) {
      resolvedTheme = await prisma.theme.findFirst({
        where: {
          primaryContentTypeId: contentType.id,
          availability: TemplateAvailability.AVAILABLE,
          deletedAt: null,
        },
        include: { archetype: { select: { componentKey: true } } },
        orderBy: { isFeatured: 'desc' },
      });
    }
    if (!resolvedTheme) {
      resolvedTheme = await prisma.theme.findFirst({
        where: { availability: TemplateAvailability.AVAILABLE, deletedAt: null },
        include: { archetype: { select: { componentKey: true } } },
      });
    }
    if (!resolvedTheme) {
      throw new DomainError(400, 'NO_THEME_AVAILABLE', 'No active template theme exists in catalog');
    }

    const uniqueSlug = await ensureUniqueSlug(generateSlug(title));
    const occasionKey = normalizeOccasionKey(contentType.slug);
    const starter = getOccasionSampleData(occasionKey, resolvedTheme.slug);
    const presets = getOccasionThemePresets(occasionKey, resolvedTheme.slug);
    const defaultPresetId = presets[0]?.id || starter.customFields.settings?.theme_color || 'maroon-gold';

    const starterCustom: Record<string, any> = {
      ...starter.customFields,
      ...(starter.customFields.settings?.music_url
        ? { musicUrl: starter.customFields.settings.music_url }
        : {}),
      settings: {
        ...(starter.customFields.settings || {}),
        invitation_title: title,
        url_slug: uniqueSlug,
        theme_color: defaultPresetId,
      },
    };

    const invitation = await prisma.$transaction(async (tx) => {
      const created = await tx.invitation.create({
        data: {
          userId,
          contentTypeId: contentType.id,
          contentSchemaVersion: contentType.latestSchemaVersion,
          draftThemeId: resolvedTheme.id,
          title,
          slug: uniqueSlug,
          status: InvitationStatus.DRAFT,
          language: starterCustom.settings?.language || 'en',
          themePresetKey: defaultPresetId,
          tagline: starterCustom.hero?.tagline || null,
          welcomeMessage: starterCustom.welcome?.welcome_message || null,
          storyContent: starterCustom.story?.story_text || null,
          familyInfo: starterCustom.family?.request_line || null,
          rsvpDeadline: starterCustom.rsvp?.rsvp_deadline ? new Date(starterCustom.rsvp.rsvp_deadline) : null,
          customFieldsJson: starterCustom as any,
          creditAccount: {
            create: { currency: 'INR' },
          },
        },
        include: {
          contentType: { select: { slug: true } },
          draftTheme: { include: { archetype: { select: { componentKey: true, tokenSchemaJson: true } } } },
        },
      });

      for (let idx = 0; idx < starter.events.length; idx++) {
        const ev = starter.events[idx];
        await tx.event.create({
          data: {
            invitationId: created.id,
            name: ev.name,
            subtitle: ev.subtitle ?? null,
            quote: ev.quote ?? null,
            description: ev.description ?? null,
            eventDate: new Date(ev.eventDate),
            startTime: parseEventTime(ev.eventDate, ev.startTime),
            endTime: parseEventTime(ev.eventDate, ev.endTime),
            timeNote: ev.timeNote ?? null,
            timezone: ev.timezone || 'Asia/Kolkata',
            venueName: ev.venueName ?? null,
            venueAddress: ev.venueAddress ?? null,
            venueCity: ev.venueCity ?? null,
            venueAreaPublic: ev.venueAreaPublic ?? null,
            hideFullAddressUntilRsvp: Boolean(ev.hideFullAddressUntilRsvp),
            mapLink: ev.mapLink ?? null,
            dressCode: ev.dressCode ?? null,
            eventArtwork: ev.eventArtwork || 'custom',
            posterImageUrl: ev.posterImageUrl ?? null,
            rsvpRequiredForEvent: ev.rsvpRequiredForEvent !== false,
            showEvent: ev.showEvent !== false,
            orderIndex: ev.orderIndex ?? idx,
            isMainEvent: idx === 0,
            showCountdown: idx === 0,
          },
        });
      }

      return created;
    });

    res.status(201).json({
      success: true,
      message: 'Invitation created successfully',
      invitation: formatInvitationSummary(invitation),
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Invalid input data',
        details: error.errors.map((e) => ({ field: e.path.join('.'), message: e.message })),
      });
    }
    next(error);
  }
});

router.get('/', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const invitations = await withDbRetry(() =>
      prisma.invitation.findMany({
        where: { userId, deletedAt: null },
        orderBy: { updatedAt: 'desc' },
        include: {
          contentType: { select: { slug: true } },
          draftTheme: { include: { archetype: { select: { componentKey: true } } } },
          publishedTheme: { include: { archetype: { select: { componentKey: true } } } },
          _count: { select: { events: true, guestParties: true } },
        },
      })
    );

    res.json({
      success: true,
      invitations: invitations.map((inv) => ({
        ...formatInvitationSummary(inv),
        stats: {
          eventCount: inv._count.events,
          guestCount: inv._count.guestParties,
        },
      })),
      total: invitations.length,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:id', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    if (!z.string().uuid().safeParse(id).success) {
      return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid invitation ID format' });
    }

    const invitation = await prisma.invitation.findFirst({
      where: { id, userId, deletedAt: null },
      include: {
        contentType: { select: { slug: true } },
        draftTheme: { include: { archetype: { select: { componentKey: true } } } },
        publishedTheme: { include: { archetype: { select: { componentKey: true } } } },
        events: { orderBy: { orderIndex: 'asc' } },
        guestbookWishes: {
          where: { status: 'APPROVED' },
          orderBy: { createdAt: 'desc' },
          take: 50,
          select: { id: true, authorName: true, relation: true, message: true, createdAt: true },
        },
        creditAccount: true,
        entitlements: {
          where: { status: { in: ['ACTIVE', 'SUSPENDED_BALANCE_DUE'] } },
          include: { theme: { select: { id: true, slug: true, name: true } } },
        },
        _count: { select: { events: true, guestParties: true, mediaAssets: true } },
      },
    });

    if (!invitation) {
      return res.status(404).json({
        error: 'NOT_FOUND',
        message: 'Invitation not found or you do not have access to it',
      });
    }

    res.json({
      success: true,
      invitation: {
        ...formatInvitationSummary(invitation),
        events: invitation.events,
        guestbookWishes: (invitation.guestbookWishes || []).map((w) => ({
          id: w.id,
          name: w.authorName,
          relation: w.relation,
          message: w.message,
          createdAt: w.createdAt,
          approved: true,
        })),
        creditAccount: invitation.creditAccount,
        entitlements: invitation.entitlements,
        stats: {
          eventCount: invitation._count.events,
          guestCount: invitation._count.guestParties,
          mediaCount: invitation._count.mediaAssets,
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

// ============================================================================
// UPDATE INVITATION (ID-PRESERVING EVENT SYNC & FREE DRAFT THEME SWITCH)
// ============================================================================

function ensureItemIds<T extends Record<string, any>>(items: T[] | undefined): T[] | undefined {
  if (!Array.isArray(items)) return items;
  return items.map((item) => ({
    ...item,
    id: typeof item.id === 'string' && item.id.trim() ? item.id : crypto.randomUUID(),
  }));
}

const eventSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1, 'Event name is required').max(160),
  subtitle: z.string().max(200).optional().nullable(),
  quote: z.string().max(300).optional().nullable(),
  description: z.string().optional().nullable(),
  eventDate: z.string(),
  startTime: z.string().optional().nullable(),
  endTime: z.string().optional().nullable(),
  timeNote: z.string().max(160).optional().nullable(),
  timezone: z.string().max(64).optional().default('Asia/Kolkata'),
  venueName: z.string().optional().nullable(),
  venueAddress: z.string().optional().nullable(),
  venueCity: z.string().max(100).optional().nullable(),
  venueAreaPublic: z.string().max(200).optional().nullable(),
  hideFullAddressUntilRsvp: z.boolean().optional().default(false),
  mapLink: z.string().optional().nullable(),
  dressCode: z.string().optional().nullable(),
  eventArtwork: z.string().max(32).optional().default('wedding'),
  posterImageUrl: z.string().max(1000).optional().nullable(),
  rsvpRequiredForEvent: z.boolean().optional().default(true),
  showEvent: z.boolean().optional().default(true),
  orderIndex: z.number().int().optional(),
});

const updateInvitationSchema = z.object({
  title: z.string().min(3).max(255).optional(),
  groomName: z.string().max(120).optional().nullable(),
  brideName: z.string().max(120).optional().nullable(),
  tagline: z.string().max(255).optional().nullable(),
  welcomeMessage: z.string().optional().nullable(),
  storyContent: z.string().optional().nullable(),
  familyInfo: z.string().optional().nullable(),
  musicUrl: z.string().optional().nullable(),
  heroImageUrl: z.string().optional().nullable(),
  themeId: z.string().uuid().optional(),
  themePresetKey: z.string().max(64).optional(),
  language: z.enum(SUPPORTED_INVITATION_LANGUAGES).optional(),
  visibility: z.enum(TEMPLATE_VISIBILITY_MODES).optional(),
  password: z.string().min(6).max(64).optional().nullable(),
  allowSearchIndexing: z.boolean().optional(),
  rsvpDeadline: z.string().optional().nullable(),
  maxTotalGuests: z.number().int().positive().nullable().optional(),
  customFieldsJson: z.record(z.unknown()).optional(),
  events: z.array(eventSchema).optional(),
});

export function collectReferencedMediaUrls(
  custom: Record<string, any>,
  events: ReadonlyArray<{ posterImageUrl?: string | null }>
): Set<string> {
  const urls = new Set<string>();
  const add = (val: unknown) => {
    if (typeof val === 'string' && val.trim()) {
      urls.add(val.trim());
    }
  };
  add(custom.musicUrl);
  add(custom.heroImageUrl);
  add(custom.settings?.music_url);
  add(custom.settings?.share_image);
  add(custom.hero?.hero_photo);
  for (const m of custom.family?.family_members || []) add(m?.photo);
  for (const ms of custom.story?.milestones || []) add(ms?.photo);
  for (const al of custom.gallery?.albums || []) {
    add(al?.cover_photo);
    for (const ap of al?.photos || []) add(ap?.image || ap?.url);
  }
  for (const ph of custom.gallery?.photos || []) add(ph?.image);
  for (const vd of custom.video?.videos || []) {
    add(vd?.video_file_url);
    add(vd?.thumbnail);
  }
  for (const ev of events || []) add(ev?.posterImageUrl);
  return urls;
}

function collectAssetUrls(asset: { cdnUrl: string; variantsJson?: unknown }): string[] {
  const urls = [asset.cdnUrl];
  const variants = asset.variantsJson as Record<string, any> | null | undefined;
  if (variants && typeof variants === 'object') {
    for (const val of Object.values(variants)) {
      if (val && typeof val === 'object' && typeof val.url === 'string' && val.url.trim()) {
        urls.push(val.url.trim());
      }
    }
  }
  return urls;
}

async function deleteAssetAndVariantFiles(
  asset: { storageKey: string; variantsJson?: unknown },
  folder: string,
  storageDeleter: (filename: string, folder: string) => Promise<unknown> = deleteMedia
): Promise<void> {
  const keys = new Set<string>([asset.storageKey]);
  const variants = asset.variantsJson as Record<string, any> | null | undefined;
  if (variants && typeof variants === 'object') {
    for (const val of Object.values(variants)) {
      if (val && typeof val === 'object' && typeof val.storageKey === 'string' && val.storageKey.trim()) {
        keys.add(val.storageKey.trim());
      }
    }
  }
  for (const key of keys) {
    const filename = key.split('/').pop() || key;
    try {
      await storageDeleter(filename, folder);
    } catch {
      // Best-effort remote/local file cleanup
    }
  }
}

/** Delete orphaned MediaAttachments (and unreferenced MediaAssets + variant/poster files) after invitation save. */
export async function cleanupOrphanedInvitationMedia(
  invitationId: string,
  referencedUrls: Set<string>,
  storageDeleter: (filename: string, folder: string) => Promise<unknown> = deleteMedia
): Promise<number> {
  const attachments = await prisma.mediaAttachment.findMany({
    where: { invitationId },
    include: { mediaAsset: true },
  });
  let removed = 0;
  for (const att of attachments) {
    const assetUrls = collectAssetUrls(att.mediaAsset);
    const stillReferenced = assetUrls.some((u) => referencedUrls.has(u));
    if (!stillReferenced) {
      await prisma.mediaAttachment.delete({ where: { id: att.id } });
      const remaining = await prisma.mediaAttachment.count({
        where: { mediaAssetId: att.mediaAssetId },
      });
      if (remaining === 0) {
        await deleteAssetAndVariantFiles(att.mediaAsset, `invitations/${invitationId}`, storageDeleter);
        await prisma.mediaAsset.delete({ where: { id: att.mediaAssetId } });
      }
      removed++;
    }
  }
  return removed;
}

function parseEventTime(dateStr: string, timeStr?: string | null): Date | null {
  if (!timeStr) return null;
  if (timeStr.includes('T')) {
    const d = new Date(timeStr);
    return isNaN(d.getTime()) ? null : d;
  }
  const datePart = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr;
  const timePart = timeStr.trim().length === 5 ? `${timeStr.trim()}:00` : timeStr.trim();
  const d = new Date(`${datePart}T${timePart}`);
  return isNaN(d.getTime()) ? null : d;
}

router.put('/:id', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    if (!z.string().uuid().safeParse(id).success) {
      return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid invitation ID format' });
    }

    const updates = validateRequest(updateInvitationSchema, req.body);

    const existing = await prisma.invitation.findFirst({
      where: { id, userId, deletedAt: null },
      include: {
        contentType: { select: { slug: true } },
        events: { select: { id: true } },
        draftTheme: { include: { archetype: { select: { tokenSchemaJson: true } } } },
      },
    });

    if (!existing) {
      return res.status(404).json({
        error: 'NOT_FOUND',
        message: 'Invitation not found or you do not have permission to edit it',
      });
    }

    const [quotas, brandingPolicy] = await Promise.all([
      getQuotas(prisma, existing),
      getBrandingPolicy(prisma),
    ]);

    const {
      events: eventsData,
      musicUrl,
      heroImageUrl,
      groomName,
      brideName,
      themeId,
      themePresetKey,
      language,
      visibility,
      password,
      rsvpDeadline,
      customFieldsJson: incomingCustom,
      ...scalarUpdates
    } = updates;

    if (eventsData && eventsData.length > quotas.maxEvents) {
      return res.status(422).json({
        error: 'QUOTA_EXCEEDED',
        message: `Maximum ${quotas.maxEvents} events allowed per invitation.`,
      });
    }

    const existingCustom = (existing.customFieldsJson || {}) as Record<string, any>;
    let validatedIncomingCustom: Record<string, any> = {};
    if (incomingCustom !== undefined) {
      const contentSchema = buildInvitationContentSchema(quotas);
      const parsedContent = contentSchema.parse(incomingCustom) as Record<string, any>;
      // Remove legacy/server-only fields if client sent them
      if (parsedContent.rsvp) {
        delete parsedContent.rsvp.rsvp_events;
        delete parsedContent.rsvp.households;
      }
      if (parsedContent.settings) {
        delete parsedContent.settings.password;
      }
      if (parsedContent.family?.family_members) {
        parsedContent.family.family_members = ensureItemIds(parsedContent.family.family_members);
      }
      if (parsedContent.story?.milestones) {
        parsedContent.story.milestones = ensureItemIds(parsedContent.story.milestones);
      }
      if (parsedContent.gallery?.albums) {
        parsedContent.gallery.albums = ensureItemIds(parsedContent.gallery.albums)?.map((alb: any) =>
          Array.isArray(alb.photos) ? { ...alb, photos: ensureItemIds(alb.photos) } : alb
        );
      }
      if (parsedContent.gallery?.photos) {
        parsedContent.gallery.photos = ensureItemIds(parsedContent.gallery.photos);
      }
      if (parsedContent.video?.videos) {
        parsedContent.video.videos = ensureItemIds(parsedContent.video.videos);
      }
      if (parsedContent.guest_info?.info_blocks) {
        parsedContent.guest_info.info_blocks = ensureItemIds(parsedContent.guest_info.info_blocks);
      }
      if (parsedContent.contact?.contacts) {
        parsedContent.contact.contacts = ensureItemIds(parsedContent.contact.contacts);
      }
      if (brandingPolicy.requirePaidRemoval && parsedContent.footer) {
        parsedContent.footer.show_platform_branding = true;
      }
      validatedIncomingCustom = parsedContent;
    }

    const mergedCustom = {
      ...existingCustom,
      ...validatedIncomingCustom,
      ...(musicUrl !== undefined ? { musicUrl } : {}),
      ...(heroImageUrl !== undefined ? { heroImageUrl } : {}),
      ...(groomName !== undefined ? { groomName } : {}),
      ...(brideName !== undefined ? { brideName } : {}),
    };

    const requestedPreset = themePresetKey || validatedIncomingCustom.settings?.theme_color;
    let resolvedPresetKey: string | undefined;
    if (requestedPreset) {
      const schemaJson = (existing.draftTheme?.archetype?.tokenSchemaJson || {}) as any;
      const schemaPresets = Array.isArray(schemaJson.presets) && schemaJson.presets.length > 0
        ? schemaJson.presets
        : ROYAL_WEDDING_DEFAULT_PRESETS;
      const occasionPresets = getOccasionThemePresets(
        existing.contentType?.slug,
        existing.draftTheme?.slug
      );
      const allowedIds = new Set([
        ...schemaPresets.map((p: any) => p.id),
        ...occasionPresets.map((p: any) => p.id),
      ]);
      if (!allowedIds.has(requestedPreset)) {
        return res.status(422).json({
          error: 'INVALID_THEME_PRESET',
          message: `Theme preset "${requestedPreset}" is not supported by this template.`,
        });
      }
      resolvedPresetKey = requestedPreset;
    }

    const nextVisibilityMode = visibility ? TEMPLATE_TO_VISIBILITY_MAP[visibility] : undefined;
    let nextPasscodeHash: string | undefined | null;
    if (password && password.trim()) {
      nextPasscodeHash = await bcrypt.hash(password.trim(), 12);
    } else if (nextVisibilityMode && nextVisibilityMode !== 'PASSCODE_PROTECTED') {
      nextPasscodeHash = null;
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (eventsData !== undefined) {
        const existingIds = new Set(existing.events.map((e) => e.id));
        const incomingIds = new Set(eventsData.filter((e) => e.id && existingIds.has(e.id)).map((e) => e.id!));
        const toDelete = Array.from(existingIds).filter((eid) => !incomingIds.has(eid));

        if (toDelete.length > 0) {
          await tx.event.deleteMany({ where: { id: { in: toDelete }, invitationId: id } });
        }

        for (let idx = 0; idx < eventsData.length; idx++) {
          const e = eventsData[idx];
          const eventPayload = {
            name: e.name,
            subtitle: e.subtitle ?? null,
            quote: e.quote ?? null,
            description: e.description || null,
            eventDate: new Date(e.eventDate.includes('T') ? e.eventDate.split('T')[0] : e.eventDate),
            startTime: parseEventTime(e.eventDate, e.startTime),
            endTime: parseEventTime(e.eventDate, e.endTime),
            timeNote: e.timeNote ?? null,
            timezone: (e.timezone && String(e.timezone).trim()) || ((mergedCustom as any)?.settings?.timezone && String((mergedCustom as any).settings.timezone).trim()) || 'Asia/Kolkata',
            venueName: e.venueName || null,
            venueAddress: e.venueAddress || null,
            venueCity: e.venueCity ?? null,
            venueAreaPublic: e.venueAreaPublic ?? null,
            hideFullAddressUntilRsvp: Boolean(e.hideFullAddressUntilRsvp),
            mapLink: e.mapLink || null,
            dressCode: e.dressCode || null,
            eventArtwork: e.eventArtwork || 'wedding',
            posterImageUrl: e.posterImageUrl ?? null,
            rsvpRequiredForEvent: e.rsvpRequiredForEvent !== false,
            showEvent: e.showEvent !== false,
            orderIndex: e.orderIndex ?? idx,
            isMainEvent: idx === 0,
          };

          if (e.id && existingIds.has(e.id)) {
            await tx.event.update({ where: { id: e.id }, data: eventPayload });
          } else {
            await tx.event.create({ data: { invitationId: id, ...eventPayload } });
          }
        }
      }

      // H5: When events change on a published invitation, recompute expiresAt = max(publishedAt+validity, lastEventDate+post_event_live_days)
      let nextExpiresAt: Date | undefined;
      let nextRetentionUntil: Date | undefined;
      if (eventsData !== undefined && existing.status === InvitationStatus.PUBLISHED) {
        const policy = await getPublishingPolicy(tx);
        const latestEvents = await tx.event.findMany({
          where: { invitationId: id },
          select: { eventDate: true, showEvent: true },
        });
        const recomputed = computePublishedExpiryDates(
          existing.publishedAt || new Date(),
          latestEvents,
          policy
        );
        nextExpiresAt = recomputed.expiresAt;
        nextRetentionUntil = recomputed.retentionUntil;
      }

      return tx.invitation.update({
        where: { id },
        data: {
          ...scalarUpdates,
          ...(language ? { language } : {}),
          ...(resolvedPresetKey ? { themePresetKey: resolvedPresetKey } : {}),
          ...(nextVisibilityMode ? { visibilityMode: nextVisibilityMode } : {}),
          ...(nextPasscodeHash !== undefined ? { passcodeHash: nextPasscodeHash } : {}),
          ...(rsvpDeadline !== undefined ? { rsvpDeadline: rsvpDeadline ? new Date(rsvpDeadline) : null } : {}),
          ...(nextExpiresAt ? { expiresAt: nextExpiresAt, retentionUntil: nextRetentionUntil } : {}),
          ...(nextVisibilityMode && nextVisibilityMode !== 'PUBLIC_LINK' ? { allowSearchIndexing: false } : {}),
          ...(themeId ? { draftThemeId: themeId } : {}),
          customFieldsJson: mergedCustom,
        },
        include: {
          contentType: { select: { slug: true } },
          draftTheme: { include: { archetype: { select: { componentKey: true } } } },
          publishedTheme: { include: { archetype: { select: { componentKey: true } } } },
          events: { orderBy: { orderIndex: 'asc' } },
          _count: { select: { events: true, guestParties: true, mediaAssets: true } },
        },
      });
    });

    if (incomingCustom !== undefined || eventsData !== undefined || musicUrl !== undefined || heroImageUrl !== undefined) {
      const referenced = collectReferencedMediaUrls(mergedCustom, updated.events);
      await cleanupOrphanedInvitationMedia(id, referenced);
    }

    res.json({
      success: true,
      message: 'Invitation updated successfully',
      invitation: {
        ...formatInvitationSummary(updated),
        events: updated.events,
        stats: {
          eventCount: updated._count.events,
          guestCount: updated._count.guestParties,
          mediaCount: updated._count.mediaAssets,
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

// ============================================================================
// PHASE 2 COMMERCE: QUOTE, FREE SWAP, CHECKOUT, PUBLISH & PAYMENT STATUS
// ============================================================================

const quoteOrCheckoutSchema = z.object({
  themeId: z.string().uuid(),
  currency: z.string().length(3).optional().default('INR'),
  couponCode: z.string().max(48).optional().nullable(),
});

router.post('/:id/quote', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = validateRequest(quoteOrCheckoutSchema, req.body);
    const quote = await computePricingQuote(prisma, {
      userId: req.user!.userId,
      invitationId: req.params.id,
      themeId: body.themeId,
      currency: body.currency,
      couponCode: body.couponCode,
    });
    const env = getEnvConfig();
    const checkoutMode = env.RAZORPAY_KEY_ID
      ? 'razorpay'
      : env.ENABLE_SIMULATED_CHECKOUT
      ? 'simulated'
      : 'disabled';
    res.json({
      success: true,
      quote,
      checkoutMode,
      razorpayTestMode: Boolean(env.RAZORPAY_KEY_ID?.startsWith('rzp_test_')),
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:id/switch-theme', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = validateRequest(quoteOrCheckoutSchema, req.body);
    const result = await executeFreeSwitchOrClaim(prisma, {
      userId: req.user!.userId,
      invitationId: req.params.id,
      themeId: body.themeId,
      currency: body.currency,
      couponCode: body.couponCode,
    });
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
});

router.post('/:id/checkout', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const schema = quoteOrCheckoutSchema.extend({
      idempotencyKey: z.string().min(8).max(100),
    });
    const body = validateRequest(schema, req.body);
    const env = getEnvConfig();
    const checkoutMode = env.RAZORPAY_KEY_ID
      ? 'razorpay'
      : env.ENABLE_SIMULATED_CHECKOUT
      ? 'simulated'
      : 'disabled';

    if (checkoutMode === 'razorpay' && !env.RAZORPAY_KEY_SECRET) {
      throw new DomainError(503, 'GATEWAY_NOT_CONFIGURED', 'Razorpay key secret is not configured');
    }

    const result = await createCheckoutOrder(prisma, {
      userId: req.user!.userId,
      invitationId: req.params.id,
      themeId: body.themeId,
      currency: body.currency,
      couponCode: body.couponCode,
      idempotencyKey: body.idempotencyKey,
    });

    const firstPayment = result.order.payments?.[0];
    if (
      checkoutMode === 'razorpay' &&
      result.order.status !== OrderStatus.PAID &&
      firstPayment &&
      firstPayment.status === PaymentStatus.CREATED &&
      firstPayment.amountMinor > 0 &&
      !firstPayment.gatewayOrderId
    ) {
      const rzpOrder = await createRazorpayOrder({
        keyId: env.RAZORPAY_KEY_ID!,
        keySecret: env.RAZORPAY_KEY_SECRET!,
        amountMinor: firstPayment.amountMinor,
        currency: result.order.currency,
        receipt: result.order.orderNumber,
        notes: {
          orderId: result.order.id,
          orderNumber: result.order.orderNumber,
          paymentId: firstPayment.id,
          invitationId: result.order.invitationId,
        },
      });

      await prisma.payment.update({
        where: { id: firstPayment.id },
        data: {
          gatewayOrderId: rzpOrder.id,
          rawGatewayMetaJson: { razorpayOrder: rzpOrder } as unknown as Prisma.InputJsonValue,
        },
      });
      firstPayment.gatewayOrderId = rzpOrder.id;
    }

    res.status(result.idempotentReplay ? 200 : 201).json({
      success: true,
      ...result,
      checkoutMode,
      razorpayKeyId: env.RAZORPAY_KEY_ID ?? null,
      razorpayTestMode: Boolean(env.RAZORPAY_KEY_ID?.startsWith('rzp_test_')),
      gatewayOrderId: firstPayment?.gatewayOrderId ?? null,
    });
  } catch (error) {
    next(error);
  }
});

const captureCheckoutSchema = z.object({
  paymentId: z.string().uuid(),
  mode: z.enum(['razorpay', 'simulated']).default('razorpay'),
  gatewayOrderId: z.string().max(120).optional().nullable(),
  gatewayPaymentId: z.string().max(120).optional().nullable(),
  gatewaySignature: z.string().max(256).optional().nullable(),
  method: z.string().max(40).optional().nullable(),
});

router.post('/:id/checkout/capture', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = validateRequest(captureCheckoutSchema, req.body);
    const env = getEnvConfig();
    const userId = req.user!.userId;
    const invitationId = req.params.id;

    if (body.mode === 'simulated' && !env.ENABLE_SIMULATED_CHECKOUT) {
      return res.status(403).json({
        error: 'SIMULATED_CHECKOUT_DISABLED',
        message: 'Simulated checkout is disabled in this environment.',
      });
    }

    const payment = await prisma.payment.findFirst({
      where: {
        id: body.paymentId,
        userId,
        order: { invitationId },
      },
      select: { id: true, gatewayOrderId: true },
    });
    if (!payment) {
      return res.status(404).json({
        error: 'PAYMENT_NOT_FOUND',
        message: 'Checkout payment not found for this invitation',
      });
    }

    let signatureVerified = false;
    let gatewayPaymentId = body.gatewayPaymentId || '';

    if (body.mode === 'simulated') {
      signatureVerified = true;
      gatewayPaymentId = gatewayPaymentId || `sim_pay_${crypto.randomUUID()}`;
    } else {
      if (!env.RAZORPAY_KEY_SECRET) {
        throw new DomainError(503, 'GATEWAY_NOT_CONFIGURED', 'Razorpay secret is not configured');
      }
      if (payment.gatewayOrderId && body.gatewayOrderId && body.gatewayOrderId !== payment.gatewayOrderId) {
        throw new DomainError(400, 'ORDER_ID_MISMATCH', 'Razorpay order ID does not match this checkout payment');
      }
      const orderRef = payment.gatewayOrderId || body.gatewayOrderId || '';
      if (!orderRef || !gatewayPaymentId || !body.gatewaySignature) {
        throw new DomainError(400, 'MISSING_GATEWAY_PROOF', 'Razorpay order ID, payment ID, and signature are required');
      }
      signatureVerified = verifyRazorpayPaymentSignature(
        orderRef,
        gatewayPaymentId,
        body.gatewaySignature,
        env.RAZORPAY_KEY_SECRET
      );
    }

    const settlement = await captureAndSettleOrder(prisma, {
      paymentId: payment.id,
      gatewayPaymentId,
      gatewayOrderId: body.gatewayOrderId ?? payment.gatewayOrderId,
      method: body.method ?? null,
      signatureVerified,
      rawGatewayMetaJson: { mode: body.mode, method: body.method ?? null },
    });

    return res.json({ success: true, ...settlement });
  } catch (error) {
    return next(error);
  }
});

router.post('/:id/publish', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    const ownerCheck = await prisma.invitation.findFirst({
      where: { id, userId, deletedAt: null },
      select: { id: true },
    });
    if (!ownerCheck) {
      return res.status(404).json({ error: 'Invitation not found' });
    }

    const updated = await prisma.$transaction(async (tx) => {
      await lockInvitationForUpdate(tx, id);
      const prep = await verifyAndPreparePublish(tx, id);
      const inv = prep.invitation;

      return tx.invitation.update({
        where: { id },
        data: {
          publishedThemeId: inv.draftThemeId,
          status: InvitationStatus.PUBLISHED,
          publishedAt: inv.publishedAt || new Date(),
          expiresAt: prep.expiresAt,
          retentionUntil: prep.retentionUntil,
          publishedRevision: (inv.publishedRevision ?? 0) + 1,
          publishedSnapshotJson: {
            title: inv.title,
            slug: inv.slug,
            themeId: inv.draftThemeId,
            themePresetKey: inv.themePresetKey,
            tagline: inv.tagline,
            welcomeMessage: inv.welcomeMessage,
            storyContent: inv.storyContent,
            familyInfo: inv.familyInfo,
            customFieldsJson: inv.customFieldsJson,
            events: inv.events,
          },
        },
      });
    }, DEFAULT_TX_OPTIONS);

    res.json({
      success: true,
      invitation: {
        id: updated.id,
        slug: updated.slug,
        status: updated.status,
        isPublished: true,
        publishedAt: updated.publishedAt,
        expiresAt: updated.expiresAt,
        retentionUntil: updated.retentionUntil,
        publicUrl: `/i/${updated.slug}`,
      },
    });
  } catch (error) {
    next(error);
  }
});

/** POST /api/host/invitations/:id/unpublish — Pause a live invitation. */
router.post('/:id/unpublish', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ownerCheck = await prisma.invitation.findFirst({
      where: { id: req.params.id, userId: req.user!.userId, deletedAt: null },
      select: { id: true, status: true },
    });
    if (!ownerCheck) {
      return res.status(404).json({ error: 'Invitation not found' });
    }
    const updated = await prisma.invitation.update({
      where: { id: ownerCheck.id },
      data: {
        status:
          ownerCheck.status === InvitationStatus.PUBLISHED
            ? InvitationStatus.PAUSED_BY_HOST
            : ownerCheck.status,
      },
    });
    res.json({ success: true, status: updated.status, isPublished: false });
  } catch (error) {
    next(error);
  }
});

/** GET /api/host/invitations/:id/preview — Owner private watermarked draft preview payload. */
router.get('/:id/preview', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const invitation = await prisma.invitation.findFirst({
      where: {
        id: req.params.id,
        deletedAt: null,
        OR: [{ userId: req.user!.userId }, { collaborators: { some: { userId: req.user!.userId } } }],
      },
      include: PUBLIC_INVITATION_VIEW_INCLUDE,
    });
    if (!invitation) {
      return res.status(404).json({ error: 'Invitation not found' });
    }
    const branding = await getBrandingPolicy(prisma);
    res.json({
      success: true,
      isPreview: true,
      sandboxed: true,
      robots: 'noindex, nofollow',
      invitation: formatPublicInvitationView(invitation, {
        preferDraftTheme: true,
        isPreview: true,
        previewWatermark: 'Preview – not published',
        unlockedAddresses: true,
        brandName: branding.brandName,
      }),
    });
  } catch (error) {
    next(error);
  }
});

/** POST /api/host/invitations/:id/preview-link — Optional signed expiring shareable preview URL for family before payment. */
router.post('/:id/preview-link', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { ttlHours } = z
      .object({ ttlHours: z.number().int().min(1).max(336).default(72) })
      .parse(req.body ?? {});

    const invitation = await prisma.invitation.findFirst({
      where: { id: req.params.id, userId: req.user!.userId, deletedAt: null },
      select: { id: true, slug: true },
    });
    if (!invitation) {
      return res.status(404).json({ error: 'Invitation not found' });
    }
    const token = generatePreviewToken(invitation.id, invitation.slug, req.user!.userId, ttlHours);
    const expiresAt = new Date(Date.now() + ttlHours * 3600_000);
    res.json({
      success: true,
      previewToken: token,
      previewUrl: `/i/${invitation.slug}?previewToken=${encodeURIComponent(token)}`,
      expiresAt,
      watermark: 'Preview – not published',
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:id/payment-status', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    const invitation = await prisma.invitation.findFirst({
      where: { id, userId, deletedAt: null },
      include: {
        creditAccount: true,
        entitlements: { where: { status: { in: ['ACTIVE', 'SUSPENDED_BALANCE_DUE'] } } },
      },
    });

    if (!invitation) {
      return res.status(404).json({ error: 'Invitation not found' });
    }

    const latestAppliedPayment = await prisma.payment.findFirst({
      where: {
        order: { invitationId: id },
        wasAppliedToOrder: true,
        status: { in: [PaymentStatus.CAPTURED, PaymentStatus.PARTIALLY_REFUNDED, PaymentStatus.REFUNDED] },
      },
      orderBy: { capturedAt: 'desc' },
      select: {
        id: true,
        amountMinor: true,
        currency: true,
        method: true,
        gatewayPaymentId: true,
        capturedAt: true,
        status: true,
      },
    });

    res.json({
      success: true,
      isPaid: Boolean(latestAppliedPayment || invitation.entitlements.some((e) => e.status === 'ACTIVE')),
      isPublished: invitation.status === InvitationStatus.PUBLISHED,
      isLive: invitation.status === InvitationStatus.PUBLISHED,
      status: invitation.status,
      publishedAt: invitation.publishedAt,
      publicUrl: `/i/${invitation.slug}`,
      creditAccount: invitation.creditAccount,
      payment: latestAppliedPayment,
    });
  } catch (error) {
    next(error);
  }
});

// Disabled legacy simulated checkout endpoint — always route through /checkout + verified gateway settlement
router.post('/:id/pay', requireHostAccess, (_req: Request, res: Response) => {
  res.status(410).json({
    error: 'LEGACY_CHECKOUT_REMOVED',
    message: 'Simulated client-amount payments are disabled. Use /api/host/invitations/:id/checkout.',
  });
});

// ============================================================================
// MEDIA ASSETS (SHARP RESIZE + EXIF STRIP + ASYNC GIF/VIDEO TRANSCODING)
// ============================================================================

async function getMaxVideoBytesLimit(): Promise<number> {
  const val = await getPlatformSetting<number>(prisma, 'media.max_video_bytes', DEFAULT_MAX_VIDEO_UPLOAD_BYTES);
  return typeof val === 'number' && Number.isInteger(val) && val > 0 ? val : DEFAULT_MAX_VIDEO_UPLOAD_BYTES;
}

async function assertMediaUploadQuota(invitationId: string, kind: 'photo' | 'video'): Promise<void> {
  const quotas = await getQuotas(prisma, { id: invitationId });
  if (kind === 'video') {
    const existingVideos = await prisma.mediaAttachment.count({
      where: {
        invitationId,
        OR: [
          { slot: 'video' },
          { mediaAsset: { mimeType: { startsWith: 'video/' }, deletedAt: null } },
        ],
      },
    });
    if (existingVideos >= quotas.maxVideos) {
      throw new DomainError(422, 'QUOTA_EXCEEDED', `Maximum ${quotas.maxVideos} videos allowed per invitation.`);
    }
    return;
  }

  const existingPhotos = await prisma.mediaAttachment.count({
    where: {
      invitationId,
      slot: { not: 'video' },
      mediaAsset: { mimeType: { startsWith: 'image/' }, deletedAt: null },
    },
  });
  if (existingPhotos >= quotas.maxPhotos) {
    throw new DomainError(422, 'QUOTA_EXCEEDED', `Maximum ${quotas.maxPhotos} photos allowed per invitation.`);
  }
}

router.post('/:id/media', requireHostAccess, upload.single('file'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;

    if (!req.file) {
      return res.status(400).json({ error: 'No media file provided' });
    }

    const validatedMedia = validateUploadedMedia({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype,
      originalFilename: req.file.originalname,
      maxBytes: getEnvConfig().MAX_FILE_SIZE,
    });

    const invitation = await prisma.invitation.findFirst({
      where: { id, userId, deletedAt: null },
      select: { id: true },
    });

    if (!invitation) {
      return res.status(404).json({ error: 'Invitation not found or unauthorized' });
    }

    const isImage = validatedMedia.mimeType.startsWith('image/');
    const slot = String(req.body.type || (validatedMedia.mimeType.startsWith('audio/') ? 'audio' : 'gallery'));

    if (isImage) {
      await assertMediaUploadQuota(id, slot === 'video' ? 'video' : 'photo');
    }

    const checksumSha256 = crypto.createHash('sha256').update(req.file.buffer).digest('hex');
    const folder = `invitations/${id}`;
    const baseStem = nanoid(16);

    if (isImage) {
      const processed = await prepareImageUploadArtifacts({
        buffer: req.file.buffer,
        mimeType: validatedMedia.mimeType,
        baseStem,
        folder,
        invitationId: id,
      });

      if (processed.kind === 'animated_gif') {
        const attachment = await prisma.$transaction(async (tx) => {
          const asset = await tx.mediaAsset.create({
            data: {
              ownerUserId: userId,
              storageKey: processed.poster.storageKey,
              cdnUrl: processed.poster.url,
              originalFilename: req.file!.originalname,
              mimeType: 'image/gif',
              fileSize: req.file!.buffer.length,
              width: processed.width,
              height: processed.height,
              status: 'processing',
              variantsJson: { poster: processed.poster } as any,
              checksumSha256,
            },
          });

          return tx.mediaAttachment.create({
            data: {
              mediaAssetId: asset.id,
              invitationId: id,
              slot: req.body.type ? String(req.body.type) : 'video',
              caption: req.body.caption || null,
              altText: req.body.altText || req.file!.originalname,
            },
            include: { mediaAsset: true },
          });
        });

        void enqueueAnimatedGifToMp4Job({
          assetId: attachment.mediaAsset.id,
          invitationId: id,
          gifBuffer: req.file.buffer,
          baseStem,
          folder,
          poster: processed.poster,
        });

        return res.status(202).json({
          success: true,
          message: 'Animated GIF uploaded; MP4 conversion processing',
          provider: processed.posterProvider,
          asset: {
            id: attachment.id,
            mediaAssetId: attachment.mediaAsset.id,
            url: attachment.mediaAsset.cdnUrl,
            filename: `${baseStem}-poster.jpg`,
            originalFilename: attachment.mediaAsset.originalFilename,
            type: attachment.slot,
            mimeType: attachment.mediaAsset.mimeType,
            size: attachment.mediaAsset.fileSize,
            width: attachment.mediaAsset.width,
            height: attachment.mediaAsset.height,
            status: attachment.mediaAsset.status,
            variants: attachment.mediaAsset.variantsJson,
            statusUrl: `/api/host/invitations/${id}/media/${attachment.mediaAsset.id}/status`,
            uploadedAt: attachment.mediaAsset.createdAt,
          },
        });
      }

      const attachment = await prisma.$transaction(async (tx) => {
        const asset = await tx.mediaAsset.create({
          data: {
            ownerUserId: userId,
            storageKey: `${id}/${processed.primary.filename}`,
            cdnUrl: processed.primary.url,
            originalFilename: req.file!.originalname,
            mimeType: processed.primary.mimeType,
            fileSize: processed.primary.size,
            width: processed.width,
            height: processed.height,
            status: 'ready',
            variantsJson: processed.variants as any,
            checksumSha256,
          },
        });

        return tx.mediaAttachment.create({
          data: {
            mediaAssetId: asset.id,
            invitationId: id,
            slot,
            caption: req.body.caption || null,
            altText: req.body.altText || req.file!.originalname,
          },
          include: { mediaAsset: true },
        });
      });

      return res.status(201).json({
        success: true,
        message: 'Image processed and uploaded successfully',
        provider: processed.primary.provider,
        asset: {
          id: attachment.id,
          mediaAssetId: attachment.mediaAsset.id,
          url: attachment.mediaAsset.cdnUrl,
          filename: processed.primary.filename,
          originalFilename: attachment.mediaAsset.originalFilename,
          type: attachment.slot,
          mimeType: attachment.mediaAsset.mimeType,
          size: attachment.mediaAsset.fileSize,
          width: attachment.mediaAsset.width,
          height: attachment.mediaAsset.height,
          status: attachment.mediaAsset.status,
          variants: attachment.mediaAsset.variantsJson,
          caption: attachment.caption,
          uploadedAt: attachment.mediaAsset.createdAt,
        },
      });
    }

    // Audio upload (unchanged: 10 MB, magic-byte checked)
    const uploadResult = await uploadMedia({
      buffer: req.file.buffer,
      originalFilename: req.file.originalname,
      mimeType: validatedMedia.mimeType,
      folder,
    });

    const attachment = await prisma.$transaction(async (tx) => {
      const asset = await tx.mediaAsset.create({
        data: {
          ownerUserId: userId,
          storageKey: `${id}/${uploadResult.filename}`,
          cdnUrl: uploadResult.url,
          originalFilename: req.file!.originalname,
          mimeType: uploadResult.mimeType,
          fileSize: uploadResult.size,
          status: 'ready',
          checksumSha256,
        },
      });

      return tx.mediaAttachment.create({
        data: {
          mediaAssetId: asset.id,
          invitationId: id,
          slot,
          caption: req.body.caption || null,
          altText: req.body.altText || req.file!.originalname,
        },
        include: { mediaAsset: true },
      });
    });

    res.status(201).json({
      success: true,
      message: 'Media uploaded successfully',
      provider: uploadResult.provider,
      asset: {
        id: attachment.id,
        mediaAssetId: attachment.mediaAsset.id,
        url: attachment.mediaAsset.cdnUrl,
        filename: uploadResult.filename,
        originalFilename: attachment.mediaAsset.originalFilename,
        type: attachment.slot,
        mimeType: attachment.mediaAsset.mimeType,
        size: attachment.mediaAsset.fileSize,
        status: attachment.mediaAsset.status,
        caption: attachment.caption,
        uploadedAt: attachment.mediaAsset.createdAt,
      },
    });
  } catch (error) {
    if (!(error instanceof MediaValidationError) && !(error instanceof DomainError)) {
      console.error('Media upload error:', error);
    }
    next(error);
  }
});

/** Step 1 of direct video upload: request signed upload target, enforcing 50 MB max size & maxVideos quota. */
router.post('/:id/media/signed-upload', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;
    const body = z
      .object({
        filename: z.string().min(1).max(255),
        mimeType: z.string().min(3).max(80),
        fileSize: z.number().int().positive(),
        slot: z.string().max(40).optional(),
        caption: z.string().max(240).optional().nullable(),
      })
      .parse(req.body);

    const invitation = await prisma.invitation.findFirst({
      where: { id, userId, deletedAt: null },
      select: { id: true },
    });
    if (!invitation) {
      return res.status(404).json({ error: 'Invitation not found or unauthorized' });
    }

    assertAllowedUploadHeader(body.mimeType, body.filename, { allowVideo: true });
    const normalizedMime = body.mimeType.toLowerCase().trim();
    const isVideo = (ALLOWED_VIDEO_MIME_TYPES as readonly string[]).includes(normalizedMime);
    const maxBytes = isVideo ? await getMaxVideoBytesLimit() : getEnvConfig().MAX_FILE_SIZE;

    if (body.fileSize > maxBytes) {
      throw new MediaValidationError(413, 'FILE_TOO_LARGE', `File exceeds maximum allowed size of ${maxBytes} bytes`);
    }

    const slot = body.slot || (isVideo ? 'video' : normalizedMime.startsWith('audio/') ? 'audio' : 'gallery');
    if (isVideo) {
      await assertMediaUploadQuota(id, 'video');
    } else if (normalizedMime.startsWith('image/')) {
      await assertMediaUploadQuota(id, 'photo');
    }

    const MIME_TO_EXT: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
      'image/gif': '.gif',
      'audio/mpeg': '.mp3',
      'audio/mp3': '.mp3',
      'audio/wav': '.wav',
      'audio/ogg': '.ogg',
      'video/mp4': '.mp4',
      'video/webm': '.webm',
    };
    const assetId = crypto.randomUUID();
    const ext = MIME_TO_EXT[normalizedMime] || '.bin';
    const target = await issueSignedDirectUploadTarget({
      assetId,
      invitationId: id,
      userId,
      mimeType: normalizedMime as any,
      ext,
      maxBytes,
      folder: `invitations/${id}`,
    });

    if (process.env.VERCEL && target.provider === 'local' && body.fileSize > 4 * 1024 * 1024) {
      throw new MediaValidationError(
        413,
        'STORAGE_REQUIRED_FOR_LARGE_UPLOADS',
        'Files larger than 4 MB on Vercel require Supabase Storage (SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY) configured for direct upload.'
      );
    }

    const attachment = await prisma.$transaction(async (tx) => {
      await tx.mediaAsset.create({
        data: {
          id: assetId,
          ownerUserId: userId,
          storageKey: target.storageKey,
          cdnUrl: target.publicUrl,
          originalFilename: body.filename,
          mimeType: normalizedMime,
          fileSize: body.fileSize,
          status: 'processing',
          variantsJson: {},
          checksumSha256: crypto.createHash('sha256').update(`${assetId}:${body.filename}`).digest('hex'),
        },
      });
      return tx.mediaAttachment.create({
        data: {
          mediaAssetId: assetId,
          invitationId: id,
          slot,
          caption: body.caption || null,
          altText: body.filename,
        },
      });
    });

    return res.status(201).json({
      success: true,
      assetId,
      attachmentId: attachment.id,
      uploadUrl: target.uploadUrl,
      method: target.method,
      headers: target.headers,
      provider: target.provider,
      maxBytes,
      status: 'processing',
      statusUrl: `/api/host/invitations/${id}/media/${assetId}/status`,
      capabilities: getStorageProviderCapabilities(),
    });
  } catch (error) {
    next(error);
  }
});

/** Step 2 (app-signed storage mode): direct binary PUT upload using signed HMAC token, followed by async ffprobe/poster job for video. */
router.put(
  '/:id/media/direct-upload',
  express.raw({
    type: [
      'video/mp4',
      'video/webm',
      'audio/mpeg',
      'audio/mp3',
      'audio/wav',
      'audio/ogg',
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
      'application/octet-stream',
    ],
    limit: '60mb',
  }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = String(req.query.token || '');
      if (!token) {
        return res.status(401).json({ error: 'MISSING_UPLOAD_TOKEN', message: 'Signed upload token is required.' });
      }
      const claims = verifyDirectUploadToken(token);
      if (claims.invitationId !== req.params.id) {
        return res.status(403).json({ error: 'INVALID_UPLOAD_TOKEN', message: 'Token scope mismatch.' });
      }

      const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const asset = await prisma.mediaAsset.findFirst({
        where: { id: claims.assetId, ownerUserId: claims.userId, deletedAt: null },
      });
      if (!asset) {
        return res.status(404).json({ error: 'MEDIA_NOT_FOUND', message: 'Pending media asset not found.' });
      }

      try {
        validateUploadedMedia({
          buffer: buf,
          mimeType: claims.mimeType,
          originalFilename: asset.originalFilename || claims.filename,
          maxBytes: claims.maxBytes,
          allowVideo: true,
        });
      } catch (valErr: any) {
        await prisma.mediaAsset.update({
          where: { id: asset.id },
          data: { status: 'failed', processingError: valErr?.message || 'Invalid video signature or size' },
        });
        throw valErr;
      }

      const stored = await uploadMedia({
        buffer: buf,
        originalFilename: claims.filename,
        fixedFilename: claims.filename,
        mimeType: claims.mimeType,
        folder: `invitations/${claims.invitationId}`,
        allowVideo: true,
        maxBytes: claims.maxBytes,
      });

      const isVideoUpload = claims.mimeType.startsWith('video/');
      const checksumSha256 = crypto.createHash('sha256').update(buf).digest('hex');
      await prisma.mediaAsset.update({
        where: { id: asset.id },
        data: {
          cdnUrl: stored.url,
          fileSize: buf.length,
          checksumSha256,
          status: isVideoUpload ? 'processing' : 'ready',
          processingError: null,
        },
      });

      if (!isVideoUpload) {
        return res.status(200).json({
          success: true,
          assetId: asset.id,
          status: 'ready',
          url: stored.url,
          statusUrl: `/api/host/invitations/${claims.invitationId}/media/${asset.id}/status`,
        });
      }

      const stem = path.basename(claims.filename, path.extname(claims.filename));
      void enqueueVideoProcessJob({
        assetId: asset.id,
        invitationId: claims.invitationId,
        buffer: buf,
        mimeType: claims.mimeType,
        originalFilename: asset.originalFilename || claims.filename,
        baseStem: stem,
        folder: `invitations/${claims.invitationId}`,
        maxBytes: claims.maxBytes,
        storedUrl: stored.url,
        storedStorageKey: `${claims.invitationId}/${claims.filename}`,
      });

      return res.status(202).json({
        success: true,
        assetId: asset.id,
        status: 'processing',
        url: stored.url,
        statusUrl: `/api/host/invitations/${claims.invitationId}/media/${asset.id}/status`,
      });
    } catch (error) {
      next(error);
    }
  }
);

/** Step 3 (direct-to-Supabase mode): finalize pending MediaAsset after browser PUTs binary directly to signed Supabase URL. */
router.post('/:id/media/signed-upload/complete', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;
    const { assetId } = z.object({ assetId: z.string().uuid() }).parse(req.body);

    const attachment = await prisma.mediaAttachment.findFirst({
      where: {
        invitationId: id,
        mediaAssetId: assetId,
        invitation: { userId, deletedAt: null },
      },
      include: { mediaAsset: true },
    });

    if (!attachment) {
      return res.status(404).json({ error: 'Media asset not found' });
    }

    const updated = await prisma.mediaAsset.update({
      where: { id: attachment.mediaAsset.id },
      data: {
        status: 'ready',
        processingError: null,
      },
    });

    return res.json({
      success: true,
      asset: {
        id: attachment.id,
        mediaAssetId: updated.id,
        url: updated.cdnUrl,
        originalFilename: updated.originalFilename,
        type: attachment.slot,
        mimeType: updated.mimeType,
        size: updated.fileSize,
        status: updated.status,
        variants: updated.variantsJson,
        caption: attachment.caption,
        uploadedAt: updated.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
});

/** Polling endpoint for editor to check async GIF/Video transcode & probe status (`processing` | `ready` | `failed`). */
router.get('/:id/media/:assetId/status', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const { id, assetId } = req.params;

    const attachment = await prisma.mediaAttachment.findFirst({
      where: {
        invitationId: id,
        OR: [{ mediaAssetId: assetId }, { id: assetId }],
        invitation: { userId, deletedAt: null },
      },
      include: { mediaAsset: true },
    });

    if (!attachment) {
      return res.status(404).json({ error: 'Media asset not found' });
    }

    const ma = attachment.mediaAsset;
    return res.json({
      success: true,
      asset: {
        id: attachment.id,
        mediaAssetId: ma.id,
        status: ma.status,
        error: ma.processingError,
        url: ma.cdnUrl,
        mimeType: ma.mimeType,
        size: ma.fileSize,
        width: ma.width,
        height: ma.height,
        durationSeconds: ma.durationSeconds,
        variants: ma.variantsJson,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:id/media', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;

    const invitation = await prisma.invitation.findFirst({
      where: { id, userId, deletedAt: null },
      select: { id: true },
    });

    if (!invitation) {
      return res.status(404).json({ error: 'Invitation not found' });
    }

    const attachments = await prisma.mediaAttachment.findMany({
      where: { invitationId: id },
      include: { mediaAsset: true },
      orderBy: [{ orderIndex: 'asc' }],
    });

    res.json({
      success: true,
      count: attachments.length,
      assets: attachments.map((a) => ({
        id: a.id,
        mediaAssetId: a.mediaAssetId,
        slot: a.slot,
        url: a.mediaAsset.cdnUrl,
        status: a.mediaAsset.status,
        variants: a.mediaAsset.variantsJson,
        width: a.mediaAsset.width,
        height: a.mediaAsset.height,
        durationSeconds: a.mediaAsset.durationSeconds,
        originalFilename: a.mediaAsset.originalFilename,
        mimeType: a.mediaAsset.mimeType,
        fileSize: a.mediaAsset.fileSize,
        caption: a.caption,
        altText: a.altText,
      })),
    });
  } catch (error) {
    next(error);
  }
});

router.delete('/:id/media/:mediaId', requireHostAccess, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const { id, mediaId } = req.params;

    const invitation = await prisma.invitation.findFirst({
      where: { id, userId, deletedAt: null },
      select: { id: true },
    });

    if (!invitation) {
      return res.status(404).json({ error: 'Invitation not found' });
    }

    const attachment = await prisma.mediaAttachment.findFirst({
      where: { id: mediaId, invitationId: id },
      include: { mediaAsset: true },
    });

    if (!attachment) {
      return res.status(404).json({ error: 'Media asset not found' });
    }

    await prisma.mediaAttachment.delete({ where: { id: attachment.id } });
    const remainingRefs = await prisma.mediaAttachment.count({
      where: { mediaAssetId: attachment.mediaAssetId },
    });
    if (remainingRefs === 0) {
      await deleteAssetAndVariantFiles(attachment.mediaAsset, `invitations/${id}`);
      await prisma.mediaAsset.delete({ where: { id: attachment.mediaAssetId } });
    }

    res.json({ success: true, message: 'Media asset deleted successfully' });
  } catch (error) {
    next(error);
  }
});

router.use('/', hostOperationsRouter);

export default router;
