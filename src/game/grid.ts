import { core, numbers } from '../rust/core';
import { fearBlock } from '../rust/combat';
import { solidCells, zoneBlock } from './zonas';
import { townIndex, townOf } from './mapas';
import type { GameState, Rules, SceneData, TileCode } from './types';

// Grade do mapa: 1 quadrado = 1,5 m (5 pés), como no D&D.

export const tileAt = (s: SceneData, x: number, y: number): TileCode =>
  x < 0 || y < 0 || x >= s.w || y >= s.h ? ' ' : (s.tiles[y * s.w + x] as TileCode);

export const BLOCKING_PROPS = new Set(['tree', 'cypress', 'rock', 'pillar', 'tower', 'ruin', 'brazier', 'deadtree', 'grave', 'banner']);

// Mesmas listas de `occupancy` em rust/src/board.rs.
const CLOSED = new Set<string>('# tMjDxfylv');
const OPAQUE = new Set<string>('#MD');
export const isWalkableTile = (t: TileCode) => !CLOSED.has(t);
/** Paredes e portas fechadas tapam a vista; janelas, móveis e árvores não. */
export const isOpaqueTile = (t: TileCode) => OPAQUE.has(t);

// Mapas grandes: a leitura dos pisos fica guardada até eles mudarem (a comparação do mesmo texto é imediata).
let ground: { tiles: string; block: Uint8Array; opaque: Uint8Array } | null = null;
export function tileGrids(s: SceneData) {
  if (ground?.tiles !== s.tiles) {
    const n = s.tiles.length, block = new Uint8Array(n), opaque = new Uint8Array(n);
    for (let i = 0; i < n; i++) { const t = s.tiles[i]; block[i] = Number(CLOSED.has(t)); opaque[i] = Number(OPAQUE.has(t)); }
    ground = { tiles: s.tiles, block, opaque };
  }
  return ground;
}

export const dist = (ax: number, ay: number, bx: number, by: number) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

/** Monta a grade de bloqueio da cena (paredes, objetos, baús, criaturas vivas). */
export function blockGrid(state: GameState, sceneId: string, ignoreId?: string): Uint8Array {
  const s = state.scenes[sceneId];
  const g = s.mapa ? tileGrids(s).block.slice() : new Uint8Array(s.w * s.h);
  if (core && !s.mapa) {
    const entities: number[] = [];
    for (const p of s.props) if (BLOCKING_PROPS.has(p.kind)) entities.push(p.x, p.y, 1);
    for (const c of Object.values(state.containers)) if (c.sceneId === sceneId && c.kind === 'chest') entities.push(c.x, c.y, 1);
    for (const c of Object.values(state.creatures))
      if (c.sceneId === sceneId && !c.dead && c.id !== ignoreId) entities.push(c.x, c.y, 2);
    const len = g.length + entities.length;
    const data = numbers(len);
    for (let i = 0; i < g.length; i++) data[i] = s.tiles.charCodeAt(i);
    data.set(entities, g.length);
    core.occupancy(s.w, s.h);
    g.set(numbers(len).subarray(0, g.length));
    for (const i of solidCells(state, sceneId)) g[i] ||= 1;
    return g;
  }
  if (!s.mapa) for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (!isWalkableTile(tileAt(s, x, y))) g[y * s.w + x] = 1;
  for (const p of s.props) if (BLOCKING_PROPS.has(p.kind) && p.x >= 0 && p.y >= 0 && p.x < s.w && p.y < s.h) g[p.y * s.w + p.x] = 1;
  for (const c of Object.values(state.containers)) if (c.sceneId === sceneId && c.kind === 'chest') g[c.y * s.w + c.x] = 1;
  for (const c of Object.values(state.creatures))
    if (c.sceneId === sceneId && !c.dead && c.id !== ignoreId && c.x >= 0 && c.y >= 0 && c.x < s.w && c.y < s.h) g[c.y * s.w + c.x] = 2;
  for (const i of solidCells(state, sceneId)) g[i] ||= 1;
  return g;
}

export interface Reach {
  /** custo em pés para chegar em cada célula (Infinity = inalcançável) */
  cost: Float32Array;
  prevLayered: Int32Array;
  layer: Int8Array;
  w: number;
  h: number;
}

/** Casa com escada na grade do Rust: LINK + a casa da outra ponta. */
const LINK = 1000;

/**
 * Dijkstra com custos de D&D. Estado inclui paridade da diagonal (regra 5-10-5).
 * Água é terreno difícil (custo dobrado).
 */
/** Casas em que `ids` chegam juntas em volta de (x, y), na ordem delas; menos casas que ids = não cabem todas. */
export function gatherCells(state: GameState, sceneId: string, ids: string[], x: number, y: number): number[] {
  const s = state.scenes[sceneId], moving = new Set(ids);
  // quem vai ser levado não ocupa lugar
  const block = blockGrid({ ...state, creatures: Object.fromEntries(Object.entries(state.creatures).filter(([id]) => !moving.has(id))) }, sceneId);
  if (core) {
    numbers(block.length).set(block);
    const n = core.gather(s.w, s.h, x, y, moving.size);
    return Array.from(numbers(n));
  }
  const R = 12, open = (c: number, r: number) => c >= 0 && r >= 0 && c < s.w && r < s.h && (block[r * s.w + c] === 0 || block[r * s.w + c] === 2);
  if (!open(x, y)) return [];
  const queue: [number, number][] = [[x, y]], seen = new Set([y * s.w + x]), found: [number, number][] = [];
  for (const [c, r] of queue) {
    const i = r * s.w + c;
    if (!block[i]) found.push([(c - x) ** 2 + (r - y) ** 2, i]);
    for (const [nc, nr] of [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]]) {
      if (Math.abs(nc - x) > R || Math.abs(nr - y) > R || !open(nc, nr) || seen.has(nr * s.w + nc)) continue;
      seen.add(nr * s.w + nc);
      queue.push([nc, nr]);
    }
  }
  return found.sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, moving.size).map(([, i]) => i);
}

