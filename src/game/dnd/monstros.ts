import type { Abilities, Ability, Creature, ItemInstance, Look, Skill, Slot } from '../types';
import { inst, ITEMS, newUid } from '../items';
import { rnd } from '../dice';
import { statCasting } from './bloco';

// Bestiário: formato do bloco de estatísticas de uma criatura, tabelas do Guia do Mestre
// (Nível de Desafio → proficiência, XP e estatísticas sugeridas) e a conversão em peça na mesa.

export type Size = 'tiny' | 'small' | 'medium' | 'large' | 'huge' | 'gargantuan';
export const SIZE_LABEL: Record<Size, string> = {
  tiny: 'Miúdo', small: 'Pequeno', medium: 'Médio', large: 'Grande', huge: 'Enorme', gargantuan: 'Imenso',
};
/** Escala do modelo 3D sugerida para cada tamanho (Médio = 1). */
export const SIZE_SCALE: Record<Size, number> = { tiny: 0.45, small: 0.75, medium: 1, large: 1.55, huge: 2.3, gargantuan: 3.2 };

export const DAMAGE_TYPES = ['ácido', 'contundente', 'cortante', 'elétrico', 'energia', 'fogo', 'frio', 'necrótico', 'perfurante', 'psíquico', 'radiante', 'trovejante', 'veneno'];
export const CONDITIONS = ['agarrado', 'amedrontado', 'atordoado', 'caído', 'cego', 'enfeitiçado', 'envenenado', 'exaustão', 'impedido', 'incapacitado', 'inconsciente', 'invisível', 'paralisado', 'petrificado', 'surdo'];
export const MONSTER_TYPES = ['Aberração', 'Besta', 'Celestial', 'Constructo', 'Corruptor', 'Dragão', 'Elemental', 'Fada', 'Gigante', 'Humanoide', 'Gosma', 'Monstruosidade', 'Morto-vivo', 'Planta'];

/** Ataque com arma ou natural, usado pelo motor do jogo. */
export interface MonsterAttack {
  name: string;
  kind: 'melee' | 'ranged';
  /** Bônus total de ataque, como aparece no bloco. */
  toHit: number;
  /** Em pés: alcance corpo a corpo (5, 10, 15) ou alcance normal à distância. */
  reach: number;
  /** Em pés: alcance longo do livro, só referência (o combate usa apenas `reach`). */
  longRange?: number;
  /** Dano com o modificador já incluso: '1d6+2', '2d8+4', '1'. */
  damage: string;
  damageType: string;
  /** Efeito extra em texto curto, mostrado no registro ao acertar: '+2d6 de fogo', 'CD 11 Con ou envenenado'. */
  extra?: string;
}

export interface Feature {
  name: string;
  desc: string;
}

export interface MonsterDef {
  id: string;
  name: string;
  /** srd = SRD 5.1 (licença aberta), mm = Manual dos Monstros (só os números), ldj = apêndice do Livro do Jogador,
   *  mesa = criados para este jogo, custom = do mestre. */
  source: 'srd' | 'mm' | 'ldj' | 'mesa' | 'custom';
  /** Etiquetas livres para filtrar no bestiário: 'gótico'. */
  tags?: string[];
  size: Size;
  /** Tipo, com etiqueta opcional: 'Humanoide (goblinoide)'. */
  type: string;
  alignment: string;
  ac: number;
  acNote?: string;
  /** Dados de vida: '2d6', '10d8+20'. Os PV são a média. */
  hp: string;
  /** Deslocamentos em pés. */
  speed: { walk: number; fly?: number; swim?: number; climb?: number; burrow?: number; hover?: boolean };
  abilities: Abilities;
  /** Testes de resistência com proficiência. */
  saves?: Ability[];
  skills?: Skill[];
  /** Perícias com proficiência dobrada. */
  expertise?: Skill[];
  vulnerable?: string[];
  resist?: string[];
  immune?: string[];
  condImmune?: string[];
  /** Sentidos além da Percepção passiva: 'visão no escuro 18 m'. */
  senses?: string;
  languages?: string;
  /** Nível de Desafio: 0, 0.125, 0.25, 0.5, 1, 2... 30. */
  cr: number;
  desc?: string;
  traits?: Feature[];
  /** Texto do Ataque Múltiplo, se houver. */
  multiattack?: string;
  attacks: MonsterAttack[];
  /** Outras ações (sopro, magias, olhar...). */
  actions?: Feature[];
  reactions?: Feature[];
  legendary?: Feature[];
  look: Look;
  /** Itens vestidos (visual e saque): ids de ITEMS. */
  equip?: Partial<Record<Slot, string>>;
  /** Saque: [itemId, chance %, quantidade]. */
  loot?: [string, number, number][];
  gold?: [number, number];
  /** Nomes sorteados ao colocar na mesa (senão usa o nome da criatura). */
  names?: string[];
  /** Começa hostil (padrão: sim). */
  hostile?: boolean;
  boss?: boolean;
  updatedAt?: number;
}

