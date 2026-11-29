"use client";

import { useFormatter, useLocale, useTranslations } from 'use-intl';

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { useId } from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Line,
  XAxis,
  YAxis,
} from "recharts";

import { formatChartDate } from "./dashboard-chart-data";
import {
  revenueComparison,
  revenueMovements,
  type RevenueMetric,
  type RevenueMovement,
  type RevenuePlan,
  type RevenueReport,
  type RevenueWindow,
} from "./revenue-overview-model";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

export function formatRevenueValue(
  value: number,
  metric: RevenueMetric = "collected",
  locale = "en-US",
) {
  return new Intl.NumberFormat(
    locale,
    metric === "customers"
      ? {}
      : { style: "currency", currency: "USD", maximumFractionDigits: 0 },
  ).format(metric === "customers" ? value : value / 100);
}

export function formatRevenueWindow(window: RevenueWindow, locale = "en-US") {
  return `${formatChartDate(window.start, locale)} – ${formatChartDate(window.end, locale)}`;
}

function useRevenuePresentation() {
  const t = useTranslations("RevenueCharts");
  const locale = useLocale();
  const format = useFormatter();
  return {
    t,
    chartDate: (value: string) => formatChartDate(value, locale),
    revenueValue: (value: number, metric: RevenueMetric = "collected") =>
      formatRevenueValue(value, metric, locale),
    revenueWindow: (window: RevenueWindow) =>
      formatRevenueWindow(window, locale),
    compactCurrency: (cents: number) =>
      format.number(cents / 100, {
        style: "currency",
        currency: "USD",
        notation: "compact",
        maximumFractionDigits: 1,
      }),
    percent: (ratio: number) =>
      format.number(ratio, { style: "percent", maximumFractionDigits: 1 }),
  };
}

function ComparisonBadge({
  comparison,
}: {
  comparison: ReturnType<typeof revenueComparison>;
}) {
  const { t, percent } = useRevenuePresentation();
  if (comparison.direction === "unknown")
    return <Badge variant="outline">{t("noComparison")}</Badge>;
  const Icon =
    comparison.direction === "up"
      ? ArrowUpRight
      : comparison.direction === "down"
        ? ArrowDownRight
        : Minus;
  return (
    <Badge variant={comparison.direction === "up" ? "positive" : "outline"}>
      <span
        className={cn(
          "inline-flex items-center gap-1 tabular-nums",
          comparison.direction === "down" && "text-destructive",
        )}
      >
        <Icon aria-hidden="true" className="size-3" />
        {comparison.percent === null
          ? t("new")
          : percent(Math.abs(comparison.percent) / 100)}
      </span>
    </Badge>
  );
}

