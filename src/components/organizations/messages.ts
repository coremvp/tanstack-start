"use client";

import { useCallback } from "react";
import { useTranslations } from 'use-intl';
import { OrganizationApiError } from "./api";

export function useOrganizationErrorMessage() {
  const t = useTranslations("OrganizationErrors");
  return useCallback(
    (error: unknown, fallback: string) => {
      if (error instanceof OrganizationApiError) {
        switch (error.code) {
          case "organization_unauthenticated":
            return t("session");
          case "organization_access_denied":
            return t("denied");
          case "organization_not_found":
            return t("notFound");
          case "invalid_organization_invitation":
            return t("invalidInvitation");
          case "organizations_schema_missing":
            return t("missing");
          case "organizations_schema_misconfigured":
            return t("misconfigured");
          case "invalid_request":
            return t("invalid");
          case "organization_conflict": {
            // The API deliberately uses one conflict code. Keep its known,
            // actionable cases in the UI without changing the API contract.
            switch (error.message) {
              case "The organization owner role is canonical.":
                return t("ownerRole");
              case "The organization owner cannot be removed.":
                return t("ownerRemove");
              case "Personal Organizations cannot have invited members.":
                return t("personal");
              case "The invitee already belongs to this organization.":
                return t("alreadyMember");
              case "A current invitation already exists.":
                return t("pendingExists");
              default:
                return t("conflict");
            }
          }
        }
      }
      return fallback;
    },
    [t],
  );
}
