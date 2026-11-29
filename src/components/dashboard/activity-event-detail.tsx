"use client";

import { useLocale, useTranslations } from 'use-intl';
import type { RefObject } from "react";
import { demoActivityCopyKeys } from "@/components/dashboard/demo-operations-data";
import { subscriptionMoney } from "@/components/dashboard/subscription-records-model";
import { useActivityAmount } from "@/components/dashboard/activity-feed";
import type { ActivityEvent } from "@/components/dashboard/activity-feed-model";
import { DashboardStatusBadge } from "@/components/dashboard/dashboard-status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

export function ActivityEventDetail({
  event,
  open,
  onOpenChange,
  returnFocus,
  onViewAccount,
  onAdjustment,
  sample = false,
}: {
  event: ActivityEvent | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocus: RefObject<HTMLElement | null>;
  onViewAccount: (event: ActivityEvent) => void;
  onAdjustment: (event: ActivityEvent) => void;
  sample?: boolean;
}) {
  const locale = useLocale();
  const t = useTranslations("ActivityEventDetail");
  const activityT = useTranslations("ActivityFeed");
  const eventsT = useTranslations("DemoOperationsData");
  const amount = useActivityAmount();
  const money = subscriptionMoney(locale);
  const copy = event ? demoActivityCopyKeys[event.id] : undefined;
  const eventTitle = event
    ? copy
      ? eventsT(copy.title)
      : event.title
    : t("title");
  const description = event
    ? copy
      ? eventsT(copy.description, { amount: money.format(event.mrrChange) })
      : event.description
    : "";
  const kindKeys = {
    Upgrade: "upgrade",
    New: "new",
    Recovered: "paymentRecovered",
    Churn: "churn",
  } as const;
  return (
    <Sheet open={open && !!event} onOpenChange={onOpenChange}>
      <SheetContent
        closeLabel={t("close")}
        className="w-full overflow-y-auto sm:max-w-md"
        onCloseAutoFocus={(close) => {
          close.preventDefault();
          returnFocus.current?.focus();
        }}
      >
        <SheetHeader className="gap-3 pr-12">
          <SheetTitle>{eventTitle}</SheetTitle>
          <SheetDescription>
            {event?.customer} · {event?.id}
          </SheetDescription>
          {sample ? <Badge variant="outline">{t("sampleEvent")}</Badge> : null}
        </SheetHeader>
        <Separator />
        {event ? (
          <div className="flex flex-col gap-5 px-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-2xl font-semibold tracking-tight tabular-nums">
                {amount(event)}
              </p>
              <DashboardStatusBadge
                tone={event.kind === "Churn" ? "warning" : "positive"}
              >
                {activityT(kindKeys[event.kind])}
              </DashboardStatusBadge>
            </div>
            <p className="text-sm leading-6 text-muted-foreground">
              {description}
            </p>
            <dl className="flex flex-col divide-y text-sm">
              {[
                [t("account"), event.customer],
                [
                  t("occurred"),
                  new Intl.DateTimeFormat(locale, {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "UTC",
                  }).format(new Date(event.occurredAt)) + " UTC",
                ],
                [t("eventId"), event.id],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="grid grid-cols-[5rem_minmax(0,1fr)] gap-3 py-3"
                >
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="break-words font-medium">{value}</dd>
                </div>
              ))}
            </dl>
            {sample ? (
              <p className="text-xs leading-5 text-muted-foreground">
                {t("previewNotice")}
              </p>
            ) : null}
          </div>
        ) : null}
        <SheetFooter className="bg-muted">
          <Button
            variant="outline"
            onClick={() => {
              if (event) onViewAccount(event);
            }}
          >
            {t("viewAccount")}
          </Button>
          <Button
            onClick={() => {
              if (event) onAdjustment(event);
            }}
          >
            {t("addAdjustment")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
