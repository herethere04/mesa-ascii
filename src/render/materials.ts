import * as THREE from 'three';
import { MAT } from './glyphs';
import { inside } from './dentro';
import { TEX_GLSL, type TexSet } from './textures';
import { reliefGLSL, reliefU, RELIEF_LIGHTS_GLSL, RELIEF_SOLID_GLSL, trackRelief } from './relief';

// Todos os materiais da cena escrevem DUAS saídas (MRT):
//  - location 0: cor iluminada normal
//  - location 1: gInfo = (normal.xy, flags do chão, id do material)
// O acabamento (post.ts) usa gInfo para desenhar a grade e as marcas no chão.
// Materiais transparentes escrevem gInfo com alfa 0: a mistura mantém o que estava embaixo.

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

function inject(shader: THREE.WebGLProgramParametersWithUniforms, matId: number, pattern: Pattern, hasNormal: boolean, flag: { value: number }, emit = 1, transparent = false, painted = false) {
  shader.uniforms.uMatId = { value: matId };
  shader.uniforms.uObjFlag = flag; // 128 = criatura
  if (hasNormal) inside(shader);
  // As texturas das peças giram com os ossos em vez de deslizarem sobre eles.
  shader.vertexShader = shader.vertexShader.replace('void main() {',
    'varying vec3 vLocal;\nvoid main() {\n vLocal = position;');
  const patternCode: Record<Pattern, string> = {
    none: '',
    noise: 'diffuseColor.rgb *= 0.75 + 0.5 * fbm(vLocal.xz * 2.0 + vLocal.y);',
    blocks: `{ vec3 q = vLocal * vec3(2.2, 3.0, 2.2); float row = floor(q.y);
      vec2 bq = vec2(q.x + q.z + row * 0.5, q.y); vec2 fq = fract(bq);
      float mortar = smoothstep(0.0, 0.08, fq.x) * smoothstep(0.0, 0.1, fq.y) * smoothstep(1.0, 0.92, fq.x);
      diffuseColor.rgb *= (0.35 + 0.65 * mortar) * (0.7 + 0.6 * h21(floor(bq)));
      diffuseColor.rgb *= 0.8 + 0.4 * fbm(vLocal.xz * 3.0 + vLocal.y * 2.0); }`,
    bricks: '',
    planks: `{ float f = fract(vLocal.x * 3.0); diffuseColor.rgb *= (0.5 + 0.5 * smoothstep(0.0, 0.12, f)) * (0.8 + 0.4 * h21(vec2(floor(vLocal.x * 3.0), 0.0))); }`,
    bark: 'diffuseColor.rgb *= 0.6 + 0.6 * vnoise(vec2(atan(vLocal.x, vLocal.z) * 6.0, vLocal.y * 14.0));',
    rings: `{
      vec2 st = vec2((vLocal.x + vLocal.z * 0.72) * 34., vLocal.y * 48.);
      float fade = 1. - smoothstep(0.35, 1.45, length(fwidth(st)));
      st.x += 0.5 * mod(floor(st.y), 2.);
      vec2 cell = fract(st) - 0.5;
      float link = 1. - smoothstep(0.035,0.16,abs(length(cell * vec2(1.,0.85)) - 0.34));
      diffuseColor.rgb *= mix(0.83,0.34 + link * (0.89 + cell.y),fade);
    }`,
    scales: 'diffuseColor.rgb *= 0.7 + 0.5 * step(0.5, fract(vLocal.y * 18.0 + 0.5 * step(0.5, fract(vLocal.x * 9.0))));',
  };
  shader.fragmentShader = shader.fragmentShader
    .replace('void main() {', `layout(location = 1) out highp vec4 gInfo;\nuniform float uMatId;\nuniform float uObjFlag;\nvarying vec3 vLocal;\n${NOISE}\nvoid main() {`)
    .replace('#include <color_fragment>', `#include <color_fragment>\n${patternCode[pattern]}`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      ${hasNormal && !painted ? `
        vec2 grainUV = vec2(vLocal.x + vLocal.z * 0.63, vLocal.y + vLocal.z * 0.29);
        float detail = 1. - smoothstep(0.003,0.022,length(fwidth(grainUV)));
        if (uMatId == ${MAT.plate}. || uMatId == ${MAT.gold}.) {
          float polish = vnoise(grainUV * vec2(170., 12.)) - 0.5;
          float patina = vnoise(grainUV * 18.) - 0.5;
          roughnessFactor = clamp(roughnessFactor + 0.17 * patina + 0.15 * polish * detail, 0.18, 0.76);
          diffuseColor.rgb *= 1. + patina * 0.22;
        } else if (uMatId == ${MAT.leather}.) {
          float pores = vnoise(grainUV * 140.);
          diffuseColor.rgb *= 1. + (pores - 0.5) * detail * 0.54;
          roughnessFactor = 0.58 + detail * (pores - 0.5) * 0.28;
        } else if (uMatId == ${MAT.cloth}. || uMatId == ${MAT.hair}. || uMatId == ${MAT.fur}.) {
          float threads = vnoise(grainUV * vec2(125., 14.));
          diffuseColor.rgb *= 1. + (threads - 0.5) * detail * 0.42;
        }` : ''}
    `)
    .replace('#include <opaque_fragment>', `
      ${painted ? 'outgoingLight = totalDiffuse + totalEmissiveRadiance + 0.06 * totalSpecular;' : hasNormal ? `
        // Reflexo rasante de fibras e luz de recorte nas miniaturas.
        if (uObjFlag >= 128.) {
          float edge = pow(1. - clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
          vec3 fabric = (uMatId == ${MAT.cloth}. || uMatId == ${MAT.fur}.) ? diffuseColor.rgb * 0.48 : vec3(0.);
          outgoingLight += (fabric + vec3(0.025,0.038,0.057)) * edge;
        }` : ''}
      #include <opaque_fragment>`)
    .replace('#include <dithering_fragment>', `#include <dithering_fragment>
      ${emit !== 1 ? `gl_FragColor.rgb *= ${emit.toFixed(2)};` : ''}
      gInfo = ${transparent ? 'vec4(0.0)' : `vec4(${hasNormal ? 'normal.xy' : 'vec2(0.0, 1.0)'}, uObjFlag, uMatId)`};`);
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

/** Adota um material PBR vindo de um modelo pronto (.glb): passa a escrever gInfo como os outros. */
export function adopt(m: THREE.MeshStandardMaterial, matId: number, painted = false): THREE.MeshStandardMaterial {
  const flag = { value: 0 };
  m.userData.objFlag = flag;
  m.userData.matId = matId;
  m.userData.baseEmissive = new THREE.Color(0x000000);
  m.onBeforeCompile = (sh) => inject(sh, matId, 'none', true, flag, 1, false, painted);
  m.customProgramCacheKey = () => (painted ? 'lit-painted' : 'lit-none'); // o shader muda com painted
  return m;
}

/** Material sem luz (fogo, brilhos). Sai mais forte que o branco: o bloom faz o halo. */
export function glow(color: THREE.ColorRepresentation, mat: number = MAT.fire, opacity = 1): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
  const flag = { value: 0 };
  m.userData.objFlag = flag;
  const tr = opacity < 1;
  m.onBeforeCompile = (sh) => inject(sh, mat, 'none', false, flag, 2.4, tr);
  m.customProgramCacheKey = () => (tr ? 'glow-t' : 'glow');
  m.userData.matId = mat;
  return m;
}

/**
 * Metal que emite luz: a peça continua com a textura, o relevo e o reflexo dela, e a luz sai do próprio desenho
 * (as partes claras brilham mais). `power` é a força, `contrast` o quanto as partes escuras ficam só metal e
 * `base` a luz que a peça inteira emite.
 */
export function radiant(m: THREE.MeshStandardMaterial, color: THREE.ColorRepresentation, power: number, contrast: number, base: number) {
  const light = { value: new THREE.Color(color) }, dose = { value: new THREE.Vector3(power, contrast, base) }, inner = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    inner(sh, r);
    sh.uniforms.uLight = light;
    sh.uniforms.uDose = dose;
    sh.fragmentShader = 'uniform vec3 uLight, uDose;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float shine = pow(dot(diffuseColor.rgb, vec3(.3, .55, .15)), uDose.y);
      vec3 bladeLight = mix(diffuseColor.rgb, uLight, .6) * shine * uDose.x + uLight * uDose.z;
      diffuseColor.rgb = .6 * pow(diffuseColor.rgb, vec3(1. + .25 * uDose.y)); // o que não brilha fica metal, na cor funda`)
      // somada depois do `totalEmissiveRadiance *= diffuseColor` das miniaturas
      .replace('#include <lights_fragment_begin>', 'totalEmissiveRadiance += bladeLight;\n#include <lights_fragment_begin>')
      .replace('0.06 * totalSpecular', '0.8 * totalSpecular'); // reflexo de metal, que as miniaturas pintadas quase não têm
  };
  m.customProgramCacheKey = () => 'metal-aceso';
  return m;
}

