import type { Ability, Creature, Effect, GameState, Intent, Skill } from './types';
import { clumsy } from './armas';
import {
  AB_NAME, addEffect, addressOf, adjustDamage, applyIntent, attackInfo, d20Faces, damage, dropEffect, endConcentration, fmtM, giveTemp, isFiend,
  isTurnOf, isUndead, log, meleeKey, owns, restore, rollSave, settleConcentration, speedOf, typeOf,
  type Blow, type Ctx, type GameEvent, type Result, type Swing,
} from './engine';
import {
  autoOn, effect, evasive, raging, feat, leftOf, lv, maneuversOf, MANOBRAS, maxOf, powerCost, powerOf, statSpent, portents, rageEffect, RES, shortRest, superiorityDie, TALES, useUp, wearing,
  type Threat,
} from './poderes';
import { checkFace, classTable, counterspell, powerReady, recoverSlots, saveHarm, turnUndead } from '../rust/powers';
import { canAct } from '../rust/stance';
import { takeControl } from './controle';
import { d20, fmtMod, rnd, roll } from './dice';
import { armorClass, mod, SKILL_ABILITY, skillBonus } from './templates';
import { advantage } from '../rust/core';
import { abilityScore, bears } from './sintonia';
import { item } from './items';
import { blockGrid, dist, isWalkableTile, tileAt } from './grid';
import { canSee, lightAt, lineOfSight, BRIGHT } from './vision';
import { DND_CLASS, SPELL } from './dnd/dados';
import { areaVictims, attacksPerAction, classLevels, slotChoices } from './magia';
import { BUILTIN_MONSTERS } from './dnd/bestiario';
import { joinSummons, summon, transform } from './invocar';
import type { SpellDef } from './dnd/tipos';
import { statActs, type StatAct } from './dnd/bloco';

// Aplica as habilidades de classe, raça e talento (a tabela está em poderes.ts) e as reações automáticas.

const am = (c: Creature, a: Ability) => mod(abilityScore(c, a));
const classDc = (c: Creature, a: Ability) => 8 + c.prof + am(c, a);
const spellDc = (c: Creature, a: Ability) => c.spellcasting?.dc ?? classDc(c, a);
const foes = (a: Creature, b: Creature) => !!a.hostile !== !!b.hostile;
const around = (s: GameState, c: Creature, squares: number, test: (o: Creature) => boolean = () => true) =>
  Object.values(s.creatures).filter((o) => o.id !== c.id && !o.dead && o.sceneId === c.sceneId && dist(o.x, o.y, c.x, c.y) <= squares && test(o));

// ------------------------------------------------------------------ testes de atributo e perícia

/** Rola um teste de perícia ou atributo com tudo o que mexe nele: condições, magias, Talento Confiável e Orientação. */
export function skillRoll(s: GameState, c: Creature, what: Skill | Ability, o: { adv?: string; dis?: string; prof?: number } = {}) {
  const ab = SKILL_ABILITY[what as Skill] ?? (what as Ability), skill = what !== ab, on = (l?: string[]) => !!l?.some((k) => k === ab || k === what || k === 'all');
  const adv = [o.adv, what === 'stealth' && bears(c, 'cloak_elvenkind') && 'Capa Élfica', what === 'stealth' && bears(c, 'boots_elvenkind') && 'Botas Élficas', raging(c) && ab === 'str' && 'Fúria', what === 'stealth' && effect(c, 'trickBless')?.name, ...(c.effects ?? []).filter((e) => on(e.checkAdv)).map((e) => e.name)].filter(Boolean);
  const dis = [o.dis, c.darkGift === 'watchers' && ['deception', 'performance', 'persuasion'].includes(what) && !effect(c, 'scatter') && 'Presença Terrível', (ab === 'str' || ab === 'dex') && clumsy(c) && 'armadura sem proficiência', what === 'stealth' && item(c.equipment.chest)?.armor?.noisy && !(feat(c, 'medium_armor_master') && wearing(c) === 'medium') && 'armadura barulhenta', ...['envenenado', 'amedrontado'].filter((k) => c.conditions.includes(k)), (c.exhaustion ?? 0) >= 1 && 'exaustão', ...(c.effects ?? []).filter((e) => on(e.checkDis)).map((e) => e.name)].filter(Boolean);
  const side = advantage(adv.length, dis.length);
  let r = d20(side);
  if (r.value === 1 && c.raceId === 'halfling') { const v = rnd(20); r = { value: v, rolls: [...r.rolls, v] }; }
  const trained = !!o.prof || skill && (c.skills.includes(what as Skill) || !!c.expertise?.includes(what as Skill));
  const face = checkFace(r.value, lv(c, 'rogue') >= 11 && trained, ab === 'cha' && !!effect(c, 'glibness'));
  const notes = [...(side ? [`${side === 'adv' ? 'vantagem' : 'desvantagem'}, ${(side === 'adv' ? adv : dis).join(', ')}: ${r.rolls.join('/')}`] : []), ...(face > r.value ? [`conta como ${face}`] : [])];
  let b = skill ? skillBonus(c, what as Skill) : am(c, ab) + (o.prof ?? 0);
  const guide = c.effects?.find((e) => e.boost && e.boostFor === 'check');
  if (guide) { const v = rnd(guide.boost!); b += v; notes.push(`${guide.name} +${v}`); dropEffect(c, guide); settleConcentration(s, guide.by, guide.spell); }
  return { r, bonus: b, total: face + b, text: `${r.value}${fmtMod(b)}${notes.length ? ` (${notes.join('; ')})` : ''}` };
}
/** Atletismo ou Acrobacia, o melhor dos dois. */
const slipSkill = (c: Creature): Skill => (skillBonus(c, 'athletics') >= skillBonus(c, 'acrobatics') ? 'athletics' : 'acrobatics');

// ------------------------------------------------------------------ descansos

/** Tipos dos dados de vida, do maior para o menor (o usado é o primeiro que sobra). */
const hitDiceOf = (c: Creature) => classLevels(c).flatMap((k) => Array<number>(k.level).fill(DND_CLASS[k.id]?.hitDie ?? 8)).sort((a, b) => b - a);
export const hitDie = (c: Creature) => hitDiceOf(c)[c.used?.hitDice ?? 0] ?? 0;

/** Descanso de uma criatura: PV, dados de vida, espaços e usos (o motor já tratou da exaustão). */
export function rest(s: GameState, c: Creature, long: boolean, fx: { endConcentration: (s: GameState, c: Creature, why: string) => void; finishAttune: (s: GameState, c: Creature, events: GameEvent[]) => void }, events: GameEvent[]) {
  const sc = c.spellcasting, level = classLevels(c).reduce((n, k) => n + k.level, 0), used = (c.used ??= {});
  if (sc?.pactUsed) sc.pactUsed = sc.pactUsed.map(() => 0);
  shortRest(c);
  delete used.medic;
  if (c.attuning) fx.finishAttune(s, c, events);
  if (long) {
    fx.endConcentration(s, c, 'descanso');
    // a forma sai primeiro: os PV máximos que os outros efeitos mexeram são os do corpo de verdade
    for (const e of [...(c.effects ?? [])].sort((a, b) => +(b.spell === c.form?.spell) - +(a.spell === c.form?.spell))) dropEffect(c, e);
    if (c.worn && (c.exhaustion ?? 0) < 4) { c.maxHp += c.worn; c.worn = undefined; }
    if (c.drained) { c.maxHp += c.drained; c.drained = undefined; }
    Object.assign(c, { hp: c.maxHp, tempHp: 0, tempBy: undefined, conditions: c.conditions.filter((x) => x !== 'inconsciente') });
    delete c.deathSaves;
    if (sc) sc.used = sc.used.map(() => 0);
    // metade dos dados de vida volta; os d20 do Prodígio são rolados agora
    const spent = Math.max(0, (used.hitDice ?? 0) - Math.max(1, Math.floor(level / 2)));
    c.used = spent ? { hitDice: spent } : {};
    for (let i = 0; i < maxOf(c, 'portent'); i++) c.used[`portent${i}`] = rnd(20);
    return;
  }
  // uma hora passa: acaba o que dura até isso
  if ((c.concEnds ?? Infinity) <= 600) fx.endConcentration(s, c, 'a duração acabou');
  if (s.zones) s.zones = s.zones.filter((z) => z.by !== c.id || (z.ends ?? Infinity) > 600);
  for (const e of [...(c.effects ?? [])]) if ((e.ttlEnds ?? Infinity) <= 600 || e.ttlStart || e.ttlOwnEnds !== undefined) { dropEffect(c, e); settleConcentration(s, e.by, e.spell); }
  // Recuperação Arcana (mago) e Natural (Círculo da Terra): uma vez por descanso longo
  const scholar = lv(c, 'wizard') || (lv(c, 'druid', 'land') >= 2 ? lv(c, 'druid') : 0);
  if (scholar && sc && leftOf(c, 'recovery')) {
    const back = recoverSlots(scholar, sc.used), got = back.flatMap((n, i) => (n ? [`${n} de ${i + 1}º`] : []));
    if (got.length) { sc.used = sc.used.map((n, i) => n - back[i]); useUp(c, 'recovery'); log(s, 'combat', `✦ ${c.name} recupera espaços de magia estudando: ${got.join(', ')}.`); }
  }
  // dados de vida: gasta enquanto a cura média couber no que falta
  const dice = hitDiceOf(c), con = am(c, 'con'), least = feat(c, 'durable') ? Math.max(2, 2 * con) : 0;
  const rolls: number[] = [];
  let healed = 0;
  if (c.kind === 'pc') for (let i = used.hitDice ?? 0; i < dice.length; i++) {
    if (c.maxHp - c.hp < Math.max(1, dice[i] / 2 + con)) break;
    const v = rnd(dice[i]);
    rolls.push(v);
    healed += restore(c, Math.max(1, least, v + con));
    used.hitDice = i + 1;
  }
  if (!rolls.length) return;
  // Canção de Descanso: o maior dado de bardo do grupo
  const song = Math.max(0, ...Object.values(s.creatures).filter((o) => o.sceneId === c.sceneId && !foes(o, c) && canAct(o)).map((o) => classTable('song', lv(o, 'bard'))));
  const extra = song && c.hp < c.maxHp ? restore(c, rnd(song)) : 0;
  log(s, 'combat', `✚ ${c.name} gasta ${rolls.length} dado${rolls.length > 1 ? 's' : ''} de vida [${rolls.join(', ')}] e recupera ${healed} PV${extra ? ` (+${extra} da Canção de Descanso)` : ''}; restam ${dice.length - used.hitDice!} de ${dice.length}.`);
}

// ------------------------------------------------------------------ reações

const slotOf = (s: GameState, c: Creature) => s.combat?.order.find((o) => o.creatureId === c.id);
/** Tem a reação? Fora do combate ninguém reage. */
const canReact = (s: GameState, c: Creature) => { const o = slotOf(s, c); return !!o && !o.reactionUsed && canAct(c); };
const react = (s: GameState, c: Creature) => { slotOf(s, c)!.reactionUsed = true; };

/** Espaço mais barato a partir do nível, e como gastá-lo. */
function cheapestSlot(c: Creature, min: number) {
  const o = slotChoices(c, min).filter((x) => x.left > 0).sort((a, b) => a.level - b.level)[0];
  if (!o) return null;
  return { level: o.level, pay: () => paySlot(c, o.level, o.pact) };
}
export function paySlot(c: Creature, level: number, pact = false) {
  const sc = c.spellcasting!, used = pact ? (sc.pactUsed ??= []) : sc.used;
  used[level - 1] = (used[level - 1] ?? 0) + 1;
}

