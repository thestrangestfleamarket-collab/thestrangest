// CINDERSTRIDE: up to four pilots by a four-letter code. The host's page is the meeting point (PeerJS's public server makes the introductions,
// then it is page to page); everyone sends what they own twelve times a second and the host passes it on. Everything received is untrusted.
const NET = {
  on: false, host: true, id: 'h', code: '', link: null, status: '', acc: 0, whoT: 0, peers: 0, onWelcome: null, hiT: 0, joined: false,
  send(m) { if (!NET.on || !NET.link) return; m.f = NET.id; try { NET.link.send(m); } catch (e) {} },
};
const NET_KIND = ['mech', 'sentry', 'tank'];
function netClose() { if (NET.link) { try { NET.send({ t: 'bye' }); NET.link.close(); } catch (e) {} } NET.link = null; NET.on = false; NET.host = true; NET.id = 'h'; NET.joined = false; NET.status = ''; }
function netOpen(role, code, done) {
  netClose(); NET.on = true; NET.host = role === 'host'; NET.code = code; NET.id = NET.host ? 'h' : 'p' + Math.floor(Math.random() * 46656).toString(36); NET.status = NET.host ? 'CODE ' + code : 'LOOKING FOR ' + code + '…'; NET.onWelcome = done;
  try {
    if (HASH.local && window.BroadcastChannel) { const bc = new BroadcastChannel('cinderstride-' + code); bc.onmessage = e => netRx(e.data); NET.link = { send: m => bc.postMessage(m), close: () => bc.close() }; if (NET.host) done && done(); return; }
    const pid = 'cinderstride-' + code, conns = [], peer = NET.host ? new Peer(pid) : new Peer();
    peer.on('error', e => { NET.status = e && e.type === 'peer-unavailable' ? 'NO GAME WITH CODE ' + code : e && e.type === 'unavailable-id' ? 'CODE ' + code + ' IS TAKEN' : 'CONNECTION PROBLEM'; if (NET.fail) NET.fail(NET.status); });
    if (NET.host) {
      peer.on('open', () => done && done());
      peer.on('connection', c => {
        if (conns.length >= 3) { c.on('open', () => { c.send({ t: 'full', f: 'h' }); setTimeout(() => c.close(), 300); }); return; }
        conns.push(c); NET.peers = conns.length;
        c.on('data', m => { if (!m || typeof m !== 'object') return; c.pid = typeof m.f === 'string' ? m.f.slice(0, 8) : c.pid; for (const o of conns) if (o !== c && o.open) o.send(m); netRx(m); });
        c.on('close', () => { const i = conns.indexOf(c); if (i >= 0) conns.splice(i, 1); NET.peers = conns.length; if (c.pid) { const m = { t: 'bye', f: c.pid }; for (const o of conns) if (o.open) o.send(m); netRx(m); } });
      });
      NET.link = { send: m => { for (const c of conns) if (c.open) c.send(m); }, close: () => peer.destroy() };
    } else {
      let conn = null;
      peer.on('open', () => { conn = peer.connect(pid, { reliable: true }); conn.on('data', netRx); conn.on('close', () => { NET.status = 'THE HOST LEFT'; setBanner('THE HOST LEFT', 5); NET.joined = false; }); });
      NET.link = { send: m => { if (conn && conn.open) conn.send(m); }, close: () => peer.destroy() };
    }
  } catch (e) { NET.status = 'COULD NOT CONNECT'; NET.on = false; if (NET.fail) NET.fail(NET.status); }
}
// which side a joining pilot goes to: the host remembers what it told each, so two who join together are not both sent to one side
function netTeam(id) { if (G.mode === 'hold') return 1; if (G.mode === 'ffa') return 0; if (G.mode !== 'team') return 0; const T = NET.teams || (NET.teams = {}); if (!T[id]) { let a = G.me && G.me.team === 1 ? 1 : 0, b = G.me && G.me.team === 2 ? 1 : 0; for (const k in T) if (T[k] === 1) a++; else b++; T[id] = a <= b ? 1 : 2; } return T[id]; }
const fin = x => typeof x === 'number' && isFinite(x);
function netRx(m) {
  if (!NET.on || !m || typeof m !== 'object' || typeof m.f !== 'string' || m.f === NET.id) return;
  const from = m.f.slice(0, 8);
  switch (m.t) {
    case 'hi': if (NET.host && G.started && G.mode === 'duel') { if (G.ents.some(e => e.id[0] === 'p' && e.id !== from)) { NET.send({ t: 'full' }); break; } for (const e of G.ents) if (e.bot && e.dead < 1e8) { e.alive = false; e.hp = 0; e.dead = 1e9; e.diedAt = G.t; } }
      if (NET.host && G.started && G.mode === 'hold' && !(NET.teams && NET.teams[from])) { (NET.teams || (NET.teams = {}))[from] = 1; const nb = G.ents.filter(e => e.bot).length; if (nb < 9) addBot(nb + 10); }
      if (NET.host && G.started) NET.send({ t: 'wel', to: from, seed: WLD.seed, limit: G.limit, clock: G.clock, mode: G.mode, time: G.time, skill: G.skill, team: netTeam(from), wave: G.wave, lives: G.lives, off: G.crates.filter(c => !c.on).map(c => c.id), fell: [...WLD.fell].slice(0, 300) }); break;
    case 'wel': if (!NET.host && !NET.joined && m.to === NET.id && fin(m.seed)) { NET.joined = true; NET.status = 'CODE ' + NET.code; if (NET.onWelcome) NET.onWelcome(m); } break;
    case 'full': if (!NET.joined) { NET.status = 'THAT GAME IS FULL'; if (NET.fail) NET.fail(NET.status); } break;
    case 's': {
      if (!G.started || !Array.isArray(m.e)) break;
      for (const r of m.e.slice(0, 48)) {
        if (!Array.isArray(r) || typeof r[0] !== 'string' || r.length < 14) continue; for (let k = 1; k < 17; k++) if (!fin(r[k])) r[k] = 0;
        const id = r[0].slice(0, 8), own = (id[0] === 'b' || id[0] === 't' || id[0] === 'k') ? 'h' : id; if (own !== from) continue;
        let e = G.byId.get(id); if (e && e.local) continue;
        if (!e) { if (G.ents.length > 70) continue; e = addEnt({ id, kind: NET_KIND[r[1] & 3] || 'mech', ci: (r[1] >> 2) & 3, own: from, x: r[2], y: r[3], z: r[4], yaw: r[5], tw: r[6], name: id[0] === 'b' ? BOT_NAMES[(+id.slice(1) | 0) % BOT_NAMES.length] : id[0] === 't' ? 'SENTRY' : id[0] === 'k' ? 'TANK DRONE' : 'PILOT' }); }
        const lim = WLD.W, fl = r[12] | 0;
        e.net = { x: clamp(r[2], -lim, lim), y: clamp(r[3], -20, 60), z: clamp(r[4], -lim, lim), yaw: r[5], tw: r[6], pitch: clamp(r[7], -1, 1), vx: clamp(r[8], -20, 20), vz: clamp(r[9], -20, 20), air: !!(fl & 2), jet: !!(fl & 4), at: G.t };
        if (Math.hypot(e.net.x - e.x, e.net.z - e.z) > 12) { e.x = e.net.x; e.y = e.net.y; e.z = e.net.z; }
        e.hp = clamp(r[10], 0, maxHp(e)); e.heat = clamp(r[11], 0, 120); e.shield = fl & 8 ? 1 : 0; e.boost = fl & 16 ? 1 : 0; e.kills = r[13] | 0; if (fin(r[14])) e.deaths = r[14] | 0; if (fin(r[15]) && e.kind === 'mech') { const pk = r[15] | 0; for (let q = 0; q < 4; q++) { const f = ((pk >> (q * 4)) & 15) / 15, was = e.sec[q]; e.sec[q] = e.secM[q] * f; if (q && was > 0 && f <= 0 && e.alive && e.net) sectionLost(e, q); } } if (fin(r[16]) && e.spM) { const v = clamp(r[16], 0, 1) * e.spM; if (v < e.sp - 1) e.spHit = 1; e.sp = v; }
        const ci = (r[1] >> 2) & 3; if (e.kind === 'mech' && ci !== e.ci) { e.ci = ci; e.C = MECH_CLS[ci]; setLoadout(e, null); }
        if ((fl & 1) && !e.alive && G.t - (e.diedAt || -9) > .8) { e.alive = true; e.x = e.net.x; e.y = e.net.y; e.z = e.net.z; } else if (!(fl & 1) && e.alive && G.t - (e.bornAt || 0) > 1) { e.alive = false; e.diedAt = G.t; }
      }
      break;
    }
    case 'who': if (Array.isArray(m.l)) for (const r of m.l.slice(0, 16)) { if (!Array.isArray(r)) continue; const e = G.byId.get(String(r[0]).slice(0, 8)); if (e && !e.local && e.own === from && typeof r[1] === 'string') { e.name = r[1].replace(/[^A-Za-z0-9 _\-]/g, '').slice(0, 10).toUpperCase() || 'PILOT'; if (Array.isArray(r[2]) && e.kind === 'mech' && String(r[2]) !== String(e.lo)) setLoadout(e, r[2].slice(0, 5)); const tm = r[3] | 0; if (tm >= 0 && tm <= 2 && tm !== e.team) { e.team = tm; e.tint = tintOf(e); } } } break;
    case 'f': { const e = G.byId.get(m.id); if (G.started && e && !e.local && e.own === from && typeof m.w === 'string' && WPN[m.w] && Array.isArray(m.o) && Array.isArray(m.d) && m.o.concat(m.d).every(fin) && (!m.a || (Array.isArray(m.a) && m.a.every(fin)))) spawnFire(m, false); break; }
    case 'hit': { const e = G.byId.get(m.to), by = typeof m.by === 'string' ? m.by.slice(0, 8) : null, b = by && G.byId.get(by); if (G.started && e && e.local && fin(m.d) && !(b && b !== e && !foes(e, b))) applyDamage(e, clamp(m.d, 0, 320), by, clamp(m.l | 0, 0, 4), clamp(m.h | 0, 0, 8)); break; }
    case 'die': { const e = G.byId.get(m.id); if (G.started && e && !e.local && e.own === from) onDie({ id: m.id, by: typeof m.by === 'string' ? m.by : null }); break; }
    case 'take': if (NET.host && G.started) { const c = G.crates[m.k | 0], e = G.byId.get(m.id); if (c && c.on && e && e.own === from && dist2(e.x, e.z, c.x, c.z) < 60) { const ev = { t: 'pk', k: c.id, id: e.id }; onCrate(ev); NET.send(ev); } } break;
    case 'tree': if (G.started && fin(m.k) && fin(m.i) && fin(m.a) && m.k >= 0 && m.k < MW.NC * MW.NC && m.i >= 0 && m.i < 400) mwFell(m.k | 0, m.i | 0, m.a); break;
    case 'ams': if (G.started && fin(m.sid) && typeof m.o === 'string') onAms(m); break;
    case 'gs': if (from === 'h' && G.started) onState(m); break;
    case 'pk': if (from === 'h' && G.started) onCrate(m); break;
    case 'end': if (from === 'h' && G.started && !G.over) onEnd(m); break;
    case 'new': if (from === 'h' && G.started) newMatch(); break;
    case 'bye': if (NET.teams) delete NET.teams[from]; for (const e of G.ents.slice()) if (e.own === from && !e.local) { if (e.kind === 'mech' && e.id[0] === 'p') G.feed.push({ a: e.name, b: 'LEFT', t: G.t, plain: 1 }); removeEnt(e); } if (NET.host && G.mode === 'duel') for (const e of G.ents) if (e.bot && e.dead > 1e8) e.dead = 2; if (from === 'h') { NET.status = 'THE HOST LEFT'; setBanner('THE HOST LEFT', 5); } break;
  }
}
function netTick(dt) {
  if (!NET.on) return;
  if (!NET.host && !NET.joined) { NET.hiT -= dt; if (NET.hiT <= 0) { NET.hiT = 1; NET.send({ t: 'hi' }); } return; }
  if (!G.started) return;
  NET.acc += dt; if (NET.acc < 1 / 12) return; NET.acc = 0;
  const rows = [], r2 = x => Math.round(x * 100) / 100;
  for (const e of G.ents) { if (!e.local) continue; if (e.kind !== 'mech' && !e.alive && G.t - (e.diedAt || 0) > 2 && (G.t * 12 | 0) % 12) continue; rows.push([e.id, NET_KIND.indexOf(e.kind) | (e.ci << 2), r2(e.x), r2(e.y), r2(e.z), r2(e.yaw), r2(e.tw), r2(e.pitch), r2(e.vx), r2(e.vz), Math.round(e.hp), Math.round(e.heat), (e.alive ? 1 : 0) | (e.air ? 2 : 0) | (e.jetOn > .5 ? 4 : 0) | (e.shield > 0 ? 8 : 0) | (e.boost > 0 ? 16 : 0), e.kills, e.deaths, e.kind === 'mech' ? [0, 1, 2, 3].reduce((a, q) => a | (Math.max(e.sec[q] > 0 ? 1 : 0, Math.round(sat(e.sec[q] / e.secM[q]) * 15)) << (q * 4)), 0) : 0, e.spM ? +(e.sp / e.spM).toFixed(2) : 0]); }
  NET.send({ t: 's', e: rows });
  NET.whoT -= 1; if (NET.whoT <= 0) { NET.whoT = 18; NET.send({ t: 'who', l: G.ents.filter(e => e.local && e.kind === 'mech').map(e => [e.id, e.name, e.lo, e.team]) }); if (NET.host) syncState(); }
  for (const e of G.ents.slice()) if (!e.local && e.id[0] === 'p' && e.net && G.t - e.net.at > 8) removeEnt(e);
}
