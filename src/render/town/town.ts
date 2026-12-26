import * as THREE from 'three';
import type { House, Town } from '../../rust/town';
import type { GroundUniforms } from '../materials';
import { doors, exterior, OUTER_TOP } from './facade';
import { drawnElev, FLOOR, interior, itemsOf, type Lamp } from './interior';
import { loadTownTextures, townMaterials, townU } from './material';
import { FACE, Mesher, OUT, TEX } from './mesh';
import { sitePieces, type SitePiece } from './site';
import { LAMPS, thing } from './things';
import { buildMeadow } from './meadow';
import { BUSH, Forest } from './trees';
import { setHouses } from '../dentro';
import { fires, fireU } from '../fogo';
import { LAMP_ARM } from './lampiao';

// A cidade na cena: lotes de construções em dois níveis de detalhe, construções abertas (andar à mostra),
// interiores montados na hora, e a tradução entre a grade do jogo (andares numa faixa à parte) e o mundo.

const CHUNK = 48;
/** Peças pequenas só existem de perto. */
const SMALL = new Set([7, 8, 19, 27, 17, 24, 36, 50, 40, 64, 69, 76, 77, 80, 81]);

/** Altura do corpo dos objetos que se clicam (móveis que abrem e fontes de luz). */
const STANDS: Record<number, number> = { 3: 1.7, 4: 1.7, 7: 0.75, 8: 0.65, 10: 0.85, 16: 0.7, 26: 0.95, 27: 0.5, 30: 0.8, 31: 0.75, 40: 0.55, 45: 0.6, 64: 0.4, 65: 1.2, 81: 0.5, 18: 1, 73: 1.7, 9: 1.5, 33: 1.1, 21: 2.25, 63: 1, 12: 1, 5: 0.6, 6: 0.6, 61: 0.7 };

interface Chunk { /** Alguma luz mudou: refaz quando der. */ old?: boolean; oldFar?: boolean; x: number; z: number; r: number; houses: House[]; site: SitePiece[]; items: Town['items']; far?: THREE.Mesh; near?: THREE.Mesh }
interface Open { level: number; slice: number; grow: number; closing: boolean; meshes: Map<number, { mesh: THREE.Mesh; lamps: Lamp[] }> }
export interface Spot { x: number; y: number; z: number }

export class TownView {
  readonly group = new THREE.Group();
  private chunks: Chunk[] = [];
  private open = new Map<number, Open>();
  private table: THREE.DataTexture;
  private doors: THREE.Mesh | null = null;
  private mats: ReturnType<typeof townMaterials>;
  private azimuth = NaN;
  readonly lights: THREE.PointLight[];
  private streetLamps: (Lamp & { key: number })[] = [];
  private lampKey = '';
  private forest: Forest;
  private meadow: ReturnType<typeof buildMeadow>;
  readonly ready: Promise<void>;
  /** Algum corte mudou: a sombra precisa ser refeita. */
  dirty = true;

  constructor(private gl: THREE.WebGLRenderer, private ground: GroundUniforms, readonly town: Town, private tiles: string, private lit: (cell: number) => boolean = () => true) {
    this.ready = loadTownTextures(gl);
    this.mats = townMaterials(ground);
    const n = town.houses.length;
    this.table = new THREE.DataTexture(new Float32Array(n * 4 * 4), n, 4, THREE.RGBAFormat, THREE.FloatType);
    this.table.needsUpdate = true;
    townU.tHouses.value.dispose();
    townU.tHouses.value = fireU.tHouses.value = this.table;
    fireU.uInside = townU.uInside;
    const map = new Map<string, Chunk>();
    const chunk = (x: number, z: number) => {
      const i = Math.floor(x / CHUNK), j = Math.floor(z / CHUNK), k = `${i},${j}`;
      let c = map.get(k);
      if (!c) map.set(k, c = { x: (i + 0.5) * CHUNK, z: (j + 0.5) * CHUNK, r: 0, houses: [], site: [], items: [] });
      return c;
    };
    for (const h of town.houses) chunk(h.x + h.w / 2, h.y + h.h / 2).houses.push(h);
    for (const p of sitePieces(town)) chunk(p.x, p.z).site.push(p);
    for (const it of town.items) if (it.house < 0 && it.kind !== BUSH) {
      chunk(it.x + it.w / 2, it.y + it.h / 2).items.push(it);
      // a luz do lampião sai da lanterna, não de dentro do poste
      const arm = it.kind === 21 ? LAMP_ARM : 0, turn = it.rot * Math.PI / 2;
      if (LAMPS[it.kind]) this.streetLamps.push({ key: it.y * town.w + it.x, kind: it.kind, x: it.x + it.w / 2 + arm * Math.cos(turn), y: 0, z: it.y + it.h / 2 - arm * Math.sin(turn) });
    }
    this.chunks = [...map.values()];
    this.lights = Array.from({ length: 10 }, () => { const l = new THREE.PointLight('#ffb35c', 0, 8, 1.4); l.userData.town = true; return l; });
    this.group.add(...this.lights);
    this.forest = new Forest(town);
    this.meadow = buildMeadow(ground);
    this.group.add(this.forest.group, this.meadow.mesh);
    this.rebuildDoors();
    setHouses(this.floorsGrid(), town.w, town.groundH, this.table);
  }

