import type { ItemDef, ItemInstance } from './types';
import { ITEMS_PHB } from './dnd/itens';
import { ITEMS_RAVENLOFT } from './dnd/itens_ravenloft';
import { ITEMS_MAGIC } from './dnd/itens_magicos';

// Catálogo de itens baseado no SRD 5.2 (CC-BY-4.0) + alguns itens próprios.
// O mestre pode dar qualquer um destes a um personagem, NPC ou baú.

const W = (d: ItemDef) => d;
export const COLOSSAL_SWORD = 'colossal_sword';

export const ITEMS: Record<string, ItemDef> = Object.fromEntries(
  [
    // ---------- armas ----------
    W({ id: COLOSSAL_SWORD, name: 'Espada Colossal', type: 'weapon', slot: 'mainHand', icon: '|', weight: 6, value: 50, damage: '2d6', damageType: 'cortante', props: ['heavy', 'twoHanded'], requiresFreeHands: true, desc: 'Montante de Lord Black Sabaath. Exige os dois espaços de mão livres e ocupa ambos enquanto equipado.', look: { material: 'steel', color: '#9ea7b3', shape: 'greatsword' } }),
    W({ id: 'dagger', name: 'Adaga', type: 'weapon', slot: 'mainHand', icon: '-', weight: 1, value: 2, damage: '1d4', damageType: 'perfurante', props: ['finesse', 'light', 'thrown'], range: 4, desc: 'Lâmina curta e fácil de esconder. Leve, de acuidade e arremessável (6/18 m).', look: { material: 'steel', color: '#c9d1d9', shape: 'dagger' } }),
    W({ id: 'shortsword', name: 'Espada Curta', type: 'weapon', slot: 'mainHand', icon: '/', weight: 2, value: 10, damage: '1d6', damageType: 'perfurante', props: ['finesse', 'light'], desc: 'Arma favorita de ladinos e duelistas. Leve e de acuidade.', look: { material: 'steel', color: '#d0d7de', shape: 'sword' } }),
    W({ id: 'longsword', name: 'Espada Longa', type: 'weapon', slot: 'mainHand', icon: '/', weight: 3, value: 15, damage: '1d8', damageType: 'cortante', props: ['versatile'], desc: 'Lâmina reta de dois gumes. Versátil (1d10 com as duas mãos).', look: { material: 'steel', color: '#e6edf3', shape: 'longsword' } }),
    W({ id: 'greatsword', name: 'Montante', type: 'weapon', slot: 'mainHand', icon: '|', weight: 6, value: 50, damage: '2d6', damageType: 'cortante', props: ['heavy', 'twoHanded'], desc: 'Espada enorme, de duas mãos. Pesada.', look: { material: 'steel', color: '#e6edf3', shape: 'greatsword' } }),
    W({ id: 'mace', name: 'Maça', type: 'weapon', slot: 'mainHand', icon: '!', weight: 4, value: 5, damage: '1d6', damageType: 'contundente', desc: 'Cabeça de ferro com flanges. Simples e confiável.', look: { material: 'steel', color: '#9ea7b3', shape: 'mace' } }),
    W({ id: 'handaxe', name: 'Machadinha', type: 'weapon', slot: 'mainHand', icon: '7', weight: 2, value: 5, damage: '1d6', damageType: 'cortante', props: ['light', 'thrown'], range: 4, desc: 'Machado pequeno de arremesso (6/18 m).', look: { material: 'steel', color: '#b0b8c1', shape: 'axe' } }),
    W({ id: 'greataxe', name: 'Machado Grande', type: 'weapon', slot: 'mainHand', icon: 'P', weight: 7, value: 30, damage: '1d12', damageType: 'cortante', props: ['heavy', 'twoHanded'], desc: 'Machado brutal de duas mãos.', look: { material: 'steel', color: '#b0b8c1', shape: 'greataxe' } }),
    W({ id: 'spear', name: 'Lança', type: 'weapon', slot: 'mainHand', icon: '|', weight: 3, value: 1, damage: '1d6', damageType: 'perfurante', props: ['thrown', 'versatile'], range: 4, desc: 'Haste longa com ponta de ferro. Arremessável.', look: { material: 'wood', color: '#8b6a45', shape: 'spear' } }),
    W({ id: 'quarterstaff', name: 'Bordão', type: 'weapon', slot: 'mainHand', icon: '|', weight: 4, value: 0.2, damage: '1d6', damageType: 'contundente', props: ['versatile'], desc: 'Cajado de madeira. Muitos magos o usam como foco.', look: { material: 'wood', color: '#7a5a3a', shape: 'staff' } }),
    W({ id: 'shortbow', name: 'Arco Curto', type: 'weapon', slot: 'mainHand', icon: ')', weight: 2, value: 25, damage: '1d6', damageType: 'perfurante', props: ['ranged', 'twoHanded'], range: 16, desc: 'Arco leve. Alcance 24/96 m.', look: { material: 'wood', color: '#8b6a45', shape: 'bow' } }),
    W({ id: 'longbow', name: 'Arco Longo', type: 'weapon', slot: 'mainHand', icon: '}', weight: 2, value: 50, damage: '1d8', damageType: 'perfurante', props: ['ranged', 'heavy', 'twoHanded'], range: 30, desc: 'Arco alto de teixo. Alcance 45/180 m.', look: { material: 'wood', color: '#6b4f33', shape: 'bow' } }),
    W({ id: 'claws', name: 'Garras', type: 'weapon', slot: 'mainHand', icon: 'v', weight: 0, value: 0, damage: '1d6', damageType: 'cortante', props: ['finesse'], desc: 'Arma natural da criatura.', look: { material: 'bone', color: '#d8d0c0', shape: 'none' } }),
W({ id: 'golpe_natural', name: 'Golpe Natural', type: 'weapon', slot: 'mainHand', icon: 'v', weight: 0, value: 0, damage: '1d8', damageType: 'cortante', desc: 'Arma natural: garra, mordida ou toque.', look: { material: 'bone', color: '#d8d0c0', shape: 'none' } }),
    W({ id: 'garras_brutais', name: 'Garras Brutais', type: 'weapon', slot: 'mainHand', icon: 'v', weight: 0, value: 0, damage: '1d12', damageType: 'cortante', desc: 'Arma natural de um monstro forte.', look: { material: 'bone', color: '#d8d0c0', shape: 'none' } }),
    // ---------- equipamento das figuras de Baróvia (malha própria) ----------
    W({ id: 'espada_sombria', name: 'Espada Sombria', type: 'weapon', slot: 'mainHand', icon: '/', weight: 3, value: 15, damage: '1d8', damageType: 'cortante', props: ['versatile'], desc: 'Espada longa de guarda retorcida, da armadura de Baróvia. Versátil (1d10 com as duas mãos).', look: { material: 'steel', color: '#6d6a68', shape: 'longsword', prop: 'espada-sombria' } }),
    W({ id: 'escudo_sombrio', name: 'Escudo Sombrio', type: 'shield', slot: 'offHand', icon: ']', weight: 6, value: 10, armor: { base: 2, dexMax: null, kind: 'shield' }, desc: 'Escudo negro com uma cruz florida em relevo. +2 CA.', look: { material: 'steel', color: '#3a3532', prop: 'escudo-sombrio' } }),
    W({ id: 'espada_enferrujada', name: 'Espada Enferrujada', type: 'weapon', slot: 'mainHand', icon: '/', weight: 2, value: 2, damage: '1d6', damageType: 'perfurante', props: ['finesse', 'light'], desc: 'Espada curta comida pela ferrugem. Leve e de acuidade.', look: { material: 'steel', color: '#8a5636', shape: 'sword', prop: 'espada-enferrujada' } }),
    W({ id: 'escudo_quebrado', name: 'Escudo Lascado', type: 'shield', slot: 'offHand', icon: ']', weight: 6, value: 3, armor: { base: 2, dexMax: null, kind: 'shield' }, desc: 'Escudo redondo rachado e enferrujado, mas ainda firme. +2 CA.', look: { material: 'wood', color: '#6a4632', prop: 'escudo-quebrado' } }),
    W({ id: 'pa_coveiro', name: 'Pá de Coveiro', type: 'weapon', slot: 'mainHand', icon: '/', weight: 5, value: 2, damage: '1d6', damageType: 'contundente', props: ['versatile'], desc: 'Pá de cavar covas. Serve de porrete numa briga.', look: { material: 'wood', color: '#5f4a38', shape: 'mace', prop: 'pa-de-coveiro' } }),
    W({ id: 'remo', name: 'Remo', type: 'weapon', slot: 'mainHand', icon: '|', weight: 4, value: 0.2, damage: '1d6', damageType: 'contundente', props: ['versatile'], desc: 'Remo gasto do lago Zarovich. Bate como um bordão.', look: { material: 'wood', color: '#6b5138', shape: 'staff', prop: 'remo' } }),
    W({ id: 'rede_pesca', name: 'Rede de Pesca', type: 'weapon', slot: 'mainHand', icon: '#', weight: 3, value: 1, props: ['ranged', 'thrown'], range: 1, desc: 'Arremesso (1,5/4,5 m). Contém uma criatura Grande ou menor; escapar exige For CD 10 ou 5 de dano cortante. Não causa dano.', look: { material: 'cloth', color: '#8d8466', shape: 'none', prop: 'rede-de-pesca', hang: true } }),
    W({ id: 'bite', name: 'Presas Venenosas', type: 'weapon', slot: 'mainHand', icon: 'v', weight: 0, value: 0, damage: '1d8+1d6', damageType: 'perfurante + veneno', desc: 'Mordida venenosa.', look: { material: 'bone', color: '#d8d0c0', shape: 'none' } }),
    W({ id: 'ember_blade', name: 'Lâmina de Brasa', type: 'weapon', slot: 'mainHand', icon: '/', weight: 3, value: 900, damage: '1d8+1d6', damageType: 'cortante + fogo', props: ['versatile'], desc: 'Espada longa forjada em pedra-brasa. A lâmina arde sem se consumir (+1d6 de fogo).', look: { material: 'fire', color: '#ff8a2a', shape: 'longsword' } }),

    // ---------- armaduras ----------
    W({ id: 'padded', name: 'Gibão Acolchoado', type: 'armor', slot: 'chest', icon: '(', weight: 8, value: 5, armor: { base: 11, dexMax: null, kind: 'light' }, desc: 'Camadas de tecido grosso. CA 11 + Des.', look: { material: 'cloth', color: '#7d6b55' } }),
    W({ id: 'leather', name: 'Armadura de Couro', type: 'armor', slot: 'chest', icon: '(', weight: 10, value: 10, armor: { base: 11, dexMax: null, kind: 'light' }, desc: 'Couro endurecido em óleo. CA 11 + Des.', look: { material: 'leather', color: '#6e4a2e' } }),
    W({ id: 'studded', name: 'Couro Batido', type: 'armor', slot: 'chest', icon: '(', weight: 13, value: 45, armor: { base: 12, dexMax: null, kind: 'light' }, desc: 'Couro reforçado com rebites. CA 12 + Des.', look: { material: 'leather', color: '#4f3826' } }),
    W({ id: 'chain_shirt', name: 'Camisão de Malha', type: 'armor', slot: 'chest', icon: '[', weight: 20, value: 50, armor: { base: 13, dexMax: 2, kind: 'medium' }, desc: 'Anéis de metal entrelaçados sob a roupa. CA 13 + Des (máx. 2).', look: { material: 'chain', color: '#aab2bd' } }),
    W({ id: 'chain_mail', name: 'Cota de Malha', type: 'armor', slot: 'chest', icon: '[', weight: 55, value: 75, armor: { base: 16, dexMax: 0, kind: 'heavy', noisy: true, str: 13 }, desc: 'Malha completa sobre acolchoado. CA 16.', look: { material: 'chain', color: '#c3cad3' } }),
    W({ id: 'plate', name: 'Armadura de Placas', type: 'armor', slot: 'chest', icon: '[', weight: 65, value: 1500, armor: { base: 18, dexMax: 0, kind: 'heavy', noisy: true, str: 15 }, desc: 'Placas de aço moldadas. CA 18.', look: { material: 'plate', color: '#d8dee6' } }),
    W({ id: 'dark_plate', name: 'Placas Sombrias', type: 'armor', slot: 'chest', icon: '[', weight: 65, value: 2000, armor: { base: 18, dexMax: 0, kind: 'heavy', noisy: true, str: 15 }, desc: 'Placas enegrecidas por um ritual esquecido. CA 18.', look: { material: 'plate', color: '#3c3f52' } }),
    W({ id: 'robe', name: 'Manto de Viajante', type: 'armor', slot: 'chest', icon: '(', weight: 4, value: 1, desc: 'Manto simples com capuz. Não protege, mas esquenta.', look: { material: 'cloth', color: '#3d4a7a' } }),
    W({ id: 'mage_robe', name: 'Túnica Arcana', type: 'armor', slot: 'chest', icon: '(', weight: 4, value: 20, desc: 'Túnica bordada com runas prateadas.', look: { material: 'cloth', color: '#4b3a8c' } }),
    W({ id: 'shield', name: 'Escudo', type: 'shield', slot: 'offHand', icon: ']', weight: 6, value: 10, armor: { base: 2, dexMax: null, kind: 'shield' }, desc: 'Escudo de madeira com aro de ferro. +2 CA.', look: { material: 'wood', color: '#6b4f33' } }),
    W({ id: 'steel_shield', name: 'Escudo de Aço', type: 'shield', slot: 'offHand', icon: ']', weight: 8, value: 30, armor: { base: 2, dexMax: null, kind: 'shield' }, desc: 'Escudo de aço polido. +2 CA.', look: { material: 'plate', color: '#c9d1d9' } }),
    W({ id: 'helm', name: 'Elmo de Ferro', type: 'helm', slot: 'head', icon: '^', weight: 3, value: 10, desc: 'Elmo aberto de ferro.', look: { material: 'plate', color: '#b8c0c9', shape: 'helm' } }),
    W({ id: 'coif', name: 'Coifa de Malha', type: 'helm', slot: 'head', icon: '^', weight: 2, value: 8, desc: 'Capuz de anéis de metal que cobre cabeça e ombros.', look: { material: 'chain', color: '#aab2bd', shape: 'coif' } }),
    W({ id: 'hood', name: 'Capuz', type: 'helm', slot: 'head', icon: '^', weight: 1, value: 1, desc: 'Capuz de lã escura.', look: { material: 'cloth', color: '#2f3545', shape: 'hood' } }),
    W({ id: 'crown_embers', name: 'Coroa de Brasas', type: 'helm', slot: 'head', icon: '^', weight: 2, value: 1200, desc: 'Um aro de fogo que flutua sobre a cabeça.', look: { material: 'fire', color: '#ff9a3a', shape: 'halo' } }),
    W({ id: 'gloves', name: 'Luvas de Couro', type: 'gloves', slot: 'hands', icon: '%', weight: 1, value: 2, desc: 'Luvas resistentes.', look: { material: 'leather', color: '#5a3d26' } }),
    W({ id: 'gauntlets', name: 'Manoplas', type: 'gloves', slot: 'hands', icon: '%', weight: 3, value: 15, desc: 'Manoplas de placas articuladas.', look: { material: 'plate', color: '#b8c0c9' } }),
    W({ id: 'boots', name: 'Botas de Viagem', type: 'boots', slot: 'feet', icon: '%', weight: 2, value: 2, desc: 'Botas de couro gastas.', look: { material: 'leather', color: '#4a3322' } }),
    W({ id: 'greaves', name: 'Grevas Escuras', type: 'boots', slot: 'feet', icon: '%', weight: 6, value: 25, desc: 'Botas de placas escuras que sobem até o joelho.', look: { material: 'plate', color: '#5d6470' } }),
    W({ id: 'trousers', name: 'Calças de Lã', type: 'misc', slot: 'legs', icon: '%', weight: 1, value: 0.5, desc: 'Calças simples.', look: { material: 'cloth', color: '#3a3328' } }),
    W({ id: 'amulet', name: 'Amuleto de Prata', type: 'amulet', slot: 'neck', icon: '"', weight: 0, value: 25, desc: 'Um pingente com um símbolo sagrado.', look: { material: 'gold', color: '#d8dee6' } }),

    // ---------- comida e poções ----------
    W({ id: 'ration', name: 'Ração de Viagem', type: 'food', icon: '%', weight: 2, value: 0.5, desc: 'Carne seca, frutas e biscoito duro. Um dia de comida.' }),
    W({ id: 'bread', name: 'Pão de Centeio', type: 'food', icon: '%', weight: 0.5, value: 0.1, heal: '1', desc: 'Ainda morno. Recupera 1 PV.' }),
    W({ id: 'apple', name: 'Maçã', type: 'food', icon: '%', weight: 0.2, value: 0.05, heal: '1', desc: 'Vermelha e crocante. Recupera 1 PV.' }),
    W({ id: 'stew', name: 'Ensopado Quente', type: 'food', icon: '%', weight: 1, value: 0.3, heal: '1d4', desc: 'Um cantil de ensopado de cervo. Recupera 1d4 PV.' }),
    W({ id: 'cheese', name: 'Queijo Curado', type: 'food', icon: '%', weight: 0.5, value: 0.1, heal: '1', desc: 'Forte e salgado. Recupera 1 PV.' }),
    W({ id: 'ale', name: 'Odre de Cerveja', type: 'food', icon: '%', weight: 1, value: 0.2, desc: 'Coragem líquida.' }),
    W({ id: 'goodberry', name: 'Fruto Mágico', type: 'potion', icon: '*', weight: 0, value: 0, heal: '1', desc: 'Criado pela magia Bom Fruto. Recupera 1 PV e alimenta por um dia.' }),
    W({ id: 'potion_heal', name: 'Poção de Cura', type: 'potion', icon: '!', weight: 0.5, value: 50, heal: '2d4+2', desc: 'Líquido vermelho que brilha. Recupera 2d4+2 PV.' }),
    W({ id: 'potion_greater', name: 'Poção de Cura Maior', type: 'potion', icon: '!', weight: 0.5, value: 150, heal: '4d4+4', desc: 'Recupera 4d4+4 PV.' }),

    // ---------- moedas padrão (50 moedas pesam 1 lb; dadas pelo mestre, entram na bolsa em po) ----------
    W({ id: 'copper_coin', name: 'Peça de Cobre', coin: 'pc', type: 'treasure', icon: '$', weight: 0.02, value: 0.01, desc: 'A moeda mais miúda: paga um pão, uma vela ou uma caneca de cerveja aguada. 100 pc valem 1 po.', look: { material: 'gold', color: '#b87333' } }),
    W({ id: 'silver_coin', name: 'Peça de Prata', coin: 'pp', type: 'treasure', icon: '$', weight: 0.02, value: 0.1, desc: 'Moeda do povo comum: um dia de trabalho braçal rende 1 pp. 10 pp valem 1 po.', look: { material: 'steel', color: '#c0c0c8' } }),
    W({ id: 'electrum_coin', name: 'Peça de Electro', coin: 'pe', type: 'treasure', icon: '$', weight: 0.02, value: 0.5, desc: 'Liga de ouro e prata, rara e antiga, vinda de tesouros e reinos esquecidos. 2 pe valem 1 po.', look: { material: 'gold', color: '#d8cf8a' } }),
    W({ id: 'gold_coin', name: 'Peça de Ouro', coin: 'po', type: 'treasure', icon: '$', weight: 0.02, value: 1, desc: 'A moeda de referência dos preços: armas, armaduras e serviços são cobrados em po.', look: { material: 'gold', color: '#d4a640' } }),
    W({ id: 'platinum_coin', name: 'Peça de Platina', coin: 'pl', type: 'treasure', icon: '$', weight: 0.02, value: 10, desc: 'Moeda de nobres e grandes negócios, pouco vista nas mãos de aventureiros. 1 pl vale 10 po.', look: { material: 'steel', color: '#dfe6ef' } }),

    // ---------- tesouro e diversos ----------
    W({ id: 'coin_purse', name: 'Bolsa de Moedas', type: 'treasure', icon: '$', weight: 1, value: 15, desc: 'Uma bolsinha tilintando. Cerca de 15 po.' }),
    W({ id: 'ruby', name: 'Rubi', type: 'treasure', icon: '*', weight: 0, value: 100, desc: 'Pedra vermelha lapidada.' }),
    W({ id: 'silver_ring', name: 'Anel de Prata', type: 'treasure', icon: '=', weight: 0, value: 25, desc: 'Gravado com iniciais desconhecidas.' }),
    W({ id: 'gold_idol', name: 'Ídolo de Ouro', type: 'treasure', icon: '&', weight: 3, value: 250, desc: 'Estatueta de uma divindade esquecida.' }),
    W({ id: 'key_rusty', name: 'Chave Enferrujada', type: 'misc', icon: '~', weight: 0.1, value: 0, desc: 'Abre algo, em algum lugar.' }),
    W({ id: 'letter', name: 'Carta Lacrada', type: 'misc', icon: '?', weight: 0, value: 0, desc: 'O lacre tem o brasão de uma casa nobre.' }),
    W({ id: 'map_scrap', name: 'Pedaço de Mapa', type: 'misc', icon: '?', weight: 0, value: 0, desc: 'Mostra uma entrada sob a cachoeira.' }),
    W({ id: 'torch_item', name: 'Tocha', type: 'misc', icon: '\'', weight: 1, value: 0.01, desc: 'Acesa: luz plena em 6 m e penumbra por mais 6 m, por 1 hora.' }),
    W({ id: 'lantern', name: 'Lanterna Coberta', type: 'misc', icon: '\'', weight: 2, value: 5, desc: 'Acesa: luz plena em 9 m e penumbra por mais 9 m; 6 horas por frasco de óleo.' }),
    W({ id: 'lamp', name: 'Lâmpada', type: 'misc', icon: '\'', weight: 1, value: 0.5, desc: 'Acesa: luz plena em 4,5 m e penumbra por mais 9 m; 6 horas por frasco de óleo.' }),
    W({ id: 'candle', name: 'Vela', type: 'misc', icon: '\'', weight: 0, value: 0.01, desc: 'Acesa: luz plena em 1,5 m e penumbra por mais 1,5 m, por 1 hora.' }),
    W({ id: 'rope', name: 'Corda de Cânhamo (15 m)', type: 'misc', icon: '&', weight: 10, value: 1, desc: 'Útil para quase tudo.' }),
    W({ id: 'thieves_tools', name: 'Ferramentas de Ladrão', type: 'misc', icon: '{', weight: 1, value: 25, desc: 'Gazuas, lima e espelhinho.' }),
    W({ id: 'arrows', name: 'Flechas (20)', type: 'ammo', icon: '{', weight: 1, value: 1, desc: 'Munição para arcos.' }),
    W({ id: 'spider_silk', name: 'Seda de Aranha', type: 'treasure', icon: '#', weight: 1, value: 10, desc: 'Fios resistentes e pegajosos. Alquimistas pagam bem.' }),
    W({ id: 'bone_dice', name: 'Dados de Osso', type: 'misc', icon: ':', weight: 0, value: 0.1, desc: 'Viciados? Talvez.' }),
  ].map((d) => [d.id, d]),
);

