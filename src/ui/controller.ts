import type { Renderer, PointerInfo } from '../render/Renderer';
import type { GameState, PropKind, TileCode } from '../game/types';
import { controllerKey } from '../game/controle';
import { app, events, shownGame, ui } from '../store';
import { send } from '../net/session';
import { findMonster } from '../net/bestiary';
import { currentCombatant, moveLeft } from '../game/engine';
import { blockGrid, dist, isWalkableTile, pathTo, reachable, tileAt, type Reach } from '../game/grid';
import { canSee, lightGrid, lineOfSight, partyVision, SEEN_GRAY, sightRange, visionGrid } from '../game/vision';
import { leapCells, pieceLeap } from '../game/tabuleiro';
import type { Creature } from '../game/types';
import { immobile } from '../rust/stance';
import { zoneTint } from '../render/materials';

// Liga o mouse/teclado às ações do jogo e calcula o que o chão deve destacar.

let reachCache: { key: string; reach: Reach } | null = null;
let painting = false;
let lastPaint = '';

export function creatureAt(g: GameState, x: number, y: number) {
  const list = Object.values(g.creatures).filter((c) => c.sceneId === g.activeSceneId && c.x === x && c.y === y && visibleToMe(g, c));
  return list.find((c) => !c.dead) ?? list[0];
}

export function containerAt(g: GameState, x: number, y: number) {
  const grid = screenVision(g);
  if (grid && !grid[y * g.scenes[g.activeSceneId].w + x]) return;
  return Object.values(g.containers).find((b) => b.sceneId === g.activeSceneId && b.x === x && b.y === y);
}

export function controllable(g: GameState, id: string) {
  const a = app.get();
  const c = g.creatures[id];
  const key = c ? controllerKey(g, c) : undefined;
  return !!c && (a.role === 'dm' || (!!key && key === a.playerKey));
}

/** Criaturas que o jogador comanda sem ser dono (mortos-vivos do Controlar Mortos-Vivos). */
export function myThralls(g: GameState) {
  const k = app.get().playerKey;
  return k ? Object.values(g.creatures).filter((c) => c.ownerKey !== k && !c.dead && controllerKey(g, c) === k) : [];
}

export function myCreatures(g: GameState) {
  const k = app.get().playerKey;
  return k ? Object.values(g.creatures).filter((c) => c.ownerKey === k) : [];
}

// ------------------------------------------------------------------ luz e visão

/** De quem são os olhos da tela: o personagem ativo do jogador, ou a criatura escolhida pelo mestre. */
export function viewers(g: GameState): Creature[] | null {
  const a = app.get();
  if (a.role === 'dm') {
    // modo streaming: a tela vê o que o grupo vê (todos os personagens dos jogadores na cena)
    if (ui.get().stream) return Object.values(g.creatures).filter((c) => c.sceneId === g.activeSceneId && !c.dead && (c.kind === 'pc' || !!c.ownerKey));
    const id = ui.get().dmVisionId;
    const c = id ? g.creatures[id] : null;
    return c && c.sceneId === g.activeSceneId ? [c] : null;
  }
  const mine = myCreatures(g).filter((c) => c.sceneId === g.activeSceneId && !c.dead);
  // no turno do morto-vivo controlado, a tela vê pelos olhos dele
  const active = [...mine, ...myThralls(g)].find(c => c.id === ui.get().selectedId) ?? mine[0];
  return active ? [active] : [];
}

// Posição mostrada na tela (durante a animação de andar): a visão acompanha o passo a passo.
let posOf: ((id: string) => { x: number; y: number } | null) | null = null;
export function setDisplayPositions(fn: typeof posOf) { posOf = fn; visCache = null; }

function displayState(g: GameState): { gd: GameState; sig: string } {
  if (!posOf) return { gd: g, sig: '' };
  let sig = '';
  let creatures: Record<string, Creature> | null = null;
  for (const c of Object.values(g.creatures)) {
    if (c.sceneId !== g.activeSceneId) continue;
    const p = posOf(c.id);
    if (p && (p.x !== c.x || p.y !== c.y)) {
      creatures ??= { ...g.creatures };
      creatures[c.id] = { ...c, x: p.x, y: p.y };
      sig += `${c.id}:${p.x},${p.y};`;
    }
  }
  return { gd: creatures ? { ...g, creatures } : g, sig };
}

let visCache: { key: string; grid: Uint8Array | null; light: Uint8Array; seen: Set<string> | null } | null = null;

