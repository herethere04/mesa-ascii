import { eaveAt, type Look, Plane, roll, type Run } from './facade';
import { ALONG, FACE, type Mesher, OUT, type RGB, shade, type Skin, TEX, type V3 } from './mesh';
import type { House } from '../../rust/town';

// O que enfeita a porta: alpendre de duas águas, lanterna de ferro, placa pendurada e, na mansão, estandartes.
// Tudo some junto com o telhado quando a casa abre.

const IRON: Skin = { t: TEX.plain, c: [0.05, 0.05, 0.055] }, FLAME: Skin = { t: TEX.plain, c: [1, 0.55, 0.16], e: 0.5 }, GOLD: Skin = { t: TEX.plain, c: [0.5, 0.33, 0.08] };
const HAS: Record<string, number> = { casa: 0.6, eleL: 0.6, casarao: 0.7, geminada: 0.3, estalagem: 1, solar: 1, funeraria: 1, mansao: 1 };
const BOARDS: RGB[] = [[0.3, 0.07, 0.05], [0.06, 0.13, 0.24], [0.08, 0.17, 0.09], [0.32, 0.22, 0.08]];

function lantern(m: Mesher, P: Plane, s: number, y: number, near: boolean) {
  m.bar(P.p(s, y + 0.3, 0), P.p(s, y + 0.3, 0.24), 0.035, 0.035, IRON, false);
  const c = P.p(s, y, 0.22); m.cyl(c[0], c[2], y, y + 0.2, 0.06, 0.08, 4, FLAME, { smooth: false }); m.cyl(c[0], c[2], y + 0.2, y + 0.3, 0.12, 0.02, 4, IRON, { smooth: false });
  if (near) { m.cyl(c[0], c[2], y - 0.03, y, 0.075, 0.075, 4, IRON, { smooth: false }); for (const a of [-1, 1]) for (const b of [-1, 1]) m.bar([c[0] + a * 0.045, y, c[2] + b * 0.045], [c[0] + a * 0.06, y + 0.2, c[2] + b * 0.06], 0.014, 0.014, IRON, false); }
}

/** Placa de madeira pendurada de um braço de ferro, com o desenho do ofício. */
function sign(m: Mesher, h: House, P: Plane, s: number, y: number, wood: Skin) {
  const kind = h.kind === 'estalagem' ? 0 : h.kind === 'funeraria' ? 1 : 2 + Math.floor(roll(h.seed, 63) * 3), c = kind === 0 ? BOARDS[1] : BOARDS[Math.floor(roll(h.seed, 64) * 4)], back: Skin = { t: TEX.plain, c };
  m.bar(P.p(s, y + 0.62, 0), P.p(s, y + 0.62, 0.85), 0.05, 0.05, IRON, false); m.bar(P.p(s, y + 0.34, 0), P.p(s, y + 0.62, 0.34), 0.035, 0.035, IRON, false);
  for (const o of [0.24, 0.74]) m.bar(P.p(s, y + 0.46, o), P.p(s, y + 0.62, o), 0.02, 0.02, IRON, false);
  m.bar(P.p(s, y + 0.23, 0.18), P.p(s, y + 0.23, 0.8), 0.045, 0.46, wood);
  for (const q of [-1, 1]) {
    const at = (u: number, v: number, e = 0): V3 => P.p(s + q * (0.026 + e), y + 0.23 + v, 0.49 + u), quad = (a: V3, b: V3, d: V3, e: V3, k: Skin) => { m.quad(a, b, d, e, k); m.quad(b, a, e, d, k); };
    quad(at(-0.27, -0.19), at(0.27, -0.19), at(0.27, 0.19), at(-0.27, 0.19), back);
    const poly = (pts: [number, number][]) => { for (let i = 1; i + 1 < pts.length; i++) quad(at(...pts[0], 0.004), at(...pts[i], 0.004), at(...pts[i + 1], 0.004), at(...pts[i + 1], 0.004), GOLD); };
    if (kind === 0) poly([[0, 0.16], [0.1, -0.02], [0.08, -0.12], [0, -0.16], [-0.08, -0.12], [-0.1, -0.02]]); // gota
    else if (kind === 1) poly([[-0.2, 0.04], [-0.12, 0.09], [0.2, 0.05], [0.2, -0.05], [-0.12, -0.09], [-0.2, -0.04]]); // caixão
    else if (kind === 2) { poly([[-0.1, 0.12], [0.06, 0.12], [0.05, -0.13], [-0.09, -0.13]]); poly([[0.07, 0.07], [0.15, 0.07], [0.15, 0.04], [0.07, 0.04]]); poly([[0.12, 0.04], [0.15, 0.04], [0.15, -0.06], [0.12, -0.06]]); poly([[0.05, -0.05], [0.15, -0.05], [0.15, -0.08], [0.05, -0.08]]); } // caneca
    else if (kind === 3) { poly([[-0.03, 0.16], [0.03, 0.16], [0.03, -0.14], [-0.03, -0.14]]); poly([[-0.14, 0.06], [0.14, 0.06], [0.12, 0.15], [-0.12, 0.15]]); } // martelo
    else { poly([[-0.17, 0.05], [0, 0.1], [0.17, 0.05], [0.13, -0.12], [-0.13, -0.12]]); } // pão
  }
}

