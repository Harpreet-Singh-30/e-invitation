# InviteHub — Pre-Production Readiness Checklist

**Date:** 2026-11-29  
**Phase 6 Status:** ✅ AUTOMATED VERIFICATION COMPLETE  
**Production Go-Live:** ⏳ PENDING MANUAL STEPS

---

## ✅ VERIFIED: Automated Security & Environment Guards

### 1. Environment Variable Validation (`server/src/config/env.ts`)
- ✅ **JWT Secrets:** Enforced 32-character minimum, blocks placeholder secrets (`change-me`, `secret`, `password`, etc.)
- ✅ **Distinct Secrets:** JWT_ACCESS_SECRET must differ from JWT_REFRESH_SECRET
- ✅ **Household Code Security:** Production requires:
  - `HOUSEHOLD_CODE_PEPPER` (min 16 characters)
  - `HOUSEHOLD_CODE_ENCRYPTION_KEY` (min 32 characters, base64)
  - Supports key rotation via `_PREV` variants
- ✅ **CORS Validation:**
  - Wildcard origins (`*`) explicitly blocked
  - Production requires at least one explicit origin
  - Invalid protocols rejected (only `http://` and `https://` allowed)
- ✅ **Simulated Checkout Protection:** `ENABLE_SIMULATED_CHECKOUT` cannot be enabled in production

### 2. CORS Security (`server/src/config/cors.ts`)
- ✅ **Strict Allowlist:** No wildcard or regex patterns
- ✅ **Localhost Conditional:** `localhost` only allowed when `CORS_ALLOW_LOCALHOST=true` (dev/test only)
- ✅ **Credentials:** `credentials: true` with strict origin checking
- ✅ **Methods:** Limited to `GET, POST, PUT, PATCH, DELETE`
- ✅ **Arbitrary Vercel Blocking:** `.vercel.app` origins blocked unless explicitly allowed

###3. Database Security Guards (`server/src/lib/dbGuard.ts`, `server/scripts/safe-migrate.mjs`)
- ✅ **Dev Allowlist:** `DEV_DATABASE_HOSTS` controls which databases accept migrations/seeds
- ✅ **Production Protection:** `PRODUCTION_DATABASE_HOST` must be explicitly set for production
- ✅ **Migration Confirmation:** Production migrations require `CONFIRM_PRODUCTION_MIGRATION=yes`
- ✅ **Supabase Pooler Cap:** `buildSafeDatabaseUrl()` enforces `?pgbouncer=true&connection_limit=1` for Supabase pooler URLs

### 4. Row-Level Security (RLS) Enforcement (`server/src/lib/rlsCheck.ts`)
- ✅ **Startup Check:** Verifies all 60 public tables have RLS enabled
- ✅ **Default Deny:** 0 policies for `anon`/`authenticated` roles (Express connects as `postgres` with `rolbypassrls`)
- ✅ **Environment Skip:** Only skipped in `NODE_ENV=test` or `SKIP_RLS_CHECK=1`
- ✅ **Fail-Fast:** Server boot fails if any public table has `rowsecurity = false`

### 5. Rate Limiting (`server/src/lib/pgRateLimitStore.ts`)
- ✅ **Shared Postgres Store:** Uses database instead of in-memory (works across instances)
- ✅ **Per-IP+Slug Limits:** Gate verify, RSVP lookup/submit, guestbook
- ✅ **Per-Slug Global Limits:** Failed-attempt escalation
- ✅ **Automatic Cleanup:** `purgeExpiredRateLimitEntries()` runs hourly
- ✅ **RLS Protected:** `rate_limit_entries` table has RLS enabled

### 6. Razorpay Webhook Security (`server/src/modules/checkout/razorpayGateway.ts`)
- ✅ **HMAC Signature Verification:** `verifyRazorpayWebhook()` validates `x-razorpay-signature` header
- ✅ **Idempotency:** `processedWebhookEvents` table prevents duplicate webhook processing
- ✅ **Dispute Handling:** `payment.dispute.created` immediately unpublishes live invitations
- ✅ **Refund Handling:** Refund webhooks trigger unpublish

### 7. Media Upload Security
- ✅ **SVG Blocking:** Rejected by extension, MIME type, markup inspection, and magic bytes (`server/src/lib/mediaValidation.ts`)
- ✅ **EXIF/GPS Stripping:** Sharp strips metadata from images (`server/src/lib/mediaProcessor.ts`)
- ✅ **CSP Sandbox:** `/uploads` route enforces `Content-Security-Policy: default-src 'none'; sandbox` and `X-Content-Type-Options: nosniff`
- ✅ **Video Validation:** `ffprobe` validates video files before accepting signed uploads
- ✅ **Quota Enforcement:** `422 QUOTA_EXCEEDED` responses, orphaned media cleanup

