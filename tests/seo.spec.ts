import { expect, test, type Page } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const SITE_ORIGIN = new URL(
  process.env.TEST_BASE_URL ?? "http://127.0.0.1:3100",
).origin;
const SITE_NAME = "CoreMVP TanStack Start";
const FALLBACK_IMAGE = `${SITE_ORIGIN}/og/default.png`;

type ExpectedMetadata = {
  path: string;
  title: string;
  imageAlt?: string;
  openGraphImagePath?: string;
  twitterImagePath?: string;
};

function contentRoutes(directory: string, basePath: string) {
  return readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".mdx"))
    .map((entry) => {
      const filePath = path.join(entry.parentPath, entry.name);
      const relativePath = path
        .relative(directory, filePath)
        .replace(/\.mdx$/, "")
        .replace(/(^|\/)index$/, "");

      return {
        filePath,
        route: `${basePath}${relativePath ? `/${relativePath}` : ""}`,
      };
    });
}

function frontmatter(filePath: string) {
  return readFileSync(filePath, "utf8").split("---", 3)[1] ?? "";
}

function sourceTitle(filePath: string) {
  return frontmatter(filePath).match(/^title:\s*["']?([^"'\n]+)["']?$/m)?.[1];
}

const PUBLIC_BLOGS = contentRoutes("src/content/blogs", "/blog").filter(
  ({ filePath }) => /^index:\s*true$/m.test(frontmatter(filePath)),
);

function metadataContent(html: string, attribute: string, value: string) {
  const tag = html
    .match(/<meta\b[^>]*>/g)
    ?.find((candidate) => candidate.includes(`${attribute}="${value}"`));

  return tag?.match(/content="([^"]+)"/)?.[1].replaceAll("&amp;", "&");
}

function robotsAllows(robots: string, targetUrl: string) {
  const pathname = new URL(targetUrl).pathname;
  const rules = robots
    .split("\n")
    .map((line) => line.match(/^(Allow|Disallow):\s*(.*)$/))
    .filter((match): match is RegExpMatchArray => Boolean(match?.[2]))
    .map((match) => ({
      directive: match[1],
      path: match[2],
    }))
    .filter((rule) => pathname.startsWith(rule.path))
    .sort(
      (first, second) =>
        second.path.length - first.path.length ||
        Number(second.directive === "Allow") -
          Number(first.directive === "Allow"),
    );

  return rules[0]?.directive !== "Disallow";
}

async function assertPublicMetadata(page: Page, expected: ExpectedMetadata) {
  const response = await page.goto(expected.path);
  expect(response?.status()).toBe(200);
  expect(new URL(page.url()).pathname).toBe(expected.path);

  await expect(page).toHaveTitle(expected.title);
  const description = await page
    .locator('meta[name="description"]')
    .getAttribute("content");
  expect(description).toBeTruthy();
  const canonical = await page
    .locator('link[rel="canonical"]')
    .getAttribute("href");
  expect(canonical).toBeTruthy();
  expect(new URL(canonical!).origin).toBe(SITE_ORIGIN);
  expect(new URL(canonical!).pathname).toBe(expected.path);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /index, follow/,
  );
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute(
    "content",
    SITE_NAME,
  );
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    expected.title.replace(` | ${SITE_NAME}`, ""),
  );
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute(
    "content",
    description!,
  );
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
    "content",
    canonical!,
  );
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute(
    "content",
    "en_US",
  );
  const openGraphImage = await page
    .locator('meta[property="og:image"]')
    .getAttribute("content");
  expect(openGraphImage).toBeTruthy();
  if (expected.openGraphImagePath) {
    expect(new URL(openGraphImage!).origin).toBe(SITE_ORIGIN);
    expect(new URL(openGraphImage!).pathname).toBe(expected.openGraphImagePath);
    await expect(
      page.locator('meta[property="og:image:type"]'),
    ).toHaveAttribute("content", "image/png");
    await expect(
      page.locator('meta[property="og:image:width"]'),
    ).toHaveAttribute("content", "1200");
    await expect(
      page.locator('meta[property="og:image:height"]'),
    ).toHaveAttribute("content", "630");
    await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute(
      "content",
      expected.imageAlt!,
    );
  } else {
    expect(openGraphImage).toBe(FALLBACK_IMAGE);
  }
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
    "content",
    "summary_large_image",
  );
  await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute(
    "content",
    expected.title.replace(` | ${SITE_NAME}`, ""),
  );
  await expect(
    page.locator('meta[name="twitter:description"]'),
  ).toHaveAttribute("content", description!);
  const twitterImage = await page
    .locator('meta[name="twitter:image"]')
    .getAttribute("content");
  expect(twitterImage).toBeTruthy();
  if (expected.twitterImagePath) {
    expect(new URL(twitterImage!).origin).toBe(SITE_ORIGIN);
    expect(new URL(twitterImage!).pathname).toBe(expected.twitterImagePath);
    await expect(
      page.locator('meta[name="twitter:image:type"]'),
    ).toHaveAttribute("content", "image/png");
    await expect(
      page.locator('meta[name="twitter:image:width"]'),
    ).toHaveAttribute("content", "1200");
    await expect(
      page.locator('meta[name="twitter:image:height"]'),
    ).toHaveAttribute("content", "630");
    await expect(
      page.locator('meta[name="twitter:image:alt"]'),
    ).toHaveAttribute("content", expected.imageAlt!);
  } else {
    expect(twitterImage).toBe(FALLBACK_IMAGE);
  }
  await expect(page.locator('meta[name="twitter:creator"]')).toHaveCount(0);
}

