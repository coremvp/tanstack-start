import {
  expect,
  test,
  type Browser,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import {
  localDatabase,
  cleanupLocalAuthUser,
  createConfirmedLocalUser,
} from "../utils/local-fixtures";
import { signIn as signInUser } from "../utils/auth";
import { browserJson } from "../utils/browser-api";
import { localCleanup } from "../utils/local-cleanup";

const registerCleanup = localCleanup(test);

const password = "Organizations123!";

type TestUser = {
  context: BrowserContext;
  page: Page;
};

async function signIn(
  browser: Browser,
  email: string,
  users: TestUser[],
  userIds: string[],
): Promise<TestUser> {
  const created = await createConfirmedLocalUser(email, password);
  userIds.push(created.id);
  const context = await browser.newContext();
  const page = await context.newPage();
  const user = { context, page };
  users.push(user);
  await signInUser(page, { email, password });
  return user;
}

async function createOrganization(
  page: Page,
  name: string,
  organizationIds: string[],
) {
  await page.goto("/dashboard");
  const organizationsLink = page.getByRole("link", { name: "Organizations" });
  await expect(organizationsLink).toBeVisible();
  await organizationsLink.click();
  await expect(page).toHaveURL(/\/dashboard\/organizations$/);
  await page.getByLabel("Organization name").fill(name);
  const responsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/organizations") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Create organization" }).click();
  const response = await responsePromise;
  expect(response.status()).toBe(201);
  const body = (await response.json()) as { data: { id: string } };
  organizationIds.push(body.data.id);
  await expect(page).toHaveURL(
    new RegExp(`/dashboard/organizations/${body.data.id}$`),
  );
  await expect(
    page.getByRole("button", { name: new RegExp(name) }).first(),
  ).toBeVisible();
  return body.data.id;
}

async function updateDisplayName(page: Page, fullName: string) {
  await page.goto("/dashboard/account");
  await page.getByLabel("Name").fill(fullName);
  const responsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/auth/name/update") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Save name" }).click();
  expect((await responsePromise).status()).toBe(200);
  await expect(
    page.locator('[data-slot="alert"]').filter({
      hasText: "name has been updated",
    }),
  ).toBeVisible();
}

async function setRetainedProfileName(email: string, fullName: string) {
  const sql = localDatabase();

  try {
    const rows = await sql`
      update public.users
      set full_name = ${fullName}
      where email = ${email}
      returning id
    `;

    if (rows.length !== 1) {
      throw new Error(
        `Expected one local profile row for retained-name setup, updated ${rows.length}.`,
      );
    }
  } finally {
    await sql.end({ timeout: 5 });
  }
}