// ------------------------------------------------------------------ tabelas do Guia do Mestre

export interface CrRow {
  cr: number;
  label: string;
  xp: number;
  prof: number;
  ac: number;
  hp: [number, number];
  attack: number;
  dmg: [number, number];
  dc: number;
}

const R = (cr: number, label: string, xp: number, prof: number, ac: number, hp: [number, number], attack: number, dmg: [number, number], dc: number): CrRow =>
  ({ cr, label, xp, prof, ac, hp, attack, dmg, dc });

/** Estatísticas de monstro por Nível de Desafio (Guia do Mestre, cap. 9) e XP por ND. */
export const CR_TABLE: CrRow[] = [
  R(0, '0', 10, 2, 13, [1, 6], 3, [0, 1], 13),
  R(0.125, '1/8', 25, 2, 13, [7, 35], 3, [2, 3], 13),
  R(0.25, '1/4', 50, 2, 13, [36, 49], 3, [4, 5], 13),
  R(0.5, '1/2', 100, 2, 13, [50, 70], 3, [6, 8], 13),
  R(1, '1', 200, 2, 13, [71, 85], 3, [9, 14], 13),
  R(2, '2', 450, 2, 13, [86, 100], 3, [15, 20], 13),
  R(3, '3', 700, 2, 13, [101, 115], 4, [21, 26], 13),
  R(4, '4', 1100, 2, 14, [116, 130], 5, [27, 32], 14),
  R(5, '5', 1800, 3, 15, [131, 145], 6, [33, 38], 15),
  R(6, '6', 2300, 3, 15, [146, 160], 6, [39, 44], 15),
  R(7, '7', 2900, 3, 15, [161, 175], 6, [45, 50], 15),
  R(8, '8', 3900, 3, 16, [176, 190], 7, [51, 56], 16),
  R(9, '9', 5000, 4, 16, [191, 205], 7, [57, 62], 16),
  R(10, '10', 5900, 4, 17, [206, 220], 7, [63, 68], 16),
  R(11, '11', 7200, 4, 17, [221, 235], 8, [69, 74], 17),
  R(12, '12', 8400, 4, 17, [236, 250], 8, [75, 80], 17),
  R(13, '13', 10000, 5, 18, [251, 265], 8, [81, 86], 18),
  R(14, '14', 11500, 5, 18, [266, 280], 8, [87, 92], 18),
  R(15, '15', 13000, 5, 18, [281, 295], 8, [93, 98], 18),
  R(16, '16', 15000, 5, 18, [296, 310], 9, [99, 104], 18),
  R(17, '17', 18000, 6, 19, [311, 325], 10, [105, 110], 19),
  R(18, '18', 20000, 6, 19, [326, 340], 10, [111, 116], 19),
  R(19, '19', 22000, 6, 19, [341, 355], 10, [117, 122], 19),
  R(20, '20', 25000, 6, 19, [356, 400], 10, [123, 140], 19),
  R(21, '21', 33000, 7, 19, [401, 445], 11, [141, 158], 20),
  R(22, '22', 41000, 7, 19, [446, 490], 11, [159, 176], 20),
  R(23, '23', 50000, 7, 19, [491, 535], 11, [177, 194], 20),
  R(24, '24', 62000, 7, 19, [536, 580], 12, [195, 212], 21),
  R(25, '25', 75000, 8, 19, [581, 625], 12, [213, 230], 21),
  R(26, '26', 90000, 8, 19, [626, 670], 12, [231, 248], 21),
  R(27, '27', 105000, 8, 19, [671, 715], 13, [249, 266], 22),
  R(28, '28', 120000, 8, 19, [716, 760], 13, [267, 284], 22),
  R(29, '29', 135000, 9, 19, [761, 805], 13, [285, 302], 22),
  R(30, '30', 155000, 9, 19, [806, 850], 14, [303, 320], 23),
];

