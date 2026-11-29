"use client";

import { useCallback } from "react";
import { useTranslations } from 'use-intl';
import { ProjectApiError } from "@/hooks/projects/use-projects";

export function useProjectErrorMessage() {
  const t = useTranslations("ProjectErrors");
  return useCallback(
    (error: unknown, fallback: string) => {
      if (error instanceof ProjectApiError) {
        switch (error.code) {
          case "project_unauthenticated":
            return t("session");
          case "project_not_found":
            return t("notFound");
          case "project_access_denied":
            return t("denied");
          case "project_mutation_denied":
            return t("requestDenied");
          case "invalid_request":
            return t("invalid");
          case "project_archived":
            return t("archived");
        }
      }
      return fallback;
    },
    [t],
  );
}
