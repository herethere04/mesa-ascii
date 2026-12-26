import { roll } from './facade';
import { FACE, FLAG, type Mesher, type RGB, shade, type Skin, TEX, type V3 } from './mesh';
import { basket, GOODS, pot, stall, tent, wagon, WICKER } from './feira';
import { dyed, LINEN, sheet } from './pano';
import { templarSun } from '../sol';
import { barrel, CLOTHS, crate, OAK, plain, sack, STRAW, wood } from './kit';

// O que enche a rua, a feira e os quintais. Tudo montado de frente para +z, centro na origem,
// `W` × `D` quadrados; `near` traz mercadoria, palha solta e o que só se vê de perto.

const DARK = wood(0.62), GREY = wood(1, [0.85, 0.82, 0.8]), ROPE = plain(0.24, 0.18, 0.1), IRON = plain(0.05, 0.05, 0.055), EMBER = plain(0.8, 0.17, 0.03, 0.32), CHAR = plain(0.02, 0.016, 0.014), BED: Skin = { t: TEX.mud, c: [0.62, 0.52, 0.42] };
const ROCK: Skin = { t: TEX.stone, c: [0.7, 0.7, 0.68] }, CLAY = plain(0.32, 0.14, 0.07), LEAF = plain(0.07, 0.14, 0.035);

