import { effect, lv } from './poderes';
import { skillExtra } from '../rust/powers';
import type { Abilities, Creature, ItemInstance, Look, Skill, Slot } from './types';
import { inst, newUid } from './items';
import { rnd } from './dice';

// Modelos de NPC (aldeões, monstros, chefes) e classes de personagem.

export interface Template {
  id: string;
  name: string;
  group: 'Pessoas' | 'Monstros' | 'Chefes' | 'Aleatório';
  hostile: boolean;
  boss?: boolean;
  look: Look;
  abilities: Abilities;
  prof: number;
  hp: string; // dados de vida
  naturalAc?: number;
  speed: number;
  skills: Skill[];
  equip: Partial<Record<Slot, string>>;
  pockets: [string, number, number][]; // [itemId, chance%, qtd]
  gold: [number, number];
  level: number;
  names?: string[];
}

const A = (str: number, dex: number, con: number, int: number, wis: number, cha: number): Abilities => ({ str, dex, con, int, wis, cha });
const human = (skin = '#c8a27e', hair = '#2b1d14', scale = 1): Look => ({ body: 'human', skin, hair, scale });

export const TEMPLATES: Template[] = [
  { id: 'villager', name: 'Aldeão', group: 'Pessoas', hostile: false, look: human(), abilities: A(10, 10, 10, 10, 10, 10), prof: 2, hp: '1d8', speed: 30, skills: [], equip: { chest: 'robe', legs: 'trousers', feet: 'boots' }, pockets: [['bread', 60, 1], ['apple', 40, 1], ['bone_dice', 20, 1]], gold: [0, 4], level: 0 },
  { id: 'merchant', name: 'Mercador', group: 'Pessoas', hostile: false, look: human('#d9b38c', '#5a4632'), abilities: A(9, 10, 10, 12, 13, 14), prof: 2, hp: '2d8', speed: 30, skills: ['perception', 'insight', 'persuasion'], equip: { chest: 'padded', head: 'hood', legs: 'trousers', feet: 'boots', neck: 'amulet' }, pockets: [['coin_purse', 90, 1], ['silver_ring', 40, 1], ['letter', 30, 1], ['cheese', 50, 1]], gold: [10, 40], level: 1 },
  { id: 'guard', name: 'Guarda', group: 'Pessoas', hostile: false, look: human('#b98f6a'), abilities: A(13, 12, 12, 10, 11, 10), prof: 2, hp: '2d8+2', speed: 30, skills: ['perception'], equip: { chest: 'chain_shirt', head: 'helm', mainHand: 'spear', offHand: 'shield', legs: 'trousers', feet: 'boots' }, pockets: [['ration', 70, 1], ['key_rusty', 25, 1]], gold: [2, 10], level: 1 },
  { id: 'bandit', name: 'Bandido', group: 'Pessoas', hostile: true, look: human('#a77d5c', '#1a1310'), abilities: A(11, 12, 12, 10, 10, 10), prof: 2, hp: '2d8+2', speed: 30, skills: [], equip: { chest: 'leather', head: 'hood', mainHand: 'shortsword', legs: 'trousers', feet: 'boots' }, pockets: [['coin_purse', 50, 1], ['dagger', 30, 1], ['ale', 40, 1], ['map_scrap', 10, 1]], gold: [1, 12], level: 1 },
  { id: 'bandit_captain', name: 'Capitão Bandido', group: 'Pessoas', hostile: true, look: human('#9c7353', '#0f0b08', 1.05), abilities: A(15, 16, 14, 14, 11, 14), prof: 2, hp: '10d8+20', speed: 30, skills: ['athletics', 'deception', 'perception'], equip: { chest: 'studded', head: 'coif', mainHand: 'longsword', feet: 'greaves', hands: 'gloves' }, pockets: [['coin_purse', 100, 2], ['ruby', 50, 1], ['potion_heal', 60, 1], ['letter', 50, 1]], gold: [20, 60], level: 3 },
  { id: 'goblin', name: 'Goblin', group: 'Monstros', hostile: true, look: { body: 'goblin', skin: '#6f8f3a', hair: '#1a1a12', scale: 0.72 }, abilities: A(8, 14, 10, 10, 8, 8), prof: 2, hp: '2d6', speed: 30, skills: ['stealth'], equip: { chest: 'leather', mainHand: 'shortsword', offHand: 'shield' }, pockets: [['bone_dice', 40, 1], ['apple', 30, 1], ['silver_ring', 10, 1]], gold: [0, 6], level: 0, names: ['Grisk', 'Nub', 'Zagg', 'Pik', 'Skrel', 'Mog', 'Trik'] },
  { id: 'orc', name: 'Orc', group: 'Monstros', hostile: true, look: { body: 'orc', skin: '#5d6b4a', hair: '#111', scale: 1.12 }, abilities: A(16, 12, 16, 7, 11, 10), prof: 2, hp: '2d8+6', speed: 30, skills: ['intimidation'], equip: { chest: 'studded', mainHand: 'greataxe' }, pockets: [['ration', 60, 1], ['bone_dice', 20, 1]], gold: [1, 10], level: 1, names: ['Gorza', 'Urgak', 'Thrak', 'Mulgra', 'Brog'] },
  { id: 'skeleton', name: 'Esqueleto', group: 'Monstros', hostile: true, look: { body: 'skeleton', skin: '#d8d0c0', hair: '#000', scale: 1 }, abilities: A(10, 14, 15, 6, 8, 5), prof: 2, hp: '2d8+4', speed: 30, skills: [], equip: { mainHand: 'shortsword', chest: 'chain_shirt' }, pockets: [['silver_ring', 15, 1]], gold: [0, 3], level: 1, names: ['Esqueleto'] },
  { id: 'wolf', name: 'Lobo', group: 'Monstros', hostile: true, look: { body: 'wolf', skin: '#6b6660', hair: '#3a3632', scale: 1 }, abilities: A(12, 15, 12, 3, 12, 6), prof: 2, hp: '2d8+2', naturalAc: 13, speed: 40, skills: ['perception', 'stealth'], equip: { mainHand: 'claws' }, pockets: [], gold: [0, 0], level: 1, names: ['Lobo'] },
  { id: 'giant_spider', name: 'Aranha Gigante', group: 'Monstros', hostile: true, look: { body: 'spider', skin: '#4a3b30', hair: '#2a2018', scale: 1.4 }, abilities: A(14, 16, 12, 2, 11, 4), prof: 2, hp: '4d10+4', naturalAc: 14, speed: 30, skills: ['stealth', 'perception'], equip: { mainHand: 'bite' }, pockets: [['spider_silk', 80, 2]], gold: [0, 0], level: 2, names: ['Aranha Gigante'] },
  { id: 'boss_widow', name: 'A Tecelã do Crepúsculo', group: 'Chefes', hostile: true, boss: true, look: { body: 'spider', skin: '#3a2c24', hair: '#1c1410', scale: 2.6 }, abilities: A(18, 16, 16, 6, 14, 8), prof: 3, hp: '12d10+36', naturalAc: 16, speed: 40, skills: ['stealth', 'perception'], equip: { mainHand: 'bite' }, pockets: [['spider_silk', 100, 5], ['gold_idol', 100, 1], ['ruby', 70, 2]], gold: [50, 120], level: 6, names: ['A Tecelã do Crepúsculo'] },
  { id: 'boss_knight', name: 'Cavaleiro da Falsa Aurora', group: 'Chefes', hostile: true, boss: true, look: { body: 'human', skin: '#8a7a70', hair: '#000', scale: 1.35 }, abilities: A(20, 11, 18, 11, 14, 16), prof: 3, hp: '14d10+56', speed: 30, skills: ['athletics', 'intimidation', 'perception'], equip: { chest: 'dark_plate', head: 'crown_embers', mainHand: 'ember_blade', offHand: 'steel_shield', hands: 'gauntlets', feet: 'greaves' }, pockets: [['potion_greater', 100, 1], ['gold_idol', 60, 1]], gold: [80, 200], level: 8, names: ['Cavaleiro da Falsa Aurora'] },
];

