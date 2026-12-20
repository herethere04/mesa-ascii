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

/** Crítico: `'max'` soma o máximo dos dados a uma rolagem normal; `'double'` (ou `true`) rola em dobro. */
export type Crit = boolean | 'double' | 'max';

export function roll(expr: string, crit: Crit = false): RollResult {
  const mode = crit === 'max' ? 2 : crit ? 1 : 0;
  if (core) {
    upload(expr);
    const count = core.dice_prepare(mode);
    if (count >= 0) {
      const entropy = crypto.getRandomValues(new Uint32Array(count));
      numbers(count).set(entropy);
      return result<RollResult>(core.dice_result());
    }
  }
  const clean = expr.replace(/\s+/g, '').toLowerCase();
  // mesmos limites do Rust (rust/src/dice.rs): até 200 caracteres e 32 termos
  const all = clean.length > 200 ? [] : clean.match(/[+-]?[^+-]+/g) ?? ['0'];
  const parts = all.length > 32 ? [] : all;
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
      if (mode === 1) count *= 2;
      count = Math.min(count, 100);
      const sides = parseInt(m[2], 10);
      if (!(sides >= 1)) continue;
      if (mode === 2) {
        const keep = m[4] ?? m[5];
        const top = (keep ? Math.min(parseInt(keep, 10), count) : count) * sides;
        total += sign * top;
        shown.push(`${sign < 0 ? '- ' : shown.length ? '+ ' : ''}máx ${top}`);
      }
      const rs: number[] = [];
      for (let i = 0; i < count; i++) rs.push(rnd(sides));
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

export const fmtMod = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