async function createInvitation(
  page: Page,
  email: string,
  role: "admin" | "member",
  invitationIds: string[],
) {
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Role", { exact: true }).click();
  await page
    .getByRole("option", { name: role === "admin" ? "Admin" : "Member" })
    .click();
  const responsePromise = page.waitForResponse(
    (response) =>
      response.url().includes("/invitations") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Create invite" }).click();
  const response = await responsePromise;
  expect(response.status()).toBe(201);
  const body = (await response.json()) as {
    data: { invitation: { id: string }; sharePath: string };
  };
  invitationIds.push(body.data.invitation.id);
  await expect(page.getByText(body.data.sharePath)).toBeVisible();
  return body.data.sharePath;
}

async function acceptInvitation(page: Page, sharePath: string) {
  await page.goto(sharePath);
  await expect(page.getByText("Invitation accepted.")).toBeVisible();
  await expect(page).not.toHaveURL(/#token=/);
}

async function expectDenied(
  page: Page,
  path: string,
  init?: { body?: string; method?: string },
) {
  const { status } = await browserJson(page, path, init);
  expect(status).toBe(403);
}
test("proves organization UI, invitations, roles, removal, and cross-tenant isolation", async ({
  browser,
}) => {
  const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const emails = {
    aAdmin: `org-a-admin-${runId}@example.test`,
    aMember: `org-a-member-${runId}@example.test`,
    aOwner: `org-a-owner-${runId}@example.test`,
    bMember: `org-b-member-${runId}@example.test`,
    bOwner: `org-b-owner-${runId}@example.test`,
    outsider: `org-outsider-${runId}@example.test`,
  };
  const users: TestUser[] = [];
  const userIds: string[] = [];
  const organizationIds: string[] = [];
  const invitationIds: string[] = [];
  const projectIds: string[] = [];

  registerCleanup(async () => {
    // Complete guarded database cleanup even when a timed-out browser is closed.
    const contextClosures = await Promise.allSettled(
      users.map(({ context }) => context.close()),
    );
    const sql = localDatabase();
    try {
      for (const id of projectIds)
        await sql`delete from public.projects where id = ${id}`;
      for (const id of invitationIds)
        await sql`delete from public.organization_invitations where id = ${id}`;
      for (const id of organizationIds) {
        await sql`delete from public.organization_memberships where organization_id = ${id}`;
        await sql`delete from public.organizations where id = ${id}`;
      }
      for (const id of userIds) {
        const [actor] =
          await sql`select email from auth.users where id = ${id}`;
        if (!actor || !Object.values(emails).includes(actor.email)) {
          throw new Error(
            "Exact local Organizations actor cleanup guard failed.",
          );
        }
        await cleanupLocalAuthUser(id, actor.email);
      }
      for (const id of projectIds)
        expect(
          (await sql`select id from public.projects where id = ${id}`).length,
        ).toBe(0);
      for (const id of invitationIds)
        expect(
          (
            await sql`select id from public.organization_invitations where id = ${id}`
          ).length,
        ).toBe(0);
      for (const id of organizationIds)
        expect(
          (await sql`select id from public.organizations where id = ${id}`)
            .length,
        ).toBe(0);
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

  const aOwner = await signIn(browser, emails.aOwner, users, userIds);
  const aAdmin = await signIn(browser, emails.aAdmin, users, userIds);
  const aMember = await signIn(browser, emails.aMember, users, userIds);
  const bOwner = await signIn(browser, emails.bOwner, users, userIds);
  const bMember = await signIn(browser, emails.bMember, users, userIds);
  const outsider = await signIn(browser, emails.outsider, users, userIds);

  const ownerDisplayName = `Organization Owner ${runId}`;
  await updateDisplayName(aOwner.page, ownerDisplayName);
  const retainedProfileName = `Retained Profile ${runId}`;
  await setRetainedProfileName(emails.aOwner, retainedProfileName);

  const organizationAId = await createOrganization(
    aOwner.page,
    `Organization A ${runId}`,
    organizationIds,
  );
  const secondOrganizationName = `Organization A2 ${runId}`;
  await expect(
    aOwner.page.getByRole("button", {
      name: new RegExp(`Organization A ${runId}`),
    }),
  ).toBeVisible();
  await aOwner.page
    .getByRole("button", { name: new RegExp(`Organization A ${runId}`) })
    .click();
  await aOwner.page
    .getByRole("menuitem", { name: "Create or manage Organizations" })
    .click();
  await expect(aOwner.page).toHaveURL(/\/dashboard\/organizations$/);
  await aOwner.page
    .getByLabel("Organization name")
    .fill(secondOrganizationName);
  const secondOrganizationResponse = aOwner.page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/organizations") &&
      response.request().method() === "POST",
  );
  await aOwner.page
    .getByRole("button", { name: "Create organization" })
    .click();
  const secondOrganizationBody = (await (
    await secondOrganizationResponse
  ).json()) as { data: { id: string } };
  organizationIds.push(secondOrganizationBody.data.id);
  await expect(aOwner.page).toHaveURL(
    new RegExp(`/dashboard/organizations/${secondOrganizationBody.data.id}$`),
  );
  await expect(
    aOwner.page.getByRole("button", {
      name: new RegExp(secondOrganizationName),
    }),
  ).toBeVisible();
  await aOwner.page.goto("/dashboard");
  await expect(
    aOwner.page.getByRole("button", {
      name: /Personal/,
    }),
  ).toBeVisible();
  await aOwner.page.getByRole("button", { name: /Personal/ }).click();
  await expect(
    aOwner.page.getByRole("menuitem", {
      name: new RegExp(`Organization A ${runId}`),
    }),
  ).toBeVisible();
  await aOwner.page
    .getByRole("menuitem", { name: new RegExp(`Organization A ${runId}`) })
    .click();
  await expect(aOwner.page).toHaveURL(/\/dashboard$/);
  await aOwner.page.goto(`/dashboard/organizations/${organizationAId}`);
  const membersCard = aOwner.page.locator('[data-slot="card"]').filter({
    has: aOwner.page.getByText("Members", { exact: true }),
  });
  await expect(
    membersCard.getByText(ownerDisplayName, { exact: true }),
  ).toBeVisible();
  await expect(
    membersCard.getByText(retainedProfileName, { exact: true }),
  ).toHaveCount(0);
  const adminInvite = await createInvitation(
    aOwner.page,
    emails.aAdmin,
    "admin",
    invitationIds,
  );
  await acceptInvitation(aAdmin.page, adminInvite);
  const replayPage = await aAdmin.context.newPage();
  const replayResponsePromise = replayPage.waitForResponse(
    (response) =>
      new URL(response.url()).pathname ===
        "/api/organization-invitations/accept" &&
      response.request().method() === "POST",
  );
  await replayPage.goto(adminInvite);
  const replayResponse = await replayResponsePromise;
  expect(replayResponse.status()).toBe(400);
  expect((await replayResponse.json()).error).toBe(
    "invalid_organization_invitation",
  );
  await expect(
    replayPage.getByText(
      "Invitation is invalid, expired, or unavailable. Ask an administrator for a new link.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(replayPage).not.toHaveURL(/#token=/);
  await replayPage.close();

  const memberInvite = await createInvitation(
    aOwner.page,
    emails.aMember,
    "member",
    invitationIds,
  );
  const memberDisplayName = `Organization Member ${runId}`;
  await updateDisplayName(aMember.page, memberDisplayName);
  const retainedMemberProfileName = `Retained Member Profile ${runId}`;
  await setRetainedProfileName(emails.aMember, retainedMemberProfileName);
  await acceptInvitation(aMember.page, memberInvite);
  await aOwner.page.reload();
  await expect(
    membersCard.getByText(memberDisplayName, { exact: true }),
  ).toBeVisible();
  await expect(
    membersCard.getByText(retainedMemberProfileName, { exact: true }),
  ).toHaveCount(0);

  const sharedProject = await browserJson(aOwner.page, "/api/projects", {
    method: "POST",
    body: { organizationId: organizationAId, name: "Shared project" },
  });
  expect(sharedProject.status).toBe(201);
  const sharedProjectId = sharedProject.body.data.id as string;
  projectIds.push(sharedProjectId);
  expect(
    (
      await aAdmin.page.request.get(`/api/projects/${sharedProjectId}`)
    ).status(),
  ).toBe(200);
  expect(
    (
      await aMember.page.request.get(`/api/projects/${sharedProjectId}`)
    ).status(),
  ).toBe(200);
  expect(
    (
      await outsider.page.request.get(`/api/projects/${sharedProjectId}`)
    ).status(),
  ).toBe(404);
  const { status: memberArchive } = await browserJson(
    aMember.page,
    `/api/projects/${sharedProjectId}`,
    {
      method: "PATCH",
      body: { action: "archive" },
    },
  );
  expect(memberArchive).toBe(403);
  const { status: adminArchive } = await browserJson(
    aAdmin.page,
    `/api/projects/${sharedProjectId}`,
    {
      method: "PATCH",
      body: { action: "archive" },
    },
  );
  expect(adminArchive).toBe(200);
  const { status: adminRestore } = await browserJson(
    aAdmin.page,
    `/api/projects/${sharedProjectId}`,
    {
      method: "PATCH",
      body: { action: "restore" },
    },
  );
  expect(adminRestore).toBe(200);
  await aOwner.page.goto("/dashboard/projects");
  await aOwner.page.getByRole("button", { name: /Personal/ }).click();
  await aOwner.page
    .getByRole("menuitem", { name: new RegExp(`Organization A ${runId}`) })
    .click();
  await expect(
    aOwner.page.getByRole("link", { name: /Shared project/ }),
  ).toBeVisible();
  await aOwner.page
    .getByRole("button", { name: new RegExp(`Organization A ${runId}`) })
    .click();
  await aOwner.page.getByRole("menuitem", { name: /Personal/ }).click();
  await expect(
    aOwner.page.getByRole("link", { name: /Shared project/ }),
  ).toHaveCount(0);
  await aOwner.page.getByRole("button", { name: /Personal/ }).click();
  await aOwner.page
    .getByRole("menuitem", { name: new RegExp(`Organization A ${runId}`) })
    .click();
  await expect(
    aOwner.page.getByRole("link", { name: /Shared project/ }),
  ).toBeVisible();
  await aOwner.page.goto(`/dashboard/organizations/${organizationAId}`);

  await createInvitation(aOwner.page, emails.outsider, "member", invitationIds);
  const invitationReadPattern = `**/api/organizations/${organizationAId}/invitations`;
  let releaseInvitationRead = () => {};
  const invitationReadGate = new Promise<void>((resolve) => {
    releaseInvitationRead = resolve;
  });
  let markInvitationReadStarted = () => {};
  const invitationReadStarted = new Promise<void>((resolve) => {
    markInvitationReadStarted = resolve;
  });
  await aOwner.page.route(invitationReadPattern, async (route) => {
    markInvitationReadStarted();
    await invitationReadGate;
    await route.continue();
  });
  await aOwner.page.reload();
  await invitationReadStarted;
  try {
    await expect(aOwner.page.getByText(emails.outsider)).toHaveCount(0);
  } finally {
    releaseInvitationRead();
  }
  const pendingSummary = aOwner.page.locator('[data-slot="card"]').filter({
    has: aOwner.page.getByText("Pending invitations", { exact: true }),
  });
  await expect(pendingSummary.getByText("1", { exact: true })).toBeVisible();
  await aOwner.page.unroute(invitationReadPattern);
  await expect(
    aOwner.page.getByRole("row").filter({ hasText: emails.outsider }),
  ).toHaveCount(1);
  await aOwner.page
    .getByText(emails.outsider)
    .locator("..")
    .locator("..")
    .getByRole("button", { name: "Revoke" })
    .click();
  await expect(aOwner.page.getByText(emails.outsider)).not.toBeVisible();

  let roleResponse = aOwner.page.waitForResponse(
    (response) =>
      response.url().includes(`/members/`) &&
      response.request().method() === "PATCH",
  );
  await aOwner.page.getByLabel(`Role for ${emails.aMember}`).click();
  await aOwner.page.getByRole("option", { name: "Admin" }).click();
  expect((await roleResponse).status()).toBe(200);
  await expect(aOwner.page.getByLabel(`Role for ${emails.aMember}`)).toHaveText(
    "Admin",
  );
  roleResponse = aOwner.page.waitForResponse(
    (response) =>
      response.url().includes(`/members/`) &&
      response.request().method() === "PATCH",
  );
  await aOwner.page.getByLabel(`Role for ${emails.aMember}`).click();
  await aOwner.page.getByRole("option", { name: "Member" }).click();
  expect((await roleResponse).status()).toBe(200);
  await expect(aOwner.page.getByLabel(`Role for ${emails.aMember}`)).toHaveText(
    "Member",
  );

  await aAdmin.page.goto(`/dashboard/organizations/${organizationAId}`);
  await expect(
    aAdmin.page
      .locator('[data-slot="card"]')
      .filter({
        has: aAdmin.page.getByText("Pending invitations", { exact: true }),
      })
      .getByText("0", { exact: true }),
  ).toBeVisible();
  const memberRow = aAdmin.page
    .getByRole("row")
    .filter({ hasText: emails.aMember });
  await aMember.page.goto(`/dashboard/organizations/${organizationAId}`);
  await expect(
    aMember.page.getByText("Your role", { exact: true }),
  ).toBeVisible();
  await memberRow.getByRole("button", { name: "Remove" }).click();
  await expect(aAdmin.page.getByText(emails.aMember)).not.toBeVisible();
  const removedMemberResponse = await browserJson(
    aMember.page,
    `/api/organizations/${organizationAId}`,
  );
  expect(removedMemberResponse.status).toBe(403);
  expect(removedMemberResponse.body.error).toBe("organization_access_denied");
  const { body: personalOrganizations } = await browserJson(
    aMember.page,
    "/api/organizations",
  );
  const personalOrganizationId = personalOrganizations.data.find(
    (item: { kind: string }) => item.kind === "personal",
  )?.id as string;
  expect(personalOrganizationId).toMatch(/^[0-9a-f-]{36}$/);
  const personalResponse = await browserJson(aMember.page, "/api/projects", {
    method: "POST",
    body: {
      organizationId: personalOrganizationId,
      name: "Personal work after removal",
    },
  });
  expect(personalResponse.status).toBe(201);
  const personalProjectId = personalResponse.body.data.id as string;
  projectIds.push(personalProjectId);
  expect(
    (
      await aMember.page.request.get(`/api/projects/${personalProjectId}`)
    ).status(),
  ).toBe(200);
  expect(
    (
      await aOwner.page.request.get(`/api/projects/${personalProjectId}`)
    ).status(),
  ).toBe(404);
  expect(
    (
      await aAdmin.page.request.get(`/api/projects/${personalProjectId}`)
    ).status(),
  ).toBe(404);

  const organizationBId = await createOrganization(
    bOwner.page,
    `Organization B ${runId}`,
    organizationIds,
  );
  const bMemberInvite = await createInvitation(
    bOwner.page,
    emails.bMember,
    "member",
    invitationIds,
  );
  await acceptInvitation(bMember.page, bMemberInvite);

  let memberInvitationReadCount = 0;
  bMember.page.on("request", (request) => {
    if (
      request.method() === "GET" &&
      request
        .url()
        .includes(`/api/organizations/${organizationBId}/invitations`)
    ) {
      memberInvitationReadCount += 1;
    }
  });
  await bMember.page.goto(`/dashboard/organizations/${organizationBId}`);
  await expect(
    bMember.page.getByText("Your role", { exact: true }),
  ).toBeVisible();
  const restrictedInvitationsCard = bMember.page
    .locator('[data-dashboard-section="organization-invitations"]')
    .filter({
      has: bMember.page.getByText("Pending invitations", { exact: true }),
    });
  await expect(restrictedInvitationsCard).toBeVisible();
  await expect(
    restrictedInvitationsCard.getByText(
      "Invitation details are available to owners and admins.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(restrictedInvitationsCard.getByRole("table")).toHaveCount(0);
  await expect(
    bMember.page.getByRole("button", { name: "Create invite" }),
  ).toHaveCount(0);
  expect(memberInvitationReadCount).toBe(0);

  await expectDenied(bMember.page, `/api/organizations/${organizationAId}`);
  await expectDenied(outsider.page, `/api/organizations/${organizationAId}`);
  await expectDenied(aAdmin.page, `/api/organizations/${organizationBId}`);
  await expectDenied(
    aAdmin.page,
    `/api/organizations/${organizationBId}/invitations`,
    {
      body: JSON.stringify({ email: emails.outsider, role: "member" }),
      method: "POST",
    },
  );
});
