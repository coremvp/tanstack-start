import '@tanstack/react-start/server-only';
import { getCookie, setResponseHeader } from '@tanstack/react-start/server';
import { dashboardLocaleCookie, resolveDashboardLocale } from './config';

export async function getDashboardLocale() {
  const locale = resolveDashboardLocale(getCookie(dashboardLocaleCookie));
  setResponseHeader('Cache-Control', 'private, no-store');
  return {
    locale,
    messages: (await import(`./messages/${locale}.json`)).default,
  };
}
