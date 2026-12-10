import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { DEFAULT_MAX_UPLOAD_BYTES } from '@invitehub/shared';

const INSECURE_PLACEHOLDER_SECRETS = new Set([
  'dev-secret-key-change-in-production',
  'dev-refresh-secret-change-in-production',
  'change-me',
  'secret',
  'supersecret',
  'password',
]);

const secretSchema = (name: string) =>
  z
    .string({ required_error: `${name} environment variable is required` })
    .trim()
    .min(32, `${name} must be at least 32 characters long`)
    .refine(
      (val) => !INSECURE_PLACEHOLDER_SECRETS.has(val.toLowerCase()),
      `${name} cannot use an insecure placeholder secret`
    );

function parseOriginList(raw: string | undefined): string[] {
  if (!raw) return [];
  const entries = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return entries.map((entry) => {
    if (entry.includes('*')) {
      throw new Error(`Wildcard CORS origin is forbidden: "${entry}"`);
    }
    const url = new URL(entry);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      throw new Error(`Invalid CORS_ORIGIN protocol for "${entry}"`);
    }
    return url.origin;
  });
}

const rawEnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    JWT_SECRET: secretSchema('JWT_SECRET'),
    JWT_REFRESH_SECRET: secretSchema('JWT_REFRESH_SECRET'),
    JWT_ACCESS_EXPIRY: z.string().trim().min(2).default('1h'),
    JWT_REFRESH_EXPIRY: z.string().trim().min(2).default('7d'),
    EMAIL_VERIFICATION_EXPIRY: z.string().trim().min(2).default('24h'),
    PASSWORD_RESET_EXPIRY: z.string().trim().min(2).default('1h'),
    CORS_ORIGIN: z.string().optional(),
    CORS_ALLOW_LOCALHOST: z.string().optional(),
    UPLOAD_DIR: z.string().trim().optional(),
    MAX_FILE_SIZE: z.coerce
      .number()
      .int()
      .positive()
      .max(15 * 1024 * 1024)
      .default(DEFAULT_MAX_UPLOAD_BYTES),
    RAZORPAY_KEY_ID: z.string().trim().optional(),
    RAZORPAY_KEY_SECRET: z.string().trim().optional(),
    RAZORPAY_WEBHOOK_SECRET: z.string().trim().optional(),
    ENABLE_SIMULATED_CHECKOUT: z.string().trim().optional(),
    BASIC_AUTH_USER: z.string().trim().optional(),
    BASIC_AUTH_PASS: z.string().trim().optional(),
    HOUSEHOLD_CODE_PEPPER: z.string().trim().min(16).optional(),
    HOUSEHOLD_CODE_PEPPER_PREV: z.string().trim().min(16).optional(),
    HOUSEHOLD_CODE_ENCRYPTION_KEY: z.string().trim().min(32).optional(),
    HOUSEHOLD_CODE_ENCRYPTION_KEY_PREV: z.string().trim().min(32).optional(),
    HOUSEHOLD_CODE_KEY_VERSION: z.coerce.number().int().min(1).default(1),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(1),
    TURNSTILE_SECRET_KEY: z.string().trim().optional(),
    ENABLE_EMAIL_VERIFICATION: z.string().trim().optional(),
    SMTP_HOST: z.string().trim().optional(),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).optional(),
    SMTP_USER: z.string().trim().optional(),
    SMTP_PASS: z.string().trim().optional(),
    EMAIL_FROM: z.string().trim().optional(),
    ADMIN_EMAIL: z.string().trim().optional(),
    CONTACT_RECEIVER_EMAIL: z.string().trim().optional(),
    WHATSAPP_CLOUD_ACCESS_TOKEN: z.string().trim().optional(),
    WHATSAPP_CLOUD_PHONE_NUMBER_ID: z.string().trim().optional(),
    WHATSAPP_WEBHOOK_URL: z.string().trim().optional(),
    GOOGLE_CLIENT_ID: z.string().trim().optional(),
    APP_URL: z
      .string()
      .trim()
      .optional()
      .refine((v) => !v || /^https?:\/\//i.test(v), 'APP_URL must be an http:// or https:// URL'),
  })
  .superRefine((data, ctx) => {
    if (
      data.NODE_ENV === 'production' &&
      data.ENABLE_SIMULATED_CHECKOUT?.toLowerCase() === 'true'
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ENABLE_SIMULATED_CHECKOUT'],
        message: 'ENABLE_SIMULATED_CHECKOUT cannot be enabled when NODE_ENV=production',
      });
    }
    if (data.NODE_ENV === 'production') {
      if (!data.HOUSEHOLD_CODE_PEPPER) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['HOUSEHOLD_CODE_PEPPER'],
          message: 'HOUSEHOLD_CODE_PEPPER (min 16 chars) is required in production',
        });
      }
      if (!data.HOUSEHOLD_CODE_ENCRYPTION_KEY) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['HOUSEHOLD_CODE_ENCRYPTION_KEY'],
          message: 'HOUSEHOLD_CODE_ENCRYPTION_KEY (min 32 chars) is required in production',
        });
      }
    }
    if (data.JWT_SECRET === data.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_REFRESH_SECRET'],
        message: 'JWT_REFRESH_SECRET must be distinct from JWT_SECRET',
      });
    }

    let origins: string[] = [];
    try {
      origins = parseOriginList(data.CORS_ORIGIN);
    } catch (err: any) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CORS_ORIGIN'],
        message: err?.message || 'Invalid CORS_ORIGIN configuration',
      });
    }

    if (data.NODE_ENV === 'production' && origins.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CORS_ORIGIN'],
        message: 'CORS_ORIGIN must specify at least one explicit origin in production',
      });
    }
  });

