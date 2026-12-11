import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import {
  WalletLedgerType,
  WithdrawalStatus,
} from '@prisma/client';
import {
  DEFAULT_MIN_WITHDRAWAL_MINOR,
  formatMinorCurrency,
  upiIdSchema,
} from '@invitehub/shared';
import { prisma } from '../lib/prisma';
import { requirePartnerRole } from '../middleware/auth';
import {
  DEFAULT_TX_OPTIONS,
  DbClient,
  lockPartnerForUpdate,
} from '../modules/common/locks';
import { DomainError } from '../modules/common/errors';
import { recordAuditLog } from '../modules/common/audit';
import { notifyAdminOfWithdrawalRequest } from '../lib/adminNotifications';

const router = Router();

// Enforce strict Partner-only access across EVERY /api/partner/* route
router.use(requirePartnerRole);

const updateProfileSchema = z.object({
  upiId: upiIdSchema,
  phone: z.string().trim().max(32).nullable().optional(),
  socialHandle: z.string().trim().max(160).nullable().optional(),
});

const requestWithdrawalSchema = z.object({
  amountMinor: z.number().int().positive('Withdrawal amount must be greater than zero'),
  upiId: upiIdSchema,
});

async function resolveMinWithdrawalMinor(db: DbClient): Promise<number> {
  const row = await db.platformSetting.findFirst({
    where: { key: { in: ['partner.min_withdrawal_minor', 'influencer.min_withdrawal_minor'] } },
    orderBy: { key: 'desc' },
    select: { valueJson: true },
  });
  if (typeof row?.valueJson === 'number' && Number.isFinite(row.valueJson) && row.valueJson > 0) {
    return row.valueJson;
  }
  return DEFAULT_MIN_WITHDRAWAL_MINOR;
}

/** GET /api/partner/dashboard — Complete partner metrics, sales history, withdrawals, and ledger. */
router.get('/dashboard', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const profile = await prisma.partnerProfile.findUnique({
      where: { userId },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true, createdAt: true } },
        commissions: {
          orderBy: { createdAt: 'desc' },
          take: 100,
          include: {
            order: { select: { orderNumber: true, status: true, paidAt: true, createdAt: true } },
          },
        },
        withdrawalRequests: {
          orderBy: { createdAt: 'desc' },
          take: 100,
        },
        walletLedger: {
          orderBy: { createdAt: 'desc' },
          take: 120,
        },
      },
    });

    if (!profile) {
      return res.status(404).json({
        error: 'PARTNER_PROFILE_NOT_FOUND',
        message: 'Partner profile not initialized for this account.',
      });
    }

    const minWithdrawalMinor = await resolveMinWithdrawalMinor(prisma);

    const settledCommissions = profile.commissions.filter((c) => c.status === 'CREDITED');
    const pendingCommissions = profile.commissions.filter((c) => c.status === 'PENDING');

    const totalSalesMinor = settledCommissions.reduce((sum, c) => sum + c.finalPaidMinor, 0);
    const totalOrders = settledCommissions.length;
    const pendingCommissionMinor = pendingCommissions.reduce(
      (sum, c) => sum + c.commissionAmountMinor,
      0
    );

    res.json({
      profile: {
        id: profile.id,
        name: profile.user.name,
        email: profile.user.email,
        phone: profile.user.phone,
        promoCode: profile.promoCode,
        discountBps: profile.discountBps,
        discountPercent: Number((profile.discountBps / 100).toFixed(2)),
        commissionBps: profile.commissionBps,
        commissionPercent: Number((profile.commissionBps / 100).toFixed(2)),
        status: profile.status,
        upiId: profile.upiId,
        socialHandle: profile.socialHandle,
        createdAt: profile.createdAt,
      },
      metrics: {
        currency: 'INR',
        totalSalesMinor,
        totalOrders,
        totalCommissionEarnedMinor: profile.totalEarnedMinor,
        availableBalanceMinor: profile.walletAvailableMinor,
        pendingCommissionMinor,
        pendingWithdrawalMinor: profile.walletPendingReserveMinor,
        paidCommissionMinor: profile.walletPaidOutMinor,
        minWithdrawalMinor,
      },
      commissions: profile.commissions.map((c) => ({
        id: c.id,
        orderNumber: c.order.orderNumber,
        orderStatus: c.order.status,
        promoCode: c.promoCodeSnapshot,
        customerName: c.customerNameSnapshot,
        templateName: c.templateNameSnapshot,
        currency: c.currency,
        originalAmountMinor: c.originalAmountMinor,
        discountAmountMinor: c.discountAmountMinor,
        finalPaidMinor: c.finalPaidMinor,
        commissionBps: c.commissionBpsSnapshot,
        commissionAmountMinor: c.commissionAmountMinor,
        status: c.status,
        orderDate: c.order.paidAt || c.order.createdAt,
        creditedAt: c.creditedAt,
      })),
      withdrawals: profile.withdrawalRequests.map((w) => ({
        id: w.id,
        requestNumber: w.requestNumber,
        amountMinor: w.amountMinor,
        currency: w.currency,
        upiId: w.upiId,
        status: w.status,
        utrReference: w.utrReference,
        paymentNotes: w.paymentNotes,
        rejectionReason: w.rejectionReason,
        approvedAt: w.approvedAt,
        paidAt: w.paidAt,
        rejectedAt: w.rejectedAt,
        createdAt: w.createdAt,
      })),
      walletLedger: profile.walletLedger.map((entry) => ({
        id: entry.id,
        entryType: entry.entryType,
        amountMinor: entry.amountMinor,
        balanceAfterMinor: entry.balanceAfterMinor,
        currency: entry.currency,
        referenceLabel: entry.referenceLabel,
        description: entry.description,
        createdAt: entry.createdAt,
      })),
    });
  } catch (error) {
    next(error);
  }
});

