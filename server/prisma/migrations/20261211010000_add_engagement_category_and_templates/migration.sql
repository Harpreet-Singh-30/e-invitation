-- Idempotent migration adding the Engagement celebration category and 5 bespoke Engagement templates
DO $$
DECLARE
  v_ct_id UUID;
  v_occ_tax_id UUID;
  v_term_id UUID;
  v_arch_id UUID;
  v_theme_id UUID;
  v_sections TEXT[] := ARRAY[
    'HERO_BANNER','COUPLE_INTRO','LOVE_STORY','EVENTS_TIMELINE','COUNTDOWN',
    'RSVP_FORM','GALLERY','VIDEO_GALLERY','VENUE_MAP','GUEST_INFO',
    'HOSPITALITY_CONTACT','GUESTBOOK_WISHES','MUSIC_PLAYER','FAMILY_BLESSINGS'
  ];
  v_presets JSONB := '[
    {"id":"garnet-champagne","label":"Velvet Garnet & Champagne","swatchPrimary":"#3B0B18","swatchAccent":"#F3C78B"},
    {"id":"saffron-sandstone","label":"Saffron & Sandstone Ivory","swatchPrimary":"#FDF5E8","swatchAccent":"#B91C1C"},
    {"id":"midnight-platinum","label":"Midnight & Platinum","swatchPrimary":"#090D1F","swatchAccent":"#FDE68A"},
    {"id":"sage-alabaster","label":"Conservatory Sage & Rose","swatchPrimary":"#FAF8F2","swatchAccent":"#3D6B56"},
    {"id":"emerald-pearl","label":"Royal Emerald & Pearl","swatchPrimary":"#07241A","swatchAccent":"#E5B85B"}
  ]'::jsonb;
  v_fields JSONB := '[
    {"key":"primaryName","label":"Partner 1 / Groom","fieldType":"SHORT_TEXT","uiGroup":"details","isRequired":true,"orderIndex":1},
    {"key":"secondaryName","label":"Partner 2 / Bride","fieldType":"SHORT_TEXT","uiGroup":"details","isRequired":false,"orderIndex":2},
    {"key":"tagline","label":"Celebration Tagline","fieldType":"SHORT_TEXT","uiGroup":"details","isRequired":false,"orderIndex":3},
    {"key":"storyContent","label":"Story & Welcome Note","fieldType":"RICH_TEXT","uiGroup":"story","isRequired":false,"orderIndex":4}
  ]'::jsonb;
