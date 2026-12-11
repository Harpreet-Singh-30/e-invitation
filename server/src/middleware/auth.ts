import { Request, Response, NextFunction } from 'express';
import { isAdminRole, isPartnerRole, PARTNER_ROLE_KEY } from '@invitehub/shared';
import { verifyAccessToken, JWTPayload } from '../lib/jwt';
import { prisma } from '../lib/prisma';

/**
 * Authentication Middleware
 * 
 * Protects routes by verifying JWT access tokens
 */

// Extend Express Request type to include user
declare global {
  namespace Express {
    interface Request {
      user?: JWTPayload;
      userPermissions?: string[];
    }
  }
}

/**
 * Middleware: Require valid JWT access token
 * 
 * Usage:
 *   router.get('/protected', requireAuth, handler);
 */
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    // Extract token from Authorization header
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      return res.status(401).json({
        error: 'UNAUTHORIZED',
        message: 'No authorization token provided',
      });
    }
    
    // Check format: "Bearer <token>"
    const parts = authHeader.split(' ');
    
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      return res.status(401).json({
        error: 'INVALID_TOKEN_FORMAT',
        message: 'Authorization header must be in format: Bearer <token>',
      });
    }
    
    const token = parts[1];
    
    // Verify token
    try {
      const payload = verifyAccessToken(token);
      
      // Attach user info to request
      req.user = payload;
      
      next();
    } catch (error: any) {
      if (error.message === 'ACCESS_TOKEN_EXPIRED') {
        return res.status(401).json({
          error: 'TOKEN_EXPIRED',
          message: 'Access token has expired. Please refresh your token.',
        });
      }
      
      if (error.message === 'INVALID_ACCESS_TOKEN') {
        return res.status(401).json({
          error: 'INVALID_TOKEN',
          message: 'Invalid access token',
        });
      }
      
      return res.status(401).json({
        error: 'AUTHENTICATION_FAILED',
        message: 'Token verification failed',
      });
    }
  } catch (error) {
    console.error('Auth middleware error:', error);
    return res.status(500).json({
      error: 'INTERNAL_ERROR',
      message: 'Authentication error',
    });
  }
}

/**
 * Middleware: Require specific role(s)
 * 
 * Usage:
 *   router.get('/admin', requireAuth, requireRole(['admin']), handler);
 *   router.get('/pro', requireAuth, requireRole(['admin', 'pro']), handler);
 */
export function requireRole(allowedRoles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'UNAUTHORIZED',
        message: 'User not authenticated',
      });
    }
    
    const userRole = req.user.role;

    // Any verified administrative role bypasses basic role checks until granular RBAC lands in Phase 3
    if (isAdminRole(userRole)) {
      return next();
    }
    
    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({
        error: 'FORBIDDEN',
        message: `Access denied. Required role: ${allowedRoles.join(' or ')}`,
      });
    }
    
    next();
  };
}

export interface StaffAssignmentLike {
  role: {
    key: string;
    isStaffRole?: boolean;
    rolePermissions: Array<{ permission: { key: string } }>;
  };
}

/** Pure RBAC permission evaluator shared by HTTP middleware and unit tests. */
export function evaluateStaffPermissions(
  assignments: StaffAssignmentLike[],
  requiredPermission: string
): { allowed: boolean; permissions: string[]; isSuperAdmin: boolean } {
  const staffAssignments = assignments.filter((a) => a.role.isStaffRole !== false);
  const isSuperAdmin = staffAssignments.some((a) => a.role.key === 'SUPER_ADMIN');
  const permSet = new Set<string>();
  for (const assignment of staffAssignments) {
    for (const rp of assignment.role.rolePermissions) {
      permSet.add(rp.permission.key);
    }
  }
  const permissions = Array.from(permSet);
  return {
    allowed: isSuperAdmin || permSet.has(requiredPermission),
    permissions,
    isSuperAdmin,
  };
}

/**
 * Middleware: Enforce granular v6.1 RBAC permission (`role_permissions` -> `permissions.key`).
 * `SUPER_ADMIN` holds full administrative authority across all modules.
 */
