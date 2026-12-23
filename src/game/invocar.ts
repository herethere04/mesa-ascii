import type { Creature, Effect, GameState } from './types';
import type { MonsterDef } from './dnd/monstros';
import { addEffect, dropEffect, feastHp, joinCombat, settleConcentration, log, type GameEvent } from './engine';
import { monsterToCreature } from './dnd/monstros';
import { BUILTIN_MONSTERS } from './dnd/bestiario';
import { blockGrid, dist, isWalkableTile, tileAt } from './grid';
import { crLabel } from './poderes';

// Criaturas invocadas e formas assumidas (Forma Selvagem, Metamorfose).

/** Casas livres mais perto de um ponto. */
function freeCells(s: GameState, sceneId: string, x: number, y: number, n: number) {
  const sc = s.scenes[sceneId], block = blockGrid(s, sceneId), out: { x: number; y: number }[] = [];
  for (let r = 1; r <= 12 && out.length < n; r++)
    for (let yy = y - r; yy <= y + r; yy++) for (let xx = x - r; xx <= x + r; xx++)
      if (out.length < n && dist(x, y, xx, yy) === r && isWalkableTile(tileAt(sc, xx, yy)) && !block[yy * sc.w + xx]) out.push({ x: xx, y: yy });
  return out;
}

let gone: string[] = [];
/** Quem sumiu e ainda está na ordem de iniciativa (o motor tira). */
export const takeGone = () => { const g = gone; gone = []; return g; };

let arrived: { by: string; id: string }[] = [];

/** Põe as criaturas ao redor de `at` (ou do conjurador), sob o comando dele. */
export function summon(s: GameState, c: Creature, list: MonsterDef[], spell: string, conc: boolean, at: { x: number; y: number } = c): Creature[] {
  const cells = freeCells(s, c.sceneId, at.x, at.y, list.length);
  return cells.map((p, i) => {
    const o = monsterToCreature(list[i], c.sceneId, p.x, p.y);
    Object.assign(o, { name: list.length > 1 ? `${list[i].name} ${i + 1}` : list[i].name, hostile: !!c.hostile, ownerKey: c.ownerKey, summon: { by: c.id, spell, conc: conc || undefined }, inventory: [], gold: 0, facing: c.facing });
    s.creatures[o.id] = o;
    if (c.ownerKey) s.canMove[o.id] = s.canMove[c.id];
    arrived.push({ by: c.id, id: o.id });
    return o;
  });
}

/** Quem chegou durante um combate do conjurador rola iniciativa (depois que a ação terminou). */
export function joinSummons(s: GameState, events: GameEvent[]) {
  const list = arrived;
  arrived = [];
  for (const { by, id } of list) if (s.creatures[id] && s.combat?.order.some((o) => o.creatureId === by)) joinCombat(s, s.creatures[id], events);
}

/** Troca o corpo da criatura pelo do bloco; `mind`: guarda Int, Sab e Car (Forma Selvagem). */
export function transform(s: GameState, t: Creature, m: MonsterDef, e: Effect, mind = e.spell === 'wild_shape'): boolean {
  if (!addEffect(t, { ...e, cond: `forma de ${m.name}` })) return false;
  // uma forma por vez: a anterior sai antes de guardar o corpo de verdade
  const old = t.form && t.effects?.find((x) => x.spell === t.form!.spell);
  if (old) { dropEffect(t, old); settleConcentration(s, old.by, old.spell); }
  const extra = feastHp(t), { stat, hp, abilities, speed, look, fixedAc, naturalAc, senses, boss, drained, worn } = t, maxHp = t.maxHp - extra;
  t.form = { spell: e.spell, name: m.name, saved: { stat, hp, maxHp, abilities, speed, look, fixedAc, naturalAc, senses, boss, drained, worn } };
  const b = monsterToCreature(m, t.sceneId, t.x, t.y);
  Object.assign(t, {
    stat: b.stat, hp: b.hp, maxHp: b.maxHp + extra, drained: undefined, worn: undefined, speed: b.speed, look: b.look, fixedAc: b.fixedAc, naturalAc: undefined, senses: undefined, boss: undefined,
    abilities: mind ? { ...b.abilities, int: abilities.int, wis: abilities.wis, cha: abilities.cha } : b.abilities,
  });
  return true;
}

// ------------------------------------------------------------------ magias que trazem criaturas

const byType = (re: RegExp) => BUILTIN_MONSTERS.filter((m) => re.test(m.type));
const ids = (...list: string[]) => BUILTIN_MONSTERS.filter((m) => list.includes(m.id));
/** Quatro faixas das invocações em grupo: 1 de ND 2, 2 de ND 1, 4 de ND 1/2 ou 8 de ND 1/4. */
const herd = (cr: number, L: number, base: number) => (cr > 1 ? 1 : cr > 0.5 ? 2 : cr > 0.25 ? 4 : 8) * (1 + Math.max(0, Math.floor((L - base) / 2)));

