import type { Vector3 } from 'three';
import type { Figure } from './builders';
import { core, numbers } from '../rust/core';
import { animateFigure, applyPose, type Motion } from './motion';
import { guardPose } from './hold';
import { holdColossalSword } from './twoHandGrip';

export interface AnimatedView {
  fig: Figure;
  inCombat?: boolean;
  pos: Vector3;
  queue: Vector3[];
  motion: Motion;
  facing: number;
  lunge: number;
  cast?: number;
  lungeIn?: number;
  flash: number;
  shake: number;
  tele?: { hideAt: number; at: number; to: Vector3 };
  distance: number;
  teleporting: boolean;
  updateFlash: boolean;
  /** Golpe com o braço em andamento (`rust/src/strike.rs`). */
  strike?: StrikeState;
  /** Reação a um golpe (recuo, cambaleio, esquiva). */
  react?: { handle: number; age: number };
  /** Canais extras da pose em uso (tronco de lado, cabeça, pulso): repõe o repouso no fim. */
  posed?: boolean;
  /** Atordoamento (estrelinhas), 0..1. */
  stun?: number;
}

export interface StrikeState {
  handle: number;
  /** Idade no relógio da cena (s) e a do quadro anterior. */
  age: number;
  prev: number;
  duration: number;
  /** Momentos em que a lâmina passa pelo alvo (o segundo só no crítico; -1 sem). */
  impact: [number, number];
  target: string;
}

// Mesmo layout de animate_scene em motion.rs. Posição e efeitos em 0..15,
// pose em 16..35, posição final com avanço e recuo em 36..37, golpe e reação em 38..53
// (strike.rs: números e idades em 38..41, canais extras em 42..51).
const STRIDE = 54;
export function animateViews(views: ReadonlyMap<string, AnimatedView>, dt: number, t: number) {
  if (!views.size) return;
  let size = views.size * STRIDE;
  let batch = !!core?.animate_scene;
  for (const v of views.values()) {
    // O golpe do Rust parte dos eixos originais, sem herdar a IK do quadro anterior.
    if (v.fig.twoHandedWeapon) {
      for (const joint of [...v.fig.arms, ...v.fig.elbows, ...v.fig.hands]) joint.rotation.set(0, 0, 0);
    }
    v.teleporting = false;
    if (v.tele) {
      if (t >= v.tele.at) v.pos.copy(v.tele.to);
      v.teleporting = t >= v.tele.hideAt && t < v.tele.at + 0.12;
      if (t >= v.tele.at + 0.12) v.tele = undefined;
    }
    v.updateFlash = v.flash > 0;
    size += v.queue.length * 3;
    if (v.fig.legs.length > 10) batch = false;
  }
  if (!batch || !core) {
    for (const v of views.values()) advanceSingle(v, dt, t);
    return;
  }

  const data = numbers(size);
  let i = 0, tail = views.size * STRIDE;
  for (const v of views.values()) {
    const { fig, motion } = v;
    v.pos.toArray(data, i);
    data[i+3] = v.facing;
    data[i+4] = fig.root.rotation.y;
    data[i+6] = v.queue.length;
    for (const point of v.queue) {
      point.toArray(data, tail);
      tail += 3;
    }
    data[i+8] = v.lunge;
    data[i+9] = v.cast ?? 0;
    data[i+10] = v.shake;
    data[i+11] = v.lungeIn ?? NaN;
    data[i+12] = v.flash;
    data[i+13] = Number(!!fig.dead);
    data[i+14] = fig.legs.length;
    data[i+15] = Number(fig.knees.length === 2);
    data[i+16] = motion.weight;
    data[i+17] = motion.phase;
    data[i+18] = motion.lean;
    data[i+19] = motion.seed;
    data[i+45] = fig.splay ?? 0.1; // abertura dos braços (ARM0_Z em strike.rs)
    // o que as mãos seguram (`guard` em strike.rs)
    data[i+47] = fig.hold?.right ?? 0;
    data[i+48] = fig.hold?.left ?? 0;
    data[i+38] = v.strike?.handle ?? 0;
    data[i+39] = v.strike?.age ?? 0;
    data[i+40] = v.react?.handle ?? 0;
    data[i+41] = v.react?.age ?? 0;
    i += STRIDE;
  }
  core.animate_scene(views.size, dt, t);
  // O carregamento inicial das curvas pode aumentar a memória do WASM.
  const out = numbers(size);
  i = 0;
  for (const v of views.values()) {
    const { fig } = v;
    v.pos.fromArray(out, i);
    v.facing = out[i+3];
    fig.root.rotation.y = out[i+4];
    v.distance = out[i+5];
    if (out[i+7]) v.queue.splice(0, out[i+7]);
    v.lunge = out[i+8];
    if (v.cast) v.cast = out[i+9];
    v.shake = out[i+10];
    if (v.lungeIn !== undefined) v.lungeIn = Number.isNaN(out[i+11]) ? undefined : out[i+11];
    if (v.updateFlash) v.flash = out[i+12];
    const lift = fig.dead ? 0 : applyPose(fig, v.motion, out, i+16);
    let dip = 0;
    if (v.strike) {
      if (out[i+38]) { v.strike.prev = v.strike.age; v.strike.age = out[i+39]; }
      else v.strike = undefined;
    }
    if (v.react) {
      if (out[i+40]) v.react.age = out[i+41];
      else v.react = undefined;
    }
    if (v.posed) {
      dip = out[i+42];
      if (!fig.dead) applyExtra(fig, out, i+42);
      v.stun = out[i+50];
      if (!out[i+51]) v.posed = false;
    } else if (fig.hold?.right && !fig.dead) fig.hands[1].rotation.x = out[i+47];
    if (!fig.dead) holdColossalSword(fig, !!v.strike, v.inCombat, v.motion.weight);
    if (fig.staffHand && !fig.dead) keepStaff(fig, v.lunge, v.cast ?? 0);
    fig.root.position.set(out[i+36], v.pos.y + lift * fig.root.scale.x + dip, out[i+37]);
    i += STRIDE;
  }
  // por último: a pose dos bichos usa o mesmo buffer das linhas acima
  for (const v of views.values()) if (v.fig.beast && !v.fig.dead) v.fig.root.position.y += poseBeast(v, t);
}

