import * as THREE from 'three';
import { core, numbers } from '../rust/core';

// Rastro do golpe corpo a corpo ("sword swipe"): uma faixa em arco em volta de quem ataca, com
// listras de corte e uma máscara que corre do começo ao fim. Toda a conta (arco por arma, lado do
// golpe, vértices, UVs e as curvas de tempo) fica no Rust (`rust/src/swipe.rs`); aqui só a ponte,
// o desenho e o shader. Poucas malhas pré-alocadas e reaproveitadas, sem luz nova.
// Sem o núcleo (?motor=ts) o Renderer cai no `SpellFx.slash()` de partículas.

/** Segmentos ao longo do arco (2 triângulos cada). */
const SEG = 30;
const VERTS = (SEG + 1) * 2;
// mesmo layout de swipe_start em swipe.rs
const HEADER = 10, STRIDE = 5;
/** Malhas no conjunto: golpes simultâneos que cabem na tela. */
const POOL = 4;

/** Códigos de arma do Rust (mesma ordem de `swipe.rs`). */
const WEAPONS = ['none', 'dagger', 'sword', 'longsword', 'greatsword', 'axe', 'greataxe', 'mace', 'spear', 'staff'];
/** Código da arma para o Rust; -1 = sem golpe de lâmina (arco e afins). */
export const weaponCode = (shape = 'none') => WEAPONS.indexOf(shape === 'whip' ? 'sword' : shape); // o chicote corta como espada