  private mesh(m: Mesher) {
    const o = new THREE.Mesh(m.build(), this.mats.main);
    o.customDepthMaterial = this.mats.depth;
    o.castShadow = o.receiveShadow = true;
    o.matrixAutoUpdate = false;
    const f = fires(m.fires);
    if (f) { f.matrixAutoUpdate = false; o.add(f); o.geometry.addEventListener('dispose', () => f.geometry.dispose()); }
    return o;
  }

  private buildChunk(c: Chunk, near: boolean) {
    const m = new Mesher();
    m.soft = near;
    for (const h of c.houses) { m.unlit = !this.lit(this.doorCell(h)); exterior(m, this.town, this.tiles, h, near); }
    m.unlit = false;
    m.frame();
    for (const p of c.site) p.draw(m, near);
    for (const it of c.items) if (near || !SMALL.has(it.kind)) { m.unlit = !this.lit(it.y * this.town.w + it.x); thing(m, it, it.x + it.w / 2, 0, it.y + it.h / 2, near); m.unlit = false; }
    const o = this.mesh(m);
    this.group.add(o);
    c.r = Math.max(c.r, o.geometry.boundingSphere!.radius);
    return o;
  }

  private rebuildDoors() {
    if (this.doors) { this.group.remove(this.doors); this.doors.geometry.dispose(); }
    const m = new Mesher();
    for (const h of this.town.houses) doors(m, this.town, this.tiles, h);
    // muros que o mestre pintou na rua
    const t = this.town;
    m.frame(); m.house = -1; m.face = FACE.fixed;
    for (let i = this.tiles.indexOf('#'); i >= 0 && i < t.w * t.groundH; i = this.tiles.indexOf('#', i + 1)) {
      const x = i % t.w, z = Math.floor(i / t.w), s = (d: number) => (this.tiles[i + d] === '#' ? 0 : 1);
      m.box(x, -0.05, z, x + 1, 1.7, z + 1, { t: TEX.stone, c: [0.8, 0.77, 0.74] }, 0, (s(1) ? '' : 'l') + (s(-1) ? '' : 'o') + (s(t.w) ? '' : 's') + (s(-t.w) ? '' : 'n'));
      m.box(x - 0.04 * s(-1), 1.7, z - 0.04 * s(-t.w), x + 1 + 0.04 * s(1), 1.8, z + 1 + 0.04 * s(t.w), { t: TEX.ashlar, c: [0.9, 0.88, 0.85] });
    }
    this.group.add(this.doors = this.mesh(m));
  }

  /** Portas abertas ou chão pintado: refaz só as folhas e os interiores à mostra. */
  setTiles(tiles: string) {
    if (tiles === this.tiles) return;
    this.tiles = tiles;
    this.rebuildDoors();
    for (const [id, o] of this.open) for (const k of [...o.meshes.keys()]) { this.drop(o, k); this.ensure(id, o, k); }
    this.show();
    this.dirty = true;
  }

