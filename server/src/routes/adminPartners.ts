import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import {
  DiscountType,
  PartnerStatus,
  PromoTargetScope,
  UserStatus,
  WalletLedgerType,
  WithdrawalStatus,
} from '@prisma/client';
import {
  DEFAULT_PARTNER_COMMISSION_BPS,
  DEFAULT_PARTNER_DISCOUNT_BPS,
  formatMinorCurrency,
  PARTNER_ROLE_KEY,
  passwordSchema,
  promoCodeSchema,
  upiIdSchema,
  type SupportedCurrency,
} from '@invitehub/shared';
import { prisma } from '../lib/prisma';
import { requirePermission } from '../middleware/auth';
import { DEFAULT_TX_OPTIONS, lockPartnerForUpdate } from '../modules/common/locks';
import { recordAuditLog } from '../modules/common/audit';
import { DomainError } from '../modules/common/errors';
import { isEmailDeliveryConfigured, sendPartnerPayoutPaidEmail } from '../lib/mailer';

const router = Router();
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const createPartnerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(160),
  email: z.string().trim().email('Valid email address required').max(255),
  password: passwordSchema,
  phone: z.string().trim().max(32).nullable().optional(),
  promoCode: promoCodeSchema,
  discountBps: z.number().int().min(100).max(9000).default(DEFAULT_PARTNER_DISCOUNT_BPS),
  commissionBps: z.number().int().min(100).max(9000).default(DEFAULT_PARTNER_COMMISSION_BPS),
  status: z.nativeEnum(PartnerStatus).default(PartnerStatus.ACTIVE),
  upiId: z.union([upiIdSchema, z.literal(''), z.null()]).optional(),
  socialHandle: z.string().trim().max(160).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

const updatePartnerSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  phone: z.string().trim().max(32).nullable().optional(),
  promoCode: promoCodeSchema.optional(),
  discountBps: z.number().int().min(100).max(9000).optional(),
  commissionBps: z.number().int().min(100).max(9000).optional(),
  status: z.nativeEnum(PartnerStatus).optional(),
  upiId: z.union([upiIdSchema, z.literal(''), z.null()]).optional(),
  socialHandle: z.string().trim().max(160).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  password: passwordSchema.optional(),
});

const rejectWithdrawalSchema = z.object({
  reason: z.string().trim().min(3, 'Provide a clear rejection reason').max(500),
});

const markPaidWithdrawalSchema = z.object({
  utrReference: z
    .string()
    .trim()
    .min(4, 'Enter the GPay / UPI transaction reference or UTR number')
    .max(120),
  paymentNotes: z.string().trim().max(500).nullable().optional(),
});

