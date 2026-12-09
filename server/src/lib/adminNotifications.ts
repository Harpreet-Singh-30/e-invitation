import {
  AdminAlertChannel,
  AdminAlertStatus,
  PrismaClient,
} from '@prisma/client';
import {
  DEFAULT_SUPPORT_WHATSAPP_NUMBER,
  formatMinorCurrency,
  normalizeWhatsAppDigits,
  SUPPORT_WHATSAPP_SETTING_KEY,
  type SupportedCurrency,
} from '@invitehub/shared';
import { getEnvConfig } from '../config/env';
import {
  isEmailDeliveryConfigured,
  sendInfluencerSaleEmail,
  sendWithdrawalRequestEmail,
} from './mailer';

type WhatsAppDispatchHook = (payload: {
  toDigits: string;
  message: string;
  eventType: string;
}) => Promise<void>;

let testWhatsAppHook: WhatsAppDispatchHook | null = null;

/** Register or clear an automated WhatsApp dispatch test hook for server tests. */
export function setWhatsAppDispatcherForTests(hook: WhatsAppDispatchHook | null): void {
  testWhatsAppHook = hook;
}

async function resolveAdminNotificationTargets(prisma: PrismaClient): Promise<{
  email: string | null;
  whatsappDigits: string;
}> {
  const env = getEnvConfig();
  const [notifSetting, whatsappSetting] = await Promise.all([
    prisma.platformSetting.findUnique({
      where: { key: 'admin.notification_email' },
      select: { valueJson: true },
    }),
    prisma.platformSetting.findUnique({
      where: { key: SUPPORT_WHATSAPP_SETTING_KEY },
      select: { valueJson: true },
    }),
  ]);

  const settingEmail =
    typeof notifSetting?.valueJson === 'string' && notifSetting.valueJson.trim().includes('@')
      ? notifSetting.valueJson.trim()
      : null;

  let resolvedEmail =
    settingEmail ||
    env.ADMIN_EMAIL ||
    env.CONTACT_RECEIVER_EMAIL ||
    env.SMTP_USER ||
    null;

  if (!resolvedEmail) {
    const adminUser = await prisma.user.findFirst({
      where: {
        deletedAt: null,
        status: 'ACTIVE',
        userRoles: { some: { role: { key: 'SUPER_ADMIN' } } },
      },
      orderBy: { createdAt: 'asc' },
      select: { email: true },
    });
    resolvedEmail = adminUser?.email || null;
  }

  const rawWhatsapp =
    typeof whatsappSetting?.valueJson === 'string' && whatsappSetting.valueJson.trim()
      ? whatsappSetting.valueJson.trim()
      : DEFAULT_SUPPORT_WHATSAPP_NUMBER;

  return {
    email: resolvedEmail,
    whatsappDigits: normalizeWhatsAppDigits(rawWhatsapp),
  };
}

