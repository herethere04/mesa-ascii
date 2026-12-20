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

export type Slot = 'head' | 'chest' | 'hands' | 'legs' | 'feet' | 'mainHand' | 'offHand' | 'neck'
  | 'ring1' | 'ring2' | 'cloak' | 'belt';
export const SLOTS: Slot[] = ['head', 'neck', 'chest', 'hands', 'legs', 'feet', 'mainHand', 'offHand', 'ring1', 'ring2', 'cloak', 'belt'];

/** Material visual da peça (cor, textura, brilho metálico). */
export type LookMaterial =
  | 'cloth' | 'leather' | 'chain' | 'plate' | 'bone' | 'wood' | 'gold' | 'fur' | 'skin' | 'fire' | 'steel';

export type ItemType = 'weapon' | 'armor' | 'shield' | 'helm' | 'gloves' | 'boots' | 'amulet'
  | 'food' | 'potion' | 'treasure' | 'misc' | 'ammo' | 'ring' | 'cloak' | 'belt' | 'wondrous';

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
  /** Empunhar exige os dois espaços de mão vazios, sem troca automática. */
  requiresFreeHands?: boolean;
  props?: ('finesse' | 'light' | 'heavy' | 'twoHanded' | 'ranged' | 'thrown' | 'reach' | 'versatile')[];
  range?: number; // em quadrados (alcance normal)
  // armaduras
  armor?: { base: number; dexMax: number | null; kind: 'light' | 'medium' | 'heavy' | 'shield' };
  // itens mágicos
  /** +N para acertar e no dano (armas) ou na CA (armaduras e escudos). */
  bonus?: number;
  /** Dano extra ao acertar; `vs` limita a mortos-vivos (e ínferos). */
  extraDamage?: { dice: string; type: string; vs?: 'undead' | 'undeadFiend' };
  /** Troca o tipo de dano da arma (Espada Solar: radiante). */
  damageAs?: string;
  rarity?: 'comum' | 'incomum' | 'rara' | 'muito rara' | 'lendária' | 'artefato';
  /** Exige sintonização (texto: "por um clérigo ou paladino bom"). */
  attune?: string | true;
  /** +N na CA vindo de um item que não é armadura (Anel e Capa de Proteção). */
  acBonus?: number;
  /** +N em todos os testes de resistência. */
  saveBonus?: number;
  /** Fixa o valor de atributos (Manoplas de Poder do Ogro: For 19); não abaixa quem já tem mais. */
  setScore?: Partial<Abilities>;
  /** Resistência a tipos de dano enquanto vestido. */
  resist?: string[];
  /** Efeito que o mestre narra (não calculado pelo jogo), mostrado no cartão do item. */
  power?: string;
  /** Prateada: vence a resistência de licantropos e afins. */
  silvered?: boolean;
  /** Moeda padrão (sigla: pc, pp, pe, po, pl); `value` é quanto uma vale em po. Dada pelo mestre, vai para a bolsa. */
  coin?: string;
  /** PV temporários ao derrubar alguém (Lança Sanguinária). */
  killTempHp?: string;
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
  model?: import('./visuals').CharacterVisualId;
  skin: string;
  hair: string;
  scale: number;
  /** Foto do retrato no HUD (imagem do jogador, recortada; data URL webp 256 px). Sem ela, o retrato vem do modelo 3D. */
  photo?: string;
}

