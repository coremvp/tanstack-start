-- Seed Products and Prices - RECURRING (SUBSCRIPTION) BILLING
-- Example catalog data for local development.
-- Follow the subscription billing guide for the recommended setup:
-- https://coremvp.com/en/docs/nextjs/billing/subscription/tutorial

-- =============================================================================
-- PRODUCTS (Subscription only)
-- =============================================================================

INSERT INTO "public"."products" ("id", "active", "name", "description", "image", "metadata", "created_at", "updated_at") VALUES
  ('prod_TsWtkc6uWhlIxO', true, 'CoreMVP Starter', '5,000 credits - Ideal for small projects and personal use.', null, '{"index": "1", "token_amount": "5000"}', NOW(), NOW()),
  ('prod_TsWt7AuGmdtUL0', true, 'CoreMVP Pro', '100,000 credits - Perfect for growing businesses and startups with moderate needs.', null, '{"index": "2", "token_amount": "100000"}', NOW(), NOW()),
  ('prod_TsWt0eRfb8VMgT', true, 'CoreMVP Business', '500,000 credits - Best for large-scale business operations requiring extensive capacity.', null, '{"index": "3", "token_amount": "500000"}', NOW(), NOW())
ON CONFLICT (id) DO UPDATE SET
  active = EXCLUDED.active,
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  metadata = EXCLUDED.metadata,
  updated_at = NOW();

-- =============================================================================
-- PRICES (Subscription - recurring type with interval)
-- =============================================================================

INSERT INTO "public"."prices" ("id", "product_id", "active", "description", "unit_amount", "currency", "type", "interval", "interval_count", "trial_period_days", "metadata", "created_at", "updated_at") VALUES
  ('price_1SulpiDYbRRn6ERGjlm33C8R', 'prod_TsWtkc6uWhlIxO', true, 'Starter Monthly', 1500, 'usd', 'recurring', 'month', 1, 0, '{"token_amount": "5000"}', NOW(), NOW()),
  ('price_1SulpjDYbRRn6ERGao34x3X7', 'prod_TsWtkc6uWhlIxO', true, 'Starter Yearly', 15000, 'usd', 'recurring', 'year', 1, 0, '{"token_amount": "5000"}', NOW(), NOW()),
  ('price_1SulpkDYbRRn6ERGkoKPvQkI', 'prod_TsWt7AuGmdtUL0', true, 'Pro Monthly', 6500, 'usd', 'recurring', 'month', 1, 0, '{"token_amount": "100000"}', NOW(), NOW()),
  ('price_1SulpkDYbRRn6ERGqwmkZzDo', 'prod_TsWt7AuGmdtUL0', true, 'Pro Yearly', 65000, 'usd', 'recurring', 'year', 1, 0, '{"token_amount": "100000"}', NOW(), NOW()),
  ('price_1SulpmDYbRRn6ERGmAlXQpyD', 'prod_TsWt0eRfb8VMgT', true, 'Business Monthly', 28500, 'usd', 'recurring', 'month', 1, 0, '{"token_amount": "500000"}', NOW(), NOW()),
  ('price_1SulpmDYbRRn6ERGE7XsvYLY', 'prod_TsWt0eRfb8VMgT', true, 'Business Yearly', 285000, 'usd', 'recurring', 'year', 1, 0, '{"token_amount": "500000"}', NOW(), NOW())
ON CONFLICT (id) DO UPDATE SET
  active = EXCLUDED.active,
  unit_amount = EXCLUDED.unit_amount,
  type = EXCLUDED.type,
  interval = EXCLUDED.interval,
  interval_count = EXCLUDED.interval_count,
  trial_period_days = EXCLUDED.trial_period_days,
  metadata = EXCLUDED.metadata,
  updated_at = NOW();
