import type { AttackKey, CombatState, Creature, Effect, GameState } from './types';
import { classTable, moonShape, STAND, type PowerCost } from '../rust/powers';
import { canAct } from '../rust/stance';
import { classLevel, classLevels } from './magia';
import { sorceryMax } from './tabuleiro';
import { abilityScore, bears } from './sintonia';
import { ITEMS, item } from './items';
import { dist } from './grid';
import { mod } from './templates';
import { SPELL } from './dnd/dados';
import { legendary, statActs, type StatAct } from './dnd/bloco';
import { BUILTIN_MONSTERS } from './dnd/bestiario';
import type { MonsterDef } from './dnd/monstros';

// Habilidades de classe, raça e talento: quem tem, quanto custa e em quem mira. Só dados e consultas;
// os números por nível vêm do Rust (rust/src/powers.rs) e quem aplica é usarPoder.ts.

const am = (c: Creature, a: Parameters<typeof abilityScore>[1]) => mod(abilityScore(c, a));

/** Nível na classe (e na subclasse, se pedida). Com bloco de estatísticas de verdade, 0; transformado, continua valendo. */
export function lv(c: Creature, cls: string, sub?: string): number {
  if (c.stat && !c.form) return 0;
  return sub ? classLevels(c).find((k) => k.id === cls && k.sub === sub)?.level ?? 0 : classLevel(c, cls);
}
export const feat = (c: Creature, id: string) => !!c.feats?.includes(id);
/** Escolha feita na ficha. Fichas sem nenhuma opção da lista (anteriores à escolha) contam como tendo todas. */
export function chose(c: Creature, list: string[], name: string): boolean {
  return !!c.traits?.includes(name) || !c.traits?.some((t) => list.includes(t));
}
export const effect = (c: Creature, spell: string) => c.effects?.find((e) => e.spell === spell);
export const raging = (c: Creature) => !!effect(c, 'rage');

export const wearing = (c: Creature) => {
  const id = c.equipment.chest?.itemId, a = id ? ITEMS[id]?.armor : undefined;
  return a && a.kind !== 'shield' ? a.kind : undefined;
};
const shielded = (c: Creature) => item(c.equipment.offHand)?.armor?.kind === 'shield';
/** Monge sem armadura nem escudo. */
const light = (c: Creature) => !wearing(c) && !shielded(c);
export const isSmall = (c: Creature) => (c.stat ? c.stat.size === 'small' || c.stat.size === 'tiny' : c.raceId === 'halfling' || c.raceId === 'gnome');

// ------------------------------------------------------------------ recursos

export const PRESAS = ['Assassino de Colossos', 'Matador de Gigantes', 'Destruidor de Hordas'];
export const TATICAS = ['Escapar da Horda', 'Defesa Contra Múltiplos Ataques', 'Vontade de Aço'];
export const RAJADAS = ['Saraivada', 'Ataque Giratório'];
export const DEFESAS = ['Evasão', 'Manter-se Contra a Maré', 'Esquiva Sobrenatural'];

