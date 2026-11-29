"use client";

import { useLocale, useTranslations } from "use-intl";

import { Link } from "@tanstack/react-router";
import { ArrowLeft, Plus, Search } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { CSSProperties, ElementType, FormEvent } from "react";
import { useState } from "react";

import {
  DemoDashboardPage,
  DemoDashboardPageHeader,
} from "@/components/dashboard/demo-dashboard-page";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CalendarDateRange } from "@/components/dashboard/demo-analytics-date-range";
import {
  defaultChartPeriod,
  reportingWindows,
  type ReportingWindow,
} from "@/components/dashboard/dashboard-chart-data";
import type { ProjectChange, ProjectOperation } from "./project-action-menu";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { Project } from "@/hooks/projects/use-projects";
import { useProjectErrorMessage } from "./messages";
import { ProjectOverview } from "./projects-overview";
import {
  ProjectWorkspace,
  type ProjectWorkspaceData,
} from "./project-workspace";

export function ProjectsListContent({
  archived,
  headingLevel = 1,
  create,
  change,
  error,
  firstPage,
  href,
  loading,
  next,
  onArchivedChange,
  onFirst,
  onNext,
  projects,
  preview,
  organizationName,
  sampleDetails,
  sampleIcons,
}: {
  archived: boolean;
  headingLevel?: 1 | 2;
  create?: (name: string) => Promise<void>;
  change?: ProjectChange;
  error?: string;
  firstPage?: boolean;
  href: string;
  loading?: boolean;
  next?: boolean;
  onArchivedChange: (value: boolean) => void;
  onFirst?: () => void;
  onNext?: () => void;
  projects: Project[];
  preview?: boolean;
  organizationName?: string;
  sampleDetails?: Record<string, ProjectWorkspaceData>;
  sampleIcons?: Record<string, ElementType>;
}) {
  const t = useTranslations("ProjectsPage");
  const errorMessage = useProjectErrorMessage();
  const Heading = headingLevel === 2 ? "h2" : "h1";
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [mutationError, setMutationError] = useState<unknown>(null);
  const filteredProjects = projects.filter((project) =>
    project.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!create) return;
    setSubmitting(true);
    setMutationError(null);
    try {
      await create(name);
      setName("");
      setCreateOpen(false);
    } catch (reason) {
      setMutationError(reason);
    } finally {
      setSubmitting(false);
    }
  };
  const addProjectAction =
    preview || create ? (
      <Popover open={createOpen} onOpenChange={setCreateOpen}>
        <PopoverTrigger asChild>
          <Button>
            <Plus data-icon="inline-start" />
            {t("new")}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="w-80 max-w-[calc(100vw-2rem)] rounded-sm"
        >
          <PopoverHeader>
            <PopoverTitle>{t("createTitle")}</PopoverTitle>
            <PopoverDescription>
              {t("createDescription", {
                organization: organizationName ?? t("thisOrganization"),
              })}
            </PopoverDescription>
          </PopoverHeader>
          <form className="mt-4 flex flex-col gap-3" onSubmit={submit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="project-name">{t("name")}</FieldLabel>
                <Input
                  id="project-name"
                  onInvalid={(event) =>
                    event.currentTarget.setCustomValidity(t("nameRequired"))
                  }
                  onInput={(event) => event.currentTarget.setCustomValidity("")}
                  maxLength={80}
                  required
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </Field>
            </FieldGroup>
            {mutationError ? (
              <p role="alert" className="text-sm text-destructive">
                {errorMessage(mutationError, t("createFailed"))}
              </p>
            ) : null}
            {create ? (
              <Button
                className="self-end"
                disabled={submitting}
                size="sm"
                type="submit"
              >
                {submitting ? t("creating") : t("create")}
              </Button>
            ) : (
              <div className="flex flex-col gap-3">
                <p className="text-xs text-muted-foreground">
                  {t("demoCannotSave")}
                </p>
                <Button asChild className="self-end" size="sm">
                  <Link to="/signin">{t("signIn")}</Link>
                </Button>
              </div>
            )}
          </form>
        </PopoverContent>
      </Popover>
    ) : null;

  return (
    <>
      <section
        aria-label={t("yourProjects")}
        className="flex flex-1 flex-col"
        style={
          {
            "--dashboard-card-header-padding": "0.75rem 0.5rem",
            "--dashboard-card-content-padding": "0.25rem 0.75rem",
            "--dashboard-card-footer-padding": "0.5rem",
          } as CSSProperties
        }
      >
        <div className="flex flex-col gap-3 bg-canvas px-4 pt-5 md:px-6">
          <div className="flex items-start justify-between gap-4 sm:items-center">
            <div className="flex min-w-0 flex-col gap-1">
              <Heading className="text-2xl font-semibold tracking-tight">
                {t("title")}
              </Heading>
              <p className="text-sm text-muted-foreground">
                {organizationName ?? t("yourOrganization")}
              </p>
            </div>
            {addProjectAction}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="relative min-w-48 flex-1 sm:max-w-sm">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                aria-label={t("search")}
                className="bg-card pl-9"
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t("search")}
                value={search}
              />
            </label>
            <ToggleGroup
              aria-label={t("view")}
              type="single"
              size="sm"
              variant="segmented"
              value={archived ? "archived" : "active"}
              onValueChange={(value) => {
                if (value) onArchivedChange(value === "archived");
              }}
              className="w-48 shrink-0"
            >
              <ToggleGroupItem value="active">{t("active")}</ToggleGroupItem>
              <ToggleGroupItem value="archived">
                {t("archived")}
              </ToggleGroupItem>
            </ToggleGroup>
            {!loading && !error ? (
              <p className="text-xs text-muted-foreground">
                {t("count", { count: filteredProjects.length })}
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex flex-1 flex-col gap-4 px-4 py-4 md:px-6">
          <ProjectOverview
            preview={preview}
            change={change}
            archived={archived}
            href={href}
            error={error}
            loading={loading}
            onClearSearch={() => setSearch("")}
            onCreate={preview || create ? () => setCreateOpen(true) : undefined}
            onViewActive={() => onArchivedChange(false)}
            organizationName={organizationName ?? t("organization")}
            projects={filteredProjects}
            sampleDetails={sampleDetails}
            sampleIcons={sampleIcons}
            search={search}
          />
          {!error && !loading && (firstPage || next) ? (
            <div className="flex gap-2">
              {firstPage ? (
                <Button variant="outline" size="sm" onClick={onFirst}>
                  {t("firstPage")}
                </Button>
              ) : null}
              {next ? (
                <Button variant="outline" size="sm" onClick={onNext}>
                  {t("nextPage")}
                </Button>
              ) : null}
            </div>
          ) : null}
          {preview ? (
            <p className="text-xs text-muted-foreground">
              {t("demoDescription")}
            </p>
          ) : null}
        </div>
      </section>
    </>
  );
}

export function ProjectDetailContent({
  change,
  error,
  loading,
  preview,
  project,
  organizationName,
  workspaceData,
}: {
  change?: (operation: ProjectOperation) => Promise<void>;
  error?: string;
  loading?: boolean;
  preview?: boolean;
  project?: Project;
  organizationName?: string;
  workspaceData?: ProjectWorkspaceData;
}) {
  const t = useTranslations("ProjectsPage");
  const locale = useLocale();
  const errorMessage = useProjectErrorMessage();
  const period = defaultChartPeriod;
  const [range, setRange] = useState<ReportingWindow>();
  const [submitting, setSubmitting] = useState(false);
  const [mutationError, setMutationError] = useState<unknown>(null);
  const perform = async (
    operation: Parameters<NonNullable<typeof change>>[0],
  ) => {
    if (
      preview ||
      !change ||
      submitting ||
      (operation.action === "rename" && project?.archivedAt)
    )
      return;
    setSubmitting(true);
    setMutationError(null);
    try {
      await change(operation);
    } catch (reason) {
      setMutationError(reason);
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <DemoDashboardPage
      header={
        !loading && !error && project ? (
          <DemoDashboardPageHeader
            title={project.name}
            eyebrow={
              <Link
                className="inline-flex w-fit items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                to={
                  preview ? "/demo/dashboard/projects" : "/dashboard/projects"
                }
              >
                <ArrowLeft className="size-3.5" />
                {t("title")}
              </Link>
            }
            titleAccessory={
              <Badge variant="outline">
                {project.archivedAt ? t("archived") : t("active")}
              </Badge>
            }
            description={
              project.archivedAt
                ? t("restoreBeforeRename")
                : `${organizationName ?? t("organization")}${workspaceData ? ` · ${workspaceData.scene.address}` : ""}`
            }
            actions={
              workspaceData && !project.archivedAt ? (
                <CalendarDateRange
                  range={
                    reportingWindows(
                      workspaceData.activity.through,
                      period,
                      range,
                    ).current
                  }
                  earliest={workspaceData.activity.from}
                  latest={workspaceData.activity.through}
                  onRangeChange={setRange}
                />
              ) : undefined
            }
          />
        ) : undefined
      }
    >
      {loading ? (
        <p role="status">{t("loading")}</p>
      ) : error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : project ? (
        <>
          {!project.archivedAt ? (
            <ProjectWorkspace
              period={period}
              range={range}
              project={project}
              sample={workspaceData}
            />
          ) : null}
          {preview || change ? (
            <Card
              aria-label={t("actions")}
              className="gap-0 overflow-hidden py-0"
            >
              <CardHeader className="px-4">
                <CardTitle>
                  <h2 className="text-sm">{t("settings")}</h2>
                </CardTitle>
                <CardDescription className="text-xs">
                  {t("settingsDescription")}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 px-4 pb-4">
                <form
                  className="flex flex-wrap items-end gap-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void perform({
                      action: "rename",
                      name: String(
                        new FormData(event.currentTarget).get("name") ?? "",
                      ),
                    });
                  }}
                >
                  <Field className="min-w-48 flex-1">
                    <FieldLabel htmlFor="rename-project">
                      {t("name")}
                    </FieldLabel>
                    <Input
                      id="rename-project"
                      onInvalid={(event) =>
                        event.currentTarget.setCustomValidity(t("nameRequired"))
                      }
                      onInput={(event) =>
                        event.currentTarget.setCustomValidity("")
                      }
                      name="name"
                      key={project.id + project.name}
                      defaultValue={project.name}
                      maxLength={80}
                      required
                      disabled={
                        preview || Boolean(project.archivedAt) || submitting
                      }
                    />
                  </Field>
                  <Button
                    type="submit"
                    disabled={
                      preview || Boolean(project.archivedAt) || submitting
                    }
                  >
                    {t("saveName")}
                  </Button>
                </form>
                <Button
                  variant="outline"
                  className="w-fit"
                  disabled={preview || submitting}
                  onClick={() =>
                    void perform({
                      action: project.archivedAt ? "restore" : "archive",
                    })
                  }
                >
                  {project.archivedAt ? t("restore") : t("archive")}
                </Button>
                {preview ? (
                  <p className="text-xs text-muted-foreground">
                    {t("preview")}
                  </p>
                ) : null}
                {mutationError ? (
                  <p role="alert" className="text-sm text-destructive">
                    {errorMessage(mutationError, t("updateFailed"))}
                  </p>
                ) : null}
              </CardContent>
              <CardFooter className="flex-wrap justify-between gap-2 border-t bg-muted/50 px-4 py-2.5 text-xs text-muted-foreground">
                <span className="min-w-0 break-all">
                  {t("id")} <span className="font-mono">{project.id}</span>
                </span>
                <span>
                  {t("created")}{" "}
                  {new Intl.DateTimeFormat(locale, {
                    dateStyle: "medium",
                    timeZone: "UTC",
                  }).format(new Date(project.createdAt))}
                </span>
              </CardFooter>
            </Card>
          ) : (
            <dl className="flex flex-wrap justify-between gap-3 rounded-lg border bg-card px-4 py-3 text-xs">
              <div>
                <dt className="text-muted-foreground">{t("id")}</dt>
                <dd className="mt-1 break-all font-mono">{project.id}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t("created")}</dt>
                <dd className="mt-1">
                  {new Intl.DateTimeFormat(locale, {
                    dateStyle: "medium",
                    timeZone: "UTC",
                  }).format(new Date(project.createdAt))}
                </dd>
              </div>
            </dl>
          )}
        </>
      ) : (
        <p role="alert">{t("notFound")}</p>
      )}
    </DemoDashboardPage>
  );
}
