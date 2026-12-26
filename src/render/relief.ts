import * as THREE from 'three';
import { core, numbers } from '../rust/core';

// Relevo de verdade nas texturas (parallax occlusion mapping com sombra própria).
// O núcleo em Rust (rust/src/relief.rs) gera o mapa de altura de cada camada, decide a
// profundidade, a qualidade e quais luzes lançam a sombra. Aqui ficam só os uniformes
// compartilhados e o GLSL que percorre o raio. Sem o núcleo (?motor=ts) o relevo fica
// desligado e as superfícies usam só o normal map.

/** 7 da masmorra + 14 da cidade (RECIPES, rust/src/relief.rs). */
const LAYER_COUNT = 21;
/** Onde começam as camadas da cidade. */
export const TOWN_RELIEF = 7;

/** Uniformes do relevo, os mesmos objetos em todos os materiais (atualizar um atualiza todos). */
export const reliefU = {
  /** x = ligado, y = passos mín, z = passos máx, w = passos da sombra. */
  uRelief: { value: new THREE.Vector4(0, 8, 32, 16) },
  /** x = passos de bisseção, y = deslocamento (pixels) abaixo do qual o relevo some. */
  uRelief2: { value: new THREE.Vector2(4, 0.6) },
  /** Até 4 luzes pontuais escolhidas pelo núcleo: posição no mundo e força (0 = vaga vazia). */
  uReliefLights: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) },
  /** Sol/lua: direção para a luz (mundo) e força. */
  uReliefSun: { value: new THREE.Vector4() },
  /** Profundidade de cada camada, em unidades do mundo. */
  uReliefDepth: { value: new Array<number>(LAYER_COUNT).fill(0) },
};

let level = 3;
let heights = false;

// Materiais com relevo: com o nível 0 o código do relevo sai do shader (variante sem o
// `#define RELIEF`), em vez de só pular um ramo que o desenho por software paga do mesmo jeito.
// Referências fracas: objetos de cena trocados sem dispose não ficam presos aqui.
const mats = new Set<WeakRef<THREE.Material>>();
// O define só muda em `syncRelief` (sob o véu): trocar no meio da partida recompilaria pisos e paredes
// justamente quando os quadros já estão lentos. Até lá, o nível 0 desliga o relevo pelo uniforme.
let defined = !!core && level > 0;
function syncDefine(m: THREE.Material) {
  const d = (m.defines ??= {});
  const on = defined;
  if (('RELIEF' in d) === on) return;
  if (on) d.RELIEF = ''; else delete d.RELIEF;
  m.needsUpdate = true;
}
/** Registra um material que usa `reliefGLSL` (o define RELIEF segue o nível). */
export function trackRelief<M extends THREE.Material>(m: M): M {
  const ref = new WeakRef<THREE.Material>(m);
  mats.add(ref);
  m.addEventListener('dispose', () => mats.delete(ref));
  syncDefine(m);
  return m;
}
/** Põe a variante do nível atual nos materiais; chame só com a cena coberta, antes de compilar. */
export function syncRelief() {
  defined = !!core && level > 0;
  for (const ref of mats) {
    const m = ref.deref();
    if (m) syncDefine(m); else mats.delete(ref);
  }
}

function apply() {
  const r = reliefU.uRelief.value;
  if (!core || !heights) { r.x = 0; return; }
  numbers(6);
  core.relief_settings(level);
  const s = numbers(6);
  r.set(s[0], s[1], s[2], s[3]);
  reliefU.uRelief2.value.set(s[4], s[5]);
}

/** As alturas chegaram (texturas carregadas pelo núcleo): liga o relevo. */
export function reliefReady() {
  if (!core) return;
  for (let i = 0; i < LAYER_COUNT; i++) reliefU.uReliefDepth.value[i] = core.relief_depth(i);
  heights = true;
  apply();
}

/** Nível de qualidade atual (0 = só normal map … 3 = máximo). */
export const reliefLevel = () => level;

export function setReliefLevel(l: number) {
  level = Math.max(0, Math.min(3, Math.round(l)));
  apply();
}

/** Ajuste automático junto com a resolução (Renderer.adapt). */
export function adaptRelief(fps: number, scale: number, fastWindows: number) {
  if (!core) return;
  const next = core.relief_adapt(fps, scale, level, fastWindows);
  if (next !== level) { level = next; apply(); }
}