export interface Creature {
  id: string;
  name: string;
  kind: 'pc' | 'npc';
  ownerKey?: string; // chave do jogador dono (PCs)
  /** CA já revelada aos jogadores (um ataque alcançou a CA desta criatura). */
  acKnown?: boolean;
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
  /** Proficiências com armas da ficha ("armas simples", "espadas curtas"...). Sem a lista, vale proficiente em tudo. */
  weaponProfs?: string[];
  /** Talentos da ficha (ids de FEAT: dual_wielder...). */
  feats?: string[];
  /** Usos gastos de recursos que voltam no descanso (ex.: secondWind). */
  used?: Record<string, number>;
  /** Magia de concentração ativa (id). */
  concentration?: string;
  /** Efeitos ativos na criatura (Escudo da Fé +2 CA, Bênção, marca do Raio Guiador...). */
  effects?: Effect[];
  /** Salvaguardas contra a morte enquanto está caído a 0 PV (só vale com hp ≤ 0 e inconsciente). */
  deathSaves?: { ok: number; fail: number; stable?: boolean };
  /** Pontos de vida temporários (somem primeiro quando leva dano; não se somam). */
  tempHp?: number;
  /** Magia ou efeito (id em `effects`) que deu os PV temporários: eles somem quando o efeito acaba. */
  tempBy?: string;
  /** Raça ou linhagem da ficha (dhampir tem a Mordida Vampírica). */
  raceId?: string;
  /** Tipo de criatura quando não é Humanoide (Hexblood: Fada). */
  creatureType?: string;
  /** Dom Sombrio (Ravenloft). */
  darkGift?: string;
  /** Resistências a dano de PJs (raça, subclasse). */
  resist?: string[];
  /** Magias de graça por descanso longo (id → usos). */
  freeSpells?: Record<string, number>;
  /** CD/ataque próprios de algumas magias (linhagem e Dom Sombrio usam outro atributo). */
  spellStats?: Record<string, { ability: Ability; dc: number; attack: number }>;
  /** Pontuação de Estresse: penalidade em ataques, testes e resistências. */
  stress?: number;
  /** Maldições persistentes (não somem no descanso). */
  curses?: { name: string; burden: string; resolution?: string }[];
  /** Sementes de Medo. */
  fearSeeds?: string[];
  /** Níveis de exaustão (0 a 6). */
  exhaustion?: number;
  /** Está dentro da névoa mortal (marcado pelo mestre). */
  inMist?: boolean;
  /** Itens mágicos sintonizados (uids, no máximo 3). */
  attuned?: string[];
  /** Sintonização em andamento (ou desfazendo, se `end`): começo e duração em ms reais. */
  attuning?: { uid: string; start: number; need: number; end?: boolean };
  /** Bárbaro Totêmico que escolheu o Urso no Aspecto da Besta (carga dobrada). */
  bearAspect?: boolean;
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
  /** Acaba depois de N finais de turno da própria criatura que tem o efeito. */
  ttlOwnEnds?: number;
  /** Deslocamento extra em pés (Cavalo, Rainha). */
  speed?: number;
  /** Resistência a esses tipos de dano enquanto durar (Pele de Pedra, Proteção contra Lâminas). */
  resist?: string[];
  /** Deslocamento zero enquanto durar (Imobilização). */
  stuck?: boolean;
  /** Pode usar Desengajar com a ação bônus. */
  bonusDisengage?: boolean;
  /** Dano extra no primeiro acerto de cada turno da criatura (Bispo 1d4, Rainha 1d6). */
  firstHit?: string;
  /** Vantagem no primeiro ataque de cada turno (especial do Bispo). */
  firstAdv?: boolean;
  /** Desvantagem no próximo ataque (gasta o efeito). */
  disNext?: boolean;
  /** Não pode atacar esta criatura (Intimidação). */
  noAttack?: string;
  /** Bônus na próxima jogada de ataque (fortalecimento da Mordida Vampírica). */
  nextBonus?: number;
  /** Forma do Pavor (bruxo do Morto-vivo): amedronta ao acertar, uma vez por turno. */
  dread?: boolean;
  usedTurn?: string;
  /** Aspecto Terrível: CD do teste repetido no fim do turno, longe do paladino (`by`). */
  aspect?: number;
  /** Controlar Mortos-Vivos: a criatura obedece a `by` (o jogador dele a comanda no turno dela). */
  control?: boolean;
  /** Lado original da criatura controlada, para voltar quando o controle acabar. */
  wasHostile?: boolean;
  /** Peça de xadrez da Promoção (Mestre do Tabuleiro). */
  piece?: 'rook' | 'knight' | 'bishop' | 'queen';
  /** Benefício especial da peça (na Rainha, o da peça escolhida). */
  special?: 'rook' | 'knight' | 'bishop';
  /** Salto especial disponível: em L (Cavalo) ou até 3 m (Rainha). */
  jump?: 'knight' | 'near';
  jumped?: boolean;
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
  /** Ataques feitos e se já houve acerto neste turno (Bispo: primeiro ataque/acerto). */
  attacksMade?: number;
  firstHitDone?: boolean;
  /** Mestre de Armas Grandes: crítico ou derrubada liberou um ataque como ação bônus. */
  cleave?: boolean;
}

