import { afterEach, describe, expect, test } from "bun:test";

import { siteConfig } from "@/config/site.config";
import { BuildYourFirstFeatureArtwork } from "@/components/blog/open-graph/build-your-first-feature";
import { DefaultBlogArtworkComposition } from "@/components/blog/open-graph/default";
import { FromStarterToProductArtwork } from "@/components/blog/open-graph/from-starter-to-product";
import {
  getBlogArtworkCompositionComponent,
  getBlogCardComposition,
  getBlogOpenGraphComposition,
} from "@/components/blog/open-graph/registry";
import { SeoBeforeYouShipArtwork } from "@/components/blog/open-graph/seo-before-you-ship";
import {
  createNoIndexMetadata,
  createPublicMetadata,
  getAbsoluteUrl,
  getSiteOrigin,
  getSocialImageUrl,
} from "@/lib/seo";

const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;
const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
const originalVercelUrl = process.env.VERCEL_URL;

const headValues = (meta: Array<{ title?: string; name?: string; property?: string; content?: string }>) =>
  Object.fromEntries(meta.map(tag => [tag.title ? 'title' : tag.property ?? tag.name, tag.title ?? tag.content]));

afterEach(() => {
  if (originalAppUrl === undefined) {
    delete process.env.NEXT_PUBLIC_APP_URL;
  } else {
    process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
  }

  if (originalSiteUrl === undefined) {
    delete process.env.NEXT_PUBLIC_SITE_URL;
  } else {
    process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
  }

  if (originalVercelUrl === undefined) {
    delete process.env.VERCEL_URL;
  } else {
    process.env.VERCEL_URL = originalVercelUrl;
  }
});

describe("SEO metadata", () => {
  test("uses one slug-owned composition for card and social formats", () => {
    expect(getBlogArtworkCompositionComponent("build-your-first-feature")).toBe(
      DefaultBlogArtworkComposition,
    );
    expect(getBlogArtworkCompositionComponent("from-starter-to-product")).toBe(
      DefaultBlogArtworkComposition,
    );
    expect(getBlogArtworkCompositionComponent("seo-before-you-ship")).toBe(
      SeoBeforeYouShipArtwork,
    );
    expect(getBlogArtworkCompositionComponent("new-article")).toBe(
      DefaultBlogArtworkComposition,
    );
    expect(BuildYourFirstFeatureArtwork).toBe(DefaultBlogArtworkComposition);
    expect(FromStarterToProductArtwork).toBe(DefaultBlogArtworkComposition);

    const card = getBlogCardComposition(
      "seo-before-you-ship",
      "SEO Before You Ship",
    );
    const social = getBlogOpenGraphComposition(
      "seo-before-you-ship",
      "SEO Before You Ship",
    );

    expect(card.type).toBe(SeoBeforeYouShipArtwork);
    expect(card.props.format).toBe("card");
    expect(social.type).toBe(SeoBeforeYouShipArtwork);
    expect(social.props.format).toBe("social");
  });

  test("uses the documented app URL as the canonical origin", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://app.example.com/path?preview=1";
    process.env.NEXT_PUBLIC_SITE_URL = "https://legacy.example.com";

    expect(getSiteOrigin()).toBe("https://app.example.com");
    expect(getAbsoluteUrl("/docs")).toBe("https://app.example.com/docs");
    expect(getAbsoluteUrl("docs")).toBe("https://app.example.com/docs");
  });

  test("uses the local fallback without rewriting absolute source covers", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://example.com";

    expect(getSocialImageUrl()).toBe("https://example.com/og/default.png");
    expect(getSocialImageUrl("https://images.example.com/cover.png")).toBe(
      "https://images.example.com/cover.png",
    );
  });

  test("builds complete public leaf metadata from one site identity", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://example.com";

    const metadata = createPublicMetadata({
      title: "Blog",
      description: "Source-owned articles.",
      path: "/blog",
    });

    expect(metadata.links).toEqual([{ rel: 'canonical', href: 'https://example.com/blog' }]);
    expect(headValues(metadata.meta)).toEqual({
      title: siteConfig.titleTemplate.replace('%s', 'Blog'),
      description: "Source-owned articles.",
      'og:title': 'Blog',
      'og:description': 'Source-owned articles.',
      'og:url': 'https://example.com/blog',
      'og:site_name': siteConfig.name,
      'og:image': 'https://example.com/og/default.png',
      'og:image:width': '1200',
      'og:image:height': '630',
      'og:image:alt': 'Blog',
      'og:locale': siteConfig.locale,
      'og:type': 'website',
      'twitter:card': 'summary_large_image',
      'twitter:title': 'Blog',
      'twitter:description': 'Source-owned articles.',
      'twitter:image': 'https://example.com/og/default.png',
      robots: 'index, follow',
    });
  });

  test("preserves descriptive metadata for a file-based social image", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://example.com";

    const metadata = createPublicMetadata({
      title: "Blog",
      description: "Source-owned articles.",
      path: "/blog",
      image: null,
    });

    expect(metadata.links).toEqual([{ rel: 'canonical', href: 'https://example.com/blog' }]);
    const values = headValues(metadata.meta);
    expect(values).toMatchObject({
      description: "Source-owned articles.",
      'og:title': 'Blog',
      'og:description': 'Source-owned articles.',
      'og:type': 'website',
      'twitter:card': 'summary_large_image',
      'twitter:title': 'Blog',
      'twitter:description': 'Source-owned articles.',
    });
    expect(Object.keys(values).some(key => key.startsWith('og:image') || key.startsWith('twitter:image'))).toBe(false);
  });

  test("noindex metadata creates no canonical owner", () => {
    const metadata = createNoIndexMetadata("Dashboard", "Manage your account.");

    expect(metadata).toEqual({
      meta: [
        { title: siteConfig.titleTemplate.replace('%s', 'Dashboard') },
        { name: 'description', content: 'Manage your account.' },
        { name: 'robots', content: 'noindex, nofollow' },
      ],
    });
  });
});
