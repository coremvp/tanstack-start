function stripSuffix(pathname: string, suffix: ".md" | ".mdx") {
  return pathname.endsWith(suffix)
    ? pathname.slice(0, -suffix.length)
    : pathname;
}

export function getMarkdownRewritePath(
  pathname: string,
  markdownPreferred: boolean,
  method = "GET",
): string | undefined {
  if (method !== "GET" && method !== "HEAD") return undefined;
  if (pathname === "/docs/llm.txt") return undefined;

  const markdownSuffix = pathname.endsWith(".md");
  const legacyDocsSuffix = pathname.endsWith(".mdx");
  const docsPath = stripSuffix(stripSuffix(pathname, ".md"), ".mdx");
  const docsMatch = docsPath.match(/^\/docs(?:\/(.*))?$/);

  if (docsMatch && (markdownPreferred || markdownSuffix || legacyDocsSuffix)) {
    return `/llms.mdx/docs/${docsMatch[1] ?? ""}`;
  }

  if (!markdownPreferred && !markdownSuffix) return undefined;

  if (stripSuffix(pathname, ".md") === "/changelog") {
    return "/llms.mdx/changelog";
  }

  const blogPath = stripSuffix(pathname, ".md");
  const blogMatch = blogPath.match(/^\/blog\/([^/]+)$/);
  if (blogMatch) return `/llms.mdx/blog/${blogMatch[1]}`;

  return undefined;
}
