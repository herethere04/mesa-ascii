import * as THREE from 'three';
import type { Container } from '../game/types';
import { core, numbers } from '../rust/core';
import { LID_OPEN, type ContainerParts } from './builders';
import { punch, shake } from './juice';

// Abertura "suculenta" do baú, em 7 tempos: balança e amassa, estica, a tampa bate, o ouro acende
// com raios girando, uma onda de luz corre no chão, estrelas saltam e estouram, pó mágico sobe.
// Toda a linha do tempo, as curvas e a aleatoriedade das partículas ficam no Rust
// (`rust/src/chestfx.rs`, `chest_frame`); aqui só o desenho (GLSL) e a aplicação do quadro.
// O cadeado (peça solta do corpo) também vem do Rust: acompanha o baú, a alça abre, cai girando e quica.
// O saquinho tem uma versão menor (`bag_frame`): amassa, a boca abre, estrelinhas e pó.
// Sem o núcleo (?motor=ts) a tampa só abre. Sem PointLight nova: a "luz" é o brilho do ouro (glow)
// e os efeitos aditivos, que escrevem gInfo = 0 como os de spellfx.ts. Tudo no relógio FX_TIME.

const GOLD = new THREE.Color('#ffc955');
const WARM = new THREE.Color('#fff1c4');

const FRAG_HEAD = /* glsl */ `
  precision highp float;
  layout(location = 0) out vec4 outColor;
  layout(location = 1) out vec4 gInfo;
`;

