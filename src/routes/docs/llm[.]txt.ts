import { createFileRoute } from '@tanstack/react-router';
import { markdownHeadResponse } from '@/lib/get-llm-text';
export async function GET(request: Request) {
  const { GET: getDocsMarkdown } = await import('../llms[.]mdx/docs/$');
  const response = await getDocsMarkdown(request, {params: Promise.resolve({slug: ['llm']})});
  response.headers.set('Content-Type', 'text/plain; charset=utf-8');
  response.headers.set('X-Robots-Tag', 'noindex');
  return response;
}
export const Route = createFileRoute('/docs/llm.txt')({ server: { handlers: {
  GET: ({ request }) => GET(request),
  HEAD: async ({ request }) => markdownHeadResponse(await GET(request)),
} } });
