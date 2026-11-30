import type { PrismaClient } from '@prisma/client';

/**
 * H1 Verification: Fail fast if any table in PostgreSQL `public` schema has Row Level Security disabled.
 * Express backend connects via a privileged role (table owner or `rolbypassrls`), while Supabase
 * `anon` and `authenticated` roles remain default-denied with zero policies.
 */
export async function assertPublicTablesRlsEnabled(prisma: PrismaClient): Promise<{
  totalTables: number;
  disabledTables: string[];
}> {
  const rows = await prisma.$queryRaw<Array<{ tablename: string; rowsecurity: boolean }>>`
    SELECT tablename, rowsecurity
    FROM pg_tables
    WHERE schemaname = 'public'
    ORDER BY tablename
  `;
  const disabledTables = rows.filter((r) => !r.rowsecurity).map((r) => r.tablename);
  if (disabledTables.length > 0) {
    throw new Error(
      `RLS_DISABLED_ON_PUBLIC_TABLES: Row Level Security is disabled on: ${disabledTables.join(', ')}`
    );
  }
  return { totalTables: rows.length, disabledTables };
}

