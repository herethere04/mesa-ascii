import { gable, type Look, type Run } from './facade';
import { ALONG, FACE, FLAG, type Mesher, OUT, type RGB, shade, type Skin, TEX, type V3 } from './mesh';
import type { House, Wing } from '../../rust/town';
import { type SunPart, templarSun } from '../sol';

// O lado de fora da catedral de Santo Andral, no feitio gótico de Colônia: duas torres com flechas
// vazadas na frente, nave alta com janelas próprias, arcobotantes, gabletes e pináculos em toda a volta.
// A planta (e o que se vê ao abrir) continua sendo a do gerador; aqui só muda a casca.

const DARKNESS: Skin = { t: TEX.plain, c: [0.014, 0.013, 0.014] }, GOLD: Skin = { t: TEX.plain, c: [0.62, 0.4, 0.09] };
const PANES: RGB[] = [[0.1, 0.2, 0.75], [0.62, 0.07, 0.08], [0.1, 0.42, 0.4], [0.36, 0.1, 0.52]];
const SUN: RGB = [1, 0.62, 0.1];
const pane = (c: RGB, plain = 0): Skin => ({ t: TEX.plain, c, e: plain * 0.03, f: FLAG.glass | FLAG.stained | plain * FLAG.solid });
/** Alturas: beiral das naves laterais, topo delas na nave alta, beiral e cumeeira da nave alta. */
const LOW = 4.8, SILL = 6.5, HIGH = 9.4, RISE = 5.6;
/** Nave alta e torres da frente, a partir do canto da nave na planta. */
const NAVE = 8, WIDE = 14, IN = 3.5, TOWER = 5.6;

/** Plano vertical qualquer: s para a direita de quem olha, y na altura, o para fora. */
class Side {
  constructor(readonly m: Mesher, private x: number, private z: number, private ux: number, private uz: number, private nx: number, private nz: number) {}
  p(s: number, y: number, o: number): V3 { return [this.x + this.ux * s + this.nx * o, y, this.z + this.uz * s + this.nz * o]; }
  wall(s0: number, y0: number, s1: number, y1: number, k: Skin, o = 0) {
    if (s1 - s0 > 0.01 && y1 - y0 > 0.01) this.m.quad(this.p(s0, y0, o), this.p(s1, y0, o), this.p(s1, y1, o), this.p(s0, y1, o), k, [s0, 40 - y0, s1, 40 - y0, s1, 40 - y1, s0, 40 - y1]);
  }
  tri(a: [number, number], b: [number, number], c: [number, number], k: Skin, o = 0) { this.m.quad(this.p(...a, o), this.p(...b, o), this.p(...c, o), this.p(...c, o), k, [a[0], 40 - a[1], b[0], 40 - b[1], c[0], 40 - c[1], c[0], 40 - c[1]]); }
  bar(s0: number, y0: number, s1: number, y1: number, w: number, d: number, k: Skin, o = 0) { this.m.bar(this.p(s0, y0, o), this.p(s1, y1, o), w, d, k, false); }
  block(s0: number, y0: number, s1: number, y1: number, o0: number, o1: number, k: Skin) {
    this.wall(s0, y0, s1, y1, k, o1);
    const m = this.m, u = (d: number): [number, number, number, number, number, number, number, number] => [0, 40 - y0, d, 40 - y0, d, 40 - y1, 0, 40 - y1];
    m.quad(this.p(s1, y0, o1), this.p(s1, y0, o0), this.p(s1, y1, o0), this.p(s1, y1, o1), k, u(o1 - o0)); m.quad(this.p(s0, y0, o0), this.p(s0, y0, o1), this.p(s0, y1, o1), this.p(s0, y1, o0), k, u(o1 - o0));
    m.quad(this.p(s0, y1, o1), this.p(s1, y1, o1), this.p(s1, y1, o0), this.p(s0, y1, o0), shade(k, 0.9));
  }
}

/** Pontos do arco apontado, da esquerda para a direita, a partir do nascimento. */
const ogive = (s: number, w: number, y: number, n: number) => {
  const l: [number, number][] = [], r: [number, number][] = [];
  for (let i = 0; i <= n; i++) { const a = Math.PI - i / n * Math.PI / 3; l.push([s + w + 2 * w * Math.cos(a), y + 2 * w * Math.sin(a)]); r.unshift([s - w - 2 * w * Math.cos(a), y + 2 * w * Math.sin(a)]); }
  return [...l, ...r.slice(1)];
};
const ring = (F: Side, s: number, y: number, r: number, w: number, k: Skin, o: number, n = 10) => { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; F.bar(s + Math.sin(a) * r, y + Math.cos(a) * r, s + Math.sin(b) * r, y + Math.cos(b) * r, w, w, k, o); } };

const SUN_GLASS: Record<SunPart, Skin> = { ray: pane([1, 0.6, 0.1], 1), dark: pane([1, 0.36, 0.05], 1), rim: pane([1, 0.74, 0.22], 1), disc: pane(SUN, 1), cheek: pane([1, 0.46, 0.08], 1), line: { t: TEX.plain, c: [0.05, 0.02, 0.008] } };
/** O sol do Senhor da Manhã em vidro dourado, com o rosto em chumbo. */
function sun(F: Side, s: number, y: number, R: number, o: number, detail: 0 | 1 | 2 = 1) {
  templarSun((a, b, c, part, layer) => F.tri([s + a[0], y + a[1]], [s + b[0], y + b[1]], [s + c[0], y + c[1]], SUN_GLASS[part], o + layer * 0.004), R, detail);
}

