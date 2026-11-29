import { expect, test } from 'bun:test';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

// The deployment artifact must contain built code/assets, never local settings
// or stale code from a previous build. Exercise the actual packaging command.
test('Cloudflare packaging excludes settings and replaces stale output', async () => {
  const parent = resolve('tmp/tests');
  await mkdir(parent, { recursive: true });
  const root = await mkdtemp(join(parent, 'cloudflare-output-'));
  try {
    await mkdir(join(root, '.output/server/chunks'), { recursive: true });
    await mkdir(join(root, '.output/public'), { recursive: true });
    await mkdir(join(root, '.cloudflare/output/v0/workers/default/bundle'), { recursive: true });
    await writeFile(join(root, '.cloudflare/output/v0/workers/default/bundle/retired.mjs'), 'retired');
    await writeFile(join(root, '.output/server/index.mjs'), 'import yoga from "./chunks/renderer.wasm"; export default { fetch() { return new Response("current") } };');
    await writeFile(join(root, '.output/server/chunks/renderer.wasm'), new Uint8Array([0, 97, 115, 109]));
    await writeFile(join(root, '.output/server/wrangler.json'), JSON.stringify({ name: 'test-app', main: 'index.mjs', compatibility_date: '2025-09-23', compatibility_flags: ['nodejs_compat'], hyperdrive: [{ binding: 'HYPERDRIVE', id: '0123456789abcdef0123456789abcdef' }] }));
    await writeFile(join(root, '.output/server/private-settings.txt'), 'must not upload');
    await writeFile(join(root, '.output/public/asset.txt'), 'public asset');
    const result = Bun.spawnSync(['node', resolve('scripts/deploy/cloudflare-output.mjs')], { cwd: root });
    expect(result.exitCode).toBe(0);
    const worker = join(root, '.cloudflare/output/v0/workers/default');
    const config = JSON.parse(await readFile(join(worker, 'worker.config.json'), 'utf8'));
    expect(await readFile(join(worker, 'bundle', config.manifest.mainModule), 'utf8')).toContain('"current"');
    expect(config.env.HYPERDRIVE).toEqual({ type: 'hyperdrive', id: '0123456789abcdef0123456789abcdef' });
    expect(config.manifest.modules['chunks/renderer.wasm'].type).toBe('wasm');
    expect(await readFile(join(worker, 'bundle/index.mjs'), 'utf8')).toContain('from "./chunks/renderer.wasm"');
    expect(await readFile(join(worker, 'assets/asset.txt'), 'utf8')).toBe('public asset');
    expect(await Bun.file(join(worker, 'bundle/private-settings.txt')).exists()).toBe(false);
    expect(await Bun.file(join(worker, 'bundle/retired.mjs')).exists()).toBe(false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
