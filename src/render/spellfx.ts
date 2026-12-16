import * as THREE from 'three';
import coreUrl from './fx/ParticleCore.png';
import ringUrl from './fx/Ring.png';
import type { GameEvent } from '../game/engine';
import { SPELL } from '../game/dnd/dados';
import { isTouch, spellArea, spellKind } from '../game/magia';

// Efeitos de conjuração: partículas calculadas inteiramente no shader (posição, brilho e tamanho saem
// da semente de cada ponto e do tempo desde o início). Um único programa de shader serve a todos os
// efeitos; cada efeito é um THREE.Points com seus próprios uniforms e some sozinho ao terminar.
// Escrevem gInfo = 0 e usam mistura aditiva, como as brasas de particles.ts (cores acima de 1 acendem o bloom).

type SpellEvent = Extract<GameEvent, { k: 'spell' }>;

/** Duração da canalização no conjurador (s) e atraso do efeito principal. */
export const CHANNEL = 0.35;
const T0 = 0.3;
const N = 360;

/** Onde estão as criaturas (o Renderer responde). */
export interface FxEnv { get(id: string): { p: THREE.Vector3; h: number; facing: number } | null }

const M = { channel: 0, bolt: 1, touch: 2, sphere: 3, cone: 4, line: 5, aura: 6, rune: 7, splash: 8, mist: 9, sparks: 10, arc: 11 } as const;