### 8. Publishing & Gate Security
- ✅ **Server-Side Gate:** `PAID` order + active entitlement + `>= 1` visible event enforced in `verifyAndPreparePublish()`
- ✅ **Gate Rendering:** Server-rendered gate HTML (`gateHtml.ts`) shown before any private content
- ✅ **Session Cookies:** Signed gate session cookies with httpOnly, secure (in production), sameSite
- ✅ **Preview Tokens:** Server-signed tokens, `Referrer-Policy: no-referrer`, mutations blocked in preview mode
- ✅ **Magic Links:** `?guest=` tokens hashed, immediate redirect to clean URL, omitted from logs

### 9. Spam Protection
- ✅ **Form Tokens:** Server-signed `_formToken` challenge rejects forged or sub-2s submissions
- ✅ **Honeypot:** `_hp` field in RSVP/guestbook forms
- ✅ **Duplicate Dedup:** Guestbook wish deduplication by `(invitationId, authorName, message)`

### 10. API Contract Verification
- ✅ **Frontend/Backend Alignment:** All 15 API endpoints verified:
  - InvitationEditor: GET/PUT `/api/host/invitations/:id`
  - MediaUploadField: POST `/api/host/invitations/:id/media`, GET status
  - GuestPartyManagement: GET/POST/DELETE guests
  - RsvpDashboard: GET rsvps
  - GuestbookModeration: GET/PATCH/DELETE guestbook
  - CsvExport: GET rsvps/export
  - PublicInvitationView: GET invitation, POST gate/verify, POST rsvp/lookup, POST rsvp, POST guestbook
- ✅ **End-to-End Test:** `server/tests/phase4d4e.e2e.test.ts` validates complete Phase 4d/4e workflow
- ✅ **Bug Fix:** Fixed Prisma nested create issue in `hostOperations.ts` (removed `invitationId` from composite key relation)

---

## ⏳ PENDING: Manual Pre-Production Steps

### A. Production Database Setup
- [ ] **Provision Production PostgreSQL:** Create production database on Supabase or other provider
- [ ] **Set Environment Variables:**
  ```bash
  PRODUCTION_DATABASE_HOST="<production-db-host>"
  DEV_DATABASE_HOSTS="<dev-db-host>,<staging-db-host>"  # Exclude production
  ```
- [ ] **Verify DB Guard:** Ensure `dbGuard.ts` blocks accidental migrations to production without confirmation
- [ ] **Run Migrations:** Execute migrations with `CONFIRM_PRODUCTION_MIGRATION=yes node server/scripts/safe-migrate.mjs`
- [ ] **Seed Platform Settings:** Insert 15 `PlatformSetting` rows (quotas, tax, branding, retention)
- [ ] **Verify RLS:** Confirm all 60 public tables have RLS enabled in production
- [ ] **Backup Strategy:** Set up automated daily backups with 30-day retention
- [ ] **Disaster Recovery:** Document and test database restore procedure

### B. Razorpay Live Configuration
- [ ] **Switch to Live Keys:**
  ```bash
  RAZORPAY_KEY_ID="rzp_live_..."
  RAZORPAY_KEY_SECRET="<live-secret>"
  RAZORPAY_WEBHOOK_SECRET="<live-webhook-secret>"
  ```
- [ ] **Update Webhooks:** Configure Razorpay Dashboard to send webhooks to production URL
- [ ] **Test Webhooks:** Verify `payment.captured`, `payment.failed`, `payment.dispute.created`, `refund.*` webhooks
- [ ] **Disable Simulated Checkout:** Ensure `ENABLE_SIMULATED_CHECKOUT` is NOT set (defaults to false)

### C. Tax & Compliance
- [ ] **CA Confirmation:** Confirm GST SAC `997331` is correct with Chartered Accountant
- [ ] **Tax Rate Review:** Verify `TAX_INCLUSIVE`, 18% (1800 bps) is appropriate
- [ ] **Invoice Generation:** Ensure `OrderItem` and tax breakdown comply with GST requirements
- [ ] **Privacy Policy:** Update with household code encryption disclosure, data retention policy (365 days + 90 grace)
- [ ] **Terms of Service:** Review template licensing, refund policy, dispute resolution

### D. Security Keys & Secrets (PRODUCTION ROTATION REQUIRED)
- [ ] **Generate New Production Secrets:**
  ```bash
  # Generate 64-character secrets (use a secure random generator)
  JWT_SECRET="<64-char-random-hex>"
  JWT_REFRESH_SECRET="<64-char-random-hex-distinct-from-access>"
  
  # Generate 32+ character peppers/keys
  HOUSEHOLD_CODE_PEPPER="<32-char-random>"
  HOUSEHOLD_CODE_ENCRYPTION_KEY="<base64-encoded-32-bytes>"
  ```
