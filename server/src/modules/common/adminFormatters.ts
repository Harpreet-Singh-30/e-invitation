import { InvitationStatus, Prisma, TemplateAvailability } from '@prisma/client';
import { getOccasionThemePresets } from '@invitehub/shared';

export const ADMIN_THEME_INCLUDE = {
  archetype: true,
  primaryContentType: true,
  pricing: true,
  _count: { select: { draftInvitations: true, publishedInvitations: true } },
} satisfies Prisma.ThemeInclude;

export type AdminThemePayload = Prisma.ThemeGetPayload<{
  include: typeof ADMIN_THEME_INCLUDE;
}>;

/** Format a v6.1 Theme with primary category, archetype key, pricing, and usage counts for Admin UIs. */
export function formatAdminThemeResponse(theme: AdminThemePayload) {
  const inrPricing = theme.pricing.find((p) => p.currency === 'INR' && p.isActive) ?? theme.pricing[0];
  const usdPricing = theme.pricing.find((p) => p.currency === 'USD' && p.isActive);
  const priceAmount = inrPricing?.basePriceMinor ?? 0;

  return {
    id: theme.id,
    slug: theme.slug,
    name: theme.name,
    description: theme.description,
    category: theme.primaryContentType?.slug || 'other',
    categoryName: theme.primaryContentType?.name || 'Other',
    templateComponent: theme.archetype.componentKey,
    archetypeKey: theme.archetype.componentKey,
    archetypeSchemaVersion: theme.archetypeSchemaVersion,
    availability: theme.availability,
    isActive: theme.availability === TemplateAvailability.AVAILABLE && !theme.deletedAt,
    isFeatured: theme.isFeatured,
    previewImageUrl: theme.previewImageUrl,
    ogPreviewImageUrl: theme.ogPreviewImageUrl,
    defaultColors: theme.designTokensJson,
    designTokens: theme.designTokensJson,
    defaultFonts: theme.typographyJson,
    typography: theme.typographyJson,
    sampleData: theme.sampleContentJson,
    sampleContent: theme.sampleContentJson,
    features: theme.features,
    priceTier: 'paid',
    priceAmount,
    priceAmountInr: priceAmount,
    priceAmountUsd: usdPricing?.basePriceMinor ?? null,
    currency: inrPricing?.currency || 'INR',
    pricing: theme.pricing,
    version: theme.version,
    deletedAt: theme.deletedAt,
    createdAt: theme.createdAt,
    updatedAt: theme.updatedAt,
    _count: {
      invitations: theme._count.draftInvitations + theme._count.publishedInvitations,
      draftInvitations: theme._count.draftInvitations,
      publishedInvitations: theme._count.publishedInvitations,
    },
  };
}

export const PUBLIC_INVITATION_VIEW_INCLUDE = {
  contentType: { select: { slug: true, name: true } },
  events: { orderBy: { orderIndex: 'asc' } },
  mediaAssets: {
    orderBy: { orderIndex: 'asc' },
    include: { mediaAsset: true },
  },
  draftTheme: { include: { archetype: { select: { componentKey: true, tokenSchemaJson: true } } } },
  publishedTheme: { include: { archetype: { select: { componentKey: true, tokenSchemaJson: true } } } },
  owner: { select: { name: true } },
  guestbookWishes: {
    where: { status: 'APPROVED' },
    orderBy: { createdAt: 'desc' },
    take: 100,
    select: {
      id: true,
      authorName: true,
      relation: true,
      message: true,
      createdAt: true,
    },
  },
} satisfies Prisma.InvitationInclude;

export type PublicInvitationViewPayload = Prisma.InvitationGetPayload<{
  include: typeof PUBLIC_INVITATION_VIEW_INCLUDE;
}>;

/**
 * Serialize an Invitation cleanly for public live views, unlocked guests, and preview mode.
 * Never leaks passcodeHash, household codes/emails/phones, notification targets, hidden events,
 * unapproved wishes, or locked venue addresses.
 */
