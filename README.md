# InviteHub — Digital Invitation SaaS Platform

> **Architecture:** Monorepo (`@invitehub/shared` + Node.js/Express/Prisma API + React 18/Vite/Tailwind SPA + PostgreSQL)  
> **Full Documentation:** [PROJECT_DOCUMENTATION.md](PROJECT_DOCUMENTATION.md)  
> **Session Handoff & Next Steps:** [HANDOFF_NEXT_SESSION.md](HANDOFF_NEXT_SESSION.md)

---

## Overview

InviteHub is a fixed-design digital invitation SaaS platform. Customers browse templates, customize their content (text, dates, times, media, optional section toggles, and 2–5 preset color themes) in a live preview studio, and publish after payment.

### Key Capabilities
- **Server-Enforced Publishing & Commerce:** Free draft editing and private watermarked previews; publishing requires a `PAID` order, active entitlement, and `>= 1` visible event. Integer minor-unit pricing, GST support, FIFO upgrade credits, and Razorpay HMAC webhook verification.
- **Privacy & Guest Experience:** Public, `password`, and `code_only` server-rendered gates, magic links (`?guest=`), peppered HMAC + AES-GCM household codes, shared-Postgres rate limiting, `_formToken` spam protection, multi-event RSVPs, and moderated guestbook wishes.
- **Media Pipeline:** Sharp EXIF/GPS stripping with image variants, async GIF-to-MP4 transcoding, signed video uploads with `ffprobe` validation, and quota enforcement.
- **Registry-Driven Architecture & i18n:** Canonical `FIELD_REGISTRY` & `INVITATION_SECTION_CONFIG` in `@invitehub/shared`, plus `en` / `hi` / `pa` localization.

---

## Quick Start

```bash
# 1. Install dependencies from monorepo root
npm install

# 2. Build shared workspace package
npm run build:shared

# 3. Typecheck all workspaces
npm run typecheck

# 4. Run full test suite (uses local throwaway DBs, never Supabase)
npm test

# 5. Build all packages
npm run build
```

For environment variables, database backup/migration guards, RLS details, and the upcoming Phase 4d/4e/5/6 roadmap, see [PROJECT_DOCUMENTATION.md](PROJECT_DOCUMENTATION.md) and [HANDOFF_NEXT_SESSION.md](HANDOFF_NEXT_SESSION.md).
