"use client";

import { CreditCard } from "lucide-react";
import { useLocale, useTranslations } from 'use-intl';
import type { RefObject } from "react";
import { SubscriptionRecordStatus } from "@/components/dashboard/subscription-record-status";
import {
  subscriptionDate,
  subscriptionMoney,
  type SubscriptionRecord,
} from "@/components/dashboard/subscription-records-model";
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

export function SubscriptionRecordDetail({
  record,
  open,
  onOpenChange,
  returnFocus,
  onBillingHistory,
  onManage,
  sample = false,
}: {
  record: SubscriptionRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocus: RefObject<HTMLElement | null>;
  onBillingHistory: (record: SubscriptionRecord) => void;
  onManage: (record: SubscriptionRecord) => void;
  sample?: boolean;
}) {
  const locale = useLocale();
  const t = useTranslations("SubscriptionRecordDetail");
  const money = subscriptionMoney(locale);
  return (
    <Sheet open={open && !!record} onOpenChange={onOpenChange}>
      <SheetContent
        closeLabel={t("close")}
        className="w-full overflow-y-auto sm:max-w-md"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocus.current?.focus();
        }}
      >
        <SheetHeader className="gap-3 pr-12">
          <CreditCard
            className="size-6 text-muted-foreground"
            aria-hidden="true"
          />
          <div className="flex flex-col gap-1">
            <SheetTitle>{record?.customer ?? t("title")}</SheetTitle>
            <SheetDescription>
              {t("recordDescription", { id: record?.id ?? "" })}
            </SheetDescription>
          </div>
        </SheetHeader>
        <Separator />
        {record ? (
          <div className="flex flex-col gap-5 px-4">
            <div className="flex items-end justify-between gap-3">
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">
                  {t("revenue")}
                </span>
                <p className="text-3xl font-semibold tracking-tight tabular-nums">
                  {money.format(record.monthlyRevenue)}
                </p>
              </div>
              <SubscriptionRecordStatus status={record.status} />
            </div>
            <dl className="flex flex-col divide-y text-sm">
              {[
                [t("customer"), record.customer],
                [t("email"), record.email],
                [t("plan"), record.plan],
                [
                  t("nextBilling"),
                  subscriptionDate(record.nextBilling, locale),
                ],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3 py-3"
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
              if (record) onBillingHistory(record);
            }}
          >
            {t("billingHistory")}
          </Button>
          <Button
            onClick={() => {
              if (record) onManage(record);
            }}
          >
            {t("manage")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