/** Ataque com a reação (arma corpo a corpo, se alcança), pago aqui. */
function strikeBack(s: GameState, who: Creature, t: Creature, events: GameEvent[], why: string, ranged = false) {
  if (!canReact(s, who) || t.dead || who.sceneId !== t.sceneId || !canSee(s, who, t)) return false;
  const key = meleeKey(who) ?? (ranged ? 'main' : null);
  if (key === null || dist(who.x, who.y, t.x, t.y) > attackInfo(who, key).range) return false;
  react(s, who);
  log(s, 'combat', `${why}: ${who.name} ataca ${t.name} com a reação.`);
  events.push(...applyIntent(s, { t: 'attack', id: who.id, target: t.id, weapon: key, reaction: true }, { isDm: true, playerKey: '', internal: true }).events);
  return true;
}

export interface Late { text: string; force?: 'hit' | 'miss' }
interface Dice {
  ac: number;
  /** O alvo vê quem ataca. */
  seen: boolean;
  roll: () => { natural: number; total: number; result: number };
  add: (n: number) => void;
  again: () => void;
  worse: () => void;
}

/** Depois da rolagem: quem errou por pouco usa o que tem guardado; quem seria atingido se protege. */
export function guard(s: GameState, a: Creature, t: Creature, o: Swing, h: Dice): Late[] {
  const out: Late[] = [];
  const need = () => h.ac - h.roll().total, missed = () => h.roll().result === 0;
  if (missed() && h.roll().natural !== 1) {
    const e = a.effects?.find((x) => x.boost && !x.boostFor && need() <= x.boost);
    if (e) { const v = rnd(e.boost!); dropEffect(a, e); h.add(v); out.push({ text: `${e.name} +${v}` }); }
    const die = superiorityDie(a);
    if (missed() && o.weapon && need() <= die && autoOn(a, 'precision') && leftOf(a, 'superiority')) { const v = rnd(die); useUp(a, 'superiority'); h.add(v); out.push({ text: `Ataque de Precisão +${v}` }); }
    if (missed() && need() <= 10 && autoOn(a, 'guided') && leftOf(a, 'channel')) { useUp(a, 'channel'); h.add(10); out.push({ text: 'Ataque Dirigido +10' }); }
  }
  if (missed() && autoOn(a, 'lucky') && leftOf(a, 'lucky')) { useUp(a, 'lucky'); h.again(); out.push({ text: `Sortudo: novo d20 ${h.roll().natural}` }); }
  if (missed() && autoOn(a, 'strokeOfLuck') && leftOf(a, 'strokeOfLuck')) { useUp(a, 'strokeOfLuck'); return [...out, { text: 'Golpe de Sorte', force: 'hit' }]; }
  if (missed()) return out;

  // Reflexos: o golpe pode acertar uma das cópias
  const copies = effect(t, 'mirror_image');
  if (copies?.left) {
    const v = rnd(20);
    if (v >= [11, 8, 6][copies.left - 1]) {
      const broke = h.roll().total >= 10 + am(t, 'dex');
      if (broke && --copies.left <= 0) dropEffect(t, copies);
      return [...out, { text: `Reflexos (d20 ${v}): acerta uma cópia${broke ? `, que some (restam ${copies.left})` : ' e erra'}`, force: 'miss' }];
    }
  }
  const weapon = item(t.equipment.mainHand);
  const parry = !o.ranged && h.seen && t.stat?.reactions?.find((x) => /^Aparar/i.test(x.name))?.desc.match(/\+(\d+)/);
  if (h.roll().result === 1 && canReact(s, t)) {
    const gap = h.roll().total - h.ac; // falta passar disto
    if (parry && +parry[1] > gap) { react(s, t); return [...out, { text: `Aparar: CA +${parry[1]}`, force: 'miss' }]; }
    if (autoOn(t, 'duelist') && h.seen && !o.ranged && weapon?.props?.includes('finesse') && t.prof > gap) { react(s, t); return [...out, { text: `Duelista Defensivo: CA +${t.prof}`, force: 'miss' }]; }
    const slot = autoOn(t, 'shield') && gap < 5 && !effect(t, 'shield') ? cheapestSlot(t, 1) : null;
    if (slot) { react(s, t); slot.pay(); raiseShield(t); return [...out, { text: `${t.name} ergue o Escudo Arcano: CA +5`, force: 'miss' }]; }
  }
  if (canReact(s, t) && autoOn(t, 'illusory') && leftOf(t, 'illusory')) { react(s, t); useUp(t, 'illusory'); return [...out, { text: 'Eu Ilusório', force: 'miss' }]; }
  // desvantagem de última hora: um segundo d20, e vale o pior
  const shaken = (who: Creature, res: string | undefined, name: string) => { react(s, who); if (res) useUp(who, res); h.worse(); out.push({ text: `${name} de ${who.name}` }); };
  if (canReact(s, t) && h.seen && autoOn(t, 'flare') && leftOf(t, 'flare') && dist(a.x, a.y, t.x, t.y) <= 6) shaken(t, 'flare', 'Labareda Protetora');
  else if (canReact(s, t) && autoOn(t, 'entropic') && leftOf(t, 'entropic')) {
    shaken(t, 'entropic', 'Proteção Entrópica');
    if (missed()) addEffect(t, { spell: 'entropic', name: 'Proteção Entrópica', by: t.id, nextAdv: true, advOn: a.id, ttlEnds: 1 });
  } else {
    const friend = around(s, t, 6, (p) => !foes(p, t) && canReact(s, p) && canSee(s, p, a)).find((p) =>
      (autoOn(p, 'protect') && dist(p.x, p.y, t.x, t.y) <= 1) || (autoOn(p, 'flare') && lv(p, 'cleric', 'light') >= 6 && leftOf(p, 'flare') > 0));
    if (friend) { const shield = autoOn(friend, 'protect') && dist(friend.x, friend.y, t.x, t.y) <= 1; shaken(friend, shield ? undefined : 'flare', shield ? 'Proteção' : 'Labareda Protetora'); }
  }
  // Palavras de Interrupção: só quando o dado ainda pode virar o golpe
  if (h.roll().result === 1) {
    const bard = around(s, a, 12, (p) => foes(p, a) && canReact(s, p) && autoOn(p, 'cutting') && leftOf(p, 'inspiration') > 0 && canSee(s, p, a))
      .find((p) => classTable('inspiration', lv(p, 'bard')) > h.roll().total - h.ac);
    if (bard) { const v = rnd(classTable('inspiration', lv(bard, 'bard'))); react(s, bard); useUp(bard, 'inspiration'); h.add(-v); out.push({ text: `Palavras de Interrupção de ${bard.name} −${v}` }); }
  }
  return out;
}
const raiseShield = (t: Creature) => addEffect(t, { spell: 'shield', name: 'Escudo Arcano', by: t.id, ac: 5, cond: 'Escudo Arcano', ttlStart: true });

const ELEMENTAL = ['ácido', 'elétrico', 'fogo', 'frio', 'trovejante'];
/** O que reduz o dano antes dos PV: reações e a Proteção Arcana. */
export function soften(s: GameState, t: Creature, amount: number, src: Blow): number {
  if (amount <= 0) return amount;
  const cut = (v: number, name: string) => { const n = Math.max(0, amount - v); log(s, 'combat', `${name}: ${t.name} reduz o dano de ${amount} para ${n}.`); amount = n; };
  const ready = () => canReact(s, t) && amount > 0;
  if (src.attack && src.weapon && !src.melee && ready() && autoOn(t, 'deflect')) { react(s, t); cut(rnd(10) + am(t, 'dex') + lv(t, 'monk'), 'Defletir Projéteis'); }
  if (src.attack && ready() && src.by && canSee(s, t, src.by) && autoOn(t, 'uncanny')) { react(s, t); cut(Math.ceil(amount / 2), 'Esquiva Sobrenatural'); }
  if (src.attack && src.melee && ready() && autoOn(t, 'parry') && leftOf(t, 'superiority')) { react(s, t); useUp(t, 'superiority'); cut(Math.max(1, rnd(superiorityDie(t)) + am(t, 'dex')), 'Aparar'); }
  if (src.type && ELEMENTAL.includes(src.type) && ready() && autoOn(t, 'absorb')) {
    const slot = cheapestSlot(t, 1);
    if (slot) { react(s, t); slot.pay(); cut(Math.ceil(amount / 2), 'Absorver Elementos'); addEffect(t, { spell: 'absorb_elements', name: 'Absorver Elementos', by: t.id, resist: [src.type], ttlStart: true }); }
  }
  const ward = effect(t, 'arcane_ward');
  if (ward?.left && amount > 0) {
    const v = Math.min(ward.left, amount);
    ward.left -= v;
    amount -= v;
    log(s, 'combat', `A Proteção Arcana de ${t.name} absorve ${v} (restam ${ward.left}).`);
  }
  return amount;
}

/** Dano depois do teste: Evasão, Mestre de Escudo e Truque Potente. */
export function harmAfterSave(s: GameState, t: Creature, dmg: number, ok: boolean, half: boolean, ab: Ability, o: { graze?: boolean; single?: boolean; magic?: boolean } = {}): number {
  // Círculo de Poder: quem passa contra magia não sofre nada
  if (ok && o.magic && effect(t, 'circle_of_power')) return 0;
  let dodge = ab === 'dex' && half && evasive(t);
  if (!dodge && ab === 'dex' && half && ok && feat(t, 'shield_master') && item(t.equipment.offHand)?.armor?.kind === 'shield' && canReact(s, t)) { react(s, t); dodge = true; }
  return saveHarm(dmg, ok, half, dodge, !!o.graze);
}

// ------------------------------------------------------------------ depois do ataque

interface Hit { melee: boolean; weapon: boolean; dealt: number; crit: boolean; reaction: boolean; extra?: string; intent: Extract<Intent, { t: 'attack' }>; note?: string }

/** Dados de dano que as características somam ao acerto, cada um com o seu tipo. */
export function onHitExtras(s: GameState, a: Creature, o: { melee: boolean; weapon: boolean; type: string; once: (k: string) => boolean; maneuver?: string }) {
  const dice: { expr: string; type: string; name: string; flat?: boolean }[] = [];
  let error = '';
  const domain = lv(a, 'cleric') && a.classes?.find((k) => k.id === 'cleric')?.sub;
  const strike: Record<string, string> = { life: 'radiante', nature: 'frio', tempest: 'trovejante', trickery: 'veneno', war: o.type };
  const n = classTable('divineStrike', lv(a, 'cleric'));
  if (o.weapon && n && domain && strike[domain] && o.once('strike')) dice.push({ expr: `${n}d8`, type: strike[domain], name: 'Golpe Divino' });
  if (o.weapon && o.melee && a.invocations?.includes('Sorvedor de Vida')) dice.push({ expr: String(Math.max(1, am(a, 'cha'))), type: 'necrótico', name: 'Sorvedor de Vida', flat: true });
  const m = maneuversOf(a).find((x) => x.id === o.maneuver);
  if (m) {
    if (!leftOf(a, 'superiority')) error = `${a.name} está sem dados de superioridade para ${m.name}.`;
    else {
      useUp(a, 'superiority');
      (s.combat ? (s.combat.did ??= {}) : {} as Record<string, number>).maneuver = 1;
      if (m.id !== 'sweep') dice.push({ expr: `1d${superiorityDie(a)}`, type: o.type, name: m.name });
    }
  }
  return { dice, error, used: m && !error ? m.id : undefined };
}

/** Empurra `t` para longe de `by` até `n` casas (para antes de parede ou de alguém). Negativo puxa. */
export function push(s: GameState, by: { x: number; y: number }, t: Creature, n: number, events: GameEvent[]): number {
  const sc = s.scenes[t.sceneId];
  if (!sc) return 0;
  const sign = n < 0 ? -1 : 1, dx = Math.sign(t.x - by.x) * sign, dy = Math.sign(t.y - by.y) * sign, path = [{ x: t.x, y: t.y }];
  const block = blockGrid(s, t.sceneId, t.id);
  for (let i = 0; i < Math.abs(n); i++) {
    const p = path[path.length - 1], x = p.x + dx, y = p.y + dy;
    if ((!dx && !dy) || !isWalkableTile(tileAt(sc, x, y)) || block[y * sc.w + x]) break;
    path.push({ x, y });
  }
  if (path.length > 1) { const p = path[path.length - 1]; t.x = p.x; t.y = p.y; events.push({ k: 'move', id: t.id, path }); }
  return path.length - 1;
}

