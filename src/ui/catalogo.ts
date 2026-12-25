import { avgDamage } from '../game/dnd/monstros';
import { fmtMod } from '../game/dice';
import { ITEMS, TYPE_LABEL } from '../game/items';
import type { ItemDef } from '../game/types';
import { ICON_URL } from './icones';

// Catálogo de itens como o mestre o vê: categorias, raridade e ordem, no glossário e em "Dar item".

export const RARITY_LABEL: Record<string, string> = {
  comum: 'Item comum', incomum: 'Item mágico incomum', rara: 'Item mágico raro', 'muito rara': 'Item mágico muito raro',
  lendária: 'Item lendário', artefato: 'Artefato',
};
export const rarityOf = (d: ItemDef) => d.rarity ?? (d.bonus || d.extraDamage ? 'incomum' : 'comum');
export const rcls = (d: ItemDef) => 'r-' + rarityOf(d).replace(/\s|á/g, (x) => (x === 'á' ? 'a' : '-'));

export type CatId = 'all' | 'weapon' | 'ranged' | 'armor' | 'wear' | 'jewel' | 'wondrous' | 'potion' | 'food' | 'ammo' | 'treasure' | 'misc';
export const CATS: { id: CatId; label: string; types: string[]; pic: string }[] = [
  { id: 'all', label: 'Todos', types: [], pic: 'explorers_pack' },
  { id: 'weapon', label: 'Armas corpo a corpo', types: ['weapon'], pic: 'longsword' },
  { id: 'ranged', label: 'Armas à distância', types: [], pic: 'longbow' },
  { id: 'armor', label: 'Armaduras e escudos', types: ['armor', 'shield'], pic: 'shield' },
  { id: 'wear', label: 'Vestimentas', types: ['helm', 'gloves', 'boots', 'cloak', 'belt'], pic: 'boots' },
  { id: 'jewel', label: 'Anéis e amuletos', types: ['ring', 'amulet'], pic: 'ring_protection' },
  { id: 'wondrous', label: 'Itens maravilhosos', types: ['wondrous'], pic: 'spellbook' },
  { id: 'potion', label: 'Poções', types: ['potion'], pic: 'potion_heal' },
  { id: 'food', label: 'Comida', types: ['food'], pic: 'ration' },
  { id: 'ammo', label: 'Munição', types: ['ammo'], pic: 'arrows' },
  { id: 'treasure', label: 'Tesouros', types: ['treasure'], pic: 'ruby' },
  { id: 'misc', label: 'Diversos', types: ['misc'], pic: 'crowbar' },
];
export const isRanged = (d: ItemDef) => d.type === 'weapon' && !!d.props?.includes('ranged');
export const catOf = (d: ItemDef): CatId => isRanged(d) ? 'ranged' : (CATS.find((c) => c.id !== 'all' && c.types.includes(d.type))?.id ?? 'misc');
export const magical = (d: ItemDef) => rarityOf(d) !== 'comum' || !!d.attune || !!d.power;
export const fold = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const RARITIES = ['comum', 'incomum', 'rara', 'muito rara', 'lendária', 'artefato'];
export const RARITY_GROUP: Record<string, string> = { comum: 'Comuns', incomum: 'Incomuns', rara: 'Raros', 'muito rara': 'Muito raros', lendária: 'Lendários', artefato: 'Artefatos' };
export const po = (x: number) => x.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

/** Força aproximada do item, só para ordenar a lista do mais fraco ao mais forte dentro da raridade. */
function strength(d: ItemDef): number {
  if (d.coin) return -1; // moedas primeiro nos tesouros, da menor para a maior pelo valor
  let s = 0;
  if (d.damage) s += avgDamage(d.damage) + (d.bonus ?? 0) * 1.5;
  if (d.extraDamage) s += avgDamage(d.extraDamage.dice) * (d.extraDamage.vs ? 0.5 : 1);
  if (d.armor) s += d.armor.kind === 'shield' ? 2 + (d.bonus ?? 0) : d.armor.base + (d.bonus ?? 0) + (d.armor.dexMax === null ? 3 : Math.min(3, d.armor.dexMax));
  if (d.heal) s += avgDamage(d.heal);
  s += (d.acBonus ?? 0) * 4 + (d.saveBonus ?? 0) * 4 + (d.resist?.length ?? 0) * 3;
  if (d.setScore) s += Object.values(d.setScore).reduce((a, v) => a + (v ?? 0) - 10, 0) / 2;
  return s;
}
const rank = (d: ItemDef) => { const i = RARITIES.indexOf(rarityOf(d)); return i < 0 ? RARITIES.length : i; };
export const byPower = (a: ItemDef, b: ItemDef) => rank(a) - rank(b) || strength(a) - strength(b) || a.value - b.value || a.name.localeCompare(b.name, 'pt-BR');

/** Item que ilustra a categoria: o de exemplo, ou o do primeiro item da categoria que tiver imagem. */
export function catItem(c: (typeof CATS)[number], list: ItemDef[]) {
  return ITEMS[c.pic] && ICON_URL[c.pic] ? ITEMS[c.pic] : list.find((x) => (c.id === 'all' || c.types.includes(x.type)) && ICON_URL[x.id]);
}

/** Linha de baixo do item na lista: dano, CA ou cura, raridade e preço. */
export function itemLine(x: ItemDef) {
  if (x.coin) return `moeda · 1 ${x.coin} = ${po(x.value)} po`;
  const what = x.damage ? `${x.damage}${x.bonus ? fmtMod(x.bonus) : ''} ${x.damageAs ?? x.damageType ?? ''}`
    : x.armor ? `${x.armor.kind === 'shield' ? '+' : 'CA '}${x.armor.base + (x.bonus ?? 0)}${x.armor.kind === 'shield' ? ' CA' : ''}`
      : x.heal ? `cura ${x.heal}` : TYPE_LABEL[x.type] ?? x.type;
  return `${what}${magical(x) ? ` · ${rarityOf(x)}` : ''} · ${po(x.value)} po`;
}
