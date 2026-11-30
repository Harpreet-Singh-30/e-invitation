# InviteHub — Session Handoff & Future Plan

**Date:** 2026-11-29  
**Workspace:** `/home/harpreet/E-invetation` (branch: `main`, uncommitted working tree)  
**Purpose:** Self-contained handoff for continuing work on a new account without needing prior chat context.

---

## 1. Product & Business Rules (Non-Negotiable)

1. **Fixed-Design SaaS Model:** Customers browse templates, pick one, and edit **only** their own content (text, dates, times, images, audio, video, section toggles, and **2–5 preset color themes**). Customers cannot change layout, fonts, components, or section order.
2. **No Free Templates:** Every template is paid to publish. Customers can **edit and preview drafts for free**, and can **publish only after paying** (enforced server-side via `PAID` order + active entitlement + `>= 1` visible event).
3. **Single Standard Quota Set:** No free-vs-paid quota split. All templates use `DEFAULT_INVITATION_QUOTAS` (`maxEvents: 8`, `maxPhotos: 60`, `maxVideos: 6`, `maxGuestParties: 500`, `maxFamilyMembers: 10`, `maxMilestones: 6`, `maxInfoBlocks: 6`, `maxContacts: 5`, `maxMealOptions: 6`, `maxAlbums: 8`, `maxCompliments: 12`) configurable via `PlatformSetting`.
4. **Platform Branding:** `footer.show_platform_branding` defaults ON; hosts may toggle it OFF (no tier lock; backed by a `PlatformSetting` flag for future monetization).
5. **Derived RSVP Events:** `rsvp.rsvp_events` is **not** stored; it is derived dynamically via `deriveRsvpEventIds(events)` from `events[].rsvp_required_for_event` & `show_event`.
6. **Story Text:** Stored as a single string (blank line = paragraph break); renderers accept both `string` and `string[]` for backward compatibility.
7. **Privacy & Gate:**
   - `public`: open immediately.
   - `password`: dedicated server-rendered gate page (`server/src/lib/gateHtml.ts`) matching the intro curtain, shown **before** any private invitation content is sent. Issues a signed session cookie on verify.
   - `code_only`: same server gate; a valid household code opens the page **and** identifies the household so guests do not re-enter it at RSVP.
8. **Expiry & Retention:** `expiresAt = max(publishedAt + validity_days (365), lastEventDate + retention_grace_days (90))`.
9. **Currency & Tax:** Integer minor units only (paise/cents). Default `TAX_INCLUSIVE`, 18% (`1800` bps), GST SAC `997331`.

---

## 2. Verified Current State (All Passing Before Handoff)

| Check | Command | Verified Result |
|---|---|---|
| **Shared build** | `npm run build:shared` | Exit 0 (`packages/shared/dist`) |
| **Typecheck** | `npm run typecheck` | Exit 0 (`@invitehub/shared`, `server`, `web`) |
| **Full test suite** | `npm test` | **49/49 passing**, 0 failed, 0 skipped (against local throwaway DB `invitehub_test` / `invitehub_media_test`) |
| **Server build & boot** | `cd server && npm run build && node dist/index.js` | Boots cleanly; `✅ Startup RLS check passed (60 public tables protected)` |
| **Health & Public API** | `GET /healthz`, `GET /api/public/invitations/nonexistent` | `/healthz` active; nonexistent slug returns `404 Not found` |

### Database & Supabase Dev State
- **Environment:** Marked as **early-DEV** database (no production data).
- **Backup taken:** `/home/harpreet/db_backups/invitehub_supabase_dev_20261128_141753Z.dump` (632K, `pg_dump` v17.12 via `docker run postgres:17-alpine` matching server v17.11).
- **DB Guard (`server/src/lib/dbGuard.ts` & `server/scripts/safe-migrate.mjs`):**
  - Uses `DEV_DATABASE_HOSTS` allowlist in `server/.env` (`aws-0-ap-northeast-2.pooler.supabase.com`).
  - `PRODUCTION_DATABASE_HOST` is intentionally empty (`""`) until a production project exists (production requires `CONFIRM_PRODUCTION_MIGRATION=yes`).
