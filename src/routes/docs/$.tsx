import { createFileRoute } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { DocsBody, DocsDescription, DocsPage, DocsTitle } from 'fumadocs-ui/page';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { z } from 'zod';
import { isMarkdownPreferred } from 'fumadocs-core/negotiation';

import { GatedContent } from '@/components/gated-content';
import { baseOptions } from '@/lib/layout.shared';
import { getMarkdownRewritePath } from '@/lib/markdown-routes';
import { createNoIndexMetadata, createPublicMetadata } from '@/lib/seo';
import { MarkdownCopyButton } from '@/components/docs/page-actions';
import { Feedback } from '@/components/feedback';
import { onRateAction } from '@/lib/feedback-action';
import DocsNotFound from '@/components/docs/not-found';

const getDoc = createServerFn({ method: 'GET' })
  .validator(z.array(z.string()))
  .handler(async ({ data }) => {
    const { renderDoc } = await import('@/lib/docs.server');
    return renderDoc(data);
  });

export const Route = createFileRoute('/docs/$')({
  server: { handlers: {
    GET: async ({ request, next }) => {
      const path = getMarkdownRewritePath(new URL(request.url).pathname, isMarkdownPreferred(request), request.method);
      if (!path) return next();
      const { GET } = await import('../llms[.]mdx/docs/$');
      return GET(request, { params: Promise.resolve({ slug: path.slice('/llms.mdx/docs/'.length).split('/').filter(Boolean) }) });
    },
    HEAD: async ({ request, next }) => {
      const path = getMarkdownRewritePath(new URL(request.url).pathname, isMarkdownPreferred(request), request.method);
      if (!path) return next();
      const { HEAD } = await import('../llms[.]mdx/docs/$');
      return HEAD(request, { params: Promise.resolve({ slug: path.slice('/llms.mdx/docs/'.length).split('/').filter(Boolean) }) });
    },
  } },
  loader: ({ params }) => getDoc({ data: (params._splat ?? '').split('/').filter(Boolean) }),
  component: DocPage,
  notFoundComponent: ({ data }) => {
    const { pageTree } = data as { pageTree: Awaited<ReturnType<typeof getDoc>>['pageTree'] };
    return <DocsLayout tree={pageTree} {...baseOptions()} themeSwitch={{ enabled: false }} sidebar={{ enabled: true, tabs: false, defaultOpenLevel: Infinity }}>
      <DocsNotFound />
    </DocsLayout>;
  },
  head: ({ loaderData: page }) => {
    if (!page) return {};
    if (page.gated) return createNoIndexMetadata(page.title, page.description);
    const head = createPublicMetadata({ title: page.title, description: page.description ?? '', path: page.url });
    return { ...head, meta: [
      ...head.meta.map(tag => 'property' in tag && tag.property === 'og:type' ? { ...tag, content: 'article' } : tag),
      { name: 'googlebot', content: 'index, follow, max-video-preview:-1, max-image-preview:large, max-snippet:-1' },
    ] };
  },
});

function DocPage() {
  const page = Route.useLoaderData();
  const { _splat } = Route.useParams();
  const markdownUrl = `/docs/${_splat ?? ''}.md`;
  return (
    <DocsLayout tree={page.pageTree} {...baseOptions()} themeSwitch={{ enabled: false }} sidebar={{ enabled: true, tabs: false, defaultOpenLevel: Infinity }}>
    <DocsPage toc={page.toc} tableOfContent={{ style: 'clerk', header: (
      <div className="flex flex-row gap-2 mb-4">
        {page.showPaywall ? null : <MarkdownCopyButton markdownUrl={markdownUrl} />}
      </div>
    ) }}>
      <DocsTitle className="text-3xl font-bold">{page.title}</DocsTitle>
      <DocsDescription className="text-lg text-muted-foreground">{page.description}</DocsDescription>
      <DocsBody>{page.showPaywall ? (
        <GatedContent preview={page.description || 'Sign in to check your access to this guide.'} title={page.title} description={page.description} />
      ) : <>{page.content}<Feedback key={page.url} onRateAction={onRateAction} /></>}</DocsBody>
    </DocsPage>
    </DocsLayout>
  );
}
