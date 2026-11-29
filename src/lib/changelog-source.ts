import '@tanstack/react-start/server-only';

import { loader } from "fumadocs-core/source";
import { changelog } from "fumadocs-mdx:collections/server";

const changelogSource = loader({
  baseUrl: "/changelog",
  source: changelog.toFumadocsSource(),
});

export function getChangelogPages() {
  return [...changelogSource.getPages()].sort(
    (first, second) =>
      second.data.date.localeCompare(first.data.date) ||
      first.path.localeCompare(second.path),
  );
}

export function getChangelogEntryUrl(
  page: ReturnType<typeof getChangelogPages>[number],
) {
  return `/changelog#${page.slugs.join("-")}`;
}

export function getChangelogReferences(
  page: ReturnType<typeof getChangelogPages>[number],
) {
  return [
    {
      title: "Shipped in",
      urls: page.data.pullRequest ? [page.data.pullRequest] : [],
    },
    { title: "Related merged work", urls: page.data.relatedPullRequests ?? [] },
    { title: "Issues", urls: page.data.relatedIssues ?? [] },
    { title: "Open follow-up", urls: page.data.openFollowUpIssues ?? [] },
  ].filter((group) => group.urls.length > 0);
}
