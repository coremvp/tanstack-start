import { describe, expect, mock, test } from "bun:test";

mock.module('@tanstack/react-start/server-only', () => ({}));

const createProject = mock(async (_organizationId: string, name: string) => ({
  id: "project-id",
  name,
}));
const changeProject = mock(async (_id: string, operation: object) => operation);
const listProjects = mock(async () => ({ data: [], nextCursor: null }));
const getProject = mock(async () => ({ id: "project-id" }));

class ProjectUnauthenticatedError extends Error {
  readonly code = "project_unauthenticated";
}
class ProjectNotFoundError extends Error {
  readonly code = "project_not_found";
}
class ProjectArchivedError extends Error {
  readonly code = "project_archived";
}
class ProjectForbiddenError extends Error {
  readonly code = "project_access_denied";
}
class ProjectInvalidCursorError extends Error {
  readonly code = "invalid_request";
}

mock.module("@/services/projects/service", () => ({
  createProject,
  changeProject,
  listProjects,
  getProject,
  ProjectUnauthenticatedError,
  ProjectNotFoundError,
  ProjectArchivedError,
  ProjectForbiddenError,
  ProjectInvalidCursorError,
}));

const { projectRoutes } = await import("@/api/routes/projects");

const request = (path: string, body: object, method = "POST") =>
  new Request(`https://app.example.com${path}`, {
    method,
    body: JSON.stringify(body),
    headers: {
      "Content-Type": "application/json",
      Origin: "https://app.example.com",
    },
  });

describe("Projects route and schema contract", () => {
  test("rejects mass assignment and mixed lifecycle operations before service work", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://app.example.com";
    for (const body of [
      { name: "Test", ownerId: "foreign" },
      { name: "Test", owner_id: "foreign" },
      { name: "Test", id: "foreign" },
      { name: "Test", createdAt: "now" },
    ]) {
      expect(
        (await projectRoutes.request(request("/projects", body))).status,
      ).toBe(400);
    }
    for (const body of [
      { action: "archive", name: "surprise" },
      { action: "restore", ownerId: "foreign" },
      { action: "rename", name: "A", archivedAt: "now" },
      { action: "rename", name: "   " },
    ]) {
      expect(
        (
          await projectRoutes.request(
            request(
              "/projects/00000000-0000-4000-8000-000000000001",
              body,
              "PATCH",
            ),
          )
        ).status,
      ).toBe(400);
    }
    expect(createProject).not.toHaveBeenCalled();
    expect(changeProject).not.toHaveBeenCalled();
  });

  test("requires a selected Organization for Project creation and listing", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://app.example.com";
    const organizationId = "00000000-0000-4000-8000-000000000002";
    const missing = await projectRoutes.request(
      request("/projects", { name: "Alpha" }),
    );
    expect(missing.status).toBe(400);
    const created = await projectRoutes.request(
      request("/projects", { organizationId, name: "  Alpha  " }),
    );
    expect(created.status).toBe(201);
    expect(createProject).toHaveBeenCalledWith(organizationId, "Alpha");
    expect((await projectRoutes.request("/projects")).status).toBe(400);
    expect(
      (
        await projectRoutes.request(
          `/projects?organizationId=${organizationId}`,
        )
      ).status,
    ).toBe(200);
    expect(listProjects).toHaveBeenCalledWith(organizationId, false, undefined);
  });

  test("accepts one explicit operation and trims the display name", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://app.example.com";
    const response = await projectRoutes.request(
      request(
        "/projects/00000000-0000-4000-8000-000000000001",
        { action: "rename", name: "  Alpha  " },
        "PATCH",
      ),
    );
    expect(response.status).toBe(200);
    expect(changeProject).toHaveBeenCalledWith(
      "00000000-0000-4000-8000-000000000001",
      { action: "rename", name: "Alpha" },
    );
  });
});
