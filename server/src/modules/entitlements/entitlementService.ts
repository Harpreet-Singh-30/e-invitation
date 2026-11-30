import {
  AdjustmentType,
  CreditTxType,
  EntitlementSource,
  EntitlementStatus,
  InvitationStatus,
  OrderType,
  Prisma,
  PrismaClient,
} from '@prisma/client';
import { DomainError } from '../common/errors';
import { DEFAULT_TX_OPTIONS, getPlatformSetting, lockCreditAccountForUpdate, lockInvitationForUpdate } from '../common/locks';
import { computePricingQuote } from '../pricing/pricingEngine';

/**
 * Grant or reactivate `InvitationEntitlement` inside an active settled order transaction.
 * Enforces unique active entitlement per `(invitationId, themeId)`.
 */
export async function grantEntitlementFromSettledOrder(
  tx: Prisma.TransactionClient,
  input: {
    invitationId: string;
    userId: string;
    themeId: string;
    orderItemId: string;
    orderType: OrderType;
    currency: string;
    targetNetPriceMinor: number;
    existingEntitlementId?: string | null;
  }
) {
  if (input.orderType === OrderType.BALANCE_SETTLEMENT && input.existingEntitlementId) {
    const updated = await tx.invitationEntitlement.update({
      where: { id: input.existingEntitlementId },
      data: {
        status: EntitlementStatus.ACTIVE,
        shortfallMinor: 0,
        revokedAt: null,
        revocationReason: null,
      },
    });
    return updated;
  }

  const existingActive = await tx.invitationEntitlement.findFirst({
    where: {
      invitationId: input.invitationId,
      themeId: input.themeId,
      status: { in: [EntitlementStatus.ACTIVE, EntitlementStatus.SUSPENDED_BALANCE_DUE] },
    },
  });

  if (existingActive) {
    return tx.invitationEntitlement.update({
      where: { id: existingActive.id },
      data: {
        status: EntitlementStatus.ACTIVE,
        shortfallMinor: 0,
        requiredBackingMinor: Math.max(existingActive.requiredBackingMinor, input.targetNetPriceMinor),
        revokedAt: null,
        revocationReason: null,
      },
    });
  }

  let sourceType: EntitlementSource = EntitlementSource.PAID_ORDER;
  if (input.orderType === OrderType.TEMPLATE_UPGRADE) {
    sourceType = EntitlementSource.UPGRADE_ORDER;
  } else if (input.orderType === OrderType.LATERAL_SWITCH_FEE) {
    sourceType = EntitlementSource.POST_ALLOWANCE_FEE_SWITCH;
  } else if (input.orderType === OrderType.BALANCE_SETTLEMENT) {
    sourceType = EntitlementSource.BALANCE_SETTLEMENT;
  }

  return tx.invitationEntitlement.create({
    data: {
      invitationId: input.invitationId,
      themeId: input.themeId,
      userId: input.userId,
      orderItemId: input.orderItemId,
      sourceType,
      status: EntitlementStatus.ACTIVE,
      requiredBackingMinor: input.targetNetPriceMinor,
      shortfallMinor: 0,
      currency: input.currency,
    },
  });
}

/**
 * Re-evaluate every paid/swap entitlement for an invitation against `C_remaining = totalCreated - totalRefunded`
 * and take a live `/i/:slug` site `SUSPENDED_UNPAID` if its `publishedThemeId` loses `ACTIVE` status.
 */
