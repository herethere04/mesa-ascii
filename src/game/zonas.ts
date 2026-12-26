import type { Ability, Creature, Effect, GameState, SceneData, Zone } from './types';
import type { SpellDef } from './dnd/tipos';
import { dist, isOpaqueTile, isWalkableTile, tileAt } from './grid';

// Magias que ficam no mapa: névoa, teias, muralhas, luzes. Aqui, a tabela e as consultas (terreno, visão, luz);
// o motor cria, dispara o dano e apaga (engine.ts).

export interface ZoneDef {
  /** Anda com o conjurador. */
  follow?: boolean;
  /** Muralha: comprimento em casas (a orientação é escolhida ao conjurar). */
  wall?: number;
  /** Raio próprio em casas, quando a área da ficha não serve; `grow`: casas a mais por nível de espaço. */
  radius?: number;
  grow?: number;
  /** Terreno difícil. */
  difficult?: boolean;
  /** Ninguém vê dentro nem através. `dark`: escuridão mágica (visão verdadeira e Visão Diabólica enxergam). */
  veil?: 'fog' | 'dark' | 'wall';
  /** Não dá para atravessar. */
  solid?: boolean;
  /** Barra criaturas vivas (Redoma Antivida), as de outros planos (Círculo Mágico) ou todo inimigo (Cabana). */
  ward?: 'living' | 'outsider' | 'foe';
  /** Magias não saem nem entram: até este nível de espaço (9 = todas). */
  shield?: number;
  silence?: boolean;
  /** Luz plena, em pés. */
  light?: number;
  /** Só pega inimigos. */
  foes?: boolean;
  /** Quando machuca: entrar, começar ou terminar o turno, cada casa andada. */
  when?: ('enter' | 'start' | 'end' | 'step')[];
  dice?: string;
  /** Sem resistência: o dano é direto. */
  sure?: boolean;
  save?: Ability;
  cond?: string;
  fx?: Partial<Effect>;
  /** Empurra casas para longe do conjurador. */
  push?: number;
  /** Só começa a agir depois de conjurada: ninguém testa na hora. */
  later?: boolean;
  /** Dura só tantas rodadas (magias instantâneas que mudam o chão). */
  rounds?: number;
  /** Quantas vezes age antes de acabar; `burst`: quando dispara, pega todo mundo dentro. */
  charges?: number;
  burst?: boolean;
  /** Ataque com magia em vez de resistência (Cão Fiel). */
  strike?: boolean;
  /** Só avisa quem conjurou. */
  alarm?: boolean;
  /** Outro dano no fim do turno (Fome de Hadar). */
  close?: { dice: string; type: string; save?: Ability };
}

