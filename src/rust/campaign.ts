import type { Creature, Effect, GameState, Intent, LogEntry } from '../game/types';
import { controllerKey } from '../game/controle';
import type { Ctx, GameEvent, Result } from '../game/engine';
import { LIGHT_SOURCES, lightOptions } from '../game/vision';
import { ITEMS, item } from '../game/items';
import { core, request } from './core';

interface Effects {
  log(s: GameState, kind: LogEntry['kind'], text: string, extra?: Partial<LogEntry>): void;
  damage(s: GameState, target: Creature, amount: number, events: GameEvent[], crit: boolean): void;
  finishAttune(s: GameState, c: Creature, events: GameEvent[]): void;
  endConcentration(s: GameState, caster: Creature, why: string): void;
  dropEffect(c: Creature, effect: Effect): void;
}

interface Plan {
  error?: string;
  event?: GameEvent;
  steps?: { id: string; stress?: number; exhaustion?: number; inMist?: boolean; rest?: 'short' | 'long' }[];
  end?: boolean;
  health?: number;
  revive?: boolean;
  damage?: number;
  resolve?: boolean;
  hostile?: boolean;
  addCurse?: boolean;
  removeCurse?: boolean;
  assign?: boolean;
  bear?: boolean;
  light?: boolean;
  message?: string;
  combat?: string;
  secret?: string;
}

const commands = new Set<Intent['t']>([
  'dm.stress','dm.exhaustion','dm.mist','dm.curse','dm.assign','dm.resolveDecision',
  'dm.endCombat','dm.heal','dm.rest','carryAspect','light',
]);

export function applyCampaign(g: GameState, intent: Intent, ctx: Ctx, fx: Effects): Result | undefined {
  if (!core?.campaign || !commands.has(intent.t)) return;
  const decision = intent.t === 'dm.resolveDecision' ? g.decisions.find(d => d.id === intent.id) : undefined;
  const c = decision ? g.creatures[decision.victimId] : 'id' in intent ? g.creatures[intent.id] : undefined;
  const input: Record<string, unknown> = { intent, decision, owned: !!c && !!controllerKey(g, c) && ctx.playerKey === controllerKey(g, c) };
  if (c) input.actor = { name:c.name, dead:c.dead, hp:c.hp, maxHp:c.maxHp, side:c.kind === 'pc' || !!c.ownerKey,
    classes:intent.t === 'carryAspect' ? c.classes : undefined };
  if ('ids' in intent && intent.ids) {
    const actors: Record<string, unknown> = Object.create(null);
    for (const id of intent.ids) {
      const a = g.creatures[id];
      if (a) actors[id] = { name:a.name, dead:a.dead, stress:a.stress, exhaustion:a.exhaustion, inMist:a.inMist };
    }
    input.actors = actors;
  }
  if (intent.t === 'dm.curse' && intent.remove !== undefined) input.removed = c?.curses?.[intent.remove]?.name;
  if (intent.t === 'light' && c) {
    if (c.light) input.old = LIGHT_SOURCES[c.light]?.name.toLowerCase();
    const src = intent.source && LIGHT_SOURCES[intent.source];
    if (src && intent.source) input.source = {
      name:src.name, item:src.item && ITEMS[src.item]?.name,
      handsReserved: !!src.item && !!item(c.equipment.mainHand)?.requiresFreeHands,
      available:ctx.isDm || lightOptions(c).includes(intent.source),
      bright:(src.bright*0.3).toLocaleString('pt-BR'), dim:(src.dim*0.3).toLocaleString('pt-BR'),
    };
  }
  const p = request<Plan>(JSON.stringify(input), e => e.campaign(ctx.isDm));
  if (p.error) return {ok:false,error:p.error,events:[]};
  const events: GameEvent[] = [];
  for (const step of p.steps ?? []) {
    const a = g.creatures[step.id];
    if (step.stress !== undefined) a.stress = step.stress;
    if (step.inMist !== undefined) a.inMist = step.inMist;
    if (step.exhaustion !== undefined) a.exhaustion = step.exhaustion;
    if (!step.rest) continue;
    const spells = a.spellcasting;
    if (spells?.pactUsed) spells.pactUsed = spells.pactUsed.map(() => 0);
    if (a.used) { a.used.secondWind = 0; a.used.nat1 = 0; if (a.used.channel) a.used.channel = 0; }
    if (a.attuning) fx.finishAttune(g,a,events);
    if (step.rest === 'long') {
      fx.endConcentration(g,a,'descanso');
      for (const e of [...(a.effects ?? [])]) fx.dropEffect(a,e);
      a.hp = a.maxHp;
      a.tempHp = 0;
      a.tempBy = undefined;
      a.conditions = a.conditions.filter(x => x !== 'inconsciente');
      delete a.deathSaves;
      if (spells) spells.used = spells.used.map(() => 0);
      a.used = {};
    }
  }
  if (p.end) g.combat = null;
  if (p.resolve && decision) g.decisions = g.decisions.filter(d => d.id !== decision.id);
  if (c) {
    if (p.hostile) c.hostile = true;
    if (p.assign && intent.t === 'dm.assign') c.ownerKey = intent.ownerKey ?? undefined;
    if (p.bear !== undefined) c.bearAspect = p.bear || undefined;
    if (p.light && intent.t === 'light') c.light = intent.source ?? undefined;
    if (intent.t === 'dm.curse') {
      if (p.addCurse && intent.curse) (c.curses ??= []).push(intent.curse);
      if (p.removeCurse && intent.remove !== undefined) c.curses?.splice(intent.remove,1);
    }
    if (p.health !== undefined) c.hp = p.health;
    if (p.revive) {
      c.conditions = c.conditions.filter(x => x !== 'inconsciente' && x !== 'morto');
      c.dead = false;
      delete c.deathSaves;
    }
  }
  if (p.secret) fx.log(g,'secret',p.secret,{to:'dm'});
  if (p.combat) fx.log(g,'combat',p.combat);
  if (p.message) fx.log(g,'system',p.message);
  if (p.event) events.push(p.event);
  if (p.damage && c) fx.damage(g,c,p.damage,events,false);
  return {ok:true,events};
}