export interface EnvConfig {
  NODE_ENV: 'development' | 'test' | 'production';
  PORT: number;
  JWT_SECRET: string;
  JWT_REFRESH_SECRET: string;
  JWT_ACCESS_EXPIRY: string;
  JWT_REFRESH_EXPIRY: string;
  EMAIL_VERIFICATION_EXPIRY: string;
  PASSWORD_RESET_EXPIRY: string;
  CORS_ORIGINS: string[];
  CORS_ALLOW_LOCALHOST: boolean;
  UPLOAD_DIR?: string;
  MAX_FILE_SIZE: number;
  RAZORPAY_KEY_ID?: string;
  RAZORPAY_KEY_SECRET?: string;
  RAZORPAY_WEBHOOK_SECRET?: string;
  ENABLE_SIMULATED_CHECKOUT: boolean;
  BASIC_AUTH_USER?: string;
  BASIC_AUTH_PASS?: string;
  HOUSEHOLD_CODE_PEPPER?: string;
  HOUSEHOLD_CODE_PEPPER_PREV?: string;
  HOUSEHOLD_CODE_ENCRYPTION_KEY?: string;
  HOUSEHOLD_CODE_ENCRYPTION_KEY_PREV?: string;
  HOUSEHOLD_CODE_KEY_VERSION: number;
  TRUST_PROXY_HOPS: number;
  TURNSTILE_SECRET_KEY?: string;
  ENABLE_EMAIL_VERIFICATION: boolean;
  SMTP_HOST: string;
  SMTP_PORT: number;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  EMAIL_FROM?: string;
  ADMIN_EMAIL?: string;
  CONTACT_RECEIVER_EMAIL?: string;
  WHATSAPP_CLOUD_ACCESS_TOKEN?: string;
  WHATSAPP_CLOUD_PHONE_NUMBER_ID?: string;
  WHATSAPP_WEBHOOK_URL?: string;
  GOOGLE_CLIENT_ID?: string;
  APP_URL?: string;
}

let cachedEnv: EnvConfig | null = null;

function loadDotEnvIfNeeded(): void {
  if (process.env.NODE_ENV === 'test' || process.env.SKIP_DOTENV === '1') {
    return;
  }
  const candidate = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(candidate)) {
    return;
  }
  const loadEnvFile = (process as { loadEnvFile?: (filePath: string) => void }).loadEnvFile;
  if (typeof loadEnvFile === 'function') {
    loadEnvFile(candidate);
  }
}