/** A cada quadro: quadros lentos demais para a média do Renderer também baixam o relevo (Rust). */
export function slowRelief(dt: number) {
  if (!core) return;
  const next = core.relief_slow(dt, level);
  if (next !== level) { level = next; apply(); }
}

// ---------------------------------------------------------------- contorno

/** Atributo por vértice/instância dos materiais de pedra com contorno (`wallMaterial(..., true)`):
 * caixa = [meia largura x, y, z, faces livres]; redonda = [k, topo y, raio do topo, 64 + topo livre]. */
const setRelief = (g: THREE.BufferGeometry, v: ArrayLike<number>) => {
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) a.set([v[0], v[1], v[2], v[3]], i * 4);
  g.setAttribute('aRelief', new THREE.BufferAttribute(a, 4));
};

/** Peças sem contorno (arcos, toros) num material com contorno: relevo comum. */
export function reliefPlain(...meshes: THREE.Mesh[]) {
  for (const m of meshes) setRelief(m.geometry, [0, 0, 0, 0]);
}

/** Caixas encostadas (no referencial do grupo): o núcleo decide as faces livres. */
export function reliefBoxes(meshes: THREE.Mesh[], floorY = 0) {
  if (!core) return reliefPlain(...meshes);
  const b = numbers(meshes.length * 6);
  const half: number[][] = [];
  meshes.forEach((m, i) => {
    const p = (m.geometry as THREE.BoxGeometry).parameters;
    const h = [p.width / 2, p.height / 2, p.depth / 2];
    half.push(h);
    // caixa girada em y (ameias): a caixa alinhada que a contém
    const c = Math.abs(Math.cos(m.rotation.y)), s = Math.abs(Math.sin(m.rotation.y));
    b.set([m.position.x, m.position.y, m.position.z, c * h[0] + s * h[2], h[1], s * h[0] + c * h[2]], i * 6);
  });
  core.relief_box_faces(meshes.length, floorY);
  const out = numbers(meshes.length * 6);
  meshes.forEach((m, i) => setRelief(m.geometry, [half[i][0], half[i][1], half[i][2], out[i]]));
}

/** Paredes da grade (caixas 1×H×1 instanciadas): faces livres por instância e, como filho
 * da malha das paredes (sai junto com ela), as pedras saltadas do topo. */
export function reliefWalls(wall: THREE.InstancedMesh, cells: [number, number][], H: number) {
  const n = cells.length;
  const a = new Float32Array(n * 4);
  if (core) {
    const b = numbers(n * 6);
    cells.forEach(([x, y], i) => b.set([x + 0.5, H / 2, y + 0.5, 0.5, H / 2, 0.5], i * 6));
    core.relief_box_faces(n, 0);
    const masks = numbers(n * 6).slice(0, n);
    cells.forEach((_, i) => a.set([0.5, H / 2, 0.5, masks[i]], i * 4));
    // pedras do topo (Rust): caixas giradas em y, todas as faces livres menos o fundo
    const c = numbers(n * 3);
    cells.forEach(([x, y], i) => c.set([x, y, masks[i]], i * 3));
    const count = core.relief_crown(n, H);
    if (count) {
      const st = numbers(Math.max(count * 7, n * 3));
      const crown = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), wall.material, count);
      const attr = new Float32Array(count * 4);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
      const up = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i < count; i++) {
        const o = i * 7;
        m.compose(p.set(st[o], st[o + 1], st[o + 2]), q.setFromAxisAngle(up, st[o + 6]), sc.set(st[o + 3] * 2, st[o + 4] * 2, st[o + 5] * 2));
        crown.setMatrixAt(i, m);
        attr.set([0.5, 0.5, 0.5, 1 | 2 | 4 | 16 | 32], i * 4);
      }
      crown.geometry.setAttribute('aRelief', new THREE.InstancedBufferAttribute(attr, 4));
      crown.castShadow = crown.receiveShadow = true;
      wall.add(crown);
      wall.addEventListener('dispose', () => { crown.geometry.dispose(); crown.dispose(); });
    }
  }
  wall.geometry.setAttribute('aRelief', new THREE.InstancedBufferAttribute(a, 4));
}