/** Estandarte vermelho com o sol dourado. */
function banner(m: Mesher, P: Plane, s: number, y: number, k = 1) {
  const cloth: Skin = { t: TEX.plain, c: [0.2, 0.014, 0.016] }, w = 0.32 * k, H = 1.5 * k, o = 0.12;
  m.bar(P.p(s - w - 0.1, y, o), P.p(s + w + 0.1, y, o), 0.05, 0.05, GOLD, false);
  m.quad(P.p(s - w, y - H, o + 0.03), P.p(s, y - H - 0.22, o), P.p(s, y, o), P.p(s - w, y, o), cloth); m.quad(P.p(s, y - H - 0.22, o), P.p(s + w, y - H, o + 0.03), P.p(s + w, y, o), P.p(s, y, o), cloth);
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832, c = y - H * 0.48, q = (t: number, r: number): V3 => P.p(s + Math.sin(t) * r * k, c + Math.cos(t) * r * k, o + 0.035); m.quad(q(a + 0.7854, 0.11), q(a, 0.11), P.p(s, c, o + 0.035), P.p(s, c, o + 0.035), GOLD); m.quad(q(a + 0.65, 0.12), q(a + 0.39, 0.23), q(a + 0.13, 0.12), q(a + 0.13, 0.12), GOLD); }
}

/** Poste com a placa pendurada, na calçada em frente à porta. */
export function signpost(m: Mesher, h: House, L: Look) {
  const [ox, oz] = OUT[h.side], [ux, uz] = ALONG[h.side], x = h.x + h.door.x + 0.5 + ox * 4.2 + ux * 2.4, z = h.y + h.door.y + 0.5 + oz * 4.2 + uz * 2.4, P = new Plane(m, x, z, h.side);
  m.box(x - 0.16, -0.05, z - 0.16, x + 0.16, 0.16, z + 0.16, L.stone); m.bar([x, 0, z], [x, 2.7, z], 0.14, 0.14, L.beam, false); m.cyl(x, z, 2.7, 2.86, 0.12, 0.02, 4, L.beam, { smooth: false });
  sign(m, h, P, 0, 1.85, shade(L.beam, 1.4)); lantern(m, P, 0, 1.5, true);
}

export function porch(m: Mesher, h: House, L: Look, r: Run, P: Plane, a: number, b: number, top: number, i: number, near: boolean) {
  const main = r.cells[i].x === h.door.x && r.cells[i].y === h.door.y || i > 0 && r.cells[i - 1]?.x === h.door.x && r.cells[i - 1]?.y === h.door.y || r.cells[i + 1]?.x === h.door.x && r.cells[i + 1]?.y === h.door.y;
  if (!main || !(h.kind in HAS)) return;
  const face = m.face, eave = m.eave, soft = m.soft, mid = (a + b) / 2, w = (b - a) / 2 + 0.3, high = eaveAt(h, r.cells[i].x + 0.5, r.cells[i].y + 0.5), rich = h.kind === 'mansao' || h.kind === 'estalagem' || h.kind === 'solar', y = top + 0.16, D = rich ? 1 : 0.78, up = 0.42 + w * 0.22, wood = L.beam;
  m.face = FACE.roof; m.eave = 99; m.soft = false;
  if (high > y + up + 0.05 && roll(h.seed, 61) < HAS[h.kind]) {
    for (const q of [-1, 1]) {
      m.bar(P.p(mid + q * w, 0, D), P.p(mid + q * w, y, D), 0.11, 0.11, wood, false); m.bar(P.p(mid + q * w, y, 0), P.p(mid + q * w, y, D + 0.08), 0.1, 0.11, wood);
      if (near) { m.bar(P.p(mid + q * w, y - 0.36, D), P.p(mid + q * (w - 0.3), y - 0.02, D), 0.07, 0.07, wood, false); m.bar(P.p(mid + q * w, y - 0.34, D), P.p(mid + q * w, y - 0.02, D - 0.32), 0.07, 0.07, wood, false); const f = P.p(mid + q * w, 0, D); m.box(f[0] - 0.1, -0.05, f[2] - 0.1, f[0] + 0.1, 0.12, f[2] + 0.1, L.stone); }
      // duas águas, por cima e por baixo
      const e = P.p(mid + q * (w + 0.18), y - 0.08, D + 0.18), f = P.p(mid + q * (w + 0.18), y - 0.08, 0), g = P.p(mid, y + up, 0), k = P.p(mid, y + up, D + 0.18), l = Math.hypot(w + 0.18, up + 0.08), uv = [0, l, D + 0.18, l, D + 0.18, 0, 0, 0] as const;
      if (q > 0) { m.quad(e, f, g, k, L.roof, uv); m.quad(f, e, k, g, shade(wood, 0.6)); } else { m.quad(f, e, k, g, L.roof, uv); m.quad(e, f, g, k, shade(wood, 0.6)); }
      m.bar(e, P.p(mid, y + up, D + 0.18), 0.06, 0.12, wood, false);
    }
    m.bar(P.p(mid - w, y, D), P.p(mid + w, y, D), 0.11, 0.12, wood); m.quad(P.p(mid - w, y, D), P.p(mid + w, y, D), P.p(mid, y + up - 0.06, D), P.p(mid, y + up - 0.06, D), L.high);
    lantern(m, P, mid + w + 0.02, y - 0.5, near);
  } else lantern(m, P, b + 0.24, Math.min(top + 0.05, high - 0.5), near);
  if (high > 2.6 && (h.kind === 'estalagem' || h.kind === 'funeraria' || (h.kind === 'casarao' || h.kind === 'geminada') && roll(h.seed, 62) < 0.4)) sign(m, h, P, mid + (mid + w + 0.75 < r.len ? w + 0.55 : -w - 0.55), 1.62, shade(wood, 1.4));
  if (h.kind === 'mansao') { for (const q of [-1, 1]) banner(m, P, mid + q * (w + 1.15), 3.9, 1.25); }
  m.face = face; m.eave = eave; m.soft = soft;
}
