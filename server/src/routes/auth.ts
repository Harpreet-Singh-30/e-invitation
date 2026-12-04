import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import { z } from 'zod';
import {
  signupSchema,
  loginSchema,
  refreshSchema,
  verifyEmailSchema,
  verifyOtpSchema,
  resendOtpSchema,
  googleAuthSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from '@invitehub/shared';
import { Prisma } from '@prisma/client';
import { prisma, withDbRetry } from '../lib/prisma';
import { getEnvConfig } from '../config/env';
import { isOriginAllowed } from '../config/cors';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  verifyEmailVerificationToken,
  hashSignupOtp,
  verifyTimingSafeHex,
  hashPasswordResetToken,
} from '../lib/jwt';
import {
  isEmailDeliveryConfigured,
  sendSignupOtpEmail,
  sendPasswordResetEmail,
} from '../lib/mailer';

const router = Router();

const SIGNUP_OTP_PREFIX = 'SIGNUP_OTP:';
const SIGNUP_OTP_TTL_MINUTES = 10;
const SIGNUP_OTP_RESEND_COOLDOWN_MS = 30_000;
const MAX_OTP_VERIFY_ATTEMPTS = 5;
const PASSWORD_RESET_TTL_MINUTES = 30;
const PASSWORD_RESET_PURPOSE = 'PASSWORD_RESET';

export interface VerifiedGoogleIdentity {
  email: string;
  emailVerified: boolean;
  name?: string;
}

type GoogleTokenVerifier = (credential: string, clientId: string) => Promise<VerifiedGoogleIdentity>;

let testGoogleVerifier: GoogleTokenVerifier | null = null;
const googleClientCache = new Map<string, OAuth2Client>();

/** Register or clear a mock Google ID-token verifier for automated tests. */
export function setGoogleVerifierForTests(verifier: GoogleTokenVerifier | null): void {
  testGoogleVerifier = verifier;
}

async function verifyGoogleCredentialToken(
  credential: string,
  clientId: string
): Promise<VerifiedGoogleIdentity> {
  if (testGoogleVerifier) {
    return testGoogleVerifier(credential, clientId);
  }

  let client = googleClientCache.get(clientId);
  if (!client) {
    client = new OAuth2Client(clientId);
    googleClientCache.set(clientId, client);
  }

  const ticket = await client.verifyIdToken({
    idToken: credential,
    audience: clientId,
  });
  const payload = ticket.getPayload();
  if (!payload || !payload.email) {
    throw new Error('GOOGLE_PAYLOAD_INVALID');
  }
  return {
    email: payload.email.toLowerCase(),
    emailVerified: Boolean(payload.email_verified),
    name: payload.name || undefined,
  };
}

function validateRequest<T>(schema: z.ZodSchema<T>, data: unknown): T {
  return schema.parse(data);
}

function resolveUserRoleKey(
  userRoles: Array<{ role: { key: string; isStaffRole: boolean } }> | undefined
): string {
  if (!userRoles || userRoles.length === 0) return 'host';
  const staff = userRoles.find((ur) => ur.role.isStaffRole);
  if (staff) return staff.role.key;
  const first = userRoles[0]?.role.key;
  return first === 'HOST' ? 'host' : first || 'host';
}

function formatUserResponse(user: any, primaryRole: string) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: primaryRole,
    subscriptionTier: 'free',
    emailVerified: Boolean(user.emailVerifiedAt),
    createdAt: user.createdAt,
  };
}

function parseOtpAttemptCount(purpose: string): number {
  const raw = purpose.slice(SIGNUP_OTP_PREFIX.length);
  const count = Number.parseInt(raw, 10);
  return Number.isFinite(count) && count >= 0 ? count : 0;
}

function resolveFrontendOrigin(req: Request): string {
  const env = getEnvConfig();
  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
  if (originHeader && isOriginAllowed(originHeader, env)) {
    return originHeader;
  }
  return env.APP_URL || env.CORS_ORIGINS[0] || 'http://localhost:5173';
}

