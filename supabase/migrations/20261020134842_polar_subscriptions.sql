-- Add recurring Polar ownership without changing retained Stripe/lifetime rows.
ALTER TABLE public.polar_checkouts
  ADD COLUMN purpose TEXT NOT NULL DEFAULT 'lifetime',
  ADD COLUMN billing_period TEXT,
  ADD COLUMN subscription_id TEXT,
  ADD CONSTRAINT polar_checkouts_purpose_check CHECK (
    purpose IN ('lifetime', 'subscription') AND
    (purpose = 'lifetime' OR (guest = false AND billing_period IS NOT NULL AND billing_period IN ('monthly', 'yearly') AND purchased_at IS NULL))
  );

CREATE TABLE public.polar_subscriptions (
  id TEXT NOT NULL,
  environment TEXT NOT NULL,
  organization_id TEXT NOT NULL,
  checkout_id TEXT NOT NULL REFERENCES public.polar_checkouts(checkout_id),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL,
  tier_id TEXT NOT NULL,
  billing_period TEXT NOT NULL,
  product_id TEXT NOT NULL,
  price_id TEXT NOT NULL,
  catalog_amount INTEGER NOT NULL,
  currency TEXT NOT NULL,
  status TEXT NOT NULL,
  provider_modified_at TIMESTAMPTZ NOT NULL,
  current_period_start TIMESTAMPTZ NOT NULL,
  current_period_end TIMESTAMPTZ NOT NULL,
  trial_start TIMESTAMPTZ,
  trial_end TIMESTAMPTZ,
  trial_verified BOOLEAN NOT NULL DEFAULT false,
  cancel_at_period_end BOOLEAN NOT NULL DEFAULT false,
  ends_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  funded_from TIMESTAMPTZ,
  funded_through TIMESTAMPTZ,
  funding_order_id TEXT,
  funding_item_id TEXT,
  funding_order_created_at TIMESTAMPTZ,
  funding_offer JSONB,
  reconciliation_required BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (environment, id),
  CONSTRAINT polar_subscriptions_environment_check CHECK (environment IN ('sandbox', 'production')),
  CONSTRAINT polar_subscriptions_period_check CHECK (billing_period IN ('monthly', 'yearly') AND current_period_start < current_period_end),
  CONSTRAINT polar_subscriptions_status_check CHECK (status IN ('incomplete','incomplete_expired','trialing','active','past_due','canceled','unpaid','paused')),
  CONSTRAINT polar_subscriptions_amount_check CHECK (catalog_amount >= 0),
  CONSTRAINT polar_subscriptions_funding_check CHECK (
    (funded_from IS NULL AND funded_through IS NULL AND funding_order_id IS NULL AND funding_item_id IS NULL AND funding_offer IS NULL AND funding_order_created_at IS NULL) OR
    (funded_from IS NOT NULL AND funded_through IS NOT NULL AND funded_from < funded_through AND funding_order_id IS NOT NULL AND funding_item_id IS NOT NULL AND funding_offer IS NOT NULL AND funding_order_created_at IS NOT NULL)
  )
);
CREATE UNIQUE INDEX polar_subscriptions_checkout_id_idx ON public.polar_subscriptions(checkout_id);
CREATE INDEX polar_subscriptions_user_id_idx ON public.polar_subscriptions(user_id);
ALTER TABLE public.polar_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.polar_subscriptions FROM anon, authenticated;
