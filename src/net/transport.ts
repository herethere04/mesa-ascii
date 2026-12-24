import Peer, { type DataConnection } from 'peerjs';
import { events } from '../store';

// Duas formas de conectar a mesa:
//  - "local": abas do mesmo navegador (BroadcastChannel). Ótimo para testar sozinho.
//  - "online": P2P via WebRTC (PeerJS). O mestre hospeda; amigos entram com o código da sala.

export type Msg = Record<string, unknown> & { type: string };

export interface Transport {
  readonly id: string;
  send(msg: Msg, to?: string): void;
  onMessage(cb: (msg: Msg, from: string) => void): void;
  onPeerLeave(cb: (peer: string) => void): void;
  close(): void;
}

const PREFIX = 'mesa-ascii-v1-';

export function makeLocalTransport(room: string, isHost: boolean): Promise<Transport> {
  const id = isHost ? 'host' : 'p-' + Math.random().toString(36).slice(2, 10);
  const ch = new BroadcastChannel(PREFIX + room);
  let msgCb: (m: Msg, from: string) => void = () => {};
  let leaveCb: (p: string) => void = () => {};
  ch.onmessage = (e) => {
    const { from, to, msg } = e.data as { from: string; to?: string; msg: Msg };
    if (from === id) return;
    if (to && to !== id) return;
    if (!isHost && from !== 'host') return;
    if (msg?.type === '__bye') { leaveCb(from); return; }
    msgCb(msg, from);
  };
  const bye = () => ch.postMessage({ from: id, msg: { type: '__bye' } });
  window.addEventListener('beforeunload', bye);
  return Promise.resolve({
    id,
    send: (msg, to) => ch.postMessage({ from: id, to: isHost ? to : 'host', msg }),
    onMessage: (cb) => { msgCb = cb; },
    onPeerLeave: (cb) => { leaveCb = cb; },
    close: () => { bye(); window.removeEventListener('beforeunload', bye); ch.close(); },
  });
}

export function makePeerTransport(room: string, isHost: boolean): Promise<Transport> {
  return new Promise((resolve, reject) => {
    const peer = isHost ? new Peer(PREFIX + room) : new Peer();
    let ready = false;
    const fail = (error: Error) => {
      // depois de aberta, a sala continua: só avisa (antes o erro sumia e ninguém sabia por que um amigo não entrava)
      if (ready) {
        events.emit({ k: 'toast', to: 'all', tone: 'bad', text: `Conexão online: ${error.message}` });
        return;
      }
      clearTimeout(timer);
      reject(error);
      peer.destroy();
    };
    const timer = window.setTimeout(() => fail(new Error('Tempo esgotado ao conectar na sala.')), 15000);
    const opened = () => {
      ready = true;
      clearTimeout(timer);
      resolve(api);
    };
    const conns = new Map<string, DataConnection>();
    let msgCb: (m: Msg, from: string) => void = () => {};
    let leaveCb: (p: string) => void = () => {};
    const wire = (c: DataConnection) => {
      conns.set(c.peer, c);
      c.on('data', (d) => msgCb(d as Msg, c.peer));
      const drop = () => {
        if (conns.get(c.peer) !== c) return;
        conns.delete(c.peer);
        leaveCb(c.peer);
      };
      c.on('close', drop);
      c.on('error', drop);
    };
    const api: Transport = {
      get id() { return peer.id; },
      send: (msg, to) => {
        if (to) conns.get(to)?.send(msg);
        else for (const c of conns.values()) if (c.open) c.send(msg);
      },
      onMessage: (cb) => { msgCb = cb; },
      onPeerLeave: (cb) => { leaveCb = cb; },
      close: () => peer.destroy(),
    };
    peer.on('error', (e) => fail(new Error(e.type === 'unavailable-id' ? 'Essa sala já existe. Escolha outro código.' : e.type === 'peer-unavailable' ? 'Sala não encontrada. Confira o código e se o mestre está online.' : `Erro de conexão: ${e.type}`)));
    // caiu o servidor de sinalização: quem já está na mesa continua; tenta voltar para novos jogadores entrarem
    peer.on('disconnected', () => {
      if (!ready || peer.destroyed) return;
      events.emit({ k: 'toast', to: 'all', tone: 'bad', text: isHost ? 'Sinalização online caiu: novos jogadores não conseguem entrar. Tentando reconectar...' : 'Sinalização online caiu. Tentando reconectar...' });
      window.setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000);
    });
    peer.on('open', () => {
      if (ready) { events.emit({ k: 'toast', to: 'all', tone: 'good', text: 'Sinalização online de volta.' }); return; }
      if (isHost) {
        peer.on('connection', wire);
        opened();
      } else {
        const c = peer.connect(PREFIX + room, { reliable: true });
        c.on('error', fail);
        c.on('open', () => { wire(c); opened(); });
      }
    });
  });
}

// Quando o mestre já está neste navegador, a sala online não precisa
// negociar uma conexão WebRTC para cada aba. Outros aparelhos usam PeerJS.
export async function makeOnlineTransport(room: string, isHost: boolean): Promise<Transport> {
  if (typeof BroadcastChannel === 'undefined') return makePeerTransport(room, isHost);
  const localRoom = 'online:' + room;
  if (!isHost) {
    const local = await makeLocalTransport(localRoom, false);
    const found = await new Promise<boolean>((resolve) => {
      const timer = window.setTimeout(() => resolve(false), 450);
      local.onMessage((msg) => {
        if (msg.type === '__here') {
          clearTimeout(timer);
          resolve(true);
        }
      });
      local.send({ type: '__find' });
    });
    if (found) return local;
    local.close();
    return makePeerTransport(room, false);
  }

  const remote = await makePeerTransport(room, true);
  const local = await makeLocalTransport(localRoom, true);
  const tabs = new Set<string>();
  return {
    id: remote.id,
    send(msg, to) {
      if (!to || tabs.has(to)) local.send(msg, to);
      if (!to || !tabs.has(to)) remote.send(msg, to);
    },
    onMessage(cb) {
      remote.onMessage(cb);
      local.onMessage((msg, from) => {
        if (msg.type === '__find') {
          local.send({ type: '__here' }, from);
          return;
        }
        tabs.add(from);
        cb(msg, from);
      });
    },
    onPeerLeave(cb) {
      remote.onPeerLeave(cb);
      local.onPeerLeave((from) => { if (tabs.delete(from)) cb(from); });
    },
    close() { local.close(); remote.close(); },
  };
}
