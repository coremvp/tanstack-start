"use client";

import { useTranslations } from "use-intl";

import { useState } from "react";
import type { ElementType } from "react";
import {
  ChartBarSquareIcon,
  ChatBubbleLeftRightIcon,
  FolderIcon,
  LightBulbIcon,
  ShoppingBagIcon,
} from "@heroicons/react/24/outline";

import { DemoDashboardPage } from "@/components/dashboard/demo-dashboard-page";
import {
  demoProjects,
  useDemoOrganization,
} from "@/components/dashboard/demo-organization-context";
import type { Project } from "@/hooks/projects/use-projects";

import { ProjectDetailContent, ProjectsListContent } from "./project-pages";
import { demoProjectWorkspaceData } from "./demo-project-workspace-data";

const createdAt = "2026-01-15T12:00:00.000Z";
const sampleProjects: Project[] = demoProjects.map((project) => ({
  ...project,
  createdAt,
  updatedAt: createdAt,
}));
const projectIconByName: Record<string, ElementType> = {
  "Customer portal": ChatBubbleLeftRightIcon,
  "Launch research": LightBulbIcon,
  "Commerce studio": ShoppingBagIcon,
  "Operations console": ChartBarSquareIcon,
};
const sampleIcons = Object.fromEntries(
  demoProjects.map((project) => [
    project.id,
    projectIconByName[project.name] ?? FolderIcon,
  ]),
);

function usePreviewWorkspace() {
  const t = useTranslations("PreviewProjects");
  const scenes = {
    "Customer portal": ["customerPortalHeadline", "customerPortalDescription"],
    "Launch research": ["launchResearchHeadline", "launchResearchDescription"],
    "Commerce studio": ["commerceStudioHeadline", "commerceStudioDescription"],
    "Operations console": [
      "operationsConsoleHeadline",
      "operationsConsoleDescription",
    ],
  } as const;
  const statusLabels: Record<string, string> = {
    Preview: t("preview"),
    Ready: t("ready"),
    Building: t("building"),
  };
  const updatedLabels: Record<string, string> = {
    "2 hours ago": t("twoHoursAgo"),
    Yesterday: t("yesterday"),
    "3 days ago": t("threeDaysAgo"),
  };
  return (name: string) => {
    const source = demoProjectWorkspaceData(name);
    const labels = scenes[name as keyof typeof scenes];
    return {
      ...source,
      scene: {
        ...source.scene,
        headline: labels ? t(labels[0]) : t("welcome", { name }),
        description: labels ? t(labels[1]) : t("sample"),
      },
      branches: source.branches.map((branch) => ({
        ...branch,
        status: statusLabels[branch.status] ?? branch.status,
        updated: updatedLabels[branch.updated] ?? branch.updated,
      })),
    };
  };
}

export function PreviewProjectsList({
  headingLevel = 1,
}: {
  headingLevel?: 1 | 2;
}) {
  const workspace = usePreviewWorkspace();
  const sampleDetails = Object.fromEntries(
    demoProjects.map((project) => [project.id, workspace(project.name)]),
  );
  const [archived, setArchived] = useState(false);
  const { organization } = useDemoOrganization();
  return (
    <DemoDashboardPage className="max-w-none gap-0 bg-canvas p-0 md:p-0">
      <ProjectsListContent
        headingLevel={headingLevel}
        preview
        archived={archived}
        href="/demo/dashboard/projects"
        organizationName={organization.name}
        sampleDetails={sampleDetails}
        sampleIcons={sampleIcons}
        projects={sampleProjects.filter(
          (item) =>
            item.organizationId === organization.id &&
            Boolean(item.archivedAt) === archived,
        )}
        onArchivedChange={setArchived}
      />
    </DemoDashboardPage>
  );
}

export function PreviewProjectDetail({ projectId }: { projectId: string }) {
  const workspace = usePreviewWorkspace();
  const { organization } = useDemoOrganization();
  const project = sampleProjects.find(
    (item) => item.id === projectId && item.organizationId === organization.id,
  );
  return (
    <ProjectDetailContent
      preview
      organizationName={organization.name}
      project={project}
      workspaceData={project ? workspace(project.name) : undefined}
    />
  );
}