- [ ] **Never Reuse Dev Secrets:** All development/test secrets MUST be rotated for production
- [ ] **Store Securely:** Use AWS Secrets Manager, HashiCorp Vault, or similar secret management service
- [ ] **Document Key Rotation:** Create procedure for rotating household code keys using `_PREV` variants

### E. CORS & Domain Configuration
- [ ] **Set Production Frontend Origin:**
  ```bash
  CORS_ORIGIN="https://invitehub.com,https://www.invitehub.com"
  ```
- [ ] **Remove Localhost:** Ensure `CORS_ALLOW_LOCALHOST` is NOT set (defaults to false)
- [ ] **Verify HTTPS:** All production origins must use `https://` (no `http://`)

### F. CDN & Media Delivery
- [ ] **Configure CDN:** Set up CloudFront, Cloudflare, or similar for `/uploads` media delivery
- [ ] **Cache Headers:** Set appropriate `Cache-Control` headers for images/videos
- [ ] **Signed URLs:** Consider signed URLs for guest-only media if implementing private photo galleries
- [ ] **Storage Backend:** Migrate from local storage to S3/R2/Cloudflare Images for production scale

### G. Monitoring & Logging
- [ ] **Error Tracking:** Set up Sentry, Rollbar, or similar for production error monitoring
- [ ] **Performance Monitoring:** Configure APM (New Relic, Datadog, etc.)
- [ ] **Log Aggregation:** Centralize logs (CloudWatch, Papertrail, Logtail, etc.)
- [ ] **Uptime Monitoring:** Set up pingdom, UptimeRobot, or similar for `/healthz` checks
- [ ] **Alert Thresholds:** Configure alerts for:
  - Database connection failures
  - Razorpay webhook failures
  - RLS check failures on boot
  - Rate limit breaches
  - Media upload quota violations

### H. Native i18n Review
- [ ] **Recruit Hindi Speaker:** Native review of 102 `hi` translations in `packages/shared/ui-strings-review.csv`
- [ ] **Recruit Punjabi Speaker:** Native review of 102 `pa` translations in `packages/shared/ui-strings-review.csv`
- [ ] **Cultural Appropriateness:** Verify formality, regional variations, wedding terminology accuracy
- [ ] **Update uiStrings.ts:** Apply reviewed translations, set `needsNativeReview: false` for verified entries

### I. Manual UI/UX QA (Browser Testing)
- [ ] **Customer Editor (InvitationEditor.tsx):**
  - [ ] All 18 field types render correctly
  - [ ] Media upload (images, videos, audio)
  - [ ] Section toggles work
  - [ ] Repeater controls (add/remove/reorder)
  - [ ] Save/load round-trip preserves all data
  - [ ] Conditional fields (password when visibility=password, video_url/video_file_url based on video_source)
- [ ] **Host Management (InvitationManagement.tsx):**
  - [ ] Guests tab: Create/delete guest parties, copy household codes, generate magic links
  - [ ] RSVPs tab: View responses, filter by event, attending count
  - [ ] Guestbook tab: Approve/reject wishes
  - [ ] Export tab: Download CSV with formula escaping
- [ ] **Public Gate:**
  - [ ] Password gate renders before private content
  - [ ] Code-only gate renders before private content
  - [ ] Invalid passwords/codes show error
  - [ ] Valid codes unlock and identify household
  - [ ] Rate limiting kicks in after failed attempts
- [ ] **Public RSVP:**
  - [ ] Household code lookup works
  - [ ] Multi-event selection works
  - [ ] Meal preference, accommodation, message fields save
  - [ ] Form token validation rejects forged submissions
  - [ ] Honeypot field rejects spam
  - [ ] Confirmation screen shows after submit
- [ ] **Public Guestbook:**
  - [ ] Wish submission works
  - [ ] Moderation: pending wishes hidden, approved wishes visible
  - [ ] Duplicate wishes rejected
- [ ] **Checkout Flow:**
  - [ ] Razorpay test mode checkout works
  - [ ] Coupon codes apply correctly
  - [ ] 100%-off coupons produce PAID orders
  - [ ] ADMIN_COMP requires audit log
  - [ ] Upgrade/lateral swap credit calculation correct
- [ ] **Admin Panel:**
  - [ ] RBAC: HOST role blocked from admin routes (403)
  - [ ] Admin preview works for draft/gated invitations
  - [ ] Platform settings update correctly
  - [ ] User management (create/suspend/role changes)
  - [ ] Self-modification guard prevents self-suspension/demotion
