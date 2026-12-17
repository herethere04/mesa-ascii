import { useEffect, useSyncExternalStore } from 'react';
import type { Creature } from '../game/types';
import { characterModelsRevision, subscribeCharacterModels } from '../render/characterModels';
import { loadModels } from '../render/models';
import { portrait } from '../render/portrait';

/** Reavalia o retrato quando o carregamento troca a figura provisória pelo GLB. */
export function useFigurePortrait(creature: Creature | null | undefined) {
  const model = creature?.look.model;
  useEffect(() => { if (model) loadModels(() => {}); }, [model]);
  useSyncExternalStore(subscribeCharacterModels, characterModelsRevision);
  return creature ? portrait(creature) : null;
}
