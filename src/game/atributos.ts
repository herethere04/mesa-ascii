import type { Abilities, Skill } from './types';

// Contas básicas de atributo, usadas pela peça na mesa, pela ficha e pelo bestiário.

/** Modificador de atributo. */
export const mod = (score: number) => Math.floor((score - 10) / 2);

export const SKILL_ABILITY: Record<Skill, keyof Abilities> = {
  acrobatics: 'dex', animal: 'wis', arcana: 'int', athletics: 'str', deception: 'cha', history: 'int',
  insight: 'wis', intimidation: 'cha', investigation: 'int', medicine: 'wis', nature: 'int', perception: 'wis',
  performance: 'cha', persuasion: 'cha', religion: 'int', sleight: 'dex', stealth: 'dex', survival: 'wis',
};
