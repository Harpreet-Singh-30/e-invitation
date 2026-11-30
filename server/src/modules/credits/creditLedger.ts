import { CreditLotStatus, CreditReservationStatus, CreditTxType, Prisma } from '@prisma/client';
import { DomainError } from '../common/errors';

/**
 * Reserve available `PurchaseCreditLot` balances FIFO inside a locked `$transaction`.
 * Caller MUST already hold `InvitationCreditAccount FOR UPDATE`.
 */
export async function reserveCreditForOrder(
  tx: Prisma.TransactionClient,
  input: {
    creditAccountId: string;
    invitationId: string;
    orderId: string;
    currency: string;
    amountMinor: number;
    expiresAt: Date;
  }
) {
  if (input.amountMinor <= 0) {
    return null;
  }

  const account = await tx.invitationCreditAccount.findUniqueOrThrow({
    where: { id: input.creditAccountId },
  });

  if (account.availableCreditMinor < input.amountMinor) {
    throw new DomainError(
      409,
      'INSUFFICIENT_CREDIT',
      `Available credit (${account.availableCreditMinor}) is less than requested reservation (${input.amountMinor})`
    );
  }

  const activeLots = await tx.purchaseCreditLot.findMany({
    where: {
      creditAccountId: input.creditAccountId,
      status: CreditLotStatus.ACTIVE,
      remainingMinor: { gt: 0 },
    },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });

  let remainingToReserve = input.amountMinor;
  const allocations: Array<{ lotId: string; allocMinor: number; lotRemainingAfter: number }> = [];

  for (const lot of activeLots) {
    if (remainingToReserve <= 0) break;
    const alloc = Math.min(lot.remainingMinor, remainingToReserve);
    if (alloc > 0) {
      await tx.purchaseCreditLot.update({
        where: { id: lot.id },
        data: {
          remainingMinor: lot.remainingMinor - alloc,
          reservedMinor: lot.reservedMinor + alloc,
        },
      });
      allocations.push({
        lotId: lot.id,
        allocMinor: alloc,
        lotRemainingAfter: lot.remainingMinor - alloc,
      });
      remainingToReserve -= alloc;
    }
  }

  if (remainingToReserve !== 0) {
    throw new DomainError(409, 'CREDIT_LOT_DRIFT', 'Credit lots could not satisfy reservation amount');
  }

  const reservation = await tx.creditReservation.create({
    data: {
      creditAccountId: input.creditAccountId,
      invitationId: input.invitationId,
      orderId: input.orderId,
      currency: input.currency,
      reservedMinor: input.amountMinor,
      status: CreditReservationStatus.ACTIVE,
      expiresAt: input.expiresAt,
      items: {
        create: allocations.map((a) => ({
          creditAccountId: input.creditAccountId,
          creditLotId: a.lotId,
          reservedMinor: a.allocMinor,
        })),
      },
    },
    include: { items: true },
  });

  let runningAvail = account.availableCreditMinor;
  let runningRes = account.reservedCreditMinor;

  for (const alloc of allocations) {
    runningAvail -= alloc.allocMinor;
    runningRes += alloc.allocMinor;
    await tx.creditTransaction.create({
      data: {
        creditAccountId: input.creditAccountId,
        invitationId: input.invitationId,
        creditLotId: alloc.lotId,
        creditReservationId: reservation.id,
        orderId: input.orderId,
        txType: CreditTxType.UPGRADE_CREDIT_RESERVED,
        amountMinorDelta: -alloc.allocMinor,
        reservedDeltaMinor: alloc.allocMinor,
        availableAfterMinor: runningAvail,
        reservedAfterMinor: runningRes,
        currency: input.currency,
      },
    });
  }

  await tx.invitationCreditAccount.update({
    where: { id: input.creditAccountId },
    data: {
      availableCreditMinor: runningAvail,
      reservedCreditMinor: runningRes,
      version: { increment: 1 },
    },
  });

  return reservation;
}

/**
 * Release an ACTIVE `CreditReservation` back to `PurchaseCreditLot.remainingMinor` + `availableCreditMinor`.
 * Idempotent for reservations already `RELEASED`, `EXPIRED`, or `CONSUMED`.
 */
