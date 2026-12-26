import type { Renderer, PointerInfo } from '../render/Renderer';
import type { GameState, PropKind, TileCode } from '../game/types';
import { controllerKey } from '../game/controle';
import { app, events, shownGame, ui } from '../store';
import { send } from '../net/session';
import { findMonster } from '../net/bestiary';
import { currentCombatant, moveLeft } from '../game/engine';
import { blockGrid, dist, gatherCells, isWalkableTile, pathTo, reachable, tileAt, type Reach } from '../game/grid';
import { canSee, lightGrid, lineOfSight, partyVision, SEEN_GRAY, sightRange, visionGrid } from '../game/vision';
import { leapCells, pieceLeap } from '../game/tabuleiro';
import type { Creature } from '../game/types';
import { immobile } from '../rust/stance';
import { zoneTint } from '../render/materials';
import { placeAt, townIndex, townOf } from '../game/mapas';
import { atHand, boxAt, hasKey, hasTools } from '../game/moveis';
import { fixtureAt } from '../game/luzes';
import type { Container } from '../game/types';

// Liga o mouse/teclado às ações do jogo e calcula o que o chão deve destacar.

let reachCache: { key: string; reach: Reach } | null = null;
let painting = false;
let lastPaint = '';

export function creatureAt(g: GameState, x: number, y: number) {
  const list = Object.values(g.creatures).filter((c) => c.sceneId === g.activeSceneId && c.x === x && c.y === y && visibleToMe(g, c));
  return list.find((c) => !c.dead) ?? list[0];
}

/** A tela enxerga esta casa? Móvel e luminária tapam a própria casa: valem as vizinhas. */
function inSight(g: GameState, x: number, y: number) {
  const grid = screenVision(g), sc = g.scenes[g.activeSceneId];
  if (!grid || grid[y * sc.w + x]) return true;
  return !!sc.mapa && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !!grid[(y + dy) * sc.w + x + dx]);
}
/** Baú, saquinho ou móvel que se abre nesta casa. */
export function containerAt(g: GameState, x: number, y: number) {
  return inSight(g, x, y) ? boxAt(g, g.activeSceneId, x, y) : undefined;
}
/** Fonte de luz do mapa nesta casa. */
export function lampAt(g: GameState, x: number, y: number) {
  return inSight(g, x, y) ? fixtureAt(g.scenes[g.activeSceneId], x, y) : null;
}

/**
 * A vida desta criatura fica escondida nesta tela? Regra única da interface (barra, painel, iniciativa, ficha, alvos).
 * Transmissão (mestre): só os personagens dos jogadores mostram a vida; companheiro, invocação e PdM não.
 * Jogador: vê a dos personagens, a das criaturas de jogador e a de quem ele comanda.
 */