export const crRow = (cr: number) => CR_TABLE.find((r) => r.cr === cr) ?? CR_TABLE.reduce((a, b) => (Math.abs(b.cr - cr) < Math.abs(a.cr - cr) ? b : a));
export const crLabel = (cr: number) => crRow(cr).label;
export const crProf = (cr: number) => crRow(cr).prof;
export const crXp = (cr: number) => crRow(cr).xp;

export const mod = (v: number) => Math.floor((v - 10) / 2);
export const fmt = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
export const feetToM = (ft: number) => `${(ft * 0.3).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m`;

/** Média dos dados de vida ('10d8+20' → 65), como no bestiário. */
export function avgHp(expr: string): number {
  const m = expr.replace(/\s+/g, '').match(/^(\d+)d(\d+)([+-]\d+)?$/);
  if (!m) return Math.max(1, parseInt(expr, 10) || 1);
  return Math.max(1, Math.floor((+m[1] * (+m[2] + 1)) / 2) + (m[3] ? +m[3] : 0));
}

/** Dado de vida de cada tamanho (Guia do Mestre). */
export const SIZE_DIE: Record<Size, number> = { tiny: 4, small: 6, medium: 8, large: 10, huge: 12, gargantuan: 20 };

/** Separa '2d6+4' em dados e modificador fixo. */
export function splitDamage(expr: string): { dice: string; bonus: number } {
  const clean = expr.replace(/\s+/g, '');
  const m = clean.match(/^(.*?)([+-]\d+)$/);
  if (m && /d/.test(m[1])) return { dice: m[1], bonus: +m[2] };
  if (/d/.test(clean)) return { dice: clean, bonus: 0 };
  return { dice: '0', bonus: parseInt(clean, 10) || 0 };
}

/** Dano médio de um ataque ('2d6+4' → 11). */
export function avgDamage(expr: string): number {
  let t = 0;
  for (const part of expr.replace(/\s+/g, '').match(/[+-]?[^+-]+/g) ?? []) {
    const sign = part.startsWith('-') ? -1 : 1;
    const body = part.replace(/^[+-]/, '');
    const m = body.match(/^(\d*)d(\d+)$/);
    t += sign * (m ? (+(m[1] || 1) * (+m[2] + 1)) / 2 : parseInt(body, 10) || 0);
  }
  return Math.floor(t);
}

/**
 * Estimativa do Nível de Desafio pelo método do Guia do Mestre: ND defensivo (PV, ajustado pela CA)
 * e ofensivo (dano por rodada, ajustado pelo bônus de ataque), e a média dos dois.
 */
const COUNT: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, 'três': 3, tres: 3, quatro: 4, cinco: 5, seis: 6 };

