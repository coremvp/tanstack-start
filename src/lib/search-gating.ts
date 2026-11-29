type SearchResult = Record<string, unknown>;

function isSearchResult(value: unknown): value is SearchResult {
  return typeof value === 'object' && value !== null;
}

export function omitGatedSearchResults(
  results: unknown,
  gatedPageUrls: ReadonlySet<string>,
): unknown {
  if (!Array.isArray(results)) {
    return results;
  }

  return results.filter((result) => {
    if (!isSearchResult(result) || typeof result.url !== 'string') {
      return true;
    }

    const pageUrl = result.url.split('#', 1)[0];
    return !gatedPageUrls.has(pageUrl);
  });
}
