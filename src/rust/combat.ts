import type { Combatant, CombatState, Creature, Effect, GameState } from '../game/types';
import { abilityScore } from '../game/sintonia';
import { core, numbers } from './core';

// Tabela de oito números por participante, seguida das amostras dos dados.
// Ao entrar num combate existente, apenas o último participante rola.
const INIT = 8;
export function initiative(s: GameState, added: Creature[], previous?: CombatState) {
  const old = previous?.order ?? [];
  const n = old.length + added.length;
  const size = (INIT + 1) * n;
  const table = numbers(size);
  const templates = new Map<string, number>();
  const ties = new Map<string,number>();
  for (let i = 0; i < n; i++) {
    const o = old[i];
    const c = o ? s.creatures[o.creatureId] : added[i - old.length];
    const base = i * INIT;
    let group = 0;
    if (!previous && c.kind === 'npc' && c.templateId) {
      group = templates.get(c.templateId) ?? templates.size + 1;
      templates.set(c.templateId,group);
    }
    table[base] = group;
    table[base+1] = o ? 0 : abilityScore(c,'dex');
    table[base+2] = c?.abilities.dex ?? 0;
    table[base+4] = o?.initiative ?? 0;
    table[base+5] = o?.roll ?? 0;
    table[base+6] = Number(!!c?.conditions.includes('inconsciente'));
  }
  const draws = previous ? 1 : core!.initiative_groups(s.rules.groupNpcInitiative);
  const data = numbers(size);
  // getRandomValues aceita até 64 KiB por chamada.
  const samples = new Uint32Array(Math.min(draws,16384));
  for (let i = 0; i < draws; i += samples.length) {
    const chunk = samples.length <= draws-i ? samples : samples.subarray(0,draws-i);
    data.set(crypto.getRandomValues(chunk), n * INIT + i);
  }
  const id = (i: number) => old[i]?.creatureId ?? added[i - old.length].id;
  for (let i = 0; i < n; i++) ties.set(id(i), Math.random());
  for (let i = 0; i < n; i++) data[i*INIT+3] = ties.get(id(i))!;
  const turn = core!.initiative(s.rules.initiativeTies === 'dex', previous ? previous.turn : -1);
  const out = numbers(size);
  const order = new Array<Combatant>(n);
  let entry!: Combatant;
  for (let i = 0; i < n; i++) {
    const source = out[i*INIT+7];
    if (source < old.length) order[i] = old[source];
    else order[i] = entry = { creatureId:id(source), initiative:out[source*INIT+4], roll:out[source*INIT+5] };
  }
  return {order,turn,entry};
}

export function advanceOrder(s: GameState, cb: CombatState, remove: number) {
  const order = cb.order;
  const size = 4 + 2 * order.length;
  const data = numbers(size);
  // Só interessa distinguir o ID de quem encerra o turno, mesmo em uma
  // campanha antiga em que o mesmo participante apareça duas vezes.
  const end = remove === cb.turn ? cb.turn - 1 : cb.turn;
  const last = order[end]?.creatureId;
  const actor = last && s.creatures[last];
  const before = end >= 0 && (!actor || actor.dead)
    ? new Set(order.slice(0,end+1).map(o => o.creatureId)) : undefined;
  for (let i = 0; i < order.length; i++) {
    const c = s.creatures[order[i].creatureId];
    data[4+i*2] = order[i].creatureId === last ? 1 : before?.has(order[i].creatureId) ? 2 : 0;
    data[5+i*2] = !c || c.dead ? 0 : c.conditions.includes('inconsciente') ? 2 : 1;
  }
  const result = core!.combat_turn(cb.turn,cb.round,remove);
  if (result === 3) { s.combat = null; return {end:true}; }
  if (!result) return {};
  const out = numbers(size);
  const curId = result === 2 ? order[out[3]]?.creatureId : undefined;
  // Os índices recebidos são crescentes, logo a compactação in-place é segura.
  if (order.length !== out[0]) {
    for (let i = 0; i < out[0]; i++) order[i] = order[out[4+i*2]];
    order.length = out[0];
  }
  cb.turn = out[1];
  if (result === 1) return {};
  cb.round = out[2];
  return {advance:true,curId};
}

export function tickEffects(s: GameState, ended: Creature | undefined, started: Creature | null,
  drop: (c: Creature, e: Effect) => void) {
  // Só os efeitos de quem acabou de agir ou vai agir podem mudar.
  // Um único trio é reutilizado, inclusive para efeitos de vários alvos.
  let data: Float64Array | undefined;
  for (const c of Object.values(s.creatures)) {
    if (!c.effects?.length) continue;
    const own = ended && c.id === ended.id;
    for (const e of c.effects) {
      const flags = (e.ttlEnds !== undefined && ended && e.by === ended.id ? 1 : 0)
        | (own && e.ttlOwnEnds !== undefined ? 2 : 0)
        | (e.ttlStart && started && e.by === started.id ? 4 : 0);
      if (!flags) continue;
      data ??= numbers(3);
      data[0] = flags;
      data[1] = e.ttlEnds ?? NaN;
      data[2] = e.ttlOwnEnds ?? NaN;
      core!.effect_timers();
      if (flags & 1) e.ttlEnds = data[1];
      if (flags & 2) e.ttlOwnEnds = data[2];
      // drop substitui a lista e preserva a referência percorrida no laço.
      if (data[0]) drop(c,e);
    }
  }
}
