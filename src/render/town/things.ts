import type { TownItem } from '../../rust/town';
import { GLASS, roll } from './facade';
import { barrel, CLOTHS, crate, OAK, plain, sack, standard, STRAW, SUN_GOLD, sunOn, wood } from './kit';
import { outdoor } from './outdoor';
import { FACE, FLAG, type Mesher, shade, type Skin, TEX, type V3 } from './mesh';

// Móveis e objetos da cidade. Cada um é montado de frente para +z, com o centro na origem;
// `W` é a largura (de lado a lado) e `D` a profundidade, em quadrados.

const DARK = wood(0.62), GREY = wood(1, [0.85, 0.82, 0.8]);
const IRON = plain(0.05, 0.05, 0.055), BRASS = plain(0.42, 0.28, 0.09), WAX = plain(0.75, 0.68, 0.5), FLAME = plain(1, 0.62, 0.2, 1), EMBER = plain(1, 0.28, 0.05, 0.9);
const LINEN = plain(0.36, 0.33, 0.27), ROCK: Skin = { t: TEX.stone, c: [0.8, 0.78, 0.76] }, ASHLAR: Skin = { t: TEX.ashlar, f: FLAG.fine, c: [0.95, 0.93, 0.92] }, MARBLE = plain(0.34, 0.33, 0.31), SOIL = plain(0.05, 0.035, 0.022);

/** O sol dos altares reluz de leve. */
const SUN_ALTAR = Object.fromEntries(Object.entries(SUN_GOLD).map(([k, s]) => [k, { ...s, e: k === 'line' ? 0 : 0.12 }])) as typeof SUN_GOLD;

const candle = (m: Mesher, x: number, y: number, z: number, h = 0.14) => { m.cyl(x, z, y, y + h, 0.028, 0.026, 6, WAX); if (!m.unlit) m.cyl(x, z, y + h, y + h + 0.075, 0.018, 0, 5, FLAME, { top: null }); };
const legs = (m: Mesher, x: number, z: number, h: number, s: Skin, w = 0.08) => { for (const a of [-x, x]) for (const b of [-z, z]) m.box(a - w / 2, 0, b - w / 2, a + w / 2, h, b + w / 2, s, 1, 'bt'); };
const chair = (m: Mesher, x: number, z: number, rot: number, s = OAK) => {
  const c = Math.cos(rot), n = Math.sin(rot), q = (a: number, b: number): [number, number] => [x + a * c + b * n, z - a * n + b * c];
  for (const [a, b, h] of [[-0.13, -0.13, 0.75], [0.13, -0.13, 0.75], [-0.13, 0.13, 0.32], [0.13, 0.13, 0.32]]) { const p = q(a, b); m.bar([p[0], 0, p[1]], [p[0], h, p[1]], 0.045, 0.045, s, false); }
  const a = q(-0.17, 0), b = q(0.17, 0); m.bar([a[0], 0.32, a[1]], [b[0], 0.32, b[1]], 0.34, 0.04, s);
  for (const y of [0.52, 0.68]) { const d = q(-0.15, -0.13), e = q(0.15, -0.13); m.bar([d[0], y, d[1]], [e[0], y, e[1]], 0.03, 0.09, s); }
};
const tableware = (m: Mesher, W: number, D: number, y: number, seed: number) => {
  for (let i = 0; i < W * 3; i++) {
    const x = (roll(seed, i) - 0.5) * (W - 0.4), z = (roll(seed, i + 30) - 0.5) * (D - 0.4), v = roll(seed, i + 60);
    if (v < 0.4) m.cyl(x, z, y, y + 0.11, 0.045, 0.05, 7, v < 0.2 ? BRASS : wood(1.3), { top: plain(0.05, 0.03, 0.02) });
    else if (v < 0.75) { m.cyl(x, z, y, y + 0.02, 0.06, 0.1, 9, plain(0.3, 0.26, 0.2)); m.blob(x, y + 0.04, z, 0.055, 0.035, 0.05, plain(0.28, 0.13, 0.05), 6, 3); }
    else candle(m, x, y, z, 0.1);
  }
};
const bed = (m: Mesher, W: number, D: number, seed: number) => {
  const c = CLOTHS[Math.floor(roll(seed, 2) * 5)], w = W / 2 - 0.1, d = D / 2 - 0.08;
  m.box(-w, 0.12, -d, w, 0.3, d, DARK, 2); m.box(-w, 0, -d - 0.05, w, 0.85, -d + 0.04, OAK, 1); m.box(-w, 0, d - 0.04, w, 0.5, d + 0.05, OAK, 1);
  m.box(-w + 0.05, 0.3, -d + 0.04, w - 0.05, 0.42, d - 0.04, LINEN, 2); m.box(-w + 0.02, 0.32, -d + 0.55, w - 0.02, 0.47, d - 0.02, plain(...c), 2);
  m.box(-w + 0.03, 0.36, -d + 0.5, w - 0.03, 0.49, -d + 0.68, shade(LINEN, 1.1), 0);
  for (let i = 0; i < W; i++) m.blob((i - (W - 1) / 2) * 0.85, 0.47, -d + 0.27, 0.3, 0.09, 0.16, shade(LINEN, 1.25), 8, 4);
};
const wheel = (m: Mesher, x: number, y: number, z: number, r: number, s: Skin) => {
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832, b = (i + 1) / 12 * 6.2832; m.bar([x, y + Math.sin(a) * r, z + Math.cos(a) * r], [x, y + Math.sin(b) * r, z + Math.cos(b) * r], 0.08, 0.07, s, false); if (i % 2 === 0) m.bar([x, y, z], [x, y + Math.sin(a) * r, z + Math.cos(a) * r], 0.045, 0.045, s, false); }
  m.bar([x - 0.08, y, z], [x + 0.08, y, z], 0.13, 0.13, shade(s, 0.7));
};
const column = (m: Mesher, x: number, z: number, h: number, r: number, s: Skin) => { m.face = FACE.inner; m.box(x - r * 1.5, 0, z - r * 1.5, x + r * 1.5, 0.22, z + r * 1.5, shade(s, 0.9)); m.cyl(x, z, 0.22, h, r, r, 10, s, { top: shade(s, 0.5) }); m.face = FACE.fixed; };
/** Pilar da nave: feixe de colunetas com capitel folhado e o estandarte virado para o corredor. */
function pillar(m: Mesher, gx: number, near: boolean) {
  const s = shade(ASHLAR, 1.1), T: Skin = { t: TEX.plain, c: [0.3, 0.285, 0.26] }, H = 2.75, n = near ? 8 : 4;
  m.cyl(0, 0, 0, 0.16, 0.46, 0.46, 8, shade(s, 0.85), { turn: Math.PI / 8, smooth: false }); m.cyl(0, 0, 0.16, 0.3, 0.41, 0.34, 8, T, { turn: Math.PI / 8, smooth: false });
  m.cyl(0, 0, 0.3, H, 0.24, 0.24, 8, s, { turn: Math.PI / 8, top: null });
  for (let i = 0; i < n; i++) { const a = i / n * 6.2832, x = Math.sin(a), z = Math.cos(a), r = i % 2 && near ? 0.05 : 0.075; m.cyl(x * 0.25, z * 0.25, 0.3, H, r, r, near ? 6 : 4, s, { top: null, smooth: true }); if (near) m.blob(x * 0.33, H + 0.08, z * 0.33, 0.085, 0.1, 0.085, T, 5, 3); }
  m.cyl(0, 0, 1.42, 1.5, 0.345, 0.345, near ? 12 : 8, T); m.cyl(0, 0, H - 0.06, H + 0.02, 0.35, 0.35, near ? 12 : 8, T); m.cyl(0, 0, H + 0.02, H + 0.2, 0.3, 0.44, 8, T, { turn: Math.PI / 8 }); m.cyl(0, 0, H + 0.2, H + 0.28, 0.48, 0.48, 8, shade(T, 1.15), { turn: Math.PI / 8, smooth: false });
  m.cyl(0, 0, H + 0.28, H + 0.44, 0.4, 0.3, 8, s, { turn: Math.PI / 8, smooth: false }); // assento da abóbada, que fica de fora do corte
  const e = gx % 2 ? 1 : -1, X = e * 0.37; // colunas a oeste do corredor (x ímpar no mundo) olham para leste
  m.bar([X, 2.5, -0.36], [X, 2.5, 0.36], 0.045, 0.045, BRASS, false);
  standard(m, (u, v, o) => [X + e * (0.02 + o), 2.5 + v, -u * e], 0.3, 1.2, near, 0.02);
}
const cross = (m: Mesher, x: number, z: number, y: number, h: number, s: Skin) => { m.box(x - 0.05, y, z - 0.04, x + 0.05, y + h, z + 0.04, s); m.box(x - h * 0.3, y + h * 0.58, z - 0.04, x + h * 0.3, y + h * 0.58 + 0.1, z + 0.04, s, 0, ''); };

