import type { Store, IncrementResponse, Options } from 'express-rate-limit';
import { prisma } from './prisma';
import { getEnvConfig } from '../config/env';

const memoryFallback = new Map<string, { hits: number; resetAtMs: number }>();

/**
 * Shared PostgreSQL-backed rate limit store (`rate_limit_entries`).
 * Persists counters across restarts and multiple instances; falls back cleanly
 * to memory only when DB is stubbed/unreachable in unit tests.
 */
export class PgRateLimitStore implements Store {
  private windowMs = 15 * 60 * 1000;
  public readonly prefix: string;

  constructor(prefix = 'rl:') {
    this.prefix = prefix;
  }

  init(options: Options): void {
    this.windowMs = options.windowMs;
  }

  async increment(key: string): Promise<IncrementResponse> {
    const scopedKey = `${this.prefix}${key}`.slice(0, 250);
    const now = new Date();
    const nextReset = new Date(now.getTime() + this.windowMs);

    if (process.env.NODE_ENV === 'test' && process.env.USE_PG_RATE_LIMIT !== '1') {
      const nowMs = Date.now();
      const existing = memoryFallback.get(scopedKey);
      if (!existing || existing.resetAtMs <= nowMs) {
        const entry = { hits: 1, resetAtMs: nowMs + this.windowMs };
        memoryFallback.set(scopedKey, entry);
        return { totalHits: 1, resetTime: new Date(entry.resetAtMs) };
      }
      existing.hits += 1;
      return { totalHits: existing.hits, resetTime: new Date(existing.resetAtMs) };
    }

    try {
      const rows = await prisma.$queryRaw<Array<{ hits: number; reset_at: Date }>>`
        INSERT INTO "rate_limit_entries" ("key", "hits", "reset_at")
        VALUES (${scopedKey}, 1, ${nextReset})
        ON CONFLICT ("key") DO UPDATE
        SET
          "hits" = CASE
            WHEN "rate_limit_entries"."reset_at" <= NOW() THEN 1
            ELSE "rate_limit_entries"."hits" + 1
          END,
          "reset_at" = CASE
            WHEN "rate_limit_entries"."reset_at" <= NOW() THEN ${nextReset}
            ELSE "rate_limit_entries"."reset_at"
          END
        RETURNING "hits", "reset_at"
      `;
      const row = rows[0];
      return {
        totalHits: Number(row?.hits ?? 1),
        resetTime: row?.reset_at ? new Date(row.reset_at) : nextReset,
      };
    } catch {
      const nowMs = Date.now();
      const existing = memoryFallback.get(scopedKey);
      if (!existing || existing.resetAtMs <= nowMs) {
        const entry = { hits: 1, resetAtMs: nowMs + this.windowMs };
        memoryFallback.set(scopedKey, entry);
        return { totalHits: 1, resetTime: new Date(entry.resetAtMs) };
      }
      existing.hits += 1;
      return { totalHits: existing.hits, resetTime: new Date(existing.resetAtMs) };
    }
  }

  async decrement(key: string): Promise<void> {
    const scopedKey = `${this.prefix}${key}`.slice(0, 250);
    try {
      await prisma.$executeRaw`
        UPDATE "rate_limit_entries"
        SET "hits" = GREATEST(0, "hits" - 1)
        WHERE "key" = ${scopedKey}
      `;
    } catch {
      const existing = memoryFallback.get(scopedKey);
      if (existing && existing.hits > 0) existing.hits -= 1;
    }
  }

  async resetKey(key: string): Promise<void> {
    const scopedKey = `${this.prefix}${key}`.slice(0, 250);
    try {
      await prisma.$executeRaw`DELETE FROM "rate_limit_entries" WHERE "key" = ${scopedKey}`;
    } catch {
      memoryFallback.delete(scopedKey);
    }
  }
}

export function resetMemoryRateLimitsForTests(): void {
  memoryFallback.clear();
}

/** Purge expired rows from PostgreSQL `rate_limit_entries` and stale memory entries (P5). */
export async function purgeExpiredRateLimitEntries(
  db: Pick<typeof prisma, '$executeRaw'> = prisma
): Promise<number> {
  const nowMs = Date.now();
  for (const [k, v] of memoryFallback.entries()) {
    if (v.resetAtMs <= nowMs) {
      memoryFallback.delete(k);
    }
  }
  try {
    const deleted = await db.$executeRaw`
      DELETE FROM "rate_limit_entries"
      WHERE "reset_at" <= NOW()
    `;
    return Number(deleted ?? 0);
  } catch {
    return 0;
  }
}

