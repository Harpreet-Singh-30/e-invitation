-- Influencer Marketing & Referral Program Migration
-- Creates influencer profiles, referral commission tracking, manual payout withdrawal requests,
-- immutable wallet ledger, admin notification logs, seeds INFLUENCER RBAC role + settings,
-- and enables default-deny Row Level Security on all new tables.

-- 1. Create Domain Enums (idempotent DO guards)
DO $$ BEGIN
  CREATE TYPE "InfluencerStatus" AS ENUM ('ACTIVE', 'PAUSED', 'SUSPENDED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "CommissionStatus" AS ENUM ('PENDING', 'CREDITED', 'REVERSED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "WithdrawalStatus" AS ENUM ('PENDING', 'APPROVED', 'PAID', 'REJECTED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "WalletLedgerType" AS ENUM (
    'COMMISSION_CREDIT',
    'COMMISSION_REVERSAL',
    'WITHDRAWAL_RESERVE',
    'WITHDRAWAL_RELEASE_REJECTED',
    'WITHDRAWAL_PAID_DEBIT',
    'ADMIN_ADJUSTMENT'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "AdminAlertChannel" AS ENUM ('EMAIL', 'WHATSAPP');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "AdminAlertStatus" AS ENUM ('SENT', 'FAILED', 'SKIPPED_NOT_CONFIGURED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. Influencer Profiles Table
CREATE TABLE IF NOT EXISTS "influencer_profiles" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "promo_code" VARCHAR(48) NOT NULL,
  "coupon_code_id" UUID NOT NULL,
  "discount_bps" INTEGER NOT NULL DEFAULT 2000,
  "commission_bps" INTEGER NOT NULL DEFAULT 4000,
  "status" "InfluencerStatus" NOT NULL DEFAULT 'ACTIVE',
  "upi_id" VARCHAR(120),
  "social_handle" VARCHAR(160),
  "notes" TEXT,
  "wallet_available_minor" INTEGER NOT NULL DEFAULT 0,
  "wallet_pending_reserve_minor" INTEGER NOT NULL DEFAULT 0,
  "wallet_paid_out_minor" INTEGER NOT NULL DEFAULT 0,
  "total_earned_minor" INTEGER NOT NULL DEFAULT 0,
  "created_by_admin_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,

  CONSTRAINT "influencer_profiles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "influencer_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "influencer_profiles_created_by_admin_id_fkey" FOREIGN KEY ("created_by_admin_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "influencer_profiles_coupon_code_id_fkey" FOREIGN KEY ("coupon_code_id") REFERENCES "coupon_codes"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "influencer_profiles_user_id_key" ON "influencer_profiles"("user_id");
CREATE UNIQUE INDEX IF NOT EXISTS "influencer_profiles_promo_code_key" ON "influencer_profiles"("promo_code");
CREATE UNIQUE INDEX IF NOT EXISTS "influencer_profiles_coupon_code_id_key" ON "influencer_profiles"("coupon_code_id");
CREATE INDEX IF NOT EXISTS "influencer_profiles_status_idx" ON "influencer_profiles"("status");
CREATE INDEX IF NOT EXISTS "influencer_profiles_promo_code_idx" ON "influencer_profiles"("promo_code");

-- 3. Influencer Referral Commissions Table (one row per Order via unique order_id)
CREATE TABLE IF NOT EXISTS "influencer_commissions" (
  "id" UUID NOT NULL,
  "influencer_id" UUID NOT NULL,
  "order_id" UUID NOT NULL,
  "promo_code_snapshot" VARCHAR(48) NOT NULL,
  "customer_user_id" UUID NOT NULL,
  "customer_name_snapshot" VARCHAR(160) NOT NULL,
  "customer_email_snapshot" VARCHAR(255) NOT NULL,
  "customer_phone_snapshot" VARCHAR(32),
  "template_id" UUID NOT NULL,
  "template_name_snapshot" VARCHAR(140) NOT NULL,
  "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
  "original_amount_minor" INTEGER NOT NULL,
  "discount_bps_snapshot" INTEGER NOT NULL,
  "discount_amount_minor" INTEGER NOT NULL,
  "final_paid_minor" INTEGER NOT NULL,
  "commission_bps_snapshot" INTEGER NOT NULL,
  "commission_amount_minor" INTEGER NOT NULL,
  "status" "CommissionStatus" NOT NULL DEFAULT 'PENDING',
  "order_status_snapshot" VARCHAR(40) NOT NULL,
  "credited_at" TIMESTAMPTZ(6),
  "reversed_at" TIMESTAMPTZ(6),
  "admin_notified_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,

  CONSTRAINT "influencer_commissions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "influencer_commissions_influencer_id_fkey" FOREIGN KEY ("influencer_id") REFERENCES "influencer_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "influencer_commissions_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "influencer_commissions_customer_user_id_fkey" FOREIGN KEY ("customer_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "influencer_commissions_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "themes"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "influencer_commissions_order_id_key" ON "influencer_commissions"("order_id");
CREATE INDEX IF NOT EXISTS "influencer_commissions_influencer_id_status_created_at_idx" ON "influencer_commissions"("influencer_id", "status", "created_at");
CREATE INDEX IF NOT EXISTS "influencer_commissions_promo_code_snapshot_idx" ON "influencer_commissions"("promo_code_snapshot");

-- 4. Withdrawal Requests Table
CREATE TABLE IF NOT EXISTS "withdrawal_requests" (
  "id" UUID NOT NULL,
  "request_number" VARCHAR(40) NOT NULL,
  "influencer_id" UUID NOT NULL,
  "amount_minor" INTEGER NOT NULL,
  "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
  "upi_id" VARCHAR(120) NOT NULL,
  "status" "WithdrawalStatus" NOT NULL DEFAULT 'PENDING',
  "utr_reference" VARCHAR(120),
  "payment_notes" TEXT,
  "rejection_reason" TEXT,
  "processed_by_admin_id" UUID,
  "approved_at" TIMESTAMPTZ(6),
  "paid_at" TIMESTAMPTZ(6),
  "rejected_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,

  CONSTRAINT "withdrawal_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "withdrawal_requests_influencer_id_fkey" FOREIGN KEY ("influencer_id") REFERENCES "influencer_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "withdrawal_requests_processed_by_admin_id_fkey" FOREIGN KEY ("processed_by_admin_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "withdrawal_requests_request_number_key" ON "withdrawal_requests"("request_number");
CREATE INDEX IF NOT EXISTS "withdrawal_requests_influencer_id_status_created_at_idx" ON "withdrawal_requests"("influencer_id", "status", "created_at");
CREATE INDEX IF NOT EXISTS "withdrawal_requests_status_created_at_idx" ON "withdrawal_requests"("status", "created_at");

-- 5. Immutable Influencer Wallet Ledger Table
CREATE TABLE IF NOT EXISTS "influencer_wallet_ledger" (
  "id" UUID NOT NULL,
  "influencer_id" UUID NOT NULL,
  "entry_type" "WalletLedgerType" NOT NULL,
  "amount_minor" INTEGER NOT NULL,
  "balance_after_minor" INTEGER NOT NULL,
  "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
  "commission_id" UUID,
  "withdrawal_id" UUID,
  "reference_label" VARCHAR(120) NOT NULL,
  "description" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "influencer_wallet_ledger_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "influencer_wallet_ledger_influencer_id_fkey" FOREIGN KEY ("influencer_id") REFERENCES "influencer_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "influencer_wallet_ledger_commission_id_fkey" FOREIGN KEY ("commission_id") REFERENCES "influencer_commissions"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "influencer_wallet_ledger_withdrawal_id_fkey" FOREIGN KEY ("withdrawal_id") REFERENCES "withdrawal_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "influencer_wallet_ledger_influencer_id_created_at_idx" ON "influencer_wallet_ledger"("influencer_id", "created_at");
CREATE INDEX IF NOT EXISTS "influencer_wallet_ledger_commission_id_idx" ON "influencer_wallet_ledger"("commission_id");
CREATE INDEX IF NOT EXISTS "influencer_wallet_ledger_withdrawal_id_idx" ON "influencer_wallet_ledger"("withdrawal_id");

-- 6. Admin Notification Logs Table
CREATE TABLE IF NOT EXISTS "admin_notification_logs" (
  "id" UUID NOT NULL,
  "event_type" VARCHAR(60) NOT NULL,
  "channel" "AdminAlertChannel" NOT NULL,
  "status" "AdminAlertStatus" NOT NULL,
  "recipient" VARCHAR(255) NOT NULL,
  "subject" VARCHAR(255),
  "message_preview" TEXT NOT NULL,
  "deep_link_url" TEXT,
  "error_message" TEXT,
  "related_entity_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "admin_notification_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "admin_notification_logs_event_type_created_at_idx" ON "admin_notification_logs"("event_type", "created_at");
CREATE INDEX IF NOT EXISTS "admin_notification_logs_related_entity_id_idx" ON "admin_notification_logs"("related_entity_id");

-- 7. Seed INFLUENCER Role & Default Influencer Platform Settings
INSERT INTO "roles" ("id", "key", "name", "description", "is_system", "is_staff_role", "created_at", "updated_at")
VALUES (
  '7b4c9a10-2d3f-4e8a-9c01-1a2b3c4d5e6f',
  'INFLUENCER',
  'Influencer Partner',
  'Dedicated partner role with referral dashboard, wallet commissions, and payout requests (isolated from customer & admin routes)',
  true,
  false,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
)
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "platform_settings" ("key", "value_json", "description", "updated_at")
VALUES
  (
    'influencer.min_withdrawal_minor',
    '10000'::jsonb,
    'Minimum wallet balance required for influencer payout withdrawal requests in minor units (10000 = INR 100)',
    CURRENT_TIMESTAMP
  ),
  (
    'admin.notification_email',
    '""'::jsonb,
    'Destination email address for automated Admin referral sale and withdrawal payout alerts',
    CURRENT_TIMESTAMP
  )
ON CONFLICT ("key") DO NOTHING;

-- 8. Enable default-deny RLS on all tables in public schema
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

