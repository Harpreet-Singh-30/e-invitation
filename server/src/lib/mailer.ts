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

