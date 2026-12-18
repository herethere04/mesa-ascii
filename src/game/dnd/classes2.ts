import type { ClassDefFull, ClassFeature, Trait } from './tipos';

// Classes do Livro do Jogador 2014 (parte B): guerreiro, ladino, mago, monge, paladino, patrulheiro.
// Os textos são resumos próprios da mecânica; não reproduzem o texto do livro.

// ------------------------------------------------------------------ auxiliares

const ASI_DESC =
  'Aumenta um atributo em 2 ou dois atributos em 1 (máximo 20). Pode trocar por um talento, se a mesa usar talentos.';

function asi(level: number): ClassFeature {
  return { level, name: 'Incremento no Valor de Habilidade', desc: ASI_DESC, kind: 'asi' };
}

function sub(level: number, name: string): ClassFeature {
  return { level, name, desc: `Ganha a característica de ${level}º nível da subclasse escolhida.`, kind: 'subclass' };
}

/** Repete `v` em `n` posições. */
function rep<T>(v: T, n: number): T[] {
  return Array.from({ length: n }, () => v);
}

const ESTILOS: Record<string, Trait> = {
  arquearia: { name: 'Arquearia', desc: '+2 nas jogadas de ataque com armas de ataque à distância.' },
  defesa: { name: 'Defesa', desc: '+1 na CA enquanto estiver usando armadura.' },
  duelismo: {
    name: 'Duelismo',
    desc: '+2 nas jogadas de dano com arma corpo a corpo empunhada em uma mão, sem nenhuma outra arma.',
  },
  armasGrandes: {
    name: 'Combate com Armas Grandes',
    desc: 'Com arma corpo a corpo de duas mãos ou versátil usada com as duas mãos, rerrola 1 ou 2 nos dados de dano e fica com o novo resultado.',
  },
  protecao: {
    name: 'Proteção',
    desc: 'Empunhando escudo, usa a reação para impor desvantagem num ataque contra um alvo a até 1,5 m de você que não seja você.',
  },
  duasArmas: {
    name: 'Combate com Duas Armas',
    desc: 'Soma o modificador de atributo ao dano do ataque feito com a segunda arma.',
  },
};

// Conjuração de 1/3 (Cavaleiro Arcano / Trapaceiro Arcano): magias conhecidas por nível de classe.
const KNOWN_THIRD = [0, 0, 3, 4, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 11, 11, 12, 13];

// ------------------------------------------------------------------ guerreiro

const FIGHTER: ClassDefFull = {
  id: 'fighter',
  name: 'Guerreiro',
  desc: 'Mestre de armas e armaduras, forjado em incontáveis batalhas para continuar de pé quando todos os outros já caíram.',
  hitDie: 10,
  primary: ['str', 'dex'],
  saves: ['str', 'con'],
  armor: ['armaduras leves', 'armaduras médias', 'armaduras pesadas', 'escudos'],
  weapons: ['armas simples', 'armas marciais'],
  tools: [],
  skillChoice: {
    count: 2,
    from: ['acrobatics', 'animal', 'athletics', 'history', 'insight', 'intimidation', 'perception', 'survival'],
  },
  equipment: [],
  equipmentChoices: [
    {
      options: [
        { label: 'Cota de malha', items: [['chain_mail', 1]] },
        { label: 'Armadura de couro, arco longo e 20 flechas', items: [['leather', 1], ['longbow', 1], ['arrows', 1]] },
      ],
    },
    {
      options: [
        { label: 'Uma arma marcial e um escudo', items: [['any_martial', 1], ['shield', 1]] },
        { label: 'Duas armas marciais', items: [['any_martial', 2]] },
      ],
    },
    {
      options: [
        { label: 'Besta leve e 20 virotes', items: [['light_crossbow', 1], ['crossbow_bolts', 1]] },
        { label: 'Duas machadinhas', items: [['handaxe', 2]] },
      ],
    },
    {
      options: [
        { label: 'Pacote de aventureiro', items: [['dungeoneers_pack', 1]] },
        { label: 'Pacote de explorador', items: [['explorers_pack', 1]] },
      ],
    },
  ],
  features: [
    { level: 1, name: 'Estilo de Luta', desc: 'Escolhe um estilo de combate como especialidade. Não pode escolher o mesmo estilo duas vezes.' },
    {
      level: 1,
      name: 'Retomar o Fôlego',
      desc: 'Ação bônus: recupera 1d10 + nível de guerreiro em PV. Um uso por descanso curto ou longo.',
    },
    {
      level: 2,
      name: 'Surto de Ação (um uso)',
      desc: 'No seu turno, realiza uma ação adicional além da ação normal e da possível ação bônus. Um uso por descanso curto ou longo.',
    },
    {
      level: 3,
      name: 'Arquétipo Marcial',
      desc: 'Escolhe Campeão, Cavaleiro Arcano ou Mestre de Batalha, que concede características no 3º, 7º, 10º, 15º e 18º níveis.',
      kind: 'subclass',
    },
    asi(4),
    { level: 5, name: 'Ataque Extra', desc: 'Ataca duas vezes ao usar a ação Atacar no seu turno.' },
    asi(6),
    sub(7, 'Característica do Arquétipo Marcial'),
    asi(8),
    {
      level: 9,
      name: 'Indomável (um uso)',
      desc: 'Rerrola um teste de resistência que falhou e fica com o novo resultado. Um uso por descanso longo.',
    },
    sub(10, 'Característica do Arquétipo Marcial'),
    { level: 11, name: 'Ataque Extra (2)', desc: 'Passa a atacar três vezes ao usar a ação Atacar.' },
    asi(12),
    { level: 13, name: 'Indomável (dois usos)', desc: 'Indomável pode ser usado duas vezes entre descansos longos.' },
    asi(14),
    sub(15, 'Característica do Arquétipo Marcial'),
    asi(16),
    {
      level: 17,
      name: 'Surto de Ação (dois usos)',
      desc: 'Surto de Ação pode ser usado duas vezes antes de um descanso, mas só uma vez por turno.',
    },
    { level: 17, name: 'Indomável (três usos)', desc: 'Indomável pode ser usado três vezes entre descansos longos.' },
    sub(18, 'Característica do Arquétipo Marcial'),
    asi(19),
    { level: 20, name: 'Ataque Extra (3)', desc: 'Passa a atacar quatro vezes ao usar a ação Atacar.' },
  ],
  subclassLevel: 3,
  subclassLabel: 'Arquétipo Marcial',
  subclasses: [
    {
      id: 'champion',
      name: 'Campeão',
      desc: 'Força física bruta e golpes devastadores, lapidados até a perfeição letal.',
      features: [
        { level: 3, name: 'Crítico Aprimorado', desc: 'Ataques com arma causam acerto crítico com 19 ou 20 no d20.', kind: 'subclass' },
        {
          level: 7,
          name: 'Atleta Extraordinário',
          desc: 'Soma metade da proficiência (arred. para cima) a testes de For, Des e Con sem proficiência. Salto longo com corrida +0,3 m × mod. de For.',
          kind: 'subclass',
        },
        {
          level: 10,
          name: 'Estilo de Luta Adicional',
          desc: 'Escolhe um segundo Estilo de Luta da lista do guerreiro.',
          kind: 'subclass',
        },
        { level: 15, name: 'Crítico Superior', desc: 'Ataques com arma causam acerto crítico com 18 a 20 no d20.', kind: 'subclass' },
        {
          level: 18,
          name: 'Sobrevivente',
          desc: 'No início de cada turno, se tiver no máximo metade dos PV (e mais que 0), recupera 5 + mod. de Con.',
          kind: 'subclass',
        },
      ],
    },
    {
      id: 'battle_master',
      name: 'Mestre de Batalha',
      desc: 'Estudioso da guerra que domina manobras táticas alimentadas por dados de superioridade.',
      features: [
        {
          level: 3,
          name: 'Superioridade em Combate',
          desc:
            'Aprende 3 manobras e tem 4 dados de superioridade (d8), recuperados em descanso curto ou longo; uma manobra por ataque. CD = 8 + prof. + For ou Des. ' +
            'Manobras: Aparar, Ataque Ameaçador, Ataque de Encontrão, Ataque de Finta, Ataque de Manobra, Ataque de Precisão, Ataque Desarmante, Ataque Estendido, ' +
            'Ataque Provocante, Ataque Trespassante, Contra-Atacar, Derrubar, Golpe Distrativo, Golpe do Comandante, Inspirar, Passo Evasivo.',
          kind: 'subclass',
        },
        { level: 3, name: 'Estudioso da Guerra', desc: 'Ganha proficiência com um tipo de ferramenta de artesão à escolha.', kind: 'subclass' },
        {
          level: 7,
          name: 'Conheça Seu Inimigo',
          desc: 'Após 1 min observando uma criatura fora de combate, sabe se ela é igual, superior ou inferior a você em dois aspectos (For, Des, Con, CA, PV atuais, níveis).',
          kind: 'subclass',
        },
        {
          level: 7,
          name: 'Superioridade em Combate (5 dados)',
          desc: 'Ganha um 5º dado de superioridade e aprende 2 manobras novas (pode trocar uma conhecida).',
          kind: 'subclass',
        },
        {
          level: 10,
          name: 'Superioridade em Combate Aprimorada',
          desc: 'Os dados de superioridade viram d10. Aprende 2 manobras novas.',
          kind: 'subclass',
        },
        {
          level: 15,
          name: 'Implacável',
          desc: 'Ao rolar iniciativa sem dados de superioridade, recupera 1. Ganha um 6º dado e aprende 2 manobras novas.',
          kind: 'subclass',
        },
        { level: 18, name: 'Superioridade em Combate Aprimorada (d12)', desc: 'Os dados de superioridade viram d12.', kind: 'subclass' },
      ],
    },
    {
      id: 'eldritch_knight',
      name: 'Cavaleiro Arcano',
      desc: 'Guerreiro que une o aço à magia arcana de abjuração e evocação.',
      spellcasting: {
        ability: 'int',
        kind: 'known',
        progression: 'third',
        cantrips: [0, 0, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3],
        known: KNOWN_THIRD,
        list: 'wizard',
        schools: ['abjuração', 'evocação'],
      },
      features: [
        {
          level: 3,
          name: 'Conjuração',
          desc: 'Conjura magias de mago com Int: 2 truques e magias conhecidas de abjuração ou evocação (as do 3º, 8º, 14º e 20º níveis podem ser de qualquer escola).',
          kind: 'subclass',
        },
        {
          level: 3,
          name: 'Vínculo com Arma',
          desc: 'Ritual de 1 h vincula até duas armas: não pode ser desarmado delas e as invoca para a mão com uma ação bônus.',
          kind: 'subclass',
        },
        {
          level: 7,
          name: 'Magia de Guerra',
          desc: 'Ao usar a ação para conjurar um truque, pode fazer um ataque com arma como ação bônus.',
          kind: 'subclass',
        },
        {
          level: 10,
          name: 'Golpe Místico',
          desc: 'Criatura atingida por sua arma tem desvantagem no próximo TR contra uma magia sua até o fim do seu próximo turno.',
          kind: 'subclass',
        },
        {
          level: 15,
          name: 'Investida Arcana',
          desc: 'Ao usar Surto de Ação, teleporta-se até 9 m para um espaço visível, antes ou depois da ação extra.',
          kind: 'subclass',
        },
        {
          level: 18,
          name: 'Magia de Guerra Aprimorada',
          desc: 'Ao usar a ação para conjurar qualquer magia, pode fazer um ataque com arma como ação bônus.',
          kind: 'subclass',
        },
      ],
    },
  ],
  choices: [
    {
      level: 1,
      label: 'Estilo de Luta',
      count: 1,
      kind: 'trait',
      options: [
        ESTILOS.arquearia,
        ESTILOS.defesa,
        ESTILOS.duelismo,
        ESTILOS.armasGrandes,
        ESTILOS.protecao,
        ESTILOS.duasArmas,
      ],
    },
  ],
  suggested: ['str', 'con', 'dex', 'wis', 'cha', 'int'],
};

