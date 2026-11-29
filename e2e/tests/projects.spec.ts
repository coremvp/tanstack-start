import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import {
  localUrl,
  localSupabase,
  localDatabase,
  cleanupLocalAuthUser,
} from "../utils/local-fixtures";
import { signIn as signInUser } from "../utils/auth";
import { browserJson as projectApi } from "../utils/browser-api";
import { readFile } from "node:fs/promises";
import { localCleanup } from "../utils/local-cleanup";

const registerCleanup = localCleanup(test);

const password = "Projects123!";

const supportedOrganizationsSchema = `
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_user_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint organizations_name_valid check (
    name = btrim(name) and char_length(name) between 1 and 80
  )
);

create table public.organization_memberships (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (organization_id, user_id),
  constraint organization_memberships_role_valid check (role in ('admin', 'member'))
);

create index organization_memberships_user_organization_idx
  on public.organization_memberships (user_id, organization_id);

create table public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null,
  role text not null,
  token_hash text not null,
  invited_by uuid references auth.users(id) on delete set null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint organization_invitations_email_valid check (
    email = lower(btrim(email)) and char_length(email) between 3 and 320
  ),
  constraint organization_invitations_role_valid check (role in ('admin', 'member')),
  constraint organization_invitations_token_hash_valid check (token_hash ~ '^[0-9a-f]{64}$'),
  constraint organization_invitations_expiry_valid check (expires_at > created_at),
  constraint organization_invitations_token_hash_unique unique (token_hash),
  constraint organization_invitations_organization_email_unique unique (organization_id, email)
);

create index organization_invitations_organization_idx
  on public.organization_invitations (organization_id);

alter table public.organizations enable row level security;
alter table public.organization_memberships enable row level security;
alter table public.organization_invitations enable row level security;

revoke all on table public.organizations from anon, authenticated;
revoke all on table public.organization_memberships from anon, authenticated;
revoke all on table public.organization_invitations from anon, authenticated;
`;

const moveShippedProjectTables = `
create schema projects_migration_saved;
alter table public.projects set schema projects_migration_saved;
alter table public.organization_memberships set schema projects_migration_saved;
alter table public.organization_invitations set schema projects_migration_saved;
alter table public.organizations set schema projects_migration_saved;
`;

class RollbackProof extends Error {}

async function signIn(page: Page, email: string) {
  await signInUser(page, { email, password });
}

