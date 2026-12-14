# The Invite Studio — Master Project Documentation

**Last Verified:** 2026-12-14  
**Monorepo Package:** `invitehub-monorepo` (`@invitehub/shared`, `server`, `web`)  
**Verification Baseline:** `npm run typecheck` passing (`0` errors); `npm test` `69` passed / `0` failed *(see Loophole #1 regarding E2E publish setup silent-skip)*

---

## 1. What This Project Is About

**The Invite Studio** is a full-stack SaaS platform for designing, customizing, purchasing, gating, and hosting rich interactive digital invitations and micro-websites for weddings and milestone celebrations.

Instead of static PDF cards or generic form links, hosts select a responsive, music-enabled celebration website from **69 canonical templates across 10 categories**, customize content in real time via a registry-driven **In-Preview Studio** editor, pay a one-time template fee (or apply promotional / Partner codes) to publish, and manage guest RSVPs, wishes, calendar exports, and private gates under a single URL (`/i/:slug`).

### Key Value Pillars & Business Rules
1. **No Unpaid Live Publishing (Pay-to-Publish)**: Hosts can create drafts, upload media, test responsive desktop/phone previews, and generate private expiring draft preview links free of charge. Going live (`POST /api/host/invitations/:id/publish`) strictly enforces a `PAID` order, an `ACTIVE` entitlement, and `>= 1` visible event inside a locked DB transaction.
2. **Server-Authoritative Integer Commerce**: All currency math uses integer minor units (INR paise / USD cents) inside `server/src/modules/pricing/pricingEngine.ts`. Checkout locks quotes, credit reservations, and coupon/partner locks for `15` minutes (`checkout.reservation_ttl_minutes`), computes India GST (default `1800` bps / `18%`, `TAX_INCLUSIVE`, SAC `997331`), and supports template upgrades with credit carry-over and a default `2`-swap lateral allowance (`14900` minor fee afterward).
3. **Host Lifecycle & Retention**: Published invitations stay live for `365` days (`publishing.validity_days`) and at least `90` days post last event (`publishing.post_event_live_days`), followed by a `90`-day post-expiry grace retention window (`publishing.retention_grace_days`).
4. **Three Isolated Account Portals**:
   - **Customers / Hosts (`HOST`)**: Create & edit invitations, pay, manage guests/RSVPs/guestbook (`/dashboard`, `/invitations/*`).
   - **Creator Partners (`PARTNER`)**: Isolated portal (`/partner/login`, `/partner/dashboard`) tracking referral sales on their assigned promo code and submitting GPay/UPI withdrawal requests. Partners are explicitly blocked (`403 FORBIDDEN_ROLE`) from host and admin routes.
   - **Internal Staff (`ADMIN` / RBAC Roles)**: Granular permission-checked staff roles (`SUPER_ADMIN`, `CATALOG_ADMIN`, `FINANCE_OPS`, `SUPPORT_OPS`, `CMS_EDITOR`) managing templates, Partner payouts, pricing, campaigns, moderation, settings, and users.

---

## 2. Architecture & Technical Stack

### Monorepo Layout

| Workspace | Stack & Responsibilities | Key Source Paths |
| :--- | :--- | :--- |
| **`packages/shared`** (`@invitehub/shared`) | Canonical data contracts built cleanly before server/web compilation: `FIELD_REGISTRY`, `INVITATION_SECTION_CONFIG` (`14` sections), `DEFAULT_INVITATION_QUOTAS`, Zod validators, integer money/GST helpers, reserved slug checks, sample datasets, WhatsApp/Partner helpers, `108` UI translation keys (`en`, `hi`, `pa`). | `packages/shared/src/{registry.ts, schemas.ts, money.ts, enums.ts, uiStrings.ts, masterWeddingSample.ts, occasionSamples.ts}` |
| **`server`** | Express 4 + TypeScript API (`createApp`), Prisma `5.22` ORM on PostgreSQL, JWT access/refresh auth + Gmail SMTP (`nodemailer`) + Google OAuth (`google-auth-library`), Razorpay checkout & HMAC webhooks, Sharp + `ffprobe`/`ffmpeg` media pipeline, Supabase/Cloudinary/local storage adapter, SSR SEO/OG HTML injector (`seoMeta.ts`), server-rendered privacy gates (`gateHtml.ts`), PostgreSQL-backed `express-rate-limit` (`PgRateLimitStore`). | `server/src/{index.ts, config/, lib/, middleware/, modules/, routes/}` |
| **`web`** | React 18 + Vite 5 + Tailwind CSS + Framer Motion + Zustand SPA: public landing/gallery/preview flows, sticky promo carry-forward, registry-driven In-Preview Studio editor with iframe CSS sync, host RSVP/guestbook CRM, Partner wallet dashboard, Admin Console & Template Studio, and 69 isolated celebration templates. | `web/src/{App.tsx, pages/, components/, contexts/, lib/, templates/, utils/}` |

### Database Architecture (`server/prisma/`)
- **Schema Scale**: `64` Prisma models and `32` enums in `server/prisma/schema.prisma`.
- **Migration History (`8` ordered migrations)**:
  1. `20261127000000_v61_architecture` — Core commerce, RBAC, CMS archetypes/themes, invitations, credits, RSVPs, guestbook, audit logs, RLS policies.
  2. `20261128000000_phase4a_publishing_gate_and_fields` — Publishing gate constraints, extended custom field & timezone support.
  3. `20261128010000_phase4b_security_hardening` — DB triggers (`PUBLIC_RSVP` guest cap, invitation party caps), household code hash storage, rate-limit table.
  4. `20261128020000_hardening_rls_key_version_and_settings` — `keyVersion` rotation columns, `rate_limit_entries` RLS, settings alignment.
  5. `20261128030000_media_pipeline_status_and_settings` — `MediaAsset` status tracking (`PENDING` / `PROCESSING` / `READY` / `FAILED`), variants JSON.
  6. `20261209000000_influencer_referral_program` — Affiliate profiles, commission ledger, wallet ledger, withdrawal requests.
  7. `20261211000000_rename_influencer_role_to_partner` — Backward-compatible migration renaming `INFLUENCER` role & settings to `PARTNER` while preserving all existing records.
  8. `20261211010000_add_engagement_category_and_templates` — Adds `engagement` CMS category and seeds 5 bespoke Engagement themes.
- **Row-Level Security (RLS) & Guardrails**: Every table in PostgreSQL `public` has RLS enabled (`assertPublicTablesRlsEnabled` runs on server boot) with zero `anon`/`authenticated` policies, preventing accidental direct Supabase PostgREST exposure.

---

## 3. Current Progress & Implemented Capabilities

### A. Authentication, Security & Access Control
- **Customer Auth (`/api/auth/*`)**:
  - **Email Signup with Mandatory OTP**: Issues a 6-digit OTP stored with `SIGNUP_OTP:<attempts>` purpose (`10`-minute TTL, `30s` resend cooldown, max `5` verification attempts); blocks unverified login until verified.
  - **Google OAuth**: `POST /api/auth/google` verifies Google ID tokens via `OAuth2Client`, creates verified accounts, or marks matching pending accounts as verified.
  - **Password Recovery**: Single-use reset tokens sent via Gmail SMTP; tokens cannot be replayed.
- **Privacy Gates & Spam Controls**:
  - Invitations support `PUBLIC`, `PASSWORD_GATE`, and `GUEST_TOKEN_ONLY` (`visibilityMode`), server-rendered via `gateHtml.ts` before private fields leave the API.
  - Household codes are looked up via peppered HMAC-SHA256 (`HOUSEHOLD_CODE_PEPPER`, with `_PREV` rotation support) and stored encrypted via AES-256-GCM (`HOUSEHOLD_CODE_ENCRYPTION_KEY`) for host copy/magic links.
  - Public RSVP/guestbook endpoints validate `_hp` honeypot + server-signed HMAC `_formToken` (`>= 2000 ms` elapsed dwell guard) + dual-layer PostgreSQL rate limits (IP+slug and global-per-slug escalation).
- **HTTP Hardening**: Strict origin allowlist (`cors.ts`, blocking wildcards and arbitrary `.vercel.app` origins), Helmet CSP, optional Prototype HTTP Basic Auth (exempting webhooks & health checks), CSRF-safe formula-escaped UTF-8 CSV RSVP export, and immutable `AuditLog` entries.

### B. Partner Referral & Affiliate System
- Full rename & isolation from legacy Influencer naming completed across frontend, backend, shared constants, and migration `20261211000000`.
- **Sticky Promo Carry-Forward**: Opening any URL with `?promo=CODE` (e.g., `/templates?promo=GURU20`) captures the code into `sessionStorage` (`web/src/utils/referralPromo.ts`) and keeps it synced across marketing, preview, and checkout routes until redemption clears it.
- **Partner Dashboard (`/partner/dashboard`)**: Displays assigned promo code, discount/commission percentages (default `2000` bps = `20%` discount, `4000` bps = `40%` commission), order conversions, credited vs. pending earnings, immutable wallet ledger, and GPay/UPI withdrawal request submission (minimum default `10000` minor units = ₹100).
- **Admin Partner Management (`/admin/partners`)**: Create/edit/suspend Partners, customize discount/commission bps, approve/mark paid with mandatory UPI UTR reference, or reject withdrawals with automatic ledger credit reversal and email notifications (`mailer.ts`, `adminNotifications.ts`).

### C. Template Catalog (`69` Canonical Templates across `10` Categories)
Both `TemplateGallery.tsx` and `server/prisma/catalogTemplates.ts` organize **69 unique celebration themes** (`73` DB rows when including `4` legacy alias slugs: `royal-maroon`, `modern-floral`, `classic-gold`, and hidden `birthday-joy`):

| Category | Canonical Count | Architecture & Highlights |
| :--- | :---: | :--- |
| **`wedding`** | `15` | **8 Flagship Multi-Section Suites** (`royal-jaipur`, `udaipur-editorial`, `bhangra-mela`, `temple-kanjeevaram`, `mughal-charbagh`, `kalamkari-atelier`, `gulab-mahal` with 16:9 widescreen desktop gate art, `imperial-burgundy`) + **7 Curated Editorial Themes** (`art-deco-noir`, `botanical-romance`, `phulkari-celebration`, `coastal-pearl`, `ivory-kayal`, `marigold-courtyard`, `midnight-vows`) |
| **`engagement`** | `5` | `velvet-ring-exchange`, `roka-marigold-courtyard`, `starlight-rooftop-soiree`, `botanical-promise-garden`, `emerald-pearl-sagai` |
| **`birthday`** | `14` | `golden-milestone` + `13` interactive occasion-factory themes spanning kids, teens, 20s, 30s, milestone 50s/60s, arcade, safari, storybook & couture styles |
| **`anniversary`** | `5` | `silver-jubilee`, `golden-jubilee-50th`, `ruby-romance-40th`, `boho-sunset-vows`, `monochrome-film-noir-anniversary` |
| **`baby_shower`** | `5` | `celestial-lullaby`, `woodland-fable-shower`, `royal-little-prince-princess`, `sunshine-meadow-shower`, `boho-rainbow-miracle` |
| **`housewarming`** | `5` | `hearth-heritage`, `scandi-minimal-haven`, `rajasthani-jharokha-griha`, `urban-terrace-soiree`, `coastal-breeze-home` |
| **`party`** | `5` | `midnight-soiree`, `tropical-sunset-luau`, `studio54-disco-glam`, `speakeasy-roaring-twenties`, `poolside-sun-drenched-bash` |
| **`religious`** | `5` | `divya-mandap`, `shree-ganesh-vandana`, `waheguru-anand-blessings`, `cathedral-grace-communion`, `noor-e-mehfil-nikah-eid` |
| **`family_celebration`** | `5` | `heritage-reunion`, `vintage-roots-family-archive`, `sunlit-picnic-carnival`, `festive-diwali-family-milan`, `generations-anchored-reunion` |
| **`other`** | `5` | `aura-grand-gala`, `commencement-excellence`, `philanthropy-crystal-ball`, `tech-summit-future-vision`, `bon-voyage-wanderlust` |

### D. Registry Editor, Live Preview & UI QA Refinements
- **Registry-Driven Studio (`InvitationEditor.tsx`)**: Auto-renders `18` `RegistryFieldType` controls across `14` sections (`settings`, `hero`, `countdown`, `welcome`, `family`, `story`, `events`, `gallery`, `video`, `rsvp`, `guest_info`, `contact`, `guestbook`, `footer`) via `FieldControl.tsx`, `RepeaterControl.tsx`, `SectionToggle.tsx`, and `MediaUploadField.tsx`.
- **In-Preview Studio & Click-to-Edit (`previewIframeSync.ts`)**: Mirrors styles into an interactive iframe viewport (`Desktop 1280px` / `Phone 390px`), starts live preview cleanly on the Cover Gate (`Open Invitation`), and highlights/scrolls directly to clicked sections.
- **Responsive Thumbnail & Preview Parity**:
  - `TemplateThumbnail.tsx` isolates gallery card hover-scroll previews inside `390px` portal iframes (`attachPreviewIframeSync`), ensuring responsive stacking without card bleed.
  - Desktop `TemplatePreview.tsx` matches published `/i/:slug` desktop layout, removing sticky gate bottom gaps and image crop issues.
  - All recent QA fixes applied: working color-theme presets, hashtag sync, responsive flex/grid centering when optional family/event/milestone items are removed, optional per-event image overrides, synced section/video titles & subtitles, wired footer social links (`FooterSocialLinks.tsx`), and direct open RSVP forms without `"Enter Guest Code"` friction.

### E. Media Pipeline & SEO
- **Upload & Validation**: Validates file signatures & rejects SVGs/HTML across extension, MIME, markup sniffing, and static headers (`Content-Security-Policy: default-src 'none'; sandbox`, `X-Content-Type-Options: nosniff`).
- **Processing**: Sharp strips EXIF/GPS metadata and generates `thumb`, `display`, and `og` (1200×630 JPEG) variants; animated GIFs convert to muted MP4 + poster via async job; direct MP4/WebM uploads validate streams via `ffprobe` up to `media.max_video_bytes` (`50` MB).
- **SEO & Gate SSR (`server/src/index.ts`)**: Injects dynamic OpenGraph/WhatsApp meta tags (`seoMeta.ts`) on `/i/:slug` and `/templates/:slug`, serves `robots.txt` (blocking `/partner/` & `/admin/`), and builds dynamic `sitemap.xml`.

---

## 4. API & Frontend Route Overview

### Frontend Routes (`web/src/App.tsx`)
- **Public Marketing & Templates**: `/`, `/templates`, `/templates/:slug`, `/templates/:slug/preview`, `/templates/:slug/use`, `/about`, `/contact`, `/i/:slug`, `/invites/:slug`
- **Customer Auth & Host Workspace**: `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/dashboard`, `/invitations/new`, `/invitations/:id`, `/invitations/:id/edit`, `/invitations/:id/manage`
- **Partner Portal**: `/partner/login`, `/partner/dashboard` *(plus legacy `/influencer/*` -> `/partner/*` redirects)*
- **Admin Console**: `/admin/login`, `/admin/*`, `/admin/studio`, `/admin/studio/:id` *(plus `/admin/influencers` -> `/admin/partners` redirect)*

### Server API Mounts (`server/src/`)
- `/api/auth/*` (`auth.ts`) — OTP signup/verify, login, Google auth, refresh, logout, forgot/reset password
- `/api/public/*` (`publicInvitations.ts`) — Public themes, site-config, invitation JSON, gate verify, legacy `rsvp/lookup`, direct RSVP submit, guestbook wishes, contact form
- `/api/host/invitations/*` (`invitations.ts` + `hostOperations.ts`) — CRUD, preview tokens, checkout/quotes, publish/unpublish, direct/multipart media upload & status polling, guests, RSVPs, CSV export, guestbook moderation
- `/api/partner/*` (`partner.ts`) — Strict `requirePartnerRole` dashboard metrics, profile UPI update, withdrawal requests
- `/api/admin/*` (`admin.ts` + `adminOps.ts` + `adminPartners.ts`) — Permission-checked user/role management, catalog themes & archetype studio, promo campaigns, coupons, revenue stats, settings, refunds/adjustments, Partner onboarding & UTR settlements
- `/api/webhooks/*` (`webhooks.ts`) — Raw-body Razorpay HMAC webhooks (idempotent `ProcessedWebhookEvent`)

---

## 5. Future Scope & Planned Evolution

1. **Production Launch & Hardening**: Execute manual steps in [PRE_PRODUCTION_CHECKLIST.md](PRE_PRODUCTION_CHECKLIST.md) — provision Supabase production DB & automated backups, switch to live Razorpay keys/webhooks, rotate production secrets, obtain CA sign-off on GST SAC `997331`, and attach APM/error alerting (Sentry) + legal ToS/Privacy policies.
2. **Managed Cloud Storage & Dedicated Media Workers**: Mandate Supabase Storage / S3 / Cloudflare R2 + CDN in production and offload `ffmpeg`/`ffprobe` transcoding & thumbnailing to a dedicated container/queue worker outside Vercel serverless functions.
3. **Scheduled Background Jobs for Serverless**: Add external/Vercel Cron endpoints for `expireStaleCheckouts()`, `purgeExpiredRateLimitEntries()`, and post-expiry archival/grace cleanup (`publishing.retention_grace_days`).
4. **Full Feature Parity on 7 Curated Editorial Wedding Templates**: Upgrade `art-deco-noir`, `botanical-romance`, `phulkari-celebration`, `coastal-pearl`, `ivory-kayal`, `marigold-courtyard`, and `midnight-vows` onto `useMasterWeddingState` + `OccasionCommonSections` (or full React parity) so RSVPs, Videos, Guestbook, Families, and Color Presets render identically across all 15 wedding themes.
5. **Self-Serve Co-Host Collaborator Portal**: Build host UI & API endpoints (`/api/host/invitations/:id/collaborators`) atop the already-defined `InvitationCollaborator` model and `CO_HOST_EDITOR` / `RSVP_VIEWER` / `CHECKIN_STAFF` roles, plus QR check-in passes.
6. **Custom Section Ordering & Monolith Refactoring**: Implement drag-and-drop `section_order` personalization across editors/templates, add digital cash gift / Registry links, and split large multi-thousand-line route/UI modules (`invitations.ts`, `admin.ts`, `TemplatePreview.tsx`) into focused service controllers.
7. **Automated Browser & Load CI**: Wire Playwright/Puppeteer visual regression & publish-to-RSVP browser checks into GitHub Actions, alongside `k6` load benchmarks against pooled PostgreSQL connections.

---

## 6. Verified Loopholes, Technical Debt & Known Gaps

Every item below was directly observed in the current repository source code or test output as of `2026-12-14`:

| # | Severity | Verified File / Location | Concrete Loophole or Gap Description |
| :-: | :--- | :--- | :--- |
| **1** | **High** | [server/tests/phase4d4e.e2e.test.ts](server/tests/phase4d4e.e2e.test.ts#L229-L265) | **Silent Skip Masking Broken E2E Public RSVP Test**: `npm test` reports `69 passed, 0 skipped`, yet `phase4d4e.e2e.test.ts` catches a Prisma error inside `prisma.order.create` (passing obsolete fields `tax`, `items`, `paymentStatus`), logs `Skipping public RSVP tests - publish setup failed`, and skips E2E steps 6–8 (`rsvp/lookup`, `rsvp`, `guestbook`) without failing or registering a native test skip. |
| **2** | **High** | [server/src/index.ts](server/src/index.ts#L81-L86), [server/src/index.ts](server/src/index.ts#L665-L684), [server/src/lib/storage.ts](server/src/lib/storage.ts#L37-L40), [server/src/lib/mediaProcessor.ts](server/src/lib/mediaProcessor.ts#L48-L49) | **Vercel Serverless Runtime Blindspots**: (a) If `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` or `CLOUDINARY_*` aren't set, `storage.ts` writes media to `/tmp/uploads` (ephemeral per serverless cold container). (b) `mediaProcessor.ts` invokes local OS binaries `ffprobe`/`ffmpeg` which fail on stock Vercel Node runtimes. (c) `expireStaleCheckouts` and `purgeExpiredRateLimitEntries` `setInterval` sweeps only start when `!process.env.VERCEL`, leaving stale locks/rate-limit rows unpurged in serverless prod. (d) Boot-time RLS check (`assertPublicTablesRlsEnabled`) does not abort serverless cold starts (`if (!process.env.VERCEL) process.exit(1)`). |
| **3** | **Medium** | [web/src/templates/art-deco-noir/Template.tsx](web/src/templates/art-deco-noir/Template.tsx) *(plus 6 sibling wedding dirs)* | **Partial Section Parity on 7 Wedding Templates**: `art-deco-noir`, `botanical-romance`, `phulkari-celebration`, `coastal-pearl`, `ivory-kayal`, `marigold-courtyard`, and `midnight-vows` do not use `useMasterWeddingState` and omit interactive RSVP forms, Video galleries, and Guestbook sections (`art-deco-noir` and `coastal-pearl` also omit Families), even though `InvitationEditor` exposes all `14` section tabs for every wedding template. |
| **4** | **Medium** | [server/src/routes/publicInvitations.ts](server/src/routes/publicInvitations.ts#L671-L684) | **Duplicate `GuestParty` Rows on Open Public RSVPs**: When a `PUBLIC` invitation receives an open RSVP without a household code / `verifiedPartyId`, each `POST /rsvp` creates a brand-new `GuestParty` (`source: 'PUBLIC_RSVP'`) rather than deduplicating or updating by email/phone—mitigated only by IP+slug (`20`/hr) and slug-global (`120`/hr) rate limits, `_formToken`, `_hp`, and DB caps. |
| **5** | **Medium** | [server/prisma/catalogTemplates.ts](server/prisma/catalogTemplates.ts#L1003-L1040), [web/src/pages/TemplateGallery.tsx](web/src/pages/TemplateGallery.tsx) | **Catalog Alias Exposure & Static Fallback Drift**: `birthday-joy` sets `"availability": "HIDDEN"`, whereas legacy aliases `royal-maroon`, `modern-floral`, and `classic-gold` omit `availability: "HIDDEN"` and default to `AVAILABLE` in `/api/public/themes`, risking duplicate catalog cards vs. `69` canonical designs. Additionally, `TemplateGallery.tsx` embeds a hardcoded 69-item `AVAILABLE_TEMPLATES` fallback array that can drift from DB-authored Admin Studio themes. |
| **6** | **Low–Med** | [server/prisma/schema.prisma](server/prisma/schema.prisma) (`InvitationCollaborator`), [server/src/routes/invitations.ts](server/src/routes/invitations.ts#L1103) | **Dormant Co-Host Collaborator Infrastructure**: Prisma schema & route ownership guards already check `collaborators` (`CO_HOST_EDITOR`, `RSVP_VIEWER`, `CHECKIN_STAFF`), but zero API endpoints or frontend screens exist to invite, list, or remove collaborators. |
| **7** | **Low** | [server/src/routes/publicInvitations.ts](server/src/routes/publicInvitations.ts#L497), [web/src/templates/common/useMasterWeddingState.ts](web/src/templates/common/useMasterWeddingState.ts#L454), [packages/shared/src/uiStrings.ts](packages/shared/src/uiStrings.ts#L66) | **Deprecated `rsvp/lookup` & Dead i18n Key**: After removing the `"Enter Guest Code"` UI lookup widget in favor of direct RSVPs, `POST /api/public/invitations/:slug/rsvp/lookup`, client lookup state methods, and `uiStrings` key `'rsvp.placeholder'` remain unused in active UI. |
| **8** | **Low** | [server/src/config/env.ts](server/src/config/env.ts#L75), [server/src/middleware/auth.ts](server/src/middleware/auth.ts#L287) | **Unused Security Setting & Inconsistent Guard**: `TURNSTILE_SECRET_KEY` is validated in `env.ts` without any server-side Turnstile token verification endpoint call. Unused middleware `requireSubscription()` checks lowercase `req.user.role === 'admin'` instead of `isAdminRole()`. |
| **9** | **Low** | [server/prisma/schema.prisma](server/prisma/schema.prisma#L1735-L1822), [server/prisma/seedData.ts](server/prisma/seedData.ts#L170-L173), [web/src/templates/royal-maroon-01](web/src/templates/royal-maroon-01) | **Legacy Naming & Uncleaned Template Backups**: Physical PostgreSQL tables/columns retain `influencer_profiles`/`influencer_commissions`/`influencer_wallet_ledger`/`influencer_id` mappings for non-destructive backward compatibility; `platform.brand_name` still seeds `'InviteHub'`; legacy backup files (`royal-maroon-01/Template.{backup,old}.tsx`, `modern-floral-02/Template.old.tsx`, `classic-gold-03/Template.old.tsx`) remain in the repository. |
