"use client";

import { ArrowDown, ArrowUp, ArrowUpDown, Search, Users } from "lucide-react";
import { useLocale, useTranslations } from 'use-intl';
import type { ReactNode } from "react";
import { SubscriptionRecordStatus } from "@/components/dashboard/subscription-record-status";
import {
  subscriptionDate,
  subscriptionMoney,
  type SubscriptionRecord,
  type SubscriptionSort,
} from "@/components/dashboard/subscription-records-model";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export interface SubscriptionRecordsTableProps {
  records: readonly SubscriptionRecord[];
  total: number;
  summary: { revenue: number; healthy: number; attention: number };
  sort: SubscriptionSort;
  onSortChange: (sort: SubscriptionSort) => void;
  onViewRecord: (record: SubscriptionRecord) => void;
  filtered: boolean;
  onResetFilters: () => void;
  filters: ReactNode;
  footer?: ReactNode;
}

// The caller filters and totals the rows; this component only displays them.
export function SubscriptionRecordsTable({
  records,
  total,
  summary,
  sort,
  onSortChange,
  onViewRecord,
  filtered,
  onResetFilters,
  filters,
  footer,
}: SubscriptionRecordsTableProps) {
  const locale = useLocale();
  const t = useTranslations("SubscriptionRecordsTable");
  const money = subscriptionMoney(locale);
  const number = new Intl.NumberFormat(locale);
  const sortLabels = {
    customer: t("sortAccount"),
    billing: t("sortNextBilling"),
    revenue: t("sortMrr"),
  };
  const sortButton = (value: SubscriptionSort, label: string) => {
    const Icon =
      sort !== value ? ArrowUpDown : value === "revenue" ? ArrowDown : ArrowUp;
    return (
      <Button
        variant="ghost"
        size="sm"
        onClick={() => onSortChange(value)}
        aria-label={sortLabels[value]}
      >
        {label}
        <Icon data-icon="inline-end" aria-hidden="true" />
      </Button>
    );
  };
  return (
    <Card className="min-w-0">
      <CardHeader className="gap-4 px-4 sm:px-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-col gap-1.5">
            <CardTitle>{t("title")}</CardTitle>
          </div>
          <span
            role="status"
            className="text-xs tabular-nums text-muted-foreground"
          >
            {t("count", {
              count: number.format(records.length),
              total: number.format(total),
            })}
          </span>
        </div>
        <dl
          aria-label={t("summary")}
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:divide-x"
        >
          {[
            {
              label: filtered ? t("filteredRevenue") : t("revenue"),
              value: money.format(summary.revenue),
            },
            { label: t("healthy"), value: number.format(summary.healthy) },
            { label: t("attention"), value: number.format(summary.attention) },
          ].map(({ label, value }, index) => (
            <div
              key={label}
              className={cn(
                "flex flex-col gap-1",
                index > 0 ? "sm:pl-4" : "col-span-2 sm:col-span-1",
              )}
            >
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="text-2xl font-semibold tracking-tight tabular-nums">
                {value}
              </dd>
            </div>
          ))}
        </dl>
        {filters}
      </CardHeader>
      <CardContent className="px-0">
        {records.length ? (
          <Table aria-label={t("title")}>
            <TableHeader>
              <TableRow>
                <TableHead
                  className="pl-4 sm:pl-5"
                  aria-sort={sort === "customer" ? "ascending" : "none"}
                >
                  {sortButton("customer", t("account"))}
                </TableHead>
                <TableHead className="hidden md:table-cell">
                  {t("plan")}
                </TableHead>
                <TableHead className="hidden sm:table-cell">
                  {t("status")}
                </TableHead>
                <TableHead
                  className="hidden lg:table-cell"
                  aria-sort={sort === "billing" ? "ascending" : "none"}
                >
                  {sortButton("billing", t("nextBilling"))}
                </TableHead>
                <TableHead
                  className="pr-4 text-right sm:pr-5"
                  aria-sort={sort === "revenue" ? "descending" : "none"}
                >
                  {sortButton("revenue", t("mrr"))}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {records.map((record) => (
                <TableRow
                  key={record.id}
                  className="cursor-pointer"
                  onClick={(event) => {
                    event.currentTarget.querySelector("button")?.focus();
                    onViewRecord(record);
                  }}
                >
                  <TableCell className="py-3 pl-4 sm:pl-5">
                    <div className="flex items-center gap-3">
                      <Avatar className="hidden sm:flex">
                        <AvatarFallback>
                          {record.customer
                            .split(" ")
                            .map((word) => word[0])
                            .slice(0, 2)
                            .join("")}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <button
                          type="button"
                          className="max-w-40 truncate text-left font-medium underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-ring sm:max-w-64"
                          aria-label={t("viewRecord", { id: record.id })}
                          onClick={(event) => {
                            event.stopPropagation();
                            event.currentTarget.focus();
                            onViewRecord(record);
                          }}
                        >
                          {record.customer}
                        </button>
                        <span className="hidden max-w-40 truncate text-xs text-muted-foreground sm:block sm:max-w-64">
                          {record.email}
                        </span>
                        <span className="hidden text-xs text-muted-foreground sm:block md:hidden">
                          {record.plan}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5 sm:hidden">
                          <span className="text-xs text-muted-foreground">
                            {record.plan}
                          </span>
                          <SubscriptionRecordStatus status={record.status} />
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {record.plan}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <SubscriptionRecordStatus status={record.status} />
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground lg:table-cell">
                    {subscriptionDate(record.nextBilling, locale)}
                  </TableCell>
                  <TableCell className="pr-4 text-right font-medium tabular-nums sm:pr-5">
                    {money.format(record.monthlyRevenue)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <Empty className="py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                {filtered ? <Search /> : <Users />}
              </EmptyMedia>
              <EmptyTitle>
                {filtered ? t("emptyFiltered") : t("emptyAll")}
              </EmptyTitle>
              <EmptyDescription>
                {filtered
                  ? t("emptyFilteredDescription")
                  : t("emptyAllDescription")}
              </EmptyDescription>
            </EmptyHeader>
            {filtered ? (
              <EmptyContent>
                <Button variant="outline" size="sm" onClick={onResetFilters}>
                  {t("resetFilters")}
                </Button>
              </EmptyContent>
            ) : null}
          </Empty>
        )}
      </CardContent>
      <CardFooter className="flex-wrap justify-between gap-2 px-4 text-xs text-muted-foreground sm:px-5">
        <span>{filtered ? t("footerFiltered") : t("footerAll")}</span>
        {footer}
      </CardFooter>
    </Card>
  );
}