export async function reEvaluateAccountEntitlements(
  tx: Prisma.TransactionClient,
  input: {
    invitationId: string;
    reason?: string;
    revokedFeeOrderItemIds?: string[];
  }
) {
  const account = await tx.invitationCreditAccount.findUnique({
    where: { invitationId: input.invitationId },
  });
  const cRemaining = account ? account.totalCreatedMinor - account.totalRefundedMinor : 0;

  const entitlements = await tx.invitationEntitlement.findMany({
    where: {
      invitationId: input.invitationId,
      status: { in: [EntitlementStatus.ACTIVE, EntitlementStatus.SUSPENDED_BALANCE_DUE] },
    },
  });

  const feeRevokeSet = new Set(input.revokedFeeOrderItemIds || []);

  for (const ent of entitlements) {
    if (ent.orderItemId && feeRevokeSet.has(ent.orderItemId)) {
      await tx.invitationEntitlement.update({
        where: { id: ent.id },
        data: {
          status: EntitlementStatus.REVOKED_REFUNDED,
          shortfallMinor: 0,
          revokedAt: new Date(),
          revocationReason: input.reason || 'Switch fee refunded',
        },
      });
      continue;
    }

    if (ent.requiredBackingMinor === 0) {
      continue;
    }

    if (cRemaining <= 0) {
      await tx.invitationEntitlement.update({
        where: { id: ent.id },
        data: {
          status: EntitlementStatus.REVOKED_REFUNDED,
          shortfallMinor: 0,
          revokedAt: new Date(),
          revocationReason: input.reason || 'Full purchase credit refunded',
        },
      });
    } else if (cRemaining < ent.requiredBackingMinor) {
      await tx.invitationEntitlement.update({
        where: { id: ent.id },
        data: {
          status: EntitlementStatus.SUSPENDED_BALANCE_DUE,
          shortfallMinor: ent.requiredBackingMinor - cRemaining,
        },
      });
    } else {
      await tx.invitationEntitlement.update({
        where: { id: ent.id },
        data: {
          status: EntitlementStatus.ACTIVE,
          shortfallMinor: 0,
        },
      });
    }
  }

  const invitation = await tx.invitation.findUnique({
    where: { id: input.invitationId },
    select: { id: true, status: true, publishedThemeId: true },
  });

  if (invitation?.status === InvitationStatus.PUBLISHED && invitation.publishedThemeId) {
    const activePubEnt = await tx.invitationEntitlement.findFirst({
      where: {
        invitationId: invitation.id,
        themeId: invitation.publishedThemeId,
        status: EntitlementStatus.ACTIVE,
      },
    });
    if (!activePubEnt) {
      await tx.invitation.update({
        where: { id: invitation.id },
        data: { status: InvitationStatus.SUSPENDED_UNPAID },
      });
    }
  }

  return { cRemaining };
}

/**
 * Execute a free claim, free lateral swap (`lateral_swaps_used < allowance`), or already-owned reuse
 * atomically with zero payment gateway call.
 */
export async function executeFreeSwitchOrClaim(
  prisma: PrismaClient,
  input: {
    userId: string;
    invitationId: string;
    themeId: string;
    currency?: string;
    couponCode?: string | null;
  }
) {
  const currency = (input.currency || 'INR').toUpperCase();

  return prisma.$transaction(async (tx) => {
    const account = await lockCreditAccountForUpdate(tx, input.invitationId, currency);
    await lockInvitationForUpdate(tx, input.invitationId);

    const quote = await computePricingQuote(tx, {
      userId: input.userId,
      invitationId: input.invitationId,
      themeId: input.themeId,
      currency,
      couponCode: input.couponCode,
    });

    if (quote.requiresOrderPayment) {
      throw new DomainError(
        402,
        'PAYMENT_REQUIRED',
        quote.explanationSummary,
        { quote }
      );
    }

    if (quote.action === 'ALREADY_OWNED') {
      await tx.invitation.update({
        where: { id: input.invitationId },
        data: { draftThemeId: input.themeId },
      });
      return { action: 'ALREADY_OWNED' as const, entitlementId: quote.targetEntitlementId, quote };
    }

    // FREE_LATERAL_SWAP
    const defaultAllow = await getPlatformSetting<number>(tx, 'credits.free_lateral_swap_allowance', 2);
    const maxAllow = account.maxLateralSwapsAllowed ?? defaultAllow;
    if (account.lateralSwapsUsed >= maxAllow) {
      throw new DomainError(409, 'LATERAL_SWAP_EXHAUSTED', 'Free lateral swap allowance exhausted');
    }

    const ent = await tx.invitationEntitlement.create({
      data: {
        invitationId: input.invitationId,
        themeId: input.themeId,
        userId: input.userId,
        sourceType: EntitlementSource.LATERAL_SWAP,
        status: EntitlementStatus.ACTIVE,
        requiredBackingMinor: quote.afterCouponMinor,
        shortfallMinor: 0,
        currency,
      },
    });

    await tx.invitationCreditAccount.update({
      where: { id: account.id },
      data: {
        lateralSwapsUsed: account.lateralSwapsUsed + 1,
        version: { increment: 1 },
      },
    });

    await tx.creditTransaction.create({
      data: {
        creditAccountId: account.id,
        invitationId: input.invitationId,
        txType: CreditTxType.LATERAL_SWAP_RECORDED,
        amountMinorDelta: 0,
        reservedDeltaMinor: 0,
        availableAfterMinor: account.availableCreditMinor,
        reservedAfterMinor: account.reservedCreditMinor,
        currency,
        metadataJson: {
          themeId: input.themeId,
          themeSlug: quote.themeSlug,
          requiredBackingMinor: quote.afterCouponMinor,
          swapNumber: account.lateralSwapsUsed + 1,
        },
      },
    });

    await tx.invitation.update({
      where: { id: input.invitationId },
      data: { draftThemeId: input.themeId },
    });

    return { action: 'FREE_LATERAL_SWAP' as const, entitlementId: ent.id, quote };
  }, DEFAULT_TX_OPTIONS);
}