export function RevenuePerformanceChart({ report }: { report: RevenueReport }) {
  const { t, chartDate, revenueValue, revenueWindow, compactCurrency } =
    useRevenuePresentation();
  const id = useId().replace(/:/g, "");
  const comparison = revenueComparison(
    report.current.collected,
    report.previous?.collected ?? null,
  );
  const data = report.points.map((point) => ({
    ...point,
    current: point.collected,
    previous: point.previousCollected,
  }));
  const config = {
    current: { label: t("currentPeriod"), color: "var(--chart-1)" },
    previous: { label: t("previousPeriod"), color: "var(--muted-foreground)" },
  };

  return (
    <Card
      className="min-w-0 gap-0 overflow-hidden py-0"
      aria-label={t("revenuePerformance")}
    >
      <CardHeader className="gap-3 px-4 sm:px-5">
        <CardTitle>{t("collected")}</CardTitle>
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">
              {revenueValue(report.current.collected)}
            </span>
            <ComparisonBadge comparison={comparison} />
          </div>
          <p className="text-xs text-muted-foreground">
            {comparison.change === null
              ? t("previousUnavailable")
              : t("previousChange", {
                  amount: `${comparison.change > 0 ? "+" : comparison.change < 0 ? "−" : ""}${revenueValue(Math.abs(comparison.change))}`,
                  days: report.windows.days,
                })}
          </p>
        </div>
      </CardHeader>
      <CardContent className="px-2 sm:px-4">
        <ChartContainer
          config={config}
          className="aspect-auto h-64 w-full sm:h-72"
          aria-label={t("periodsChart")}
        >
          <ComposedChart
            accessibilityLayer
            data={data}
            margin={{ top: 10, right: 0, bottom: 0, left: 4 }}
          >
            <defs>
              <linearGradient id={`revenue-${id}`} x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor="var(--color-current)"
                  stopOpacity={0.23}
                />
                <stop
                  offset="95%"
                  stopColor="var(--color-current)"
                  stopOpacity={0.015}
                />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="date"
              axisLine={false}
              tickLine={false}
              tickMargin={10}
              minTickGap={36}
              tickFormatter={chartDate}
            />
            <YAxis
              orientation="right"
              axisLine={false}
              tickLine={false}
              width={48}
              tickMargin={8}
              tickCount={4}
              domain={[0, "auto"]}
              tickFormatter={(value) => compactCurrency(value)}
            />
            <ChartTooltip
              cursor={{ stroke: "var(--border)", strokeDasharray: "3 3" }}
              content={
                <ChartTooltipContent
                  labelFormatter={(value) => chartDate(String(value))}
                  formatter={(value, name, item) => (
                    <span className="flex w-full items-center justify-between gap-5">
                      <span className="text-muted-foreground">
                        {name === "previous"
                          ? t("previousOnDate", {
                              date: chartDate(item.payload.previousDate),
                            })
                          : t("currentPeriod")}
                      </span>
                      <span className="font-mono font-medium tabular-nums">
                        {revenueValue(Number(value))}
                      </span>
                    </span>
                  )}
                />
              }
            />
            <Line
              type="monotone"
              dataKey="previous"
              stroke="var(--color-previous)"
              strokeWidth={1.5}
              strokeOpacity={0.65}
              strokeDasharray="4 4"
              dot={false}
              activeDot={false}
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="current"
              stroke="var(--color-current)"
              fill={`url(#revenue-${id})`}
              strokeWidth={2}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ChartContainer>
      </CardContent>
      <CardFooter className="flex flex-wrap justify-between gap-2 px-4 text-xs text-muted-foreground sm:px-5">
        <span className="inline-flex items-center gap-2">
          <span className="size-2 rounded-full bg-chart-1" />
          {revenueWindow(report.windows.current)}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-4 border-t border-dashed border-muted-foreground" />
          {report.previous
            ? revenueWindow(report.windows.previous)
            : t("unavailableWindow", {
                dates: revenueWindow(report.windows.previous),
              })}
        </span>
      </CardFooter>
    </Card>
  );
}

