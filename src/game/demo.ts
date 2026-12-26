import type { Container, Creature, GameState, Prop, PropKind, SceneData, TileCode } from './types';
import { DEFAULT_RULES } from './rules';
import { creatureFromTemplate } from './templates';
import { BUILTIN_MONSTER } from './dnd/bestiario';
import { monsterToCreature } from './dnd/monstros';
import { inst, newUid } from './items';
import { newTownScene } from './mapas';

// Campanha de demonstração: uma clareira noturna com rio e acampamento de bandidos,
// e uma masmorra (templo submerso) com esqueletos e um chefe.

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeScene(id: string, name: string, w: number, h: number, fill: TileCode, ambient: SceneData['ambient']): SceneData {
  return { id, name, w, h, tiles: fill.repeat(w * h), props: [], ambient, weather: 'clear', spawn: { x: 2, y: 2 } };
}

function prop(s: SceneData, kind: PropKind, x: number, y: number, rand: () => number, scale?: number) {
  const p: Prop = { id: newUid('p'), kind, x, y, rot: rand() * Math.PI * 2, scale: scale ?? 0.85 + rand() * 0.35 };
  s.props.push(p);
}

function outdoor(): SceneData {
  const s = makeScene('clareira', 'Clareira dos Ciprestes', 40, 34, 'g', 'night');
  s.mapPos = { x: 0.3, y: 0.42 };
  const r = seeded(7);
  const arr = s.tiles.split('') as TileCode[];
  const set = (x: number, y: number, t: TileCode) => { if (x >= 0 && y >= 0 && x < s.w && y < s.h) arr[y * s.w + x] = t; };
  // rio sinuoso
  for (let y = 0; y < s.h; y++) {
    const cx = Math.round(27 + Math.sin(y * 0.28) * 3 + Math.sin(y * 0.11) * 2);
    for (let dx = -1; dx <= 1; dx++) set(cx + dx, y, 'w');
    if (r() < 0.4) set(cx + 2, y, 'w');
  }
  // ponte
  for (let x = 23; x <= 32; x++) if (arr[16 * s.w + x] === 'w') { arr[16 * s.w + x] = 'b'; arr[17 * s.w + x] = 'b'; }
  // trilha de terra
  for (let x = 1; x < 24; x++) {
    const y = Math.round(16 + Math.sin(x * 0.3) * 1.5);
    set(x, y, 'd'); set(x, y + 1, 'd');
    if (r() < 0.3) set(x, y - 1, 'd');
  }
  for (let x = 33; x < 39; x++) { set(x, 16, 'd'); set(x, 17, 'd'); }
  // clareira do acampamento (terra)
  for (let y = 5; y < 11; y++) for (let x = 6; x < 14; x++) if ((x - 10) ** 2 / 16 + (y - 8) ** 2 / 9 < 1 && r() < 0.8) set(x, y, 'd');
  // ruína: piso de pedra e torre
  for (let y = 22; y < 29; y++) for (let x = 8; x < 16; x++) if (r() < 0.75) set(x, y, 's');
  // entrada da masmorra
  for (let y = 5; y < 9; y++) for (let x = 33; x < 37; x++) set(x, y, 's');
  s.tiles = arr.join('');

  // vegetação
  const occupied = new Set<string>();
  const free = (x: number, y: number) => {
    const t = arr[y * s.w + x];
    return (t === 'g') && !occupied.has(`${x},${y}`);
  };
  const place = (kind: PropKind, x: number, y: number, scale?: number) => {
    occupied.add(`${x},${y}`);
    prop(s, kind, x, y, r, scale);
  };
  // fileira de ciprestes
  for (let i = 0; i < 9; i++) { const x = 2 + i * 2, y = 1 + (i % 2); if (free(x, y)) place('cypress', x, y); }
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(r() * s.w), y = Math.floor(r() * s.h);
    if (!free(x, y)) continue;
    if (Math.abs(x - 10) < 5 && Math.abs(y - 8) < 4) continue;
    if (Math.abs(y - 16.5) < 2.5) continue;
    if (x > 6 && x < 17 && y > 20 && y < 30) continue;
    const k = r();
    place(k < 0.4 ? 'cypress' : k < 0.66 ? 'tree' : k < 0.8 ? 'deadtree' : 'rock', x, y);
  }
  // cemitério esquecido junto da ruína
  for (const [x, y] of [[16, 25], [18, 25], [16, 27], [18, 27], [20, 26]]) if (free(x, y)) place('grave', x, y);
  if (free(19, 29)) place('deadtree', 19, 29, 1.2);
  // estandarte dos bandidos e ossos na entrada da masmorra
  if (free(12, 6)) place('banner', 12, 6);
  for (const [x, y] of [[32, 7], [37, 6]]) if (free(x, y)) place('bones', x, y);
  // ruína
  place('tower', 9, 23, 1);
  place('ruin', 14, 22, 1);
  place('ruin', 13, 28, 1);
  place('pillar', 11, 26, 1);
  place('torch', 12, 24, 1);
  // acampamento
  place('brazier', 10, 8, 1);
  place('torch', 7, 6, 1);
  place('torch', 13, 10, 1);
  // entrada da masmorra
  place('pillar', 33, 5, 1.1);
  place('pillar', 36, 5, 1.1);
  place('stairs', 34, 6, 1);
  place('torch', 33, 8, 1);
  place('torch', 36, 8, 1);
  s.spawn = { x: 3, y: 17 };
  return s;
}