function vision(g: GameState) {
  const vs = viewers(g);
  const { gd, sig } = displayState(g);
  const key = `${g.campaign.id}|${g.rev}|${g.activeSceneId}|${vs?.map((c) => c.id).join(',') ?? 'livre'}|${sig}`;
  if (visCache?.key !== key) {
    const light = lightGrid(gd, g.activeSceneId);
    const eyes = (vs ?? []).map((c) => gd.creatures[c.id]).filter(Boolean);
    const viewer = eyes[0];
    // Só o mestre livre tem acesso irrestrito. Sem personagem ativo, a tela fica escura.
    const grid = eyes.length > 1 ? partyVision(gd, eyes, light) : viewer ? visionGrid(gd, viewer, light) : vs === null ? null : new Uint8Array(light.length);
    let seen: Set<string> | null = null;
    // quem é percebido (sentido sísmico, percepção às cegas) aparece mesmo com o chão no escuro
    if (grid) {
      seen = new Set();
      const sc = gd.scenes[g.activeSceneId];
      for (const c of Object.values(gd.creatures)) {
        if (c.sceneId !== sc.id) continue;
        if (eyes.some((e) => canSee(gd, e, c, light))) {
          seen.add(c.id);
          grid[c.y * sc.w + c.x] = Math.max(grid[c.y * sc.w + c.x], SEEN_GRAY);
        }
      }
    }
    visCache = { key, grid, light, seen };
  }
  return visCache;
}

/** Visão da tela (null = mestre vendo tudo). */
export function screenVision(g: GameState) { return vision(g).grid; }
export function screenLight(g: GameState) { return vision(g).light; }

let appliedKey = '';
/** Manda a névoa para o renderizador só quando ela muda (nada de recalcular a cada movimento do mouse). */
export function applyVision(r: Renderer) {
  const g = shownGame();
  if (!g) return;
  const v = vision(g);
  // círculo da visão clara da ficha em volta de quem é os olhos da tela (o mestre livre não tem)
  const vs = v.grid ? viewers(g) : null;
  const eye = vs?.length === 1 ? vs[0] : undefined;
  r.setEye(eye?.id ?? null, eye ? sightRange(eye) / 5 : 0);
  if (v.key === appliedKey && r.visionKey === appliedKey) return;
  appliedKey = v.key;
  r.visionKey = v.key;
  r.setVision(v.grid, v.light, v.seen);
}

/** A criatura aparece na tela de quem está jogando? */
export function visibleToMe(g: GameState, c: Creature): boolean {
  const v = vision(g);
  if (!v.seen) return true;
  return v.seen.has(c.id);
}

/** Quanto o personagem selecionado ainda pode andar (pés) e se pode andar agora. */
export function moveBudget(g: GameState, id: string): { can: boolean; feet: number; why?: string } {
  const c = g.creatures[id];
  const isDm = app.get().role === 'dm';
  if (!c || c.dead) return { can: false, feet: 0 };
  if (g.combat && g.combat.order.some((o) => o.creatureId === id)) {
    const cur = currentCombatant(g);
    if (cur?.id !== id) return { can: isDm, feet: isDm ? 9999 : 0, why: 'Aguarde seu turno' };
    const left = moveLeft(g.combat, c, g.rules);
    return left > 0 ? { can: true, feet: left } : { can: isDm, feet: isDm ? 9999 : 0, why: 'Sem deslocamento neste turno' };
  }
  if (c.conditions.includes('inconsciente')) return { can: false, feet: 0, why: `${c.name} está inconsciente` };
  if (!isDm && immobile(c)) return { can: false, feet: 0, why: `${c.name} não consegue se mover` };
  if (g.combat && !isDm && c.sceneId === g.activeSceneId) return { can: false, feet: 0, why: 'Combate: peça ao mestre para entrar na iniciativa' };
  if (isDm || g.rules.freeMoveOutOfCombat || g.canMove[id]) return { can: true, feet: 9999 };
  return { can: false, feet: 0, why: 'Aguardando o mestre liberar o movimento' };
}

function getReach(g: GameState, id: string, feet: number): Reach {
  const c = g.creatures[id];
  const key = `${g.rev}|${id}|${feet}|${c.x},${c.y}`;
  if (reachCache?.key === key) return reachCache.reach;
  const reach = reachable(g, c.sceneId, c.x, c.y, feet, g.rules, c.id);
  reachCache = { key, reach };
  return reach;
}

