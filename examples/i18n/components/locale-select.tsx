"use client";

import { useRouter, useHydrated } from "@tanstack/react-router";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  getI18nShowcasePath,
  type ShowcaseLocale,
  type ShowcasePage,
} from "../config";

const localeOptions: Array<{
  flag: string;
  locale: ShowcaseLocale;
  name: string;
}> = [
  { locale: "en", name: "English", flag: "🇺🇸" },
  { locale: "fr", name: "Français", flag: "🇫🇷" },
];

type LocaleSelectProps = {
  label: string;
  locale: ShowcaseLocale;
  page: ShowcasePage;
};

function LocaleName({ flag, name }: { flag: string; name: string }) {
  return (
    <span className="flex items-center gap-2">
      <span aria-hidden="true">{flag}</span>
      <span>{name}</span>
    </span>
  );
}

export function LocaleSelect({ label, locale, page }: LocaleSelectProps) {
  const router = useRouter();
  const hydrated = useHydrated();
  const selectedLocale = localeOptions.find(
    (option) => option.locale === locale,
  )!;

  return (
    <Select
      value={locale}
      onValueChange={(value) =>
        router.navigate({
          href: getI18nShowcasePath(value as ShowcaseLocale, page),
        })
      }
    >
      <SelectTrigger
        disabled={!hydrated}
        aria-label={label}
        className="min-w-36 bg-background"
        data-testid="i18n-locale-select"
      >
        <SelectValue>
          <LocaleName flag={selectedLocale.flag} name={selectedLocale.name} />
        </SelectValue>
      </SelectTrigger>
      <SelectContent align="end">
        <SelectGroup>
          {localeOptions.map((option) => (
            <SelectItem key={option.locale} value={option.locale}>
              <LocaleName flag={option.flag} name={option.name} />
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