export const prone = (t: Creature, by: string, name = 'Derrubado') => addEffect(t, { spell: 'prone', name, by, cond: 'caído' });

/** Teste contra uma habilidade, com registro; devolve se passou. */
function test(s: GameState, by: Creature, t: Creature, ab: Ability, dc: number, name: string, events: GameEvent[], o: Threat & { fail?: string; pass?: string; help?: boolean } = {}) {
  const save = rollSave(s, t, ab, dc, events, `${name} (${AB_NAME[ab]})`, !!o.help, { by, ...o });
  log(s, 'combat', `${name}: ${t.name} testa ${AB_NAME[ab]} ${save.text} vs CD ${dc} — ${save.ok ? o.pass ?? 'resiste' : o.fail ?? 'falha'}.`);
  return save.ok;
}

const MONSTER_COND: [RegExp, string][] = [
  [/paralisad/i, 'paralisado'], [/amedrontad/i, 'amedrontado'], [/envenenad/i, 'envenenado'], [/agarrado e impedido/i, 'impedido'], [/agarrad/i, 'agarrado'],
  [/\bca[ií](do)?\b/i, 'caído'],
];

/** Golpe que acertou: o que ele deixa no alvo e como os outros reagem. Sempre a última coisa do ataque. */
export function afterHit(s: GameState, a: Creature, t: Creature, h: Hit, events: GameEvent[]) {
  const alive = () => !t.dead && t.hp > 0;
  const I = h.intent, mine = !!s.combat && isTurnOf(s, a.id) && !h.reaction, did = mine ? (s.combat!.did ??= {}) : {};
  if (h.melee) did[`struck:${t.id}`] = 1;
  if (h.weapon && h.melee && bears(a, 'vampiric_staff') && autoOn(a, 'staff') && leftOf(a, 'staff') && a.hp < a.maxHp && h.dealt > 0) {
    useUp(a, 'staff');
    const got = restore(a, h.dealt);
    events.push({ k: 'heal', id: a.id, amount: got });
    log(s, 'combat', `Cajado da Árvore Sangrenta: ${a.name} recupera ${got} PV.`);
    test(s, a, a, 'wis', 12, 'Cajado da Árvore Sangrenta', events, { fail: 'loucura passageira (o mestre escolhe)' });
  }
  if (alive() && h.weapon && t.hp <= 25 && bears(a, 'martyr_femur') && (isUndead(t) || isFiend(t))) {
    if (test(s, a, t, 'wis', 15, 'Fêmur da Santa Mártir', events, { cond: 'amedrontado', fail: 'destruído', pass: 'fica amedrontado' })) addEffect(t, { spell: 'femur', name: 'Fêmur da Santa Mártir', by: a.id, cond: 'amedrontado', ttlOwnEnds: 2 });
    else damage(s, t, t.hp + (t.tempHp ?? 0), events, false, { by: a });
  }
  if (alive()) {
    // Ataque Atordoante, Palma Vibrante, Lançar no Inferno e a Técnica da Mão Aberta
    if (I.stun && h.melee && lv(a, 'monk') >= 5 && leftOf(a, 'ki')) {
      useUp(a, 'ki');
      if (!test(s, a, t, 'con', classDc(a, 'wis'), 'Ataque Atordoante', events, { cond: 'atordoado', single: true, fail: `atordoado até o fim do próximo turno de ${a.name}` })) addEffect(t, { spell: 'stunning', name: 'Ataque Atordoante', by: a.id, cond: 'atordoado', ttlEnds: 2 });
    }
    if (I.palm && h.melee && !h.weapon && lv(a, 'monk', 'open_hand') >= 17 && leftOf(a, 'ki') >= 3) {
      useUp(a, 'ki', 3);
      for (const o of Object.values(s.creatures)) { const e = o.effects?.find((x) => x.spell === 'palm' && x.by === a.id); if (e) dropEffect(o, e); }
      addEffect(t, { spell: 'palm', name: 'Palma Vibrante', by: a.id, cond: 'vibrações letais' });
      log(s, 'combat', `${a.name} deixa vibrações letais em ${t.name}.`);
    }
    if (h.extra === 'flurry' && I.maneuver?.startsWith('oh_') && lv(a, 'monk', 'open_hand') >= 3) {
      const dc = classDc(a, 'wis');
      if (I.maneuver === 'oh_prone' && !test(s, a, t, 'dex', dc, 'Técnica da Mão Aberta', events, { single: true, fail: 'cai' })) prone(t, a.id);
      if (I.maneuver === 'oh_push' && !test(s, a, t, 'str', dc, 'Técnica da Mão Aberta', events, { single: true, fail: 'é empurrado' })) push(s, a, t, 3, events);
      const o = slotOf(s, t);
      if (I.maneuver === 'oh_react' && o) { o.reactionUsed = true; log(s, 'combat', `Técnica da Mão Aberta: ${t.name} não pode reagir.`); }
    }
    if (did.maneuver && I.maneuver) maneuver(s, a, t, I.maneuver, events);
  }
  if (I.hurl && h.dealt > 0 && lv(a, 'warlock', 'fiend') >= 14 && leftOf(a, 'hurl') && alive()) {
    useUp(a, 'hurl');
    const rr = roll('10d10'), [amt, note] = isFiend(t) ? [0, ' (corruptor)'] : adjustDamage(t, rr.total, 'psíquico');
    log(s, 'combat', `${a.name} lança ${t.name} nos planos inferiores: ${amt} de dano psíquico${note} [${rr.text}]; some até o fim do próximo turno de ${a.name}.`);
    addEffect(t, { spell: 'hurled', name: 'Lançar no Inferno', by: a.id, cond: 'banido', ttlEnds: 2 });
    damage(s, t, amt, events, false, { by: a, type: 'psíquico' });
  }
  if (h.reaction && feat(a, 'sentinel') && alive()) addEffect(t, { spell: 'sentinel', name: 'Sentinela', by: a.id, stuck: true, cond: 'detido', ttlOwnEnds: 1 });
  if (mine && lv(t, 'ranger', 'hunter') >= 7 && t.traits?.includes('Defesa Contra Múltiplos Ataques') && alive()) addEffect(t, { spell: 'multi_defense', name: 'Defesa Contra Múltiplos Ataques', by: a.id, ac: 4, ttlEnds: 1 });
  if (a.stat && h.note && alive()) monsterNote(s, a, t, h);
  // quem apanhou revida
  if (h.melee) thorns(s, t, a, events);
  if (alive() && !a.dead && canReact(s, t)) {
    const near = dist(a.x, a.y, t.x, t.y) <= 1;
    if (near && autoOn(t, 'storm') && leftOf(t, 'storm') && canSee(s, t, a)) {
      react(s, t); useUp(t, 'storm');
      const ok = test(s, t, a, 'dex', spellDc(t, 'wis'), 'Ira da Tormenta', events, { type: 'elétrico', single: true, fail: 'dano inteiro', pass: 'metade' });
      burn(s, t, a, '2d8', 'elétrico', 'Ira da Tormenta', events, ok);
    } else if (autoOn(t, 'rebuke') && dist(a.x, a.y, t.x, t.y) <= 12 && canSee(s, t, a)) {
      const slot = cheapestSlot(t, 1);
      if (slot) {
        react(s, t); slot.pay();
        const ok = test(s, t, a, 'dex', spellDc(t, 'cha'), 'Repreensão Infernal', events, { magic: true, type: 'fogo', single: true, fail: 'dano inteiro', pass: 'metade' });
        burn(s, t, a, `${1 + slot.level}d10`, 'fogo', 'Repreensão Infernal', events, ok);
      }
    } else if (near && autoOn(t, 'retaliate')) strikeBack(s, t, a, events, 'Retaliação');
    else if (near && t.traits?.includes('Matador de Gigantes') && lv(t, 'ranger', 'hunter') >= 3 && ['large', 'huge', 'gargantuan'].includes(a.stat?.size ?? '')) strikeBack(s, t, a, events, 'Matador de Gigantes');
  }
  if (!t.dead) for (const p of around(s, t, 1, (x) => foes(x, t) && x.id !== a.id && autoOn(x, 'opportunist'))) strikeBack(s, p, t, events, 'Oportunista');
  witness(s, a, t, events);
}

/** Quem acertou `t` de perto sofre o que o protege (Escudo de Fogo, Armadura de Agathys, Aura Sagrada). */
export function thorns(s: GameState, t: Creature, a: Creature, events: GameEvent[]) {
  for (const e of [...(t.effects ?? [])]) {
    if (a.dead) return;
    if (e.thorns) burn(s, t, a, e.thorns.dice, e.thorns.type, e.name, events);
    if (e.spell === 'armor_of_agathys' && !t.tempHp) dropEffect(t, e);
    const by = s.creatures[e.by];
    if (e.spell === 'holy_aura' && by && (isFiend(a) || isUndead(a)) && !test(s, by, a, 'con', spellDc(by, 'wis'), 'Aura Sagrada', events, { magic: true, cond: 'cego', fail: 'cego' }))
      addEffect(a, { spell: 'holy_glare', name: 'Aura Sagrada', by: by.id, cond: 'cego', conc: true });
  }
}

// ------------------------------------------------------------------ em volta de uma magia

/** Contramágica: o inimigo que a deixou ligada interrompe a conjuração. */
export function countered(s: GameState, c: Creature, sp: SpellDef, L: number, events: GameEvent[]): boolean {
  for (const p of around(s, c, 12, (x) => foes(x, c) && autoOn(x, 'counter') && canReact(s, x) && canSee(s, x, c))) {
    // gasta um espaço que baste; sem ele, o mais barato e um teste do atributo de conjuração
    const slot = cheapestSlot(p, Math.max(3, L)) ?? cheapestSlot(p, 3);
    if (!slot) continue;
    react(s, p); slot.pay();
    const ab = (p.spellcasting!.ability ?? 'int') as Ability, r = d20(), total = r.value + am(p, ab) + (lv(p, 'wizard', 'abjuration') >= 10 ? p.prof : 0), ok = counterspell(slot.level, L, total);
    log(s, 'combat', `✦ ${p.name} lança Contramágica contra ${sp.name} de ${c.name}${slot.level < L ? `: ${total} vs CD ${10 + L}` : ''} — ${ok ? 'a magia se desfaz' : 'não basta'}.`);
    if (slot.level < L) events.push({ k: 'dice', to: 'all', who: p.name, id: p.id, label: `Contramágica contra ${sp.name}`, value: total, detail: `d20 ${r.value} ${fmtMod(total - r.value)} vs CD ${10 + L}`, faces: d20Faces(r), mod: total - r.value, vs: 10 + L, vsLabel: 'CD', tone: ok ? 'good' : 'bad', outcome: ok ? 'pass' : 'fail' });
    events.push({ k: 'toast', to: 'all', text: `${p.name}: Contramágica${ok ? '!' : ' falhou'}`, tone: 'info' });
    if (ok) return true;
  }
  return false;
}

/** Mísseis Mágicos: quem deixou o Escudo Arcano ligado o ergue a tempo. */
export function shieldUp(s: GameState, t: Creature): boolean {
  if (!canReact(s, t) || !autoOn(t, 'shield')) return false;
  const slot = cheapestSlot(t, 1);
  if (!slot) return false;
  react(s, t); slot.pay(); raiseShield(t);
  log(s, 'combat', `${t.name} ergue o Escudo Arcano contra os mísseis.`);
  return true;
}

