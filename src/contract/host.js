// CONTRACT's match, run only on the hosting page: where everyone is, every shot judged against the harbour and the bodies, health, magazines, the breaker, the knockout, the clock and who has won
import * as THREE from 'three';
import { GAME, SWITCH, TARGET_SPAWNS, HITMAN_SPAWNS } from './config.js';
import { hitBody } from './people.js';

const r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000;
export const headY = (p) => (p.hp ? p.hp[1] : p.crouch ? 1.12 : 1.64);

export class HostGame {
  constructor(net, world, lobby) {
    this.net = net; this.world = world;
    this.time = GAME.duration; this.over = false; this.sendT = 0; this.lights = true;
    this.players = new Map();
    const ts = TARGET_SPAWNS[Math.floor(Math.random() * TARGET_SPAWNS.length)]; let hi = 0;
    for (const lp of lobby) {
      const s = lp.role === 'target' ? ts : HITMAN_SPAWNS[hi++ % HITMAN_SPAWNS.length];
      this.players.set(lp.id, { id: lp.id, name: lp.name, role: lp.role, av: lp.role === 'target' ? 0 : hi - 1, x: s.x, z: s.z, ry: s.ry, pitch: 0, spd: 0, run: 0, crouch: 0, light: 0,
        hp: null, gun: null, health: GAME.hp[lp.role], alive: true, stun: 0, cd: 0, ammo: GAME.mag, rl: 0, tdCd: 0 });
    }
    world.setLights(true);
  }
  startMsg() { return { t: 'start', duration: GAME.duration, players: [...this.players.values()].map((p) => ({ id: p.id, name: p.name, role: p.role, av: p.av, x: p.x, z: p.z, ry: p.ry })) }; }
  side(role) { return [...this.players.values()].filter((p) => p.role === role); }

  onMsg(from, m) {
    const p = this.players.get(from); if (!p) return;
    if (m.t === 'bye') { this.players.delete(from); if (!this.over) this.check(p.role === 'target' ? 'The target left the game.' : 'The hitmen left the game.'); return; }
    if (this.over || !p.alive) return;
    if (m.t === 'pose') {
      if (p.stun <= 0) { p.x = +m.x || 0; p.z = +m.z || 0; }
      p.ry = +m.ry || 0; p.pitch = +m.pitch || 0; p.spd = +m.spd || 0; p.run = m.run ? 1 : 0; p.crouch = m.crouch ? 1 : 0; p.light = m.light ? 1 : 0;
      if (Array.isArray(m.hp) && m.hp.length === 3) p.hp = m.hp.map(Number);
      if (Array.isArray(m.gun) && m.gun.length === 7) p.gun = m.gun.map(Number);
    } else if (m.t === 'shoot') this.shoot(p, m);
    else if (m.t === 'reload') { if (p.rl <= 0 && p.ammo < GAME.mag) p.rl = GAME.reload; }
    else if (m.t === 'use') this.use(p);
  }

