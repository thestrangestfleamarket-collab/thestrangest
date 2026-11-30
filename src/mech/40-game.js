// CINDERSTRIDE: the fight. Every machine is one entity; whoever owns it (you your own, the host the bots, sentries and tank drones) moves it
// and takes its damage, and tells the rest. A shot is flown by everyone but only its owner's copy hurts.
const G = {
  t: 0, phase: 'play', ents: [], byId: new Map(), me: null, shots: [], beams: [], feed: [], crates: [], hbars: [], speed: 1, paused: false,
  limit: 15, clock: 600, over: 0, winner: '', banner: '', bannerT: 0, bots: 5, started: false, focus: { x: 0, y: 0, z: 0 }, viewR: 50, far: 60,
};
const BOT_NAMES = ['VASK', 'ORRIN', 'MAELA', 'DRUUN', 'KETT', 'SOLENNE', 'BRAKK', 'IVO', 'THANE', 'NYX', 'HALDIR', 'QUILL'];
function mwSfx(name, x, z, gain = 1, p = 0) {
  if (!AU.ready) return;
  const dx = x - G.focus.x, dz = z - G.focus.z, d = Math.hypot(dx, dz); if (d > 90) return;
  const u = dx * Math.cos(CAM.yaw) - dz * Math.sin(CAM.yaw);
  AU.play(name, clamp(u / 30, -1, 1) * .75, gain * clamp(1.15 - d / 70, .12, 1), p);
}
function idHash(id) { let h = 7; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0; return Math.abs(h); }

function addEnt(o) {
  const old = G.byId.get(o.id); if (old) return old;
  const kind = o.kind || 'mech', ci = clamp(o.ci | 0, 0, 2), C = kind === 'mech' ? MECH_CLS[ci] : kind === 'tank' ? { s: 1, hp: 380, speed: 3.6, turn: 1.2, twist: 1.6, w1: 'tcan', r: 2.2, h: 2.4 } : { s: 1, hp: 200, speed: 0, turn: 0, twist: 2.4, w1: 'tgun', r: 1.3, h: 2.4 };
  const e = Object.assign({
    id: o.id, kind, ci, C, name: 'MECH', own: 'h', local: false, bot: false, tint: kind === 'mech' ? MECH_TINTS[idHash(o.id) % MECH_TINTS.length] : kind === 'tank' ? [.75, .7, .6] : null,
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, tw: 0, pitch: 0, ph: 0, mv: 0, air: false, hp: C.hp, heat: 0, shut: 0, fuel: 1, cd1: 0, cd2: 0, alive: true, dead: 0, kills: 0, deaths: 0, flash: 0, recoil: 0, jetOn: 0, lean: 0,
    side: 0, shield: 0, boost: 0, lastHit: -9, lastBy: null, seen: 0, in: { mx: 0, mz: 0, ax: 0, ay: 0, az: 1, f1: false, f2: false, jump: false }, net: null, ai: null, home: null,
  }, o, { C, ci, kind });
  G.ents.push(e); G.byId.set(e.id, e); return e;
}
function removeEnt(e) { const i = G.ents.indexOf(e); if (i >= 0) G.ents.splice(i, 1); G.byId.delete(e.id); }
function spawnPoint(e) {
  const pts = []; for (const p of WLD.pois) for (const s of p.spawns) pts.push(s);
  let best = pts[0], bs = -1e9;
  for (let k = 0; k < 14; k++) {
    const s = pts[Math.floor(rnd() * pts.length)]; let near = 1e9; for (const o of G.ents) if (o !== e && o.alive && o.kind === 'mech') near = Math.min(near, Math.hypot(o.x - s.x, o.z - s.z));
    const sc = Math.min(near, 130) - Math.abs(near - 90) * .25 + rnd() * 30; if (sc > bs) { bs = sc; best = s; }
  }
  return best;
}
function spawnEnt(e, at) {
  const s = at || (e.home ? e.home : spawnPoint(e));
  e.x = s.x + (at || e.home ? 0 : rr(-1, 1)); e.z = s.z + (at || e.home ? 0 : rr(-1, 1)); e.y = WLD.hWalk(e.x, e.z); e.vx = e.vy = e.vz = 0; e.hp = e.C.hp; e.heat = 0; e.shut = 0; e.fuel = 1; e.alive = true; e.dead = 0; e.air = false; e.shield = e.kind === 'mech' ? 2.5 : 0; e.boost = 0; e.cd1 = e.cd2 = .6;
  if (e.ai) { e.ai.path = null; e.ai.tgt = null; }
  if (e.kind === 'mech') { fxTimed(4, e.x, e.y + .1, e.z, 7, 7, .5, 1.6, 2.4, .8, .6, { ground: true }); mwSfx('buildDone', e.x, e.z, .6); }
}

