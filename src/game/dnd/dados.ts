import type { ItemDef } from '../types';
import type { BackgroundDef, ClassDefFull, FeatDef, RaceDef, SpellDef } from './tipos';
import { CLASSES_A } from './classes1';
import { CLASSES_B } from './classes2';
import { SPELLS_LOW } from './magias_baixas';
import { SPELLS_HIGH } from './magias_altas';
import { RACES as RACE_LIST } from './racas';
import { BACKGROUNDS as BG_LIST } from './antecedentes';
import { FEATS as FEAT_LIST } from './talentos';
import { ITEMS_PHB } from './itens';
import { LINEAGES, RAVENLOFT_BACKGROUNDS } from './ravenloft';

// Índice de todos os dados de regras (Livro do Jogador 2014).

const ORDER = ['fighter', 'barbarian', 'paladin', 'ranger', 'rogue', 'monk', 'bard', 'cleric', 'druid', 'sorcerer', 'warlock', 'wizard'];

export const DND_CLASSES: ClassDefFull[] = [...CLASSES_A, ...CLASSES_B].sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
export const DND_CLASS: Record<string, ClassDefFull> = Object.fromEntries(DND_CLASSES.map((c) => [c.id, c]));

export const RACES: RaceDef[] = [...RACE_LIST, ...LINEAGES];
export const RACE: Record<string, RaceDef> = Object.fromEntries(RACES.map((r) => [r.id, r]));

export const BACKGROUNDS: BackgroundDef[] = [...BG_LIST, ...RAVENLOFT_BACKGROUNDS];
export const BACKGROUND: Record<string, BackgroundDef> = Object.fromEntries(BACKGROUNDS.map((b) => [b.id, b]));

export const FEATS: FeatDef[] = FEAT_LIST;
export const FEAT: Record<string, FeatDef> = Object.fromEntries(FEATS.map((f) => [f.id, f]));

export const SPELLS: SpellDef[] = [...SPELLS_LOW, ...SPELLS_HIGH].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'pt-BR'));
export const SPELL: Record<string, SpellDef> = Object.fromEntries(SPELLS.map((s) => [s.id, s]));

export const PHB_ITEMS: ItemDef[] = ITEMS_PHB;

export const SCHOOL_LABEL: Record<string, string> = {
  abjuração: 'Abjuração', adivinhação: 'Adivinhação', conjuração: 'Conjuração', encantamento: 'Encantamento',
  evocação: 'Evocação', ilusão: 'Ilusão', necromancia: 'Necromancia', transmutação: 'Transmutação',
};

export const ABILITY_NAME: Record<string, string> = {
  str: 'Força', dex: 'Destreza', con: 'Constituição', int: 'Inteligência', wis: 'Sabedoria', cha: 'Carisma',
};

export const ALIGNMENTS = [
  'Leal e Bom', 'Neutro e Bom', 'Caótico e Bom',
  'Leal e Neutro', 'Neutro', 'Caótico e Neutro',
  'Leal e Mau', 'Neutro e Mau', 'Caótico e Mau',
];

export const LANGUAGES = [
  'Comum', 'Anão', 'Élfico', 'Gigante', 'Gnômico', 'Goblin', 'Halfling', 'Orc',
  'Abissal', 'Celestial', 'Dracônico', 'Dialeto Subterrâneo', 'Infernal', 'Primordial', 'Silvestre', 'Subcomum',
];