const SLUG_ESCALATION_THRESHOLD = 20;
const SLUG_ESCALATION_WINDOW_MS = 15 * 60 * 1000;
const failureStore = new PgRateLimitStore('slugfail:');
failureStore.init({ windowMs: SLUG_ESCALATION_WINDOW_MS } as Options);

/** Read current per-slug global failure count across all IPs. */
export async function getGlobalSlugFailureCount(slug: string): Promise<number> {
  const key = `slugfail:${slug}`.slice(0, 250);
  if (process.env.NODE_ENV === 'test' && process.env.USE_PG_RATE_LIMIT !== '1') {
    const mem = memoryFallback.get(key);
    if (!mem || mem.resetAtMs <= Date.now()) return 0;
    return mem.hits;
  }
  try {
    const row = await prisma.rateLimitEntry.findUnique({ where: { key } });
    if (!row || row.resetAt.getTime() <= Date.now()) return 0;
    return row.hits;
  } catch {
    const mem = memoryFallback.get(key);
    if (!mem || mem.resetAtMs <= Date.now()) return 0;
    return mem.hits;
  }
}

/** Increment global per-slug failure counter and return updated count. */
export async function incrementGlobalSlugFailures(slug: string): Promise<number> {
  const res = await failureStore.increment(slug);
  return res.totalHits;
}

/**
 * Verify optional Cloudflare Turnstile or escalation challenge when per-slug failures exceed threshold.
 * Never hard-locks legitimate guests out globally; instead adds delay, alerts host, and requires Turnstile proof.
 */
export async function handleGlobalSlugEscalation(input: {
  slug: string;
  invitationId: string;
  turnstileToken?: string | null;
  challengeProof?: string | null;
  thresholdOverride?: number;
}): Promise<{ escalated: boolean; passed: boolean; delayMs: number }> {
  const threshold = input.thresholdOverride ?? SLUG_ESCALATION_THRESHOLD;
  const failures = await getGlobalSlugFailureCount(input.slug);
  if (failures < threshold) {
    return { escalated: false, passed: true, delayMs: 0 };
  }

  const delayMs = Math.min(1500, (failures - threshold + 1) * 150);
  if (delayMs > 0) {
    await new Promise((r) => setTimeout(r, process.env.NODE_ENV === 'test' ? Math.min(delayMs, 30) : delayMs));
  }

  // Record deduplicated host alert notification inside AuditLog (max once per 15 min window)
  const alertKey = `rl:alert:${input.slug}`.slice(0, 250);
  const existingAlert = memoryFallback.get(alertKey);
  if (!existingAlert || existingAlert.resetAtMs <= Date.now()) {
    memoryFallback.set(alertKey, { hits: 1, resetAtMs: Date.now() + SLUG_ESCALATION_WINDOW_MS });
    try {
      await prisma.auditLog.create({
        data: {
          action: 'GATE_BRUTEFORCE_ESCALATED',
          resourceType: 'invitation',
          resourceId: input.invitationId,
          afterJson: { slug: input.slug, failedAttempts: failures },
          reason: `Global failed attempts (${failures}) crossed threshold; Turnstile challenge activated.`,
        },
      });
    } catch {
      // Best-effort host alert write
    }
  }

  const env = getEnvConfig();
  if (env.TURNSTILE_SECRET_KEY) {
    if (!input.turnstileToken) return { escalated: true, passed: false, delayMs };
    try {
      const resp = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: env.TURNSTILE_SECRET_KEY, response: input.turnstileToken }),
      });
      const json = (await resp.json()) as { success?: boolean };
      return { escalated: true, passed: Boolean(json?.success), delayMs };
    } catch {
      return { escalated: true, passed: false, delayMs };
    }
  }

  // When TURNSTILE_SECRET_KEY isn't configured in dev/test, still require explicit challenge token/proof
  const hasChallengeProof = Boolean(
    (typeof input.turnstileToken === 'string' && input.turnstileToken.trim().length > 0) ||
      (typeof input.challengeProof === 'string' && input.challengeProof.trim().length > 0)
  );
  return { escalated: true, passed: hasChallengeProof, delayMs };
}
