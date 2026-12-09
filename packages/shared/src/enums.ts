/** Canonical domain enums and security allowlists shared across InviteHub API and frontend. */

export const SUPPORTED_CURRENCIES = ['INR', 'USD'] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export const ORDER_TYPES = [
  'INITIAL_PURCHASE',
  'TEMPLATE_UPGRADE',
  'LATERAL_SWITCH_FEE',
  'BALANCE_SETTLEMENT',
] as const;
export type OrderType = (typeof ORDER_TYPES)[number];

export const TAX_MODES = ['TAX_INCLUSIVE', 'TAX_EXCLUSIVE'] as const;
export type TaxMode = (typeof TAX_MODES)[number];

export const PAYMENT_STATUSES = [
  'CREATED',
  'AUTHORIZED',
  'CAPTURED',
  'FAILED',
  'PARTIALLY_REFUNDED',
  'REFUNDED',
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const REFUND_SCOPES = [
  'PARTIAL_RETURN',
  'FULL_PAYMENT_REFUND',
  'PRICE_ADJUSTMENT_REFUND',
  'LATE_CAPTURE_AUTO_REFUND',
] as const;
export type RefundScope = (typeof REFUND_SCOPES)[number];

export const CREDIT_TX_TYPES = [
  'PAYMENT_CREDIT_ADDED',
  'UPGRADE_CREDIT_RESERVED',
  'UPGRADE_CREDIT_RELEASED',
  'UPGRADE_CREDIT_CONSUMED',
  'CONSOLIDATED_ROLLOVER_IN',
  'LATERAL_SWAP_RECORDED',
  'REFUND_DEBIT',
  'FEE_NON_CREDITABLE',
  'ADMIN_ADJUSTMENT',
] as const;
export type CreditTxType = (typeof CREDIT_TX_TYPES)[number];

export const ENTITLEMENT_STATUSES = [
  'ACTIVE',
  'SUSPENDED_BALANCE_DUE',
  'REVOKED_REFUNDED',
  'EXPIRED',
] as const;
export type EntitlementStatus = (typeof ENTITLEMENT_STATUSES)[number];

export const ENTITLEMENT_SOURCE_TYPES = [
  'FREE_CLAIM',
  'PAID_ORDER',
  'UPGRADE_ORDER',
  'LATERAL_SWAP',
  'POST_ALLOWANCE_FEE_SWITCH',
  'BALANCE_SETTLEMENT',
  'ADMIN_COMP',
] as const;
export type EntitlementSourceType = (typeof ENTITLEMENT_SOURCE_TYPES)[number];

export const VISIBILITY_MODES = ['PUBLIC_LINK', 'GUEST_TOKEN_ONLY', 'PASSCODE_PROTECTED'] as const;
export type VisibilityMode = (typeof VISIBILITY_MODES)[number];

export const TEMPLATE_VISIBILITY_MODES = ['public', 'code_only', 'password'] as const;
export type TemplateVisibilityMode = (typeof TEMPLATE_VISIBILITY_MODES)[number];

export const VISIBILITY_TO_TEMPLATE_MAP: Record<VisibilityMode, TemplateVisibilityMode> = {
  PUBLIC_LINK: 'public',
  GUEST_TOKEN_ONLY: 'code_only',
  PASSCODE_PROTECTED: 'password',
};

export const TEMPLATE_TO_VISIBILITY_MAP: Record<TemplateVisibilityMode, VisibilityMode> = {
  public: 'PUBLIC_LINK',
  code_only: 'GUEST_TOKEN_ONLY',
  password: 'PASSCODE_PROTECTED',
};

export const SUPPORTED_INVITATION_LANGUAGES = ['en', 'hi', 'pa'] as const;
export type SupportedInvitationLanguage = (typeof SUPPORTED_INVITATION_LANGUAGES)[number];

export const INVITATION_EVENT_ARTWORKS = [
  'haldi',
  'mehendi',
  'sangeet',
  'wedding',
  'reception',
  'custom',
  'celebration',
  'cake',
  'toast',
  'pooja',
  'dinner',
  'party',
] as const;
export type InvitationEventArtwork = (typeof INVITATION_EVENT_ARTWORKS)[number];

export const GUESTBOOK_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export type GuestbookStatus = (typeof GUESTBOOK_STATUSES)[number];

export const GUEST_PARTY_SOURCES = ['HOST_MANUAL', 'HOST_IMPORT', 'PUBLIC_RSVP'] as const;
export type GuestPartySource = (typeof GUEST_PARTY_SOURCES)[number];

/** Role slugs authorized to access admin routes (supports legacy `'admin'` plus future RBAC roles). */
export const ADMIN_ROLE_SLUGS = [
  'admin',
  'SUPER_ADMIN',
  'CATALOG_ADMIN',
  'FINANCE_OPS',
  'SUPPORT_OPS',
  'CMS_EDITOR',
] as const;

/** Determine whether a user role slug grants administrative dashboard access. */
export function isAdminRole(role: string | null | undefined): boolean {
  if (!role) return false;
  return (ADMIN_ROLE_SLUGS as readonly string[]).includes(role);
}

/** Dedicated role key for social media influencer / referral partners (isolated from Admin and Host routes). */
export const INFLUENCER_ROLE_KEY = 'INFLUENCER';

export function isInfluencerRole(role: string | null | undefined): boolean {
  if (!role) return false;
  return role.trim().toUpperCase() === INFLUENCER_ROLE_KEY;
}

export function isHostRole(role: string | null | undefined): boolean {
  return !isAdminRole(role) && !isInfluencerRole(role);
}

export const INFLUENCER_STATUSES = ['ACTIVE', 'PAUSED', 'SUSPENDED'] as const;
export type InfluencerStatus = (typeof INFLUENCER_STATUSES)[number];

export const COMMISSION_STATUSES = ['PENDING', 'CREDITED', 'REVERSED'] as const;
export type CommissionStatus = (typeof COMMISSION_STATUSES)[number];

export const WITHDRAWAL_STATUSES = ['PENDING', 'APPROVED', 'PAID', 'REJECTED'] as const;
export type WithdrawalStatus = (typeof WITHDRAWAL_STATUSES)[number];

export const WALLET_LEDGER_TYPES = [
  'COMMISSION_CREDIT',
  'COMMISSION_REVERSAL',
  'WITHDRAWAL_RESERVE',
  'WITHDRAWAL_RELEASE_REJECTED',
  'WITHDRAWAL_PAID_DEBIT',
  'ADMIN_ADJUSTMENT',
] as const;
export type WalletLedgerType = (typeof WALLET_LEDGER_TYPES)[number];

export const DEFAULT_INFLUENCER_DISCOUNT_BPS = 2000;
export const DEFAULT_INFLUENCER_COMMISSION_BPS = 4000;
export const DEFAULT_MIN_WITHDRAWAL_MINOR = 10000;

/** Strict upload MIME allowlist. SVG (`image/svg+xml`) and active markup formats are banned. */
export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
] as const;