/** Vitral visto de dentro da igreja: s, y e meia-largura no plano da parede externa `r`. */
export function glassInside(m: Mesher, r: Run, s: number, w: number, y0: number, y1: number, i: number, L: Look, wall: Skin) {
  const D = w > 0.3 ? 0.24 : 0.11, [ux, uz] = ALONG[r.d], [ox, oz] = OUT[r.d], F = new Side(m, r.x + ux * r.len - ox * D, r.z + uz * r.len - oz * D, -ux, -uz, -ox, -oz), q = r.len - s, n = 5;
  if (w > 0.3) { // janela alta: ogiva com lancetas e óculo, e a parede fechando os cantos do arco
    const spring = y1 - Math.sqrt(3) * w, arc = ogive(q, w, spring, 5);
    for (let k = 0; k + 1 < arc.length; k++) { const [a, b] = [arc[k], arc[k + 1]]; m.quad(F.p(a[0], a[1], 0.111), F.p(b[0], b[1], 0.111), F.p(b[0], y1 + 0.01, 0.111), F.p(a[0], y1 + 0.01, 0.111), wall, [a[0], 40 - a[1], b[0], 40 - b[1], b[0], 40 - y1, a[0], 40 - y1]); F.bar(...a, ...b, 0.09, 0.1, L.trim, 0.13); }
    lancet(F, q, w - 0.02, y0, spring, L, true, { c: i, sunny: i % 2 === 0, glow: 0.22 }); return;
  }
  for (let k = 0; k < n; k++) F.wall(q - w, y0 + (y1 - y0) * k / n, q + w, y0 + (y1 - y0) * (k + 1) / n, pane(PANES[(k * 3 + i) % 4]), 0);
  sun(F, q, y1 - w * 1.2, w * 0.95, 0.012);
}

/** Janela em ogiva com duas lancetas e óculo; `sunny` põe o sol no alto; `blind` é só o desenho em pedra. */
function lancet(F: Side, s: number, w: number, y0: number, y1: number, L: Look, near: boolean, o: { sunny?: boolean; blind?: boolean; c?: number; glass?: Skin; front?: number; /** luz a mais no vidro, visto de dentro */ glow?: number } = {}) {
  const f = o.front ?? 0.012, arc = ogive(s, w, y1, near ? 5 : 2), top = y1 + Math.sqrt(3) * w, T = L.trim, m = F.m, was = m.rnd;
  const lit = (k: number): Skin => ({ ...pane(PANES[k % 4]), e: o.glow ?? 0 }), g = o.glass ?? (o.blind ? shade(L.high, 0.42) : lit(o.c ?? 0));
  m.rnd = 60 + (o.c ?? 0) * 37 % 180;
  F.wall(s - w, y0, s + w, y1, g, f);
  for (let i = 0; i + 1 < arc.length; i++) F.tri([s, y1], arc[i + 1], arc[i], g, f);
  // faixa de vidro de outra cor na barra e no meio
  if (!o.blind && !o.glass && near) for (const [a, b, c] of [[y0 + 0.08, y0 + 0.42, 1], [(y0 + y1) / 2 - 0.16, (y0 + y1) / 2 + 0.16, 2]]) F.wall(s - w, a, s + w, b, lit((o.c ?? 0) + c), f + 0.004);
  const oy = y1 + w * 0.52;
  if (o.sunny) sun(F, s, near ? oy : y1, w * (near ? 0.86 : 1.1), f + 0.012, near ? 1 : 0);
  m.rnd = was;
  // moldura funda, montante, arquinhos e óculo
  const e = near ? 0.1 : 0.16;
  F.bar(s - w, y0, s - w, y1, e, e, T, f + 0.03); F.bar(s + w, y0, s + w, y1, e, e, T, f + 0.03);
  for (let i = 0; i + 1 < arc.length; i++) F.bar(...arc[i], ...arc[i + 1], e, e, T, f + 0.03);
  F.bar(s - w - 0.1, y0 - 0.04, s + w + 0.1, y0 - 0.04, 0.12, 0.2, T, f + 0.06);
  if (near) {
    F.bar(s, y0, s, y1 - (o.sunny ? 0.2 : 0), 0.06, 0.07, T, f + 0.02);
    if (w > 0.3) { for (const q of [-1, 1]) { const a = ogive(s + q * w / 2, w / 2, y1 - (o.sunny ? w * 0.75 : w * 0.3), 2); for (let i = 0; i + 1 < a.length; i++) F.bar(...a[i], ...a[i + 1], 0.045, 0.06, T, f + 0.02); } if (!o.sunny) { ring(F, s, oy + w * 0.14, w * 0.4, 0.045, T, f + 0.02, 8); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; F.bar(s, oy + w * 0.14, s + Math.sin(a) * w * 0.4, oy + w * 0.14 + Math.cos(a) * w * 0.4, 0.035, 0.04, T, f + 0.02); } } }
  }
  return top;
}

const crocket = (m: Mesher, p: V3, r: number, k: Skin) => m.blob(p[0], p[1], p[2], r, r * 1.15, r, k, 4, 2);
/** Florão: a cruz de folhas na ponta de cada gablete e pináculo. */
function finial(m: Mesher, p: V3, r: number, k: Skin) { m.cyl(p[0], p[2], p[1] - r, p[1] + r * 2.2, r * 0.32, r * 0.2, 4, k, { smooth: false }); m.blob(p[0], p[1] + r * 0.7, p[2], r, r * 0.42, r, k, 4, 2); m.blob(p[0], p[1] + r * 2.2, p[2], r * 0.42, r * 0.5, r * 0.42, k, 4, 2); }

