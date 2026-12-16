import * as THREE from 'three';
import { core, numbers, upload } from '../rust/core';
import type { GameEvent } from '../game/engine';
import { SPELL } from '../game/dnd/dados';
import { spellArea } from '../game/magia';
import { lit } from './materials';
import { MAT } from './glyphs';
import { punch, shake } from './juice';
import type { FxEnv } from './spellfx';

// Magias que nascem do chão (base: a magia de terra com impacto): rachadura no chão, fileira de
// pilares, pilar sob o alvo, arremesso, poeira, pedras e entulho. Cada magia escolhe no Rust um preset
// (forma: pilar, espinhos, muralha ao longo da linha, terremoto, coluna do céu, granizo/meteoros;
// material: terra, gelo, magma, espinhos, fogo, raio, luz, lua...; arremessa ou não; fileira ou não).
// As outras magias de dano usam a camada genérica do Rust (`rust/src/spellhit.rs`): impacto pelo
// elemento, marca no chão (rescaldo), poeira arrastada e o crítico com o chão irrompendo. A linha do tempo inteira (quais magias, onde nasce cada pilar, trajetória de
// cada pedra, cores, altura do arremesso, crítico) é calculada no Rust (`rust/src/earthfx.rs`); aqui
// só copiamos o resultado de `earth_step` para as instâncias e uniforms, uma vez por quadro, no
// relógio FX_TIME (congela junto na pausa do golpe). Sem o núcleo (?motor=ts) vale o efeito comum.

type SpellEvent = Extract<GameEvent, { k: 'spell' }>;

// Mesmos limites de earthfx.rs.
const MAX_SHARDS = 140;
const MAX_CHUNKS = 90;
const MAX_CRACKS = 10;
const MAX_DECALS = 28;
const MAX_BEAMS = 6;
const CRACK_POINTS = 24;
const HEADER = 10;
const INSTANCE = 23;
const CRACK = 12;
const BURST = 17;
const DECAL = 15;
const BEAM = 15;
const POOL = 14;
const N = 110;
/** Explosões desenhadas com mistura normal (poeira, névoa, anel de poeira); as outras somam luz. */
const NORMAL_KINDS = new Set([0, 1, 8, 10]);
/** Forma da área para o Rust: 1 esfera, 2 cubo, 3 cone, 4 linha. */
const SHAPE = { sphere: 1, cube: 2, cone: 3, line: 4 } as const;
/** Classe CSS do número de dano por elemento (E_FIRE... em earthfx.rs). */
export const ELEMENT_CLASS = ['', 'fire', 'cold', 'lightning', 'thunder', 'acid', 'poison', 'necrotic', 'radiant', 'force', 'psychic', 'physical'];

/** Prisma de pedra facetado, base em y=0 e ponta em y=1 (o Rust escala e inclina). */
function shardGeometry() {
  const g = new THREE.CylinderGeometry(0.05, 1, 1, 5, 3, true);
  g.translate(0, 0.5, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    // vértices repetidos na costura andam juntos: o deslocamento sai da posição
    const k = Math.sin(p.getX(i) * 91.7 + p.getZ(i) * 47.3 + y * 13.1) * 0.5 + 0.5;
    if (y > 0.05 && y < 0.95) p.setXYZ(i, p.getX(i) * (0.8 + 0.4 * k), y + (k - 0.5) * 0.08, p.getZ(i) * (0.8 + 0.4 * k));
  }
  g.computeVertexNormals();
  return g;
}

/** Pedra irregular de raio ~1. */
function chunkGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.72 + 0.5 * (Math.sin(p.getX(i) * 31.1 + p.getY(i) * 17.7 + p.getZ(i) * 7.3) * 0.5 + 0.5);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.75, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