/**
 * Create an immutable zero-cash `EntitlementAdjustment` waiver or backing change without touching cash/payment totals.
 */
export async function applyZeroCashEntitlementAdjustment(
  prisma: PrismaClient,
  input: {
    invitationId: string;
    entitlementId: string;
    adminUserId: string;
    adjustmentType: AdjustmentType;
    afterRequiredBackingMinor: number;
    reason: string;
  }
) {
  return prisma.$transaction(async (tx) => {
    const account = await lockCreditAccountForUpdate(tx, input.invitationId);
    await lockInvitationForUpdate(tx, input.invitationId);

    const ent = await tx.invitationEntitlement.findUnique({
      where: { id: input.entitlementId },
    });
    if (!ent || ent.invitationId !== input.invitationId) {
      throw new DomainError(404, 'ENTITLEMENT_NOT_FOUND', 'Entitlement not found on invitation');
    }

    const cRemaining = account.totalCreatedMinor - account.totalRefundedMinor;
    const afterReq = Math.max(0, input.afterRequiredBackingMinor);
    const afterShortfall =
      ent.status === EntitlementStatus.REVOKED_REFUNDED
        ? 0
        : Math.max(0, afterReq - cRemaining);
    const nextStatus =
      ent.status === EntitlementStatus.REVOKED_REFUNDED
        ? EntitlementStatus.REVOKED_REFUNDED
        : afterShortfall > 0
          ? EntitlementStatus.SUSPENDED_BALANCE_DUE
          : EntitlementStatus.ACTIVE;

    const adj = await tx.entitlementAdjustment.create({
      data: {
        invitationId: input.invitationId,
        entitlementId: ent.id,
        themeId: ent.themeId,
        currency: ent.currency,
        adjustmentType: input.adjustmentType,
        beforeRequiredBackingMinor: ent.requiredBackingMinor,
        afterRequiredBackingMinor: afterReq,
        beforeShortfallMinor: ent.shortfallMinor,
        afterShortfallMinor: afterShortfall,
        reason: input.reason,
        adjustedByAdminId: input.adminUserId,
      },
    });

    await tx.invitationEntitlement.update({
      where: { id: ent.id },
      data: {
        requiredBackingMinor: afterReq,
        shortfallMinor: afterShortfall,
        status: nextStatus,
      },
    });

    await tx.creditTransaction.create({
      data: {
        creditAccountId: account.id,
        invitationId: input.invitationId,
        adjustmentId: adj.id,
        txType: CreditTxType.ADMIN_ADJUSTMENT,
        amountMinorDelta: 0,
        reservedDeltaMinor: 0,
        availableAfterMinor: account.availableCreditMinor,
        reservedAfterMinor: account.reservedCreditMinor,
        currency: account.currency,
        metadataJson: {
          entitlementId: ent.id,
          adjustmentType: input.adjustmentType,
          beforeRequiredBackingMinor: ent.requiredBackingMinor,
          afterRequiredBackingMinor: afterReq,
        },
      },
    });

    return adj;
  }, DEFAULT_TX_OPTIONS);
}

