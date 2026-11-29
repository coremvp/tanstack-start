import '@tanstack/react-start/server-only';
import satori from 'satori';
import { initWasm } from '@resvg/resvg-wasm';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const requireFromHere = createRequire(import.meta.url);
export const renderSvg = satori;
export async function initializeRenderer() {
  await initWasm(await readFile(requireFromHere.resolve('@resvg/resvg-wasm/index_bg.wasm')));
}
