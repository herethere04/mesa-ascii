import type { Mesher, RGB, Skin, V3 } from './mesh';
import { TEX } from './mesh';

// Pano: toldos, tendas, lonas e roupa no varal. A forma é uma folha lisa, com a luz correndo pelas dobras; a trama, as
// listras tingidas à mão, costuras, remendos, manchas e a barra desfiada são do material (material.ts, `lay == 14`).

/** Tecido tingido da cor `c`; `k` clareia. */
export const dyed = (c: RGB, k = 1): Skin => ({ t: TEX.cloth, c: [c[0] * k, c[1] * k, c[2] * k] });
/** Linho cru, encardido. */
export const LINEN: RGB = [0.205, 0.175, 0.125];

/**
 * Folha de `nu` × `nv` pedaços: `at(u, v)` leva cada ponto (0 a 1) ao lugar, com a barra de baixo em v = 0.
 * `stripe` = largura das listras em metros (0 = lisa). `loop`: fecha em volta (sem borda dos lados).
 */
export function sheet(m: Mesher, nu: number, nv: number, at: (u: number, v: number) => V3, s: Skin, stripe = 0, loop = false) {
  const len = (n: number, p: (t: number) => V3) => { let L = 0, a = p(0); for (let i = 1; i <= n; i++) { const b = p(i / n); L += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); a = b; } return L; };
  // na volta fechada, número inteiro de pares de listras
  let U = len(nu, (t) => at(t, 0)); const V = len(nv, (t) => at(0.5, t));
  if (loop && stripe) U = Math.max(2, Math.round(U / stripe / 2) * 2) * stripe;
  const eave = m.eave, e = 0.012, side: number[][] = [];
  m.eave = stripe; m.clip = [loop ? -120 : 0, 0, loop ? 120 : U, V];
  for (const q of [1, -1]) {
    const id: number[] = side[side.length] = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, w = Math.min(0.97, Math.max(0.03, v)), p = at(u, v), a = at(u + e, w), b = at(u - e, w), c = at(u, w + e), d = at(u, w - e);
      const x = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], y = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
      const n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = (Math.hypot(n[0], n[1], n[2]) || 1) * q;
      id.push(m.vert(p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l, u * U, v * V, s, q > 0 ? 1 : 0.72));
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = id[j * (nu + 1) + i], b = a + 1, d = a + nu + 1, c = d + 1;
      if (q > 0) { m.tri(a, b, c); m.tri(a, c, d); } else { m.tri(b, a, d); m.tri(b, d, c); }
    }
  }
  m.eave = eave; m.unclip();
}
