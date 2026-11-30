-- Phase 4b Hardening: Replace invite_code_last4 with AES-GCM encrypted code storage for host viewing

ALTER TABLE "guest_parties"
  DROP COLUMN IF EXISTS "invite_code_last4",
  ADD COLUMN IF NOT EXISTS "invite_code_encrypted" TEXT;