function dungeon(): SceneData {
  const s = makeScene('templo', 'Templo Submerso', 36, 30, ' ', 'night');
  s.mapPos = { x: 0.68, y: 0.62 };
  const r = seeded(42);
  const arr = s.tiles.split('') as TileCode[];
  const set = (x: number, y: number, t: TileCode) => { if (x >= 0 && y >= 0 && x < s.w && y < s.h) arr[y * s.w + x] = t; };
  const room = (x0: number, y0: number, w: number, h: number) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, 's'); };
  const corridor = (x0: number, y0: number, x1: number, y1: number) => {
    let x = x0, y = y0;
    while (x !== x1) { set(x, y, 's'); set(x, y + 1, 's'); x += Math.sign(x1 - x); }
    while (y !== y1) { set(x, y, 's'); set(x + 1, y, 's'); y += Math.sign(y1 - y); }
    set(x, y, 's');
  };
  room(2, 2, 7, 6);      // entrada
  room(14, 2, 9, 7);     // sala dos esqueletos
  room(27, 3, 7, 9);     // cripta
  room(3, 14, 10, 8);    // salão inundado
  room(17, 15, 15, 12);  // salão do chefe
  corridor(8, 4, 14, 4);
  corridor(22, 5, 27, 5);
  corridor(5, 7, 5, 14);
  corridor(12, 17, 17, 17);
  corridor(29, 11, 29, 15);
  // água no salão inundado
  for (let y = 16; y < 21; y++) for (let x = 5; x < 11; x++) if (r() < 0.85) set(x, y, 'w');
  // paredes em volta do piso
  const W = s.w, H = s.h;
  const isFloor = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && (arr[y * W + x] === 's' || arr[y * W + x] === 'w');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (arr[y * W + x] !== ' ') continue;
    let near = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (isFloor(x + dx, y + dy)) near = true;
    if (near) arr[y * W + x] = '#';
  }
  s.tiles = arr.join('');
  // pilares e tochas
  for (const [x, y] of [[16, 3], [20, 3], [16, 7], [20, 7], [20, 17], [28, 17], [20, 24], [28, 24]]) prop(s, 'pillar', x, y, r, 1);
  for (const [x, y] of [[2, 2], [8, 7], [14, 2], [22, 8], [27, 3], [33, 11], [3, 14], [12, 21], [17, 15], [31, 15], [17, 26], [31, 26]]) prop(s, 'torch', x, y, r, 1);
  prop(s, 'brazier', 24, 20, r, 1.2);
  for (const [x, y] of [[29, 5], [32, 9], [15, 6], [7, 19], [26, 25]]) prop(s, 'bones', x, y, r, 1);
  for (const [x, y] of [[22, 15], [26, 15]]) prop(s, 'banner', x, y, r, 1);
  s.spawn = { x: 4, y: 4 };
  return s;
}

