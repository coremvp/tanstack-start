import { siteConfig } from "@/config/site.config";
import { getBaseUrl } from "@/lib/env";

type PublicMetadataOptions = {
  title: string;
  description: string;
  path: string;
  image?: string | null;
  absoluteTitle?: boolean;
};

export function getSiteOrigin(): string {
  return new URL(getBaseUrl()).origin;
}

export function getAbsoluteUrl(path: string): string {
  return new URL(path, `${getSiteOrigin()}/`).toString();
}

export function getSocialImageUrl(image?: string): string {
  return getAbsoluteUrl(image ?? siteConfig.socialImage.path);
}

export function createPublicMetadata({
  title,
  description,
  path,
  image,
  absoluteTitle = false,
}: PublicMetadataOptions) {
  const url = getAbsoluteUrl(path);
  const imageUrl = image === null ? null : getSocialImageUrl(image);

  return {
    meta: [
      { title: absoluteTitle ? title : siteConfig.titleTemplate.replace('%s', title) },
      { name: 'description', content: description },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:url', content: url },
      { property: 'og:site_name', content: siteConfig.name },
      { property: 'og:locale', content: siteConfig.locale },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: title },
      { name: 'twitter:description', content: description },
      { name: 'robots', content: 'index, follow' },
      ...(imageUrl ? [
        { property: 'og:image', content: imageUrl },
        { property: 'og:image:width', content: String(siteConfig.socialImage.width) },
        { property: 'og:image:height', content: String(siteConfig.socialImage.height) },
        { property: 'og:image:alt', content: title },
        { name: 'twitter:image', content: imageUrl },
      ] : []),
    ],
    links: [{ rel: 'canonical', href: url }],
  };
}

export function createNoIndexMetadata(
  title: string,
  description?: string,
){
  return {
    meta: [
      { title: siteConfig.titleTemplate.replace('%s', title) },
      ...(description ? [{ name: 'description', content: description }] : []),
      { name: 'robots', content: 'noindex, nofollow' },
    ],
  };
}
