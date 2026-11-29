# Contributing

Thanks for helping improve CoreMVP for TanStack Start. Bug reports, fixes and clearer setup steps are all welcome.

## Before you start

- Search [existing issues](https://github.com/coremvp/tanstack-start/issues) first.
- For a security problem, follow [SECURITY.md](SECURITY.md) instead of opening an issue.
- For a larger change, such as a new feature, a new dependency, or a change to sign-in, billing or the
  database schema, open an issue first to describe it. The template aims to stay small enough to
  read, so not every good idea belongs in it.
- Issues and pull requests are reviewed on a best-effort basis, with no guaranteed response time,
  and not every pull request can be merged.

## Set up

Follow the [Quickstart](https://coremvp.com/en/docs/quickstart) to run the app locally with Supabase.
Repository conventions, for you and your coding agent, are in [AGENTS.md](AGENTS.md).

## Make the change

- Keep one change per pull request.
- Follow the existing structure: API routes in Hono, product rules in services, database access in
  repositories, and SQL migrations for schema changes.
- Don't commit `.env` files, keys or personal data.

## Check it

Run these before you open the pull request:

```sh
bun run lint
bun run test
bun run build
```

If you changed a flow that has a browser test, run it too, with the app and local Supabase running.
For example:

```sh
./coremvp e2e projects
```

Other suites include `auth`, `organizations` and `billing:subscription`; see the README for more
examples. Billing suites need provider test-mode setup; see the
[Billing](https://coremvp.com/en/docs/billing) Docs.

## Open the pull request

Say what changed and why, link the issue, list the checks you ran, and add screenshots for visible
changes. If a check couldn't run, say which one and why.

## License

Section 5 of the [Apache License 2.0](LICENSE) covers contributions you intentionally submit
for inclusion in this project.
