// CONTRACT's line between the three: one page hosts the match, the others reach it by a four-letter code through PeerJS (only the introduction goes through its public broker); ?local uses tabs of one browser instead
import { Peer } from 'peerjs';

const PREFIX = 'tsfm-contract-';

export class Net {
  constructor() {
    this.id = null;
    this.isHost = false;
    this.onHost = () => {};    // (fromId, msg)  — host only
    this.onClient = () => {};  // (msg)
    this.onDisconnect = () => {};
    this.peers = new Map();
  }

  async host(code, local) {
    this.isHost = true;
    if (local) {
      this.id = 'HOST';
      this.ch = new BroadcastChannel(PREFIX + code);
      this.ch.onmessage = (e) => {
        const m = e.data;
        if (m.to !== 'HOST') return;
        if (m.k === 'join') { this.peers.set(m.from, true); this.ch.postMessage({ k: 'ack', to: m.from }); }
        else if (m.k === 'msg') this.onHost(m.from, m.msg);
        else if (m.k === 'bye') { this.peers.delete(m.from); this.onHost(m.from, { t: 'bye' }); }
      };
      return;
    }
    await new Promise((resolve, reject) => {
      this.peer = new Peer(PREFIX + code);
      this.peer.on('open', (id) => { this.id = id; resolve(); });
      this.peer.on('error', (e) => reject(new Error(e.type === 'unavailable-id' ? 'That room code is taken' : e.message)));
      this.peer.on('connection', (conn) => {
        conn.on('open', () => this.peers.set(conn.peer, conn));
        conn.on('data', (d) => this.onHost(conn.peer, d));
        conn.on('close', () => { this.peers.delete(conn.peer); this.onHost(conn.peer, { t: 'bye' }); });
      });
    });
  }

  async join(code, local) {
    this.isHost = false;
    if (local) {
      this.id = 'P' + Math.random().toString(36).slice(2, 8);
      this.ch = new BroadcastChannel(PREFIX + code);
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('No room with that code (is the host tab open?)')), 2000);
        this.ch.onmessage = (e) => {
          const m = e.data;
          if (m.to !== this.id && m.to !== '*') return;
          if (m.k === 'ack') { clearTimeout(timer); resolve(); }
          else if (m.k === 'msg') this.onClient(m.msg);
          else if (m.k === 'hostgone') this.onDisconnect();
        };
        this.ch.postMessage({ k: 'join', from: this.id, to: 'HOST' });
      });
      window.addEventListener('beforeunload', () => this.ch.postMessage({ k: 'bye', from: this.id, to: 'HOST' }));
      return;
    }
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Timed out connecting to room')), 15000);
      this.peer = new Peer();
      this.peer.on('error', (e) => { clearTimeout(timer); reject(new Error(e.type === 'peer-unavailable' ? 'No room with that code' : e.message)); });
      this.peer.on('open', (id) => {
        this.id = id;
        this.conn = this.peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
        this.conn.on('open', () => { clearTimeout(timer); resolve(); });
        this.conn.on('data', (d) => this.onClient(d));
        this.conn.on('close', () => this.onDisconnect());
      });
    });
  }

  toHost(msg) {
    if (this.isHost) this.onHost(this.id, msg);
    else if (this.ch) this.ch.postMessage({ k: 'msg', from: this.id, to: 'HOST', msg });
    else if (this.conn?.open) this.conn.send(msg);
  }

  broadcast(msg) {
    if (this.ch) this.ch.postMessage({ k: 'msg', to: '*', msg });
    else for (const c of this.peers.values()) if (c.open) c.send(msg);
    this.onClient(msg);
  }

  sendTo(id, msg) {
    if (id === this.id) return this.onClient(msg);
    if (this.ch) this.ch.postMessage({ k: 'msg', to: id, msg });
    else { const c = this.peers.get(id); if (c?.open) c.send(msg); }
  }

  kick(id) {
    const c = this.peers.get(id);
    if (c && c.close) setTimeout(() => c.close(), 300);
    this.peers.delete(id);
  }

  closeRoom() {
    if (this.ch) this.ch.postMessage({ k: 'hostgone', to: '*' });
  }
}
