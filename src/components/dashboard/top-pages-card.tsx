"use client";

import { useFormatter, useTranslations } from 'use-intl';

import { ArrowUpRight, FileText } from "lucide-react";
import { Area, Line, ComposedChart } from "recharts";
import type { CSSProperties, ReactNode } from "react";

import { AnalyticsComparison } from "./analytics-comparison";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ChartContainer } from "@/components/ui/chart";
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type PageTrafficPoint = {
  date: string;
  visitors: number;
  previousVisitors: number | null;
};
export type TopPageItem = {
  path: string;
  title?: string;
  visitors: number;
  previousVisitors: number | null;
  trend: readonly PageTrafficPoint[];
};
export type TopPagesCardProps = {
  className?: string;
  items: readonly TopPageItem[];
  totalVisitors: number;
  selectedPath?: string;
  onSelect?: (path: string) => void;
  chartId?: string;
  periodLabel: string;
  title?: string;
  description?: string;
  action?: ReactNode;
  footer?: ReactNode;
};

export function TrafficSparkline({
  points,
}: {
  points: readonly PageTrafficPoint[];
}) {
  return (
    <ChartContainer
      config={{
        visitors: { color: "var(--foreground)" },
        previousVisitors: { color: "var(--muted-foreground)" },
      }}
      className="aspect-auto h-8 w-20"
      aria-hidden="true"
    >
      <ComposedChart
        data={[...points]}
        margin={{ top: 3, bottom: 3, left: 1, right: 1 }}
      >
        <Line
          type="monotone"
          dataKey="previousVisitors"
          stroke="var(--color-previousVisitors)"
          strokeOpacity={0.45}
          strokeDasharray="2 2"
          strokeWidth={1}
          dot={false}
          isAnimationActive={false}
        />
        <Area
          type="monotone"
          dataKey="visitors"
          stroke="var(--color-visitors)"
          strokeOpacity={0.6}
          strokeWidth={1.25}
          fill="var(--color-visitors)"
          fillOpacity={0.035}
          isAnimationActive={false}
        />
      </ComposedChart>
    </ChartContainer>
  );
}