async function issueSignupOtpTokenAndSend(params: {
  userId: string;
  email: string;
  name: string;
}): Promise<{ delivered: boolean; devOtp?: string }> {
  const env = getEnvConfig();
  const otp = crypto.randomInt(100000, 1000000).toString();
  const tokenHash = hashSignupOtp(params.userId, otp);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SIGNUP_OTP_TTL_MINUTES * 60 * 1000);

  const tokenRecord = await prisma.$transaction(async (tx) => {
    await tx.authVerificationToken.updateMany({
      where: {
        userId: params.userId,
        purpose: { startsWith: SIGNUP_OTP_PREFIX },
        usedAt: null,
      },
      data: { usedAt: now },
    });

    return tx.authVerificationToken.create({
      data: {
        userId: params.userId,
        purpose: `${SIGNUP_OTP_PREFIX}0`,
        tokenHash,
        expiresAt,
      },
    });
  });

  try {
    const mailResult = await sendSignupOtpEmail({
      to: params.email,
      name: params.name,
      otp,
      expiresMinutes: SIGNUP_OTP_TTL_MINUTES,
    });
    const isDevOrTest = env.NODE_ENV === 'development' || env.NODE_ENV === 'test';
    return {
      delivered: mailResult.delivered,
      ...(isDevOrTest && mailResult.devFallback ? { devOtp: otp } : {}),
    };
  } catch (err) {
    // Invalidate unsent OTP token so users can immediately trigger a clean retry
    await prisma.authVerificationToken
      .update({
        where: { id: tokenRecord.id },
        data: { usedAt: new Date() },
      })
      .catch(() => {});
    throw err;
  }
}

router.get('/config', (_req: Request, res: Response) => {
  const env = getEnvConfig();
  res.json({
    emailOtpEnabled: env.ENABLE_EMAIL_VERIFICATION,
    emailDeliveryConfigured: isEmailDeliveryConfigured(),
    googleEnabled: Boolean(env.GOOGLE_CLIENT_ID),
    googleClientId: env.GOOGLE_CLIENT_ID || null,
  });
});

