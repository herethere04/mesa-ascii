import { app, shownGame, stage, useStore } from '../store';
import type { GameState } from '../game/types';

/** O estado do jogo é mutado no anfitrião; re-renderiza pela revisão. Durante a rolagem dos dados,
 * devolve o estado congelado (o resultado só aparece quando o dado para). */
export function useGame(): GameState | null {
  useStore(app, (s) => (s.game ? `${s.game.campaign.id}:${s.game.rev}` : ''));
  useStore(stage, (s) => s.frozen);
  return shownGame();
}

export const useIsDm = () => useStore(app, (s) => s.role === 'dm');

/** Roda `fn` depois que o navegador pintou a tela (com reserva, se a aba estiver oculta e o rAF parado). */
export function afterPaint(fn: () => void) {
  let done = false;
  const go = () => { if (!done) { done = true; fn(); } };
  requestAnimationFrame(() => setTimeout(go, 0));
  setTimeout(go, 400);
}
