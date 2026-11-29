import type { ComponentType } from "react";

import { BuildYourFirstFeatureArtwork } from "./build-your-first-feature";
import {
  DefaultBlogArtworkComposition,
  type BlogArtworkCompositionProps,
} from "./default";
import { FromStarterToProductArtwork } from "./from-starter-to-product";
import { SeoBeforeYouShipArtwork } from "./seo-before-you-ship";

const articleCompositions: Record<
  string,
  ComponentType<BlogArtworkCompositionProps>
> = {
  "build-your-first-feature": BuildYourFirstFeatureArtwork,
  "from-starter-to-product": FromStarterToProductArtwork,
  "seo-before-you-ship": SeoBeforeYouShipArtwork,
};

const articleBackgrounds: Record<string, string> = {
  "from-starter-to-product": "/blog/backgrounds/graphite-glow.jpg",
  "build-your-first-feature": "/blog/backgrounds/ember-coral.jpg",
  "seo-before-you-ship": "/blog/backgrounds/electric-violet.jpg",
};

export function getBlogBackground(slug?: string) {
  return (
    (slug && articleBackgrounds[slug]) || "/blog/backgrounds/graphite-glow.jpg"
  );
}

export function getBlogArtworkCompositionComponent(slug?: string) {
  return (slug && articleCompositions[slug]) || DefaultBlogArtworkComposition;
}

export function getBlogCardComposition(
  slug: string | undefined,
  title: string,
) {
  const Composition = getBlogArtworkCompositionComponent(slug);

  return (
    <Composition
      title={title}
      format="card"
      background={getBlogBackground(slug)}
    />
  );
}

export function getBlogOpenGraphComposition(
  slug: string | undefined,
  title: string,
  background = getBlogBackground(slug),
) {
  const Composition = getBlogArtworkCompositionComponent(slug);

  return <Composition title={title} format="social" background={background} />;
}