/** Peça redonda em volta do eixo y local (`radius` = raio médio, `scale` = escala do grupo):
 * mapeamento cilíndrico sem costura e contorno que segue o raio; topo livre recorta em cima. */
export function reliefRound(m: THREE.Mesh, radius: number, scale = 1, topY = 0, topR = radius, topFree = false) {
  if (!core) return reliefPlain(m);
  numbers(4);
  core.relief_round(radius * scale, topY, topR, topFree ? 1 : 0);
  setRelief(m.geometry, numbers(4));
}

const tmp = new THREE.Vector3();
/** Passa as luzes da cena para o núcleo escolher as que lançam a sombra do relevo. */
export function updateReliefLights(lights: THREE.PointLight[], sun: THREE.DirectionalLight, focus: THREE.Vector3) {
  if (!core || !reliefU.uRelief.value.x) return;
  const n = lights.length;
  const size = Math.max(n * 5 + 7, 20);
  const b = numbers(size);
  lights.forEach((l, i) => {
    l.getWorldPosition(tmp);
    const on = l.parent ? l.intensity : 0; // `visible` é sempre falso (lightpool.ts)
    b[i * 5] = tmp.x; b[i * 5 + 1] = tmp.y; b[i * 5 + 2] = tmp.z; b[i * 5 + 3] = on; b[i * 5 + 4] = l.distance;
  });
  tmp.subVectors(sun.position, sun.target.position);
  b[n * 5] = tmp.x; b[n * 5 + 1] = tmp.y; b[n * 5 + 2] = tmp.z; b[n * 5 + 3] = sun.intensity;
  b[n * 5 + 4] = focus.x; b[n * 5 + 5] = focus.y; b[n * 5 + 6] = focus.z;
  core.relief_lights(n);
  const out = numbers(size);
  reliefU.uReliefLights.value.forEach((v, i) => v.set(out[i * 4], out[i * 4 + 1], out[i * 4 + 2], out[i * 4 + 3]));
  reliefU.uReliefSun.value.set(out[16], out[17], out[18], out[19]);
}

/**
 * GLSL do relevo. `height` é a expressão da altura (0 = fundo, 1 = topo) em `uv`, lida com
 * `textureGrad(..., rDx, rDy)` para não estourar o mip nas bordas das pedras.
 */