test("public route metadata uses exact self-canonicals and complete social fields", async ({
  page,
}) => {
  const cases: ExpectedMetadata[] = [
    { path: "/", title: SITE_NAME },
    {
      path: "/docs",
      title: `Documentation | ${SITE_NAME}`,
    },
    {
      path: "/docs/getting-started",
      title: `Getting Started | ${SITE_NAME}`,
    },
    {
      path: "/blog",
      title: `Blog | ${SITE_NAME}`,
      imageAlt: "CoreMVP Blog",
      openGraphImagePath: "/blog/opengraph-image",
      twitterImagePath: "/blog/twitter-image",
    },
    ...PUBLIC_BLOGS.map(({ filePath, route }) => ({
      path: route,
      title: `${sourceTitle(filePath)} | ${SITE_NAME}`,
      imageAlt: sourceTitle(filePath),
      openGraphImagePath: `${route}/opengraph-image`,
      twitterImagePath: `${route}/twitter-image`,
    })),
    {
      path: "/pricing",
      title: `Lifetime pricing demo | ${SITE_NAME}`,
    },
    {
      path: "/pricing/subscription",
      title: `Subscription pricing demo | ${SITE_NAME}`,
    },
  ];

  for (const expected of cases) {
    await test.step(expected.path, () => assertPublicMetadata(page, expected));
  }
});

test("all source-owned public routes have distinct final titles", () => {
  const docs = contentRoutes("src/content/docs", "/docs").filter(
    ({ filePath }) => !/^gated:\s*true$/m.test(frontmatter(filePath)),
  );
  const titleOwners = [
    { route: "/", title: SITE_NAME },
    { route: "/blog", title: `Blog | ${SITE_NAME}` },
    { route: "/pricing", title: `Lifetime pricing demo | ${SITE_NAME}` },
    {
      route: "/pricing/subscription",
      title: `Subscription pricing demo | ${SITE_NAME}`,
    },
    ...[...docs, ...PUBLIC_BLOGS].map(({ filePath, route }) => ({
      route,
      title: `${sourceTitle(filePath)} | ${SITE_NAME}`,
    })),
  ];
  const duplicates = titleOwners.filter(
    ({ title }, index) =>
      titleOwners.findIndex((candidate) => candidate.title === title) !== index,
  );

  expect(titleOwners.every(({ title }) => !title.startsWith("undefined"))).toBe(
    true,
  );
  expect(duplicates).toEqual([]);
  expect(PUBLIC_BLOGS.every(({ route }) => /^\/blog\/[^/]+$/.test(route))).toBe(
    true,
  );
});

test("gated and utility pages are noindex without canonical ownership", async ({
  browser,
}) => {
  const context = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    javaScriptEnabled: false,
  });
  const page = await context.newPage();

  for (const route of [
    "/docs/customization/premium-example",
    "/signin",
    "/signup",
    "/auth/callback",
    "/checkout/success",
    "/dashboard",
  ]) {
    await test.step(route, async () => {
      const response = await page.goto(route);
      expect(response?.status()).toBe(200);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        "content",
        /noindex, nofollow/,
      );
      await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
      await expect(page.locator('meta[property^="og:"]')).toHaveCount(0);
      await expect(page.locator('meta[name^="twitter:"]')).toHaveCount(0);
    });
  }

  await context.close();
});

