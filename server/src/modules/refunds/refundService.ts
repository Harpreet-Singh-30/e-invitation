import {
  CreditLotStatus,
  CreditTxType,
  OrderStatus,
  PaymentStatus,
  Prisma,
  PrismaClient,
  RefundScope,
  RefundStatus,
  TaxMode,
} from '@prisma/client';
import { DomainError } from '../common/errors';
import {
  DEFAULT_TX_OPTIONS,
  lockCreditAccountForUpdate,
  lockInvitationForUpdate,
  lockOrderForUpdate,
  lockPaymentForUpdate,
} from '../common/locks';
import { releaseCreditReservation } from '../credits/creditLedger';
import { releasePromoAndCouponReservations } from '../checkout/reservationCleanup';
import { reEvaluateAccountEntitlements } from '../entitlements/entitlementService';
import { reverseCreditedCommissionOnRefund } from '../influencers/influencerService';

async function cancelOpenReservationsOnAccount(tx: Prisma.TransactionClient, creditAccountId: string) {
  const activeReservations = await tx.creditReservation.findMany({
    where: { creditAccountId, status: 'ACTIVE' },
    select: { id: true, orderId: true },
  });
  for (const res of activeReservations) {
    await releaseCreditReservation(tx, { creditReservationId: res.id, nextStatus: 'RELEASED' });
    await releasePromoAndCouponReservations(tx, res.orderId, 'RELEASED');
    await tx.order.updateMany({
      where: { id: res.orderId, status: { in: [OrderStatus.PENDING, OrderStatus.AWAITING_PAYMENT] } },
      data: { status: OrderStatus.CANCELLED },
    });
  }
}

async function collectDownstreamLotIdsBfs(
  tx: Prisma.TransactionClient,
  startLotId: string
): Promise<string[]> {
  const visited = new Set<string>([startLotId]);
  const queue = [startLotId];

  while (queue.length > 0) {
    const current = queue.shift()!;
    const children = await tx.creditLotLineage.findMany({
      where: { parentLotId: current },
      select: { childLotId: true },
    });
    for (const edge of children) {
      if (!visited.has(edge.childLotId)) {
        visited.add(edge.childLotId);
        queue.push(edge.childLotId);
      }
    }
  }
  return Array.from(visited);
}

/**
 * Reserve and create an idempotent Refund request against a settled Payment.
 * Guarantees `refundedTotalMinor + refundPendingMinor <= amountMinor` and proportional closing GST credit notes.
 */
