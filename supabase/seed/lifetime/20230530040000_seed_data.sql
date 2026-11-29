-- Seed Products and Prices - LIFETIME BILLING
-- Example catalog data for local development.
-- Follow the lifetime billing guide for the recommended setup:
-- https://coremvp.com/en/docs/nextjs/billing/lifetime/tutorial
-- =============================================================================
-- PRODUCTS (Lifetime only)
-- =============================================================================
INSERT INTO
  "public"."products" (
    "id",
    "active",
    "name",
    "description",
    "image",
    "metadata",
    "created_at",
    "updated_at"
  )
VALUES
  (
    'prod_UmVMC6Y3i3oxoF',
    true,
    'Individual',
    'Complete access to all documentation, API references, and SDK examples. Perfect for individual developers and small projects.',
    null,
    '{"tier": "individual", "access_level": "full"}',
    NOW (),
    NOW ()
  ),
  (
    'prod_UmVMKhxXOrEv4t',
    true,
    'Enterprise',
    'Advanced features for teams and large-scale applications. Includes priority support, custom integrations, dedicated account manager, SLA guarantee, and advanced analytics.',
    null,
    '{"tier": "enterprise", "access_level": "full", "priority_support": "true"}',
    NOW (),
    NOW ()
  ) ON CONFLICT (id) DO
UPDATE
SET
  active = EXCLUDED.active,
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  metadata = EXCLUDED.metadata,
  updated_at = NOW ();

-- =============================================================================
-- PRICES (Lifetime - one_time type, no interval)
-- =============================================================================
INSERT INTO
  "public"."prices" (
    "id",
    "product_id",
    "active",
    "description",
    "unit_amount",
    "currency",
    "type",
    "interval",
    "interval_count",
    "trial_period_days",
    "metadata",
    "created_at",
    "updated_at"
  )
VALUES
  (
    'price_1TmwM5DYbRRn6ERGzTZ9KbE6',
    'prod_UmVMC6Y3i3oxoF',
    true,
    'Individual Lifetime',
    29900,
    'usd',
    'one_time',
    null,
    null,
    0,
    '{"tier": "individual"}',
    NOW (),
    NOW ()
  ),
  (
    'price_1TmwM6DYbRRn6ERGchAJJCPt',
    'prod_UmVMKhxXOrEv4t',
    true,
    'Enterprise Lifetime',
    79900,
    'usd',
    'one_time',
    null,
    null,
    0,
    '{"tier": "enterprise"}',
    NOW (),
    NOW ()
  ) ON CONFLICT (id) DO
UPDATE
SET
  active = EXCLUDED.active,
  unit_amount = EXCLUDED.unit_amount,
  type = EXCLUDED.type,
  interval = EXCLUDED.interval,
  interval_count = EXCLUDED.interval_count,
  trial_period_days = EXCLUDED.trial_period_days,
  metadata = EXCLUDED.metadata,
  updated_at = NOW ();
