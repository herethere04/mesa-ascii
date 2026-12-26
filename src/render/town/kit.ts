import { type SunPart, templarSun } from '../sol';
import { type Mesher, type RGB, shade, type Skin, TEX, type V3 } from './mesh';

// Tintas e peças comuns aos móveis (things.ts) e ao que fica na rua (outdoor.ts).

export const wood = (k = 1, c: RGB = [0.92, 0.72, 0.56]): Skin => ({ t: TEX.planks, c: [c[0] * k, c[1] * k, c[2] * k] });
export const plain = (r: number, g: number, b: number, e = 0): Skin => ({ t: TEX.plain, c: [r, g, b], e });
const IRON = plain(0.05, 0.05, 0.055), GREY = wood(1, [0.85, 0.82, 0.8]);
export const OAK = wood(1.15);
export const STRAW: Skin = { t: TEX.thatch, c: [1.25, 1.08, 0.66] };
export const CLOTHS: RGB[] = [[0.17, 0.028, 0.026], [0.035, 0.06, 0.11], [0.05, 0.075, 0.035], [0.18, 0.105, 0.035], [0.095, 0.035, 0.075]];
export const barrel = (m: Mesher, x: number, z: number, y: number, r: number, h: number, s = OAK) => {
  m.cyl(x, z, y, y + h * 0.5, r * 0.84, r, 10, s, { top: null }); m.cyl(x, z, y + h * 0.5, y + h, r, r * 0.84, 10, s, { top: shade(s, 0.7) });
  for (const f of [0.12, 0.34, 0.66, 0.88]) { const q = r * (1 - 0.16 * Math.abs(f - 0.5) * 2) + 0.012; m.cyl(x, z, y + h * f - 0.02, y + h * f + 0.02, q, q, 10, IRON, { top: null }); }
};
export const crate = (m: Mesher, x: number, z: number, y: number, s: number, k = GREY) => {
  m.box(x - s, y, z - s, x + s, y + 2 * s, z + s, k, 0);
  for (const a of [-s, s - 0.07]) { m.box(x + a, y, z - s - 0.02, x + a + 0.07, y + 2 * s + 0.02, z + s + 0.02, shade(k, 0.75), 1); }
  for (const a of [0, 2 * s - 0.07]) m.box(x - s - 0.02, y + a, z - s - 0.025, x + s + 0.02, y + a + 0.07, z + s + 0.025, shade(k, 0.7), 0, '');
};
export const sack = (m: Mesher, x: number, z: number, r: number) => { const c = plain(0.3, 0.23, 0.14); m.blob(x, r * 0.72, z, r, r * 0.8, r * 0.85, c, 8, 5, 0.05); m.cyl(x, z, r * 1.35, r * 1.75, 0.05, 0.1, 6, shade(c, 0.8)); };

type Suit = Record<SunPart, Skin>;
const BLOOD = plain(0.2, 0.012, 0.012), INK = plain(0.085, 0.01, 0.008);
/** Sol das bandeiras: raios carmesins e rosto dourado. */
export const SUN_CLOTH: Suit = { ray: BLOOD, dark: plain(0.13, 0.009, 0.009), rim: BLOOD, disc: plain(0.66, 0.42, 0.06), cheek: plain(0.6, 0.25, 0.035), line: INK };
/** Sol de ouro sobre tapete, piso e altar. */
export const SUN_GOLD: Suit = { ray: plain(0.52, 0.33, 0.07), dark: plain(0.27, 0.15, 0.03), rim: plain(0.24, 0.13, 0.025), disc: plain(0.55, 0.36, 0.08), cheek: plain(0.5, 0.26, 0.05), line: plain(0.075, 0.03, 0.01) };
/** Desenha o sol templário numa superfície: `p(x, y, o)` leva o desenho ao lugar (`o` sai da superfície). */
export const sunOn = (m: Mesher, p: (x: number, y: number, o: number) => V3, R: number, detail: 0 | 1 | 2, suit: Suit = SUN_CLOTH, f = 0) =>
  templarSun((a, b, c, part, layer) => { const s = suit[part], C = p(c[0], c[1], layer * 0.003); m.quad(p(a[0], a[1], layer * 0.003), p(b[0], b[1], layer * 0.003), C, C, f ? { ...s, f } : s); }, R, detail);

const YELLOW = plain(0.6, 0.36, 0.035);
/**
 * Estandarte amarelo com o sol: pende de `p(0, 0, 0)` para baixo, meia-largura `w`, comprimento `H`,
 * ponta em bico e barra carmesim. `folds` é a ondulação do pano.
 */
export function standard(m: Mesher, p: (x: number, y: number, o: number) => V3, w: number, H: number, near: boolean, folds = 0.03) {
  const wave = (x: number, y: number, o: number) => p(x, y, o + Math.sin(x / w * 2.6 + y * 1.7) * folds * Math.min(1, -y / H + 0.2)), n = near ? 6 : 2, tip = (x: number) => -H - (1 - Math.abs(x) / w) * w * 0.7;
  const strip = (a: number, b: number, y0: (x: number) => number, y1: (x: number) => number, s: Skin, o: number) => { const k = near ? 5 : 1; for (let j = 0; j < k; j++) { const t0 = j / k, t1 = (j + 1) / k, y = (x: number, t: number) => y1(x) + (y0(x) - y1(x)) * t; m.quad(wave(a, y(a, t1), o), wave(b, y(b, t1), o), wave(b, y(b, t0), o), wave(a, y(a, t0), o), s); } };
  for (let i = 0; i < n; i++) { const a = -w + 2 * w * i / n, b = -w + 2 * w * (i + 1) / n, k = shade(YELLOW, i % 2 ? 0.93 : 1.05); strip(a, b, tip, () => 0, k, 0); if (near) m.quad(wave(a, tip(a) - 0.03, 0.005), wave(b, tip(b) - 0.03, 0.005), wave(b, tip(b) + 0.045, 0.005), wave(a, tip(a) + 0.045, 0.005), BLOOD); }
  for (const q of [-1, 1]) strip(q > 0 ? w * 0.86 : -w, q > 0 ? w : -w * 0.86, tip, () => 0, BLOOD, 0.006);
  sunOn(m, (x, y, o) => wave(x, y - H * 0.52, o + 0.012), w * 0.78, near ? 2 : 0);
}