// ---- moving a machine you own
function mechFree(e, x, z, st) {
  const g = mwGround(x, z), dep = MW.WL - g;
  if (dep > 1.25 * e.C.s && dep > MW.WL - mwGround(e.x, e.z) + .01 && e.y < MW.WL + .5) return false;
  if (g - e.y > Math.max(.16, 1.3 * st) + .04) return false;
  return true;
}
function simMech(e, dt) {
  const C = e.C, I = e.in, s = C.s;
  e.cd1 -= dt; e.cd2 -= dt; e.shield = Math.max(0, e.shield - dt); e.boost = Math.max(0, e.boost - dt);
  const g0 = mwGround(e.x, e.z), dep = MW.WL - g0, wet = dep > .1 && e.y < MW.WL - .05, lava = wet && WLD.bioAt(e.x, e.z) === 3;
  e.heat = Math.max(0, e.heat - (wet && !lava ? 28 : 13) * dt); if (lava) { e.heat = Math.min(120, e.heat + 34 * dt); applyDamage(e, 26 * dt, null); }
  if (e.shut > 0) e.shut -= dt; else if (e.heat >= 100) { e.shut = 2.6; mwSfx('beaconOut', e.x, e.z, .8); if (e === G.me) setBanner('HEAT SHUTDOWN', 1.6); }
  let mx = I.mx, mz = I.mz, ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; ml = 1; }
  let align = 0;
  if (ml > .05) { const want = Math.atan2(mx, mz), d = angDiff(e.yaw, want), stp = C.turn * dt * (e.air ? .5 : 1); e.yaw += clamp(d, -stp, stp); align = Math.max(0, Math.cos(angDiff(e.yaw, want))); }
  const sp = C.speed * (.42 + .58 * align) * (wet ? 1 - .45 * sat(dep / 1.1) : 1) * (e.shut > 0 ? .45 : 1), k = e.air ? 1.6 : 7;
  e.vx = damp(e.vx, mx * sp, k, dt); e.vz = damp(e.vz, mz * sp, k, dt);
  const dx = e.vx * dt, dz = e.vz * dt, st = Math.hypot(dx, dz);
  if (st > 1e-5) {
    if (mechFree(e, e.x + dx, e.z + dz, st)) { e.x += dx; e.z += dz; }
    else if (Math.abs(dx) > 1e-5 && mechFree(e, e.x + dx, e.z, Math.abs(dx))) { e.x += dx; e.vz *= .5; }
    else if (Math.abs(dz) > 1e-5 && mechFree(e, e.x, e.z + dz, Math.abs(dz))) { e.z += dz; e.vx *= .5; }
    else { e.vx *= .3; e.vz *= .3; e.blocked = (e.blocked || 0) + dt; }
  }
  for (const c of mwNear(e.x, e.z, C.r)) { if (e.y > c.y + c.h - .3) continue; const ox = e.x - c.x, oz = e.z - c.z, d = Math.hypot(ox, oz), m = c.r + C.r * .72; if (d < m && c.tree && Math.hypot(e.vx, e.vz) > 1.6) { fellTree(c, Math.atan2(-ox, -oz)); e.vx *= .82; e.vz *= .82; continue; } if (d < m && d > 1e-4) { e.x += ox / d * (m - d); e.z += oz / d * (m - d); e.blocked = (e.blocked || 0) + dt * .5; } }
  for (const o of G.ents) { if (o === e || !o.alive) continue; const ox = e.x - o.x, oz = e.z - o.z, d = Math.hypot(ox, oz), m = (C.r + o.C.r) * .8; if (d < m && d > 1e-4 && Math.abs(e.y - o.y) < o.C.h) { const p = (m - d) * (o.kind === 'mech' ? .5 : 1); e.x += ox / d * p; e.z += oz / d * p; } }
  const lim = WLD.W - 7; e.x = clamp(e.x, -lim, lim); e.z = clamp(e.z, -lim, lim);
  const g = mwGround(e.x, e.z);
  if (I.jump && e.fuel > 0 && e.shut <= 0) { e.vy = Math.min(e.vy + 50 * dt, 8.5 * C.jet); e.fuel -= dt / (1.5 * C.jet); e.heat += 8 * dt; e.jetOn = damp(e.jetOn, 1, 14, dt); if (!e.air) { e.air = true; e.y += .06; fxDust(e.x, e.y, e.z, 6, 1.4 * s, { speed: 3 }); } if (rnd() < dt * 40) fxPart(e.x + rr(-.5, .5), e.y + 1.6 * s, e.z + rr(-.5, .5), rr(-1, 1), rr(-6, -3), rr(-1, 1), rr(.2, .4), .12, .6, 1.3, 2.4, { drag: 1 }); }
  else e.jetOn = damp(e.jetOn, 0, 10, dt);
  if (e.air) {
    e.vy -= 22 * dt; e.y += e.vy * dt;
    if (e.y <= g) { if (e.vy < -7) { fxDust(e.x, g, e.z, 9, 1.6 * s, { speed: 3.4 }); mwSfx('bossStep', e.x, e.z, .9, s); if (e === G.me) FX.shake = Math.min(1, FX.shake + .3); } e.y = g; e.vy = 0; e.air = false; }
  } else { if (g < e.y - .75) { e.air = true; e.vy = 0; } else e.y = g; if (!I.jump) e.fuel = Math.min(1, e.fuel + dt * .3); }
  stepWalk(e, dt);
  const ay = Math.atan2(I.ax - e.x, I.az - e.z), dy = angDiff(e.tw, ay), ts = C.twist * dt; e.tw += clamp(dy, -ts, ts);
  const hd = Math.hypot(I.ax - e.x, I.az - e.z); e.pitch = damp(e.pitch, clamp(Math.atan2(I.ay - (e.y + 2.5 * s), Math.max(2, hd)), -.5, .55), 10, dt);
  if (e.shut <= 0) { if (I.f1 && e.cd1 <= 0) fireWeapon(e, C.w1, 1); if (I.f2 && e.cd2 <= 0 && C.w2) fireWeapon(e, C.w2, 2); }
  if (e.kind === 'mech' && G.t - e.lastHit > 3 && e.hp < C.hp) for (const p of WLD.pois) for (const q of p.pads) if (dist2(e.x, e.z, q.x, q.z) < 9) { e.hp = Math.min(C.hp, e.hp + C.hp * .16 * dt); if (rnd() < dt * 14) fxPart(e.x + rr(-1, 1), e.y + rr(.3, 3), e.z + rr(-1, 1), 0, rr(1, 2.5), 0, rr(.4, .8), .09, .4, 2.2, 1, { drag: .4 }); }
}
function stepWalk(e, dt) {
  const C = e.C, sp = Math.hypot(e.vx, e.vz), was = e.ph;
  e.mv = damp(e.mv, e.air ? 0 : sat(sp / (C.speed * .75)), 8, dt); e.lean = damp(e.lean, sat(sp / C.speed) * .25, 5, dt); e.flash = Math.max(0, e.flash - dt * 5); e.recoil = damp(e.recoil, 0, 9, dt);
  if (e.air || sp < .2) return;
  e.ph = (e.ph + sp * dt / (2.5 * C.s * Math.max(e.mv, .35))) % 1;
  if ((was < .6 && e.ph >= .6) || (was < .1 && e.ph >= .1) || e.ph < was && false) { if (e.seen > 0) { const sd = was < .3 ? -1 : 1, fx = e.x + Math.cos(e.yaw) * sd * .6 * C.s, fz = e.z - Math.sin(e.yaw) * sd * .6 * C.s; fxDust(fx, e.y, fz, 2, .7 * C.s, { speed: 1.2, a: .35 }); mwSfx('bossStep', e.x, e.z, .16 + .14 * C.s, .7 + C.s * .5); if (e === G.me) FX.shake = Math.min(.5, FX.shake + .04 * C.s); } }
}

