import { isMarkdownPreferred } from 'fumadocs-core/negotiation';
import { createFileRoute } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { createPublicMetadata } from '@/lib/seo';
const getChangelog = createServerFn({method: 'GET'}).handler(async () => {
  const { renderChangelog } = await import('@/lib/changelog.server');
  return renderChangelog();
});
export const Route = createFileRoute('/_marketing/changelog')({
  server: {handlers: {GET: async ({request, next}) => {
      if (!isMarkdownPreferred(request)) return next();
      return (await import('../llms[.]mdx/changelog')).GET();
    },
HEAD: async ({request, next}) => {
      if (!isMarkdownPreferred(request)) return next();
      return (await import('../llms[.]mdx/changelog')).HEAD();
    }}},
  loader: () => getChangelog(),
  head: () => createPublicMetadata({ title: 'Changelog', description: 'Features, fixes, and upgrade notes for CoreMVP for TanStack Start.', path: '/changelog' }),
  component: function ChangelogPage() { return Route.useLoaderData(); },
});
