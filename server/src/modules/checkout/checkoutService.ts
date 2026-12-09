import crypto from 'node:crypto';
import {
  CampaignReservationStatus,
  CouponRedemptionStatus,
  CreditReservationStatus,
  OrderStatus,
  OrderType,
  PaymentGateway,
  PaymentStatus,
  Prisma,
  PrismaClient,
  RefundScope,
  RefundStatus,
} from '@prisma/client';
import { DomainError } from '../common/errors';
import {
  DEFAULT_TX_OPTIONS,
  getPlatformSetting,
  lockCampaignsForUpdate,
  lockCouponForUpdate,
  lockCreditAccountForUpdate,
  lockInvitationForUpdate,
  lockOrderForUpdate,
  lockPaymentForUpdate,
} from '../common/locks';
import { computePricingQuote } from '../pricing/pricingEngine';
import { releaseCreditReservation, reserveCreditForOrder, settleCreditOnAppliedPayment } from '../credits/creditLedger';
import { grantEntitlementFromSettledOrder } from '../entitlements/entitlementService';
import { releasePromoAndCouponReservations } from './reservationCleanup';
import { recordAuditLog } from '../common/audit';
import {
  creditCommissionOnSettledOrder,
  recordPendingCommissionForOrder,
} from '../influencers/influencerService';
import {
  notifyAdminOfInfluencerSale,
  type InfluencerSaleNotificationInput,
} from '../../lib/adminNotifications';

/**
 * Create an idempotent checkout Order + OrderItem + unapplied CREATED Payment attempt,
 * atomically reserving credit lots, campaign budget, and coupon uses under strict lock order.
 */