// ---- weapons
const _mo = [0, 0, 0];
function muzzleOf(e, slot) {
  const s = e.C.s, sn = Math.sin(e.tw), cs = Math.cos(e.tw);
  if (e.kind !== 'mech') { const f = e.kind === 'tank' ? 3.4 : 1.7; _mo[0] = e.x + sn * f; _mo[1] = e.y + 1.75; _mo[2] = e.z + cs * f; return _mo; }
  if (slot === 2) { _mo[0] = e.x - sn * .1 * s; _mo[1] = e.y + (e.ci === 0 ? 3.4 : e.ci === 1 ? 3.9 : 4.2) * s; _mo[2] = e.z - cs * .1 * s; return _mo; }
  e.side ^= 1; const sd = (e.side ? 1 : -1) * (e.ci === 0 ? .72 : e.ci === 1 ? 1.05 : 1.34) * s, f = 1.7 * s, h = (e.ci === 0 ? 2.75 : e.ci === 1 ? 3.0 : 3.1) * s;
  _mo[0] = e.x + cs * sd + sn * f; _mo[1] = e.y + h; _mo[2] = e.z - sn * sd + cs * f; return _mo;
}
function fireWeapon(e, wk, slot) {
  const W = WPN[wk], I = e.in, o = muzzleOf(e, slot);
  if (slot === 1) e.cd1 = W.cd; else e.cd2 = W.cd; e.heat += W.heat; e.recoil = W.big ? 1 : .35;
  const hd = Math.max(1, Math.hypot(I.ax - o[0], I.az - o[2])), p = clamp(Math.atan2(I.ay - o[1], hd), -.6, .6), cp = Math.cos(p);
  let tg = null;
  if (W.kind === 'missile') { let bd = 9 * 9; for (const q of G.ents) { if (q === e || !q.alive) continue; const d = dist2(q.x, q.z, I.ax, I.az); if (d < bd) { bd = d; tg = q.id; } } }
  const ev = { t: 'f', id: e.id, w: wk, o: [+o[0].toFixed(2), +o[1].toFixed(2), +o[2].toFixed(2)], d: [+(Math.sin(e.tw) * cp).toFixed(3), +Math.sin(p).toFixed(3), +(Math.cos(e.tw) * cp).toFixed(3)], a: [+I.ax.toFixed(1), +I.ay.toFixed(1), +I.az.toFixed(1)], tg, sd: Math.floor(rnd() * 1e6), b: e.boost > 0 ? 1 : 0 };
  spawnFire(ev, true); NET.send(ev);
}
function spawnFire(ev, real) {
  const W = WPN[ev.w], e = G.byId.get(ev.id); if (!W || !Array.isArray(ev.o) || !Array.isArray(ev.d)) return;
  const [ox, oy, oz] = ev.o, [dx, dy, dz] = ev.d, rng = makeRng(ev.sd | 0), k = ev.b ? 1.6 : 1, near = dist2(ox, oz, G.focus.x, G.focus.z) < G.far * G.far;
  if (e) e.recoil = W.big ? 1 : .35;
  if (W.kind === 'beam') {
    const hit = traceRay(ox, oy, oz, dx, dy, dz, W.range, ev.id);
    G.beams.push({ a: [ox, oy, oz], b: [hit.x, hit.y, hit.z], life: .09, max: .09, col: W.col });
    if (near) { fxTimed(5, ox, oy, oz, 1.2, 1.2, W.col[0], W.col[1], W.col[2], .8, .07); if (hit.hit) { fxSparks(hit.x, hit.y, hit.z, 4, 5, W.col[0] * 2, W.col[1] * 2, W.col[2] * 2, { size: .06 }); fxTimed(0, hit.x, hit.y, hit.z, 1.4, 1.4, W.col[0], W.col[1], W.col[2], .9, .1); } mwSfx('zap', ox, oz, .34, 1.5); }
    if (real && hit.ent) hurt(hit.ent, W.dmg * k, ev.id);
    return;
  }
  if (W.kind === 'shell') {
    const sx = (rng() - .5) * 2 * W.spread, sy = (rng() - .5) * W.spread, vx = dx + dz * sx, vy = dy + sy, vz = dz - dx * sx, l = Math.hypot(vx, vy, vz);
    G.shots.push({ k: 'shell', W, own: ev.id, real, x: ox, y: oy, z: oz, vx: vx / l * W.speed, vy: vy / l * W.speed, vz: vz / l * W.speed, life: W.range / W.speed, grav: 0, dmg: W.dmg * k, t: 0 });
    if (near) { fxTimed(5, ox, oy, oz, W.big ? 3.4 : 1.7, W.big ? 3.4 : 1.7, W.col[0], W.col[1], W.col[2], 1, .07); if (W.big) { lightFlash(ox, oy, oz, 0xffc070, 160, .15, 14); fxDust(ox, oy - .2, oz, 3, .7, { speed: 2 }); } mwSfx(W.snd, ox, oz, W.big ? .8 : .3, W.big ? .8 : 1.7); }
    return;
  }
  if (W.kind === 'missile') {
    for (let i = 0; i < W.n; i++) { const a = (i - (W.n - 1) / 2) * .16, up = W.loft ? .9 : .28; let vx = dx + dz * a, vy = dy + up + rng() * .1, vz = dz - dx * a; const l = Math.hypot(vx, vy, vz); G.shots.push({ k: 'missile', W, own: ev.id, real, x: ox + dz * a * 2, y: oy, z: oz - dx * a * 2, vx: vx / l * W.speed * .6, vy: vy / l * W.speed * .6, vz: vz / l * W.speed * .6, life: 4.2, delay: i * .09, tg: ev.tg, a: ev.a, dmg: W.dmg * k, t: 0, sm: 0 }); }
    if (near) mwSfx('bow', ox, oz, .7, .6); return;
  }
  if (W.kind === 'lob' && Array.isArray(ev.a)) {
    const tx = ev.a[0] - ox, tz = ev.a[2] - oz, d = clamp(Math.hypot(tx, tz), 6, W.range), gr = 20, th = 1.0, drop = oy - (ev.a[1] || 0);
    const v = Math.sqrt(gr * d * d / (2 * Math.cos(th) * Math.cos(th) * Math.max(1, d * Math.tan(th) + drop))), hx = tx / (Math.hypot(tx, tz) || 1), hz = tz / (Math.hypot(tx, tz) || 1);
    G.shots.push({ k: 'lob', W, own: ev.id, real, x: ox, y: oy, z: oz, vx: hx * v * Math.cos(th), vy: v * Math.sin(th), vz: hz * v * Math.cos(th), life: 7, grav: gr, dmg: W.dmg * k, t: 0, sm: 0 });
    if (near) { fxTimed(5, ox, oy, oz, 3, 3, 2.6, 1.6, .6, 1, .09); fxDust(ox, oy, oz, 5, 1, { speed: 2.4 }); mwSfx('cannon', ox, oz, .9, .5); }
  }
}
// a point in something solid? returns the entity, true for the land or a prop, or null
function solidAt(x, y, z, skip) {
  for (const e of G.ents) { if (!e.alive || e.id === skip) continue; const r = e.C.r * .85; if (Math.abs(x - e.x) < r && Math.abs(z - e.z) < r && y > e.y - .2 && y < e.y + e.C.h && dist2(x, z, e.x, e.z) < r * r) return e; }
  if (y < mwGround(x, z)) return true;
  for (const c of mwNear(x, z, .2)) if (y < c.y + c.h && dist2(x, z, c.x, c.z) < c.r * c.r) return true;
  return null;
}
const _tr = { x: 0, y: 0, z: 0, hit: false, ent: null };
function traceRay(ox, oy, oz, dx, dy, dz, range, skip) {
  _tr.hit = false; _tr.ent = null;
  for (let d = .5; d <= range; d += .55) { const x = ox + dx * d, y = oy + dy * d, z = oz + dz * d, s = solidAt(x, y, z, skip); if (s) { _tr.x = x; _tr.y = y; _tr.z = z; _tr.hit = true; _tr.ent = s === true ? null : s; return _tr; } }
  _tr.x = ox + dx * range; _tr.y = oy + dy * range; _tr.z = oz + dz * range; return _tr;
}
function blast(s, x, y, z, direct) {
  const W = s.W, sp = W.splash || 0, near = dist2(x, z, G.focus.x, G.focus.z) < G.far * G.far;
  if (near) {
    if (sp > 0) { fxExplosion(x, y, z, .45 + sp * .22); mwSfx('explode', x, z, .3 + sp * .16, 1.4 - sp * .15); if (sp > 1.5) FX.decals.add(mwGround, x, z, sp * .9, .03, .03, .035, .7, 40); }
    else { fxSparks(x, y, z, 5, 5, 3, 1.8, .6, { size: .06 }); fxTimed(0, x, y, z, 1.3, 1.3, 2.4, 1.4, .5, .9, .1); if (direct) mwSfx('arrowHit', x, z, .3, 1.2); else fxDust(x, y, z, 2, .5, {}); }
  }
  if (!s.real) return;
  if (sp >= 2) for (const c of mwNear(x, z, sp * .8).slice()) if (c.tree && y < c.y + c.h + 1) fellTree(c, Math.atan2(c.x - x, c.z - z));
  if (direct) hurt(direct, s.dmg, s.own);
  if (sp > 0) for (const e of G.ents) { if (!e.alive || e === direct) continue; const d = Math.hypot(e.x - x, e.z - z) - e.C.r * .6; if (d < sp && Math.abs(e.y + e.C.h * .5 - y) < sp + e.C.h * .5) hurt(e, s.dmg * (e.id === s.own ? .35 : .7) * (1 - sat(d / sp) * .7), s.own); }
}
const _gm = new THREE.Matrix4(), _sq2 = new THREE.Quaternion(), _sv2 = new THREE.Vector3(), _sf = new THREE.Vector3(0, 0, 1), _ss2 = new THREE.Vector3();
function updateShots(dt) {
  for (let i = G.shots.length - 1; i >= 0; i--) {
    const s = G.shots[i];
    if (s.delay > 0) { s.delay -= dt; continue; }
    s.life -= dt; s.t += dt; let dead = s.life <= 0;
    if (s.k === 'missile') {
      const tg = s.tg && G.byId.get(s.tg); let tx, ty, tz;
      if (tg && tg.alive) { tx = tg.x; ty = tg.y + tg.C.h * .55; tz = tg.z; } else if (s.a) { tx = s.a[0]; ty = s.a[1] + .5; tz = s.a[2]; }
      const sp = Math.min(s.W.speed, Math.hypot(s.vx, s.vy, s.vz) + 30 * dt);
      if (tx !== undefined && s.t > (s.W.loft ? .45 : .12)) { let ux = tx - s.x, uy = ty - s.y, uz = tz - s.z; const l = Math.hypot(ux, uy, uz) || 1, cur = Math.hypot(s.vx, s.vy, s.vz) || 1, k = Math.min(1, s.W.turn * dt * (1 + s.t)); ux = lerp(s.vx / cur, ux / l, k); uy = lerp(s.vy / cur, uy / l, k); uz = lerp(s.vz / cur, uz / l, k); const m = Math.hypot(ux, uy, uz) || 1; s.vx = ux / m * sp; s.vy = uy / m * sp; s.vz = uz / m * sp; }
      else { const cur = Math.hypot(s.vx, s.vy, s.vz) || 1; s.vx *= sp / cur; s.vy *= sp / cur; s.vz *= sp / cur; }
    } else s.vy -= s.grav * dt;
    const len = Math.hypot(s.vx, s.vy, s.vz) * dt, n = Math.max(1, Math.ceil(len / .6)); let hit = null;
    for (let q = 0; q < n && !hit; q++) { s.x += s.vx * dt / n; s.y += s.vy * dt / n; s.z += s.vz * dt / n; hit = solidAt(s.x, s.y, s.z, s.own); }
    const near = dist2(s.x, s.z, G.focus.x, G.focus.z) < G.far * G.far;
    if (hit || dead) { if (hit || s.k !== 'shell') blast(s, s.x, s.y + (hit === true ? .15 : 0), s.z, hit && hit !== true ? hit : null); G.shots[i] = G.shots[G.shots.length - 1]; G.shots.pop(); continue; }
    if (!near) continue;
    const sp = Math.hypot(s.vx, s.vy, s.vz) || 1; _sq2.setFromUnitVectors(_sf, _sv2.set(s.vx / sp, s.vy / sp, s.vz / sp));
    if (s.k === 'shell') { const W = s.W, c = W.col; FX.segs.push(s.x - s.vx / sp * (W.big ? 3.4 : 2), s.y - s.vy / sp * (W.big ? 3.4 : 2), s.z - s.vz / sp * (W.big ? 3.4 : 2), W.size * .5, s.x, s.y, s.z, W.size, c[0], c[1], c[2], 1); FX.add.push(s.x, s.y, s.z, W.size * 7, W.size * 7, 0, 0, c[0], c[1], c[2], .5, 0, 0, 0, 0); }
    else if (s.k === 'missile') { MK.rocket.put(_gm.compose(_sv2.set(s.x, s.y, s.z), _sq2, _ss2.set(1.3, 1.3, 1.3)), 0, null); FX.add.push(s.x - s.vx / sp * .6, s.y - s.vy / sp * .6, s.z - s.vz / sp * .6, .9, .9, 0, 0, 3, 1.5, .4, .9, 0, 0, 0, 0); s.sm -= dt; if (s.sm <= 0) { s.sm = .035; fxSmoke(s.x - s.vx / sp * .7, s.y - s.vy / sp * .7, s.z - s.vz / sp * .7, 0, .3, 0, rr(.5, .9), .3, .7, .5, .5, .52, .5, { drag: 1 }); } }
    else { MK.bomb.put(_gm.compose(_sv2.set(s.x, s.y, s.z), _sq2, _ss2.set(1.4, 1.4, 1.4)), 0, null); s.sm -= dt; if (s.sm <= 0) { s.sm = .05; fxSmoke(s.x, s.y, s.z, 0, .2, 0, .6, .3, .5, .3, .3, .3, .4, {}); } }
  }
  for (let i = G.beams.length - 1; i >= 0; i--) { const b = G.beams[i]; b.life -= dt; if (b.life <= 0) { G.beams.splice(i, 1); continue; } const k = b.life / b.max, c = b.col; FX.segs.push(b.a[0], b.a[1], b.a[2], .1 * k, b.b[0], b.b[1], b.b[2], .1 * k, c[0] * 3, c[1] * 3, c[2] * 3, 1); FX.segs.push(b.a[0], b.a[1], b.a[2], .4, b.b[0], b.b[1], b.b[2], .4, c[0], c[1], c[2], .4 * k); }
}

