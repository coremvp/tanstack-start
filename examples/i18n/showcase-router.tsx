import type { ReactNode } from "react";

import { parseI18nShowcaseSegments, type ShowcaseLocation } from "./config";
import { ShowcaseShell } from "./components/showcase-shell";
import { getShowcaseTranslator } from "./messages";
import { DashboardPage } from "./pages/dashboard";
import { DocumentationPage } from "./pages/documentation";
import { LandingPage } from "./pages/landing";
import { OverviewPage } from "./pages/overview";
import { PricingPage } from "./pages/pricing";
export { getValidatedI18nShowcaseConfig } from "./validation";

export function resolveShowcaseRoute(
  segments: readonly string[] | undefined,
): ShowcaseLocation | null {
  return parseI18nShowcaseSegments(segments);
}

export function I18nShowcase({ locale, page }: ShowcaseLocation) {
  const t = getShowcaseTranslator(locale);

  const content = {
    overview: <OverviewPage locale={locale} t={t} />,
    landing: <LandingPage t={t} />,
    pricing: <PricingPage locale={locale} t={t} />,
    dashboard: <DashboardPage locale={locale} t={t} />,
    documentation: <DocumentationPage locale={locale} t={t} />,
  } satisfies Record<ShowcaseLocation["page"], ReactNode>;

  return (
    <ShowcaseShell locale={locale} page={page} t={t}>
      {content[page]}
    </ShowcaseShell>
  );
}

export default I18nShowcase;