test("Blog structured data does not guess a generated image URL", async ({
  page,
}) => {
  for (const { route } of PUBLIC_BLOGS) {
    await page.goto(route);
    const structuredData = await page
      .locator('script[type="application/ld+json"]')
      .evaluateAll((scripts) =>
        scripts
          .map((script) => JSON.parse(script.textContent ?? "{}"))
          .find((value) => value["@type"] === "BlogPosting"),
      );

    expect(structuredData).toBeTruthy();
    expect(structuredData.image).toBeUndefined();
  }
});

test("Blog OG images are not rendered as listing or article content", async ({
  page,
}) => {
  for (const route of ["/blog", ...PUBLIC_BLOGS.map(({ route }) => route)]) {
    await page.goto(route);
    const imageSources = await page
      .locator("main img")
      .evaluateAll((images) =>
        images.map((image) => image.getAttribute("src") ?? ""),
      );

    expect(
      imageSources.some(
        (source) =>
          source.includes("/opengraph-image") ||
          source.includes("/twitter-image"),
      ),
    ).toBe(false);
  }
});

test("missing content routes return 404 and noindex", async ({ page }) => {
  for (const route of [
    "/docs/not-a-page",
    "/blog/not-a-post",
    "/blog/category/not-an-article",
  ]) {
    const response = await page.goto(route);
    expect(response?.status()).toBe(404);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  }
});

test("sitemap is the exact source-derived public route inventory", async ({
  request,
}) => {
  const docs = contentRoutes("src/content/docs", "/docs").filter(
    ({ filePath }) => !/^gated:\s*true$/m.test(frontmatter(filePath)),
  );
  const expectedRoutes = [
    "/",
    "/blog",
    "/changelog",
    "/pricing",
    "/pricing/subscription",
    ...docs.map(({ route }) => route),
    ...PUBLIC_BLOGS.map(({ route }) => route),
  ].sort();

  const response = await request.get("/sitemap.xml");
  expect(response.status()).toBe(200);
  const xml = await response.text();
  const entries = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => ({
    url: match[1].match(/<loc>([^<]+)<\/loc>/)?.[1],
    lastmod: match[1].match(/<lastmod>([^<]+)<\/lastmod>/)?.[1],
  }));
  const actualRoutes = entries.map(({ url }) => new URL(url!).pathname).sort();

  expect(actualRoutes).toEqual(expectedRoutes);
  expect(xml).not.toContain("/signin");
  expect(xml).not.toContain("/dashboard");
  expect(xml).not.toContain("premium-example");

  for (const { filePath, route } of PUBLIC_BLOGS) {
    const metadata = frontmatter(filePath);
    const updated = metadata.match(/^updated:\s*["']?([^"'\n]+)["']?$/m)?.[1];
    const date = metadata.match(/^date:\s*["']?([^"'\n]+)["']?$/m)?.[1];
    const sourceDate = updated ?? date;
    expect(sourceDate).toBeTruthy();
    expect(entries).toContainEqual({
      url: `${SITE_ORIGIN}${route}`,
      lastmod: `${sourceDate}T00:00:00.000Z`,
    });
  }
});

test("Changelog exposes canonical metadata and the same release history as Markdown", async ({
  request,
}) => {
  const htmlResponse = await request.get("/changelog");
  expect(htmlResponse.status()).toBe(200);
  const html = await htmlResponse.text();
  expect(html).toContain(`href="${SITE_ORIGIN}/changelog"`);
  expect(metadataContent(html, "name", "robots")).toBe("index, follow");
  expect(metadataContent(html, "property", "og:url")).toBe(
    `${SITE_ORIGIN}/changelog`,
  );

  const expectedEntries = contentRoutes(
    "src/content/changelog",
    "/changelog",
  ).map(({ filePath }) => ({
    title: sourceTitle(filePath),
    date: frontmatter(filePath).match(/^date:\s*(.+)$/m)?.[1],
  }));
  for (const entry of expectedEntries) {
    expect(html).toContain(entry.title!);
  }
  const dates = [...html.matchAll(/<article\b[\s\S]*?<\/article>/g)].map(
    (match) => match[0].match(/<time dateTime="([^"]+)"/)?.[1],
  );
  expect(dates.map((date) => new Date(date!).getTime())).toEqual(
    expectedEntries
      .map(({ date }) => new Date(date!).getTime())
      .sort((a, b) => b - a),
  );

  for (const response of [
    await request.get("/changelog.md"),
    await request.get("/changelog", { headers: { Accept: "text/markdown" } }),
  ]) {
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe(
      "text/markdown; charset=utf-8",
    );
    expect(response.headers().vary?.split(/,\s*/)).toContain("Accept");
    const markdown = await response.text();
    for (const entry of expectedEntries)
      expect(markdown).toContain(entry.title!);
    expect(markdown).not.toContain("<!DOCTYPE html>");
  }
  const head = await request.head("/changelog.md");
  expect(head.status()).toBe(200);
  expect(head.headers()["content-type"]).toBe("text/markdown; charset=utf-8");
  expect(await head.body()).toHaveLength(0);
});

