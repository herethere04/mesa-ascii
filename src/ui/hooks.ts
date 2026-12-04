import { app, useStore } from '../store';
import type { GameState } from '../game/types';

/** O estado do jogo é mutado no anfitrião; re-renderiza pela revisão. */
export function useGame(): GameState | null {
  useStore(app, (s) => (s.game ? `${s.game.campaign.id}:${s.game.rev}` : ''));
  return app.get().game;
}

export const useIsDm = () => useStore(app, (s) => s.role === 'dm');