/** GET /api/admin/partners — Directory of partners, promo codes, wallet balances, and KPIs. */
router.get(
  '/',
  requirePermission('campaigns.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      const statusParam =
        typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : '';

      const where: any = {};
      if (statusParam && statusParam !== 'ALL' && statusParam in PartnerStatus) {
        where.status = statusParam as PartnerStatus;
      }
      if (search) {
        where.OR = [
          { promoCode: { contains: search, mode: 'insensitive' } },
          { socialHandle: { contains: search, mode: 'insensitive' } },
          { user: { name: { contains: search, mode: 'insensitive' } } },
          { user: { email: { contains: search, mode: 'insensitive' } } },
        ];
      }

      const [profiles, commissionGroups, withdrawalPendingCount] = await Promise.all([
        prisma.partnerProfile.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                phone: true,
                status: true,
                lastLoginAt: true,
                createdAt: true,
              },
            },
            couponCode: {
              select: {
                id: true,
                code: true,
                isActive: true,
                currentUses: true,
                reservedUses: true,
              },
            },
          },
        }),
        prisma.partnerCommission.groupBy({
          by: ['partnerId', 'status'],
          _count: { _all: true },
          _sum: {
            finalPaidMinor: true,
            commissionAmountMinor: true,
          },
        }),
        prisma.withdrawalRequest.count({
          where: { status: { in: [WithdrawalStatus.PENDING, WithdrawalStatus.APPROVED] } },
        }),
      ]);

      const aggByPartner = new Map<
        string,
        {
          totalSalesMinor: number;
          totalOrders: number;
          pendingCommissionMinor: number;
        }
      >();

      for (const row of commissionGroups) {
        const entry = aggByPartner.get(row.partnerId) || {
          totalSalesMinor: 0,
          totalOrders: 0,
          pendingCommissionMinor: 0,
        };
        if (row.status === 'CREDITED') {
          entry.totalOrders += row._count._all;
          entry.totalSalesMinor += row._sum.finalPaidMinor ?? 0;
        } else if (row.status === 'PENDING') {
          entry.pendingCommissionMinor += row._sum.commissionAmountMinor ?? 0;
        }
        aggByPartner.set(row.partnerId, entry);
      }

      const partners = profiles.map((p) => {
        const agg = aggByPartner.get(p.id) || {
          totalSalesMinor: 0,
          totalOrders: 0,
          pendingCommissionMinor: 0,
        };
        return {
          id: p.id,
          userId: p.userId,
          name: p.user.name,
          email: p.user.email,
          phone: p.user.phone,
          userStatus: p.user.status,
          lastLoginAt: p.user.lastLoginAt,
          promoCode: p.promoCode,
          couponActive: p.couponCode.isActive,
          discountBps: p.discountBps,
          commissionBps: p.commissionBps,
          status: p.status,
          upiId: p.upiId,
          socialHandle: p.socialHandle,
          notes: p.notes,
          walletAvailableMinor: p.walletAvailableMinor,
          walletPendingReserveMinor: p.walletPendingReserveMinor,
          walletPaidOutMinor: p.walletPaidOutMinor,
          totalEarnedMinor: p.totalEarnedMinor,
          totalSalesMinor: agg.totalSalesMinor,
          totalOrders: agg.totalOrders,
          pendingCommissionMinor: agg.pendingCommissionMinor,
          createdAt: p.createdAt,
        };
      });

      const summary = {
        totalPartners: partners.length,
        activePartners: partners.filter((i) => i.status === 'ACTIVE').length,
        totalSalesMinor: partners.reduce((s, i) => s + i.totalSalesMinor, 0),
        totalCommissionsMinor: partners.reduce((s, i) => s + i.totalEarnedMinor, 0),
        pendingWithdrawalsCount: withdrawalPendingCount,
        totalPaidOutMinor: partners.reduce((s, i) => s + i.walletPaidOutMinor, 0),
      };

      res.json({ partners, summary });
    } catch (error) {
      next(error);
    }
  }
);

