import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { PrismaClient, DiscountType, TemplateAvailability, FieldType, GuestbookStatus } from '@prisma/client';
import {
  DEFAULT_INVITATION_QUOTAS,
  DEFAULT_SUPPORT_WHATSAPP_NUMBER,
  getOccasionSampleData,
  getOccasionThemePresets,
  MASTER_WEDDING_CUSTOM_FIELDS,
  MASTER_WEDDING_EVENTS,
  MASTER_WEDDING_WISHES,
  ROYAL_WEDDING_DEFAULT_PRESETS,
  SUPPORT_WHATSAPP_SETTING_KEY,
} from '@invitehub/shared';
import { CATALOG_TEMPLATES } from './catalogTemplates';

const SEED_NAMESPACE = '6f8a2b14-1c3d-4a9b-90e1-invitehubseed0';

export function deterministicUuid(key: string): string {
  const hash = crypto.createHash('sha256').update(`${SEED_NAMESPACE}:${key}`).digest();
  hash[6] = (hash[6] & 0x0f) | 0x40;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = hash.toString('hex').slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

const CONTENT_TYPES_SEED = [
  { slug: 'wedding', name: 'Wedding', icon: '💍', sortOrder: 1, supportsMultiEvent: true },
  { slug: 'engagement', name: 'Engagement', icon: '💎', sortOrder: 2, supportsMultiEvent: true },
  { slug: 'birthday', name: 'Birthday', icon: '🎂', sortOrder: 3, supportsMultiEvent: true },
  { slug: 'anniversary', name: 'Anniversary', icon: '🥂', sortOrder: 4, supportsMultiEvent: true },
  { slug: 'baby_shower', name: 'Baby Shower', icon: '🍼', sortOrder: 5, supportsMultiEvent: false },
  { slug: 'housewarming', name: 'Housewarming', icon: '🏡', sortOrder: 6, supportsMultiEvent: false },
  { slug: 'party', name: 'Party & Soirée', icon: '🪩', sortOrder: 7, supportsMultiEvent: true },
  { slug: 'religious', name: 'Religious Ceremony', icon: '🪔', sortOrder: 8, supportsMultiEvent: true },
  { slug: 'family_celebration', name: 'Family Celebration', icon: '👨‍👩‍👧‍👦', sortOrder: 9, supportsMultiEvent: true },
  { slug: 'other', name: 'Corporate & Gala', icon: '✨', sortOrder: 10, supportsMultiEvent: true },
] as const;

const SECTIONS_SEED = [
  { key: 'HERO_BANNER', displayName: 'Hero Banner', isRepeatable: false, maxInstancesPerInvite: 1 },
  { key: 'COUPLE_INTRO', displayName: 'Hosts / Honoree Intro', isRepeatable: false, maxInstancesPerInvite: 1 },
  { key: 'LOVE_STORY', displayName: 'Story & Milestones', isRepeatable: false, maxInstancesPerInvite: 1 },
  { key: 'EVENTS_TIMELINE', displayName: 'Events Schedule', isRepeatable: false, maxInstancesPerInvite: 1 },
  { key: 'COUNTDOWN', displayName: 'Countdown Timer', isRepeatable: false, maxInstancesPerInvite: 1 },
  { key: 'RSVP_FORM', displayName: 'RSVP & Guest Form', isRepeatable: false, maxInstancesPerInvite: 1 },
  { key: 'GALLERY', displayName: 'Photo Gallery', isRepeatable: true, maxInstancesPerInvite: 3 },
  { key: 'VIDEO_GALLERY', displayName: 'Wedding Films & Videos', isRepeatable: false, maxInstancesPerInvite: 1 },
  { key: 'VENUE_MAP', displayName: 'Venue & Directions', isRepeatable: true, maxInstancesPerInvite: 2 },
  { key: 'GUEST_INFO', displayName: 'Guest Information Cards', isRepeatable: false, maxInstancesPerInvite: 1 },
  { key: 'HOSPITALITY_CONTACT', displayName: 'Hospitality & Contacts', isRepeatable: false, maxInstancesPerInvite: 1 },
  { key: 'GUESTBOOK_WISHES', displayName: 'Wishes & Blessings Guestbook', isRepeatable: false, maxInstancesPerInvite: 1 },
  { key: 'MUSIC_PLAYER', displayName: 'Ambient Audio Player', isRepeatable: false, maxInstancesPerInvite: 1 },
  { key: 'FAMILY_BLESSINGS', displayName: 'Family & Blessings', isRepeatable: false, maxInstancesPerInvite: 1 },
] as const;

const PERMISSIONS_SEED = [
  { key: 'catalog.read', module: 'catalog', description: 'View templates and pricing configurations' },
  { key: 'catalog.write', module: 'catalog', description: 'Create, edit, and publish templates & archetypes' },
  { key: 'pricing.manage', module: 'pricing', description: 'Modify template pricing, switch fees, and promotions' },
  { key: 'campaigns.manage', module: 'campaigns', description: 'Manage promotional campaigns and coupon codes' },
  { key: 'finance.refunds', module: 'finance', description: 'Initiate and reconcile customer refunds' },
  { key: 'finance.adjustments', module: 'finance', description: 'Grant zero-cash entitlement balance adjustments' },
  { key: 'cms.manage', module: 'cms', description: 'Manage content types, fields, and taxonomies' },
  { key: 'users.manage', module: 'users', description: 'Manage users and staff RBAC role assignments' },
  { key: 'invitations.moderate', module: 'invitations', description: 'Moderate or suspend public invitations' },
  { key: 'audit.read', module: 'audit', description: 'Read immutable audit logs and ledger diagnostics' },
] as const;

const ROLES_SEED: Array<{
  key: string;
  name: string;
  isSystem: boolean;
  isStaffRole: boolean;
  permissions: string[];
}> = [
  {
    key: 'SUPER_ADMIN',
    name: 'Super Administrator',
    isSystem: true,
    isStaffRole: true,
    permissions: PERMISSIONS_SEED.map((p) => p.key),
  },
  {
    key: 'CATALOG_ADMIN',
    name: 'Catalog & Template Admin',
    isSystem: true,
    isStaffRole: true,
    permissions: ['catalog.read', 'catalog.write', 'pricing.manage', 'cms.manage'],
  },
  {
    key: 'FINANCE_OPS',
    name: 'Finance & Refunds Ops',
    isSystem: true,
    isStaffRole: true,
    permissions: ['catalog.read', 'pricing.manage', 'campaigns.manage', 'finance.refunds', 'finance.adjustments', 'audit.read'],
  },
  {
    key: 'SUPPORT_OPS',
    name: 'Customer Support Ops',
    isSystem: true,
    isStaffRole: true,
    permissions: ['catalog.read', 'invitations.moderate', 'audit.read'],
  },
  {
    key: 'CMS_EDITOR',
    name: 'CMS Schema Editor',
    isSystem: true,
    isStaffRole: true,
    permissions: ['catalog.read', 'cms.manage'],
  },
  {
    key: 'HOST',
    name: 'Event Host',
    isSystem: true,
    isStaffRole: false,
    permissions: [],
  },
  {
    key: 'PARTNER',
    name: 'Partner',
    isSystem: true,
    isStaffRole: false,
    permissions: [],
  },
];

const PLATFORM_SETTINGS_SEED: Array<{ key: string; valueJson: unknown; description: string }> = [
  {
    key: 'tax.gst_sac_code',
    valueJson: '997331',
    description: 'Configured GST HSN/SAC code rendered on invoices [REQUIRES INDIAN CA CONFIRMATION]',
  },
  {
    key: 'tax.gst_rate_bps',
    valueJson: 1800,
    description: 'Default India GST rate in basis points (1800 = 18.00%)',
  },
  {
    key: 'tax.default_mode',
    valueJson: 'TAX_INCLUSIVE',
    description: 'Default retail B2C pricing tax mode (TAX_INCLUSIVE | TAX_EXCLUSIVE)',
  },
  {
    key: 'credits.free_lateral_swap_allowance',
    valueJson: 2,
    description: 'Default number of free equal-or-lower template swaps per invitation',
  },
  {
    key: 'credits.post_allowance_switch_fee_minor',
    valueJson: 14900,
    description: 'Switch fee in minor currency units charged after free lateral swap allowance expires',
  },
  {
    key: 'checkout.reservation_ttl_minutes',
    valueJson: 15,
    description: 'Checkout quote, credit reservation, and coupon lock lifetime in minutes',
  },
  {
    key: 'rsvp.public_max_guests_per_party',
    valueJson: 10,
    description: 'Hard ceiling enforced by PostgreSQL trigger on PUBLIC_RSVP GuestParty max_guests',
  },
  {
    key: 'seo.default_index_public_invites',
    valueJson: false,
    description: 'Default search engine indexing posture for /i/:slug pages (noindex by default)',
  },
  {
    key: 'platform.brand_name',
    valueJson: 'InviteHub',
    description: 'Configurable platform brand name used in SEO meta, footer, and ICS exports',
  },
  {
    key: 'quotas.standard',
    valueJson: DEFAULT_INVITATION_QUOTAS,
    description: 'Single standard invitation quota set applied uniformly across all templates',
  },
  {
    key: 'branding.require_paid_removal',
    valueJson: false,
    description: 'When true, hiding platform branding requires a paid branding removal add-on',
  },
  {
    key: 'publishing.validity_days',
    valueJson: 365,
    description: 'Published invitation live duration in days from first publication before expiring',
  },
  {
    key: 'publishing.post_event_live_days',
    valueJson: 90,
    description: 'Minimum days after last event date that a published invitation stays live before expiry',
  },
  {
    key: 'publishing.retention_grace_days',
    valueJson: 90,
    description: 'Post-expiry grace retention window in days before cleanup/archival',
  },
  {
    key: 'media.max_video_bytes',
    valueJson: 52428800,
    description: 'Maximum allowed video upload size in bytes (default 50 MB)',
  },
  {
    key: SUPPORT_WHATSAPP_SETTING_KEY,
    valueJson: DEFAULT_SUPPORT_WHATSAPP_NUMBER,
    description: 'Public WhatsApp support number used across template catalog CTAs and the floating chat button',
  },
  {
    key: 'partner.min_withdrawal_minor',
    valueJson: 10000,
    description: 'Minimum wallet balance required for partner payout withdrawal requests in minor units (10000 = INR 100)',
  },
  {
    key: 'admin.notification_email',
    valueJson: '',
    description: 'Destination email address for automated Admin referral sale and withdrawal payout alerts',
  },
];

export interface SeedSummary {
  platformSettings: number;
  roles: number;
  contentTypes: number;
  archetypes: number;
  themes: number;
  users: number;
  invitations: number;
}

/** Idempotently seed v6.1 InviteHub platform settings, RBAC, CMS schemas, 52 templates, and baseline data. */
export async function seedPlatform(
  prisma: PrismaClient,
  options: { includeDemoUsers?: boolean; adminEmail?: string; adminPassword?: string; demoPassword?: string } = {}
): Promise<SeedSummary> {
  const isProd = process.env.NODE_ENV === 'production';
  const rawAdminPass = options.adminPassword || process.env.SEED_ADMIN_PASSWORD || (isProd ? '' : 'DevAdmin#123456');
  if (!rawAdminPass || rawAdminPass.length < 12) {
    throw new Error('SEED_ADMIN_PASSWORD must be provided (min 12 chars) before seeding.');
  }

  // 1. Admin & Demo Users
  const adminEmail = (options.adminEmail || process.env.SEED_ADMIN_EMAIL || 'admin@wedding-saas.com').toLowerCase();
  const adminHash = await bcrypt.hash(rawAdminPass, 12);
  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      passwordHash: adminHash,
      name: 'Platform Super Admin',
      emailVerifiedAt: new Date(),
    },
  });

  // 2. Platform Settings
  for (const s of PLATFORM_SETTINGS_SEED) {
    await prisma.platformSetting.upsert({
      where: { key: s.key },
      update: {},
      create: {
        key: s.key,
        valueJson: s.valueJson as any,
        description: s.description,
        updatedById: adminUser.id,
      },
    });
  }

  // 3. RBAC Roles & Permissions
  const permByKey = new Map<string, string>();
  for (const p of PERMISSIONS_SEED) {
    const row = await prisma.permission.upsert({
      where: { key: p.key },
      update: { module: p.module, description: p.description },
      create: { key: p.key, module: p.module, description: p.description },
    });
    permByKey.set(row.key, row.id);
  }

  const roleByKey = new Map<string, string>();
  for (const r of ROLES_SEED) {
    const roleRow = await prisma.role.upsert({
      where: { key: r.key },
      update: { name: r.name, isSystem: r.isSystem, isStaffRole: r.isStaffRole },
      create: { key: r.key, name: r.name, isSystem: r.isSystem, isStaffRole: r.isStaffRole },
    });
    roleByKey.set(roleRow.key, roleRow.id);

    const links = r.permissions
      .map((pk) => permByKey.get(pk))
      .filter((pid): pid is string => Boolean(pid))
      .map((permissionId) => ({ roleId: roleRow.id, permissionId }));
    if (links.length > 0) {
      await prisma.rolePermission.createMany({ data: links, skipDuplicates: true });
    }
  }

  const superAdminRoleId = roleByKey.get('SUPER_ADMIN')!;
  const hostRoleId = roleByKey.get('HOST')!;
  await prisma.userRole.createMany({
    data: [{ userId: adminUser.id, roleId: superAdminRoleId, assignedById: adminUser.id }],
    skipDuplicates: true,
  });

  // 4. Section Definitions & Immutable v1 Versions
  for (const sec of SECTIONS_SEED) {
    await prisma.sectionDefinition.upsert({
      where: { key: sec.key },
      update: { displayName: sec.displayName },
      create: {
        key: sec.key,
        displayName: sec.displayName,
        isRepeatable: sec.isRepeatable,
        maxInstancesPerInvite: sec.maxInstancesPerInvite,
        latestConfigVersion: 1,
        configSchemaJson: { schemaVersion: 1, key: sec.key },
      },
    });

    const existingVer = await prisma.sectionDefinitionVersion.findUnique({
      where: { sectionKey_schemaVersion: { sectionKey: sec.key, schemaVersion: 1 } },
    });
    if (!existingVer) {
      await prisma.sectionDefinitionVersion.create({
        data: {
          sectionKey: sec.key,
          schemaVersion: 1,
          configSchemaJson: { schemaVersion: 1, key: sec.key, defaults: { enabled: true } },
          changeSummary: 'Initial v1 section definition',
        },
      });
    }
  }

  // 5. ContentTypes, Fields & Immutable v1 Versions
  const contentTypeBySlug = new Map<string, string>();
  for (const ct of CONTENT_TYPES_SEED) {
    const ctRow = await prisma.contentType.upsert({
      where: { slug: ct.slug },
      update: { name: ct.name, icon: ct.icon, sortOrder: ct.sortOrder },
      create: {
        id: deterministicUuid(`content_type:${ct.slug}`),
        slug: ct.slug,
        name: ct.name,
        icon: ct.icon,
        supportsMultiEvent: ct.supportsMultiEvent,
        defaultSectionLayout: SECTIONS_SEED.map((s) => s.key),
        isSystem: true,
        sortOrder: ct.sortOrder,
      },
    });
    contentTypeBySlug.set(ct.slug, ctRow.id);

    const isPair = ct.slug === 'wedding' || ct.slug === 'engagement' || ct.slug === 'anniversary';
    const fieldsPayload = [
      { key: 'primaryName', label: isPair ? 'Partner 1 / Groom' : 'Host / Honoree Name', fieldType: FieldType.SHORT_TEXT, uiGroup: 'details', isRequired: true, orderIndex: 1 },
      { key: 'secondaryName', label: isPair ? 'Partner 2 / Bride' : 'Co-Host / Subtitle', fieldType: FieldType.SHORT_TEXT, uiGroup: 'details', isRequired: false, orderIndex: 2 },
      { key: 'tagline', label: 'Celebration Tagline', fieldType: FieldType.SHORT_TEXT, uiGroup: 'details', isRequired: false, orderIndex: 3 },
      { key: 'storyContent', label: 'Story & Welcome Note', fieldType: FieldType.RICH_TEXT, uiGroup: 'story', isRequired: false, orderIndex: 4 },
    ];

    const existingVer = await prisma.contentTypeVersion.findUnique({
      where: { contentTypeId_schemaVersion: { contentTypeId: ctRow.id, schemaVersion: 1 } },
    });
    if (!existingVer) {
      await prisma.contentTypeVersion.create({
        data: {
          contentTypeId: ctRow.id,
          schemaVersion: 1,
          fieldsSnapshotJson: fieldsPayload,
          changeSummary: 'Initial v1 content type snapshot',
          createdById: adminUser.id,
        },
      });
    }

    for (const fd of fieldsPayload) {
      await prisma.fieldDefinition.upsert({
        where: { contentTypeId_key: { contentTypeId: ctRow.id, key: fd.key } },
        update: {},
        create: {
          contentTypeId: ctRow.id,
          key: fd.key,
          label: fd.label,
          fieldType: fd.fieldType,
          uiGroup: fd.uiGroup,
          isRequired: fd.isRequired,
          orderIndex: fd.orderIndex,
        },
      });
    }
  }

  // 6. Taxonomies
  const occasionTax = await prisma.taxonomy.upsert({
    where: { slug: 'occasion' },
    update: {},
    create: {
      id: deterministicUuid('taxonomy:occasion'),
      slug: 'occasion',
      name: 'Occasion',
      isHierarchical: true,
    },
  });

  const occTermsBySlug = new Map<string, string>();
  for (const [idx, ct] of CONTENT_TYPES_SEED.entries()) {
    const term = await prisma.taxonomyTerm.upsert({
      where: { taxonomyId_slug: { taxonomyId: occasionTax.id, slug: ct.slug } },
      update: {},
      create: {
        id: deterministicUuid(`term:occasion:${ct.slug}`),
        taxonomyId: occasionTax.id,
        slug: ct.slug,
        name: ct.name,
        sortOrder: idx + 1,
      },
    });
    occTermsBySlug.set(ct.slug, term.id);
  }

  // 7. Template Archetypes (48 unique componentKeys) + Immutable v1 Versions
  const uniqueComponents = Array.from(new Set(CATALOG_TEMPLATES.map((t) => t.componentKey)));
  const componentPrimaryMeta = new Map<string, { category: string; slug: string }>();
  for (const tpl of CATALOG_TEMPLATES) {
    if (!componentPrimaryMeta.has(tpl.componentKey)) {
      componentPrimaryMeta.set(tpl.componentKey, { category: tpl.category, slug: tpl.slug });
    }
  }
  const archetypeByComponent = new Map<string, string>();
  for (const compKey of uniqueComponents) {
    const displayName = compKey.replace(/Template$/, '').replace(/([a-z])([A-Z])/g, '$1 $2');
    const compMeta = componentPrimaryMeta.get(compKey);
    const compPresets =
      compMeta && compMeta.category !== 'wedding'
        ? getOccasionThemePresets(compMeta.category, compMeta.slug)
        : ROYAL_WEDDING_DEFAULT_PRESETS;
    const arch = await prisma.templateArchetype.upsert({
      where: { componentKey: compKey },
      update: {
        displayName,
        tokenSchemaJson: {
          schemaVersion: 2,
          defaultPresetId: compPresets[0].id,
          presets: compPresets,
          colors: {},
          fonts: {},
        },
      },
      create: {
        id: deterministicUuid(`archetype:${compKey}`),
        componentKey: compKey,
        displayName,
        latestSchemaVersion: 1,
        supportedSections: SECTIONS_SEED.map((s) => s.key),
        tokenSchemaJson: {
          schemaVersion: 2,
          defaultPresetId: compPresets[0].id,
          presets: compPresets,
          colors: {},
          fonts: {},
        },
      },
    });
    archetypeByComponent.set(compKey, arch.id);

    const archVer = await prisma.templateArchetypeVersion.findUnique({
      where: { archetypeId_schemaVersion: { archetypeId: arch.id, schemaVersion: 1 } },
    });
    if (!archVer) {
      await prisma.templateArchetypeVersion.create({
        data: {
          archetypeId: arch.id,
          schemaVersion: 1,
          supportedSections: SECTIONS_SEED.map((s) => s.key),
          tokenSchemaJson: {
            schemaVersion: 2,
            defaultPresetId: compPresets[0].id,
            presets: compPresets,
            colors: {},
            fonts: {},
          },
          changeSummary: 'Initial v1 archetype schema',
        },
      });
    }
  }

  // 8. Seed All 52 Themes & Commercial TemplatePricing (INR + USD)
  for (const tpl of CATALOG_TEMPLATES) {
    const archetypeId = archetypeByComponent.get(tpl.componentKey)!;
    const contentTypeId = contentTypeBySlug.get(tpl.category) || contentTypeBySlug.get('other')!;
    const occSample =
      tpl.category !== 'wedding'
        ? (() => {
            const ds = getOccasionSampleData(tpl.category, tpl.slug);
            return { ...ds.customFields, events: ds.events, guestbookWishes: ds.wishes };
          })()
        : undefined;

    const theme = await prisma.theme.upsert({
      where: { slug: tpl.slug },
      update: {
        name: tpl.name,
        description: tpl.description,
        isFeatured: tpl.isFeatured,
        ...(tpl.previewImageUrl ? { previewImageUrl: tpl.previewImageUrl } : {}),
        ...(tpl.availability === 'HIDDEN' ? { availability: TemplateAvailability.HIDDEN } : {}),
        ...(tpl.designTokens ? { designTokensJson: tpl.designTokens as any } : {}),
        ...(tpl.typography ? { typographyJson: tpl.typography as any } : {}),
        ...(occSample ? { sampleContentJson: occSample as any } : {}),
      },
      create: {
        id: tpl.id,
        slug: tpl.slug,
        name: tpl.name,
        description: tpl.description,
        archetypeId,
        archetypeSchemaVersion: 1,
        primaryContentTypeId: contentTypeId,
        previewImageUrl: tpl.previewImageUrl || `/themes/${tpl.slug}-preview.jpg`,
        features: ['animated_gate', 'countdown', 'rsvp_form', 'gallery', 'events_schedule'],
        availability: (tpl.availability as TemplateAvailability) || TemplateAvailability.AVAILABLE,
        isFeatured: tpl.isFeatured,
        ...(tpl.designTokens ? { designTokensJson: tpl.designTokens as any } : {}),
        ...(tpl.typography ? { typographyJson: tpl.typography as any } : {}),
        ...(occSample ? { sampleContentJson: occSample as any } : {}),
      },
    });

    await prisma.templatePricing.upsert({
      where: { themeId_currency: { themeId: theme.id, currency: 'INR' } },
      update: {},
      create: {
        themeId: theme.id,
        currency: 'INR',
        basePriceMinor: tpl.inrPriceMinor,
        promoDiscountType: tpl.promoDiscountType as DiscountType,
        promoDiscountValue: tpl.promoDiscountValue,
        isCouponEligible: true,
        isActive: true,
        updatedById: adminUser.id,
      },
    });

    await prisma.templatePricing.upsert({
      where: { themeId_currency: { themeId: theme.id, currency: 'USD' } },
      update: {},
      create: {
        themeId: theme.id,
        currency: 'USD',
        basePriceMinor: tpl.usdPriceMinor,
        promoDiscountType: DiscountType.NONE,
        promoDiscountValue: 0,
        isCouponEligible: true,
        isActive: true,
        updatedById: adminUser.id,
      },
    });

    const termId = occTermsBySlug.get(tpl.category);
    if (termId) {
      const existingTag = await prisma.entityTerm.findFirst({
        where: { termId, themeId: theme.id },
      });
      if (!existingTag) {
        await prisma.entityTerm.create({ data: { termId, themeId: theme.id } });
      }
    }
  }

  // 9. Optional Non-Production Demo Host & Sample Draft Invitation
  let invitationCount = await prisma.invitation.count();
  const shouldIncludeDemo = options.includeDemoUsers ?? !isProd;
  if (shouldIncludeDemo) {
    const rawDemoPass = options.demoPassword || process.env.SEED_DEMO_PASSWORD || 'DevHost#123456';
    const hostHash = await bcrypt.hash(rawDemoPass, 12);
    const hostUser = await prisma.user.upsert({
      where: { email: 'test@example.com' },
      update: {},
      create: {
        email: 'test@example.com',
        passwordHash: hostHash,
        name: 'Test Host',
        phone: '+91-9876543210',
        emailVerifiedAt: new Date(),
      },
    });
    await prisma.userRole.createMany({
      data: [{ userId: hostUser.id, roleId: hostRoleId, assignedById: adminUser.id }],
      skipDuplicates: true,
    });

    const weddingTypeId = contentTypeBySlug.get('wedding')!;
    const starterTheme = await prisma.theme.findUnique({ where: { slug: 'botanical-romance' } });
    if (starterTheme) {
      const existingInv = await prisma.invitation.findUnique({ where: { slug: 'rahul-weds-ananya-demo' } });
      if (!existingInv) {
        const inv = await prisma.invitation.create({
          data: {
            userId: hostUser.id,
            contentTypeId: weddingTypeId,
            contentSchemaVersion: 1,
            draftThemeId: starterTheme.id,
            title: 'Rahul & Ananya Wedding',
            slug: 'rahul-weds-ananya-demo',
            tagline: 'Join us for three days of joy and celebration',
            maxTotalGuests: 250,
            customFieldsJson: { primaryName: 'Rahul', secondaryName: 'Ananya' },
            creditAccount: {
              create: { currency: 'INR' },
            },
          },
        });
        await prisma.event.create({
          data: {
            invitationId: inv.id,
            name: 'Wedding Ceremony',
            eventDate: new Date('2027-02-15'),
            venueName: 'Taj Lake Palace',
            venueCity: 'Udaipur',
            isMainEvent: true,
            showCountdown: true,
          },
        });
      }

      // Seed Master Wedding Showcase Draft (reflects ALL FIELD_REGISTRY fields for end-to-end demo & testing)
      const masterTheme = await prisma.theme.findUnique({ where: { slug: 'royal-jaipur' } });
      if (masterTheme) {
        const existingMaster = await prisma.invitation.findUnique({
          where: { slug: 'aarav-meera-master-demo' },
        });
        if (!existingMaster) {
          const masterInv = await prisma.invitation.create({
            data: {
              userId: hostUser.id,
              contentTypeId: weddingTypeId,
              contentSchemaVersion: 1,
              draftThemeId: masterTheme.id,
              title: 'Aarav & Meera — Royal Wedding',
              slug: 'aarav-meera-master-demo',
              language: MASTER_WEDDING_CUSTOM_FIELDS.settings.language,
              themePresetKey: MASTER_WEDDING_CUSTOM_FIELDS.settings.theme_color,
              tagline: MASTER_WEDDING_CUSTOM_FIELDS.hero.tagline,
              welcomeMessage: MASTER_WEDDING_CUSTOM_FIELDS.welcome.welcome_message,
              storyContent: MASTER_WEDDING_CUSTOM_FIELDS.story.story_text,
              familyInfo: MASTER_WEDDING_CUSTOM_FIELDS.family.request_line,
              rsvpDeadline: new Date(MASTER_WEDDING_CUSTOM_FIELDS.rsvp.rsvp_deadline),
              maxTotalGuests: 500,
              customFieldsJson: MASTER_WEDDING_CUSTOM_FIELDS as any,
              creditAccount: {
                create: { currency: 'INR' },
              },
            },
          });

          for (const ev of MASTER_WEDDING_EVENTS) {
            await prisma.event.create({
              data: {
                invitationId: masterInv.id,
                name: ev.name,
                subtitle: ev.subtitle,
                quote: ev.quote,
                description: ev.description,
                eventDate: new Date(ev.eventDate),
                startTime: new Date(`${ev.eventDate}T${ev.startTime}:00`),
                endTime: new Date(`${ev.eventDate}T${ev.endTime}:00`),
                timeNote: ev.timeNote,
                timezone: ev.timezone,
                venueName: ev.venueName,
                venueAddress: ev.venueAddress,
                venueCity: ev.venueCity,
                venueAreaPublic: ev.venueAreaPublic,
                hideFullAddressUntilRsvp: ev.hideFullAddressUntilRsvp,
                mapLink: ev.mapLink,
                dressCode: ev.dressCode,
                eventArtwork: ev.eventArtwork,
                rsvpRequiredForEvent: ev.rsvpRequiredForEvent,
                showEvent: ev.showEvent,
                orderIndex: ev.orderIndex,
                isMainEvent: ev.orderIndex === 2,
                showCountdown: ev.orderIndex === 2,
              },
            });
          }

          for (const wish of MASTER_WEDDING_WISHES) {
            await prisma.guestbookWish.create({
              data: {
                invitationId: masterInv.id,
                authorName: wish.name,
                relation: wish.relation,
                message: wish.message,
                status: GuestbookStatus.APPROVED,
              },
            });
          }
        }
      }

      invitationCount = await prisma.invitation.count();
    }
  }

  return {
    platformSettings: PLATFORM_SETTINGS_SEED.length,
    roles: ROLES_SEED.length,
    contentTypes: CONTENT_TYPES_SEED.length,
    archetypes: uniqueComponents.length,
    themes: CATALOG_TEMPLATES.length,
    users: await prisma.user.count(),
    invitations: invitationCount,
  };
}