  private doorCell(h: House) { const l = h.levels[h.ground]; return (l.y + h.door.y) * this.town.w + l.x + h.door.x; }
  /** Luzes acesas ou apagadas: refaz só os lotes e interiores em que alguma mudou. */
  setLights(lit: (cell: number) => boolean, all: boolean) {
    const was = this.lit, t = this.town, moved = (cell: number) => was(cell) !== lit(cell);
    this.lit = lit;
    townU.uLamps.value = all ? 0 : 1;
    for (const c of this.chunks) if (c.houses.some((h) => moved(this.doorCell(h))) || c.items.some((it) => moved(it.y * t.w + it.x))) c.old = c.oldFar = true;
    for (const [id, o] of this.open) for (const k of [...o.meshes.keys()]) if (itemsOf(t, t.houses[id], k).some((it) => moved(it.y * t.w + it.x))) { this.drop(o, k); this.ensure(id, o, k); }
    this.show();
    this.dirty = true;
  }

  // ---------------------------------------------------------------- andares

  private drop(o: Open, k: number) { const q = o.meshes.get(k); if (!q) return; this.group.remove(q.mesh); q.mesh.geometry.dispose(); o.meshes.delete(k); }
  private ensure(id: number, o: Open, k: number) {
    if (k < 0 || o.meshes.has(k)) return;
    const m = new Mesher();
    m.soft = true;
    const lamps = interior(m, this.town, this.tiles, this.town.houses[id], k, this.lit), mesh = this.mesh(m);
    this.group.add(mesh);
    o.meshes.set(k, { mesh, lamps });
  }
  /** O andar de baixo aparece pelos vãos (escada e mezanino). */
  private below(id: number, k: number) { const h = this.town.houses[id]; return k > 0 && h.levels[k - 1].elev >= 0 ? k - 1 : -1; }

  /** Construções abertas agora e o andar à mostra em cada uma. */
  setOpen(want: Map<number, number>): boolean {
    let changed = false;
    for (const [id, k] of want) {
      const h = this.town.houses[id], o = this.open.get(id);
      if (!h?.levels[k]) continue;
      if (o && o.level === k && !o.closing) continue;
      changed = true;
      const e = drawnElev(h.levels[k].elev);
      if (!o) this.open.set(id, { level: k, slice: OUTER_TOP(h) + 0.5, grow: 1, closing: false, meshes: new Map() });
      const q = this.open.get(id)!;
      if (o && !o.closing) { const up = k > o.level; q.slice = up ? e : Math.min(o.slice + 1.9, e + 2.2); q.grow = up ? 0 : 1; }
      q.level = k; q.closing = false;
      this.ensure(id, q, k); this.ensure(id, q, this.below(id, k));
    }
    for (const [id, o] of this.open) if (!want.has(id) && !o.closing) { o.closing = true; changed = true; }
    if (changed) { this.show(); this.write(); }
    return changed;
  }

  private show() {
    for (const [id, o] of this.open) for (const [k, q] of o.meshes) q.mesh.visible = k === o.level || k === this.below(id, o.level);
    this.lampKey = '';
  }

  /** Quem está nesta casa da grade aparece agora? (na rua, ou no andar à mostra) */
  shows(x: number, y: number) { const p = this.placeAt(x, y); return !p || this.isOpen(p.house.id, p.level); }
  /** Altura do piso à mostra neste ponto do mundo (0 na rua e sobre telhado fechado). */
  floorAt(x: number, z: number) { const id = this.houseOn(x, z), k = id < 0 ? null : this.levelOf(id); return k === null ? 0 : drawnElev(this.town.houses[id].levels[k].elev) + FLOOR; }
  isOpen(id: number, level: number) { const o = this.open.get(id); return !!o && !o.closing && o.level === level; }
  levelOf(id: number) { const o = this.open.get(id); return o && !o.closing ? o.level : null; }