router.post('/signup', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const env = getEnvConfig();
    const { email, password, name } = validateRequest(signupSchema, req.body);
    const normalizedEmail = email.toLowerCase();

    if (env.ENABLE_EMAIL_VERIFICATION && env.NODE_ENV === 'production' && !isEmailDeliveryConfigured()) {
      return res.status(503).json({
        error: 'EMAIL_DELIVERY_NOT_CONFIGURED',
        message:
          'Email OTP verification requires Gmail SMTP credentials (SMTP_USER & SMTP_PASS) configured on the server.',
      });
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        userRoles: { include: { role: { select: { key: true, isStaffRole: true } } } },
      },
    });

    if (existingUser) {
      if (existingUser.deletedAt || existingUser.status === 'SUSPENDED') {
        return res.status(403).json({
          error: 'ACCOUNT_UNAVAILABLE',
          message: 'This account is suspended or unavailable.',
        });
      }

      // Already verified (or legacy direct mode) -> reject duplicate signup
      if (existingUser.emailVerifiedAt || !env.ENABLE_EMAIL_VERIFICATION) {
        return res.status(400).json({
          error: 'User already exists',
          message: 'An account with this email already exists.',
        });
      }

      // Unverified pending user: enforce cooldown & refresh details + OTP cleanly
      const latestOtp = await prisma.authVerificationToken.findFirst({
        where: { userId: existingUser.id, purpose: { startsWith: SIGNUP_OTP_PREFIX } },
        orderBy: { createdAt: 'desc' },
      });
      if (latestOtp && Date.now() - latestOtp.createdAt.getTime() < SIGNUP_OTP_RESEND_COOLDOWN_MS) {
        const retryAfterSeconds = Math.ceil(
          (SIGNUP_OTP_RESEND_COOLDOWN_MS - (Date.now() - latestOtp.createdAt.getTime())) / 1000
        );
        return res.status(429).json({
          error: 'OTP_RESEND_COOLDOWN',
          retryAfterSeconds,
          message: `An OTP was just sent. Please wait ${retryAfterSeconds}s or enter the code from your inbox.`,
        });
      }

      const passwordHash = await bcrypt.hash(password, 12);
      await prisma.user.update({
        where: { id: existingUser.id },
        data: { name, passwordHash },
      });

      const otpDispatch = await issueSignupOtpTokenAndSend({
        userId: existingUser.id,
        email: existingUser.email,
        name,
      });

      return res.status(200).json({
        requiresOtpVerification: true,
        email: existingUser.email,
        expiresInMinutes: SIGNUP_OTP_TTL_MINUTES,
        message: 'We sent a fresh 6-digit verification code to your email.',
        ...(otpDispatch.devOtp ? { _devOtp: otpDispatch.devOtp } : {}),
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const hostRole = await prisma.role.findUnique({ where: { key: 'HOST' } });

    const user = await prisma.user.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        name,
        emailVerifiedAt: env.ENABLE_EMAIL_VERIFICATION ? null : new Date(),
        ...(hostRole
          ? {
              userRoles: {
                create: { roleId: hostRole.id },
              },
            }
          : {}),
      },
      include: {
        userRoles: { include: { role: { select: { key: true, isStaffRole: true } } } },
      },
    });

    if (!env.ENABLE_EMAIL_VERIFICATION) {
      const roleKey = resolveUserRoleKey(user.userRoles);
      const accessToken = generateAccessToken({ userId: user.id, email: user.email, role: roleKey });
      const refreshToken = generateRefreshToken({ userId: user.id, email: user.email, role: roleKey });

      return res.status(201).json({
        message: 'Account created successfully',
        user: formatUserResponse(user, roleKey),
        accessToken,
        refreshToken,
      });
    }

    const otpDispatch = await issueSignupOtpTokenAndSend({
      userId: user.id,
      email: user.email,
      name: user.name,
    });

    return res.status(201).json({
      requiresOtpVerification: true,
      email: user.email,
      expiresInMinutes: SIGNUP_OTP_TTL_MINUTES,
      message: `We sent a 6-digit verification code to ${user.email}. Enter it below to activate your account.`,
      ...(otpDispatch.devOtp ? { _devOtp: otpDispatch.devOtp } : {}),
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Validation error',
        message: error.errors[0]?.message || 'Validation error',
        details: error.errors,
      });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return res.status(400).json({
        error: 'User already exists',
        message: 'An account with this email already exists.',
      });
    }
    if (error?.message === 'EMAIL_DELIVERY_NOT_CONFIGURED') {
      return res.status(503).json({
        error: 'EMAIL_DELIVERY_NOT_CONFIGURED',
        message: 'Email delivery is not configured on the server.',
      });
    }
    next(error);
  }
});

