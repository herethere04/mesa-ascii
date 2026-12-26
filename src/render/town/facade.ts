import type { House, Town, Wing } from '../../rust/town';
import { cathedralTop, cathedralWall } from './cathedral';
import { porch, signpost } from './porch';
import { ALONG, FACE, FLAG, type Mesher, OUT, type RGB, shade, type Skin, TEX, type V3 } from './mesh';

// O lado de fora das construções: paredes com enxaimel, janelas, portas, telhados, chaminés.
// `near` acrescenta o que só se vê de perto (molduras, folhas de janela, vigas com volume).

export interface Look { low: Skin; high: Skin; beam: Skin; roof: Skin; stone: Skin; trim: Skin; shutter: Skin; frame: boolean; frameLow: boolean; stained: boolean; plinth: number }

const WOOD: Skin = { t: TEX.planks, c: [0.95, 0.86, 0.76] };
const DARK: Skin = { t: TEX.planks, c: [0.5, 0.42, 0.36] };
export const GLASS: Skin = { t: TEX.plain, c: [1, 1, 1], f: FLAG.glass };
const IRON: Skin = { t: TEX.plain, c: [0.05, 0.05, 0.055] };
const STONE: Skin = { t: TEX.stone, c: [0.78, 0.76, 0.74] };

/** Sorteio estável por construção. */
export const roll = (seed: number, n: number) => { const s = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453; return s - Math.floor(s); };

const PLASTER: RGB[] = [[0.92, 0.82, 0.66], [0.78, 0.74, 0.68], [0.86, 0.68, 0.46], [0.74, 0.62, 0.5], [0.96, 0.9, 0.8], [0.7, 0.7, 0.66], [0.8, 0.58, 0.44]];
const SHUTTERS: RGB[] = [[0.35, 0.5, 0.42], [0.55, 0.22, 0.16], [0.32, 0.4, 0.55], [0.8, 0.7, 0.55], [0.5, 0.42, 0.3]];

export function lookOf(h: House): Look {
  const r = (n: number) => roll(h.seed + h.id * 3, n), pick = <T>(a: T[], n: number) => a[Math.floor(r(n) * a.length)];
  const plaster: Skin = { t: TEX.plaster, c: pick(PLASTER, 1) }, tone = 0.85 + r(2) * 0.35;
  const roofs: Skin[] = [
    r(3) < 0.55 ? { t: TEX.shake, c: [0.72 * tone, 0.66 * tone, 0.6 * tone] } : { t: TEX.slate, c: [0.78 * tone, 0.82 * tone, 0.9 * tone] },
    { t: TEX.tile, c: [0.92 * tone, 0.7 * tone, 0.62 * tone] },
    { t: TEX.thatch, c: [0.7 * tone, 0.68 * tone, 0.62 * tone] },
  ];
  const beam = shade(DARK, 0.8 + r(4) * 0.6), planks = shade({ t: TEX.planks, c: r(5) < 0.5 ? [1.05, 0.92, 0.8] : [1.15, 1.12, 1.08] }, 0.8 + r(6) * 0.5);
  const base: Look = { low: plaster, high: plaster, beam, roof: roofs[h.roof] ?? roofs[0], stone: STONE, trim: beam, shutter: { t: TEX.planks, c: pick(SHUTTERS, 7) }, frame: true, frameLow: true, stained: false, plinth: 0.42 };
  switch (h.kind) {
    case 'igreja': case 'capela': {
      const s: Skin = { t: TEX.ashlar, f: FLAG.fine, c: h.kind === 'igreja' ? [1.12, 0.95, 0.72] : [0.95, 0.88, 0.78] };
      return { ...base, low: s, high: s, stone: shade(s, 0.85), trim: h.kind === 'igreja' ? { t: TEX.plain, c: [0.3, 0.25, 0.18] } : shade(s, 1.12), frame: false, frameLow: false, stained: true, plinth: 0.5, roof: { t: TEX.slate, c: [0.62, 0.68, 0.8] } };
    }
    case 'mansao': return { ...base, low: { t: TEX.ashlar, c: [0.98, 0.9, 0.8] }, high: { t: TEX.plaster, c: [0.96, 0.88, 0.74] }, frameLow: false, shutter: { t: TEX.planks, c: [0.55, 0.16, 0.13] }, roof: { t: TEX.slate, c: [0.7, 0.66, 0.66] } };
    case 'solar': return { ...base, low: { t: TEX.stone, c: [0.72, 0.68, 0.68] }, high: { t: TEX.plaster, c: [0.66, 0.6, 0.55] }, frameLow: false, shutter: { t: TEX.planks, c: [0.3, 0.12, 0.13] }, roof: { t: TEX.tile, c: [0.62, 0.36, 0.33] } };
    case 'estalagem': return { ...base, low: STONE, high: { t: TEX.plaster, c: [0.94, 0.84, 0.66] }, frameLow: false, shutter: { t: TEX.planks, c: [0.28, 0.42, 0.62] }, roof: { t: TEX.tile, c: [0.92, 0.6, 0.5] } };
    case 'funeraria': return { ...base, low: { t: TEX.planks, c: [0.7, 0.62, 0.55] }, high: { t: TEX.plaster, c: [0.7, 0.64, 0.56] }, frameLow: true, shutter: { t: TEX.planks, c: [0.25, 0.22, 0.2] }, roof: { t: TEX.tile, c: [0.8, 0.52, 0.45] } };
    case 'celeiro': return { ...base, low: planks, high: planks, frame: true, plinth: 0.5, roof: roofs[2] };
    case 'anexo': return { ...base, low: planks, high: planks, frame: true, plinth: 0.2 };
  }
  const v = r(8);
  if (v < 0.3) return { ...base, low: STONE, frameLow: false };
  if (v < 0.4) return { ...base, low: STONE, high: STONE, frame: false, frameLow: false };
  if (v < 0.54) return { ...base, high: planks };
  if (v < 0.62) return { ...base, low: planks, high: planks };
  return base;
}

// ---------------------------------------------------------------- medidas

/** Alas de telhado das casas comuns, a partir do recorte da planta. */
export function wingsOf(h: House): Wing[] {
  if (h.wings) return h.wings;
  const top = [...h.levels].reverse().find((l) => l.kind !== 'sotao' && l.kind !== 'palheiro' && l.kind !== 'torre')!;
  const eave = h.kind === 'celeiro' ? 2.7 : h.kind === 'anexo' ? 1.55 : h.kind === 'capela' ? 3.4 : top.elev + 1.8;
  const steep = h.roof === 2 ? 1.15 : h.kind === 'anexo' ? 0.7 : 0.9 + roll(h.seed, 11) * 0.3;
  const rise = (span: number) => Math.min(6, Math.max(0.9, span / 2 * steep));
  const long = h.w >= h.h, c = h.cut;
  const out: Wing[] = [];
  if (!c) return [{ x: 0, y: 0, w: h.w, h: h.h, eave, rise: rise(long ? h.h : h.w), dir: long ? 0 : 1, form: h.roof === 2 && h.w > 5 && h.h > 5 && roll(h.seed, 12) < 0.45 ? 1 : 0 }];
  const north = !!(c & 3), south = !!(c & 12), west = !!(c & 9), east = !!(c & 6);
  if (long) {
    const y0 = north ? h.ch : 0, y1 = south && c === 15 ? h.h - h.ch : north ? h.h : h.h - h.ch;
    out.push({ x: 0, y: y0, w: h.w, h: y1 - y0, eave, rise: rise(y1 - y0), dir: 0, form: 0 });
    const x0 = west ? h.cw : 0, x1 = east ? h.w - h.cw : h.w;
    out.push({ x: x0, y: 0, w: x1 - x0, h: h.h, eave: eave - 0.02, rise: Math.min(rise(x1 - x0), rise(y1 - y0) - 0.25), dir: 1, form: 0 });
  } else {
    const x0 = west ? h.cw : 0, x1 = east && c === 15 ? h.w - h.cw : west ? h.w : h.w - h.cw;
    out.push({ x: x0, y: 0, w: x1 - x0, h: h.h, eave, rise: rise(x1 - x0), dir: 1, form: 0 });
    const y0 = north ? h.ch : 0, y1 = south ? h.h - h.ch : h.h;
    out.push({ x: 0, y: y0, w: h.w, h: y1 - y0, eave: eave - 0.02, rise: Math.min(rise(y1 - y0), rise(x1 - x0) - 0.25), dir: 0, form: 0 });
  }
  return out;
}
const tops = new Map<number, number>();
/** Ponto mais alto da construção. */
export const OUTER_TOP = (h: House) => { let v = tops.get(h.id); if (v === undefined) tops.set(h.id, v = h.kind === 'igreja' ? 36 : Math.max(...wingsOf(h).map((w) => w.eave + w.rise))); return v; };