/** POST /api/admin/partners — Create dedicated Partner user + profile + synced promo CouponCode. */
router.post(
  '/',
  requirePermission('campaigns.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = createPartnerSchema.parse(req.body);
      const normalizedEmail = body.email.toLowerCase();
      const cleanUpi = body.upiId && body.upiId.trim() ? body.upiId.trim().toLowerCase() : null;
      const passwordHash = await bcrypt.hash(body.password, 12);
      const now = new Date();
      const endsAt = new Date(now.getTime() + 10 * 365 * 86400_000);

      const created = await prisma.$transaction(async (tx) => {
        const existingUser = await tx.user.findUnique({ where: { email: normalizedEmail } });
        if (existingUser) {
          throw new DomainError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists.');
        }

        const existingCoupon = await tx.couponCode.findUnique({ where: { code: body.promoCode } });
        if (existingCoupon) {
          throw new DomainError(
            409,
            'PROMO_CODE_EXISTS',
            `Promo code "${body.promoCode}" is already assigned or in use.`
          );
        }

        let roleRow = await tx.role.findUnique({ where: { key: PARTNER_ROLE_KEY } });
        if (!roleRow) {
          roleRow = await tx.role.create({
            data: {
              key: PARTNER_ROLE_KEY,
              name: 'Partner',
              description: 'Dedicated partner role isolated from host and admin dashboards',
              isSystem: true,
              isStaffRole: false,
            },
          });
        }

        const user = await tx.user.create({
          data: {
            email: normalizedEmail,
            name: body.name,
            phone: body.phone || null,
            passwordHash,
            status: body.status === PartnerStatus.SUSPENDED ? UserStatus.SUSPENDED : UserStatus.ACTIVE,
            emailVerifiedAt: now,
          },
        });

        await tx.userRole.create({
          data: {
            userId: user.id,
            roleId: roleRow.id,
            assignedById: req.user!.userId,
          },
        });

        const coupon = await tx.couponCode.create({
          data: {
            code: body.promoCode,
            description: `Partner referral promo for ${body.name}`,
            currency: 'INR',
            discountType: DiscountType.PERCENTAGE,
            discountValue: body.discountBps,
            scopeType: PromoTargetScope.ALL_TEMPLATES,
            isCombinableWithCampaign: true,
            maxTotalUses: null,
            maxUsesPerUser: null,
            startsAt: now,
            endsAt,
            isActive: body.status === PartnerStatus.ACTIVE,
            createdById: req.user!.userId,
          },
        });

        const profile = await tx.partnerProfile.create({
          data: {
            id: crypto.randomUUID(),
            userId: user.id,
            promoCode: body.promoCode,
            couponCodeId: coupon.id,
            discountBps: body.discountBps,
            commissionBps: body.commissionBps,
            status: body.status,
            upiId: cleanUpi,
            socialHandle: body.socialHandle || null,
            notes: body.notes || null,
            createdByAdminId: req.user!.userId,
          },
          include: {
            user: {
              select: { id: true, name: true, email: true, phone: true, status: true },
            },
          },
        });

        await recordAuditLog(tx, {
          req,
          action: 'PARTNER_CREATED',
          resourceType: 'partner_profile',
          resourceId: profile.id,
          afterJson: {
            userId: user.id,
            email: user.email,
            promoCode: profile.promoCode,
            discountBps: profile.discountBps,
            commissionBps: profile.commissionBps,
            status: profile.status,
          },
        });

        return profile;
      }, DEFAULT_TX_OPTIONS);

      res.status(201).json({
        success: true,
        partner: created,
        message: `Partner account created with promo code ${created.promoCode}`,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: error.errors[0]?.message || 'Validation failed',
          details: error.errors,
        });
      }
      next(error);
    }
  }
);

/** GET /api/admin/partners/sales — Referral sales transactions across all partners. */
router.get(
  '/sales',
  requirePermission('campaigns.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const partnerId = typeof req.query.partnerId === 'string' ? req.query.partnerId.trim() : '';
      const status = typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : '';
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

      const where: any = {};
      if (partnerId && UUID_REGEX.test(partnerId)) {
        where.partnerId = partnerId;
      }
      if (status && status !== 'ALL') {
        where.status = status;
      }
      if (search) {
        where.OR = [
          { promoCodeSnapshot: { contains: search, mode: 'insensitive' } },
          { customerNameSnapshot: { contains: search, mode: 'insensitive' } },
          { customerEmailSnapshot: { contains: search, mode: 'insensitive' } },
          { templateNameSnapshot: { contains: search, mode: 'insensitive' } },
          { order: { orderNumber: { contains: search, mode: 'insensitive' } } },
          { partner: { user: { name: { contains: search, mode: 'insensitive' } } } },
        ];
      }

      const rows = await prisma.partnerCommission.findMany({
        where,
        take: 150,
        orderBy: { createdAt: 'desc' },
        include: {
          partner: {
            select: {
              id: true,
              promoCode: true,
              user: { select: { name: true, email: true } },
            },
          },
          order: {
            select: { orderNumber: true, status: true, paidAt: true, createdAt: true },
          },
        },
      });

      const sales = rows.map((r) => ({
        id: r.id,
        partnerId: r.partnerId,
        partnerName: r.partner.user.name,
        partnerEmail: r.partner.user.email,
        promoCode: r.promoCodeSnapshot,
        customerName: r.customerNameSnapshot,
        customerEmail: r.customerEmailSnapshot,
        customerPhone: r.customerPhoneSnapshot,
        templateName: r.templateNameSnapshot,
        orderNumber: r.order.orderNumber,
        orderStatus: r.order.status,
        currency: r.currency,
        originalAmountMinor: r.originalAmountMinor,
        discountBps: r.discountBpsSnapshot,
        discountAmountMinor: r.discountAmountMinor,
        finalPaidMinor: r.finalPaidMinor,
        commissionBps: r.commissionBpsSnapshot,
        commissionAmountMinor: r.commissionAmountMinor,
        commissionStatus: r.status,
        orderDate: r.order.paidAt || r.order.createdAt,
        creditedAt: r.creditedAt,
      }));

      res.json({ sales });
    } catch (error) {
      next(error);
    }
  }
);