let aimed: { leap: object; rev: number; cells: { x: number; y: number }[] } | null = null;
/** Casas do salto ou da mira escolhida, se houver. */
export function leapTargets(g: GameState): { cells: { x: number; y: number }[]; run: (cell: { x: number; y: number }) => void } | null {
  const l = ui.get().leap;
  const c = l ? g.creatures[l.id] : null;
  if (!l || !c) return null;
  if (l.kind === 'aim') {
    if (aimed?.leap === l && aimed.rev === g.rev) return { cells: aimed.cells, run: l.run };
    const sc = g.scenes[c.sceneId], { range } = l;
    const block = blockGrid(g, c.sceneId, c.id);
    const seen = l.seen ? visionGrid(g, c) : null;
    const cells: { x: number; y: number }[] = [];
    for (let y = Math.max(0, c.y - range); y <= Math.min(sc.h - 1, c.y + range); y++)
      for (let x = Math.max(0, c.x - range); x <= Math.min(sc.w - 1, c.x + range); x++) {
        if ((l.free && x === c.x && y === c.y) || dist(c.x, c.y, x, y) > range) continue;
        if (!isWalkableTile(tileAt(sc, x, y)) || (l.free && block[y * sc.w + x])) continue;
        if ((seen && !seen[y * sc.w + x]) || !lineOfSight(sc, c.x, c.y, x, y)) continue;
        cells.push({ x, y });
      }
    aimed = { leap: l, rev: g.rev, cells };
    return { cells, run: l.run };
  }
  const { id, kind } = l, k = kind === 'king' ? 'near' : pieceLeap(c);
  return k ? { cells: leapCells(g, c, k), run: ({ x, y }) => send({ t: 'leap', id, x, y, kind }) } : null;
}

export function updateView(r: Renderer) {
  const g = shownGame();
  if (!g) return;
  const u = ui.get();
  const v = r.view;
  // no modo streaming o mestre vê a tela como um jogador (sem as barras de PV dos inimigos)
  v.isDm = app.get().role === 'dm' && !u.stream;
  v.selectedId = u.selectedId;
  v.currentTurnId = currentCombatant(g)?.id ?? null;
  v.showHp = v.isDm;
  v.hover = u.hoverCell;
  v.reach = null;
  v.path = null;
  v.targetCell = null;
  const sel = u.selectedId ? g.creatures[u.selectedId] : null;
  if (sel && sel.sceneId === g.activeSceneId && controllable(g, sel.id) && u.tool === 'select') {
    const b = moveBudget(g, sel.id);
    if (b.can) {
      const inCombat = !!g.combat && b.feet < 9999;
      const reach = getReach(g, sel.id, inCombat ? b.feet : 400);
      if (inCombat) { v.reach = reach.cost; v.reachMax = b.feet; }
      if (u.hoverCell) {
        const other = creatureAt(g, u.hoverCell.x, u.hoverCell.y);
        if (other && other.id !== sel.id && !other.dead) v.targetCell = u.hoverCell;
        else v.path = pathTo(reach, u.hoverCell.x, u.hoverCell.y);
      }
    }
  }
  const lp = leapTargets(g);
  if (lp) {
    const sc = g.scenes[g.activeSceneId];
    const cost = new Float32Array(sc.w * sc.h).fill(Infinity);
    for (const p of lp.cells) cost[p.y * sc.w + p.x] = 1;
    v.reach = cost; v.reachMax = 1; v.path = null; v.targetCell = null;
  }
  const aim = u.leap?.kind === 'aim' && u.hoverCell && lp?.cells.some((p) => p.x === u.hoverCell!.x && p.y === u.hoverCell!.y) ? u.leap.area?.(u.hoverCell.x, u.hoverCell.y) : undefined;
  v.zones = [...(g.zones ?? []).filter((z) => z.sceneId === g.activeSceneId).map((z) => ({ cells: z.cells, tint: zoneTint(z.spell, z.type) })), ...(aim ? [{ cells: aim, tint: 7 }] : [])];
  // névoa de guerra: jogador vê só o que o personagem ativo vê; mestre vê tudo (com a luz marcada)
  applyVision(r);
  // câmera: jogador segue o próprio personagem; mestre tem câmera livre
  const follow = app.get().role === 'dm' ? null : viewers(g)?.[0] ?? null;
  r.setFollow(follow?.id ?? null);
  r.setOverlay();
}

const brushCells = (x: number, y: number, n: number) => {
  const out: { x: number; y: number }[] = [];
  const rr = n - 1;
  for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) if (dx * dx + dy * dy <= rr * rr + rr) out.push({ x: x + dx, y: y + dy });
  return out;
};