/** Gablete: triângulo vazado e rendado sobre uma janela ou portal. */
function gablet(F: Side, s: number, w: number, y0: number, h: number, L: Look, near: boolean, o = 0.1, solid = true) {
  const T = L.trim, m = F.m;
  if (solid) F.tri([s - w, y0], [s + w, y0], [s, y0 + h], shade(L.high, 0.9), o - 0.05);
  for (const q of [-1, 1]) {
    F.bar(s + q * w * 1.04, y0 - 0.04, s, y0 + h, near ? 0.13 : 0.18, 0.14, T, o);
    if (near) for (let i = 1, n = Math.max(3, Math.round(h / 0.42)); i < n; i++) crocket(m, F.p(s + q * (w * 1.04 * (1 - i / n) + 0.07), y0 + h * i / n + 0.05, o), 0.075, T);
  }
  if (near && solid) { const r = Math.min(w, h) * 0.24, y = y0 + h * 0.34; F.m.quad(F.p(s - r, y, o - 0.04), F.p(s, y - r, o - 0.04), F.p(s + r, y, o - 0.04), F.p(s, y + r, o - 0.04), DARKNESS); ring(F, s, y, r, 0.05, T, o - 0.02, 8); }
  finial(m, F.p(s, y0 + h + 0.06, o), near ? 0.13 : 0.16, T);
}

/** Pináculo: fuste quadrado com frestas, coruchéu e folhas. */
function pinnacle(m: Mesher, x: number, z: number, y: number, r: number, shaft: number, h: number, L: Look, near: boolean, turn = 0) {
  const T = L.trim, a = turn + Math.PI / 4;
  m.cyl(x, z, y, y + shaft, r * 1.3, r * 1.3, 4, L.high, { turn: a, smooth: false, top: null });
  if (near) { m.cyl(x, z, y + shaft - 0.06, y + shaft + 0.06, r * 1.65, r * 1.65, 4, T, { turn: a, smooth: false }); for (let i = 0; i < 4; i++) { const b = turn + i * Math.PI / 2, s = Math.sin(b), c = Math.cos(b); m.bar([x + s * r * 0.95, y + shaft * 0.15, z + c * r * 0.95], [x + s * r * 0.95, y + shaft * 0.82, z + c * r * 0.95], r * 0.7, 0.02, DARKNESS, false); } }
  m.cyl(x, z, y + shaft, y + shaft + h, r * 1.45, 0.02, 4, T, { turn: a, smooth: false, top: null });
  if (near) for (let i = 0; i < 4; i++) for (let k = 1; k < 5; k++) { const f = k / 5.2, d = r * 1.45 * (1 - f), b = a + i * Math.PI / 2; crocket(m, [x + Math.sin(b) * d, y + shaft + h * f, z + Math.cos(b) * d], r * 0.26, T); }
  finial(m, [x, y + shaft + h, z], r * 0.55, T);
}

/** Balaustrada rendada no alto de uma parede. */
function parapet(F: Side, s0: number, s1: number, y: number, o: number, L: Look, near: boolean) {
  const T = L.trim, n = Math.max(1, Math.round((s1 - s0) / (near ? 0.42 : 1.4)));
  F.block(s0, y - 0.24, s1, y, -0.05, o + 0.1, T);
  F.bar(s0, y + 0.52, s1, y + 0.52, 0.1, 0.13, T, o);
  for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n; F.bar(s, y, s, y + 0.5, near ? 0.055 : 0.12, 0.07, T, o); if (near && i < n) { const q = (s1 - s0) / n; F.bar(s, y + 0.22, s + q / 2, y + 0.46, 0.04, 0.05, T, o); F.bar(s + q / 2, y + 0.46, s + q, y + 0.22, 0.04, 0.05, T, o); } }
}

/** Contraforte em degraus com pináculo; `fly`, arcobotante até a parede da nave alta, `fly` quadrados para dentro. */
function pier(F: Side, s: number, L: Look, near: boolean, H: number, fly = 0) {
  const m = F.m, w = 0.3, k = shade(L.low, 1.04), T = L.trim, face = m.face, eave = m.eave;
  F.block(s - w, -0.15, s + w, H * 0.42, 0, 0.72, k); F.block(s - w * 0.88, H * 0.42, s + w * 0.88, H, 0, 0.5, k);
  m.quad(F.p(s - w, H * 0.42, 0.72), F.p(s + w, H * 0.42, 0.72), F.p(s + w * 0.88, H * 0.42 + 0.34, 0.5), F.p(s - w * 0.88, H * 0.42 + 0.34, 0.5), T);
  if (near) { lancet(F, s, 0.13, H * 0.55, H * 0.8, L, false, { blind: true, front: 0.52 }); gablet(F, s, w * 0.95, H * 0.88, 0.55, L, false, 0.56, false); }
  m.face = FACE.roof; m.eave = 99;
  const c = F.p(s, 0, 0.22);
  pinnacle(m, c[0], c[2], H - 0.05, 0.3, fly ? 1.7 : 0.9, fly ? 1.9 : 1.5, L, near, Math.atan2(F.p(0, 0, 1)[0] - F.p(0, 0, 0)[0], F.p(0, 0, 1)[2] - F.p(0, 0, 0)[2]));
  if (fly) for (const [y0, y1] of [[H + 0.1, HIGH - 1.6], [H + 1.1, HIGH - 0.5]]) {
    // arco por baixo, coroamento reto por cima
    const n = near ? 6 : 3; let a: V3 | null = null;
    for (let i = 0; i <= n; i++) { const t = i / n, b = F.p(s, y0 + (y1 - y0 - 0.45) * Math.sin(t * Math.PI / 2), 0.1 - t * (fly + 0.1)); if (a) m.bar(a, b, 0.2, 0.22, k, false); a = b; }
    m.bar(F.p(s, y0 + 0.62, 0.1), F.p(s, y1, -fly), 0.26, 0.16, T, false);
    if (near) for (let i = 1; i < 5; i++) { const t = i / 5, q = F.p(s, y0 + 0.62 + (y1 - y0 - 0.62) * t + 0.13, 0.1 - t * (fly + 0.1)); crocket(m, q, 0.08, T); const lo = y0 + (y1 - y0 - 0.45) * Math.sin(t * Math.PI / 2); m.bar(F.p(s, lo, 0.1 - t * (fly + 0.1)), q, 0.07, 0.07, T, false); }
  }
  m.face = face; m.eave = eave;
}

