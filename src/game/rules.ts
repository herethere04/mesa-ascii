import type { Rules } from './types';

// Regras padrão (SRD 5.2). O mestre pode trocar qualquer uma no painel "Regras da casa".
export const DEFAULT_RULES: Rules = {
  diagonal: '5-5-5',
  crit: 'maxPlusRoll',
  initiativeTies: 'dex',
  groupNpcInitiative: false,
  npcDieAtZero: true,
  corpsesLootable: true,
  steal: {
    dc: 'passivePerception',
    maxWeight: 5,
    allowEquipped: false,
    equippedDisadvantage: true,
    quietFailMargin: 0,
    thiefKnowsIfNoticed: true,
    costsActionInCombat: true,
  },
  freeMoveOutOfCombat: false,
  foodHeals: true,
  potion: 'bonus',
  opportunityAttacks: true,
  flanking: true,
  domainMagic: true,
  banTouchOfDeath: true,
  stress: true,
  deadlyMist: true,
  encumbrance: 'basic',
};

export interface RuleField {
  path: string;
  label: string;
  help: string;
  type: 'bool' | 'number' | 'select';
  options?: [string, string][];
}

export const RULE_FIELDS: RuleField[] = [
  { path: 'diagonal', label: 'Movimento diagonal', help: '5-5-5: toda diagonal custa 1,5 m. 5-10-5: a cada duas diagonais, a segunda custa o dobro.', type: 'select', options: [['5-5-5', '5-5-5 (padrão 5e)'], ['5-10-5', '5-10-5 (alternado)']] },
  { path: 'crit', label: 'Acerto crítico', help: 'Como o dano do 20 natural é calculado. Padrão: cada dado de dano conta o valor máximo e soma com uma rolagem normal dos mesmos dados (2d6 = 12 + 2d6). Regra da casa: rola os dados em dobro (2d6 vira 4d6).', type: 'select', options: [['maxPlusRoll', 'Dano máximo + rolagem (padrão)'], ['double', 'Rola os dados em dobro (regra da casa)']] },
  { path: 'initiativeTies', label: 'Empate na iniciativa', help: 'Quem age primeiro quando a iniciativa empata.', type: 'select', options: [['dex', 'Maior Destreza'], ['random', 'Aleatório']] },
  { path: 'groupNpcInitiative', label: 'Iniciativa em grupo p/ NPCs iguais', help: 'NPCs do mesmo tipo (ex.: 4 goblins) rolam uma iniciativa só.', type: 'bool' },
  { path: 'npcDieAtZero', label: 'NPC morre com 0 PV', help: 'Se desligado, o NPC fica inconsciente.', type: 'bool' },
  { path: 'corpsesLootable', label: 'Saquear corpos', help: 'Jogadores podem pegar itens de NPCs mortos.', type: 'bool' },
  { path: 'freeMoveOutOfCombat', label: 'Movimento livre fora de combate', help: 'Se ligado, jogadores andam sem esperar o mestre liberar.', type: 'bool' },
  { path: 'foodHeals', label: 'Comida recupera PV', help: 'Comidas com cura (pão, ensopado) recuperam PV.', type: 'bool' },
  { path: 'potion', label: 'Beber poção', help: 'SRD 5.2: beber ou dar uma poção é ação bônus. No Livro do Jogador (2014) é a ação Usar um Objeto.', type: 'select', options: [['bonus', 'Ação bônus (SRD 5.2)'], ['action', 'Ação (Usar um Objeto, 2014)']] },
  { path: 'opportunityAttacks', label: 'Ataque de oportunidade', help: 'Sair do alcance corpo a corpo de um inimigo deixa ele atacar uma vez com a reação. Desengajar evita.', type: 'bool' },
  { path: 'flanking', label: 'Flanqueamento', help: 'Com dois ou mais adversários nas casas em volta de uma criatura, quem a ataca corpo a corpo estando ao lado dela tem vantagem. Vale para jogadores e para inimigos.', type: 'bool' },
  { path: 'domainMagic', label: 'Domínio fechado (campanha gótica)', help: 'Nenhuma magia tira ninguém do domínio: viagem planar, projeção astral, portal e banimento falham; teletransporte, sonho e enviar mensagem só funcionam dentro dele. Quem volta da morte depois de 24 h ganha uma loucura.', type: 'bool' },
  { path: 'banTouchOfDeath', label: 'Toque da Morte banido', help: 'Regra da nossa mesa: o Dom Sombrio Toque da Morte não pode ser escolhido.', type: 'bool' },
  { path: 'stress', label: 'Estresse', help: 'A Pontuação de Estresse do personagem entra como penalidade em ataques, testes e resistências. O mestre sobe e desce no painel.', type: 'bool' },
  { path: 'deadlyMist', label: 'Névoa mortal', help: 'Quem começa o turno dentro da névoa faz Constituição CD 20 ou ganha 1 nível de exaustão, que não sai enquanto estiver nela. O mestre marca quem está na névoa no painel (Horror › Névoa mortal) e o teste acontece sozinho no começo do turno.', type: 'bool' },
  { path: 'encumbrance', label: 'Carga', help: 'Capacidade = Força × 7,5 kg (dobra por tamanho acima de Médio e com o Aspecto do Urso; metade se Miúdo). Livro: acima da capacidade anda só 1,5 m. Variante: acima de For × 2,5 kg perde 3 m; acima de For × 5 kg perde 6 m e tem desvantagem em ataques e testes de For, Des e Con.', type: 'select', options: [['basic', 'Livro: só acima da capacidade'], ['variant', 'Variante: sobrecarga'], ['off', 'Ignorar o peso']] },
  { path: 'steal.dc', label: 'Furto: CD', help: 'Percepção passiva do alvo (10 + bônus) ou disputa (alvo rola Percepção).', type: 'select', options: [['passivePerception', 'Percepção passiva'], ['contest', 'Disputa (alvo rola)']] },
  { path: 'steal.maxWeight', label: 'Furto: peso máximo (lb)', help: 'Itens mais pesados que isto não podem ser furtados.', type: 'number' },
  { path: 'steal.allowEquipped', label: 'Furto: itens equipados', help: 'Permite furtar amuletos e armas leves equipadas.', type: 'bool' },
  { path: 'steal.equippedDisadvantage', label: 'Furto: desvantagem em equipados', help: 'Furtar item equipado rola com desvantagem.', type: 'bool' },
  { path: 'steal.quietFailMargin', label: 'Furto: falha silenciosa até', help: 'Se errar por até este valor, o alvo NÃO percebe. 0 = qualquer falha é percebida.', type: 'number' },
  { path: 'steal.thiefKnowsIfNoticed', label: 'Furto: ladrão sabe se foi visto', help: 'Se desligado, o ladrão só sabe que falhou.', type: 'bool' },
  { path: 'steal.costsActionInCombat', label: 'Furto: gasta ação em combate', help: 'Furtar durante o combate consome a ação do turno.', type: 'bool' },
];

export function getPath(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], obj);
}

export function setPath<T>(obj: T, path: string, value: unknown): T {
  const copy = structuredClone(obj) as Record<string, unknown>;
  const keys = path.split('.');
  let o = copy;
  for (let i = 0; i < keys.length - 1; i++) o = o[keys[i]] as Record<string, unknown>;
  o[keys[keys.length - 1]] = value;
  return copy as T;
}
