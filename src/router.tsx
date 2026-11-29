import { QueryClient } from '@tanstack/react-query';
import { createRouter } from '@tanstack/react-router';
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query';

import { routeTree } from './routeTree.gen';

export function getRouter() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { staleTime: 60_000, gcTime: 300_000, refetchOnWindowFocus: false, retry: 1 },
    },
  });
  const router = createRouter({
    routeTree,
    context: { queryClient },
    parseSearch: (search) => {
      const values: Record<string, string | string[]> = Object.create(null);
      for (const [key, value] of new URLSearchParams(search)) {
        const previous = values[key];
        values[key] = previous === undefined ? value
          : Array.isArray(previous) ? [...previous, value] : [previous, value];
      }
      return values;
    },
    stringifySearch: (search) => {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(search)) {
        if (value === undefined) continue;
        for (const item of Array.isArray(value) ? value : [value]) params.append(key, String(item));
      }
      const query = params.toString();
      return query ? `?${query}` : '';
    },
    defaultPreload: 'intent',
    scrollRestoration: true,
  });
  setupRouterSsrQueryIntegration({ router, queryClient });
  return router;
}

declare module '@tanstack/react-router' {
  interface Register { router: ReturnType<typeof getRouter>; }
}
