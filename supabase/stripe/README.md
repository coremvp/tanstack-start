# Stripe Fixtures

This directory contains Stripe fixture files for creating test products and prices.

## Setup

### Prerequisites

1. Install Stripe CLI:
```bash
brew install stripe/stripe-cli/stripe
```

2. Login to Stripe:
```bash
stripe login
```

## Creating Test Products & Prices

### Lifetime Billing

Keep the local listener running in one terminal:

```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

From another terminal at the template root, create the lifetime catalog:

```bash
stripe fixtures supabase/stripe/stripe-fixtures-lifetime.json
```

This creates the Individual and Enterprise products with one-time prices. The
listener forwards the resulting product and price events so the app database
receives the same catalog.

### Subscription Billing

Keep the listener running, then create the recurring catalog from another
terminal:

```bash
stripe fixtures supabase/stripe/stripe-fixtures-subscription.json
```

This creates the Starter, Pro, and Business products with monthly and yearly
prices.

### After Running Fixtures

Inspect the generated provider objects with Stripe CLI:

```bash
stripe products list --limit 5
stripe prices list --limit 10
```

Set `NEXT_PUBLIC_STRIPE_MODE=test` in ignored `.env.local`, then copy the generated
IDs into the environment variables for the billing mode you are configuring.
The [Environment Variables reference](../../src/content/docs/reference/env-vars.mdx#stripe-catalog)
provides copyable local and production blocks.

| Tier | Product variable | Price variable |
| --- | --- | --- |
| Individual | `NEXT_PUBLIC_STRIPE_INDIVIDUAL_PRODUCT_ID` | `NEXT_PUBLIC_STRIPE_INDIVIDUAL_PRICE_ID` |
| Enterprise (Team) | `NEXT_PUBLIC_STRIPE_TEAM_PRODUCT_ID` | `NEXT_PUBLIC_STRIPE_TEAM_PRICE_ID` |
| Starter | `NEXT_PUBLIC_STRIPE_STARTER_PRODUCT_ID` | `NEXT_PUBLIC_STRIPE_STARTER_PRICE_ID_MONTHLY`, `NEXT_PUBLIC_STRIPE_STARTER_PRICE_ID_YEARLY` |
| Pro | `NEXT_PUBLIC_STRIPE_PRO_PRODUCT_ID` | `NEXT_PUBLIC_STRIPE_PRO_PRICE_ID_MONTHLY`, `NEXT_PUBLIC_STRIPE_PRO_PRICE_ID_YEARLY` |
| Business | `NEXT_PUBLIC_STRIPE_BUSINESS_PRODUCT_ID` | `NEXT_PUBLIC_STRIPE_BUSINESS_PRICE_ID_MONTHLY`, `NEXT_PUBLIC_STRIPE_BUSINESS_PRICE_ID_YEARLY` |

Restart `bun run dev` after changing local catalog inputs. Hosted catalog changes
require a new build and deployment because Vite embeds the explicitly referenced
`import.meta.env.NEXT_PUBLIC_*` values at build time. Live mode requires your own
live IDs and a matching live Stripe key.

Preserve the existing tier names, display prices, descriptions, and feature
lists in `src/config/pricing.config.ts` unless you are intentionally changing the
offer. The pricing cards and checkout approval logic read the same resolved
catalog from that file.

## Metadata

The fixtures include metadata for tracking:
- `tier`: "individual" or "enterprise"
- `access_level`: "full" (all users get full access)
- `priority_support`: "true" (enterprise only)

This metadata can be used in webhooks to determine user permissions and features.

## Testing Webhooks Locally

To test Stripe webhooks locally:

```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

Copy the displayed signing secret to `STRIPE_WEBHOOK_SECRET` in ignored
`.env.local` while keeping the forwarder running. Restart `bun run dev` so the
app loads the active signing secret.

## Test Cards

Use these test cards in Stripe checkout:

- **Success**: 4242 4242 4242 4242
- **Decline**: 4000 0000 0000 0002
- **3D Secure**: 4000 0025 0000 3155

Use any future expiry date and any 3-digit CVC.
