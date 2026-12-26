import type { GameState, SceneData } from './types';
import { buildTown, type House, type HouseLevel, type Town } from '../rust/town';

// Mapas prontos, gerados em Rust. A cena guarda só o nome do mapa: os pisos não vão para o salvamento
// nem para a rede, apenas as casas que mudaram (portas abertas, chão pintado pelo mestre).

export type MapaId = 'vallaki';

/** Sorteio fixo dos detalhes do mapa: o mesmo número para a mesma semente. */
export const roll = (seed: number, n: number) => { const s = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453; return s - Math.floor(s); };

/** A cidade desta cena, ou null nas cenas comuns. */
export const townOf = (sc: SceneData | undefined): Town | null => (sc?.mapa === 'vallaki' ? buildTown() : null);

export function newTownScene(id: string, name = 'Vallaki'): SceneData | null {
  const t = buildTown();
  return t && { id, name, w: t.w, h: t.h, tiles: t.tiles, props: [], ambient: 'day', weather: 'clear', spawn: { ...t.spawn }, mapa: 'vallaki' };
}

let changed: { tiles: string; edits: Record<number, string> } | null = null;
function editsOf(t: Town, tiles: string) {
  if (tiles === t.tiles) return {};
  if (changed?.tiles === tiles) return changed.edits;
  const edits: Record<number, string> = {};
  for (let i = 0; i < tiles.length; i++) if (tiles.charCodeAt(i) !== t.tiles.charCodeAt(i)) edits[i] = tiles[i];
  changed = { tiles, edits };
  return edits;
}

const eachScene = (g: GameState, f: (sc: SceneData) => SceneData): GameState =>
  Object.values(g.scenes).some((sc) => sc.mapa) ? { ...g, scenes: Object.fromEntries(Object.entries(g.scenes).map(([k, sc]) => [k, sc.mapa ? f(sc) : sc])) } : g;

/** Estado para guardar ou mandar: mapas prontos vão sem os pisos. */
export const packMaps = (g: GameState) => eachScene(g, (sc) => {
  const t = townOf(sc);
  return t && sc.tiles.length === t.tiles.length ? { ...sc, tiles: '', edits: editsOf(t, sc.tiles) } : sc;
});

/** Refaz os pisos dos mapas prontos ao receber ou abrir uma campanha. */
export const unpackMaps = (g: GameState) => eachScene(g, (sc) => {
  if (sc.tiles) return sc;
  const t = townOf(sc);
  if (!t) throw new Error('Este mapa precisa do núcleo em WebAssembly.');
  const { edits, ...rest } = sc;
  let tiles = t.tiles;
  if (edits && Object.keys(edits).length) {
    // o mapa pode ter mudado de versão: porta aberta ou fechada só vale onde ainda há porta
    const door = (v: string) => v === 'D' || v === 'O';
    const a = t.tiles.split('');
    for (const [i, c] of Object.entries(edits)) if (+i < a.length && typeof c === 'string' && c.length === 1 && (!door(c) || door(a[+i]))) a[+i] = c;
    tiles = a.join('');
  }
  return { ...rest, w: t.w, h: t.h, tiles };
});

// ------------------------------------------------------------------ andares

export interface Place { house: House; level: number; info: HouseLevel }

interface Index { house: Int16Array; level: Int8Array; links: Map<number, number>; run: Map<number, number>; cap: Uint8Array }
const indexes = new WeakMap<Town, Index>();
/** Índices por casa da grade: de que construção e andar ela é, escadas, luz máxima do dia e lampiões. */
export function townIndex(t: Town): Index {
  let ix = indexes.get(t);
  if (ix) return ix;
  const n = t.w * t.h;
  ix = { house: new Int16Array(n).fill(-1), level: new Int8Array(n), links: new Map(), run: new Map(), cap: new Uint8Array(n).fill(2, 0, t.w * t.groundH) };
  for (const h of t.houses) h.levels.forEach((l, k) => {
    const cap = l.kind === 'porao' ? 0 : l.kind === 'sotao' ? 1 : 2;
    for (let y = 0; y < h.h; y++) for (let x = 0; x < h.w; x++) {
      const i = (l.y + y) * t.w + l.x + x;
      if (t.owner[i] !== h.id * 8 + k + 1) continue;
      ix!.house[i] = h.id; ix!.level[i] = k; ix!.cap[i] = cap;
    }
  });
  const DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  for (const s of t.stairs) {
    const a = s.ay * t.w + s.ax, b = s.by * t.w + s.bx, [dx, dy] = DIR[s.dir];
    ix.links.set(a, b); ix.links.set(b, a);
    // os degraus (embaixo) e o vão (em cima) também servem de alvo do clique
    for (let k = 1; k <= s.run; k++) {
      ix.run.set((s.ay + dy * k) * t.w + s.ax + dx * k, b);
      ix.run.set((s.by - dy * k) * t.w + s.bx - dx * k, a);
    }
  }
  indexes.set(t, ix);
  return ix;
}

/** Em que construção e andar fica esta casa da grade (null na rua). */
export function placeAt(sc: SceneData, x: number, y: number): Place | null {
  const t = townOf(sc);
  if (!t || x < 0 || y < 0 || x >= t.w || y >= t.h) return null;
  const ix = townIndex(t), i = y * t.w + x, id = ix.house[i];
  if (id < 0) return null;
  const house = t.houses[id], level = ix.level[i];
  return { house, level, info: house.levels[level] };
}

const NAMES: Record<HouseLevel['kind'], string> = { porao: 'Porão', terreo: 'Térreo', andar: '1º andar', sotao: 'Sótão', palheiro: 'Palheiro', torre: 'Torre' };
export function levelName(h: House, k: number) {
  const l = h.levels[k];
  if (l.kind === 'torre') return k === h.levels.length - 1 ? 'Campanário' : 'Sala dos sinos';
  return l.kind === 'porao' && (h.kind === 'igreja' || h.kind === 'capela') ? 'Cripta' : NAMES[l.kind];
}
export const HOUSE_NAMES: Record<House['kind'], string> = {
  casa: 'Casa', geminada: 'Casa estreita', casarao: 'Casarão', ele: 'Casa com pátio', anexo: 'Depósito', celeiro: 'Celeiro',
  igreja: 'Igreja de Santo Andral', mansao: 'Mansão do Burgomestre', estalagem: 'Estalagem Água Azul', capela: 'Capela', solar: 'Solar Wachter', funeraria: 'Oficina de Caixões',
};
