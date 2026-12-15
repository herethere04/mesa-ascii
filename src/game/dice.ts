import { core, numbers, result, upload } from '../rust/core';
// Rolagem de dados: "d20", "2d6+3", "1d8-1", "4d6kh3" (mantém os 3 maiores)

export interface RollResult {
  expr: string;
  total: number;
  rolls: number[];
  /** Cada dado rolado, com o número de lados (para a animação). */
  dice: { sides: number; value: number }[];
  mod: number;
  text: string; // "2d6+3 = [4, 2] + 3 = 9"
}

export function rnd(n: number): number {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return (a[0] % n) + 1;
}

export function roll(expr: string, critDouble = false): RollResult {
  if (core) {
    upload(expr);
    const count = core.dice_prepare(critDouble);
    if (count >= 0) {
      const entropy = crypto.getRandomValues(new Uint32Array(count));
      numbers(count).set(entropy);
      return result<RollResult>(core.dice_result());
    }
  }
  const clean = expr.replace(/\s+/g, '').toLowerCase();
  const parts = clean.match(/[+-]?[^+-]+/g) ?? ['0'];
  let total = 0;
  let mod = 0;
  const rolls: number[] = [];
  const dice: { sides: number; value: number }[] = [];
  const shown: string[] = [];
  for (const part of parts) {
    const sign = part.startsWith('-') ? -1 : 1;
    const body = part.replace(/^[+-]/, '');
    const m = body.match(/^(\d*)d(\d+)(kh(\d+)|kl(\d+))?$/);
    if (m) {
      let count = m[1] ? parseInt(m[1], 10) : 1;
      if (critDouble) count *= 2;
      const sides = parseInt(m[2], 10);
      const rs: number[] = [];
      for (let i = 0; i < Math.min(count, 100); i++) rs.push(rnd(sides));
      let kept = rs;
      if (m[4]) kept = [...rs].sort((a, b) => b - a).slice(0, parseInt(m[4], 10));
      if (m[5]) kept = [...rs].sort((a, b) => a - b).slice(0, parseInt(m[5], 10));
      const sum = kept.reduce((a, b) => a + b, 0);
      total += sign * sum;
      rolls.push(...rs);
      dice.push(...rs.map((value) => ({ sides, value })));
      shown.push(`${sign < 0 ? '- ' : shown.length ? '+ ' : ''}[${rs.join(', ')}]`);
    } else {
      const n = parseInt(body, 10);
      if (!isNaN(n)) {
        total += sign * n;
        mod += sign * n;
        shown.push(`${sign < 0 ? '- ' : shown.length ? '+ ' : ''}${n}`);
      }
    }
  }
  return { expr, total, rolls, dice, mod, text: `${expr} = ${shown.join(' ')} = ${total}` };
}

/** d20 com vantagem/desvantagem. */
export function d20(adv: 'adv' | 'dis' | null = null): { value: number; rolls: number[] } {
  const a = rnd(20);
  if (!adv) return { value: a, rolls: [a] };
  const b = rnd(20);
  return { value: core ? core.choose_d20(a, b, adv === 'adv') : adv === 'adv' ? Math.max(a, b) : Math.min(a, b), rolls: [a, b] };
}

/** Valor máximo de uma expressão de dados (para crítico "máximo + rolagem"). */
export function maxOf(expr: string): number {
  let total = 0;
  for (const part of expr.replace(/\s+/g, '').match(/[+-]?[^+-]+/g) ?? []) {
    const m = part.replace(/^[+-]/, '').match(/^(\d*)d(\d+)$/);
    if (m) total += (m[1] ? parseInt(m[1], 10) : 1) * parseInt(m[2], 10);
  }
  return total;
}

export const fmtMod = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