test("every Blog source has an explicit indexability disposition", () => {
  const blogs = contentRoutes("src/content/blogs", "/blog");
  const dispositions = blogs
    .map(({ filePath, route }) => ({
      index: frontmatter(filePath).match(/^index:\s*(true|false)$/m)?.[1],
      route,
    }))
    .sort((first, second) => first.route.localeCompare(second.route));

  expect(
    dispositions.every(({ index }) => index === "true" || index === "false"),
  ).toBe(true);
});

test("Docs and Blog expose source-backed Markdown without relabeling marketing HTML", async ({
  request,
}) => {
  const publicDocs = [
    await request.get("/docs/getting-started/configuration.md"),
    await request.get("/docs/getting-started/configuration", {
      headers: { Accept: "text/markdown" },
    }),
    await request.get("/docs/getting-started/configuration.mdx"),
  ];

  for (const response of publicDocs) {
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe(
      "text/markdown; charset=utf-8",
    );
    expect(response.headers().vary?.split(/,\s*/)).toContain("Accept");
    expect(await response.text()).toContain("./coremvp env sync");
  }

  const gated = await request.get("/docs/customization/premium-example.md");
  const gatedBody = await gated.text();
  expect(gated.status()).toBe(403);
  expect(gated.headers()["cache-control"]).toBe("private, no-store");
  expect(gated.headers().vary?.split(/,\s*/)).toEqual(
    expect.arrayContaining(["Accept", "Cookie"]),
  );
  expect(gatedBody).not.toContain("Premium Example");
  expect(gatedBody).not.toContain("working content-gating example");

  const blogResponses = [
    await request.get("/blog/seo-before-you-ship.md"),
    await request.get("/blog/seo-before-you-ship", {
      headers: { Accept: "text/markdown" },
    }),
  ];

  for (const response of blogResponses) {
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe(
      "text/markdown; charset=utf-8",
    );
    expect(response.headers().vary?.split(/,\s*/)).toContain("Accept");
    expect(await response.text()).toContain("# SEO Before You Ship");
  }

  for (const response of [
    await request.get("/docs/not-a-page.md"),
    await request.get("/blog/not-a-post.md"),
  ]) {
    expect(response.status()).toBe(404);
    expect(response.headers()["content-type"]).toBe(
      "text/markdown; charset=utf-8",
    );
    expect(await response.text()).toContain("/llms.txt");
  }

  const marketing = await request.get("/pricing", {
    headers: { Accept: "text/markdown" },
  });
  expect(marketing.status()).toBe(200);
  expect(marketing.headers()["content-type"]).toContain("text/html");

  const llms = await request.get("/llms.txt");
  const llmsText = await llms.text();
  expect(llms.status()).toBe(200);
  expect(llms.headers()["content-type"]).toBe("text/plain; charset=utf-8");
  expect(llmsText.match(/^# /gm)).toHaveLength(1);
  expect(llmsText).toContain("https://github.com/coremvp/tanstack-start");
  expect(llmsText).toContain(`${SITE_ORIGIN}/docs/reference/api-routes`);
  expect(llmsText).not.toContain("premium-example");
});

test("representative public pages keep primary meaning and a next action without JavaScript", async ({
  browser,
}) => {
  const context = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    javaScriptEnabled: false,
  });
  const page = await context.newPage();
  const cases = [
    {
      path: "/",
      link: "/docs",
    },
    { path: "/pricing", link: "/docs" },
    {
      path: "/blog",
      link: "/blog/seo-before-you-ship",
    },
    {
      path: "/blog/seo-before-you-ship",
      heading: "SEO Before You Ship",
      link: "/blog",
    },
    { path: "/docs", heading: "Documentation", link: "/docs/getting-started" },
    {
      path: "/docs/getting-started/configuration",
      heading: "Configuration",
      link: "/docs/reference/env-vars",
    },
    {
      path: "/docs/reference/env-vars",
      heading: "Environment Variables",
      link: "/docs/getting-started/configuration",
    },
  ];

  for (const expected of cases) {
    await test.step(expected.path, async () => {
      const response = await page.goto(expected.path);
      expect(response?.status()).toBe(200);
      const heading = page.getByRole("heading", { level: 1 });
      await expect(heading).toHaveCount(1);
      await expect(heading).toBeVisible();
      await expect(heading).toHaveText(/\S/);
      if (expected.heading) {
        await expect(heading).toHaveText(expected.heading);
      }
      await expect(
        page.locator(`a[href="${expected.link}"]`).first(),
      ).toBeVisible();
    });
  }

  await context.close();
});

