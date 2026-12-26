import { barrel, CLOTHS, crate, OAK, plain, sack, STRAW, wood } from './kit';
import { roll } from './facade';
import { lantern } from './lampiao';
import { type Mesher, type RGB, shade, type Skin, TEX, type V3 } from './mesh';
import { dyed, LINEN, sheet } from './pano';

// A feira: bancas com toldo, telhado de tábua ou de palha, tendas redondas e carroções de lona.

const DARK = wood(0.62), GREY = wood(1, [0.85, 0.82, 0.8]), ROPE = plain(0.24, 0.18, 0.1), IRON = plain(0.05, 0.05, 0.055), SOIL = plain(0.05, 0.035, 0.022);
const CLAY = plain(0.32, 0.14, 0.07), LEAF = plain(0.07, 0.14, 0.035);
export const WICKER: Skin = { t: TEX.thatch, c: [0.95, 0.7, 0.4] };
/** Tintas de planta, gastas de sol: garança, pastel, reseda com pastel, ocre e casca de amora. */
const DYES: RGB[] = [[0.17, 0.035, 0.026], [0.045, 0.07, 0.115], [0.065, 0.085, 0.04], [0.2, 0.12, 0.04], [0.1, 0.045, 0.06]];

export const basket = (m: Mesher, x: number, z: number, y: number, r: number, h: number, fill?: Skin, seed = 0) => {
  m.cyl(x, z, y, y + h, r * 0.78, r, 10, WICKER, { top: SOIL }); m.cyl(x, z, y + h - 0.03, y + h + 0.03, r * 1.07, r * 1.07, 10, shade(WICKER, 0.7), { top: null });
  if (fill) heap(m, x, z, y + h - 0.02, r * 0.8, fill, seed);
};
/** Montinho de frutas, raízes, pães. */
function heap(m: Mesher, x: number, z: number, y: number, r: number, s: Skin, seed: number, q = 0.055) {
  for (let i = 0; i < 7; i++) { const a = i * 2.4 + seed, d = i ? r * Math.sqrt(i / 7) * 0.95 : 0, k = roll(seed, i); m.blob(x + Math.sin(a) * d, y + q * 0.6 + (1 - d / r) * q * 1.2, z + Math.cos(a) * d, q * (0.85 + k * 0.4), q * (0.8 + k * 0.3), q * (0.85 + k * 0.35), shade(s, 0.7 + k * 0.6), 5, 3); }
}
export const pot = (m: Mesher, x: number, z: number, y: number, r: number, h: number, s: Skin) => {
  m.cyl(x, z, y, y + h * 0.1, r * 0.62, r * 0.7, 12, s, { top: null }); m.blob(x, y + h * 0.43, z, r, h * 0.4, r, s, 13, 8);
  m.cyl(x, z, y + h * 0.76, y + h * 0.92, r * 0.52, r * 0.46, 12, s, { top: null }); m.cyl(x, z, y + h * 0.92, y + h, r * 0.5, r * 0.68, 12, shade(s, 0.85), { top: plain(0.015, 0.01, 0.01) });
  m.cyl(x, z, y + h * 0.6, y + h * 0.65, r * 0.93, r * 0.86, 13, shade(s, 0.6), { top: null });
};
export const GOODS = [plain(0.42, 0.06, 0.035), plain(0.45, 0.26, 0.05), plain(0.11, 0.2, 0.05), plain(0.4, 0.17, 0.04), plain(0.2, 0.05, 0.11), plain(0.3, 0.25, 0.14)];