/** Portal: arquivoltas em degraus, tímpano e gablete alto. */
function portal(F: Side, s: number, w: number, H: number, L: Look, near: boolean, big: boolean) {
  const T = L.trim, n = near ? 5 : 3;
  for (let e = 0; e < (near ? 4 : 2); e++) {
    const q = w + 0.1 + e * 0.13, o = 0.06 + e * 0.13, arc = ogive(s, q, H, n);
    F.bar(s - q, -0.1, s - q, H, 0.12, 0.13, e % 2 ? L.high : T, o); F.bar(s + q, -0.1, s + q, H, 0.12, 0.13, e % 2 ? L.high : T, o);
    for (let i = 0; i + 1 < arc.length; i++) { F.bar(...arc[i], ...arc[i + 1], 0.12, 0.13, e % 2 ? L.high : T, o); if (near && e === 1) crocket(F.m, F.p((arc[i][0] + arc[i + 1][0]) / 2, (arc[i][1] + arc[i + 1][1]) / 2, o + 0.09), 0.07, T); }
  }
  // tímpano com o sol
  const arc = ogive(s, w, H, n); for (let i = 0; i + 1 < arc.length; i++) F.tri([s, H], arc[i + 1], arc[i], shade(L.high, 0.8), 0.02);
  F.bar(s - w, H, s + w, H, 0.12, 0.12, T, 0.05); sun(F, s, H + w * 0.62, w * 0.6, 0.05, near ? 2 : 0);
  const y = H + Math.sqrt(3) * (w + 0.5);
  gablet(F, s, w + 0.75, y - (w + 0.4) * 1.25, big ? 3.1 : 2.4, L, near, 0.52, false);
  F.m.face = FACE.roof; F.m.eave = 99;
  // degraus em meia-lua
  F.m.face = FACE.fixed; F.m.eave = 0;
  for (const [e, y1] of [[1.5, 0.05], [1.05, 0.1]]) { const R = w + e, k = 14, P = (i: number, yy: number, r = R): V3 => F.p(s + Math.cos(i / k * Math.PI) * r, yy, 0.02 + Math.sin(i / k * Math.PI) * r * 0.8); for (let i = 0; i < k; i++) { F.m.quad(P(i, -0.1), P(i, y1), P(i + 1, y1), P(i + 1, -0.1), shade(T, 0.75)); F.m.quad(P(i + 1, -0.1), P(i + 1, y1), P(i, y1), P(i, -0.1), shade(T, 0.75)); F.m.quad(P(i, y1), F.p(s, y1, 0.02), F.p(s, y1, 0.02), P(i + 1, y1), { ...L.stone, f: FLAG.floor | FLAG.fine }); F.m.quad(P(i + 1, y1), F.p(s, y1, 0.02), F.p(s, y1, 0.02), P(i, y1), { ...L.stone, f: FLAG.floor | FLAG.fine }); } }
  F.m.face = FACE.roof; F.m.eave = 99;
  for (const q of [-1, 1]) { const c = F.p(s + q * (w + 0.85), 0, 0.42); F.m.cyl(c[0], c[2], -0.1, H + 0.5, 0.17, 0.17, 4, L.high, { turn: Math.PI / 4, smooth: false, top: null }); pinnacle(F.m, c[0], c[2], H + 0.45, 0.17, 0.8, 1.2, L, near); }
}

