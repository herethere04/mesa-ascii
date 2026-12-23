import { core, numbers, request } from '../rust/core';
import { ITEMS } from './items';
import type { Ability, Creature, Effect, GameState, SceneData } from './types';
import type { SpellDef } from './dnd/tipos';
import { SPELL } from './dnd/dados';
import { DND_CLASS } from './dnd/dados';
import { dist } from './grid';
import { multiattackCount } from './dnd/monstros';
import { placed } from './zonas';

// Regras de conjuração usadas pelo motor e pela interface: tempo de conjuração, alcance,
// espaços de magia, dano/cura com nível acima, área e alvos. Tudo puro (sem DOM).

export type CastTime = 'action' | 'bonus' | 'reaction' | 'long';

interface SpellProfile {
  time: CastTime;
  range: number;
  kind: SpellKind;
  mode: 'none' | 'self' | 'creature' | 'area' | 'cell';
  area: Area | null;
  ttl: number | null;
  targets: number[];
  /** Raios separados, cada um com o próprio ataque: por grau do truque ou por nível do espaço. */
  rays: number[];
  damage: string[] | null;
  heal: string[] | null;
  friendly: boolean;
  adds: boolean;
}

// O catálogo é estático. Calcula uma vez por definição, inclusive as progressões.
const profiles = new WeakMap<SpellDef, SpellProfile>();
function spellProfile(sp: SpellDef) {
  let profile = profiles.get(sp);
  if (!profile) {
    const e = EFFECTS[sp.id];
    profile = request<SpellProfile>(JSON.stringify({
      ...sp, teleport: TELEPORT[sp.id], buff: !!BUFFS[sp.id], buffSelf: !!BUFFS[sp.id]?.self,
      effect: !!e, special: e?.special, on: e?.on, auto: AUTO_DAMAGE.includes(sp.id),
    }), engine => engine.spell_profile());
    profiles.set(sp, profile);
  }
  return profile;
}

function validSlot(slot: number) {
  return Number.isInteger(slot) && slot >= 0 && slot <= 9;
}

export function castTime(sp: SpellDef): CastTime {
  if (core) return spellProfile(sp).time;
  const t = sp.castingTime.toLowerCase();
  if (t.includes('bônus')) return 'bonus';
  if (t.includes('reação')) return 'reaction';
  if (/^1 ação/.test(t)) return 'action';
  return 'long';
}

export const CAST_LABEL: Record<CastTime, string> = { action: 'ação', bonus: 'ação bônus', reaction: 'reação', long: 'fora de combate' };

export const isSelf = (sp: SpellDef) => /^pessoal/i.test(sp.range);
export const isTouch = (sp: SpellDef) => /^toque/i.test(sp.range);

/** Alcance em quadrados (toque = 1; pessoal = 0). */
export function spellRange(sp: SpellDef): number {
  if (core) return spellProfile(sp).range;
  if (TELEPORT[sp.id]) return TELEPORT[sp.id];
  if (isTouch(sp)) return 1;
  // "Pessoal" que ataca: a chama lançada (Produzir Chama) ou a lâmina/toque na mão
  if (isSelf(sp) && sp.attack) return sp.rangeSq || (sp.attack === 'melee' ? 1 : 6);
  if (isSelf(sp)) return 0;
  if (/vis[aã]o|ilimitad|quil[oô]metro|especial/i.test(sp.range)) return 999;
  if (sp.rangeSq) return sp.rangeSq;
  const m = sp.range.match(/([\d,]+)\s*m/);
  return m ? Math.max(1, Math.round(parseFloat(m[1].replace(',', '.')) / 1.5)) : 1;
}

/** Área da magia (em quadrados). */
export interface Area { shape: 'sphere' | 'cube' | 'cone' | 'line'; size: number; fromSelf: boolean }

export function spellArea(sp: SpellDef): Area | null {
  if (core) return spellProfile(sp).area;
  const src = sp.area ?? (isSelf(sp) ? sp.range.match(/\(([^)]+)\)/)?.[1] : undefined);
  if (!src) return null;
  const m = src.match(/([\d,]+)\s*m/);
  if (!m) return null;
  const size = Math.max(1, Math.round(parseFloat(m[1].replace(',', '.')) / 1.5));
  const fromSelf = isSelf(sp);
  if (/cone/i.test(src)) return { shape: 'cone', size, fromSelf: true };
  if (/linha/i.test(src)) return { shape: 'line', size, fromSelf: true };
  if (/cubo|quadrado/i.test(src)) return { shape: 'cube', size, fromSelf };
  return { shape: 'sphere', size, fromSelf };
}

/** Casas que a área cobre (para mostrar a mira): a mesma conta das criaturas, com uma em cada casa. */
export function areaCells(sc: SceneData, caster: Creature, area: Area, tx: number, ty: number): number[] {
  const creatures: Record<string, Creature> = {}, o = area.fromSelf ? caster : { x: tx, y: ty }, r = area.size + 1;
  for (let y = Math.max(0, o.y - r); y <= Math.min(sc.h - 1, o.y + r); y++)
    for (let x = Math.max(0, o.x - r); x <= Math.min(sc.w - 1, o.x + r); x++) creatures[y * sc.w + x] = { id: String(y * sc.w + x), x, y, sceneId: caster.sceneId } as Creature;
  return areaVictims({ creatures } as GameState, caster, area, tx, ty).map((c) => +c.id);
}

