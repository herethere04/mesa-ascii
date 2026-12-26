import { core, request } from '../../rust/core';
import type { Abilities, Ability, Creature, ItemInstance, Skill, Slot } from '../types';
import { ITEMS, inst, newUid } from '../items';
import { MARTIAL_RANGED, MARTIAL_WEAPONS, SIMPLE_RANGED, SIMPLE_WEAPONS } from '../armas';
import type { ClassChoice, ClassDefFull, RaceDef, SpellcastingDef, Subclass, Subrace } from './tipos';
import { BACKGROUND, DND_CLASS, FEAT, RACE, SPELL } from './dados';
import { BG_FEATURES, DARK_GIFT } from './ravenloft';
import { rnd } from '../dice';
import { mod } from '../atributos';
import { cleanSheet } from './limpar';
import { characterVisual } from '../visuals';
import { choiceGrants, extraChoices, SUB_PROFS } from './escolhas';

// Ficha de personagem (D&D 5e, Livro do Jogador 2014) e tudo que se calcula a partir dela:
// atributos finais, PV, proficiência, perícias, espaços de magia, CD, multiclasse e a conversão
// em criatura do jogo.

export const ABILITIES: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
export const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8];
export const POINT_COST: Record<number, number> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
export const POINT_BUDGET = 27;
/** XP mínimo de cada nível de personagem (índice 0 = 1º nível). */
export const XP_TABLE = [0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000];
export const MAX_LEVEL = 20;

/** Uma classe da ficha. A primeira é a classe inicial (dá testes de resistência e equipamento). */
export interface ClassEntry {
  classId: string;
  level: number;
  subclass?: string;
}

/** Escolha feita num Incremento no Valor de Habilidade: +2 num atributo, +1 em dois, ou um talento. */
export interface AsiPick {
  /** Atributos que recebem +1 cada (o mesmo duas vezes = +2). */
  plus?: Ability[];
  feat?: string;
  featAbility?: Ability;
}

export interface CharacterSheet {
  version: 2;
  id: string;
  name: string;
  race: string;
  subrace?: string;
  /** Classes e níveis. `classes[0]` é a classe inicial. */
  classes: ClassEntry[];
  /** Espelho de `classes[0].classId` (usado em listas e na rede). */
  classId: string;
  /** Nível total do personagem (soma das classes). */
  level: number;
  xp: number;
  background: string;
  alignment: string;
  method: 'standard' | 'pointbuy' | 'roll';
  /** Valores antes dos bônus raciais. */
  base: Abilities;
  /** Atributos escolhidos para bônus racial livre (meio-elfo, humano variante). */
  asiPicks: Ability[];
  /** Incrementos de atributo/talentos ganhos por nível: chave `${classe}:${nível da classe}`. */
  asis: Record<string, AsiPick>;
  /** Perícias escolhidas (classe, multiclasse e raça). As do antecedente e raça fixa são somadas na hora. */
  skills: Skill[];
  expertise: Skill[];
  /** Escolhas de classe: chave `${classe}:${rótulo}`, valor = nomes das opções escolhidas. */
  choices: Record<string, string[]>;
  /** Talento do humano variante. */
  feat?: string;
  /** Atributo que recebe o +1 do talento (se houver). */
  featAbility?: Ability;
  /** Truques por classe. */
  cantrips: Record<string, string[]>;
  /** Magias conhecidas, preparadas ou do grimório, por classe. */
  spells: Record<string, string[]>;
  /** Arcana Mística do bruxo (uma magia de 6º, 7º, 8º e 9º nível). */
  arcanum: string[];
  /** Truque racial escolhido (alto elfo). */
  raceCantrip?: string;
  /** Regra da casa: ignora os pré-requisitos de atributo da multiclasse. */
  mcFree?: boolean;
  /** Índice da opção escolhida em cada escolha de equipamento da classe inicial. */
  equipPicks: number[];
  /** Arma escolhida para cada curinga: chave `${escolha}:${opção}:${item}`. */
  wildcards: Record<string, string>;
  languages: string[];
  look: Pick<Creature['look'], 'skin' | 'hair' | 'model' | 'photo'>;
  personality?: string;
  ideals?: string;
  bonds?: string;
  flaws?: string;
  notes?: string;
  /** Dom Sombrio (Ravenloft) e o atributo de conjuração das magias dele. */
  darkGift?: string;
  giftAbility?: Ability;
  /** Atributo de conjuração das magias da linhagem (Hexblood). */
  lineageAbility?: Ability;
  /** Característica geral que substitui a do antecedente (Herdeiro, Médium Espiritual...). */
  bgFeature?: string;
  /** Sementes de Medo (até 3). */
  fearSeeds?: string[];
  /** Resultados das tabelas de sabor (Dom Sombrio, Evento Aterrador, bugiganga). */
  flavor?: Record<string, string>;
  createdAt: number;
}

export { mod };
export const profBonus = (level: number) => 2 + Math.floor((Math.max(1, level) - 1) / 4);
export const fmt = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

// ------------------------------------------------------------------ versão / migração

