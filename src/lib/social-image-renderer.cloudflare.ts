import '@tanstack/react-start/server-only';
import satori, { init } from 'satori/standalone';
import yoga from 'satori/yoga.wasm';
import resvg from '@resvg/resvg-wasm/index_bg.wasm';
import { initWasm } from '@resvg/resvg-wasm';

export const renderSvg = satori;
export async function initializeRenderer() {
  await Promise.all([init(yoga), initWasm(resvg)]);
}