/** Depois de conjurar: Proteção Arcana, Surto de Magia Selvagem e o Matador de Conjuradores ao lado. */
export function afterCast(s: GameState, c: Creature, sp: SpellDef, L: number, events: GameEvent[]) {
  const guardian = lv(c, 'wizard', 'abjuration');
  if (guardian >= 2 && L > 0 && /abjura/i.test(sp.school)) {
    const max = 2 * guardian + Math.max(0, am(c, 'int')), e = effect(c, 'arcane_ward');
    if (e) e.left = Math.min(max, (e.left ?? 0) + 2 * L);
    else addEffect(c, { spell: 'arcane_ward', name: 'Proteção Arcana', by: c.id, left: max, cond: 'Proteção Arcana' });
    log(s, 'combat', `A Proteção Arcana de ${c.name} tem ${effect(c, 'arcane_ward')!.left} PV.`);
  }
  if (L > 0 && lv(c, 'sorcerer', 'wild_magic') && rnd(20) === 1) {
    const v = rnd(100);
    log(s, 'combat', `✺ Surto de Magia Selvagem de ${c.name}: ${v} na tabela (d100). O mestre narra o surto.`);
    events.push({ k: 'toast', to: 'all', text: `Surto de Magia Selvagem: ${v}`, tone: 'bad' });
    if (c.used?.tides) c.used.tides = 0;
  }
  for (const p of around(s, c, 1, (x) => foes(x, c) && autoOn(x, 'slayer'))) if (!c.dead) strikeBack(s, p, c, events, 'Matador de Conjuradores');
}

/** Ataca alguém ao acaso que esteja ao alcance (Confusão, Coroa da Loucura). */
function lashOut(s: GameState, c: Creature, name: string, events: GameEvent[], spare?: string) {
  const key = meleeKey(c), near = key === null ? [] : around(s, c, attackInfo(c, key).range, (o) => o.id !== spare);
  if (!near.length) return false;
  const t = near[rnd(near.length) - 1];
  log(s, 'combat', `${name}: ${c.name} ataca ${t.name} sem querer.`);
  events.push(...applyIntent(s, { t: 'attack', id: c.id, target: t.id, weapon: key!, free: true }, { isDm: true, playerKey: '', internal: true }).events);
  return true;
}

/** O que mexe com o turno que começa: Confusão, Coroa da Loucura, Rogar Maldição. */
function muddle(s: GameState, c: Creature, events: GameEvent[]) {
  const cb = s.combat;
  if (!cb || !isTurnOf(s, c.id)) return;
  const lose = (move: boolean) => { cb.actionUsed = true; cb.bonusUsed = true; if (move) cb.movedSquares = 9999; };
  const odd = effect(c, 'confusion');
  if (odd) {
    const v = rnd(10);
    if (v === 1) {
      const [dx, dy] = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]][rnd(8) - 1];
      log(s, 'combat', `Confusão (d10: 1): ${c.name} anda sem rumo ${fmtM(push(s, { x: c.x - dx, y: c.y - dy }, c, Math.floor(speedOf(c, s.rules) / 5), events))} e não age.`);
      lose(true);
    } else if (v <= 6) { log(s, 'combat', `Confusão (d10: ${v}): ${c.name} não se move nem age.`); lose(true); }
    else if (v <= 8) { if (!lashOut(s, c, `Confusão (d10: ${v})`, events)) log(s, 'combat', `Confusão (d10: ${v}): ${c.name} não alcança ninguém e perde o turno.`); lose(true); }
    else log(s, 'combat', `Confusão (d10: ${v}): ${c.name} age normalmente.`);
  }
  const crown = effect(c, 'crown_of_madness');
  if (crown && !c.dead && lashOut(s, c, 'Coroa da Loucura', events, crown.by)) cb.actionUsed = true;
  const curse = c.effects?.find((e) => e.cursed === 'act'), by = curse && s.creatures[curse.by];
  if (by && !c.dead && !test(s, by, c, 'wis', spellDc(by, 'wis'), curse.name, events, { magic: true, fail: 'perde a ação', pass: 'age normalmente' })) cb.actionUsed = true;
}

/** Fim do turno: Piscar. */
export function turnEnd(s: GameState, c: Creature) {
  if (!effect(c, 'blink') || c.dead) return;
  const v = rnd(20);
  log(s, 'combat', `Piscar (d20: ${v}): ${c.name} ${v >= 11 ? 'some no Plano Etéreo até o começo do próximo turno' : 'continua aqui'}.`);
  if (v >= 11) addEffect(c, { spell: 'blinked', name: 'Piscar', by: c.id, cond: 'etéreo', ttlStart: true });
}

/** Golpe que errou: Contra-Atacar e quem vigia o atacante. */
export function afterMiss(s: GameState, a: Creature, t: Creature, melee: boolean, events: GameEvent[]) {
  if (melee && autoOn(t, 'riposte') && leftOf(t, 'superiority') && canReact(s, t)) {
    const e: Effect = { spell: 'riposte', name: 'Contra-Atacar', by: t.id, weaponDie: `1d${superiorityDie(t)}` };
    addEffect(t, e);
    if (strikeBack(s, t, a, events, 'Contra-Atacar')) useUp(t, 'superiority');
    dropEffect(t, e);
  } else if (melee && t.traits?.includes('Matador de Gigantes') && lv(t, 'ranger', 'hunter') >= 3 && ['large', 'huge', 'gargantuan'].includes(a.stat?.size ?? '')) strikeBack(s, t, a, events, 'Matador de Gigantes');
  witness(s, a, t, events);
}

/** Sentinela e Alma de Vingança: reagem a quem ataca outra criatura. */
function witness(s: GameState, a: Creature, t: Creature, events: GameEvent[]) {
  if (!s.combat) return;
  for (const p of around(s, a, 12, (x) => foes(x, a) && x.id !== t.id && !a.dead)) {
    if (autoOn(p, 'sentinel') && dist(p.x, p.y, a.x, a.y) <= 1) strikeBack(s, p, a, events, 'Sentinela');
    else if (autoOn(p, 'avenger') && p.effects?.some((e) => e.spell === 'vow' && e.advOn === a.id)) strikeBack(s, p, a, events, 'Alma de Vingança');
  }
}

export function burn(s: GameState, by: Creature, t: Creature, dice: string, type: string, name: string, events: GameEvent[], half = false) {
  const rr = roll(dice), [amt, note] = adjustDamage(t, half ? Math.floor(rr.total / 2) : rr.total, type, true, false, { by });
  log(s, 'combat', `${name}: ${t.name} sofre ${amt} de dano ${type}${note} [${rr.text}].`);
  events.push({ k: 'dice', to: 'all', who: by.name, id: by.id, label: `${name} em ${t.name}`, value: rr.total, detail: `${amt} de dano ${type}${note} [${rr.text}]`, tone: 'bad', faces: rr.dice, mod: rr.mod });
  damage(s, t, amt, events, false, { by, type });
}

/** Condições escritas no golpe do bloco ("CD 13 For ou caído", "agarrado (CD 13 para escapar)"). */
function monsterNote(s: GameState, a: Creature, t: Creature, h: Hit) {
  const note = h.note!, saved = note.match(/: (passou|falhou)\)/)?.[1], dc = +(note.match(/CD (\d+)/)?.[1] ?? 0);
  if (saved === 'passou' || (/mortos-vivos imunes/.test(note) && isUndead(t)) || (/elfos/.test(note) && ['elf', 'half_elf'].includes(t.raceId ?? ''))) return;
  if (/reduz(idos)? pelo dano|reduz PV máximos/i.test(note) && h.dealt > 0) {
    const lost = Math.min(h.dealt, t.maxHp - 1);
    t.maxHp -= lost;
    t.drained = (t.drained ?? 0) + lost;
    t.hp = Math.min(t.hp, t.maxHp);
    log(s, 'combat', `Os PV máximos de ${t.name} caem ${lost} (voltam no descanso longo).`);
    if (/cura/i.test(note)) restore(a, h.dealt);
  }
  const cond = MONSTER_COND.find(([re]) => re.test(note))?.[1];
  if (!cond || /pode agarrar|pode causar/i.test(note) || (!saved && !/agarrad/i.test(note)) || (/Médio ou menor|Média ou menor/.test(note) && ['large', 'huge', 'gargantuan'].includes(t.stat?.size ?? ''))) return;
  const ab = ({ For: 'str', Des: 'dex', Con: 'con', Sab: 'wis' } as Record<string, Ability>)[note.match(/CD \d+ (\w+)/)?.[1] ?? ''];
  const minute = /1 min|1 h/.test(note), held = cond === 'agarrado' || cond === 'impedido';
  if (addEffect(t, { spell: `hit_${cond}`, name: attackInfo(a, h.intent.weapon ?? 'main').name, by: a.id, cond, escape: held ? dc : undefined, ttlEnds: held || cond === 'caído' ? undefined : minute ? 10 : 2, retry: minute && ab ? { ab, dc } : undefined }))
    log(s, 'combat', `${t.name} fica ${cond}${held ? ` (CD ${dc} para escapar)` : ''}.`);
}

function maneuver(s: GameState, a: Creature, t: Creature, id: string, events: GameEvent[]) {
  delete s.combat!.did!.maneuver;
  const dc = 8 + a.prof + Math.max(am(a, 'str'), am(a, 'dex')), name = MANOBRAS.find((m) => m.id === id)!.name, small = !['huge', 'gargantuan'].includes(t.stat?.size ?? '');
  const o = { single: true };
  if (id === 'menacing' && !test(s, a, t, 'wis', dc, name, events, { ...o, cond: 'amedrontado', fail: 'amedrontado' })) addEffect(t, { spell: 'menacing', name, by: a.id, cond: 'amedrontado', ttlEnds: 2 });
  if (id === 'push' && small && !test(s, a, t, 'str', dc, name, events, { ...o, fail: 'empurrado até 4,5 m' })) push(s, a, t, 3, events);
  if (id === 'trip' && small && !test(s, a, t, 'str', dc, name, events, { ...o, fail: 'cai' })) prone(t, a.id);
  if (id === 'disarm' && (t.equipment.mainHand || t.stat) && !test(s, a, t, 'str', dc, name, events, { ...o, fail: 'larga a arma' })) {
    if (t.equipment.mainHand && !t.stat) { t.inventory.push(t.equipment.mainHand); t.equipment.mainHand = null; }
    else addEffect(t, { spell: 'disarmed', name, by: a.id, cond: 'desarmado', disNext: true, ttlOwnEnds: 1 });
  }
  if (id === 'goad' && !test(s, a, t, 'wis', dc, name, events, { ...o, fail: `desvantagem contra quem não for ${a.name}` })) addEffect(t, { spell: 'goad', name, by: a.id, cond: 'provocado', ttlEnds: 2 });
  if (id === 'distract') addEffect(t, { spell: 'distract', name, by: a.id, adv: true, cond: 'distraído', ttlStart: true });
  if (id === 'sweep') {
    const other = around(s, t, 1, (x) => foes(x, a) && dist(x.x, x.y, a.x, a.y) <= 2)[0];
    if (other) burn(s, a, other, `1d${superiorityDie(a)}`, attackInfo(a).damageType, name, events);
  }
  if (id === 'maneuver') {
    const ally = around(s, a, 12, (x) => !foes(x, a) && canReact(s, x))[0];
    if (ally) { react(s, ally); addEffect(ally, { spell: 'maneuver', name, by: a.id, cond: 'reposicionado', speed: 15, bonusDisengage: true, ttlOwnEnds: 1 }); log(s, 'combat', `${name}: ${ally.name} ganha 4,5 m e pode Desengajar com a ação bônus no próximo turno.`); }
  }
}

// ------------------------------------------------------------------ começo do turno

