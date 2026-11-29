# CoreMVP for TanStack Start

A free, open-source SaaS starter. Sign-in, teams, billing, Docs and browser
tests are already built, so you can start on the part only your product has.

No license fee, no seat limit, and you can hand the code to a client.

[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)
[![TanStack Start](https://img.shields.io/badge/TanStack-Start-black)](https://tanstack.com/start)
[![Live demo](https://img.shields.io/badge/demo-live-orange)](https://tanstack-start.developer-antoine.workers.dev)

[Live demo](https://tanstack-start.developer-antoine.workers.dev) · [Documentation](https://coremvp.com/en/docs) · [Next.js version](https://github.com/coremvp/nextjs)

![A tour of the CoreMVP dashboard: overview, Projects, Organizations and Billing](.github/readme/dashboard.gif)

## What you get

**The app**

- **Sign-in:** email and password, magic links and Google, through Supabase Auth.
- **Teams:** every user gets a personal Organization. Shared Organizations have owner, admin and member roles, plus invitations.
- **Projects:** a complete example feature (create, rename, archive, restore) with role checks, ready to copy for your own.
- **Billing:** Stripe or Polar, with one-time (lifetime) and subscription plans, a customer portal and verified webhooks.
- **Account:** settings, private file uploads and profile pictures.
- **Email:** purchase and onboarding emails through Resend.

**The site around it**

- A landing page, pricing, Blog, changelog and a full Docs site, with SEO metadata and a sitemap.
- English and French in the dashboard, with a guide to add your own language or remove translations.

**The safety net**

- Unit tests plus Playwright browser tests for sign-in, teams, Projects and both billing modes.
- Instructions and skills so Claude Code or Codex can work in the codebase safely.

![Scrolling the CoreMVP landing page](.github/readme/landing.gif)

![Switching the dashboard from English to French](.github/readme/language.gif)

## Built with

[TanStack Start](https://tanstack.com/start) and [TanStack Router](https://tanstack.com/router) ·
[React 19](https://react.dev) ·
[Supabase](https://supabase.com) (Postgres, Auth, Storage) ·
[Drizzle](https://orm.drizzle.team) ·
[Hono](https://hono.dev) for the `/api` routes ·
[TanStack Query](https://tanstack.com/query) ·
[Tailwind CSS 4](https://tailwindcss.com) ·
[Stripe](https://stripe.com) or [Polar](https://polar.sh) ·
[Fumadocs](https://fumadocs.dev) ·
[Playwright](https://playwright.dev)

## Quick start

You need [Bun](https://bun.sh), [Docker](https://www.docker.com) and Node.js
22.23.4+ or 24.22.1+ (24 is the reference).

Click **Use this template** at the top of this page, or clone it:

```bash
git clone https://github.com/coremvp/tanstack-start my-app
cd my-app
bun install --frozen-lockfile
bunx supabase start     # local database, auth and storage in Docker
./coremvp env sync      # writes .env.local from the running Supabase
bun run dev
```

Open [http://localhost:3000](http://localhost:3000) and create an account. To
look around without signing in, open
[/demo/dashboard](http://localhost:3000/demo/dashboard) for the sample-data
dashboard.

The [Run locally](https://coremvp.com/en/docs/tanstack-start/run-locally) guide covers
the first-run migration check, test payments and the browser tests.

## Billing

Stripe is the default. Set `PAYMENT_PROVIDER=polar` to use Polar instead. Both
support one-time and subscription plans. To try checkout locally, follow
[Stripe](https://coremvp.com/en/docs/billing/stripe) or
[Polar](https://coremvp.com/en/docs/billing/polar). It takes a few minutes with
the provider's CLI and test mode.

## Deploy

Deploy to [Vercel](https://coremvp.com/en/docs/deployment/vercel), any Node.js host (`bun run build`, then
`bun run start`), or [Cloudflare Workers](https://coremvp.com/en/docs/deployment/cloudflare), with a
hosted [Supabase](https://coremvp.com/en/docs/deployment/supabase) project.
After that, every merge to `main` can ship through your host's Git connection
([Ship on merge](https://coremvp.com/en/docs/deployment/ship-on-merge)).

## How the code is organized

```text
src/routes/       Pages and server routes (TanStack Router, file-based)
src/api/          The Hono app behind /api/*
src/services/     Business logic, one folder per domain
src/lib/db/       Database access with Drizzle
src/hooks/        TanStack Query hooks the UI calls
src/components/   UI
src/content/      Docs, Blog and changelog (MDX)
supabase/         Migrations and local Supabase config
e2e/              Playwright browser tests
```

A request flows from the UI hook to a Hono route, then to a service and its
repository. More in [Project structure](https://coremvp.com/en/docs/tanstack-start/project-structure)
and [Application architecture](https://coremvp.com/en/docs/application-architecture).

## Working with coding agents

`AGENTS.md` and the skills in `.agents/skills` show Claude Code and Codex how
this codebase works. Start a task with `/development` in Claude Code or
`$development` in Codex. You bring your own agent; anything that publishes,
deploys or spends money still waits for your approval. See
[Coding agents](https://coremvp.com/en/docs/coding-agents).

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md)
first. Report security problems privately as described in
[SECURITY.md](SECURITY.md).

## License

[Apache License 2.0](LICENSE). Use it for personal, client and commercial work.
If you publish a fork, give it a different name; see
[Section 6](LICENSE) for the trademark terms.
