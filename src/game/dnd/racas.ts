import type { RaceDef, Subrace } from './tipos';

// Raças do Livro do Jogador 2014 (capítulo 2). Resumos próprios.
// Deslocamento e visão no escuro em pés (30 pés = 9 m = 6 quadrados).

const VISAO_60 = { name: 'Visão no Escuro', desc: 'Enxerga na penumbra a até 18 m como se fosse luz plena, e no escuro como penumbra (só em tons de cinza).' };
const ANCESTRAL_FEERICO = { name: 'Ancestral Feérico', desc: 'Vantagem em resistências contra ficar enfeitiçado; magia não consegue fazê-lo dormir.' };

const LINHA = 'linha de 1,5 m × 9 m';
const CONE = 'cone de 4,5 m';

function dragao(id: string, cor: string, damageType: string, area: string, save: 'dex' | 'con'): Subrace {
  return {
    id,
    name: `Dragão ${cor}`,
    asi: {},
    traits: [{ name: `Resistência a ${damageType[0].toUpperCase()}${damageType.slice(1)}`, desc: `Resistência a dano ${damageType === 'fogo' || damageType === 'frio' || damageType === 'veneno' ? 'de ' : ''}${damageType}. Sopro: ${area} (resistência de ${save === 'dex' ? 'Destreza' : 'Constituição'}).` }],
    breath: { damageType, area, save },
    resist: [damageType],
  };
}

