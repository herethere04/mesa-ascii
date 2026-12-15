import { core, numbers } from '../rust/core';
import { ITEMS } from './items';
import { abilityScore } from './sintonia';
import type { Creature, ItemDef } from './types';

// Peso, tamanho na grade do inventário e capacidade de carga (Livro do Jogador, cap. 7).
// Os itens guardam o peso em libras (como o SRD); a mesa mostra em kg do jeito do livro em
// português: 1 lb = 0,5 kg. Moedas: 100 moedas ≈ 1 kg.

export const KG = (lb: number) => lb / 2;
export const fmtKg = (kg: number) => `${(Math.round(kg * 10) / 10).toLocaleString('pt-BR')} kg`;

// ------------------------------------------------------------------ tamanho na grade

/** Armas compridas que ocupam 1×3 mesmo sem a propriedade duas mãos. */
const LONG = new Set(['spear', 'quarterstaff', 'trident', 'lance', 'javelin', 'vampiric_staff', 'blood_spear']);
/** Exceções ao tamanho padrão do tipo. */
const GRID_OVERRIDE: Record<string, [number, number]> = {
  // pacotes, roupas e objetos grandes
  burglars_pack: [2, 2], diplomats_pack: [2, 2], dungeoneers_pack: [2, 2], entertainers_pack: [2, 2], explorers_pack: [2, 2],
  priests_pack: [2, 2], scholars_pack: [2, 2], monster_hunters_pack: [2, 2], hunting_trap: [2, 2], wing_glider: [2, 2],
  common_clothes: [2, 2], fine_clothes: [2, 2], travelers_clothes: [2, 2], costume: [2, 2], vestments: [2, 2], winter_blanket: [2, 2],
  // compridos
  torch_item: [1, 2], lantern: [1, 2], crowbar: [1, 2], shovel: [1, 3], hammer: [1, 2], musical_instrument: [1, 2],
  small_knife: [1, 2], supplicant_icon: [1, 2], saint_statuette: [1, 2], gold_idol: [1, 2], holy_water: [1, 1],
};

/** Tamanho padrão de cada tipo de item na grade, em células [largura, altura]. */
export const GRID_RULES: { label: string; size: [number, number] }[] = [
  { label: 'Arma de uma mão', size: [1, 2] },
  { label: 'Arma de duas mãos, pesada ou comprida (arcos, armas de haste, lanças, cajados)', size: [1, 3] },
  { label: 'Munição (aljava, estojo de virotes)', size: [1, 2] },
  { label: 'Armadura de torso, escudo, roupas, pacotes e objetos grandes', size: [2, 2] },
  { label: 'Botas e proteção das pernas', size: [1, 2] },
  { label: 'Elmo, capuz, luvas, amuleto, anel', size: [1, 1] },
  { label: 'Poção, comida, frasco, joia, carta, chave, bugiganga, item pequeno', size: [1, 1] },
];

export function gridSize(d: ItemDef): [number, number] {
  const o = GRID_OVERRIDE[d.id];
  if (o) return o;
  switch (d.type) {
    case 'weapon': return d.props?.includes('twoHanded') || d.props?.includes('heavy') || d.props?.includes('reach') || LONG.has(d.id) ? [1, 3] : [1, 2];
    case 'armor': case 'shield': return [2, 2];
    case 'ammo': case 'boots': case 'cloak': return [1, 2];
    default: return d.slot === 'legs' ? [1, 2] : [1, 1];
  }
}

// ------------------------------------------------------------------ peso e carga

/** Peso carregado em kg: inventário + equipado + moedas. */
export function carriedKg(c: Creature): number {
  if (core) {
    const worn = Object.values(c.equipment);
    const data = numbers(c.inventory.length * 2 + worn.length);
    c.inventory.forEach((item, i) => {
      data[2*i] = ITEMS[item.itemId]?.weight ?? 0;
      data[2*i+1] = item.qty;
    });
    worn.forEach((item, i) => { data[2*c.inventory.length+i] = item ? ITEMS[item.itemId]?.weight ?? 0 : 0; });
    return core.carried_kg(c.gold ?? 0, worn.length);
  }
  const lb = c.inventory.reduce((s, i) => s + (ITEMS[i.itemId]?.weight ?? 0) * i.qty, 0)
    + Object.values(c.equipment).reduce((s, i) => s + (i ? ITEMS[i.itemId]?.weight ?? 0 : 0), 0);
  return KG(lb) + (c.gold ?? 0) / 100;
}

const SIZE_MULT: Record<string, number> = { tiny: 0.5, small: 1, medium: 1, large: 2, huge: 4, gargantuan: 8 };
const SIZE_NAME: Record<string, string> = { tiny: 'Miúdo', large: 'Grande', huge: 'Enorme', gargantuan: 'Imenso' };

/** O bárbaro do Guerreiro Totêmico no 6º nível pode ter escolhido o Urso no Aspecto da Besta. */
export const canBearAspect = (c: Creature) => !!c.classes?.some((k) => k.id === 'barbarian' && k.sub === 'totem_warrior' && k.level >= 6);

export interface Capacity {
  /** Capacidade de carga (7,5 × For em kg, com os multiplicadores). */
  max: number;
  /** Limites da regra variante: sobrecarregado e sobrecarga pesada. */
  light: number;
  heavy: number;
  /** Erguer, empurrar ou arrastar (o dobro da capacidade). */
  drag: number;
  factors: string[];
}

export function capacity(c: Creature): Capacity {
  const str = abilityScore(c, 'str');
  let mult = 1;
  const factors = [`Força ${str} × 7,5 kg`];
  const size = c.stat?.size;
  if (size && SIZE_MULT[size] !== 1) { mult *= SIZE_MULT[size]; factors.push(`tamanho ${SIZE_NAME[size]} ×${SIZE_MULT[size]}`); }
  if (c.bearAspect && canBearAspect(c)) { mult *= 2; factors.push('Aspecto da Besta (Urso) ×2'); }
  if (c.effects?.some((e) => e.spell === 'enhance_ability' && /touro|força/i.test(e.name))) { mult *= 2; factors.push('Força do Touro ×2'); }
  if (core) {
    const data = numbers(4);
    core.capacity(str, mult);
    return { max: data[0], light: data[1], heavy: data[2], drag: data[3], factors };
  }
  return { max: str * 7.5 * mult, light: str * 2.5 * mult, heavy: str * 5 * mult, drag: str * 15 * mult, factors };
}

export type Load = 'ok' | 'light' | 'heavy' | 'over';
/** Estado de carga pela regra da sala: 'basic' só pesa acima da capacidade; 'variant' usa os dois limites. */
export function loadOf(c: Creature, rule: 'off' | 'basic' | 'variant' = 'basic'): Load {
  if (rule === 'off') return 'ok';
  const kg = carriedKg(c), cap = capacity(c);
  if (core) return (['ok', 'light', 'heavy', 'over'] as const)[core.load(kg, cap.max, cap.heavy, cap.light, rule === 'variant')];
  if (kg > cap.max) return 'over';
  if (rule === 'variant') return kg > cap.heavy ? 'heavy' : kg > cap.light ? 'light' : 'ok';
  return 'ok';
}
export const LOAD_LABEL: Record<Load, string> = {
  ok: 'carga normal', light: 'sobrecarregado (−3 m)', heavy: 'sobrecarga pesada (−6 m, desvantagem em For, Des e Con)',
  over: 'acima da capacidade (anda só 1,5 m)',
};
