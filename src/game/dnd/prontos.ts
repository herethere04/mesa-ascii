import { syncSheet, XP_TABLE, type CharacterSheet } from './ficha';
import { CHARACTER_VISUALS, type CharacterVisualId } from '../visuals';

const LEVEL = 4;

type Premade = Omit<CharacterSheet,
  'version' | 'id' | 'name' | 'level' | 'xp' | 'classes' | 'method' |
  'asiPicks' | 'expertise' | 'choices' | 'cantrips' | 'spells' | 'arcanum' | 'wildcards' | 'createdAt'
> & Partial<Pick<CharacterSheet,
  'asiPicks' | 'expertise' | 'choices' | 'cantrips' | 'spells' | 'wildcards'
>> & { subclass: string; look: CharacterSheet['look'] & { model: CharacterVisualId } };

function readySheet({ subclass, ...s }: Premade): CharacterSheet {
  const { model } = s.look;
  return syncSheet({
    version: 2,
    id: `pronto-${model}`,
    name: CHARACTER_VISUALS.find((visual) => visual.id === model)!.label,
    classes: [{ classId: s.classId, level: LEVEL, subclass }],
    level: LEVEL,
    xp: XP_TABLE[LEVEL - 1],
    method: 'standard',
    asiPicks: [],
    expertise: [],
    choices: {},
    cantrips: {},
    spells: {},
    arcanum: [],
    wildcards: {},
    createdAt: 0,
    ...s,
  });
}

/** Grupo de teste: fichas completas de 4º nível e miniaturas selecionadas. */
export const PREMADE_SHEETS: CharacterSheet[] = [
  readySheet({
    race: 'elf',
    subrace: 'wood',
    classId: 'rogue',
    subclass: 'thief',
    background: 'criminal',
    alignment: 'Neutro',
    base: { str: 8, dex: 15, con: 14, int: 13, wis: 12, cha: 10 },
    asis: { 'rogue:4': { plus: ['dex', 'int'] } },
    skills: ['acrobatics', 'sleight', 'investigation', 'insight'],
    expertise: ['stealth', 'perception'],
    equipPicks: [1, 0, 0],
    languages: ['Comum', 'Élfico'],
    look: { skin: '#d4ae91', hair: '#927c65', model: '01-elfo-encapuzado' },
  }),
  readySheet({
    race: 'half_elf',
    classId: 'bard',
    subclass: 'valor',
    background: 'entertainer',
    alignment: 'Caótico e Bom',
    base: { str: 8, dex: 14, con: 13, int: 10, wis: 12, cha: 15 },
    asiPicks: ['dex', 'con'],
    asis: { 'bard:4': { plus: ['dex', 'cha'] } },
    skills: ['persuasion', 'deception', 'insight', 'perception', 'history'],
    expertise: ['performance', 'persuasion'],
    cantrips: { bard: ['vicious_mockery', 'minor_illusion', 'mage_hand'] },
    spells: { bard: ['dissonant_whispers', 'healing_word', 'faerie_fire', 'heroism', 'shatter', 'enhance_ability', 'invisibility'] },
    equipPicks: [0, 1, 0],
    languages: ['Comum', 'Élfico', 'Celestial'],
    look: { skin: '#cf9e82', hair: '#382521', model: '02-bardo-solar' },
  }),
  readySheet({
    race: 'elf',
    subrace: 'high',
    classId: 'cleric',
    subclass: 'light',
    background: 'acolyte',
    alignment: 'Leal e Bom',
    base: { str: 12, dex: 13, con: 14, int: 8, wis: 15, cha: 10 },
    asis: { 'cleric:4': { plus: ['wis', 'wis'] } },
    skills: ['medicine', 'persuasion'],
    cantrips: { cleric: ['sacred_flame', 'guidance', 'light', 'spare_the_dying'] },
    spells: { cleric: ['bless', 'healing_word', 'cure_wounds', 'guiding_bolt', 'aid', 'lesser_restoration', 'spiritual_weapon'] },
    raceCantrip: 'mage_hand',
    equipPicks: [0, 0, 1, 0],
    wildcards: { '2:1:0': 'quarterstaff' },
    languages: ['Comum', 'Élfico', 'Celestial', 'Anão', 'Silvestre'],
    look: { skin: '#e9c6b3', hair: '#ddc4a9', model: '03-elfa-solar' },
  }),
  readySheet({
    race: 'reborn',
    subrace: 'medio',
    classId: 'fighter',
    subclass: 'champion',
    background: 'soldier',
    alignment: 'Neutro',
    base: { str: 15, dex: 12, con: 14, int: 8, wis: 13, cha: 10 },
    asiPicks: ['str', 'str', 'con'],
    asis: { 'fighter:4': { plus: ['str', 'con'] } },
    skills: ['perception', 'survival', 'medicine', 'insight'],
    choices: { 'fighter:Estilo de Luta': ['Combate com Armas Grandes'] },
    equipPicks: [0, 0, 1, 1],
    wildcards: { '1:0:0': 'greatsword' },
    languages: ['Comum', 'Anão'],
    look: { skin: '#ad9891', hair: '#37322d', model: '04-guerreiro-costurado' },
  }),
  readySheet({
    race: 'human',
    subrace: 'padrao',
    classId: 'fighter',
    subclass: 'champion',
    background: 'outlander',
    alignment: 'Caótico e Neutro',
    base: { str: 12, dex: 15, con: 14, int: 8, wis: 13, cha: 10 },
    asis: { 'fighter:4': { plus: ['dex', 'dex'] } },
    skills: ['perception', 'intimidation'],
    choices: { 'fighter:Estilo de Luta': ['Arquearia'] },
    equipPicks: [0, 1, 0, 1],
    wildcards: { '1:1:0': 'shortsword' },
    languages: ['Comum', 'Anão', 'Orc'],
    look: { skin: '#b77f61', hair: '#392822', model: '05-pistoleiro' },
  }),
];
