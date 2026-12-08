import type { Combatant, Creature, GameState, Intent, ItemInstance, LogEntry, Slot } from './types';
import { ITEMS, inst, item, newUid } from './items';
import { d20, fmtMod, maxOf, rnd, roll } from './dice';
import { armorClass, creatureFromTemplate, mod, passivePerception, saveBonus, skillBonus } from './templates';
import { dist, isWalkableTile, pathTo, reachable, tileAt } from './grid';
import { monsterToCreature, splitDamage } from './dnd/monstros';
import { canSee, LIGHT_SOURCES, lightGrid, lightOptions, SEEN_DIM, SEEN_GRAY, visionGrid } from './vision';

// O motor de regras. Roda SOMENTE no computador do mestre (o anfitrião).
// Jogadores mandam "intenções"; aqui elas são validadas e aplicadas.

export interface Ctx {
  isDm: boolean;
  playerKey: string;
}

export type GameEvent =
  | { k: 'toast'; to: 'all' | 'dm' | string; text: string; tone?: 'good' | 'bad' | 'info' }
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
      /** Rolagens de iniciativa do mesmo combate aparecem juntas. */
      group?: 'init';
      /** Criatura que rolou. */
      id?: string;
    }
  | { k: 'turn'; id: string; name: string; round: number }
  | { k: 'hit'; id: string; amount: number; crit: boolean }
  | { k: 'miss'; id: string }
  | { k: 'attack'; id: string; target: string }
  | { k: 'openLoot'; to: string; container: string }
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

export function currentCombatant(s: GameState): Creature | null {
  if (!s.combat || !s.combat.order.length) return null;
  return s.creatures[s.combat.order[s.combat.turn]?.creatureId] ?? null;
}

const owns = (s: GameState, ctx: Ctx, id: string) => {
  const c = s.creatures[id];
  return !!c && (ctx.isDm || (!!c.ownerKey && c.ownerKey === ctx.playerKey));
};

const isTurnOf = (s: GameState, id: string) => !!s.combat && currentCombatant(s)?.id === id;

/** Para quem mandar mensagens privadas de uma criatura (dono ou mestre). */
const addressOf = (c: Creature) => (c.ownerKey ? c.ownerKey : 'dm');

/** Ataques disponíveis: os do bloco de estatísticas (bestiário) ou a arma empunhada. */
export function attackOptions(c: Creature): { key: 'main' | number; info: ReturnType<typeof attackInfo> }[] {
  if (c.stat?.attacks.length) return c.stat.attacks.map((_, i) => ({ key: i, info: attackInfo(c, i) }));
  return [{ key: 'main', info: attackInfo(c, 'main') }];
}

