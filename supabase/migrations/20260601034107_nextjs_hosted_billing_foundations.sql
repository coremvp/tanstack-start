/**
 * Hosted billing foundations for deterministic customer-path proof.
 *
 * These tables are internal server/runtime tables. RLS is enabled and no public
 * policies are created because the app reads and writes them through the
 * server-side Postgres connection only.
 */

CREATE TYPE stripe_webhook_event_status AS ENUM (
  'processing',
  'completed',
  'failed'
);

CREATE TABLE stripe_webhook_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  status stripe_webhook_event_status NOT NULL,
  attempt_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

ALTER TABLE stripe_webhook_events ENABLE ROW LEVEL SECURITY;

CREATE INDEX idx_stripe_webhook_events_status ON stripe_webhook_events(status);
CREATE INDEX idx_stripe_webhook_events_updated_at ON stripe_webhook_events(updated_at);

COMMENT ON TABLE stripe_webhook_events IS 'Internal Stripe webhook idempotency and retry state.';
COMMENT ON COLUMN stripe_webhook_events.status IS 'processing, completed, or failed state for a Stripe event.id.';
COMMENT ON COLUMN stripe_webhook_events.attempt_count IS 'Number of processing attempts claimed by the server webhook handler.';

CREATE TABLE test_email_captures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id TEXT NOT NULL,
  email TEXT NOT NULL,
  checkout_session_id TEXT NOT NULL,
  delivery_mode TEXT NOT NULL DEFAULT 'test_capture',
  subject TEXT NOT NULL,
  html TEXT NOT NULL,
  text TEXT NOT NULL,
  password_setup_link TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  CONSTRAINT test_email_captures_delivery_mode_check CHECK (delivery_mode = 'test_capture')
);

ALTER TABLE test_email_captures ENABLE ROW LEVEL SECURITY;

CREATE INDEX idx_test_email_captures_lookup
  ON test_email_captures(email, run_id, created_at);

CREATE INDEX idx_test_email_captures_expires_at
  ON test_email_captures(expires_at);

CREATE UNIQUE INDEX idx_test_email_captures_checkout_session
  ON test_email_captures(checkout_session_id);

COMMENT ON TABLE test_email_captures IS 'Internal hosted E2E capture store for onboarding emails in EMAIL_DELIVERY_MODE=test_capture.';
COMMENT ON COLUMN test_email_captures.password_setup_link IS 'Sensitive recovery link; only exposed through the protected test-capture route.';
