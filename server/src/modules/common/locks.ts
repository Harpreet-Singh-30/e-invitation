import { Prisma, PrismaClient } from '@prisma/client';
import { DomainError } from './errors';

export type DbClient = PrismaClient | Prisma.TransactionClient;

/** Standard interactive transaction bounds allowing remote PG network latency without P2028 timeouts. */
export const DEFAULT_TX_OPTIONS = {
  maxWait: 10000,
  timeout: 30000,
} as const;

/**
 * Global Deadlock-Free Lock Hierarchy (Section 7):
 * Taxonomies -> ContentTypes -> InvitationCreditAccounts -> Invitations
 * -> GuestParties -> RsvpResponses -> Orders -> CreditReservations
 * -> Payments -> PromotionCampaigns (id ASC) -> CouponCodes
 */

/** Read a runtime configuration value from `platform_settings` with typed fallback. */
export async function getPlatformSetting<T>(
  db: DbClient,
  key: string,
  fallback: T
): Promise<T> {
  const row = await db.platformSetting.findUnique({
    where: { key },
    select: { valueJson: true },
  });
  if (!row || row.valueJson === null || row.valueJson === undefined) {
    return fallback;
  }
  return row.valueJson as T;
}

/** Acquire exclusive row lock on `InvitationCreditAccount` (`FOR UPDATE`). */
export async function lockCreditAccountForUpdate(
  tx: Prisma.TransactionClient,
  invitationId: string,
  currency = 'INR'
) {
  const rows = await tx.$queryRaw<Array<{ id: string; currency: string }>>`
    SELECT id, currency FROM invitation_credit_accounts
    WHERE invitation_id = ${invitationId}::uuid
    FOR UPDATE
  `;
  let accountId = rows[0]?.id;
  if (!accountId) {
    const created = await tx.invitationCreditAccount.create({
      data: { invitationId, currency },
      select: { id: true, currency: true },
    });
    accountId = created.id;
    await tx.$queryRaw`
      SELECT id FROM invitation_credit_accounts WHERE id = ${accountId}::uuid FOR UPDATE
    `;
  }
  const acct = await tx.invitationCreditAccount.findUnique({ where: { id: accountId } });
  if (!acct) {
    throw new DomainError(404, 'CREDIT_ACCOUNT_NOT_FOUND', 'Credit account not found');
  }
  if (acct.currency !== currency) {
    throw new DomainError(
      409,
      'CURRENCY_MISMATCH',
      `Invitation credit account is locked to ${acct.currency}, requested ${currency}`
    );
  }
  return acct;
}

/** Acquire exclusive row lock on `Invitation` (`FOR UPDATE`). */
export async function lockInvitationForUpdate(
  tx: Prisma.TransactionClient,
  invitationId: string
) {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM invitations WHERE id = ${invitationId}::uuid AND deleted_at IS NULL FOR UPDATE
  `;
  if (!rows[0]) {
    throw new DomainError(404, 'INVITATION_NOT_FOUND', 'Invitation not found');
  }
  const inv = await tx.invitation.findUnique({ where: { id: invitationId } });
  if (!inv) {
    throw new DomainError(404, 'INVITATION_NOT_FOUND', 'Invitation not found');
  }
  return inv;
}

/** Acquire exclusive row lock on `Order` (`FOR UPDATE`). */
export async function lockOrderForUpdate(tx: Prisma.TransactionClient, orderId: string) {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM orders WHERE id = ${orderId}::uuid FOR UPDATE
  `;
  if (!rows[0]) {
    throw new DomainError(404, 'ORDER_NOT_FOUND', 'Order not found');
  }
  const order = await tx.order.findUnique({
    where: { id: orderId },
    include: { items: true, creditReservation: { include: { items: true } }, campaignReservations: true, couponRedemption: true },
  });
  if (!order) {
    throw new DomainError(404, 'ORDER_NOT_FOUND', 'Order not found');
  }
  return order;
}

/** Acquire exclusive row lock on `Payment` (`FOR UPDATE`). */
export async function lockPaymentForUpdate(tx: Prisma.TransactionClient, paymentId: string) {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM payments WHERE id = ${paymentId}::uuid FOR UPDATE
  `;
  if (!rows[0]) {
    throw new DomainError(404, 'PAYMENT_NOT_FOUND', 'Payment not found');
  }
  const payment = await tx.payment.findUnique({ where: { id: paymentId } });
  if (!payment) {
    throw new DomainError(404, 'PAYMENT_NOT_FOUND', 'Payment not found');
  }
  return payment;
}

/** Acquire ascending ID row locks across promotional campaigns (`FOR UPDATE`) to avoid deadlocks. */
export async function lockCampaignsForUpdate(
  tx: Prisma.TransactionClient,
  campaignIds: string[]
): Promise<void> {
  const sorted = Array.from(new Set(campaignIds)).sort();
  for (const id of sorted) {
    await tx.$queryRaw`SELECT id FROM promotion_campaigns WHERE id = ${id}::uuid FOR UPDATE`;
  }
}

/** Acquire exclusive row lock on `CouponCode` (`FOR UPDATE`). */
export async function lockCouponForUpdate(tx: Prisma.TransactionClient, couponId: string) {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM coupon_codes WHERE id = ${couponId}::uuid FOR UPDATE
  `;
  if (!rows[0]) {
    throw new DomainError(404, 'COUPON_NOT_FOUND', 'Coupon not found');
  }
  return tx.couponCode.findUniqueOrThrow({ where: { id: couponId } });
}

/** Acquire exclusive row lock on `InfluencerProfile` (`FOR UPDATE`). */
export async function lockInfluencerForUpdate(tx: Prisma.TransactionClient, influencerId: string) {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM influencer_profiles WHERE id = ${influencerId}::uuid FOR UPDATE
  `;
  if (!rows[0]) {
    throw new DomainError(404, 'INFLUENCER_NOT_FOUND', 'Influencer profile not found');
  }
  return tx.influencerProfile.findUniqueOrThrow({ where: { id: influencerId } });
}