test("Organization Projects persist and reject foreign authority through browser, API, and Postgres", async ({
  browser,
  request,
}) => {
  const url = localUrl("NEXT_PUBLIC_SUPABASE_URL");
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!publishableKey)
    throw new Error("Projects E2E requires a local publishable key.");
  const admin = localSupabase();
  const sql = localDatabase();
  const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const emailA = `project-owner-${runId}@example.test`;
  const emailB = `project-other-${runId}@example.test`;
  const userIds: string[] = [];
  const projectIds: string[] = [];
  const organizationIds: string[] = [];
  let personalA = "";
  let personalB = "";
  let sharedProjectId = "";
  const contexts: BrowserContext[] = [];
  registerCleanup(async () => {
    const contextClosures = await Promise.allSettled(
      contexts.map((context) => context.close()),
    );
    try {
      for (const id of [...projectIds, sharedProjectId]) {
        if (!id) continue;
        await sql`delete from public.projects where id = ${id}`;
      }
      for (const id of [...organizationIds, personalA, personalB]) {
        if (id) await sql`delete from public.organizations where id = ${id}`;
      }
      for (const [index, id] of userIds.entries()) {
        await cleanupLocalAuthUser(id, [emailA, emailB][index]);
      }
      for (const id of [...projectIds, sharedProjectId]) {
        if (!id) continue;
        expect(
          (await sql`select id from public.projects where id = ${id}`).length,
        ).toBe(0);
      }
      for (const id of userIds)
        expect(
          (await sql`select id from auth.users where id = ${id}`).length,
        ).toBe(0);
    } finally {
      await sql.end({ timeout: 5 });
    }
    const failedClose = contextClosures.find(
      (result) => result.status === "rejected",
    );
    if (failedClose?.status === "rejected") throw failedClose.reason;
  });

  for (const email of [emailA, emailB]) {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error || !data.user)
      throw new Error(
        `Unable to create local Projects test user: ${error?.message}`,
      );
    userIds.push(data.user.id);
  }
  const contextA = await browser.newContext();
  contexts.push(contextA);
  const contextB = await browser.newContext();
  contexts.push(contextB);
  const pageA = await contextA.newPage();
  const pageB = await contextB.newPage();
  const unauthenticated = await request.get(
    "/api/projects?organizationId=00000000-0000-4000-8000-000000000001",
  );
  expect(unauthenticated.status()).toBe(401);
  await signIn(pageA, emailA);
  await signIn(pageB, emailB);
  const organizationsA = await projectApi(pageA, "/api/organizations");
  const organizationsB = await projectApi(pageB, "/api/organizations");
  personalA = organizationsA.body.data.find(
    (item: { kind: string }) => item.kind === "personal",
  )?.id;
  personalB = organizationsB.body.data.find(
    (item: { kind: string }) => item.kind === "personal",
  )?.id;
  expect(personalA).toMatch(/^[0-9a-f-]{36}$/);
  expect(personalB).toMatch(/^[0-9a-f-]{36}$/);
  expect(personalA).not.toBe(personalB);
  const sharedOrganizationName = `Project workspace ${runId}`;
  const sharedOrganization = await projectApi(pageA, "/api/organizations", {
    method: "POST",
    body: { name: sharedOrganizationName },
  });
  expect(sharedOrganization.status).toBe(201);
  organizationIds.push(sharedOrganization.body.data.id);

  await pageA.goto("/dashboard/projects");
  await expect(pageA.getByText("No active Projects yet.")).toBeVisible();
  await pageA.route(
    "**/api/projects?organizationId=*&archived=false",
    (route) => route.abort(),
  );
  await pageA.reload();
  await expect(
    pageA.getByRole("alert").filter({ hasText: "Unable to load Projects" }),
  ).toBeVisible();
  await pageA.unroute("**/api/projects?organizationId=*&archived=false");
  await pageA.reload();
  await expect(pageA.getByText("No active Projects yet.")).toBeVisible();
  const displayName = `Customer portal ${runId}`;
  await pageA.getByRole("button", { name: "New project" }).click();
  await pageA.getByLabel("Project name").fill(displayName);
  const createdResponse = pageA.waitForResponse(
    (item) =>
      item.url().endsWith("/api/projects") &&
      item.request().method() === "POST",
  );
  await pageA.getByRole("button", { name: "Create Project" }).click();
  const created = (await (await createdResponse).json()) as {
    data: { id: string; name: string };
  };
  projectIds.push(created.data.id);
  expect(created.data.name).toBe(displayName);
  expect(created.data.id).toMatch(/^[0-9a-f-]{36}$/);
  await expect(pageA).toHaveURL(
    new RegExp(`/dashboard/projects/${created.data.id}$`),
  );
  await pageA.reload();
  await expect(pageA.getByRole("heading", { name: displayName })).toBeVisible();
  await pageA.getByRole("button", { name: /^Project:/ }).click();
  await pageA.getByRole("menuitem", { name: "All Projects" }).click();
  await expect(
    pageA.getByRole("link", { name: new RegExp(displayName) }),
  ).toBeVisible();

  const duplicate = await projectApi(pageA, "/api/projects", {
    method: "POST",
    body: { organizationId: personalA, name: displayName },
  });
  expect(duplicate.status).toBe(201);
  projectIds.push(duplicate.body.data.id);
  expect(duplicate.body.data.id).not.toBe(created.data.id);
  const expectDuplicateUnchanged = async () => {
    const sibling = await projectApi(
      pageA,
      `/api/projects/${duplicate.body.data.id}`,
    );
    expect(sibling.status).toBe(200);
    expect(sibling.body.data).toMatchObject({
      id: duplicate.body.data.id,
      organizationId: personalA,
      name: displayName,
      archivedAt: null,
    });
  };
  for (let index = 0; index < 21; index += 1) {
    const result = await projectApi(pageA, "/api/projects", {
      method: "POST",
      body: { organizationId: personalA, name: `Additional ${index}` },
    });
    expect(result.status).toBe(201);
    projectIds.push(result.body.data.id);
  }
  const firstPage = await projectApi(
    pageA,
    `/api/projects?organizationId=${personalA}&archived=false`,
  );
  expect(firstPage.status).toBe(200);
  expect(firstPage.body.data).toHaveLength(20);
  expect(firstPage.body.nextCursor).toBeTruthy();
  const secondPage = await projectApi(
    pageA,
    `/api/projects?organizationId=${personalA}&archived=false&cursor=${encodeURIComponent(firstPage.body.nextCursor)}`,
  );
  expect(secondPage.status).toBe(200);
  expect(secondPage.body.data).toHaveLength(3);
  expect(secondPage.body.nextCursor).toBeNull();
  expect(
    new Set(
      [...firstPage.body.data, ...secondPage.body.data].map(
        (project: { id: string }) => project.id,
      ),
    ).size,
  ).toBe(23);
  await pageA.reload();
  await pageA.getByRole("button", { name: "Project: All Projects" }).click();
  await pageA.getByRole("menuitem", { name: "Load more Projects" }).click();
  await pageA.getByRole("menuitem", { name: "Additional 0" }).click();
  await expect(
    pageA.getByRole("heading", { name: "Additional 0" }),
  ).toBeVisible();
  await expect(pageA).toHaveURL(/\/dashboard\/projects\/[0-9a-f-]{36}$/);
  await pageA.reload();
  await expect(
    pageA.getByRole("button", { name: "Project: Additional 0" }),
  ).toBeVisible();
  await pageA.getByRole("button", { name: "Project: Additional 0" }).click();
  await pageA.getByRole("menuitem", { name: "All Projects" }).click();
  await expect(pageA).toHaveURL(/\/dashboard\/projects$/);
  const invalid = await projectApi(pageA, "/api/projects", {
    method: "POST",
    body: { organizationId: personalA, name: "   ", ownerId: userIds[1] },
  });
  expect(invalid.status).toBe(400);

  await pageA.goto(`/dashboard/projects/${created.data.id}`);
  const renamed = `Renamed portal ${runId}`;
  await pageA.getByLabel("Project name").fill(renamed);
  await pageA.getByRole("button", { name: "Save name" }).click();
  await expect(pageA.getByRole("heading", { name: renamed })).toBeVisible();
  await expectDuplicateUnchanged();
  await pageA.reload();
  await expect(pageA.getByRole("heading", { name: renamed })).toBeVisible();
  await pageA.getByRole("button", { name: "Archive Project" }).click();
  await expect(
    pageA.getByRole("button", { name: "Restore Project" }),
  ).toBeVisible();
  const archived =
    await sql`select archived_at from public.projects where id = ${created.data.id}`;
  expect(archived[0]?.archived_at).not.toBeNull();
  await expect(
    pageA.getByRole("button", { name: `Project: ${renamed}` }),
  ).toBeVisible();
  await expectDuplicateUnchanged();
  expect(
    (
      await projectApi(pageA, `/api/projects/${created.data.id}`, {
        method: "PATCH",
        body: { action: "archive" },
      })
    ).status,
  ).toBe(200);
  expect(
    (
      await sql`select archived_at from public.projects where id = ${created.data.id}`
    )[0]?.archived_at?.getTime(),
  ).toBe(archived[0]?.archived_at?.getTime());
  expect(
    (
      await projectApi(pageA, `/api/projects/${created.data.id}`, {
        method: "PATCH",
        body: { action: "rename", name: "Denied" },
      })
    ).status,
  ).toBe(409);
  await pageA.reload();
  await expect(
    pageA.getByRole("button", { name: `Project: ${renamed}` }),
  ).toBeVisible();
  const archivedSibling = await projectApi(
    pageA,
    `/api/projects/${duplicate.body.data.id}`,
    { method: "PATCH", body: { action: "archive" } },
  );
  expect(archivedSibling.status).toBe(200);
  expect(archivedSibling.body.data.archivedAt).toBeTruthy();
  await pageA.getByRole("button", { name: "Restore Project" }).click();
  await expect(
    pageA.getByRole("button", { name: "Archive Project" }),
  ).toBeVisible();
  expect(
    (
      await sql`select archived_at from public.projects where id = ${created.data.id}`
    )[0]?.archived_at,
  ).toBeNull();
  const siblingAfterRestore = await projectApi(
    pageA,
    `/api/projects/${duplicate.body.data.id}`,
  );
  expect(siblingAfterRestore.status).toBe(200);
  expect(siblingAfterRestore.body.data).toMatchObject({
    id: duplicate.body.data.id,
    organizationId: personalA,
    name: displayName,
    archivedAt: archivedSibling.body.data.archivedAt,
  });
  expect(
    (
      await projectApi(pageA, `/api/projects/${created.data.id}`, {
        method: "PATCH",
        body: { action: "restore" },
      })
    ).status,
  ).toBe(200);
  expect(
    (
      await sql`select archived_at from public.projects where id = ${created.data.id}`
    )[0]?.archived_at,
  ).toBeNull();

  await pageB.goto("/dashboard/projects");
  await expect(pageB.getByText("No active Projects yet.")).toBeVisible();
  expect(
    (await projectApi(pageB, `/api/projects/${created.data.id}`)).status,
  ).toBe(404);
  for (const action of [
    { action: "rename", name: "Foreign" },
    { action: "archive" },
    { action: "restore" },
  ]) {
    expect(
      (
        await projectApi(pageB, `/api/projects/${created.data.id}`, {
          method: "PATCH",
          body: action,
        })
      ).status,
    ).toBe(404);
  }
  await pageB.goto(`/dashboard/projects/${created.data.id}`);
  await expect(
    pageB.getByText("Project not found or inaccessible."),
  ).toBeVisible();
  const stored =
    await sql`select organization_id, name, archived_at from public.projects where id = ${created.data.id}`;
  expect(stored[0]?.organization_id).toBe(personalA);
  expect(stored[0]?.name).toBe(renamed);
  expect(stored[0]?.archived_at).toBeNull();

  const { data: session, error: loginError } =
    await admin.auth.signInWithPassword({ email: emailA, password });
  if (loginError || !session.session)
    throw new Error(
      "Unable to obtain local authenticated Data API proof token.",
    );
  const direct = await request.get(`${url}/rest/v1/projects?select=id`, {
    headers: {
      apikey: publishableKey,
      Authorization: `Bearer ${session.session.access_token}`,
    },
  });
  expect([401, 403]).toContain(direct.status());

  const sharedProjectName = `Shared workspace ${runId}`;
  const sharedProject = await projectApi(pageA, "/api/projects", {
    method: "POST",
    body: {
      organizationId: organizationIds[0],
      name: sharedProjectName,
    },
  });
  expect(sharedProject.status).toBe(201);
  sharedProjectId = sharedProject.body.data.id;

  await pageA.goto("/dashboard/projects");
  await expect(pageA.getByText("Additional 20")).toBeVisible();
  await pageA.getByRole("button", { name: "Next page" }).click();
  await expect(pageA.getByText(renamed)).toBeVisible();
  await pageA.getByRole("button", { name: /Personal/ }).click();
  await pageA
    .getByRole("menuitem", { name: new RegExp(sharedOrganizationName) })
    .click();
  await expect(pageA.getByText(sharedProjectName)).toBeVisible();
  await expect(pageA.getByRole("button", { name: "First page" })).toHaveCount(
    0,
  );
  await pageA
    .getByRole("button", { name: new RegExp(sharedOrganizationName) })
    .click();
  await pageA.getByRole("menuitem", { name: /Personal/ }).click();
  await expect(pageA.getByText("Additional 20")).toBeVisible();
  await expect(pageA.getByRole("button", { name: "First page" })).toHaveCount(
    0,
  );
  await pageA
    .getByRole("button", { name: `Open account menu for ${emailA}` })
    .click();
  await pageA.getByRole("menuitem", { name: "Sign out" }).click();
  await pageA.waitForURL(/\/signin/);
  await signIn(pageA, emailB);
  await pageA.goto("/dashboard/projects");
  await expect(pageA.getByText("No active Projects yet.")).toBeVisible();
  await expect(pageA.getByText("Additional 20")).toHaveCount(0);

  const missing = await request.get(`/api/projects/${created.data.id}`);
  expect(missing.status()).toBe(401);
  expect(
    (
      await sql`select id from public.projects where organization_id = ${personalA}`
    ).length,
  ).toBe(projectIds.length);
});