export function turnStart(s: GameState, c: Creature, events: GameEvent[]) {
  // ações lendárias voltam; sopros e afins rolam o d6 da recarga
  if (c.used?.legendary) c.used.legendary = 0;
  for (const a of statActs(c.stat)) if (a.recharge && c.used?.[`stat:${a.id}`]) {
    const v = rnd(6);
    if (v >= a.recharge) c.used[`stat:${a.id}`] = 0;
    log(s, 'secret', `${c.name}: ${a.name} ${v >= a.recharge ? 'recarregou' : 'não recarregou'} (d6: ${v}).`, { to: 'dm' });
  }
  const heal = (n: number, name: string) => { const got = restore(c, n); if (got) { log(s, 'combat', `${name}: ${c.name} recupera ${got} PV.`); events.push({ k: 'heal', id: c.id, amount: got }); } };
  if (c.hp > 0 && c.hp <= c.maxHp / 2 && lv(c, 'fighter', 'champion') >= 18) heal(5 + am(c, 'con'), 'Sobrevivente');
  for (const e of [...(c.effects ?? [])]) if (e.regen && c.hp > 0) heal(e.regen, e.name);
  // Toque da Morte liberado: quem está preso com você (ou o prende) sofre no seu turno
  if (c.darkGift === 'touch_of_death' && s.rules.banTouchOfDeath === false) for (const x of around(s, c, 2))
    if (x.effects?.some((e) => e.by === c.id && e.cond === 'agarrado') || c.effects?.some((e) => e.by === x.id && e.cond === 'agarrado')) burn(s, c, x, '1d10', 'necrótico', 'Contato Fulminante', events);
  muddle(s, c, events);
  if (c.dead) return;
  for (const p of around(s, c, 6, (x) => foes(x, c) && canAct(x))) {
    if (c.dead) return;
    if (effect(p, 'nimbus')) burn(s, p, c, '10', 'radiante', 'Halo Sagrado', events);
    if (effect(p, 'dread_lord') && c.effects?.some((e) => e.by === p.id && e.cond === 'amedrontado')) burn(s, p, c, '4d10', 'psíquico', 'Senhor do Pavor', events);
    if (effect(p, 'angel') && !c.used?.[`angel:${p.id}`]) {
      (c.used ??= {})[`angel:${p.id}`] = 1;
      if (!test(s, p, c, 'wis', spellDc(p, 'cha'), 'Anjo Vingador', events, { cond: 'amedrontado', fail: 'amedrontado' })) addEffect(c, { spell: 'angel_fear', name: 'Anjo Vingador', by: p.id, cond: 'amedrontado', open: true, onHit: 'end', ttlEnds: 10 });
    }
  }
}

// ------------------------------------------------------------------ habilidades

const WHY: Record<string, string> = {
  '-3': 'Não é o seu turno.', '-4': 'Você já usou a ação neste turno.', '-5': 'Você já usou a ação bônus neste turno.', '-6': 'Você já usou a reação: ela volta no começo do turno.', '-7': 'Só serve no combate.',
};