/** Luz que o objeto dá: cor, altura e alcance em quadrados. */
export const LAMPS: Record<number, { y: number; color: string; power: number; range: number }> = {
  9: { y: 0.5, color: '#ff8a3a', power: 7, range: 9 }, 33: { y: 1.1, color: '#ffc070', power: 3, range: 6 }, 21: { y: 1.95, color: '#ffad55', power: 19, range: 14 },
  63: { y: 1.1, color: '#ff8b3d', power: 20, range: 14 },
};
/** Objetos que ficam em cima do piso, sem altura: não viram obstáculo nem têm frente. */
export const FLAT = new Set([14, 42, 52, 57, 59]);

/** Desenha um objeto. `back`: encostado numa parede atrás dele. `h`: altura do teto. */
export function thing(m: Mesher, it: TownItem, x: number, y: number, z: number, near: boolean, back = 0, h = 1.8) {
  const odd = it.rot % 2 === 1, W = odd ? it.h : it.w, D = odd ? it.w : it.h, seed = it.x * 13 + it.y * 7, r = (n: number) => roll(seed, n), ang = it.rot * Math.PI / 2;
  m.frame(x - Math.sin(ang) * back, y, z - Math.cos(ang) * back, ang);
  m.face = FACE.fixed; m.rnd = Math.floor(r(9) * 255);
  if (it.kind === 79) m.frame(x, y, z);
  if (it.kind === 22 || it.kind > 61 && it.kind !== 82) { outdoor(m, it.kind, W, D, seed, near, it); m.frame(); return; }
  switch (it.kind) {
    case 1: case 2: bed(m, W, D, seed); break;
    case 3: { // armário
      const w = W / 2 - 0.1; m.box(-w, 0.08, -0.3, w, 1.45, 0.16, OAK, 1); m.box(-w - 0.04, 1.45, -0.34, w + 0.04, 1.54, 0.21, DARK, 0, ''); m.box(-w - 0.03, 0, -0.32, w + 0.03, 0.1, 0.19, DARK, 0);
      for (const a of [-w + 0.05, 0.02]) { m.box(a, 0.18, 0.16, a + w - 0.07, 1.38, 0.19, shade(OAK, 0.82), 1); m.box(a + 0.07, 0.3, 0.19, a + w - 0.14, 0.72, 0.205, DARK, 1); m.box(a + 0.07, 0.84, 0.19, a + w - 0.14, 1.28, 0.205, DARK, 1); }
      m.blob(-0.05, 0.8, 0.2, 0.025, 0.025, 0.025, BRASS, 5, 3); m.blob(0.05, 0.8, 0.2, 0.025, 0.025, 0.025, BRASS, 5, 3); break;
    }
    case 4: { // estante com livros, potes e garrafas
      const w = W / 2 - 0.08; for (const a of [-w, w - 0.05]) m.box(a, 0, -0.3, a + 0.05, 1.5, 0.1, OAK, 1); m.box(-w, 0, -0.31, w, 1.5, -0.27, DARK, 1);
      for (let s = 0; s < 4; s++) {
        const yy = 0.1 + s * 0.38; m.box(-w, yy - 0.04, -0.3, w, yy, 0.1, OAK, 0);
        for (let a = -w + 0.08, i = 0; a < w - 0.1; i++) { const v = r(s * 20 + i), g = 0.04 + v * 0.05; if (v < 0.72) { const c = CLOTHS[Math.floor(r(s * 9 + i * 3) * 5)]; m.box(a, yy, -0.24, a + g, yy + 0.2 + v * 0.1, -0.02 + v * 0.06, plain(c[0] * 0.8, c[1] * 0.8, c[2] * 0.8)); a += g + 0.006; } else if (v < 0.88) { m.cyl(a + 0.06, -0.1, yy, yy + 0.16, 0.055, 0.04, 7, plain(0.25, 0.14, 0.08)); a += 0.15; } else a += 0.12; }
      }
      break;
    }
    case 5: case 61: { // mesa com bancos
      const w = W / 2 - 0.12, d = Math.min(0.42, D / 2 - 0.1) + (D > 1 ? (D - 1) / 2 : 0), rich = it.kind === 61;
      legs(m, w - 0.12, d - 0.1, 0.5, OAK, 0.1); m.box(-w, 0.5, -d, w, 0.57, d, OAK, 0, '');
      if (rich) { m.box(-w * 0.94, 0.572, -d * 0.5, w * 0.94, 0.58, d * 0.5, plain(0.17, 0.025, 0.025), 0); }
      tableware(m, W, D, 0.575, seed);
      if (rich) for (let i = 0; i < W; i++) { const a = (i - (W - 1) / 2) * 0.9; m.cyl(a, 0, 0.58, 0.6, 0.1, 0.17, 10, BRASS); m.blob(a, 0.66, 0, 0.12, 0.08, 0.09, plain(0.32, 0.15, 0.06), 7, 4); if (i % 2) { m.cyl(a + 0.3, 0, 0.58, 0.82, 0.03, 0.02, 6, BRASS); candle(m, a + 0.3, 0.82, 0); } }
      if (rich || W > 1) for (let i = 0; i < W; i++) for (const s of [-1, 1]) chair(m, (i - (W - 1) / 2) * 0.85, s * (d + 0.02), s > 0 ? Math.PI : 0, OAK);
      break;
    }
    case 6: m.cyl(0, 0, 0, 0.5, 0.09, 0.07, 7, DARK); m.cyl(0, 0, 0.5, 0.56, 0.34, 0.34, 12, OAK); m.cyl(0, 0, 0, 0.05, 0.22, 0.16, 8, DARK); tableware(m, 0.8, 0.8, 0.56, seed); chair(m, -0.36, 0.06, Math.PI / 2 + r(1) * 0.4); chair(m, 0.36, -0.04, -Math.PI / 2 + r(3) * 0.4); break;
    case 7: barrel(m, -0.02, 0, 0, 0.3, 0.78); if (r(1) < 0.5) { for (let i = 0; i < 7; i++) m.blob(Math.sin(i) * 0.12 * (i ? 1 : 0), 0.8 + (i ? 0 : 0.05), Math.cos(i) * 0.12 * (i ? 1 : 0), 0.065, 0.06, 0.065, plain(0.22, 0.035 + (i % 3) * 0.03, 0.025), 6, 4); } break;
    case 8: crate(m, -0.06, -0.06, 0, 0.3); if (r(1) < 0.55) crate(m, 0.04, -0.12, 0.62, 0.2, wood(1.1)); break;
    case 9: { // lareira: caixa de pedra, fogo e coifa
      const s = shade(ROCK, 0.95), w = 0.48; m.face = FACE.fixed;
      m.box(-w, 0, -0.45, w, 0.12, 0.42, s); for (const a of [-w, w - 0.17]) m.box(a, 0.12, -0.45, a + 0.17, 0.95, 0.24, s); m.box(-w + 0.1, 0.12, -0.45, w - 0.1, 0.95, -0.34, plain(0.03, 0.025, 0.02));
      m.box(-w - 0.06, 0.95, -0.46, w + 0.06, 1.07, 0.32, DARK, 0, ''); m.box(-w * 0.8, 1.07, -0.45, w * 0.8, Math.min(h, 1.75), 0.12, s);
      for (const a of [-0.14, 0, 0.13]) m.bar([a - 0.12, 0.17, -0.16], [a + 0.1, 0.2, 0.08], 0.09, 0.09, wood(0.35));
      m.blob(0, 0.17, -0.05, 0.2, 0.05, 0.14, EMBER, 8, 3); for (const [a, b, c] of [[-0.09, -0.06, 0.32], [0.07, -0.02, 0.4], [0, 0.03, 0.26]]) if (!m.unlit) m.cyl(a, b, 0.18, 0.18 + c, 0.08, 0, 6, FLAME, { top: null });
      m.cyl(-0.3, 0, 1.07, 1.24, 0.05, 0.035, 7, plain(0.2, 0.24, 0.3)); candle(m, 0.3, 1.07, 0.1); break;
    }
    case 10: { // balcão
      const w = W / 2 - 0.02; m.box(-w, 0, -0.2, w, 0.68, 0.24, wood(0.8), 1); m.box(-w - 0.05, 0.68, -0.28, w + 0.05, 0.75, 0.34, OAK, 0, '');
      for (let i = 0; i < W * 2; i++) { const a = -w + 0.25 + i * 0.5; m.box(a - 0.18, 0.1, 0.24, a + 0.18, 0.6, 0.26, shade(OAK, 0.8), 1); }
      tableware(m, W, 0.7, 0.75, seed); break;
    }
    case 11: { const w = W / 2 - 0.06; m.box(-w, 0.3, -0.16, w, 0.36, 0.14, OAK, 0, ''); m.box(-w, 0.36, -0.2, w, 0.78, -0.15, OAK, 0); for (const a of [-w, w - 0.07]) m.box(a, 0, -0.22, a + 0.07, 0.86, 0.17, DARK, 1); break; }
    case 12: { // altar
      const w = W / 2 - 0.05; m.box(-w, 0, -0.32, w, 0.62, 0.3, MARBLE); m.box(-w - 0.06, 0.62, -0.38, w + 0.06, 0.7, 0.36, shade(MARBLE, 1.2), 0, ''); m.box(-w * 0.45, 0.2, 0.3, w * 0.45, 0.705, 0.37, plain(0.2, 0.025, 0.025)); m.box(-w * 0.45, 0.7, -0.38, w * 0.45, 0.71, 0.37, plain(0.2, 0.025, 0.025));
      if (it.house === 1) { const R = W > 1 ? 0.5 : 0.3, cy = 0.86 + R; m.cyl(0, -0.2, 0.7, 0.76, 0.14, 0.1, 8, BRASS); m.cyl(0, -0.2, 0.76, cy - R * 0.4, 0.035, 0.03, 6, BRASS); for (const q of [1, -1]) sunOn(m, (u, v, o) => [u * q, cy + v, -0.2 + (0.015 + o) * q], R, near ? 2 : 1, SUN_ALTAR); } else cross(m, 0, -0.2, 0.7, 0.7, BRASS);
      for (const a of [-w + 0.12, -w * 0.45, w * 0.45, w - 0.12]) { m.cyl(a, -0.15, 0.7, 0.86, 0.035, 0.02, 6, BRASS); candle(m, a, 0.86, -0.15, 0.2); } break;
    }
    case 14: { // tapete
      const holy = it.house === 1, c = holy ? [0.125, 0.009, 0.012] : CLOTHS[Math.floor(r(1) * 5)], w = it.w / 2 - 0.12, d = it.h / 2 - 0.12, F = FLAG.floor; m.frame(x, y, z);
      const q = (a: number, b: number, yy: number, s: Skin) => m.quad([-a, yy, b], [a, yy, b], [a, yy, -b], [-a, yy, -b], { ...s, f: F });
      q(w, d, 0.012, plain(c[0], c[1], c[2])); q(w - 0.07, d - 0.07, 0.016, holy ? plain(0.42, 0.27, 0.07) : plain(0.2, 0.13, 0.055)); q(w - (holy ? 0.17 : 0.12), d - (holy ? 0.17 : 0.12), 0.02, plain(c[0] * 0.75, c[1] * 0.75, c[2] * 0.75));
      if (holy) { q(w - 0.24, d - 0.24, 0.022, plain(0.36, 0.23, 0.06)); q(w - 0.27, d - 0.27, 0.024, plain(c[0], c[1], c[2])); const L = Math.max(it.w, it.h), k = Math.max(1, Math.round(L / 3)); for (let i = 0; i < k; i++) { const a = (i + 0.5) / k * L - L / 2; sunOn(m, (u, v, o) => [(it.w > it.h ? a : 0) + u, 0.027 + o, (it.w > it.h ? 0 : a) - v], 0.5, near ? 2 : 0, SUN_GOLD, F); } } else if (Math.min(it.w, it.h) > 1) for (let i = 0; i < Math.max(it.w, it.h) - 1; i++) { const a = (i - (Math.max(it.w, it.h) - 2) / 2) * 0.95, [cx, cz] = it.w > it.h ? [a, 0] : [0, a]; m.quad([cx - 0.3, 0.024, cz], [cx, 0.024, cz + 0.3], [cx + 0.3, 0.024, cz], [cx, 0.024, cz - 0.3], { ...plain(0.19, 0.125, 0.05), f: F }); }
      break;
    }
    case 16: { const w = W / 2 - 0.08; m.box(-w, 0, -0.26, -w + 0.3, 0.52, 0.14, OAK, 1); m.box(w - 0.06, 0, -0.26, w, 0.52, 0.14, OAK, 1); m.box(-w - 0.02, 0.52, -0.3, w + 0.02, 0.58, 0.2, OAK, 0, ''); m.box(-0.12, 0.58, -0.12, 0.14, 0.59, 0.08, plain(0.62, 0.55, 0.4)); m.box(w - 0.28, 0.58, -0.2, w - 0.08, 0.68, -0.06, plain(0.25, 0.06, 0.05)); candle(m, -w + 0.14, 0.58, -0.12); chair(m, 0.05, 0.34, Math.PI); break; }
    case 17: m.blob(0, 0.25, 0, 0.46, 0.36, 0.42, STRAW, 9, 5, 0.06); m.blob(0.12, 0.5, -0.12, 0.3, 0.26, 0.28, STRAW, 8, 4, 0.08); break;
    case 18: { // carroça
      const s = GREY; m.box(-0.85, 0.52, -0.38, 0.75, 0.6, 0.38, s, 0, ''); for (const b of [-0.38, 0.33]) m.box(-0.85, 0.6, b, 0.75, 0.88, b + 0.05, s, 0); m.box(-0.85, 0.6, -0.38, -0.8, 0.88, 0.38, s, 2);
      for (const b of [-0.44, 0.44]) { m.frame(x, y, z, ang + Math.PI / 2); wheel(m, b, 0.42, -0.15, 0.42, wood(0.8)); m.frame(x, y, z, ang); } for (const b of [-0.28, 0.28]) m.bar([0.7, 0.55, b], [1.6, 0.35, b * 0.8], 0.07, 0.07, s);
      if (r(3) < 0.6) { m.blob(-0.1, 0.72, 0, 0.62, 0.3, 0.3, STRAW, 9, 4, 0.07); } else { barrel(m, -0.45, 0, 0.6, 0.24, 0.6); crate(m, 0.2, 0.05, 0.6, 0.22); } break;
    }
    case 19: { const s = wood(0.95, [0.95, 0.75, 0.58]); for (let j = 0; j < 4; j++) for (let i = 0; i < 5 - (j % 2); i++) { const a = -0.36 + i * 0.18 + (j % 2) * 0.09, q = 0.08 + r(i + j * 5) * 0.015; m.bar([a, 0.09 + j * 0.155, -0.3 - r(i * j) * 0.05], [a, 0.09 + j * 0.155, 0.28 + r(i + j) * 0.07], q * 2, q * 2, i % 2 ? s : shade(s, 0.75)); } for (const a of [-0.47, 0.47]) m.box(a - 0.03, 0, -0.05, a + 0.03, 0.75, 0.01, DARK); break; }
    case 20: { // poço coberto
      m.cyl(0, 0, -0.1, 0.55, 0.72, 0.7, 14, ROCK, { top: null }); m.cyl(0, 0, 0.55, 0.64, 0.78, 0.78, 14, shade(ROCK, 1.15), { top: shade(ROCK, 0.9) }); m.cyl(0, 0, 0.6, 0.645, 0.52, 0.52, 14, { ...plain(0.02, 0.035, 0.04), f: FLAG.water });
      for (const a of [-0.66, 0.66]) m.box(a - 0.07, 0.6, -0.07, a + 0.07, 2.05, 0.07, OAK); m.bar([-0.75, 1.45, 0], [0.75, 1.45, 0], 0.13, 0.13, DARK); m.bar([0, 1.4, 0], [0, 0.95, 0], 0.025, 0.025, plain(0.3, 0.24, 0.14)); m.cyl(0, 0, 0.75, 0.97, 0.1, 0.13, 8, OAK);
      const R: Skin = { t: TEX.shake, c: [0.72, 0.64, 0.58] }; for (const s of [1, -1]) { const a: V3 = [-1.02, 1.75, 0.8 * s], b: V3 = [1.02, 1.75, 0.8 * s], c: V3 = [1.02, 2.4, 0], d: V3 = [-1.02, 2.4, 0]; if (s > 0) { m.quad(a, b, c, d, R); m.quad(b, a, d, c, shade(DARK, 0.6)); } else { m.quad(b, a, d, c, R); m.quad(a, b, c, d, shade(DARK, 0.6)); } }
      m.bar([-1.04, 2.41, 0], [1.04, 2.41, 0], 0.14, 0.1, DARK); break;
    }
    case 21: { // lampião
      m.cyl(0, 0, 0, 0.16, 0.17, 0.14, 8, ROCK); m.box(-0.06, 0.1, -0.06, 0.06, 2.2, 0.06, DARK); m.bar([0, 2.08, 0], [0.42, 2.08, 0], 0.07, 0.07, DARK); m.bar([0, 1.75, 0], [0.26, 2.06, 0], 0.05, 0.05, DARK); m.bar([0.36, 2.06, 0], [0.36, 1.96, 0], 0.02, 0.02, IRON);
      m.cyl(0.36, 0, 1.9, 2, 0.13, 0.03, 4, IRON, { smooth: false }); m.cyl(0.36, 0, 1.66, 1.9, 0.075, 0.095, 4, { ...plain(1, 0.62, 0.24), f: FLAG.solid, e: 0.55 }, { smooth: false }); m.cyl(0.36, 0, 1.62, 1.66, 0.1, 0.1, 4, IRON, { smooth: false }); break;
    }
    case 23: { // cerca da horta, com a entrada virada para a casa
      m.frame(x, y, z); const w = it.w / 2 - 0.5, d = it.h / 2 - 0.5, s = GREY, gap = Math.floor(it.w / 2) - it.w / 2 + 0.5, gz = Math.floor(it.h / 2) - it.h / 2 + 0.5;
      const line = (a: V3, b: V3, side: number) => { const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.round(L * (near ? 3 : 1)); for (let i = 0; i <= n; i++) { const t = i / n, px = a[0] + (b[0] - a[0]) * t, pz = a[2] + (b[2] - a[2]) * t; if (side === it.rot && Math.abs(side % 2 ? pz - gz : px - gap) < 0.46) continue; const hh = 0.62 + roll(i, seed + side) * 0.1; m.box(px - 0.05, 0, pz - 0.03, px + 0.05, hh, pz + 0.03, s); }
        for (const yy of [0.2, 0.46]) { const seg = side === it.rot ? [[a, side % 2 ? [a[0], 0, gz - 0.46] : [gap - 0.46, 0, a[2]]], [side % 2 ? [a[0], 0, gz + 0.46] : [gap + 0.46, 0, a[2]], b]] : [[a, b]]; for (const [p, q] of seg as V3[][]) m.bar([p[0], yy, p[2]], [q[0], yy, q[2]], 0.035, 0.07, shade(s, 0.8)); } };
      line([-w, 0, d], [w, 0, d], 0); line([w, 0, -d], [w, 0, d], 1); line([-w, 0, -d], [w, 0, -d], 2); line([-w, 0, -d], [-w, 0, d], 3); break;
    }
    case 24: { // túmulo: lápide em pé, em fileira, com o canteiro de terra batida
      const s: Skin = shade({ t: TEX.ashlar, c: [0.86, 0.88, 0.86], f: FLAG.fine }, 0.75 + r(4) * 0.45), v = r(1), hh = 0.62 + r(5) * 0.22, tilt = (r(2) - 0.5) * 0.09, w = 0.26; m.frame(x, y, z, ang + (r(3) - 0.5) * 0.07);
      m.box(-0.27, 0, -0.24, 0.27, 0.045, 0.45, shade(SOIL, 1.25)); m.box(-0.33, 0, -0.42, 0.33, 0.1, -0.2, shade(s, 0.85));
      if (v < 0.22) { m.bar([0, 0.08, -0.31], [tilt, 1.02, -0.31], 0.13, 0.1, s); m.bar([tilt * 0.7 - 0.27, 0.72, -0.31], [tilt * 0.7 + 0.27, 0.72, -0.31], 0.1, 0.12, s); break; }
      // topo em arco ou em ponta
      const pts: [number, number][] = v < 0.72 ? [0, 1, 2, 3, 4, 5, 6].map((i) => [-Math.cos(i / 6 * Math.PI) * w, hh + Math.sin(i / 6 * Math.PI) * 0.2]) : [[-w, hh], [0, hh + 0.24], [w, hh]], P = (q: [number, number], zz: number): V3 => [q[0] + tilt * q[1], q[1], zz], f = -0.26, k = -0.36;
      const l: [number, number] = [-w, 0.08], t: [number, number] = [w, 0.08]; m.quad(P(l, f), P(t, f), P(pts[pts.length - 1], f), P(pts[0], f), s); m.quad(P(t, k), P(l, k), P(pts[0], k), P(pts[pts.length - 1], k), s); m.quad(P(t, f), P(t, k), P(pts[pts.length - 1], k), P(pts[pts.length - 1], f), s); m.quad(P(l, k), P(l, f), P(pts[0], f), P(pts[0], k), s);
      for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], c: [number, number] = [0, hh]; m.quad(P(c, f), P(b, f), P(a, f), P(a, f), s); m.quad(P(c, k), P(a, k), P(b, k), P(b, k), s); m.quad(P(a, f), P(b, f), P(b, k), P(a, k), s); }
      if (near) { const e = shade(s, 0.45); m.box(-0.02, hh * 0.62, f, 0.02, hh + 0.08, f + 0.012, e, 0); m.box(-0.08, hh * 0.86, f, 0.08, hh * 0.92, f + 0.012, e, 0); for (const y1 of [0.3, 0.38]) m.box(-0.14, hh * y1, f, 0.14, hh * y1 + 0.02, f + 0.01, e, 0); } break;
    }
    case 82: { // caminho calçado do cemitério, com guia dos dois lados
      m.frame(x, y, z); const w = it.w / 2 - 0.06, d = it.h / 2 - 0.06, c: Skin = { t: TEX.ashlar, c: [0.62, 0.61, 0.58], f: FLAG.fine }; m.quad([-w, 0.035, d], [w, 0.035, d], [w, 0.035, -d], [-w, 0.035, -d], { t: TEX.flags, c: [0.95, 0.95, 0.93], f: FLAG.floor });
      if (it.w > it.h) for (const e of [-d, d]) m.box(-it.w / 2, -0.02, e - 0.06, it.w / 2, 0.07, e + 0.06, c, 0); else if (it.h > it.w) for (const e of [-w, w]) m.box(e - 0.06, -0.02, -it.h / 2, e + 0.06, 0.07, it.h / 2, c); break;
    }
    case 26: m.frame(x - Math.sin(ang) * back, y, z - Math.cos(ang) * back, ang); for (const a of [-0.24, 0.24]) m.box(-0.34, 0, a - 0.05, 0.34, 0.16, a + 0.05, DARK, 0); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832, b = (i + 1) / 12 * 6.2832, R = 0.36, q = (t: number, rr: number, zz: number): V3 => [Math.sin(t) * rr, 0.48 + Math.cos(t) * rr, zz]; for (const [z0, z1, r0, r1] of [[-0.42, 0, R * 0.85, R], [0, 0.42, R, R * 0.85]]) m.quad(q(a, r0, z0), q(a, r1, z1), q(b, r1, z1), q(b, r0, z0), OAK); m.quad(q(b, R * 0.84, 0.4), q(a, R * 0.84, 0.4), [0, 0.48, 0.4], [0, 0.48, 0.4], shade(OAK, 0.75)); } m.cyl(0, 0.44, 0.24, 0.32, 0.03, 0.03, 5, BRASS); break;
    case 27: sack(m, -0.14, 0, 0.26); sack(m, 0.18, 0.12, 0.22); if (r(1) < 0.5) sack(m, 0.12, -0.2, 0.24); break;
    case 29: { // sino
      const s = plain(0.3, 0.2, 0.08), k = Math.max(W, D) / 2 * 0.9; for (const a of [-k, k]) { m.bar([a, 0, -k * 0.6], [a, 1.9, 0], 0.14, 0.14, OAK); m.bar([a, 0, k * 0.6], [a, 1.9, 0], 0.14, 0.14, OAK); } m.bar([-k - 0.1, 1.9, 0], [k + 0.1, 1.9, 0], 0.2, 0.2, DARK);
      const R = k * 0.75, pr: [number, number][] = [[1.75, 0.18], [1.62, 0.42], [1.3, 0.52], [1, 0.62], [0.8, 0.82], [0.7, 0.95]]; for (let i = 0; i + 1 < pr.length; i++) m.cyl(0, 0, pr[i + 1][0], pr[i][0], pr[i + 1][1] * R, pr[i][1] * R, 14, s, { top: i ? null : s }); m.bar([0, 1.4, 0], [0, 0.62, 0], 0.06, 0.06, IRON); m.blob(0, 0.6, 0, 0.1, 0.1, 0.1, IRON, 7, 4); break;
    }
    case 30: { const w = W / 2 - 0.14, d = D / 2 - 0.12; m.box(-w - 0.05, 0, -d - 0.05, w + 0.05, 0.12, d + 0.05, ASHLAR); m.box(-w, 0.12, -d, w, 0.55, d, shade(ASHLAR, 0.85)); m.box(-w - 0.06, 0.55, -d - 0.06, w + 0.06, 0.68, d + 0.06, ASHLAR, 0, ''); const s = shade(ASHLAR, 1.1); m.blob(0, 0.72, 0.1, 0.17, 0.12, d * 0.62, s, 8, 5); m.blob(0, 0.78, -d * 0.66, 0.11, 0.1, 0.12, s, 8, 5); m.box(-0.03, 0.8, -0.2, 0.03, 0.85, d * 0.5, shade(s, 0.8)); break; }
    case 31: { const w = W / 2 - 0.08; legs(m, w - 0.06, 0.2, 0.56, OAK, 0.1); m.box(-w, 0.56, -0.3, w, 0.65, 0.28, OAK, 0, ''); m.box(-w, 0.15, -0.26, w, 0.19, 0.24, DARK, 0); m.bar([-0.2, 0.68, 0.05], [0.12, 0.68, -0.05], 0.05, 0.05, OAK); m.box(0.1, 0.65, -0.12, 0.22, 0.72, 0, IRON); m.box(-w + 0.08, 0.65, -0.2, -w + 0.3, 0.74, 0.1, wood(1.2), 2); m.box(w - 0.18, 0.65, 0.1, w - 0.02, 0.78, 0.26, IRON); break; }
    case 33: { m.cyl(0, 0, 0, 0.05, 0.2, 0.16, 8, IRON); m.cyl(0, 0, 0.05, 0.95, 0.03, 0.025, 6, IRON); m.bar([-0.22, 0.86, 0], [0.22, 0.86, 0], 0.035, 0.035, IRON); for (const [a, b] of [[-0.22, 0.88], [0, 0.96], [0.22, 0.88]]) { m.cyl(a, 0, b, b + 0.03, 0.05, 0.05, 6, IRON); candle(m, a, b + 0.03, 0, 0.16); } break; }
    case 36: { // canteiros
      m.frame(x, y, z); const along = it.w >= it.h, L = (along ? it.w : it.h) - 0.2, n = Math.max(1, Math.round((along ? it.h : it.w) * 1.3));
      for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * ((along ? it.h : it.w) - 0.3) / n; const q = (a: number): [number, number] => along ? [a, o] : [o, a]; const [ax, az] = q(-L / 2), [bx, bz] = q(L / 2); m.bar([ax, 0.02, az], [bx, 0.02, bz], 0.34, 0.14, SOIL);
        if (near) for (let a = -L / 2 + 0.12; a < L / 2; a += 0.27) { const [px, pz] = q(a), v = roll(seed + i, a * 9); const kind = roll(seed, i + 5); if (kind < 0.4) { m.blob(px, 0.14, pz, 0.1, 0.09, 0.1, plain(0.09 + v * 0.05, 0.2, 0.06), 6, 3, 0.15); } else if (kind < 0.7) { m.cyl(px, pz, 0.05, 0.3 + v * 0.16, 0.09, 0, 5, plain(0.07, 0.15, 0.04), { top: null }); } else { m.blob(px, 0.13, pz, 0.08, 0.075, 0.08, plain(0.5, 0.2, 0.04), 6, 3); } } }
      break;
    }
    case 38: { m.box(-0.75, 0, -0.35, 0.75, 0.18, 0.35, GREY, 0); for (const a of [-0.5, 0.5]) m.box(a - 0.07, 0.18, -0.08, a + 0.07, 1.25, 0.08, OAK); m.box(-0.5, 0.82, -0.05, 0.5, 1, 0.05, DARK, 0, ''); m.box(-0.5, 1.02, -0.05, 0.5, 1.2, 0.05, DARK, 0, ''); for (const [a, q] of [[0, 0.11], [-0.28, 0.06], [0.28, 0.06]]) for (const b of [0.052, -0.052]) m.blob(a, 1.01, b, q, q, 0.008, plain(0.012, 0.01, 0.01), 9, 4); break; }
    case 39: { const hh = 1.2 + r(1) * 0.9, s = shade({ t: TEX.stone, c: [0.62, 0.66, 0.64] }, 0.8 + r(2) * 0.3); m.frame(x, y, z, r(3) * 3); m.cyl(0, 0, -0.1, hh * 0.6, 0.4, 0.34, 6, s, { smooth: false, top: null }); m.cyl(0.03, 0, hh * 0.6, hh, 0.34, 0.17, 6, s, { smooth: false }); break; }
    case 40: { m.box(-0.34, 0, -0.24, 0.34, 0.3, 0.2, OAK, 0); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI, b = (i + 1) / 5 * Math.PI, q = (t: number, xx: number): V3 => [xx, 0.3 + Math.sin(t) * 0.17, -0.02 + Math.cos(t) * 0.22]; m.quad(q(a, -0.34), q(a, 0.34), q(b, 0.34), q(b, -0.34), OAK); for (const e of [-0.35, 0.35]) { const c: V3 = [e, 0.3, -0.02]; if (e > 0) m.quad(c, q(a, e), q(b, e), q(b, e), DARK); else m.quad(c, q(b, e), q(a, e), q(a, e), DARK); } } for (const a of [-0.24, 0.24]) m.box(a - 0.03, 0, -0.25, a + 0.03, 0.31, 0.215, IRON); m.box(-0.05, 0.22, 0.2, 0.05, 0.34, 0.23, BRASS); break; }
    case 41: if (it.house === 1 && h > 3) pillar(m, it.x, near); else column(m, 0, 0, Math.max(1.8, h), 0.3, ASHLAR); break;
    case 42: { // mosaico do piso
      m.frame(x, y, z); const R = Math.min(it.w, it.h) / 2 - 0.08, black = plain(0.018, 0.018, 0.022), white = plain(0.36, 0.34, 0.31), gold = plain(0.46, 0.3, 0.075), p = (t: number, q: number, yy: number): V3 => [Math.sin(t) * q, yy, Math.cos(t) * q];
      const disc = (r0: number, r1: number, yy: number, s: Skin) => { for (let i = 0; i < 40; i++) { const a = i / 40 * 6.2832, b = (i + 1) / 40 * 6.2832; m.quad(p(a, r1, yy), p(b, r1, yy), p(b, r0, yy), p(a, r0, yy), { ...s, f: FLAG.floor }); } };
      disc(R * 0.97, R, 0.012, gold); disc(R * 0.72, R * 0.97, 0.012, black); disc(R * 0.69, R * 0.72, 0.012, gold); disc(0, R * 0.69, 0.012, white);
      // sóis e luas no anel, o sol templário no meio
      for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832, q = R * 0.845, [cx, , cz] = p(a, q, 0), rr = R * 0.07; if (i % 2) sunOn(m, (u, v, o) => [cx + u, 0.017 + o, cz - v], rr * 1.5, near ? 1 : 0, SUN_GOLD, FLAG.floor); else for (let k = 0; k < 7; k++) { const u = (v: number, d: number): V3 => { const t = a + 0.5 + v / 7 * Math.PI * 1.35, o = d ? rr * 0.32 * Math.sin(v / 7 * Math.PI) : 0; return [cx + Math.sin(t) * (rr - o), 0.017, cz + Math.cos(t) * (rr - o)]; }; m.quad(u(k, 0), u(k + 1, 0), u(k + 1, 1), u(k, 1), { ...gold, f: FLAG.floor }); } }
      sunOn(m, (u, v, o) => [u, 0.018 + o, -v], R * 0.67, near ? 2 : 1, SUN_GOLD, FLAG.floor); break;
    }
    case 43: { const w = W / 2 - 0.05; m.box(-w, 0, -0.42, w, 0.9, 0.05, OAK, 1); m.box(-w * 0.6, 0.55, 0.05, w * 0.6, 0.62, 0.32, DARK, 0, ''); m.box(-w * 0.55, 0.62, 0.1, w * 0.55, 0.64, 0.28, plain(0.6, 0.56, 0.46), 0); const n = Math.round(W * 6); for (let i = 0; i < n; i++) { const a = -w + 0.08 + (2 * w - 0.16) * i / (n - 1), t = 1.2 + 0.9 * Math.abs(i / (n - 1) - 0.5) * 2 + (i % 2) * 0.1; m.cyl(a, -0.18, 0.9, 0.9 + t, 0.05, 0.05, 6, plain(0.36, 0.33, 0.28)); m.cyl(a, -0.18, 0.84, 0.94, 0.03, 0.055, 6, plain(0.2, 0.18, 0.15)); } m.box(-0.4, 0.3, 0.5, 0.4, 0.36, 0.72, OAK, 0, ''); break; }
    case 44: { // grade de ferro do cemitério (aberta onde o caminho calçado passa)
      m.frame(x, y, z); const w = it.w / 2 - 0.5, d = it.h / 2 - 0.5; const gate = (side: number, a: number) => side === 1 ? Math.abs(a - (18 - it.h / 2)) < 1.05 : side === 0 ? Math.abs(a - (11.5 - it.w / 2)) < 0.55 : false;
      const line = (ax: number, az: number, bx: number, bz: number, side: number) => { const L = Math.hypot(bx - ax, bz - az), n = Math.round(L * (near ? 4 : 1.5)); let on = -1; for (let i = 0; i <= n; i++) { const t = i / n, px = ax + (bx - ax) * t, pz = az + (bz - az) * t, g = gate(side, side % 2 ? pz : px); if (!g) { if (i % (near ? 16 : 6) === 0) { m.box(px - 0.14, -0.05, pz - 0.14, px + 0.14, 1.05, pz + 0.14, ASHLAR); m.box(px - 0.18, 1.05, pz - 0.18, px + 0.18, 1.13, pz + 0.18, shade(ASHLAR, 1.1), 0, ''); } else m.bar([px, 0.1, pz], [px, 0.92, pz], 0.03, 0.03, IRON, false); if (on < 0) on = i; } if ((g || i === n) && on >= 0) { const e = (g ? i - 1 : i) / n, s = on / n; for (const yy of [0.18, 0.78]) m.bar([ax + (bx - ax) * s, yy, az + (bz - az) * s], [ax + (bx - ax) * e, yy, az + (bz - az) * e], 0.03, 0.05, IRON, false); on = -1; } } };
      line(-w, d, w, d, 0); line(w, -d, w, d, 1); line(-w, -d, w, -d, 2); line(-w, -d, -w, d, 3); break;
    }
    case 45: { // caixão
      const s = wood(0.9, [0.9, 0.7, 0.55]), k = Math.min(1, D / 2), P: [number, number][] = [[-0.2, -0.85], [0.2, -0.85], [0.32, -0.45], [0.2, 0.85], [-0.2, 0.85], [-0.32, -0.45]]; m.box(-0.25, 0, -0.6 * k, 0.25, 0.14, -0.5 * k, DARK, 0); m.box(-0.2, 0, 0.5 * k, 0.2, 0.14, 0.6 * k, DARK, 0);
      for (let i = 0; i < 6; i++) { const a = P[i], b = P[(i + 1) % 6]; m.quad([b[0], 0.14, b[1] * k], [a[0], 0.14, a[1] * k], [a[0], 0.46, a[1] * k], [b[0], 0.46, b[1] * k], s); } m.quad([P[4][0], 0.46, P[4][1] * k], [P[3][0], 0.46, P[3][1] * k], [P[2][0], 0.46, P[2][1] * k], [P[5][0], 0.46, P[5][1] * k], s); m.quad([P[5][0], 0.46, P[5][1] * k], [P[2][0], 0.46, P[2][1] * k], [P[1][0], 0.46, P[1][1] * k], [P[0][0], 0.46, P[0][1] * k], s); m.box(-0.025, 0.46, -0.6 * k, 0.025, 0.475, 0.1 * k, BRASS); m.box(-0.12, 0.46, -0.4 * k, 0.12, 0.475, -0.34 * k, BRASS); break;
    }
    case 46: case 47: { const w = W / 2 - 0.1, c = CLOTHS[Math.floor(r(1) * 2) ? 0 : 4], s = plain(c[0], c[1], c[2]); m.box(-w, 0.08, -0.32, w, 0.34, 0.28, s); m.box(-w, 0.34, -0.36, w, 0.82, -0.2, s); for (const a of [-w - 0.02, w - 0.1]) m.box(a, 0.08, -0.34, a + 0.12, 0.52, 0.28, shade(s, 0.8)); for (let i = 0; i < W; i++) m.blob((i - (W - 1) / 2) * 0.8, 0.37, 0.05, 0.32, 0.07, 0.24, shade(s, 1.25), 8, 4); m.box(-w, 0.8, -0.38, w, 0.86, -0.18, OAK, 0); legs(m, w - 0.05, 0.24, 0.1, OAK, 0.07); break; }
    case 48: { // palanque com escadinha e cobertura
      m.frame(x, y, z); const w = it.w / 2 - 0.05, d = it.h / 2 - 0.05; m.box(-w, 0, -d, w, 0.04, d, { ...GREY, f: FLAG.floor }, 0); for (const a of [-w + 0.1, w - 0.1]) { m.box(a - 0.07, 0, -d + 0.03, a + 0.07, 2.3, -d + 0.17, OAK); m.bar([a, 2.2, -d + 0.1], [a, 1.6, -d + 0.9], 0.08, 0.08, OAK); } m.bar([-w, 2.25, -d + 0.1], [w, 2.25, -d + 0.1], 0.12, 0.12, OAK);
      for (let i = 0; i < 3; i++) { const q = (2 * w - 0.4) / 3; for (const e of [1, -1]) standard(m, (u, v, o) => [-w + 0.2 + q * (i + 0.5) + u * e, 2.2 + v, -d + 0.1 + (0.004 + o) * e], q / 2 - 0.03, 1.15, near, 0); } break;
    }
    case 49: { // fonte
      m.cyl(0, 0, -0.05, 0.16, 1.48, 1.48, 8, ASHLAR, { turn: Math.PI / 8, smooth: false }); m.cyl(0, 0, 0.16, 0.6, 1.3, 1.34, 8, ASHLAR, { turn: Math.PI / 8, smooth: false, top: null }); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4, b = a + Math.PI / 4; m.bar([Math.sin(a) * 1.25, 0.62, Math.cos(a) * 1.25], [Math.sin(b) * 1.25, 0.62, Math.cos(b) * 1.25], 0.26, 0.12, shade(ASHLAR, 1.15)); }
      m.cyl(0, 0, 0.4, 0.5, 1.2, 1.2, 8, { ...plain(0.05, 0.12, 0.14), f: FLAG.water }, { turn: Math.PI / 8 }); m.cyl(0, 0, 0.3, 1.1, 0.24, 0.17, 8, ASHLAR); m.cyl(0, 0, 1.1, 1.3, 0.2, 0.62, 10, ASHLAR, { top: { ...plain(0.06, 0.14, 0.16), f: FLAG.water } }); m.cyl(0, 0, 1.3, 1.75, 0.12, 0.1, 8, ASHLAR); const s = shade(MARBLE, 0.9); m.cyl(0, 0, 1.75, 2.3, 0.17, 0.1, 8, s); m.blob(0, 2.42, 0, 0.1, 0.12, 0.1, s, 8, 5); m.bar([-0.05, 2.2, 0], [-0.3, 2.45, 0.05], 0.06, 0.06, s); m.bar([0.05, 2.2, 0], [0.24, 2, 0.12], 0.06, 0.06, s);
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; let p: V3 = [Math.sin(a) * 0.6, 1.26, Math.cos(a) * 0.6]; for (let k = 1; k < 5; k++) { const t = k / 4, q: V3 = [Math.sin(a) * (0.6 + 0.28 * t), 1.26 - 0.78 * t * t, Math.cos(a) * (0.6 + 0.28 * t)]; m.bar(p, q, 0.05, 0.03, { ...plain(0.4, 0.5, 0.52), f: FLAG.water }, false); p = q; } } break;
    }
    case 50: { m.box(-0.45, 0.3, -0.18, 0.45, 0.4, 0.18, ASHLAR, 0, ''); for (const a of [-0.32, 0.32]) m.box(a - 0.07, 0, -0.14, a + 0.07, 0.3, 0.14, shade(ASHLAR, 0.85)); break; }
    case 51: { // mausoléu
      const w = W / 2 - 0.1, d = D / 2 - 0.1, s = shade(ASHLAR, 0.85); m.box(-w - 0.06, -0.05, -d - 0.06, w + 0.06, 0.18, d + 0.06, s); m.box(-w, 0.18, -d, w, 1.7, d - 0.3, s); for (const a of [-w + 0.12, w - 0.12]) m.cyl(a, d - 0.12, 0.18, 1.6, 0.11, 0.1, 8, ASHLAR); m.box(-0.28, 0.18, d - 0.31, 0.28, 1.25, d - 0.28, plain(0.05, 0.07, 0.065)); m.box(-w - 0.08, 1.6, -d - 0.08, w + 0.08, 1.78, d + 0.08, ASHLAR, 0, '');
      const R: Skin = { t: TEX.slate, c: [0.7, 0.76, 0.8] }; m.quad([w + 0.1, 1.78, d + 0.08], [w + 0.1, 1.78, -d - 0.08], [0, 2.45, -d - 0.08], [0, 2.45, d + 0.08], R); m.quad([-w - 0.1, 1.78, -d - 0.08], [-w - 0.1, 1.78, d + 0.08], [0, 2.45, d + 0.08], [0, 2.45, -d - 0.08], R); m.quad([-w - 0.1, 1.78, d + 0.06], [w + 0.1, 1.78, d + 0.06], [0, 2.45, d + 0.06], [0, 2.45, d + 0.06], s); m.quad([w + 0.1, 1.78, -d - 0.06], [-w - 0.1, 1.78, -d - 0.06], [0, 2.45, -d - 0.06], [0, 2.45, -d - 0.06], s); cross(m, 0, d, 2.42, 0.6, ASHLAR); break;
    }
    case 52: { m.frame(x, y, z); const R = Math.min(it.w, it.h) / 2 - 0.15, s = { ...plain(0.55, 0.06, 0.05, 0.12), f: FLAG.floor }, p = (t: number, q: number): V3 => [Math.sin(t) * q, 0.014, Math.cos(t) * q]; for (const q of [R, R * 0.8]) for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, b = (i + 1) / 24 * 6.2832; m.quad(p(a, q), p(b, q), p(b, q - 0.05), p(a, q - 0.05), s); } for (let i = 0; i < 5; i++) { const a = p(i * 2.5133, R * 0.79), b = p((i + 1) * 2.5133, R * 0.79); m.bar([a[0], 0.012, a[2]], [b[0], 0.012, b[2]], 0.05, 0.01, s, false); candle(m, a[0] * 1.13, 0, a[2] * 1.13, 0.1); } break; }
    case 53: { const w = W / 2 - 0.15, d = D / 2 - 0.12; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832, b = (i + 1) / 14 * 6.2832, p = (t: number, k: number, yy: number): V3 => [Math.sin(t) * w * k, yy, Math.cos(t) * d * k]; m.quad(p(a, 0.88, 0), p(b, 0.88, 0), p(b, 1, 0.52), p(a, 1, 0.52), OAK); m.quad(p(b, 0.88, 0.3), p(a, 0.88, 0.3), p(a, 0.9, 0.52), p(b, 0.9, 0.52), DARK); m.quad(p(a, 1, 0.52), p(b, 1, 0.52), p(b, 0.9, 0.52), p(a, 0.9, 0.52), shade(OAK, 1.1)); m.quad(p(a, 0.9, 0.42), p(b, 0.9, 0.42), [0, 0.42, 0], [0, 0.42, 0], { ...plain(0.2, 0.26, 0.26), f: FLAG.water }); m.quad(p(a, 0.985, 0.32), p(b, 0.985, 0.32), p(b, 1, 0.38), p(a, 1, 0.38), IRON); } break; }
    case 54: for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) m.box(-W / 2 + 0.1 + r(i + j * 3) * 0.1, j * 0.09, -0.36 + i * 0.23, W / 2 - 0.1 - r(i * 7 + j) * 0.1, j * 0.09 + 0.07, -0.16 + i * 0.23, wood(1.05 + r(i + j) * 0.3), 0, ''); break;
    case 56: { // varal de bandeirinhas
      m.frame(x, y, z); const w = it.w / 2 - 0.3, d = it.h / 2 - 0.3, posts: V3[] = [[-w, 2.5, -d], [w, 2.5, -d], [w, 2.5, d], [-w, 2.5, d]]; for (const p of posts) { m.box(p[0] - 0.06, 0, p[2] - 0.06, p[0] + 0.06, 2.65, p[2] + 0.06, OAK); m.blob(p[0], 2.7, p[2], 0.09, 0.09, 0.09, BRASS, 6, 4); }
      const rope = (a: V3, b: V3, sag: number) => { const n = near ? 14 : 7; let p = a; for (let i = 1; i <= n; i++) { const t = i / n, q: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t]; m.bar(p, q, 0.02, 0.02, plain(0.2, 0.16, 0.1), false); const s = i % 2 ? plain(0.6, 0.36, 0.035) : plain(0.66, 0.47, 0.11), h1: V3 = [p[0] + (q[0] - p[0]) * 0.8, p[1], p[2] + (q[2] - p[2]) * 0.8], tip: V3 = [(p[0] + h1[0]) / 2, p[1] - 0.26, (p[2] + h1[2]) / 2]; m.quad(tip, h1, p, p, s); m.quad(tip, p, h1, h1, s); if (near) { const l = Math.hypot(h1[0] - p[0], h1[2] - p[2]) || 1, ux = (h1[0] - p[0]) / l, uz = (h1[2] - p[2]) / l, c: V3 = [(p[0] + h1[0]) / 2, (p[1] + h1[1]) / 2 - 0.095, (p[2] + h1[2]) / 2]; for (const e of [1, -1]) sunOn(m, (u, v, o) => [c[0] + ux * u * e - uz * (0.004 + o) * e, c[1] + v, c[2] + uz * u * e + ux * (0.004 + o) * e], 0.085, 0); } p = q; } };
      for (let i = 0; i < 4; i++) rope(posts[i], posts[(i + 1) % 4], 0.35); rope(posts[0], posts[2], 0.6); rope(posts[1], posts[3], 0.6); break;
    }
    case 57: { const s = plain(0.09, 0.055, 0.03); m.blob(0, 0.02, 0.05, it.w * 0.24, 0.035, it.h * 0.3, s, 10, 4, 0.08); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.blob(a * W * 0.28, 0.02, b * D * 0.24, 0.24, 0.03, 0.17, s, 7, 3, 0.1); m.blob(0, 0.08, D * 0.38, 0.15, 0.1, 0.17, shade(s, 1.2), 8, 5); m.blob(0, 0.06, D * 0.38 + 0.15, 0.07, 0.06, 0.08, plain(0.12, 0.08, 0.05), 6, 4); break; }
    case 58: if (it.house === 1) { // santo da igreja: manto pregueado, mãos postas e o sol por trás da cabeça
      const s = shade(MARBLE, 1.15), T = shade(MARBLE, 0.9); m.box(-0.36, 0, -0.3, 0.36, 0.14, 0.3, T); m.box(-0.29, 0.14, -0.25, 0.29, 0.66, 0.25, MARBLE); m.box(-0.34, 0.66, -0.29, 0.34, 0.76, 0.29, s, 0, '');
      m.cyl(0, 0, 0.76, 1.5, 0.25, 0.17, 10, s); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.2832; m.bar([Math.sin(a) * 0.25, 0.77, Math.cos(a) * 0.24], [Math.sin(a) * 0.16, 1.5, Math.cos(a) * 0.15], 0.05, 0.05, T, false); }
      m.cyl(0, 0, 1.5, 1.82, 0.19, 0.11, 10, s); m.blob(0, 1.8, 0, 0.2, 0.08, 0.13, s, 9, 4); m.cyl(0, 0, 1.82, 1.92, 0.05, 0.05, 6, s); m.blob(0, 2.02, 0.01, 0.095, 0.125, 0.105, s, 10, 6); m.blob(0, 2.04, -0.035, 0.115, 0.14, 0.1, T, 9, 5);
      for (const q of [-1, 1]) { m.bar([q * 0.18, 1.76, 0], [q * 0.2, 1.5, 0.1], 0.09, 0.09, s); m.bar([q * 0.2, 1.5, 0.1], [q * 0.02, 1.6, 0.22], 0.08, 0.08, s); } m.bar([0, 1.56, 0.22], [0, 1.72, 0.24], 0.06, 0.05, s);
      sunOn(m, (u, v, o) => [u, 2.04 + v, -0.13 + o], 0.34, near ? 1 : 0, SUN_ALTAR); break;
    } else { m.box(-0.22, 0, -0.22, 0.22, 0.6, 0.22, MARBLE); m.box(-0.26, 0.6, -0.26, 0.26, 0.66, 0.26, shade(MARBLE, 1.2), 0, ''); const s = shade(MARBLE, 1.1); m.cyl(0, 0, 0.66, 1.15, 0.15, 0.09, 8, s); m.blob(0, 1.27, 0, 0.09, 0.11, 0.1, s, 8, 5); m.bar([-0.09, 1.08, 0], [-0.16, 0.85, 0.12], 0.05, 0.05, s); m.bar([0.09, 1.08, 0], [0.14, 0.86, 0.12], 0.05, 0.05, s); break; }
    case 59: { // coro elevado em dois degraus baixos
      m.frame(x, y, z); const s: Skin = { t: TEX.plain, c: [1, 1, 1], f: FLAG.floor | FLAG.check }, w = it.w / 2, d = it.h / 2; m.box(-w, -0.02, -d, w, 0.05, d, s); m.box(-w + 0.4, 0.05, -d, w - 0.4, 0.1, d - 0.45, s); for (const [a, b, q] of [[w, d, 0.05], [w - 0.4, d - 0.45, 0.1]]) m.box(-a, q - 0.02, b - 0.05, a, q + 0.004, b + 0.004, plain(0.42, 0.27, 0.07)); break;
    }
    case 60: for (const [a, b] of [[-0.2, 0.1], [0.22, -0.12]]) { m.bar([a, 0.4, b], [a, Math.max(2, h), b], 0.03, 0.03, plain(0.36, 0.28, 0.16), false); m.cyl(a, b, 0.34, 0.56, 0.05, 0.04, 6, plain(0.4, 0.06, 0.05)); } break;
    default: crate(m, 0, 0, 0, 0.3);
  }
  m.frame();
}
void GLASS;
