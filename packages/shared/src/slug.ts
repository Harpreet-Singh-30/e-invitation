/** Shared URL slug validation & normalization rules for invitations and templates. */

export const RESERVED_SLUGS = new Set([
  'www',
  'admin',
  'api',
  'app',
  'mail',
  'static',
  'assets',
  'cdn',
  'login',
  'signup',
  'pay',
  'help',
  'support',
  'status',
  'blog',
  'contact',
  'about',
  'demo',
  'test',
  'staging',
  'dev',
  'prod',
  'ftp',
  'smtp',
  'webmail',
  'cpanel',
  'whm',
  'portal',
  'partner',
  'partners',
  'dashboard',
  'console',
  'uploads',
  'healthz',
  'templates',
  'invitations',
  'new',
]);

const SLUG_REGEX = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;
const MIN_LENGTH = 3;
const MAX_LENGTH = 64;

export interface SlugValidationResult {
  valid: boolean;
  error?: string;
}

/** Validate a normalized URL slug against length, character set, and reserved system paths. */
export function validateSlug(slug: string): SlugValidationResult {
  const normalized = slug.toLowerCase().trim();

  if (normalized.length < MIN_LENGTH) {
    return { valid: false, error: `Slug must be at least ${MIN_LENGTH} characters` };
  }

  if (normalized.length > MAX_LENGTH) {
    return { valid: false, error: `Slug must be at most ${MAX_LENGTH} characters` };
  }

  if (!SLUG_REGEX.test(normalized)) {
    return {
      valid: false,
      error: 'Slug can only contain lowercase letters, numbers, and hyphens (not at start or end)',
    };
  }

  if (RESERVED_SLUGS.has(normalized)) {
    return { valid: false, error: 'This slug is reserved and cannot be used' };
  }

  if (normalized.includes('--')) {
    return { valid: false, error: 'Slug cannot contain consecutive hyphens' };
  }

  return { valid: true };
}

/** Convert free-form text into a URL-safe lowercase hyphenated slug. */
export function normalizeSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/--+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_LENGTH)
    .replace(/-+$/, '');
}

/** Suggest a URL slug from couple or event names. */
export function suggestSlug(primary: string, secondary?: string): string {
  const combined = secondary ? `${primary}-${secondary}` : primary;
  return normalizeSlug(combined);
}