export const reliefGLSL = (height: string) => /* glsl */ `
  uniform vec4 uRelief; uniform vec2 uRelief2;
  vec2 rDx; vec2 rDy;
  #ifdef RELIEF
  uniform vec4 uReliefLights[4]; uniform vec4 uReliefSun;
  uniform float uReliefDepth[${LAYER_COUNT}];
  float reliefDepthAt(vec2 uv){ return 1.0 - (${height}); }

  // Percorre o raio de visão dentro do relevo. V: direção do olho em espaço tangente
  // (x = +u, y = +v, z = para fora). depthUV: profundidade máxima em unidades de uv.
  // Devolve o uv atingido; d = profundidade normalizada do ponto (0 = topo, 1 = fundo).
  vec2 reliefMarch(vec2 uv, vec3 V, float depthUV, out float d) {
    d = 0.0;
    vec2 shift = -V.xy / max(V.z, 0.1) * depthUV;
    // deslocamento máximo em pixels: decide os passos e some com a distância
    float px = length(shift) / max(max(length(rDx), length(rDy)), 1e-6);
    float fade = smoothstep(uRelief2.y, uRelief2.y * 3.0, px);
    if (fade <= 0.0) return uv;
    shift *= fade;
    float n = clamp(ceil(px * 0.6), uRelief.y, uRelief.z);
    vec2 duv = shift / n;
    float dz = 1.0 / n;
    // camada do raio (rz) contra a profundidade da superfície (sd), da frente para o fundo
    vec2 cur = uv; float rz = 0.0; float sd = reliefDepthAt(cur);
    vec2 prev = uv; float prz = 0.0; float psd = sd;
    for (int i = 0; i < 64; i++) {
      if (float(i) >= n || rz >= sd) break;
      prev = cur; prz = rz; psd = sd;
      cur += duv; rz += dz; sd = reliefDepthAt(cur);
    }
    // bisseção entre a última amostra acima e a primeira abaixo da superfície
    for (int j = 0; j < 6; j++) {
      if (float(j) >= uRelief2.x) break;
      vec2 mid = 0.5 * (prev + cur); float mz = 0.5 * (prz + rz); float ms = reliefDepthAt(mid);
      if (mz >= ms) { cur = mid; rz = mz; sd = ms; } else { prev = mid; prz = mz; psd = ms; }
    }
    // interseção linear entre as duas
    float a = psd - prz, b = rz - sd;
    float t = clamp(a / max(a + b, 1e-5), 0.0, 1.0);
    d = mix(prz, rz, t) * fade;
    return mix(prev, cur, t);
  }

  // Sombra própria: do ponto atingido sobe em direção à luz (L em espaço tangente).
  // O bloqueador mais próximo escurece mais. 1 = iluminado.
  float reliefShadow(vec2 uv, float d, vec3 L, float depthUV) {
    float n = uRelief.w;
    if (n < 1.0 || d <= 0.002 || L.z <= 0.0) return 1.0;
    vec2 shift = L.xy / max(L.z, 0.12) * depthUV * d;
    float occl = 0.0;
    for (int i = 1; i <= 32; i++) {
      if (float(i) > n) break;
      float f = float(i) / n;
      float above = d * (1.0 - f) - reliefDepthAt(uv + shift * f);
      occl = max(occl, above * (1.0 - 0.6 * f));
    }
    return 1.0 - smoothstep(0.0, 0.12, occl);
  }

  // Luz dominante neste ponto: a que mais ilumina a face entre o sol e as vagas do núcleo.
  // xyz = direção para a luz (mundo), w = força (0 = nenhuma).
  vec4 reliefLight(vec3 wpos, vec3 wn) {
    vec4 best = vec4(uReliefSun.xyz, uReliefSun.w * max(dot(wn, uReliefSun.xyz), 0.0));
    for (int i = 0; i < 4; i++) {
      vec4 l = uReliefLights[i];
      if (l.w <= 0.0) continue;
      vec3 dv = l.xyz - wpos;
      float d2 = dot(dv, dv);
      vec3 L = dv * inversesqrt(max(d2, 1e-4));
      float s = l.w / (1.0 + d2) * max(dot(wn, L), 0.0);
      if (s > best.w) best = vec4(L, s);
    }
    return best;
  }
  #endif
`;

/** Vai logo depois de `lights_physical_pars_fragment`: a sombra do relevo escurece as luzes diretas
 * que vêm do mesmo lado da luz dominante (as outras e a luz ambiente não mudam). */
export const RELIEF_LIGHTS_GLSL = /* glsl */ `
  #ifdef RELIEF
  float rShade = 1.0; vec3 rLightV = vec3(0.0, 0.0, 1.0);
  void RE_Direct_Relief(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
    IncidentLight l = directLight;
    l.color *= mix(1.0, rShade, smoothstep(0.55, 0.95, dot(l.direction, rLightV)));
    RE_Direct_Physical(l, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  }
  #undef RE_Direct
  #define RE_Direct RE_Direct_Relief
  #endif
`;

/**
 * Relevo com contorno (vai depois de `reliefGLSL`, só nos materiais com `#define RELIEF_SOLID`).
 * O raio anda em 3D dentro do volume da peça: a pedra só existe abaixo da superfície de cada
 * face livre (a do pixel e, perto da quina ou do topo, a vizinha). Se o raio sai do volume por
 * uma face livre antes de achar pedra, o pixel é descartado: a borda ganha os dentes do relevo.
 * Faces cobertas (emendas entre blocos) não limitam: o raio segue para o bloco vizinho.
 * Peças redondas: a face é o cilindro de raio vRad em volta do eixo do objeto.
 */
