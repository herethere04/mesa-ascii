import { core, numbers } from '../../rust/core';
import type { Ability, Effect, Skill } from '../types';
import type { BackgroundDef, RaceDef, Trait } from './tipos';
import { HORROR_TRINKETS } from './ravenloft_bugigangas';

// Opções de personagem para a campanha de horror gótico (guia de Ravenloft de 2021 e a aventura de 2016).
// Tudo em resumo próprio: os números seguem os livros, os textos não.

const SRC_VR = 'Guia de Ravenloft';
const SRC_COS = 'Aventura gótica de 2016';

// ------------------------------------------------------------------ linhagens

const LEGADO: Trait = {
  name: 'Legado Ancestral',
  desc: 'Quem vira linhagem no meio da campanha pode manter as perícias e o deslocamento de escalada, voo ou natação da raça antiga (o mestre ajusta a ficha). Quem nasce assim, ou não mantém nada, ganha 2 perícias à escolha.',
};
const LIN_ASI: Trait = { name: 'Atributos', desc: '+2 em um atributo e +1 em outro, ou +1 em três diferentes. Substitui o aumento da raça antiga.' };
const TAMANHO = (id: string): RaceDef['subraces'] => [
  { id: 'medio', name: 'Médio', desc: 'Altura de um humano.', asi: {}, traits: [] },
  { id: 'pequeno', name: 'Pequeno', desc: 'Altura de um halfling ou gnomo.', asi: {}, traits: [{ name: 'Pequeno', desc: `${id}: armas pesadas dão desvantagem nos ataques.` }] },
];

export const LINEAGES: RaceDef[] = [
  {
    id: 'dhampir',
    name: 'Dhampir',
    desc: 'Linhagem: meio vivo, meio morto-vivo. Carrega uma fome sobrenatural que o liga à noite. Substitui a raça.',
    size: 'Médio',
    speed: 35,
    darkvision: 60,
    asi: {},
    asiChoice: { count: 3, amount: 1, flex: true },
    languages: ['Comum'],
    extraLanguages: 1,
    skillChoice: { count: 2 },
    lineage: true,
    source: SRC_VR,
    traits: [
      LIN_ASI,
      { name: 'Natureza Imortal', desc: 'Não precisa respirar.' },
      { name: 'Escalada de Aranha', desc: 'Deslocamento de escalada igual ao de caminhada. A partir do 3º nível, anda por paredes e de cabeça para baixo no teto, com as mãos livres.' },
      { name: 'Mordida Vampírica', desc: 'Arma natural: 1d4 perfurante usando Constituição (no ataque e no dano), com vantagem quando você está com metade dos PV ou menos. Ao acertar quem não é constructo nem morto-vivo, pode se fortalecer: recupera PV iguais ao dano, ou soma esse dano à sua próxima jogada de ataque ou teste. Fortalecimentos = bônus de proficiência por descanso longo.' },
      LEGADO,
      { name: 'Tamanho', desc: 'Médio ou Pequeno, à escolha.' },
    ],
    subraceLabel: 'Tamanho',
    subraces: TAMANHO('Dhampir'),
    look: { body: 'human', scale: 1, skins: ['#d9cfc6', '#c9bdb4', '#b8aaa0', '#a89890', '#e6ddd6'], hairs: ['#0d0b0b', '#2a1a1a', '#d8d4cf', '#4a1f22', '#1a1420'] },
  },
  {
    id: 'hexblood',
    name: 'Hexblood',
    desc: 'Linhagem: tocado pela magia de uma bruxa. Pode, um dia, completar a transformação. Tipo Fada, não Humanoide.',
    size: 'Médio',
    speed: 30,
    darkvision: 60,
    asi: {},
    asiChoice: { count: 3, amount: 1, flex: true },
    languages: ['Comum'],
    extraLanguages: 1,
    skillChoice: { count: 2 },
    lineage: true,
    creatureType: 'Fada',
    source: SRC_VR,
    freeSpells: [{ level: 1, spell: 'disguise_self' }, { level: 1, spell: 'hex' }],
    traits: [
      LIN_ASI,
      { name: 'Tipo de criatura', desc: 'Fada. Magias que só afetam humanoides não o afetam.' },
      { name: 'Ficha Estranha', desc: 'Ação bônus: arranca sem dor um fio de cabelo, unha ou dente e o encanta até o próximo descanso longo (uma vez por descanso longo). Com uma ação, manda a quem segura o objeto uma mensagem de até 25 palavras, a até 16 km; ou entra num transe de até 1 minuto vendo e ouvindo pelo objeto (fica cego e surdo para o próprio redor), e o objeto se desfaz ao fim.' },
      { name: 'Magia de Bruxa', desc: 'Conjura disfarçar-se e maldição (hex) uma vez cada por descanso longo sem gastar espaço; também com espaços, se tiver. Atributo de conjuração: Int, Sab ou Car (escolha na ficha).' },
      LEGADO,
      { name: 'Tamanho', desc: 'Médio ou Pequeno, à escolha.' },
    ],
    subraceLabel: 'Tamanho',
    subraces: TAMANHO('Hexblood'),
    look: { body: 'elf', scale: 1, skins: ['#8a9a7a', '#a8b090', '#7a6a8a', '#c0b8a8', '#6a8a7a'], hairs: ['#1a2a1a', '#3a1a3a', '#c8c0b0', '#2a3a20', '#5a3a2a'] },
  },
  {
    id: 'reborn',
    name: 'Reborn',
    desc: 'Linhagem: morreu e voltou, por magia, ciência ou maldição, e guarda pedaços de outras vidas.',
    size: 'Médio',
    speed: 30,
    darkvision: 0,
    asi: {},
    asiChoice: { count: 3, amount: 1, flex: true },
    languages: ['Comum'],
    extraLanguages: 1,
    skillChoice: { count: 2 },
    lineage: true,
    resist: ['veneno'],
    source: SRC_VR,
    traits: [
      LIN_ASI,
      { name: 'Natureza Imortal', desc: 'Vantagem em testes contra doença e contra ficar envenenado; resistência a veneno; vantagem em testes de morte. Não come, não bebe, não respira e não dorme (magia não o faz dormir). Faz o descanso longo em 4 horas, parado e consciente.' },
      { name: 'Conhecimento de Vida Passada', desc: 'Num teste de perícia, depois de ver o d20, soma 1d6. Usos = bônus de proficiência por descanso longo.' },
      LEGADO,
      { name: 'Tamanho', desc: 'Médio ou Pequeno, à escolha.' },
    ],
    subraceLabel: 'Tamanho',
    subraces: TAMANHO('Reborn'),
    look: { body: 'human', scale: 1, skins: ['#a8a090', '#9a9a8a', '#b8a898', '#8a8a7a', '#c8b8a8'], hairs: ['#2a2420', '#6a6058', '#1a1a1a', '#8a7a6a'] },
  },
];

