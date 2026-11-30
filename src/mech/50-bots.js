// CINDERSTRIDE: who else is out there. Bot pilots (the same mechs, the same controls, driven by this file), sentry guns at the places,
// tank drones on the roads. The host runs them all.
function losClear(ax, ay, az, bx, by, bz) { for (let k = 1; k < 8; k++) { const u = k / 8, x = lerp(ax, bx, u), z = lerp(az, bz, u); if (lerp(ay, by, u) < mwGround(x, z)) return false; } return true; }
function botTarget(e, range, mechsOnly) {
  let best = null, bs = 1e9;
  for (const o of G.ents) {
    if (o === e || !o.alive || o.shield > 1.5 || !foes(e, o)) continue; if (o.kind !== 'mech' && (mechsOnly || e.kind !== 'mech' || !(e.ai && e.ai.hitBy === o.id))) continue;
    const d = Math.hypot(o.x - e.x, o.z - e.z); if (d > range) continue; const sc = d * (e.ai && e.ai.hitBy === o.id ? .55 : 1) * (o.hp < o.C.hp * .35 ? .75 : 1); if (sc < bs) { bs = sc; best = o; }
  }
  return best;
}
function botThink(e, dt) {
  const A = e.ai, I = e.in, C = e.C, W1 = WPN[(e.wp.find(w => w.grp === 1) || e.wp[0]).k]; A.tk -= dt; A.errT -= dt; A.strafeT -= dt; A.jump = Math.max(0, A.jump - dt);
  if (A.errT <= 0) { A.errT = rr(.5, .9); A.skill = SKILL_ERR[G.skill] * A.sk * Math.max(.6, 1 - (G.mode === 'hold' ? G.wave * .04 : 0)); A.ex = rr(-1, 1) * A.skill; A.ez = rr(-1, 1) * A.skill; }
  if (A.strafeT <= 0) { A.strafeT = e.ci === 0 ? rr(.8, 1.8) : rr(1.6, 4); A.strafe = rnd() < .5 ? -1 : 1; }
  if (G.skill >= 2 && A.tk <= 0 && e.fuel > .4) for (const s of G.shots) if (s.k === 'missile' && s.tg === e.id && s.track && dist2(s.x, s.z, e.x, e.z) < 200) { A.jump = .45; A.strafe = -A.strafe; break; }
  if (A.tk <= 0) {
    A.tk = rr(.25, .4) * (G.skill === 0 ? 1.6 : 1); A.tgt = botTarget(e, 62); e.tgt = A.tgt ? A.tgt.id : null; if (e.heat > 86 && e.cool > 0 && rnd() < .4) mechCoolant(e); A.see = A.tgt ? losClear(e.x, e.y + C.h * .7, e.z, A.tgt.x, A.tgt.y + A.tgt.C.h * .6, A.tgt.z) : false;
    const hurtBad = e.hp < C.hp * .32; let goal = null;
    if (hurtBad) { let bd = 150; for (const p of WLD.pois) for (const q of p.pads) { const d = Math.hypot(q.x - e.x, q.z - e.z); if (d < bd) { bd = d; goal = q; } } A.flee = !!goal; } else A.flee = false;
    if (!goal && A.tgt && !A.see) goal = A.tgt;
    if (!goal && !A.tgt && (G.mode !== 'ffa' || A.hunt)) { let bd = 1e9; for (const o of G.ents) if (o.alive && o.kind === 'mech' && foes(e, o)) { const d = dist2(o.x, o.z, e.x, e.z); if (d < bd) { bd = d; goal = o; } } }
    if (!goal && !A.tgt) { if (!A.roam || Math.hypot(A.roam.x - e.x, A.roam.z - e.z) < 12) { const near = WLD.pois.filter(p => Math.hypot(p.x - e.x, p.z - e.z) < 190 && Math.hypot(p.x - e.x, p.z - e.z) > 20); A.roam = near.length ? near[Math.floor(rnd() * near.length)] : WLD.pois[Math.floor(rnd() * WLD.pois.length)]; A.path = null; } goal = A.roam; }
    if (goal) { A.pt -= 1; if (!A.path || A.pt <= 0 || A.goal !== goal) { A.goal = goal; A.pt = 12; A.path = WLD.path(e.x, e.z, goal.x, goal.z); } } else A.path = null;
    const moved = Math.hypot(e.x - A.lx, e.z - A.lz); A.lx = e.x; A.lz = e.z;
    if (A.want > .5 && moved < .35) { A.stuck++; if (A.stuck >= 2) { A.jump = .7; A.side = rnd() < .5 ? -1 : 1; A.sideT = 1.2; } if (A.stuck >= 5) { A.path = null; A.roam = null; A.stuck = 0; } } else A.stuck = 0;
  }
  let mx = 0, mz = 0; const T = A.tgt;
  if (A.path && A.path.length) { let p = A.path[0]; while (A.path.length > 1 && Math.hypot(p[0] - e.x, p[1] - e.z) < 3.4) { A.path.shift(); p = A.path[0]; } const dx = p[0] - e.x, dz = p[1] - e.z, l = Math.hypot(dx, dz); if (l > 1.2) { mx = dx / l; mz = dz / l; } else if (A.path.length === 1) A.path = null; }
  if (T && A.see && !A.flee) {
    const dx = T.x - e.x, dz = T.z - e.z, d = Math.hypot(dx, dz) || 1, want = Math.min(e.r1, 46) * A.rangeK, px = -dz / d * A.strafe, pz = dx / d * A.strafe;
    const push = d > want * 1.15 ? 1 : d < want * .6 ? -1 : 0; const sk = e.ci === 0 ? 1.6 : .8; mx = dx / d * push + px * sk; mz = dz / d * push + pz * sk;
  }
  if (A.sideT > 0) { A.sideT -= dt; const ox = mx; mx = mx * .3 - mz * A.side; mz = mz * .3 + ox * A.side; }
  A.want = Math.hypot(mx, mz); I.mx = mx; I.mz = mz; I.jump = A.jump > 0 && e.fuel > .15;
  I.f1 = I.f2 = I.f3 = false;
  if (T) {
    const d = Math.hypot(T.x - e.x, T.z - e.z), lead = W1.speed ? d / W1.speed : 0, er = A.skill ? (.5 + d * .045) : 0;
    I.ax = T.x + T.vx * lead + A.ex * er; I.az = T.z + T.vz * lead + A.ez * er; I.ay = T.y + T.C.h * .55;
    const on = Math.abs(angDiff(e.tw, Math.atan2(I.ax - e.x, I.az - e.z))) < .16;
    if (A.see && on && d < Math.min(e.r1, e.r2) * .55 && e.heat < 35 && G.skill > 0) I.f3 = true;
    if (A.see && on) { if (d < e.r1 * .98 && e.heat < 80 - W1.heat) I.f1 = true; if (d < e.r2 * .95 && d > 7 && e.heat < 60) I.f2 = true; }
  } else if (A.want > .1) { I.ax = e.x + mx * 20; I.az = e.z + mz * 20; I.ay = e.y + 2; }
}
function addBot(i) {
  const ci = (i * 7 + 1) % 4, C = MECH_CLS[ci]; let team = 0;
  if (G.mode === 'hold') team = 2; else if (G.mode === 'team') { const n = [0, 0, 0]; for (const o of G.ents) if (o.kind === 'mech') n[o.team]++; team = n[1] <= n[2] ? 1 : 2; }
  const e = addEnt({ id: 'b' + i, ci, name: BOT_NAMES[i % BOT_NAMES.length], bot: true, local: true, own: NET.id, team, lo: i % 4 === 3 ? C.lo : C.alts[i % 3] });
  e.ai = { tk: rnd() * .3, errT: 0, strafeT: 0, strafe: 1, ex: 0, ez: 0, sk: rr(.8, 1.25), hunt: rnd() < .75, skill: 1, rangeK: ci === 0 ? rr(.82, .95) : rr(.5, .75), jump: 0, pt: 0, stuck: 0, lx: 0, lz: 0, want: 0, side: 1, sideT: 0, path: null, roam: null, tgt: null };
  spawnEnt(e); return e;
}
function spawnNeutrals() {
  let k = 0;
  for (const p of WLD.pois) for (const t of p.turrets) { const e = addEnt({ id: 't' + (k++), kind: 'sentry', name: 'SENTRY', local: true, own: NET.id, home: t }); e.ai = { tk: rnd(), tgt: null }; spawnEnt(e); e.tw = rnd() * TAU; }
  const rs = WLD.roads.slice().sort((a, b) => b.pts.length - a.pts.length).slice(0, 5);
  rs.forEach((rd, i) => { const at = Math.floor(rd.pts.length * (.3 + .1 * i)), e = addEnt({ id: 'k' + i, kind: 'tank', name: 'TANK DRONE', local: true, own: NET.id, home: { x: rd.pts[at][0], z: rd.pts[at][1] } }); e.ai = { tk: rnd(), tgt: null, rd, at, dir: i & 1 ? 1 : -1 }; spawnEnt(e); });
}
function simNeutral(e, dt) {
  const A = e.ai, C = e.C; e.cd1 -= dt; e.flash = Math.max(0, e.flash - dt * 5); A.tk -= dt;
  if (A.tk <= 0) { A.tk = .4; const t = botTarget(e, WPN[C.w1].range, true); A.tgt = t && losClear(e.x, e.y + 1.8, e.z, t.x, t.y + t.C.h * .6, t.z) ? t : null; }
  if (e.kind === 'tank') {
    const rd = A.rd, n = rd.pts.length; let p = rd.pts[A.at];
    if (Math.hypot(p[0] - e.x, p[1] - e.z) < 1.2) { A.at += A.dir; if (A.at < 24 || A.at > n - 25) { A.dir = -A.dir; A.at += A.dir * 2; } p = rd.pts[A.at]; }
    const want = Math.atan2(p[0] - e.x, p[1] - e.z), d = angDiff(e.yaw, want); e.yaw += clamp(d, -C.turn * dt, C.turn * dt);
    const sp = C.speed * (Math.abs(d) < .6 ? 1 : .25) * (A.tgt ? .5 : 1); e.vx = Math.sin(e.yaw) * sp; e.vz = Math.cos(e.yaw) * sp; e.x += e.vx * dt; e.z += e.vz * dt;
    for (const o of G.ents) { if (o === e || !o.alive || o.kind !== 'mech') continue; const ox = e.x - o.x, oz = e.z - o.z, dd = Math.hypot(ox, oz), m = (C.r + o.C.r) * .8; if (dd < m && dd > 1e-4) { e.x += ox / dd * (m - dd) * .3; e.z += oz / dd * (m - dd) * .3; } }
    const g = mwGround(e.x, e.z); e.y = damp(e.y, g, 12, dt); e.tilt = damp(e.tilt || 0, Math.atan2(g - mwGround(e.x + Math.sin(e.yaw) * 2, e.z + Math.cos(e.yaw) * 2), 2), 6, dt);
    if (e.seen && rnd() < dt * 6) fxDust(e.x - Math.sin(e.yaw) * 2.6, e.y, e.z - Math.cos(e.yaw) * 2.6, 1, .8, { a: .3 });
  }
  const T = A.tgt, I = e.in; I.f1 = false;
  if (T) { const d = Math.hypot(T.x - e.x, T.z - e.z), lead = d / WPN[C.w1].speed; I.ax = T.x + T.vx * lead; I.az = T.z + T.vz * lead; I.ay = T.y + T.C.h * .5; const ay = Math.atan2(I.ax - e.x, I.az - e.z), dy = angDiff(e.tw, ay); e.tw += clamp(dy, -C.twist * dt, C.twist * dt); if (Math.abs(dy) < .1 && e.cd1 <= 0) fireWeapon(e, C.w1, 1); }
  else if (e.kind === 'tank') e.tw = angDamp(e.tw, e.yaw, 2, dt); else e.tw += dt * .35;
}
