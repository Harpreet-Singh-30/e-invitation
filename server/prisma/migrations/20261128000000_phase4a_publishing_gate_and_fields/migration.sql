-- Phase 4a: Publishing gate, validity/expiry, single standard quotas, and extended Royal Wedding fields

DO $$ BEGIN
  CREATE TYPE "GuestbookStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "invitations"
  ADD COLUMN IF NOT EXISTS "theme_preset_key" VARCHAR(64),
  ADD COLUMN IF NOT EXISTS "rsvp_deadline" TIMESTAMPTZ(6),
  ADD COLUMN IF NOT EXISTS "retention_until" TIMESTAMPTZ(6);

ALTER TABLE "events"
  ADD COLUMN IF NOT EXISTS "subtitle" VARCHAR(200),
  ADD COLUMN IF NOT EXISTS "quote" VARCHAR(300),
  ADD COLUMN IF NOT EXISTS "time_note" VARCHAR(160),
  ADD COLUMN IF NOT EXISTS "venue_area_public" VARCHAR(200),
  ADD COLUMN IF NOT EXISTS "hide_full_address_until_rsvp" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "event_artwork" VARCHAR(32) NOT NULL DEFAULT 'wedding',
  ADD COLUMN IF NOT EXISTS "poster_image_url" TEXT,
  ADD COLUMN IF NOT EXISTS "rsvp_required_for_event" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "show_event" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "guest_parties"
  ADD COLUMN IF NOT EXISTS "invite_code_hash" VARCHAR(128),
  ADD COLUMN IF NOT EXISTS "invite_code_last4" VARCHAR(8);

CREATE UNIQUE INDEX IF NOT EXISTS "guest_parties_invitation_id_invite_code_hash_key"
  ON "guest_parties" ("invitation_id", "invite_code_hash")
  WHERE "invite_code_hash" IS NOT NULL;

ALTER TABLE "rsvp_responses"
  ADD COLUMN IF NOT EXISTS "meal_preference" VARCHAR(80),
  ADD COLUMN IF NOT EXISTS "accommodation_needed" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "custom_answer" TEXT;

CREATE TABLE IF NOT EXISTS "guestbook_wishes" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "invitation_id" UUID NOT NULL,
  "guest_party_id" UUID,
  "author_name" VARCHAR(140) NOT NULL,
  "relation" VARCHAR(100),
  "message" TEXT NOT NULL,
  "status" "GuestbookStatus" NOT NULL DEFAULT 'PENDING',
  "ip_hash" VARCHAR(128),
  "moderated_by_id" UUID,
  "moderated_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "guestbook_wishes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "guestbook_wishes_invitation_id_fkey" FOREIGN KEY ("invitation_id") REFERENCES "invitations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "guestbook_wishes_guest_party_id_fkey" FOREIGN KEY ("guest_party_id") REFERENCES "guest_parties"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "guestbook_wishes_invitation_id_status_created_at_idx"
  ON "guestbook_wishes" ("invitation_id", "status", "created_at");

INSERT INTO "section_definitions" ("key", "display_name", "is_repeatable", "max_instances_per_invite", "latest_config_version", "config_schema_json")
VALUES
  ('VIDEO_GALLERY', 'Wedding Films & Videos', false, 1, 1, '{"schemaVersion":1,"key":"VIDEO_GALLERY"}'::jsonb),
  ('GUEST_INFO', 'Guest Information Cards', false, 1, 1, '{"schemaVersion":1,"key":"GUEST_INFO"}'::jsonb),
  ('HOSPITALITY_CONTACT', 'Hospitality & Contacts', false, 1, 1, '{"schemaVersion":1,"key":"HOSPITALITY_CONTACT"}'::jsonb),
  ('GUESTBOOK_WISHES', 'Wishes & Blessings Guestbook', false, 1, 1, '{"schemaVersion":1,"key":"GUESTBOOK_WISHES"}'::jsonb)
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "section_definition_versions" ("id", "section_key", "schema_version", "config_schema_json", "change_summary")
VALUES
  (gen_random_uuid(), 'VIDEO_GALLERY', 1, '{"schemaVersion":1,"key":"VIDEO_GALLERY","defaults":{"enabled":true}}'::jsonb, 'Initial v1 section definition'),
  (gen_random_uuid(), 'GUEST_INFO', 1, '{"schemaVersion":1,"key":"GUEST_INFO","defaults":{"enabled":true}}'::jsonb, 'Initial v1 section definition'),
  (gen_random_uuid(), 'HOSPITALITY_CONTACT', 1, '{"schemaVersion":1,"key":"HOSPITALITY_CONTACT","defaults":{"enabled":true}}'::jsonb, 'Initial v1 section definition'),
  (gen_random_uuid(), 'GUESTBOOK_WISHES', 1, '{"schemaVersion":1,"key":"GUESTBOOK_WISHES","defaults":{"enabled":true}}'::jsonb, 'Initial v1 section definition')
ON CONFLICT ("section_key", "schema_version") DO NOTHING;

INSERT INTO "platform_settings" ("key", "value_json", "description", "updated_at")
VALUES
  ('platform.brand_name', '"InviteHub"'::jsonb, 'Configurable platform product brand name rendered in SEO meta, footer, and ICS PRODID', CURRENT_TIMESTAMP),
  ('quotas.standard', '{"maxEvents":8,"maxPhotos":60,"maxVideos":6,"maxGuestParties":500,"maxFamilyMembers":10,"maxMilestones":6,"maxInfoBlocks":6,"maxContacts":5,"maxMealOptions":6,"maxAlbums":8,"maxCompliments":12}'::jsonb, 'Single standard invitation quota set applied uniformly across all paid/published invitations', CURRENT_TIMESTAMP),
  ('branding.require_paid_removal', 'false'::jsonb, 'Flag gating footer.show_platform_branding toggle off behind a future paid add-on', CURRENT_TIMESTAMP),
  ('publishing.validity_days', '365'::jsonb, 'Published invitation live duration in days from first publication before expiring', CURRENT_TIMESTAMP),
  ('publishing.retention_grace_days', '90'::jsonb, 'Post-expiry grace retention window in days during which host can still view/export/renew', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

