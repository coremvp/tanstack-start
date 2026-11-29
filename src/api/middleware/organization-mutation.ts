import { createSameOriginJsonMutationGuard } from "./same-origin-json";

export const organizationMutationGuard = createSameOriginJsonMutationGuard({
  errorCode: "organization_mutation_denied",
  errorMessage: "Organization mutation denied.",
  loggerName: "OrganizationMutationGuard",
  resourceType: "organization",
});
