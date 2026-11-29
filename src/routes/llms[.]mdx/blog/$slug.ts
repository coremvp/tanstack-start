import { createFileRoute } from '@tanstack/react-router';
import { getBlogPage } from "@/lib/blog-source";
import {
  getLLMText,
  markdownHeadResponse,
  markdownNotFoundResponse,
  markdownResponse,
} from "@/lib/get-llm-text";

interface RouteContext {
  params: Promise<{ slug: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const { slug } = await context.params;
  const page = getBlogPage(slug);
  if (!page || page.data.index !== true) return markdownNotFoundResponse();

  return markdownResponse(await getLLMText(page));
}

export async function HEAD(request: Request, context: RouteContext) {
  return markdownHeadResponse(await GET(request, context));
}

export const Route = createFileRoute('/llms.mdx/blog/$slug')({ server: { handlers: {
  GET: ({ request, params }) => GET(request, {params: Promise.resolve({slug: params.slug})}),
  HEAD: ({ request, params }) => HEAD(request, {params: Promise.resolve({slug: params.slug})}),
} } });
