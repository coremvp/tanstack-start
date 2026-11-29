import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_marketing/blog/opengraph-image')({
  server: { handlers: { GET: async () => {
    const { createBlogSocialImage } = await import('@/components/blog/blog-open-graph-image');
    return createBlogSocialImage('Blog');
  } } },
});
