# InviteHub — Full Project Documentation

> **Authoritative Architecture & Reference Guide**  
> **Stack:** Monorepo (`@invitehub/shared` + `server` Node.js/Express/Prisma + `web` React 18/Vite/Tailwind) + PostgreSQL (Supabase Dev)  
> **Last Verified:** 2026-11-29 (`npm run typecheck`: 0 errors | `npm test`: 49/49 passing | RLS: 60/60 public tables protected)

---

## 1. Product Model & Business Rules

InviteHub is a fixed-design digital invitation SaaS platform. Customers browse templates, select one, and edit **only their own content** (text, dates, times, images, audio, video, optional section toggles, and **2–5 preset color themes**). Customers cannot modify layout, fonts, components, or section order.

### Core Commercial & Publishing Rules
1. **No Free Templates:** Every template requires payment before publishing.
   - Customers can **create, edit, and privately preview** drafts for free.
   - **Publishing** (`POST /api/host/invitations/:id/publish`) is enforced **server-side** and requires:
     - An order in `PAID` status (including 100%-off coupon or audited `ADMIN_COMP`),
     - A valid active entitlement, and
     - At least **1 visible event**.
2. **Single Standard Operational Quota Set:** No free-vs-paid quota split. Quotas are read via `getQuotas(invitation)` backed by `PlatformSetting` with defaults in `packages/shared/src/registry.ts` (`DEFAULT_INVITATION_QUOTAS`):
   - `maxEvents: 8`, `maxPhotos: 60`, `maxVideos: 6`, `maxGuestParties: 500`, `maxFamilyMembers: 10`, `maxMilestones: 6`, `maxInfoBlocks: 6`, `maxContacts: 5`, `maxMealOptions: 6`, `maxAlbums: 8`, `maxCompliments: 12`.
3. **Platform Branding:** `footer.show_platform_branding` defaults ON; hosts may toggle it OFF (backed by a `PlatformSetting` flag for future paid-addon gating if desired).
4. **Expiry & Retention:**
   - Defaults: `validity_days = 365`, `retention_grace_days = 90`.
   - Formula: `expiresAt = max(publishedAt + validity_days, lastEventDate + retention_grace_days)`.
5. **Currency & Tax:**
   - All monetary values are stored and computed in **integer minor units** (paise for INR, cents for USD) via `packages/shared/src/money.ts`.
   - Default tax mode: `TAX_INCLUSIVE`, 18% (`1800` bps), GST SAC `997331` (requires CA confirmation before production go-live).
   - Post-purchase template switching supports upgrades (net difference after FIFO credit) and lateral swaps (configurable allowance).
6. **SEO & Indexing:**
   - Marketing pages (`/`, `/templates`, `/templates/:slug`) are indexable.
   - Published guest invitations (`/i/:slug`, `/invites/:slug`) default to `noindex, nofollow` unless the host opts in via `settings.allow_search_indexing`.
   - Drafts and preview links are always `noindex` and private.

---

## 2. Monorepo Structure