export function handlePointer(r: Renderer, p: PointerInfo, kind: 'down' | 'up' | 'move' | 'context') {
  const g = shownGame();
  if (!g) return;
  const u = ui.get();
  const isDm = app.get().role === 'dm';

  if (kind === 'move') {
    const h = u.hoverCell;
    if ((h?.x ?? -1) !== (p.cell?.x ?? -1) || (h?.y ?? -1) !== (p.cell?.y ?? -1)) {
      ui.set({ hoverCell: p.cell }); // a tela já redesenha o chão a cada mudança da interface
    }
    if (painting && p.cell && isDm && u.tool === 'paint') paintAt(p.cell.x, p.cell.y);
    return;
  }

  if (kind === 'context') {
    if (p.cell) ui.set({ contextMenu: { x: p.clientX, y: p.clientY, cell: p.cell } });
    return;
  }

  if (kind === 'down') {
    ui.set({ contextMenu: null });
    if (isDm && u.tool === 'paint' && p.cell) { painting = true; lastPaint = ''; paintAt(p.cell.x, p.cell.y); }
    return;
  }

  // up (clique esquerdo)
  if (painting) { painting = false; return; }
  if (!p.cell) return;
  const { x, y } = p.cell;

  if (isDm && u.tool !== 'select') {
    if (u.tool === 'prop') send({ t: 'dm.placeProp', kind: u.propKind as PropKind, x, y });
    else if (u.tool === 'npc') {
      // criaturas do bestiário vão com o bloco inteiro (o motor não lê o navegador do mestre)
      const monster = u.npcTemplate !== 'random' ? findMonster(u.npcTemplate) : undefined;
      send({ t: 'dm.spawn', templateId: u.npcTemplate, x, y, monster });
    }
    else if (u.tool === 'chest') send({ t: 'dm.placeChest', x, y });
    else if (u.tool === 'erase') send({ t: 'dm.removeAt', x, y });
    return;
  }

  const lp = leapTargets(g);
  if (lp) {
    if (lp.cells.some((q) => q.x === x && q.y === y)) {
      lp.run({ x, y });
      ui.set({ leap: null });
    } else events.emit({ k: 'toast', to: 'all', text: `Escolha uma das casas destacadas (Esc cancela).`, tone: 'info' });
    updateView(r);
    return;
  }
  const c = creatureAt(g, x, y);
  const box = containerAt(g, x, y);
  const sel = u.selectedId ? g.creatures[u.selectedId] : null;

  // mestre controlando uma criatura: clicar num adversário dela abre as ações (atacar etc.),
  // em vez de passar a controlar o alvo. Aliados continuam sendo selecionados com o clique.
  if (isDm && c && sel && c.id !== sel.id && !sel.dead && !!c.hostile !== !!sel.hostile) {
    ui.set({ contextMenu: { x: p.clientX, y: p.clientY, cell: p.cell } });
    return;
  }
  if (c && controllable(g, c.id) && !c.dead && (!sel || sel.id !== c.id || isDm)) {
    if (!sel || sel.id !== c.id) { ui.set({ selectedId: c.id }); updateView(r); return; }
  }
  if (c && sel && c.id !== sel.id) {
    // clicar num alvo abre o menu de ações
    ui.set({ contextMenu: { x: p.clientX, y: p.clientY, cell: p.cell } });
    return;
  }
  if (box && sel && controllable(g, sel.id)) {
    if (dist(sel.x, sel.y, x, y) > 1 && !isDm) {
      events.emit({ k: 'toast', to: 'all', text: 'Chegue ao lado para abrir.', tone: 'info' });
      return;
    }
    send({ t: 'openContainer', id: sel.id, container: box.id });
    return;
  }
  if (sel && controllable(g, sel.id) && !c) {
    // decide pelo estado atual, não pela tela segurada durante os dados (a vez pode já ter chegado)
    const b = moveBudget(app.get().game ?? g, sel.id);
    if (!b.can) {
      events.emit({ k: 'toast', to: 'all', text: b.why ?? 'Você não pode se mover agora.', tone: 'info' });
      return;
    }
    send({ t: 'move', id: sel.id, x, y, force: isDm && p.shift });
  }
}

function paintAt(x: number, y: number) {
  const u = ui.get();
  const key = `${x},${y},${u.paintTile},${u.brush}`;
  if (key === lastPaint) return;
  lastPaint = key;
  send({ t: 'dm.paint', cells: brushCells(x, y, u.brush), tile: u.paintTile as TileCode });
}
