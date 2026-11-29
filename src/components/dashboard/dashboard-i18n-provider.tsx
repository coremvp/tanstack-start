"use client";

import type { AbstractIntlMessages } from 'use-intl';
import { IntlProvider, useTranslations } from 'use-intl';
import type { ReactNode } from "react";
import type { DashboardLocale } from "@/i18n/config";
import { UiLocaleContext } from "@/components/ui/locale";

function DashboardUiLocale({
  children,
  locale,
}: {
  children: ReactNode;
  locale: DashboardLocale;
}) {
  const t = useTranslations("DashboardAccessibility");
  return (
    <UiLocaleContext.Provider
      value={{ locale, close: t("close"), notifications: t("notifications") }}
    >
      {children}
    </UiLocaleContext.Provider>
  );
}

export function DashboardI18nProvider({
  children,
  locale,
  messages,
}: {
  children: ReactNode;
  locale: DashboardLocale;
  messages: AbstractIntlMessages;
}) {
  return (
    <IntlProvider locale={locale} messages={messages} timeZone="UTC">
      <DashboardUiLocale locale={locale}>{children}</DashboardUiLocale>
    </IntlProvider>
  );
}