/** Parede do térreo: base moldurada, janelas com gablete, arcadas cegas, contrafortes e balaustrada. */
export function cathedralWall(m: Mesher, h: House, L: Look, r: Run, near: boolean) {
  const F = new Side(m, r.x, r.z, ...ALONG[r.d], ...OUT[r.d]), s0 = r.a, s1 = r.len + r.b, H = r.y1, front = r.d === 0 && r.len > 12, soft = m.soft;
  m.soft = false;
  m.face = r.d; m.eave = H;
  const wins: { s: number; w: number }[] = [], gates: { s: number; w: number }[] = [];
  for (let i = 0; i < r.len; i++) {
    const c = r.cells[i].c, two = i + 1 < r.len && (c === 'j' ? r.cells[i + 1].c === 'j' : 'DO'.includes(r.cells[i + 1].c));
    if (c === 'j') { wins.push({ s: two ? i + 1 : i + 0.5, w: two ? 0.72 : 0.42 }); if (two) i++; }
    else if (c === 'D' || c === 'O') { gates.push({ s: two ? i + 1 : i + 0.5, w: two ? 0.9 : 0.42 }); if (two) i++; }
  }
  // na frente a janela fica no eixo da torre
  if (front) for (const w of wins) w.s = w.s < r.len / 2 ? TOWER / 2 : r.len - TOWER / 2;
  // a parede em panos, aberta só nas portas (as janelas são desenhadas por cima)
  let s = s0;
  for (const g of gates) { F.wall(s, -0.15, g.s - g.w, H, L.low); F.wall(g.s - g.w, 2.4, g.s + g.w, H, L.low); F.wall(g.s - g.w, 0, g.s + g.w, 2.4, DARKNESS, -0.3); s = g.s + g.w; }
  F.wall(s, -0.15, s1, H, L.low);
  s = s0 - 0.06;
  for (const g of [...gates, null]) { const e = g ? g.s - g.w - 0.6 : s1 + 0.06; if (e > s) { F.block(s, -0.15, e, 0.5, 0, 0.14, L.stone); F.block(s, 0.5, e, 0.62, 0, 0.09, L.trim); } if (g) s = g.s + g.w + 0.6; }
  for (const g of gates) portal(F, g.s, g.w, 2.4, L, near, g.w > 0.8);
  m.face = r.d; m.eave = H;
  // contrafortes no intervalo das janelas; o resto da parede leva arcada cega
  const piers: number[] = [], clear = (q: number, k: number) => wins.every((v) => Math.abs(v.s - q) > v.w + k) && gates.every((v) => Math.abs(v.s - q) > v.w + k + 0.75);
  for (let q = r.a > 0 ? s0 + 0.32 : 1; q <= s1 - 0.3; q += 0.25) if (clear(q, 0.36) && (!piers.length || q - piers[piers.length - 1] >= 2)) piers.push(q);
  if (r.b < 0 && clear(s1 - 0.32, 0.36)) { if (piers.length && s1 - 0.32 - piers[piers.length - 1] < 1.2) piers.pop(); piers.push(s1 - 0.32); }
  const aisle = (r.d === 1 || r.d === 3) && r.len > 5 && Math.abs((r.d === 3 ? r.x - h.x - NAVE : h.x + NAVE + WIDE - r.x) - 0.2) < 0.3;
  if (!front) for (const q of piers) pier(F, q, L, near, H, aisle ? IN - 0.2 : 0);
  wins.forEach((v, i) => {
    const n = r.d * 3 + i, top = lancet(F, v.s, v.w, 1.05, H - 0.75 - Math.sqrt(3) * v.w * 0.62, L, near, { c: n, sunny: v.w > 0.6 || n % 2 === 0 });
    m.face = FACE.roof; m.eave = 99; gablet(F, v.s, v.w + 0.24, top - v.w * 0.9, v.w * 2 + 0.85, L, near, 0.17, false); m.face = r.d; m.eave = H;
  });
  if (near) for (let q = s0 + 0.55; q < s1 - 0.4; q += 0.62) if (clear(q, 0.3) && piers.every((v) => Math.abs(v - q) > 0.58)) lancet(F, q, 0.2, 1.05, H - 1.35, L, false, { blind: true });
  m.face = FACE.roof; m.eave = 99;
  if (!front) parapet(F, s0, s1, H + 0.02, 0.1, L, near);
  m.soft = soft;
}

