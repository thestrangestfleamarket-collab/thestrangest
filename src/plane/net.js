// Shared flight: everyone who has this page open is aboard the same aircraft and can see each other.
// Its one public room is the Plane Durable Object (/parties/plane/public): each person publishes where they are standing; the first to board is the pilot flying
// and also publishes the aircraft's state, which everyone else follows.
import { THREE, clamp } from './util.js';
import { state, updaters, emit } from './sys.js';

const HOST_KEYS = ['px', 'pz', 'alt', 'hdg', 'bank', 'pitch', 'vs', 'tas', 'gamma', 'throttle', 'flaps', 'gear', 'spoilers', 'onGround', 'ap', 'hdgSel', 'altSel', 'tod', 'cover', 'stormOn', 'turbScale', 'seatbelt', 'cabinMode', 'park'];
const r2 = v => Math.round(v * 100) / 100;

export async function init(app) {
  const net = app.net = { peers: new Map(), count: 1, host: true, connected: false };
  const figures = new THREE.Group(); app.scene.add(figures);
  const makeFigure = (hue) => { const g = new THREE.Group(), suit = app.M.std({ color: new THREE.Color().setHSL(hue, 0.45, 0.35), roughness: 0.85 }), skin = app.M.std({ color: 0xc9a183, roughness: 0.7 }), dark = app.M.darkPlastic;
    const cap = (r, l, x, y, z, m) => { const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 4, 10), m); o.position.set(x, y, z); g.add(o); return o; };
    cap(0.17, 0.36, 0, 1.2, 0, suit); cap(0.095, 0.05, 0, 1.6, 0, skin); cap(0.1, 0.02, 0, 1.69, 0.01, dark);
    const arms = [cap(0.05, 0.5, -0.24, 1.14, 0, suit), cap(0.05, 0.5, 0.24, 1.14, 0, suit)], legs = [cap(0.075, 0.68, -0.09, 0.45, 0, dark), cap(0.075, 0.68, 0.09, 0.45, 0, dark)];
    figures.add(g); return { g, arms, legs, tp: new THREE.Vector3(), yaw: 0, tyaw: 0, sit: 0, walk: 0, seen: false }; };
  const myHue = Math.random();
  // a stand-in room can be injected for tests (window.__fakeRoom)
  const start = (room) => {
    if (!room) return; net.connected = true; net.room = room;
    const apply = (list) => {
      const people = list.filter(p => p.kind !== 'agent'), me = people.find(p => p.sameTab), ids = people.map(p => p.peer).sort();
      const wasHost = net.host, n0 = net.count; net.count = Math.max(1, people.length); net.host = !me || ids[0] === me.peer; state.guest = !net.host;
      if (net.count !== n0) emit('msg', net.count > n0 ? 'Someone boarded. ' + net.count + ' aboard.' : 'Someone left. ' + net.count + ' aboard.');
      if (net.host && !wasHost) emit('msg', 'You are now the pilot flying: the aircraft follows your controls.');
      const live = new Set();
      for (const p of people) { if (p.sameTab) continue; live.add(p.peer); const d = p.presence || {}; let f = net.peers.get(p.peer); if (!f) { f = makeFigure(typeof d.hue === 'number' ? d.hue : 0.6); net.peers.set(p.peer, f); }
        if (Array.isArray(d.p) && d.p.length === 3 && d.p.every(Number.isFinite)) { f.tp.set(d.p[0], d.p[1], d.p[2]); if (!f.seen) { f.g.position.copy(f.tp); f.seen = true; } } f.tyaw = Number.isFinite(d.yw) ? d.yw : f.tyaw; f.sit = d.st ? 1 : 0; f.out = !!d.out;
        if (!net.host && ids[0] === p.peer && d.fs && typeof d.fs === 'object') { for (const k of HOST_KEYS) if (k in d.fs && (typeof d.fs[k] === 'number' ? Number.isFinite(d.fs[k]) : typeof d.fs[k] === 'boolean')) state[k] = d.fs[k]; if (app.flight) { app.flight.v = state.tas; app.flight.theta = (state.pitch + state.vs / 900) * Math.PI / 180; if (typeof d.fs.scen === 'string' && ['cruise', 'takeoff', 'approach'].includes(d.fs.scen)) app.flight.scen = d.fs.scen; } } }
      for (const [id, f] of net.peers) if (!live.has(id)) { figures.remove(f.g); net.peers.delete(id); }
    };
    room.onPeers((ch) => apply(ch.peers), () => { net.connected = false; state.guest = false; net.host = true; for (const [, f] of net.peers) figures.remove(f.g); net.peers.clear(); });
    let acc = 0;
    updaters.push((dt) => {
      acc += dt; if (acc < 0.1) return; acc = 0; const P = app.player?.P; if (!P || !app.playerPos) return;
      const h = app.playerPos(), xr = app.renderer.xr.isPresenting, fy = xr ? app.rig.position.y : h.y - P.eyeY, out = !!(P.fly || P.giant);
      const patch = { p: [r2(h.x), r2(fy), r2(h.z)], yw: r2(xr ? app.rig.rotation.y : P.yaw), st: P.seated ? 1 : 0, out, hue: r2(myHue) };
      if (net.host) { const fs = { scen: app.flight ? app.flight.scen : 'cruise' }; for (const k of HOST_KEYS) fs[k] = typeof state[k] === 'number' ? Math.round(state[k] * 1000) / 1000 : state[k]; patch.fs = fs; } else patch.fs = null;
      room.presence(patch).catch(() => { });
    });
  };
  updaters.push((dt) => { // move the other people smoothly between updates
    for (const [, f] of net.peers) { const k = Math.min(1, dt * 8), d = f.g.position.distanceTo(f.tp); f.g.position.lerp(f.tp, k); let dy = ((f.tyaw - f.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; f.yaw += dy * k; f.g.rotation.y = f.yaw; f.g.visible = f.seen && !f.out;
      const moving = clamp(d * 6, 0, 1); f.walk += dt * 8.7 * moving; const sw = f.sit ? 0 : Math.sin(f.walk) * 0.5 * moving;
      f.legs[0].rotation.x = f.sit ? -1.4 : sw; f.legs[1].rotation.x = f.sit ? -1.4 : -sw; f.legs[0].position.set(-0.09, f.sit ? 0.86 : 0.45, f.sit ? -0.3 : 0); f.legs[1].position.set(0.09, f.sit ? 0.86 : 0.45, f.sit ? -0.3 : 0); f.arms[0].rotation.x = -sw * 0.7; f.arms[1].rotation.x = sw * 0.7;
      f.g.children[0].position.y = f.sit ? 1.2 - 0.38 : 1.2; f.g.children[1].position.y = f.sit ? 1.6 - 0.38 : 1.6; f.g.children[2].position.y = f.sit ? 1.69 - 0.38 : 1.69; f.arms[0].position.y = f.arms[1].position.y = f.sit ? 1.14 - 0.38 : 1.14; }
  });
  // the line to the room, in the shape start() reads
  const wsRoom = (url) => { const others = new Map(); let me = null, ws = null, cb = null, retry = 1000, last = null, ever = false, tries = 0;
    const fire = () => cb && cb({ peers: [...(me ? [{ peer: me, sameTab: true, presence: last }] : []), ...[...others].map(([peer, presence]) => ({ peer, presence }))] });
    const key = (m) => String(m.n | 0).padStart(9, '0') + ':' + m.id;          // ordered by boarding number, so the first aboard is the pilot
    const open = () => { try { ws = new WebSocket(url); } catch { return; } tries++;
      ws.onopen = () => ws.send('{"t":"join"}');
      ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (!m || typeof m !== 'object') return;
        if (m.t === 'welcome') { ever = true; retry = 1000; me = key(m); others.clear(); for (const q of Array.isArray(m.peers) ? m.peers : []) others.set(key(q), q.s && typeof q.s === 'object' ? q.s : {}); }
        else if (m.t === 'peer-join') others.set(key(m), {}); else if (m.t === 'peer-leave') { for (const k of others.keys()) if (k.endsWith(':' + m.id)) others.delete(k); }
        else if (m.t === 's' && m.s && typeof m.s === 'object') { for (const k of others.keys()) if (k.endsWith(':' + m.id)) others.set(k, m.s); } else if (m.t === 'full') { emit('msg', 'This aircraft is full.'); ever = false; tries = 9; return; } else return;
        fire(); };
      ws.onclose = () => { me = null; others.clear(); fire(); if (!ever && tries >= 2) return; setTimeout(open, retry); retry = Math.min(retry * 2, 15000); };   // no relay on this site: stay solo quietly
      ws.onerror = () => { }; };
    return { onPeers(f) { cb = f; open(); }, presence(p) { last = p; if (me && ws && ws.readyState === 1) ws.send(JSON.stringify({ t: 's', s: p })); return Promise.resolve(); } }; };
  net.start = start;
  const q = new URLSearchParams(location.search);
  if (window.__fakeRoom) start(window.__fakeRoom);
  else if (q.get('ws') && /^wss?:\/\//.test(q.get('ws'))) start(wsRoom(q.get('ws')));
  else if (!q.has('solo') && /^https?:$/.test(location.protocol)) start(wsRoom((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/parties/plane/public'));
}
