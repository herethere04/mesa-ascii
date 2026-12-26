import * as THREE from 'three';
import { FIRE_SIZE, type FireStyle } from '../fogo';

// Construtor de malhas da cidade: tudo (paredes, telhados, móveis, paliçada) vai para poucas malhas
// grandes com um material só, em coordenadas do mundo. Cada vértice diz qual textura usa, a cor que a
// multiplica, de que construção é e como se comporta quando ela é aberta (ver material.ts).

/** Camadas de textura (material.ts carrega nesta ordem). */
export const TEX = { plaster: 0, planks: 1, stone: 2, shake: 3, slate: 4, thatch: 5, ashlar: 6, tile: 7, floor: 8, flags: 9, mud: 11, /** tecido (pano.ts) */ cloth: 14, plain: 15 } as const;

/** O que acontece com a peça quando a construção dela está aberta. 0 a 3: parede externa daquele lado. */
export const FACE = { roof: 4, inner: 5, door: 6, fixed: 7, trim: 8 } as const;
/** Marcas do vértice. */
export const FLAG = { floor: 1, glass: 2, water: 4, stained: 8, solid: 16, /** cantaria lisa, de junta fina */ fine: 32, /** mármore em xadrez */ check: 64 } as const;

export type V3 = readonly [number, number, number];
export type RGB = readonly [number, number, number];
export interface Skin { t: number; c: RGB; /** luz própria, 0 a 1 */ e?: number; f?: number }

export const shade = (s: Skin, k: number): Skin => ({ ...s, c: [s.c[0] * k, s.c[1] * k, s.c[2] * k] });

/** Direção de fora de cada lado: 0 sul (+z), 1 leste, 2 norte, 3 oeste. */
export const OUT: readonly (readonly [number, number])[] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
/** Direção "para a direita" de quem olha o lado por fora. */
export const ALONG: readonly (readonly [number, number])[] = [[1, 0], [0, -1], [-1, 0], [0, 1]];

type UV8 = [number, number, number, number, number, number, number, number];
/** Cantos de cada face de um bloco, vistos de fora: +z −z +x −x topo base; e a face vizinha de cada lado. */
const HEX = [[4, 5, 7, 6], [1, 0, 2, 3], [5, 1, 3, 7], [0, 4, 6, 2], [6, 7, 3, 2], [0, 1, 5, 4]];
const SIDE = HEX.map((c, f) => c.map((a, i) => HEX.findIndex((d, g) => g !== f && d.includes(a) && d.includes(c[(i + 1) & 3]))));
const OPEN = [-120, -120, 120, 120] as const;

export class Mesher {
  /** Peças de perto: quinas gastas em vez de arestas vivas. */
  soft = false;
  /** Retângulo (uv) fora do qual a superfície não existe: dá o contorno irregular nas quinas e beiras. */
  clip: readonly number[] = OPEN;
  private cut = new Int16Array(4 * 4096);
  n = 0; k = 0;
  private pos = new Float32Array(3 * 4096);
  private nor = new Int8Array(4 * 4096);
  private uv = new Int16Array(2 * 4096);
  private tint = new Uint8Array(4 * 4096);
  private info = new Uint8Array(4 * 4096);
  private own = new Int16Array(2 * 4096);
  private idx = new Uint32Array(6 * 4096);
  /** Luz apagada: chamas e lanternas saem escuras. */
  unlit = false;
  house = -1; eave = 0; face: number = FACE.fixed; rnd = 0;
  // origem e giro das peças montadas no próprio referencial
  private ox = 0; private oy = 0; private oz = 0; private cs = 1; private sn = 0;

  /** Referencial das próximas peças: canto no mundo e giro em torno de y. */
  frame(x = 0, y = 0, z = 0, rot = 0) { this.ox = x; this.oy = y; this.oz = z; this.cs = Math.cos(rot); this.sn = Math.sin(rot); return this; }