export async function releaseCreditReservation(
  tx: Prisma.TransactionClient,
  input: {
    creditReservationId: string;
    nextStatus: 'RELEASED' | 'EXPIRED';
  }
) {
  const reservation = await tx.creditReservation.findUnique({
    where: { id: input.creditReservationId },
    include: { items: true },
  });
  if (!reservation || reservation.status !== CreditReservationStatus.ACTIVE) {
    return false;
  }

  const account = await tx.invitationCreditAccount.findUniqueOrThrow({
    where: { id: reservation.creditAccountId },
  });

  let runningAvail = account.availableCreditMinor;
  let runningRes = account.reservedCreditMinor;

  for (const item of reservation.items) {
    const lot = await tx.purchaseCreditLot.findUniqueOrThrow({
      where: { id: item.creditLotId },
    });
    await tx.purchaseCreditLot.update({
      where: { id: lot.id },
      data: {
        remainingMinor: lot.remainingMinor + item.reservedMinor,
        reservedMinor: lot.reservedMinor - item.reservedMinor,
      },
    });

    runningAvail += item.reservedMinor;
    runningRes -= item.reservedMinor;
    await tx.creditTransaction.create({
      data: {
        creditAccountId: reservation.creditAccountId,
        invitationId: reservation.invitationId,
        creditLotId: item.creditLotId,
        creditReservationId: reservation.id,
        orderId: reservation.orderId,
        txType: CreditTxType.UPGRADE_CREDIT_RELEASED,
        amountMinorDelta: item.reservedMinor,
        reservedDeltaMinor: -item.reservedMinor,
        availableAfterMinor: runningAvail,
        reservedAfterMinor: runningRes,
        currency: reservation.currency,
      },
    });
  }

  await tx.creditReservation.update({
    where: { id: reservation.id },
    data: {
      status: input.nextStatus === 'EXPIRED' ? CreditReservationStatus.EXPIRED : CreditReservationStatus.RELEASED,
      resolvedAt: new Date(),
    },
  });

  await tx.invitationCreditAccount.update({
    where: { id: account.id },
    data: {
      availableCreditMinor: runningAvail,
      reservedCreditMinor: runningRes,
      version: { increment: 1 },
    },
  });

  return true;
}

/**
 * Consume reserved credit lots (for upgrades) and mint the exact 1-to-1 `PurchaseCreditLot`
 * for an applied settled `Payment`, or append `FEE_NON_CREDITABLE` on switch-fee orders.
 */