/**
 * Quantos ataques a ação de Ataques Múltiplos dá, lido do texto do bloco:
 * "Faz dois ataques..." = 2, "três ataques" = 3, "Usa o Raio de Fogo duas vezes" = 2,
 * "Usa o Olhar Pavoroso e faz um ataque..." = 1. Sem Ataques Múltiplos, 1.
 */
export function multiattackCount(m: Pick<MonsterDef, 'multiattack'>): number {
  if (!m.multiattack) return 1;
  const r = m.multiattack.match(/\b(um|uma|dois|duas|três|tres|quatro|cinco|seis|\d+)\s+(?:ataques?|vezes)\b/i);
  if (!r) return 2;
  return COUNT[r[1].toLowerCase()] ?? Math.max(1, parseInt(r[1], 10) || 1);
}

export function estimateCr(m: MonsterDef): { defensive: number; offensive: number; cr: number; dpr: number; hp: number } {
  const hp = avgHp(m.hp) * (m.resist?.length || m.immune?.length ? (m.cr <= 4 ? 2 : m.cr <= 10 ? 1.5 : m.cr <= 16 ? 1.25 : 1) : 1);
  let d = CR_TABLE.findIndex((r) => hp <= r.hp[1]);
  if (d < 0) d = CR_TABLE.length - 1;
  d = clampIdx(d + Math.trunc((m.ac - CR_TABLE[d].ac) / 2));
  // dano por rodada: maior ataque × número de ataques do Ataque Múltiplo (estimado pelo texto)
  const per = m.attacks.map((a) => avgDamage(a.damage));
  const count = multiattackCount(m);
  const sorted = [...per].sort((a, b) => b - a);
  const dpr = sorted.slice(0, count).reduce((t, x) => t + x, 0) + (count > sorted.length ? (sorted[0] ?? 0) * (count - sorted.length) : 0);
  let o = CR_TABLE.findIndex((r) => dpr <= r.dmg[1]);
  if (o < 0) o = CR_TABLE.length - 1;
  const atk = Math.max(0, ...m.attacks.map((a) => a.toHit));
  if (m.attacks.length) o = clampIdx(o + Math.trunc((atk - CR_TABLE[o].attack) / 2));
  const cr = CR_TABLE[clampIdx(Math.round((d + o) / 2))].cr;
  return { defensive: CR_TABLE[d].cr, offensive: CR_TABLE[o].cr, cr, dpr, hp: Math.round(hp) };
  function clampIdx(i: number) { return Math.max(0, Math.min(CR_TABLE.length - 1, i)); }
}

// ------------------------------------------------------------------ derivados

export function saveBonusOf(m: MonsterDef, a: Ability) {
  return mod(m.abilities[a]) + (m.saves?.includes(a) ? crProf(m.cr) : 0);
}

const SKILL_ABIL: Record<Skill, Ability> = {
  acrobatics: 'dex', animal: 'wis', arcana: 'int', athletics: 'str', deception: 'cha', history: 'int',
  insight: 'wis', intimidation: 'cha', investigation: 'int', medicine: 'wis', nature: 'int', perception: 'wis',
  performance: 'cha', persuasion: 'cha', religion: 'int', sleight: 'dex', stealth: 'dex', survival: 'wis',
};

export function skillBonusOf(m: MonsterDef, k: Skill) {
  const p = crProf(m.cr);
  return mod(m.abilities[SKILL_ABIL[k]]) + (m.expertise?.includes(k) ? 2 * p : m.skills?.includes(k) ? p : 0);
}

export const passiveOf = (m: MonsterDef) => 10 + skillBonusOf(m, 'perception');

/** Sugestão de bônus de ataque: proficiência + o maior entre For e Des. */
export const suggestedToHit = (m: MonsterDef, ranged = false) =>
  crProf(m.cr) + (ranged ? mod(m.abilities.dex) : Math.max(mod(m.abilities.str), mod(m.abilities.dex)));