test("public Projects preview is sample-only and never calls the Projects API", async ({
  page,
}) => {
  let apiCalls = 0;
  page.on("request", (request) => {
    if (request.url().includes("/api/projects")) apiCalls += 1;
  });
  await page.goto("/demo/dashboard/projects");
  await page
    .getByRole("button", { name: "Actions for Customer portal" })
    .click();
  await expect(
    page.getByRole("menuitem", { name: "Rename", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("menuitem", { name: "Archive", exact: true }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "New project" }).click();
  await page
    .getByRole("textbox", { name: "Project name" })
    .fill("Preview draft");
  await expect(
    page.getByRole("link", { name: "Sign in to create" }),
  ).toBeVisible();
  await page.goto("/demo/dashboard/projects");
  await page
    .getByRole("region", { name: "Projects", exact: true })
    .getByRole("link")
    .first()
    .click();
  await expect(page).toHaveURL(/\/demo\/dashboard\/projects\/[^/]+$/);
  await expect(page.getByRole("button", { name: "Save name" })).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Archive Project" }),
  ).toBeDisabled();
  expect(apiCalls).toBe(0);
});

test("the supported Organizations schema upgrades without losing retained rows", async () => {
  const admin = localSupabase();
  const sql = localDatabase();
  const migration = await readFile(
    new URL(
      "../../supabase/migrations/20260917080347_projects.sql",
      import.meta.url,
    ),
    "utf8",
  );
  const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `projects-migration-${runId}@example.test`;
  let userId = "";
  let upgradeVerified = false;
  try {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error || !data.user)
      throw new Error(
        `Unable to create local migration proof user: ${error?.message}`,
      );
    userId = data.user.id;
    const organizationId = crypto.randomUUID();
    const invitationId = crypto.randomUUID();
    try {
      await sql.begin(async (tx) => {
        await tx.unsafe(moveShippedProjectTables);
        await tx.unsafe(supportedOrganizationsSchema);
        await tx`insert into public.organizations (id, name, owner_user_id)
          values (${organizationId}, 'Retained Organization', ${userId})`;
        await tx`insert into public.organization_memberships (organization_id, user_id, role)
          values (${organizationId}, ${userId}, 'admin')`;
        await tx`insert into public.organization_invitations
          (id, organization_id, email, role, token_hash, invited_by, expires_at)
          values (
            ${invitationId},
            ${organizationId},
            ${email},
            'member',
            ${"a".repeat(64)},
            ${userId},
            now() + interval '1 day'
          )`;

        await tx.unsafe(migration);

        expect(
          (
            await tx`select name, kind from public.organizations where id = ${organizationId}`
          )[0],
        ).toMatchObject({ name: "Retained Organization", kind: "team" });
        expect(
          (
            await tx`select role from public.organization_memberships
              where organization_id = ${organizationId} and user_id = ${userId}`
          )[0]?.role,
        ).toBe("admin");
        expect(
          (
            await tx`select email, role from public.organization_invitations where id = ${invitationId}`
          )[0],
        ).toMatchObject({ email, role: "member" });
        expect(
          (await tx`select to_regclass('public.projects') as table_name`)[0]
            ?.table_name,
        ).not.toBeNull();
        upgradeVerified = true;
        throw new RollbackProof();
      });
    } catch (error) {
      if (!(error instanceof RollbackProof)) throw error;
    }
    expect(upgradeVerified).toBe(true);
  } finally {
    if (userId) {
      await sql`delete from public.organizations where owner_user_id = ${userId}`;
      await sql`delete from public.users where id = ${userId}`;
      const { error } = await admin.auth.admin.deleteUser(userId);
      if (error) throw error;
    }
    await sql.end({ timeout: 5 });
  }
});

