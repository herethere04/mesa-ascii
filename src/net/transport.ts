import Peer, { type DataConnection } from 'peerjs';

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
    if (msg.type === '__bye') { leaveCb(from); return; }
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
    const conns = new Map<string, DataConnection>();
    let msgCb: (m: Msg, from: string) => void = () => {};
    let leaveCb: (p: string) => void = () => {};
    const wire = (c: DataConnection) => {
      conns.set(c.peer, c);
      c.on('data', (d) => msgCb(d as Msg, c.peer));
      c.on('close', () => { conns.delete(c.peer); leaveCb(c.peer); });
      c.on('error', () => { conns.delete(c.peer); leaveCb(c.peer); });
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
    peer.on('error', (e) => reject(new Error(e.type === 'unavailable-id' ? 'Essa sala já existe. Escolha outro código.' : e.type === 'peer-unavailable' ? 'Sala não encontrada. Confira o código e se o mestre está online.' : `Erro de conexão: ${e.type}`)));
    peer.on('open', () => {
      if (isHost) {
        peer.on('connection', wire);
        resolve(api);
      } else {
        const c = peer.connect(PREFIX + room, { reliable: true });
        c.on('open', () => { wire(c); resolve(api); });
        setTimeout(() => reject(new Error('Tempo esgotado ao conectar na sala.')), 15000);
      }
    });
  });
}