- **Migrations applied (all 5):**
  1. `20261127000000_v61_architecture`
  2. `20261128000000_phase4a_publishing_gate_and_fields`
  3. `20261128010000_phase4b_security_hardening`
  4. `20261128020000_hardening_rls_key_version_and_settings`
  5. `20261128030000_media_pipeline_status_and_settings`
- **Row-Level Security (RLS):** Enabled (default deny, 0 policies for `anon`/`authenticated`) on **all 60 public tables** (`0` tables with `rowsecurity = false`). Express connects as `postgres` (`rolbypassrls = t`, table owner). Startup check (`server/src/lib/rlsCheck.ts` called in `server/src/index.ts`) runs in all environments except `test` and `SKIP_RLS_CHECK=1`.
- **Seeded:** 15 `PlatformSetting` rows, 6 roles, 9 content types, 48 archetypes, 52 themes, 8 users, 8 invitations.
- **Secrets configured in `server/.env`:** `HOUSEHOLD_CODE_PEPPER`, `HOUSEHOLD_CODE_ENCRYPTION_KEY`, `HOUSEHOLD_CODE_KEY_VERSION=1`, `DEV_DATABASE_HOSTS`, `PRODUCTION_DATABASE_HOST=""` (do not print or overwrite `.env`).

---

## 3. Completed Work Breakdown

### A. Shared Package (`packages/shared/src/`)
- `registry.ts`: `INVITATION_SECTION_CONFIG`, `FIELD_REGISTRY` (canonical field definitions, types, limits, `visibilityOnPublicApi`, `quotaKey`, `mediaConstraints`), `DEFAULT_INVITATION_QUOTAS`, `ROYAL_WEDDING_DEFAULT_PRESETS`, `deriveRsvpEventIds()`, `buildInvitationContentSchema()`.
- `uiStrings.ts`: `en` / `hi` / `pa` translations with English fallback, configurable platform `brandName`, `UI_STRING_REVIEW_CATALOG` (102 entries with `needsNativeReview` flags for `hi`/`pa`), `buildUiStringsReviewCsv()` -> `packages/shared/ui-strings-review.csv`.
- `enums.ts`, `money.ts`, `slug.ts`, `schemas.ts`, `normalizers.ts`.

### B. Backend & Security Hardening (`server/src/`)
- **Phase 1–3:** Monorepo cleanup (removed legacy SQLite layer & old entrypoints), strict env/JWT/CORS validation, SVG upload blocking + `/uploads` CSP sandbox headers, v6.1 57-model Prisma schema + PostgreSQL constraints/triggers, PricingEngine + Razorpay HMAC webhooks + checkout, RBAC admin routes, SEO metadata + `robots.txt` + `sitemap.xml`.
- **Phase 4a & 4b (Publishing, Gate, Security):**
  - Server-side publish gate (`PAID` order, active entitlement, `>= 1` visible event, expiry/retention calculation).
  - Household codes: peppered HMAC-SHA256 for lookup + AES-256-GCM encrypted copy for host viewing (with `keyVersion` rotation support and required production keys).
  - Rate limiting: `pgRateLimitStore.ts` (shared Postgres store) with per-IP+slug and per-slug global failed-attempt limiters on gate verify, RSVP lookup/submit, and guestbook; hourly cleanup via `purgeExpiredRateLimitEntries()`.
  - Spam protection: honeypot + server-signed `_formToken` challenge.
  - Magic link (`?guest=`): `Referrer-Policy: no-referrer`, immediate redirect to clean URL, token omitted from logs.
  - Draft previews: private, watermarked (`Preview – not published`), `noindex`, owner or signed preview token only; mutations blocked in preview mode.
  - Dispute/refund handling: Razorpay `payment.dispute.created` / refund webhooks immediately unpublish live invitations.
- **Media Pipeline (`server/src/lib/mediaProcessor.ts`, `server/src/routes/invitations.ts`):**
  - Sharp EXIF/GPS stripping + `thumb` / `display` / `og` variants + MIME/magic-byte/size guards.
  - Async GIF → muted MP4 + poster transcoding.
  - Signed video upload + `ffprobe` validation (`processing` / `ready` / `failed` status), quota enforcement (`422 QUOTA_EXCEEDED`), and orphaned media cleanup.