/** Converte fichas antigas (v1, uma classe só) para o formato atual e acerta os espelhos. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function migrateSheet(raw: any): CharacterSheet | undefined {
  if (!raw || typeof raw !== 'object' || !raw.base) return undefined;
  if (raw.version === 1 && core?.persistence) {
    const { classId, level, subclass, choices, cantrips, spells } = raw;
    const patch = request<Partial<CharacterSheet>>(JSON.stringify({
      op: 'sheet', classId: String(classId), level, subclass, choices, cantrips, spells,
    }), engine => engine.persistence());
    raw = { ...raw, ...patch };
    if (subclass === undefined) raw.classes[0].subclass = undefined;
    delete raw.subclass;
  } else if (raw.version === 1) {
    const cid = String(raw.classId);
    const prefix = (rec: Record<string, string[]> = {}) => Object.fromEntries(Object.entries(rec).map(([k, v]) => [`${cid}:${k}`, v]));
    raw = {
      ...raw,
      version: 2,
      classes: [{ classId: cid, level: raw.level ?? 1, subclass: raw.subclass }],
      choices: prefix(raw.choices),
      cantrips: { [cid]: raw.cantrips ?? [] },
      spells: { [cid]: raw.spells ?? [] },
      asis: {},
      arcanum: [],
    };
    delete raw.subclass;
  }
  if (raw.version !== 2 || !Array.isArray(raw.classes) || !raw.classes.length) return undefined;
  const sheet = cleanSheet(raw);
  return sheet && syncSheet(sheet);
}

/** Recalcula os campos espelho (classe inicial, nível total). */
export function syncSheet(s: CharacterSheet): CharacterSheet {
  const level = Math.min(MAX_LEVEL, s.classes.reduce((t, c) => t + c.level, 0));
  return { ...s, classId: s.classes[0]?.classId ?? s.classId, level };
}

/** No criador: `syncSheet` e tira escolhas que deixaram de valer. */
export function pruneSheet(s: CharacterSheet): CharacterSheet {
  const next = syncSheet(s);
  // trocar nível, subclasse, raça ou antecedente pode deixar escolhas que não valem mais
  const granted = grantedSpells(next), skills = allSkills(next);
  const spells = { ...next.spells };
  for (const e of next.classes) if (spells[e.classId]) {
    const ok = new Set(spellOptions(e, 'leveled').map((sp) => sp.id));
    spells[e.classId] = spells[e.classId].filter((id) => ok.has(id) && !granted.includes(id));
  }
  const room = levelChoices(next).reduce((n, c) => n + (c.kind === 'expertise' ? c.count : 0), 0);
  return { ...next, spells, expertise: next.expertise.filter((k) => skills.includes(k)).slice(0, room) };
}

export const totalLevel = (s: Pick<CharacterSheet, 'classes'>) => s.classes.reduce((t, c) => t + c.level, 0);

export function entryClass(e: ClassEntry): { cl?: ClassDefFull; sub?: Subclass } {
  const cl = DND_CLASS[e.classId];
  return { cl, sub: cl?.subclasses.find((x) => x.id === e.subclass) };
}

export const isMulticlass = (s: CharacterSheet) => s.classes.length > 1;

/** "Guerreiro 2 / Mago 1" ou "Guerreiro 3". */
export function classLabel(s: CharacterSheet, withSub = false) {
  return s.classes.map((e) => {
    const { cl, sub } = entryClass(e);
    return `${cl?.name ?? e.classId} ${e.level}${withSub && sub ? ` (${sub.name})` : ''}`;
  }).join(' / ');
}

export function raceOf(s: Pick<CharacterSheet, 'race' | 'subrace'>): { race?: RaceDef; sub?: Subrace } {
  const race = RACE[s.race];
  const sub = race?.subraces?.find((x) => x.id === s.subrace);
  return { race, sub };
}

// ------------------------------------------------------------------ atributos

/** Bônus raciais de atributo (fixos + escolhidos + talento do humano variante). */
export function racialBonus(s: CharacterSheet): Abilities {
  const out: Abilities = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
  const { race, sub } = raceOf(s);
  if (race && !sub?.replacesBaseAsi) for (const [k, v] of Object.entries(race.asi)) out[k as Ability] += v ?? 0;
  if (sub) for (const [k, v] of Object.entries(sub.asi)) out[k as Ability] += v ?? 0;
  const choice = sub?.asiChoice ?? race?.asiChoice;
  if (choice) for (const a of s.asiPicks.slice(0, choice.count)) out[a] += choice.amount;
  if (s.feat && s.featAbility && FEAT[s.feat]?.asi) out[s.featAbility] += FEAT[s.feat].asi!.amount;
  return out;
}

/** Incrementos no Valor de Habilidade disponíveis pelos níveis de classe. */
export function asiSlots(s: CharacterSheet): { key: string; classId: string; level: number }[] {
  const out: { key: string; classId: string; level: number }[] = [];
  for (const e of s.classes) {
    for (const f of DND_CLASS[e.classId]?.features ?? []) {
      if (f.kind === 'asi' && f.level <= e.level) out.push({ key: `${e.classId}:${f.level}`, classId: e.classId, level: f.level });
    }
  }
  return out;
}

/** Bônus vindos dos Incrementos no Valor de Habilidade (atributos e talentos com +1). */
export function asiBonus(s: CharacterSheet): Abilities {
  const out: Abilities = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
  for (const { key } of asiSlots(s)) {
    const p = s.asis[key];
    if (!p) continue;
    if (p.feat) {
      if (p.featAbility && FEAT[p.feat]?.asi) out[p.featAbility] += FEAT[p.feat].asi!.amount;
    } else for (const a of (p.plus ?? []).slice(0, 2)) out[a] += 1;
  }
  return out;
}

