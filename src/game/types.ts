import type { MonsterDef } from './dnd/monstros';
import type { LightId, Senses } from './vision';

// Tipos centrais do estado do jogo. Tudo aqui é serializável em JSON:
// o "save" é literalmente este objeto gravado em disco.

export type Ability = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';
export type Abilities = Record<Ability, number>;

export type Skill =
  | 'acrobatics' | 'animal' | 'arcana' | 'athletics' | 'deception' | 'history'
  | 'insight' | 'intimidation' | 'investigation' | 'medicine' | 'nature'
  | 'perception' | 'performance' | 'persuasion' | 'religion' | 'sleight'
  | 'stealth' | 'survival';

export type Slot = 'head' | 'chest' | 'hands' | 'legs' | 'feet' | 'mainHand' | 'offHand' | 'neck';
export const SLOTS: Slot[] = ['head', 'neck', 'chest', 'hands', 'legs', 'feet', 'mainHand', 'offHand'];

/** Material visual: decide quais caracteres ASCII desenham a peça. */
export type LookMaterial =
  | 'cloth' | 'leather' | 'chain' | 'plate' | 'bone' | 'wood' | 'gold' | 'fur' | 'skin' | 'fire' | 'steel';

export type ItemType = 'weapon' | 'armor' | 'shield' | 'helm' | 'gloves' | 'boots' | 'amulet'
  | 'food' | 'potion' | 'treasure' | 'misc' | 'ammo';

export interface ItemDef {
  id: string;
  name: string;
  type: ItemType;
  slot?: Slot;
  desc: string;
  weight: number; // libras
  value: number;  // peças de ouro
  icon: string;   // glifo de roguelike
  // armas
  damage?: string;
  damageType?: string;
  props?: ('finesse' | 'light' | 'heavy' | 'twoHanded' | 'ranged' | 'thrown' | 'reach' | 'versatile')[];
  range?: number; // em quadrados (alcance normal)
  // armaduras
  armor?: { base: number; dexMax: number | null; kind: 'light' | 'medium' | 'heavy' | 'shield' };
  // consumíveis
  heal?: string;
  // visual
  look?: { material: LookMaterial; color: string; shape?: string };
}

export interface ItemInstance {
  uid: string;
  itemId: string;
  qty: number;
}

export type BodyKind = 'human' | 'elf' | 'dwarf' | 'goblin' | 'orc' | 'skeleton' | 'spider' | 'wolf';

export interface Look {
  body: BodyKind;
  skin: string;
  hair: string;
  scale: number;
}

export interface Creature {
  id: string;
  name: string;
  kind: 'pc' | 'npc';
  ownerKey?: string; // chave do jogador dono (PCs)
  className?: string;
  templateId?: string;
  level: number;
  look: Look;
  abilities: Abilities;
  prof: number; // bônus de proficiência
  skills: Skill[];
  hp: number;
  maxHp: number;
  naturalAc?: number; // monstros
  /** CA fixa do bloco de estatísticas (criaturas do bestiário). */
  fixedAc?: number;
  speed: number; // em pés (30 = 6 quadrados)
  equipment: Partial<Record<Slot, ItemInstance | null>>;
  inventory: ItemInstance[];
  gold: number;
  sceneId: string;
  x: number;
  y: number;
  facing: number; // radianos
  hostile: boolean;
  boss?: boolean;
  dead?: boolean;
  conditions: string[];
  notes?: string;
  // ---- vindos da ficha de personagem (D&D 5e) ----
  /** Perícias com proficiência dobrada (Especialização). */
  expertise?: Skill[];
  /** Testes de resistência com proficiência. */
  saves?: Ability[];
  /** Defesa sem armadura: CA = 10 + Des + este atributo (bárbaro: con, monge: wis). */
  unarmored?: Ability;
  /** Ficha de origem (biblioteca do jogador). */
  sheetId?: string;
  raceName?: string;
  /** Cópia do bloco de estatísticas (criaturas do bestiário): ataques, características, resistências. */
  stat?: MonsterDef;
  /** Sentidos especiais em pés (visão no escuro da raça, percepção às cegas...). Sem isso, vale `sensesOf`. */
  senses?: Senses;
  /** Fonte de luz acesa que a criatura carrega (tocha, lanterna, magia Luz...). */
  light?: LightId;
  spellcasting?: {
    ability: Ability;
    dc: number;
    attack: number;
    /** Espaços por nível de magia (índice 0 = 1º nível). */
    slots: number[];
    used: number[];
    /** Magia de Pacto do bruxo: espaços separados, recuperados em descanso curto. */
    pactSlots?: number[];
    pactUsed?: number[];
    /** CD e ataque de cada classe conjuradora (multiclasse). */
    sources?: { className: string; ability: Ability; dc: number; attack: number }[];
    cantrips: string[];
    spells: string[];
  };
  /** Classes e níveis (para características como Retomar o Fôlego e Ação Ardilosa). */
  classes?: { id: string; level: number; sub?: string }[];
  /** Estilos de Luta escolhidos (Defesa, Arquearia, Duelismo, Combate com Duas Armas...). */
  styles?: string[];
  /** Usos gastos de recursos que voltam no descanso (ex.: secondWind). */
  used?: Record<string, number>;
  /** Magia de concentração ativa (id). */
  concentration?: string;
  /** Efeitos ativos na criatura (Escudo da Fé +2 CA, Bênção, marca do Raio Guiador...). */
  effects?: Effect[];
}