/** Torre da frente: três andares quadrados, um oitavado e a flecha vazada. */
function tower(m: Mesher, cx: number, cz: number, L: Look, near: boolean) {
  const R = TOWER / 2, T = L.trim, stages: [number, number, number][] = [[LOW, 10.6, 0], [10.6, 16.6, 0.22]];
  const side = (d: number, r: number) => { const [ux, uz] = ALONG[d], [ox, oz] = OUT[d]; return new Side(m, cx - ux * r + ox * r, cz - uz * r + oz * r, ux, uz, ox, oz); };
  m.face = FACE.roof; m.eave = 99;
  for (let d = 0; d < 4; d++) {
    // do chão até a nave só aparecem as quinas de fora: grossas, em degraus
    for (const [k, [y0, y1, inset]] of stages.entries()) {
      const r = R - inset, F = side(d, r), W = 2 * r;
      F.wall(0, y0, W, y1, L.high);
      F.block(0, y0 - 0.12, W, y0 + 0.14, 0, 0.2, T);
      for (const q of [-1, 1]) { const top = lancet(F, r + q * r * 0.4, r * 0.26, y0 + 0.7, y1 - 2.5, L, near, k ? { glass: DARKNESS } : { c: d + (q > 0 ? 1 : 0), sunny: d === 0 || q > 0 }); gablet(F, r + q * r * 0.4, r * 0.36, top - 0.65, 2.1, L, near, 0.17, false); }
      if (near) { for (const q of [0.14, 0.5, 0.86]) lancet(F, W * q, 0.13, y0 + 0.7, y1 - 1.3, L, false, { blind: true }); if (k) for (const q of [-1, 1]) for (let y = y0 + 1; y < y1 - 2.4; y += 0.34) F.bar(r + q * r * 0.4 - r * 0.24, y, r + q * r * 0.4 + r * 0.24, y, 0.1, 0.05, { t: TEX.planks, c: [0.42, 0.36, 0.32] }, 0.05); }
      parapet(F, 0.3, W - 0.3, y1, 0.06, L, near);
      // contrafortes das quinas, um em cada ponta da face
      for (const q of [0.24, W - 0.24]) { F.block(q - 0.3, k ? y0 : -0.15, q + 0.3, y1 - 1, 0, k ? 0.34 : 0.62, shade(L.low, 1.03)); const c = F.p(q, 0, k ? 0.1 : 0.32); pinnacle(m, c[0], c[2], y1 - 1.05, 0.26, 1.1, 1.9, L, near); if (near && !k) { F.block(q - 0.33, 4.9, q + 0.33, 5.1, 0, 0.68, T); gablet(F, q, 0.32, 5.1, 0.8, L, false, 0.68, false); lancet(F, q, 0.14, 1.2, 4, L, false, { blind: true, front: 0.64 }); lancet(F, q, 0.14, 6.4, 8.4, L, false, { blind: true, front: 0.64 }); } }
    }
  }
  // andar oitavado, com um cacho de pináculos nas quatro quinas
  const y0 = 16.6, y1 = 21.6, r8 = R * 0.8, tn = Math.PI / 8, at = (i: number, r: number): [number, number] => [cx + Math.sin(tn + i * Math.PI / 4) * r, cz + Math.cos(tn + i * Math.PI / 4) * r], rr = r8 / Math.cos(tn);
  for (let i = 0; i < 8; i++) {
    const [ax, az] = at(i - 1, rr), [bx, bz] = at(i, rr), l = Math.hypot(bx - ax, bz - az), n = i * Math.PI / 4, F = new Side(m, ax, az, (bx - ax) / l, (bz - az) / l, Math.sin(n), Math.cos(n));
    F.wall(0, y0, l, y1, L.high);
    const top = lancet(F, l / 2, l * 0.3, y0 + 0.5, y1 - 1.9, L, near, { glass: DARKNESS }); gablet(F, l / 2, l * 0.42, top - 0.35, 2, L, near, 0.14, false);
    m.bar([ax, y0, az], [ax, y1 + 0.2, az], 0.28, 0.28, T, false); F.block(0, y1 - 0.1, l, y1 + 0.12, 0, 0.14, T);
    pinnacle(m, ax, az, y1, 0.17, 0.6, 1.3, L, near, tn + i * Math.PI / 4);
  }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { pinnacle(m, cx + a * (R - 0.5), cz + b * (R - 0.5), y0, 0.34, 2.6, 2.9, L, near); pinnacle(m, cx + a * (R - 1.05), cz + b * (R - 0.42), y0, 0.19, 1.5, 1.6, L, near); pinnacle(m, cx + a * (R - 0.42), cz + b * (R - 1.05), y0, 0.19, 1.5, 1.6, L, near); }
  // flecha: miolo escuro, nervuras, anéis e rendado por cima
  const top = 34, sr = rr * 0.98, core = shade(L.high, 0.34);
  m.cyl(cx, cz, y1, top - 0.4, sr * 0.93, 0.03, 8, core, { turn: tn, smooth: false, top: null });
  for (let i = 0; i < 8; i++) {
    const [ax, az] = at(i, sr), [bx, bz] = at(i + 1, sr), P = (x: number, z: number, f: number): V3 => [x + (cx - x) * f, y1 + (top - y1) * f, z + (cz - z) * f];
    m.bar([ax, y1, az], [cx, top, cz], 0.17, 0.17, T, false);
    if (near) for (let k = 1; k < 16; k++) crocket(m, P(cx + (ax - cx) * 1.06, cz + (az - cz) * 1.06, k / 17), 0.12 - k * 0.003, T);
    const n = near ? 8 : 4;
    for (let k = 0; k < n; k++) { const f = 1 - Math.pow(1 - k / n, 1.15), g = 1 - Math.pow(1 - (k + 1) / n, 1.15); if (f > 0.93) continue; m.bar(P(ax, az, f), P(bx, bz, f), 0.12, 0.1, T, false); if (near && k < 6) { const mid = (f + g) / 2, c: V3 = P((ax + bx) / 2, (az + bz) / 2, mid); for (const q of [P(ax, az, f), P(bx, bz, f), P(ax, az, g), P(bx, bz, g)]) m.bar(q, c, 0.075, 0.07, T, false); } }
  }
  finial(m, [cx, top, cz], 0.42, T); m.bar([cx, top, cz], [cx, top + 1.7, cz], 0.09, 0.09, GOLD, false); m.bar([cx - 0.4, top + 1.2, cz], [cx + 0.4, top + 1.2, cz], 0.09, 0.09, GOLD, false);
}

