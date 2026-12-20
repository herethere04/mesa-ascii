import { advanceOrder, acSecret, dying, canAct, channelUses, cleaveBonus, controlUndead, cleaveTurn, dreadAspect, dreadAspectRetry, fearCloser, fearSources, flanking, greatWeaponReroll, hateAura, initiative, powerAttack, rangedCrowded, smiteDice, tickEffects } from '../rust/combat';
import { controllerKey, takeControl } from './controle';
import { applyAbility } from '../rust/ability';
import { applyAction } from '../rust/actions';
import { applyGear } from '../rust/gear';
import { applyCampaign } from '../rust/campaign';
import { advantage, outcome, core, numbers } from '../rust/core';
import type { Ability, AttackKey, Combatant, CombatState, Creature, Effect, GameState, Intent, ItemDef, ItemInstance, LogEntry, Rules, Slot } from './types';
import { canBearAspect, loadOf } from './carga';
import { ITEMS, inst, item, newUid } from './items';
import { dualWielder, weaponProficient } from './armas';
import { d20, fmtMod, rnd, roll, type Crit } from './dice';
import { armorClass, creatureFromTemplate, mod, passivePerception, saveBonus, skillBonus } from './templates';
import { blockGrid, dist, isWalkableTile, pathTo, reachable, tileAt } from './grid';
import { monsterToCreature, splitDamage } from './dnd/monstros';
import { rangedField, canSee, lineOfSight, sightRange, LIGHT_SOURCES, lightGrid, lightOptions, SEEN_DIM, SEEN_GRAY, visionGrid } from './vision';
import { SPELL } from './dnd/dados';
import { abilityScore, activeWorn, attuneBlock, ATTUNE_MS, carried, isAttuned, magicActive } from './sintonia';
import { DARK_GIFT, DOMAIN_BLOCKED, REVIVAL_SPELLS, tarokkaReading, touchDice } from './dnd/ravenloft';
import { boardLevel, checkmateReady, checkmateVictims, checkmateWait, leapCells, pieceLeap, PIECES, promoCost, promotionOf, sorceryLeft } from './tabuleiro';
import {
  areaVictims, attacksPerAction, BUFFS, castingStats, castTime, classLevel, classLevels, healAddsMod, maxTargets, saveCondition,
  slotChoices, spellArea, spellDamage, spellFriendly, spellHeal, spellKind, spellRange, spellTtl, targetMode, EFFECTS, targetsDead,
} from './magia';

// O motor de regras. Roda SOMENTE no computador do mestre (o anfitrião).
// Jogadores mandam "intenções"; aqui elas são validadas e aplicadas.

export interface Ctx {
  isDm: boolean;
  playerKey: string;
  /** Chamada feita pelo próprio motor (ex.: ataque de oportunidade); nunca vem da rede. */
  internal?: boolean;
}

export type GameEvent =
  | { k: 'toast'; to: 'all' | 'dm' | string; text: string; tone?: 'good' | 'bad' | 'info' }
  /** Resultado do furto para o ladrão (cartão no meio da tela): item (id), nome, quantidade ou moedas. */
  | { k: 'steal'; to: string; outcome: 'ok' | 'quiet' | 'noticed' | 'failed'; victim: string; item?: string; name: string; qty: number; thief?: string }
  | { k: 'move'; id: string; path: { x: number; y: number }[] }
  | {
      k: 'dice'; to: 'all' | 'dm' | string; who: string; label: string; value: number; detail: string; tone?: 'good' | 'bad' | 'info';
      /** Dados rolados (para a animação); `dropped` = o dado descartado na vantagem/desvantagem. */
      faces?: DieFace[];
      /** Bônus somado aos dados. */
      mod?: number;
      /** Alvo a bater (CA ou CD) e o rótulo dele. */
      vs?: number; vsLabel?: string;
      outcome?: 'hit' | 'miss' | 'crit' | 'fumble' | 'pass' | 'fail' | 'heal';
      /** Dano: o que cada alvo levou de fato, quando difere do rolado (metade no teste, resistência...). */
      applied?: { who: string; amount: number; why?: string }[];
      /** Ajustes mostrados depois que o dado para (ex.: −5 do golpe poderoso); `value` já inclui todos. */
      post?: { label: string; amount: number }[];
      /** CA secreta para os jogadores (escudo com ?); acBreak: este ataque a revelou (escudo quebra). */
      acHidden?: boolean; acBreak?: boolean;
      /** Dano repetido (Mísseis Mágicos: cada dardo soma o mesmo valor). */
      times?: number;
      /** Crítico "máximo + rolagem": `top` é a soma dos dados cheios (fora de `faces` e de `mod`). */
      top?: number;
      /** Rolagens de iniciativa do mesmo combate aparecem juntas. */
      group?: 'init';
      /** Criatura que rolou. */
      id?: string;
    }
  | { k: 'turn'; id: string; name: string; round: number }
  | { k: 'hit'; id: string; amount: number; crit: boolean }
  | { k: 'miss'; id: string }
  /** PV recuperados (número verde na tela). */
  | { k: 'heal'; id: string; amount: number }
  | { k: 'attack'; id: string; target: string }
  /** Destruição Divina: a lâmina brilha (ou vira sombra, no Quebrador de Juramento) no golpe. */
  | { k: 'smite'; id: string; dark: boolean }
  | { k: 'aspect'; id: string }
  /** Magia conjurada: a tela toca a animação (origem = conjurador; alvos; ponto mirado; teleporte de `from` para `to`). */
  | { k: 'spell'; id: string; spell: string; level: number; targets: string[]; at?: { x: number; y: number }; src?: { x: number; y: number }; dst?: { x: number; y: number }; hit?: boolean }
  /** `wait`: segundos até mostrar o saque (a abertura do baú fechado toca antes; quem abriu espera). */
  | { k: 'openLoot'; to: string; container: string; wait?: number }
  | { k: 'combatPrompt'; to: 'dm'; ids: string[] };

export interface DieFace { sides: number; value: number; dropped?: boolean }

const d20Faces = (r: { value: number; rolls: number[] }): DieFace[] => {
  // na vantagem/desvantagem, marca como descartado o dado que não foi usado
  let used = false;
  return r.rolls.map((v) => { const keep = !used && v === r.value; if (keep) used = true; return { sides: 20, value: v, dropped: !keep }; });
};

export interface Result {
  ok: boolean;
  error?: string;
  events: GameEvent[];
}

const MAX_LOG = 400;

