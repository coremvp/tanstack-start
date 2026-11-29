"use client";

import { useLocale, useTranslations } from 'use-intl';

import { Link } from '@tanstack/react-router';
import { FolderKanban, Search } from "lucide-react";
import type { ElementType } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import type { Project } from "@/hooks/projects/use-projects";
import { cn } from "@/lib/utils";
import { ProjectActionMenu, type ProjectChange } from "./project-action-menu";
import { buildProjectActivityReport } from "./project-activity-model";
import type { ProjectWorkspaceData } from "./project-workspace";

export function ProjectOverview({
  archived,
  preview,
  change,
  href,
  error,
  loading,
  onClearSearch,
  onCreate,
  onViewActive,
  organizationName,
  projects,
  sampleDetails,
  sampleIcons,
  search,
}: {
  archived: boolean;
  preview?: boolean;
  change?: ProjectChange;
  href: string;
  error?: string;
  loading?: boolean;
  onClearSearch: () => void;
  onCreate?: () => void;
  onViewActive: () => void;
  organizationName: string;
  projects: Project[];
  sampleDetails?: Record<string, ProjectWorkspaceData>;
  sampleIcons?: Record<string, ElementType>;
  search: string;
}) {
  const t = useTranslations("ProjectsOverview");
  const locale = useLocale();
  const dateFormat = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  const showActivity = !archived && !error && !loading && projects.length > 0;
  const hasSearch = Boolean(search.trim());

  return (
    <div
      className={cn(
        "grid min-w-0 items-start gap-4",
        showActivity && "xl:grid-cols-[minmax(0,1fr)_15rem]",
      )}
    >
      <section aria-label={t("title")} className="min-w-0">
        {loading ? <p role="status">{t("loading")}</p> : null}
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        {!loading && !error && projects.length === 0 ? (
          <Empty className="min-h-56 rounded-sm border bg-card">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                {hasSearch ? <Search /> : <FolderKanban />}
              </EmptyMedia>
              <EmptyTitle>
                {hasSearch
                  ? t("noMatches")
                  : archived
                    ? t("noArchived")
                    : t("noActive")}
              </EmptyTitle>
              <EmptyDescription>
                {hasSearch
                  ? t("searchDescription")
                  : archived
                    ? t("archivedDescription")
                    : t("activeDescription")}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              {hasSearch ? (
                <Button onClick={onClearSearch} size="sm" variant="outline">
                  {t("clearSearch")}
                </Button>
              ) : archived ? (
                <Button onClick={onViewActive} size="sm" variant="outline">
                  {t("viewActive")}
                </Button>
              ) : onCreate ? (
                <Button onClick={onCreate} size="sm">
                  {t("createFirst")}
                </Button>
              ) : null}
            </EmptyContent>
          </Empty>
        ) : null}
        {!error && !loading ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {projects.map((project) => {
              const detail = sampleDetails?.[project.id];
              const Icon = sampleIcons?.[project.id] ?? FolderKanban;
              const updated = new Date(project.updatedAt);
              const validDate = Number.isFinite(updated.getTime());
              return (
                <div className="relative min-w-0" key={project.id}>
                  <Link
                    className="group block min-w-0 rounded-sm outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
                    to="." href={`${href}/${project.id}`}
                  >
                    <Card className="h-full gap-0 overflow-hidden py-0 shadow-xs transition-colors group-hover:border-foreground/25 group-focus-visible:border-foreground/25">
                      <CardHeader className="flex flex-row items-start gap-3 px-4 pt-3 pr-11 pb-2">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-sm border bg-muted/40">
                          <Icon
                            aria-hidden="true"
                            className="size-5"
                            data-project-icon={
                              sampleIcons ? "heroicon" : undefined
                            }
                          />
                        </span>
                        <div className="min-w-0 flex-1">
                          <CardTitle className="text-sm">
                            <h3 className="truncate leading-5">
                              {project.name}
                            </h3>
                          </CardTitle>
                          <CardDescription className="mt-0.5 truncate text-xs">
                            {detail?.scene.address ?? organizationName}
                          </CardDescription>
                        </div>
                      </CardHeader>
                      <CardContent className="px-4 pt-1 pb-3 text-sm leading-5 text-muted-foreground">
                        {detail?.scene.headline ?? t("open")}
                      </CardContent>
                      <CardFooter className="mt-auto justify-between gap-3 bg-muted/25 px-4 py-2">
                        <Badge variant="outline">
                          {project.archivedAt ? t("archived") : t("active")}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {validDate ? (
                            <>
                              {t("updated")}{" "}
                              <time dateTime={project.updatedAt}>
                                {dateFormat.format(updated)}
                              </time>
                            </>
                          ) : (
                            t("unknownDate")
                          )}
                        </span>
                      </CardFooter>
                    </Card>
                  </Link>
                  <ProjectActionMenu
                    project={project}
                    href={href}
                    preview={preview}
                    change={change}
                  />
                </div>
              );
            })}
          </div>
        ) : null}
      </section>
      {showActivity ? (
        <aside
          data-slot="project-activity"
          className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-1"
          aria-label={t("projectActivity")}
        >
          {sampleDetails ? (
            <>
              <section aria-labelledby="project-usage-title">
                <Card className="gap-0 py-1 shadow-none">
                  <CardHeader className="px-4">
                    <CardTitle>
                      <h2
                        className="text-sm font-medium"
                        id="project-usage-title"
                      >
                        {t("activity")}
                      </h2>
                    </CardTitle>
                    <CardAction className="text-xs text-muted-foreground">
                      {t("days")}
                    </CardAction>
                  </CardHeader>
                  <CardContent className="divide-y px-4">
                    {projects.map((project) => (
                      <div
                        className="flex items-center justify-between gap-3 py-2 text-xs"
                        key={project.id}
                      >
                        <span className="min-w-0 truncate text-muted-foreground">
                          {project.name}
                        </span>
                        <span className="shrink-0 tabular-nums">
                          {t("requestCount", {
                            count: sampleDetails[project.id]
                              ? new Intl.NumberFormat(locale, {
                                  notation: "compact",
                                  maximumFractionDigits: 1,
                                }).format(
                                  buildProjectActivityReport(
                                    sampleDetails[project.id].activity,
                                    "7d",
                                  ).current.requests,
                                )
                              : "—",
                          })}
                        </span>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </section>
              <section aria-labelledby="recent-previews-title">
                <Card className="gap-0 py-0 shadow-none">
                  <CardHeader className="px-4">
                    <CardTitle>
                      <h2
                        className="text-sm font-medium"
                        id="recent-previews-title"
                      >
                        {t("recent")}
                      </h2>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="divide-y px-0 text-xs">
                    {projects.slice(0, 3).map((project) => (
                      <Link
                        className="group block px-4 py-2.5 outline-offset-2 hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring"
                        to="." href={`${href}/${project.id}`}
                        key={project.id}
                      >
                        <span className="block truncate font-medium">
                          {project.name}
                        </span>
                        <span className="mt-1 block truncate text-muted-foreground">
                          {sampleDetails[project.id]?.branches[0]?.name ??
                            t("preview")}
                        </span>
                      </Link>
                    ))}
                  </CardContent>
                </Card>
              </section>
            </>
          ) : (
            <section aria-labelledby="project-context-title">
              <Card className="gap-0 py-4 shadow-none">
                <CardHeader className="px-4">
                  <CardTitle>
                    <h2
                      className="text-sm font-medium"
                      id="project-context-title"
                    >
                      {t("workspace")}
                    </h2>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-4 px-4 text-sm">
                  <p className="font-medium">{organizationName}</p>
                  <p className="text-muted-foreground">
                    {t("count", { count: projects.length })}
                  </p>
                </CardContent>
              </Card>
            </section>
          )}
        </aside>
      ) : null}
    </div>
  );
}
