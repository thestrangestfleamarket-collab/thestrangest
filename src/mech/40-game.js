// CINDERSTRIDE: the fight. Every machine is one entity; whoever owns it (you your own, the host the bots, sentries and tank drones) moves it
// and takes its damage, and tells the rest. A shot is flown by everyone but only its owner's copy hurts.
// A mech is four sections (core, left arm, right arm, legs): an arm gone takes its gun, the legs gone cripple it, the core gone ends it.
const G = {
  t: 0, phase: 'play', ents: [], byId: new Map(), me: null, shots: [], beams: [], feed: [], crates: [], hbars: [], speed: 1, paused: false,
  limit: 15, clock: 600, time: 600, over: 0, winner: '', banner: '', bannerT: 0, bots: 5, started: false, focus: { x: 0, y: 0, z: 0 }, viewR: 50, far: 60,
  mode: 'ffa', skill: 1, wave: 1, waveK: 0, lives: 5, warn: 0,
};
const MODES = { ffa: 'FREE FOR ALL', team: 'TEAM BATTLE', hold: 'HOLDOUT', duel: 'DUEL' }, SKILLS = ['ROOKIE', 'REGULAR', 'VETERAN', 'ELITE'], SKILL_ERR = [2.3, 1.3, .8, .45];
const SEC_NAME = ['CORE', 'LEFT ARM', 'RIGHT ARM', 'LEGS'], SEC_W = [.4, .15, .15, .3];
const BOT_NAMES = ['VASK', 'ORRIN', 'MAELA', 'DRUUN', 'KETT', 'SOLENNE', 'BRAKK', 'IVO', 'THANE', 'NYX', 'HALDIR', 'QUILL'];
function mwSfx(name, x, z, gain = 1, p = 0) {
  if (!AU.ready) return;
  const dx = x - G.focus.x, dz = z - G.focus.z, d = Math.hypot(dx, dz); if (d > 90) return;
  const u = dx * Math.cos(CAM.yaw) - dz * Math.sin(CAM.yaw);
  AU.play(name, clamp(u / 30, -1, 1) * .75, gain * clamp(1.15 - d / 70, .12, 1), p);
}
function idHash(id) { let h = 7; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0; return Math.abs(h); }
function foes(a, b) { return a !== b && (!a.team || !b.team || a.team !== b.team); }
function tintOf(e) { if (e.kind !== 'mech') return e.kind === 'tank' ? [.75, .7, .6] : null; if (!e.team) return MECH_TINTS[idHash(e.id) % MECH_TINTS.length]; const k = .75 + .5 * (idHash(e.id) % 7) / 6, b = e.team === 1 ? [1.5, .42, .2] : [.3, .75, 1.6]; return [b[0] * k, b[1] * k, b[2] * k]; }