/** Torre dos sinos sobre o coro: oitavada, com ogivas e gabletes em cada face e coruchéu estreito. */
function belfry(m: Mesher, h: House, L: Look, g: Wing, near: boolean) {
  const cx = h.x + g.x + g.w / 2, cz = h.y + g.y + g.h / 2, tn = Math.PI / 8, rr = (g.w / 2 - 0.2) / Math.cos(tn), T = L.trim, top = g.eave + g.rise, floors = [...h.levels.filter((l) => l.kind === 'torre').map((l) => l.elev), g.eave];
  const at = (i: number, r: number): [number, number] => [cx + Math.sin(tn + i * Math.PI / 4) * r, cz + Math.cos(tn + i * Math.PI / 4) * r];
  for (let i = 0; i < 8; i++) {
    const [ax, az] = at(i - 1, rr), [bx, bz] = at(i, rr), l = Math.hypot(bx - ax, bz - az), n = i * Math.PI / 4, F = new Side(m, ax, az, (bx - ax) / l, (bz - az) / l, Math.sin(n), Math.cos(n));
    for (let q = 0; q + 1 < floors.length; q++) {
      const y0 = floors[q], y1 = floors[q + 1], bell = q === floors.length - 2;
      // cada andar some junto com o piso dele
      m.face = Math.abs(Math.sin(n)) > Math.abs(Math.cos(n)) ? (Math.sin(n) > 0 ? 1 : 3) : (Math.cos(n) > 0 ? 0 : 2); m.eave = y1;
      F.wall(0, y0, l, y1, L.high); F.block(0, y0 - 0.1, l, y0 + 0.14, 0, 0.16, T);
      for (const e of [-1, 1]) { const s = l / 2 + e * l * 0.2, w = l * 0.13, t = lancet(F, s, w, y0 + 0.75, y1 - 2.1, L, near, bell ? { glass: DARKNESS } : { c: i + q, sunny: true }); gablet(F, s, w + 0.16, t - 0.35, 1.25, L, near, 0.17, false); if (bell && near) for (let y = y0 + 1; y < y1 - 2; y += 0.34) F.bar(s - w, y, s + w, y, 0.1, 0.05, { t: TEX.planks, c: [0.42, 0.36, 0.32] }, 0.05); }
      if (near) for (const e of [0.12, 0.5, 0.88]) lancet(F, l * e, 0.12, y0 + 0.75, y1 - 1.1, L, false, { blind: true });
    }
    m.face = FACE.roof; m.eave = 99;
    parapet(F, 0.1, l - 0.1, g.eave, 0.06, L, near);
    m.cyl(ax, az, floors[0], g.eave + 0.4, 0.4, 0.36, 4, shade(L.high, 1.05), { turn: tn + (i - 1) * Math.PI / 4 + Math.PI / 4, smooth: false });
    pinnacle(m, ax, az, g.eave + 0.3, 0.27, 1.5, 2.3, L, near, tn + (i - 1) * Math.PI / 4);
    // gablete na base de cada água
    const G = new Side(m, ...at(i - 1, rr * 0.8), (bx - ax) / l, (bz - az) / l, Math.sin(n), Math.cos(n)), k = l * 0.8; G.wall(0, g.eave - 0.1, k, g.eave + 0.7, L.high); gablet(G, k / 2, k * 0.44, g.eave + 0.7, 2.1, L, near, 0.1);
  }
  m.cyl(cx, cz, g.eave - 0.02, g.eave, rr, rr, 8, shade(T, 0.7), { turn: tn, smooth: false });
  m.cyl(cx, cz, g.eave + 0.5, top, rr * 0.8, 0.05, 8, L.roof, { turn: tn, smooth: false, top: null });
  for (let i = 0; i < 8; i++) { const [x, z] = at(i, rr * 0.8); m.bar([x, g.eave + 0.5, z], [cx, top, cz], 0.14, 0.14, T, false); if (near) for (let k = 1; k < 15; k++) { const f = k / 16; crocket(m, [x + (cx - x) * f, g.eave + 0.55 + (top - g.eave - 0.5) * f, z + (cz - z) * f], 0.13, T); } }
  finial(m, [cx, top, cz], 0.34, T); m.bar([cx, top, cz], [cx, top + 1.5, cz], 0.09, 0.09, GOLD, false); m.bar([cx - 0.36, top + 1.05, cz], [cx + 0.36, top + 1.05, cz], 0.09, 0.09, GOLD, false);
}

/** Fachada no alto de um oitão: rosácea com o sol, lancetas, rampas com folhas e florão. */
function crown(F: Side, W: number, y0: number, rise: number, L: Look, near: boolean, rose: number, c: number) {
  const T = L.trim, mid = W / 2, n = near ? 16 : 8, y = y0 + rise * 0.3;
  if (rose) {
    const at = (a: number, r: number): [number, number] => [mid + Math.sin(a) * r, y + Math.cos(a) * r];
    for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; F.m.rnd = i * 13 % 200; F.tri([mid, y], at(b, rose), at(a, rose), pane(PANES[(i + c) % 4]), 0.05); if (near) F.bar(...at(a, rose * 0.72), ...at(a, rose), 0.05, 0.06, T, 0.08); }
    sun(F, mid, y, rose * 0.72, 0.07, near ? 2 : 1); ring(F, mid, y, rose, 0.18, T, 0.09, n); if (near) ring(F, mid, y, rose + 0.16, 0.1, L.high, 0.05, n);
  }
  for (const q of [-1, 1]) {
    F.bar(mid + q * (mid + 0.1), y0 - 0.06, mid, y0 + rise + 0.16, 0.22, 0.34, T, 0.02);
    if (near) for (let i = 1, k = Math.round(rise / 0.5); i < k; i++) crocket(F.m, F.p(mid + q * ((mid + 0.1) * (1 - i / k)) + q * 0.08, y0 + (rise + 0.16) * i / k + 0.12, 0.06), 0.12, T);
    if (near && rose) for (const e of [0.42, 0.62]) { const top = y0 + rise * (1 - e) - 0.75; if (mid * e > rose + 0.3 && top > y0 + 0.3) lancet(F, mid + q * mid * e, 0.17, y0 + 0.15, top, L, false, { blind: true }); }
  }
  finial(F.m, F.p(mid, y0 + rise + 0.35, 0.02), 0.3, T);
}