export function outdoor(m: Mesher, kind: number, W: number, D: number, seed: number, near: boolean, box: { w: number; h: number }): boolean {
  const r = (n: number) => roll(seed, n);
  switch (kind) {
    case 22: stall(m, W, D, seed, near); return true;
    case 63: { // braseiro: três pés de ferro, bacia e lenha acesa
      for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4; m.bar([Math.sin(a) * 0.32, 0, Math.cos(a) * 0.32], [Math.sin(a) * 0.2, 0.62, Math.cos(a) * 0.2], 0.05, 0.05, IRON); }
      m.cyl(0, 0, 0.5, 0.74, 0.16, 0.36, 12, IRON, { top: CHAR }); m.cyl(0, 0, 0.73, 0.78, 0.38, 0.38, 12, shade(IRON, 1.6), { top: null });
      for (let i = 0; i < 14; i++) { const a = i * 2.4, d = 0.3 * Math.sqrt((i + 0.5) / 14); m.blob(Math.sin(a) * d, 0.755, Math.cos(a) * d, 0.055, 0.04, 0.05, r(i + 40) < 0.6 ? EMBER : CHAR, 5, 3, 0.12); }
      for (let i = 0; i < 4; i++) { const a = i * 1.57 + r(i); m.bar([Math.sin(a) * 0.28, 0.76, Math.cos(a) * 0.28], [-Math.sin(a) * 0.08, 0.98, -Math.cos(a) * 0.08], 0.08, 0.08, wood(0.35)); }
      m.fire(0, 0.77, 0, 0.32, 0.86, 2); return true;
    }
    case 64: for (const [x, z, q, h, i] of [[-0.2, 0.08, 0.24, 0.3, 0], [0.24, 0.16, 0.19, 0.2, 1], [0.12, -0.24, 0.21, 0.36, 2]]) if (i < 2 || r(1) < 0.7) basket(m, x, z, 0, q, h, near ? [...GOODS, WICKER][Math.floor(r(i + 3) * 7)] : undefined, seed + i); return true;
    case 65: { // pilha de barris e caixas
      const s = 0.27; crate(m, -0.5, -0.42, 0, s + 0.05); crate(m, 0.14, -0.5, 0, s); crate(m, -0.36, -0.44, 0.66, s * 0.85, wood(1.2)); barrel(m, 0.6, -0.1, 0, 0.27, 0.72); barrel(m, 0.36, 0.5, 0, 0.27, 0.72, wood(0.95)); crate(m, -0.45, 0.28, 0, s * 0.9, wood(0.9)); sack(m, -0.02, 0.2, 0.22); if (near) { sack(m, 0.05, -0.02, 0.2); m.bar([-0.78, 0.05, 0.72], [0.75, 0.05, 0.78], 0.09, 0.07, GREY); basket(m, -0.45, 0.28, 0.5, 0.17, 0.16, GOODS[seed % 5], seed); } return true;
    }
    case 67: { // varal de roupa
      const w = W / 2 - 0.12; for (const a of [-w, w]) { m.bar([a, 0, 0], [a * 1.03, 1.62, 0], 0.08, 0.08, OAK); m.bar([a * 1.03, 1.5, -0.2], [a * 1.03, 1.52, 0.2], 0.05, 0.05, OAK); }
      const y = (x: number) => 1.5 - 0.16 * Math.cos(x / w * 1.57); for (let i = 0; i < 6; i++) { const a = -w + i * w / 3, b = a + w / 3; m.bar([a, y(a), 0], [b, y(b), 0], 0.018, 0.018, ROPE, false); }
      for (let i = 0; i < 4; i++) { const x = -w + 0.22 + i * (2 * w - 0.3) / 4, l = 0.42 + r(i) * 0.12, h = 0.55 + r(i + 5) * 0.4, s = dyed(r(i + 9) < 0.45 ? LINEN : CLOTHS[Math.floor(r(i + 12) * 5)], r(i + 9) < 0.45 ? 1.2 : 1.5); sheet(m, near ? 9 : 2, near ? 5 : 1, (u, v) => { const px = x + l * u, k = 1 - v; return [px, y(px) - h * k, Math.sin(u * 15 + i * 2) * 0.03 * k + Math.sin(u * 5 + i) * 0.04 * k + 0.05 * k]; }, s); } return true;
    }
    case 68: { // galinheiro
      const w = W / 2 - 0.14; m.box(-w, 0.25, -0.34, w, 0.95, 0.3, wood(0.95), 1, ''); for (const a of [-w + 0.05, w - 0.05]) for (const b of [-0.3, 0.26]) m.bar([a, 0, b], [a, 0.26, b], 0.08, 0.08, DARK); m.box(-0.62, 0.36, 0.3, -0.3, 0.72, 0.32, plain(0.012, 0.01, 0.01), 0); m.bar([-0.46, 0.33, 0.32], [-0.46, 0.02, 0.48], 0.24, 0.03, GREY); for (let i = 0; i < 5; i++) m.box(0.02 + i * 0.14, 0.4, 0.3, 0.05 + i * 0.14, 0.85, 0.33, DARK, 1);
      const R: Skin = { t: TEX.shake, c: [0.62, 0.56, 0.5] }; m.quad([-w - 0.1, 0.9, 0.45], [w + 0.1, 0.9, 0.45], [w + 0.1, 1.28, -0.02], [-w - 0.1, 1.28, -0.02], R); m.quad([w + 0.1, 0.9, -0.48], [-w - 0.1, 0.9, -0.48], [-w - 0.1, 1.28, -0.02], [w + 0.1, 1.28, -0.02], R); m.bar([-w - 0.12, 1.29, -0.02], [w + 0.12, 1.29, -0.02], 0.1, 0.07, DARK); for (const e of [-1, 1]) m.quad([e * w, 0.93, 0.3 * e], [e * w, 0.93, -0.34 * e], [e * w, 1.26, -0.02], [e * w, 1.26, -0.02], wood(0.9));
      if (near) for (let i = 0; i < 2; i++) { const x = 0.25 + i * 0.4, z = 0.44 - i * 0.05, c = i ? plain(0.26, 0.09, 0.03) : plain(0.42, 0.38, 0.3); m.blob(x, 0.13, z, 0.1, 0.075, 0.07, c, 8, 5); m.blob(x + 0.09, 0.22, z, 0.035, 0.045, 0.035, c, 6, 4); m.blob(x + 0.09, 0.265, z, 0.022, 0.016, 0.008, plain(0.45, 0.03, 0.02), 5, 3); m.blob(x - 0.1, 0.18, z, 0.045, 0.06, 0.02, shade(c, 0.7), 5, 4); m.bar([x, 0.07, z], [x, 0, z], 0.012, 0.012, plain(0.4, 0.25, 0.05), false); } return true;
    }
    case 69: { const w = W / 2 - 0.15; for (const e of [-1, 1]) { m.bar([-w, 0.34, 0.22 * e], [w, 0.34, 0.22 * e], 0.07, 0.3, GREY); m.bar([w * 0.8 * e, 0, -0.24], [w * 0.8 * e, 0.22, 0.24], 0.12, 0.1, DARK); m.box(Math.min(w * e, (w - 0.07) * e), 0.16, -0.2, Math.max(w * e, (w - 0.07) * e), 0.5, 0.2, GREY, 2, ''); } m.box(-w, 0.14, -0.2, w, 0.2, 0.2, DARK, 0, ''); m.quad([-w + 0.06, 0.4, 0.19], [w - 0.06, 0.4, 0.19], [w - 0.06, 0.4, -0.19], [-w + 0.06, 0.4, -0.19], r(1) < 0.6 ? { ...plain(0.05, 0.08, 0.08), f: FLAG.water } : STRAW); return true; }
    case 70: { // meda de feno em volta do pau
      const s = { ...STRAW, c: [1.05, 0.9, 0.55] as RGB }, h = 1.7 + r(1) * 0.5; m.blob(0, 0.42, 0, 0.92, 0.66, 0.88, s, 12, 6, 0.05); m.blob(0.05, h * 0.5, -0.03, 0.72, h * 0.42, 0.7, s, 11, 6, 0.06); m.blob(0, h * 0.78, 0, 0.42, 0.42, 0.42, shade(s, 0.9), 9, 5, 0.07); m.bar([0, h, 0], [0.04, h + 0.4, 0], 0.06, 0.06, DARK);
      if (near) { for (let i = 0; i < 16; i++) { const a = i * 0.41 * 2.4, d = 0.85 + r(i) * 0.14; m.bar([Math.sin(a) * d, 0.03, Math.cos(a) * d], [Math.sin(a + 0.25) * (d + 0.14), 0.02, Math.cos(a + 0.25) * (d + 0.14)], 0.03, 0.02, STRAW, false); } m.bar([0.75, 0.05, 0.6], [0.45, 1.5, 0.35], 0.035, 0.035, OAK); for (const e of [-0.09, 0, 0.09]) m.bar([0.45 + e, 1.48, 0.35], [0.4 + e, 1.78, 0.3], 0.018, 0.018, IRON); } return true;
    }
    case 72: tent(m, W, seed, near); return true;
    case 73: wagon(m, seed, near); return true;
    case 83: { // telheiro do celeiro: água de palha encostada na parede, com carroça, lenha e feno embaixo
      const w = W / 2, d = D / 2, hi = 2.05, lo = 1.35, S: Skin = { t: TEX.thatch, c: [0.62, 0.6, 0.54] }, n = Math.max(2, Math.round(W / 2.4)); // a parede do celeiro fica atrás (−z)
      const uv = [0, 0, W + 0.4, 0, W + 0.4, D + 0.3, 0, D + 0.3] as const; m.quad([-w - 0.2, lo, d + 0.2], [w + 0.2, lo, d + 0.2], [w + 0.2, hi + 0.12, -d - 0.25], [-w - 0.2, hi + 0.12, -d - 0.25], S, uv); m.quad([w + 0.2, lo - 0.14, d + 0.2], [-w - 0.2, lo - 0.14, d + 0.2], [-w - 0.2, hi - 0.02, -d - 0.25], [w + 0.2, hi - 0.02, -d - 0.25], shade(S, 0.45)); m.quad([-w - 0.2, lo - 0.14, d + 0.2], [w + 0.2, lo - 0.14, d + 0.2], [w + 0.2, lo, d + 0.2], [-w - 0.2, lo, d + 0.2], shade(S, 0.8));
      for (const e of [-1, 1]) { const x = e * (w + 0.2), q: V3[] = [[x, lo - 0.14, d + 0.2], [x, lo - 0.14 + 0.62, -d - 0.25], [x, hi + 0.12, -d - 0.25], [x, lo, d + 0.2]]; if (e > 0) m.quad(q[0], q[1], q[2], q[3], shade(S, 0.75)); else m.quad(q[1], q[0], q[3], q[2], shade(S, 0.75)); }
      for (let i = 0; i <= n; i++) { const x = -w + 0.15 + (W - 0.3) * i / n; m.bar([x, 0, d - 0.12], [x, lo - 0.12, d - 0.12], 0.13, 0.13, OAK, false); m.bar([x, lo - 0.16, d + 0.1], [x, hi - 0.06, -d], 0.1, 0.1, OAK, false); if (near) { m.bar([x, lo - 0.5, d - 0.12], [x + (i < n ? 0.34 : -0.34), lo - 0.16, d - 0.12], 0.07, 0.07, OAK, false); m.box(x - 0.11, -0.05, d - 0.23, x + 0.11, 0.1, d - 0.01, GREY); } } m.bar([-w, lo - 0.16, d - 0.12], [w, lo - 0.16, d - 0.12], 0.12, 0.12, OAK);
      m.blob(-w + 1, 0.3, -d + 0.8, 0.85, 0.62, 0.7, STRAW, 9, 5, 0.08); m.blob(-w + 1.9, 0.18, -d + 0.7, 0.6, 0.42, 0.5, STRAW, 8, 4, 0.08); for (let j = 0; j < 4; j++) for (let i = 0; i < 6 - j; i++) { const z = -d + 0.35 + (i + j / 2) * 0.23, y = 0.12 + j * 0.2; m.bar([w - 1.1, y, z], [w - 0.15, y, z], 0.21, 0.21, wood(0.8 + r(i + j * 7) * 0.5)); } barrel(m, 0.2, -d + 0.45, 0, 0.26, 0.66); return true;
    }
    case 74: { // telheiro: água só, lenha e ferramentas embaixo
      const w = W / 2 - 0.12, d = D / 2 - 0.12; for (const a of [-w, 0, w]) { m.bar([a, 0, d], [a + 0.02, 1.3, d], 0.11, 0.11, OAK); m.bar([a, 0, -d], [a - 0.02, 1.85, -d], 0.11, 0.11, OAK); m.bar([a, 1.32, d + 0.1], [a, 1.88, -d - 0.06], 0.09, 0.09, DARK); }
      m.box(-w, 0, -d - 0.03, w, 1.75, -d + 0.02, wood(0.85), 1, ''); const R: Skin = { t: r(1) < 0.5 ? TEX.thatch : TEX.shake, c: [0.66, 0.6, 0.54] };
      m.quad([-w - 0.2, 1.32, d + 0.24], [w + 0.2, 1.32, d + 0.24], [w + 0.2, 1.98, -d - 0.16], [-w - 0.2, 1.98, -d - 0.16], R); m.quad([w + 0.2, 1.26, d + 0.22], [-w - 0.2, 1.26, d + 0.22], [-w - 0.2, 1.92, -d - 0.16], [w + 0.2, 1.92, -d - 0.16], shade(DARK, 0.6)); m.bar([-w - 0.2, 1.29, d + 0.24], [w + 0.2, 1.29, d + 0.24], 0.06, 0.1, R);
      for (let j = 0; j < 5; j++) for (let i = 0; i < 8 - j; i++) { const x = -w + 0.2 + i * 0.17 + j * 0.085, y = 0.09 + j * 0.15; m.bar([x, y, -d + 0.1], [x, y, -d + 0.62 + r(i + j) * 0.1], 0.155, 0.155, i % 2 ? wood(0.95) : wood(0.7)); }
      m.cyl(w - 0.45, 0.1, 0, 0.42, 0.24, 0.21, 9, wood(0.8), { top: wood(1.5) }); m.bar([w - 0.45, 0.42, 0.1], [w - 0.2, 0.85, 0.2], 0.035, 0.035, OAK); m.box(w - 0.56, 0.4, 0.06, w - 0.4, 0.52, 0.12, shade(IRON, 2)); return true;
    }
    case 76: for (let i = 0; i < 4; i++) { const a = i * 1.7 + r(1) * 6, q = i ? 0.12 + r(i) * 0.12 : 0.3 + r(2) * 0.1, d = i ? 0.3 : 0.06; m.blob(Math.sin(a) * d, q * 0.35, Math.cos(a) * d, q, q * 0.7, q * 0.85, shade(ROCK, 0.7 + r(i + 4) * 0.4), 7, 4, 0.13); } return true;
    case 77: { m.cyl(0, 0, 0, 0.36, 0.3, 0.24, 9, wood(0.7), { top: wood(1.7) }); for (let i = 0; i < 4; i++) { const a = i * 1.6 + r(i); m.bar([Math.sin(a) * 0.2, 0.1, Math.cos(a) * 0.2], [Math.sin(a) * 0.45, 0, Math.cos(a) * 0.45], 0.12, 0.1, wood(0.6)); } if (r(6) < 0.6) { m.bar([0.02, 0.36, 0], [0.3, 0.82, 0.1], 0.035, 0.035, OAK); m.box(-0.08, 0.34, -0.03, 0.09, 0.45, 0.03, shade(IRON, 2)); } if (near) for (let i = 0; i < 5; i++) { const a = i * 1.3 + 2, d = 0.38; m.bar([Math.sin(a) * d, 0.04, Math.cos(a) * d], [Math.sin(a) * d + 0.16 * r(i), 0.04, Math.cos(a) * d + 0.14], 0.07, 0.06, wood(1.2)); } return true; }
    case 78: { // sol de vime do Festival do Sol Ardente
      const R = 1.12, cy = 1.72, n = near ? 14 : 8, P = (a: number, b: number, q = R): V3 => [Math.sin(a) * Math.cos(b) * q, cy + Math.sin(b) * q, Math.cos(a) * Math.cos(b) * q], S: Skin = { t: TEX.thatch, c: [1.3, 0.95, 0.42] };
      for (const a of [-1, 1]) for (const b of [-1, 1]) m.bar([a * 1.2, 0, b * 1.2], [a * 0.45, 0.95, b * 0.45], 0.13, 0.13, OAK); for (const e of [-0.8, 0.8]) { m.bar([-1, 0.4, e], [1, 0.4, e], 0.09, 0.09, DARK); m.bar([e, 0.46, -1], [e, 0.46, 1], 0.09, 0.09, DARK); }
      m.blob(0, cy, 0, R * 0.86, R * 0.86, R * 0.86, shade(S, 0.55), 16, 10);
      for (let i = 0; i < n; i++) for (let j = 0; j < 10; j++) { const a = i / n * 6.2832, b0 = -1.5 + j * 0.3, b1 = b0 + 0.3; m.bar(P(a, b0), P(a, b1), 0.07, 0.06, S, false); }
      for (let j = 0; j < 7; j++) for (let i = 0; i < 16; i++) { const b = -1.15 + j * 0.383; m.bar(P(i / 16 * 6.2832, b, R * 1.02), P((i + 1) / 16 * 6.2832, b, R * 1.02), 0.05, 0.06, shade(S, 0.8), false); }
      for (let i = 0; i < 22; i++) { const b = Math.asin(1 - 2 * (i + 0.5) / 22), a = i * 2.4; if (b < -1) continue; m.bar(P(a, b, R), P(a, b, R * 1.36), 0.07, 0.07, shade(S, 1.1)); } for (const q of [1, -1]) templarSun((a, b, c, part, layer) => { if (part !== 'line' && part !== 'cheek') return; const on = ([u, v]: readonly [number, number]): V3 => { const y = v + 0.12, k = R * 1.1 + layer * 0.004; return [u * q, cy + y, Math.sqrt(Math.max(0, k * k - u * u - y * y)) * q]; }, C = on(c); m.quad(on(a), on(b), C, C, part === 'line' ? plain(0.022, 0.012, 0.005) : shade(S, 1.25)); }, R * 1.7, near ? 2 : 1);
      if (near) for (let i = 0; i < 9; i++) { const a = i * 0.7; m.bar([Math.sin(a) * 1.1, 0.06, Math.cos(a) * 1.1], [Math.sin(a + 0.5) * 0.6, 0.12, Math.cos(a + 0.5) * 0.6], 0.09, 0.09, wood(0.8)); } return true;
    }
    case 79: return field(m, box, seed, near); // roça: leiras com a planta da estação
    case 80: { const w = W / 2 - 0.1; m.bar([-w, 0.16, 0.05], [w, 0.2, -0.05], 0.36, 0.34, wood(0.65)); m.bar([w * 0.3, 0.25, 0], [w * 0.5, 0.6, 0.2], 0.1, 0.1, wood(0.6)); if (near) for (let i = 0; i < 4; i++) m.blob(-w * 0.6 + i * 0.3, 0.34, 0.03, 0.15, 0.04, 0.11, plain(0.06, 0.1, 0.03), 7, 3, 0.2); return true; }
    case 81: pot(m, -0.18, 0.1, 0, 0.2, 0.5, shade(CLAY, 0.8 + r(1) * 0.4)); pot(m, 0.22, 0.14, 0, 0.15, 0.34, shade(CLAY, 0.7 + r(2) * 0.6)); if (r(3) < 0.6) pot(m, 0.1, -0.22, 0, 0.18, 0.42, shade(CLAY, 0.6 + r(4) * 0.4)); if (near && r(5) < 0.5) m.blob(-0.18, 0.62, 0.1, 0.2, 0.17, 0.2, LEAF, 7, 4, 0.25); return true;
  }
  return false;
}

