import '@tanstack/react-start/server-only';
import { Resvg } from '@resvg/resvg-wasm';
import { useStorage as storage } from 'nitro/storage';
import { initializeRenderer, renderSvg } from '@/lib/social-image-renderer';

import {
  getBlogBackground,
  getBlogOpenGraphComposition,
} from "@/components/blog/open-graph/registry";

export const blogSocialImageSize = {
  width: 1200,
  height: 630,
};

export const blogSocialImageContentType = "image/png";

let geistFont: Promise<Buffer> | undefined;
let rendererReady: Promise<void> | undefined;

function getGeistFont() {
  geistFont ??= storage('assets:og-fonts').getItemRaw<Buffer>('Geist-SemiBold.ttf')
    .then(font => {
      if (!font) throw new Error('The bundled Geist social-image font is missing.');
      return Buffer.from(font);
    });

  return geistFont;
}

export async function createBlogSocialImage(title: string, slug?: string) {
  rendererReady ??= initializeRenderer();
  const [geist, background] = await Promise.all([
    getGeistFont(),
    storage('assets:og-backgrounds').getItemRaw<Buffer>(getBlogBackground(slug).split('/').at(-1)!),
    rendererReady,
  ]);
  if (!background) throw new Error('The bundled social-image background is missing.');

  const svg = await renderSvg(
    getBlogOpenGraphComposition(
      slug,
      title,
      `data:image/jpeg;base64,${Buffer.from(background).toString("base64")}`,
    ),
    {
      ...blogSocialImageSize,
      fonts: [
        {
          name: "Geist",
          data: geist,
          style: "normal",
          weight: 600,
        },
      ],
    },
  );
  const renderer = new Resvg(svg, { fitTo: { mode: 'width', value: blogSocialImageSize.width } });
  try {
    const image = renderer.render();
    try {
      return new Response(new Uint8Array(image.asPng()), { headers: {
        'Content-Type': blogSocialImageContentType,
        'Cache-Control': process.env.NODE_ENV === 'development'
          ? 'no-cache, no-store' : 'public, max-age=0, must-revalidate',
      } });
    } finally {
      image.free();
    }
  } finally {
    renderer.free();
  }
}
