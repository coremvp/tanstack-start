// HarfBuzz's stock loader assumes Node files or a browser Worker location.
// Workers supply a compiled module, so no filesystem or runtime compilation is needed.
import createHarfBuzz from '../../node_modules/harfbuzzjs/hb.js';
import wrapHarfBuzz from '../../node_modules/harfbuzzjs/hbjs.js';
import wasm from 'harfbuzzjs/hb.wasm';
import { functions } from '../../.cloudflare/wasm-functions/functions.mjs';

export default createHarfBuzz({
  workerFunction(func, signature) {
    const module = functions[signature];
    if (!module) throw new Error('Unsupported HarfBuzz callback signature.');
    return new WebAssembly.Instance(module, { e: { f: func } }).exports.f;
  },
  instantiateWasm(imports, receive) {
    const instance = new WebAssembly.Instance(wasm, imports);
    receive(instance, wasm);
    return instance.exports;
  },
}).then(wrapHarfBuzz);
