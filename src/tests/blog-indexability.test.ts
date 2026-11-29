import { describe, expect, test } from "bun:test";

import { filterIndexableBlogPages } from "@/lib/blog-indexability";

describe("Blog indexability inventory", () => {
  test("keeps index:false pages out of public Blog discovery", () => {
    const indexable = filterIndexableBlogPages([
      { url: "/blog/public", data: { index: true } },
      { url: "/blog/private-draft", data: { index: false } },
      { url: "/blog/unspecified", data: {} },
    ]);

    expect(indexable.map((page) => page.url)).toEqual(["/blog/public"]);
  });
});