const VERT = /* glsl */ `
  out vec2 vUv;
  void main(){
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

// Passos 4 e 5 do tutorial: cauda com alfa 0 entrando, listras de corte repetidas ao longo da faixa
// vezes a máscara que corre entre a cauda e a cabeça. A borda externa (a ponta da lâmina) é branca e
// quente; a faixa visível engrossa da cauda para a cabeça (meia-lua). Cores acima de 1 acendem o bloom.
const FRAG = /* glsl */ `
  precision highp float;
  layout(location = 0) out vec4 outColor;
  layout(location = 1) out vec4 gInfo;
  in vec2 vUv;
  uniform float uHead, uTail, uAlpha, uFlare, uGlow, uStripes, uSeed;
  uniform vec3 uColor;
  float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p){
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + 1.0), f.x), f.y);
  }
  void main(){
    float u = vUv.x, v = vUv.y;
    float span = max(uHead - uTail, 1e-3);
    float k = (u - uTail) / span;                  // 0 na cauda, 1 na cabeça
    if (k <= 0.0 || u > uHead + 0.002 || uAlpha <= 0.0) discard;
    k = min(k, 1.0);
    // meia-lua: a borda externa fica; a interna recua conforme se aproxima da cauda
    float w = mix(0.06, 1.0, pow(k, 0.6));
    float band = smoothstep(1.0 - w, 1.0 - w + 0.12 * w + 0.03, v);
    // cauda: alfa 0 no começo e mistura entrando; cabeça com borda macia
    float tail = smoothstep(0.0, 0.85, k);
    float head = 1.0 - smoothstep(uHead - 0.03, uHead + 0.002, u);
    // textura de corte em listras (ao longo do arco), repetida e correndo com a cabeça
    float a1 = vn(vec2(u * 5.0 - uHead * 2.5, v * uStripes + uSeed));
    float a2 = vn(vec2(u * 11.0 - uHead * 6.0, v * uStripes * 2.3 + uSeed * 3.1));
    float streak = smoothstep(0.32, 0.9, a1 * 0.62 + a2 * 0.48);
    // núcleo branco perto da ponta da lâmina e na cabeça
    float rim = smoothstep(0.7, 0.98, v) * (1.0 - 0.5 * smoothstep(0.992, 1.0, v));
    float hot = rim * (0.25 + 0.75 * k) + uFlare * smoothstep(0.8, 1.0, k) * smoothstep(0.5, 1.0, v);
    vec3 col = uColor * (0.22 + 1.7 * streak) * (0.35 + 0.85 * v) + vec3(0.9, 0.95, 1.0) * hot * 2.3;
    float a = band * tail * head * uAlpha * clamp(0.5 * streak + 0.3 * v + hot, 0.0, 1.0);
    if (a < 0.003) discard;
    outColor = vec4(col * uGlow, a);
    gInfo = vec4(0.0);
  }`;

interface Slot {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  start: number;
  dur: number;
  busy: boolean;
  /** Rastro que segue a lâmina de um golpe (`strike_trail`): número do golpe e corte; senão null. */
  track: string | null;
  /** Último quadro (relógio) em que o rastro foi refeito. */
  stamp: number;
}

// mesmo layout de strike_trail em strike.rs
const TRAIL_HEADER = 8;

export class Swipes {
  readonly group = new THREE.Group();
  private slots: Slot[] = [];
  private next = 0;

  constructor(private time: { value: number }) {
    const index: number[] = [];
    for (let i = 0; i < SEG; i++) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    for (let i = 0; i < POOL; i++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(VERTS * 3), 3).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(VERTS * 2), 2).setUsage(THREE.DynamicDrawUsage));
      geo.setIndex(index);
      // nada desenhado enquanto livre; o programa compila na carga junto com a cena
      geo.setDrawRange(0, 0);
      const mat = new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        uniforms: {
          uHead: { value: 0 }, uTail: { value: 0 }, uAlpha: { value: 0 }, uFlare: { value: 0 },
          uGlow: { value: 1 }, uStripes: { value: 24 }, uSeed: { value: 0 }, uColor: { value: new THREE.Color() },
        },
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = false;
      mesh.renderOrder = 3;
      this.group.add(mesh);
      this.slots.push({ mesh, start: 0, dur: 0, busy: false, track: null, stamp: -1 });
    }
  }

  /** O núcleo Rust está disponível? */
  get ready() { return !!core?.swipe_start; }

  /**
   * Começa um golpe em `pos` (pés de quem ataca) virado para `facing`. `shape` é o formato da arma
   * (`look.shape` do item), `fire` a lâmina em brasa, `side` força o lado (+1/-1, 0 alterna).
   */
  swing(pos: THREE.Vector3, facing: number, height: number, shape?: string, fire = false, critical = false, side = 0): boolean {
    if (!core?.swipe_start) return false;
    const kind = Math.max(0, weaponCode(shape));
    numbers(HEADER + VERTS * STRIDE);
    if (!core.swipe_start(facing, height, kind, fire, critical, side, SEG)) return false;
    const b = numbers(HEADER + VERTS * STRIDE);
    const slot = this.slots.find((s) => !s.busy) ?? this.slots[this.next++ % POOL];
    slot.track = null;
    const { mesh } = slot;
    const geo = mesh.geometry;
    const p = geo.attributes.position.array as Float32Array, uv = geo.attributes.uv.array as Float32Array;
    for (let i = 0; i < VERTS; i++) {
      const at = HEADER + i * STRIDE;
      p[i * 3] = b[at]; p[i * 3 + 1] = b[at + 1]; p[i * 3 + 2] = b[at + 2];
      uv[i * 2] = b[at + 3]; uv[i * 2 + 1] = b[at + 4];
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.uv.needsUpdate = true;
    geo.setDrawRange(0, SEG * 6);
    const u = mesh.material.uniforms;
    u.uColor.value.setRGB(b[2], b[3], b[4]);
    u.uGlow.value = b[5];
    u.uStripes.value = b[6];
    u.uSeed.value = Math.random() * 50;
    u.uAlpha.value = 0;
    mesh.position.copy(pos).setY(0);
    slot.dur = b[0];
    // b[1]: idade inicial (o segundo golpe do crítico já nasce no meio)
    slot.start = this.time.value - b[1];
    slot.busy = true;
    return true;
  }

  /**
   * Rastro que nasce da ponta da arma: o Rust refaz a cinemática do braço ao longo do golpe
   * (`strike_trail`) e devolve a faixa no mundo, da cauda até a lâmina de agora. Chamar uma vez por
   * quadro, depois da pose, com a raiz da figura de quem golpeia.
   */
  trace(handle: number, age: number, root: THREE.Object3D) {
    if (!core?.strike_trail) return;
    for (let which = 0; which < 2; which++) {
      const key = `${handle}:${which}`;
      numbers(TRAIL_HEADER + VERTS * STRIDE);
      const n = core.strike_trail(handle, which, age, root.position.x, root.position.y, root.position.z, root.rotation.y, SEG);
      let slot = this.slots.find((s) => s.track === key);
      if (!n) { if (slot) this.free(slot); continue; }
      const b = numbers(TRAIL_HEADER + VERTS * STRIDE);
      if (!slot) {
        slot = this.slots.find((s) => !s.busy) ?? this.slots[this.next++ % POOL];
        slot.track = key;
        slot.busy = true;
        slot.mesh.material.uniforms.uSeed.value = Math.random() * 50;
      }
      slot.stamp = this.time.value;
      const { mesh } = slot;
      const geo = mesh.geometry;
      const p = geo.attributes.position.array as Float32Array, uv = geo.attributes.uv.array as Float32Array;
      for (let i = 0; i < VERTS; i++) {
        const at = TRAIL_HEADER + i * STRIDE;
        p[i * 3] = b[at]; p[i * 3 + 1] = b[at + 1]; p[i * 3 + 2] = b[at + 2];
        uv[i * 2] = b[at + 3]; uv[i * 2 + 1] = b[at + 4];
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.uv.needsUpdate = true;
      geo.setDrawRange(0, SEG * 6);
      mesh.position.set(0, 0, 0);
      const u = mesh.material.uniforms;
      u.uAlpha.value = b[0]; u.uFlare.value = b[1];
      u.uColor.value.setRGB(b[2], b[3], b[4]);
      u.uGlow.value = b[5]; u.uStripes.value = b[6];
      u.uHead.value = b[7]; u.uTail.value = 0;
    }
  }

  /** Avança as máscaras no relógio dos efeitos (congela junto na pausa do golpe). */
  update() {
    const now = this.time.value;
    for (const s of this.slots) {
      // rastro de golpe que ninguém refez neste quadro (figura sumiu): libera
      if (s.track !== null) { if (s.stamp !== now) this.free(s); continue; }
      if (!s.busy || !core?.swipe_frame) continue;
      const age = now - s.start;
      if (age >= s.dur || age < 0) { this.free(s); continue; }
      numbers(4);
      core.swipe_frame(age, s.dur);
      const f = numbers(4);
      const u = s.mesh.material.uniforms;
      u.uHead.value = f[0]; u.uTail.value = f[1]; u.uAlpha.value = f[2]; u.uFlare.value = f[3];
    }
  }

  private free(s: Slot) {
    s.busy = false;
    s.track = null;
    s.mesh.geometry.setDrawRange(0, 0);
    s.mesh.material.uniforms.uAlpha.value = 0;
  }

  clear() { for (const s of this.slots) this.free(s); }

  dispose() {
    for (const s of this.slots) { s.mesh.removeFromParent(); s.mesh.geometry.dispose(); s.mesh.material.dispose(); }
    this.slots.length = 0;
  }
}