export const ZONES: Record<string, ZoneDef> = {
  fog_cloud: { veil: 'fog', grow: 4 }, darkness: { veil: 'dark' }, silence: { silence: true }, daylight: { light: 60, radius: 12 },
  stinking_cloud: { later: true, veil: 'fog', when: ['start'], cond: 'nauseado', fx: { ttlOwnEnds: 1, conc: false } },
  cloudkill: { later: true, veil: 'fog', when: ['enter', 'start'] }, incendiary_cloud: { veil: 'fog', when: ['enter', 'end'] },
  insect_plague: { difficult: true, when: ['enter', 'end'] }, sleet_storm: { later: true, veil: 'fog', difficult: true, when: ['enter', 'start'], cond: 'caído', fx: { conc: false } },
  entangle: { difficult: true }, plant_growth: { difficult: true }, web: { later: true, difficult: true, when: ['enter', 'start'], cond: 'impedido' },
  grease: { difficult: true, when: ['enter', 'end'], cond: 'caído', fx: { conc: false } }, spike_growth: { difficult: true, when: ['step'], dice: '2d4', sure: true },
  evards_black_tentacles: { later: true, difficult: true, when: ['enter', 'start'], cond: 'impedido' }, earthquake: { difficult: true, when: ['end'], save: 'dex', cond: 'caído', fx: { conc: false } },
  moonbeam: { later: true, when: ['enter', 'start'], light: 5 }, flaming_sphere: { later: true, radius: 1, when: ['end'], light: 20 }, cloud_of_daggers: { later: true, radius: 0, when: ['enter', 'start'], sure: true },
  spirit_guardians: { later: true, follow: true, foes: true, difficult: true, when: ['enter', 'start'] },
  wall_of_fire: { wall: 12, veil: 'wall', when: ['enter', 'end'], sure: true, light: 20 }, blade_barrier: { later: true, wall: 20, difficult: true, when: ['enter', 'start'] },
  wall_of_thorns: { wall: 12, veil: 'wall', difficult: true, when: ['enter'] }, wall_of_stone: { later: true, wall: 12, veil: 'wall', solid: true }, wall_of_ice: { wall: 12, solid: true },
  wall_of_force: { wall: 10, solid: true }, prismatic_wall: { later: true, wall: 18, veil: 'wall', solid: true, light: 100 }, wind_wall: { wall: 10 },
  gust_of_wind: { later: true, when: ['start'], push: 3, save: 'str', difficult: true }, zone_of_truth: { later: true, when: ['enter', 'start'], save: 'cha', cond: 'só a verdade' },
  antilife_shell: { follow: true, radius: 2, ward: 'living' }, globe_of_invulnerability: { follow: true, radius: 2, shield: 5 }, antimagic_field: { follow: true, radius: 2, shield: 9 },
  hunger_of_hadar: { later: true, veil: 'fog', difficult: true, when: ['start', 'end'], sure: true, close: { dice: '2d6', type: 'ácido', save: 'dex' } },
  ice_storm: { difficult: true, rounds: 2 }, storm_of_vengeance: { difficult: true, when: ['start'], sure: true, dice: '2d6' },
  guardian_of_faith: { later: true, foes: true, radius: 2, when: ['enter', 'start'], charges: 3 }, cordon_of_arrows: { later: true, foes: true, radius: 6, when: ['enter', 'end'], charges: 4 },
  mordenkainens_faithful_hound: { foes: true, radius: 1, when: ['start'], strike: true }, alarm: { foes: true, when: ['enter'], alarm: true },
  glyph_of_warding: { later: true, foes: true, radius: 2, when: ['enter'], charges: 1, burst: true }, symbol: { foes: true, when: ['enter'], charges: 1, burst: true, dice: '10d10', save: 'con' },
  magic_circle: { ward: 'outsider' }, leomunds_tiny_hut: { radius: 2, ward: 'foe', shield: 9 },
  hallow: { radius: 12, ward: 'outsider' }, forbiddance: { later: true, foes: true, radius: 12, when: ['enter', 'start'], sure: true, dice: '5d10' },
  dancing_lights: { radius: 0, light: 10 }, continual_flame: { radius: 0, light: 20 },
};
/** Vai para uma casa do mapa: a magia pede um ponto, não uma criatura. */
export const placed = (id: string) => !!ZONES[id] && !ZONES[id].follow;

/** Casas da zona a partir do centro, sem atravessar parede. `along`: a muralha segue a direção do conjurador. */
export function zoneCells(sc: SceneData, sp: SpellDef, area: { shape: string; size: number } | null, L: number, c: { x: number; y: number }, at: { x: number; y: number }, along = false): number[] {
  const Z = ZONES[sp.id], out: number[] = [];
  const add = (x: number, y: number) => { if (isWalkableTile(tileAt(sc, x, y)) && open(sc, at, x, y)) out.push(y * sc.w + x); };
  if (Z.wall || area?.shape === 'line') {
    // muralha atravessada na frente do conjurador (ou seguindo a mira); linha de vento sempre segue
    let dx = Math.sign(at.x - c.x), dy = Math.sign(at.y - c.y);
    if (!dx && !dy) dx = 1;
    const n = Z.wall ?? area!.size, line = !Z.wall;
    if (!line && !along) [dx, dy] = [-dy, dx];
    // seguindo a mira, começa depois do conjurador
    const from = line ? 1 : along ? Math.max(1 - dist(c.x, c.y, at.x, at.y), -Math.floor(n / 2)) : -Math.floor(n / 2), o = line ? c : at;
    for (let i = from; i < from + n; i++) { const x = o.x + dx * i, y = o.y + dy * i; if (isWalkableTile(tileAt(sc, x, y))) out.push(y * sc.w + x); }
    return out;
  }
  const r = Z.radius ?? (area ? (area.shape === 'cube' ? Math.floor(area.size / 2) : area.size) + (Z.grow ?? 0) * Math.max(0, L - sp.level) : 0);
  for (let y = at.y - r; y <= at.y + r; y++) for (let x = at.x - r; x <= at.x + r; x++) add(x, y);
  return out;
}

/** Caminho livre de paredes do cenário entre dois pontos. */
function open(sc: SceneData, a: { x: number; y: number }, x: number, y: number) {
  const n = 3 * dist(a.x, a.y, x, y);
  for (let i = 1; i < n; i++) if (isOpaqueTile(tileAt(sc, Math.floor(a.x + 0.5 + (x - a.x) * i / n), Math.floor(a.y + 0.5 + (y - a.y) * i / n)))) return false;
  return true;
}

