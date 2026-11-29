import { createFileRoute, Outlet } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { createTranslator } from 'use-intl/core';
import { DashboardI18nProvider } from '@/components/dashboard/dashboard-i18n-provider';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { createNoIndexMetadata } from '@/lib/seo';

const getDashboard = createServerFn({ method: 'GET' }).handler(async () => {
  const { getDashboardBootstrap } = await import('@/lib/dashboard.server');
  return getDashboardBootstrap();
});

export const Route = createFileRoute('/dashboard')({
  beforeLoad: async () => ({ dashboard: await getDashboard() }),
  loader: ({ context }) => context.dashboard,
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const t = createTranslator({ ...loaderData, namespace: 'DashboardServer' });
    return createNoIndexMetadata(t('title'), t('description'));
  },
  component: DashboardRoute,
});

function DashboardRoute() {
  const { locale, messages, organizationsState, user } = Route.useLoaderData();
  return (
    <DashboardI18nProvider locale={locale} messages={messages}>
      <DashboardShell organizationsState={organizationsState} user={user}>
        <Outlet />
      </DashboardShell>
    </DashboardI18nProvider>
  );
}
