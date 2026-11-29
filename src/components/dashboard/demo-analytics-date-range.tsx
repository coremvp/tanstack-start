"use client";

import { useLocale, useTranslations } from 'use-intl';
import { enUS, fr } from "react-day-picker/locale";

import { CalendarDays, Check, ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import type { DateRange } from "react-day-picker";
import type {
  ChartPeriod,
  ReportingWindow,
} from "@/components/dashboard/dashboard-chart-data";
import { Button } from "@/components/ui/button";
import { Calendar, CalendarDayButton } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
type CalendarOptions = {
  range: ReportingWindow;
  earliest: string;
  latest: string;
  onRangeChange: (range: ReportingWindow) => void;
};

function localDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function trailingRange(latest: string, period: ChartPeriod): DateRange {
  const to = localDate(latest);
  const from = localDate(latest);
  from.setDate(from.getDate() - (period === "30d" ? 29 : 6));
  return { from, to };
}

function rangePreset(range: DateRange | undefined, latest: string) {
  return (["30d", "7d"] as const).find((period) => {
    const preset = trailingRange(latest, period);
    return (
      range?.from &&
      range.to &&
      dateKey(range.from) === dateKey(preset.from!) &&
      dateKey(range.to) === latest
    );
  });
}

export function CalendarDateRange({
  range,
  earliest,
  latest,
  onRangeChange,
}: CalendarOptions) {
  const t = useTranslations("AnalyticsDateRange");
  const locale = useLocale();
  const dateFormat = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const shortDateFormat = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
  });
  const captionId = useId();
  const selected = { from: localDate(range.start), to: localDate(range.end) };
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange | undefined>(selected);
  const [month, setMonth] = useState(selected.to);
  const preset = rangePreset(selected, latest);
  const draftPreset = rangePreset(draft, latest);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setDraft(selected);
          setMonth(selected.to);
        }
        setOpen(next);
      }}
    >
      <div
        data-slot="reporting-date-range"
        className="flex w-45 min-w-0 flex-col gap-1.5"
      >
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            aria-label={t("chartDateRange")}
            aria-describedby={captionId}
            className="h-9 w-45 justify-start gap-0 overflow-hidden p-0"
          >
            <span className="flex h-full w-8 shrink-0 items-center justify-center border-r bg-muted/50 text-muted-foreground">
              <CalendarDays />
            </span>
            <span className="min-w-0 flex-1 truncate px-2.5 text-left tabular-nums">
              {preset
                ? t("lastDays", { days: preset === "30d" ? 30 : 7 })
                : shortDateFormat.formatRange(selected.from, selected.to)}
            </span>
            <span className="flex h-full w-8 shrink-0 items-center justify-center text-muted-foreground">
              <ChevronDown />
            </span>
          </Button>
        </PopoverTrigger>
        <p
          id={captionId}
          className="text-xs text-muted-foreground sm:text-right"
        >
          {dateFormat
            .formatRange(selected.from, selected.to)
            .replace(/\s/g, " ")}{" "}
          · UTC
        </p>
      </div>
      <PopoverContent
        align="end"
        sideOffset={8}
        collisionPadding={12}
        aria-label={t("reportingDateRange")}
        className="w-[min(256px,calc(100vw-24px))] overflow-hidden rounded-lg p-0 shadow-lg"
      >
        <div className="flex gap-1.5 border-b p-2.5">
          {(["7d", "30d"] as const).map((period) => (
            <Button
              key={period}
              variant={draftPreset === period ? "secondary" : "ghost"}
              size="sm"
              className="h-7 flex-1 px-2 text-xs has-[>svg]:px-2"
              aria-pressed={draftPreset === period}
              disabled={dateKey(trailingRange(latest, period).from!) < earliest}
              onClick={() => {
                const next = trailingRange(latest, period);
                setDraft(next);
                setMonth(next.to!);
              }}
            >
              {t("lastDays", { days: period === "30d" ? 30 : 7 })}
              {draftPreset === period && <Check />}
            </Button>
          ))}
        </div>
        <Calendar
          locale={locale === "fr" ? fr : enUS}
          formatters={{
            formatMonthDropdown: (date) =>
              new Intl.DateTimeFormat(locale, { month: "short" }).format(date),
          }}
          mode="range"
          selected={draft}
          onSelect={setDraft}
          month={month}
          onMonthChange={setMonth}
          startMonth={localDate(earliest)}
          endMonth={localDate(latest)}
          disabled={[
            { before: localDate(earliest) },
            { after: localDate(latest) },
          ]}
          className="w-full p-3 [--cell-size:--spacing(7.5)]"
          classNames={{
            root: "w-full",
            month: "flex w-full flex-col gap-3",
            week: "mt-1.5 flex w-full",
            month_caption: "flex h-7.5 items-center justify-start pl-1 pr-16",
            caption_label: "text-sm font-semibold",
            nav: "absolute inset-x-auto right-0 top-0 flex w-auto justify-end gap-1",
            today: "",
            range_start: "rounded-l-md bg-muted",
            range_middle: "bg-muted",
            range_end: "rounded-r-md bg-muted",
          }}
          components={{
            DayButton: (props) => (
              <CalendarDayButton
                {...props}
                className="text-xs data-[range-start=true]:bg-foreground data-[range-start=true]:text-background data-[range-end=true]:bg-foreground data-[range-end=true]:text-background data-[range-middle=true]:bg-muted data-[selected-single=true]:bg-foreground data-[selected-single=true]:text-background"
              />
            ),
          }}
        />
        <div className="flex flex-col gap-2.5 border-t p-3">
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="flex flex-col gap-1">
              <span className="text-muted-foreground">{t("start")}</span>
              <span className="rounded-md border px-2 py-2 text-xs tabular-nums">
                {draft?.from ? dateFormat.format(draft.from) : t("selectDate")}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-muted-foreground">{t("end")}</span>
              <span className="rounded-md border px-2 py-2 text-xs tabular-nums">
                {draft?.to ? dateFormat.format(draft.to) : t("selectDate")}
              </span>
            </div>
          </div>
          <Button
            className="h-8 w-full bg-foreground text-background hover:bg-foreground/90"
            disabled={!draft?.from || !draft.to}
            onClick={() => {
              if (!draft?.from || !draft.to) return;
              onRangeChange({
                start: dateKey(draft.from),
                end: dateKey(draft.to),
              });
              setOpen(false);
            }}
          >
            {t("applyRange")}
          </Button>
        </div>
        <div className="flex items-center justify-between border-t bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
          <span>UTC</span>
          <span>
            {t("throughDate", { date: dateFormat.format(localDate(latest)) })}
          </span>
        </div>
      </PopoverContent>
    </Popover>
  );
}
