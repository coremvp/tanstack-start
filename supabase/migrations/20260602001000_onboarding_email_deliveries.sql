/**
 * Durable onboarding email delivery state for Stripe checkout fulfillment.
 *
 * The Stripe webhook path uses this table in both lifetime and recurring
 * billing modes to make onboarding email delivery idempotent.
 */

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type
    WHERE typname = 'onboarding_email_delivery_status'
  ) THEN
    CREATE TYPE onboarding_email_delivery_status AS ENUM (
      'pending',
      'sending',
      'sent',
      'failed'
    );
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS onboarding_email_deliveries (
  checkout_session_id TEXT PRIMARY KEY
);

ALTER TABLE onboarding_email_deliveries
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS delivery_mode TEXT,
  ADD COLUMN IF NOT EXISTS status onboarding_email_delivery_status,
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT,
  ADD COLUMN IF NOT EXISTS e2e_run_id TEXT,
  ADD COLUMN IF NOT EXISTS password_setup_link TEXT,
  ADD COLUMN IF NOT EXISTS provider_message_id TEXT,
  ADD COLUMN IF NOT EXISTS last_error TEXT,
  ADD COLUMN IF NOT EXISTS sent_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

UPDATE onboarding_email_deliveries
SET
  email = COALESCE(email, 'unknown@example.invalid'),
  delivery_mode = COALESCE(delivery_mode, 'test_capture'),
  status = COALESCE(status, 'failed'::onboarding_email_delivery_status),
  idempotency_key = COALESCE(idempotency_key, checkout_session_id),
  created_at = COALESCE(created_at, NOW()),
  updated_at = COALESCE(updated_at, NOW());

ALTER TABLE onboarding_email_deliveries
  ALTER COLUMN email SET NOT NULL,
  ALTER COLUMN delivery_mode SET NOT NULL,
  ALTER COLUMN status SET NOT NULL,
  ALTER COLUMN idempotency_key SET NOT NULL,
  ALTER COLUMN created_at SET NOT NULL,
  ALTER COLUMN updated_at SET NOT NULL;

ALTER TABLE onboarding_email_deliveries ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_onboarding_email_deliveries_email
  ON onboarding_email_deliveries(email);

CREATE INDEX IF NOT EXISTS idx_onboarding_email_deliveries_status
  ON onboarding_email_deliveries(status);

COMMENT ON TABLE onboarding_email_deliveries IS
  'Internal durable onboarding email delivery state keyed by Stripe checkout session.';
COMMENT ON COLUMN onboarding_email_deliveries.password_setup_link IS
  'Sensitive recovery link; only used by server-side onboarding email delivery.';
