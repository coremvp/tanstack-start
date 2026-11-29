"use client";

import { useTranslations } from "use-intl";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { useEffect } from "react";

import { DemoDashboardPage } from "@/components/dashboard/demo-dashboard-page";
import { useOrganizationSelection } from "@/components/dashboard/organization-selection";
import {
  PROJECT_QUERY_KEY,
  ProjectApiError,
  useProject,
  useProjectMutation,
  useProjects,
} from "@/hooks/projects/use-projects";

import { ProjectDetailContent, ProjectsListContent } from "./project-pages";

export function LiveProjectsList() {
  const t = useTranslations("LiveProjects");
  const router = useRouter();
  const {
    organization,
    loading: organizationLoading,
    error: organizationError,
  } = useOrganizationSelection();
  const [archived, setArchived] = useState(false);
  const organizationId = organization?.id ?? null;
  const [page, setPage] = useState<{
    organizationId: string | null;
    cursor: string | null;
  }>({ organizationId: null, cursor: null });
  const cursor = page.organizationId === organizationId ? page.cursor : null;
  if (page.organizationId !== organizationId) {
    setPage({ organizationId, cursor: null });
  }
  const query = useProjects(organizationId, archived, cursor);
  const mutation = useProjectMutation();
  const currentError = query.error;
  return (
    <DemoDashboardPage className="max-w-none gap-0 bg-canvas p-0 md:p-0">
      <ProjectsListContent
        archived={archived}
        href="/dashboard/projects"
        organizationName={organization?.name}
        projects={query.data?.data ?? []}
        loading={organizationLoading || query.isPending}
        error={
          !query.ownerId && !query.isPending
            ? t("sessionList")
            : (organizationError ??
              (!organization && !organizationLoading
                ? t("noOrganization")
                : undefined) ??
              (currentError instanceof ProjectApiError &&
              currentError.code === "project_not_found"
                ? t("notFound")
                : currentError instanceof ProjectApiError &&
                    currentError.code === "project_unauthenticated"
                  ? t("sessionList")
                  : query.isError
                    ? t("loadList")
                    : undefined))
        }
        firstPage={cursor !== null}
        next={Boolean(query.data?.nextCursor)}
        onFirst={() => setPage({ organizationId, cursor: null })}
        onNext={() =>
          setPage({
            organizationId,
            cursor: query.data?.nextCursor ?? null,
          })
        }
        onArchivedChange={(value) => {
          setArchived(value);
          setPage({ organizationId, cursor: null });
        }}
        change={
          organization?.role === "owner" || organization?.role === "admin"
            ? async (projectId, body) => {
                await mutation.mutateAsync({ projectId, body });
              }
            : undefined
        }
        create={
          organization?.role === "owner" || organization?.role === "admin"
            ? async (name) => {
                const { data } = await mutation.mutateAsync({
                  body: { organizationId: organization.id, name },
                });
                router.navigate({ href: `/dashboard/projects/${data.id}` });
              }
            : undefined
        }
      />
    </DemoDashboardPage>
  );
}

export function LiveProjectDetail({ projectId }: { projectId: string }) {
  const t = useTranslations("LiveProjects");
  const queryClient = useQueryClient();
  const { organization, selectOrganization } = useOrganizationSelection();
  const query = useProject(projectId);
  const mutation = useProjectMutation();
  useEffect(() => {
    const nextOrganizationId = query.data?.data.organizationId;
    if (
      nextOrganizationId &&
      organization &&
      nextOrganizationId !== organization.id
    ) {
      selectOrganization(nextOrganizationId);
    }
  }, [query.data?.data.organizationId, organization, selectOrganization]);
  const error =
    !query.ownerId && !query.isPending
      ? t("sessionDetail")
      : query.error instanceof ProjectApiError &&
          query.error.code === "project_not_found"
        ? t("notFound")
        : query.error instanceof ProjectApiError &&
            query.error.code === "project_unauthenticated"
          ? t("sessionDetail")
          : query.isError
            ? t("loadDetail")
            : undefined;
  return (
    <ProjectDetailContent
      organizationName={organization?.name}
      project={query.data?.data}
      loading={query.isPending}
      error={error}
      change={
        organization?.role === "owner" || organization?.role === "admin"
          ? async (body) => {
              await mutation.mutateAsync({ projectId, body });
              await queryClient.invalidateQueries({
                queryKey: PROJECT_QUERY_KEY,
              });
            }
          : undefined
      }
    />
  );
}
