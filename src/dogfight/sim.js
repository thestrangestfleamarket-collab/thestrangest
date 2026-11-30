// SPACE ACES' whole fight with no screen or network: ships that fly like aircraft in open space, their guns and bolts, shields and hulls, the computer's pilots, two wings and the score. Metres and seconds; a ship's nose is its +Z, its top +Y
export const ARENA = 420, WIN = 25, WING = 4, NAMES = ['fighter', 'frigate', 'cruiser'];
// each class: its length, what it takes, how it flies (top speed, pick-up, turn rates) and its gun (shots a second, what one does, how fast and far it flies, from how many muzzles)
export const CLASS = {
  fighter: { name: 'FIGHTER', len: 12, r: 5, hull: 100, shield: 60, speed: 64, accel: 2.6, pitch: 2.1, yaw: 1.2, roll: 3.4, gun: { rate: 7, dmg: 9, speed: 320, ttl: 1.25, n: 2 }, say: 'Fast, with a light shield.' },
  frigate: { name: 'FRIGATE', len: 22, r: 9, hull: 260, shield: 120, speed: 46, accel: 1.7, pitch: 1.25, yaw: 0.8, roll: 1.9, gun: { rate: 2.4, dmg: 32, speed: 260, ttl: 1.7, n: 1 }, say: 'Tough, with a good shield.' },
  cruiser: { name: 'GUNSHIP', len: 34, r: 14, hull: 520, shield: 300, speed: 31, accel: 1.1, pitch: 0.8, yaw: 0.5, roll: 1.05, gun: { rate: 0.95, dmg: 115, speed: 210, ttl: 2.3, n: 1 }, say: 'Slow and heavy, with a big shield.' },
};
// what a pilot picks (A and B, a stick flicked, the wheel); the computer's pilots keep their class's gun. cone: how wide the shots spread; home: how hard a missile turns onto its mark
export const WEAPONS = [
  { name: 'BLASTER', rate: 6, dmg: 11, speed: 330, ttl: 1.3, n: 2, cone: 0, snd: 'gun' },
  { name: 'SCATTER', rate: 1.6, dmg: 9, speed: 290, ttl: 0.85, n: 7, cone: 0.11, snd: 'gun2' },
  { name: 'RAPID', rate: 15, dmg: 4, speed: 420, ttl: 1, n: 1, cone: 0.02, snd: 'gun' },
  { name: 'CANNON', rate: 0.9, dmg: 80, speed: 230, ttl: 2.2, n: 1, cone: 0, snd: 'cannon' },
  { name: 'MISSILE', rate: 0.6, dmg: 60, speed: 150, ttl: 4.5, n: 1, cone: 0, home: 2.4, snd: 'cannon' },
];
export const HIT = 2;   // a ship is struck a little wider than its hull: on the field it is drawn larger than life
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, hyp = Math.hypot;
export const rot = (q, v, o = [0, 0, 0]) => { const [x, y, z, w] = q, [a, b, c] = v, ix = w * a + y * c - z * b, iy = w * b + z * a - x * c, iz = w * c + x * b - y * a, iw = -x * a - y * b - z * c; o[0] = ix * w - iw * x - iy * z + iz * y; o[1] = iy * w - iw * y - iz * x + ix * z; o[2] = iz * w - iw * z - ix * y + iy * x; return o; };
const mul = (a, b, o) => { const [ax, ay, az, aw] = a, [bx, by, bz, bw] = b; o[0] = aw * bx + ax * bw + ay * bz - az * by; o[1] = aw * by - ax * bz + ay * bw + az * bx; o[2] = aw * bz + ax * by - ay * bx + az * bw; o[3] = aw * bw - ax * bx - ay * by - az * bz; return o; };
const norm = q => { const l = hyp(q[0], q[1], q[2], q[3]) || 1; q[0] /= l; q[1] /= l; q[2] /= l; q[3] /= l; return q; }, inv = (q, v) => rot([-q[0], -q[1], -q[2], q[3]], v);
// the turn that carries +Z onto d
export const look = d => { const l = hyp(d[0], d[1], d[2]) || 1, x = d[0] / l, y = d[1] / l, z = d[2] / l; if (z < -0.9999) return [0, 1, 0, 0]; return norm([-y, x, 0, 1 + z]); };
const toward = (q, t, k) => { const sg = q[0] * t[0] + q[1] * t[1] + q[2] * t[2] + q[3] * t[3] < 0 ? -1 : 1; for (let i = 0; i < 4; i++) q[i] += (t[i] * sg - q[i]) * k; norm(q); };
function rng(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }

