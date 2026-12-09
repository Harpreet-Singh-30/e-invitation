import nodemailer, { type Transporter } from 'nodemailer';
import { getEnvConfig } from '../config/env';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface SendMailResult {
  delivered: boolean;
  devFallback: boolean;
}

type MailSenderOverride = (msg: EmailMessage) => Promise<void>;

let cachedTransporter: Transporter | null = null;
let cachedTransportKey = '';
let testMailSender: MailSenderOverride | null = null;

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** True when Gmail / SMTP credentials are configured in the server environment. */
export function isEmailDeliveryConfigured(): boolean {
  const env = getEnvConfig();
  return Boolean(env.SMTP_USER && env.SMTP_PASS);
}

/** Register or clear an in-memory email sender hook for automated tests. */
export function setMailSenderForTests(sender: MailSenderOverride | null): void {
  testMailSender = sender;
}

function getTransporter(): Transporter | null {
  const env = getEnvConfig();
  if (!env.SMTP_USER || !env.SMTP_PASS) {
    return null;
  }

  const normalizedPass = env.SMTP_HOST.toLowerCase().includes('gmail')
    ? env.SMTP_PASS.replace(/\s+/g, '')
    : env.SMTP_PASS;
  const cacheKey = `${env.SMTP_HOST}:${env.SMTP_PORT}:${env.SMTP_USER}`;

  if (!cachedTransporter || cachedTransportKey !== cacheKey) {
    cachedTransporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: normalizedPass,
      },
    });
    cachedTransportKey = cacheKey;
  }

  return cachedTransporter;
}

async function sendEmail(message: EmailMessage): Promise<SendMailResult> {
  if (testMailSender) {
    await testMailSender(message);
    return { delivered: true, devFallback: false };
  }

  const env = getEnvConfig();
  const transporter = getTransporter();

  if (!transporter) {
    if (env.NODE_ENV === 'production') {
      throw new Error('EMAIL_DELIVERY_NOT_CONFIGURED');
    }
    console.log(
      `\n[InviteHub Dev Mailer -> ${message.to}]\nSubject: ${message.subject}\n${message.text}\n`
    );
    return { delivered: false, devFallback: true };
  }

  const fromAddress = env.EMAIL_FROM || `InviteHub <${env.SMTP_USER}>`;
  await transporter.sendMail({
    from: fromAddress,
    to: message.to,
    subject: message.subject,
    text: message.text,
    html: message.html,
  });

  return { delivered: true, devFallback: false };
}