const VERT = /* glsl */ `
  uniform float uAge, uDur, uSize, uBoost;
  uniform int uMode;
  uniform vec3 uA, uB, uColor, uC2, uRnd;
  uniform vec4 uP;
  out float vA; out vec3 vC;
  const float PI = 3.14159265;
  float h1(float x){ return fract(sin(x * 127.1) * 43758.5453); }
  float vn(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
  vec3 sph(vec2 s){ float z = s.x * 2.0 - 1.0, a = s.y * 6.2831853, r = sqrt(1.0 - z * z); return vec3(r * cos(a), z, r * sin(a)); }
  void main(){
    vec3 s = fract(position + uRnd);
    float t = uAge, n = t / uDur;
    vec3 p = uA; float a = 0.0, sz = 1.0, heat = 0.5;
    if (t < 0.0 || n > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vA = 0.0; vC = vec3(0.0); gl_PointSize = 0.0; return; }

    if (uMode == 0) {                       // canalização: faíscas espiralando para a mão
      float u = clamp((t - s.y * 0.18) / 0.17, 0.0, 1.0);
      float ang = s.x * 6.2832 + t * 16.0, r = 0.55 * (1.0 - u) * (0.6 + 0.4 * s.z);
      p = uA + vec3(cos(ang) * r, (s.z - 0.5) * 0.5 * (1.0 - u), sin(ang) * r);
      a = sin(u * PI) * 0.8; sz = 0.7; heat = u;
    } else if (uMode == 1) {                // projétil com rastro + explosão pequena
      float T = uP.x;
      if (s.x < 0.62) {
        float h = clamp(t / T, 0.0, 1.0), sh = clamp(h - s.y * 0.22, 0.0, 1.0);
        vec3 d = uB - uA, side = normalize(vec3(-d.z, 0.0, d.x) + 1e-4);
        p = mix(uA, uB, sh) + side * uP.y * sin(PI * sh) + vec3(0.0, 0.25 * sin(PI * sh), 0.0)
          + (s - 0.5) * 0.14 * s.y;
        a = (1.0 - s.y) * (1.0 - smoothstep(T, T + 0.1, t)) * 1.0; sz = 1.1 * (1.0 - s.y * 0.6); heat = 1.0 - s.y;
      } else if (uP.z > 0.5 && t > T) {
        float tb = t - T;
        p = uB + sph(s.yz) * (1.0 - exp(-tb * 6.0)) * (0.35 + s.x * 0.9) - vec3(0.0, tb * tb * 1.2, 0.0);
        a = max(0.0, 1.0 - tb / 0.75) * 1.5; sz = 1.1; heat = 1.0 - tb * 1.4;
      }
    } else if (uMode == 2) {                // toque: clarão + anel subindo
      if (s.x < 0.45) {
        float ang = s.y * 6.2832;
        p = uA + vec3(cos(ang) * 0.42, -0.5 + n * 1.3, sin(ang) * 0.42);
        a = sin(n * PI) * 1.0; sz = 0.9;
      } else {
        p = uA + sph(s.yz) * (0.1 + (1.0 - exp(-t * 7.0)) * 0.55 * (0.5 + s.x));
        a = (1.0 - n) * (1.0 - n) * 1.5; sz = 1.2; heat = 1.0 - n;
      }
    } else if (uMode == 3) {                // área: bolinha em arco, explosão, brasas caindo
      float Tl = uP.x, R = uP.y;
      if (s.x < 0.1) {
        if (Tl > 0.0 && t < Tl) {
          float h = t / Tl;
          p = mix(uA, uB, h) + vec3(0.0, 2.0 * sin(PI * h), 0.0) + (s - 0.5) * 0.14;
          a = 1.7; sz = 1.8; heat = 0.8;
        }
      } else if (t > Tl) {
        float te = t - Tl, e = 1.0 - exp(-te * 7.5);
        vec3 dir = sph(s.yz);
        if (s.x < 0.72) {
          vec3 q = uP.w > 0.5 ? dir / max(max(abs(dir.x), abs(dir.y)), abs(dir.z)) : dir;
          q.y = abs(q.y) * (uP.z > 0.5 ? 0.35 : 1.0);
          p = uB + q * R * e * (0.55 + 0.45 * s.x) + vec3(0.0, 0.1, 0.0);
          a = (1.0 - smoothstep(0.1, 0.65, te)) * 1.3; sz = 1.2 + R * 0.22; heat = 1.0 - e;
        } else {
          vec2 xz = (s.yz * 2.0 - 1.0) * R * 0.85;
          p = uB + vec3(xz.x, 0.5 + s.x * 2.0 - te * 1.6, xz.y);
          a = smoothstep(0.08, 0.3, te) * (1.0 - smoothstep(0.5, 0.95, te)); sz = 0.7; heat = 0.3;
        }
      }
    } else if (uMode == 4) {                // cone: jato em leque
      float L = uP.y, u = clamp((t - s.x * 0.2) / 0.5, 0.0, 1.0), d = L * pow(u, 0.75), ang = (s.y - 0.5) * 0.92;
      vec3 dir = vec3(uB.x * cos(ang) - uB.z * sin(ang), 0.0, uB.x * sin(ang) + uB.z * cos(ang));
      p = uA + dir * d + vec3(0.0, (s.z - 0.5) * d * 0.3 + u * 0.15, 0.0);
      a = sin(u * PI) * (1.0 - smoothstep(0.6, 1.0, n)) * 1.3; sz = 0.8 + d * 0.5; heat = 1.0 - u;
    } else if (uMode == 5) {                // linha / raio (zigue-zague no relâmpago)
      float L = uP.y, sweep = clamp(t / 0.14, 0.0, 1.0);
      if (s.x <= sweep) {
        float dd = s.x * L, q = floor(t * 26.0), amp = uP.z > 0.5 ? 0.45 : 0.06;
        vec3 side = vec3(-uB.z, 0.0, uB.x);
        float zx = (vn(dd * 1.1 + q * 13.7) - 0.5) * 2.0 * amp, zy = (vn(dd * 0.9 + q * 7.3 + 50.0) - 0.5) * 1.2 * amp;
        p = uA + uB * dd + side * (zx + (s.y - 0.5) * 0.1) + vec3(0.0, zy + (s.z - 0.5) * 0.1, 0.0);
        a = (1.0 - smoothstep(0.2, 0.8, n)) * (0.7 + 0.5 * h1(q + s.x * 9.0)) * 1.4; sz = 0.9; heat = 0.8;
      }
    } else if (uMode == 6) {                // cura (sobe em espiral) / debuff (desce apertando)
      float tt = clamp((t - s.y * 0.45) / 0.75, 0.0, 1.0), dsc = uP.z, ang = s.x * 6.2832 + (dsc > 0.5 ? -1.0 : 1.0) * t * 5.5;
      if (s.z < 0.82) {
        float up = dsc > 0.5 ? 1.0 - tt : tt, r = dsc > 0.5 ? 0.15 + 0.7 * (1.0 - tt) : 0.38 + 0.12 * sin(tt * 6.0);
        p = uA + vec3(cos(ang) * r, up * uP.y * 1.05 + 0.05, sin(ang) * r);
        a = sin(tt * PI) * 1.3; sz = 0.9; heat = dsc > 0.5 ? 0.2 : 0.5 + 0.5 * tt;
      } else {
        float rr = dsc > 0.5 ? 1.0 - 0.65 * min(1.0, t / 0.5) : 0.25 + 0.75 * min(1.0, t / 0.5);
        p = uA + vec3(cos(ang) * rr, 0.04, sin(ang) * rr);
        a = (1.0 - smoothstep(0.35, 1.0, n)) * 1.2; sz = 0.8;
      }
    } else if (uMode == 7) {                // runas girando no chão + faíscas subindo
      float env = smoothstep(0.0, 0.15, n) * (1.0 - smoothstep(0.65, 1.0, n));
      if (s.x < 0.55) {
        bool outer = s.z > 0.5;
        float rad = uP.y * (outer ? 1.0 : 0.72), ang = s.y * 6.2832 + t * (outer ? 1.6 : -2.2);
        if (uP.z > 0.5 && outer) { ang = floor(s.y * 8.0) / 8.0 * 6.2832 + (fract(s.x * 7.0) - 0.5) * 0.3 + t * 1.6; rad += (fract(s.y * 40.0) - 0.5) * 0.18; }
        p = uA + vec3(cos(ang) * rad, 0.05, sin(ang) * rad);
        a = env * 1.2; sz = 0.8; heat = 0.4;
      } else {
        float tt = fract(s.y * 3.0 + t * 0.9), ang = s.x * 6.2832 + t * 2.0, rr = uP.y * (0.2 + 0.75 * s.z);
        p = uA + vec3(cos(ang) * rr, tt * 1.6, sin(ang) * rr);
        a = env * sin(tt * PI) * 1.2; sz = 0.7; heat = 0.7;
      }
    } else if (uMode == 8) {               // dois jatos balísticos e espuma no contato
      float theta = s.x * 2.0 * PI;
      float age = max(0., t - 0.064 * s.y);
      float vy = mix(0.55, 2.7, s.z), reach = 0.055 + age * (0.45 + fract(s.y*5.37) * 1.23);
      float h = (vy - 5.8 * age) * age;
      p += vec3(cos(theta)*reach, h+0.018, sin(theta)*reach) * uP.x;
      a = step(position.y,0.24) * smoothstep(0.,0.055,age) * (1.-smoothstep(0.33,0.65,age)) * step(0.,h);
      sz = (0.55 + 0.64*s.y) * uP.x; heat = s.z;
    } else if (uMode == 10) {
      vec3 dir = sph(s.xy);
      float burst = 1. - exp(-5.2*t);
      p += dir * (0.18 + 0.57*s.z) * burst * uP.x;
      p.y += (1.05 - 4.*t)*t;
      a = (1.-n)*(1.-n)*1.28; sz = 0.9 + s.y*0.9; heat = 1.-n;
    } else if (uMode == 11) {
      float head = smoothstep(0.,0.78,n), f = head - s.x*0.39;
      float angle = uP.x + mix(-1.18,1.04,f);
      float radius = (0.72 + s.y * 0.25) * uP.y;
      p += vec3(sin(angle)*radius, (0.42-f)*0.60*uP.y, cos(angle)*radius);
      a = step(0.,f) * (1.-s.x) * (1.-smoothstep(0.6,1.,n)) * 0.29;
      sz = 0.52 + 0.26*s.z;
    } else {                                // névoa prateada do teleporte
      float e = 1.0 - exp(-t * 4.5);
      p = uA + vec3(0.0, 0.9, 0.0) + sph(s.yz) * vec3(1.0, 0.8, 1.0) * (0.2 + 0.55 * s.x) * e + vec3(0.0, t * 0.25, 0.0);
      a = 0.13 * smoothstep(0.0, 0.08, t) * (1.0 - n); sz = 4.0 * (0.7 + s.x * 0.6); heat = 0.0;
    }

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vA = a;
    vC = mix(uC2, uColor, clamp(1.0 - heat, 0.0, 1.0)) * uBoost;
    gl_PointSize = uSize * sz * (46.0 / max(1.0, -mv.z));
  }`;