/** Mercadoria da banca sobre o tampo (altura `y`), por ofício. */
function wares(m: Mesher, w: number, d: number, y: number, seed: number, trade: number) {
  const r = (n: number) => roll(seed, n), n = 5;
  for (let i = 0; i < n; i++) {
    const x = -w + 0.2 + i * (2 * w - 0.4) / (n - 1), z = d - 0.32;
    if (trade === 0) { // verdura e fruta em caixas inclinadas
      m.box(x - 0.15, y, z - 0.26, x + 0.15, y + 0.07, z + 0.2, wood(0.85), 0); heap(m, x, z + 0.05, y + 0.06, 0.13, GOODS[Math.floor(r(i) * 5)], seed + i); heap(m, x, z - 0.17, y + 0.06, 0.11, GOODS[Math.floor(r(i + 9) * 5)], seed + i + 3);
    } else if (trade === 1) { // pão e queijo
      if (i % 2) { m.cyl(x, z, y, y + 0.1, 0.15, 0.15, 12, plain(0.44, 0.31, 0.1)); m.cyl(x + 0.02, z - 0.03, y + 0.1, y + 0.18, 0.11, 0.11, 12, plain(0.46, 0.36, 0.16)); } else for (let k = 0; k < 4; k++) m.blob(x + (k % 2 - 0.5) * 0.14, y + 0.05 + (k > 1 ? 0.07 : 0), z + (k > 1 ? 0 : 0.06), 0.1, 0.055, 0.065, shade(plain(0.31, 0.16, 0.06), 0.8 + r(k + i) * 0.5), 7, 4);
    } else if (trade === 2) { // peixe sobre palha
      m.box(x - 0.17, y, z - 0.24, x + 0.17, y + 0.05, z + 0.2, { ...STRAW, c: [0.8, 0.75, 0.6] }, 2); for (let k = 0; k < 4; k++) { const a = x - 0.11 + k * 0.075; m.blob(a, y + 0.075, z - 0.02 + r(k) * 0.05, 0.032, 0.03, 0.15, plain(0.17, 0.2, 0.22), 6, 4); m.quad([a - 0.045, y + 0.08, z - 0.21], [a, y + 0.08, z - 0.14], [a + 0.045, y + 0.08, z - 0.21], [a, y + 0.08, z - 0.19], plain(0.13, 0.15, 0.17)); }
    } else if (trade === 3) { // rolos de tecido
      for (let k = 0; k < 3; k++) { const c = CLOTHS[Math.floor(r(i * 3 + k) * 5)]; m.bar([x + (k - 1) * 0.1, y + 0.055 + (k === 1 ? 0.09 : 0), z - 0.3], [x + (k - 1) * 0.1, y + 0.055 + (k === 1 ? 0.09 : 0), z + 0.24], 0.1, 0.1, dyed(c, 1.5)); }
    } else if (trade === 4) { // louça de barro
      pot(m, x, z + 0.06, y, 0.09, 0.2 + r(i) * 0.08, shade(CLAY, 0.7 + r(i + 4) * 0.7)); pot(m, x + 0.1, z - 0.2, y, 0.12, 0.32, shade(CLAY, 0.6 + r(i + 7) * 0.6));
    } else if (trade === 5) { // carne: presuntos e linguiças penduradas
      m.blob(x, y + 0.06, z, 0.12, 0.06, 0.09, plain(0.28, 0.06, 0.045), 7, 4); m.bar([x, 1.42, z + 0.1], [x, 1.2, z + 0.1], 0.015, 0.015, ROPE, false); m.blob(x, 1.06, z + 0.1, 0.08, 0.15, 0.07, plain(0.25, 0.09, 0.05), 7, 5);
    } else { // ervas penduradas e potes
      m.bar([x, 1.42, z + 0.12], [x, 1.32, z + 0.12], 0.012, 0.012, ROPE, false); m.blob(x, 1.2, z + 0.12, 0.07, 0.14, 0.07, shade(i % 2 ? LEAF : plain(0.2, 0.13, 0.2), 1.2), 6, 4, 0.2); m.cyl(x, z, y, y + 0.15, 0.06, 0.055, 8, plain(0.1, 0.17, 0.15)); m.cyl(x, z, y + 0.15, y + 0.18, 0.045, 0.045, 7, wood(0.8)); basket(m, x + 0.02, z - 0.24, y, 0.11, 0.09, LEAF, seed + i);
    }
  }
}

/** Amarração de corda num encontro de paus. */
const lash = (m: Mesher, x: number, y: number, z: number, r = 0.058) => { for (const o of [-0.03, 0, 0.03]) m.cyl(x, z, y + o - 0.013, y + o + 0.013, r, r, 7, shade(ROPE, 0.85 + o * 4), { top: null }); };

