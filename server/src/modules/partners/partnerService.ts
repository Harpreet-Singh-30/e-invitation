import {
  CommissionStatus,
  Prisma,
  WalletLedgerType,
} from '@prisma/client';
import { lockPartnerForUpdate } from '../common/locks';
import type { PartnerSaleNotificationInput } from '../../lib/adminNotifications';

/**
 * Create a `PENDING` referral commission record inside the checkout transaction when an
 * order uses a promo code owned by an active partner (with unique `orderId` protection).
 */
export async function recordPendingCommissionForOrder(
  tx: Prisma.TransactionClient,
  input: {
    orderId: string;
    orderStatus: string;
    couponId: string;
    customerUserId: string;
    templateId: string;
    templateName: string;
    currency: string;
    originalAmountMinor: number;
    discountAmountMinor: number;
    finalPaidMinor: number;
  }
): Promise<string | null> {
  if (!(tx as any).partnerProfile || !(tx as any).partnerCommission) {
    return null;
  }

  const partner = await tx.partnerProfile.findUnique({
    where: { couponCodeId: input.couponId },
    select: {
      id: true,
      userId: true,
      promoCode: true,
      discountBps: true,
      commissionBps: true,
      status: true,
    },
  });

  if (!partner || partner.status !== 'ACTIVE' || partner.userId === input.customerUserId) {
    return null;
  }

  const existing = await tx.partnerCommission.findUnique({
    where: { orderId: input.orderId },
    select: { id: true },
  });
  if (existing) {
    return existing.id;
  }

  const customer = await tx.user.findUnique({
    where: { id: input.customerUserId },
    select: { name: true, email: true, phone: true },
  });
  if (!customer) {
    return null;
  }

  const commissionAmountMinor =
    input.finalPaidMinor > 0
      ? Math.max(0, Math.round((input.finalPaidMinor * partner.commissionBps) / 10000))
      : 0;

  const created = await tx.partnerCommission.create({
    data: {
      partnerId: partner.id,
      orderId: input.orderId,
      promoCodeSnapshot: partner.promoCode,
      customerUserId: input.customerUserId,
      customerNameSnapshot: customer.name,
      customerEmailSnapshot: customer.email,
      customerPhoneSnapshot: customer.phone ?? null,
      templateId: input.templateId,
      templateNameSnapshot: input.templateName,
      currency: input.currency,
      originalAmountMinor: input.originalAmountMinor,
      discountBpsSnapshot: partner.discountBps,
      discountAmountMinor: input.discountAmountMinor,
      finalPaidMinor: input.finalPaidMinor,
      commissionBpsSnapshot: partner.commissionBps,
      commissionAmountMinor,
      status: CommissionStatus.PENDING,
      orderStatusSnapshot: input.orderStatus,
    },
  });

  return created.id;
}

/**
 * Idempotently credit a partner's wallet when a referred checkout order settles as `PAID`.
 * Acquires an exclusive `FOR UPDATE` row lock on `PartnerProfile`, transitions commission
 * from `PENDING -> CREDITED`, increments balances, and writes an immutable wallet ledger entry.
 */
