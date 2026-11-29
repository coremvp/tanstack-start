import { validateJson, validateParam } from "@/api/validation";
import { Hono, type Context } from "hono";
import { z } from "zod";

import { organizationMutationGuard } from "@/api/middleware/organization-mutation";
import {
  OrganizationsSchemaMissingError,
  OrganizationsSchemaMisconfiguredError,
} from "@/lib/db/repositories/organization.repository";
import { createLogger } from "@/lib/logger";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  acceptOrganizationInvitation,
  changeOrganizationMembershipRole,
  createOrganization,
  createOrganizationInvitation,
  getOrganization,
  InvalidOrganizationInvitationError,
  listOrganizationInvitations,
  listOrganizationMembers,
  listOrganizations,
  OrganizationAuthorizationError,
  OrganizationConflictError,
  OrganizationNotFoundError,
  OrganizationUnauthenticatedError,
  removeOrganizationMember,
  revokeOrganizationInvitation,
  type OrganizationActor,
} from "@/services/organizations";

const logger = createLogger("OrganizationRoutes");
const noStoreHeaders = {
  "Cache-Control": "private, no-store, no-cache, max-age=0, must-revalidate",
  Vary: "Cookie",
};
const organizationParamsSchema = z.object({
  organizationId: z.string().uuid(),
});
const memberParamsSchema = organizationParamsSchema.extend({
  userId: z.string().uuid(),
});
const invitationParamsSchema = organizationParamsSchema.extend({
  invitationId: z.string().uuid(),
});
const createOrganizationSchema = z.object({
  name: z.string().trim().min(1).max(80),
});
const invitationSchema = z.object({
  email: z.string().trim().email().max(320),
  role: z.enum(["admin", "member"]),
});
const roleSchema = z.object({
  role: z.enum(["admin", "member"]),
});
const acceptInvitationSchema = z.object({
  token: z.string().min(40).max(200),
});

const getAuthenticatedActor = async (): Promise<OrganizationActor> => {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new OrganizationUnauthenticatedError();
  }

  return {
    email: user.email ?? null,
    emailConfirmedAt: user.email_confirmed_at ?? null,
    id: user.id,
    isAnonymous: user.is_anonymous === true,
  };
};

const errorResponse = (c: Context, error: unknown) => {
  if (error instanceof OrganizationUnauthenticatedError) {
    return c.json(
      { error: error.code, message: "Authentication required.", ok: false },
      401,
      noStoreHeaders,
    );
  }

  if (error instanceof OrganizationAuthorizationError) {
    return c.json(
      { error: error.code, message: "Organization access denied.", ok: false },
      403,
      noStoreHeaders,
    );
  }

  if (error instanceof OrganizationNotFoundError) {
    return c.json(
      {
        error: error.code,
        message: "Organization resource not found.",
        ok: false,
      },
      404,
      noStoreHeaders,
    );
  }

  if (error instanceof InvalidOrganizationInvitationError) {
    return c.json(
      {
        error: error.code,
        message: "Invitation is invalid or unavailable.",
        ok: false,
      },
      400,
      noStoreHeaders,
    );
  }

  if (error instanceof OrganizationsSchemaMissingError) {
    return c.json(
      {
        error: error.code,
        message: "Organizations migrations have not been applied.",
        ok: false,
      },
      409,
      noStoreHeaders,
    );
  }

  if (error instanceof OrganizationConflictError) {
    return c.json(
      { error: error.code, message: error.message, ok: false },
      409,
      noStoreHeaders,
    );
  }

  if (error instanceof OrganizationsSchemaMisconfiguredError) {
    logger.error("Organization security event", {
      action: "schema_status",
      outcome: "misconfigured",
      presentTableCount: error.presentTables.length,
    });
    return c.json(
      {
        error: error.code,
        message: "Organizations schema is misconfigured.",
        ok: false,
      },
      500,
      noStoreHeaders,
    );
  }

  logger.error("Organization security event", {
    action: "organization_request",
    outcome: "internal_error",
  });
  return c.json(
    {
      error: "organization_internal_error",
      message: "Organization request failed.",
      ok: false,
    },
    500,
    noStoreHeaders,
  );
};

const authenticatedRoute = async (
  c: Context,
  handler: (actor: OrganizationActor) => Promise<Response>,
) => {
  try {
    return await handler(await getAuthenticatedActor());
  } catch (error) {
    return errorResponse(c, error);
  }
};

export const organizationRoutes = new Hono();

