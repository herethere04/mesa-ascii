import { useSyncExternalStore } from 'react';
import type { Creature } from '../game/types';
import { characterModelsRevision, subscribeCharacterModels } from '../render/characterModels';
import { portrait } from '../render/portrait';

/** Reavalia o retrato quando o carregamento troca a figura provisória pelo GLB. */
export function useFigurePortrait(creature: Creature | null | undefined) {
  useSyncExternalStore(subscribeCharacterModels, characterModelsRevision);
  return creature ? portrait(creature) : null;
}
