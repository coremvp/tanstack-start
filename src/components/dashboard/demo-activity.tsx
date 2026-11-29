"use client";

import { Search } from "lucide-react";
import { useLocale, useTranslations } from 'use-intl';
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ActivityEventDetail } from "@/components/dashboard/activity-event-detail";
import { ActivityFeed } from "@/components/dashboard/activity-feed";
import {
  selectActivityEvents,
  type ActivityEvent,
  type ActivityFilter,
  type ActivitySort,
} from "@/components/dashboard/activity-feed-model";
import {
  defaultChartPeriod,
  reportingWindows,
  type ReportingWindow,
} from "@/components/dashboard/dashboard-chart-data";
import { CalendarDateRange } from "@/components/dashboard/demo-analytics-date-range";
import {
  DemoDashboardPage,
  DemoDashboardPageHeader,
} from "@/components/dashboard/demo-dashboard-page";
import {
  demoActivityEvents,
  demoActivityCopyKeys,
  demoOperationsThrough,
} from "@/components/dashboard/demo-operations-data";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export function DemoActivity({
  showSampleBadge = false,
}: {
  showSampleBadge?: boolean;
}) {
  const t = useTranslations("DemoActivity");
  const locale = useLocale();
  const eventT = useTranslations("DemoOperationsData");
  const activityT = useTranslations("ActivityFeed");
  const kindKeys = {
    Upgrade: "upgrade",
    New: "new",
    Recovered: "paymentRecovered",
    Churn: "churn",
  } as const;
  const [query, setQuery] = useState("");
  const period = defaultChartPeriod;
  const [range, setRange] = useState<ReportingWindow>();
  const available = reportingWindows(demoOperationsThrough, period).current;
  const [kind, setKind] = useState<ActivityFilter>("all");
  const [sort, setSort] = useState<ActivitySort>("newest");
  const [selected, setSelected] = useState<ActivityEvent | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const returnFocus = useRef<HTMLElement | null>(null);
  const result = selectActivityEvents(demoActivityEvents, {
    period,
    range,
    through: demoOperationsThrough,
    query,
    kind,
    sort,
    searchLocale: locale,
    searchText: (event) => {
      const copy = demoActivityCopyKeys[event.id];
      return [
        copy ? eventT(copy.title) : event.title,
        activityT(kindKeys[event.kind]),
      ];
    },
  });
  const filtered = !!query.trim() || kind !== "all";
  const clearFilters = () => {
    setQuery("");
    setKind("all");
  };
  const previewAdjustment = () => toast(t("previewAdjustment"));
  return (
    <DemoDashboardPage
      header={
        <DemoDashboardPageHeader
          actionsAlign="start"
          title={t("title")}
          description={null}
          titleAccessory={
            showSampleBadge ? (
              <Badge variant="outline">{t("sampleData")}</Badge>
            ) : null
          }
          actions={
            <>
              <Button onClick={previewAdjustment}>{t("addAdjustment")}</Button>
              <CalendarDateRange
                range={{ start: result.start, end: result.through }}
                earliest={available.start}
                latest={available.end}
                onRangeChange={setRange}
              />
            </>
          }
        />
      }
    >
      <ActivityFeed
        groups={result.groups}
        count={result.events.length}
        summary={result}
        filtered={filtered}
        onResetFilters={clearFilters}
        onViewEvent={(event) => {
          returnFocus.current =
            document.activeElement instanceof HTMLElement
              ? document.activeElement
              : null;
          setSelected(event);
          setDetailOpen(true);
        }}
        footer={<span>USD</span>}
        filters={
          <section
            aria-label={t("filters")}
            className="flex flex-wrap items-center gap-2"
          >
            <label className="relative min-w-0 basis-full sm:basis-auto sm:flex-1">
              <span className="sr-only">{t("search")}</span>
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                placeholder={t("search")}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="pl-9"
              />
            </label>
            <Select
              value={sort}
              onValueChange={(value) => setSort(value as ActivitySort)}
            >
              <SelectTrigger aria-label={t("sort")} className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="newest">{t("newest")}</SelectItem>
                  <SelectItem value="oldest">{t("oldest")}</SelectItem>
                  <SelectItem value="name">{t("name")}</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
            <ToggleGroup
              type="single"
              variant="segmented"
              size="sm"
              value={kind}
              onValueChange={(value) => {
                if (value) setKind(value as ActivityFilter);
              }}
              aria-label={t("type")}
            >
              <ToggleGroupItem value="all">{t("all")}</ToggleGroupItem>
              <ToggleGroupItem value="revenue">{t("revenue")}</ToggleGroupItem>
              <ToggleGroupItem value="recovered">
                {t("recovered")}
              </ToggleGroupItem>
            </ToggleGroup>
            {filtered ? (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                {t("clearFilters")}
              </Button>
            ) : null}
          </section>
        }
      />
      <ActivityEventDetail
        event={selected}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        returnFocus={returnFocus}
        sample
        onViewAccount={() => toast(t("previewAccount"))}
        onAdjustment={previewAdjustment}
      />
    </DemoDashboardPage>
  );
}