export function applyPower(s: GameState, I: Extract<Intent, { t: 'power' }>, ctx: Ctx): Result {
  const events: GameEvent[] = [];
  const fail = (error: string): Result => ({ ok: false, error, events: [] });
  const c = s.creatures[I.id], p = c && powerOf(c, I.power);
  if (!c || !owns(s, ctx, c.id)) return fail('Você não controla essa criatura.');
  if (!p) return fail(`${c.name} não tem essa habilidade agora.`);
  const held = p.id === 'end' || p.id === 'escape' || p.id === 'still';
  if (!held && !canAct(c)) return fail(`${c.name} não pode agir agora.`);
  const slot = slotOf(s, c), cb = slot && isTurnOf(s, c.id) ? s.combat : null;
  const cost = powerCost(c, p), act = p.act;
  const spentAct = statSpent(c, act);
  if (spentAct) return fail(`${p.name}: ${spentAct}.`);
  if (act?.legend && cb) return fail('Ações lendárias só no turno das outras criaturas.');
  // agarrar e empurrar trocam um dos ataques da ação de Ataque
  const swing = p.id === 'grapple' || p.id === 'shove', spare = swing && !!cb?.actionUsed && (cb.attacksLeft ?? 0) > 0;
  let need = p.need ?? 1;
  if (p.id === 'shape' && /_elemental$/.test(I.option ?? '')) need = 2;
  if (p.id === 'lay') need = I.option === 'poison' ? 5 : Math.max(1, Math.floor(+(I.option ?? 5)) || 5);
  const code = powerReady(true, p.res ? leftOf(c, p.res) : 1, p.res ? need : 0, cost,
    { fight: !!slot, turn: !!cb || !!act?.legend, action: !!cb?.actionUsed && !spare, bonus: !!cb?.bonusUsed, reaction: !!slot?.reactionUsed }, !!p.fight);
  if (code === -2) return fail(`${p.name}: sem ${RES[p.res!].label} suficiente. Volta no descanso.`);
  if (code < 0) return fail(WHY[code]);

  // alvos
  const targets = [...new Set(I.targets ?? [])].map((id) => s.creatures[id]).filter((t): t is Creature => !!t && t.sceneId === c.sceneId);
  const t = targets[0];
  if (p.target && p.target !== 'cell') {
    if (!t) return fail('Escolha um alvo.');
    if (t.dead) return fail(`${t.name} está morto.`);
    if (targets.length > (p.max?.(c) ?? 1)) return fail(`${p.name} pega no máximo ${p.max?.(c) ?? 1} criatura(s).`);
    if (p.target === 'foe' && t.id === c.id) return fail('Escolha outra criatura.');
    const range = p.range ?? 1;
    if (dist(c.x, c.y, t.x, t.y) > range) return fail(`${t.name} está longe demais (alcance ${fmtM(range)}).`);
    if (range > 1 && range < 99 && t.id !== c.id && !canSee(s, c, t)) return fail(`${c.name} não vê ${t.name}.`);
  }
  const cell = I.cell, sc = s.scenes[c.sceneId];
  let swap: Creature | undefined;
  if (p.target === 'cell') {
    if (!cell || !sc || !Number.isInteger(cell.x) || !Number.isInteger(cell.y)) return fail('Escolha a casa de destino no mapa.');
    if (dist(c.x, c.y, cell.x, cell.y) > (p.range ?? 1)) return fail(`Longe demais (até ${fmtM(p.range ?? 1)}).`);
    if (!lineOfSight(sc, c.x, c.y, cell.x, cell.y)) return fail(`${c.name} não vê esse lugar.`);
    if (p.id === 'transpose') swap = around(s, c, 6, (o) => !foes(o, c) && o.x === cell.x && o.y === cell.y)[0];
    if (!swap && (!isWalkableTile(tileAt(sc, cell.x, cell.y)) || blockGrid(s, c.sceneId, c.id)[cell.y * sc.w + cell.x])) return fail('Precisa ser um espaço livre.');
  }
  const did = cb ? (cb.did ??= {}) : {};
  const opts = p.options?.(c, s);
  if (opts?.length && !opts.some((o) => o.id === (I.option ?? ''))) return fail(`Escolha uma opção de ${p.name}.`);
  if (opts && !opts.length) return fail(`${p.name}: nenhuma opção disponível agora.`);
  // condições próprias de cada habilidade, antes de gastar
  const undead = t && isUndead(t), type = t ? typeOf(t) : '';
  const no: Record<string, string | false | undefined> = {
    surge: !!did.surge && 'O Surto de Ação só vale uma vez por turno.',
    flurry: !did.attack && 'Primeiro ataque com a ação.', shieldBash: !did.attack && 'Primeiro ataque com a ação.',
    commander: !cb?.actionUsed && !did.attack && 'Primeiro ataque: o Golpe do Comandante troca um dos ataques da ação.',
    charge: !did.surge && 'A Investida Arcana vem com o Surto de Ação.',
    rage: wearing(c) === 'heavy' && 'A fúria não funciona com armadura pesada.',
    wolfTrip: (!t || !did[`struck:${t.id}`] || ['huge', 'gargantuan'].includes(t.stat?.size ?? '')) && 'Só em quem você acertou corpo a corpo neste turno (Grande ou menor).',
    lay: undead || /constructo/.test(type) ? `${t?.name} não se cura assim.` : false,
    thrall: t && (!type.includes('humanoide') || canAct(t)) ? 'O alvo precisa ser um humanoide incapacitado.' : false,
    commandUndead: !!t && !undead && 'Só funciona em mortos-vivos.',
    palmEnd: !!t && !t.effects?.some((e) => e.spell === 'palm' && e.by === c.id) && `${t.name} não carrega as suas vibrações.`,
    leader: !!s.combat && 'São dez minutos de discurso: só fora do combate.', companion: !!s.combat && 'Leva horas: só fora do combate.',
    medic: !!t?.used?.medic && `${t.name} já foi tratado: só depois de um descanso.`,
    shadowStep: (lightAt(s, c) === BRIGHT) && 'Precisa partir da penumbra ou da escuridão.',
    shadowCloak: (lightAt(s, c) === BRIGHT) && 'Só na penumbra ou na escuridão.',
    inspire: t?.id === c.id && 'A inspiração é para outra criatura.', help: t?.id === c.id && 'Escolha um aliado.',
  };
  if (no[p.id]) return fail(no[p.id] as string);

  if (act?.only && t && !t.conditions.includes(act.only)) return fail(`${p.name} só funciona em quem está ${act.only}.`);
  if (act?.humanoid && t && !/humanoide/i.test(typeOf(t)) && t.kind !== 'pc') return fail(`${p.name} só funciona em humanoides.`);

  // paga
  if (cb) {
    if (spare) cb.attacksLeft!--;
    else if (cost === 'action') { cb.actionUsed = true; cb.attacksLeft = swing ? attacksPerAction(c) - 1 : 0; if (swing) did.attack = 1; }
    if (cost === 'bonus') cb.bonusUsed = true;
  }
  if (cost === 'reaction' && slot) slot.reactionUsed = true;
  if (p.res) useUp(c, p.res, need);
  if (act) {
    if (act.recharge || act.perDay) useUp(c, `stat:${act.id}`);
    const r = statAct(s, c, act, targets, events);
    if (!r.ok) return r;
    events.push({ k: 'toast', to: 'all', text: `${c.name}: ${p.name}`, tone: 'bad' });
    return { ok: true, events };
  }

  const say = (text: string) => log(s, 'combat', `${p.icon} ${c.name} usa ${p.name}${text ? `: ${text}` : ''}.`);
  const give = (o: Creature, e: Partial<Effect>) => addEffect(o, { spell: p.id, name: p.name, by: c.id, ...e });
  const heal = (o: Creature, n: number) => { const got = restore(o, n); if (got) events.push({ k: 'heal', id: o.id, amount: got }); return got; };
  const show = (rr: ReturnType<typeof roll>, label: string, tone: 'good' | 'bad' = 'good') => events.push({ k: 'dice', to: 'all', who: c.name, id: c.id, label, value: rr.total, detail: rr.text, tone, faces: rr.dice, mod: rr.mod, outcome: tone === 'good' ? 'heal' : undefined });
  const go = (x: number, y: number) => { const path = [{ x: c.x, y: c.y }, { x, y }]; c.facing = Math.atan2(x - c.x, y - c.y); c.x = x; c.y = y; events.push({ k: 'move', id: c.id, path }); };
  const concentrate = () => { endConcentration(s, c, `usou ${p.name}`); c.concentration = p.id; c.concEnds = 10; };
  const contest = (o: Creature, name: string) => {
    const { r, bonus: b, total: mine, text } = skillRoll(s, c, 'athletics'), theirs = skillRoll(s, o, slipSkill(o)).total, ok = !canAct(o) || mine > theirs;
    events.push({ k: 'dice', to: 'all', who: c.name, id: c.id, label: `${name}: Atletismo`, value: mine, detail: `d20 ${text} contra ${theirs}`, faces: d20Faces(r), mod: b, vs: theirs, vsLabel: o.name, tone: ok ? 'good' : 'bad', outcome: ok ? 'pass' : 'fail' });
    return { ok, text: `Atletismo ${mine} contra ${theirs} de ${o.name}` };
  };
  const knock = (o: Creature) => {
    const r = contest(o, p.name);
    say(`${r.text} — ${r.ok ? (I.option === 'prone' ? 'derruba' : 'empurra 1,5 m') : 'não consegue'}`);
    if (r.ok) { if (I.option === 'prone') prone(o, c.id); else push(s, c, o, 1, events); }
  };
  /** Expulsar: quem falha foge (não age nem reage) até sofrer dano. */
  const turn = (kinds: RegExp) => {
    const list = around(s, c, 6, (o) => foes(o, c) && kinds.test(typeOf(o)) && canSee(s, o, c)), dc = spellDc(c, 'wis') + (bears(c, 'supplicant_icon') ? 2 : 0);
    const sun = p.id === 'turnUndead' && list.length > 0 && autoOn(c, 'sunTurn') && leftOf(c, 'sunSymbol') >= 3;
    if (sun) useUp(c, 'sunSymbol', 3);
    say(list.length ? `CD ${dc} de Sabedoria` : 'ninguém por perto é afetado');
    for (const o of list) {
      const ok = test(s, c, o, 'wis', dc, p.name, events, { cond: 'expulso', hinder: sun, fail: 'expulso' });
      const r = turnUndead(ok, o.stat?.cr ?? 0, p.id === 'turnUndead' ? lv(c, 'cleric') : 0, isUndead(o));
      if (r === 2) { log(s, 'combat', `${o.name} é destruído pela luz divina.`); damage(s, o, o.hp + (o.tempHp ?? 0), events, false, { by: c }); }
      else if (r === 1) give(o, { spell: 'turned', cond: 'expulso', onHit: 'end', ttlOwnEnds: 10 });
    }
  };
  /** Medo ou encanto em área. */
  const awe = (list: Creature[], ab: Ability, dc: number, fx: Partial<Effect>) => {
    say(list.length ? `CD ${dc}` : 'ninguém por perto é afetado');
    let any = false;
    for (const o of list) if (!test(s, c, o, ab, dc, p.name, events, { cond: fx.cond, fail: fx.cond })) any = give(o, fx) || any;
    return any;
  };

  switch (p.id) {
    case 'help': give(t, { name: `Ajuda de ${c.name}`, nextAdv: true, cond: 'ajudado', ttlStart: true }); say(`o próximo ataque de ${t.name} tem vantagem`); break;
    case 'grapple': { const r = contest(t, 'Agarrar'); say(`${r.text} — ${r.ok ? 'agarra' : 'escapa'}`); if (r.ok) give(t, { name: `Agarrado por ${c.name}`, cond: 'agarrado' }); break; }
    case 'shove': case 'shieldBash': knock(t); break;
    case 'escape': {
      const e = c.effects?.find((x) => x.spell === 'grapple') ?? c.effects?.find((x) => x.escape || x.cond === 'agarrado');
      if (!e) { c.conditions = c.conditions.filter((x) => x !== 'agarrado'); say('se solta'); break; }
      const by = s.creatures[e.by], { r, bonus: b, total, text } = skillRoll(s, c, slipSkill(c));
      const dc = e.escape ?? e.retry?.dc ?? (by ? skillRoll(s, by, 'athletics').total : 10), ok = total >= dc;
      events.push({ k: 'dice', to: 'all', who: c.name, id: c.id, label: `Escapar de ${e.name}`, value: total, detail: `d20 ${text} vs ${dc}`, faces: d20Faces(r), mod: b, vs: dc, vsLabel: 'CD', tone: ok ? 'good' : 'bad', outcome: ok ? 'pass' : 'fail' });
      say(`${total} vs ${dc} — ${ok ? `se livra de ${e.name}` : 'continua preso'}`);
      if (ok) { dropEffect(c, e); settleConcentration(s, e.by, e.spell); }
      break;
    }
    // ---- guerreiro
    case 'surge': did.surge = 1; if (cb) { cb.actionUsed = false; cb.attacksLeft = 0; } say('mais uma ação neste turno'); break;
    case 'feint':
      give(c, { nextAdv: true, advOn: t.id, ttlEnds: 1 });
      give(c, { spell: 'feint_die', firstHit: `1d${superiorityDie(c)}`, ttlEnds: 1 });
      if (cb) cb.firstHitDone = false;
      say(`vantagem no próximo ataque contra ${t.name}`);
      break;
    case 'rally': { const v = Math.max(1, rnd(superiorityDie(c)) + am(c, 'cha')); giveTemp(t, v); say(`${t.name} ganha ${v} PV temporários`); break; }
    case 'commander': {
      const foe = around(s, t, 30, (o) => foes(o, t) && canSee(s, t, o)).sort((x, y) => dist(x.x, x.y, t.x, t.y) - dist(y.x, y.y, t.x, t.y))[0];
      if (cb?.attacksLeft) cb.attacksLeft--;
      const e: Effect = { spell: p.id, name: p.name, by: c.id, weaponDie: `1d${superiorityDie(c)}` };
      addEffect(t, e);
      if (!foe || !strikeBack(s, t, foe, events, p.name, true)) say(`${t.name} não alcança ninguém ou já usou a reação`);
      dropEffect(t, e);
      break;
    }
    case 'footwork': { const v = rnd(superiorityDie(c)); give(c, { ac: v, cond: `CA +${v}`, ttlStart: true }); say(`+${v} na CA até o próximo turno`); break; }
    case 'charge': case 'transpose': case 'shadowStep': case 'escapeMist': {
      const from = { x: c.x, y: c.y };
      go(cell!.x, cell!.y);
      if (swap) { swap.x = from.x; swap.y = from.y; events.push({ k: 'move', id: swap.id, path: [{ x: c.x, y: c.y }, from] }); }
      if (p.id === 'shadowStep') give(c, { nextAdv: true, ttlEnds: 1 });
      if (p.id === 'escapeMist') give(c, { spell: 'cloak', cond: 'invisível', ttlStart: true });
      say(swap ? `troca de lugar com ${swap.name}` : 'reaparece adiante');
      break;
    }
    // ---- bárbaro
    case 'rage':
      endConcentration(s, c, 'entrou em fúria');
      addEffect(c, rageEffect(c, I.option));
      if (lv(c, 'barbarian', 'berserker') >= 6) c.conditions = c.conditions.filter((x) => x !== 'enfeitiçado' && x !== 'amedrontado');
      say(`+${classTable('rageDamage', lv(c, 'barbarian'))} de dano corpo a corpo com Força, resistência a ${I.option === 'Urso' ? 'todo dano, menos psíquico' : 'contundente, cortante e perfurante'}`);
      break;
    case 'calm': dropEffect(c, effect(c, 'rage')!); say(''); break;
    case 'eagle': case 'windDash': if (cb) cb.dashFeet = (cb.dashFeet ?? 0) + speedOf(c, s.rules); say(`+${fmtM(speedOf(c, s.rules) / 5)} de deslocamento`); break;
    case 'intimidate': awe([t], 'wis', classDc(c, 'cha'), { cond: 'amedrontado', ttlEnds: 2 }); break;
    // ---- paladino
    case 'lay':
      if (I.option === 'poison') {
        for (const e of (t.effects ?? []).filter((x) => x.cond === 'envenenado' || x.spell === 'contagion')) dropEffect(t, e);
        t.conditions = t.conditions.filter((x) => x !== 'envenenado');
        say(`tira o veneno ou a doença de ${t.name}`);
      } else say(`${t.name} recupera ${heal(t, need)} PV (restam ${leftOf(c, 'lay')} na reserva)`);
      break;
    case 'sense': {
      const list = around(s, c, 12, (o) => /celestia|corruptor|ínfero|infero|demônio|diabo|morto-vivo/.test(typeOf(o)) && (!sc || lineOfSight(sc, c.x, c.y, o.x, o.y)));
      const text = list.length ? list.map((o) => `${isUndead(o) ? 'morto-vivo' : isFiend(o) ? 'corruptor' : 'celestial'} a ${fmtM(dist(c.x, c.y, o.x, o.y))}`).join(', ') : 'nada por perto';
      say('procura presenças à volta');
      log(s, 'secret', `Sentido Divino de ${c.name}: ${text}.`, { to: addressOf(c) });
      events.push({ k: 'toast', to: addressOf(c), text: `Sentido Divino: ${text}`, tone: 'info' });
      break;
    }
    case 'cleanse': {
      const e = t.effects?.find((x) => s.creatures[x.by] && foes(s.creatures[x.by], t)) ?? t.effects?.[0];
      if (e) { dropEffect(t, e); settleConcentration(s, e.by, e.spell); }
      say(e ? `encerra ${e.name} em ${t.name}` : `nada a encerrar em ${t.name}`);
      break;
    }
    case 'sacred': { const v = Math.max(1, am(c, 'cha')); give(c, { toHit: v, cond: 'arma sagrada', ttlEnds: 10 }); say(`+${v} nos ataques com arma por 1 minuto`); break; }
    case 'turnUnholy': turn(/morto-vivo|corruptor|ínfero|infero|demônio|diabo/); break;
    case 'turnFaithless': turn(/fada|corruptor|ínfero|infero|demônio|diabo/); break;
    case 'turnUndead': turn(/morto-vivo/); break;
    case 'vines': awe([t], am(t, 'str') >= am(t, 'dex') ? 'str' : 'dex', spellDc(c, 'cha'), { cond: 'impedido', retry: { ab: am(t, 'str') >= am(t, 'dex') ? 'str' : 'dex', dc: spellDc(c, 'cha') } }); break;
    case 'abjure': {
      say(`${t.name}`);
      const dc = spellDc(c, 'cha');
      if (!test(s, c, t, 'wis', dc, p.name, events, { cond: 'amedrontado', hinder: isFiend(t) || isUndead(t), fail: 'amedrontado e parado no lugar', pass: 'só fica mais lento' })) give(t, { cond: 'amedrontado', stuck: true, onHit: 'end', ttlEnds: 10 });
      else give(t, { cond: 'lento', onHit: 'end', ttlEnds: 10 });
      break;
    }
    case 'vow': give(c, { advOn: t.id, cond: `voto contra ${t.name}`, ttlEnds: 10 }); say(`vantagem contra ${t.name} por 1 minuto`); break;
    case 'nimbus': give(c, { cond: 'halo sagrado', glow: { bright: 30, dim: 30 }, ttlEnds: 10 }); say('10 de dano radiante a cada inimigo que começar o turno a até 9 m'); break;
    case 'elder': give(c, { cond: 'campeão dos anciões', regen: 10, ttlEnds: 10 }); for (const o of around(s, c, 2, (x) => foes(x, c))) give(o, { spell: 'elder_dis', saveDis: true, ttlEnds: 10 }); say('recupera 10 PV por turno'); break;
    case 'angel': give(c, { cond: 'voando', speed: Math.max(0, 60 - c.speed), ttlEnds: 600 }); say('asas e uma aura de pavor'); break;
    case 'dreadLord': give(c, { spell: 'dread_lord', cond: 'senhor do pavor', dodge: true, ttlEnds: 10 }); say('trevas a 9 m'); break;
    // ---- patrulheiro
    case 'vanish': hide(s, c, events); break;
    case 'volley': case 'whirlwind': {
      const reach = attackInfo(c).range, bow = !!item(c.equipment.mainHand)?.props?.includes('ranged');
      if (bow !== (p.id === 'volley')) { if (cb) cb.actionUsed = false; return fail(bow ? 'O Ataque Giratório é com arma corpo a corpo.' : 'A Saraivada é com arma à distância.'); }
      const list = p.id === 'volley' ? [t, ...around(s, t, 2, (o) => foes(o, c))] : around(s, c, reach, (o) => foes(o, c));
      say(`${list.length} alvo${list.length === 1 ? '' : 's'}`);
      for (const o of list) if (!o.dead && !c.dead) { const r = applyIntent(s, { t: 'attack', id: c.id, target: o.id, free: true }, { isDm: true, playerKey: '', internal: true }); events.push(...r.events); if (!r.ok) log(s, 'combat', `${o.name}: ${r.error}`); }
      break;
    }
    case 'companion': {
      const m = BUILTIN_MONSTERS.find((x) => x.id === I.option)!;
      for (const o of Object.values(s.creatures)) if (o.summon?.spell === p.id && o.summon.by === c.id) delete s.creatures[o.id];
      const [beast] = summon(s, c, [m], p.id, false);
      if (beast?.stat) {
        beast.fixedAc = (beast.fixedAc ?? 10) + c.prof;
        beast.maxHp = beast.hp = Math.max(beast.maxHp, 4 * lv(c, 'ranger'));
        for (const a of beast.stat.attacks) { a.toHit += c.prof; a.damage += `+${c.prof}`; }
      }
      say(`${beast?.name ?? m.name} atende ao chamado`);
      break;
    }
    // ---- monge
    case 'flurry': did.strikes = 2; say('dois golpes desarmados'); break;
    case 'patient': give(c, { spell: 'dodge', name: 'Esquivar', dodge: true, cond: 'esquivando', ttlStart: true }); say('se esquiva'); break;
    case 'windSlip': if (cb) cb.disengaged = true; say('não provoca ataques de oportunidade neste turno'); break;
    case 'still': {
      for (const e of (c.effects ?? []).filter((x) => x.cond === 'enfeitiçado' || x.cond === 'amedrontado')) { dropEffect(c, e); settleConcentration(s, e.by, e.spell); }
      c.conditions = c.conditions.filter((x) => x !== 'enfeitiçado' && x !== 'amedrontado');
      say('afasta o medo e o encanto');
      break;
    }
    case 'whole': say(`recupera ${heal(c, 3 * lv(c, 'monk'))} PV`); break;
    case 'empty': give(c, { cond: 'invisível', resist: ['contundente', 'perfurante', 'cortante', ...ELEMENTAL, 'necrótico', 'radiante', 'veneno', 'psíquico'], ttlEnds: 10 }); say('invisível e resistente a tudo, menos energia'); break;
    case 'palmEnd': {
      dropEffect(t, t.effects!.find((e) => e.spell === 'palm')!);
      if (!test(s, c, t, 'con', classDc(c, 'wis'), 'Palma Vibrante', events, { single: true, fail: 'cai a 0 PV' })) damage(s, t, t.hp + (t.tempHp ?? 0), events, false, { by: c });
      else burn(s, c, t, '10d10', 'necrótico', 'Palma Vibrante', events);
      break;
    }
    case 'shadowCloak': case 'trickCloak': give(c, { spell: 'cloak', cond: 'invisível', ttlEnds: p.id === 'trickCloak' ? 2 : undefined }); say('some nas sombras até atacar ou conjurar'); break;
    // ---- bardo
    case 'inspire': { const die = classTable('inspiration', lv(c, 'bard')); give(t, { name: `Inspiração de ${c.name}`, boost: die, cond: `inspirado (d${die})`, ttlEnds: 100 }); say(`${t.name} guarda 1d${die}`); break; }
    case 'countercharm': for (const o of [c, ...around(s, c, 6, (x) => !foes(x, c))]) give(o, { saveAdv: ['amedrontado', 'enfeitiçado'], cond: 'protegido pela canção', ttlEnds: 2 }); say('vantagem contra medo e encanto'); break;
    case 'tale': { const die = classTable('inspiration', lv(c, 'bard')), v = rnd(die); give(c, { lvl: v, cond: `conto: ${TALES[v - 1]}` }); say(`d${die} = ${v}, ${TALES[v - 1]}`); break; }
    case 'tellTale': tellTale(s, c, t, events); break;
    // ---- clérigo
    case 'preserve': {
      let pool = 5 * lv(c, 'cleric');
      const parts: string[] = [];
      for (const o of [c, ...around(s, c, 6, (x) => !foes(x, c) && !isUndead(x))].sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp)) {
        const got = heal(o, Math.min(pool, Math.max(0, Math.floor(o.maxHp / 2) - o.hp)));
        pool -= got;
        if (got) parts.push(`${o.name} +${got} PV`);
      }
      say(parts.join(', ') || 'ninguém abaixo da metade dos PV');
      break;
    }
    case 'dawn': {
      const rr = roll(`2d10+${lv(c, 'cleric')}`), dc = spellDc(c, 'wis'), list = around(s, c, 6, (o) => foes(o, c));
      say(`${rr.text} radiante`);
      show(rr, p.name, 'bad');
      for (const o of list) { const ok = test(s, c, o, 'con', dc, p.name, events, { type: 'radiante', fail: 'dano inteiro', pass: 'metade' }), [amt] = adjustDamage(o, ok ? Math.floor(rr.total / 2) : rr.total, 'radiante'); damage(s, o, amt, events, false, { by: c, type: 'radiante' }); }
      s.zones = s.zones?.filter((z) => z.spell !== 'darkness' || z.sceneId !== c.sceneId || dist(z.x, z.y, c.x, c.y) > 6);
      break;
    }
    case 'corona': give(c, { cond: 'coroa de luz', ttlEnds: 10 }); for (const o of around(s, c, 12, (x) => foes(x, c))) give(o, { saveDis: true, cond: 'ofuscado', ttlEnds: 10 }); say('inimigos a 18 m têm desvantagem contra as suas magias'); break;
    case 'charmNature': awe(around(s, c, 6, (o) => foes(o, c) && /besta|planta/.test(typeOf(o))), 'wis', spellDc(c, 'wis'), { cond: 'enfeitiçado', onHit: 'end', ttlEnds: 10 }); break;
    case 'duplicity': concentrate(); give(c, { conc: true, cond: 'duplicidade', ttlEnds: 10 }); say('uma cópia luta ao seu lado'); break;
    case 'trickBless': give(t, { cond: 'passos leves', ttlEnds: 600 }); say(`${t.name} tem vantagem em Furtividade por 1 hora`); break;
    case 'plea': { const v = rnd(100), ok = lv(c, 'cleric') >= 20 || v <= lv(c, 'cleric'); if (!ok) c.used!.plea = 0; say(`d100 = ${v} — ${ok ? 'a divindade responde (o mestre decide como)' : 'sem resposta'}`); if (!ok) c.used!.plea = 1; events.push({ k: 'toast', to: 'all', text: ok ? 'A divindade responde!' : 'Sem resposta divina.', tone: ok ? 'good' : 'info' }); break; }
    // ---- druida
    case 'shape': case 'morph': {
      const m = BUILTIN_MONSTERS.find((x) => x.id === I.option)!;
      transform(s, c, m, p.id === 'shape' ? { spell: 'wild_shape', name: 'Forma Selvagem', by: c.id, ttlEnds: Math.floor(lv(c, 'druid') / 2) * 600 } : { spell: 'polymorph', name: 'Metamorfo', by: c.id, ttlEnds: 600 });
      say(`vira ${m.name}`);
      break;
    }
    case 'unshape': { const e = effect(c, c.form!.spell); say(''); if (e) { dropEffect(c, e); settleConcentration(s, e.by, e.spell); } break; }
    case 'moonHeal': { const L = +I.option!, o = slotChoices(c, 1).find((x) => x.level === L && x.left > 0)!; paySlot(c, L, o.pact); const rr = roll(`${L}d8`); show(rr, p.name); say(`recupera ${heal(c, rr.total)} PV`); break; }
    // ---- feiticeiro
    case 'toSlot': { const L = +I.option!; useUp(c, 'sp', classTable('slotCost', L)); c.spellcasting!.used[L - 1]--; say(`um espaço de ${L}º nível de volta`); break; }
    case 'toPoints': { const L = +I.option!, o = slotChoices(c, 1).find((x) => x.level === L && x.left > 0)!; paySlot(c, L, o.pact); c.used!.sp = Math.max(0, (c.used!.sp ?? 0) - L); say(`+${L} ponto${L > 1 ? 's' : ''} de feitiçaria`); break; }
    case 'tides': give(c, { nextAdv: true, cond: 'marés de caos' }); say('vantagem no próximo ataque ou resistência'); break;
    case 'end':
      if (I.option === 'conc') { endConcentration(s, c, 'encerrada'); break; }
      for (const o of Object.values(s.creatures)) for (const e of [...(o.effects ?? [])]) if (e.by === c.id && e.spell === I.option) dropEffect(o, e);
      s.zones = s.zones?.filter((z) => z.by !== c.id || z.spell !== I.option);
      say(SPELL[I.option!]?.name ?? 'asas');
      break;
    case 'eagleFly': give(c, { cond: 'voando', ttlOwnEnds: 1 }); say('sai do chão em fúria'); break;
    case 'wolfTrip': say(`${t.name} vai ao chão`); prone(t, c.id); break;
    case 'whip': case 'airFist': {
      const whip = p.id === 'whip', dc = spellDc(c, 'wis'), ok = test(s, c, t, whip ? 'dex' : 'str', dc, p.name, events, { magic: true, single: true, pass: 'metade' });
      burn(s, c, t, '3d10', 'contundente', p.name, events, ok);
      if (!ok && !t.dead) { if (whip && I.option === 'pull') push(s, c, t, -5, events); else { if (!whip) push(s, c, t, 4, events); prone(t, c.id); } }
      break;
    }
    case 'fireFangs': give(c, { cond: 'presas de fogo', ttlOwnEnds: 1 }); say(''); break;
    case 'wings': give(c, { spell: 'dragon_wings', cond: 'voando' }); say('abre as asas'); break;
    case 'affinity': give(c, { resist: [c.dragon!], cond: `resiste a ${c.dragon}`, ttlEnds: 600 }); say(`resistência a ${c.dragon} por 1 hora`); break;
    case 'dragonFear': concentrate(); if (!awe(around(s, c, 12, (o) => foes(o, c)), 'wis', spellDc(c, 'cha'), { cond: I.option, conc: true })) endConcentration(s, c, 'ninguém foi afetado'); break;
    // ---- bruxo
    case 'fey': awe(around(s, c, 2, (o) => foes(o, c)), 'wis', spellDc(c, 'cha'), { cond: I.option, ttlEnds: 2 }); break;
    case 'delirium': concentrate(); if (!awe([t], 'wis', spellDc(c, 'cha'), { cond: 'hipnotizado', conc: true, onHit: 'end' })) endConcentration(s, c, 'o alvo resistiu'); break;
    case 'thrall': takeControl(s, c, t, { spell: p.id, name: p.name, by: c.id, cond: 'lacaio', control: true }, dropEffect, addEffect); say(`${t.name} passa a obedecer`); break;
    // ---- mago
    case 'portent': {
      const list = portents(c), v = list[+I.option!], key = [0, 1, 2].map((i) => `portent${i}`).find((k) => c.used?.[k] === v)!;
      c.used![key] = 0;
      give(t, { fixed: v, cond: 'prodígio', ttlEnds: 2 });
      say(`o próximo d20 de ${t.name} será ${v}`);
      break;
    }
    case 'gaze': awe([t], 'wis', spellDc(c, 'int'), { cond: 'hipnotizado', onHit: 'end', ttlEnds: 2 }); break;
    case 'commandUndead':
      if (!test(s, c, t, 'cha', spellDc(c, 'int'), p.name, events, { single: true, fail: 'obedece' })) takeControl(s, c, t, { spell: p.id, name: p.name, by: c.id, cond: 'controlado', control: true }, dropEffect, addEffect);
      break;
    case 'thirdEye': give(c, I.option === 'dark' ? { senses: { darkvision: 60 }, cond: 'visão no escuro' } : { senses: { truesight: 10 }, cond: 'vê o invisível' }); say(''); break;
    // ---- raça e talentos
    case 'sunHold': awe(around(s, c, 6, (o) => /vampir/i.test(`${o.name} ${o.stat?.name ?? ''}`)), 'wis', 15, { cond: 'paralisado', retry: { ab: 'wis', dc: 15 }, ttlEnds: 10 }); break;
    case 'sunLight': give(c, { cond: 'luz do sol', glow: { bright: 30, dim: 30 }, ttlEnds: 100 }); say('luz do sol por 10 minutos'); break;
    case 'iconHeal': {
      if (isUndead(t) || isFiend(t) || /constructo/.test(typeOf(t))) { say(`${t.name} não pode ser curado por ele`); break; }
      const rr = roll('3d8+3');
      show(rr, p.name);
      say(`${t.name} recupera ${heal(t, rr.total)} PV (${rr.text})`);
      break;
    }
    case 'bladeMantle':
      concentrate();
      c.concentration = 'crusaders_mantle';
      give(c, { spell: 'crusaders_mantle', name: SPELL.crusaders_mantle.name, conc: true, lvl: 3 });
      say('manto do cruzado, com concentração');
      break;
    case 'terror': awe(around(s, c, 6, (o) => foes(o, c)), 'wis', 15, { cond: 'amedrontado', retry: { ab: 'wis', dc: 15 }, ttlEnds: 10 }); break;
    case 'pastLife': give(c, { boost: 6, boostFor: 'check', ttlEnds: 600 }); say('+1d6 no próximo teste'); break;
    case 'borrowed': give(c, { checkAdv: ['investigation', 'perception'], immune: ['cego'], ttlEnds: 600 }); say('vê pelos olhos dos observadores por 1 hora'); break;
    case 'scatter': {
      const { total, text } = skillRoll(s, c, 'animal'), ok = total >= 15;
      if (ok) { const eyes = effect(c, 'borrowed'); if (eyes) dropEffect(c, eyes); give(c, { cond: 'sem observadores', ttlEnds: 600 }); }
      say(`Lidar com Animais ${text} = ${total} vs CD 15 — ${ok ? 'os observadores somem por 1 hora' : 'eles continuam ali'}`);
      break;
    }
    case 'breath': {
      const b = c.breath!, cone = /cone/i.test(b.area), dc = classDc(c, 'con'), rr = roll(`${classTable('breath', c.level)}d6`);
      const list = areaVictims(s, c, { shape: cone ? 'cone' : 'line', size: cone ? 3 : 6, fromSelf: true }, t.x, t.y);
      say(`${b.area}, ${rr.text} ${b.damageType}`);
      show(rr, p.name, 'bad');
      for (const o of list) { const ok = test(s, c, o, b.save, dc, p.name, events, { type: b.damageType, fail: 'dano inteiro', pass: 'metade' }), [amt] = adjustDamage(o, harmAfterSave(s, o, rr.total, ok, true, b.save), b.damageType); damage(s, o, amt, events, false, { by: c, type: b.damageType }); }
      break;
    }
    case 'leader': { const v = Math.max(1, c.level + am(c, 'cha')), list = [c, ...around(s, c, 6, (o) => !foes(o, c))].slice(0, 6); for (const o of list) giveTemp(o, v); say(`${v} PV temporários para ${list.map((o) => o.name).join(', ')}`); break; }
    case 'medic': { const rr = roll(`1d6+${4 + (t.level || 1)}`); (t.used ??= {}).medic = 1; show(rr, p.name); say(`${t.name} recupera ${heal(t, rr.total)} PV`); break; }
  }
  if (p.id !== 'vanish') events.push({ k: 'toast', to: 'all', text: `${c.name}: ${p.name}`, tone: p.target === 'foe' ? 'bad' : 'good' });
  joinSummons(s, events);
  return { ok: true, events };
}