export function finalAbilities(s: CharacterSheet): Abilities {
  const b = racialBonus(s), l = asiBonus(s);
  const out = {} as Abilities;
  for (const a of ABILITIES) out[a] = Math.min(20, s.base[a] + b[a] + l[a]);
  return out;
}

/** Talentos da ficha (humano variante + os escolhidos nos incrementos). */
export function featsOf(s: CharacterSheet): { id: string; source: string }[] {
  const out: { id: string; source: string }[] = [];
  if (s.feat && raceOf(s).sub?.feat) out.push({ id: s.feat, source: 'raça' });
  for (const { key, classId, level } of asiSlots(s)) {
    const f = s.asis[key]?.feat;
    if (f) out.push({ id: f, source: `${DND_CLASS[classId]?.name ?? classId} ${level}` });
  }
  return out.filter((f) => FEAT[f.id]);
}

export function raceSpeed(s: CharacterSheet) {
  const { race, sub } = raceOf(s);
  return sub?.speed ?? race?.speed ?? 30;
}

export function darkvision(s: CharacterSheet) {
  const { race, sub } = raceOf(s);
  return sub?.darkvision ?? race?.darkvision ?? 0;
}

/** PV máximos: dado cheio no 1º nível da classe inicial, média (metade + 1) em todos os outros. */
export function maxHp(s: CharacterSheet) {
  if (!s.classes.length || !DND_CLASS[s.classes[0].classId]) return 1;
  const con = mod(finalAbilities(s).con);
  const { race, sub } = raceOf(s);
  const total = totalLevel(s);
  let hp = 0;
  s.classes.forEach((e, i) => {
    const die = DND_CLASS[e.classId]?.hitDie ?? 8;
    for (let l = 1; l <= e.level; l++) hp += (i === 0 && l === 1 ? die : die / 2 + 1) + con;
    if (e.subclass === 'draconic') hp += e.level;
  });
  hp += ((race?.hpPerLevel ?? 0) + (sub?.hpPerLevel ?? 0)) * total;
  if (featsOf(s).some((f) => f.id === 'tough')) hp += 2 * total;
  return Math.max(1, hp);
}

/** Dados de vida: "2d10 + 1d6". */
export function hitDice(s: CharacterSheet) {
  const by: Record<number, number> = {};
  for (const e of s.classes) {
    const d = DND_CLASS[e.classId]?.hitDie ?? 8;
    by[d] = (by[d] ?? 0) + e.level;
  }
  return Object.entries(by).sort((a, b) => +b[0] - +a[0]).map(([d, n]) => `${n}d${d}`).join(' + ');
}

// ------------------------------------------------------------------ multiclasse

/** Pré-requisitos de atributo para entrar (ou sair) de cada classe na multiclasse. */
export const MC_PREREQ: Record<string, { all?: Ability[]; any?: Ability[] }> = {
  barbarian: { all: ['str'] }, bard: { all: ['cha'] }, warlock: { all: ['cha'] }, cleric: { all: ['wis'] },
  druid: { all: ['wis'] }, sorcerer: { all: ['cha'] }, fighter: { any: ['str', 'dex'] }, rogue: { all: ['dex'] },
  wizard: { all: ['int'] }, monk: { all: ['dex', 'wis'] }, paladin: { all: ['str', 'cha'] }, ranger: { all: ['dex', 'wis'] },
};

export function prereqText(classId: string) {
  const p = MC_PREREQ[classId];
  if (!p) return '';
  const N: Record<Ability, string> = { str: 'For', dex: 'Des', con: 'Con', int: 'Int', wis: 'Sab', cha: 'Car' };
  return p.any ? p.any.map((a) => `${N[a]} 13`).join(' ou ') : (p.all ?? []).map((a) => `${N[a]} 13`).join(' e ');
}

export function meetsPrereq(s: CharacterSheet, classId: string) {
  const p = MC_PREREQ[classId];
  if (!p) return true;
  const ab = finalAbilities(s);
  return p.any ? p.any.some((a) => ab[a] >= 13) : (p.all ?? []).every((a) => ab[a] >= 13);
}

/** Proficiências ganhas ao entrar numa classe por multiclasse (não a classe inicial). */
export const MC_PROFS: Record<string, { armor: string[]; weapons: string[]; tools: string[]; skill?: number; skillAny?: boolean }> = {
  barbarian: { armor: ['escudos'], weapons: ['armas simples', 'armas marciais'], tools: [] },
  bard: { armor: ['armaduras leves'], weapons: [], tools: ['um instrumento musical'], skill: 1, skillAny: true },
  warlock: { armor: ['armaduras leves'], weapons: ['armas simples'], tools: [] },
  cleric: { armor: ['armaduras leves', 'armaduras médias', 'escudos'], weapons: [], tools: [] },
  druid: { armor: ['armaduras leves', 'armaduras médias', 'escudos (não metálicos)'], weapons: [], tools: [] },
  sorcerer: { armor: [], weapons: [], tools: [] },
  fighter: { armor: ['armaduras leves', 'armaduras médias', 'escudos'], weapons: ['armas simples', 'armas marciais'], tools: [] },
  rogue: { armor: ['armaduras leves'], weapons: [], tools: ['ferramentas de ladrão'], skill: 1 },
  wizard: { armor: [], weapons: [], tools: [] },
  monk: { armor: [], weapons: ['armas simples', 'espadas curtas'], tools: [] },
  paladin: { armor: ['armaduras leves', 'armaduras médias', 'escudos'], weapons: ['armas simples', 'armas marciais'], tools: [] },
  ranger: { armor: ['armaduras leves', 'armaduras médias', 'escudos'], weapons: ['armas simples', 'armas marciais'], tools: [], skill: 1 },
};

