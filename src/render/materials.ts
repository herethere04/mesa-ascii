import * as THREE from 'three';
import { MAT } from './glyphs';

// Todos os materiais da cena escrevem DUAS saídas (MRT):
//  - location 0: cor iluminada normal
//  - location 1: gInfo = (normal.xy, flags do chão, id do material)
// O passe ASCII usa gInfo para escolher o "alfabeto" de cada superfície.

const NOISE = /* glsl */ `
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<4;i++){ s+=a*vnoise(p); p*=2.03; a*=0.5; } return s; }
`;

export type Pattern = 'none' | 'noise' | 'blocks' | 'bricks' | 'planks' | 'bark' | 'rings' | 'scales';

export interface LitOpts {
  color: THREE.ColorRepresentation;
  mat: number;
  pattern?: Pattern;
  roughness?: number;
  metalness?: number;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  side?: THREE.Side;
  flatShading?: boolean;
}

function inject(shader: THREE.WebGLProgramParametersWithUniforms, matId: number, pattern: Pattern, hasNormal: boolean, flag: { value: number }) {
  shader.uniforms.uMatId = { value: matId };
  shader.uniforms.uObjFlag = flag; // 128 = criatura (o passe ASCII dá destaque)
  shader.vertexShader = shader.vertexShader
    .replace('void main() {', 'varying vec3 vWPos;\nvoid main() {')
    .replace('#include <project_vertex>', `#include <project_vertex>
      #ifdef USE_INSTANCING
        vWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
      #else
        vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
      #endif`);
  const patternCode: Record<Pattern, string> = {
    none: '',
    noise: 'diffuseColor.rgb *= 0.75 + 0.5 * fbm(vWPos.xz * 2.0 + vWPos.y);',
    blocks: `{ vec3 q = vWPos * vec3(2.2, 3.0, 2.2); float row = floor(q.y);
      vec2 bq = vec2(q.x + q.z + row * 0.5, q.y); vec2 fq = fract(bq);
      float mortar = smoothstep(0.0, 0.08, fq.x) * smoothstep(0.0, 0.1, fq.y) * smoothstep(1.0, 0.92, fq.x);
      diffuseColor.rgb *= (0.35 + 0.65 * mortar) * (0.7 + 0.6 * h21(floor(bq)));
      diffuseColor.rgb *= 0.8 + 0.4 * fbm(vWPos.xz * 3.0 + vWPos.y * 2.0); }`,
    bricks: '',
    planks: `{ float f = fract(vWPos.x * 3.0); diffuseColor.rgb *= (0.5 + 0.5 * smoothstep(0.0, 0.12, f)) * (0.8 + 0.4 * h21(vec2(floor(vWPos.x * 3.0), 0.0))); }`,
    bark: 'diffuseColor.rgb *= 0.6 + 0.6 * vnoise(vec2(atan(vWPos.x, vWPos.z) * 6.0, vWPos.y * 14.0));',
    rings: `{ vec2 q = vec2(atan(vWPos.x - floor(vWPos.x), vWPos.z - floor(vWPos.z)) * 3.0, vWPos.y * 28.0);
      diffuseColor.rgb *= 0.55 + 0.7 * step(0.35, fract(q.y + 0.5 * step(0.5, fract(q.x))));}`,
    scales: 'diffuseColor.rgb *= 0.7 + 0.5 * step(0.5, fract(vWPos.y * 18.0 + 0.5 * step(0.5, fract(vWPos.x * 9.0))));',
  };
  shader.fragmentShader = shader.fragmentShader
    .replace('void main() {', `layout(location = 1) out highp vec4 gInfo;\nuniform float uMatId;\nuniform float uObjFlag;\nvarying vec3 vWPos;\n${NOISE}\nvoid main() {`)
    .replace('#include <color_fragment>', `#include <color_fragment>\n${patternCode[pattern]}`)
    .replace('#include <dithering_fragment>', `#include <dithering_fragment>
      gInfo = vec4(${hasNormal ? 'normal.xy' : 'vec2(0.0, 1.0)'}, uObjFlag, uMatId);`);
}

/** Material iluminado (PBR) que também escreve o id do material. */
export function lit(o: LitOpts): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color: o.color,
    roughness: o.roughness ?? 0.85,
    metalness: o.metalness ?? 0,
    emissive: o.emissive ?? 0x000000,
    emissiveIntensity: o.emissiveIntensity ?? 1,
    side: o.side ?? THREE.FrontSide,
    flatShading: o.flatShading ?? false,
  });
  const pattern = o.pattern ?? 'none';
  const flag = { value: 0 };
  m.userData.objFlag = flag;
  m.onBeforeCompile = (sh) => inject(sh, o.mat, pattern, true, flag);
  m.customProgramCacheKey = () => `lit-${pattern}`;
  m.userData.matId = o.mat;
  m.userData.baseEmissive = new THREE.Color(o.emissive ?? 0x000000);
  return m;
}