export function hpHidden(g: GameState, c: Creature) {
  if (c.kind === 'pc') return false;
  return app.get().role === 'dm' ? ui.get().stream : !c.ownerKey && !controllable(g, c.id);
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

// ------------------------------------------------------------------ andares da cidade

let openKey = '';
/** Quais construções ficam abertas e em que andar: a de quem a tela acompanha, as de quem ela vê e a que o mestre escolheu. */
function showFloors(r: Renderer, g: GameState) {
  const sc = g.scenes[g.activeSceneId], t = townOf(sc);
  if (!t || !r.town) { openKey = ''; if (ui.get().floor) ui.set({ floor: null }); return; }
  const { gd } = displayState(g), u = ui.get(), want = new Map<number, number>();
  const add = (c: Creature | undefined | null) => { const p = c && c.sceneId === sc.id ? placeAt(sc, c.x, c.y) : null; if (p && !want.has(p.house.id)) want.set(p.house.id, p.level); return p; };
  const free = viewers(g) === null, sel = u.selectedId ? gd.creatures[u.selectedId] : null;
  const vs = free ? [sel] : (viewers(g) ?? []).map((c) => gd.creatures[c.id]);
  const main = vs.map(add).find(Boolean);
  if (g.combat) { const c = currentCombatant(g); if (free || (c && visibleToMe(g, c))) add(c ? gd.creatures[c.id] : null); }
  if (!free) { const seen = vision(g).seen; for (const c of Object.values(gd.creatures)) if (seen?.has(c.id)) add(c); }
  else if (g.combat) for (const o of g.combat.order) add(gd.creatures[o.creatureId]);
  if (app.get().role === 'dm' && u.casa) {
    const at = sel ? placeKey(sc, sel) : '';
    if (u.casa.at !== at) { ui.set({ casa: null }); return; }
    if (u.casa.level < 0) want.delete(u.casa.id); else want.set(u.casa.id, u.casa.level);
  }
  // o painel de andares fala da construção escolhida ou da de quem se acompanha
  const id = u.casa ? u.casa.id : main?.house.id, floor = id === undefined ? null : { id, level: want.get(id) ?? -1 };
  const key = [...want].map((q) => q.join(':')).join(',');
  if (key !== openKey || r.openTown !== r.town) { openKey = key; r.setOpen(want); }
  if (u.floor?.id !== floor?.id || u.floor?.level !== floor?.level) ui.set({ floor });
}
const placeKey = (sc: GameState['scenes'][string], c: Creature) => { const p = placeAt(sc, c.x, c.y); return `${c.id}:${p ? `${p.house.id}/${p.level}` : ''}`; };

/** Mostra um andar (mestre) ou leva o personagem até ele pela escada mais próxima. */
export function goToFloor(id: number, level: number) {
  const g = shownGame(), u = ui.get();
  if (!g) return;
  const sc = g.scenes[g.activeSceneId], sel = u.selectedId ? g.creatures[u.selectedId] : null;
  if (app.get().role === 'dm' && !u.stream) { ui.set({ casa: { id, level, at: sel && sel.sceneId === sc.id ? placeKey(sc, sel) : '' } }); return; }
  climb(level);
}
/** Anda até o outro andar da construção onde a criatura escolhida está. */
export function climb(level: number) {
  const g = shownGame(), sel = g?.creatures[ui.get().selectedId ?? ''];
  if (!g || !sel || !controllable(g, sel.id)) return;
  const sc = g.scenes[sel.sceneId], t = townOf(sc), at = placeAt(sc, sel.x, sel.y);
  if (!t || !at || at.level === level) return;
  const b = moveBudget(app.get().game ?? g, sel.id);
  if (!b.can) { say(b.why ?? 'Você não pode se mover agora.'); return; }
  const reach = getReach(g, sel.id, b.feet < 9999 ? b.feet : 400), ix = townIndex(t);
  let best: number | null = null;
  for (const i of ix.links.keys()) if (ix.house[i] === at.house.id && ix.level[i] === level && reach.cost[i] < Infinity && (best === null || reach.cost[i] < reach.cost[best])) best = i;
  if (best === null) { say(b.feet < 9999 ? 'A escada está longe demais para este turno.' : 'Não há caminho até esse andar.'); return; }
  ui.set({ casa: null });
  send({ t: 'move', id: sel.id, x: best % sc.w, y: Math.floor(best / sc.w), force: false });
}
/** Anda até a escada e já passa para o outro andar (`near` e `far`: as duas pontas dela). */
function takeStairs(g: GameState, sel: Creature, near: number, far: number) {
  const sc = g.scenes[sel.sceneId], b = moveBudget(app.get().game ?? g, sel.id), ix = townIndex(townOf(sc)!);
  if (!b.can) { say(b.why ?? 'Você não pode se mover agora.'); return; }
  const { cost } = getReach(g, sel.id, b.feet < 9999 ? b.feet : 400);
  // alguém parado no topo da escada: chega ao lado dele
  let to = far;
  if (cost[far] === Infinity) for (const d of [1, -1, sc.w, -sc.w, sc.w + 1, sc.w - 1, 1 - sc.w, -1 - sc.w]) { const i = far + d; if (ix.house[i] === ix.house[far] && ix.level[i] === ix.level[far] && cost[i] < cost[to]) to = i; }
  if (cost[to] === Infinity) {
    if (b.feet >= 9999) { say('Não há caminho até essa escada.'); return; }
    // em combate: o que falta do turno só dá para chegar ao pé dela
    if (cost[near] === Infinity || (sel.x === near % sc.w && sel.y === Math.floor(near / sc.w))) { say('A escada está longe demais para este turno.'); return; }
    to = near;
  }
  if (ui.get().casa) ui.set({ casa: null });
  send({ t: 'move', id: sel.id, x: to % sc.w, y: Math.floor(to / sc.w), force: false });
}
const say = (text: string) => events.emit({ k: 'toast', to: 'all', text, tone: 'info' });

/** Leva o personagem até o lado de um objeto. Falso = não dá para chegar agora. */
function approach(g: GameState, sel: Creature, b: { x: number; y: number; w?: number; h?: number }, what: string) {
  const sc = g.scenes[sel.sceneId];
  if (atHand(sc, b, sel)) return true;
  const m = moveBudget(app.get().game ?? g, sel.id);
  if (!m.can) { say(m.why ?? 'Você não pode se mover agora.'); return false; }
  const { cost } = getReach(g, sel.id, m.feet < 9999 ? m.feet : 400);
  let best: { x: number; y: number; c: number } | null = null;
  for (let y = b.y - 1; y <= b.y + (b.h ?? 1); y++) for (let x = b.x - 1; x <= b.x + (b.w ?? 1); x++) {
    const c = x < 0 || y < 0 || x >= sc.w || y >= sc.h ? Infinity : cost[y * sc.w + x];
    if (c < (best?.c ?? Infinity) && atHand(sc, b, { x, y })) best = { x, y, c };
  }
  if (!best) { say(m.feet < 9999 ? `${what} está longe demais para este turno.` : `Não há caminho até ${what.toLowerCase()}.`); return false; }
  send({ t: 'move', id: sel.id, x: best.x, y: best.y, force: false });
  return true;
}

/** Abre um baú ou móvel. O mestre só olha e mexe; o personagem vai até lá e abre (`force`: tenta a fechadura). */
export function openBox(g: GameState, sel: Creature | null, b: Container, at?: { x: number; y: number; cell: { x: number; y: number } }) {
  const dm = app.get().role === 'dm', actor = sel && !sel.dead && controllable(g, sel.id) ? sel : null;
  if (dm && (!actor || b.kind === 'movel' || !!b.locked)) { send({ t: 'dm.look', container: b.id }); return; }
  if (!actor) return;
  if (!dm && !approach(g, actor, b, b.name)) return;
  // trancado: com as ferramentas, pergunta antes de tentar (em combate custa a ação)
  if (b.locked && !dm && at && !hasKey(actor) && hasTools(actor)) { ui.set({ contextMenu: at }); return; }
  send({ t: 'openContainer', id: actor.id, container: b.id });
}

/** Acende ou apaga uma fonte de luz do mapa. */
export function useLamp(g: GameState, sel: Creature | null, x: number, y: number, on: boolean) {
  const f = fixtureAt(g.scenes[g.activeSceneId], x, y), dm = app.get().role === 'dm', actor = sel && !sel.dead && controllable(g, sel.id) ? sel : null;
  if (!f || (!dm && (!actor || !approach(g, actor, { x, y }, f.name)))) return;
  send({ t: 'lamp', id: actor?.id ?? '', x, y, on });
}

/** Clique numa porta: quem está ao lado abre; de longe, anda até ela e abre. */
export function useDoor(g: GameState, sel: Creature | null, x: number, y: number) {
  if (!sel || !controllable(g, sel.id)) { if (app.get().role === 'dm') send({ t: 'door', id: '', x, y }); return; }
  if (dist(sel.x, sel.y, x, y) > 1) {
    const b = moveBudget(app.get().game ?? g, sel.id), sc = g.scenes[sel.sceneId];
    if (!b.can) { say(b.why ?? 'Você não pode se mover agora.'); return; }
    const reach = getReach(g, sel.id, b.feet < 9999 ? b.feet : 400);
    let best: { x: number; y: number; c: number } | null = null;
    // só de frente para a porta: ninguém abre pelo canto da parede
    for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const i = (y + dy) * sc.w + x + dx, c = reach.cost[i]; if (c < Infinity && (!best || c < best.c)) best = { x: x + dx, y: y + dy, c }; }
    if (!best) { say(b.feet < 9999 ? 'A porta está longe demais para este turno.' : 'Não há caminho até essa porta.'); return; }
    send({ t: 'move', id: sel.id, x: best.x, y: best.y, force: false });
  }
  send({ t: 'door', id: sel.id, x, y });
}
/** A porta da rua mais próxima de quem vai entrar. */
function nearestDoor(g: GameState, sel: Creature, id: number) {
  const sc = g.scenes[sel.sceneId], t = townOf(sc)!, h = t.houses[id], l = h.levels[h.ground], from = placeAt(sc, sel.x, sel.y);
  if (from) return null;
  let best: { x: number; y: number; d: number } | null = null;
  for (let y = 0; y < h.h; y++) for (let x = 0; x < h.w; x++) {
    const c = tileAt(sc, l.x + x, l.y + y);
    if (c !== 'D' && c !== 'O') continue;
    const outside = [[0, 1], [1, 0], [0, -1], [-1, 0]].some(([dx, dy]) => { const p = placeAt(sc, l.x + x + dx, l.y + y + dy); return !p; }), d = dist(sel.x, sel.y, h.x + x, h.y + y);
    if (outside && (!best || d < best.d)) best = { x: l.x + x, y: l.y + y, d };
  }
  return best;
}