interface Res { label: string; max: (c: Creature) => number; rest: 'short' | 'long' | ((c: Creature) => 'short' | 'long') }
const many = (n: number) => Math.max(1, n);
export const RES: Record<string, Res> = {
  secondWind: { label: 'uso', max: (c) => +(lv(c, 'fighter') > 0), rest: 'short' },
  surge: { label: 'uso', max: (c) => classTable('surge', lv(c, 'fighter')), rest: 'short' },
  indomitable: { label: 'uso', max: (c) => classTable('indomitable', lv(c, 'fighter')), rest: 'long' },
  superiority: { label: 'dado', max: (c) => classTable('superiority', lv(c, 'fighter', 'battle_master')) + +feat(c, 'martial_adept'), rest: 'short' },
  rage: { label: 'fúria', max: (c) => classTable('rages', lv(c, 'barbarian')), rest: 'long' },
  lay: { label: 'ponto de cura', max: (c) => 5 * lv(c, 'paladin'), rest: 'long' },
  channel: { label: 'Canalizar Divindade', max: (c) => classTable('channel', lv(c, 'cleric')) + +(lv(c, 'paladin') >= 3), rest: 'short' },
  cleansing: { label: 'uso', max: (c) => (lv(c, 'paladin') >= 14 ? many(am(c, 'cha')) : 0), rest: 'long' },
  divineSense: { label: 'uso', max: (c) => (lv(c, 'paladin') ? many(1 + am(c, 'cha')) : 0), rest: 'long' },
  capstone: { label: 'uso', max: (c) => +(lv(c, 'paladin') >= 20), rest: 'long' },
  ki: { label: 'chi', max: (c) => (lv(c, 'monk') >= 2 ? lv(c, 'monk') : 0), rest: 'short' },
  wholeness: { label: 'uso', max: (c) => +(lv(c, 'monk', 'open_hand') >= 6), rest: 'long' },
  inspiration: { label: 'inspiração', max: (c) => (lv(c, 'bard') ? many(am(c, 'cha')) : 0), rest: (c) => (lv(c, 'bard') >= 5 ? 'short' : 'long') },
  warpriest: { label: 'uso', max: (c) => (lv(c, 'cleric', 'war') ? many(am(c, 'wis')) : 0), rest: 'long' },
  flare: { label: 'uso', max: (c) => (lv(c, 'cleric', 'light') ? many(am(c, 'wis')) : 0), rest: 'long' },
  storm: { label: 'uso', max: (c) => (lv(c, 'cleric', 'tempest') ? many(am(c, 'wis')) : 0), rest: 'long' },
  plea: { label: 'uso', max: (c) => +(lv(c, 'cleric') >= 10), rest: 'long' },
  shape: { label: 'uso', max: (c) => (lv(c, 'druid') >= 20 ? 999 : lv(c, 'druid') >= 2 ? 2 : 0), rest: 'short' },
  sp: { label: 'ponto de feitiçaria', max: (c) => sorceryMax(c), rest: 'long' },
  tides: { label: 'uso', max: (c) => +(lv(c, 'sorcerer', 'wild_magic') > 0), rest: 'long' },
  fey: { label: 'uso', max: (c) => +(lv(c, 'warlock', 'archfey') > 0), rest: 'short' },
  escape: { label: 'uso', max: (c) => +(lv(c, 'warlock', 'archfey') >= 6), rest: 'short' },
  delirium: { label: 'uso', max: (c) => +(lv(c, 'warlock', 'archfey') >= 14), rest: 'short' },
  fiendLuck: { label: 'uso', max: (c) => +(lv(c, 'warlock', 'fiend') >= 6), rest: 'short' },
  hurl: { label: 'uso', max: (c) => +(lv(c, 'warlock', 'fiend') >= 14), rest: 'long' },
  entropic: { label: 'uso', max: (c) => +(lv(c, 'warlock', 'great_old_one') >= 6), rest: 'short' },
  husk: { label: 'uso', max: (c) => +(lv(c, 'warlock', 'undead') >= 10), rest: 'long' },
  recovery: { label: 'uso', max: (c) => +(lv(c, 'wizard') > 0 || lv(c, 'druid', 'land') >= 2), rest: 'long' },
  portent: { label: 'dado', max: (c) => { const d = lv(c, 'wizard', 'divination'); return d >= 14 ? 3 : d >= 2 ? 2 : 0; }, rest: 'long' },
  transpose: { label: 'uso', max: (c) => +(lv(c, 'wizard', 'conjuration') >= 6), rest: 'long' },
  illusory: { label: 'uso', max: (c) => +(lv(c, 'wizard', 'illusion') >= 10), rest: 'short' },
  morph: { label: 'uso', max: (c) => +(lv(c, 'wizard', 'transmutation') >= 10), rest: 'short' },
  ward: { label: 'uso', max: (c) => +(lv(c, 'wizard', 'abjuration') >= 2), rest: 'long' },
  strokeOfLuck: { label: 'uso', max: (c) => +(lv(c, 'rogue') >= 20), rest: 'short' },
  orc: { label: 'uso', max: (c) => +(c.raceId === 'half_orc'), rest: 'long' },
  sentinel: { label: 'uso', max: (c) => +(lv(c, 'paladin', 'ancients') >= 15), rest: 'long' },
  breath: { label: 'uso', max: (c) => +!!c.breath, rest: 'short' },
  lucky: { label: 'ponto de sorte', max: (c) => (feat(c, 'lucky') ? 3 : 0), rest: 'long' },
  speech: { label: 'uso', max: (c) => +feat(c, 'inspiring_leader'), rest: 'short' },
  legendary: { label: 'ponto de ação lendária', max: legendary, rest: 'short' },
  legend: { label: 'uso', max: (c) => +(c.stat?.traits?.map((t) => t.name.match(/^Resistência Lendária \((\d+)/)?.[1]).find(Boolean) ?? 0), rest: 'long' },
  relentless: { label: 'uso', max: () => 99, rest: 'short' },
  nat1: { label: 'uso', max: () => 1, rest: 'short' },
  symbiosis: { label: 'uso', max: (c) => +(c.darkGift === 'symbiotic_being'), rest: 'long' },
  borrowed: { label: 'uso', max: (c) => +(c.darkGift === 'watchers'), rest: 'long' },
  scatter: { label: 'uso', max: (c) => +(c.darkGift === 'watchers'), rest: 'long' },
  pastLife: { label: 'uso', max: (c) => (c.raceId === 'reborn' ? c.prof : 0), rest: 'long' },
  // shortcut: as cargas dos itens voltam todas no descanso longo; rolar 1d6+4 se o mestre quiser contar
  sunSymbol: { label: 'carga', max: (c) => (bears(c, 'sun_symbol') ? 10 : 0), rest: 'long' },
  staff: { label: 'carga', max: (c) => (bears(c, 'vampiric_staff') ? 10 : 0), rest: 'long' },
  terror: { label: 'carga', max: (c) => (bears(c, 'mace_of_terror') ? 3 : 0), rest: 'long' },
  icon: { label: 'uso', max: (c) => +bears(c, 'supplicant_icon'), rest: 'long' },
  mantle: { label: 'uso', max: (c) => +bears(c, 'crusader_blade'), rest: 'long' },
  hitDice: { label: 'dado de vida', max: (c) => c.level, rest: 'long' },
};
export const maxOf = (c: Creature, res: string) => RES[res].max(c);
export const leftOf = (c: Creature, res: string) => Math.max(0, maxOf(c, res) - (c.used?.[res] ?? 0));
export function useUp(c: Creature, res: string, n = 1) { (c.used ??= {})[res] = (c.used[res] ?? 0) + n; }
/** Descanso curto: recursos que voltam. */
export function shortRest(c: Creature) {
  if (!c.used) return;
  for (const [id, r] of Object.entries(RES)) if (c.used[id] && (typeof r.rest === 'string' ? r.rest : r.rest(c)) === 'short') c.used[id] = 0;
  // Restauração Mística: o descanso curto devolve 4 pontos de feitiçaria
  if (lv(c, 'sorcerer') >= 20 && c.used.sp) c.used.sp = Math.max(0, c.used.sp - 4);
}

// ------------------------------------------------------------------ passivas

/** Paladino consciente do mesmo lado com a aura no alcance; `min`: nível em que a aura aparece. */
function auraFrom(s: GameState, t: Creature, min: number, sub?: string): Creature[] {
  return Object.values(s.creatures).filter((p) => {
    const level = lv(p, 'paladin', sub);
    return level >= min && p.sceneId === t.sceneId && !!p.hostile === !!t.hostile && canAct(p)
      && dist(p.x, p.y, t.x, t.y) <= classTable('aura', level);
  });
}
/** Aura de Proteção: soma o Carisma do melhor paladino por perto às resistências. */
export const auraSave = (s: GameState, t: Creature) => auraFrom(s, t, 6).reduce((n, p) => Math.max(n, 1, am(p, 'cha')), 0);
export const auraWard = (s: GameState, t: Creature) => auraFrom(s, t, 7, 'ancients').length > 0;

/** Condições a que a criatura é imune por classe, magia ou aura de aliado. */
export function passiveImmune(s: GameState | undefined, t: Creature, cond: string): boolean {
  if (t.effects?.some((e) => e.immune?.includes(cond))) return true;
  if (cond === 'envenenado' && (lv(t, 'monk') >= 10 || lv(t, 'druid', 'land') >= 10)) return true;
  if (cond === 'enfeitiçado' && lv(t, 'warlock', 'archfey') >= 10) return true;
  if ((cond === 'enfeitiçado' || cond === 'amedrontado') && lv(t, 'barbarian', 'berserker') >= 6 && raging(t)) return true;
  if (!s) return false;
  return (cond === 'amedrontado' && auraFrom(s, t, 10).length > 0) || (cond === 'enfeitiçado' && auraFrom(s, t, 7, 'devotion').length > 0);
}

const PHYS = ['contundente', 'perfurante', 'cortante'];
/** Resistências e imunidades que vêm da classe (as da raça e das magias já estão na criatura). */
export function passiveResist(t: Creature, type: string, magical: boolean): 'imune' | 'resistente' | null {
  if (t.conditions.includes('petrificado')) return type === 'veneno' ? 'imune' : 'resistente';
  if (type === 'veneno' && (lv(t, 'monk') >= 10 || lv(t, 'druid', 'land') >= 10)) return 'imune';
  if (type === 'necrótico' && lv(t, 'warlock', 'undead') >= 10) return effect(t, 'dread') ? 'imune' : 'resistente';
  if (type === 'necrótico' && lv(t, 'wizard', 'necromancy') >= 10) return 'resistente';
  if (type === 'psíquico' && lv(t, 'warlock', 'great_old_one') >= 10) return 'resistente';
  if (!magical && PHYS.includes(type) && (lv(t, 'paladin', 'oathbreaker') >= 15 || lv(t, 'cleric', 'war') >= 17)) return 'resistente';
  return null;
}

/** O que a resistência enfrenta: magia, condição que ela evita, tipo de dano e quem causou. */
export interface Threat { magic?: boolean; cond?: string; type?: string; by?: Creature; /** Efeito que só mira esta criatura. */ single?: boolean; hinder?: boolean }

/** Motivo de vantagem no teste de resistência que vem de raça, classe, talento ou efeito (ou ''). */
export function saveEdge(t: Creature, ab: string, o: Threat): string {
  if (ab === 'dex' && lv(t, 'barbarian') >= 2 && canAct(t) && !t.conditions.some((x) => x === 'cego' || x === 'surdo')) return 'Sentido de Perigo';
  if (ab === 'str' && raging(t)) return 'Fúria';
  const poison = o.cond === 'envenenado' || o.type === 'veneno';
  if (poison && (bears(t, 'belt_dwarvenkind') || t.raceId === 'dwarf' || t.raceId === 'reborn' || (t.raceId === 'halfling' && t.resist?.includes('veneno')))) return 'resiliência a veneno';
  if (o.cond === 'enfeitiçado' && ['elf', 'half_elf'].includes(t.raceId ?? '')) return 'Ancestral Feérico';
  if (o.cond === 'amedrontado' && t.raceId === 'halfling') return 'Bravura';
  if (o.cond === 'amedrontado' && lv(t, 'ranger', 'hunter') >= 7 && t.traits?.includes('Vontade de Aço')) return 'Vontade de Aço';
  if (o.magic && ['int', 'wis', 'cha'].includes(ab) && t.raceId === 'gnome') return 'Esperteza Gnômica';
  if (o.magic && lv(t, 'wizard', 'abjuration') >= 14) return 'Resistência à Magia';
  if (o.magic && o.by && feat(t, 'mage_slayer') && dist(t.x, t.y, o.by.x, o.by.y) <= 1) return 'Matador de Conjuradores';
  const fx = t.effects?.find((e) => e.saveAdv?.some((k) => k === 'all' || k === ab || (k === 'magic' && o.magic) || k === o.cond || (k === 'veneno' && poison)));
  return fx?.name ?? '';
}

/** Evasão do ladino, do monge e do caçador. */
export const evasive = (t: Creature) => canAct(t) && (lv(t, 'rogue') >= 7 || lv(t, 'monk') >= 7
  || (lv(t, 'ranger', 'hunter') >= 15 && !!t.traits?.includes('Evasão')));

/** Deslocamento extra de classe e talento, em pés. */
export function passiveSpeed(c: Creature): number {
  if (c.stat) return 0;
  return (lv(c, 'barbarian') >= 5 && wearing(c) !== 'heavy' ? 10 : 0) + (light(c) ? classTable('monkSpeed', lv(c, 'monk')) : 0) + (feat(c, 'mobile') ? 10 : 0) - (abilityScore(c, 'str') < (item(c.equipment.chest)?.armor?.str ?? 0) && c.raceId !== 'dwarf' ? 10 : 0);
}

/** Bônus fixo e vantagem na iniciativa. */
export function initiativeEdge(c: Creature): { bonus: number; adv: boolean } {
  const jack = lv(c, 'bard') >= 2 || lv(c, 'fighter', 'champion') >= 7;
  return {
    bonus: (feat(c, 'alert') ? 5 : 0) + (canAct(c) && bears(c, 'vigilant_shield') ? 2 : 0) + (jack ? (lv(c, 'fighter', 'champion') >= 7 ? Math.ceil(c.prof / 2) : Math.floor(c.prof / 2)) : 0),
    adv: lv(c, 'barbarian') >= 7 || !!c.effects?.some((e) => e.spell === 'foresight'),
  };
}

/** O que pode segurar a criatura de pé a 0 PV (marcas para `lastStand`). */
export function standFlags(t: Creature): number {
  return (effect(t, 'death_ward') ? STAND.ward : 0) | (leftOf(t, 'orc') ? STAND.orc : 0) | (leftOf(t, 'sentinel') ? STAND.sentinel : 0)
    | (leftOf(t, 'husk') ? STAND.husk : 0) | (raging(t) && lv(t, 'barbarian') >= 11 ? STAND.rage : 0);
}

// ------------------------------------------------------------------ automáticas

/** Habilidades que agem sozinhas quando servem. `off`: começam desligadas (gastam espaço, ponto ou inspiração). */
export const AUTO: { id: string; name: string; who: (c: Creature) => boolean; off?: boolean; desc: string }[] = [
  { id: 'uncanny', name: 'Esquiva Sobrenatural', who: (c) => lv(c, 'rogue') >= 5 || (lv(c, 'ranger', 'hunter') >= 15 && !!c.traits?.includes('Esquiva Sobrenatural')), desc: 'Reação: metade do dano de um ataque de quem você vê.' },
  { id: 'deflect', name: 'Defletir Projéteis', who: (c) => lv(c, 'monk') >= 3, desc: 'Reação: reduz o dano de um ataque à distância com arma.' },
  { id: 'flare', name: 'Labareda Protetora', who: (c) => lv(c, 'cleric', 'light') >= 1, desc: 'Reação: desvantagem no ataque contra você (ou, no 6º nível, contra um aliado a até 9 m).' },
  { id: 'duelist', name: 'Duelista Defensivo', who: (c) => feat(c, 'defensive_duelist'), desc: 'Reação: soma a proficiência à CA contra um golpe corpo a corpo que acertaria.' },
  { id: 'protect', name: 'Estilo Proteção', who: (c) => !!c.styles?.includes('Proteção') && shielded(c), desc: 'Reação: desvantagem no ataque contra um aliado ao seu lado.' },
  { id: 'storm', name: 'Ira da Tormenta', who: (c) => lv(c, 'cleric', 'tempest') >= 1, desc: 'Reação: quem o acerta de perto testa Destreza ou sofre 2d8 elétrico.' },
  { id: 'retaliate', name: 'Retaliação', who: (c) => lv(c, 'barbarian', 'berserker') >= 14, desc: 'Reação: ataca de volta quem o feriu a até 1,5 m.' },
  { id: 'entropic', name: 'Proteção Entrópica', who: (c) => lv(c, 'warlock', 'great_old_one') >= 6, desc: 'Reação: desvantagem no ataque contra você; se errar, seu próximo ataque nele tem vantagem.' },
  { id: 'illusory', name: 'Eu Ilusório', who: (c) => lv(c, 'wizard', 'illusion') >= 10, desc: 'Reação: um ataque que acertaria erra.' },
  { id: 'legend', name: 'Resistência Lendária', who: (c) => maxOf(c, 'legend') > 0, desc: 'Passa numa resistência que falhou.' },
  { id: 'indomitable', name: 'Indomável', who: (c) => lv(c, 'fighter') >= 9, desc: 'Rola de novo uma resistência que falhou.' },
  { id: 'diamond', name: 'Alma de Diamante (1 chi)', who: (c) => lv(c, 'monk') >= 14, off: true, desc: 'Gasta 1 chi para rolar de novo uma resistência que falhou.' },
  { id: 'fiendLuck', name: 'Sorte do Próprio Obscuro', who: (c) => lv(c, 'warlock', 'fiend') >= 6, desc: 'Soma 1d10 a uma resistência que falharia.' },
  { id: 'lucky', name: 'Sortudo (ponto de sorte)', who: (c) => feat(c, 'lucky'), desc: 'Gasta um ponto para rolar outro d20 num ataque que errou ou numa resistência que falhou.' },
  { id: 'symbiosis', name: 'Simbiose Sustentada', who: (c) => c.darkGift === 'symbiotic_being', desc: 'Gasta um Dado de Vida para somar a uma resistência que falharia, ou ficar com 1 PV numa salvaguarda contra a morte.' },
  { id: 'staff', name: 'Cajado da Árvore Sangrenta', who: (c) => bears(c, 'vampiric_staff'), off: true, desc: 'Ferido e ao acertar com ele, gasta 1 carga e recupera PV iguais ao dano; depois, Sabedoria CD 12 ou loucura passageira.' },
  { id: 'sunTurn', name: 'Sol de Platina ao Expulsar', who: (c) => bears(c, 'sun_symbol'), off: true, desc: 'Gasta 3 cargas ao Expulsar Mortos-Vivos: eles testam com desvantagem.' },
  { id: 'strokeOfLuck', name: 'Golpe de Sorte', who: (c) => lv(c, 'rogue') >= 20, desc: 'Transforma um ataque errado em acerto.' },
  { id: 'precision', name: 'Ataque de Precisão', who: (c) => maxOf(c, 'superiority') > 0 && chose(c, MANOBRAS.map((m) => m.name), 'Ataque de Precisão'), off: true, desc: 'Gasta um dado de superioridade para somar ao ataque que erraria por pouco.' },
  { id: 'riposte', name: 'Contra-Atacar', who: (c) => maxOf(c, 'superiority') > 0 && chose(c, MANOBRAS.map((m) => m.name), 'Contra-Atacar'), off: true, desc: 'Reação e um dado de superioridade: ataca quem errou você corpo a corpo.' },
  { id: 'parry', name: 'Aparar', who: (c) => maxOf(c, 'superiority') > 0 && chose(c, MANOBRAS.map((m) => m.name), 'Aparar'), off: true, desc: 'Reação e um dado de superioridade: reduz o dano de um golpe corpo a corpo.' },
  { id: 'guided', name: 'Ataque Dirigido', who: (c) => lv(c, 'cleric', 'war') >= 2, off: true, desc: 'Canalizar Divindade: +10 num ataque seu que erraria.' },
  { id: 'cutting', name: 'Palavras de Interrupção', who: (c) => lv(c, 'bard', 'lore') >= 3, off: true, desc: 'Reação e uma Inspiração: tira o dado do ataque de um inimigo a até 18 m que acertaria.' },
  { id: 'shield', name: 'Escudo Arcano', who: (c) => !!c.spellcasting?.spells.includes('shield'), off: true, desc: 'Reação e um espaço de 1º nível: +5 na CA quando isso evita o golpe, e para Mísseis Mágicos.' },
  { id: 'rebuke', name: 'Repreensão Infernal', who: (c) => !!c.spellcasting?.spells.includes('hellish_rebuke'), off: true, desc: 'Reação e um espaço: queima quem o feriu.' },
  { id: 'counter', name: 'Contramágica', who: (c) => !!c.spellcasting?.spells.includes('counterspell'), off: true, desc: 'Reação e um espaço de 3º nível ou mais: interrompe a magia de um inimigo a até 18 m.' },
  { id: 'absorb', name: 'Absorver Elementos', who: (c) => !!c.spellcasting?.spells.includes('absorb_elements'), off: true, desc: 'Reação e um espaço: metade do dano elemental.' },
  { id: 'slayer', name: 'Matador de Conjuradores', who: (c) => feat(c, 'mage_slayer'), desc: 'Reação: ataca quem conjura ao seu lado.' },
  { id: 'sentinel', name: 'Sentinela', who: (c) => feat(c, 'sentinel'), desc: 'Reação: ataca quem, ao seu lado, ataca outra criatura.' },
  { id: 'opportunist', name: 'Oportunista', who: (c) => lv(c, 'monk', 'shadow') >= 17, desc: 'Reação: ataca quem foi atingido por outro ao seu lado.' },
  { id: 'avenger', name: 'Alma de Vingança', who: (c) => lv(c, 'paladin', 'vengeance') >= 15, desc: 'Reação: ataca o alvo do Voto de Inimizade quando ele ataca.' },
];
export function autoOn(c: Creature, id: string): boolean {
  const a = AUTO.find((x) => x.id === id);
  return !!a?.who(c) && (c.auto?.[id] ?? !a.off);
}

// ------------------------------------------------------------------ manobras

/** Manobras do Mestre de Batalha usadas ao acertar (as outras são ações bônus ou automáticas). */
export const MANOBRAS: { id?: string; name: string; desc: string }[] = [
  { id: 'menacing', name: 'Ataque Ameaçador', desc: 'soma o dado ao dano; Sabedoria ou amedrontado' },
  { id: 'push', name: 'Ataque de Encontrão', desc: 'soma o dado; Força ou empurrado 4,5 m' },
  { id: 'trip', name: 'Derrubar', desc: 'soma o dado; Força ou cai' },
  { id: 'disarm', name: 'Ataque Desarmante', desc: 'soma o dado; Força ou larga a arma' },
  { id: 'goad', name: 'Ataque Provocante', desc: 'soma o dado; Sabedoria ou desvantagem contra os outros' },
  { id: 'distract', name: 'Golpe Distrativo', desc: 'soma o dado; o próximo ataque de um aliado tem vantagem' },
  { id: 'sweep', name: 'Ataque Trespassante', desc: 'o dado vira dano em outro inimigo ao lado do alvo' },
  { id: 'lunge', name: 'Ataque Estendido', desc: '+1,5 m de alcance e soma o dado' },
  { id: 'maneuver', name: 'Ataque de Manobra', desc: 'soma o dado; um aliado ganha 4,5 m e Desengajar com a ação bônus no próximo turno' },
  { name: 'Ataque de Precisão', desc: 'soma o dado a um ataque que erraria (automática)' },
  { name: 'Aparar', desc: 'reação que reduz o dano corpo a corpo (automática)' },
  { name: 'Contra-Atacar', desc: 'reação que ataca quem errou você (automática)' },
  { name: 'Ataque de Finta', desc: 'ação bônus: vantagem no próximo ataque e soma o dado' },
  { name: 'Inspirar', desc: 'ação bônus: PV temporários a um aliado' },
  { name: 'Golpe do Comandante', desc: 'ação bônus: um aliado ataca com a reação dele' },
  { name: 'Passo Evasivo', desc: 'soma o dado à CA enquanto se move' },
];
const maneuver = (c: Creature, name: string) => maxOf(c, 'superiority') > 0 && chose(c, MANOBRAS.map((m) => m.name), name);
export const maneuversOf = (c: Creature) => MANOBRAS.filter((m) => m.id && maneuver(c, m.name));
/** Dado de superioridade (o talento Adepto Marcial, sem a subclasse, usa d6). */
export const superiorityDie = (c: Creature) => classTable('superiorityDie', lv(c, 'fighter', 'battle_master')) || 6;

// ------------------------------------------------------------------ ataques extras

/** Munição: quantos tiros ainda há na mochila (cada item é um maço de 20). null = a arma não usa. */
export const AMMO: Record<string, string> = { longbow: 'arrows', shortbow: 'arrows', light_crossbow: 'crossbow_bolts', hand_crossbow: 'crossbow_bolts', heavy_crossbow: 'crossbow_bolts' };
export function ammoLeft(c: Creature, weapon?: string): number | null {
  const id = weapon ? AMMO[weapon] : undefined;
  if (!id || c.kind !== 'pc' || c.stat) return null;
  return shotsOf(c, id) + (id === 'crossbow_bolts' ? shotsOf(c, 'silver_bolts') : 0);
}
const shotsOf = (c: Creature, id: string) => c.inventory.filter((x) => x.itemId === id).reduce((n, x) => n + x.qty * 20, 0) - (c.used?.[`shots:${id}`] ?? 0);
/** Gasta um tiro; o maço que esvazia sai da mochila. Virote prateado só sai contra quem teme prata ou quando não há outro. Devolve se foi de prata. */
export function shoot(c: Creature, weapon: string, t: Creature): boolean {
  const plain = AMMO[weapon], silver = plain === 'crossbow_bolts' && shotsOf(c, 'silver_bolts') > 0 && (shotsOf(c, plain) <= 0 || [...(t.stat?.resist ?? []), ...(t.stat?.immune ?? [])].some((x) => /prata/i.test(x)));
  const id = silver ? 'silver_bolts' : plain, key = `shots:${id}`, used = (c.used ??= {});
  used[key] = (used[key] ?? 0) + 1;
  if (used[key] < 20) return silver;
  used[key] = 0;
  const i = c.inventory.findIndex((x) => x.itemId === id);
  if (i >= 0 && --c.inventory[i].qty <= 0) c.inventory.splice(i, 1);
  return silver;
}

export interface Extra { id: string; name: string; key: AttackKey; cost: 'bonus' | 'free'; desc: string; res?: string; bonusDamage?: number }
export const POLEARMS = ['glaive', 'halberd', 'quarterstaff', 'vampiric_staff'];
const isMelee = (c: Creature) => { const w = item(c.equipment.mainHand); return w?.type === 'weapon' && !w.props?.includes('ranged'); };

/** Ataques fora da ação de Ataque que dá para fazer agora. */
export function extraAttacks(c: Creature, cb: CombatState | null | undefined): Extra[] {
  if (!cb || c.stat) return [];
  const out: Extra[] = [], did = cb.did ?? {}, struckOnce = !!did.attack, weapon = item(c.equipment.mainHand);
  if (lv(c, 'monk') && light(c)) {
    if (did.strikes) out.push({ id: 'flurry', name: `Rajada de Golpes (${did.strikes})`, key: 'fist', cost: 'free', desc: 'Golpe desarmado da Rajada de Golpes.' });
    if (struckOnce) out.push({ id: 'martial', name: 'Golpe desarmado', key: 'fist', cost: 'bonus', desc: 'Artes Marciais: depois de Atacar, um golpe desarmado como ação bônus.' });
  }
  if (effect(c, 'rage')?.frenzy && isMelee(c)) out.push({ id: 'frenzy', name: 'Frenesi', key: 'main', cost: 'bonus', desc: 'Em frenesi: um ataque corpo a corpo como ação bônus.' });
  if (struckOnce && leftOf(c, 'warpriest')) out.push({ id: 'warpriest', name: 'Sacerdote da Guerra', key: 'main', cost: 'bonus', res: 'warpriest', desc: 'Depois de Atacar, mais um ataque com arma como ação bônus.' });
  if (struckOnce && feat(c, 'polearm_master') && POLEARMS.includes(weapon?.id ?? '')) out.push({ id: 'polearm', name: 'Ponta da haste', key: 'butt', cost: 'bonus', desc: 'Maestria em Arma de Haste: 1d4 contundente com a outra ponta.' });
  if (struckOnce && feat(c, 'crossbow_expert') && [weapon?.id, item(c.equipment.offHand)?.id].includes('hand_crossbow')) out.push({ id: 'crossbow', name: 'Tiro com a besta de mão', key: weapon?.id === 'hand_crossbow' ? 'main' : 'off', cost: 'bonus', desc: 'Especialista em Besta: um tiro como ação bônus.' });
  const ek = lv(c, 'fighter', 'eldritch_knight');
  if ((did.cantrip && ek >= 7) || (did.spell && (ek >= 18 || lv(c, 'bard', 'valor') >= 14))) out.push({ id: 'warmagic', name: 'Magia de Guerra', key: 'main', cost: 'bonus', desc: 'Depois de conjurar com a ação, um ataque com arma como ação bônus.' });
  if (struckOnce && !did.horde && lv(c, 'ranger', 'hunter') >= 3 && c.traits?.includes('Destruidor de Hordas')) out.push({ id: 'horde', name: 'Destruidor de Hordas', key: 'main', cost: 'free', desc: 'Mais um ataque contra outra criatura ao lado do primeiro alvo.' });
  if (cb.dashFeet && cb.actionUsed && feat(c, 'charger') && isMelee(c)) out.push({ id: 'charger', name: 'Investida Poderosa', key: 'main', cost: 'bonus', bonusDamage: 5, desc: 'Depois da Disparada: um golpe com +5 de dano.' });
  if (effect(c, 'haste') && !did.haste) out.push({ id: 'haste', name: 'Ataque da Velocidade', key: 'main', cost: 'free', desc: 'A ação extra de Velocidade, usada para um ataque com arma.' });
  if (effect(c, 'swift_quiver')) out.push({ id: did.quiver ? 'quiver2' : 'quiver', name: did.quiver ? 'Aljava Veloz (segundo tiro)' : 'Aljava Veloz', key: 'main', cost: did.quiver ? 'free' : 'bonus', desc: 'Dois tiros como ação bônus.' });
  return out.filter((e) => e.id !== 'quiver2' || did.quiver === 1);
}

// ------------------------------------------------------------------ habilidades ativas

export interface Power {
  id: string;
  name: string;
  icon: string;
  who: (c: Creature) => boolean;
  cost: PowerCost;
  /** Recurso gasto e quanto (padrão 1). */
  res?: string;
  need?: number;
  /** Em quem mira; sem isso, age em você ou em volta. */
  target?: 'foe' | 'ally' | 'any' | 'cell';
  /** Quantos alvos (padrão 1). */
  max?: (c: Creature) => number;
  /** Alcance em casas. */
  range?: number;
  /** Só faz sentido no combate. */
  fight?: boolean;
  /** Variantes para escolher antes de usar. */
  options?: (c: Creature, s: GameState) => { id: string; label: string; sub?: string }[];
  desc: string;
  /** Ação lida do bloco de estatísticas. */
  act?: StatAct;
}

const totem = (c: Creature) => ['Urso', 'Águia', 'Lobo'].filter((x) => chose(c, ['Totem do Urso', 'Totem da Águia', 'Totem do Lobo'], `Totem ${x === 'Águia' ? 'da' : 'do'} ${x}`));
/** Sintonia Totêmica (14º): só em fúria. */
export const attuned = (c: Creature, which: string) => raging(c) && lv(c, 'barbarian', 'totem_warrior') >= 14 && chose(c, ['Sintonia do Urso', 'Sintonia da Águia', 'Sintonia do Lobo'], `Sintonia ${which}`);
const discipline = (c: Creature, name: string) => lv(c, 'monk', 'four_elements') >= 3 && !!c.traits?.includes(name);
/** Só magias e habilidades que quem usou pode largar quando quiser. */
const ENDABLE = (e: Effect) => !!SPELL[e.spell] || e.spell === 'dragon_wings';
const amounts = (n: number) => [...new Set([5, 10, 20, n].filter((x) => x > 0 && x <= n))];
const calm = (c: Creature) => c.conditions.some((x) => x === 'enfeitiçado' || x === 'amedrontado');

/** Bestas que a Forma Selvagem aceita (o Círculo da Lua vai mais longe e, no 10º nível, vira elemental). */
export function wildShapes(c: Creature): MonsterDef[] {
  const druid = lv(c, 'druid'), moon = lv(c, 'druid', 'moon'), max = moon ? moonShape(moon) : classTable('shape', druid);
  return BUILTIN_MONSTERS.filter((m) => (/^besta/i.test(m.type) && m.cr <= max && (druid >= 8 || !m.speed.fly) && (druid >= 4 || !m.speed.swim))
    || (moon >= 10 && /^elemental d/i.test(m.name) && m.cr === 5)).sort((a, b) => b.cr - a.cr || a.name.localeCompare(b.name, 'pt-BR'));
}
export const crLabel = (cr: number) => (cr === 0.125 ? '1/8' : cr === 0.25 ? '1/4' : cr === 0.5 ? '1/2' : String(cr));

export const POWERS: Power[] = [
  // ---- ações de qualquer um
  { id: 'help', name: 'Ajudar', icon: '✋', who: () => true, cost: 'action', target: 'ally', range: 1, fight: true, desc: 'O próximo ataque do aliado, antes do seu próximo turno, tem vantagem.' },
  { id: 'grapple', name: 'Agarrar', icon: '✊', who: (c) => !c.stat || !!c.form, cost: 'action', target: 'foe', range: 1, desc: 'Força (Atletismo) contra Atletismo ou Acrobacia do alvo: se vencer, ele fica agarrado (deslocamento 0).' },
  { id: 'shove', name: 'Empurrar', icon: '⇥', who: (c) => !c.stat || !!c.form, cost: 'action', target: 'foe', range: 1, options: () => [{ id: 'push', label: 'Empurrar 1,5 m' }, { id: 'prone', label: 'Derrubar' }], desc: 'Força (Atletismo) contra Atletismo ou Acrobacia: empurra o alvo ou o deixa caído.' },
  { id: 'escape', name: 'Escapar', icon: '⤳', who: (c) => c.conditions.includes('agarrado') || !!c.effects?.some((e) => e.escape), cost: 'action', desc: 'Tenta se soltar de quem agarra você ou da magia que o prende.' },
  { id: 'end', name: 'Encerrar magia ou efeito', icon: '✕', who: (c) => !!c.spellcasting || !!c.concentration, cost: 'free',
    options: (c, s) => [
      ...(c.concentration ? [{ id: 'conc', label: SPELL[c.concentration]?.name ?? 'Concentração', sub: 'concentração' }] : []),
      ...[...new Map(Object.values(s.creatures).flatMap((o) => (o.effects ?? []).filter((e) => e.by === c.id && ENDABLE(e) && e.spell !== c.concentration).map((e) => [e.spell, e.name] as const)))].map(([id, label]) => ({ id, label })),
      ...(s.zones ?? []).filter((z) => z.by === c.id && !z.conc).map((z) => ({ id: z.spell, label: z.name, sub: 'área no mapa' })),
    ],
    desc: 'Termina agora uma magia sua ou um efeito que você mantém.' },
  // ---- guerreiro
  { id: 'surge', name: 'Surto de Ação', icon: '⚡', who: (c) => lv(c, 'fighter') >= 2, cost: 'free', res: 'surge', fight: true, desc: 'Mais uma ação neste turno. Uma vez por turno.' },
  { id: 'feint', name: 'Ataque de Finta', icon: '⚔', who: (c) => maneuver(c, 'Ataque de Finta'), cost: 'bonus', res: 'superiority', target: 'foe', range: 1, fight: true, desc: 'Vantagem no seu próximo ataque contra o alvo neste turno, com o dado de superioridade no dano.' },
  { id: 'rally', name: 'Inspirar', icon: '⚑', who: (c) => maneuver(c, 'Inspirar'), cost: 'bonus', res: 'superiority', target: 'ally', range: 12, desc: 'O aliado ganha PV temporários: dado de superioridade + seu Carisma.' },
  { id: 'commander', name: 'Golpe do Comandante', icon: '⚑', who: (c) => maneuver(c, 'Golpe do Comandante'), cost: 'bonus', res: 'superiority', target: 'ally', range: 12, fight: true, desc: 'O aliado usa a reação para atacar o inimigo mais perto dele, com o dado de superioridade no dano. Gasta um dos seus ataques.' },
  { id: 'footwork', name: 'Passo Evasivo', icon: '⤳', who: (c) => maneuver(c, 'Passo Evasivo'), cost: 'free', res: 'superiority', fight: true, desc: 'Soma o dado de superioridade à CA até o começo do seu próximo turno.' },
  { id: 'charge', name: 'Investida Arcana', icon: '✦', who: (c) => lv(c, 'fighter', 'eldritch_knight') >= 15, cost: 'free', target: 'cell', range: 6, fight: true, desc: 'No turno do Surto de Ação, teletransporta-se até 9 m.' },
  // ---- bárbaro
  { id: 'rage', name: 'Fúria', icon: '🔥', who: (c) => lv(c, 'barbarian') >= 1 && !raging(c), cost: 'bonus', res: 'rage',
    options: (c) => [
      ...(lv(c, 'barbarian', 'totem_warrior') >= 3 ? totem(c).map((x) => ({ id: x, label: `Totem: ${x}`, sub: x === 'Urso' ? 'resiste a tudo, menos psíquico' : x === 'Águia' ? 'Disparada bônus; oportunidade com desvantagem' : 'aliados têm vantagem ao seu lado' })) : [{ id: '', label: 'Entrar em fúria' }]),
      ...(lv(c, 'barbarian', 'berserker') >= 3 ? [{ id: 'frenzy', label: 'Fúria com frenesi', sub: 'ataque bônus todo turno; 1 de exaustão no fim' }] : []),
    ],
    desc: 'Um minuto: vantagem em Força, mais dano corpo a corpo com Força e resistência a contundente, cortante e perfurante. Acaba se passar um turno sem atacar nem sofrer dano. Sem armadura pesada nem magias.' },
  { id: 'calm', name: 'Encerrar a fúria', icon: '✕', who: raging, cost: 'bonus', desc: 'Termina a fúria antes do tempo.' },
  { id: 'eagle', name: 'Disparada da Águia', icon: '»', who: (c) => effect(c, 'rage')?.name === 'Fúria (Águia)', cost: 'bonus', fight: true, desc: 'Totem da Águia: Disparada como ação bônus durante a fúria.' },
  { id: 'wolfTrip', name: 'Sintonia do Lobo: derrubar', icon: '⇩', who: (c) => attuned(c, 'do Lobo'), cost: 'bonus', target: 'foe', range: 1, fight: true, desc: 'Em fúria: derruba uma criatura Grande ou menor que você acertou corpo a corpo neste turno.' },
  { id: 'eagleFly', name: 'Sintonia da Águia: voar', icon: '♆', who: (c) => attuned(c, 'da Águia') && !effect(c, 'eagleFly'), cost: 'free', fight: true, desc: 'Em fúria: voa com o seu deslocamento até o fim do turno.' },
  { id: 'intimidate', name: 'Presença Intimidante', icon: '☠', who: (c) => lv(c, 'barbarian', 'berserker') >= 10, cost: 'action', target: 'foe', range: 6, desc: 'Sabedoria ou o alvo fica amedrontado até o fim do seu próximo turno.' },
  // ---- paladino
  { id: 'lay', name: 'Cura pelas Mãos', icon: '✚', who: (c) => lv(c, 'paladin') >= 1, cost: 'action', res: 'lay', target: 'any', range: 1,
    options: (c) => [...amounts(leftOf(c, 'lay')).map((n) => ({ id: String(n), label: `Curar ${n}` })), ...(leftOf(c, 'lay') >= 5 ? [{ id: 'poison', label: 'Tirar veneno ou doença (5)' }] : [])],
    desc: 'Toca uma criatura e devolve PV da sua reserva (5 × nível de paladino), ou gasta 5 pontos para curar veneno ou doença.' },
  { id: 'sense', name: 'Sentido Divino', icon: '👁', who: (c) => lv(c, 'paladin') >= 1, cost: 'action', res: 'divineSense', desc: 'Sente celestiais, corruptores e mortos-vivos a até 18 m que não estejam atrás de cobertura total.' },
  { id: 'cleanse', name: 'Toque Purificador', icon: '✧', who: (c) => lv(c, 'paladin') >= 14, cost: 'action', res: 'cleansing', target: 'ally', range: 1, desc: 'Encerra uma magia em você ou num aliado que você toca.' },
  { id: 'sacred', name: 'Arma Sagrada', icon: '✦', who: (c) => lv(c, 'paladin', 'devotion') >= 3, cost: 'action', res: 'channel', desc: 'Um minuto: soma o Carisma aos ataques com a arma, que brilha e conta como mágica.' },
  { id: 'turnUnholy', name: 'Expulsar o Profano', icon: '☼', who: (c) => lv(c, 'paladin', 'devotion') >= 3, cost: 'action', res: 'channel', desc: 'Corruptores e mortos-vivos a até 9 m testam Sabedoria ou fogem por 1 minuto.' },
  { id: 'vines', name: 'Fúria da Natureza', icon: '❦', who: (c) => lv(c, 'paladin', 'ancients') >= 3, cost: 'action', res: 'channel', target: 'foe', range: 2, desc: 'Força ou Destreza (a melhor) ou o alvo fica impedido por vinhas; repete o teste no fim de cada turno.' },
  { id: 'turnFaithless', name: 'Expulsar os Infiéis', icon: '☼', who: (c) => lv(c, 'paladin', 'ancients') >= 3, cost: 'action', res: 'channel', desc: 'Fadas e corruptores a até 9 m testam Sabedoria ou fogem por 1 minuto.' },
  { id: 'abjure', name: 'Abjurar Inimigo', icon: '☠', who: (c) => lv(c, 'paladin', 'vengeance') >= 3, cost: 'action', res: 'channel', target: 'foe', range: 12, desc: 'Sabedoria ou o alvo fica amedrontado e sem deslocamento por 1 minuto ou até sofrer dano.' },
  { id: 'vow', name: 'Voto de Inimizade', icon: '⚔', who: (c) => lv(c, 'paladin', 'vengeance') >= 3, cost: 'bonus', res: 'channel', target: 'foe', range: 2, desc: 'Um minuto: vantagem em todos os seus ataques contra o alvo.' },
  { id: 'nimbus', name: 'Halo Sagrado', icon: '☼', who: (c) => lv(c, 'paladin', 'devotion') >= 20, cost: 'action', res: 'capstone', desc: 'Um minuto: luz solar a 9 m; inimigos que começam o turno nela sofrem 10 radiante.' },
  { id: 'elder', name: 'Campeão dos Anciões', icon: '❦', who: (c) => lv(c, 'paladin', 'ancients') >= 20, cost: 'action', res: 'capstone', desc: 'Um minuto: recupera 10 PV por turno e inimigos a 3 m têm desvantagem contra suas magias.' },
  { id: 'angel', name: 'Anjo Vingador', icon: '♆', who: (c) => lv(c, 'paladin', 'vengeance') >= 20, cost: 'action', res: 'capstone', desc: 'Uma hora: voa 18 m; inimigos a 9 m testam Sabedoria ou ficam amedrontados, e os ataques contra eles têm vantagem.' },
  { id: 'dreadLord', name: 'Senhor do Pavor', icon: '☠', who: (c) => lv(c, 'paladin', 'oathbreaker') >= 20, cost: 'action', res: 'capstone', desc: 'Um minuto: trevas a 9 m; inimigos assustados que começam o turno nelas sofrem 4d10 psíquico, e quem depende da visão ataca você com desvantagem.' },
  // ---- patrulheiro
  { id: 'vanish', name: 'Desaparecer', icon: '◌', who: (c) => lv(c, 'ranger') >= 14 && lv(c, 'rogue') < 2, cost: 'bonus', desc: 'Esconder-se como ação bônus.' },
  { id: 'volley', name: 'Saraivada', icon: '➹', who: (c) => lv(c, 'ranger', 'hunter') >= 11 && chose(c, RAJADAS, 'Saraivada'), cost: 'action', target: 'foe', range: 30, fight: true, desc: 'Um tiro contra cada inimigo a até 3 m do ponto mirado.' },
  { id: 'whirlwind', name: 'Ataque Giratório', icon: '⟳', who: (c) => lv(c, 'ranger', 'hunter') >= 11 && chose(c, RAJADAS, 'Ataque Giratório'), cost: 'action', fight: true, desc: 'Um golpe corpo a corpo contra cada inimigo ao seu alcance.' },
  { id: 'companion', name: 'Companheiro de Patrulha', icon: '🐾', who: (c) => lv(c, 'ranger', 'beast_master') >= 3, cost: 'action',
    options: () => BUILTIN_MONSTERS.filter((m) => /^besta/i.test(m.type) && m.cr <= 0.25 && ['tiny', 'small', 'medium'].includes(m.size)).map((m) => ({ id: m.id, label: m.name, sub: `ND ${crLabel(m.cr)}` })),
    desc: 'Chama a sua besta (Média ou menor, ND 1/4 ou menos). Ela soma a sua proficiência à CA, aos ataques e ao dano. Só fora de combate.' },
  // ---- monge
  { id: 'flurry', name: 'Rajada de Golpes', icon: '✊', who: (c) => lv(c, 'monk') >= 2, cost: 'bonus', res: 'ki', fight: true, desc: 'Depois de Atacar, dois golpes desarmados.' },
  { id: 'patient', name: 'Defesa Paciente', icon: '◇', who: (c) => lv(c, 'monk') >= 2, cost: 'bonus', res: 'ki', fight: true, desc: 'Esquivar como ação bônus.' },
  { id: 'windDash', name: 'Passo do Vento: Disparada', icon: '»', who: (c) => lv(c, 'monk') >= 2, cost: 'bonus', res: 'ki', fight: true, desc: 'Disparada como ação bônus.' },
  { id: 'windSlip', name: 'Passo do Vento: Desengajar', icon: '↶', who: (c) => lv(c, 'monk') >= 2, cost: 'bonus', res: 'ki', fight: true, desc: 'Desengajar como ação bônus.' },
  { id: 'still', name: 'Mente Tranquila', icon: '☯', who: (c) => lv(c, 'monk') >= 7 && calm(c), cost: 'action', desc: 'Encerra em você um efeito que o deixa enfeitiçado ou amedrontado.' },
  { id: 'whole', name: 'Integridade Corporal', icon: '✚', who: (c) => lv(c, 'monk', 'open_hand') >= 6, cost: 'action', res: 'wholeness', desc: 'Recupera 3 × nível de monge em PV.' },
  { id: 'empty', name: 'Corpo Vazio', icon: '◌', who: (c) => lv(c, 'monk') >= 18, cost: 'action', res: 'ki', need: 4, desc: 'Um minuto: invisível e resistente a todo dano, menos de força.' },
  { id: 'palmEnd', name: 'Encerrar a Palma Vibrante', icon: '☠', who: (c) => lv(c, 'monk', 'open_hand') >= 17, cost: 'action', target: 'foe', range: 99, desc: 'Quem carrega as suas vibrações testa Constituição: cai a 0 PV ou sofre 10d10 necrótico.' },
  { id: 'shadowStep', name: 'Passo das Sombras', icon: '☽', who: (c) => lv(c, 'monk', 'shadow') >= 6, cost: 'bonus', target: 'cell', range: 12, desc: 'De uma sombra para outra a até 18 m; vantagem no próximo ataque corpo a corpo deste turno.' },
  { id: 'shadowCloak', name: 'Manto de Sombras', icon: '☽', who: (c) => lv(c, 'monk', 'shadow') >= 11 || !!c.invocations?.includes('Uno com as Sombras'), cost: 'action', desc: 'Na penumbra ou na escuridão: fica invisível até atacar ou conjurar.' },
  { id: 'whip', name: 'Chicote de Água', icon: '≈', who: (c) => discipline(c, 'Chicote de Água'), cost: 'action', res: 'ki', need: 2, target: 'foe', range: 6, options: () => [{ id: 'pull', label: 'Puxar até 7,5 m' }, { id: 'prone', label: 'Derrubar' }], desc: '3d10 contundente, e o alvo é puxado ou cai; Destreza reduz à metade e evita o resto.' },
  { id: 'airFist', name: 'Punho do Ar Contínuo', icon: '≋', who: (c) => discipline(c, 'Punho do Ar Contínuo'), cost: 'action', res: 'ki', need: 2, target: 'foe', range: 6, desc: '3d10 contundente, empurra 6 m e derruba; Força reduz à metade e evita o resto.' },
  { id: 'fireFangs', name: 'Presas da Serpente de Fogo', icon: '🔥', who: (c) => discipline(c, 'Presas da Serpente de Fogo') && !effect(c, 'fireFangs'), cost: 'free', res: 'ki', fight: true, desc: 'Neste turno, os golpes desarmados alcançam 3 m a mais e causam dano de fogo.' },
  // ---- bardo
  { id: 'inspire', name: 'Inspiração de Bardo', icon: '♪', who: (c) => lv(c, 'bard') >= 1, cost: 'bonus', res: 'inspiration', target: 'ally', range: 12, desc: 'O aliado ganha o seu dado de inspiração: ele se soma sozinho ao primeiro ataque ou resistência que falharia por pouco.' },
  { id: 'countercharm', name: 'Canção de Proteção', icon: '♫', who: (c) => lv(c, 'bard') >= 6, cost: 'action', desc: 'Até o fim do seu próximo turno, você e os aliados a 9 m têm vantagem contra medo e encanto.' },
  { id: 'tale', name: 'Contos do Além', icon: '🕯', who: (c) => lv(c, 'bard', 'spirits') >= 3 && !effect(c, 'tale'), cost: 'bonus', res: 'inspiration', desc: 'Rola o dado de Inspiração na tabela de Contos e guarda o conto até usá-lo.' },
  { id: 'tellTale', name: 'Contar o conto', icon: '🕯', who: (c) => !!effect(c, 'tale'), cost: 'action', target: 'any', range: 6, desc: 'Libera o conto guardado numa criatura a até 9 m.' },
  // ---- clérigo
  { id: 'turnUndead', name: 'Expulsar Mortos-Vivos', icon: '☼', who: (c) => lv(c, 'cleric') >= 2, cost: 'action', res: 'channel', desc: 'Mortos-vivos a até 9 m testam Sabedoria ou fogem por 1 minuto; do 5º nível em diante, os mais fracos são destruídos.' },
  { id: 'preserve', name: 'Preservar a Vida', icon: '✚', who: (c) => lv(c, 'cleric', 'life') >= 2, cost: 'action', res: 'channel', desc: 'Divide 5 × nível de clérigo em PV entre os aliados mais feridos a até 9 m (até metade do máximo de cada um).' },
  { id: 'dawn', name: 'Radiação do Amanhecer', icon: '☼', who: (c) => lv(c, 'cleric', 'light') >= 2, cost: 'action', res: 'channel', desc: 'Inimigos a até 9 m: Constituição, 2d10 + nível radiante (metade se passar). Apaga escuridão mágica.' },
  { id: 'corona', name: 'Coroa de Luz', icon: '☼', who: (c) => lv(c, 'cleric', 'light') >= 17, cost: 'action', desc: 'Um minuto de luz solar: inimigos a 18 m têm desvantagem contra suas magias de fogo e radiantes.' },
  { id: 'charmNature', name: 'Enfeitiçar Animais e Plantas', icon: '❦', who: (c) => lv(c, 'cleric', 'nature') >= 2, cost: 'action', res: 'channel', desc: 'Bestas e plantas a até 9 m: Sabedoria ou ficam enfeitiçadas por 1 minuto ou até sofrer dano.' },
  { id: 'duplicity', name: 'Invocar Duplicidade', icon: '⧉', who: (c) => lv(c, 'cleric', 'trickery') >= 2, cost: 'action', res: 'channel', desc: 'Uma cópia ilusória luta ao seu lado por 1 minuto (concentração): seus ataques corpo a corpo têm vantagem.' },
  { id: 'trickCloak', name: 'Manto de Sombras', icon: '☽', who: (c) => lv(c, 'cleric', 'trickery') >= 6, cost: 'action', res: 'channel', desc: 'Invisível até o fim do seu próximo turno, ou até atacar ou conjurar.' },
  { id: 'trickBless', name: 'Bênção do Trapaceiro', icon: '☽', who: (c) => lv(c, 'cleric', 'trickery') >= 1, cost: 'action', target: 'ally', range: 1, desc: 'Um aliado ganha vantagem em Furtividade por 1 hora.' },
  { id: 'plea', name: 'Intervenção Divina', icon: '✝', who: (c) => lv(c, 'cleric') >= 10, cost: 'action', res: 'plea', desc: 'Role d100: até o seu nível de clérigo, a divindade intervém (o mestre decide como). No 20º nível, sempre.' },
  // ---- druida
  { id: 'shape', name: 'Forma Selvagem', icon: '🐾', who: (c) => lv(c, 'druid') >= 2 && !c.form, cost: 'action', res: 'shape',
    options: (c) => wildShapes(c).map((m) => ({ id: m.id, label: m.name, sub: `ND ${crLabel(m.cr)}${/^elemental/i.test(m.name) ? ' · 2 usos' : ''}` })),
    desc: 'Vira uma besta: usa os PV, a CA e os ataques dela e mantém a mente. A 0 PV volta ao normal, e o dano que sobrar passa para você. O Círculo da Lua usa a ação bônus.' },
  { id: 'unshape', name: 'Voltar à forma normal', icon: '✕', who: (c) => !!c.form && !!c.effects?.some((e) => e.spell === c.form!.spell && e.by === c.id), cost: 'bonus', desc: 'Termina a transformação.' },
  { id: 'moonHeal', name: 'Curar na forma de besta', icon: '✚', who: (c) => lv(c, 'druid', 'moon') >= 2 && c.form?.spell === 'wild_shape', cost: 'bonus', options: slotOptions, desc: 'Gasta um espaço de magia: 1d8 PV por nível do espaço.' },
  // ---- feiticeiro
  { id: 'toSlot', name: 'Criar espaço de magia', icon: '✦', who: (c) => lv(c, 'sorcerer') >= 2, cost: 'bonus',
    options: (c) => [1, 2, 3, 4, 5].filter((n) => classTable('slotCost', n) <= leftOf(c, 'sp') && (c.spellcasting?.used[n - 1] ?? 0) > 0).map((n) => ({ id: String(n), label: `Espaço de ${n}º nível`, sub: `${classTable('slotCost', n)} pontos` })),
    desc: 'Fonte de Magia: troca pontos de feitiçaria por um espaço já gasto.' },
  { id: 'toPoints', name: 'Converter espaço em pontos', icon: '✦', who: (c) => lv(c, 'sorcerer') >= 2 && (c.used?.sp ?? 0) > 0, cost: 'bonus', options: slotOptions, desc: 'Fonte de Magia: gasta um espaço e recupera pontos iguais ao nível dele.' },
  { id: 'tides', name: 'Marés de Caos', icon: '✺', who: (c) => lv(c, 'sorcerer', 'wild_magic') >= 1, cost: 'free', res: 'tides', desc: 'Vantagem na sua próxima jogada de ataque ou resistência.' },
  { id: 'wings', name: 'Asas de Dragão', icon: '♆', who: (c) => lv(c, 'sorcerer', 'draconic') >= 14 && !effect(c, 'dragon_wings') && !wearing(c), cost: 'bonus', desc: 'Voa com o seu deslocamento até dispensar as asas.' },
  { id: 'affinity', name: 'Afinidade Elemental: resistir', icon: '◈', who: (c) => lv(c, 'sorcerer', 'draconic') >= 6 && !!c.dragon, cost: 'free', res: 'sp', desc: 'Um ponto: resistência ao tipo de dano do seu ancestral por 1 hora.' },
  { id: 'dragonFear', name: 'Presença Dracônica', icon: '♆', who: (c) => lv(c, 'sorcerer', 'draconic') >= 18, cost: 'action', res: 'sp', need: 5, options: () => FEAR_OR_CHARM, desc: 'Inimigos a até 18 m: Sabedoria ou ficam amedrontados ou enfeitiçados por 1 minuto (concentração).' },
  // ---- bruxo
  { id: 'fey', name: 'Presença Feérica', icon: '✿', who: (c) => lv(c, 'warlock', 'archfey') >= 1, cost: 'action', res: 'fey', options: () => FEAR_OR_CHARM, desc: 'Criaturas a até 1,5 m: Sabedoria ou ficam enfeitiçadas ou amedrontadas até o fim do seu próximo turno.' },
  { id: 'escapeMist', name: 'Névoa de Fuga', icon: '☁', who: (c) => lv(c, 'warlock', 'archfey') >= 6, cost: 'reaction', res: 'escape', target: 'cell', range: 12, fight: true, desc: 'Reação depois de sofrer dano: some e reaparece a até 18 m, invisível até o seu próximo turno, atacar ou conjurar.' },
  { id: 'delirium', name: 'Delírio Sombrio', icon: '✿', who: (c) => lv(c, 'warlock', 'archfey') >= 14, cost: 'action', res: 'delirium', target: 'foe', range: 12, options: () => FEAR_OR_CHARM, desc: 'Sabedoria ou a criatura fica presa num reino ilusório por 1 minuto (concentração) ou até sofrer dano.' },
  { id: 'thrall', name: 'Criar Lacaio', icon: '👁', who: (c) => lv(c, 'warlock', 'great_old_one') >= 14, cost: 'action', target: 'foe', range: 1, desc: 'Toca um humanoide incapacitado: ele passa a obedecer você.' },
  // ---- mago
  { id: 'portent', name: 'Prodígio', icon: '🎲', who: (c) => lv(c, 'wizard', 'divination') >= 2, cost: 'free', res: 'portent', target: 'any', range: 99,
    options: (c) => portents(c).map((v, i) => ({ id: String(i), label: `Dado ${v}`, sub: 'troca o próximo d20 do alvo' })),
    desc: 'Os d20 rolados no último descanso longo: escolha um e em quem usar; o próximo ataque ou resistência daquela criatura sai com esse valor.' },
  { id: 'gaze', name: 'Olhar Hipnotizante', icon: '👁', who: (c) => lv(c, 'wizard', 'enchantment') >= 2, cost: 'action', target: 'foe', range: 1, desc: 'Sabedoria ou o alvo fica hipnotizado até o fim do seu próximo turno; use de novo para manter.' },
  { id: 'transpose', name: 'Transposição Benigna', icon: '✦', who: (c) => lv(c, 'wizard', 'conjuration') >= 6, cost: 'action', res: 'transpose', target: 'cell', range: 6, desc: 'Teletransporta-se até 9 m, ou troca de lugar com o aliado que estiver na casa. Volta no descanso longo ou ao conjurar uma magia de conjuração.' },
  { id: 'commandUndead', name: 'Comandar Mortos-Vivos', icon: '💀', who: (c) => lv(c, 'wizard', 'necromancy') >= 14, cost: 'action', target: 'foe', range: 12, desc: 'Carisma ou o morto-vivo obedece você. Só um por vez.' },
  { id: 'morph', name: 'Metamorfo', icon: '🐾', who: (c) => lv(c, 'wizard', 'transmutation') >= 10 && !c.form, cost: 'action', res: 'morph', options: () => beasts(1).map((m) => ({ id: m.id, label: m.name, sub: `ND ${crLabel(m.cr)}` })), desc: 'Metamorfose em você mesmo, sem gastar espaço, para uma besta de ND 1 ou menos.' },
  { id: 'thirdEye', name: 'O Terceiro Olho', icon: '👁', who: (c) => lv(c, 'wizard', 'divination') >= 10, cost: 'action', options: () => [{ id: 'dark', label: 'Visão no escuro 18 m' }, { id: 'invisible', label: 'Ver o invisível a 3 m' }], desc: 'Um sentido a mais até descansar.' },
  // ---- raça e talentos
  { id: 'sunHold', name: 'Sol de Platina: deter vampiros', icon: '☀', who: (c) => bears(c, 'sun_symbol'), cost: 'action', res: 'sunSymbol', desc: 'Vampiros e crias a até 9 m testam Sabedoria CD 15 ou ficam paralisados por 1 minuto (repetem no fim do turno).' },
  { id: 'sunLight', name: 'Sol de Platina: luz do sol', icon: '☀', who: (c) => bears(c, 'sun_symbol'), cost: 'action', res: 'sunSymbol', need: 5, desc: 'Luz do sol a 9 m (mais 9 m de penumbra) por 10 minutos.' },
  { id: 'iconHeal', name: 'Ícone do Suplicante: curar', icon: '✚', who: (c) => bears(c, 'supplicant_icon'), cost: 'action', res: 'icon', target: 'any', range: 6, desc: 'Cura 3d8+3 numa criatura a até 9 m (não cura mortos-vivos, constructos nem ínferos).' },
  { id: 'bladeMantle', name: 'Lâmina do Cruzado: manto', icon: '⚔', who: (c) => bears(c, 'crusader_blade'), cost: 'action', res: 'mantle', desc: 'Manto do Cruzado sem gastar espaço (concentração): +1d4 radiante nos golpes seus e dos aliados a até 9 m.' },
  { id: 'terror', name: 'Maça do Terror', icon: '☠', who: (c) => bears(c, 'mace_of_terror'), cost: 'action', res: 'terror', desc: 'Inimigos a até 9 m testam Sabedoria CD 15 ou ficam amedrontados por 1 minuto (repetem no fim do turno).' },
  { id: 'pastLife', name: 'Conhecimento de Vida Passada', icon: '⚰', who: (c) => c.raceId === 'reborn' && !effect(c, 'pastLife'), cost: 'free', res: 'pastLife', desc: 'Soma 1d6 ao seu próximo teste de perícia.' },
  { id: 'borrowed', name: 'Olhos Emprestados', icon: '👁', who: (c) => c.darkGift === 'watchers' && !effect(c, 'scatter'), cost: 'action', res: 'borrowed', desc: 'Por 1 hora, vantagem em Investigação e Percepção, e você não fica cego.' },
  { id: 'scatter', name: 'Dispersar os observadores', icon: '🪶', who: (c) => c.darkGift === 'watchers' && !effect(c, 'scatter'), cost: 'action', res: 'scatter', desc: 'Lidar com Animais CD 15 (1 minuto, fora do combate): por 1 hora, some a Presença Terrível e também os Olhos Emprestados.' },
  { id: 'breath', name: 'Arma de Sopro', icon: '🐉', who: (c) => !!c.breath, cost: 'action', res: 'breath', target: 'foe', range: 6, desc: 'Sopro do seu ancestral dracônico na direção do alvo; metade em quem passar no teste.' },
  { id: 'leader', name: 'Líder Inspirador', icon: '⚑', who: (c) => feat(c, 'inspiring_leader'), cost: 'action', res: 'speech', desc: 'Dez minutos de discurso: até 6 aliados a 9 m ganham PV temporários (nível + Carisma). Só fora de combate.' },
  { id: 'medic', name: 'Curandeiro', icon: '✚', who: (c) => feat(c, 'healer'), cost: 'action', target: 'ally', range: 1, desc: 'Cura 1d6 + 4 + nível do alvo. Uma vez por criatura a cada descanso.' },
  { id: 'shieldBash', name: 'Golpe de escudo', icon: '◙', who: (c) => feat(c, 'shield_master') && shielded(c), cost: 'bonus', target: 'foe', range: 1, fight: true, options: () => [{ id: 'push', label: 'Empurrar 1,5 m' }, { id: 'prone', label: 'Derrubar' }], desc: 'Mestre de Escudo: depois de Atacar, empurra ou derruba com a ação bônus.' },
];
const FEAR_OR_CHARM = [{ id: 'amedrontado', label: 'Amedrontar' }, { id: 'enfeitiçado', label: 'Enfeitiçar' }];
const POWER: Record<string, Power> = Object.fromEntries(POWERS.map((p) => [p.id, p]));
/** Ação do bloco de estatísticas (sopro, olhar, ação lendária) como habilidade da barra. */
function statPower(a: StatAct): Power {
  return {
    id: `stat:${a.id}`, act: a, name: a.name, icon: a.legend ? '♛' : '☠', who: () => true, cost: a.legend ? 'free' : 'action', fight: !!a.legend,
    res: a.legend ? 'legendary' : undefined, need: a.legend, target: a.area === 'burst' ? undefined : a.area === 'ball' ? 'any' : 'foe', max: () => a.max, range: a.range, desc: a.desc,
  };
}
export const powerName = (id: string) => POWER[id]?.name;
export const powersOf = (c: Creature) => [...POWERS.filter((p) => p.who(c)), ...statActs(c.stat).map(statPower)];
export const powerOf = (c: Creature, id: string): Power | undefined => {
  if (!id.startsWith('stat:')) return POWER[id]?.who(c) ? POWER[id] : undefined;
  const a = statActs(c.stat).find((x) => `stat:${x.id}` === id);
  return a && statPower(a);
};
/** Por que a ação do bloco ainda não voltou, ou ''. */
export const statSpent = (c: Creature, a?: StatAct) => (!a || (c.used?.[`stat:${a.id}`] ?? 0) < (a.recharge ? 1 : a.perDay ?? 1e9) ? '' : a.recharge ? `volta com ${a.recharge} ou mais no d6, no começo do turno` : 'sem usos (volta no descanso longo)');
/** Custo de ação de verdade: a Forma Selvagem é bônus na Lua. */
export const powerCost = (c: Creature, p: Power): PowerCost => (p.id === 'shape' && lv(c, 'druid', 'moon') >= 2 ? 'bonus' : p.cost);

/** Por que a habilidade não dá para usar agora (o que a tela consegue saber), ou ''. */
export function powerOff(s: GameState, c: Creature, p: Power, turn: { fight: boolean; mine: boolean }): string {
  const cb = turn.mine ? s.combat : null, cost = powerCost(c, p);
  const spare = (p.id === 'grapple' || p.id === 'shove') && !!cb?.attacksLeft;
  if (p.res && leftOf(c, p.res) < (p.need ?? 1)) return `sem ${RES[p.res].label} (volta no descanso)`;
  if (statSpent(c, p.act)) return statSpent(c, p.act);
  if (p.fight && !turn.fight) return 'só em combate';
  if (p.act?.legend) return turn.mine ? 'só no turno dos outros' : '';
  if (cost === 'reaction') return s.combat?.order.find((o) => o.creatureId === c.id)?.reactionUsed ? 'reação já usada' : '';
  if (turn.fight && !turn.mine) return 'não é o turno';
  if (cost === 'action' && cb?.actionUsed && !spare) return 'ação já usada';
  if (cost === 'bonus' && cb?.bonusUsed) return 'ação bônus já usada';
  return p.options && !p.options(c, s).length ? 'nenhuma opção agora' : '';
}

export const beasts = (cr: number) => BUILTIN_MONSTERS.filter((m) => /^besta/i.test(m.type) && m.cr <= cr).sort((a, b) => b.cr - a.cr || a.name.localeCompare(b.name, 'pt-BR'));

/** Dados do Prodígio ainda guardados (rolados no descanso longo). */
export const portents = (c: Creature): number[] => [0, 1, 2].slice(0, maxOf(c, 'portent')).map((i) => c.used?.[`portent${i}`] ?? 0).filter((v) => v > 0);

function slotOptions(c: Creature) {
  const sc = c.spellcasting;
  return (sc?.slots ?? []).flatMap((n, i) => (n > (sc!.used[i] ?? 0) ? [{ id: String(i + 1), label: `Espaço de ${i + 1}º nível` }] : []));
}

/** Tabela dos Contos do Além (Colégio dos Espíritos). */
export const TALES = ['Animal Esperto', 'Duelista Renomado', 'Amigos Amados', 'Fugitivo', 'Vingador', 'Viajante', 'Sedutor', 'Fantasma', 'Bruto', 'Dragão', 'Anjo', 'Dobra-Mente'];

/** Efeito visível de quem está em fúria. */
export function rageEffect(c: Creature, option = ''): Effect {
  const frenzy = option === 'frenzy', name = option && !frenzy ? `Fúria (${option})` : 'Fúria';
  return {
    spell: 'rage', name, by: c.id, cond: 'em fúria', ttlEnds: 10, frenzy: frenzy || undefined, fed: true,
    resist: option === 'Urso' ? [...PHYS, 'ácido', 'elétrico', 'fogo', 'energia', 'frio', 'necrótico', 'radiante', 'trovejante', 'veneno'] : PHYS,
  };
}
export const rageDamage = (c: Creature) => (raging(c) ? classTable('rageDamage', lv(c, 'barbarian')) : 0);
