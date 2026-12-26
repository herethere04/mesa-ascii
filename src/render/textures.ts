import * as THREE from 'three';
import { core } from '../rust/core';
import { reliefReady } from './relief';
import { loading as progress } from './loading';
import type { TexJob, TexReply, TexRequest } from './texWorker';

// Texturas reais (Poly Haven, CC0) dos pisos e paredes, em duas pilhas de camadas:
//  - cor (1024 px, sRGB)
//  - relevo + aspereza (512 px): R/G = normal nas coordenadas da textura (R = +u, G = +v),
//    B = aspereza, A = altura (0 = fundo das juntas, 1 = topo), gerada pelo núcleo em Rust
//    a partir das normais e da cor (rust/src/relief.rs). Sem o núcleo, A = 1 (plano).
// Uma pilha só por tipo de mapa: o shader do chão lê qualquer piso com um único sampler.
// Enquanto carregam, o chão usa as cores procedurais (uTex = 0).

const FILES = import.meta.glob('../assets/tex/*.jpg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** Ordem das camadas (o shader do chão usa estes índices). */
export const LAYERS = ['sparse_grass', 'brown_mud_leaves_01', 'forest_ground_04', 'mossy_cobblestone', 'monastery_stone_floor', 'dark_wooden_planks', 'mossy_stone_wall'] as const;
export const LAYER = { grass: 0, mud: 1, dirt: 2, cobble: 3, flags: 4, planks: 5, wall: 6 } as const;

const urlOf = (name: string) => Object.entries(FILES).find(([k]) => k.endsWith(`/${name}.jpg`))?.[1];

function blank(size: number, layers: number, srgb: boolean) {
  const t = new THREE.DataArrayTexture(new Uint8Array(size * size * layers * 4).fill(128), size, size, layers);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

export interface TexSet {
  color: { value: THREE.DataArrayTexture };
  normal: { value: THREE.DataArrayTexture };
  ready: { value: number };
}

let shared: TexSet | null = null;
let loading: Promise<boolean> | null = null;

async function readPixels(url: string, size: number): Promise<Uint8ClampedArray> {
  const blob = await (await fetch(url)).blob();
  const bmp = await createImageBitmap(blob);
  const cv = document.createElement('canvas');
  cv.width = size; cv.height = size;
  const ctx = cv.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0, size, size);
  bmp.close?.();
  const data = ctx.getImageData(0, 0, size, size).data;
  bump('tex');
  return data;
}

/** Soma um passo numa etapa da tela de carregamento. */
function bump(k: 'tex' | 'relief') {
  progress.set((s) => ({ [k]: [s[k][0] + 1, s[k][1]] as [number, number] }));
}

/**
 * Camadas decodificadas e com altura, preparadas num Worker (texWorker.ts): a thread principal
 * fica livre para o menu responder. Devolve false se o Worker não existir ou falhar (aí a
 * carga cai no caminho antigo, nesta thread).
 */
function viaWorker(color: Uint8Array, normal: Uint8Array, C: number, N: number): Promise<boolean> {
  const jobs: TexJob[] = [];
  for (const [i, name] of LAYERS.entries()) {
    const cu = urlOf(`${name}_c`), nu = urlOf(`${name}_n`);
    if (!cu || !nu) return Promise.reject(new Error(`textura ausente: ${name}`));
    // o Worker roda em outro endereço base: manda a URL completa
    jobs.push({ i, color: new URL(cu, location.href).href, normal: new URL(nu, location.href).href });
  }
  return runWorker(jobs, color, normal, C, N, bump);
}

/** Roda os trabalhos no Worker; a camada sai na posição do trabalho na lista. */
export function runWorker(jobs: TexJob[], color: Uint8Array, normal: Uint8Array, C: number, N: number, step: (k: 'tex' | 'relief') => void): Promise<boolean> {
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return Promise.resolve(false);
  return new Promise<boolean>((ok) => {
    let w: Worker;
    try {
      w = new Worker(new URL('./texWorker.ts', import.meta.url), { type: 'module' });
    } catch { ok(false); return; }
    let left = jobs.length;
    const fail = () => { w.terminate(); ok(false); };
    w.onerror = fail;
    w.onmessageerror = fail;
    w.onmessage = (e: MessageEvent<TexReply>) => {
      const m = e.data;
      if (m.k === 'img') { step('tex'); return; }
      if (m.k === 'error') { console.warn('worker das texturas falhou', m.message); fail(); return; }
      const nl = new Uint8Array(m.normal);
      if (!m.heights) heightLayer(m.i, nl, new Uint8Array(m.color), N, C);
      const at = jobs.findIndex((j) => j.i === m.i);
      normal.set(nl, at * N * N * 4);
      color.set(new Uint8Array(m.color), at * C * C * 4);
      if (core) step('relief');
      if (--left === 0) { w.terminate(); ok(true); }
    };
    const req: TexRequest = { jobs, C, N, rust: !!core };
    w.postMessage(req);
  });
}

async function build(gl: THREE.WebGLRenderer, set: TexSet) {
  const n = LAYERS.length;
  const C = 1024, N = 512;
  const color = new Uint8Array(C * C * 4 * n);
  const normal = new Uint8Array(N * N * 4 * n);
  progress.set({ tex: [0, 2 * n], relief: [0, core ? n : 0] });
  if (!(await viaWorker(color, normal, C, N))) {
    progress.set({ tex: [0, 2 * n], relief: [0, core ? n : 0] });
    await Promise.all(LAYERS.map(async (name, i) => {
      const cu = urlOf(`${name}_c`), nu = urlOf(`${name}_n`);
      if (!cu || !nu) throw new Error(`textura ausente: ${name}`);
      const [c, nr] = await Promise.all([readPixels(cu, C), readPixels(nu, N)]);
      color.set(c, i * C * C * 4);
      normal.set(nr, i * N * N * 4);
    }));
    await heightMaps(normal, color, n, N, C);
  }
  const aniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
  const make = (data: Uint8Array, size: number, srgb: boolean) => {
    const t = new THREE.DataArrayTexture(data, size, size, n);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = aniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  set.color.value.dispose();
  set.normal.value.dispose();
  set.color.value = make(color, C, true);
  set.normal.value = make(normal, N, false);
  // envia já para a GPU (a cena ainda pode estar coberta): sem isso o envio cai no primeiro quadro
  gl.initTexture(set.color.value);
  gl.initTexture(set.normal.value);
  set.ready.value = 1;
  if (core) reliefReady();
}

/** Altura de uma camada no alfa do mapa de normais (Rust); sem o núcleo, só inverte o verde. */
export function heightLayer(i: number, nl: Uint8Array, cl: Uint8Array, N: number, C: number) {
  const nb = N * N * 4, cb = C * C * 4;
  if (!core) {
    for (let k = 1; k < nb; k += 4) nl[k] = 255 - nl[k];
    return;
  }
  const ptr = core.relief_bytes(nb + cb);
  const mem = new Uint8Array(core.memory.buffer, ptr, nb + cb);
  mem.set(nl, 0);
  mem.set(cl, nb);
  core.relief_height(i, N, C);
  nl.set(new Uint8Array(core.memory.buffer, core.relief_bytes(nb + cb), nb));
}

/**
 * Altura de cada camada no alfa do mapa de normais (Rust), nesta thread (caminho sem Worker).
 * Uma camada por vez, com uma pausa entre elas para não travar a tela.
 */
async function heightMaps(normal: Uint8Array, color: Uint8Array, n: number, N: number, C: number) {
  const nb = N * N * 4, cb = C * C * 4;
  for (let i = 0; i < n; i++) {
    heightLayer(i, normal.subarray(i * nb, (i + 1) * nb), color.subarray(i * cb, (i + 1) * cb), N, C);
    if (core) bump('relief');
    await new Promise((ok) => setTimeout(ok, 0));
  }
}

/** Texturas compartilhadas por todas as cenas (carregam uma vez só). */
export function worldTextures(gl: THREE.WebGLRenderer): TexSet {
  if (!shared) {
    shared = {
      color: { value: blank(1, LAYERS.length, true) },
      normal: { value: blank(1, LAYERS.length, false) },
      ready: { value: 0 },
    };
  }
  if (!loading) {
    const set = shared;
    // rede ruim: tenta de novo algumas vezes antes de ficar com as cores procedurais
    const attempt = (n: number): Promise<boolean> => build(gl, set).then(() => true).catch((e) => {
      console.warn(`texturas do chão não carregaram (tentativa ${n})`, e);
      return n < 3 ? new Promise<boolean>((ok) => setTimeout(() => ok(attempt(n + 1)), 1500 * n)) : false;
    });
    loading = attempt(1);
  }
  return shared;
}

/** Conjunto compartilhado, se o Renderer já o criou (objetos de cena usam a pedra da parede). */
export const sharedTextures = (): TexSet | null => shared;

/** Resolve quando as texturas reais estão prontas (true) ou desistiram (false). */
export const texturesLoaded = (): Promise<boolean> => loading ?? Promise.resolve(false);

/** GLSL comum: lê cor e relevo de uma camada e devolve a normal no mundo (chão: +y). */
export const TEX_GLSL = /* glsl */ `
  uniform highp sampler2DArray tColorArr;
  uniform highp sampler2DArray tNormArr;
  uniform float uTex;
  vec3 texColor(vec2 uv, float layer){ return texture(tColorArr, vec3(uv, layer)).rgb; }
  // xy da normal (x = +u, y = +v) e aspereza no b
  vec3 texNR(vec2 uv, float layer){ vec3 s = texture(tNormArr, vec3(uv, layer)).rgb; return vec3(s.xy * 2.0 - 1.0, s.b); }
  // as mesmas leituras com as derivadas do uv original (uv deslocado pelo relevo)
  vec3 texColorD(vec2 uv, float layer, vec2 dx, vec2 dy){ return textureGrad(tColorArr, vec3(uv, layer), dx, dy).rgb; }
  vec3 texNRD(vec2 uv, float layer, vec2 dx, vec2 dy){ vec3 s = textureGrad(tNormArr, vec3(uv, layer), dx, dy).rgb; return vec3(s.xy * 2.0 - 1.0, s.b); }
  #ifdef RELIEF
  vec3 texColorG(vec2 uv, float layer, vec2 dx, vec2 dy){ return texColorD(uv, layer, dx, dy); }
  vec3 texNRG(vec2 uv, float layer, vec2 dx, vec2 dy){ return texNRD(uv, layer, dx, dy); }
  float texH(vec2 uv, float layer, vec2 dx, vec2 dy){ return textureGrad(tNormArr, vec3(uv, layer), dx, dy).a; }
  #else
  // relevo desligado (nível 0): o uv não se desloca e a leitura comum dá o mesmo resultado;
  // no desenho por software o textureGrad custa bem mais (~30% do quadro nesta cena)
  vec3 texColorG(vec2 uv, float layer, vec2 dx, vec2 dy){ return texture(tColorArr, vec3(uv, layer)).rgb; }
  vec3 texNRG(vec2 uv, float layer, vec2 dx, vec2 dy){ vec3 s = texture(tNormArr, vec3(uv, layer)).rgb; return vec3(s.xy * 2.0 - 1.0, s.b); }
  #endif
`;