/** Armaduras, armas e ferramentas: tudo da classe inicial + o que cada multiclasse concede. */
export function proficiencies(s: CharacterSheet): { armor: string[]; weapons: string[]; tools: string[] } {
  const first = DND_CLASS[s.classes[0]?.classId];
  const armor = new Set(first?.armor ?? []), weapons = new Set(first?.weapons ?? []), tools = new Set(first?.tools ?? []);
  for (const e of s.classes.slice(1)) {
    const p = MC_PROFS[e.classId];
    p?.armor.forEach((x) => armor.add(x));
    p?.weapons.forEach((x) => weapons.add(x));
    p?.tools.forEach((x) => tools.add(x));
  }
  for (const e of s.classes) { const p = e.subclass && entryClass(e).sub ? SUB_PROFS[e.subclass] : undefined; p?.armor.forEach((x) => armor.add(x)); if (p?.martial) weapons.add('armas marciais'); }
  const { race, sub } = raceOf(s);
  for (const x of [...(race?.armorProfs ?? []), ...(sub?.armorProfs ?? [])]) armor.add(x);
  const feats = featsOf(s).map((f) => f.id);
  if (feats.includes('lightly_armored')) armor.add('armaduras leves');
  if (feats.includes('moderately_armored')) { armor.add('armaduras médias'); armor.add('escudos'); }
  if (feats.includes('heavily_armored')) armor.add('armaduras pesadas');
  return { armor: [...armor], weapons: [...weapons], tools: [...tools] };
}

const ALL_SKILLS = (): Skill[] => ['acrobatics', 'animal', 'arcana', 'athletics', 'deception', 'history', 'insight', 'intimidation', 'investigation', 'medicine', 'nature', 'perception', 'performance', 'persuasion', 'religion', 'sleight', 'stealth', 'survival'];

/** Fontes de perícias à escolha: classe inicial, perícias de multiclasse e raça. */
/** Opções escolhidas que ainda valem para o nível, a subclasse e os talentos de agora. */
export const picked = (s: CharacterSheet) => {
  const now = levelChoices(s).filter((c) => c.kind !== 'expertise');
  return (label?: string) => now.filter((c) => !label || c.label === label).flatMap((c) => (s.choices[c.key] ?? []).filter((n) => c.options.some((o) => o.name === n)).slice(0, c.count));
};

export function skillSources(s: CharacterSheet): { label: string; count: number; from: Skill[] }[] {
  const out: { label: string; count: number; from: Skill[] }[] = [];
  const first = DND_CLASS[s.classes[0]?.classId];
  if (first) out.push({ label: first.name, count: first.skillChoice.count, from: first.skillChoice.from === 'any' ? ALL_SKILLS() : first.skillChoice.from });
  for (const e of s.classes.slice(1)) {
    const cl = DND_CLASS[e.classId], p = MC_PROFS[e.classId];
    if (cl && p?.skill) out.push({ label: `${cl.name} (multiclasse)`, count: p.skill, from: p.skillAny || cl.skillChoice.from === 'any' ? ALL_SKILLS() : cl.skillChoice.from });
  }
  const { race, sub } = raceOf(s);
  const rc = sub?.skillChoice ?? race?.skillChoice;
  if (rc) out.push({ label: race?.lineage ? 'Linhagem' : 'Raça', count: rc.count, from: rc.from ?? ALL_SKILLS() });
  const bg = BACKGROUND[s.background];
  if (bg?.skillChoice) out.push({ label: bg.name, count: bg.skillChoice.count, from: bg.skillChoice.from });
  const skilled = featsOf(s).filter((f) => f.id === 'skilled').length;
  if (skilled) out.push({ label: 'Perito', count: 3 * skilled, from: ALL_SKILLS() });
  const gift = s.darkGift ? DARK_GIFT[s.darkGift] : undefined;
  if (gift?.skillChoice) out.push({ label: gift.name, count: gift.skillChoice.count, from: gift.skillChoice.from ?? ALL_SKILLS() });
  return out;
}

// ------------------------------------------------------------------ perícias e escolhas

/** Todas as perícias proficientes (classe + raça + antecedente). */
export function allSkills(s: CharacterSheet): Skill[] {
  return [...new Set<Skill>([...s.skills, ...fixedSkills(s)])];
}

/** Perícias que vêm de fontes fixas (antecedente e raça): o jogador não as escolhe de novo. */
export function fixedSkills(s: CharacterSheet): Skill[] {
  const { race, sub } = raceOf(s);
  return [...new Set([...(BACKGROUND[s.background]?.skills ?? []), ...(race?.skills ?? []), ...(sub?.skills ?? [])])];
}

export type LevelChoice = ClassChoice & { key: string; classId: string };

