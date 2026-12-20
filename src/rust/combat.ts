import type { Combatant, CombatState, Creature, Effect, GameState } from '../game/types';
import { abilityScore } from '../game/sintonia';
import { core, numbers } from './core';

// Tabela de oito números por participante, seguida das amostras dos dados.
// Ao entrar num combate existente, apenas o último participante rola.
const INIT = 8;

/** Caído a 0 PV fazendo salvaguardas contra a morte: ainda recebe o turno (só para rolar). */
export const dying = (c: Creature) => !c.dead && c.hp <= 0 && c.conditions.includes('inconsciente') && !!c.deathSaves && !c.deathSaves.stable;
const skipped = (c: Creature) => c.conditions.includes('inconsciente') && !dying(c);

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
    table[base+6] = Number(!!c && skipped(c));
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
    data[5+i*2] = !c || c.dead ? 0 : skipped(c) ? 2 : 1;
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

// Flanqueamento (regra da casa): o Rust decide; sem o núcleo, o mesmo cálculo em TS.
// Conta os adversários do alvo que podem lutar nas casas em volta dele.
export function flanking(s: GameState, a: Creature, t: Creature, melee: boolean) {
  if (s.rules.flanking === false || !melee) return false;
  const able = (o: Creature) => o.id !== a.id && o.id !== t.id && o.sceneId === t.sceneId && !o.dead
    && o.hostile !== t.hostile && !o.conditions.includes('inconsciente') && !o.conditions.includes('paralisado');
  const others = Object.values(s.creatures).filter(able);
  if (core?.flanking) {
    const data = numbers(4 + 2 * others.length);
    data.set([t.x, t.y, a.x, a.y]);
    others.forEach((o, i) => data.set([o.x, o.y], 4 + 2 * i));
    return !!core.flanking(true);
  }
  const near = (x: number, y: number) => Math.max(Math.abs(x - t.x), Math.abs(y - t.y)) <= 1 && (x !== t.x || y !== t.y);
  return near(a.x, a.y) && others.some((o) => near(o.x, o.y));
}

/**
 * Tiro de longe (alcance longo) num alvo flanqueado: dois ou mais adversários dele colados nele.
 * Nesse caso a desvantagem do alcance longo some (só ela). Segue a regra da casa de flanqueamento.
 */
export function longShotFlanked(s: GameState, a: Creature, t: Creature) {
  if (s.rules.flanking === false) return false;
  const others = Object.values(s.creatures).filter((o) => o.id !== a.id && o.id !== t.id && o.sceneId === t.sceneId && !o.dead
    && o.hostile !== t.hostile && !o.conditions.includes('inconsciente') && !o.conditions.includes('paralisado'));
  if (core?.long_shot_flanked) {
    const data = numbers(4 + 2 * others.length);
    data.set([t.x, t.y, a.x, a.y]);
    others.forEach((o, i) => data.set([o.x, o.y], 4 + 2 * i));
    return !!core.long_shot_flanked();
  }
  const near = (x: number, y: number) => Math.max(Math.abs(x - t.x), Math.abs(y - t.y)) <= 1 && (x !== t.x || y !== t.y);
  return others.filter((o) => near(o.x, o.y)).length >= 2;
}

/** Dados de dano radiante (d8) da Destruição Divina e da Destruição Divina Aprimorada. */
export function smiteDice(paladin: number, slot: number, undeadFiend: boolean, meleeWeapon: boolean): number {
  if (core?.smite_dice) return core.smite_dice(paladin, slot, undeadFiend, meleeWeapon);
  if (!meleeWeapon) return 0;
  const smite = paladin >= 2 && slot >= 1 ? Math.min(slot + 1, 5) + Number(undeadFiend) : 0;
  return smite + Number(paladin >= 11);
}

/** Mestre de Armas Grandes: −5 no acerto e +10 no dano com arma corpo a corpo pesada. */
export function powerAttack(feat: boolean, heavyMelee: boolean, wanted: boolean): boolean {
  return core?.power_attack ? !!core.power_attack(feat, heavyMelee, wanted) : feat && heavyMelee && wanted;
}

/** Mestre de Armas Grandes: crítico ou derrubar alguém no seu turno dá um ataque como ação bônus. */
export function cleaveBonus(feat: boolean, meleeWeapon: boolean, ownTurn: boolean, crit: boolean, dropped: boolean, bonusUsed: boolean): boolean {
  return core?.cleave_bonus ? !!core.cleave_bonus(feat, meleeWeapon, ownTurn, crit, dropped, bonusUsed)
    : feat && meleeWeapon && ownTurn && !bonusUsed && (crit || dropped);
}

/** Custo do ataque bônus do talento: -1 fora do turno, -4 bônus usado, -6 sem ataque concedido, 2 = ação bônus. */
export function cleaveTurn(active: boolean, granted: boolean, bonusUsed: boolean): number {
  if (core?.cleave_turn) return core.cleave_turn(active, granted, bonusUsed);
  return !active ? -1 : bonusUsed ? -4 : !granted ? -6 : 2;
}