// ---- damage and death
function hurt(e, dmg, by) { if (!e.alive) return; e.flash = 1; if (e.local) applyDamage(e, dmg, by); else NET.send({ t: 'hit', to: e.id, d: +dmg.toFixed(1), by }); }
function applyDamage(e, dmg, by) {
  if (!e.alive || e.shield > 0 || G.over) return;
  e.hp -= dmg; e.flash = 1; if (by) { e.lastHit = G.t; e.lastBy = by; if (e.ai) e.ai.hitBy = by; } if (e === G.me && by) { FX.shake = Math.min(1, FX.shake + .12 + dmg * .004); HUD.hitFrom(by); }
  if (e.hp <= 0) { const ev = { t: 'die', id: e.id, by: by || e.lastBy || null }; onDie(ev); NET.send(ev); }
}
function onDie(ev) {
  const e = G.byId.get(ev.id); if (!e || !e.alive) return; const by = ev.by && G.byId.get(ev.by);
  e.alive = false; e.hp = 0; e.dead = e.kind === 'mech' ? 4.5 : e.kind === 'tank' ? 50 : 70; e.diedAt = G.t; e.in.f1 = e.in.f2 = false;
  if (dist2(e.x, e.z, G.focus.x, G.focus.z) < G.far * G.far) {
    const ix = by ? e.x - by.x : 0, iz = by ? e.z - by.z : 0, il = Math.hypot(ix, iz) || 1;
    fxExplosion(e.x, e.y + e.C.h * .5, e.z, 1.2 + e.C.s * .5); shatter(rigEnt, e, [ix / il * 4, 4, iz / il * 4], { spread: 4, up: 1.6, life: 1.5 });
    for (let k = 0; k < 8; k++) addDebris(MK.scrap, _gm.compose(_sv2.set(e.x + rr(-1, 1), e.y + rr(1, 3), e.z + rr(-1, 1)), _sq2.identity(), _ss2.set(1, 1, 1).multiplyScalar(rr(.6, 1.6))), null, rr(-6, 6), rr(4, 10), rr(-6, 6), rr(4, 12), rr(4, 8));
    FX.decals.add(mwGround, e.x, e.z, 3.5, .03, .03, .035, .8, 60); mwSfx('explode', e.x, e.z, 1, .7); mwSfx('bossDie', e.x, e.z, .5, 1);
  }
  if (e.kind === 'mech') { e.deaths++; if (by && by !== e && by.kind === 'mech') by.kills++; }
  const who = by && by !== e ? by.name : e.kind === 'mech' ? 'THE LAND' : '';
  if (e.kind === 'mech' || by === G.me) G.feed.push({ a: who, b: e.kind === 'mech' ? e.name : e.kind === 'tank' ? 'A TANK DRONE' : 'A SENTRY', t: G.t, ac: by && by.tint, bc: e.tint, mine: by === G.me || e === G.me });
  if (G.feed.length > 6) G.feed.shift();
  if (e === G.me) setBanner(by && by !== e ? 'DESTROYED BY ' + by.name : 'DESTROYED', 3); else if (by === G.me && e.kind === 'mech') setBanner('YOU DESTROYED ' + e.name, 2);
  if (NET.host && !G.over && by && by.kind === 'mech' && by.kills >= G.limit) endMatch(by.id);
}
function fellTree(c, ang) { const it = c.tree, key = Math.floor((it.z + WLD.W) / MW.CH) * MW.NC + Math.floor((it.x + WLD.W) / MW.CH), pl = mwPlan(key % MW.NC, Math.floor(key / MW.NC)), i = pl.items.indexOf(it); if (i < 0) return; ang = +ang.toFixed(2); if (mwFell(key, i, ang)) NET.send({ t: 'tree', k: key, i, a: ang }); }
function setBanner(s, t) { G.banner = s; G.bannerT = t; }
function endMatch(id) { const ev = { t: 'end', w: id }; onEnd(ev); NET.send(ev); }
function onEnd(ev) { const w = ev.w && G.byId.get(ev.w); G.over = 9; G.winner = w ? w.name : 'NOBODY'; setBanner(w === G.me ? 'VICTORY' : G.winner + ' WINS', 9); mwSfx('hornBoss', G.focus.x, G.focus.z, 1); }
function newMatch() { for (const e of G.ents) { e.kills = e.deaths = 0; if (e.local) spawnEnt(e); } G.clock = 600; G.over = 0; G.feed.length = 0; for (const c of G.crates) c.on = true; setBanner('FIRST TO ' + G.limit, 3); }

