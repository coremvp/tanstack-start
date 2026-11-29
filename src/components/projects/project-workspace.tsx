"use client";

import { useLocale, useTranslations } from 'use-intl';

import { GitBranch, Layers3, Activity } from "lucide-react";
import { useState } from "react";

import { AnalyticsComparison } from "@/components/dashboard/analytics-comparison";
import {
  type ChartPeriod,
  type ReportingWindow,
  formatChartDate,
} from "@/components/dashboard/dashboard-chart-data";
import { PeriodComparisonChart } from "@/components/dashboard/period-comparison-chart";
import { comparePeriods } from "@/components/dashboard/traffic-analytics-model";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  buildProjectActivityReport,
  type ProjectActivityDataset,
  type ProjectActivityMetric,
} from "./project-activity-model";

export type ProjectWorkspaceData = {
  scene: { headline: string; description: string; address: string };
  activity: ProjectActivityDataset;
  branches: { name: string; status: string; updated: string }[];
};

function ProjectActivity({
  data,
  period,
  range,
}: {
  data: ProjectActivityDataset;
  period: ChartPeriod;
  range?: ReportingWindow;
}) {
  const t = useTranslations("ProjectWorkspace");
  const locale = useLocale();
  const labels = {
    requests: t("requests"),
    visitors: t("visitors"),
    builds: t("builds"),
  };
  const number = new Intl.NumberFormat(locale);
  const windowLabel = (window: { start: string; end: string }) =>
    `${formatChartDate(window.start, locale)} – ${formatChartDate(window.end, locale)}`;
  const [metric, setMetric] = useState<ProjectActivityMetric>("requests");
  const report = buildProjectActivityReport(data, period, range);
  const comparison = comparePeriods(
    report.current[metric],
    report.previous?.[metric] ?? null,
  );
  const points = report.points.map((point) => ({
    date: point.date,
    previousDate: point.previousDate,
    current: point[metric],
    previous: point.previous?.[metric] ?? null,
  }));
  return (
    <Card
      className="min-w-0 gap-0 overflow-hidden py-0"
      aria-label={t("projectActivity")}
    >
      <CardHeader className="gap-3 px-4 sm:px-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1.5">
            <CardTitle>
              <h2>{t("activity")}</h2>
            </CardTitle>
          </div>
          <ToggleGroup
            type="single"
            variant="segmented"
            size="sm"
            value={metric}
            aria-label={t("metric")}
            className="w-full sm:w-64"
            onValueChange={(value) => {
              if (value in labels) setMetric(value as ProjectActivityMetric);
            }}
          >
            {(Object.keys(labels) as ProjectActivityMetric[]).map((key) => (
              <ToggleGroupItem key={key} value={key}>
                {labels[key]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">
              {number.format(report.current[metric])}
            </span>
            <AnalyticsComparison
              current={report.current[metric]}
              previous={report.previous?.[metric] ?? null}
            />
            <span className="text-sm text-muted-foreground">
              {labels[metric].toLowerCase()}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            {comparison.change === null
              ? t("previousUnavailable")
              : t("change", {
                  change: `${comparison.change > 0 ? "+" : comparison.change < 0 ? "−" : ""}${number.format(Math.abs(comparison.change))}`,
                  days: report.windows.days,
                })}
          </p>
        </div>
      </CardHeader>
      <CardContent className="px-2 sm:px-4">
        <PeriodComparisonChart points={points} label={labels[metric]} />
      </CardContent>
      <CardFooter className="flex-wrap justify-between gap-2 border-t bg-muted/50 px-4 py-3 text-xs text-muted-foreground sm:px-5">
        <span className="inline-flex flex-wrap items-center gap-2">
          <span className="size-1.5 rounded-full bg-chart-1" />
          {windowLabel(report.windows.current)}
          <span className="ml-1 h-px w-3 border-t border-dashed border-muted-foreground" />
          {windowLabel(report.windows.previous)}
        </span>
      </CardFooter>
    </Card>
  );
}

export function ProjectWorkspace({
  project,
  sample,
  period,
  range,
}: {
  project: { id: string; name: string };
  sample?: ProjectWorkspaceData;
  period: ChartPeriod;
  range?: ReportingWindow;
}) {
  const t = useTranslations("ProjectWorkspace");
  return (
    <div className="flex min-w-0 flex-col gap-4">
      {sample ? (
        <ProjectActivity data={sample.activity} period={period} range={range} />
      ) : (
        <Card className="gap-0 py-0">
          <Empty className="py-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Activity />
              </EmptyMedia>
              <EmptyTitle>{t("noSource")}</EmptyTitle>
              <EmptyDescription>{t("noMetrics")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </Card>
      )}
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <Card
          className="min-w-0 gap-0 overflow-hidden py-0"
          aria-label={t("projectPreview")}
        >
          <CardHeader className="px-4">
            <CardTitle>
              <h2 className="text-sm">{t("preview")}</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            {sample ? (
              <div className="overflow-hidden rounded-md border bg-background">
                <div className="flex items-center gap-1.5 border-b px-3 py-2">
                  <span className="size-1.5 rounded-full bg-muted-foreground/40" />
                  <span className="size-1.5 rounded-full bg-muted-foreground/30" />
                  <span className="size-1.5 rounded-full bg-muted-foreground/20" />
                  <span className="ml-2 truncate text-[10px] text-muted-foreground">
                    {sample.scene.address}
                  </span>
                </div>
                <div className="flex min-h-36 flex-col justify-center gap-3 bg-gradient-to-br from-primary/10 via-background to-background px-5 py-4">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-primary">
                    <Layers3 className="size-3.5" />
                    {project.name}
                  </div>
                  <p className="max-w-xs text-xl font-semibold leading-tight tracking-tight">
                    {sample.scene.headline}
                  </p>
                  <p className="max-w-sm text-xs leading-5 text-muted-foreground">
                    {sample.scene.description}
                  </p>
                </div>
              </div>
            ) : (
              <p className="py-6 text-sm text-muted-foreground">
                {t("noPreview")}
              </p>
            )}
          </CardContent>
          <CardFooter className="mt-auto border-t bg-muted/50 px-4 py-2.5 text-xs text-muted-foreground">
            {t("deploymentNotConnected")}
          </CardFooter>
        </Card>
        <Card
          className="min-w-0 gap-0 overflow-hidden py-0"
          aria-label={t("projectBranches")}
        >
          <CardHeader className="px-4">
            <CardTitle>
              <h2 className="text-sm">{t("branches")}</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y px-4 pb-2">
            {sample ? (
              sample.branches.map((branch) => (
                <div key={branch.name} className="flex items-center gap-3 py-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-md border">
                    <GitBranch className="size-4 text-muted-foreground" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className="truncate font-mono text-xs"
                      title={branch.name}
                    >
                      {branch.name}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {branch.updated}
                    </p>
                  </div>
                  <Badge variant="outline">{branch.status}</Badge>
                </div>
              ))
            ) : (
              <p className="py-6 text-sm text-muted-foreground">
                {t("noBranches")}
              </p>
            )}
          </CardContent>
          <CardFooter className="mt-auto border-t bg-muted/50 px-4 py-2.5 text-xs text-muted-foreground">
            {sample
              ? t("branchCount", { count: sample.branches.length })
              : t("gitNotConnected")}
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
