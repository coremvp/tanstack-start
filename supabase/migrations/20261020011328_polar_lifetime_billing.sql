-- Additive lifetime provider support. Existing Stripe catalog, customer,
-- subscription and webhook records are preserved on upgrades.
CREATE TABLE public.polar_checkouts (
  checkout_id TEXT PRIMARY KEY,
  environment TEXT NOT NULL CHECK (environment IN ('sandbox', 'production')),
  organization_id TEXT NOT NULL,
  tier_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  price_id TEXT NOT NULL,
  catalog_amount INTEGER NOT NULL CHECK (catalog_amount >= 0),
  currency TEXT NOT NULL,
  guest BOOLEAN NOT NULL,
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  email TEXT,
  customer_id TEXT,
  order_id TEXT,
  purchased_at TIMESTAMPTZ,
  e2e_run_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT polar_checkouts_buyer_check CHECK (guest OR (user_id IS NOT NULL AND email IS NOT NULL)),
  CONSTRAINT polar_checkouts_purchase_check CHECK (purchased_at IS NULL OR
    (order_id IS NOT NULL AND user_id IS NOT NULL AND customer_id IS NOT NULL AND email IS NOT NULL))
);
CREATE UNIQUE INDEX polar_checkouts_order_id_idx ON public.polar_checkouts(order_id);
CREATE INDEX polar_checkouts_user_id_idx ON public.polar_checkouts(user_id);
ALTER TABLE public.polar_checkouts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.polar_checkouts FROM anon, authenticated;

CREATE TABLE public.polar_webhook_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('processing', 'completed', 'failed')),
  claim_token UUID NOT NULL,
  attempt_count INTEGER NOT NULL DEFAULT 1 CHECK (attempt_count > 0),
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.polar_webhook_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.polar_webhook_events FROM anon, authenticated;