export const LINEAGE_ABILITIES: Ability[] = ['int', 'wis', 'cha'];

// ------------------------------------------------------------------ dons sombrios

export interface GiftTableEntry { t: string; fx?: Partial<Effect> }
export interface DarkGiftDef {
  id: string;
  name: string;
  /** Nome no livro em inglês, para o mestre achar. */
  en: string;
  desc: string;
  traits: Trait[];
  skillChoice?: { count: number; from?: Skill[] };
  extraLanguages?: number;
  /** Truques ganhos (usam o atributo de conjuração escolhido). */
  cantrips?: string[];
  /** Magias de graça uma vez por descanso longo. */
  freeSpells?: string[];
  /** Tabela de sabor (rolar ou escolher). */
  flavor: { label: string; entries: string[] };
  extra?: { label: string; entries: string[] };
  /** Efeito disparado por um 1 natural no d20 (ataque, teste ou resistência); volta num descanso. */
  nat1?: { label: string; entries: GiftTableEntry[] };
}

export const DARK_GIFTS: DarkGiftDef[] = [
  {
    id: 'echoing_soul',
    name: 'Alma Ecoante',
    en: 'Echoing Soul',
    desc: 'Sua alma está presa a outra vida, outro tempo ou outro ser, e às vezes ecoa por cima da sua.',
    skillChoice: { count: 2 },
    extraLanguages: 1,
    traits: [
      { name: 'Proeza Canalizada', desc: 'Proficiência em 2 perícias à escolha.' },
      { name: 'Língua Inerente', desc: 'Fala mais 1 idioma.' },
      { name: 'Ecos Intrusivos', desc: 'Ao tirar 1 natural num ataque, teste ou resistência, role na tabela de ecos. Volta depois de um descanso curto ou longo.' },
    ],
    flavor: { label: 'Ecos da Alma (d6)', entries: [
      'sua alma está ligada a alguém em outro lugar ou plano', 'você reencarna toda vez que morre', 'sua consciência foi transplantada para este corpo',
      'você foi fundido a outro ser', 'você divide o corpo com uma força intangível', 'o tempo se partiu e você esbarra no próprio passado ou futuro',
    ] },
    nat1: { label: 'Ecos Intrusivos (d6)', entries: [
      { t: 'fica enfeitiçado por uma criatura que vê, escolhida pelo mestre, por 1 minuto ou até ela ferir você', fx: { cond: 'enfeitiçado', ttlOwnEnds: 10 } },
      { t: 'fica amedrontado por uma criatura que vê, escolhida pelo mestre, por 1 minuto ou até ela ferir você', fx: { cond: 'amedrontado', ttlOwnEnds: 10 } },
      { t: 'enxerga outro tempo ou lugar e fica cego para o real até o fim do próximo turno', fx: { cond: 'cego', ttlOwnEnds: 1 } },
      { t: 'uma cena sobreposta confunde os passos: deslocamento pela metade até o fim do próximo turno', fx: { cond: 'lento', ttlOwnEnds: 1 } },
      { t: 'fica incapacitado até o começo do próximo turno', fx: { cond: 'incapacitado', ttlOwnEnds: 1 } },
      { t: 'uma memória de triunfo: rerrole a jogada que acabou de fazer e fique com o novo resultado (o mestre aplica)' },
    ] },
  },
  {
    id: 'gathered_whispers',
    name: 'Sussurros Reunidos',
    en: 'Gathered Whispers',
    desc: 'Espíritos invisíveis e intangíveis o seguem e sussurram; quem vê o invisível só os percebe de relance.',
    cantrips: ['message'],
    traits: [
      { name: 'Sussurros Espirituais', desc: 'Conhece o truque mensagem, sem componentes: a voz é de um espírito. Atributo de conjuração: Int, Sab ou Car.' },
      { name: 'Cacofonia Súbita', desc: 'Reação ao ser atingido por um ataque de quem não está surdo: soma o bônus de proficiência à CA contra esse ataque. Depois que fizer um ataque errar, só volta no descanso longo. (Automático no jogo.)' },
      { name: 'Vozes do Além', desc: 'Ao tirar 1 natural num ataque, teste ou resistência, role na tabela de vozes. Volta depois de um descanso curto ou longo.' },
    ],
    flavor: { label: 'Espíritos Sussurrantes (d6)', entries: [
      'um conselho de ancestrais mortos', 'presenças demoníacas disputando sua alma', 'almas inquietas pedindo paz',
      'os espíritos de quem você matou', 'uma mente alienígena', 'um irmão que você nunca teve divide seu corpo',
    ] },
    nat1: { label: 'Vozes do Além (d4)', entries: [
      { t: 'desvantagem na próxima jogada de ataque, teste ou resistência', fx: { disNext: true, cond: 'distraído', ttlOwnEnds: 10 } },
      { t: 'fica surdo por 1 minuto', fx: { cond: 'surdo', ttlOwnEnds: 10 } },
      { t: 'fica amedrontado pela criatura mais próxima até o fim do próximo turno', fx: { cond: 'amedrontado', ttlOwnEnds: 1 } },
      { t: 'nos próximos 10 minutos pode receber um presságio, como a magia augúrio, sobre um plano para a próxima meia hora' },
    ] },
  },
  {
    id: 'living_shadow',
    name: 'Sombra Viva',
    en: 'Living Shadow',
    desc: 'Sua sombra tem vontade própria, às vezes ajuda, às vezes atrapalha.',
    cantrips: ['mage_hand'],
    traits: [
      { name: 'Sombra que Agarra', desc: 'Conhece o truque mãos mágicas, sem componentes: a mão é feita de sombra. Atributo de conjuração: Int, Sab ou Car.' },
      { name: 'Golpe Sombrio', desc: 'Num ataque corpo a corpo, o alcance aumenta 3 m. Usos = bônus de proficiência por descanso longo. (O jogo libera alvos até 3 m mais longe e gasta um uso.)' },
      { name: 'Vontade Agourenta', desc: 'Ao tirar 1 natural, a próxima jogada de ataque, teste ou resistência sua, ou de uma criatura que você veja a até 9 m, recebe 1d4: ímpar subtrai, par soma. Volta depois de um descanso curto ou longo.' },
    ],
    flavor: { label: 'Peculiaridade da Sombra (d6)', entries: [
      'segura armas ou mostra feridas que você não tem', 'entra em pânico e tenta chamar atenção', 'faz gestos ameaçadores quando ninguém olha',
      'imita seus movimentos do jeito errado', 'mexe em coisinhas e às vezes as quebra', 'se move com um leve atraso',
    ] },
    nat1: { label: 'Vontade Agourenta (d4)', entries: [
      { t: 'role 1d4: ímpar, −1 a −3 na próxima jogada; par, +2 ou +4 (sua ou de alguém a até 9 m)' },
    ] },
  },
  {
    id: 'mist_walker',
    name: 'Andarilho da Névoa',
    en: 'Mist Walker',
    desc: 'As névoas entre os domínios o conhecem, e a terra onde você para começa a rejeitá-lo.',
    freeSpells: ['misty_step'],
    traits: [
      { name: 'Passo Nebuloso', desc: 'Conjura passo nebuloso uma vez por descanso longo sem espaço; também com espaços de 2º nível ou mais. Atributo de conjuração: Int, Sab ou Car.' },
      { name: 'Viajante da Névoa', desc: 'Ao entrar nas névoas querendo chegar a um domínio cujo nome conhece, conta como se tivesse o talismã dele. Não atravessa fronteiras fechadas pelo senhor do domínio.' },
      { name: 'Raízes Envenenadas', desc: 'Depois de um descanso longo, a região num raio de 16 km começa a drenar você. Fica seguro por semanas iguais ao mod. de Constituição (mínimo 1); depois, a cada descanso longo ali, teste de Constituição CD 15 ou ganha 1 nível de exaustão que não sai enquanto estiver na região.' },
    ],
    flavor: { label: 'Viagens Nebulosas (d4)', entries: [
      'aprendeu um segredo das névoas e a terra se voltou contra você', 'fugiu de um perseguidor para dentro das névoas',
      'um grupo de viajantes o ensinou a andar nelas', 'as névoas o levaram e apagaram de onde você veio',
    ] },
  },
  {
    id: 'second_skin',
    name: 'Segunda Pele',
    en: 'Second Skin',
    desc: 'Você tem outra forma, e um gatilho pode trazê-la à tona contra a sua vontade.',
    freeSpells: ['alter_self'],
    traits: [
      { name: 'Transformação', desc: 'Conjura alterar-se (só Mudar Aparência, sempre para a mesma forma) uma vez por descanso longo sem espaço; também com espaços de 2º nível ou mais. Atributo: Int, Sab ou Car. Ao acabar, fica um traço da forma (escamas, chifres...) até o próximo descanso longo.' },
      { name: 'Mudança Involuntária', desc: 'Depois de passar pelo gatilho, no começo do seu próximo turno faz teste de Carisma CD 15; se falhar, gasta a ação conjurando alterar-se, mesmo sem usos.' },
    ],
    flavor: { label: 'Segunda Forma (d6)', entries: [
      'uma versão exagerada de você', 'um híbrido de humanoide e fera', 'uma forma angelical, demoníaca ou aberrante',
      'uma figura humana feita de gosma', 'uma forma feérica', 'um corpo de metal, pedra ou máquina',
    ] },
    extra: { label: 'Gatilho da Mudança (d6)', entries: [
      'uma fase da lua', 'o cheiro de uma flor', 'sinos de templo', 'uma melodia', 'prata pura tocando a pele', 'ver alguém parecido com uma pessoa específica',
    ] },
  },
  {
    id: 'symbiotic_being',
    name: 'Ser Simbiótico',
    en: 'Symbiotic Being',
    desc: 'Outro ser vive em você, com vontade e objetivos próprios. Se for arrancado, volta à meia-noite.',
    skillChoice: { count: 1, from: ['arcana', 'deception', 'history', 'intimidation', 'insight', 'investigation', 'nature', 'religion', 'perception', 'persuasion'] },
    traits: [
      { name: 'Existência Entrelaçada', desc: 'O simbionte tem Int, Sab e Car próprios (o mestre define ou rola 4d6 descartando o menor), usa seus sentidos e fala 2 idiomas. Você ganha proficiência em 1 perícia (Arcanismo, Enganação, História, Intimidação, Intuição, Investigação, Natureza, Religião, Percepção ou Persuasão). Morre e volta junto com você.' },
      { name: 'Simbiose Sustentada', desc: 'Ao falhar num teste de resistência, o simbionte gasta um dos seus Dados de Vida e soma o resultado; num teste contra a morte, você passa e fica com 1 PV. Depois de dar certo, volta no descanso longo.' },
      { name: 'Agenda Simbiótica', desc: 'Se ignorar uma chance de avançar o objetivo dele, teste de Carisma (CD 12 + mod. de Car do simbionte); falhando, fica enfeitiçado por ele por 1d12 horas e obedece. Repete o teste ao sofrer dano que não tenha causado a si mesmo.' },
    ],
    flavor: { label: 'Natureza Simbiótica (d6)', entries: [
      'um rostinho no torso, na palma ou na nuca', 'um apêndice alienígena numa ferida que não fecha', 'um ser que parece verme e cava dentro de você',
      'um pensamento intruso', 'uma tatuagem viva', 'cristais no lugar de parte do corpo',
    ] },
    extra: { label: 'Agenda (d6)', entries: [
      'destruir um tipo de ser', 'resolver um mistério', 'cumprir ou impedir uma profecia', 'servir a um ser ou organização poderosa', 'protegê-lo a qualquer custo', 'provar sensações bizarras',
    ] },
  },
  {
    id: 'touch_of_death',
    name: 'Toque da Morte',
    en: 'Touch of Death',
    desc: 'A morte vaza das suas mãos: plantas murcham e feridas não fecham. (Banido na nossa mesa: o mestre pode liberar nas regras.)',
    traits: [
      { name: 'Toque Mortal', desc: 'Ataque desarmado com +1d10 de dano necrótico ao acertar; 2d10 no 5º nível, 3d10 no 11º e 4d10 no 17º. (Automático no ataque desarmado.)' },
      { name: 'Morte Inescapável', desc: 'Ataques seus que causam dano necrótico ignoram a resistência do alvo a necrótico.' },
      { name: 'Contato Fulminante', desc: 'Se começar o turno agarrando uma criatura ou agarrado por ela, ela sofre 1d10 de dano necrótico.' },
    ],
    flavor: { label: 'Toque Mortal (d6)', entries: [
      'seu corpo foi alterado com químicos letais', 'uma maldição faz plantas e insetos morrerem perto de você', 'quem você fere fica com uma cicatriz que some depois',
      'sobreviveu a uma morte que deveria ter acontecido', 'está fora de sincronia com o tempo e deforma o que toca', 'ouve a risada de alguém que você feriu',
    ] },
  },
  {
    id: 'watchers',
    name: 'Observadores',
    en: 'Watchers',
    desc: 'Criaturas o vigiam o tempo todo, e os outros percebem.',
    traits: [
      { name: 'Olhos Emprestados', desc: 'Ação: por 1 hora, vantagem em Investigação e Percepção e não pode ficar cego. Uma vez por descanso longo.' },
      { name: 'Presença Terrível', desc: 'Desvantagem em Enganação, Atuação e Persuasão contra quem vê os observadores, e em testes contra vidência.' },
      { name: 'Dispersar', desc: '1 minuto e teste de Lidar com Animais CD 15 (o texto pede Carisma): suprime a Presença Terrível e os Olhos Emprestados por 1 hora. Uma vez por descanso longo.' },
    ],
    flavor: { label: 'Observadores (d8)', entries: [
      'carniceiros: chacais, corvos, abutres', 'julgamentos: instrumentos de castigo, olhos flutuantes, ícones', 'asas noturnas: morcegos, mariposas, corujas',
      'pragas: pulgas, ratos, esquilos', 'coisas antinaturais: objetos animados, engrenagens, voyeurs de outro plano', 'do mar: caranguejos, enguias, águas-vivas',
      'almas perdidas: orbes, sombras, ectoplasma', 'peçonhentos: escorpiões, serpentes, aranhas',
    ] },
  },
];

