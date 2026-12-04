import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { getEnvConfig } from '../config/env';

/**
 * JWT Utility Library
 *
 * Handles token generation, verification, and refresh without hardcoded fallback secrets.
 */

export interface JWTPayload {
  userId: string;
  email: string;
  role: string;
  subscriptionTier?: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

const ISSUER = 'wedding-saas';
const AUDIENCE = 'wedding-saas-api';

function parseExpirySeconds(expiry: string): number {
  const expiryMatch = expiry.match(/^(\d+)([smhd])$/);
  if (!expiryMatch) return 3600;
  const value = parseInt(expiryMatch[1], 10);
  switch (expiryMatch[2]) {
    case 's': return value;
    case 'm': return value * 60;
    case 'h': return value * 3600;
    case 'd': return value * 86400;
    default: return 3600;
  }
}

/** Generate short-lived JWT access token signed with validated `JWT_SECRET`. */
export function generateAccessToken(payload: JWTPayload): string {
  const env = getEnvConfig();
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRY as any,
    issuer: ISSUER,
    audience: AUDIENCE,
  });
}

/** Generate refresh JWT signed with validated `JWT_REFRESH_SECRET`. */
export function generateRefreshToken(payload: JWTPayload): string {
  const env = getEnvConfig();
  return jwt.sign(
    { userId: payload.userId, email: payload.email },
    env.JWT_REFRESH_SECRET,
    {
      expiresIn: env.JWT_REFRESH_EXPIRY as any,
      issuer: ISSUER,
      audience: AUDIENCE,
    }
  );
}

/** Generate both access and refresh tokens with computed expiry in seconds. */
export function generateTokenPair(payload: JWTPayload): TokenPair {
  const env = getEnvConfig();
  return {
    accessToken: generateAccessToken(payload),
    refreshToken: generateRefreshToken(payload),
    expiresIn: parseExpirySeconds(env.JWT_ACCESS_EXPIRY),
  };
}

/** Verify and decode an access token using `JWT_SECRET`. */
export function verifyAccessToken(token: string): JWTPayload {
  const env = getEnvConfig();
  try {
    return jwt.verify(token, env.JWT_SECRET, {
      issuer: ISSUER,
      audience: AUDIENCE,
    }) as JWTPayload;
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new Error('ACCESS_TOKEN_EXPIRED');
    }
    if (error instanceof jwt.JsonWebTokenError) {
      throw new Error('INVALID_ACCESS_TOKEN');
    }
    throw new Error('TOKEN_VERIFICATION_FAILED');
  }
}

/** Verify and decode a refresh token using `JWT_REFRESH_SECRET`. */
export function verifyRefreshToken(token: string): { userId: string; email: string } {
  const env = getEnvConfig();
  try {
    return jwt.verify(token, env.JWT_REFRESH_SECRET, {
      issuer: ISSUER,
      audience: AUDIENCE,
    }) as { userId: string; email: string };
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new Error('REFRESH_TOKEN_EXPIRED');
    }
    if (error instanceof jwt.JsonWebTokenError) {
      throw new Error('INVALID_REFRESH_TOKEN');
    }
    throw new Error('TOKEN_VERIFICATION_FAILED');
  }
}

/** Decode token payload without signature verification (for non-security inspection only). */
export function decodeToken(token: string): any {
  return jwt.decode(token);
}

/** Generate cryptographically random 32-byte hex guest token. */
export function generateGuestToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

/** Hash guest token for storage using SHA-256. */
export function hashGuestToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function getHouseholdCodePepper(): string {
  const env = getEnvConfig();
  if (env.HOUSEHOLD_CODE_PEPPER) {
    return env.HOUSEHOLD_CODE_PEPPER;
  }
  if (env.NODE_ENV === 'production') {
    throw new Error('HOUSEHOLD_CODE_PEPPER is required in production (no JWT fallback allowed)');
  }
  return crypto.createHmac('sha256', env.JWT_SECRET).update('invitehub:household-code-pepper:v1').digest('hex');
}

