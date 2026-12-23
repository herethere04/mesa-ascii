import type { Abilities, Ability, BodyKind, Skill } from '../types';

// Esquema dos dados de regras de D&D 5e (Livro do Jogador 2014, em português).
// Os textos (desc) são resumos próprios, curtos: não copiar o texto dos livros.
// Os números (dados, CD, níveis, alcances) seguem as regras do livro.

/** Um traço, característica ou habilidade com nome e resumo. */
export interface Trait {
  name: string;
  desc: string;
}

// ------------------------------------------------------------------ raças

export interface Subrace {
  id: string;
  name: string;
  desc?: string;
  asi: Partial<Abilities>;
  traits: Trait[];
  /** true no humano variante: ignora o aumento de atributo da raça base. */
  replacesBaseAsi?: boolean;
  /** Ex.: humano variante (+1 em dois atributos à escolha). */
  asiChoice?: { count: number; amount: number; exclude?: Ability[]; flex?: boolean };
  speed?: number;
  darkvision?: number;
  skills?: Skill[];
  skillChoice?: { count: number; from?: Skill[] };
  weaponProfs?: string[];
  armorProfs?: string[];
  toolChoice?: string[];
  extraLanguages?: number;
  /** PV extras por nível (anão da colina: 1). */
  hpPerLevel?: number;
  /** Truque à escolha de uma lista de classe (alto elfo: 'wizard'). */
  cantripChoiceFrom?: string;
  /** Magias concedidas pela raça: truques fixos e magias liberadas em certos níveis. */
  spells?: { level: number; spell: string; ability: Ability }[];
  /** Escolhe um talento no 1º nível (humano variante). */
  feat?: boolean;
  /** Resistências a dano da sub-raça. */
  resist?: string[];
  /** Draconato: tipo de dano da ancestralidade e forma do sopro. */
  breath?: { damageType: string; area: string; save: Ability };
}

export interface RaceDef {
  id: string;
  name: string;
  desc: string;
  size: 'Pequeno' | 'Médio';
  speed: number; // pés
  darkvision: number; // pés (0 = não tem)
  asi: Partial<Abilities>;
  /** flex: o mesmo atributo pode ser escolhido duas vezes (+2/+1 ou +1/+1/+1). */
  asiChoice?: { count: number; amount: number; exclude?: Ability[]; flex?: boolean };
  languages: string[];
  extraLanguages?: number;
  skills?: Skill[];
  skillChoice?: { count: number; from?: Skill[] };
  weaponProfs?: string[];
  armorProfs?: string[];
  toolChoice?: string[];
  hpPerLevel?: number;
  traits: Trait[];
  /** Rótulo da escolha de sub-raça ("Sub-raça", "Ancestral Dracônico"...). */
  subraceLabel?: string;
  subraces?: Subrace[];
  spells?: { level: number; spell: string; ability: Ability }[];
  look: { body: BodyKind; scale: number; skins: string[]; hairs: string[] };
  /** Linhagem de Ravenloft: substitui a raça (aumento +2/+1 ou +1/+1/+1, tamanho e atributo de conjuração à escolha). */
  lineage?: boolean;
  /** Tipo de criatura quando não é Humanoide (Hexblood: Fada). */
  creatureType?: string;
  /** Resistências a dano (Reborn: veneno). */
  resist?: string[];
  /** Magias de graça uma vez por descanso longo (sem gastar espaço). */
  freeSpells?: { level: number; spell: string }[];
  /** Livro de origem (para separar o conteúdo de Ravenloft). */
  source?: string;
}

// ------------------------------------------------------------------ classes

export interface ClassFeature {
  level: number;
  name: string;
  desc: string;
  /** asi = Incremento no Valor de Habilidade; subclass = ganha característica da subclasse. */
  kind?: 'feature' | 'asi' | 'subclass';
}

export interface Subclass {
  id: string;
  name: string;
  desc: string;
  features: ClassFeature[];
  /** Cavaleiro Arcano / Trapaceiro Arcano: conjuração de 1/3. */
  spellcasting?: SpellcastingDef;
  /** Magias sempre preparadas/conhecidas por nível de classe (domínios, juramentos, patronos). */
  bonusSpells?: { level: number; spells: string[] }[];
  /** Truques ganhos de graça (não contam no total), por nível de classe. */
  bonusCantrips?: { level: number; spells: string[] }[];
  /** Resistências a dano ganhas num nível de classe. */
  resist?: { level: number; types: string[] }[];
  /** Livro de origem / subclasse da mesa. */
  source?: string;
}