export interface Effect {
  /** Id da magia (ou da ação, ex.: 'dodge'). */
  spell: string;
  name: string;
  /** Quem causou o efeito (acaba com a concentração dele). */
  by: string;
  /** Bônus na CA. */
  ac?: number;
  /** +1d4 (Bênção) ou −1d4 (Perdição) em ataques e testes de resistência. */
  d4?: 1 | -1;
  /** PV máximos extras (Ajuda). */
  hp?: number;
  /** Condição mostrada na criatura enquanto o efeito dura. */
  cond?: string;
  /** O próximo ataque contra a criatura tem vantagem (e gasta o efeito). */
  adv?: boolean;
  /** Ataques contra a criatura têm desvantagem (Esquivar). */
  dodge?: boolean;
  /** Depende da concentração de `by`. */
  conc?: boolean;
  /** Acaba no começo do próximo turno de `by`. */
  ttlStart?: boolean;
  /** Acaba depois de N finais de turno de `by`. */
  ttlEnds?: number;
}

export type TileCode = 'g' | 'd' | 's' | 'w' | '#' | 'b' | ' ';
// g grama, d terra, s piso de pedra, w água, # parede, b ponte/madeira, ' ' vazio

export type PropKind = 'tree' | 'cypress' | 'rock' | 'torch' | 'pillar' | 'tower' | 'ruin' | 'brazier' | 'stairs'
  | 'deadtree' | 'grave' | 'bones' | 'banner';

export interface Prop {
  id: string;
  kind: PropKind;
  x: number;
  y: number;
  rot: number;
  scale?: number;
}

export interface Container {
  id: string;
  name: string;
  kind: 'chest' | 'corpse' | 'sack';
  sceneId: string;
  x: number;
  y: number;
  rot: number;
  items: ItemInstance[];
  gold: number;
  open: boolean;
  locked?: boolean;
}

export interface SceneData {
  id: string;
  name: string;
  w: number;
  h: number;
  tiles: string; // w*h caracteres TileCode
  props: Prop[];
  ambient: 'night' | 'dusk' | 'day' | 'dungeon';
  /** Noite de lua cheia brilhante: penumbra em vez de escuridão. */
  moonlight?: boolean;
  weather: 'clear' | 'rain';
  spawn: { x: number; y: number };
  /** Posição do lugar no mapa da campanha (0..1); se faltar, o menu distribui sozinho. */
  mapPos?: { x: number; y: number };
}

export interface Combatant {
  creatureId: string;
  initiative: number;
  roll: number;
  /** Já usou a reação desde o começo do próprio turno (ataque de oportunidade). */
  reactionUsed?: boolean;
}

export interface CombatState {
  round: number;
  turn: number; // índice em order
  order: Combatant[];
  movedSquares: number; // gasto pelo combatente atual (em pés)
  actionUsed: boolean;
  bonusUsed: boolean;
  /** Ataques que ainda restam da ação de Ataque (Ataque Extra). */
  attacksLeft?: number;
  /** Atacou com arma corpo a corpo leve neste turno (libera o ataque da outra mão). */
  lightAttack?: boolean;
  /** Pés extras de Disparada neste turno. */
  dashFeet?: number;
  /** Magia com ação bônus conjurada neste turno (só truque de 1 ação depois). */
  bonusSpell?: boolean;
  /** Magia de 1º nível ou mais conjurada com a ação (impede magia de ação bônus). */
  leveledSpell?: boolean;
  /** Usou Desengajar: o movimento deste turno não provoca ataques de oportunidade. */
  disengaged?: boolean;
}

export interface Rules {
  diagonal: '5-5-5' | '5-10-5';
  crit: 'doubleDice' | 'maxPlusRoll';
  initiativeTies: 'dex' | 'random';
  groupNpcInitiative: boolean;
  npcDieAtZero: boolean;
  corpsesLootable: boolean;
  steal: {
    dc: 'passivePerception' | 'contest';
    maxWeight: number;
    allowEquipped: boolean;
    equippedDisadvantage: boolean;
    quietFailMargin: number; // falhou por até N: alvo NÃO percebe
    thiefKnowsIfNoticed: boolean;
    costsActionInCombat: boolean;
  };
  freeMoveOutOfCombat: boolean; // se true, jogadores andam livremente fora de combate
  foodHeals: boolean;
  /** Beber poção: ação bônus (SRD 5.2, padrão) ou ação (Livro do Jogador 2014). */
  potion?: 'bonus' | 'action';
  /** Sair do alcance de um inimigo provoca ataque de oportunidade (padrão: sim). */
  opportunityAttacks?: boolean;
}

