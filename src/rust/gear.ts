import type { Creature, GameState, Intent, ItemInstance, Slot } from '../game/types';
import type { Ctx, GameEvent, Result } from '../game/engine';
import { ITEMS, inst, item } from '../game/items';
import { attuneBlock, carried, instantAttune, isAttuned } from '../game/sintonia';
import { LIGHT_SOURCES } from '../game/vision';
import { roll } from '../game/dice';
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
  'openContainer','takeFromContainer','dropItem','useItem','dm.giveItem','dm.addItemToContainer',
]);

// O Rust decide a transação. Mantém as instâncias em JS para preservar os
// identificadores, referências da interface e a ordem dos eventos de dados.
export function applyGear(s: GameState, intent: Intent, ctx: Ctx, fx: Effects): Result | undefined {
  if (!core?.gear || !commands.has(intent.t)) return;
  const c = 'id' in intent ? s.creatures[intent.id] : undefined;
  const box = 'container' in intent ? s.containers[intent.container] : undefined;
  const corpse = 'container' in intent && !box ? s.creatures[intent.container] : undefined;
  const source = box ?? corpse;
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
  const input = {
    intent, player, name: c?.name, x: c?.x, y: c?.y, dead: c?.dead, able: !!c && !c.dead && (ctx.isDm || canAct(c)),
    exists: intent.t === 'dm.addItemToContainer' ? !!box : !!c,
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
    source: source && { name:source.name, x:source.x, y:source.y, sameScene: !!c && source.sceneId === c.sceneId, kind:box?.kind, locked:box?.locked,
      open:box?.open, gold:source.gold, corpse:!!corpse, dead:corpse?.dead, uids:items.map(i => i.uid) },
    lootable:s.rules.corpsesLootable,
    purse: intent.t === 'dm.addItemToContainer' ? box?.gold : c?.gold,
    key: !!box?.locked && c?.inventory.some(i => i.itemId === 'key_rusty' || i.itemId === 'thieves_tools'),
  };
  const plan = request<Plan>(JSON.stringify(input), e => e.gear(ctx.isDm));
  if (plan.error) return { ok:false, error:plan.error, events:[] };
  const events: GameEvent[] = [];
  if (plan.event) events.push(plan.event);
  const ok = {ok:true,events};
  if (plan.give === 'box' && box && intent.t === 'dm.addItemToContainer') {
    if (plan.purse != null) { box.gold = plan.purse; return ok; }
    for (let k = 0; k < (plan.copies ?? 1); k++) box.items.push(inst(intent.itemId, plan.each ?? 1));
    return ok;
  }
  if (!c) return {ok:false, error:'Inválido.', events:[]};
  if (plan.cost === 'action' && cb) { cb.actionUsed = true; cb.attacksLeft = 0; }
  if (plan.cost === 'bonus' && cb) cb.bonusUsed = true;
  if (plan.give === 'actor' && intent.t === 'dm.giveItem' && plan.purse != null) c.gold = plan.purse;
  else if (plan.give === 'actor' && intent.t === 'dm.giveItem')
    for (let k = 0; k < (plan.copies ?? 1); k++) fx.addToInventory(c,inst(intent.itemId,plan.each ?? 1));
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