/** Beiral (altura) sobre um ponto da planta. */
export function eaveAt(h: House, x: number, y: number) {
  let e = 0;
  for (const w of wingsOf(h)) if (w.form < 2 && x >= w.x && y >= w.y && x <= w.x + w.w && y <= w.y + w.h) e = Math.max(e, w.eave);
  return e || Math.max(...wingsOf(h).filter((w) => w.form < 3).map((w) => w.eave));
}

export const owned = (t: Town, h: House, k: number, x: number, y: number) => {
  if (x < 0 || y < 0 || x >= h.w || y >= h.h) return false;
  const l = h.levels[k];
  return t.owner[(l.y + y) * t.w + l.x + x] === h.id * 8 + k + 1;
};
export const codeAt = (t: Town, tiles: string, h: House, k: number, x: number, y: number) => {
  if (x < 0 || y < 0 || x >= h.w || y >= h.h) return ' ';
  const l = h.levels[k];
  return tiles[(l.y + y) * t.w + l.x + x];
};
/** Altura do teto do andar sobre uma casa da planta. */
export function ceiling(t: Town, h: House, k: number, x: number, y: number) {
  const l = h.levels[k];
  if (l.elev < 0) return 0;
  for (let u = k + 1; u < h.levels.length; u++) if (h.levels[u].kind !== 'sotao' && h.levels[u].kind !== 'palheiro' && owned(t, h, u, x, y)) return h.levels[u].elev;
  return Math.max(l.elev + 1.6, eaveAt(h, x + 0.5, y + 0.5));
}

/** Trecho reto de parede externa: canto esquerdo de quem olha de fora, lado e casas em ordem. */
export interface Run { d: number; x: number; z: number; len: number; a: number; b: number; y0: number; y1: number; cells: { x: number; y: number; c: string }[] }

export function runs(t: Town, tiles: string, h: House, k: number): Run[] {
  const out: Run[] = [], l = h.levels[k];
  for (let d = 0; d < 4; d++) {
    const [ox, oy] = OUT[d], [ux, uy] = ALONG[d], hor = ox === 0;
    for (let line = 0; line < (hor ? h.h : h.w); line++) {
      let cur: Run | null = null;
      const n = hor ? h.w : h.h;
      for (let i = 0; i <= n; i++) {
        const s = ux + uy > 0 ? i : n - 1 - i, x = hor ? s : line, y = hor ? line : s;
        const edge = i < n && owned(t, h, k, x, y) && !owned(t, h, k, x + ox, y + oy);
        const top = edge ? ceiling(t, h, k, x, y) : 0;
        if (cur && (!edge || Math.abs(top - cur.y1) > 0.05)) {
          const e = cur.cells[cur.cells.length - 1];
          cur.b = owned(t, h, k, e.x + ux + ox, e.y + uy + oy) ? 0.2 : owned(t, h, k, e.x + ux, e.y + uy) ? 0 : -0.2;
          out.push(cur);
          cur = null;
        }
        if (!edge) continue;
        if (!cur) {
          const back = owned(t, h, k, x - ux + ox, y - uy + oy) ? -0.2 : owned(t, h, k, x - ux, y - uy) ? 0 : 0.2;
          // origem: canto esquerdo da primeira casa, no plano da parede (recuado 0,2)
          const cx = h.x + x + 0.5 - ux * 0.5 + ox * 0.3, cz = h.y + y + 0.5 - uy * 0.5 + oy * 0.3;
          cur = { d, x: cx, z: cz, len: 0, a: back, b: 0, y0: l.elev, y1: top, cells: [] };
        }
        cur.cells.push({ x, y, c: codeAt(t, tiles, h, k, x, y) });
        cur.len++;
      }
    }
  }
  return out;
}

/** Desenha no plano de uma parede: s ao longo, y na altura, o para fora. */
export class Plane {
  constructor(private m: Mesher, private x: number, private z: number, private d: number) {}
  p(s: number, y: number, o: number): V3 { const [ux, uz] = ALONG[this.d], [ox, oz] = OUT[this.d]; return [this.x + ux * s + ox * o, y, this.z + uz * s + oz * o]; }
  /** Pano de parede; a textura corre sem emenda pela fachada. */
  wall(s0: number, y0: number, s1: number, y1: number, k: Skin, o = 0, top = 0) {
    if (s1 - s0 < 0.01 || y1 - y0 < 0.01) return;
    this.m.quad(this.p(s0, y0, o), this.p(s1, y0, o), this.p(s1, y1, o), this.p(s0, y1, o), k, [s0, top - y0, s1, top - y0, s1, top - y1, s0, top - y1]);
  }
  /** Peça em relevo: frente e, de perto, os quatro lados. */
  slab(s0: number, y0: number, s1: number, y1: number, o0: number, o1: number, k: Skin, near = true, grain: 0 | 1 = s1 - s0 > y1 - y0 ? 0 : 1) {
    const ph = (s0 * 1.7 + y0 * 2.3) % 2, w = s1 - s0, h = y1 - y0, m = this.m;
    const front: [number, number, number, number, number, number, number, number] = grain ? [ph, h, ph + w, h, ph + w, 0, ph, 0] : [ph, 0, ph, w, ph + h, w, ph + h, 0];
    if (!near) { m.quad(this.p(s0, y0, o1), this.p(s1, y0, o1), this.p(s1, y1, o1), this.p(s0, y1, o1), k, front); return; }
    const d = o1 - o0, P = (x: number, y: number, z: number) => this.p(x ? s1 : s0, y ? y1 : y0, z ? o1 : o0);
    m.hexa([P(0, 0, 0), P(1, 0, 0), P(0, 1, 0), P(1, 1, 0), P(0, 0, 1), P(1, 0, 1), P(0, 1, 1), P(1, 1, 1)],
      [front, null, [ph, h, ph + d, h, ph + d, 0, ph, 0], [ph, h, ph + d, h, ph + d, 0, ph, 0], [ph, 0, ph, w, ph + d, w, ph + d, 0], [ph, 0, ph, w, ph + d, w, ph + d, 0]], k, Math.min(w, h, d * 1.6));
  }
  /** Escora inclinada no plano da parede. */
  brace(s0: number, y0: number, s1: number, y1: number, w: number, o: number, k: Skin) {
    const l = Math.hypot(s1 - s0, y1 - y0), a = -(y1 - y0) / l * w / 2, b = (s1 - s0) / l * w / 2;
    const q = [[s0 - a, y0 - b], [s1 - a, y1 - b], [s1 + a, y1 + b], [s0 + a, y0 + b]];
    const P = (i: number, z: number) => this.p(q[i][0], q[i][1], z), z0 = Math.max(-0.02, o - 0.07);
    this.m.hexa([P(0, z0), P(1, z0), P(3, z0), P(2, z0), P(0, o), P(1, o), P(3, o), P(2, o)],
      [[0, 0, 0, l, w, l, w, 0], null, ...(this.m.soft ? [[0, 0, 0, w, 0.07, w, 0.07, 0], [0, 0, 0, w, 0.07, w, 0.07, 0], [0, 0, 0, l, 0.07, l, 0.07, 0], [0, 0, 0, l, 0.07, l, 0.07, 0]] as [number, number, number, number, number, number, number, number][] : [null, null, null, null])], k, Math.min(w, 0.1));
  }
}

