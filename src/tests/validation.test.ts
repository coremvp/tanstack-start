import { describe, expect, mock, test } from "bun:test";
import { Hono } from "hono";
import { z } from "zod";
import { validateJson, validateParam, validateQuery } from "@/api/validation";
import { createSameOriginJsonMutationGuard } from "@/api/middleware/same-origin-json";

const errorBody = {
  ok: false,
  error: "invalid_request",
  message: "Invalid request.",
};

describe("typed Hono validation", () => {
  test("exercises the reviewed Projects endpoint with validated inferred input", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://example.com";
    const createProject = mock(async (input: { name: string }) => ({
      ok: true,
      project: { id: "project-id", name: input.name, ownerId: "user-id" },
    }));
    const createProjectSchema = z.object({
      name: z.string().trim().min(1).max(80),
    });
    const projectRoutes = new Hono();
    const projectMutationGuard = createSameOriginJsonMutationGuard({
      errorCode: "project_mutation_denied",
      errorMessage: "Project mutation denied.",
      loggerName: "ProjectMutationGuard",
      resourceType: "project",
    });
    projectRoutes.use("/", projectMutationGuard);
    projectRoutes.post("/", validateJson(createProjectSchema), async (c) => {
      const input = c.req.valid("json");
      const result = await createProject(input);
      return c.json(result, 201);
    });
    const app = new Hono().route("/api/projects", projectRoutes);
    for (const [name, status] of [
      ["Launch dashboard", 201],
      ["", 400],
    ] as const) {
      const before = createProject.mock.calls.length;
      const response = await app.request("https://example.com/api/projects", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "https://example.com",
        },
        body: JSON.stringify({ name }),
      });
      expect(response.status).toBe(status);
      expect(await response.json()).toEqual(
        status === 201
          ? {
              ok: true,
              project: { id: "project-id", name, ownerId: "user-id" },
            }
          : errorBody,
      );
      expect(createProject.mock.calls.length).toBe(
        before + (status === 201 ? 1 : 0),
      );
    }
  });

  test("validates params and queries without coercing wrong primitives or repeated query values", async () => {
    const downstream = mock((id: string, view: "summary" | "detail") => ({
      id,
      view,
    }));
    const app = new Hono().get(
      "/items/:id",
      validateParam(z.object({ id: z.string().uuid() })),
      validateQuery(z.object({ view: z.enum(["summary", "detail"]) })),
      (c) =>
        c.json(downstream(c.req.valid("param").id, c.req.valid("query").view)),
    );
    const id = "00000000-0000-4000-8000-000000000001";
    const valid = await app.request(`/items/${id}?view=detail`);
    expect(valid.status).toBe(200);
    expect(await valid.json()).toEqual({ id, view: "detail" });
    for (const path of [
      `/items/invalid?view=detail`,
      `/items/${id}`,
      `/items/${id}?view=invalid`,
      `/items/${id}?view=detail&view=summary`,
    ]) {
      const response = await app.request(path);
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual(errorBody);
    }
    expect(downstream.mock.calls.length).toBe(1);
  });

  test("rejects non-JSON input and preserves downstream server errors", async () => {
    const app = new Hono().post(
      "/",
      validateJson(z.object({ name: z.string() })),
      () => {
        throw new Error("service failure");
      },
    );
    app.onError(() =>
      Response.json({ error: "service_failure" }, { status: 500 }),
    );
    const wrongType = await app.request("/", {
      method: "POST",
      body: '{"name":"test"}',
      headers: { "Content-Type": "text/plain" },
    });
    expect(wrongType.status).toBe(400);
    expect(await wrongType.json()).toEqual(errorBody);
    const downstream = await app.request("/", {
      method: "POST",
      body: '{"name":"test"}',
      headers: { "Content-Type": "application/json" },
    });
    expect(downstream.status).toBe(500);
    expect(await downstream.json()).toEqual({ error: "service_failure" });
  });
});