/** Toldo da banca: barriga entre os paus, vincos que saem das amarras, sobra caída dos lados e saia na frente. */
function awning(m: Mesher, w: number, d: number, zf: number, yf: number, zb: number, yb: number, s: Skin, stripe: number, seed: number, near: boolean) {
  const v0 = (zf - d + 0.05) / (zf - zb), v1 = (zf + d - 0.05) / (zf - zb), X = w + 0.2, a = roll(seed, 40), b = roll(seed, 41), sag = 0.1 + a * 0.07, points = b < 0.45;
  const y = (u: number, v: number) => {
    const x = (2 * u - 1) * X, over = Math.max(0, Math.abs(x) - w), k = Math.min(1, Math.max(0, (v - v0) / (v1 - v0))); // só cede entre os dois travessões
    return yf + (yb - yf) * v - sag * Math.max(0, 1 - (x / w) ** 2) * Math.sin(k * Math.PI) - over * (0.55 + 0.35 * Math.sin(v * 9 + seed)) - 0.03 * Math.sin(k * Math.PI) * (0.5 + 0.5 * Math.sin(x * 9 + v * 3 + seed)) - 0.012 * Math.sin(x * 21 + v * 11 + a * 9);
  };
  sheet(m, near ? 20 : 6, near ? 9 : 2, (u, v) => [(2 * u - 1) * X, y(u, v), zf + (zb - zf) * v], s, stripe);
  const tabs = Math.round(2 * X / 0.27), drop = 0.17 + a * 0.06;
  sheet(m, near ? tabs * 4 : 6, near ? 3 : 1, (u, v) => { const t = Math.abs(((u * tabs) % 1 + 1) % 1 - 0.5) * 2, k = 1 - v; return [(2 * u - 1) * X, y(u, 0) - k * (drop - (points ? 0.09 * t * t : 0.03 * Math.sin(u * 13 + seed))), zf + 0.012 + k * (0.03 * Math.sin(u * 27 + seed) + 0.02 * Math.sin(u * 11))]; }, shade(s, 0.92), stripe);
}
/** Telhadinho de tábua lascada ou de palha, no lugar do pano. */
function boards(m: Mesher, w: number, zf: number, yf: number, zb: number, yb: number, seed: number, near: boolean, straw: boolean) {
  const X = w + 0.16, slope = (yb - yf) / (zb - zf);
  if (straw) {
    const S: Skin = { t: TEX.thatch, c: [0.5, 0.46, 0.38] }, D = Math.hypot(zb - zf, yb - yf), uv = [0, D, 2 * X, D, 2 * X, 0, 0, 0] as const, h = 0.11;
    m.quad([-X, yf + h, zf], [X, yf + h, zf], [X, yb + h, zb], [-X, yb + h, zb], S, uv); m.quad([X, yf, zf], [-X, yf, zf], [-X, yb, zb], [X, yb, zb], shade(S, 0.4));
    m.quad([-X, yf - 0.03, zf], [X, yf - 0.03, zf], [X, yf + h, zf], [-X, yf + h, zf], shade(S, 0.8)); m.quad([X, yb, zb], [-X, yb, zb], [-X, yb + h, zb], [X, yb + h, zb], shade(S, 0.6));
    m.quad([X, yf, zf], [X, yb, zb], [X, yb + h, zb], [X, yf + h, zf], shade(S, 0.7)); m.quad([-X, yb, zb], [-X, yf, zf], [-X, yf + h, zf], [-X, yb + h, zb], shade(S, 0.7));
    if (near) for (let i = 0; i < 40; i++) { const x = -X + 2 * X * (i + roll(seed, i)) / 40; m.bar([x, yf + 0.05, zf - 0.03], [x + (roll(seed, i + 50) - 0.5) * 0.06, yf - 0.07 - roll(seed, i + 90) * 0.06, zf + 0.05], 0.022, 0.018, shade(S, 0.7 + roll(seed, i + 9) * 0.6), false); }
    for (const v of [0.3, 0.72]) m.bar([-X - 0.04, yf + (yb - yf) * v + h + 0.02, zf + (zb - zf) * v], [X + 0.04, yf + (yb - yf) * v + h + 0.02, zf + (zb - zf) * v], 0.035, 0.03, DARK);
    return;
  }
  const n = near ? 11 : 5;
  for (let i = 0; i < n; i++) {
    const a = -X + 2 * X * i / n, b = a + 2 * X / n, o = roll(seed, i + 60) * 0.09, q = roll(seed, i + 70) * 0.07, lift = i % 2 ? 0.026 : 0, z0 = zf + o, z1 = zb - q, k = shade(GREY, 0.62 + roll(seed, i + 80) * 0.45);
    m.hexa([[a - 0.012, yb - q * slope + lift, z1], [b + 0.012, yb - q * slope + lift, z1], [a - 0.012, yb - q * slope + lift + 0.03, z1], [b + 0.012, yb - q * slope + lift + 0.03, z1], [a - 0.012, yf + o * slope + lift, z0], [b + 0.012, yf + o * slope + lift, z0], [a - 0.012, yf + o * slope + lift + 0.03, z0], [b + 0.012, yf + o * slope + lift + 0.03, z0]],
      [[a, 0.03, b, 0.03, b, 0, a, 0], [a, 0.03, b, 0.03, b, 0, a, 0], [0, 0, 0, 2, 0.03, 2, 0.03, 0], [0, 0, 0, 2, 0.03, 2, 0.03, 0], [a, z0, b, z0, b, z1, a, z1].map((v) => v % 60) as never, [a, z1, b, z1, b, z0, a, z0].map((v) => v % 60) as never], k, 0.03);
  }
}