const isDoor = (c: string) => c === 'D' || c === 'O';

// ---------------------------------------------------------------- paredes

function wallRun(m: Mesher, h: House, L: Look, r: Run, k: number, near: boolean) {
  const P = new Plane(m, r.x, r.z, r.d), ground = r.y0 === 0, low = ground, H = r.y1 - r.y0;
  const skin = low ? L.low : L.high, framed = L.frame && (!low || L.frameLow), church = L.stained;
  const s0 = r.a, s1 = r.len + r.b, y0 = ground ? -0.15 : r.y0, y1 = r.y1, tall = H > 3;
  m.face = r.d; m.eave = y1;
  // vãos
  type Hole = { a: number; b: number; y0: number; y1: number; door: boolean; i: number };
  const holes: Hole[] = [];
  for (let i = 0; i < r.len; i++) {
    const c = r.cells[i].c, pair = i + 1 < r.len && isDoor(c) && isDoor(r.cells[i + 1].c);
    if (isDoor(c)) {
      const top = church ? 2.4 : h.kind === 'celeiro' ? 2 : pair ? 1.55 : 1.42;
      holes.push({ a: i + (pair ? 0.1 : 0.08), b: i + (pair ? 1.9 : 0.92), y0: r.y0, y1: r.y0 + Math.min(top, H - 0.2), door: true, i });
      if (pair) i++;
    } else if (c === 'j') {
      const w = church ? 0.3 : 0.27;
      holes.push(tall ? { a: i + 0.5 - w, b: i + 0.5 + w, y0: r.y0 + 1.15, y1: r.y0 + Math.min(H - 0.7, church ? 4.4 : 2.6), door: false, i }
        : { a: i + 0.5 - w, b: i + 0.5 + w, y0: r.y0 + 0.56, y1: r.y0 + Math.min(1.36, H - 0.25), door: false, i });
    }
  }
  // panos entre os vãos; nas quinas salientes a pedra desenha o contorno
  if (near) m.clip = [r.a > 0 ? s0 : -120, -120, r.b < 0 ? s1 : 120, 120];
  let s = s0;
  for (const q of holes) {
    P.wall(s, y0, q.a, y1, skin, 0, y1);
    P.wall(q.a, q.y1, q.b, y1, skin, 0, y1);
    if (!q.door) P.wall(q.a, y0, q.b, q.y0, skin, 0, y1);
    s = q.b;
  }
  P.wall(s, y0, s1, y1, skin, 0, y1);
  m.unclip();

  for (const q of holes) {
    const mid = (q.a + q.b) / 2, w = q.b - q.a, deep = near ? 0.13 : 0.02, rev = shade(skin, 0.75);
    m.rnd = Math.floor(roll(h.seed + k * 17, r.d * 31 + q.i + r.cells[0].x * 7 + r.cells[0].y * 3) * 255);
    if (near) { // espessura do vão
      m.quad(P.p(q.a, q.y0, 0), P.p(q.a, q.y0, -deep), P.p(q.a, q.y1, -deep), P.p(q.a, q.y1, 0), rev);
      m.quad(P.p(q.b, q.y0, -deep), P.p(q.b, q.y0, 0), P.p(q.b, q.y1, 0), P.p(q.b, q.y1, -deep), rev);
      if (!q.door) m.quad(P.p(q.a, q.y0, 0), P.p(q.b, q.y0, 0), P.p(q.b, q.y0, -deep), P.p(q.a, q.y0, -deep), rev);
    }
    if (q.door) {
      m.rnd = 0;
      // o vão escuro atrás da folha (a folha é desenhada à parte: abre e fecha)
      P.wall(q.a, q.y0, q.b, q.y1, { t: TEX.plain, c: [0.012, 0.01, 0.01] }, near ? -0.3 : 0.01);
      const t = church ? L.trim : L.beam, g = church ? 0.22 : 0.12;
      P.slab(q.a - g, q.y0 - 0.1, q.a, q.y1 + g, 0, 0.09, t, near); P.slab(q.b, q.y0 - 0.1, q.b + g, q.y1 + g, 0, 0.09, t, near);
      P.slab(q.a, q.y1, q.b, q.y1 + g, 0, 0.09, t, near);
      if (ground && near) P.slab(q.a - 0.12, -0.15, q.b + 0.12, 0.05, -0.2, 0.3, shade(L.stone, 1.05));
      if (ground) porch(m, h, L, r, P, q.a, q.b, q.y1, q.i, near);
      if (church) { // arco apontado em volta da porta
        for (const e of [0, 0.16]) { P.brace(q.a - g / 2 - e, q.y1 + g, mid, q.y1 + 1.25 + e, 0.16, 0.1 + e * 0.3, t); P.brace(q.b + g / 2 + e, q.y1 + g, mid, q.y1 + 1.25 + e, 0.16, 0.1 + e * 0.3, t); }
      }
      continue;
    }
    if (church) {
      const c = [[0.9, 0.18, 0.12], [0.15, 0.35, 0.95], [0.95, 0.62, 0.14], [0.2, 0.7, 0.35]][Math.floor(roll(q.i + r.d * 5, 3) * 4)] as unknown as RGB;
      P.wall(q.a, q.y0, q.b, q.y1, { ...GLASS, c, f: FLAG.glass | FLAG.stained }, -deep + 0.01, q.y1);
      // ponta da ogiva
      const tip = q.y1 + 0.55, t = shade(L.trim, 1);
      m.quad(P.p(q.a, q.y1, 0.012), P.p(q.b, q.y1, 0.012), P.p(mid, tip, 0.012), P.p(mid, tip, 0.012), { ...GLASS, c, f: FLAG.glass | FLAG.stained }, [0, 0.55, w, 0.55, w / 2, 0, w / 2, 0]);
      P.brace(q.a - 0.03, q.y1, mid, tip + 0.06, 0.12, 0.05, t); P.brace(q.b + 0.03, q.y1, mid, tip + 0.06, 0.12, 0.05, t);
      P.slab(q.a - 0.1, q.y0, q.a, q.y1, 0, 0.05, t, near); P.slab(q.b, q.y0, q.b + 0.1, q.y1, 0, 0.05, t, near);
      P.slab(q.a - 0.14, q.y0 - 0.12, q.b + 0.14, q.y0, 0, 0.1, t, near);
      if (near) P.slab(mid - 0.025, q.y0, mid + 0.025, q.y1 + 0.3, -deep, 0.02, t);
      continue;
    }
    P.wall(q.a, q.y0, q.b, q.y1, GLASS, near ? -deep + 0.03 : 0.012, q.y1);
    const fr = framed ? L.beam : L.trim;
    P.slab(q.a - 0.07, q.y0 - 0.07, q.b + 0.07, q.y0, 0, near ? 0.1 : 0.04, fr, near);
    P.slab(q.a - 0.07, q.y1, q.b + 0.07, q.y1 + 0.08, 0, 0.06, fr, near);
    if (near) {
      P.slab(q.a - 0.07, q.y0, q.a, q.y1, 0, 0.05, fr); P.slab(q.b, q.y0, q.b + 0.07, q.y1, 0, 0.05, fr);
      P.slab(mid - 0.018, q.y0, mid + 0.018, q.y1, -deep + 0.03, -deep + 0.07, fr);
      P.slab(q.a, (q.y0 + q.y1) / 2 - 0.016, q.b, (q.y0 + q.y1) / 2 + 0.016, -deep + 0.03, -deep + 0.06, fr);
    }
    const v = roll(h.seed, 40 + q.i * 3 + r.d);
    if (v < 0.62) { // folhas de madeira abertas, encostadas na parede
      const sw = w / 2 + 0.02;
      P.slab(q.a - 0.08 - sw, q.y0 - 0.02, q.a - 0.08, q.y1 + 0.02, 0.05, 0.085, L.shutter, near, 1);
      P.slab(q.b + 0.08, q.y0 - 0.02, q.b + 0.08 + sw, q.y1 + 0.02, 0.05, 0.085, L.shutter, near, 1);
      if (near) for (const e of [0.16, 0.6]) for (const a of [q.a - 0.08 - sw, q.b + 0.08]) P.slab(a + 0.02, q.y0 + e, a + sw - 0.02, q.y0 + e + 0.05, 0.085, 0.1, shade(L.shutter, 0.6));
    }
    if (near && ground && v > 0.45 && v < 0.75 && h.kind !== 'celeiro') { // floreira
      P.slab(q.a - 0.04, q.y0 - 0.24, q.b + 0.04, q.y0 - 0.08, 0.02, 0.2, L.beam);
      for (let e = 0; e < 5; e++) { const c = P.p(q.a + 0.04 + e * (w - 0.08) / 4, q.y0 - 0.02, 0.12), f = roll(h.seed, e + q.i * 9); m.blob(c[0], c[1], c[2], 0.075, 0.07, 0.075, { t: TEX.plain, c: f < 0.45 ? [0.05, 0.1, 0.03] : f < 0.7 ? [0.5, 0.07, 0.06] : [0.55, 0.42, 0.12] }, 5, 3); }
    }
  }
  m.rnd = Math.floor(roll(h.seed, 5) * 255);

  // rodapé de pedra
  if (ground && L.plinth > 0) {
    let a = s0;
    for (const q of [...holes.filter((v) => v.door), null]) { const b = q ? q.a - 0.12 : s1; if (b > a) P.slab(a - (a === s0 && r.a > 0 ? 0.06 : 0), -0.15, b + (b === s1 && r.b < 0 ? 0.06 : 0), L.plinth * (tall ? 1.4 : 1), 0, 0.06, L.stone, near); a = q ? q.b + 0.12 : s1; }
  }
  if (framed) {
    const B = L.beam, o = near ? 0.05 : 0.025, W = 0.15, base = ground ? L.plinth : r.y0, free = (i: number) => !holes.some((q) => i > q.a - 0.03 && i < q.b + 0.03);
    P.slab(s0 - 0.03, y1 - 0.17, s1 + 0.03, y1, 0, o + 0.02, B, near);
    let a = s0;
    for (const q of [...holes.filter((v) => v.door), null]) { const b = q ? q.a - 0.12 : s1; if (b > a) P.slab(a, base, b, base + 0.14, 0, o + 0.01, B, near); a = q ? q.b + 0.12 : s1; }
    const posts = [s0 + W / 2];
    for (let i = 1; i < r.len; i++) if (free(i) && (holes.some((q) => !q.door && (Math.abs(q.a - i) < 0.6 || Math.abs(q.b - i) < 0.6)) || i - posts[posts.length - 1] >= 1.6)) posts.push(i);
    if (s1 - posts[posts.length - 1] < 0.5 && posts.length > 1) posts.pop();
    posts.push(s1 - W / 2);
    for (const p of posts) P.slab(p - W / 2, base + 0.14, p + W / 2, y1 - 0.17, 0, o, B, near, 1);
    const rail = r.y0 + (H > 2.4 ? H * 0.5 : 0.95), plank = skin.t === TEX.planks;
    for (let i = 0; i + 1 < posts.length; i++) {
      const p = posts[i] + W / 2, q = posts[i + 1] - W / 2, busy = holes.some((v) => v.b > p && v.a < q);
      if (busy || q - p < 0.35) continue;
      const v = roll(h.seed + k, i * 5 + r.d * 11 + r.cells[0].y);
      if (plank) { if (near && v < 0.4) P.brace(p, base + 0.14, q, y1 - 0.17, 0.12, o - 0.01, B); continue; }
      if (i === 0 && r.a > 0) { P.brace(p, y1 - 0.2, Math.min(q, p + 0.75), base + 0.18, 0.12, o - 0.01, B); }
      else if (i === posts.length - 2 && r.b < 0) { P.brace(q, y1 - 0.2, Math.max(p, q - 0.75), base + 0.18, 0.12, o - 0.01, B); }
      else if (v < 0.3) { P.brace(p, base + 0.14, q, y1 - 0.17, 0.11, o - 0.01, B); P.brace(q, base + 0.14, p, y1 - 0.17, 0.11, o - 0.012, B); continue; }
      P.slab(p, rail, q, rail + 0.11, 0, o - 0.015, B, near);
    }
  } else if (near && !church) { // cunhais de pedra nas quinas
    for (const [e, on] of [[s0, r.a > 0], [s1, r.b < 0]] as const) if (on) for (let y = y0 + 0.1, i = 0; y < y1 - 0.2; y += 0.3, i++) { const q = roll(h.seed + i, r.d + 50), w = (i % 2 ? 0.22 : 0.4) + q * 0.09, a = e === s0 ? e - 0.05 : e - w + 0.05; P.slab(a, y + q * 0.02, a + w, y + 0.285, -0.04, 0.045 + q * 0.03, shade(L.trim === L.beam ? STONE : L.trim, 0.9 + roll(i, 2) * 0.35)); }
  }
  if (church) {
    // contrafortes entre as janelas e cornija
    P.slab(s0 - 0.05, y1 - 0.3, s1 + 0.05, y1 - 0.06, 0, 0.16, L.trim, near);
    P.slab(s0 - 0.03, L.plinth + 0.35, s1 + 0.03, L.plinth + 0.47, 0, 0.08, L.trim, near);
    if (tall) for (let i = 0; i <= r.len; i++) {
      const at = i === 0 ? s0 + 0.2 : i === r.len ? s1 - 0.2 : i;
      if (i > 0 && i < r.len && (r.len < 4 || i % 3 !== 0)) continue;
      if (holes.some((q) => at > q.a - 0.42 && at < q.b + 0.42)) continue;
      const w = 0.24, t = shade(L.low, 1.05);
      P.slab(at - w, -0.15, at + w, H * 0.5, 0, 0.62, t, true, 1);
      P.slab(at - w * 0.85, H * 0.5, at + w * 0.85, H * 0.82, 0, 0.36, t, true, 1);
      for (const [y, a, b, g] of [[H * 0.5, 0.62, 0.36, 0.34], [H * 0.82, 0.36, 0, 0.4]]) m.quad(P.p(at - w, y, a), P.p(at + w, y, a), P.p(at + w, y + g, b), P.p(at - w, y + g, b), L.trim);
    }
  }
}