/** Criaturas pegas pela área, mirando no quadrado (tx, ty). */
export function areaVictims(s: GameState, caster: Creature, area: Area, tx: number, ty: number): Creature[] {
  // Preserve o arredondamento de Math.hypot na direção do lançamento.
  // Uma diferença mínima muda a inclusão de casas perpendiculares ao eixo.
  const dx = tx - caster.x, dy = ty - caster.y;
  const len = Math.hypot(dx, dy) || 1;
  if (core?.spell_area) {
    const all = Object.values(s.creatures);
    const positions = numbers(all.length * 3);
    let count = 0;
    for (const c of all) {
      if (c.dead || c.sceneId !== caster.sceneId) continue;
      all[count] = c;
      positions[count*3] = c.x;
      positions[count*3+1] = c.y;
      positions[count*3+2] = Number(c.id === caster.id);
      count++;
    }
    // Reduz a vista para os participantes desta cena. A saída contém apenas índices.
    if (count !== all.length) numbers(count * 3);
    const shape = { sphere:0, cube:1, cone:2, line:3 }[area.shape];
    const hits = core.spell_area(shape,area.size,area.fromSelf,caster.x,caster.y,tx,ty,len);
    const indices = numbers(count * 3);
    for (let i = 0; i < hits; i++) all[i] = all[indices[i]];
    all.length = hits;
    return all;
  }
  const all = Object.values(s.creatures).filter((o) => o.sceneId === caster.sceneId && !o.dead);
  const ux = dx / len, uy = dy / len;
  return all.filter((o) => {
    if (area.fromSelf && o.id === caster.id) return false;
    const ox = o.x - caster.x, oy = o.y - caster.y;
    switch (area.shape) {
      case 'sphere':
        return area.fromSelf ? dist(o.x, o.y, caster.x, caster.y) <= area.size : dist(o.x, o.y, tx, ty) <= area.size;
      case 'cube': {
        if (!area.fromSelf) return dist(o.x, o.y, tx, ty) <= Math.floor(area.size / 2);
        // cubo saindo de você na direção do alvo
        const along = ox * ux + oy * uy, side = Math.abs(-ox * uy + oy * ux);
        return along > 0 && along <= area.size + 0.5 && side <= area.size / 2 + 0.5;
      }
      case 'cone': {
        const d = Math.hypot(ox, oy);
        if (!d || d > area.size + 0.5) return false;
        return (ox * ux + oy * uy) / d >= Math.cos(Math.PI / 6) - 0.02;
      }
      case 'line': {
        const along = ox * ux + oy * uy, side = Math.abs(-ox * uy + oy * ux);
        return along > 0 && along <= area.size + 0.5 && side <= 0.75;
      }
    }
  });
}

/** Grau do truque pelo nível do personagem (5º, 11º e 17º aumentam o dano). */
export const cantripTier = (level: number) => (level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1);

/** Multiplica a quantidade de dados ("1d8" → "2d8"; "3d4+3" → "6d4+6"). */
function timesDice(expr: string, k: number) {
  if (k === 1) return expr;
  return expr.replace(/(\d+)d(\d+)/g, (_, n, f) => `${+n * k}d${f}`).replace(/([+-])(\d+)(?!d)/g, (_, sg, n) => `${sg}${+n * k}`);
}

/** Dano ou cura com o espaço usado: "+1d6 por nível (do espaço) acima do 3º", "a cada dois níveis" ou "+10 PV por nível". */
function upcast(sp: SpellDef, expr: string, slot: number) {
  const levels = Math.max(0, slot - sp.level), hi = sp.higher?.toLowerCase() ?? '';
  const flat = hi.match(/\+(\d+) pv por nível acima/);
  if (flat && /^\d+$/.test(expr)) return String(+expr + +flat[1] * levels);
  for (const part of hi.split(/[.;]/)) {
    const step = part.includes('a cada dois níveis') ? 2 : /por nível (do espaço )?acima/.test(part) ? 1 : 0;
    const m = step ? part.match(/(?:^|\s)\+?(\d+)d(\d+)(?=\s|$)/) : null;
    if (m) return addDice(expr, +m[1] * Math.floor(levels / step), +m[2]);
  }
  return expr;
}

function addDice(expr: string, n: number, f: number) {
  if (n <= 0) return expr;
  const re = new RegExp(`(\\d+)d${f}(?!\\d)`);
  if (re.test(expr)) return expr.replace(re, (_, k) => `${+k + n}d${f}`);
  return `${expr}+${n}d${f}`;
}

