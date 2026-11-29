export function filterIndexableBlogPages<
  TPage extends { data: { index?: boolean } },
>(pages: readonly TPage[]): TPage[] {
  return pages.filter((page) => page.data.index === true);
}
