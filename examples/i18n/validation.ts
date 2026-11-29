import rawConfig from "./config.json";
import { type I18nShowcaseConfig, showcaseLocales } from "./config";
import { showcaseMessagesByLocale } from "./messages";

const configKeys = ["defaultLocale", "enabled", "locales"];

function hasExactKeys(value: object, expectedKeys: readonly string[]) {
  const actualKeys = Object.keys(value).sort();
  return (
    actualKeys.length === expectedKeys.length &&
    actualKeys.every((key, index) => key === expectedKeys[index])
  );
}

function hasMatchingMessageShape(
  reference: unknown,
  candidate: unknown,
): boolean {
  if (typeof reference === "string") {
    return typeof candidate === "string" && candidate.trim().length > 0;
  }

  if (typeof reference === "number") {
    return typeof candidate === "number" && candidate === reference;
  }

  if (Array.isArray(reference)) {
    return (
      Array.isArray(candidate) &&
      candidate.length === reference.length &&
      reference.every((value, index) =>
        hasMatchingMessageShape(value, candidate[index]),
      )
    );
  }

  if (reference && typeof reference === "object") {
    if (
      !candidate ||
      typeof candidate !== "object" ||
      Array.isArray(candidate)
    ) {
      return false;
    }

    const referenceKeys = Object.keys(reference).sort();
    if (!hasExactKeys(candidate, referenceKeys)) return false;

    const referenceRecord = reference as Record<string, unknown>;
    const candidateRecord = candidate as Record<string, unknown>;
    return referenceKeys.every((key) =>
      hasMatchingMessageShape(referenceRecord[key], candidateRecord[key]),
    );
  }

  return false;
}

export function getValidatedI18nShowcaseConfig(): I18nShowcaseConfig | null {
  const candidate: unknown = rawConfig;
  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
    return null;
  }

  if (!hasExactKeys(candidate, configKeys)) return null;

  const config = candidate as Record<string, unknown>;
  if (typeof config.enabled !== "boolean") return null;
  if (config.defaultLocale !== "en") return null;
  if (
    !Array.isArray(config.locales) ||
    config.locales.length !== showcaseLocales.length ||
    config.locales.some((locale, index) => locale !== showcaseLocales[index])
  ) {
    return null;
  }

  const englishMessages = showcaseMessagesByLocale.en;
  if (!hasMatchingMessageShape(englishMessages, englishMessages)) return null;
  if (!hasMatchingMessageShape(englishMessages, showcaseMessagesByLocale.fr)) {
    return null;
  }

  return {
    enabled: config.enabled,
    defaultLocale: config.defaultLocale,
    locales: [...showcaseLocales],
  };
}