export function attackInfo(c: Creature, hand: 'main' | 'off' | number = 'main') {
  // criatura do bestiário: usa os números do bloco de estatísticas
  const sa = c.stat?.attacks.length ? c.stat.attacks[typeof hand === 'number' ? hand : 0] ?? c.stat.attacks[0] : undefined;
  if (sa) {
    const { dice, bonus } = splitDamage(sa.damage);
    const ranged = sa.kind === 'ranged';
    const near = Math.max(1, Math.round(sa.reach / 5));
    return {
      name: sa.name, toHit: sa.toHit, damage: dice, dmgMod: bonus, damageType: sa.damageType, ranged,
      range: near, longRange: ranged ? Math.max(near, Math.round((sa.longRange ?? sa.reach) / 5)) : near, extra: sa.extra,
    };
  }
  if (typeof hand === 'number') hand = 'main';
  const w = item(hand === 'main' ? c.equipment.mainHand : c.equipment.offHand);
  const isWeapon = w && w.type === 'weapon';
  const props = (isWeapon && w.props) || [];
  const ranged = props.includes('ranged');
  const str = mod(c.abilities.str), dex = mod(c.abilities.dex);
  const abil = ranged ? dex : props.includes('finesse') ? Math.max(str, dex) : str;
  const reach = props.includes('reach') ? 2 : 1;
  return {
    name: isWeapon ? w.name : 'Desarmado',
    toHit: abil + c.prof,
    damage: isWeapon ? w.damage ?? '1' : '1',
    dmgMod: abil,
    damageType: isWeapon ? w.damageType ?? '' : 'contundente',
    ranged,
    range: ranged ? w!.range ?? 16 : reach,
    longRange: ranged ? (w!.range ?? 16) * 4 : reach,
    extra: undefined as string | undefined,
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
  const m = mod(c.abilities.dex);
  return { k: 'dice', to: 'all', who: c.name, id: c.id, label: 'Iniciativa', value: o.initiative, detail: `d20 ${o.roll} ${fmtMod(m)}`, faces: [{ sides: 20, value: o.roll }], mod: m, group: 'init' };
}

function startCombat(s: GameState, ids: string[], events: GameEvent[]) {
  const alive = ids.map((id) => s.creatures[id]).filter((c): c is Creature => !!c && !c.dead);
  if (!alive.length) return;
  const groupRolls = new Map<string, number>();
  const order: Combatant[] = alive.map((c) => {
    let r: number;
    const gk = c.kind === 'npc' && s.rules.groupNpcInitiative && c.templateId ? c.templateId : '';
    if (gk && groupRolls.has(gk)) r = groupRolls.get(gk)!;
    else {
      r = rnd(20);
      if (gk) groupRolls.set(gk, r);
    }
    const init = r + mod(c.abilities.dex);
    return { creatureId: c.id, initiative: init, roll: r };
  });
  sortOrder(s, order);
  s.combat = { round: 1, turn: 0, order, movedSquares: 0, actionUsed: false, bonusUsed: false };
  log(s, 'combat', `⚔ COMBATE! Iniciativa: ${order.map((o) => `${s.creatures[o.creatureId].name} ${o.initiative} (d20 ${o.roll}${fmtMod(mod(s.creatures[o.creatureId].abilities.dex))})`).join(' · ')}`);
  for (const o of order) events.push(initEvent(s.creatures[o.creatureId], o));
  // começa por quem pode agir (pula inconscientes)
  const first = order.findIndex((o) => !s.creatures[o.creatureId].conditions.includes('inconsciente'));
  s.combat.turn = Math.max(0, first);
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
    if (c && !c.conditions.includes('inconsciente')) break;
  }
  cb.movedSquares = 0;
  cb.actionUsed = false;
  cb.bonusUsed = false;
  announceTurn(s, events);
}

