import { core, numbers } from '../rust/core';
import type { Creature, Effect, GameState, SceneData, TileCode } from './types';
import { activeWorn } from './sintonia';
import { dist, isOpaqueTile, tileAt, tileGrids } from './grid';
import { townIndex, townOf } from './mapas';
import { isLit, lightsKey, townLamps } from './luzes';
import { sightScene, solidCells, veilAt, zoneLights } from './zonas';

// Luz e visão (Livro do Jogador, cap. 8 "Luz e Visão"):
// - iluminação: luz plena, penumbra (área de escuridão leve: desvantagem em Percepção pela visão)
//   e escuridão total (área de escuridão densa: quem tenta ver ali está efetivamente cego);
// - dia nublado = luz plena; nascer/pôr do sol = penumbra; noite (mesmo com lua) e masmorra = escuridão;
//   lua cheia particularmente brilhante = penumbra;
// - visão no escuro: dentro do alcance, escuridão conta como penumbra (só tons de cinza) e
//   penumbra como luz plena; percepção às cegas e visão verdadeira enxergam até na escuridão;
// - atacar um alvo que você não vê: desvantagem; ser atacado por quem você não vê: vantagem para ele.
// Distâncias em pés; 1 quadrado = 5 pés (1,5 m).

export interface Senses {
  darkvision?: number;
  blindsight?: number;
  truesight?: number;
  tremorsense?: number;
  /** Alcance da visão clara (pés), escrito na ficha. Sem ele, vale `sightRange`. */
  sight?: number;
}

export type LightId = 'torch' | 'lantern' | 'lamp' | 'candle' | 'light_spell' | 'produce_flame';

export interface LightSource {
  name: string;
  /** Raio de luz plena, em pés. */
  bright: number;
  /** Penumbra além da luz plena, em pés. */
  dim: number;
  /** Item que precisa estar no inventário para acender. */
  item?: string;
  /** Truque que precisa ser conhecido. */
  cantrip?: string;
}

export const LIGHT_SOURCES: Record<LightId, LightSource> = {
  torch: { name: 'Tocha', bright: 20, dim: 20, item: 'torch_item' },
  lantern: { name: 'Lanterna coberta', bright: 30, dim: 30, item: 'lantern' },
  lamp: { name: 'Lâmpada', bright: 15, dim: 30, item: 'lamp' },
  candle: { name: 'Vela', bright: 5, dim: 5, item: 'candle' },
  light_spell: { name: 'Luz (truque)', bright: 20, dim: 20, cantrip: 'light' },
  produce_flame: { name: 'Criar Chamas', bright: 10, dim: 10, cantrip: 'produce_flame' },
};

/** Luz dos objetos do cenário: tocha na parede e braseiro (como uma fogueira). */
export const PROP_LIGHT: Partial<Record<string, { bright: number; dim: number }>> = {
  torch: { bright: 20, dim: 20 },
  brazier: { bright: 20, dim: 20 },
};

export const DARK = 0, DIM = 1, BRIGHT = 2;
export type LightLevel = 0 | 1 | 2;
export const LIGHT_LABEL = ['escuridão', 'penumbra', 'luz plena'] as const;

/** O que o observador percebe em cada quadrado. */
export const SEEN_NONE = 0, SEEN_GRAY = 1, SEEN_DIM = 2, SEEN_FULL = 3;

const FT_PER_M = 1 / 0.3;

/** Lê "visão no escuro 18 m, percepção às cegas 3 m" (blocos do bestiário). */
export function parseSenses(text?: string): Senses {
  const out: Senses = {};
  if (!text) return out;
  const t = text.toLowerCase();
  const grab = (re: RegExp) => {
    const m = t.match(re);
    return m ? Math.round(parseFloat(m[1].replace(',', '.')) * FT_PER_M / 5) * 5 : undefined;
  };
  out.darkvision = grab(/vis[ãa]o no escuro\s+([\d.,]+)\s*m/);
  out.blindsight = grab(/percep[çc][ãa]o [àa]s cegas\s+([\d.,]+)\s*m/);
  out.truesight = grab(/vis[ãa]o verdadeira\s+([\d.,]+)\s*m/);
  out.tremorsense = grab(/sentido s[íi]smico\s+([\d.,]+)\s*m/);
  for (const k of Object.keys(out) as (keyof Senses)[]) if (!out[k]) delete out[k];
  return out;
}

