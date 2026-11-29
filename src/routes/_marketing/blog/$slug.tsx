import { isMarkdownPreferred } from 'fumadocs-core/negotiation';
import { getMarkdownRewritePath } from '@/lib/markdown-routes';
import { createFileRoute } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
const getPost = createServerFn({method: 'GET'}).validator(z.string()).handler(async ({data}) => {
  const { renderBlogPost } = await import('@/lib/blog.server');
  return renderBlogPost(data);
});
export const Route = createFileRoute('/_marketing/blog/$slug')({
  server: {handlers: {GET: async ({request, next}) => {
      const rewrite = getMarkdownRewritePath(new URL(request.url).pathname, isMarkdownPreferred(request), request.method);
      if (!rewrite) return next();
      const {GET} = await import('../../llms[.]mdx/blog/$slug');
      return GET(request, {params: Promise.resolve({slug: rewrite.slice('/llms.mdx/blog/'.length)})});
    },
HEAD: async ({request, next}) => {
      const rewrite = getMarkdownRewritePath(new URL(request.url).pathname, isMarkdownPreferred(request), request.method);
      if (!rewrite) return next();
      const {HEAD} = await import('../../llms[.]mdx/blog/$slug');
      return HEAD(request, {params: Promise.resolve({slug: rewrite.slice('/llms.mdx/blog/'.length)})});
    }}},
  loader: ({params}) => getPost({data: params.slug}),
  head: ({loaderData}) => loaderData?.head ?? {},
  component: function BlogPostPage() { return Route.useLoaderData().content; },
});