/** Plantação num retângulo `box`: trigo, repolho, abóbora ou feijão em estacas. O referencial já está no centro. */
function field(m: Mesher, box: { w: number; h: number }, seed: number, near: boolean) {
  const kind = Math.floor(roll(seed, 1) * 4), w = box.w / 2 - 0.35, d = box.h / 2 - 0.35, rows = Math.max(1, Math.round(box.h / 0.92));
  m.face = FACE.fixed;
  /** Folha larga caída para fora, a partir do pé. */
  const leaf = (x: number, z: number, y: number, a: number, r: number, up: number, c: Skin) => { const p = (t: number, q: number, h: number): V3 => [x + Math.sin(a + t) * q, y + h, z + Math.cos(a + t) * q], q = [p(0, r * 0.12, 0), p(0.45, r * 0.7, up), p(0, r, up * 0.55), p(-0.45, r * 0.7, up)] as const; m.quad(q[0], q[1], q[2], q[3], c); m.quad(q[1], q[0], q[3], q[2], shade(c, 0.6)); };
  for (let j = 0; j < rows; j++) {
    const z = -d + j * 2 * d / Math.max(1, rows - 1), step = near ? 1 : 3, L = near ? 0.55 : 1.8, n = Math.ceil(2 * w / L);
    // leira de terra: lombada torta, mais larga aqui, mais baixa ali
    const at = (i: number, e: number): V3 => { const q = roll(i + 3, j + seed), end = i === 0 || i === n; return [-w + 2 * w * i / n + (q - 0.5) * 0.1, e || end ? 0 : 0.11 + q * 0.07, z + e * (0.25 + 0.09 * roll(i, j + e + seed)) + (q - 0.5) * 0.1]; };
    for (let i = 0; i < n; i++) { m.quad(at(i, 1), at(i + 1, 1), at(i + 1, 0), at(i, 0), BED); m.quad(at(i + 1, -1), at(i, -1), at(i, 0), at(i + 1, 0), BED); }
    if (!near && kind) continue;
    for (let x = -w + 0.12, i = 0; x < w; x += (kind ? 0.44 : 0.17) * step, i++) {
      const v = roll(seed + i, j * 7), z1 = z + (v - 0.5) * 0.16;
      if (v < 0.06) continue;
      if (kind === 0) { // trigo
        const h = 0.55 + v * 0.28, lean = (roll(i, seed + j) - 0.3) * 0.22, s = shade({ ...STRAW, t: TEX.plain, c: [0.34, 0.26, 0.09] }, 0.7 + v * 0.6);
        for (const e of [-1, 1]) { const q = 0.07 * step; m.quad([x - q, 0.02, z1 + e * 0.04], [x + q, 0.02, z1 - e * 0.04], [x + q * 0.7 + lean, h, z1 - e * 0.05], [x - q * 0.7 + lean, h, z1 + e * 0.05], s, undefined, 0.35, 0.35, 1.25, 1.25); m.quad([x + q, 0.02, z1 - e * 0.04], [x - q, 0.02, z1 + e * 0.04], [x - q * 0.7 + lean, h, z1 + e * 0.05], [x + q * 0.7 + lean, h, z1 - e * 0.05], s, undefined, 0.35, 0.35, 1.25, 1.25); }
      } else if (kind === 1) { // repolho
        const c = plain(0.075 + v * 0.03, 0.125 + v * 0.03, 0.055); m.blob(x, 0.2, z1, 0.09, 0.08, 0.09, shade(c, 1.25), 6, 4); for (let q = 0; q < 6; q++) leaf(x, z1, 0.13, q * 1.05 + v * 5, 0.22 + 0.05 * roll(q, i), 0.12, shade(c, 0.75 + roll(q, i + 5) * 0.5));
      } else if (kind === 2) { // abóbora no meio da rama
        if (v > 0.68) m.blob(x, 0.19, z1 + 0.05, 0.11 + v * 0.05, 0.09 + v * 0.03, 0.11 + v * 0.05, plain(0.3 + v * 0.06, 0.115, 0.025), 8, 4, 0.05);
        for (let q = 0; q < 6; q++) { const a = q * 1.05 + v * 6, o = 0.1 + 0.2 * roll(q, i + j); leaf(x + Math.sin(a) * o, z1 + Math.cos(a) * o, 0.1 + 0.08 * roll(i, q), a * 1.7, 0.2, 0.07, shade(LEAF, 0.45 + roll(q, i + 5) * 0.5)); }
      }
      else { m.bar([x - 0.09, 0, z1], [x + 0.02, 1, z1 + 0.03], 0.025, 0.025, GREY, false); for (let q = 0; q < 9; q++) leaf(x - 0.06 + q * 0.011, z1 + 0.01, 0.12 + q * 0.095, q * 2.4 + v * 6, 0.2 - q * 0.008 + 0.05 * roll(q, i), 0.04, shade(LEAF, 0.4 + roll(q, i + j) * 0.55)); }
    }
  }
  return true;
}
