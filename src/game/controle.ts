import type { Creature, Effect, GameState } from './types';

/** Controlar Mortos-Vivos ativo nesta criatura (quem controla ainda está de pé). */
export function controlOf(s: GameState, c: Creature): Effect | undefined {
  return c.effects?.find((e) => e.control && !!s.creatures[e.by] && !s.creatures[e.by].dead);
}

/** Chave do jogador que manda nesta criatura: o dono, ou o dono de quem a controla. */
export function controllerKey(s: GameState, c: Creature): string | undefined {
  const e = controlOf(s, c);
  return e ? s.creatures[e.by].ownerKey ?? c.ownerKey : c.ownerKey;
}

/** O paladino passa a comandar `t`: solta o morto-vivo que comandava antes e põe `t` do lado dele. */
export function takeControl(s: GameState, c: Creature, t: Creature, e: Effect, drop: (o: Creature, e: Effect) => void, add: (o: Creature, e: Effect) => void) {
  for (const o of Object.values(s.creatures)) {
    for (const old of [...(o.effects ?? [])]) if (old.control && old.by === c.id) drop(o, old);
  }
  add(t, { ...e, wasHostile: !!t.hostile });
  t.hostile = !!c.hostile;
}