const CRACK_VERT = /* glsl */ `
  in vec2 aData; out vec2 vData;
  void main(){ vData = aData; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// Faixa escura no chão que avança até `uReveal`; o meio brilha como magma enquanto a terra se abre.
const CRACK_FRAG = /* glsl */ `
  precision highp float;
  in vec2 vData;
  uniform float uReveal, uAlpha, uGlow, uSeed;
  uniform vec3 uDark, uVein;
  layout(location = 0) out vec4 color;
  layout(location = 1) out vec4 info;
  float h1(float x){ return fract(sin(x * 127.1 + uSeed) * 43758.5453); }
  float vn(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
  void main(){
    float along = vData.x, side = abs(vData.y);
    float front = 1.0 - smoothstep(uReveal - 0.1, uReveal, along);
    float wob = vn(along * 11.0) * 0.5 + vn(along * 29.0) * 0.25;
    float edge = side + wob * 0.45;
    float body = 1.0 - smoothstep(0.45, 1.0, edge);
    // lascas soltas nas bordas
    float chips = step(0.86, vn(along * 47.0 + side * 9.0)) * (1.0 - smoothstep(0.9, 1.25, side));
    float a = max(body, chips * 0.7) * front * uAlpha;
    if (a < 0.01) discard;
    float hot = (1.0 - smoothstep(0.0, 0.45, side + wob * 0.25)) * uGlow;
    float head = smoothstep(uReveal - 0.7, uReveal, along) * uGlow;
    vec3 vein = uVein * (0.55 + 0.9 * vn(along * 5.0 + 3.0));
    color = vec4(mix(uDark, vein, clamp(hot * (0.55 + head), 0.0, 1.0)), a * 0.94);
    info = vec4(0.0);
  }`;

// Partículas calculadas no shader a partir da semente de cada ponto e da idade da explosão.
// 0 poeira, 1 poeira atrás da rachadura, 2 faíscas, 3 estrelas do atordoamento, 4 bola de fogo,
// 5 brasas subindo, 6 arcos elétricos, 7 cortina de chamas (até uB), 8 névoa baixa, 9 meteoro caindo
// (até uB em uExtra s), 10 anel de poeira, 11 partículas em espiral, 12 anel brilhante.
const PART_VERT = /* glsl */ `
  uniform float uAge, uDur, uScale, uSeed, uExtra, uKind, uPix;
  uniform vec3 uA, uC1, uC2; uniform vec2 uB;
  out float vA; out vec3 vC; flat out float vKind;
  float h1(float x){ return fract(sin(x * 127.1) * 43758.5453); }
  vec3 sph(vec2 s){ float z = s.x * 2.0 - 1.0, a = s.y * 6.2831853, r = sqrt(1.0 - z * z); return vec3(r * cos(a), z, r * sin(a)); }
  void main(){
    vec3 s = fract(position + uSeed * vec3(1.0, 1.618, 2.414));
    float t = uAge, n = t / uDur;
    vec3 p = uA; float a = 0.0, sz = 1.0; vec3 col = vec3(0.45, 0.4, 0.34);
    vKind = uKind;
    int k = int(uKind + 0.5);
    if (t < 0.0 || n > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vA = 0.0; vC = col; gl_PointSize = 0.0; return; }
    if (k == 0) {
      float ang = s.x * 6.2832, e = 1.0 - exp(-t * 3.2);
      float r = (0.2 + 1.2 * s.y) * uScale * e;
      p += vec3(cos(ang) * r, 0.06 + s.z * 0.6 * uScale * e + t * 0.2, sin(ang) * r);
      a = (1.0 - n) * (1.0 - n) * smoothstep(0.0, 0.05, t) * 0.42;
      sz = (1.6 + 2.6 * e) * (0.6 + 0.6 * s.z) * uScale;
      col = mix(uC1, uC2, s.z);
    } else if (k == 1) {
      vec3 b = vec3(uB.x, uA.y, uB.y), d = b - uA;
      vec3 side = normalize(vec3(-d.z, 0.0, d.x) + 1e-5);
      float tt = t - s.x * uExtra;
      if (tt > 0.0) {
        p = mix(uA, b, s.x) + side * (s.y - 0.5) * (0.25 + tt * 0.6) + vec3(0.0, 0.04 + tt * 0.32 + s.z * 0.2, 0.0);
        a = exp(-tt * 1.7) * smoothstep(0.0, 0.05, tt) * 0.34;
        sz = (1.1 + tt * 1.8) * (0.6 + 0.5 * s.z) * uScale;
        col = mix(uC1, uC2, s.y);
      }
    } else if (k == 2) {
      float ang = s.x * 6.2832;
      vec3 dir = normalize(vec3(cos(ang), 0.5 + s.y * 1.6, sin(ang)));
      p += dir * (1.6 + 3.2 * s.z) * uScale * t;
      p.y = max(0.02, p.y - 5.0 * t * t);
      a = (1.0 - n) * 1.5 * step(s.z, 0.6);
      sz = 0.35 + 0.45 * s.y;
      col = mix(uC1, uC2, s.y);
    } else if (k == 3) {
      // cinco estrelas girando acima da cabeça
      if (gl_VertexID < 5) {
        float kk = float(gl_VertexID), ang = kk * 1.2566 + t * 3.4;
        p += vec3(cos(ang) * 0.34, sin(t * 6.0 + kk * 2.0) * 0.05, sin(ang) * 0.34);
        a = smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(0.75, 1.0, n)) * (0.75 + 0.25 * sin(t * 15.0 + kk * 3.0));
        sz = 2.3;
        col = uC1;
      }
    } else if (k == 4) {
      // bola de fogo: incha rápido, sobe e escurece da borda para dentro
      float e = 1.0 - exp(-t * 7.0);
      vec3 dir = sph(s.xy);
      dir.y = abs(dir.y) * 0.8 + 0.1;
      p += dir * uScale * 0.62 * e * (0.25 + 0.75 * s.z) + vec3(0.0, t * 0.7 * uScale, 0.0);
      a = pow(1.0 - n, 1.4) * smoothstep(0.0, 0.03, t) * 0.2 * (1.0 - 0.6 * s.z);
      sz = (3.2 + 5.0 * e) * uScale * (0.6 + 0.6 * s.z);
      // miolo claro só no começo; depois a borda escurece para fumaça avermelhada
      col = mix(uC1 * (1.0 + 0.8 * (1.0 - s.z) * (1.0 - e)), uC2, clamp(n * 1.5 + s.z * 0.45, 0.0, 1.0));
    } else if (k == 5) {
      // brasas: sobem devagar balançando e piscam
      float ang = s.x * 6.2832, r = uScale * 0.75 * sqrt(s.y);
      float life = 0.35 + 0.65 * s.z, tt = t / (uDur * life);
      if (tt < 1.0) {
        p += vec3(cos(ang) * r + sin(t * 3.0 + s.x * 20.0) * 0.08, tt * (0.6 + 1.1 * s.y) * uScale, sin(ang) * r + cos(t * 2.7 + s.y * 20.0) * 0.08);
        a = sin(tt * 3.1416) * (0.6 + 0.4 * sin(t * 18.0 + s.x * 40.0)) * 1.3;
        sz = 0.35 + 0.35 * s.z;
        col = mix(uC1, uC2, tt);
      }
    } else if (k == 6) {
      // arcos elétricos: seis raios que mudam de direção a cada 1/16 s
      float q = floor(t * 16.0), ray = floor(s.x * 6.0);
      vec3 dir = sph(vec2(h1(ray * 3.1 + q * 1.7), h1(ray * 7.3 + q * 2.9)));
      float along = s.y * uScale * 0.95;
      vec3 jit = (vec3(h1(s.y * 40.0 + q), h1(s.y * 53.0 + q + 3.0), h1(s.y * 61.0 + q + 7.0)) - 0.5) * 0.22 * uScale * s.y;
      p += dir * along + jit;
      p.y = max(0.03, p.y);
      a = step(0.3, h1(ray * 11.0 + q * 5.0)) * (1.0 - n) * 1.6 * (1.0 - s.y * 0.6);
      sz = 0.45 + 0.2 * (1.0 - s.y);
      col = mix(uC1 * 1.4, uC2, s.y);
    } else if (k == 7) {
      // cortina de chamas ao longo de uA → uB, línguas subindo
      vec3 b = vec3(uB.x, uA.y, uB.y), d = b - uA;
      vec3 side = normalize(vec3(-d.z, 0.0, d.x) + 1e-5);
      float tt = fract(s.y + t * (1.1 + 0.6 * s.z));
      float env = smoothstep(0.0, 0.25, t) * (1.0 - smoothstep(uDur - 0.6, uDur, t));
      p = mix(uA, b, s.x) + side * (s.z - 0.5) * 0.3 + vec3(0.0, tt * (0.9 + 0.9 * s.z) * uScale, 0.0);
      a = sin(tt * 3.1416) * (1.0 - tt * 0.5) * env * 0.85;
      sz = (3.0 - 1.6 * tt) * uScale;
      col = mix(uC1, uC2, tt);
    } else if (k == 8) {
      // névoa baixa que se espalha devagar
      float ang = s.x * 6.2832, e = 1.0 - exp(-t * 1.6);
      float r = (0.15 + 1.1 * s.y) * uScale * (0.4 + 0.6 * e);
      p += vec3(cos(ang) * r, 0.06 + s.z * 0.3 * uScale, sin(ang) * r);
      a = (1.0 - n) * smoothstep(0.0, 0.25, t) * 0.12;
      sz = (2.6 + 2.0 * e) * (0.6 + 0.6 * s.z) * uScale;
      col = mix(uC1, uC2, s.z);
    } else if (k == 9) {
      // meteoro: cabeça caindo do céu com rastro de fogo
      vec3 b = vec3(uB.x, 0.15, uB.y);
      float lag = s.x * 0.22, h = clamp((t - lag) / uExtra, 0.0, 1.0);
      p = mix(uA, b, h) + (s - 0.5) * 0.28 * s.x * uScale;
      a = (1.0 - s.x) * step(lag, t) * (1.0 - step(uExtra + 0.02, t - lag * 0.3)) * 1.4;
      sz = (0.6 + 2.6 * (1.0 - s.x)) * uScale;
      col = mix(uC1 * 1.3, uC2, s.x);
    } else if (k == 10 || k == 12) {
      // anel que corre pelo chão (poeira, ou brilhante no 12)
      float ang = s.x * 6.2832, e = 1.0 - exp(-t * 5.5);
      float r = uScale * (0.15 + 1.45 * e) + (s.y - 0.5) * 0.16 * uScale;
      p += vec3(cos(ang) * r, 0.03 + s.z * (k == 12 ? 0.08 : 0.25) * uScale * e, sin(ang) * r);
      a = (1.0 - n) * (1.0 - n) * (k == 12 ? 0.9 : 0.4);
      sz = (k == 12 ? 0.9 : 1.6 + 1.2 * e) * uScale;
      col = mix(uC1, uC2, s.z);
    } else {
      // espiral subindo (luz, necrótico, psíquico)
      float ang = s.x * 6.2832 + t * (2.0 + s.z * 2.0);
      float tt = fract(s.y + t * 0.55);
      float r = uScale * (0.2 + 0.35 * s.z) * (1.0 - tt * 0.4);
      p += vec3(cos(ang) * r, tt * 1.7 * uScale, sin(ang) * r);
      a = sin(tt * 3.1416) * (1.0 - smoothstep(0.6, 1.0, n)) * smoothstep(0.0, 0.1, t) * 1.1;
      sz = 0.5 + 0.4 * s.z;
      col = mix(uC1, uC2, tt);
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vA = a; vC = col;
    gl_PointSize = uPix * sz * (46.0 / max(1.0, -mv.z));
  }`;

const PART_FRAG = /* glsl */ `
  precision highp float;
  in float vA; in vec3 vC; flat in float vKind;
  uniform float uAdd;
  layout(location = 0) out vec4 outColor;
  layout(location = 1) out vec4 gInfo;
  void main(){
    vec2 d = gl_PointCoord - 0.5;
    float r = dot(d, d) * 4.0, a;
    int k = int(vKind + 0.5);
    if (k == 3) {
      // estrela de quatro pontas
      vec2 q = abs(d);
      a = max(exp(-q.x * 34.0) * exp(-q.y * 6.0), exp(-q.y * 34.0) * exp(-q.x * 6.0)) + exp(-r * 9.0);
    } else if (k == 4 || k == 7) {
      // chama: bolha macia
      a = exp(-r * 2.6) * (1.0 - smoothstep(0.6, 1.0, r));
    } else if (uAdd > 0.5) {
      a = exp(-r * 4.0) * (1.0 - smoothstep(0.7, 1.0, r));
    } else {
      // tufo de poeira com borda irregular
      float ang = atan(d.y, d.x);
      a = exp(-r * 3.0) * (1.0 - smoothstep(0.25 + 0.12 * sin(ang * 5.0 + vA * 40.0), 1.0, r));
    }
    a *= vA;
    if (a < 0.004) discard;
    outColor = uAdd > 0.5 ? vec4(vC * a, a) : vec4(vC, a);
    gInfo = vec4(0.0);
  }`;

// Marca no chão (rescaldo): um quadrado plano por marca, o desenho sai do tipo.
// 0 queimado com brasas, 1 geada, 2 poça de ácido, 3 marca de raio, 4 mancha necrótica/veneno,
// 5 anel de luz, 6 ondas de energia, 7 chão rachado em anel, 8 terra revirada, 9 cratera.
const DECAL_VERT = /* glsl */ `
  out vec2 vQ;
  void main(){ vQ = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const DECAL_FRAG = /* glsl */ `
  precision highp float;
  in vec2 vQ;
  uniform float uKind, uAlpha, uHeat, uAge, uSeed;
  uniform vec3 uDark, uGlow;
  layout(location = 0) out vec4 color;
  layout(location = 1) out vec4 info;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ return vn(p) * 0.55 + vn(p * 2.1 + 7.0) * 0.3 + vn(p * 4.3 + 13.0) * 0.15; }
  void main(){
    vec2 q = vQ;
    float r = length(q), ang = atan(q.y, q.x);
    float edge = r + (fbm(q * 2.6) - 0.5) * 0.42;
    int k = int(uKind + 0.5);
    float a = 0.0; vec3 col = uDark, glow = vec3(0.0);
    if (k == 0) {
      a = (1.0 - smoothstep(0.45, 1.0, edge)) * 0.92;
      float soot = fbm(q * 4.0 + 3.0);
      col = uDark * (0.45 + 0.9 * soot);
      // brasas: pontinhos que piscam, mais no meio, apagando com o tempo
      float emb = smoothstep(0.7, 0.82, fbm(q * 11.0 + 9.0)) * (1.0 - smoothstep(0.1, 0.8, edge));
      float vein = (1.0 - smoothstep(0.0, 0.06, abs(fbm(q * 3.2 + 1.0) - 0.5))) * (1.0 - smoothstep(0.2, 0.75, edge)) * 0.45;
      glow = uGlow * (emb + vein) * uHeat * (0.7 + 0.3 * sin(uAge * 6.0 + soot * 25.0));
    } else if (k == 1) {
      float ice = 1.0 - smoothstep(0.4, 1.0, edge);
      float cryst = smoothstep(0.55, 0.85, fbm(q * 7.0)) + 0.5 * (1.0 - smoothstep(0.0, 0.05, abs(fbm(q * 3.0 + 4.0) - 0.5)));
      col = mix(uDark, uDark * 2.0 + 0.04, clamp(cryst, 0.0, 1.0));
      a = ice * (0.38 + 0.35 * clamp(cryst, 0.0, 1.0));
      float spark = step(0.988, hash(floor(q * 26.0))) * (0.5 + 0.5 * sin(uAge * 9.0 + hash(floor(q * 26.0) + 1.0) * 30.0));
      glow = uGlow * (cryst * 0.18 * uHeat + spark * ice * 0.7);
    } else if (k == 2) {
      float pud = 1.0 - smoothstep(0.55, 0.8, edge);
      float rim = smoothstep(0.35, 0.72, edge) * pud;
      vec2 cell = floor(q * 4.5), f = fract(q * 4.5) - 0.5;
      float ph = fract(uAge * (0.5 + hash(cell)) + hash(cell + 3.0));
      float bub = (1.0 - smoothstep(0.02, 0.07, abs(length(f - (vec2(hash(cell + 5.0), hash(cell + 9.0)) - 0.5) * 0.4) - ph * 0.3))) * (1.0 - ph) * step(0.45, hash(cell + 11.0));
      col = mix(uDark, uDark * 3.0, rim + 0.3 * fbm(q * 5.0));
      a = pud * 0.88;
      glow = uGlow * (rim * 0.25 + bub * pud * 0.9) * max(uHeat, 0.35);
    } else if (k == 3) {
      float br = 0.0;
      for (int i = 0; i < 2; i++) {
        float fi = float(i);
        float w = abs(sin(ang * (5.0 + fi * 4.0) + fbm(q * (2.0 + fi * 2.0) + fi * 5.0) * 7.0));
        br = max(br, (1.0 - smoothstep(0.0, 0.07 + 0.1 * (1.0 - r), w)) * (1.0 - smoothstep(0.35 + 0.5 / (1.0 + fi), 1.0, r)));
      }
      float blot = 1.0 - smoothstep(0.05, 0.4, edge);
      a = max(br * 0.9, blot * 0.8);
      col = uDark;
      glow = uGlow * br * uHeat * (0.6 + 0.4 * step(0.5, fract(uAge * 13.0)));
    } else if (k == 4) {
      float tend = pow(abs(sin(ang * 4.0 + r * 6.0 + fbm(q * 2.0) * 4.0)), 5.0) * (1.0 - smoothstep(0.2, 1.0, r));
      float blot = 1.0 - smoothstep(0.2, 0.7, edge);
      a = max(tend * 0.85, blot * 0.8);
      col = uDark * (0.7 + 0.6 * fbm(q * 5.0));
      glow = uGlow * (tend * 0.6 + blot * 0.25) * uHeat;
    } else if (k == 5) {
      float ring = exp(-pow((r - 0.78) * 13.0, 2.0)), inner = exp(-pow((r - 0.56) * 22.0, 2.0)) * 0.7;
      float rays = pow(abs(cos(ang * 4.0)), 30.0) * (1.0 - smoothstep(0.15, 0.78, r));
      float scorch = (1.0 - smoothstep(0.0, 0.6, edge)) * 0.35;
      a = max(ring + inner + rays, scorch);
      col = uDark;
      glow = uGlow * (ring + inner + rays) * uHeat * 0.8;
    } else if (k == 6) {
      float rings = pow(0.5 + 0.5 * sin(r * 16.0 - uAge * 5.0), 8.0) * (1.0 - smoothstep(0.55, 1.0, r));
      a = rings * 0.8 + (1.0 - smoothstep(0.0, 0.5, edge)) * 0.3;
      col = uDark;
      glow = uGlow * rings * uHeat * 0.7;
    } else if (k == 7) {
      float ring = exp(-pow((edge - 0.72) * 7.0, 2.0));
      float cr = pow(abs(sin(ang * 6.0 + fbm(q * 3.0) * 6.0)), 26.0) * (1.0 - smoothstep(0.8, 1.0, r));
      a = max(max(ring * 0.55, cr * 0.9), (1.0 - smoothstep(0.0, 0.45, edge)) * 0.35);
      col = uDark;
      glow = uGlow * cr * uHeat * 0.5;
    } else if (k == 8) {
      a = (1.0 - smoothstep(0.35, 1.0, edge)) * (0.35 + 0.45 * fbm(q * 5.0));
      col = uDark * (0.8 + 0.6 * fbm(q * 7.0));
    } else {
      float rim = exp(-pow((edge - 0.78) * 6.5, 2.0)), hole = 1.0 - smoothstep(0.0, 0.66, edge);
      vec3 dirt = mix(vec3(0.05, 0.04, 0.032), uDark, 0.3);
      col = mix(dirt * 2.0, dirt * 0.5, hole);
      a = max(rim * 0.7, hole * 0.9);
      glow = uGlow * hole * uHeat * 0.35 * smoothstep(0.55, 0.75, fbm(q * 6.0));
    }
    a *= uAlpha;
    if (a < 0.01) discard;
    color = vec4(col + glow, a);
    info = vec4(0.0);
  }`;

// Coluna do céu: cilindro aberto; o miolo brilha mais que a borda, listras correndo para baixo.
// 0 chamas (ondula), 1 relâmpago (zigue-zague que muda), 2 luz (lisa, com raios).
const BEAM_VERT = /* glsl */ `
  uniform float uBottom, uTop, uR, uKind, uAge, uSeed;
  out vec2 vUv; out float vFace;
  float h1(float x){ return fract(sin(x * 127.1 + uSeed) * 43758.5453); }
  void main(){
    vec3 p = position;
    float y = mix(uBottom, uTop, p.y);
    vec3 w = vec3(p.x * uR, y, p.z * uR);
    if (uKind > 0.5 && uKind < 1.5) {
      float q = floor(uAge * 20.0), seg = y * 0.9;
      float i = floor(seg), f = fract(seg);
      float jx = mix(h1(i + q * 7.0), h1(i + 1.0 + q * 7.0), f) - 0.5;
      float jz = mix(h1(i + 50.0 + q * 3.0), h1(i + 51.0 + q * 3.0), f) - 0.5;
      w.xz += vec2(jx, jz) * 0.9 * smoothstep(0.0, 1.5, y);
    } else if (uKind < 0.5) {
      w.xz *= 1.0 + 0.12 * sin(y * 3.0 - uAge * 14.0);
    }
    vUv = vec2(uv.x, y);
    vec4 mv = modelViewMatrix * vec4(w, 1.0);
    vFace = abs(normalize(normalMatrix * normal).z);
    gl_Position = projectionMatrix * mv;
  }`;

const BEAM_FRAG = /* glsl */ `
  precision highp float;
  in vec2 vUv; in float vFace;
  uniform float uAlpha, uKind, uAge, uBottom, uSeed;
  uniform vec3 uCore, uEdge;
  layout(location = 0) out vec4 color;
  layout(location = 1) out vec4 info;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  void main(){
    float core = pow(vFace, uKind > 0.5 && uKind < 1.5 ? 1.2 : 2.2);
    float streak = vn(vec2(vUv.x * 10.0, vUv.y * (uKind > 1.5 ? 0.6 : 1.4) + uAge * (uKind < 0.5 ? 5.0 : 9.0)));
    float tip = smoothstep(uBottom, uBottom + 0.35, vUv.y + 0.35);
    float top = 1.0 - smoothstep(6.0, 9.0, vUv.y);
    float k = (0.45 + 0.9 * streak) * (0.3 + 0.7 * core) * tip * top * uAlpha * 0.9;
    if (k < 0.004) discard;
    vec3 c = mix(uEdge, uCore, core);
    color = vec4(c * k, k);
    info = vec4(0.0);
  }`;

type Part = THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;

export class EarthFx {
  pixelScale = 1;
  readonly group = new THREE.Group();
  /** Quanto cada criatura está acima do chão neste quadro (arremesso). */
  readonly lifts = new Map<string, number>();
  private stone: THREE.MeshStandardMaterial;
  private shards: THREE.InstancedMesh;
  private chunks: THREE.InstancedMesh;
  private cracks: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  private dust: Part[] = [];
  private glow: Part[] = [];
  private decals: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
  private beams: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial>[] = [];
  private decalGeom = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  private beamGeom = new THREE.CylinderGeometry(1, 1, 1, 20, 24, true).translate(0, 0.5, 0);
  private seeds = new THREE.BufferGeometry();
  private handleOf = new Map<string, number>();
  private idOf = new Map<number, string>();
  private nextHandle = 1;

  constructor(private time: { value: number }) {
    // um material para pilares e pedras: cor e brilho vêm do Rust por instância
    const stone = lit({ color: '#ffffff', mat: MAT.stone, roughness: 0.93, flatShading: true, pattern: 'noise' });
    const compile = stone.onBeforeCompile;
    stone.onBeforeCompile = (sh, r) => {
      compile.call(stone, sh, r);
      sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute vec4 aGlow;\nvarying vec4 vGlow;\nvoid main() {\n vGlow = aGlow;');
      sh.fragmentShader = sh.fragmentShader
        .replace('void main() {', 'varying vec4 vGlow;\nvoid main() {')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance += vGlow.rgb * mix(pow(1.0 - smoothstep(0.0, 0.5, vLocal.y), 2.0), 1.0, vGlow.a);`);
    };
    stone.customProgramCacheKey = () => 'lit-noise-earth';
    this.stone = stone;
    const shards = this.shards = new THREE.InstancedMesh(shardGeometry(), stone, MAX_SHARDS);
    const chunks = this.chunks = new THREE.InstancedMesh(chunkGeometry(), stone, MAX_CHUNKS);
    for (const m of [shards, chunks]) {
      const n = m.instanceMatrix.count;
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
      m.geometry.setAttribute('aGlow', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
      for (const a of [m.instanceMatrix, m.instanceColor, m.geometry.attributes.aGlow as THREE.InstancedBufferAttribute]) a.setUsage(THREE.DynamicDrawUsage);
      m.count = 0;
      m.frustumCulled = false;
      m.castShadow = true;
      m.receiveShadow = true;
      this.group.add(m);
    }

    // faixas de rachadura: uma malha fixa por faixa, reescrita quando o Rust manda pontos novos
    const index: number[] = [];
    for (let i = 0; i < CRACK_POINTS - 1; i++) { const a = 2 * i; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    for (let k = 0; k < MAX_CRACKS; k++) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(CRACK_POINTS * 6), 3));
      const data = new Float32Array(CRACK_POINTS * 4);
      for (let i = 0; i < CRACK_POINTS; i++) { data[4 * i + 1] = 1; data[4 * i + 3] = -1; }
      g.setAttribute('aData', new THREE.BufferAttribute(data, 2));
      g.setIndex(index);
      const mat = new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3, vertexShader: CRACK_VERT, fragmentShader: CRACK_FRAG,
        uniforms: { uReveal: { value: 0 }, uAlpha: { value: 0 }, uGlow: { value: 0 }, uSeed: { value: k * 7.31 },
          uDark: { value: new THREE.Color() }, uVein: { value: new THREE.Color() } },
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      });
      const mesh = new THREE.Mesh(g, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 1;
      mesh.visible = k === 0; // uma fica visível (alfa zero) para o shader compilar no carregamento
      this.cracks.push(mesh);
      this.group.add(mesh);
    }

    const seed = new Float32Array(N * 3);
    for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
    this.seeds.setAttribute('position', new THREE.BufferAttribute(seed, 3));
    for (let i = 0; i < POOL * 2; i++) {
      const add = i >= POOL;
      const mat = new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3, vertexShader: PART_VERT, fragmentShader: PART_FRAG,
        uniforms: {
          uAge: { value: -1 }, uDur: { value: 1 }, uScale: { value: 1 }, uSeed: { value: 0 }, uExtra: { value: 0 },
          uKind: { value: 0 }, uPix: { value: 2.6 }, uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector2() },
          uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() },
          uAdd: { value: add ? 1 : 0 },
        },
        transparent: true, depthWrite: false,
        blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      const pts = new THREE.Points(this.seeds, mat);
      pts.frustumCulled = false;
      pts.renderOrder = add ? 3 : 2;
      (add ? this.glow : this.dust).push(pts);
      this.group.add(pts);
    }

    // marcas no chão e colunas do céu: uma de cada fica visível (alfa zero) para compilar no carregamento
    for (let k = 0; k < MAX_DECALS; k++) {
      const mat = new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3, vertexShader: DECAL_VERT, fragmentShader: DECAL_FRAG,
        uniforms: { uKind: { value: 0 }, uAlpha: { value: 0 }, uHeat: { value: 0 }, uAge: { value: 0 }, uSeed: { value: 0 },
          uDark: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() } },
        transparent: true, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      });
      const m = new THREE.Mesh(this.decalGeom, mat);
      m.frustumCulled = false;
      m.renderOrder = 0;
      m.position.y = 0.008;
      m.visible = k === 0;
      this.decals.push(m);
      this.group.add(m);
    }
    for (let k = 0; k < MAX_BEAMS; k++) {
      const mat = new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3, vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG,
        uniforms: { uBottom: { value: 0 }, uTop: { value: 9 }, uR: { value: 1 }, uKind: { value: 0 }, uAge: { value: 0 },
          uSeed: { value: 0 }, uAlpha: { value: 0 }, uCore: { value: new THREE.Color() }, uEdge: { value: new THREE.Color() } },
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      });
      const m = new THREE.Mesh(this.beamGeom, mat);
      m.frustumCulled = false;
      m.renderOrder = 4;
      m.visible = k === 0;
      this.beams.push(m);
      this.group.add(m);
    }
  }

  /** Entrada comum de `earth_cast` e `hit_cast`: [agora, nível, semente/quando, conjurador x, z,
   *  área x, z, raio, forma, 0, (alvo x, z, código) × n]. Devolve os alvos achados. */
  private fill(e: SpellEvent, env: FxEnv, third: number, front = false): number {
    const cv = env.get(e.id)!;
    const sp = SPELL[e.spell];
    const area = sp ? spellArea(sp) : null;
    const tg = e.targets.filter((id) => id !== e.id)
      .map((id) => ({ id, v: env.get(id) })).filter((t) => !!t.v);
    const data = numbers(10 + 3 * tg.length);
    // área a partir do conjurador (Onda Trovejante, Braços de Hadar): o centro é ele
    const self = area && area.fromSelf && area.shape !== 'cone' && area.shape !== 'line';
    let at = self ? { x: cv.p.x, z: cv.p.z } : e.at ? { x: e.at.x + 0.5, z: e.at.y + 0.5 } : null;
    let size = at && area ? area.size : 0;
    if (front && !at && !tg.length) {
      // sem alvo nem ponto (Muralha de Energia): 3 quadrados à frente do conjurador
      at = { x: cv.p.x + Math.sin(cv.facing) * 3, z: cv.p.z + Math.cos(cv.facing) * 3 };
      size = 0.001;
    }
    data.set([this.time.value, e.level, third, cv.p.x, cv.p.z,
      at ? at.x : 0, at ? at.z : 0, size, area ? SHAPE[area.shape] : 1, 0]);
    tg.forEach((t, i) => {
      const h = this.nextHandle++;
      const old = this.handleOf.get(t.id);
      if (old !== undefined) this.idOf.delete(old);
      this.handleOf.set(t.id, h);
      this.idOf.set(h, t.id);
      data.set([t.v!.p.x, t.v!.p.z, h], 10 + 3 * i);
    });
    return tg.length;
  }

  /** Magia de dano comum (sem forma própria): o Rust registra os alvos pelo elemento e agenda o
   *  rescaldo da área para quando o efeito chega (`impact` s). */
  hitCast(e: SpellEvent, env: FxEnv, impact: number) {
    if (!core?.hit_cast || !env.get(e.id)) return;
    const sp = SPELL[e.spell];
    // ataque que errou: nada chega ao alvo
    if (!sp?.damage || !sp.damageType || e.hit === false) return;
    // a área antes: spellArea também usa o canal de texto do núcleo
    spellArea(sp);
    const n = this.fill(e, env, impact);
    upload(sp.damageType);
    core.hit_cast(n);
  }

  /** Magia de terra (ou outra com forma própria na TABLE)? Monta o efeito no Rust e devolve para
   *  onde olhar e quando atinge o alvo. */
  play(e: SpellEvent, env: FxEnv): { face: THREE.Vector3 | null; impact: number } | null {
    if (!core?.earth_cast) return null;
    // a área antes: spellArea também usa o canal de texto do núcleo
    const sp = SPELL[e.spell];
    if (sp) spellArea(sp);
    upload(e.spell);
    if (!core.earth_kind()) return null;
    if (!env.get(e.id)) return null;
    // a área já está no cache: preencher não usa mais o canal de texto
    const n = this.fill(e, env, Math.random(), true);
    upload(e.spell);
    const impact = core.earth_cast(n);
    if (impact < 0) return null;
    const data = numbers(3);
    return { face: data[2] ? new THREE.Vector3(data[0], 0, data[1]) : null, impact };
  }

  /** O golpe de uma magia acertou `id`: impacto do elemento, marca no chão, arremesso (terra) e,
   *  no crítico, a erupção. Devolve a classe do elemento para o número ('' se não era magia). */
  /** Impacto da magia no alvo: elemento do dano ('' se não é alvo de magia) e se o pilar o arremessa. */
  strike(id: string, height: number, amount: number, critical: boolean): { element: string; lifted: boolean } {
    const h = this.handleOf.get(id);
    if (h === undefined || !core?.earth_strike) return { element: '', lifted: false };
    const element = ELEMENT_CLASS[core.earth_strike(h, this.time.value, height, amount, critical)] ?? '';
    return { element, lifted: !!element && !!core.earth_lifted?.(h) };
  }

  /** Avança um quadro (chamado antes das figuras: `lifts` vale para este quadro). */
  update() {
    this.lifts.clear();
    if (!core?.earth_step) return;
    const n = core.earth_step(this.time.value);
    const b = numbers(n);
    let i = HEADER;
    for (const [m, count] of [[this.shards, b[0]], [this.chunks, b[1]]] as const) {
      if (count || m.count) {
        const mat = m.instanceMatrix.array, col = m.instanceColor!.array;
        const glow = m.geometry.attributes.aGlow as THREE.InstancedBufferAttribute;
        for (let k = 0; k < count; k++, i += INSTANCE) {
          mat.set(b.subarray(i, i + 16), 16 * k);
          col.set(b.subarray(i + 16, i + 19), 3 * k);
          glow.array.set(b.subarray(i + 19, i + 23), 4 * k);
        }
        m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = glow.needsUpdate = true;
      }
      m.count = count;
    }
    const seen = new Set<number>();
    for (let k = 0; k < b[2]; k++, i += CRACK) {
      const slot = b[i], fresh = b[i + 5];
      const mesh = this.cracks[slot];
      seen.add(slot);
      if (fresh) {
        const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
        const data = mesh.geometry.attributes.aData as THREE.BufferAttribute;
        for (let j = 0; j < fresh; j++) {
          const o = i + CRACK + 5 * j;
          pos.setXYZ(2 * j, b[o], 0.012, b[o + 1]);
          pos.setXYZ(2 * j + 1, b[o + 2], 0.012, b[o + 3]);
          data.setX(2 * j, b[o + 4]);
          data.setX(2 * j + 1, b[o + 4]);
        }
        pos.needsUpdate = data.needsUpdate = true;
      }
      const u = mesh.material.uniforms;
      u.uReveal.value = b[i + 1];
      u.uAlpha.value = b[i + 2];
      u.uGlow.value = b[i + 3];
      u.uDark.value.setRGB(b[i + 6], b[i + 7], b[i + 8]);
      u.uVein.value.setRGB(b[i + 9], b[i + 10], b[i + 11]);
      mesh.visible = true;
      i += 5 * fresh;
    }
    this.cracks.forEach((m, k) => {
      if (!seen.has(k)) { m.visible = k === 0; m.material.uniforms.uAlpha.value = 0; }
    });
    for (let k = 0; k < b[3]; k++, i += 2) {
      const id = this.idOf.get(b[i]);
      if (id) this.lifts.set(id, b[i + 1]);
    }
    let nd = 0, ng = 0;
    for (let k = 0; k < b[4]; k++, i += BURST) {
      const kind = b[i];
      const pts = NORMAL_KINDS.has(kind) ? this.dust[nd++] : this.glow[ng++];
      if (!pts) continue;
      const u = pts.material.uniforms;
      u.uKind.value = kind;
      u.uA.value.set(b[i + 1], b[i + 2], b[i + 3]);
      u.uB.value.set(b[i + 4], b[i + 5]);
      u.uAge.value = b[i + 6];
      u.uDur.value = b[i + 7];
      u.uScale.value = b[i + 8];
      u.uSeed.value = b[i + 9];
      u.uExtra.value = b[i + 10];
      u.uC1.value.setRGB(b[i + 11], b[i + 12], b[i + 13]);
      u.uC2.value.setRGB(b[i + 14], b[i + 15], b[i + 16]);
      u.uPix.value = 2.6 * Math.max(0.5, this.pixelScale);
    }
    for (let k = nd; k < POOL; k++) this.dust[k].material.uniforms.uAge.value = -1;
    for (let k = ng; k < POOL; k++) this.glow[k].material.uniforms.uAge.value = -1;
    let k = 0;
    for (; k < b[6] && k < MAX_DECALS; k++, i += DECAL) {
      const m = this.decals[k], u = m.material.uniforms;
      m.position.x = b[i]; m.position.z = b[i + 1];
      m.scale.setScalar(Math.max(0.01, b[i + 2]));
      m.rotation.y = b[i + 3];
      u.uKind.value = b[i + 4];
      u.uAlpha.value = b[i + 5];
      u.uHeat.value = b[i + 6];
      u.uAge.value = b[i + 7];
      u.uSeed.value = b[i + 8];
      u.uDark.value.setRGB(b[i + 9], b[i + 10], b[i + 11]);
      u.uGlow.value.setRGB(b[i + 12], b[i + 13], b[i + 14]);
      m.visible = true;
    }
    for (let j = k; j < MAX_DECALS; j++) { this.decals[j].visible = j === 0; if (j === 0 && k === 0) this.decals[0].material.uniforms.uAlpha.value = 0; }
    k = 0;
    for (; k < b[7] && k < MAX_BEAMS; k++, i += BEAM) {
      const m = this.beams[k], u = m.material.uniforms;
      m.position.set(b[i], 0, b[i + 1]);
      u.uR.value = b[i + 2];
      u.uTop.value = b[i + 3];
      u.uBottom.value = b[i + 4];
      u.uAlpha.value = b[i + 5];
      u.uKind.value = b[i + 6];
      u.uSeed.value = b[i + 7];
      u.uAge.value = b[i + 8];
      u.uCore.value.setRGB(b[i + 9], b[i + 10], b[i + 11]);
      u.uEdge.value.setRGB(b[i + 12], b[i + 13], b[i + 14]);
      m.visible = true;
    }
    for (let j = k; j < MAX_BEAMS; j++) { this.beams[j].visible = j === 0; if (j === 0 && k === 0) this.beams[0].material.uniforms.uAlpha.value = 0; }
    if (b[5] > 0) shake(b[5]);
    if (b[8] > 0) punch(b[8]);
  }

  /** Troca de cena: some com tudo. */
  clear() {
    core?.earth_clear?.();
    this.handleOf.clear();
    this.idOf.clear();
    this.lifts.clear();
    this.shards.count = this.chunks.count = 0;
    this.cracks.forEach((m, k) => { m.visible = k === 0; m.material.uniforms.uAlpha.value = 0; });
    for (const p of [...this.dust, ...this.glow]) p.material.uniforms.uAge.value = -1;
    for (const m of [...this.decals, ...this.beams]) { m.visible = m === this.decals[0] || m === this.beams[0]; m.material.uniforms.uAlpha.value = 0; }
  }

  dispose() {
    this.clear();
    for (const m of [this.shards, this.chunks]) { m.geometry.dispose(); m.dispose(); }
    this.stone.dispose();
    for (const m of this.cracks) { m.geometry.dispose(); m.material.dispose(); }
    for (const p of [...this.dust, ...this.glow]) p.material.dispose();
    for (const m of [...this.decals, ...this.beams]) m.material.dispose();
    this.decalGeom.dispose();
    this.beamGeom.dispose();
    this.seeds.dispose();
  }
}
