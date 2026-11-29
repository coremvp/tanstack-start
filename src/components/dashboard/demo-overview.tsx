"use client";

import { useLocale, useTranslations } from 'use-intl';

import { Link } from '@tanstack/react-router';
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState, type ReactNode } from "react";

import { DemoStatusCards } from "@/components/dashboard/status-cards";
import {
  demoOverviewData,
  type DashboardOverviewData,
} from "./demo-overview-data";
import { useDemoOrganization } from "./demo-organization-context";
import { GeographicAudienceGlobe } from "./geographic-audience-globe";
import { demoTrafficData } from "./demo-traffic-data";
import { buildTrafficReport } from "./traffic-analytics-model";
import { CalendarDateRange } from "./demo-analytics-date-range";
import {
  defaultChartPeriod,
  formatChartDate,
  type ChartPeriod,
} from "./dashboard-chart-data";
import {
  buildRevenueReport,
  filterRevenueActivity,
  revenueWindows,
  type RevenueEvent,
  type RevenueWindow,
  type RevenueMovement,
  type RevenuePlan,
} from "./revenue-overview-model";
import {
  formatRevenueValue,
  RevenueMovementChart,
  RevenuePerformanceChart,
  RevenuePlanChart,
} from "./revenue-overview-charts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DemoDashboardPage,
  DemoDashboardPageHeader,
} from "./demo-dashboard-page";
import {
  Card,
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
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

function DemoAccessCard() {
  const t = useTranslations("DashboardOverview");
  const { persona } = useDemoOrganization();
  return (
    <Card className="py-3" data-dashboard-section="demo-access">
      <CardContent className="flex flex-col gap-3 px-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-sm font-medium">{t("yourAccess")}</p>
            <Badge className="capitalize" variant="secondary">
              {t(`roles.${persona.role}`)}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(`access.${persona.role}.description`)}
          </p>
        </div>
        <Button asChild className="sm:shrink-0" size="sm" variant="outline">
          <Link to="/demo/dashboard/organizations">
            {t(`access.${persona.role}.action`)}
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

function RevenueActivity({
  events,
  filterLabel,
  filtered,
  onClear,
}: {
  events: RevenueEvent[];
  filterLabel: string;
  filtered: boolean;
  onClear: () => void;
}) {
  const t = useTranslations("RevenueActivity");
  const locale = useLocale();
  const [page, setPage] = useState(0);
  const pageSize = 6;
  const visible = events.slice(page * pageSize, (page + 1) * pageSize);
  return (
    <Card
      className="min-w-0 gap-0 overflow-hidden py-0"
      id="revenue-activity"
      aria-label={t("title")}
    >
      <CardHeader className="gap-1.5 px-4 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>{t("title")}</CardTitle>
          <div className="flex items-center gap-2">
            {filtered && (
              <Button variant="ghost" size="sm" onClick={onClear}>
                {t("clearFilters")}
              </Button>
            )}
            <Badge variant="outline" aria-live="polite">
              {t("entries", { count: events.length })}
            </Badge>
          </div>
        </div>
        {filtered && <CardDescription>{filterLabel}</CardDescription>}
      </CardHeader>
      <CardContent className="px-0 sm:px-3">
        {events.length ? (
          <Table className="table-fixed" aria-label={t("title")}>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">{t("activity")}</TableHead>
                <TableHead className="hidden w-24 sm:table-cell">
                  {t("plan")}
                </TableHead>
                <TableHead className="w-28 pr-4 text-right sm:w-40">
                  {t("impact")}
                </TableHead>
                <TableHead className="hidden w-24 pr-4 text-right sm:table-cell">
                  {t("date")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((event) => (
                <TableRow key={event.id}>
                  <TableCell className="whitespace-normal py-2.5 pl-4">
                    <p className="font-medium">{t(`kinds.${event.kind}`)}</p>
                    <p className="mt-0.5 break-words text-xs text-muted-foreground">
                      {event.kind === "payment" &&
                      event.id.endsWith("-settlements") &&
                      event.customer === `${event.plan} customers`
                        ? t("sampleCustomers", { plan: event.plan })
                        : event.customer}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground sm:hidden">
                      {event.plan} · {formatChartDate(event.date, locale)}
                    </p>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <Badge variant="secondary">{event.plan}</Badge>
                  </TableCell>
                  <TableCell className="pr-4 text-right tabular-nums">
                    <span
                      className={cn(
                        event.mrrDelta > 0 && "text-positive",
                        event.mrrDelta < 0 && "text-destructive",
                      )}
                    >
                      {event.kind === "payment"
                        ? formatRevenueValue(
                            event.collected,
                            "collected",
                            locale,
                          )
                        : `${event.mrrDelta > 0 ? "+" : "−"}${formatRevenueValue(Math.abs(event.mrrDelta), "mrr", locale)}`}
                      <span className="ml-1 text-xs text-muted-foreground">
                        {event.kind !== "payment" && t("mrr")}
                      </span>
                    </span>
                  </TableCell>
                  <TableCell className="hidden pr-4 text-right text-muted-foreground sm:table-cell">
                    {formatChartDate(event.date, locale)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline" size="sm" onClick={onClear}>
                {t("clearFilters")}
              </Button>
            </EmptyContent>
          </Empty>
        )}
      </CardContent>
      <CardFooter className="flex flex-wrap justify-between gap-2 px-4 text-xs text-muted-foreground sm:px-5">
        <span>
          {events.length
            ? t("pagination", {
                start: page * pageSize + 1,
                end: Math.min((page + 1) * pageSize, events.length),
                total: events.length,
              })
            : t("entries", { count: 0 })}
        </span>
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={t("previousPage")}
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={t("nextPage")}
            disabled={(page + 1) * pageSize >= events.length}
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}

export function DemoAnalytics({
  data,
  period,
  range,
}: {
  data: DashboardOverviewData;
  period: ChartPeriod;
  range?: RevenueWindow;
}) {
  const t = useTranslations("RevenueCharts");
  const [movement, setMovement] = useState<RevenueMovement>();
  const [plan, setPlan] = useState<RevenuePlan>();
  const report = buildRevenueReport(data, period, range);
  const events = filterRevenueActivity(report.events, { movement, plan });
  const filterLabel =
    [movement && t(`movements.${movement}`), plan]
      .filter(Boolean)
      .join(" · ") || t("allActivity");
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <RevenuePerformanceChart report={report} />
      <div className="grid min-w-0 gap-3 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <RevenueMovementChart
          report={report}
          selectedMovement={movement}
          onMovementChange={setMovement}
        />
        <RevenuePlanChart
          report={report}
          selectedPlan={plan}
          onPlanChange={setPlan}
        />
      </div>
      <RevenueActivity
        key={`${report.windows.current.start}-${report.windows.current.end}-${movement}-${plan}`}
        events={events}
        filterLabel={filterLabel}
        filtered={Boolean(movement || plan)}
        onClear={() => {
          setMovement(undefined);
          setPlan(undefined);
        }}
      />
    </section>
  );
}

export function DashboardOverview({
  data,
  eyebrow,
  showSampleBadge = false,
  status,
  title,
}: {
  data: DashboardOverviewData;
  eyebrow?: ReactNode;
  showSampleBadge?: boolean;
  status: ReactNode;
  title: string;
}) {
  const t = useTranslations("DashboardOverview");
  const period = defaultChartPeriod;
  const [range, setRange] = useState<RevenueWindow>();
  const windows = revenueWindows(data.through, period, range);
  const audience =
    windows.current.start >= demoTrafficData.from &&
    windows.current.end <= demoTrafficData.through
      ? buildTrafficReport(demoTrafficData, { period, range: windows.current })
      : null;
  return (
    <DemoDashboardPage
      header={
        <DemoDashboardPageHeader
          actionsAlign="start"
          description={t("description")}
          titleAccessory={eyebrow}
          title={title}
          actions={
            <div className="flex flex-wrap items-start gap-2">
              {showSampleBadge && (
                <Badge variant="outline" className="mt-1.5">
                  {t("sampleData")}
                </Badge>
              )}
              <CalendarDateRange
                range={windows.current}
                earliest={new Date(Date.parse(data.opening.date) + 86_400_000)
                  .toISOString()
                  .slice(0, 10)}
                latest={data.through}
                onRangeChange={setRange}
              />
            </div>
          }
        />
      }
    >
      <GeographicAudienceGlobe
        countries={
          audience?.countries.map((row) => ({
            country: row.label,
            value: row.value,
            previousValue: row.previousValue,
          })) ?? []
        }
        total={audience?.current.visitors ?? null}
        previousTotal={audience?.previous?.visitors ?? null}
        periodDays={windows.days}
      />
      <section
        aria-label={t("sampleRevenue")}
        className="flex min-w-0 flex-col gap-3"
        data-dashboard-section="revenue-components"
      >
        <DemoAnalytics data={data} period={period} range={range} />
      </section>
      <section
        aria-labelledby="account-overview-title"
        className="flex flex-col gap-3 pt-2"
      >
        <h2
          id="account-overview-title"
          className="text-sm font-medium text-muted-foreground"
        >
          {t("accountAccess")}
        </h2>
        {status}
      </section>
    </DemoDashboardPage>
  );
}

export function DemoOverview() {
  const t = useTranslations("DashboardOverview");
  const { persona } = useDemoOrganization();
  const firstName = persona.name.split(" ")[0] || persona.name;
  return (
    <DashboardOverview
      data={demoOverviewData}
      status={
        <>
          <DemoAccessCard />
          <DemoStatusCards />
        </>
      }
      title={t("greeting", { name: firstName })}
    />
  );
}
