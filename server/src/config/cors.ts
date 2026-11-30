import type cors from 'cors';
import type { EnvConfig } from './env';

/** Validate whether a request Origin header is strictly permitted (no wildcard subdomain matching). */
export function isOriginAllowed(origin: string | undefined, env: Pick<EnvConfig, 'CORS_ORIGINS' | 'CORS_ALLOW_LOCALHOST'>): boolean {
  if (!origin) {
    // Non-browser / same-origin server-to-server requests do not send an Origin header.
    return true;
  }

  if (origin === 'null') {
    return false;
  }

  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return false;
  }

  if (env.CORS_ORIGINS.includes(parsed.origin)) {
    return true;
  }

  if (
    env.CORS_ALLOW_LOCALHOST &&
    parsed.protocol === 'http:' &&
    (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
  ) {
    return true;
  }

  return false;
}

/** Build strict Express CORS options bound to the validated environment allowlist. */
export function createCorsOptions(env: EnvConfig): cors.CorsOptions {
  return {
    origin: (origin, callback) => {
      if (isOriginAllowed(origin, env)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
    exposedHeaders: ['Set-Cookie'],
  };
}