  shoot(p, m) {
    if (p.stun > 0 || p.cd > 0 || p.rl > 0) return;
    if (p.ammo <= 0) { p.rl = GAME.reload; return; }
    p.cd = GAME.cooldown; p.ammo--;
    const o = new THREE.Vector3().fromArray(m.o), d = new THREE.Vector3().fromArray(m.d).normalize();
    const eye = p.hp ? new THREE.Vector3().fromArray(p.hp) : new THREE.Vector3(p.x, headY(p), p.z);
    if (o.distanceTo(eye) > 2.5) o.copy(eye); // a shot starts at the shooter
    let best = this.world.rayWalls(o, d, GAME.range), hit = null;
    for (const q of this.players.values()) {
      if (q === p || q.role === p.role || !q.alive) continue;
      const h = hitBody(o, d, best, { x: q.x, z: q.z, headY: headY(q) });
      if (h && h.t < best) { best = h.t; hit = { q, zone: h.zone }; }
    }
    const e = o.clone().addScaledVector(d, best);
    this.net.broadcast({ t: 'fx', o: m.o, e: [r2(e.x), r2(e.y), r2(e.z)], by: p.id, hit: hit ? hit.q.id : 0, zone: hit ? hit.zone : 0 });
    if (p.ammo <= 0) p.rl = GAME.reload;
    if (!hit) return;
    const q = hit.q, dmg = GAME.dmg[hit.zone];
    q.health = Math.max(0, q.health - dmg);
    this.net.sendTo(q.id, { t: 'hurt', from: [r2(o.x), r2(o.z)], dmg });
    if (q.health > 0) return;
    q.alive = false; q.light = 0;
    this.net.broadcast({ t: 'msg', text: `${p.name} took down ${q.name}${hit.zone === 'head' ? ' with a head shot' : ''}.`, color: q.role === 'target' ? '#ff6a50' : '#7dd8ff', big: true });
    this.check();
  }

  use(p) {
    if (p.stun > 0) return;
    if (Math.hypot(p.x - SWITCH.x, p.z - SWITCH.z) < GAME.use) {
      this.lights = !this.lights; this.world.setLights(this.lights);
      this.net.broadcast({ t: 'msg', text: this.lights ? 'The floodlights come back on.' : 'The floodlights go dark.', color: '#ffd27a' });
      return;
    }
    if (p.role !== 'target' || p.tdCd > 0) return;
    for (const h of this.side('hitman')) {
      if (!h.alive || h.stun > 0) continue;
      const dx = p.x - h.x, dz = p.z - h.z, d = Math.hypot(dx, dz);
      if (d > 1.7 || d < 1e-3 || Math.sin(h.ry) * dx / d + Math.cos(h.ry) * dz / d > 0.1) continue; // only from behind
      h.stun = GAME.stun; p.tdCd = GAME.takedownCd;
      this.net.sendTo(p.id, { t: 'msg', text: `You knocked ${h.name} down. Finish it or get away.`, color: '#7dff9a' });
      this.net.sendTo(h.id, { t: 'msg', text: 'Knocked down from behind!', color: '#ff6060', big: true });
      return;
    }
  }

  check(left) {
    const t = this.side('target')[0], hm = this.side('hitman');
    if (!t || !t.alive) return this.end('hitmen', left || 'The target is down.');
    if (!hm.length || hm.every((h) => !h.alive)) return this.end('target', left || 'Both hitmen are down.');
  }

  update(dt) {
    if (this.over) return;
    this.time -= dt;
    if (this.time <= 0) { this.time = 0; return this.end('target', 'The target held out until dawn.'); }
    for (const p of this.players.values()) {
      p.stun = Math.max(0, p.stun - dt); p.cd = Math.max(0, p.cd - dt); p.tdCd = Math.max(0, p.tdCd - dt);
      if (p.rl > 0) { p.rl -= dt; if (p.rl <= 0) { p.rl = 0; p.ammo = GAME.mag; } }
    }
    this.sendT += dt;
    if (this.sendT >= 1 / 20) { this.sendT = 0; this.sendState(); }
  }
  sendState() {
    this.net.broadcast({ t: 'state', time: r2(this.time), lights: this.lights ? 1 : 0, pl: [...this.players.values()].map((p) => ({
      id: p.id, x: r3(p.x), z: r3(p.z), ry: r3(p.ry), pitch: r3(p.pitch), spd: r2(p.spd), run: p.run, crouch: p.crouch, light: p.light, hp: p.hp, gun: p.gun,
      health: p.health, alive: p.alive, stun: r2(p.stun), ammo: p.ammo, rl: r2(p.rl), td: r2(p.tdCd) })) });
  }
  end(winner, reason) {
    if (this.over) return;
    this.over = true; this.sendState();
    this.net.broadcast({ t: 'end', winner, reason });
  }
}
