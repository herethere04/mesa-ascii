import { saveGame } from './saves';
import { makeDelta, planUpdate, receiveDelta, type Delta } from './replication';
import { dispatch, core, numbers, accepts, recipient } from '../rust/core';
import type { GameState, Intent } from '../game/types';
import { applyIntent, type GameEvent } from '../game/engine';
import { createPc } from '../game/templates';
import { migrateSheet, sheetToCreature, type CharacterSheet } from '../game/dnd/ficha';
import { blockGrid } from '../game/grid';
import { packMaps, unpackMaps } from '../game/mapas';
import { migrateState, refreshFromSheet } from '../game/migrar';
import { app, events, ui } from '../store';
import { freezeAt, present, resetStage } from '../ui/present';
import { makeLocalTransport, makeOnlineTransport, type Msg, type Transport } from './transport';
import { logEntryFor, visibleStateFor } from './projection';

// Sessão de rede. O mestre é o anfitrião e dono do estado ("autoridade").
// Jogadores mandam intenções; o mestre valida com as regras e devolve o estado novo.

let transport: Transport | null = null;
const peerToKey = new Map<string, string>();
const incremental = new Set<string>();
let needSnapshot = false;

function closeSession() {
  clearTimeout(saveTimer);
  clearTimeout(joinTimer);
  peerToKey.clear();
  incremental.clear();
  needSnapshot = false;
  const previous = transport;
  transport = null;
  previous?.close();
}

// ------------------------------------------------------------------ saves

export { listSaves, loadSave, saveGame, deleteSave, type SaveMeta } from './saves';