/** PUT /api/partner/profile — Save verified UPI ID and partner contact info. */
router.put('/profile', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = updateProfileSchema.parse(req.body);
    const userId = req.user!.userId;

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.partnerProfile.findUnique({ where: { userId } });
      if (!existing) {
        throw new DomainError(404, 'PARTNER_PROFILE_NOT_FOUND', 'Partner profile not found');
      }

      if (body.phone !== undefined) {
        await tx.user.update({
          where: { id: userId },
          data: { phone: body.phone || null },
        });
      }

      const nextProfile = await tx.partnerProfile.update({
        where: { id: existing.id },
        data: {
          upiId: body.upiId,
          ...(body.socialHandle !== undefined ? { socialHandle: body.socialHandle || null } : {}),
        },
      });

      await recordAuditLog(tx, {
        req,
        action: 'PARTNER_UPI_UPDATED',
        resourceType: 'partner_profile',
        resourceId: existing.id,
        afterJson: { upiId: body.upiId, socialHandle: nextProfile.socialHandle },
      });

      return nextProfile;
    }, DEFAULT_TX_OPTIONS);

    res.json({
      success: true,
      upiId: updated.upiId,
      socialHandle: updated.socialHandle,
      message: 'UPI & payout profile verified and saved',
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
});

/** POST /api/partner/withdrawals — Atomically reserve available wallet balance and submit withdrawal request. */
router.post('/withdrawals', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = requestWithdrawalSchema.parse(req.body);
    const userId = req.user!.userId;
    const now = new Date();

    const txResult = await prisma.$transaction(async (tx) => {
      const lookup = await tx.partnerProfile.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!lookup) {
        throw new DomainError(404, 'PARTNER_PROFILE_NOT_FOUND', 'Partner profile not found');
      }

      const lockedProfile = await lockPartnerForUpdate(tx, lookup.id);
      if (lockedProfile.status === 'SUSPENDED') {
        throw new DomainError(403, 'PARTNER_SUSPENDED', 'Suspended accounts cannot request payouts');
      }

      const minWithdrawalMinor = await resolveMinWithdrawalMinor(tx);

      if (body.amountMinor < minWithdrawalMinor) {
        throw new DomainError(
          400,
          'BELOW_MINIMUM_WITHDRAWAL',
          `Minimum withdrawal amount is ${formatMinorCurrency(minWithdrawalMinor, 'INR')}.`
        );
      }

      if (body.amountMinor > lockedProfile.walletAvailableMinor) {
        throw new DomainError(
          409,
          'INSUFFICIENT_WALLET_BALANCE',
          `Requested amount (${formatMinorCurrency(body.amountMinor, 'INR')}) exceeds your available wallet balance (${formatMinorCurrency(lockedProfile.walletAvailableMinor, 'INR')}).`
        );
      }

      const requestNumber = `WD-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

      const updatedProfile = await tx.partnerProfile.update({
        where: { id: lockedProfile.id },
        data: {
          upiId: body.upiId,
          walletAvailableMinor: lockedProfile.walletAvailableMinor - body.amountMinor,
          walletPendingReserveMinor: lockedProfile.walletPendingReserveMinor + body.amountMinor,
        },
        include: {
          user: { select: { name: true, email: true } },
        },
      });

      const withdrawal = await tx.withdrawalRequest.create({
        data: {
          requestNumber,
          partnerId: lockedProfile.id,
          amountMinor: body.amountMinor,
          currency: 'INR',
          upiId: body.upiId,
          status: WithdrawalStatus.PENDING,
        },
      });

      await tx.partnerWalletLedger.create({
        data: {
          partnerId: lockedProfile.id,
          entryType: WalletLedgerType.WITHDRAWAL_RESERVE,
          amountMinor: -body.amountMinor,
          balanceAfterMinor: updatedProfile.walletAvailableMinor,
          currency: 'INR',
          withdrawalId: withdrawal.id,
          referenceLabel: requestNumber,
          description: `Withdrawal request ${requestNumber} (${formatMinorCurrency(body.amountMinor, 'INR')} to ${body.upiId}) reserved`,
        },
      });

      await recordAuditLog(tx, {
        req,
        action: 'WITHDRAWAL_REQUESTED',
        resourceType: 'withdrawal_request',
        resourceId: withdrawal.id,
        afterJson: {
          requestNumber,
          amountMinor: body.amountMinor,
          upiId: body.upiId,
          remainingAvailableMinor: updatedProfile.walletAvailableMinor,
        },
      });

      return {
        withdrawal,
        partnerName: updatedProfile.user.name,
        partnerEmail: updatedProfile.user.email,
        promoCode: updatedProfile.promoCode,
      };
    }, DEFAULT_TX_OPTIONS);

    try {
      await notifyAdminOfWithdrawalRequest(prisma, {
        withdrawalId: txResult.withdrawal.id,
        requestNumber: txResult.withdrawal.requestNumber,
        partnerName: txResult.partnerName,
        partnerEmail: txResult.partnerEmail,
        promoCode: txResult.promoCode,
        upiId: txResult.withdrawal.upiId,
        amountMinor: txResult.withdrawal.amountMinor,
        currency: txResult.withdrawal.currency,
        createdAt: txResult.withdrawal.createdAt || now,
      });
    } catch (notifErr) {
      console.warn('[Withdrawal Admin Alert] Failed gracefully:', notifErr);
    }

    res.status(201).json({
      success: true,
      withdrawal: txResult.withdrawal,
      message: `Withdrawal request ${txResult.withdrawal.requestNumber} submitted cleanly for Admin GPay processing.`,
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
});

export default router;

