import type { ItemDef } from '../types';

// Itens do Livro do Jogador 2014 (capítulo 5) que ainda não existem em items.ts,
// mais os itens de antecedentes. Descrições são resumos próprios.
// Alcance (range) em quadrados de 1,5 m, sempre o alcance normal.

export const ITEMS_PHB: ItemDef[] = [
  // ---------- armas simples corpo a corpo ----------
  { id: 'club', name: 'Clava', type: 'weapon', slot: 'mainHand', icon: '!', weight: 2, value: 0.1, damage: '1d4', damageType: 'contundente', props: ['light'], desc: 'Pedaço de madeira pesado numa ponta. Leve.', look: { material: 'wood', color: '#6b4f33', shape: 'mace' } },
  { id: 'greatclub', name: 'Clava Grande', type: 'weapon', slot: 'mainHand', icon: '!', weight: 10, value: 0.2, damage: '1d8', damageType: 'contundente', props: ['twoHanded'], desc: 'Tronco grosso e nodoso, usado com as duas mãos.', look: { material: 'wood', color: '#5a4030', shape: 'mace' } },
  { id: 'javelin', name: 'Azagaia', type: 'weapon', slot: 'mainHand', icon: '|', weight: 2, value: 0.5, damage: '1d6', damageType: 'perfurante', props: ['thrown'], range: 6, desc: 'Lança leve feita para arremesso (9/36 m).', look: { material: 'wood', color: '#8b6a45', shape: 'spear' } },
  { id: 'light_hammer', name: 'Martelo Leve', type: 'weapon', slot: 'mainHand', icon: 'T', weight: 2, value: 2, damage: '1d4', damageType: 'contundente', props: ['light', 'thrown'], range: 4, desc: 'Martelo pequeno, bom de arremessar (6/18 m). Leve.', look: { material: 'steel', color: '#9ea7b3', shape: 'mace' } },
  { id: 'sickle', name: 'Foice Curta', type: 'weapon', slot: 'mainHand', icon: '?', weight: 2, value: 1, damage: '1d4', damageType: 'cortante', props: ['light'], desc: 'Lâmina curva de colheita, usada também por druidas. Leve.', look: { material: 'steel', color: '#b0b8c1', shape: 'dagger' } },

  // ---------- armas simples à distância ----------
  { id: 'light_crossbow', name: 'Besta Leve', type: 'weapon', slot: 'mainHand', icon: '}', weight: 5, value: 25, damage: '1d8', damageType: 'perfurante', props: ['ranged', 'loading', 'twoHanded'], range: 16, desc: 'Besta de recarga simples (24/96 m). Usa virotes; recarga: um disparo por ação.', look: { material: 'wood', color: '#7a5a3a', shape: 'crossbow' } },
  { id: 'dart', name: 'Dardo', type: 'weapon', slot: 'mainHand', icon: '-', weight: 0.25, value: 0.05, damage: '1d4', damageType: 'perfurante', props: ['finesse', 'thrown', 'ranged'], range: 4, desc: 'Pequeno projétil de arremesso com acuidade (6/18 m).', look: { material: 'steel', color: '#c9d1d9', shape: 'dagger' } },
  { id: 'sling', name: 'Funda', type: 'weapon', slot: 'mainHand', icon: '~', weight: 0, value: 0.1, damage: '1d4', damageType: 'contundente', props: ['ranged'], range: 6, desc: 'Tira de couro que lança pedras ou balas (9/36 m).', look: { material: 'leather', color: '#6e4a2e', shape: 'sling', hang: true } },

  // ---------- armas marciais corpo a corpo ----------
  { id: 'battleaxe', name: 'Machado de Batalha', type: 'weapon', slot: 'mainHand', icon: 'P', weight: 4, value: 10, damage: '1d8', damageType: 'cortante', props: ['versatile'], desc: 'Machado de guerra de uma lâmina. Versátil (1d10 com as duas mãos).', look: { material: 'steel', color: '#b0b8c1', shape: 'axe' } },
  { id: 'flail', name: 'Mangual', type: 'weapon', slot: 'mainHand', icon: '&', weight: 2, value: 10, damage: '1d8', damageType: 'contundente', desc: 'Bola de ferro presa ao cabo por uma corrente.', look: { material: 'steel', color: '#9ea7b3', shape: 'mace' } },
  { id: 'glaive', name: 'Glaive', type: 'weapon', slot: 'mainHand', icon: '|', weight: 6, value: 20, damage: '1d10', damageType: 'cortante', props: ['heavy', 'reach', 'twoHanded'], desc: 'Lâmina larga numa haste longa. Pesada, alcance (3 m), duas mãos.', look: { material: 'steel', color: '#c3cad3', shape: 'spear' } },
  { id: 'halberd', name: 'Alabarda', type: 'weapon', slot: 'mainHand', icon: '|', weight: 6, value: 20, damage: '1d10', damageType: 'cortante', props: ['heavy', 'reach', 'twoHanded'], desc: 'Machado com ponta de lança numa haste. Pesada, alcance (3 m), duas mãos.', look: { material: 'steel', color: '#c3cad3', shape: 'spear' } },
  { id: 'lance', name: 'Lança de Montaria', type: 'weapon', slot: 'mainHand', icon: '|', weight: 6, value: 10, damage: '1d12', damageType: 'perfurante', props: ['reach'], desc: 'Alcance (3 m). Desvantagem contra alvo a 1,5 m; exige as duas mãos se não estiver montado.', look: { material: 'wood', color: '#8b6a45', shape: 'spear' } },
  { id: 'maul', name: 'Malho', type: 'weapon', slot: 'mainHand', icon: 'T', weight: 10, value: 10, damage: '2d6', damageType: 'contundente', props: ['heavy', 'twoHanded'], desc: 'Marreta enorme de guerra. Pesada, duas mãos.', look: { material: 'steel', color: '#8a929c', shape: 'mace' } },
  { id: 'morningstar', name: 'Maça Estrela', type: 'weapon', slot: 'mainHand', icon: '*', weight: 4, value: 15, damage: '1d8', damageType: 'perfurante', desc: 'Cabeça de ferro cravejada de espinhos.', look: { material: 'steel', color: '#9ea7b3', shape: 'mace' } },
  { id: 'pike', name: 'Pique', type: 'weapon', slot: 'mainHand', icon: '|', weight: 18, value: 5, damage: '1d10', damageType: 'perfurante', props: ['heavy', 'reach', 'twoHanded'], desc: 'Lança muito longa de infantaria. Pesada, alcance (3 m), duas mãos.', look: { material: 'wood', color: '#7a5a3a', shape: 'spear' } },
  { id: 'rapier', name: 'Rapieira', type: 'weapon', slot: 'mainHand', icon: '/', weight: 2, value: 25, damage: '1d8', damageType: 'perfurante', props: ['finesse'], desc: 'Espada fina e pontuda de duelista. Acuidade.', look: { material: 'steel', color: '#e6edf3', shape: 'sword' } },
  { id: 'scimitar', name: 'Cimitarra', type: 'weapon', slot: 'mainHand', icon: ')', weight: 3, value: 25, damage: '1d6', damageType: 'cortante', props: ['finesse', 'light'], desc: 'Lâmina curva e ágil. Acuidade, leve.', look: { material: 'steel', color: '#d0d7de', shape: 'sword' } },
  { id: 'trident', name: 'Tridente', type: 'weapon', slot: 'mainHand', icon: 'W', weight: 4, value: 5, damage: '1d6', damageType: 'perfurante', props: ['thrown', 'versatile'], range: 4, desc: 'Forcado de três pontas. Arremesso (6/18 m), versátil (1d8).', look: { material: 'steel', color: '#b0b8c1', shape: 'spear' } },
  { id: 'war_pick', name: 'Picareta de Guerra', type: 'weapon', slot: 'mainHand', icon: 'F', weight: 2, value: 5, damage: '1d8', damageType: 'perfurante', desc: 'Bico de ferro feito para furar armaduras.', look: { material: 'steel', color: '#9ea7b3', shape: 'mace' } },
  { id: 'warhammer', name: 'Martelo de Guerra', type: 'weapon', slot: 'mainHand', icon: 'T', weight: 2, value: 15, damage: '1d8', damageType: 'contundente', props: ['versatile'], desc: 'Martelo de combate. Versátil (1d10 com as duas mãos).', look: { material: 'steel', color: '#9ea7b3', shape: 'mace' } },
  { id: 'whip', name: 'Chicote', type: 'weapon', slot: 'mainHand', icon: 'S', weight: 3, value: 2, damage: '1d4', damageType: 'cortante', props: ['finesse', 'reach'], desc: 'Tira longa de couro trançado. Acuidade, alcance (3 m).', look: { material: 'leather', color: '#5a3d26', shape: 'whip' } },

  // ---------- armas marciais à distância ----------
  { id: 'blowgun', name: 'Zarabatana', type: 'weapon', slot: 'mainHand', icon: '-', weight: 1, value: 10, damage: '1', damageType: 'perfurante', props: ['ranged', 'loading'], range: 5, desc: 'Tubo que dispara agulhas (7,5/30 m). Recarga: um disparo por ação.', look: { material: 'wood', color: '#8b6a45', shape: 'blowgun' } },
  { id: 'hand_crossbow', name: 'Besta de Mão', type: 'weapon', slot: 'mainHand', icon: '}', weight: 3, value: 75, damage: '1d6', damageType: 'perfurante', props: ['ranged', 'loading', 'light'], range: 6, desc: 'Besta pequena de uma mão (9/36 m). Leve; recarga: um disparo por ação.', look: { material: 'wood', color: '#5a4030', shape: 'crossbow' } },
  { id: 'heavy_crossbow', name: 'Besta Pesada', type: 'weapon', slot: 'mainHand', icon: '}', weight: 18, value: 50, damage: '1d10', damageType: 'perfurante', props: ['ranged', 'loading', 'heavy', 'twoHanded'], range: 20, desc: 'Besta grande e potente (30/120 m). Pesada, duas mãos, recarga.', look: { material: 'wood', color: '#5a4030', shape: 'crossbow' } },
  { id: 'net', name: 'Rede', type: 'weapon', slot: 'mainHand', icon: '#', weight: 3, value: 1, props: ['ranged', 'thrown'], range: 1, desc: 'Arremesso (1,5/4,5 m). Contém uma criatura Grande ou menor; escapar exige For CD 10 ou 5 de dano cortante. Não causa dano.', look: { material: 'cloth', color: '#a89a7a', shape: 'net', hang: true } },

  // ---------- munição ----------
  { id: 'crossbow_bolts', name: 'Virotes (20)', type: 'ammo', icon: '{', weight: 1.5, value: 1, desc: 'Munição para bestas.' },

  // ---------- armaduras ----------
  { id: 'hide', name: 'Gibão de Peles', type: 'armor', slot: 'chest', icon: '(', weight: 12, value: 10, armor: { base: 12, dexMax: 2, kind: 'medium' }, desc: 'Peles grossas costuradas. CA 12 + Des (máx. 2).', look: { material: 'fur', color: '#7a5a3a' } },
  { id: 'scale_mail', name: 'Brunea', type: 'armor', slot: 'chest', icon: '[', weight: 45, value: 50, armor: { base: 14, dexMax: 2, kind: 'medium', noisy: true }, desc: 'Casaco coberto de escamas de metal. CA 14 + Des (máx. 2). Desvantagem em Furtividade.', look: { material: 'chain', color: '#a0a8b2' } },
  { id: 'breastplate', name: 'Peitoral', type: 'armor', slot: 'chest', icon: '[', weight: 20, value: 400, armor: { base: 14, dexMax: 2, kind: 'medium' }, desc: 'Couraça de metal sobre couro macio. CA 14 + Des (máx. 2), sem penalidade em Furtividade.', look: { material: 'plate', color: '#c3cad3' } },
  { id: 'half_plate', name: 'Meia-Armadura', type: 'armor', slot: 'chest', icon: '[', weight: 40, value: 750, armor: { base: 15, dexMax: 2, kind: 'medium', noisy: true }, desc: 'Placas no tronco e grevas. CA 15 + Des (máx. 2). Desvantagem em Furtividade.', look: { material: 'plate', color: '#b8c0c9' } },
  { id: 'ring_mail', name: 'Cota de Anéis', type: 'armor', slot: 'chest', icon: '[', weight: 40, value: 30, armor: { base: 14, dexMax: 0, kind: 'heavy', noisy: true }, desc: 'Couro com anéis pesados presos. CA 14. Desvantagem em Furtividade.', look: { material: 'chain', color: '#8a929c' } },
  { id: 'splint', name: 'Cota de Talas', type: 'armor', slot: 'chest', icon: '[', weight: 60, value: 200, armor: { base: 17, dexMax: 0, kind: 'heavy', noisy: true, str: 15 }, desc: 'Tiras verticais de metal sobre couro. CA 17; exige For 15. Desvantagem em Furtividade.', look: { material: 'plate', color: '#a0a8b2' } },

  // ---------- pacotes ----------
  { id: 'burglars_pack', name: 'Pacote de Assaltante', type: 'misc', icon: '&', weight: 44.5, value: 16, desc: 'Mochila, 1.000 esferas de metal, 3 m de linha, sino, 5 velas, pé de cabra, martelo, 10 pítons, lanterna coberta, 2 frascos de óleo, 5 dias de rações, caixa de fogo, cantil e 15 m de corda.' },
  { id: 'diplomats_pack', name: 'Pacote de Diplomata', type: 'misc', icon: '&', weight: 36, value: 39, desc: 'Baú, 2 estojos para mapas e pergaminhos, trajes finos, tinta, pena, lâmpada, 2 frascos de óleo, 5 folhas de papel, perfume, lacre e sabão.' },
  { id: 'dungeoneers_pack', name: 'Pacote de Aventureiro', type: 'misc', icon: '&', weight: 61.5, value: 12, desc: 'Mochila, pé de cabra, martelo, 10 pítons, 10 tochas, caixa de fogo, 10 dias de rações, cantil e 15 m de corda de cânhamo.' },
  { id: 'entertainers_pack', name: 'Pacote de Artista', type: 'misc', icon: '&', weight: 38, value: 40, desc: 'Mochila, saco de dormir, 2 fantasias, 5 velas, 5 dias de rações, cantil e kit de disfarce.' },
  { id: 'explorers_pack', name: 'Pacote de Explorador', type: 'misc', icon: '&', weight: 59, value: 10, desc: 'Mochila, saco de dormir, kit de refeição, caixa de fogo, 10 tochas, 10 dias de rações, cantil e 15 m de corda de cânhamo.' },
  { id: 'priests_pack', name: 'Pacote de Sacerdote', type: 'misc', icon: '&', weight: 24, value: 19, desc: 'Mochila, cobertor, 10 velas, caixa de fogo, caixa de esmolas, 2 blocos de incenso, incensário, vestes, 2 dias de rações e cantil.' },
  { id: 'scholars_pack', name: 'Pacote de Estudioso', type: 'misc', icon: '&', weight: 10, value: 40, desc: 'Mochila, livro de estudo, tinta, pena, 10 folhas de pergaminho, saquinho de areia e faca pequena.' },

  // ---------- focos e ferramentas de classe ----------
  { id: 'arcane_focus', name: 'Foco Arcano (cristal)', type: 'misc', icon: '*', weight: 1, value: 10, desc: 'Cristal lapidado que canaliza magia arcana. Substitui componentes materiais sem custo.' },
  { id: 'druidic_focus', name: 'Foco Druídico (ramo de visco)', type: 'misc', icon: '*', weight: 0, value: 1, desc: 'Ramo sagrado usado por druidas como foco de conjuração.' },
  { id: 'holy_symbol', name: 'Símbolo Sagrado (amuleto)', type: 'amulet', slot: 'neck', icon: '"', weight: 1, value: 5, desc: 'Emblema de uma divindade. Clérigos e paladinos o usam como foco de conjuração.', look: { material: 'gold', color: '#d9b24a' } },
  { id: 'component_pouch', name: 'Bolsa de Componentes', type: 'misc', icon: '%', weight: 2, value: 25, desc: 'Bolsinha com compartimentos cheios de componentes materiais comuns de magias.' },
  { id: 'spellbook', name: 'Grimório', type: 'misc', icon: '+', weight: 3, value: 50, desc: 'Livro encadernado em couro onde o mago registra suas magias.' },
  { id: 'musical_instrument', name: 'Instrumento Musical (alaúde)', type: 'misc', icon: '9', weight: 2, value: 35, desc: 'Alaúde de cordas. Bardos podem usá-lo como foco de conjuração.' },

  // ---------- roupas ----------
  { id: 'common_clothes', name: 'Trajes Comuns', type: 'misc', icon: '(', weight: 3, value: 0.5, desc: 'Camisa, calças ou saia, e um cinto simples.' },
  { id: 'fine_clothes', name: 'Trajes Finos', type: 'misc', icon: '(', weight: 6, value: 15, desc: 'Roupas caras e bem cortadas, próprias da nobreza.' },
  { id: 'travelers_clothes', name: 'Trajes de Viajante', type: 'misc', icon: '(', weight: 4, value: 2, desc: 'Botas, capa e roupas resistentes para a estrada.' },
  { id: 'costume', name: 'Fantasia', type: 'misc', icon: '(', weight: 4, value: 5, desc: 'Traje de palco chamativo para apresentações.' },
  { id: 'vestments', name: 'Vestes', type: 'misc', icon: '(', weight: 4, value: 1, desc: 'Vestimenta cerimonial de um templo.' },

  // ---------- itens de antecedentes ----------
  { id: 'belt_pouch', name: 'Algibeira', type: 'misc', icon: '%', weight: 1, value: 0.5, desc: 'Bolsa de cinto de pano ou couro para moedas e miudezas.' },
  { id: 'prayer_book', name: 'Livro de Orações', type: 'misc', icon: '+', weight: 5, value: 25, desc: 'Livro com preces e hinos da sua fé.' },
  { id: 'incense', name: 'Vareta de Incenso', type: 'misc', icon: '\'', weight: 0, value: 0.01, desc: 'Queima devagar com fumaça perfumada.' },
  { id: 'ink_and_pen', name: 'Tinta e Pena', type: 'misc', icon: '~', weight: 0, value: 10, desc: 'Um frasco de tinta preta e uma pena de escrita.' },
  { id: 'small_knife', name: 'Faca Pequena', type: 'misc', icon: '-', weight: 0.5, value: 0.1, desc: 'Faquinha de uso diário. Não é uma arma de verdade.' },
  { id: 'trinket', name: 'Bugiganga', type: 'misc', icon: '?', weight: 0, value: 0, desc: 'Um objeto curioso e misterioso, sem valor aparente.' },
  { id: 'artisans_tools', name: 'Ferramentas de Artesão', type: 'misc', icon: '{', weight: 5, value: 10, desc: 'Conjunto de ferramentas de um ofício (ferreiro, carpinteiro, oleiro...).' },
  { id: 'guild_letter', name: 'Carta de Apresentação da Guilda', type: 'misc', icon: '?', weight: 0, value: 0, desc: 'Recomendação assinada pela sua guilda.' },
  { id: 'disguise_kit', name: 'Kit de Disfarce', type: 'misc', icon: '{', weight: 3, value: 25, desc: 'Cosméticos, tintura de cabelo e acessórios para mudar a aparência.' },
  { id: 'forgery_kit', name: 'Kit de Falsificação', type: 'misc', icon: '{', weight: 5, value: 15, desc: 'Papéis, tintas, selos e lacres para imitar documentos.' },
  { id: 'con_tools', name: 'Ferramentas de Trapaça', type: 'misc', icon: '{', weight: 1, value: 0, desc: 'O kit do golpista: dados viciados, cartas marcadas ou frascos de "elixir".' },
  { id: 'crowbar', name: 'Pé de Cabra', type: 'misc', icon: '/', weight: 5, value: 2, desc: 'Barra de ferro. Vantagem em testes de Força onde a alavanca ajuda.' },
  { id: 'herbalism_kit', name: 'Kit de Herbalismo', type: 'misc', icon: '{', weight: 3, value: 5, desc: 'Tesouras, almofariz e frascos para preparar ervas, antídotos e poções de cura.' },
  { id: 'scroll_case_notes', name: 'Estojo com Anotações', type: 'misc', icon: '?', weight: 1, value: 1, desc: 'Tubo de pergaminhos cheio de notas de estudos e orações.' },
  { id: 'winter_blanket', name: 'Cobertor de Inverno', type: 'misc', icon: '#', weight: 3, value: 0.5, desc: 'Cobertor grosso de lã.' },
  { id: 'hunting_trap', name: 'Armadilha de Caça', type: 'misc', icon: '^', weight: 25, value: 5, desc: 'Mandíbulas de ferro: prende quem pisa (1d4 perfurante; For CD 13 para soltar).' },
  { id: 'animal_trophy', name: 'Troféu de Animal', type: 'treasure', icon: '&', weight: 1, value: 0, desc: 'Uma garra, presa ou pele de um animal que você abateu.' },
  { id: 'shovel', name: 'Pá', type: 'misc', icon: '/', weight: 5, value: 2, desc: 'Pá de cavar com cabo de madeira.' },
  { id: 'iron_pot', name: 'Panela de Ferro', type: 'misc', icon: 'u', weight: 10, value: 2, desc: 'Panelão de ferro fundido.' },
  { id: 'silk_rope', name: 'Corda de Seda (15 m)', type: 'misc', icon: '&', weight: 5, value: 10, desc: 'Corda leve e resistente.' },
  { id: 'lucky_charm', name: 'Amuleto da Sorte', type: 'misc', icon: '"', weight: 0, value: 0, desc: 'Um pé de coelho, uma pedra furada ou outro talismã de marinheiro.' },
  { id: 'signet_ring', name: 'Anel de Sinete', type: 'treasure', icon: '=', weight: 0, value: 5, desc: 'Anel com o brasão da sua família, usado para lacrar cartas.' },
  { id: 'pedigree_scroll', name: 'Pergaminho de Linhagem', type: 'misc', icon: '?', weight: 0, value: 0, desc: 'Documento que comprova sua ascendência nobre.' },
  { id: 'city_map', name: 'Mapa da Cidade', type: 'misc', icon: '?', weight: 0, value: 0, desc: 'Mapa da cidade onde você cresceu.' },
  { id: 'pet_mouse', name: 'Camundongo de Estimação', type: 'misc', icon: 'r', weight: 0, value: 0, desc: 'Um ratinho manso que vive no seu bolso.' },
  { id: 'parents_token', name: 'Lembrança dos Pais', type: 'misc', icon: '"', weight: 0, value: 0, desc: 'Um objetinho que guarda a memória dos seus pais.' },
  { id: 'rank_insignia', name: 'Insígnia de Patente', type: 'misc', icon: '"', weight: 0, value: 0, desc: 'Distintivo da patente que você tinha no exército.' },
  { id: 'enemy_trophy', name: 'Troféu de Inimigo', type: 'treasure', icon: '&', weight: 1, value: 0, desc: 'Lembrança tirada de um inimigo caído: uma lâmina partida, um estandarte rasgado...' },
  { id: 'admirer_favor', name: 'Presente de um Admirador', type: 'misc', icon: '"', weight: 0, value: 0, desc: 'Carta de amor, mecha de cabelo ou bijuteria dada por um fã.' },
  { id: 'colleague_letter', name: 'Carta de um Colega Falecido', type: 'misc', icon: '?', weight: 0, value: 0, desc: 'Carta com uma pergunta que você ainda não conseguiu responder.' },
];
