import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import type { ShowcaseLocale } from "../config";
import type { ShowcaseMessages, ShowcaseTranslator } from "../messages";

type DashboardPageProps = {
  locale: ShowcaseLocale;
  t: ShowcaseTranslator;
};

const localeIds: Record<ShowcaseLocale, string> = {
  en: "en-US",
  fr: "fr-FR",
};

const reportDate = new Date("2026-06-18T12:00:00.000Z");

export function DashboardPage({ locale, t }: DashboardPageProps) {
  const localeId = localeIds[locale];
  const currencyFormatter = new Intl.NumberFormat(localeId, {
    style: "currency",
    currency: "USD",
  });
  const numberFormatter = new Intl.NumberFormat(localeId);
  const percentageFormatter = new Intl.NumberFormat(localeId, {
    style: "percent",
    minimumFractionDigits: 1,
  });
  const dateFormatter = new Intl.DateTimeFormat(localeId, {
    dateStyle: "long",
    timeZone: "UTC",
  });
  const metricValues = [
    currencyFormatter.format(94800),
    numberFormatter.format(12840),
    percentageFormatter.format(0.124),
  ];
  const metricLabels = [
    t("dashboard.metrics.revenue"),
    t("dashboard.metrics.customers"),
    t("dashboard.metrics.conversion"),
  ];
  const events = t.raw(
    "dashboard.events",
  ) as ShowcaseMessages["dashboard"]["events"];

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex max-w-3xl flex-col gap-3">
          <p className="text-sm font-semibold text-primary">
            {t("dashboard.eyebrow")}
          </p>
          <h1
            className="text-3xl font-bold tracking-tight sm:text-5xl"
            data-testid="i18n-page-heading"
            data-showcase-page="dashboard"
          >
            {t("dashboard.title")}
          </h1>
          <p className="text-base leading-7 text-muted-foreground">
            {t("dashboard.description")}
          </p>
        </div>
        <div className="rounded-lg border bg-background px-4 py-3 text-sm">
          <p className="text-muted-foreground">{t("dashboard.periodLabel")}</p>
          <p className="font-semibold">{t("dashboard.periodValue")}</p>
        </div>
      </section>

      <section
        className="grid gap-4 sm:grid-cols-3"
        aria-label={t("dashboard.periodValue")}
      >
        {metricLabels.map((label, index) => (
          <Card key={label}>
            <CardHeader>
              <CardDescription>{label}</CardDescription>
            </CardHeader>
            <CardContent>
              <p
                className="text-2xl font-bold tabular-nums"
                data-testid={index === 1 ? "i18n-formatted-number" : undefined}
                data-raw-value={index === 1 ? 12840 : undefined}
              >
                {metricValues[index]}
              </p>
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="overflow-hidden rounded-xl border bg-background">
        <div className="px-5 py-5">
          <h2 className="text-lg font-semibold">
            {t("dashboard.activityTitle")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("dashboard.activityDescription")}
          </p>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("dashboard.table.event")}</TableHead>
              <TableHead>{t("dashboard.table.status")}</TableHead>
              <TableHead>{t("dashboard.table.date")}</TableHead>
              <TableHead className="text-right">
                {t("dashboard.table.value")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {events.map((event, index) => (
              <TableRow key={event.event}>
                <TableCell className="font-medium">{event.event}</TableCell>
                <TableCell>
                  <Badge variant={index === 1 ? "secondary" : "outline"}>
                    {event.status}
                  </Badge>
                </TableCell>
                <TableCell
                  data-testid={index === 0 ? "i18n-formatted-date" : undefined}
                  data-raw-value={
                    index === 0 ? reportDate.toISOString() : undefined
                  }
                >
                  {dateFormatter.format(reportDate)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {index === 0
                    ? currencyFormatter.format(event.value)
                    : numberFormatter.format(event.value)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </div>
  );
}