/** Tira separadores do começo e um ")" sobrando no fim do texto de efeito. */
function trimEffect(t: string): string | undefined {
  let r = t.replace(/^[,;(\s]+/, '').trimEnd();
  while (r.endsWith(')') && (r.match(/\(/g)?.length ?? 0) < (r.match(/\)/g)?.length ?? 0)) r = r.slice(0, -1).trimEnd();
  return r || undefined;
}

const SAVE_ABILITY: Record<string, 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha'> = { for: 'str', des: 'dex', con: 'con', int: 'int', sab: 'wis', car: 'cha' };

function log(s: GameState, kind: LogEntry['kind'], text: string, extra: Partial<LogEntry> = {}) {
  s.log.push({ id: s.nextLogId++, t: Date.now(), kind, text, ...extra });
  if (s.log.length > MAX_LOG) s.log.splice(0, s.log.length - MAX_LOG);
}

export const speedSquares = (c: Creature) => Math.floor(c.speed / 5);

/** Deslocamento que ainda resta no turno (em pés), contando a Disparada. */
/** Deslocamento com os efeitos (Cavalo +3 m, Rainha +4,5 m); Imobilização zera. */
/** Carga (Livro do Jogador): acima da capacidade anda 1,5 m; na variante, sobrecarga −3 m e pesada −6 m. */
export const speedOf = (c: Creature, rules?: Partial<Rules>) => {
  if (core) {
    const load = loadOf(c, rules?.encumbrance ?? 'basic');
    const bonus = (c.effects ?? []).reduce((n, e) => n + (e.speed ?? 0), 0);
    return core.speed(c.speed, bonus, !!c.effects?.some(e => e.stuck), c.exhaustion ?? 0,
      c.conditions.includes('lento'), load === 'over' ? 3 : load === 'heavy' ? 2 : load === 'light' ? 1 : 0);
  }
  if (c.effects?.some((e) => e.stuck) || (c.exhaustion ?? 0) >= 5) return 0;
  let v = c.speed + (c.effects ?? []).reduce((n, e) => n + (e.speed ?? 0), 0);
  const load = loadOf(c, rules?.encumbrance ?? 'basic');
  if (load === 'over') return Math.min(v, 5);
  if (load === 'light') v -= 10;
  if (load === 'heavy') v -= 20;
  v = Math.max(0, v);
  return (c.exhaustion ?? 0) >= 2 || c.conditions.includes('lento') ? Math.floor(v / 10) * 5 : v;
};
export const moveLeft = (cb: CombatState, c: Creature, rules?: Partial<Rules>) => Math.max(0, speedOf(c, rules) + (cb.dashFeet ?? 0) - cb.movedSquares);

/** A segunda mão pode atacar (Combater com Duas Armas)? Precisa de duas armas leves de corpo a corpo
 *  (com o talento Ambidestro, qualquer arma corpo a corpo de uma mão serve). */
export function offhandReady(c: Creature) {
  const m = item(c.equipment.mainHand), o = item(c.equipment.offHand);
  return twfWeapon(c, m) && twfWeapon(c, o);
}
/** Arma que serve para Combater com Duas Armas. */
export function twfWeapon(c: Creature, d: ReturnType<typeof item>) {
  if (!d || d.type !== 'weapon' || d.props?.includes('ranged') || d.props?.includes('twoHanded')) return false;
  return !!d.props?.includes('light') || dualWielder(c);
}

/** Bônus de Bênção/Perdição (1d4 a mais ou a menos) para ataques e resistências. */
function blessRoll(c: Creature): { v: number; txt: string } {
  let v = 0;
  const parts: string[] = [];
  for (const e of c.effects ?? []) {
    if (!e.d4) continue;
    const r = rnd(4) * e.d4;
    v += r;
    parts.push(`${e.name} ${r >= 0 ? '+' : ''}${r}`);
  }
  return { v, txt: parts.length ? ` (${parts.join(', ')})` : '' };
}

/** Tira um efeito da criatura (e a condição que ele mostrava). */
function dropEffect(t: Creature, e: Effect) {
  t.effects = (t.effects ?? []).filter((x) => x !== e);
  if (e.control) t.hostile = !!e.wasHostile;
  if (e.cond && !t.effects.some((x) => x.cond === e.cond)) t.conditions = t.conditions.filter((x) => x !== e.cond);
  // Ajuda de mesas antigas, que ainda subia os PV máximos
  if (e.hp) { t.maxHp -= e.hp; t.hp = Math.min(t.hp, t.maxHp); }
  // os PV extras que vieram deste efeito acabam com ele
  if (t.tempBy && t.tempBy === e.spell) { t.tempHp = 0; t.tempBy = undefined; }
}

/** PV temporários não se somam: fica o maior. `by` liga os PV ao efeito que os deu (somem com ele). */
function giveTemp(t: Creature, v: number, by?: string): boolean {
  if (v <= (t.tempHp ?? 0)) return false;
  t.tempHp = v;
  t.tempBy = by;
  return true;
}

function addEffect(t: Creature, e: Effect) {
  // a mesma magia não se acumula: troca pela nova
  for (const old of (t.effects ?? []).filter((x) => x.spell === e.spell)) dropEffect(t, old);
  (t.effects ??= []).push(e);
  if (e.cond && !t.conditions.includes(e.cond)) t.conditions.push(e.cond);
  if (e.hp) { t.maxHp += e.hp; t.hp += e.hp; }
}

/** Fim da concentração: some tudo o que dependia dela. */
function endConcentration(s: GameState, caster: Creature, why: string) {
  const id = caster.concentration;
  if (!id) return;
  caster.concentration = undefined;
  for (const o of Object.values(s.creatures)) for (const e of [...(o.effects ?? [])]) if (e.by === caster.id && e.conc) dropEffect(o, e);
  log(s, 'combat', `${caster.name} perdeu a concentração em ${SPELL[id]?.name ?? id} (${why}).`);
}

/** Resistência, imunidade e vulnerabilidade do bloco de estatísticas (só tipos simples, ex.: "fogo"). */
/** Soma dos dados de um dano (para o palco mostrar o bônus que não é dado). */
const faceSum = (f: { value: number; dropped?: boolean }[]) => f.reduce((t, x) => t + (x.dropped ? 0 : x.value), 0);
/** Soma dos dados cheios do crítico "máximo + rolagem" (o máximo de cada dado rolado). */
const topSum = (f: { sides: number; dropped?: boolean }[], cm: Crit) => (cm === 'max' ? f.reduce((t, x) => t + (x.dropped ? 0 : x.sides), 0) : 0);
/** Tira os parênteses da nota de dano: " (resistente: metade)" → "resistente: metade". */
const why = (note: string) => note.replace(/^\s*\(|\)\s*$/g, '').replace(/\)\s*\(/g, '; ').trim();

function adjustDamage(t: Creature, amount: number, type: string): [number, string] {
  const key = type.toLowerCase();
  const has = (list?: string[]) => !!list?.some(x => x.trim().toLowerCase() === key);
  const immune = has(t.stat?.immune), resist = has(t.stat?.resist);
  const weak = has(t.stat?.vulnerable), innate = has(t.resist);
  const fx = !(immune || resist || weak || innate) && t.effects?.find(e => has(e.resist));
  const worn = !(immune || resist || weak || innate || fx) && activeWorn(t).find(d => has(d.resist));
  const source = core?.defense
    ? core.defense(immune,resist,weak,innate,!!fx,!!worn)
    : immune ? 1 : resist ? 2 : weak ? 3 : innate ? 2 : fx ? 4 : worn ? 5 : 0;
  if (!source) return [amount,''];
  const adjusted = core?.defended_damage ? core.defended_damage(amount,source)
    : source === 1 ? 0 : source === 3 ? amount*2 : Math.floor(amount/2);
  if (source === 1) return [adjusted,' (imune)'];
  if (source === 3) return [adjusted,' (vulnerável: dobro)'];
  if (source === 4 && fx) return [adjusted,` (resistente por ${fx.name}: metade)`];
  if (source === 5 && worn) return [adjusted,` (resistente pelo ${worn.name}: metade)`];
  return [adjusted,' (resistente: metade)'];
}

/** Penalidade da Pontuação de Estresse (regra da campanha). */
const stressPen = (s: GameState, c: Creature) => (s.rules.stress !== false ? c.stress ?? 0 : 0);

const isUndead = (t: Creature) => /morto-vivo/i.test(t.stat?.type ?? '');
/** Combate com Armas Grandes: os dados que caíram 1 ou 2 rolam de novo uma vez (decidido no Rust). */
/** Como o crítico rola o dano: máximo dos dados + rolagem normal (padrão) ou dados em dobro (regra da casa). */
const critMode = (s: GameState, crit: boolean): Crit => (!crit ? false : s.rules.crit === 'double' ? 'double' : 'max');

function rerollLow(rr: ReturnType<typeof roll>, label: string): ReturnType<typeof roll> {
  const again = greatWeaponReroll(rr.dice.map((d) => d.value), true);
  if (!again.some(Boolean)) return rr;
  const shown: string[] = [];
  const dice = rr.dice.map((d, i) => {
    if (!again[i]) { shown.push(String(d.value)); return d; }
    const v = rnd(d.sides);
    shown.push(`${d.value}→${v}`);
    return { ...d, value: v };
  });
  const total = rr.total + dice.reduce((n, d, i) => n + d.value - rr.dice[i].value, 0);
  // parte fixa do crítico "máximo + rolagem" (o que não é dado nem modificador)
  const top = rr.total - rr.mod - rr.dice.reduce((n, d) => n + d.value, 0);
  return { ...rr, dice, rolls: dice.map((d) => d.value), total, text: `${label} = ${top ? `máx ${top} + ` : ''}[${shown.join(', ')}] = ${total} (Armas Grandes)` };
}

const isFiend = (t: Creature) => /ínfero|infero|demônio|diabo/i.test(t.stat?.type ?? '');
const isConstruct = (t: Creature) => /constructo/i.test(t.stat?.type ?? '');

/** Dom Sombrio: um 1 natural dispara a tabela do dom (uma vez até um descanso). */
function giftNat1(s: GameState, c: Creature, events: GameEvent[]) {
  const g = c.darkGift ? DARK_GIFT[c.darkGift] : undefined;
  if (!g?.nat1 || (c.used?.nat1 ?? 0) >= 1) return;
  (c.used ??= {}).nat1 = 1;
  const i = rnd(g.nat1.entries.length) - 1, e = g.nat1.entries[i];
  let txt = e.t;
  if (g.id === 'living_shadow') { const v = rnd(4); txt = `1d4 = ${v}: ${v % 2 ? `−${v}` : `+${v}`} na próxima jogada (sua ou de alguém a até 9 m, à escolha)`; }
  if (e.fx) addEffect(c, { spell: `gift_${i}`, name: g.name, by: c.id, ...e.fx });
  log(s, 'combat', `☽ ${c.name} tirou 1 natural: ${g.name} (${g.nat1.label}, ${i + 1}) — ${txt}.`);
  events.push({ k: 'toast', to: 'all', text: `☽ ${g.name}: ${txt}`, tone: 'info' });
}

/** Gasta a ação (ou a ação bônus) no turno; devolve erro se já foi usada. */
function spend(s: GameState, ctx: Ctx, c: Creature, what: 'action' | 'bonus'): string | null {
  const cb = s.combat;
  if (!cb) return null;
  const enlisted = cb.order.some(o => o.creatureId === c.id);
  const active = isTurnOf(s,c.id);
  const bonus = what === 'bonus';
  const cost = core?.spend_turn
    ? core.spend_turn(enlisted,active,bonus,cb.actionUsed,cb.bonusUsed)
    : !enlisted ? 0 : !active ? -1 : (bonus ? cb.bonusUsed : cb.actionUsed) ? -2 : bonus ? 2 : 1;
  if (cost === -1) return ctx.isDm ? `Não é a vez de ${c.name}.` : 'Não é o seu turno.';
  if (cost === -2) return `${ctx.isDm ? c.name : 'Você'} já usou a ação${bonus ? ' bônus' : ''} neste turno.`;
  if (cost === 1) { cb.actionUsed = true; cb.attacksLeft = 0; }
  if (cost === 2) cb.bonusUsed = true;
  return null;
}

export function currentCombatant(s: GameState): Creature | null {
  if (!s.combat || !s.combat.order.length) return null;
  return s.creatures[s.combat.order[s.combat.turn]?.creatureId] ?? null;
}

const owns = (s: GameState, ctx: Ctx, id: string) => {
  const c = s.creatures[id];
  const key = c ? controllerKey(s, c) : undefined;
  return !!c && (ctx.isDm || (!!key && key === ctx.playerKey));
};

const isTurnOf = (s: GameState, id: string) => !!s.combat && currentCombatant(s)?.id === id;

/** Para quem mandar mensagens privadas de uma criatura (dono ou mestre). */
const addressOf = (c: Creature) => (c.ownerKey ? c.ownerKey : 'dm');

/** Ataques disponíveis: os do bloco de estatísticas (bestiário) ou a arma empunhada. */
export function attackOptions(c: Creature): { key: AttackKey; info: ReturnType<typeof attackInfo> }[] {
  if (c.stat?.attacks.length) return c.stat.attacks.map((_, i) => ({ key: i, info: attackInfo(c, i) }));
  const out: { key: AttackKey; info: ReturnType<typeof attackInfo> }[] = [{ key: 'main', info: attackInfo(c, 'main') }];
  // arma de arremesso na mão direita (adaga, machadinha, lança): também dá para jogar
  if (item(c.equipment.mainHand)?.props?.includes('thrown')) out.push({ key: 'thrown', info: attackInfo(c, 'thrown') });
  if (c.raceId === 'dhampir') out.push({ key: 'bite', info: attackInfo(c, 'bite') });
  return out;
}

export function attackInfo(c: Creature, hand: AttackKey = 'main') {
  // criatura do bestiário: usa os números do bloco de estatísticas
  const sa = c.stat?.attacks.length ? c.stat.attacks[typeof hand === 'number' ? hand : 0] ?? c.stat.attacks[0] : undefined;
  if (sa) {
    const { dice, bonus } = splitDamage(sa.damage);
    const ranged = sa.kind === 'ranged';
    const near = Math.max(1, Math.round(sa.reach / 5));
    return {
      name: sa.name, toHit: sa.toHit, damage: dice, dmgMod: bonus, damageType: sa.damageType, ranged,
      // regra da mesa: à distância vale só o alcance normal (sem o alcance longo com desvantagem)
      range: near, longRange: near, extra: sa.extra,
    };
  }
  if (typeof hand === 'number') hand = 'main';
  if (hand === 'bite') {
    // Dhampir: Mordida Vampírica usa Constituição
    const con = mod(abilityScore(c, 'con'));
    return { name: 'Mordida Vampírica', toHit: con + c.prof, damage: '1d4', dmgMod: con, damageType: 'perfurante', ranged: false, range: 1, longRange: 1, extra: undefined as string | undefined };
  }
  const thrown = hand === 'thrown';
  if (thrown) hand = 'main';
  const wi = hand === 'main' ? c.equipment.mainHand : c.equipment.offHand;
  const w = item(wi);
  const isWeapon = w && w.type === 'weapon';
  const props = (isWeapon && w.props) || [];
  const ranged = props.includes('ranged');
  const str = mod(abilityScore(c, 'str')), dex = mod(abilityScore(c, 'dex'));
  const abil = ranged ? dex : props.includes('finesse') ? Math.max(str, dex) : str;
  const reach = props.includes('reach') ? 2 : 1;
  // Estilos de Luta: Arquearia (+2 para acertar à distância) e Duelismo (+2 de dano com uma arma só)
  const other = item(hand === 'main' ? c.equipment.offHand : c.equipment.mainHand);
  const archery = ranged && c.styles?.includes('Arquearia') ? 2 : 0;
  const duel = isWeapon && !ranged && !thrown && !props.includes('twoHanded') && other?.type !== 'weapon' && c.styles?.includes('Duelismo') ? 2 : 0;
  // sem proficiência com a arma, o ataque não soma o bônus de proficiência
  const pb = isWeapon && !weaponProficient(c, (hand === 'main' ? c.equipment.mainHand : c.equipment.offHand)?.itemId) ? 0 : c.prof;
  const magic = isWeapon && magicActive(c, wi) ? w.bonus ?? 0 : 0;
  if (thrown && isWeapon) {
    // arremesso: ataque à distância com o mesmo atributo do corpo a corpo (6/18 m na adaga e na machadinha)
    const near = w.range ?? 4;
    return {
      name: `${w.name} (arremesso)`, toHit: abil + pb + magic, damage: w.damage ?? '1', dmgMod: abil + magic, damageType: w.damageAs ?? w.damageType ?? '',
      ranged: true, range: near, longRange: near, extra: undefined as string | undefined,
    };
  }
  return {
    name: isWeapon ? w.name : c.darkGift === 'touch_of_death' ? 'Toque Mortal' : 'Desarmado',
    toHit: abil + pb + archery + magic,
    damage: isWeapon ? w.damage ?? '1' : '1',
    dmgMod: abil + duel + magic,
    damageType: isWeapon ? w.damageAs ?? w.damageType ?? '' : 'contundente',
    ranged,
    range: ranged ? w!.range ?? 16 : reach,
    longRange: ranged ? w!.range ?? 16 : reach,
    // Dom Sombrio Toque da Morte: o desarmado causa necrótico extra
    extra: (!isWeapon && c.darkGift === 'touch_of_death' ? `+${touchDice(c.level)} de necrótico` : undefined) as string | undefined,
  };
}

/** Ordena por iniciativa; empate: maior Destreza (regra padrão) e, se ainda empatar, sorteio fixo. */
function sortOrder(s: GameState, order: Combatant[]) {
  const tie = new Map(order.map((o) => [o.creatureId, Math.random()]));
  order.sort((a, b) => {
    if (b.initiative !== a.initiative) return b.initiative - a.initiative;
    if (s.rules.initiativeTies === 'dex') {
      const d = (s.creatures[b.creatureId]?.abilities.dex ?? 0) - (s.creatures[a.creatureId]?.abilities.dex ?? 0);
      if (d) return d;
    }
    return (tie.get(b.creatureId) ?? 0) - (tie.get(a.creatureId) ?? 0);
  });
}

function initEvent(c: Creature, o: Combatant): GameEvent {
  const m = mod(abilityScore(c, 'dex'));
  return { k: 'dice', to: 'all', who: c.name, id: c.id, label: 'Iniciativa', value: o.initiative, detail: `d20 ${o.roll} ${fmtMod(m)}`, faces: [{ sides: 20, value: o.roll }], mod: m, group: 'init' };
}

function legacyAttackCost(enlisted: boolean, cb: CombatState | null, offhand: boolean, ready: boolean) {
  if (enlisted && !cb) return -1;
  if (!ready) return -2;
  if (!cb) return 0;
  if (offhand) return !cb.lightAttack ? -3 : cb.bonusUsed ? -4 : 2;
  return cb.actionUsed && !cb.attacksLeft ? -5 : 1;
}

function legacyCastCost(time: ReturnType<typeof castTime>, level: number, cb: CombatState | null) {
  if (time === 'long') return -1;
  if (time === 'reaction') return 0;
  if (!cb) return -2;
  if (time === 'bonus' && cb.leveledSpell) return -3;
  if (time === 'action' && level > 0 && cb.bonusSpell) return -4;
  if (time === 'bonus' && cb.bonusSpell) return -5;
  if (time === 'action' && cb.actionUsed) return -6;
  if (time === 'bonus' && cb.bonusUsed) return -7;
  return time === 'bonus' ? 2 : 1;
}

function legacyInitiative(s: GameState, alive: Creature[]) {
  const groupRolls = new Map<string, number>();
  const order: Combatant[] = alive.map((c) => {
    let r: number;
    const gk = c.kind === 'npc' && s.rules.groupNpcInitiative && c.templateId ? c.templateId : '';
    if (gk && groupRolls.has(gk)) r = groupRolls.get(gk)!;
    else {
      r = rnd(20);
      if (gk) groupRolls.set(gk, r);
    }
    const init = r + mod(abilityScore(c, 'dex'));
    return { creatureId: c.id, initiative: init, roll: r };
  });
  sortOrder(s, order);
  const first = order.findIndex(o => !s.creatures[o.creatureId].conditions.includes('inconsciente') || dying(s.creatures[o.creatureId]));
  return {order,turn:Math.max(0,first)};
}

function startCombat(s: GameState, ids: string[], events: GameEvent[]) {
  const alive = ids.map((id) => s.creatures[id]).filter((c): c is Creature => !!c && !c.dead);
  if (!alive.length) return;
  const {order,turn} = core?.initiative ? initiative(s,alive) : legacyInitiative(s,alive);
  s.combat = { round: 1, turn, order, movedSquares: 0, actionUsed: false, bonusUsed: false };
  log(s, 'combat', `⚔ COMBATE! Iniciativa: ${order.map((o) => `${s.creatures[o.creatureId].name} ${o.initiative} (d20 ${o.roll}${fmtMod(mod(s.creatures[o.creatureId].abilities.dex))})`).join(' · ')}`);
  for (const o of order) events.push(initEvent(s.creatures[o.creatureId], o));
  announceTurn(s, events);
}

function announceTurn(s: GameState, events: GameEvent[]) {
  const c = currentCombatant(s);
  if (!c) return;
  log(s, 'combat', `Rodada ${s.combat!.round} — vez de ${c.name}`);
  events.push({ k: 'turn', id: c.id, name: c.name, round: s.combat!.round });
}

function nextTurn(s: GameState, events: GameEvent[]) {
  const cb = s.combat;
  if (!cb) return;
  if (core?.combat_turn) return advanceCombat(s,cb,events,-1);
  // tira mortos e removidos sem perder de vista quem estava na vez
  const curId = cb.order[cb.turn]?.creatureId;
  const before = cb.order.slice(0, cb.turn + 1).map((o) => o.creatureId);
  cb.order = cb.order.filter((o) => s.creatures[o.creatureId] && !s.creatures[o.creatureId].dead);
  if (!cb.order.length) { s.combat = null; log(s, 'combat', 'Fim do combate (ninguém restou).'); return; }
  const idx = cb.order.findIndex((o) => o.creatureId === curId);
  // se quem estava na vez saiu, o "atual" passa a ser o último que já tinha agido antes dele
  cb.turn = idx >= 0 ? idx : cb.order.filter((o) => before.includes(o.creatureId)).length - 1;
  for (let i = 0; i < cb.order.length; i++) {
    cb.turn++;
    if (cb.turn >= cb.order.length) { cb.turn = 0; cb.round++; }
    const c = s.creatures[cb.order[cb.turn].creatureId];
    if (c && (!c.conditions.includes('inconsciente') || dying(c))) break;
  }
  beginTurn(s,cb,events,curId);
}

function advanceCombat(s: GameState, cb: CombatState, events: GameEvent[], remove: number) {
  const result = advanceOrder(s,cb,remove);
  if (result.end) {
    log(s,'combat','Fim do combate (ninguém restou).');
    if (remove >= 0 && cb.order.length === 1) events.push({ k:'toast', to:'all', text:'Fim do combate', tone:'info' });
  } else if (result.advance) beginTurn(s,cb,events,result.curId);
}

function beginTurn(s: GameState, cb: CombatState, events: GameEvent[], curId?: string) {
  cb.movedSquares = 0;
  cb.actionUsed = false;
  cb.bonusUsed = false;
  cb.attacksLeft = 0;
  cb.lightAttack = false;
  cb.dashFeet = 0;
  cb.bonusSpell = false;
  cb.leveledSpell = false;
  cb.disengaged = false;
  cb.attacksMade = 0;
  cb.firstHitDone = false;
  if (cb.cleave) cb.cleave = false;
  // a reação volta no começo do próprio turno
  if (cb.order[cb.turn]) cb.order[cb.turn].reactionUsed = false;
  // efeitos que acabam quando o turno de alguém termina ou começa
  const ended = curId ? s.creatures[curId] : undefined;
  const started = currentCombatant(s);
  if (core?.effect_timers) tickEffects(s,ended,started,dropEffect);
  else for (const o of Object.values(s.creatures)) {
    for (const e of [...(o.effects ?? [])]) {
      if (ended && e.by === ended.id && e.ttlEnds !== undefined && --e.ttlEnds <= 0) dropEffect(o, e);
      else if (ended && o.id === ended.id && e.ttlOwnEnds !== undefined && --e.ttlOwnEnds <= 0) dropEffect(o, e);
      else if (started && e.by === started.id && e.ttlStart) dropEffect(o, e);
    }
  }
  // Aspecto Terrível: quem termina o turno a mais de 9 m do paladino repete o teste de Sabedoria
  if (ended && !ended.dead) for (const e of [...(ended.effects ?? [])]) {
    const by = e.aspect ? s.creatures[e.by] : undefined;
    if (!e.aspect || (by && by.sceneId === ended.sceneId && !dreadAspectRetry(dist(by.x, by.y, ended.x, ended.y)))) continue;
    const b = saveBonus(ended, 'wis') - stressPen(s, ended), r = d20(), tot = r.value + b;
    if (tot >= e.aspect) dropEffect(ended, e);
    log(s, 'combat', `☠ ${ended.name} está longe do Aspecto Terrível e testa Sabedoria de novo: ${r.value}${fmtMod(b)} = ${tot} vs CD ${e.aspect} — ${tot >= e.aspect ? 'o medo passa' : 'continua amedrontado'}.`);
  }
  // caído a 0 PV: o turno é só a salvaguarda contra a morte (com 20 levanta e joga o turno)
  if (started && dying(started)) {
    deathSave(s, started, events);
    if (started.dead) return; // saiu da ordem e a vez já passou
    if (started.hp <= 0) { nextTurn(s, events); return; }
  }
  // todos caídos e estáveis: a vez parou em quem não pode agir; avisa o mestre em vez de anunciar
  if (started && !cb.order.some((o) => { const c = s.creatures[o.creatureId]; return c && !c.dead && (!c.conditions.includes('inconsciente') || dying(c)); })) {
    log(s, 'combat', 'Ninguém na iniciativa pode agir: todos estão caídos e estáveis. O mestre decide (curar alguém ou encerrar o combate).');
    events.push({ k: 'toast', to: 'dm', text: 'Ninguém pode agir: encerre o combate ou cure alguém.', tone: 'info' });
    return;
  }
  announceTurn(s, events);
  // névoa mortal: quem começa o turno nela testa Constituição CD 20
  if (started?.inMist && s.rules.deadlyMist !== false && !started.dead) {
    const b = saveBonus(started, 'con') - stressPen(s, started), r = d20(), tot = r.value + b;
    const level = core?.mist_level ? core.mist_level(tot,started.exhaustion ?? 0)
      : tot < 20 ? Math.min(6,(started.exhaustion ?? 0)+1) : NaN;
    if (!Number.isNaN(level)) started.exhaustion = level;
    log(s, 'combat', `🌫 ${started.name} começa o turno na névoa: Constituição ${r.value}${fmtMod(b)} = ${tot} vs CD 20 — ${tot < 20 ? `ganha exaustão (nível ${started.exhaustion})` : 'resiste'}.`);
    if (r.value === 1) giftNat1(s, started, events);
  }
}

/** Tira uma criatura da ordem de iniciativa mantendo a vez certa. */
function leaveCombat(s: GameState, id: string, events: GameEvent[]) {
  const cb = s.combat;
  if (!cb) return;
  const idx = cb.order.findIndex((o) => o.creatureId === id);
  if (idx < 0) return;
  if (core?.combat_turn) return advanceCombat(s,cb,events,idx);
  const wasCurrent = idx === cb.turn;
  cb.order.splice(idx, 1);
  if (!cb.order.length) { s.combat = null; log(s, 'combat', 'Fim do combate (ninguém restou).'); events.push({ k: 'toast', to: 'all', text: 'Fim do combate', tone: 'info' }); return; }
  if (idx < cb.turn) cb.turn--;
  if (wasCurrent) {
    // a vez passa para o próximo da fila (que agora ocupa o mesmo índice)
    cb.turn--;
    nextTurn(s, events);
  }
}

/** Caminho em TS (?motor=ts) de `distant_target` (rust/src/combat.rs). */
function legacyDistant(distance: number, limit: number, sees: boolean, sight: number): number {
  return !sees ? -1 : distance > limit ? -3 : distance > sight ? -2 : 0;
}

/**
 * Regra da mesa para o que é à distância: só até o alcance da ficha (sem alcance longo) e só em quem
 * o atacante vê, dentro da visão clara dele. Devolve a recusa ou null.
 */
export function distantRefusal(s: GameState, a: Creature, x: number, y: number, limit: number, sees: boolean, what: string): string | null {
  const d = dist(a.x, a.y, x, y);
  const sight = Math.floor(sightRange(a) / 5);
  const r = core?.distant_target ? core.distant_target(d, limit, sees, sight) : legacyDistant(d, limit, sees, sight);
  if (r === -1) return `Sem linha de visão livre até ${what}: ${a.name} não vê.`;
  if (r === -3) return `${what[0].toUpperCase()}${what.slice(1)} está fora do alcance (${fmtM(d)} de ${fmtM(limit)}).`;
  if (r === -2) return `${what[0].toUpperCase()}${what.slice(1)} está além da visão clara de ${a.name} (${fmtM(sight)}).`;
  return null;
}
const fmtM = (sq: number) => `${(sq * 1.5).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m`;

function kill(s: GameState, target: Creature, events: GameEvent[]) {
  target.dead = true;
  target.conditions = ['morto'];
  target.deathSaves = undefined;
  log(s, 'combat', `☠ ${target.name} morreu.`);
  leaveCombat(s, target.id, events);
}

/** Caminho em TS (?motor=ts) da salvaguarda contra a morte; a regra está em `death_save` (rust/src/health.rs). */
function legacyDeathSave(roll: number, ok: number, fail: number): number {
  if (roll >= 20) return 48;
  if (roll >= 10) ok = Math.min(3, ok + 1);
  else fail = Math.min(3, fail + (roll <= 1 ? 2 : 1));
  return ok + fail * 4 + (fail >= 3 ? 2 : ok >= 3 ? 1 : 0) * 16;
}

function legacyDeathHit(down: boolean, fails: number, hpBefore: number, amount: number, maxHp: number, crit: boolean): number {
  if (!down) return amount - hpBefore >= maxHp ? 3 : 0;
  if (amount <= 0) return fails;
  if (amount >= maxHp) return 3;
  return Math.min(3, fails + (crit ? 2 : 1));
}

/** Salvaguarda contra a morte no começo do turno de quem está caído a 0 PV. */
function deathSave(s: GameState, c: Creature, events: GameEvent[]) {
  const ds = c.deathSaves ??= { ok: 0, fail: 0 };
  const r = d20();
  const v = core?.death_save ? core.death_save(r.value, ds.ok, ds.fail) : legacyDeathSave(r.value, ds.ok, ds.fail);
  const res = Math.floor(v / 16);
  ds.ok = v % 4;
  ds.fail = Math.floor(v / 4) % 4;
  const tally = `${ds.ok} sucesso${ds.ok === 1 ? '' : 's'}, ${ds.fail} falha${ds.fail === 1 ? '' : 's'}`;
  events.push({ k: 'dice', to: 'all', who: c.name, id: c.id, label: 'Salvaguarda contra a morte', value: r.value, detail: `d20 ${r.value} vs 10 · ${res === 3 ? '20 natural: levanta com 1 PV' : tally}`,
    tone: r.value >= 10 ? 'good' : 'bad', faces: [{ sides: 20, value: r.value }], mod: 0, vs: 10, vsLabel: 'CD', outcome: r.value >= 20 ? 'crit' : r.value <= 1 ? 'fumble' : r.value >= 10 ? 'hit' : 'miss' });
  if (res === 3) {
    c.hp = 1;
    c.conditions = c.conditions.filter((x) => x !== 'inconsciente');
    c.deathSaves = undefined;
    log(s, 'combat', `✚ ${c.name} rola 20 na salvaguarda contra a morte e se levanta com 1 PV!`);
  } else if (res === 2) {
    log(s, 'combat', `${c.name} falha na salvaguarda contra a morte (d20 ${r.value}): três falhas.`);
    kill(s, c, events);
  } else if (res === 1) {
    ds.stable = true;
    log(s, 'combat', `${c.name} passa na salvaguarda contra a morte (d20 ${r.value}) e fica estável, ainda inconsciente.`);
  } else {
    log(s, 'combat', `${c.name} ${r.value >= 10 ? 'passa' : 'falha'} na salvaguarda contra a morte (d20 ${r.value}${r.value <= 1 ? ': conta duas falhas' : ''}) — ${tally}.`);
  }
}

function damage(s: GameState, target: Creature, amount: number, events: GameEvent[], crit: boolean) {
  // já caído a 0 PV (salvaguardas contra a morte em andamento ou estável)
  const down = !target.dead && target.hp <= 0 && !!target.deathSaves && target.conditions.includes('inconsciente');
  const hpBefore = target.hp;
  // Resolva a absorção antes do teste de concentração. Leia o resultado
  // inteiro antes de disparar eventos ou voltar a usar a memória do núcleo.
  let hp: number, temp: number, soak: number, dc: number;
  if (core?.hit_points) {
    numbers(5);
    core.hit_points(target.hp,target.tempHp ?? 0,amount);
    [hp,temp,soak,amount,dc] = numbers(5);
  } else {
    soak = target.tempHp && amount > 0 ? Math.min(target.tempHp,amount) : 0;
    temp = (target.tempHp ?? 0) - soak;
    amount -= soak;
    hp = Math.max(0,target.hp-amount);
    dc = Math.max(10,Math.floor(amount/2));
  }
  if (soak) {
    target.tempHp = temp;
    if (!temp) target.tempBy = undefined;
    log(s, 'combat', `${target.name} perde ${soak} PV temporários${temp ? ` (restam ${temp})` : ''}.`);
    if (amount <= 0) { events.push({ k:'hit', id:target.id, amount:0, crit }); return; }
  }
  target.hp = hp;
  events.push({ k: 'hit', id: target.id, amount, crit });
  // Sono: o dano acorda
  for (const e of [...(target.effects ?? [])]) if (e.spell === 'sleep' && amount > 0) { dropEffect(target, e); log(s, 'combat', `${target.name} acorda com o golpe.`); }
  if (target.concentration && amount > 0) {
    if (target.hp <= 0) endConcentration(s, target, 'caiu');
    else {
      // teste de Constituição para manter a concentração: CD 10 ou metade do dano
      const b = saveBonus(target, 'con') - stressPen(s, target), r = d20(), tot = r.value + b;
      if (r.value === 1) giftNat1(s, target, events);
      log(s, 'combat', `${target.name} testa a concentração: ${r.value}${fmtMod(b)} = ${tot} vs CD ${dc}.`);
      if (tot < dc) endConcentration(s, target, 'falhou no teste de Constituição');
    }
  }
  if (down) {
    // dano em quem já está caído: uma falha na salvaguarda contra a morte (crítico, duas)
    if (amount <= 0) return;
    const ds = target.deathSaves!;
    const fails = core?.death_hit ? core.death_hit(true, ds.fail, 0, amount, target.maxHp, crit) : legacyDeathHit(true, ds.fail, 0, amount, target.maxHp, crit);
    ds.fail = fails;
    ds.stable = false;
    if (fails >= 3) { log(s, 'combat', `${target.name} leva dano caído: três falhas.`); kill(s, target, events); }
    else log(s, 'combat', `${target.name} leva dano caído: ${fails} falha${fails === 1 ? '' : 's'} na salvaguarda contra a morte.`);
    return;
  }
  const fallen = core?.fallen ? core.fallen(target.hp,target.kind === 'npc',s.rules.npcDieAtZero)
    : target.hp > 0 ? 0 : target.kind === 'npc' && s.rules.npcDieAtZero ? 2 : 1;
  if (!fallen) return;
  // dano maciço: o que sobra depois de zerar os PV, se chegar ao PV máximo, mata na hora
  const massive = fallen === 1 && (core?.death_hit ? core.death_hit(false, 0, hpBefore, amount, target.maxHp, crit) : legacyDeathHit(false, 0, hpBefore, amount, target.maxHp, crit)) >= 3;
  if (fallen === 2 || massive) {
    if (massive) log(s, 'combat', `${target.name} sofre dano maciço.`);
    kill(s, target, events);
  } else {
    if (!target.conditions.includes('inconsciente')) target.conditions.push('inconsciente');
    target.deathSaves = { ok: 0, fail: 0 };
    log(s, 'combat', `${target.name} caiu inconsciente! Começa a fazer salvaguardas contra a morte.`);
  }
}

function removeFromInventory(c: Creature, uid: string): ItemInstance | null {
  const i = c.inventory.findIndex((it) => it.uid === uid);
  if (i < 0) return null;
  return c.inventory.splice(i, 1)[0];
}

/** Tipos que empilham numa casa só do inventário. */
const STACKABLE: string[] = ['food', 'potion', 'ammo', 'treasure', 'misc'];

/** Caminho em TS (?motor=ts) das moedas padrão; a decisão de verdade está em `rust/src/actions/gear.rs`. */
function coinsToPurse(d: ItemDef, q: number, purse: number): { error?: string; purse?: number; got?: string } | null {
  if (!d.coin) return null;
  if (!Number.isInteger(q) || q < 1 || q > 9999) return { error: 'Quantidade inválida (1 a 9999).' };
  const r2 = (x: number) => Math.round(x * 100) / 100;
  const num = (x: number) => x.toFixed(2).replace(/0+$/, '').replace(/\.$/, '').replace('.', ',');
  const po = r2(q * d.value);
  return { purse: r2(purse + po), got: d.coin === 'po' ? `${num(po)} po` : `${num(q)} ${d.coin} (${num(po)} po)` };
}

function addToInventory(c: Creature, it: ItemInstance) {
  const def = ITEMS[it.itemId];
  const stackable = def && STACKABLE.includes(def.type);
  const same = stackable ? c.inventory.find((x) => x.itemId === it.itemId) : undefined;
  if (same) same.qty += it.qty;
  else c.inventory.push(it);
}

function equippedEntries(c: Creature): [Slot, ItemInstance][] {
  return Object.entries(c.equipment).filter((e): e is [Slot, ItemInstance] => !!e[1]);
}

/** Itens que podem ser alvo de furto segundo as regras. */
export function stealableItems(s: GameState, victim: Creature) {
  const r = s.rules.steal;
  const list: { it: ItemInstance; equipped: boolean }[] = [];
  for (const it of victim.inventory) {
    const d = ITEMS[it.itemId];
    if (d && d.weight <= r.maxWeight) list.push({ it, equipped: false });
  }
  if (r.allowEquipped) {
    for (const [slot, it] of equippedEntries(victim)) {
      const d = ITEMS[it.itemId];
      if (!d || d.weight > r.maxWeight) continue;
      if (slot === 'neck' || ((slot === 'mainHand' || slot === 'offHand') && d.props?.includes('light'))) list.push({ it, equipped: true });
    }
  }
  return list;
}

/** Deixa um item no chão (saco "Itens no chão" daquele quadrado). */
function dropOnGround(s: GameState, sceneId: string, x: number, y: number, it: ItemInstance) {
  let sack = Object.values(s.containers).find((b) => b.sceneId === sceneId && b.x === x && b.y === y && b.kind === 'sack');
  if (!sack) {
    sack = { id: newUid('b'), name: 'Saquinho largado', kind: 'sack', sceneId, x, y, rot: 0, items: [], gold: 0, open: true };
    s.containers[sack.id] = sack;
  }
  sack.items.push(it);
}

/**
 * Arma arremessada da mão direita. No acerto ela fica com o alvo (vai para o inventário dele, dá para
 * recuperar saqueando ou furtando); no erro ela se perde. A mão saca a próxima arma igual do inventário.
 * A decisão é do Rust (`thrown` em `rust/src/combat.rs`); devolve a linha do registro.
 */
function throwWeapon(a: Creature, t: Creature, hit: boolean): string {
  const held = a.equipment.mainHand;
  const def = item(held);
  if (!held || !def) return '';
  let flown: ItemInstance;
  if (held.qty > 1) { held.qty--; flown = { uid: newUid(), itemId: held.itemId, qty: 1 }; }
  else { flown = held; a.equipment.mainHand = null; }
  const same = a.inventory.map((x) => Number(x.itemId === held.itemId));
  let code: number;
  if (core?.thrown) {
    numbers(same.length).set(same);
    code = core.thrown(hit);
  } else code = ((same.indexOf(1) + 1) << 1) | Number(hit);
  const parts = [(code & 1)
    ? `${def.name} fica com ${t.name} (dá para recuperar depois).`
    : `${def.name} se perdeu.`];
  if (code & 1) addToInventory(t, flown);
  const reload = (code >> 1) - 1;
  if (!a.equipment.mainHand && reload >= 0 && a.inventory[reload]) {
    const src = a.inventory[reload];
    if (src.qty > 1) { src.qty--; a.equipment.mainHand = { uid: newUid(), itemId: src.itemId, qty: 1 }; }
    else { a.inventory.splice(reload, 1); a.equipment.mainHand = src; }
    parts.push(`${a.name} saca outra ${def.name.toLowerCase()} (${a.inventory.filter((x) => x.itemId === held.itemId).reduce((n, x) => n + x.qty, 0)} sobrando na mochila).`);
  } else if (held.qty >= 1 && a.equipment.mainHand === held) {
    parts.push(`${a.name} ainda tem ${held.qty} na mão.`);
  }
  return parts.join(' ');
}

/** Com que ataque corpo a corpo a criatura reage (null se só ataca à distância). */
function meleeKey(o: Creature): 'main' | number | null {
  if (o.stat?.attacks.length) {
    const i = o.stat.attacks.findIndex((a) => a.kind !== 'ranged');
    return i >= 0 ? i : null;
  }
  return item(o.equipment.mainHand)?.props?.includes('ranged') ? null : 'main';
}

/**
 * Percorre o caminho de quem está se movendo e resolve os ataques de oportunidade de quem ele deixa
 * para trás (inimigo vivo, que o vê, com reação). Devolve o índice do passo em que o movimento parou
 * (caiu inconsciente ou morreu) ou -1.
 */
function opportunityAttacks(s: GameState, c: Creature, path: { x: number; y: number }[], events: GameEvent[]): number {
  const cb = s.combat!;
  if (path.length < 2) return -1;
  const observers: { actor:Creature; key:'main'|number; reach:number; slot:Combatant }[] = [];
  const slots = new Map<string,Combatant>();
  for (const o of cb.order) if (!slots.has(o.creatureId)) slots.set(o.creatureId,o);
  for (const actor of Object.values(s.creatures)) {
    if (actor.id === c.id || actor.dead || actor.sceneId !== c.sceneId || actor.hostile === c.hostile) continue;
    const slot = slots.get(actor.id);
    if (!slot || slot.reactionUsed) continue;
    const key = meleeKey(actor);
    if (key !== null) observers.push({actor,key,reach:attackInfo(actor,key).range,slot});
  }
  const n = observers.length;
  if (!n) return -1;
  let exits: Float64Array | number[];
  if (core?.reaction_exits) {
    const data = numbers(2*path.length+3*n);
    let pos = 0;
    for (const p of path) { data[pos++] = p.x; data[pos++] = p.y; }
    for (const {actor,reach} of observers) {
      data[pos++] = actor.x; data[pos++] = actor.y; data[pos++] = reach;
    }
    const count = core.reaction_exits(path.length);
    if (!count) return -1;
    // A luz, a visão e as reações reutilizam a memória do módulo.
    exits = numbers(count).slice();
  } else {
    exits = [];
    for (let i = 1; i < path.length; i++) {
      const from = path[i-1], to = path[i];
      for (let j = 0; j < n; j++) {
        const {actor:o,reach} = observers[j];
        if (dist(o.x,o.y,from.x,from.y) <= reach && dist(o.x,o.y,to.x,to.y) > reach) exits.push(i*n+j);
      }
    }
    if (!exits.length) return -1;
  }
  const light = lightGrid(s,c.sceneId);
  const sx = c.x, sy = c.y;
  for (const exit of exits) {
    const i = Math.floor(exit/n);
    const {actor:o,key,slot} = observers[exit%n];
    if (slot.reactionUsed || o.dead || o.conditions.includes('inconsciente') || o.conditions.includes('paralisado')) continue;
    const from = path[i-1];
    c.x = from.x; c.y = from.y;
    if (!canSee(s,o,c,light)) { c.x = sx; c.y = sy; continue; }
    slot.reactionUsed = true;
    log(s,'combat',`${c.name} sai do alcance de ${o.name}: ataque de oportunidade!`);
    events.push({ k:'toast',to:'all',text:`Ataque de oportunidade de ${o.name}!`,tone:'bad' });
    const r = applyIntent(s,{t:'attack',id:o.id,target:c.id,weapon:key,reaction:true},
      {isDm:true,playerKey:'',internal:true});
    events.push(...r.events);
    c.x = sx; c.y = sy;
    if (c.dead || c.hp <= 0) return i-1;
  }
  return -1;
}

/** Trocar equipamento no meio do combate: armas são livres no seu turno; escudo gasta a ação; armadura não dá. */
function gearInCombat(s: GameState, ctx: Ctx, c: Creature, slot: Slot, shield: boolean): string | null {
  if (!s.combat || !s.combat.order.some((o) => o.creatureId === c.id) || ctx.isDm) return null;
  if (!isTurnOf(s, c.id)) return 'Só dá para trocar o que está nas mãos no seu turno.';
  if (slot !== 'mainHand' && slot !== 'offHand') return 'Vestir ou tirar armadura leva minutos: não dá no meio do combate.';
  if (shield) return spend(s, ctx, c, 'action');
  return null;
}

/** Aplica uma intenção ao estado. Muta `s` e devolve eventos para animação/avisos. */
const inCombat = (s: GameState, id: string) => !!s.combat?.order.some((o) => o.creatureId === id);

/** Começa (ou desfaz, com `end`) a hora de descanso focada no item. */
function startAttune(s: GameState, c: Creature, uid: string, end: boolean) {
  const d = item(carried(c).find((x) => x.uid === uid));
  c.attuning = { uid, start: Date.now(), need: ATTUNE_MS, end: end || undefined };
  log(s, 'system', end
    ? `${c.name} vai desfazer a sintonização com ${d?.name ?? 'o item'} no próximo descanso curto ou longo.`
    : `✦ ${c.name} vai se sintonizar com ${d?.name ?? 'o item'}: conclui no próximo descanso curto ou longo.`);
}

function finishAttune(s: GameState, c: Creature, events: GameEvent[]) {
  const a = c.attuning;
  if (!a) return;
  c.attuning = undefined;
  const d = item(carried(c).find((x) => x.uid === a.uid));
  if (!d) return;
  if (a.end) {
    c.attuned = (c.attuned ?? []).filter((u) => u !== a.uid);
    log(s, 'system', `${c.name} desfez a sintonização com ${d.name}.`);
    return;
  }
  c.attuned = [...(c.attuned ?? []).filter((u) => u !== a.uid), a.uid];
  log(s, 'system', `✦ ${c.name} se sintonizou com ${d.name}: os poderes do item despertaram.`);
  events.push({ k: 'toast', to: 'all', text: `${c.name} se sintonizou com ${d.name}`, tone: 'good' });
}

/** Depois de cada ação: tira sintonizações de itens que saíram de perto, de mortos, e interrompe no combate. */
function attuneUpkeep(s: GameState) {
  let changed = false;
  for (const c of Object.values(s.creatures)) {
    if (!c.attuned?.length && !c.attuning) continue;
    if (c.dead) {
      if (c.attuned?.length) log(s, 'system', `A sintonização de ${c.name} com os itens mágicos se desfez.`);
      c.attuned = undefined; c.attuning = undefined;
      changed = true;
      continue;
    }
    // Normalmente há no máximo três vínculos. Evita montar uma lista e um
    // conjunto com todo o inventário de cada jogador a cada ação da mesa.
    const find = (uid: string) => {
      for (const it of c.inventory) if (it.uid === uid) return it;
      for (const slot in c.equipment) {
        const it = c.equipment[slot as Slot];
        if (it?.uid === uid) return it;
      }
    };
    if (c.attuned && (!c.attuned.length || c.attuned.some(uid => !find(uid)))) {
      const keep = c.attuned.filter(uid => find(uid));
      c.attuned = keep.length ? keep : undefined;
      changed = true;
    }
    const focused = c.attuning && find(c.attuning.uid);
    if (c.attuning && (!focused || inCombat(s, c.id))) {
      const d = item(focused);
      log(s, 'system', `${c.name}: a sintonização${d ? ` com ${d.name}` : ''} foi interrompida e terá de recomeçar.`);
      c.attuning = undefined;
      changed = true;
    }
  }
  return changed;
}

const gearEffects = { log, addToInventory, removeFromInventory, startAttune, finishAttune, dropOnGround };
const campaignEffects = { log, damage, endConcentration, dropEffect, finishAttune };
const abilityEffects = { log, speedOf, addEffect, dropEffect, giftNat1, stressPen };

// Quem atacou e quem foi atingido na última ação (ataque ou magia hostil), para entrar no combate.
let struck: { by: string; ids: string[] } | null = null;

/** Com um combate em andamento, quem ataca ou é atacado de fora da ordem rola iniciativa e entra. */
function enlistStruck(s: GameState, events: GameEvent[]) {
  const hit = struck;
  struck = null;
  const cb = s.combat;
  const a = hit && s.creatures[hit.by];
  if (!hit || !cb || !a) return;
  for (const id of [...hit.ids, a.id]) {
    const t = s.creatures[id];
    if (!t || !s.combat) continue;
    const enlisted = s.combat.order.some((o) => o.creatureId === t.id);
    const alive = !t.dead;
    const same = t.sceneId === a.sceneId;
    if (core?.joins_combat ? core.joins_combat(true, enlisted, alive, same) : !enlisted && alive && same) joinCombat(s, t, events);
  }
}

function joinCombat(s: GameState, c: Creature, events: GameEvent[]) {
  const cb = s.combat!;
  let entry: Combatant;
  if (core?.initiative) {
    const ranked = initiative(s,[c],cb);
    cb.order = ranked.order;
    cb.turn = ranked.turn;
    entry = ranked.entry;
  } else {
    const r = rnd(20);
    const cur = cb.order[cb.turn];
    entry = { creatureId:c.id, initiative:r + mod(abilityScore(c,'dex')), roll:r };
    cb.order.push(entry);
    sortOrder(s, cb.order);
    cb.turn = Math.max(0, cb.order.indexOf(cur));
  }
  log(s, 'combat', `${c.name} entra no combate com iniciativa ${entry.initiative}.`);
  events.push(initEvent(c, entry));
}

export function applyIntent(s: GameState, intent: Intent, ctx: Ctx, onUpkeepChange?: () => void): Result {
  struck = null;
  const r = applyIntentCore(s, intent, ctx);
  if (r.ok && struck) enlistStruck(s, r.events);
  struck = null;
  if (r.ok && attuneUpkeep(s)) onUpkeepChange?.();
  return r;
}

function applyIntentCore(s: GameState, intent: Intent, ctx: Ctx): Result {
  const events: GameEvent[] = [];
  const fail = (error: string): Result => ({ ok: false, error, events: [] });
  const playerName = ctx.isDm ? 'Mestre' : s.players[ctx.playerKey]?.name ?? 'Jogador';

  if (intent.t.startsWith('dm.') && !ctx.isDm) return fail('Só o mestre pode fazer isso.');

  const gear = applyGear(s, intent, ctx, gearEffects);
  if (gear) return gear;
  const campaign = applyCampaign(s, intent, ctx, campaignEffects);
  if (campaign) return campaign;
  const ability = applyAbility(s, intent, ctx, abilityEffects);
  if (ability) return ability;

  const changes = applyAction(s, intent, ctx.isDm);
  if (changes) {
    if (changes.error) return fail(changes.error);
    if (changes.message) {
      if (intent.t === 'chat') log(s, 'chat', changes.message, { who: playerName });
      else log(s, 'system', changes.message);
    }
    if (changes.event) events.push(changes.event);
    return { ok: true, events };
  }

  switch (intent.t) {
    // ------------------------------------------------------------ movimento
    case 'move': {
      const c = s.creatures[intent.id];
      if (!c) return fail('Você não controla essa criatura.');
      const scene = s.scenes[c.sceneId];
      if (!scene || !Number.isInteger(intent.x) || !Number.isInteger(intent.y)) return fail('Não dá para andar ali.');
      let budget = Infinity;
      const force = ctx.isDm && !!intent.force;
      if (core) {
        const cb = s.combat;
        budget = core.movement(ctx.isDm, !!controllerKey(s, c) && controllerKey(s, c) === ctx.playerKey,
          !!c.dead || c.conditions.includes('inconsciente'), isWalkableTile(tileAt(scene, intent.x, intent.y)),
          !!cb, !!cb?.order.some(o => o.creatureId === c.id), isTurnOf(s, c.id), c.sceneId === s.activeSceneId,
          !!s.rules.freeMoveOutOfCombat || !!s.canMove[c.id], force, speedOf(c, s.rules), cb?.dashFeet ?? 0, cb?.movedSquares ?? 0);
        if (budget < 0) return fail([
          'Você não controla essa criatura.',
          `${c.name} não pode se mover.`,
          'Não dá para andar ali.',
          'Não é o seu turno.',
          'Há um combate acontecendo: peça ao mestre para entrar na iniciativa.',
          'O mestre ainda não liberou seu movimento.'
        ][-budget - 1]);
      } else {
        if (!c || !owns(s, ctx, c.id)) return fail('Você não controla essa criatura.');
        if (c.dead || c.conditions.includes('inconsciente')) return fail(`${c.name} não pode se mover.`);
        if (!isWalkableTile(tileAt(scene, intent.x, intent.y))) return fail('Não dá para andar ali.');
        if (s.combat && s.combat.order.some((o) => o.creatureId === c.id)) {
          if (!isTurnOf(s, c.id) && !ctx.isDm) return fail('Não é o seu turno.');
          if (isTurnOf(s, c.id) && !force) budget = moveLeft(s.combat, c, s.rules);
        } else if (s.combat && !ctx.isDm && c.sceneId === s.activeSceneId) {
          // durante o combate, quem está na cena e fora da iniciativa espera o mestre colocá-lo
          return fail('Há um combate acontecendo: peça ao mestre para entrar na iniciativa.');
        } else if (!ctx.isDm && !s.rules.freeMoveOutOfCombat && !s.canMove[c.id]) {
          return fail('O mestre ainda não liberou seu movimento.');
        }
      }
      // amedrontado: não chega mais perto de quem o assustou (o mestre ainda pode reposicionar com Shift)
      const fear = force ? undefined : fearSources(s, c).find((f) => fearCloser(c.x, c.y, f.x, f.y, intent.x, intent.y));
      if (fear) return fail(`${c.name} está amedrontado e não consegue se aproximar de ${fear.name}.`);
      const r = reachable(s, c.sceneId, c.x, c.y, Math.min(budget, 9999), s.rules, c.id);
      const path = pathTo(r, intent.x, intent.y);
      if (!path) {
        if (force) {
          // mestre pode teleportar
          const occupied = Object.values(s.creatures).some((o) => o.sceneId === c.sceneId && !o.dead && o.x === intent.x && o.y === intent.y && o.id !== c.id);
          if (occupied) return fail('Célula ocupada.');
          c.x = intent.x; c.y = intent.y;
          events.push({ k: 'move', id: c.id, path: [{ x: c.x, y: c.y }] });
          return { ok: true, events };
        }
        return fail(budget < Infinity ? 'Fora do deslocamento deste turno.' + (ctx.isDm ? ' (Shift+clique reposiciona livremente.)' : '') : 'Sem caminho até lá.');
      }
      // ataques de oportunidade: sair do alcance de um inimigo que ainda tem a reação
      let walk = path;
      if (s.combat && isTurnOf(s, c.id) && !force && !s.combat.disengaged && s.rules.opportunityAttacks !== false) {
        const stop = opportunityAttacks(s, c, path, events);
        if (stop >= 0) walk = path.slice(0, stop + 1);
      }
      if (core) {
        const len = 4 + 2 * walk.length;
        const pathData = numbers(len);
        walk.forEach((pt, i) => {
          const index = pt.y * r.w + pt.x;
          pathData[4 + 2*i] = index;
          pathData[5 + 2*i] = r.cost[index];
        });
        const cb = s.combat;
        core.finish_walk(r.w, cb?.movedSquares ?? 0, !!cb && isTurnOf(s, c.id) && !force && !c.dead, c.facing);
        const out = numbers(len);
        c.x = out[0]; c.y = out[1]; c.facing = out[2];
        if (cb) cb.movedSquares = out[3];
      } else {
        const end = walk[walk.length - 1];
        const feet = r.cost[end.y * r.w + end.x];
        // (se morreu no caminho, a vez já passou para o próximo: não conta o deslocamento nele)
        if (s.combat && isTurnOf(s, c.id) && !force && !c.dead) s.combat.movedSquares += feet;
        const last = walk[walk.length - 1], prev = walk[walk.length - 2] ?? walk[0];
        if (last.x !== prev.x || last.y !== prev.y) c.facing = Math.atan2(last.x - prev.x, last.y - prev.y);
        c.x = end.x; c.y = end.y;
      }
      if (walk.length > 1) events.push({ k: 'move', id: c.id, path: walk });
      return { ok: true, events };
    }

    // ------------------------------------------------------------ ataque
    case 'attack': {
      const a = s.creatures[intent.id], t = s.creatures[intent.target];
      if (!a || !t || !owns(s, ctx, a.id)) return fail('Ataque inválido.');
      if (a.id === t.id) return fail('Você não pode atacar a si mesmo.');
      if (a.sceneId !== t.sceneId) return fail(`${t.name} não está neste lugar.`);
      if (t.dead) return fail(`${t.name} já está morto.`);
      if (a.conditions.includes('inconsciente')) return fail(`${a.name} está inconsciente.`);
      const offhand = intent.weapon === 'off';
      const reaction = !!ctx.internal && !!intent.reaction;
      const cb = !reaction && s.combat && isTurnOf(s, a.id) ? s.combat : null;
      const enlisted = !reaction && !!s.combat && !cb && s.combat.order.some(o => o.creatureId === a.id);
      const ready = !offhand || offhandReady(a);
      // ataque bônus do Mestre de Armas Grandes (depois de um crítico ou de derrubar alguém)
      const cleave = !!intent.cleave && !offhand;
      const cost = cleave ? cleaveTurn(!!cb,!!cb?.cleave,!!cb?.bonusUsed)
        : core?.attack_turn
        ? core.attack_turn(enlisted,!!cb,offhand,ready,!!cb?.lightAttack,!!cb?.bonusUsed,!!cb?.actionUsed,cb?.attacksLeft ?? 0)
        : legacyAttackCost(enlisted,cb,offhand,ready);
      switch (cost) {
        case -1: return fail(ctx.isDm ? `Não é a vez de ${a.name}.` : 'Não é o seu turno.');
        case -2: return fail(dualWielder(a) ? 'Para atacar com a outra mão, empunhe uma arma corpo a corpo em cada mão.' : 'Para atacar com a outra mão, empunhe duas armas leves de corpo a corpo.');
        case -3: return fail('Primeiro ataque com a arma da mão direita (ação de Ataque).');
        case -4: return fail('Você já usou sua ação bônus neste turno.');
        case -5: return fail(`${ctx.isDm ? a.name : 'Você'} já usou a ação neste turno.`);
        case -6: return fail('O ataque bônus do Mestre de Armas Grandes vem depois de um crítico ou de derrubar alguém com arma corpo a corpo.');
      }
      const scare = a.effects?.find((e) => e.noAttack === t.id);
      if (scare) return fail(`${a.name} está intimidado (${scare.name}) e não consegue atacar ${t.name} agora.`);
      const info = attackInfo(a, intent.weapon ?? 'main');
      const lane = info.ranged ? rangedField(s, a)(t) : 'clear';
      if (lane === 'blocked') return fail('Sem linha de visão livre até o alvo.');
      // Toque da Morte banido na mesa: o golpe desarmado volta ao normal
      if (a.darkGift === 'touch_of_death' && s.rules.banTouchOfDeath !== false && info.name === 'Toque Mortal') { info.name = 'Desarmado'; info.extra = undefined; }
      const dd = dist(a.x, a.y, t.x, t.y);
      // Sombra Viva: Golpe Sombrio aumenta o alcance corpo a corpo em 3 m
      const living = a.darkGift === 'living_shadow';
      // à distância: só até o alcance da ficha e só em quem se vê (regra da mesa)
      if (info.ranged) { const no = distantRefusal(s, a, t.x, t.y, info.range, true, t.name); if (no) return fail(no); }
      const range = core?.attack_range
        ? core.attack_range(dd,info.range,info.ranged,living,a.used?.shadow ?? 0,a.prof)
        : dd <= info.range ? 0 : !info.ranged && living && dd <= info.range+2 && (a.used?.shadow ?? 0) < a.prof ? 1 : -1;
      if (range < 0) return fail(`${t.name} está fora de alcance (${fmtM(dd)}).`);
      const shadow = range === 1;
      if (!reaction) struck = { by: a.id, ids: [t.id] };
      const wpnInst = typeof intent.weapon === 'number' || intent.weapon === 'bite' || a.stat?.attacks.length ? undefined : intent.weapon === 'off' ? a.equipment.offHand : a.equipment.mainHand;
      const wpn = item(wpnInst);
      // sem sintonização, a arma mágica é só uma arma comum
      const wpnMagic = magicActive(a, wpnInst);
      // Destruição Divina: o espaço escolhido só é gasto se o golpe acertar
      const paladin = classLevel(a, 'paladin');
      const meleeWeapon = !info.ranged && wpn?.type === 'weapon';
      let smitePay = 0;
      if (intent.smite) {
        if (paladin < 2) return fail('Destruição Divina é do paladino a partir do 2º nível.');
        if (!meleeWeapon) return fail('Destruição Divina só vale para ataque corpo a corpo com arma.');
        const sc = a.spellcasting, i = intent.smite - 1;
        smitePay = !sc ? -1 : core?.spell_slot
          ? core.spell_slot(1,intent.smite,0,sc.slots[i] ?? 0,sc.used[i] ?? 0,sc.pactSlots?.[i] ?? 0,sc.pactUsed?.[i] ?? 0)
          : (sc.slots[i] ?? 0) > (sc.used[i] ?? 0) ? 2 : (sc.pactSlots?.[i] ?? 0) > (sc.pactUsed?.[i] ?? 0) ? 3 : -1;
        if (smitePay < 0) return fail(`Sem espaço de magia de ${intent.smite}º nível para a Destruição Divina.`);
      }
      // Mestre de Armas Grandes: −5 no acerto, +10 no dano (arma corpo a corpo pesada)
      const gwm = !!a.feats?.includes('great_weapon_master');
      const power = powerAttack(gwm, meleeWeapon && !!wpn?.props?.includes('heavy'), !!intent.power);
      if (intent.power && !power) return fail(gwm ? 'O golpe poderoso (−5/+10) precisa de arma corpo a corpo pesada.' : 'O golpe poderoso (−5/+10) é do talento Mestre de Armas Grandes.');
      if (cleave && !meleeWeapon) return fail('O ataque bônus do Mestre de Armas Grandes é com arma corpo a corpo.');
      if (power) { info.toHit -= 5; info.dmgMod += 10; }
      // Aura de Ódio (Quebrador de Juramento 7º+): o paladino e mortos-vivos/corruptores perto dele somam o Car dele
      // ao dano corpo a corpo; várias auras não se somam, vale a maior
      let hate = 0, hateBy = '';
      if (!info.ranged) {
        const kin = isUndead(a) || isFiend(a);
        for (const p of Object.values(s.creatures)) {
          if (p.sceneId !== a.sceneId) continue;
          const lv = classLevels(p).find((k) => k.id === 'paladin' && k.sub === 'oathbreaker')?.level ?? 0;
          if (!lv || !hateAura(lv, dist(p.x, p.y, a.x, a.y), p.id === a.id || kin, canAct(p))) continue;
          const m = mod(abilityScore(p, 'cha'));
          if (m > hate) { hate = m; hateBy = p.name; }
        }
        if (hate > 0) info.dmgMod += hate;
      }
      // vantagem e desvantagem se anulam, não importa quantas fontes de cada
      const advWhy: string[] = [], disWhy: string[] = [];
      if (info.ranged) {
        if (lane === 'interposed') disWhy.push('criatura na linha de ataque');
        // só ameaça quem atira um inimigo vizinho que pode agir (não conta caído inconsciente, paralisado...)
        const enemyAdjacent = rangedCrowded(s, a);
        if (enemyAdjacent) disWhy.push('inimigo adjacente');
      }
      if (t.conditions.includes('inconsciente')) advWhy.push('alvo inconsciente');
      if (t.conditions.includes('paralisado')) advWhy.push('alvo paralisado');
      if (flanking(s, a, t, !info.ranged)) advWhy.push('flanqueado');
      const mark = t.effects?.find((e) => e.adv);
      if (mark) { advWhy.push(mark.name); dropEffect(t, mark); }
      // luz e visão: atacar quem você não vê / ser atacado por quem você não vê
      const light = lightGrid(s, a.sceneId);
      if (!canSee(s, a, t, light)) disWhy.push(`não vê ${t.name}`);
      if (!canSee(s, t, a, light)) advWhy.push(`${t.name} não o vê`);
      else if (t.effects?.some((e) => e.dodge)) disWhy.push(`${t.name} está se esquivando`);
      if (a.conditions.includes('amedrontado')) disWhy.push('amedrontado');
      if (a.conditions.includes('cego')) disWhy.push('cego');
      if ((a.exhaustion ?? 0) >= 3) disWhy.push('exaustão');
      if (loadOf(a, s.rules.encumbrance ?? 'basic') === 'heavy') disWhy.push('sobrecarga pesada');
      if (intent.weapon === 'bite' && a.hp <= a.maxHp / 2) advWhy.push('Mordida com metade dos PV');
      const dazed = a.effects?.find((e) => e.disNext);
      if (dazed) { disWhy.push(dazed.name); dropEffect(a, dazed); }
      // Bispo (especial): vantagem no primeiro ataque de cada turno
      const firstAttack = !reaction && (!s.combat || !isTurnOf(s, a.id) || !(s.combat.attacksMade ?? 0));
      const bishopAdv = firstAttack ? a.effects?.find((e) => e.firstAdv) : undefined;
      if (bishopAdv) advWhy.push(bishopAdv.name);
      if (s.combat && isTurnOf(s, a.id) && !reaction) s.combat.attacksMade = (s.combat.attacksMade ?? 0) + 1;
      const adv: 'adv' | 'dis' | null = advantage(advWhy.length, disWhy.length);
      const r = d20(adv);
      const bl = blessRoll(a);
      const boost = a.effects?.find((e) => e.nextBonus);
      if (boost) dropEffect(a, boost);
      const pen = stressPen(s, a), extraMod = (boost?.nextBonus ?? 0) - pen;
      if (boost) bl.txt += ` (fortalecimento +${boost.nextBonus})`;
      if (pen) bl.txt += ` (estresse −${pen})`;
      const total = r.value + info.toHit + bl.v + extraMod;
      const ac = armorClass(t);
      const result = outcome(r.value, total, ac);
      const crit = result === 2;
      let hit = result > 0;
      if (r.value === 1) giftNat1(s, a, events);
      // Sussurros Reunidos: Cacofonia Súbita (reação) soma a proficiência à CA contra o ataque
      const tCb = s.combat?.order.find((o) => o.creatureId === t.id);
      if (hit && !crit && t.darkGift === 'gathered_whispers' && !(t.used?.cacophony) && !tCb?.reactionUsed && total < ac + t.prof) {
        hit = false;
        (t.used ??= {}).cacophony = 1;
        if (tCb) tCb.reactionUsed = true;
        log(s, 'combat', `☽ Cacofonia Súbita: os espíritos de ${t.name} gritam e o ataque erra (CA ${ac} + ${t.prof}). Volta no descanso longo.`);
      }
      if (shadow) { (a.used ??= {}).shadow = (a.used.shadow ?? 0) + 1; log(s, 'combat', `☽ Golpe Sombrio: a sombra de ${a.name} alcança ${t.name} (3 m a mais; ${a.prof - a.used.shadow} uso(s) até o descanso longo).`); }
      if (cb) {
        if (cleave) cb.cleave = false;
        if (cost === 2) cb.bonusUsed = true;
        else {
          // Ataque Extra: a ação de Ataque dá mais de um golpe
          const perAction = cb.actionUsed ? 0 : attacksPerAction(a);
          cb.attacksLeft = core?.remaining_attacks
            ? core.remaining_attacks(cb.actionUsed,cb.attacksLeft ?? 0,perAction)
            : cb.actionUsed ? Math.max(0,(cb.attacksLeft ?? 0)-1) : perAction-1;
          cb.actionUsed = true;
          const w = item(a.equipment.mainHand);
          if (!a.stat?.attacks.length && twfWeapon(a, w)) cb.lightAttack = true;
        }
      }
      a.facing = Math.atan2(t.x - a.x, t.y - a.y);
      const attackAt = events.length;
      events.push({ k: 'attack', id: a.id, target: t.id });
      const advTxt = (adv ? ` (${adv === 'adv' ? 'vantagem' : 'desvantagem'}, ${(adv === 'adv' ? advWhy : disWhy).join(', ')}: ${r.rolls.join('/')})`
        : advWhy.length && disWhy.length ? ` (vantagem e desvantagem se anulam: ${[...advWhy, ...disWhy].join(', ')})` : '') + bl.txt;
      const hitTxt = power ? `${fmtMod(info.toHit + 5)} −5 golpe poderoso` : fmtMod(info.toHit);
      // CA secreta: os jogadores só a conhecem depois do primeiro ataque que a alcança
      const sec = acSecret(t, total, ac);
      if (sec === 2) t.acKnown = true;
      const caTxt = sec === 1 ? 'CA ?' : `CA ${ac}`;
      events.push({
        k: 'dice', to: 'all', who: a.name, id: a.id, label: `${reaction ? 'Ataque de oportunidade' : offhand ? 'Ataque da outra mão' : 'Ataque'} (${info.name}) contra ${t.name}`, value: total, detail: `d20 ${r.value} ${hitTxt} vs ${caTxt}${advTxt}`, tone: hit ? 'good' : 'bad', acHidden: sec > 0 || undefined, acBreak: sec === 2 || undefined,
        faces: d20Faces(r), mod: info.toHit + bl.v + extraMod + (power ? 5 : 0), vs: sec === 1 ? undefined : ac, vsLabel: 'CA', outcome: crit ? 'crit' : r.value === 1 ? 'fumble' : hit ? 'hit' : 'miss',
        post: power ? [{ label: 'golpe poderoso', amount: -5 }] : undefined,
      });
      // arma arremessada: acerto = fica com o alvo; erro = perdida; a mão saca outra igual do inventário
      const thrownNote = intent.weapon === 'thrown' ? throwWeapon(a, t, hit) : '';
      if (!hit) {
        log(s, 'combat', `${a.name} ataca ${t.name} com ${info.name}: ${r.value} ${hitTxt} = ${total} vs ${caTxt} — ${r.value === 1 ? 'FALHA CRÍTICA' : 'errou'}.${advTxt}`);
        if (thrownNote) log(s, 'combat', thrownNote);
        events.push({ k: 'miss', id: t.id });
        return { ok: true, events };
      }
      let dmgTotal: number, dmgText: string;
      const faces: DieFace[] = [];
      // a segunda arma não soma o atributo ao dano (a não ser negativo ou com o estilo Combate com Duas Armas)
      if (offhand && info.dmgMod > 0 && !a.styles?.includes('Combate com Duas Armas')) info.dmgMod = 0;
      // o bônus fixo aparece separado: atributo, +10 do golpe poderoso e a Aura de Ódio
      const extraFlat = (power ? 10 : 0) + hate;
      const modTxt = info.dmgMod && extraFlat ? `${fmtMod(info.dmgMod - extraFlat)}${power ? ' +10 golpe poderoso' : ''}${hate > 0 ? ` +${hate} Aura de Ódio` : ''}` : fmtMod(info.dmgMod);
      // crítico: todos os dados do golpe (arma, extras, Destruição Divina) seguem a mesma regra
      const cm = critMode(s, crit);
      // Combate com Armas Grandes: arma corpo a corpo de duas mãos rola de novo 1 e 2
      // (a mesa ainda não tem o uso de arma versátil com as duas mãos)
      const gwf = meleeWeapon && !offhand && !!a.styles?.includes('Combate com Armas Grandes') && !!wpn?.props?.includes('twoHanded');
      const rr = gwf ? rerollLow(roll(info.damage, cm), info.damage + (crit ? ' (crítico)' : '')) : roll(info.damage, cm);
      dmgTotal = rr.total + info.dmgMod;
      dmgText = `${rr.text} ${modTxt}`;
      faces.push(...rr.dice);
      // arma mágica: dano extra (Espada Solar contra mortos-vivos, Fêmur contra ínferos e mortos-vivos)
      const xd = wpnMagic ? wpn?.extraDamage : undefined;
      if (xd && (!xd.vs || isUndead(t) || (xd.vs === 'undeadFiend' && isFiend(t)))) {
        const rr = roll(xd.dice, cm);
        dmgTotal += rr.total;
        dmgText += ` + ${rr.text} ${xd.type}`;
        faces.push(...rr.dice);
      }
      // Bispo e Rainha: dano extra no primeiro acerto de cada turno
      const fh = (a.effects ?? []).find((e) => e.firstHit);
      const ownTurn = !!s.combat && isTurnOf(s, a.id) && !reaction;
      if (fh && (!s.combat || (ownTurn && !s.combat.firstHitDone))) {
        const rr = roll(fh.firstHit!, cm);
        dmgTotal += rr.total;
        dmgText += ` + ${rr.text} (${fh.name})`;
        faces.push(...rr.dice);
        if (ownTurn) s.combat!.firstHitDone = true;
      }
      dmgTotal = Math.max(1, dmgTotal);
      let rolled = dmgTotal;
      const notes: string[] = [];
      const adjust = (amount: number, type: string) => adjustDamage(t, amount, type);
      let defNote: string;
      [dmgTotal, defNote] = adjust(dmgTotal, info.damageType);
      if (defNote) notes.push(`${why(defNote)} (${info.damageType})`);
      let dmgLine = `${dmgTotal} de dano ${info.damageType}${defNote} [${dmgText}]`;
      // Destruição Divina (espaço gasto agora) e Aprimorada: dano radiante à parte
      const holy = smiteDice(paladin, smitePay > 0 ? intent.smite! : 0, isUndead(t) || isFiend(t), meleeWeapon);
      if (holy > 0) {
        const sc = a.spellcasting!, i = (intent.smite ?? 1) - 1;
        if (smitePay === 2) sc.used[i] = (sc.used[i] ?? 0) + 1;
        if (smitePay === 3) { const u = sc.pactUsed ??= []; u[i] = (u[i] ?? 0) + 1; }
        const rr = gwf ? rerollLow(roll(`${holy}d8`, cm), `${holy}d8${crit ? ' (crítico)' : ''}`) : roll(`${holy}d8`, cm);
        faces.push(...rr.dice);
        const [amt, note] = adjust(rr.total, 'radiante');
        if (note) notes.push(`${why(note)} (radiante)`);
        rolled += rr.total;
        dmgTotal += amt;
        // a animação vem logo depois do golpe na lista: a tela acende a lâmina antes do balanço
        if (smitePay > 0) events.splice(attackAt + 1, 0, { k: 'smite', id: a.id, dark: classLevels(a).some((k) => k.id === 'paladin' && k.sub === 'oathbreaker') });
        const name = smitePay > 0 ? `Destruição Divina ${intent.smite}º${paladin >= 11 ? ' + Aprimorada' : ''}` : 'Destruição Divina Aprimorada';
        dmgLine += ` + ${amt} radiante${note} [${rr.text}, ${name}]`;
      }
      // dano extra do bloco ("+2d6 de fogo") é rolado junto; outros efeitos ficam para o mestre
      let extraText = info.extra;
      const ex = info.extra?.match(/^\+\s*(\d+d\d+(?:[+-]\d+)?)\s+de\s+([a-zà-úç]+)\s*(.*)$/i);
      // "CD 11 Con reduz à metade", "CD 12 Con ou amaldiçoado": o alvo rola o teste e o resultado vai para o registro
      const sv = info.extra?.match(/CD\s*(\d+)\s+(For|Des|Con|Int|Sab|Car)\b/i);
      const save = sv ? (() => {
        const bonus = saveBonus(t, SAVE_ABILITY[sv[2].toLowerCase()]), r = d20(), total = r.value + bonus, ok = total >= +sv[1];
        return { ok, text: `teste de ${sv[2]} ${r.value}${fmtMod(bonus)} = ${total} vs CD ${sv[1]}: ${ok ? 'passou' : 'falhou'}` };
      })() : null;
      if (ex) {
        const rr = roll(ex[1], cm);
        faces.push(...rr.dice);
        let raw = Math.max(0, rr.total), saveNote = '';
        if (save) {
          const half = /metade/i.test(ex[3]), onlyFail = /s[óo] se falhar/i.test(ex[3]);
          if (save.ok && half) raw = Math.floor(raw / 2);
          if (save.ok && onlyFail) raw = 0;
          saveNote = ` (${save.text}${save.ok && half ? ', metade' : save.ok && onlyFail ? ', nada' : ''})`;
        }
        const [amt, note] = adjust(raw, ex[2].toLowerCase());
        rolled += Math.max(0, rr.total);
        if (raw !== Math.max(0, rr.total)) notes.push(`passou no teste: ${raw === 0 ? 'nada' : 'metade'} (${ex[2].toLowerCase()})`);
        if (note) notes.push(`${why(note)} (${ex[2].toLowerCase()})`);
        dmgTotal += amt;
        dmgLine += ` + ${amt} de ${ex[2].toLowerCase()}${note} [${rr.text}]${saveNote}`;
        extraText = trimEffect(ex[3]);
      } else if (save && extraText) {
        extraText += ` (${save.text})`;
      }
      log(s, 'combat', `${a.name} ${crit ? 'CRITA' : 'acerta'} ${t.name} com ${info.name} (${r.value} ${hitTxt} = ${total} vs ${caTxt}) — ${dmgLine}.${extraText ? ` Efeito: ${extraText}.` : ''}${advTxt}`);
      if (thrownNote) log(s, 'combat', thrownNote);
      events.push({ k: 'dice', to: 'all', who: a.name, id: a.id, label: `${crit ? 'Dano CRÍTICO' : 'Dano'} em ${t.name}`, value: rolled, detail: dmgLine, tone: 'bad', faces, mod: rolled - faceSum(faces) - topSum(faces, cm), top: topSum(faces, cm) || undefined,
        applied: dmgTotal !== rolled ? [{ who: t.name, amount: dmgTotal, why: notes.join('; ') }] : undefined });
      damage(s, t, dmgTotal, events, crit);
      if (power) log(s, 'combat', `⚔ Golpe poderoso (Mestre de Armas Grandes): −5 no acerto, +10 no dano.`);
      if (hate > 0) log(s, 'combat', `☠ Aura de Ódio de ${hateBy}: +${hate} no dano (já somado).`);
      // Mestre de Armas Grandes: crítico ou derrubar alguém libera um ataque como ação bônus
      if (cb && cleaveBonus(gwm, meleeWeapon, true, crit, t.hp <= 0, cb.bonusUsed) && !cb.cleave) {
        cb.cleave = true;
        log(s, 'combat', `⚔ Mestre de Armas Grandes: ${crit ? 'o crítico' : `derrubar ${t.name}`} dá a ${a.name} um ataque com arma como ação bônus.`);
        events.push({ k: 'toast', to: addressOf(a), text: 'Ataque bônus liberado (Mestre de Armas Grandes)', tone: 'good' });
      }
      // Mordida Vampírica: fortalecimento (PV ou bônus na próxima jogada), usos = proficiência
      if (intent.weapon === 'bite' && intent.empower && !isUndead(t) && !isConstruct(t) && (a.used?.bite ?? 0) < a.prof) {
        (a.used ??= {}).bite = (a.used.bite ?? 0) + 1;
        if (intent.empower === 'heal') {
          const before = a.hp;
          a.hp = Math.min(a.maxHp, a.hp + dmgTotal);
          log(s, 'combat', `🦷 ${a.name} se alimenta e recupera ${a.hp - before} PV (${a.prof - a.used.bite} fortalecimento(s) até o descanso longo).`);
        } else {
          addEffect(a, { spell: 'bite_boost', name: 'Fortalecimento', by: a.id, nextBonus: dmgTotal });
          log(s, 'combat', `🦷 ${a.name} se fortalece: +${dmgTotal} na próxima jogada de ataque ou teste (${a.prof - a.used.bite} fortalecimento(s) até o descanso longo).`);
        }
      }
      // Lança Sanguinária: derrubar alguém dá PV temporários
      if (wpnMagic && wpn?.killTempHp && !info.ranged && t.hp <= 0) {
        const rr = roll(wpn.killTempHp);
        giveTemp(a, rr.total);
        log(s, 'combat', `${wpn.name}: ${a.name} ganha ${rr.total} PV temporários (${rr.text}).`);
      }
      // Forma do Pavor: uma vez por turno, quem é atingido testa Sabedoria ou fica amedrontado
      const dread = a.effects?.find((e) => e.dread);
      const turnKey = s.combat ? `${s.combat.round}:${s.combat.turn}` : `${Date.now()}`;
      if (dread && t.hp > 0 && dread.usedTurn !== turnKey) {
        dread.usedTurn = turnKey;
        const dc = a.spellcasting?.dc ?? 8 + a.prof + mod(abilityScore(a, 'cha'));
        const b = saveBonus(t, 'wis') - stressPen(s, t), rr = d20(), tot = rr.value + b;
        if (tot < dc) addEffect(t, { spell: 'dread_fear', name: 'Forma do Pavor', by: a.id, cond: 'amedrontado', ttlEnds: 2 });
        log(s, 'combat', `💀 Forma do Pavor: ${t.name} testa Sabedoria ${rr.value}${fmtMod(b)} = ${tot} vs CD ${dc} — ${tot < dc ? 'fica amedrontado até o fim do próximo turno de ' + a.name : 'resiste'}.`);
      }
      return { ok: true, events };
    }

    // ------------------------------------------------------------ furto (Prestidigitação)
    case 'steal': {
      const thief = s.creatures[intent.id], victim = s.creatures[intent.target];
      if (!thief || !victim || !owns(s, ctx, thief.id)) return fail('Furto inválido.');
      if (victim.dead) return fail('Alvo morto: use "Saquear".');
      if (victim.sceneId !== thief.sceneId) return fail(`${victim.name} não está neste lugar.`);
      if (dist(thief.x, thief.y, victim.x, victim.y) > 1) return fail('Chegue ao lado do alvo para furtar.');
      const R = s.rules.steal;
      if (s.combat && s.combat.order.some((o) => o.creatureId === thief.id)) {
        if (!isTurnOf(s, thief.id)) return fail(ctx.isDm ? `Não é a vez de ${thief.name}.` : 'Não é o seu turno.');
        if (R.costsActionInCombat && s.combat.actionUsed) return fail('Já usou a ação neste turno.');
        if (R.costsActionInCombat && isTurnOf(s, thief.id)) s.combat.actionUsed = true;
      }
      const options = stealableItems(s, victim);
      let target: { it: ItemInstance; equipped: boolean } | undefined;
      let gold = false;
      if (intent.itemUid === 'gold') {
        gold = true;
      } else if (intent.itemUid === 'random') {
        const pool = options.filter((o) => !o.equipped);
        if (!pool.length && victim.gold <= 0) return fail(`Os bolsos de ${victim.name} parecem vazios.`);
        if (pool.length) target = pool[rnd(pool.length) - 1];
        else gold = true;
      } else {
        target = options.find((o) => o.it.uid === intent.itemUid);
        if (!target) return fail('Esse item não pode ser furtado.');
      }
      const adv = target?.equipped && R.equippedDisadvantage ? 'dis' : null;
      const tr = d20(adv);
      const bonus = skillBonus(thief, 'sleight');
      const total = tr.value + bonus;
      let dc: number, dcText: string;
      if (R.dc === 'contest') {
        const vr = rnd(20);
        dc = vr + skillBonus(victim, 'perception');
        dcText = `Percepção de ${victim.name}: d20 ${vr}${fmtMod(skillBonus(victim, 'perception'))} = ${dc}`;
      } else {
        dc = passivePerception(victim);
        dcText = `Percepção passiva ${dc}`;
      }
      // penumbra (ou só a visão no escuro) atrapalha quem tenta perceber: desvantagem, ou −5 na passiva
      // mesma cena (conferido acima): a grade da vítima usa a largura da cena dela
      const seen = visionGrid(s, victim)[thief.y * s.scenes[victim.sceneId].w + thief.x];
      if (seen === SEEN_DIM || seen === SEEN_GRAY) { dc -= 5; dcText += ' −5 (penumbra)'; }
      const success = total >= dc;
      const what = gold ? 'moedas' : ITEMS[target!.it.itemId].name;
      const thiefTo = addressOf(thief);
      const detail = `d20 ${tr.rolls.join('/')} ${fmtMod(bonus)} = ${total} vs ${dcText}`;
      events.push({ k: 'dice', to: thiefTo, who: thief.name, label: 'Prestidigitação', value: total, detail, tone: success ? 'good' : 'bad' });
      if (thiefTo !== 'dm') events.push({ k: 'dice', to: 'dm', who: thief.name, label: 'Prestidigitação (furto)', value: total, detail, tone: success ? 'good' : 'bad' });

      // cartão para quem furtou e, se foi um jogador, também para o mestre (com o nome do ladrão)
      const card = (outcome: 'ok' | 'quiet' | 'noticed' | 'failed', qty = target?.it.qty ?? 0, dmOutcome = outcome) => {
        const base = { k: 'steal' as const, victim: victim.name, item: gold ? undefined : target!.it.itemId, name: what, qty };
        events.push({ ...base, to: thiefTo, outcome });
        if (thiefTo !== 'dm') events.push({ ...base, to: 'dm', outcome: dmOutcome, thief: thief.name });
      };
      if (success) {
        let got = what, coins = 0;
        if (gold) {
          const amount = Math.max(1, Math.min(victim.gold, rnd(10) + rnd(10)));
          if (victim.gold <= 0) got = 'nada (bolsa vazia)';
          else { victim.gold -= amount; thief.gold += amount; got = `${amount} po`; coins = amount; }
        } else {
          const it = target!.it;
          if (target!.equipped) {
            for (const [slot, e] of equippedEntries(victim)) if (e.uid === it.uid) victim.equipment[slot] = null;
          } else removeFromInventory(victim, it.uid);
          addToInventory(thief, it);
        }
        log(s, 'secret', `🤫 ${thief.name} furtou ${got} de ${victim.name}. (${detail})`, { to: thiefTo });
        if (thiefTo !== 'dm') log(s, 'secret', `[mestre] ${thief.name} furtou ${got} de ${victim.name} sem ser notado. (${detail})`, { to: 'dm' });
        card('ok', gold ? coins : target!.it.qty);
        return { ok: true, events };
      }
      const margin = dc - total;
      const noticed = margin > R.quietFailMargin;
      if (!noticed) {
        log(s, 'secret', `${thief.name} não conseguiu furtar de ${victim.name}, mas ninguém percebeu. (${detail})`, { to: thiefTo });
        if (thiefTo !== 'dm') log(s, 'secret', `[mestre] ${thief.name} falhou no furto contra ${victim.name} por ${margin}; alvo NÃO percebeu.`, { to: 'dm' });
        card('quiet');
        return { ok: true, events };
      }
      const msg = `${victim.name} PERCEBEU ${thief.name} tentando furtar ${what}!`;
      s.decisions.push({ id: newUid('d'), kind: 'theftNoticed', text: msg, thiefId: thief.id, victimId: victim.id });
      log(s, 'secret', `[mestre] ${msg} (${detail}) — decida a reação.`, { to: 'dm' });
      if (R.thiefKnowsIfNoticed) {
        log(s, 'secret', `👁 ${victim.name} percebeu sua tentativa! (${detail})`, { to: thiefTo });
        card('noticed');
      } else {
        log(s, 'secret', `Você não conseguiu pegar ${what}. (${detail})`, { to: thiefTo });
        card('failed', undefined, 'noticed');
      }
      events.push({ k: 'toast', to: 'dm', text: msg, tone: 'bad' });
      victim.facing = Math.atan2(thief.x - victim.x, thief.y - victim.y);
      return { ok: true, events };
    }

    // ------------------------------------------------------------ baús e saque
    case 'openContainer': {
      const c = s.creatures[intent.id];
      if (!c || !owns(s, ctx, c.id)) return fail('Inválido.');
      const box = s.containers[intent.container];
      const corpse = s.creatures[intent.container];
      const tx = box ? box.x : corpse?.x, ty = box ? box.y : corpse?.y;
      if (tx === undefined || ty === undefined || (box ?? corpse)!.sceneId !== c.sceneId) return fail('Não há nada aqui.');
      if (corpse && (!corpse.dead || !s.rules.corpsesLootable)) return fail('Não dá para saquear isso.');
      if (!ctx.isDm && dist(c.x, c.y, tx, ty) > 1) return fail('Chegue mais perto.');
      let wait = 0;
      if (box) {
        if (box.locked && !c.inventory.some((i) => i.itemId === 'key_rusty' || i.itemId === 'thieves_tools')) return fail('Está trancado.');
        if (!box.open) log(s, 'system', `${c.name} abriu ${box.name}.`);
        // mesmo tempo de chestfx::REVEAL no Rust
        if (!box.open && box.kind === 'chest') wait = 3.4;
        box.open = true;
      }
      events.push({ k: 'openLoot', to: ctx.isDm ? 'dm' : ctx.playerKey, container: intent.container, wait });
      return { ok: true, events };
    }

    case 'takeFromContainer': {
      const c = s.creatures[intent.id];
      if (!c || !owns(s, ctx, c.id)) return fail('Inválido.');
      const box = s.containers[intent.container];
      const corpse = s.creatures[intent.container];
      if (!box && !(corpse && corpse.dead)) return fail('Não há nada aqui.');
      if ((box ?? corpse)!.sceneId !== c.sceneId) return fail('Não há nada aqui.');
      // pegar: corpo só com o saque de corpos liberado; baú só depois de aberto (o mestre pode tudo)
      if (!ctx.isDm && corpse && !box && !s.rules.corpsesLootable) return fail('Não dá para saquear isso.');
      if (!ctx.isDm && box && !box.open) return fail(box.locked ? 'Está trancado.' : 'Abra primeiro.');
      const tx = box ? box.x : corpse!.x, ty = box ? box.y : corpse!.y;
      if (!ctx.isDm && dist(c.x, c.y, tx, ty) > 1) return fail('Chegue mais perto.');
      const takeGold = () => {
        const g = box ? box.gold : corpse!.gold;
        if (g <= 0) return;
        c.gold += g;
        if (box) box.gold = 0; else corpse!.gold = 0;
        log(s, 'system', `${c.name} pegou ${g} po.`);
      };
      const takeOne = (uid: string) => {
        let it: ItemInstance | null = null;
        if (box) {
          const i = box.items.findIndex((x) => x.uid === uid);
          if (i >= 0) it = box.items.splice(i, 1)[0];
        } else {
          it = removeFromInventory(corpse!, uid);
          if (!it) for (const [slot, e] of equippedEntries(corpse!)) if (e.uid === uid) { it = e; corpse!.equipment[slot] = null; }
        }
        if (it) {
          addToInventory(c, it);
          log(s, 'system', `${c.name} pegou ${ITEMS[it.itemId].name}${it.qty > 1 ? ` x${it.qty}` : ''}.`);
        }
      };
      if (intent.itemUid === 'gold') takeGold();
      else if (intent.itemUid === 'all') {
        takeGold();
        const uids = box ? box.items.map((i) => i.uid) : [...corpse!.inventory.map((i) => i.uid), ...equippedEntries(corpse!).map(([, i]) => i.uid)];
        uids.forEach(takeOne);
      } else takeOne(intent.itemUid);
      if (box && box.kind === 'sack' && !box.items.length && box.gold <= 0) delete s.containers[box.id];
      return { ok: true, events };
    }

    // ------------------------------------------------------------ inventário
    case 'equip': {
      const c = s.creatures[intent.id];
      if (!c || !owns(s, ctx, c.id)) return fail('Inválido.');
      const it = c.inventory.find((i) => i.uid === intent.itemUid);
      const d = item(it);
      if (!it || !d || !d.slot) return fail('Esse item não pode ser equipado.');
      // em que lugar vai: armas podem ir em qualquer mão; escudo só na esquerda; duas mãos ocupa as duas
      let slot: Slot = d.slot;
      const hand = slot === 'mainHand' || slot === 'offHand';
      if (d.requiresFreeHands && (c.equipment.mainHand || c.equipment.offHand ||
        (c.light && LIGHT_SOURCES[c.light]?.item) || (intent.slot && intent.slot !== 'mainHand'))) {
        return fail(`${d.name} exige as duas mãos livres.`);
      }
      if (hand && item(c.equipment.mainHand)?.requiresFreeHands) {
        return fail('Guarde a arma de duas mãos antes de equipar outro item nas mãos.');
      }
      if (hand && intent.slot) {
        if (d.armor?.kind === 'shield' && intent.slot === 'mainHand') return fail('O escudo vai no braço esquerdo.');
        if (d.props?.includes('twoHanded') && intent.slot === 'offHand') return fail(`${d.name} precisa das duas mãos.`);
        slot = intent.slot;
      }
      // anéis: dois espaços; sem escolha, vai para o que estiver livre
      if (slot === 'ring1') {
        if (intent.slot === 'ring1' || intent.slot === 'ring2') slot = intent.slot;
        else if (c.equipment.ring1 && !c.equipment.ring2) slot = 'ring2';
      }
      // pôr ou tirar o escudo do braço gasta a ação
      const shieldOff = (slot === 'offHand' || !!d.props?.includes('twoHanded')) && item(c.equipment.offHand)?.armor?.kind === 'shield';
      const err = gearInCombat(s, ctx, c, slot, d.armor?.kind === 'shield' || shieldOff);
      if (err) return fail(err);
      removeFromInventory(c, it.uid);
      const back = (sl: Slot) => { const old = c.equipment[sl]; if (old) addToInventory(c, old); c.equipment[sl] = null; };
      back(slot);
      if (d.props?.includes('twoHanded')) back('offHand');
      if (slot === 'offHand' && item(c.equipment.mainHand)?.props?.includes('twoHanded')) back('mainHand');
      // a mão esquerda que segura a tocha acesa larga a luz para pegar outra coisa
      if (slot === 'offHand' && c.light && LIGHT_SOURCES[c.light]?.item) c.light = undefined;
      c.equipment[slot] = it;
      log(s, 'system', `${c.name} ${d.requiresFreeHands ? `empunhou ${d.name} com as duas mãos` : hand ? `empunhou ${d.name} na mão ${slot === 'mainHand' ? 'direita' : 'esquerda'}` : `equipou ${d.name}`}.`);
      // item que exige sintonização: começa o descanso de sintonização assim que vai para o corpo
      if (d.attune && !isAttuned(c, it.uid)) {
        const why = inCombat(s, c.id) ? 'em combate não dá para sintonizar' : attuneBlock(c, it);
        if (why) events.push({ k: 'toast', to: ctx.playerKey, text: `${d.name}: sem sintonização os poderes mágicos ficam adormecidos (${why.replace(/\.$/, '')}).`, tone: 'info' });
        else startAttune(s, c, it.uid, false);
      }
      return { ok: true, events };
    }

    case 'unequip': {
      const c = s.creatures[intent.id];
      if (!c || !owns(s, ctx, c.id)) return fail('Inválido.');
      const it = c.equipment[intent.slot];
      if (!it) return fail('Nada equipado aí.');
      const err = gearInCombat(s, ctx, c, intent.slot, item(it)?.armor?.kind === 'shield');
      if (err) return fail(err);
      c.equipment[intent.slot] = null;
      addToInventory(c, it);
      log(s, 'system', `${c.name} guardou ${ITEMS[it.itemId]?.name ?? 'o item'}.`);
      return { ok: true, events };
    }

    case 'attune':
    case 'unattune': {
      const c = s.creatures[intent.id];
      if (!c || !owns(s, ctx, c.id)) return fail('Inválido.');
      const it = carried(c).find((x) => x.uid === intent.itemUid);
      const d = item(it);
      if (!it || !d) return fail('Item não encontrado.');
      if (inCombat(s, c.id)) return fail('Sintonizar pede um descanso curto: não dá no meio do combate.');
      if (c.dead) return fail(`${c.name} está morto.`);
      if (intent.t === 'attune') {
        const why = attuneBlock(c, it);
        if (why) return fail(why);
        startAttune(s, c, it.uid, false);
      } else {
        if (!isAttuned(c, it.uid)) return fail(`${c.name} não está sintonizado com ${d.name}.`);
        if (c.attuning) return fail(`${c.name} já está concentrado em outro item.`);
        startAttune(s, c, it.uid, true);
      }
      return { ok: true, events };
    }

    case 'attuneCancel': {
      const c = s.creatures[intent.id];
      if (!c || !owns(s, ctx, c.id)) return fail('Inválido.');
      if (!c.attuning) return fail('Nada em sintonização.');
      const d = item(carried(c).find((x) => x.uid === c.attuning!.uid));
      c.attuning = undefined;
      log(s, 'system', `${c.name} parou de se concentrar em ${d?.name ?? 'o item'}.`);
      return { ok: true, events };
    }

    case 'attuneDone': {
      // mandado pelo relógio do anfitrião quando a hora de descanso termina
      const c = s.creatures[intent.id];
      if (!c?.attuning || !ctx.isDm) return fail('Nada em sintonização.');
      if (Date.now() < c.attuning.start + c.attuning.need) return fail('Ainda não terminou.');
      finishAttune(s, c, events);
      return { ok: true, events };
    }

    case 'swapHands': {
      const c = s.creatures[intent.id];
      if (!c || !owns(s, ctx, c.id)) return fail('Inválido.');
      const m = c.equipment.mainHand ?? null, o = c.equipment.offHand ?? null;
      if (!m && !o) return fail('As duas mãos estão vazias.');
      if (item(o)?.armor?.kind === 'shield') return fail('O escudo fica no braço esquerdo.');
      if (item(m)?.props?.includes('twoHanded')) return fail('Arma de duas mãos: não dá para trocar de mão.');
      const err = gearInCombat(s, ctx, c, 'mainHand', false);
      if (err) return fail(err);
      c.equipment.mainHand = o;
      c.equipment.offHand = m;
      log(s, 'system', `${c.name} trocou as armas de mão.`);
      return { ok: true, events };
    }

    case 'useItem': {
      const c = s.creatures[intent.id];
      if (!c || !owns(s, ctx, c.id)) return fail('Inválido.');
      const it = c.inventory.find((i) => i.uid === intent.itemUid);
      const d = item(it);
      if (!it || !d) return fail('Item não encontrado.');
      if (d.type !== 'food' && d.type !== 'potion') return fail('Não dá para usar isso.');
      if (s.combat && s.combat.order.some((o) => o.creatureId === c.id)) {
        // poção: ação bônus no SRD 5.2 (regra da mesa pode trocar para ação); comer no meio da luta é uma ação
        const cost = d.type === 'potion' && (s.rules.potion ?? 'bonus') === 'bonus' ? 'bonus' : 'action';
        const err = spend(s, ctx, c, cost);
        if (err) return fail(err);
      }
      it.qty--;
      if (it.qty <= 0) removeFromInventory(c, it.uid);
      if (d.heal && (d.type === 'potion' || s.rules.foodHeals)) {
        const r = roll(d.heal);
        const before = c.hp;
        c.hp = Math.min(c.maxHp, c.hp + r.total);
        if (c.hp > 0) { c.conditions = c.conditions.filter((x) => x !== 'inconsciente'); delete c.deathSaves; }
        log(s, 'system', `${c.name} usou ${d.name} e recuperou ${c.hp - before} PV (${r.text}).`);
        events.push({ k: 'dice', to: 'all', who: c.name, id: c.id, label: d.name, value: r.total, detail: r.text, tone: 'good', faces: r.dice, mod: r.mod, outcome: 'heal' });
        if (c.hp > before) events.push({ k: 'heal', id: c.id, amount: c.hp - before });
      } else log(s, 'system', `${c.name} consumiu ${d.name}.`);
      return { ok: true, events };
    }

    case 'dropItem': {
      const c = s.creatures[intent.id];
      if (!c || !owns(s, ctx, c.id)) return fail('Inválido.');
      const it = removeFromInventory(c, intent.itemUid);
      if (!it) return fail('Item não encontrado.');
      dropOnGround(s, c.sceneId, c.x, c.y, it);
      log(s, 'system', `${c.name} largou ${ITEMS[it.itemId].name} no chão.`);
      return { ok: true, events };
    }

    // ------------------------------------------------------------ magias
    case 'cast': {
      const c = s.creatures[intent.id];
      if (!c || !owns(s, ctx, c.id)) return fail('Você não controla essa criatura.');
      const sp = SPELL[intent.spell];
      const sc = c.spellcasting;
      if (!sp || !sc) return fail('Magia desconhecida.');
      if (!sc.cantrips.includes(sp.id) && !sc.spells.includes(sp.id)) return fail(`${c.name} não conhece ${sp.name}.`);
      if (c.dead || c.conditions.includes('inconsciente')) return fail(`${c.name} não pode conjurar agora.`);
      const time = castTime(sp);
      const inFight = !!s.combat && s.combat.order.some((o) => o.creatureId === c.id);
      const cb = inFight && isTurnOf(s, c.id) ? s.combat : null;
      const cost = !inFight ? 0 : core?.cast_turn
        ? core.cast_turn({action:0,bonus:1,reaction:2,long:3}[time],sp.level,!!cb,
          !!cb?.leveledSpell,!!cb?.bonusSpell,!!cb?.actionUsed,!!cb?.bonusUsed)
        : legacyCastCost(time,sp.level,cb);
      switch (cost) {
        case -1: return fail(`${sp.name} leva ${sp.castingTime}: não dá no meio do combate.`);
        case -2: return fail(ctx.isDm ? `Não é a vez de ${c.name}.` : 'Não é o seu turno.');
        case -3: return fail('Depois de uma magia de 1º nível ou mais na ação, não dá para conjurar outra na ação bônus.');
        case -4: return fail('Depois de uma magia de ação bônus, neste turno só dá para conjurar um truque.');
        case -5: return fail('Você já conjurou uma magia de ação bônus.');
        case -6: return fail('Você já usou sua ação neste turno.');
        case -7: return fail('Você já usou sua ação bônus neste turno.');
      }
      // campanha gótica: nada tira ninguém do domínio
      if (s.rules.domainMagic !== false && ['plane_shift', 'astral_projection', 'gate', 'banishment'].includes(sp.id)) {
        log(s, 'combat', `✦ ${c.name} tenta conjurar ${sp.name}, mas as névoas seguram o domínio: a magia falha (${DOMAIN_BLOCKED[sp.id]}).`);
        return fail(`${sp.name} não funciona aqui: ${DOMAIN_BLOCKED[sp.id]}.`);
      }
      // magia grátis (linhagem, Dom Sombrio): uma vez por descanso longo, sem espaço
      const freeLeft = sp.level > 0 && c.freeSpells?.[sp.id] ? c.freeSpells[sp.id] - (c.used?.[`free:${sp.id}`] ?? 0) : 0;
      const L = sp.level === 0 ? 0 : Math.max(sp.level, intent.level ?? sp.level);
      const index = L - 1;
      let payment: number;
      if (core?.spell_slot) {
        payment = core.spell_slot(sp.level,intent.level ?? 0,freeLeft,sc.slots[index] ?? 0,
          sc.used[index] ?? 0,sc.pactSlots?.[index] ?? 0,sc.pactUsed?.[index] ?? 0);
      } else if (L === 0) payment = 0;
      else if (freeLeft > 0 && (!intent.level || intent.level === sp.level)) payment = 1;
      else {
        const opts = slotChoices(c,sp.level).filter(o => o.level === L && o.left > 0);
        const slot = opts.find(o => !o.pact) ?? opts[0];
        payment = !slot ? -1 : slot.pact ? 3 : 2;
      }
      if (payment < 0) return fail(`Sem espaços de magia de ${L}º nível. Descanse para recuperar.`);
      const useFree = payment === 1;
      // alvos
      const mode = targetMode(sp);
      const range = spellRange(sp);
      const ids = [...new Set(intent.targets ?? [])];
      const picked = ids.map((id) => s.creatures[id]).filter((t): t is Creature => !!t && t.sceneId === c.sceneId);
      const kind = spellKind(sp);
      let victims: Creature[] = [];
      const area = spellArea(sp);
      if (mode === 'creature') {
        if (!picked.length) return fail('Escolha um alvo.');
        const max = maxTargets(sp, L || 1);
        if (picked.length > max) return fail(`${sp.name} afeta no máximo ${max} criatura${max > 1 ? 's' : ''}.`);
        const light = lightGrid(s, c.sceneId);
        for (const t of picked) {
          if (t.dead && !targetsDead(sp)) return fail(`${t.name} está morto.`);
          const d = dist(c.x, c.y, t.x, t.y);
          if (d > range && t.id !== c.id) return fail(`${t.name} está fora do alcance de ${sp.name} (${sp.range}).`);
          // à distância: o alvo precisa estar à vista (o toque dispensa)
          if (t.id !== c.id && range > 1) { const no = distantRefusal(s, c, t.x, t.y, range, canSee(s, c, t, light), t.name); if (no) return fail(no); }
        }
        victims = picked;
      } else if (mode === 'area') {
        const center = picked[0];
        if (!center) return fail('Escolha onde mirar (uma criatura).');
        if (!area!.fromSelf && dist(c.x, c.y, center.x, center.y) > range) return fail(`Fora do alcance de ${sp.name} (${sp.range}).`);
        if (!area!.fromSelf && center.id !== c.id) { const no = distantRefusal(s, c, center.x, center.y, range, canSee(s, c, center), center.name); if (no) return fail(no); }
        victims = areaVictims(s, c, area!, center.x, center.y);
        if (!victims.length) return fail('Ninguém na área.');
      } else if (mode === 'self') {
        victims = area ? areaVictims(s, c, area, c.x, c.y) : [c];
      } else if (mode === 'cell') {
        const p = intent.cell;
        if (!p) return fail('Escolha a casa de destino no mapa.');
        if (dist(c.x, c.y, p.x, p.y) > range) return fail(`Longe demais para ${sp.name} (até ${sp.id === 'misty_step' ? '9 m' : sp.range}).`);
        const scn = s.scenes[c.sceneId];
        if (scn) { const no = distantRefusal(s, c, p.x, p.y, range, lineOfSight(scn, c.x, c.y, p.x, p.y), 'esse lugar'); if (no) return fail(no); }
        if (!scn || !isWalkableTile(tileAt(scn, p.x, p.y)) || blockGrid(s, c.sceneId, c.id)[p.y * scn.w + p.x] !== 0) return fail('Precisa ser um espaço livre.');
      }
      const lane = kind === 'attack' && sp.attack === 'ranged' && victims[0]
        ? rangedField(s, c)(victims[0]) : 'clear';
      if (lane === 'blocked') return fail('Sem linha de visão livre até o alvo.');
      if (!spellFriendly(sp) && (kind === 'attack' || kind === 'save')) struck = { by: c.id, ids: victims.filter((v) => v.id !== c.id).map((v) => v.id) };
      // gasta a ação/ação bônus e o espaço
      if (cb && cost === 1) {
        cb.actionUsed = true;
        cb.attacksLeft = 0;
        if (sp.level > 0) cb.leveledSpell = true;
      }
      if (cb && cost === 2) { cb.bonusUsed = true; cb.bonusSpell = true; }
      // regra da mesa: magia de ataque só gasta o espaço (ou o uso grátis) se acertar
      const pay = () => {
        if (payment === 2) sc.used[index] = (sc.used[index] ?? 0) + 1;
        if (payment === 3) {
          const used = sc.pactUsed ??= [];
          used[index] = (used[index] ?? 0) + 1;
        }
        if (useFree) (c.used ??= {})[`free:${sp.id}`] = (c.used[`free:${sp.id}`] ?? 0) + 1;
      };
      const payLater = !(core?.slot_spent ? core.slot_spent(kind === 'attack', false) : kind !== 'attack');
      if (!payLater) pay();
      // animação: vai antes dos dados da magia
      const center = mode === 'area' ? picked[0] : mode === 'creature' ? victims[0] : null;
      const fxEv: Extract<GameEvent, { k: 'spell' }> = {
        k: 'spell', id: c.id, spell: sp.id, level: L, targets: victims.map((v) => v.id),
        at: mode === 'cell' ? intent.cell : center ? { x: center.x, y: center.y } : undefined,
      };
      if (mode === 'cell') { fxEv.src = { x: c.x, y: c.y }; fxEv.dst = { ...intent.cell! }; }
      events.push(fxEv);
      if (useFree && !payLater) log(s, 'combat', `${c.name} usa o uso grátis de ${sp.name} (volta no descanso longo).`);
      if (s.rules.domainMagic !== false && DOMAIN_BLOCKED[sp.id]) log(s, 'combat', `⚠ ${sp.name} no domínio: ${DOMAIN_BLOCKED[sp.id]}.`);
      if (s.rules.domainMagic !== false && REVIVAL_SPELLS.includes(sp.id)) log(s, 'combat', `⚠ Quem estava morto havia 24 horas ou mais volta com uma loucura indefinida (o mestre rola).`);
      // magia de ataque: a concentração só troca se acertar (errou, a anterior continua)
      const concentrate = () => { if (sp.concentration) { endConcentration(s, c, `conjurou ${sp.name}`); c.concentration = sp.id; } };
      if (!payLater) concentrate();
      const stats = castingStats(c, sp);
      const first = victims.find((v) => v.id !== c.id);
      if (first) c.facing = Math.atan2(first.x - c.x, first.y - c.y);
      const upTxt = payment >= 2 && L > sp.level ? ` (espaço de ${L}º nível)` : '';
      const names = victims.map((v) => v.name).join(', ');
      const head = `✦ ${c.name} conjura ${sp.name}${upTxt}${names && mode !== 'self' ? ` em ${names}` : ''}`;
      const conc = !!sp.concentration;

      if (kind === 'attack') {
        const t = victims[0];
        const ranged = sp.attack === 'ranged';
        const advWhy: string[] = [], disWhy: string[] = [];
        if (lane === 'interposed') disWhy.push('criatura na linha de ataque');
        // mesma regra do ataque com arma: só conta inimigo vizinho que pode agir
        if (ranged && rangedCrowded(s, c)) disWhy.push('inimigo adjacente');
        if (t.conditions.includes('inconsciente')) advWhy.push('alvo inconsciente');
        if (t.conditions.includes('paralisado')) advWhy.push('alvo paralisado');
        if (flanking(s, c, t, !ranged)) advWhy.push('flanqueado');
        const mark = t.effects?.find((e) => e.adv);
        if (mark) { advWhy.push(mark.name); dropEffect(t, mark); }
        const light = lightGrid(s, c.sceneId);
        if (!canSee(s, c, t, light)) disWhy.push(`não vê ${t.name}`);
        if (!canSee(s, t, c, light)) advWhy.push(`${t.name} não o vê`);
        else if (t.effects?.some((e) => e.dodge)) disWhy.push(`${t.name} está se esquivando`);
        const adv: 'adv' | 'dis' | null = advantage(advWhy.length, disWhy.length);
        const r = d20(adv);
        const bl = blessRoll(c);
        const total = r.value + stats.attack + bl.v;
        const ac = armorClass(t);
        const result = outcome(r.value, total, ac);
        const crit = result === 2;
        const hit = result > 0;
        const advTxt = (adv ? ` (${adv === 'adv' ? 'vantagem' : 'desvantagem'}: ${(adv === 'adv' ? advWhy : disWhy).join(', ')})` : '') + bl.txt;
        const sec = acSecret(t, total, ac);
        if (sec === 2) t.acKnown = true;
        const caTxt = sec === 1 ? 'CA ?' : `CA ${ac}`;
        events.push({ k: 'attack', id: c.id, target: t.id });
        events.push({
          k: 'dice', to: 'all', who: c.name, id: c.id, label: `${sp.name} contra ${t.name}`, value: total, detail: `d20 ${r.value} ${fmtMod(stats.attack)} vs ${caTxt}${advTxt}`,
          tone: hit ? 'good' : 'bad', acHidden: sec > 0 || undefined, acBreak: sec === 2 || undefined, faces: d20Faces(r), mod: stats.attack + bl.v, vs: sec === 1 ? undefined : ac, vsLabel: 'CA', outcome: crit ? 'crit' : r.value === 1 ? 'fumble' : hit ? 'hit' : 'miss',
        });
        fxEv.hit = hit;
        if (payLater && (core?.slot_spent ? core.slot_spent(true, hit) : hit)) {
          pay();
          if (useFree) log(s, 'combat', `${c.name} usa o uso grátis de ${sp.name} (volta no descanso longo).`);
        }
        if (!hit) {
          const kept = payLater && (payment >= 2 || useFree) ? ' O espaço de magia não é gasto.' : '';
          log(s, 'combat', `${head}: ataque ${r.value}${fmtMod(stats.attack)} = ${total} vs ${caTxt} — ${r.value === 1 ? 'FALHA CRÍTICA' : 'errou'}.${advTxt}${kept}`);
          events.push({ k: 'miss', id: t.id });
          return { ok: true, events };
        }
        if (payLater) concentrate();
        const expr = spellDamage(sp, c, L)!;
        const cm = critMode(s, crit);
        const rr = roll(expr, cm);
        // Arma Espiritual e afins: dano + modificador de conjuração
        const dm = healAddsMod(sp) ? mod(abilityScore(c, stats.ability as Ability)) : 0;
        if (dm) { rr.total += dm; rr.text += ` ${fmtMod(dm)}`; }
        const [amt, note] = adjustDamage(t, Math.max(0, rr.total), sp.damageType ?? '');
        log(s, 'combat', `${head}: ${crit ? 'CRÍTICO' : 'acerta'} (${r.value}${fmtMod(stats.attack)} = ${total} vs ${caTxt}) — ${amt} de dano ${sp.damageType ?? ''}${note} [${rr.text}].${advTxt}`);
        events.push({ k: 'dice', to: 'all', who: c.name, id: c.id, label: `${crit ? 'Dano CRÍTICO' : 'Dano'} em ${t.name}`, value: Math.max(0, rr.total), detail: `${amt} de dano ${sp.damageType ?? ''}${note} [${rr.text}]`, tone: 'bad', faces: rr.dice, mod: Math.max(0, rr.total) - faceSum(rr.dice) - topSum(rr.dice, cm), top: topSum(rr.dice, cm) || undefined,
          applied: amt !== Math.max(0, rr.total) ? [{ who: t.name, amount: amt, why: why(note) }] : undefined });
        if (sp.id === 'guiding_bolt') addEffect(t, { spell: sp.id, name: 'Raio Guiador', by: c.id, adv: true, cond: 'marcado (Raio Guiador)', ttlEnds: 2 });
        damage(s, t, amt, events, crit);
        return { ok: true, events };
      }

      if (kind === 'save') {
        const ab = sp.save!;
        const AB: Record<string, string> = { str: 'For', dex: 'Des', con: 'Con', int: 'Int', wis: 'Sab', cha: 'Car' };
        const expr = spellDamage(sp, c, L);
        const half = /metade/i.test(sp.desc);
        const dmg = expr ? roll(expr) : null;
        const lines: string[] = [];
        const hits: [Creature, number][] = [];
        const applied: { who: string; amount: number; why?: string }[] = [];
        for (const t of victims) {
          const b = saveBonus(t, ab) - stressPen(s, t), r = d20(), bl = blessRoll(t), tot = r.value + b + bl.v, ok = tot >= stats.dc;
          if (r.value === 1) giftNat1(s, t, events);
          events.push({
            k: 'dice', to: 'all', who: t.name, id: t.id, label: `Resistência de ${AB[ab]} contra ${sp.name}`, value: tot, detail: `d20 ${r.value} ${fmtMod(b)} vs CD ${stats.dc}${bl.txt}`,
            tone: ok ? 'good' : 'bad', faces: d20Faces(r), mod: b + bl.v, vs: stats.dc, vsLabel: 'CD', outcome: ok ? 'pass' : 'fail',
          });
          let line = `${t.name} ${r.value}${fmtMod(b)}${bl.txt} = ${tot}: ${ok ? 'passou' : 'falhou'}`;
          if (dmg) {
            const raw = core?.save_damage ? core.save_damage(dmg.total,ok,half)
              : ok ? (half ? Math.floor(dmg.total / 2) : 0) : dmg.total;
            const [amt, note] = adjustDamage(t, raw, sp.damageType ?? '');
            line += ` — ${amt} de dano${note}`;
            if (amt > 0) hits.push([t, amt]);
            applied.push({ who: t.name, amount: amt, why: [ok ? (half ? 'passou no teste: metade' : 'passou no teste: nada') : 'falhou no teste', why(note)].filter(Boolean).join('; ') });
          } else if (!ok) {
            const cond = saveCondition(sp);
            addEffect(t, { spell: sp.id, name: sp.name, by: c.id, cond, conc, ttlEnds: conc ? undefined : /rodada/i.test(sp.duration) ? 2 : undefined, d4: sp.id === 'bane' ? -1 : undefined });
            line += ` (${cond})`;
          }
          lines.push(line);
        }
        log(s, 'combat', `${head} (CD ${stats.dc} de ${AB[ab]}${dmg ? `, dano ${dmg.text} ${sp.damageType ?? ''}` : ''}): ${lines.join('; ')}.${!dmg && !conc ? '' : ''}`);
        if (dmg && hits.length) {
          events.push({ k: 'dice', to: 'all', who: c.name, id: c.id, label: `Dano de ${sp.name}${hits.length === 1 ? ` em ${hits[0][0].name}` : ''}`, value: dmg.total, detail: `${dmg.total} de dano ${sp.damageType ?? ''} [${dmg.text}]${half ? ' (metade em quem passou)' : ''}`, tone: 'bad', faces: dmg.dice, mod: dmg.total - faceSum(dmg.dice),
            applied: applied.length > 1 || applied.some((a) => a.amount !== dmg.total) ? applied : undefined });
          for (const [t, amt] of hits) damage(s, t, amt, events, false);
        }
        return { ok: true, events };
      }

      if (kind === 'heal') {
        // cura em área só pega os aliados (até o máximo da magia)
        if (area) victims = victims.filter((v) => v.hostile === c.hostile).slice(0, maxTargets(sp, L || 1));
        const expr = spellHeal(sp, L)!;
        const m = healAddsMod(sp) ? mod(abilityScore(c, stats.ability as Ability)) : 0;
        const parts: string[] = [];
        for (const t of victims) {
          if (t.stat && /morto-vivo|constructo/i.test(t.stat.type)) { parts.push(`${t.name}: sem efeito`); continue; }
          const r = roll(expr);
          const amount = Math.max(0, r.total + m);
          const before = t.hp;
          t.hp = Math.min(t.maxHp, t.hp + amount);
          if (t.hp > 0) { t.conditions = t.conditions.filter((x) => x !== 'inconsciente'); delete t.deathSaves; }
          parts.push(`${t.name} +${t.hp - before} PV`);
          events.push({ k: 'dice', to: 'all', who: c.name, id: c.id, label: `${sp.name} em ${t.name}`, value: amount, detail: `${r.text}${m ? ` ${fmtMod(m)}` : ''}`, tone: 'good', faces: r.dice, mod: r.mod + m, outcome: 'heal' });
          if (t.hp > before) events.push({ k: 'heal', id: t.id, amount: t.hp - before });
        }
        log(s, 'combat', `${head}: ${parts.join(', ')}.`);
        return { ok: true, events };
      }

      if (kind === 'auto') {
        // Mísseis Mágicos: acertam sempre; os dardos são divididos entre os alvos
        const darts = sp.id === 'magic_missile' ? 3 + (L - 1) : 0;
        const expr = darts ? '1d4+1' : spellDamage(sp, c, L)!;
        const r = roll(expr);
        const parts: string[] = [];
        victims.forEach((t, i) => {
          const n = darts ? Math.floor(darts / victims.length) + (i < darts % victims.length ? 1 : 0) : 1;
          const [amt, note] = adjustDamage(t, r.total * n, sp.damageType ?? '');
          parts.push(`${t.name} ${amt}${darts ? ` (${n} dardo${n > 1 ? 's' : ''})` : ''}${note}`);
          events.push({ k: 'dice', to: 'all', who: c.name, id: c.id, label: `Dano de ${sp.name} em ${t.name}`, value: r.total * n, detail: `${amt} de dano ${sp.damageType ?? ''} [${n > 1 ? `${n} × ` : ''}${r.text}]`, tone: 'bad', faces: r.dice, mod: r.total - faceSum(r.dice), times: n > 1 ? n : undefined,
            applied: amt !== r.total * n ? [{ who: t.name, amount: amt, why: why(note) }] : undefined });
          damage(s, t, amt, events, false);
        });
        log(s, 'combat', `${head}: ${parts.join(', ')} de dano ${sp.damageType ?? ''} [${r.text}].`);
        return { ok: true, events };
      }

      if (kind === 'buff') {
        const B = BUFFS[sp.id];
        const extra = Math.max(0, L - sp.level);
        for (const t of victims) {
          addEffect(t, { spell: sp.id, name: sp.name, by: c.id, conc, ac: B.ac, d4: B.d4, cond: B.cond, ttlStart: B.ttlStart });
          if (B.temp) giveTemp(t, B.temp * (1 + extra), sp.id);
        }
        log(s, 'combat', `${head}${mode === 'self' ? '' : ''}: ${[B.ac ? `+${B.ac} CA` : '', B.d4 ? '+1d4 em ataques e resistências' : '', B.temp ? `+${B.temp * (1 + extra)} PV extras (somem com o dano ou no fim da magia)` : ''].filter(Boolean).join(', ')}${conc ? ' (concentração)' : ''}.`);
        events.push({ k: 'toast', to: 'all', text: `${c.name} conjura ${sp.name}`, tone: 'good' });
        return { ok: true, events };
      }

      if (kind === 'teleport') {
        const p = intent.cell!;
        c.facing = Math.atan2(p.x - c.x, p.y - c.y);
        c.x = p.x; c.y = p.y;
        log(s, 'combat', `${head}: some numa névoa prateada e reaparece ${Math.round(dist(fxEv.src!.x, fxEv.src!.y, p.x, p.y) * 1.5 * 10) / 10} m adiante.`);
        return { ok: true, events };
      }

      if (kind === 'effect') {
        const E = EFFECTS[sp.id];
        const extra = Math.max(0, L - sp.level);
        const ttl = conc ? undefined : spellTtl(sp);
        const label = E.cond ?? (E.note ? `${sp.name} (${E.note})` : sp.name);
        const parts: string[] = [];
        if (E.special === 'pool') {
          // Sono / Leque Cromático: soma de PV, das criaturas mais fracas para as mais fortes
          const base = sp.id === 'sleep' ? `${5 + 2 * extra}d8` : `${6 + 2 * extra}d10`;
          const r = roll(base);
          let pool = r.total;
          const list = victims.filter((v) => !v.dead && v.hp > 0 && !(sp.id === 'sleep' && /morto-vivo|constructo/i.test(v.stat?.type ?? ''))).sort((a, b) => a.hp - b.hp);
          for (const t of list) {
            if (t.hp > pool) break;
            pool -= t.hp;
            addEffect(t, { spell: sp.id, name: sp.name, by: c.id, cond: label, ttlEnds: sp.id === 'sleep' ? 10 : 1 });
            parts.push(t.name);
          }
          events.push({ k: 'dice', to: 'all', who: c.name, id: c.id, label: `${sp.name}: PV afetados`, value: r.total, detail: r.text, faces: r.dice, tone: parts.length ? 'good' : 'bad' });
          log(s, 'combat', `${head} (${r.text} = ${r.total} PV): ${parts.length ? `${parts.join(', ')} ${sp.id === 'sleep' ? (parts.length > 1 ? 'adormecem' : 'adormece') : parts.length > 1 ? 'ficam cegos' : 'fica cego'}` : 'ninguém fraco o bastante'}.`);
          return { ok: true, events };
        }
        // aura a partir de você: benefícios só nos aliados (e em você); maldições só nos inimigos
        if (area && E.on !== 'foe') victims = [c, ...victims.filter((v) => v.id !== c.id && v.hostile === c.hostile)];
        else if (area && E.on === 'foe') victims = victims.filter((v) => v.hostile !== c.hostile);
        for (const t of victims) {
          if (E.special === 'revive') {
            if (!t.dead && t.hp > 0) { parts.push(`${t.name} não está morto`); continue; }
            t.dead = false;
            t.hp = sp.id === 'resurrection' || sp.id === 'true_resurrection' ? t.maxHp : 1;
            t.conditions = t.conditions.filter((x) => x !== 'morto' && x !== 'inconsciente');
            delete t.deathSaves;
            parts.push(`${t.name} volta à vida com ${t.hp} PV`);
            continue;
          }
          if (E.special === 'stabilize') {
            if (t.hp > 0 || t.dead) { parts.push(`${t.name} não está morrendo`); continue; }
            // estável: para de rolar salvaguardas contra a morte (o HUD mostra "estável")
            (t.deathSaves ??= { ok: 0, fail: 0 }).stable = true;
            if (!t.conditions.includes('inconsciente')) t.conditions.push('inconsciente');
            parts.push(`${t.name} fica estável`);
            continue;
          }
          if (E.special === 'kill') {
            if (t.hp <= 100) {
              events.push({ k: 'hit', id: t.id, amount: t.hp, crit: true });
              t.hp = 0; t.dead = true; t.conditions = ['morto'];
              if (t.concentration) endConcentration(s, t, 'morreu');
              leaveCombat(s, t.id, events);
              parts.push(`${t.name} morre na hora`);
            }
            else parts.push(`${t.name} tem mais de 100 PV e resiste`);
            continue;
          }
          if (E.special === 'dispel') {
            const gone = (t.effects ?? []).filter((e) => !!SPELL[e.spell]);
            for (const e of gone) dropEffect(t, e);
            if (t.concentration) endConcentration(s, t, 'Dissipar Magia');
            parts.push(gone.length ? `${t.name} perde ${gone.map((e) => e.name).join(', ')}` : `nada a dissipar em ${t.name}`);
            continue;
          }
          if (E.special === 'uncurse') {
            for (const e of (t.effects ?? []).filter((e) => ['bestow_curse', 'hex', 'contagion'].includes(e.spell))) dropEffect(t, e);
          }
          if (E.remove) {
            const had = t.conditions.filter((x) => E.remove!.includes(x));
            for (const e of (t.effects ?? []).filter((e) => e.cond && E.remove!.includes(e.cond))) dropEffect(t, e);
            t.conditions = t.conditions.filter((x) => !E.remove!.includes(x));
            if (had.length) parts.push(`${t.name} livre de ${had.join(', ')}`);
          }
          if (!E.special || E.special === 'barkskin') {
            let ac = E.ac;
            if (E.special === 'barkskin') ac = Math.max(0, 16 - armorClass(t));
            const speed = E.speed === 'double' ? speedOf(t, s.rules) : E.speed;
            addEffect(t, { spell: sp.id, name: sp.name, by: c.id, conc, cond: label, ac, speed, dodge: E.dodge, resist: E.resist, adv: E.adv, ttlEnds: ttl });
            parts.push(`${t.name}: ${label}${ac ? ` (+${ac} CA)` : ''}${speed ? ` (+${Math.round(speed * 0.3)} m)` : ''}`);
          }
          if (E.temp) {
            const r = roll(E.temp);
            const v = r.total + (E.tempPer ?? 0) * extra;
            parts.push(giveTemp(t, v, sp.id) ? `${t.name} ganha ${v} PV temporários` : `${t.name} fica com os ${t.tempHp} PV temporários que já tinha`);
          }
        }
        log(s, 'combat', `${head}${parts.length ? `: ${parts.join('; ')}` : ''}${conc ? ' (concentração)' : ''}.`);
        events.push({ k: 'toast', to: 'all', text: `${c.name} conjura ${sp.name}`, tone: E.on === 'foe' ? 'bad' : 'good' });
        return { ok: true, events };
      }

      if (kind === 'light') {
        c.light = 'light_spell';
        log(s, 'system', `${head}: uma luz brilha em ${c.name}.`);
        return { ok: true, events };
      }

      log(s, 'combat', `${head}. ${sp.desc}${conc ? ' (concentração)' : ''} — o mestre aplica o efeito.`);
      events.push({ k: 'toast', to: 'all', text: `${c.name} conjura ${sp.name}`, tone: 'info' });
      return { ok: true, events };
    }

    // ------------------------------------------------------------ ações padrão e de classe
    case 'act': {
      const c = s.creatures[intent.id];
      if (!c || !owns(s, ctx, c.id)) return fail('Você não controla essa criatura.');
      if (c.dead || c.conditions.includes('inconsciente')) return fail(`${c.name} não pode agir agora.`);
      const inFight = !!s.combat && s.combat.order.some((o) => o.creatureId === c.id);
      const cb = inFight && isTurnOf(s, c.id) ? s.combat : null;
      const cunning = classLevel(c, 'rogue') >= 2;
      const NAME = { dash: 'Disparada', disengage: 'Desengajar', dodge: 'Esquivar', hide: 'Esconder', secondWind: 'Retomar o Fôlego', dread: 'Forma do Pavor', aspect: 'Aspecto Terrível', control: 'Controlar Mortos-Vivos' } as const;
      if (!inFight && ['dash', 'disengage', 'dodge'].includes(intent.act)) return fail(`${NAME[intent.act]} só serve no combate.`);
      let cost: 'action' | 'bonus' = intent.bonus ? 'bonus' : 'action';
      const undeadLv = c.classes?.find((k) => k.id === 'warlock' && k.sub === 'undead') ? classLevel(c, 'warlock') : 0;
      const breakerLv = classLevels(c).find((k) => k.id === 'paladin' && k.sub === 'oathbreaker')?.level ?? 0;
      if (intent.act === 'aspect') {
        if (!breakerLv) return fail('Só o paladino Quebrador de Juramento tem o Aspecto Terrível.');
        if ((c.used?.channel ?? 0) >= channelUses(breakerLv)) return fail('Canalizar Divindade já foi usado: volta num descanso curto ou longo.');
        cost = 'action';
      } else if (intent.act === 'control') {
        if (!breakerLv) return fail('Só o paladino Quebrador de Juramento tem o Controlar Mortos-Vivos.');
        if ((c.used?.channel ?? 0) >= channelUses(breakerLv)) return fail('Canalizar Divindade já foi usado: volta num descanso curto ou longo.');
        const t = intent.target ? s.creatures[intent.target] : undefined;
        if (!t || t.sceneId !== c.sceneId) return fail('Escolha um morto-vivo para controlar.');
        if (t.dead) return fail(`${t.name} já está destruído.`);
        const code = controlUndead(breakerLv, isUndead(t), t.stat?.cr ?? 0, dist(c.x, c.y, t.x, t.y), canSee(s, c, t));
        if (code === -1) return fail(`${t.name} não é um morto-vivo.`);
        if (code === -2) return fail(`${t.name} está longe demais (alcance 9 m).`);
        if (code === -3) return fail(`${c.name} precisa ver ${t.name}.`);
        cost = 'action';
      } else if (intent.act === 'dread') {
        if (!undeadLv) return fail('Só o bruxo do patrono Morto-vivo tem a Forma do Pavor.');
        if ((c.used?.dread ?? 0) >= c.prof) return fail('Forma do Pavor sem usos: volta no descanso longo.');
        cost = 'bonus';
      } else if (intent.act === 'secondWind') {
        if (classLevel(c, 'fighter') < 1) return fail('Só guerreiros têm Retomar o Fôlego.');
        if ((c.used?.secondWind ?? 0) >= 1) return fail('Retomar o Fôlego já foi usado: volta num descanso curto ou longo.');
        cost = 'bonus';
      } else if (cost === 'bonus' && !(cunning && intent.act !== 'dodge') && !(intent.act === 'disengage' && c.effects?.some((e) => e.bonusDisengage))) return fail('Você não tem uma ação bônus para isso (Ação Ardilosa é do ladino de 2º nível).');
      if (inFight) {
        const err = spend(s, ctx, c, cost);
        if (err) return fail(err);
      }
      const how = cost === 'bonus' ? ' (ação bônus)' : '';
      switch (intent.act) {
        case 'dash':
          if (cb) cb.dashFeet = (cb.dashFeet ?? 0) + speedOf(c, s.rules);
          log(s, 'combat', `${c.name} usa Disparada${how}: +${Math.round(speedOf(c, s.rules) * 0.3)} m de deslocamento neste turno.`);
          break;
        case 'disengage':
          if (cb) cb.disengaged = true;
          log(s, 'combat', `${c.name} usa Desengajar${how}: sai de perto dos inimigos sem provocar ataques de oportunidade.`);
          break;
        case 'dodge':
          addEffect(c, { spell: 'dodge', name: 'Esquivar', by: c.id, dodge: true, cond: 'esquivando', ttlStart: true });
          log(s, 'combat', `${c.name} se esquiva: ataques contra ele têm desvantagem até o próximo turno.`);
          break;
        case 'hide': {
          const b = skillBonus(c, 'stealth'), r = d20(), tot = r.value + b;
          const to = addressOf(c);
          log(s, 'secret', `${c.name} tenta se esconder${how}: Furtividade ${r.value}${fmtMod(b)} = ${tot}.`, { to });
          if (to !== 'dm') log(s, 'secret', `[mestre] ${c.name} tenta se esconder: Furtividade ${tot}.`, { to: 'dm' });
          events.push({ k: 'dice', to, who: c.name, id: c.id, label: 'Furtividade (Esconder)', value: tot, detail: `d20 ${r.value} ${fmtMod(b)}`, faces: d20Faces(r), mod: b });
          if (to !== 'dm') events.push({ k: 'dice', to: 'dm', who: c.name, id: c.id, label: 'Furtividade (Esconder)', value: tot, detail: `d20 ${r.value} ${fmtMod(b)}`, faces: d20Faces(r), mod: b });
          break;
        }
        case 'dread': {
          (c.used ??= {}).dread = (c.used.dread ?? 0) + 1;
          const r = roll(`1d10+${undeadLv}`);
          addEffect(c, { spell: 'dread', name: 'Forma do Pavor', by: c.id, dread: true, cond: 'forma do pavor', ttlEnds: 10 });
          giveTemp(c, r.total, 'dread');
          c.conditions = c.conditions.filter((x) => x !== 'amedrontado');
          log(s, 'combat', `💀 ${c.name} assume a Forma do Pavor (1 minuto): ${r.total} PV temporários (${r.text}), imune a medo e, uma vez por turno, quem for atingido testa Sabedoria ou fica amedrontado. (${c.prof - c.used.dread} uso(s) até o descanso longo.)`);
          events.push({ k: 'dice', to: 'all', who: c.name, id: c.id, label: 'Forma do Pavor: PV temporários', value: r.total, detail: r.text, tone: 'good', faces: r.dice, mod: r.mod, outcome: 'heal' });
          break;
        }
        case 'aspect': {
          (c.used ??= {}).channel = (c.used.channel ?? 0) + 1;
          const dc = c.spellcasting?.dc ?? 8 + c.prof + mod(abilityScore(c, 'cha'));
          const light = lightGrid(s, c.sceneId);
          const res: string[] = [], gifts: Creature[] = [];
          events.push({ k: 'aspect', id: c.id });
          for (const t of Object.values(s.creatures)) {
            if (t.id === c.id || t.sceneId !== c.sceneId || t.dead || t.conditions.includes('inconsciente')) continue;
            const immune = !!t.effects?.some((e) => e.dread) || !!t.stat?.condImmune?.includes('amedrontado');
            if (!dreadAspect(breakerLv, dist(c.x, c.y, t.x, t.y), !!t.hostile !== !!c.hostile, canSee(s, t, c, light), immune)) continue;
            const b = saveBonus(t, 'wis') - stressPen(s, t), r = d20(), tot = r.value + b;
            if (tot < dc) addEffect(t, { spell: 'dread_aspect', name: 'Aspecto Terrível', by: c.id, cond: 'amedrontado', ttlOwnEnds: 10, aspect: dc });
            res.push(`${t.name} ${r.value}${fmtMod(b)} = ${tot} ${tot < dc ? '(amedrontado)' : '(resiste)'}`);
            events.push({ k: 'dice', to: addressOf(t) === 'dm' ? 'dm' : 'all', who: t.name, id: t.id, label: `Aspecto Terrível (Sabedoria CD ${dc})`, value: tot, detail: `d20 ${r.value} ${fmtMod(b)}`, faces: d20Faces(r), mod: b, vs: dc, vsLabel: 'CD', tone: tot < dc ? 'bad' : 'good' });
            if (r.value === 1) gifts.push(t);
          }
          log(s, 'combat', `☠ ${c.name} canaliza a divindade no Aspecto Terrível: uma aura de pavor a 9 m (Sabedoria CD ${dc}; falhou = amedrontado por 1 minuto). ${res.length ? res.join('; ') : 'Nenhum inimigo o viu.'}`);
          for (const t of gifts) giftNat1(s, t, events);
          break;
        }
        case 'control': {
          const t = s.creatures[intent.target!];
          (c.used ??= {}).channel = (c.used.channel ?? 0) + 1;
          if (controlUndead(breakerLv, true, t.stat?.cr ?? 0, dist(c.x, c.y, t.x, t.y), true) === 1) {
            log(s, 'combat', `💀 ${c.name} tenta dominar ${t.name} com o Controlar Mortos-Vivos, mas o morto-vivo é poderoso demais (ND ${t.stat?.cr ?? 0} ou mais que o nível de paladino) e não obedece.`);
            break;
          }
          const dc = c.spellcasting?.dc ?? 8 + c.prof + mod(abilityScore(c, 'cha'));
          const b = saveBonus(t, 'wis') - stressPen(s, t), r = d20(), tot = r.value + b;
          events.push({ k: 'dice', to: addressOf(t) === 'dm' ? 'dm' : 'all', who: t.name, id: t.id, label: `Controlar Mortos-Vivos (Sabedoria CD ${dc})`, value: tot, detail: `d20 ${r.value} ${fmtMod(b)}`, faces: d20Faces(r), mod: b, vs: dc, vsLabel: 'CD', tone: tot < dc ? 'bad' : 'good' });
          if (tot < dc) {
            takeControl(s, c, t, { spell: 'control_undead', name: 'Controlar Mortos-Vivos', by: c.id, cond: 'controlado', control: true }, dropEffect, addEffect);
            log(s, 'combat', `💀 ${c.name} canaliza a divindade e domina ${t.name}: Sabedoria ${r.value}${fmtMod(b)} = ${tot} vs CD ${dc}. O morto-vivo obedece a ${c.name} por 24 horas.`);
          } else log(s, 'combat', `💀 ${c.name} tenta dominar ${t.name} com o Controlar Mortos-Vivos: Sabedoria ${r.value}${fmtMod(b)} = ${tot} vs CD ${dc}. Resiste.`);
          if (r.value === 1) giftNat1(s, t, events);
          break;
        }
        case 'secondWind': {
          const lv = classLevel(c, 'fighter');
          const r = roll(`1d10+${lv}`);
          const before = c.hp;
          c.hp = Math.min(c.maxHp, c.hp + r.total);
          (c.used ??= {}).secondWind = 1;
          log(s, 'combat', `${c.name} usa Retomar o Fôlego e recupera ${c.hp - before} PV (${r.text}).`);
          events.push({ k: 'dice', to: 'all', who: c.name, id: c.id, label: 'Retomar o Fôlego', value: r.total, detail: r.text, tone: 'good', faces: r.dice, mod: r.mod, outcome: 'heal' });
          break;
        }
      }
      return { ok: true, events };
    }

    // ------------------------------------------------------------ Mestre do Tabuleiro
    case 'promote': {
      const c = s.creatures[intent.id], t = s.creatures[intent.target];
      if (!c || !t || !owns(s, ctx, c.id)) return fail('Promoção inválida.');
      const lv = boardLevel(c);
      if (!lv) return fail('Só o feiticeiro Mestre do Tabuleiro promove peças.');
      if (c.dead || c.conditions.includes('inconsciente')) return fail(`${c.name} não pode agir agora.`);
      if (t.dead) return fail(`${t.name} está morto.`);
      if (t.id === c.id) return fail('A Promoção é para um aliado, não para você.');
      if (!!t.hostile !== !!c.hostile) return fail(`${t.name} não é seu aliado.`);
      if (t.sceneId !== c.sceneId || dist(c.x, c.y, t.x, t.y) > 12) return fail(`${t.name} está longe demais (alcance 18 m).`);
      const piece = intent.piece, def = PIECES[piece];
      const special = intent.special;
      if (special && lv < 6) return fail('A Estratégia das Peças vem no 6º nível.');
      if (special && piece !== 'queen' && special !== piece) return fail('O especial tem que ser o da própria peça.');
      if (piece === 'queen' && (c.used?.queen ?? 0) >= 1) return fail('A Rainha já foi usada: volta no descanso longo.');
      const cost = promoCost(piece, !!special);
      if (sorceryLeft(c) < cost) return fail(`Pontos de feitiçaria insuficientes (precisa de ${cost}, tem ${sorceryLeft(c)}).`);
      if (intent.checkmate && !checkmateReady(s, c)) return fail(lv < 14 ? 'A Xeque-Mate vem no 14º nível.' : `A Xeque-Mate volta em ${checkmateWait(s, c)} rodada(s).`);
      if (s.combat?.order.some((o) => o.creatureId === c.id)) {
        const err = spend(s, ctx, c, 'bonus');
        if (err) return fail(err);
      }
      (c.used ??= {}).sp = (c.used.sp ?? 0) + cost;
      if (piece === 'queen') c.used.queen = 1;
      // antes do Rei Absoluto (18º), só uma peça em jogo por vez
      if (lv < 18) for (const o of Object.values(s.creatures)) {
        const old = promotionOf(o);
        if (old && old.by === c.id && o.id !== t.id) { dropEffect(o, old); log(s, 'combat', `${o.name} deixa de ser ${old.name} (só uma peça em jogo antes do 18º nível).`); }
      }
      const sp = piece === 'queen' ? special : special ? piece : undefined;
      const e: Effect = {
        spell: 'promo', name: def.name, by: c.id, piece, ttlEnds: 10, cond: `peça: ${def.name.toLowerCase()}`,
        speed: def.speed, bonusDisengage: def.disengage, firstHit: def.firstHit, special: sp as Effect['special'],
      };
      if (sp === 'rook') e.ac = 2;
      if (sp === 'knight') e.jump = piece === 'queen' ? 'near' : 'knight';
      if (sp === 'bishop') e.firstAdv = true;
      addEffect(t, e);
      let tempTxt = '';
      if (def.temp) {
        const r = roll(def.temp);
        const got = giveTemp(t, r.total, 'promo');
        tempTxt = ` Ganha ${r.total} PV temporários (${r.text})${got ? '' : ', mas fica com os que já tinha, que eram mais'}.`;
        events.push({ k: 'dice', to: 'all', who: c.name, id: c.id, label: `${def.name}: PV temporários de ${t.name}`, value: r.total, detail: r.text, tone: 'good', faces: r.dice, mod: r.mod, outcome: 'heal' });
      }
      const spTxt = sp ? ` Especial: ${sp === 'rook' ? '+2 na CA' : sp === 'knight' ? (piece === 'queen' ? 'um salto de até 3 m' : 'um salto em L') : 'vantagem no 1º ataque de cada turno'}.` : '';
      log(s, 'combat', `${def.icon} ${c.name} promove ${t.name} a ${def.name} (${cost} ponto${cost > 1 ? 's' : ''} de feitiçaria): ${def.short}.${spTxt}${tempTxt}`);
      if (intent.checkmate) {
        c.used.checkmate = s.combat?.round ?? 1;
        const light = lightGrid(s, c.sceneId);
        const victims = checkmateVictims(s, t, piece).filter((v) => canSee(s, c, v, light));
        const dc = c.spellcasting?.dc ?? 8 + c.prof + mod(abilityScore(c, 'cha'));
        const FX: [string, Partial<Effect>][] = [
          ['Imobilização', { stuck: true, cond: 'imobilizado', ttlOwnEnds: 1 }],
          ['Desorientação', { disNext: true, cond: 'desorientado', ttlOwnEnds: 10 }],
          ['Intimidação', { noAttack: t.id, cond: 'intimidado', ttlOwnEnds: 1 }],
          ['Medo', { cond: 'amedrontado', ttlOwnEnds: 1 }],
        ];
        const res: string[] = [];
        for (const v of victims) {
          const b = saveBonus(v, 'int'), r = d20(), tot = r.value + b;
          if (tot >= dc) { res.push(`${v.name} resiste (${tot})`); continue; }
          const [name, fx] = FX[rnd(4) - 1];
          addEffect(v, { spell: `xm_${name}`, name, by: c.id, ...fx });
          res.push(`${v.name} falha (${tot}): ${name}`);
        }
        log(s, 'combat', `♚ Xeque-Mate! Inimigos nas casas ameaçadas pela ${def.name} testam Inteligência (CD ${dc}): ${res.length ? res.join('; ') : 'ninguém estava na mira'}.`);
        events.push({ k: 'toast', to: 'all', text: 'Xeque-Mate!', tone: 'info' });
      }
      return { ok: true, events };
    }

    case 'unpromote': {
      const c = s.creatures[intent.id], t = s.creatures[intent.target];
      if (!c || !t || !owns(s, ctx, c.id)) return fail('Inválido.');
      const e = promotionOf(t);
      if (!e) return fail(`${t.name} não está promovido.`);
      if (e.by !== c.id && t.id !== c.id) return fail('Só quem promoveu ou a própria peça encerra a promoção.');
      dropEffect(t, e);
      log(s, 'combat', `${t.name} deixa de ser ${e.name} (promoção encerrada; os pontos não voltam).`);
      return { ok: true, events };
    }

    case 'leap': {
      const c = s.creatures[intent.id];
      if (!c || !owns(s, ctx, c.id)) return fail('Inválido.');
      if (c.dead || c.conditions.includes('inconsciente')) return fail(`${c.name} não pode agir agora.`);
      if (s.combat?.order.some((o) => o.creatureId === c.id) && !isTurnOf(s, c.id)) return fail(ctx.isDm ? `Não é a vez de ${c.name}.` : 'Não é o seu turno.');
      let kind: 'knight' | 'near';
      let label: string;
      if (intent.kind === 'king') {
        if (boardLevel(c) < 6) return fail('O Salto do Rei vem no 6º nível do Mestre do Tabuleiro.');
        if (sorceryLeft(c) < 2) return fail('O Salto do Rei custa 2 pontos de feitiçaria.');
        kind = 'near'; label = 'Salto do Rei';
      } else {
        const j = pieceLeap(c);
        if (!j) return fail(`${c.name} não tem salto de peça disponível.`);
        kind = j; label = j === 'knight' ? 'salto do Cavalo' : 'salto da Rainha';
      }
      if (!leapCells(s, c, kind).some((p) => p.x === intent.x && p.y === intent.y)) return fail(kind === 'knight' ? 'O salto do Cavalo é em L e termina num espaço livre.' : 'O salto vai até 3 m e termina num espaço livre.');
      if (intent.kind === 'king') (c.used ??= {}).sp = (c.used.sp ?? 0) + 2;
      else promotionOf(c)!.jumped = true;
      const from = { x: c.x, y: c.y };
      c.facing = Math.atan2(intent.x - c.x, intent.y - c.y);
      c.x = intent.x; c.y = intent.y;
      events.push({ k: 'move', id: c.id, path: [from, { x: c.x, y: c.y }] });
      log(s, 'combat', `${c.name} usa o ${label}: pula por cima de tudo, sem gastar deslocamento nem provocar ataques de oportunidade.`);
      return { ok: true, events };
    }

    case 'endTurn': {
      if (!s.combat) return fail('Não há combate.');
      const cur = currentCombatant(s);
      if (!cur || (cur.id !== intent.id && !ctx.isDm) || !owns(s, ctx, cur.id)) return fail('Não é o seu turno.');
      nextTurn(s, events);
      return { ok: true, events };
    }

    // ------------------------------------------------------------ chat e dados
    case 'chat': {
      const text = intent.text.slice(0, 500);
      if (!text.trim()) return fail('vazio');
      log(s, 'chat', text, { who: playerName });
      return { ok: true, events };
    }

    case 'roll': {
      if (typeof intent.expr !== 'string' || intent.expr.length > 200) return fail('Expressão de dados longa demais (até 200 caracteres).');
      if ((intent.expr.match(/[+-]/g)?.length ?? 0) >= 32) return fail('Expressão de dados com termos demais (até 32).');
      if (intent.label !== undefined && (typeof intent.label !== 'string' || intent.label.length > 80)) return fail('Rótulo da rolagem inválido.');
      const r = roll(intent.expr);
      const who = playerName;
      const label = intent.label ?? intent.expr;
      log(s, intent.secret ? 'secret' : 'roll', `🎲 ${who} rolou ${label}: ${r.text}`, { who, to: intent.secret ? 'dm' : undefined });
      events.push({ k: 'dice', to: intent.secret ? 'dm' : 'all', who, label: intent.secret ? `${label} (secreto)` : label, value: r.total, detail: r.text, faces: r.dice, mod: r.mod });
      return { ok: true, events };
    }

    // ------------------------------------------------------------ mestre
    case 'dm.setCanMove':
      s.canMove[intent.id] = intent.allowed;
      if (s.creatures[intent.id]) events.push({ k: 'toast', to: addressOf(s.creatures[intent.id]), text: intent.allowed ? 'O mestre liberou seu movimento.' : 'O mestre travou seu movimento.', tone: 'info' });
      return { ok: true, events };

    case 'dm.setCanMoveAll':
      // personagens dos jogadores e o que eles comandam (familiares, companheiros)
      for (const c of Object.values(s.creatures)) if (c.kind === 'pc' || c.ownerKey) s.canMove[c.id] = intent.allowed;
      events.push({ k: 'toast', to: 'all', text: intent.allowed ? 'Movimento liberado para todos.' : 'Movimento travado.', tone: 'info' });
      return { ok: true, events };

    case 'dm.startCombat':
      startCombat(s, intent.ids, events);
      return { ok: true, events };

    case 'dm.addToCombat': {
      const c = s.creatures[intent.id];
      if (!s.combat || !c) return fail('Sem combate.');
      if (s.combat.order.some((o) => o.creatureId === c.id)) return fail('Já está no combate.');
      joinCombat(s, c, events);
      return { ok: true, events };
    }

    case 'dm.nextTurn':
      nextTurn(s, events);
      return { ok: true, events };

    case 'dm.endCombat':
      s.combat = null;
      log(s, 'combat', 'Fim do combate.');
      events.push({ k: 'toast', to: 'all', text: 'Fim do combate', tone: 'info' });
      return { ok: true, events };

    case 'dm.spawn': {
      const sceneId = intent.sceneId ?? s.activeSceneId;
      const c = intent.monster ? monsterToCreature(intent.monster, sceneId, intent.x, intent.y) : creatureFromTemplate(intent.templateId, sceneId, intent.x, intent.y);
      s.creatures[c.id] = c;
      log(s, 'dm', `${c.name} (${c.className}) apareceu.`, { to: 'dm' });
      return { ok: true, events };
    }

    case 'dm.updateCreature': {
      const c = s.creatures[intent.id];
      if (!c) return fail('?');
      Object.assign(c, intent.patch);
      return { ok: true, events };
    }

    case 'dm.removeCreature': {
      const c = s.creatures[intent.id];
      if (!c) return { ok: true, events };
      leaveCombat(s, intent.id, events);
      delete s.creatures[intent.id];
      delete s.canMove[intent.id];
      // personagem de jogador: o jogador continua na sala e pode voltar pela ficha
      if (c.ownerKey) log(s, 'system', `O mestre retirou ${c.name} da mesa.`);
      return { ok: true, events };
    }

    case 'dm.giveItem': {
      const c = s.creatures[intent.id];
      if (!c || !ITEMS[intent.itemId]) return fail('?');
      const coin = coinsToPurse(ITEMS[intent.itemId], intent.qty ?? 1, c.gold);
      if (coin) {
        if (coin.error) return fail(coin.error);
        c.gold = coin.purse!;
        log(s, 'system', `${c.name} recebeu ${coin.got}.`);
        return { ok: true, events };
      }
      const q = intent.qty ?? 1;
      if (!Number.isInteger(q) || q < 1 || q > 99) return fail('Quantidade inválida (1 a 99).');
      const stack = STACKABLE.includes(ITEMS[intent.itemId].type);
      for (let k = 0; k < (stack ? 1 : q); k++) addToInventory(c, inst(intent.itemId, stack ? q : 1));
      log(s, 'system', `${c.name} recebeu ${q > 1 ? `${q} × ` : ''}${ITEMS[intent.itemId].name}.`);
      return { ok: true, events };
    }

    case 'dm.paint': {
      const sc = s.scenes[s.activeSceneId];
      const arr = sc.tiles.split('');
      for (const { x, y } of intent.cells) if (x >= 0 && y >= 0 && x < sc.w && y < sc.h) arr[y * sc.w + x] = intent.tile;
      sc.tiles = arr.join('');
      return { ok: true, events };
    }

    case 'dm.placeProp': {
      const sc = s.scenes[s.activeSceneId];
      sc.props = sc.props.filter((p) => !(p.x === intent.x && p.y === intent.y));
      sc.props.push({ id: newUid('p'), kind: intent.kind, x: intent.x, y: intent.y, rot: Math.random() * Math.PI * 2, scale: 0.85 + Math.random() * 0.3 });
      return { ok: true, events };
    }

    case 'dm.removeAt': {
      const sc = s.scenes[s.activeSceneId];
      sc.props = sc.props.filter((p) => !(p.x === intent.x && p.y === intent.y));
      for (const b of Object.values(s.containers)) if (b.sceneId === sc.id && b.x === intent.x && b.y === intent.y) delete s.containers[b.id];
      return { ok: true, events };
    }

    case 'dm.placeChest': {
      const id = newUid('b');
      const loot = ['potion_heal', 'ruby', 'coin_purse', 'ration', 'silver_ring', 'dagger', 'stew', 'map_scrap'];
      const items: ItemInstance[] = [];
      for (let i = 0; i < 2 + rnd(3); i++) items.push(inst(loot[rnd(loot.length) - 1]));
      s.containers[id] = { id, name: 'Baú', kind: 'chest', sceneId: s.activeSceneId, x: intent.x, y: intent.y, rot: 0, items, gold: rnd(30), open: false };
      return { ok: true, events };
    }

    case 'dm.addItemToContainer': {
      const b = s.containers[intent.container];
      if (!b || !ITEMS[intent.itemId]) return fail('?');
      const coin = coinsToPurse(ITEMS[intent.itemId], intent.qty ?? 1, b.gold);
      if (coin) {
        if (coin.error) return fail(coin.error);
        b.gold = coin.purse!;
        return { ok: true, events };
      }
      const q = intent.qty ?? 1;
      if (!Number.isInteger(q) || q < 1 || q > 99) return fail('Quantidade inválida (1 a 99).');
      const stack = STACKABLE.includes(ITEMS[intent.itemId].type);
      for (let k = 0; k < (stack ? 1 : q); k++) b.items.push(inst(intent.itemId, stack ? q : 1));
      return { ok: true, events };
    }

    case 'dm.setScene': {
      const sc = s.scenes[intent.sceneId];
      if (!sc) return fail('?');
      s.activeSceneId = sc.id;
      s.combat = null;
      if (intent.movePlayers) {
        const pcs = Object.values(s.creatures).filter((c) => c.kind === 'pc');
        const spots = [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0], [0, -1], [-1, -1], [2, 0], [0, 2]];
        pcs.forEach((c, i) => {
          const [dx, dy] = spots[i % spots.length];
          c.sceneId = sc.id; c.x = sc.spawn.x + dx; c.y = sc.spawn.y + dy;
        });
      }
      log(s, 'system', `Cena: ${sc.name}`);
      events.push({ k: 'toast', to: 'all', text: sc.name, tone: 'info' });
      return { ok: true, events };
    }

    case 'dm.newScene': {
      if (!['dungeon', 'day', 'night', 'dusk'].includes(intent.ambient)) return fail('Configuração de cenário inválida.');
      if (typeof intent.base !== 'string' || intent.base.length !== 1 || !' gdswb#'.includes(intent.base)) return fail('Terreno inválido.');
      const id = newUid('s');
      const w = Math.min(80, Math.max(8, intent.w)), h = Math.min(80, Math.max(8, intent.h));
      s.scenes[id] = { id, name: intent.name, w, h, tiles: intent.base.repeat(w * h), props: [], ambient: intent.ambient, weather: 'clear', spawn: { x: Math.floor(w / 2), y: Math.floor(h / 2) } };
      s.activeSceneId = id;
      s.combat = null;
      return { ok: true, events };
    }

    case 'dm.setWeather':
      s.scenes[s.activeSceneId].weather = intent.weather;
      return { ok: true, events };

    // ------------------------------------------------------------ horror gótico
    case 'dm.stress': {
      const names: string[] = [];
      for (const id of intent.ids) {
        const c = s.creatures[id];
        if (!c) continue;
        c.stress = Math.max(0, (c.stress ?? 0) + intent.delta);
        names.push(`${c.name} (${c.stress})`);
      }
      if (!names.length) return fail('Ninguém selecionado.');
      log(s, 'system', `${intent.delta > 0 ? '😰 Estresse sobe' : '😌 Estresse desce'}: ${names.join(', ')}.`);
      return { ok: true, events };
    }
    case 'dm.exhaustion': {
      const names: string[] = [];
      for (const id of intent.ids) {
        const c = s.creatures[id];
        if (!c) continue;
        c.exhaustion = Math.max(0, Math.min(6, (c.exhaustion ?? 0) + intent.delta));
        names.push(`${c.name} (${c.exhaustion})`);
      }
      if (!names.length) return fail('Ninguém selecionado.');
      log(s, 'system', `Exaustão: ${names.join(', ')}.`);
      return { ok: true, events };
    }
    case 'dm.fear': {
      const dc = intent.dc ?? 15;
      const res: string[] = [];
      for (const id of intent.ids) {
        const c = s.creatures[id];
        if (!c || c.dead) continue;
        if (c.effects?.some((e) => e.dread)) { res.push(`${c.name} é imune`); continue; }
        const b = saveBonus(c, 'wis') - stressPen(s, c), r = d20(), tot = r.value + b;
        if (tot < dc) addEffect(c, { spell: 'fear', name: 'Medo', by: c.id, cond: 'amedrontado', ttlOwnEnds: 1 });
        res.push(`${c.name} ${r.value}${fmtMod(b)} = ${tot} ${tot < dc ? '(amedrontado)' : '(resiste)'}`);
        events.push({ k: 'dice', to: addressOf(c) === 'dm' ? 'dm' : 'all', who: c.name, id: c.id, label: `Medo (Sabedoria CD ${dc})`, value: tot, detail: `d20 ${r.value} ${fmtMod(b)}`, faces: d20Faces(r), mod: b, vs: dc, vsLabel: 'CD', tone: tot < dc ? 'bad' : 'good' });
        if (r.value === 1) giftNat1(s, c, events);
      }
      if (!res.length) return fail('Ninguém selecionado.');
      log(s, 'combat', `😱 Teste de Medo (Sabedoria CD ${dc}; falhou = amedrontado até o fim do próximo turno): ${res.join('; ')}.`);
      return { ok: true, events };
    }
    case 'dm.mist': {
      const names: string[] = [];
      for (const id of intent.ids) {
        const c = s.creatures[id];
        if (!c) continue;
        c.inMist = intent.on;
        names.push(c.name);
      }
      if (!names.length) return fail('Ninguém selecionado.');
      log(s, 'system', intent.on ? `🌫 Na névoa: ${names.join(', ')}. No começo de cada turno, Constituição CD 20 ou exaustão.` : `🌫 Fora da névoa: ${names.join(', ')}.`);
      return { ok: true, events };
    }
    case 'dm.curse': {
      const c = s.creatures[intent.id];
      if (!c) return fail('Criatura não encontrada.');
      if (intent.curse) {
        (c.curses ??= []).push(intent.curse);
        log(s, 'secret', `[mestre] Maldição em ${c.name}: ${intent.curse.name} — ${intent.curse.burden}.`, { to: 'dm' });
        log(s, 'combat', `☠ ${c.name} foi amaldiçoado: ${intent.curse.name}.`);
      } else if (intent.remove !== undefined && c.curses?.[intent.remove]) {
        const [gone] = c.curses.splice(intent.remove, 1);
        log(s, 'combat', `✧ A maldição ${gone.name} deixa ${c.name}.`);
      }
      return { ok: true, events };
    }
    case 'carryAspect': {
      const c = s.creatures[intent.id];
      if (!c || !owns(s, ctx, c.id)) return fail('Inválido.');
      if (!canBearAspect(c)) return fail('Só o bárbaro do Guerreiro Totêmico de 6º nível tem o Aspecto da Besta.');
      c.bearAspect = intent.on || undefined;
      log(s, 'system', `${c.name} ${intent.on ? 'escolheu o Urso no Aspecto da Besta: capacidade de carga dobrada' : 'não usa o Aspecto do Urso'}.`);
      return { ok: true, events };
    }
    case 'dm.tarokka': {
      const cards = tarokkaReading();
      log(s, 'secret', `[mestre] 🂠 Leitura das cartas: ${cards.map((x) => `${x.pos}: ${x.card}`).join(' · ')}.`, { to: 'dm' });
      events.push({ k: 'toast', to: 'dm', text: 'Leitura das cartas no registro (só o mestre vê).', tone: 'info' });
      return { ok: true, events };
    }

    case 'light': {
      const c = s.creatures[intent.id];
      if (!c || !owns(s, ctx, c.id)) return fail('Criatura inválida.');
      if (c.dead) return fail(`${c.name} está morto.`);
      if (intent.source === null) {
        if (!c.light) return { ok: true, events };
        log(s, 'system', `${c.name} apaga ${LIGHT_SOURCES[c.light].name.toLowerCase()}.`);
        c.light = undefined;
        return { ok: true, events };
      }
      const src = LIGHT_SOURCES[intent.source];
      if (!src) return fail('Fonte de luz desconhecida.');
      if (src.item && item(c.equipment.mainHand)?.requiresFreeHands) return fail('Guarde a arma de duas mãos para segurar a luz.');
      if (!ctx.isDm && !lightOptions(c).includes(intent.source)) return fail(src.item ? `${c.name} não tem ${ITEMS[src.item]?.name ?? src.name}.` : `${c.name} não conhece o truque ${src.name}.`);
      c.light = intent.source;
      log(s, 'system', `${c.name} acende ${src.name.toLowerCase()}: luz plena em ${(src.bright * 0.3).toLocaleString('pt-BR')} m e penumbra por mais ${(src.dim * 0.3).toLocaleString('pt-BR')} m.`);
      return { ok: true, events };
    }

    case 'dm.setMoonlight':
      s.scenes[s.activeSceneId].moonlight = intent.on;
      log(s, 'system', intent.on ? 'Lua cheia: a noite fica em penumbra.' : 'A lua se esconde: a noite volta à escuridão.');
      return { ok: true, events };

    case 'dm.setAmbient':
      s.scenes[s.activeSceneId].ambient = intent.ambient;
      return { ok: true, events };

    case 'dm.setRules':
      s.rules = intent.rules;
      log(s, 'system', 'O mestre atualizou as regras da casa.');
      return { ok: true, events };

    case 'dm.resolveDecision': {
      const d = s.decisions.find((x) => x.id === intent.id);
      s.decisions = s.decisions.filter((x) => x.id !== intent.id);
      if (!d) return { ok: true, events };
      if (intent.action === 'combat') {
        const v = s.creatures[d.victimId];
        if (v) v.hostile = true;
        events.push({ k: 'combatPrompt', to: 'dm', ids: [d.thiefId, d.victimId] });
      } else log(s, 'secret', `[mestre] ${s.creatures[d.victimId]?.name ?? '?'} deixou passar.`, { to: 'dm' });
      return { ok: true, events };
    }

    case 'dm.heal': {
      const c = s.creatures[intent.id];
      if (!c) return fail('?');
      if (intent.amount < 0) {
        if (c.dead) return fail('Já está morto.');
        if (c.kind === 'pc' || c.ownerKey) log(s, 'system', `${c.name}: ${intent.amount} PV (${Math.max(0, c.hp + intent.amount)}/${c.maxHp}).`);
        else log(s, 'secret', `${c.name}: ${intent.amount} PV (${Math.max(0, c.hp + intent.amount)}/${c.maxHp}).`, { to: 'dm' });
        damage(s, c, -intent.amount, events, false); // aplica morte/inconsciência como num golpe
        return { ok: true, events };
      }
      const before = c.hp;
      c.hp = Math.min(c.maxHp, c.hp + intent.amount);
      if (c.hp > before) events.push({ k: 'heal', id: c.id, amount: c.hp - before });
      if (c.hp > 0) { c.conditions = c.conditions.filter((x) => x !== 'inconsciente' && x !== 'morto'); c.dead = false; delete c.deathSaves; }
      if (c.kind === 'pc' || c.ownerKey) log(s, 'system', `${c.name}: +${intent.amount} PV (${c.hp}/${c.maxHp}).`);
      else log(s, 'secret', `${c.name}: +${intent.amount} PV (${c.hp}/${c.maxHp}).`, { to: 'dm' });
      return { ok: true, events };
    }

    case 'dm.rest': {
      const names: string[] = [];
      for (const id of intent.ids) {
        const c = s.creatures[id];
        if (!c || c.dead) continue;
        names.push(c.name);
        const sc = c.spellcasting;
        if (sc?.pactUsed) sc.pactUsed = sc.pactUsed.map(() => 0);
        if (c.used) { c.used.secondWind = 0; c.used.nat1 = 0; if (c.used.channel) c.used.channel = 0; }
        if (c.attuning) finishAttune(s, c, events);
        if (intent.kind === 'long') {
          endConcentration(s, c, 'descanso');
          for (const e of [...(c.effects ?? [])]) dropEffect(c, e);
          c.hp = c.maxHp;
          c.tempHp = 0;
          c.tempBy = undefined;
          // exaustão: um nível a menos por descanso longo (a da névoa não sai enquanto estiver nela)
          if (c.exhaustion && !c.inMist) c.exhaustion--;
          c.conditions = c.conditions.filter((x) => x !== 'inconsciente');
          delete c.deathSaves;
          if (sc) sc.used = sc.used.map(() => 0);
          c.used = {};
        }
      }
      if (!names.length) return fail('Ninguém para descansar.');
      log(s, 'system', intent.kind === 'long'
        ? `🌙 Descanso longo: ${names.join(', ')} recuperam todos os PV, espaços de magia e habilidades.`
        : `☕ Descanso curto: ${names.join(', ')} recuperam Retomar o Fôlego e espaços de pacto.`);
      events.push({ k: 'toast', to: 'all', text: intent.kind === 'long' ? 'Descanso longo' : 'Descanso curto', tone: 'good' });
      return { ok: true, events };
    }

    case 'dm.assign': {
      const c = s.creatures[intent.id];
      if (!c) return fail('?');
      c.ownerKey = intent.ownerKey ?? undefined;
      return { ok: true, events };
    }
  }
  return fail('Ação desconhecida.');
}

/** Filtra o registro para um jogador (esconde segredos do mestre). */
export function visibleLog(s: GameState, isDm: boolean, playerKey: string) {
  return s.log.filter((l) => !l.to || (isDm && l.to === 'dm') || l.to === playerKey);
}