export function reachable(state: GameState, sceneId: string, fromX: number, fromY: number, maxFeet: number, rules: Rules, ignoreId?: string): Reach {
  const s = state.scenes[sceneId];
  const W = s.w, H = s.h, N = W * H;
  const block = blockGrid(state, sceneId, ignoreId);
  // amedrontado: as casas mais perto da fonte do medo ficam fechadas para quem anda
  const mover = ignoreId ? state.creatures[ignoreId] : undefined;
  // casa de aliado: passa como terreno difícil, sem poder parar nela (Livro do Jogador)
  if (mover) for (const o of Object.values(state.creatures))
    if (o.id !== mover.id && !o.dead && o.sceneId === sceneId && o.hostile === mover.hostile && block[o.y * W + o.x] === 2) block[o.y * W + o.x] = 4;
  if (mover && mover.x === fromX && mover.y === fromY && mover.sceneId === sceneId) fearBlock(state, mover, W, block);
  zoneBlock(state, sceneId, mover, block);
  // água é terreno difícil, menos para quem voa, nada ou anda sobre ela
  const dry = !!mover && (mover.conditions.some((k) => k === 'voando' || k === 'guelras') || !!mover.stat?.speed?.swim || !!mover.stat?.speed?.fly || !!mover.effects?.some((e) => e.spell === 'water_walk' || e.spell === 'freedom_of_movement'));
  const town = townOf(s), links = town && townIndex(town).links;
  if (core) {
    const input = numbers(5 * N);
    for (let i = 0; i < N; i++) input[i] = block[i] || (!dry && s.tiles[i] === 'w' ? 3 : 0);
    // escadas: a casa livre leva também à outra ponta, em outro andar
    if (links) for (const [a, b] of links) if (!input[a]) input[a] = LINK + b;
    core.reach(W, H, fromY * W + fromX, maxFeet, rules.diagonal === '5-10-5');
    const result = numbers(5 * N);
    const cost = new Float32Array(N), layer = new Int8Array(N);
    for (let i = 0; i < N; i++) {
      const j = N + i * 2;
      layer[i] = Number(result[j + 1] < result[j]);
      cost[i] = result[j + layer[i]];
    }
    return { cost, layer, prevLayered: Int32Array.from(result.subarray(3 * N)), w: W, h: H };
  }
  // 2 camadas: paridade da diagonal
  const cost = new Float32Array(N * 2).fill(Infinity);
  const prev = new Int32Array(N * 2).fill(-1);
  const start = fromY * W + fromX;
  cost[start * 2] = 0;
  // fila de prioridade simples (mapas são pequenos)
  const open: number[] = [start * 2];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (cost[open[i]] < cost[open[bi]]) bi = i;
    const node = open[bi];
    open[bi] = open[open.length - 1];
    open.pop();
    const cell = node >> 1, parity = node & 1;
    const cx = cell % W, cy = (cell / W) | 0;
    const base = cost[node];
    for (const [dx, dy] of dirs) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const ni = ny * W + nx;
      if (block[ni] && block[ni] < 3) continue;
      const diag = dx !== 0 && dy !== 0;
      if (diag && (block[cy * W + nx] === 1 || block[ny * W + cx] === 1)) continue; // não corta quina de parede
      let step = 5;
      let np = parity;
      if (diag && rules.diagonal === '5-10-5') {
        step = parity ? 10 : 5;
        np = parity ? 0 : 1;
      }
      if (block[ni] >= 3 || (!dry && tileAt(s, nx, ny) === 'w')) step *= 2;
      const nc = base + step;
      if (nc > maxFeet) continue;
      const key = ni * 2 + np;
      if (nc < cost[key]) {
        cost[key] = nc;
        prev[key] = node;
        open.push(key);
      }
    }
    const to = links && !block[cell] ? links.get(cell) : undefined;
    if (to !== undefined && !(block[to] && block[to] !== 3)) {
      const nc = base + 15, key = to * 2 + parity;
      if (nc <= maxFeet && nc < cost[key]) { cost[key] = nc; prev[key] = node; open.push(key); }
    }
  }
  for (let i = 0; i < N; i++) if (block[i] === 4) cost[i * 2] = cost[i * 2 + 1] = Infinity;
  // colapsa as duas camadas
  const out = new Float32Array(N).fill(Infinity);
  const layer = new Int8Array(N);
  for (let i = 0; i < N; i++) {
    const a = cost[i * 2], b = cost[i * 2 + 1];
    if (a <= b) { out[i] = a; layer[i] = 0; } else { out[i] = b; layer[i] = 1; }
  }
  return { cost: out, prevLayered: prev, layer, w: W, h: H };
}

export function pathTo(r: Reach, x: number, y: number): { x: number; y: number }[] | null {
  const i = y * r.w + x;
  if (!isFinite(r.cost[i])) return null;
  let node = i * 2 + r.layer[i];
  const path: { x: number; y: number }[] = [];
  if (core) {
    const n = r.prevLayered.length;
    numbers(2 * n).set(r.prevLayered);
    const len = core.route(node);
    if (!len) return null;
    const cells = numbers(2 * n);
    for (let j = len - 1; j >= 0; j--) {
      const cell = cells[n + j];
      path.push({ x: cell % r.w, y: Math.floor(cell / r.w) });
    }
    return path;
  }
  while (node >= 0) {
    const cell = node >> 1;
    path.push({ x: cell % r.w, y: (cell / r.w) | 0 });
    node = r.prevLayered[node];
  }
  return path.reverse();
}