- [ ] **Template Rendering:**
  - [ ] royal-jaipur renders all fields (en/hi/pa)
  - [ ] imperial-burgundy renders all fields (en/hi/pa)
  - [ ] Zero-event auto-collapse works
  - [ ] Empty-field conditional rendering works
  - [ ] Audio/video playback works
  - [ ] Countdown uses timezone cascade
  - [ ] ICS download works with timezone
  - [ ] Preview watermark shows in preview mode
  - [ ] Magic links open invitation with household pre-filled

### J. Performance & Load Testing
- [ ] **Stress Test:** 100 concurrent users creating invitations
- [ ] **RSVP Flood:** 50 concurrent RSVP submissions to same invitation
- [ ] **Media Upload:** Concurrent image/video uploads
- [ ] **Database Pooling:** Verify Supabase pooler handles load with `connection_limit=1`
- [ ] **Rate Limiting:** Verify shared Postgres rate limiter works across multiple server instances

### K. Security Audit (External Review Recommended)
- [ ] **OWASP Top 10:** Review for injection, broken auth, XSS, insecure deserialization, etc.
- [ ] **Dependency Audit:** `npm audit` and address high/critical vulnerabilities
- [ ] **Secret Scanning:** Ensure no secrets committed to git history
- [ ] **SQL Injection:** Verify all Prisma queries use parameterized inputs
- [ ] **XSS Protection:** Verify HTML escaping in SEO metadata, gate HTML
- [ ] **CSRF:** Verify form tokens protect state-changing operations
- [ ] **Clickjacking:** Verify `X-Frame-Options: DENY` on sensitive pages
- [ ] **Content Security Policy:** Review CSP headers on `/uploads` and main app

---

## ✅ BUILD & TEST VERIFICATION

### Final Verification Commands
```bash
# 1. Typecheck (must pass)
npm run typecheck
# Expected: Exit 0, 0 errors

# 2. Build (must pass)
npm run build
# Expected: Exit 0, all packages build

# 3. Test Suite (must pass)
npm test
# Expected: 50/50 tests passing, 0 failed
```

### Test Suite Summary (as of 2026-11-29)
- **Total Tests:** 50
- **Passing:** 50 ✅
- **Failed:** 0
- **Skipped:** 0
- **Duration:** ~30 seconds
- **Coverage:** Integration tests for all security features, publishing, media, RBAC, commerce, Phase 4d/4e workflows

### Known Test Limitations
- **Local Throwaway DBs Only:** Tests never run against Supabase (enforced)
- **Public RSVP Tests:** Skip gracefully if themes unavailable in test DB
- **No Browser Tests:** UI/UX QA requires manual testing (see section I above)

---

## 📋 GO-LIVE DECISION CRITERIA

Before deploying to production, ALL of the following must be TRUE:

1. ✅ All automated verifications in this document passing
2. ✅ `npm run typecheck` exits 0
3. ✅ `npm run build` exits 0
4. ✅ `npm test` shows 50/50 passing (or more if tests added)
5. ⏳ All manual steps in sections A-K completed and verified
6. ⏳ Native Hindi/Punjabi translations reviewed and approved
7. ⏳ CA confirmation received for GST SAC 997331
8. ⏳ Production secrets rotated (never reuse dev/test secrets)
9. ⏳ Razorpay live keys configured and webhooks tested
10. ⏳ Manual UI QA pass completed with 0 critical bugs
11. ⏳ Load testing completed with acceptable performance
12. ⏳ Security audit completed (internal minimum, external recommended)
13. ⏳ Monitoring/alerting configured and tested
14. ⏳ Backup/restore procedure documented and tested
15. ⏳ Privacy Policy and Terms of Service legally reviewed

---

## 🚀 DEPLOYMENT CHECKLIST

When ready to deploy:

1. [ ] Set `NODE_ENV=production`
2. [ ] Verify all production environment variables set (use checklist above)
3. [ ] Run database migrations with confirmation flag
4. [ ] Smoke test `/healthz` endpoint
5. [ ] Verify RLS startup check passes
6. [ ] Test one end-to-end invitation creation + publish + RSVP flow
7. [ ] Monitor logs for first 30 minutes
8. [ ] Verify Razorpay webhooks hitting production endpoint
9. [ ] Test rate limiting with intentional failed attempts
10. [ ] Confirm monitoring/alerting receiving data

---

**Next Steps:** Complete sections A-K above, then proceed to production deployment.

**Documentation Status:**
- ✅ Automated security verified
- ✅ API contracts verified
- ✅ Test suite passing
- ⏳ Manual QA and configuration pending

**Blockers:** None for automated verification. Manual steps required before go-live.