test("unsafe Organization role constraints fail before Projects creation", async () => {
  const admin = localSupabase();
  const sql = localDatabase();
  const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const userIds: string[] = [];
  try {
    for (const identity of ["owner", "member"]) {
      const { data, error } = await admin.auth.admin.createUser({
        email: `projects-role-${identity}-${runId}@example.test`,
        password,
        email_confirm: true,
      });
      if (error || !data.user)
        throw new Error(
          `Unable to create local role proof user: ${error?.message}`,
        );
      userIds.push(data.user.id);
    }
    const ownerId = userIds[0]!;
    const memberId = userIds[1]!;
    const migration = await readFile(
      new URL(
        "../../supabase/migrations/20260917080347_projects.sql",
        import.meta.url,
      ),
      "utf8",
    );
    const widenedSchema = supportedOrganizationsSchema.replace(
      "constraint organization_memberships_role_valid check (role in ('admin', 'member'))",
      "constraint organization_memberships_role_valid check (role in ('owner', 'admin', 'member'))",
    );
    let rejectionCount = 0;
    try {
      await sql.begin(async (tx) => {
        await tx.unsafe(moveShippedProjectTables);
        await tx.unsafe(widenedSchema);
        const organizationId = crypto.randomUUID();
        await tx`insert into public.organizations (id, name, owner_user_id)
          values (${organizationId}, 'Widened Organization', ${ownerId})`;
        await tx`insert into public.organization_memberships (organization_id, user_id, role)
          values (${organizationId}, ${memberId}, 'owner')`;
        await tx.unsafe("savepoint organizations_schema_admission");
        let migrationError: unknown;
        try {
          await tx.unsafe(migration);
        } catch (error) {
          migrationError = error;
        }
        expect(migrationError).toBeDefined();
        await tx.unsafe("rollback to savepoint organizations_schema_admission");
        expect(
          (await tx`select to_regclass('public.projects') as table_name`)[0]
            ?.table_name,
        ).toBeNull();
        rejectionCount += 1;
        throw new RollbackProof();
      });
    } catch (error) {
      if (!(error instanceof RollbackProof)) throw error;
    }
    try {
      await sql.begin(async (tx) => {
        await tx.unsafe(moveShippedProjectTables);
        await tx.unsafe(widenedSchema);
        const organizationId = crypto.randomUUID();
        await tx`insert into public.organizations (id, name, owner_user_id)
          values (${organizationId}, 'Unvalidated Organization', ${ownerId})`;
        await tx`insert into public.organization_memberships (organization_id, user_id, role)
          values (${organizationId}, ${memberId}, 'owner')`;
        await tx.unsafe(`
          alter table public.organization_memberships
            drop constraint organization_memberships_role_valid;
          alter table public.organization_memberships
            add constraint organization_memberships_role_valid
            check (role in ('admin', 'member')) not valid;
        `);
        await tx.unsafe("savepoint organizations_schema_admission");
        let migrationError: unknown;
        try {
          await tx.unsafe(migration);
        } catch (error) {
          migrationError = error;
        }
        expect(migrationError).toBeDefined();
        await tx.unsafe("rollback to savepoint organizations_schema_admission");
        expect(
          (
            await tx`select role from public.organization_memberships where user_id = ${memberId}`
          )[0]?.role,
        ).toBe("owner");
        expect(
          (await tx`select to_regclass('public.projects') as table_name`)[0]
            ?.table_name,
        ).toBeNull();
        rejectionCount += 1;
        throw new RollbackProof();
      });
    } catch (error) {
      if (!(error instanceof RollbackProof)) throw error;
    }
    expect(rejectionCount).toBe(2);
  } finally {
    for (const userId of userIds) {
      await sql`delete from public.organizations where owner_user_id = ${userId}`;
      await sql`delete from public.users where id = ${userId}`;
      const { error } = await admin.auth.admin.deleteUser(userId);
      if (error) throw error;
    }
    await sql.end({ timeout: 5 });
  }
});

