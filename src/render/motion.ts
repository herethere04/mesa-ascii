import { core, numbers } from '../rust/core';
import clips from './fx/motion.json';
import type { Figure } from './builders';

// Curvas em radianos, amostradas pelo SamplingJob + LocalToModelJob do ozz-animation.
// Cada lado ocupa 4 canais (coxa, joelho, braço, cotovelo), seguidos de altura,
// giro dos ombros e inclinação. Sem translação da raiz: o tabuleiro decide a posição.
const mix = (a: number, b: number, t: number) => a + (b-a)*t;
function sample(track: number[][], t: number, channel: number) {
  const f = Math.max(0, Math.min(1,t)) * (track.length-1);
  const i = Math.min(track.length-2,Math.floor(f));
  return mix(track[i][channel], track[i+1][channel], f-i);
}

export interface Motion {
  phase: number;
  weight: number;
  travel: number;
  lean: number;
  seed: number;
}

export function animateFigure(fig: Figure, m: Motion, dt: number, t: number, distance: number,
                              attack: number, cast: number, hit: number) {
  if (fig.dead) return 0;
  if (core) {
    const human = fig.knees.length === 2;
    const size = Math.max(20, 10 + fig.legs.length);
    const data = numbers(size);
    data[0] = m.weight; data[1] = m.phase; data[2] = m.lean; data[3] = m.seed;
    core.pose(dt, t, distance, attack, cast, hit, fig.legs.length, human);
    const out = numbers(size);
    return applyPose(fig, m, out, 0);
  }
  const walk = distance > 0;
  m.weight += ((walk ? 1 : 0) - m.weight) * (1 - Math.exp(-dt * (walk ? 17 : 12)));
  const w = m.weight, phase = m.phase = (m.phase + distance / 2.12) % 1;
  const idle = (t * 0.33 + m.seed) % 1;
  const breath = Math.sin(idle * 6.283185);
  if (fig.knees.length !== 2) {
    fig.legs.forEach((l,i) => {
      // Patas diagonais em fase no lobo, duas ondas alternadas na aranha.
      const offset = fig.legs.length === 4 ? (i === 0 || i === 3 ? 0 : Math.PI) : i * 2.48;
      l.rotation.x = Math.sin(phase*6.283185 + offset) * w * 0.37;
    });
    fig.body.scale.y = 1 + breath * 0.009;
    return w * Math.abs(Math.sin(phase * 12.566)) * 0.037;
  }
  const swing = 1-attack;
  const slash = Math.sin(Math.PI*swing);
  const charge = Math.min(1, Math.max(0, (0.65-cast)/0.32));
  const magic = Math.min(1,cast*4.5);
  const recoil = sample(clips.hit,1-hit,10) - clips.hit[0][10];
  const turn = sample(clips.jog,phase,9) * w;
  fig.body.rotation.y = turn * 0.26 + sample(clips.swing,swing,9)*slash*0.44
    - magic * (sample(clips.cast,charge,9)-0.32)*0.39;
  fig.body.rotation.x = m.lean - 0.66 * recoil * hit + 0.045*w + slash*0.09;
  fig.body.scale.y = 1 + 0.006*breath*(1-w);
  for (let i=0;i<2;i++) {
    const c=i*4;
    fig.legs[i].rotation.x = mix(-0.04, sample(clips.jog,phase,c)*0.72,w);
    fig.knees[i].rotation.x = mix(0.08, sample(clips.jog,phase,c+1)*0.72,w);
    // As mãos estão ocupadas. Reduzimos a amplitude da corrida e espelhamos
    // o gesto da mão esquerda do clipe de magia para a direita da miniatura.
    const rest = (sample(clips.idle,idle,c+2)-0.28)*0.6;
    let arm = mix(rest, (sample(clips.jog,phase,c+2)-0.48)*0.69,w);
    let elbow = mix(sample(clips.idle,idle,c+3)*0.59, sample(clips.jog,phase,c+3)*0.52,w);
    arm += (sample(clips.hit,1-hit,c+2)-clips.hit[0][c+2])*hit;
    if (magic > 0) {
      arm = mix(arm, sample(clips.cast,charge,2)*(i ? 0.92 : 0.47), magic);
      elbow = mix(elbow, -0.28, magic);
    } else if (attack > 0) {
      arm -= slash*(i ? 1.32 + 0.58*Math.cos(swing*Math.PI) : 0.36);
      if (i) elbow = mix(elbow,Math.min(-0.08,sample(clips.swing,swing,7)),slash);
    }
    fig.arms[i].rotation.x = arm;
    fig.elbows[i].rotation.x = elbow;
    fig.arms[i].rotation.y = i ? slash * (0.83 - 1.55*swing) : 0;
  }
  if (fig.head) fig.head.rotation.y = (1-w)*0.13*Math.sin(t*0.6+m.seed*6) - fig.body.rotation.y*0.58;
  if (fig.cape) {
    fig.cape.rotation.x = 0.055 + 0.035 * breath + w*(0.32+0.047*Math.sin(phase*12.566));
    fig.cape.rotation.z = -turn*0.1 + 0.022*Math.sin(t*2+m.seed*8);
  }
  fitDress(fig);
  return w * Math.max(0, sample(clips.jog,phase,8)-0.74) * 0.29;
}

export function applyPose(fig: Figure, m: Motion, out: Float64Array, base: number) {
  const human = fig.knees.length === 2;
  m.weight = out[base]; m.phase = out[base + 1];
  fig.body.scale.y = out[base + 4];
  if (!human) {
    for (let i = 0; i < fig.legs.length; i++) fig.legs[i].rotation.x = out[base + 10 + i];
    return out[base + 5];
  }
  fig.body.rotation.y = out[base + 2]; fig.body.rotation.x = out[base + 3];
  if (fig.head) fig.head.rotation.y = out[base + 6];
  if (fig.cape) { fig.cape.rotation.x = out[base + 7]; fig.cape.rotation.z = out[base + 8]; }
  for (let i = 0; i < 2; i++) {
    const j = 10 + 5 * i;
    fig.legs[i].rotation.x = out[base + j];
    fig.knees[i].rotation.x = out[base + j + 1];
    fig.arms[i].rotation.x = out[base + j + 2];
    fig.elbows[i].rotation.x = out[base + j + 3];
    fig.arms[i].rotation.y = out[base + j + 4];
  }
  fitDress(fig);
  return out[base + 5];
}

// Limita a passada sob a saia longa nos dois caminhos de animação.
function fitDress(fig: Figure) {
  if (!fig.longDress) return;
  if (fig.solarStaff) {
    const arm = fig.arms[1], elbow = fig.elbows[1];
    arm.rotation.y -= 0.58;
    elbow.rotation.x = -Math.PI / 2 - arm.rotation.x * 0.65 + elbow.rotation.x * 0.12;
    fig.solarStaff.rotation.x = -arm.rotation.x - elbow.rotation.x;
  }
  if (fig.cape) fig.cape.rotation.x *= 0.25;
  for (const leg of fig.legs) leg.rotation.x *= 0.38;
  for (const knee of fig.knees) knee.rotation.x *= 0.38;
}