// ---------------------------------------------------------------- chão

/** Divisa suave entre os pisos da cidade: ruas em curva em vez de degraus. Nove casas votam, com peso pela distância. */
export const TOWN_TILE = `float gShare = 1.; // quanto os vizinhos concordam (perto da divisa cai)
float townTile(vec2 p) {
  vec2 c = floor(p) + 0.5, d = p - c;
  float s[8] = float[8](0., 0., 0., 0., 0., 0., 0., 0.), first = tileAt(c), all = 0.; bool same = true; gShare = 1.;
  for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) {
    vec2 o = vec2(float(i), float(j)), q = o - d; float t = tileAt(c + o);
    same = same && t == first;
    float w = exp(-1.25 * dot(q, q)); s[int(t)] += w; all += w;
  }
  if (same) return first;
  float best = 0., m = -1.;
  for (int k = 1; k < 8; k++) if (s[k] > m) { m = s[k]; best = float(k); }
  gShare = m / all;
  return best;
}`;

export const TILE_INDEX: Record<string, number> = { ' ': 0, g: 1, d: 2, s: 3, w: 4, b: 5, '#': 6 };


/** Cor das áreas de magia no chão, por tipo: índice de `zoneGlow`, gravado no canal alfa do tOverlay (16 por índice). 7 = mira. */
export const zoneTint = (spell: string, type = ''): number => /fogo/.test(type) || spell === 'wall_of_fire' ? 1 : /frio/.test(type) || /ice|sleet|fog|water/.test(spell) ? 2
  : /veneno|ácido/.test(type) || /web|entangle|plant|thorn|grease|stinking|spike|tentacle/.test(spell) ? 3 : /necr|psíq/.test(type) || /dark|hunger|silence/.test(spell) ? 4 : /radiante/.test(type) || /light|hallow|flame|truth/.test(spell) ? 5 : 6;