/** GET /api/admin/partners/withdrawals — Queue and full payout history of partner withdrawal requests. */
router.get(
  '/withdrawals',
  requirePermission('finance.refunds'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const status = typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : '';
      const partnerId = typeof req.query.partnerId === 'string' ? req.query.partnerId.trim() : '';
      const where: any = {};
      if (status && status !== 'ALL' && status in WithdrawalStatus) {
        where.status = status as WithdrawalStatus;
      }
      if (partnerId && UUID_REGEX.test(partnerId)) {
        where.partnerId = partnerId;
      }

      const withdrawals = await prisma.withdrawalRequest.findMany({
        where,
        take: 150,
        orderBy: { createdAt: 'desc' },
        include: {
          partner: {
            select: {
              id: true,
              promoCode: true,
              walletAvailableMinor: true,
              user: { select: { id: true, name: true, email: true, phone: true } },
            },
          },
          processedByAdmin: { select: { name: true, email: true } },
        },
      });

      res.json({ withdrawals });
    } catch (error) {
      next(error);
    }
  }
);

/** POST /api/admin/partners/withdrawals/:id/approve — Approve a PENDING withdrawal request for manual GPay transfer. */
router.post(
  '/withdrawals/:id/approve',
  requirePermission('finance.refunds'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      if (!UUID_REGEX.test(id)) {
        return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid withdrawal ID' });
      }

      const updated = await prisma.$transaction(async (tx) => {
        const wd = await tx.withdrawalRequest.findUnique({ where: { id } });
        if (!wd) {
          throw new DomainError(404, 'NOT_FOUND', 'Withdrawal request not found');
        }
        await lockPartnerForUpdate(tx, wd.partnerId);

        if (wd.status !== WithdrawalStatus.PENDING) {
          throw new DomainError(
            409,
            'INVALID_WITHDRAWAL_STATE',
            `Cannot approve request in status ${wd.status}`
          );
        }

        const nextWd = await tx.withdrawalRequest.update({
          where: { id: wd.id },
          data: {
            status: WithdrawalStatus.APPROVED,
            approvedAt: new Date(),
            processedByAdminId: req.user!.userId,
          },
        });

        await recordAuditLog(tx, {
          req,
          action: 'WITHDRAWAL_APPROVED',
          resourceType: 'withdrawal_request',
          resourceId: wd.id,
          afterJson: { requestNumber: wd.requestNumber, amountMinor: wd.amountMinor, status: nextWd.status },
        });

        return nextWd;
      }, DEFAULT_TX_OPTIONS);

      res.json({ success: true, withdrawal: updated });
    } catch (error) {
      next(error);
    }
  }
);

