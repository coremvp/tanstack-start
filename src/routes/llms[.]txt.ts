import { createFileRoute } from '@tanstack/react-router';
import { markdownHeadResponse } from '@/lib/get-llm-text';
import { buildLlmsText } from "@/lib/agent-discovery";
import { getSiteOrigin } from "@/lib/seo";

export function GET() {
  return new Response(buildLlmsText(getSiteOrigin()), {
    headers: {
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}

export const Route = createFileRoute('/llms.txt')({server: {handlers: {
  GET, HEAD: () => markdownHeadResponse(GET()),
}}});