organizationRoutes.use("/organizations", organizationMutationGuard);
organizationRoutes.use("/organizations/*", organizationMutationGuard);
organizationRoutes.use(
  "/organization-invitations/*",
  organizationMutationGuard,
);

organizationRoutes.get("/organizations", (c) =>
  authenticatedRoute(c, async (actor) =>
    c.json(
      { data: await listOrganizations(actor), ok: true },
      200,
      noStoreHeaders,
    ),
  ),
);

organizationRoutes.post(
  "/organizations",
  validateJson(createOrganizationSchema),
  (c) =>
    authenticatedRoute(c, async (actor) => {
      const body = c.req.valid("json");
      return c.json(
        { data: await createOrganization(actor, body.name), ok: true },
        201,
        noStoreHeaders,
      );
    }),
);

organizationRoutes.get(
  "/organizations/:organizationId",
  validateParam(organizationParamsSchema),
  (c) =>
    authenticatedRoute(c, async (actor) => {
      const organizationId = c.req.valid("param").organizationId;
      return c.json(
        { data: await getOrganization(actor, organizationId), ok: true },
        200,
        noStoreHeaders,
      );
    }),
);

organizationRoutes.get(
  "/organizations/:organizationId/members",
  validateParam(organizationParamsSchema),
  (c) =>
    authenticatedRoute(c, async (actor) => {
      const organizationId = c.req.valid("param").organizationId;
      return c.json(
        {
          data: await listOrganizationMembers(actor, organizationId),
          ok: true,
        },
        200,
        noStoreHeaders,
      );
    }),
);

organizationRoutes.patch(
  "/organizations/:organizationId/members/:userId",
  validateParam(memberParamsSchema),
  validateJson(roleSchema),
  (c) =>
    authenticatedRoute(c, async (actor) => {
      const organizationId = c.req.valid("param").organizationId;
      const userId = c.req.valid("param").userId;
      const body = c.req.valid("json");
      return c.json(
        {
          data: await changeOrganizationMembershipRole({
            actor,
            organizationId,
            role: body.role,
            userId,
          }),
          ok: true,
        },
        200,
        noStoreHeaders,
      );
    }),
);

organizationRoutes.delete(
  "/organizations/:organizationId/members/:userId",
  validateParam(memberParamsSchema),
  (c) =>
    authenticatedRoute(c, async (actor) => {
      const organizationId = c.req.valid("param").organizationId;
      const userId = c.req.valid("param").userId;
      return c.json(
        {
          data: await removeOrganizationMember({
            actor,
            organizationId,
            userId,
          }),
          ok: true,
        },
        200,
        noStoreHeaders,
      );
    }),
);

organizationRoutes.get(
  "/organizations/:organizationId/invitations",
  validateParam(organizationParamsSchema),
  (c) =>
    authenticatedRoute(c, async (actor) => {
      const organizationId = c.req.valid("param").organizationId;
      return c.json(
        {
          data: await listOrganizationInvitations(actor, organizationId),
          ok: true,
        },
        200,
        noStoreHeaders,
      );
    }),
);

organizationRoutes.post(
  "/organizations/:organizationId/invitations",
  validateParam(organizationParamsSchema),
  validateJson(invitationSchema),
  (c) =>
    authenticatedRoute(c, async (actor) => {
      const organizationId = c.req.valid("param").organizationId;
      const body = c.req.valid("json");
      return c.json(
        {
          data: await createOrganizationInvitation({
            actor,
            email: body.email,
            organizationId,
            role: body.role,
          }),
          ok: true,
        },
        201,
        noStoreHeaders,
      );
    }),
);

organizationRoutes.delete(
  "/organizations/:organizationId/invitations/:invitationId",
  validateParam(invitationParamsSchema),
  (c) =>
    authenticatedRoute(c, async (actor) => {
      const organizationId = c.req.valid("param").organizationId;
      const invitationId = c.req.valid("param").invitationId;
      return c.json(
        {
          data: await revokeOrganizationInvitation({
            actor,
            invitationId,
            organizationId,
          }),
          ok: true,
        },
        200,
        noStoreHeaders,
      );
    }),
);

organizationRoutes.post(
  "/organization-invitations/accept",
  validateJson(acceptInvitationSchema),
  (c) =>
    authenticatedRoute(c, async (actor) => {
      const body = c.req.valid("json");
      return c.json(
        {
          data: await acceptOrganizationInvitation(actor, body.token),
          ok: true,
        },
        200,
        noStoreHeaders,
      );
    }),
);