/** Dano da magia no nível do espaço usado (ou no nível do personagem, se for truque). */
export function spellDamage(sp: SpellDef, c: Creature, slot: number): string | null {
  if (core && (sp.level === 0 || validSlot(slot))) return spellProfile(sp).damage?.[sp.level === 0 ? cantripTier(c.level) - 1 : slot] ?? null;
  if (!sp.damage) return null;
  if (sp.level === 0) return timesDice(sp.damage, sp.id === 'eldritch_blast' ? 1 : cantripTier(c.level));
  return upcast(sp, sp.damage, slot);
}

export function spellHeal(sp: SpellDef, slot: number): string | null {
  if (core && validSlot(slot)) return spellProfile(sp).heal?.[slot] ?? null;
  if (!sp.heal) return null;
  return upcast(sp, sp.heal, slot);
}

/** Raios da magia (Rajada Mística, Raio Ardente): cada um é um ataque; `level` é o nível do personagem. */
export function spellRays(sp: SpellDef, level: number, slot: number): number {
  if (core && validSlot(slot)) return spellProfile(sp).rays[sp.level === 0 ? cantripTier(level) - 1 : slot];
  return sp.id === 'eldritch_blast' ? cantripTier(level) : sp.id === 'scorching_ray' ? 3 + Math.max(0, slot - sp.level) : 1;
}

/** Soma o modificador de conjuração na cura? (a descrição fala em "modificador"). */
export const healAddsMod = (sp: SpellDef) => core ? spellProfile(sp).adds : /mod(ificador|\.) de conjuração/i.test(sp.desc);

const NUM: Record<string, number> = { uma: 1, um: 1, duas: 2, dois: 2, três: 3, quatro: 4, cinco: 5, seis: 6, dez: 10, doze: 12 };

/** Magias que pegam quantas criaturas o conjurador quiser. */
const CROWD = ['mass_heal', 'divine_word', 'compulsion', 'enthrall'];
export const ANY_NUMBER = 99;

/** Quantas criaturas a magia afeta (sem área); `level` limita os raios da Rajada Mística. */
export function maxTargets(sp: SpellDef, slot: number, level = 20): number {
  if (sp.id === 'eldritch_blast') return spellRays(sp, level, 0);
  if (core && validSlot(slot)) return spellProfile(sp).targets[slot];
  if (sp.id === 'magic_missile') return 3 + Math.max(0, slot - 1);
  if (sp.id === 'scorching_ray') return spellRays(sp, level, slot);
  if (sp.id === 'acid_splash') return 2;
  const m = sp.desc.match(/[Aa]té (\d+|uma|duas|três|quatro|cinco|seis|dez|doze) criaturas/);
  let n = CROWD.includes(sp.id) ? ANY_NUMBER : sp.id === 'chain_lightning' ? 4 : m ? (NUM[m[1]] ?? +m[1]) : 1;
  if (/\+\s*1 (alvo|criatura|humanoide|besta|salto) por nível/i.test(sp.higher ?? '')) n += Math.max(0, slot - sp.level);
  return n;
}

/** Como a magia age quando conjurada. */
export type SpellKind = 'attack' | 'save' | 'heal' | 'auto' | 'buff' | 'light' | 'effect' | 'teleport' | 'utility';

/** Magias de efeito que o motor aplica de verdade (o resto vai para o registro e o mestre decide). */
export const BUFFS: Record<string, { ac?: number; d4?: 1 | -1; temp?: number; cond?: string; ttlStart?: boolean; self?: boolean }> = {
  shield_of_faith: { ac: 2, cond: 'Escudo da Fé' },
  shield: { ac: 5, cond: 'Escudo Arcano', ttlStart: true, self: true },
  bless: { d4: 1, cond: 'abençoado' },
  aid: { temp: 5, cond: 'Ajuda' },
  mage_armor: { ac: 3, cond: 'Armadura Arcana' },
  // proteções em aliados: quem tenta atacar faz o teste (o mestre rola quando acontecer)
  sanctuary: { cond: 'Santuário' },
  protection_from_evil_and_good: { cond: 'Proteção contra o Bem e o Mal' },
  death_ward: { cond: 'Proteção contra a Morte' },
};

/** Magias de dano que acertam sem rolar ataque nem resistência. */
const AUTO_DAMAGE = ['magic_missile', 'cloud_of_daggers', 'heat_metal'];

/** Teletransporte para uma casa escolhida no mapa: alcance em quadrados. */
export const TELEPORT: Record<string, number> = { misty_step: 6, dimension_door: 100, tree_stride: 100, arcane_gate: 100, teleport: 999, word_of_recall: 999, teleportation_circle: 999, transport_via_plants: 999 };

/**
 * Magias de efeito que o motor aplica como um efeito na criatura (condição visível na ficha e na tela,
 * com a mecânica que já existe: CA, deslocamento, desvantagem contra, resistência, PV temporários...).
 * `on`: em quem (si mesmo, aliado, inimigo, qualquer um). `cond`: nome mostrado (padrão: nome da magia).
 */