/** Visão no escuro dos corpos usados pelos modelos antigos (sem ficha nem bloco). */
const BODY_DARKVISION: Record<string, number> = { elf: 60, dwarf: 60, goblin: 60, orc: 60, skeleton: 60, spider: 60 };

export function sensesOf(c: Creature): Senses {
  const own = ownSenses(c), fx: { senses?: Effect['senses'] }[] = [...(c.effects ?? []), ...activeWorn(c)].filter((e) => e.senses);
  if (!fx.length) return own;
  const best = (k: 'darkvision' | 'truesight') => Math.max(own[k] ?? 0, ...fx.map((e) => e.senses![k] ?? 0)) || undefined;
  return { ...own, darkvision: best('darkvision'), truesight: best('truesight') };
}

function ownSenses(c: Creature): Senses {
  if (c.senses) return c.senses;
  if (c.stat) return parseSenses(c.stat.senses);
  const dv = BODY_DARKVISION[c.look.body];
  return dv ? { darkvision: dv } : {};
}

export function sensesText(s: Senses): string {
  const m = (ft: number) => `${(ft * 0.3).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m`;
  return [
    s.darkvision ? `visão no escuro ${m(s.darkvision)}` : '',
    s.blindsight ? `percepção às cegas ${m(s.blindsight)}` : '',
    s.truesight ? `visão verdadeira ${m(s.truesight)}` : '',
    s.tremorsense ? `sentido sísmico ${m(s.tremorsense)}` : '',
  ].filter(Boolean).join(', ') || 'visão normal';
}

/** Visão clara padrão, em pés (18 m), quando a ficha não diz outra coisa. */
export const SIGHT_DEFAULT = 60;

/**
 * Alcance da visão clara da criatura, em pés: dentro desse círculo a tela mostra tudo nítido,
 * fora dele como penumbra. A decisão é do Rust (`sight_radius` em `rust/src/board.rs`).
 */
export function sightRange(c: Creature): number {
  const s = sensesOf(c);
  if (core?.sight_radius) return core.sight_radius(s.sight ?? 0, s.darkvision ?? 0, s.truesight ?? 0, s.blindsight ?? 0);
  if (s.sight && s.sight > 0) return s.sight;
  return Math.max(SIGHT_DEFAULT, s.darkvision ?? 0, s.truesight ?? 0, s.blindsight ?? 0);
}

export function ambientLight(sc: SceneData): LightLevel {
  if (sc.ambient === 'day') return BRIGHT;
  if (sc.ambient === 'dusk') return DIM;
  if (sc.ambient === 'night' && sc.moonlight) return DIM;
  return DARK;
}

const opaque = (sc: SceneData, x: number, y: number) => isOpaqueTile(tileAt(sc, x, y));

/** Linha de visão entre centros de quadrados; paredes bloqueiam (os extremos não contam). */
export function lineOfSight(sc: SceneData, ax: number, ay: number, bx: number, by: number): boolean {
  const dx = bx - ax, dy = by - ay;
  const n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) * 3);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = Math.floor(ax + 0.5 + dx * t), y = Math.floor(ay + 0.5 + dy * t);
    if ((x !== ax || y !== ay) && (x !== bx || y !== by) && opaque(sc, x, y)) return false;
  }
  return true;
}

/** Luz que a criatura carrega: fonte acesa, item que brilha ou magia (vale a mais forte). */
export function carriedLight(c: Creature): { bright: number; dim: number } | null {
  const all = [c.light && LIGHT_SOURCES[c.light], ...activeWorn(c).map((d) => d.glow), ...(c.effects ?? []).map((e) => e.glow)].filter((l) => !!l);
  return all.reduce<{ bright: number; dim: number } | null>((a, l) => (!a || l.bright > a.bright ? l : a), null);
}