/** Resolve uma ação lida do bloco: quem está na área testa, sofre o dano e fica com a condição. */
function statAct(s: GameState, c: Creature, a: StatAct, picked: Creature[], events: GameEvent[]): Result {
  const t = picked[0], sc = s.scenes[c.sceneId];
  if (a.attack !== undefined) {
    const r = applyIntent(s, { t: 'attack', id: c.id, target: t.id, weapon: a.attack, free: true }, { isDm: true, playerKey: '', internal: true });
    return { ...r, events: [...events, ...r.events] };
  }
  const safe = `safe:${c.id}:${a.name}`;
  const hit = a.area === 'one' ? picked : a.area === 'burst' ? around(s, c, a.size, (o) => lineOfSight(sc, c.x, c.y, o.x, o.y))
    : areaVictims(s, c, { shape: a.area === 'ball' ? 'sphere' : a.area, size: a.size, fromSelf: a.area !== 'ball' }, t.x, t.y);
  const list = hit.filter((o) => o.id !== c.id && !o.dead && !o.used?.[safe] && !(a.foes && !foes(o, c)) && !(a.noUndead && (isUndead(o) || /constructo/i.test(typeOf(o)))) && !(a.humanoid && o.kind !== 'pc' && !/humanoide/i.test(typeOf(o))));
  const pool = (l: [string, string][]) => l.map(([dice, type]) => ({ type, r: roll(dice) }));
  const fail = pool(a.harm), pass = pool(a.passHarm);
  if (t) c.facing = Math.atan2(t.x - c.x, t.y - c.y);
  log(s, 'combat', `☠ ${c.name} usa ${a.name}${fail.length ? `: ${fail.map((x) => `${x.r.text} ${x.type}`).join(' e ')}` : ''}.${list.length ? '' : ' Ninguém foi pego.'}`);
  for (const { r, type } of fail) events.push({ k: 'dice', to: 'all', who: c.name, id: c.id, label: `${a.name}: ${type}`, value: r.total, detail: r.text, tone: 'bad', faces: r.dice, mod: r.mod });
  let dealt = 0;
  for (const o of list) {
    let ok: boolean, worse = false;
    if (a.toHit) {
      const r = d20(), total = r.value + a.toHit, ac = armorClass(o);
      ok = r.value !== 20 && (r.value === 1 || total < ac);
      events.push({ k: 'dice', to: 'all', who: c.name, id: c.id, label: `${a.name} contra ${o.name}`, value: total, detail: `d20 ${r.value} ${fmtMod(a.toHit)}`, faces: d20Faces(r), mod: a.toHit, tone: ok ? 'bad' : 'good', outcome: ok ? 'miss' : 'hit' });
      log(s, 'combat', `${a.name} contra ${o.name}: ${total} — ${ok ? 'errou' : 'acertou'}.`);
    } else {
      const save = rollSave(s, o, a.ab, a.dc, events, `${a.name} (${AB_NAME[a.ab]})`, false, { by: c, cond: a.cond, type: fail[0]?.type, single: a.area === 'one' });
      ok = save.ok;
      worse = !ok && a.dc - save.value >= 5;
      log(s, 'combat', `${a.name}: ${o.name} testa ${AB_NAME[a.ab]} ${save.text} vs CD ${a.dc} — ${ok ? 'resiste' : 'falha'}.`);
    }
    for (const { r, type } of ok && pass.length ? pass : fail) {
      const [amt] = adjustDamage(o, ok && pass.length ? r.total : harmAfterSave(s, o, r.total, ok, a.half, a.ab), type);
      dealt += amt;
      damage(s, o, amt, events, false, { by: c, type });
    }
    if (!ok && a.drop) damage(s, o, o.hp + (o.tempHp ?? 0), events, false, { by: c });
    if (ok && a.once) (o.used ??= {})[safe] = 1;
    const cond = ok ? a.passCond : worse ? a.worse ?? a.cond : a.cond;
    if (!cond || o.dead) continue;
    if (cond === 'caído') { prone(o, c.id); continue; }
    addEffect(o, {
      spell: `stat_${a.name}`, name: a.name, by: c.id, cond, escape: a.escape, retry: a.retry && !worse ? { ab: a.ab, dc: a.dc } : undefined,
      ...(a.own || ok ? { ttlOwnEnds: 1 } : { ttlEnds: a.ends }), onHit: cond === 'enfeitiçado' ? { ab: a.ab, dc: a.dc } : undefined,
    });
    log(s, 'combat', `${o.name} fica ${cond}${a.escape ? ` (CD ${a.escape} para escapar)` : ''}.`);
  }
  if (a.drain && dealt) {
    const got = restore(c, dealt);
    if (got) { log(s, 'combat', `${c.name} recupera ${got} PV.`); events.push({ k: 'heal', id: c.id, amount: got }); }
  }
  return { ok: true, events };
}

