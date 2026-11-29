import { createRootRouteWithContext, HeadContent, Outlet, Scripts } from '@tanstack/react-router';
import type { QueryClient } from '@tanstack/react-query';

import { Provider } from '@/components/provider';
import NotFound from '@/components/not-found';
import { siteConfig } from '@/config/site.config';
import { getAccountsAvailable } from '@/lib/supabase/accounts';
import '@/styles/globals.css';
import '@/styles/nav-spacing.css';
import '@/styles/fonts.css';

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({ meta: [
    { charSet: 'utf-8' },
    { name: 'viewport', content: 'width=device-width, initial-scale=1' },
    { title: siteConfig.name },
    { name: 'description', content: siteConfig.description },
  ], links: [{ rel: 'icon', href: '/favicon.ico', sizes: 'any' }] }),
  loader: () => getAccountsAvailable(),
  staleTime: Infinity,
  component: () => <Provider><Outlet /></Provider>,
  shellComponent: ({ children }) => (
    <html lang="en" suppressHydrationWarning>
      <head><HeadContent /></head>
      <body className="antialiased">{children}<Scripts /></body>
    </html>
  ),
  notFoundComponent: NotFound,
});
