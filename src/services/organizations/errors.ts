export class OrganizationUnauthenticatedError extends Error {
  readonly code = "organization_unauthenticated";

  constructor() {
    super("Authentication required.");
    this.name = "OrganizationUnauthenticatedError";
  }
}

export class OrganizationNotFoundError extends Error {
  readonly code = "organization_not_found";

  constructor() {
    super("Organization resource not found.");
    this.name = "OrganizationNotFoundError";
  }
}

export class OrganizationConflictError extends Error {
  readonly code = "organization_conflict";

  constructor(message = "Organization state conflict.") {
    super(message);
    this.name = "OrganizationConflictError";
  }
}

export class InvalidOrganizationInvitationError extends Error {
  readonly code = "invalid_organization_invitation";

  constructor() {
    super("Invitation is invalid or unavailable.");
    this.name = "InvalidOrganizationInvitationError";
  }
}
