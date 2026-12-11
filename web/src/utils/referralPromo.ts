import { promoCodeSchema } from '@invitehub/shared';

const REFERRAL_PROMO_KEY = 'tis_referral_promo_code';
const REFERRAL_PROMO_EXPIRY_KEY = 'tis_referral_promo_expires_at';
const REFERRAL_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export const REFERRAL_PROMO_EVENT = 'tis:referral-promo-changed';

export interface ReferralPromoChangeDetail {
  action: 'save' | 'clear';
  code: string | null;
}

function normalizePromoCode(rawCode: string): string | null {
  const normalized = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const parsed = promoCodeSchema.safeParse(normalized);
  return parsed.success ? parsed.data : null;
}

function emitReferralPromoChange(detail: ReferralPromoChangeDetail): void {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
  try {
    window.dispatchEvent(new CustomEvent<ReferralPromoChangeDetail>(REFERRAL_PROMO_EVENT, { detail }));
  } catch {
    // Ignore non-browser environments
  }
}

/**
 * Returns true on customer browsing, auth, creation, and checkout routes where `?promo=`
 * should carry forward in the URL until applied in a completed checkout or removed.
 */
export function isPromoCarryRoute(pathname: string): boolean {
  return !(
    pathname.startsWith('/admin') ||
    pathname.startsWith('/partner') ||
    pathname.startsWith('/influencer') ||
    pathname === '/i' ||
    pathname.startsWith('/i/') ||
    pathname === '/invites' ||
    pathname.startsWith('/invites/') ||
    pathname.startsWith('/reset-password')
  );
}

/**
 * Returns an updated search string carrying `?promo=CODE` (or stripping `promo`/`ref` when `promoCode` is null).
 */
export function mergePromoIntoSearch(
  search: string,
  promoCode: string | null
): { changed: boolean; search: string } {
  const params = new URLSearchParams(search);
  if (promoCode) {
    const normalized = normalizePromoCode(promoCode);
    if (!normalized) return { changed: false, search };
    if (params.get('promo') === normalized && !params.has('ref')) {
      return { changed: false, search };
    }
    params.set('promo', normalized);
    params.delete('ref');
    const serialized = params.toString();
    return { changed: true, search: serialized ? `?${serialized}` : '' };
  }

  if (!params.has('promo') && !params.has('ref')) {
    return { changed: false, search };
  }
  params.delete('promo');
  params.delete('ref');
  const serialized = params.toString();
  return { changed: true, search: serialized ? `?${serialized}` : '' };
}

/**
 * Normalizes and persists a partner promo code from a referral URL or user action.
 */
export function saveReferralPromo(rawCode: string): string | null {
  const normalized = normalizePromoCode(rawCode);
  if (!normalized) return null;

  let prev: string | null = null;
  try {
    prev = localStorage.getItem(REFERRAL_PROMO_KEY);
    localStorage.setItem(REFERRAL_PROMO_KEY, normalized);
    localStorage.setItem(REFERRAL_PROMO_EXPIRY_KEY, String(Date.now() + REFERRAL_TTL_MS));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }

  if (prev !== normalized) {
    emitReferralPromoChange({ action: 'save', code: normalized });
  }
  return normalized;
}

/**
 * Reads an unexpired referral promo code saved from URL parameters or session state.
 */
export function getSavedReferralPromo(): string | null {
  try {
    const code = localStorage.getItem(REFERRAL_PROMO_KEY);
    if (!code) return null;
    const expiresRaw = localStorage.getItem(REFERRAL_PROMO_EXPIRY_KEY);
    const expiresAt = expiresRaw ? Number(expiresRaw) : 0;
    if (!expiresAt || Number.isNaN(expiresAt) || Date.now() > expiresAt) {
      clearSavedReferralPromo();
      return null;
    }
    return code;
  } catch {
    return null;
  }
}

/**
 * Clears any cached referral promo code and notifies listeners to strip it from the URL.
 */
export function clearSavedReferralPromo(): void {
  try {
    localStorage.removeItem(REFERRAL_PROMO_KEY);
    localStorage.removeItem(REFERRAL_PROMO_EXPIRY_KEY);
  } catch {
    // Ignore storage errors
  }
  emitReferralPromoChange({ action: 'clear', code: null });
}

/**
 * Extracts `?promo=` or `?ref=` from the current location search string and persists it.
 */
export function captureReferralPromoFromSearch(search: string): string | null {
  if (!search) return null;
  const params = new URLSearchParams(search);
  const candidate = params.get('promo') || params.get('ref') || params.get('code');
  if (!candidate) return null;
  return saveReferralPromo(candidate);
}