// ---- supply crates: the host says who took which
function initCrates() {
  G.crates.length = 0; let k = 0;
  for (const p of WLD.pois) { const s = p.spawns[p.spawns.length - 1]; if (!s) continue; const x = s.x + 2.2, z = s.z + 1.4; G.crates.push({ id: k, x, z, y: WLD.hAt(x, z), kind: k % 3 === 2 ? 1 : 0, on: true, back: 0 }); k++; }
}
function onCrate(ev) {
  const c = G.crates[ev.k | 0]; if (!c) return; if (ev.on) { c.on = true; return; } c.on = false; c.back = 40;
  const e = G.byId.get(ev.id); if (!e) return;
  fxTimed(4, c.x, c.y + .2, c.z, 5, 5, .5, 2.4, 1.2, .9, .5, { ground: true }); mwSfx('coin', c.x, c.z, .9);
  if (e.local) { if (c.kind) { e.boost = 14; e.heat = 0; if (e === G.me) setBanner('OVERCHARGE', 2); } else { e.hp = Math.min(e.C.hp, e.hp + e.C.hp * .5); if (e === G.me) setBanner('ARMOUR PATCHED', 2); } }
}
function updateCrates(dt) {
  for (const c of G.crates) {
    if (!c.on) { if (NET.host) { c.back -= dt; if (c.back <= 0) { const ev = { t: 'pk', k: c.id, on: 1 }; onCrate(ev); NET.send(ev); } } continue; }
    if (dist2(c.x, c.z, G.focus.x, G.focus.z) < G.viewR * G.viewR) { MK.crate.put(xf(_M[0], null, c.x, c.y + .9 + Math.sin(G.t * 2 + c.id) * .15, c.z, 0, G.t * .8 + c.id, 0), 0, c.kind ? [2.2, .9, .3] : null); FX.add.push(c.x, c.y + .9, c.z, 3.2, 3.2, 0, 0, c.kind ? 1.6 : .3, c.kind ? .7 : 1.4, c.kind ? .2 : .7, .25 + .1 * Math.sin(G.t * 3), 2, 0, 0, 0); }
    for (const e of G.ents) { if (!e.local || !e.alive || e.kind !== 'mech' || dist2(e.x, e.z, c.x, c.z) > 5.5) continue; if (!c.kind && e.hp >= e.C.hp) continue; if (NET.host) { const ev = { t: 'pk', k: c.id, id: e.id }; onCrate(ev); NET.send(ev); } else if (!c.asked || G.t - c.asked > 1) { c.asked = G.t; NET.send({ t: 'take', k: c.id, id: e.id }); } break; }
  }
}