/** Send a 6-digit signup verification OTP email via Gmail SMTP. */
export async function sendSignupOtpEmail(params: {
  to: string;
  name: string;
  otp: string;
  expiresMinutes: number;
}): Promise<SendMailResult> {
  const safeName = escapeHtml(params.name || 'there');
  const safeOtp = escapeHtml(params.otp);

  return sendEmail({
    to: params.to,
    subject: `${params.otp} is your InviteHub verification code`,
    text: [
      `Hi ${params.name || 'there'},`,
      '',
      `Use this verification code to confirm your InviteHub account:`,
      `${params.otp}`,
      '',
      `This code expires in ${params.expiresMinutes} minutes.`,
      `If you did not try to create an account, you can safely ignore this email.`,
    ].join('\n'),
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #fff9f6; border: 1px solid #f5d0c5; border-radius: 16px;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h1 style="margin: 0; font-size: 22px; color: #9f1239;">InviteHub</h1>
          <p style="margin: 6px 0 0; font-size: 13px; color: #64748b;">Verify your email address</p>
        </div>
        <p style="font-size: 15px; color: #1e293b; line-height: 1.5;">Hi ${safeName},</p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6;">
          Enter the 6-digit verification code below to activate your InviteHub account:
        </p>
        <div style="margin: 24px 0; padding: 18px; background: #ffffff; border: 1px solid #fecdd3; border-radius: 12px; text-align: center;">
          <span style="font-family: monospace; font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #be123c;">${safeOtp}</span>
        </div>
        <p style="font-size: 13px; color: #64748b; line-height: 1.5;">
          This code expires in <strong>${params.expiresMinutes} minutes</strong>. Never share it with anyone.
        </p>
        <p style="font-size: 12px; color: #94a3b8; margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 14px;">
          If you didn't request this signup verification, you can safely ignore this message.
        </p>
      </div>
    `,
  });
}

/** Send a single-use password reset link email via Gmail SMTP. */
export async function sendPasswordResetEmail(params: {
  to: string;
  name: string;
  resetUrl: string;
  expiresMinutes: number;
}): Promise<SendMailResult> {
  const safeName = escapeHtml(params.name || 'there');
  const safeUrl = escapeHtml(params.resetUrl);

  return sendEmail({
    to: params.to,
    subject: 'Reset your InviteHub password',
    text: [
      `Hi ${params.name || 'there'},`,
      '',
      `We received a request to reset the password for your InviteHub account.`,
      `Open this link within ${params.expiresMinutes} minutes to set a new password:`,
      params.resetUrl,
      '',
      `If you didn't request a password reset, you can safely ignore this email.`,
    ].join('\n'),
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #fff9f6; border: 1px solid #f5d0c5; border-radius: 16px;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h1 style="margin: 0; font-size: 22px; color: #9f1239;">InviteHub</h1>
          <p style="margin: 6px 0 0; font-size: 13px; color: #64748b;">Password Reset Request</p>
        </div>
        <p style="font-size: 15px; color: #1e293b; line-height: 1.5;">Hi ${safeName},</p>
        <p style="font-size: 14px; color: #475569; line-height: 1.6;">
          Click the button below to choose a new password for your InviteHub account. This link works once and expires in <strong>${params.expiresMinutes} minutes</strong>.
        </p>
        <div style="margin: 26px 0; text-align: center;">
          <a href="${safeUrl}" style="display: inline-block; padding: 13px 28px; background: linear-gradient(90deg, #e11d48, #be123c); color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; border-radius: 10px;">
            Reset Password
          </a>
        </div>
        <p style="font-size: 12px; color: #64748b; word-break: break-all; line-height: 1.5;">
          If the button doesn't open, paste this link into your browser:<br />
          <a href="${safeUrl}" style="color: #be123c;">${safeUrl}</a>
        </p>
        <p style="font-size: 12px; color: #94a3b8; margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 14px;">
          If you didn't request this password reset, no action is needed and your password remains unchanged.
        </p>
      </div>
    `,
  });
}

/** Notify studio support email when a visitor submits the public /contact inquiry form. */
export async function sendContactInquiryEmail(params: {
  to: string;
  referenceId: string;
  name: string;
  email: string;
  phone?: string;
  occasion: string;
  eventDate?: string;
  message: string;
}): Promise<SendMailResult> {
  const safeName = escapeHtml(params.name);
  const safeEmail = escapeHtml(params.email);
  const safePhone = escapeHtml(params.phone || 'Not provided');
  const safeOccasion = escapeHtml(params.occasion);
  const safeDate = escapeHtml(params.eventDate || 'Flexible / TBD');
  const safeMsg = escapeHtml(params.message).replace(/\n/g, '<br />');
  const safeRef = escapeHtml(params.referenceId);

  return sendEmail({
    to: params.to,
    subject: `[The Invite Studio] New ${params.occasion} Inquiry (${params.referenceId}) — ${params.name}`,
    text: [
      `New Studio Support Inquiry (${params.referenceId})`,
      `Name: ${params.name}`,
      `Email: ${params.email}`,
      `Phone / WhatsApp: ${params.phone || 'Not provided'}`,
      `Occasion: ${params.occasion}`,
      `Event Date: ${params.eventDate || 'Flexible / TBD'}`,
      '',
      'Message:',
      params.message,
    ].join('\n'),
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 0 auto; padding: 28px; background: #FAF9F6; border: 1px solid #D4AF37; border-radius: 18px; color: #0F2D56;">
        <div style="text-align: center; border-bottom: 1px solid rgba(212,175,55,0.35); padding-bottom: 16px; margin-bottom: 20px;">
          <div style="font-size: 11px; letter-spacing: 0.22em; text-transform: uppercase; color: #B58E24; font-weight: 700;">The Invite Studio • Support Team</div>
          <h1 style="margin: 6px 0 0; font-size: 22px; color: #0F2D56;">New Contact Inquiry</h1>
          <p style="margin: 6px 0 0; font-size: 12px; color: #4A5B78;">Reference ID: <strong>${safeRef}</strong></p>
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 18px;">
          <tr><td style="padding: 6px 0; color: #4A5B78; width: 140px;">Host Name:</td><td style="padding: 6px 0; font-weight: 600;">${safeName}</td></tr>
          <tr><td style="padding: 6px 0; color: #4A5B78;">Email:</td><td style="padding: 6px 0;"><a href="mailto:${safeEmail}" style="color: #0F2D56;">${safeEmail}</a></td></tr>
          <tr><td style="padding: 6px 0; color: #4A5B78;">WhatsApp / Phone:</td><td style="padding: 6px 0;">${safePhone}</td></tr>
          <tr><td style="padding: 6px 0; color: #4A5B78;">Celebration:</td><td style="padding: 6px 0; font-weight: 600; color: #B58E24;">${safeOccasion}</td></tr>
          <tr><td style="padding: 6px 0; color: #4A5B78;">Target Date:</td><td style="padding: 6px 0;">${safeDate}</td></tr>
        </table>
        <div style="background: #FFFDF9; border: 1px solid rgba(212,175,55,0.4); border-radius: 12px; padding: 16px; font-size: 14px; line-height: 1.6; color: #1E3A5F;">
          ${safeMsg}
        </div>
      </div>
    `,
  });
}