export const ZONE_GLSL = `vec3 zoneGlow(float a, vec2 p, float t) {
  float k = floor(a * 255. / 16. + .5);
  if (k < 1. || k > 7.) return vec3(0.);
  vec3 c = k < 1.5 ? vec3(1.,.32,.05) : k < 2.5 ? vec3(.35,.68,1.) : k < 3.5 ? vec3(.38,.8,.2) : k < 4.5 ? vec3(.55,.22,.9) : k < 5.5 ? vec3(1.,.8,.35) : k < 6.5 ? vec3(.6,.65,.85) : vec3(2.2,1.1,.25);
  float w = .5 + .25 * sin(p.x * 3.1 + t * 1.3) + .25 * sin(p.y * 2.7 - t * 1.1);
  return c * (.1 + .16 * w);
}`;
export interface GroundUniforms {
  tTiles: { value: THREE.DataTexture };
  tOverlay: { value: THREE.DataTexture };
  uMapSize: { value: THREE.Vector2 };
  uTime: { value: number };
  uDungeon: { value: number };
  /** 1 = chão molhado (chuva). */
  uWet: { value: number };
  /** Cidade: largura e linhas do mapa de fora (o resto da grade são os andares); 0 nas cenas comuns. */
  uTown: { value: THREE.Vector2 };
  tWeather: { value: THREE.Texture };
}

/** Uniformes das texturas reais, ligados ao conjunto compartilhado. */
export const texUniforms = (t: TexSet) => ({ tColorArr: t.color, tNormArr: t.normal, uTex: t.ready });

/** Chão da cidade: camadas próprias (10 calçamento, 11 lama, 12 terra, 13 grama), duas por ponto, misturadas pela
 * ALTURA delas: a terra entra primeiro entre as pedras, a grama nasce por cima da terra. */
const TOWN_GROUND = /* glsl */ `
  uniform highp sampler2DArray tTownC; uniform highp sampler2DArray tTownN;
  float gL2 = 12.; float gU2 = 1.; float gPud = 0.;
  vec2 blend2(float a, float b, float k) { a += 1. - k; b += k; float m = max(a, b) - .16; return max(vec2(a, b) - m, 0.); }
  float townH(vec2 uv) {
    float a = textureGrad(tTownN, vec3(uv, gL), rDx, rDy).a;
    if (gK < .01) return a;
    float b = textureGrad(tTownN, vec3(uv * gU2 + .37, gL2), rDx * gU2, rDy * gU2).a;
    vec2 w = blend2(a, b, gK);
    return (a * w.x + b * w.y) / (w.x + w.y);
  }
  // campos suaves do núcleo: x = sombra ao pé do que é alto, y = chão pisado
  vec2 townField(vec2 p) {
    p -= .5; vec2 f = fract(p); ivec2 c = ivec2(floor(p)), m = ivec2(uTown) - 1;
    #define TF(i, j) texelFetch(tTiles, clamp(c + ivec2(i, j), ivec2(0), m), 0).gb
    return mix(mix(TF(0, 0), TF(1, 0), f.x), mix(TF(0, 1), TF(1, 1), f.x), f.y);
  }`;

