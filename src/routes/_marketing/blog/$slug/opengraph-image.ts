import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_marketing/blog/$slug/opengraph-image')({
  server: { handlers: { GET: async ({ params }) => {
    const { getBlogPage } = await import('@/lib/blog-source');
    const page = getBlogPage(params.slug);
    if (!page) return new Response(null, { status: 404 });
    const { createBlogSocialImage } = await import('@/components/blog/blog-open-graph-image');
    return createBlogSocialImage(page.data.title, params.slug);
  } } },
});