export async function creditCommissionOnSettledOrder(
  tx: Prisma.TransactionClient,
  input: {
    orderId: string;
    orderNumber: string;
    now: Date;
  }
): Promise<PartnerSaleNotificationInput | null> {
  if (!(tx as any).partnerCommission || !(tx as any).partnerProfile || !(tx as any).partnerWalletLedger) {
    return null;
  }

  const commission = await tx.partnerCommission.findUnique({
    where: { orderId: input.orderId },
    include: {
      partner: {
        include: { user: { select: { name: true } } },
      },
    },
  });

  // Strict idempotency & duplicate-credit prevention
  if (!commission || commission.status !== CommissionStatus.PENDING) {
    return null;
  }

  const lockedProfile = await lockPartnerForUpdate(tx, commission.partnerId);

  const creditedAmount = Math.max(0, commission.commissionAmountMinor);
  const updatedProfile = await tx.partnerProfile.update({
    where: { id: lockedProfile.id },
    data: {
      walletAvailableMinor: lockedProfile.walletAvailableMinor + creditedAmount,
      totalEarnedMinor: lockedProfile.totalEarnedMinor + creditedAmount,
    },
  });

  await tx.partnerCommission.update({
    where: { id: commission.id },
    data: {
      status: CommissionStatus.CREDITED,
      orderStatusSnapshot: 'PAID',
      creditedAt: input.now,
    },
  });

  if (creditedAmount > 0) {
    await tx.partnerWalletLedger.create({
      data: {
        partnerId: lockedProfile.id,
        entryType: WalletLedgerType.COMMISSION_CREDIT,
        amountMinor: creditedAmount,
        balanceAfterMinor: updatedProfile.walletAvailableMinor,
        currency: commission.currency,
        commissionId: commission.id,
        referenceLabel: input.orderNumber,
        description: `${(commission.commissionBpsSnapshot / 100).toFixed(0)}% commission credited from order ${input.orderNumber} (${commission.promoCodeSnapshot})`,
      },
    });
  }

  return {
    commissionId: commission.id,
    orderNumber: input.orderNumber,
    partnerName: commission.partner.user.name,
    promoCode: commission.promoCodeSnapshot,
    customerName: commission.customerNameSnapshot,
    customerEmail: commission.customerEmailSnapshot,
    customerPhone: commission.customerPhoneSnapshot,
    templateName: commission.templateNameSnapshot,
    currency: commission.currency,
    originalAmountMinor: commission.originalAmountMinor,
    discountAmountMinor: commission.discountAmountMinor,
    finalPaidMinor: commission.finalPaidMinor,
    commissionBps: commission.commissionBpsSnapshot,
    commissionAmountMinor: creditedAmount,
    paidAt: input.now,
    transactionStatus: 'PAID',
  };
}

/**
 * Mark an un-credited `PENDING` referral commission as `REVERSED` if checkout expires/cancels.
 */
export async function reversePendingCommissionForOrder(
  tx: Prisma.TransactionClient,
  orderId: string,
  nextOrderStatus: string
): Promise<void> {
  if (!(tx as any).partnerCommission) {
    return;
  }

  await tx.partnerCommission.updateMany({
    where: {
      orderId,
      status: CommissionStatus.PENDING,
    },
    data: {
      status: CommissionStatus.REVERSED,
      orderStatusSnapshot: nextOrderStatus,
      reversedAt: new Date(),
    },
  });
}

/**
 * Reverse credited partner commission safely when a paid referral order is refunded or lost to chargeback.
 */
export async function reverseCreditedCommissionOnRefund(
  tx: Prisma.TransactionClient,
  input: {
    orderId: string;
    orderNumber: string;
    nextOrderStatus: string;
    reason: string;
    now: Date;
  }
): Promise<void> {
  if (!(tx as any).partnerCommission || !(tx as any).partnerProfile || !(tx as any).partnerWalletLedger) {
    return;
  }

  const commission = await tx.partnerCommission.findUnique({
    where: { orderId: input.orderId },
  });
  if (!commission || commission.status !== CommissionStatus.CREDITED) {
    return;
  }

  const lockedProfile = await lockPartnerForUpdate(tx, commission.partnerId);
  const debitAmount = Math.min(lockedProfile.walletAvailableMinor, commission.commissionAmountMinor);

  const updatedProfile = await tx.partnerProfile.update({
    where: { id: lockedProfile.id },
    data: {
      walletAvailableMinor: lockedProfile.walletAvailableMinor - debitAmount,
      totalEarnedMinor: Math.max(0, lockedProfile.totalEarnedMinor - commission.commissionAmountMinor),
    },
  });

  await tx.partnerCommission.update({
    where: { id: commission.id },
    data: {
      status: CommissionStatus.REVERSED,
      orderStatusSnapshot: input.nextOrderStatus,
      reversedAt: input.now,
    },
  });

  if (debitAmount > 0) {
    await tx.partnerWalletLedger.create({
      data: {
        partnerId: lockedProfile.id,
        entryType: WalletLedgerType.COMMISSION_REVERSAL,
        amountMinor: -debitAmount,
        balanceAfterMinor: updatedProfile.walletAvailableMinor,
        currency: commission.currency,
        commissionId: commission.id,
        referenceLabel: input.orderNumber,
        description: `Commission reversed for ${input.orderNumber} (${input.reason})`,
      },
    });
  }
}

