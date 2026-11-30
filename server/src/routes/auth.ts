import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import {
  signupSchema,
  loginSchema,
  refreshSchema,
  verifyEmailSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from '@invitehub/shared';
import { Prisma } from '@prisma/client';
import { prisma, withDbRetry } from '../lib/prisma';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  generatePasswordResetToken,
  verifyEmailVerificationToken,
  verifyPasswordResetToken,
} from '../lib/jwt';

const router = Router();

function validateRequest<T>(schema: z.ZodSchema<T>, data: unknown): T {
  return schema.parse(data);
}

function resolveUserRoleKey(userRoles: Array<{ role: { key: string; isStaffRole: boolean } }> | undefined): string {
  if (!userRoles || userRoles.length === 0) return 'host';
  const staff = userRoles.find((ur) => ur.role.isStaffRole);
  if (staff) return staff.role.key;
  const first = userRoles[0]?.role.key;
  return first === 'HOST' ? 'host' : (first || 'host');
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

router.post('/signup', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password, name } = validateRequest(signupSchema, req.body);

    const existingUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (existingUser) {
      return res.status(400).json({
        error: 'User already exists',
        message: 'An account with this email already exists.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const hostRole = await prisma.role.findUnique({ where: { key: 'HOST' } });

    const user = await prisma.user.create({
      data: {
        email: email.toLowerCase(),
        passwordHash,
        name,
        emailVerifiedAt: process.env.NODE_ENV === 'development' ? new Date() : null,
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

    const roleKey = resolveUserRoleKey(user.userRoles);
    const accessToken = generateAccessToken({ userId: user.id, email: user.email, role: roleKey });
    const refreshToken = generateRefreshToken({ userId: user.id, email: user.email, role: roleKey });

    res.status(201).json({
      message:
        process.env.NODE_ENV === 'development'
          ? 'Account created successfully (email auto-verified in dev mode)'
          : 'Account created successfully. Please verify your email.',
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
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return res.status(400).json({
        error: 'User already exists',
        message: 'An account with this email already exists.',
      });
    }
    next(error);
  }
});

router.post('/login', async (req: Request, res: Response, next: NextFunction) => {
  try {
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
    const { email } = validateRequest(forgotPasswordSchema, req.body);
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!user) {
      return res.json({
        message: 'If an account exists with this email, a password reset link has been sent.',
      });
    }

    const resetToken = generatePasswordResetToken(user.id, user.email);

    res.json({
      message: 'If an account exists with this email, a password reset link has been sent.',
      ...(process.env.NODE_ENV === 'development' && {
        _dev_resetToken: resetToken,
        _dev_userId: user.id,
      }),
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

router.post('/reset-password', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { token, password } = validateRequest(resetPasswordSchema, req.body);
    const payload = verifyPasswordResetToken(token);

    const user = await prisma.user.findUnique({ where: { email: payload.email } });
    if (!user) {
      return res.status(400).json({ error: 'Invalid token', message: 'User not found.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    res.json({ message: 'Password reset successfully. Please log in with your new password.' });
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
