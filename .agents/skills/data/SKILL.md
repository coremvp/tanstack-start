---
name: data
description: Change persisted app data, Drizzle models/repositories, Supabase migrations or data truth in the CoreMVP template; trace writes through stored rows and actual readers.
---

# Data

Read src/lib/db/database.ts, models and the owning repository; inspect the
relevant supabase/migrations files and every consumer of changed fields. Drizzle
is the app-data owner. Supabase Auth is a separate identity authority. The
privileged connection makes service authorization essential; browsers must not
bypass it. Organizations/Projects deny direct anon/authenticated Data API access.

Before editing, name writer -> validator/default -> stored field -> API -> UI or
export. Keep required/null/default meanings congruent in model and SQL. Use a
non-default persisted value in proof so defaults cannot hide a lost field.
Database constraints protect valid states; conditional writes protect concurrent
decisions. Projects stores its organization, name and lifecycle timestamps; its
repository scopes changes to the organization and allowed archived state.

Migrations are schema-only. New feature migrations add the capability to existing
and clean installations while preserving existing rows and defining truthful
defaults for new fields. Follow the Supabase migration rule in AGENTS.md for
feature changes and schema repairs: preserve applied history in existing
installations and add a forward migration. Catalog and proof purchases
are not schema data. Preserve rows you did not intend to change.

Read migration history before local application. Use bunx supabase migration up
--local for pending feature migrations. Reset only a confirmed disposable/new
empty local database; never use reset as a general mismatch fix. Regenerate
src/types/db.ts only when the changed Supabase typed consumer requires it; do
not substitute generated client types for the owning Drizzle model.

Prove clean install and retained-state upgrade when supported, then assert real
row and route/reader behavior. Fixtures/helper-seeded rows must be labelled.
Never read .env files or print connection strings; use ./coremvp env list for
presence and repo-owned local proof for internally loaded credentials.
