# The Invite Studio — Pre-Production Readiness Checklist

**Last Updated:** 2026-12-14  
**Automated Checks:** ✅ Passing (`npm run typecheck` clean; `npm test` `69` passed / `0` failed — see Loophole #1 note below)  
**Production Go-Live:** ⏳ Pending Manual Infra, Storage, Legal & QA Sign-Off

---

## ✅ Verified Automated Guards in Codebase

1. **Environment Validation (`server/src/config/env.ts`)**: Enforces 32+ char distinct `JWT_SECRET` / `JWT_REFRESH_SECRET` (blocks placeholders), requires `HOUSEHOLD_CODE_PEPPER` (16+ chars) and `HOUSEHOLD_CODE_ENCRYPTION_KEY` (32+ chars) in production with `_PREV` rotation keys, rejects wildcard/`http://` violations in `CORS_ORIGIN`, requires Gmail SMTP (`SMTP_USER`/`SMTP_PASS`) for production OTP/reset flows, and blocks `ENABLE_SIMULATED_CHECKOUT=true` in production.
2. **CORS Allowlist (`server/src/config/cors.ts`)**: Explicit origin matching; `localhost` allowed only with `CORS_ALLOW_LOCALHOST=true`; blocks arbitrary `.vercel.app` origins.
3. **Database & Migration Guards (`server/src/lib/dbGuard.ts`, `server/scripts/safe-migrate.mjs`)**: `DEV_DATABASE_HOSTS` / `PRODUCTION_DATABASE_HOST` allowlist prevents accidental dev commands against production; production migrations require `CONFIRM_PRODUCTION_MIGRATION=yes`.
4. **PostgreSQL Row-Level Security (`server/src/lib/rlsCheck.ts`)**: Startup check validates every `public` schema table has `rowsecurity = true` with zero `anon`/`authenticated` PostgREST policies. *(Note: On Vercel serverless, non-exit logging applies if misconfigured—must still be verified manually on production DB.)*
5. **PostgreSQL Rate Limiting (`server/src/lib/pgRateLimitStore.ts`)**: Shared database store across instances (`api:`, `auth:`, `gateip:`, `subip:`, `subslug:`, `contactip:`, global slug escalation).
6. **Payment & Webhook Security (`server/src/modules/checkout/razorpayGateway.ts`, `server/src/routes/webhooks.ts`)**: Raw-body HMAC verification, `ProcessedWebhookEvent` idempotency, immediate unpublish on `payment.dispute.created` and refunds.
7. **Media Upload Validation (`server/src/lib/mediaValidation.ts`, `server/src/lib/mediaProcessor.ts`, `server/src/index.ts`)**: SVG/active markup blocked by extension, MIME, magic bytes, and `/uploads` CSP (`default-src 'none'; sandbox` + `X-Content-Type-Options: nosniff`); Sharp strips EXIF/GPS metadata and generates `thumb`/`display`/`og` variants.
8. **Publishing, Privacy Gate & Spam Protection (`server/src/routes/publicInvitations.ts`, `server/src/lib/gateHtml.ts`)**: Pay-to-publish transaction enforces `PAID` order + `ACTIVE` entitlement + `>= 1` visible event; server-rendered gate blocks private content; signed preview tokens & `?guest=` token hashing prevent leaks; `_formToken` HMAC (min 2s dwell) + `_hp` honeypot + duplicate wish dedup enforced.
9. **Partner Role Isolation (`server/src/middleware/auth.ts`, `server/src/routes/partner.ts`, `server/src/routes/adminPartners.ts`)**: Strict `requireHostAccess` / `requirePartnerRole` / `requirePermission` separation across customer, partner, and staff routes.

---

## ⏳ Manual Pre-Production Steps Required Before Launch

### A. Production Database & RLS
- [ ] Provision managed production PostgreSQL (e.g., Supabase) with automated daily backups (30-day retention) and tested restore runbook.
- [ ] Configure `PRODUCTION_DATABASE_HOST` and exclude it from `DEV_DATABASE_HOSTS`; enforce pooler flags (`?pgbouncer=true&connection_limit=1`).
- [ ] Run all 8 Prisma migrations cleanly: `CONFIRM_PRODUCTION_MIGRATION=yes npm --workspace=server run db:migrate:deploy`.
- [ ] Seed baseline config: `18` `PlatformSetting` keys, `10` CMS `ContentType` rows, `14` sections, `10` permissions / `7` roles, and canonical themes (verify `royal-maroon`, `modern-floral`, `classic-gold` are hidden/marked inactive if avoiding duplicate catalog cards).
- [ ] Verify every table in PostgreSQL `public` schema has `rowsecurity = true`.

### B. Persistent Cloud Media Storage & Video Processing
- [ ] Configure `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` (or Cloudinary credentials) so production uploads **never** hit ephemeral Vercel `/tmp/uploads`.
- [ ] Attach CDN caching and test signed direct uploads end-to-end.
- [ ] Verify video processing strategy: serverless Node environments without `ffmpeg`/`ffprobe` binaries cannot run local child-process probes/GIF-to-MP4 conversions (`server/src/lib/mediaProcessor.ts`); either deploy an external media worker/container or disable direct binary video transcoding until worker infrastructure is attached.

### C. Vercel / Serverless Scheduled Maintenance
- [ ] Configure external cron / Vercel Cron jobs for background maintenance that only runs via `setInterval` on stateful Node servers (`!process.env.VERCEL`):
  - `expireStaleCheckouts()` (every 5 minutes for 15-minute quote/coupon/credit reservation expiry)
  - `purgeExpiredRateLimitEntries()` (hourly cleanup)
  - Invitation post-expiry grace archival (`publishing.retention_grace_days`)

### D. Razorpay Live & Partner Payout Ops
- [ ] Set live keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`), ensure `ENABLE_SIMULATED_CHECKOUT` is unset/false, and register production webhook endpoint for `payment.captured`, `payment.failed`, `payment.dispute.created`, `refund.*`.
- [ ] Configure `admin.notification_email` and Gmail SMTP credentials (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`) so OTP emails, password resets, and Partner sale/withdrawal alerts deliver cleanly.
- [ ] Test Partner portal flow end-to-end: promo URL carry-forward (`?promo=CODE`) -> checkout commission accrual -> Partner withdrawal request -> Admin UTR settlement email.

