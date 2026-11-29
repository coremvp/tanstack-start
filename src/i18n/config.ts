export const dashboardLocales = ["en", "fr"] as const;
export type DashboardLocale = (typeof dashboardLocales)[number];
export const dashboardLocaleNames: Record<DashboardLocale, string> = {
  en: "English",
  fr: "Français",
};
export const dashboardLocaleCookie = "coremvp_dashboard_locale";
export const defaultDashboardLocale: DashboardLocale = "en";

export function isDashboardLocale(value: unknown): value is DashboardLocale {
  return dashboardLocales.some((locale) => locale === value);
}

export function resolveDashboardLocale(value: unknown): DashboardLocale {
  return isDashboardLocale(value) ? value : defaultDashboardLocale;
}