export async function initiateRefund(
  prisma: PrismaClient,
  input: {
    paymentId: string;
    amountMinor: number;
    refundScope: Exclude<RefundScope, 'LATE_CAPTURE_AUTO_REFUND'>;
    reason: string;
    idempotencyKey: string;
    initiatedByAdminId?: string | null;
  }
) {
  if (!Number.isInteger(input.amountMinor) || input.amountMinor <= 0) {
    throw new DomainError(400, 'INVALID_REFUND_AMOUNT', 'Refund amount must be a positive integer in minor units');
  }

  const existingIdem = await prisma.refund.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });
  if (existingIdem) {
    return { refund: existingIdem, idempotentReplay: true };
  }

  const paymentMeta = await prisma.payment.findUnique({
    where: { id: input.paymentId },
    include: { order: { select: { invitationId: true, currency: true } } },
  });
  if (!paymentMeta) {
    throw new DomainError(404, 'PAYMENT_NOT_FOUND', 'Payment not found');
  }

  return prisma.$transaction(async (tx) => {
    await lockCreditAccountForUpdate(tx, paymentMeta.order.invitationId, paymentMeta.order.currency);
    await lockInvitationForUpdate(tx, paymentMeta.order.invitationId);
    const order = await lockOrderForUpdate(tx, paymentMeta.orderId);
    const payment = await lockPaymentForUpdate(tx, input.paymentId);

    if (!payment.wasAppliedToOrder) {
      throw new DomainError(409, 'PAYMENT_NOT_APPLIED', 'Cannot initiate manual refund against an unapplied payment');
    }
    if (
      payment.status !== PaymentStatus.CAPTURED &&
      payment.status !== PaymentStatus.PARTIALLY_REFUNDED
    ) {
      throw new DomainError(409, 'INVALID_PAYMENT_STATE', `Cannot refund payment in status ${payment.status}`);
    }

    const remainingRefundable = payment.amountMinor - (payment.refundedTotalMinor + payment.refundPendingMinor);
    if (input.amountMinor > remainingRefundable) {
      throw new DomainError(
        409,
        'REFUND_EXCEEDS_REMAINING',
        `Requested refund (${input.amountMinor}) exceeds remaining refundable (${remainingRefundable})`
      );
    }

    const activePriorRefunds = await tx.refund.findMany({
      where: { paymentId: payment.id, status: { not: RefundStatus.FAILED } },
      select: { taxCreditNoteMinor: true, feeRefundMinor: true, taxRefundMinor: true },
    });
    const priorTaxCn = activePriorRefunds.reduce((s, r) => s + r.taxCreditNoteMinor, 0);
    const priorFee = activePriorRefunds.reduce((s, r) => s + r.feeRefundMinor, 0);
    const priorTaxRef = activePriorRefunds.reduce((s, r) => s + r.taxRefundMinor, 0);

    const isClosingFullRefund = input.amountMinor === remainingRefundable;
    const taxCreditNoteMinor = isClosingFullRefund
      ? payment.taxInvoiceMinor - priorTaxCn
      : Math.min(
          payment.taxInvoiceMinor - priorTaxCn,
          Math.round((payment.taxInvoiceMinor * input.amountMinor) / payment.amountMinor)
        );

    const taxRefundMinor =
      payment.taxMode === TaxMode.TAX_EXCLUSIVE ? taxCreditNoteMinor : 0;

    // Switch-fee payment (feeMinor > 0, netCreditableMinor == 0) refunds feeRefundMinor rather than credit pool
    let feeRefundMinor = 0;
    let netCreditDebitMinor = 0;
    const afterTaxAmount = input.amountMinor - taxRefundMinor;
    const availableFeeToRefund = payment.feeMinor - priorFee;

    if (availableFeeToRefund > 0) {
      feeRefundMinor = Math.min(afterTaxAmount, availableFeeToRefund);
      netCreditDebitMinor = afterTaxAmount - feeRefundMinor;
    } else {
      netCreditDebitMinor = afterTaxAmount;
    }

    if (priorTaxRef + taxRefundMinor > payment.taxAddedMinor) {
      throw new DomainError(409, 'TAX_REFUND_OVERFLOW', 'Tax refund exceeds payment taxAddedMinor');
    }

    const refund = await tx.refund.create({
      data: {
        paymentId: payment.id,
        orderId: order.id,
        invitationId: order.invitationId,
        idempotencyKey: input.idempotencyKey,
        refundScope: input.refundScope,
        currency: payment.currency,
        taxMode: payment.taxMode,
        amountMinor: input.amountMinor,
        netCreditDebitMinor,
        taxRefundMinor,
        taxCreditNoteMinor,
        feeRefundMinor,
        unappliedCashRefundMinor: 0,
        reason: input.reason,
        status: RefundStatus.REQUESTED,
        initiatedByAdminId: input.initiatedByAdminId ?? null,
      },
    });

    await tx.payment.update({
      where: { id: payment.id },
      data: {
        refundPendingMinor: payment.refundPendingMinor + input.amountMinor,
      },
    });

    return { refund, idempotentReplay: false };
  }, DEFAULT_TX_OPTIONS);
}

/**
 * Settle a refund webhook (`SUCCEEDED` or `FAILED`).
 * Traces consolidated `PurchaseCreditLot` lineage cleanly and updates account balances + entitlement status.
 */
