import type { ItemDef } from '../types';

// Itens mágicos do SRD (CC-BY-4.0) com textos resumidos. Quem exige sintonização só liga os poderes
// depois do descanso curto de sintonização (ver `sintonia.ts`). Valores em po pela raridade.

export const ITEMS_MAGIC: ItemDef[] = [
  // ---------- anéis (dois espaços) ----------
  { id: 'ring_protection', name: 'Anel de Proteção', type: 'ring', slot: 'ring1', icon: '=', weight: 0, value: 3500, rarity: 'rara', attune: true,
    acBonus: 1, saveBonus: 1, desc: 'Um aro de prata fosca que esquenta na pele. Desvia golpes e protege contra magias.' },
  { id: 'ring_fire_res', name: 'Anel de Resistência ao Fogo', type: 'ring', slot: 'ring1', icon: '=', weight: 0, value: 3000, rarity: 'rara', attune: true,
    resist: ['fogo'], desc: 'Uma granada lapidada presa num aro de cobre. Brasa e chama mal chamuscam quem o usa.' },
  { id: 'ring_cold_res', name: 'Anel de Resistência ao Frio', type: 'ring', slot: 'ring1', icon: '=', weight: 0, value: 3000, rarity: 'rara', attune: true,
    resist: ['frio'], desc: 'Uma pérola leitosa num aro gelado ao toque. Protege do frio cortante e do gelo mágico.' },
  { id: 'ring_necro_res', name: 'Anel de Resistência Necrótica', type: 'ring', slot: 'ring1', icon: '=', weight: 0, value: 3000, rarity: 'rara', attune: true,
    resist: ['necrótico'], desc: 'Um aro de azeviche com um olho gravado. A energia da morte escorre sem prender.' },
  { id: 'ring_feather_fall', name: 'Anel de Queda Suave', type: 'ring', slot: 'ring1', icon: '=', weight: 0, value: 2000, rarity: 'rara', attune: true,
    power: 'Ao cair, desce devagar (18 m por rodada) e não sofre dano da queda.', desc: 'Um aro fino com uma pena gravada.' },

  // ---------- capas ----------
  { id: 'cloak_protection', name: 'Capa de Proteção', type: 'cloak', slot: 'cloak', icon: '(', weight: 1, value: 500, rarity: 'incomum', attune: true,
    acBonus: 1, saveBonus: 1, desc: 'Capa de lã escura com bordas de fio de prata. Os golpes parecem resvalar.' },
  { id: 'cloak_elvenkind', name: 'Capa Élfica', type: 'cloak', slot: 'cloak', icon: '(', weight: 1, value: 500, rarity: 'incomum', attune: true,
    power: 'Com o capuz levantado: vantagem em Furtividade, e quem tenta enxergá-lo pela visão tem desvantagem em Percepção (o mestre aplica).',
    desc: 'O tecido muda de cor com a sombra ao redor.' },

  // ---------- cintos ----------
  { id: 'belt_hill_giant', name: 'Cinto de Força do Gigante da Colina', type: 'belt', slot: 'belt', icon: '~', weight: 1, value: 5000, rarity: 'rara', attune: true,
    setScore: { str: 21 }, desc: 'Couro grosso com fivela de pedra. A Força de quem o usa vira 21 (se já for maior, não muda).' },
  { id: 'belt_dwarvenkind', name: 'Cinto Anão', type: 'belt', slot: 'belt', icon: '~', weight: 1, value: 5000, rarity: 'rara', attune: true,
    setScore: { con: 15 }, resist: ['veneno'], senses: { darkvision: 60 },
    power: 'Fala anão, enxerga no escuro a 18 m e tem vantagem contra veneno.', desc: 'Cinto de malha fina com runas anãs. Constituição no mínimo 15.' },

  // ---------- pescoço, cabeça, mãos e pés ----------
  { id: 'amulet_health', name: 'Amuleto da Saúde', type: 'amulet', slot: 'neck', icon: '"', weight: 0, value: 5000, rarity: 'rara', attune: true,
    setScore: { con: 19 }, desc: 'Um rubi pulsando como um coração. A Constituição de quem o usa vira 19 (se já for maior, não muda).',
    look: { material: 'gold', color: '#c0303a' } },
  { id: 'periapt_wisdom', name: 'Pingente da Sabedoria', type: 'amulet', slot: 'neck', icon: '"', weight: 0, value: 500, rarity: 'incomum', attune: true,
    setScore: { wis: 19 }, desc: 'Uma safira opaca num cordão de couro. Sabedoria 19 (se já for maior, não muda).',
    look: { material: 'gold', color: '#3a5ac0' } },
  { id: 'headband_intellect', name: 'Tiara do Intelecto', type: 'helm', slot: 'head', icon: '^', weight: 0, value: 500, rarity: 'incomum', attune: true,
    setScore: { int: 19 }, desc: 'Um aro de ouro com uma gema na testa. Inteligência 19 (se já for maior, não muda).',
    look: { material: 'gold', color: '#d8b45a', shape: 'halo' } },
  { id: 'gauntlets_ogre', name: 'Manoplas de Poder do Ogro', type: 'gloves', slot: 'hands', icon: '%', weight: 2, value: 500, rarity: 'incomum', attune: true,
    setScore: { str: 19 }, desc: 'Manoplas pesadas de couro e ferro. Força 19 (se já for maior, não muda).',
    look: { material: 'leather', color: '#4a3a2a' } },
  { id: 'boots_elvenkind', name: 'Botas Élficas', type: 'boots', slot: 'feet', icon: '%', weight: 1, value: 500, rarity: 'incomum',
    power: 'Passos sem som: vantagem em Furtividade para se mover em silêncio.', desc: 'Botas de couro macio, sem costura aparente.',
    look: { material: 'leather', color: '#3a4a32' } },

  // ---------- armas e escudos ----------
  { id: 'longsword_plus1', name: 'Espada Longa +1', type: 'weapon', slot: 'mainHand', icon: '/', weight: 3, value: 1000, rarity: 'incomum', bonus: 1,
    damage: '1d8', damageType: 'cortante', props: ['versatile'], desc: 'Lâmina com runas finas que brilham quando ela corta.',
    look: { material: 'steel', color: '#c8d2dc', shape: 'longsword' } },
  { id: 'dagger_plus1', name: 'Adaga +1', type: 'weapon', slot: 'mainHand', icon: '-', weight: 1, value: 1000, rarity: 'incomum', bonus: 1,
    damage: '1d4', damageType: 'perfurante', props: ['finesse', 'light', 'thrown'], range: 4, desc: 'Leve demais para ser só aço.',
    look: { material: 'steel', color: '#c8d2dc', shape: 'dagger' } },
  { id: 'flame_tongue', name: 'Língua Flamejante', type: 'weapon', slot: 'mainHand', icon: '/', weight: 3, value: 5000, rarity: 'rara', attune: true,
    damage: '1d8', damageType: 'cortante', props: ['versatile'], extraDamage: { dice: '2d6', type: 'fogo' }, glow: { bright: 40, dim: 40 },
    desc: 'Com uma palavra de comando a lâmina pega fogo e ilumina 12 m. Acesa, cada acerto queima 2d6 de fogo a mais.',
    look: { material: 'fire', color: '#ff8a3a', shape: 'longsword' } },
  { id: 'shield_plus1', name: 'Escudo +1', type: 'shield', slot: 'offHand', icon: ']', weight: 6, value: 1000, rarity: 'incomum', bonus: 1,
    armor: { base: 2, dexMax: null, kind: 'shield' }, desc: 'Escudo com um brasão que reluz. +3 na CA no total.',
    look: { material: 'steel', color: '#b8c0c9' } },
];
