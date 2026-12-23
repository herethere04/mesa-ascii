import type { Creature, Effect, GameState, Intent, LogEntry, Rules } from '../game/types';
import { controllerKey, takeControl } from '../game/controle';
import { d20Faces, type Ctx, type GameEvent, type Result } from '../game/engine';
import { d20, roll } from '../game/dice';
import { classLevel, classLevels } from '../game/magia';
import { canSee, lightGrid } from '../game/vision';
import { dist } from '../game/grid';
import { canAct, dreadAspect } from './combat';
import { mod, saveBonus } from '../game/templates';
import { skillRoll } from '../game/usarPoder';
import { abilityScore } from '../game/sintonia';
import { core, request } from './core';

interface Effects {
  log(s: GameState, kind: LogEntry['kind'], text: string, extra?: Partial<LogEntry>): void;
  speedOf(c: Creature, rules?: Partial<Rules>): number;
  addEffect(c: Creature, e: Effect): void;
  dropEffect(c: Creature, e: Effect): void;
  giftNat1(s: GameState, c: Creature, events: GameEvent[]): void;
  stressPen(s: GameState, c: Creature): number;
}
interface Plan {
  error?: string;
  cost?: 'bonus' | 'action';
  expr?: string;
  d20?: boolean;
  dash?: number;
  disengage?: boolean;
  hp?: number;
  dread?: number;
  temp?: number;
  effect?: Effect;
  event?: Extract<GameEvent, {k:'dice'}>;
  message?: string;
  secret?: string;
  copy?: string;
  summary?: string;
  gift?: boolean;
  foes?: boolean;
  save?: boolean;
  control?: Effect;
  channel?: number;
  aspect?: { id: string; gift: boolean; event: Extract<GameEvent, {k:'dice'}>; effect?: Effect }[];
}

const paladinDc = (c: Creature) => c.spellcasting?.dc ?? 8 + c.prof + mod(abilityScore(c,'cha'));

/** O alvo do Controlar Mortos-Vivos como o Rust o lê. */
function controlTarget(s: GameState, c: Creature, id?: string) {
  const t = id ? s.creatures[id] : undefined;
  // outra cena não é alvo: o Rust pede para escolher um morto-vivo
  if (!t || t.sceneId !== c.sceneId) return undefined;
  return {id:t.id, name:t.name, dead:!!t.dead, to:t.ownerKey || 'dm', undead:/morto-vivo/i.test(t.stat?.type ?? ''), cr:t.stat?.cr ?? 0,
    squares:dist(c.x,c.y,t.x,t.y), sees:canSee(s,c,t)};
}

function decide(input: object, ctx: Ctx) {
  return request<Plan>(JSON.stringify(input), e => e.ability(ctx.isDm));
}

