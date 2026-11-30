import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// Load server/.env if present using Node 22 native loader
const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envPath);
}

const rawUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!rawUrl) {
  console.error('Missing DATABASE_URL / DIRECT_URL');
  process.exit(1);
}

const parsed = new URL(rawUrl);
const host = parsed.hostname.toLowerCase();
const prodHost = process.env.PRODUCTION_DATABASE_HOST?.trim().toLowerCase();
const devHosts = new Set(
  (process.env.DEV_DATABASE_HOSTS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
);
const isLocalhost = host === 'localhost' || host === '127.0.0.1' || host === '::1';
const isAllowedDevHost = isLocalhost || devHosts.has(host);
const looksCloudShared =
  host.endsWith('.supabase.com') || host.endsWith('.supabase.co') || host.endsWith('.neon.tech');
const isProdMatch = Boolean(prodHost && host === prodHost);

if ((isProdMatch || (looksCloudShared && !isAllowedDevHost)) && process.env.CONFIRM_PRODUCTION_MIGRATION !== 'yes') {
  console.error(
    `REFUSED: Migration target "${host}" is protected (${isProdMatch ? 'PRODUCTION_DATABASE_HOST' : 'unlisted remote cloud DB'}).\n` +
      `Add the host to DEV_DATABASE_HOSTS (if early-dev) or set CONFIRM_PRODUCTION_MIGRATION=yes after explicit confirmation.`
  );
  process.exit(1);
}

const subcmd = process.argv.slice(2);
const prismaArgs = subcmd.length > 0 ? subcmd : ['migrate', 'deploy'];
const prismaBin = path.resolve(process.cwd(), 'node_modules/.bin/prisma');
execFileSync(prismaBin, prismaArgs, { stdio: 'inherit', env: process.env });
