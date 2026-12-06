import type { MonsterDef } from './monstros';
import { MONSTERS_A } from './bestiario_humanoides';
import { MONSTERS_B } from './bestiario_monstros';
import { MONSTERS_GOTHIC_A } from './bestiario_gotico_a';
import { MONSTERS_GOTHIC_B } from './bestiario_gotico_b';

// Índice do bestiário embutido: criaturas do SRD 5.1 (licença aberta CC-BY-4.0, só os números),
// criaturas de horror gótico do Manual dos Monstros (só os números;
// os textos são resumos próprios) e algumas criadas para este jogo.

/** Criaturas originais da mesa (as da campanha de demonstração). */
const MONSTERS_MESA: MonsterDef[] = [
  {
    id: 'merchant', name: 'Mercador', source: 'mesa', size: 'medium', type: 'Humanoide (qualquer raça)', alignment: 'qualquer tendência',
    ac: 11, acNote: 'armadura acolchoada', hp: '2d8', speed: { walk: 30 },
    abilities: { str: 9, dex: 10, con: 10, int: 12, wis: 13, cha: 14 },
    skills: ['insight', 'persuasion', 'perception'], languages: 'Comum e mais um idioma', cr: 0,
    desc: 'Vendedor ambulante que conhece as estradas, os preços e os boatos de cada vila.',
    attacks: [{ name: 'Adaga', kind: 'melee', toHit: 2, reach: 5, damage: '1d4', damageType: 'perfurante' }],
    look: { body: 'human', skin: '#d9b38c', hair: '#5a4632', scale: 1 },
    equip: { chest: 'padded', head: 'hood', legs: 'trousers', feet: 'boots', neck: 'amulet', mainHand: 'dagger' },
    loot: [['coin_purse', 90, 1], ['silver_ring', 40, 1], ['letter', 30, 1], ['cheese', 50, 1]], gold: [10, 40],
    names: ['Otto Mão-Leve', 'Iolanda da Ponte', 'Tadeu Corvo', 'Mirela do Vale'], hostile: false,
  },
  {
    id: 'boss_widow', name: 'A Tecelã do Crepúsculo', source: 'mesa', size: 'huge', type: 'Monstruosidade', alignment: 'neutro e mau',
    ac: 16, acNote: 'armadura natural', hp: '12d12+36', speed: { walk: 40, climb: 40 },
    abilities: { str: 18, dex: 16, con: 16, int: 6, wis: 14, cha: 8 },
    saves: ['dex', 'con'], skills: ['perception'], expertise: ['stealth'], senses: 'percepção às cegas 9 m, visão no escuro 36 m',
    languages: 'entende Comum, mas não fala', cr: 6, boss: true,
    desc: 'Aranha antiga que tece no alto dos ciprestes; os viajantes somem e só os casulos ficam.',
    traits: [
      { name: 'Escalada Aracnídea', desc: 'Anda por paredes e tetos sem teste.' },
      { name: 'Sentir pela Teia', desc: 'Sabe a posição de qualquer criatura que toque a teia dela.' },
    ],
    multiattack: 'Faz dois ataques de mordida.',
    attacks: [{ name: 'Mordida', kind: 'melee', toHit: 7, reach: 10, damage: '2d10+4', damageType: 'perfurante', extra: '+3d8 de veneno (CD 14 Con, metade)' }],
    actions: [{ name: 'Rede de Teia (Recarga 5–6)', desc: 'Lança teia num alvo a até 9 m: CD 14 Des ou fica impedido até se soltar (CD 14 For).' }],
    look: { body: 'spider', skin: '#3a2c24', hair: '#1c1410', scale: 2.6 },
    equip: { mainHand: 'bite' }, loot: [['spider_silk', 100, 5], ['gold_idol', 100, 1], ['ruby', 70, 2]], gold: [50, 120],
  },
  {
    id: 'boss_knight', name: 'Cavaleiro da Falsa Aurora', source: 'mesa', size: 'medium', type: 'Humanoide (humano)', alignment: 'leal e mau',
    ac: 20, acNote: 'armadura de placas, escudo', hp: '14d10+56', speed: { walk: 30 },
    abilities: { str: 20, dex: 11, con: 18, int: 11, wis: 14, cha: 16 },
    saves: ['str', 'con', 'wis'], skills: ['athletics', 'intimidation', 'perception'], senses: 'visão no escuro 18 m',
    languages: 'Comum, Infernal', cr: 8, boss: true,
    desc: 'Paladino caído que jurou trazer um amanhecer de cinzas; a lâmina dele nunca esfria.',
    traits: [
      { name: 'Aura de Brasas', desc: 'Criaturas hostis que terminam o turno a até 3 m dele sofrem 1d6 de fogo.' },
      { name: 'Resistência Lendária (1/dia)', desc: 'Se falhar num teste de resistência, pode escolher passar.' },
    ],
    multiattack: 'Faz três ataques com a Lâmina de Brasas.',
    attacks: [{ name: 'Lâmina de Brasas', kind: 'melee', toHit: 8, reach: 5, damage: '2d6+5', damageType: 'cortante', extra: '+1d6 de fogo' }],
    actions: [{ name: 'Clamor da Falsa Aurora (Recarga 5–6)', desc: 'Inimigos a até 9 m: CD 15 Sab ou ficam amedrontados por 1 minuto.' }],
    reactions: [{ name: 'Aparar', desc: '+3 na CA contra um ataque corpo a corpo que veja.' }],
    look: { body: 'human', skin: '#8a7a70', hair: '#000000', scale: 1.35 },
    equip: { chest: 'dark_plate', head: 'crown_embers', mainHand: 'ember_blade', offHand: 'steel_shield', hands: 'gauntlets', legs: 'greaves', feet: 'boots' },
    loot: [['potion_greater', 100, 1], ['gold_idol', 60, 1]], gold: [80, 200],
  },
];

export const BUILTIN_MONSTERS: MonsterDef[] = [...MONSTERS_A, ...MONSTERS_B, ...MONSTERS_GOTHIC_A, ...MONSTERS_GOTHIC_B, ...MONSTERS_MESA];
export const BUILTIN_MONSTER: Record<string, MonsterDef> = Object.fromEntries(BUILTIN_MONSTERS.map((m) => [m.id, m]));
