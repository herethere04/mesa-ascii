import { dispatch, validSave, core, numbers, accepts, recipient } from '../rust/core';
import type { GameState, Intent } from '../game/types';
import { applyIntent, type GameEvent } from '../game/engine';
import { createPc } from '../game/templates';
import { migrateSheet, sheetToCreature, type CharacterSheet } from '../game/dnd/ficha';
import { blockGrid } from '../game/grid';
import { migrateState, refreshFromSheet } from '../game/migrar';
import { app, events, ui } from '../store';
import { freezeAt, present, resetStage } from '../ui/present';
import { makeLocalTransport, makePeerTransport, type Msg, type Transport } from './transport';

// Sessão de rede. O mestre é o anfitrião e dono do estado ("autoridade").
// Jogadores mandam intenções; o mestre valida com as regras e devolve o estado novo.

let transport: Transport | null = null;
const peerToKey = new Map<string, string>();

// ------------------------------------------------------------------ saves

export interface SaveMeta { id: string; name: string; updatedAt: number }
const SAVE_INDEX = 'mesa-saves';

export function listSaves(): SaveMeta[] {
  try { return JSON.parse(localStorage.getItem(SAVE_INDEX) ?? '[]'); } catch { return []; }
}

export function saveGame(s: GameState) {
  s.campaign.updatedAt = Date.now();
  const raw = JSON.stringify(s);
  if (!validSave(raw)) throw new Error('Campanha inconsistente. O salvamento anterior foi preservado.');
  localStorage.setItem('mesa-save-' + s.campaign.id, raw);
  const idx = listSaves().filter((m) => m.id !== s.campaign.id);
  idx.unshift({ id: s.campaign.id, name: s.campaign.name, updatedAt: s.campaign.updatedAt });
  localStorage.setItem(SAVE_INDEX, JSON.stringify(idx));
}

export function loadSave(id: string): GameState | null {
  const raw = localStorage.getItem('mesa-save-' + id);
  return raw ? (JSON.parse(raw) as GameState) : null;
}

export function deleteSave(id: string) {
  localStorage.removeItem('mesa-save-' + id);
  localStorage.setItem(SAVE_INDEX, JSON.stringify(listSaves().filter((m) => m.id !== id)));
}