router.post('/verify-signup-otp', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, otp } = validateRequest(verifyOtpSchema, req.body);
    const normalizedEmail = email.toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        userRoles: { include: { role: { select: { key: true, isStaffRole: true } } } },
      },
    });

    if (!user || user.deletedAt) {
      return res.status(400).json({
        error: 'INVALID_OTP',
        message: 'Invalid verification code or email.',
      });
    }

    if (user.status === 'SUSPENDED') {
      return res.status(403).json({
        error: 'ACCOUNT_SUSPENDED',
        message: 'Your account has been suspended.',
      });
    }

    if (user.emailVerifiedAt) {
      return res.status(400).json({
        error: 'ALREADY_VERIFIED',
        message: 'Your email is already verified. Please sign in.',
      });
    }

    const tokenRecord = await prisma.authVerificationToken.findFirst({
      where: {
        userId: user.id,
        purpose: { startsWith: SIGNUP_OTP_PREFIX },
        usedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    const now = new Date();
    if (!tokenRecord || tokenRecord.expiresAt <= now) {
      return res.status(400).json({
        error: 'OTP_EXPIRED',
        message: 'Verification code has expired. Please request a new code.',
      });
    }

    const attempts = parseOtpAttemptCount(tokenRecord.purpose);
    if (attempts >= MAX_OTP_VERIFY_ATTEMPTS) {
      await prisma.authVerificationToken.update({
        where: { id: tokenRecord.id },
        data: { usedAt: now },
      });
      return res.status(429).json({
        error: 'OTP_ATTEMPTS_EXCEEDED',
        message: 'Too many incorrect OTP attempts. Please request a new verification code.',
      });
    }

    const candidateHash = hashSignupOtp(user.id, otp);
    if (!verifyTimingSafeHex(tokenRecord.tokenHash, candidateHash)) {
      const nextAttempts = attempts + 1;
      const exhausted = nextAttempts >= MAX_OTP_VERIFY_ATTEMPTS;
      await prisma.authVerificationToken.update({
        where: { id: tokenRecord.id },
        data: {
          purpose: `${SIGNUP_OTP_PREFIX}${nextAttempts}`,
          ...(exhausted ? { usedAt: now } : {}),
        },
      });
      return res.status(exhausted ? 429 : 400).json({
        error: exhausted ? 'OTP_ATTEMPTS_EXCEEDED' : 'INVALID_OTP',
        message: exhausted
          ? 'Too many incorrect attempts. Please request a new OTP code.'
          : `Invalid verification code. ${MAX_OTP_VERIFY_ATTEMPTS - nextAttempts} attempt(s) remaining.`,
      });
    }

    const verifiedUser = await prisma.$transaction(async (tx) => {
      await tx.authVerificationToken.updateMany({
        where: {
          userId: user.id,
          purpose: { startsWith: SIGNUP_OTP_PREFIX },
          usedAt: null,
        },
        data: { usedAt: now },
      });

      return tx.user.update({
        where: { id: user.id },
        data: { emailVerifiedAt: now, lastLoginAt: now },
        include: {
          userRoles: { include: { role: { select: { key: true, isStaffRole: true } } } },
        },
      });
    });

    const roleKey = resolveUserRoleKey(verifiedUser.userRoles);
    const accessToken = generateAccessToken({
      userId: verifiedUser.id,
      email: verifiedUser.email,
      role: roleKey,
    });
    const refreshToken = generateRefreshToken({
      userId: verifiedUser.id,
      email: verifiedUser.email,
      role: roleKey,
    });

    res.json({
      message: 'Email verified successfully. Welcome to InviteHub!',
      user: formatUserResponse(verifiedUser, roleKey),
      accessToken,
      refreshToken,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Validation error',
        message: error.errors[0]?.message || 'Validation error',
        details: error.errors,
      });
    }
    next(error);
  }
});

router.post('/resend-signup-otp', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const env = getEnvConfig();
    const { email } = validateRequest(resendOtpSchema, req.body);
    const normalizedEmail = email.toLowerCase();

    if (env.NODE_ENV === 'production' && !isEmailDeliveryConfigured()) {
      return res.status(503).json({
        error: 'EMAIL_DELIVERY_NOT_CONFIGURED',
        message:
          'Email OTP verification requires Gmail SMTP credentials (SMTP_USER & SMTP_PASS) configured on the server.',
      });
    }

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user || user.deletedAt || user.status === 'SUSPENDED') {
      return res.json({
        message: 'If an unverified account exists for this email, a new code has been sent.',
      });
    }

    if (user.emailVerifiedAt) {
      return res.status(400).json({
        error: 'ALREADY_VERIFIED',
        message: 'This email is already verified. Please sign in.',
      });
    }

    const latestOtp = await prisma.authVerificationToken.findFirst({
      where: { userId: user.id, purpose: { startsWith: SIGNUP_OTP_PREFIX } },
      orderBy: { createdAt: 'desc' },
    });

    if (latestOtp && Date.now() - latestOtp.createdAt.getTime() < SIGNUP_OTP_RESEND_COOLDOWN_MS) {
      const retryAfterSeconds = Math.ceil(
        (SIGNUP_OTP_RESEND_COOLDOWN_MS - (Date.now() - latestOtp.createdAt.getTime())) / 1000
      );
      return res.status(429).json({
        error: 'OTP_RESEND_COOLDOWN',
        retryAfterSeconds,
        message: `Please wait ${retryAfterSeconds}s before requesting another code.`,
      });
    }

    const otpDispatch = await issueSignupOtpTokenAndSend({
      userId: user.id,
      email: user.email,
      name: user.name,
    });

    res.json({
      message: `A new 6-digit verification code was sent to ${user.email}.`,
      expiresInMinutes: SIGNUP_OTP_TTL_MINUTES,
      ...(otpDispatch.devOtp ? { _devOtp: otpDispatch.devOtp } : {}),
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Validation error',
        message: error.errors[0]?.message || 'Validation error',
        details: error.errors,
      });
    }
    next(error);
  }
});

