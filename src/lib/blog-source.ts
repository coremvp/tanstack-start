import '@tanstack/react-start/server-only';

import { loader } from "fumadocs-core/source";
import { blog } from "fumadocs-mdx:collections/server";

import { filterIndexableBlogPages } from "@/lib/blog-indexability";

export const blogSource = loader({
  baseUrl: "/blog",
  source: blog.toFumadocsSource(),
});

export function getBlogPage(slug: string | undefined) {
  return blogSource.getPage(slug ? [slug] : undefined);
}

export function getBlogPages() {
  return filterIndexableBlogPages(blogSource.getPages());
}

export function isBlogPageIndexable(slug: string | undefined) {
  return getBlogPage(slug)?.data.index === true;
}

export function getBlogSummaries() {
  return getBlogPages().map(({url, slugs, data: { title, description, date, featured }}) => ({
    url, slugs, data: { title, description, date, featured },
  }));
}
