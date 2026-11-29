"use client";

import { useTranslations } from 'use-intl';

import { useMemo, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardFooter,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  defaultChartPeriod,
  productProfiles,
  type ProductKey,
  type ReportingWindow,
} from "./dashboard-chart-data";
import { CalendarDateRange } from "./demo-analytics-date-range";
import {
  DemoDashboardPage,
  DemoDashboardPageHeader,
} from "./demo-dashboard-page";
import { demoTrafficData } from "./demo-traffic-data";
import { TopPagesCard, TopPagesCardSkeleton } from "./top-pages-card";
import {
  AcquisitionCard,
  TrafficAudienceCard,
  TrafficPerformanceChart,
} from "./traffic-analytics-charts";
import {
  buildTrafficReport,
  type TrafficFocus,
} from "./traffic-analytics-model";

export function DemoTrafficAnalytics({
  showSampleBadge = false,
}: {
  showSampleBadge?: boolean;
}) {
  const t = useTranslations("TrafficAnalytics");
  const pageTitles: Record<string, string> = {
    "/pricing": t("pageTitles.pricing"),
    "/docs/nextjs": t("pageTitles.docs"),
    "/blog/ship-saas-faster": t("pageTitles.blog"),
    "/": t("pageTitles.home"),
    "/templates": t("pageTitles.templates"),
  };
  const period = defaultChartPeriod;
  const [range, setRange] = useState<ReportingWindow>();
  const [product, setProduct] = useState<ProductKey>("all-products");
  const [focus, setFocus] = useState<TrafficFocus>();
  const performanceRef = useRef<HTMLElement>(null);
  const selectedProduct = product === "all-products" ? undefined : product;
  const report = useMemo(
    () =>
      buildTrafficReport(demoTrafficData, {
        period,
        range,
        product: selectedProduct,
      }),
    [period, range, selectedProduct],
  );
  const focusedReport = useMemo(
    () =>
      focus
        ? buildTrafficReport(demoTrafficData, {
            period,
            range,
            product: selectedProduct,
            focus,
          })
        : report,
    [period, range, selectedProduct, focus, report],
  );
  const focusLabel = focus
    ? focus.dimension === "page"
      ? `${pageTitles[focus.value] ?? focus.value} · ${focus.value}`
      : t("sourceFocus", {
          source: focus.value === "Direct" ? t("directSource") : focus.value,
        })
    : undefined;
  function selectFocus(dimension: TrafficFocus["dimension"], value: string) {
    setFocus((current) =>
      current?.dimension === dimension && current.value === value
        ? undefined
        : { dimension, value },
    );
    performanceRef.current?.focus({ preventScroll: true });
    performanceRef.current?.scrollIntoView({
      block: "start",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  return (
    <DemoDashboardPage
      className="gap-3"
      header={
        <DemoDashboardPageHeader
          actionsAlign="start"
          title={t("title")}
          titleAccessory={
            showSampleBadge ? (
              <Badge variant="outline">{t("sampleData")}</Badge>
            ) : undefined
          }
          description={null}
          actions={
            <div className="flex w-full flex-wrap items-start gap-2 sm:w-auto">
              <Select
                value={product}
                onValueChange={(value) => {
                  if (Object.hasOwn(productProfiles, value))
                    setProduct(value as ProductKey);
                }}
              >
                <SelectTrigger
                  aria-label={t("product")}
                  className="w-45 min-w-0"
                >
                  <SelectValue className="min-w-0 truncate" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {Object.entries(productProfiles).map(([key, profile]) => (
                      <SelectItem key={key} value={key}>
                        {key === "all-products"
                          ? t("allProducts")
                          : profile.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <CalendarDateRange
                range={report.windows.current}
                earliest={demoTrafficData.from}
                latest={demoTrafficData.through}
                onRangeChange={setRange}
              />
            </div>
          }
        />
      }
    >
      <section
        ref={performanceRef}
        tabIndex={-1}
        aria-label={t("performanceDetails")}
        className="min-w-0 scroll-mt-20 outline-none"
      >
        <TrafficPerformanceChart
          report={focusedReport}
          focusLabel={focusLabel}
          onClearFocus={() => setFocus(undefined)}
        />
      </section>
      <section
        className="grid min-w-0 gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]"
        aria-label={t("breakdowns")}
      >
        <AcquisitionCard
          report={report}
          focus={focus}
          onSelect={(value) => selectFocus("source", value)}
        />
        <TopPagesCard
          items={report.pages.map((page) => ({
            path: page.label,
            title: pageTitles[page.label],
            visitors: page.value,
            previousVisitors: page.previousValue,
            trend: page.trend,
          }))}
          totalVisitors={report.current.visitors}
          selectedPath={focus?.dimension === "page" ? focus.value : undefined}
          onSelect={(value) => selectFocus("page", value)}
          chartId="traffic-performance"
          periodLabel={t("dailyTrends", { days: report.windows.days })}
          action={
            focus?.dimension === "page" ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setFocus(undefined)}
              >
                {t("clear")}
              </Button>
            ) : undefined
          }
        />
      </section>
      <TrafficAudienceCard report={report} />
    </DemoDashboardPage>
  );
}

export function DemoTrafficAnalyticsSkeleton() {
  const t = useTranslations("TrafficAnalytics");
  return (
    <DemoDashboardPage
      aria-label={t("loading")}
      className="gap-3"
      header={
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-6 w-40 bg-muted-foreground/10" />
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <Skeleton className="h-9 w-45 bg-muted-foreground/10" />
            <div className="flex w-45 flex-col gap-1.5">
              <Skeleton className="h-9 w-full bg-muted-foreground/10" />
              <Skeleton className="h-4 w-full bg-muted-foreground/10" />
            </div>
          </div>
        </div>
      }
    >
      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="gap-3 px-4 sm:px-5">
          <Skeleton className="h-4 w-36" />
          <div className="flex flex-col gap-1">
            <Skeleton className="h-9 w-48" />
            <Skeleton className="h-4 w-52" />
          </div>
        </CardHeader>
        <CardContent className="px-2 sm:px-4">
          <Skeleton className="h-64 w-full sm:h-72" />
        </CardContent>
        <CardFooter className="flex-wrap justify-between gap-2 border-t bg-muted/50 px-4 py-3 sm:px-5">
          <Skeleton className="h-3 w-48" />
          <Skeleton className="h-3 w-24" />
        </CardFooter>
      </Card>
      <div className="grid min-w-0 gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <TopPagesCardSkeleton />
        <TopPagesCardSkeleton />
      </div>
      <Card className="gap-4">
        <CardHeader>
          <Skeleton className="h-4 w-24" />
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Skeleton className="aspect-[2/1] w-full" />
          <div className="grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-28 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    </DemoDashboardPage>
  );
}