```text
/home/harpreet/E-invetation
├── package.json                  # Workspace root scripts (build:shared, typecheck, build, test)
├── packages/shared/              # @invitehub/shared (enums, money, slug, schemas, normalizers, registry, uiStrings)
│   ├── src/
│   │   ├── enums.ts
│   │   ├── money.ts
│   │   ├── slug.ts
│   │   ├── schemas.ts
│   │   ├── normalizers.ts
│   │   ├── uiStrings.ts          # en/hi/pa dictionary + UI_STRING_REVIEW_CATALOG (102 entries)
│   │   ├── registry.ts           # INVITATION_SECTION_CONFIG + FIELD_REGISTRY + Zod builders
│   │   └── index.ts
│   ├── ui-strings-review.csv     # Generated native-review sheet for hi/pa translations
│   └── tests/shared.test.ts
├── server/                       # Express + TypeScript + Prisma backend
│   ├── prisma/
│   │   ├── schema.prisma         # 59 models, 26 enums (v6.1 + Phase 4a/4b/hardening/media)
│   │   ├── migrations/           # 5 applied migrations
│   │   ├── seed.ts / seedData.ts / catalogTemplates.ts
│   │   └── sql/v61_constraints.sql
│   ├── scripts/
│   │   └── safe-migrate.mjs      # DB-guarded migration runner (uses DIRECT_URL)
│   ├── src/
│   │   ├── index.ts              # Express app, security headers, routes, SSR/SEO, startup RLS check, rate-limit purge
│   │   ├── config/               # env.ts (Zod secret validation), cors.ts (strict allowlist)
│   │   ├── lib/
│   │   │   ├── dbGuard.ts        # DEV_DATABASE_HOSTS allowlist & PRODUCTION_DATABASE_HOST guard
│   │   │   ├── gateHtml.ts       # Server-rendered password / code_only gate page
│   │   │   ├── jwt.ts            # Access/refresh JWTs + guest token hashing
│   │   │   ├── mediaProcessor.ts # Sharp EXIF/GPS strip, variants, GIF->MP4, ffprobe video validation
│   │   │   ├── mediaValidation.ts# SVG/MIME/magic-byte validation
│   │   │   ├── pgRateLimitStore.ts # Shared Postgres rate limiter + expired-entry purge
│   │   │   ├── prisma.ts         # Prisma client + withDbRetry + pooler URL helper
│   │   │   ├── rlsCheck.ts       # Startup check ensuring all public tables have RLS enabled
│   │   │   ├── seoMeta.ts        # OG metadata, X-Robots-Tag, HTML escaping, safe URL sanitization
│   │   │   └── storage.ts        # Local/signed media storage helpers
│   │   ├── middleware/auth.ts    # requireAuth, requireRole, granular RBAC
│   │   ├── modules/              # PricingEngine, commerce & entitlement modules
│   │   ├── routes/
│   │   │   ├── auth.ts           # /api/auth/*
│   │   │   ├── invitations.ts    # /api/host/invitations/* (CRUD, publish, preview, checkout, media)
│   │   │   ├── hostOperations.ts # Host guest parties, household codes, RSVPs, export, guestbook moderation
│   │   │   ├── publicInvitations.ts # /api/public/* (gate verify, invitation view, RSVP, guestbook)
│   │   │   ├── admin.ts          # /api/admin/*
│   │   │   ├── adminOps.ts       # Granular admin operations
│   │   │   └── webhooks.ts       # /api/webhooks/* (Razorpay HMAC signature verification & dispute unpublish)
│   │   └── services/geminiTemplateService.ts
│   └── tests/                    # Integration & unit tests (run against throwaway local DBs)
└── web/                          # React 18 + Vite + Tailwind CSS SPA
    └── src/
        ├── App.tsx
        ├── lib/api.ts
        ├── pages/
        │   ├── Home.tsx, TemplateGallery.tsx, TemplatePreview.tsx
        │   ├── Login.tsx, Signup.tsx, Dashboard.tsx, CreateInvitation.tsx
        │   ├── InvitationEditor.tsx  # Current 4-tab editor (to be refactored to FIELD_REGISTRY in Phase 4d)
        │   ├── PublicInvitationView.tsx
        │   └── admin/
        └── templates/
            ├── adapter.ts        # adaptInvitationToTemplateData()
            ├── registry.ts       # Template resolution
            ├── common/invitationRuntime.ts
            ├── royal-jaipur/Template.tsx       # Full 4c parity
            ├── imperial-burgundy/Template.tsx  # Full 4c parity
            └── ... (catalog templates)
```

---

## 3. Database, Migrations & Security Architecture

### Prisma Schema & Migrations
- **Schema (`server/prisma/schema.prisma`):** **59 models**, **26 enums**.
- **Applied Migrations (`server/prisma/migrations/`):**
  1. `20261127000000_v61_architecture`
  2. `20261128000000_phase4a_publishing_gate_and_fields`
  3. `20261128010000_phase4b_security_hardening`
  4. `20261128020000_hardening_rls_key_version_and_settings`
  5. `20261128030000_media_pipeline_status_and_settings`

### Row-Level Security (RLS) & DB Guard
- **RLS:** Enabled (default deny, no `anon`/`authenticated` policies) on all **60 public tables**. Express connects as `postgres` (`rolbypassrls = t`, table owner).
- **Startup Check:** `server/src/lib/rlsCheck.ts` runs at server boot (skipped only when `NODE_ENV=test` or `SKIP_RLS_CHECK=1`) and fails startup if any public table has `rowsecurity = false`.
- **DB Guard (`server/src/lib/dbGuard.ts` & `server/scripts/safe-migrate.mjs`):**
  - Allows hosts listed in `DEV_DATABASE_HOSTS`.
  - Blocks migrations/seeds against `PRODUCTION_DATABASE_HOST` unless `CONFIRM_PRODUCTION_MIGRATION=yes` is explicitly set.

