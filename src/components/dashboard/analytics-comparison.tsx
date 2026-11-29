"use client";

import { useFormatter, useTranslations } from 'use-intl';
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { comparePeriods } from "./traffic-analytics-model";

export function AnalyticsComparison({
  current,
  previous,
  compact = false,
}: {
  current: number;
  previous: number | null;
  compact?: boolean;
}) {
  const t = useTranslations("AnalyticsComparison");
  const format = useFormatter();
  const comparison = comparePeriods(current, previous);
  const Icon =
    comparison.direction === "up"
      ? ArrowUpRight
      : comparison.direction === "down"
        ? ArrowDownRight
        : Minus;
  const value =
    comparison.direction === "unknown"
      ? "—"
      : comparison.percent === null
        ? t("new")
        : format.number(Math.abs(comparison.percent) / 100, {
            style: "percent",
            maximumFractionDigits: 1,
          });
  const description =
    comparison.direction === "unknown"
      ? t("unavailable")
      : comparison.percent === null
        ? t("newActivity")
        : t("change", { value, direction: comparison.direction });
  const content = (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap tabular-nums",
        comparison.direction === "up" && "text-positive",
        comparison.direction === "down" && "text-destructive",
        comparison.direction === "flat" && "text-muted-foreground",
      )}
      aria-label={description}
      title={description}
    >
      <Icon aria-hidden="true" className="size-3" />
      {value}
    </span>
  );
  return compact ? (
    content
  ) : (
    <Badge variant={comparison.direction === "up" ? "positive" : "outline"}>
      {content}
    </Badge>
  );
}
