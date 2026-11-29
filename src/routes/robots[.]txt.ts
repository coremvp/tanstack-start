import { createFileRoute } from '@tanstack/react-router';
import { getAbsoluteUrl } from '@/lib/seo';
import { markdownHeadResponse } from '@/lib/get-llm-text';
export function GET() {
  return new Response('User-Agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ' + getAbsoluteUrl('/sitemap.xml') + '\n', {
    headers: {'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate'},
  });
}
export const Route = createFileRoute('/robots.txt')({server: {handlers: {GET, HEAD: () => markdownHeadResponse(GET())}}});