// ---------------------------------------------------------------- telhados

/** Uma ala: águas com leve curva no beiral, cumeeira que cede no meio, oitões, testeiras. */
export function gable(m: Mesher, h: House, L: Look, g: Wing, near: boolean, attic: boolean) {
  const span = g.dir === 0 ? g.h : g.w, len = g.dir === 0 ? g.w : g.h, half = span / 2;
  // referencial da ala: s ao longo da cumeeira, t atravessado (−half a half)
  const X = h.x + g.x, Z = h.y + g.y;
  const P = (s: number, t: number, y: number): V3 => g.dir === 0 ? [X + s, y, Z + half + t] : [X + half + t, y, Z + len - s];
  const thatch = L.roof.t === TEX.thatch, over = thatch ? 0.34 : 0.26, out = L.stained ? 0.12 : thatch ? 0.24 : 0.22, thick = thatch ? 0.26 : 0.1;
  const k = g.rise / (half - 0.2), rub = roll(h.seed, 21), sag = L.stained ? 0 : Math.min(0.3, len * len * 0.0012 * (0.5 + rub)), hip = g.form === 1 ? Math.min(half, len / 2) : 0;
  const S = near ? Math.max(3, Math.min(20, Math.round(len / 0.8))) : hip ? 2 : 3;
  // perfil da água: (distância do eixo, altura)
  const prof: [number, number][] = [[half + over, g.eave - over * k * 0.55 + 0.02], [half * 0.72, g.eave + g.rise * (1 - (half * 0.72) / (half - 0.2)) + 0.02], [0, g.eave + g.rise]];
  if (!near) prof.splice(1, 1);
  else {
    const at = (d: number): [number, number] => [half * d, g.eave + g.rise * (1 - half * d / (half - 0.2)) + 0.02];
    prof.splice(1, 1, at(0.86), at(0.6), at(0.3));
    if (thatch) prof.unshift([half + over + 0.03, prof[0][1] - 0.15]); // a palha dobra na beira
  }
  // a madeira cedeu: ondas largas no pano e cumeeira afundada no meio (a palha tem ainda calombos)
  const wave = !near ? 0 : L.stained ? 0.012 : thatch ? 0.075 : 0.04;
  const y = (yy: number, s: number, t: number) => yy - sag * Math.sin(Math.PI * Math.min(1, Math.max(0, s / len))) * (1 - t / (half + over)) + thick
    + wave * (Math.sin(s * 1.7 + t * 0.9 + rub * 40) + Math.sin(s * 0.8 - t * 2.1 + rub * 17) * 0.8 + (thatch ? Math.sin(s * 4.3 + t * 3.7) * 0.5 : 0)) * Math.min(1, 0.35 + t / half);
  m.face = FACE.roof; m.eave = g.eave;
  const s0 = -out, s1 = len + out;
  const lip = near && !hip ? [s0 + 0.01, -120, s1 - 0.01, 39.99] : [-120, -120, 120, near ? 39.99 : 120];
  for (const side of [1, -1]) {
    m.clip = lip;
    for (let j = 0; j + 1 < prof.length; j++) for (let i = 0; i < S; i++) {
      const [t0, y0] = prof[j], [t1, y1] = prof[j + 1];
      // nas águas mestras (quatro águas) a cumeeira encurta
      const cut = (t: number) => hip * (1 - t / (half + over));
      const at = (q: number, t: number) => s0 + cut(t) + (s1 - s0 - 2 * cut(t)) * q / S;
      const a = P(at(i, t0), t0 * side, y(y0, at(i, t0), t0)), b = P(at(i + 1, t0), t0 * side, y(y0, at(i + 1, t0), t0));
      const c = P(at(i + 1, t1), t1 * side, y(y1, at(i + 1, t1), t1)), d = P(at(i, t1), t1 * side, y(y1, at(i, t1), t1));
      const v0 = Math.hypot(half + over - t0, y0 - prof[0][1]), v1 = Math.hypot(half + over - t1, y1 - prof[0][1]), V = 40;
      const uv = [at(i, t0), V - v0, at(i + 1, t0), V - v0, at(i + 1, t1), V - v1, at(i, t1), V - v1] as const;
      if (side > 0) m.quad(a, b, c, d, L.roof, uv); else m.quad(b, a, d, c, L.roof, [uv[2], uv[3], uv[0], uv[1], uv[6], uv[7], uv[4], uv[5]]);
    }
    m.unclip();
    // espessura no beiral
    const [t0, y0] = prof[0], e = shade(thatch ? L.roof : L.trim, 0.7);
    for (let i = 0; i < (near ? S : 1); i++) {
      const n = near ? S : 1, a = s0 + (s1 - s0) * i / n, b = s0 + (s1 - s0) * (i + 1) / n, ya = y(y0, a, t0), yb = y(y0, b, t0);
      const q: [V3, V3, V3, V3] = [P(a, t0 * side, ya - thick - 0.03), P(b, t0 * side, yb - thick - 0.03), P(b, t0 * side, yb), P(a, t0 * side, ya)];
      if (side > 0) m.quad(q[0], q[1], q[2], q[3], e); else m.quad(q[1], q[0], q[3], q[2], e);
    }
    if (near && !thatch && !L.stained) for (let s = 0.3; s < len; s += 0.62) { // pontas dos caibros
      const a = P(s, (half - 0.2) * side, g.eave - 0.14), b = P(s, (half + over - 0.03) * side, prof[0][1] - 0.15);
      m.bar(a, b, 0.08, 0.1, L.trim, true);
    }
    if (hip) { // tacaniças
      const e0 = side > 0 ? s1 : s0, ridge = side > 0 ? s1 - hip : s0 + hip;
      const a = P(e0, (half + over) * side, y(prof[0][1], len, half + over)), b = P(e0, -(half + over) * side, y(prof[0][1], len, half + over)), c = P(ridge, 0, y(g.eave + g.rise, ridge, 0));
      const w = half + over, H = Math.hypot(hip, g.rise);
      m.quad(a, b, c, c, L.roof, [0, 40, 2 * w, 40, w, 40 - H, w, 40 - H]);
    }
  }
  // cumeeira: de perto, capas soltas uma a uma; a palha leva o feixe costurado
  const rs = shade(L.roof, 0.72), r0 = s0 + (hip || 0), r1 = s1 - (hip || 0);
  if (near && !thatch) for (let s = r0 + 0.02, i = 0; s < r1 - 0.1; i++) {
    const q = roll(h.seed + i, 71), n = Math.min(r1, s + 0.36 + q * 0.14), a = y(g.eave + g.rise, s, 0) + 0.055, b = y(g.eave + g.rise, n, 0) + 0.03;
    for (const d of [-1, 1]) { const u = 0.15 + q * 0.02; m.bar(P(s, d * u * 0.55, a - u * k * 0.4 + 0.012 * q), P(n + 0.03, d * u * 0.55, b - u * k * 0.4), 0.21, 0.1, shade(rs, 0.85 + roll(i, h.seed) * 0.5), false); }
    s = n;
  }
  for (let i = 0; i < S; i++) {
    const a = r0 + (r1 - r0) * i / S, b = r0 + (r1 - r0) * (i + 1) / S, w = thatch ? 0.36 : 0.16;
    const ya = y(g.eave + g.rise, a, 0) + 0.05, yb = y(g.eave + g.rise, b, 0) + 0.05, dy = w * k * 0.9;
    m.quad(P(a, w, ya - dy), P(b, w, yb - dy), P(b, 0, yb), P(a, 0, ya), rs); m.quad(P(b, -w, yb - dy), P(a, -w, ya - dy), P(a, 0, ya), P(b, 0, yb), rs);
  }
  if (hip) return;
  // oitões: a parede sobe até a cumeeira
  const wallS = L.high, inS = half - 0.2;
  for (const end of [0, 1]) {
    const d = g.dir === 0 ? (end ? 1 : 3) : (end ? 2 : 0), [ox, oz] = OUT[d], [ux, uz] = ALONG[d];
    const c = P(end ? len - 0.2 : 0.2, 0, 0), Q = new Plane(m, c[0], c[2], d);
    // o oitão que fica dentro de outra ala não aparece
    const tip: [number, number] = [c[0] - h.x + ox * 0.6, c[2] - h.y + oz * 0.6];
    if (wingsOf(h).some((o) => o !== g && o.form < 2 && tip[0] > o.x && tip[1] > o.y && tip[0] < o.x + o.w && tip[1] < o.y + o.h && o.eave + o.rise >= g.eave + g.rise - 0.4)) continue;
    m.face = d; m.eave = 99;
    const N = near ? 5 : 3, W = (q: number) => inS * (1 - q);
    for (let i = 0; i < N; i++) {
      const a = i / N, b = (i + 1) / N, ya = g.eave + g.rise * a, yb = g.eave + g.rise * b, T = g.eave + g.rise;
      m.quad(Q.p(-W(a), ya, 0), Q.p(W(a), ya, 0), Q.p(W(b), yb, 0), Q.p(-W(b), yb, 0), wallS, [-W(a), T - ya, W(a), T - ya, W(b), T - yb, -W(b), T - yb]);
    }
    if (L.stained) {
      if (g.w * g.h > 150 && d === 0) { // rosácea sobre o portal
        const ry = g.eave + g.rise * 0.18, R = 1.25;
        for (let i = 0; i < 16; i++) {
          const a = i / 16 * 6.2832, b = (i + 1) / 16 * 6.2832, c = ([[0.9, 0.16, 0.12], [0.14, 0.34, 0.95], [0.95, 0.62, 0.14], [0.5, 0.2, 0.75]] as RGB[])[i % 4];
          m.quad(Q.p(0, ry, 0.03), Q.p(Math.sin(b) * R, ry - Math.cos(b) * R, 0.03), Q.p(Math.sin(b) * R, ry - Math.cos(b) * R, 0.03), Q.p(Math.sin(a) * R, ry - Math.cos(a) * R, 0.03), { ...GLASS, c, f: FLAG.glass | FLAG.stained });
          const p = (r: number, q: number): V3 => Q.p(Math.sin(q) * r, ry - Math.cos(q) * r, 0.06);
          m.bar(p(R + 0.06, a), p(R + 0.06, b), 0.2, 0.2, L.trim, false); if (i % 2 === 0) m.bar(p(0.2, a), p(R, a), 0.07, 0.07, L.trim, false);
        }
      }
      // cruz no alto
      const y0 = g.eave + g.rise + 0.1; m.face = FACE.trim;
      if (d === 0 || d === 2 || g.w > 7) { Q.slab(-0.07, y0, 0.07, y0 + 0.95, -0.07, 0.07, L.trim, true); Q.slab(-0.28, y0 + 0.5, 0.28, y0 + 0.64, -0.07, 0.07, L.trim, true); }
      continue;
    }
    const B = L.beam, o = near ? 0.05 : 0.025;
    if (L.frame) {
      const mid = g.eave + g.rise * 0.46, w = W(0.46);
      Q.slab(-inS, g.eave - 0.02, inS, g.eave + 0.12, 0, o + 0.01, B, near);
      if (g.rise > 1.4) Q.slab(-w, mid, w, mid + 0.12, 0, o, B, near);
      for (const t of g.rise > 1.6 ? [-0.38, 0.38] : [0]) { const e = t * inS; Q.slab(e - 0.07, g.eave + 0.12, e + 0.07, g.rise > 1.4 ? mid : g.eave + g.rise * 0.8, 0, o - 0.01, B, near, 1); }
      if (g.rise > 2) { const f = inS * 0.4, d = Math.min((g.rise * 0.6 - 0.2) / (1 + g.rise / inS), 1.5) * 0.94; for (const e of [-1, 1]) Q.brace(e * f, g.eave + 0.14, e * (f + d), g.eave + 0.14 + d, 0.11, o - 0.012, B); }
      if (g.rise > 2.6) Q.slab(-0.07, mid + 0.12, 0.07, g.eave + g.rise * 0.9, 0, o - 0.01, B, near, 1);
    }
    if (attic && g.rise > 1.7 || h.kind === 'celeiro') {
      const a = 0.24, y0 = g.eave + 0.45, y1 = Math.min(g.eave + 1.15, g.eave + g.rise * 0.7);
      m.rnd = Math.floor(roll(h.seed, d + 60) * 255);
      if (h.kind === 'celeiro') { Q.slab(-0.5, g.eave + 0.2, 0.5, g.eave + 1.3, 0, 0.06, shade(L.beam, 1.2), near, 1); Q.brace(-0.5, g.eave + 0.2, 0.5, g.eave + 1.3, 0.1, 0.075, B); Q.brace(0.5, g.eave + 0.2, -0.5, g.eave + 1.3, 0.1, 0.074, B); }
      else { Q.wall(-a, y0, a, y1, GLASS, 0.015, y1); Q.slab(-a - 0.08, y0 - 0.08, a + 0.08, y0, 0, 0.08, B, near); Q.slab(-a - 0.08, y1, a + 0.08, y1 + 0.08, 0, 0.06, B, near); if (near) { Q.slab(-a - 0.08, y0, -a, y1, 0, 0.05, B); Q.slab(a, y0, a + 0.08, y1, 0, 0.05, B); Q.slab(-0.02, y0, 0.02, y1, 0.01, 0.03, B); } }
      m.rnd = Math.floor(roll(h.seed, 5) * 255);
    }
    // testeiras: tábuas acompanhando a queda do telhado
    m.face = FACE.roof; m.eave = g.eave;
    if (!thatch) {
      const f = P(end ? s1 : s0, 0, 0), F = new Plane(m, f[0], f[2], d);
      for (const side of [1, -1]) for (let j = 0; j + 1 < prof.length; j++) {
        const [t0, a0] = prof[j], [t1, a1] = prof[j + 1], e = end ? len : 0, ya = y(a0, e, t0), yb = y(a1, e, t1), q = [F.p(t0 * side, ya - 0.2, 0.01), F.p(t1 * side, yb - 0.2, 0.01), F.p(t1 * side, yb + 0.02, 0.01), F.p(t0 * side, ya + 0.02, 0.01)] as const;
        const l = Math.hypot(t0 - t1, a1 - a0), uv = [0, 0, 0, l, 0.2, l, 0.2, 0] as const;
        if (side < 0) m.quad(q[0], q[1], q[2], q[3], L.trim, uv); else m.quad(q[1], q[0], q[3], q[2], L.trim, [0, l, 0, 0, 0.2, 0, 0.2, l]);
        // parte de baixo da beirada
        if (near) { const i = (t: number, yy: number): V3 => { const p = F.p(t * side, yy - 0.12, -out); return [p[0], p[1], p[2]]; }; if (side < 0) m.quad(q[1], q[0], i(t0, ya), i(t1, yb), shade(L.trim, 0.6)); else m.quad(q[0], q[1], i(t1, yb), i(t0, ya), shade(L.trim, 0.6)); }
      }
    } else {
      const f = P(end ? s1 : s0, 0, 0), F = new Plane(m, f[0], f[2], d);
      for (const side of [1, -1]) for (let j = 0; j + 1 < prof.length; j++) { const [t0, a0] = prof[j], [t1, a1] = prof[j + 1], e = end ? len : 0, ya = y(a0, e, t0), yb = y(a1, e, t1); const q = [F.p(t0 * side, ya - 0.3, 0), F.p(t1 * side, yb - 0.34, 0), F.p(t1 * side, yb, 0), F.p(t0 * side, ya, 0)] as const; if (side < 0) m.quad(q[0], q[1], q[2], q[3], shade(L.roof, 0.7)); else m.quad(q[1], q[0], q[3], q[2], shade(L.roof, 0.7)); }
    }
    void ux; void uz;
  }
}

