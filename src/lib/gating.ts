import { source } from './source';
import { isSlugInGatedPath } from './gating-paths';

// Add folder slug prefixes here to gate every page below them.
const gatedPaths: readonly (readonly string[])[] = [];

/**
 * Check whether a page is gated by frontmatter or a configured folder prefix.
 */
export function isPageGated(
  slug: string[] | undefined,
  configuredPaths: readonly (readonly string[])[] = gatedPaths,
): boolean {
  if (!slug || slug.length === 0) return false;

  // Check if page itself has gated frontmatter
  const page = source.getPage(slug);
  if (page?.data && 'gated' in page.data && (page.data as { gated?: boolean }).gated === true) {
    return true;
  }

  return isSlugInGatedPath(page?.slugs ?? slug, configuredPaths);
}
