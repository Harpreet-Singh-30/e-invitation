-- Rename legacy INFLUENCER role & settings to PARTNER cleanly without losing any user assignments,
-- partner profiles, promo codes, referral commissions, withdrawal requests, or ledger entries.

-- 1. Migrate Role key/name/description from INFLUENCER -> PARTNER (preserving existing role UUID so user_roles links stay intact)
DO $$
DECLARE
  v_inf_id UUID;
  v_partner_id UUID;
BEGIN
  SELECT id INTO v_inf_id FROM "roles" WHERE "key" = 'INFLUENCER';
  SELECT id INTO v_partner_id FROM "roles" WHERE "key" = 'PARTNER';

  IF v_inf_id IS NOT NULL AND v_partner_id IS NULL THEN
    UPDATE "roles"
    SET
      "key" = 'PARTNER',
      "name" = 'Partner',
      "description" = 'Dedicated partner role with referral dashboard, promo code tracking, wallet commissions, and payout requests (isolated from customer & admin routes)',
      "updated_at" = CURRENT_TIMESTAMP
    WHERE "id" = v_inf_id;
  ELSIF v_inf_id IS NOT NULL AND v_partner_id IS NOT NULL THEN
    INSERT INTO "user_roles" ("user_id", "role_id", "assigned_by_id", "assigned_at")
    SELECT "user_id", v_partner_id, "assigned_by_id", "assigned_at"
    FROM "user_roles"
    WHERE "role_id" = v_inf_id
    ON CONFLICT ("user_id", "role_id") DO NOTHING;

    DELETE FROM "user_roles" WHERE "role_id" = v_inf_id;
    DELETE FROM "roles" WHERE "id" = v_inf_id;
  ELSIF v_inf_id IS NULL AND v_partner_id IS NULL THEN
    INSERT INTO "roles" ("id", "key", "name", "description", "is_system", "is_staff_role", "created_at", "updated_at")
    VALUES (
      '7b4c9a10-2d3f-4e8a-9c01-1a2b3c4d5e6f',
      'PARTNER',
      'Partner',
      'Dedicated partner role with referral dashboard, promo code tracking, wallet commissions, and payout requests (isolated from customer & admin routes)',
      true,
      false,
      CURRENT_TIMESTAMP,
      CURRENT_TIMESTAMP
    )
    ON CONFLICT ("key") DO NOTHING;
  END IF;
END $$;

-- 2. Migrate Platform Setting key influencer.min_withdrawal_minor -> partner.min_withdrawal_minor (preserving configured value_json)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "platform_settings" WHERE "key" = 'influencer.min_withdrawal_minor') THEN
    IF NOT EXISTS (SELECT 1 FROM "platform_settings" WHERE "key" = 'partner.min_withdrawal_minor') THEN
      UPDATE "platform_settings"
      SET
        "key" = 'partner.min_withdrawal_minor',
        "description" = 'Minimum wallet balance required for partner payout withdrawal requests in minor units (10000 = INR 100)',
        "updated_at" = CURRENT_TIMESTAMP
      WHERE "key" = 'influencer.min_withdrawal_minor';
    ELSE
      DELETE FROM "platform_settings" WHERE "key" = 'influencer.min_withdrawal_minor';
    END IF;
  ELSE
    INSERT INTO "platform_settings" ("key", "value_json", "description", "updated_at")
    VALUES (
      'partner.min_withdrawal_minor',
      '10000'::jsonb,
      'Minimum wallet balance required for partner payout withdrawal requests in minor units (10000 = INR 100)',
      CURRENT_TIMESTAMP
    )
    ON CONFLICT ("key") DO NOTHING;
  END IF;
END $$;

-- 3. Update user-visible coupon descriptions & admin notification log labels created under the previous role name
UPDATE "coupon_codes"
SET
  "description" = regexp_replace("description", '^Influencer referral promo for ', 'Partner referral promo for '),
  "updated_at" = CURRENT_TIMESTAMP
WHERE "description" LIKE 'Influencer referral promo for %';

UPDATE "admin_notification_logs"
SET
  "event_type" = CASE WHEN "event_type" = 'INFLUENCER_SALE' THEN 'PARTNER_SALE' ELSE "event_type" END,
  "subject" = CASE
    WHEN "subject" = 'INFLUENCER_SALE' THEN 'PARTNER_SALE'
    WHEN "subject" IS NOT NULL THEN replace("subject", 'Influencer Sale', 'Partner Sale')
    ELSE NULL
  END,
  "message_preview" = replace(replace("message_preview", 'Influencer Sale', 'Partner Sale'), 'Influencer:', 'Partner:')
WHERE "event_type" = 'INFLUENCER_SALE'
   OR "subject" LIKE '%Influencer%'
   OR "subject" = 'INFLUENCER_SALE'
   OR "message_preview" LIKE '%Influencer%';

