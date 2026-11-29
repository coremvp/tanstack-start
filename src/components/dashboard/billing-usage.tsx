"use client";

import { useFormatter, useLocale, useTranslations } from "use-intl";

import { type ReactNode, useId, useState } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

import { formatChartDate } from "./dashboard-chart-data";

/** Credits used per day in the current period, split by source (for example a Project). */
export type BillingUsage = {
  /** Singular noun for one source, such as "Project". */
  sourceLabel: string;
  /** The same noun as it reads mid-sentence, such as "project". Defaults to `sourceLabel`. */
  sourceNoun?: string;
  sources: { id: string; label: string }[];
  /** One entry per day from the period start to today, oldest first. */
  days: { date: string; credits: Record<string, number> }[];
  note?: ReactNode;
};

// The largest source takes the brand accent; the others stay neutral so the
// accent is the one color to read. Sources past the third share a light grey.
const sourceColors = [
  "var(--primary)",
  "var(--foreground)",
  "var(--muted-foreground)",
];
const restColor = "var(--border)";

const dayMs = 24 * 60 * 60 * 1000;

export function BillingUsagePanel({
  usage,
  allowance,
  periodEnd,
  ends,
  timeZone,
}: {
  usage: BillingUsage;
  allowance: number;
  /** When the allowance resets, or when access ends for a plan set to cancel. */
  periodEnd: string;
  ends: boolean;
  timeZone?: string;
}) {
  const t = useTranslations("BillingUsage");
  const locale = useLocale();
  const format = useFormatter();
  const [view, setView] = useState<"source" | "day">("source");
  const fillId = `usage-fill-${useId().replace(/[^\w-]/g, "")}`;

  const number = (value: number) => format.number(value);
  const compact = (value: number) =>
    format.number(value, { notation: "compact", maximumFractionDigits: 1 });
  const percentLabel = (value: number, digits = 1) =>
    format.number(value, {
      style: "percent",
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  const shortDate = (value: string) =>
    new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
      timeZone,
    }).format(new Date(value));

  const sources = usage.sources
    .map((source) => ({
      ...source,
      credits: usage.days.reduce(
        (sum, day) => sum + (day.credits[source.id] ?? 0),
        0,
      ),
    }))
    .sort((a, b) => b.credits - a.credits)
    .map((source, index) => ({
      ...source,
      color: sourceColors[index] ?? restColor,
    }));
  const used = sources.reduce((sum, source) => sum + source.credits, 0);
  const share = (credits: number) => (used > 0 ? credits / used : 0);

  const first = usage.days[0]?.date;
  const last = usage.days.at(-1)?.date;
  const elapsed = usage.days.length;
  const periodDays = first
    ? Math.max(
        elapsed,
        Math.round((Date.parse(periodEnd) - Date.parse(first)) / dayMs),
      )
    : elapsed;
  const daysLeft = last
    ? Math.max(
        0,
        // Recorded days have passed; count from the next day.
        Math.round((Date.parse(periodEnd) - Date.parse(last)) / dayMs) - 1,
      )
    : 0;
  const dailyAverage = elapsed > 0 ? Math.round(used / elapsed) : 0;
  const projected = dailyAverage * periodDays;

  const chartConfig = Object.fromEntries(
    sources.map((source) => [
      source.id,
      { label: source.label, color: source.color },
    ]),
  );
  const chartData = usage.days.map((day) => ({
    date: day.date,
    ...day.credits,
  }));

  const totals = [
    { label: t("remaining"), value: number(Math.max(0, allowance - used)) },
    { label: t("dailyAverage"), value: number(dailyAverage) },
    {
      label: t("projected"),
      value: number(projected),
      warn: projected > allowance,
    },
    { label: t("daysLeft"), value: number(daysLeft) },
  ];

  const rows =
    view === "source"
      ? sources.map((source) => ({
          key: source.id,
          label: source.label,
          credits: source.credits,
          color: source.color as string | null,
        }))
      : usage.days
          .map((day) => ({
            key: day.date,
            label: formatChartDate(day.date, locale),
            credits: Object.values(day.credits).reduce(
              (sum, value) => sum + value,
              0,
            ),
            color: null,
          }))
          .reverse();

  return (
    <div className="overflow-hidden rounded-xl border bg-card text-card-foreground">
      <div className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="mb-1.5 text-xs text-muted-foreground">
              {t("creditsUsed")}
            </p>
            <p className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
              <span className="text-[30px] leading-none font-semibold tracking-[-0.035em]">
                {number(used)}
              </span>
              <span className="text-[13px] text-muted-foreground">
                {t("ofAllowance", {
                  percent: percentLabel(
                    allowance > 0 ? used / allowance : 0,
                    0,
                  ),
                  allowance: number(allowance),
                })}
              </span>
            </p>
          </div>
          <p className="shrink-0 text-xs text-muted-foreground">
            {ends
              ? t("until", { date: shortDate(periodEnd) })
              : t("resets", { date: shortDate(periodEnd) })}
          </p>
        </div>

        <div
          role="meter"
          aria-label={t("meterLabel")}
          aria-valuemin={0}
          aria-valuemax={allowance}
          aria-valuenow={Math.min(used, allowance)}
          aria-valuetext={t("meterText", {
            used: number(used),
            allowance: number(allowance),
          })}
          className="mt-4 flex h-1.5 gap-[3px] overflow-hidden"
        >
          {/* Past the allowance, segments share the full track. */}
          {sources.map((source) => (
            <span
              key={source.id}
              className="h-full min-w-0 rounded-full"
              style={{
                width: `${(source.credits / Math.max(used, allowance)) * 100}%`,
                background: source.color,
              }}
            />
          ))}
          {used < allowance && (
            <span className="h-full min-w-1.5 flex-1 rounded-full bg-muted" />
          )}
        </div>

        <ul
          aria-label={t("bySource", {
            source: usage.sourceNoun ?? usage.sourceLabel,
          })}
          className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px]"
        >
          {sources.map((source) => (
            <li
              key={source.id}
              className="flex min-w-0 items-center gap-1.5 whitespace-nowrap"
            >
              <span
                aria-hidden="true"
                className="size-2 shrink-0 rounded-[2px]"
                style={{ background: source.color }}
              />
              <span className="text-muted-foreground">{source.label}</span>
              <span className="font-medium tabular-nums">
                {number(source.credits)}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="border-t px-5 pt-3.5 pb-1">
        <h3 className="text-[13px] font-medium">{t("dailyCredits")}</h3>
        <ChartContainer
          config={chartConfig}
          className="mt-2 aspect-auto h-32 w-full"
        >
          <AreaChart
            accessibilityLayer
            title={t("chartLabel", {
              source: usage.sourceNoun ?? usage.sourceLabel,
            })}
            data={chartData}
            margin={{ top: 4, left: 0, right: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor="var(--primary)"
                  stopOpacity={0.16}
                />
                <stop
                  offset="100%"
                  stopColor="var(--primary)"
                  stopOpacity={0}
                />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="date"
              axisLine={false}
              tickLine={false}
              tickMargin={8}
              minTickGap={40}
              tickFormatter={(value) => formatChartDate(String(value), locale)}
            />
            <YAxis
              orientation="right"
              axisLine={false}
              tickLine={false}
              width={34}
              tickCount={3}
              allowDecimals={false}
              tickFormatter={(value) => compact(Number(value))}
            />
            <ChartTooltip
              cursor={{ stroke: "var(--border)" }}
              content={({ active, label, payload }) => (
                // Largest value that day first.
                <ChartTooltipContent
                  active={active}
                  label={label}
                  payload={[...(payload ?? [])].sort(
                    (a, b) => Number(b.value ?? 0) - Number(a.value ?? 0),
                  )}
                  indicator="dot"
                  className="min-w-44"
                  formatter={(value, name, item) => (
                    <span className="flex w-full items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="size-2 shrink-0 rounded-full"
                        style={{ background: item.color }}
                      />
                      <span className="text-muted-foreground">
                        {chartConfig[String(name)]?.label ?? name}
                      </span>
                      <span className="ml-auto pl-4 font-medium text-foreground tabular-nums">
                        {number(Number(value))}
                      </span>
                    </span>
                  )}
                  labelFormatter={(value, items) => (
                    <span className="flex w-full items-center gap-2">
                      {formatChartDate(String(value), locale)}
                      <span className="ml-auto pl-4 tabular-nums">
                        {t("dayTotal", {
                          total: number(
                            items.reduce(
                              (sum, item) => sum + Number(item.value ?? 0),
                              0,
                            ),
                          ),
                        })}
                      </span>
                    </span>
                  )}
                />
              )}
            />
            {/* Draw the largest source last so the accent line sits on top. */}
            {[...sources].reverse().map((source, index, list) => {
              const top = index === list.length - 1;
              return (
                <Area
                  key={source.id}
                  type="monotone"
                  dataKey={source.id}
                  stroke={`var(--color-${source.id})`}
                  strokeWidth={top ? 2 : 1.5}
                  fill={top ? `url(#${fillId})` : "none"}
                  dot={false}
                  activeDot={{ r: 3, strokeWidth: 0 }}
                  isAnimationActive={false}
                />
              );
            })}
          </AreaChart>
        </ChartContainer>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t px-5 py-3.5 sm:grid-cols-4">
        {totals.map((total) => (
          <div key={total.label}>
            <dt className="text-xs text-muted-foreground">{total.label}</dt>
            <dd
              className={cn(
                "mt-0.5 text-[15px] font-semibold tracking-[-0.01em] tabular-nums",
                total.warn && "text-warning",
              )}
            >
              {total.value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="border-t">
        <div className="flex items-center justify-between gap-3 px-5 py-3">
          <h3 className="text-[13px] font-medium">{t("breakdown")}</h3>
          <ToggleGroup
            type="single"
            variant="segmented"
            size="sm"
            value={view}
            onValueChange={(value) => {
              if (value) setView(value as "source" | "day");
            }}
            aria-label={t("breakdownBy")}
          >
            <ToggleGroupItem value="source" className="h-7 px-3 text-xs">
              {usage.sourceLabel}
            </ToggleGroupItem>
            <ToggleGroupItem value="day" className="h-7 px-3 text-xs">
              {t("day")}
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
        <Table className="text-[13px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {view === "source" ? (
                <TableHead className="h-8 w-10 pl-5 text-xs font-normal text-muted-foreground">
                  #
                </TableHead>
              ) : null}
              <TableHead
                className={cn(
                  "h-8 text-xs font-normal text-muted-foreground",
                  view === "day" && "pl-5",
                )}
              >
                {view === "source" ? usage.sourceLabel : t("date")}
              </TableHead>
              <TableHead className="h-8 text-right text-xs font-normal text-muted-foreground">
                {t("credits")}
              </TableHead>
              <TableHead className="h-8 w-20 pr-5 text-right text-xs font-normal text-muted-foreground">
                {t("share")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) => (
              <TableRow key={row.key}>
                {view === "source" ? (
                  <TableCell className="py-2.5 pl-5 text-muted-foreground tabular-nums">
                    {index + 1}
                  </TableCell>
                ) : null}
                <TableCell className={cn("py-2.5", view === "day" && "pl-5")}>
                  <span className="block max-w-60">
                    <span className="block truncate">{row.label}</span>
                    {row.color ? (
                      <span
                        aria-hidden="true"
                        className="mt-1.5 block h-0.5 rounded-full"
                        style={{
                          width: `${Math.max(4, share(row.credits) * 100)}%`,
                          background: row.color,
                        }}
                      />
                    ) : null}
                  </span>
                </TableCell>
                <TableCell className="py-2.5 text-right font-medium tabular-nums">
                  {number(row.credits)}
                </TableCell>
                <TableCell className="py-2.5 pr-5 text-right text-muted-foreground tabular-nums">
                  {percentLabel(share(row.credits))}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {usage.note ? (
        <p className="border-t px-5 py-2.5 text-xs text-muted-foreground">
          {usage.note}
        </p>
      ) : null}
    </div>
  );
}
