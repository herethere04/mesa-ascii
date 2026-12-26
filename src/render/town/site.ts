import type { Town, TownWall } from '../../rust/town';
import { roll } from './facade';
import { FACE, type Mesher, shade, type Skin, TEX, type V3 } from './mesh';

// O que cerca a cidade: paliçada de troncos com passarela, torres de vigia, portões e o muro do burgomestre.

const LOG: Skin = { t: TEX.planks, c: [0.86, 0.74, 0.62] }, DARK: Skin = { t: TEX.planks, c: [0.55, 0.46, 0.4] }, STONE: Skin = { t: TEX.stone, c: [0.78, 0.76, 0.75] }, IRON: Skin = { t: TEX.plain, c: [0.05, 0.05, 0.055] }, RED: Skin = { t: TEX.plain, c: [0.24, 0.02, 0.025] }, SHAKE: Skin = { t: TEX.shake, c: [0.62, 0.55, 0.5] };

const inside = (poly: [number, number][], x: number, y: number) => {
  let on = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, ay] = poly[i], [bx, by] = poly[j]; if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) on = !on; }
  return on;
};

function palisade(m: Mesher, a: [number, number], b: [number, number], poly: [number, number][], near: boolean) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (len < 0.05) return;
  const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
  let nx = -uz, nz = ux;
  if (!inside(poly, (a[0] + b[0]) / 2 + nx * 1.5, (a[1] + b[1]) / 2 + nz * 1.5)) { nx = -nx; nz = -nz; }
  if (near) {
    const n = Math.max(1, Math.round(len / 0.29));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, r = roll(Math.floor(x * 7), Math.floor(z * 7)), h = 2.55 + r * 0.4, s = shade(LOG, 0.75 + roll(i, x) * 0.5), q = 0.145 + r * 0.02;
      m.cyl(x, z, -0.1, h, q, q * 0.95, 6, s, { top: null, k0: 0.45 }); m.cyl(x, z, h, h + 0.34, q * 0.95, 0.02, 6, shade(s, 1.25), { top: null });
    }
    for (const y of [0.75, 1.95]) m.bar([a[0] + nx * 0.2, y, a[1] + nz * 0.2], [b[0] + nx * 0.2, y, b[1] + nz * 0.2], 0.12, 0.16, DARK, false);
  } else {
    // de longe: um pano de troncos com a borda dentada
    const n = Math.max(1, Math.round(len / 0.6));
    for (const s of [1, -1]) {
      const p = (t: number, y: number): V3 => [a[0] + (b[0] - a[0]) * t + nx * 0.13 * s, y, a[1] + (b[1] - a[1]) * t + nz * 0.13 * s], fwd = (nx * uz - nz * ux) * s > 0;
      const q = (t0: number, t1: number, y0: number, y1: number, k = LOG) => { const c = [p(t0, y0), p(t1, y0), p(t1, y1), p(t0, y1)] as const, u = [t0 * len, y1 - y0, t1 * len, y1 - y0, t1 * len, 0, t0 * len, 0] as const; if (fwd) m.quad(c[1], c[0], c[3], c[2], k, u, 0.55, 0.55, 1, 1); else m.quad(c[0], c[1], c[2], c[3], k, u, 0.55, 0.55, 1, 1); };
      q(0, 1, -0.1, 2.6);
      for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, c = [p(t0, 2.6), p(t1, 2.6), p((t0 + t1) / 2, 3.1)] as const; if (fwd) m.quad(c[1], c[0], c[2], c[2], shade(LOG, 1.2)); else m.quad(c[0], c[1], c[2], c[2], shade(LOG, 1.2)); }
    }
  }
  // passarela de vigia do lado de dentro
  const P = (o: number, y: number, e: [number, number]): V3 => [e[0] + nx * o, y, e[1] + nz * o];
  m.bar(P(0.55, 1.62, a), P(0.55, 1.62, b), 0.72, 0.07, shade(LOG, 1.05), false);
  if (near && roll(a[0], a[1]) < 0.75) { const c: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; m.bar(P(0.8, -0.05, c), P(0.8, 1.6, c), 0.12, 0.12, DARK, false); m.bar(P(0.18, 0.95, c), P(0.78, 1.56, c), 0.08, 0.1, DARK, false); }
}