/** Lobos, corvo, rato, gárgula, caveira e a cauda do espectro (`rust/src/beast.rs`). Devolve a altura extra. */
function poseBeast(v: AnimatedView, t: number) {
  const { fig, motion } = v, { kind, bones, pace } = fig.beast!;
  if (!core?.beast_pose) return 0;
  core.beast_pose(kind, t, motion.weight, motion.phase * pace, motion.seed, v.lunge, v.cast ?? 0, v.shake);
  const out = numbers(1 + bones.length * 3);
  bones.forEach((bone, i) => bone.rotation.set(out[1 + i*3], out[2 + i*3], out[3 + i*3]));
  return out[0] * fig.root.scale.x;
}

/**
 * Cajado ou bengala presos à mão: o braço direito parte da pose do modelo (cotovelo dobrado), balança
 * pouco e a mão compensa, para a haste ficar em pé. No ataque e na magia ela se inclina para a frente.
 */
function keepStaff(fig: Figure, attack: number, cast: number) {
  const arm = fig.arms[1], elbow = fig.elbows[1], hand = fig.hands[1];
  const act = Math.max(Math.sin(Math.PI * attack), Math.min(1, cast * 4.5));
  arm.rotation.set(arm.rotation.x * (0.22 + 0.2 * act), arm.rotation.y * 0.3, 0);
  elbow.rotation.set(elbow.rotation.x * 0.15 * (1 - act), 0, 0);
  hand.rotation.set(-(arm.rotation.x + elbow.rotation.x) * (1 - act * 0.55), 0, 0);
}

/** Canais da pose que só o golpe e a reação mexem (repouso quando acabam). */
function applyExtra(fig: Figure, out: Float64Array, at: number) {
  fig.body.rotation.z = out[at + 1];
  if (fig.knees.length !== 2 || fig.arms.length < 2) return;
  if (fig.head) fig.head.rotation.x = out[at + 2];
  fig.arms[0].rotation.z = out[at + 3];
  fig.arms[1].rotation.z = out[at + 4];
  fig.hands[1]?.rotation.set(out[at + 5], out[at + 6], out[at + 7]);
}

// Compatibilidade para TypeScript, binários anteriores e modelos fora do lote.
function advanceSingle(v: AnimatedView, dt: number, t: number) {
  const fig = v.fig;
  let distance = 0;
  // O restante do passo passa para o próximo segmento, inclusive nas diagonais.
  if (core) {
    const data = numbers(6 + 3 * v.queue.length);
    v.pos.toArray(data, 0);
    v.queue.forEach((pt, i) => pt.toArray(data, 6 + i*3));
    const done = core.advance(dt, v.facing, fig.root.rotation.y);
    if (done) v.queue.splice(0, done);
    v.pos.fromArray(data);
    v.facing = data[3];
    fig.root.rotation.y = data[4];
    distance = data[5];
  } else {
    let step=dt*4.2;
    while (v.queue.length && step>0) {
      const goal=v.queue[0], dx=goal.x-v.pos.x, dz=goal.z-v.pos.z;
      const d=Math.hypot(dx,dz), moved=Math.min(d,step);
      if (d>1e-5) v.facing=Math.atan2(dx,dz);
      if (d<=step) {v.pos.copy(goal);v.queue.shift();}
      else v.pos.lerp(goal,moved/d);
      distance+=moved;
      step-=moved;
    }
    // rotação suave
    let cur = fig.root.rotation.y;
    let diff = v.facing - cur;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    cur += diff * (1 - Math.exp(-dt * 14));
    fig.root.rotation.y = cur;
  }
  const lift=animateFigure(fig,v.motion,dt,t,distance,v.lunge,v.cast??0,v.shake);
  if (fig.hold && !fig.dead) guardPose(fig, v.lunge, v.cast);
  if (!fig.dead) holdColossalSword(fig, v.lunge > 0, v.inCombat, v.motion.weight);
  if (fig.staffHand && !fig.dead) keepStaff(fig, v.lunge, v.cast ?? 0);
  const rise = fig.beast && !fig.dead ? poseBeast(v, t) : 0;

  const cur = fig.root.rotation.y;
  const lungeOff = Math.sin(v.lunge * Math.PI) * 0.35;
  const shake = v.shake > 0 ? Math.sin(t * 60) * 0.05 * v.shake : 0;
  fig.root.position.set(v.pos.x + Math.sin(cur) * lungeOff + shake, v.pos.y + lift * fig.root.scale.x + rise, v.pos.z + Math.cos(cur) * lungeOff);

  if (v.lungeIn !== undefined && (v.lungeIn -= dt) <= 0) { v.lunge = 1; v.lungeIn = undefined; }
  if (v.cast) v.cast = Math.max(0, v.cast - dt);
  v.lunge = Math.max(0, v.lunge - dt * 2.6);
  v.shake = Math.max(0, v.shake - dt * 3);
  v.distance = distance;
  if (v.updateFlash) v.flash = Math.max(0, v.flash - dt * 4);
}