/** Banca da feira. */
export function stall(m: Mesher, W: number, D: number, seed: number, near: boolean) {
  const r = (n: number) => roll(seed, n), c = DYES[Math.floor(r(1) * 5)], w = W / 2 - 0.1, d = D / 2 - 0.1, trade = Math.floor(r(2) * 7), tall = 1.74 + r(3) * 0.2, low = 1.38 + r(15) * 0.07, roof = r(16);
  const bend = (n: number) => (r(n) - 0.5) * 0.09;
  for (const [i, a] of [-w, w].entries()) {
    m.bar([a + bend(4 + i), 0, d - 0.03], [a, low + 0.015, d - 0.02], 0.075, 0.075, OAK); m.bar([a + bend(17 + i), 0, -d], [a, tall - 0.02, -d], 0.085, 0.085, OAK); m.bar([a, low - 0.03, d + 0.05], [a, tall - 0.06, -d - 0.05], 0.055, 0.055, DARK, false);
    if (near) { lash(m, a, low - 0.02, d - 0.02); lash(m, a, tall - 0.06, -d, 0.062); m.bar([a, 0.98, -d], [a - Math.sign(a) * 0.34, tall - 0.07, -d], 0.045, 0.045, DARK, false); m.bar([a + 0.05, low - 0.04, d], [a + 0.07, low - 0.26 - r(i + 30) * 0.12, d + 0.02], 0.012, 0.012, ROPE, false); }
  }
  m.bar([-w - 0.05, low, d], [w + 0.05, low, d], 0.055, 0.055, DARK); m.bar([-w - 0.05, tall - 0.04, -d], [w + 0.05, tall - 0.04, -d], 0.055, 0.055, DARK);
  // tampo de tábuas gastas e a frente: tábuas ou pano caído
  for (let i = 0; i < 4; i++) m.box(-w - r(i + 21) * 0.05, 0.52 + r(i + 20) * 0.014, d - 0.78 + i * 0.19, w + r(i + 25) * 0.05, 0.575, d - 0.6 + i * 0.19, shade(OAK, 0.72 + r(i) * 0.5), 0, '');
  if (r(14) < 0.38) { const s = dyed(r(31) < 0.5 ? LINEN : DYES[Math.floor(r(32) * 5)]); sheet(m, near ? 26 : 5, near ? 4 : 1, (u, v) => { const k = 1 - v; return [(2 * u - 1) * (w + 0.02), 0.59 - k * (0.44 + 0.04 * Math.sin(u * 9 + seed)), d + 0.012 + k * (0.035 + 0.028 * Math.sin(u * 41 + seed) + 0.014 * Math.sin(u * 17))]; }, s); }
  else if (near) for (let i = 0; i < 9; i++) { const a = -w + i * 2 * w / 9; m.box(a + 0.01, 0.04 + r(i) * 0.06, d - 0.05, a + 2 * w / 9 - 0.01, 0.52, d - 0.01, shade(wood(0.8), 0.6 + r(i + 5) * 0.6), 1); } else m.box(-w, 0.05, d - 0.05, w, 0.52, d - 0.01, wood(0.8), 1);
  const zf = d + 0.28, yf = low + 0.07 - 0.28 * (tall - low) / (2 * d), zb = -d - 0.14, yb = tall + 0.075;
  if (roof < 0.68) awning(m, w, d, zf, yf, zb, yb, dyed(roof < 0.46 || r(33) < 0.5 ? c : LINEN), roof < 0.46 ? 0.17 + r(34) * 0.13 : 0, seed, near);
  else boards(m, w, zf, yf + 0.02, zb, yb + 0.02, seed, near, roof > 0.85);
  // cortina de um lado e pano de fundo, contra o vento
  if (r(12) < 0.4) { const e = r(35) < 0.5 ? -1 : 1, s = dyed(r(36) < 0.6 ? LINEN : DYES[Math.floor(r(37) * 5)]), h = 0.75 + r(38) * 0.35; sheet(m, near ? 16 : 3, near ? 5 : 1, (u, v) => { const k = 1 - v, t = 0.08 + 0.8 * u, z = d - 2 * d * t; return [e * (w + 0.035 + k * (0.03 * Math.sin(u * 33 + seed) + 0.02)), low - 0.03 + (tall - low) * t - k * (h + 0.05 * Math.sin(u * 8)), z * (1 - 0.08 * k)]; }, s); }
  if (r(13) < 0.45) { const s = dyed(r(39) < 0.6 ? LINEN : c); sheet(m, near ? 22 : 4, near ? 5 : 1, (u, v) => { const k = 1 - v; return [(2 * u - 1) * (w - 0.05), tall - 0.05 - 0.03 * Math.abs(Math.sin(u * 5 * Math.PI)) - k * (1.12 + 0.05 * Math.sin(u * 7 + seed)), -d - 0.05 - k * (0.02 + 0.032 * Math.sin(u * 37 + seed))]; }, s); }
  if (!near) return;
  wares(m, w, d, 0.578, seed, trade);
  // fundo: estoque do feirante
  if (r(6) < 0.6) crate(m, -w + 0.3, -d + 0.35, 0, 0.23); else sack(m, -w + 0.3, -d + 0.32, 0.2);
  if (r(7) < 0.6) basket(m, 0.1, -d + 0.35, 0, 0.2, 0.26, GOODS[Math.floor(r(8) * 6)], seed); if (r(9) < 0.5) barrel(m, w - 0.28, -d + 0.32, 0, 0.2, 0.52);
  // palha e poeira pisada em volta
  for (let i = 0; i < 9; i++) { const x = (r(i + 100) - 0.5) * W, z = d + (r(i + 110) - 0.35) * 0.5, a = r(i + 120) * 6; m.bar([x, 0.018, z], [x + Math.sin(a) * 0.16, 0.022, z + Math.cos(a) * 0.16], 0.014, 0.01, STRAW, false); }
  // lampião pendurado no toldo
  if (r(10) < 0.4) { m.bar([w - 0.1, low, d + 0.05], [w - 0.1, 1.3, d + 0.05], 0.012, 0.012, IRON, false); lantern(m, w - 0.1, 1.31, d + 0.05, 0.62, near); }
}