export interface SpellEffect {
  on: 'self' | 'ally' | 'foe' | 'any';
  /** Condição de verdade (invisível, voando...); sem ela, aparece o nome da magia com a `note`. */
  cond?: string;
  note?: string;
  ac?: number;
  /** Deslocamento extra em pés; 'double' = mais o deslocamento normal (Velocidade). */
  speed?: number | 'double';
  dodge?: boolean;
  adv?: boolean;
  resist?: string[];
  /** PV temporários: dados (somam +N por nível acima, ver `tempPer`). */
  temp?: string;
  tempPer?: number;
  /** Tira condições do alvo. */
  remove?: string[];
  special?: 'barkskin' | 'dispel' | 'revive' | 'stabilize' | 'kill' | 'stun' | 'pool' | 'uncurse' | 'form' | 'move' | 'items' | 'detect' | 'time' | 'unlock' | 'weather' | 'copy' | 'restore';
}
const BPS = ['contundente', 'perfurante', 'cortante'];
export const EFFECTS: Record<string, SpellEffect> = {
  // em si mesmo
  blade_ward: { on: 'self', note: 'resiste a armas', resist: BPS },
  shillelagh: { on: 'self', note: 'd8, atributo de conjuração' },
  divine_favor: { on: 'self', note: '+1d4 radiante' },
  crusaders_mantle: { on: 'self', note: '+1d4 radiante' },
  fire_shield: { on: 'self' },
  armor_of_agathys: { on: 'self', temp: '5', tempPer: 5 },
  false_life: { on: 'self', temp: '1d4+4', tempPer: 5 },
  alter_self: { on: 'self' },
  blur: { on: 'self', note: 'ataques contra com desvantagem', dodge: true },
  mirror_image: { on: 'self', note: '3 cópias' },
  expeditious_retreat: { on: 'self', note: 'Disparada com ação bônus' },
  see_invisibility: { on: 'self' },
  true_seeing: { on: 'ally' },
  wrathful_smite: { on: 'self', note: 'próximo acerto' },
  searing_smite: { on: 'self', note: 'próximo acerto' },
  thunderous_smite: { on: 'self', note: 'próximo acerto' },
  branding_smite: { on: 'self', note: 'próximo acerto' },
  blinding_smite: { on: 'self', note: 'próximo acerto' },
  staggering_smite: { on: 'self', note: 'próximo acerto' },
  banishing_smite: { on: 'self', note: 'próximo acerto' },
  lightning_arrow: { on: 'self', note: 'próximo ataque' },
  // o alvo testa a resistência quando for atingido (ver RIDERS)
  ensnaring_strike: { on: 'self', note: 'próximo acerto' },
  hail_of_thorns: { on: 'self', note: 'próximo acerto à distância' },
  holy_aura: { on: 'self', note: 'ataques contra com desvantagem', dodge: true },
  swift_quiver: { on: 'self' },
  gaseous_form: { on: 'ally', resist: BPS },
  stoneskin: { on: 'ally', resist: BPS },
  // em aliados (toque ou alcance)
  invisibility: { on: 'ally', cond: 'invisível' },
  greater_invisibility: { on: 'ally', cond: 'invisível' },
  haste: { on: 'ally', cond: 'acelerado (Velocidade)', ac: 2, speed: 'double' },
  longstrider: { on: 'ally', speed: 10 },
  barkskin: { on: 'ally', note: 'CA mínima 16', special: 'barkskin' },
  heroism: { on: 'ally', note: 'imune a medo', remove: ['amedrontado'] },
  enhance_ability: { on: 'ally' },
  magic_weapon: { on: 'ally', note: '+1' },
  elemental_weapon: { on: 'ally', note: '+1, +1d4' },
  warding_bond: { on: 'ally', ac: 1 },
  darkvision: { on: 'ally' },
  fly: { on: 'ally', cond: 'voando' },
  spider_climb: { on: 'ally' },
  jump: { on: 'ally', note: 'salto triplo' },
  feather_fall: { on: 'ally' },
  water_walk: { on: 'ally' },
  water_breathing: { on: 'ally' },
  pass_without_trace: { on: 'self', note: '+10 Furtividade' },
  freedom_of_movement: { on: 'ally', remove: ['impedido', 'paralisado'] },
  protection_from_poison: { on: 'ally', resist: ['veneno'], remove: ['envenenado'] },
  protection_from_energy: { on: 'ally' },
  beacon_of_hope: { on: 'ally' },
  guidance: { on: 'ally', note: '+1d4 num teste' },
  resistance: { on: 'ally', note: '+1d4 numa resistência' },
  mind_blank: { on: 'ally' },
  foresight: { on: 'ally' },
  nondetection: { on: 'ally' },
  // em inimigos
  hex: { on: 'foe', note: '+1d6 necrótico' },
  hunters_mark: { on: 'foe', note: '+1d6' },
  true_strike: { on: 'foe', note: 'próximo ataque com vantagem', adv: true },
  maze: { on: 'foe', cond: 'banido' },
  power_word_kill: { on: 'foe', special: 'kill' },
  power_word_stun: { on: 'foe', cond: 'atordoado', special: 'stun' },
  ottos_irresistible_dance: { on: 'foe', cond: 'dançando' },
  dispel_magic: { on: 'any', special: 'dispel' },
  // cura de condições e volta à vida
  lesser_restoration: { on: 'ally', remove: ['cego', 'surdo', 'paralisado', 'envenenado'] },
  greater_restoration: { on: 'ally', special: 'restore' },
  remove_curse: { on: 'ally', special: 'uncurse' },
  spare_the_dying: { on: 'ally', special: 'stabilize' },
  revivify: { on: 'ally', special: 'revive' },
  raise_dead: { on: 'ally', special: 'revive' },
  resurrection: { on: 'ally', special: 'revive' },
  true_resurrection: { on: 'ally', special: 'revive' },
  // sobre si e a volta
  friends: { on: 'self', note: 'vantagem em Carisma' }, glibness: { on: 'self', note: 'Carisma: mínimo 15 no d20' },
  aura_of_purity: { on: 'self' }, aura_of_life: { on: 'self' }, circle_of_power: { on: 'self' }, dispel_evil_and_good: { on: 'self' },
  blink: { on: 'self', note: 'some no fim do turno com 11+' }, mislead: { on: 'self', cond: 'invisível' }, etherealness: { on: 'self', cond: 'etéreo' }, meld_into_stone: { on: 'self', cond: 'na pedra' },
  detect_magic: { on: 'self', special: 'detect' }, detect_evil_and_good: { on: 'self', special: 'detect' }, detect_poison_and_disease: { on: 'self', special: 'detect' },
  goodberry: { on: 'self', special: 'items' }, create_food_and_water: { on: 'self', special: 'items' }, knock: { on: 'self', special: 'unlock' }, arcane_lock: { on: 'self', special: 'unlock' }, control_weather: { on: 'self', special: 'weather' },
  // sem número na mesa: o efeito fica visível na ficha enquanto dura, e o mestre narra
  comprehend_languages: { on: 'self' }, speak_with_animals: { on: 'self' }, speak_with_plants: { on: 'self' }, detect_thoughts: { on: 'self' }, disguise_self: { on: 'self', note: 'outra aparência' }, find_the_path: { on: 'self' }, beast_sense: { on: 'self' },
  mage_hand: { on: 'self' }, unseen_servant: { on: 'self' }, tensers_floating_disk: { on: 'self' }, arcane_eye: { on: 'self' }, project_image: { on: 'self' }, clairvoyance: { on: 'self' }, magic_jar: { on: 'self' }, time_stop: { on: 'self', special: 'time' }, shapechange: { on: 'self', special: 'form' },
  // sobre outros
  feign_death: { on: 'ally', cond: 'morte aparente' }, heroes_feast: { on: 'ally', remove: ['envenenado'] }, wind_walk: { on: 'ally', cond: 'voando' }, animal_shapes: { on: 'ally', special: 'form' },
  tongues: { on: 'ally' }, telepathy: { on: 'ally' }, rarys_telepathic_bond: { on: 'ally' }, nystuls_magic_aura: { on: 'ally' }, reincarnate: { on: 'ally', special: 'revive' },
  sequester: { on: 'any', cond: 'animação suspensa' }, simulacrum: { on: 'any', special: 'copy' }, telekinesis: { on: 'foe', special: 'move' },
  // reserva de PV (Sono, Leque Cromático)
  sleep: { on: 'foe', cond: 'inconsciente', special: 'pool' },
  color_spray: { on: 'foe', cond: 'cego', special: 'pool' },
};