function setLoadout(e, lo) {
  if (e.kind !== 'mech') return;
  const L = e.lo = loadoutOf(e.ci, lo), old = e.wp || []; e.eqp = L[4]; e.wp = [];
  for (let i = 0; i < 4; i++) if (L[i]) { const o = old.find(w => w.slot === i && w.k === L[i]), w = o || { k: L[i], slot: i, grp: 1, cd: 0, bh: 0, jam: 0 }; w.grp = e.grp && (e.grp[i] === 1 || e.grp[i] === 2) ? e.grp[i] : i < 2 ? 1 : 2; e.wp.push(w); }
  const ar = e.eqp === 'armor' ? 1.25 : 1; e.secM = SEC_W.map(w => e.C.hp * w * ar); e.spM = e.eqp === 'shield' ? 150 : 0;
  e.r1 = Math.max(0, ...e.wp.filter(w => w.grp === 1).map(w => WPN[w.k].range)); e.r2 = Math.max(0, ...e.wp.filter(w => w.grp === 2).map(w => WPN[w.k].range));
}
function addEnt(o) {
  const old = G.byId.get(o.id); if (old) return old;
  const kind = o.kind || 'mech', ci = clamp(o.ci | 0, 0, 3), C = kind === 'mech' ? MECH_CLS[ci] : kind === 'tank' ? { s: 1, hp: 380, speed: 3.6, turn: 1.2, twist: 1.6, w1: 'tcan', r: 2.2, h: 2.4 } : { s: 1, hp: 200, speed: 0, turn: 0, twist: 2.4, w1: 'tgun', r: 1.3, h: 2.4 };
  const e = Object.assign({
    id: o.id, kind, ci, C, name: 'MECH', own: 'h', local: false, bot: false, team: 0,
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, tw: 0, pitch: 0, ph: 0, mv: 0, air: false, hp: C.hp, heat: 0, shut: 0, fuel: 1, cd1: 0, alive: true, dead: 0, kills: 0, deaths: 0, flash: 0, recoil: 0, jetOn: 0, lean: 0,
    side: 0, shield: 0, boost: 0, lastHit: -9, lastBy: null, seen: 0, sec: [C.hp, 0, 0, 0], secM: [C.hp, 1, 1, 1], sp: 0, spM: 0, spT: 0, spHit: 0, eqp: 'none', wp: [], lo: null, lockId: null, lockT: 0, tgt: null, cool: 3, ovr: false, chain: false, gi: [0, 0, 0], gcd: [0, 0, 0], amsT: 0, thr: 0,
    in: { mx: 0, mz: 0, ax: 0, ay: 0, az: 1, f1: false, f2: false, f3: false, jump: false, sprint: false, pilot: false, thr: 0, turn: 0 }, net: null, ai: null, home: null,
  }, o, { C, ci, kind });
  e.tint = tintOf(e); if (kind === 'mech') { setLoadout(e, o.lo); e.sec = e.secM.slice(); e.hp = e.secM.reduce((a, b) => a + b, 0); e.sp = e.spM; }
  G.ents.push(e); G.byId.set(e.id, e); return e;
}
function removeEnt(e) { const i = G.ents.indexOf(e); if (i >= 0) G.ents.splice(i, 1); G.byId.delete(e.id); }
function maxHp(e) { return e.kind === 'mech' ? e.secM[0] + e.secM[1] + e.secM[2] + e.secM[3] : e.C.hp; }
function spawnPoint(e) {
  if (G.mode === 'duel') { const s = WLD.pois[e.bot || !NET.host ? 1 : 0].spawns; return s[Math.floor(rnd() * s.length)]; }
  const pts = []; for (const p of WLD.pois) for (const s of p.spawns) pts.push(s);
  let best = pts[0], bs = -1e9;
  for (let k = 0; k < 14; k++) {
    const s = pts[Math.floor(rnd() * pts.length)]; let near = 1e9, mate = 1e9; for (const o of G.ents) { if (o === e || !o.alive || o.kind !== 'mech') continue; const d = Math.hypot(o.x - s.x, o.z - s.z); if (foes(e, o)) near = Math.min(near, d); else mate = Math.min(mate, d); }
    const sc = Math.min(near, 130) - Math.abs(near - 90) * .25 + rnd() * 30 - (mate < 1e8 ? clamp(mate - 25, 0, 220) * .45 : 0); if (sc > bs) { bs = sc; best = s; }
  }
  return best;
}
function spawnEnt(e, at) {
  const s = at || (e.home ? e.home : spawnPoint(e));
  e.x = s.x + (at || e.home ? 0 : rr(-1, 1)); e.z = s.z + (at || e.home ? 0 : rr(-1, 1)); e.y = WLD.hWalk(e.x, e.z); e.vx = e.vy = e.vz = 0; e.heat = 0; e.shut = 0; e.fuel = 1; e.alive = true; e.dead = 0; e.air = false; e.shield = e.kind === 'mech' ? 2.5 : 0; e.boost = 0; e.cd1 = .6;
  if (e.kind === 'mech') { e.sec = e.secM.slice(); e.hp = maxHp(e); e.sp = e.spM; e.cool = 3; e.lockT = 0; e.lockId = null; e.tgt = null; e.in.thr = 0; for (const w of e.wp) { w.cd = .6; w.bh = 0; w.jam = 0; } } else { e.hp = e.C.hp; e.sec = [e.C.hp, 0, 0, 0]; }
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
function refitMech(e) { const p = e.pending; if (!p) return; e.pending = null; e.ci = clamp(p.ci | 0, 0, 3); e.C = MECH_CLS[e.ci]; e.grp = p.grp || null; e.wp = []; setLoadout(e, p.lo); }
function mechCoolant(e) { if (!e.alive || e.cool <= 0 || e.heat < 20) return; e.cool--; e.heat = Math.max(0, e.heat - 65); if (e.shut > 0) e.shut = Math.min(e.shut, .4); for (let k = 0; k < 14; k++) fxSmoke(e.x + rr(-.8, .8), e.y + e.C.h * rr(.3, .9), e.z + rr(-.8, .8), rr(-1, 1), rr(1, 3), rr(-1, 1), rr(.6, 1.2), .6, 1.4, .8, .9, 1, .5, { drag: .6 }); mwSfx('splash', e.x, e.z, .8); if (e === G.me) setBanner('COOLANT FLUSH · ' + e.cool + ' LEFT', 1.4); }
function mechTarget(e) {
  const I = e.in; let list = G.ents.filter(o => o.alive && foes(e, o) && Math.hypot(o.x - e.x, o.z - e.z) < 85).sort((a, b) => dist2(a.x, a.z, I.ax, I.az) - dist2(b.x, b.z, I.ax, I.az));
  if (!list.length) { e.tgt = null; return; } const i = list.findIndex(o => o.id === e.tgt); e.tgt = list[(i + 1) % list.length].id; if (e === G.me) mwSfx('uiClick', e.x, e.z, .8);
}
function updateLock(e, dt) {
  if (!e.wp.some(w => WPN[w.k].homing && e.sec[0] > 0)) { e.lockT = 0; e.lockId = null; return; }
  const I = e.in; let t = e.tgt && G.byId.get(e.tgt); if (t && (!t.alive || !foes(e, t))) { t = null; e.tgt = null; }
  if (!t) { let bd = 49; for (const o of G.ents) { if (!o.alive || !foes(e, o)) continue; const d = dist2(o.x, o.z, I.ax, I.az); if (d < bd) { bd = d; t = o; } } }
  let ok = false;
  if (t) { const d = Math.hypot(t.x - e.x, t.z - e.z); ok = d < 64 && d > 4 && (t.eqp !== 'ecm' || d < 28) && Math.abs(angDiff(e.tw, Math.atan2(t.x - e.x, t.z - e.z))) < .5; if (ok) { e.losT = (e.losT || 0) - dt; if (e.losT <= 0) { e.losT = .2; e.los = losClear(e.x, e.y + e.C.h * .8, e.z, t.x, t.y + t.C.h * .6, t.z); } ok = e.los; } }
  if (ok && t.id === e.lockId) { const was = e.lockT; e.lockT = Math.min(1, e.lockT + dt / (1.3 * (t.eqp === 'ecm' ? 2.2 : 1) * (t.C.lockK || 1))); if (was < 1 && e.lockT >= 1 && e === G.me) mwSfx('uiHover', e.x, e.z, 1, 1.6); }
  else if (ok) { e.lockId = t.id; e.lockT = 0; } else { e.lockT = Math.max(0, e.lockT - dt * 1.6); if (e.lockT <= 0) e.lockId = null; }
}
function simMech(e, dt) {
  const C = e.C, I = e.in, s = C.s, legs = e.sec[3] > 0;
  e.shield = Math.max(0, e.shield - dt); e.boost = Math.max(0, e.boost - dt);
  const g0 = mwGround(e.x, e.z), dep = MW.WL - g0, wet = dep > .1 && e.y < MW.WL - .05, lava = wet && WLD.bioAt(e.x, e.z) === 3;
  e.heat = Math.max(0, e.heat - (wet && !lava ? 28 : 13) * (e.eqp === 'sinks' ? 1.4 : 1) * dt); if (lava) { e.heat = Math.min(140, e.heat + 34 * dt); applyDamage(e, 26 * dt, null, 3); }
  if (e.shut > 0) e.shut -= dt;
  else if (e.heat >= 100) {
    if (e.ovr && e.heat < 132) { applyDamage(e, 16 * dt, null, 0); if (rnd() < dt * 8) fxSparks(e.x + rr(-.5, .5), e.y + C.h * .7, e.z + rr(-.5, .5), 3, 4, 3, 1.4, .4, { size: .06 }); }
    else { e.shut = e.heat >= 132 ? 4 : 2.6; if (e.heat >= 132) { applyDamage(e, 55, null, 0); fxExplosion(e.x, e.y + C.h * .6, e.z, .8); } mwSfx('beaconOut', e.x, e.z, .8); if (e === G.me) setBanner(e.heat >= 132 ? 'AMMUNITION COOK-OFF' : 'HEAT SHUTDOWN', 1.6); }
  }
  if (e.spM) { e.spT -= dt; e.spHit = Math.max(0, e.spHit - dt * 3); if (e.spT <= 0 && e.sp < e.spM) e.sp = Math.min(e.spM, e.sp + 32 * dt); }
  const sprint = I.sprint && e.eqp === 'masc' && !e.air && e.shut <= 0 && legs; if (sprint) e.heat += 15 * dt;
  let mx = I.mx, mz = I.mz, align = 0;
  if (I.pilot) { e.yaw += clamp(I.turn, -1, 1) * C.turn * dt * (e.air ? .5 : 1); mx = Math.sin(e.yaw) * I.thr; mz = Math.cos(e.yaw) * I.thr; align = I.thr < 0 ? .25 : 1; }
  else { let ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; ml = 1; } if (ml > .05) { const want = Math.atan2(mx, mz), d = angDiff(e.yaw, want), stp = C.turn * dt * (e.air ? .5 : 1); e.yaw += clamp(d, -stp, stp); align = Math.max(0, Math.cos(angDiff(e.yaw, want))); } }
  const sp = C.speed * (.42 + .58 * align) * (wet ? 1 - .45 * sat(dep / 1.1) : 1) * (e.shut > 0 ? .45 : 1) * (legs ? 1 : .4) * (sprint ? 1.45 : 1), k = e.air ? 1.6 : 7;
  e.vx = damp(e.vx, mx * sp, k, dt); e.vz = damp(e.vz, mz * sp, k, dt);
  const dx = e.vx * dt, dz = e.vz * dt, st = Math.hypot(dx, dz);
  if (st > 1e-5) {
    if (mechFree(e, e.x + dx, e.z + dz, st)) { e.x += dx; e.z += dz; }
    else if (Math.abs(dx) > 1e-5 && mechFree(e, e.x + dx, e.z, Math.abs(dx))) { e.x += dx; e.vz *= .5; }
    else if (Math.abs(dz) > 1e-5 && mechFree(e, e.x, e.z + dz, Math.abs(dz))) { e.z += dz; e.vx *= .5; }
    else { e.vx *= .3; e.vz *= .3; e.blocked = (e.blocked || 0) + dt; }
  }
  for (const c of mwNear(e.x, e.z, C.r)) { if (e.y > c.y + c.h - .3) continue; const ox = e.x - c.x, oz = e.z - c.z, d = Math.hypot(ox, oz), m = c.r + C.r * .72; if (d < m && (c.tree || c.soft) && e.kind === 'mech' && Math.hypot(e.vx, e.vz) > 1.6) { fellTree(c, Math.atan2(-ox, -oz)); e.vx *= .82; e.vz *= .82; continue; } if (d < m && d > 1e-4) { e.x += ox / d * (m - d); e.z += oz / d * (m - d); e.blocked = (e.blocked || 0) + dt * .5; } }
  for (const o of G.ents) { if (o === e || !o.alive) continue; const ox = e.x - o.x, oz = e.z - o.z, d = Math.hypot(ox, oz), m = (C.r + o.C.r) * .8; if (d < m && d > 1e-4 && Math.abs(e.y - o.y) < o.C.h) { const p = (m - d) * (o.kind === 'mech' ? .5 : 1); e.x += ox / d * p; e.z += oz / d * p; } }
  const lim = WLD.W - 7; e.x = clamp(e.x, -lim, lim); e.z = clamp(e.z, -lim, lim);
  const g = mwGround(e.x, e.z);
  if (I.jump && e.fuel > 0 && e.shut <= 0 && legs) { e.vy = Math.min(e.vy + 50 * dt, 8.5 * C.jet); e.fuel -= dt / (1.5 * C.jet); e.heat += 8 * dt; e.jetOn = damp(e.jetOn, 1, 14, dt); if (!e.air) { e.air = true; e.y += .06; fxDust(e.x, e.y, e.z, 6, 1.4 * s, { speed: 3 }); } if (rnd() < dt * 40) fxPart(e.x + rr(-.5, .5), e.y + 1.6 * s, e.z + rr(-.5, .5), rr(-1, 1), rr(-6, -3), rr(-1, 1), rr(.2, .4), .12, .6, 1.3, 2.4, { drag: 1 }); }
  else e.jetOn = damp(e.jetOn, 0, 10, dt);
  if (e.air) {
    e.vy -= 22 * dt; e.y += e.vy * dt;
    if (e.y <= g) { if (e.vy < -7) { fxDust(e.x, g, e.z, 9, 1.6 * s, { speed: 3.4 }); mwSfx('bossStep', e.x, e.z, .9, s); if (e === G.me) FX.shake = Math.min(1, FX.shake + .3); if (e.vy < -13) applyDamage(e, (-e.vy - 13) * 6, null, 3); } e.y = g; e.vy = 0; e.air = false; }
  } else { if (g < e.y - .75) { e.air = true; e.vy = 0; } else e.y = g; if (!I.jump) e.fuel = Math.min(1, e.fuel + dt * .3); }
  stepWalk(e, dt);
  const ay = Math.atan2(I.ax - e.x, I.az - e.z), dy = angDiff(e.tw, ay), ts = C.twist * dt; e.tw += clamp(dy, -ts, ts);
  const hd = Math.hypot(I.ax - e.x, I.az - e.z); e.pitch = damp(e.pitch, clamp(Math.atan2(I.ay - (e.y + 2.5 * s), Math.max(2, hd)), -.5, .55), 10, dt);
  updateLock(e, dt);
  for (const w of e.wp) { w.cd -= dt; w.jam -= dt; w.bh = Math.max(0, w.bh - .18 * dt); }
  e.gcd[1] -= dt; e.gcd[2] -= dt;
  if (e.shut <= 0) for (let grp = 1; grp <= 2; grp++) {
    if (!(grp === 1 ? I.f1 : I.f2) && !I.f3) continue;
    const ready = e.wp.filter(w => w.grp === grp && w.cd <= 0 && w.jam <= 0 && (w.slot > 1 || e.sec[w.slot + 1] > 0)); if (!ready.length) continue;
    if (e.chain && !I.f3) { if (e.gcd[grp] > 0) continue; const all = e.wp.filter(w => w.grp === grp), w = ready[e.gi[grp]++ % ready.length]; e.gcd[grp] = Math.max(.08, WPN[w.k].cd / Math.max(1, all.length)); fireWeapon(e, w); }
    else for (const w of ready) fireWeapon(e, w);
  }
  if (G.t - e.lastHit > 3 && e.hp < maxHp(e)) for (const p of WLD.pois) for (const q of p.pads) if (dist2(e.x, e.z, q.x, q.z) < 9) { mendMech(e, maxHp(e) * .16 * dt); if (rnd() < dt * 14) fxPart(e.x + rr(-1, 1), e.y + rr(.3, 3), e.z + rr(-1, 1), 0, rr(1, 2.5), 0, rr(.4, .8), .09, .4, 2.2, 1, { drag: .4 }); }
}
function mendMech(e, amt) { for (let i = 0; i < 4; i++) e.sec[i] = Math.min(e.secM[i], e.sec[i] + amt * SEC_W[i] * (e.sec[i] <= 0 ? .5 : 1)); e.hp = e.sec[0] + e.sec[1] + e.sec[2] + e.sec[3]; }
function stepWalk(e, dt) {
  const C = e.C, sp = Math.hypot(e.vx, e.vz), was = e.ph;
  e.mv = damp(e.mv, e.air ? 0 : sat(sp / (C.speed * .75)), 8, dt); e.lean = damp(e.lean, sat(sp / C.speed) * .25, 5, dt); e.flash = Math.max(0, e.flash - dt * 5); e.recoil = damp(e.recoil, 0, 9, dt);
  if (e.air || sp < .2) return;
  e.ph = (e.ph + sp * dt / (2.5 * C.s * Math.max(e.mv, .35))) % 1;
  if ((was < .6 && e.ph >= .6) || (was < .1 && e.ph >= .1)) { if (e.seen > 0) { const sd = was < .3 ? -1 : 1, fx = e.x + Math.cos(e.yaw) * sd * .6 * C.s, fz = e.z - Math.sin(e.yaw) * sd * .6 * C.s; fxDust(fx, e.y, fz, 2, .7 * C.s, { speed: 1.2, a: .35 }); mwSfx('bossStep', e.x, e.z, .16 + .14 * C.s, .7 + C.s * .5); if (e === G.me) FX.shake = Math.min(.5, FX.shake + .04 * C.s); } }
}

