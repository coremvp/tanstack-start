"use client";

import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronRight,
  CircleDollarSign,
  RefreshCcw,
  Search,
} from "lucide-react";
import { useLocale, useTranslations } from 'use-intl';
import type { ReactNode } from "react";
import { demoActivityCopyKeys } from "@/components/dashboard/demo-operations-data";
import type {
  ActivityEvent,
  ActivityGroup,
} from "@/components/dashboard/activity-feed-model";
import { DashboardStatusBadge } from "@/components/dashboard/dashboard-status-badge";
import { subscriptionMoney } from "@/components/dashboard/subscription-records-model";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export function useActivityAmount() {
  const locale = useLocale();
  const t = useTranslations("ActivityFeed");
  const money = subscriptionMoney(locale);
  return (event: ActivityEvent) => {
    if (event.kind === "Recovered")
      return t("amountRecovered", {
        amount: money.format(event.recoveredRevenue ?? 0),
      });
    return t("amountMrr", {
      amount: `${event.mrrChange > 0 ? "+" : ""}${money.format(event.mrrChange)}`,
    });
  };
}

export interface ActivityFeedProps {
  groups: readonly ActivityGroup[];
  count: number;
  summary: { added: number; removed: number; net: number; recovered: number };
  filters: ReactNode;
  footer?: ReactNode;
  onViewEvent: (event: ActivityEvent) => void;
  filtered: boolean;
  onResetFilters: () => void;
}

export function ActivityFeed({
  groups,
  count,
  summary,
  filters,
  footer,
  onViewEvent,
  filtered,
  onResetFilters,
}: ActivityFeedProps) {
  const locale = useLocale();
  const t = useTranslations("ActivityFeed");
  const eventsT = useTranslations("DemoOperationsData");
  const amount = useActivityAmount();
  const money = subscriptionMoney(locale);
  const number = new Intl.NumberFormat(locale);
  const time = new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
  const date = new Intl.DateTimeFormat(locale, {
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
  const kindKeys = {
    Upgrade: "upgrade",
    New: "new",
    Recovered: "paymentRecovered",
    Churn: "churn",
  } as const;
  return (
    <Card className="min-w-0 gap-0 overflow-hidden py-0 [--dashboard-card-content-padding:0rem]">
      <CardHeader className="gap-3 border-b px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-col gap-1.5">
            <CardTitle>{t("title")}</CardTitle>
          </div>
          <span
            role="status"
            className="text-xs tabular-nums text-muted-foreground"
          >
            {t("eventCount", { count })}
          </span>
        </div>
        <dl
          aria-label={t("movement")}
          className="grid grid-cols-2 overflow-hidden rounded-md border sm:grid-cols-4"
        >
          {[
            { key: "added", value: summary.added },
            { key: "removed", value: summary.removed },
            { key: "net", value: summary.net },
            { key: "recovered", value: summary.recovered },
          ].map(({ key, value }, index) => (
            <div
              key={key}
              className={cn(
                "flex flex-col gap-1 px-3 py-2.5",
                index % 2 === 0 && "border-r",
                index >= 2 && "border-t sm:border-t-0",
                index === 1 && "sm:border-r",
              )}
            >
              <dt className="text-xs text-muted-foreground">{t(key)}</dt>
              <dd className="text-xl font-semibold tracking-tight tabular-nums">
                {value > 0 && key !== "recovered" ? "+" : ""}
                {money.format(value)}
              </dd>
            </div>
          ))}
        </dl>
        {filters}
      </CardHeader>
      <CardContent className="divide-y px-0">
        {groups.length ? (
          groups.map((group) => {
            const groupLabel =
              group.date === "all"
                ? t("accountsAlphabetical")
                : date.format(new Date(`${group.date}T00:00:00Z`));
            return (
              <section key={group.date} aria-label={groupLabel}>
                <div className="flex items-center gap-2 border-b px-4 py-1.5 sm:px-5">
                  <h2 className="text-xs font-medium text-muted-foreground">
                    {groupLabel}
                  </h2>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    · {number.format(group.events.length)}
                  </span>
                </div>
                <div className="divide-y">
                  {group.events.map((event) => {
                    const copy = demoActivityCopyKeys[event.id];
                    const eventTitle = copy ? eventsT(copy.title) : event.title;
                    const Icon =
                      event.kind === "Recovered"
                        ? RefreshCcw
                        : event.kind === "Churn"
                          ? ArrowDownRight
                          : event.kind === "Upgrade"
                            ? ArrowUpRight
                            : CircleDollarSign;
                    return (
                      <button
                        key={event.id}
                        type="button"
                        aria-label={t("viewEvent", {
                          customer: event.customer,
                          title: eventTitle,
                        })}
                        onClick={() => onViewEvent(event)}
                        className="group flex w-full items-center gap-2.5 px-4 py-2.5 text-left transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-5"
                      >
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-md border bg-background">
                          <Icon
                            className="size-4 text-muted-foreground"
                            aria-hidden="true"
                          />
                        </span>
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="text-sm font-medium leading-5">
                            {t.rich("eventLine", {
                              customer: event.customer,
                              title: eventTitle.toLocaleLowerCase(locale),
                              action: (chunks) => (
                                <span className="font-normal text-muted-foreground">
                                  {chunks}
                                </span>
                              ),
                            })}
                          </span>
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                            <time dateTime={event.occurredAt}>
                              {group.date === "all"
                                ? `${date.format(new Date(event.occurredAt))} · `
                                : ""}
                              {time.format(new Date(event.occurredAt))} UTC
                            </time>
                            <span className="sm:hidden">{amount(event)}</span>
                          </span>
                        </div>
                        <div className="hidden shrink-0 items-center gap-3 sm:flex">
                          <span className="text-sm font-medium tabular-nums">
                            {amount(event)}
                          </span>
                          <DashboardStatusBadge
                            tone={
                              event.kind === "Churn" ? "warning" : "positive"
                            }
                          >
                            {t(kindKeys[event.kind])}
                          </DashboardStatusBadge>
                        </div>
                        <ChevronRight
                          className="size-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })
        ) : (
          <Empty className="py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Search />
              </EmptyMedia>
              <EmptyTitle>
                {filtered ? t("emptyFiltered") : t("emptyPeriod")}
              </EmptyTitle>
              <EmptyDescription>
                {filtered
                  ? t("emptyFilteredDescription")
                  : t("emptyPeriodDescription")}
              </EmptyDescription>
            </EmptyHeader>
            {filtered ? (
              <EmptyContent>
                <Button variant="outline" onClick={onResetFilters}>
                  {t("clearFilters")}
                </Button>
              </EmptyContent>
            ) : null}
          </Empty>
        )}
      </CardContent>
      <CardFooter className="flex-wrap justify-between gap-2 px-4 text-xs text-muted-foreground sm:px-5">
        <span>{t("selectEvent")}</span>
        {footer}
      </CardFooter>
    </Card>
  );
}