/** Material sem luz (fogo, brilhos). */
export function glow(color: THREE.ColorRepresentation, mat: number = MAT.fire, opacity = 1): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
  const flag = { value: 0 };
  m.userData.objFlag = flag;
  m.onBeforeCompile = (sh) => inject(sh, mat, 'none', false, flag);
  m.customProgramCacheKey = () => 'glow';
  m.userData.matId = mat;
  return m;
}

// ---------------------------------------------------------------- chão

export const TILE_INDEX: Record<string, number> = { ' ': 0, g: 1, d: 2, s: 3, w: 4, b: 5, '#': 6 };

export interface GroundUniforms {
  tTiles: { value: THREE.DataTexture };
  tOverlay: { value: THREE.DataTexture };
  uMapSize: { value: THREE.Vector2 };
  uTime: { value: number };
  uDungeon: { value: number };
}

export function groundMaterial(u: GroundUniforms): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'varying vec3 vWPos;\nvoid main() {')
      .replace('#include <project_vertex>', '#include <project_vertex>\n vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', `layout(location = 1) out highp vec4 gInfo;
        uniform sampler2D tTiles; uniform sampler2D tOverlay; uniform vec2 uMapSize; uniform float uTime; uniform float uDungeon;
        varying vec3 vWPos;
        ${NOISE}
        float gMat; float gFlags;
        float tileAt(vec2 p){ ivec2 c = clamp(ivec2(floor(p)), ivec2(0), ivec2(uMapSize) - 1);
          if (p.x < 0.0 || p.y < 0.0 || p.x >= uMapSize.x || p.y >= uMapSize.y) return 0.0;
          return floor(texelFetch(tTiles, c, 0).r * 255.0 + 0.5); }
        void main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec2 p = vWPos.xz;
          vec2 jit = (vec2(fbm(p * 1.3), fbm(p * 1.3 + 17.1)) - 0.5) * 0.55;
          float t = tileAt(p + jit);
          float tExact = tileAt(p);
          if (tExact < 0.5) discard;
          if (t < 0.5) t = tExact;
          float n = fbm(p * 0.9);
          float n2 = fbm(p * 4.0 + 3.0);
          vec3 c;
          if (t < 1.5) {        // grama
            c = mix(vec3(0.045, 0.10, 0.06), vec3(0.14, 0.25, 0.12), n) * (0.75 + 0.5 * n2);
            gMat = ${MAT.grass.toFixed(1)};
          } else if (t < 2.5) { // terra
            c = mix(vec3(0.085, 0.068, 0.05), vec3(0.18, 0.135, 0.085), n2);
            gMat = ${MAT.dirt.toFixed(1)};
          } else if (t < 3.5 || t > 5.5) { // piso de pedra (padrão em losango, como nos vídeos)
            vec2 q = p * 2.0;
            vec2 r = vec2(q.x + q.y, q.x - q.y) * 0.7071;
            vec2 fr = fract(r);
            float edge = min(min(fr.x, 1.0 - fr.x), min(fr.y, 1.0 - fr.y));
            float cell = h21(floor(r));
            vec3 warm = mix(vec3(0.30, 0.22, 0.15), vec3(0.42, 0.30, 0.20), cell);
            vec3 cold = mix(vec3(0.20, 0.20, 0.22), vec3(0.30, 0.30, 0.33), cell);
            c = mix(cold, warm, uDungeon) * (0.35 + 0.65 * smoothstep(0.0, 0.09, edge)) * (0.8 + 0.4 * n2);
            if (t > 5.5) c *= 0.4;
            gMat = ${MAT.floor.toFixed(1)};
          } else if (t < 4.5) { // água
            float w = sin(p.x * 3.0 + uTime * 1.3 + n * 6.0) * 0.5 + 0.5;
            c = mix(vec3(0.02, 0.06, 0.12), vec3(0.08, 0.20, 0.32), w * n2);
            gMat = ${MAT.water.toFixed(1)};
          } else {              // ponte de madeira
            float f = fract(p.y * 3.0);
            c = vec3(0.30, 0.20, 0.11) * (0.45 + 0.55 * smoothstep(0.0, 0.12, f)) * (0.8 + 0.4 * h21(vec2(0.0, floor(p.y * 3.0))));
            gMat = ${MAT.wood.toFixed(1)};
          }
          diffuseColor.rgb = c;
          // sobreposições (alcance, cursor, caminho, alvo) + bit 64 = "é chão"
          vec4 ov = texelFetch(tOverlay, clamp(ivec2(floor(p)), ivec2(0), ivec2(uMapSize) - 1), 0);
          gFlags = 64.0 + step(0.5, ov.r) * 4.0 + step(0.5, ov.g) * 8.0 + step(0.5, ov.b) * 16.0 + step(0.5, ov.a) * 32.0;
        }`)
      // no chão, rg guarda a posição dentro do quadrado: o passe ASCII acha as linhas da grade exatamente
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gInfo = vec4(fract(vWPos.x), fract(vWPos.z), gFlags, gMat);');
  };
  m.customProgramCacheKey = () => 'ground';
  return m;
}
