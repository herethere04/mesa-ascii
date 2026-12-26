import type { SceneData } from './types';
import { core } from '../rust/core';
import type { TownItem } from '../rust/town';
import { roll, townOf } from './mapas';

// Fontes de luz fixas do mapa (lampiões, lareiras, velas, tochas e braseiros) e quais estão apagadas.
// A cena guarda só a regra geral e as casas que fogem dela. De dia, as da rua ficam apagadas.

export interface Fixture { x: number; y: number; name: string; /** alcances em pés (0 = só enfeite) */ bright: number; dim: number; lit: boolean; /** Casa da porta: a lanterna pendurada ao lado dela. */ door?: boolean }

const FIRE = { bright: 20, dim: 20 }, CANDLE = { bright: 5, dim: 5 };
const KINDS: Record<number, { name: string; bright: number; dim: number }> = {
  9: { name: 'Lareira', ...FIRE }, 21: { name: 'Lampião', ...FIRE }, 33: { name: 'Candelabro', ...FIRE }, 63: { name: 'Braseiro', ...FIRE },
  12: { name: 'Velas do altar', ...CANDLE }, 16: { name: 'Vela da escrivaninha', ...CANDLE }, 52: { name: 'Velas do círculo', ...CANDLE },
  5: { name: 'Vela da mesa', ...CANDLE }, 6: { name: 'Vela da mesa', ...CANDLE }, 61: { name: 'Velas da mesa', ...CANDLE },
};
/** Lampião e braseiro da cidade ficam na rua. */
const STREET = { 21: 1, 63: 1 };
const PROPS: Partial<Record<string, { name: string; bright: number; dim: number }>> = { torch: { name: 'Tocha', ...FIRE }, brazier: { name: 'Braseiro', ...FIRE } };

/** As mesas só têm vela quando o sorteio da louça (things.ts) põe uma. */
function hasFlame(it: TownItem) {
  if (it.kind !== 5 && it.kind !== 6 && it.kind !== 61) return !!KINDS[it.kind];
  const seed = it.x * 13 + it.y * 7, W = it.kind === 6 ? 0.8 : it.rot % 2 ? it.h : it.w;
  if (it.kind === 61 && W > 1) return true;
  for (let i = 0; i < W * 3; i++) if (roll(seed, i + 60) >= 0.75) return true;
  return false;
}

interface Built { street: Set<number>; at: Map<number, TownItem | 'door'>; shine: { key: number; x: number; y: number; bright: number; dim: number }[] }
const built = new WeakMap<object, Built>();
function fixtures(sc: SceneData): Built | null {
  const t = townOf(sc);
  if (!t) return null;
  let b = built.get(t);
  if (b) return b;
  built.set(t, b = { at: new Map(), shine: [], street: new Set() });
  // as portas entram primeiro: um móvel na mesma casa vale mais
  for (const h of t.houses) if (h.kind in LANTERN) { const l = h.levels[h.ground]; const key = (l.y + h.door.y) * t.w + l.x + h.door.x; b.at.set(key, 'door'); b.street.add(key); }
  for (const it of t.items) {
    if (!hasFlame(it)) continue;
    const k = KINDS[it.kind], key = it.y * t.w + it.x;
    if (it.kind in STREET) b.street.add(key);
    for (let y = 0; y < it.h; y++) for (let x = 0; x < it.w; x++) b.at.set(key + y * t.w + x, it);
    // a vela ilumina de um ponto só; a lareira larga, de cada casa
    if (k.bright < 20) b.shine.push({ key, x: it.x + (it.w >> 1), y: it.y + (it.h >> 1), bright: k.bright, dim: k.dim });
    else for (let y = 0; y < it.h; y++) for (let x = 0; x < it.w; x++) b.shine.push({ key, x: it.x + x, y: it.y + y, bright: k.bright, dim: k.dim });
  }
  return b;
}
/** Construções com lanterna de ferro na porta (porch.ts). */
export const LANTERN: Record<string, number> = { casa: 0.6, eleL: 0.6, casarao: 0.7, geminada: 0.3, estalagem: 1, solar: 1, funeraria: 1, mansao: 1 };

const sets = new WeakMap<number[], Set<number>>();
function has(list: number[] | undefined, key: number) {
  if (!list?.length) return false;
  let s = sets.get(list);
  if (!s) sets.set(list, s = new Set(list));
  return s.has(key);
}
/** Fonte ao ar livre: lampião, braseiro, lanterna da porta, e tocha ou braseiro que o mestre pôs fora das casas. */
function outside(sc: SceneData, key: number) {
  const f = fixtures(sc);
  return !f || f.street.has(key) || (!f.at.has(key) && !townOf(sc)!.owner[key]);
}
/** A fonte desta casa (a de cima e à esquerda, nas grandes) está acesa? */
export function isLit(sc: SceneData, key: number) {
  const l = sc.luzes, sun = sc.ambient === 'day' && outside(sc, key), hand = sun && has(l?.dia, key), off = !!l?.off, flip = has(l?.flip, key);
  if (core?.fixture_lit) return core.fixture_lit(+off, +flip, +sun, +hand) === 1;
  return sun ? hand : off === flip;
}
/** Muda quando alguma luz acende ou apaga. */
export const lightsKey = (sc: SceneData) => (sc.ambient === 'day' ? `dia${sc.luzes?.dia?.join() ?? ''};` : '') + (sc.luzes ? `${sc.luzes.off ? 1 : 0}:${sc.luzes.flip.join()}` : '');

/** Lampiões, lareiras e velas acesos da cidade, para a luz das regras. */
export const townLamps = (sc: SceneData) => (fixtures(sc)?.shine ?? []).filter((l) => isLit(sc, l.key));

/** A fonte de luz que ocupa esta casa da grade. */
export function fixtureAt(sc: SceneData, x: number, y: number): Fixture | null {
  const p = sc.props.find((q) => q.x === x && q.y === y && PROPS[q.kind]);
  if (p) return { x, y, ...PROPS[p.kind]!, lit: isLit(sc, y * sc.w + x) };
  const it = fixtures(sc)?.at.get(y * sc.w + x);
  if (!it) return null;
  if (it === 'door') return { x, y, name: 'Lanterna da porta', bright: 0, dim: 0, door: true, lit: isLit(sc, y * sc.w + x) };
  return { x: it.x, y: it.y, ...KINDS[it.kind], lit: isLit(sc, it.y * sc.w + it.x) };
}

/** Acende ou apaga uma fonte (`key`), ou todas (sem `key`). */
export function setLights(sc: SceneData, on: boolean, key?: number) {
  if (key === undefined) { if (on) delete sc.luzes; else sc.luzes = { off: true, flip: [] }; return; }
  const off = sc.luzes?.off ?? false, sun = sc.ambient === 'day' && outside(sc, key);
  const flip = new Set(sc.luzes?.flip), dia = new Set(sc.luzes?.dia), sorted = (s: Set<number>) => [...s].sort((a, b) => a - b);
  if (sun) { if (on) dia.add(key); else dia.delete(key); } else if (on === off) flip.add(key); else flip.delete(key);
  if (off || flip.size || dia.size) sc.luzes = { off, flip: sorted(flip), ...(dia.size && { dia: sorted(dia) }) }; else delete sc.luzes;
}
/** Mudou a hora: o que foi aceso à mão de dia deixa de contar. */
export function forgetDaylight(sc: SceneData) {
  if (!sc.luzes?.dia) return;
  const { off, flip } = sc.luzes;
  if (off || flip.length) sc.luzes = { off, flip }; else delete sc.luzes;
}
