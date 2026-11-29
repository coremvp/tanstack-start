import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/docs.mdx')({
  server: { handlers: {
    GET: async ({ request }) => (await import('./llms[.]mdx/docs/$')).GET(request, {
      params: Promise.resolve({ slug: [] }),
    }),
    HEAD: async ({ request }) => (await import('./llms[.]mdx/docs/$')).HEAD(request, {
      params: Promise.resolve({ slug: [] }),
    }),
  } },
});