interface Call { pick: (L: number) => MonsterDef[]; count?: (cr: number, L: number) => number; conc?: boolean; ends?: number }
const EXTRA_CR = (max: number) => (m: MonsterDef) => m.cr <= max;
export const SUMMONS: Record<string, Call> = {
  conjure_animals: { pick: () => byType(/^besta/i).filter(EXTRA_CR(2)), count: (cr, L) => herd(cr, L, 3), conc: true },
  conjure_minor_elementals: { pick: () => byType(/^elementa/i).filter(EXTRA_CR(2)), count: (cr, L) => herd(cr, L, 4), conc: true },
  conjure_woodland_beings: { pick: () => byType(/^fada/i).filter(EXTRA_CR(2)), count: (cr, L) => herd(cr, L, 4), conc: true },
  conjure_elemental: { pick: (L) => byType(/^elementa/i).filter(EXTRA_CR(L)), conc: true },
  conjure_fey: { pick: (L) => byType(/^(fada|besta)/i).filter(EXTRA_CR(L)), conc: true },
  conjure_celestial: { pick: (L) => byType(/^celestia/i).filter(EXTRA_CR(L >= 9 ? 5 : 4)), conc: true },
  animate_dead: { pick: () => ids('skeleton', 'zombie'), count: (_, L) => 1 + 2 * (L - 3) },
  create_undead: { pick: (L) => byType(/^morto-vivo/i).filter((m) => m.cr <= (L >= 9 ? 3 : L >= 8 ? 2 : 1) && !['skeleton', 'zombie'].includes(m.id)), count: (cr, L) => (cr > 1 ? 2 : L - 3) },
  find_familiar: { pick: () => byType(/^besta/i).filter((m) => m.cr <= 0.125 && (m.size === 'tiny' || m.size === 'small')) },
  find_steed: { pick: () => byType(/^besta/i).filter((m) => m.cr <= 0.5 && m.size === 'large') },
  phantom_steed: { pick: () => ids('riding_horse', 'horse'), ends: 600 },
  giant_insect: { pick: () => byType(/^besta/i).filter((m) => /gigante/i.test(m.name) && /aranha|vespa|escorpi|centop/i.test(m.name)), count: (cr) => (cr >= 3 ? 1 : cr >= 1 ? 3 : cr >= 0.5 ? 5 : 10), conc: true },
  animate_objects: { pick: () => OBJETOS, count: (cr, L) => Math.max(1, Math.floor((10 + 2 * (L - 5)) / (cr >= 2 ? 8 : cr >= 1 ? 4 : cr >= 0.5 ? 2 : 1))), conc: true },
};

const thing = (id: string, name: string, size: MonsterDef['size'], cr: number, hp: string, ac: number, str: number, dex: number, toHit: number, damage: string): MonsterDef => ({
  id, name, source: 'srd', size, type: 'constructo', alignment: 'sem tendência', ac, hp, speed: { walk: 30 },
  abilities: { str, dex, con: 10, int: 3, wis: 3, cha: 1 }, cr, senses: 'percepção às cegas 9 m', condImmune: ['envenenado', 'enfeitiçado', 'amedrontado'], immune: ['veneno', 'psíquico'],
  attacks: [{ name: 'Pancada', kind: 'melee', toHit, reach: 5, damage, damageType: 'contundente' }], look: { body: 'human', skin: '#6d5a45', hair: '#3a2f25', scale: size === 'tiny' ? 0.35 : size === 'small' ? 0.55 : size === 'medium' ? 0.8 : 1.2 },
} as MonsterDef);
const OBJETOS = [
  thing('object_tiny', 'Objeto miúdo animado', 'tiny', 0.125, '8d4', 18, 4, 18, 8, '1d4+4'), thing('object_small', 'Objeto pequeno animado', 'small', 0.25, '5d8+2', 16, 6, 14, 6, '1d8+2'),
  thing('object_medium', 'Objeto médio animado', 'medium', 0.5, '7d8+8', 13, 10, 12, 5, '2d6+1'), thing('object_large', 'Objeto grande animado', 'large', 1, '9d10', 10, 14, 10, 6, '2d10+2'),
];

/** Opções da magia para a tela. */
export const summonOptions = (spell: string, L: number) => (SUMMONS[spell]?.pick(L) ?? []).sort((a, b) => b.cr - a.cr || a.name.localeCompare(b.name, 'pt-BR'))
  .map((m) => { const n = SUMMONS[spell].count?.(m.cr, L) ?? 1; return { id: m.id, label: `${n > 1 ? `${n} × ` : ''}${m.name}`, sub: `ND ${crLabel(m.cr)}` }; });

/** Conjura as criaturas da magia; devolve o texto do registro ou o erro. */
export function callCreatures(s: GameState, c: Creature, spell: string, L: number, option: string | undefined, at?: { x: number; y: number }): string {
  const S = SUMMONS[spell], m = S.pick(L).find((x) => x.id === option)!;
  // familiar, montaria e companheiro: um só por vez
  if (['find_familiar', 'find_steed', 'phantom_steed'].includes(spell)) dismiss(s, c.id, spell);
  const list = summon(s, c, Array(S.count?.(m.cr, L) ?? 1).fill(m), spell, !!S.conc, at ?? c);
  if (S.ends) for (const o of list) addEffect(o, { spell: 'summoned', name: 'Invocado', by: c.id, ttlEnds: S.ends });
  return list.length ? `${list.length > 1 ? `${list.length} × ` : ''}${m.name} atende${list.length > 1 ? 'm' : ''} ao chamado` : 'não há espaço livre por perto';
}

/** Some com as criaturas que `by` invocou (todas, as de uma magia ou só as de concentração). */
export function dismiss(s: GameState, by: string, spell?: string, onlyConc = false) {
  for (const o of Object.values(s.creatures)) {
    if (o.summon?.by !== by || (spell && o.summon.spell !== spell) || (onlyConc && !o.summon.conc)) continue;
    o.dead = true;
    log(s, 'combat', `${o.name} desaparece.`);
    gone.push(o.id);
  }
}