/** Criatura nova em branco, para o editor. */
export function blankMonster(): MonsterDef {
  return {
    id: 'mon-' + crypto.randomUUID().slice(0, 10),
    name: 'Nova criatura',
    source: 'custom',
    size: 'medium',
    type: 'Monstruosidade',
    alignment: 'caótico e mau',
    ac: 13,
    hp: '4d8+4',
    speed: { walk: 30 },
    abilities: { str: 14, dex: 12, con: 12, int: 6, wis: 10, cha: 6 },
    senses: 'visão no escuro 18 m',
    languages: '—',
    cr: 1,
    attacks: [{ name: 'Garras', kind: 'melee', toHit: 4, reach: 5, damage: '1d8+2', damageType: 'cortante' }],
    look: { body: 'orc', skin: '#5d6b4a', hair: '#111111', scale: 1 },
    hostile: true,
  };
}

// ------------------------------------------------------------------ ficha → peça na mesa

/** Cria a peça (NPC) a partir do bloco de estatísticas. Guarda uma cópia do bloco na criatura. */
export function monsterToCreature(m: MonsterDef, sceneId: string, x: number, y: number): Creature {
  const equipment: Creature['equipment'] = {};
  for (const [slot, id] of Object.entries(m.equip ?? {})) if (id && ITEMS[id]) equipment[slot as Slot] = inst(id);
  const inventory: ItemInstance[] = [];
  for (const [id, chance, qty] of m.loot ?? []) if (ITEMS[id] && rnd(100) <= chance) inventory.push(inst(id, qty));
  const hp = avgHp(m.hp);
  const gold = m.gold ? m.gold[0] + (m.gold[1] > m.gold[0] ? rnd(m.gold[1] - m.gold[0] + 1) - 1 : 0) : 0;
  const name = m.names?.length ? m.names[rnd(m.names.length) - 1] : m.name;
  const skills = [...new Set([...(m.skills ?? []), ...(m.expertise ?? [])])];
  return {
    id: newUid('c'),
    name,
    kind: 'npc',
    templateId: m.id,
    className: m.name,
    level: Math.max(0, Math.round(m.cr)),
    look: { ...m.look },
    abilities: { ...m.abilities },
    prof: crProf(m.cr),
    skills,
    expertise: m.expertise ? [...m.expertise] : undefined,
    saves: m.saves ? [...m.saves] : undefined,
    hp, maxHp: hp,
    fixedAc: m.ac,
    speed: m.speed.walk || m.speed.fly || m.speed.swim || 30,
    equipment,
    inventory,
    gold,
    sceneId, x, y,
    facing: Math.random() * Math.PI * 2,
    hostile: m.hostile ?? true,
    boss: m.boss,
    conditions: [],
    stat: JSON.parse(JSON.stringify(m)) as MonsterDef,
    ...statCasting(m),
  };
}

/** Mudanças numa peça já na mesa quando o mestre edita o bloco dela (mantém o dano sofrido). */
export function statPatch(c: Creature, m: MonsterDef): Partial<Creature> {
  const maxHp = avgHp(m.hp);
  return {
    stat: JSON.parse(JSON.stringify(m)) as MonsterDef,
    className: m.name,
    fixedAc: m.ac,
    abilities: { ...m.abilities },
    prof: crProf(m.cr),
    skills: [...new Set([...(m.skills ?? []), ...(m.expertise ?? [])])],
    expertise: m.expertise ? [...m.expertise] : undefined,
    saves: m.saves ? [...m.saves] : undefined,
    speed: m.speed.walk || m.speed.fly || m.speed.swim || 30,
    look: { ...m.look },
    level: Math.max(0, Math.round(m.cr)),
    maxHp,
    hp: c.dead ? 0 : Math.max(1, Math.min(maxHp, c.hp + (maxHp - c.maxHp))),
    hostile: c.hostile,
    boss: m.boss,
    spellcasting: undefined,
    ...statCasting(m),
  };
}