// The caller supplies ranked entry pages and dated trends from its own data.
// A null previous value means no data for that period; zero means no visits.
export function TopPagesCard({
  className,
  items,
  totalVisitors,
  selectedPath,
  onSelect,
  chartId,
  periodLabel,
  title,
  description,
  action,
  footer,
}: TopPagesCardProps) {
  const t = useTranslations("TopPages");
  const formatter = useFormatter();
  const heading = title ?? t("title");
  const ordered = [...items].sort(
    (a, b) => b.visitors - a.visitors || a.path.localeCompare(b.path),
  );
  const format = (value: number) => formatter.number(value);
  return (
    <Card
      style={
        { "--dashboard-card-content-padding": "0.5rem 0" } as CSSProperties
      }
      className={cn(
        "@container/card min-w-0 gap-0 overflow-hidden py-0",
        className,
      )}
      aria-label={heading}
    >
      <CardHeader className="px-4 py-4 sm:px-5">
        <CardTitle>{heading}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent className="flex-1 px-3 py-2 sm:px-4">
        {ordered.length ? (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>{t("page")}</TableHead>
                <TableHead className="text-right">{t("visitors")}</TableHead>
                <TableHead className="hidden text-right @lg/card:table-cell">
                  {t("dailyTrend")}
                </TableHead>
                <TableHead className="hidden text-right @md/card:table-cell">
                  {t("change")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ordered.map((page, index) => {
                const share = totalVisitors
                  ? (page.visitors / totalVisitors) * 100
                  : 0;
                const identity = (
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className="hidden w-3 text-xs tabular-nums text-muted-foreground sm:inline">
                      {format(index + 1)}
                    </span>
                    <span className="hidden size-8 shrink-0 items-center justify-center rounded-lg border sm:flex">
                      <FileText className="size-3.5 text-muted-foreground" />
                    </span>
                    <span className="flex min-w-0 flex-col gap-1">
                      <span className="truncate font-medium">
                        {page.title || page.path}
                      </span>
                      {page.title && (
                        <span
                          className="truncate font-mono text-[11px] font-normal text-muted-foreground"
                          title={page.path}
                        >
                          {page.path}
                        </span>
                      )}
                    </span>
                  </span>
                );
                return (
                  <TableRow
                    key={page.path}
                    data-state={
                      selectedPath === page.path ? "selected" : undefined
                    }
                    onClick={onSelect ? () => onSelect(page.path) : undefined}
                    className={cn(onSelect && "cursor-pointer")}
                  >
                    <TableCell className="max-w-0 py-3">
                      {onSelect ? (
                        <button
                          type="button"
                          aria-label={t("showTrend", { path: page.path })}
                          aria-pressed={selectedPath === page.path}
                          aria-controls={chartId}
                          onClick={(event) => {
                            event.stopPropagation();
                            onSelect(page.path);
                          }}
                          className="group flex w-full min-w-0 items-center gap-2 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {identity}
                          <ArrowUpRight
                            aria-hidden="true"
                            className="hidden size-3.5 shrink-0 text-muted-foreground opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 sm:block"
                          />
                        </button>
                      ) : (
                        identity
                      )}
                    </TableCell>
                    <TableCell className="w-28 py-3 text-right @md/card:w-20">
                      <span className="flex flex-col items-end gap-1.5">
                        <span className="font-medium tabular-nums">
                          {format(page.visitors)}
                        </span>
                        <span className="flex items-center gap-2 text-[11px] tabular-nums text-muted-foreground">
                          <span
                            className="hidden h-1 w-8 overflow-hidden rounded-full bg-muted sm:block"
                            aria-hidden="true"
                          >
                            <span
                              className="block h-full bg-foreground/25"
                              style={{ width: `${Math.min(100, share)}%` }}
                            />
                          </span>
                          {formatter.number(share / 100, {
                            style: "percent",
                            minimumFractionDigits: 1,
                            maximumFractionDigits: 1,
                          })}
                          <span className="@md/card:hidden">
                            <AnalyticsComparison
                              current={page.visitors}
                              previous={page.previousVisitors}
                              compact
                            />
                          </span>
                        </span>
                      </span>
                    </TableCell>
                    <TableCell className="hidden w-24 py-3 @lg/card:table-cell">
                      <TrafficSparkline points={page.trend} />
                    </TableCell>
                    <TableCell className="hidden w-20 py-3 text-right text-xs @md/card:table-cell">
                      <AnalyticsComparison
                        current={page.visitors}
                        previous={page.previousVisitors}
                        compact
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ) : (
          <Empty className="py-12">
            <EmptyHeader>
              <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </CardContent>
      <CardFooter className="flex-wrap justify-between gap-2 border-t bg-muted/50 px-4 py-3 text-xs text-muted-foreground sm:px-5">
        {footer ?? (
          <>
            <span>
              {t("totals", { pages: ordered.length, visitors: totalVisitors })}
            </span>
            <span>{periodLabel}</span>
          </>
        )}
      </CardFooter>
    </Card>
  );
}

export function TopPagesCardSkeleton() {
  return (
    <Card className="min-w-0 gap-0 overflow-hidden py-0">
      <CardHeader className="px-5">
        <Skeleton className="h-4 w-24" />
      </CardHeader>
      <CardContent className="flex flex-col gap-5 px-5 pb-5">
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="flex items-center gap-3">
            <Skeleton className="size-8" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-3 w-40" />
            </div>
            <Skeleton className="h-6 w-14" />
          </div>
        ))}
      </CardContent>
      <CardFooter className="border-t bg-muted/50 px-5 py-3">
        <Skeleton className="h-3 w-40" />
      </CardFooter>
    </Card>
  );
}
