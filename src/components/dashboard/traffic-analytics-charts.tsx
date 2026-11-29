"use client";

import { useFormatter, useLocale, useTranslations } from 'use-intl';

import { Github, Globe, Search, Sparkles, X, Zap } from "lucide-react";
import { Fragment, useState, type CSSProperties } from "react";

import { PeriodComparisonChart } from "./period-comparison-chart";
import { formatChartDate } from "./dashboard-chart-data";
import { AnalyticsComparison } from "./analytics-comparison";
import { TrafficSparkline } from "./top-pages-card";
import { GeographicAudienceMap } from "./geographic-audience-map";
import {
  comparePeriods,
  type TrafficFocus,
  type TrafficReport,
} from "./traffic-analytics-model";
import { Button } from "@/components/ui/button";
import { CountryFlag } from "@/components/ui/country-flag";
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
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { resolveCountryLocation } from "@/lib/country-locations";

export function trafficWindowLabel(
  window: { start: string; end: string },
  locale = "en-US",
) {
  return `${formatChartDate(window.start, locale)} – ${formatChartDate(window.end, locale)}`;
}

export function TrafficPerformanceChart({
  report,
  focusLabel,
  onClearFocus,
}: {
  report: TrafficReport;
  focusLabel?: string;
  onClearFocus: () => void;
}) {
  const t = useTranslations("TrafficCharts");
  const locale = useLocale();
  const format = useFormatter();
  const comparison = comparePeriods(
    report.current.visitors,
    report.previous?.visitors ?? null,
  );
  const points = report.points.map((point) => ({
    ...point,
    current: point.visitors,
    previous: point.previous?.visitors ?? null,
  }));
  return (
    <Card
      id="traffic-performance"
      className="min-w-0 gap-0 overflow-hidden py-0"
      aria-label={t("performance")}
    >
      <CardHeader className="gap-3 px-4 sm:px-5">
        <div className="flex min-w-0 flex-col gap-1.5">
          <CardTitle>{t("performance")}</CardTitle>
          {focusLabel && <CardDescription>{focusLabel}</CardDescription>}
        </div>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">
                {format.number(report.current.visitors)}
              </span>
              <AnalyticsComparison
                current={report.current.visitors}
                previous={report.previous?.visitors ?? null}
              />
              <span className="text-sm text-muted-foreground">
                {t("visitorUnit", { count: report.current.visitors })}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {comparison.change === null
                ? t("previousUnavailable")
                : t("previousChange", {
                    count: `${comparison.change > 0 ? "+" : comparison.change < 0 ? "−" : ""}${format.number(Math.abs(comparison.change))}`,
                    days: report.windows.days,
                  })}
            </p>
          </div>
          {focusLabel && (
            <Button variant="ghost" size="sm" onClick={onClearFocus}>
              <X data-icon="inline-start" />
              {t("clearSelection")}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="px-2 sm:px-4">
        <PeriodComparisonChart points={points} label={t("visitors")} />
      </CardContent>
      <CardFooter className="flex-wrap justify-between gap-2 border-t bg-muted/50 px-4 py-3 text-xs text-muted-foreground sm:px-5">
        <span className="inline-flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-chart-1" />
          {trafficWindowLabel(report.windows.current, locale)}
          <span className="ml-1 h-px w-3 border-t border-dashed border-muted-foreground" />
          {trafficWindowLabel(report.windows.previous, locale)}
        </span>
        <span>
          {t("signupRate")}{" "}
          <span className="font-medium tabular-nums text-foreground">
            {format.number(report.signupRate / 100, {
              style: "percent",
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            })}
          </span>
        </span>
      </CardFooter>
    </Card>
  );
}

const sourceIcons = {
  Direct: Globe,
  Google: Search,
  GitHub: Github,
  "Product Hunt": Zap,
  ChatGPT: Sparkles,
};

export function AcquisitionCard({
  report,
  focus,
  onSelect,
}: {
  report: TrafficReport;
  focus?: TrafficFocus;
  onSelect: (value: string) => void;
}) {
  const t = useTranslations("TrafficCharts");
  const format = useFormatter();
  const sourceLabel = (value: string) =>
    value === "Direct" ? t("directSource") : value;
  return (
    <Card
      className="min-w-0 gap-0 overflow-hidden py-0"
      aria-label={t("acquisition")}
      style={
        { "--dashboard-card-content-padding": "0.5rem 0" } as CSSProperties
      }
    >
      <CardHeader className="px-4 sm:px-5">
        <CardTitle>{t("acquisition")}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-1 px-3 pb-3 sm:px-4">
        {report.sources.length ? (
          report.sources.map((source) => {
            const Icon =
              sourceIcons[source.label as keyof typeof sourceIcons] ?? Globe;
            const selected =
              focus?.dimension === "source" && focus.value === source.label;
            return (
              <button
                key={source.label}
                type="button"
                onClick={() => onSelect(source.label)}
                aria-label={t("showSourceTrend", {
                  source: sourceLabel(source.label),
                })}
                aria-pressed={selected}
                aria-controls="traffic-performance"
                className={cn(
                  "group flex flex-col gap-1.5 rounded-lg border border-transparent px-2 py-2 text-left outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring",
                  selected && "border-border bg-muted/60",
                )}
              >
                <span className="flex items-center gap-2.5">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-md border">
                    <Icon
                      aria-hidden="true"
                      className="size-3.5 text-muted-foreground"
                    />
                  </span>
                  <span className="min-w-0 flex-1 text-sm font-medium">
                    {sourceLabel(source.label)}
                  </span>
                  <span className="hidden sm:block">
                    <TrafficSparkline points={source.trend} />
                  </span>
                  <span className="flex w-28 shrink-0 items-center justify-end gap-2 text-sm">
                    <span className="font-medium tabular-nums">
                      {format.number(source.value)}
                    </span>
                    <span className="text-xs">
                      <AnalyticsComparison
                        current={source.value}
                        previous={source.previousValue}
                        compact
                      />
                    </span>
                  </span>
                </span>
                <span className="flex items-center gap-3 pl-9.5">
                  <span
                    className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
                    aria-hidden="true"
                  >
                    <span
                      className="block h-full rounded-full bg-chart-2/65"
                      style={{ width: `${source.share * 100}%` }}
                    />
                  </span>
                  <span className="w-10 text-right text-[11px] tabular-nums text-muted-foreground">
                    {format.number(source.share, {
                      style: "percent",
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })}
                  </span>
                </span>
              </button>
            );
          })
        ) : (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>{t("noSourceTitle")}</EmptyTitle>
              <EmptyDescription>{t("noSourceDescription")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </CardContent>
    </Card>
  );
}

export function TrafficAudienceCard({ report }: { report: TrafficReport }) {
  const t = useTranslations("TrafficCharts");
  const locale = useLocale();
  const format = useFormatter();
  const countryNames = new Intl.DisplayNames([locale], { type: "region" });
  const countryLabel = (value: string) => {
    const code = resolveCountryLocation(value)?.code;
    return code ? (countryNames.of(code) ?? value) : value;
  };
  const [selected, setSelected] = useState("Devices");
  const [country, setCountry] = useState<string>();
  const groups = [
    { title: "Devices", label: t("devices"), rows: report.devices },
    { title: "Browsers", label: t("browsers"), rows: report.browsers },
    { title: "Countries", label: t("countries"), rows: report.countries },
  ];
  return (
    <Card
      className="min-w-0 gap-0 overflow-hidden py-0"
      aria-label={t("audience")}
    >
      <CardHeader className="px-4 sm:px-5">
        <CardTitle>{t("audience")}</CardTitle>
      </CardHeader>
      <CardContent className="flex min-w-0 flex-col gap-0 px-0">
        <GeographicAudienceMap
          countries={report.countries.map((row) => ({
            country: row.label,
            value: row.value,
          }))}
          total={report.current.visitors}
          activeCountry={country}
          onCountryChange={setCountry}
          className="px-4 pb-4 sm:px-5"
        />
        <Separator />
        <ToggleGroup
          type="single"
          value={selected}
          onValueChange={(value) => {
            if (groups.some((group) => group.title === value))
              setSelected(value);
          }}
          variant="segmented"
          size="sm"
          className="mx-4 mt-4 sm:hidden"
          aria-label={t("audienceBreakdown")}
        >
          {groups.map((group) => (
            <ToggleGroupItem key={group.title} value={group.title}>
              {group.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="grid gap-0 px-4 py-4 sm:grid-cols-3 sm:px-5">
          {groups.map((group, groupIndex) => (
            <div
              key={group.title}
              className={cn(
                "relative min-w-0 flex-col gap-2 sm:flex sm:px-4 first:sm:pl-0 last:sm:pr-0",
                selected === group.title ? "flex" : "hidden",
              )}
            >
              <h3 className="text-xs font-medium text-muted-foreground">
                {group.label}
              </h3>
              <Separator />
              {groupIndex < groups.length - 1 && (
                <Separator
                  orientation="vertical"
                  className="absolute right-0 top-0 hidden sm:block"
                />
              )}
              {group.rows.length ? (
                <div className="flex flex-col">
                  {group.rows.map((row, index) => {
                    const isCountry = group.title === "Countries";
                    const Row = isCountry ? "button" : "div";
                    const label = isCountry
                      ? countryLabel(row.label)
                      : row.label === "Desktop"
                        ? t("desktop")
                        : row.label === "Mobile"
                          ? t("mobile")
                          : row.label;
                    return (
                      <Fragment key={row.label}>
                        <Row
                          type={isCountry ? "button" : undefined}
                          onMouseEnter={
                            isCountry ? () => setCountry(row.label) : undefined
                          }
                          onFocus={
                            isCountry ? () => setCountry(row.label) : undefined
                          }
                          onClick={
                            isCountry ? () => setCountry(row.label) : undefined
                          }
                          aria-label={
                            isCountry
                              ? t("countryVisitors", {
                                  country: label,
                                  count: row.value,
                                })
                              : undefined
                          }
                          className={cn(
                            "relative flex items-center justify-between gap-2 overflow-hidden rounded-sm py-1.5 text-left text-xs",
                            isCountry &&
                              "cursor-pointer outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                          )}
                        >
                          <span
                            className="absolute inset-y-0 left-0 bg-muted/60"
                            style={{ width: `${row.share * 100}%` }}
                            aria-hidden="true"
                          />
                          <span className="relative flex min-w-0 items-center gap-2 pl-2">
                            {isCountry && <CountryFlag country={row.label} />}
                            <span className="truncate">{label}</span>
                          </span>
                          <span
                            className="relative pr-2 tabular-nums text-muted-foreground"
                            title={t("visitorCount", { count: row.value })}
                          >
                            {format.number(row.share, {
                              style: "percent",
                              minimumFractionDigits: 1,
                              maximumFractionDigits: 1,
                            })}
                          </span>
                        </Row>
                        {index < group.rows.length - 1 && (
                          <Separator className="my-1 opacity-60" />
                        )}
                      </Fragment>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  {t("noObservations")}
                </p>
              )}
            </div>
          ))}
        </div>
      </CardContent>
      <CardFooter className="flex-wrap justify-between gap-2 border-t bg-muted/50 px-4 py-3 text-xs text-muted-foreground sm:px-5">
        <span>{t("visitorCount", { count: report.current.visitors })}</span>
      </CardFooter>
    </Card>
  );
}