/** Escolhas de classe disponíveis nos níveis atuais (repetidas em vários níveis somam as quantidades). */
export function levelChoices(s: CharacterSheet): LevelChoice[] {
  const out: LevelChoice[] = [];
  for (const e of s.classes) {
    for (const c of (DND_CLASS[e.classId]?.choices ?? []).filter((x) => x.level <= e.level)) {
      const key = `${e.classId}:${c.label}`;
      const same = out.find((o) => o.key === key && o.kind === c.kind);
      if (same) same.count += c.count;
      else out.push({ ...c, key, classId: e.classId, options: c.options.length ? c.options : [] });
    }
  }
  for (const c of extraChoices(s.classes, featsOf(s).map((f) => f.id), s.choices, maxSpellLevel)) out.push({ ...c, key: `${c.classId}:${c.label}` });
  return out;
}

// ------------------------------------------------------------------ magia

const FULL_SLOTS: number[][] = [
  [2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

/** Conjuração de uma classe da ficha (da classe, ou da subclasse para Cavaleiro/Trapaceiro Arcano). */
export function casting(e: ClassEntry | undefined): SpellcastingDef | undefined {
  if (!e) return undefined;
  const { cl, sub } = entryClass(e);
  return cl?.spellcasting ?? sub?.spellcasting;
}

/** Espaços de uma classe sozinha (índice 0 = 1º nível). Bruxo: todos no mesmo nível. */
export function spellSlots(sc: SpellcastingDef | undefined, level: number): number[] {
  if (!sc) return [];
  if (sc.progression === 'pact') {
    const n = level >= 17 ? 4 : level >= 11 ? 3 : level >= 2 ? 2 : 1;
    const lv = Math.min(5, Math.ceil(level / 2));
    const out = new Array(lv).fill(0);
    out[lv - 1] = n;
    return out;
  }
  const eff = sc.progression === 'full' ? level : sc.progression === 'half' ? (level >= 2 ? Math.ceil(level / 2) : 0) : level >= 3 ? Math.ceil(level / 3) : 0;
  return eff ? [...FULL_SLOTS[eff - 1]] : [];
}

/** Classes da ficha que já conjuram no nível atual. */
export function casterEntries(s: CharacterSheet): { e: ClassEntry; sc: SpellcastingDef }[] {
  return s.classes
    .map((e) => ({ e, sc: casting(e) }))
    .filter((x): x is { e: ClassEntry; sc: SpellcastingDef } => !!x.sc && (spellSlots(x.sc, x.e.level).length > 0 || (x.sc.cantrips[x.e.level - 1] ?? 0) > 0));
}

/** Espaços da característica Conjuração (sem a Magia de Pacto). Mais de uma classe: tabela de multiclasse. */
export function combinedSlots(s: CharacterSheet): number[] {
  const casters = casterEntries(s).filter((x) => x.sc.progression !== 'pact' && spellSlots(x.sc, x.e.level).length > 0);
  if (!casters.length) return [];
  if (casters.length === 1) return spellSlots(casters[0].sc, casters[0].e.level);
  const lv = casters.reduce((t, { e, sc }) => t + (sc.progression === 'full' ? e.level : sc.progression === 'half' ? Math.floor(e.level / 2) : Math.floor(e.level / 3)), 0);
  return lv > 0 ? [...FULL_SLOTS[Math.min(20, lv) - 1]] : [];
}

/** Espaços da Magia de Pacto (bruxo), separados dos outros. */
export function pactSlots(s: CharacterSheet): number[] {
  const w = casterEntries(s).find((x) => x.sc.progression === 'pact');
  return w ? spellSlots(w.sc, w.e.level) : [];
}

/** Maior nível de magia que esta classe aprende/prepara (pelo nível só dela). */
export const maxSpellLevel = (e: ClassEntry) => spellSlots(casting(e), e.level).length;

export function cantripsAllowed(e: ClassEntry) {
  const sc = casting(e);
  return sc ? sc.cantrips[e.level - 1] ?? 0 : 0;
}

/** Quantas magias (não truques) a classe escolhe. Mago: magias do grimório. */
export function spellsAllowed(s: CharacterSheet, e: ClassEntry) {
  const sc = casting(e);
  if (!sc || maxSpellLevel(e) === 0) return 0;
  if (sc.spellbook) return sc.spellbook.start + sc.spellbook.perLevel * (e.level - 1);
  // os Segredos Mágicos do bardo saem da conta: têm escolha própria, de qualquer lista
  if (sc.kind === 'known') return (sc.known?.[e.level - 1] ?? 0) - (e.classId === 'bard' ? 2 * [10, 14, 18].filter((l) => e.level >= l).length : 0);
  const m = mod(finalAbilities(s)[sc.ability]);
  const lv = sc.progression === 'half' ? Math.floor(e.level / 2) : e.level;
  return Math.max(1, m + lv);
}

export function spellDc(s: CharacterSheet, e: ClassEntry) {
  const sc = casting(e);
  return sc ? 8 + profBonus(s.level) + mod(finalAbilities(s)[sc.ability]) : 0;
}

export function spellAttack(s: CharacterSheet, e: ClassEntry) {
  const sc = casting(e);
  return sc ? profBonus(s.level) + mod(finalAbilities(s)[sc.ability]) : 0;
}

/** Magias de domínio/juramento/círculo que a classe tem sempre preparadas. */
export function grantedClassSpells(e: ClassEntry): string[] {
  const { sub } = entryClass(e);
  const sc = casting(e);
  if (!sub?.bonusSpells || sc?.kind !== 'prepared') return [];
  return sub.bonusSpells.filter((b) => b.level <= e.level).flatMap((b) => b.spells).filter((id) => SPELL[id]);
}

/** Magias raciais liberadas pelo nível total. */
export function racialSpells(s: CharacterSheet): string[] {
  const { race, sub } = raceOf(s);
  return [...(race?.spells ?? []), ...(sub?.spells ?? [])].filter((r) => r.level <= s.level).map((r) => r.spell).filter((id) => SPELL[id]);
}

/** Magias de graça da linhagem e do Dom Sombrio (uma vez por descanso longo). */
export function freeSpellsOf(s: CharacterSheet): { spell: string; ability: Ability }[] {
  const { race } = raceOf(s);
  const gift = s.darkGift ? DARK_GIFT[s.darkGift] : undefined;
  return [
    ...(race?.freeSpells ?? []).filter((r) => r.level <= s.level).map((r) => ({ spell: r.spell, ability: s.lineageAbility ?? 'cha' })),
    ...(gift?.freeSpells ?? []).map((id) => ({ spell: id, ability: s.giftAbility ?? 'cha' })),
  ].filter((x) => SPELL[x.spell]);
}

/** Truques de graça: subclasse (Colégio dos Espíritos: orientação) e Dom Sombrio. */
export function grantedCantrips(s: CharacterSheet): { spell: string; ability?: Ability }[] {
  const out: { spell: string; ability?: Ability }[] = [];
  for (const e of s.classes) for (const b of entryClass(e).sub?.bonusCantrips ?? []) if (b.level <= e.level) out.push(...b.spells.map((spell) => ({ spell })));
  const gift = s.darkGift ? DARK_GIFT[s.darkGift] : undefined;
  for (const id of gift?.cantrips ?? []) out.push({ spell: id, ability: s.giftAbility ?? 'cha' });
  return out.filter((x) => SPELL[x.spell]);
}

/** Característica do antecedente (ou a geral que a substitui). */
export function backgroundFeature(s: CharacterSheet) {
  return BG_FEATURES.find((f) => f.name === s.bgFeature) ?? BACKGROUND[s.background]?.feature;
}

/** Resistências a dano: raça/linhagem e subclasse (Morto-vivo no 10º: necrótico). */
export function resistancesOf(s: CharacterSheet): string[] {
  const { race, sub } = raceOf(s);
  const out = new Set([...(race?.resist ?? []), ...(sub?.resist ?? [])]);
  for (const e of s.classes) for (const r of entryClass(e).sub?.resist ?? []) if (r.level <= e.level) r.types.forEach((t) => out.add(t));
  return [...out];
}

/** Tudo que vem sem escolha (domínio, juramento, raça). */
export function grantedSpells(s: CharacterSheet): string[] {
  return [...new Set([...s.classes.flatMap(grantedClassSpells), ...racialSpells(s), ...freeSpellsOf(s).map((x) => x.spell)])];
}

/** Magias que esta classe pode escolher, até o nível de magia que ela alcança. */
export function spellOptions(e: ClassEntry, level: 'cantrip' | 'leveled') {
  const sc = casting(e);
  if (!sc) return [];
  const max = maxSpellLevel(e);
  // magias expandidas (patrono do bruxo): entram na lista de opções, não vêm de graça
  const extra = new Set(sc.kind === 'known' ? entryClass(e).sub?.bonusSpells?.flatMap((b) => b.spells) ?? [] : []);
  return Object.values(SPELL).filter((sp) =>
    (sp.classes.includes(sc.list) || extra.has(sp.id)) && (level === 'cantrip' ? sp.level === 0 : sp.level >= 1 && sp.level <= max),
  );
}

/** Níveis de magia da Arcana Mística alcançados pelo bruxo (6º no 11º nível, 7º no 13º...). */
export function arcanumLevels(s: CharacterSheet): number[] {
  const w = s.classes.find((e) => e.classId === 'warlock');
  if (!w) return [];
  return [[11, 6], [13, 7], [15, 8], [17, 9]].filter(([cl]) => w.level >= cl).map(([, sl]) => sl);
}

// ------------------------------------------------------------------ progressão

export interface LevelRow {
  level: number;
  prof: number;
  features: { name: string; desc: string; kind: 'feature' | 'asi' | 'subclass' | 'subfeature' }[];
  slots: number[];
  cantrips: number;
  known?: number;
  columns: { label: string; value: string | number }[];
}

/** Tabela de progressão 1–20 da classe, com as características da subclasse escolhida. */
export function progression(cl: ClassDefFull, subclassId?: string): LevelRow[] {
  const sub = cl.subclasses.find((x) => x.id === subclassId);
  const sc = cl.spellcasting ?? sub?.spellcasting;
  const rows: LevelRow[] = [];
  for (let level = 1; level <= 20; level++) {
    const features: LevelRow['features'] = cl.features
      .filter((f) => f.level === level)
      .map((f) => ({ name: f.name, desc: f.desc, kind: f.kind ?? 'feature' }));
    if (sub) {
      for (const f of sub.features.filter((x) => x.level === level)) features.push({ name: f.name, desc: f.desc, kind: 'subfeature' });
    }
    rows.push({
      level,
      prof: profBonus(level),
      features,
      slots: spellSlots(sc, level),
      cantrips: sc?.cantrips[level - 1] ?? 0,
      known: sc?.known?.[level - 1],
      columns: (cl.columns ?? []).map((c) => ({ label: c.label, value: c.values[level - 1] })),
    });
  }
  return rows;
}

// ------------------------------------------------------------------ equipamento

export const WILDCARD_LABEL: Record<string, string> = {
  any_simple: 'arma simples', any_simple_melee: 'arma simples corpo a corpo',
  any_martial: 'arma marcial', any_martial_melee: 'arma marcial corpo a corpo', any_instrument: 'instrumento musical',
};

const SIMPLE = SIMPLE_WEAPONS, MARTIAL = MARTIAL_WEAPONS;

export function wildcardOptions(id: string): string[] {
  const list =
    id === 'any_simple' ? SIMPLE
    : id === 'any_simple_melee' ? SIMPLE.filter((x) => !SIMPLE_RANGED.includes(x))
    : id === 'any_martial' ? MARTIAL
    : id === 'any_martial_melee' ? MARTIAL.filter((x) => !MARTIAL_RANGED.includes(x))
    : id === 'any_instrument' ? ['musical_instrument']
    : [];
  return list.filter((x) => ITEMS[x]);
}

/** Lista final de itens da ficha: fixos da classe inicial + opções escolhidas + antecedente. */
export function startingItems(s: CharacterSheet): [string, number][] {
  const cl = DND_CLASS[s.classes[0]?.classId];
  const out: [string, number][] = [];
  if (cl) {
    for (const [id, q] of cl.equipment) out.push([WILDCARD_LABEL[id] ? wildcardOptions(id)[0] : id, q]);
    cl.equipmentChoices.forEach((ch, ci) => {
      const oi = s.equipPicks[ci] ?? 0;
      const opt = ch.options[oi] ?? ch.options[0];
      opt?.items.forEach(([id, q], ii) => {
        const real = WILDCARD_LABEL[id] ? s.wildcards[`${ci}:${oi}:${ii}`] ?? wildcardOptions(id)[0] : id;
        if (real) out.push([real, q]);
      });
    });
  }
  // Na ficha pronta do Bardo solar, o escudo ocupa o lugar da rapieira inicial.
  if (s.id === 'pronto-02-bardo-solar' && cl?.id === 'bard') {
    const rapier = out.find(([id]) => id === 'rapier');
    if (rapier) rapier[0] = 'shield';
  }
  out.push(...(BACKGROUND[s.background]?.equipment ?? []));
  return out.filter(([id]) => ITEMS[id]);
}

// ------------------------------------------------------------------ ficha → criatura do jogo

/** Converte a ficha numa criatura (peça na mesa), já com equipamento vestido. */
export function sheetToCreature(s: CharacterSheet, ownerKey: string, sceneId: string, x: number, y: number): Creature {
  const first = DND_CLASS[s.classes[0]?.classId];
  const { race } = raceOf(s);
  const abilities = finalAbilities(s);
  const hp = maxHp(s);
  const equipment: Partial<Record<Slot, ItemInstance | null>> = {};
  const inventory: ItemInstance[] = [];
  for (const [id, qty] of startingItems(s)) {
    const def = ITEMS[id];
    if ((s.id === 'pronto-02-bardo-solar' && id === 'dagger') ||
        (s.id === 'pronto-03-elfa-solar' && id === 'mace')) {
      inventory.push(inst(id, qty));
      continue;
    }
    const slot = def.slot;
    if (slot && !equipment[slot] && (def.type !== 'weapon' || !equipment.mainHand) && qty === 1) {
      // arma de duas mãos não divide espaço com escudo
      if (slot === 'offHand' && equipment.mainHand && ITEMS[equipment.mainHand.itemId]?.props?.includes('twoHanded')) { inventory.push(inst(id, qty)); continue; }
      equipment[slot] = inst(id, 1);
    } else {
      inventory.push(inst(id, qty));
    }
  }
  if (!equipment.legs && ITEMS.trousers) equipment.legs = inst('trousers');
  if (!equipment.feet && ITEMS.boots) equipment.feet = inst('boots');

  const casters = casterEntries(s);
  const main = casters[0];
  const slots = combinedSlots(s), pact = pactSlots(s);
  const feats = featsOf(s), pick = picked(s), level = (id: string) => s.classes.find((e) => e.classId === id)?.level ?? 0;
  const gifts = choiceGrants(s.classes, pick, (id) => DND_CLASS[id]?.spellcasting?.ability ?? 'int');
  const own = [...freeSpellsOf(s), ...grantedCantrips(s).filter((x) => x.ability), ...gifts.own] as { spell: string; ability: Ability }[];
  const once = [...freeSpellsOf(s).map((x) => x.spell), ...gifts.free], dragonborn = raceOf(s).sub?.breath;
  // Resiliente, Alma de Diamante (monge 14) e Mente Escorregadia (ladino 15) dão resistências a mais
  const slot = asiSlots(s).map(({ key }) => s.asis[key]);
  const saves = new Set<Ability>([...(first?.saves ?? []), ...slot.flatMap((p) => (p?.feat === 'resilient' && p.featAbility ? [p.featAbility] : [])), ...(feats.some((f) => f.id === 'resilient' && f.source === 'raça') && s.featAbility ? [s.featAbility] : [])]);
  if (level('monk') >= 14) ABILITIES.forEach((a) => saves.add(a));
  if (level('rogue') >= 15) saves.add('wis');
  return {
    id: newUid('c'),
    name: s.name,
    kind: 'pc',
    ownerKey,
    className: isMulticlass(s) ? classLabel(s) : first?.name ?? s.classId,
    level: s.level,
    look: { body: race?.look.body ?? 'human', skin: s.look.skin, hair: s.look.hair, model: characterVisual(s.look.model), photo: s.look.photo, scale: (race?.look.scale ?? 1) * (raceOf(s).sub?.id === 'pequeno' ? 0.8 : 1) },
    abilities,
    prof: profBonus(s.level),
    skills: allSkills(s),
    expertise: [...s.expertise],
    saves: [...saves],
    // Defesa sem Armadura não se acumula: vale a da primeira classe que a tiver
    unarmored: s.classes.map((e) => DND_CLASS[e.classId]?.unarmored).find(Boolean),
    hp, maxHp: hp,
    speed: raceSpeed(s),
    equipment,
    inventory,
    gold: BACKGROUND[s.background]?.gold ?? 0,
    sceneId, x, y,
    facing: 0,
    hostile: false,
    conditions: [],
    sheetId: s.id,
    classes: s.classes.map((e) => ({ id: e.classId, level: e.level, sub: e.subclass })),
    styles: Object.entries(s.choices).filter(([k]) => /Estilo de Luta/.test(k)).flatMap(([, v]) => v),
    invocations: pick('Invocações Místicas'),
    traits: pick(),
    breath: dragonborn && { ...dragonborn, save: dragonborn.save === 'con' ? 'con' : 'dex' },
    ...gifts.creature,
    // o Prodígio já começa com os d20 do último descanso
    used: Object.fromEntries([0, 1, 2].slice(0, s.classes.some((e) => e.subclass === 'divination') ? level('wizard') >= 14 ? 3 : level('wizard') >= 2 ? 2 : 0 : 0).map((i) => [`portent${i}`, rnd(20)])),
    weaponProfs: [...new Set([...proficiencies(s).weapons, ...gifts.weapons, ...(race?.weaponProfs ?? []), ...(raceOf(s).sub?.weaponProfs ?? [])])],
    armorProfs: proficiencies(s).armor,
    toolProfs: [...new Set([...proficiencies(s).tools, ...(BACKGROUND[s.background]?.tools ?? [])])],
    feats: feats.map((f) => f.id),
    raceName: [race?.name, raceOf(s).sub?.id !== 'padrao' ? raceOf(s).sub?.name : null].filter(Boolean).join(' · '),
    // sentidos da raça (Visão no Escuro 18 m, Superior 36 m...); humanos ficam com visão normal
    senses: darkvision(s) ? { darkvision: darkvision(s) } : {},
    raceId: s.race,
    creatureType: race?.creatureType,
    darkGift: s.darkGift,
    resist: resistancesOf(s).length ? resistancesOf(s) : undefined,
    freeSpells: once.length ? Object.fromEntries(once.map((id) => [id, 1])) : undefined,
    spellStats: (() => {
      if (!own.length) return undefined;
      const pb = profBonus(s.level);
      return Object.fromEntries(own.map((x) => [x.spell, { ability: x.ability, dc: 8 + pb + mod(abilities[x.ability]), attack: pb + mod(abilities[x.ability]) }]));
    })(),
    fearSeeds: s.fearSeeds?.length ? [...s.fearSeeds] : undefined,
    spellcasting: main || racialSpells(s).length || s.raceCantrip || own.length || grantedCantrips(s).length
      ? {
          ability: main?.sc.ability ?? 'cha',
          dc: main ? spellDc(s, main.e) : 8 + profBonus(s.level) + mod(abilities.cha),
          attack: main ? spellAttack(s, main.e) : profBonus(s.level) + mod(abilities.cha),
          slots,
          used: slots.map(() => 0),
          pactSlots: pact.length ? pact : undefined,
          pactUsed: pact.length ? pact.map(() => 0) : undefined,
          sources: casters.map(({ e, sc }) => ({ className: DND_CLASS[e.classId]?.name ?? e.classId, ability: sc.ability, dc: spellDc(s, e), attack: spellAttack(s, e) })),
          cantrips: [...new Set([...s.classes.flatMap((e) => s.cantrips[e.classId] ?? []), ...(s.raceCantrip ? [s.raceCantrip] : []), ...grantedCantrips(s).map((x) => x.spell), ...gifts.cantrips])],
          spells: [...new Set([...s.classes.flatMap((e) => s.spells[e.classId] ?? []), ...grantedSpells(s), ...s.arcanum, ...gifts.spells])],
        }
      : undefined,
  };
}

/** Ficha nova com valores padrão. */
export function blankSheet(): CharacterSheet {
  return {
    version: 2,
    id: 'ch-' + crypto.randomUUID().slice(0, 12),
    name: '',
    race: 'human',
    subrace: 'padrao',
    classes: [{ classId: 'fighter', level: 1 }],
    classId: 'fighter',
    level: 1,
    xp: 0,
    background: 'soldier',
    alignment: 'Neutro',
    method: 'standard',
    base: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
    asiPicks: [],
    asis: {},
    skills: [],
    expertise: [],
    choices: {},
    cantrips: {},
    spells: {},
    arcanum: [],
    equipPicks: [],
    wildcards: {},
    languages: ['Comum'],
    look: { skin: '#c8a27e', hair: '#2b1d14' },
    createdAt: Date.now(),
  };
}