/** Quantos finais de turno do conjurador o efeito dura (sem concentração): rodadas e minutos. */
export function spellTtl(sp: SpellDef): number | undefined {
  if (core) return spellProfile(sp).ttl ?? undefined;
  const d = sp.duration.toLowerCase();
  const n = parseInt(d.match(/(\d+)/)?.[1] ?? '1', 10);
  // o turno em que se conjura não conta: "1 rodada" vai até o fim do próximo turno
  if (/rodada/.test(d)) return n + 1;
  if (/minuto/.test(d)) return n * 10;
  return undefined;
}

/** A magia mira aliados (cura, benefício)? A lista de alvos começa por eles. */
export function spellFriendly(sp: SpellDef): boolean {
  if (core) return spellProfile(sp).friendly;
  const k = spellKind(sp);
  if (k === 'heal' || k === 'buff') return true;
  return k === 'effect' && (EFFECTS[sp.id].on === 'ally' || EFFECTS[sp.id].on === 'self');
}

/** Magias que trazem de volta quem morreu: a lista de alvos inclui os mortos. */
export const targetsDead = (sp: SpellDef) => EFFECTS[sp.id]?.special === 'revive' || EFFECTS[sp.id]?.special === 'stabilize';

/** O que a magia deixa em quem falha no teste (ou é acertado pelo ataque). */
export interface Aftermath {
  /** Condição aplicada (padrão nas magias sem dano: o nome da magia). */
  cond?: string;
  /** Repete o teste no fim de cada turno próprio; com `unseen`, só se não estiver vendo o conjurador. */
  retry?: true | 'unseen';
  /** O dano da magia não é na hora: vem a cada teste repetido que falha. */
  later?: boolean;
  /** Dano sofrido encerra o efeito, ou dá direito a um novo teste. */
  onHit?: 'end' | 'save';
  /** Magia de ataque: a condição ainda depende da resistência. */
  save?: boolean;
  /** Empurra tantas casas para longe do conjurador (negativo puxa). */
  push?: number;
  /** O alvo passa a obedecer ao conjurador. */
  control?: boolean;
  /** Foge usando a reação. */
  flee?: boolean;
  /** Perde a reação até o próximo turno. */
  noReaction?: boolean;
  fx?: Partial<Effect>;
}
export const AFTER: Record<string, Aftermath> = {
  hold_person: { cond: 'paralisado', retry: true }, hold_monster: { cond: 'paralisado', retry: true },
  command: { cond: 'comandado', fx: { ttlOwnEnds: 1 } }, bane: { cond: 'perdição', fx: { d4: -1 } }, charm_person: { cond: 'enfeitiçado' },
  fear: { cond: 'amedrontado', retry: 'unseen' }, blindness_deafness: { cond: 'cego', retry: true },
  entangle: { cond: 'impedido' }, web: { cond: 'impedido' }, grease: { cond: 'caído' }, sleet_storm: { cond: 'caído' }, earthquake: { cond: 'caído' },
  tashas_hideous_laughter: { cond: 'caído (rindo)', retry: true, onHit: 'save' }, faerie_fire: { cond: 'contornado' },
  slow: { cond: 'lento', retry: true, noReaction: true, fx: { ac: -2 } }, hypnotic_pattern: { cond: 'hipnotizado', onHit: 'end' },
  banishment: { cond: 'banido' }, confusion: { cond: 'confuso', retry: true }, compulsion: { cond: 'compelido', retry: true },
  crown_of_madness: { cond: 'enfeitiçado', retry: true }, stinking_cloud: { cond: 'nauseado', fx: { ttlOwnEnds: 1 } },
  dominate_beast: { cond: 'enfeitiçado', onHit: 'save', control: true }, dominate_person: { cond: 'enfeitiçado', onHit: 'save', control: true },
  dominate_monster: { cond: 'enfeitiçado', onHit: 'save', control: true }, flesh_to_stone: { cond: 'impedido', retry: true, fx: { tally: { cond: 'petrificado' } } },
  compelled_duel: { cond: 'provocado' }, animal_friendship: { cond: 'enfeitiçado', onHit: 'end' }, levitate: { cond: 'levitando' }, enthrall: { cond: 'absorto' }, suggestion: { cond: 'sugestionado', onHit: 'end' }, mass_suggestion: { cond: 'sugestionado', onHit: 'end' },
  otilukes_resilient_sphere: { cond: 'na esfera' }, forcecage: { cond: 'enjaulado' }, imprisonment: { cond: 'aprisionado' }, reverse_gravity: { cond: 'suspenso' }, antipathy_sympathy: { cond: 'amedrontado' },
  phantasmal_force: { cond: 'preso na ilusão', retry: true, later: true }, planar_binding: { cond: 'obrigado a servir', control: true }, plane_shift: { cond: 'banido' }, geas: { cond: 'sob uma ordem mágica', later: true },
  thunderwave: { push: 2 }, tsunami: { push: 6, cond: 'caído', fx: { conc: false } }, grasping_vine: { push: -4 }, thorn_whip: { push: -2 }, dissonant_whispers: { flee: true },
  feeblemind: { cond: 'intelecto partido' }, storm_of_vengeance: { cond: 'surdo' },
  phantasmal_killer: { cond: 'amedrontado', retry: true, later: true }, weird: { cond: 'amedrontado', retry: true, later: true },
  // dano e condição juntos
  vicious_mockery: { cond: 'abalado', fx: { disNext: true, ttlOwnEnds: 1 } }, arms_of_hadar: { noReaction: true },
  evards_black_tentacles: { cond: 'impedido' }, destructive_wave: { cond: 'caído' },
  sunbeam: { cond: 'cego', fx: { ttlStart: true, conc: false } }, sunburst: { cond: 'cego', retry: true },
  // ataques com magia
  guiding_bolt: { cond: 'marcado (Raio Guiador)', fx: { adv: true, ttlEnds: 2 } }, shocking_grasp: { noReaction: true },
  ray_of_frost: { cond: 'enregelado', fx: { speed: -10, ttlStart: true } }, chill_touch: { cond: 'sem recuperar PV', fx: { ttlStart: true } },
  ray_of_sickness: { cond: 'envenenado', save: true, fx: { ttlEnds: 2 } }, contagion: { cond: 'envenenado', retry: true, fx: { tally: { cond: 'doente' } } },
  ray_of_enfeeblement: { cond: 'enfraquecido', retry: true },
};