export async function settleRefundWebhook(
  prisma: PrismaClient,
  input: {
    refundId: string;
    gatewayRefundId?: string | null;
    succeeded: boolean;
    failureReason?: string | null;
    now?: Date;
  }
) {
  const refundMeta = await prisma.refund.findUnique({
    where: { id: input.refundId },
    select: { paymentId: true, orderId: true, invitationId: true, currency: true },
  });
  if (!refundMeta) {
    throw new DomainError(404, 'REFUND_NOT_FOUND', 'Refund not found');
  }

  return prisma.$transaction(async (tx) => {
    const now = input.now ?? new Date();
    const account = await lockCreditAccountForUpdate(tx, refundMeta.invitationId, refundMeta.currency);
    await lockInvitationForUpdate(tx, refundMeta.invitationId);
    const order = await lockOrderForUpdate(tx, refundMeta.orderId);
    const payment = await lockPaymentForUpdate(tx, refundMeta.paymentId);
    const refund = await tx.refund.findUniqueOrThrow({ where: { id: input.refundId } });

    if (refund.status === RefundStatus.SUCCEEDED || refund.status === RefundStatus.FAILED) {
      return { outcome: 'ALREADY_TERMINAL' as const, refundId: refund.id, status: refund.status };
    }

    if (!input.succeeded) {
      await tx.refund.update({
        where: { id: refund.id },
        data: {
          status: RefundStatus.FAILED,
          failureReason: input.failureReason || 'Gateway refund failed',
          processedAt: now,
        },
      });
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          refundPendingMinor: payment.refundPendingMinor - refund.amountMinor,
        },
      });
      return { outcome: 'FAILED' as const, refundId: refund.id };
    }

    // Succeeded refund settlement
    const nextPending = payment.refundPendingMinor - refund.amountMinor;
    const nextRefundedTotal = payment.refundedTotalMinor + refund.amountMinor;
    const nextPayStatus =
      nextRefundedTotal === payment.amountMinor
        ? PaymentStatus.REFUNDED
        : PaymentStatus.PARTIALLY_REFUNDED;

    await tx.refund.update({
      where: { id: refund.id },
      data: {
        status: RefundStatus.SUCCEEDED,
        gatewayRefundId: input.gatewayRefundId ?? refund.gatewayRefundId,
        processedAt: now,
      },
    });

    await tx.payment.update({
      where: { id: payment.id },
      data: {
        refundPendingMinor: nextPending,
        refundedTotalMinor: nextRefundedTotal,
        status: nextPayStatus,
      },
    });

    // Late-capture unapplied auto-refund touches NO lots, account totals, or order refunded totals
    if (refund.refundScope === RefundScope.LATE_CAPTURE_AUTO_REFUND || !payment.wasAppliedToOrder) {
      return { outcome: 'LATE_AUTO_REFUND_SETTLED' as const, refundId: refund.id };
    }

    const nextOrderStatus =
      nextRefundedTotal === order.totalPayableMinor
        ? OrderStatus.REFUNDED
        : OrderStatus.PARTIALLY_REFUNDED;

    await tx.order.update({
      where: { id: order.id },
      data: {
        refundedTotalMinor: nextRefundedTotal,
        status: nextOrderStatus,
      },
    });

    if (nextOrderStatus === OrderStatus.REFUNDED) {
      await reverseCreditedCommissionOnRefund(tx, {
        orderId: order.id,
        orderNumber: order.orderNumber || order.id,
        nextOrderStatus: 'REFUNDED',
        reason: refund.reason,
        now,
      });
    }

    if (refund.netCreditDebitMinor > 0) {
      const sourceLot = await tx.purchaseCreditLot.findUnique({
        where: { sourcePaymentId: payment.id },
      });
      if (!sourceLot) {
        throw new DomainError(409, 'SOURCE_LOT_MISSING', `Missing PurchaseCreditLot for payment ${payment.id}`);
      }

      if (sourceLot.cashRefundedLifetimeMinor + refund.netCreditDebitMinor > sourceLot.freshCashNetMinor) {
        throw new DomainError(
          409,
          'LOT_CASH_REFUND_OVERFLOW',
          'Cumulative net credit refund exceeds source lot fresh cash contribution'
        );
      }

      // Unlock any in-flight upgrade checkout reservation before debiting remaining pool
      await cancelOpenReservationsOnAccount(tx, account.id);

      const refreshedAcct = await tx.invitationCreditAccount.findUniqueOrThrow({
        where: { id: account.id },
      });

      const lineageLotIds = await collectDownstreamLotIdsBfs(tx, sourceLot.id);
      const candidateLots = await tx.purchaseCreditLot.findMany({
        where: {
          id: { in: lineageLotIds },
          remainingMinor: { gt: 0 },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      });

      let remainingDebit = refund.netCreditDebitMinor;
      let runningAvail = refreshedAcct.availableCreditMinor;

      await tx.purchaseCreditLot.update({
        where: { id: sourceLot.id },
        data: {
          cashRefundedLifetimeMinor: sourceLot.cashRefundedLifetimeMinor + refund.netCreditDebitMinor,
        },
      });

      for (const targetLot of candidateLots) {
        if (remainingDebit <= 0) break;
        const freshTarget = await tx.purchaseCreditLot.findUniqueOrThrow({ where: { id: targetLot.id } });
        const chunk = Math.min(freshTarget.remainingMinor, remainingDebit);
        if (chunk > 0) {
          const nextRem = freshTarget.remainingMinor - chunk;
          const nextRefOut = freshTarget.refundedOutMinor + chunk;
          const nextStatus =
            nextRem === 0 && freshTarget.reservedMinor === 0 && freshTarget.transferredOutMinor === 0
              ? CreditLotStatus.EXHAUSTED_REFUNDED
              : freshTarget.status;

          await tx.purchaseCreditLot.update({
            where: { id: freshTarget.id },
            data: {
              remainingMinor: nextRem,
              refundedOutMinor: nextRefOut,
              status: nextStatus,
            },
          });

          runningAvail -= chunk;
          remainingDebit -= chunk;

          await tx.creditTransaction.create({
            data: {
              creditAccountId: account.id,
              invitationId: order.invitationId,
              creditLotId: freshTarget.id,
              orderId: order.id,
              paymentId: payment.id,
              refundId: refund.id,
              txType: CreditTxType.REFUND_DEBIT,
              amountMinorDelta: -chunk,
              reservedDeltaMinor: 0,
              availableAfterMinor: runningAvail,
              reservedAfterMinor: refreshedAcct.reservedCreditMinor,
              currency: account.currency,
            },
          });
        }
      }

      if (remainingDebit !== 0) {
        throw new DomainError(409, 'REFUND_LOT_SHORTFALL', 'Downstream credit lots lacked sufficient balance to debit');
      }

      await tx.invitationCreditAccount.update({
        where: { id: account.id },
        data: {
          totalRefundedMinor: refreshedAcct.totalRefundedMinor + refund.netCreditDebitMinor,
          availableCreditMinor: runningAvail,
          version: { increment: 1 },
        },
      });
    }

    if (refund.refundScope === RefundScope.PRICE_ADJUSTMENT_REFUND) {
      const orderItemIds = order.items.map((i) => i.id);
      const matchingEnts = await tx.invitationEntitlement.findMany({
        where: { orderItemId: { in: orderItemIds } },
      });
      for (const ent of matchingEnts) {
        await tx.invitationEntitlement.update({
          where: { id: ent.id },
          data: {
            requiredBackingMinor: Math.max(0, ent.requiredBackingMinor - refund.amountMinor),
          },
        });
      }
    }

    const revokedFeeOrderItemIds =
      order.orderType === 'LATERAL_SWITCH_FEE' && refund.feeRefundMinor > 0
        ? order.items.map((i) => i.id)
        : [];

    await reEvaluateAccountEntitlements(tx, {
      invitationId: order.invitationId,
      reason: refund.reason,
      revokedFeeOrderItemIds,
    });

    return { outcome: 'SUCCEEDED' as const, refundId: refund.id };
  }, DEFAULT_TX_OPTIONS);
}
