import { describe, expect, test } from "bun:test";

import {
  getI18nShowcasePath,
  parseI18nShowcaseSegments,
} from "../../examples/i18n/config";
import { getValidatedI18nShowcaseConfig } from "../../examples/i18n/validation";

describe("internationalization showcase routing", () => {
  test("uses English-default URLs and explicit French URLs", () => {
    expect(parseI18nShowcaseSegments(undefined)).toEqual({
      locale: "en",
      page: "overview",
    });
    expect(parseI18nShowcaseSegments(["pricing"])).toEqual({
      locale: "en",
      page: "pricing",
    });
    expect(parseI18nShowcaseSegments(["fr"])).toEqual({
      locale: "fr",
      page: "overview",
    });
    expect(parseI18nShowcaseSegments(["fr", "documentation"])).toEqual({
      locale: "fr",
      page: "documentation",
    });

    expect(getI18nShowcasePath("en", "landing")).toBe("/i18n/landing");
    expect(getI18nShowcasePath("fr", "landing")).toBe("/i18n/fr/landing");
  });

  test("rejects ambiguous and unsupported route shapes", () => {
    for (const segments of [
      ["en"],
      ["overview"],
      ["fr", "overview"],
      ["de"],
      ["fr", "pricing", "extra"],
    ]) {
      expect(parseI18nShowcaseSegments(segments)).toBeNull();
    }
  });

  test("the included feature pack has a valid English/French configuration", () => {
    expect(getValidatedI18nShowcaseConfig()).toMatchObject({
      defaultLocale: "en",
      locales: ["en", "fr"],
    });
  });
});
