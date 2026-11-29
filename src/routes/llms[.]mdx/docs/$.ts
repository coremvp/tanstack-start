import { createFileRoute } from '@tanstack/react-router';

import { getUserPurchaseStatus } from "@/lib/auth/server";
import {
  getLLMText,
  markdownAccessDeniedResponse,
  markdownHeadResponse,
  markdownNotFoundResponse,
  markdownResponse,
} from "@/lib/get-llm-text";
import { isPageGated } from "@/lib/gating";
import { source } from "@/lib/source";

interface RouteContext {
  params: Promise<{ slug?: string[] }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const { slug } = await context.params;
  const page = source.getPage(slug);
  if (!page) return markdownNotFoundResponse();

  const gated = isPageGated(slug);
  if (gated) {
    const purchaseStatus = await getUserPurchaseStatus();
    if (!purchaseStatus?.hasPurchase) {
      return markdownAccessDeniedResponse();
    }
  }

  return markdownResponse(await getLLMText(page), gated);
}

export async function HEAD(request: Request, context: RouteContext) {
  return markdownHeadResponse(await GET(request, context));
}

export const Route = createFileRoute('/llms.mdx/docs/$')({
  server: { handlers: {
    GET: ({ request, params }) => GET(request, { params: Promise.resolve({ slug: (params._splat ?? '').split('/').filter(Boolean) }) }),
    HEAD: ({ request, params }) => HEAD(request, { params: Promise.resolve({ slug: (params._splat ?? '').split('/').filter(Boolean) }) }),
  } },
});
