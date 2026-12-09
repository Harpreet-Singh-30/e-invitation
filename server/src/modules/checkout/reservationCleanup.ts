import { CampaignReservationStatus, CouponRedemptionStatus, Prisma } from '@prisma/client';
import { lockCampaignsForUpdate, lockCouponForUpdate } from '../common/locks';
import { reversePendingCommissionForOrder } from '../influencers/influencerService';

/** Release any active promotional campaign and coupon reservations held by an expiring/cancelling order. */
export async function releasePromoAndCouponReservations(
  tx: Prisma.TransactionClient,
  orderId: string,
  nextStatus: 'EXPIRED' | 'RELEASED'
): Promise<void> {
  const campReservations = await tx.campaignReservation.findMany({
    where: { orderId, status: CampaignReservationStatus.RESERVED },
  });
  const campaignIds = campReservations.map((r) => r.campaignId);
  if (campaignIds.length > 0) {
    await lockCampaignsForUpdate(tx, campaignIds);
    for (const res of campReservations) {
      await tx.promotionCampaign.update({
        where: { id: res.campaignId },
        data: {
          reservedRedemptions: { decrement: 1 },
          reservedBudgetMinor: { decrement: res.discountReservedMinor },
        },
      });
      await tx.campaignReservation.update({
        where: { id: res.id },
        data: {
          status: nextStatus === 'EXPIRED' ? CampaignReservationStatus.EXPIRED : CampaignReservationStatus.RELEASED,
          discountReleasedMinor: res.discountReservedMinor,
          resolvedAt: new Date(),
        },
      });
    }
  }

  const couponRed = await tx.couponRedemption.findFirst({
    where: { orderId, status: CouponRedemptionStatus.RESERVED },
  });
  if (couponRed) {
    await lockCouponForUpdate(tx, couponRed.couponId);
    await tx.couponCode.update({
      where: { id: couponRed.couponId },
      data: { reservedUses: { decrement: 1 } },
    });
    await tx.couponRedemption.update({
      where: { id: couponRed.id },
      data: {
        status: nextStatus === 'EXPIRED' ? CouponRedemptionStatus.REVOKED : CouponRedemptionStatus.RELEASED,
      },
    });
  }

  await reversePendingCommissionForOrder(tx, orderId, nextStatus === 'EXPIRED' ? 'EXPIRED' : 'CANCELLED');
}

