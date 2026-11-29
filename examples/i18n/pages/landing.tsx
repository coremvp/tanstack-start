import { ArrowRight, CheckCircle2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import type { ShowcaseMessages, ShowcaseTranslator } from "../messages";

type LandingPageProps = {
  t: ShowcaseTranslator;
};

export function LandingPage({ t }: LandingPageProps) {
  const features = t.raw(
    "landing.features",
  ) as ShowcaseMessages["landing"]["features"];

  return (
    <div className="flex flex-col gap-14 sm:gap-20">
      <section className="grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="flex flex-col gap-6">
          <p className="text-sm font-semibold text-primary">
            {t("landing.eyebrow")}
          </p>
          <h1
            className="max-w-3xl text-4xl font-bold tracking-tight sm:text-6xl"
            data-testid="i18n-page-heading"
            data-showcase-page="landing"
          >
            {t("landing.title")}
          </h1>
          <p className="max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
            {t("landing.description")}
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button size="lg">
              {t("landing.primaryAction")}
              <ArrowRight aria-hidden="true" data-icon="inline-end" />
            </Button>
            <Button size="lg" variant="outline">
              {t("landing.secondaryAction")}
            </Button>
          </div>
          <p className="text-sm font-medium text-muted-foreground">
            {t("landing.trust")}
          </p>
        </div>

        <div
          aria-hidden="true"
          className="relative mx-auto aspect-square w-full max-w-md overflow-hidden rounded-3xl border bg-background shadow-sm"
        >
          <div className="absolute inset-6 grid grid-cols-6 gap-3 opacity-50">
            {Array.from({ length: 30 }, (_, index) => (
              <span key={index} className="rounded-sm bg-muted" />
            ))}
          </div>
          <div className="absolute inset-x-10 top-1/2 -translate-y-1/2 rounded-2xl border bg-background p-6 shadow-lg">
            <div className="mb-6 h-2 w-20 rounded-full bg-primary" />
            <div className="flex flex-col gap-3">
              <div className="h-3 w-3/4 rounded-full bg-foreground/80" />
              <div className="h-3 w-full rounded-full bg-muted" />
              <div className="h-3 w-5/6 rounded-full bg-muted" />
            </div>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="landing-features"
        className="flex flex-col gap-6"
      >
        <h2 id="landing-features" className="max-w-2xl text-2xl font-semibold">
          {t("landing.featuresTitle")}
        </h2>
        <div className="grid overflow-hidden rounded-xl border bg-background md:grid-cols-3">
          {features.map((feature) => (
            <Card key={feature.title}>
              <CardHeader>
                <CheckCircle2 aria-hidden="true" className="text-primary" />
                <CardTitle>{feature.title}</CardTitle>
                <CardDescription>{feature.description}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
