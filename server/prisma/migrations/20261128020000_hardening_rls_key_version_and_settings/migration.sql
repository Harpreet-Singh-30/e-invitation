-- Hardening Migration:
-- 1. H1: Enable Row Level Security (default-deny, no anon/authenticated policies) on ALL public tables
-- 2. H3: Add key_version to guest_parties for pepper & encryption key rotation
-- 3. H4: Add DB-backed rate_limit_entries table for multi-instance / restart-safe rate limiting
-- 4. H5: Add PlatformSetting publishing.post_event_live_days separate from retention_grace_days

ALTER TABLE "guest_parties"
  ADD COLUMN IF NOT EXISTS "key_version" INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS "rate_limit_entries" (
  "key" VARCHAR(255) NOT NULL,
  "hits" INTEGER NOT NULL DEFAULT 0,
  "reset_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "rate_limit_entries_pkey" PRIMARY KEY ("key")
);

CREATE INDEX IF NOT EXISTS "rate_limit_entries_reset_at_idx"
  ON "rate_limit_entries" ("reset_at");

INSERT INTO "platform_settings" ("key", "value_json", "description", "updated_at")
VALUES (
  'publishing.post_event_live_days',
  '90'::jsonb,
  'Minimum days after last event date that a published invitation stays live before expiry',
  CURRENT_TIMESTAMP
)
ON CONFLICT ("key") DO NOTHING;

-- Enable default-deny RLS on every table currently in public schema
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', r.tablename);
  END LOOP;
END $$;