/** Notify Admin email when a customer completes a purchase using an influencer promo code. */
export async function sendInfluencerSaleEmail(params: {
  to: string;
  influencerName: string;
  promoCode: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string | null;
  templateName: string;
  orderNumber: string;
  originalFormatted: string;
  discountFormatted: string;
  finalPaidFormatted: string;
  commissionFormatted: string;
  commissionPercentLabel: string;
  orderDateLabel: string;
  transactionStatus: string;
}): Promise<SendMailResult> {
  return sendEmail({
    to: params.to,
    subject: `[The Invite Studio] Influencer Sale ${params.promoCode}: ${params.finalPaidFormatted} (${params.orderNumber})`,
    text: [
      `New Influencer Referral Sale`,
      `Influencer: ${params.influencerName} (${params.promoCode})`,
      `Order: ${params.orderNumber} (${params.transactionStatus})`,
      `Date: ${params.orderDateLabel}`,
      `Customer: ${params.customerName} <${params.customerEmail}>${params.customerPhone ? ` | ${params.customerPhone}` : ''}`,
      `Template: ${params.templateName}`,
      `Original Price: ${params.originalFormatted}`,
      `Discount: -${params.discountFormatted}`,
      `Final Paid: ${params.finalPaidFormatted}`,
      `Commission (${params.commissionPercentLabel}): ${params.commissionFormatted}`,
    ].join('\n'),
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 26px; background: #FAF9F6; border: 1px solid #D4AF37; border-radius: 18px; color: #0F2D56;">
        <div style="text-align: center; border-bottom: 1px solid rgba(212,175,55,0.35); padding-bottom: 14px; margin-bottom: 18px;">
          <div style="font-size: 11px; letter-spacing: 0.2em; text-transform: uppercase; color: #B58E24; font-weight: 700;">The Invite Studio • Influencer Program</div>
          <h1 style="margin: 6px 0 0; font-size: 21px; color: #0F2D56;">New Referred Sale Completed</h1>
          <p style="margin: 6px 0 0; font-size: 12px; color: #4A5B78;">Order <strong>${escapeHtml(params.orderNumber)}</strong> • ${escapeHtml(params.orderDateLabel)}</p>
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 6px 0; color: #4A5B78; width: 165px;">Influencer:</td><td style="padding: 6px 0; font-weight: 700;">${escapeHtml(params.influencerName)}</td></tr>
          <tr><td style="padding: 6px 0; color: #4A5B78;">Promo Code:</td><td style="padding: 6px 0; font-family: monospace; font-weight: 700; color: #B58E24;">${escapeHtml(params.promoCode)}</td></tr>
          <tr><td style="padding: 6px 0; color: #4A5B78;">Customer:</td><td style="padding: 6px 0;">${escapeHtml(params.customerName)} (${escapeHtml(params.customerEmail)})${params.customerPhone ? `<br/>Phone: ${escapeHtml(params.customerPhone)}` : ''}</td></tr>
          <tr><td style="padding: 6px 0; color: #4A5B78;">Template Purchased:</td><td style="padding: 6px 0; font-weight: 600;">${escapeHtml(params.templateName)}</td></tr>
          <tr><td style="padding: 6px 0; color: #4A5B78;">Original Price:</td><td style="padding: 6px 0;">${escapeHtml(params.originalFormatted)}</td></tr>
          <tr><td style="padding: 6px 0; color: #4A5B78;">Discount Applied:</td><td style="padding: 6px 0; color: #059669;">-${escapeHtml(params.discountFormatted)}</td></tr>
          <tr><td style="padding: 6px 0; color: #4A5B78;">Final Amount Paid:</td><td style="padding: 6px 0; font-weight: 700;">${escapeHtml(params.finalPaidFormatted)}</td></tr>
          <tr><td style="padding: 6px 0; color: #4A5B78;">Influencer Commission (${escapeHtml(params.commissionPercentLabel)}):</td><td style="padding: 6px 0; font-weight: 700; color: #0F2D56;">${escapeHtml(params.commissionFormatted)}</td></tr>
          <tr><td style="padding: 6px 0; color: #4A5B78;">Status:</td><td style="padding: 6px 0; font-weight: 700;">${escapeHtml(params.transactionStatus)}</td></tr>
        </table>
      </div>
    `,
  });
}

/** Notify Admin email when an influencer requests a manual UPI payout withdrawal. */
export async function sendWithdrawalRequestEmail(params: {
  to: string;
  requestNumber: string;
  influencerName: string;
  influencerEmail: string;
  promoCode: string;
  upiId: string;
  amountFormatted: string;
  requestDateLabel: string;
}): Promise<SendMailResult> {
  return sendEmail({
    to: params.to,
    subject: `[The Invite Studio] Payout Request ${params.requestNumber}: ${params.amountFormatted} (${params.influencerName})`,
    text: [
      `New Influencer Withdrawal Request`,
      `Request Ref: ${params.requestNumber}`,
      `Influencer: ${params.influencerName} <${params.influencerEmail}>`,
      `Promo Code: ${params.promoCode}`,
      `UPI ID: ${params.upiId}`,
      `Requested Amount: ${params.amountFormatted}`,
      `Requested Date: ${params.requestDateLabel}`,
      `Status: PENDING — Process manually via GPay and mark Paid in Admin Dashboard.`,
    ].join('\n'),
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 0 auto; padding: 26px; background: #FAF9F6; border: 1px solid #D4AF37; border-radius: 18px; color: #0F2D56;">
        <div style="text-align: center; border-bottom: 1px solid rgba(212,175,55,0.35); padding-bottom: 14px; margin-bottom: 18px;">
          <div style="font-size: 11px; letter-spacing: 0.2em; text-transform: uppercase; color: #B58E24; font-weight: 700;">The Invite Studio • Payout Request</div>
          <h1 style="margin: 6px 0 0; font-size: 21px; color: #0F2D56;">Withdrawal Request Pending Review</h1>
          <p style="margin: 6px 0 0; font-size: 12px; color: #4A5B78;">Ref <strong>${escapeHtml(params.requestNumber)}</strong> • ${escapeHtml(params.requestDateLabel)}</p>
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 6px 0; color: #4A5B78; width: 155px;">Influencer:</td><td style="padding: 6px 0; font-weight: 700;">${escapeHtml(params.influencerName)}</td></tr>
          <tr><td style="padding: 6px 0; color: #4A5B78;">Email:</td><td style="padding: 6px 0;">${escapeHtml(params.influencerEmail)}</td></tr>
          <tr><td style="padding: 6px 0; color: #4A5B78;">Promo Code:</td><td style="padding: 6px 0; font-family: monospace;">${escapeHtml(params.promoCode)}</td></tr>
          <tr><td style="padding: 6px 0; color: #4A5B78;">UPI ID (GPay):</td><td style="padding: 6px 0; font-family: monospace; font-weight: 700;">${escapeHtml(params.upiId)}</td></tr>
          <tr><td style="padding: 6px 0; color: #4A5B78;">Requested Amount:</td><td style="padding: 6px 0; font-size: 16px; font-weight: 700; color: #059669;">${escapeHtml(params.amountFormatted)}</td></tr>
        </table>
      </div>
    `,
  });
}

