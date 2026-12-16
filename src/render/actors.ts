import type { Vector3 } from 'three';
import type { Figure } from './builders';
import { core, numbers } from '../rust/core';
import { animateFigure, applyPose, type Motion } from './motion';

export interface AnimatedView {
  fig: Figure;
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
}

// Mesmo layout de animate_scene em motion.rs. Posição e efeitos em 0..15,
// pose em 16..35, posição final com avanço e recuo em 36..37.
const STRIDE = 38;
export function animateViews(views: ReadonlyMap<string, AnimatedView>, dt: number, t: number) {
  if (!views.size) return;
  let size = views.size * STRIDE;
  let batch = !!core?.animate_scene;
  for (const v of views.values()) {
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
    fig.root.position.set(out[i+36], lift * fig.root.scale.x, out[i+37]);
    i += STRIDE;
  }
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

  const cur = fig.root.rotation.y;
  const lungeOff = Math.sin(v.lunge * Math.PI) * 0.35;
  const shake = v.shake > 0 ? Math.sin(t * 60) * 0.05 * v.shake : 0;
  fig.root.position.set(v.pos.x + Math.sin(cur) * lungeOff + shake, lift * fig.root.scale.x, v.pos.z + Math.cos(cur) * lungeOff);

  if (v.lungeIn !== undefined && (v.lungeIn -= dt) <= 0) { v.lunge = 1; v.lungeIn = undefined; }
  if (v.cast) v.cast = Math.max(0, v.cast - dt);
  v.lunge = Math.max(0, v.lunge - dt * 2.6);
  v.shake = Math.max(0, v.shake - dt * 3);
  v.distance = distance;
  if (v.updateFlash) v.flash = Math.max(0, v.flash - dt * 4);
}
