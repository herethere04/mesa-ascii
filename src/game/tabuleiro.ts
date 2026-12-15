import { core, numbers } from '../rust/core';
import type { Creature, Effect, GameState } from './types';
import { blockGrid, dist, isWalkableTile, tileAt } from './grid';
import { classLevel } from './magia';

// Feiticeiro: Mestre do Tabuleiro (subclasse da mesa). Promove aliados a peças de xadrez
// gastando pontos de feitiçaria. Regras puras, usadas pelo motor e pela barra de ações.

export const BOARD_MASTER = 'board_master';

export type Piece = 'rook' | 'knight' | 'bishop' | 'queen';
export type BasicPiece = Exclude<Piece, 'queen'>;

export interface PieceDef {
  name: string;
  icon: string;
  cost: number;
  /** PV temporários ao promover. */
  temp?: string;
  /** Deslocamento extra em pés. */
  speed?: number;
  /** Desengajar como ação bônus. */
  disengage?: boolean;
  /** Dano extra no primeiro acerto de cada turno do aliado. */
  firstHit?: string;
  short: string;
  special: string;
}

export const PIECES: Record<Piece, PieceDef> = {
  rook: { name: 'Torre', icon: '♜', cost: 2, temp: '1d8', short: '1d8 PV temporários', special: '+2 na CA enquanto durar' },
  knight: { name: 'Cavalo', icon: '♞', cost: 1, speed: 10, disengage: true, short: '+3 m de deslocamento, Desengajar como ação bônus', special: 'um salto em L (passa por cima de tudo, sem ataque de oportunidade)' },
  bishop: { name: 'Bispo', icon: '♝', cost: 2, firstHit: '1d4', short: '+1d4 de dano no 1º acerto de cada turno', special: 'vantagem no 1º ataque de cada turno' },
  queen: { name: 'Rainha', icon: '♛', cost: 3, temp: '1d12', speed: 15, disengage: true, firstHit: '1d6', short: '1d12 PV temporários, +4,5 m, Desengajar bônus, +1d6 no 1º acerto', special: 'escolhe o especial da Torre, do Cavalo ou do Bispo (salto de até 3 m)' },
};

/** Nível de feiticeiro se a criatura for Mestre do Tabuleiro (0 se não for). */
export function boardLevel(c: Creature): number {
  const lv = c.classes?.find((k) => k.id === 'sorcerer' && k.sub === BOARD_MASTER);
  return lv ? classLevel(c, 'sorcerer') : 0;
}

/** Pontos de feitiçaria máximos. O Mestre do Tabuleiro já tem 2 no 1º nível (a Promoção depende deles). */
export function sorceryMax(c: Creature): number {
  const lv = classLevel(c, 'sorcerer');
  if (!lv) return 0;
  if (lv >= 2) return lv;
  return boardLevel(c) ? 2 : 0;
}

export const sorceryLeft = (c: Creature) => Math.max(0, sorceryMax(c) - (c.used?.sp ?? 0));

/** Promoção ativa numa criatura. */
export const promotionOf = (t: Creature): Effect | undefined => t.effects?.find((e) => e.spell === 'promo');

/** Custo de uma promoção (com o benefício especial do 6º nível, +1). */
export const promoCost = (p: Piece, special: boolean) => PIECES[p].cost + (special ? 1 : 0);

/** A Xeque-Mate pode ser usada agora? (intervalo de 7 rodadas entre usos) */
export function checkmateReady(s: GameState, c: Creature): boolean {
  if (boardLevel(c) < 14) return false;
  const last = c.used?.checkmate;
  if (!last || !s.combat) return true;
  return s.combat.round - last >= 7;
}

/** Rodadas que faltam para a Xeque-Mate voltar. */
export function checkmateWait(s: GameState, c: Creature): number {
  const last = c.used?.checkmate;
  if (!last || !s.combat) return 0;
  return Math.max(0, 7 - (s.combat.round - last));
}

