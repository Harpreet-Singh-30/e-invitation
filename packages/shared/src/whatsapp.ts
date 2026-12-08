export const DEFAULT_SUPPORT_WHATSAPP_NUMBER = '6284716328';
export const SUPPORT_WHATSAPP_SETTING_KEY = 'support.whatsapp_number';

/**
 * Strips non-digit characters and converts 10-digit Indian mobile numbers
 * (like "6284716328") into the international `wa.me` digit string ("916284716328").
 * Already-prefixed international numbers (11–15 digits) are preserved verbatim.
 */
export function normalizeWhatsAppDigits(raw?: string | null): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^\d]/g, '')
    .replace(/^0+/, '');

  const fallbackDigits = DEFAULT_SUPPORT_WHATSAPP_NUMBER;
  const digits = cleaned || fallbackDigits;

  if (digits.length === 10) {
    return `91${digits}`;
  }
  if (digits.length >= 11 && digits.length <= 15) {
    return digits;
  }
  return `91${fallbackDigits}`;
}

/**
 * Validates Admin input for `support.whatsapp_number`.
 * Accepts strings like "6284716328", "+91 62847-16328", or international digits (10–15 digits).
 * Returns a clean normalized display string (digits only or with leading '+' removed, preserving user digits).
 */
export function validateWhatsAppNumberInput(value: unknown):
  | { ok: true; value: string }
  | { ok: false; message: string } {
  if (typeof value !== 'string') {
    return {
      ok: false,
      message: 'support.whatsapp_number must be a phone number string (e.g. 6284716328 or +91 6284716328).',
    };
  }

  const trimmed = value.trim();
  const digitsOnly = trimmed.replace(/[^\d]/g, '').replace(/^0+/, '');
  if (digitsOnly.length < 10 || digitsOnly.length > 15) {
    return {
      ok: false,
      message: 'WhatsApp number must contain between 10 and 15 digits (e.g. 6284716328 or +919876543210).',
    };
  }

  return {
    ok: true,
    value: digitsOnly,
  };
}

export interface BuildWhatsAppChatUrlOptions {
  number?: string | null;
  templateName?: string;
  categoryLabel?: string;
  priceText?: string;
  message?: string;
}

/**
 * Builds an official `https://wa.me/<digits>?text=...` URL with an optional template inquiry message.
 */
export function buildWhatsAppChatUrl(options: BuildWhatsAppChatUrlOptions = {}): string {
  const targetDigits = normalizeWhatsAppDigits(options.number);
  let text = options.message?.trim();

  if (!text) {
    if (options.templateName) {
      const catPart = options.categoryLabel ? ` (${options.categoryLabel})` : '';
      const pricePart = options.priceText ? ` priced at ${options.priceText}` : '';
      text = `Hi InviteHub team! I'm interested in the "${options.templateName}"${catPart} digital invitation template${pricePart}. Could you help me customize and launch it?`;
    } else {
      text = `Hi InviteHub team! I'd like help choosing and customizing an invitation template.`;
    }
  }

  return `https://wa.me/${targetDigits}?text=${encodeURIComponent(text)}`;
}