/** `town`: pilhas de texturas da cidade; sem elas, o chão comum. */
export function groundMaterial(u: GroundUniforms, tex: TexSet, town?: { tTownC: { value: THREE.DataArrayTexture }; tTownN: { value: THREE.DataArrayTexture } }): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  if (town) m.defines = { ...m.defines, TOWN: '' };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, texUniforms(tex), reliefU, town && { tTownC: town.tTownC, tTownN: town.tTownN });
    if (town) inside(sh);
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'varying vec3 vWPos;\nvoid main() {')
      .replace('#include <project_vertex>', '#include <project_vertex>\n vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = withReliefLights(sh.fragmentShader)
      .replace('void main() {', `layout(location = 1) out highp vec4 gInfo;
        uniform sampler2D tWeather; uniform sampler2D tTiles; uniform sampler2D tOverlay; uniform vec2 uMapSize; uniform float uTime; uniform float uDungeon; uniform float uWet;
        varying vec3 vWPos;
        ${NOISE}
        ${TEX_GLSL}
        ${ZONE_GLSL} vec3 gZone;
        float gPool; float gMat; float gFlags; float gH; float gRough; float gUseN; vec3 gNW;
        // relevo: camada do piso e mistura com a lama (a altura segue a mesma mistura da cor)
        float gL; float gK;
        const float MUD_UV = 0.6 / 0.55; uniform vec2 uTown;
        ${town ? 'float townH(vec2 uv);' : ''}
        ${reliefGLSL(town ? 'gL > 9.5 ? townH(uv) : texH(uv, gL, rDx, rDy)' : 'gK > 0.001 ? mix(texH(uv, gL, rDx, rDy), texH(uv * MUD_UV + 0.37, 1.0, rDx * MUD_UV, rDy * MUD_UV), gK) : texH(uv, gL, rDx, rDy)')}
        ${town ? TOWN_GROUND : ''}
        float tileAt(vec2 p){
          if (uTown.x > 0.0) return floor(texelFetch(tTiles, clamp(ivec2(floor(p)), ivec2(0), ivec2(uTown) - 1), 0).r * 255.0 + 0.5);
          ivec2 c = clamp(ivec2(floor(p)), ivec2(0), ivec2(uMapSize) - 1);
          if (p.x < 0.0 || p.y < 0.0 || p.x >= uMapSize.x || p.y >= uMapSize.y) return 0.0;
          return floor(texelFetch(tTiles, c, 0).r * 255.0 + 0.5); }
        ${TOWN_TILE}
        void main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec2 p = vWPos.xz;
          if (texelFetch(tTiles, uTown.x > 0.0 ? clamp(ivec2(floor(p)), ivec2(0), ivec2(uTown) - 1) : ivec2(floor(p)), 0).a > 0.5) discard;
          vec2 jit = (vec2(fbm(p * 1.3), fbm(p * 1.3 + 17.1)) - 0.5) * 0.55;
          float t = uTown.x > 0.0 ? townTile(p + jit) : tileAt(p + jit);
          #ifdef TOWN
          float share = gShare;
          #endif
          float wood = t > 6.5 ? 1.0 : 0.0;
          if (t > 6.5) t = 1.0;
          float tExact = tileAt(p);
          if (tExact < 0.5) discard;
          if (t < 0.5) t = tExact;
          float n = fbm(p * 0.9);
          float n2 = fbm(p * 4.0 + 3.0);
          // detalhe fino some com a distância (evita chiado/serrilhado ao longe)
          float aa = 1.0 - smoothstep(0.004, 0.014, length(fwidth(p)));
          float n3 = mix(0.5, vnoise(p * 23.0), aa);
          vec3 c;
          float wetK = 1.0; // quanto a chuva escurece/encharca este piso
          float wetR = 0.4; // aspereza mínima quando molhado
          if (t < 1.5) {        // grama: tufos, manchas secas e folhas miúdas
            float clump = fbm(p * 2.6 + 5.0);
            vec3 deep = vec3(0.05, 0.10, 0.055), lush = vec3(0.12, 0.21, 0.10), dry = vec3(0.19, 0.19, 0.10);
            c = mix(deep, lush, smoothstep(0.2, 0.8, n));
            c = mix(c, dry, smoothstep(0.62, 0.85, fbm(p * 0.45 + 11.0)) * 0.5);
            c *= 0.78 + 0.32 * clump + 0.25 * (n3 - 0.5);
            float blade = mix(0.5, vnoise(vec2(p.x * 60.0 + p.y * 9.0, p.y * 60.0 - p.x * 9.0)), aa);
            c *= 0.85 + 0.3 * blade;
            gH = clump * 0.03 + blade * 0.008;
            gRough = 0.92;
            wetR = 0.68;
            gMat = ${MAT.grass.toFixed(1)};
          } else if (t < 2.5) { // terra batida com pedrinhas
            c = mix(vec3(0.075, 0.058, 0.042), vec3(0.17, 0.125, 0.08), n2) * (0.85 + 0.3 * n3);
            vec2 pc = p * 9.0;
            vec2 pf = fract(pc) - 0.5;
            float pk = h21(floor(pc));
            float peb = pk > 0.88 && aa > 0.01 ? aa * smoothstep(0.22, 0.12, length(pf + (vec2(h21(floor(pc) + 3.0), h21(floor(pc) + 9.0)) - 0.5) * 0.4)) : 0.0;
            c = mix(c, vec3(0.15, 0.13, 0.11) * (0.6 + 0.6 * h21(floor(pc) + 5.0)), peb * 0.85);
            gH = n2 * 0.025 + peb * 0.012;
            gRough = 0.97;
            wetR = 0.45;
            gMat = ${MAT.dirt.toFixed(1)};
          } else if (t < 3.5 || t > 5.5) { // piso de pedra em losango, rejunte fundo
            vec2 q = p * 2.0;
            vec2 r = vec2(q.x + q.y, q.x - q.y) * 0.7071;
            vec2 fr = fract(r);
            float edge = min(min(fr.x, 1.0 - fr.x), min(fr.y, 1.0 - fr.y));
            float cell = h21(floor(r));
            vec3 warm = mix(vec3(0.30, 0.22, 0.15), vec3(0.42, 0.30, 0.20), cell);
            vec3 cold = mix(vec3(0.19, 0.19, 0.21), vec3(0.30, 0.30, 0.33), cell);
            float grout = smoothstep(0.0, 0.07, edge);
            c = mix(cold, warm, uDungeon) * (0.3 + 0.7 * grout) * (0.78 + 0.4 * n2) * (0.9 + 0.2 * n3);
            // musgo no rejunte ao ar livre
            c = mix(c, vec3(0.06, 0.10, 0.05), (1.0 - grout) * (1.0 - uDungeon) * smoothstep(0.45, 0.7, n) * 0.8);
            if (t > 5.5) c *= 0.4;
            gH = grout * 0.02 + (cell - 0.5) * 0.004 + n3 * 0.003;
            gRough = 0.78 - cell * 0.1;
            gMat = ${MAT.floor.toFixed(1)};
          } else if (t < 4.5) { // água: escura, com brilho das luzes
            float w = sin(p.x * 3.0 + uTime * 1.3 + n * 6.0) * 0.5 + 0.5;
            c = mix(vec3(0.012, 0.035, 0.06), vec3(0.05, 0.12, 0.18), w * n2);
            gH = (sin(p.x * 7.0 + p.y * 3.0 + uTime * 1.6 + n * 5.0) + sin(p.y * 9.0 - p.x * 2.0 - uTime * 1.2)) * 0.004;
            // Cáusticas móveis: duas escalas do campo Voronoi em contrafluxo.
            vec2 flow = vec2(0.014, -0.043)*uTime;
            vec2 cells = texture(tWeather, p*0.178+flow).rg;
            vec2 back = texture(tWeather, p*0.224-flow*0.62+cells.r*0.08).rg;
            float caustic = 1.-smoothstep(0.01,0.16,cells.g*0.58+back.g*0.42);
            float bank = 0.;
            for (int k=0;k<4;k++) {
              vec2 d = k<2 ? vec2(k==0 ? 1. : -1.,0.) : vec2(0.,k==2 ? 1. : -1.);
              if (tileAt(p+jit+d)!=4.) bank=max(bank,smoothstep(0.24,0.51,dot(fract(p+jit)-0.5,d)));
            }
            c += vec3(0.016,0.096,0.105)*(caustic+0.55*cells.r);
            c += vec3(0.19,0.31,0.29)*bank*smoothstep(0.40,0.77,back.r+0.1*w);
            gRough = 0.095 + 0.14*bank;
            wetK = 0.0;
            gMat = ${MAT.water.toFixed(1)};
          } else {              // ponte de madeira: tábuas com veios e frestas
            float f = fract(p.y * 3.0);
            float plank = floor(p.y * 3.0);
            float grain = vnoise(vec2(p.x * 2.0 + h21(vec2(plank, 1.0)) * 9.0, p.y * 40.0));
            c = vec3(0.30, 0.20, 0.11) * (0.4 + 0.6 * smoothstep(0.0, 0.1, f)) * (0.75 + 0.4 * h21(vec2(0.0, plank))) * (0.8 + 0.35 * grain);
            gH = smoothstep(0.0, 0.1, f) * 0.015 + grain * 0.002;
            gRough = 0.85;
            gMat = ${MAT.wood.toFixed(1)};
          }
          // texturas reais (quando carregadas): mesmas coordenadas para todo piso, só muda a camada
          gUseN = 0.0; gNW = vec3(0.0, 1.0, 0.0);
          {
            bool water = t > 3.5 && t < 4.5;
            float L = t < 1.5 ? 0.0 : t < 2.5 ? 2.0 : (t < 3.5 || t > 5.5) ? ((uDungeon > 0.5 || t > 5.5) ? 4.0 : 3.0) : 5.0;
            vec2 uv = p * 0.55;
            // grama: manchas de lama com folhas
            float k = t < 1.5 ? smoothstep(0.56 - 0.3 * wood, 0.76 - 0.2 * wood, fbm(p * 0.32 + 7.0)) : 0.0;
            float use = uTex * (water ? 0.0 : 1.0);
            #ifdef TOWN
            bool own = t < 3.5;
            float dK = 0., puddle = 0.; vec2 fld = townField(p + jit * .5);
            if (own) {
              float a = fbm(p * .32 + 7.), b = fbm(p * 1.1 + 31.), rim = smoothstep(.93, .5, share);
              uv = p * (t > 2.5 ? .6 : .44);
              gU2 = t > 2.5 ? .74 : .86;
              if (t < 1.5) { gL = 13.; gL2 = 12.; dK = max(rim, smoothstep(.12, .62, fld.y * .75 + (b - .5) * .5 + (a - .5) * .4)); dK = max(dK, smoothstep(.55, .75, a * .7 + b * .3) * .85); }
              else if (t < 2.5) { gL = 12.; gL2 = 11.; dK = smoothstep(.42, .66, a * .55 + b * .45 + .1 * share) * smoothstep(.55, .95, share); }
              else { gL = 10.; gL2 = 12.; dK = max(rim * 1.05, smoothstep(.5, .78, a * .5 + b * .5 + fld.x * .22) * .74); }
              if (wood > .5) { gL2 = 12.; dK = max(dK, .45 + .4 * (b - .5)); }
              k = clamp(dK, 0., 1.);
              float pq = fbm(p * .19 + 3.) * .6 + fbm(p * .7 + 60.) * .4 - fld.x * .1 + uWet * .12;
              puddle = (smoothstep(.46, .58, pq) * .42 + smoothstep(.555, .66, pq) * .75) * (t < 1.5 ? .4 * k : 1.);
            }
            #endif
            // relevo de verdade (parallax occlusion mapping): o uv vai para onde o olhar
            // encontra a superfície; cor, normal e aspereza são lidas ali
            rDx = dFdx(uv); rDy = dFdy(uv);
            gK = k;
            #ifdef TOWN
            if (!own) gL = L;
            #else
            gL = L;
            #endif
            float rd = 0.0;
            #ifdef RELIEF
            if (use * uRelief.x > 0.5) {
              float depthUV = mix(uReliefDepth[int(L + 0.5)], uReliefDepth[1], k) * 0.55;
              #ifdef TOWN
              if (own) depthUV = mix(uReliefDepth[7 + int(gL + .5)], uReliefDepth[7 + int(gL2 + .5)], k) * (t > 2.5 ? .6 : .44);
              #endif
              vec3 Vw = normalize(cameraPosition - vWPos);
              // chão: T = +x, B = +z, normal = +y
              uv = reliefMarch(uv, Vw.xzy, depthUV, rd);
              vec4 Lw = reliefLight(vWPos, vec3(0.0, 1.0, 0.0));
              if (Lw.w > 0.015) { // luz fraca demais neste ponto: a sombra não apareceria
                rShade = reliefShadow(uv, rd, Lw.xzy, depthUV);
                rLightV = normalize(mat3(viewMatrix) * Lw.xyz);
              }
            }
            #endif
            #ifdef TOWN
            vec3 tc, nr;
            if (own) {
              vec4 n1 = textureGrad(tTownN, vec3(uv, gL), rDx, rDy); tc = textureGrad(tTownC, vec3(uv, gL), rDx, rDy).rgb;
              float hgt = n1.a;
              #define TONE(l) (l > 12.5 ? vec3(.3, .38, .22) + vec3(.16, .1, .06) * smoothstep(.35, .7, fbm(p * .13 + 9.)) : l > 11.5 ? vec3(.8, .72, .62) : l > 10.5 ? vec3(.7, .62, .52) : vec3(.31, .31, .325))
              tc *= TONE(gL);
              if (k > .01) {
                vec2 uv2 = uv * gU2 + .37;
                vec4 n2 = textureGrad(tTownN, vec3(uv2, gL2), rDx * gU2, rDy * gU2);
                vec2 w = blend2(n1.a, n2.a, k); w /= w.x + w.y;
                tc = tc * w.x + textureGrad(tTownC, vec3(uv2, gL2), rDx * gU2, rDy * gU2).rgb * TONE(gL2) * w.y;
                n1 = n1 * w.x + n2 * w.y; hgt = n1.a;
              }
              nr = vec3(n1.xy * 2. - 1., n1.z);
              tc *= mix(.36, 1.12, smoothstep(.03, .62, hgt));
              // folhas caídas, juntas em montes e debaixo das árvores
              vec2 lq = p * 3.3, li = floor(lq); float lr = h21(li + 7.);
              vec2 lf = fract(lq) - .5 - (vec2(h21(li + 1.3), h21(li + 2.7)) - .5) * .5; float ca = cos(lr * 90.), sa = sin(lr * 90.);
              lf = vec2(lf.x * ca - lf.y * sa, lf.x * sa + lf.y * ca);
              float leaf = smoothstep(1.05, .85, length(lf * vec2(5., 11. + 9. * abs(lf.x)))) * step(h21(li + 4.1), .07 + .3 * smoothstep(.5, .72, fbm(p * .5 + 80.)) + .35 * wood + .25 * fld.x) * aa;
              tc = mix(tc, mix(vec3(.2, .075, .02), vec3(.26, .17, .05), h21(li + 9.)) * (.6 + .7 * h21(li + 5.)) * (.7 + .3 * step(.02, abs(lf.y))), leaf * .92);
              // água parada no fundo: enche as juntas e as marcas antes de cobrir as pedras
              gPud = smoothstep(.0, .1, puddle - hgt) * (1. - leaf * .7);
              // canto de parede, cerca e caixote: sombra e sujeira
              tc *= 1. - .62 * smoothstep(.04, .62, fld.x);
              tc *= .74 + .5 * fbm(p * .21 + 40.);
            } else { tc = texColorG(uv, L, rDx, rDy); nr = texNRG(uv, L, rDx, rDy); }
            if (own) {} else if (k > 0.001) {
            #else
            vec3 tc = texColorG(uv, L, rDx, rDy);
            vec3 nr = texNRG(uv, L, rDx, rDy);
            if (k > 0.001) {
            #endif
              vec2 uv2 = uv * MUD_UV + 0.37;
              tc = mix(tc, texColorG(uv2, 1.0, rDx * MUD_UV, rDy * MUD_UV), k);
              nr = mix(nr, texNRG(uv2, 1.0, rDx * MUD_UV, rDy * MUD_UV), k);
            }
            // fundo das juntas e frestas mais escuro (oclusão)
            tc *= 1.0 - 0.5 * rd * rd;
            #ifdef TOWN
            if (!own)
            #endif
            {
            // variação larga de tom (quebra a repetição) e paleta sombria por piso
            float macro = fbm(p * 0.21 + 40.0);
            tc *= 0.8 + 0.4 * macro;
            vec3 tint = L < 0.5 ? vec3(0.95, 1.02, 0.78) : L < 2.5 ? vec3(0.92, 0.86, 0.80) : L < 3.5 ? vec3(0.86, 0.90, 0.82) : L < 4.5 ? vec3(0.80, 0.78, 0.78) : vec3(0.95, 0.88, 0.82);
            tc *= tint;
            if (t > 5.5) tc *= 0.45;
            }
            c = mix(c, tc, use);
            gRough = mix(gRough, clamp(nr.z, 0.35, 1.0), use);
            if (use > 0.5) {
              // normal da textura: x = +u = +x, y = +v = +z
              vec2 nxy = nr.xy * 1.35;
              gNW = normalize(vec3(nxy.x, sqrt(max(0.05, 1.0 - dot(nr.xy, nr.xy))), nxy.y));
              gUseN = 1.0;
              wetR = L < 0.5 ? 0.6 : L < 2.5 ? 0.42 : 0.3;
            }
          }
          // chuva: tudo escurece um pouco e fica mais liso (reflete as luzes)
          float wet = uWet * wetK;
          #ifdef TOWN
          wet = max(wet, .42 * wetK); // Vallaki nunca seca de todo
          #endif
          // Poças irregulares sobre pedra e barro. A lâmina de água
          // suaviza a normal do piso e mostra o céu em ângulo rasante.
          gPool = wet * (t > 1.5 && t < 3.5 ? 1. : 0.) *
            smoothstep(0.57, 0.69, n * 0.77 + n2 * 0.23);
          #ifdef TOWN
          gPool = gPud;
          c *= 1. - .4 * gPool;
          #endif
          c *= 1.0 - 0.28 * wet - 0.25 * gPool;
          gRough = mix(mix(gRough, min(gRough, wetR), wet),
          #ifdef TOWN
            .17,
          #else
            .095,
          #endif
          gPool);
          // borda do mapa some no escuro em vez de cortar seco
          float ed = min(min(p.x, uMapSize.x - p.x), min(p.y, uMapSize.y - p.y));
          if (uTown.x > 0.0) c *= smoothstep(-46.0, -2.0, min(min(p.x, uTown.x - p.x), min(p.y, uTown.y - p.y)));
          else c *= smoothstep(0.0, 1.6, ed);
          diffuseColor.rgb = c;
          // sobreposições (alcance, cursor, caminho, alvo) + bit 64 = "é chão"
          vec4 ov = texelFetch(tOverlay, clamp(ivec2(floor(p)), ivec2(0), ivec2(uMapSize) - 1), 0);
          gZone = zoneGlow(ov.a, p, uTime);
          gFlags = 64.0 + step(0.5, ov.r) * 4.0 + step(0.5, ov.g) * 8.0 + step(0.5, ov.b) * 16.0 + step(0.5, ov.a) * 32.0;
        }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += gZone;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = gRough;')
      // rua molhada brilha sem estourar: o reflexo direto do sol tem teto
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#ifdef TOWN\n reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(.2, .185, .16));\n#endif')
      // relevo procedural (bump pela derivada da altura gH, em metros)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec2 dh = vec2(dFdx(gH), dFdy(gH));
          if (gUseN > 0.5) {
            // normal da textura (chão plano: tangente = +x, bitangente = +z, normal = +y)
            normal = normalize(mat3(viewMatrix) * gNW);
          } else {
            vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
            float det = dot(sx, r1);
            vec3 grad = sign(det) * (dh.x * r1 + dh.y * r2);
            normal = normalize(abs(det) * normal - grad);
          }
          if (gMat == ${MAT.water}. || gPool > 0.0) {
            vec2 p = vWPos.xz;
            vec2 wave = vec2(sin(dot(p,vec2(7.,4.)) + uTime*1.9),
                             cos(dot(p,vec2(-3.,8.)) - uTime*1.45));
            wave += 0.42 * sin(p.yx * 19. + wave + uTime*2.3);
            bool river = gMat == ${MAT.water}.;
            vec2 drift=vec2(0.02,-0.057)*uTime;
            wave += (texture(tWeather,p*0.21+drift).rg-0.5)*1.16;
            wave *= river ? 0.093 : 0.028;
            vec3 ripple = normalize(mat3(viewMatrix)*vec3(wave.x,1.,wave.y));
            normal = normalize(mix(normal,ripple,river ? 1. : 0.96 * gPool));
          }
        }`)
      // no chão, rg guarda a posição dentro do quadrado: o acabamento acha as linhas da grade exatamente
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gInfo = vec4(fract(vWPos.x), fract(vWPos.z), gFlags, gMat);');
  };
  m.customProgramCacheKey = () => (town ? 'chao-cidade' : 'ground-tex-relief-zones-town2');
  return trackRelief(m);
}