/** Magias de área em que o conjurador escolhe quem é afetado (ou que só pegam inimigos). */
export const SPARES_ALLIES = ['spirit_guardians', 'destructive_wave', 'slow'];

/** Por que a magia não funciona nesta criatura (tipo errado), ou null. Sem bloco, a criatura é humanoide. */
export function wrongTarget(sp: SpellDef, t: Creature): string | null {
  if (sp.id === 'mage_armor') return t.equipment.chest && ITEMS[t.equipment.chest.itemId]?.armor ? 'não funciona com armadura' : null;
  const type = (t.stat?.type ?? t.creatureType ?? 'humanoide').toLowerCase();
  if (['hold_person', 'charm_person', 'dominate_person', 'crown_of_madness'].includes(sp.id)) return type.includes('humanoide') ? null : 'só afeta humanoides';
  if (['animal_friendship', 'dominate_beast'].includes(sp.id)) return type.includes('besta') ? null : 'só afeta bestas';
  if (['hold_monster', 'blight'].includes(sp.id)) return /morto-vivo/.test(type) || (sp.id === 'blight' && /constructo/.test(type)) ? 'sem efeito neste tipo de criatura' : null;
  return null;
}

/** Magias que somam dano aos ataques: em si mesmo (golpes, Favor Divino) ou marcadas no alvo (Bruxaria). */
export interface Rider {
  on: 'self' | 'target';
  /** Só corpo a corpo, só à distância, qualquer arma ou qualquer ataque (Bruxaria também vale para magias). */
  with: 'melee' | 'ranged' | 'weapon' | 'any';
  /** O próximo acerto gasta o efeito. */
  once?: boolean;
  /** Teste de quem é atingido e o que acontece na falha. */
  save?: Ability;
  cond?: string;
  retry?: boolean;
  /** Dano a cada começo de turno do alvo; sem `cond`, a resistência é repetida ali e passar encerra. */
  burn?: string;
  /** Explode em volta do alvo (resistência reduz à metade); com `dice` próprio, o alvo fica de fora. */
  burst?: { radius: number; dice?: string };
  fx?: Partial<Effect>;
}
export const RIDERS: Record<string, Rider> = {
  hex: { on: 'target', with: 'any' }, hunters_mark: { on: 'target', with: 'weapon' },
  divine_favor: { on: 'self', with: 'weapon' }, crusaders_mantle: { on: 'self', with: 'weapon' }, elemental_weapon: { on: 'self', with: 'weapon' },
  searing_smite: { on: 'self', with: 'melee', once: true, save: 'con', burn: '1d6' },
  wrathful_smite: { on: 'self', with: 'melee', once: true, save: 'wis', cond: 'amedrontado' },
  thunderous_smite: { on: 'self', with: 'melee', once: true, save: 'str', cond: 'caído', fx: { conc: false } },
  branding_smite: { on: 'self', with: 'weapon', once: true },
  blinding_smite: { on: 'self', with: 'melee', once: true, save: 'con', cond: 'cego', retry: true },
  staggering_smite: { on: 'self', with: 'melee', once: true, save: 'wis', cond: 'abalado', fx: { disNext: true, ttlOwnEnds: 1, conc: false } },
  banishing_smite: { on: 'self', with: 'weapon', once: true },
  ensnaring_strike: { on: 'self', with: 'weapon', once: true, save: 'str', cond: 'impedido', burn: '1d6' },
  hail_of_thorns: { on: 'self', with: 'ranged', once: true, save: 'dex', burst: { radius: 1 } },
  lightning_arrow: { on: 'self', with: 'ranged', once: true, save: 'dex', burst: { radius: 2, dice: '2d8' } },
};
/** Dano extra do efeito, com o espaço em que a magia foi conjurada. */
export function riderDamage(id: string, slot: number): { dice: string; type: string } {
  const sp = SPELL[id];
  if (id === 'elemental_weapon') return { dice: slot >= 7 ? '3d4' : slot >= 5 ? '2d4' : '1d4', type: 'fogo' };
  return { dice: spellDamage(sp, { level: 1 } as Creature, slot)!, type: sp.damageType ?? '' };
}
/** Bônus de ataque e dano da Arma Mágica e da Arma Elemental. */
export const weaponBoost = (c: Creature) => (c.effects ?? []).reduce((n, e) => {
  const L = e.lvl ?? 0;
  return Math.max(n, e.spell === 'magic_weapon' ? (L >= 6 ? 3 : L >= 4 ? 2 : 1) : e.spell === 'elemental_weapon' ? (L >= 7 ? 3 : L >= 5 ? 2 : 1) : 0);
}, 0);