export const DARK_GIFT: Record<string, DarkGiftDef> = Object.fromEntries(DARK_GIFTS.map((d) => [d.id, d]));

/** Dados do Toque Mortal pelo nível. */
export const touchDice = (level: number) => `${level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1}d10`;

// ------------------------------------------------------------------ antecedentes

const PERICIAS_ASSOMBRADO: Skill[] = ['arcana', 'investigation', 'religion', 'survival'];
const EVENTO: string[] = [
  'um monstro massacrou dezenas e poupou só você, sem motivo', 'nasceu sob uma estrela sombria que o vigia e o chama à noite',
  'uma aparição que assombra sua família há gerações agora o persegue', 'sua família pratica artes sombrias; você tentou uma vez e algo agarrou sua alma',
  'um oni levou seu irmão numa noite fria e você não impediu', 'teve licantropia, foi curado, e quem você matou ainda o assombra',
  'foi criado por uma bruxa; fugiu, mas ela ainda tem poder sobre sua mente', 'leu um livro proibido, queimou-o, mas as imagens ficaram',
  'um ínfero o possuiu na infância e ainda vive preso dentro de você', 'virou um monstro para vingar alguém amado e isso o persegue nos sonhos',
];
const CORACAO: Trait = {
  name: 'Coração das Trevas',
  desc: 'Quem olha nos seus olhos vê o horror que você viveu. Gente simples o trata com cortesia e ajuda como pode e, se você não se mostrou um perigo, chega a pegar em armas ao seu lado quando você enfrenta um inimigo sozinho.',
};