function pieceCells(g: Uint8Array, w: number, x: number, y: number, kind: number) {
  const data = numbers(g.length + 64);
  data.set(g);
  const count = core!.chess(w, g.length / w, x, y, kind);
  return Array.from(data.subarray(g.length, g.length + count), cell => ({ x: cell % w, y: Math.floor(cell / w) }));
}

const KNIGHT_STEPS = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];

/** Casas livres onde dá para cair num salto (Cavalo em L; Rainha e Rei até 3 m em qualquer direção). */
export function leapCells(s: GameState, c: Creature, kind: 'knight' | 'near'): { x: number; y: number }[] {
  const sc = s.scenes[c.sceneId];
  if (!sc) return [];
  const g = blockGrid(s, c.sceneId, c.id);
  if (core) return pieceCells(g, sc.w, c.x, c.y, kind === 'knight' ? 0 : 1);
  const free = (x: number, y: number) => isWalkableTile(tileAt(sc, x, y)) && g[y * sc.w + x] === 0;
  const out: { x: number; y: number }[] = [];
  if (kind === 'knight') {
    for (const [dx, dy] of KNIGHT_STEPS) if (free(c.x + dx, c.y + dy)) out.push({ x: c.x + dx, y: c.y + dy });
  } else {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (!dx && !dy) continue;
      if (free(c.x + dx, c.y + dy)) out.push({ x: c.x + dx, y: c.y + dy });
    }
  }
  return out;
}

/** Que tipo de salto a criatura promovida tem (benefício especial do Cavalo ou da Rainha), se ainda não usou. */
export function pieceLeap(c: Creature): 'knight' | 'near' | null {
  const e = promotionOf(c);
  if (!e?.jump || e.jumped) return null;
  return e.jump;
}

/** Casas ameaçadas pela peça a partir de (x,y), até 12 m. Paredes e obstáculos param Torre, Bispo e Rainha. */
export function threatened(s: GameState, sceneId: string, x: number, y: number, piece: Piece): Set<string> {
  const sc = s.scenes[sceneId];
  const out = new Set<string>();
  if (!sc) return out;
  const g = blockGrid(s, sceneId);
  if (core) {
    const i = ['knight', 'rook', 'bishop', 'queen'].indexOf(piece);
    if (i >= 0) for (const cell of pieceCells(g, sc.w, x, y, i+2)) out.add(cell.x + ',' + cell.y);
    return out;
  }
  const inside = (cx: number, cy: number) => cx >= 0 && cy >= 0 && cx < sc.w && cy < sc.h;
  if (piece === 'knight') {
    for (const [dx, dy] of KNIGHT_STEPS) if (inside(x + dx, y + dy)) out.add(`${x + dx},${y + dy}`);
    return out;
  }
  const dirs: number[][] = [];
  if (piece === 'rook' || piece === 'queen') dirs.push([1, 0], [-1, 0], [0, 1], [0, -1]);
  if (piece === 'bishop' || piece === 'queen') dirs.push([1, 1], [1, -1], [-1, 1], [-1, -1]);
  for (const [dx, dy] of dirs) {
    for (let i = 1; i <= 8; i++) {
      const cx = x + dx * i, cy = y + dy * i;
      if (!inside(cx, cy) || g[cy * sc.w + cx] === 1) break;
      out.add(`${cx},${cy}`);
    }
  }
  return out;
}

/** Inimigos do aliado promovido dentro das casas ameaçadas. */
export function checkmateVictims(s: GameState, ally: Creature, piece: Piece): Creature[] {
  const cells = threatened(s, ally.sceneId, ally.x, ally.y, piece);
  return Object.values(s.creatures).filter((o) => o.sceneId === ally.sceneId && !o.dead && !!o.hostile !== !!ally.hostile
    && dist(o.x, o.y, ally.x, ally.y) <= 8 && cells.has(`${o.x},${o.y}`));
}

/** Benefício especial efetivo (na Rainha, o escolhido entre Torre, Cavalo e Bispo). */
export function specialName(e: Effect): string {
  if (!e.special) return '';
  const p = e.special as BasicPiece;
  return e.piece === 'queen' ? `especial: ${PIECES[p].name}` : 'especial';
}