/** Fontes de luz ativas na cena: objetos do cenário e criaturas com luz acesa. */
export function lightsIn(state: GameState, sceneId: string): { x: number; y: number; bright: number; dim: number }[] {
  const sc = state.scenes[sceneId];
  const out: { x: number; y: number; bright: number; dim: number }[] = [];
  if (!sc) return out;
  for (const p of sc.props) {
    const l = PROP_LIGHT[p.kind];
    if (l && isLit(sc, p.y * sc.w + p.x)) out.push({ x: p.x, y: p.y, ...l });
  }
  for (const c of Object.values(state.creatures)) {
    if (c.sceneId !== sceneId || c.dead) continue;
    const l = carriedLight(c);
    if (l) out.push({ x: c.x, y: c.y, bright: l.bright, dim: l.dim });
  }
  out.push(...zoneLights(state, sceneId));
  return out;
}

// ------------------------------------------------------------------ mapas grandes
// O Rust recebe só o recorte em volta de quem olha ou de quem ilumina; o resto da grade fica como está.

/** Alcance da vista nos mapas grandes, em casas (120 m): além disso a névoa de Baróvia esconde. */
export const TOWN_SIGHT = 80;

function cropped(sc: SceneData, x: number, y: number, r: number, run: (w: number, h: number, at: number, cells: Float64Array, map: (f: (i: number, k: number) => void) => void) => void) {
  const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), w = Math.min(sc.w - 1, x + r) - x0 + 1, h = Math.min(sc.h - 1, y + r) - y0 + 1;
  const { opaque } = tileGrids(sc), cells = new Float64Array(w * h);
  const map = (f: (i: number, k: number) => void) => { for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) f((y0 + b) * sc.w + x0 + a, b * w + a); };
  map((i, k) => { cells[k] = opaque[i]; });
  run(w, h, (y - y0) * w + x - x0, cells, map);
}

/** Acende uma fonte de luz na grade (fica o nível mais forte). */
function shine(sc: SceneData, g: Uint8Array, l: { x: number; y: number; bright: number; dim: number }) {
  if (!core) {
    const r = Math.floor((l.bright + l.dim) / 5);
    for (let y = Math.max(0, l.y - r); y <= Math.min(sc.h - 1, l.y + r); y++) for (let x = Math.max(0, l.x - r); x <= Math.min(sc.w - 1, l.x + r); x++) {
      const i = y * sc.w + x, lv = dist(l.x, l.y, x, y) * 5 <= l.bright ? BRIGHT : DIM;
      if (lv > g[i] && lineOfSight(sc, l.x, l.y, x, y)) g[i] = lv;
    }
    return;
  }
  cropped(sc, l.x, l.y, Math.floor((l.bright + l.dim) / 5), (w, h, at, cells, map) => {
    const n = w * h, data = numbers(2 * n + 4);
    data.set(cells);
    data.set([at % w, Math.floor(at / w), l.bright, l.dim], 2 * n);
    core!.illuminate(w, h, DARK);
    const out = numbers(2 * n + 4);
    map((i, k) => { if (out[n + k] > g[i]) g[i] = out[n + k]; });
  });
}

let still: { tiles: string; lit: string; ambient: LightLevel; grid: Uint8Array } | null = null;
/** Luz parada da cidade: a do céu (porões escuros, sótãos na penumbra) mais lampiões, lareiras e velas. */
function townLight(sc: SceneData): Uint8Array {
  const ambient = ambientLight(sc), lit = lightsKey(sc);
  if (still?.tiles !== sc.tiles || still.ambient !== ambient || still.lit !== lit) {
    const { cap } = townIndex(townOf(sc)!), grid = cap.map((c) => Math.min(c, ambient));
    for (const l of townLamps(sc)) if (grid[l.y * sc.w + l.x] < BRIGHT) shine(sc, grid, l);
    still = { tiles: sc.tiles, lit, ambient, grid };
  }
  return still.grid.slice();
}

