import { type Mesher, type RGB, shade, type Skin, TEX } from './mesh';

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
