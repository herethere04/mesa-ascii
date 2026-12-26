import type { Creature, GameState, Intent, ItemInstance, Slot } from '../game/types';
import type { Ctx, GameEvent, Result } from '../game/engine';
import { ITEMS, inst, item } from '../game/items';
import { attuneBlock, carried, instantAttune, isAttuned } from '../game/sintonia';
import { LIGHT_SOURCES } from '../game/vision';
import { roll } from '../game/dice';
import { atHand, boxCell, boxOf, hasKey, hasTools, keepBox, pickLock, quickHands } from '../game/moveis';
import { core, request } from './core';
import { canAct } from './stance';

interface Plan {
  error?: string;
  event?: GameEvent;
  message?: string;
  cost?: 'action' | 'bonus';
  back?: Slot[];
  equip?: Slot;
  swap?: boolean;
  extinguish?: boolean;
  start?: 'bind' | 'unbind';
  cancel?: boolean;
  finish?: boolean;
  open?: boolean;
  /** Fechadura: rola o teste e pergunta de novo com o resultado. */
  pick?: boolean;
  unlock?: boolean;
  lock?: boolean;
  dc?: number;
  discard?: number[];
  take?: number[];
  gold?: boolean;
  remove?: boolean;
  consume?: boolean;
  heal?: string;
  drop?: boolean;
  give?: 'box' | 'actor';
  /** Moedas padrão dadas ou guardadas pelo mestre: quanto entra na bolsa, em po. */
  coins?: number;
  /** Bolsa do personagem ou do baú já com as moedas somadas (po). */
  purse?: number;
  /** Dar/guardar: quantas instâncias e a quantidade de cada (pilha ou cópias). */
  copies?: number;
  each?: number;
}

interface Effects {
  log(s: GameState, kind: 'system', text: string): void;
  addToInventory(c: Creature, it: ItemInstance): void;
  removeFromInventory(c: Creature, uid: string): ItemInstance | null;
  startAttune(s: GameState, c: Creature, uid: string, end: boolean): void;
  finishAttune(s: GameState, c: Creature, events: GameEvent[]): void;
  dropOnGround(s: GameState, scene: string, x: number, y: number, it: ItemInstance): void;
}

const commands = new Set<Intent['t']>([
  'equip','unequip','swapHands','attune','unattune','attuneDone','attuneCancel',
  'openContainer','takeFromContainer','dropItem','useItem','dm.giveItem','dm.addItemToContainer','dm.look','dm.lock','dm.takeOut',
]);

