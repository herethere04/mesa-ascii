import * as THREE from 'three';

// Texturas reais (Poly Haven, CC0) dos pisos e paredes, em duas pilhas de camadas:
//  - cor (1024 px, sRGB)
//  - relevo + aspereza (512 px): R/G = normal (convenção GL), B = aspereza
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

/** Resolve quando as texturas reais estão prontas (true) ou desistiram (false). */
export const texturesLoaded = (): Promise<boolean> => loading ?? Promise.resolve(false);

/** GLSL comum: lê cor e relevo de uma camada e devolve a normal no mundo (chão: +y). */
export const TEX_GLSL = /* glsl */ `
  uniform highp sampler2DArray tColorArr;
  uniform highp sampler2DArray tNormArr;
  uniform float uTex;
  vec3 texColor(vec2 uv, float layer){ return texture(tColorArr, vec3(uv, layer)).rgb; }
  // xy da normal (convenção GL) e aspereza no b
  vec3 texNR(vec2 uv, float layer){ vec3 s = texture(tNormArr, vec3(uv, layer)).rgb; return vec3(s.xy * 2.0 - 1.0, s.b); }
`;
