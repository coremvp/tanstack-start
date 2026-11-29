# AGENTS.md

Notes for coding agents (Claude Code reads this through `CLAUDE.md`, Codex reads
it directly). This is a TanStack Start SaaS starter: Supabase for auth, Postgres and
storage, Drizzle for app data, Stripe or Polar for billing. Change anything here
to fit your project.

## Commands

```bash
bunx supabase start      # local database, auth and storage (Docker)
./coremvp env sync       # write .env.local from the running Supabase
bun run dev              # http://localhost:3000
bun run lint
bun run test             # unit tests
./coremvp e2e auth       # browser tests; ./coremvp help lists the others
```

Use `bunx supabase ...`, `stripe ...`, `bunx vercel ...` and `cf ...` directly
for provider work.

## How the code fits together

Pages and layouts are file routes in `src/routes`. A request goes from a TanStack Query hook (`src/hooks`) to a Hono route
(`src/api/routes`), then to a service (`src/services`) and its repository
(`src/lib/db`).

- Routes validate input. Services hold the business rules. Repositories hold the
  queries.
- Permissions are checked on the server. Don't trust a flag from the browser.
- Projects (`src/services/projects`, `src/components/projects`) is the example
  feature. Copy its shape for new features.
- UI uses the shadcn components in `src/components/ui` and the theme tokens in
  `src/styles/globals.css`. Change colors there, not in components.
- Site name, URLs and plans live in `src/config/site.config.ts` and
  `src/config/pricing.config.ts`.

## Deploy to Cloudflare Workers

Build with `bun --env-file=.env.cloudflare run build:cloudflare`, check it with
`cf deploy --prebuilt --dry-run`, and deploy with
`cf deploy --prebuilt --secrets-file .env.cloudflare`. Leave out
`--secrets-file` and the Worker loses its secrets. Without
`CLOUDFLARE_HYPERDRIVE_ID`, the build has no database and sign-in stays off.
Only deploy when the human asks. The
[Cloudflare guide](https://coremvp.com/en/docs/deployment/cloudflare) has the
full steps.

## Supabase

- Migrations live in `supabase/migrations` and contain schema only. Products and
  prices go in seed files or Stripe fixtures, not migrations.
- A new feature gets a new forward migration. Don't edit a migration that may
  already run somewhere.
- `bunx supabase db reset` deletes local data. Only run it on a local database
  you can throw away.

## Secrets

- Don't read, print or edit `.env`, `.env.local` or any other env file. Use
  `.env.example` for names and `./coremvp env list` to see which keys are set.
- Only `NEXT_PUBLIC_*` values reach the browser. Everything else stays on the
  server.
- For local Stripe webhooks, the human runs
  `stripe listen --forward-to localhost:3000/api/webhooks/stripe` and copies the
  `whsec_...` value into `.env.local` themselves.

## Skills

Skills live in `.agents/skills` (linked into `.claude/skills`). Start a task with
`/development` in Claude Code or `$development` in Codex.

| Skill | Use it for |
|---|---|
| `development` | A feature, bug fix or UI change, start to finish |
| `frontend` | Pages, components and layout |
| `backend` | Hono routes and services |
| `data` | Drizzle, repositories and migrations |
| `auth` | Sign-in, Organizations and roles |
| `billing` | Stripe, Polar and paid access |
| `local-development` | Setup, env and running tests |
| `product`, `marketing`, `writing`, `seo`, `taste` | Copy, launches and content for your product |
| `lead-agent`, `code-agent`, `review-agent` | Optional plan, build and review roles for bigger changes |

Nothing here deploys, publishes or spends money on its own. Ask the human first.

More: [Coding agents](https://coremvp.com/en/docs/coding-agents) ·
[Deployment](https://coremvp.com/en/docs/deployment)