export function newDemoCampaign(name = 'Campanha de Demonstração'): GameState {
  const a = outdoor();
  const b = dungeon();
  const creatures: Record<string, Creature> = {};
  const add = (tid: string, sceneId: string, x: number, y: number, patch: Partial<Creature> = {}) => {
    // criaturas do bestiário quando existem (bloco completo); senão, os modelos antigos
    const c = BUILTIN_MONSTER[tid] ? monsterToCreature(BUILTIN_MONSTER[tid], sceneId, x, y) : creatureFromTemplate(tid, sceneId, x, y);
    Object.assign(c, patch);
    creatures[c.id] = c;
    return c;
  };
  // acampamento de bandidos
  add('bandit_captain', 'clareira', 11, 7, { name: 'Varn Mão-Leve' });
  add('bandit', 'clareira', 8, 9);
  add('bandit', 'clareira', 12, 9);
  add('merchant', 'clareira', 5, 15, { name: 'Otto, o Mercador' });
  add('guard', 'clareira', 33, 9, { name: 'Sentinela Bren' });
  add('wolf', 'clareira', 30, 27);
  add('giant_spider', 'clareira', 18, 28);
  // masmorra
  add('skeleton', 'templo', 17, 4);
  add('skeleton', 'templo', 19, 5);
  add('skeleton', 'templo', 30, 7);
  add('goblin', 'templo', 7, 17);
  add('goblin', 'templo', 9, 19);
  add('boss_knight', 'templo', 24, 22);

  const containers: Record<string, Container> = {};
  const chest = (sceneId: string, x: number, y: number, items: string[], gold: number, name = 'Baú', locked = false) => {
    const id = newUid('b');
    containers[id] = { id, name, kind: 'chest', sceneId, x, y, rot: 0, items: items.map((i) => inst(i)), gold, open: false, locked };
  };
  chest('clareira', 9, 6, ['potion_heal', 'ruby', 'stew', 'letter'], 35, 'Baú dos Bandidos');
  chest('clareira', 10, 25, ['map_scrap', 'shortbow', 'arrows'], 12, 'Baú Coberto de Musgo');
  chest('templo', 32, 4, ['potion_greater', 'gold_idol', 'silver_ring'], 80, 'Sarcófago Dourado');
  chest('templo', 6, 3, ['torch_item', 'ration', 'rope'], 5, 'Caixote');
  chest('templo', 29, 25, ['ember_blade', 'ruby', 'ruby'], 150, 'Tesouro do Cavaleiro', true);

  const now = Date.now();
  return {
    version: 1,
    rev: 1,
    campaign: { id: newUid('camp'), name, createdAt: now, updatedAt: now },
    rules: structuredClone(DEFAULT_RULES),
    scenes: { [a.id]: a, [b.id]: b },
    activeSceneId: a.id,
    creatures,
    containers,
    players: {},
    canMove: {},
    combat: null,
    log: [{ id: 1, t: now, kind: 'system', text: `Campanha "${name}" criada.` }],
    decisions: [],
    nextLogId: 2,
  };
}

/** Campanha que já começa em Vallaki; null se o navegador não monta o mapa. */
export function newTownCampaign(name: string): GameState | null {
  const st = newBlankCampaign(name), sc = newTownScene(newUid('s'));
  if (!sc) return null;
  sc.mapPos = { x: 0.5, y: 0.5 };
  st.scenes = { [sc.id]: sc };
  st.activeSceneId = sc.id;
  return st;
}

export function newBlankCampaign(name: string): GameState {
  const st = newDemoCampaign(name);
  const sc = makeScene('inicio', 'Novo Cenário', 30, 24, 'g', 'night');
  sc.spawn = { x: 15, y: 12 };
  sc.mapPos = { x: 0.5, y: 0.5 };
  st.scenes = { [sc.id]: sc };
  st.activeSceneId = sc.id;
  st.creatures = {};
  st.containers = {};
  return st;
}