// ---- machines someone else owns: eased toward what they last said
function simRemote(e, dt) {
  const n = e.net; if (!n) return;
  n.x += n.vx * dt; n.z += n.vz * dt; const k = 1 - Math.exp(-dt * 12);
  e.x += (n.x - e.x) * k; e.z += (n.z - e.z) * k; e.y += (n.y - e.y) * k; e.yaw = angDamp(e.yaw, n.yaw, 12, dt); e.tw = angDamp(e.tw, n.tw, 14, dt); e.pitch = damp(e.pitch, n.pitch, 12, dt);
  e.vx = n.vx; e.vz = n.vz; e.air = n.air; e.jetOn = damp(e.jetOn, n.jet ? 1 : 0, 12, dt); stepWalk(e, dt);
}
function drawEnt(e) {
  const d2 = dist2(e.x, e.z, G.focus.x, G.focus.z); e.seen = d2 < G.viewR * G.viewR ? 1 : 0; if (!e.seen || !e.alive) return;
  rigEnt(e);
  if (e.shield > 0) FX.add.push(e.x, e.y + e.C.h * .5, e.z, e.C.h * 1.7, e.C.h * 1.7, 0, 0, .3, 1.2, 2, .25 + .15 * Math.sin(G.t * 20), 2, 0, 0, 0);
  if (e.boost > 0 && rnd() < .3) fxPart(e.x + rr(-1, 1), e.y + rr(.5, 3), e.z + rr(-1, 1), 0, rr(1, 2), 0, .5, .08, 2.4, 1, .3, { drag: .3 });
  if (e.hp < e.C.hp * .4 && rnd() < .12) fxSmoke(e.x + rr(-.4, .4), e.y + e.C.h * .7, e.z + rr(-.4, .4), 0, rr(1, 2), 0, rr(.8, 1.5), .5, 1, .12, .12, .12, .5, { drag: .4 });
  if (e.shut > 0 && rnd() < .3) fxSmoke(e.x + rr(-.5, .5), e.y + e.C.h * .8, e.z + rr(-.5, .5), 0, rr(1, 2.4), 0, .8, .5, 1, .7, .7, .75, .35, { drag: .4 });
  if (e !== G.me || e.hp < e.C.hp) G.hbars.push({ x: e.x, y: e.y + e.C.h + .7, z: e.z, f: sat(e.hp / e.C.hp), w: e.kind === 'mech' ? 2.4 : 1.8, me: e === G.me, c: e.tint });
}