/** Trapeira: casinha com janela na água do telhado. */
function dormer(m: Mesher, h: House, L: Look, g: Wing, along: number, side: number, near: boolean) {
  const half = (g.dir === 0 ? g.h : g.w) / 2, k = g.rise / (half - 0.2), y0 = g.eave + 0.35, w = 0.55, hh = 0.78, t = half - 0.2 - 0.35 / k;
  const d = g.dir === 0 ? (side > 0 ? 0 : 2) : (side > 0 ? 1 : 3), len = g.dir === 0 ? g.w : g.h;
  const cx = g.dir === 0 ? h.x + g.x + along : h.x + g.x + half + t * side, cz = g.dir === 0 ? h.y + g.y + half + t * side : h.y + g.y + len - along;
  const P = new Plane(m, cx, cz, d), back = -(hh + 0.45) / k;
  m.face = FACE.roof; m.eave = 200; // some inteira quando o sótão está à mostra
  m.rnd = Math.floor(roll(h.seed, 70 + along * 3 + side) * 255);
  P.wall(-w, y0 - 0.3, w, y0 + hh, L.high, 0);
  m.quad(P.p(-w, y0 + hh, 0), P.p(w, y0 + hh, 0), P.p(0, y0 + hh + 0.5, 0), P.p(0, y0 + hh + 0.5, 0), L.high);
  P.wall(-0.27, y0 + 0.1, 0.27, y0 + hh - 0.08, GLASS, 0.015, y0 + hh);
  for (const q of [-0.35, 0.27]) P.slab(q, y0 + 0.02, q + 0.08, y0 + hh, 0, 0.05, L.beam, near);
  P.slab(-0.35, y0 + 0.02, 0.35, y0 + 0.1, 0, 0.07, L.beam, near); P.slab(-w, y0 + hh - 0.1, w, y0 + hh, 0, 0.05, L.beam, near);
  if (near) P.slab(-0.02, y0 + 0.1, 0.02, y0 + hh - 0.08, 0.02, 0.04, L.beam);
  m.rnd = 0;
  for (const s of [-1, 1]) { // laterais e telhadinho
    const a = P.p(w * s, y0 - 0.3, 0), b = P.p(w * s, y0 + hh, 0), c = P.p(w * s, y0 + hh, back);
    if (s > 0) m.quad(a, c, b, b, L.high); else m.quad(a, b, c, c, L.high);
    const e = P.p((w + 0.14) * s, y0 + hh - 0.08, 0.16), f = P.p(0, y0 + hh + 0.56, 0.16), r = P.p(0, y0 + hh + 0.56, back - 0.45), q = P.p((w + 0.14) * s, y0 + hh - 0.08, back - 0.1);
    if (s > 0) m.quad(e, q, r, f, L.roof); else m.quad(q, e, f, r, L.roof);
    if (near) P.brace((w + 0.14) * s, y0 + hh - 0.1, 0, y0 + hh + 0.52, 0.1, 0.165, L.trim);
  }
}