/** Injeta a sombra do relevo nas luzes diretas (ver RELIEF_LIGHTS_GLSL). */
export const withReliefLights = (frag: string) =>
  frag.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${RELIEF_LIGHTS_GLSL}`);

/**
 * Pedra com textura real (camada `layer`), projetada pelos três eixos do mundo
 * (caixas alinhadas ao mundo e objetos parados: cada face usa o plano dela), com
 * relevo de verdade (parallax occlusion mapping + sombra própria, ver relief.ts).
 * `tint` escurece/colore a textura (multiplica a cor linear; paredes: um cinza frio).
 * `solid`: as peças trazem o atributo `aRelief` (relief.ts: reliefBoxes/reliefRound/reliefWalls)
 * e o contorno acompanha o relevo; as redondas usam mapeamento cilíndrico, sem costura.
 */
export function wallMaterial(tex: TexSet, layer: number, tint: [number, number, number] = [0.72, 0.74, 0.70], solid = false): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: '#6c6a70', roughness: 0.92, metalness: 0 });
  const flag = { value: 0 };
  m.userData.objFlag = flag;
  const tintU = { value: new THREE.Vector3(...tint) };
  if (solid) m.defines = { ...m.defines, RELIEF_SOLID: '' };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, texUniforms(tex), reliefU, { uLayer: { value: layer }, uObjFlag: flag, uTint: tintU });
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', `varying vec3 vWPos;\nvarying vec3 vWNrm;
        #ifdef RELIEF_SOLID
        attribute vec4 aRelief;
        flat varying vec4 vRel; flat varying vec3 vObj; flat varying vec3 vAxX; flat varying float vTopY; varying float vRad;
        #endif
        void main() {`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        #ifdef USE_INSTANCING
          mat4 rM = modelMatrix * instanceMatrix;
        #else
          mat4 rM = modelMatrix;
        #endif
        vWPos = (rM * vec4(transformed, 1.0)).xyz;
        vWNrm = normalize(mat3(rM) * objectNormal);
        #ifdef RELIEF_SOLID
          // centro e giro (em y) da peça: o volume dela no fragmento
          vObj = (rM * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          vec3 rSc = vec3(length(rM[0].xyz), length(rM[1].xyz), length(rM[2].xyz));
          float rS = rSc.x;
          vAxX = rM[0].xyz / rS;
          vRel = aRelief;
          vTopY = 0.0; vRad = 0.0;
          if (aRelief.w > 63.5) {
            vTopY = (rM * vec4(0.0, aRelief.y, 0.0, 1.0)).y;
            vRel.z *= rS;
            // tampa: o raio do contorno é o da borda, não o do ponto
            vRad = objectNormal.y > 0.9 ? vRel.z : length(vWPos.xz - vObj.xz);
          } else vRel.xyz *= rSc; // meia medida da caixa no mundo (escala por eixo: pedras do topo)
        #endif`);
    sh.fragmentShader = withReliefLights(sh.fragmentShader)
      .replace('void main() {', `layout(location = 1) out highp vec4 gInfo;
        varying vec3 vWPos; varying vec3 vWNrm; uniform float uLayer; uniform float uObjFlag; uniform vec3 uTint;
        ${NOISE}
        ${TEX_GLSL}
        ${reliefGLSL('texH(uv, uLayer, rDx, rDy)')}
        #ifdef RELIEF_SOLID
        ${RELIEF_SOLID_GLSL}
        #endif
        vec3 wN; float wR;
        void main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 N = normalize(vWNrm);
          vec3 an = abs(N);
          // plano da face: topo usa xz; laterais usam (z ou x, y). T e B = direções de +u e +v no mundo.
          bool top = an.y > 0.5, side = an.x > an.z;
          vec2 uv = (top ? vWPos.xz : (side ? vWPos.zy : vWPos.xy)) * 0.6;
          vec3 T = side && !top ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
          vec3 B = top ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
          rDx = dFdx(uv); rDy = dFdy(uv);
          #ifdef RELIEF_SOLID
            // peça redonda: u = ângulo em volta do eixo (volta fechada num número inteiro de
            // ladrilhos, ver relief_round), v = altura; tangente contínua, sem a costura dos 45°
            vec2 rq = vWPos.xz - vObj.xz;
            float ra = atan(rq.x, rq.y), rb = atan(-rq.x, -rq.y);
            vec2 g1 = vec2(dFdx(ra), dFdy(ra)), g2 = vec2(dFdx(rb), dFdy(rb));
            vec2 rg = (dot(g1, g1) < dot(g2, g2) ? g1 : g2) * vRel.x; // sem o salto onde o ângulo dá a volta
            bool rnd = rRound() && an.y < 0.9; // tampas planas usam o plano xz
            if (rnd) {
              uv = vec2(ra * vRel.x, vWPos.y * 0.6);
              rDx = vec2(rg.x, dFdx(vWPos.y) * 0.6); rDy = vec2(rg.y, dFdy(vWPos.y) * 0.6);
              T = normalize(vec3(rq.y, 0.0, -rq.x));
              T = normalize(T - N * dot(N, T));
              B = cross(N, T);
            }
          #endif
          float rd = 0.0;
          #ifdef RELIEF
          if (uTex * uRelief.x > 0.5) {
            float depthUV = uReliefDepth[int(uLayer + 0.5)] * 0.6;
            vec3 Vw = normalize(cameraPosition - vWPos);
            vec3 Vt = vec3(dot(Vw, T), dot(Vw, B), dot(Vw, N));
            #ifdef RELIEF_SOLID
            if (rnd || rBox()) {
              vec2 shift = Vt.xy / max(Vt.z, 0.1) * depthUV;
              float px = length(shift) / max(max(length(rDx), length(rDy)), 1e-6);
              vec3 P = reliefSolidMarch(vWPos, Vw, Vt.z, depthUV / 0.6, px, rd);
              uv = rnd ? rCylUV(P) : (top ? P.xz : (side ? P.zy : P.xy)) * 0.6;
            } else
            #endif
            uv = reliefMarch(uv, Vt, depthUV, rd);
            vec4 Lw = reliefLight(vWPos, N);
            if (Lw.w > 0.015) { // luz fraca demais neste ponto: a sombra não apareceria
              rShade = reliefShadow(uv, rd, vec3(dot(Lw.xyz, T), dot(Lw.xyz, B), dot(Lw.xyz, N)), depthUV);
              rLightV = normalize(mat3(viewMatrix) * Lw.xyz);
            }
          }
          #endif
          vec3 c, nr;
          #ifdef RELIEF_SOLID
          // peça redonda: derivadas explícitas (sem a linha de mip onde o ângulo dá a volta)
          if (rnd) { c = texColorD(uv, uLayer, rDx, rDy); nr = texNRD(uv, uLayer, rDx, rDy); }
          else
          #endif
          { c = texColorG(uv, uLayer, rDx, rDy); nr = texNRG(uv, uLayer, rDx, rDy); }
          c *= (0.6 + 0.4 * fbm(vWPos.xz * 0.4 + vWPos.y * 0.3)) * uTint;
          // base mais escura e úmida junto ao chão; fundo das juntas mais escuro (oclusão)
          c *= mix(0.55, 1.0, smoothstep(0.0, 0.9, vWPos.y)) * (1.0 - 0.55 * rd * rd);
          vec3 proc = diffuseColor.rgb * (0.6 + 0.4 * fbm(vWPos.xz * 3.0 + vWPos.y * 2.0));
          diffuseColor.rgb = mix(proc, c, uTex);
          wR = mix(0.92, clamp(nr.z, 0.4, 1.0), uTex);
          vec2 nxy = nr.xy * 1.4 * uTex;
          wN = normalize(N * sqrt(max(0.05, 1.0 - dot(nr.xy, nr.xy))) + T * nxy.x + B * nxy.y);
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = wR;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(mat3(viewMatrix) * wN);')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n gInfo = vec4(normal.xy, uObjFlag, ${MAT.stone.toFixed(1)});`);
  };
  m.customProgramCacheKey = () => (solid ? 'wall-tex-relief-solid' : 'wall-tex-relief');
  return trackRelief(m);
}