  /** Tabela lida pelo material: andar, fatia e altura de corte de cada parede conforme o lado da câmera. */
  private write() {
    const d = this.table.image.data as Float32Array, n = this.town.houses.length;
    for (let i = 0; i < n; i++) d[i * 4 + 3] = d[(3 * n + i) * 4] = 0;
    for (const [id, o] of this.open) {
      const h = this.town.houses[id], l = h.levels[o.level], e = drawnElev(l.elev), next = h.levels[o.level + 1], attic = l.kind === 'sotao', cellar = l.elev < 0;
      const top = cellar ? 0 : next && next.kind !== 'sotao' ? next.elev : e + (h.kind === 'igreja' && l.kind === 'terreo' ? 5.6 : 2.4);
      d.set([e, o.slice, attic ? 99 : top, 1], id * 4);
      const tall = top - e > 3, nave = h.kind === 'igreja' && l.kind === 'terreo'; // na igreja a parede do fundo sobe até o alto dos vitrais
      for (let f = 0; f < 4; f++) {
        const [ox, oz] = OUT[f], facing = -(ox * Math.sin(this.azimuth) + oz * Math.cos(this.azimuth)), back = THREE.MathUtils.smoothstep(-facing, nave ? -0.3 : -0.2, nave ? 0.12 : 0.25);
        d[(n + id) * 4 + f] = cellar ? 0.9 : (THREE.MathUtils.lerp(attic ? 0.2 : 0.3, attic ? 1.3 : nave ? 4.95 : tall ? 3 : 1.72, back)) * o.grow;
      }
      const at = l.x - h.x, az = l.y - h.y;
      d.set([at, az, (cellar ? 0.9 : tall ? 1.1 : 0.78) * o.grow, attic ? 999 : l.elev < 0 ? -1 : e - 0.3], (2 * n + id) * 4);
      d[(3 * n + id) * 4 + 1] = (1 << o.level) | (cellar ? 2 << o.level : 0); // do porão se vê o chão da casa em volta
      d[(3 * n + id) * 4] = 1 - THREE.MathUtils.clamp((o.slice - e) / Math.max(0.5, OUTER_TOP(h) - e), 0, 1);
    }
    this.table.needsUpdate = true;
    this.dirty = true;
  }

  // ---------------------------------------------------------------- grade e mundo

  /** Construção e andar de uma casa da grade. */
  placeAt(x: number, y: number): { house: House; level: number } | null {
    const t = this.town, o = x >= 0 && y >= 0 && x < t.w && y < t.h ? t.owner[y * t.w + x] : 0;
    return o > 0 ? { house: t.houses[(o - 1) >> 3], level: (o - 1) & 7 } : null;
  }
  /** Onde uma casa da grade fica no mundo. */
  world(x: number, y: number, out = new THREE.Vector3()) {
    const p = this.placeAt(x, y);
    if (!p) {
      if (y < this.town.groundH) return out.set(x + 0.5, 0, y + 0.5);
      // fora das paredes (degraus de fora): acha o andar pelo retângulo dele
      for (const h of this.town.houses) for (const l of h.levels) if (x >= l.x && y >= l.y && x < l.x + h.w && y < l.y + h.h) return out.set(h.x + x - l.x + 0.5, drawnElev(l.elev) + FLOOR, h.y + y - l.y + 0.5);
      return out.set(x + 0.5, 0, y + 0.5);
    }
    const l = p.house.levels[p.level];
    return out.set(p.house.x + x - l.x + 0.5, drawnElev(l.elev) + FLOOR, p.house.y + y - l.y + 0.5);
  }
  /** Construção de cada quadrado e quais andares dela existem ali (dentro.ts). */
  private floorsGrid() {
    const t = this.town, g = new Int32Array(t.w * t.groundH).fill(-1);
    for (const h of t.houses) h.levels.forEach((l, k) => { for (let j = 0; j < h.h; j++) for (let i = 0; i < h.w; i++) if (t.owner[(l.y + j) * t.w + l.x + i] === h.id * 8 + k + 1) { const c = (h.y + j) * t.w + h.x + i; g[c] = Math.max(g[c], h.id) | 512 << k; } });
    return g;
  }
  private houseGrid: Int16Array | null = null;
  /** Construção cujo terreno cobre este ponto do mundo (-1 = nenhuma). */
  houseOn(x: number, z: number) {
    const t = this.town;
    if (!this.houseGrid) {
      this.houseGrid = new Int16Array(t.w * t.groundH).fill(-1);
      for (const h of t.houses) for (let j = 0; j < h.h; j++) for (let i = 0; i < h.w; i++) if (h.levels.some((l) => { const o = t.owner[(l.y + j) * t.w + l.x + i]; return o > 0 && o >> 3 === h.id; })) this.houseGrid[(h.y + j) * t.w + h.x + i] = h.id;
    }
    const i = Math.floor(x), j = Math.floor(z);
    return i < 0 || j < 0 || i >= t.w || j >= t.groundH ? -1 : this.houseGrid[j * t.w + i];
  }
  /** Casa da grade de um ponto do mundo (as figuras na escada ficam com o piso mais próximo). */
  cell(p: THREE.Vector3): { x: number; y: number } {
    const x = Math.floor(p.x), y = Math.floor(p.z), id = this.houseOn(p.x, p.z);
    if (id < 0) return { x, y };
    const h = this.town.houses[id];
    let best = -1, d = 1e9;
    h.levels.forEach((l, k) => { const q = Math.abs(drawnElev(l.elev) + FLOOR - p.y); if (q < d - 1e-3 && this.town.owner[(l.y + y - h.y) * this.town.w + l.x + x - h.x] === id * 8 + k + 1) { d = q; best = k; } });
    if (best < 0) return { x, y };
    return { x: h.levels[best].x + x - h.x, y: h.levels[best].y + y - h.y };
  }