export const RELIEF_SOLID_GLSL = /* glsl */ `
  flat varying vec4 vRel; flat varying vec3 vObj; flat varying vec3 vAxX; flat varying float vTopY; varying float vRad;
  bool rRound() { return vRel.w > 63.5; }
  bool rBox() { return vRel.w > 0.5 && vRel.w < 63.5 && vRel.x > 0.0; }
  float rBit(float m, float b) { return mod(floor(m / b + 0.01), 2.0); }
  #ifdef RELIEF
  // profundidade (0..1) do relevo da face plana de normal wn, no ponto p (mesmo mapeamento do material)
  float rPlanar(vec3 wn, vec3 p) {
    vec3 a = abs(wn);
    return reliefDepthAt((a.y > 0.5 ? p.xz : (a.x > a.z ? p.zy : p.xy)) * 0.6);
  }
  vec2 rCylUV(vec3 p) { vec2 d = p.xz - vObj.xz; return vec2(atan(d.x, d.y) * vRel.x, p.y * 0.6); }
  // > 0: ar; <= 0: pedra. ex = menor distância para dentro das faces livres (< 0: saiu).
  // dd = profundidade do ponto no relevo (0..1) para o escurecimento das juntas.
  float rSolid(vec3 p, float depthW, out float ex, out float dd) {
    float S = -1.0; ex = 1.0; dd = 0.0;
    if (rRound()) {
      float e = vRad - length(p.xz - vObj.xz);
      ex = e;
      if (e < depthW) { float nd = reliefDepthAt(rCylUV(p)) * depthW; S = max(S, nd - e); dd = max(dd, min(e, nd)); }
      if (rBit(vRel.w - 64.0, 4.0) > 0.5) {
        e = vTopY - p.y; ex = min(ex, e);
        if (e < depthW) { float nd = reliefDepthAt(p.xz * 0.6) * depthW; S = max(S, nd - e); dd = max(dd, min(e, nd)); }
      }
    } else {
      vec3 q = p - vObj;
      vec3 axZ = cross(vAxX, vec3(0.0, 1.0, 0.0));
      vec3 pl = vec3(dot(q, vAxX), q.y, dot(q, axZ));
      for (int i = 0; i < 3; i++) {
        float c = i == 0 ? pl.x : (i == 1 ? pl.y : pl.z);
        float h = i == 0 ? vRel.x : (i == 1 ? vRel.y : vRel.z);
        if (rBit(vRel.w, exp2(float(i * 2) + (c < 0.0 ? 1.0 : 0.0))) < 0.5) continue;
        float e = h - abs(c);
        ex = min(ex, e);
        if (e < depthW) {
          vec3 wn = i == 0 ? vAxX : (i == 1 ? vec3(0.0, 1.0, 0.0) : axZ);
          float nd = rPlanar(wn, p) * depthW;
          S = max(S, nd - e); dd = max(dd, min(e, nd));
        }
      }
    }
    dd /= depthW;
    return S;
  }
  // P0: ponto da face (mundo); Vw: direção do olho; Vz: cosseno com a face; px: deslocamento
  // máximo em pixels (decide os passos e some com a distância, como no reliefMarch).
  vec3 reliefSolidMarch(vec3 P0, vec3 Vw, float Vz, float depthW, float px, out float d) {
    d = 0.0;
    float fade = smoothstep(uRelief2.y, uRelief2.y * 3.0, px);
    if (fade <= 0.0) return P0;
    float n = clamp(ceil(px * 0.6), uRelief.y, uRelief.z);
    float dt = depthW / max(Vz, 0.1) * fade / n;
    vec3 D = -Vw;
    float ex, dd, pdd;
    float t = 0.0, pt = 0.0;
    float s = rSolid(P0, depthW, ex, dd), ps = s;
    for (int i = 0; i < 64; i++) {
      if (float(i) >= n || s <= 0.0) break;
      pt = t; ps = s;
      t += dt;
      s = rSolid(P0 + D * t, depthW, ex, dd);
      // saiu do volume por uma face livre sem achar pedra: aqui é ar (contorno do relevo)
      if (ex < -0.002 * fade) discard;
    }
    if (s <= 0.0 && t > 0.0) {
      for (int j = 0; j < 6; j++) {
        if (float(j) >= uRelief2.x) break;
        float mt = 0.5 * (pt + t);
        float ms = rSolid(P0 + D * mt, depthW, ex, pdd);
        if (ms <= 0.0) { t = mt; s = ms; dd = pdd; } else { pt = mt; ps = ms; }
      }
      t = mix(pt, t, clamp(ps / max(ps - s, 1e-6), 0.0, 1.0));
    }
    d = dd * fade;
    return P0 + D * t;
  }
  #endif
`;

// atalho de depuração no console (só em desenvolvimento): __relief(0..3), __reliefLevel()
if (import.meta.env.DEV) Object.assign(window, { __relief: setReliefLevel, __reliefLevel: reliefLevel });
