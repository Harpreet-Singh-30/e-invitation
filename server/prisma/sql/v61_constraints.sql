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