export async function createCheckoutOrder(
  prisma: PrismaClient,
  input: {
    userId: string;
    invitationId: string;
    themeId: string;
    currency?: string;
    couponCode?: string | null;
    gateway?: PaymentGateway;
    idempotencyKey: string;
  }
) {
  const existingOrder = await prisma.order.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    include: { items: true, payments: true, creditReservation: true },
  });
  if (existingOrder) {
    return { order: existingOrder, idempotentReplay: true };
  }

  const currency = (input.currency || 'INR').toUpperCase();
  const gateway = input.gateway ?? PaymentGateway.RAZORPAY;

  return prisma.$transaction(async (tx) => {
    const account = await lockCreditAccountForUpdate(tx, input.invitationId, currency);
    await lockInvitationForUpdate(tx, input.invitationId);

    const ttlMinutes = await getPlatformSetting<number>(tx, 'checkout.reservation_ttl_minutes', 15);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlMinutes * 60 * 1000);

    const quote = await computePricingQuote(tx, {
      userId: input.userId,
      invitationId: input.invitationId,
      themeId: input.themeId,
      currency,
      couponCode: input.couponCode,
      now,
    });

    if (!quote.requiresOrderPayment || !quote.orderType) {
      throw new DomainError(
        409,
        'NO_PAYMENT_REQUIRED',
        quote.explanationSummary,
        { quote }
      );
    }

    const hasPromoLocks = quote.appliedCampaigns.length > 0 || Boolean(quote.appliedCoupon);
    if (quote.appliedCampaigns.length > 0) {
      await lockCampaignsForUpdate(tx, quote.appliedCampaigns.map((c) => c.campaignId));
    }
    if (quote.appliedCoupon) {
      await lockCouponForUpdate(tx, quote.appliedCoupon.id);
    }

    // Re-evaluate inside promo/coupon lock only when campaign budgets or coupon redemptions were locked
    const lockedQuote = hasPromoLocks
      ? await computePricingQuote(tx, {
          userId: input.userId,
          invitationId: input.invitationId,
          themeId: input.themeId,
          currency,
          couponCode: input.couponCode,
          now,
        })
      : quote;

    const orderNumber = `ORD-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const lineBasePriceMinor =
      lockedQuote.orderType === 'LATERAL_SWITCH_FEE'
        ? lockedQuote.switchFeeMinor
        : lockedQuote.subtotalMinor;

    const order = await tx.order.create({
      data: {
        orderNumber,
        userId: input.userId,
        invitationId: input.invitationId,
        orderType: lockedQuote.orderType as OrderType,
        status: OrderStatus.AWAITING_PAYMENT,
        currency,
        taxMode: lockedQuote.taxMode,
        subtotalMinor: lockedQuote.subtotalMinor,
        templatePromoDiscountMinor: lockedQuote.templatePromoDiscountMinor,
        campaignDiscountMinor: lockedQuote.campaignDiscountMinor,
        couponDiscountMinor: lockedQuote.couponDiscountMinor,
        creditAppliedMinor: lockedQuote.creditAppliedMinor,
        switchFeeMinor: lockedQuote.switchFeeMinor,
        taxableAmountMinor: lockedQuote.taxableAmountMinor,
        taxRateBps: lockedQuote.taxRateBps,
        taxInvoiceMinor: lockedQuote.taxInvoiceMinor,
        taxAddedMinor: lockedQuote.taxAddedMinor,
        totalPayableMinor: lockedQuote.totalPayableMinor,
        appliedCouponId: lockedQuote.appliedCoupon?.id ?? null,
        appliedCouponCode: lockedQuote.appliedCoupon?.code ?? null,
        pricingContextSnapshotJson: {
          gstSacCode: lockedQuote.gstSacCode,
          gstRateBps: lockedQuote.taxRateBps,
          taxMode: lockedQuote.taxMode,
          targetEntitlementId: lockedQuote.targetEntitlementId,
          afterCouponMinor: lockedQuote.afterCouponMinor,
          explanationSummary: lockedQuote.explanationSummary,
        },
        idempotencyKey: input.idempotencyKey,
        quoteExpiresAt: expiresAt,
        items: {
          create: [
            {
              themeId: lockedQuote.themeId,
              themeNameSnapshot: lockedQuote.themeName,
              themeSlugSnapshot: lockedQuote.themeSlug,
              basePriceMinor: lineBasePriceMinor,
              afterTemplatePromoMinor: lineBasePriceMinor - lockedQuote.templatePromoDiscountMinor,
              afterCampaignPromoMinor:
                lineBasePriceMinor -
                lockedQuote.templatePromoDiscountMinor -
                lockedQuote.campaignDiscountMinor,
              afterCouponMinor:
                lineBasePriceMinor -
                lockedQuote.templatePromoDiscountMinor -
                lockedQuote.campaignDiscountMinor -
                lockedQuote.couponDiscountMinor,
              creditAppliedMinor: lockedQuote.creditAppliedMinor,
              switchFeeMinor: lockedQuote.switchFeeMinor,
              taxableLineMinor: lockedQuote.taxableAmountMinor,
              taxInvoiceLineMinor: lockedQuote.taxInvoiceMinor,
              taxAddedLineMinor: lockedQuote.taxAddedMinor,
              finalLineMinor: lockedQuote.totalPayableMinor,
              discountBreakdownJson: {
                campaigns: lockedQuote.appliedCampaigns as unknown as Prisma.InputJsonValue,
                coupon: lockedQuote.appliedCoupon as unknown as Prisma.InputJsonValue,
              } as Prisma.InputJsonValue,
            },
          ],
        },
        payments: {
          create: [
            {
              gateway,
              amountMinor: lockedQuote.totalPayableMinor,
              wasAppliedToOrder: false,
              status: PaymentStatus.CREATED,
            },
          ],
        },
      },
      include: { items: true, payments: true },
    });

    const firstItem = order.items[0];

    if (lockedQuote.creditAppliedMinor > 0) {
      await reserveCreditForOrder(tx, {
        creditAccountId: account.id,
        invitationId: input.invitationId,
        orderId: order.id,
        currency,
        amountMinor: lockedQuote.creditAppliedMinor,
        expiresAt,
      });
    }

    if (lockedQuote.appliedCampaigns.length > 0) {
      const grouped = new Map<string, typeof lockedQuote.appliedCampaigns>();
      for (const line of lockedQuote.appliedCampaigns) {
        const list = grouped.get(line.campaignId) ?? [];
        list.push(line);
        grouped.set(line.campaignId, list);
      }
      for (const [campaignId, lines] of grouped.entries()) {
        const campDiscount = lines.reduce((sum, l) => sum + l.discountAmountMinor, 0);
        await tx.promotionCampaign.update({
          where: { id: campaignId },
          data: {
            reservedRedemptions: { increment: 1 },
            reservedBudgetMinor: { increment: campDiscount },
          },
        });
        await tx.campaignReservation.create({
          data: {
            campaignId,
            orderId: order.id,
            userId: input.userId,
            currency,
            discountReservedMinor: campDiscount,
            expiresAt,
            items: {
              create: lines.map((l) => ({
                campaignId,
                orderId: order.id,
                orderItemId: firstItem.id,
                ruleId: l.ruleId,
                ruleNameSnapshot: l.ruleName,
                scopeTypeSnapshot: l.scopeType,
                discountTypeSnapshot: l.discountType,
                discountValueSnapshot: l.discountValue,
                discountAmountMinor: l.discountAmountMinor,
              })),
            },
          },
        });
      }
    }

    if (lockedQuote.appliedCoupon) {
      await tx.couponCode.update({
        where: { id: lockedQuote.appliedCoupon.id },
        data: { reservedUses: { increment: 1 } },
      });
      await tx.couponRedemption.create({
        data: {
          couponId: lockedQuote.appliedCoupon.id,
          userId: input.userId,
          orderId: order.id,
          invitationId: input.invitationId,
          currency,
          discountAppliedMinor: lockedQuote.appliedCoupon.discountAmountMinor,
          status: CouponRedemptionStatus.RESERVED,
          expiresAt,
        },
      });
      await recordPendingCommissionForOrder(tx, {
        orderId: order.id,
        orderStatus: order.status,
        couponId: lockedQuote.appliedCoupon.id,
        customerUserId: input.userId,
        templateId: lockedQuote.themeId,
        templateName: lockedQuote.themeName,
        currency,
        originalAmountMinor: lockedQuote.subtotalMinor,
        discountAmountMinor: lockedQuote.appliedCoupon.discountAmountMinor,
        finalPaidMinor: lockedQuote.totalPayableMinor,
      });
    }

    if (lockedQuote.totalPayableMinor === 0 && lockedQuote.subtotalMinor > 0) {
      // 100%-off coupon/promo/credit settled order still produces an official PAID order for publish gate
      const zeroPayment = order.payments[0];
      await tx.payment.update({
        where: { id: zeroPayment.id },
        data: {
          gateway: PaymentGateway.FREE_SETTLEMENT,
          status: PaymentStatus.CAPTURED,
          wasAppliedToOrder: true,
          gatewaySignatureVerified: true,
          capturedAt: now,
        },
      });
      if (lockedQuote.creditAppliedMinor > 0 && order.creditAppliedMinor > 0) {
        const resRow = await tx.creditReservation.findUnique({ where: { orderId: order.id } });
        if (resRow) {
          await settleCreditOnAppliedPayment(tx, {
            creditAccountId: account.id,
            invitationId: input.invitationId,
            orderId: order.id,
            orderItemId: firstItem.id,
            paymentId: zeroPayment.id,
            currency,
            netCreditableMinor: 0,
            taxInvoiceMinor: 0,
            feeMinor: 0,
            creditReservationId: resRow.id,
          });
        }
      }
      if (lockedQuote.appliedCampaigns.length > 0) {
        for (const campRes of await tx.campaignReservation.findMany({ where: { orderId: order.id } })) {
          await tx.promotionCampaign.update({
            where: { id: campRes.campaignId },
            data: {
              reservedRedemptions: { decrement: 1 },
              currentRedemptions: { increment: 1 },
              reservedBudgetMinor: { decrement: campRes.discountReservedMinor },
              budgetUsedMinor: { increment: campRes.discountReservedMinor },
            },
          });
          await tx.campaignReservation.update({
            where: { id: campRes.id },
            data: {
              status: CampaignReservationStatus.APPLIED,
              discountAppliedMinor: campRes.discountReservedMinor,
              resolvedAt: now,
            },
          });
        }
      }
      if (lockedQuote.appliedCoupon) {
        await tx.couponCode.update({
          where: { id: lockedQuote.appliedCoupon.id },
          data: { reservedUses: { decrement: 1 }, currentUses: { increment: 1 } },
        });
        await tx.couponRedemption.updateMany({
          where: { orderId: order.id },
          data: { status: CouponRedemptionStatus.APPLIED },
        });
        await recordAuditLog(tx, {
          actorUserId: order.userId,
          action: 'COUPON_REDEEMED',
          resourceType: 'coupon_code',
          resourceId: lockedQuote.appliedCoupon.id,
          afterJson: {
            orderId: order.id,
            invitationId: order.invitationId,
            code: lockedQuote.appliedCoupon.code,
            discountAmountMinor: lockedQuote.appliedCoupon.discountAmountMinor,
            totalPayableMinor: 0,
          },
          reason: 'Coupon redeemed on zero-payable settled order',
        });
      }
      await tx.order.update({
        where: { id: order.id },
        data: { status: OrderStatus.PAID, paidAt: now },
      });
      await creditCommissionOnSettledOrder(tx, {
        orderId: order.id,
        orderNumber: order.orderNumber,
        now,
      });
      await grantEntitlementFromSettledOrder(tx, {
        invitationId: order.invitationId,
        userId: order.userId,
        themeId: firstItem.themeId,
        orderItemId: firstItem.id,
        orderType: order.orderType,
        currency: order.currency,
        targetNetPriceMinor: firstItem.afterCouponMinor,
      });
    }

    const hydrated = await tx.order.findUniqueOrThrow({
      where: { id: order.id },
      include: { items: true, payments: true, creditReservation: true },
    });

    return { order: hydrated, quote: lockedQuote, idempotentReplay: false };
  }, DEFAULT_TX_OPTIONS);
}

/**
 * Atomically capture & settle an Order when valid, OR safely quarantine a late capture
 * (`wasAppliedToOrder = false`) and enqueue `LATE_CAPTURE_AUTO_REFUND` with zero credit/entitlement mutation.
 */
export async function captureAndSettleOrder(
  prisma: PrismaClient,
  input: {
    paymentId: string;
    gatewayPaymentId: string;
    gatewayOrderId?: string | null;
    method?: string | null;
    signatureVerified: boolean;
    rawGatewayMetaJson?: Record<string, unknown>;
    now?: Date;
  }
) {
  if (!input.signatureVerified) {
    throw new DomainError(400, 'INVALID_SIGNATURE', 'Gateway payment signature verification failed');
  }

  const lookup = await prisma.payment.findUnique({
    where: { id: input.paymentId },
    select: { orderId: true },
  });
  if (!lookup) {
    throw new DomainError(404, 'PAYMENT_NOT_FOUND', 'Payment record not found');
  }

  const txResult = await prisma.$transaction(async (tx) => {
    const now = input.now ?? new Date();
    const orderMeta = await tx.order.findUniqueOrThrow({
      where: { id: lookup.orderId },
      select: { invitationId: true, currency: true },
    });

    const account = await lockCreditAccountForUpdate(tx, orderMeta.invitationId, orderMeta.currency);
    await lockInvitationForUpdate(tx, orderMeta.invitationId);
    const order = await lockOrderForUpdate(tx, lookup.orderId);
    const payment = await lockPaymentForUpdate(tx, input.paymentId);

    if (payment.wasAppliedToOrder && payment.status === PaymentStatus.CAPTURED) {
      return { outcome: 'ALREADY_SETTLED' as const, orderId: order.id, paymentId: payment.id };
    }

    const existingApplied = await tx.payment.findFirst({
      where: {
        orderId: order.id,
        wasAppliedToOrder: true,
        status: { in: [PaymentStatus.CAPTURED, PaymentStatus.PARTIALLY_REFUNDED, PaymentStatus.REFUNDED] },
        id: { not: payment.id },
      },
    });

    const isLateOrExpired =
      existingApplied !== null ||
      order.status === OrderStatus.EXPIRED ||
      order.status === OrderStatus.CANCELLED ||
      order.status === OrderStatus.FAILED ||
      order.quoteExpiresAt < now ||
      (order.creditAppliedMinor > 0 &&
        (!order.creditReservation || order.creditReservation.status !== CreditReservationStatus.ACTIVE));

    if (isLateOrExpired) {
      if (order.status === OrderStatus.PENDING || order.status === OrderStatus.AWAITING_PAYMENT) {
        await tx.order.update({
          where: { id: order.id },
          data: { status: OrderStatus.EXPIRED },
        });
      }
      if (order.creditReservation?.status === CreditReservationStatus.ACTIVE) {
        await releaseCreditReservation(tx, {
          creditReservationId: order.creditReservation.id,
          nextStatus: 'EXPIRED',
        });
      }
      await releasePromoAndCouponReservations(tx, order.id, 'EXPIRED');

      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.CAPTURED,
          wasAppliedToOrder: false,
          taxInvoiceMinor: 0,
          taxAddedMinor: 0,
          feeMinor: 0,
          netCreditableMinor: 0,
          refundPendingMinor: payment.amountMinor,
          gatewayPaymentId: input.gatewayPaymentId,
          gatewayOrderId: input.gatewayOrderId ?? payment.gatewayOrderId,
          gatewaySignatureVerified: true,
          method: input.method ?? payment.method,
          rawGatewayMetaJson: (input.rawGatewayMetaJson ?? {}) as any,
          capturedAt: now,
        },
      });

      const autoRefund = await tx.refund.create({
        data: {
          paymentId: payment.id,
          orderId: order.id,
          invitationId: order.invitationId,
          idempotencyKey: `late_auto_${payment.id}`,
          refundScope: RefundScope.LATE_CAPTURE_AUTO_REFUND,
          currency: payment.currency,
          taxMode: payment.taxMode,
          amountMinor: payment.amountMinor,
          netCreditDebitMinor: 0,
          taxRefundMinor: 0,
          taxCreditNoteMinor: 0,
          feeRefundMinor: 0,
          unappliedCashRefundMinor: payment.amountMinor,
          reason: existingApplied
            ? 'Duplicate capture attempt after order already settled'
            : 'Payment captured after quote or credit reservation expired',
          status: RefundStatus.REQUESTED,
        },
      });

      return {
        outcome: 'LATE_CAPTURE_QUARANTINED' as const,
        orderId: order.id,
        paymentId: payment.id,
        refundId: autoRefund.id,
      };
    }

    // Valid settlement path
    const feeMinor = order.orderType === OrderType.LATERAL_SWITCH_FEE ? order.switchFeeMinor : 0;
    const netCreditableMinor = payment.amountMinor - order.taxAddedMinor - feeMinor;

    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: PaymentStatus.CAPTURED,
        wasAppliedToOrder: true,
        taxInvoiceMinor: order.taxInvoiceMinor,
        taxAddedMinor: order.taxAddedMinor,
        feeMinor,
        netCreditableMinor,
        gatewayPaymentId: input.gatewayPaymentId,
        gatewayOrderId: input.gatewayOrderId ?? payment.gatewayOrderId,
        gatewaySignatureVerified: true,
        method: input.method ?? payment.method,
        rawGatewayMetaJson: (input.rawGatewayMetaJson ?? {}) as any,
        capturedAt: now,
      },
    });

    const item = order.items[0];
    await settleCreditOnAppliedPayment(tx, {
      creditAccountId: account.id,
      invitationId: order.invitationId,
      orderId: order.id,
      orderItemId: item.id,
      paymentId: payment.id,
      currency: order.currency,
      netCreditableMinor,
      taxInvoiceMinor: order.taxInvoiceMinor,
      feeMinor,
      creditReservationId: order.creditReservation?.id ?? null,
    });

    if (order.campaignReservations.length > 0) {
      await lockCampaignsForUpdate(tx, order.campaignReservations.map((c) => c.campaignId));
      for (const campRes of order.campaignReservations) {
        await tx.promotionCampaign.update({
          where: { id: campRes.campaignId },
          data: {
            reservedRedemptions: { decrement: 1 },
            currentRedemptions: { increment: 1 },
            reservedBudgetMinor: { decrement: campRes.discountReservedMinor },
            budgetUsedMinor: { increment: campRes.discountReservedMinor },
          },
        });
        await tx.campaignReservation.update({
          where: { id: campRes.id },
          data: {
            status: CampaignReservationStatus.APPLIED,
            discountAppliedMinor: campRes.discountReservedMinor,
            resolvedAt: now,
          },
        });
      }
    }

    if (order.couponRedemption) {
      await lockCouponForUpdate(tx, order.couponRedemption.couponId);
      await tx.couponCode.update({
        where: { id: order.couponRedemption.couponId },
        data: {
          reservedUses: { decrement: 1 },
          currentUses: { increment: 1 },
        },
      });
      await tx.couponRedemption.update({
        where: { id: order.couponRedemption.id },
        data: { status: CouponRedemptionStatus.APPLIED },
      });
      await recordAuditLog(tx, {
        actorUserId: order.userId,
        action: 'COUPON_REDEEMED',
        resourceType: 'coupon_code',
        resourceId: order.couponRedemption.couponId,
        afterJson: {
          orderId: order.id,
          invitationId: order.invitationId,
          code: order.appliedCouponCode,
          discountAppliedMinor: order.couponRedemption.discountAppliedMinor,
        },
        reason: 'Coupon redeemed on settled order payment',
      });
    }

    await tx.order.update({
      where: { id: order.id },
      data: {
        status: OrderStatus.PAID,
        paidAt: now,
      },
    });

    const saleNotification: InfluencerSaleNotificationInput | null =
      await creditCommissionOnSettledOrder(tx, {
        orderId: order.id,
        orderNumber: order.orderNumber,
        now,
      });

    const ctxSnap = (order.pricingContextSnapshotJson || {}) as Record<string, any>;
    const targetEnt = await grantEntitlementFromSettledOrder(tx, {
      invitationId: order.invitationId,
      userId: order.userId,
      themeId: item.themeId,
      orderItemId: item.id,
      orderType: order.orderType,
      currency: order.currency,
      targetNetPriceMinor:
        order.orderType === OrderType.LATERAL_SWITCH_FEE
          ? (typeof ctxSnap.afterCouponMinor === 'number' ? ctxSnap.afterCouponMinor : item.afterCouponMinor)
          : item.afterCouponMinor,
      existingEntitlementId: ctxSnap.targetEntitlementId ?? null,
    });

    await tx.invitation.update({
      where: { id: order.invitationId },
      data: { draftThemeId: item.themeId },
    });

    return {
      outcome: 'SETTLED' as const,
      orderId: order.id,
      paymentId: payment.id,
      entitlementId: targetEnt.id,
      saleNotification,
    };
  }, DEFAULT_TX_OPTIONS);

  if (txResult.outcome === 'SETTLED' && txResult.saleNotification) {
    try {
      await notifyAdminOfInfluencerSale(prisma, txResult.saleNotification);
    } catch (notifErr) {
      console.warn('[Influencer Sale Notification] Alert failed gracefully:', notifErr);
    }
    const { saleNotification: _ignored, ...cleanOutcome } = txResult;
    return cleanOutcome;
  }

  return txResult;
}

/**
 * Safe batch expiry worker using `FOR UPDATE SKIP LOCKED` to release overdue checkout quotes
 * and credit/promo/coupon reservations without blocking concurrent valid webhook captures.
 */
export async function expireStaleCheckouts(prisma: PrismaClient, now = new Date()): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const candidates = await tx.$queryRaw<Array<{ id: string; invitation_id: string; currency: string }>>`
      SELECT id, invitation_id, currency
      FROM orders
      WHERE status IN ('PENDING', 'AWAITING_PAYMENT')
        AND quote_expires_at < ${now}
      FOR UPDATE SKIP LOCKED
      LIMIT 100
    `;

    let expiredCount = 0;
    for (const row of candidates) {
      await lockCreditAccountForUpdate(tx, row.invitation_id, row.currency);
      await lockInvitationForUpdate(tx, row.invitation_id);
      const ord = await lockOrderForUpdate(tx, row.id);
      if (ord.status !== OrderStatus.PENDING && ord.status !== OrderStatus.AWAITING_PAYMENT) {
        continue;
      }

      if (ord.creditReservation?.status === CreditReservationStatus.ACTIVE) {
        await releaseCreditReservation(tx, {
          creditReservationId: ord.creditReservation.id,
          nextStatus: 'EXPIRED',
        });
      }
      await releasePromoAndCouponReservations(tx, ord.id, 'EXPIRED');

      await tx.order.update({
        where: { id: ord.id },
        data: { status: OrderStatus.EXPIRED },
      });
      expiredCount += 1;
    }

    return expiredCount;
  }, DEFAULT_TX_OPTIONS);
}