  private grow(v: number, i: number) {
    const cap = this.pos.length / 3;
    if (this.n + v > cap) {
      const to = Math.max(cap * 2, this.n + v);
      const up = <T extends Float32Array | Int8Array | Int16Array | Uint8Array>(a: T, s: number): T => { const b = new (a.constructor as new (n: number) => T)(to * s); b.set(a as never); return b; };
      this.pos = up(this.pos, 3); this.nor = up(this.nor, 4); this.uv = up(this.uv, 2); this.tint = up(this.tint, 4); this.info = up(this.info, 4); this.own = up(this.own, 2); this.cut = up(this.cut, 4);
    }
    if (this.k + i > this.idx.length) { const b = new Uint32Array(Math.max(this.idx.length * 2, this.k + i)); b.set(this.idx); this.idx = b; }
  }

  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, s: Skin, k = 1) {
    this.grow(1, 0);
    const n = this.n++, { cs, sn } = this;
    this.pos[n * 3] = this.ox + x * cs + z * sn; this.pos[n * 3 + 1] = this.oy + y; this.pos[n * 3 + 2] = this.oz - x * sn + z * cs;
    this.nor[n * 4] = (nx * cs + nz * sn) * 127; this.nor[n * 4 + 1] = ny * 127; this.nor[n * 4 + 2] = (nz * cs - nx * sn) * 127;
    this.uv[n * 2] = u * 256; this.uv[n * 2 + 1] = v * 256;
    const out = this.unlit && (s.e ?? 0) > 0.3, c = (q: number) => Math.min(255, Math.max(0, q * k * (out ? 14 : 160)));
    this.tint[n * 4] = c(s.c[0]); this.tint[n * 4 + 1] = c(s.c[1]); this.tint[n * 4 + 2] = c(s.c[2]); this.tint[n * 4 + 3] = out ? 0 : (s.e ?? 0) * 255;
    this.info[n * 4] = s.t; this.info[n * 4 + 1] = this.face; this.info[n * 4 + 2] = s.f ?? 0; this.info[n * 4 + 3] = this.rnd;
    this.own[n * 2] = this.house; this.own[n * 2 + 1] = this.eave * 100;
    for (let i = 0; i < 4; i++) this.cut[n * 4 + i] = this.clip[i] * 256;
    return n;
  }
  /** Chamas das peças, já no mundo (fogo.ts). */
  readonly fires: number[] = [];
  /** Chama com a base em (x, y, z): meia largura, altura, estilo (0 vela, 1 tocha, 2 fogueira) e avanço para a câmera (dentro de vidro). */
  fire(x: number, y: number, z: number, w: number, h: number, style: FireStyle, out = 0) {
    if (!this.unlit) this.fires.push(this.ox + x * this.cs + z * this.sn, this.oy + y, this.oz - x * this.sn + z * this.cs, w, h, style, this.house >= 0 && this.face !== FACE.fixed ? this.house : -1, out);
  }
  /** Onde a próxima peça começa (para `fit`). */
  mark() { return [this.n, this.fires.length] as const; }
  /** Abaixa o que foi montado desde `from` para caber entre `y0` e `top`: nenhum móvel atravessa o teto. */
  fit(from: readonly [number, number], y0: number, top: number) {
    let hi = y0;
    for (let i = from[0]; i < this.n; i++) hi = Math.max(hi, this.pos[i * 3 + 1]);
    if (hi <= top || top <= y0) return;
    const k = (top - y0) / (hi - y0);
    for (let i = from[0]; i < this.n; i++) if (this.pos[i * 3 + 1] > y0) this.pos[i * 3 + 1] = y0 + (this.pos[i * 3 + 1] - y0) * k;
    for (let i = from[1]; i < this.fires.length; i += FIRE_SIZE) { this.fires[i + 1] = y0 + (this.fires[i + 1] - y0) * k; this.fires[i + 4] *= k; }
  }
  /** Volta ao normal: sem contorno. */
  unclip() { this.clip = OPEN; }
  tri(a: number, b: number, c: number) { this.grow(0, 3); this.idx[this.k++] = a; this.idx[this.k++] = b; this.idx[this.k++] = c; }

  /** Quadrilátero (sentido anti-horário visto de frente). `uv`: canto de `a` e direções medidas nos lados. */
  quad(a: V3, b: V3, c: V3, d: V3, s: Skin, uvs?: readonly [number, number, number, number, number, number, number, number], ka = 1, kb = 1, kc = kb, kd = ka) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) { const wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2]; nx = uy * wz - uz * wy; ny = uz * wx - ux * wz; nz = ux * wy - uy * wx; l = Math.hypot(nx, ny, nz) || 1; }
    nx /= l; ny /= l; nz /= l;
    const U = Math.hypot(ux, uy, uz), V = Math.hypot(vx, vy, vz);
    const q = uvs ?? [0, V, U, V, U, 0, 0, 0];
    const i = this.vert(a[0], a[1], a[2], nx, ny, nz, q[0], q[1], s, ka);
    this.vert(b[0], b[1], b[2], nx, ny, nz, q[2], q[3], s, kb);
    this.vert(c[0], c[1], c[2], nx, ny, nz, q[4], q[5], s, kc);
    this.vert(d[0], d[1], d[2], nx, ny, nz, q[6], q[7], s, kd);
    this.tri(i, i + 1, i + 2); this.tri(i, i + 2, i + 3);
  }

  /**
   * Caixa alinhada ao referencial. `grain`: eixo do veio (0 x, 1 y, 2 z). `skip`: faces que não aparecem
   * (letras n s l o t b = −z +z +x −x topo base).
   */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, s: Skin, grain: 0 | 1 | 2 = 1, skip = 'b') {
    const ph = (x0 * 3.7 + z0 * 5.3 + y0 * 2.1) % 3, w = x1 - x0, h = y1 - y0, d = z1 - z0;
    // o veio corre em v; com `turn`, u e v trocam
    const uv = (U: number, V: number, turn: boolean): [number, number, number, number, number, number, number, number] =>
      turn ? [ph, 0, ph, U, ph + V, U, ph + V, 0] : [ph, V, ph + U, V, ph + U, 0, ph, 0];
    const L = s.t === TEX.planks || s.t === TEX.floor;
    const g = L && grain === 0, gz = L && grain === 2;
    this.hexa([[x0, y0, z0], [x1, y0, z0], [x0, y1, z0], [x1, y1, z0], [x0, y0, z1], [x1, y0, z1], [x0, y1, z1], [x1, y1, z1]], [
      skip.includes('s') ? null : uv(w, h, g), skip.includes('n') ? null : uv(w, h, g), skip.includes('l') ? null : uv(d, h, gz),
      skip.includes('o') ? null : uv(d, h, gz), skip.includes('t') ? null : uv(w, d, g), skip.includes('b') ? null : uv(w, d, g)], s, Math.min(w, h, d));
  }

  /**
   * Bloco de oito cantos (x + 2y + 4z), uma lista de uv por face na ordem s n l o t b (nulo = não aparece).
   * Com `soft`, nada sai de esquadro perfeito: quinas chanfradas, sombreadas como arredondadas, e cantos
   * levemente fora do lugar.
   */
  hexa(P: V3[], uvs: (UV8 | null)[], s: Skin, thin: number) {
    const flat = () => uvs.forEach((q, f) => { if (q) { const c = HEX[f]; this.quad(P[c[0]], P[c[1]], P[c[2]], P[c[3]], s, q); } });
    if (!this.soft || thin < 0.028 || (s.f ?? 0) & 7) { flat(); return; }
    const j = Math.min(0.02, thin * 0.1), wob = (v: number) => { const q = Math.sin(v) * 43758.5453; return (q - Math.floor(q) - 0.5) * 2 * j; };
    P = P.map(([x, y, z]) => { const k = (x + this.ox) * 12.9898 + (y + this.oy) * 78.233 + (z + this.oz) * 37.719; return [x + wob(k), y + wob(k + 1.7), z + wob(k + 3.1)]; });
    if (thin < 0.082) { flat(); return; } // miúdo: o chanfro não apareceria
    const b = Math.min(0.045, thin * 0.24), at: number[][] = [];
    const N: number[][] = HEX.map((c) => {
      const p = P[c[0]], q = P[c[2]], r = P[c[1]], t = P[c[3]], ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = t[0] - r[0], vy = t[1] - r[1], vz = t[2] - r[2];
      const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(n[0], n[1], n[2]) || 1;
      return [n[0] / l, n[1] / l, n[2] / l];
    });
    HEX.forEach((c, f) => {
      const q = uvs[f];
      at[f] = [];
      if (!q) return;
      for (let i = 0; i < 4; i++) {
        const h = (i + 3) & 3, k = (i + 1) & 3, p = P[c[i]];
        let [x, y, z] = p, u = q[i * 2], v = q[i * 2 + 1], [nx, ny, nz] = N[f];
        // recua do lado vizinho que existe; a normal tomba para ele
        for (const [side, to] of [[SIDE[f][i], h], [SIDE[f][h], k]]) {
          if (!uvs[side]) continue;
          const o = P[c[to]], dx = o[0] - p[0], dy = o[1] - p[1], dz = o[2] - p[2], e = b / (Math.hypot(dx, dy, dz) || 1);
          x += dx * e; y += dy * e; z += dz * e; u += (q[to * 2] - q[i * 2]) * e; v += (q[to * 2 + 1] - q[i * 2 + 1]) * e;
          nx += N[side][0] * 0.42; ny += N[side][1] * 0.42; nz += N[side][2] * 0.42;
        }
        const l = Math.hypot(nx, ny, nz);
        at[f][c[i]] = this.vert(x, y, z, nx / l, ny / l, nz / l, u, v, s);
      }
      this.tri(at[f][c[0]], at[f][c[1]], at[f][c[2]]); this.tri(at[f][c[0]], at[f][c[2]], at[f][c[3]]);
    });
    HEX.forEach((c, f) => {
      if (!uvs[f]) return;
      for (let i = 0; i < 4; i++) {
        const g = SIDE[f][i], a = c[i], e = c[(i + 1) & 3];
        if (g < f || !uvs[g]) continue;
        this.tri(at[f][e], at[f][a], at[g][a]); this.tri(at[f][e], at[g][a], at[g][e]);
      }
    });
    for (let k = 0; k < 8; k++) {
      const X = k & 1 ? 2 : 3, Y = k & 2 ? 4 : 5, Z = k & 4 ? 0 : 1;
      if (!uvs[X] || !uvs[Y] || !uvs[Z]) continue;
      // sentido: três eixos diretos quando o número de lados negativos é par
      if (((k & 1) + (k >> 1 & 1) + (k >> 2 & 1)) & 1) this.tri(at[X][k], at[Y][k], at[Z][k]); else this.tri(at[X][k], at[Z][k], at[Y][k]);
    }
  }

  /** Barra de `a` a `b` com seção `w`×`h` (h na vertical quando a barra é deitada). */
  bar(a: V3, b: V3, w: number, h: number, s: Skin, ends = true) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1;
    const f = [dx / l, dy / l, dz / l], up = Math.abs(f[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
    let r = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]];
    const rl = Math.hypot(r[0], r[1], r[2]); r = r.map((q) => q / rl * w / 2);
    const t = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]].map((q) => q / (w / 2) * h / 2);
    const p = (e: V3, i: number, j: number): V3 => [e[0] + r[0] * i + t[0] * j, e[1] + r[1] * i + t[1] * j, e[2] + r[2] * i + t[2] * j];
    const ph = (a[0] * 3.1 + a[2] * 4.7) % 3;
    const len = (c: number): UV8 => [ph, l, ph + c, l, ph + c, 0, ph, 0], turn = (c: number): UV8 => [ph, l, ph, 0, ph + c, 0, ph + c, l];
    const end: UV8 | null = ends ? [0, h, w, h, w, 0, 0, 0] : null;
    // eixo z do bloco = de `b` para `a`
    this.hexa([p(b, -1, -1), p(b, 1, -1), p(b, -1, 1), p(b, 1, 1), p(a, -1, -1), p(a, 1, -1), p(a, -1, 1), p(a, 1, 1)],
      [end, end, turn(h), [ph, 0, ph, l, ph + h, l, ph + h, 0], len(w), [ph, 0, ph + w, 0, ph + w, l, ph, l]], s, Math.min(w, h, l));
  }

  /** Tronco de cone em pé, com `n` lados (r1 = 0 fecha em ponta). */
  cyl(x: number, z: number, y0: number, y1: number, r0: number, r1: number, n: number, s: Skin, o: { top?: Skin | null; turn?: number; smooth?: boolean; k0?: number } = {}) {
    const turn = o.turn ?? 0, smooth = o.smooth ?? n > 6, slope = (r0 - r1) / Math.max(1e-3, Math.hypot(y1 - y0, r0 - r1)), flat = Math.sqrt(Math.max(0, 1 - slope * slope));
    const H = Math.hypot(y1 - y0, r0 - r1), per = 2 * Math.PI * Math.max(r0, r1) / n;
    for (let i = 0; i < n; i++) {
      const a0 = turn + i / n * 2 * Math.PI, a1 = turn + (i + 1) / n * 2 * Math.PI, am = (a0 + a1) / 2;
      const c = (a: number, r: number, y: number): V3 => [x + Math.sin(a) * r, y, z + Math.cos(a) * r];
      const A = c(a0, r0, y0), B = c(a1, r0, y0), C = c(a1, r1, y1), D = c(a0, r1, y1);
      const na = smooth ? a0 : am, nb = smooth ? a1 : am, k0 = o.k0 ?? 1;
      const i0 = this.vert(...A, Math.sin(na) * flat, slope, Math.cos(na) * flat, i * per, H, s, k0);
      this.vert(...B, Math.sin(nb) * flat, slope, Math.cos(nb) * flat, (i + 1) * per, H, s, k0);
      this.vert(...C, Math.sin(nb) * flat, slope, Math.cos(nb) * flat, (i + 1) * per, 0, s);
      this.vert(...D, Math.sin(na) * flat, slope, Math.cos(na) * flat, i * per, 0, s);
      this.tri(i0, i0 + 1, i0 + 2); if (r1 > 0) this.tri(i0, i0 + 2, i0 + 3);
      if (o.top !== null && r1 > 0) {
        const q = o.top ?? s, i1 = this.vert(x, y1, z, 0, 1, 0, 0, 0, q);
        this.vert(...D, 0, 1, 0, D[0] - x, D[2] - z, q); this.vert(...C, 0, 1, 0, C[0] - x, C[2] - z, q); this.tri(i1, i1 + 1, i1 + 2);
      }
    }
  }

  /** Bola achatada (sacos, folhagem, pedras). */
  blob(x: number, y: number, z: number, rx: number, ry: number, rz: number, s: Skin, n = 7, m = 4, jag = 0) {
    const at: number[] = [];
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
      const a = i % n / n * 6.2832, b = (j / m - 0.5) * Math.PI, w = 1 + jag * Math.sin(i % n * 12.9 + j * 7.3 + x * 5 + z * 3);
      const nx = Math.sin(a) * Math.cos(b), ny = Math.sin(b), nz = Math.cos(a) * Math.cos(b);
      at.push(this.vert(x + nx * rx * w, y + ny * ry * w, z + nz * rz * w, nx, ny, nz, i / n * rx * 6, (1 - j / m) * ry * 3, s, 0.6 + 0.4 * (j / m)));
    }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      const p = j * (n + 1) + i;
      this.tri(at[p], at[p + 1], at[p + n + 2]); this.tri(at[p], at[p + n + 2], at[p + n + 1]);
    }
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), n = this.n;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, n * 4), 4, true));
    g.setAttribute('aUv', new THREE.BufferAttribute(this.uv.slice(0, n * 2), 2));
    g.setAttribute('aTint', new THREE.BufferAttribute(this.tint.slice(0, n * 4), 4, true));
    g.setAttribute('aInfo', new THREE.BufferAttribute(this.info.slice(0, n * 4), 4));
    g.setAttribute('aOwn', new THREE.BufferAttribute(this.own.slice(0, n * 2), 2));
    g.setAttribute('aClip', new THREE.BufferAttribute(this.cut.slice(0, n * 4), 4));
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(this.idx.subarray(0, this.k)) : this.idx.slice(0, this.k), 1));
    g.computeBoundingSphere();
    // os dados já foram para a placa de vídeo: não ocupam a memória da página duas vezes
    for (const a of Object.values(g.attributes)) (a as THREE.BufferAttribute).onUpload(function (this: THREE.BufferAttribute) { this.array = new (this.array.constructor as Float32ArrayConstructor)(0); });
    return g;
  }
}