export interface SpellcastingDef {
  ability: Ability;
  /** known: aprende um número fixo (bardo, feiticeiro, patrulheiro, bruxo); prepared: prepara nível + mod (clérigo, druida, mago, paladino). */
  kind: 'known' | 'prepared';
  progression: 'full' | 'half' | 'third' | 'pact';
  /** Truques conhecidos por nível de classe (20 posições, índice 0 = nível 1). */
  cantrips: number[];
  /** Magias conhecidas por nível (20 posições), só para kind 'known'. */
  known?: number[];
  /** Lista de magias usada (id de classe; o Trapaceiro usa 'wizard'). */
  list: string;
  /** Escolas exigidas na maioria das escolhas (Cavaleiro Arcano / Trapaceiro Arcano). */
  schools?: string[];
  ritual?: boolean;
  /** Mago: magias no grimório no 1º nível (6) e por nível depois (2). */
  spellbook?: { start: number; perLevel: number };
  focus?: string;
}

/** Uma escolha de equipamento inicial: o jogador fica com UMA das opções. */
export interface EquipChoice {
  options: { label: string; items: [string, number][] }[];
}

/**
 * Escolha feita ao ganhar um nível. kind 'trait': escolher `count` opções da lista
 * (estilo de luta, inimigo favorito, metamágica, invocações...). kind 'expertise': escolher
 * `count` perícias já proficientes para dobrar a proficiência (options fica vazio).
 */
export interface ClassChoice {
  level: number;
  label: string;
  count: number;
  kind?: 'trait' | 'expertise';
  options: Trait[];
}

/** Coluna extra da tabela da classe (Fúrias, Artes Marciais, Ataque Furtivo...). 20 valores. */
export interface ClassColumn {
  label: string;
  values: (string | number)[];
}

export interface ClassDefFull {
  id: string;
  name: string;
  desc: string;
  hitDie: number;
  primary: Ability[];
  saves: Ability[];
  armor: string[];
  weapons: string[];
  tools: string[];
  skillChoice: { count: number; from: Skill[] | 'any' };
  /** Itens que todos da classe recebem. */
  equipment: [string, number][];
  equipmentChoices: EquipChoice[];
  /** Todas as características de classe do 1º ao 20º nível (inclui os 'asi' e os marcos de subclasse). */
  features: ClassFeature[];
  subclassLevel: number;
  subclassLabel: string;
  subclasses: Subclass[];
  spellcasting?: SpellcastingDef;
  columns?: ClassColumn[];
  /** Escolhas extras de 1º nível: estilos de luta, inimigo favorito, terreno favorito... */
  choices?: ClassChoice[];
  /** Defesa sem armadura: CA = 10 + Des + atributo (bárbaro: con; monge: wis). */
  unarmored?: Ability;
  /** Atributos sugeridos para o arranjo padrão (15,14,13,12,10,8) nesta ordem. */
  suggested: Ability[];
}

// ------------------------------------------------------------------ antecedentes

export interface BackgroundDef {
  id: string;
  name: string;
  desc: string;
  skills: Skill[];
  tools: string[];
  languages: number;
  equipment: [string, number][];
  gold: number;
  feature: Trait;
  /** Perícias à escolha (Assombrado: 2 entre Arcanismo, Investigação, Religião e Sobrevivência). */
  skillChoice?: { count: number; from: Skill[] };
  /** Observação sobre os idiomas (ex.: um deles exótico). */
  languageNote?: string;
  source?: string;
  /** Tabela própria do antecedente (Evento Aterrador, Primeiro Caso). */
  table?: { label: string; entries: string[] };
}

// ------------------------------------------------------------------ talentos

export interface FeatDef {
  id: string;
  name: string;
  desc: string;
  prereq?: string;
  /** Aumento de atributo do talento (+1 em um dos atributos listados). */
  asi?: { amount: number; from: Ability[] };
}

// ------------------------------------------------------------------ magias

export type School = 'abjuração' | 'adivinhação' | 'conjuração' | 'encantamento' | 'evocação' | 'ilusão' | 'necromancia' | 'transmutação';

export interface SpellDef {
  id: string;
  name: string;
  level: number; // 0 = truque
  school: School;
  ritual?: boolean;
  concentration?: boolean;
  castingTime: string;
  range: string;
  components: string;
  duration: string;
  /** Ids de classe que têm a magia na lista. */
  classes: string[];
  desc: string;
  higher?: string;
  // dados para o jogo usar em combate (quando houver)
  attack?: 'melee' | 'ranged';
  save?: Ability;
  damage?: string;
  damageType?: string;
  heal?: string;
  /** Alcance em quadrados de 1,5 m (0 = toque/pessoal). */
  rangeSq?: number;
  area?: string;
}
