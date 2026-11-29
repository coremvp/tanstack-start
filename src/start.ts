import { createCsrfMiddleware, createMiddleware, createStart } from '@tanstack/react-start';
import { ACCOUNTS_UNAVAILABLE, hasServerSupabaseConfig } from '@/lib/supabase/config';
import { getWorkerDatabaseUrl } from '@/lib/db/worker-database.node';
import { getBaseUrl } from '@/lib/env';
import { withRequestDatabase } from '@/lib/db/database';

const database = createMiddleware().server(({ next }) => withRequestDatabase(async () => next()));

const session = createMiddleware().server(async ({ request, handlerType, next }) => {
  const pathname = new URL(request.url).pathname;
  if (pathname.startsWith('/api/') && pathname !== '/api/health' && pathname !== '/api/search') {
    let databaseAvailable = Boolean(process.env.DATABASE_URL?.trim());
    if (import.meta.env.CLOUDFLARE_WORKER) {
      try { databaseAvailable = Boolean(getWorkerDatabaseUrl()); } catch { databaseAvailable = false; }
    }
    if (!hasServerSupabaseConfig() || !databaseAvailable) {
      return Response.json({ message: ACCOUNTS_UNAVAILABLE }, { status: 503 });
    }
  }
  // The source serves HTML for ordinary pages even when Markdown is requested.
  // Preserve content negotiation first, then allow Start's HTML fallback. API
  // and server-function requests retain their original headers.
  if (handlerType === 'router' && (request.method === 'GET' || request.method === 'HEAD')
    && pathname !== '/api' && !pathname.startsWith('/api/')) {
    const accept = request.headers.get('Accept');
    if (accept && !/(^|,)\s*(\*\/\*|text\/html)/.test(accept)) {
      request.headers.set('Accept', `${accept}, text/html;q=0.001`);
    }
  }
  if (handlerType === 'router'
    && !pathname.startsWith('/api')
    && !pathname.startsWith('/assets/')
    && !['/favicon.ico', '/llms.txt', '/robots.txt', '/sitemap.xml'].includes(pathname)
    && !/\.(?:svg|png|jpg|jpeg|gif|webp|woff2?)$/.test(pathname)) {
    const { updateSession } = await import('@/lib/supabase/middleware');
    await updateSession();
  }
  return next();
});

export const startInstance = createStart(() => ({
  requestMiddleware: [
    database,
    createCsrfMiddleware({
      filter: ({ handlerType }) => handlerType === 'serverFn',
      // Use the configured public origin when a TLS proxy forwards HTTP.
      // Hono mutations use this same canonical origin owner.
      origin: (origin) => origin === new URL(getBaseUrl()).origin,
    }),
    session,
  ],
}));