export interface LogEntry {
  id: number;
  t: number;
  kind: 'chat' | 'roll' | 'system' | 'combat' | 'dm' | 'secret';
  text: string;
  who?: string;
  to?: 'dm' | string; // se definido, só o mestre ou um jogador vê
}

export interface Decision {
  id: string;
  kind: 'theftNoticed';
  text: string;
  thiefId: string;
  victimId: string;
}

export interface PlayerInfo {
  key: string;
  name: string;
  online: boolean;
}

export interface GameState {
  version: 1;
  rev: number;
  campaign: { id: string; name: string; createdAt: number; updatedAt: number };
  rules: Rules;
  scenes: Record<string, SceneData>;
  activeSceneId: string;
  creatures: Record<string, Creature>;
  containers: Record<string, Container>;
  players: Record<string, PlayerInfo>;
  /** Movimento liberado pelo mestre fora de combate, por criatura. */
  canMove: Record<string, boolean>;
  combat: CombatState | null;
  log: LogEntry[];
  decisions: Decision[];
  nextLogId: number;
}

/** Ações que jogadores e mestre pedem ao anfitrião (o mestre). */
/** Com o que atacar: mão direita, esquerda, arremessar a arma da direita ou o ataque N do bloco. */
export type AttackKey = 'main' | 'off' | 'thrown' | number;

export type Intent =
  | { t: 'move'; id: string; x: number; y: number; force?: boolean }
  | { t: 'attack'; id: string; target: string; weapon?: AttackKey; reaction?: boolean }
  | { t: 'steal'; id: string; target: string; itemUid: string | 'random' }
  | { t: 'openContainer'; id: string; container: string }
  | { t: 'takeFromContainer'; id: string; container: string; itemUid: string | 'gold' | 'all' }
  | { t: 'equip'; id: string; itemUid: string; slot?: 'mainHand' | 'offHand' }
  | { t: 'swapHands'; id: string }
  | { t: 'cast'; id: string; spell: string; targets?: string[]; level?: number }
  | { t: 'act'; id: string; act: 'dash' | 'disengage' | 'dodge' | 'hide' | 'secondWind'; bonus?: boolean }
  | { t: 'unequip'; id: string; slot: Slot }
  | { t: 'useItem'; id: string; itemUid: string }
  | { t: 'dropItem'; id: string; itemUid: string }
  | { t: 'endTurn'; id: string }
  | { t: 'light'; id: string; source: LightId | null }
  | { t: 'chat'; text: string }
  | { t: 'roll'; expr: string; label?: string; secret?: boolean }
  // somente mestre
  | { t: 'dm.setCanMove'; id: string; allowed: boolean }
  | { t: 'dm.setCanMoveAll'; allowed: boolean }
  | { t: 'dm.startCombat'; ids: string[] }
  | { t: 'dm.addToCombat'; id: string }
  | { t: 'dm.nextTurn' }
  | { t: 'dm.endCombat' }
  | { t: 'dm.spawn'; templateId: string; x: number; y: number; sceneId?: string; monster?: MonsterDef }
  | { t: 'dm.updateCreature'; id: string; patch: Partial<Creature> }
  | { t: 'dm.removeCreature'; id: string }
  | { t: 'dm.giveItem'; id: string; itemId: string; qty?: number }
  | { t: 'dm.paint'; cells: { x: number; y: number }[]; tile: TileCode }
  | { t: 'dm.placeProp'; kind: PropKind; x: number; y: number }
  | { t: 'dm.removeAt'; x: number; y: number }
  | { t: 'dm.placeChest'; x: number; y: number }
  | { t: 'dm.addItemToContainer'; container: string; itemId: string }
  | { t: 'dm.setScene'; sceneId: string; movePlayers: boolean }
  | { t: 'dm.newScene'; name: string; w: number; h: number; base: TileCode; ambient: SceneData['ambient'] }
  | { t: 'dm.setWeather'; weather: SceneData['weather'] }
  | { t: 'dm.setAmbient'; ambient: SceneData['ambient'] }
  | { t: 'dm.setMoonlight'; on: boolean }
  | { t: 'dm.setRules'; rules: Rules }
  | { t: 'dm.resolveDecision'; id: string; action: 'combat' | 'ignore' }
  | { t: 'dm.heal'; id: string; amount: number }
  | { t: 'dm.assign'; id: string; ownerKey: string | null }
  | { t: 'dm.rest'; ids: string[]; kind: 'short' | 'long' };
