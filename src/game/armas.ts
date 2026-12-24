import type { Creature } from './types';
import { ITEMS } from './items';

// Proficiência com armas (Livro do Jogador, cap. 5): sem proficiência, o ataque não soma o
// bônus de proficiência. As classes e raças listam categorias ("armas simples") ou armas
// específicas no plural ("espadas curtas"); aqui cada arma do jogo diz a qual nome responde.

export const SIMPLE_WEAPONS = ['club', 'dagger', 'greatclub', 'handaxe', 'javelin', 'light_hammer', 'mace', 'quarterstaff', 'sickle', 'spear', 'light_crossbow', 'dart', 'shortbow', 'sling'];
export const SIMPLE_RANGED = ['light_crossbow', 'dart', 'shortbow', 'sling'];
export const MARTIAL_WEAPONS = ['battleaxe', 'flail', 'glaive', 'greataxe', 'greatsword', 'halberd', 'lance', 'longsword', 'maul', 'morningstar', 'pike', 'rapier', 'scimitar', 'shortsword', 'trident', 'war_pick', 'warhammer', 'whip', 'blowgun', 'hand_crossbow', 'heavy_crossbow', 'longbow', 'net', 'colossal_sword'];
export const MARTIAL_RANGED = ['blowgun', 'hand_crossbow', 'heavy_crossbow', 'longbow', 'net'];

/** Nome (no plural, como nas listas de proficiência) de cada arma. */
export const GROUP: Record<string, string> = {
  club: 'clavas', dagger: 'adagas', greatclub: 'clavas grandes', handaxe: 'machadinhas', javelin: 'azagaias', light_hammer: 'martelos leves',
  mace: 'maças', quarterstaff: 'bordões', sickle: 'foices', spear: 'lanças', light_crossbow: 'bestas leves', dart: 'dardos', shortbow: 'arcos curtos',
  sling: 'fundas', battleaxe: 'machados de batalha', flail: 'manguais', glaive: 'glaives', greataxe: 'machados grandes', greatsword: 'montantes',
  halberd: 'alabardas', lance: 'lanças de montaria', longsword: 'espadas longas', maul: 'malhos', morningstar: 'maças estrela', pike: 'piques',
  rapier: 'rapieiras', scimitar: 'cimitarras', shortsword: 'espadas curtas', trident: 'tridentes', war_pick: 'picaretas de guerra',
  warhammer: 'martelos de guerra', whip: 'chicotes', blowgun: 'zarabatanas', hand_crossbow: 'bestas de mão', heavy_crossbow: 'bestas pesadas',
  longbow: 'arcos longos', net: 'redes',
};

/** Armas especiais e mágicas contam como a arma comum de que são feitas. */
const BASE: Record<string, string> = {
  ember_blade: 'longsword', silvered_shortsword: 'shortsword', silvered_longsword: 'longsword', silvered_dagger: 'dagger',
  sun_blade: 'longsword', martyr_femur: 'mace', blood_spear: 'spear', vampiric_staff: 'quarterstaff', crusader_blade: 'shortsword',
  mace_of_terror: 'mace', wooden_stake: 'club', colossal_sword: 'greatsword',
  espada_sombria: 'longsword', espada_enferrujada: 'shortsword', pa_coveiro: 'club', remo: 'quarterstaff', rede_pesca: 'net',
};

/** A criatura sabe usar esta arma? Criaturas sem lista (monstros, saves antigos) contam como proficientes. */
export function weaponProficient(c: Creature, itemId: string | undefined): boolean {
  if (!itemId || !c.weaponProfs) return true;
  const id = BASE[itemId] ?? itemId;
  const cat = MARTIAL_WEAPONS.includes(id) ? 'armas marciais' : SIMPLE_WEAPONS.includes(id) ? 'armas simples' : null;
  if (!cat || ITEMS[itemId]?.type !== 'weapon') return true; // armas naturais e coisas sem categoria
  return c.weaponProfs.includes(cat) || c.weaponProfs.includes(GROUP[id]);
}

const ARMOR_NAME = { light: 'armaduras leves', medium: 'armaduras médias', heavy: 'armaduras pesadas', shield: 'escudos' };
/** Veste armadura ou escudo sem proficiência: desvantagem em Força e Destreza e nada de magias. */
export const clumsy = (c: Creature): boolean => !!c.armorProfs && !c.form && [c.equipment.chest, c.equipment.offHand].some((i) => {
  const kind = i ? ITEMS[i.itemId]?.armor?.kind : undefined;
  return !!kind && !c.armorProfs!.some((p) => p.startsWith(ARMOR_NAME[kind]));
});

/** Talento Ambidestro: luta com duas armas mesmo que não sejam leves (e +1 na CA). */
export const dualWielder = (c: Creature) => !!c.feats?.includes('dual_wielder');
