import { promoCodeSchema } from '@invitehub/shared';

const REFERRAL_PROMO_KEY = 'tis_referral_promo_code';
const REFERRAL_PROMO_EXPIRY_KEY = 'tis_referral_promo_expires_at';
const REFERRAL_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Normalizes and persists an influencer promo code from a referral URL or user action.
 */
export function saveReferralPromo(rawCode: string): string | null {
  const normalized = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const parsed = promoCodeSchema.safeParse(normalized);
  if (!parsed.success) return null;

  try {
    localStorage.setItem(REFERRAL_PROMO_KEY, parsed.data);
    localStorage.setItem(REFERRAL_PROMO_EXPIRY_KEY, String(Date.now() + REFERRAL_TTL_MS));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
  return parsed.data;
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
 * Clears any cached referral promo code.
 */
export function clearSavedReferralPromo(): void {
  try {
    localStorage.removeItem(REFERRAL_PROMO_KEY);
    localStorage.removeItem(REFERRAL_PROMO_EXPIRY_KEY);
  } catch {
    // Ignore storage errors
  }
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