test("a custom Projects table makes the migration fail without adoption or row loss", async () => {
  const sql = localDatabase();
  try {
    const migration = await readFile(
      new URL(
        "../../supabase/migrations/20260917080347_projects.sql",
        import.meta.url,
      ),
      "utf8",
    );
    const before =
      await sql`select count(*)::int as count from public.projects`;
    let collisionVerified = false;
    try {
      await sql.begin(async (tx) => {
        await tx.unsafe(
          "alter table public.projects rename to projects_shipped_proof",
        );
        await tx.unsafe("create table public.projects (name text not null)");
        await tx`insert into public.projects (name) values ('Existing tutorial row')`;
        await tx.unsafe("savepoint projects_collision");
        let collision: unknown;
        try {
          await tx.unsafe(
            migration.slice(
              migration.indexOf("CREATE TABLE public.projects ("),
            ),
          );
        } catch (error) {
          collision = error;
        }
        expect((collision as { code?: string })?.code).toBe("42P07");
        await tx.unsafe("rollback to savepoint projects_collision");
        expect((await tx`select name from public.projects`)[0]?.name).toBe(
          "Existing tutorial row",
        );
        collisionVerified = true;
        throw new RollbackProof();
      });
    } catch (error) {
      if (!(error instanceof RollbackProof)) throw error;
    }
    expect(collisionVerified).toBe(true);
    const after = await sql`select count(*)::int as count from public.projects`;
    expect(after[0]?.count).toBe(before[0]?.count);
    expect(
      (
        await sql`select to_regclass('public.projects_shipped_proof') as table_name`
      )[0]?.table_name,
    ).toBeNull();
  } finally {
    await sql.end({ timeout: 5 });
  }
});
