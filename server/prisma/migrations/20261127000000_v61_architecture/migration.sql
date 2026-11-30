-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'DELETED');

-- CreateEnum
CREATE TYPE "FieldType" AS ENUM ('SHORT_TEXT', 'LONG_TEXT', 'RICH_TEXT', 'DATE', 'TIME', 'DATETIME', 'URL', 'EMAIL', 'PHONE', 'NUMBER', 'BOOLEAN', 'SELECT', 'MULTI_SELECT', 'MEDIA_IMAGE', 'MEDIA_AUDIO', 'COLOR', 'JSON');

-- CreateEnum
CREATE TYPE "TemplateAvailability" AS ENUM ('AVAILABLE', 'DRAFT_ONLY', 'HIDDEN', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "DiscountType" AS ENUM ('NONE', 'PERCENTAGE', 'FIXED_AMOUNT', 'OVERRIDE_PRICE');

-- CreateEnum
CREATE TYPE "CampaignStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'ACTIVE', 'PAUSED', 'ENDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "StackingPolicy" AS ENUM ('EXCLUSIVE', 'STACK_WITH_COUPON', 'STACK_WITH_TEMPLATE_PROMO', 'STACK_ALL');

-- CreateEnum
CREATE TYPE "PromoTargetScope" AS ENUM ('ALL_TEMPLATES', 'CONTENT_TYPE', 'TAXONOMY_TERM', 'TEMPLATE');

-- CreateEnum
CREATE TYPE "CouponRedemptionStatus" AS ENUM ('RESERVED', 'APPLIED', 'RELEASED', 'REVOKED');

-- CreateEnum
CREATE TYPE "CampaignReservationStatus" AS ENUM ('RESERVED', 'APPLIED', 'RELEASED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "OrderType" AS ENUM ('INITIAL_PURCHASE', 'TEMPLATE_UPGRADE', 'LATERAL_SWITCH_FEE', 'BALANCE_SETTLEMENT');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PENDING', 'AWAITING_PAYMENT', 'PAID', 'FAILED', 'CANCELLED', 'EXPIRED', 'PARTIALLY_REFUNDED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "TaxMode" AS ENUM ('TAX_INCLUSIVE', 'TAX_EXCLUSIVE');

-- CreateEnum
CREATE TYPE "PaymentGateway" AS ENUM ('RAZORPAY', 'STRIPE', 'FREE_SETTLEMENT', 'ADMIN_COMP');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('CREATED', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'PARTIALLY_REFUNDED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "RefundScope" AS ENUM ('FULL_PAYMENT_REFUND', 'PARTIAL_RETURN', 'PRICE_ADJUSTMENT_REFUND', 'LATE_CAPTURE_AUTO_REFUND');

-- CreateEnum
CREATE TYPE "RefundStatus" AS ENUM ('REQUESTED', 'PROCESSING', 'SUCCEEDED', 'FAILED');

-- CreateEnum
CREATE TYPE "AdjustmentType" AS ENUM ('PROMO_MATCH_WAIVER', 'SHORTFALL_WAIVER', 'ADMIN_BACKING_OVERRIDE');

-- CreateEnum
CREATE TYPE "EntitlementStatus" AS ENUM ('ACTIVE', 'SUSPENDED_BALANCE_DUE', 'REVOKED_REFUNDED', 'REVOKED_ADMIN');

-- CreateEnum
CREATE TYPE "EntitlementSource" AS ENUM ('PAID_ORDER', 'FREE_CLAIM', 'LATERAL_SWAP', 'POST_ALLOWANCE_FEE_SWITCH', 'UPGRADE_ORDER', 'BALANCE_SETTLEMENT', 'ADMIN_COMP');

-- CreateEnum
CREATE TYPE "CreditLotStatus" AS ENUM ('ACTIVE', 'CONSOLIDATED', 'EXHAUSTED_REFUNDED');

-- CreateEnum
CREATE TYPE "CreditTxType" AS ENUM ('PAYMENT_CREDIT_ADDED', 'UPGRADE_CREDIT_RESERVED', 'UPGRADE_CREDIT_CONSUMED', 'UPGRADE_CREDIT_RELEASED', 'CONSOLIDATED_ROLLOVER_IN', 'LATERAL_SWAP_RECORDED', 'REFUND_DEBIT', 'FEE_NON_CREDITABLE', 'ADMIN_ADJUSTMENT');

-- CreateEnum
CREATE TYPE "CreditReservationStatus" AS ENUM ('ACTIVE', 'CONSUMED', 'RELEASED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "InvitationStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'PAUSED_BY_HOST', 'TAKEN_DOWN_BY_ADMIN', 'SUSPENDED_UNPAID', 'EXPIRED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "VisibilityMode" AS ENUM ('PUBLIC_LINK', 'GUEST_TOKEN_ONLY', 'PASSCODE_PROTECTED');

-- CreateEnum
CREATE TYPE "CollaboratorRole" AS ENUM ('CO_HOST_EDITOR', 'RSVP_VIEWER', 'CHECKIN_STAFF');

-- CreateTable
CREATE TABLE "platform_settings" (
    "key" VARCHAR(100) NOT NULL,
    "value_json" JSONB NOT NULL,
    "description" TEXT,
    "updated_by_id" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "phone" VARCHAR(32),
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "email_verified_at" TIMESTAMPTZ(6),
    "last_login_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "family_id" UUID NOT NULL,
    "token_hash" VARCHAR(128) NOT NULL,
    "user_agent" TEXT,
    "ip_address" VARCHAR(64),
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "revoked_at" TIMESTAMPTZ(6),
    "replaced_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_verification_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "purpose" VARCHAR(40) NOT NULL,
    "token_hash" VARCHAR(128) NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "used_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_verification_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" UUID NOT NULL,
    "key" VARCHAR(64) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "is_staff_role" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" UUID NOT NULL,
    "key" VARCHAR(100) NOT NULL,
    "module" VARCHAR(50) NOT NULL,
    "description" TEXT,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "role_id" UUID NOT NULL,
    "permission_id" UUID NOT NULL,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role_id","permission_id")
);

-- CreateTable
CREATE TABLE "user_roles" (
    "user_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "assigned_by_id" UUID,
    "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("user_id","role_id")
);

-- CreateTable
CREATE TABLE "content_types" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(64) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "icon" VARCHAR(32),
    "description" TEXT,
    "latest_schema_version" INTEGER NOT NULL DEFAULT 1,
    "supports_multi_event" BOOLEAN NOT NULL DEFAULT true,
    "default_section_layout" JSONB NOT NULL DEFAULT '[]',
    "ui_labels_json" JSONB NOT NULL DEFAULT '{}',
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "content_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_type_versions" (
    "id" UUID NOT NULL,
    "content_type_id" UUID NOT NULL,
    "schema_version" INTEGER NOT NULL,
    "fields_snapshot_json" JSONB NOT NULL,
    "change_summary" TEXT,
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_type_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "field_definitions" (
    "id" UUID NOT NULL,
    "content_type_id" UUID NOT NULL,
    "key" VARCHAR(80) NOT NULL,
    "legacy_keys" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "label" VARCHAR(120) NOT NULL,
    "field_type" "FieldType" NOT NULL,
    "ui_group" VARCHAR(50) NOT NULL DEFAULT 'details',
    "placeholder" TEXT,
    "help_text" TEXT,
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "is_translatable" BOOLEAN NOT NULL DEFAULT false,
    "validation_rules" JSONB NOT NULL DEFAULT '{}',
    "default_value" JSONB,
    "introduced_in_version" INTEGER NOT NULL DEFAULT 1,
    "deprecated_in_version" INTEGER,
    "order_index" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "deactivated_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "field_definitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "field_definition_history" (
    "id" UUID NOT NULL,
    "field_definition_id" UUID NOT NULL,
    "content_type_id" UUID NOT NULL,
    "schema_version" INTEGER NOT NULL,
    "field_key_snapshot" VARCHAR(80) NOT NULL,
    "action" VARCHAR(40) NOT NULL,
    "snapshot_json" JSONB NOT NULL,
    "changed_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "field_definition_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "field_migration_jobs" (
    "id" UUID NOT NULL,
    "content_type_id" UUID NOT NULL,
    "from_schema_version" INTEGER NOT NULL,
    "to_schema_version" INTEGER NOT NULL,
    "rules_json" JSONB NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
    "total_invitations" INTEGER NOT NULL DEFAULT 0,
    "migrated_count" INTEGER NOT NULL DEFAULT 0,
    "error_count" INTEGER NOT NULL DEFAULT 0,
    "error_report_json" JSONB NOT NULL DEFAULT '[]',
    "created_by_id" UUID,
    "started_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "field_migration_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "section_definitions" (
    "key" VARCHAR(64) NOT NULL,
    "display_name" VARCHAR(120) NOT NULL,
    "is_repeatable" BOOLEAN NOT NULL DEFAULT false,
    "max_instances_per_invite" INTEGER,
    "latest_config_version" INTEGER NOT NULL DEFAULT 1,
    "config_schema_json" JSONB NOT NULL DEFAULT '{}',
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "section_definitions_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "section_definition_versions" (
    "id" UUID NOT NULL,
    "section_key" VARCHAR(64) NOT NULL,
    "schema_version" INTEGER NOT NULL,
    "config_schema_json" JSONB NOT NULL,
    "change_summary" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "section_definition_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "taxonomies" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(64) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "is_hierarchical" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "taxonomies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "taxonomy_terms" (
    "id" UUID NOT NULL,
    "taxonomy_id" UUID NOT NULL,
    "parent_id" UUID,
    "slug" VARCHAR(80) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "metadata_json" JSONB,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "taxonomy_terms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entity_terms" (
    "id" UUID NOT NULL,
    "term_id" UUID NOT NULL,
    "theme_id" UUID,
    "invitation_id" UUID,

    CONSTRAINT "entity_terms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "template_archetypes" (
    "id" UUID NOT NULL,
    "component_key" VARCHAR(100) NOT NULL,
    "display_name" VARCHAR(120) NOT NULL,
    "latest_schema_version" INTEGER NOT NULL DEFAULT 1,
    "supported_sections" TEXT[],
    "token_schema_json" JSONB NOT NULL DEFAULT '{}',
    "is_factory" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "template_archetypes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "template_archetype_versions" (
    "id" UUID NOT NULL,
    "archetype_id" UUID NOT NULL,
    "schema_version" INTEGER NOT NULL,
    "supported_sections" TEXT[],
    "token_schema_json" JSONB NOT NULL,
    "change_summary" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "template_archetype_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "themes" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(100) NOT NULL,
    "name" VARCHAR(140) NOT NULL,
    "description" TEXT,
    "archetype_id" UUID NOT NULL,
    "archetype_schema_version" INTEGER NOT NULL DEFAULT 1,
    "primary_content_type_id" UUID,
    "preview_image_url" TEXT,
    "og_preview_image_url" TEXT,
    "design_tokens_json" JSONB NOT NULL DEFAULT '{}',
    "typography_json" JSONB NOT NULL DEFAULT '{}',
    "factory_config_json" JSONB,
    "sample_content_json" JSONB NOT NULL DEFAULT '{}',
    "features" TEXT[],
    "availability" "TemplateAvailability" NOT NULL DEFAULT 'DRAFT_ONLY',
    "is_featured" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "themes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "theme_revisions" (
    "id" UUID NOT NULL,
    "theme_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "snapshot_json" JSONB NOT NULL,
    "edited_by_id" UUID,
    "note" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "theme_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "template_pricing" (
    "id" UUID NOT NULL,
    "theme_id" UUID NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "base_price_minor" INTEGER NOT NULL,
    "promo_discount_type" "DiscountType" NOT NULL DEFAULT 'NONE',
    "promo_discount_value" INTEGER NOT NULL DEFAULT 0,
    "promo_starts_at" TIMESTAMPTZ(6),
    "promo_ends_at" TIMESTAMPTZ(6),
    "is_coupon_eligible" BOOLEAN NOT NULL DEFAULT true,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "updated_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "template_pricing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promotion_campaigns" (
    "id" UUID NOT NULL,
    "name" VARCHAR(140) NOT NULL,
    "slug" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "status" "CampaignStatus" NOT NULL DEFAULT 'DRAFT',
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "starts_at" TIMESTAMPTZ(6) NOT NULL,
    "ends_at" TIMESTAMPTZ(6) NOT NULL,
    "stacking_policy" "StackingPolicy" NOT NULL DEFAULT 'EXCLUSIVE',
    "priority" INTEGER NOT NULL DEFAULT 100,
    "max_total_redemptions" INTEGER,
    "reserved_redemptions" INTEGER NOT NULL DEFAULT 0,
    "current_redemptions" INTEGER NOT NULL DEFAULT 0,
    "budget_cap_minor" INTEGER,
    "reserved_budget_minor" INTEGER NOT NULL DEFAULT 0,
    "budget_used_minor" INTEGER NOT NULL DEFAULT 0,
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "promotion_campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "discount_rules" (
    "id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "name" VARCHAR(140) NOT NULL,
    "scope_type" "PromoTargetScope" NOT NULL,
    "discount_type" "DiscountType" NOT NULL,
    "discount_value" INTEGER NOT NULL,
    "max_discount_minor" INTEGER,
    "min_order_amount_minor" INTEGER,
    "combinable_with_template_promo" BOOLEAN NOT NULL DEFAULT false,
    "combinable_with_coupons" BOOLEAN NOT NULL DEFAULT false,
    "priority" INTEGER NOT NULL DEFAULT 100,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "discount_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "discount_rule_targets" (
    "id" UUID NOT NULL,
    "rule_id" UUID NOT NULL,
    "scope_type" "PromoTargetScope" NOT NULL,
    "theme_id" UUID,
    "content_type_id" UUID,
    "term_id" UUID,

    CONSTRAINT "discount_rule_targets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_reservations" (
    "id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "discount_reserved_minor" INTEGER NOT NULL,
    "discount_applied_minor" INTEGER NOT NULL DEFAULT 0,
    "discount_released_minor" INTEGER NOT NULL DEFAULT 0,
    "status" "CampaignReservationStatus" NOT NULL DEFAULT 'RESERVED',
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "resolved_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "campaign_reservations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_reservation_items" (
    "id" UUID NOT NULL,
    "campaign_reservation_id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "order_item_id" UUID NOT NULL,
    "rule_id" UUID NOT NULL,
    "rule_name_snapshot" VARCHAR(140) NOT NULL,
    "scope_type_snapshot" "PromoTargetScope" NOT NULL,
    "discount_type_snapshot" "DiscountType" NOT NULL,
    "discount_value_snapshot" INTEGER NOT NULL,
    "discount_amount_minor" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "campaign_reservation_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coupon_codes" (
    "id" UUID NOT NULL,
    "campaign_id" UUID,
    "code" VARCHAR(48) NOT NULL,
    "description" TEXT,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "discount_type" "DiscountType" NOT NULL,
    "discount_value" INTEGER NOT NULL,
    "max_discount_minor" INTEGER,
    "min_order_amount_minor" INTEGER,
    "scope_type" "PromoTargetScope" NOT NULL DEFAULT 'ALL_TEMPLATES',
    "is_combinable_with_campaign" BOOLEAN NOT NULL DEFAULT false,
    "max_total_uses" INTEGER,
    "max_uses_per_user" INTEGER DEFAULT 1,
    "reserved_uses" INTEGER NOT NULL DEFAULT 0,
    "current_uses" INTEGER NOT NULL DEFAULT 0,
    "starts_at" TIMESTAMPTZ(6) NOT NULL,
    "ends_at" TIMESTAMPTZ(6) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "coupon_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coupon_targets" (
    "id" UUID NOT NULL,
    "coupon_id" UUID NOT NULL,
    "scope_type" "PromoTargetScope" NOT NULL,
    "theme_id" UUID,
    "content_type_id" UUID,
    "term_id" UUID,

    CONSTRAINT "coupon_targets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coupon_redemptions" (
    "id" UUID NOT NULL,
    "coupon_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "invitation_id" UUID NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "discount_applied_minor" INTEGER NOT NULL,
    "status" "CouponRedemptionStatus" NOT NULL DEFAULT 'RESERVED',
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "coupon_redemptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invitations" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "content_type_id" UUID NOT NULL,
    "content_schema_version" INTEGER NOT NULL DEFAULT 1,
    "draft_theme_id" UUID NOT NULL,
    "published_theme_id" UUID,
    "title" VARCHAR(255) NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "status" "InvitationStatus" NOT NULL DEFAULT 'DRAFT',
    "visibility_mode" "VisibilityMode" NOT NULL DEFAULT 'PUBLIC_LINK',
    "passcode_hash" TEXT,
    "allow_search_indexing" BOOLEAN NOT NULL DEFAULT false,
    "max_total_guests" INTEGER,
    "tagline" VARCHAR(255),
    "welcome_message" TEXT,
    "story_content" TEXT,
    "family_info" TEXT,
    "custom_fields_json" JSONB NOT NULL DEFAULT '{}',
    "published_snapshot_json" JSONB,
    "published_revision" INTEGER,
    "language" VARCHAR(10) NOT NULL DEFAULT 'en',
    "allow_language_toggle" BOOLEAN NOT NULL DEFAULT true,
    "allow_guest_rsvp_edit" BOOLEAN NOT NULL DEFAULT true,
    "moderated_by_id" UUID,
    "moderation_reason" TEXT,
    "published_at" TIMESTAMPTZ(6),
    "expires_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "invitations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invitation_collaborators" (
    "id" UUID NOT NULL,
    "invitation_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" "CollaboratorRole" NOT NULL DEFAULT 'CO_HOST_EDITOR',
    "invited_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invitation_collaborators_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invitation_sections" (
    "id" UUID NOT NULL,
    "invitation_id" UUID NOT NULL,
    "section_type" VARCHAR(64) NOT NULL,
    "config_schema_version" INTEGER NOT NULL DEFAULT 1,
    "instance_key" VARCHAR(80) NOT NULL,
    "title" VARCHAR(140),
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "order_index" INTEGER NOT NULL DEFAULT 0,
    "config_json" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "invitation_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invitation_revisions" (
    "id" UUID NOT NULL,
    "invitation_id" UUID NOT NULL,
    "revision_num" INTEGER NOT NULL,
    "snapshot_json" JSONB NOT NULL,
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invitation_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "events" (
    "id" UUID NOT NULL,
    "invitation_id" UUID NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "description" TEXT,
    "event_date" DATE NOT NULL,
    "start_time" TIME(6),
    "end_time" TIME(6),
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    "venue_name" VARCHAR(200),
    "venue_address" TEXT,
    "venue_city" VARCHAR(100),
    "mapLink" TEXT,
    "dress_code" VARCHAR(160),
    "order_index" INTEGER NOT NULL DEFAULT 0,
    "is_main_event" BOOLEAN NOT NULL DEFAULT false,
    "show_countdown" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "guest_parties" (
    "id" UUID NOT NULL,
    "invitation_id" UUID NOT NULL,
    "household_name" VARCHAR(160) NOT NULL,
    "token_hash" VARCHAR(128) NOT NULL,
    "max_guests" INTEGER NOT NULL DEFAULT 1,
    "email" VARCHAR(255),
    "phone" VARCHAR(32),
    "source" VARCHAR(32) NOT NULL DEFAULT 'PUBLIC_RSVP',
    "link_opened_at" TIMESTAMPTZ(6),
    "link_open_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "guest_parties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "guest_members" (
    "id" UUID NOT NULL,
    "guest_party_id" UUID NOT NULL,
    "name" VARCHAR(140) NOT NULL,
    "relationship" VARCHAR(64),
    "age_group" VARCHAR(32),

    CONSTRAINT "guest_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "guest_event_access" (
    "guest_party_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "invitation_id" UUID NOT NULL,

    CONSTRAINT "guest_event_access_pkey" PRIMARY KEY ("guest_party_id","event_id")
);

-- CreateTable
CREATE TABLE "rsvp_responses" (
    "id" UUID NOT NULL,
    "invitation_id" UUID NOT NULL,
    "guest_party_id" UUID NOT NULL,
    "is_attending" BOOLEAN NOT NULL,
    "total_attending_count" INTEGER NOT NULL DEFAULT 0,
    "dietary_notes" TEXT,
    "wishes_message" TEXT,
    "responded_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "rsvp_responses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rsvp_event_attendance" (
    "rsvp_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "invitation_id" UUID NOT NULL,
    "is_attending" BOOLEAN NOT NULL,
    "attending_count" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "rsvp_event_attendance_pkey" PRIMARY KEY ("rsvp_id","event_id")
);

-- CreateTable
CREATE TABLE "invitation_credit_accounts" (
    "id" UUID NOT NULL,
    "invitation_id" UUID NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "total_created_minor" INTEGER NOT NULL DEFAULT 0,
    "total_transferred_minor" INTEGER NOT NULL DEFAULT 0,
    "total_refunded_minor" INTEGER NOT NULL DEFAULT 0,
    "available_credit_minor" INTEGER NOT NULL DEFAULT 0,
    "reserved_credit_minor" INTEGER NOT NULL DEFAULT 0,
    "lateral_swaps_used" INTEGER NOT NULL DEFAULT 0,
    "max_lateral_swaps_allowed" INTEGER,
    "version" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "invitation_credit_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_credit_lots" (
    "id" UUID NOT NULL,
    "credit_account_id" UUID NOT NULL,
    "invitation_id" UUID NOT NULL,
    "source_order_id" UUID NOT NULL,
    "source_order_item_id" UUID NOT NULL,
    "source_payment_id" UUID NOT NULL,
    "payment_was_applied" BOOLEAN NOT NULL DEFAULT true,
    "status" "CreditLotStatus" NOT NULL DEFAULT 'ACTIVE',
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "fresh_cash_net_minor" INTEGER NOT NULL,
    "rolled_credit_minor" INTEGER NOT NULL DEFAULT 0,
    "tax_invoice_minor" INTEGER NOT NULL DEFAULT 0,
    "total_lot_value_minor" INTEGER NOT NULL,
    "remaining_minor" INTEGER NOT NULL,
    "reserved_minor" INTEGER NOT NULL DEFAULT 0,
    "transferred_out_minor" INTEGER NOT NULL DEFAULT 0,
    "refunded_out_minor" INTEGER NOT NULL DEFAULT 0,
    "cash_refunded_lifetime_minor" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "purchase_credit_lots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "credit_lot_lineage" (
    "id" UUID NOT NULL,
    "credit_account_id" UUID NOT NULL,
    "invitation_id" UUID NOT NULL,
    "parent_lot_id" UUID NOT NULL,
    "child_lot_id" UUID NOT NULL,
    "transferred_minor" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "credit_lot_lineage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "credit_reservations" (
    "id" UUID NOT NULL,
    "credit_account_id" UUID NOT NULL,
    "invitation_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "reserved_minor" INTEGER NOT NULL,
    "status" "CreditReservationStatus" NOT NULL DEFAULT 'ACTIVE',
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMPTZ(6),

    CONSTRAINT "credit_reservations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "credit_reservation_items" (
    "id" UUID NOT NULL,
    "credit_reservation_id" UUID NOT NULL,
    "credit_account_id" UUID NOT NULL,
    "credit_lot_id" UUID NOT NULL,
    "reserved_minor" INTEGER NOT NULL,

    CONSTRAINT "credit_reservation_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "credit_transactions" (
    "id" UUID NOT NULL,
    "credit_account_id" UUID NOT NULL,
    "invitation_id" UUID NOT NULL,
    "credit_lot_id" UUID,
    "credit_reservation_id" UUID,
    "order_id" UUID,
    "payment_id" UUID,
    "refund_id" UUID,
    "adjustment_id" UUID,
    "tx_type" "CreditTxType" NOT NULL,
    "amount_minor_delta" INTEGER NOT NULL,
    "reserved_delta_minor" INTEGER NOT NULL DEFAULT 0,
    "available_after_minor" INTEGER NOT NULL,
    "reserved_after_minor" INTEGER NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "metadata_json" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "credit_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" UUID NOT NULL,
    "order_number" VARCHAR(40) NOT NULL,
    "user_id" UUID NOT NULL,
    "invitation_id" UUID NOT NULL,
    "order_type" "OrderType" NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING',
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "tax_mode" "TaxMode" NOT NULL DEFAULT 'TAX_INCLUSIVE',
    "subtotal_minor" INTEGER NOT NULL,
    "template_promo_discount_minor" INTEGER NOT NULL DEFAULT 0,
    "campaign_discount_minor" INTEGER NOT NULL DEFAULT 0,
    "coupon_discount_minor" INTEGER NOT NULL DEFAULT 0,
    "credit_applied_minor" INTEGER NOT NULL DEFAULT 0,
    "switch_fee_minor" INTEGER NOT NULL DEFAULT 0,
    "taxable_amount_minor" INTEGER NOT NULL,
    "tax_rate_bps" INTEGER NOT NULL DEFAULT 0,
    "tax_invoice_minor" INTEGER NOT NULL DEFAULT 0,
    "tax_added_minor" INTEGER NOT NULL DEFAULT 0,
    "total_payable_minor" INTEGER NOT NULL,
    "refunded_total_minor" INTEGER NOT NULL DEFAULT 0,
    "applied_coupon_id" UUID,
    "applied_coupon_code" VARCHAR(48),
    "pricing_context_snapshot_json" JSONB NOT NULL,
    "idempotency_key" VARCHAR(100) NOT NULL,
    "quote_expires_at" TIMESTAMPTZ(6) NOT NULL,
    "paid_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "invitation_id" UUID NOT NULL,
    "theme_id" UUID NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "theme_name_snapshot" VARCHAR(140) NOT NULL,
    "theme_slug_snapshot" VARCHAR(100) NOT NULL,
    "base_price_minor" INTEGER NOT NULL,
    "after_template_promo_minor" INTEGER NOT NULL,
    "after_campaign_promo_minor" INTEGER NOT NULL,
    "after_coupon_minor" INTEGER NOT NULL,
    "credit_applied_minor" INTEGER NOT NULL DEFAULT 0,
    "switch_fee_minor" INTEGER NOT NULL DEFAULT 0,
    "taxable_line_minor" INTEGER NOT NULL,
    "tax_invoice_line_minor" INTEGER NOT NULL DEFAULT 0,
    "tax_added_line_minor" INTEGER NOT NULL DEFAULT 0,
    "final_line_minor" INTEGER NOT NULL,
    "discount_breakdown_json" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "gateway" "PaymentGateway" NOT NULL,
    "gateway_order_id" VARCHAR(120),
    "gateway_payment_id" VARCHAR(120),
    "gateway_signature_verified" BOOLEAN NOT NULL DEFAULT false,
    "was_applied_to_order" BOOLEAN NOT NULL DEFAULT false,
    "method" VARCHAR(40),
    "currency" VARCHAR(3) NOT NULL,
    "tax_mode" "TaxMode" NOT NULL DEFAULT 'TAX_INCLUSIVE',
    "amount_minor" INTEGER NOT NULL,
    "tax_invoice_minor" INTEGER NOT NULL DEFAULT 0,
    "tax_added_minor" INTEGER NOT NULL DEFAULT 0,
    "fee_minor" INTEGER NOT NULL DEFAULT 0,
    "net_creditable_minor" INTEGER NOT NULL DEFAULT 0,
    "refund_pending_minor" INTEGER NOT NULL DEFAULT 0,
    "refunded_total_minor" INTEGER NOT NULL DEFAULT 0,
    "status" "PaymentStatus" NOT NULL DEFAULT 'CREATED',
    "failure_code" VARCHAR(80),
    "failure_reason" TEXT,
    "raw_gateway_meta_json" JSONB NOT NULL DEFAULT '{}',
    "captured_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refunds" (
    "id" UUID NOT NULL,
    "payment_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "invitation_id" UUID NOT NULL,
    "gateway_refund_id" VARCHAR(120),
    "idempotency_key" VARCHAR(120) NOT NULL,
    "refund_scope" "RefundScope" NOT NULL DEFAULT 'PARTIAL_RETURN',
    "currency" VARCHAR(3) NOT NULL,
    "tax_mode" "TaxMode" NOT NULL DEFAULT 'TAX_INCLUSIVE',
    "amount_minor" INTEGER NOT NULL,
    "net_credit_debit_minor" INTEGER NOT NULL,
    "tax_refund_minor" INTEGER NOT NULL DEFAULT 0,
    "tax_credit_note_minor" INTEGER NOT NULL DEFAULT 0,
    "fee_refund_minor" INTEGER NOT NULL DEFAULT 0,
    "unapplied_cash_refund_minor" INTEGER NOT NULL DEFAULT 0,
    "reason" TEXT NOT NULL,
    "status" "RefundStatus" NOT NULL DEFAULT 'REQUESTED',
    "failure_reason" TEXT,
    "initiated_by_admin_id" UUID,
    "processed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refunds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entitlement_adjustments" (
    "id" UUID NOT NULL,
    "invitation_id" UUID NOT NULL,
    "entitlement_id" UUID NOT NULL,
    "theme_id" UUID NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "adjustment_type" "AdjustmentType" NOT NULL,
    "before_required_backing_minor" INTEGER NOT NULL,
    "after_required_backing_minor" INTEGER NOT NULL,
    "before_shortfall_minor" INTEGER NOT NULL,
    "after_shortfall_minor" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "adjusted_by_admin_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "entitlement_adjustments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "webhook_events" (
    "id" UUID NOT NULL,
    "gateway" "PaymentGateway" NOT NULL,
    "event_id" VARCHAR(140) NOT NULL,
    "event_type" VARCHAR(100) NOT NULL,
    "signature_valid" BOOLEAN NOT NULL,
    "payload_hash" VARCHAR(128) NOT NULL,
    "payload_json" JSONB NOT NULL,
    "process_error" TEXT,
    "processed_at" TIMESTAMPTZ(6),
    "received_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webhook_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invitation_entitlements" (
    "id" UUID NOT NULL,
    "invitation_id" UUID NOT NULL,
    "theme_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "order_item_id" UUID,
    "source_type" "EntitlementSource" NOT NULL,
    "status" "EntitlementStatus" NOT NULL DEFAULT 'ACTIVE',
    "required_backing_minor" INTEGER NOT NULL,
    "shortfall_minor" INTEGER NOT NULL DEFAULT 0,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "granted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ(6),
    "revocation_reason" TEXT,

    CONSTRAINT "invitation_entitlements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_assets" (
    "id" UUID NOT NULL,
    "owner_user_id" UUID NOT NULL,
    "storage_key" TEXT NOT NULL,
    "cdn_url" TEXT NOT NULL,
    "original_filename" TEXT,
    "mime_type" VARCHAR(64) NOT NULL,
    "file_size" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "variants_json" JSONB NOT NULL DEFAULT '{}',
    "checksum_sha256" VARCHAR(64) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_attachments" (
    "id" UUID NOT NULL,
    "media_asset_id" UUID NOT NULL,
    "invitation_id" UUID NOT NULL,
    "slot" VARCHAR(40) NOT NULL,
    "caption" TEXT,
    "alt_text" TEXT,
    "order_index" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "media_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "actor_user_id" UUID,
    "actor_email_snapshot" VARCHAR(255),
    "actor_role_key" VARCHAR(64),
    "action" VARCHAR(100) NOT NULL,
    "resource_type" VARCHAR(64) NOT NULL,
    "resource_id" UUID,
    "before_json" JSONB,
    "after_json" JSONB,
    "reason" TEXT,
    "ip_address" VARCHAR(64),
    "user_agent" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_email_idx" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_status_idx" ON "users"("status");

-- CreateIndex
CREATE INDEX "users_deleted_at_idx" ON "users"("deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_sessions_token_hash_key" ON "refresh_sessions"("token_hash");

-- CreateIndex
CREATE INDEX "refresh_sessions_user_id_revoked_at_idx" ON "refresh_sessions"("user_id", "revoked_at");

-- CreateIndex
CREATE INDEX "refresh_sessions_family_id_idx" ON "refresh_sessions"("family_id");

-- CreateIndex
CREATE INDEX "refresh_sessions_expires_at_idx" ON "refresh_sessions"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "auth_verification_tokens_token_hash_key" ON "auth_verification_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "auth_verification_tokens_user_id_purpose_idx" ON "auth_verification_tokens"("user_id", "purpose");

-- CreateIndex
CREATE INDEX "auth_verification_tokens_expires_at_idx" ON "auth_verification_tokens"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "roles_key_key" ON "roles"("key");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_key_key" ON "permissions"("key");

-- CreateIndex
CREATE INDEX "permissions_module_idx" ON "permissions"("module");

-- CreateIndex
CREATE UNIQUE INDEX "content_types_slug_key" ON "content_types"("slug");

-- CreateIndex
CREATE INDEX "content_types_is_active_sort_order_idx" ON "content_types"("is_active", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "content_type_versions_content_type_id_schema_version_key" ON "content_type_versions"("content_type_id", "schema_version");

-- CreateIndex
CREATE INDEX "field_definitions_content_type_id_is_active_order_index_idx" ON "field_definitions"("content_type_id", "is_active", "order_index");

-- CreateIndex
CREATE UNIQUE INDEX "field_definitions_id_content_type_id_key" ON "field_definitions"("id", "content_type_id");

-- CreateIndex
CREATE UNIQUE INDEX "field_definitions_content_type_id_key_key" ON "field_definitions"("content_type_id", "key");

-- CreateIndex
CREATE INDEX "field_definition_history_field_definition_id_schema_version_idx" ON "field_definition_history"("field_definition_id", "schema_version");

-- CreateIndex
CREATE INDEX "field_definition_history_content_type_id_schema_version_idx" ON "field_definition_history"("content_type_id", "schema_version");

-- CreateIndex
CREATE INDEX "field_migration_jobs_content_type_id_status_idx" ON "field_migration_jobs"("content_type_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "section_definition_versions_section_key_schema_version_key" ON "section_definition_versions"("section_key", "schema_version");

-- CreateIndex
CREATE UNIQUE INDEX "taxonomies_slug_key" ON "taxonomies"("slug");

-- CreateIndex
CREATE INDEX "taxonomy_terms_taxonomy_id_parent_id_sort_order_idx" ON "taxonomy_terms"("taxonomy_id", "parent_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "taxonomy_terms_id_taxonomy_id_key" ON "taxonomy_terms"("id", "taxonomy_id");

-- CreateIndex
CREATE UNIQUE INDEX "taxonomy_terms_taxonomy_id_slug_key" ON "taxonomy_terms"("taxonomy_id", "slug");

-- CreateIndex
CREATE INDEX "entity_terms_term_id_idx" ON "entity_terms"("term_id");

-- CreateIndex
CREATE INDEX "entity_terms_theme_id_idx" ON "entity_terms"("theme_id");

-- CreateIndex
CREATE INDEX "entity_terms_invitation_id_idx" ON "entity_terms"("invitation_id");

-- CreateIndex
CREATE UNIQUE INDEX "template_archetypes_component_key_key" ON "template_archetypes"("component_key");

-- CreateIndex
CREATE UNIQUE INDEX "template_archetype_versions_archetype_id_schema_version_key" ON "template_archetype_versions"("archetype_id", "schema_version");

-- CreateIndex
CREATE UNIQUE INDEX "themes_slug_key" ON "themes"("slug");

-- CreateIndex
CREATE INDEX "themes_availability_is_featured_idx" ON "themes"("availability", "is_featured");

-- CreateIndex
CREATE INDEX "themes_primary_content_type_id_availability_idx" ON "themes"("primary_content_type_id", "availability");

-- CreateIndex
CREATE INDEX "themes_archetype_id_archetype_schema_version_idx" ON "themes"("archetype_id", "archetype_schema_version");

-- CreateIndex
CREATE UNIQUE INDEX "theme_revisions_theme_id_version_key" ON "theme_revisions"("theme_id", "version");

-- CreateIndex
CREATE INDEX "template_pricing_currency_is_active_base_price_minor_idx" ON "template_pricing"("currency", "is_active", "base_price_minor");

-- CreateIndex
CREATE INDEX "template_pricing_promo_starts_at_promo_ends_at_idx" ON "template_pricing"("promo_starts_at", "promo_ends_at");

-- CreateIndex
CREATE UNIQUE INDEX "template_pricing_theme_id_currency_key" ON "template_pricing"("theme_id", "currency");

-- CreateIndex
CREATE UNIQUE INDEX "promotion_campaigns_slug_key" ON "promotion_campaigns"("slug");

-- CreateIndex
CREATE INDEX "promotion_campaigns_status_starts_at_ends_at_idx" ON "promotion_campaigns"("status", "starts_at", "ends_at");

-- CreateIndex
CREATE INDEX "promotion_campaigns_priority_idx" ON "promotion_campaigns"("priority");

-- CreateIndex
CREATE UNIQUE INDEX "promotion_campaigns_id_currency_key" ON "promotion_campaigns"("id", "currency");

-- CreateIndex
CREATE INDEX "discount_rules_campaign_id_is_active_priority_idx" ON "discount_rules"("campaign_id", "is_active", "priority");

-- CreateIndex
CREATE UNIQUE INDEX "discount_rules_id_scope_type_key" ON "discount_rules"("id", "scope_type");

-- CreateIndex
CREATE UNIQUE INDEX "discount_rules_id_campaign_id_key" ON "discount_rules"("id", "campaign_id");

-- CreateIndex
CREATE INDEX "discount_rule_targets_rule_id_idx" ON "discount_rule_targets"("rule_id");

-- CreateIndex
CREATE INDEX "discount_rule_targets_theme_id_idx" ON "discount_rule_targets"("theme_id");

-- CreateIndex
CREATE INDEX "discount_rule_targets_content_type_id_idx" ON "discount_rule_targets"("content_type_id");

-- CreateIndex
CREATE INDEX "discount_rule_targets_term_id_idx" ON "discount_rule_targets"("term_id");

-- CreateIndex
CREATE INDEX "campaign_reservations_campaign_id_status_expires_at_idx" ON "campaign_reservations"("campaign_id", "status", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_reservations_order_id_campaign_id_key" ON "campaign_reservations"("order_id", "campaign_id");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_reservations_id_campaign_id_order_id_key" ON "campaign_reservations"("id", "campaign_id", "order_id");

-- CreateIndex
CREATE INDEX "campaign_reservation_items_rule_id_idx" ON "campaign_reservation_items"("rule_id");

-- CreateIndex
CREATE INDEX "campaign_reservation_items_order_item_id_idx" ON "campaign_reservation_items"("order_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "campaign_reservation_items_campaign_reservation_id_rule_id__key" ON "campaign_reservation_items"("campaign_reservation_id", "rule_id", "order_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "coupon_codes_code_key" ON "coupon_codes"("code");

-- CreateIndex
CREATE INDEX "coupon_codes_code_is_active_idx" ON "coupon_codes"("code", "is_active");

-- CreateIndex
CREATE INDEX "coupon_codes_starts_at_ends_at_idx" ON "coupon_codes"("starts_at", "ends_at");

-- CreateIndex
CREATE UNIQUE INDEX "coupon_codes_id_scope_type_key" ON "coupon_codes"("id", "scope_type");

-- CreateIndex
CREATE UNIQUE INDEX "coupon_codes_id_currency_key" ON "coupon_codes"("id", "currency");

-- CreateIndex
CREATE INDEX "coupon_targets_coupon_id_idx" ON "coupon_targets"("coupon_id");

-- CreateIndex
CREATE UNIQUE INDEX "coupon_redemptions_order_id_key" ON "coupon_redemptions"("order_id");

-- CreateIndex
CREATE INDEX "coupon_redemptions_coupon_id_user_id_status_idx" ON "coupon_redemptions"("coupon_id", "user_id", "status");

-- CreateIndex
CREATE INDEX "coupon_redemptions_status_expires_at_idx" ON "coupon_redemptions"("status", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "coupon_redemptions_order_id_user_id_invitation_id_currency_key" ON "coupon_redemptions"("order_id", "user_id", "invitation_id", "currency");

-- CreateIndex
CREATE UNIQUE INDEX "invitations_slug_key" ON "invitations"("slug");

-- CreateIndex
CREATE INDEX "invitations_user_id_status_deleted_at_idx" ON "invitations"("user_id", "status", "deleted_at");

-- CreateIndex
CREATE INDEX "invitations_slug_status_idx" ON "invitations"("slug", "status");

-- CreateIndex
CREATE INDEX "invitations_content_type_id_content_schema_version_idx" ON "invitations"("content_type_id", "content_schema_version");

-- CreateIndex
CREATE UNIQUE INDEX "invitation_collaborators_invitation_id_user_id_key" ON "invitation_collaborators"("invitation_id", "user_id");

-- CreateIndex
CREATE INDEX "invitation_sections_invitation_id_order_index_idx" ON "invitation_sections"("invitation_id", "order_index");

-- CreateIndex
CREATE INDEX "invitation_sections_section_type_config_schema_version_idx" ON "invitation_sections"("section_type", "config_schema_version");

-- CreateIndex
CREATE UNIQUE INDEX "invitation_sections_invitation_id_instance_key_key" ON "invitation_sections"("invitation_id", "instance_key");

-- CreateIndex
CREATE UNIQUE INDEX "invitation_revisions_invitation_id_revision_num_key" ON "invitation_revisions"("invitation_id", "revision_num");

-- CreateIndex
CREATE INDEX "events_invitation_id_order_index_idx" ON "events"("invitation_id", "order_index");

-- CreateIndex
CREATE INDEX "events_event_date_idx" ON "events"("event_date");

-- CreateIndex
CREATE UNIQUE INDEX "events_id_invitation_id_key" ON "events"("id", "invitation_id");

-- CreateIndex
CREATE UNIQUE INDEX "guest_parties_token_hash_key" ON "guest_parties"("token_hash");

-- CreateIndex
CREATE INDEX "guest_parties_invitation_id_household_name_idx" ON "guest_parties"("invitation_id", "household_name");

-- CreateIndex
CREATE UNIQUE INDEX "guest_parties_id_invitation_id_key" ON "guest_parties"("id", "invitation_id");

-- CreateIndex
CREATE INDEX "guest_members_guest_party_id_idx" ON "guest_members"("guest_party_id");

-- CreateIndex
CREATE INDEX "guest_event_access_invitation_id_idx" ON "guest_event_access"("invitation_id");

-- CreateIndex
CREATE UNIQUE INDEX "rsvp_responses_guest_party_id_key" ON "rsvp_responses"("guest_party_id");

-- CreateIndex
CREATE INDEX "rsvp_responses_invitation_id_is_attending_responded_at_idx" ON "rsvp_responses"("invitation_id", "is_attending", "responded_at");

-- CreateIndex
CREATE UNIQUE INDEX "rsvp_responses_id_invitation_id_key" ON "rsvp_responses"("id", "invitation_id");

-- CreateIndex
CREATE UNIQUE INDEX "rsvp_responses_guest_party_id_invitation_id_key" ON "rsvp_responses"("guest_party_id", "invitation_id");

-- CreateIndex
CREATE INDEX "rsvp_event_attendance_invitation_id_idx" ON "rsvp_event_attendance"("invitation_id");

-- CreateIndex
CREATE UNIQUE INDEX "invitation_credit_accounts_invitation_id_key" ON "invitation_credit_accounts"("invitation_id");

-- CreateIndex
CREATE UNIQUE INDEX "invitation_credit_accounts_id_invitation_id_key" ON "invitation_credit_accounts"("id", "invitation_id");

-- CreateIndex
CREATE UNIQUE INDEX "invitation_credit_accounts_invitation_id_currency_key" ON "invitation_credit_accounts"("invitation_id", "currency");

-- CreateIndex
CREATE UNIQUE INDEX "invitation_credit_accounts_id_invitation_id_currency_key" ON "invitation_credit_accounts"("id", "invitation_id", "currency");

-- CreateIndex
CREATE INDEX "purchase_credit_lots_credit_account_id_status_remaining_min_idx" ON "purchase_credit_lots"("credit_account_id", "status", "remaining_minor");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_credit_lots_source_order_item_id_key" ON "purchase_credit_lots"("source_order_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_credit_lots_source_order_item_id_source_order_id_i_key" ON "purchase_credit_lots"("source_order_item_id", "source_order_id", "invitation_id", "currency");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_credit_lots_source_payment_id_key" ON "purchase_credit_lots"("source_payment_id");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_credit_lots_id_credit_account_id_key" ON "purchase_credit_lots"("id", "credit_account_id");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_credit_lots_id_credit_account_id_invitation_id_key" ON "purchase_credit_lots"("id", "credit_account_id", "invitation_id");

-- CreateIndex
CREATE UNIQUE INDEX "credit_lot_lineage_parent_lot_id_key" ON "credit_lot_lineage"("parent_lot_id");

-- CreateIndex
CREATE INDEX "credit_lot_lineage_credit_account_id_idx" ON "credit_lot_lineage"("credit_account_id");

-- CreateIndex
CREATE INDEX "credit_lot_lineage_child_lot_id_idx" ON "credit_lot_lineage"("child_lot_id");

-- CreateIndex
CREATE UNIQUE INDEX "credit_lot_lineage_parent_lot_id_child_lot_id_key" ON "credit_lot_lineage"("parent_lot_id", "child_lot_id");

-- CreateIndex
CREATE UNIQUE INDEX "credit_lot_lineage_parent_lot_id_credit_account_id_invitati_key" ON "credit_lot_lineage"("parent_lot_id", "credit_account_id", "invitation_id");

-- CreateIndex
CREATE UNIQUE INDEX "credit_reservations_order_id_key" ON "credit_reservations"("order_id");

-- CreateIndex
CREATE INDEX "credit_reservations_credit_account_id_status_expires_at_idx" ON "credit_reservations"("credit_account_id", "status", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "credit_reservations_id_credit_account_id_key" ON "credit_reservations"("id", "credit_account_id");

-- CreateIndex
CREATE UNIQUE INDEX "credit_reservations_order_id_invitation_id_currency_key" ON "credit_reservations"("order_id", "invitation_id", "currency");

-- CreateIndex
CREATE INDEX "credit_reservation_items_credit_lot_id_idx" ON "credit_reservation_items"("credit_lot_id");

-- CreateIndex
CREATE UNIQUE INDEX "credit_reservation_items_credit_reservation_id_credit_lot_i_key" ON "credit_reservation_items"("credit_reservation_id", "credit_lot_id");

-- CreateIndex
CREATE INDEX "credit_transactions_credit_account_id_created_at_idx" ON "credit_transactions"("credit_account_id", "created_at");

-- CreateIndex
CREATE INDEX "credit_transactions_credit_lot_id_idx" ON "credit_transactions"("credit_lot_id");

-- CreateIndex
CREATE INDEX "credit_transactions_order_id_idx" ON "credit_transactions"("order_id");

-- CreateIndex
CREATE INDEX "credit_transactions_payment_id_idx" ON "credit_transactions"("payment_id");

-- CreateIndex
CREATE INDEX "credit_transactions_refund_id_idx" ON "credit_transactions"("refund_id");

-- CreateIndex
CREATE INDEX "credit_transactions_adjustment_id_idx" ON "credit_transactions"("adjustment_id");

-- CreateIndex
CREATE UNIQUE INDEX "orders_order_number_key" ON "orders"("order_number");

-- CreateIndex
CREATE UNIQUE INDEX "orders_idempotency_key_key" ON "orders"("idempotency_key");

-- CreateIndex
CREATE INDEX "orders_user_id_created_at_idx" ON "orders"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "orders_invitation_id_status_idx" ON "orders"("invitation_id", "status");

-- CreateIndex
CREATE INDEX "orders_status_quote_expires_at_idx" ON "orders"("status", "quote_expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "orders_id_user_id_currency_key" ON "orders"("id", "user_id", "currency");

-- CreateIndex
CREATE UNIQUE INDEX "orders_id_invitation_id_currency_key" ON "orders"("id", "invitation_id", "currency");

-- CreateIndex
CREATE UNIQUE INDEX "orders_id_user_id_currency_tax_mode_key" ON "orders"("id", "user_id", "currency", "tax_mode");

-- CreateIndex
CREATE UNIQUE INDEX "orders_id_invitation_id_currency_tax_mode_key" ON "orders"("id", "invitation_id", "currency", "tax_mode");

-- CreateIndex
CREATE UNIQUE INDEX "orders_id_user_id_invitation_id_currency_key" ON "orders"("id", "user_id", "invitation_id", "currency");

-- CreateIndex
CREATE INDEX "order_items_order_id_idx" ON "order_items"("order_id");

-- CreateIndex
CREATE INDEX "order_items_theme_id_idx" ON "order_items"("theme_id");

-- CreateIndex
CREATE UNIQUE INDEX "order_items_id_order_id_key" ON "order_items"("id", "order_id");

-- CreateIndex
CREATE UNIQUE INDEX "order_items_id_invitation_id_theme_id_key" ON "order_items"("id", "invitation_id", "theme_id");

-- CreateIndex
CREATE UNIQUE INDEX "order_items_id_order_id_invitation_id_currency_key" ON "order_items"("id", "order_id", "invitation_id", "currency");

-- CreateIndex
CREATE UNIQUE INDEX "payments_gateway_order_id_key" ON "payments"("gateway_order_id");

-- CreateIndex
CREATE UNIQUE INDEX "payments_gateway_payment_id_key" ON "payments"("gateway_payment_id");

-- CreateIndex
CREATE INDEX "payments_order_id_status_idx" ON "payments"("order_id", "status");

-- CreateIndex
CREATE INDEX "payments_user_id_created_at_idx" ON "payments"("user_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "payments_id_order_id_currency_key" ON "payments"("id", "order_id", "currency");

-- CreateIndex
CREATE UNIQUE INDEX "payments_id_order_id_currency_tax_mode_key" ON "payments"("id", "order_id", "currency", "tax_mode");

-- CreateIndex
CREATE UNIQUE INDEX "payments_id_order_id_currency_was_applied_to_order_key" ON "payments"("id", "order_id", "currency", "was_applied_to_order");

-- CreateIndex
CREATE UNIQUE INDEX "refunds_gateway_refund_id_key" ON "refunds"("gateway_refund_id");

-- CreateIndex
CREATE UNIQUE INDEX "refunds_idempotency_key_key" ON "refunds"("idempotency_key");

-- CreateIndex
CREATE INDEX "refunds_payment_id_idx" ON "refunds"("payment_id");

-- CreateIndex
CREATE INDEX "refunds_order_id_status_idx" ON "refunds"("order_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "refunds_id_payment_id_order_id_invitation_id_currency_key" ON "refunds"("id", "payment_id", "order_id", "invitation_id", "currency");

-- CreateIndex
CREATE INDEX "entitlement_adjustments_entitlement_id_idx" ON "entitlement_adjustments"("entitlement_id");

-- CreateIndex
CREATE INDEX "entitlement_adjustments_invitation_id_created_at_idx" ON "entitlement_adjustments"("invitation_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "entitlement_adjustments_id_invitation_id_currency_key" ON "entitlement_adjustments"("id", "invitation_id", "currency");

-- CreateIndex
CREATE INDEX "webhook_events_received_at_idx" ON "webhook_events"("received_at");

-- CreateIndex
CREATE UNIQUE INDEX "webhook_events_gateway_event_id_key" ON "webhook_events"("gateway", "event_id");

-- CreateIndex
CREATE INDEX "invitation_entitlements_invitation_id_theme_id_status_idx" ON "invitation_entitlements"("invitation_id", "theme_id", "status");

-- CreateIndex
CREATE INDEX "invitation_entitlements_user_id_idx" ON "invitation_entitlements"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "invitation_entitlements_id_invitation_id_theme_id_currency_key" ON "invitation_entitlements"("id", "invitation_id", "theme_id", "currency");

-- CreateIndex
CREATE UNIQUE INDEX "media_assets_storage_key_key" ON "media_assets"("storage_key");

-- CreateIndex
CREATE INDEX "media_assets_owner_user_id_deleted_at_idx" ON "media_assets"("owner_user_id", "deleted_at");

-- CreateIndex
CREATE INDEX "media_attachments_invitation_id_slot_order_index_idx" ON "media_attachments"("invitation_id", "slot", "order_index");

-- CreateIndex
CREATE INDEX "audit_logs_resource_type_resource_id_created_at_idx" ON "audit_logs"("resource_type", "resource_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_actor_user_id_created_at_idx" ON "audit_logs"("actor_user_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_action_created_at_idx" ON "audit_logs"("action", "created_at");

-- AddForeignKey
ALTER TABLE "platform_settings" ADD CONSTRAINT "platform_settings_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_sessions" ADD CONSTRAINT "refresh_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_verification_tokens" ADD CONSTRAINT "auth_verification_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_assigned_by_id_fkey" FOREIGN KEY ("assigned_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_type_versions" ADD CONSTRAINT "content_type_versions_content_type_id_fkey" FOREIGN KEY ("content_type_id") REFERENCES "content_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_type_versions" ADD CONSTRAINT "content_type_versions_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "field_definitions" ADD CONSTRAINT "field_definitions_content_type_id_fkey" FOREIGN KEY ("content_type_id") REFERENCES "content_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "field_definition_history" ADD CONSTRAINT "field_definition_history_field_definition_id_content_type__fkey" FOREIGN KEY ("field_definition_id", "content_type_id") REFERENCES "field_definitions"("id", "content_type_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "field_definition_history" ADD CONSTRAINT "field_definition_history_content_type_id_schema_version_fkey" FOREIGN KEY ("content_type_id", "schema_version") REFERENCES "content_type_versions"("content_type_id", "schema_version") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "field_definition_history" ADD CONSTRAINT "field_definition_history_changed_by_id_fkey" FOREIGN KEY ("changed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "field_migration_jobs" ADD CONSTRAINT "field_migration_jobs_content_type_id_fkey" FOREIGN KEY ("content_type_id") REFERENCES "content_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "field_migration_jobs" ADD CONSTRAINT "field_migration_jobs_content_type_id_from_schema_version_fkey" FOREIGN KEY ("content_type_id", "from_schema_version") REFERENCES "content_type_versions"("content_type_id", "schema_version") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "field_migration_jobs" ADD CONSTRAINT "field_migration_jobs_content_type_id_to_schema_version_fkey" FOREIGN KEY ("content_type_id", "to_schema_version") REFERENCES "content_type_versions"("content_type_id", "schema_version") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "field_migration_jobs" ADD CONSTRAINT "field_migration_jobs_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "section_definition_versions" ADD CONSTRAINT "section_definition_versions_section_key_fkey" FOREIGN KEY ("section_key") REFERENCES "section_definitions"("key") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "taxonomy_terms" ADD CONSTRAINT "taxonomy_terms_taxonomy_id_fkey" FOREIGN KEY ("taxonomy_id") REFERENCES "taxonomies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "taxonomy_terms" ADD CONSTRAINT "taxonomy_terms_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "taxonomy_terms"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entity_terms" ADD CONSTRAINT "entity_terms_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "taxonomy_terms"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entity_terms" ADD CONSTRAINT "entity_terms_theme_id_fkey" FOREIGN KEY ("theme_id") REFERENCES "themes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entity_terms" ADD CONSTRAINT "entity_terms_invitation_id_fkey" FOREIGN KEY ("invitation_id") REFERENCES "invitations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "template_archetype_versions" ADD CONSTRAINT "template_archetype_versions_archetype_id_fkey" FOREIGN KEY ("archetype_id") REFERENCES "template_archetypes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "themes" ADD CONSTRAINT "themes_archetype_id_fkey" FOREIGN KEY ("archetype_id") REFERENCES "template_archetypes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "themes" ADD CONSTRAINT "themes_archetype_id_archetype_schema_version_fkey" FOREIGN KEY ("archetype_id", "archetype_schema_version") REFERENCES "template_archetype_versions"("archetype_id", "schema_version") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "themes" ADD CONSTRAINT "themes_primary_content_type_id_fkey" FOREIGN KEY ("primary_content_type_id") REFERENCES "content_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "theme_revisions" ADD CONSTRAINT "theme_revisions_theme_id_fkey" FOREIGN KEY ("theme_id") REFERENCES "themes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "theme_revisions" ADD CONSTRAINT "theme_revisions_edited_by_id_fkey" FOREIGN KEY ("edited_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "template_pricing" ADD CONSTRAINT "template_pricing_theme_id_fkey" FOREIGN KEY ("theme_id") REFERENCES "themes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "template_pricing" ADD CONSTRAINT "template_pricing_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotion_campaigns" ADD CONSTRAINT "promotion_campaigns_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discount_rules" ADD CONSTRAINT "discount_rules_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "promotion_campaigns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discount_rule_targets" ADD CONSTRAINT "discount_rule_targets_rule_id_scope_type_fkey" FOREIGN KEY ("rule_id", "scope_type") REFERENCES "discount_rules"("id", "scope_type") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discount_rule_targets" ADD CONSTRAINT "discount_rule_targets_theme_id_fkey" FOREIGN KEY ("theme_id") REFERENCES "themes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discount_rule_targets" ADD CONSTRAINT "discount_rule_targets_content_type_id_fkey" FOREIGN KEY ("content_type_id") REFERENCES "content_types"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discount_rule_targets" ADD CONSTRAINT "discount_rule_targets_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "taxonomy_terms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_reservations" ADD CONSTRAINT "campaign_reservations_campaign_id_currency_fkey" FOREIGN KEY ("campaign_id", "currency") REFERENCES "promotion_campaigns"("id", "currency") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_reservations" ADD CONSTRAINT "campaign_reservations_order_id_user_id_currency_fkey" FOREIGN KEY ("order_id", "user_id", "currency") REFERENCES "orders"("id", "user_id", "currency") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_reservations" ADD CONSTRAINT "campaign_reservations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_reservation_items" ADD CONSTRAINT "campaign_reservation_items_campaign_reservation_id_campaig_fkey" FOREIGN KEY ("campaign_reservation_id", "campaign_id", "order_id") REFERENCES "campaign_reservations"("id", "campaign_id", "order_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_reservation_items" ADD CONSTRAINT "campaign_reservation_items_rule_id_campaign_id_fkey" FOREIGN KEY ("rule_id", "campaign_id") REFERENCES "discount_rules"("id", "campaign_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_reservation_items" ADD CONSTRAINT "campaign_reservation_items_order_item_id_order_id_fkey" FOREIGN KEY ("order_item_id", "order_id") REFERENCES "order_items"("id", "order_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon_codes" ADD CONSTRAINT "coupon_codes_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "promotion_campaigns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon_codes" ADD CONSTRAINT "coupon_codes_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon_targets" ADD CONSTRAINT "coupon_targets_coupon_id_scope_type_fkey" FOREIGN KEY ("coupon_id", "scope_type") REFERENCES "coupon_codes"("id", "scope_type") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon_targets" ADD CONSTRAINT "coupon_targets_theme_id_fkey" FOREIGN KEY ("theme_id") REFERENCES "themes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon_targets" ADD CONSTRAINT "coupon_targets_content_type_id_fkey" FOREIGN KEY ("content_type_id") REFERENCES "content_types"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon_targets" ADD CONSTRAINT "coupon_targets_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "taxonomy_terms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon_redemptions" ADD CONSTRAINT "coupon_redemptions_coupon_id_currency_fkey" FOREIGN KEY ("coupon_id", "currency") REFERENCES "coupon_codes"("id", "currency") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon_redemptions" ADD CONSTRAINT "coupon_redemptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon_redemptions" ADD CONSTRAINT "coupon_redemptions_order_id_user_id_invitation_id_currency_fkey" FOREIGN KEY ("order_id", "user_id", "invitation_id", "currency") REFERENCES "orders"("id", "user_id", "invitation_id", "currency") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon_redemptions" ADD CONSTRAINT "coupon_redemptions_invitation_id_fkey" FOREIGN KEY ("invitation_id") REFERENCES "invitations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_moderated_by_id_fkey" FOREIGN KEY ("moderated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_content_type_id_fkey" FOREIGN KEY ("content_type_id") REFERENCES "content_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_content_type_id_content_schema_version_fkey" FOREIGN KEY ("content_type_id", "content_schema_version") REFERENCES "content_type_versions"("content_type_id", "schema_version") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_draft_theme_id_fkey" FOREIGN KEY ("draft_theme_id") REFERENCES "themes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_published_theme_id_fkey" FOREIGN KEY ("published_theme_id") REFERENCES "themes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation_collaborators" ADD CONSTRAINT "invitation_collaborators_invitation_id_fkey" FOREIGN KEY ("invitation_id") REFERENCES "invitations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation_collaborators" ADD CONSTRAINT "invitation_collaborators_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation_collaborators" ADD CONSTRAINT "invitation_collaborators_invited_by_id_fkey" FOREIGN KEY ("invited_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation_sections" ADD CONSTRAINT "invitation_sections_invitation_id_fkey" FOREIGN KEY ("invitation_id") REFERENCES "invitations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation_sections" ADD CONSTRAINT "invitation_sections_section_type_fkey" FOREIGN KEY ("section_type") REFERENCES "section_definitions"("key") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation_sections" ADD CONSTRAINT "invitation_sections_section_type_config_schema_version_fkey" FOREIGN KEY ("section_type", "config_schema_version") REFERENCES "section_definition_versions"("section_key", "schema_version") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation_revisions" ADD CONSTRAINT "invitation_revisions_invitation_id_fkey" FOREIGN KEY ("invitation_id") REFERENCES "invitations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation_revisions" ADD CONSTRAINT "invitation_revisions_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_invitation_id_fkey" FOREIGN KEY ("invitation_id") REFERENCES "invitations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guest_parties" ADD CONSTRAINT "guest_parties_invitation_id_fkey" FOREIGN KEY ("invitation_id") REFERENCES "invitations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guest_members" ADD CONSTRAINT "guest_members_guest_party_id_fkey" FOREIGN KEY ("guest_party_id") REFERENCES "guest_parties"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guest_event_access" ADD CONSTRAINT "guest_event_access_guest_party_id_invitation_id_fkey" FOREIGN KEY ("guest_party_id", "invitation_id") REFERENCES "guest_parties"("id", "invitation_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guest_event_access" ADD CONSTRAINT "guest_event_access_event_id_invitation_id_fkey" FOREIGN KEY ("event_id", "invitation_id") REFERENCES "events"("id", "invitation_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rsvp_responses" ADD CONSTRAINT "rsvp_responses_invitation_id_fkey" FOREIGN KEY ("invitation_id") REFERENCES "invitations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rsvp_responses" ADD CONSTRAINT "rsvp_responses_guest_party_id_invitation_id_fkey" FOREIGN KEY ("guest_party_id", "invitation_id") REFERENCES "guest_parties"("id", "invitation_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rsvp_event_attendance" ADD CONSTRAINT "rsvp_event_attendance_rsvp_id_invitation_id_fkey" FOREIGN KEY ("rsvp_id", "invitation_id") REFERENCES "rsvp_responses"("id", "invitation_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rsvp_event_attendance" ADD CONSTRAINT "rsvp_event_attendance_event_id_invitation_id_fkey" FOREIGN KEY ("event_id", "invitation_id") REFERENCES "events"("id", "invitation_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation_credit_accounts" ADD CONSTRAINT "invitation_credit_accounts_invitation_id_fkey" FOREIGN KEY ("invitation_id") REFERENCES "invitations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_credit_lots" ADD CONSTRAINT "purchase_credit_lots_credit_account_id_invitation_id_curre_fkey" FOREIGN KEY ("credit_account_id", "invitation_id", "currency") REFERENCES "invitation_credit_accounts"("id", "invitation_id", "currency") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_credit_lots" ADD CONSTRAINT "purchase_credit_lots_source_order_id_invitation_id_currenc_fkey" FOREIGN KEY ("source_order_id", "invitation_id", "currency") REFERENCES "orders"("id", "invitation_id", "currency") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_credit_lots" ADD CONSTRAINT "purchase_credit_lots_source_order_item_id_source_order_id__fkey" FOREIGN KEY ("source_order_item_id", "source_order_id", "invitation_id", "currency") REFERENCES "order_items"("id", "order_id", "invitation_id", "currency") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_credit_lots" ADD CONSTRAINT "purchase_credit_lots_source_payment_id_source_order_id_cur_fkey" FOREIGN KEY ("source_payment_id", "source_order_id", "currency", "payment_was_applied") REFERENCES "payments"("id", "order_id", "currency", "was_applied_to_order") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_lot_lineage" ADD CONSTRAINT "credit_lot_lineage_credit_account_id_invitation_id_fkey" FOREIGN KEY ("credit_account_id", "invitation_id") REFERENCES "invitation_credit_accounts"("id", "invitation_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_lot_lineage" ADD CONSTRAINT "credit_lot_lineage_parent_lot_id_credit_account_id_invitat_fkey" FOREIGN KEY ("parent_lot_id", "credit_account_id", "invitation_id") REFERENCES "purchase_credit_lots"("id", "credit_account_id", "invitation_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_lot_lineage" ADD CONSTRAINT "credit_lot_lineage_child_lot_id_credit_account_id_invitati_fkey" FOREIGN KEY ("child_lot_id", "credit_account_id", "invitation_id") REFERENCES "purchase_credit_lots"("id", "credit_account_id", "invitation_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_reservations" ADD CONSTRAINT "credit_reservations_credit_account_id_invitation_id_curren_fkey" FOREIGN KEY ("credit_account_id", "invitation_id", "currency") REFERENCES "invitation_credit_accounts"("id", "invitation_id", "currency") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_reservations" ADD CONSTRAINT "credit_reservations_order_id_invitation_id_currency_fkey" FOREIGN KEY ("order_id", "invitation_id", "currency") REFERENCES "orders"("id", "invitation_id", "currency") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_reservation_items" ADD CONSTRAINT "credit_reservation_items_credit_reservation_id_credit_acco_fkey" FOREIGN KEY ("credit_reservation_id", "credit_account_id") REFERENCES "credit_reservations"("id", "credit_account_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_reservation_items" ADD CONSTRAINT "credit_reservation_items_credit_lot_id_credit_account_id_fkey" FOREIGN KEY ("credit_lot_id", "credit_account_id") REFERENCES "purchase_credit_lots"("id", "credit_account_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_transactions" ADD CONSTRAINT "credit_transactions_credit_account_id_invitation_id_curren_fkey" FOREIGN KEY ("credit_account_id", "invitation_id", "currency") REFERENCES "invitation_credit_accounts"("id", "invitation_id", "currency") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_transactions" ADD CONSTRAINT "credit_transactions_credit_lot_id_fkey" FOREIGN KEY ("credit_lot_id") REFERENCES "purchase_credit_lots"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_transactions" ADD CONSTRAINT "credit_transactions_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_transactions" ADD CONSTRAINT "credit_transactions_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_transactions" ADD CONSTRAINT "credit_transactions_refund_id_fkey" FOREIGN KEY ("refund_id") REFERENCES "refunds"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_transactions" ADD CONSTRAINT "credit_transactions_adjustment_id_fkey" FOREIGN KEY ("adjustment_id") REFERENCES "entitlement_adjustments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_invitation_id_fkey" FOREIGN KEY ("invitation_id") REFERENCES "invitations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_invitation_id_currency_fkey" FOREIGN KEY ("invitation_id", "currency") REFERENCES "invitation_credit_accounts"("invitation_id", "currency") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_applied_coupon_id_fkey" FOREIGN KEY ("applied_coupon_id") REFERENCES "coupon_codes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_invitation_id_currency_fkey" FOREIGN KEY ("order_id", "invitation_id", "currency") REFERENCES "orders"("id", "invitation_id", "currency") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_theme_id_fkey" FOREIGN KEY ("theme_id") REFERENCES "themes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_order_id_user_id_currency_tax_mode_fkey" FOREIGN KEY ("order_id", "user_id", "currency", "tax_mode") REFERENCES "orders"("id", "user_id", "currency", "tax_mode") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_payment_id_order_id_currency_tax_mode_fkey" FOREIGN KEY ("payment_id", "order_id", "currency", "tax_mode") REFERENCES "payments"("id", "order_id", "currency", "tax_mode") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_order_id_invitation_id_currency_tax_mode_fkey" FOREIGN KEY ("order_id", "invitation_id", "currency", "tax_mode") REFERENCES "orders"("id", "invitation_id", "currency", "tax_mode") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_initiated_by_admin_id_fkey" FOREIGN KEY ("initiated_by_admin_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entitlement_adjustments" ADD CONSTRAINT "entitlement_adjustments_invitation_id_fkey" FOREIGN KEY ("invitation_id") REFERENCES "invitations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entitlement_adjustments" ADD CONSTRAINT "entitlement_adjustments_entitlement_id_invitation_id_theme_fkey" FOREIGN KEY ("entitlement_id", "invitation_id", "theme_id", "currency") REFERENCES "invitation_entitlements"("id", "invitation_id", "theme_id", "currency") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entitlement_adjustments" ADD CONSTRAINT "entitlement_adjustments_adjusted_by_admin_id_fkey" FOREIGN KEY ("adjusted_by_admin_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation_entitlements" ADD CONSTRAINT "invitation_entitlements_invitation_id_fkey" FOREIGN KEY ("invitation_id") REFERENCES "invitations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation_entitlements" ADD CONSTRAINT "invitation_entitlements_theme_id_fkey" FOREIGN KEY ("theme_id") REFERENCES "themes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation_entitlements" ADD CONSTRAINT "invitation_entitlements_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation_entitlements" ADD CONSTRAINT "invitation_entitlements_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "order_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_attachments" ADD CONSTRAINT "media_attachments_media_asset_id_fkey" FOREIGN KEY ("media_asset_id") REFERENCES "media_assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_attachments" ADD CONSTRAINT "media_attachments_invitation_id_fkey" FOREIGN KEY ("invitation_id") REFERENCES "invitations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- ============================================================================
-- SECTION 4: V6.1 POSTGRESQL CONSTRAINTS, INDEXES & TRIGGERS
-- ============================================================================

-- ============================================================================
-- 1. PARTIAL UNIQUE INDEXES
-- ============================================================================

-- Entitlement Uniqueness: max 1 LIVE (ACTIVE / SUSPENDED_BALANCE_DUE) row per (invitation, theme)
CREATE UNIQUE INDEX uq_live_invitation_entitlement
  ON invitation_entitlements (invitation_id, theme_id)
  WHERE status IN ('ACTIVE', 'SUSPENDED_BALANCE_DUE');

-- Payment Capture Uniqueness: max 1 applied settled payment per Order (split payments forbidden)
CREATE UNIQUE INDEX uq_one_applied_payment_per_order
  ON payments (order_id)
  WHERE status IN ('CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED') AND was_applied_to_order = true;

-- EntityTerm single-target partial uniques
CREATE UNIQUE INDEX uq_entity_terms_theme ON entity_terms (term_id, theme_id) WHERE theme_id IS NOT NULL;
CREATE UNIQUE INDEX uq_entity_terms_inv ON entity_terms (term_id, invitation_id) WHERE invitation_id IS NOT NULL;

-- DiscountRuleTarget & CouponTarget scoped partial uniques
CREATE UNIQUE INDEX uq_drt_theme ON discount_rule_targets (rule_id, theme_id) WHERE theme_id IS NOT NULL;
CREATE UNIQUE INDEX uq_drt_ct ON discount_rule_targets (rule_id, content_type_id) WHERE content_type_id IS NOT NULL;
CREATE UNIQUE INDEX uq_drt_term ON discount_rule_targets (rule_id, term_id) WHERE term_id IS NOT NULL;

CREATE UNIQUE INDEX uq_ct_theme ON coupon_targets (coupon_id, theme_id) WHERE theme_id IS NOT NULL;
CREATE UNIQUE INDEX uq_ct_ct ON coupon_targets (coupon_id, content_type_id) WHERE content_type_id IS NOT NULL;
CREATE UNIQUE INDEX uq_ct_term ON coupon_targets (coupon_id, term_id) WHERE term_id IS NOT NULL;

-- Hot partial lookup indexes for reservation workers & locks
CREATE INDEX idx_active_credit_reservations_acct ON credit_reservations (credit_account_id) WHERE status = 'ACTIVE';
CREATE INDEX idx_active_campaign_reservations_camp ON campaign_reservations (campaign_id) WHERE status = 'RESERVED';

-- ============================================================================
-- 2. OPTIONAL COMPOSITE FOREIGN KEYS (PostgreSQL MATCH SIMPLE)
-- ============================================================================

ALTER TABLE taxonomy_terms
  DROP CONSTRAINT IF EXISTS taxonomy_terms_parent_id_fkey,
  ADD CONSTRAINT fk_taxonomy_term_same_taxonomy_parent
  FOREIGN KEY (parent_id, taxonomy_id)
  REFERENCES taxonomy_terms (id, taxonomy_id)
  ON DELETE RESTRICT;

ALTER TABLE coupon_codes
  DROP CONSTRAINT IF EXISTS coupon_codes_campaign_id_fkey,
  ADD CONSTRAINT fk_coupon_campaign_same_currency
  FOREIGN KEY (campaign_id, currency)
  REFERENCES promotion_campaigns (id, currency)
  ON DELETE RESTRICT;

ALTER TABLE invitation_entitlements
  ADD CONSTRAINT fk_entitlement_order_item_same_inv_theme
  FOREIGN KEY (order_item_id, invitation_id, theme_id)
  REFERENCES order_items (id, invitation_id, theme_id)
  ON DELETE RESTRICT;

-- Complete CreditTransaction same-account / same-invitation / same-order / same-currency FKs
ALTER TABLE credit_transactions
  ADD CONSTRAINT fk_tx_lot_same_account
  FOREIGN KEY (credit_lot_id, credit_account_id)
  REFERENCES purchase_credit_lots (id, credit_account_id)
  ON DELETE RESTRICT;

ALTER TABLE credit_transactions
  ADD CONSTRAINT fk_tx_reservation_same_account
  FOREIGN KEY (credit_reservation_id, credit_account_id)
  REFERENCES credit_reservations (id, credit_account_id)
  ON DELETE RESTRICT;

ALTER TABLE credit_transactions
  ADD CONSTRAINT fk_tx_order_same_inv_currency
  FOREIGN KEY (order_id, invitation_id, currency)
  REFERENCES orders (id, invitation_id, currency)
  ON DELETE RESTRICT;

ALTER TABLE credit_transactions
  ADD CONSTRAINT fk_tx_payment_same_order_currency
  FOREIGN KEY (payment_id, order_id, currency)
  REFERENCES payments (id, order_id, currency)
  ON DELETE RESTRICT;

ALTER TABLE credit_transactions
  ADD CONSTRAINT fk_tx_refund_same_payment_order_inv_currency
  FOREIGN KEY (refund_id, payment_id, order_id, invitation_id, currency)
  REFERENCES refunds (id, payment_id, order_id, invitation_id, currency)
  ON DELETE RESTRICT;

ALTER TABLE credit_transactions
  ADD CONSTRAINT fk_tx_adjustment_same_inv_currency
  FOREIGN KEY (adjustment_id, invitation_id, currency)
  REFERENCES entitlement_adjustments (id, invitation_id, currency)
  ON DELETE RESTRICT;

-- ============================================================================
-- 3. CHECK CONSTRAINTS (TAX, PROMO, PROVENANCE, LEDGER, REFUND & RSVP BOUNDS)
-- ============================================================================

ALTER TABLE taxonomy_terms
  ADD CONSTRAINT chk_taxonomy_term_no_self_parent CHECK (parent_id IS NULL OR parent_id <> id);

ALTER TABLE entity_terms
  ADD CONSTRAINT chk_entity_terms_exactly_one_target
  CHECK (((theme_id IS NOT NULL)::int + (invitation_id IS NOT NULL)::int) = 1);

ALTER TABLE discount_rule_targets
  ADD CONSTRAINT chk_discount_rule_target_matches_scope CHECK (
    (scope_type = 'TEMPLATE' AND theme_id IS NOT NULL AND content_type_id IS NULL AND term_id IS NULL) OR
    (scope_type = 'CONTENT_TYPE' AND theme_id IS NULL AND content_type_id IS NOT NULL AND term_id IS NULL) OR
    (scope_type = 'TAXONOMY_TERM' AND theme_id IS NULL AND content_type_id IS NULL AND term_id IS NOT NULL)
  );

ALTER TABLE coupon_targets
  ADD CONSTRAINT chk_coupon_target_matches_scope CHECK (
    (scope_type = 'TEMPLATE' AND theme_id IS NOT NULL AND content_type_id IS NULL AND term_id IS NULL) OR
    (scope_type = 'CONTENT_TYPE' AND theme_id IS NULL AND content_type_id IS NOT NULL AND term_id IS NULL) OR
    (scope_type = 'TAXONOMY_TERM' AND theme_id IS NULL AND content_type_id IS NULL AND term_id IS NOT NULL)
  );

ALTER TABLE template_pricing
  ADD CONSTRAINT chk_template_pricing_valid CHECK (
    base_price_minor >= 0 AND (
      (promo_discount_type = 'NONE' AND promo_discount_value = 0 AND promo_starts_at IS NULL AND promo_ends_at IS NULL) OR
      (promo_discount_type = 'PERCENTAGE' AND promo_discount_value BETWEEN 1 AND 10000) OR
      (promo_discount_type = 'FIXED_AMOUNT' AND promo_discount_value BETWEEN 1 AND base_price_minor) OR
      (promo_discount_type = 'OVERRIDE_PRICE' AND promo_discount_value >= 0 AND promo_discount_value < base_price_minor)
    ) AND (
      (promo_starts_at IS NULL AND promo_ends_at IS NULL) OR
      (promo_starts_at IS NOT NULL AND promo_ends_at IS NOT NULL AND promo_ends_at > promo_starts_at)
    )
  );

ALTER TABLE promotion_campaigns
  ADD CONSTRAINT chk_campaign_limits CHECK (
    starts_at < ends_at AND
    reserved_redemptions >= 0 AND current_redemptions >= 0 AND
    reserved_budget_minor >= 0 AND budget_used_minor >= 0 AND
    (max_total_redemptions IS NULL OR (max_total_redemptions > 0 AND (current_redemptions + reserved_redemptions) <= max_total_redemptions)) AND
    (budget_cap_minor IS NULL OR (budget_cap_minor >= 0 AND (budget_used_minor + reserved_budget_minor) <= budget_cap_minor))
  );

ALTER TABLE discount_rules
  ADD CONSTRAINT chk_discount_rule_values CHECK (
    (discount_type = 'NONE' AND discount_value = 0) OR
    (discount_type = 'PERCENTAGE' AND discount_value BETWEEN 1 AND 10000) OR
    (discount_type IN ('FIXED_AMOUNT', 'OVERRIDE_PRICE') AND discount_value >= 0)
  ),
  ADD CONSTRAINT chk_discount_rule_thresholds CHECK (
    (max_discount_minor IS NULL OR max_discount_minor >= 0) AND
    (min_order_amount_minor IS NULL OR min_order_amount_minor >= 0)
  );

ALTER TABLE coupon_codes
  ADD CONSTRAINT chk_coupon_limits CHECK (
    starts_at < ends_at AND
    reserved_uses >= 0 AND current_uses >= 0 AND
    (max_uses_per_user IS NULL OR max_uses_per_user >= 1) AND
    (max_total_uses IS NULL OR (max_total_uses > 0 AND (current_uses + reserved_uses) <= max_total_uses)) AND
    ((discount_type = 'PERCENTAGE' AND discount_value BETWEEN 1 AND 10000) OR
     (discount_type IN ('FIXED_AMOUNT', 'OVERRIDE_PRICE') AND discount_value >= 0))
  );

ALTER TABLE campaign_reservations
  ADD CONSTRAINT chk_campaign_reservation_amounts CHECK (
    discount_reserved_minor >= 0 AND
    discount_applied_minor >= 0 AND
    discount_released_minor >= 0 AND
    (status <> 'RESERVED' OR (discount_applied_minor = 0 AND discount_released_minor = 0)) AND
    (status <> 'APPLIED' OR discount_applied_minor = discount_reserved_minor) AND
    (status NOT IN ('RELEASED', 'EXPIRED') OR (discount_applied_minor = 0 AND discount_released_minor = discount_reserved_minor))
  );

ALTER TABLE campaign_reservation_items
  ADD CONSTRAINT chk_campaign_res_item_nonneg CHECK (discount_amount_minor >= 0);

ALTER TABLE invitation_credit_accounts
  ADD CONSTRAINT chk_credit_acct_balance_invariants CHECK (
    total_created_minor >= 0 AND
    total_transferred_minor >= 0 AND
    total_refunded_minor >= 0 AND
    available_credit_minor >= 0 AND
    reserved_credit_minor >= 0 AND
    lateral_swaps_used >= 0 AND
    total_refunded_minor <= total_created_minor AND
    (available_credit_minor + reserved_credit_minor) = (total_created_minor - total_refunded_minor)
  );

ALTER TABLE purchase_credit_lots
  ADD CONSTRAINT chk_credit_lot_conservation CHECK (
    payment_was_applied = true AND
    fresh_cash_net_minor >= 0 AND
    rolled_credit_minor >= 0 AND
    tax_invoice_minor >= 0 AND
    total_lot_value_minor > 0 AND
    remaining_minor >= 0 AND
    reserved_minor >= 0 AND
    transferred_out_minor >= 0 AND
    refunded_out_minor >= 0 AND
    cash_refunded_lifetime_minor >= 0 AND
    total_lot_value_minor = (fresh_cash_net_minor + rolled_credit_minor) AND
    total_lot_value_minor = (remaining_minor + reserved_minor + transferred_out_minor + refunded_out_minor) AND
    cash_refunded_lifetime_minor <= fresh_cash_net_minor AND
    (
      (status = 'ACTIVE' AND transferred_out_minor = 0 AND (remaining_minor + reserved_minor) > 0) OR
      (status = 'CONSOLIDATED' AND remaining_minor = 0 AND reserved_minor = 0 AND transferred_out_minor > 0) OR
      (status = 'EXHAUSTED_REFUNDED' AND remaining_minor = 0 AND reserved_minor = 0 AND transferred_out_minor = 0 AND refunded_out_minor = total_lot_value_minor)
    )
  );

ALTER TABLE credit_lot_lineage
  ADD CONSTRAINT chk_credit_lot_lineage_acyclic_pair CHECK (
    parent_lot_id <> child_lot_id AND transferred_minor > 0
  );

ALTER TABLE credit_reservations
  ADD CONSTRAINT chk_credit_res_positive CHECK (reserved_minor > 0);

ALTER TABLE credit_reservation_items
  ADD CONSTRAINT chk_credit_res_item_positive CHECK (reserved_minor > 0);

-- Mandatory Provenance FKs & Signed Deltas per CreditTxType
ALTER TABLE credit_transactions
  ADD CONSTRAINT chk_credit_tx_provenance_and_sign CHECK (
    available_after_minor >= 0 AND reserved_after_minor >= 0 AND (
      (tx_type = 'PAYMENT_CREDIT_ADDED' AND amount_minor_delta > 0 AND reserved_delta_minor = 0 AND
       credit_lot_id IS NOT NULL AND order_id IS NOT NULL AND payment_id IS NOT NULL AND
       refund_id IS NULL AND adjustment_id IS NULL) OR
      (tx_type = 'UPGRADE_CREDIT_RESERVED' AND amount_minor_delta < 0 AND reserved_delta_minor = -amount_minor_delta AND
       credit_lot_id IS NOT NULL AND credit_reservation_id IS NOT NULL AND order_id IS NOT NULL AND
       payment_id IS NULL AND refund_id IS NULL AND adjustment_id IS NULL) OR
      (tx_type = 'UPGRADE_CREDIT_RELEASED' AND amount_minor_delta > 0 AND reserved_delta_minor = -amount_minor_delta AND
       credit_lot_id IS NOT NULL AND credit_reservation_id IS NOT NULL AND order_id IS NOT NULL AND
       payment_id IS NULL AND refund_id IS NULL AND adjustment_id IS NULL) OR
      (tx_type = 'UPGRADE_CREDIT_CONSUMED' AND amount_minor_delta = 0 AND reserved_delta_minor < 0 AND
       credit_lot_id IS NOT NULL AND credit_reservation_id IS NOT NULL AND order_id IS NOT NULL AND
       payment_id IS NOT NULL AND refund_id IS NULL AND adjustment_id IS NULL) OR
      (tx_type = 'CONSOLIDATED_ROLLOVER_IN' AND amount_minor_delta > 0 AND reserved_delta_minor = 0 AND
       credit_lot_id IS NOT NULL AND order_id IS NOT NULL AND payment_id IS NOT NULL AND
       refund_id IS NULL AND adjustment_id IS NULL) OR
      (tx_type = 'LATERAL_SWAP_RECORDED' AND amount_minor_delta = 0 AND reserved_delta_minor = 0 AND
       credit_lot_id IS NULL AND credit_reservation_id IS NULL AND payment_id IS NULL AND
       refund_id IS NULL AND adjustment_id IS NULL) OR
      (tx_type = 'REFUND_DEBIT' AND amount_minor_delta < 0 AND reserved_delta_minor = 0 AND
       credit_lot_id IS NOT NULL AND order_id IS NOT NULL AND payment_id IS NOT NULL AND
       refund_id IS NOT NULL AND adjustment_id IS NULL) OR
      (tx_type = 'FEE_NON_CREDITABLE' AND amount_minor_delta = 0 AND reserved_delta_minor = 0 AND
       credit_lot_id IS NULL AND credit_reservation_id IS NULL AND order_id IS NOT NULL AND
       payment_id IS NOT NULL AND refund_id IS NULL AND adjustment_id IS NULL) OR
      (tx_type = 'ADMIN_ADJUSTMENT' AND amount_minor_delta = 0 AND reserved_delta_minor = 0 AND
       credit_lot_id IS NULL AND credit_reservation_id IS NULL AND payment_id IS NULL AND
       refund_id IS NULL AND adjustment_id IS NOT NULL)
    )
  );

ALTER TABLE orders
  ADD CONSTRAINT chk_order_amounts_valid CHECK (
    subtotal_minor >= 0 AND template_promo_discount_minor >= 0 AND
    campaign_discount_minor >= 0 AND coupon_discount_minor >= 0 AND
    credit_applied_minor >= 0 AND switch_fee_minor >= 0 AND
    taxable_amount_minor >= 0 AND tax_rate_bps >= 0 AND
    tax_invoice_minor >= 0 AND tax_added_minor >= 0 AND
    total_payable_minor >= 0 AND refunded_total_minor >= 0 AND
    refunded_total_minor <= total_payable_minor AND
    (subtotal_minor - template_promo_discount_minor - campaign_discount_minor - coupon_discount_minor) >= 0 AND
    (tax_mode <> 'TAX_INCLUSIVE' OR (tax_added_minor = 0 AND (taxable_amount_minor + tax_invoice_minor) = total_payable_minor)) AND
    (tax_mode <> 'TAX_EXCLUSIVE' OR (tax_added_minor = tax_invoice_minor AND (taxable_amount_minor + tax_added_minor) = total_payable_minor)) AND
    (
      (order_type = 'INITIAL_PURCHASE' AND credit_applied_minor = 0 AND switch_fee_minor = 0 AND
       total_payable_minor = (subtotal_minor - template_promo_discount_minor - campaign_discount_minor - coupon_discount_minor) + tax_added_minor) OR
      (order_type = 'TEMPLATE_UPGRADE' AND switch_fee_minor = 0 AND credit_applied_minor > 0 AND
       (subtotal_minor - template_promo_discount_minor - campaign_discount_minor - coupon_discount_minor) > credit_applied_minor AND
       total_payable_minor = ((subtotal_minor - template_promo_discount_minor - campaign_discount_minor - coupon_discount_minor) - credit_applied_minor) + tax_added_minor) OR
      (order_type = 'LATERAL_SWITCH_FEE' AND switch_fee_minor > 0 AND credit_applied_minor = 0 AND
       template_promo_discount_minor = 0 AND campaign_discount_minor = 0 AND coupon_discount_minor = 0 AND
       subtotal_minor = switch_fee_minor AND total_payable_minor = switch_fee_minor + tax_added_minor) OR
      (order_type = 'BALANCE_SETTLEMENT' AND subtotal_minor > 0 AND credit_applied_minor = 0 AND switch_fee_minor = 0 AND
       template_promo_discount_minor = 0 AND campaign_discount_minor = 0 AND coupon_discount_minor = 0 AND
       total_payable_minor = subtotal_minor + tax_added_minor)
    )
  );

ALTER TABLE order_items
  ADD CONSTRAINT chk_order_item_amounts_valid CHECK (
    base_price_minor >= 0 AND
    after_template_promo_minor BETWEEN 0 AND base_price_minor AND
    after_campaign_promo_minor BETWEEN 0 AND after_template_promo_minor AND
    after_coupon_minor BETWEEN 0 AND after_campaign_promo_minor AND
    credit_applied_minor >= 0 AND switch_fee_minor >= 0 AND
    taxable_line_minor >= 0 AND tax_invoice_line_minor >= 0 AND
    tax_added_line_minor >= 0 AND final_line_minor >= 0 AND
    (taxable_line_minor + tax_invoice_line_minor) = final_line_minor AND
    (
      (switch_fee_minor > 0 AND base_price_minor = switch_fee_minor AND credit_applied_minor = 0 AND
       after_template_promo_minor = base_price_minor AND after_campaign_promo_minor = base_price_minor AND
       after_coupon_minor = base_price_minor AND final_line_minor = switch_fee_minor + tax_added_line_minor) OR
      (switch_fee_minor = 0 AND credit_applied_minor <= after_coupon_minor AND
       final_line_minor = (after_coupon_minor - credit_applied_minor) + tax_added_line_minor)
    )
  );

ALTER TABLE payments
  ADD CONSTRAINT chk_payment_refund_bounds CHECK (
    amount_minor >= 0 AND
    tax_invoice_minor >= 0 AND
    tax_added_minor >= 0 AND
    fee_minor >= 0 AND
    net_creditable_minor >= 0 AND
    refund_pending_minor >= 0 AND
    refunded_total_minor >= 0 AND
    (refunded_total_minor + refund_pending_minor) <= amount_minor AND
    (tax_mode <> 'TAX_INCLUSIVE' OR tax_added_minor = 0) AND
    (tax_mode <> 'TAX_EXCLUSIVE' OR tax_added_minor = tax_invoice_minor) AND
    (status IN ('CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED') OR was_applied_to_order = false) AND
    (
      (was_applied_to_order = true AND (tax_added_minor + fee_minor + net_creditable_minor) = amount_minor) OR
      (was_applied_to_order = false AND tax_invoice_minor = 0 AND tax_added_minor = 0 AND fee_minor = 0 AND net_creditable_minor = 0)
    )
  );

ALTER TABLE refunds
  ADD CONSTRAINT chk_refund_bounds CHECK (
    amount_minor > 0 AND
    net_credit_debit_minor >= 0 AND
    tax_refund_minor >= 0 AND
    tax_credit_note_minor >= 0 AND
    fee_refund_minor >= 0 AND
    unapplied_cash_refund_minor >= 0 AND
    (net_credit_debit_minor + tax_refund_minor + fee_refund_minor + unapplied_cash_refund_minor) = amount_minor AND
    (tax_mode <> 'TAX_INCLUSIVE' OR tax_refund_minor = 0) AND
    (tax_mode <> 'TAX_EXCLUSIVE' OR tax_refund_minor = tax_credit_note_minor) AND
    (
      (refund_scope = 'LATE_CAPTURE_AUTO_REFUND' AND net_credit_debit_minor = 0 AND fee_refund_minor = 0 AND
       tax_refund_minor = 0 AND tax_credit_note_minor = 0 AND unapplied_cash_refund_minor = amount_minor) OR
      (refund_scope <> 'LATE_CAPTURE_AUTO_REFUND' AND unapplied_cash_refund_minor = 0)
    )
  );

ALTER TABLE entitlement_adjustments
  ADD CONSTRAINT chk_entitlement_adj_bounds CHECK (
    before_required_backing_minor >= 0 AND
    after_required_backing_minor >= 0 AND
    before_shortfall_minor >= 0 AND
    after_shortfall_minor >= 0
  );

ALTER TABLE invitation_entitlements
  ADD CONSTRAINT chk_entitlement_shortfall CHECK (
    required_backing_minor >= 0 AND
    shortfall_minor >= 0 AND
    ((status = 'SUSPENDED_BALANCE_DUE' AND shortfall_minor > 0) OR
     (status <> 'SUSPENDED_BALANCE_DUE' AND shortfall_minor = 0)) AND
    (
      (source_type IN ('PAID_ORDER', 'POST_ALLOWANCE_FEE_SWITCH', 'UPGRADE_ORDER') AND order_item_id IS NOT NULL) OR
      (source_type IN ('FREE_CLAIM', 'LATERAL_SWAP', 'ADMIN_COMP') AND order_item_id IS NULL) OR
      (source_type = 'BALANCE_SETTLEMENT')
    )
  );

ALTER TABLE invitations
  ADD CONSTRAINT chk_invitation_publish_fields CHECK (
    (status <> 'PUBLISHED') OR
    (published_theme_id IS NOT NULL AND published_snapshot_json IS NOT NULL AND published_revision IS NOT NULL AND published_at IS NOT NULL)
  ),
  ADD CONSTRAINT chk_invitation_passcode_mode CHECK (
    (visibility_mode <> 'PASSCODE_PROTECTED') OR (passcode_hash IS NOT NULL)
  ),
  ADD CONSTRAINT chk_invitation_max_total_guests CHECK (
    max_total_guests IS NULL OR max_total_guests >= 1
  );

ALTER TABLE guest_parties
  ADD CONSTRAINT chk_guest_party_max_guests CHECK (max_guests >= 1);

ALTER TABLE rsvp_responses
  ADD CONSTRAINT chk_rsvp_attending_count CHECK (
    (is_attending = false AND total_attending_count = 0) OR
    (is_attending = true AND total_attending_count >= 1)
  );

ALTER TABLE rsvp_event_attendance
  ADD CONSTRAINT chk_rsvp_event_attending_count CHECK (
    (is_attending = false AND attending_count = 0) OR
    (is_attending = true AND attending_count >= 1)
  );

ALTER TABLE field_migration_jobs
  ADD CONSTRAINT chk_migration_version_order CHECK (
    to_schema_version > from_schema_version AND
    status IN ('PENDING', 'RUNNING', 'COMPLETED', 'FAILED', 'PARTIAL_FAILED')
  );

-- ============================================================================
-- 4. CUSTOM PERFORMANCE INDEXES
-- ============================================================================

CREATE INDEX idx_invitations_custom_fields_gin ON invitations USING GIN (custom_fields_json);
CREATE INDEX idx_themes_features_gin ON themes USING GIN (features);

-- ============================================================================
-- 5. DATABASE TRIGGERS & CONCURRENCY-SAFE DEFERRED RECONCILIATION GUARDS
-- ============================================================================

-- 5A. Append-Only Immutability Triggers (CMS/Archetype/Section versions, Revisions, Ledger, Lineage, Adjustments, AuditLog)
CREATE OR REPLACE FUNCTION fn_prevent_mutation()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Table % is strictly append-only/immutable (% forbidden)', TG_TABLE_NAME, TG_OP;
END;
$$;

CREATE TRIGGER trg_immutable_content_type_versions
  BEFORE UPDATE OR DELETE ON content_type_versions FOR EACH ROW EXECUTE FUNCTION fn_prevent_mutation();
CREATE TRIGGER trg_immutable_field_definition_history
  BEFORE UPDATE OR DELETE ON field_definition_history FOR EACH ROW EXECUTE FUNCTION fn_prevent_mutation();
CREATE TRIGGER trg_immutable_section_def_versions
  BEFORE UPDATE OR DELETE ON section_definition_versions FOR EACH ROW EXECUTE FUNCTION fn_prevent_mutation();
CREATE TRIGGER trg_immutable_archetype_versions
  BEFORE UPDATE OR DELETE ON template_archetype_versions FOR EACH ROW EXECUTE FUNCTION fn_prevent_mutation();
CREATE TRIGGER trg_immutable_theme_revisions
  BEFORE UPDATE OR DELETE ON theme_revisions FOR EACH ROW EXECUTE FUNCTION fn_prevent_mutation();
CREATE TRIGGER trg_immutable_invitation_revisions
  BEFORE UPDATE OR DELETE ON invitation_revisions FOR EACH ROW EXECUTE FUNCTION fn_prevent_mutation();
CREATE TRIGGER trg_immutable_credit_transactions
  BEFORE UPDATE OR DELETE ON credit_transactions FOR EACH ROW EXECUTE FUNCTION fn_prevent_mutation();
CREATE TRIGGER trg_immutable_credit_lot_lineage
  BEFORE UPDATE OR DELETE ON credit_lot_lineage FOR EACH ROW EXECUTE FUNCTION fn_prevent_mutation();
CREATE TRIGGER trg_immutable_entitlement_adjustments
  BEFORE UPDATE OR DELETE ON entitlement_adjustments FOR EACH ROW EXECUTE FUNCTION fn_prevent_mutation();
CREATE TRIGGER trg_immutable_audit_logs
  BEFORE UPDATE OR DELETE ON audit_logs FOR EACH ROW EXECUTE FUNCTION fn_prevent_mutation();

-- 5B. Hard-Delete Protection Trigger
CREATE OR REPLACE FUNCTION fn_prevent_hard_delete()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Hard DELETE on % is forbidden; archive or deactivate instead', TG_TABLE_NAME;
END;
$$;

CREATE TRIGGER trg_no_delete_content_types BEFORE DELETE ON content_types FOR EACH ROW EXECUTE FUNCTION fn_prevent_hard_delete();
CREATE TRIGGER trg_no_delete_field_definitions BEFORE DELETE ON field_definitions FOR EACH ROW EXECUTE FUNCTION fn_prevent_hard_delete();
CREATE TRIGGER trg_no_delete_field_migration_jobs BEFORE DELETE ON field_migration_jobs FOR EACH ROW EXECUTE FUNCTION fn_prevent_hard_delete();
CREATE TRIGGER trg_no_delete_section_defs BEFORE DELETE ON section_definitions FOR EACH ROW EXECUTE FUNCTION fn_prevent_hard_delete();
CREATE TRIGGER trg_no_delete_archetypes BEFORE DELETE ON template_archetypes FOR EACH ROW EXECUTE FUNCTION fn_prevent_hard_delete();
CREATE TRIGGER trg_no_delete_themes BEFORE DELETE ON themes FOR EACH ROW EXECUTE FUNCTION fn_prevent_hard_delete();
CREATE TRIGGER trg_no_delete_invitations BEFORE DELETE ON invitations FOR EACH ROW EXECUTE FUNCTION fn_prevent_hard_delete();
CREATE TRIGGER trg_no_delete_orders BEFORE DELETE ON orders FOR EACH ROW EXECUTE FUNCTION fn_prevent_hard_delete();
CREATE TRIGGER trg_no_delete_order_items BEFORE DELETE ON order_items FOR EACH ROW EXECUTE FUNCTION fn_prevent_hard_delete();
CREATE TRIGGER trg_no_delete_payments BEFORE DELETE ON payments FOR EACH ROW EXECUTE FUNCTION fn_prevent_hard_delete();
CREATE TRIGGER trg_no_delete_refunds BEFORE DELETE ON refunds FOR EACH ROW EXECUTE FUNCTION fn_prevent_hard_delete();
CREATE TRIGGER trg_no_delete_purchase_credit_lots BEFORE DELETE ON purchase_credit_lots FOR EACH ROW EXECUTE FUNCTION fn_prevent_hard_delete();
CREATE TRIGGER trg_no_delete_entitlements BEFORE DELETE ON invitation_entitlements FOR EACH ROW EXECUTE FUNCTION fn_prevent_hard_delete();

-- 5C. Refund Financial Field Immutability & Terminal Lock Trigger
CREATE OR REPLACE FUNCTION fn_guard_refund_update()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status IN ('SUCCEEDED', 'FAILED') THEN
    RAISE EXCEPTION 'Refund % is in terminal state % and cannot be modified', OLD.id, OLD.status;
  END IF;
  IF (NEW.payment_id IS DISTINCT FROM OLD.payment_id OR
      NEW.order_id IS DISTINCT FROM OLD.order_id OR
      NEW.invitation_id IS DISTINCT FROM OLD.invitation_id OR
      NEW.currency IS DISTINCT FROM OLD.currency OR
      NEW.tax_mode IS DISTINCT FROM OLD.tax_mode OR
      NEW.refund_scope IS DISTINCT FROM OLD.refund_scope OR
      NEW.amount_minor IS DISTINCT FROM OLD.amount_minor OR
      NEW.net_credit_debit_minor IS DISTINCT FROM OLD.net_credit_debit_minor OR
      NEW.tax_refund_minor IS DISTINCT FROM OLD.tax_refund_minor OR
      NEW.tax_credit_note_minor IS DISTINCT FROM OLD.tax_credit_note_minor OR
      NEW.fee_refund_minor IS DISTINCT FROM OLD.fee_refund_minor OR
      NEW.unapplied_cash_refund_minor IS DISTINCT FROM OLD.unapplied_cash_refund_minor OR
      NEW.created_at IS DISTINCT FROM OLD.created_at) THEN
    RAISE EXCEPTION 'Financial attributes of Refund % are immutable after creation', OLD.id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_refund_update
  BEFORE UPDATE ON refunds FOR EACH ROW EXECUTE FUNCTION fn_guard_refund_update();

-- 5D. FieldMigrationJob & FieldDefinition Guards
CREATE OR REPLACE FUNCTION fn_guard_migration_job_update()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status IN ('COMPLETED', 'FAILED', 'PARTIAL_FAILED') THEN
    RAISE EXCEPTION 'FieldMigrationJob % is already terminal (%)', OLD.id, OLD.status;
  END IF;
  IF (NEW.content_type_id IS DISTINCT FROM OLD.content_type_id OR
      NEW.from_schema_version IS DISTINCT FROM OLD.from_schema_version OR
      NEW.to_schema_version IS DISTINCT FROM OLD.to_schema_version OR
      NEW.rules_json IS DISTINCT FROM OLD.rules_json) THEN
    RAISE EXCEPTION 'FieldMigrationJob % immutable definition cannot change', OLD.id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_migration_job_update
  BEFORE UPDATE ON field_migration_jobs FOR EACH ROW EXECUTE FUNCTION fn_guard_migration_job_update();

CREATE OR REPLACE FUNCTION fn_guard_field_definition_type()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.field_type IS DISTINCT FROM OLD.field_type THEN
    IF NOT (
      (OLD.field_type = 'SHORT_TEXT' AND NEW.field_type IN ('LONG_TEXT', 'RICH_TEXT')) OR
      (OLD.field_type = 'LONG_TEXT' AND NEW.field_type = 'RICH_TEXT') OR
      (OLD.field_type = 'NUMBER' AND NEW.field_type IN ('SHORT_TEXT', 'LONG_TEXT')) OR
      (OLD.field_type = 'DATE' AND NEW.field_type = 'DATETIME') OR
      (OLD.field_type = 'SELECT' AND NEW.field_type = 'MULTI_SELECT')
    ) THEN
      RAISE EXCEPTION 'Unsafe in-place field_type transition from % to % on field %', OLD.field_type, NEW.field_type, OLD.key;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_field_definition_type
  BEFORE UPDATE ON field_definitions FOR EACH ROW EXECUTE FUNCTION fn_guard_field_definition_type();

-- 5E. Concurrency-Safe Taxonomy Hierarchy & Cycle Guard (Parent Taxonomy FOR UPDATE Lock)
CREATE OR REPLACE FUNCTION fn_guard_taxonomy_hierarchy()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_hierarchical BOOLEAN;
  v_has_cycle BOOLEAN;
BEGIN
  IF NEW.parent_id IS NOT NULL THEN
    SELECT is_hierarchical INTO v_hierarchical FROM taxonomies WHERE id = NEW.taxonomy_id FOR UPDATE;
    IF NOT v_hierarchical THEN
      RAISE EXCEPTION 'Taxonomy % is flat (is_hierarchical=false) and forbids child terms', NEW.taxonomy_id;
    END IF;
    WITH RECURSIVE anc AS (
      SELECT id, parent_id FROM taxonomy_terms WHERE id = NEW.parent_id
      UNION ALL
      SELECT t.id, t.parent_id FROM taxonomy_terms t INNER JOIN anc ON t.id = anc.parent_id
    )
    SELECT EXISTS(SELECT 1 FROM anc WHERE id = NEW.id) INTO v_has_cycle;
    IF v_has_cycle THEN
      RAISE EXCEPTION 'Cycle detected in taxonomy_terms hierarchy for term %', NEW.id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_taxonomy_hierarchy
  BEFORE INSERT OR UPDATE OF parent_id ON taxonomy_terms FOR EACH ROW EXECUTE FUNCTION fn_guard_taxonomy_hierarchy();

-- 5F. Deferred Account <-> Lot <-> CreditTransaction Reconciliation Constraint Trigger
CREATE OR REPLACE FUNCTION fn_assert_credit_account_reconciled(p_acct_id UUID)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
  v_acct RECORD;
  v_sums RECORD;
  v_tx RECORD;
BEGIN
  IF p_acct_id IS NULL THEN RETURN; END IF;
  SELECT * INTO v_acct FROM invitation_credit_accounts WHERE id = p_acct_id;
  IF NOT FOUND THEN RETURN; END IF;

  SELECT
    COALESCE(SUM(fresh_cash_net_minor), 0)::INT AS s_created,
    COALESCE(SUM(transferred_out_minor), 0)::INT AS s_transferred,
    COALESCE(SUM(refunded_out_minor), 0)::INT AS s_refunded,
    COALESCE(SUM(remaining_minor), 0)::INT AS s_remaining,
    COALESCE(SUM(reserved_minor), 0)::INT AS s_reserved
  INTO v_sums
  FROM purchase_credit_lots WHERE credit_account_id = p_acct_id;

  IF (v_acct.total_created_minor <> v_sums.s_created OR
      v_acct.total_transferred_minor <> v_sums.s_transferred OR
      v_acct.total_refunded_minor <> v_sums.s_refunded OR
      v_acct.available_credit_minor <> v_sums.s_remaining OR
      v_acct.reserved_credit_minor <> v_sums.s_reserved) THEN
    RAISE EXCEPTION 'Credit account % drift detected: acct(%,%,%,%,%) != lots(%,%,%,%,%)',
      p_acct_id,
      v_acct.total_created_minor, v_acct.total_transferred_minor, v_acct.total_refunded_minor, v_acct.available_credit_minor, v_acct.reserved_credit_minor,
      v_sums.s_created, v_sums.s_transferred, v_sums.s_refunded, v_sums.s_remaining, v_sums.s_reserved;
  END IF;

  IF EXISTS (SELECT 1 FROM credit_transactions WHERE credit_account_id = p_acct_id) THEN
    SELECT
      COALESCE(SUM(amount_minor_delta), 0)::INT AS tx_avail,
      COALESCE(SUM(reserved_delta_minor), 0)::INT AS tx_res
    INTO v_tx
    FROM credit_transactions WHERE credit_account_id = p_acct_id;
    IF v_tx.tx_avail <> v_acct.available_credit_minor OR v_tx.tx_res <> v_acct.reserved_credit_minor THEN
      RAISE EXCEPTION 'CreditTransactions sum (avail=%, res=%) != Account (avail=%, res=%)',
        v_tx.tx_avail, v_tx.tx_res, v_acct.available_credit_minor, v_acct.reserved_credit_minor;
    END IF;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION fn_trg_reconcile_credit_lots()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  PERFORM fn_assert_credit_account_reconciled(NEW.credit_account_id);
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION fn_trg_reconcile_credit_acct()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  PERFORM fn_assert_credit_account_reconciled(NEW.id);
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION fn_trg_reconcile_credit_tx()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  PERFORM fn_assert_credit_account_reconciled(NEW.credit_account_id);
  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER trg_reconcile_credit_account_lots
  AFTER INSERT OR UPDATE ON purchase_credit_lots DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION fn_trg_reconcile_credit_lots();

CREATE CONSTRAINT TRIGGER trg_reconcile_credit_account_acct
  AFTER INSERT OR UPDATE ON invitation_credit_accounts DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION fn_trg_reconcile_credit_acct();

CREATE CONSTRAINT TRIGGER trg_reconcile_credit_account_tx
  AFTER INSERT ON credit_transactions DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION fn_trg_reconcile_credit_tx();

-- 5G. Deferred CampaignReservation <-> CampaignReservationItem Reconciliation Trigger
CREATE OR REPLACE FUNCTION fn_assert_campaign_res_reconciled(p_res_id UUID)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
  v_res RECORD;
  v_sum INT;
BEGIN
  IF p_res_id IS NULL THEN RETURN; END IF;
  SELECT * INTO v_res FROM campaign_reservations WHERE id = p_res_id;
  IF NOT FOUND THEN RETURN; END IF;

  SELECT COALESCE(SUM(discount_amount_minor), 0)::INT INTO v_sum
  FROM campaign_reservation_items WHERE campaign_reservation_id = p_res_id;

  IF v_sum <> v_res.discount_reserved_minor THEN
    RAISE EXCEPTION 'CampaignReservation % item sum (%) != discount_reserved_minor (%)',
      p_res_id, v_sum, v_res.discount_reserved_minor;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION fn_trg_camp_res_on_res()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  PERFORM fn_assert_campaign_res_reconciled(NEW.id);
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION fn_trg_camp_res_on_item()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  PERFORM fn_assert_campaign_res_reconciled(COALESCE(NEW.campaign_reservation_id, OLD.campaign_reservation_id));
  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER trg_reconcile_campaign_res_on_res
  AFTER INSERT OR UPDATE ON campaign_reservations DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION fn_trg_camp_res_on_res();

CREATE CONSTRAINT TRIGGER trg_reconcile_campaign_res_on_item
  AFTER INSERT OR UPDATE OR DELETE ON campaign_reservation_items DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION fn_trg_camp_res_on_item();

-- 5H. Published Invitation Entitlement Guard Trigger
CREATE OR REPLACE FUNCTION fn_guard_published_entitlement()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_entitled BOOLEAN;
BEGIN
  IF NEW.status = 'PUBLISHED' THEN
    SELECT EXISTS(
      SELECT 1 FROM invitation_entitlements
      WHERE invitation_id = NEW.id AND theme_id = NEW.published_theme_id AND status = 'ACTIVE'
    ) INTO v_entitled;
    IF NOT v_entitled THEN
      RAISE EXCEPTION 'Invitation % cannot be PUBLISHED on theme % without ACTIVE entitlement', NEW.id, NEW.published_theme_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_published_entitlement
  BEFORE INSERT OR UPDATE OF status, published_theme_id ON invitations
  FOR EACH ROW EXECUTE FUNCTION fn_guard_published_entitlement();

-- 5I. Concurrency-Safe InvitationSection Repeatability Guard (Parent Invitation FOR UPDATE Lock)
CREATE OR REPLACE FUNCTION fn_guard_section_repeatability()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_def RECORD;
  v_cnt INT;
BEGIN
  PERFORM 1 FROM invitations WHERE id = NEW.invitation_id FOR UPDATE;
  SELECT is_repeatable, max_instances_per_invite INTO v_def
  FROM section_definitions WHERE key = NEW.section_type;

  IF NOT v_def.is_repeatable OR v_def.max_instances_per_invite IS NOT NULL THEN
    SELECT COUNT(*) INTO v_cnt FROM invitation_sections
    WHERE invitation_id = NEW.invitation_id AND section_type = NEW.section_type AND id <> NEW.id;
    IF (NOT v_def.is_repeatable AND v_cnt >= 1) OR
       (v_def.max_instances_per_invite IS NOT NULL AND v_cnt >= v_def.max_instances_per_invite) THEN
      RAISE EXCEPTION 'Section type % exceeded max instances for invitation %', NEW.section_type, NEW.invitation_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_section_repeatability
  BEFORE INSERT OR UPDATE ON invitation_sections FOR EACH ROW EXECUTE FUNCTION fn_guard_section_repeatability();

-- 5J. Concurrency-Safe RSVP & Guest Capacity Limits (Global Lock Order: Invitation -> GuestParty -> RsvpResponse)
CREATE OR REPLACE FUNCTION fn_guard_rsvp_party_public_limit()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_pub_cap INT;
BEGIN
  IF NEW.source = 'PUBLIC_RSVP' THEN
    SELECT COALESCE(
      (SELECT (value_json::text)::INT FROM platform_settings WHERE key = 'rsvp.public_max_guests_per_party'),
      10
    ) INTO v_pub_cap;
    IF NEW.max_guests > v_pub_cap THEN
      RAISE EXCEPTION 'PUBLIC_RSVP GuestParty max_guests (%) exceeds platform setting limit (%)', NEW.max_guests, v_pub_cap;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_rsvp_party_public_limit
  BEFORE INSERT OR UPDATE OF max_guests, source ON guest_parties FOR EACH ROW EXECUTE FUNCTION fn_guard_rsvp_party_public_limit();

CREATE OR REPLACE FUNCTION fn_guard_invitation_max_guests_shrink()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_confirmed INT;
BEGIN
  IF NEW.max_total_guests IS NOT NULL THEN
    SELECT COALESCE(SUM(total_attending_count), 0)::INT INTO v_confirmed
    FROM rsvp_responses WHERE invitation_id = NEW.id;
    IF NEW.max_total_guests < v_confirmed THEN
      RAISE EXCEPTION 'Cannot reduce Invitation % max_total_guests (%) below confirmed RSVPs (%)',
        NEW.id, NEW.max_total_guests, v_confirmed;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_invitation_max_guests_shrink
  BEFORE UPDATE OF max_total_guests ON invitations FOR EACH ROW EXECUTE FUNCTION fn_guard_invitation_max_guests_shrink();

CREATE OR REPLACE FUNCTION fn_guard_guest_member_limit()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_inv_id UUID;
  v_party RECORD;
  v_cnt INT;
BEGIN
  SELECT invitation_id INTO v_inv_id FROM guest_parties WHERE id = NEW.guest_party_id;
  PERFORM 1 FROM invitations WHERE id = v_inv_id FOR UPDATE;
  SELECT max_guests, source INTO v_party FROM guest_parties WHERE id = NEW.guest_party_id FOR UPDATE;
  IF v_party.source IN ('HOST_MANUAL', 'HOST_IMPORT') THEN
    SELECT COUNT(*) INTO v_cnt FROM guest_members WHERE guest_party_id = NEW.guest_party_id AND id <> NEW.id;
    IF (v_cnt + 1) > v_party.max_guests THEN
      RAISE EXCEPTION 'GuestMembers count (%) exceeds GuestParty.max_guests (%)', v_cnt + 1, v_party.max_guests;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_guest_member_limit
  BEFORE INSERT OR UPDATE ON guest_members FOR EACH ROW EXECUTE FUNCTION fn_guard_guest_member_limit();

CREATE OR REPLACE FUNCTION fn_guard_rsvp_limits()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_inv RECORD;
  v_party RECORD;
  v_total INT;
BEGIN
  -- Strict global lock order: Invitation -> GuestParty
  SELECT id, max_total_guests INTO v_inv FROM invitations WHERE id = NEW.invitation_id FOR UPDATE;
  SELECT id, invitation_id, max_guests INTO v_party FROM guest_parties WHERE id = NEW.guest_party_id FOR UPDATE;

  IF NEW.total_attending_count > v_party.max_guests THEN
    RAISE EXCEPTION 'RSVP total_attending_count (%) exceeds GuestParty.max_guests (%)', NEW.total_attending_count, v_party.max_guests;
  END IF;

  IF v_inv.max_total_guests IS NOT NULL THEN
    SELECT COALESCE(SUM(total_attending_count), 0)::INT INTO v_total
    FROM rsvp_responses WHERE invitation_id = NEW.invitation_id AND id <> NEW.id;
    IF (v_total + NEW.total_attending_count) > v_inv.max_total_guests THEN
      RAISE EXCEPTION 'Invitation % total attending (%) exceeds max_total_guests (%)',
        NEW.invitation_id, v_total + NEW.total_attending_count, v_inv.max_total_guests;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_rsvp_limits
  BEFORE INSERT OR UPDATE ON rsvp_responses FOR EACH ROW EXECUTE FUNCTION fn_guard_rsvp_limits();

CREATE OR REPLACE FUNCTION fn_guard_guest_party_max_shrink()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_rsvp_cnt INT;
  v_mem_cnt INT;
BEGIN
  SELECT COALESCE(total_attending_count, 0) INTO v_rsvp_cnt FROM rsvp_responses WHERE guest_party_id = NEW.id;
  IF NEW.max_guests < v_rsvp_cnt THEN
    RAISE EXCEPTION 'Cannot lower GuestParty.max_guests (%) below existing RSVP count (%)', NEW.max_guests, v_rsvp_cnt;
  END IF;
  IF NEW.source IN ('HOST_MANUAL', 'HOST_IMPORT') THEN
    SELECT COUNT(*) INTO v_mem_cnt FROM guest_members WHERE guest_party_id = NEW.id;
    IF NEW.max_guests < v_mem_cnt THEN
      RAISE EXCEPTION 'Cannot lower GuestParty.max_guests (%) below existing GuestMembers (%)', NEW.max_guests, v_mem_cnt;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_guest_party_max_shrink
  BEFORE UPDATE OF max_guests, source ON guest_parties FOR EACH ROW EXECUTE FUNCTION fn_guard_guest_party_max_shrink();

CREATE OR REPLACE FUNCTION fn_guard_rsvp_event_access()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_mode TEXT;
  v_party_id UUID;
  v_rsvp_att BOOLEAN;
  v_rsvp_cnt INT;
  v_allowed BOOLEAN;
BEGIN
  -- Lock parent Invitation -> RsvpResponse cleanly to prevent concurrent count shrink races
  SELECT visibility_mode::TEXT INTO v_mode FROM invitations WHERE id = NEW.invitation_id FOR UPDATE;
  SELECT guest_party_id, is_attending, total_attending_count
  INTO v_party_id, v_rsvp_att, v_rsvp_cnt
  FROM rsvp_responses WHERE id = NEW.rsvp_id FOR UPDATE;

  IF NEW.attending_count > v_rsvp_cnt THEN
    RAISE EXCEPTION 'Event attending_count (%) exceeds RsvpResponse.total_attending_count (%)',
      NEW.attending_count, v_rsvp_cnt;
  END IF;
  IF NEW.is_attending AND NOT v_rsvp_att THEN
    RAISE EXCEPTION 'Cannot mark RsvpEventAttendance attending when parent RsvpResponse is not attending';
  END IF;
  IF v_mode = 'GUEST_TOKEN_ONLY' THEN
    SELECT EXISTS(
      SELECT 1 FROM guest_event_access WHERE guest_party_id = v_party_id AND event_id = NEW.event_id
    ) INTO v_allowed;
    IF NOT v_allowed THEN
      RAISE EXCEPTION 'Guest party % lacks access to event % in GUEST_TOKEN_ONLY mode', v_party_id, NEW.event_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_rsvp_event_access
  BEFORE INSERT OR UPDATE ON rsvp_event_attendance FOR EACH ROW EXECUTE FUNCTION fn_guard_rsvp_event_access();

-- Deferred check blocking RSVP shrinkage from leaving orphaned over-count event attendance rows
CREATE OR REPLACE FUNCTION fn_assert_rsvp_attendance_consistent()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_bad RECORD;
BEGIN
  SELECT ea.event_id, ea.attending_count, ea.is_attending AS ev_att
  INTO v_bad
  FROM rsvp_event_attendance ea
  WHERE ea.rsvp_id = NEW.id
    AND (ea.attending_count > NEW.total_attending_count OR (ea.is_attending AND NOT NEW.is_attending))
  LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'RsvpResponse % cannot shrink below event % attendance (% / att=%)',
      NEW.id, v_bad.event_id, v_bad.attending_count, v_bad.ev_att;
  END IF;
  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER trg_assert_rsvp_attendance_consistent
  AFTER UPDATE OF total_attending_count, is_attending ON rsvp_responses DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION fn_assert_rsvp_attendance_consistent();

-- 5K. Concurrency-Safe CreditLotLineage DAG Guard (Account FOR UPDATE Lock) & Reconciliation Triggers
CREATE OR REPLACE FUNCTION fn_guard_credit_lot_lineage_dag()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_has_cycle BOOLEAN;
BEGIN
  PERFORM 1 FROM invitation_credit_accounts WHERE id = NEW.credit_account_id FOR UPDATE;
  WITH RECURSIVE walk AS (
    SELECT parent_lot_id FROM credit_lot_lineage WHERE child_lot_id = NEW.parent_lot_id
    UNION ALL
    SELECT cl.parent_lot_id FROM credit_lot_lineage cl INNER JOIN walk w ON cl.child_lot_id = w.parent_lot_id
  )
  SELECT EXISTS(SELECT 1 FROM walk WHERE parent_lot_id = NEW.child_lot_id) INTO v_has_cycle;
  IF v_has_cycle THEN
    RAISE EXCEPTION 'Cycle detected in credit_lot_lineage between % and %', NEW.parent_lot_id, NEW.child_lot_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_credit_lot_lineage_dag
  BEFORE INSERT ON credit_lot_lineage FOR EACH ROW EXECUTE FUNCTION fn_guard_credit_lot_lineage_dag();

CREATE OR REPLACE FUNCTION fn_reconcile_lineage_and_reservations()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_acct_id UUID;
  v_bad_lot RECORD;
  v_bad_res RECORD;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_acct_id := OLD.credit_account_id;
  ELSE
    v_acct_id := NEW.credit_account_id;
  END IF;

  SELECT l.id, l.transferred_out_minor, COALESCE(cl.transferred_minor, 0) AS edge_val
  INTO v_bad_lot
  FROM purchase_credit_lots l
  LEFT JOIN credit_lot_lineage cl ON cl.parent_lot_id = l.id
  WHERE l.credit_account_id = v_acct_id
    AND l.transferred_out_minor <> COALESCE(cl.transferred_minor, 0)
  LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'Lot % transferred_out_minor (%) != lineage edge (%)', v_bad_lot.id, v_bad_lot.transferred_out_minor, v_bad_lot.edge_val;
  END IF;

  SELECT l.id, l.rolled_credit_minor, COALESCE(SUM(cl.transferred_minor), 0)::INT AS in_sum
  INTO v_bad_lot
  FROM purchase_credit_lots l
  LEFT JOIN credit_lot_lineage cl ON cl.child_lot_id = l.id
  WHERE l.credit_account_id = v_acct_id
  GROUP BY l.id, l.rolled_credit_minor
  HAVING l.rolled_credit_minor <> COALESCE(SUM(cl.transferred_minor), 0)::INT
  LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'Lot % rolled_credit_minor (%) != incoming lineage sum (%)', v_bad_lot.id, v_bad_lot.rolled_credit_minor, v_bad_lot.in_sum;
  END IF;

  SELECT cr.id, cr.reserved_minor, COALESCE(SUM(cri.reserved_minor), 0)::INT AS item_sum
  INTO v_bad_res
  FROM credit_reservations cr
  LEFT JOIN credit_reservation_items cri ON cri.credit_reservation_id = cr.id
  WHERE cr.credit_account_id = v_acct_id AND cr.status = 'ACTIVE'
  GROUP BY cr.id, cr.reserved_minor
  HAVING cr.reserved_minor <> COALESCE(SUM(cri.reserved_minor), 0)::INT
  LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'CreditReservation % reserved_minor (%) != items sum (%)', v_bad_res.id, v_bad_res.reserved_minor, v_bad_res.item_sum;
  END IF;

  SELECT l.id, l.reserved_minor, COALESCE(SUM(CASE WHEN cr.id IS NOT NULL THEN cri.reserved_minor ELSE 0 END), 0)::INT AS active_item_sum
  INTO v_bad_lot
  FROM purchase_credit_lots l
  LEFT JOIN credit_reservation_items cri ON cri.credit_lot_id = l.id
  LEFT JOIN credit_reservations cr ON cr.id = cri.credit_reservation_id AND cr.status = 'ACTIVE'
  WHERE l.credit_account_id = v_acct_id
  GROUP BY l.id, l.reserved_minor
  HAVING l.reserved_minor <> COALESCE(SUM(CASE WHEN cr.id IS NOT NULL THEN cri.reserved_minor ELSE 0 END), 0)::INT
  LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'Lot % reserved_minor (%) != active reservation items sum (%)', v_bad_lot.id, v_bad_lot.reserved_minor, v_bad_lot.active_item_sum;
  END IF;

  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER trg_reconcile_lineage_on_edge
  AFTER INSERT ON credit_lot_lineage DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION fn_reconcile_lineage_and_reservations();
CREATE CONSTRAINT TRIGGER trg_reconcile_lineage_on_lot
  AFTER INSERT OR UPDATE ON purchase_credit_lots DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION fn_reconcile_lineage_and_reservations();
CREATE CONSTRAINT TRIGGER trg_reconcile_res_on_res
  AFTER INSERT OR UPDATE ON credit_reservations DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION fn_reconcile_lineage_and_reservations();
CREATE CONSTRAINT TRIGGER trg_reconcile_res_on_item
  AFTER INSERT OR UPDATE OR DELETE ON credit_reservation_items DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION fn_reconcile_lineage_and_reservations();

-- 5L. Payment Capture Safety Guard + Complete Order/Item/Payment/Refund Reconciliation Triggers
CREATE OR REPLACE FUNCTION fn_guard_payment_application()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_ord RECORD;
  v_res_status TEXT;
BEGIN
  IF NEW.was_applied_to_order = true THEN
    IF NEW.status::TEXT NOT IN ('CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED') THEN
      RAISE EXCEPTION 'Payment % cannot mark was_applied_to_order=true in status %', NEW.id, NEW.status;
    END IF;

    SELECT status::TEXT AS st, quote_expires_at, credit_applied_minor
    INTO v_ord
    FROM orders WHERE id = NEW.order_id FOR UPDATE;

    IF v_ord.st IN ('EXPIRED', 'CANCELLED', 'FAILED') THEN
      RAISE EXCEPTION 'Order % in status % cannot accept applied Payment %', NEW.order_id, v_ord.st, NEW.id;
    END IF;
    IF v_ord.st IN ('PENDING', 'AWAITING_PAYMENT') AND v_ord.quote_expires_at < now() THEN
      RAISE EXCEPTION 'Order % quote expired at % and cannot accept applied Payment %', NEW.order_id, v_ord.quote_expires_at, NEW.id;
    END IF;

    IF v_ord.credit_applied_minor > 0 THEN
      SELECT status::TEXT INTO v_res_status FROM credit_reservations WHERE order_id = NEW.order_id FOR UPDATE;
      IF NOT FOUND OR v_res_status NOT IN ('ACTIVE', 'CONSUMED') THEN
        RAISE EXCEPTION 'Order % lacks ACTIVE/CONSUMED CreditReservation (status=%) for applied Payment %',
          NEW.order_id, v_res_status, NEW.id;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_payment_application
  BEFORE INSERT OR UPDATE OF status, was_applied_to_order ON payments FOR EACH ROW EXECUTE FUNCTION fn_guard_payment_application();

CREATE OR REPLACE FUNCTION fn_assert_order_complete_reconciled(p_order_id UUID)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
  v_ord RECORD;
  v_sums RECORD;
  v_pay RECORD;
  v_ref_total INT;
  v_exp_tax INT;
  v_applied_cnt INT;
  v_lot_cnt INT;
  v_ent_cnt INT;
BEGIN
  IF p_order_id IS NULL THEN RETURN; END IF;
  SELECT * INTO v_ord FROM orders WHERE id = p_order_id;
  IF NOT FOUND THEN RETURN; END IF;

  -- Every Order must contain at least 1 OrderItem
  SELECT
    COUNT(*)::INT AS item_cnt,
    COALESCE(SUM(base_price_minor), 0)::INT AS s_sub,
    COALESCE(SUM(base_price_minor - after_template_promo_minor), 0)::INT AS s_tp,
    COALESCE(SUM(after_template_promo_minor - after_campaign_promo_minor), 0)::INT AS s_camp,
    COALESCE(SUM(after_campaign_promo_minor - after_coupon_minor), 0)::INT AS s_coup,
    COALESCE(SUM(credit_applied_minor), 0)::INT AS s_credit,
    COALESCE(SUM(switch_fee_minor), 0)::INT AS s_fee,
    COALESCE(SUM(taxable_line_minor), 0)::INT AS s_taxable,
    COALESCE(SUM(tax_invoice_line_minor), 0)::INT AS s_tax_inv,
    COALESCE(SUM(tax_added_line_minor), 0)::INT AS s_tax_add,
    COALESCE(SUM(final_line_minor), 0)::INT AS s_final
  INTO v_sums
  FROM order_items WHERE order_id = p_order_id;

  IF v_sums.item_cnt = 0 THEN
    RAISE EXCEPTION 'Order % must have at least 1 OrderItem', p_order_id;
  END IF;

  IF (v_ord.subtotal_minor <> v_sums.s_sub OR
      v_ord.template_promo_discount_minor <> v_sums.s_tp OR
      v_ord.campaign_discount_minor <> v_sums.s_camp OR
      v_ord.coupon_discount_minor <> v_sums.s_coup OR
      v_ord.credit_applied_minor <> v_sums.s_credit OR
      v_ord.switch_fee_minor <> v_sums.s_fee OR
      v_ord.taxable_amount_minor <> v_sums.s_taxable OR
      v_ord.tax_invoice_minor <> v_sums.s_tax_inv OR
      v_ord.tax_added_minor <> v_sums.s_tax_add OR
      v_ord.total_payable_minor <> v_sums.s_final) THEN
    RAISE EXCEPTION 'Order % header financials do not reconcile with SUM(order_items)', p_order_id;
  END IF;

  IF v_ord.tax_mode::TEXT = 'TAX_INCLUSIVE' THEN
    v_exp_tax := ROUND(v_ord.total_payable_minor::NUMERIC * v_ord.tax_rate_bps / (10000 + v_ord.tax_rate_bps))::INT;
  ELSE
    v_exp_tax := ROUND(v_ord.taxable_amount_minor::NUMERIC * v_ord.tax_rate_bps / 10000)::INT;
  END IF;
  IF ABS(v_ord.tax_invoice_minor - v_exp_tax) > v_sums.item_cnt THEN
    RAISE EXCEPTION 'Order % tax_invoice_minor (%) diverges from tax_rate_bps % expected %',
      p_order_id, v_ord.tax_invoice_minor, v_ord.tax_rate_bps, v_exp_tax;
  END IF;

  -- Expired / Cancelled / Failed orders MUST NEVER have applied payments, lots, or active entitlements
  IF v_ord.status::TEXT IN ('EXPIRED', 'CANCELLED', 'FAILED') THEN
    SELECT COUNT(*)::INT INTO v_applied_cnt FROM payments WHERE order_id = p_order_id AND was_applied_to_order = true;
    SELECT COUNT(*)::INT INTO v_lot_cnt FROM purchase_credit_lots WHERE source_order_id = p_order_id;
    SELECT COUNT(*)::INT INTO v_ent_cnt
    FROM invitation_entitlements ie JOIN order_items oi ON oi.id = ie.order_item_id
    WHERE oi.order_id = p_order_id AND ie.status IN ('ACTIVE', 'SUSPENDED_BALANCE_DUE');
    IF v_applied_cnt > 0 OR v_lot_cnt > 0 OR v_ent_cnt > 0 THEN
      RAISE EXCEPTION 'Terminal unpaid Order % has forbidden applied artifacts (pay=%, lots=%, ent=%)',
        p_order_id, v_applied_cnt, v_lot_cnt, v_ent_cnt;
    END IF;
  END IF;

  SELECT * INTO v_pay FROM payments
  WHERE order_id = p_order_id AND was_applied_to_order = true AND status IN ('CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED')
  LIMIT 1;
  IF FOUND THEN
    IF (v_pay.amount_minor <> v_ord.total_payable_minor OR
        v_pay.fee_minor <> v_ord.switch_fee_minor OR
        v_pay.tax_added_minor <> v_ord.tax_added_minor OR
        v_pay.tax_invoice_minor <> v_ord.tax_invoice_minor) THEN
      RAISE EXCEPTION 'Applied Payment % does not match Order % payable/fee/tax amounts', v_pay.id, p_order_id;
    END IF;
  ELSIF v_ord.status::TEXT IN ('PAID', 'PARTIALLY_REFUNDED', 'REFUNDED') AND v_ord.total_payable_minor > 0 THEN
    RAISE EXCEPTION 'Paid Order % lacks a captured applied Payment record', p_order_id;
  END IF;

  SELECT COALESCE(SUM(refunded_total_minor), 0)::INT INTO v_ref_total
  FROM payments WHERE order_id = p_order_id AND was_applied_to_order = true;
  IF v_ord.refunded_total_minor <> v_ref_total THEN
    RAISE EXCEPTION 'Order % refunded_total_minor (%) != SUM(applied payment refunded_total_minor) (%)',
      p_order_id, v_ord.refunded_total_minor, v_ref_total;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION fn_assert_payment_refunds_reconciled(p_payment_id UUID)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
  v_pay RECORD;
  v_ref RECORD;
  v_lot_cnt INT;
  v_lot_cash_ref INT;
  v_lot_fresh INT;
BEGIN
  IF p_payment_id IS NULL THEN RETURN; END IF;
  SELECT * INTO v_pay FROM payments WHERE id = p_payment_id;
  IF NOT FOUND THEN RETURN; END IF;

  SELECT
    COALESCE(SUM(CASE WHEN status = 'SUCCEEDED' THEN amount_minor ELSE 0 END), 0)::INT AS s_succ,
    COALESCE(SUM(CASE WHEN status IN ('REQUESTED', 'PROCESSING') THEN amount_minor ELSE 0 END), 0)::INT AS s_pend,
    COALESCE(SUM(CASE WHEN status <> 'FAILED' THEN fee_refund_minor ELSE 0 END), 0)::INT AS s_fee,
    COALESCE(SUM(CASE WHEN status <> 'FAILED' THEN tax_refund_minor ELSE 0 END), 0)::INT AS s_tax,
    COALESCE(SUM(CASE WHEN status <> 'FAILED' THEN tax_credit_note_minor ELSE 0 END), 0)::INT AS s_tax_cn,
    COALESCE(SUM(CASE WHEN status = 'SUCCEEDED' THEN tax_credit_note_minor ELSE 0 END), 0)::INT AS s_tax_cn_succ,
    COALESCE(SUM(CASE WHEN status <> 'FAILED' THEN net_credit_debit_minor ELSE 0 END), 0)::INT AS s_net,
    COALESCE(SUM(CASE WHEN status = 'SUCCEEDED' THEN net_credit_debit_minor ELSE 0 END), 0)::INT AS s_net_succ
  INTO v_ref
  FROM refunds WHERE payment_id = p_payment_id;

  IF (v_pay.refunded_total_minor <> v_ref.s_succ OR
      v_pay.refund_pending_minor <> v_ref.s_pend OR
      v_ref.s_fee > v_pay.fee_minor OR
      v_ref.s_tax > v_pay.tax_added_minor OR
      v_ref.s_tax_cn > v_pay.tax_invoice_minor OR
      v_ref.s_net > v_pay.net_creditable_minor) THEN
    RAISE EXCEPTION 'Payment % refund components exceed or drift from Refunds table', p_payment_id;
  END IF;

  -- Closing full refund must reconcile total GST credit notes strictly against Payment.tax_invoice_minor
  IF (v_ref.s_succ + v_ref.s_pend) = v_pay.amount_minor AND v_pay.amount_minor > 0 AND v_ref.s_tax_cn <> v_pay.tax_invoice_minor THEN
    RAISE EXCEPTION 'Payment % full/closing refund tax_credit_note_minor sum (%) != tax_invoice_minor (%)',
      p_payment_id, v_ref.s_tax_cn, v_pay.tax_invoice_minor;
  END IF;
  IF v_pay.refunded_total_minor = v_pay.amount_minor AND v_pay.amount_minor > 0 AND v_ref.s_tax_cn_succ <> v_pay.tax_invoice_minor THEN
    RAISE EXCEPTION 'Payment % settled full refund SUCCEEDED tax_credit_note_minor sum (%) != tax_invoice_minor (%)',
      p_payment_id, v_ref.s_tax_cn_succ, v_pay.tax_invoice_minor;
  END IF;

  -- Strict 1:1 PurchaseCreditLot check (no LIMIT 1)
  SELECT COUNT(*)::INT, COALESCE(SUM(cash_refunded_lifetime_minor), 0)::INT, COALESCE(SUM(fresh_cash_net_minor), 0)::INT
  INTO v_lot_cnt, v_lot_cash_ref, v_lot_fresh
  FROM purchase_credit_lots WHERE source_payment_id = p_payment_id;

  IF v_lot_cnt > 1 THEN
    RAISE EXCEPTION 'Payment % created % PurchaseCreditLots (expected <= 1)', p_payment_id, v_lot_cnt;
  END IF;
  IF v_pay.was_applied_to_order = true AND v_pay.net_creditable_minor > 0 AND v_pay.status::TEXT IN ('CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED') THEN
    IF v_lot_cnt <> 1 OR v_lot_fresh <> v_pay.net_creditable_minor THEN
      RAISE EXCEPTION 'Applied creditable Payment % must mint exactly 1 lot matching net_creditable_minor (%) (cnt=%, fresh=%)',
        p_payment_id, v_pay.net_creditable_minor, v_lot_cnt, v_lot_fresh;
    END IF;
  END IF;
  IF v_lot_cnt = 1 AND v_lot_cash_ref <> v_ref.s_net_succ THEN
    RAISE EXCEPTION 'Payment % lot cash_refunded_lifetime_minor (%) != SUCCEEDED Refunds net_credit_debit_minor (%)',
      p_payment_id, v_lot_cash_ref, v_ref.s_net_succ;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION fn_trg_reconcile_order_on_order() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN PERFORM fn_assert_order_complete_reconciled(NEW.id); RETURN NULL; END; $$;
CREATE OR REPLACE FUNCTION fn_trg_reconcile_order_on_item() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN PERFORM fn_assert_order_complete_reconciled(COALESCE(NEW.order_id, OLD.order_id)); RETURN NULL; END; $$;
CREATE OR REPLACE FUNCTION fn_trg_reconcile_pay_and_order() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  PERFORM fn_assert_payment_refunds_reconciled(NEW.id);
  PERFORM fn_assert_order_complete_reconciled(NEW.order_id);
  RETURN NULL;
END; $$;
CREATE OR REPLACE FUNCTION fn_trg_reconcile_on_refund() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  PERFORM fn_assert_payment_refunds_reconciled(NEW.payment_id);
  PERFORM fn_assert_order_complete_reconciled(NEW.order_id);
  RETURN NULL;
END; $$;

CREATE CONSTRAINT TRIGGER trg_reconcile_order_on_order
  AFTER INSERT OR UPDATE ON orders DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION fn_trg_reconcile_order_on_order();
CREATE CONSTRAINT TRIGGER trg_reconcile_order_on_item
  AFTER INSERT OR UPDATE ON order_items DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION fn_trg_reconcile_order_on_item();
CREATE CONSTRAINT TRIGGER trg_reconcile_pay_and_order
  AFTER INSERT OR UPDATE ON payments DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION fn_trg_reconcile_pay_and_order();
CREATE CONSTRAINT TRIGGER trg_reconcile_on_refund
  AFTER INSERT OR UPDATE ON refunds DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION fn_trg_reconcile_on_refund();
