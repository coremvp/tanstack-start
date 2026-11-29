import { Link } from '@tanstack/react-router';
import { ArrowRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import {
  getI18nShowcasePath,
  type ShowcaseLocale,
  type ShowcasePage,
} from "../config";
import type { ShowcaseTranslator } from "../messages";

type OverviewPageProps = {
  locale: ShowcaseLocale;
  t: ShowcaseTranslator;
};

const examplePages = [
  "landing",
  "pricing",
  "dashboard",
  "documentation",
] as const satisfies readonly ShowcasePage[];

export function OverviewPage({ locale, t }: OverviewPageProps) {
  const cards: Record<
    Exclude<ShowcasePage, "overview">,
    { title: string; description: string }
  > = {
    landing: {
      title: t("overview.cards.landing.title"),
      description: t("overview.cards.landing.description"),
    },
    pricing: {
      title: t("overview.cards.pricing.title"),
      description: t("overview.cards.pricing.description"),
    },
    dashboard: {
      title: t("overview.cards.dashboard.title"),
      description: t("overview.cards.dashboard.description"),
    },
    documentation: {
      title: t("overview.cards.documentation.title"),
      description: t("overview.cards.documentation.description"),
    },
  };

  return (
    <div className="flex flex-col gap-10">
      <section className="flex max-w-3xl flex-col gap-4">
        <p className="text-sm font-semibold text-primary">
          {t("overview.eyebrow")}
        </p>
        <h1
          className="text-3xl font-bold tracking-tight sm:text-5xl"
          data-testid="i18n-page-heading"
          data-showcase-page="overview"
        >
          {t("overview.title")}
        </h1>
        <p className="text-base leading-7 text-muted-foreground sm:text-lg">
          {t("overview.description")}
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-2 text-sm">
          <span className="font-medium">{t("overview.activeLocaleLabel")}</span>
          <Badge variant="secondary">{t("overview.activeLocaleValue")}</Badge>
        </div>
      </section>

      <section
        aria-labelledby="example-list-heading"
        className="flex flex-col gap-5"
      >
        <div className="flex max-w-3xl flex-col gap-2">
          <h2 id="example-list-heading" className="text-2xl font-semibold">
            {t("overview.examplesTitle")}
          </h2>
          <p className="text-sm leading-6 text-muted-foreground">
            {t("overview.examplesDescription")}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {examplePages.map((item) => {
            const card = cards[item];

            return (
              <Card key={item}>
                <CardHeader>
                  <CardTitle>{card.title}</CardTitle>
                  <CardDescription>{card.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <Link
                    to={getI18nShowcasePath(locale, item)}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    {card.title}
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