// ------------------------------------------------------------------ ladino

const ROGUE: ClassDefFull = {
  id: 'rogue',
  name: 'Ladino',
  desc: 'Lâmina nas sombras que vive de astúcia, perícia e da fraqueza de quem baixa a guarda.',
  hitDie: 8,
  primary: ['dex'],
  saves: ['dex', 'int'],
  armor: ['armaduras leves'],
  weapons: ['armas simples', 'bestas de mão', 'espadas longas', 'rapieiras', 'espadas curtas'],
  tools: ['ferramentas de ladrão'],
  skillChoice: {
    count: 4,
    from: [
      'acrobatics', 'athletics', 'performance', 'deception', 'stealth', 'intimidation',
      'insight', 'investigation', 'perception', 'persuasion', 'sleight',
    ],
  },
  equipment: [['leather', 1], ['dagger', 2], ['thieves_tools', 1]],
  equipmentChoices: [
    {
      options: [
        { label: 'Rapieira', items: [['rapier', 1]] },
        { label: 'Espada curta', items: [['shortsword', 1]] },
      ],
    },
    {
      options: [
        { label: 'Arco curto e aljava com 20 flechas', items: [['shortbow', 1], ['arrows', 1]] },
        { label: 'Espada curta', items: [['shortsword', 1]] },
      ],
    },
    {
      options: [
        { label: 'Pacote de assaltante', items: [['burglars_pack', 1]] },
        { label: 'Pacote de aventureiro', items: [['dungeoneers_pack', 1]] },
        { label: 'Pacote de explorador', items: [['explorers_pack', 1]] },
      ],
    },
  ],
  features: [
    {
      level: 1,
      name: 'Especialização',
      desc: 'Dobra o bônus de proficiência em duas perícias proficientes (ou uma perícia e ferramentas de ladrão).',
    },
    {
      level: 1,
      name: 'Ataque Furtivo',
      desc: '1×/turno, +dano (coluna Ataque Furtivo) com arma de acuidade ou à distância se tiver vantagem, ou se um aliado estiver a 1,5 m do alvo e você não tiver desvantagem.',
    },
    {
      level: 1,
      name: 'Gíria de Ladrão',
      desc: 'Conhece o jargão e os sinais secretos dos ladrões; esconder uma mensagem numa conversa leva 4× mais tempo.',
    },
    { level: 2, name: 'Ação Ardilosa', desc: 'Ação bônus em cada turno para Disparada, Desengajar ou Esconder.' },
    {
      level: 3,
      name: 'Arquétipo de Ladino',
      desc: 'Escolhe Ladrão, Assassino ou Trapaceiro Arcano, que concede características no 3º, 9º, 13º e 17º níveis.',
      kind: 'subclass',
    },
    asi(4),
    {
      level: 5,
      name: 'Esquiva Sobrenatural',
      desc: 'Reação: reduz à metade o dano de um ataque de um atacante que você possa ver.',
    },
    { level: 6, name: 'Especialização', desc: 'Escolhe mais duas perícias proficientes (ou ferramentas de ladrão) para dobrar a proficiência.' },
    {
      level: 7,
      name: 'Evasão',
      desc: 'Em efeitos com TR de Des para metade do dano: não sofre dano no sucesso e só metade na falha.',
    },
    asi(8),
    sub(9, 'Característica do Arquétipo de Ladino'),
    asi(10),
    {
      level: 11,
      name: 'Talento Confiável',
      desc: 'Em testes de habilidade com proficiência, um 9 ou menos no d20 conta como 10.',
    },
    asi(12),
    sub(13, 'Característica do Arquétipo de Ladino'),
    {
      level: 14,
      name: 'Sentido Cego',
      desc: 'Se puder ouvir, sabe a posição de criaturas escondidas ou invisíveis a até 3 m.',
    },
    { level: 15, name: 'Mente Escorregadia', desc: 'Ganha proficiência em testes de resistência de Sabedoria.' },
    asi(16),
    sub(17, 'Característica do Arquétipo de Ladino'),
    {
      level: 18,
      name: 'Elusivo',
      desc: 'Nenhuma jogada de ataque tem vantagem contra você enquanto não estiver incapacitado.',
    },
    asi(19),
    {
      level: 20,
      name: 'Golpe de Sorte',
      desc: 'Transforma um ataque errado em acerto, ou um teste de habilidade falho em 20 natural. Um uso por descanso curto ou longo.',
    },
  ],
  subclassLevel: 3,
  subclassLabel: 'Arquétipo de Ladino',
  subclasses: [
    {
      id: 'thief',
      name: 'Ladrão',
      desc: 'Gatuno ágil e caçador de tesouros, mestre de fechaduras, telhados e itens alheios.',
      features: [
        {
          level: 3,
          name: 'Mãos Rápidas',
          desc: 'A ação bônus da Ação Ardilosa também serve para Prestidigitação, usar ferramentas de ladrão (armadilha ou fechadura) ou Usar um Objeto.',
          kind: 'subclass',
        },
        {
          level: 3,
          name: 'Andarilho de Telhados',
          desc: 'Escalar não custa deslocamento extra. Salto com corrida ganha +0,3 m × mod. de Des.',
          kind: 'subclass',
        },
        {
          level: 9,
          name: 'Furtividade Suprema',
          desc: 'Vantagem em Destreza (Furtividade) se mover no máximo metade do deslocamento no turno.',
          kind: 'subclass',
        },
        {
          level: 13,
          name: 'Usar Instrumento Mágico',
          desc: 'Ignora requisitos de classe, raça e nível para usar itens mágicos.',
          kind: 'subclass',
        },
        {
          level: 17,
          name: 'Reflexos de Ladrão',
          desc: 'Na primeira rodada de combate, age duas vezes: na sua iniciativa e na iniciativa −10. Não funciona se estiver surpreso.',
          kind: 'subclass',
        },
      ],
    },
    {
      id: 'assassin',
      name: 'Assassino',
      desc: 'Artífice da morte silenciosa, versado em venenos, disfarces e golpes à traição.',
      features: [
        {
          level: 3,
          name: 'Proficiência Adicional',
          desc: 'Ganha proficiência com kit de disfarce e kit de venenos.',
          kind: 'subclass',
        },
        {
          level: 3,
          name: 'Assassinar',
          desc: 'Vantagem em ataques contra criaturas que ainda não agiram no combate; acertos contra criaturas surpresas são críticos.',
          kind: 'subclass',
        },
        {
          level: 9,
          name: 'Especialização em Infiltração',
          desc: 'Com 7 dias e 25 po, cria uma identidade falsa sólida (histórico, profissão, filiações) que os outros aceitam.',
          kind: 'subclass',
        },
        {
          level: 13,
          name: 'Impostor',
          desc: 'Após 3 h de estudo, imita fala, escrita e trejeitos de uma pessoa; vantagem em Enganação para não ser descoberto.',
          kind: 'subclass',
        },
        {
          level: 17,
          name: 'Golpe Letal',
          desc: 'Ao acertar criatura surpresa, ela faz TR de Con (CD 8 + mod. de Des + prof.); na falha, o dano do ataque é dobrado.',
          kind: 'subclass',
        },
      ],
    },
    {
      id: 'arcane_trickster',
      name: 'Trapaceiro Arcano',
      desc: 'Ladino que tempera a furtividade com encantamentos e ilusões arcanas.',
      spellcasting: {
        ability: 'int',
        kind: 'known',
        progression: 'third',
        cantrips: [0, 0, 3, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
        known: KNOWN_THIRD,
        list: 'wizard',
        schools: ['encantamento', 'ilusão'],
      },
      features: [
        {
          level: 3,
          name: 'Conjuração',
          desc: 'Conjura magias de mago com Int: mãos mágicas + 2 truques e magias de encantamento ou ilusão (as do 3º, 8º, 14º e 20º níveis podem ser de qualquer escola).',
          kind: 'subclass',
        },
        {
          level: 3,
          name: 'Mãos Mágicas Malabaristas',
          desc: 'A mão de mãos mágicas fica invisível, guarda ou tira objetos de recipientes alheios e usa ferramentas de ladrão à distância; controlada pela Ação Ardilosa.',
          kind: 'subclass',
        },
        {
          level: 9,
          name: 'Emboscada Mágica',
          desc: 'Se estiver escondido ao conjurar uma magia numa criatura, ela tem desvantagem nos TR contra essa magia neste turno.',
          kind: 'subclass',
        },
        {
          level: 13,
          name: 'Trapaceiro Versátil',
          desc: 'Ação bônus: a mão espectral distrai uma criatura a até 1,5 m dela, dando vantagem nos seus ataques contra ela até o fim do turno.',
          kind: 'subclass',
        },
        {
          level: 17,
          name: 'Ladrão de Magia',
          desc: 'Reação contra magia que o afete: conjurador faz TR contra sua CD; na falha, você ignora o efeito e rouba a magia por 8 h. Um uso por descanso longo.',
          kind: 'subclass',
        },
      ],
    },
  ],
  columns: [
    {
      label: 'Ataque Furtivo',
      values: [
        '1d6', '1d6', '2d6', '2d6', '3d6', '3d6', '4d6', '4d6', '5d6', '5d6',
        '6d6', '6d6', '7d6', '7d6', '8d6', '8d6', '9d6', '9d6', '10d6', '10d6',
      ],
    },
  ],
  choices: [
    { level: 1, label: 'Especialização', count: 2, kind: 'expertise', options: [] },
    { level: 6, label: 'Especialização', count: 2, kind: 'expertise', options: [] },
  ],
  suggested: ['dex', 'con', 'int', 'wis', 'cha', 'str'],
};

// ------------------------------------------------------------------ mago

function escola(
  id: string,
  name: string,
  escolaNome: string,
  desc: string,
  f2: [string, string],
  f6: [string, string],
  f10: [string, string],
  f14: [string, string],
) {
  return {
    id,
    name,
    desc,
    features: [
      {
        level: 2,
        name: `${escolaNome} Instruíd${escolaNome === 'Encantamento' ? 'o' : 'a'}`,
        desc: `Copiar magias de ${escolaNome.toLowerCase()} para o grimório custa metade do ouro e do tempo.`,
        kind: 'subclass' as const,
      },
      { level: 2, name: f2[0], desc: f2[1], kind: 'subclass' as const },
      { level: 6, name: f6[0], desc: f6[1], kind: 'subclass' as const },
      { level: 10, name: f10[0], desc: f10[1], kind: 'subclass' as const },
      { level: 14, name: f14[0], desc: f14[1], kind: 'subclass' as const },
    ],
  };
}

const WIZARD: ClassDefFull = {
  id: 'wizard',
  name: 'Mago',
  desc: 'Erudito do arcano que arranca poder de tomos proibidos e o aprisiona nas páginas do seu grimório.',
  hitDie: 6,
  primary: ['int'],
  saves: ['int', 'wis'],
  armor: [],
  weapons: ['adagas', 'dardos', 'fundas', 'bordões', 'bestas leves'],
  tools: [],
  skillChoice: { count: 2, from: ['arcana', 'history', 'insight', 'investigation', 'medicine', 'religion'] },
  equipment: [['spellbook', 1]],
  equipmentChoices: [
    {
      options: [
        { label: 'Bordão', items: [['quarterstaff', 1]] },
        { label: 'Adaga', items: [['dagger', 1]] },
      ],
    },
    {
      options: [
        { label: 'Bolsa de componentes', items: [['component_pouch', 1]] },
        { label: 'Foco arcano', items: [['arcane_focus', 1]] },
      ],
    },
    {
      options: [
        { label: 'Pacote de estudioso', items: [['scholars_pack', 1]] },
        { label: 'Pacote de explorador', items: [['explorers_pack', 1]] },
      ],
    },
  ],
  features: [
    {
      level: 1,
      name: 'Conjuração',
      desc: 'Conjura magias de mago com Int. Grimório com 6 magias de 1º nível (+2 por nível); prepara Int + nível de mago; rituais do grimório sem preparar.',
    },
    {
      level: 1,
      name: 'Recuperação Arcana',
      desc: '1×/dia, num descanso curto, recupera espaços de magia somando até metade do nível de mago (arred. para cima), nenhum de 6º nível ou mais.',
    },
    {
      level: 2,
      name: 'Tradição Arcana',
      desc: 'Escolhe uma das oito escolas de magia, que concede características no 2º, 6º, 10º e 14º níveis.',
      kind: 'subclass',
    },
    asi(4),
    sub(6, 'Característica da Tradição Arcana'),
    asi(8),
    sub(10, 'Característica da Tradição Arcana'),
    asi(12),
    sub(14, 'Característica da Tradição Arcana'),
    asi(16),
    {
      level: 18,
      name: 'Dominar Magia',
      desc: 'Escolhe uma magia de 1º e uma de 2º nível do grimório: ficam preparadas e podem ser conjuradas no nível mínimo sem gastar espaço.',
    },
    asi(19),
    {
      level: 20,
      name: 'Assinatura Mágica',
      desc: 'Duas magias de 3º nível sempre preparadas; cada uma pode ser conjurada 1× em 3º nível sem espaço por descanso curto ou longo.',
    },
  ],
  subclassLevel: 2,
  subclassLabel: 'Tradição Arcana',
  subclasses: [
    escola(
      'abjuration', 'Escola de Abjuração', 'Abjuração',
      'Protetores que selam portais, exorcizam espíritos e negam a magia alheia.',
      ['Proteção Arcana', 'Ao conjurar abjuração de 1º+, cria uma proteção com PV = 2× nível de mago + Int que absorve dano; recupera 2× o nível de cada abjuração conjurada. 1 criação por descanso longo.'],
      ['Proteção Projetada', 'Reação: a Proteção Arcana absorve o dano sofrido por uma criatura visível a até 9 m.'],
      ['Abjuração Aprimorada', 'Soma o bônus de proficiência aos testes de habilidade exigidos por magias de abjuração (como contramágica e dissipar magia).'],
      ['Resistência à Magia', 'Vantagem em testes de resistência contra magias e resistência ao dano de magias.'],
    ),
    escola(
      'divination', 'Escola de Adivinhação', 'Adivinhação',
      'Videntes que rasgam o véu do tempo e enxergam o destino antes que ele chegue.',
      ['Prodígio', 'Após um descanso longo, rola 2d20 e guarda os resultados; pode trocar por eles qualquer ataque, teste ou TR seu ou de criatura visível, antes da rolagem.'],
      ['Especialista em Adivinhação', 'Ao conjurar adivinhação de 2º+ com espaço, recupera um espaço gasto de nível menor que o da magia (máximo 5º).'],
      ['O Terceiro Olho', 'Ação: ganha visão no escuro 18 m, visão etérea 18 m, leitura de qualquer idioma ou ver invisível a 3 m, até descansar. 1 uso por descanso curto ou longo.'],
      ['Prodígio Maior', 'Prodígio passa a rolar três d20.'],
    ),
    escola(
      'conjuration', 'Escola de Conjuração', 'Conjuração',
      'Invocadores que trazem objetos e criaturas do nada e saltam pelo espaço.',
      ['Conjuração Menor', 'Ação: cria um objeto inanimado não mágico (até 90 cm e 5 kg) a até 3 m; dura 1 h ou até sofrer dano.'],
      ['Transposição Benigna', 'Ação: teleporta-se até 9 m ou troca de lugar com criatura Pequena/Média voluntária. Recarrega no descanso longo ou ao conjurar conjuração de 1º+.'],
      ['Conjuração Focada', 'Sofrer dano não quebra sua concentração em magias de conjuração.'],
      ['Invocações Resistentes', 'Criaturas que você invoca ou cria com magia de conjuração ganham 30 PV temporários.'],
    ),
    escola(
      'enchantment', 'Escola de Encantamento', 'Encantamento',
      'Sedutores da mente que dobram vontades com palavras e olhares.',
      ['Olhar Hipnotizante', 'Ação: criatura a 1,5 m que o veja ou ouça faz TR de Sab ou fica enfeitiçada (incapacitada, deslocamento 0) até o fim do seu próximo turno; ação para manter.'],
      ['Encanto Instintivo', 'Reação quando criatura a até 9 m o ataca: TR de Sab ou ela ataca a criatura mais próxima. No sucesso, fica imune até seu descanso longo.'],
      ['Dividir Encantamento', 'Magias de encantamento de 1º+ que têm um único alvo podem afetar uma segunda criatura.'],
      ['Alterar Memórias', 'O alvo enfeitiçado não percebe a magia; ao fim dela, TR de Int ou esquece até 1 + Car horas do tempo enfeitiçado.'],
    ),
    escola(
      'evocation', 'Escola de Evocação', 'Evocação',
      'Artilheiros arcanos que moldam fogo, gelo, raio e trovão em pura destruição.',
      ['Esculpir Magias', 'Em magias de evocação, escolhe 1 + nível da magia criaturas visíveis que passam automaticamente no TR e não sofrem dano.'],
      ['Truque Potente', 'Seus truques de dano com TR causam metade do dano mesmo quando o alvo passa no teste.'],
      ['Evocação Potencializada', 'Soma o modificador de Int a uma rolagem de dano das suas magias de evocação de mago.'],
      ['Sobrecarga', 'Magia de mago de 1º–5º nível que causa dano o faz no máximo. Repetir antes de descanso longo causa 2d12 necrótico por nível da magia (+1d12 a cada uso).'],
    ),
    escola(
      'illusion', 'Escola de Ilusão', 'Ilusão',
      'Tecelões de enganos que fazem o impossível parecer real, e às vezes torná-lo real.',
      ['Ilusão Menor Aprimorada', 'Aprende ilusão menor (ou outro truque de mago, se já souber) e pode criar som e imagem na mesma conjuração.'],
      ['Ilusões Moldáveis', 'Ação: altera a natureza de uma ilusão sua com duração de 1 min ou mais, dentro dos limites da magia.'],
      ['Eu Ilusório', 'Reação: uma duplicata ilusória faz um ataque contra você errar automaticamente. 1 uso por descanso curto ou longo.'],
      ['Realidade Ilusória', 'Ação bônus: torna real por 1 min um objeto inanimado não mágico de uma ilusão de 1º+; ele não pode causar dano.'],
    ),
    escola(
      'necromancy', 'Escola de Necromancia', 'Necromancia',
      'Mestres da vida, da morte e do que fica entre elas, temidos por quase todos.',
      ['Colheita Sinistra', '1×/turno, ao matar com magia de 1º+, recupera PV = 2× nível da magia (3× se for necromancia). Não vale contra constructos e mortos-vivos.'],
      ['Escravos Mortos-Vivos', 'Ganha animar mortos e cria um morto-vivo extra com ela; seus mortos-vivos ganham PV = nível de mago e somam proficiência ao dano.'],
      ['Acostumado à Morte-Vida', 'Resistência a dano necrótico, e seu máximo de PV não pode ser reduzido.'],
      ['Comandar Mortos-Vivos', 'Ação: morto-vivo a até 18 m faz TR de Car ou passa a obedecê-lo. Int 8+ tem vantagem; Int 12+ repete o TR a cada hora.'],
    ),
    escola(
      'transmutation', 'Escola de Transmutação', 'Transmutação',
      'Alquimistas da matéria que tratam o mundo como argila nas próprias mãos.',
      ['Alquimia Menor', 'Em 10 min, transmuta até 30 cm³ de um objeto não mágico (madeira, pedra, ferro, cobre ou prata) por 1 h ou enquanto mantiver a concentração.'],
      ['Pedra de Transmutador', 'Em 8 h, cria uma pedra que dá ao portador visão no escuro 18 m, +3 m de deslocamento, proficiência em TR de Con ou resistência a um tipo de dano elemental.'],
      ['Metamorfo', 'Ganha metamorfose; pode usá-la em si, sem espaço, para virar besta de ND 1 ou menos. 1 uso por descanso curto ou longo.'],
      ['Mestre Transmutador', 'Ação: consome a pedra para Transformação Maior, Panaceia, Restaurar Vida (reviver os mortos) ou Restaurar Juventude. 1 uso por descanso longo.'],
    ),
  ],
  spellcasting: {
    ability: 'int',
    kind: 'prepared',
    progression: 'full',
    cantrips: [3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5],
    list: 'wizard',
    ritual: true,
    spellbook: { start: 6, perLevel: 2 },
    focus: 'arcane_focus',
  },
  suggested: ['int', 'con', 'dex', 'wis', 'cha', 'str'],
};

// ------------------------------------------------------------------ monge

const MONK: ClassDefFull = {
  id: 'monk',
  name: 'Monge',
  desc: 'Asceta que doma o chi do próprio corpo para golpear com a velocidade do vento e a dureza do aço.',
  hitDie: 8,
  primary: ['dex', 'wis'],
  saves: ['str', 'dex'],
  armor: [],
  weapons: ['armas simples', 'espadas curtas'],
  tools: ['um tipo de ferramenta de artesão ou um instrumento musical (à escolha)'],
  skillChoice: { count: 2, from: ['acrobatics', 'athletics', 'history', 'insight', 'religion', 'stealth'] },
  equipment: [['dart', 10]],
  equipmentChoices: [
    {
      options: [
        { label: 'Espada curta', items: [['shortsword', 1]] },
        { label: 'Qualquer arma simples', items: [['any_simple', 1]] },
      ],
    },
    {
      options: [
        { label: 'Pacote de aventureiro', items: [['dungeoneers_pack', 1]] },
        { label: 'Pacote de explorador', items: [['explorers_pack', 1]] },
      ],
    },
  ],
  features: [
    {
      level: 1,
      name: 'Defesa sem Armadura',
      desc: 'Sem armadura e sem escudo, CA = 10 + mod. de Des + mod. de Sab.',
    },
    {
      level: 1,
      name: 'Artes Marciais',
      desc: 'Com golpes desarmados e armas de monge: usa Des, rola o dado de Artes Marciais e, após Atacar, faz um golpe desarmado como ação bônus.',
    },
    {
      level: 2,
      name: 'Chi',
      desc: 'Pontos de chi = nível de monge (recupera em descanso curto ou longo). Rajada de Golpes, Defesa Paciente e Passo do Vento custam 1 chi. CD = 8 + prof. + Sab.',
    },
    {
      level: 2,
      name: 'Movimento sem Armadura',
      desc: 'Sem armadura e sem escudo, ganha deslocamento extra (+3 m no 2º nível, aumentando conforme a tabela).',
    },
    {
      level: 3,
      name: 'Tradição Monástica',
      desc: 'Escolhe Mão Aberta, Sombra ou Quatro Elementos, que concede características no 3º, 6º, 11º e 17º níveis.',
      kind: 'subclass',
    },
    {
      level: 3,
      name: 'Defletir Projéteis',
      desc: 'Reação: reduz o dano de ataque à distância em 1d10 + Des + nível. Se zerar, pode pegar o projétil e arremessá-lo de volta por 1 chi.',
    },
    asi(4),
    { level: 4, name: 'Queda Lenta', desc: 'Reação: reduz o dano de queda em 5× o nível de monge.' },
    { level: 5, name: 'Ataque Extra', desc: 'Ataca duas vezes ao usar a ação Atacar no seu turno.' },
    {
      level: 5,
      name: 'Ataque Atordoante',
      desc: 'Ao acertar ataque corpo a corpo com arma, gasta 1 chi: alvo faz TR de Con ou fica atordoado até o fim do seu próximo turno.',
    },
    {
      level: 6,
      name: 'Golpes de Chi',
      desc: 'Golpes desarmados contam como mágicos para superar resistência e imunidade a dano não mágico.',
    },
    sub(6, 'Característica da Tradição Monástica'),
    {
      level: 7,
      name: 'Evasão',
      desc: 'Em efeitos com TR de Des para metade do dano: não sofre dano no sucesso e só metade na falha.',
    },
    { level: 7, name: 'Mente Tranquila', desc: 'Ação: encerra em si um efeito que o deixe enfeitiçado ou amedrontado.' },
    asi(8),
    {
      level: 9,
      name: 'Aprimoramento de Movimento sem Armadura',
      desc: 'Pode correr por superfícies verticais e sobre líquidos durante o seu movimento sem cair.',
    },
    { level: 10, name: 'Pureza Corporal', desc: 'Imune a doenças e a venenos.' },
    sub(11, 'Característica da Tradição Monástica'),
    asi(12),
    {
      level: 13,
      name: 'Idiomas do Sol e da Lua',
      desc: 'Entende todos os idiomas falados, e qualquer criatura que saiba um idioma entende o que você diz.',
    },
    {
      level: 14,
      name: 'Alma de Diamante',
      desc: 'Proficiência em todos os testes de resistência; pode gastar 1 chi para rerrolar um TR que falhou.',
    },
    {
      level: 15,
      name: 'Corpo Atemporal',
      desc: 'Não sofre os males da velhice nem envelhece por magia, e não precisa mais de comida nem água.',
    },
    asi(16),
    sub(17, 'Característica da Tradição Monástica'),
    {
      level: 18,
      name: 'Corpo Vazio',
      desc: 'Ação e 4 chi: invisível por 1 min com resistência a todo dano exceto de energia. 8 chi: projeção astral só em si, sem componentes.',
    },
    asi(19),
    {
      level: 20,
      name: 'Auto Aperfeiçoamento',
      desc: 'Ao rolar iniciativa sem pontos de chi, recupera 4 pontos de chi.',
    },
  ],
  subclassLevel: 3,
  subclassLabel: 'Tradição Monástica',
  subclasses: [
    {
      id: 'open_hand',
      name: 'Caminho da Mão Aberta',
      desc: 'Mestres supremos do combate desarmado, que derrubam, empurram e curam com o chi.',
      features: [
        {
          level: 3,
          name: 'Técnica da Mão Aberta',
          desc: 'Acertos da Rajada de Golpes impõem um efeito: TR de Des ou cai; TR de For ou é empurrado 4,5 m; ou fica sem reações até o fim do seu próximo turno.',
          kind: 'subclass',
        },
        {
          level: 6,
          name: 'Integridade Corporal',
          desc: 'Ação: recupera PV iguais a 3× o nível de monge. Um uso por descanso longo.',
          kind: 'subclass',
        },
        {
          level: 11,
          name: 'Tranquilidade',
          desc: 'Ao fim de um descanso longo, ganha o efeito de santuário até o próximo descanso longo (CD 8 + Sab + prof.).',
          kind: 'subclass',
        },
        {
          level: 17,
          name: 'Palma Vibrante',
          desc: 'Ao acertar golpe desarmado, 3 chi criam vibrações por dias = nível. Com uma ação, encerra: TR de Con ou cai a 0 PV; no sucesso, 10d10 necrótico.',
          kind: 'subclass',
        },
      ],
    },
    {
      id: 'shadow',
      name: 'Caminho da Sombra',
      desc: 'Ninjas e dançarinos das sombras que servem como espiões e assassinos silenciosos.',
      features: [
        {
          level: 3,
          name: 'Artes Sombrias',
          desc: 'Ação e 2 chi: conjura escuridão, visão no escuro, passos sem pegadas ou silêncio, sem componentes materiais. Ganha o truque ilusão menor.',
          kind: 'subclass',
        },
        {
          level: 6,
          name: 'Passo das Sombras',
          desc: 'Na penumbra ou escuridão, ação bônus: teleporta até 18 m para outra sombra e tem vantagem no 1º ataque corpo a corpo do turno.',
          kind: 'subclass',
        },
        {
          level: 11,
          name: 'Manto de Sombras',
          desc: 'Na penumbra ou escuridão, ação: fica invisível até atacar, conjurar magia ou entrar em luz plena.',
          kind: 'subclass',
        },
        {
          level: 17,
          name: 'Oportunista',
          desc: 'Reação: quando criatura a 1,5 m é atingida por ataque de outro, faz um ataque corpo a corpo contra ela.',
          kind: 'subclass',
        },
      ],
    },
    {
      id: 'four_elements',
      name: 'Caminho dos Quatro Elementos',
      desc: 'Monges que alinham o chi às forças da criação e moldam fogo, água, ar e terra.',
      features: [
        {
          level: 3,
          name: 'Discípulo dos Elementos',
          desc:
            'Conhece Sintonia Elemental e mais uma disciplina paga com chi (máx. de chi por magia: 3 no 5º, 4 no 9º, 5 no 13º, 6 no 17º). Disciplinas: Chicote de Água, ' +
            'Golpe de Varredura Cauterizante, Investida dos Espíritos da Ventania, Moldar o Rio Corrente, Presas da Serpente de Fogo, Punho do Ar Contínuo, Punho dos Quatro Trovões; ' +
            '6º: Gongo do Pico, Serragem do Vento do Norte; 11º: Cavalgar o Vento, Chamas da Fênix, Postura da Neblina; 17º: Defesa Eterna da Montanha, Onda de Pedras Rolantes, ' +
            'Rio de Chamas Famintas, Sopro do Inverno.',
          kind: 'subclass',
        },
        {
          level: 6,
          name: 'Disciplina Elemental Adicional',
          desc: 'Aprende mais uma disciplina elemental (pode trocar uma conhecida).',
          kind: 'subclass',
        },
        {
          level: 11,
          name: 'Disciplina Elemental Adicional',
          desc: 'Aprende mais uma disciplina elemental (pode trocar uma conhecida).',
          kind: 'subclass',
        },
        {
          level: 17,
          name: 'Disciplina Elemental Adicional',
          desc: 'Aprende mais uma disciplina elemental (pode trocar uma conhecida).',
          kind: 'subclass',
        },
      ],
    },
  ],
  columns: [
    {
      label: 'Artes Marciais',
      values: [...rep('1d4', 4), ...rep('1d6', 6), ...rep('1d8', 6), ...rep('1d10', 4)],
    },
    {
      label: 'Pontos de Chi',
      values: ['–', 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
    },
    {
      label: 'Movimento sem Armadura',
      values: ['–', ...rep('+3 m', 4), ...rep('+4,5 m', 4), ...rep('+6 m', 4), ...rep('+7,5 m', 4), ...rep('+9 m', 3)],
    },
  ],
  unarmored: 'wis',
  suggested: ['dex', 'wis', 'con', 'str', 'int', 'cha'],
};

// ------------------------------------------------------------------ paladino

const PALADIN: ClassDefFull = {
  id: 'paladin',
  name: 'Paladino',
  desc: 'Guerreiro jurado cujo voto sagrado se converte em luz que cura os aliados e queima o mal.',
  hitDie: 10,
  primary: ['str', 'cha'],
  saves: ['wis', 'cha'],
  armor: ['armaduras leves', 'armaduras médias', 'armaduras pesadas', 'escudos'],
  weapons: ['armas simples', 'armas marciais'],
  tools: [],
  skillChoice: { count: 2, from: ['athletics', 'insight', 'intimidation', 'medicine', 'persuasion', 'religion'] },
  equipment: [['chain_mail', 1], ['holy_symbol', 1]],
  equipmentChoices: [
    {
      options: [
        { label: 'Uma arma marcial e um escudo', items: [['any_martial', 1], ['shield', 1]] },
        { label: 'Duas armas marciais', items: [['any_martial', 2]] },
      ],
    },
    {
      options: [
        { label: 'Cinco azagaias', items: [['javelin', 5]] },
        { label: 'Qualquer arma simples corpo a corpo', items: [['any_simple_melee', 1]] },
      ],
    },
    {
      options: [
        { label: 'Pacote de sacerdote', items: [['priests_pack', 1]] },
        { label: 'Pacote de explorador', items: [['explorers_pack', 1]] },
      ],
    },
  ],
  features: [
    {
      level: 1,
      name: 'Sentido Divino',
      desc: 'Ação: até o fim do próximo turno, sente celestiais, corruptores e mortos-vivos a até 18 m e lugares consagrados ou profanados. 1 + Car usos por descanso longo.',
    },
    {
      level: 1,
      name: 'Cura pelas Mãos',
      desc: 'Reserva de cura = 5× nível de paladino por descanso longo; ação ao tocar para curar PV, ou gastar 5 pontos para curar doença ou veneno.',
    },
    { level: 2, name: 'Estilo de Luta', desc: 'Escolhe um estilo de combate como especialidade (Defesa, Duelismo, Armas Grandes ou Proteção).' },
    {
      level: 2,
      name: 'Conjuração',
      desc: 'Conjura magias de paladino com Car; prepara Car + metade do nível de paladino (mín. 1). Usa símbolo sagrado como foco.',
    },
    {
      level: 2,
      name: 'Destruição Divina',
      desc: 'Ao acertar ataque corpo a corpo com arma, gasta um espaço: +2d8 radiante (+1d8 por nível do espaço acima do 1º, máx. 5d8; +1d8 contra mortos-vivos e corruptores).',
    },
    { level: 3, name: 'Saúde Divina', desc: 'Imune a doenças.' },
    {
      level: 3,
      name: 'Juramento Sagrado',
      desc: 'Faz o Juramento de Devoção, dos Anciões ou de Vingança: magias de juramento, Canalizar Divindade (1 uso por descanso curto ou longo) e características no 3º, 7º, 15º e 20º.',
      kind: 'subclass',
    },
    asi(4),
    { level: 5, name: 'Ataque Extra', desc: 'Ataca duas vezes ao usar a ação Atacar no seu turno.' },
    {
      level: 6,
      name: 'Aura de Proteção',
      desc: 'Você e aliados a até 3 m somam seu mod. de Car (mín. +1) aos testes de resistência enquanto você estiver consciente.',
    },
    sub(7, 'Característica do Juramento Sagrado'),
    asi(8),
    {
      level: 10,
      name: 'Aura de Coragem',
      desc: 'Você e aliados a até 3 m não podem ser amedrontados enquanto você estiver consciente.',
    },
    {
      level: 11,
      name: 'Destruição Divina Aprimorada',
      desc: 'Todo acerto corpo a corpo com arma causa +1d8 de dano radiante (soma-se à Destruição Divina).',
    },
    asi(12),
    {
      level: 14,
      name: 'Toque Purificador',
      desc: 'Ação: encerra uma magia em si ou em criatura voluntária tocada. Usos = mod. de Car (mín. 1) por descanso longo.',
    },
    sub(15, 'Característica do Juramento Sagrado'),
    asi(16),
    { level: 18, name: 'Aprimoramentos de Aura', desc: 'O alcance das suas auras aumenta para 9 m.' },
    asi(19),
    sub(20, 'Característica do Juramento Sagrado'),
  ],
  subclassLevel: 3,
  subclassLabel: 'Juramento Sagrado',
  subclasses: [
    {
      id: 'devotion',
      name: 'Juramento de Devoção',
      desc: 'O cavaleiro de armadura reluzente: honestidade, coragem, compaixão, honra e dever.',
      bonusSpells: [
        { level: 3, spells: ['protection_from_evil_and_good', 'sanctuary'] },
        { level: 5, spells: ['lesser_restoration', 'zone_of_truth'] },
        { level: 9, spells: ['beacon_of_hope', 'dispel_magic'] },
        { level: 13, spells: ['freedom_of_movement', 'guardian_of_faith'] },
        { level: 17, spells: ['commune', 'flame_strike'] },
      ],
      features: [
        {
          level: 3,
          name: 'Magias de Juramento',
          desc: 'Ganha magias de juramento no 3º, 5º, 9º, 13º e 17º níveis, sempre preparadas e sem contar no limite.',
          kind: 'subclass',
        },
        {
          level: 3,
          name: 'Canalizar Divindade',
          desc: 'Arma Sagrada: por 1 min, soma Car (mín. +1) aos ataques com a arma, que emite luz e conta como mágica. Expulsar o Profano: corruptores e mortos-vivos a 9 m fazem TR de Sab ou são expulsos.',
          kind: 'subclass',
        },
        {
          level: 7,
          name: 'Aura de Devoção',
          desc: 'Você e aliados a até 3 m (9 m no 18º) não podem ser enfeitiçados enquanto você estiver consciente.',
          kind: 'subclass',
        },
        {
          level: 15,
          name: 'Pureza de Espírito',
          desc: 'Fica permanentemente sob o efeito de proteção contra o bem e mal.',
          kind: 'subclass',
        },
        {
          level: 20,
          name: 'Halo Sagrado',
          desc: 'Ação: por 1 min emana luz solar (9 m); inimigos que começam o turno nela sofrem 10 radiante e você tem vantagem em TR contra magias de corruptores e mortos-vivos. 1 uso por descanso longo.',
          kind: 'subclass',
        },
      ],
    },
    {
      id: 'ancients',
      name: 'Juramento dos Anciões',
      desc: 'Cavaleiros verdejantes que guardam a luz, a beleza e a vida contra as trevas.',
      bonusSpells: [
        { level: 3, spells: ['ensnaring_strike', 'speak_with_animals'] },
        { level: 5, spells: ['moonbeam', 'misty_step'] },
        { level: 9, spells: ['plant_growth', 'protection_from_energy'] },
        { level: 13, spells: ['ice_storm', 'stoneskin'] },
        { level: 17, spells: ['commune_with_nature', 'tree_stride'] },
      ],
      features: [
        {
          level: 3,
          name: 'Magias de Juramento',
          desc: 'Ganha magias de juramento no 3º, 5º, 9º, 13º e 17º níveis, sempre preparadas e sem contar no limite.',
          kind: 'subclass',
        },
        {
          level: 3,
          name: 'Canalizar Divindade',
          desc: 'Fúria da Natureza: vinhas prendem criatura a 3 m (TR de For ou Des ou fica impedida). Expulsar os Infiéis: fadas e corruptores a 9 m fazem TR de Sab ou são expulsos.',
          kind: 'subclass',
        },
        {
          level: 7,
          name: 'Aura de Vigilância',
          desc: 'Você e aliados a até 3 m (9 m no 18º) têm resistência a dano de magias.',
          kind: 'subclass',
        },
        {
          level: 15,
          name: 'Sentinela Imortal',
          desc: 'Ao cair a 0 PV sem morrer, fica com 1 PV (1 uso por descanso longo). Não sofre os males da velhice nem envelhece por magia.',
          kind: 'subclass',
        },
        {
          level: 20,
          name: 'Campeão dos Anciões',
          desc: 'Ação, 1 min: recupera 10 PV por turno, conjura magias de paladino de 1 ação como ação bônus e inimigos a 3 m têm desvantagem nos TR contra você. 1 uso por descanso longo.',
          kind: 'subclass',
        },
      ],
    },
    {
      id: 'vengeance',
      name: 'Juramento de Vingança',
      desc: 'Vingadores implacáveis que punem os grandes malfeitores a qualquer custo.',
      bonusSpells: [
        { level: 3, spells: ['bane', 'hunters_mark'] },
        { level: 5, spells: ['hold_person', 'misty_step'] },
        { level: 9, spells: ['haste', 'protection_from_energy'] },
        { level: 13, spells: ['banishment', 'dimension_door'] },
        { level: 17, spells: ['hold_monster', 'scrying'] },
      ],
      features: [
        {
          level: 3,
          name: 'Magias de Juramento',
          desc: 'Ganha magias de juramento no 3º, 5º, 9º, 13º e 17º níveis, sempre preparadas e sem contar no limite.',
          kind: 'subclass',
        },
        {
          level: 3,
          name: 'Canalizar Divindade',
          desc: 'Abjurar Inimigo: criatura a 18 m faz TR de Sab ou fica amedrontada e imóvel por 1 min. Voto de Inimizade: ação bônus, vantagem nos ataques contra uma criatura a 3 m por 1 min.',
          kind: 'subclass',
        },
        {
          level: 7,
          name: 'Vingador Implacável',
          desc: 'Ao acertar um ataque de oportunidade, move até metade do deslocamento logo em seguida, sem provocar ataques de oportunidade.',
          kind: 'subclass',
        },
        {
          level: 15,
          name: 'Alma de Vingança',
          desc: 'Quando a criatura sob seu Voto de Inimizade ataca, usa a reação para fazer um ataque corpo a corpo contra ela, se estiver ao alcance.',
          kind: 'subclass',
        },
        {
          level: 20,
          name: 'Anjo Vingador',
          desc: 'Ação, 1 h: asas com voo de 18 m e aura de 9 m que amedronta inimigos (TR de Sab); ataques contra os amedrontados têm vantagem. 1 uso por descanso longo.',
          kind: 'subclass',
        },
      ],
    },
    {
      id: 'oathbreaker',
      name: 'Quebrador de Juramento',
      desc: 'Paladino que traiu o próprio voto e serve a ambições sombrias; o poder divino dele vem das trevas.',
      bonusSpells: [
        { level: 3, spells: ['hellish_rebuke', 'inflict_wounds'] },
        { level: 5, spells: ['crown_of_madness', 'darkness'] },
        { level: 9, spells: ['animate_dead', 'bestow_curse'] },
        { level: 13, spells: ['blight', 'confusion'] },
        { level: 17, spells: ['contagion', 'dominate_person'] },
      ],
      features: [
        {
          level: 3,
          name: 'Magias de Juramento',
          desc: 'Ganha magias de juramento no 3º, 5º, 9º, 13º e 17º níveis, sempre preparadas e sem contar no limite.',
          kind: 'subclass',
        },
        {
          level: 3,
          name: 'Canalizar Divindade',
          desc: 'Controlar Mortos-Vivos: um morto-vivo a 9 m faz TR de Sab ou obedece por 24 h (ND até o nível de paladino). Aspecto Terrível: ação, criaturas à escolha a 9 m fazem TR de Sab ou ficam amedrontadas por 1 min.',
          kind: 'subclass',
        },
        {
          level: 7,
          name: 'Aura de Ódio',
          desc: 'Você, os corruptores e os mortos-vivos a 3 m (9 m no 18º nível) somam o seu mod. de Car ao dano dos ataques corpo a corpo com arma.',
          kind: 'subclass',
        },
        {
          level: 15,
          name: 'Resistência Sobrenatural',
          desc: 'Resistência a dano contundente, cortante e perfurante de armas não mágicas.',
          kind: 'subclass',
        },
        {
          level: 20,
          name: 'Senhor do Pavor',
          desc: 'Ação, 1 min: aura de trevas de 9 m que amedronta inimigos e causa dano psíquico; ataques mágicos sombrios como ação bônus. 1 uso por descanso longo.',
          kind: 'subclass',
        },
      ],
    },
  ],
  spellcasting: {
    ability: 'cha',
    kind: 'prepared',
    progression: 'half',
    cantrips: rep(0, 20),
    list: 'paladin',
    focus: 'holy_symbol',
  },
  choices: [
    {
      level: 2,
      label: 'Estilo de Luta',
      count: 1,
      kind: 'trait',
      options: [ESTILOS.defesa, ESTILOS.duelismo, ESTILOS.armasGrandes, ESTILOS.protecao],
    },
  ],
  suggested: ['str', 'cha', 'con', 'wis', 'dex', 'int'],
};

// ------------------------------------------------------------------ patrulheiro

const INIMIGOS: Trait[] = [
  ['Aberrações', 'aberrações'],
  ['Bestas', 'bestas'],
  ['Celestiais', 'celestiais'],
  ['Constructos', 'constructos'],
  ['Corruptores', 'corruptores'],
  ['Dragões', 'dragões'],
  ['Elementais', 'elementais'],
  ['Fadas', 'fadas'],
  ['Gigantes', 'gigantes'],
  ['Limos', 'limos'],
  ['Monstruosidades', 'monstruosidades'],
  ['Mortos-vivos', 'mortos-vivos'],
  ['Plantas', 'plantas'],
].map(([name, alvo]) => ({
  name,
  desc: `Vantagem em Sobrevivência para rastrear ${alvo} e em testes de Int para lembrar deles; aprende um idioma que falem.`,
}));
INIMIGOS.push({
  name: 'Duas raças de humanoides',
  desc: 'Escolhe duas raças humanoides (ex.: gnolls e orcs) como inimigos favoritos, com vantagem para rastreá-las e lembrar delas.',
});

const TERRENOS: Trait[] = [
  'Ártico', 'Costa', 'Deserto', 'Floresta', 'Montanha', 'Pântano', 'Planície', 'Subterrâneo',
].map((name) => ({
  name,
  desc: `No terreno (${name.toLowerCase()}): proficiência dobrada em testes de Int/Sab ligados a ele; o grupo não se perde nem é atrasado por terreno difícil.`,
}));

const RANGER: ClassDefFull = {
  id: 'ranger',
  name: 'Patrulheiro',
  desc: 'Caçador das fronteiras ermas que rastreia monstros na escuridão e conjura a magia bruta da natureza.',
  hitDie: 10,
  primary: ['dex', 'wis'],
  saves: ['str', 'dex'],
  armor: ['armaduras leves', 'armaduras médias', 'escudos'],
  weapons: ['armas simples', 'armas marciais'],
  tools: [],
  skillChoice: {
    count: 3,
    from: ['animal', 'athletics', 'insight', 'investigation', 'nature', 'perception', 'stealth', 'survival'],
  },
  equipment: [['longbow', 1], ['arrows', 1]],
  equipmentChoices: [
    {
      options: [
        { label: 'Brunea', items: [['scale_mail', 1]] },
        { label: 'Armadura de couro', items: [['leather', 1]] },
      ],
    },
    {
      options: [
        { label: 'Duas espadas curtas', items: [['shortsword', 2]] },
        { label: 'Duas armas simples corpo a corpo', items: [['any_simple_melee', 2]] },
      ],
    },
    {
      options: [
        { label: 'Pacote de aventureiro', items: [['dungeoneers_pack', 1]] },
        { label: 'Pacote de explorador', items: [['explorers_pack', 1]] },
      ],
    },
  ],
  features: [
    {
      level: 1,
      name: 'Inimigo Favorito',
      desc: 'Escolhe um tipo de inimigo: vantagem em Sobrevivência para rastreá-lo e em Int para lembrar dele; aprende um idioma dele. Mais um no 6º e 14º.',
    },
    {
      level: 1,
      name: 'Explorador Natural',
      desc: 'Escolhe um terreno favorito: proficiência dobrada em testes de Int/Sab ligados a ele e vantagens de viagem (não se perde, forrageia em dobro, furtivo sozinho).',
    },
    { level: 2, name: 'Estilo de Luta', desc: 'Escolhe um estilo de combate como especialidade (Arquearia, Defesa, Duelismo ou Duas Armas).' },
    {
      level: 2,
      name: 'Conjuração',
      desc: 'Conhece magias de patrulheiro (Sab), começando com duas de 1º nível; pode trocar uma ao subir de nível.',
    },
    {
      level: 3,
      name: 'Arquétipo de Patrulheiro',
      desc: 'Escolhe Caçador ou Mestre das Bestas, que concede características no 3º, 7º, 11º e 15º níveis.',
      kind: 'subclass',
    },
    {
      level: 3,
      name: 'Prontidão Primitiva',
      desc: 'Ação e um espaço: por 1 min por nível do espaço, sente aberrações, celestiais, dragões, elementais, fadas, corruptores e mortos-vivos a 1,5 km (9 km no terreno favorito).',
    },
    asi(4),
    { level: 5, name: 'Ataque Extra', desc: 'Ataca duas vezes ao usar a ação Atacar no seu turno.' },
    {
      level: 6,
      name: 'Aprimoramentos de Inimigo Favorito e Explorador Natural',
      desc: 'Escolhe mais um inimigo favorito (com idioma) e mais um terreno favorito.',
    },
    sub(7, 'Característica do Arquétipo de Patrulheiro'),
    asi(8),
    {
      level: 8,
      name: 'Caminho da Floresta',
      desc: 'Terreno difícil não mágico não custa deslocamento extra; plantas não mágicas não o atrasam nem ferem; vantagem em TR contra plantas mágicas que impedem movimento.',
    },
    { level: 10, name: 'Aprimoramento de Explorador Natural', desc: 'Escolhe mais um terreno favorito.' },
    {
      level: 10,
      name: 'Mimetismo',
      desc: 'Com 1 min de camuflagem natural, ganha +10 em Furtividade ao ficar imóvel encostado numa superfície sólida.',
    },
    sub(11, 'Característica do Arquétipo de Patrulheiro'),
    asi(12),
    { level: 14, name: 'Aprimoramento de Inimigo Favorito', desc: 'Escolhe mais um inimigo favorito (com idioma).' },
    {
      level: 14,
      name: 'Desaparecer',
      desc: 'Pode Esconder como ação bônus, e não pode ser rastreado por meios não mágicos se não quiser.',
    },
    sub(15, 'Característica do Arquétipo de Patrulheiro'),
    asi(16),
    {
      level: 18,
      name: 'Sentidos Selvagens',
      desc: 'Não ver o alvo não lhe dá desvantagem nos ataques; sabe onde estão criaturas invisíveis a até 9 m que não se escondam.',
    },
    asi(19),
    {
      level: 20,
      name: 'Matador de Inimigos',
      desc: '1×/turno, soma o mod. de Sab à jogada de ataque ou de dano contra um inimigo favorito.',
    },
  ],
  subclassLevel: 3,
  subclassLabel: 'Arquétipo de Patrulheiro',
  subclasses: [
    {
      id: 'hunter',
      name: 'Caçador',
      desc: 'Baluarte entre a civilização e os horrores do ermo, treinado para abater qualquer presa.',
      features: [
        {
          level: 3,
          name: 'Presa do Caçador',
          desc: 'Escolhe uma: Assassino de Colossos (+1d8 1×/turno em alvo ferido), Matador de Gigantes (reação para atacar criatura Grande+ que o ataque) ou Destruidor de Hordas (ataque extra em alvo adjacente).',
          kind: 'subclass',
        },
        {
          level: 7,
          name: 'Táticas Defensivas',
          desc: 'Escolhe uma: Escapar da Horda (ataques de oportunidade com desvantagem), Defesa Contra Múltiplos Ataques (+4 CA contra quem já o acertou) ou Vontade de Aço (vantagem contra medo).',
          kind: 'subclass',
        },
        {
          level: 11,
          name: 'Ataque Múltiplo',
          desc: 'Escolhe uma: Saraivada (ataque à distância contra todos a 3 m de um ponto) ou Ataque Giratório (ataque corpo a corpo contra todos a 1,5 m).',
          kind: 'subclass',
        },
        {
          level: 15,
          name: 'Defesa de Caçador Superior',
          desc: 'Escolhe uma: Evasão, Manter-se Contra a Maré (reação redireciona ataque corpo a corpo errado) ou Esquiva Sobrenatural (reação reduz dano à metade).',
          kind: 'subclass',
        },
      ],
    },
    {
      id: 'beast_master',
      name: 'Mestre das Bestas',
      desc: 'Patrulheiro unido a uma fera leal; os dois caçam como um só.',
      features: [
        {
          level: 3,
          name: 'Companheiro de Patrulha',
          desc: 'Besta Média ou menor de ND 1/4 ou menos; soma sua proficiência à CA, ataques, dano, TR e perícias dela; PV máx. = normal ou 4× nível de patrulheiro. Ataca quando você usa a ação para comandá-la.',
          kind: 'subclass',
        },
        {
          level: 7,
          name: 'Treinamento Excepcional',
          desc: 'Se a besta não atacou, ação bônus para ela Disparar, Desengajar, Esquivar ou Ajudar.',
          kind: 'subclass',
        },
        {
          level: 11,
          name: 'Fúria Bestial',
          desc: 'Ao comandar a ação Atacar, a besta faz dois ataques ou usa Ataques Múltiplos.',
          kind: 'subclass',
        },
        {
          level: 15,
          name: 'Compartilhar Magias',
          desc: 'Magias que você conjura com alvo em si também afetam sua besta, se ela estiver a até 9 m.',
          kind: 'subclass',
        },
      ],
    },
  ],
  spellcasting: {
    ability: 'wis',
    kind: 'known',
    progression: 'half',
    cantrips: rep(0, 20),
    known: [0, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11],
    list: 'ranger',
  },
  choices: [
    { level: 1, label: 'Inimigo Favorito', count: 1, kind: 'trait', options: INIMIGOS },
    { level: 1, label: 'Explorador Natural (terreno favorito)', count: 1, kind: 'trait', options: TERRENOS },
    {
      level: 2,
      label: 'Estilo de Luta',
      count: 1,
      kind: 'trait',
      options: [ESTILOS.arquearia, ESTILOS.defesa, ESTILOS.duelismo, ESTILOS.duasArmas],
    },
    { level: 6, label: 'Inimigo Favorito', count: 1, kind: 'trait', options: INIMIGOS },
    { level: 6, label: 'Explorador Natural (terreno favorito)', count: 1, kind: 'trait', options: TERRENOS },
    { level: 10, label: 'Explorador Natural (terreno favorito)', count: 1, kind: 'trait', options: TERRENOS },
    { level: 14, label: 'Inimigo Favorito', count: 1, kind: 'trait', options: INIMIGOS },
  ],
  suggested: ['dex', 'wis', 'con', 'str', 'int', 'cha'],
};

export const CLASSES_B: ClassDefFull[] = [FIGHTER, ROGUE, WIZARD, MONK, PALADIN, RANGER];
