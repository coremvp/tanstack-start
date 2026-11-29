import { Link } from '@tanstack/react-router';
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";

import {
  getI18nShowcasePath,
  showcasePages,
  type ShowcaseLocale,
  type ShowcasePage,
} from "../config";
import type { ShowcaseTranslator } from "../messages";
import { LocaleSelect } from "./locale-select";

type ShowcaseShellProps = {
  children: ReactNode;
  locale: ShowcaseLocale;
  page: ShowcasePage;
  t: ShowcaseTranslator;
};

const localeNames: Record<ShowcaseLocale, string> = {
  en: "English",
  fr: "Français",
};

export function ShowcaseShell({
  children,
  locale,
  page,
  t,
}: ShowcaseShellProps) {
  const navigation: Record<ShowcasePage, string> = {
    overview: t("shell.navigation.overview"),
    landing: t("shell.navigation.landing"),
    pricing: t("shell.navigation.pricing"),
    dashboard: t("shell.navigation.dashboard"),
    documentation: t("shell.navigation.documentation"),
  };

  return (
    <div lang={locale} className="min-h-screen bg-muted/25">
      <header className="border-b bg-background">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex max-w-3xl flex-col gap-2">
              <p className="text-sm font-semibold text-primary">
                {t("shell.eyebrow")}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-xl font-semibold tracking-tight">
                  {t("shell.title")}
                </p>
                <Badge variant="outline" data-testid="i18n-active-locale">
                  {localeNames[locale]}
                </Badge>
              </div>
              <p className="text-sm leading-6 text-muted-foreground">
                {t("shell.description")}
              </p>
            </div>
            <LocaleSelect
              label={t("shell.languageLabel")}
              locale={locale}
              page={page}
            />
          </div>

          <p className="rounded-lg border border-dashed bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
            {t("shell.boundary")}
          </p>

          <nav
            aria-label={t("shell.navigationLabel")}
            className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1"
          >
            {showcasePages.map((item) => (
              <Link
                key={item}
                to={getI18nShowcasePath(locale, item)}
                aria-current={page === item ? "page" : undefined}
                className="rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-accent hover:text-foreground aria-[current=page]:bg-foreground aria-[current=page]:text-background"
              >
                {navigation[item]}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        {children}
      </main>
    </div>
  );
}