### E. Tax, Legal & Production Secrets
- [ ] Obtain Chartered Accountant confirmation for GST SAC `997331` and `18%` (`1800` bps) `TAX_INCLUSIVE` breakdown on receipts.
- [ ] Update `platform.brand_name` (`The Invite Studio` if overriding seeded `'InviteHub'`) and `support.whatsapp_number` in Admin Settings.
- [ ] Publish legally reviewed Privacy Policy (household code AES-GCM encryption, OTP/OAuth data, `365 + 90` retention) and Terms of Service.
- [ ] Rotate all production secrets cleanly (`JWT_SECRET`, `JWT_REFRESH_SECRET`, `HOUSEHOLD_CODE_PEPPER`, `HOUSEHOLD_CODE_ENCRYPTION_KEY`) and configure strict `CORS_ORIGIN` (`https://...`, `CORS_ALLOW_LOCALHOST` unset) and `APP_URL`.

### F. Browser QA, Native i18n & Security Review
- [ ] Run manual cross-device browser QA across desktop (`1280px`) and mobile (`390px`):
  - Cover Gate open -> countdown -> families/story/events/gallery/videos -> direct RSVP -> guestbook wish -> ICS download -> Google Maps link
  - Gallery phone hover previews & Template Preview desktop/published parity
  - Registry Editor (`InvitationEditor.tsx`) save/load round-trip across wedding presets, event images, footer social links, and non-wedding categories
  - Management tabs (`InvitationManagement.tsx`): guest households, magic links, RSVPs, guestbook approve/reject, CSV export
- [ ] Conduct native linguistic QA review of Hindi (`hi`) and Punjabi (`pa`) strings in `packages/shared/ui-strings-review.csv` (`108` keys).
- [ ] Remediate E2E publish setup silent-skip in [server/tests/phase4d4e.e2e.test.ts](server/tests/phase4d4e.e2e.test.ts#L229-L265) so automated CI exercises live published RSVP + guestbook assertions.
- [ ] Run `npm audit`, external OWASP review, `/healthz` uptime monitoring, and APM error tracking (e.g. Sentry).

---

## Verification Command Reference
```bash
npm run typecheck    # Must exit 0 across @invitehub/shared, server, web
npm run build        # Full production bundle check
npm test             # Node integration & security test suites (69 cases as of 2026-12-14)
```