export function exportSave(s: GameState) {
  const blob = new Blob([JSON.stringify(packMaps(s), null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${s.campaign.name.replace(/[^\w\- ]+/g, '_')}.mesa.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

let saveTimer: number | undefined;
let joinTimer: number | undefined;
export function trySave(game: GameState) {
  try {
    saveGame(game);
    return true;
  } catch {
    events.emit({ k: 'toast', to: 'dm', tone: 'bad', text: 'Não foi possível salvar a campanha. Exporte uma cópia antes de sair.' });
    return false;
  }
}

function autosave() {
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    const g = app.get().game;
    if (g && app.get().role === 'dm') trySave(g);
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

/** Estado inteiro para um jogador: só o que ele pode ver (ver `projection.ts`). */
function sendState(peer: string, type: 'state' | 'welcome' = 'state', extra: Record<string, unknown> = {}) {
  const g = app.get().game;
  const key = peerToKey.get(peer);
  if (!g || !transport || key === undefined) return;
  transport.send({ type, state: visibleStateFor(packMaps(g), key), ...extra }, peer);
}

function broadcastState(delta?: Delta) {
  const g = app.get().game;
  if (!g || !transport) return;
  needSnapshot = false;
  for (const [peer, key] of peerToKey) {
    // o incremental leva as linhas novas do registro: as secretas de outros vão sem o texto
    if (delta) transport.send({ ...delta, log: delta.log.map((l) => logEntryFor(l, key)) }, peer);
    else sendState(peer);
  }
}

/** Ações que rolam dados na tela: a tela segura o estado de antes até o dado parar. */
const STAGED = new Set<Intent['t']>(['move', 'attack', 'roll', 'useItem', 'steal', 'dm.startCombat', 'dm.addToCombat', 'cast', 'act', 'power', 'promote', 'leap', 'openContainer']);

function hostApply(intent: Intent, isDm: boolean, playerKey: string): { ok: boolean; error?: string } {
  const g = app.get().game;
  if (!g) return { ok: false, error: 'sem jogo' };
  if (!intent || typeof intent.t !== 'string') return { ok: false, error: 'Ação inválida.' };
  const mode = dispatch(intent.t, isDm);
  if (mode === 0) return { ok: false, error: intent.t.startsWith('dm.') && !isDm ? 'Só o mestre pode fazer isso.' : 'Ação inválida.' };
  // Uma aba antiga ainda precisa do estado inteiro. Só usa o protocolo
  // incremental se todos os jogadores da sala anunciaram suporte.
  const compact = !needSnapshot && peerToKey.size > 0 && peerToKey.size === incremental.size;
  let plan = compact ? planUpdate(intent, g) : 0;
  const start = g.nextLogId;
  const mayRoll = mode === undefined ? STAGED.has(intent.t) : mode === 2;
  // Fora de combate não há ataques de oportunidade nem dados ao andar.
  const before = mayRoll && (intent.t !== 'move' || g.combat) ? structuredClone(g) : null;
  // Uma sintonização interrompida também altera a ficha. Nesse caso a
  // mensagem reduzida da ação isolada deixaria a cópia do jogador incompleta.
  const r = applyIntent(g, intent, { isDm, playerKey }, () => { plan = 0; });
  if (r.ok) {
    g.rev = core ? core.revision(g.rev) : g.rev + 1;
    const delta = makeDelta(g, intent, plan, start);
    const staged = r.events.some((e) => e.k === 'dice');
    // com dados: os jogadores recebem os eventos ANTES do estado (para segurarem a tela)
    let local: GameEvent[];
    if (staged) {
      local = sendEvents(r.events);
      broadcastState(delta);
    } else {
      broadcastState(delta);
      local = sendEvents(r.events);
    }
    if (before && local.some((e) => e.k === 'dice')) freezeAt(before);
    app.set({ game: g });
    local.forEach(present);
    autosave();
  } else {
    // Algumas recusas, como o bloqueio do domínio, escrevem no registro.
    needSnapshot = true;
  }
  return r;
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

// Abas compartilham o armazenamento do navegador. A primeira mantém a
// chave da campanha antiga. As demais podem reocupar uma vaga ao voltar.
function playerSlot(g: GameState, base: string, name: string, preferred: unknown): string {
  const active = new Set(peerToKey.values());
  const prefix = base + '\u001f';
  const free = Object.keys(g.players).filter(k => (k === base || k.startsWith(prefix)) && !active.has(k));
  if (typeof preferred === 'string' && free.includes(preferred)) return preferred;
  const sameName = free.find(k => g.players[k].name === name);
  if (sameName) return sameName;
  if (!active.has(base)) return base;
  let slot = 2;
  while (g.players[prefix + slot] || active.has(prefix + slot)) slot++;
  return prefix + slot;
}

/** Uma ficha com foto fica bem abaixo disto; o save do navegador tem uns 5 MB no total. */
const SHEET_MAX = 300_000;

/** Tudo o que chega aqui vem de outro navegador: um pacote quebrado é recusado, sem derrubar a mesa do mestre. */
function onHostMessage(msg: unknown, from: string) {
  if (!msg || typeof msg !== 'object' || typeof (msg as Msg).type !== 'string') return;
  try {
    receive(msg as Msg, from);
  } catch (error) {
    console.warn('Mensagem recusada', from, error);
    // a ação pode ter parado no meio: a próxima atualização vai inteira
    needSnapshot = true;
    transport?.send({ type: 'error', error: 'Pedido inválido.' }, from);
  }
}

function receive(msg: Msg, from: string) {
  const g = app.get().game;
  if (!g) return;
  if (msg.type === 'sync' && peerToKey.has(from)) {
    sendState(from);
    return;
  }
  if (msg.type === 'hello') {
    if (msg.delta === 1) incremental.add(from);
    else incremental.delete(from);
    const name = String(msg.name || 'Aventureiro').slice(0, 32);
    const base = String(msg.playerKey).slice(0, 200);
    // endereços reservados do registro e nomes de método de objeto ("constructor", "__proto__")
    if (base === 'dm' || base === 'all' || base in {}) return;
    // antes de mexer na mesa: ficha com defeito não deixa a entrada pela metade
    const sheet = JSON.stringify(msg.sheet ?? null).length <= SHEET_MAX ? migrateSheet(msg.sheet) : undefined;
    const key = peerToKey.get(from) ?? (msg.slots === 1 ? playerSlot(g, base, name, msg.preferred) : base);
    peerToKey.set(from, key);
    g.players[key] = { key, name, online: true };
    const owned = Object.values(g.creatures).some((c) => c.ownerKey === key && !c.summon);
    const mode = core ? core.admission(owned, !!sheet, !!msg.classId)
      : owned ? (sheet ? 3 : 0) : sheet ? 1 : msg.classId ? 2 : 0;
    if (mode === 1 || mode === 2) {
      const spot = freeSpot(g);
      const pc = sheet
        ? sheetToCreature(sheet, key, g.activeSceneId, spot.x, spot.y)
        : createPc(String(msg.charName || name).slice(0, 32), String(msg.classId), key, g.activeSceneId, spot.x, spot.y);
      // o mestre liberou todo mundo: quem chega depois também anda
      const others = Object.values(g.creatures).filter((c) => c.kind === 'pc');
      if (others.length && others.every((c) => g.canMove[c.id])) g.canMove[pc.id] = true;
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
    sendState(from, 'welcome', { playerKey: key });
    // Quem acabou de entrar já recebeu a mesa completa.
    for (const peer of peerToKey.keys()) {
      if (peer !== from) sendState(peer);
    }
    needSnapshot = false;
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
    closeSession();
    transport = online ? await makeOnlineTransport(room, true) : await makeLocalTransport(room, true);
    const channel = transport;
    channel.onMessage((msg, from) => {
      if (channel === transport) onHostMessage(msg, from);
    });
    channel.onPeerLeave((peer) => {
      if (channel !== transport) return;
      const key = peerToKey.get(peer);
      peerToKey.delete(peer);
      incremental.delete(peer);
      const g = app.get().game;
      if (g && key && g.players[key] && !Array.from(peerToKey.values()).includes(key)) {
        g.players[key].online = false;
        g.rev = core ? core.revision(g.rev) : g.rev + 1;
        app.set({ game: g });
        broadcastState();
        autosave();
      }
    });
    migrateState(state);
    for (const p of Object.values(state.players)) p.online = false;
    app.set({ game: state, role: 'dm', roomCode: room, online, screen: 'game', connecting: false });
    trySave(state);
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
  const slotKey = 'mesa-vaga:' + JSON.stringify([online, room, app.get().playerKey]);
  try {
    closeSession();
    transport = online ? await makeOnlineTransport(room, false) : await makeLocalTransport(room, false);
    const channel = transport;
    let welcomed = false;
    let syncing = false;
    transport.onMessage((msg) => {
      if (transport !== channel) return;
      if (msg.type === 'delta') {
        const current = app.get().game;
        if (!welcomed || !current || syncing) return;
        const next = receiveDelta(current, msg as Delta);
        if (next === 'sync') {
          syncing = true;
          channel.send({ type: 'sync' });
        } else if (next !== 'ignore') app.set({ game: next });
      } else if (msg.type === 'welcome' || msg.type === 'state') {
        const packed = msg.state as GameState;
        if (!packed || !accepts(welcomed, msg.type === 'welcome', app.get().game?.rev ?? -1, packed.rev)) return;
        const incoming = unpackMaps(packed);
        // Aceita a entrada antes de montar a tela: montar a mesa segura a página e o prazo de
        // resposta do mestre não pode vencer depois que ele já respondeu.
        clearTimeout(joinTimer);
        welcomed = true;
        syncing = false;
        if (msg.type === 'welcome' && typeof msg.playerKey === 'string') {
          app.set({ playerKey: msg.playerKey });
          sessionStorage.setItem(slotKey, msg.playerKey);
        }
        app.set({ game: incoming, ...(msg.type === 'welcome' ? { screen: 'game' as const, connecting: false } : {}) });
      } else if (msg.type === 'event') {
        present(msg.event as GameEvent);
      } else if (msg.type === 'error') {
        events.emit({ k: 'toast', to: 'all', text: String(msg.error), tone: 'bad' });
      }
    });
    transport.onPeerLeave(() => {
      if (channel !== transport) return;
      events.emit({ k: 'toast', to: 'all', text: 'O mestre saiu da mesa.', tone: 'bad' });
    });
    app.set({ role: 'player', roomCode: room, online });
    hello = () => ({ type: 'hello', slots: 1, preferred: sessionStorage.getItem(slotKey), delta: core?.delta_mode ? 1 : 0, playerKey: app.get().playerKey, name, charName, classId, sheet });
    transport.send(hello());
    joinTimer = window.setTimeout(() => {
      if (channel === transport && !welcomed) {
        closeSession();
        app.set({ connecting: false, error: 'O mestre não respondeu. Confira o código da sala e se o mestre está com a mesa aberta.' });
      }
    }, online ? 12000 : 2500);
  } catch (e) {
    app.set({ connecting: false, error: (e as Error).message });
  }
}

/** Último "olá" do jogador: reenviado para voltar à mesa depois que o mestre retirou o personagem. */
let hello: (() => Msg) | null = null;

/**
 * O mestre retirou o personagem (ou ele sumiu da mesa): o jogador volta sem sair da sala.
 * O anfitrião trata como uma entrada nova e cria a peça de novo a partir da ficha.
 */
export function rejoinTable() {
  if (app.get().role !== 'player' || !transport || !hello) return false;
  transport.send(hello());
  return true;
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
  if (g && app.get().role === 'dm' && !trySave(g)) {
    if (!window.confirm('Falha ao salvar. Cancele para exportar uma cópia ou confirme para sair sem salvar as mudanças.')) return;
  }
  closeSession();
  hello = null;
  resetStage();
  app.set({ screen: 'menu', game: null, role: null });
  ui.set({ selectedId: null, panel: 'none', sheetId: null, lootId: null, tool: 'select', leap: null, stealTargetId: null, contextMenu: null, dmVisionId: null });
}