/** Nível de luz de cada quadrado (0 escuridão, 1 penumbra, 2 luz plena). */
export function lightGrid(state: GameState, sceneId: string): Uint8Array {
  const sc = sightScene(state, sceneId);
  if (townOf(sc)) {
    const g = townLight(sc);
    for (const l of lightsIn(state, sceneId)) if (l.x >= 0 && l.y >= 0 && l.x < sc.w && l.y < sc.h && g[l.y * sc.w + l.x] < BRIGHT) shine(sc, g, l);
    return g;
  }
  const g = new Uint8Array(sc.w * sc.h).fill(ambientLight(sc));
  if (ambientLight(sc) === BRIGHT) return g;
  if (core) {
    const lamps = lightsIn(state, sceneId);
    const n = g.length, len = 2 * n + 4 * lamps.length;
    const data = numbers(len);
    for (let i = 0; i < n; i++) data[i] = Number(isOpaqueTile(sc.tiles[i] as TileCode));
    lamps.forEach((l, i) => data.set([l.x, l.y, l.bright, l.dim], 2 * n + 4 * i));
    core.illuminate(sc.w, sc.h, ambientLight(sc));
    g.set(numbers(len).subarray(n, 2 * n));
    return g;
  }
  for (const l of lightsIn(state, sceneId)) {
    const r = Math.floor((l.bright + l.dim) / 5);
    for (let y = Math.max(0, l.y - r); y <= Math.min(sc.h - 1, l.y + r); y++) {
      for (let x = Math.max(0, l.x - r); x <= Math.min(sc.w - 1, l.x + r); x++) {
        const i = y * sc.w + x;
        if (g[i] === BRIGHT) continue;
        const d = dist(l.x, l.y, x, y) * 5;
        const lv = d <= l.bright ? BRIGHT : d <= l.bright + l.dim ? DIM : DARK;
        if (lv > g[i] && lineOfSight(sc, l.x, l.y, x, y)) g[i] = lv;
      }
    }
  }
  return g;
}

const blind = (c: Creature) => c.conditions.includes('cego') || c.conditions.includes('inconsciente');

/**
 * O que a criatura percebe em cada quadrado da cena dela:
 * 0 nada, 1 só em tons de cinza (visão no escuro na escuridão), 2 penumbra, 3 normal.
 */
export function visionGrid(state: GameState, viewer: Creature, light = lightGrid(state, viewer.sceneId)): Uint8Array {
  const out = plainVision(state, viewer, light);
  // névoa e escuridão mágica: ninguém vê o que está dentro, e quem está dentro não vê nada
  if (!state.zones?.length) return out;
  const w = state.scenes[viewer.sceneId].w, s = sensesOf(viewer), inside = blinding(state, viewer, viewer.x, viewer.y, s);
  for (let i = 0; i < out.length; i++) {
    if (!out[i]) continue;
    const x = i % w, y = Math.floor(i / w), d = dist(viewer.x, viewer.y, x, y) * 5;
    if (d && !(s.blindsight && d <= s.blindsight) && (inside || blinding(state, viewer, x, y, s))) out[i] = SEEN_NONE;
  }
  return out;
}

/** A névoa ou a escuridão mágica desta casa cega o observador? */
function blinding(state: GameState, viewer: Creature, x: number, y: number, s: Senses): boolean {
  const v = veilAt(state, viewer.sceneId, x, y);
  return v === 'fog' || (v === 'dark' && !(s.truesight && dist(viewer.x, viewer.y, x, y) * 5 <= s.truesight) && !viewer.invocations?.includes('Visão Diabólica'));
}

