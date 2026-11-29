---
name: auth
description: Implement Supabase identity, sessions and organization/object permissions in the CoreMVP template; use for protected features, login, tenancy, roles or account lifecycle.
---

# Auth and authority

Read src/lib/supabase/server.ts, session.ts, middleware.ts, src/start.ts and
src/services/organizations/{service,permissions}.ts before changing authority.
Use this repository's installed Supabase SSR/JS APIs. Supabase Auth owns identity;
do not introduce another auth library. Never trust browser getSession, decoded cookies or selected Organization
as permission proof. Existing services use server getUser for a verified actor;
Projects rejects missing/anonymous actors.

Read organizations.ownerUserId and memberships through the repository. Owner is
the persisted owner, not an editable membership role. Policies live in
src/services/organizations/permissions.ts; user-supplied role/organization flags
cannot grant access. Scope project operations to the authorized organization.
Project/object routes give outsiders and missing objects the same not-found;
visible members denied a protected action receive forbidden. Organization
endpoints return forbidden for outsiders, missing organizations and denied roles
alike, which still hides existence. Recheck at the service even if the UI hides
the action.

Projects: owner/admin create, rename, archive and restore; owner/admin/member
read. These rules come from the organization action policy and are rechecked by
the Project service. Archived Projects cannot be renamed. Organization membership
owns current Project access; existing personal organizations also work.

Keep publishable config separate from server-only keys. Preserve same-origin
write guards and cookie refresh paths. Privileged database credentials never
replace user authorization. Use ./coremvp e2e auth, organizations or projects
for the affected path with disposable local accounts and reject cases. Do not
change production provider settings or read/paste secret values.