// ---- weapons
const _mo = [0, 0, 0];
function muzzleOf(e, slot) {
  const s = e.C.s, sn = Math.sin(e.tw), cs = Math.cos(e.tw), ci = Math.min(e.ci, 2);
  if (e.kind !== 'mech') { const f = e.kind === 'tank' ? 3.4 : 1.7; _mo[0] = e.x + sn * f; _mo[1] = e.y + 1.75; _mo[2] = e.z + cs * f; return _mo; }
  if (slot > 1) { const o = ci === 0 ? 0 : (slot === 3 ? -1 : 1) * (ci === 1 ? 1.05 : 1.34) * s, f = (ci === 0 ? -.1 : .5) * s; _mo[0] = e.x + sn * f + cs * o; _mo[1] = e.y + (ci === 0 ? 3.45 : ci === 1 ? 3.85 : 4.05) * s; _mo[2] = e.z + cs * f - sn * o; return _mo; }
  const sd = (slot === 0 ? 1 : -1) * (ci === 0 ? .88 : ci === 1 ? 1.13 : 1.42) * s, f = 2.0 * s, h = (ci === 0 ? 2.36 : ci === 1 ? 2.68 : 2.8) * s;
  _mo[0] = e.x + cs * sd + sn * f; _mo[1] = e.y + h; _mo[2] = e.z - sn * sd + cs * f; return _mo;
}
// w is one of a mech's mounted weapons, or (a sentry's or a tank's) just the weapon's key
function fireWeapon(e, w) {
  const mech = typeof w !== 'string', wk = mech ? w.k : w, W = WPN[wk], I = e.in;
  let tg = null;
  if (W.homing) { if (e.lockT >= 1 && e.lockId) tg = e.lockId; else if (W.lockReq) { w.cd = .35; if (e === G.me && G.t - (e.denyT || 0) > 1) { e.denyT = G.t; mwSfx('uiDeny', e.x, e.z, .8); setBanner('NO LOCK', .7); } return; } }
  const o = muzzleOf(e, mech ? w.slot : 0);
  if (mech) { w.cd = W.cd; if (W.bh) { w.bh += W.bh; if (w.bh >= 1) { w.jam = 2.4; w.bh = .45; mwSfx('clash', e.x, e.z, .7, .7); fxSmoke(o[0], o[1], o[2], 0, 1.4, 0, 1, .4, 1, .7, .7, .7, .5, {}); if (e === G.me) setBanner(W.name + ' OVERHEATED', 1.2); } } } else e.cd1 = W.cd;
  e.heat += W.heat; e.recoil = W.big ? 1 : .35;
  const hd = Math.max(1, Math.hypot(I.ax - o[0], I.az - o[2])), p = clamp(Math.atan2(I.ay - o[1], hd), -.6, .6), cp = Math.cos(p);
  const ev = { t: 'f', id: e.id, w: wk, o: [+o[0].toFixed(2), +o[1].toFixed(2), +o[2].toFixed(2)], d: [+(Math.sin(e.tw) * cp).toFixed(3), +Math.sin(p).toFixed(3), +(Math.cos(e.tw) * cp).toFixed(3)], a: [+I.ax.toFixed(1), +I.ay.toFixed(1), +I.az.toFixed(1)], tg, sd: Math.floor(rnd() * 1e6), b: e.boost > 0 ? 1 : 0 };
  spawnFire(ev, true); NET.send(ev);
}
function spawnFire(ev, real) {
  const W = WPN[ev.w], e = G.byId.get(ev.id); if (!W || !Array.isArray(ev.o) || !Array.isArray(ev.d)) return;
  const [ox, oy, oz] = ev.o, [dx, dy, dz] = ev.d, rng = makeRng(ev.sd | 0), k = ev.b ? 1.6 : 1, near = dist2(ox, oz, G.focus.x, G.focus.z) < G.far * G.far;
  if (e) e.recoil = W.big ? 1 : .35;
  if (W.kind === 'beam') {
    const hit = traceRay(ox, oy, oz, dx, dy, dz, W.range, ev.id);
    G.beams.push({ a: [ox, oy, oz], b: [hit.x, hit.y, hit.z], life: W.big ? .16 : .09, max: W.big ? .16 : .09, col: W.col, w: W.big ? 2 : 1 });
    if (near) { fxTimed(5, ox, oy, oz, 1.2, 1.2, W.col[0], W.col[1], W.col[2], .8, .07); if (hit.hit) { fxSparks(hit.x, hit.y, hit.z, 4, 5, W.col[0] * 2, W.col[1] * 2, W.col[2] * 2, { size: .06 }); fxTimed(0, hit.x, hit.y, hit.z, 1.4, 1.4, W.col[0], W.col[1], W.col[2], .9, .1); } mwSfx('zap', ox, oz, W.big ? .6 : .34, W.big ? .8 : 1.5); }
    if (real && hit.ent) hurt(hit.ent, W.dmg * k, ev.id, hitLoc(hit.ent, hit.x, hit.y, hit.z)); else if (real && hit.hit) mwDamage(hit.x, hit.y, hit.z, 0, W.dmg * k, ev.id);
    return;
  }
  if (W.kind === 'flame') {
    const hit = traceRay(ox, oy, oz, dx, dy, dz, W.range, ev.id);
    if (near) { for (let q = 0; q < 3; q++) { const sp = rr(14, 22); fxPart(ox, oy, oz, dx * sp + rr(-2, 2), dy * sp + rr(-1, 2), dz * sp + rr(-2, 2), rr(.3, .55), rr(.3, .5), 3, 1.3, .25, { drag: 1.6, rise: 3 }); } if (rng() < .3) mwSfx('ignite', ox, oz, .35, 1); if (hit.hit && rng() < .5) fxSmoke(hit.x, hit.y, hit.z, 0, 1, 0, .8, .5, 1, .2, .2, .2, .4, {}); }
    if (real && hit.ent) hurt(hit.ent, W.dmg * k, ev.id, hitLoc(hit.ent, hit.x, hit.y, hit.z), W.burn); else if (real && hit.hit) mwDamage(hit.x, hit.y, hit.z, 0, W.dmg * k * 2, ev.id);
    return;
  }
  if (W.kind === 'shell') {
    const sx = (rng() - .5) * 2 * W.spread, sy = (rng() - .5) * W.spread, vx = dx + dz * sx, vy = dy + sy, vz = dz - dx * sx, l = Math.hypot(vx, vy, vz);
    G.shots.push({ k: 'shell', W, own: ev.id, real, x: ox, y: oy, z: oz, vx: vx / l * W.speed, vy: vy / l * W.speed, vz: vz / l * W.speed, life: W.range / W.speed, grav: 0, dmg: W.dmg * k, t: 0 });
    if (near) { fxTimed(5, ox, oy, oz, W.big ? 3.4 : 1.7, W.big ? 3.4 : 1.7, W.col[0], W.col[1], W.col[2], 1, .07); if (W.big) { lightFlash(ox, oy, oz, 0xffc070, 160, .15, 14); fxDust(ox, oy - .2, oz, 3, .7, { speed: 2 }); } mwSfx(W.snd, ox, oz, W.big ? .8 : W.dmg < 8 ? .16 : .3, W.big ? .8 : 1.7); }
    return;
  }
  if (W.kind === 'missile') {
    for (let i = 0; i < W.n; i++) { const a = (i - (W.n - 1) / 2) * (W.homing ? .16 : .09), up = W.loft ? .9 : W.homing ? .28 : .04; let vx = dx + dz * a, vy = dy + up + rng() * .1, vz = dz - dx * a; const l = Math.hypot(vx, vy, vz); G.shots.push({ k: 'missile', W, id: (ev.sd | 0) * 8 + i, own: ev.id, real, x: ox + dz * a * 2, y: oy, z: oz - dx * a * 2, vx: vx / l * W.speed * .6, vy: vy / l * W.speed * .6, vz: vz / l * W.speed * .6, life: W.range / W.speed + 1.4, delay: i * .09, tg: W.homing ? ev.tg : null, a: W.homing ? ev.a : null, track: true, off: [(rng() - .5) * 3, (rng() - .5) * 1.4, (rng() - .5) * 3], dmg: W.dmg * k, t: 0, sm: 0 }); }
    if (near) mwSfx('bow', ox, oz, .7, .6); return;
  }
  if (W.kind === 'lob' && Array.isArray(ev.a)) {
    const tx = ev.a[0] - ox, tz = ev.a[2] - oz, d = clamp(Math.hypot(tx, tz), 6, W.range), gr = 20, th = 1.0, drop = oy - (ev.a[1] || 0);
    const v = Math.sqrt(gr * d * d / (2 * Math.cos(th) * Math.cos(th) * Math.max(1, d * Math.tan(th) + drop))), hx = tx / (Math.hypot(tx, tz) || 1), hz = tz / (Math.hypot(tx, tz) || 1);
    G.shots.push({ k: 'lob', W, own: ev.id, real, x: ox, y: oy, z: oz, vx: hx * v * Math.cos(th), vy: v * Math.sin(th), vz: hz * v * Math.cos(th), life: 7, grav: gr, dmg: W.dmg * k, t: 0, sm: 0 });
    if (near) { fxTimed(5, ox, oy, oz, 3, 3, 2.6, 1.6, .6, 1, .09); fxDust(ox, oy, oz, 5, 1, { speed: 2.4 }); mwSfx('cannon', ox, oz, .9, .5); }
  }
}
// which section of a mech a point on it belongs to: low is the legs, out to a side of where its torso faces is that arm, else the core
function hitLoc(e, x, y, z) {
  if (e.kind !== 'mech') return 0; if (y < e.y + e.C.h * .42) return 3;
  const side = (x - e.x) * Math.cos(e.tw) - (z - e.z) * Math.sin(e.tw); return side > e.C.r * .3 ? 1 : side < -e.C.r * .3 ? 2 : 0;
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
  mwDamage(x, y, z, sp, s.dmg, s.own);
  if (direct) hurt(direct, s.dmg, s.own, hitLoc(direct, x, y, z));
  if (sp > 0) for (const e of G.ents) { if (!e.alive || e === direct) continue; const d = Math.hypot(e.x - x, e.z - z) - e.C.r * .6; if (d < sp && Math.abs(e.y + e.C.h * .5 - y) < sp + e.C.h * .5) hurt(e, s.dmg * (e.id === s.own ? .35 : .7) * (1 - sat(d / sp) * .7), s.own, 4); }
}
const _gm = new THREE.Matrix4(), _sq2 = new THREE.Quaternion(), _sv2 = new THREE.Vector3(), _sf = new THREE.Vector3(0, 0, 1), _ss2 = new THREE.Vector3();
function killShot(i, pop) { const s = G.shots[i]; if (pop && dist2(s.x, s.z, G.focus.x, G.focus.z) < G.far * G.far) { fxTimed(3, s.x, s.y, s.z, 1.4, 1.4, 4, 3, 2, 1, .25, { grow: .8 }); fxSparks(s.x, s.y, s.z, 5, 4, 3, 1.6, .5, { size: .05 }); mwSfx('arrowHit', s.x, s.z, .4, 1.6); } G.shots[i] = G.shots[G.shots.length - 1]; G.shots.pop(); }
function updateShots(dt) {
  const me = G.me; let warn = false;
  for (let i = G.shots.length - 1; i >= 0; i--) {
    const s = G.shots[i];
    if (s.delay > 0) { s.delay -= dt; continue; }
    s.life -= dt; s.t += dt; let dead = s.life <= 0;
    if (s.k === 'missile') {
      const tg = s.tg && G.byId.get(s.tg); let tx, ty, tz;
      if (tg && tg.alive) { tx = tg.x + s.off[0]; ty = tg.y + tg.C.h * .55 + s.off[1]; tz = tg.z + s.off[2]; if (tg === me && s.track) warn = true; } else if (s.a) { tx = s.a[0] + s.off[0]; ty = s.a[1] + .5; tz = s.a[2] + s.off[2]; }
      const cur = Math.hypot(s.vx, s.vy, s.vz) || 1, sp = Math.min(s.W.speed, cur + 30 * dt); let ux = s.vx / cur, uy = s.vy / cur, uz = s.vz / cur;
      // a missile turns only so fast and gives up on what gets behind it: move across its path, or put a hill in the way, and it flies by
      if (tx !== undefined && s.track && s.W.turn && s.t > (s.W.loft ? .45 : .12)) {
        let wx = tx - s.x, wy = ty - s.y, wz = tz - s.z; const l = Math.hypot(wx, wy, wz) || 1; wx /= l; wy /= l; wz /= l;
        const ang = Math.acos(clamp(ux * wx + uy * wy + uz * wz, -1, 1));
        if (ang > 1.2 && s.t > 1) s.track = false; else if (ang > 1e-3) { const q = Math.min(1, s.W.turn * (l < 9 ? s.W.term || .2 : 1) * dt / ang); ux = lerp(ux, wx, q); uy = lerp(uy, wy, q); uz = lerp(uz, wz, q); const m = Math.hypot(ux, uy, uz) || 1; ux /= m; uy /= m; uz /= m; }
      } else if (!s.W.turn || !s.track) uy -= .12 * dt;
      s.vx = ux * sp; s.vy = uy * sp; s.vz = uz * sp;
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
  G.warn = warn ? Math.min(1, G.warn + dt * 6) : Math.max(0, G.warn - dt * 3);
  // anti-missile guns: a machine of yours that carries one picks off missiles that are not its side's as they come near
  for (const e of G.ents) {
    if (!e.local || !e.alive || e.eqp !== 'ams') continue; e.amsT -= dt; if (e.amsT > 0) continue;
    for (let i = G.shots.length - 1; i >= 0; i--) { const s = G.shots[i]; if (s.k !== 'missile' || s.delay > 0 || s.own === e.id) continue; const o = G.byId.get(s.own); if (o && !foes(e, o)) continue; if (dist2(s.x, s.z, e.x, e.z) > 144 || Math.abs(s.y - e.y) > 16) continue;
      e.amsT = .3; G.beams.push({ a: [e.x, e.y + e.C.h * .9, e.z], b: [s.x, s.y, s.z], life: .08, max: .08, col: [2.4, 2, .8], w: .5 }); NET.send({ t: 'ams', sid: s.id, o: s.own }); killShot(i, true); break; }
  }
  for (let i = G.beams.length - 1; i >= 0; i--) { const b = G.beams[i]; b.life -= dt; if (b.life <= 0) { G.beams.splice(i, 1); continue; } const k = b.life / b.max, c = b.col, w = b.w || 1; FX.segs.push(b.a[0], b.a[1], b.a[2], .1 * k * w, b.b[0], b.b[1], b.b[2], .1 * k * w, c[0] * 3, c[1] * 3, c[2] * 3, 1); FX.segs.push(b.a[0], b.a[1], b.a[2], .4 * w, b.b[0], b.b[1], b.b[2], .4 * w, c[0], c[1], c[2], .4 * k); }
}
function onAms(m) { for (let i = G.shots.length - 1; i >= 0; i--) if (G.shots[i].id === m.sid && G.shots[i].own === m.o) { killShot(i, true); return; } }

// ---- damage and death
function hurt(e, dmg, by, loc, burn) { if (!e.alive) return; const b = by && G.byId.get(by); if (b && b !== e && !foes(e, b)) return; if (b && b.bot && G.mode === 'hold') dmg *= Math.min(1, .45 + .07 * G.wave); if (b === G.me && e !== b) HUD.hitT = .18; e.flash = 1; if (e.local) applyDamage(e, dmg, by, loc, burn); else NET.send({ t: 'hit', to: e.id, d: +dmg.toFixed(1), by, l: loc | 0, h: burn | 0 }); }
function applyDamage(e, dmg, by, loc, burn) {
  if (!e.alive || e.shield > 0 || G.over) return;
  e.flash = 1; if (by) { e.lastHit = G.t; e.lastBy = by; if (e.ai) e.ai.hitBy = by; } if (e === G.me && by) { FX.shake = Math.min(1, FX.shake + .12 + dmg * .004); HUD.hitFrom(by); }
  if (burn && e.kind === 'mech') e.heat = Math.min(125, e.heat + burn);
  if (e.spM && by) { e.spT = 4; if (e.sp > 0) { const a = Math.min(e.sp, dmg); e.sp -= a; dmg -= a; e.spHit = 1; if (e.sp <= 0) { mwSfx('beaconOut', e.x, e.z, .6, 1.4); if (e === G.me) setBanner('SHIELD DOWN', 1); } if (dmg <= 0) return; } }
  if (e.kind !== 'mech') { e.hp -= dmg; e.sec[0] = e.hp; }
  else {
    const take = (i, d) => { if (e.sec[i] <= 0) { if (i) e.sec[0] -= d * .7; return; } e.sec[i] -= d; if (i && e.sec[i] <= 0) { const over = -e.sec[i]; e.sec[i] = 0; e.sec[0] -= over * .6; sectionLost(e, i); } };
    if (loc === 4) for (let i = 0; i < 4; i++) take(i, dmg * SEC_W[i]); else take(loc | 0, dmg);
    e.hp = Math.max(0, e.sec[0]) + e.sec[1] + e.sec[2] + e.sec[3];
  }
  if (e.sec[0] <= 0) { const ev = { t: 'die', id: e.id, by: by || e.lastBy || null }; onDie(ev); NET.send(ev); }
}
function sectionLost(e, i) {
  if (e.seen) { const sn = Math.sin(e.tw), cs = Math.cos(e.tw), sd = i === 1 ? 1 : i === 2 ? -1 : 0, x = e.x + cs * sd * e.C.r, z = e.z - sn * sd * e.C.r, y = e.y + e.C.h * (i === 3 ? .25 : .7); fxExplosion(x, y, z, .7); for (let k = 0; k < 5; k++) addDebris(MK.scrap, _gm.compose(_sv2.set(x, y, z), _sq2.identity(), _ss2.set(1, 1, 1).multiplyScalar(rr(.7, 1.6))), e.tint, rr(-5, 5), rr(3, 8), rr(-5, 5), rr(4, 12), rr(3, 6)); mwSfx('explode', x, z, .6, 1.2); }
  if (e === G.me) setBanner(SEC_NAME[i] + (i === 3 ? ' CRIPPLED' : ' DESTROYED'), 2);
}
function onDie(ev) {
  const e = G.byId.get(ev.id); if (!e || !e.alive) return; const by = ev.by && G.byId.get(ev.by);
  e.alive = false; e.hp = 0; e.dead = e.kind === 'mech' ? (G.mode === 'hold' && e.bot ? 2.5 : 4.5) : e.kind === 'tank' ? 50 : 70; e.diedAt = G.t; e.in.f1 = e.in.f2 = e.in.f3 = false;
  if (dist2(e.x, e.z, G.focus.x, G.focus.z) < G.far * G.far) {
    const ix = by ? e.x - by.x : 0, iz = by ? e.z - by.z : 0, il = Math.hypot(ix, iz) || 1, keep = e.sec; e.sec = e.secM;
    fxExplosion(e.x, e.y + e.C.h * .5, e.z, 1.2 + e.C.s * .5); shatter(rigEnt, e, [ix / il * 4, 4, iz / il * 4], { spread: 4, up: 1.6, life: 1.5 }); e.sec = keep;
    for (let k = 0; k < 8; k++) addDebris(MK.scrap, _gm.compose(_sv2.set(e.x + rr(-1, 1), e.y + rr(1, 3), e.z + rr(-1, 1)), _sq2.identity(), _ss2.set(1, 1, 1).multiplyScalar(rr(.6, 1.6))), null, rr(-6, 6), rr(4, 10), rr(-6, 6), rr(4, 12), rr(4, 8));
    FX.decals.add(mwGround, e.x, e.z, 3.5, .03, .03, .035, .8, 60); mwSfx('explode', e.x, e.z, 1, .7); mwSfx('bossDie', e.x, e.z, .5, 1);
  }
  if (e.kind === 'mech') { e.deaths++; if (by && by.kind === 'mech' && foes(e, by)) by.kills++; }
  const who = by && by !== e ? by.name : e.kind === 'mech' ? 'THE LAND' : '';
  if (e.kind === 'mech' || by === G.me) G.feed.push({ a: who, b: e.kind === 'mech' ? e.name : e.kind === 'tank' ? 'A TANK DRONE' : 'A SENTRY', t: G.t, ac: by && by.tint, bc: e.tint, mine: by === G.me || e === G.me });
  if (G.feed.length > 6) G.feed.shift();
  if (e === G.me) setBanner(by && by !== e ? 'DESTROYED BY ' + by.name : 'DESTROYED', 3); else if (by === G.me && e.kind === 'mech') setBanner('YOU DESTROYED ' + e.name, 2);
  if (!NET.host || G.over || e.kind !== 'mech') return;
  if (G.mode === 'ffa') { if (by && by.kind === 'mech' && by.kills >= G.limit) endMatch({ w: by.id }); }
  else if (G.mode === 'team') { for (const t of [1, 2]) if (teamKills(t) >= G.limit * 2) endMatch({ tw: t }); }
  else if (e.team === 1) { G.lives--; if (G.lives < 0) endMatch({ hold: G.wave }); else syncState(); }
  else { G.waveK++; if (G.waveK >= 3 + G.wave * 2) { G.wave++; G.waveK = 0; G.lives = Math.min(9, G.lives + 1); const n = G.ents.filter(o => o.bot).length; if (n < 10) addBot(n); syncState(); onState({ wave: G.wave, lives: G.lives, up: 1 }); } }
}
function teamKills(t) { let n = 0; for (const e of G.ents) if (e.kind === 'mech' && e.team === t) n += e.kills; return n; }
function syncState() { NET.send({ t: 'gs', wave: G.wave, lives: G.lives, clock: Math.round(G.clock), up: 0 }); }
function onState(m) { if (typeof m.wave === 'number' && m.wave > G.wave || m.up) { G.wave = m.wave | 0; if (G.mode === 'hold') { setBanner('WAVE ' + G.wave, 2.5); mwSfx('horn', G.focus.x, G.focus.z, .9); } } if (typeof m.lives === 'number') G.lives = m.lives | 0; if (typeof m.clock === 'number' && !NET.host) G.clock = m.clock; }
function setBanner(s, t) { G.banner = s; G.bannerT = t; }
// the land takes the hit too: whatever solid thing a shot or blast reaches loses armour, and at nothing comes down (fuel and stores go up and take what is near with them)
const MW_WORN = new WeakMap();
function mwDamage(x, y, z, r, dmg, own, deep) {
  const R = Math.max(r, .45), seen = [];
  for (const c of mwNear(x, z, R).slice()) { const it = c.it; if (!it || seen.includes(it) || y > c.y + c.h + R) continue; const d = Math.hypot(c.x - x, c.z - z) - c.r; if (d > R) continue; seen.push(it); wearItem(it, dmg * (r > 0 ? 1 - sat(d / r) * .6 : 1), Math.atan2(c.x - x, c.z - z), own, deep); }
  if (r >= 1.2) { const CH = MW.CH, W = WLD.W; for (let j = Math.floor((z - r + W) / CH); j <= Math.floor((z + r + W) / CH); j++) for (let i = Math.floor((x - r + W) / CH); i <= Math.floor((x + r + W) / CH); i++) for (const it of mwPlan(i, j).items.slice()) if (!it.gone && MW_NOCOLL[it.t] && mwHp(it) !== undefined && dist2(it.x, it.z, x, z) < r * r * .7) wearItem(it, dmg, 0, own, deep); }
}
function wearItem(it, dmg, ang, own, deep) {
  const hp = mwHp(it); if (hp === undefined) return; const w = (MW_WORN.get(it) || 0) + dmg; MW_WORN.set(it, w); if (w < hp) return;
  if (!fellTree({ it }, ang)) return; const B = MW_BOOM[it.t]; if (!B || (deep | 0) > 3) return;
  const y = mwGround(it.x, it.z) + 1;
  for (const e of G.ents) { if (!e.alive) continue; const d = Math.hypot(e.x - it.x, e.z - it.z) - e.C.r * .6; if (d < B) hurt(e, 20 * B * (1 - sat(d / B) * .7), own, 4); }
  mwDamage(it.x, y, it.z, B, 30 * B, own, (deep | 0) + 1);
}
function fellTree(c, ang) { const it = c.it || c.tree, key = Math.floor((it.z + WLD.W) / MW.CH) * MW.NC + Math.floor((it.x + WLD.W) / MW.CH), pl = mwPlan(key % MW.NC, Math.floor(key / MW.NC)), i = pl.items.indexOf(it); if (i < 0) return false; ang = +ang.toFixed(2); if (!mwFell(key, i, ang)) return false; NET.send({ t: 'tree', k: key, i, a: ang }); return true; }
function endMatch(o) { const ev = Object.assign({ t: 'end' }, o); onEnd(ev); NET.send(ev); }
function onEnd(ev) {
  const w = ev.w && G.byId.get(ev.w), me = G.me; G.over = 9;
  if (typeof ev.hold === 'number') { G.winner = 'HELD ' + (ev.hold | 0) + ' WAVES'; setBanner(G.winner, 9); }
  else if (ev.tw === 1 || ev.tw === 2) { G.winner = (ev.tw === 1 ? 'EMBER' : 'FROST') + ' LANCE'; setBanner(me && me.team === ev.tw ? 'VICTORY' : G.winner + ' WINS', 9); }
  else { G.winner = w ? w.name : 'NOBODY'; setBanner(w === me ? 'VICTORY' : G.winner + ' WINS', 9); }
  mwSfx('hornBoss', G.focus.x, G.focus.z, 1);
}
function newMatch() { for (const e of G.ents) { e.kills = e.deaths = 0; if (e.local) spawnEnt(e); } G.clock = G.time; G.over = 0; G.feed.length = 0; G.wave = 1; G.waveK = 0; G.lives = 5; for (const c of G.crates) c.on = true; setBanner(G.mode === 'hold' ? 'HOLD THE LINE' : G.mode === 'team' ? 'TEAM BATTLE' : G.mode === 'duel' ? 'DUEL: FIRST TO ' + G.limit : 'FIRST TO ' + G.limit, 3); }

// ---- supply crates: the host says who took which
function initCrates() {
  G.crates.length = 0; let k = 0;
  for (const p of WLD.pois) { const s = p.spawns[p.spawns.length - 1]; if (!s) continue; const x = s.x + 2.2, z = s.z + 1.4; G.crates.push({ id: k, x, z, y: WLD.hAt(x, z), kind: k % 3 === 2 ? 1 : 0, on: true, back: 0 }); k++; }
}
function onCrate(ev) {
  const c = G.crates[ev.k | 0]; if (!c) return; if (ev.on) { c.on = true; return; } c.on = false; c.back = 40;
  const e = G.byId.get(ev.id); if (!e) return;
  fxTimed(4, c.x, c.y + .2, c.z, 5, 5, .5, 2.4, 1.2, .9, .5, { ground: true }); mwSfx('coin', c.x, c.z, .9);
  if (e.local) { if (c.kind) { e.boost = 14; e.heat = 0; e.cool = Math.min(3, e.cool + 1); if (e === G.me) setBanner('OVERCHARGE', 2); } else { mendMech(e, maxHp(e) * .5); if (e === G.me) setBanner('ARMOUR PATCHED', 2); } }
}
function updateCrates(dt) {
  for (const c of G.crates) {
    if (!c.on) { if (NET.host) { c.back -= dt; if (c.back <= 0) { const ev = { t: 'pk', k: c.id, on: 1 }; onCrate(ev); NET.send(ev); } } continue; }
    if (dist2(c.x, c.z, G.focus.x, G.focus.z) < G.viewR * G.viewR) { MK.crate.put(xf(_M[0], null, c.x, c.y + .9 + Math.sin(G.t * 2 + c.id) * .15, c.z, 0, G.t * .8 + c.id, 0), 0, c.kind ? [2.2, .9, .3] : null); FX.add.push(c.x, c.y + .9, c.z, 3.2, 3.2, 0, 0, c.kind ? 1.6 : .3, c.kind ? .7 : 1.4, c.kind ? .2 : .7, .25 + .1 * Math.sin(G.t * 3), 2, 0, 0, 0); }
    for (const e of G.ents) { if (!e.local || !e.alive || e.kind !== 'mech' || dist2(e.x, e.z, c.x, c.z) > 5.5) continue; if (!c.kind && e.hp >= maxHp(e)) continue; if (NET.host) { const ev = { t: 'pk', k: c.id, id: e.id }; onCrate(ev); NET.send(ev); } else if (!c.asked || G.t - c.asked > 1) { c.asked = G.t; NET.send({ t: 'take', k: c.id, id: e.id }); } break; }
  }
}

// ---- machines someone else owns: eased toward what they last said
function simRemote(e, dt) {
  const n = e.net; if (!n) return;
  n.x += n.vx * dt; n.z += n.vz * dt; const k = 1 - Math.exp(-dt * 12);
  e.x += (n.x - e.x) * k; e.z += (n.z - e.z) * k; e.y += (n.y - e.y) * k; e.yaw = angDamp(e.yaw, n.yaw, 12, dt); e.tw = angDamp(e.tw, n.tw, 14, dt); e.pitch = damp(e.pitch, n.pitch, 12, dt);
  e.vx = n.vx; e.vz = n.vz; e.air = n.air; e.jetOn = damp(e.jetOn, n.jet ? 1 : 0, 12, dt); e.spHit = Math.max(0, e.spHit - dt * 3); stepWalk(e, dt);
}
// fog of war: a machine that is not on your side is seen only within sensor reach of you or one of your side (an ECM suite halves it)
function sensed(e) { const me = G.me; if (!me || e === me || (e.team && e.team === me.team)) return true; const r = e.eqp === 'ecm' ? 45 : 85, r2 = r * r; for (const o of G.ents) if ((o === me || (o.team && o.team === me.team && o.kind === 'mech')) && (o.alive || o === me) && dist2(o.x, o.z, e.x, e.z) < r2) return true; return false; }
function drawEnt(e) {
  const d2 = dist2(e.x, e.z, G.focus.x, G.focus.z); e.seen = d2 < G.viewR * G.viewR && sensed(e) ? 1 : 0; if (!e.seen || !e.alive) return;
  rigEnt(e); const mh = maxHp(e);
  if (e.shield > 0) FX.add.push(e.x, e.y + e.C.h * .5, e.z, e.C.h * 1.7, e.C.h * 1.7, 0, 0, .3, 1.2, 2, .25 + .15 * Math.sin(G.t * 20), 2, 0, 0, 0);
  if (e.spM && e.sp > 0) FX.add.push(e.x, e.y + e.C.h * .5, e.z, e.C.h * 1.6, e.C.h * 1.6, 0, 0, .25, .9, 1.9, .07 + .4 * e.spHit, 2, 0, 0, 0);
  if (e.boost > 0 && rnd() < .3) fxPart(e.x + rr(-1, 1), e.y + rr(.5, 3), e.z + rr(-1, 1), 0, rr(1, 2), 0, .5, .08, 2.4, 1, .3, { drag: .3 });
  if (e.hp < mh * .4 && rnd() < .12) fxSmoke(e.x + rr(-.4, .4), e.y + e.C.h * .7, e.z + rr(-.4, .4), 0, rr(1, 2), 0, rr(.8, 1.5), .5, 1, .12, .12, .12, .5, { drag: .4 });
  if ((e.shut > 0 || e.heat > 90) && rnd() < .3) fxSmoke(e.x + rr(-.5, .5), e.y + e.C.h * .8, e.z + rr(-.5, .5), 0, rr(1, 2.4), 0, .8, .5, 1, .7, .7, .75, .35, { drag: .4 });
  if (e !== G.me || e.hp < mh) G.hbars.push({ x: e.x, y: e.y + e.C.h + .7, z: e.z, f: sat(e.hp / mh), w: e.kind === 'mech' ? 2.4 : 1.8, me: e === G.me || (G.me && e.team && e.team === G.me.team), c: e.tint, sp: e.spM ? sat(e.sp / e.spM) : 0 });
}