export const RAVENLOFT_BACKGROUNDS: BackgroundDef[] = [
  {
    id: 'haunted_one_vr',
    name: 'Assombrado (Guia de Ravenloft)',
    desc: 'Algo terrível o persegue e não pode ser morto com espada nem banido com magia. Versão do guia de 2021.',
    skills: [],
    skillChoice: { count: 2, from: PERICIAS_ASSOMBRADO },
    tools: [],
    languages: 2,
    languageNote: 'um deles exótico (Abissal, Celestial, Dialeto Subterrâneo, Dracônico, Infernal, Primordial, Silvestre ou Subcomum)',
    equipment: [['monster_hunters_pack', 1], ['horror_trinket', 1], ['common_clothes', 1]],
    gold: 0.1,
    feature: CORACAO,
    source: SRC_VR,
    table: { label: 'Evento Aterrador (d10)', entries: EVENTO },
  },
  {
    id: 'haunted_one_cos',
    name: 'Assombrado (aventura de 2016)',
    desc: 'Algo terrível o persegue e não pode ser morto com espada nem banido com magia. Versão da aventura de 2016: menos perícias e idiomas.',
    skills: [],
    skillChoice: { count: 1, from: PERICIAS_ASSOMBRADO },
    tools: [],
    languages: 1,
    languageNote: 'exótico (Abissal, Celestial, Dialeto Subterrâneo, Dracônico, Infernal, Primordial, Silvestre ou Subcomum)',
    equipment: [['monster_hunters_pack', 1], ['gothic_trinket', 1]],
    gold: 0,
    feature: CORACAO,
    source: SRC_COS,
    table: { label: 'Evento Aterrador (d10)', entries: EVENTO },
  },
  {
    id: 'investigator',
    name: 'Investigador',
    desc: 'Você caça a verdade por trás de crimes e mistérios, com ou sem distintivo.',
    skills: [],
    skillChoice: { count: 2, from: ['insight', 'investigation', 'perception'] },
    tools: ['kit de disfarce', 'ferramentas de ladrão'],
    languages: 0,
    equipment: [['magnifying_glass', 1], ['case_evidence', 1], ['common_clothes', 1], ['disguise_kit', 1], ['thieves_tools', 1]],
    gold: 10,
    feature: {
      name: 'Inquérito Oficial',
      desc: 'Com lábia, insistência e papéis de aparência oficial, consegue acesso a lugares e pessoas ligados a um crime que investiga; quem não está envolvido não atrapalha. A polícia local o vê como um incômodo ou como um dos seus.',
    },
    source: SRC_VR,
    table: { label: 'Primeiro Caso (d8)', entries: [
      'provou a inocência de um amigo acusado de assassinato', 'sumiu por semanas e não lembra de nada', 'achou o corpo de um espírito, e agora outros fantasmas o procuram',
      'desmascarou as ilusões de um mago cruel', 'foi condenado injustamente, fugiu e ainda é procurado', 'sobreviveu a um artefato que destruiu seu lar e entrou numa ordem secreta',
      'descobriu uma conspiração e ninguém acredita em você', 'trabalha numa agência que resolve o que a polícia não consegue',
    ] },
  },
];

