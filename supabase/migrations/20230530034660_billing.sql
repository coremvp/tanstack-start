/**
* CUSTOMERS - RECURRING BILLING
* Keep the same customer contract used by the app runtime so checkout, webhooks,
* and dashboard reads all work against one shape in both billing modes.
*/
CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users NOT NULL UNIQUE,
  stripe_customer_id TEXT UNIQUE,
  price_id TEXT REFERENCES prices,
  purchased_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Can view own customer data." ON customers
  FOR SELECT USING (auth.uid() = user_id);

/**
* SUBSCRIPTIONS
* Note: subscriptions are created and managed in Stripe and synced to our DB via Stripe webhooks.
*/
CREATE TYPE subscription_status AS ENUM ('trialing', 'active', 'canceled', 'incomplete', 'incomplete_expired', 'past_due', 'unpaid', 'paused');
CREATE TABLE subscriptions (
  -- Subscription ID from Stripe, e.g. sub_1234.
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users NOT NULL,
  -- The status of the subscription object, one of subscription_status type above.
  status subscription_status,
  -- Set of key-value pairs, used to store additional information about the object in a structured format.
  metadata JSONB,
  -- ID of the price that created this subscription.
  price_id TEXT REFERENCES prices,
  -- Quantity multiplied by the unit amount of the price creates the amount of the subscription.
  quantity INTEGER,
  -- If true the subscription has been canceled by the user and will be deleted at the end of the billing period.
  cancel_at_period_end BOOLEAN,
  -- Time at which the subscription was created.
  created TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::TEXT, NOW()) NOT NULL,
  -- Start of the current period that the subscription has been invoiced for.
  current_period_start TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::TEXT, NOW()) NOT NULL,
  -- End of the current period that the subscription has been invoiced for.
  current_period_end TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::TEXT, NOW()) NOT NULL,
  -- If the subscription has ended, the timestamp of the date the subscription ended.
  ended_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::TEXT, NOW()),
  -- A date in the future at which the subscription will automatically get canceled.
  cancel_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::TEXT, NOW()),
  -- If the subscription has been canceled, the date of that cancellation.
  canceled_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::TEXT, NOW()),
  -- If the subscription has a trial, the beginning of that trial.
  trial_start TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::TEXT, NOW()),
  -- If the subscription has a trial, the end of that trial.
  trial_end TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::TEXT, NOW()),
  -- Number of tokens provisioned monthly.
  tokens_provisioned INTEGER NOT NULL DEFAULT 0,
  -- Stores your customer's payment instruments.
  payment_method JSONB
);
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Can only view own subs data." ON subscriptions FOR SELECT USING (auth.uid() = user_id);

-- Indexes for quick lookup
CREATE INDEX idx_customers_id ON customers(id);
CREATE INDEX idx_customers_user_id ON customers(user_id);
CREATE INDEX idx_customers_stripe_id ON customers(stripe_customer_id);
CREATE INDEX idx_subscriptions_user_id ON subscriptions(user_id);
