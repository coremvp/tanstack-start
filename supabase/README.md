# Supabase Schema Management

This folder contains the Supabase local development setup for the template.
Migrations define schema only. Products and prices are catalog data. The normal
local billing path writes catalog rows from Stripe `product.*` and `price.*`
webhooks while the Stripe CLI listener is running.

Run normal workflow commands from the template root with `./coremvp`. Use raw
provider commands when the provider action itself matters, such as Stripe
fixtures.

Authenticate the Stripe CLI once before running fixture or catalog commands:

```bash
stripe login
```

## Project Structure

```txt
supabase/
├── config.toml
├── migrations/
│   ├── 20230530034610_user.sql
│   ├── 20230530034630_handle_new_user.sql
│   ├── 20230530034640_products_and_pricing.sql
│   ├── 20230530034660_billing.sql
│   ├── 20260601034107_nextjs_hosted_billing_foundations.sql
│   ├── 20260602000000_add_user_billing_profile_columns.sql
│   └── 20260602001000_onboarding_email_deliveries.sql
├── seed/
│   ├── lifetime/20230530040000_seed_data.sql
│   └── recurring/20230530040000_seed_data.sql
└── stripe/
    ├── stripe-fixtures-lifetime.json
    └── stripe-fixtures-subscription.json
```

## Local Reset

For a new or confirmed disposable local database, start Supabase, reset schema,
and inspect the catalog. Reset deletes local data. For an existing database,
apply pending migrations with `bunx supabase migration up --local` instead:

```bash
bunx supabase start
bunx supabase db reset
./coremvp seed status
```

After reset, `products` and `prices` should be empty. That is intentional.
Catalog rows are Stripe data, not migration data.

## Seed Lifetime Billing

Start the Stripe listener in its own terminal:

```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

Copy the displayed signing secret to `STRIPE_WEBHOOK_SECRET` in ignored
`.env.local`, then start or restart the app so the process loads it:

```bash
bun run dev
```

In another terminal, run the Stripe fixture:

```bash
stripe fixtures supabase/stripe/stripe-fixtures-lifetime.json
./coremvp seed status
```

List the generated Stripe objects, then set `NEXT_PUBLIC_STRIPE_MODE=test` in
ignored `.env.local`. Copy the Individual IDs into
`NEXT_PUBLIC_STRIPE_INDIVIDUAL_PRODUCT_ID` and
`NEXT_PUBLIC_STRIPE_INDIVIDUAL_PRICE_ID`; copy the Enterprise (Team) IDs into
`NEXT_PUBLIC_STRIPE_TEAM_PRODUCT_ID` and `NEXT_PUBLIC_STRIPE_TEAM_PRICE_ID`:

```bash
stripe products list --limit 5
stripe prices list --limit 10
```

Use the copyable local block in the
[Environment Variables reference](../src/content/docs/reference/env-vars.mdx#stripe-catalog),
then restart `bun run dev` so the app loads the new catalog.

The expected catalog shape is one-time prices only. Use `./coremvp seed lifetime`
only as a local repair command if the fixture ran while the listener was not
active.

## Seed Subscription Billing

Start the Stripe listener in its own terminal:

```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

Copy the displayed signing secret to `STRIPE_WEBHOOK_SECRET` in ignored
`.env.local`, then start or restart the app so the process loads it:

```bash
bun run dev
```

In another terminal, run the subscription fixture:

```bash
stripe fixtures supabase/stripe/stripe-fixtures-subscription.json
./coremvp seed status
```

List the generated Stripe objects, then set `NEXT_PUBLIC_STRIPE_MODE=test` in
ignored `.env.local`. Copy each Starter, Pro, and Business `prod_*`, monthly
`price_*`, and yearly `price_*` ID into that tier's
`NEXT_PUBLIC_STRIPE_<TIER>_PRODUCT_ID`,
`NEXT_PUBLIC_STRIPE_<TIER>_PRICE_ID_MONTHLY`, and
`NEXT_PUBLIC_STRIPE_<TIER>_PRICE_ID_YEARLY` variables:

```bash
stripe products list --limit 5
stripe prices list --limit 10
```

The [Environment Variables reference](../src/content/docs/reference/env-vars.mdx#stripe-catalog)
lists the exact names in a copyable local block. Restart `bun run dev` after
updating the catalog. Hosted catalog changes require a new build and deployment.

The expected catalog shape is recurring prices only. Use
`./coremvp seed subscription` only as a local repair command if the fixture ran
while the listener was not active.

## Migration Rules

- Keep migrations schema-only.
- Do not insert default products or prices from migrations.
- Do not copy files from `supabase/seed/` into `supabase/migrations/`.
- Follow the Supabase migration rule in [AGENTS.md](../AGENTS.md#supabase) for
  features and schema repairs. Preserve applied migrations in existing apps and
  add a forward migration. Edit original schema only in a new disposable project
  before its migration history has been used.
- Keep billing-mode-specific catalog rows in `supabase/seed/lifetime` or
  `supabase/seed/recurring`.

## Runtime Tables

These tables are billing-mode neutral and belong in migrations:

- `products`
- `prices`
- `customers`
- `subscriptions`
- `stripe_webhook_events`
- `test_email_captures`
- `onboarding_email_deliveries`

`onboarding_email_deliveries` is used by the Stripe webhook onboarding flow in
both lifetime and subscription billing modes. It is not seed data.

## Common Commands

Use `db reset` only for a confirmed disposable local database; it deletes data.
For an existing database, use `bunx supabase migration up --local`.

```bash
bunx supabase start
bunx supabase db reset
./coremvp seed status
./coremvp seed lifetime
./coremvp seed subscription
bunx supabase stop
```

For raw Supabase CLI inspection, run commands from the template root:

```bash
bunx supabase migration list
bunx supabase status
```
