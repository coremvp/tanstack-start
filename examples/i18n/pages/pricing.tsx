import { Check } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import type { ShowcaseLocale } from "../config";
import type { ShowcaseMessages, ShowcaseTranslator } from "../messages";

type PricingPageProps = {
  locale: ShowcaseLocale;
  t: ShowcaseTranslator;
};

const localeIds: Record<ShowcaseLocale, string> = {
  en: "en-US",
  fr: "fr-FR",
};

export function PricingPage({ locale, t }: PricingPageProps) {
  const currencyFormatter = new Intl.NumberFormat(localeIds[locale], {
    style: "currency",
    currency: "USD",
  });
  const annualRevenue = 94800;
  const plans = t.raw("pricing.plans") as ShowcaseMessages["pricing"]["plans"];

  return (
    <div className="flex flex-col gap-10">
      <section className="mx-auto flex max-w-3xl flex-col gap-4 text-center">
        <p className="text-sm font-semibold text-primary">
          {t("pricing.eyebrow")}
        </p>
        <h1
          className="text-3xl font-bold tracking-tight sm:text-5xl"
          data-testid="i18n-page-heading"
          data-showcase-page="pricing"
        >
          {t("pricing.title")}
        </h1>
        <p className="text-base leading-7 text-muted-foreground sm:text-lg">
          {t("pricing.description")}
        </p>
      </section>

      <section
        className="grid gap-4 lg:grid-cols-3"
        aria-label={t("pricing.title")}
      >
        {plans.map((plan, index) => (
          <Card key={plan.name}>
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="text-xl">{plan.name}</CardTitle>
                {index === 1 ? <Badge>{t("pricing.popular")}</Badge> : null}
              </div>
              <CardDescription className="min-h-10 leading-5">
                {plan.description}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-6">
              <div className="flex items-end gap-2">
                <span className="text-4xl font-bold tabular-nums">
                  {currencyFormatter.format(plan.price)}
                </span>
                <span className="pb-1 text-sm text-muted-foreground">
                  {t("pricing.billingPeriod")}
                </span>
              </div>
              <ul className="flex flex-col gap-3 text-sm">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex gap-2">
                    <Check aria-hidden="true" className="mt-0.5 text-primary" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
            <CardFooter>
              <Button
                className="w-full"
                variant={index === 1 ? "default" : "outline"}
              >
                {t("pricing.selectPlan", { plan: plan.name })}
              </Button>
            </CardFooter>
          </Card>
        ))}
      </section>

      <section className="flex flex-col gap-2 rounded-xl border bg-background px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-medium">{t("pricing.formatLabel")}</p>
        <p
          className="text-lg font-semibold tabular-nums"
          data-testid="i18n-formatted-currency"
          data-raw-value={annualRevenue}
          data-currency="USD"
        >
          {currencyFormatter.format(annualRevenue)}
        </p>
      </section>
    </div>
  );
}
