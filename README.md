# The Invite Studio (`invitehub-monorepo`)

> Full-stack SaaS platform for designing, purchasing, customizing, gating, publishing, and managing interactive digital event invitations across **10 celebration categories** (`69` canonical templates).

Built with React, TypeScript, Vite, Tailwind CSS, Express, Prisma, PostgreSQL (with Row-Level Security), Razorpay, Sharp, and Google OAuth / Gmail SMTP.  
*(Branded in the storefront UI as **The Invite Studio**; the workspace package scope and default `platform.brand_name` database setting remain `@invitehub/*` / `InviteHub`.)*

---

## What This Project Is About

The Invite Studio enables hosts, families, and event organizers to go from browsing an interactive template gallery to publishing a private or public multilingual celebration website (`/i/:slug`) with RSVP tracking, guestbook wishes, media uploads, calendar export, and WhatsApp sharing — backed by a strict **pay-to-publish** commerce engine and an isolated **Partner** affiliate referral portal.

### Core Personas & Portals
1. **Event Host (`/dashboard`, `/invitations/*`)** — Sign up via 6-digit Gmail OTP verification or Google Sign-In, browse/filter `69` canonical templates, preview desktop & mobile parity views, edit content live in an **In-Preview Studio** or **Classic Split** editor, purchase theme entitlements via Razorpay or promotional/Partner codes, and manage guests, RSVPs, guestbook moderation, and CSV exports.
2. **Creator Partner (`/partner/login`, `/partner/dashboard`)** — Completely isolated referral portal where approved partners track conversions on their assigned promo code (sticky across site navigation via `?promo=` / `sessionStorage`), monitor credited vs. pending commissions, view wallet ledger entries, and request manual GPay/UPI withdrawals.
3. **Admin & Operations Staff (`/admin/login`, `/admin/*`, `/admin/studio`)** — Permission-gated internal console (`SUPER_ADMIN`, `CATALOG_ADMIN`, `FINANCE_OPS`, `SUPPORT_OPS`, `CMS_EDITOR`) for catalog & visual archetype authoring, pricing/campaigns, Partner onboarding & UTR payout settlement, invitation moderation, platform settings, earnings analytics, and immutable audit logs.
4. **Invited Guests (`/i/:slug`, `/invites/:slug`)** — Fast, mobile-first invitation experience featuring animated cover gates, countdown timers, interactive maps & `.ics` downloads, filterable albums/films, direct open RSVPs (or password/household-token privacy gates when configured), and moderated blessings guestbook.

---

## Project Progress at a Glance

| Area | Status | Verified State |
| :--- | :--- | :--- |
| **Database & Security** | Complete | `64` Prisma models, `32` enums, `8` ordered migrations, startup PostgreSQL RLS enforcement across all public tables, DB triggers for RSVP party caps, shared PostgreSQL rate-limiting (`PgRateLimitStore`) |
| **Auth & RBAC** | Complete | Email OTP verification (`10m` TTL, cooldown, attempt limits), Google OAuth (`OAuth2Client`), single-use password reset, `requireHostAccess`, `requirePartnerRole`, granular permission matrix (`10` permissions / `7` roles) |
| **Partner Program** | Complete | `INFLUENCER` role migrated cleanly to `PARTNER` (`20261211000000`), `/partner/*` UI & `/api/partner/*`, `/admin/partners` settlement UI, sticky `?promo=` carry-forward until checkout |
| **Template Catalog** | Complete (`69` canonical) | **Wedding (`15`)**, **Engagement (`5`)**, **Birthday (`14`)**, **Anniversary (`5`)**, **Baby Shower (`5`)**, **Housewarming (`5`)**, **Party (`5`)**, **Religious (`5`)**, **Family Celebration (`5`)**, **Other (`5`)** + `4` legacy alias slugs (`73` seeded rows) |
| **Studio Editor & Parity** | Complete | Registry-driven 14-section editor (`FIELD_REGISTRY`), live In-Preview Studio (`previewIframeSync.ts`), exact desktop/mobile preview parity, Cover Gate in live preview, isolated `390px` phone hover previews |
| **Commerce & Media** | Complete | Razorpay Orders + HMAC webhook idempotency + auto-unpublish on refund/dispute, India GST (`997331`, `1800` bps), credit upgrades & lateral swaps, Sharp EXIF strip + `thumb`/`display`/`og` variants, `ffprobe`/MP4 pipeline |
| **Verification** | Verified (`2026-12-14`) | `npm run typecheck`: `0` errors; `npm test`: `69` passed / `0` failed *(note: E2E publish setup silent-skip loophole documented in `PROJECT_DOCUMENTATION.md`)* |