/** Características gerais que substituem a característica de qualquer antecedente. */
export const BG_FEATURES: Trait[] = [
  { name: 'Herdeiro', desc: 'Guarda um objeto de um antecessor famoso. Ao revelar o legado, sabe na hora o que o povo do lugar acha dele: se herói, consegue audiência com líderes; se ameaça, pedem que vá embora.' },
  { name: 'Andarilho da Névoa', desc: 'Ao tocar um objeto, sabe se ele é um talismã das névoas e, se já esteve no domínio dele, de onde vem.' },
  { name: 'Médium Espiritual', desc: 'Vantagem em Arcanismo ou Religião sobre espíritos e o além. Começa com um instrumento de adivinhação (tabuleiro, cartas, varetas) e soma a proficiência nos testes feitos com ele.' },
  { name: 'Sobrevivente de Trauma', desc: 'É reconhecido como especialista no trauma que viveu e consegue que médicos, clérigos ou líderes abriguem uma pessoa (não você) em estilo modesto por até 1 mês.' },
  { name: 'Viajante', desc: 'Encontra abrigo entre caravanas, nômades e deslocados (eles o escondem, mas não arriscam a vida). Reconhece quase sem erro se um objeto que vê e toca é da sua terra.' },
];

// ------------------------------------------------------------------ tabelas de horror (d12)

