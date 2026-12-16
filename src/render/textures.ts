import * as THREE from 'three';
import { core } from '../rust/core';
import { reliefReady } from './relief';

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
  return ctx.getImageData(0, 0, size, size).data;
}

async function build(gl: THREE.WebGLRenderer, set: TexSet) {
  const n = LAYERS.length;
  const C = 1024, N = 512;
  const color = new Uint8Array(C * C * 4 * n);
  const normal = new Uint8Array(N * N * 4 * n);
  await Promise.all(LAYERS.map(async (name, i) => {
    const cu = urlOf(`${name}_c`), nu = urlOf(`${name}_n`);
    if (!cu || !nu) throw new Error(`textura ausente: ${name}`);
    const [c, nr] = await Promise.all([readPixels(cu, C), readPixels(nu, N)]);
    color.set(c, i * C * C * 4);
    normal.set(nr, i * N * N * 4);
  }));
  await heightMaps(normal, color, n, N, C);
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
  set.ready.value = 1;
  if (core) reliefReady();
}

/**
 * Altura de cada camada no alfa do mapa de normais (Rust). Uma camada por vez, com uma
 * pausa entre elas para não travar a tela. Sem o núcleo, só passa as normais da convenção
 * GL da imagem para a das coordenadas (as linhas descem: inverte o verde).
 */
async function heightMaps(normal: Uint8Array, color: Uint8Array, n: number, N: number, C: number) {
  const nb = N * N * 4, cb = C * C * 4;
  for (let i = 0; i < n; i++) {
    const nl = normal.subarray(i * nb, (i + 1) * nb);
    if (!core) {
      for (let k = 1; k < nb; k += 4) nl[k] = 255 - nl[k];
      continue;
    }
    const ptr = core.relief_bytes(nb + cb);
    const mem = new Uint8Array(core.memory.buffer, ptr, nb + cb);
    mem.set(nl, 0);
    mem.set(color.subarray(i * cb, (i + 1) * cb), nb);
    core.relief_height(i, N, C);
    nl.set(new Uint8Array(core.memory.buffer, core.relief_bytes(nb + cb), nb));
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