let appliedKey = '';
/** Manda a névoa para o renderizador só quando ela muda (nada de recalcular a cada movimento do mouse). */
export function applyVision(r: Renderer) {
  const g = shownGame();
  if (!g) return;
  showFloors(r, g);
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
  // no modo streaming o mestre vê a tela como um jogador
  v.isDm = app.get().role === 'dm' && !u.stream;
  v.selectedId = u.selectedId;
  v.currentTurnId = currentCombatant(g)?.id ?? null;
  v.showHp = v.isDm;
  v.hpHidden = (c) => hpHidden(g, c);
  r.showBars(g);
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
  v.zones = [...(g.zones ?? []).filter((z) => z.sceneId === g.activeSceneId).map((z) => ({ cells: z.cells, tint: zoneTint(z.spell, z.type) })), ...(aim ? [{ cells: aim, tint: 7 }] : []), ...(u.tool === 'teleport' && u.teleAt ? [{ cells: u.teleAt.cells, tint: 7 }] : [])];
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
    if (u.hoverHouse !== p.house) ui.set({ hoverHouse: p.house });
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
  // construção fechada: o mestre olha dentro; o jogador vai até a porta
  if (p.house !== null && (u.tool === 'select' || !p.cell) && !u.leap) {
    const s = u.selectedId ? g.creatures[u.selectedId] : null, t = townOf(g.scenes[g.activeSceneId]);
    if (!p.cell || (isDm && !s)) {
      if (isDm && !u.stream) goToFloor(p.house, t!.houses[p.house].ground);
      else if (s && !s.dead) { const d = nearestDoor(g, s, p.house); if (d) useOrEnter(g, s, d.x, d.y); }
      return;
    }
  }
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
    else if (u.tool === 'teleport') {
      const ids = u.teleIds.filter((id) => g.creatures[id]), cells = ids.length ? gatherCells(g, g.activeSceneId, ids, x, y) : [];
      if (!ids.length) say('Escolha na lista quem vai ser teleportado.');
      else if (cells.length < ids.length) say(cells.length ? 'Não cabem todos aí: escolha um lugar mais aberto.' : 'Não dá para chegar aí: escolha um piso livre.');
      ui.set({ teleAt: cells.length && cells.length === ids.length ? { x, y, cells } : null });
    }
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
  // luz: aparece o botão de acender ou apagar (a escrivaninha e o altar também se abrem ou se usam por ali)
  const lamp = c ? null : lampAt(g, x, y), who = !!sel && controllable(g, sel.id);
  if (lamp && !lamp.door && (isDm || who)) { ui.set({ contextMenu: { x: p.clientX, y: p.clientY, cell: p.cell } }); return; }
  if (box && !c && (isDm || who)) { openBox(g, sel, box, { x: p.clientX, y: p.clientY, cell: p.cell }); return; }
  const here = g.scenes[g.activeSceneId], code = here.mapa ? tileAt(here, x, y) : '';
  if (code === 'D' && !c) { useDoor(g, sel && !sel.dead ? sel : null, x, y); return; }
  if (sel && !c && code) {
    // escada: clicar na seta ou nos degraus já leva ao outro andar
    const ix = townIndex(townOf(here)!), i = y * here.w + x, to = ix.run.get(i) ?? ix.links.get(i);
    if (to !== undefined && controllable(g, sel.id)) { takeStairs(g, sel, ix.links.get(to)!, to); return; }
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

/** Porta fechada: vai até ela e abre. Aberta: entra. */
function useOrEnter(g: GameState, s: Creature, x: number, y: number) {
  if (tileAt(g.scenes[s.sceneId], x, y) === 'D') { useDoor(g, s, x, y); return; }
  const b = moveBudget(app.get().game ?? g, s.id);
  if (!b.can) say(b.why ?? 'Você não pode se mover agora.'); else send({ t: 'move', id: s.id, x, y, force: false });
}

function paintAt(x: number, y: number) {
  const u = ui.get();
  const key = `${x},${y},${u.paintTile},${u.brush}`;
  if (key === lastPaint) return;
  lastPaint = key;
  send({ t: 'dm.paint', cells: brushCells(x, y, u.brush), tile: u.paintTile as TileCode });
}