export const HORROR_TRAITS = [
  'tem afinidade com um evento sobrenatural', 'tem uma peça de roupa ou arma que é sua marca', 'nunca admite que algo está além do seu alcance',
  'precisa abrir toda porta e desvendar todo segredo', 'deixa que o subestimem', 'coleciona troféus', 'faz o certo mesmo contra o mundo',
  'tem gostos mórbidos e macabros', 'tem um ritual ou mantra contra o nervoso', 'nunca deixa ninguém para trás em perigo',
  'parte logo para soluções extremas', 'se assusta fácil, mas não é covarde',
];
export const HORROR_IDEALS = [
  'Adrenalina: só se sente vivo no limite', 'Equilíbrio: compensa os atos de alguém por quem se sente responsável', 'Preso: obedece a quem prejudicou para fugir da maldição dele',
  'Fuga: busca algo além do mundo conhecido', 'Legado: quer ser lembrado e o tempo está acabando', 'Despiste: esconde as próprias falhas',
  'Obsessão: não conhece outro jeito de viver', 'Obrigação: deve continuar um legado', 'Promessa: vive o sonho de alguém que se foi',
  'Revelação: quer saber o que há além da morte e das névoas', 'Santuário: cria refúgios contra as forças do mundo', 'Verdade: acima de tudo',
];
export const HORROR_BONDS = [
  'perdeu alguém ou um lugar nas névoas', 'serve em segredo a um mestre poderoso', 'continua a obra de um mentor desaparecido',
  'quer ser uma luz contra as trevas', 'quer redimir alguém amado que virou monstro', 'quer revelar uma mentira em que o mundo acredita',
  'adota quem lembra alguém de quem sente falta', 'luta contra um mal que mora dentro de si', 'busca a cura de uma maldição',
  'ajuda espíritos a encontrar paz', 'resolve mistérios por justiça', 'ainda vê em visões alguém que perdeu',
];
export const HORROR_FLAWS = [
  'a desgraça persegue quem chega perto', 'algo o segue pelos espelhos e sonhos', 'é supersticioso ao extremo',
  'esconde um mal terrível que cometeu', 'acredita em qualquer lenda', 'é cético até o fim', 'acha que o futuro já está escrito',
  'nega a maldade óbvia dos outros', 'evita um tipo de lugar', 'é cauteloso demais', 'tem a fama falsa de ter vencido um mal, e o mal sabe disso',
  'acha que os fins justificam os meios',
];

