import { z } from 'zod';

/** Shared password strength rules aligned between signup/reset UI and backend validation. */
export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password too long')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

export const signupSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
  password: passwordSchema,
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120, 'Name too long'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export const verifyEmailSchema = z.object({
  token: z.string().min(1, 'Verification token is required'),
});

export const verifyOtpSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
});

export const resendOtpSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
});

export const googleAuthSchema = z.object({
  credential: z.string().trim().min(20, 'Google sign-in credential is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  password: passwordSchema,
});

export const OCCASION_TYPES = [
  'wedding',
  'engagement',
  'birthday',
  'anniversary',
  'baby_shower',
  'housewarming',
  'party',
  'religious',
  'family_celebration',
  'corporate',
  'other',
] as const;

export const createInvitationSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(255, 'Title too long'),
  occasionType: z
    .string()
    .trim()
    .transform((val) => val.toLowerCase())
    .pipe(
      z.enum(OCCASION_TYPES, {
        errorMap: () => ({ message: 'Invalid occasion type' }),
      })
    ),
  themeId: z.string().trim().optional(),
});

export const mediaUploadMetaSchema = z.object({
  type: z.enum(['photo', 'audio', 'cover']).optional(),
  caption: z.string().max(500).optional(),
  altText: z.string().max(300).optional(),
});

/** Validates standard Indian UPI VPA handles (e.g. `ansh20@okicici`, `name.paytm@ybl`). */
export const UPI_ID_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/;

export function isValidUpiId(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== 'string') return false;
  return UPI_ID_REGEX.test(raw.trim());
}

export const upiIdSchema = z
  .string()
  .trim()
  .transform((v) => v.toLowerCase())
  .refine((v) => UPI_ID_REGEX.test(v), 'Enter a valid UPI ID (e.g. name@okicici or mobile@ybl)');

export const promoCodeSchema = z
  .string()
  .trim()
  .min(3, 'Promo code must be at least 3 characters')
  .max(48, 'Promo code must be 48 characters or fewer')
  .transform((v) => v.toUpperCase())
  .refine(
    (v) => /^[A-Z0-9][A-Z0-9_-]*$/.test(v),
    'Promo code can only contain letters, numbers, hyphens, and underscores'
  );

/** Generate a default promo code suggestion from a partner's first name and discount % (e.g. Ansh -> ANSH20). */
export function suggestPartnerPromoCode(name: string, discountPercent = 20): string {
  const firstToken = String(name || 'STUDIO')
    .trim()
    .split(/\s+/)[0]
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 12);
  const base = firstToken || 'INVITE';
  const pct = Math.max(1, Math.min(90, Math.round(discountPercent)));
  return `${base}${pct}`;
}

