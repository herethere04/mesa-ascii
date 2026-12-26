import { plain, wood } from './kit';
import { FLAG, type Mesher, shade, type Skin, TEX, type V3 } from './mesh';

// Lanterna de ferro e vidro (portas, barracas, postes) e o lampião da rua.

const IRON = plain(0.045, 0.044, 0.048), GLASS = plain(0.95, 0.46, 0.13, 0.31), OAK = wood(1.15, [1, 0.84, 0.72]);
const ROCK: Skin = { t: TEX.ashlar, f: FLAG.fine, c: [1.5, 1.45, 1.38] };

/** Distância do poste à lanterna. */
export const LAMP_ARM = 0.46;

/** Lanterna de seis lados pendurada pelo topo em (x, y, z); `k` = tamanho (1 = 0,56 de altura). */
export function lantern(m: Mesher, x: number, y: number, z: number, k: number, near: boolean) {
  const n = 6, at = (h: number) => y - h * k, cy = (h0: number, h1: number, r0: number, r1: number, s: Skin, top: Skin | null = s) => m.cyl(x, z, at(h0), at(h1), r0 * k, r1 * k, n, s, { smooth: false, top });
  if (near) { m.cyl(x, z, at(0.07), at(0), 0.012 * k, 0.012 * k, 4, IRON); m.blob(x, at(0.075), z, 0.026 * k, 0.026 * k, 0.026 * k, IRON, 6, 4); }
  // chapéu em dois lances, com a aba virada
  cy(0.15, 0.08, 0.07, 0.022, IRON); cy(0.2, 0.15, 0.158, 0.07, IRON); cy(0.215, 0.2, 0.15, 0.158, shade(IRON, 1.6));
  cy(0.46, 0.215, 0.084, 0.118, GLASS, null);
  cy(0.49, 0.46, 0.108, 0.1, IRON); cy(0.55, 0.49, 0.02, 0.085, IRON, null);
  if (near) {
    for (let i = 0; i < n; i++) { const a = i / n * 6.2832, s = Math.sin(a) * k, c = Math.cos(a) * k; m.bar([x + s * 0.088, at(0.46), z + c * 0.088], [x + s * 0.122, at(0.215), z + c * 0.122], 0.016 * k, 0.016 * k, IRON, false); }
    m.blob(x, at(0.56), z, 0.02 * k, 0.026 * k, 0.02 * k, IRON, 6, 4);
  }
  m.fire(x, at(0.44), z, 0.05 * k, 0.19 * k, 0, 0.13 * k);
}

/** Lampião de rua: sapata de pedra, esteio de carvalho cintado de ferro e a lanterna no braço de voluta (para +x). */
export function lampPost(m: Mesher, near: boolean) {
  const turn = Math.PI / 8, oct = (y0: number, y1: number, r0: number, r1: number, s: Skin, top: Skin | null = null) => m.cyl(0, 0, y0, y1, r0, r1, near ? 8 : 5, s, { turn, smooth: false, top });
  if (near) { m.box(-0.22, -0.06, -0.22, 0.22, 0.09, 0.22, ROCK); oct(0.09, 0.26, 0.2, 0.17, ROCK, shade(ROCK, 1.1)); }
  else oct(-0.05, 0.26, 0.22, 0.18, ROCK, ROCK);
  oct(0.24, 0.62, 0.105, 0.098, OAK, OAK); oct(0.62, 2.42, 0.078, 0.062, OAK);
  oct(2.4, 2.5, 0.086, 0.07, IRON, IRON); oct(2.5, 2.66, 0.05, 0, IRON);
  const X = LAMP_ARM, Y = 2.3;
  if (!near) { m.bar([0, Y, 0], [X, Y, 0], 0.04, 0.04, IRON, false); m.bar([0, 1.86, 0], [0.34, Y, 0], 0.035, 0.035, IRON, false); lantern(m, X, Y - 0.05, 0, 1, false); return; }
  for (const [y, r] of [[0.27, 0.116], [0.6, 0.11], [1.8, 0.081], [2.24, 0.077]]) oct(y, y + 0.055, r, r, IRON, IRON);
  for (const a of [0, 1.5708, 3.1416, 4.7124]) m.blob(Math.sin(a) * 0.1, 0.63, Math.cos(a) * 0.1, 0.017, 0.017, 0.017, shade(IRON, 1.8), 5, 3);
  /** Ferro dobrado: a curva em pedaços. */
  const bent = (n: number, w: number, p: (t: number) => V3) => { for (let i = 0; i < n; i++) m.bar(p(i / n), p((i + 1) / n + 0.02), w, w, IRON, false); };
  m.bar([0.05, Y, 0], [X + 0.03, Y, 0], 0.032, 0.038, IRON);
  bent(9, 0.026, (t) => [0.06 + 0.33 * Math.sin(t * 1.5708), 1.83 + 0.45 * (1 - Math.cos(t * 1.5708)), 0]); // mão-francesa em arco
  bent(11, 0.018, (t) => { const a = 1.2 + t * 7.6, r = 0.088 * (1 - t * 0.78); return [0.155 + Math.cos(a) * r, 2.17 + Math.sin(a) * r, 0]; }); // caracol
  bent(8, 0.024, (t) => { const a = -1.5708 + t * 4.6, r = 0.055 * (1 - t * 0.5); return [X + 0.03 + Math.cos(a) * r, Y + 0.055 + Math.sin(a) * r, 0]; }); // ponta enrolada
  m.bar([X, Y - 0.02, 0], [X, Y - 0.08, 0], 0.014, 0.014, IRON, false);
  lantern(m, X, Y - 0.07, 0, 1, true);
}
