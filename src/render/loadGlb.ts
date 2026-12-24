import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Baixa um `.gz` e devolve o conteúdo aberto. O GitHub Pages entrega o arquivo comprimido; o servidor
 * do Vite manda `Content-Encoding: gzip` e o navegador já abre sozinho. Os dois primeiros bytes dizem qual é.
 */
export async function fetchGzip(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Falha ao carregar ' + url);
  const raw = await response.arrayBuffer();
  const [a, b] = new Uint8Array(raw, 0, 2);
  if (a !== 0x1f || b !== 0x8b) return { bytes: raw, url: response.url };
  const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'));
  return { bytes: await new Response(stream).arrayBuffer(), url: response.url };
}

export async function loadGlb(loader: GLTFLoader, url: string) {
  const file = await fetchGzip(url);
  return loader.parseAsync(file.bytes, file.url.startsWith('data:') ? '' : new URL('.', file.url).href);
}