/** POST /api/admin/partners/withdrawals/:id/reject — Reject a PENDING or APPROVED request and release reserved wallet balance. */
router.post(
  '/withdrawals/:id/reject',
  requirePermission('finance.refunds'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      if (!UUID_REGEX.test(id)) {
        return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid withdrawal ID' });
      }
      const body = rejectWithdrawalSchema.parse(req.body);

      const updated = await prisma.$transaction(async (tx) => {
        const wd = await tx.withdrawalRequest.findUnique({ where: { id } });
        if (!wd) {
          throw new DomainError(404, 'NOT_FOUND', 'Withdrawal request not found');
        }

        const lockedProfile = await lockPartnerForUpdate(tx, wd.partnerId);
        if (wd.status !== WithdrawalStatus.PENDING && wd.status !== WithdrawalStatus.APPROVED) {
          throw new DomainError(
            409,
            'INVALID_WITHDRAWAL_STATE',
            `Cannot reject request in status ${wd.status}`
          );
        }

        const releaseAmount = Math.min(lockedProfile.walletPendingReserveMinor, wd.amountMinor);
        const updatedProfile = await tx.partnerProfile.update({
          where: { id: lockedProfile.id },
          data: {
            walletPendingReserveMinor: lockedProfile.walletPendingReserveMinor - releaseAmount,
            walletAvailableMinor: lockedProfile.walletAvailableMinor + releaseAmount,
          },
        });

        const nextWd = await tx.withdrawalRequest.update({
          where: { id: wd.id },
          data: {
            status: WithdrawalStatus.REJECTED,
            rejectedAt: new Date(),
            rejectionReason: body.reason,
            processedByAdminId: req.user!.userId,
          },
        });

        await tx.partnerWalletLedger.create({
          data: {
            partnerId: lockedProfile.id,
            entryType: WalletLedgerType.WITHDRAWAL_RELEASE_REJECTED,
            amountMinor: releaseAmount,
            balanceAfterMinor: updatedProfile.walletAvailableMinor,
            currency: wd.currency,
            withdrawalId: wd.id,
            referenceLabel: wd.requestNumber,
            description: `Withdrawal ${wd.requestNumber} rejected (${body.reason}); balance returned to wallet`,
          },
        });

        await recordAuditLog(tx, {
          req,
          action: 'WITHDRAWAL_REJECTED',
          resourceType: 'withdrawal_request',
          resourceId: wd.id,
          afterJson: {
            requestNumber: wd.requestNumber,
            releasedAmountMinor: releaseAmount,
            reason: body.reason,
          },
        });

        return nextWd;
      }, DEFAULT_TX_OPTIONS);

      res.json({ success: true, withdrawal: updated });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: error.errors[0]?.message || 'Validation failed',
          details: error.errors,
        });
      }
      next(error);
    }
  }
);

/** POST /api/admin/partners/withdrawals/:id/mark-paid — Record manual GPay UTR & notes and settle payout as PAID. */
router.post(
  '/withdrawals/:id/mark-paid',
  requirePermission('finance.refunds'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      if (!UUID_REGEX.test(id)) {
        return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid withdrawal ID' });
      }
      const body = markPaidWithdrawalSchema.parse(req.body);
      const now = new Date();

      const result = await prisma.$transaction(async (tx) => {
        const wd = await tx.withdrawalRequest.findUnique({ where: { id } });
        if (!wd) {
          throw new DomainError(404, 'NOT_FOUND', 'Withdrawal request not found');
        }

        const lockedProfile = await lockPartnerForUpdate(tx, wd.partnerId);
        if (wd.status !== WithdrawalStatus.PENDING && wd.status !== WithdrawalStatus.APPROVED) {
          throw new DomainError(
            409,
            'INVALID_WITHDRAWAL_STATE',
            `Cannot mark request paid from status ${wd.status}`
          );
        }

        const settleReserve = Math.min(lockedProfile.walletPendingReserveMinor, wd.amountMinor);
        const updatedProfile = await tx.partnerProfile.update({
          where: { id: lockedProfile.id },
          data: {
            walletPendingReserveMinor: lockedProfile.walletPendingReserveMinor - settleReserve,
            walletPaidOutMinor: lockedProfile.walletPaidOutMinor + wd.amountMinor,
          },
          include: {
            user: { select: { name: true, email: true } },
          },
        });

        const nextWd = await tx.withdrawalRequest.update({
          where: { id: wd.id },
          data: {
            status: WithdrawalStatus.PAID,
            utrReference: body.utrReference,
            paymentNotes: body.paymentNotes || null,
            approvedAt: wd.approvedAt ?? now,
            paidAt: now,
            processedByAdminId: req.user!.userId,
          },
        });

        await tx.partnerWalletLedger.create({
          data: {
            partnerId: lockedProfile.id,
            entryType: WalletLedgerType.WITHDRAWAL_PAID_DEBIT,
            amountMinor: -wd.amountMinor,
            balanceAfterMinor: updatedProfile.walletAvailableMinor,
            currency: wd.currency,
            withdrawalId: wd.id,
            referenceLabel: body.utrReference,
            description: `Payout ${wd.requestNumber} paid via GPay/UPI to ${wd.upiId} (UTR: ${body.utrReference})`,
          },
        });

        await recordAuditLog(tx, {
          req,
          action: 'WITHDRAWAL_MARKED_PAID',
          resourceType: 'withdrawal_request',
          resourceId: wd.id,
          afterJson: {
            requestNumber: wd.requestNumber,
            amountMinor: wd.amountMinor,
            upiId: wd.upiId,
            utrReference: body.utrReference,
            paymentNotes: body.paymentNotes || null,
          },
        });

        return {
          withdrawal: nextWd,
          partnerEmail: updatedProfile.user.email,
          partnerName: updatedProfile.user.name,
        };
      }, DEFAULT_TX_OPTIONS);

      if (isEmailDeliveryConfigured() || process.env.NODE_ENV !== 'production') {
        try {
          await sendPartnerPayoutPaidEmail({
            to: result.partnerEmail,
            partnerName: result.partnerName,
            requestNumber: result.withdrawal.requestNumber,
            amountFormatted: formatMinorCurrency(
              result.withdrawal.amountMinor,
              (result.withdrawal.currency || 'INR') as SupportedCurrency
            ),
            upiId: result.withdrawal.upiId,
            utrReference: body.utrReference,
            paymentNotes: body.paymentNotes,
          });
        } catch (err) {
          console.warn('[Partner Payout Email] Notification failed gracefully:', err);
        }
      }

      res.json({ success: true, withdrawal: result.withdrawal });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: error.errors[0]?.message || 'Validation failed',
          details: error.errors,
        });
      }
      next(error);
    }
  }
);