---

## Tech Stack & Monorepo Structure

```text
E-invetation/
├── packages/shared/               # @invitehub/shared: FIELD_REGISTRY, Zod schemas, money/GST math,
│                                  # sample datasets, WhatsApp/Partner helpers, 108 trilingual UI keys (en/hi/pa)
├── server/                        # Express + Prisma API, SSR meta/gates, Razorpay, media & mailer pipeline
│   ├── prisma/                    # schema.prisma (64 models), 8 migrations, catalogTemplates.ts, seedData.ts
│   ├── scripts/                   # safe-migrate.mjs (production DB target protection)
│   ├── tests/                     # 11 Node integration & security test suites
│   └── docs/                      # DEV_AND_MIGRATION_SAFETY.md
├── web/                           # React 18 + Vite 5 + Tailwind CSS + Framer Motion SPA
│   └── src/
│       ├── pages/                 # Public pages, Editor, Management, admin/, partner/
│       ├── templates/             # 69 interactive React templates + common/ runtime & primitives
│       ├── components/            # FieldControl, RepeaterControl, MediaUploadField, TemplateThumbnail, etc.
│       ├── lib/                   # api client, mediaUpload helpers, previewIframeSync
│       └── utils/                 # referralPromo carry-forward state
├── PROJECT_DOCUMENTATION.md       # Authoritative architecture, progress, APIs, roadmap & loopholes report
├── PRE_PRODUCTION_CHECKLIST.md    # Manual go-live verification, infra & security checklist
└── vercel.json                    # Monorepo Vercel static + serverless routing configuration
```

---

## Quick Start (Local Development)

### Prerequisites
- Node.js `>= 20` & npm workspaces
- Local or throwaway PostgreSQL (`DATABASE_URL` + `TEST_DATABASE_URL`) — **never point dev/test commands at production**; see [DEV_AND_MIGRATION_SAFETY.md](server/docs/DEV_AND_MIGRATION_SAFETY.md)
- Optional for video processing tests/uploads: `ffmpeg` and `ffprobe` on `PATH`

### Setup & Verification
```bash
# 1. Install dependencies & build shared types + Prisma client (runs via postinstall)
npm install

# 2. Configure environment variables
#    server/.env: DATABASE_URL, TEST_DATABASE_URL, JWT_SECRET (>=32 chars),
#    JWT_REFRESH_SECRET (>=32 distinct chars), CORS_ALLOW_LOCALHOST=true, DEV_DATABASE_HOSTS=localhost
cp server/.env.example server/.env   # if present, or configure server/.env manually

# 3. Apply migrations & seed catalog (73 theme entries, RBAC roles, 18 PlatformSettings)
npm --workspace=server run db:migrate:deploy
npm --workspace=server run db:seed

# 4. Run typecheck and full test suite
npm run typecheck
npm test

# 5. Start backend & frontend in separate terminals
npm --workspace=server run dev       # API on http://localhost:3000
npm --workspace=web run dev          # Vite SPA on http://localhost:5173
```

---

## Documentation Index

| Document | Purpose |
| :--- | :--- |
| [PROJECT_DOCUMENTATION.md](PROJECT_DOCUMENTATION.md) | Complete product & engineering reference: system overview, current progress, catalog breakdown, route/API inventory, future scope, and verified technical/security loopholes |
| [PRE_PRODUCTION_CHECKLIST.md](PRE_PRODUCTION_CHECKLIST.md) | Go-live operational checklist covering DB/RLS provisioning, Razorpay live webhooks, cloud object storage, GST compliance, manual QA, and serverless cron gaps |
| [server/docs/DEV_AND_MIGRATION_SAFETY.md](server/docs/DEV_AND_MIGRATION_SAFETY.md) | PostgreSQL database guard rules (`DATABASE_URL`, `TEST_DATABASE_URL`, `CONFIRM_PRODUCTION_MIGRATION=yes`) |
| [web/src/templates/art-deco-noir/assets/NOTICE.md](web/src/templates/art-deco-noir/assets/NOTICE.md) | Third-party font/audio attribution notice for the `art-deco-noir` template |