router.post('/google', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const env = getEnvConfig();
    if (!env.GOOGLE_CLIENT_ID) {
      return res.status(503).json({
        error: 'GOOGLE_AUTH_NOT_CONFIGURED',
        message: 'Google Sign-In is not configured yet on this server.',
      });
    }

    const { credential } = validateRequest(googleAuthSchema, req.body);

    let googleIdentity: VerifiedGoogleIdentity;
    try {
      googleIdentity = await verifyGoogleCredentialToken(credential, env.GOOGLE_CLIENT_ID);
    } catch {
      return res.status(401).json({
        error: 'INVALID_GOOGLE_TOKEN',
        message: 'Google sign-in verification failed. Please try again.',
      });
    }

    if (!googleIdentity.emailVerified) {
      return res.status(403).json({
        error: 'GOOGLE_EMAIL_UNVERIFIED',
        message: 'Your Google account email is not verified.',
      });
    }

    const normalizedEmail = googleIdentity.email.toLowerCase();
    const now = new Date();

    let user = await withDbRetry(() =>
      prisma.user.findUnique({
        where: { email: normalizedEmail },
        include: {
          userRoles: { include: { role: { select: { key: true, isStaffRole: true } } } },
        },
      })
    );

    if (user) {
      if (user.deletedAt || user.status === 'SUSPENDED') {
        return res.status(403).json({
          error: 'ACCOUNT_SUSPENDED',
          message: 'Your account is suspended or unavailable.',
        });
      }

      user = await prisma.$transaction(async (tx) => {
        if (!user!.emailVerifiedAt) {
          await tx.authVerificationToken.updateMany({
            where: {
              userId: user!.id,
              purpose: { startsWith: SIGNUP_OTP_PREFIX },
              usedAt: null,
            },
            data: { usedAt: now },
          });
        }

        return tx.user.update({
          where: { id: user!.id },
          data: {
            emailVerifiedAt: user!.emailVerifiedAt ?? now,
            lastLoginAt: now,
          },
          include: {
            userRoles: { include: { role: { select: { key: true, isStaffRole: true } } } },
          },
        });
      });
    } else {
      const hostRole = await prisma.role.findUnique({ where: { key: 'HOST' } });
      const generatedSecretHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12);
      const displayName =
        googleIdentity.name?.trim().slice(0, 120) || normalizedEmail.split('@')[0] || 'Guest Host';

      user = await prisma.user.create({
        data: {
          email: normalizedEmail,
          passwordHash: generatedSecretHash,
          name: displayName,
          emailVerifiedAt: now,
          lastLoginAt: now,
          ...(hostRole
            ? {
                userRoles: {
                  create: { roleId: hostRole.id },
                },
              }
            : {}),
        },
        include: {
          userRoles: { include: { role: { select: { key: true, isStaffRole: true } } } },
        },
      });
    }

    const roleKey = resolveUserRoleKey(user.userRoles);
    const accessToken = generateAccessToken({ userId: user.id, email: user.email, role: roleKey });
    const refreshToken = generateRefreshToken({ userId: user.id, email: user.email, role: roleKey });

    res.json({
      message: 'Signed in with Google successfully',
      user: formatUserResponse(user, roleKey),
      accessToken,
      refreshToken,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Validation error',
        message: error.errors[0]?.message || 'Validation error',
        details: error.errors,
      });
    }
    next(error);
  }
});