export const TEMPLATE_BY_ID = Object.fromEntries(TEMPLATES.map((t) => [t.id, t]));

// ---------------- classes de personagem ----------------

export interface ClassDef {
  id: string;
  name: string;
  hitDie: number;
  abilities: Abilities;
  skills: Skill[];
  equip: Partial<Record<Slot, string>>;
  pack: [string, number][];
  look: Partial<Look>;
  desc: string;
}

export const CLASSES: ClassDef[] = [
  { id: 'fighter', name: 'Guerreiro', hitDie: 10, abilities: A(16, 13, 15, 10, 12, 8), skills: ['athletics', 'perception'], equip: { chest: 'chain_mail', head: 'coif', mainHand: 'longsword', offHand: 'shield', legs: 'trousers', feet: 'boots' }, pack: [['ration', 3], ['potion_heal', 1], ['torch_item', 2]], look: {}, desc: 'Mestre das armas e da armadura. Aguenta a linha de frente.' },
  { id: 'rogue', name: 'Ladino', hitDie: 8, abilities: A(8, 16, 14, 12, 13, 10), skills: ['sleight', 'stealth', 'perception', 'acrobatics', 'deception'], equip: { chest: 'leather', head: 'hood', mainHand: 'shortsword', hands: 'gloves', legs: 'trousers', feet: 'boots' }, pack: [['dagger', 2], ['thieves_tools', 1], ['ration', 2], ['rope', 1]], look: {}, desc: 'Furtivo e habilidoso. Perito em Prestidigitação: ótimo para furtar.' },
  { id: 'wizard', name: 'Mago', hitDie: 6, abilities: A(8, 14, 13, 16, 12, 10), skills: ['arcana', 'history', 'investigation'], equip: { chest: 'mage_robe', mainHand: 'quarterstaff', legs: 'trousers', feet: 'boots', neck: 'amulet' }, pack: [['ration', 2], ['potion_heal', 1], ['letter', 1]], look: {}, desc: 'Conjurador estudioso. Frágil, mas devastador.' },
  { id: 'cleric', name: 'Clérigo', hitDie: 8, abilities: A(14, 10, 14, 10, 16, 12), skills: ['medicine', 'religion', 'insight'], equip: { chest: 'chain_shirt', head: 'helm', mainHand: 'mace', offHand: 'shield', neck: 'amulet', legs: 'trousers', feet: 'boots' }, pack: [['ration', 2], ['potion_heal', 2]], look: {}, desc: 'Servo de uma divindade. Cura e protege o grupo.' },
  { id: 'ranger', name: 'Patrulheiro', hitDie: 10, abilities: A(12, 16, 14, 10, 14, 8), skills: ['survival', 'stealth', 'perception', 'nature'], equip: { chest: 'studded', head: 'hood', mainHand: 'longbow', legs: 'trousers', feet: 'boots' }, pack: [['arrows', 1], ['shortsword', 1], ['ration', 3], ['rope', 1]], look: {}, desc: 'Caçador das terras selvagens. Mortal à distância.' },
  { id: 'barbarian', name: 'Bárbaro', hitDie: 12, abilities: A(16, 14, 16, 8, 12, 10), skills: ['athletics', 'intimidation', 'survival'], equip: { mainHand: 'greataxe', legs: 'trousers', feet: 'boots' }, pack: [['handaxe', 2], ['ration', 4], ['ale', 1]], look: {}, desc: 'Fúria primal. Sem armadura (CA 10 + Des + Con).' },
];