/** Validate and return strict runtime configuration, failing fast on weak or missing secrets. */
export function loadEnvConfig(rawSource: NodeJS.ProcessEnv = process.env): EnvConfig {
  if (rawSource === process.env) {
    loadDotEnvIfNeeded();
  }

  const parsed = rawEnvSchema.safeParse(rawSource);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `${i.path.join('.') || 'env'}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  const d = parsed.data;
  const corsOrigins = parseOriginList(d.CORS_ORIGIN);
  const allowLocalhost =
    d.NODE_ENV !== 'production' && d.CORS_ALLOW_LOCALHOST !== 'false';

  return {
    NODE_ENV: d.NODE_ENV,
    PORT: d.PORT,
    JWT_SECRET: d.JWT_SECRET,
    JWT_REFRESH_SECRET: d.JWT_REFRESH_SECRET,
    JWT_ACCESS_EXPIRY: d.JWT_ACCESS_EXPIRY,
    JWT_REFRESH_EXPIRY: d.JWT_REFRESH_EXPIRY,
    EMAIL_VERIFICATION_EXPIRY: d.EMAIL_VERIFICATION_EXPIRY,
    PASSWORD_RESET_EXPIRY: d.PASSWORD_RESET_EXPIRY,
    CORS_ORIGINS: corsOrigins,
    CORS_ALLOW_LOCALHOST: allowLocalhost,
    UPLOAD_DIR: d.UPLOAD_DIR,
    MAX_FILE_SIZE: d.MAX_FILE_SIZE,
    RAZORPAY_KEY_ID: d.RAZORPAY_KEY_ID || undefined,
    RAZORPAY_KEY_SECRET: d.RAZORPAY_KEY_SECRET || undefined,
    RAZORPAY_WEBHOOK_SECRET: d.RAZORPAY_WEBHOOK_SECRET || undefined,
    ENABLE_SIMULATED_CHECKOUT:
      d.NODE_ENV !== 'production' && d.ENABLE_SIMULATED_CHECKOUT !== 'false',
    BASIC_AUTH_USER: d.BASIC_AUTH_USER || undefined,
    BASIC_AUTH_PASS: d.BASIC_AUTH_PASS || undefined,
    HOUSEHOLD_CODE_PEPPER: d.HOUSEHOLD_CODE_PEPPER || undefined,
    HOUSEHOLD_CODE_PEPPER_PREV: d.HOUSEHOLD_CODE_PEPPER_PREV || undefined,
    HOUSEHOLD_CODE_ENCRYPTION_KEY: d.HOUSEHOLD_CODE_ENCRYPTION_KEY || undefined,
    HOUSEHOLD_CODE_ENCRYPTION_KEY_PREV: d.HOUSEHOLD_CODE_ENCRYPTION_KEY_PREV || undefined,
    HOUSEHOLD_CODE_KEY_VERSION: d.HOUSEHOLD_CODE_KEY_VERSION,
    TRUST_PROXY_HOPS: d.TRUST_PROXY_HOPS,
    TURNSTILE_SECRET_KEY: d.TURNSTILE_SECRET_KEY || undefined,
    ENABLE_EMAIL_VERIFICATION:
      d.ENABLE_EMAIL_VERIFICATION !== undefined && d.ENABLE_EMAIL_VERIFICATION !== ''
        ? d.ENABLE_EMAIL_VERIFICATION.toLowerCase() === 'true'
        : d.NODE_ENV !== 'test',
    SMTP_HOST: d.SMTP_HOST || 'smtp.gmail.com',
    SMTP_PORT: d.SMTP_PORT ?? 465,
    SMTP_USER: d.SMTP_USER || undefined,
    SMTP_PASS: d.SMTP_PASS || undefined,
    EMAIL_FROM: d.EMAIL_FROM || undefined,
    ADMIN_EMAIL: d.ADMIN_EMAIL || undefined,
    CONTACT_RECEIVER_EMAIL: d.CONTACT_RECEIVER_EMAIL || undefined,
    WHATSAPP_CLOUD_ACCESS_TOKEN: d.WHATSAPP_CLOUD_ACCESS_TOKEN || undefined,
    WHATSAPP_CLOUD_PHONE_NUMBER_ID: d.WHATSAPP_CLOUD_PHONE_NUMBER_ID || undefined,
    WHATSAPP_WEBHOOK_URL: d.WHATSAPP_WEBHOOK_URL || undefined,
    GOOGLE_CLIENT_ID: d.GOOGLE_CLIENT_ID || undefined,
    APP_URL: d.APP_URL ? new URL(d.APP_URL).origin : undefined,
  };
}

/** Cached validated runtime configuration for application modules. */
export function getEnvConfig(): EnvConfig {
  if (!cachedEnv) {
    cachedEnv = loadEnvConfig();
  }
  return cachedEnv;
}

/** Clear cached environment configuration during automated tests. */
export function resetEnvCacheForTests(): void {
  cachedEnv = null;
}