/** Teste de Furtividade para se esconder (resultado só para o dono e o mestre). */
function hide(s: GameState, c: Creature, events: GameEvent[]) {
  const { r, bonus: b, total: tot, text } = skillRoll(s, c, 'stealth');
  for (const to of new Set([addressOf(c), 'dm'])) {
    log(s, 'secret', `${c.name} tenta se esconder (ação bônus): Furtividade ${text} = ${tot}.`, { to });
    events.push({ k: 'dice', to, who: c.name, id: c.id, label: 'Furtividade (Esconder)', value: tot, detail: `d20 ${text}`, faces: d20Faces(r), mod: b });
  }
}

/** Contos do Além: libera o conto guardado (Colégio dos Espíritos). */
function tellTale(s: GameState, c: Creature, t: Creature, events: GameEvent[]) {
  const held = effect(c, 'tale')!, n = held.lvl ?? 1, die = classTable('inspiration', lv(c, 'bard')), cha = Math.max(1, am(c, 'cha')), dc = spellDc(c, 'cha'), name = TALES[n - 1];
  dropEffect(c, held);
  const give = (o: Creature, e: Partial<Effect>) => addEffect(o, { spell: `tale_${n}`, name, by: c.id, ...e });
  const near = (o: Creature, r: number) => around(s, o, r, (x) => foes(x, c));
  const strike = (o: Creature, ab: Ability, dice: string, type: string, half: boolean, cond?: Partial<Effect>) => {
    const ok = test(s, c, o, ab, dc, name, events, { magic: true, cond: cond?.cond, type });
    if (!ok || half) burn(s, c, o, dice, type, name, events, ok);
    if (!ok && cond && !o.dead) give(o, cond);
  };
  log(s, 'combat', `🕯 ${c.name} conta ${name} para ${t.name}.`);
  switch (n) {
    case 1: give(t, { boost: die, boostFor: 'check', cond: 'animal esperto', ttlEnds: 100 }); break;
    case 2: strike(t, 'dex', `2d${die}+${cha}`, 'energia', false); break;
    case 3: for (const o of [t, ...around(s, t, 1, (x) => !foes(x, t)).slice(0, 1)]) giveTemp(o, rnd(die) + cha); break;
    case 4: give(t, { speed: 30, cond: 'fugitivo', bonusDisengage: true, ttlEnds: 2 }); break;
    case 5: give(t, { thorns: { dice: `1d${die}`, type: 'energia' }, cond: 'vingador', ttlEnds: 10 }); break;
    case 6: give(t, { ac: 1, speed: 10, cond: 'viajante', ttlEnds: 100 }); giveTemp(t, rnd(die) + lv(c, 'bard'), 'tale_6'); break;
    case 7: strike(t, 'wis', `2d${die}`, 'psíquico', false, { cond: 'incapacitado', ttlEnds: 2 }); break;
    case 8: give(t, { spell: 'cloak', cond: 'invisível', firstHit: `1d${die}`, ttlEnds: 2 }); break;
    case 9: for (const o of near(t, 6)) strike(o, 'str', `3d${die}`, 'trovejante', true, { cond: 'caído' }); break;
    case 10: for (const o of areaVictims(s, c, { shape: 'cone', size: 6, fromSelf: true }, t.x, t.y)) strike(o, 'dex', `4d${die}`, 'fogo', true); break;
    case 11: {
      const got = restore(t, roll(`2d${die}+${cha}`).total);
      const bad = ['cego', 'surdo', 'paralisado', 'petrificado', 'envenenado'];
      for (const e of (t.effects ?? []).filter((x) => x.cond && bad.includes(x.cond))) dropEffect(t, e);
      t.conditions = t.conditions.filter((x) => !bad.includes(x));
      events.push({ k: 'heal', id: t.id, amount: got });
      break;
    }
    case 12: strike(t, 'int', `3d${die}`, 'psíquico', false, { cond: 'atordoado', ttlEnds: 2 }); break;
  }
}