  /** Altura do que se clica de pé (armário, barril, lampião...), para o clique no corpo do móvel valer a casa dele. */
  private tall: Map<number, { h: number; r: number }> | null = null;
  private body(cell: number) {
    if (!this.tall) {
      this.tall = new Map();
      for (const it of this.town.items) { const h = STANDS[it.kind]; if (h) for (let b = 0; b < it.h; b++) for (let a = 0; a < it.w; a++) this.tall.set((it.y + b) * this.town.w + it.x + a, { h, r: it.kind === 21 || it.kind === 33 ? 0.24 : 0.46 }); }
    }
    return this.tall.get(cell);
  }
  /** Primeiro móvel que o raio atravessa antes de tocar o piso em `t` (`dx, dy`: do mundo para a grade). */
  private stand(ray: THREE.Ray, t: number, dx: number, dy: number, inside: (cell: number) => boolean) {
    const { origin: o, direction: d } = ray, y0 = o.y + d.y * t, w = this.town.w;
    for (let up = 2.4; up > 0; up -= 0.06) {
      const s = t - up / -d.y, x = o.x + d.x * s, z = o.z + d.z * s, i = Math.floor(x) + dx, j = Math.floor(z) + dy;
      if (s < 0 || i < 0 || j < 0 || i >= w) continue;
      const b = inside(j * w + i) ? this.body(j * w + i) : undefined;
      if (b && up <= b.h && Math.max(Math.abs(x - Math.floor(x) - 0.5), Math.abs(z - Math.floor(z) - 0.5)) <= b.r) return { x: i, y: j, p: new THREE.Vector3(x, y0 + up, z), s };
    }
    return null;
  }