export interface Rules {
  diagonal: '5-5-5' | '5-10-5';
  /** `maxPlusRoll`: máximo dos dados + rolagem (padrão); `double`: dados em dobro (regra da casa). */
  crit: 'maxPlusRoll' | 'double';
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
  /** Dois ou mais adversários em volta do alvo: quem ataca corpo a corpo colado nele tem vantagem (padrão: ligado). */
  flanking?: boolean;
  /** Campanha gótica: magias não tiram ninguém do domínio (viagem planar, banimento... falham). */
  domainMagic?: boolean;
  /** Toque da Morte banido (Dom Sombrio). */
  banTouchOfDeath?: boolean;
  /** Estresse: a pontuação vira penalidade em ataques, testes e resistências. */
  stress?: boolean;
  /** Névoa mortal: quem começa o turno nela testa Constituição CD 20 ou ganha exaustão. */
  deadlyMist?: boolean;
  /** Carga: 'off' ignora; 'basic' (livro) só limita acima da capacidade; 'variant' usa sobrecarga (−3 m) e sobrecarga pesada (−6 m e desvantagem). */
  encumbrance?: 'off' | 'basic' | 'variant';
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
export type AttackKey = 'main' | 'off' | 'thrown' | 'bite' | number;

export type Intent =
  | { t: 'move'; id: string; x: number; y: number; force?: boolean }
  | { t: 'attack'; id: string; target: string; weapon?: AttackKey; reaction?: boolean; empower?: 'heal' | 'boost'; /** Destruição Divina: nível do espaço gasto se acertar. */ smite?: number; /** Mestre de Armas Grandes: −5/+10. */ power?: boolean; /** Ataque bônus do Mestre de Armas Grandes. */ cleave?: boolean }
  | { t: 'steal'; id: string; target: string; itemUid: string | 'random' }
  | { t: 'openContainer'; id: string; container: string }
  | { t: 'takeFromContainer'; id: string; container: string; itemUid: string | 'gold' | 'all' }
  | { t: 'equip'; id: string; itemUid: string; slot?: Slot }
  | { t: 'attune'; id: string; itemUid: string }
  | { t: 'unattune'; id: string; itemUid: string }
  | { t: 'attuneCancel'; id: string }
  | { t: 'attuneDone'; id: string }
  | { t: 'swapHands'; id: string }
  | { t: 'cast'; id: string; spell: string; targets?: string[]; level?: number; cell?: { x: number; y: number } }
  | { t: 'act'; id: string; act: 'dash' | 'disengage' | 'dodge' | 'hide' | 'secondWind' | 'dread' | 'aspect' | 'control'; bonus?: boolean; target?: string }
  | { t: 'promote'; id: string; target: string; piece: 'rook' | 'knight' | 'bishop' | 'queen'; special?: 'rook' | 'knight' | 'bishop'; checkmate?: boolean }
  | { t: 'unpromote'; id: string; target: string }
  | { t: 'leap'; id: string; x: number; y: number; kind: 'king' | 'piece' }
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
  | { t: 'dm.addItemToContainer'; container: string; itemId: string; qty?: number }
  | { t: 'dm.setScene'; sceneId: string; movePlayers: boolean }
  | { t: 'dm.newScene'; name: string; w: number; h: number; base: TileCode; ambient: SceneData['ambient'] }
  | { t: 'dm.setWeather'; weather: SceneData['weather'] }
  | { t: 'dm.stress'; ids: string[]; delta: number }
  | { t: 'dm.fear'; ids: string[]; dc?: number }
  | { t: 'dm.mist'; ids: string[]; on: boolean }
  | { t: 'dm.exhaustion'; ids: string[]; delta: number }
  | { t: 'dm.curse'; id: string; curse?: { name: string; burden: string; resolution?: string }; remove?: number }
  | { t: 'dm.tarokka' }
  | { t: 'carryAspect'; id: string; on: boolean }
  | { t: 'dm.setAmbient'; ambient: SceneData['ambient'] }
  | { t: 'dm.setMoonlight'; on: boolean }
  | { t: 'dm.setRules'; rules: Rules }
  | { t: 'dm.resolveDecision'; id: string; action: 'combat' | 'ignore' }
  | { t: 'dm.heal'; id: string; amount: number }
  | { t: 'dm.assign'; id: string; ownerKey: string | null }
  | { t: 'dm.rest'; ids: string[]; kind: 'short' | 'long' };
