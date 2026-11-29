# Template E2E harness

This directory ships the Playwright tests used by the template-local
`./coremvp e2e` commands. Run those commands from the template root; the CLI
uses the repository's root frozen Bun dependency graph and keeps proof output out of Git.

The root package also exposes `test:e2e`, `test:e2e:prod`, `test:e2e:ui`,
`test:e2e:headed`, and `test:e2e:install`. Use `./coremvp` for the named
customer journeys and their environment checks. Install once at the root with
`bun install --frozen-lockfile`; this directory has no separate dependency graph.

For local billing, complete the selected provider's setup and keep its listener
running: [Stripe](../src/content/docs/features/payments.mdx) is the default;
`PAYMENT_PROVIDER=polar` uses [Polar sandbox](../src/content/docs/features/polar.mdx).
Restart the app after saving that listener's signing secret privately in
`.env.local`. Local Polar lifetime proof requires both
`POLAR_INDIVIDUAL_PRODUCT_ID` and `POLAR_TEAM_PRODUCT_ID` because the returning
guest buys the second offer. Subscription proof requires both Pro monthly and
yearly product mappings; it runs both periods. These are test prerequisites;
applications only need mappings for the offers they sell.

For an application with `DEMO_BILLING_PROVIDER_SELECTOR=true`, set
`BILLING_DEMO_PROVIDER=stripe` or `BILLING_DEMO_PROVIDER=polar` when running the
local billing commands to exercise the visible provider selector while leaving
`PAYMENT_PROVIDER` fixed. Both subscription periods are checked. The runtime
still requires test-only settings and configured provider listeners.

Hosted billing lanes remain Stripe-specific. The [hosted Polar setup guide](https://coremvp.com/en/docs/deployment/billing/polar)
is a Next.js reference; TanStack Start hosted qualification has not been established. Production proof targets the URL selected by the CLI
and does not reset its database or create provider catalog objects.

Organizations and Projects are included in the normal migrations. On a clean
local database, start Supabase and the app, then run their authorization lanes:

```bash
bunx supabase start
./coremvp env sync
bun run dev
./coremvp e2e organizations
./coremvp e2e projects
```

These lanes create disposable confirmed local Auth users. Run them only against
the local Supabase project. A pre-existing custom `public.projects` table is a
migration collision; resolve it explicitly instead of resetting retained data.

## Real purchase email

For a local app configured with `EMAIL_DELIVERY_MODE=real`, the focused
`e2e/tests/purchase-email.spec.ts` checks signed-in lifetime, guest lifetime and
monthly subscription confirmation. Set `BILLING_TEST_EMAIL` to an inbox you
control; each buyer uses a unique plus alias. Use `BILLING_DEMO_PROVIDER` to
select a provider in a test-only demo. The app needs its real provider listeners
and Resend sender configuration. These messages are real even though payment
providers are in test mode.

For guest setup, set `COREMVP_ONBOARDING_LINK_SOURCE=customer_email_file`
and point `COREMVP_CUSTOMER_ONBOARDING_LINK_FILE` to an artifact from the
controlled inbox. Provider acceptance, delivery and inbox receipt are separate
observations. Run the focused journey locally.
