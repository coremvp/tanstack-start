import { createFileRoute } from '@tanstack/react-router';
import { markdownHeadResponse } from '@/lib/get-llm-text';
export async function GET() {
  const {default: sitemap} = await import('@/lib/sitemap');
  const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
  const urls = sitemap().map(entry => '<url><loc>' + escape(entry.url) + '</loc>'
    + (entry.lastModified ? '<lastmod>' + escape(entry.lastModified) + '</lastmod>' : '') + '</url>').join('');
  return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls + '</urlset>', {
    headers: {'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate'},
  });
}
export const Route = createFileRoute('/sitemap.xml')({server: {handlers: {GET, HEAD: async () => markdownHeadResponse(await GET())}}});