export function spellKind(sp: SpellDef): SpellKind {
  if (core) return spellProfile(sp).kind;
  if (sp.id === 'light') return 'light';
  if (TELEPORT[sp.id]) return 'teleport';
  if (BUFFS[sp.id]) return 'buff';
  if (EFFECTS[sp.id]) return 'effect';
  // "Seu próximo acerto..." (golpes de paladino e afins): o mestre aplica
  if (/^(seu |o )?próximo/i.test(sp.desc)) return 'utility';
  if (sp.attack) return 'attack';
  if (AUTO_DAMAGE.includes(sp.id)) return 'auto';
  // pessoal, sem área e com resistência (Vidência, Detectar Pensamentos): quem testa é outra criatura, depois
  if (sp.save && (!isSelf(sp) || spellArea(sp) || sp.id === 'contact_other_plane')) return 'save';
  if (sp.heal && sp.heal !== '1') return 'heal';
  return 'utility';
}

/** Se a magia mira em alguém (e em quem: inimigo, aliado, qualquer um). */
export function targetMode(sp: SpellDef): 'none' | 'self' | 'creature' | 'area' | 'cell' {
  if (placed(sp.id)) return 'area';
  if (core) return spellProfile(sp).mode;
  const k = spellKind(sp);
  if (k === 'teleport') return 'cell';
  if (k === 'attack') return 'creature';
  if (k === 'effect') {
    const e = EFFECTS[sp.id];
    if (e.special === 'pool') return spellArea(sp)!.fromSelf && spellArea(sp)!.shape === 'sphere' ? 'self' : 'area';
    return e.on === 'self' ? 'self' : 'creature';
  }
  if (spellArea(sp)) return spellArea(sp)!.fromSelf && spellArea(sp)!.shape === 'sphere' ? 'self' : 'area';
  if (k === 'light') return 'self';
  if (isSelf(sp)) return 'self';
  if (k === 'utility') return 'none';
  if (k === 'buff' && BUFFS[sp.id]?.self) return 'self';
  return 'creature';
}