export const zonesAt = (s: GameState, sceneId: string, x: number, y: number): Zone[] => {
  if (!s.zones?.length) return [];
  const i = y * (s.scenes[sceneId]?.w ?? 0) + x;
  return s.zones.filter((z) => z.sceneId === sceneId && z.cells.includes(i));
};
const has = (s: GameState, sceneId: string, test: (d: ZoneDef) => unknown) => s.zones?.filter((z) => z.sceneId === sceneId && test(ZONES[z.spell])) ?? [];

const seen = new WeakMap<Zone[], { tiles: string; sc: SceneData }>();
/** A cena como os olhos a veem: névoa, escuridão mágica e muralhas opacas contam como parede. */
export function sightScene(s: GameState, sceneId: string): SceneData {
  const sc = s.scenes[sceneId], list = has(s, sceneId, (d) => d.veil);
  if (!list.length) return sc;
  const hit = seen.get(s.zones!);
  if (hit?.sc.id === sceneId && hit.tiles === sc.tiles) return hit.sc;
  const t = sc.tiles.split('');
  for (const z of list) for (const i of z.cells) t[i] = '#';
  const out = { ...sc, tiles: t.join('') };
  seen.set(s.zones!, { tiles: sc.tiles, sc: out });
  return out;
}

/** O que encobre esta casa (null se nada): dentro da névoa ninguém vê nem é visto. */
export function veilAt(s: GameState, sceneId: string, x: number, y: number): 'fog' | 'dark' | null {
  let v: 'fog' | 'dark' | null = null;
  for (const z of zonesAt(s, sceneId, x, y)) { const k = ZONES[z.spell].veil; if (k === 'fog') return k; if (k === 'dark') v = k; }
  return v;
}

/** Marca em `block` o que as zonas mudam para quem anda: 1 fecha, 3 terreno difícil. */
export function zoneBlock(s: GameState, sceneId: string, mover: Creature | undefined, block: Uint8Array) {
  if (!s.zones?.length) return;
  const w = s.scenes[sceneId].w, here = mover ? mover.y * w + mover.x : -1, flying = mover?.conditions.includes('voando');
  const free = mover?.effects?.some((e) => e.spell === 'freedom_of_movement');
  for (const z of has(s, sceneId, (d) => d.solid || d.ward || d.difficult)) {
    const D = ZONES[z.spell], by = s.creatures[z.by], foe = !!mover && !!by && !!mover.hostile !== !!by.hostile;
    if ((D.foes || D.ward) && !foe) continue;
    const type = mover?.stat?.type ?? '';
    if (D.ward && (z.cells.includes(here) || (D.ward === 'living' && /morto-vivo|constructo/i.test(type)) || (D.ward === 'outsider' && !/celestia|elementa|fada|corruptor|morto-vivo/i.test(type)))) continue;
    for (const i of z.cells) {
      if (D.solid || D.ward) { if (!block[i]) block[i] = 1; }
      else if (!block[i] && !(flying && !z.follow) && !free) block[i] = 3;
    }
  }
}
export const solidCells = (s: GameState, sceneId: string) => has(s, sceneId, (d) => d.solid).flatMap((z) => z.cells);

/** Luzes que as magias acendem. */
export const zoneLights = (s: GameState, sceneId: string) => has(s, sceneId, (d) => d.light).map((z) => ({ x: z.x, y: z.y, bright: ZONES[z.spell].light!, dim: ZONES[z.spell].light! }));

export const silenced = (s: GameState, c: Creature) => zonesAt(s, c.sceneId, c.x, c.y).some((z) => ZONES[z.spell].silence);
/** Magia de nível `L` barrada entre `c` e `t` (Globo de Invulnerabilidade, Campo Antimagia)? Devolve o nome. */
export function shielded(s: GameState, c: Creature, t: Creature, L: number): string | null {
  const zs = zonesAt(s, t.sceneId, t.x, t.y).concat(zonesAt(s, c.sceneId, c.x, c.y).filter((z) => ZONES[z.spell].shield === 9));
  return zs.find((z) => { const v = ZONES[z.spell].shield; return !!v && L <= (v === 9 ? 9 : v + Math.max(0, z.lvl - 6)) && (v === 9 || !z.cells.includes(c.y * s.scenes[c.sceneId].w + c.x)); })?.name ?? null;
}
