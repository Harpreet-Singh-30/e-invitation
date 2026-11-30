-- Media Pipeline: async processing status/duration/error on media_assets + configurable 50MB video limit + full RLS pass

ALTER TABLE "media_assets"
  ADD COLUMN IF NOT EXISTS "duration_seconds" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "status" VARCHAR(20) NOT NULL DEFAULT 'ready',
  ADD COLUMN IF NOT EXISTS "processing_error" TEXT;

CREATE INDEX IF NOT EXISTS "media_assets_status_idx"
  ON "media_assets" ("status");

INSERT INTO "platform_settings" ("key", "value_json", "description", "updated_at")
VALUES (
  'media.max_video_bytes',
  '52428800'::jsonb,
  'Maximum allowed video upload size in bytes (default 50 MB)',
  CURRENT_TIMESTAMP
)
ON CONFLICT ("key") DO NOTHING;

-- Ensure default-deny RLS remains enabled on all public tables including new/altered tables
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