export const CLASS_BY_ID = Object.fromEntries(CLASSES.map((c) => [c.id, c]));

// ---------------- nomes aleatórios ----------------

const FIRST = ['Aldric', 'Bren', 'Cassia', 'Doran', 'Elara', 'Fenna', 'Garrick', 'Hilda', 'Ivo', 'Jora', 'Kael', 'Lysa', 'Marek', 'Nessa', 'Orin', 'Petra', 'Quill', 'Rurik', 'Selene', 'Tobin', 'Ulla', 'Varn', 'Wren', 'Yorick', 'Zara', 'Otto', 'Mirela', 'Tadeu', 'Iolanda', 'Bento'];
const LAST = ['da Ponte', 'Corvo', 'Pedregal', 'do Vale', 'Mão-Leve', 'Ferrabraz', 'Cinzento', 'Ventania', 'da Névoa', 'Barba-Rubra', 'Alto-Monte', 'Pé-de-Lama'];
const pick = <T,>(arr: T[]): T => arr[rnd(arr.length) - 1];
export const randomName = () => `${pick(FIRST)} ${pick(LAST)}`;

const SKINS = ['#e0b994', '#c8a27e', '#a77d5c', '#8a5f40', '#6b4630', '#f0cfb0'];
const HAIRS = ['#1a1310', '#3b2a1e', '#6b4a2b', '#b08850', '#d8c8a8', '#8a2a1a', '#cfcfcf'];