function deriveAesKey(rawKey: string): Buffer {
  return crypto.createHash('sha256').update(rawKey).digest();
}

function getHouseholdEncryptionKey(which: 'current' | 'prev' = 'current'): Buffer | null {
  const env = getEnvConfig();
  if (which === 'prev') {
    return env.HOUSEHOLD_CODE_ENCRYPTION_KEY_PREV
      ? deriveAesKey(env.HOUSEHOLD_CODE_ENCRYPTION_KEY_PREV)
      : null;
  }
  if (env.HOUSEHOLD_CODE_ENCRYPTION_KEY) {
    return deriveAesKey(env.HOUSEHOLD_CODE_ENCRYPTION_KEY);
  }
  if (env.NODE_ENV === 'production') {
    throw new Error('HOUSEHOLD_CODE_ENCRYPTION_KEY is required in production (no JWT fallback allowed)');
  }
  return deriveAesKey(`${env.JWT_SECRET}:household-aes-gcm:v1`);
}

/** HMAC-SHA256 household code using server-side pepper + invitationId salt for lookup. */
export function hashInvitationScopedCode(
  invitationId: string,
  rawCode: string,
  pepperOverride?: string
): string {
  const normalized = rawCode.trim().toUpperCase();
  const pepper = pepperOverride || getHouseholdCodePepper();
  return crypto
    .createHmac('sha256', pepper)
    .update(`${invitationId}:${normalized}`)
    .digest('hex');
}

/** Return current (and previous during rotation) HMAC hashes so guests are never locked out after key rotation. */
export function getCandidateCodeHashes(
  invitationId: string,
  rawCode: string
): { hashes: string[]; keyVersion: number } {
  const env = getEnvConfig();
  const hashes = [hashInvitationScopedCode(invitationId, rawCode)];
  if (env.HOUSEHOLD_CODE_PEPPER_PREV) {
    const prev = hashInvitationScopedCode(invitationId, rawCode, env.HOUSEHOLD_CODE_PEPPER_PREV);
    if (!hashes.includes(prev)) hashes.push(prev);
  }
  return { hashes, keyVersion: env.HOUSEHOLD_CODE_KEY_VERSION };
}

