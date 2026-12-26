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

export type Tool = 'select' | 'paint' | 'prop' | 'npc' | 'chest' | 'erase' | 'teleport';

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
  /** Instante (performance.now) em que a janela de saque aparece; antes disso quem abriu espera a animação. */
  lootAt: number;
  stealTargetId: string | null;
  contextMenu: { x: number; y: number; cell: { x: number; y: number } } | null;
  combatPreselect: string[];
  /** Teleporte do mestre: quem vai, e o ponto clicado esperando confirmação (com as casas de chegada). */
  teleIds: string[];
  teleAt: { x: number; y: number; cells: number[] } | null;
  /** Mestre: ver a mesa pela visão desta criatura (névoa e luz como o jogador). */
  dmVisionId: string | null;
  /** Mestre em modo streaming: a tela fica como a dos jogadores (visão do grupo, só com a vida dos personagens dos jogadores). */
  stream: boolean;
  /** Salto ou mira escolhida: o próximo clique no mapa escolhe a casa. `aim`: magia ou habilidade que pede um lugar. */
  /** Cidade: construção que o mestre abriu para olhar e o andar (−1 = telhado). `at`: onde estava o selecionado (se ele anda, a vista volta a segui-lo). */
  casa: { id: number; level: number; at: string } | null;
  /** Construção fechada sob o mouse. */
  hoverHouse: number | null;
  /** Construção e andar à mostra no centro da tela, com o que dá para fazer ali. */
  floor: { id: number; level: number } | null;
  leap: { id: string; kind: 'king' | 'piece' } | {
    id: string; kind: 'aim'; range: number;
    /** Só casas livres (teletransporte); sem isso, qualquer piso. */ free?: boolean;
    /** Só casas que a criatura enxerga (luz e névoa), além da linha livre. */ seen?: boolean;
    /** Casas que a área cobre com o centro em (x, y), para mostrar no chão. */ area?: (x: number, y: number) => number[];
    run: (cell: { x: number; y: number }) => void;
  } | null;
}

function loadKey(): string {
  let k = localStorage.getItem('mesa-player-key');
  if (!k) {
    k = 'pk-' + crypto.randomUUID().slice(0, 12);
    // armazenamento cheio ou bloqueado: a chave vale só nesta visita, mas a tela abre
    try { localStorage.setItem('mesa-player-key', k); } catch { /* sem armazenamento */ }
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
  casa: null,
  hoverHouse: null,
  floor: null,
  tool: 'select',
  paintTile: 'g',
  propKind: 'cypress',
  npcTemplate: 'barovia-Aldea',
  brush: 1,
  panel: 'none',
  sheetId: null,
  lootId: null,
  lootAt: 0,
  stealTargetId: null,
  contextMenu: null,
  combatPreselect: [],
  teleIds: [],
  teleAt: null,
  dmVisionId: null,
  stream: localStorage.getItem('mesa-stream') === '1',
  leap: null,
});

// Eventos efêmeros (dados rolando, avisos, golpes) para animação.
type EvListener = (e: GameEvent) => void;
const evSubs = new Set<EvListener>();
export const events = {
  emit: (e: GameEvent) => evSubs.forEach((f) => f(e)),
  on: (f: EvListener) => { evSubs.add(f); return () => { evSubs.delete(f); }; },
};

// Palco: enquanto os dados rolam, a tela mostra o estado de ANTES da rolagem (`frozen`);
// o resultado (dano, PV, mortes, ordem de iniciativa) só aparece quando o dado para.
export interface StageRoll {
  key: number;
  who: string;
  label: string;
  value: number;
  detail: string;
  tone?: 'good' | 'bad' | 'info';
  faces: { sides: number; value: number; dropped?: boolean }[];
  mod?: number;
  vs?: number;
  vsLabel?: string;
  outcome?: string;
  applied?: { who: string; amount: number; why?: string }[];
  /** Ajustes que entram depois que o dado para (o total já os inclui). */
  post?: { label: string; amount: number }[];
  acHidden?: boolean;
  acBreak?: boolean;
  times?: number;
  /** Crítico "máximo + rolagem": soma dos dados cheios. */
  top?: number;
  /** Iniciativa: várias criaturas rolando juntas. */
  rows?: { id?: string; who: string; value: number; roll: number; mod: number }[];
  /** Momento em que os dados param (ms, performance.now). */
  landAt: number;
}

export const stage = createStore<{ frozen: GameState | null; roll: StageRoll | null; banner: { key: number; text: string; mine: boolean; round: number } | null }>({
  frozen: null,
  roll: null,
  banner: null,
});

/** O estado que a tela mostra agora (o congelado durante a rolagem, senão o mais novo). */
export const shownGame = (): GameState | null => stage.get().frozen ?? app.get().game;

// Eventos já "apresentados" (na hora certa da animação): quem desenha escuta este.
const shownSubs = new Set<EvListener>();
export const shownEvents = {
  emit: (e: GameEvent) => shownSubs.forEach((f) => f(e)),
  on: (f: EvListener) => { shownSubs.add(f); return () => { shownSubs.delete(f); }; },
};
