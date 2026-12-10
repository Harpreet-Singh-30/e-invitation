import crypto from 'node:crypto';
import { EntitlementStatus, InvitationStatus, PaymentGateway, PaymentStatus, Prisma, PrismaClient } from '@prisma/client';
import { DomainError } from '../common/errors';
import { DEFAULT_TX_OPTIONS, lockCreditAccountForUpdate, lockInvitationForUpdate, lockPaymentForUpdate } from '../common/locks';
import { recordAuditLog } from '../common/audit';
import { captureAndSettleOrder } from './checkoutService';
import { settleRefundWebhook } from '../refunds/refundService';
import { reEvaluateAccountEntitlements } from '../entitlements/entitlementService';
import { reverseCreditedCommissionOnRefund } from '../influencers/influencerService';

/**
 * Constant-time HMAC-SHA256 comparison helper.
 */
function timingSafeEqualHex(expectedHex: string, actualSignature: string | undefined): boolean {
  if (!actualSignature || typeof actualSignature !== 'string') {
    return false;
  }
  const normalized = actualSignature.trim().toLowerCase();
  if (!/^[a-f0-9]+$/.test(normalized) || normalized.length !== expectedHex.length) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(expectedHex, 'hex'), Buffer.from(normalized, 'hex'));
}

/**
 * Verify Razorpay webhook `X-Razorpay-Signature` header against exact raw request body bytes.
 */
export function verifyRazorpayWebhookSignature(
  rawBody: Buffer | string,
  signature: string | undefined,
  webhookSecret: string
): boolean {
  if (!webhookSecret) {
    return false;
  }
  const expectedHex = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex')
    .toLowerCase();
  return timingSafeEqualHex(expectedHex, signature);
}

/**
 * Verify Razorpay checkout callback HMAC-SHA256 signature (`razorpay_order_id|razorpay_payment_id`).
 */
export function verifyRazorpayPaymentSignature(
  gatewayOrderId: string,
  gatewayPaymentId: string,
  signature: string | undefined,
  keySecret: string
): boolean {
  if (!gatewayOrderId || !gatewayPaymentId || !keySecret) {
    return false;
  }
  const expectedHex = crypto
    .createHmac('sha256', keySecret)
    .update(`${gatewayOrderId}|${gatewayPaymentId}`)
    .digest('hex')
    .toLowerCase();
  return timingSafeEqualHex(expectedHex, signature);
}

export interface RazorpayCreatedOrder {
  id: string;
  entity: string;
  amount: number;
  amount_paid: number;
  amount_due: number;
  currency: string;
  receipt: string | null;
  status: string;
  attempts: number;
  notes?: Record<string, string>;
  created_at?: number;
}

/**
 * Create a Razorpay Order via Razorpay Orders REST API (`POST /v1/orders`).
 * Works identically for Test Mode (`rzp_test_...`) and Live Mode (`rzp_live_...`).
 */
export async function createRazorpayOrder(input: {
  keyId: string;
  keySecret: string;
  amountMinor: number;
  currency: string;
  receipt: string;
  notes?: Record<string, string>;
  fetchImpl?: typeof fetch;
}): Promise<RazorpayCreatedOrder> {
  if (!input.keyId || !input.keySecret) {
    throw new DomainError(503, 'GATEWAY_NOT_CONFIGURED', 'Razorpay API key and secret are required');
  }
  if (!Number.isInteger(input.amountMinor) || input.amountMinor <= 0) {
    throw new DomainError(400, 'INVALID_ORDER_AMOUNT', 'Razorpay order amount must be a positive integer in minor units');
  }

  const fetchFn = input.fetchImpl ?? globalThis.fetch;
  const basicAuth = Buffer.from(`${input.keyId}:${input.keySecret}`).toString('base64');

  let response: globalThis.Response;
  try {
    response = await fetchFn('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: input.amountMinor,
        currency: input.currency.toUpperCase(),
        receipt: input.receipt.slice(0, 40),
        notes: input.notes ?? {},
      }),
    });
  } catch (err: any) {
    throw new DomainError(
      502,
      'RAZORPAY_UNREACHABLE',
      `Could not reach Razorpay Orders API: ${err?.message || 'network error'}`
    );
  }

  let data: any = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const gatewayMsg =
      data?.error?.description ||
      data?.error?.reason ||
      response.statusText ||
      'Razorpay order creation failed';
    throw new DomainError(502, 'RAZORPAY_ORDER_FAILED', `Razorpay order creation failed: ${gatewayMsg}`);
  }

  if (!data || typeof data.id !== 'string' || !data.id.trim()) {
    throw new DomainError(502, 'RAZORPAY_ORDER_FAILED', 'Razorpay returned an invalid order response');
  }

  return data as RazorpayCreatedOrder;
}