/** Tenda redonda de feirante: pano cedendo do mastro, saia recortada no beiral e a entrada amarrada para os lados (+z). */
export function tent(m: Mesher, W: number, seed: number, near: boolean) {
  const r = (n: number) => roll(seed, n), w = W / 2 - 0.12, c = DYES[Math.floor(r(1) * 5)], H = 2.2 + r(2) * 0.2, e = 1.32, P = 8, two = r(3) < 0.6;
  /** Direção e distância do pano: quadrado de cantos redondos, puxado para dentro entre os paus. */
  const R = (u: number) => { const a = u * 6.2832, s = Math.sin(a), k = Math.cos(a), q = (Math.abs(s) ** 4 + Math.abs(k) ** 4) ** -0.25, gap = Math.sin(u * P * Math.PI) ** 2; return [s, k, w * q * (1 - 0.05 * gap), gap] as const; };
  const s = dyed(two ? c : LINEN), stripe = two ? 0.5 + r(4) * 0.2 : 0, nu = near ? 56 : 16;
  sheet(m, nu, near ? 10 : 3, (u, v) => {
    const [x, z, q, gap] = R(u), k = 1 - v, over = 1.07, y = e - 0.05 * gap * k + (H - e) * (v * 0.78 + v ** 2.6 * 0.22) - 0.05 * Math.sin(v * Math.PI) * gap - 0.012 * k * Math.sin(u * 150);
    return [x * q * over * k + x * 0.05 * v, y, z * q * over * k + z * 0.05 * v];
  }, s, stripe, true);
  const tabs = 32; // saia do beiral
  sheet(m, near ? tabs * 4 : 16, near ? 2 : 1, (u, v) => { const [x, z, q, gap] = R(u), k = 1 - v, t = Math.abs(((u * tabs) % 1 + 1) % 1 - 0.5) * 2, f = 1.07 + 0.012 * k * Math.sin(u * 90); return [x * q * f, e - 0.05 * gap - k * (0.23 - 0.1 * t * t), z * q * f]; }, dyed(two ? LINEN : c, two ? 1 : 1.1), 0, true);
  // parede de pano com a entrada: pregas fundas que abrem até o chão
  const door = 0.062, wall = (u: number, v: number): V3 => { const [x, z, q] = R(u), k = 1 - v, f = 0.985 + k * 0.05 + (near ? 0.022 * (0.35 + k) * Math.sin(u * 190 + seed) + 0.012 * k * Math.sin(u * 71) : 0); return [x * q * f, e * v + 0.015, z * q * f]; };
  sheet(m, near ? 110 : 14, near ? 5 : 1, (u, v) => wall(door + u * (1 - 2 * door), v), shade(dyed(LINEN), 0.95), 0);
  for (const g of [-1, 1]) { // panos da porta, presos por corda a meia altura
    const x0 = R(g * door)[0] * R(door)[2], z0 = R(door)[1] * R(door)[2];
    sheet(m, near ? 12 : 3, near ? 8 : 2, (u, v) => { const t = g > 0 ? 1 - u : u, open = v > 0.5 ? ((v - 0.5) / 0.5) ** 1.6 : 0.1 * (0.5 - v), wd = 0.13 + 0.5 * open; return [x0 + g * 0.05 - g * t * wd * Math.min(1, Math.abs(x0) / 0.5 + 0.2), e * v + 0.015, z0 + 0.05 + 0.035 * Math.sin(t * 19 + v * 2)]; }, shade(dyed(two ? c : LINEN), 1.05));
    if (near) m.bar([x0 + g * 0.06, 0.66, z0 + 0.11], [x0 - g * 0.1, 0.68, z0 + 0.11], 0.03, 0.035, ROPE, false);
  }
  // mastro, bola e flâmula
  m.bar([0, 0, 0], [0, H + 0.42, 0], 0.07, 0.07, OAK); m.blob(0, H + 0.45, 0, 0.055, 0.055, 0.055, plain(0.42, 0.28, 0.09), 8, 5); m.cyl(0, 0, H - 0.05, H + 0.04, 0.085, 0.05, 8, shade(ROPE, 0.8), { top: null });
  sheet(m, near ? 10 : 3, 2, (u, v) => { const t = Math.min(1, Math.max(0, u)); return [0.03 + 0.55 * u, H + 0.29 + (v - 0.5) * 0.2 * (1 - 0.85 * t) - 0.07 * t * t, 0.05 * Math.sin(u * 7 + seed) * t]; }, dyed(c, 1.5));
  // cordas dos cantos até as estacas
  for (const u of [0.125, 0.375, 0.625, 0.875]) { const [x, z, q] = R(u), a = q * 1.05, b = q * 1.05 + 0.4; m.bar([x * a, e - 0.02, z * a], [x * b, 0.05, z * b], 0.014, 0.014, ROPE, false); m.bar([x * b, -0.02, z * b], [x * (b + 0.03), 0.15, z * (b + 0.03)], 0.035, 0.035, OAK); }
  if (!near) return;
  m.bar([-0.75, 0.0, -0.55], [-0.75, 1.0, -0.6], 0.05, 0.05, OAK); crate(m, 0.62, -0.62, 0, 0.24); sack(m, -0.5, -0.72, 0.22); barrel(m, 0.86, 0.1, 0, 0.2, 0.52);
  m.quad([-0.42, 0.02, 0.75], [0.42, 0.02, 0.75], [0.42, 0.02, -0.35], [-0.42, 0.02, -0.35], shade(dyed(c), 1.1));
  crate(m, w * 0.62, w + 0.22, 0, 0.19); sack(m, -w * 0.62, w + 0.24, 0.19);
}

