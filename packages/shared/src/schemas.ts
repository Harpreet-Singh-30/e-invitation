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

