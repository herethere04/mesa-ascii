import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export async function loadGlb(loader: GLTFLoader, url: string) {
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error('Falha ao carregar ' + url);
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  const bytes = await new Response(stream).arrayBuffer();
  return loader.parseAsync(bytes, response.url.startsWith('data:') ? '' : new URL('.', response.url).href);
}