BEGIN
  -- 1. Ensure Engagement ContentType + v1 schema + field definitions
  SELECT id INTO v_ct_id FROM "content_types" WHERE "slug" = 'engagement';
  IF v_ct_id IS NULL THEN
    INSERT INTO "content_types" (
      "id", "slug", "name", "icon", "supports_multi_event", "default_section_layout", "is_system", "is_active", "sort_order", "updated_at"
    )
    VALUES (
      'e9a40000-1111-4444-8888-000000000000'::uuid,
      'engagement',
      'Engagement',
      '💎',
      true,
      to_jsonb(v_sections),
      true,
      true,
      2,
      CURRENT_TIMESTAMP
    )
    RETURNING id INTO v_ct_id;
  ELSE
    UPDATE "content_types"
    SET "name" = 'Engagement',
        "icon" = COALESCE("icon", '💎'),
        "supports_multi_event" = true,
        "is_active" = true,
        "updated_at" = CURRENT_TIMESTAMP
    WHERE id = v_ct_id;
  END IF;

  INSERT INTO "content_type_versions" ("id", "content_type_id", "schema_version", "fields_snapshot_json", "change_summary")
  VALUES (gen_random_uuid(), v_ct_id, 1, v_fields, 'Initial v1 engagement content type snapshot')
  ON CONFLICT ("content_type_id", "schema_version") DO NOTHING;

  INSERT INTO "field_definitions" ("id", "content_type_id", "key", "label", "field_type", "ui_group", "is_required", "order_index", "updated_at")
  VALUES
    (gen_random_uuid(), v_ct_id, 'primaryName', 'Partner 1 / Groom', 'SHORT_TEXT'::"FieldType", 'details', true, 1, CURRENT_TIMESTAMP),
    (gen_random_uuid(), v_ct_id, 'secondaryName', 'Partner 2 / Bride', 'SHORT_TEXT'::"FieldType", 'details', false, 2, CURRENT_TIMESTAMP),
    (gen_random_uuid(), v_ct_id, 'tagline', 'Celebration Tagline', 'SHORT_TEXT'::"FieldType", 'details', false, 3, CURRENT_TIMESTAMP),
    (gen_random_uuid(), v_ct_id, 'storyContent', 'Story & Welcome Note', 'RICH_TEXT'::"FieldType", 'story', false, 4, CURRENT_TIMESTAMP)
  ON CONFLICT ("content_type_id", "key") DO NOTHING;

  -- Optional taxonomy link if occasion taxonomy already exists
  SELECT id INTO v_occ_tax_id FROM "taxonomies" WHERE "slug" = 'occasion';
  IF v_occ_tax_id IS NOT NULL THEN
    INSERT INTO "taxonomy_terms" ("id", "taxonomy_id", "slug", "name", "sort_order", "is_active")
    VALUES (gen_random_uuid(), v_occ_tax_id, 'engagement', 'Engagement', 2, true)
    ON CONFLICT ("taxonomy_id", "slug") DO NOTHING;

    SELECT id INTO v_term_id FROM "taxonomy_terms" WHERE "taxonomy_id" = v_occ_tax_id AND "slug" = 'engagement';
  END IF;

  -- 2. Template 1: Velvet Ring Exchange
  INSERT INTO "template_archetypes" ("id", "component_key", "display_name", "latest_schema_version", "supported_sections", "token_schema_json")
  VALUES (
    'e9b40001-1111-4444-8888-000000000001'::uuid,
    'VelvetRingExchangeTemplate',
    'Velvet Ring Exchange',
    1,
    v_sections,
    jsonb_build_object('schemaVersion', 2, 'defaultPresetId', 'garnet-champagne', 'presets', v_presets, 'colors', '{}'::jsonb, 'fonts', '{}'::jsonb)
  )
  ON CONFLICT ("component_key") DO UPDATE SET "display_name" = EXCLUDED."display_name", "token_schema_json" = EXCLUDED."token_schema_json"
  RETURNING id INTO v_arch_id;

  INSERT INTO "template_archetype_versions" ("id", "archetype_id", "schema_version", "supported_sections", "token_schema_json", "change_summary")
  VALUES (gen_random_uuid(), v_arch_id, 1, v_sections, jsonb_build_object('schemaVersion', 2, 'defaultPresetId', 'garnet-champagne', 'presets', v_presets), 'Initial v1 engagement archetype')
  ON CONFLICT ("archetype_id", "schema_version") DO NOTHING;

  INSERT INTO "themes" (
    "id", "slug", "name", "description", "archetype_id", "archetype_schema_version", "primary_content_type_id",
    "preview_image_url", "design_tokens_json", "typography_json", "features", "availability", "is_featured", "updated_at"
  )
  VALUES (
    'e9a40001-1111-4444-8888-000000000001'::uuid,
    'velvet-ring-exchange',
    'Velvet Ring Exchange',
    'Romantic garnet velvet, platinum solitaire rings, rose petals & candlelit champagne ceremony suite',
    v_arch_id,
    1,
    v_ct_id,
    '/images/occasions/engagement/velvet-ring-exchange.jpg',
    '{"primary":"#3b0b18","secondary":"#521022","accent":"#f3c78b","background":"#25060f","surface":"#3b0b18","text":"#fff5f7"}'::jsonb,
    '{"heading":"Cormorant Garamond","body":"Plus Jakarta Sans"}'::jsonb,
    ARRAY['animated_gate','countdown','rsvp_form','gallery','events_schedule'],
    'AVAILABLE'::"TemplateAvailability",
    true,
    CURRENT_TIMESTAMP
  )
  ON CONFLICT ("slug") DO UPDATE SET
    "name" = EXCLUDED."name",
    "description" = EXCLUDED."description",
    "primary_content_type_id" = EXCLUDED."primary_content_type_id",
    "preview_image_url" = EXCLUDED."preview_image_url",
    "design_tokens_json" = EXCLUDED."design_tokens_json",
    "typography_json" = EXCLUDED."typography_json",
    "availability" = 'AVAILABLE'::"TemplateAvailability",
    "is_featured" = true,
    "updated_at" = CURRENT_TIMESTAMP
  RETURNING id INTO v_theme_id;

  INSERT INTO "template_pricing" ("id", "theme_id", "currency", "base_price_minor", "promo_discount_type", "promo_discount_value", "is_coupon_eligible", "is_active", "updated_at")
  VALUES
    (gen_random_uuid(), v_theme_id, 'INR', 49900, 'NONE'::"DiscountType", 0, true, true, CURRENT_TIMESTAMP),
    (gen_random_uuid(), v_theme_id, 'USD', 1200, 'NONE'::"DiscountType", 0, true, true, CURRENT_TIMESTAMP)
  ON CONFLICT ("theme_id", "currency") DO UPDATE SET "base_price_minor" = EXCLUDED."base_price_minor", "is_active" = true, "updated_at" = CURRENT_TIMESTAMP;

  IF v_term_id IS NOT NULL THEN
    INSERT INTO "entity_terms" ("id", "term_id", "theme_id")
    SELECT gen_random_uuid(), v_term_id, v_theme_id
    WHERE NOT EXISTS (SELECT 1 FROM "entity_terms" WHERE "term_id" = v_term_id AND "theme_id" = v_theme_id);
  END IF;

  -- 3. Template 2: Saffron Roka Courtyard
  INSERT INTO "template_archetypes" ("id", "component_key", "display_name", "latest_schema_version", "supported_sections", "token_schema_json")
  VALUES (
    'e9b40002-1111-4444-8888-000000000002'::uuid,
    'RokaMarigoldCourtyardTemplate',
    'Saffron Roka Courtyard',
    1,
    v_sections,
    jsonb_build_object('schemaVersion', 2, 'defaultPresetId', 'saffron-sandstone', 'presets', v_presets, 'colors', '{}'::jsonb, 'fonts', '{}'::jsonb)
  )
  ON CONFLICT ("component_key") DO UPDATE SET "display_name" = EXCLUDED."display_name", "token_schema_json" = EXCLUDED."token_schema_json"
  RETURNING id INTO v_arch_id;

  INSERT INTO "template_archetype_versions" ("id", "archetype_id", "schema_version", "supported_sections", "token_schema_json", "change_summary")
  VALUES (gen_random_uuid(), v_arch_id, 1, v_sections, jsonb_build_object('schemaVersion', 2, 'defaultPresetId', 'saffron-sandstone', 'presets', v_presets), 'Initial v1 engagement archetype')
  ON CONFLICT ("archetype_id", "schema_version") DO NOTHING;

  INSERT INTO "themes" (
    "id", "slug", "name", "description", "archetype_id", "archetype_schema_version", "primary_content_type_id",
    "preview_image_url", "design_tokens_json", "typography_json", "features", "availability", "is_featured", "updated_at"
  )
  VALUES (
    'e9a40002-1111-4444-8888-000000000002'::uuid,
    'roka-marigold-courtyard',
    'Saffron Roka Courtyard',
    'Warm sandstone courtyard, marigold garlands, brass shagun thalis & sunlit daytime Roka ritual',
    v_arch_id,
    1,
    v_ct_id,
    '/images/occasions/engagement/roka-marigold-courtyard.jpg',
    '{"primary":"#b91c1c","secondary":"#d97706","accent":"#b91c1c","background":"#fdf5e8","surface":"#f6e4c8","text":"#3f180b"}'::jsonb,
    '{"heading":"Playfair Display","body":"Jost"}'::jsonb,
    ARRAY['animated_gate','countdown','rsvp_form','gallery','events_schedule'],
    'AVAILABLE'::"TemplateAvailability",
    true,
    CURRENT_TIMESTAMP
  )
  ON CONFLICT ("slug") DO UPDATE SET
    "name" = EXCLUDED."name",
    "description" = EXCLUDED."description",
    "primary_content_type_id" = EXCLUDED."primary_content_type_id",
    "preview_image_url" = EXCLUDED."preview_image_url",
    "design_tokens_json" = EXCLUDED."design_tokens_json",
    "typography_json" = EXCLUDED."typography_json",
    "availability" = 'AVAILABLE'::"TemplateAvailability",
    "is_featured" = true,
    "updated_at" = CURRENT_TIMESTAMP
  RETURNING id INTO v_theme_id;

  INSERT INTO "template_pricing" ("id", "theme_id", "currency", "base_price_minor", "promo_discount_type", "promo_discount_value", "is_coupon_eligible", "is_active", "updated_at")
  VALUES
    (gen_random_uuid(), v_theme_id, 'INR', 49900, 'NONE'::"DiscountType", 0, true, true, CURRENT_TIMESTAMP),
    (gen_random_uuid(), v_theme_id, 'USD', 1200, 'NONE'::"DiscountType", 0, true, true, CURRENT_TIMESTAMP)
  ON CONFLICT ("theme_id", "currency") DO UPDATE SET "base_price_minor" = EXCLUDED."base_price_minor", "is_active" = true, "updated_at" = CURRENT_TIMESTAMP;

  IF v_term_id IS NOT NULL THEN
    INSERT INTO "entity_terms" ("id", "term_id", "theme_id")
    SELECT gen_random_uuid(), v_term_id, v_theme_id
    WHERE NOT EXISTS (SELECT 1 FROM "entity_terms" WHERE "term_id" = v_term_id AND "theme_id" = v_theme_id);
  END IF;

  -- 4. Template 3: Starlight Rooftop Proposal
  INSERT INTO "template_archetypes" ("id", "component_key", "display_name", "latest_schema_version", "supported_sections", "token_schema_json")
  VALUES (
    'e9b40003-1111-4444-8888-000000000003'::uuid,
    'StarlightRooftopSoireeTemplate',
    'Starlight Rooftop Proposal',
    1,
    v_sections,
    jsonb_build_object('schemaVersion', 2, 'defaultPresetId', 'midnight-platinum', 'presets', v_presets, 'colors', '{}'::jsonb, 'fonts', '{}'::jsonb)
  )
  ON CONFLICT ("component_key") DO UPDATE SET "display_name" = EXCLUDED."display_name", "token_schema_json" = EXCLUDED."token_schema_json"
  RETURNING id INTO v_arch_id;

  INSERT INTO "template_archetype_versions" ("id", "archetype_id", "schema_version", "supported_sections", "token_schema_json", "change_summary")
  VALUES (gen_random_uuid(), v_arch_id, 1, v_sections, jsonb_build_object('schemaVersion', 2, 'defaultPresetId', 'midnight-platinum', 'presets', v_presets), 'Initial v1 engagement archetype')
  ON CONFLICT ("archetype_id", "schema_version") DO NOTHING;

  INSERT INTO "themes" (
    "id", "slug", "name", "description", "archetype_id", "archetype_schema_version", "primary_content_type_id",
    "preview_image_url", "design_tokens_json", "typography_json", "features", "availability", "is_featured", "updated_at"
  )
  VALUES (
    'e9a40003-1111-4444-8888-000000000003'::uuid,
    'starlight-rooftop-soiree',
    'Starlight Rooftop Proposal',
    'Midnight indigo skyline terrace, champagne coupe tower & sparkling cocktail engagement soirée',
    v_arch_id,
    1,
    v_ct_id,
    '/images/occasions/engagement/starlight-rooftop-soiree.jpg',
    '{"primary":"#090d1f","secondary":"#1e293b","accent":"#fde68a","background":"#090d1f","surface":"#131b3a","text":"#f8fafc"}'::jsonb,
    '{"heading":"Cinzel","body":"Plus Jakarta Sans"}'::jsonb,
    ARRAY['animated_gate','countdown','rsvp_form','gallery','events_schedule'],
    'AVAILABLE'::"TemplateAvailability",
    true,
    CURRENT_TIMESTAMP
  )
  ON CONFLICT ("slug") DO UPDATE SET
    "name" = EXCLUDED."name",
    "description" = EXCLUDED."description",
    "primary_content_type_id" = EXCLUDED."primary_content_type_id",
    "preview_image_url" = EXCLUDED."preview_image_url",
    "design_tokens_json" = EXCLUDED."design_tokens_json",
    "typography_json" = EXCLUDED."typography_json",
    "availability" = 'AVAILABLE'::"TemplateAvailability",
    "is_featured" = true,
    "updated_at" = CURRENT_TIMESTAMP
  RETURNING id INTO v_theme_id;

  INSERT INTO "template_pricing" ("id", "theme_id", "currency", "base_price_minor", "promo_discount_type", "promo_discount_value", "is_coupon_eligible", "is_active", "updated_at")
  VALUES
    (gen_random_uuid(), v_theme_id, 'INR', 59900, 'FIXED_AMOUNT'::"DiscountType", 10000, true, true, CURRENT_TIMESTAMP),
    (gen_random_uuid(), v_theme_id, 'USD', 1500, 'NONE'::"DiscountType", 0, true, true, CURRENT_TIMESTAMP)
  ON CONFLICT ("theme_id", "currency") DO UPDATE SET "base_price_minor" = EXCLUDED."base_price_minor", "promo_discount_type" = EXCLUDED."promo_discount_type", "promo_discount_value" = EXCLUDED."promo_discount_value", "is_active" = true, "updated_at" = CURRENT_TIMESTAMP;

  IF v_term_id IS NOT NULL THEN
    INSERT INTO "entity_terms" ("id", "term_id", "theme_id")
    SELECT gen_random_uuid(), v_term_id, v_theme_id
    WHERE NOT EXISTS (SELECT 1 FROM "entity_terms" WHERE "term_id" = v_term_id AND "theme_id" = v_theme_id);
  END IF;

  -- 5. Template 4: Conservatory Promise Brunch
  INSERT INTO "template_archetypes" ("id", "component_key", "display_name", "latest_schema_version", "supported_sections", "token_schema_json")
  VALUES (
    'e9b40004-1111-4444-8888-000000000004'::uuid,
    'BotanicalPromiseGardenTemplate',
    'Conservatory Promise Brunch',
    1,
    v_sections,
    jsonb_build_object('schemaVersion', 2, 'defaultPresetId', 'sage-alabaster', 'presets', v_presets, 'colors', '{}'::jsonb, 'fonts', '{}'::jsonb)
  )
  ON CONFLICT ("component_key") DO UPDATE SET "display_name" = EXCLUDED."display_name", "token_schema_json" = EXCLUDED."token_schema_json"
  RETURNING id INTO v_arch_id;

  INSERT INTO "template_archetype_versions" ("id", "archetype_id", "schema_version", "supported_sections", "token_schema_json", "change_summary")
  VALUES (gen_random_uuid(), v_arch_id, 1, v_sections, jsonb_build_object('schemaVersion', 2, 'defaultPresetId', 'sage-alabaster', 'presets', v_presets), 'Initial v1 engagement archetype')
  ON CONFLICT ("archetype_id", "schema_version") DO NOTHING;

  INSERT INTO "themes" (
    "id", "slug", "name", "description", "archetype_id", "archetype_schema_version", "primary_content_type_id",
    "preview_image_url", "design_tokens_json", "typography_json", "features", "availability", "is_featured", "updated_at"
  )
  VALUES (
    'e9a40004-1111-4444-8888-000000000004'::uuid,
    'botanical-promise-garden',
    'Conservatory Promise Brunch',
    'Sunlit glass conservatory, sage eucalyptus, blush peonies & deckle-edge daytime engagement brunch',
    v_arch_id,
    1,
    v_ct_id,
    '/images/occasions/engagement/botanical-promise-garden.jpg',
    '{"primary":"#3d6b56","secondary":"#c06c7a","accent":"#3d6b56","background":"#faf8f2","surface":"#eef4ec","text":"#1f3327"}'::jsonb,
    '{"heading":"Cormorant Garamond","body":"Mulish"}'::jsonb,
    ARRAY['animated_gate','countdown','rsvp_form','gallery','events_schedule'],
    'AVAILABLE'::"TemplateAvailability",
    true,
    CURRENT_TIMESTAMP
  )
  ON CONFLICT ("slug") DO UPDATE SET
    "name" = EXCLUDED."name",
    "description" = EXCLUDED."description",
    "primary_content_type_id" = EXCLUDED."primary_content_type_id",
    "preview_image_url" = EXCLUDED."preview_image_url",
    "design_tokens_json" = EXCLUDED."design_tokens_json",
    "typography_json" = EXCLUDED."typography_json",
    "availability" = 'AVAILABLE'::"TemplateAvailability",
    "is_featured" = true,
    "updated_at" = CURRENT_TIMESTAMP
  RETURNING id INTO v_theme_id;

  INSERT INTO "template_pricing" ("id", "theme_id", "currency", "base_price_minor", "promo_discount_type", "promo_discount_value", "is_coupon_eligible", "is_active", "updated_at")
  VALUES
    (gen_random_uuid(), v_theme_id, 'INR', 49900, 'NONE'::"DiscountType", 0, true, true, CURRENT_TIMESTAMP),
    (gen_random_uuid(), v_theme_id, 'USD', 1200, 'NONE'::"DiscountType", 0, true, true, CURRENT_TIMESTAMP)
  ON CONFLICT ("theme_id", "currency") DO UPDATE SET "base_price_minor" = EXCLUDED."base_price_minor", "is_active" = true, "updated_at" = CURRENT_TIMESTAMP;

  IF v_term_id IS NOT NULL THEN
    INSERT INTO "entity_terms" ("id", "term_id", "theme_id")
    SELECT gen_random_uuid(), v_term_id, v_theme_id
    WHERE NOT EXISTS (SELECT 1 FROM "entity_terms" WHERE "term_id" = v_term_id AND "theme_id" = v_theme_id);
  END IF;

  -- 6. Template 5: Emerald & Pearl Sagai
  INSERT INTO "template_archetypes" ("id", "component_key", "display_name", "latest_schema_version", "supported_sections", "token_schema_json")
  VALUES (
    'e9b40005-1111-4444-8888-000000000005'::uuid,
    'EmeraldPearlSagaiTemplate',
    'Emerald & Pearl Sagai',
    1,
    v_sections,
    jsonb_build_object('schemaVersion', 2, 'defaultPresetId', 'emerald-pearl', 'presets', v_presets, 'colors', '{}'::jsonb, 'fonts', '{}'::jsonb)
  )
  ON CONFLICT ("component_key") DO UPDATE SET "display_name" = EXCLUDED."display_name", "token_schema_json" = EXCLUDED."token_schema_json"
  RETURNING id INTO v_arch_id;

  INSERT INTO "template_archetype_versions" ("id", "archetype_id", "schema_version", "supported_sections", "token_schema_json", "change_summary")
  VALUES (gen_random_uuid(), v_arch_id, 1, v_sections, jsonb_build_object('schemaVersion', 2, 'defaultPresetId', 'emerald-pearl', 'presets', v_presets), 'Initial v1 engagement archetype')
  ON CONFLICT ("archetype_id", "schema_version") DO NOTHING;

  INSERT INTO "themes" (
    "id", "slug", "name", "description", "archetype_id", "archetype_schema_version", "primary_content_type_id",
    "preview_image_url", "design_tokens_json", "typography_json", "features", "availability", "is_featured", "updated_at"
  )
  VALUES (
    'e9a40005-1111-4444-8888-000000000005'::uuid,
    'emerald-pearl-sagai',
    'Emerald & Pearl Sagai',
    'Scalloped royal emerald pavilion, lustrous pearl cream & antique zari ring ceremony heritage atelier',
    v_arch_id,
    1,
    v_ct_id,
    '/images/occasions/engagement/emerald-pearl-sagai.jpg',
    '{"primary":"#07241a","secondary":"#0e3929","accent":"#e5b85b","background":"#051912","surface":"#0b2e22","text":"#f8f4e8"}'::jsonb,
    '{"heading":"Cinzel","body":"Cormorant Garamond"}'::jsonb,
    ARRAY['animated_gate','countdown','rsvp_form','gallery','events_schedule'],
    'AVAILABLE'::"TemplateAvailability",
    true,
    CURRENT_TIMESTAMP
  )
  ON CONFLICT ("slug") DO UPDATE SET
    "name" = EXCLUDED."name",
    "description" = EXCLUDED."description",
    "primary_content_type_id" = EXCLUDED."primary_content_type_id",
    "preview_image_url" = EXCLUDED."preview_image_url",
    "design_tokens_json" = EXCLUDED."design_tokens_json",
    "typography_json" = EXCLUDED."typography_json",
    "availability" = 'AVAILABLE'::"TemplateAvailability",
    "is_featured" = true,
    "updated_at" = CURRENT_TIMESTAMP
  RETURNING id INTO v_theme_id;

  INSERT INTO "template_pricing" ("id", "theme_id", "currency", "base_price_minor", "promo_discount_type", "promo_discount_value", "is_coupon_eligible", "is_active", "updated_at")
  VALUES
    (gen_random_uuid(), v_theme_id, 'INR', 59900, 'NONE'::"DiscountType", 0, true, true, CURRENT_TIMESTAMP),
    (gen_random_uuid(), v_theme_id, 'USD', 1500, 'NONE'::"DiscountType", 0, true, true, CURRENT_TIMESTAMP)
  ON CONFLICT ("theme_id", "currency") DO UPDATE SET "base_price_minor" = EXCLUDED."base_price_minor", "is_active" = true, "updated_at" = CURRENT_TIMESTAMP;

  IF v_term_id IS NOT NULL THEN
    INSERT INTO "entity_terms" ("id", "term_id", "theme_id")
    SELECT gen_random_uuid(), v_term_id, v_theme_id
    WHERE NOT EXISTS (SELECT 1 FROM "entity_terms" WHERE "term_id" = v_term_id AND "theme_id" = v_theme_id);
  END IF;
END $$;

