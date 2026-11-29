import { createFileRoute, Outlet } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { createTranslator } from 'use-intl/core';
import { DashboardI18nProvider } from '@/components/dashboard/dashboard-i18n-provider';
import { DemoDashboard } from '@/components/dashboard/demo-dashboard';
import { createNoIndexMetadata } from '@/lib/seo';

const getLocale = createServerFn({ method: 'GET' }).handler(async () => {
  const { getDashboardLocale } = await import('@/i18n/request');
  return getDashboardLocale();
});

export const Route = createFileRoute('/demo/dashboard')({
  loader: () => getLocale(),
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const t = createTranslator({ ...loaderData, namespace: 'DashboardServer' });
    return createNoIndexMetadata(t('demoTitle'), t('demoDescription'));
  },
  component: DemoDashboardRoute,
});

function DemoDashboardRoute() {
  const { locale, messages } = Route.useLoaderData();
  return (
    <DashboardI18nProvider locale={locale} messages={messages}>
      <DemoDashboard><Outlet /></DemoDashboard>
    </DashboardI18nProvider>
  );
}