// ---------------- derivados (modificadores, CA etc.) ----------------

export const mod = (score: number) => Math.floor((score - 10) / 2);

export const SKILL_ABILITY: Record<Skill, keyof Abilities> = {
  acrobatics: 'dex', animal: 'wis', arcana: 'int', athletics: 'str', deception: 'cha', history: 'int',
  insight: 'wis', intimidation: 'cha', investigation: 'int', medicine: 'wis', nature: 'int', perception: 'wis',
  performance: 'cha', persuasion: 'cha', religion: 'int', sleight: 'dex', stealth: 'dex', survival: 'wis',
};

export const SKILL_LABEL: Record<Skill, string> = {
  acrobatics: 'Acrobacia', animal: 'Lidar c/ Animais', arcana: 'Arcanismo', athletics: 'Atletismo', deception: 'Enganação',
  history: 'História', insight: 'Intuição', intimidation: 'Intimidação', investigation: 'Investigação', medicine: 'Medicina',
  nature: 'Natureza', perception: 'Percepção', performance: 'Atuação', persuasion: 'Persuasão', religion: 'Religião',
  sleight: 'Prestidigitação', stealth: 'Furtividade', survival: 'Sobrevivência',
};

export const ABILITY_LABEL: Record<keyof Abilities, string> = { str: 'FOR', dex: 'DES', con: 'CON', int: 'INT', wis: 'SAB', cha: 'CAR' };

// ---------------- construção ----------------

function rollHp(expr: string): number {
  // média arredondada para baixo, como no bestiário
  const m = expr.match(/(\d+)d(\d+)([+-]\d+)?/);
  if (!m) return 4;
  const n = +m[1], d = +m[2], k = m[3] ? +m[3] : 0;
  return Math.max(1, Math.floor(n * (d + 1) / 2) + k);
}

import { BAROVIA, type CharacterVisualId } from './visuals';

/**
 * O que cada figura de Baróvia leva no lugar das armas do modelo de regras. `hand`: o que vai na mão
 * (`null` = nada); `bag`: o que fica no inventário e aparece quando alguém equipa. As armas naturais
 * mantêm o dado de dano do modelo de regras.
 */
const GEAR: Partial<Record<CharacterVisualId, { hand?: string | null; bag?: string[] }>> = {
  'barovia-Armadura': { hand: null, bag: ['espada_sombria', 'escudo_sombrio'] },
  'barovia-Esqueleto': { hand: null, bag: ['espada_enferrujada', 'escudo_quebrado'] },
  'barovia-Milivoj': { hand: null, bag: ['pa_coveiro', 'spear', 'shield'] },
  'barovia-Henrik': { hand: null, bag: ['spear', 'shield'] },
  'barovia-Izek': { hand: 'golpe_natural', bag: ['spear', 'shield'] },
  'barovia-Strahd': { hand: 'garras_brutais', bag: ['ember_blade', 'steel_shield'] },
  'barovia-Bluto': { bag: ['remo', 'rede_pesca'] },
  'barovia-Druida': { hand: 'quarterstaff' },
  'barovia-Carnical': { hand: 'claws' },
  'barovia-Zumbi': { hand: 'claws' },
  'barovia-Espantalho': { hand: 'claws' },
  'barovia-Caveira-Flamejante': { hand: 'golpe_natural' },
  'barovia-Espectro': { hand: 'golpe_natural' },
  'barovia-Sombra': { hand: 'golpe_natural' },
  'barovia-Cria-de-Vampiro': { hand: 'garras_brutais' },
  'barovia-Gargula': { hand: 'garras_brutais' },
  'barovia-Lobisomem': { hand: 'garras_brutais' },
  'barovia-Praga-de-Gavinha': { hand: 'garras_brutais' },
};