function tower(m: Mesher, x: number, z: number, rot: number, near: boolean, flag: number) {
  m.frame(x, 0, z, -rot);
  const w = 0.82, H = 3.05, top = 4.25;
  m.box(-w - 0.08, -0.1, -w - 0.08, w + 0.08, 1.15, w + 0.08, STONE); m.box(-w, 1.15, -w, w, H, w, { ...LOG, c: [0.7, 0.62, 0.55] }, 1);
  for (const a of [-w, w]) for (const b of [-w, w]) m.box(a - 0.1, 1.1, b - 0.1, a + 0.1, top, b + 0.1, DARK);
  // travas em X em cada face
  for (const s of [-1, 1]) { const o = (w + 0.05) * s; m.bar([-w, 1.25, o], [w, H - 0.1, o], 0.07, 0.13, DARK); m.bar([w, 1.25, o], [-w, H - 0.1, o], 0.07, 0.13, DARK); m.bar([o, 1.25, -w], [o, H - 0.1, w], 0.07, 0.13, DARK); m.bar([o, 1.25, w], [o, H - 0.1, -w], 0.07, 0.13, DARK); }
  m.box(-w - 0.28, H, -w - 0.28, w + 0.28, H + 0.12, w + 0.28, LOG, 0, '');
  for (const s of [-1, 1]) { const o = (w + 0.22) * s; m.box(-w - 0.26, H + 0.12, Math.min(o, o - 0.06 * s), w + 0.26, H + 0.62, Math.max(o, o - 0.06 * s), LOG, 1); m.box(Math.min(o, o - 0.06 * s), H + 0.12, -w - 0.26, Math.max(o, o - 0.06 * s), H + 0.62, w + 0.26, LOG, 1); }
  m.cyl(0, 0, top - 0.05, top + 1.5, (w + 0.5) * Math.SQRT2, 0.05, 4, SHAKE, { turn: Math.PI / 4, smooth: false, top: null }); m.cyl(0, 0, top - 0.12, top - 0.05, (w + 0.52) * Math.SQRT2, (w + 0.52) * Math.SQRT2, 4, DARK, { turn: Math.PI / 4, smooth: false, top: null });
  m.bar([0, top + 1.4, 0], [0, top + 2.5, 0], 0.05, 0.05, IRON);
  const y = top + 2.4; m.quad([0, y - 0.45, 0.01], [0.9 * flag, y - 0.25, 0.12], [0, y, 0.01], [0, y, 0.01], RED); m.quad([0.9 * flag, y - 0.25, 0.12], [0, y - 0.45, 0.01], [0, y, 0.01], [0, y, 0.01], RED);
  if (near) for (const s of [-1, 1]) { m.quad([-0.28, 1.7, (w + 0.12) * s], [0.28, 1.7, (w + 0.12) * s], [0.28, 2.85, (w + 0.12) * s], [-0.28, 2.85, (w + 0.12) * s], RED); m.quad([0.28, 1.7, (w + 0.12) * s], [-0.28, 1.7, (w + 0.12) * s], [-0.28, 2.85, (w + 0.12) * s], [0.28, 2.85, (w + 0.12) * s], RED); }
  m.frame();
}

