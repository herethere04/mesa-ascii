import { advanceOrder, acSecret, dying, canAct, channelUses, controlUndead, dreadAspect, dreadAspectRetry, fearCloser, fearSources, flanking, initiative, rangedCrowded, tickEffects } from '../rust/combat';
import { applyAttack } from './ataque';
import { applyDm, forDm } from './dmActions';
import { controllerKey, takeControl } from './controle';
import { applyAbility } from '../rust/ability';
import { applyAction } from '../rust/actions';
import { applyGear } from '../rust/gear';
import { fixtureAt, setLights } from './luzes';
import { atHand, boxAt, boxCell, boxOf, hasKey, hasTools, keepBox, LOCK_DC, pickLock, quickHands } from './moveis';
import { applyCampaign } from '../rust/campaign';
import { advantage, core, numbers } from '../rust/core';
import { attackStance, immobile, martialDie, saveDie, strikeResult } from '../rust/stance';
import type { Ability, AttackKey, Combatant, CombatState, Creature, Effect, GameState, Intent, ItemInstance, LogEntry, Rules, SceneData, Slot } from './types';
import { canBearAspect, loadOf } from './carga';
import { ITEMS, inst, item, newUid, SLOT_LABEL } from './items';
import { clumsy, dualWielder, SIMPLE_RANGED, SIMPLE_WEAPONS, weaponProficient } from './armas';
import { d20, fmtMod, rnd, roll, type Crit } from './dice';
import { armorClass, mod, passivePerception, saveBonus, SKILL_ABILITY, skillBonus } from './templates';
import { AUTO, auraSave, auraWard, autoOn, effect, attuned, chose, feat, initiativeEdge, isSmall, leftOf, lv, passiveImmune, passiveResist, passiveSpeed, POLEARMS, powerName, saveEdge, standFlags, useUp, wearing, type Threat } from './poderes';
import { lastStand, powerReady, rageDc, STAND, worthRetry } from '../rust/powers';
import { afterCast, applyPower, countered, guard, harmAfterSave, hitDie, push, shieldUp, skillRoll, soften, thorns, turnEnd, turnStart } from './usarPoder';
import { away, castBlocked, damageBonus, DISEASE, divineWord, empower, FORMS, healBonus, HEALS_COND, maxOfDice, META, metaPrice, potentCantrip, PRISM, reachOf, spared, spellFx, spellOptions, SUSTAIN, sustained, VOLUNTARY } from './conjurar';
import { BUILTIN_MONSTERS } from './dnd/bestiario';
import { areaUpkeep, crossZones, dropConcentration, driftZones, openZone, zoneClock, zoneTurn } from './area';
import { callCreatures, dismiss, joinSummons, summon, SUMMONS, takeGone, transform } from './invocar';
import { shielded, silenced, zoneCells, ZONES, zonesAt } from './zonas';
import { blockGrid, dist, isWalkableTile, pathTo, reachable, tileAt } from './grid';
import { splitDamage } from './dnd/monstros';
import { rangedField, canSee, lineOfSight, sightRange, LIGHT_SOURCES, lightGrid, lightOptions, SEEN_FULL, visionGrid } from './vision';
import { SPELL } from './dnd/dados';
import { abilityScore, activeWorn, attuneBlock, bears, instantAttune, ATTUNE_MS, carried, isAttuned, magicActive } from './sintonia';
import { DARK_GIFT, DOMAIN_BLOCKED, REVIVAL_SPELLS, touchDice } from './dnd/ravenloft';
import { boardLevel, checkmateReady, checkmateVictims, checkmateWait, leapCells, pieceLeap, PIECES, promoCost, promotionOf, sorceryLeft } from './tabuleiro';
import {
  AFTER, areaVictims, BUFFS, castingStats, castTime, classLevel, classLevels, healAddsMod, maxTargets, slotChoices, spellArea, spellDamage,
  spellFriendly, spellHeal, spellKind, spellRange, spellTtl, targetMode, EFFECTS, targetsDead, isTouch, RIDERS, riderDamage, SPARES_ALLIES,
  spellRays, weaponBoost, wrongTarget,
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
  /** O mestre levou a criatura para (x, y): aparece lá, sem andar. */
  | { k: 'warp'; id: string; x: number; y: number }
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

export const d20Faces = (r: { value: number; rolls: number[] }): DieFace[] => {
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

export function log(s: GameState, kind: LogEntry['kind'], text: string, extra: Partial<LogEntry> = {}) {
  s.log.push({ id: s.nextLogId++, t: Date.now(), kind, text, ...extra });
  if (s.log.length > MAX_LOG) s.log.splice(0, s.log.length - MAX_LOG);
}

/** Deslocamento que ainda resta no turno (em pés), contando a Disparada. */
/** Deslocamento com os efeitos (Cavalo +3 m, Rainha +4,5 m); Imobilização zera. */
/** Carga (Livro do Jogador): acima da capacidade anda 1,5 m; na variante, sobrecarga −3 m e pesada −6 m. */
export const speedOf = (c: Creature, rules?: Partial<Rules>) => {
  if (core) {
    const load = loadOf(c, rules?.encumbrance ?? 'basic');
    const bonus = (c.effects ?? []).reduce((n, e) => n + (e.speed ?? 0), 0);
    return core.speed(c.speed + passiveSpeed(c), bonus, !!c.effects?.some(e => e.stuck) || immobile(c), c.exhaustion ?? 0,
      c.conditions.includes('lento'), load === 'over' ? 3 : load === 'heavy' ? 2 : load === 'light' ? 1 : 0);
  }
  if (c.effects?.some((e) => e.stuck) || immobile(c) || (c.exhaustion ?? 0) >= 5) return 0;
  let v = c.speed + passiveSpeed(c) + (c.effects ?? []).reduce((n, e) => n + (e.speed ?? 0), 0);
  const load = loadOf(c, rules?.encumbrance ?? 'basic');
  if (load === 'over') return Math.min(v, 5);
  if (load === 'light') v -= 10;
  if (load === 'heavy') v -= 20;
  v = Math.max(0, v);
  return (c.exhaustion ?? 0) >= 2 || c.conditions.includes('lento') ? Math.floor(v / 10) * 5 : v;
};
/** Levantar-se custa metade do deslocamento (em pés). */
const riseCost = (c: Creature, rules?: Partial<Rules>) => (c.conditions.includes('caído') ? feat(c, 'athlete') ? 5 : Math.floor(speedOf(c, rules) / 2) : 0);
export const moveLeft = (cb: CombatState, c: Creature, rules?: Partial<Rules>) => Math.max(0, speedOf(c, rules) + (cb.dashFeet ?? 0) - cb.movedSquares - riseCost(c, rules));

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

/** Tira as condições e os efeitos que as causavam; devolve as que havia. */
export function cure(s: GameState, t: Creature, list: string[]): string[] {
  const had = t.conditions.filter((x) => list.includes(x));
  for (const e of (t.effects ?? []).filter((e) => e.cond && list.includes(e.cond))) { dropEffect(t, e); settleConcentration(s, e.by, e.spell); }
  t.conditions = t.conditions.filter((x) => !list.includes(x));
  return had;
}

/** Tira um efeito da criatura (e a condição que ele mostrava). */
export function dropEffect(t: Creature, e: Effect) {
  if (!t.effects?.includes(e)) return;
  t.effects = t.effects.filter((x) => x !== e);
  if (t.form?.spell === e.spell) leaveForm(t);
  if (e.frenzy) t.exhaustion = Math.min(6, (t.exhaustion ?? 0) + 1); // o frenesi cobra no fim
  if (e.control) t.hostile = !!e.wasHostile;
  if (e.cond && !t.effects.some((x) => x.cond === e.cond)) t.conditions = t.conditions.filter((x) => x !== e.cond);
  // Ajuda de mesas antigas, que ainda subia os PV máximos
  if (e.hp) { t.maxHp -= e.hp; t.hp = Math.min(t.hp, t.maxHp); }
  // os PV extras que vieram deste efeito acabam com ele
  if (t.tempBy && t.tempBy === e.spell) { t.tempHp = 0; t.tempBy = undefined; }
  // fora do combate não há turnos para contar a letargia
  if (e.spell === 'haste' && !t.dead && table?.combat?.order.some((o) => o.creatureId === t.id)) addEffect(t, { spell: 'haste_crash', name: 'Letargia da Velocidade', by: t.id, cond: 'letárgico', ttlOwnEnds: table && isTurnOf(table, t.id) ? 2 : 1 });
}

/** Volta à forma normal: os números e a aparência guardados na transformação. */
function leaveForm(t: Creature) {
  const saved = t.form!.saved;
  t.form = undefined;
  Object.assign(t, saved);
  t.maxHp += feastHp(t);
  t.hp = Math.min(t.hp, t.maxHp);
}
/** PV máximos que os efeitos ativos dão ou tiram (Banquete de Heróis, Dano). */
export const feastHp = (t: Creature) => (t.effects ?? []).reduce((n, e) => n + (e.hp ?? 0), 0);

/** PV temporários não se somam: fica o maior. `by` liga os PV ao efeito que os deu (somem com ele). */
export function giveTemp(t: Creature, v: number, by?: string): boolean {
  if (v <= (t.tempHp ?? 0)) return false;
  t.tempHp = v;
  t.tempBy = by;
  return true;
}

/** Condições das magias que contam como outra na imunidade do bloco de estatísticas. */
const SAME_AS: Record<string, string> = { 'caído (rindo)': 'caído', hipnotizado: 'enfeitiçado', dançando: 'enfeitiçado' };
/** Proteções contra criaturas de outros planos. */
const WARDS = ['protection_from_evil_and_good', 'dispel_evil_and_good'], OUTSIDER = /aberraç|celestia|corruptor|ínfero|elementa|fada|morto-vivo/i;
// Mesa da ação em andamento: as auras (imunidade a medo, resistência a magia) dependem de quem está por perto.
let table: GameState | undefined;
/** O que protege `t` deste atacante (Proteção contra o Bem e o Mal; Ícone do Suplicante, só contra ínferos e mortos-vivos). */
function holyWard(t: Creature, by: Creature): string | undefined {
  if (!OUTSIDER.test(typeOf(by))) return undefined;
  const fx = t.effects?.find((e) => WARDS.includes(e.spell));
  if (fx) return fx.name;
  if (!isUndead(by) && !isFiend(by)) return undefined;
  return Object.values(table?.creatures ?? {}).some((o) => o.sceneId === t.sceneId && !o.dead && dist(o.x, o.y, t.x, t.y) <= 6 && bears(o, 'supplicant_icon')) ? 'Ícone de Prata do Suplicante' : undefined;
}
export const immuneTo = (t: Creature, cond: string) => !!t.stat?.condImmune?.includes(SAME_AS[cond] ?? cond) || passiveImmune(table, t, SAME_AS[cond] ?? cond)
  || (cond === 'amedrontado' && !!t.effects?.some((e) => e.dread || e.spell === 'heroism'));

/** Aplica o efeito; devolve false se a criatura é imune à condição dele. */
export function addEffect(t: Creature, e: Effect): boolean {
  if (e.cond && immuneTo(t, e.cond)) return false;
  const foe = table?.creatures[e.by];
  if (foe && (e.cond === 'enfeitiçado' || e.cond === 'amedrontado') && holyWard(t, foe)) return false;
  // a mesma magia não se acumula: troca pela nova
  for (const old of (t.effects ?? []).filter((x) => x.spell === e.spell)) dropEffect(t, old);
  if (e.spell === 'haste') for (const old of (t.effects ?? []).filter((x) => x.spell === 'haste_crash')) dropEffect(t, old);
  (t.effects ??= []).push(e);
  if (e.cond && !t.conditions.includes(e.cond)) t.conditions.push(e.cond);
  // PV máximos a mais também curam; a menos, só limitam
  if (e.hp) { t.maxHp += e.hp; t.hp = Math.min(t.maxHp, t.hp + Math.max(0, e.hp)); }
  return true;
}

/** Fim da concentração: some tudo o que dependia dela. */
export function endConcentration(s: GameState, caster: Creature, why: string) {
  const id = caster.concentration;
  if (!id) return;
  caster.concentration = undefined;
  caster.concEnds = undefined;
  for (const o of Object.values(s.creatures)) for (const e of [...(o.effects ?? [])]) if (e.by === caster.id && e.conc) dropEffect(o, e);
  dropConcentration(s, caster);
  log(s, 'combat', `${caster.name} perdeu a concentração em ${SPELL[id]?.name ?? powerName(id) ?? id} (${why}).`);
}

/** O efeito já aconteceu ou acabou: se nada mais depende da concentração, ela termina em silêncio. */
export function settleConcentration(s: GameState, by: string, spell: string) {
  const c = s.creatures[by];
  if (c?.concentration !== spell || s.zones?.some((z) => z.by === by && z.conc)
    || Object.values(s.creatures).some((o) => (o.summon?.by === by && o.summon.conc) || o.effects?.some((e) => e.by === by && e.conc))) return;
  c.concentration = undefined;
  c.concEnds = undefined;
}

export const AB_NAME: Record<Ability, string> = { str: 'For', dex: 'Des', con: 'Con', int: 'Int', wis: 'Sab', cha: 'Car' };

/** Prodígio: o próximo d20 da criatura sai com o valor guardado. */
function takeOmen(c: Creature): { value: number; rolls: number[] } | null {
  const e = c.effects?.find((x) => x.fixed);
  if (!e) return null;
  dropEffect(c, e);
  return { value: e.fixed!, rolls: [e.fixed!] };
}
const again = (r: { rolls: number[] }) => { const value = rnd(20); return { value, rolls: [...r.rolls, value] }; };

/** Teste de resistência com condições, Bênção/Perdição, auras, talentos e estresse. Com `label`, os dados aparecem na tela. */
export function rollSave(s: GameState, t: Creature, ab: Ability, dc: number, events: GameEvent[], label = '', help = false, o: Threat = {}) {
  const edge = saveEdge(t, ab, o);
  // Esquivar e Velocidade: vantagem em Destreza; Aura Sagrada: em tudo
  help ||= !!edge || !!t.effects?.some((e) => e.spell === 'holy_aura' || (ab === 'dex' && (e.spell === 'haste' || (e.spell === 'dodge' && canAct(t)))));
  const hinder = !!o.hinder || ((ab === 'str' || ab === 'dex') && clumsy(t)) || !!t.effects?.some((e) => e.saveDis === 'all' || e.saveDisOn === ab || (e.saveDis && o.magic && e.by === o.by?.id && (e.spell !== 'corona' || o.type === 'fogo' || o.type === 'radiante')));
  const tide = t.effects?.find((e) => e.spell === 'tides');
  if (tide) { dropEffect(t, tide); help = true; }
  const die = saveDie(t, ab, help, hinder), auto = die.auto;
  let r = takeOmen(t) ?? die.r;
  if (r.value === 1 && t.raceId === 'halfling') r = again(r);
  const b = saveBonus(t, ab) - stressPen(s, t) + auraSave(s, t) + (ab === 'dex' && o.single && feat(t, 'shield_master') && canAct(t) ? item(t.equipment.offHand)?.armor?.base ?? 0 : 0)
    + (t.effects ?? []).reduce((n, e) => n + (e.saveUp ?? 0), 0);
  const bl = blessRoll(t), notes: string[] = [];
  let plus = 0;
  const total = () => r.value + b + bl.v + plus;
  if (!auto && total() < dc) {
    // inspiração e orientações guardadas, depois as segundas chances que ainda podem virar o resultado
    const e = t.effects?.find((x) => x.boost && x.boostFor !== 'check' && total() + x.boost >= dc);
    if (e) { const v = rnd(e.boost!); plus += v; notes.push(`${e.name} +${v}`); dropEffect(t, e); settleConcentration(s, e.by, e.spell); }
    if (total() < dc && total() + 10 >= dc && autoOn(t, 'fiendLuck') && leftOf(t, 'fiendLuck')) { const v = rnd(10); useUp(t, 'fiendLuck'); plus += v; notes.push(`Sorte do Próprio Obscuro +${v}`); }
    for (const [id, res] of [['indomitable', 'indomitable'], ['diamond', 'ki'], ['lucky', 'lucky']]) {
      if (total() >= dc || !autoOn(t, id) || !leftOf(t, res) || !worthRetry(b + bl.v + plus, dc)) continue;
      useUp(t, res);
      r = again(r);
      notes.push(AUTO.find((x) => x.id === id)!.name);
    }
  }
  if (!auto && total() < dc && autoOn(t, 'symbiosis') && leftOf(t, 'symbiosis') && total() + hitDie(t) >= dc) {
    const v = rnd(hitDie(t));
    useUp(t, 'hitDice');
    plus += v;
    if (total() >= dc) useUp(t, 'symbiosis');
    notes.push(`Simbiose Sustentada +${v}`);
  }
  const value = total();
  let ok = !auto && value >= dc;
  if (!ok && autoOn(t, 'legend') && leftOf(t, 'legend')) { useUp(t, 'legend'); ok = true; notes.push(`Resistência Lendária: passa (restam ${leftOf(t, 'legend')})`); }
  if (r.value === 1) giftNat1(s, t, events);
  const note = (auto ? ' (falha automática)' : r.rolls.length > 1 ? ` (${help ? `vantagem${edge ? `, ${edge}` : ''}` : 'desvantagem'}: ${r.rolls.join('/')})` : '') + (notes.length ? ` (${notes.join('; ')})` : '');
  if (label) events.push({
    k: 'dice', to: 'all', who: t.name, id: t.id, label, value, detail: `d20 ${r.value} ${fmtMod(b)} vs CD ${dc}${bl.txt}${note}`,
    tone: ok ? 'good' : 'bad', faces: d20Faces(r), mod: b + bl.v + plus, vs: dc, vsLabel: 'CD', outcome: ok ? 'pass' : 'fail',
  });
  return { ok, text: `${r.value}${fmtMod(b)}${bl.txt} = ${value}${note}`, natural: r.value, value, r };
}

/** Resistência à Magia (característica de monstro): vantagem contra magias. */
export const magicResistant = (t: Creature) => !!t.stat?.traits?.some((x) => /^Resistência (à Magia|Mágica)/i.test(x.name));

/** Resistência, imunidade e vulnerabilidade do bloco de estatísticas: tipos simples ("fogo") ou
 *  "contundente, perfurante e cortante de ataques não mágicos (que não sejam de prata)". */
/** Soma dos dados de um dano (para o palco mostrar o bônus que não é dado). */
export const faceSum = (f: { value: number; dropped?: boolean }[]) => f.reduce((t, x) => t + (x.dropped ? 0 : x.value), 0);
/** Soma dos dados cheios do crítico "máximo + rolagem" (o máximo de cada dado rolado). */
export const topSum = (f: { sides: number; dropped?: boolean }[], cm: Crit) => (cm === 'max' ? f.reduce((t, x) => t + (x.dropped ? 0 : x.sides), 0) : 0);
/** Tira os parênteses da nota de dano: " (resistente: metade)" → "resistente: metade". */
export const why = (note: string) => note.replace(/^\s*\(|\)\s*$/g, '').replace(/\)\s*\(/g, '; ').trim();

export function adjustDamage(t: Creature, amount: number, type: string, magical = true, silvered = false, o: { spell?: boolean; by?: Creature } = {}): [number, string] {
  const key = type.toLowerCase();
  const plate = !magical && amount > 0 && feat(t, 'heavy_armor_master') && wearing(t) === 'heavy' && ['contundente', 'perfurante', 'cortante'].includes(key);
  if (plate) amount = Math.max(0, amount - 3);
  const [n, note] = resistDamage(t, amount, key, magical, silvered, o);
  return [n, `${plate ? ' (Maestria em Armadura Pesada: −3)' : ''}${note}`];
}

/** Tipos que o talento Adepto Elemental atravessa. */
const ELEMENTS = ['ácido', 'elétrico', 'fogo', 'frio', 'trovejante'];
function resistDamage(t: Creature, amount: number, key: string, magical: boolean, silvered: boolean, o: { spell?: boolean; by?: Creature }): [number, string] {
  const has = (list?: string[]) => !!key && !!list?.some((x) => {
    const k = x.trim().toLowerCase();
    return k === key || (!magical && k.includes('não mágicos') && k.includes(key) && !(silvered && k.includes('prata')));
  });
  const shell = !!key && t.effects?.find((e) => e.proof?.includes(key));
  if (shell) return [0, ` (imune por ${shell.name})`];
  const immune = has(t.stat?.immune), resist = has(t.stat?.resist);
  const weak = has(t.stat?.vulnerable) || !!t.effects?.some((e) => e.weak), innate = has(t.resist);
  const fx = !(immune || resist || weak || innate) && t.effects?.find(e => has(e.resist));
  const worn = !(immune || resist || weak || innate || fx) && activeWorn(t).find(d => has(d.resist));
  const own = passiveResist(t, key, magical);
  if (own === 'imune') return [0, ' (imune)'];
  const pierce = !!o.spell && !!o.by && feat(o.by, 'elemental_adept') && ELEMENTS.includes(key) && chose(o.by, ELEMENTS.map((x) => `Adepto: ${x}`), `Adepto: ${key}`) && !immune && !weak;
  const deadly = key === 'necrótico' && o.by?.darkGift === 'touch_of_death' && table?.rules.banTouchOfDeath === false && !immune && !weak;
  const source = pierce || deadly ? 0 : core?.defense
    ? core.defense(immune,resist,weak,innate,!!fx,!!worn)
    : immune ? 1 : resist ? 2 : weak ? 3 : innate ? 2 : fx ? 4 : worn ? 5 : 0;
  if (!source && !pierce && !deadly) {
    const shield = own ? 'resistente' : o.spell && lv(t, 'wizard', 'abjuration') >= 14 ? 'Resistência à Magia' : o.spell && table && auraWard(table, t) ? 'Aura de Vigilância' : '';
    if (shield) return [Math.floor(amount / 2), ` (${shield}: metade)`];
  }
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
export const stressPen = (s: GameState, c: Creature) => (s.rules.stress !== false ? c.stress ?? 0 : 0);

export const isUndead = (t: Creature) => /morto-vivo/i.test(t.stat?.type ?? '');
/** Fala o tipo da criatura (sem bloco, humanoide). */
export const typeOf = (t: Creature) => (t.stat?.type ?? t.creatureType ?? 'humanoide').toLowerCase();
/** Combate com Armas Grandes: os dados que caíram 1 ou 2 rolam de novo uma vez (decidido no Rust). */
/** Como o crítico rola o dano: máximo dos dados + rolagem normal (padrão) ou dados em dobro (regra da casa). */
export const critMode = (s: GameState, crit: boolean): Crit => (!crit ? false : s.rules.crit === 'double' ? 'double' : 'max');

export const isFiend = (t: Creature) => /corruptor|ínfero|infero|demônio|diabo/i.test(t.stat?.type ?? '');
export const isConstruct = (t: Creature) => /constructo/i.test(t.stat?.type ?? '');

/** Dom Sombrio: um 1 natural dispara a tabela do dom (uma vez até um descanso). */
export function giftNat1(s: GameState, c: Creature, events: GameEvent[]) {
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
export function spend(s: GameState, ctx: Ctx, c: Creature, what: 'action' | 'bonus'): string | null {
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

export const owns = (s: GameState, ctx: Ctx, id: string) => {
  const c = s.creatures[id];
  const key = c ? controllerKey(s, c) : undefined;
  return !!c && (ctx.isDm || (!!key && key === ctx.playerKey));
};

export const isTurnOf = (s: GameState, id: string) => !!s.combat && currentCombatant(s)?.id === id;

/** Para quem mandar mensagens privadas de uma criatura (dono ou mestre). */
export const addressOf = (c: Creature) => (c.ownerKey ? c.ownerKey : 'dm');

/**
 * Arma usada por este ataque. Criatura do bestiário ataca pelo bloco, a não ser que segure uma arma que o bloco não
 * traz (equipada no inventário, até no meio do combate): essa entra com os números dela e os atributos da criatura.
 */
export function heldWeapon(c: Creature, key: AttackKey): ItemInstance | null | undefined {
  if (typeof key === 'number' || key === 'bite' || key === 'fist') return undefined;
  const slot = key === 'off' ? 'offHand' : 'mainHand', it = c.equipment[slot], d = item(it);
  if (!c.stat?.attacks.length) return it;
  const weapon = d?.type === 'weapon', natural = d?.look?.shape === 'none', name = d?.name.toLowerCase() ?? '';
  const listed = c.stat.equip?.[slot] === it?.itemId || c.stat.attacks.some((a) => a.name.toLowerCase().startsWith(name));
  return (core?.held_attack ? core.held_attack(weapon, natural, !!c.form, listed) : weapon && !natural && !c.form && !listed) ? it : undefined;
}
/** O ataque sai do bloco de estatísticas (e não da arma na mão)? */
export const fromBlock = (c: Creature, key: AttackKey) => !!c.stat?.attacks.length && !heldWeapon(c, key);

/** Ataques disponíveis: a arma empunhada e, nas criaturas do bestiário, os do bloco de estatísticas. */
export function attackOptions(c: Creature): { key: AttackKey; info: ReturnType<typeof attackInfo> }[] {
  const out: { key: AttackKey; info: ReturnType<typeof attackInfo> }[] = fromBlock(c, 'main') ? [] : [{ key: 'main', info: attackInfo(c, 'main') }];
  // arma de arremesso na mão direita (adaga, machadinha, lança): também dá para jogar
  if (out.length && item(c.equipment.mainHand)?.props?.includes('thrown')) out.push({ key: 'thrown', info: attackInfo(c, 'thrown') });
  if (c.stat?.attacks.length) return [...out, ...c.stat.attacks.map((_, i) => ({ key: i, info: attackInfo(c, i) }))];
  // monge armado também pode golpear desarmado
  if (classLevel(c, 'monk') && c.equipment.mainHand) out.push({ key: 'fist', info: attackInfo(c, 'fist') });
  if (c.raceId === 'dhampir') out.push({ key: 'bite', info: attackInfo(c, 'bite') });
  return out;
}

export function attackInfo(c: Creature, hand: AttackKey = 'main') {
  // criatura do bestiário: usa os números do bloco de estatísticas, menos com uma arma que ele não traz
  const sa = c.stat && fromBlock(c, hand) ? c.stat.attacks[typeof hand === 'number' ? hand : 0] ?? c.stat.attacks[0] : undefined;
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
  const thrown = hand === 'thrown', fist = hand === 'fist', butt = hand === 'butt';
  if (thrown || butt) hand = 'main';
  const wi = fist ? undefined : hand === 'main' ? c.equipment.mainHand : c.equipment.offHand;
  const w = item(wi);
  const isWeapon = w && w.type === 'weapon';
  const props = (isWeapon && w.props) || [];
  const ranged = props.includes('ranged');
  const str = mod(abilityScore(c, 'str')), dex = mod(abilityScore(c, 'dex'));
  // Artes Marciais: sem armadura nem escudo, golpe desarmado e armas de monge usam Destreza e o dado do monge
  const armor = item(c.equipment.chest)?.armor, id = wi?.itemId ?? '';
  const monkWeapon = !isWeapon || id === 'shortsword' || (SIMPLE_WEAPONS.includes(id) && !SIMPLE_RANGED.includes(id) && !props.includes('twoHanded') && !props.includes('heavy'));
  const monk = !ranged && monkWeapon && !armor && item(c.equipment.offHand)?.armor?.kind !== 'shield' ? martialDie(classLevel(c, 'monk')) : 0;
  // Bordão Místico: d8 e o atributo de conjuração na clava ou no bordão
  const staff = (id === 'club' || id === 'quarterstaff') && !thrown && c.spellcasting && c.effects?.some((e) => e.spell === 'shillelagh');
  const abil = Math.max(ranged ? dex : props.includes('finesse') || monk ? Math.max(str, dex) : str,
    staff ? mod(abilityScore(c, castingStats(c, SPELL.shillelagh).ability as Ability)) : -5);
  // versátil com as duas mãos: o dado sobe um tamanho; Especialista em Briga: desarmado 1d4; ponta da haste 1d4
  const twoHands = twoHanded(c, hand, thrown);
  const base = butt ? '1d4' : ((isWeapon && w.damage) || (feat(c, 'tavern_brawler') ? '1d4' : '1')).replace(/^1d(\d+)/, (d, n) => (twoHands ? `1d${+n + 2}` : d)), side = +(base.match(/^1d(\d+)$/)?.[1] ?? (base === '1' ? 1 : 99));
  // Alterar-se: garras e presas mágicas
  const claws = !isWeapon && c.conditions.includes('garras') ? 1 : 0;
  const die = Math.max(monk, staff ? 8 : 0, claws * 6);
  const damage = die > side ? `1d${die}` : base;
  const reach = props.includes('reach') ? 2 : 1;
  // Presas da Serpente de Fogo: +3 m e fogo nos golpes desarmados
  const fangs = !isWeapon && effect(c, 'fireFangs') ? 2 : 0;
  // Estilos de Luta: Arquearia (+2 para acertar à distância) e Duelismo (+2 de dano com uma arma só)
  const other = item(hand === 'main' ? c.equipment.offHand : c.equipment.mainHand);
  const archery = ranged && c.styles?.includes('Arquearia') ? 2 : 0;
  const duel = isWeapon && !ranged && !thrown && !props.includes('twoHanded') && other?.type !== 'weapon' && c.styles?.includes('Duelismo') ? 2 : 0;
  // sem proficiência com a arma, o ataque não soma o bônus de proficiência
  const pb = isWeapon && !weaponProficient(c, (hand === 'main' ? c.equipment.mainHand : c.equipment.offHand)?.itemId) ? 0 : c.prof;
  const magic = isWeapon ? Math.max(magicActive(c, wi) ? w.bonus ?? 0 : 0, weaponBoost(c)) : claws;
  // Arma Sagrada: o Carisma no acerto
  const aim = isWeapon ? (c.effects ?? []).reduce((n, e) => n + (e.toHit ?? 0), 0) : 0;
  if (thrown && isWeapon) {
    // arremesso: ataque à distância com o mesmo atributo do corpo a corpo (6/18 m na adaga e na machadinha)
    const near = w.range ?? 4;
    return {
      name: `${w.name} (arremesso)`, toHit: abil + pb + magic + aim, damage, dmgMod: abil + magic, damageType: w.damageAs ?? w.damageType ?? '',
      ranged: true, range: near, longRange: near, extra: undefined as string | undefined,
    };
  }
  return {
    name: butt ? `${w?.name} (ponta)` : isWeapon ? w.name : c.darkGift === 'touch_of_death' ? 'Toque Mortal' : 'Desarmado',
    toHit: abil + pb + archery + magic + aim,
    damage,
    dmgMod: abil + duel + magic,
    damageType: isWeapon && !butt ? w.damageAs ?? w.damageType ?? '' : fangs ? 'fogo' : 'contundente',
    ranged,
    range: ranged ? w!.range ?? 16 : reach + fangs,
    longRange: ranged ? w!.range ?? 16 : reach + fangs,
    // Dom Sombrio Toque da Morte: o desarmado causa necrótico extra
    extra: (!isWeapon && c.darkGift === 'touch_of_death' ? `+${touchDice(c.level)} de necrótico` : undefined) as string | undefined,
  };
}

/** Arma versátil empunhada com as duas mãos (a outra está vazia). */
export function twoHanded(c: Creature, hand: AttackKey, thrown = false) {
  return hand === 'main' && !thrown && !c.equipment.offHand && !!item(c.equipment.mainHand)?.props?.includes('versatile');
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

export function initEvent(c: Creature, o: Combatant): GameEvent {
  const m = mod(abilityScore(c, 'dex')) + initiativeEdge(c).bonus;
  return { k: 'dice', to: 'all', who: c.name, id: c.id, label: 'Iniciativa', value: o.initiative, detail: `d20 ${o.roll} ${fmtMod(m)}`, faces: [{ sides: 20, value: o.roll }], mod: m, group: 'init' };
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

/** d20 da iniciativa no caminho em TS (os dois dados da vantagem saem do mesmo sorteio, como no Rust). */
function rollInit(c: Creature) {
  if (!initiativeEdge(c).adv) return rnd(20);
  const r = rnd(400) - 1;
  return Math.max(r % 20, Math.floor(r / 20)) + 1;
}

export function legacyInitiative(s: GameState, alive: Creature[]) {
  const groupRolls = new Map<string, number>();
  const order: Combatant[] = alive.map((c) => {
    let r: number;
    const gk = c.kind === 'npc' && s.rules.groupNpcInitiative && c.templateId ? c.templateId : '';
    if (gk && groupRolls.has(gk)) r = groupRolls.get(gk)!;
    else {
      r = rollInit(c);
      if (gk) groupRolls.set(gk, r);
    }
    const init = r + mod(abilityScore(c, 'dex')) + initiativeEdge(c).bonus;
    return { creatureId: c.id, initiative: init, roll: r };
  });
  sortOrder(s, order);
  const first = order.findIndex(o => !s.creatures[o.creatureId].conditions.includes('inconsciente') || dying(s.creatures[o.creatureId]));
  return {order,turn:Math.max(0,first)};
}

export function announceTurn(s: GameState, events: GameEvent[]) {
  const c = currentCombatant(s);
  if (!c) return;
  log(s, 'combat', `Rodada ${s.combat!.round} — vez de ${c.name}`);
  events.push({ k: 'turn', id: c.id, name: c.name, round: s.combat!.round });
}

/** `removed`: quem estava na vez saiu da ordem; o anterior já encerrou o próprio turno. */
export function nextTurn(s: GameState, events: GameEvent[], removed = false) {
  const cb = s.combat;
  if (!cb) return;
  // Parar o Tempo: os próximos turnos são todos de quem conjurou
  const me = removed ? null : currentCombatant(s), stopped = me && !me.dead ? effect(me, 'time_stop') : undefined;
  if (stopped?.left) {
    log(s, 'combat', `O tempo segue parado: mais ${stopped.left} turno${stopped.left > 1 ? 's' : ''} de ${me!.name}.`);
    if (!--stopped.left) dropEffect(me!, stopped);
    Object.assign(cb, { movedSquares: 0, actionUsed: false, bonusUsed: false, attacksLeft: 0, lightAttack: false, dashFeet: 0, bonusSpell: false, leveledSpell: false, disengaged: false, attacksMade: 0, firstHitDone: false, did: undefined });
    events.push({ k: 'turn', id: me!.id, name: me!.name, round: cb.round });
    return;
  }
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
  beginTurn(s,cb,events,removed ? undefined : curId);
}

function advanceCombat(s: GameState, cb: CombatState, events: GameEvent[], remove: number) {
  const result = advanceOrder(s,cb,remove);
  if (result.end) {
    log(s,'combat','Fim do combate (ninguém restou).');
    if (remove >= 0 && cb.order.length === 1) events.push({ k:'toast', to:'all', text:'Fim do combate', tone:'info' });
  } else if (result.advance) beginTurn(s,cb,events,remove >= 0 ? undefined : result.curId);
}

/** Testes repetidos dos efeitos no turno da própria criatura: passar encerra; falhar pode causar dano. */
function retrySaves(s: GameState, c: Creature, start: boolean, events: GameEvent[]) {
  for (const e of [...(c.effects ?? [])]) {
    const R = e.retry;
    if (!R || !!R.start !== start || c.dead || !c.effects?.includes(e)) continue;
    const by = s.creatures[e.by];
    if (R.unseen && by && by.sceneId === c.sceneId && canSee(s, c, by)) continue;
    const save = R.ab ? rollSave(s, c, R.ab, R.dc, events, `Resistência de ${AB_NAME[R.ab]} contra ${e.name}`, magicResistant(c), { magic: !!SPELL[e.spell], cond: e.cond, type: R.type, by, single: true }) : null;
    // três falhas ou três sucessos decidem (Carne para Pedra, Contágio)
    const T = e.tally;
    if (save && T) {
      const n = save.ok ? e.passes = (e.passes ?? 0) + 1 : e.fails = (e.fails ?? 0) + 1;
      log(s, 'combat', `${c.name} testa ${AB_NAME[R.ab!]} contra ${e.name}: ${save.text} vs CD ${R.dc} — ${n}${save.ok ? `º sucesso${n >= 3 ? ', o efeito acaba' : ''}` : `ª falha${n >= 3 ? `: ${T.cond}` : ''}`}.`);
      if (n < 3) continue;
      dropEffect(c, e);
      if (!save.ok) addEffect(c, { spell: e.spell, name: T.name ?? e.name, by: e.by, cond: T.cond, conc: e.conc, lvl: e.lvl, ttlEnds: e.ttlEnds, ...T.fx });
      settleConcentration(s, e.by, e.spell);
      continue;
    }
    if (save) log(s, 'combat', `${c.name} testa ${AB_NAME[R.ab!]} contra ${e.name}: ${save.text} vs CD ${R.dc} — ${save.ok ? 'o efeito acaba' : 'continua'}.`);
    if (save?.ok) { dropEffect(c, e); settleConcentration(s, e.by, e.spell); continue; }
    if (!R.dmg) continue;
    const rr = roll(R.dmg), [amt, note] = adjustDamage(c, rr.total, R.type ?? '');
    log(s, 'combat', `${e.name}: ${c.name} sofre ${amt} de dano ${R.type ?? ''}${note} [${rr.text}].`);
    events.push({ k: 'dice', to: 'all', who: c.name, id: c.id, label: `Dano de ${e.name} em ${c.name}`, value: rr.total, detail: `${amt} de dano ${R.type ?? ''}${note} [${rr.text}]`, tone: 'bad', faces: rr.dice, mod: rr.mod });
    damage(s, c, amt, events, false);
  }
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
  cb.did = undefined;
  cb.lastTarget = undefined;
  if (cb.sneak) cb.sneak = undefined;
  // a reação volta no começo do próprio turno
  if (cb.order[cb.turn]) cb.order[cb.turn].reactionUsed = !!effect(s.creatures[cb.order[cb.turn].creatureId] ?? {}, 'slow'); // a Lentidão tira a reação enquanto dura
  // fim do turno: repete a resistência contra o que ainda o prende (antes de contar os prazos)
  const last = curId ? s.creatures[curId] : undefined;
  if (last) {
    retrySaves(s, last, false, events);
    // a fúria acaba se o turno passou sem atacar nem sofrer dano (Fúria Persistente, 15º: não)
    const fury = effect(last, 'rage');
    if (fury && !fury.fed && lv(last, 'barbarian') < 15) { dropEffect(last, fury); log(s, 'combat', `A fúria de ${last.name} se apaga: passou um turno sem atacar nem sofrer dano.`); }
    if (fury) fury.fed = false;
    if (!last.dead) zoneTurn(s, last, 'end', events);
    turnEnd(s, last);
    zoneClock(s, last.id);
  }
  // efeitos que acabam quando o turno de alguém termina ou começa
  const ended = curId ? s.creatures[curId] : undefined;
  const started = currentCombatant(s);
  if (core?.effect_timers) tickEffects(s,ended,started,dropEffect);
  else for (const o of Object.values(s.creatures)) {
    for (const e of [...(o.effects ?? [])]) {
      // quem criou o efeito saiu da iniciativa (morreu, foi retirado): o relógio segue os turnos do alvo
      const by = cb.order.some((x) => x.creatureId === e.by) ? e.by : o.id;
      if (ended && by === ended.id && e.ttlEnds !== undefined && --e.ttlEnds <= 0) dropEffect(o, e);
      else if (ended && o.id === ended.id && e.ttlOwnEnds !== undefined && --e.ttlOwnEnds <= 0) dropEffect(o, e);
      else if (started && by === started.id && e.ttlStart) dropEffect(o, e);
    }
  }
  if (ended?.concentration && ended.concEnds !== undefined && --ended.concEnds <= 0) endConcentration(s, ended, 'a duração acabou');
  // Aspecto Terrível: quem termina o turno a mais de 9 m do paladino repete o teste de Sabedoria
  if (ended && !ended.dead) for (const e of [...(ended.effects ?? [])]) {
    const by = e.aspect ? s.creatures[e.by] : undefined;
    if (!e.aspect || (by && by.sceneId === ended.sceneId && !dreadAspectRetry(dist(by.x, by.y, ended.x, ended.y)))) continue;
    const b = saveBonus(ended, 'wis') - stressPen(s, ended), r = d20(), tot = r.value + b;
    if (tot >= e.aspect) dropEffect(ended, e);
    log(s, 'combat', `☠ ${ended.name} está longe do Aspecto Terrível e testa Sabedoria de novo: ${r.value}${fmtMod(b)} = ${tot} vs CD ${e.aspect} — ${tot >= e.aspect ? 'o medo passa' : 'continua amedrontado'}.`);
  }
  // Aura de Vida: quem está a 0 PV levanta com 1
  if (started && dying(started) && effect(started, 'aura_of_life') && restore(started, 1)) log(s, 'combat', `Aura de Vida: ${started.name} volta com 1 PV.`);
  // começo do turno: Heroísmo dá PV temporários; fogo, espinhos e áreas machucam
  const opening = (o: Creature) => {
    const brave = o.effects?.find((e) => e.spell === 'heroism');
    if (brave?.lvl) giveTemp(o, brave.lvl, 'heroism');
    retrySaves(s, o, true, events);
    if (!o.dead) zoneTurn(s, o, 'start', events);
    if (!o.dead) turnStart(s, o, events);
  };
  // quem dorme perde a vez, mas não o que a área e os efeitos fazem com ele
  const asleep: Creature[] = [], size = cb.order.length;
  if (curId) for (let i = 1; i < size; i++) {
    const o = s.creatures[cb.order[(cb.turn - i + size) % size].creatureId];
    if (!o || o.id === curId || dying(o) || !o.conditions.includes('inconsciente')) break;
    asleep.unshift(o);
  }
  for (const o of asleep) {
    opening(o);
    if (!o.dead) retrySaves(s, o, false, events);
    if (!o.dead) zoneTurn(s, o, 'end', events);
  }
  const down = !!started && dying(started);
  if (started && down) { opening(started); if (started.dead) return; }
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
  if (started) driftZones(s, started);
  if (started && !down) {
    opening(started);
    if (started.dead) return; // saiu da ordem e a vez já passou
  }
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
export function leaveCombat(s: GameState, id: string, events: GameEvent[]) {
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
    nextTurn(s, events, true);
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
export function distantRefusal(a: Creature, x: number, y: number, limit: number, sees: boolean, what: string): string | null {
  const d = dist(a.x, a.y, x, y);
  const sight = Math.floor(sightRange(a) / 5);
  const r = core?.distant_target ? core.distant_target(d, limit, sees, sight) : legacyDistant(d, limit, sees, sight);
  if (r === -1) return `Sem linha de visão livre até ${what}: ${a.name} não vê.`;
  if (r === -3) return `${what[0].toUpperCase()}${what.slice(1)} está fora do alcance (${fmtM(d)} de ${fmtM(limit)}).`;
  if (r === -2) return `${what[0].toUpperCase()}${what.slice(1)} está além da visão clara de ${a.name} (${fmtM(sight)}).`;
  return null;
}
export const fmtM = (sq: number) => `${(sq * 1.5).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m`;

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
  const r = d20(c.raceId === 'reborn' ? 'adv' : undefined);
  if (r.value < 10 && autoOn(c, 'symbiosis') && leftOf(c, 'symbiosis') && hitDie(c)) {
    useUp(c, 'symbiosis');
    useUp(c, 'hitDice');
    Object.assign(c, { hp: 1, deathSaves: undefined, conditions: c.conditions.filter((x) => x !== 'inconsciente') });
    log(s, 'combat', `✚ Simbiose Sustentada: ${c.name} tirou ${r.value} contra a morte, mas o simbionte o ergue com 1 PV.`);
    return;
  }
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

/** De onde veio o dano: serve para as reações, os revides e o crédito por derrubar. */
export interface Blow { by?: Creature; /** Dano repassado pelo Vínculo Protetor. */ shared?: boolean; /** Resto do golpe que desfez uma forma: concentração já testada. */ spill?: boolean; melee?: boolean; /** Ataque com arma (corpo a corpo ou à distância). */ weapon?: boolean; attack?: boolean; magic?: boolean; type?: string; /** Nível do espaço e escola da magia. */ slot?: number; school?: string }

export function damage(s: GameState, target: Creature, amount: number, events: GameEvent[], crit: boolean, src: Blow = {}) {
  if (target.dead) return;
  amount = soften(s, target, amount, src);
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
    dc = Math.max(10,Math.floor(amount/2));
    soak = target.tempHp && amount > 0 ? Math.min(target.tempHp,amount) : 0;
    temp = (target.tempHp ?? 0) - soak;
    amount -= soak;
    hp = Math.max(0,target.hp-amount);
  }
  if (soak) {
    target.tempHp = temp;
    const frost = !temp && !src.melee && effect(target, 'armor_of_agathys');
    if (frost) dropEffect(target, frost);
    if (!temp) target.tempBy = undefined;
    log(s, 'combat', `${target.name} perde ${soak} PV temporários${temp ? ` (restam ${temp})` : ''}.`);
  }
  target.hp = hp;
  events.push({ k: 'hit', id: target.id, amount, crit });
  // Vínculo Protetor: quem conjurou sofre o mesmo dano
  const bond = effect(target, 'warding_bond'), friend = bond && s.creatures[bond.by];
  if (friend && !friend.dead && friend.id !== target.id && !src.shared && amount + soak > 0) {
    log(s, 'combat', `${friend.name} divide a dor de ${target.name}: ${amount + soak} de dano.`);
    damage(s, friend, amount + soak, events, false, { shared: true });
    if (friend.hp <= 0) dropEffect(target, bond);
  }
  const fury = effect(target, 'rage');
  if (fury && amount + soak > 0) fury.fed = true;
  // a 0 PV: o que ainda segura a criatura de pé (Proteção contra a Morte, meio-orc, Fúria Implacável...)
  if (target.hp <= 0 && !down && !target.form) stayUp(s, target, amount - hpBefore >= target.maxHp, events);
  // dano sofrido, mesmo que os PV temporários o absorvam: acorda do Sono, quebra a hipnose, testa a concentração
  const hurt = amount + soak > 0;
  if (hurt && !src.spill) for (const e of [...(target.effects ?? [])]) {
    if (e.spell !== 'sleep' && !e.onHit) continue;
    if (e.onHit && e.onHit !== 'end') {
      const save = rollSave(s, target, e.onHit.ab, e.onHit.dc, events, `Resistência de ${AB_NAME[e.onHit.ab]} contra ${e.name}`, magicResistant(target) || !!e.onHit.adv);
      log(s, 'combat', `${target.name} sofre dano e testa ${AB_NAME[e.onHit.ab]} contra ${e.name}: ${save.text} vs CD ${e.onHit.dc} — ${save.ok ? 'o efeito acaba' : 'continua'}.`);
      if (!save.ok) continue;
    } else log(s, 'combat', `${target.name} ${e.spell === 'sleep' ? 'acorda' : `se livra de ${e.name}`} com o golpe.`);
    dropEffect(target, e);
    settleConcentration(s, e.by, e.spell);
  }
  if (target.concentration && hurt) {
    if (target.hp <= 0 && !target.form) endConcentration(s, target, 'caiu');
    else if (!src.spill && !(lv(target, 'wizard', 'conjuration') >= 10 && SPELL[target.concentration]?.school === 'conjuração')) {
      // teste de Constituição para manter a concentração: CD 10 ou metade do dano (Conjurador de Guerra: vantagem)
      const save = rollSave(s, target, 'con', dc, events, '', !!target.feats?.includes('war_caster'), { hinder: !!src.by && feat(src.by, 'mage_slayer') });
      log(s, 'combat', `${target.name} testa a concentração: ${save.text} vs CD ${dc}.`);
      if (!save.ok) endConcentration(s, target, 'falhou no teste de Constituição');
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
  // forma assumida a 0 PV: volta ao normal, e o que sobrou do golpe passa para o corpo de verdade
  if (target.form && target.hp <= 0) {
    const over = amount - hpBefore, e = effect(target, target.form.spell);
    log(s, 'combat', `${target.name} perde a forma de ${target.form.name}${over > 0 ? ` e sofre os ${over} de dano que sobraram` : ''}.`);
    if (e) { dropEffect(target, e); settleConcentration(s, e.by, e.spell); } else leaveForm(target);
    if (over > 0) damage(s, target, over, events, crit, { ...src, shared: true, spill: true });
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
    for (const e of (target.effects ?? []).filter((x) => x.spell === 'rage' || x.spell === 'duplicity')) dropEffect(target, e);
  }
  if (src.by) reap(s, src.by, target, src);
}

/** Tenta ficar com 1 PV em vez de cair (a ordem é do Rust: `last_stand`). */
function stayUp(s: GameState, t: Creature, massive: boolean, events: GameEvent[]) {
  let flags = standFlags(t);
  for (let stand = lastStand(flags, massive); stand; flags &= ~stand, stand = lastStand(flags, massive)) {
    if (stand === STAND.rage) {
      const dc = rageDc(t.used?.relentless ?? 0), save = rollSave(s, t, 'con', dc, events, 'Fúria Implacável');
      useUp(t, 'relentless');
      log(s, 'combat', `${t.name} testa a Fúria Implacável: ${save.text} vs CD ${dc} — ${save.ok ? 'fica de pé com 1 PV' : 'não aguenta'}.`);
      if (!save.ok) continue;
      t.hp = 1;
      return;
    }
    t.hp = 1;
    if (stand === STAND.ward) dropEffect(t, effect(t, 'death_ward')!);
    if (stand === STAND.orc) useUp(t, 'orc');
    if (stand === STAND.sentinel) useUp(t, 'sentinel');
    log(s, 'combat', `✚ ${t.name} deveria cair, mas fica com 1 PV (${stand === STAND.ward ? 'Proteção contra a Morte' : stand === STAND.orc ? 'Resistência Implacável' : stand === STAND.sentinel ? 'Sentinela Imortal' : 'Casca Necrótica'}).`);
    if (stand === STAND.husk) {
      useUp(t, 'husk');
      t.exhaustion = Math.min(6, (t.exhaustion ?? 0) + 1);
      const rr = roll(`2d10+${lv(t, 'warlock')}`);
      for (const v of Object.values(s.creatures)) if (v.sceneId === t.sceneId && !v.dead && !!v.hostile !== !!t.hostile && dist(v.x, v.y, t.x, t.y) <= 6) {
        const [amt, note] = adjustDamage(v, rr.total, 'necrótico');
        log(s, 'combat', `A casca de ${t.name} se rompe: ${v.name} sofre ${amt} de dano necrótico${note} [${rr.text}].`);
        damage(s, v, amt, events, false, { by: t });
      }
    }
    return;
  }
}

/** Derrubar alguém: PV temporários do bruxo do Ínfero e a Colheita Sinistra do necromante. */
function reap(s: GameState, by: Creature, t: Creature, src: Blow) {
  if (by.id === t.id || !!by.hostile === !!t.hostile) return;
  const fiend = lv(by, 'warlock', 'fiend');
  if (fiend) {
    const v = Math.max(1, mod(abilityScore(by, 'cha')) + fiend);
    if (giveTemp(by, v)) log(s, 'combat', `Bênção do Obscuro: ${by.name} ganha ${v} PV temporários.`);
  }
  if (src.magic && src.slot && lv(by, 'wizard', 'necromancy') >= 2 && t.dead && !isUndead(t) && !isConstruct(t)) {
    const got = restore(by, src.slot * (/necromancia/i.test(src.school ?? '') ? 3 : 2));
    if (got) log(s, 'combat', `Colheita Sinistra: ${by.name} recupera ${got} PV.`);
  }
}

/** Devolve PV (e a consciência); respeita o que impede a cura. Retorna quanto subiu. */
export function restore(t: Creature, amount: number): number {
  if (t.dead || t.effects?.some((e) => e.noHeal || e.spell === 'chill_touch')) return 0;
  const before = t.hp;
  t.hp = Math.min(t.maxHp, t.hp + Math.max(0, amount));
  if (t.hp > 0 && before <= 0) { t.conditions = t.conditions.filter((x) => x !== 'inconsciente'); delete t.deathSaves; }
  return t.hp - before;
}

function removeFromInventory(c: Creature, uid: string): ItemInstance | null {
  const i = c.inventory.findIndex((it) => it.uid === uid);
  if (i < 0) return null;
  return c.inventory.splice(i, 1)[0];
}

/** Tipos que empilham numa casa só do inventário. */
export const STACKABLE: string[] = ['food', 'potion', 'ammo', 'treasure', 'misc'];

export function addToInventory(c: Creature, it: ItemInstance) {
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

/** Como é o golpe: o que muda vantagens, crítico e reações. */
export interface Swing { ranged: boolean; lane: string; from: number; heavy?: boolean; bite?: boolean; first?: boolean; /** Com arma (ou desarmado), não com magia. */ weapon?: boolean; bulky?: boolean; /** Usa Força. */ strength?: boolean; reaction?: boolean; /** Outro motivo de vantagem. */ edge?: string }

/**
 * Jogada de ataque, igual para arma e magia: junta vantagens e desvantagens (que se anulam, não importa
 * quantas de cada), rola, soma Bênção, fortalecimento e estresse, e compara com a CA.
 */
export function rollAttack(s: GameState, a: Creature, t: Creature, toHit: number, events: GameEvent[],
  o: Swing) {
  const near = dist(a.x, a.y, t.x, t.y);
  const { adv: advWhy, dis: disWhy } = attackStance(a, t, near, !!o.heavy);
  if (o.ranged && o.lane === 'interposed' && !feat(a, o.weapon ? 'sharpshooter' : 'spell_sniper')) disWhy.push('criatura na linha de ataque');
  // só ameaça quem atira um inimigo vizinho que pode agir (não conta caído inconsciente, paralisado...)
  if (o.ranged && !a.feats?.includes('crossbow_expert') && rangedCrowded(s, a)) disWhy.push('inimigo adjacente');
  if (flanking(s, a, t, !o.ranged)) advWhy.push('flanqueado');
  // Golpe Certeiro só serve a quem o conjurou; Golpe Distrativo, só aos aliados
  const mark = t.effects?.find((e) => e.adv && (e.spell !== 'true_strike' || e.by === a.id) && (e.spell !== 'distract' || e.by !== a.id));
  if (mark) { advWhy.push(mark.name); dropEffect(t, mark); settleConcentration(s, mark.by, mark.spell); }
  if (clumsy(a)) disWhy.push('armadura sem proficiência');
  if (feat(a, 'grappler') && t.effects?.some((e) => e.by === a.id && e.cond === 'agarrado')) advWhy.push('Imobilizador');
  const bear = Object.values(s.creatures).find((p) => p.id !== t.id && attuned(p, 'do Urso') && !!p.hostile !== !!a.hostile && p.sceneId === a.sceneId && canAct(p) && dist(p.x, p.y, a.x, a.y) <= 1);
  if (bear && !passiveImmune(s, a, 'amedrontado')) disWhy.push('Sintonia do Urso');
  if (o.weapon && o.bulky && isSmall(a)) disWhy.push('arma pesada demais');
  // efeitos e características que mexem no próprio ataque
  for (const e of [...(a.effects ?? [])]) {
    const once = e.nextAdv && (!e.advOn || e.advOn === t.id);
    if (once || (e.advOn === t.id && !e.nextAdv) || e.strikes === 'all' || (e.strikes === 'reckless' && o.strength) || (e.spell === 'duplicity' && !o.ranged)) advWhy.push(e.name);
    if (once) dropEffect(a, e);
  }
  const bare = t.effects?.find((e) => e.open);
  if (bare) advWhy.push(bare.name);
  if (!o.ranged && Object.values(s.creatures).some((p) => p.id !== a.id && effect(p, 'rage')?.name === 'Fúria (Lobo)' && !!p.hostile === !!a.hostile && p.sceneId === t.sceneId && canAct(p) && dist(p.x, p.y, t.x, t.y) <= 1)) advWhy.push('Totem do Lobo');
  if (lv(a, 'rogue', 'assassin') >= 3 && s.combat?.round === 1 && s.combat.order.findIndex((x) => x.creatureId === t.id) > s.combat.turn) advWhy.push('Assassinar');
  const holy = holyWard(t, a);
  if (holy) disWhy.push(holy);
  if (o.reaction && (effect(t, 'rage')?.name === 'Fúria (Águia)' || (lv(t, 'ranger', 'hunter') >= 7 && t.traits?.includes('Escapar da Horda')))) disWhy.push('evita o ataque de oportunidade');
  // luz e visão: atacar quem você não vê / ser atacado por quem você não vê
  const light = lightGrid(s, a.sceneId);
  if (!canSee(s, a, t, light)) disWhy.push(`não vê ${t.name}`);
  if (!canSee(s, t, a, light)) advWhy.push(`${t.name} não o vê`);
  // Esquivar exige poder agir e se mover; Nublar e afins, não
  else if (t.effects?.some((e) => e.dodge && (e.spell !== 'dodge' || (canAct(t) && speedOf(t, s.rules) > 0)))) disWhy.push(`${t.name} está se esquivando`);
  if (o.edge) advWhy.push(o.edge);
  if (t.effects?.some((e) => e.cursed === 'attack' && a.effects?.includes(e))) disWhy.push('Rogar Maldição');
  if (o.strength && a.effects?.some((e) => e.spell === 'contagion' && e.saveDisOn === 'str')) disWhy.push('Febre do Esgoto');
  if (o.bite && a.hp <= a.maxHp / 2) advWhy.push('Mordida com metade dos PV');
  const bound = a.effects?.find((e) => (e.spell === 'goad' || e.spell === 'compelled_duel') && e.by !== t.id);
  if (bound) disWhy.push(bound.name);
  const dazed = a.effects?.find((e) => e.disNext);
  if (dazed) { disWhy.push(dazed.name); dropEffect(a, dazed); }
  const bishop = o.first ? a.effects?.find((e) => e.firstAdv) : undefined;
  if (bishop) advWhy.push(bishop.name);
  // Elusivo: ninguém tem vantagem contra o ladino de 18º nível que pode agir
  if (lv(t, 'rogue') >= 18 && canAct(t)) advWhy.length = 0;
  const adv = advantage(advWhy.length, disWhy.length);
  let r = takeOmen(a) ?? d20(adv);
  if (r.value === 1 && a.raceId === 'halfling') r = again(r);
  const bl = blessRoll(a);
  const boost = a.effects?.find((e) => e.nextBonus);
  if (boost) { dropEffect(a, boost); bl.txt += ` (fortalecimento +${boost.nextBonus})`; }
  const pen = stressPen(s, a);
  let extraMod = (boost?.nextBonus ?? 0) - pen;
  if (pen) bl.txt += ` (estresse −${pen})`;
  const ac = armorClass(t);
  let total = 0, result = 0;
  const judge = () => { total = r.value + toHit + bl.v + extraMod; result = strikeResult(r.value, total, ac, o.from, t, near); };
  judge();
  // quem atacou tenta salvar o erro; depois, quem é atacado (e os aliados dele) reage ao acerto
  const late = guard(s, a, t, o, {
    ac, seen: canSee(s, t, a, light), roll: () => ({ natural: r.value, total, result }),
    add: (n) => { extraMod += n; judge(); },
    again: () => { r = again(r); judge(); },
    worse: () => { const v = adv === 'adv' ? r.rolls[0] : Math.min(r.value, rnd(20)); r = { value: v, rolls: r.rolls.includes(v) ? r.rolls : [...r.rolls, v] }; judge(); },
  });
  if (late.length) bl.txt += ` (${late.map((x) => x.text).join('; ')})`;
  const forced = late.find((x) => x.force)?.force;
  let hit = forced ? forced === 'hit' : result > 0;
  const crit = hit && result === 2;
  if (r.value === 1) giftNat1(s, a, events);
  // Sussurros Reunidos: Cacofonia Súbita (reação) soma a proficiência à CA contra o ataque
  const tCb = s.combat?.order.find((x) => x.creatureId === t.id);
  if (hit && !crit && t.darkGift === 'gathered_whispers' && canAct(t) && !t.used?.cacophony && !tCb?.reactionUsed && total < ac + t.prof) {
    hit = false;
    (t.used ??= {}).cacophony = 1;
    if (tCb) tCb.reactionUsed = true;
    log(s, 'combat', `☽ Cacofonia Súbita: os espíritos de ${t.name} gritam e o ataque erra (CA ${ac} + ${t.prof}). Volta no descanso longo.`);
  }
  // CA secreta: os jogadores só a conhecem depois do primeiro ataque que a alcança
  const sec = acSecret(t, total, ac);
  if (sec === 2) t.acKnown = true;
  const advTxt = (adv ? ` (${adv === 'adv' ? 'vantagem' : 'desvantagem'}, ${(adv === 'adv' ? advWhy : disWhy).join(', ')}: ${r.rolls.join('/')})`
    : advWhy.length && disWhy.length ? ` (vantagem e desvantagem se anulam: ${[...advWhy, ...disWhy].join(', ')})` : '') + bl.txt;
  return { r, bl, adv, total, ac, crit, hit, extraMod, advTxt, sec, caTxt: sec === 1 ? 'CA ?' : `CA ${ac}` };
}

/** Efeitos de magia que somam dano a este ataque (ver RIDERS). */
export function ridersFor(a: Creature, t: Creature, weapon: boolean, ranged: boolean): Effect[] {
  return [...(a.effects ?? []).filter((e) => RIDERS[e.spell]?.on === 'self'),
    ...(t.effects ?? []).filter((e) => RIDERS[e.spell]?.on === 'target' && e.by === a.id)].filter((e) => {
    const w = RIDERS[e.spell].with;
    return w === 'any' || (weapon && (w === 'weapon' || ranged === (w === 'ranged')));
  });
}

/** Com que ataque corpo a corpo a criatura reage (null se só ataca à distância). */
export function meleeKey(o: Creature): 'main' | number | null {
  if (o.stat && fromBlock(o, 'main')) {
    const i = o.stat.attacks.findIndex((a) => a.kind !== 'ranged');
    return i >= 0 ? i : null;
  }
  if (!item(o.equipment.mainHand)?.props?.includes('ranged')) return 'main';
  // com arco ou besta na mão, a criatura do bestiário ainda reage com as garras
  const i = o.stat?.attacks.findIndex((a) => a.kind !== 'ranged') ?? -1;
  return i >= 0 ? i : null;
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
    // Mobilidade: quem foi atacado corpo a corpo neste turno não reage à saída (a Sentinela ignora o Desengajar)
    if (!slot || slot.reactionUsed || (cb.disengaged && !feat(actor, 'sentinel')) || (feat(c, 'mobile') && cb.did?.[`hit:${actor.id}`])) continue;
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
    // A luz, a visão e as reações reutilizam a memória do módulo.
    exits = count ? numbers(count).slice() : [];
  } else {
    exits = [];
    for (let i = 1; i < path.length; i++) {
      const from = path[i-1], to = path[i];
      for (let j = 0; j < n; j++) {
        const {actor:o,reach} = observers[j];
        if (dist(o.x,o.y,from.x,from.y) <= reach && dist(o.x,o.y,to.x,to.y) > reach) exits.push(i*n+j);
      }
    }
  }
  // Maestria em Arma de Haste: entrar no alcance também provoca (guardado com sinal trocado)
  const enters = observers.flatMap(({ actor: o, reach }, j) => (!feat(o, 'polearm_master') || !POLEARMS.includes(item(o.equipment.mainHand)?.id ?? '') ? []
    : path.flatMap((p, i) => (i && dist(o.x, o.y, p.x, p.y) <= reach && dist(o.x, o.y, path[i - 1].x, path[i - 1].y) > reach ? [-(i * n + j)] : []))));
  const steps = [...exits, ...enters].sort((a, b) => Math.abs(a) - Math.abs(b));
  if (!steps.length) return -1;
  const light = lightGrid(s,c.sceneId);
  const sx = c.x, sy = c.y;
  for (const step of steps) {
    const exit = Math.abs(step), enter = step < 0, i = Math.floor(exit/n);
    const {actor:o,key,slot} = observers[exit%n];
    if (slot.reactionUsed || !canAct(o)) continue;
    const from = path[enter ? i : i-1];
    c.x = from.x; c.y = from.y;
    if (!canSee(s,o,c,light)) { c.x = sx; c.y = sy; continue; }
    slot.reactionUsed = true;
    log(s,'combat',`${c.name} ${enter ? 'entra no' : 'sai do'} alcance de ${o.name}: ataque de oportunidade!`);
    events.push({ k:'toast',to:'all',text:`Ataque de oportunidade de ${o.name}!`,tone:'bad' });
    const r = applyIntent(s,{t:'attack',id:o.id,target:c.id,weapon:key,reaction:true},
      {isDm:true,playerKey:'',internal:true});
    events.push(...r.events);
    c.x = sx; c.y = sy;
    if (c.dead || c.hp <= 0 || c.effects?.some((e) => e.spell === 'sentinel')) return enter ? i : i-1;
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
  if (instantAttune(c)) {
    c.attuned = [...(c.attuned ?? []).filter((u) => u !== uid), ...(end ? [] : [uid])];
    log(s, 'dm', `${c.name} ${end ? 'desfez a sintonização' : 'se sintonizou'} com ${d?.name ?? 'o item'}.`, { to: 'dm' });
    return;
  }
  c.attuning = { uid, start: Date.now(), need: ATTUNE_MS, end: end || undefined };
  log(s, 'system', end
    ? `${c.name} vai desfazer a sintonização com ${d?.name ?? 'o item'} no próximo descanso curto ou longo.`
    : `✦ ${c.name} vai se sintonizar com ${d?.name ?? 'o item'}: conclui no próximo descanso curto ou longo.`);
}

export function finishAttune(s: GameState, c: Creature, events: GameEvent[]) {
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

export function joinCombat(s: GameState, c: Creature, events: GameEvent[]) {
  const cb = s.combat!;
  let entry: Combatant;
  if (core?.initiative) {
    const ranked = initiative(s,[c],cb);
    cb.order = ranked.order;
    cb.turn = ranked.turn;
    entry = ranked.entry;
  } else {
    const r = rollInit(c);
    const cur = cb.order[cb.turn];
    entry = { creatureId:c.id, initiative:r + mod(abilityScore(c,'dex')) + initiativeEdge(c).bonus, roll:r };
    cb.order.push(entry);
    sortOrder(s, cb.order);
    cb.turn = Math.max(0, cb.order.indexOf(cur));
  }
  log(s, 'combat', `${c.name} entra no combate com iniciativa ${entry.initiative}.`);
  events.push(initEvent(c, entry));
  rallyAtInitiative(s, c);
}

/** Quem rola iniciativa sem chi, inspiração ou superioridade recupera um pouco (características de nível alto). */
export function rallyAtInitiative(s: GameState, c: Creature) {
  const back = (res: string, n: number, name: string) => {
    if (leftOf(c, res) || !c.used?.[res]) return;
    c.used[res] -= n;
    log(s, 'combat', `${c.name}: ${name} (${leftOf(c, res)} de volta).`);
  };
  if (lv(c, 'monk') >= 20) back('ki', 4, 'Corpo Perfeito');
  if (lv(c, 'bard') >= 20) back('inspiration', 1, 'Inspiração Superior');
  if (lv(c, 'fighter', 'battle_master') >= 15) back('superiority', 1, 'Implacável');
}

/** Exaustão: no 4º nível os PV máximos caem pela metade; no 6º, a criatura morre. */
function exhaustionUpkeep(s: GameState, events: GameEvent[]) {
  for (const c of Object.values(s.creatures)) {
    const x = c.dead ? 0 : c.exhaustion ?? 0;
    if (x >= 6) kill(s, c, events);
    if (x >= 4 && !c.worn && !c.form) { c.worn = c.maxHp - Math.floor(c.maxHp / 2); c.maxHp -= c.worn; c.hp = Math.min(c.hp, c.maxHp); }
    else if (x < 4 && c.worn && !c.form) { c.maxHp += c.worn; c.worn = undefined; }
  }
}

// Um jogador pode mandar qualquer coisa pela rede: o tipo de cada campo dos pedidos, e o que não pode faltar.
const TEXT_FIELDS = new Set(['id', 'target', 'itemUid', 'container', 'slot', 'spell', 'power', 'option', 'auto', 'act', 'piece', 'special', 'kind', 'text', 'expr', 'label', 'creature', 'check', 'save', 'extra', 'maneuver', 'empower', 'templateId', 'sceneId', 'itemId', 'name']);
const NUMBER_FIELDS = new Set(['x', 'y', 'level', 'smite', 'amount', 'delta', 'qty', 'dc']);
const LIST_FIELDS = new Set(['targets', 'meta', 'ids']);
/** Campos em que nulo é uma escolha: apagar a luz, tirar o dono da peça. */
const NULLABLE = new Set(['source', 'ownerKey']);
const NEEDS: Partial<Record<Intent['t'], string[]>> = {
  move: ['id', 'x', 'y'], leap: ['id', 'x', 'y', 'kind'], attack: ['id', 'target'], steal: ['id', 'target', 'itemUid'], openContainer: ['id', 'container'],
  takeFromContainer: ['id', 'container', 'itemUid'], equip: ['id', 'itemUid'], attune: ['id', 'itemUid'], unattune: ['id', 'itemUid'], unequip: ['id', 'slot'],
  useItem: ['id', 'itemUid'], dropItem: ['id', 'itemUid'], cast: ['id', 'spell'], power: ['id', 'power'], auto: ['id', 'auto'], act: ['id', 'act'],
  promote: ['id', 'target', 'piece'], unpromote: ['id', 'target'], light: ['id', 'source'], chat: ['text'], roll: ['expr'], lamp: ['x', 'y', 'on'], 'dm.look': ['container'], 'dm.lock': ['container'], 'dm.takeOut': ['container', 'itemUid'],
};

/** O campo `k` com o valor `v` não serve: tipo errado, número quebrado ou nome de método ("constructor") no lugar de um id. */
function badField(k: string, v: unknown): boolean {
  if (v === undefined) return false;
  if (v === null) return !NULLABLE.has(k);
  if (TEXT_FIELDS.has(k) && typeof v !== 'string') return true;
  if (NUMBER_FIELDS.has(k) && typeof v !== 'number') return true;
  if (LIST_FIELDS.has(k) && !(Array.isArray(v) && v.every((x) => typeof x === 'string'))) return true;
  return k !== 'text' && [v].flat().some((x) => (typeof x === 'string' && x in {}) || (typeof x === 'number' && !Number.isFinite(x)));
}

/** Pedido forjado: campo faltando ou que não serve, casa que não é inteira, espaço do corpo que não existe. */
const forged = (i: Intent) => typeof i?.t !== 'string' || Object.entries(i).some(([k, v]) => badField(/* no ataque, `power` é o golpe poderoso: sim ou não */ i.t === 'attack' && k === 'power' ? 'heavy' : k, v))
  || !!NEEDS[i.t]?.some((k) => (i as unknown as Record<string, unknown>)[k] === undefined)
  || ('cell' in i && !!i.cell && !(Number.isInteger(i.cell.x) && Number.isInteger(i.cell.y)))
  || ('slot' in i && !!i.slot && !(i.slot in SLOT_LABEL));

/** Anota a hostilidade da ação em andamento (o ataque com arma fica em `ataque.ts`). */
export const markStruck = (by: string, ids: string[]) => { struck = { by, ids }; };

export function applyIntent(s: GameState, intent: Intent, ctx: Ctx, onUpkeepChange?: () => void): Result {
  if (forged(intent)) return { ok: false, error: 'Pedido inválido.', events: [] };
  if (ctx.internal) {
    // reação dentro de outra ação: não mexe em quem a ação de fora atingiu
    const outer = struck, r = applyIntentCore(s, intent, ctx);
    struck = outer;
    return r;
  }
  table = s;
  struck = null;
  const fighting = !!s.combat;
  // atacar ou conjurar revela quem estava invisível; ferir alguém encerra o Santuário (só efeitos que já existiam)
  const actor = intent.t === 'attack' || intent.t === 'cast' ? s.creatures[intent.id] : undefined;
  const cover = actor?.effects?.filter((e) => ['invisibility', 'mislead', 'sanctuary', 'cloak'].includes(e.spell));
  const down = intent.t === 'move' && !!s.creatures[intent.id]?.conditions.includes('caído');
  const r = applyIntentCore(s, intent, ctx);
  if (r.ok && cover?.length) for (const e of cover) {
    if (!actor!.effects?.includes(e) || (e.spell === 'sanctuary' && !struck)) continue;
    dropEffect(actor!, e);
    settleConcentration(s, e.by, e.spell);
    log(s, 'combat', `${e.name} de ${actor!.name} acaba.`);
  }
  if (r.ok && struck) enlistStruck(s, r.events);
  struck = null;
  if (r.ok) {
    exhaustionUpkeep(s, r.events);
    for (const id of takeGone()) leaveCombat(s, id, r.events);
    if (areaUpkeep(s) || down || (intent.t === 'move' && s.zones?.length)) onUpkeepChange?.();
  }
  // ficar incapacitado ou morrer encerra a concentração
  if (r.ok) for (const c of Object.values(s.creatures)) if (c.concentration && !canAct(c)) endConcentration(s, c, c.dead ? 'morreu' : 'ficou incapacitado');
  // fim do combate: o que durava rodadas (até 1 minuto) acaba com ele
  if (fighting && !s.combat) for (const c of Object.values(s.creatures)) for (const e of [...(c.effects ?? [])])
    if (e.ttlStart || e.ttlOwnEnds !== undefined || (e.ttlEnds ?? Infinity) <= 10) dropEffect(c, e);
  if (fighting && !s.combat && s.zones) s.zones = s.zones.filter((z) => (z.ends ?? Infinity) > 10);
  if (r.ok && attuneUpkeep(s)) onUpkeepChange?.();
  return r;
}

/** Conjura (ou repete) uma magia: custo, alvos, dados e o que ela deixa. */
function castSpell(s: GameState, intent: Extract<Intent, { t: 'cast' }>, ctx: Ctx): Result {
  const events: GameEvent[] = [];
  const fail = (error: string): Result => ({ ok: false, error, events: [] });
  const c = s.creatures[intent.id];
  if (!c || !owns(s, ctx, c.id)) return fail('Você não controla essa criatura.');
  const known = SPELL[intent.spell];
  const sc = c.spellcasting;
  if (!known || !sc) return fail('Magia desconhecida.');
  if (!sc.cantrips.includes(known.id) && !sc.spells.includes(known.id)) return fail(`${c.name} não conhece ${known.name}.`);
  if (!canAct(c)) return fail(`${c.name} não pode conjurar agora.`);
  // Desejo: faz o papel de outra magia de até 8º nível, sem o tempo de conjuração dela
  const copy = known.id === 'wish' && intent.option ? SPELL[intent.option] : undefined;
  if (copy && (copy.level > 8 || copy.level < 1)) return fail('Desejo imita uma magia de 1º a 8º nível.');
  const sp = copy ?? known;
  if (sp.id === 'counterspell') return fail('A Contramágica age sozinha quando um inimigo conjura: ligue-a nas reações automáticas.');
  // magia que continua: repete o efeito sem gastar espaço
  const held = intent.again ? sustained(s, c).find((e) => e.spell === sp.id) : undefined;
  if (intent.again && !held) return fail(`${sp.name} não está ativa para repetir.`);
  const meta = new Set(held ? [] : intent.meta ?? []);
  const stop = castBlocked(c, sp, silenced(s, c), meta.has('subtle'));
  if (stop && !held) return fail(stop);
  const time = held?.again ?? (copy ? 'action' : meta.has('quick') ? 'bonus' : castTime(sp));
  const inFight = !!s.combat && s.combat.order.some((o) => o.creatureId === c.id);
  const cb = inFight && isTurnOf(s, c.id) ? s.combat : null;
  const cost = !inFight ? 0 : held ? { 0: time === 'bonus' ? 2 : 1, [-3]: -2, [-4]: -6, [-5]: -7 }[powerReady(true, 1, 0, held.again!, { fight: true, turn: !!cb, action: !!cb?.actionUsed, bonus: !!cb?.bonusUsed, reaction: false }, false)] ?? -2
    : core?.cast_turn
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
  const slot = s.combat?.order.find((o) => o.creatureId === c.id);
  if (time === 'reaction' && slot?.reactionUsed) return fail(`${ctx.isDm ? c.name : 'Você'} já usou a reação: ela volta no começo do turno.`);
  // campanha gótica: nada tira ninguém do domínio
  if (s.rules.domainMagic !== false && ['plane_shift', 'astral_projection', 'gate', 'banishment'].includes(sp.id)) {
    log(s, 'combat', `✦ ${c.name} tenta conjurar ${sp.name}, mas as névoas seguram o domínio: a magia falha (${DOMAIN_BLOCKED[sp.id]}).`);
    return fail(`${sp.name} não funciona aqui: ${DOMAIN_BLOCKED[sp.id]}.`);
  }
  // magia grátis (linhagem, Dom Sombrio): uma vez por descanso longo, sem espaço
  const ki = c.kiSpells?.[sp.id] ?? 0, willing = !!c.atWill?.includes(sp.id) && (!intent.level || intent.level === known.level);
  if (ki && !copy && !held && intent.level && intent.level !== known.level) return fail(`${sp.name} com chi sai sempre no ${known.level}º nível.`);
  if (ki && !copy && leftOf(c, 'ki') < ki) return fail(`${sp.name} custa ${ki} de chi; restam ${leftOf(c, 'ki')}.`);
  if (c.daily?.includes(sp.id) && !held && c.used?.[`day:${sp.id}`]) return fail(`${sp.name} só uma vez por descanso longo.`);
  const freeLeft = sp.level > 0 && c.freeSpells?.[sp.id] ? c.freeSpells[sp.id] - (c.used?.[`free:${sp.id}`] ?? 0) : 0;
  const spent = known.level === 0 ? 0 : Math.max(known.level, intent.level ?? known.level), L = held?.lvl ?? (copy ? copy.level : spent);
  const index = spent - 1;
  const price = metaPrice(c, sp, L, [...meta]);
  if (typeof price === 'string') return fail(price);
  let payment: number;
  if (held || (!copy && (ki || willing))) payment = 0;
  else if (core?.spell_slot) {
    payment = core.spell_slot(known.level,intent.level ?? 0,freeLeft,sc.slots[index] ?? 0,
      sc.used[index] ?? 0,sc.pactSlots?.[index] ?? 0,sc.pactUsed?.[index] ?? 0);
  } else if (spent === 0) payment = 0;
  else if (freeLeft > 0 && (!intent.level || intent.level === known.level)) payment = 1;
  else {
    const opts = slotChoices(c,known.level).filter(o => o.level === spent && o.left > 0);
    const slot = opts.find(o => !o.pact) ?? opts[0];
    payment = !slot ? -1 : slot.pact ? 3 : 2;
  }
  if (payment < 0) return fail(`Sem espaços de magia de ${spent}º nível. Descanse para recuperar.`);
  const useFree = payment === 1;
  // alvos
  const mode = targetMode(sp);
  const range = reachOf(c, sp, spellRange(sp), meta.has('far'));
  const ids = held?.on ? [held.on] : [...new Set(intent.targets ?? [])];
  const picked = ids.map((id) => s.creatures[id]).filter((t): t is Creature => !!t && t.sceneId === c.sceneId);
  const kind = spellKind(sp);
  let victims: Creature[] = [];
  const area = spellArea(sp), Z = ZONES[sp.id], scn = s.scenes[c.sceneId];
  let at: { x: number; y: number } | undefined;
  if (mode === 'creature') {
    if (!picked.length) return fail('Escolha um alvo.');
    const most = maxTargets(sp, L || 1, c.level), max = most === 1 && meta.has('twin') ? 2 : most;
    if (picked.length > max) return fail(`${sp.name} afeta no máximo ${max} criatura${max > 1 ? 's' : ''}.`);
    const light = lightGrid(s, c.sceneId);
    for (const t of picked) {
      if (t.dead && !targetsDead(sp)) return fail(`${t.name} está morto.`);
      if (away(t) && t.id !== c.id) return fail(`${t.name} não está neste plano agora.`);
      const no = wrongTarget(sp, t);
      if (no) return fail(`${sp.name} em ${t.name}: ${no}.`);
      // Respingo Ácido: alvos vizinhos; Corrente de Relâmpagos: saltos de até 9 m a partir do primeiro
      const spread = sp.id === 'acid_splash' ? 1 : sp.id === 'chain_lightning' ? 6 : 99;
      if (dist(picked[0].x, picked[0].y, t.x, t.y) > spread) return fail(`${t.name} está longe demais de ${picked[0].name} (até ${fmtM(spread)}).`);
      const d = dist(c.x, c.y, t.x, t.y);
      if (d > range && t.id !== c.id) return fail(`${t.name} está fora do alcance de ${sp.name} (${sp.range}).`);
      // à distância: o alvo precisa estar à vista (o toque dispensa)
      if (t.id !== c.id && range > 1) { const no = distantRefusal(c, t.x, t.y, range, canSee(s, c, t, light), t.name); if (no) return fail(no); }
    }
    victims = picked;
  } else if (mode === 'area') {
    const center = picked[0], cell = intent.cell;
    if (cell && (!scn || !Number.isInteger(cell.x) || !Number.isInteger(cell.y) || !isWalkableTile(tileAt(scn, cell.x, cell.y)))) return fail('Escolha uma casa livre do mapa.');
    at = cell ? { x: cell.x, y: cell.y } : center && { x: center.x, y: center.y };
    if (!at) return fail('Escolha onde mirar.');
    // a área que já está no mapa anda só um tanto por vez
    const old = held ? s.zones?.find((z) => z.by === c.id && z.spell === sp.id) : undefined, step = SUSTAIN[sp.id]?.move;
    if (old && step && dist(old.x, old.y, at.x, at.y) > step) return fail(`${sp.name} anda até ${fmtM(step)} por vez.`);
    if (!area?.fromSelf) {
      const reach = isTouch(sp) ? Math.max(range, 1) : range;
      if (dist(c.x, c.y, at.x, at.y) > reach) return fail(`Fora do alcance de ${sp.name} (${sp.range}).`);
      const sees = center && !cell ? canSee(s, c, center) : lineOfSight(scn, c.x, c.y, at.x, at.y);
      if (center?.id !== c.id) { const no = distantRefusal(c, at.x, at.y, reach, sees, center && !cell ? center.name : 'esse lugar'); if (no) return fail(no); }
    }
    if (Z && (Z.wall || !area)) {
      const cells = zoneCells(scn, sp, area, L, c, at, intent.option === 'along');
      victims = Object.values(s.creatures).filter((v) => v.sceneId === c.sceneId && !v.dead && cells.includes(v.y * scn.w + v.x));
    } else victims = areaVictims(s, c, area!, at.x, at.y);
    if (Z?.later && !(held && sp.id === 'flaming_sphere')) victims = [];
    else if (!victims.length && !Z && kind !== 'utility') return fail('Ninguém na área.');
  } else if (mode === 'self') {
    victims = Z?.later ? [] : area ? areaVictims(s, c, area, c.x, c.y) : [c];
    const no = wrongTarget(sp, c);
    if (no) return fail(`${sp.name}: ${no}.`);
  } else if (mode === 'cell') {
    const p = intent.cell;
    if (!p) return fail('Escolha a casa de destino no mapa.');
    if (dist(c.x, c.y, p.x, p.y) > range) return fail(`Longe demais para ${sp.name} (até ${sp.id === 'misty_step' ? '9 m' : sp.range}).`);
    if (scn) { const no = distantRefusal(c, p.x, p.y, range, lineOfSight(scn, c.x, c.y, p.x, p.y), 'esse lugar'); if (no) return fail(no); }
    if (sp.id === 'tree_stride' && ![c, p].every((o) => scn?.props.some((t) => (t.kind === 'tree' || t.kind === 'cypress') && dist(t.x, t.y, o.x, o.y) <= 1))) return fail('É preciso sair de uma árvore e chegar ao lado de outra.');
    if (!scn || !isWalkableTile(tileAt(scn, p.x, p.y)) || blockGrid(s, c.sceneId, c.id)[p.y * scn.w + p.x] !== 0) return fail('Precisa ser um espaço livre.');
  }
  victims = victims.filter((v) => !away(v) || v.id === c.id);
  // Globo de Invulnerabilidade e Campo Antimagia: a magia não passa
  const barrier = victims.map((v) => shielded(s, c, v, L)).find(Boolean);
  if (barrier) {
    victims = victims.filter((v) => !shielded(s, c, v, L));
    if (!victims.length) return fail(`${barrier} barra ${sp.name}.`);
  }
  const opts = copy ? [] : spellOptions(sp, L, sp.id === 'shapechange' ? c : picked[0]);
  if (intent.option && !copy && opts.length && !opts.some((o) => o.id === intent.option)) return fail(`Escolha uma opção de ${sp.name}.`);
  if (SUMMONS[sp.id] && !spellOptions(sp, L).length) return fail(`Nenhuma criatura atende a ${sp.name}.`);
  const choice = (copy ? spellOptions(sp, L, picked[0] ?? c) : opts).find((o, i, all) => o.id === intent.option || (i === 0 && !all.some((x) => x.id === intent.option)));
  if (kind === 'save' && area && SPARES_ALLIES.includes(sp.id)) victims = victims.filter((v) => !!v.hostile !== !!c.hostile).slice(0, sp.id === 'slow' ? 6 : undefined);
  const field = kind === 'attack' && sp.attack === 'ranged' ? rangedField(s, c) : null;
  const lanes = victims.map((v) => field?.(v) ?? 'clear');
  if (lanes.includes('blocked')) return fail('Sem linha de visão livre até o alvo.');
  if (!spellFriendly(sp) && (kind === 'attack' || kind === 'save' || kind === 'auto')) markStruck(c.id, victims.filter((v) => v.id !== c.id).map((v) => v.id));
  // gasta a ação/ação bônus e o espaço
  if (cb && cost === 1) {
    cb.actionUsed = true;
    cb.attacksLeft = 0;
    if (sp.level > 0 && !held) cb.leveledSpell = true;
    (cb.did ??= {})[sp.level ? 'spell' : 'cantrip'] = 1;
  }
  if (cb && cost === 2) { cb.bonusUsed = true; if (!held) cb.bonusSpell = true; }
  if (price) useUp(c, 'sp', price);
  if (time === 'reaction' && slot) slot.reactionUsed = true;
  // regra da mesa: magia de ataque só gasta o espaço (ou o uso grátis) se acertar
  const pay = () => {
    if (payment === 2) sc.used[index] = (sc.used[index] ?? 0) + 1;
    if (payment === 3) {
      const used = sc.pactUsed ??= [];
      used[index] = (used[index] ?? 0) + 1;
    }
    if (ki && !held && !copy) useUp(c, 'ki', ki);
    if (c.daily?.includes(sp.id) && !held) useUp(c, `day:${sp.id}`);
    if (useFree) (c.used ??= {})[`free:${sp.id}`] = (c.used[`free:${sp.id}`] ?? 0) + 1;
  };
  // Contramágica: o espaço se perde e nada acontece
  if (!held && L > 0 && !meta.has('subtle') && countered(s, c, sp, L, events)) { pay(); return { ok: true, events }; }
  const payLater = !held && !(core?.slot_spent ? core.slot_spent(kind === 'attack', false) : kind !== 'attack');
  if (!payLater) pay();
  // animação: vai antes dos dados da magia
  const center = mode === 'area' ? at : mode === 'creature' ? victims[0] : null;
  const fxEv: Extract<GameEvent, { k: 'spell' }> = {
    k: 'spell', id: c.id, spell: sp.id, level: L, targets: victims.map((v) => v.id),
    at: mode === 'cell' ? intent.cell : center ? { x: center.x, y: center.y } : undefined,
  };
  if (mode === 'cell') { fxEv.src = { x: c.x, y: c.y }; fxEv.dst = { ...intent.cell! }; }
  events.push(fxEv);
  if (useFree && !payLater) log(s, 'combat', `${c.name} usa o uso grátis de ${sp.name} (volta no descanso longo).`);
  if (price) log(s, 'combat', `${c.name} gasta ${price} ponto${price > 1 ? 's' : ''} de feitiçaria: ${META.filter((m) => meta.has(m.id)).map((m) => m.name).join(' e ')} (restam ${leftOf(c, 'sp')}).`);
  if (s.rules.domainMagic !== false && DOMAIN_BLOCKED[sp.id]) log(s, 'combat', `⚠ ${sp.name} no domínio: ${DOMAIN_BLOCKED[sp.id]}.`);
  if (s.rules.domainMagic !== false && REVIVAL_SPELLS.includes(sp.id)) log(s, 'combat', `⚠ Quem estava morto havia 24 horas ou mais volta com uma loucura indefinida (o mestre rola).`);
  // magia de ataque: a concentração só troca se acertar (errou, a anterior continua)
  const lasts = spellTtl(sp) && spellTtl(sp)! * (meta.has('long') ? 2 : 1);
  // bruxaria e marca trazidas de um alvo que caiu, e as magias repetidas, seguem na mesma concentração
  const concentrate = () => { if (sp.concentration && !held) { endConcentration(s, c, `conjurou ${sp.name}`); c.concentration = sp.id; c.concEnds = lasts; } };
  const keep = SUSTAIN[sp.id];
  /** Marca no conjurador que a magia pode ser repetida nos próximos turnos. */
  const sustain = (on?: string) => {
    if (keep && !held && !c.effects?.some((e) => e.spell === sp.id && e.by === c.id)) addEffect(c, { spell: sp.id, name: sp.name, by: c.id, again: keep.cost, lvl: L, conc: !!sp.concentration || undefined, ttlEnds: sp.concentration ? undefined : lasts, on });
  };
  /** Dado de dano, com a Magia Potencializada. */
  const dmgRoll = (expr: string, cm: Crit = false) => {
    const rr = roll(expr, cm), low = meta.delete('empower') ? empower(c, rr.dice) : new Set<number>();
    if (!low.size) return rr;
    const dice = rr.dice.map((d, i) => (low.has(i) ? { ...d, value: rnd(d.sides) } : d)), total = rr.total + dice.reduce((n, d, i) => n + d.value - rr.dice[i].value, 0);
    return { ...rr, dice, rolls: dice.map((d) => d.value), total, text: `${rr.text} → ${total} (Potencializada)` };
  };
  const weaponKind = () => attackInfo(c).damageType;
  const type = (choice?.type ?? sp.damageType ?? '').replace(/^da arma$/, weaponKind).replace(/ ou .*/, '');
  const blow: Blow = { by: c, magic: true, type, slot: L, school: sp.school };
  if (!payLater) { concentrate(); if (keep && !keep.dice) sustain(sp.id === 'heat_metal' ? victims[0]?.id : undefined); }
  const stats = castingStats(c, sp);
  const first = victims.find((v) => v.id !== c.id);
  if (first) c.facing = Math.atan2(first.x - c.x, first.y - c.y);
  const upTxt = payment >= 2 && L > sp.level ? ` (espaço de ${L}º nível)` : '';
  const names = victims.map((v) => v.name).join(', ');
  const oneRay = kind === 'attack' && spellRays(sp, c.level, L) > 1; // cada linha já diz o alvo do raio
  const head = `✦ ${c.name} conjura ${sp.name}${upTxt}${names && mode !== 'self' && !oneRay ? ` em ${names}` : ''}`;
  const conc = !!sp.concentration;

  /** O que a magia deixa em quem falhou no teste ou foi atingido; devolve o texto para o registro. */
  const aftermath = (t: Creature, plain: boolean): string => {
    const A = AFTER[sp.id];
    let cond = choice?.cond ?? A?.cond ?? (plain && !A ? sp.name : undefined);
    const shove = sp.id === 'eldritch_blast' ? (c.invocations?.includes('Explosão Repulsiva') ? 2 : 0) : A?.push ?? 0;
    const moved = shove && !['huge', 'gargantuan'].includes(t.stat?.size ?? '') ? push(s, c, t, shove, events) : 0;
    const tail = moved ? ` (${shove > 0 ? 'empurrado' : 'puxado'} ${fmtM(moved)})` : '';
    if (A?.flee) {
      const o = s.combat?.order.find((x) => x.creatureId === t.id);
      if (!o || o.reactionUsed || !canAct(t)) return tail;
      o.reactionUsed = true;
      return ` (foge ${fmtM(push(s, c, t, Math.floor(speedOf(t, s.rules) / 5), events))})`;
    }
    if (FORMS[sp.id]) {
      const m = BUILTIN_MONSTERS.find((x) => x.id === choice?.id);
      return m && transform(s, t, m, { spell: sp.id, name: sp.name, by: c.id, conc, lvl: L, ttlEnds: conc ? undefined : lasts, again: t.id === c.id ? keep?.cost : undefined }) ? ` (vira ${m.name})` : ' (sem efeito)';
    }
    if (A?.noReaction) { const o = s.combat?.order.find((x) => x.creatureId === t.id); if (o) o.reactionUsed = true; }
    if (!cond) return tail;
    const ab = sp.save ?? 'con', own = A?.fx?.ttlOwnEnds !== undefined || !!A?.fx?.ttlStart, fx = spellFx(sp, L, choice);
    if (fx.retry) fx.retry = { ...fx.retry, dc: stats.dc };
    if (A?.control && !immuneTo(t, cond)) {
      takeControl(s, c, t, { spell: sp.id, name: sp.name, by: c.id, cond, conc, lvl: L, control: true, onHit: A.onHit === 'save' ? { ab, dc: stats.dc } : undefined, ttlEnds: conc ? undefined : lasts }, dropEffect, addEffect);
      return ` (${cond}: obedece a ${c.name})`;
    }
    if (sp.id === 'contagion') fx.tally = { ...DISEASE[choice!.id], name: choice!.label };
    const took = addEffect(t, {
      spell: sp.id, name: sp.name, by: c.id, cond, conc, lvl: L, ttlEnds: conc || own ? undefined : lasts,
      retry: A?.retry ? { ab, dc: stats.dc, unseen: A.retry === 'unseen' || undefined, dmg: A.later ? spellDamage(sp, c, L) ?? undefined : undefined, type: A.later ? type : undefined } : undefined,
      escape: cond === 'impedido' && !A?.retry ? stats.dc : undefined,
      onHit: A?.onHit === 'save' ? { ab, dc: stats.dc, adv: sp.id === 'tashas_hideous_laughter' || undefined } : A?.onHit, ...A?.fx, ...fx,
    });
    return `${took ? ` (${cond})` : ` (imune a ${cond})`}${tail}`;
  };

  // Raio de Bruxa mantido: o dano vem sem novo ataque
  if (held && keep?.dice && victims[0]) {
    const t = victims[0], rr = dmgRoll(keep.dice), [amt, note] = adjustDamage(t, rr.total, type, true, false, { spell: true, by: c });
    log(s, 'combat', `✦ ${c.name} mantém ${sp.name}: ${t.name} sofre ${amt} de dano ${type}${note} [${rr.text}].`);
    events.push({ k: 'dice', to: 'all', who: c.name, id: c.id, label: `Dano de ${sp.name} em ${t.name}`, value: rr.total, detail: `${amt} de dano ${type}${note} [${rr.text}]`, tone: 'bad', faces: rr.dice, mod: rr.mod });
    damage(s, t, amt, events, false, blow);
    return { ok: true, events };
  }
  // Mão de Bigby: agarra (e depois esmaga) ou empurra com a Força da própria mão (26)
  if (sp.id === 'bigbys_hand' && choice!.id !== 'fist') {
    const t = victims[0], held2 = t.effects?.find((e) => e.spell === 'bigby_grip' && e.by === c.id);
    if (payLater) { pay(); concentrate(); }
    sustain();
    if (choice!.id === 'grab' && held2) {
      const rr = dmgRoll(`${2 + 2 * (L - 5)}d6+${mod(abilityScore(c, stats.ability as Ability))}`), [amt, note] = adjustDamage(t, rr.total, 'contundente');
      log(s, 'combat', `${head}: a mão esmaga ${t.name}, ${amt} de dano contundente${note} [${rr.text}].`);
      damage(s, t, amt, events, false, blow);
      return { ok: true, events };
    }
    const r = d20(), theirs = skillRoll(s, t, skillBonus(t, 'athletics') >= skillBonus(t, 'acrobatics') ? 'athletics' : 'acrobatics').total, won = r.value + 8 > theirs;
    log(s, 'combat', `${head}: Força ${r.value + 8} contra ${theirs} de ${t.name} — ${won ? (choice!.id === 'grab' ? 'agarrado' : 'empurrado') : 'resiste'}.`);
    events.push({ k: 'dice', to: 'all', who: c.name, id: c.id, label: `${sp.name} contra ${t.name}`, value: r.value + 8, detail: `d20 ${r.value} +8 vs ${theirs}`, faces: d20Faces(r), mod: 8, vs: theirs, vsLabel: t.name, tone: won ? 'good' : 'bad', outcome: won ? 'pass' : 'fail' });
    if (won && choice!.id === 'grab') addEffect(t, { spell: 'bigby_grip', name: sp.name, by: c.id, conc, cond: 'agarrado', escape: stats.dc });
    else if (won) push(s, c, t, 1 + Math.max(0, mod(abilityScore(c, stats.ability as Ability))), events);
    return { ok: true, events };
  }

  if (kind === 'attack') {
    const ranged = sp.attack === 'ranged';
    // raios separados (Rajada Mística, Raio Ardente): cada um com o próprio ataque, divididos entre os alvos
    const rays = spellRays(sp, c.level, L), n = victims.length;
    const shots = victims.flatMap((_, i) => Array<number>(Math.floor(rays / n) + (i < rays % n ? 1 : 0)).fill(i));
    const cha = sp.id === 'eldritch_blast' && c.invocations?.includes('Explosão Agonizante') ? mod(abilityScore(c, 'cha')) : 0;
    // Arma Espiritual e afins: dano + modificador de conjuração
    const dm = (healAddsMod(sp) ? mod(abilityScore(c, stats.ability as Ability)) : 0) + cha;
    const bonus = damageBonus(c, sp, type);
    let paid = !payLater, once = bonus.v;
    shots.forEach((shot, k) => {
      const i = victims[shot].dead ? victims.findIndex((v) => !v.dead) : shot;
      if (i < 0) return;
      const t = victims[i], num = rays > 1 ? ` (raio ${k + 1} de ${rays})` : '', at = `${sp.name}${num} contra ${t.name}`;
      const { r, bl, total, ac, crit, hit, extraMod, advTxt, sec, caTxt } = rollAttack(s, c, t, stats.attack, events, { ranged, lane: lanes[i], from: 20, edge: sp.id === 'shocking_grasp' && ['medium', 'heavy'].includes(wearing(t) ?? '') ? 'armadura de metal' : undefined });
      // cada raio tem a própria animação (o primeiro já entrou na lista)
      const shotFx = k ? { ...fxEv } : fxEv;
      Object.assign(shotFx, { targets: [t.id], at: { x: t.x, y: t.y }, hit });
      if (k) events.push(shotFx);
      events.push({ k: 'attack', id: c.id, target: t.id });
      events.push({
        k: 'dice', to: 'all', who: c.name, id: c.id, label: at, value: total, detail: `d20 ${r.value} ${fmtMod(stats.attack)} vs ${caTxt}${advTxt}`,
        tone: hit ? 'good' : 'bad', acHidden: sec > 0 || undefined, acBreak: sec === 2 || undefined, faces: d20Faces(r), mod: stats.attack + bl.v + extraMod, vs: sec === 1 ? undefined : ac, vsLabel: 'CA', outcome: crit ? 'crit' : r.value === 1 ? 'fumble' : hit ? 'hit' : 'miss',
      });
      const line = `${k ? `✦ ${sp.name}` : head}${num}${rays > 1 ? ` contra ${t.name}` : ''}`;
      if (!hit) {
        const kept = !paid && k === shots.length - 1 && (payment >= 2 || useFree) ? ' O espaço de magia não é gasto.' : '';
        log(s, 'combat', `${line}: ataque ${r.value}${fmtMod(stats.attack)} = ${total} vs ${caTxt} — ${r.value === 1 ? 'FALHA CRÍTICA' : 'errou'}.${advTxt}${kept}`);
        events.push({ k: 'miss', id: t.id });
        return;
      }
      if (!paid && (core?.slot_spent ? core.slot_spent(true, hit) : hit)) {
        paid = true;
        pay();
        if (useFree) log(s, 'combat', `${c.name} usa o uso grátis de ${sp.name} (volta no descanso longo).`);
        concentrate();
        sustain(keep?.dice ? t.id : undefined);
      }
      const cm = critMode(s, crit), faces: DieFace[] = [], notes: string[] = [], lines: string[] = [];
      let rolled = 0, dealt = 0;
      const hurt = (expr: string, type: string, plus: number, name = '') => {
        const rr = dmgRoll(expr, cm), raw = Math.max(0, rr.total + plus), [amt, note] = adjustDamage(t, raw, type, true, false, { spell: true, by: c });
        faces.push(...rr.dice);
        if (note) notes.push(`${why(note)} (${type})`);
        rolled += raw; dealt += amt;
        lines.push(`${amt} de dano ${type}${note} [${rr.text}${plus ? ` ${fmtMod(plus)}` : ''}${name && `, ${name}`}]`);
      };
      const expr = spellDamage(sp, c, L);
      if (expr) { hurt(expr, type, dm + once, once ? bonus.name : ''); once = 0; }
      const riders = ridersFor(c, t, false, ranged);
      for (const e of riders) { const d = riderDamage(e.spell, e.lvl ?? 1); hurt(d.dice, e.type ?? d.type, 0, e.name); }
      if (t.effects?.some((e) => e.cursed === 'harm' && e.by === c.id)) hurt('1d8', 'necrótico', 0, 'Rogar Maldição');
      let after = '';
      if (AFTER[sp.id]?.save) {
        const save = rollSave(s, t, sp.save ?? 'con', stats.dc, events, `Resistência de ${AB_NAME[sp.save ?? 'con']} contra ${sp.name}`, magicResistant(t), { magic: true, by: c, single: true, cond: AFTER[sp.id].cond });
        after = `; ${save.text} vs CD ${stats.dc}${save.ok ? ' (resiste)' : aftermath(t, false)}`;
      } else after = aftermath(t, !expr);
      log(s, 'combat', `${line}: ${crit ? 'CRÍTICO' : 'acerta'} (${r.value}${fmtMod(stats.attack)} = ${total} vs ${caTxt})${lines.length ? ` — ${lines.join(' + ')}` : ''}${after}.${advTxt}`);
      if (!lines.length) return;
      events.push({ k: 'dice', to: 'all', who: c.name, id: c.id, label: `${crit ? 'Dano CRÍTICO' : 'Dano'} em ${t.name}`, value: rolled, detail: lines.join(' + '), tone: 'bad', faces, mod: rolled - faceSum(faces) - topSum(faces, cm), top: topSum(faces, cm) || undefined,
        applied: dealt !== rolled ? [{ who: t.name, amount: dealt, why: notes.join('; ') }] : undefined });
      damage(s, t, dealt, events, crit, { ...blow, attack: true, melee: !ranged });
      if (sp.id === 'vampiric_touch' && dealt > 1) {
        const got = restore(c, Math.floor(dealt / 2));
        if (got) { log(s, 'combat', `${c.name} drena ${got} PV.`); events.push({ k: 'heal', id: c.id, amount: got }); }
      }
      if (sp.id === 'melfs_acid_arrow' && !t.dead) addEffect(t, { spell: sp.id, name: sp.name, by: c.id, cond: 'corroído por ácido', ttlOwnEnds: 1, retry: { dc: 0, dmg: `${L}d4`, type } });
      if (sp.id === 'chill_touch' && isUndead(t)) addEffect(t, { spell: 'chill_dread', name: sp.name, by: c.id, cursed: 'attack', ttlEnds: 2 });
      if (!ranged) thorns(s, t, c, events);
    });
    return { ok: true, events };
  }

  if (kind === 'save') {
    const ab = sp.save!;
    const expr = AFTER[sp.id]?.later ? null : spellDamage(sp, c, L);
    const half = /metade/i.test(sp.desc);
    // dois tipos de dano (Coluna de Chamas): cada um com os seus dados e a sua resistência
    const kinds = type.split(' + '), terms = (expr ?? '').split('+');
    const split = expr && kinds.length > 1 && terms.length > 1 ? kinds.map((k, i) => ({ type: k, rr: dmgRoll(i === kinds.length - 1 ? terms.slice(i).join('+') : terms[i]) })) : null;
    const dmg = !expr ? null : split ? { total: split.reduce((n, p) => n + p.rr.total, 0), text: split.map((p) => `${p.rr.text} ${p.type}`).join(' + '), dice: split.flatMap((p) => p.rr.dice) } : dmgRoll(expr);
    const bonus = dmg ? damageBonus(c, sp, type) : { v: 0, name: '' };
    const safe = spared(c, sp, victims, meta.has('careful')), charm = ['charm_person', 'dominate_person', 'dominate_beast', 'dominate_monster'].includes(sp.id) && inFight;
    const weak = victims.find((v) => !!v.hostile !== !!c.hostile)?.id;
    const lines: string[] = [];
    const hits: [Creature, number][] = [], drained: [Creature, number][] = [];
    const applied: { who: string; amount: number; why?: string }[] = [];
    for (const t of victims) {
      const friend = !!t.hostile === !!c.hostile, sculpted = safe.sculpt.has(t.id);
      const { ok, text } = sculpted || safe.careful.has(t.id) ? { ok: true, text: sculpted ? '(Esculpir Magias)' : '(Magia Cuidadosa)' }
        : friend && VOLUNTARY.includes(sp.id) ? { ok: false, text: '(aceita)' }
        : rollSave(s, t, ab, stats.dc, events, `Resistência de ${AB_NAME[ab]} contra ${sp.name}`, magicResistant(t) || (charm && !friend),
          { magic: true, by: c, type, cond: AFTER[sp.id]?.cond, single: !area && victims.length === 1, hinder: (meta.has('height') && t.id === weak) || (sp.id === 'blight' && typeOf(t).includes('planta')) || (sp.id === 'shatter' && isConstruct(t)) });
      let line = `${t.name} ${text}: ${ok ? 'passou' : 'falhou'}`;
      if (dmg) {
        const cut = (n: number) => (sculpted ? 0 : harmAfterSave(s, t, n, ok, half, ab, { magic: true, graze: potentCantrip(c, sp), single: !area && victims.length === 1 }));
        const color = sp.id === 'prismatic_spray' ? PRISM[Math.min(6, rnd(8) - 1)] : undefined;
        const parts = split?.map((p, i) => adjustDamage(t, cut(p.rr.total + (i ? 0 : bonus.v)), p.type, true, false, { spell: true, by: c }))
          ?? [color && !color.type ? [0, ''] as [number, string] : adjustDamage(t, cut(dmg.total + bonus.v), color?.type ?? type, true, false, { spell: true, by: c })];
        const amt = parts.reduce((n, p) => n + p[0], 0), note = parts.map((p) => p[1]).join('');
        if (color) {
          line += ` (raio ${color.name}${color.type ? `: ${color.type}` : ''})`;
          if (!ok && color.cond) { addEffect(t, { spell: sp.id, name: sp.name, by: c.id, cond: color.cond, ttlEnds: 10, retry: { ab: color.cond === 'cego' ? 'wis' : 'con', dc: stats.dc }, tally: color.cond === 'impedido' ? { cond: 'petrificado' } : undefined }); line += ` (${color.cond})`; }
        }
        line += ` — ${amt} de dano${note}`;
        if (amt > 0) hits.push([t, amt]);
        applied.push({ who: t.name, amount: amt, why: [ok ? (half ? 'passou no teste: metade' : 'passou no teste: nada') : 'falhou no teste', why(note)].filter(Boolean).join('; ') });
      }
      if (!ok && sp.id === 'divine_word') {
        const doom = divineWord(t.hp);
        if (doom === 'morre') hits.push([t, t.hp + (t.tempHp ?? 0)]);
        else if (doom) addEffect(t, { spell: sp.id, name: sp.name, by: c.id, cond: doom, ttlEnds: 100 });
        line += doom ? ` (${doom})` : ' (PV demais: sem efeito)';
      } else if (!ok && sp.id === 'harm') {
        const lost = Math.min(t.maxHp - 1, hits.at(-1)?.[1] ?? 0);
        if (lost > 0) { drained.push([t, lost]); line += ` (PV máximos −${lost} por 1 hora)`; }
      } else if (!ok && sp.id !== 'prismatic_spray') line += aftermath(t, !dmg);
      lines.push(line);
    }
    log(s, 'combat', `${head} (CD ${stats.dc} de ${AB_NAME[ab]}${dmg ? `, dano ${dmg.text}${split ? '' : ` ${type}`}${bonus.v ? ` +${bonus.v} (${bonus.name})` : ''}` : ''})${lines.length ? `: ${lines.join('; ')}` : ''}${Z ? `${lines.length ? '; ' : ': '}a área fica no mapa` : ''}.`);
    if (Z && at) openZone(s, c, sp, L, at, intent.option === 'along', type || undefined);
    else if (Z) openZone(s, c, sp, L, c, false, type || undefined);
    if (dmg && hits.length) {
      events.push({ k: 'dice', to: 'all', who: c.name, id: c.id, label: `Dano de ${sp.name}${hits.length === 1 ? ` em ${hits[0][0].name}` : ''}`, value: dmg.total, detail: `${dmg.total} de dano ${type} [${dmg.text}]${half ? ' (metade em quem passou)' : ''}`, tone: 'bad', faces: dmg.dice, mod: dmg.total - faceSum(dmg.dice),
        applied: applied.length > 1 || applied.some((a) => a.amount !== dmg.total) ? applied : undefined });
      for (const [t, amt] of hits) damage(s, t, amt, events, false, blow);
      // Dedo da Morte: o humanoide morto se ergue sob o comando de quem conjurou
      if (sp.id === 'finger_of_death') for (const [t] of hits) if (t.dead && typeOf(t).includes('humanoide')) {
        const [z] = summon(s, c, BUILTIN_MONSTERS.filter((m) => m.id === 'zombie'), sp.id, false, t);
        if (z) log(s, 'combat', `${t.name} se ergue como zumbi sob o comando de ${c.name}.`);
      }
    } else for (const [t, amt] of hits) damage(s, t, amt, events, false, blow);
    for (const [t, lost] of drained) if (!t.dead) addEffect(t, { spell: sp.id, name: sp.name, by: c.id, hp: -lost, cond: 'debilitado', ttlEnds: 600 });
    return { ok: true, events };
  }

  if (kind === 'heal') {
    // cura em área só pega os aliados (até o máximo da magia)
    // (primeiro os mais feridos; a cura que parte do conjurador também vale para ele)
    if (area) {
      if (area.fromSelf && !victims.includes(c)) victims.push(c);
      victims = victims.filter((v) => !!v.hostile === !!c.hostile).sort((a, b) => (b.maxHp - b.hp) - (a.maxHp - a.hp)).slice(0, maxTargets(sp, L || 1));
    }
    const expr = spellHeal(sp, L)!;
    const m = healAddsMod(sp) ? mod(abilityScore(c, stats.ability as Ability)) : 0;
    const parts: string[] = [];
    let pool = 700;
    for (const t of victims) {
      if (t.stat && /morto-vivo|constructo/i.test(t.stat.type)) { parts.push(`${t.name}: sem efeito`); continue; }
      if (t.effects?.some((e) => e.noHeal || e.spell === 'chill_touch')) { parts.push(`${t.name} não recupera PV agora`); continue; }
      // Palavra de Poder: Curar recupera tudo; Cura em Massa divide 700 PV
      const more = healBonus(c, t, L), r = roll(more.max ? String(maxOfDice(expr)) : expr);
      const amount = !/\d/.test(expr) ? t.maxHp : sp.id === 'mass_heal' ? Math.min(pool, t.maxHp - t.hp) : Math.max(0, r.total + m + more.plus);
      pool -= amount;
      const before = t.hp;
      restore(t, amount);
      if (HEALS_COND[sp.id]) cure(s, t, HEALS_COND[sp.id]);
      if (sp.id === 'regenerate') addEffect(t, { spell: sp.id, name: sp.name, by: c.id, regen: 1, cond: sp.name, ttlEnds: lasts ?? 600 });
      if (more.self) { const got = restore(c, more.self); if (got) { parts.push(`${c.name} +${got} PV (Curandeiro Abençoado)`); events.push({ k: 'heal', id: c.id, amount: got }); } }
      parts.push(`${t.name} +${t.hp - before} PV`);
      events.push({ k: 'dice', to: 'all', who: c.name, id: c.id, label: `${sp.name} em ${t.name}`, value: amount, detail: `${r.text}${m ? ` ${fmtMod(m)}` : ''}`, tone: 'good', faces: r.dice, mod: r.mod + m + more.plus, outcome: 'heal' });
      if (t.hp > before) events.push({ k: 'heal', id: t.id, amount: t.hp - before });
    }
    log(s, 'combat', `${head}: ${parts.join(', ')}.`);
    return { ok: true, events };
  }

  if (kind === 'auto') {
    if (Z && at) {
      openZone(s, c, sp, L, at);
      log(s, 'combat', `${head}: a área fica no mapa e corta quem entrar ou começar o turno nela.`);
      return { ok: true, events };
    }
    // Mísseis Mágicos: acertam sempre; os dardos são divididos entre os alvos
    const darts = sp.id === 'magic_missile' ? 3 + (L - 1) : 0;
    const expr = darts ? '1d4+1' : spellDamage(sp, c, L)!;
    const r = dmgRoll(expr), plus = damageBonus(c, sp, type).v;
    if (plus) { r.total += plus; r.text += ` +${plus} (Evocação Potencializada)`; }
    const parts: string[] = [];
    victims.forEach((t, i) => {
      const n = darts ? Math.floor(darts / victims.length) + (i < darts % victims.length ? 1 : 0) : 1;
      const guarded = darts > 0 && (!!t.effects?.some((e) => e.spell === 'shield') || shieldUp(s, t));
      const [amt, note] = guarded ? [0, ' (Escudo Arcano)'] : adjustDamage(t, r.total * n, type, true, false, { spell: true, by: c });
      parts.push(`${t.name} ${amt}${darts ? ` (${n} dardo${n > 1 ? 's' : ''})` : ''}${note}`);
      events.push({ k: 'dice', to: 'all', who: c.name, id: c.id, label: `Dano de ${sp.name} em ${t.name}`, value: r.total * n, detail: `${amt} de dano ${sp.damageType ?? ''} [${n > 1 ? `${n} × ` : ''}${r.text}]`, tone: 'bad', faces: r.dice, mod: r.total - faceSum(r.dice), times: n > 1 ? n : undefined,
        applied: amt !== r.total * n ? [{ who: t.name, amount: amt, why: why(note) }] : undefined });
      damage(s, t, amt, events, false, blow);
      if (sp.id === 'heat_metal' && !t.dead) {
        const save = rollSave(s, t, 'con', stats.dc, events, `Resistência de Con contra ${sp.name}`, magicResistant(t), { magic: true, by: c, single: true });
        if (!save.ok) { addEffect(t, { spell: 'burning_grip', name: sp.name, by: c.id, cond: 'queimando as mãos', saveDis: undefined, checkDis: ['all'], disNext: true, ttlStart: true }); parts.push(`${t.name} falha em Con e ataca com desvantagem`); }
      }
    });
    log(s, 'combat', `${head}: ${parts.join(', ')} de dano ${sp.damageType ?? ''} [${r.text}].`);
    return { ok: true, events };
  }

  if (kind === 'buff') {
    const B = BUFFS[sp.id];
    const extra = Math.max(0, L - sp.level);
    for (const t of victims) {
      addEffect(t, { spell: sp.id, name: sp.name, by: c.id, conc, ac: B.ac, d4: B.d4, cond: B.cond, ttlStart: B.ttlStart, lvl: L, ttlEnds: conc || B.ttlStart ? undefined : lasts });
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
    const feast = sp.id === 'heroes_feast' ? roll('2d10').total : 0;
    const ttl = conc ? undefined : lasts, fx = spellFx(sp, L, choice);
    const label = choice?.cond ?? E.cond ?? (E.note ? `${sp.name} (${E.note})` : sp.name);
    const parts: string[] = [];
    if (E.special === 'pool') {
      // Sono / Leque Cromático: soma de PV, das criaturas mais fracas para as mais fortes
      const base = sp.id === 'sleep' ? `${5 + 2 * extra}d8` : `${6 + 2 * extra}d10`;
      const r = roll(base);
      let pool = r.total;
      const list = victims.filter((v) => !v.dead && v.hp > 0 && !(sp.id === 'sleep' && (/morto-vivo|constructo/i.test(v.stat?.type ?? '') || immuneTo(v, 'enfeitiçado') || ['elf', 'half_elf'].includes(v.raceId ?? '')))).sort((a, b) => a.hp - b.hp);
      for (const t of list) {
        if (t.hp > pool) break;
        pool -= t.hp;
        addEffect(t, { spell: sp.id, name: sp.name, by: c.id, cond: label, ttlEnds: sp.id === 'sleep' ? 10 : 2 });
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
        const ward = effect(t, 'death_ward');
        if (t.hp <= 100 && ward) { dropEffect(t, ward); parts.push(`${t.name} é salvo pela Proteção contra a Morte`); }
        else if (t.hp <= 100) {
          events.push({ k: 'hit', id: t.id, amount: t.hp, crit: true });
          t.hp = 0; t.dead = true; t.conditions = ['morto'];
          leaveCombat(s, t.id, events);
          parts.push(`${t.name} morre na hora`);
        }
        else parts.push(`${t.name} tem mais de 100 PV e resiste`);
        continue;
      }
      if (E.special === 'dispel') {
        // magia de nível maior que o espaço: teste do atributo de conjuração, CD 10 + nível
        const beats = (lvl: number, name: string) => {
          if (lvl <= L) return true;
          const r = d20(), tot = r.value + mod(abilityScore(c, stats.ability as Ability));
          parts.push(`${name} (${lvl}º nível): ${tot} vs CD ${10 + lvl}${tot >= 10 + lvl ? '' : ', resiste'}`);
          return tot >= 10 + lvl;
        };
        const gone = (t.effects ?? []).filter((e) => !!SPELL[e.spell] && beats(e.lvl ?? SPELL[e.spell].level, e.name));
        for (const e of gone) { dropEffect(t, e); settleConcentration(s, e.by, e.spell); }
        const lost = gone.map((e) => e.name);
        if (t.summon && beats(SPELL[t.summon.spell]?.level ?? 1, t.name)) { lost.push('a própria forma'); dismiss(s, t.summon.by, t.summon.spell); }
        // sem nada na criatura, desfaz a área em que ela está
        if (!lost.length) for (const z of zonesAt(s, t.sceneId, t.x, t.y)) if (beats(z.lvl, z.name)) { s.zones = s.zones!.filter((o) => o !== z); lost.push(z.name); settleConcentration(s, z.by, z.spell); }
        parts.push(lost.length ? `${t.name} perde ${lost.join(', ')}` : `nada a dissipar em ${t.name}`);
        continue;
      }
      if (E.special === 'uncurse' || (E.special === 'restore' && choice!.id === 'curse')) {
        const bad = (t.effects ?? []).filter((e) => ['bestow_curse', 'hex', 'contagion'].includes(e.spell));
        for (const e of bad) { dropEffect(t, e); settleConcentration(s, e.by, e.spell); }
        parts.push(bad.length ? `${t.name} livre de ${bad.map((e) => e.name).join(', ')}` : `${t.name} não tem maldição`);
        continue;
      }
      if (E.special === 'restore') {
        const kind = choice!.id, worn = (t.effects ?? []).filter((e) => (e.hp ?? 0) < 0 || e.spell === 'feeblemind' || e.spell === 'ray_of_enfeeblement');
        const had = kind === 'charm' ? cure(s, t, ['enfeitiçado', 'petrificado']) : kind === 'drain' ? worn.map((e) => e.name) : t.exhaustion ? ['um nível de exaustão'] : [];
        if (kind === 'drain') for (const e of worn) dropEffect(t, e);
        if (kind === 'exhaustion' && t.exhaustion) t.exhaustion--;
        parts.push(had.length ? `${t.name} livre de ${had.join(', ')}` : `${t.name} não tinha esse mal`);
        continue;
      }
      if (E.special === 'form') {
        const m = BUILTIN_MONSTERS.find((x) => x.id === choice?.id);
        parts.push(m && transform(s, t, m, { spell: sp.id, name: sp.name, by: c.id, conc, lvl: L, ttlEnds: ttl, again: t.id === c.id ? keep?.cost : undefined }, true) ? `${t.name} vira ${m.name}` : `${t.name} não muda`);
        continue;
      }
      if (E.special === 'move') {
        // Telecinésia: atributo de conjuração contra Força
        const a = d20(), b = d20(), mine = a.value + mod(abilityScore(c, stats.ability as Ability)), theirs = b.value + mod(abilityScore(t, 'str')), won = t.id === c.id || mine > theirs;
        events.push({ k: 'dice', to: 'all', who: c.name, id: c.id, label: `${sp.name} contra ${t.name}`, value: mine, detail: `d20 ${a.value} ${fmtMod(mine - a.value)} vs Força ${theirs}`, faces: d20Faces(a), mod: mine - a.value, vs: theirs, vsLabel: 'Força', tone: won ? 'good' : 'bad', outcome: won ? 'pass' : 'fail' });
        const how = !won ? 'resiste' : choice!.id === 'hold' ? 'fica preso no ar' : `move ${fmtM(push(s, c, t, choice!.id === 'push' ? 6 : -6, events))}`;
        if (won && choice!.id === 'hold') addEffect(t, { spell: 'telekinesis_hold', name: sp.name, by: c.id, conc, cond: 'impedido', ttlEnds: 2 });
        parts.push(`${mine} contra ${theirs} de ${t.name}: ${how}`);
        continue;
      }
      if (E.special === 'copy') {
        if (!/humanoide|besta/.test(typeOf(t))) { parts.push(`${t.name} não é besta nem humanoide`); continue; }
        dismiss(s, c.id, sp.id);
        const [o] = summon(s, c, BUILTIN_MONSTERS.slice(0, 1), sp.id, false);
        if (!o) { parts.push('não há espaço livre por perto'); continue; }
        const { id, x, y, facing, summon: by, ownerKey, hostile } = o, half = Math.max(1, Math.floor(t.maxHp / 2));
        Object.assign(o, structuredClone(t), { id, x, y, facing, summon: by, ownerKey, hostile, name: `${t.name} (simulacro)`, kind: 'npc', hp: half, maxHp: half, tempHp: 0, inventory: [], gold: 0, effects: [], conditions: [], concentration: undefined, form: undefined, creatureType: 'constructo' });
        parts.push(`um simulacro de ${t.name} obedece a ${c.name}`);
        continue;
      }
      if (E.special === 'items') {
        const [n, id] = sp.id === 'goodberry' ? [10, 'goodberry'] as const : [15, 'ration'] as const;
        for (let i = 0; i < n; i++) addToInventory(c, inst(id));
        parts.push(`${n} × ${ITEMS[id].name} na mochila de ${c.name}`);
        continue;
      }
      if (E.special === 'unlock') {
        const lock = sp.id === 'arcane_lock', around = lock ? [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => boxAt(s, c.sceneId, c.x + dx, c.y + dy))) : [], box = [...Object.values(s.containers), ...around.map((b) => b && boxOf(s, b.id))].filter((b) => !!b).filter((b) => (b.kind === 'chest' || b.kind === 'movel') && !!b.locked !== lock && b.sceneId === c.sceneId && dist(b.x, b.y, c.x, c.y) <= (lock ? 1 : 12)).sort((a, b) => dist(a.x, a.y, c.x, c.y) - dist(b.x, b.y, c.x, c.y))[0];
        if (box) { keepBox(s, box); box.locked = lock || undefined; box.dc = Math.min(30, (box.dc ?? LOCK_DC) + (lock ? 10 : box.dc && box.dc > 10 ? -10 : 0)); if (lock) box.open = false; }
        parts.push(box ? `${box.name} ${lock ? 'se tranca por magia' : 'se destranca com um estrondo'}` : `nada para ${lock ? 'trancar' : 'destrancar'} por perto`);
        continue;
      }
      if (E.special === 'detect') {
        const near = Object.values(s.creatures).filter((o) => o.id !== c.id && !o.dead && o.sceneId === c.sceneId && dist(o.x, o.y, c.x, c.y) <= 6);
        const found = sp.id === 'detect_magic' ? near.filter((o) => o.effects?.some((e) => SPELL[e.spell]) || o.summon || activeWorn(o).length).map((o) => o.name).concat((s.zones ?? []).filter((z) => z.sceneId === c.sceneId && dist(z.x, z.y, c.x, c.y) <= 6).map((z) => z.name))
          : sp.id === 'detect_evil_and_good' ? near.filter((o) => OUTSIDER.test(typeOf(o))).map((o) => `${o.name} (${typeOf(o)})`)
          : near.filter((o) => o.conditions.some((x) => ['envenenado', 'doente', 'febril', 'apodrecendo', 'convulsivo'].includes(x)) || /veneno/i.test(o.stat?.attacks.map((a) => a.damageType).join() ?? '')).map((o) => o.name);
        const msg = `${sp.name}: ${found.length ? found.join(', ') : 'nada a até 9 m'}.`;
        log(s, 'secret', msg, { to: addressOf(c) });
        events.push({ k: 'toast', to: addressOf(c), text: msg, tone: 'info' });
      }
      if (E.special === 'weather') {
        scn.weather = choice!.id as typeof scn.weather;
        parts.push(choice!.label.toLowerCase());
        continue;
      }
      if (E.special === 'time') {
        if (!s.combat) { parts.push('o tempo para em volta (o mestre narra)'); continue; }
        const n = rnd(4) + 1;
        addEffect(t, { spell: sp.id, name: sp.name, by: c.id, left: n - 1, cond: sp.name });
        parts.push(`${n} turnos seguidos`);
        continue;
      }
      if (E.remove) {
        const had = cure(s, t, E.remove);
        if (had.length) parts.push(`${t.name} livre de ${had.join(', ')}`);
      }
      if (E.special === 'stun' && t.hp > 150) { parts.push(`${t.name} tem mais de 150 PV e resiste`); continue; }
      if (!E.special || E.special === 'barkskin' || E.special === 'stun' || E.special === 'detect') {
        let ac = E.ac;
        if (E.special === 'barkskin') ac = Math.max(0, 16 - armorClass(t));
        const speed = E.speed === 'double' ? speedOf(t, s.rules) : E.speed;
        const took = addEffect(t, {
          spell: sp.id, name: sp.name, by: c.id, conc, cond: label, ac, speed, dodge: E.dodge, resist: E.resist, adv: E.adv, ttlEnds: ttl, again: t.id === c.id ? keep?.cost : undefined, ...fx,
          // Heroísmo guarda os PV temporários de cada turno; o resto, o nível do espaço
          lvl: sp.id === 'heroism' ? Math.max(1, mod(abilityScore(c, stats.ability as Ability))) : L,
          retry: E.special === 'stun' ? { ab: 'con', dc: stats.dc } : undefined,
          ...(sp.id === 'heroes_feast' ? { hp: feast } : {}),
        });
        parts.push(!took ? `${t.name} é imune a ${label}` : `${t.name}: ${label}${ac ? ` (+${ac} CA)` : ''}${speed ? ` (+${Math.round(speed * 0.3)} m)` : ''}`);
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

  if (SUMMONS[sp.id]) {
    log(s, 'combat', `${head}: ${callCreatures(s, c, sp.id, L, choice?.id)}${conc ? ' (concentração)' : ''}.`);
    joinSummons(s, events);
    events.push({ k: 'toast', to: 'all', text: `${c.name} conjura ${sp.name}`, tone: 'good' });
    return { ok: true, events };
  }
  if (Z) {
    openZone(s, c, sp, L, at ?? c, intent.option === 'along', type || undefined);
    log(s, 'combat', `${head}: a área fica no mapa${conc ? ' (concentração)' : ''}.`);
    events.push({ k: 'toast', to: 'all', text: `${c.name} conjura ${sp.name}`, tone: 'info' });
    return { ok: true, events };
  }
  log(s, 'combat', `${head}. ${sp.desc}${conc ? ' (concentração)' : ''} — o mestre aplica o efeito.`);
  events.push({ k: 'toast', to: 'all', text: `${c.name} conjura ${sp.name}`, tone: 'info' });
  return { ok: true, events };
}

/** Todas as casas da mesma porta (o portão da cidade ocupa várias). */
function sameDoor(sc: SceneData, x: number, y: number, t: string): number[] {
  const out = [y * sc.w + x];
  for (let k = 0; k < out.length && out.length < 24; k++) {
    const cx = out[k] % sc.w, cy = Math.floor(out[k] / sc.w);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const i = (cy + dy) * sc.w + cx + dx;
      if (tileAt(sc, cx + dx, cy + dy) === t && !out.includes(i)) out.push(i);
    }
  }
  return out;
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
  if (intent.t === 'power') return applyPower(s, intent, ctx);
  if (intent.t === 'auto') {
    const c = s.creatures[intent.id], a = AUTO.find((x) => x.id === intent.auto);
    if (!c || !owns(s, ctx, c.id) || !a?.who(c)) return fail('Essa habilidade não é dessa criatura.');
    (c.auto ??= {})[a.id] = !!intent.on;
    return { ok: true, events };
  }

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

  if (forDm(intent)) return applyDm(s, intent);

  switch (intent.t) {
    case 'attack': return applyAttack(s, intent, ctx);

    // ------------------------------------------------------------ movimento
    case 'move': {
      const c = s.creatures[intent.id];
      if (!c) return fail('Você não controla essa criatura.');
      const scene = s.scenes[c.sceneId];
      if (!scene || !Number.isInteger(intent.x) || !Number.isInteger(intent.y)) return fail('Não dá para andar ali.');
      let budget = Infinity;
      const force = ctx.isDm && !!intent.force;
      const stuck = !!c.dead || c.conditions.includes('inconsciente') || (!ctx.isDm && immobile(c));
      if (core) {
        const cb = s.combat;
        budget = core.movement(ctx.isDm, !!controllerKey(s, c) && controllerKey(s, c) === ctx.playerKey,
          stuck, isWalkableTile(tileAt(scene, intent.x, intent.y)),
          !!cb, !!cb?.order.some(o => o.creatureId === c.id), isTurnOf(s, c.id), c.sceneId === s.activeSceneId,
          !!s.rules.freeMoveOutOfCombat || !!s.canMove[c.id], force, speedOf(c, s.rules), cb?.dashFeet ?? 0, (cb?.movedSquares ?? 0) + riseCost(c, s.rules));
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
        if (stuck) return fail(`${c.name} não pode se mover.`);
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
      // caído: levanta antes de andar
      if (c.conditions.includes('caído') && path.length > 1) {
        if (s.combat && isTurnOf(s, c.id) && !force) s.combat.movedSquares += riseCost(c, s.rules);
        for (const e of (c.effects ?? []).filter((x) => x.cond === 'caído')) dropEffect(c, e);
        c.conditions = c.conditions.filter((x) => x !== 'caído');
        log(s, 'combat', `${c.name} se levanta.`);
      }
      // ataques de oportunidade: sair do alcance de um inimigo que ainda tem a reação
      let walk = path;
      if (s.combat && isTurnOf(s, c.id) && !force && s.rules.opportunityAttacks !== false) {
        const stop = opportunityAttacks(s, c, path, events);
        if (stop >= 0) walk = path.slice(0, stop + 1);
      }
      if (!force) {
        const stop = crossZones(s, c, walk, events);
        if (stop >= 0) walk = walk.slice(0, stop + 1);
        // parou no meio do caminho: não fica na casa de um aliado
        while (walk.length > 1 && !isFinite(r.cost[walk[walk.length - 1].y * r.w + walk[walk.length - 1].x])) walk = walk.slice(0, -1);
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

    // ------------------------------------------------------------ furto (Prestidigitação)
    case 'steal': {
      const thief = s.creatures[intent.id], victim = s.creatures[intent.target];
      if (!thief || !victim || !owns(s, ctx, thief.id)) return fail('Furto inválido.');
      if (!canAct(thief)) return fail(`${thief.name} não pode agir agora.`);
      if (victim.dead) return fail('Alvo morto: use "Saquear".');
      if (victim.sceneId !== thief.sceneId) return fail(`${victim.name} não está neste lugar.`);
      if (dist(thief.x, thief.y, victim.x, victim.y) > 1) return fail('Chegue ao lado do alvo para furtar.');
      const R = s.rules.steal;
      if (s.combat && s.combat.order.some((o) => o.creatureId === thief.id)) {
        if (!isTurnOf(s, thief.id)) return fail(ctx.isDm ? `Não é a vez de ${thief.name}.` : 'Não é o seu turno.');
        if (R.costsActionInCombat && s.combat.actionUsed) return fail('Já usou a ação neste turno.');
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
      if (R.costsActionInCombat && s.combat && isTurnOf(s, thief.id)) s.combat.actionUsed = true;
      const { r: tr, bonus, total, text: rolled } = skillRoll(s, thief, 'sleight', { dis: target?.equipped && R.equippedDisadvantage ? 'item em uso' : undefined });
      let dc: number, dcText: string;
      if (R.dc === 'contest') {
        const seek = skillRoll(s, victim, 'perception');
        dc = seek.total;
        dcText = `Percepção de ${victim.name}: d20 ${seek.text} = ${dc}`;
      } else {
        dc = passivePerception(victim);
        dcText = `Percepção passiva ${dc}`;
      }
      // penumbra (ou só a visão no escuro) atrapalha quem tenta perceber: desvantagem, ou −5 na passiva
      // mesma cena (conferido acima): a grade da vítima usa a largura da cena dela
      const seen = visionGrid(s, victim)[thief.y * s.scenes[victim.sceneId].w + thief.x];
      if (seen !== SEEN_FULL) { dc -= 5; dcText += seen ? ' −5 (penumbra)' : ' −5 (não vê)'; }
      const out = victim.conditions.includes('inconsciente');
      if (out) dcText += ' (inconsciente: não percebe)';
      const success = out || total >= dc;
      const what = gold ? 'moedas' : ITEMS[target!.it.itemId].name;
      const thiefTo = addressOf(thief);
      const detail = `d20 ${rolled} = ${total} vs ${dcText}`;
      events.push({ k: 'dice', to: thiefTo, who: thief.name, label: 'Prestidigitação', value: total, detail, tone: success ? 'good' : 'bad', faces: d20Faces(tr), mod: bonus });
      if (thiefTo !== 'dm') events.push({ k: 'dice', to: 'dm', who: thief.name, label: 'Prestidigitação (furto)', value: total, detail, tone: success ? 'good' : 'bad', faces: d20Faces(tr), mod: bonus });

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
      const box = boxOf(s, intent.container);
      const corpse = s.creatures[intent.container];
      const at = box ?? corpse ? boxCell(box ?? corpse, c) : undefined, tx = at?.x, ty = at?.y;
      if (tx === undefined || ty === undefined || (box ?? corpse)!.sceneId !== c.sceneId) return fail('Não há nada aqui.');
      if (corpse && (!corpse.dead || !s.rules.corpsesLootable)) return fail('Não dá para saquear isso.');
      if (!ctx.isDm && (dist(c.x, c.y, tx, ty) > 1 || (box && !atHand(s.scenes[c.sceneId], box, c)))) return fail('Chegue mais perto.');
      let wait = 0;
      if (box) {
        let how = 'abriu';
        if (box.locked && !ctx.isDm && !hasKey(c)) {
          const cb = s.combat, fighting = !!cb?.order.some((o) => o.creatureId === c.id), quick = quickHands(c) && !cb?.bonusUsed;
          if (!hasTools(c)) return fail('Está trancado: só dá para abrir com as Ferramentas de Ladrão.');
          if (c.dead || !canAct(c)) return fail(`${c.name} não consegue agir agora.`);
          if (fighting && !isTurnOf(s, c.id)) return fail('Não é o seu turno.');
          if (fighting && !quick && cb!.actionUsed) return fail('Você já usou a ação neste turno.');
          const total = pickLock(s, c, box, events);
          if (fighting) { if (quick) cb!.bonusUsed = true; else { cb!.actionUsed = true; cb!.attacksLeft = 0; } }
          if (total < (box.dc ?? LOCK_DC)) { keepBox(s, box); log(s, 'system', `${c.name} tenta abrir ${box.name}, mas a fechadura resiste.`); return { ok: true, events }; }
          box.locked = undefined;
          how = 'venceu a fechadura e abriu';
        }
        keepBox(s, box);
        if (!box.open) log(s, 'system', `${c.name} ${how} ${box.name}.`);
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
      const box = boxOf(s, intent.container);
      const corpse = s.creatures[intent.container];
      if (!box && !(corpse && corpse.dead)) return fail('Não há nada aqui.');
      if ((box ?? corpse)!.sceneId !== c.sceneId) return fail('Não há nada aqui.');
      // pegar: corpo só com o saque de corpos liberado; baú só depois de aberto (o mestre pode tudo)
      if (!ctx.isDm && corpse && !box && !s.rules.corpsesLootable) return fail('Não dá para saquear isso.');
      if (!ctx.isDm && box && !box.open) return fail(box.locked ? 'Está trancado.' : 'Abra primeiro.');
      const { x: tx, y: ty } = boxCell(box ?? corpse!, c);
      if (!ctx.isDm && dist(c.x, c.y, tx, ty) > 1) return fail('Chegue mais perto.');
      keepBox(s, box);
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
        const why = inCombat(s, c.id) && !instantAttune(c) ? 'em combate não dá para sintonizar' : attuneBlock(c, it);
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
      if (inCombat(s, c.id) && !instantAttune(c)) return fail('Sintonizar pede um descanso curto: não dá no meio do combate.');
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
      // caído ou sem ação não bebe sozinho: o mestre usa por ele (um aliado dá a poção)
      if (c.dead || (!ctx.isDm && !canAct(c))) return fail(`${c.name} não pode usar itens agora.`);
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
      const r = castSpell(s, intent, ctx), c = s.creatures[intent.id], sp = SPELL[intent.spell];
      if (r.ok && c && !intent.again) afterCast(s, c, sp, sp.level && Math.max(sp.level, intent.level ?? 0), r.events);
      return r;
    }

    // ------------------------------------------------------------ ações padrão e de classe
    case 'act': {
      const c = s.creatures[intent.id];
      if (!c || !owns(s, ctx, c.id)) return fail('Você não controla essa criatura.');
      if (!canAct(c)) return fail(`${c.name} não pode agir agora.`);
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
          const { r, bonus: b, total: tot, text } = skillRoll(s, c, 'stealth');
          const to = addressOf(c);
          log(s, 'secret', `${c.name} tenta se esconder${how}: Furtividade ${text} = ${tot}.`, { to });
          if (to !== 'dm') log(s, 'secret', `[mestre] ${c.name} tenta se esconder: Furtividade ${tot}.`, { to: 'dm' });
          events.push({ k: 'dice', to, who: c.name, id: c.id, label: 'Furtividade (Esconder)', value: tot, detail: `d20 ${text}`, faces: d20Faces(r), mod: b });
          if (to !== 'dm') events.push({ k: 'dice', to: 'dm', who: c.name, id: c.id, label: 'Furtividade (Esconder)', value: tot, detail: `d20 ${text}`, faces: d20Faces(r), mod: b });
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
      if (!canAct(c)) return fail(`${c.name} não pode agir agora.`);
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
      if (!canAct(c)) return fail(`${c.name} não pode agir agora.`);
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
      const who = playerName;
      const o = intent.creature ? s.creatures[intent.creature] : undefined;
      if (o && (intent.check || intent.save)) {
        if (!owns(s, ctx, o.id)) return fail('Você não controla essa criatura.');
        if (intent.save ? !(intent.save in AB_NAME) : !(intent.check! in SKILL_ABILITY || intent.check! in AB_NAME)) return fail('Teste desconhecido.');
        const to = intent.secret ? 'dm' : undefined, name = `${intent.label ?? 'Teste'}`;
        // resistência sem CD: soma tudo e mostra o total
        const t = intent.save ? rollSave(s, o, intent.save, -99, events) : skillRoll(s, o, intent.check!), total = 'total' in t ? t.total : t.value, r = t.r;

        log(s, to ? 'secret' : 'roll', `🎲 ${who} rolou ${name}: ${t.text}${'total' in t ? ` = ${total}` : ''}`, { who, to });
        events.push({ k: 'dice', to: to ?? 'all', who, id: o.id, label: to ? `${name} (secreto)` : name, value: total, detail: `d20 ${t.text}`, faces: d20Faces(r), mod: total - r.value });
        return { ok: true, events };
      }
      const r = roll(intent.expr);
      const label = intent.label ?? intent.expr;
      log(s, intent.secret ? 'secret' : 'roll', `🎲 ${who} rolou ${label}: ${r.text}`, { who, to: intent.secret ? 'dm' : undefined });
      events.push({ k: 'dice', to: intent.secret ? 'dm' : 'all', who, label: intent.secret ? `${label} (secreto)` : label, value: r.total, detail: r.text, faces: r.dice, mod: r.mod });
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
    case 'door': {
      const c = s.creatures[intent.id], sc = s.scenes[c?.sceneId ?? s.activeSceneId], { x, y } = intent;
      if (!sc || !Number.isInteger(x) || !Number.isInteger(y)) return fail('Não há porta aí.');
      const t = tileAt(sc, x, y), open = t === 'O', near = c ? dist(c.x, c.y, x, y) : 99;
      // portão largo: abre e fecha inteiro
      const leaf = open || t === 'D' ? sameDoor(sc, x, y, t) : [];
      const blocked = Object.values(s.creatures).some((o) => o.sceneId === sc.id && !o.dead && leaf.includes(o.y * sc.w + o.x));
      const able = !!c && !c.dead && canAct(c), mine = !!c && owns(s, ctx, c.id), fighting = !!s.combat && !!c && s.combat.order.some((o) => o.creatureId === c.id);
      const turn = !!c && isTurnOf(s, c.id);
      const no = core?.door ? core.door(ctx.isDm, mine, able, fighting, turn, near, !!leaf.length, open, blocked)
        : !leaf.length ? 1 : !ctx.isDm && !mine ? 2 : !ctx.isDm && !able ? 3 : !ctx.isDm && fighting && !turn ? 4 : !ctx.isDm && near > 1 ? 5 : open && blocked ? 6 : 0;
      if (no) return fail(['', 'Não há porta aí.', 'Você não controla essa criatura.', `${c?.name ?? 'A criatura'} não consegue agir agora.`, 'Não é o seu turno.', 'Chegue ao lado da porta.', 'Há alguém no vão da porta.'][no]);
      const a = sc.tiles.split('');
      for (const i of leaf) a[i] = open ? 'D' : 'O';
      sc.tiles = a.join('');
      return { ok: true, events };
    }
    case 'lamp': {
      const c = s.creatures[intent.id], sc = s.scenes[c?.sceneId ?? s.activeSceneId], { x, y } = intent;
      const f = sc && Number.isInteger(x) && Number.isInteger(y) ? fixtureAt(sc, x, y) : null;
      if (!f) return fail('Não há luz aí.');
      const able = !!c && !c.dead && canAct(c), mine = !!c && owns(s, ctx, c.id), fighting = !!s.combat && !!c && s.combat.order.some((o) => o.creatureId === c.id), turn = !!c && isTurnOf(s, c.id);
      const near = c ? (atHand(sc, { x, y }, c) ? 1 : 99) : 99;
      // mexer numa luz segue a mesma regra de mexer numa porta
      const no = core?.door ? core.door(ctx.isDm, mine, able, fighting, turn, near, true, false, false)
        : !ctx.isDm && !mine ? 2 : !ctx.isDm && !able ? 3 : !ctx.isDm && fighting && !turn ? 4 : !ctx.isDm && near > 1 ? 5 : 0;
      if (no) return fail(['', '', 'Você não controla essa criatura.', `${c?.name ?? 'A criatura'} não consegue agir agora.`, 'Não é o seu turno.', 'Chegue ao lado da luz.'][no]);
      if (f.lit !== !!intent.on) setLights(sc, !!intent.on, f.y * sc.w + f.x);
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

  }
  return fail('Ação desconhecida.');
}

/** Filtra o registro para um jogador (esconde segredos do mestre). */
export function visibleLog(s: GameState, isDm: boolean, playerKey: string) {
  return s.log.filter((l) => !l.to || (isDm && l.to === 'dm') || l.to === playerKey);
}
