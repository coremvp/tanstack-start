import { createFileRoute } from '@tanstack/react-router';
import {
  getChangelogEntryUrl,
  getChangelogPages,
  getChangelogReferences,
} from "@/lib/changelog-source";
import { markdownHeadResponse, markdownResponse } from "@/lib/get-llm-text";

export async function GET() {
  const entries = await Promise.all(
    getChangelogPages().map(async (page) => {
      const body = await page.data.getText("processed");
      const references = getChangelogReferences(page)
        .map(
          (group) =>
            `${group.title}: ${group.urls.map((url) => `[View source](${url})`).join(", ")}`,
        )
        .join("\n\n");
      const updated = page.data.updated
        ? ` (updated ${page.data.updated.slice(0, 10)})`
        : "";
      return `## ${page.data.title} (${getChangelogEntryUrl(page)})\n\n${page.data.date.slice(0, 10)}${updated}\n\n${body}\n\n${references}`;
    }),
  );

  return markdownResponse(
    `# Changelog (/changelog)\n\n${entries.join("\n\n")}`,
  );
}

export async function HEAD() {
  return markdownHeadResponse(await GET());
}

export const Route = createFileRoute('/llms.mdx/changelog')({server: {handlers: {GET, HEAD}}});