// O Rust decide a transação. Mantém as instâncias em JS para preservar os
// identificadores, referências da interface e a ordem dos eventos de dados.
export function applyGear(s: GameState, intent: Intent, ctx: Ctx, fx: Effects): Result | undefined {
  if (!core?.gear || !commands.has(intent.t)) return;
  const c = 'id' in intent ? s.creatures[intent.id] : undefined;
  const box = 'container' in intent ? boxOf(s, intent.container) : undefined;
  const corpse = 'container' in intent && !box ? s.creatures[intent.container] : undefined;
  const source = box ?? corpse, spot = source && c ? boxCell(box ?? source, c) : source;
  const eq = c?.equipment;
  const att = c?.attuning;
  let it: ItemInstance | null | undefined;
  if (c) {
    switch (intent.t) {
      case 'unequip': it = c.equipment[intent.slot]; break;
      case 'attune': case 'unattune': it = carried(c).find(x => x.uid === intent.itemUid); break;
      case 'attuneCancel': it = carried(c).find(x => x.uid === att?.uid); break;
      case 'equip': case 'useItem': case 'dropItem': it = c.inventory.find(x => x.uid === intent.itemUid); break;
    }
  }
  const d = 'itemId' in intent ? ITEMS[intent.itemId] : item(it);
  const cb = s.combat;
  const combat = !!c && !!cb?.order.some(o => o.creatureId === c.id);
  const player = ctx.playerKey;
  const items = box?.items ?? (corpse ? carried(corpse) : []);
  const input: Record<string, unknown> = {
    intent, player, name: c?.name, x: c?.x, y: c?.y, dead: c?.dead, able: !!c && !c.dead && (ctx.isDm || canAct(c)),
    exists: intent.t.startsWith('dm.') && 'container' in intent ? !!box : !!c,
    owned: !!c?.ownerKey && c.ownerKey === player,
    combat, turn: !!c && cb?.order[cb.turn]?.creatureId === c.id,
    action: cb?.actionUsed, bonus: cb?.bonusUsed,
    potion: s.rules.potion, foodHeals: s.rules.foodHeals,
    found: !!it, def: d && { name:d.name, type:d.type, slot:d.slot, heal:d.heal,
      shield:d.armor?.kind === 'shield', two:d.props?.includes('twoHanded'), attune:!!d.attune, coin:d.coin, value:d.value,
      requiresFreeHands: !!d.requiresFreeHands },
    empty: !eq?.mainHand && !eq?.offHand, ring1: !!eq?.ring1, ring2: !!eq?.ring2,
    handsReserved: !!item(eq?.mainHand)?.requiresFreeHands,
    shield: item(eq?.offHand)?.armor?.kind === 'shield', two: item(eq?.mainHand)?.props?.includes('twoHanded'),
    torch: !!c?.light && !!LIGHT_SOURCES[c.light]?.item,
    busy: !!att, remaining: att && intent.t === 'attuneDone' ? att.start + att.need - Date.now() : undefined,
    attuned: !!c && !!it && isAttuned(c,it.uid),
    instant: !!c && instantAttune(c),
    block: c && it && (intent.t === 'attune' || (intent.t === 'equip' && d?.attune)) ? attuneBlock(c,it) : null,
    source: source && { name:source.name, x:spot!.x, y:spot!.y, sameScene: !!c && source.sceneId === c.sceneId, kind:box?.kind, locked:box?.locked, dc:box?.dc,
      open:box?.open, gold:source.gold, corpse:!!corpse, dead:corpse?.dead, uids:items.map(i => i.uid) },
    lootable:s.rules.corpsesLootable,
    purse: intent.t === 'dm.addItemToContainer' ? box?.gold : c?.gold,
    key: !!box?.locked && hasKey(c), tools: !!box?.locked && hasTools(c), quick: quickHands(c),
  };
  // móvel encostado na quina de uma parede não se alcança do outro lado
  if (box && c && !ctx.isDm && box.sceneId === c.sceneId && Math.max(Math.abs(spot!.x - c.x), Math.abs(spot!.y - c.y)) <= 1 && !atHand(s.scenes[c.sceneId], box, c)) return { ok:false, error:'Chegue mais perto.', events:[] };
  let plan = request<Plan>(JSON.stringify(input), e => e.gear(ctx.isDm));
  if (plan.error) return { ok:false, error:plan.error, events:[] };
  const events: GameEvent[] = [];
  if (plan.pick && box && c) {
    input.rolled = pickLock(s, c, box, events);
    plan = request<Plan>(JSON.stringify(input), e => e.gear(ctx.isDm));
  }
  keepBox(s, box);
  if (plan.event) events.push(plan.event);
  const ok = {ok:true,events};
  if (plan.give === 'box' && box && intent.t === 'dm.addItemToContainer') {
    if (plan.purse != null) { box.gold = plan.purse; return ok; }
    for (let k = 0; k < (plan.copies ?? 1); k++) box.items.push(inst(intent.itemId, plan.each ?? 1));
    return ok;
  }
  if (plan.lock !== undefined && box) {
    box.dc = plan.dc;
    box.locked = plan.lock || undefined;
    if (plan.lock) box.open = false;
    return ok;
  }
  if (plan.discard && box) {
    const out = new Set(plan.discard);
    box.items = box.items.filter((_, i) => !out.has(i));
    if (plan.gold) box.gold = 0;
    return ok;
  }
  if (intent.t === 'dm.look') return ok;
  if (!c) return {ok:false, error:'Inválido.', events:[]};
  if (plan.cost === 'action' && cb) { cb.actionUsed = true; cb.attacksLeft = 0; }
  if (plan.cost === 'bonus' && cb) cb.bonusUsed = true;
  if (plan.give === 'actor' && intent.t === 'dm.giveItem' && plan.purse != null) c.gold = plan.purse;
  else if (plan.give === 'actor' && intent.t === 'dm.giveItem')
    for (let k = 0; k < (plan.copies ?? 1); k++) fx.addToInventory(c,inst(intent.itemId,plan.each ?? 1));
  if (plan.unlock && box) box.locked = undefined;
  if (plan.open && box) box.open = true;
  if (plan.take && source) {
    if (plan.gold) {
      fx.log(s,'system',c.name+' pegou '+source.gold+' po.');
      c.gold += source.gold;
      source.gold = 0;
    }
    const taken = plan.take.map(i => items[i]);
    if (box) {
      const indices = new Set(plan.take);
      box.items = box.items.filter((_,i) => !indices.has(i));
    }
    for (const entry of taken) {
      if (corpse && !fx.removeFromInventory(corpse,entry.uid)) {
        for (const slot of Object.keys(corpse.equipment) as Slot[]) {
          if (corpse.equipment[slot] === entry) corpse.equipment[slot] = null;
        }
      }
      fx.addToInventory(c,entry);
      fx.log(s,'system',c.name+' pegou '+ITEMS[entry.itemId].name+(entry.qty>1?' x'+entry.qty:'')+'.');
    }
    if (plan.remove && box) delete s.containers[box.id];
  }
  if (plan.equip && it) fx.removeFromInventory(c,it.uid);
  for (const slot of plan.back ?? []) {
    const old = c.equipment[slot];
    if (old) fx.addToInventory(c,old);
    c.equipment[slot] = null;
  }
  if (plan.extinguish) c.light = undefined;
  if (plan.equip && it) c.equipment[plan.equip] = it;
  if (plan.swap) {
    const e = c.equipment;
    [e.mainHand,e.offHand] = [e.offHand ?? null,e.mainHand ?? null];
  }
  if (plan.drop && it) {
    fx.removeFromInventory(c,it.uid);
    fx.dropOnGround(s,c.sceneId,c.x,c.y,it);
  }
  if (plan.consume && it && d) {
    if (--it.qty <= 0) fx.removeFromInventory(c,it.uid);
    if (plan.heal) {
      const r = roll(plan.heal), before = c.hp;
      c.hp = core.heal_hp(c.hp,c.maxHp,r.total);
      if (c.hp>0) { c.conditions = c.conditions.filter(x => x!=='inconsciente'); delete c.deathSaves; }
      fx.log(s,'system',c.name+' usou '+d.name+' e recuperou '+(c.hp-before)+' PV ('+r.text+').');
      events.push({ k:'dice', to:'all', who:c.name, id:c.id, label:d.name, value:r.total,
        detail:r.text, tone:'good', faces:r.dice, mod:r.mod, outcome:'heal' });
      if (c.hp>before) events.push({ k:'heal', id:c.id, amount:c.hp-before });
    }
  }
  if (plan.message) fx.log(s,'system',plan.message);
  if (plan.start && it) fx.startAttune(s,c,it.uid,plan.start==='unbind');
  if (plan.cancel) c.attuning = undefined;
  if (plan.finish) fx.finishAttune(s,c,events);
  return ok;
}
