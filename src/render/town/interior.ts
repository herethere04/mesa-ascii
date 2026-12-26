import type { House, Town, TownItem } from '../../rust/town';
import { glassInside } from './cathedral';
import { ceiling, codeAt, GLASS, leaf, lookOf, owned, Plane, runs } from './facade';
import { ALONG, FACE, FLAG, type Mesher, OUT, shade, type Skin, TEX, type V3 } from './mesh';
import { standard } from './kit';
import { FLAT, thing } from './things';

// O lado de dentro de um andar: piso, paredes por dentro, divisórias, portas, escadas e móveis.
// As paredes são desenhadas inteiras; quem as corta na altura certa é o material (material.ts).

/** Porões ficam rasos no desenho: a borda do chão não esconde quem está lá embaixo. */
export const drawnElev = (e: number) => Math.max(e, -0.9);
/** Altura do piso onde as figuras pisam. */
export const FLOOR = 0.04;
const IN = 0.35;
const CAP: Skin = { t: TEX.plain, c: [0.035, 0.026, 0.021] };
const SOIL: Skin = { t: TEX.plain, c: [0.05, 0.036, 0.026] };
const PLANK: Skin = { t: TEX.floor, c: [1.15, 1.02, 0.92] }, MARBLE: Skin = { t: TEX.flags, c: [1, 1, 1], f: FLAG.check }, CHOIR: Skin = { t: TEX.plain, c: [1, 1, 1], f: FLAG.check }, STONE: Skin = { t: TEX.flags, c: [0.82, 0.88, 0.94] }, DIRT: Skin = { t: TEX.plain, c: [0.11, 0.08, 0.055] }, ROCK: Skin = { t: TEX.stone, c: [0.7, 0.68, 0.66] };
const BRASS: Skin = { t: TEX.plain, c: [0.42, 0.28, 0.09] };
const RAIL: Skin = { t: TEX.planks, c: [0.85, 0.66, 0.5] }, GOLD: Skin = { t: TEX.plain, c: [0.55, 0.36, 0.1], e: 0.16, f: FLAG.floor };
const DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;
const solid = (c: string) => c === 'M' || c === 'j' || c === 'D' || c === 'O';

/** `home`: dentro de casa, onde a hora lá fora não muda a força da luz. */
export interface Lamp { kind: number; x: number; y: number; z: number; home?: boolean }

export const itemsOf = (t: Town, h: House, k: number): TownItem[] => {
  const l = h.levels[k];
  return t.items.filter((i) => i.house === h.id && i.x >= l.x && i.y >= l.y && i.x < l.x + h.w && i.y < l.y + h.h);
};

