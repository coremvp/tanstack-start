import { createFileRoute } from '@tanstack/react-router';

const handle = async ({ request }: { request: Request }) => {
  const { apiApp } = await import('@/api/app');
  return apiApp.fetch(request);
};

export const Route = createFileRoute('/api/$')({
  server: { handlers: {
    GET: handle,
    POST: handle,
    PATCH: handle,
    DELETE: handle,
    // HEAD uses Start's GET fallback with the original HEAD request.
    OPTIONS: () => new Response(null, {
      status: 204,
      headers: { Allow: 'DELETE, GET, HEAD, OPTIONS, PATCH, POST' },
    }),
    PUT: () => new Response(null, { status: 405 }),
    ANY: () => new Response(null, { status: 400 }),
  } },
});