export interface RazorpayWebhookProcessResult {
  status: 'PROCESSED' | 'DUPLICATE_IGNORED' | 'UNMATCHED_IGNORED';
  eventId: string;
  eventType: string;
  detail?: unknown;
}

/**
 * Verify, deduplicate, and atomically dispatch Razorpay webhook events into v6.1 settlement handlers.
 */
export async function processRazorpayWebhookEvent(
  prisma: PrismaClient,
  input: {
    rawBody: Buffer | string;
    signature: string | undefined;
    eventIdHeader?: string | undefined;
    webhookSecret: string | undefined;
  }
): Promise<RazorpayWebhookProcessResult> {
  if (!input.webhookSecret) {
    throw new DomainError(503, 'WEBHOOK_NOT_CONFIGURED', 'Razorpay webhook secret is not configured');
  }

  const rawString = Buffer.isBuffer(input.rawBody) ? input.rawBody.toString('utf8') : input.rawBody;
  const signatureValid = verifyRazorpayWebhookSignature(input.rawBody, input.signature, input.webhookSecret);
  if (!signatureValid) {
    throw new DomainError(400, 'INVALID_WEBHOOK_SIGNATURE', 'Razorpay webhook signature verification failed');
  }

  let payload: any;
  try {
    payload = JSON.parse(rawString);
  } catch {
    throw new DomainError(400, 'INVALID_WEBHOOK_PAYLOAD', 'Webhook body is not valid JSON');
  }

  const eventType = typeof payload?.event === 'string' ? payload.event : 'unknown';
  const payloadHash = crypto.createHash('sha256').update(rawString).digest('hex');
  const eventId =
    (typeof input.eventIdHeader === 'string' && input.eventIdHeader.trim()) ||
    `${eventType}:${payload?.created_at || payloadHash.slice(0, 24)}`;

  const existing = await prisma.webhookEvent.findUnique({
    where: { gateway_eventId: { gateway: PaymentGateway.RAZORPAY, eventId } },
  });
  if (existing?.processedAt) {
    return { status: 'DUPLICATE_IGNORED', eventId, eventType };
  }

  const webhookRow =
    existing ??
    (await prisma.webhookEvent.create({
      data: {
        gateway: PaymentGateway.RAZORPAY,
        eventId,
        eventType,
        signatureValid: true,
        payloadHash,
        payloadJson: payload as Prisma.InputJsonValue,
      },
    }));

  try {
    let detail: unknown = null;
    let matched = false;

    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const paymentEntity = payload?.payload?.payment?.entity;
      const orderEntity = payload?.payload?.order?.entity;
      const gatewayPaymentId = paymentEntity?.id as string | undefined;
      const gatewayOrderId = (paymentEntity?.order_id || orderEntity?.id) as string | undefined;
      const notePaymentId = paymentEntity?.notes?.paymentId || orderEntity?.notes?.paymentId;
      const noteOrderId = paymentEntity?.notes?.orderId || orderEntity?.notes?.orderId;

      if (gatewayPaymentId) {
        const paymentRow =
          (notePaymentId
            ? await prisma.payment.findUnique({ where: { id: String(notePaymentId) } })
            : null) ||
          (gatewayOrderId
            ? await prisma.payment.findUnique({ where: { gatewayOrderId } })
            : null) ||
          (noteOrderId
            ? await prisma.payment.findFirst({
                where: { orderId: String(noteOrderId) },
                orderBy: { createdAt: 'desc' },
              })
            : null);

        if (paymentRow) {
          matched = true;
          detail = await captureAndSettleOrder(prisma, {
            paymentId: paymentRow.id,
            gatewayPaymentId,
            gatewayOrderId: gatewayOrderId ?? paymentRow.gatewayOrderId,
            method: typeof paymentEntity?.method === 'string' ? paymentEntity.method : null,
            signatureVerified: true,
            rawGatewayMetaJson: payload,
          });
        }
      }
    } else if (eventType === 'refund.processed' || eventType === 'refund.failed') {
      const refundEntity = payload?.payload?.refund?.entity;
      const gatewayRefundId = refundEntity?.id as string | undefined;
      const noteRefundId = refundEntity?.notes?.refundId as string | undefined;

      const refundRow =
        (noteRefundId
          ? await prisma.refund.findUnique({ where: { id: String(noteRefundId) } })
          : null) ||
        (gatewayRefundId
          ? await prisma.refund.findUnique({ where: { gatewayRefundId } })
          : null);

      if (refundRow) {
        matched = true;
        detail = await settleRefundWebhook(prisma, {
          refundId: refundRow.id,
          gatewayRefundId: gatewayRefundId ?? refundRow.gatewayRefundId,
          succeeded: eventType === 'refund.processed',
          failureReason:
            eventType === 'refund.failed'
              ? refundEntity?.status_details?.description || 'Gateway refund failed'
              : null,
        });
      }
    } else if (
      eventType === 'payment.dispute.created' ||
      eventType === 'payment.dispute.lost' ||
      eventType === 'payment.dispute.closed' ||
      eventType === 'payment.dispute.won'
    ) {
      const disputeEntity = payload?.payload?.dispute?.entity;
      const paymentEntity = payload?.payload?.payment?.entity;
      const gatewayPaymentId = (disputeEntity?.payment_id || paymentEntity?.id) as string | undefined;

      if (gatewayPaymentId) {
        const paymentRow = await prisma.payment.findUnique({
          where: { gatewayPaymentId },
          include: { order: { select: { id: true, invitationId: true, currency: true } } },
        });
        if (paymentRow) {
          matched = true;
          const isAdverseDispute =
            eventType === 'payment.dispute.created' || eventType === 'payment.dispute.lost';

          detail = await prisma.$transaction(async (tx) => {
            await lockCreditAccountForUpdate(tx, paymentRow.order.invitationId, paymentRow.order.currency);
            const inv = await lockInvitationForUpdate(tx, paymentRow.order.invitationId);
            await lockPaymentForUpdate(tx, paymentRow.id);

            if (isAdverseDispute) {
              const ents = await tx.invitationEntitlement.findMany({
                where: {
                  invitationId: inv.id,
                  status: { in: [EntitlementStatus.ACTIVE, EntitlementStatus.SUSPENDED_BALANCE_DUE] },
                },
              });
              for (const ent of ents) {
                if (eventType === 'payment.dispute.lost') {
                  await tx.invitationEntitlement.update({
                    where: { id: ent.id },
                    data: {
                      status: EntitlementStatus.REVOKED_REFUNDED,
                      shortfallMinor: 0,
                      revokedAt: new Date(),
                      revocationReason: `Gateway dispute event: ${eventType}`,
                    },
                  });
                } else {
                  await tx.invitationEntitlement.update({
                    where: { id: ent.id },
                    data: {
                      status: EntitlementStatus.SUSPENDED_BALANCE_DUE,
                      shortfallMinor: Math.max(1, ent.requiredBackingMinor || paymentRow.amountMinor),
                      revocationReason: `Gateway dispute event: ${eventType}`,
                    },
                  });
                }
              }

              if (eventType === 'payment.dispute.lost') {
                await reverseCreditedCommissionOnRefund(tx, {
                  orderId: paymentRow.order.id,
                  orderNumber: paymentRow.order.id,
                  nextOrderStatus: 'DISPUTE_LOST',
                  reason: `Gateway dispute event: ${eventType}`,
                  now: new Date(),
                });
              }

              await tx.invitation.update({
                where: { id: inv.id },
                data: {
                  status: InvitationStatus.SUSPENDED_UNPAID,
                  moderationReason: `Automatically unpublished due to payment dispute (${eventType})`,
                },
              });

              return { outcome: 'DISPUTE_UNPUBLISHED', invitationId: inv.id, eventType };
            }

            // Won / closed without loss: NEVER auto-republish. Move to explicit review state & record audit log.
            if (eventType === 'payment.dispute.won' && paymentRow.status === PaymentStatus.CAPTURED) {
              await reEvaluateAccountEntitlements(tx, {
                invitationId: inv.id,
                reason: 'Dispute won; awaiting admin/host review before republish',
              });
              await tx.invitation.updateMany({
                where: { id: inv.id },
                data: {
                  status: InvitationStatus.SUSPENDED_UNPAID,
                  moderationReason: 'Dispute won — needs admin or host review before republish',
                },
              });
              await recordAuditLog(tx, {
                action: 'DISPUTE_WON_NEEDS_REVIEW',
                resourceType: 'invitation',
                resourceId: inv.id,
                afterJson: { gatewayPaymentId, eventType, status: InvitationStatus.SUSPENDED_UNPAID },
                reason: 'Chargeback dispute won; manual review required before republishing',
              });
            }
            return { outcome: 'DISPUTE_RESOLVED', invitationId: inv.id, eventType };
          }, DEFAULT_TX_OPTIONS);
        }
      }
    }

    await prisma.webhookEvent.update({
      where: { id: webhookRow.id },
      data: { processedAt: new Date(), processError: null },
    });

    return {
      status: matched ? 'PROCESSED' : 'UNMATCHED_IGNORED',
      eventId,
      eventType,
      detail,
    };
  } catch (err: any) {
    await prisma.webhookEvent.update({
      where: { id: webhookRow.id },
      data: { processError: String(err?.message || err).slice(0, 1000) },
    });
    throw err;
  }
}