export function interior(m: Mesher, t: Town, tiles: string, h: House, k: number, lit: (cell: number) => boolean = () => true): Lamp[] {
  const l = h.levels[k], e = drawnElev(l.elev), L = lookOf(h), at = (x: number, y: number) => codeAt(t, tiles, h, k, x, y), own = (x: number, y: number) => owned(t, h, k, x, y);
  const cellar = l.elev < 0, attic = l.kind === 'sotao', church = L.stained, fine = h.kind === 'mansao' || h.kind === 'solar';
  m.house = h.id; m.eave = 99; m.frame(); m.rnd = 40; m.face = FACE.fixed;
  const inner: Skin = cellar ? ROCK : church ? { t: TEX.ashlar, f: FLAG.fine, c: l.kind === 'terreo' ? [1.6, 1.5, 1.36] : [0.98, 0.94, 0.9] } : h.kind === 'celeiro' || h.kind === 'anexo' || attic ? { t: TEX.planks, c: [0.95, 0.82, 0.7] }
    : { t: TEX.plaster, c: fine ? [0.92, 0.74, 0.55] : [1.02, 0.9, 0.74] };

  // vãos: escadas que chegam de baixo e aberturas do piso
  const holes = new Set<number>(), stairs = t.stairs.filter((s) => s.house === h.id);
  for (const s of stairs) if (s.low === k - 1) for (let q = 1; q <= s.run; q++) holes.add((s.by - DIR[s.dir][1] * q - l.y) * h.w + s.bx - DIR[s.dir][0] * q - l.x);
  const open = (x: number, y: number) => x >= 0 && y >= 0 && x < h.w && y < h.h && (holes.has(y * h.w + x) || at(x, y) === 'v');

  /** Miolo sem cômodo (telhado baixo de um sótão em L): sem divisória nem piso de andar. */
  const mass = (x: number, y: number) => solid(at(x, y)) && ![-1, 0, 1].some((b) => [-1, 0, 1].some((a) => own(x + a, y + b) && !solid(at(x + a, y + b))));

  // piso, em faixas do mesmo material
  const floorAt = (x: number, y: number) => { const f = baseAt(x, y); return church && l.kind === 'terreo' && h.kind === 'igreja' && f === STONE ? y < 10 ? CHOIR : MARBLE : f; };
  const baseAt = (x: number, y: number) => { const c = at(x, y); if (c === 'p') return STONE; if (c === 'd' || c === ' ') return DIRT; if (c === 'm') return PLANK; for (const [dx, dy] of [...DIR, [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const n = at(x + dx, y + dy); if (own(x + dx, y + dy)) { if (n === 'p') return STONE; if (n === 'm') return PLANK; if (n === 'd') return DIRT; } } return cellar || church ? STONE : PLANK; };
  const X0 = h.x % 64, Z0 = h.y % 64; // a textura conta a partir de um ponto perto da casa: o número tem que caber em 8 bits
  const slab = (x0: number, z0: number, x1: number, z1: number, y: number, s: Skin) => {
    const a = X0 + x0, b = X0 + x1, c = Z0 + z0, d = Z0 + z1;
    m.quad([h.x + x0, y, h.y + z1], [h.x + x1, y, h.y + z1], [h.x + x1, y, h.y + z0], [h.x + x0, y, h.y + z0], { ...s, f: FLAG.floor | (s.f ?? 0) }, s.t === TEX.floor ? [d, a, d, b, c, b, c, a] : [a, d, b, d, b, c, a, c]);
  };
  for (let y = 0; y < h.h; y++) for (let x = 0; x < h.w;) {
    if (!own(x, y) || open(x, y)) { x++; continue; }
    if (mass(x, y)) { m.quad([h.x + x, e + 0.01, h.y + y + 1], [h.x + x + 1, e + 0.01, h.y + y + 1], [h.x + x + 1, e + 0.01, h.y + y], [h.x + x, e + 0.01, h.y + y], shade(PLANK, 0.3)); x++; continue; }
    const s = floorAt(x, y), up = own(x, y - 1), dn = own(x, y + 1); let n = x + 1;
    while (n < h.w && own(n, y) && !open(n, y) && !mass(n, y) && own(n, y - 1) === up && own(n, y + 1) === dn && floorAt(n, y) === s) n++;
    slab(x + (own(x - 1, y) ? 0 : 0.35), y + (up ? 0 : 0.35), n - (own(n, y) ? 0 : 0.35), y + 1 - (dn ? 0 : 0.35), e + FLOOR, s);
    x = n;
  }
  if (attic) { // beirada baixa do sótão, sob o telhado
    for (let y = 0; y < h.h; y++) for (let x = 0; x < h.w;) { if (!owned(t, h, k - 1, x, y) || own(x, y)) { x++; continue; } let n = x + 1; while (n < h.w && owned(t, h, k - 1, n, y) && !own(n, y)) n++; m.quad([h.x + x, e + 0.01, h.y + y + 1], [h.x + n, e + 0.01, h.y + y + 1], [h.x + n, e + 0.01, h.y + y], [h.x + x, e + 0.01, h.y + y], shade(PLANK, 0.4)); x = n; }
  }

  // paredes externas, por dentro
  const hole = (r: { y1: number }, c: string): [number, number] => { const H = r.y1 - l.elev, tall = H > 3; return c === 'j' ? (tall ? [e + (church ? 1 : 1.15), e + Math.min(H - 0.7, church ? 4.5 : 2.6)] : [e + 0.56, e + Math.min(1.36, H - 0.25)]) : [e, e + Math.min(church ? 2.4 : h.kind === 'celeiro' ? 2 : 1.42, H - 0.2)]; };
  for (const r of runs(t, tiles, h, k)) {
    const P = new Plane(m, r.x, r.z, r.d), y1 = cellar ? 0 : r.y1, s0 = r.a, s1 = r.len + r.b, i0 = s0 + Math.sign(r.a) * IN, i1 = s1 + Math.sign(r.b) * IN, shell = attic || l.kind === 'palheiro' || l.kind === 'torre';
    m.face = r.d;
    const back = (a: number, b: number, c: number, d: number, s = inner, o = -IN) => { if (c - a > 0.01 && d - b > 0.01) m.quad(P.p(c, b, o), P.p(a, b, o), P.p(a, d, o), P.p(c, d, o), s, [-c, y1 - b, -a, y1 - b, -a, y1 - d, -c, y1 - d]); };
    const cap = (a: number, b: number, y: number, s = cellar ? SOIL : CAP, o0 = 0, o1 = -IN) => { if (b - a > 0.01) m.quad(P.p(a, y, o0), P.p(b, y, o0), P.p(b, y, o1), P.p(a, y, o1), s); };
    const front = (a: number, b: number, y0: number, yy: number) => { if (shell && b - a > 0.01) P.wall(a, y0, b, yy, shade(inner, 0.7), 0.001, y1); };
    // porão: a terra encosta na parede (a face dela fica 0,2 para dentro da casa da grade)
    if (cellar) cap(r.a > 0 ? 0 : s0, r.b < 0 ? r.len : s1, 0, SOIL, 0.2, 0);
    let s = s0;
    const plainPart = (a: number, b: number) => { back(Math.max(a, i0 < s0 ? -9 : i0), e, Math.min(b, i1 > s1 ? 99 : i1), y1); cap(a === s0 ? Math.min(s0, i0) : a, b === s1 ? Math.max(s1, i1) : b, y1); front(a, b, e, y1); };
    for (let i = 0; i < r.len; i++) {
      const c = r.cells[i].c;
      if (c !== 'j' && c !== 'D' && c !== 'O') continue;
      const w = c === 'j' ? (church ? r.y1 - l.elev > 3 ? 0.37 : 0.2 : 0.23) : 0.42, a = i + 0.5 - w, b = i + 0.5 + w, [q0, q1] = hole(r, c), rev = shade(inner, 0.8);
      if (s === s0 && i0 < s0) back(i0, e, s0, y1);
      plainPart(s, a);
      if (c === 'j') { back(a, e, b, q0); cap(a, b, q0, shade(inner, 0.9)); front(a, b, e, q0); m.rnd = (i * 37 + r.d * 50) % 255; m.quad(P.p(b, q0, -0.11), P.p(a, q0, -0.11), P.p(a, q1, -0.11), P.p(b, q1, -0.11), GLASS); if (church) glassInside(m, r, i + 0.5, w, q0, q1, i + r.d, L, inner); if (shell) P.wall(a, q0, b, q1, GLASS, -0.08, q1); m.rnd = 40; }
      back(a, q1, b, y1); cap(a, b, y1); front(a, b, q1, y1);
      // espessura da parede nos lados do vão
      m.quad(P.p(a, q0, -0.1), P.p(a, q0, -IN), P.p(a, q1, -IN), P.p(a, q1, -0.1), rev); m.quad(P.p(b, q0, -IN), P.p(b, q0, -0.1), P.p(b, q1, -0.1), P.p(b, q1, -IN), rev);
      if (c === 'j' && !church) { // moldura e cortina
        const T = L.beam; for (const [u0, v0, u1, v1] of [[a - 0.07, q0 - 0.08, b + 0.07, q0], [a - 0.07, q1, b + 0.07, q1 + 0.07], [a - 0.07, q0, a, q1], [b, q0, b + 0.07, q1]]) back(u0, v0, u1, v1, T, -IN - 0.025);
      }
      s = b;
    }
    if (s === s0 && i0 < s0) back(i0, e, s0, y1);
    plainPart(s, s1); if (i1 > s1) back(s1, e, i1, y1);
    // igreja: cordões de pedra, embasamento e meias-colunas entre as janelas
    if (church && !cellar && y1 - e > 3) {
      const T: Skin = { t: TEX.plain, c: [0.3, 0.285, 0.26] }, gap = (y: number) => { const [d0, d1] = hole(r, 'D'); return y > d0 && y < d1; };
      for (const [y, q, d] of [[e, 0.22, 0.1], [e + 0.84, 0.1, 0.07], [e + 4.62, 0.13, 0.09]]) {
        let a = i0;
        for (let i = 0; i <= r.len; i++) { const c = i < r.len ? r.cells[i].c : '#', stop = i === r.len || (c === 'D' || c === 'O') && gap(y); if (!stop) continue; const b = i < r.len ? i + 0.05 : i1; if (b - a > 0.02) { back(a, y, b, y + q, T, -IN - d); m.quad(P.p(a, y + q, -IN), P.p(b, y + q, -IN), P.p(b, y + q, -IN - d), P.p(a, y + q, -IN - d), T); } a = i + 0.95; }
      }
      let last = -9; // estandartes nos panos de parede sem janela
      for (let i = 2; i < r.len - 1; i++) { if (i - last < 4 || i < i0 + 1.4 || i > i1 - 1.4 || [i - 2, i - 1, i, i + 1].some((q) => r.cells[q] && r.cells[q].c !== 'M')) continue; last = i; const q = P.p(i - 0.55, 4.25 + e, -IN - 0.1), z = P.p(i + 0.55, 4.25 + e, -IN - 0.1); m.bar(q, z, 0.05, 0.05, BRASS, false); standard(m, (a, b, o) => P.p(i - a, e + 4.25 + b, -IN - 0.09 - o), 0.46, 1.9, true, 0.03); }
      for (let i = 1; i < r.len; i++) { if (i === last || i > 1 && i < r.len - 1 && [i - 2, i - 1, i, i + 1].every((q) => r.cells[q]?.c === 'M')) continue; const u = r.cells[i - 1].c, v = r.cells[i].c; if (u === 'D' || u === 'O' || v === 'D' || v === 'O' || i <= i0 + 0.2 || i >= i1 - 0.2 || (u !== 'j' && v !== 'j' && i % 3)) continue; const p = P.p(i, 0, -IN - 0.02); m.cyl(p[0], p[2], e + 0.22, e + 4.5, 0.055, 0.055, 6, inner, { top: null }); m.cyl(p[0], p[2], e + 4.4, e + 4.62, 0.06, 0.14, 6, T, { top: null }); }
    }
    // rodapé e viga no alto
    if (!church && !cellar && l.kind !== 'palheiro') { let a = i0; for (let i = 0; i <= r.len; i++) { const c = i < r.len ? r.cells[i].c : ''; if (i < r.len && c !== 'D' && c !== 'O') continue; const b = i < r.len ? i + 0.08 : i1; back(a, e, b, e + 0.13, L.beam, -IN - 0.02); a = i + 0.92; } }
  }

  // divisórias
  const ring = (x: number, y: number) => own(x, y) && [-1, 0, 1].some((b) => [-1, 0, 1].some((a) => !own(x + a, y + b)));
  const wallish = (x: number, y: number) => own(x, y) && !mass(x, y) && (solid(at(x, y)) || ring(x, y));
  const part: Skin = cellar ? ROCK : church ? inner : fine ? { t: TEX.planks, c: [1.05, 0.72, 0.52] } : inner, T = 0.11;
  const pbox = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, s: Skin, skip = '') => {
    const X0 = h.x + x0, X1 = h.x + x1, Z0 = h.y + z0, Z1 = h.y + z1, u = (v: number) => v % 64;
    if (!skip.includes('s')) m.quad([X0, y0, Z1], [X1, y0, Z1], [X1, y1, Z1], [X0, y1, Z1], s, [u(X0), y1 - y0, u(X0) + X1 - X0, y1 - y0, u(X0) + X1 - X0, 0, u(X0), 0]);
    if (!skip.includes('n')) m.quad([X1, y0, Z0], [X0, y0, Z0], [X0, y1, Z0], [X1, y1, Z0], s, [u(X0) + X1 - X0, y1 - y0, u(X0), y1 - y0, u(X0), 0, u(X0) + X1 - X0, 0]);
    if (!skip.includes('l')) m.quad([X1, y0, Z1], [X1, y0, Z0], [X1, y1, Z0], [X1, y1, Z1], s, [u(Z0) + Z1 - Z0, y1 - y0, u(Z0), y1 - y0, u(Z0), 0, u(Z0) + Z1 - Z0, 0]);
    if (!skip.includes('o')) m.quad([X0, y0, Z0], [X0, y0, Z1], [X0, y1, Z1], [X0, y1, Z0], s, [u(Z0), y1 - y0, u(Z0) + Z1 - Z0, y1 - y0, u(Z0) + Z1 - Z0, 0, u(Z0), 0]);
    m.quad([X0, y1, Z1], [X1, y1, Z1], [X1, y1, Z0], [X0, y1, Z0], CAP);
  };
  for (let y = 0; y < h.h; y++) for (let x = 0; x < h.w; x++) {
    const c = at(x, y);
    if (!own(x, y) || !solid(c) || ring(x, y) || mass(x, y)) continue;
    const y1 = cellar ? 0 : ceiling(t, h, k, x, y), E = wallish(x + 1, y), W = wallish(x - 1, y), S = wallish(x, y + 1), N = wallish(x, y - 1);
    m.face = FACE.inner;
    const reach = (a: number, b: number) => (ring(a, b) ? 0.46 : 0);
    if (c === 'M' || c === 'j') {
      if (!E && !W && !S && !N) { pbox(x + 0.3, e, y + 0.3, x + 0.7, y1, y + 0.7, part); continue; }
      // braços até o meio dos vizinhos que também são parede
      if (E || W) pbox(W ? x - reach(x - 1, y) : x + 0.5 - T, e, y + 0.5 - T, E ? x + 1 + reach(x + 1, y) : x + 0.5 + T, y1, y + 0.5 + T, part, (W ? 'o' : '') + (E ? 'l' : ''));
      if (N || S) pbox(x + 0.5 - T, e, N ? y - reach(x, y - 1) : y + 0.5 - T, x + 0.5 + T, y1, S ? y + 1 + reach(x, y + 1) : y + 0.5 + T, part, (N ? 'n' : '') + (S ? 's' : ''));
      continue;
    }
    const hor = (E && W) || (!(N && S) && (E || W)), d = hor ? 0 : 1, [ux, uz] = ALONG[d], P = new Plane(m, h.x + x + 0.5 - ux * 0.5, h.y + y + 0.5 - uz * 0.5, d), top = Math.min(e + 1.42, y1 - 0.1), F = L.beam;
    for (const [a, b, y0, yy] of [[0, 0.09, e, y1], [0.91, 1, e, y1], [0.09, 0.91, top, y1]]) {
      const p = P.p(a, 0, T + 0.02), q = P.p(b, 0, -T - 0.02);
      pbox(Math.min(p[0], q[0]) - h.x, y0, Math.min(p[2], q[2]) - h.y, Math.max(p[0], q[0]) - h.x, yy, Math.max(p[2], q[2]) - h.y, F);
    }
    if (hor ? ring(x - 1, y) : ring(x, y + 1)) pbox(hor ? x - 0.46 : x + 0.5 - T, e, hor ? y + 0.5 - T : y + 1, hor ? x : x + 0.5 + T, y1, hor ? y + 0.5 + T : y + 1.46, part);
    if (hor ? ring(x + 1, y) : ring(x, y - 1)) pbox(hor ? x + 1 : x + 0.5 - T, e, hor ? y + 0.5 - T : y - 0.46, hor ? x + 1.46 : x + 0.5 + T, y1, hor ? y + 0.5 + T : y, part);
    if (c === 'D' || c === 'O') { m.face = FACE.door; leaf(m, P, [[0.09, 0.91, (x + y) % 2 === 0]], e + FLOOR, top - e - FLOOR, c === 'O', { t: TEX.planks, c: fine ? [1, 0.6, 0.42] : [0.95, 0.76, 0.6] }, -0.03); }
  }
  m.face = FACE.fixed;

  // escadas que sobem daqui
  for (const s of stairs) {
    const [dx, dy] = DIR[s.dir], up = { x: -dy, y: dx };
    if (s.low === k) {
      const H = drawnElev(h.levels[k + 1].elev) - e, stone = cellar || church, n = Math.max(4, Math.ceil(H / 0.2)), x0 = h.x + s.ax - l.x + 0.5 + dx * 0.5, z0 = h.y + s.ay - l.y + 0.5 + dy * 0.5, len = s.run, sk: Skin = stone ? { t: TEX.ashlar, c: [0.95, 0.92, 0.9] } : RAIL;
      m.frame(x0, e, z0, Math.atan2(dx, dy)); // z local sobe com a escada
      const cut = church && !cellar ? 1.1 : 99; // a da torre é alta: aparece cortada junto com as divisórias
      for (let i = 0; i < n; i++) { const a = len * i / n, b = len * (i + 1) / n, y = H * (i + 1) / n; if (y > cut) { m.box(-0.42, 0, a, 0.42, cut, len, sk, 0, 't'); m.quad([-0.42, cut, len], [0.42, cut, len], [0.42, cut, a], [-0.42, cut, a], CAP); break; } m.box(-0.42, stone ? 0 : y - 0.055, a - 0.02, 0.42, y, b + 0.02, sk, 0, ''); if (!stone) m.quad([0.42, y - H / n, a], [-0.42, y - H / n, a], [-0.42, y - 0.05, a], [0.42, y - 0.05, a], shade(sk, 0.55)); }
      if (!stone) for (const q of [-0.42, 0.42]) { m.bar([q, 0.05, 0], [q, H, len], 0.06, 0.22, shade(sk, 0.75)); m.bar([q, 0.72, 0.05], [q, H + 0.68, len], 0.06, 0.06, shade(sk, 0.85)); for (let i = 0; i <= n; i += 2) m.bar([q, H * i / n, len * i / n], [q, H * i / n + 0.7, len * i / n], 0.04, 0.04, sk, false); }
      m.frame();
      chevron(m, h.x + s.ax - l.x + 0.5, e + FLOOR, h.y + s.ay - l.y + 0.5, Math.atan2(dx, dy));
    }
    if (s.low === k - 1) {
      const bx = s.bx - l.x, by = s.by - l.y;
      chevron(m, h.x + bx + 0.5, e + FLOOR, h.y + by + 0.5, Math.atan2(-dx, -dy));
      const rail = (ax: number, az: number, cx: number, cz: number) => railing(m, h.x + ax, h.y + az, h.x + cx, h.y + cz, e + FLOOR);
      // guarda-corpo dos dois lados e no fundo do vão
      for (const q of [-1, 1]) if (!Array.from({ length: s.run }, (_, i) => wallish(bx - dx * (i + 1) + up.x * q, by - dy * (i + 1) + up.y * q)).some(Boolean)) { const c = [bx + 0.5 + up.x * q * 0.5, by + 0.5 + up.y * q * 0.5]; rail(c[0] - dx * 0.5, c[1] - dy * 0.5, c[0] - dx * (s.run + 0.5), c[1] - dy * (s.run + 0.5)); }
      const far = [bx - dx * (s.run + 1), by - dy * (s.run + 1)];
      if (own(far[0], far[1]) && !wallish(far[0], far[1])) rail(bx + 0.5 - dx * (s.run + 0.5) - up.x * 0.5, by + 0.5 - dy * (s.run + 0.5) - up.y * 0.5, bx + 0.5 - dx * (s.run + 0.5) + up.x * 0.5, by + 0.5 - dy * (s.run + 0.5) + up.y * 0.5);
    }
  }
  // guarda-corpo em volta das aberturas e a espessura do piso
  for (let y = 0; y < h.h; y++) for (let x = 0; x < h.w; x++) if (open(x, y)) for (let d = 0; d < 4; d++) {
    const [ox, oy] = OUT[d];
    if (open(x + ox, y + oy)) continue;
    const [ux, uz] = ALONG[d], a: V3 = [h.x + x + 0.5 + ox * 0.5 - ux * 0.5, 0, h.y + y + 0.5 + oy * 0.5 - uz * 0.5], b: V3 = [a[0] + ux, 0, a[2] + uz];
    m.quad([b[0], e - 0.16, b[2]], [a[0], e - 0.16, a[2]], [a[0], e + FLOOR, a[2]], [b[0], e + FLOOR, b[2]], shade(L.beam, 0.9));
    if (at(x, y) === 'v' && own(x + ox, y + oy) && !wallish(x + ox, y + oy)) railing(m, a[0], a[2], b[0], b[2], e + FLOOR);
  }

  const lamps: Lamp[] = [];
  for (const it of itemsOf(t, h, k)) {
    const x = it.x - l.x, y = it.y - l.y, cx = h.x + x + it.w / 2, cz = h.y + y + it.h / 2, [ox, oy] = OUT[it.rot], bx = ox > 0 ? x - 1 : ox < 0 ? x + it.w : x, by = oy > 0 ? y - 1 : oy < 0 ? y + it.h : y;
    // numa quina da casa a parede do lado também tem espessura: o móvel recua menos, para não entrar nela
    const sx = Math.abs(oy), sy = Math.abs(ox), end = (sx ? it.w : it.h) - 1, corner = !own(bx - sx, by - sy) || !own(bx + sx * (end + 1), by + sy * (end + 1));
    const back = FLAT.has(it.kind) || !solid(at(bx, by)) ? 0 : ring(bx, by) ? (corner ? 0.1 : 0.36) : 0.3;
    if (attic && it.kind === 41) continue;
    const on = lit(it.y * t.w + it.x);
    m.unlit = !on;
    const from = m.mark(), top = cellar ? 0 : ceiling(t, h, k, x, y);
    thing(m, it, cx, e + FLOOR, cz, true, back, top - e);
    if (!attic) m.fit(from, e + FLOOR, top - 0.02);
    m.unlit = false;
    if (on) lamps.push({ kind: it.kind, x: cx, y: e, z: cz, home: true });
  }
  m.house = -1; m.face = FACE.fixed; m.rnd = 0; m.eave = 0;
  return lamps;
}

function railing(m: Mesher, x0: number, z0: number, x1: number, z1: number, y: number) {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len * 3));
  m.bar([x0, y + 0.62, z0], [x1, y + 0.62, z1], 0.08, 0.06, RAIL); m.bar([x0, y + 0.08, z0], [x1, y + 0.08, z1], 0.05, 0.05, RAIL, false);
  for (let i = 0; i <= n; i++) { const t = i / n, w = i === 0 || i === n ? 0.075 : 0.035, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; m.bar([x, y, z], [x, y + (w > 0.05 ? 0.7 : 0.6), z], w, w, RAIL, w > 0.05); }
}

/** Marca dourada no pé e no alto da escada: por aqui se troca de andar. */
function chevron(m: Mesher, x: number, y: number, z: number, rot: number) {
  m.frame(x, y + 0.012, z, rot);
  for (const o of [-0.16, 0.06]) for (const s of [-1, 1]) {
    const a: V3 = [0, 0, o + 0.2], b: V3 = [0, 0, o + 0.08], c: V3 = [0.24 * s, 0, o - 0.1], d: V3 = [0.24 * s, 0, o + 0.02];
    if (s > 0) m.quad(b, a, d, c, GOLD); else m.quad(a, b, c, d, GOLD);
  }
  m.frame();
}