router.post('/login', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const env = getEnvConfig();
    const { email, password } = validateRequest(loginSchema, req.body);

    const user = await withDbRetry(() =>
      prisma.user.findUnique({
        where: { email: email.toLowerCase() },
        include: {
          userRoles: { include: { role: { select: { key: true, isStaffRole: true } } } },
        },
      })
    );

    if (!user || user.deletedAt) {
      return res.status(401).json({
        error: 'Authentication failed',
        message: 'Invalid email or password.',
      });
    }

    if (user.status === 'SUSPENDED') {
      return res.status(403).json({
        error: 'ACCOUNT_SUSPENDED',
        message: 'Your account has been suspended. Please contact support.',
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return res.status(401).json({
        error: 'Authentication failed',
        message: 'Invalid email or password.',
      });
    }

    if (env.ENABLE_EMAIL_VERIFICATION && !user.emailVerifiedAt) {
      return res.status(403).json({
        error: 'EMAIL_NOT_VERIFIED',
        requiresOtpVerification: true,
        email: user.email,
        message: 'Please verify your email address with your 6-digit OTP before signing in.',
      });
    }

    const roleKey = resolveUserRoleKey(user.userRoles);
    const accessToken = generateAccessToken({ userId: user.id, email: user.email, role: roleKey });
    const refreshToken = generateRefreshToken({ userId: user.id, email: user.email, role: roleKey });

    await withDbRetry(() =>
      prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      })
    );

    res.json({
      message: 'Login successful',
      user: formatUserResponse(user, roleKey),
      accessToken,
      refreshToken,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Validation error',
        message: error.errors[0]?.message || 'Validation error',
        details: error.errors,
      });
    }
    next(error);
  }
});

router.post('/refresh', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { refreshToken } = validateRequest(refreshSchema, req.body);
    const payload = verifyRefreshToken(refreshToken);

    const user = await withDbRetry(() =>
      prisma.user.findUnique({
        where: { id: payload.userId },
        include: {
          userRoles: { include: { role: { select: { key: true, isStaffRole: true } } } },
        },
      })
    );

    if (!user || user.deletedAt) {
      return res.status(401).json({
        error: 'Invalid token',
        message: 'User not found.',
      });
    }

    if (user.status === 'SUSPENDED') {
      return res.status(403).json({
        error: 'ACCOUNT_SUSPENDED',
        message: 'Your account has been suspended.',
      });
    }

    const roleKey = resolveUserRoleKey(user.userRoles);
    const accessToken = generateAccessToken({ userId: user.id, email: user.email, role: roleKey });

    res.json({
      message: 'Token refreshed successfully',
      accessToken,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Validation error',
        message: error.errors[0]?.message || 'Validation error',
        details: error.errors,
      });
    }
    next(error);
  }
});

router.post('/logout', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'No access token provided.',
      });
    }

    const token = authHeader.substring(7);
    verifyAccessToken(token);

    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    next(error);
  }
});

router.post('/verify-email', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { token } = validateRequest(verifyEmailSchema, req.body);
    const payload = verifyEmailVerificationToken(token);

    const user = await prisma.user.findUnique({
      where: { email: payload.email },
      include: {
        userRoles: { include: { role: { select: { key: true, isStaffRole: true } } } },
      },
    });

    if (!user) {
      return res.status(400).json({ error: 'Invalid token', message: 'User not found.' });
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { emailVerifiedAt: new Date() },
    });

    res.json({
      message: 'Email verified successfully',
      user: formatUserResponse(updatedUser, resolveUserRoleKey(user.userRoles)),
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Validation error',
        message: error.errors[0]?.message || 'Validation error',
        details: error.errors,
      });
    }
    next(error);
  }
});