async function dispatchWhatsAppAlert(
  prisma: PrismaClient,
  params: {
    eventType: string;
    toDigits: string;
    message: string;
    relatedEntityId?: string | null;
  }
): Promise<void> {
  const env = getEnvConfig();
  const deepLinkUrl = `https://wa.me/${params.toDigits}?text=${encodeURIComponent(params.message)}`;
  let status: AdminAlertStatus = AdminAlertStatus.SKIPPED_NOT_CONFIGURED;
  let errorMessage: string | null = null;

  try {
    if (testWhatsAppHook) {
      await testWhatsAppHook({
        toDigits: params.toDigits,
        message: params.message,
        eventType: params.eventType,
      });
      status = AdminAlertStatus.SENT;
    } else if (env.WHATSAPP_CLOUD_ACCESS_TOKEN && env.WHATSAPP_CLOUD_PHONE_NUMBER_ID) {
      const resp = await fetch(
        `https://graph.facebook.com/v20.0/${encodeURIComponent(env.WHATSAPP_CLOUD_PHONE_NUMBER_ID)}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.WHATSAPP_CLOUD_ACCESS_TOKEN}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: params.toDigits,
            type: 'text',
            text: { body: params.message },
          }),
        }
      );
      if (!resp.ok) {
        const bodyText = await resp.text().catch(() => '');
        throw new Error(`WhatsApp Cloud API HTTP ${resp.status}: ${bodyText.slice(0, 240)}`);
      }
      status = AdminAlertStatus.SENT;
    } else if (env.WHATSAPP_WEBHOOK_URL) {
      const resp = await fetch(env.WHATSAPP_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: params.toDigits,
          message: params.message,
          eventType: params.eventType,
          deepLinkUrl,
        }),
      });
      if (!resp.ok) {
        throw new Error(`WhatsApp webhook HTTP ${resp.status}`);
      }
      status = AdminAlertStatus.SENT;
    }
  } catch (err: any) {
    status = AdminAlertStatus.FAILED;
    errorMessage = String(err?.message || err || 'WhatsApp dispatch error').slice(0, 500);
  }

  await prisma.adminNotificationLog.create({
    data: {
      eventType: params.eventType,
      channel: AdminAlertChannel.WHATSAPP,
      status,
      recipient: params.toDigits,
      subject: params.eventType,
      messagePreview: params.message,
      deepLinkUrl,
      errorMessage,
      relatedEntityId: params.relatedEntityId ?? null,
    },
  });
}

export interface InfluencerSaleNotificationInput {
  commissionId: string;
  orderNumber: string;
  influencerName: string;
  promoCode: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string | null;
  templateName: string;
  currency: string;
  originalAmountMinor: number;
  discountAmountMinor: number;
  finalPaidMinor: number;
  commissionBps: number;
  commissionAmountMinor: number;
  paidAt: Date;
  transactionStatus: string;
}

/**
 * Send Admin Email + WhatsApp alerts and persist `AdminNotificationLog` entries
 * when a customer completes a paid purchase using an influencer promo code.
 */
export async function notifyAdminOfInfluencerSale(
  prisma: PrismaClient,
  input: InfluencerSaleNotificationInput
): Promise<void> {
  if (!(prisma as any).adminNotificationLog) return;

  const { email, whatsappDigits } = await resolveAdminNotificationTargets(prisma);
  const curr = (input.currency || 'INR') as SupportedCurrency;
  const originalFormatted = formatMinorCurrency(input.originalAmountMinor, curr);
  const discountFormatted = formatMinorCurrency(input.discountAmountMinor, curr);
  const finalPaidFormatted = formatMinorCurrency(input.finalPaidMinor, curr);
  const commissionFormatted = formatMinorCurrency(input.commissionAmountMinor, curr);
  const commissionPercentLabel = `${(input.commissionBps / 100).toFixed(0)}%`;
  const orderDateLabel = input.paidAt.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';

  const summaryText = [
    `The Invite Studio — Influencer Sale (${input.promoCode})`,
    `Influencer: ${input.influencerName}`,
    `Customer: ${input.customerName} (${input.customerEmail})${input.customerPhone ? ` / ${input.customerPhone}` : ''}`,
    `Template: ${input.templateName}`,
    `Original: ${originalFormatted} | Discount: -${discountFormatted} | Paid: ${finalPaidFormatted}`,
    `Commission (${commissionPercentLabel}): ${commissionFormatted}`,
    `Order: ${input.orderNumber} (${input.transactionStatus})`,
  ].join('\n');

  // 1. Dispatch & log Email alert
  if (email) {
    let emailStatus: AdminAlertStatus = AdminAlertStatus.SKIPPED_NOT_CONFIGURED;
    let emailError: string | null = null;
    try {
      const canSend =
        isEmailDeliveryConfigured() || process.env.NODE_ENV !== 'production';
      if (canSend) {
        const res = await sendInfluencerSaleEmail({
          to: email,
          influencerName: input.influencerName,
          promoCode: input.promoCode,
          customerName: input.customerName,
          customerEmail: input.customerEmail,
          customerPhone: input.customerPhone,
          templateName: input.templateName,
          orderNumber: input.orderNumber,
          originalFormatted,
          discountFormatted,
          finalPaidFormatted,
          commissionFormatted,
          commissionPercentLabel,
          orderDateLabel,
          transactionStatus: input.transactionStatus,
        });
        emailStatus = res.delivered
          ? AdminAlertStatus.SENT
          : AdminAlertStatus.SKIPPED_NOT_CONFIGURED;
      }
    } catch (err: any) {
      emailStatus = AdminAlertStatus.FAILED;
      emailError = String(err?.message || err).slice(0, 500);
    }

    await prisma.adminNotificationLog.create({
      data: {
        eventType: 'INFLUENCER_SALE',
        channel: AdminAlertChannel.EMAIL,
        status: emailStatus,
        recipient: email,
        subject: `Influencer Sale ${input.promoCode} — ${finalPaidFormatted} (${input.orderNumber})`,
        messagePreview: summaryText,
        errorMessage: emailError,
        relatedEntityId: input.commissionId,
      },
    });
  }

  // 2. Dispatch & log WhatsApp alert
  await dispatchWhatsAppAlert(prisma, {
    eventType: 'INFLUENCER_SALE',
    toDigits: whatsappDigits,
    message: summaryText,
    relatedEntityId: input.commissionId,
  });

  if (email || whatsappDigits) {
    await prisma.influencerCommission
      .update({
        where: { id: input.commissionId },
        data: { adminNotifiedAt: new Date() },
      })
      .catch(() => {});
  }
}

export interface WithdrawalNotificationInput {
  withdrawalId: string;
  requestNumber: string;
  influencerName: string;
  influencerEmail: string;
  promoCode: string;
  upiId: string;
  amountMinor: number;
  currency: string;
  createdAt: Date;
}

/**
 * Send Admin Email + WhatsApp alerts and persist `AdminNotificationLog` entries
 * when an influencer requests a manual UPI payout withdrawal.
 */
export async function notifyAdminOfWithdrawalRequest(
  prisma: PrismaClient,
  input: WithdrawalNotificationInput
): Promise<void> {
  if (!(prisma as any).adminNotificationLog) return;

  const { email, whatsappDigits } = await resolveAdminNotificationTargets(prisma);
  const curr = (input.currency || 'INR') as SupportedCurrency;
  const amountFormatted = formatMinorCurrency(input.amountMinor, curr);
  const requestDateLabel = input.createdAt.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';

  const summaryText = [
    `The Invite Studio — Withdrawal Request (${input.requestNumber})`,
    `Influencer: ${input.influencerName} (${input.promoCode})`,
    `Amount: ${amountFormatted}`,
    `GPay / UPI ID: ${input.upiId}`,
    `Requested: ${requestDateLabel} — Status: PENDING`,
  ].join('\n');

  if (email) {
    let emailStatus: AdminAlertStatus = AdminAlertStatus.SKIPPED_NOT_CONFIGURED;
    let emailError: string | null = null;
    try {
      const canSend =
        isEmailDeliveryConfigured() || process.env.NODE_ENV !== 'production';
      if (canSend) {
        const res = await sendWithdrawalRequestEmail({
          to: email,
          requestNumber: input.requestNumber,
          influencerName: input.influencerName,
          influencerEmail: input.influencerEmail,
          promoCode: input.promoCode,
          upiId: input.upiId,
          amountFormatted,
          requestDateLabel,
        });
        emailStatus = res.delivered
          ? AdminAlertStatus.SENT
          : AdminAlertStatus.SKIPPED_NOT_CONFIGURED;
      }
    } catch (err: any) {
      emailStatus = AdminAlertStatus.FAILED;
      emailError = String(err?.message || err).slice(0, 500);
    }

    await prisma.adminNotificationLog.create({
      data: {
        eventType: 'WITHDRAWAL_REQUEST',
        channel: AdminAlertChannel.EMAIL,
        status: emailStatus,
        recipient: email,
        subject: `Payout Request ${input.requestNumber} — ${amountFormatted} (${input.influencerName})`,
        messagePreview: summaryText,
        errorMessage: emailError,
        relatedEntityId: input.withdrawalId,
      },
    });
  }

  await dispatchWhatsAppAlert(prisma, {
    eventType: 'WITHDRAWAL_REQUEST',
    toDigits: whatsappDigits,
    message: summaryText,
    relatedEntityId: input.withdrawalId,
  });
}

