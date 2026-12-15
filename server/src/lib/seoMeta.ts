import { InvitationStatus, PrismaClient, TemplateAvailability, VisibilityMode } from '@prisma/client';
import { getBrandingPolicy, isInvitationExpired } from '../modules/entitlements/quotaService';
import { withDbRetry } from './prisma';

export interface SeoMetaPayload {
  title: string;
  description: string;
  url: string;
  imageUrl: string;
  imageType?: string;
  imageWidth?: number;
  imageHeight?: number;
  ogType?: 'website' | 'article';
  robots: string;
  siteName?: string;
}

const brandNameCache = new WeakMap<object, { value: string; expiresAt: number }>();

async function resolveCachedBrandName(prisma: PrismaClient): Promise<string> {
  const now = Date.now();
  const cached = brandNameCache.get(prisma as object);
  if (cached && cached.expiresAt > now) {
    return cached.value;
  }
  let brandName = 'InviteHub';
  try {
    const branding = await withDbRetry(() => getBrandingPolicy(prisma), 1, 150);
    brandName = branding.brandName;
  } catch {
    // Use fallback when DB unavailable in static/unit contexts
  }
  brandNameCache.set(prisma as object, { value: brandName, expiresAt: now + 60_000 });
  return brandName;
}

function inferImageMimeType(url: string): string | undefined {
  const clean = url.split('?')[0].toLowerCase();
  if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'image/jpeg';
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.webp')) return 'image/webp';
  return undefined;
}

function resolveInvitationOgImage(
  rawImage: string | null | undefined,
  mediaAssets: Array<{
    slot?: string | null;
    mediaAsset?: { cdnUrl?: string | null; mimeType?: string | null; variantsJson?: any } | null;
  }> | undefined,
  origin: string
): { imageUrl: string; imageType?: string; imageWidth?: number; imageHeight?: number } {
  const list = Array.isArray(mediaAssets) ? mediaAssets : [];
  const cleanRaw = typeof rawImage === 'string' && rawImage.trim() ? rawImage.trim() : null;

  // Prefer the pre-generated 1200x630 JPEG `og` variant (WhatsApp rejects/skips WebP in many clients)
  const matched = cleanRaw
    ? list.find((ma) => ma?.mediaAsset?.cdnUrl === cleanRaw)
    : list.find((ma) => ma?.mediaAsset?.variantsJson?.og?.url || ma?.mediaAsset?.cdnUrl);

  const variants = matched?.mediaAsset?.variantsJson as Record<string, any> | null | undefined;
  if (variants?.og?.url && typeof variants.og.url === 'string') {
    const resolvedOg = sanitizeMetaImageUrl(variants.og.url, origin);
    return {
      imageUrl: resolvedOg,
      imageType: (typeof variants.og.mimeType === 'string' && variants.og.mimeType) || 'image/jpeg',
      imageWidth: Number(variants.og.width) || 1200,
      imageHeight: Number(variants.og.height) || 630,
    };
  }
  if (variants?.poster?.url && typeof variants.poster.url === 'string') {
    const resolvedPoster = sanitizeMetaImageUrl(variants.poster.url, origin);
    return {
      imageUrl: resolvedPoster,
      imageType: (typeof variants.poster.mimeType === 'string' && variants.poster.mimeType) || 'image/jpeg',
      imageWidth: Number(variants.poster.width) || undefined,
      imageHeight: Number(variants.poster.height) || undefined,
    };
  }

  const imageUrl = sanitizeMetaImageUrl(cleanRaw, origin);
  return {
    imageUrl,
    imageType: inferImageMimeType(imageUrl),
  };
}

function buildDefaultMetaCopy(brandName: string) {
  return {
    title: `${brandName} - Luxury Online Wedding & Celebration Websites`,
    description:
      'Create stunning digital invitations and event websites for weddings, birthdays, anniversaries, and family celebrations with RSVP tracking, live music, and interactive schedules.',
  };
}

/**
 * Escape text strictly before embedding inside HTML attributes or `<title>`.
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Truncate prose cleanly for social preview descriptions.
 */
