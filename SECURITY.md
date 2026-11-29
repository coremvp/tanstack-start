# Security policy

## Report a vulnerability

Please don't report security problems in a public issue, pull request or discussion.

Report them privately instead, in either of these ways:

- On GitHub, open the repository's **Security** tab and choose **Report a vulnerability**
  ([https://github.com/coremvp/tanstack-start/security/advisories/new](https://github.com/coremvp/tanstack-start/security/advisories/new)).
- If that option isn't available, or you can't use GitHub, email
  [support@coremvp.com](mailto:support@coremvp.com) with "Security" in the subject.

Include:

- the commit you tested (`git rev-parse --short HEAD`)
- what an attacker could do, and what they need first (an account, a role, a link)
- the steps to reproduce, ideally from a fresh clone
- any fix you suggest

Leave out real secrets, tokens and personal data. Test only against your own deployment and accounts.

## What happens next

CoreMVP is free and has no paid support. Reports are handled on a best-effort basis, with no
guaranteed response time or fix. Please give us a reasonable chance to look before sharing the
details publicly.

## Your app

Your app lives in your own repository, so a fix published here doesn't reach it automatically.
To pick one up, [take an update](https://coremvp.com/en/docs/deployment/after-launch/take-an-update)
from this repository.

## Scope

In scope: the code in this repository as published.

Out of scope:

- changes you made after cloning
- your hosting, Supabase, billing and email provider settings
- the services themselves (Supabase, Stripe, Polar, Resend, Vercel, Cloudflare). Report those to the provider.