/** Combate com Armas Grandes: quais dados (1 ou 2) rolam de novo. */
export function greatWeaponReroll(values: number[], active: boolean): boolean[] {
  if (core?.great_weapon_reroll) {
    const b = numbers(values.length);
    b.set(values);
    core.great_weapon_reroll(active);
    const out = numbers(values.length);
    return Array.from(out, (x) => x !== 0);
  }
  return values.map((v) => active && v >= 1 && v <= 2);
}

const ACTS_NOT = ['inconsciente', 'paralisado', 'atordoado', 'petrificado', 'incapacitado'];
/** A criatura pode agir (para ameaçar quem atira ao lado dela ou manter uma aura)? */
export const canAct = (o: Creature) => !o.dead && !o.conditions.some((k) => ACTS_NOT.includes(k));

/** Ataque à distância: desvantagem se um inimigo que pode agir estiver num quadrado vizinho. */
export function rangedCrowded(s: GameState, a: Creature): boolean {
  const foes = Object.values(s.creatures).filter((o) => o.sceneId === a.sceneId && !o.dead && o.hostile !== a.hostile && o.id !== a.id);
  if (core?.ranged_crowded) {
    const b = numbers(2 + 3 * foes.length);
    b.set([a.x, a.y]);
    foes.forEach((o, i) => b.set([o.x, o.y, Number(canAct(o))], 2 + 3 * i));
    return !!core.ranged_crowded();
  }
  return foes.some((o) => canAct(o) && Math.max(Math.abs(o.x - a.x), Math.abs(o.y - a.y)) <= 1);
}

/** Aura de Ódio dentro do alcance (decidido no Rust). */
export function hateAura(paladin: number, squares: number, selfOrKin: boolean, able: boolean): boolean {
  if (core?.hate_aura) return !!core.hate_aura(paladin, squares, selfOrKin, able);
  return paladin >= 7 && able && selfOrKin && squares <= (paladin >= 18 ? 6 : 2);
}

/** Usos de Canalizar Divindade do paladino (decidido no Rust). */
export function channelUses(paladin: number): number {
  if (core?.channel_uses) return core.channel_uses(paladin);
  return paladin >= 3 ? 1 : 0;
}

/** Aspecto Terrível pega esta criatura? (decidido no Rust) */
export function dreadAspect(paladin: number, squares: number, foe: boolean, sees: boolean, immune: boolean): boolean {
  if (core?.dread_aspect) return !!core.dread_aspect(paladin, squares, foe, sees, immune);
  return paladin >= 3 && foe && sees && !immune && squares <= 6;
}

/** Quem está amedrontado pelo Aspecto repete o teste no fim do turno se estiver longe. */
export function dreadAspectRetry(squares: number): boolean {
  if (core?.dread_aspect_retry) return !!core.dread_aspect_retry(squares);
  return squares > 6;
}

/** CA secreta (decidido no Rust): 0 à vista, 1 continua secreta, 2 revelada por este ataque. */
export function acSecret(t: Creature, total: number, ac: number): 0 | 1 | 2 {
  const side = t.kind === 'pc' || !!t.ownerKey, known = !!t.acKnown;
  if (core?.ac_secret) return core.ac_secret(side, known, total, ac) as 0 | 1 | 2;
  return side || known ? 0 : total >= ac ? 2 : 1;
}

/** Amedrontado: a casa (x,y) fica mais perto da fonte do medo do que (sx,sy)? (decidido no Rust) */
export function fearCloser(sx: number, sy: number, fx: number, fy: number, x: number, y: number): boolean {
  if (core?.fear_closer) return !!core.fear_closer(sx, sy, fx, fy, x, y);
  const d = (ax: number, ay: number) => Math.max(Math.abs(ax - fx), Math.abs(ay - fy));
  return d(x, y) < d(sx, sy);
}

/** Fontes de medo de uma criatura na mesma cena (quem a amedrontou e ainda está de pé). */
export function fearSources(s: GameState, c: Creature): Creature[] {
  const out: Creature[] = [];
  for (const e of c.effects ?? []) {
    if (e.cond !== 'amedrontado' || e.by === c.id) continue;
    const src = s.creatures[e.by];
    if (src && !src.dead && src.sceneId === c.sceneId && !out.includes(src)) out.push(src);
  }
  return out;
}

/** Marca em `block` as casas que o medo proíbe (mais perto da fonte do que a posição atual). */
export function fearBlock(s: GameState, c: Creature, w: number, block: Uint8Array) {
  for (const src of fearSources(s, c)) {
    if (core?.fear_ring) {
      numbers(block.length);
      core.fear_ring(w, c.x, c.y, src.x, src.y);
      const out = numbers(block.length);
      for (let i = 0; i < block.length; i++) if (out[i] && !block[i]) block[i] = 2;
    } else {
      for (let i = 0; i < block.length; i++) if (!block[i] && fearCloser(c.x, c.y, src.x, src.y, i % w, Math.floor(i / w))) block[i] = 2;
    }
  }
}

/** Controlar Mortos-Vivos (decidido no Rust): -1 não é morto-vivo, -2 longe, -3 fora de vista, 1 imune, 2 testa. */
export function controlUndead(paladin: number, undead: boolean, cr: number, squares: number, sees: boolean): number {
  if (core?.control_undead) return core.control_undead(paladin, undead, cr, squares, sees);
  return !undead ? -1 : squares > 6 ? -2 : !sees ? -3 : cr >= paladin ? 1 : 2;
}