export const RACES: RaceDef[] = [
  // ------------------------------------------------------------ anão
  {
    id: 'dwarf',
    resist: ['veneno'],
    name: 'Anão',
    desc: 'Povo robusto das montanhas, mestre de pedra e metal, conhecido pela resistência e pela memória longa para ofensas.',
    size: 'Médio',
    speed: 25,
    darkvision: 60,
    asi: { con: 2 },
    languages: ['Comum', 'Anão'],
    weaponProfs: ['machados de batalha', 'machadinhas', 'martelos leves', 'martelos de guerra'],
    toolChoice: ['ferramentas de ferreiro', 'suprimentos de cervejeiro', 'ferramentas de pedreiro'],
    traits: [
      { name: 'Deslocamento', desc: '7,5 m, que não diminui por usar armadura pesada.' },
      VISAO_60,
      { name: 'Resiliência Anã', desc: 'Vantagem em resistências contra veneno e resistência a dano de veneno.' },
      { name: 'Treinamento Anão em Combate', desc: 'Proficiência com machado de batalha, machadinha, martelo leve e martelo de guerra.' },
      { name: 'Proficiência com Ferramentas', desc: 'Proficiência com ferramentas de ferreiro, suprimentos de cervejeiro ou ferramentas de pedreiro (uma à escolha).' },
      { name: 'Especialização em Rochas', desc: 'Em testes de Int (História) sobre trabalhos em pedra, é proficiente e soma o dobro do bônus de proficiência.' },
    ],
    subraceLabel: 'Sub-raça',
    subraces: [
      {
        id: 'hill',
        name: 'Anão da Colina',
        desc: 'Perspicaz e de grande vigor.',
        asi: { wis: 1 },
        hpPerLevel: 1,
        traits: [{ name: 'Tenacidade Anã', desc: '+1 PV máximo no 1º nível e +1 a cada nível seguinte.' }],
      },
      {
        id: 'mountain',
        name: 'Anão da Montanha',
        desc: 'Forte e acostumado à vida dura nas montanhas.',
        asi: { str: 2 },
        armorProfs: ['armaduras leves', 'armaduras médias'],
        traits: [{ name: 'Treinamento Anão com Armaduras', desc: 'Proficiência com armaduras leves e médias.' }],
      },
    ],
    look: {
      body: 'dwarf',
      scale: 0.82,
      skins: ['#e8b896', '#d29e7c', '#b47a58', '#8c5a3c', '#6a4028'],
      hairs: ['#1f1a17', '#4a2e1c', '#7a3e1e', '#a55a2a', '#8a8a8a', '#d8d8d8'],
    },
  },

  // ------------------------------------------------------------ elfo
  {
    id: 'elf',
    name: 'Elfo',
    desc: 'Povo gracioso e longevo, ligado à magia e à natureza, de sentidos apurados.',
    size: 'Médio',
    speed: 30,
    darkvision: 60,
    asi: { dex: 2 },
    languages: ['Comum', 'Élfico'],
    skills: ['perception'],
    traits: [
      VISAO_60,
      { name: 'Sentidos Aguçados', desc: 'Proficiência na perícia Percepção.' },
      ANCESTRAL_FEERICO,
      { name: 'Transe', desc: 'Não dorme: medita 4 horas por dia em semiconsciência e obtém o mesmo benefício de 8 horas de sono.' },
    ],
    subraceLabel: 'Sub-raça',
    subraces: [
      {
        id: 'high',
        name: 'Alto Elfo',
        desc: 'Elfo de mente afiada, com dom natural para a magia arcana.',
        asi: { int: 1 },
        weaponProfs: ['espadas longas', 'espadas curtas', 'arcos curtos', 'arcos longos'],
        cantripChoiceFrom: 'wizard',
        extraLanguages: 1,
        traits: [
          { name: 'Treinamento Élfico com Armas', desc: 'Proficiência com espada longa, espada curta, arco curto e arco longo.' },
          { name: 'Truque', desc: 'Conhece um truque à escolha da lista do mago; Inteligência é a habilidade de conjuração.' },
          { name: 'Idioma Adicional', desc: 'Fala, lê e escreve um idioma extra à escolha.' },
        ],
      },
      {
        id: 'wood',
        name: 'Elfo da Floresta',
        desc: 'Elfo ágil e furtivo, intuitivo e à vontade nas matas.',
        asi: { wis: 1 },
        speed: 35,
        weaponProfs: ['espadas longas', 'espadas curtas', 'arcos curtos', 'arcos longos'],
        traits: [
          { name: 'Treinamento Élfico com Armas', desc: 'Proficiência com espada longa, espada curta, arco curto e arco longo.' },
          { name: 'Pés Ligeiros', desc: 'Deslocamento base de 10,5 m.' },
          { name: 'Máscara da Natureza', desc: 'Pode tentar se esconder mesmo só levemente obscurecido por folhagem, chuva forte, neve, névoa ou fenômenos naturais.' },
        ],
      },
      {
        id: 'drow',
        name: 'Elfo Negro (Drow)',
        desc: 'Elfo das profundezas do Subterrâneo, de pele escura e magia inata.',
        asi: { cha: 1 },
        darkvision: 120,
        weaponProfs: ['rapieiras', 'espadas curtas', 'bestas de mão'],
        spells: [
          { level: 1, spell: 'dancing_lights', ability: 'cha' },
          { level: 3, spell: 'faerie_fire', ability: 'cha' },
          { level: 5, spell: 'darkness', ability: 'cha' },
        ],
        traits: [
          { name: 'Visão no Escuro Superior', desc: 'Visão no escuro com alcance de 36 m.' },
          { name: 'Sensibilidade à Luz Solar', desc: 'Desvantagem em ataques e em Percepção pela visão quando você, o alvo ou o que tenta ver está sob luz solar direta.' },
          { name: 'Magia Drow', desc: 'Conhece o truque globos de luz; no 3º nível, fogo das fadas e, no 5º, escuridão, cada uma 1× por descanso longo. Usa Carisma.' },
          { name: 'Treinamento Drow com Armas', desc: 'Proficiência com rapieira, espada curta e besta de mão.' },
        ],
      },
    ],
    look: {
      body: 'elf',
      scale: 1,
      skins: ['#f3d6bf', '#e6c1a0', '#c99a74', '#a3755a', '#4a4458', '#3a3448'],
      hairs: ['#f0e2b0', '#d9b56b', '#a5733f', '#3b2a1e', '#1f1a17', '#e8e8f0', '#2e4a3a'],
    },
  },

  // ------------------------------------------------------------ halfling
  {
    id: 'halfling',
    name: 'Halfling',
    desc: 'Povo pequeno, cordial e prático, que preza o conforto do lar e tem uma sorte notável.',
    size: 'Pequeno',
    speed: 25,
    darkvision: 0,
    asi: { dex: 2 },
    languages: ['Comum', 'Halfling'],
    traits: [
      { name: 'Sortudo', desc: 'Ao tirar 1 no d20 de um ataque, teste de habilidade ou resistência, rola de novo e usa o novo resultado.' },
      { name: 'Bravura', desc: 'Vantagem em resistências contra ficar amedrontado.' },
      { name: 'Agilidade Halfling', desc: 'Pode atravessar o espaço de qualquer criatura de tamanho maior que o seu.' },
    ],
    subraceLabel: 'Sub-raça',
    subraces: [
      {
        id: 'lightfoot',
        name: 'Pés-Leves',
        desc: 'Discreto e simpático, sabe passar despercebido.',
        asi: { cha: 1 },
        traits: [{ name: 'Furtividade Natural', desc: 'Pode tentar se esconder atrás de uma criatura pelo menos um tamanho maior que você.' }],
      },
      {
        id: 'stout',
        resist: ['veneno'],
        name: 'Robusto',
        desc: 'Mais resistente que os outros halflings; dizem ter sangue anão.',
        asi: { con: 1 },
        traits: [{ name: 'Resiliência dos Robustos', desc: 'Vantagem em resistências contra veneno e resistência a dano de veneno.' }],
      },
    ],
    look: {
      body: 'dwarf',
      scale: 0.62,
      skins: ['#f1c7a5', '#e0ac85', '#c68863', '#a86b47', '#7d4a2c'],
      hairs: ['#3b2a1e', '#6b4a2b', '#a5733f', '#d9b56b', '#1f1a17'],
    },
  },

  // ------------------------------------------------------------ humano
  {
    id: 'human',
    name: 'Humano',
    desc: 'O povo mais numeroso e diverso, ambicioso e adaptável, que deixa sua marca em pouco tempo de vida.',
    size: 'Médio',
    speed: 30,
    darkvision: 0,
    asi: { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 },
    languages: ['Comum'],
    extraLanguages: 1,
    traits: [
      { name: 'Aumento no Valor de Habilidade', desc: '+1 em todos os atributos.' },
      { name: 'Idiomas', desc: 'Comum e mais um idioma à escolha.' },
    ],
    subraceLabel: 'Variante',
    subraces: [
      {
        id: 'padrao',
        name: 'Humano',
        desc: 'Humano comum: +1 em todos os atributos.',
        asi: {},
        traits: [],
      },
      {
        id: 'variante',
        name: 'Humano Variante',
        desc: 'Troca o +1 em tudo por +1 em dois atributos, uma perícia e um talento.',
        asi: {},
        replacesBaseAsi: true,
        asiChoice: { count: 2, amount: 1 },
        skillChoice: { count: 1 },
        feat: true,
        traits: [
          { name: 'Aumento no Valor de Habilidade', desc: '+1 em dois atributos diferentes à escolha (no lugar do +1 em todos).' },
          { name: 'Perícia', desc: 'Proficiência em uma perícia à escolha.' },
          { name: 'Talento', desc: 'Escolhe um talento no 1º nível.' },
        ],
      },
    ],
    look: {
      body: 'human',
      scale: 1,
      skins: ['#f1c7a5', '#e0ac85', '#c68863', '#a86b47', '#7d4a2c', '#5a3420'],
      hairs: ['#1f1a17', '#3b2a1e', '#6b4a2b', '#a5733f', '#d9b56b', '#8c3b1f', '#b8b8b8'],
    },
  },

  // ------------------------------------------------------------ draconato
  {
    id: 'dragonborn',
    name: 'Draconato',
    desc: 'Descendentes de dragões, altos e cobertos de escamas, orgulhosos e leais ao clã.',
    size: 'Médio',
    speed: 30,
    darkvision: 0,
    asi: { str: 2, cha: 1 },
    languages: ['Comum', 'Dracônico'],
    traits: [
      { name: 'Ancestral Dracônico', desc: 'Escolha um tipo de dragão: ele define o dano e a forma da sua Arma de Sopro e a sua resistência.' },
      { name: 'Arma de Sopro', desc: 'Ação: sopro de 2d6 na área do seu ancestral (3d6 no 6º nível, 4d6 no 11º, 5d6 no 16º). CD 8 + Con + prof.; sucesso sofre metade. 1× por descanso curto ou longo.' },
      { name: 'Resistência a Dano', desc: 'Resistência ao tipo de dano do seu ancestral dracônico.' },
    ],
    subraceLabel: 'Ancestral Dracônico',
    subraces: [
      dragao('black', 'Negro', 'ácido', LINHA, 'dex'),
      dragao('blue', 'Azul', 'elétrico', LINHA, 'dex'),
      dragao('brass', 'de Latão', 'fogo', LINHA, 'dex'),
      dragao('bronze', 'de Bronze', 'elétrico', LINHA, 'dex'),
      dragao('copper', 'de Cobre', 'ácido', LINHA, 'dex'),
      dragao('gold', 'de Ouro', 'fogo', CONE, 'dex'),
      dragao('green', 'Verde', 'veneno', CONE, 'con'),
      dragao('red', 'Vermelho', 'fogo', CONE, 'dex'),
      dragao('silver', 'de Prata', 'frio', CONE, 'con'),
      dragao('white', 'Branco', 'frio', CONE, 'con'),
    ],
    look: {
      body: 'human',
      scale: 1.08,
      skins: ['#8a2a1e', '#2d5a8a', '#2e6b3a', '#b08a2a', '#9aa3ad', '#7a4a2a', '#2a2a2e', '#d8dde3', '#b5893a'],
      hairs: ['#3a3026', '#d8cdb5', '#5a4a3a', '#1f1a17'],
    },
  },

  // ------------------------------------------------------------ gnomo
  {
    id: 'gnome',
    name: 'Gnomo',
    desc: 'Povo pequeno, curioso e cheio de energia, apaixonado por invenções, ilusões e boas piadas.',
    size: 'Pequeno',
    speed: 25,
    darkvision: 60,
    asi: { int: 2 },
    languages: ['Comum', 'Gnômico'],
    traits: [
      VISAO_60,
      { name: 'Esperteza Gnômica', desc: 'Vantagem em resistências de Inteligência, Sabedoria e Carisma contra magia.' },
    ],
    subraceLabel: 'Sub-raça',
    subraces: [
      {
        id: 'forest',
        name: 'Gnomo da Floresta',
        desc: 'Gnomo recluso das matas, com talento natural para ilusões.',
        asi: { dex: 1 },
        spells: [{ level: 1, spell: 'minor_illusion', ability: 'int' }],
        traits: [
          { name: 'Ilusionista Nato', desc: 'Conhece o truque ilusão menor; Inteligência é a habilidade de conjuração.' },
          { name: 'Falar com Bestas Pequenas', desc: 'Comunica ideias simples a bestas Pequenas ou menores por sons e gestos.' },
        ],
      },
      {
        id: 'rock',
        name: 'Gnomo das Rochas',
        desc: 'Gnomo inventor e resistente, o mais comum entre os gnomos.',
        asi: { con: 1 },
        toolChoice: ['ferramentas de funileiro'],
        traits: [
          { name: 'Conhecimento de Artífice', desc: 'Em testes de Int (História) sobre itens mágicos, alquímicos ou mecânicos, soma o dobro do bônus de proficiência.' },
          { name: 'Engenhoqueiro', desc: 'Proficiência com ferramentas de funileiro; em 1 hora e 10 po de material monta um pequeno mecanismo (brinquedo, isqueiro ou caixa de música) que dura 24 horas.' },
        ],
      },
    ],
    look: {
      body: 'dwarf',
      scale: 0.6,
      skins: ['#f1c7a5', '#e0ac85', '#c68863', '#a86b47', '#8a6a50'],
      hairs: ['#e8e8e8', '#d8722a', '#a5733f', '#6b4a2b', '#d9b56b', '#3b2a1e'],
    },
  },

  // ------------------------------------------------------------ meio-elfo
  {
    id: 'half_elf',
    name: 'Meio-Elfo',
    desc: 'Filho de dois mundos, une a curiosidade humana à graça élfica; diplomata nato.',
    size: 'Médio',
    speed: 30,
    darkvision: 60,
    asi: { cha: 2 },
    asiChoice: { count: 2, amount: 1, exclude: ['cha'] },
    languages: ['Comum', 'Élfico'],
    extraLanguages: 1,
    skillChoice: { count: 2 },
    traits: [
      { name: 'Aumento no Valor de Habilidade', desc: '+2 Car e +1 em dois outros atributos à escolha.' },
      VISAO_60,
      ANCESTRAL_FEERICO,
      { name: 'Versatilidade em Perícia', desc: 'Proficiência em duas perícias à escolha.' },
    ],
    look: {
      body: 'elf',
      scale: 1,
      skins: ['#f1c7a5', '#e0ac85', '#c68863', '#a86b47', '#7d4a2c'],
      hairs: ['#1f1a17', '#3b2a1e', '#6b4a2b', '#a5733f', '#d9b56b', '#e8e8f0'],
    },
  },

  // ------------------------------------------------------------ meio-orc
  {
    id: 'half_orc',
    name: 'Meio-Orc',
    desc: 'Herdeiro da força e da fúria orc, forte, intimidador e difícil de derrubar.',
    size: 'Médio',
    speed: 30,
    darkvision: 60,
    asi: { str: 2, con: 1 },
    languages: ['Comum', 'Orc'],
    skills: ['intimidation'],
    traits: [
      VISAO_60,
      { name: 'Ameaçador', desc: 'Proficiência na perícia Intimidação.' },
      { name: 'Resistência Implacável', desc: 'Quando cairia a 0 PV sem morrer na hora, fica com 1 PV. 1× por descanso longo.' },
      { name: 'Ataques Selvagens', desc: 'Num crítico com arma corpo a corpo, rola mais um dado de dano da arma e soma ao dano extra do crítico.' },
    ],
    look: {
      body: 'orc',
      scale: 1.05,
      skins: ['#7d8f5a', '#6a7a4a', '#8a9a6a', '#5e6b48', '#9a9a80', '#8a7a6a'],
      hairs: ['#1f1a17', '#2a2420', '#3b2a1e', '#5a5048'],
    },
  },

  // ------------------------------------------------------------ tiefling
  {
    id: 'tiefling',
    resist: ['fogo'],
    name: 'Tiefling',
    desc: 'Marcado por uma herança infernal: chifres, cauda e olhos sem pupila. Costuma enfrentar desconfiança.',
    size: 'Médio',
    speed: 30,
    darkvision: 60,
    asi: { int: 1, cha: 2 },
    languages: ['Comum', 'Infernal'],
    spells: [
      { level: 1, spell: 'thaumaturgy', ability: 'cha' },
      { level: 3, spell: 'hellish_rebuke', ability: 'cha' },
      { level: 5, spell: 'darkness', ability: 'cha' },
    ],
    traits: [
      VISAO_60,
      { name: 'Resistência Infernal', desc: 'Resistência a dano de fogo.' },
      { name: 'Legado Infernal', desc: 'Conhece o truque taumaturgia; no 3º nível, repreensão infernal (como magia de 2º nível) e, no 5º, escuridão, cada uma 1× por descanso longo. Usa Carisma.' },
    ],
    look: {
      body: 'human',
      scale: 1,
      skins: ['#a8423a', '#8c2f3a', '#7a3a6b', '#5e2e5a', '#b85a4a', '#c47a6a'],
      hairs: ['#1a1418', '#2a1a2e', '#4a1f2a', '#6b2a2a', '#3a2a4a'],
    },
  },
];
