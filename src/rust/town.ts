import { core } from './core';

// Ponte com `rust/src/vallaki.rs`: a cidade é montada uma vez e copiada para fora do WASM.

type TownCore = { memory: WebAssembly.Memory; town_len(part: number): number; town_data(part: number): number; town_free(): void; furnish(kind: number, seed: number): number; output(): number };
let maker: TownCore | undefined;
/** No modo `?motor=ts` o resto do jogo fica sem o núcleo, mas a cidade só existe em Rust. */
export function connectTown(instance: WebAssembly.Instance) { maker = instance.exports as unknown as TownCore; }

export type LevelKind = 'porao' | 'terreo' | 'andar' | 'sotao' | 'palheiro' | 'torre';
const LEVEL_KIND: Record<number, LevelKind> = { [-1]: 'porao', 0: 'terreo', 1: 'andar', 2: 'sotao', 3: 'palheiro', 4: 'torre' };
export type HouseKind = 'casa' | 'geminada' | 'casarao' | 'ele' | 'anexo' | 'celeiro' | 'igreja' | 'mansao' | 'estalagem' | 'capela' | 'solar' | 'funeraria';
const HOUSE_KIND: HouseKind[] = ['casa', 'geminada', 'casarao', 'ele', 'anexo', 'celeiro', 'igreja', 'mansao', 'estalagem', 'capela', 'solar', 'funeraria'];

/** Um andar: `x, y` é o canto dele na grade do jogo; `elev` a altura do piso, em quadrados. */
export interface HouseLevel { kind: LevelKind; elev: number; x: number; y: number }
/** Telhado de uma construção com planta própria, em quadrados a partir do canto dela. */
export interface Wing { x: number; y: number; w: number; h: number; eave: number; rise: number; dir: number; form: number }
export interface House {
  id: number; kind: HouseKind; x: number; y: number; w: number; h: number;
  /** Lado da porta: 0 sul (+z), 1 leste, 2 norte, 3 oeste. */
  side: number; roof: number; seed: number;
  /** Cantos recortados: bits 0 a 3 = noroeste, nordeste, sudeste, sudoeste. */
  cut: number; cw: number; ch: number;
  door: { x: number; y: number }; chimney: { x: number; y: number } | null;
  levels: HouseLevel[]; ground: number;
  /** Só nas construções com planta própria; nas outras o telhado sai de `cut`. */
  wings?: Wing[]; chimneys?: { x: number; y: number }[];
}
export interface TownItem { kind: number; x: number; y: number; rot: number; w: number; h: number; house: number; elev: number }
export interface TownStair { ax: number; ay: number; bx: number; by: number; house: number; low: number; dir: number; run: number }
export type TownWall =
  | { k: 'palicada'; pts: [number, number][] }
  | { k: 'portao'; a: [number, number]; b: [number, number]; c: [number, number] }
  | { k: 'torre'; x: number; y: number; rot: number }
  | { k: 'muro'; x: number; y: number; w: number; h: number; gate: number };

export interface Town {
  w: number; h: number; groundH: number; tiles: string; spawn: { x: number; y: number };
  houses: House[]; items: TownItem[]; stairs: TownStair[]; walls: TownWall[];
  /** Dono de cada casa da grade: casa * 8 + andar + 1 (0 na rua). */
  owner: Int16Array;
}

/** O que há dentro de um móvel (nome, itens e moedas), ou null se o objeto não se abre. */
export function furnish(kind: number, seed: number): { name: string; items: string[]; gold: number } | null {
  const m = (core as unknown as TownCore | undefined) ?? maker, n = m?.furnish(kind, seed);
  return n ? JSON.parse(new TextDecoder().decode(new Uint8Array(m!.memory.buffer, m!.output(), n))) : null;
}

let town: Town | null = null;
export function buildTown(): Town | null {
  if (town) return town;
  const m = (core as unknown as TownCore | undefined) ?? maker;
  if (typeof m?.town_len !== 'function') return null;
  const nums = (part: number) => {
    const n = m.town_len(part);
    return new Float64Array(m.memory.buffer, m.town_data(part), n).slice();
  };
  const [w, h, groundH, rec, head, per, sx, sy] = nums(0);
  const H = nums(1), I = nums(2), S = nums(3), W = nums(4);
  const n = m.town_len(5);
  const tiles = new TextDecoder('ascii').decode(new Uint8Array(m.memory.buffer, m.town_data(5), n).slice());
  const roofs = nums(6), no = m.town_len(7), owner = new Int16Array(m.memory.buffer, m.town_data(7), no).slice();
  m.town_free();
  const houses: House[] = [];
  for (let o = 0; o < H.length; o += rec) {
    const r = H.subarray(o, o + rec), levels: HouseLevel[] = [];
    for (let l = 0; l < r[15]; l++) {
      const q = head + l * per;
      levels.push({ kind: LEVEL_KIND[r[q]], elev: r[q + 1], x: r[q + 2], y: r[q + 3] });
    }
    houses.push({ id: houses.length, kind: HOUSE_KIND[r[0]], x: r[1], y: r[2], w: r[3], h: r[4], side: r[5], roof: r[6], seed: r[7],
      cut: r[8], cw: r[9], ch: r[10], door: { x: r[11], y: r[12] }, chimney: r[13] < 0 ? null : { x: r[13], y: r[14] }, levels, ground: r[16] });
  }
  for (let o = 0; o < roofs.length; o += 9) {
    const [id, x, y, w, h, eave, rise, dir, form] = roofs.subarray(o, o + 9), b = houses[id];
    if (form === 9) (b.chimneys ??= []).push({ x, y }); else (b.wings ??= []).push({ x, y, w, h, eave, rise, dir, form });
  }
  const items: TownItem[] = [];
  for (let o = 0; o < I.length; o += 8) items.push({ kind: I[o], x: I[o + 1], y: I[o + 2], rot: I[o + 3], w: I[o + 4], h: I[o + 5], house: I[o + 6], elev: I[o + 7] });
  const stairs: TownStair[] = [];
  for (let o = 0; o < S.length; o += 8) stairs.push({ ax: S[o], ay: S[o + 1], bx: S[o + 2], by: S[o + 3], house: S[o + 4], low: S[o + 5], dir: S[o + 6], run: S[o + 7] });
  const walls: TownWall[] = [];
  for (let o = 0; o < W.length;) {
    const k = W[o], len = W[o + 2], d = o + 3;
    if (k === 0) { const pts: [number, number][] = []; for (let i = 0; i < len; i++) pts.push([W[d + i * 2], W[d + i * 2 + 1]]); walls.push({ k: 'palicada', pts }); o = d + len * 2; }
    else if (k === 1) { walls.push({ k: 'portao', a: [W[d], W[d + 1]], b: [W[d + 2], W[d + 3]], c: [W[d + 4], W[d + 5]] }); o = d + 6; }
    else { if (k === 2) walls.push({ k: 'torre', x: W[d], y: W[d + 1], rot: W[d + 2] }); else walls.push({ k: 'muro', x: W[d], y: W[d + 1], w: W[d + 2], h: W[d + 3], gate: W[o + 1] }); o = d + 4; }
  }
  return town = { w, h, groundH, tiles, spawn: { x: sx, y: sy }, houses, items, stairs, walls, owner };
}
