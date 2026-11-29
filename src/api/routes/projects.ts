import { Hono, type Context } from "hono";
import { z } from "zod";

import { createSameOriginJsonMutationGuard } from "@/api/middleware/same-origin-json";
import { validateJson, validateParam, validateQuery } from "@/api/validation";
import { createLogger } from "@/lib/logger";
import {
  changeProject,
  createProject,
  getProject,
  listProjects,
  ProjectArchivedError,
  ProjectForbiddenError,
  ProjectInvalidCursorError,
  ProjectNotFoundError,
  ProjectUnauthenticatedError,
} from "@/services/projects/service";

const noStore = { "Cache-Control": "private, no-store", Vary: "Cookie" };
const logger = createLogger("ProjectRoutes");
const name = z.string().trim().min(1).max(80);
const createSchema = z.strictObject({
  organizationId: z.string().uuid(),
  name,
});
const changeSchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("rename"), name }),
  z.strictObject({ action: z.literal("archive") }),
  z.strictObject({ action: z.literal("restore") }),
]);
const paramsSchema = z.object({ projectId: z.string().uuid() });
const listSchema = z.strictObject({
  organizationId: z.string().uuid(),
  archived: z.enum(["true", "false"]).optional(),
  cursor: z.string().min(1).max(256).optional(),
});

const respond = (c: Context, error: unknown) => {
  if (error instanceof ProjectUnauthenticatedError)
    return c.json(
      { ok: false, error: error.code, message: "Authentication required." },
      401,
      noStore,
    );
  if (error instanceof ProjectNotFoundError)
    return c.json(
      { ok: false, error: error.code, message: "Project not found." },
      404,
      noStore,
    );
  if (error instanceof ProjectForbiddenError)
    return c.json(
      { ok: false, error: error.code, message: "Project access denied." },
      403,
      noStore,
    );
  if (error instanceof ProjectArchivedError)
    return c.json(
      {
        ok: false,
        error: error.code,
        message: "Restore this Project before renaming it.",
      },
      409,
      noStore,
    );
  if (error instanceof ProjectInvalidCursorError)
    return c.json(
      { ok: false, error: error.code, message: "Invalid cursor." },
      400,
      noStore,
    );
  logger.error("Project request failed", { outcome: "internal_error" });
  return c.json(
    {
      ok: false,
      error: "project_internal_error",
      message: "Project request failed.",
    },
    500,
    noStore,
  );
};

const handle = async (c: Context, action: () => Promise<Response>) => {
  try {
    return await action();
  } catch (error) {
    return respond(c, error);
  }
};

export const projectRoutes = new Hono();
projectRoutes.use(
  "/projects",
  createSameOriginJsonMutationGuard({
    errorCode: "project_mutation_denied",
    errorMessage: "Project mutation denied.",
    loggerName: "ProjectMutationGuard",
    resourceType: "project",
  }),
);
projectRoutes.use(
  "/projects/*",
  createSameOriginJsonMutationGuard({
    errorCode: "project_mutation_denied",
    errorMessage: "Project mutation denied.",
    loggerName: "ProjectMutationGuard",
    resourceType: "project",
  }),
);

projectRoutes.get("/projects", validateQuery(listSchema), (c) =>
  handle(c, async () => {
    const { organizationId, archived, cursor } = c.req.valid("query");
    return c.json(
      {
        ok: true,
        ...(await listProjects(organizationId, archived === "true", cursor)),
      },
      200,
      noStore,
    );
  }),
);
projectRoutes.post("/projects", validateJson(createSchema), (c) =>
  handle(c, async () =>
    c.json(
      {
        ok: true,
        data: await createProject(
          c.req.valid("json").organizationId,
          c.req.valid("json").name,
        ),
      },
      201,
      noStore,
    ),
  ),
);
projectRoutes.get("/projects/:projectId", validateParam(paramsSchema), (c) =>
  handle(c, async () =>
    c.json(
      { ok: true, data: await getProject(c.req.valid("param").projectId) },
      200,
      noStore,
    ),
  ),
);
projectRoutes.patch(
  "/projects/:projectId",
  validateParam(paramsSchema),
  validateJson(changeSchema),
  (c) =>
    handle(c, async () =>
      c.json(
        {
          ok: true,
          data: await changeProject(
            c.req.valid("param").projectId,
            c.req.valid("json"),
          ),
        },
        200,
        noStore,
      ),
    ),
);
