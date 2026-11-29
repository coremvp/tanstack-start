"use client";

import { Languages, LoaderCircle } from "lucide-react";
import { useLocale, useTranslations } from 'use-intl';
import { useState, useTransition } from "react";
import { useRouter } from '@tanstack/react-router';
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { setDashboardLocale } from "@/i18n/actions";
import {
  dashboardLocaleNames,
  dashboardLocales,
  isDashboardLocale,
} from "@/i18n/config";

export function LanguageSelector() {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("DashboardLanguage");
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  function select(value: string) {
    if (!isDashboardLocale(value) || value === locale || pending) return;
    setFailed(false);
    startTransition(async () => {
      try {
        const result = await setDashboardLocale({ data: value });
        if (!result.ok) setFailed(true);
        else await router.invalidate({ sync: true });
      } catch {
        setFailed(true);
      }
    });
  }

  return (
    <div className="relative flex items-center">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            aria-label={t("label")}
            disabled={pending}
            size="sm"
            variant="ghost"
            className="gap-1.5 px-2"
          >
            {pending ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden />
            ) : (
              <Languages className="size-4" aria-hidden />
            )}
            <span>{locale.toUpperCase()}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuRadioGroup value={locale} onValueChange={select}>
            {dashboardLocales.map((option) => (
              <DropdownMenuRadioItem key={option} value={option} lang={option}>
                {dashboardLocaleNames[option]}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {failed ? (
        <span
          role="alert"
          className="absolute right-0 top-full z-50 w-64 border bg-background p-2 text-xs text-destructive"
        >
          {t("failed")}
        </span>
      ) : null}
    </div>
  );
}