export function exportSave(s: GameState) {
  const blob = new Blob([JSON.stringify(s, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${s.campaign.name.replace(/[^\w\- ]+/g, '_')}.mesa.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

let saveTimer: number | undefined;
function autosave() {
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    const g = app.get().game;
    if (g && app.get().role === 'dm') saveGame(g);
  }, 800);
}

// ------------------------------------------------------------------ anfitrião (mestre)

/** Para quem cada evento vai: manda aos jogadores e devolve os que o mestre vê aqui. */
function sendEvents(evs: GameEvent[]): GameEvent[] {
  const me = app.get();
  const local: GameEvent[] = [];
  for (const e of evs) {
    const to = 'to' in e ? e.to : 'all';
    // mestre vê tudo que é 'all' ou 'dm'
    if (recipient(to, true, me.playerKey)) local.push(e);
    if (!transport) continue;
    for (const [peer, key] of peerToKey) {
      if (recipient(to, false, key)) transport.send({ type: 'event', event: e }, peer);
    }
  }
  return local;
}

function broadcastState() {
  const g = app.get().game;
  if (!g || !transport) return;
  transport.send({ type: 'state', state: g });
}

/** Ações que rolam dados na tela: a tela segura o estado de antes até o dado parar. */
const STAGED = new Set<Intent['t']>(['move', 'attack', 'roll', 'useItem', 'steal', 'dm.startCombat', 'dm.addToCombat', 'cast', 'act', 'promote', 'leap']);

function hostApply(intent: Intent, isDm: boolean, playerKey: string): { ok: boolean; error?: string } {
  const g = app.get().game;
  if (!g) return { ok: false, error: 'sem jogo' };
  if (!intent || typeof intent.t !== 'string') return { ok: false, error: 'Ação inválida.' };
  const mode = dispatch(intent.t, isDm);
  if (mode === 0) return { ok: false, error: intent.t.startsWith('dm.') && !isDm ? 'Só o mestre pode fazer isso.' : 'Ação inválida.' };
  const before = (mode === undefined ? STAGED.has(intent.t) : mode === 2) ? structuredClone(g) : null;
  const r = applyIntent(g, intent, { isDm, playerKey });
  if (r.ok) {
    g.rev = core ? core.revision(g.rev) : g.rev + 1;
    const staged = r.events.some((e) => e.k === 'dice');
    // com dados: os jogadores recebem os eventos ANTES do estado (para segurarem a tela)
    let local: GameEvent[];
    if (staged) {
      local = sendEvents(r.events);
      broadcastState();
    } else {
      broadcastState();
      local = sendEvents(r.events);
    }
    if (before && local.some((e) => e.k === 'dice')) freezeAt(before);
    app.set({ game: g });
    local.forEach(present);
    autosave();
  }
  return r;
}

/** Relógio do anfitrião: conclui as sintonizações cujo descanso de 1 hora já passou. */
let attuneClock: number | undefined;
function attuneTick() {
  const g = app.get().game;
  if (!g || app.get().role !== 'dm') return;
  const now = Date.now();
  for (const c of Object.values(g.creatures)) {
    if (c.attuning && now >= c.attuning.start + c.attuning.need) hostApply({ t: 'attuneDone', id: c.id }, true, app.get().playerKey);
  }
}

function freeSpot(g: GameState): { x: number; y: number } {
  const sc = g.scenes[g.activeSceneId];
  const block = blockGrid(g, sc.id);
  if (core) {
    numbers(block.length).set(block);
    const i = core.spawn_cell(sc.w, sc.h, sc.spawn.x, sc.spawn.y);
    return i < 0 ? sc.spawn : { x: i % sc.w, y: Math.floor(i / sc.w) };
  }
  for (let r = 0; r < 8; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const x = sc.spawn.x + dx, y = sc.spawn.y + dy;
        if (x >= 0 && y >= 0 && x < sc.w && y < sc.h && !block[y * sc.w + x]) return { x, y };
      }
  return sc.spawn;
}

function onHostMessage(msg: Msg, from: string) {
  const g = app.get().game;
  if (!g) return;
  if (msg.type === 'hello') {
    const key = String(msg.playerKey);
    const name = String(msg.name || 'Aventureiro').slice(0, 32);
    peerToKey.set(from, key);
    g.players[key] = { key, name, online: true };
    const owned = Object.values(g.creatures).some((c) => c.ownerKey === key);
    const sheet = migrateSheet(msg.sheet);
    const mode = core ? core.admission(owned, !!sheet, !!msg.classId)
      : owned ? (sheet ? 3 : 0) : sheet ? 1 : msg.classId ? 2 : 0;
    if (mode === 1 || mode === 2) {
      const spot = freeSpot(g);
      const pc = sheet
        ? sheetToCreature(sheet, key, g.activeSceneId, spot.x, spot.y)
        : createPc(String(msg.charName || name).slice(0, 32), String(msg.classId), key, g.activeSceneId, spot.x, spot.y);
      g.creatures[pc.id] = pc;
      g.log.push({ id: g.nextLogId++, t: Date.now(), kind: 'system', text: `${pc.name}, ${pc.className}, entrou na aventura.` });
    } else {
      // voltou com a ficha: a peça dele é atualizada com o que vem da ficha (proficiências, talentos)
      const mine = mode === 3 && sheet && Object.values(g.creatures).find((c) => c.ownerKey === key && (c.sheetId === sheet.id || c.kind === 'pc'));
      if (mine && sheet) refreshFromSheet(mine, sheetToCreature(sheet, key, mine.sceneId, mine.x, mine.y));
      g.log.push({ id: g.nextLogId++, t: Date.now(), kind: 'system', text: `${name} entrou na mesa.` });
    }
    g.rev = core ? core.revision(g.rev) : g.rev + 1;
    app.set({ game: g });
    transport?.send({ type: 'welcome', state: g }, from);
    broadcastState();
    events.emit({ k: 'toast', to: 'dm', text: `${name} entrou na mesa`, tone: 'info' });
    autosave();
    return;
  }
  if (msg.type === 'intent') {
    const key = peerToKey.get(from);
    if (!key) return;
    const r = hostApply(msg.intent as Intent, false, key);
    if (!r.ok) transport?.send({ type: 'error', error: r.error }, from);
  }
}

export async function hostGame(state: GameState, room: string, online: boolean) {
  app.set({ connecting: true, error: null });
  try {
    transport?.close();
    peerToKey.clear();
    transport = online ? await makePeerTransport(room, true) : await makeLocalTransport(room, true);
    transport.onMessage(onHostMessage);
    transport.onPeerLeave((peer) => {
      const key = peerToKey.get(peer);
      peerToKey.delete(peer);
      const g = app.get().game;
      if (g && key && g.players[key] && !Array.from(peerToKey.values()).includes(key)) {
        g.players[key].online = false;
        g.rev = core ? core.revision(g.rev) : g.rev + 1;
        app.set({ game: g });
        broadcastState();
      }
    });
    migrateState(state);
    for (const p of Object.values(state.players)) p.online = false;
    app.set({ game: state, role: 'dm', roomCode: room, online, screen: 'game', connecting: false });
    saveGame(state);
    clearInterval(attuneClock);
    attuneClock = window.setInterval(attuneTick, 1000);
  } catch (e) {
    app.set({ connecting: false, error: (e as Error).message });
  }
}

// ------------------------------------------------------------------ jogador

export async function joinGame(room: string, name: string, charName: string, classId: string, online: boolean, sheet?: CharacterSheet) {
  app.set({ connecting: true, error: null });
  // A chave do jogador inclui o nome do personagem: reabrir com o mesmo nome recupera o personagem,
  // e abas com nomes diferentes viram jogadores diferentes (útil para testar).
  const base = localStorage.getItem('mesa-player-key') ?? 'pk';
  app.set({ playerKey: `${base}:${charName.trim().toLowerCase()}` });
  try {
    transport?.close();
    peerToKey.clear();
    transport = online ? await makePeerTransport(room, false) : await makeLocalTransport(room, false);
    let welcomed = false;
    transport.onMessage((msg) => {
      if (msg.type === 'welcome' || msg.type === 'state') {
        const incoming = msg.state as GameState;
        if (!incoming || !accepts(welcomed, msg.type === 'welcome', app.get().game?.rev ?? -1, incoming.rev)) return;
        app.set({ game: incoming, ...(msg.type === 'welcome' ? { screen: 'game' as const, connecting: false } : {}) });
        welcomed = true;
      } else if (msg.type === 'event') {
        present(msg.event as GameEvent);
      } else if (msg.type === 'error') {
        events.emit({ k: 'toast', to: 'all', text: String(msg.error), tone: 'bad' });
      }
    });
    transport.onPeerLeave(() => {
      events.emit({ k: 'toast', to: 'all', text: 'O mestre saiu da mesa.', tone: 'bad' });
    });
    app.set({ role: 'player', roomCode: room, online });
    transport.send({ type: 'hello', playerKey: app.get().playerKey, name, charName, classId, sheet });
    setTimeout(() => {
      if (!welcomed) app.set({ connecting: false, error: 'O mestre não respondeu. Confira o código da sala e se o mestre está com a mesa aberta.' });
    }, online ? 12000 : 2500);
  } catch (e) {
    app.set({ connecting: false, error: (e as Error).message });
  }
}

// ------------------------------------------------------------------ enviar ação

export function send(intent: Intent) {
  const a = app.get();
  if (a.role === 'dm') {
    const r = hostApply(intent, true, a.playerKey);
    if (!r.ok && r.error) events.emit({ k: 'toast', to: 'all', text: r.error, tone: 'bad' });
  } else {
    transport?.send({ type: 'intent', intent });
  }
}

export function leaveGame() {
  const g = app.get().game;
  if (g && app.get().role === 'dm') saveGame(g);
  transport?.close();
  transport = null;
  peerToKey.clear();
  clearInterval(attuneClock);
  resetStage();
  app.set({ screen: 'menu', game: null, role: null });
  ui.set({ selectedId: null, panel: 'none', sheetId: null, lootId: null });
}