/** GET /api/admin/partners/notifications — Recent Admin Email & WhatsApp alert feed. */
router.get(
  '/notifications',
  requirePermission('campaigns.manage'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const notifications = await prisma.adminNotificationLog.findMany({
        take: 100,
        orderBy: { createdAt: 'desc' },
      });
      res.json({ notifications });
    } catch (error) {
      next(error);
    }
  }
);

/** GET /api/admin/partners/:id — Detailed Partner profile, recent referral sales, withdrawals, and wallet ledger. */
router.get(
  '/:id',
  requirePermission('campaigns.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      if (!UUID_REGEX.test(id)) {
        return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid partner ID' });
      }

      const profile = await prisma.partnerProfile.findUnique({
        where: { id },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              status: true,
              lastLoginAt: true,
              createdAt: true,
            },
          },
          couponCode: {
            select: {
              id: true,
              code: true,
              isActive: true,
              currentUses: true,
              reservedUses: true,
            },
          },
          commissions: {
            orderBy: { createdAt: 'desc' },
            take: 50,
            include: {
              order: { select: { orderNumber: true, status: true, paidAt: true, createdAt: true } },
            },
          },
          withdrawalRequests: {
            orderBy: { createdAt: 'desc' },
            take: 50,
            include: {
              processedByAdmin: { select: { name: true, email: true } },
            },
          },
          walletLedger: {
            orderBy: { createdAt: 'desc' },
            take: 60,
          },
        },
      });

      if (!profile) {
        return res.status(404).json({ error: 'PARTNER_NOT_FOUND', message: 'Partner profile not found' });
      }

      res.json({
        partner: {
          id: profile.id,
          userId: profile.userId,
          name: profile.user.name,
          email: profile.user.email,
          phone: profile.user.phone,
          userStatus: profile.user.status,
          lastLoginAt: profile.user.lastLoginAt,
          promoCode: profile.promoCode,
          couponActive: profile.couponCode.isActive,
          discountBps: profile.discountBps,
          commissionBps: profile.commissionBps,
          status: profile.status,
          upiId: profile.upiId,
          socialHandle: profile.socialHandle,
          notes: profile.notes,
          walletAvailableMinor: profile.walletAvailableMinor,
          walletPendingReserveMinor: profile.walletPendingReserveMinor,
          walletPaidOutMinor: profile.walletPaidOutMinor,
          totalEarnedMinor: profile.totalEarnedMinor,
          createdAt: profile.createdAt,
        },
        commissions: profile.commissions.map((c) => ({
          id: c.id,
          orderNumber: c.order.orderNumber,
          orderStatus: c.order.status,
          promoCode: c.promoCodeSnapshot,
          customerName: c.customerNameSnapshot,
          customerEmail: c.customerEmailSnapshot,
          templateName: c.templateNameSnapshot,
          currency: c.currency,
          originalAmountMinor: c.originalAmountMinor,
          discountAmountMinor: c.discountAmountMinor,
          finalPaidMinor: c.finalPaidMinor,
          commissionAmountMinor: c.commissionAmountMinor,
          commissionStatus: c.status,
          orderDate: c.order.paidAt || c.order.createdAt,
        })),
        withdrawals: profile.withdrawalRequests,
        walletLedger: profile.walletLedger,
      });
    } catch (error) {
      next(error);
    }
  }
);