export function RevenueMovementChart({
  report,
  selectedMovement,
  onMovementChange,
}: {
  report: RevenueReport;
  selectedMovement?: RevenueMovement;
  onMovementChange: (movement?: RevenueMovement) => void;
}) {
  const { t, revenueValue, compactCurrency } = useRevenuePresentation();
  const net = report.endMrr - report.startMrr;
  const floor = Math.max(
    0,
    Math.floor(
      (Math.min(
        report.startMrr,
        report.endMrr,
        ...report.movements.map((movement) => movement.range[0]),
      ) *
        0.9) /
        100000,
    ) * 100000,
  );
  const ceiling = Math.max(
    floor + 100000,
    Math.ceil(
      (Math.max(
        report.startMrr,
        report.endMrr,
        ...report.movements.map((movement) => movement.range[1]),
      ) *
        1.04) /
        100000,
    ) * 100000,
  );
  const data = [
    {
      key: "start",
      label: t("start"),
      range: [floor, report.startMrr],
      amount: report.startMrr,
      display: compactCurrency(report.startMrr),
      color: "var(--chart-3)",
    },
    ...report.movements.map((movement) => ({
      ...movement,
      key: movement.kind,
      label: t(`movements.${movement.kind}`),
      display: `${movement.amount > 0 ? "+" : movement.amount < 0 ? "−" : ""}${compactCurrency(Math.abs(movement.amount))}`,
      color:
        movement.amount < 0
          ? "var(--destructive)"
          : movement.amount > 0
            ? "var(--positive)"
            : "var(--muted-foreground)",
    })),
    {
      key: "end",
      label: t("end"),
      range: [floor, report.endMrr],
      amount: report.endMrr,
      display: compactCurrency(report.endMrr),
      color: "var(--chart-3)",
    },
  ];
  return (
    <Card
      className="min-w-0 gap-0 overflow-hidden py-0"
      aria-label={t("recurringMovement")}
    >
      <CardHeader className="gap-1.5 px-4 sm:px-5">
        <CardTitle>{t("mrrMovement")}</CardTitle>
        <p
          className={cn(
            "mt-1 text-2xl font-semibold tracking-tight tabular-nums",
            net > 0
              ? "text-positive"
              : net < 0
                ? "text-destructive"
                : "text-foreground",
          )}
        >
          {net > 0 ? "+" : net < 0 ? "−" : ""}
          {revenueValue(Math.abs(net))}
          <span className="ml-2 text-xs font-normal text-muted-foreground">
            {t("netChange")}
          </span>
        </p>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-2 px-2 sm:px-4">
        <ChartContainer
          className="aspect-auto h-48 w-full"
          config={{ range: { label: t("mrr"), color: "var(--chart-3)" } }}
          aria-label={t("mrrWaterfall")}
        >
          <BarChart
            accessibilityLayer
            data={data}
            margin={{ top: 20, left: 0, right: 0, bottom: 0 }}
          >
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tickMargin={10}
              interval={0}
              fontSize={10}
              tickFormatter={(value) =>
                value === t("movements.expansion")
                  ? t("movementShort.expansion")
                  : value === t("movements.contraction")
                    ? t("movementShort.contraction")
                    : value
              }
            />
            <YAxis
              orientation="right"
              axisLine={false}
              tickLine={false}
              width={42}
              tickCount={4}
              domain={[floor, ceiling]}
              tickFormatter={(value) => compactCurrency(value)}
            />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  hideIndicator
                  formatter={(_, __, item) => (
                    <span className="flex w-full items-center justify-between gap-4">
                      <span className="text-muted-foreground">
                        {item.payload.label}
                      </span>
                      <span className="font-mono font-medium">
                        {item.payload.amount < 0
                          ? "−"
                          : item.payload.key === "start" ||
                              item.payload.key === "end"
                            ? ""
                            : "+"}
                        {revenueValue(Math.abs(item.payload.amount))}
                      </span>
                    </span>
                  )}
                />
              }
            />
            <Bar
              dataKey="range"
              maxBarSize={48}
              radius={3}
              isAnimationActive={false}
            >
              {data.map((item) => (
                <Cell
                  key={item.key}
                  fill={item.color}
                  fillOpacity={
                    !selectedMovement ||
                    item.key === selectedMovement ||
                    item.key === "start" ||
                    item.key === "end"
                      ? 0.9
                      : 0.3
                  }
                  cursor={
                    item.key === "start" || item.key === "end"
                      ? "default"
                      : "pointer"
                  }
                  onClick={() => {
                    if (revenueMovements.includes(item.key as RevenueMovement))
                      onMovementChange(
                        selectedMovement === item.key
                          ? undefined
                          : (item.key as RevenueMovement),
                      );
                  }}
                />
              ))}
              <LabelList
                dataKey="display"
                position="top"
                offset={8}
                fontSize={10}
                fill="var(--foreground)"
              />
            </Bar>
          </BarChart>
        </ChartContainer>
        <ToggleGroup
          type="single"
          size="sm"
          variant="segmented"
          value={selectedMovement ?? ""}
          aria-label={t("filterMovement")}
          aria-controls="revenue-activity"
          className="w-full"
          onValueChange={(value) =>
            onMovementChange(
              revenueMovements.includes(value as RevenueMovement)
                ? (value as RevenueMovement)
                : undefined,
            )
          }
        >
          {report.movements.map((movement) => (
            <ToggleGroupItem
              key={movement.kind}
              value={movement.kind}
              aria-label={t("showMovement", {
                movement: t(`movements.${movement.kind}`),
              })}
            >
              {t(`movementShort.${movement.kind}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </CardContent>
      <CardFooter className="justify-between gap-2 px-4 text-xs text-muted-foreground sm:px-5">
        <span className="shrink-0 tabular-nums">
          {t("endingMrr", { amount: revenueValue(report.endMrr) })}
        </span>
      </CardFooter>
    </Card>
  );
}

const planColors: Record<RevenuePlan, string> = {
  Growth: "var(--chart-2)",
  Scale: "var(--chart-3)",
  Starter: "var(--chart-4)",
};

export function RevenuePlanChart({
  report,
  selectedPlan,
  onPlanChange,
}: {
  report: RevenueReport;
  selectedPlan?: RevenuePlan;
  onPlanChange: (plan?: RevenuePlan) => void;
}) {
  const { t, revenueValue, percent } = useRevenuePresentation();
  const max = Math.max(
    1,
    ...report.plans.flatMap((plan) => [
      plan.collected,
      plan.previousCollected ?? 0,
    ]),
  );
  return (
    <Card
      className="min-w-0 gap-0 overflow-hidden py-0"
      aria-label={t("planPerformance")}
    >
      <CardHeader className="gap-1.5 px-4 sm:px-5">
        <CardTitle>{t("byPlan")}</CardTitle>
        <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">
          {revenueValue(report.current.collected)}
        </p>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-center gap-2 px-3 sm:px-4">
        {report.plans.map((plan) => (
          <button
            type="button"
            key={plan.plan}
            aria-pressed={selectedPlan === plan.plan}
            aria-label={t("showPlan", { plan: plan.plan })}
            aria-controls="revenue-activity"
            onClick={() =>
              onPlanChange(selectedPlan === plan.plan ? undefined : plan.plan)
            }
            className={cn(
              "flex w-full flex-col gap-2 rounded-md border border-transparent p-2 text-left transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              selectedPlan === plan.plan && "border-border bg-muted/60",
            )}
          >
            <span className="flex items-center justify-between gap-2 text-sm">
              <span className="font-medium">{plan.plan}</span>
              <span className="font-medium tabular-nums">
                {revenueValue(plan.collected)}
                <span className="ml-2 font-normal text-muted-foreground">
                  {percent(plan.share)}
                </span>
              </span>
            </span>
            <span
              className="relative block h-2 rounded-sm bg-muted"
              role="meter"
              aria-label={t("planCollected", { plan: plan.plan })}
              aria-valuemin={0}
              aria-valuemax={max}
              aria-valuenow={plan.collected}
              aria-valuetext={t("planShare", {
                amount: revenueValue(plan.collected),
                share: percent(plan.share),
              })}
            >
              <span
                className="block h-full rounded-sm"
                style={{
                  width: `${(plan.collected / max) * 100}%`,
                  background: planColors[plan.plan],
                }}
              />
              {plan.previousCollected !== null && (
                <span
                  className="absolute -top-1 h-4 border-l-2 border-muted-foreground"
                  style={{
                    left: `calc(${(plan.previousCollected / max) * 100}% - 1px)`,
                  }}
                />
              )}
            </span>
            <span className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                {plan.previousCollected === null
                  ? t("previousUnavailable")
                  : t("previousAmount", {
                      amount: revenueValue(plan.previousCollected),
                    })}
              </span>
              <span
                className={cn(
                  "tabular-nums",
                  plan.comparison.direction === "up" && "text-positive",
                  plan.comparison.direction === "down" && "text-destructive",
                )}
              >
                {plan.comparison.direction === "unknown"
                  ? "—"
                  : plan.comparison.percent === null
                    ? t("new")
                    : `${plan.comparison.percent > 0 ? "+" : ""}${percent(plan.comparison.percent / 100)}`}
              </span>
            </span>
          </button>
        ))}
      </CardContent>
    </Card>
  );
}