/** Sementes de Medo (d12): até 2 na criação, no máximo 3. */
export const FEAR_SEEDS = [
  'lugares escuros', 'um tipo de animal', 'águas profundas', 'altura', 'lugares apertados', 'multidões',
  'solidão', 'tempestades', 'ser seguido', 'sustos e barulhos súbitos', 'criaturas maiores', 'reflexos',
];

// ------------------------------------------------------------------ bugigangas

/** Bugigangas Góticas (d100 em pares 01-02, 03-04...). */
export const GOTHIC_TRINKETS = [
  'desenho de infância do seu amigo imaginário', 'fechadura que abre com sangue no buraco da chave', 'roupas roubadas de um espantalho',
  'pião com quatro rostos: feliz, triste, furioso e morto', 'colar de um irmão que morreu no dia em que você nasceu', 'peruca de alguém decapitado',
  'carta fechada do seu pai no leito de morte', 'relógio de bolso que anda para trás uma hora à meia-noite', 'casaco tirado de um soldado moribundo',
  'tinta invisível que só aparece ao pôr do sol', 'odre que se enche se passar a noite enterrado com um morto', 'talheres da última refeição de um rei',
  'luneta que sempre mostra uma tempestade', 'camafeu com o rosto raspado', 'lanterna de vela preta com chama verde que não acaba',
  'xícara de criança manchada de sangue', 'caderninho preto que anota só os seus sonhos', 'colar de símbolos sagrados de doze deuses',
  'forca mais pesada do que deveria', 'gaiola onde pássaros entram e nunca saem nem comem', 'caixa de mariposas com caveiras nas asas',
  'pote de línguas de carniçal em conserva', 'mão de madeira de um pirata famoso', 'urna com as cinzas de um parente',
  'espelho de mão com uma medusa de bronze atrás', 'luvas pálidas com unhas de marfim', 'dados feitos dos dedos de um charlatão',
  'molho de chaves de fechaduras esquecidas', 'pregos do caixão de um assassino', 'chave da cripta da família',
  'buquê fúnebre que nunca murcha', 'vara com que o castigavam na infância', 'caixa de música que toca quando quem a segura dança',
  'bengala com ponta de ferro que solta faíscas na pedra', 'bandeira de um navio perdido no mar', 'cabeça de boneca de porcelana que parece olhar para você',
  'cabeça de lobo de prata que também é apito', 'espelhinho que mostra quem olha muito mais velho', 'livro gasto de cantigas infantis',
  'garra de corvo mumificada', 'pingente partido de dragão de prata, sempre frio', 'caixa trancada que cantarola à noite (de manhã você esquece)',
  'tinteiro que enjoa quem o encara', 'boneca de madeira escura sem uma mão e um pé', 'capuz de carrasco',
  'bolsa de pele com cordão de tendão', 'carretel de linha preta que nunca acaba', 'bailarina de corda parada por falta de uma engrenagem',
  'cachimbo que solta fumaça em forma de caveira', 'frasco de perfume que só certas criaturas sentem',
];
export { HORROR_TRINKETS };