/** Cone de raios saindo da boca do baú: faixas que giram devagar e somem para cima. */
function raysMaterial() {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: { uAlpha: { value: 0 }, uSpin: { value: 0 }, uColor: { value: GOLD.clone() }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      out vec2 vUv; out float vFacing;
      void main(){
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        vFacing = abs(dot(n, normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: FRAG_HEAD + /* glsl */ `
      in vec2 vUv; in float vFacing;
      uniform float uAlpha, uSpin, uTime; uniform vec3 uColor;
      void main(){
        float a = vUv.x * 6.2831853;
        float s1 = pow(0.5 + 0.5 * sin(a * 7.0 + uSpin), 4.0);
        float s2 = pow(0.5 + 0.5 * sin(a * 12.0 - uSpin * 1.7 + 1.3), 8.0);
        float s3 = pow(0.5 + 0.5 * sin(a * 4.0 + uSpin * 0.6 + 4.0), 4.0);
        float rays = s1 * 0.9 + s2 * 0.7 + s3 * 0.35 + 0.06;
        // pulsa de leve, como luz viva
        rays *= 0.85 + 0.15 * sin(uTime * 5.0 + a * 3.0);
        float h = vUv.y;
        float fall = pow(1.0 - h, 1.7) * smoothstep(0.0, 0.06, h);
        float edge = smoothstep(0.05, 0.6, vFacing);
        float v = rays * fall * edge * uAlpha;
        if (v < 0.002) discard;
        vec3 c = mix(uColor, vec3(1.0, 0.96, 0.82), (1.0 - h) * 0.6) * 1.25;
        outColor = vec4(c * v, v);
        gInfo = vec4(0.0);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
}

/** Onda de luz no chão: retângulo arredondado (a planta do baú) crescendo, borda forte e miolo suave. */
function ringMaterial() {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: { uR: { value: 0 }, uAlpha: { value: 0 }, uColor: { value: WARM.clone() } },
    vertexShader: /* glsl */ `
      uniform float uR; out vec2 vP;
      void main(){
        vec2 ext = vec2(0.35, 0.225) + uR + 0.12;
        vP = position.xy * ext;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(vP.x, 0.0, vP.y, 1.0);
      }`,
    fragmentShader: FRAG_HEAD + /* glsl */ `
      in vec2 vP; uniform float uR, uAlpha; uniform vec3 uColor;
      float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
      void main(){
        float r = 0.06 + uR * 0.45;
        float d = box(vP, vec2(0.35, 0.225) + uR, r);
        float w = 0.025 + uR * 0.025;
        float line = exp(-abs(d) / w);
        float fill = (1.0 - smoothstep(-0.02, 0.0, d)) * 0.28 * smoothstep(-uR - 0.3, 0.0, d);
        float v = (line + fill) * uAlpha;
        if (v < 0.002) discard;
        outColor = vec4(uColor * v * 1.6, v);
        gInfo = vec4(0.0);
      }`,
    // (x, y) do plano vira (x, z) no chão: a troca inverte a face, então desenha dos dois lados
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
}

/** Estrelas (uKind 0: cinco pontas, cheias ou só o contorno) e pó mágico (uKind 1: faísca em cruz). */
function spriteMaterial(kind: number) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: { uKind: { value: kind }, uHalfH: { value: 430 } },
    vertexShader: /* glsl */ `
      in float aSize; in float aAlpha; in float aSpin; in float aHollow;
      uniform float uHalfH;
      out float vAlpha; out float vSpin; out float vHollow;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        vAlpha = aAlpha; vSpin = aSpin; vHollow = aHollow;
        gl_PointSize = aAlpha > 0.0 ? aSize * 2.6 * projectionMatrix[1][1] * uHalfH / max(0.3, -mv.z) : 0.0;
      }`,
    fragmentShader: FRAG_HEAD + /* glsl */ `
      in float vAlpha; in float vSpin; in float vHollow;
      uniform int uKind;
      float star5(vec2 p, float r, float rf){
        const vec2 k1 = vec2(0.809016994375, -0.587785252292);
        const vec2 k2 = vec2(-k1.x, k1.y);
        p.x = abs(p.x);
        p -= 2.0 * max(dot(k1, p), 0.0) * k1;
        p -= 2.0 * max(dot(k2, p), 0.0) * k2;
        p.x = abs(p.x);
        p.y -= r;
        vec2 ba = rf * vec2(-k1.y, k1.x) - vec2(0.0, 1.0);
        float h = clamp(dot(p, ba) / dot(ba, ba), 0.0, r);
        return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);
      }
      void main(){
        vec2 p = (gl_PointCoord - 0.5) * vec2(1.0, -1.0);
        float v; vec3 c;
        if (uKind == 0) {
          float cs = cos(vSpin), sn = sin(vSpin);
          p = mat2(cs, -sn, sn, cs) * p;
          float d = star5(p, 0.3, 0.5) - 0.035;
          float aa = 0.012;
          float fill = 1.0 - smoothstep(-aa, aa, d);
          float rim = 1.0 - smoothstep(0.016 - aa, 0.016 + aa, abs(d + 0.012));
          float shape = mix(fill, rim, vHollow);
          float halo = exp(-max(d, 0.0) * 22.0) * 0.22 * (1.0 - vHollow * 0.6);
          // miolo quase branco, borda dourada
          float core = 1.0 - smoothstep(-0.12, 0.0, d);
          c = mix(vec3(1.0, 0.74, 0.22), vec3(1.0, 0.96, 0.78), core * (1.0 - vHollow)) * 1.5;
          v = max(shape, halo);
        } else {
          float r = length(p);
          float glowP = exp(-r * r * 90.0);
          float cross = max(0.0, 1.0 - abs(p.x) * 26.0) * max(0.0, 1.0 - abs(p.y) * 2.4)
                      + max(0.0, 1.0 - abs(p.y) * 26.0) * max(0.0, 1.0 - abs(p.x) * 2.4);
          v = (glowP + cross * 0.55) * (1.0 - smoothstep(0.35, 0.5, r));
          c = vec3(1.0, 0.86, 0.5) * 2.6;
        }
        v *= vAlpha;
        if (v < 0.004) discard;
        outColor = vec4(c * v, v);
        gInfo = vec4(0.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}

type Sprites = THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
interface Slot { group: THREE.Group; rays: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; ring: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; stars: Sprites; dust: Sprites }
interface Play { parts: ContainerParts; start: number; prev: number; seed: number; rich: boolean; slot: Slot | null; bag: boolean }

function sprites(n: number, kind: number): Sprites {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  for (const name of ['aSize', 'aAlpha', 'aSpin', 'aHollow']) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
  const pts = new THREE.Points(g, spriteMaterial(kind));
  pts.frustumCulled = false;
  pts.renderOrder = 4;
  return pts;
}

/** Semente fixa por baú: todos que olham veem as mesmas estrelas. */
function seedOf(b: Container) {
  let h = 2166136261;
  for (const ch of b.id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return ((h >>> 0) % 100000) / 100000 + 0.0137;
}

const rich = (b: Container) => !!(b.items.length || b.gold);

export class ChestFx {
  readonly group = new THREE.Group();
  private slots: Slot[] = [];
  private free: Slot[] = [];
  private plays = new Map<ContainerParts, Play>();
  private layout: { size: number; head: number; stars: number; star: number; dust: number; mote: number; lock: number; end: number } | null = null;
  private bagLayout: { size: number; head: number; stars: number; star: number; dust: number; mote: number; end: number } | null = null;
  /** Quanto cabia em cada saquinho da última vez (item novo dentro = ele sacode de novo). */
  private counts = new WeakMap<ContainerParts, number>();
  private sceneT = performance.now() / 1000;
  private halfH = 430;
  private raysGeom = new THREE.CylinderGeometry(0.62, 0.26, 1, 32, 1, true).translate(0, 0.5, 0);
  private ringGeom = new THREE.PlaneGeometry(2, 2);

  constructor(private time: { value: number }) {
    for (let i = 0; i < 2; i++) this.free.push(this.makeSlot());
  }

  private makeSlot(): Slot {
    const group = new THREE.Group();
    const rays = new THREE.Mesh(this.raysGeom, raysMaterial());
    rays.position.y = 0.36;
    rays.scale.set(1, 0.95, 0.62);
    rays.renderOrder = 3;
    rays.frustumCulled = false;
    const ring = new THREE.Mesh(this.ringGeom, ringMaterial());
    ring.position.y = 0.022;
    ring.frustumCulled = false;
    ring.renderOrder = 2;
    const L = this.sizes();
    const stars = sprites(L?.stars ?? 9, 0), dust = sprites(L?.dust ?? 42, 1);
    group.add(rays, ring, stars, dust);
    group.visible = false;
    this.group.add(group);
    const slot = { group, rays, ring, stars, dust };
    this.slots.push(slot);
    this.setHeight(slot);
    return slot;
  }

  private sizes() {
    if (this.layout || !core) return this.layout;
    numbers(9);
    core.chest_layout();
    const l = numbers(9);
    this.layout = { size: l[0], head: l[1], stars: l[2], star: l[3], dust: l[4], mote: l[5], end: l[7], lock: l[8] };
    return this.layout;
  }

  private bagSizes() {
    if (this.bagLayout || !core) return this.bagLayout;
    numbers(8);
    core.bag_layout();
    const l = numbers(8);
    this.bagLayout = { size: l[0], head: l[1], stars: l[2], star: l[3], dust: l[4], mote: l[5], end: l[6] };
    return this.bagLayout;
  }

  /** Altura do alvo de desenho (px): o tamanho das estrelas acompanha a resolução. */
  set pixelHeight(h: number) {
    this.halfH = h / 2;
    for (const s of this.slots) this.setHeight(s);
  }

  private setHeight(s: Slot) {
    s.stars.material.uniforms.uHalfH.value = this.halfH;
    s.dust.material.uniforms.uHalfH.value = this.halfH;
  }

  /** Deixa um conjunto visível (sem desenhar nada) para a pré-compilação dos shaders. */
  warm(on: boolean) {
    const s = this.free[0];
    if (s && !this.plays.size) s.group.visible = on;
  }

  /**
   * Acompanha o estado do baú: recém-montado fica como está; `open` passando de falso para
   * verdadeiro toca a abertura (local, para todos que estão vendo); fechando, volta a tampa.
   */
  sync(parts: ContainerParts, b: Container, was: boolean | null) {
    if (parts.pouch) return this.syncBag(parts, b, was);
    if (!parts.lid) return;
    if (was === false && b.open) return this.play(parts, b);
    const p = this.plays.get(parts);
    if (p) { p.rich = rich(b); return; }
    if (was !== b.open) this.rest(parts, b.open);
    if (parts.gold) parts.gold.visible = b.open && rich(b);
  }

  /**
   * Saquinho: toca quando aparece depois da cena já estar de pé (item largado), quando recebe
   * mais coisas e quando `open` passa de falso para verdadeiro. Fora isso, fica de boca fechada
   * (vazio ou recém-carregado: aberto, se `open`).
   */
  private syncBag(parts: ContainerParts, b: Container, was: boolean | null) {
    const n = b.items.length + (b.gold > 0 ? 1 : 0), before = this.counts.get(parts);
    this.counts.set(parts, n);
    const fresh = was === null && performance.now() / 1000 - this.sceneT > 2.5;
    if ((was === false && b.open) || fresh || (before !== undefined && n > before)) return this.play(parts, b);
    if (this.plays.has(parts)) { this.plays.get(parts)!.rich = rich(b); return; }
    if (was === null) this.rest(parts, b.open);
  }

  private play(parts: ContainerParts, b: Container) {
    this.stop(parts);
    const bag = !!parts.pouch;
    if (!core) { this.rest(parts, true); if (parts.gold) parts.gold.visible = rich(b); return; }
    const slot = this.free.pop() ?? (this.slots.length < 4 ? this.makeSlot() : null);
    const p: Play = { parts, start: this.time.value, prev: -1e-3, seed: seedOf(b), rich: rich(b), slot, bag };
    this.plays.set(parts, p);
    this.frame(p);
  }

  /** Pose parada: corpo normal e tampa fechada ou aberta. */
  private rest(parts: ContainerParts, open: boolean) {
    if (parts.pouch) return this.bagRest(parts, open);
    if (parts.lock && core) {
      // cadeado: fechado e pendurado, ou caído no chão à frente (o fim da linha do tempo)
      const L = this.sizes();
      if (L) {
        numbers(L.size);
        core.chest_frame(open ? L.end + 1 : -1, 0, 0, false);
        this.applyLock(parts, numbers(L.size), L.lock);
      }
    } else if (parts.lock) parts.lock.visible = !open;
    if (parts.body) { parts.body.scale.setScalar(1); parts.body.rotation.set(0, 0, 0); parts.body.position.set(0, 0, 0); }
    if (parts.lid) parts.lid.rotation.x = open ? LID_OPEN : 0;
    for (const m of parts.goldMats) m.color.copy(m.userData.base as THREE.Color);
  }

  private applyLock(parts: ContainerParts, b: Float64Array, o: number) {
    const k = parts.lock!;
    k.visible = true;
    k.position.set(b[o], b[o + 1], b[o + 2]);
    k.rotation.set(b[o + 3], b[o + 4], b[o + 5]);
    k.scale.set(b[o + 6], b[o + 7], b[o + 8]);
    if (parts.shackle) {
      const open = b[o + 9];
      parts.shackle.position.set(-0.028, 0.0425 + 0.014 * open, 0);
      parts.shackle.rotation.y = -2.4 * open;
    }
  }

  private bagRest(parts: ContainerParts, open: boolean) {
    const L = this.bagSizes();
    if (!core || !L) return;
    numbers(L.size);
    core.bag_frame(-1, 0, false, open);
    this.applyBag(parts, numbers(L.size));
  }

  private applyBag(parts: ContainerParts, b: Float64Array) {
    parts.pouch!.scale.set(b[0], b[1], b[2]);
    parts.pouch!.position.y = b[3];
    parts.mouth!.scale.set(b[4], b[5], b[4]);
    parts.cord!.scale.set(b[6], b[6], 1);
    parts.cord!.position.y = 0.22 - b[7];
  }

  /** Interrompe a abertura (baú removido, troca de cena) e devolve os efeitos ao estoque. */
  stop(parts: ContainerParts) {
    const p = this.plays.get(parts);
    if (!p) return;
    this.plays.delete(parts);
    this.rest(parts, true);
    if (p.slot) { p.slot.group.visible = false; this.free.push(p.slot); }
  }

  clear() { this.sceneT = performance.now() / 1000; for (const parts of [...this.plays.keys()]) this.stop(parts); }

  /** Um quadro de todas as aberturas em andamento (chame uma vez por quadro). */
  update() {
    for (const p of [...this.plays.values()]) if (this.frame(p)) {
      this.stop(p.parts);
      if (p.parts.gold) p.parts.gold.visible = p.rich;
    }
  }

  private frameBag(p: Play): boolean {
    const L = this.bagSizes();
    if (!core || !L) return true;
    const t = Math.max(0, this.time.value - p.start);
    numbers(L.size);
    const done = core.bag_frame(t, p.seed, p.rich, false);
    const b = numbers(L.size);
    const { parts, slot } = p;
    this.applyBag(parts, b);
    if (!slot) return !!done;
    const seen = parts.obj.visible && !!parts.obj.parent;
    slot.group.visible = seen;
    // o saquinho fica num canto do quadrado: o efeito sai da boca dele
    const o = parts.obj.rotation.y, px = parts.pouch!.position.x, pz = parts.pouch!.position.z;
    slot.group.position.set(parts.obj.position.x + px * Math.cos(o) + pz * Math.sin(o), parts.obj.position.y, parts.obj.position.z - px * Math.sin(o) + pz * Math.cos(o));
    slot.group.rotation.y = o + parts.pouch!.rotation.y;
    slot.rays.visible = false;
    slot.ring.visible = false;
    this.fill(slot.stars, b, L.head, L.stars, L.star, true);
    this.fill(slot.dust, b, L.head + L.stars * L.star, L.dust, L.mote, false);
    return !!done;
  }

  private frame(p: Play): boolean {
    if (p.bag) return this.frameBag(p);
    const L = this.sizes();
    if (!core || !L) return true;
    const t = Math.max(0, this.time.value - p.start);
    numbers(L.size);
    const done = core.chest_frame(t, p.prev, p.seed, p.rich);
    const b = numbers(L.size);
    p.prev = t;
    const { parts, slot } = p;
    parts.body!.scale.set(b[0], b[1], b[2]);
    parts.body!.rotation.set(b[4], 0, b[3]);
    parts.body!.position.set(b[16], b[5], b[17]);
    parts.lid!.rotation.x = b[6];
    if (parts.lock) this.applyLock(parts, b, L.lock);
    if (parts.gold) parts.gold.visible = p.rich && b[6] < -0.005;
    for (const m of parts.goldMats) m.color.copy(m.userData.base as THREE.Color).multiplyScalar(b[7]);
    const seen = parts.obj.visible && !!parts.obj.parent;
    if (b[13] > 0 && seen) { punch(b[13]); shake(b[14]); }
    if (!slot) return !!done;
    slot.group.visible = seen;
    slot.group.position.copy(parts.obj.position);
    slot.group.rotation.y = parts.obj.rotation.y;
    const ru = slot.rays.material.uniforms;
    slot.rays.visible = b[9] > 0.001;
    slot.rays.scale.set(0.85 + 0.15 * b[8], 0.95 * b[8], 0.62 * (0.85 + 0.15 * b[8]));
    ru.uAlpha.value = b[9];
    ru.uSpin.value = b[10];
    ru.uTime.value = this.time.value;
    slot.ring.visible = b[12] > 0.001;
    slot.ring.material.uniforms.uR.value = b[11];
    slot.ring.material.uniforms.uAlpha.value = b[12];
    this.fill(slot.stars, b, L.head, L.stars, L.star, true);
    this.fill(slot.dust, b, L.head + L.stars * L.star, L.dust, L.mote, false);
    return !!done;
  }

  private fill(pts: Sprites, b: Float64Array, at: number, n: number, stride: number, star: boolean) {
    const g = pts.geometry;
    const pos = g.attributes.position.array as Float32Array;
    const size = g.attributes.aSize.array as Float32Array, alpha = g.attributes.aAlpha.array as Float32Array;
    const spin = g.attributes.aSpin.array as Float32Array, hollow = g.attributes.aHollow.array as Float32Array;
    let any = false;
    for (let i = 0; i < n; i++) {
      const o = at + i * stride;
      pos[i * 3] = b[o]; pos[i * 3 + 1] = b[o + 1]; pos[i * 3 + 2] = b[o + 2];
      size[i] = b[o + 3]; alpha[i] = b[o + 4];
      if (star) { spin[i] = b[o + 5]; hollow[i] = b[o + 6]; }
      any ||= alpha[i] > 0;
    }
    // o saquinho usa menos partículas que o baú: o resto fica apagado
    for (let i = n; i < alpha.length; i++) alpha[i] = 0;
    pts.visible = any;
    for (const k of ['position', 'aSize', 'aAlpha', 'aSpin', 'aHollow']) g.attributes[k].needsUpdate = true;
  }

  dispose() {
    this.clear();
    for (const s of this.slots) for (const o of [s.rays, s.ring, s.stars, s.dust]) {
      o.material.dispose();
      if (o instanceof THREE.Points) o.geometry.dispose();
    }
    this.raysGeom.dispose();
    this.ringGeom.dispose();
    this.group.removeFromParent();
  }
}