function plainVision(state: GameState, viewer: Creature, light: Uint8Array): Uint8Array {
  const sc = sightScene(state, viewer.sceneId);
  const out = new Uint8Array(sc.w * sc.h);
  const s = sensesOf(viewer);
  const isBlind = blind(viewer);
  const inside = viewer.x >= 0 && viewer.y >= 0 && viewer.x < sc.w && viewer.y < sc.h, wide = !!sc.mapa;
  if (core && inside && wide) {
    cropped(sc, viewer.x, viewer.y, TOWN_SIGHT, (w, h, at, cells, map) => {
      const n = w * h, data = numbers(2 * n);
      data.set(cells);
      map((i, k) => { data[n + k] = light[i]; });
      core!.vision(w, h, at, isBlind, s.darkvision ?? 0, s.truesight ?? 0, s.blindsight ?? 0);
      const seen = numbers(2 * n);
      map((i, k) => { out[i] = seen[n + k]; });
    });
    return out;
  }
  if (core && inside) {
    const n = out.length, data = numbers(2 * n);
    for (let i = 0; i < n; i++) data[i] = Number(isOpaqueTile(sc.tiles[i] as TileCode));
    data.set(light, n);
    core.vision(sc.w, sc.h, viewer.y * sc.w + viewer.x, isBlind, s.darkvision ?? 0, s.truesight ?? 0, s.blindsight ?? 0);
    out.set(numbers(2 * n).subarray(n));
    return out;
  }
  const lim = wide ? TOWN_SIGHT : Infinity;
  for (let y = Math.max(0, viewer.y - lim); y < Math.min(sc.h, viewer.y + lim + 1); y++) {
    for (let x = Math.max(0, viewer.x - lim); x < Math.min(sc.w, viewer.x + lim + 1); x++) {
      const d = dist(viewer.x, viewer.y, x, y) * 5;
      if (d > 0 && !lineOfSight(sc, viewer.x, viewer.y, x, y)) continue;
      const i = y * sc.w + x;
      let v = SEEN_NONE;
      if (!isBlind) {
        const lv = light[i];
        const dv = !!s.darkvision && d <= s.darkvision;
        if (lv === BRIGHT) v = SEEN_FULL;
        else if (lv === DIM) v = dv ? SEEN_FULL : SEEN_DIM;
        else if (dv) v = SEEN_GRAY;
        if (s.truesight && d <= s.truesight) v = SEEN_FULL;
      }
      if (s.blindsight && d <= s.blindsight) v = Math.max(v, SEEN_DIM);
      if (d === 0) v = Math.max(v, SEEN_DIM);
      out[i] = v;
    }
  }
  return out;
}

/** Visão somada de várias criaturas (o grupo de um jogador). */
export function partyVision(state: GameState, viewers: Creature[], light: Uint8Array): Uint8Array | null {
  const sceneId = state.activeSceneId;
  const sc = state.scenes[sceneId];
  const mine = viewers.filter((c) => c.sceneId === sceneId && !c.dead);
  if (!sc || !mine.length) return null;
  const out = new Uint8Array(sc.w * sc.h);
  for (const c of mine) {
    const g = visionGrid(state, c, light);
    for (let i = 0; i < g.length; i++) if (g[i] > out[i]) out[i] = g[i];
  }
  return out;
}

/** A criatura `a` consegue ver (ou perceber) `b`? */
export function canSee(state: GameState, a: Creature, b: Creature, light?: Uint8Array, tremor = true): boolean {
  if (a.sceneId !== b.sceneId) return false;
  if (a.id === b.id) return true;
  if (!state.scenes[a.sceneId]) return false;
  const sc = sightScene(state, a.sceneId);
  const s = sensesOf(a);
  const d = dist(a.x, a.y, b.x, b.y) * 5;
  if (d > 0 && !lineOfSight(sc, a.x, a.y, b.x, b.y)) return tremor && !!s.tremorsense && d <= s.tremorsense;
  if (s.blindsight && d <= s.blindsight) return true;
  if (tremor && s.tremorsense && d <= s.tremorsense) return true;
  if (blind(a)) return false;
  if (d > 0 && (blinding(state, a, a.x, a.y, s) || blinding(state, a, b.x, b.y, s))) return false;
  if (b.conditions.includes('invisível') && !(s.truesight && d <= s.truesight) && !a.effects?.some((e) => e.spell === 'see_invisibility') && !b.conditions.includes('contornado')) return false;
  const lv = (light ?? lightGrid(state, a.sceneId))[b.y * sc.w + b.x];
  if (lv !== DARK) return true;
  return (!!s.darkvision && d <= s.darkvision) || (!!s.truesight && d <= s.truesight);
}

/** Nível de luz no quadrado de uma criatura. */
export function lightAt(state: GameState, c: Creature): LightLevel {
  const sc = state.scenes[c.sceneId];
  if (!sc) return BRIGHT;
  return lightGrid(state, c.sceneId)[c.y * sc.w + c.x] as LightLevel;
}