function summarizeDescription(raw: string | null | undefined, fallback: string): string {
  const clean = (raw || '').replace(/\s+/g, ' ').trim();
  if (!clean) return fallback;
  return clean.length > 160 ? `${clean.slice(0, 157)}...` : clean;
}

/**
 * Normalize and validate image URLs for `og:image` / `twitter:image`.
 * Rejects dangerous schemes (`javascript:`, `data:`, `vbscript:`) and resolves relative paths against `origin`.
 */
export function sanitizeMetaImageUrl(candidate: string | null | undefined, origin: string): string {
  const fallback = `${origin}/assets/social/social-banner.jpg`;
  if (!candidate || typeof candidate !== 'string') return fallback;
  const trimmed = candidate.trim();
  if (!trimmed) return fallback;

  if (trimmed.startsWith('/')) {
    return `${origin}${trimmed}`;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

/**
 * Replace static `<head>` metadata tags in `index.html` with dynamic route-specific OG/WhatsApp/SEO tags.
 */
export function buildHtmlWithMeta(baseHtml: string, meta: SeoMetaPayload): string {
  const safeTitle = escapeHtml(meta.title);
  const safeDesc = escapeHtml(meta.description);
  const safeUrl = escapeHtml(meta.url);
  const safeImg = escapeHtml(meta.imageUrl);
  const safeRobots = escapeHtml(meta.robots);
  const safeOgType = escapeHtml(meta.ogType || 'website');
  const safeSiteName = escapeHtml(meta.siteName || 'InviteHub');

  const stripped = baseHtml
    .replace(/<title>[\s\S]*?<\/title>/gi, '')
    .replace(/<meta\s+name=["'](?:description|robots)["'][^>]*>/gi, '')
    .replace(/<meta\s+(?:property|name)=["'](?:og|twitter):[^"']+["'][^>]*>/gi, '')
    .replace(/<link\s+rel=["']canonical["'][^>]*>/gi, '');

  const extraOgTags = [
    safeImg.startsWith('https://') ? `    <meta property="og:image:secure_url" content="${safeImg}">` : '',
    meta.imageType ? `    <meta property="og:image:type" content="${escapeHtml(meta.imageType)}">` : '',
    meta.imageWidth ? `    <meta property="og:image:width" content="${meta.imageWidth}">` : '',
    meta.imageHeight ? `    <meta property="og:image:height" content="${meta.imageHeight}">` : '',
    `    <meta property="og:image:alt" content="${safeTitle}">`,
  ].filter(Boolean);

  const metaBlock = [
    `    <title>${safeTitle}</title>`,
    `    <meta name="description" content="${safeDesc}">`,
    `    <meta name="robots" content="${safeRobots}">`,
    `    <link rel="canonical" href="${safeUrl}">`,
    `    <meta property="og:type" content="${safeOgType}">`,
    `    <meta property="og:url" content="${safeUrl}">`,
    `    <meta property="og:title" content="${safeTitle}">`,
    `    <meta property="og:description" content="${safeDesc}">`,
    `    <meta property="og:image" content="${safeImg}">`,
    ...extraOgTags,
    `    <meta property="og:site_name" content="${safeSiteName}">`,
    `    <meta property="twitter:card" content="summary_large_image">`,
    `    <meta property="twitter:url" content="${safeUrl}">`,
    `    <meta property="twitter:title" content="${safeTitle}">`,
    `    <meta property="twitter:description" content="${safeDesc}">`,
    `    <meta property="twitter:image" content="${safeImg}">`,
  ].join('\n');

  if (/<meta\s+name=["']viewport["'][^>]*>/i.test(stripped)) {
    return stripped.replace(/(<meta\s+name=["']viewport["'][^>]*>)/i, `$1\n${metaBlock}`);
  }
  if (/<head[^>]*>/i.test(stripped)) {
    return stripped.replace(/(<head[^>]*>)/i, `$1\n${metaBlock}`);
  }
  if (/<\/head>/i.test(stripped)) {
    return stripped.replace(/<\/head>/i, `${metaBlock}\n  </head>`);
  }
  return `${metaBlock}\n${stripped}`;
}

/**
 * Resolve dynamic Open Graph / WhatsApp / robots metadata for any Express SPA path.
 * Never exposes unpublished draft invitation data; defaults published guest pages to `noindex, nofollow`.
 */
export async function resolveRouteSeoMeta(
  prisma: PrismaClient,
  reqPath: string,
  origin: string,
  options?: { isPreview?: boolean; preloadedInvitation?: any }
): Promise<SeoMetaPayload> {
  const cleanPath = reqPath.split('?')[0] || '/';
  const brandName = await resolveCachedBrandName(prisma);
  const defaultCopy = buildDefaultMetaCopy(brandName);

  // 1. Public guest invitations (/i/:slug, /invites/:slug)
  const inviteMatch = cleanPath.match(/^\/(?:i|invites)\/([^/]+)\/?$/i);
  if (inviteMatch && inviteMatch[1] && inviteMatch[1].toLowerCase() !== 'new') {
    const slug = decodeURIComponent(inviteMatch[1]);
    if (options?.isPreview) {
      return {
        title: `Preview Invitation | ${brandName}`,
        description: `Private draft preview hosted on ${brandName}.`,
        url: `${origin}${cleanPath}`,
        imageUrl: sanitizeMetaImageUrl(null, origin),
        ogType: 'website',
        robots: 'noindex, nofollow',
        siteName: brandName,
      };
    }

    try {
      const invitation =
        options?.preloadedInvitation ??
        (await withDbRetry(
          () =>
            prisma.invitation.findUnique({
              where: { slug },
              select: {
                title: true,
                slug: true,
                status: true,
                visibilityMode: true,
                expiresAt: true,
                deletedAt: true,
                tagline: true,
                welcomeMessage: true,
                allowSearchIndexing: true,
                customFieldsJson: true,
                publishedTheme: { select: { previewImageUrl: true } },
                draftTheme: { select: { previewImageUrl: true } },
                mediaAssets: {
                  orderBy: { orderIndex: 'asc' },
                  take: 50,
                  select: {
                    slot: true,
                    mediaAsset: { select: { cdnUrl: true, mimeType: true, variantsJson: true } },
                  },
                },
                contentType: { select: { name: true } },
              },
            }),
          1,
          150
        ));

      const isPublicOpen =
        invitation &&
        !invitation.deletedAt &&
        invitation.status === InvitationStatus.PUBLISHED &&
        !isInvitationExpired({ status: invitation.status, expiresAt: invitation.expiresAt ?? null }) &&
        (!invitation.visibilityMode || invitation.visibilityMode === VisibilityMode.PUBLIC_LINK);

      if (isPublicOpen) {
        const custom = (invitation.customFieldsJson || {}) as Record<string, any>;
        const rawImage =
          (typeof custom.settings?.share_image === 'string' && custom.settings.share_image) ||
          (typeof custom.share_image === 'string' && custom.share_image) ||
          (typeof custom.hero?.hero_photo === 'string' && custom.hero.hero_photo) ||
          (typeof custom.heroImageUrl === 'string' && custom.heroImageUrl) ||
          invitation.mediaAssets?.[0]?.mediaAsset?.cdnUrl ||
          invitation.publishedTheme?.previewImageUrl ||
          invitation.draftTheme?.previewImageUrl;

        const ogImage = resolveInvitationOgImage(rawImage, invitation.mediaAssets, origin);
        const occasionLabel = invitation.contentType?.name || 'Celebration';
        const fallbackDesc = `You are warmly invited to ${invitation.title} (${occasionLabel}). View event details & RSVP online.`;

        return {
          title: `${invitation.title} | ${brandName}`,
          description: summarizeDescription(
            custom.settings?.share_description ||
              custom.share_description ||
              custom.hero?.tagline ||
              invitation.tagline ||
              invitation.welcomeMessage,
            fallbackDesc
          ),
          url: `${origin}/i/${encodeURIComponent(invitation.slug)}`,
          imageUrl: ogImage.imageUrl,
          imageType: ogImage.imageType,
          imageWidth: ogImage.imageWidth,
          imageHeight: ogImage.imageHeight,
          ogType: 'article',
          robots: invitation.allowSearchIndexing ? 'index, follow' : 'noindex, nofollow',
          siteName: brandName,
        };
      }

      if (invitation && !invitation.deletedAt && invitation.status === InvitationStatus.PUBLISHED && invitation.visibilityMode !== VisibilityMode.PUBLIC_LINK) {
        // Gate-protected (password or code_only): withhold private details from crawlers/unfurls
        return {
          title: `Private Celebration Invitation | ${brandName}`,
          description: `This celebration invitation is private. Open the link to verify access.`,
          url: `${origin}/i/${encodeURIComponent(invitation.slug)}`,
          imageUrl: sanitizeMetaImageUrl(null, origin),
          ogType: 'website',
          robots: 'noindex, nofollow',
          siteName: brandName,
        };
      }
    } catch {
      // Fall through to safe default when DB unavailable
    }

    return {
      title: `Celebration Invitation | ${brandName}`,
      description: `Open this celebration invitation on ${brandName}.`,
      url: `${origin}${cleanPath}`,
      imageUrl: sanitizeMetaImageUrl(null, origin),
      ogType: 'website',
      robots: 'noindex, nofollow',
      siteName: brandName,
    };
  }

  // 2. Public template detail / preview page (/templates/:slug[/preview|/use])
  const templateMatch = cleanPath.match(/^\/templates\/([^/]+)(?:\/(?:preview|use))?\/?$/i);
  if (templateMatch && templateMatch[1]) {
    const slug = decodeURIComponent(templateMatch[1]);
    try {
      const theme = await prisma.theme.findFirst({
        where: {
          slug,
          availability: TemplateAvailability.AVAILABLE,
          deletedAt: null,
        },
        select: {
          name: true,
          slug: true,
          description: true,
          previewImageUrl: true,
          primaryContentType: { select: { name: true } },
        },
      });

      if (theme) {
        const categoryName = theme.primaryContentType?.name || 'Celebration';
        return {
          title: `${theme.name} — ${categoryName} Invitation Template | ${brandName}`,
          description: summarizeDescription(
            theme.description,
            `Preview and customize the ${theme.name} digital invitation template on ${brandName}.`
          ),
          url: `${origin}/templates/${encodeURIComponent(theme.slug)}`,
          imageUrl: sanitizeMetaImageUrl(theme.previewImageUrl, origin),
          ogType: 'website',
          robots: 'index, follow',
          siteName: brandName,
        };
      }
    } catch {
      // Fall through
    }

    return {
      title: `Template Preview | ${brandName}`,
      description: defaultCopy.description,
      url: `${origin}${cleanPath}`,
      imageUrl: sanitizeMetaImageUrl(null, origin),
      ogType: 'website',
      robots: 'index, follow',
      siteName: brandName,
    };
  }

  // 3. Template Marketplace index
  if (/^\/templates\/?$/i.test(cleanPath)) {
    return {
      title: `52+ Luxury Digital Invitation Templates | ${brandName}`,
      description:
        'Browse 52+ designer wedding, birthday, anniversary, and cultural celebration invitation templates with instant mobile previews and RSVP tracking.',
      url: `${origin}/templates`,
      imageUrl: sanitizeMetaImageUrl(null, origin),
      ogType: 'website',
      robots: 'index, follow',
      siteName: brandName,
    };
  }

  // 3b. About & Contact public marketing pages
  if (/^\/about\/?$/i.test(cleanPath)) {
    return {
      title: `About Studio | ${brandName} — Crafted Digital Stationery`,
      description:
        'Discover The Invite Studio: bespoke digital invitations pairing watercolor floral artistry, champagne-gold stationery typography, instant WhatsApp sharing, and effortless RSVP management.',
      url: `${origin}/about`,
      imageUrl: sanitizeMetaImageUrl(null, origin),
      ogType: 'website',
      robots: 'index, follow',
      siteName: brandName,
    };
  }

  if (/^\/contact\/?$/i.test(cleanPath)) {
    return {
      title: `Contact Us | ${brandName} — Studio Support & Celebration Help`,
      description:
        'Connect with The Invite Studio team for custom wedding suites, birthday or corporate event invitations, live customization help, or instant WhatsApp support.',
      url: `${origin}/contact`,
      imageUrl: sanitizeMetaImageUrl(null, origin),
      ogType: 'website',
      robots: 'index, follow',
      siteName: brandName,
    };
  }

  // 4. Private host / partner / admin / auth pages -> noindex
  if (/^\/(?:login|signup|dashboard|invitations|admin|partner)(?:\/|$)/i.test(cleanPath)) {
    return {
      title: defaultCopy.title,
      description: defaultCopy.description,
      url: `${origin}${cleanPath}`,
      imageUrl: sanitizeMetaImageUrl(null, origin),
      ogType: 'website',
      robots: 'noindex, nofollow',
      siteName: brandName,
    };
  }

  // 5. Homepage and remaining public marketing routes
  return {
    title: defaultCopy.title,
    description: defaultCopy.description,
    url: `${origin}${cleanPath}`,
    imageUrl: sanitizeMetaImageUrl(null, origin),
    ogType: 'website',
    robots: cleanPath === '/' ? 'index, follow' : 'noindex, nofollow',
    siteName: brandName,
  };
}

/**
 * Generate `/robots.txt` allowing public catalog routes while blocking private dashboards/admin/API paths.
 */
export function buildRobotsTxt(origin: string): string {
  return [
    'User-agent: *',
    'Allow: /',
    'Allow: /templates',
    'Allow: /about',
    'Allow: /contact',
    'Disallow: /api/',
    'Disallow: /admin/',
    'Disallow: /partner/',
    'Disallow: /dashboard',
    'Disallow: /invitations/',
    'Disallow: /login',
    'Disallow: /signup',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');
}

/**
 * Generate `/sitemap.xml` dynamically for public templates and search-opted-in published invitations.
 */
export async function buildSitemapXml(prisma: PrismaClient, origin: string): Promise<string> {
  const urls: Array<{ loc: string; priority: string; changefreq: string }> = [
    { loc: `${origin}/`, priority: '1.0', changefreq: 'weekly' },
    { loc: `${origin}/templates`, priority: '0.9', changefreq: 'daily' },
    { loc: `${origin}/about`, priority: '0.8', changefreq: 'monthly' },
    { loc: `${origin}/contact`, priority: '0.8', changefreq: 'monthly' },
  ];

  try {
    const [themes, publicInvitations] = await withDbRetry(
      () =>
        Promise.all([
          prisma.theme.findMany({
            where: { availability: TemplateAvailability.AVAILABLE, deletedAt: null },
            select: { slug: true },
            orderBy: [{ isFeatured: 'desc' }, { slug: 'asc' }],
          }),
          prisma.invitation.findMany({
            where: {
              status: InvitationStatus.PUBLISHED,
              allowSearchIndexing: true,
              deletedAt: null,
            },
            select: { slug: true },
            take: 1000,
          }),
        ]),
      1,
      150
    );

    for (const theme of themes) {
      urls.push({
        loc: `${origin}/templates/${encodeURIComponent(theme.slug)}`,
        priority: '0.8',
        changefreq: 'weekly',
      });
    }
    for (const inv of publicInvitations) {
      urls.push({
        loc: `${origin}/i/${encodeURIComponent(inv.slug)}`,
        priority: '0.5',
        changefreq: 'monthly',
      });
    }
  } catch {
    // Gracefully degrade to static URLs if DB unavailable
  }

  const entries = urls
    .map(
      (u) =>
        `  <url>\n    <loc>${escapeHtml(u.loc)}</loc>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
    )
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entries,
    '</urlset>',
  ].join('\n');
}