const FRAG = /* glsl */ `
  precision highp float;
  layout(location = 0) out vec4 outColor;
  layout(location = 1) out vec4 gInfo;
  in float vA; in vec3 vC;
  uniform sampler2D tCore;
  void main(){
    vec2 d = gl_PointCoord - 0.5;
    float r = dot(d, d) * 4.0;
    // cai a zero antes da borda do sprite (senão o brilho HDR desenha um quadrado)
    float a = mix(exp(-r*3.),texture(tCore,gl_PointCoord).r,0.58)
      * (1.0 - smoothstep(0.45, 1.0, r)) * vA;
    if (a < 0.003) discard;
    outColor = vec4(vC * a, a);
    gInfo = vec4(0.0);
  }`;

function fxMaterial(core: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: {
      tCore: { value: core }, uAge: { value: -1 }, uDur: { value: 1 }, uSize: { value: 2.6 }, uBoost: { value: 1.15 }, uMode: { value: 0 },
      uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uRnd: { value: new THREE.Vector3() },
      uColor: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uP: { value: new THREE.Vector4() },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

// ---------------------------------------------------------------- cores

const DMG: [RegExp, string][] = [
  [/fogo/, '#ff7a1a'], [/frio|gelo/, '#8fdcff'], [/el[eé]tric|rel[aâ]mp/, '#cfe4ff'], [/trov/, '#8a7bff'],
  [/[aá]cid/, '#b6ff2a'], [/venen/, '#6fa83a'], [/necr/, '#5a2a8a'], [/radiant/, '#ffe9a0'],
  [/energia|for[cç]a/, '#d23cff'], [/ps[ií]qu/, '#ff7fc0'], [/contund|perfur|cortan/, '#c8ccd4'],
];
const SCHOOL: Record<string, string> = {
  abjuração: '#4a8cff', adivinhação: '#d8e2f0', conjuração: '#ffcf4a', encantamento: '#ff7ab8',
  evocação: '#ff8a2a', ilusão: '#8a7cff', necromancia: '#5faa3a', transmutação: '#b0c43a',
};

function spellColor(sp: (typeof SPELL)[string], heal: boolean): THREE.Color {
  if (heal) return new THREE.Color('#b8ff7a');
  const dt = sp.damageType?.toLowerCase();
  const hit = dt ? DMG.find(([re]) => re.test(dt)) : null;
  return new THREE.Color(hit ? hit[1] : SCHOOL[sp.school] ?? '#c8b0ff');
}

// ---------------------------------------------------------------- gerenciador

interface Spec {
  mode: number; delay: number; dur: number; a: THREE.Vector3; b?: THREE.Vector3; col: THREE.Color;
  p?: [number, number, number, number]; size?: number; boost?: number;
}
interface Active { pts: THREE.Points<THREE.BufferGeometry,THREE.ShaderMaterial>; mat: THREE.ShaderMaterial; start: number; delay: number; dur: number }
interface Flash { l: THREE.PointLight; start: number; dur: number; peak: number }

export class SpellFx {
  pixelScale = 1;
  readonly group = new THREE.Group();
  private geom: THREE.BufferGeometry;
  private core = new THREE.TextureLoader().load(coreUrl);
  private ring = new THREE.TextureLoader().load(ringUrl);
  private plane = new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2);
  private waveBase: THREE.ShaderMaterial;
  private waves: { mesh: THREE.Mesh<THREE.PlaneGeometry,THREE.ShaderMaterial>; start: number; dur: number; radius: number }[] = [];
  private pool: THREE.Points<THREE.BufferGeometry,THREE.ShaderMaterial>[] = [];
  private warm: THREE.Points<THREE.BufferGeometry,THREE.ShaderMaterial>;
  private active: Active[] = [];
  private flashes: Flash[] = [];
  private nextLight = 0;
  private lights: THREE.PointLight[] = [];

  constructor(private time: { value: number }) {
    const seed = new Float32Array(N * 3);
    for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
    this.geom = new THREE.BufferGeometry();
    this.geom.setAttribute('position', new THREE.BufferAttribute(seed, 3));
    // objeto permanente (alfa zero): o shader é compilado no carregamento
    const warm = this.warm = new THREE.Points(this.geom, fxMaterial(this.core));
    warm.frustumCulled = false;
    this.group.add(warm);
    // O primeiro passo no rio reutiliza o programa já compilado no carregamento.
    this.waveBase = this.makeWaveMaterial();
    const waveWarm = new THREE.Mesh(this.plane, this.waveBase);
    waveWarm.frustumCulled = false;
    waveWarm.scale.setScalar(0);
    this.group.add(waveWarm);
    // duas luzes fixas para os clarões (mudar a quantidade de luzes recompilaria todos os shaders)
    for (let i = 0; i < 2; i++) {
      const l = new THREE.PointLight('#ffffff', 0, 9, 1.5);
      l.castShadow = false;
      this.lights.push(l);
      this.group.add(l);
    }
  }

  private add(s: Spec) {
    const pts = this.pool.pop() ?? new THREE.Points(this.geom, fxMaterial(this.core));
    const mat = pts.material;
    const u = mat.uniforms;
    u.uMode.value = s.mode;
    u.uDur.value = s.dur;
    u.uA.value.copy(s.a);
    if (s.b) u.uB.value.copy(s.b);
    u.uColor.value.copy(s.col);
    u.uC2.value.copy(s.col).lerp(new THREE.Color(1, 1, 1), 0.35);
    u.uRnd.value.set(Math.random(), Math.random(), Math.random());
    u.uAge.value = -1;
    u.uP.value.set(0,0,0,0);
    u.uSize.value = 2.6;
    u.uBoost.value = 1.15;
    if (s.p) u.uP.value.set(...s.p);
    if (s.size) u.uSize.value = s.size;
    u.uSize.value *= Math.max(0.5,this.pixelScale);
    if (s.boost !== undefined) u.uBoost.value = s.boost;

    pts.frustumCulled = false;
    pts.renderOrder = 3;
    this.group.add(pts);
    this.active.push({ pts, mat, start: this.time.value, delay: s.delay, dur: s.dur });
  }

  // Texturas de ToonWater / ToonHit do EffekseerForWebGL. O plano acompanha o
  // chão, usa o mesmo depth test da cena e não altera as marcas da grade.
  private makeWaveMaterial() {
    return new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { tRing: {value:this.ring}, tint: {value:new THREE.Color()}, fade: {value:0} },
      vertexShader: `out vec2 tex;
        void main(){ tex=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `in vec2 tex; uniform sampler2D tRing; uniform vec3 tint; uniform float fade;
        layout(location=0) out vec4 color; layout(location=1) out vec4 info;
        void main(){
          vec2 p=tex-.5;
          float ring=texture(tRing,tex).r + 0.4*texture(tRing,clamp(p*1.28+.5,0.,1.)).r*(1.-smoothstep(.37,.39,length(p)));
          color=vec4(tint,ring*fade); info=vec4(0.);
        }`,
    });
  }

  private wave(pos: THREE.Vector3, col: THREE.Color, radius: number, delay: number, dur: number) {
    if (this.waves.length >= 24) return;
    const mat = this.makeWaveMaterial();
    mat.uniforms.tint.value.copy(col);
    const mesh = new THREE.Mesh(this.plane,mat);
    mesh.position.copy(pos).setY(0.022);
    mesh.visible = false;
    this.group.add(mesh);
    this.waves.push({mesh,start:this.time.value+delay,dur,radius});
  }

  splash(pos: THREE.Vector3, strength=1) {
    if (this.active.length >= 32) return;
    // Durações de MagicWater do Effekseer (40/50 quadros a 60 Hz).
    const col = new THREE.Color('#82cfea');
    this.add({mode:M.splash,a:pos,col,delay:0,dur:40/60,p:[strength,0,0,0],size:1.68,boost:0.58});
    this.wave(pos,col,0.64*strength,0,50/60);
  }

  strike(pos: THREE.Vector3, h: number, critical: boolean) {
    const col = new THREE.Color(critical ? '#ff8728' : '#ffd294');
    const a = pos.clone().setY(h*0.58);
    this.add({mode:M.sparks,a,col,delay:0,dur:0.41,p:[critical ? 1.28 : 0.75,0,0,0],size:critical ? 2.5 : 1.8});
    if (critical) this.flash(a,col,0,0.3,1.65);
  }

  slash(pos: THREE.Vector3, facing: number, h: number) {
    this.add({mode:M.arc,a:pos.clone().setY(h*0.62),col:new THREE.Color('#ffdfb5'),
      delay:0.052,dur:0.29,p:[facing,Math.min(1.55,h*0.82),0,0],size:4.2});
  }

  private flash(pos: THREE.Vector3, col: THREE.Color, delay: number, dur: number, peak: number) {
    const l = this.lights[this.nextLight++ % this.lights.length];
    l.position.copy(pos);
    l.color.copy(col);
    // o clarão só começa depois do atraso: guardamos o início já deslocado
    this.flashes = this.flashes.filter((f) => f.l !== l);
    this.flashes.push({ l, start: this.time.value + delay, dur, peak });
  }

  /** Dispara o efeito de uma magia. Devolve o ponto para onde o conjurador deve olhar.
   *  `own`: a magia tem efeito próprio (terra, earthfx.ts); aqui fica só a canalização na mão. */
  play(e: SpellEvent, env: FxEnv, own?: { face: THREE.Vector3 | null; impact: number } | null): { face: THREE.Vector3 | null; impact: number } {
    const sp = SPELL[e.spell];
    const cv = env.get(e.id);
    if (!sp || !cv) return { face: null, impact: 0 };
    // quando o efeito atinge o alvo (s), para o acerto e o dano aparecerem nessa hora
    let impact = T0 + 0.3;
    const hitAt = (t: number) => { impact = Math.max(impact, t); };
    const kind = spellKind(sp) as string;
    const heal = kind === 'heal';
    const col = spellColor(sp, heal);
    const cell = (c: { x: number; y: number }) => new THREE.Vector3(c.x + 0.5, 0, c.y + 0.5);
    const tg = e.targets.map((id) => ({ id, v: env.get(id) })).filter((t): t is { id: string; v: NonNullable<ReturnType<FxEnv['get']>> } => !!t.v);
    const others = tg.filter((t) => t.id !== e.id);
    const atW = e.at ? cell(e.at) : null;
    const tele = !!(e.src && e.dst);
    const aim = tele ? null : others[0]?.v.p ?? atW;

    // direção horizontal e mão direita do conjurador (já virado para o alvo)
    const dirXZ = new THREE.Vector3();
    if (aim) dirXZ.set(aim.x - cv.p.x, 0, aim.z - cv.p.z);
    if (dirXZ.lengthSq() < 1e-4) dirXZ.set(Math.sin(cv.facing), 0, Math.cos(cv.facing));
    dirXZ.normalize();
    const hand = new THREE.Vector3(cv.p.x - 0.3 * dirXZ.z + 0.35 * dirXZ.x, cv.h * 0.62, cv.p.z + 0.3 * dirXZ.x + 0.35 * dirXZ.z);
    const mid = (v: { p: THREE.Vector3; h: number }) => v.p.clone().setY(v.h * 0.55);
    const ground = (p: THREE.Vector3) => p.clone().setY(0);

    this.add({ mode: M.channel, delay: 0, dur: CHANNEL + 0.05, a: hand, col, size: 2.2 });
    if (own) return own;

    const proj = (to: THREE.Vector3, delay: number, curve: number, miss: boolean) => {
      const d = to.distanceTo(hand), travel = Math.min(0.75, 0.42 + d * 0.03);
      const b = miss ? to.clone().addScaledVector(to.clone().sub(hand).normalize(), 3).add(new THREE.Vector3(0, 0.3, 0)) : to;
      this.add({ mode: M.bolt, delay: T0 + delay, dur: travel + 0.8, a: hand, b, col, size: 3.6, p: [travel, curve, miss ? 0 : 1, 0] });
      if (!miss) this.flash(to, col, T0 + delay + travel, 0.6, 3.2);
      hitAt(T0 + delay + travel);
    };
    const touch = (to: THREE.Vector3) => {
      this.add({ mode: M.touch, delay: T0, dur: 0.7, a: to, col });
      this.flash(to, col, T0, 0.35, 2.2);
      hitAt(T0 + 0.15);
    };
    const aura = (p: THREE.Vector3, h: number, descend: boolean) => {
      this.add({ mode: M.aura, delay: T0, dur: 1.2, a: ground(p), col, p: [0, h, descend ? 1 : 0, 0] });
      if (!descend) this.wave(p,col,0.76,T0,1.07);
      if (!descend) this.flash(p.clone().setY(0.8), col, T0, 0.8, 1.2);
    };
    const runes = (p: THREE.Vector3, rad: number, big: boolean) =>
      this.add({ mode: M.rune, delay: T0, dur: big ? 1.3 : 1.1, a: ground(p), col, p: [0, rad, big ? 1 : 0, 0] });

    if (tele) {
      const from = cell(e.src!), to = cell(e.dst!);
      const silver = new THREE.Color('#cfd8ee');
      this.add({ mode: M.mist, delay: CHANNEL - 0.05, dur: 0.9, a: from, col: silver, size: 3.2, boost: 0.85, p: [0, cv.h * 0.9, 0, 0] });
      this.add({ mode: M.mist, delay: CHANNEL + 0.3, dur: 0.9, a: to, col: silver, size: 3.2, boost: 0.85, p: [0, cv.h * 0.9, 0, 0] });
      return { face: null, impact: CHANNEL + 0.5 };
    }

    const area = spellArea(sp);
    if (area) {
      const half = area.shape === 'cube' ? area.size / 2 : area.size;
      if (area.shape === 'sphere' || area.shape === 'cube') {
        const center = area.fromSelf ? ground(cv.p) : ground(atW ?? others[0]?.v.p ?? cv.p);
        const lob = area.fromSelf ? 0 : 0.32;
        this.add({
          mode: M.sphere, delay: T0, dur: lob + 1.0, a: hand, b: center, col, size: 3.4,
          p: [lob, half, area.fromSelf ? 1 : 0, area.shape === 'cube' ? 1 : 0],
        });
        if (area.shape === 'sphere') this.wave(center,col,half,T0+lob,0.78);
        this.flash(center.clone().setY(1), col, T0 + lob, 0.5, 4);
        hitAt(T0 + lob + 0.15);
      } else {
        const L = area.size;
        const from = hand.clone().setY(cv.h * 0.55);
        if (area.shape === 'cone') {
          this.add({ mode: M.cone, delay: T0, dur: 0.95, a: from, b: dirXZ, col, size: 3.2, p: [0, L, 0, 0] });
          this.flash(from.clone().addScaledVector(dirXZ, L * 0.4), col, T0, 0.5, 2.2);
        } else {
          const bolt = /el[eé]tric|rel[aâ]mp|trov/i.test(sp.damageType ?? '');
          this.add({ mode: M.line, delay: T0, dur: 0.8, a: from, b: dirXZ, col, size: 3.4, p: [0, L, bolt ? 1 : 0, 0] });
          this.flash(from.clone().addScaledVector(dirXZ, L * 0.5), col, T0, 0.4, 3);
        }
      }
      return { face: aim, impact: Math.max(impact, T0 + 0.3) };
    }

    const list = tg.length ? tg : [{ id: e.id, v: cv }];
    const selfOnly = others.length === 0;
    if (heal) {
      for (const t of list) aura(t.v.p, t.v.h, false);
    } else if (kind === 'buff' || kind === 'light') {
      for (const t of list) runes(t.v.p, 0.75, false);
    } else if (kind === 'attack' || kind === 'auto' || (kind === 'save' && sp.damage)) {
      if (selfOnly) runes(cv.p, 0.8, false);
      else if (sp.attack === 'melee' || isTouch(sp)) {
        for (const t of others) if (e.hit !== false) touch(mid(t.v));
      } else if (kind === 'auto' && /missil|dardo/i.test(sp.id + sp.name)) {
        // vários dardos com curvas diferentes
        const per = Math.max(1, Math.min(3, Math.ceil(3 / others.length)));
        for (const t of others) for (let i = 0; i < per; i++) proj(mid(t.v), i * 0.09, (i - (per - 1) / 2) * 1.1, false);
      } else {
        for (const t of others) proj(mid(t.v), 0, 0, e.hit === false);
      }
    } else if (kind === 'save') {
      if (selfOnly) runes(cv.p, 0.8, false);
      for (const t of others) aura(t.v.p, t.v.h, true);
    } else if (selfOnly) {
      runes(cv.p, 1.3, true);
    } else {
      const bad = sp.school === 'necromancia' || sp.school === 'encantamento';
      for (const t of others) bad ? aura(t.v.p, t.v.h, true) : runes(t.v.p, 0.75, false);
    }
    return { face: aim, impact };
  }

  /** Avança os efeitos (chamado a cada quadro). */
  update() {
    const now = this.time.value;
    for (let i=this.waves.length-1;i>=0;i--) {
      const {mesh,start,dur,radius}=this.waves[i];
      const n=(now-start)/dur;
      if (n<0) continue;
      if (n>=1) {
        mesh.removeFromParent();
        mesh.material.dispose();
        this.waves.splice(i,1);
        continue;
      }
      mesh.visible=true;
      mesh.scale.setScalar(radius*(0.14+0.86*(1-(1-n)**2)));
      mesh.material.uniforms.fade.value=(1-n)**1.45 * 0.86;
    }
    for (let i = this.active.length - 1; i >= 0; i--) {
      const f = this.active[i];
      const age = now - f.start - f.delay;
      if (age > f.dur) {
        this.group.remove(f.pts);
        if (this.pool.length<24) this.pool.push(f.pts); else f.mat.dispose();
        this.active.splice(i, 1);
      } else f.mat.uniforms.uAge.value = age;
    }
    for (const l of this.lights) l.intensity = 0;
    this.flashes = this.flashes.filter((f) => now - f.start < f.dur);
    for (const f of this.flashes) {
      const k = (now - f.start) / f.dur;
      if (k >= 0) f.l.intensity = f.peak * Math.pow(1 - k, 2) * Math.min(1, k * 12);
    }
  }

  clear() {
    for (const {pts,mat} of this.active) { pts.removeFromParent(); mat.dispose(); }
    for (const {mesh} of this.waves) { mesh.removeFromParent(); mesh.material.dispose(); }
    for (const l of this.lights) l.intensity=0;
    this.active.length=this.flashes.length=this.waves.length=0;
  }

  dispose() {
    this.clear();
    for (const pts of this.pool) pts.material.dispose();
    this.pool.length=0;
    this.warm.material.dispose();
    this.waveBase.dispose();
    this.geom.dispose(); this.plane.dispose(); this.core.dispose(); this.ring.dispose();
  }
}