/** Pacotes de equipamento do Livro do Jogador que já trazem fontes de luz. */
const PACK_LIGHTS: Record<string, string[]> = {
  explorers_pack: ['torch_item'],
  dungeoneers_pack: ['torch_item'],
  burglars_pack: ['lantern', 'candle'],
  diplomats_pack: ['lamp'],
  entertainers_pack: ['candle'],
  priests_pack: ['candle'],
};

/** Fontes de luz que a criatura pode acender agora (item ou pacote no inventário, ou truque conhecido). */
export function lightOptions(c: Creature): LightId[] {
  const ids = [...c.inventory, ...Object.values(c.equipment)].filter(Boolean).map((i) => i!.itemId);
  const has = (id: string) => ids.some((x) => x === id || PACK_LIGHTS[x]?.includes(id));
  const knows = (id: string) => !!c.spellcasting?.cantrips.includes(id);
  return (Object.keys(LIGHT_SOURCES) as LightId[]).filter((k) => {
    const l = LIGHT_SOURCES[k];
    return (l.item && has(l.item)) || (l.cantrip && knows(l.cantrip));
  });
}

export type Lane = 'blocked' | 'clear' | 'interposed';
/** Pisos que param um disparo: paredes, portas fechadas e troncos (janela e móvel deixam passar). */
const SHOT = new Set('# MDt');
const solid = new Set(['tree', 'cypress', 'pillar', 'tower', 'ruin']);
export const laneHint = (lane: Lane) => lane === 'blocked' ? ' · sem linha de visão'
  : lane === 'interposed' ? ' · desvantagem (criatura na linha)' : '';

// Percorre os interiores das casas, ignorando o toque em um vértice isolado.
function trace(cells: Uint8Array, w: number, a: Creature, b: Creature): number {
  let { x, y } = a;
  const sx = Math.sign(b.x - x), sy = Math.sign(b.y - y);
  const dx = Math.abs(b.x - x), dy = Math.abs(b.y - y);
  let ix = 1, iy = 1, result = 0;
  while (x !== b.x || y !== b.y) {
    const u = ix * dy, v = iy * dx;
    if (u === v && cells[y * w + x + sx] === 1 && cells[(y + sy) * w + x] === 1) return 1;
    if (u <= v) { x += sx; ix += 2; }
    if (u >= v) { y += sy; iy += 2; }
    if (x === b.x && y === b.y) break;
    const cell = cells[y * w + x];
    if (cell === 1) return 1;
    if (cell === 2) result = 2;
  }
  return result;
}

// Uma grade por seleção de alvos. A autoridade recalcula no momento da ação.
export function rangedField(state: GameState, a: Creature): (b: Creature) => Lane {
  if (!state.scenes[a.sceneId]) return () => 'blocked';
  const sc = sightScene(state, a.sceneId);
  const { w, h } = sc;
  const inside = ({ x, y }: { x: number; y: number }) =>
    Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < w && y < h;
  if (!inside(a)) return () => 'blocked';
  const light = lightGrid(state, a.sceneId);
  const cells = new Uint8Array(w * h);
  for (let i = 0; i < cells.length; i++) cells[i] = Number(SHOT.has(sc.tiles[i]));
  for (const p of sc.props) if (solid.has(p.kind) && inside(p)) cells[p.y * w + p.x] = 1;
  for (const i of solidCells(state, a.sceneId)) cells[i] = 1;
  for (const c of Object.values(state.creatures)) {
    if (c.sceneId === a.sceneId && !c.dead && inside(c)) cells[c.y * w + c.x] ||= 2;
  }
  return (b) => {
    if (!inside(b) || !canSee(state, a, b, light, false)) return 'blocked';
    if (core) numbers(cells.length).set(cells);
    const kind = core ? core.sight(w, h, a.x, a.y, b.x, b.y) : trace(cells, w, a, b);
    return kind === 1 ? 'blocked' : kind === 2 ? 'interposed' : 'clear';
  };
}
