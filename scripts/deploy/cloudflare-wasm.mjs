// Emscripten normally compiles tiny callback trampolines at runtime. Workers
// require every Wasm module to be compiled during the build instead.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const directory = '.cloudflare/wasm-functions';
const source = await readFile('node_modules/harfbuzzjs/hbjs.js', 'utf8');
const signatures = [...new Set([...source.matchAll(/,\s*'([vifdjpe]+)'\s*\)/g)].map(match => match[1]))].sort();
if (!signatures.length) throw new Error('No HarfBuzz callback signatures found.');
const codes = { i: 127, p: 127, j: 126, f: 125, d: 124, e: 111 };
function pack(values) {
  if (values.length >= 128) throw new Error('Unexpected HarfBuzz callback size.');
  return [values.length, ...values];
}
await mkdir(directory, { recursive: true });
const imports = [];
for (const signature of signatures) {
  const params = [...signature.slice(1)].map(type => codes[type]);
  const returns = signature[0] === 'v' ? [] : [codes[signature[0]]];
  const bytes = new Uint8Array([
    0, 97, 115, 109, 1, 0, 0, 0,
    1, ...pack([1, 96, ...pack(params), ...pack(returns)]),
    2, 7, 1, 1, 101, 1, 102, 0, 0,
    7, 5, 1, 1, 102, 0, 0,
  ]);
  // Validate the generated module before it can enter the deployment artifact.
  new WebAssembly.Module(bytes);
  await writeFile(join(directory, signature + '.wasm'), bytes);
  imports.push(`import ${signature} from './${signature}.wasm';`);
}
await writeFile(join(directory, 'functions.mjs'), imports.join('\n') + '\nexport const functions = { ' + signatures.join(', ') + ' };\n');
console.log(`Prepared ${signatures.length} compiled HarfBuzz callback modules.`);
