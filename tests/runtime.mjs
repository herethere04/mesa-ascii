import { readFile } from 'node:fs/promises';
import { build } from 'vite';
await build({ configFile: false, logLevel: 'error', build: {
  target: 'esnext', lib: { entry: 'tests/engine.ts', formats: ['es'], fileName: () => 'engine.mjs' },
  outDir: 'node_modules/.mesa-tests', emptyOutDir: false, minify: false
} });
// Armazenamento e temporizadores isolados para não tocar nas campanhas do usuário.
const storage = new Map();
Object.defineProperty(globalThis, 'localStorage', { value: {
  getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v), removeItem: k => storage.delete(k)
} });
const session = new Map();
Object.defineProperty(globalThis, 'sessionStorage', { value: {
  getItem: k => session.get(k) ?? null, setItem: (k,v) => session.set(k,v), removeItem: k => session.delete(k)
} });
globalThis.window = Object.assign(new EventTarget(), { setInterval, setTimeout, clearInterval, clearTimeout });
const engine = await import('../node_modules/.mesa-tests/engine.mjs');
const { instance } = await WebAssembly.instantiate(await readFile('src/rust/mesa_core.wasm'), {});
export {engine, instance};