  /** O que o raio do mouse toca: casa da grade (piso à mostra, rua, porta) ou uma construção fechada. */
  pick(ray: THREE.Ray): { cell: { x: number; y: number } | null; house: number | null; point: THREE.Vector3 } | null {
    const o = ray.origin, d = ray.direction, at = (t: number) => new THREE.Vector3(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t), t = this.town;
    let best = Infinity, cell: { x: number; y: number } | null = null, house: number | null = null, point = new THREE.Vector3();
    if (d.y < -1e-4) {
      best = -o.y / d.y; point = at(best);
      const x = Math.floor(point.x), y = Math.floor(point.z);
      cell = x >= 0 && y >= 0 && x < t.w && y < t.groundH ? { x, y } : null;
      const b = this.stand(ray, best, 0, 0, (c) => c < t.w * t.groundH && !t.owner[c]);
      if (b) { cell = { x: b.x, y: b.y }; best = b.s; point = b.p; }
      // porão e térreo abertos têm piso próprio
      for (const [id, q] of this.open) {
        if (q.closing) continue;
        const h = t.houses[id], l = h.levels[q.level], s = (drawnElev(l.elev) + FLOOR - o.y) / d.y, p = at(s), i = Math.floor(p.x) - h.x, j = Math.floor(p.z) - h.y;
        const b = this.stand(ray, s, l.x - h.x, l.y - h.y, (c) => t.owner[c] === id * 8 + q.level + 1);
        if (b && (b.s < best || l.elev <= 0)) { best = b.s; point = b.p; cell = { x: b.x, y: b.y }; continue; }
        if (i < 0 || j < 0 || i >= h.w || j >= h.h || t.owner[(l.y + j) * t.w + l.x + i] !== id * 8 + q.level + 1) continue;
        if (s < best || l.elev <= 0) { best = s; point = p; cell = { x: l.x + i, y: l.y + j }; }
      }
    }
    for (const h of t.houses) {
      if (this.levelOf(h.id) !== null) continue;
      // caixa da construção até o meio do telhado
      const top = (OUTER_TOP(h) + (h.levels[h.levels.length - 1].elev || 1.8)) / 2, s = slab(o, d, h.x + 0.2, 0, h.y + 0.2, h.x + h.w - 0.2, top, h.y + h.h - 0.2);
      if (s >= best || s < 0) continue;
      const p = at(s);
      best = s; point = p; house = h.id; cell = null;
      // clicou na porta: vale a casa dela
      const g = h.levels[h.ground];
      for (let j = 0; j < h.h; j++) for (let i = 0; i < h.w; i++) { const c = this.tiles[(g.y + j) * t.w + g.x + i]; if ((c === 'D' || c === 'O') && p.y < 1.7 && Math.max(Math.abs(p.x - h.x - i - 0.5), Math.abs(p.z - h.y - j - 0.5)) < 0.62) { cell = { x: g.x + i, y: g.y + j }; } }
    }
    return best < Infinity ? { cell, house, point } : null;
  }

  // ---------------------------------------------------------------- quadro

  /** 1 = tudo; menor quando a resolução interna já baixou por falta de quadros. */
  quality = 1;
  update(dt: number, focus: THREE.Vector3, dist: number, azimuth: number, camera: THREE.Camera, night: number, inside: number) {
    // corte das paredes acompanha a câmera; telhado se desfaz e volta
    const c = camera.position, near = this.town.houses.find((h) => c.x > h.x - 1 && c.z > h.y - 1 && c.x < h.x + h.w + 1 && c.z < h.y + h.h + 1 && c.y < OUTER_TOP(h) + 0.5);
    townU.uInside.value = near && !this.open.has(near.id) ? near.id : -1;
    let write = Math.abs(Math.atan2(Math.sin(azimuth - this.azimuth), Math.cos(azimuth - this.azimuth))) > 0.02 && this.open.size > 0 || Number.isNaN(this.azimuth);
    if (write) this.azimuth = azimuth;
    for (const [id, o] of this.open) {
      const h = this.town.houses[id], e = drawnElev(h.levels[o.level].elev), top = OUTER_TOP(h) + 0.6;
      if (o.closing) {
        o.slice = Math.min(top, o.slice + dt * Math.max(5, (top - e) * 2.2)); write = true;
        if (o.slice >= top) { for (const k of [...o.meshes.keys()]) this.drop(o, k); this.open.delete(id); this.lampKey = ''; }
      } else {
        if (o.slice > e) { o.slice = Math.max(e, o.slice - dt * Math.max(5, (top - e) * 1.7)); write = true; if (o.slice === e) for (const k of [...o.meshes.keys()]) if (!o.meshes.get(k)!.mesh.visible) this.drop(o, k); }
        if (o.grow < 1) { o.grow = Math.min(1, o.grow + dt * 3.2); write = true; }
      }
    }
    if (write) this.write();
    townU.uNight.value = night;

    // níveis de detalhe: perto da câmera, o lote completo (um por quadro, para não travar)
    const reach = 26 + dist * 0.75, cam = camera.position;
    let made = false;
    for (const c of this.chunks) {
      const d = Math.max(0, Math.hypot(c.x - focus.x, c.z - focus.z) - CHUNK * 0.5), near = d < reach && dist < 85;
      // luz que mudou: troca a malha pronta por outra, uma por quadro
      if (near && c.near && c.old && !made) { this.group.remove(c.near); c.near.geometry.dispose(); c.near = undefined; }
      if (c.far && c.oldFar && !near && !made) { this.group.remove(c.far); c.far.geometry.dispose(); c.far = undefined; }
      if (near && !c.near && !made) { c.near = this.buildChunk(c, true); c.old = false; made = true; this.dirty = true; }
      if (!near && c.near && c.far && d > reach + 60) { this.group.remove(c.near); c.near.geometry.dispose(); c.near = undefined; }
      if (!c.far && (!near || !c.near) && !made && (near || Math.hypot(c.x - cam.x, c.z - cam.z) < 900)) { c.far = this.buildChunk(c, false); c.oldFar = false; made = true; this.dirty = true; }
      // sem a versão de longe pronta, a completa continua à mostra: o lote nunca some
      const full = !!c.near && (near || !c.far);
      if (c.near) c.near.visible = full;
      if (c.far) c.far.visible = !full;
    }
    this.meadow.update(focus, dist, this.quality);
    if (this.forest.update(focus, dist)) this.dirty = true;
    this.light(focus, inside, night);
  }