function chimney(m: Mesher, h: House, L: Look, x: number, y: number) {
  let top = 0;
  for (const g of wingsOf(h)) if (g.form < 2 && x + 0.5 >= g.x - 0.5 && y + 0.5 >= g.y - 0.5 && x + 0.5 <= g.x + g.w + 0.5 && y + 0.5 <= g.y + g.h + 0.5) {
    const half = (g.dir === 0 ? g.h : g.w) / 2, t = Math.abs(g.dir === 0 ? y + 0.5 - g.y - half : x + 0.5 - g.x - half);
    top = Math.max(top, g.eave + g.rise * Math.max(0, 1 - t / half) + 1, g.eave + g.rise * 0.72 + 0.5);
  }
  if (!top) return;
  const cx = h.x + x + 0.5, cz = h.y + y + 0.5, s = L.stone, w = 0.32;
  m.face = FACE.roof; m.eave = 99;
  m.box(cx - w, eaveAt(h, x, y) - 0.4, cz - w, cx + w, top, cz + w, s, 1);
  m.box(cx - w - 0.07, top - 0.22, cz - w - 0.07, cx + w + 0.07, top - 0.08, cz + w + 0.07, shade(s, 0.85), 1, '');
  m.box(cx - w * 0.72, top, cz - w * 0.72, cx + w * 0.72, top + 0.05, cz + w * 0.72, { t: TEX.plain, c: [0.02, 0.018, 0.016] }, 1);
  for (const e of [-0.13, 0.13]) m.cyl(cx + e, cz, top, top + 0.24, 0.1, 0.08, 7, { t: TEX.plain, c: [0.32, 0.15, 0.09] }, { top: { t: TEX.plain, c: [0.02, 0.02, 0.02] } });
}