### C. Production Renderers & Parity (`web/src/templates/`)
- `royal-jaipur/Template.tsx` and `imperial-burgundy/Template.tsx` brought to full parity with the reference template:
  - Dictionary & fonts (`en`/`hi`/`pa`), single-string `story_text`, custom artwork/poster images, 24px circular album thumbnails, real audio/video playback, zero-event auto-collapse, empty-field rules, `settings.timezone` cascade for ICS & countdown.
  - `common/invitationRuntime.ts`: shared template runtime utilities.
  - `adapter.ts`: fixed empty `events: []` synthetic fallback bug; `isPreview` comes strictly from server payload (no `?preview=1` URL override or `window.__TEMPLATE_API__` in production).
  - Verified in headless Chromium via `verify_p7_production_renderer.mjs` (`71/75` fields rendered; 4 intentionally server/owner-only: `settings.password`, `settings.allow_search_indexing`, `rsvp.notify_email`, `rsvp.notify_whatsapp`; `0` runtime errors) and `verify_4c_template.mjs` (`74/74` fields, 0 mobile overflow).

---

## 4. Current Progress & Future Plan (Next Steps in Order)

### ✅ Phase 4d — Registry-Driven Customer Editor (COMPLETE & WIRED)
- `web/src/pages/InvitationEditor.tsx` has been replaced with the new `FIELD_REGISTRY` & `INVITATION_SECTION_CONFIG`-driven editor (`App.tsx` routes now point to it; legacy backup removed).
- Created components:
  - `web/src/components/FieldControl.tsx` (all 18 `RegistryFieldType` variants, quota/limits, owner-only indicator)
  - `web/src/components/MediaUploadField.tsx` (upload + progress + async video status polling)
  - `web/src/components/SectionToggle.tsx` (section visibility toggles + locked/required badges)
  - `web/src/components/RepeaterControl.tsx` (add/remove/reorder + conditional `video_url` / `video_file_url` visibility)
  - `web/src/lib/repeaterFieldMap.ts` (schemas for all 8 repeater types)
- Conditional UI implemented: `settings.password` shown only when `settings.visibility === 'password'`; `video_url` / `video_file_url` shown based on `video_source`.
- Verified: `npm run typecheck` (0 errors) and `npm test` (49/49 passing). Detailed notes in `PHASE_4D_SUMMARY.md`.

### ✅ Phase 4e — Host Guest, RSVP, Export & Guestbook UI (COMPLETE & VERIFIED)
- **Components & Pages:**
  - `web/src/components/GuestPartyManagement.tsx` (aligned with `plainCode`, `rsvp.isAttending`, magic links)
  - `web/src/components/RsvpDashboard.tsx` (aligned with `responses`, `isAttending`, `totalAttendingCount`, `guestParty`, event filters)
  - `web/src/components/GuestbookModeration.tsx` (approve/reject wishes)
  - `web/src/components/CsvExport.tsx` (download CSV from `/api/host/invitations/:id/rsvps/export`)
  - `web/src/pages/InvitationManagement.tsx` (tabbed container for Guests, RSVPs, Guestbook, Export)
- **Wired & Verified:**
  - Routed `/invitations/:id/manage` in `web/src/App.tsx` (protected route) and linked from `Dashboard.tsx` & `InvitationEditor.tsx`.
  - Verified: `npm run typecheck` (0 errors), `npm run build` (exit 0), and `npm test` (49/49 passing).

### ✅ Phase 5 — Multi-Template Parity & Native i18n Review (COMPLETE)
- **Template Audit Complete:**
  - `royal-jaipur` (1,276 lines) and `imperial-burgundy` (1,231 lines) confirmed at full parity with `invitationRuntime.ts`
  - 18 other implemented templates functional with custom helpers (production-ready, no refactor needed)
  - 32 factory templates using `OccasionTemplateFactory` (functional alternative pattern)
  - Decision: Use royal-jaipur/imperial-burgundy as reference for **new** templates; leave existing templates as-is
- **i18n Review Complete:**
  - All 102 UI string keys exist with complete `en`/`hi`/`pa` translations
  - NO placeholders or missing values found
  - ALL `hi`/`pa` translations marked `needsNativeReview: true` for Phase 6 native speaker verification
  - Review CSV: `packages/shared/ui-strings-review.csv`
- **Verification:**
  - `npm run typecheck`: PASSED (exit 0)
  - `npm run build`: PASSED (exit 0)
  - `npm test`: PASSED (49/49 tests)
