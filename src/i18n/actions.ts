import { createServerFn } from '@tanstack/react-start';
import { setCookie } from '@tanstack/react-start/server';
import { dashboardLocaleCookie, isDashboardLocale } from "./config";

export const setDashboardLocale = createServerFn({ method: 'POST' })
  .validator((locale: unknown) => locale)
  .handler(({ data: locale }) => {
  if (!isDashboardLocale(locale)) return { ok: false } as const;

  setCookie(dashboardLocaleCookie, locale, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return { ok: true } as const;
});
