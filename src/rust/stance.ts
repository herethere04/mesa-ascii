import type { Ability, Creature } from '../game/types';
import { core } from './core';
import { d20 } from '../game/dice';

// Ponte de rust/src/stance.rs: o que as condições causam no combate. Sem o núcleo (?motor=ts), o mesmo cálculo em TS.
const CEGO = 1, MEDO = 2, VENENO = 4, IMPEDIDO = 8, CAIDO = 16, PARALISADO = 32, ATORDOADO = 64, INCONSCIENTE = 128,
  PETRIFICADO = 256, INCAPACITADO = 512, CONTORNADO = 1024, AGARRADO = 2048;
const HELPLESS = PARALISADO | ATORDOADO | INCONSCIENTE | PETRIFICADO;
const BIT: Record<string, number> = {
  cego: CEGO, amedrontado: MEDO, envenenado: VENENO, impedido: IMPEDIDO, caído: CAIDO, paralisado: PARALISADO,
  atordoado: ATORDOADO, inconsciente: INCONSCIENTE, petrificado: PETRIFICADO, incapacitado: INCAPACITADO,
  contornado: CONTORNADO, agarrado: AGARRADO,
  // condições das magias
  'caído (rindo)': CAIDO | INCAPACITADO, hipnotizado: INCAPACITADO | AGARRADO, banido: INCAPACITADO | AGARRADO, expulso: INCAPACITADO, nauseado: INCAPACITADO, encolhido: INCAPACITADO,
  letárgico: INCAPACITADO | AGARRADO, 'morte aparente': CEGO | INCAPACITADO | AGARRADO, 'animação suspensa': CEGO | INCAPACITADO | AGARRADO, aprisionado: INCAPACITADO | AGARRADO,
  dançando: AGARRADO | CONTORNADO | MEDO,
};
const mask = (c: Creature) => c.conditions.reduce((n, k) => n | (BIT[k] ?? 0), 0);

/** A criatura pode agir e reagir (nem inconsciente, paralisada, atordoada, petrificada ou incapacitada)? */
export const canAct = (c: Creature) => !c.dead && (core?.can_act ? !!core.can_act(mask(c)) : !(mask(c) & (HELPLESS | INCAPACITADO)));

/** Condição que zera o deslocamento (agarrado, impedido, paralisado...). */
export const immobile = (c: Creature) => core?.immobile ? !!core.immobile(mask(c)) : !!(mask(c) & (HELPLESS | IMPEDIDO | AGARRADO));

const ADV = ['alvo inconsciente', 'alvo paralisado', 'alvo atordoado', 'alvo petrificado', 'alvo impedido', 'alvo caído', 'alvo contornado'];
const DIS = ['amedrontado', 'cego', 'envenenado', 'impedido', 'caído', 'alvo caído e longe', 'exaustão', 'sobrecarga pesada'];

/** Vantagens e desvantagens que vêm das condições de quem ataca e do alvo. */
export function attackStance(a: Creature, t: Creature, distance: number, heavy: boolean): { adv: string[]; dis: string[] } {
  const am = mask(a), tm = mask(t), ex = a.exhaustion ?? 0;
  let bits: number;
  if (core?.attack_stance) bits = core.attack_stance(am, tm, distance, ex, heavy);
  else {
    const near = distance <= 1, on = (list: unknown[]) => list.reduce<number>((n, x, i) => n | (x ? 1 << i : 0), 0);
    bits = on([tm & INCONSCIENTE, tm & PARALISADO, tm & ATORDOADO, tm & PETRIFICADO, tm & IMPEDIDO, tm & CAIDO && near, tm & CONTORNADO])
      | on([am & MEDO, am & CEGO, am & VENENO, am & IMPEDIDO, am & CAIDO, tm & (CAIDO | INCONSCIENTE) && !near, ex >= 3, heavy]) << 16;
  }
  return { adv: ADV.filter((_, i) => bits & 1 << i), dis: DIS.filter((_, i) => bits & 1 << (16 + i)) };
}

/** 0 errou, 1 acertou, 2 crítico (`from`: menor face que critica). */
export function strikeResult(natural: number, total: number, ac: number, from: number, t: Creature, distance: number): number {
  if (core?.strike_result) return core.strike_result(natural, total, ac, from, mask(t), distance);
  const r = natural === 20 ? 2 : Number(natural !== 1 && total >= ac);
  return r === 1 && (natural >= from || (mask(t) & (PARALISADO | INCONSCIENTE) && distance <= 1)) ? 2 : r;
}

/** Teste de resistência: -2 falha automática, -1 desvantagem, 0 normal, 1 vantagem. */
export function saveStance(c: Creature, ab: Ability, help: boolean): number {
  const kind = ab === 'str' ? 0 : ab === 'dex' ? 1 : 2, m = mask(c), ex = c.exhaustion ?? 0;
  if (core?.save_stance) return core.save_stance(m, kind, help, ex);
  if (kind < 2 && m & HELPLESS) return -2;
  return Number(help) - Number(ex >= 3 || (kind === 1 && !!(m & IMPEDIDO)));
}

/** Rola o d20 do teste de resistência com a vantagem que as condições dão. */
export function saveDie(c: Creature, ab: Ability, help = false, hinder = false) {
  const bad = hinder ? saveStance(c, ab, false) : 0;
  const k = !hinder ? saveStance(c, ab, help) : bad === -2 ? bad : Number(help) - 1;
  return { auto: k === -2, r: d20(k === 1 ? 'adv' : k === -1 ? 'dis' : null) };
}

/** Dados (d6) do Ataque Furtivo; `odds`: 1 vantagem, 0 normal, -1 desvantagem. */
export function sneakDice(rogue: number, weapon: boolean, odds: number, ally: boolean, used: boolean): number {
  if (core?.sneak_dice) return core.sneak_dice(rogue, weapon, odds, ally, used);
  return rogue < 1 || !weapon || used || odds < 0 || (odds === 0 && !ally) ? 0 : Math.ceil(rogue / 2);
}

/** Menor face que critica com arma (Campeão). */
export const critFrom = (champion: number) => core?.crit_from ? core.crit_from(champion) : champion >= 15 ? 18 : champion >= 3 ? 19 : 20;

/** Dado das Artes Marciais do monge (0 = não é monge). */
export const martialDie = (monk: number) => core?.martial_die ? core.martial_die(monk) : monk < 1 ? 0 : monk < 5 ? 4 : monk < 11 ? 6 : monk < 17 ? 8 : 10;
