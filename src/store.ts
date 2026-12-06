import { useSyncExternalStore } from 'react';
import type { GameState } from './game/types';
import type { GameEvent } from './game/engine';

// Store minimalista (sem dependências) compartilhada entre React e o renderizador 3D.

export function createStore<T extends object>(initial: T) {
  let state = initial;
  const subs = new Set<() => void>();
  return {
    get: () => state,
    set: (patch: Partial<T> | ((s: T) => Partial<T>)) => {
      const p = typeof patch === 'function' ? patch(state) : patch;
      state = { ...state, ...p };
      subs.forEach((f) => f());
    },
    subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; },
  };
}

export function useStore<T extends object, R>(store: ReturnType<typeof createStore<T>>, sel: (s: T) => R): R {
  return useSyncExternalStore(store.subscribe, () => sel(store.get()));
}

export type Tool = 'select' | 'paint' | 'prop' | 'npc' | 'chest' | 'erase';

export interface AppState {
  screen: 'menu' | 'game';
  role: 'dm' | 'player' | null;
  playerKey: string;
  roomCode: string;
  online: boolean;
  connecting: boolean;
  game: GameState | null;
  error: string | null;
}

export interface UiState {
  selectedId: string | null;
  hoverCell: { x: number; y: number } | null;
  tool: Tool;
  paintTile: string;
  propKind: string;
  npcTemplate: string;
  brush: number;
  panel: 'none' | 'sheet' | 'rules' | 'combatStart' | 'scenes' | 'menu';
  sheetId: string | null;
  lootId: string | null;
  stealTargetId: string | null;
  contextMenu: { x: number; y: number; cell: { x: number; y: number } } | null;
  combatPreselect: string[];
  view: 'ascii' | 'raw';
  /** Mestre: ver a mesa pela visão desta criatura (névoa e luz como o jogador). */
  dmVisionId: string | null;
}

function loadKey(): string {
  let k = localStorage.getItem('mesa-player-key');
  if (!k) {
    k = 'pk-' + crypto.randomUUID().slice(0, 12);
    localStorage.setItem('mesa-player-key', k);
  }
  // cada aba pode ser um jogador diferente para testes locais
  const tab = sessionStorage.getItem('mesa-tab-key');
  if (tab) return tab;
  return k;
}

export const app = createStore<AppState>({
  screen: 'menu',
  role: null,
  playerKey: loadKey(),
  roomCode: '',
  online: false,
  connecting: false,
  game: null,
  error: null,
});

export const ui = createStore<UiState>({
  selectedId: null,
  hoverCell: null,
  tool: 'select',
  paintTile: 'g',
  propKind: 'cypress',
  npcTemplate: 'bandit',
  brush: 1,
  panel: 'none',
  sheetId: null,
  lootId: null,
  stealTargetId: null,
  contextMenu: null,
  combatPreselect: [],
  view: 'ascii',
  dmVisionId: null,
});

// Eventos efêmeros (dados rolando, avisos, golpes) para animação.
type EvListener = (e: GameEvent) => void;
const evSubs = new Set<EvListener>();
export const events = {
  emit: (e: GameEvent) => evSubs.forEach((f) => f(e)),
  on: (f: EvListener) => { evSubs.add(f); return () => { evSubs.delete(f); }; },
};