/** PUT /api/admin/partners/:id — Update partner details, promo code, rates, password, and status. */
router.put(
  '/:id',
  requirePermission('campaigns.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      if (!UUID_REGEX.test(id)) {
        return res.status(400).json({ error: 'INVALID_ID', message: 'Invalid partner ID' });
      }
      const body = updatePartnerSchema.parse(req.body);
      const nextPasswordHash = body.password ? await bcrypt.hash(body.password, 12) : undefined;

      const updated = await prisma.$transaction(async (tx) => {
        const existing = await lockPartnerForUpdate(tx, id);
        if (body.promoCode && body.promoCode !== existing.promoCode) {
          const conflict = await tx.couponCode.findUnique({ where: { code: body.promoCode } });
          if (conflict && conflict.id !== existing.couponCodeId) {
            throw new DomainError(
              409,
              'PROMO_CODE_EXISTS',
              `Promo code "${body.promoCode}" is already used by another coupon or partner.`
            );
          }
        }

        const nextStatus = body.status ?? existing.status;
        const nextPromoCode = body.promoCode ?? existing.promoCode;
        const nextDiscountBps = body.discountBps ?? existing.discountBps;
        const nextCommissionBps = body.commissionBps ?? existing.commissionBps;
        const nextUpi =
          body.upiId !== undefined
            ? body.upiId && body.upiId.trim()
              ? body.upiId.trim().toLowerCase()
              : null
            : existing.upiId;

        await tx.couponCode.update({
          where: { id: existing.couponCodeId },
          data: {
            code: nextPromoCode,
            discountValue: nextDiscountBps,
            isActive: nextStatus === PartnerStatus.ACTIVE,
            ...(body.name !== undefined ? { description: `Partner referral promo for ${body.name}` } : {}),
          },
        });

        if (
          body.name !== undefined ||
          body.phone !== undefined ||
          body.status !== undefined ||
          nextPasswordHash !== undefined
        ) {
          await tx.user.update({
            where: { id: existing.userId },
            data: {
              ...(body.name !== undefined ? { name: body.name } : {}),
              ...(body.phone !== undefined ? { phone: body.phone || null } : {}),
              ...(body.status !== undefined
                ? {
                    status:
                      body.status === PartnerStatus.SUSPENDED
                        ? UserStatus.SUSPENDED
                        : UserStatus.ACTIVE,
                  }
                : {}),
              ...(nextPasswordHash ? { passwordHash: nextPasswordHash } : {}),
            },
          });
        }

        const profile = await tx.partnerProfile.update({
          where: { id: existing.id },
          data: {
            promoCode: nextPromoCode,
            discountBps: nextDiscountBps,
            commissionBps: nextCommissionBps,
            status: nextStatus,
            upiId: nextUpi,
            ...(body.socialHandle !== undefined ? { socialHandle: body.socialHandle || null } : {}),
            ...(body.notes !== undefined ? { notes: body.notes || null } : {}),
          },
          include: {
            user: { select: { id: true, name: true, email: true, phone: true, status: true } },
          },
        });

        await recordAuditLog(tx, {
          req,
          action: 'PARTNER_UPDATED',
          resourceType: 'partner_profile',
          resourceId: profile.id,
          beforeJson: {
            promoCode: existing.promoCode,
            discountBps: existing.discountBps,
            commissionBps: existing.commissionBps,
            status: existing.status,
          },
          afterJson: {
            promoCode: profile.promoCode,
            discountBps: profile.discountBps,
            commissionBps: profile.commissionBps,
            status: profile.status,
          },
        });

        return profile;
      }, DEFAULT_TX_OPTIONS);

      res.json({
        success: true,
        partner: updated,
        message: 'Partner profile updated cleanly',
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: error.errors[0]?.message || 'Validation failed',
          details: error.errors,
        });
      }
      next(error);
    }
  }
);

export default router;