/** Torre oitavada com agulha, pináculos nas quinas e aberturas dos sinos. */
export function spire(m: Mesher, h: House, L: Look, g: Wing, near: boolean) {
  const cx = h.x + g.x + g.w / 2, cz = h.y + g.y + g.h / 2, R = (g.w / 2 - 0.2) / Math.cos(Math.PI / 8), turn = Math.PI / 8, tower = h.levels.filter((l) => l.kind === 'torre'), base = tower[0]?.elev ?? 5;
  const steps = [...tower.map((l) => l.elev), g.eave];
  const c = (i: number, r: number): [number, number] => [cx + Math.sin(turn + i * Math.PI / 4) * r, cz + Math.cos(turn + i * Math.PI / 4) * r];
  void base;
  for (let q = 0; q + 1 < steps.length; q++) for (let i = 0; i < 8; i++) {
    const [ax, az] = c(i - 1, R), [bx, bz] = c(i, R), y0 = steps[q] - 0.02, y1 = steps[q + 1], l = Math.hypot(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2, nx = (mx - cx) / (R * 0.924), nz = (mz - cz) / (R * 0.924);
    m.face = Math.abs(nx) > Math.abs(nz) ? (nx > 0 ? 1 : 3) : (nz > 0 ? 0 : 2); m.eave = y1;
    const at = (s: number, y: number, o: number): V3 => [ax + (bx - ax) * s / l + nx * o, y, az + (bz - az) * s / l + nz * o];
    const w = 0.52, h0 = y0 + (y1 - y0) * 0.2, h1 = y0 + (y1 - y0) * 0.62, mid = l / 2;
    m.quad(at(0, y0, 0), at(l, y0, 0), at(l, y1, 0), at(0, y1, 0), L.high, [0, y1 - y0, l, y1 - y0, l, 0, 0, 0]);
    const glass: Skin = q === steps.length - 2 ? { t: TEX.plain, c: [0.012, 0.012, 0.016] } : { ...GLASS, c: [[0.9, 0.18, 0.12], [0.15, 0.35, 0.95], [0.95, 0.62, 0.14]][i % 3] as unknown as RGB, f: FLAG.glass | FLAG.stained };
    for (const s of [-1, 1]) {
      const e = mid + s * (w + 0.12), tip = h1 + 0.8;
      m.quad(at(e - w, h0, 0.02), at(e + w, h0, 0.02), at(e + w, h1, 0.02), at(e - w, h1, 0.02), glass, [0, h1 - h0, 2 * w, h1 - h0, 2 * w, 0, 0, 0]);
      m.quad(at(e - w, h1, 0.02), at(e + w, h1, 0.02), at(e, tip, 0.02), at(e, tip, 0.02), glass, [0, 0.8, 2 * w, 0.8, w, 0, w, 0]);
      m.bar(at(e - w, h0, 0.04), at(e - w, h1, 0.04), 0.14, 0.14, L.trim, false); m.bar(at(e + w, h0, 0.04), at(e + w, h1, 0.04), 0.14, 0.14, L.trim, false);
      m.bar(at(e - w, h1, 0.04), at(e, tip, 0.04), 0.14, 0.14, L.trim, false); m.bar(at(e + w, h1, 0.04), at(e, tip, 0.04), 0.14, 0.14, L.trim, false);
      m.bar(at(e - w - 0.1, h0, 0.06), at(e + w + 0.1, h0, 0.06), 0.16, 0.16, L.trim);
      if (near && q === steps.length - 2) for (let y = h0 + 0.25; y < h1; y += 0.3) m.bar(at(e - w, y, 0.05), at(e + w, y, 0.05), 0.12, 0.05, { t: TEX.planks, c: [0.5, 0.42, 0.36] }, false);
    }
    m.bar(at(0, y1 - 0.12, 0.08), at(l, y1 - 0.12, 0.08), 0.26, 0.24, L.trim, false);
    m.bar([ax, y0, az], [ax, y1 + 0.1, az], 0.42, 0.42, shade(L.high, 1.08), false);
  }
  m.face = FACE.roof; m.eave = 99;
  const top = g.eave + g.rise;
  m.cyl(cx, cz, g.eave, g.eave + 0.35, R + 0.3, R + 0.1, 8, L.trim, { turn, smooth: false });
  m.cyl(cx, cz, g.eave + 0.3, top, R + 0.12, 0.06, 8, { ...L.roof }, { turn, smooth: false, top: null });
  for (let i = 0; i < 8; i++) {
    const [x, z] = c(i, R + 0.12), [x1, z1] = c(i, 0.07);
    m.bar([x, g.eave + 0.32, z], [x1, top, z1], 0.14, 0.14, L.trim, false);
    // pináculo
    m.cyl(x, z, g.eave - 0.4, g.eave + 1.1, 0.24, 0.24, 4, L.high, { turn: turn + i * Math.PI / 4 + Math.PI / 4, smooth: false }); m.cyl(x, z, g.eave + 1.1, g.eave + 2.5, 0.32, 0, 4, L.trim, { turn: turn + i * Math.PI / 4 + Math.PI / 4, smooth: false });
    if (near) for (let e = 1; e < 9; e++) { const f = e / 9.5; const px = x + (x1 - x) * f, pz = z + (z1 - z) * f, py = g.eave + 0.32 + (top - g.eave - 0.32) * f; m.blob(px, py, pz, 0.13, 0.13, 0.13, L.trim, 5, 3); }
  }
  m.bar([cx, top - 0.1, cz], [cx, top + 1.5, cz], 0.12, 0.12, IRON); m.bar([cx - 0.45, top + 0.95, cz], [cx + 0.45, top + 0.95, cz], 0.12, 0.12, IRON); m.blob(cx, top + 0.1, cz, 0.2, 0.2, 0.2, { t: TEX.plain, c: [0.5, 0.36, 0.12] }, 8, 5);
}

/** Pirâmide sobre planta oitavada (torreão). */
function bay(m: Mesher, h: House, L: Look, g: Wing) {
  const cx = h.x + g.x + g.w / 2, cz = h.y + g.y + g.h / 2, R = Math.max(g.w, g.h) / 2 / Math.cos(Math.PI / 8) + 0.1;
  m.face = FACE.roof; m.eave = g.eave;
  m.cyl(cx, cz, g.eave - 0.05, g.eave + 0.1, R + 0.1, R + 0.1, 8, L.trim, { turn: Math.PI / 8, smooth: false });
  m.cyl(cx, cz, g.eave + 0.1, g.eave + g.rise, R + 0.15, 0.05, 8, L.roof, { turn: Math.PI / 8, smooth: false, top: null });
  m.cyl(cx, cz, g.eave + g.rise - 0.1, g.eave + g.rise + 0.7, 0.05, 0.02, 5, IRON);
}

// ---------------------------------------------------------------- conjunto

/** Tudo o que se vê de uma construção por fora (menos as folhas das portas). */
export function exterior(m: Mesher, t: Town, tiles: string, h: House, near: boolean) {
  const L = lookOf(h), attic = h.levels.some((l) => l.kind === 'sotao');
  m.house = h.id; m.frame(); m.rnd = Math.floor(roll(h.seed, 5) * 255);
  h.levels.forEach((l, k) => {
    if (l.elev < 0 || l.kind === 'sotao' || l.kind === 'palheiro' || l.kind === 'torre' && h.kind === 'igreja') return;
    for (const r of runs(t, tiles, h, k)) if (h.kind === 'igreja') cathedralWall(m, h, L, r, near); else wallRun(m, h, L, r, k, near);
  });
  if (h.kind === 'igreja') cathedralTop(m, h, L, near); else
  if (h.wings) { // andar de cima em balanço: esteios até o chão; na estalagem, a placa fica num poste na frente
    m.face = FACE.roof; m.eave = 99;
    h.levels.forEach((l, k) => { if (l.elev > 0 && l.kind === 'andar') for (const r of runs(t, tiles, h, k)) { const P = new Plane(m, r.x, r.z, r.d); for (let i = 0; i < r.len; i++) if (!owned(t, h, h.ground, r.cells[i].x, r.cells[i].y) && (i === 0 || i === r.len - 1 || i % 4 === 0)) { const s = i === 0 ? r.a + 0.12 : i === r.len - 1 ? r.len + r.b - 0.12 : i + 0.5; m.bar(P.p(s, 0, -0.1), P.p(s, l.elev, -0.1), 0.17, 0.17, L.beam, false); for (const e of [-1, 1]) if (i + e >= 0 && i + e < r.len) m.bar(P.p(s, l.elev - 0.5, -0.1), P.p(s + e * 0.45, l.elev - 0.05, -0.1), 0.09, 0.09, L.beam, false); const c = P.p(s, 0, -0.1); m.box(c[0] - 0.14, -0.05, c[2] - 0.14, c[0] + 0.14, 0.14, c[2] + 0.14, L.stone); } } });
    if (h.kind === 'estalagem') signpost(m, h, L);
  }
  for (const g of wingsOf(h)) {
    if (g.form < 2) gable(m, h, L, g, near, attic);
    else if (g.form === 2) bay(m, h, L, g);
    else spire(m, h, L, g, near);
  }
  const main = wingsOf(h)[0], len = main.dir === 0 ? main.w : main.h;
  if (attic && main.form === 0 && main.rise > 2.4 && len >= 8 && (h.wings || roll(h.seed, 30) < 0.7))
    for (const side of h.wings ? [1, -1] : [roll(h.seed, 31) < 0.5 ? 1 : -1]) for (let i = 1; i <= Math.floor(len / 5); i++) { const at = len * i / (Math.floor(len / 5) + 1); if (!(h.wings ?? []).some((g) => g !== main && g.form === 0 && g.dir !== main.dir && at > g.x - main.x - 0.5 && at < g.x - main.x + g.w + 0.5)) dormer(m, h, L, main, at, side, near); }
  for (const c of h.chimneys ?? (h.chimney ? [h.chimney] : [])) chimney(m, h, L, c.x, c.y);
  m.house = -1; m.eave = 0; m.rnd = 0; m.face = FACE.fixed;
}

/** Folhas das portas de uma construção: fechadas no vão ou abertas para dentro. */
export function doors(m: Mesher, t: Town, tiles: string, h: House) {
  const L = lookOf(h);
  m.house = h.id; m.eave = 0;
  h.levels.forEach((l, k) => {
    if (l.elev < 0) return;
    for (const r of runs(t, tiles, h, k)) for (let i = 0; i < r.len; i++) {
      const c = r.cells[i].c;
      if (!isDoor(c)) continue;
      const pair = i + 1 < r.len && isDoor(r.cells[i + 1].c), H = Math.min(L.stained ? 2.4 : h.kind === 'celeiro' ? 2 : pair ? 1.55 : 1.42, r.y1 - r.y0 - 0.2);
      m.face = r.d;
      const P = new Plane(m, r.x, r.z, r.d), a = i + (pair ? 0.1 : 0.08), b = i + (pair ? 1.9 : 0.92);
      leaf(m, P, pair ? [[a, (a + b) / 2, false], [(a + b) / 2, b, true]] : [[a, b, false]], r.y0, H, c === 'O' || pair && r.cells[i + 1].c === 'O', L.stained ? { t: TEX.planks, c: [0.7, 0.42, 0.3] } : shade(L.shutter, 0.9));
      if (pair) i++;
    }
  });
  m.house = -1; m.face = FACE.fixed;
}

export function leaf(m: Mesher, P: Plane, parts: [number, number, boolean][], y0: number, H: number, open: boolean, s: Skin, o = -0.1) {
  for (const [a, b, right] of parts) {
    const w = b - a, ang = open ? 1.75 : 0, hinge = right ? b : a, sg = right ? -1 : 1, cs = Math.cos(ang), sn = Math.sin(ang);
    // cada ponto da folha gira em volta da dobradiça, para dentro
    const at = (u: number, y: number, q: number) => P.p(hinge + sg * (u * cs + q * sn * sg * sg), y0 + y, o - u * sn + q * cs);
    const face = (u0: number, v0: number, u1: number, v1: number, q: number, k: Skin, back = false) => {
      const z = back ? -1 : 1, c = [at(u0, v0, q), at(u1, v0, q), at(u1, v1, q), at(u0, v1, q)], f = (sg > 0) === (z > 0) ? c : [c[1], c[0], c[3], c[2]];
      m.quad(f[0] as V3, f[1] as V3, f[2] as V3, f[3] as V3, k, [u0, v1 - v0, u1, v1 - v0, u1, 0, u0, 0]);
    };
    face(0.01, 0.02, w - 0.01, H, 0.05, s); face(0.01, 0.02, w - 0.01, H, 0, s, true);
    const edge = [at(w - 0.01, 0.02, 0.05), at(w - 0.01, 0.02, 0), at(w - 0.01, H, 0), at(w - 0.01, H, 0.05)], e = sg > 0 ? edge : [edge[1], edge[0], edge[3], edge[2]];
    m.quad(e[0] as V3, e[1] as V3, e[2] as V3, e[3] as V3, shade(s, 0.7));
    for (const y of [H * 0.18, H * 0.76]) { face(0.02, y, w * 0.86, y + 0.07, 0.062, IRON); face(0.02, y, w * 0.86, y + 0.09, -0.012, shade(s, 0.7), true); }
    const n = at(w - 0.12, H * 0.48, 0.09); m.blob(n[0], n[1], n[2], 0.035, 0.035, 0.035, { t: TEX.plain, c: [0.3, 0.22, 0.1] }, 6, 4);
  }
}
void WOOD;