test("robots names the sitemap and leaves page-level noindex visible", async ({
  request,
}) => {
  const response = await request.get("/robots.txt");
  expect(response.status()).toBe(200);
  const robots = await response.text();
  expect(robots).toBe(
    `User-Agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`,
  );

  const article = await request.get("/blog/build-your-first-feature");
  expect(article.status()).toBe(200);
  const articleImage = metadataContent(
    await article.text(),
    "property",
    "og:image",
  );
  expect(new URL(articleImage!).pathname).toBe(
    '/blog/build-your-first-feature/opengraph-image',
  );
  expect(robotsAllows(robots, articleImage!)).toBe(true);
  expect(robotsAllows(robots, `${SITE_ORIGIN}/api/user/status`)).toBe(false);
  expect(robotsAllows(robots, `${SITE_ORIGIN}/api/og/blog`)).toBe(false);
});

test("the built app serves conventional Blog social images", async ({
  request,
}) => {
  const response = await request.get("/og/default.png");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("image/png");

  const image = await response.body();
  expect(image.subarray(0, 8)).toEqual(
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  );
  expect(image.readUInt32BE(16)).toBe(1200);
  expect(image.readUInt32BE(20)).toBe(630);

  for (const route of [
    "/",
    "/pricing",
    "/docs/getting-started/configuration",
  ]) {
    const pageResponse = await request.get(route);
    expect(pageResponse.status()).toBe(200);
    const html = await pageResponse.text();

    for (const imageUrl of [
      metadataContent(html, "property", "og:image"),
      metadataContent(html, "name", "twitter:image"),
    ]) {
      expect(imageUrl).toBe(FALLBACK_IMAGE);
      const socialResponse = await request.get(imageUrl!);
      const body = await socialResponse.body();
      expect(socialResponse.status()).toBe(200);
      expect(socialResponse.headers()["content-type"]).toContain("image/png");
      expect(body.length).toBeGreaterThan(0);
      expect(body.readUInt32BE(16)).toBe(1200);
      expect(body.readUInt32BE(20)).toBe(630);
    }
  }

  for (const route of ["/blog", ...PUBLIC_BLOGS.map(({ route }) => route)]) {
    const pageResponse = await request.get(route);
    expect(pageResponse.status()).toBe(200);
    const html = await pageResponse.text();
    const openGraphImage = metadataContent(html, "property", "og:image");
    const twitterImage = metadataContent(html, "name", "twitter:image");

    expect(openGraphImage).toBeTruthy();
    expect(twitterImage).toBeTruthy();

    const openGraphResponse = await request.get(openGraphImage!);
    const twitterResponse = await request.get(twitterImage!);
    expect(openGraphResponse.status()).toBe(200);
    expect(twitterResponse.status()).toBe(200);
    expect(openGraphResponse.headers()["content-type"]).toContain("image/png");
    expect(twitterResponse.headers()["content-type"]).toContain("image/png");

    // These stable URLs must fetch changed artwork after a deployment.
    for (const response of [openGraphResponse, twitterResponse]) {
      const cacheControl = response.headers()["cache-control"];
      expect(cacheControl).toBeTruthy();
      const directives = cacheControl.toLowerCase().split(/,\s*/);
      expect(directives).not.toContain("immutable");
      expect(cacheControl).not.toMatch(/(?:^|,\s*)(?:s-)?max-age=[1-9]\d*/i);
      expect(directives.some(directive =>
        directive === "no-store" || directive === "no-cache" ||
        (directive === "max-age=0" && directives.includes("must-revalidate")),
      )).toBe(true);
    }

    const openGraphBody = await openGraphResponse.body();
    const twitterBody = await twitterResponse.body();
    expect(openGraphBody.readUInt32BE(16)).toBe(1200);
    expect(openGraphBody.readUInt32BE(20)).toBe(630);
    expect(twitterBody.equals(openGraphBody)).toBe(true);
  }

  expect((await request.get("/api/og/blog?title=Blog")).status()).toBe(404);
  expect(
    (await request.get("/blog/from-starter-to-product.svg")).status(),
  ).toBe(404);
  expect(
    (await request.get("/blog/build-your-first-feature.svg")).status(),
  ).toBe(404);
});
