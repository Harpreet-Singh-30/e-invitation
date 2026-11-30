# Dev & Migration Safety Guide

## Local Dev / Test Database Setup
PostgreSQL is installed locally on `localhost:5432` with role `wedding_admin`.

1. **Local Dev Database (`server/.env.local` or dev override):**
   ```env
   DATABASE_URL="postgresql://wedding_admin:admin123@localhost:5432/wedding_saas?schema=public"
   DIRECT_URL="postgresql://wedding_admin:admin123@localhost:5432/wedding_saas?schema=public"
   ```
2. **Throwaway Test Database (`TEST_DATABASE_URL`):**
   Tests automatically use `TEST_DATABASE_URL` (default `postgresql://wedding_admin:admin123@localhost:5432/invitehub_test?schema=public`) and reset `invitehub_test` safely without ever touching remote Supabase hosts.
3. **Production / Shared Cloud Safety Guard:**
   - Set `PRODUCTION_DATABASE_HOST` in your environment.
   - `npm run db:migrate:safe` (`scripts/safe-migrate.mjs`) and `npm run db:seed` (`prisma/seed.ts`) refuse to execute against `PRODUCTION_DATABASE_HOST` or any remote `.supabase.com` / `.supabase.co` / `.neon.tech` host unless `CONFIRM_PRODUCTION_MIGRATION=yes` is explicitly set.
4. **Supabase RLS (H1):**
   Migration `20261128020000_hardening_rls_key_version_and_settings` enables default-deny `ROW LEVEL SECURITY` across all `public` tables with zero policies for `anon` or `authenticated`. The Express role bypasses RLS as intended while direct PostgREST access is blocked.