export function requirePermission(permissionKey: string) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'User not authenticated',
        });
      }

      const assignments = await prisma.userRole.findMany({
        where: { userId: req.user.userId },
        include: {
          role: {
            select: {
              key: true,
              isStaffRole: true,
              rolePermissions: {
                include: { permission: { select: { key: true } } },
              },
            },
          },
        },
      });

      const evaluated = evaluateStaffPermissions(assignments, permissionKey);
      req.userPermissions = evaluated.permissions;

      if (evaluated.allowed) {
        return next();
      }

      return res.status(403).json({
        error: 'FORBIDDEN_PERMISSION',
        message: `Missing required permission: ${permissionKey}`,
      });
    } catch (error) {
      return next(error);
    }
  };
}

/**
 * Middleware: Require specific subscription tier
 * 
 * Usage:
 *   router.post('/premium-feature', requireAuth, requireSubscription(['pro', 'business']), handler);
 */
export function requireHostAccess(req: Request, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    const normalizedRole = req.user?.role?.trim().toUpperCase();
    if (isPartnerRole(req.user?.role) || normalizedRole === 'INFLUENCER') {
      return res.status(403).json({
        error: 'FORBIDDEN_ROLE',
        message: 'Partner accounts cannot access customer invitation routes.',
      });
    }
    return next();
  });
}

/**
 * Middleware: Restrict route strictly to authenticated `PARTNER` accounts
 * with non-suspended User and PartnerProfile status. Rejects Customers & Admins with 403.
 */
export function requirePartnerRole(req: Request, res: Response, next: NextFunction) {
  requireAuth(req, res, async () => {
    try {
      if (!req.user || !isPartnerRole(req.user.role)) {
        return res.status(403).json({
          error: 'FORBIDDEN_ROLE',
          message: 'Access denied. Dedicated Partner account required.',
        });
      }

      const user = await prisma.user.findUnique({
        where: { id: req.user.userId },
        select: {
          id: true,
          status: true,
          deletedAt: true,
          userRoles: { select: { role: { select: { key: true } } } },
          partnerProfile: { select: { id: true, status: true } },
        },
      });

      const hasPartnerRole = Boolean(
        user?.userRoles?.some((ur) => ur.role.key === PARTNER_ROLE_KEY)
      );

      if (!user || user.deletedAt || !hasPartnerRole || !user.partnerProfile) {
        return res.status(403).json({
          error: 'PARTNER_ACCOUNT_UNAVAILABLE',
          message: 'Your partner account is unavailable.',
        });
      }

      if (user.status === 'SUSPENDED' || user.partnerProfile.status === 'SUSPENDED') {
        return res.status(403).json({
          error: 'PARTNER_SUSPENDED',
          message: 'Your partner account is currently suspended.',
        });
      }

      if (user.status !== 'ACTIVE') {
        return res.status(403).json({
          error: 'PARTNER_ACCOUNT_UNAVAILABLE',
          message: 'Your partner account is unavailable.',
        });
      }

      return next();
    } catch (error) {
      return next(error);
    }
  });
}

/**
 * Middleware: Require active subscription tier for gated features
 */
export function requireSubscription(...allowedTiers: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'UNAUTHORIZED',
        message: 'User not authenticated',
      });
    }
    
    // Admin bypasses subscription checks
    if (req.user.role === 'admin') {
      return next();
    }
    
    const userTier = req.user.subscriptionTier || 'free';
    
    if (!allowedTiers.includes(userTier)) {
      return res.status(403).json({
        error: 'SUBSCRIPTION_REQUIRED',
        message: `This feature requires ${allowedTiers.join(' or ')} subscription`,
        upgradeTo: allowedTiers[0],
      });
    }
    
    next();
  };
}

/**
 * Middleware: Optional authentication
 * Attaches user if token is valid, but doesn't require it
 * 
 * Usage:
 *   router.get('/public-but-personalized', optionalAuth, handler);
 */
export function optionalAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  
  if (!authHeader) {
    return next();
  }
  
  const parts = authHeader.split(' ');
  
  if (parts.length === 2 && parts[0] === 'Bearer') {
    try {
      const payload = verifyAccessToken(parts[1]);
      req.user = payload;
    } catch {
      // Invalid/expired token - just continue without user
    }
  }
  
  next();
}

export default {
  requireAuth,
  requireRole,
  requireSubscription,
  optionalAuth,
};