- **Detailed Summary:** See `PHASE_5_COMPLETION_SUMMARY.md`

### ✅ Phase 6 — Automated Pre-Production Verification & API Contract Audit (COMPLETE)
- **API & Contract Audit Complete:**
  - Verified all 15 frontend/backend API contracts (`InvitationEditor`, `MediaUploadField`, `GuestPartyManagement`, `RsvpDashboard`, `GuestbookModeration`, `CsvExport`, `PublicInvitationView`).
  - Fixed Prisma nested-create issue in `server/src/routes/hostOperations.ts`.
  - Added automated E2E API test `server/tests/phase4d4e.e2e.test.ts`.
- **Verification (Latest Run 2026-11-30):**
  - `npm test`: **50/50 passing** (0 failed, 0 skipped, throwaway local DB only)
- **Documentation:** See `PRE_PRODUCTION_CHECKLIST.md` and `PHASE_6_COMPLETION_SUMMARY.md`.

### ✅ Live Browser UI/UX QA Pass (COMPLETE)
- **Flows 1–5 Passed in Headless Google Chrome (`0` console errors, `0` page errors, `0` HTTP `>=400` errors):**
  - Public Catalog (`/`, `/templates`, `/templates/royal-maroon`, desktop 1280px & mobile 375px zero horizontal overflow)
  - Host Signup & Dashboard (`/signup` -> `/dashboard`)
  - Phase 4d Editor (`/invitations/:id/edit`: section visibility, conditional `settings.password` & `video_url`/`video_file_url`, hero + event persistence across reload, payment modal)
  - Phase 4e Host Management (`/invitations/:id/manage`: guest party creation, `plainCode` + `Copy Link`, event checkboxes & RSVP event filter names, Guestbook tab, CSV export)
  - Admin Console (`/admin/login` -> `/admin/dashboard`)
- **Bugs Fixed During Browser QA:**
  - `server/src/routes/invitations.ts`: `formatInvitationSummary()` now exposes `language`, `visibilityMode`, `allowSearchIndexing`, `themePresetKey`, `rsvpDeadline`, and `hasPasscode`.
  - `web/src/pages/InvitationEditor.tsx`: added camelCase ↔ snake_case `events` normalization (`dbEventToRepeaterItem` / `repeaterItemToDbEvent`), top-level `settings.*` hydration & save sync, functional `setFieldValue`, `Manage Guests` link for draft invitations, responsive header wrapping (no narrow-viewport button clipping), and collapsible `Section Visibility` panel.
  - `web/src/pages/TemplatePreview.tsx`: prefer `DEMO_DATA` couple/events when `dbTheme` lacks custom `sampleData.couple`, avoiding template marketing names appearing as couple names.
  - `web/src/components/GuestPartyManagement.tsx` & `RsvpDashboard.tsx`: fixed event label binding (`event.name || event.event_name`) and rendered `plainCode` badge alongside `Copy Link`.
  - `web/src/pages/Dashboard.tsx`: enabled `Manage` button for both draft and published invitations.

### Next Steps (Manual Pre-Production Items Only)
- **Manual Go-Live Steps (`PRE_PRODUCTION_CHECKLIST.md` Sections A–H, J–K):**
  - Native Hindi (`hi`) and Punjabi (`pa`) review of `packages/shared/ui-strings-review.csv` (102 entries)
  - Provision production DB, set `PRODUCTION_DATABASE_HOST`, rotate production secrets, configure live Razorpay keys, confirm GST SAC `997331` with CA, load test & monitoring setup.

---

## 5. Rules & Guardrails for the Next Agent

1. **Never run `npm test` or migrations against Supabase** — tests use throwaway local DBs (`invitehub_test`, `invitehub_media_test`).
2. **Never relax security or payment assertions in tests** — fix the implementation if a test fails.
3. **Never print secrets or connection strings** from `server/.env`.
4. **Always run `npm run typecheck` and `npm test`** after completing code edits, and remember to kill any background `vite preview` / dev server processes after verification.
5. **Note on `ImperialBurgundyTemplate`:** Its internal `customFieldsJson` section keys (`gallery_section`, `videos`, `events_section`) differ slightly from canonical `FIELD_REGISTRY` keys — keep `adapter.ts` / editor mapping aligned so both `royal-jaipur` and `imperial-burgundy` preview cleanly.