function gate(m: Mesher, w: Extract<TownWall, { k: 'portao' }>, poly: [number, number][], near: boolean) {
  const [a, b, c] = [w.a, w.b, w.c], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, rot = Math.atan2(uz, ux);
  const at = (d: number): [number, number] => [c[0] + ux * d, c[1] + uz * d];
  tower(m, ...at(-2.55), rot, near, -1); tower(m, ...at(2.55), rot, near, 1);
  palisade(m, a, at(-3.3), poly, near); palisade(m, at(3.3), b, poly, near);
  m.frame(c[0], 0, c[1], -rot);
  // travessão, passadiço e folhas abertas
  for (const z of [-0.45, 0.45]) m.bar([-1.8, 2.75, z], [1.8, 2.75, z], 0.2, 0.26, DARK); m.box(-1.8, 2.88, -0.6, 1.8, 2.96, 0.6, LOG, 2, ''); for (const z of [-0.58, 0.53]) m.box(-1.8, 2.96, z, 1.8, 3.4, z + 0.05, LOG, 1);
  const side = inside(poly, c[0] - uz * 3, c[1] + ux * 3) ? 1 : -1;
  for (const s of [-1, 1]) { const x = s * 1.66; m.box(x - 0.06, 0.08, Math.min(0, 1.5 * side), x + 0.06, 2.4, Math.max(0, 1.5 * side), { t: TEX.planks, c: [0.75, 0.62, 0.5] }, 1); for (const y of [0.45, 1.2, 1.95]) m.box(x - 0.08, y, Math.min(0, 1.5 * side), x + 0.08, y + 0.12, Math.max(0, 1.5 * side), IRON, 2, ''); }
  m.quad([-0.55, 1.95, 0.62], [0.55, 1.95, 0.62], [0.55, 2.95, 0.62], [-0.55, 2.95, 0.62], RED); m.quad([0.55, 1.95, 0.61], [-0.55, 1.95, 0.61], [-0.55, 2.95, 0.61], [0.55, 2.95, 0.61], RED); m.quad([-0.55, 1.95, -0.62], [-0.55, 2.95, -0.62], [0.55, 2.95, -0.62], [0.55, 1.95, -0.62], RED);
  m.frame();
}

function estateWall(m: Mesher, w: Extract<TownWall, { k: 'muro' }>) {
  const x0 = w.x + 0.5, z0 = w.y + 0.5, x1 = w.x + w.w - 0.5, z1 = w.y + w.h - 0.5, g = w.x + w.gate + 0.5, s: Skin = { t: TEX.stone, c: [0.85, 0.8, 0.76] }, cap: Skin = { t: TEX.ashlar, c: [1.05, 1, 0.95] }, t = 0.2;
  const seg = (a: number, b: number, c: number, d: number) => { m.box(a, -0.1, b, c, 1.35, d, s); m.box(a - 0.06, 1.35, b - 0.06, c + 0.06, 1.47, d + 0.06, cap, 0, ''); };
  seg(x0 - t, z0 - t, x1 + t, z0 + t); seg(x0 - t, z0 - t, x0 + t, z1 + t); seg(x1 - t, z0 - t, x1 + t, z1 + t); seg(x0 - t, z1 - t, g - 1.6, z1 + t); seg(g + 1.6, z1 - t, x1 + t, z1 + t);
  for (const x of [g - 1.75, g + 1.75, x0, x1]) { m.box(x - 0.32, -0.1, z1 - 0.32, x + 0.32, 1.95, z1 + 0.32, cap); m.box(x - 0.4, 1.95, z1 - 0.4, x + 0.4, 2.07, z1 + 0.4, cap, 0, ''); m.blob(x, 2.27, z1, 0.22, 0.22, 0.22, cap, 9, 6); }
  for (const s2 of [-1, 1]) for (let i = 0; i <= 7; i++) { const z = z1 - i * 0.2, x = g + s2 * 1.42; m.bar([x, 0.1, z], [x, 1.55 + Math.sin(i / 7 * 1.5) * 0.25, z], 0.035, 0.035, IRON, false); if (i === 7) for (const y of [0.3, 1.4]) m.bar([x, y, z1], [x, y, z], 0.035, 0.06, IRON, false); }
}

export interface SitePiece { x: number; z: number; draw(m: Mesher, near: boolean): void }
/** Pedaços da cerca da cidade, cada um com o lugar dele (vão para o lote mais próximo). */
export function sitePieces(t: Town): SitePiece[] {
  const poly = t.walls.flatMap((w) => (w.k === 'palicada' ? w.pts : [])), out: SitePiece[] = [];
  for (const w of t.walls) {
    if (w.k === 'palicada') for (let i = 0; i + 1 < w.pts.length; i++) { const a = w.pts[i], b = w.pts[i + 1]; out.push({ x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, draw: (m, near) => palisade(m, a, b, poly, near) }); }
    else if (w.k === 'portao') out.push({ x: w.c[0], z: w.c[1], draw: (m, near) => gate(m, w, poly, near) });
    else if (w.k === 'torre') out.push({ x: w.x, z: w.y, draw: (m, near) => tower(m, w.x, w.y, w.rot, near, 1) });
    else out.push({ x: w.x + w.w / 2, z: w.y + w.h / 2, draw: (m) => estateWall(m, w) });
  }
  return out;
}
void FACE;
