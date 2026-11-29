import { createTranslator } from 'use-intl/core';

import type { ShowcaseLocale } from "./config";
import en from "./messages/en.json";
import fr from "./messages/fr.json";

export type ShowcaseMessages = typeof en;

export const showcaseMessagesByLocale: Record<
  ShowcaseLocale,
  ShowcaseMessages
> = {
  en,
  fr,
};

export function getShowcaseTranslator(locale: ShowcaseLocale) {
  return createTranslator({
    locale,
    messages: showcaseMessagesByLocale[locale],
  });
}

export type ShowcaseTranslator = ReturnType<typeof getShowcaseTranslator>;
