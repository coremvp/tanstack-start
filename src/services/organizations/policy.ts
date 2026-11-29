import '@tanstack/react-start/server-only';

import { OrganizationRepository } from "@/lib/db/repositories/organization.repository";
import { createLogger } from "@/lib/logger";
import {
  canPerformOrganizationAction,
  type OrganizationAction,
} from "./permissions";

export {
  canPerformOrganizationAction,
  organizationActions,
  type OrganizationAction,
} from "./permissions";

const logger = createLogger("OrganizationPolicy");

export class OrganizationAuthorizationError extends Error {
  readonly code = "organization_access_denied";

  constructor() {
    super("Organization access denied.");
    this.name = "OrganizationAuthorizationError";
  }
}

export const requireOrganizationRole = async ({
  action,
  organizationId,
  userId,
}: {
  action: OrganizationAction;
  organizationId: string;
  userId: string;
}) => {
  const role = await OrganizationRepository.findRole(userId, organizationId);

  if (!canPerformOrganizationAction(role, action)) {
    logger.warn("Organization security event", {
      action: "authorization_denied",
      attemptedAction: action,
      actorUserId: userId,
      organizationId,
      outcome: "denied",
    });
    throw new OrganizationAuthorizationError();
  }

  return role;
};
