export function isSlugInGatedPath(
  slug: string[],
  configuredPaths: readonly (readonly string[])[],
): boolean {
  return configuredPaths.some((gatedPath) => {
    if (slug.length < gatedPath.length) return false;
    return gatedPath.every((segment, index) => slug[index] === segment);
  });
}