/** Carroção de viagem com lona sobre arcos. */
export function wagon(m: Mesher, seed: number, near: boolean) {
  const r = (n: number) => roll(seed, n), w = 0.62, hoops = 5; for (const x of [-0.85, 0.7]) m.bar([x, 0.42, -0.7], [x, 0.42, 0.7], 0.08, 0.08, DARK);
  m.box(-1.3, 0.5, -w, 1.15, 0.6, w, GREY, 0, ''); for (const e of [-1, 1]) { for (let j = 0; j < 3; j++) m.bar([-1.3, 0.68 + j * 0.13, w * e], [1.15, 0.68 + j * 0.13, w * e], 0.05, 0.12, wood(0.75 + r(j) * 0.35)); if (near) for (const x of [-1.22, -0.45, 0.32, 1.07]) m.bar([x, 0.52, (w + 0.045) * e], [x, 1.04, (w + 0.045) * e], 0.06, 0.04, DARK); } m.box(-1.32, 0.6, -w, -1.27, 1.0, w, GREY, 2, '');
  // a lona cai entre os arcos e franze nas bocas
  sheet(m, near ? 30 : 5, near ? 14 : 5, (u, v) => { const a = (1 - v) * Math.PI, g = Math.sin(u * (hoops - 1) * Math.PI) ** 2, mouth = Math.max(0, Math.abs(2 * u - 1) - 0.86) * 0.9, k = 1 - 0.055 * g - mouth; return [-1.42 + 2.66 * u, 0.96 + Math.sin(a) * 0.86 * k - 0.05 * (1 - Math.sin(a)) * g, Math.cos(a) * -(w + 0.08) * k]; }, dyed(LINEN, 1.1));
  if (near) for (let i = 0; i < hoops; i++) { const x = -1.36 + 2.54 * i / (hoops - 1); for (let j = 0; j < 8; j++) { const p = (t: number): V3 => [x, 0.94 + Math.sin(t) * 0.8, Math.cos(t) * (w + 0.03)]; m.bar(p(j / 8 * Math.PI), p((j + 1) / 8 * Math.PI), 0.03, 0.03, OAK, false); } }
  if (near) { sack(m, 0.75, 0.2, 0.19); crate(m, -0.7, -0.2, 0.6, 0.2); for (const e of [-1, 1]) for (let i = 0; i < 6; i++) { const x = -1.2 + i * 0.44; m.bar([x, 0.98, (w + 0.07) * e], [x + 0.03, 0.8, (w + 0.05) * e], 0.012, 0.012, ROPE, false); } }
  for (const b of [-0.32, 0.32]) m.bar([1.1, 0.5, b], [1.46, 0.2, b * 0.9], 0.07, 0.07, GREY);
  for (const [x, q] of [[-0.85, 0.46], [0.7, 0.4]]) for (const e of [-0.72, 0.72]) { for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832, b = (i + 1) / 12 * 6.2832; m.bar([x + Math.cos(a) * q, q + Math.sin(a) * q, e], [x + Math.cos(b) * q, q + Math.sin(b) * q, e], 0.07, 0.08, wood(0.75), false); if (i % 2 === 0) m.bar([x, q, e], [x + Math.cos(a) * q, q + Math.sin(a) * q, e], 0.045, 0.045, wood(0.75), false); } m.bar([x, q, e - 0.08], [x, q, e + 0.08], 0.13, 0.13, DARK); }
}