### Security Controls
- **Household Codes:** Stored with a peppered **HMAC-SHA256** digest for lookup plus an **AES-256-GCM** encrypted copy (with `keyVersion`) for host viewing. Production startup fails if `HOUSEHOLD_CODE_PEPPER` or `HOUSEHOLD_CODE_ENCRYPTION_KEY` is missing.
- **Public Gate (`password` & `code_only`):** Server-rendered gate (`gateHtml.ts`) served **before** any private invitation payload is sent. Verifying issues a signed session cookie.
- **Magic Links (`?guest=`):** Served with `Referrer-Policy: no-referrer`, immediate redirect to the clean URL, and token omitted from logs.
- **Rate Limiting:** Shared Postgres rate-limit store (`pgRateLimitStore.ts`) with per-IP+slug and per-slug global failed-attempt limiters on gate verify, RSVP lookup/submit, and guestbook; expired rows are purged hourly.
- **Spam Protection:** Honeypot + server-signed `_formToken` challenge (rejects forged or sub-2s submissions) + duplicate guestbook wish deduplication.
- **Media Upload Hardening:** Rejects SVG by extension, MIME, markup inspection, and magic bytes; `/uploads` enforces `X-Content-Type-Options: nosniff` and `Content-Security-Policy: default-src 'none'; sandbox`.
- **Preview Mode Lock:** `isPreview` comes strictly from the server payload (owner session or signed preview token), never from `?preview=1` URL parameters. Mutations are blocked in preview mode.

---

## 4. Media Pipeline (`server/src/lib/mediaProcessor.ts`)

- **Images:** Sharp strips EXIF/GPS metadata and generates `thumb`, `display`, and `og` variants; rejects spoofed MIME types and oversize payloads.
- **Animated GIFs:** Asynchronously transcoded to muted MP4 + poster image.
- **Videos:** Signed upload flow -> `ffprobe` validation -> `processing` / `ready` / `failed` asset status tracking (`GET /api/host/invitations/:id/media/:assetId/status`).
- **Quotas & Cleanup:** Enforces standard quotas (`422 QUOTA_EXCEEDED`) and cleans up orphaned media assets.

---

## 5. Field Registry & Templates (`packages/shared/src/registry.ts`)

- `INVITATION_SECTION_CONFIG`: Defines the 14 invitation sections (`settings`, `hero`, `countdown`, `welcome`, `family`, `story`, `events`, `gallery`, `video`, `rsvp`, `guest_info`, `contact`, `guestbook`, `footer`), `locked` flags, `minVisibleItemsToPublish`, and empty-state auto-collapse rules.
- `FIELD_REGISTRY`: Canonical metadata for every editable field (`key`, `section`, `label`, `type`, `required`, `defaultValue`, `uiGroup`, `orderIndex`, `limits`, `mediaConstraints`, `quotaKey`, `visibilityOnPublicApi`).
- **Derived Fields:** `deriveRsvpEventIds(events)` computes RSVP-eligible events dynamically from `events[].rsvp_required_for_event` & `show_event`.
- **Production Renderers:** `royal-jaipur/Template.tsx` and `imperial-burgundy/Template.tsx` support all 4c behaviors: `en`/`hi`/`pa` dictionary & fonts, single-string `story_text`, custom artwork/poster images, 24px circular album thumbnails, real audio/video playback, zero-event auto-collapse, empty-field rules, and `settings.timezone` cascade for ICS & countdown.

---

## 6. Commands & Local Verification

> **CRITICAL:** Never run `npm test` or test scripts against Supabase. Tests use local throwaway PostgreSQL databases (`invitehub_test` and `invitehub_media_test`).

```bash
# Build shared package (required before server/web typecheck or tests)
npm run build:shared

# Typecheck all workspaces (@invitehub/shared, server, web)
npm run typecheck

# Full test suite (49/49 tests)
npm test

# Production build
npm run build

# Run migrations safely against configured DB (uses DIRECT_URL)
node server/scripts/safe-migrate.mjs

# Start server (from server/)
cd server && npm run build && node dist/index.js
# Health endpoint: GET http://localhost:3000/healthz
```