/** Encrypt plain household invite code with AES-256-GCM tagged with `v<keyVersion>:`. */
export function encryptHouseholdCode(plainCode: string): string {
  const env = getEnvConfig();
  const key = getHouseholdEncryptionKey('current')!;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plainCode.trim().toUpperCase(), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v${env.HOUSEHOLD_CODE_KEY_VERSION}:${iv.toString('hex')}.${tag.toString('hex')}.${ciphertext.toString('hex')}`;
}

/** Decrypt AES-256-GCM household code supporting both current and previous rotated keys. */
export function decryptHouseholdCode(encrypted: string | null | undefined): string | null {
  if (!encrypted) return null;
  const payload = encrypted.includes(':') ? encrypted.split(':')[1] : encrypted;
  const parts = (payload || '').split('.');
  if (parts.length !== 3) return null;

  const candidates = [getHouseholdEncryptionKey('current'), getHouseholdEncryptionKey('prev')].filter(
    (k): k is Buffer => Boolean(k)
  );
  const iv = Buffer.from(parts[0], 'hex');
  const tag = Buffer.from(parts[1], 'hex');
  const ciphertext = Buffer.from(parts[2], 'hex');

  for (const key of candidates) {
    try {
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    } catch {
      // Try next key version if rotated
    }
  }
  return null;
}

export interface FormChallengePayload {
  purpose: 'public_form_challenge';
  invitationId: string;
  issuedAt: number;
}

/** Issue a server-signed anti-spam challenge token encoding form render timestamp. */
export function generateFormChallengeToken(invitationId: string, issuedAtMs: number = Date.now()): string {
  const env = getEnvConfig();
  return jwt.sign(
    {
      purpose: 'public_form_challenge',
      invitationId,
      issuedAt: issuedAtMs,
    } satisfies FormChallengePayload,
    env.JWT_SECRET,
    {
      expiresIn: '4h',
      issuer: ISSUER,
      audience: AUDIENCE,
    }
  );
}

/** Verify signed form challenge token and enforce minimum human fill duration (default 2000ms). */
export function verifyFormChallengeToken(
  token: string | undefined,
  expectedInvitationId: string,
  minElapsedMs = 2000,
  nowMs: number = Date.now()
): { ok: true } | { ok: false; reason: string } {
  if (!token || typeof token !== 'string') {
    return { ok: false, reason: 'Missing form security token' };
  }
  const env = getEnvConfig();
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, {
      issuer: ISSUER,
      audience: AUDIENCE,
    }) as Partial<FormChallengePayload>;

    if (
      payload.purpose !== 'public_form_challenge' ||
      payload.invitationId !== expectedInvitationId ||
      typeof payload.issuedAt !== 'number'
    ) {
      return { ok: false, reason: 'Invalid form security token' };
    }
    const elapsed = nowMs - payload.issuedAt;
    if (elapsed < minElapsedMs) {
      return { ok: false, reason: 'Submitted too quickly' };
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: 'Expired or invalid form security token' };
  }
}

export interface InvitationPreviewTokenPayload {
  purpose: 'invitation_preview';
  invitationId: string;
  slug: string;
  createdByUserId: string;
}

/** Generate a signed, expiring shareable preview token (draft-safe, watermarked). */
export function generatePreviewToken(
  invitationId: string,
  slug: string,
  createdByUserId: string,
  expiresInHours = 72
): string {
  const env = getEnvConfig();
  const ttlHours = Math.min(24 * 14, Math.max(1, Math.floor(expiresInHours)));
  return jwt.sign(
    {
      purpose: 'invitation_preview',
      invitationId,
      slug,
      createdByUserId,
    } satisfies InvitationPreviewTokenPayload,
    env.JWT_SECRET,
    {
      expiresIn: `${ttlHours}h` as any,
      issuer: ISSUER,
      audience: AUDIENCE,
    }
  );
}

/** Verify signed draft preview token. */
export function verifyPreviewToken(token: string): InvitationPreviewTokenPayload {
  const env = getEnvConfig();
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, {
      issuer: ISSUER,
      audience: AUDIENCE,
    }) as Partial<InvitationPreviewTokenPayload>;
    if (
      payload.purpose !== 'invitation_preview' ||
      !payload.invitationId ||
      !payload.slug
    ) {
      throw new Error('INVALID_PREVIEW_TOKEN');
    }
    return payload as InvitationPreviewTokenPayload;
  } catch (err: any) {
    if (err instanceof jwt.TokenExpiredError) {
      throw new Error('PREVIEW_TOKEN_EXPIRED');
    }
    throw new Error('INVALID_PREVIEW_TOKEN');
  }
}

export interface GateSessionPayload {
  purpose: 'invite_gate';
  invitationId: string;
  slug: string;
  visibilityMode: string;
  guestPartyId?: string | null;
}

/** Generate signed HttpOnly gate session token after passcode or household-code verification. */
export function generateGateCookieToken(
  payload: Omit<GateSessionPayload, 'purpose'>,
  expiresIn = '7d'
): string {
  const env = getEnvConfig();
  return jwt.sign(
    {
      purpose: 'invite_gate',
      invitationId: payload.invitationId,
      slug: payload.slug,
      visibilityMode: payload.visibilityMode,
      guestPartyId: payload.guestPartyId ?? null,
    } satisfies GateSessionPayload,
    env.JWT_SECRET,
    {
      expiresIn: expiresIn as any,
      issuer: ISSUER,
      audience: AUDIENCE,
    }
  );
}

/** Verify gate session cookie token cleanly without throwing for anonymous visitors. */
export function verifyGateCookieToken(token: string | undefined): GateSessionPayload | null {
  if (!token) return null;
  const env = getEnvConfig();
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, {
      issuer: ISSUER,
      audience: AUDIENCE,
    }) as Partial<GateSessionPayload>;
    if (payload.purpose !== 'invite_gate' || !payload.invitationId) {
      return null;
    }
    return payload as GateSessionPayload;
  } catch {
    return null;
  }
}

/** Generate signed email verification token. */
export function generateEmailVerificationToken(userId: string, email: string): string {
  const env = getEnvConfig();
  return jwt.sign({ userId, email, purpose: 'email_verification' }, env.JWT_SECRET, {
    expiresIn: env.EMAIL_VERIFICATION_EXPIRY as any,
    issuer: ISSUER,
  });
}

/** Verify email verification token and purpose claim. */
export function verifyEmailVerificationToken(token: string): { userId: string; email: string } {
  const env = getEnvConfig();
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, {
      issuer: ISSUER,
    }) as any;

    if (payload.purpose !== 'email_verification') {
      throw new Error('INVALID_TOKEN_PURPOSE');
    }

    return { userId: payload.userId, email: payload.email };
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new Error('EMAIL_VERIFICATION_TOKEN_EXPIRED');
    }
    throw new Error('INVALID_EMAIL_VERIFICATION_TOKEN');
  }
}

/** Generate signed password reset token. */
export function generatePasswordResetToken(userId: string, email: string): string {
  const env = getEnvConfig();
  return jwt.sign({ userId, email, purpose: 'password_reset' }, env.JWT_SECRET, {
    expiresIn: env.PASSWORD_RESET_EXPIRY as any,
    issuer: ISSUER,
  });
}

/** Verify password reset token and purpose claim. */
export function verifyPasswordResetToken(token: string): { userId: string; email: string } {
  const env = getEnvConfig();
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, {
      issuer: ISSUER,
    }) as any;

    if (payload.purpose !== 'password_reset') {
      throw new Error('INVALID_TOKEN_PURPOSE');
    }

    return { userId: payload.userId, email: payload.email };
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new Error('PASSWORD_RESET_TOKEN_EXPIRED');
    }
    throw new Error('INVALID_PASSWORD_RESET_TOKEN');
  }
}

/** Hash 6-digit signup OTP scoped cleanly to a userId with server-side HMAC key. */
export function hashSignupOtp(userId: string, otp: string): string {
  const env = getEnvConfig();
  return crypto
    .createHmac('sha256', env.JWT_SECRET)
    .update(`signup_otp:${userId}:${otp.trim()}`)
    .digest('hex');
}

/** Timing-safe hex equality helper for OTP and single-use token verification. */
export function verifyTimingSafeHex(expectedHex: string, actualHex: string): boolean {
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const actualBuf = Buffer.from(actualHex, 'hex');
  if (expectedBuf.length === 0 || expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

/** Hash single-use password reset token using SHA-256. */
export function hashPasswordResetToken(rawToken: string): string {
  return crypto.createHash('sha256').update(`pwd_reset:${rawToken.trim()}`).digest('hex');
}

/** Check if token exp claim is in the past without verifying signature. */
export function isTokenExpired(token: string): boolean {
  try {
    const decoded = jwt.decode(token) as any;
    if (!decoded || !decoded.exp) return true;
    return decoded.exp < Math.floor(Date.now() / 1000);
  } catch {
    return true;
  }
}

export default {
  generateAccessToken,
  generateRefreshToken,
  generateTokenPair,
  verifyAccessToken,
  verifyRefreshToken,
  decodeToken,
  generateGuestToken,
  hashGuestToken,
  hashInvitationScopedCode,
  getCandidateCodeHashes,
  encryptHouseholdCode,
  decryptHouseholdCode,
  generateFormChallengeToken,
  verifyFormChallengeToken,
  generatePreviewToken,
  verifyPreviewToken,
  generateGateCookieToken,
  verifyGateCookieToken,
  generateEmailVerificationToken,
  verifyEmailVerificationToken,
  generatePasswordResetToken,
  verifyPasswordResetToken,
  isTokenExpired,
};