/** Tudo acima da parede do térreo. */
export function cathedralTop(m: Mesher, h: House, L: Look, near: boolean) {
  const x0 = h.x + NAVE, z0 = h.y, len = h.h - 1, w0 = x0 + 0.2, w1 = x0 + WIDE - 0.2, zN = z0 + 0.2, zS = z0 + len - 0.2, hi = 2 * (WIDE / 2 - IN), T = L.trim;
  const wing = (x: number, y: number, w: number, d: number, eave: number, rise: number, dir: number): Wing => ({ x, y, w, h: d, eave, rise, dir, form: 0 });
  const soft = m.soft; m.soft = false; m.face = FACE.roof; m.eave = 99;
  // telhados: nave alta, os dois braços
  const [west, east] = [h.wings![1], h.wings![2]], back = zS - TOWER;
  gable(m, h, L, wing(NAVE + IN, 0, hi, len, HIGH, RISE, 1), near, false);
  gable(m, h, L, wing(west.x, west.y, NAVE + IN - west.x + 0.4, west.h, LOW, west.rise, 0), near, false);
  gable(m, h, L, wing(NAVE + WIDE - IN - 0.4, east.y, east.x + east.w - NAVE - WIDE + IN + 0.4, east.h, LOW, east.rise, 0), near, false);
  m.face = FACE.roof; m.eave = 99;
  // naves laterais: meia-água até a parede da nave alta, com janelas, balaustrada e arcos
  for (const d of [1, 3]) {
    const s = d === 1 ? 1 : -1, xo = d === 1 ? w1 : w0, xi = xo - s * (IN - 0.2), a: V3 = [xo, LOW, zN], b: V3 = [xo, LOW, back], c: V3 = [xi, SILL, back], e: V3 = [xi, SILL, zN], l = back - zN;
    const uv = [0, 0, l, 0, l, 3.7, 0, 3.7] as const;
    if (s > 0) m.quad(b, a, e, c, L.roof, uv); else m.quad(a, b, c, e, L.roof, uv);
    const F = new Side(m, xi, s > 0 ? back : zN, ...ALONG[d], ...OUT[d]);
    F.wall(0, SILL - 1.8, l, HIGH, L.high); F.block(0, SILL - 0.02, l, SILL + 0.12, 0, 0.1, T);
    for (let q = 1.3, i = 0; q < l - 0.8; q += 2.06, i++) { const top = lancet(F, q, 0.56, SILL + 0.4, HIGH - 1.15, L, near, { c: i + d, sunny: i % 3 === 1 }); gablet(F, q, 0.76, top - 0.45, 1.75, L, near, 0.15, false); const p = F.p(q + 1.03, 0, 0.12); pinnacle(m, p[0], p[2], HIGH - 0.6, 0.15, 1, 1.1, L, near); }
    parapet(F, 0, l, HIGH + 0.04, 0.05, L, near);
  }
  // fundo: parede do coro com o vitral grande
  const N = new Side(m, w1, zN, ...ALONG[2], ...OUT[2]), W = w1 - w0;
  for (const [a, b, c] of [[0, IN - 0.2, IN - 0.2], [W, W - IN + 0.2, W - IN + 0.2]]) { const t: [number, number][] = [[Math.min(a, b), LOW], [Math.max(a, b), LOW], [c, SILL]]; N.tri(t[0], t[1], t[2], L.high); }
  const C = new Side(m, w1 - IN + 0.2, zN, ...ALONG[2], ...OUT[2]), cw = W - 2 * IN + 0.4;
  C.wall(0, LOW - 0.05, cw, HIGH, L.high);
  for (const [q, w] of [[0.2, 0.55], [0.5, 0.95], [0.8, 0.55]]) { const top = lancet(C, cw * q, w, LOW + 0.95, w > 0.8 ? HIGH - 1.2 : HIGH - 1.4, L, near, { c: w > 0.8 ? 0 : 1, sunny: true }); gablet(C, cw * q, w + 0.2, top - w * 0.8, w * 2 + 0.7, L, near, 0.16, false); }
  crown(C, cw, HIGH, RISE, L, near, 1.05, 2);
  for (const q of [0.05, cw - 0.05]) { const p = C.p(q, 0, 0.1); m.cyl(p[0], p[2], LOW, HIGH + 1, 0.42, 0.4, 8, L.high, { smooth: false }); pinnacle(m, p[0], p[2], HIGH + 0.9, 0.34, 1.6, 2.4, L, near); }
  // braços: rosácea no oitão e torreões nas quinas
  for (const [g, d] of [[west, 3], [east, 1]] as const) {
    const s = d === 1 ? 1 : -1, x = h.x + (s > 0 ? g.x + g.w - 0.2 : g.x + 0.2), za = h.y + g.y + 0.2, zb = h.y + g.y + g.h - 0.2, F = new Side(m, x, s > 0 ? zb : za, ...ALONG[d], ...OUT[d]);
    crown(F, zb - za, LOW, g.rise, L, near, Math.min(1.55, g.h * 0.16), d);
    for (const z of [za, zb]) { m.cyl(x + s * 0.1, z, -0.15, LOW + 1.4, 0.56, 0.5, 8, L.high, { smooth: false }); m.cyl(x + s * 0.1, z, LOW + 1.35, LOW + 1.55, 0.62, 0.62, 8, T, { smooth: false }); pinnacle(m, x + s * 0.1, z, LOW + 1.5, 0.36, 1.5, 2.7, L, near); }
  }
  // frente: pano central entre as torres, com o vitral maior, e as duas torres
  const S = new Side(m, w0, zS, ...ALONG[0], ...OUT[0]), a = TOWER - 0.2, b = W - TOWER + 0.2, mid = W / 2;
  S.wall(a, LOW, b, HIGH + 1.4, L.high); S.block(a, LOW - 0.02, b, LOW + 0.16, 0, 0.16, T);
  lancet(S, mid, 1, LOW + 1.4, HIGH - 1.1, L, near, { c: 0, sunny: true });
  S.tri([a, HIGH + 1.4], [b, HIGH + 1.4], [mid, HIGH + RISE + 0.6], L.high); gablet(S, mid, (b - a) / 2, HIGH + 1.4, RISE - 0.8, L, near, 0.12);
  for (const x of [w0 + TOWER / 2, w1 - TOWER / 2]) tower(m, x, zS - TOWER / 2, L, near);
  belfry(m, h, L, h.wings![3], near);
  m.soft = soft;
}