export class Fight {
  constructor(o = {}) {
    this.rnd = rng(o.seed || 7); this.ships = []; this.bolts = []; this.ev = []; this.score = [0, 0]; this.over = -1; this.overT = 0; this.nid = 1; this.t = 0;
    this.rocks = []; for (let i = 0; i < 16; i++) { const a = this.rnd() * 6.283, d = 50 + this.rnd() * 160, r = 10 + this.rnd() * 26; this.rocks.push({ p: [Math.cos(a) * d * 1.5, (this.rnd() - 0.5) * 220, Math.sin(a) * d], r, k: i % 3 }); }   // rocks in the middle, clear of where the wings come in
    if (o.bots !== false) for (let t = 0; t < 2; t++) for (let i = 0; i < WING; i++) this.add(t, NAMES[i === 3 ? 1 : 0], null);
  }
  emit(t, d) { this.ev.push({ t, ...d }); }
  add(team, cls, owner) { const s = { id: this.nid++, team, cls, next: cls, owner, remote: false, p: [0, 0, 0], q: [0, 0, 0, 1], v: [0, 0, 0], thr: 0.7, in: { pitch: 0, yaw: 0, roll: 0, thr: 0, fire: false, boost: false, goal: null, aim: null, w: 0, assist: 0.97 }, hp: 1, sh: 0, shT: 0, alive: true, dead: 0, cool: 0, kills: 0, deaths: 0, n: 0, ai: { tgt: -1, evade: 0, ex: 0, ey: 0, err: [0, 0, 0], think: 0 } }; this.ships.push(s); this.spawn(s); return s; }
  // a pilot joins a wing: they take a computer's place on the side with fewer people
  join(owner, cls) { const hum = t => this.ships.filter(s => s.team === t && s.owner != null).length, team = hum(0) <= hum(1) ? 0 : 1, bot = this.ships.find(s => s.team === team && s.owner == null); if (bot) this.ships.splice(this.ships.indexOf(bot), 1); return this.add(team, cls, owner); }
  leave(owner) { const s = this.ships.find(q => q.owner === owner); if (s) { s.owner = null; s.remote = false; } }
  of(owner) { return this.ships.find(s => s.owner === owner); }
  spawn(s) { const C = CLASS[s.cls = s.next], side = s.team ? 1 : -1, a = (this.rnd() - 0.5) * 1.4; s.p = [Math.sin(a) * 150, (this.rnd() - 0.5) * 120, side * (ARENA * 0.62 + this.rnd() * 40)]; s.q = look([-s.p[0] * 0.3, -s.p[1] * 0.3, -s.p[2]]); s.thr = 0.7; s.v = rot(s.q, [0, 0, C.speed * 0.7]); s.hp = C.hull; s.sh = C.shield; s.alive = true; s.dead = 0; s.cool = 0.5; s.n++; s.ai.evade = 0; s.safe = 3; }   // three seconds nothing can hurt a ship just come in
  fwd(s, o) { return rot(s.q, [0, 0, 1], o); }
  // a pilot's ship goes straight to where their hand or mouse puts it (goal), as fast as its class can, its nose turned the way they point (aim, or where it is going)
  fly(s, dt) { const C = CLASS[s.cls], I = s.in;
    if (I.goal) { const g = I.goal, gl = hyp(g[0], g[1], g[2]), lim = gl > ARENA * 0.95 ? ARENA * 0.95 / gl : 1, top = C.speed * 4 * (I.boost ? 1.5 : 1), k = Math.min(1, 10 * dt); let w = [(g[0] * lim - s.p[0]) * 5, (g[1] * lim - s.p[1]) * 5, (g[2] * lim - s.p[2]) * 5]; const m = hyp(w[0], w[1], w[2]); if (m > top) w = w.map(v => v * top / m);
      for (let i = 0; i < 3; i++) { s.v[i] += (w[i] - s.v[i]) * k; s.p[i] += s.v[i] * dt; } const sp = hyp(s.v[0], s.v[1], s.v[2]); s.thr = clamp(sp / (C.speed * 4), 0.15, 1);
      const want = I.aim || (sp > 12 ? look(s.v) : null); if (want) toward(s.q, want, Math.min(1, 14 * dt)); return; }
    const slow = 1 - 0.35 * s.thr; mul(s.q, [Math.sin(-clamp(I.pitch, -1, 1) * C.pitch * slow * dt / 2), 0, 0, Math.cos(clamp(I.pitch, -1, 1) * C.pitch * slow * dt / 2)], s.q); mul(s.q, [0, Math.sin(-clamp(I.yaw, -1, 1) * C.yaw * dt / 2), 0, Math.cos(clamp(I.yaw, -1, 1) * C.yaw * dt / 2)], s.q); mul(s.q, [0, 0, Math.sin(clamp(I.roll, -1, 1) * C.roll * dt / 2), Math.cos(clamp(I.roll, -1, 1) * C.roll * dt / 2)], s.q); norm(s.q);
    s.thr = clamp(s.thr + clamp(I.thr, -1, 1) * 0.7 * dt, 0.15, 1); const f = this.fwd(s), sp = C.speed * s.thr * (I.boost ? 1.45 : 1), k = Math.min(1, C.accel * dt); for (let i = 0; i < 3; i++) { s.v[i] += (f[i] * sp - s.v[i]) * k; s.p[i] += s.v[i] * dt; } }
  // the computer's pilot: turn onto where the nearest enemy will be, fire when the nose is on it, break off when too close or hit, keep clear of rocks and the edge
  think(s, dt) { const C = CLASS[s.cls], A = s.ai, I = s.in; I.boost = false; I.fire = false; A.think -= dt;
    if (A.think <= 0) { A.think = 0.35 + this.rnd() * 0.3; let best = null, bd = 1e9; for (const e of this.ships) { if (e.team === s.team || !e.alive) continue; const d = hyp(e.p[0] - s.p[0], e.p[1] - s.p[1], e.p[2] - s.p[2]) * (e.id === A.tgt ? 0.75 : 1); if (d < bd) { bd = d; best = e; } } A.tgt = best ? best.id : -1; A.err = [(this.rnd() - 0.5) * 14, (this.rnd() - 0.5) * 14, (this.rnd() - 0.5) * 14]; }
    let aim = null, tgt = this.ships.find(e => e.id === A.tgt && e.alive), dist = 0;
    if (tgt) { dist = hyp(tgt.p[0] - s.p[0], tgt.p[1] - s.p[1], tgt.p[2] - s.p[2]); const T = dist / C.gun.speed; aim = [tgt.p[0] + tgt.v[0] * T + A.err[0] - s.p[0], tgt.p[1] + tgt.v[1] * T + A.err[1] - s.p[1], tgt.p[2] + tgt.v[2] * T + A.err[2] - s.p[2]]; if (dist < C.r + CLASS[tgt.cls].r + 30 && A.evade <= 0) { A.evade = 1.1 + this.rnd(); A.ex = this.rnd() - 0.5; A.ey = this.rnd() - 0.5; } }
    const out = hyp(s.p[0], s.p[1], s.p[2]); if (out > ARENA * 0.86 || !aim) aim = [-s.p[0], -s.p[1], -s.p[2]];
    else { const f = this.fwd(s); for (const r of this.rocks) { const dx = r.p[0] - s.p[0], dy = r.p[1] - s.p[1], dz = r.p[2] - s.p[2], along = dx * f[0] + dy * f[1] + dz * f[2]; if (along < 0 || along > 90 + r.r) continue; const off = hyp(dx - f[0] * along, dy - f[1] * along, dz - f[2] * along); if (off < r.r + C.r + 12) { aim = [f[0] * 40 - dx, f[1] * 40 - dy, f[2] * 40 - dz]; tgt = null; break; } } }
    const l = inv(s.q, aim), m = hyp(l[0], l[1], l[2]) || 1; let yx = -l[0] / m, py = l[1] / m; if (l[2] < 0) { const h = hyp(yx, py) || 1; yx /= h; py /= h; }
    if (A.evade > 0) { A.evade -= dt; I.yaw = A.ex * 2; I.pitch = A.ey * 2 + 0.6; I.roll = A.ex * 2; I.thr = 1; I.boost = true; return; }
    I.yaw = clamp(yx * 3.5, -1, 1); I.pitch = clamp(py * 3.5, -1, 1); I.roll = clamp(yx * 2 - 0, -1, 1) * 0.6; I.thr = dist && dist < 110 ? -0.5 : 1;
    if (tgt && l[2] > 0 && hyp(l[0], l[1]) / m < 0.035 + CLASS[tgt.cls].r / Math.max(dist, 1) * 0.6 && dist < C.gun.speed * C.gun.ttl * 0.85) I.fire = true; }
  // the enemy nearest the nose within a cone (cos of its half angle), for a pilot's aim and a missile's mark
  mark(s, cosA) { const f = this.fwd(s); let best = null, bd = cosA; for (const e of this.ships) { if (e.team === s.team || !e.alive) continue; const dx = e.p[0] - s.p[0], dy = e.p[1] - s.p[1], dz = e.p[2] - s.p[2], d = hyp(dx, dy, dz) || 1, a = (dx * f[0] + dy * f[1] + dz * f[2]) / d; if (a > bd) { bd = a; best = e; } } return best; }
  shoot(s) { const C = CLASS[s.cls], P = s.owner != null ? WEAPONS[s.in.w | 0] || WEAPONS[0] : null, G = P || C.gun; s.cool = 1 / G.rate; let f = this.fwd(s);
    const t = P ? this.mark(s, P.home ? 0.5 : s.in.assist || 0.97) : null;   // a pilot's shot is helped onto a ship close to the nose, led to where it will be
    if (t && !P.home) { const d = hyp(t.p[0] - s.p[0], t.p[1] - s.p[1], t.p[2] - s.p[2]), T = d / G.speed, a = [t.p[0] + t.v[0] * T - s.p[0], t.p[1] + t.v[1] * T - s.p[1], t.p[2] + t.v[2] * T - s.p[2]], l = hyp(a[0], a[1], a[2]) || 1; f = a.map(v => v / l); }
    const up = rot(s.q, [0, 1, 0]), rt = rot(s.q, [1, 0, 0]);
    for (let i = 0; i < G.n; i++) { const side = G.n > 1 ? (i / (G.n - 1) - 0.5) * C.len * 0.44 : 0, o = rot(s.q, [side, -C.len * 0.03, C.len * 0.45]), c = G.cone || 0, sa = c ? (G.n > 1 ? (i / (G.n - 1) - 0.5) * 2 * c : 0) : 0, sb = c ? (this.rnd() - 0.5) * c : 0, d = [f[0] + rt[0] * sa + up[0] * sb, f[1] + rt[1] * sa + up[1] * sb, f[2] + rt[2] * sa + up[2] * sb], dl = hyp(d[0], d[1], d[2]);
      const b = { p: [s.p[0] + o[0], s.p[1] + o[1], s.p[2] + o[2]], v: [d[0] / dl * G.speed + s.v[0] * 0.5, d[1] / dl * G.speed + s.v[1] * 0.5, d[2] / dl * G.speed + s.v[2] * 0.5], t: G.ttl, team: s.team, by: s.id, dmg: G.dmg, k: NAMES.indexOf(s.cls), w: P ? s.in.w | 0 : -1, home: P && P.home ? P.home : 0, tg: P && P.home && t ? t.id : -1 };
      this.bolts.push(b); this.emit('fire', { id: s.id, p: b.p.map(v => Math.round(v * 10) / 10), v: b.v.map(v => Math.round(v)), k: b.k, w: b.w, tg: b.tg, team: s.team }); } }
  // a missile turns onto its mark while it flies
  steer(b, dt) { if (!b.home || b.tg < 0) return; const t = this.ships.find(q => q.id === b.tg && q.alive); if (!t) return; const sp = hyp(b.v[0], b.v[1], b.v[2]), dx = t.p[0] - b.p[0], dy = t.p[1] - b.p[1], dz = t.p[2] - b.p[2], d = hyp(dx, dy, dz) || 1, k = Math.min(1, b.home * dt);
    for (let i = 0; i < 3; i++) b.v[i] += ([dx, dy, dz][i] / d * sp - b.v[i]) * k; const n = hyp(b.v[0], b.v[1], b.v[2]) || 1; for (let i = 0; i < 3; i++) b.v[i] *= sp / n; }
  hurt(s, dmg, by) { if (!s.alive || s.safe > 0) return; s.shT = 3; const a = Math.min(s.sh, dmg); s.sh -= a; s.hp -= dmg - a; this.emit('hit', { id: s.id, p: s.p.map(Math.round), sh: a > 0 ? 1 : 0 }); if (s.owner == null && s.ai.evade <= 0 && this.rnd() < 0.5) { s.ai.evade = 0.9; s.ai.ex = this.rnd() - 0.5; s.ai.ey = this.rnd() - 0.5; }
    if (s.hp <= 0) { s.alive = false; s.dead = 4; s.deaths++; const k = this.ships.find(q => q.id === by); if (k && k.team !== s.team) { k.kills++; this.score[k.team]++; } this.emit('boom', { id: s.id, by, p: s.p.map(Math.round), k: NAMES.indexOf(s.cls) }); if (this.over < 0 && Math.max(...this.score) >= WIN) { this.over = this.score[0] >= WIN ? 0 : 1; this.overT = 8; this.emit('over', { team: this.over }); } } }
  step(dt) { this.t += dt;
    if (this.over >= 0) { this.overT -= dt; if (this.overT <= 0) { this.over = -1; this.score = [0, 0]; this.bolts.length = 0; for (const s of this.ships) { s.kills = s.deaths = 0; this.spawn(s); } this.emit('start', {}); } }
    for (const s of this.ships) { if (!s.alive) { s.dead -= dt; if (s.dead <= 0 && this.over < 0) { this.spawn(s); this.emit('spawn', { id: s.id }); } continue; } const C = CLASS[s.cls];
      if (s.owner == null) this.think(s, dt); if (!s.remote) this.fly(s, dt); else for (let i = 0; i < 3; i++) s.p[i] += s.v[i] * dt;
      if (s.safe > 0) s.safe -= dt; s.cool -= dt; if (s.in.fire && s.cool <= 0 && this.over < 0) { s.safe = 0; this.shoot(s); } if (s.shT > 0) s.shT -= dt; else if (s.sh < C.shield) s.sh = Math.min(C.shield, s.sh + C.shield * 0.08 * dt);   // the shield comes back slowly once nothing has hit for three seconds
      const d = hyp(s.p[0], s.p[1], s.p[2]); if (d > ARENA && !s.remote) { const k = (d - ARENA) / d; for (let i = 0; i < 3; i++) { s.p[i] -= s.p[i] * k; s.v[i] -= s.p[i] / d * 30 * dt; } }   // the edge of the fight pushes back
      for (const r of this.rocks) { const dx = s.p[0] - r.p[0], dy = s.p[1] - r.p[1], dz = s.p[2] - r.p[2], q = hyp(dx, dy, dz), R = r.r + C.r * 0.7; if (q < R && q > 1e-3) { const n = [dx / q, dy / q, dz / q], vn = s.v[0] * n[0] + s.v[1] * n[1] + s.v[2] * n[2]; if (!s.remote) for (let i = 0; i < 3; i++) { s.p[i] = r.p[i] + n[i] * R; if (vn < 0) s.v[i] -= 1.6 * vn * n[i]; } if (vn < -6) this.hurt(s, -vn * 1.6, -1); } } }
    for (let i = this.bolts.length - 1; i >= 0; i--) { const b = this.bolts[i]; b.t -= dt; this.steer(b, dt); const ax = b.p[0], ay = b.p[1], az = b.p[2], sx = b.v[0] * dt, sy = b.v[1] * dt, sz = b.v[2] * dt, L2 = sx * sx + sy * sy + sz * sz; let hit = b.t <= 0;
      if (!hit) for (const s of this.ships) { if (!s.alive || s.team === b.team) continue; const dx = s.p[0] - ax, dy = s.p[1] - ay, dz = s.p[2] - az, u = clamp((dx * sx + dy * sy + dz * sz) / L2, 0, 1); if (hyp(dx - sx * u, dy - sy * u, dz - sz * u) < CLASS[s.cls].r * HIT) { this.hurt(s, b.dmg, b.by); hit = true; break; } }
      if (!hit) for (const r of this.rocks) if (hyp(r.p[0] - ax, r.p[1] - ay, r.p[2] - az) < r.r) { hit = true; break; }
      if (hit) { this.bolts[i] = this.bolts[this.bolts.length - 1]; this.bolts.pop(); } else { b.p[0] += sx; b.p[1] += sy; b.p[2] += sz; } } }
  // what a page that does not run the fight needs of it, and laying that over its own copy (its own ship it flies itself, unless it has just been set down somewhere new)
  snapshot(ev) { const r = v => Math.round(v * 100) / 100; return { sc: this.score, ov: this.over, S: this.ships.map(s => [s.id, s.team, NAMES.indexOf(s.cls), s.alive ? 1 : 0, Math.round(s.hp), Math.round(s.sh), s.kills, s.deaths, s.n, s.owner ?? -1, ...s.p.map(r), ...s.q.map(v => Math.round(v * 1000) / 1000), ...s.v.map(r), r(s.thr), r(s.dead)]), ev: ev || [] }; }
  read(m, me) { if (!m || !Array.isArray(m.S)) return; this.score = m.sc; this.over = m.ov; const seen = new Set();
    for (const a of m.S) { let s = this.ships.find(q => q.id === a[0]); if (!s) { s = this.add(a[1], NAMES[a[2]], null); s.id = a[0]; s.n = -1; } seen.add(s.id); const mine = a[9] === me, moved = s.n !== a[8]; s.team = a[1]; s.cls = NAMES[a[2]]; s.alive = !!a[3]; s.hp = a[4]; s.sh = a[5]; s.kills = a[6]; s.deaths = a[7]; s.n = a[8]; s.owner = a[9] < 0 ? null : a[9]; s.dead = a[21]; s.remote = !mine;
      if (!mine || moved) { s.p = a.slice(10, 13); s.q = a.slice(13, 17); s.v = a.slice(17, 20); s.thr = a[20]; } }
    this.ships = this.ships.filter(s => seen.has(s.id)); this.nid = Math.max(this.nid, ...this.ships.map(s => s.id + 1)); this.ev.push(...(m.ev || [])); }
  // a page that only follows: every ship drifts on between the fight's messages, its own it flies; bolts are for show
  drift(dt, me) { this.t += dt; for (const s of this.ships) { if (!s.alive) continue; if (s.owner === me && me != null) { this.fly(s, dt); s.cool -= dt; } else for (let i = 0; i < 3; i++) s.p[i] += s.v[i] * dt; } for (let i = this.bolts.length - 1; i >= 0; i--) { const b = this.bolts[i]; b.t -= dt; this.steer(b, dt); if (b.t <= 0) { this.bolts[i] = this.bolts[this.bolts.length - 1]; this.bolts.pop(); } else for (let k = 0; k < 3; k++) b.p[k] += b.v[k] * dt; } }
}
