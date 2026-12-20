import { core, numbers, request } from '../rust/core';
import type { Creature, GameState } from './types';
import type { SpellDef } from './dnd/tipos';
import { SPELL } from './dnd/dados';
import { DND_CLASS } from './dnd/dados';
import { dist } from './grid';
import { multiattackCount } from './dnd/monstros';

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
  if (/cubo/i.test(src)) return { shape: 'cube', size, fromSelf };
  return { shape: 'sphere', size, fromSelf };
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

/** Dados extras por nível acima ("+1d6 por nível acima do 3º"). */
function perLevel(sp: SpellDef): string | null {
  const m = sp.higher?.match(/\+\s*(\d+d\d+)[^.;]*?por nível acima/i);
  return m ? m[1] : null;
}

function addDice(expr: string, extra: string, times: number) {
  if (times <= 0) return expr;
  const [n, f] = extra.split('d').map(Number);
  const re = new RegExp(`(\\d+)d${f}(?!\\d)`);
  if (re.test(expr)) return expr.replace(re, (_, k) => `${+k + n * times}d${f}`);
  return `${expr}+${n * times}d${f}`;
}

/** Dano da magia no nível do espaço usado (ou no nível do personagem, se for truque). */
export function spellDamage(sp: SpellDef, c: Creature, slot: number): string | null {
  if (core && (sp.level === 0 || validSlot(slot))) return spellProfile(sp).damage?.[sp.level === 0 ? cantripTier(c.level) - 1 : slot] ?? null;
  if (!sp.damage) return null;
  if (sp.level === 0) return timesDice(sp.damage, cantripTier(c.level));
  const pl = perLevel(sp);
  return pl ? addDice(sp.damage, pl, slot - sp.level) : sp.damage;
}

export function spellHeal(sp: SpellDef, slot: number): string | null {
  if (core && validSlot(slot)) return spellProfile(sp).heal?.[slot] ?? null;
  if (!sp.heal) return null;
  const pl = perLevel(sp);
  return pl ? addDice(sp.heal, pl, slot - sp.level) : sp.heal;
}

/** Soma o modificador de conjuração na cura? (a descrição fala em "modificador"). */
export const healAddsMod = (sp: SpellDef) => core ? spellProfile(sp).adds : /mod(ificador|\.) de conjuração/i.test(sp.desc);

const NUM: Record<string, number> = { uma: 1, um: 1, duas: 2, dois: 2, três: 3, quatro: 4, cinco: 5, seis: 6, dez: 10, doze: 12 };

/** Quantas criaturas a magia afeta (sem área). */
export function maxTargets(sp: SpellDef, slot: number): number {
  if (core && validSlot(slot)) return spellProfile(sp).targets[slot];
  if (sp.id === 'magic_missile') return 3 + Math.max(0, slot - 1);
  const m = sp.desc.match(/[Aa]té (\d+|uma|duas|três|quatro|cinco|seis|dez|doze) criaturas/);
  let n = m ? (NUM[m[1]] ?? +m[1]) : 1;
  if (/\+\s*1 (alvo|criatura) por nível/i.test(sp.higher ?? '')) n += Math.max(0, slot - sp.level);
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
const AUTO_DAMAGE = ['magic_missile', 'cloud_of_daggers'];

/** Teletransporte para uma casa escolhida no mapa: alcance em quadrados. */
export const TELEPORT: Record<string, number> = { misty_step: 6, dimension_door: 100 };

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
  special?: 'barkskin' | 'dispel' | 'revive' | 'stabilize' | 'kill' | 'pool' | 'uncurse';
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
  expeditious_retreat: { on: 'self', speed: 'double' },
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
  protection_from_energy: { on: 'ally', note: 'o mestre escolhe o tipo' },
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
  maze: { on: 'foe', note: 'preso' },
  power_word_kill: { on: 'foe', special: 'kill' },
  dispel_magic: { on: 'any', special: 'dispel' },
  // cura de condições e volta à vida
  lesser_restoration: { on: 'ally', remove: ['cego', 'surdo', 'paralisado', 'envenenado'] },
  greater_restoration: { on: 'ally', remove: ['enfeitiçado', 'petrificado', 'amaldiçoado'], special: 'uncurse' },
  remove_curse: { on: 'ally', special: 'uncurse' },
  spare_the_dying: { on: 'ally', special: 'stabilize' },
  revivify: { on: 'ally', special: 'revive' },
  raise_dead: { on: 'ally', special: 'revive' },
  resurrection: { on: 'ally', special: 'revive' },
  true_resurrection: { on: 'ally', special: 'revive' },
  // reserva de PV (Sono, Leque Cromático)
  sleep: { on: 'foe', cond: 'inconsciente', special: 'pool' },
  color_spray: { on: 'foe', cond: 'cego', special: 'pool' },
};

/** Quantos finais de turno do conjurador o efeito dura (sem concentração): rodadas e minutos. */
export function spellTtl(sp: SpellDef): number | undefined {
  if (core) return spellProfile(sp).ttl ?? undefined;
  const d = sp.duration.toLowerCase();
  const n = parseInt(d.match(/(\d+)/)?.[1] ?? '1', 10);
  if (/rodada/.test(d)) return n;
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

/** Magias de resistência que impõem uma condição a quem falha. */
const SAVE_COND: Record<string, string> = {
  hold_person: 'paralisado', hold_monster: 'paralisado', command: 'comandado', sleep: 'inconsciente',
  bane: 'perdição', charm_person: 'enfeitiçado', cause_fear: 'amedrontado', fear: 'amedrontado',
  blindness_deafness: 'cego', entangle: 'impedido', web: 'impedido', tashas_hideous_laughter: 'caído (rindo)',
  faerie_fire: 'contornado', slow: 'lento', hypnotic_pattern: 'enfeitiçado', banishment: 'banido',
};
export const saveCondition = (sp: SpellDef) => SAVE_COND[sp.id] ?? sp.name;

export function spellKind(sp: SpellDef): SpellKind {
  if (core) return spellProfile(sp).kind;
  if (sp.id === 'light') return 'light';
  if (TELEPORT[sp.id]) return 'teleport';
  if (BUFFS[sp.id]) return 'buff';
  if (EFFECTS[sp.id]) return 'effect';
  // "Seu próximo acerto..." (golpes de paladino e afins): o mestre aplica
  if (/^(seu |o )?próximo/i.test(sp.desc)) return 'utility';
  if (sp.attack && sp.damage) return 'attack';
  if (sp.save) return 'save';
  if (sp.heal && sp.heal !== '1') return 'heal';
  if (sp.damage && !sp.attack && AUTO_DAMAGE.includes(sp.id)) return 'auto';
  return 'utility';
}

/** Se a magia mira em alguém (e em quem: inimigo, aliado, qualquer um). */
export function targetMode(sp: SpellDef): 'none' | 'self' | 'creature' | 'area' | 'cell' {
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
  return n;
}