  /** As luzes mais próximas do foco: lampiões à noite, lareiras e velas dos andares à mostra. */
  private light(focus: THREE.Vector3, inside: number, night: number) {
    const key = `${Math.round(focus.x / 2)},${Math.round(focus.z / 2)},${night > 0.3}`;
    if (key === this.lampKey) return;
    this.lampKey = key;
    const all: { l: Lamp; d: number }[] = [];
    if (night > 0.3) for (const l of this.streetLamps) { if (!this.lit(l.key)) continue; const d = Math.hypot(l.x - focus.x, l.z - focus.z); if (d < 60) all.push({ l, d }); }
    for (const [id, o] of this.open) if (!o.closing) for (const [k, q] of o.meshes) if (k === o.level || k === this.below(id, o.level)) for (const l of q.lamps) if (LAMPS[l.kind]) all.push({ l, d: Math.hypot(l.x - focus.x, l.z - focus.z) - 4 });
    // as da casa à mostra vêm antes dos postes, que não clareiam lá dentro
    const far = (q: { l: Lamp; d: number }) => q.d - (q.l.home ? 14 : 0);
    all.sort((a, b) => far(a) - far(b));
    this.lights.forEach((s, i) => {
      const l = all[i]?.l, p = l && LAMPS[l.kind];
      s.userData.base = p ? p.power * (l.home ? 1 : 0.35 + 0.65 * night) * inside : 0;
      s.intensity = s.userData.base;
      if (!p) return;
      s.position.set(l.x, l.y + p.y + 0.15, l.z); s.color.set(p.color); s.distance = p.range;
      s.updateMatrixWorld();
    });
  }
  flicker(t: number) { this.lights.forEach((l, i) => { l.intensity = (l.userData.base ?? 0) * (0.88 + 0.08 * Math.sin(t * 9 + i * 7) + 0.06 * Math.sin(t * 23 + i * 3)); }); }

  /** Monta já o que aparece no primeiro quadro (a cena ainda está coberta). */
  prepare(focus: THREE.Vector3) {
    this.forest.build(this.gl, this.ground);
    for (const c of this.chunks) { const d = Math.hypot(c.x - focus.x, c.z - focus.z); if (d < 70 && !c.near) c.near = this.buildChunk(c, true); }
  }

  dispose() {
    for (const c of this.chunks) { c.near?.geometry.dispose(); c.far?.geometry.dispose(); }
    for (const o of this.open.values()) for (const q of o.meshes.values()) q.mesh.geometry.dispose();
    this.doors?.geometry.dispose();
    setHouses();
    this.table.dispose();
    this.forest.dispose();
    this.meadow.dispose();
  }
}

/** Distância até a caixa ao longo do raio (−1 = não toca). */
function slab(o: THREE.Vector3, d: THREE.Vector3, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
  let a = 0, b = Infinity;
  for (const [p, v, lo, hi] of [[o.x, d.x, x0, x1], [o.y, d.y, y0, y1], [o.z, d.z, z0, z1]]) {
    if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) return -1; continue; }
    const s = (lo - p) / v, e = (hi - p) / v;
    a = Math.max(a, Math.min(s, e)); b = Math.min(b, Math.max(s, e));
  }
  return a <= b ? a : -1;
}