export function applyAbility(s: GameState, intent: Intent, ctx: Ctx, fx: Effects): Result | undefined {
  if (!core?.ability || (intent.t !== 'act' && intent.t !== 'dm.fear')) return;
  const events: GameEvent[] = [];
  if (intent.t === 'dm.fear') {
    const dc = intent.dc ?? 15;
    const parts: string[] = [];
    // Um 1 natural pode disparar um Dom Sombrio antes de rolar para o próximo alvo.
    for (const id of intent.ids) {
      const c = s.creatures[id];
      if (!c || c.dead) continue;
      const immune = c.effects?.some(e => e.dread);
      const p = decide({act:'fear', id:c.id, name:c.name, dc, immune, to:c.ownerKey || 'dm',
        wis:immune ? undefined : saveBonus(c,'wis'), stress:fx.stressPen(s,c),
        face:immune ? undefined : d20().value},ctx);
      if (p.error) return {ok:false,error:p.error,events:[]};
      if (p.effect) fx.addEffect(c,p.effect);
      if (p.summary) parts.push(p.summary);
      if (p.event) events.push(p.event);
      if (p.gift) fx.giftNat1(s,c,events);
    }
    if (!parts.length) return {ok:false,error:'Ninguém selecionado.',events:[]};
    fx.log(s,'combat',`😱 Teste de Medo (Sabedoria CD ${dc}; falhou = amedrontado até o fim do próximo turno): ${parts.join('; ')}.`);
    return {ok:true,events};
  }

  const c = s.creatures[intent.id];
  if (!c) return {ok:false,error:'Você não controla essa criatura.',events};
  const cb = s.combat;
  const {act,bonus} = intent;
  const to = c.ownerKey || 'dm';
  const input = {
    id:c.id, name:c.name, act, bonus, to,
    owned:!!controllerKey(s,c) && controllerKey(s,c) === ctx.playerKey,
    unable:!canAct(c),
    fight:cb?.order.some(o => o.creatureId === c.id),
    turn:cb?.order[cb.turn]?.creatureId === c.id, actionUsed:cb?.actionUsed, bonusUsed:cb?.bonusUsed,
    rogue:bonus ? classLevel(c,'rogue') : undefined,
    free:act === 'disengage' && c.effects?.some(e => e.bonusDisengage),
    speed:act === 'dash' ? fx.speedOf(c,s.rules) : undefined, dash:cb?.dashFeet,
    undead:act === 'dread' && c.classes?.some(k => k.id === 'warlock' && k.sub === 'undead')
      ? classLevel(c,'warlock') : 0,
    fighter:act === 'secondWind' ? classLevel(c,'fighter') : undefined,
    prof:c.prof, dread:c.used?.dread, wind:c.used?.secondWind, temp:c.tempHp, hp:c.hp, max:c.maxHp,
    breaker:act === 'aspect' || act === 'control' ? classLevels(c).find(k => k.id === 'paladin' && k.sub === 'oathbreaker')?.level ?? 0 : undefined,
    channel:act === 'aspect' || act === 'control' ? c.used?.channel : undefined,
    target:act === 'control' ? controlTarget(s,c,intent.target) : undefined,
  };
  let p = decide(input,ctx);
  if (p.d20) { const t = skillRoll(s, c,'stealth'); p = decide({...input,stealth:t.total-t.r.value,face:t.r.value,text:t.text,faces:d20Faces(t.r)},ctx); }
  else if (p.expr) p = decide({...input,roll:roll(p.expr)},ctx);
  else if (p.save && input.target) {
    const t = s.creatures[input.target.id];
    p = decide({...input,target:{...input.target,wis:saveBonus(t,'wis'),stress:fx.stressPen(s,t),face:d20().value},dc:paladinDc(c)},ctx);
  }
  else if (p.foes) {
    // Aspecto Terrível: quem o Aspecto alcança (o Rust decide) testa Sabedoria
    const lv = input.breaker ?? 0, light = lightGrid(s,c.sceneId);
    const foes = Object.values(s.creatures).filter(t => t.id !== c.id && t.sceneId === c.sceneId && !t.dead && !t.conditions.includes('inconsciente')
      && dreadAspect(lv,dist(c.x,c.y,t.x,t.y),!!t.hostile !== !!c.hostile,canSee(s,t,c,light),
        !!t.effects?.some(e => e.dread) || !!t.stat?.condImmune?.includes('amedrontado')))
      .map(t => ({id:t.id,name:t.name,to:t.ownerKey || 'dm',wis:saveBonus(t,'wis'),stress:fx.stressPen(s,t),face:d20().value}));
    p = decide({...input,foes,dc:paladinDc(c)},ctx);
  }
  if (p.error) return {ok:false,error:p.error,events};
  if (cb && p.cost) {
    if (p.cost === 'action') { cb.actionUsed = true; cb.attacksLeft = 0; }
    else cb.bonusUsed = true;
    if (p.dash !== undefined) cb.dashFeet = p.dash;
    if (p.disengage) cb.disengaged = true;
  }
  if (p.hp !== undefined) { c.hp = p.hp; (c.used ??= {}).secondWind = 1; }
  // o efeito entra antes: trocar a Forma do Pavor antiga não pode apagar os PV novos
  if (p.effect) fx.addEffect(c,p.effect);
  if (p.temp !== undefined && p.temp !== c.tempHp) { c.tempHp = p.temp; c.tempBy = p.effect?.spell; }
  if (p.dread !== undefined) {
    (c.used ??= {}).dread = p.dread;
    c.conditions = c.conditions.filter(x => x !== 'amedrontado');
  }
  if (act === 'control' && p.channel !== undefined) {
    (c.used ??= {}).channel = p.channel;
    if (p.control && input.target) takeControl(s,c,s.creatures[input.target.id],p.control,fx.dropEffect,fx.addEffect);
  }
  if (p.aspect) {
    (c.used ??= {}).channel = p.channel ?? 1;
    events.push({k:'aspect',id:c.id});
    for (const h of p.aspect) {
      if (h.effect) fx.addEffect(s.creatures[h.id],h.effect);
      events.push(h.event);
    }
  }
  if (p.message) fx.log(s,'combat',p.message);
  if (p.secret) fx.log(s,'secret',p.secret,{to});
  if (p.copy) fx.log(s,'secret',p.copy,{to:'dm'});
  if (p.event) {
    events.push(p.event);
    if (p.copy) events.push({...p.event,to:'dm'});
  }
  for (const h of p.aspect ?? []) if (h.gift) fx.giftNat1(s,s.creatures[h.id],events);
  if (act === 'control' && p.gift && input.target) fx.giftNat1(s,s.creatures[input.target.id],events);
  return {ok:true,events};
}