export function creatureFromTemplate(tid: string, sceneId: string, x: number, y: number): Creature {
  if (tid === 'random') return randomNpc(sceneId, x, y);
  const figure = BAROVIA.find(entry => entry.id === tid);
  if (figure) {
    const npc = creatureFromTemplate(figure.base, sceneId, x, y);
    npc.look.model = figure.id;
    npc.look.scale = figure.scale;
    npc.name = figure.label;
    npc.templateId = tid;
    const gear = GEAR[figure.id];
    if (gear?.hand !== undefined) {
      delete npc.equipment.mainHand;
      delete npc.equipment.offHand;
      if (gear.hand) npc.equipment.mainHand = inst(gear.hand);
    }
    for (const id of gear?.bag ?? []) npc.inventory.push(inst(id));
    return npc;
  }
  const t = TEMPLATE_BY_ID[tid];
  if (!t) throw new Error('modelo desconhecido ' + tid);
  const equipment: Creature['equipment'] = {};
  for (const [slot, id] of Object.entries(t.equip)) if (id) equipment[slot as Slot] = inst(id);
  const inventory: ItemInstance[] = [];
  for (const [id, chance, qty] of t.pockets) if (rnd(100) <= chance) inventory.push(inst(id, qty));
  const hp = rollHp(t.hp);
  const name = t.names ? pick(t.names) : `${randomName()}`;
  return {
    id: newUid('c'),
    name: t.group === 'Pessoas' ? `${name}` : name,
    kind: 'npc',
    templateId: t.id,
    className: t.name,
    level: t.level,
    look: { ...t.look, ...(t.look.body === 'human' && t.group === 'Pessoas' ? { skin: pick(SKINS), hair: pick(HAIRS) } : {}) },
    abilities: { ...t.abilities },
    prof: t.prof,
    skills: [...t.skills],
    hp,
    maxHp: hp,
    naturalAc: t.naturalAc,
    speed: t.speed,
    equipment,
    inventory,
    gold: t.gold[0] + (t.gold[1] > t.gold[0] ? rnd(t.gold[1] - t.gold[0] + 1) - 1 : 0),
    sceneId, x, y,
    facing: Math.random() * Math.PI * 2,
    hostile: t.hostile,
    boss: t.boss,
    conditions: [],
  };
}

export function randomNpc(sceneId: string, x: number, y: number): Creature {
  const base = pick(['villager', 'merchant', 'guard', 'bandit']);
  const c = creatureFromTemplate(base, sceneId, x, y);
  const roll3 = () => { const r = [rnd(6), rnd(6), rnd(6), rnd(6)].sort((a, b) => b - a); return r[0] + r[1] + r[2]; };
  c.abilities = A(roll3(), roll3(), roll3(), roll3(), roll3(), roll3());
  c.look.body = pick(['human', 'human', 'elf', 'dwarf']);
  c.look.scale = c.look.body === 'dwarf' ? 0.8 : 0.95 + Math.random() * 0.12;
  c.className = 'Aleatório (' + TEMPLATE_BY_ID[base].name + ')';
  return c;
}

export function createPc(name: string, classId: string, ownerKey: string, sceneId: string, x: number, y: number): Creature {
  const cl = CLASS_BY_ID[classId] ?? CLASSES[0];
  const equipment: Creature['equipment'] = {};
  for (const [slot, id] of Object.entries(cl.equip)) if (id) equipment[slot as Slot] = inst(id);
  const hp = cl.hitDie + mod(cl.abilities.con) + (cl.hitDie / 2 + 1 + mod(cl.abilities.con)) * 2; // nível 3
  return {
    id: newUid('c'),
    name,
    kind: 'pc',
    ownerKey,
    className: cl.name,
    level: 3,
    look: { body: 'human', skin: pick(SKINS), hair: pick(HAIRS), scale: 1, ...cl.look },
    abilities: { ...cl.abilities },
    prof: 2,
    skills: [...cl.skills],
    hp, maxHp: hp,
    speed: 30,
    equipment,
    inventory: cl.pack.map(([id, q]) => inst(id, q)),
    gold: 10 + rnd(20),
    sceneId, x, y,
    facing: 0,
    hostile: false,
    conditions: [],
  };
}

