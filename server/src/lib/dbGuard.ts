/**
 * H2 Verification: Guard against accidental migrations or seeds running against production databases.
 * Allows localhost and hosts explicitly allowlisted in `DEV_DATABASE_HOSTS` (comma-separated).
 * `PRODUCTION_DATABASE_HOST` always requires `CONFIRM_PRODUCTION_MIGRATION=yes` (even if also listed).
 */
export function assertSafeDatabaseTarget(
  operation: string,
  env: NodeJS.ProcessEnv = process.env
): { host: string; database: string } {
  const rawUrl = env.DIRECT_URL || env.DATABASE_URL;
  if (!rawUrl) {
    throw new Error(`${operation}: DATABASE_URL / DIRECT_URL is not configured.`);
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`${operation}: Invalid DATABASE_URL format.`);
  }

  const host = parsed.hostname.toLowerCase();
  const database = parsed.pathname.replace(/^\/+/, '');
  const prodHost = env.PRODUCTION_DATABASE_HOST?.trim().toLowerCase();
  const devHosts = new Set(
    (env.DEV_DATABASE_HOSTS || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
  const isLocalhost = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  const isAllowedDevHost = isLocalhost || devHosts.has(host);
  const looksCloudShared =
    host.endsWith('.supabase.com') || host.endsWith('.supabase.co') || host.endsWith('.neon.tech');
  const isProdMatch = Boolean(prodHost && host === prodHost);

  if ((isProdMatch || (looksCloudShared && !isAllowedDevHost)) && env.CONFIRM_PRODUCTION_MIGRATION !== 'yes') {
    throw new Error(
      `${operation} ABORTED: Target database host "${host}" matches ${
        isProdMatch ? 'PRODUCTION_DATABASE_HOST' : 'unlisted remote cloud database'
      }. Set DEV_DATABASE_HOSTS for approved dev databases or CONFIRM_PRODUCTION_MIGRATION=yes explicitly to proceed.`
    );
  }

  return { host, database };
}