/** Espaços livres a partir do nível da magia: [{nível, sobrando, pacto}]. */
export function slotChoices(c: Creature, spellLevel: number): { level: number; left: number; pact: boolean }[] {
  const sc = c.spellcasting;
  if (!sc || spellLevel === 0) return [];
  const out: { level: number; left: number; pact: boolean }[] = [];
  sc.slots.forEach((n, i) => { if (i + 1 >= spellLevel && n > 0) out.push({ level: i + 1, left: n - (sc.used[i] ?? 0), pact: false }); });
  sc.pactSlots?.forEach((n, i) => { if (i + 1 >= spellLevel && n > 0) out.push({ level: i + 1, left: n - (sc.pactUsed?.[i] ?? 0), pact: true }); });
  return out;
}

/** Magias e truques que a criatura conhece (com a definição). */
export function knownSpells(c: Creature): { cantrips: SpellDef[]; spells: SpellDef[] } {
  const sc = c.spellcasting;
  if (!sc) return { cantrips: [], spells: [] };
  const get = (ids: string[]) => ids.map((id) => SPELL[id]).filter((x): x is SpellDef => !!x);
  return {
    cantrips: get(sc.cantrips).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    spells: get(sc.spells).filter((x) => x.level > 0).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'pt-BR')),
  };
}

/** CD e ataque da classe que conjura a magia (multiclasse). */
export function castingStats(c: Creature, sp: SpellDef): { dc: number; attack: number; ability: string } {
  const sc = c.spellcasting!;
  // magias da linhagem e do Dom Sombrio usam o atributo escolhido para elas
  const own = c.spellStats?.[sp.id];
  if (own) return own;
  const src = sc.sources?.find((x) => sp.classes.some((id) => DND_CLASS[id]?.name === x.className));
  return src ? { dc: src.dc, attack: src.attack, ability: src.ability } : { dc: sc.dc, attack: sc.attack, ability: sc.ability };
}

/** Níveis de classe da criatura (fichas antigas só têm o nome: "Guerreiro 2 / Mago 1"). */
export function classLevels(c: Creature): { id: string; level: number; sub?: string }[] {
  if (c.classes?.length) return c.classes;
  if (!c.className || c.kind !== 'pc') return [];
  const byName = (n: string) => Object.values(DND_CLASS).find((d) => d.name.toLowerCase() === n.trim().toLowerCase())?.id;
  const parts = c.className.split('/').map((p) => p.trim().match(/^(.+?)(?:\s+(\d+))?$/));
  return parts.flatMap((m) => {
    const id = m && byName(m[1]);
    return id ? [{ id, level: m![2] ? +m![2] : c.level }] : [];
  });
}

export const classLevel = (c: Creature, id: string) => classLevels(c).find((e) => e.id === id)?.level ?? 0;

/** Ataques por ação de Ataque: Ataques Múltiplos do bloco de estatísticas ou Ataque Extra da classe. */
export function attacksPerAction(c: Creature): number {
  if (c.stat) return multiattackCount(c.stat);
  const f = classLevel(c, 'fighter');
  let n = f >= 20 ? 4 : f >= 11 ? 3 : f >= 5 ? 2 : 1;
  for (const id of ['barbarian', 'paladin', 'ranger', 'monk']) if (classLevel(c, id) >= 5) n = Math.max(n, 2);
  // Colégio da Bravura (6º) e Lâmina Sedenta
  if (classLevels(c).some((k) => k.id === 'bard' && k.sub === 'valor' && k.level >= 6) || (classLevel(c, 'warlock') >= 5 && c.invocations?.includes('Lâmina Sedenta'))) n = Math.max(n, 2);
  return n;
}
