"use client";

import { Search } from "lucide-react";
import { useLocale, useTranslations } from 'use-intl';
import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  DemoDashboardPage,
  DemoDashboardPageHeader,
} from "@/components/dashboard/demo-dashboard-page";
import { demoSubscriptionRecords } from "@/components/dashboard/demo-operations-data";
import {
  SubscriptionRecordStatus,
  subscriptionStatusMessageKeys,
} from "@/components/dashboard/subscription-record-status";
import { SubscriptionRecordDetail } from "@/components/dashboard/subscription-record-detail";
import {
  selectSubscriptionRecords,
  summarizeSubscriptionRecords,
  type SubscriptionFilter,
  type SubscriptionRecord,
  type SubscriptionSort,
} from "@/components/dashboard/subscription-records-model";
import { SubscriptionRecordsTable } from "@/components/dashboard/subscription-records-table";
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

export function DemoRecords({
  showSampleBadge = false,
}: {
  showSampleBadge?: boolean;
}) {
  const t = useTranslations("DemoRecords");
  const locale = useLocale();
  const statusT = useTranslations("SubscriptionRecordStatus");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<SubscriptionFilter>("all");
  const [sort, setSort] = useState<SubscriptionSort>("billing");
  const [record, setRecord] = useState<SubscriptionRecord | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const returnFocus = useRef<HTMLElement | null>(null);
  const visible = selectSubscriptionRecords(demoSubscriptionRecords, {
    query,
    status,
    sort,
    searchLocale: locale,
    searchText: (record) => [
      statusT(subscriptionStatusMessageKeys[record.status]),
    ],
  });
  const filtered = !!query.trim() || status !== "all";
  const clearFilters = () => {
    setQuery("");
    setStatus("all");
  };
  return (
    <DemoDashboardPage
      header={
        <DemoDashboardPageHeader
          title={t("title")}
          description={null}
          titleAccessory={
            showSampleBadge ? (
              <Badge variant="outline">{t("sampleData")}</Badge>
            ) : null
          }
        />
      }
    >
      <SubscriptionRecordsTable
        records={visible}
        total={demoSubscriptionRecords.length}
        summary={summarizeSubscriptionRecords(visible)}
        sort={sort}
        onSortChange={setSort}
        filtered={filtered}
        onResetFilters={clearFilters}
        onViewRecord={(value) => {
          returnFocus.current =
            document.activeElement instanceof HTMLElement
              ? document.activeElement
              : null;
          setRecord(value);
          setDetailOpen(true);
        }}
        footer={<span>USD</span>}
        filters={
          <section
            aria-label={t("filters")}
            className="flex flex-wrap items-center gap-2"
          >
            <label className="relative min-w-0 basis-full sm:basis-auto sm:max-w-sm sm:flex-1">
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
              value={status}
              onValueChange={(value) => setStatus(value as SubscriptionFilter)}
            >
              <SelectTrigger aria-label={t("status")} className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {(
                    [
                      "all",
                      "Healthy",
                      "Trial ending",
                      "Past due",
                      "Canceling",
                    ] as const
                  ).map((value) => (
                    <SelectItem key={value} value={value}>
                      {value === "all" ? (
                        t("allStatuses")
                      ) : (
                        <SubscriptionRecordStatus status={value} textOnly />
                      )}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            {filtered ? (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                {t("clearFilters")}
              </Button>
            ) : null}
          </section>
        }
      />
      <SubscriptionRecordDetail
        record={record}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        returnFocus={returnFocus}
        sample
        onBillingHistory={() => toast.info(t("previewHistory"))}
        onManage={() => toast.info(t("previewManage"))}
      />
    </DemoDashboardPage>
  );
}
