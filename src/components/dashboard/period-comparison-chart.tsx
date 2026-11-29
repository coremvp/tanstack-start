"use client";

import { useFormatter, useLocale, useTranslations } from 'use-intl';

import { useId } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { formatChartDate } from "./dashboard-chart-data";

export function PeriodComparisonChart({
  points,
  label,
}: {
  points: {
    date: string;
    previousDate: string;
    current: number;
    previous: number | null;
  }[];
  label: string;
}) {
  const t = useTranslations("PeriodComparison");
  const locale = useLocale();
  const format = useFormatter();
  const chartDate = (value: string) => formatChartDate(value, locale);
  const id = useId().replace(/:/g, "");
  return (
    <ChartContainer
      config={{
        current: { label: t("currentPeriod"), color: "var(--chart-1)" },
        previous: {
          label: t("previousPeriod"),
          color: "var(--muted-foreground)",
        },
      }}
      className="aspect-auto h-64 w-full sm:h-72"
      aria-label={t("chartLabel", { label })}
    >
      <ComposedChart
        accessibilityLayer
        data={points}
        margin={{ top: 10, left: 4, right: 0, bottom: 0 }}
      >
        <defs>
          <linearGradient id={`comparison-${id}`} x1="0" y1="0" x2="0" y2="1">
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
          width={42}
          tickMargin={8}
          tickCount={4}
          allowDecimals={false}
          tickFormatter={(value) =>
            format.number(value, {
              notation: "compact",
              maximumFractionDigits: 1,
            })
          }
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
                    {format.number(Number(value))}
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
          strokeOpacity={0.6}
          strokeDasharray="4 4"
          dot={false}
          activeDot={false}
          isAnimationActive={false}
        />
        <Area
          type="monotone"
          dataKey="current"
          stroke="var(--color-current)"
          strokeWidth={1.8}
          fill={`url(#comparison-${id})`}
          isAnimationActive={false}
        />
      </ComposedChart>
    </ChartContainer>
  );
}