// Armas, armaduras e equipamento do Livro do Jogador que ainda não existiam no catálogo acima.
for (const d of ITEMS_PHB) if (!ITEMS[d.id]) ITEMS[d.id] = d;
// Equipamento e tesouros da campanha de horror gótico.
for (const d of ITEMS_RAVENLOFT) if (!ITEMS[d.id]) ITEMS[d.id] = d;
// Itens mágicos do SRD (anéis, capas, cintos, armas +1...).
for (const d of ITEMS_MAGIC) if (!ITEMS[d.id]) ITEMS[d.id] = d;

let uidCounter = 0;
export function newUid(prefix = 'i'): string {
  uidCounter = (uidCounter + 1) % 1e6;
  return `${prefix}${Date.now().toString(36)}${uidCounter.toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
}

export function inst(itemId: string, qty = 1): ItemInstance {
  if (!ITEMS[itemId]) throw new Error(`item desconhecido: ${itemId}`);
  return { uid: newUid(), itemId, qty };
}

export const item = (i: ItemInstance | null | undefined): ItemDef | undefined => (i ? ITEMS[i.itemId] : undefined);

export const SLOT_LABEL: Record<string, string> = {
  head: 'Cabeça', neck: 'Pescoço', chest: 'Torso', hands: 'Mãos', legs: 'Calças', feet: 'Pés',
  mainHand: 'Mão principal', offHand: 'Mão secundária', ring1: 'Anel', ring2: 'Anel', cloak: 'Capa', belt: 'Cinto',
};

export const TYPE_LABEL: Record<string, string> = {
  weapon: 'Arma', armor: 'Armadura', shield: 'Escudo', helm: 'Elmo', gloves: 'Luvas', boots: 'Botas',
  amulet: 'Amuleto', ring: 'Anel', cloak: 'Capa', belt: 'Cinto', wondrous: 'Item maravilhoso', food: 'Comida', potion: 'Poção', treasure: 'Tesouro', misc: 'Diversos', ammo: 'Munição',
};
