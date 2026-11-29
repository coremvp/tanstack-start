---
name: backend
description: Implement or review CoreMVP template Hono routes, strict validation, services and repository/provider crossings; use for APIs, business rules, errors or bounded server behavior.
---

# Backend

Read src/api/app.ts, src/api/routes/<owner>.ts, src/api/validation.ts,
src/api/middleware/same-origin-json.ts and the owning src/services and
src/lib/db/repositories files. Check installed Hono and Zod versions before API
choices. This template has embedded Hono; do not create a separate Bun server,
main-app proxy or second API framework.

Routes parse strict inputs and return safe status/messages. Services verify the
Supabase actor, authorize the organization/object, and own business decisions.
Repositories own Drizzle reads and conditional writes. Browser callers use
same-origin /api and never provider secrets or database access.

Use the existing mutation guard for cookie-authenticated writes. New or changed
write bodies use `z.strictObject` to reject unknown fields such as actor, owner,
paid flag or timestamps; `z.object` strips them instead. Foreign Projects and
other objects use the same not-found response as missing ones; Organization
endpoints return forbidden for outsiders, missing organizations and denied roles
alike. Neither leaks existence. Private responses are no-store. Log bounded
outcomes, never tokens, raw secrets or full user/provider payloads.

For lifecycle changes, read then write is insufficient: enforce organization and
allowed current state in the atomic repository update. ProjectRepository.rename,
archive and restore scope the organization/project and archived state; the
service translates unavailable transitions into the appropriate error.

If the requested feature needs retries or background work, define attempt/work
caps, backoff,
retryable versus terminal errors, durable terminal state, external idempotency,
operator status, shutdown and historical repair before adding it.

Test strict input/guard/status at the route seam; prove persistence/permissions
through the real local runtime when those are the outcome. Mocks alone cannot
prove a saved feature. Use data/auth/billing skills at their owning crossings.