// ------------------------------------------------------------------ baralho de tarô (tarokka)

export const TAROKKA_SUITS: { name: string; theme: string; master: string; cards: string[] }[] = [
  { name: 'Espadas', theme: 'violência, guerreiros e governo', master: 'Guerreiro', cards: ['Vingador', 'Paladino', 'Soldado', 'Mercenário', 'Mirmidão', 'Berserker', 'Encapuzado', 'Ditador', 'Torturador'] },
  { name: 'Estrelas', theme: 'poder arcano e razão', master: 'Mago', cards: ['Transmutador', 'Adivinho', 'Encantador', 'Abjurador', 'Elementalista', 'Evocador', 'Ilusionista', 'Necromante', 'Conjurador'] },
  { name: 'Moedas', theme: 'ganância e ganho material', master: 'Ladino', cards: ['Espadachim', 'Filantropo', 'Negociante', 'Mercador', 'Membro de Guilda', 'Mendigo', 'Ladrão', 'Coletor de Impostos', 'Avarento'] },
  { name: 'Glifos', theme: 'fé e saúde', master: 'Sacerdote', cards: ['Monge', 'Missionário', 'Curandeiro', 'Pastor', 'Druida', 'Anarquista', 'Charlatão', 'Bispo', 'Traidor'] },
];
export const TAROKKA_HIGH = ['Artefato', 'Fera', 'Alquebrado', 'Senhor Sombrio', 'Masmorra', 'Fantasma', 'Carrasco', 'Cavaleiro', 'Inocente', 'Marionete', 'Névoas', 'Corvo', 'Vidente', 'Tentador'];

/** Leitura de 5 cartas: 3 do baralho comum e 2 do baralho alto, sem repetir. */
export function tarokkaReading(rand: () => number = Math.random): { pos: string; card: string }[] {
  const common = TAROKKA_SUITS.flatMap((s) => [`Mestre de ${s.name} (${s.master})`, ...s.cards.map((c, i) => `${i + 1} de ${s.name} (${c})`)]);
  const take = (list: string[], n: number) => {
    if (core?.draw_cards) {
      const samples = Array.from({length:n}, () => rand());
      numbers(n).set(samples);
      core.draw_cards(list.length);
      return Array.from(numbers(n), index => list[index]);
    }
    const deck = [...list], out: string[] = [];
    while (out.length < n) out.push(deck.splice(Math.floor(rand() * deck.length), 1)[0]);
    return out;
  };
  const [a, b, c] = take(common, 3), [d, e] = take(TAROKKA_HIGH, 2);
  return [
    { pos: '1. Passado / conhecimento', card: a }, { pos: '2. Proteção', card: b }, { pos: '3. Poder', card: c },
    { pos: '4. Aliado', card: d }, { pos: '5. O inimigo', card: e },
  ];
}

// ------------------------------------------------------------------ regras da campanha

/** Magias que não tiram ninguém do domínio: falham (só funcionam dentro dele, quando dá). */
export const DOMAIN_BLOCKED: Record<string, string> = {
  plane_shift: 'nenhuma magia leva para fora do domínio',
  astral_projection: 'nenhuma magia leva para fora do domínio',
  gate: 'nenhuma magia abre caminho para fora do domínio',
  banishment: 'efeitos de banimento para outro plano falham',
  teleport: 'falha se o destino for fora do domínio (dentro dele funciona)',
  teleportation_circle: 'falha se o destino for fora do domínio',
  word_of_recall: 'falha se o santuário for fora do domínio',
  dream: 'só alcança quem está no mesmo domínio',
  sending: 'só alcança quem está no mesmo domínio (o domínio conta como outro plano)',
};

/** Magias de retorno da morte: depois de 24 h morto, o humanoide volta com uma loucura. */
export const REVIVAL_SPELLS = ['raise_dead', 'resurrection', 'true_resurrection', 'reincarnate', 'revivify'];