export const ALLOWED_AUDIO_MIME_TYPES = [
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
] as const;

export const ALLOWED_VIDEO_MIME_TYPES = [
  'video/mp4',
  'video/webm',
] as const;

export const ALLOWED_MEDIA_MIME_TYPES = [
  ...ALLOWED_IMAGE_MIME_TYPES,
  ...ALLOWED_AUDIO_MIME_TYPES,
] as const;

export const ALLOWED_ALL_UPLOAD_MIME_TYPES = [
  ...ALLOWED_IMAGE_MIME_TYPES,
  ...ALLOWED_AUDIO_MIME_TYPES,
  ...ALLOWED_VIDEO_MIME_TYPES,
] as const;

export type AllowedMediaMimeType = (typeof ALLOWED_MEDIA_MIME_TYPES)[number];
export type AllowedVideoMimeType = (typeof ALLOWED_VIDEO_MIME_TYPES)[number];

/** Markup/script extensions banned regardless of claimed Content-Type. */
export const FORBIDDEN_UPLOAD_EXTENSIONS = [
  '.svg',
  '.svgz',
  '.html',
  '.htm',
  '.xhtml',
  '.xml',
  '.js',
  '.mjs',
  '.cjs',
  '.php',
] as const;

export const DEFAULT_MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const DEFAULT_MAX_VIDEO_UPLOAD_BYTES = 50 * 1024 * 1024;

