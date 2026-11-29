---
name: local-development
description: Use when working locally in the experimental TanStack Start port of the CoreMVP template, checking env setup, Supabase, Vercel link state, builds, or local runtime and E2E commands.
---

# Local Development

## First Checks

Run redacted diagnostics instead of reading secret files:

```bash
./coremvp env list
```

Use `./coremvp env list` to see whether expected keys and generated artifacts exist. It never prints values.

## Local Runtime

```bash
bunx supabase start
./coremvp env sync
bun run dev
```

The local stack uses root `supabase/` and local `.env.local`. Start Supabase
before syncing the environment so `./coremvp env sync` reads the active local
instance. Keep `bun run dev` in the foreground, stop it with `Ctrl+C`, and stop
Supabase with `bunx supabase stop` when finished.

## Billing Runtime

Choose the local provider from PAYMENT_PROVIDER: Stripe is the default;
`polar` selects Polar for new lifetime and recurring checkout. Follow the
existing setup in src/content/docs/features/payments.mdx for Stripe or
src/content/docs/features/polar.mdx for Polar. Do not require Stripe credentials
or catalog setup for a Polar-only local app.

For Stripe, a human runs the listener in their own terminal:

```bash
stripe login
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

For Polar, configure the sandbox organization and offers through the linked
guide, then keep its listener running in the sandbox CLI terminal:

```bash
polar listen http://localhost:3000/api/webhooks/polar --org <sandbox-organization-id>
```

Keep `POLAR_ENVIRONMENT=sandbox` explicit for local Polar proof. The human saves
the selected listener's secret as STRIPE_WEBHOOK_SECRET or POLAR_WEBHOOK_SECRET
in ignored `.env.local`, then restarts `bun run dev`. Never read, print or log
secret values. Local billing lanes use that already-running provider listener.

## Focused Unit Tests

```bash
bun --no-env-file test --preload ./src/tests/test-setup.ts ./src/tests/<file>.test.ts
bun run test
```

The first runs one file (keep the `./` so Bun reads a path, not a name filter);
`bun run test` runs all of `src/tests`. Both use synthetic test settings without
loading local secret files. Tests and output must never print env values. Pure and mocked tests
prove route, policy or service logic, not database, session or provider
behavior; use the E2E commands below for those.

For Stripe, set `NEXT_PUBLIC_STRIPE_MODE=test` and your test account's public catalog
inputs from `.env.example` before billing proof. IDs come only from environment
settings; a missing Price ID leaves that offer unavailable in either mode. Local and preview
can use test mode with production builds.
Production customer payments require `NEXT_PUBLIC_STRIPE_MODE=live`, the sold
offers' own live mappings, and a matching live server key. The live key override is
ignored in test mode. Restart local dev or rebuild hosted apps after changing
public catalog inputs. Keep displayed amounts in `src/config/pricing.config.ts`
aligned with the configured Stripe prices.

For Polar, use the sandbox settings and server-only product mappings from
src/config/payments.ts and the Polar guide. The local subscription lane needs
both Pro monthly and yearly offers. Missing offer mappings leave those choices
unavailable. Keep pricing.config.ts copy aligned with the configured offers.

## E2E Proof

Run the canonical focused commands from the template root:

```bash
./coremvp e2e auth
./coremvp e2e organizations
./coremvp e2e projects
./coremvp e2e billing:lifetime
./coremvp e2e billing:subscription
./coremvp prod e2e auth
./coremvp prod e2e billing:lifetime
./coremvp prod e2e billing:subscription
```

The first five commands target the local runtime; local billing selects the
configured provider. The last three target the production deployment. Hosted
billing lanes remain Stripe-specific. The hosted Polar guide is a Next.js
reference; see the [hosted deployment status](../../../src/content/docs/deployment/index.mdx#hosted-deployment-status). `prod` does not mean preview, staging, or local.

## Provider Checks

```bash
bunx supabase status
bunx supabase login
bunx supabase link --project-ref <project-ref>
bunx supabase db push

bunx vercel whoami
bunx vercel teams ls

# Personal account project
bunx vercel project ls
bunx vercel link --project <project-name>

# Team project
bunx vercel project ls --scope <team-slug>
bunx vercel link --project <project-name> --scope <team-slug>
bunx vercel env ls production
bunx vercel deploy --prod
./coremvp prod e2e smoke <production-url>
```

Personal account projects omit `--scope`. Team projects use the slug shown by
`bunx vercel teams ls`. Stop if the selected identity, team, or project does not
match the intended Production deployment.

Configure hosted Auth in [Supabase URL Configuration](https://supabase.com/dashboard/project/_/auth/url-configuration).
Supabase and Vercel commands own provider state. Production smoke checks only
deployed route liveness.

Do not inspect `.env` files directly. If a value appears missing, ask the user
to confirm it is set through the provider's interactive CLI prompt or Dashboard.

Use the one customer Codex policy documented at
<https://coremvp.com/en/docs/coding-agents#approve-coremvp-cli-commands-in-codex>. It prompts on `./coremvp prod ...` and
does not replace the CLI's own argument validation.

## Invariants

- `DATABASE_URL` and provider secrets stay server-side.
- Public browser config must use `NEXT_PUBLIC_*`.
- `supabase/.temp/` and `.vercel/` metadata are generated artifacts and should stay ignored.