export async function settleCreditOnAppliedPayment(
  tx: Prisma.TransactionClient,
  input: {
    creditAccountId: string;
    invitationId: string;
    orderId: string;
    orderItemId: string;
    paymentId: string;
    currency: string;
    netCreditableMinor: number;
    taxInvoiceMinor: number;
    feeMinor: number;
    creditReservationId?: string | null;
  }
) {
  const account = await tx.invitationCreditAccount.findUniqueOrThrow({
    where: { id: input.creditAccountId },
  });

  let runningAvail = account.availableCreditMinor;
  let runningRes = account.reservedCreditMinor;
  let totalCreatedDelta = 0;
  let totalTransferredDelta = 0;

  let rolledCreditMinor = 0;
  const consumedAllocations: Array<{ parentLotId: string; amountMinor: number }> = [];

  if (input.creditReservationId) {
    const reservation = await tx.creditReservation.findUniqueOrThrow({
      where: { id: input.creditReservationId },
      include: { items: true },
    });
    if (reservation.status !== CreditReservationStatus.ACTIVE) {
      throw new DomainError(
        409,
        'RESERVATION_NOT_ACTIVE',
        `Credit reservation ${reservation.id} is ${reservation.status}, cannot consume`
      );
    }

    for (const item of reservation.items) {
      const lot = await tx.purchaseCreditLot.findUniqueOrThrow({
        where: { id: item.creditLotId },
      });
      const nextReserved = lot.reservedMinor - item.reservedMinor;
      const nextTransferred = lot.transferredOutMinor + item.reservedMinor;
      const nextStatus =
        lot.remainingMinor === 0 && nextReserved === 0
          ? CreditLotStatus.CONSOLIDATED
          : lot.status;

      await tx.purchaseCreditLot.update({
        where: { id: lot.id },
        data: {
          reservedMinor: nextReserved,
          transferredOutMinor: nextTransferred,
          status: nextStatus,
        },
      });

      runningRes -= item.reservedMinor;
      rolledCreditMinor += item.reservedMinor;
      totalTransferredDelta += item.reservedMinor;
      consumedAllocations.push({ parentLotId: lot.id, amountMinor: item.reservedMinor });

      await tx.creditTransaction.create({
        data: {
          creditAccountId: input.creditAccountId,
          invitationId: input.invitationId,
          creditLotId: lot.id,
          creditReservationId: reservation.id,
          orderId: input.orderId,
          paymentId: input.paymentId,
          txType: CreditTxType.UPGRADE_CREDIT_CONSUMED,
          amountMinorDelta: 0,
          reservedDeltaMinor: -item.reservedMinor,
          availableAfterMinor: runningAvail,
          reservedAfterMinor: runningRes,
          currency: input.currency,
        },
      });
    }

    await tx.creditReservation.update({
      where: { id: reservation.id },
      data: {
        status: CreditReservationStatus.CONSUMED,
        resolvedAt: new Date(),
      },
    });
  }

  let mintedLotId: string | null = null;
  if (input.netCreditableMinor > 0 || rolledCreditMinor > 0) {
    const totalLotValueMinor = input.netCreditableMinor + rolledCreditMinor;
    const newLot = await tx.purchaseCreditLot.create({
      data: {
        creditAccountId: input.creditAccountId,
        invitationId: input.invitationId,
        sourceOrderId: input.orderId,
        sourceOrderItemId: input.orderItemId,
        sourcePaymentId: input.paymentId,
        paymentWasApplied: true,
        status: CreditLotStatus.ACTIVE,
        currency: input.currency,
        freshCashNetMinor: input.netCreditableMinor,
        rolledCreditMinor,
        taxInvoiceMinor: input.taxInvoiceMinor,
        totalLotValueMinor,
        remainingMinor: totalLotValueMinor,
      },
    });
    mintedLotId = newLot.id;

    for (const parent of consumedAllocations) {
      await tx.creditLotLineage.create({
        data: {
          creditAccountId: input.creditAccountId,
          invitationId: input.invitationId,
          parentLotId: parent.parentLotId,
          childLotId: newLot.id,
          transferredMinor: parent.amountMinor,
        },
      });
    }

    if (rolledCreditMinor > 0) {
      runningAvail += rolledCreditMinor;
      await tx.creditTransaction.create({
        data: {
          creditAccountId: input.creditAccountId,
          invitationId: input.invitationId,
          creditLotId: newLot.id,
          orderId: input.orderId,
          paymentId: input.paymentId,
          txType: CreditTxType.CONSOLIDATED_ROLLOVER_IN,
          amountMinorDelta: rolledCreditMinor,
          reservedDeltaMinor: 0,
          availableAfterMinor: runningAvail,
          reservedAfterMinor: runningRes,
          currency: input.currency,
        },
      });
    }

    if (input.netCreditableMinor > 0) {
      runningAvail += input.netCreditableMinor;
      totalCreatedDelta += input.netCreditableMinor;
      await tx.creditTransaction.create({
        data: {
          creditAccountId: input.creditAccountId,
          invitationId: input.invitationId,
          creditLotId: newLot.id,
          orderId: input.orderId,
          paymentId: input.paymentId,
          txType: CreditTxType.PAYMENT_CREDIT_ADDED,
          amountMinorDelta: input.netCreditableMinor,
          reservedDeltaMinor: 0,
          availableAfterMinor: runningAvail,
          reservedAfterMinor: runningRes,
          currency: input.currency,
        },
      });
    }
  } else if (input.feeMinor > 0) {
    await tx.creditTransaction.create({
      data: {
        creditAccountId: input.creditAccountId,
        invitationId: input.invitationId,
        orderId: input.orderId,
        paymentId: input.paymentId,
        txType: CreditTxType.FEE_NON_CREDITABLE,
        amountMinorDelta: 0,
        reservedDeltaMinor: 0,
        availableAfterMinor: runningAvail,
        reservedAfterMinor: runningRes,
        currency: input.currency,
        metadataJson: { feeMinor: input.feeMinor },
      },
    });
  }

  await tx.invitationCreditAccount.update({
    where: { id: input.creditAccountId },
    data: {
      totalCreatedMinor: account.totalCreatedMinor + totalCreatedDelta,
      totalTransferredMinor: account.totalTransferredMinor + totalTransferredDelta,
      availableCreditMinor: runningAvail,
      reservedCreditMinor: runningRes,
      version: { increment: 1 },
    },
  });

  return { mintedLotId, rolledCreditMinor };
}