router.post('/forgot-password', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const env = getEnvConfig();
    const { email } = validateRequest(forgotPasswordSchema, req.body);

    if (env.NODE_ENV === 'production' && !isEmailDeliveryConfigured()) {
      return res.status(503).json({
        error: 'EMAIL_DELIVERY_NOT_CONFIGURED',
        message:
          'Password reset emails require Gmail SMTP credentials (SMTP_USER & SMTP_PASS) configured on the server.',
      });
    }

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!user || user.deletedAt || user.status === 'SUSPENDED') {
      return res.json({
        message: 'If an account exists with this email, a password reset link has been sent.',
      });
    }

    const rawResetToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashPasswordResetToken(rawResetToken);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + PASSWORD_RESET_TTL_MINUTES * 60 * 1000);

    const resetTokenRow = await prisma.$transaction(async (tx) => {
      await tx.authVerificationToken.updateMany({
        where: {
          userId: user.id,
          purpose: PASSWORD_RESET_PURPOSE,
          usedAt: null,
        },
        data: { usedAt: now },
      });

      return tx.authVerificationToken.create({
        data: {
          userId: user.id,
          purpose: PASSWORD_RESET_PURPOSE,
          tokenHash,
          expiresAt,
        },
      });
    });

    const frontendOrigin = resolveFrontendOrigin(req);
    const resetUrl = `${frontendOrigin}/reset-password?token=${rawResetToken}`;

    try {
      const mailResult = await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        resetUrl,
        expiresMinutes: PASSWORD_RESET_TTL_MINUTES,
      });

      const isDevOrTest = env.NODE_ENV === 'development' || env.NODE_ENV === 'test';
      res.json({
        message: 'If an account exists with this email, a password reset link has been sent.',
        ...(isDevOrTest && mailResult.devFallback
          ? {
              _devResetUrl: resetUrl,
              _devResetToken: rawResetToken,
            }
          : {}),
      });
    } catch (sendErr) {
      await prisma.authVerificationToken
        .update({
          where: { id: resetTokenRow.id },
          data: { usedAt: new Date() },
        })
        .catch(() => {});
      throw sendErr;
    }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Validation error',
        message: error.errors[0]?.message || 'Validation error',
        details: error.errors,
      });
    }
    next(error);
  }
});

router.post('/reset-password', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { token, password } = validateRequest(resetPasswordSchema, req.body);
    const tokenHash = hashPasswordResetToken(token);
    const now = new Date();

    const tokenRecord = await prisma.authVerificationToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !tokenRecord ||
      tokenRecord.purpose !== PASSWORD_RESET_PURPOSE ||
      tokenRecord.usedAt ||
      tokenRecord.expiresAt <= now
    ) {
      return res.status(400).json({
        error: 'INVALID_OR_EXPIRED_RESET_TOKEN',
        message: 'This password reset link is invalid or has expired. Please request a new one.',
      });
    }

    const user = tokenRecord.user;
    if (!user || user.deletedAt || user.status === 'SUSPENDED') {
      return res.status(400).json({
        error: 'ACCOUNT_UNAVAILABLE',
        message: 'This account is unavailable.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          emailVerifiedAt: user.emailVerifiedAt ?? now,
        },
      });

      await tx.authVerificationToken.update({
        where: { id: tokenRecord.id },
        data: { usedAt: now },
      });

      await tx.refreshSession.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: now },
      });
    });

    res.json({
      message: 'Password reset successfully. Please sign in with your new password.',
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Validation error',
        message: error.errors[0]?.message || 'Validation error',
        details: error.errors,
      });
    }
    next(error);
  }
});

export default router;
