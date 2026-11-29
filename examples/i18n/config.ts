export const showcaseLocales = ["en", "fr"] as const;
export const showcasePages = [
  "overview",
  "landing",
  "pricing",
  "dashboard",
  "documentation",
] as const;

export type ShowcaseLocale = (typeof showcaseLocales)[number];
export type ShowcasePage = (typeof showcasePages)[number];

export type ShowcaseLocation = {
  locale: ShowcaseLocale;
  page: ShowcasePage;
};

export type I18nShowcaseConfig = {
  enabled: boolean;
  defaultLocale: ShowcaseLocale;
  locales: ShowcaseLocale[];
};

export function isShowcaseLocale(value: string): value is ShowcaseLocale {
  return showcaseLocales.some((locale) => locale === value);
}

export function isShowcasePage(value: string): value is ShowcasePage {
  return showcasePages.some((page) => page === value);
}

export function getI18nShowcasePath(
  locale: ShowcaseLocale,
  page: ShowcasePage,
) {
  const localeSegment = locale === "en" ? "" : `/${locale}`;
  const pageSegment = page === "overview" ? "" : `/${page}`;

  return `/i18n${localeSegment}${pageSegment}`;
}

export function parseI18nShowcaseSegments(
  segments: readonly string[] | undefined,
): ShowcaseLocation | null {
  if (!segments || segments.length === 0) {
    return { locale: "en", page: "overview" };
  }

  const [first, second, ...rest] = segments;
  if (rest.length > 0) return null;

  if (isShowcaseLocale(first)) {
    if (first === "en") return null;
    if (!second) return { locale: first, page: "overview" };
    if (!isShowcasePage(second) || second === "overview") return null;
    return { locale: first, page: second };
  }

  if (!second && isShowcasePage(first) && first !== "overview") {
    return { locale: "en", page: first };
  }

  return null;
}
