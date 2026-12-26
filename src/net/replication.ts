import type { Creature, GameState, Intent, SceneData } from '../game/types';
import { core, upload } from '../rust/core';

type Change =
  | { kind: 'log' }
  | { kind: 'move'; id: string; x: number; y: number; facing: number }
  | { kind: 'light'; id: string; light: Creature['light'] | null }
  | { kind: 'scene'; id: string; ambient: SceneData['ambient']; weather: SceneData['weather']; moonlight?: boolean; luzes?: SceneData['luzes'] }
  | { kind: 'permissions'; canMove: GameState['canMove'] }
  | { kind: 'rules'; rules: GameState['rules'] };

export type Delta = {
  type: 'delta';
  campaign: string;
  updatedAt: number;
  base: number;
  rev: number;
  keep: number;
  log: GameState['log'];
  nextLogId: number;
  change: Change;
};

export function planUpdate(intent: Intent, g: GameState) {
  if (!core?.delta_mode) return 0;
  upload(intent.t);
  return core.delta_mode(!!g.combat);
}

function changeFor(mode: number, g: GameState, intent: Intent): Change | undefined {
  switch (mode) {
    case 1: return { kind: 'log' };
    case 2: {
      if (intent.t !== 'move') return;
      const { id, x, y, facing } = g.creatures[intent.id];
      return { kind: 'move', id, x, y, facing };
    }
    case 3: {
      if (intent.t !== 'light') return;
      const { id, light } = g.creatures[intent.id];
      return { kind: 'light', id, light: light ?? null };
    }
    case 4: {
      const { id, ambient, weather, moonlight, luzes } = g.scenes[g.activeSceneId];
      return { kind: 'scene', id, ambient, weather, moonlight, luzes };
    }
    case 5: return { kind: 'permissions', canMove: g.canMove };
    case 6: return { kind: 'rules', rules: g.rules };
  }
}

export function makeDelta(g: GameState, intent: Intent, mode: number, start: number): Delta | undefined {
  if (!mode || !core) return;
  const change = changeFor(mode, g, intent);
  const keep = core.log_tail(start, g.nextLogId, g.log.length);
  if (!change || keep < 0) return;
  return {
    type: 'delta', campaign: g.campaign.id, updatedAt: g.campaign.updatedAt,
    base: g.rev - 1, rev: g.rev, nextLogId: g.nextLogId, keep, log: g.log.slice(keep), change,
  };
}

// Nunca muta a tela anterior, que pode estar congelada durante uma rolagem.
export function receiveDelta(g: GameState, d: Delta): GameState | 'sync' | 'ignore' {
  if (d.campaign !== g.campaign.id || !Number.isSafeInteger(d.rev) || !Number.isSafeInteger(d.base)) return 'ignore';
  const status = core?.delta_status?.(g.rev, d.base, d.rev);
  if (status === 0) return 'ignore';
  if (status !== 1 || !Number.isInteger(d.keep) || d.keep < 0 || d.keep > g.log.length ||
      !Array.isArray(d.log) || d.nextLogId !== g.nextLogId + d.log.length || !d.change) return 'sync';
  const next = { ...g, rev: d.rev, campaign: { ...g.campaign, updatedAt: d.updatedAt },
    nextLogId: d.nextLogId, log: g.log.slice(g.log.length - d.keep).concat(d.log) };
  const c = d.change;
  switch (c.kind) {
    case 'log': break;
    case 'move':
    case 'light': {
      const old = g.creatures[c.id];
      if (!old || old.id !== c.id) return 'sync';
      const actor = c.kind === 'move' ? { ...old, x: c.x, y: c.y, facing: c.facing }
        : { ...old, light: c.light ?? undefined };
      next.creatures = { ...g.creatures, [c.id]: actor };
      break;
    }
    case 'scene': {
      const old = g.scenes[c.id];
      if (!old || c.id !== g.activeSceneId) return 'sync';
      const scene = { ...old, ambient: c.ambient, weather: c.weather, luzes: c.luzes };
      if (!c.luzes) delete scene.luzes;
      if (c.moonlight !== undefined) scene.moonlight = c.moonlight;
      next.scenes = { ...g.scenes, [c.id]: scene };
      break;
    }
    case 'permissions': next.canMove = c.canMove; break;
    case 'rules': next.rules = c.rules; break;
    default: return 'sync';
  }
  return next;
}
