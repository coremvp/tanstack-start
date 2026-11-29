// Adapt Nitro's completed Worker bundle to the cf CLI Build Output Specification.
// Only generated server modules and public assets enter the deployment artifact.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

const source = '.output/server';
const output = '.cloudflare/output/v0';
const worker = join(output, 'workers/default');
const config = JSON.parse(await readFile(join(source, 'wrangler.json'), 'utf8'));
const modules = {};
async function visit(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = join(directory, entry.name);
    if (entry.isDirectory()) await visit(file);
    else if (entry.isFile()) {
      const name = relative(source, file).replaceAll('\\', '/');
      if (name.endsWith('.mjs') || name.endsWith('.js')) modules[name] = { type: 'esm' };
      else if (name.endsWith('.wasm')) modules[name] = { type: 'wasm' };
    }
  }
}
await visit(source);
if (!modules[config.main]) throw new Error('Nitro Worker entrypoint is missing.');
await rm(output, { recursive: true, force: true });
await mkdir(join(worker, 'bundle'), { recursive: true });
for (const name of Object.keys(modules)) {
  const destination = join(worker, 'bundle', name);
  await mkdir(join(destination, '..'), { recursive: true });
  await cp(join(source, name), destination);
}
await cp('.output/public', join(worker, 'assets'), { recursive: true });
await writeFile(join(output, 'config.json'), JSON.stringify({ buildContext: { isPreview: false } }));
await writeFile(join(worker, 'worker.config.json'), JSON.stringify({
  name: config.name,
  compatibilityDate: config.compatibility_date,
  compatibilityFlags: config.compatibility_flags,
  workersDev: true,
  observability: { enabled: true, redactQueryString: true },
  env: { ASSETS: { type: 'assets' }, ...Object.fromEntries((config.hyperdrive ?? []).map(({ binding, id }) => [binding, { type: 'hyperdrive', id }])) },
  manifest: { type: 'complete', mainModule: config.main, modules },
}));
console.log(`Prepared ${Object.keys(modules).length} Worker modules and public assets for cf deploy --prebuilt.`);
