import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import rsc from '@vitejs/plugin-rsc';
import mdx from 'fumadocs-mdx/vite';
import { nitro } from 'nitro/vite';
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

import * as sourceConfig from './source.config.ts';

const isCloudflare = process.env.NITRO_PRESET === 'cloudflare_module';
const hyperdriveId = process.env.CLOUDFLARE_HYPERDRIVE_ID?.trim() ?? '';
// CLOUDFLARE_WORKER_NAME deploys the same build to another Worker, such as Test.
const workerName = process.env.CLOUDFLARE_WORKER_NAME?.trim() || 'app';
export default defineConfig({
  envPrefix: ['NEXT_PUBLIC_'],
  define: { 'import.meta.env.CLOUDFLARE_WORKER': JSON.stringify(isCloudflare) },
  // A hosted Worker build receives its selected configuration from the process.
  envDir: isCloudflare ? false : undefined,
  resolve: {
    tsconfigPaths: true,
    alias: isCloudflare
      ? [
          { find: /^pino$/, replacement: 'pino/browser.js' },
          { find: '@/lib/db/worker-database.node', replacement: fileURLToPath(new URL('./src/lib/db/worker-database.cloudflare.ts', import.meta.url)) },
          { find: '@/lib/social-image-renderer', replacement: fileURLToPath(new URL('./src/lib/social-image-renderer.cloudflare.ts', import.meta.url)) },
          { find: /^postgres$/, replacement: fileURLToPath(new URL('./node_modules/postgres/cf/src/index.js', import.meta.url)) },
        ]
      : [],
  },
  environments: {
    // RSC package proxies introduce this link after the initial dependency scan.
    // Prebundle it with the client graph so first Docs navigation keeps one
    // optimizer generation for React and its renderer.
    client: { optimizeDeps: { include: ['fumadocs-core/link'] } },
    ssr: {
      resolve: { external: ['satori', '@resvg/resvg-wasm'] },
      ...(isCloudflare ? { build: { rolldownOptions: { external: [/^cloudflare:/, /\.wasm$/] } } } : {}),
    },
    ...(isCloudflare ? {
      rsc: { build: { rolldownOptions: { external: [/^cloudflare:/, /\.wasm$/] } } },
    } : {}),
  },
  server: { port: 3000 },
  plugins: [
    mdx(sourceConfig),
    tailwindcss(),
    tanstackStart({
      rsc: { enabled: true },
      importProtection: { behavior: 'error' },
    }),
    rsc(),
    viteReact(),
    // Keep final server packaging together: vendor splitting can create a
    // circular import through generated CommonJS helpers across SSR/RSC.
    nitro({
      inlineDynamicImports: true,
      compatibilityDate: '2025-09-23',
      cloudflare: { wrangler: { name: workerName, ...(isCloudflare && hyperdriveId ? { hyperdrive: [{ binding: 'HYPERDRIVE', id: hyperdriveId }] } : {}) } },
      ...(isCloudflare ? {
        rollupConfig: { plugins: [{
          name: 'harfbuzz-worker-loader',
          transform(code: string, id: string) {
            if (id.replaceAll('\\', '/').endsWith('/harfbuzzjs/index.js')) {
              return `export { default } from ${JSON.stringify(fileURLToPath(new URL('./src/lib/harfbuzz.cloudflare.mjs', import.meta.url)))};`;
            }
            if (!id.replaceAll('\\', '/').endsWith('/harfbuzzjs/hb.js')) return;
            const callbacks = /var convertJsFunctionToWasm=\(func,sig\)=>\{[\s\S]*?\};var wasmTable;/;
            if (!callbacks.test(code)) throw new Error('HarfBuzz callback loader changed; review the Worker adapter.');
            return code
              .replace(callbacks, 'var convertJsFunctionToWasm=Module.workerFunction;var wasmTable;')
              .replace(/var ENVIRONMENT_IS_NODE=[^;]*;/, 'var ENVIRONMENT_IS_NODE=false;')
              .replace(/var ENVIRONMENT_IS_WORKER=[^;]*;/, 'var ENVIRONMENT_IS_WORKER=false;');
          },
        }] },
      } : {}),
      // Vercel's Bun installer setting must not switch the production runtime.
      vercel: { functions: { runtime: 'nodejs24.x' } },
      traceDeps: ['satori', 'harfbuzzjs*', '@resvg/resvg-wasm*'],
      serverAssets: [
        { baseName: 'og-fonts', dir: './src/assets/fonts' },
        { baseName: 'og-backgrounds', dir: './public/blog/backgrounds' },
      ],
    }),
  ],
});
