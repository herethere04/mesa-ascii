import { core, numbers } from './core';

// Ponte de rust/src/powers.rs: habilidades de classe, raça e talento. Sem o núcleo (?motor=ts), as mesmas contas em TS.

/** Tabelas por nível, na ordem de `class_table`: [nível mínimo, valor]. */
const TABLE = {
  rages: [[1, 2], [3, 3], [6, 4], [12, 5], [17, 6], [20, 999]],
  rageDamage: [[1, 2], [9, 3], [16, 4]],
  brutal: [[9, 1], [13, 2], [17, 3]],
  inspiration: [[1, 6], [5, 8], [10, 10], [15, 12]],
  superiority: [[3, 4], [7, 5], [15, 6]],
  superiorityDie: [[3, 8], [10, 10], [18, 12]],
  destroy: [[5, 0.5], [8, 1], [11, 2], [14, 3], [17, 4]],
  monkSpeed: [[2, 10], [6, 15], [10, 20], [14, 25], [18, 30]],
  slotCost: [[1, 2], [2, 3], [3, 5], [4, 6], [5, 7]],
  channel: [[2, 1], [6, 2], [18, 3]],
  indomitable: [[9, 1], [13, 2], [17, 3]],
  surge: [[2, 1], [17, 2]],
  shape: [[2, 0.25], [4, 0.5], [8, 1]],
  breath: [[1, 2], [6, 3], [11, 4], [16, 5]],
  divineStrike: [[8, 1], [14, 2]],
  aura: [[6, 2], [18, 6]],
  song: [[2, 6], [9, 8], [13, 10], [17, 12]],
} as const;
export type ClassTable = keyof typeof TABLE;
const KINDS = Object.keys(TABLE) as ClassTable[];

export function classTable(kind: ClassTable, level: number): number {
  if (core?.class_table) return core.class_table(KINDS.indexOf(kind), level);
  return [...TABLE[kind]].reverse().find(([min]) => level >= min)?.[1] ?? 0;
}

/** ND máximo da Forma Selvagem do Círculo da Lua. */
export const moonShape = (druid: number) => core?.moon_shape ? core.moon_shape(druid) : druid < 2 ? 0 : Math.max(1, Math.floor(druid / 3));

/** Dano depois do teste de resistência (Evasão e Truque Potente). */
export function saveHarm(damage: number, passed: boolean, half: boolean, evade = false, graze = false): number {
  if (core?.save_harm) return core.save_harm(damage, passed, half, evade, graze);
  const cut = Math.floor(damage / 2);
  if (!passed) return half && evade ? cut : damage;
  return half ? (evade ? 0 : cut) : graze ? cut : 0;
}

/** Ainda dá para passar no teste com outra rolagem? */
export const worthRetry = (bonus: number, dc: number) => core?.worth_retry ? !!core.worth_retry(bonus, dc) : 20 + bonus >= dc;

export const STAND = { ward: 1, orc: 2, sentinel: 4, husk: 8, rage: 16 } as const;
/** O que segura a criatura de pé a 0 PV (uma das marcas de STAND, ou 0). */
export function lastStand(flags: number, massive: boolean): number {
  if (core?.last_stand) return core.last_stand(flags, massive);
  const usable = massive ? flags & 1 : flags;
  return [1, 2, 4, 16, 8].find((f) => usable & f) ?? 0;
}
export const rageDc = (used: number) => core?.rage_dc ? core.rage_dc(used) : 10 + 5 * used;

/** Espaços que voltam na Recuperação Arcana ou Natural, por nível. */
export function recoverSlots(level: number, spent: number[]): number[] {
  if (core?.recover_slots) {
    numbers(spent.length).set(spent);
    core.recover_slots(level);
    return [...numbers(spent.length)];
  }
  let points = Math.ceil(level / 2);
  const back = spent.map(() => 0);
  for (let i = Math.min(5, spent.length) - 1; i >= 0; i--) {
    back[i] = Math.max(0, Math.min(spent[i], Math.floor(points / (i + 1))));
    points -= back[i] * (i + 1);
  }
  return back;
}

export interface Moment { fight: boolean; turn: boolean; action: boolean; bonus: boolean; reaction: boolean }
const COST = { free: 0, action: 1, bonus: 2, reaction: 3 } as const;
export type PowerCost = keyof typeof COST;
/** 0 pode usar; negativo: ver `power_ready` no Rust. */
export function powerReady(has: boolean, left: number, need: number, cost: PowerCost, m: Moment, onlyFight: boolean): number {
  if (core?.power_ready) return core.power_ready(has, left, need, COST[cost], m.fight, m.turn, m.action, m.bonus, m.reaction, onlyFight);
  if (!has) return -1;
  if (left < need) return -2;
  if (!m.fight) return onlyFight ? -7 : 0;
  if (cost === 'reaction') return m.reaction ? -6 : 0;
  if (!m.turn) return -3;
  return cost === 'action' && m.action ? -4 : cost === 'bonus' && m.bonus ? -5 : 0;
}

/** Expulsar Mortos-Vivos: 0 resistiu, 1 foge, 2 destruído. */
export const turnUndead = (passed: boolean, cr: number, cleric: number, undead: boolean) => core?.turn_undead
  ? core.turn_undead(passed, cr, cleric, undead) : passed ? 0 : undead && cleric >= 5 && cr <= classTable('destroy', cleric) ? 2 : 1;

export const counterspell = (slot: number, level: number, roll: number) => core?.counterspell
  ? !!core.counterspell(slot, level, roll) : level <= slot || roll >= 10 + level;

/** Bônus de perícia além da proficiência; `half`: 1 Versatilidade, 2 Atleta Extraordinário. */
export const skillExtra = (proficient: boolean, prof: number, half: 0 | 1 | 2, traceless: boolean): number => core?.skill_extra
  ? core.skill_extra(proficient, prof, half, traceless)
  : (proficient || !half ? 0 : half === 2 ? Math.ceil(prof / 2) : Math.floor(prof / 2)) + (traceless ? 10 : 0);
/** Dado do teste com o mínimo do Talento Confiável ou da Loquacidade. */
export const checkFace = (face: number, reliable: boolean, glib: boolean): number => core?.check_face
  ? core.check_face(face, reliable, glib) : Math.max(face, glib ? 15 : reliable ? 10 : 0);