/** Tira uma criatura da ordem de iniciativa mantendo a vez certa. */
function leaveCombat(s: GameState, id: string, events: GameEvent[]) {
  const cb = s.combat;
  if (!cb) return;
  const idx = cb.order.findIndex((o) => o.creatureId === id);
  if (idx < 0) return;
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

function damage(s: GameState, target: Creature, amount: number, events: GameEvent[], crit: boolean) {
  target.hp = Math.max(0, target.hp - amount);
  events.push({ k: 'hit', id: target.id, amount, crit });
  if (target.hp > 0) return;
  if (target.kind === 'npc' && s.rules.npcDieAtZero) {
    target.dead = true;
    target.conditions = ['morto'];
    log(s, 'combat', `☠ ${target.name} morreu.`);
    leaveCombat(s, target.id, events);
  } else {
    if (!target.conditions.includes('inconsciente')) target.conditions.push('inconsciente');
    log(s, 'combat', `${target.name} caiu inconsciente!`);
  }
}

function removeFromInventory(c: Creature, uid: string): ItemInstance | null {
  const i = c.inventory.findIndex((it) => it.uid === uid);
  if (i < 0) return null;
  return c.inventory.splice(i, 1)[0];
}

function addToInventory(c: Creature, it: ItemInstance) {
  const def = ITEMS[it.itemId];
  const stackable = def && ['food', 'potion', 'ammo', 'treasure', 'misc'].includes(def.type);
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

/** Aplica uma intenção ao estado. Muta `s` e devolve eventos para animação/avisos. */
export function applyIntent(s: GameState, intent: Intent, ctx: Ctx): Result {
  const events: GameEvent[] = [];
  const fail = (error: string): Result => ({ ok: false, error, events: [] });
  const playerName = ctx.isDm ? 'Mestre' : s.players[ctx.playerKey]?.name ?? 'Jogador';

  if (intent.t.startsWith('dm.') && !ctx.isDm) return fail('Só o mestre pode fazer isso.');

  switch (intent.t) {
    // ------------------------------------------------------------ movimento
    case 'move': {
      const c = s.creatures[intent.id];
      if (!c || !owns(s, ctx, c.id)) return fail('Você não controla essa criatura.');
      if (c.dead || c.conditions.includes('inconsciente')) return fail(`${c.name} não pode se mover.`);
      const scene = s.scenes[c.sceneId];
      if (!isWalkableTile(tileAt(scene, intent.x, intent.y))) return fail('Não dá para andar ali.');
      let budget = Infinity;
      const force = ctx.isDm && !!intent.force; // mestre com Shift: reposiciona livremente
      if (s.combat && s.combat.order.some((o) => o.creatureId === c.id)) {
        if (!isTurnOf(s, c.id) && !ctx.isDm) return fail('Não é o seu turno.');
        if (isTurnOf(s, c.id) && !force) budget = c.speed - s.combat.movedSquares;
      } else if (s.combat && !ctx.isDm && c.sceneId === s.activeSceneId) {
        // durante o combate, quem está na cena e fora da iniciativa espera o mestre colocá-lo
        return fail('Há um combate acontecendo: peça ao mestre para entrar na iniciativa.');
      } else if (!ctx.isDm && !s.rules.freeMoveOutOfCombat && !s.canMove[c.id]) {
        return fail('O mestre ainda não liberou seu movimento.');
      }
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
      const feet = r.cost[intent.y * r.w + intent.x];
      if (s.combat && isTurnOf(s, c.id) && !force) s.combat.movedSquares += feet;
      const last = path[path.length - 1], prev = path[path.length - 2] ?? path[0];
      if (last.x !== prev.x || last.y !== prev.y) c.facing = Math.atan2(last.x - prev.x, last.y - prev.y);
      c.x = intent.x; c.y = intent.y;
      events.push({ k: 'move', id: c.id, path });
      return { ok: true, events };
    }

    // ------------------------------------------------------------ ataque
    case 'attack': {
      const a = s.creatures[intent.id], t = s.creatures[intent.target];
      if (!a || !t || !owns(s, ctx, a.id)) return fail('Ataque inválido.');
      if (a.id === t.id) return fail('Você não pode atacar a si mesmo.');
      if (t.dead) return fail(`${t.name} já está morto.`);
      if (a.conditions.includes('inconsciente')) return fail(`${a.name} está inconsciente.`);
      if (s.combat) {
        if (!isTurnOf(s, a.id) && !ctx.isDm) return fail('Não é o seu turno.');
        if (isTurnOf(s, a.id) && s.combat.actionUsed && !ctx.isDm) return fail('Você já usou sua ação neste turno.');
      }
      const info = attackInfo(a, intent.weapon ?? 'main');
      const dd = dist(a.x, a.y, t.x, t.y);
      if (dd > info.longRange) return fail(`${t.name} está fora de alcance (${dd} quadrados).`);
      // vantagem e desvantagem se anulam, não importa quantas fontes de cada
      const advWhy: string[] = [], disWhy: string[] = [];
      if (info.ranged) {
        const enemyAdjacent = Object.values(s.creatures).some((o) => o.sceneId === a.sceneId && !o.dead && o.hostile !== a.hostile && o.id !== a.id && dist(o.x, o.y, a.x, a.y) <= 1);
        if (dd > info.range) disWhy.push('alcance longo');
        if (enemyAdjacent) disWhy.push('inimigo adjacente');
      }
      if (t.conditions.includes('inconsciente')) advWhy.push('alvo inconsciente');
      // luz e visão: atacar quem você não vê / ser atacado por quem você não vê
      const light = lightGrid(s, a.sceneId);
      if (!canSee(s, a, t, light)) disWhy.push(`não vê ${t.name}`);
      if (!canSee(s, t, a, light)) advWhy.push(`${t.name} não o vê`);
      const adv: 'adv' | 'dis' | null = advWhy.length && !disWhy.length ? 'adv' : disWhy.length && !advWhy.length ? 'dis' : null;
      const r = d20(adv);
      const total = r.value + info.toHit;
      const ac = armorClass(t);
      const crit = r.value === 20;
      const hit = crit || (r.value !== 1 && total >= ac);
      if (s.combat && isTurnOf(s, a.id)) s.combat.actionUsed = true;
      a.facing = Math.atan2(t.x - a.x, t.y - a.y);
      events.push({ k: 'attack', id: a.id, target: t.id });
      const advTxt = adv ? ` (${adv === 'adv' ? 'vantagem' : 'desvantagem'}, ${(adv === 'adv' ? advWhy : disWhy).join(', ')}: ${r.rolls.join('/')})`
        : advWhy.length && disWhy.length ? ` (vantagem e desvantagem se anulam: ${[...advWhy, ...disWhy].join(', ')})` : '';
      events.push({
        k: 'dice', to: 'all', who: a.name, id: a.id, label: `Ataque (${info.name}) contra ${t.name}`, value: total, detail: `d20 ${r.value} ${fmtMod(info.toHit)} vs CA ${ac}${advTxt}`, tone: hit ? 'good' : 'bad',
        faces: d20Faces(r), mod: info.toHit, vs: ac, vsLabel: 'CA', outcome: crit ? 'crit' : r.value === 1 ? 'fumble' : hit ? 'hit' : 'miss',
      });
      if (!hit) {
        log(s, 'combat', `${a.name} ataca ${t.name} com ${info.name}: ${r.value}${fmtMod(info.toHit)} = ${total} vs CA ${ac} — ${r.value === 1 ? 'FALHA CRÍTICA' : 'errou'}.${advTxt}`);
        events.push({ k: 'miss', id: t.id });
        return { ok: true, events };
      }
      let dmgTotal: number, dmgText: string;
      const faces: DieFace[] = [];
      if (crit && s.rules.crit === 'maxPlusRoll') {
        const rr = roll(info.damage);
        dmgTotal = maxOf(info.damage) + rr.total + info.dmgMod;
        dmgText = `máx ${maxOf(info.damage)} + ${rr.text} ${fmtMod(info.dmgMod)}`;
        faces.push(...rr.dice);
      } else {
        const rr = roll(info.damage, crit);
        dmgTotal = rr.total + info.dmgMod;
        dmgText = `${rr.text} ${fmtMod(info.dmgMod)}`;
        faces.push(...rr.dice);
      }
      dmgTotal = Math.max(1, dmgTotal);
      // resistência, imunidade e vulnerabilidade do bloco de estatísticas (só tipos simples, ex.: "fogo")
      const adjust = (amount: number, type: string): [number, string] => {
        const has = (list?: string[]) => !!list?.some((x) => x.trim().toLowerCase() === type.toLowerCase());
        if (t.stat && has(t.stat.immune)) return [0, ' (imune)'];
        if (t.stat && has(t.stat.resist)) return [Math.floor(amount / 2), ' (resistente: metade)'];
        if (t.stat && has(t.stat.vulnerable)) return [amount * 2, ' (vulnerável: dobro)'];
        return [amount, ''];
      };
      let defNote: string;
      [dmgTotal, defNote] = adjust(dmgTotal, info.damageType);
      let dmgLine = `${dmgTotal} de dano ${info.damageType}${defNote} [${dmgText}]`;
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
        const rr = roll(ex[1], crit);
        faces.push(...rr.dice);
        let raw = Math.max(0, rr.total), saveNote = '';
        if (save) {
          const half = /metade/i.test(ex[3]), onlyFail = /s[óo] se falhar/i.test(ex[3]);
          if (save.ok && half) raw = Math.floor(raw / 2);
          if (save.ok && onlyFail) raw = 0;
          saveNote = ` (${save.text}${save.ok && half ? ', metade' : save.ok && onlyFail ? ', nada' : ''})`;
        }
        const [amt, note] = adjust(raw, ex[2].toLowerCase());
        dmgTotal += amt;
        dmgLine += ` + ${amt} de ${ex[2].toLowerCase()}${note} [${rr.text}]${saveNote}`;
        extraText = trimEffect(ex[3]);
      } else if (save && extraText) {
        extraText += ` (${save.text})`;
      }
      log(s, 'combat', `${a.name} ${crit ? 'CRITA' : 'acerta'} ${t.name} com ${info.name} (${r.value}${fmtMod(info.toHit)} = ${total} vs CA ${ac}) — ${dmgLine}.${extraText ? ` Efeito: ${extraText}.` : ''}${advTxt}`);
      events.push({ k: 'dice', to: 'all', who: a.name, id: a.id, label: `${crit ? 'Dano CRÍTICO' : 'Dano'} em ${t.name}`, value: dmgTotal, detail: dmgLine, tone: 'bad', faces });
      damage(s, t, dmgTotal, events, crit);
      return { ok: true, events };
    }

    // ------------------------------------------------------------ furto (Prestidigitação)
    case 'steal': {
      const thief = s.creatures[intent.id], victim = s.creatures[intent.target];
      if (!thief || !victim || !owns(s, ctx, thief.id)) return fail('Furto inválido.');
      if (victim.dead) return fail('Alvo morto: use "Saquear".');
      if (dist(thief.x, thief.y, victim.x, victim.y) > 1) return fail('Chegue ao lado do alvo para furtar.');
      const R = s.rules.steal;
      if (s.combat && s.combat.order.some((o) => o.creatureId === thief.id)) {
        if (!isTurnOf(s, thief.id) && !ctx.isDm) return fail('Não é o seu turno.');
        if (R.costsActionInCombat && s.combat.actionUsed && !ctx.isDm) return fail('Você já usou sua ação.');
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
      const seen = visionGrid(s, victim)[thief.y * s.scenes[thief.sceneId].w + thief.x];
      if (seen === SEEN_DIM || seen === SEEN_GRAY) { dc -= 5; dcText += ' −5 (penumbra)'; }
      const success = total >= dc;
      const what = gold ? 'moedas' : ITEMS[target!.it.itemId].name;
      const thiefTo = addressOf(thief);
      const detail = `d20 ${tr.rolls.join('/')} ${fmtMod(bonus)} = ${total} vs ${dcText}`;
      events.push({ k: 'dice', to: thiefTo, who: thief.name, label: 'Prestidigitação', value: total, detail, tone: success ? 'good' : 'bad' });
      if (thiefTo !== 'dm') events.push({ k: 'dice', to: 'dm', who: thief.name, label: 'Prestidigitação (furto)', value: total, detail, tone: success ? 'good' : 'bad' });

      if (success) {
        let got = what;
        if (gold) {
          const amount = Math.max(1, Math.min(victim.gold, rnd(10) + rnd(10)));
          if (victim.gold <= 0) got = 'nada (bolsa vazia)';
          else { victim.gold -= amount; thief.gold += amount; got = `${amount} po`; }
        } else {
          const it = target!.it;
          if (target!.equipped) {
            for (const [slot, e] of equippedEntries(victim)) if (e.uid === it.uid) victim.equipment[slot] = null;
          } else removeFromInventory(victim, it.uid);
          addToInventory(thief, it);
        }
        log(s, 'secret', `🤫 ${thief.name} furtou ${got} de ${victim.name}. (${detail})`, { to: thiefTo });
        if (thiefTo !== 'dm') log(s, 'secret', `[mestre] ${thief.name} furtou ${got} de ${victim.name} sem ser notado. (${detail})`, { to: 'dm' });
        events.push({ k: 'toast', to: thiefTo, text: `Você furtou ${got} de ${victim.name} sem ser notado.`, tone: 'good' });
        return { ok: true, events };
      }
      const margin = dc - total;
      const noticed = margin > R.quietFailMargin;
      if (!noticed) {
        log(s, 'secret', `${thief.name} não conseguiu furtar de ${victim.name}, mas ninguém percebeu. (${detail})`, { to: thiefTo });
        if (thiefTo !== 'dm') log(s, 'secret', `[mestre] ${thief.name} falhou no furto contra ${victim.name} por ${margin}; alvo NÃO percebeu.`, { to: 'dm' });
        events.push({ k: 'toast', to: thiefTo, text: `Você não conseguiu pegar ${what}, mas ninguém percebeu.`, tone: 'info' });
        return { ok: true, events };
      }
      const msg = `${victim.name} PERCEBEU ${thief.name} tentando furtar ${what}!`;
      s.decisions.push({ id: newUid('d'), kind: 'theftNoticed', text: msg, thiefId: thief.id, victimId: victim.id });
      log(s, 'secret', `[mestre] ${msg} (${detail}) — decida a reação.`, { to: 'dm' });
      if (R.thiefKnowsIfNoticed) {
        log(s, 'secret', `👁 ${victim.name} percebeu sua tentativa! (${detail})`, { to: thiefTo });
        events.push({ k: 'toast', to: thiefTo, text: `${victim.name} percebeu sua tentativa!`, tone: 'bad' });
      } else {
        log(s, 'secret', `Você não conseguiu pegar ${what}. (${detail})`, { to: thiefTo });
        events.push({ k: 'toast', to: thiefTo, text: `Você não conseguiu pegar ${what}.`, tone: 'bad' });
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
      if (tx === undefined || ty === undefined) return fail('Não há nada aqui.');
      if (corpse && (!corpse.dead || !s.rules.corpsesLootable)) return fail('Não dá para saquear isso.');
      if (!ctx.isDm && dist(c.x, c.y, tx, ty) > 1) return fail('Chegue mais perto.');
      if (box) {
        if (box.locked && !c.inventory.some((i) => i.itemId === 'key_rusty' || i.itemId === 'thieves_tools')) return fail('Está trancado.');
        if (!box.open) log(s, 'system', `${c.name} abriu ${box.name}.`);
        box.open = true;
      }
      events.push({ k: 'openLoot', to: ctx.isDm ? 'dm' : ctx.playerKey, container: intent.container });
      return { ok: true, events };
    }

    case 'takeFromContainer': {
      const c = s.creatures[intent.id];
      if (!c || !owns(s, ctx, c.id)) return fail('Inválido.');
      const box = s.containers[intent.container];
      const corpse = s.creatures[intent.container];
      if (!box && !(corpse && corpse.dead)) return fail('Não há nada aqui.');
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
      removeFromInventory(c, it.uid);
      const back = (slot: Slot) => { const old = c.equipment[slot]; if (old) addToInventory(c, old); c.equipment[slot] = null; };
      back(d.slot);
      if (d.props?.includes('twoHanded')) back('offHand');
      if (d.slot === 'offHand' && item(c.equipment.mainHand)?.props?.includes('twoHanded')) back('mainHand');
      c.equipment[d.slot] = it;
      log(s, 'system', `${c.name} equipou ${d.name}.`);
      return { ok: true, events };
    }

    case 'unequip': {
      const c = s.creatures[intent.id];
      if (!c || !owns(s, ctx, c.id)) return fail('Inválido.');
      const it = c.equipment[intent.slot];
      if (!it) return fail('Nada equipado aí.');
      c.equipment[intent.slot] = null;
      addToInventory(c, it);
      return { ok: true, events };
    }

    case 'useItem': {
      const c = s.creatures[intent.id];
      if (!c || !owns(s, ctx, c.id)) return fail('Inválido.');
      const it = c.inventory.find((i) => i.uid === intent.itemUid);
      const d = item(it);
      if (!it || !d) return fail('Item não encontrado.');
      if (d.type !== 'food' && d.type !== 'potion') return fail('Não dá para usar isso.');
      if (d.type === 'potion' && s.combat && isTurnOf(s, c.id)) {
        if (s.combat.actionUsed && !ctx.isDm) return fail('Você já usou sua ação.');
        s.combat.actionUsed = true;
      }
      it.qty--;
      if (it.qty <= 0) removeFromInventory(c, it.uid);
      if (d.heal && (d.type === 'potion' || s.rules.foodHeals)) {
        const r = roll(d.heal);
        const before = c.hp;
        c.hp = Math.min(c.maxHp, c.hp + r.total);
        if (c.hp > 0) c.conditions = c.conditions.filter((x) => x !== 'inconsciente');
        log(s, 'system', `${c.name} usou ${d.name} e recuperou ${c.hp - before} PV (${r.text}).`);
        events.push({ k: 'dice', to: 'all', who: c.name, id: c.id, label: d.name, value: r.total, detail: r.text, tone: 'good', faces: r.dice, mod: r.mod, outcome: 'heal' });
      } else log(s, 'system', `${c.name} consumiu ${d.name}.`);
      return { ok: true, events };
    }

    case 'dropItem': {
      const c = s.creatures[intent.id];
      if (!c || !owns(s, ctx, c.id)) return fail('Inválido.');
      const it = removeFromInventory(c, intent.itemUid);
      if (!it) return fail('Item não encontrado.');
      let sack = Object.values(s.containers).find((b) => b.sceneId === c.sceneId && b.x === c.x && b.y === c.y && b.kind === 'sack');
      if (!sack) {
        sack = { id: newUid('b'), name: 'Itens no chão', kind: 'sack', sceneId: c.sceneId, x: c.x, y: c.y, rot: 0, items: [], gold: 0, open: true };
        s.containers[sack.id] = sack;
      }
      sack.items.push(it);
      log(s, 'system', `${c.name} largou ${ITEMS[it.itemId].name} no chão.`);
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
      for (const c of Object.values(s.creatures)) if (c.kind === 'pc') s.canMove[c.id] = intent.allowed;
      events.push({ k: 'toast', to: 'all', text: intent.allowed ? 'Movimento liberado para todos.' : 'Movimento travado.', tone: 'info' });
      return { ok: true, events };

    case 'dm.startCombat':
      startCombat(s, intent.ids, events);
      return { ok: true, events };

    case 'dm.addToCombat': {
      const c = s.creatures[intent.id];
      if (!s.combat || !c) return fail('Sem combate.');
      if (s.combat.order.some((o) => o.creatureId === c.id)) return fail('Já está no combate.');
      const r = rnd(20), init = r + mod(c.abilities.dex);
      const cur = s.combat.order[s.combat.turn];
      const entry = { creatureId: c.id, initiative: init, roll: r };
      s.combat.order.push(entry);
      sortOrder(s, s.combat.order);
      s.combat.turn = Math.max(0, s.combat.order.indexOf(cur));
      log(s, 'combat', `${c.name} entra no combate com iniciativa ${init}.`);
      events.push(initEvent(c, entry));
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

    case 'dm.removeCreature':
      leaveCombat(s, intent.id, events);
      delete s.creatures[intent.id];
      return { ok: true, events };

    case 'dm.giveItem': {
      const c = s.creatures[intent.id];
      if (!c || !ITEMS[intent.itemId]) return fail('?');
      addToInventory(c, inst(intent.itemId, intent.qty ?? 1));
      log(s, 'system', `${c.name} recebeu ${ITEMS[intent.itemId].name}.`);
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
      b.items.push(inst(intent.itemId));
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
        log(s, 'system', `${c.name}: ${intent.amount} PV (${Math.max(0, c.hp + intent.amount)}/${c.maxHp}).`);
        damage(s, c, -intent.amount, events, false); // aplica morte/inconsciência como num golpe
        return { ok: true, events };
      }
      c.hp = Math.min(c.maxHp, c.hp + intent.amount);
      if (c.hp > 0) { c.conditions = c.conditions.filter((x) => x !== 'inconsciente' && x !== 'morto'); c.dead = false; }
      log(s, 'system', `${c.name}: +${intent.amount} PV (${c.hp}/${c.maxHp}).`);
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