export function formatPublicInvitationView(
  invitation: PublicInvitationViewPayload,
  options: {
    preferDraftTheme?: boolean;
    isPreview?: boolean;
    previewWatermark?: string | null;
    unlockedAddresses?: boolean;
    brandName?: string;
  } = {}
) {
  const activeTheme = options.preferDraftTheme
    ? invitation.draftTheme || invitation.publishedTheme!
    : invitation.publishedTheme || invitation.draftTheme;
  const isLive = invitation.status === InvitationStatus.PUBLISHED;
  const isPublished =
    invitation.status === InvitationStatus.PUBLISHED ||
    invitation.status === InvitationStatus.PAUSED_BY_HOST;
  const rawCustom = (invitation.customFieldsJson || {}) as Record<string, any>;

  // Strip sensitive owner/legacy keys from public customFieldsJson
  const sanitizedCustom = { ...rawCustom };
  if (sanitizedCustom.rsvp && typeof sanitizedCustom.rsvp === 'object') {
    const {
      households: _h,
      notify_email: _ne,
      notify_whatsapp: _nw,
      rsvp_events: _re,
      ...safeRsvp
    } = sanitizedCustom.rsvp;
    sanitizedCustom.rsvp = safeRsvp;
  }
  if (sanitizedCustom.settings && typeof sanitizedCustom.settings === 'object') {
    const { password: _pw, ...safeSettings } = sanitizedCustom.settings;
    sanitizedCustom.settings = safeSettings;
  }

  const defaultTimezone =
    typeof rawCustom.settings?.timezone === 'string' && rawCustom.settings.timezone.trim()
      ? rawCustom.settings.timezone.trim()
      : 'Asia/Kolkata';

  const allEvents = invitation.events || [];
  const visibleEvents = allEvents
    .filter((ev) => ev.showEvent !== false)
    .map((ev) => {
      const addressLocked = ev.hideFullAddressUntilRsvp && !options.unlockedAddresses && !options.isPreview;
      return {
        ...ev,
        timezone: ev.timezone && String(ev.timezone).trim() ? ev.timezone : defaultTimezone,
        venueAddress: addressLocked ? null : ev.venueAddress,
        mapLink: addressLocked ? null : ev.mapLink,
        addressLocked,
      };
    });

  const derivedRsvpEventIds = visibleEvents
    .filter((ev) => ev.rsvpRequiredForEvent !== false)
    .map((ev) => ev.id);

  return {
    id: invitation.id,
    title: invitation.title,
    slug: invitation.slug,
    status: invitation.status,
    visibilityMode: invitation.visibilityMode,
    eventType: invitation.contentType.slug,
    occasionType: invitation.contentType.slug,
    tagline: invitation.tagline,
    welcomeMessage: invitation.welcomeMessage,
    storyContent: invitation.storyContent,
    familyInfo: invitation.familyInfo,
    groomName: rawCustom.groomName ?? null,
    brideName: rawCustom.brideName ?? null,
    musicUrl: rawCustom.musicUrl ?? rawCustom.settings?.music_url ?? null,
    heroImageUrl: rawCustom.heroImageUrl ?? rawCustom.hero?.hero_photo ?? null,
    customFieldsJson: sanitizedCustom,
    language: invitation.language,
    timezone: defaultTimezone,
    themePresetKey:
      invitation.themePresetKey ||
      rawCustom.settings?.theme_color ||
      getOccasionThemePresets(invitation.contentType.slug, activeTheme.slug)[0]?.id ||
      'maroon-gold',
    allowLanguageToggle: invitation.allowLanguageToggle,
    allowGuestRsvpEdit: invitation.allowGuestRsvpEdit,
    allowSearchIndexing: options.isPreview ? false : invitation.allowSearchIndexing,
    rsvpDeadline: invitation.rsvpDeadline ?? null,
    isPublished,
    isLive,
    isPreview: Boolean(options.isPreview),
    previewWatermark: options.isPreview ? (options.previewWatermark || 'Preview – not published') : null,
    publishedAt: invitation.publishedAt,
    expiresAt: invitation.expiresAt ?? null,
    derivedRsvpEventIds,
    events: visibleEvents,
    guestbookWishes: (invitation.guestbookWishes || []).map((w) => ({
      id: w.id,
      name: w.authorName,
      relation: w.relation,
      message: w.message,
      createdAt: w.createdAt,
      approved: true,
    })),
    mediaAssets: invitation.mediaAssets.map((ma) => ({
      id: ma.id,
      mediaAssetId: ma.mediaAssetId,
      slot: ma.slot,
      url: ma.mediaAsset.cdnUrl,
      variants: ma.mediaAsset.variantsJson,
      status: ma.mediaAsset.status,
      durationSeconds: ma.mediaAsset.durationSeconds,
      width: ma.mediaAsset.width,
      height: ma.mediaAsset.height,
      caption: ma.caption,
      altText: ma.altText,
      mimeType: ma.mediaAsset.mimeType,
    })),
    theme: {
      id: activeTheme.id,
      name: activeTheme.name,
      slug: activeTheme.slug,
      category: invitation.contentType.slug,
      templateComponent: activeTheme.archetype.componentKey,
      defaultColors: activeTheme.designTokensJson,
      tokenSchema: (() => {
        const rawSchema = (activeTheme.archetype.tokenSchemaJson as Record<string, any>) || {};
        if (invitation.contentType.slug === 'wedding') return rawSchema;
        return {
          ...rawSchema,
          presets: getOccasionThemePresets(invitation.contentType.slug, activeTheme.slug),
        };
      })(),
      defaultFonts: activeTheme.typographyJson,
    },
    platformBrandName: options.brandName || 'InviteHub',
    host: { name: invitation.owner.name },
  };
}

