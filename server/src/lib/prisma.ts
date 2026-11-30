import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

const TRANSIENT_PRISMA_CODES = new Set(['P1001', 'P1002', 'P1008', 'P1017', 'P2024']);

/** Determine whether an error represents a transient Postgres/pooler connectivity drop. */
export function isTransientDbError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { code?: string; message?: string; constructor?: { name?: string } };
  if (err.code && TRANSIENT_PRISMA_CODES.has(err.code)) return true;
  if (err.constructor?.name === 'PrismaClientInitializationError') return true;
  const msg = err.message || '';
  return (
    msg.includes("Can't reach database server") ||
    msg.includes('Server has closed the connection') ||
    msg.includes('Connection pool') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT')
  );
}

/** Add conservative connection_limit and connect_timeout params for remote poolers when unset. */
export function buildSafeDatabaseUrl(rawUrl: string | undefined): string | undefined {
  if (!rawUrl || !rawUrl.trim()) return undefined;
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.searchParams.has('connect_timeout')) {
      parsed.searchParams.set('connect_timeout', '15');
    }
    if (parsed.hostname.includes('pooler.supabase.com') && !parsed.searchParams.has('connection_limit')) {
      parsed.searchParams.set('connection_limit', '5');
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

const safeDbUrl = buildSafeDatabaseUrl(process.env.DATABASE_URL);

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    ...(safeDbUrl ? { datasources: { db: { url: safeDbUrl } } } : {}),
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

globalForPrisma.prisma = prisma;

/**
 * Retry transient database read/auth operations when a remote pooler drops an idle socket.
 */
export async function withDbRetry<T>(
  operation: () => Promise<T>,
  retries = 2,
  delayMs = 250,
  reconnect: () => Promise<unknown> = () => prisma.$connect().catch(() => undefined)
): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await operation();
    } catch (error) {
      if (attempt >= retries || !isTransientDbError(error)) {
        throw error;
      }
      attempt += 1;
      await new Promise((r) => setTimeout(r, delayMs * attempt));
      await reconnect();
    }
  }
}

process.on('beforeExit', async () => {
  await prisma.$disconnect();
});

export default prisma;
