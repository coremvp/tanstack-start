"use client";

import { Link } from '@tanstack/react-router';
import { useLocation } from '@tanstack/react-router';
import { useTranslations } from 'use-intl';

import {
  createDashboardSidebarRoutes,
  getDashboardSidebarTitle,
} from "@/components/dashboard/dashboard-sidebar";
import { DashboardTopbar } from "@/components/dashboard/dashboard-frame";
import { useOrganizationSelection } from "@/components/dashboard/organization-selection";
import { ProjectSelector } from "@/components/dashboard/project-selector";
import { Button } from "@/components/ui/button";
import { useProject, useProjectOptions } from "@/hooks/projects/use-projects";

const routeTitles = [
  { path: "/dashboard/organizations/invitations", title: "invitation" },
  { path: "/dashboard/account", title: "account" },
  { path: "/dashboard/billing", title: "billing" },
] as const;

const dashboardRoutes = createDashboardSidebarRoutes("/dashboard", {
  href: "/dashboard/organizations",
});

export function SiteHeader() {
  const t = useTranslations("SiteHeader");
  const sidebarT = useTranslations("DashboardSidebar");
  const pathname = useLocation({ select: (location) => location.pathname });
  const { organization } = useOrganizationSelection();
  const projects = useProjectOptions(organization?.id ?? null);
  const projectId = pathname.startsWith(`${dashboardRoutes.projects}/`)
    ? pathname.slice(dashboardRoutes.projects.length + 1).split("/")[0]
    : null;
  const project = useProject(projectId);
  const routeTitle = routeTitles.find(({ path }) =>
    pathname.startsWith(path),
  )?.title;
  const title = routeTitle
    ? t(routeTitle)
    : getDashboardSidebarTitle(pathname, dashboardRoutes, (key) =>
        sidebarT(key),
      );

  return (
    <DashboardTopbar
      projectSelector={
        <ProjectSelector
          createHref={dashboardRoutes.projects}
          error={projects.isError}
          loading={projects.isPending && Boolean(organization)}
          loadingMore={projects.isFetchingNextPage}
          onLoadMore={
            projects.hasNextPage
              ? () => void projects.fetchNextPage()
              : undefined
          }
          projects={projects.projects}
          selectedProject={project.data?.data}
        />
      }
      actions={
        <Button asChild size="sm">
          <Link to="/demo/dashboard">{t("viewComponents")}</Link>
        </Button>
      }
      title={title}
    />
  );
}