export function armorClass(c: Creature): number {
  // itens mágicos (anel e capa de proteção) somam também na CA fixa do bestiário
  const worn = activeWorn(c);
  const magicAc = worn.reduce((n, d) => n + (d.acBonus ?? 0), 0);
  if (c.fixedAc) return c.fixedAc + magicAc;
  const dex = mod(abilityScore(c, 'dex'));
  const chest = c.equipment.chest;
  const off = c.equipment.offHand;
  let ac = 10 + dex;
  const a = chest ? ITEMS_ARMOR(chest.itemId) : undefined;
  if (a && a.kind !== 'shield') ac = a.base + (a.dexMax === null ? dex : Math.min(dex, a.dexMax + +(a.kind === 'medium' && !!c.feats?.includes('medium_armor_master')))) + (magicActive(c, chest) ? ITEMS[chest!.itemId]?.bonus ?? 0 : 0);
  else if (lv(c, 'sorcerer', 'draconic')) ac = Math.max(13 + dex, c.unarmored ? 10 + dex + mod(abilityScore(c, c.unarmored)) : 0);
  else if (c.unarmored) ac = 10 + dex + mod(abilityScore(c, c.unarmored));
  else if (c.className === 'Bárbaro') ac = 10 + dex + mod(abilityScore(c, 'con'));
  if (c.naturalAc && (!a || c.naturalAc > ac)) ac = c.naturalAc;
  const s = off ? ITEMS_ARMOR(off.itemId) : undefined;
  if (s && s.kind === 'shield') ac += s.base + (magicActive(c, off) ? ITEMS[off!.itemId]?.bonus ?? 0 : 0);
  // Estilo de Luta Defesa: +1 vestindo armadura; magias como Escudo da Fé
  if (a && a.kind !== 'shield' && c.styles?.includes('Defesa')) ac += 1;
  // talento Ambidestro: +1 com uma arma corpo a corpo em cada mão
  const melee = (id?: string) => { const d = id ? ITEMS[id] : undefined; return d?.type === 'weapon' && !d.props?.includes('ranged'); };
  if (c.feats?.includes('dual_wielder') && melee(c.equipment.mainHand?.itemId) && melee(off?.itemId)) ac += 1;
  for (const e of c.effects ?? []) ac += e.ac ?? 0;
  return ac + magicAc;
}

import { ITEMS } from './items';
import { abilityScore, activeWorn, magicActive } from './sintonia';
const ITEMS_ARMOR = (id: string) => ITEMS[id]?.armor;

export function skillBonus(c: Creature, s: Skill): number {
  const p = c.expertise?.includes(s) ? c.prof * 2 : c.skills.includes(s) ? c.prof : 0;
  const ab = SKILL_ABILITY[s], half = lv(c, 'fighter', 'champion') >= 7 && ['str', 'dex', 'con'].includes(ab) ? 2 : lv(c, 'bard') >= 2 ? 1 : 0;
  return mod(abilityScore(c, ab)) + p + skillExtra(p > 0, c.prof, half, s === 'stealth' && !!effect(c, 'pass_without_trace'));
}

export function saveBonus(c: Creature, a: keyof Abilities): number {
  return mod(abilityScore(c, a)) + (c.saves?.includes(a) ? c.prof : 0) + activeWorn(c).reduce((n, d) => n + (d.saveBonus ?? 0), 0)
    // shortcut: a tendência não vai para a mesa; o mestre tira a estatueta de quem não for bom
    + +c.inventory.some((i) => i.itemId === 'saint_statuette');
}

export function passivePerception(c: Creature): number {
  return 10 + skillBonus(c, 'perception') + (c.feats?.includes('observant') ? 5 : 0);
}