/** Notify Influencer email once Admin completes manual GPay transfer and marks payout Paid. */
export async function sendInfluencerPayoutPaidEmail(params: {
  to: string;
  influencerName: string;
  requestNumber: string;
  amountFormatted: string;
  upiId: string;
  utrReference: string;
  paymentNotes?: string | null;
}): Promise<SendMailResult> {
  return sendEmail({
    to: params.to,
    subject: `[The Invite Studio] Payout Sent! ${params.amountFormatted} transferred to ${params.upiId}`,
    text: [
      `Hi ${params.influencerName},`,
      '',
      `Your withdrawal request ${params.requestNumber} for ${params.amountFormatted} has been paid via UPI to ${params.upiId}.`,
      `Transaction Reference / UTR: ${params.utrReference}`,
      ...(params.paymentNotes ? [`Notes: ${params.paymentNotes}`] : []),
    ].join('\n'),
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 26px; background: #FAF9F6; border: 1px solid #D4AF37; border-radius: 18px; color: #0F2D56;">
        <h1 style="margin: 0 0 10px; font-size: 20px; color: #0F2D56;">Payout Completed!</h1>
        <p style="font-size: 14px; color: #354A6A;">Hi ${escapeHtml(params.influencerName)}, your withdrawal <strong>${escapeHtml(params.requestNumber)}</strong> for <strong>${escapeHtml(params.amountFormatted)}</strong> has been paid to <span style="font-family: monospace;">${escapeHtml(params.upiId)}</span>.</p>
        <p style="font-size: 13px; color: #0F2D56;"><strong>UTR / Reference:</strong> ${escapeHtml(params.utrReference)}</p>
        ${params.paymentNotes ? `<p style="font-size: 13px; color: #4A5B78;"><strong>Note:</strong> ${escapeHtml(params.paymentNotes)}</p>` : ''}
      </div>
    `,
  });
}

