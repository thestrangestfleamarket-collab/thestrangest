// EMBER BOWL: the game on the table: FOURTH & LONG's rules stepped sixty times a second, the keys and buttons, each player's pose from what the game says he is doing, the officials and the benches, the ball, the marks, the camera
const G = { phase: 'rise', t: 0, paused: false, speed: 1, hbars: [], user: 0, tab: 'RUN', page: 0, aim: null, banner: null, pad: { x: 0, z: 0, sprint: false }, btn: {}, was: {}, acc: 0, menu: false, night: 0, opt: { lvl: 1, mode: 'game', qlen: 180 } };
const CAM = { yaw: 0, elev: 33 * PI / 180, dist: 90, x: 0, y: 0, z: 0, zoom: 1.4, base: 27, aspect: 1.6 };
let sim = null, snd = null;
const NUMS = { QB: [1, 19], K: [1, 19], P: [1, 19], WR: [80, 89], TE: [80, 89], HB: [20, 39], FB: [40, 49], C: [50, 59], LG: [60, 69], RG: [60, 69], LT: [70, 79], RT: [70, 79], DE: [90, 99], DT: [90, 99], OLB: [50, 59], MLB: [50, 59], CB: [20, 39], FS: [20, 49], SS: [20, 49] };
const ST = [], EXTRA = [], KEYS = new Set(), LINEMEN = /^(C|LG|RG|LT|RT|DE|DT)$/, SMALL = /^(QB|WR|CB|FS|SS|K|P)$/, MK = {}, TIMED = { down: .32, dive: .3, jump: .58, throw: .42, kick: .5 };
const _gs = new THREE.Vector3(MU * .78, MU * .78, MU * .78), _gm = new THREE.Matrix4(), _gq = new THREE.Quaternion(), _gv = new THREE.Vector3(), _g1 = new THREE.Vector3(1, 1, 1), _ge = new THREE.Euler();
function newGame() {
  const o = G.opt; sim = new FB.Game({ seed: HASH.seed ? +HASH.seed : Date.now() % 1e6, qlen: o.qlen, lvl: o.lvl, mode: o.mode, names: [TEAMS[0].name, TEAMS[1].name], ...(HASH.noko ? { ko: false } : {}) });
  ST.length = 0; for (let i = 0; i < 22; i++) ST.push({ ph: i * 1.3, pose: 'stand', from: '', bl: 1, k: 0, yaw: 0, thr: 0, kick: 0, juke: 0, skin: .45 + h2(i, 7, 3) * .6, num: 0 });
  G.tab = 'RUN'; G.page = 0; G.aim = null; G.banner = null; G.menu = false; sim.wx.wet = NIGHTS[G.night][2]; sim.wx.wind = NIGHTS[G.night][3];
}
// who is not in the play: two officials who keep up with it, and each side's bench on the near sideline
function initExtras() {
  for (let i = 0; i < 2; i++) EXTRA.push({ ref: i, team: 2, x: 0, z: 0, yaw: 0, ph: i, sp: 0, skin: .5 + i * .4 });
  for (const t of [0, 1]) for (let i = 0; i < 7; i++) EXTRA.push({ team: t, x: (t ? 1 : -1) * (4 + i * 1.9) * MU, z: FW + (3.4 + (i % 2) * .7) * MU, yaw: PI, ph: i * 2.1, sp: 0, skin: .45 + h2(i, t, 9) * .6, bench: true, num: 2 + Math.floor(h2(i, t, 4) * 97) });
}
function initMarks() {
  const basic = (c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0], c[1], c[2]), transparent: true, opacity: .85, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const ring = (c, a, b) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 20).rotateX(-HPI), basic(c)); m.visible = false; m.renderOrder = 2; R.scene.add(m); return m; };
  MK.ctl = ring([1.2, .95, .2], .34, .42); MK.ball = ring([1.6, .6, .1], .46, .56); MK.land = ring([1.5, .3, .15], .3, .44);
  const strip = (c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.1, FW * 2).rotateX(-HPI), basic(c)); m.position.y = .045; m.renderOrder = 1; R.scene.add(m); return m; };
  MK.los = strip([.25, .6, 1.4]); MK.gain = strip([1.4, 1.1, .2]);
  MK.rec = []; for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(.11, 0), basic([.3, 1.2, .4])); m.visible = false; R.scene.add(m); MK.rec.push(m); }
}
function banner(text, team, dur = 2.6) { G.banner = { text, team, t: 0, dur }; }
function gameEvents() {
  for (const e of sim.ev) { const off = sim.poss === G.user, b = sim.ball, bx = b.x * YD, bz = b.z * YD;
    if (e.t === 'lineup') { if (!sim.isKO) snd.call && snd.call(); }
    else if (e.t === 'snap') snd.snap();
    else if (e.t === 'throw') { snd.swish(); ST[sim.qb].thr = TIMED.throw; }
    else if (e.t === 'catch') { snd.catch(); snd.cheer(.12, 1); STAD.cheer = Math.max(STAD.cheer, .5); XR.buzz(.5, 50); }
    else if (e.t === 'move' && (e.m === 'jukeL' || e.m === 'jukeR')) { ST[e.id].juke = .3; ST[e.id].side = e.m === 'jukeL' ? 1 : -1; fxDust(sim.P[e.id].x * YD, .05, sim.P[e.id].z * YD, 3, .3, { c: [.3, .36, .22] }); }
    else if (e.t === 'tackle' || e.t === 'miss') { const f = e.f === undefined ? (e.t === 'tackle' ? .85 : .3) : e.f; snd.hit(f); fxDust(bx, .1, bz, e.t === 'tackle' ? 8 : 3, .5, { c: [.3, .34, .24] }); for (let i = 0; i < (e.t === 'tackle' ? 7 : 2); i++) fxPart(bx, .1, bz, rr(-2, 2), rr(1.5, 4), rr(-2, 2), rr(.5, .9), rr(.03, .05), .16, .3, .12, { grav: 9, bounce: .2 }); if (e.t === 'tackle') { FX.shake = Math.min(1, FX.shake + .4 * f); XR.buzz(f, 110); } }
    else if (e.t === 'kick' || e.t === 'kickoff') { snd.kick(); if (b.by >= 0 && ST[b.by]) ST[b.by].kick = TIMED.kick; fxDust(bx, .05, bz, 4, .4, { c: [.3, .36, .22] }); if (e.t === 'kickoff') STAD.cheer = 1; }
    else if (e.t === 'whistle') snd.whistle();
    else if (e.t === 'flag' || e.t === 'timeout') { snd.whistle(true); banner(e.t === 'flag' ? 'FLAG' : 'TIMEOUT', sim.poss, 2); }
    else if (e.t === 'td' || e.t === 'fgood') { snd.cheer(.5, 4); STAD.cheer = 4; banner(e.t === 'td' ? 'TOUCHDOWN!' : "IT'S GOOD!", sim.poss, 4); G.party = 3; G.partyX = bx; lightFlash(bx, 2.5, bz, 0xffb060, 420, 1.2, 30); XR.buzz(1, 300); }
    else if (e.t === 'first') { snd.cheer(.2, 1.5); STAD.cheer = Math.max(STAD.cheer, 1.2); banner('FIRST DOWN', sim.poss, 2); }
    else if (e.t === 'int') { off ? (snd.groan && snd.groan(.3)) : snd.cheer(.3, 2); STAD.cheer = 1.5; banner('INTERCEPTED!', 1 - sim.poss, 3); }
    else if (e.t === 'fumble') { snd.groan && snd.groan(.3); banner('FUMBLE!', sim.poss, 2.4); }
    else if (e.t === 'inc' || e.t === 'drop' || e.t === 'fmiss') snd.groan && snd.groan(.2); }
  sim.ev.length = 0;
}
function tabFix() { const ok = sim.poss === G.user ? ['RUN', 'SHORT', 'DEEP', 'KICK'] : ['ZONE', 'MAN', 'BLITZ']; if (!ok.includes(G.tab)) { G.tab = ok[0]; G.page = 0; } return ok; }
function playList() { return (sim.poss === G.user ? FB.OFFENSE : FB.DEFENSE).map((p, i) => [p, i]).filter(([p]) => p.cat === G.tab); }
// what the buttons do at each moment of a play: a snaps, jukes, dives; b the other play, a spin, the next defender; x dives or hits; y jumps
function gameInput() {
  const b = G.btn, P = {}; for (const n in b) if (b[n] && !G.was[n]) P[n] = true; for (const n in G.tapped || {}) P[n] = true; G.tapped = {}; G.was = Object.assign({}, b);   // a key tapped between two frames still counts
  if (P.menu) G.menu = !G.menu; if (G.menu) return;
  const off = sim.poss === G.user, ph = sim.phase, me = sim.ctl >= 0 ? sim.P[sim.ctl] : null, car = me && me.id === sim.carrier, canPass = off && sim.canThrow() && sim.ctl === sim.qb;
  sim.in.x = G.pad.x; sim.in.z = G.pad.z; sim.in.sprint = !!G.pad.sprint;
  if (ph === 'call') { tabFix(); if (P.tab) { const ok = tabFix(); G.tab = ok[(ok.indexOf(G.tab) + 1) % ok.length]; G.page = 0; } for (let i = 0; i < 6; i++) if (P['n' + i]) { const L = playList(), pages = Math.ceil(L.length / 6), e = L[(G.page % pages) * 6 + i]; if (e) sim.pick(G.user, e[1]); } if (P.a && sim.tip && sim.tip[G.user] >= 0) sim.pick(G.user, sim.tip[G.user]); }
  else if (ph === 'pre') { if (P.a) off ? sim.snap() : sim.hurry(); if (P.b) off ? sim.audible() : sim.switchCtl(); }
  else if (ph === 'dead') { if (P.a) sim.skip(); }
  else if (ph === 'over') { if (P.a) newGame(); }
  else if (ph === 'live' && me) {
    if (canPass && P.b) sim.throwAway();
    if (car && !(me.id === sim.qb && sim.canThrow() && !sim.past)) { if (P.a) sim.act(G.pad.z * sim.dir(me.team) > 0 ? 'jukeR' : 'jukeL'); if (P.b) sim.act('spin'); if (P.x) sim.act('dive'); if (P.y) sim.act('hurdle'); if (P.s) sim.act('stiff'); }
    else if (!car && me.team !== sim.carrierTeam()) { if (P.a) sim.act('dive'); if (P.b) sim.switchCtl(); if (P.x) sim.act('hit'); if (P.y) sim.act('jump'); }
    else if (P.y) sim.act('jump'); }
  if (G.aim && (!G.aim.held || G.t - G.aim.t > .3)) { if (sim.phase === 'live') sim.throwTo(G.aim.id, G.t - G.aim.t < .22, null); G.aim = null; }
}
// a press on the grass: with the ball in the quarterback's hand, the nearest receiver to the spot is thrown to (a tap lobs it, a hold is a bullet)
function fieldPress(x, z) { if (G.menu || sim.phase !== 'live' || sim.poss !== G.user || !sim.canThrow() || sim.ctl !== sim.qb) return false; let best = null, bd = 10; for (const p of sim.team(G.user)) { if (!p.elig) continue; const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } } if (!best) return false; G.aim = { id: best.id, t: G.t, held: true }; return true; }
function fieldRelease() { if (G.aim) G.aim.held = false; }
function setPose(st, pose) { if (pose === st.pose) return; st.from = st.pose; st.pose = pose; st.bl = 0; st.k = 0; }
function drawGame(dt) {
  const b = sim.ball, live = sim.phase === 'live', td = sim.phase === 'dead' && sim.result && sim.result.k === 'td' && sim.downed >= 0 ? sim.P[sim.downed].team : -1; let hand = null;
  for (const p of sim.P) { const st = ST[p.id], sp = Math.hypot(p.vx, p.vz), down = p.st === 'down'; st.ph += dt * sp * 1.75; st.thr = Math.max(0, st.thr - dt); st.kick = Math.max(0, st.kick - dt); st.juke = Math.max(0, st.juke - dt);
    let pose = sp > .6 ? 'run' : 'stand';
    if (down) pose = 'down'; else if (p.mv === 'dive' || p.mv === 'hit') pose = 'dive'; else if (p.mv === 'jump' || p.mv === 'hurdle') pose = 'jump'; else if (p.mv === 'stiff') pose = 'stiff'; else if (st.juke > 0) pose = 'juke';
    else if (st.kick > 0) pose = 'kick'; else if (st.thr > 0) pose = 'throw'; else if ((G.aim && p.id === sim.qb) || sim.windId === p.id) pose = 'aim';
    else if (b.st === 'air' && b.tgt === p.id && b.land && b.land.T - b.land.t < .45) pose = 'catch';
    else if (td === p.team) pose = 'cheer'; else if (live && (p.job === 'block' || p.blk >= 0) && sp < 4) pose = 'block';
    else if (sim.phase === 'pre' && !sim.isKO && sp < .5) pose = p.id === sim.qb ? (sim.play && sim.play.gun ? 'ready' : 'under') : LINEMEN.test(p.role) ? 'stance' : 'ready';
    setPose(st, pose); st.bl = Math.min(1, st.bl + dt / .14); st.k = Math.min(1, st.k + dt / (TIMED[pose] || .3));
    st.yaw = angDamp(st.yaw, HPI - p.face - (p.mv === 'spin' ? (0.45 - p.mvT) * 14 : 0), 14, dt);
    if (!st.num || st.role !== p.role) { st.role = p.role; const r = NUMS[p.role] || [20, 49]; st.num = r[0] + Math.floor(h2(p.id, p.team, 5) * (r[1] - r[0] + 1)); }
    const held = b.st === 'held' && b.by === p.id, big = LINEMEN.test(p.role), small = SMALL.test(p.role);
    const h = rigPlayer({ x: p.x * YD, y: .03 + (p.y || 0) * YD, z: p.z * YD, yaw: st.yaw, ph: st.ph, mv: down ? 0 : Math.min(1, sp / 7), pose: st.pose, from: st.from, bl: st.bl, k: st.k, team: p.team, hold: held, s: (big ? 1.3 : small ? 1.2 : 1.25) * MU, wide: big ? 1.18 : small ? .94 : 1, t: G.t, skin: st.skin, side: st.side, num: st.num });
    if (held && !down) hand = h.clone(); }
  // the officials jog with the play, one behind the offense and one on the far sideline; the benches stand, and jump when their side scores
  for (const e of EXTRA) { let pose = 'stand';
    if (e.ref !== undefined) { const d = sim.dir(sim.poss), tx = e.ref ? clamp(b.x, -55, 55) * YD : clamp(sim.los - d * 14, -57, 57) * YD, tz = e.ref ? -FW + .8 : clamp(b.z * .4, -8, 8) * YD, dx = tx - e.x, dz = tz - e.z, l = Math.hypot(dx, dz), v = Math.min(l * 3, 3.2); e.sp = v;
      if (l > .05) { e.x += dx / l * v * dt; e.z += dz / l * v * dt; e.yaw = angDamp(e.yaw, v > .5 ? Math.atan2(dx, dz) : Math.atan2(b.x * YD - e.x, b.z * YD - e.z), 8, dt); } e.ph += dt * v * 3.6; pose = v > .5 ? 'run' : td >= 0 ? 'jump' : 'arms'; }
    else pose = td === e.team ? 'cheer' : (e.ph % 3 < 1 ? 'arms' : 'stand');
    rigPlayer({ x: e.x, y: .03, z: e.z, yaw: e.yaw, ph: e.ph, mv: e.ref !== undefined ? Math.min(1, e.sp / 3) : 0, pose, bl: 1, k: td >= 0 ? (G.t * 1.6) % 1 : 0, team: e.team, s: 1.2 * MU, t: G.t, skin: e.skin, num: e.num }); }
  // the ball: in its carrier's hand, else where the game has it, turned along its flight
  if (hand) _gm.compose(hand, _gq.setFromEuler(_ge.set(0, ST[b.by].yaw, 0)), _gs);
  else { const fly = b.st === 'air' || b.st === 'kick' || b.st === 'loose', sp = Math.hypot(b.vx, b.vz); _ge.set(fly ? -Math.atan2(b.vy, sp || 1) + (b.st !== 'air' ? G.t * 11 : 0) : 0, sp > .2 ? Math.atan2(b.vx, b.vz) : 0, b.st === 'air' ? G.t * 30 : 0, 'YXZ'); _gm.compose(_gv.set(b.x * YD, Math.max(.06, .03 + b.y * YD), b.z * YD), _gq.setFromEuler(_ge), _gs);
    if (b.st === 'air' && rnd() < dt * 40) fxPart(_gv.x, _gv.y, _gv.z, 0, 0, 0, .28, .02, 1.2, .9, .5, {}); }
  PK.ball.put(_gm, 0, null);
  // the marks: your man, whoever has the ball, where a pass will come down, the line and the line to gain, the receivers (green open, red covered)
  const at = (m, p, y = .05) => { m.visible = !!p; if (p) m.position.set(p.x * YD, y, p.z * YD); };
  at(MK.ctl, sim.ctl >= 0 && sim.phase !== 'call' && sim.phase !== 'over' ? sim.P[sim.ctl] : null); at(MK.ball, live && sim.carrier >= 0 && sim.carrier !== sim.ctl ? sim.P[sim.carrier] : null, .06); at(MK.land, b.st === 'air' && b.land ? b.land : null, .07);
  const lines = (sim.phase === 'pre' || sim.phase === 'call' || live) && !sim.past && !sim.isKO, gain = lines && Math.abs(sim.first) < 50; MK.los.visible = lines; MK.gain.visible = gain; MK.los.position.x = sim.los * YD; MK.gain.position.x = sim.first * YD;
  STAD.sticks[0].visible = lines; STAD.sticks[1].visible = gain; STAD.sticks[0].position.x = sim.los * YD; STAD.sticks[1].position.x = sim.first * YD;
  let k = 0; if (live && sim.poss === G.user && sim.canThrow() && sim.ctl === sim.qb) for (const r of sim.team(G.user)) { if (!r.elig || k > 4) continue; const m = MK.rec[k++], op = sim.open(r, .5); m.visible = true; m.position.set(r.x * YD, 1.25 + .05 * Math.sin(G.t * 4 + k), r.z * YD); m.rotation.y = G.t * 2; m.material.color.setRGB(op > 3.5 ? .3 : op > 2 ? 1.4 : 1.5, op > 3.5 ? 1.3 : op > 2 ? 1.0 : .25, op > 3.5 ? .4 : .15); }
  for (; k < 5; k++) MK.rec[k].visible = false;
  // a score: sparks and embers go up behind the end zone for a few seconds
  if (G.party > 0) { G.party -= dt; if (rnd() < dt * 5) { const x = G.partyX + rr(-3, 3), z = rr(-FW, FW), y = rr(4, 9), c = TEAMS[sim.poss].jersey; fxSparks(x, y, z, 26, rr(3, 6), c[0] * 5 + .4, c[1] * 5 + .3, c[2] * 5 + .2, {}); lightFlash(x, y, z, 0xffc070, 160, .5, 18); } if (rnd() < dt * 9) fxEmbers(G.partyX + rr(-2, 2), .3, rr(-FW, FW), 6, 1.5); }
}
function gameStep(rdt) {
  G.t += rdt; SH.uTime.value = G.t;
  beginParts(); updateFX(rdt, G.t);
  if (!G.paused) { gameInput(); if (!G.menu) { G.acc += rdt; let n = 0; while (G.acc >= 1 / 60 && n++ < 6) { sim.step(1 / 60); G.acc -= 1 / 60; gameEvents(); } if (n > 5) G.acc = 0; } }
  drawGame(G.paused || G.menu ? 0 : rdt); updateStadium(rdt);
  if (G.banner) { G.banner.t += rdt; if (G.banner.t > G.banner.dur) G.banner = null; }
  // the camera keeps the play in the middle of the picture, closer while it runs, wider for a kick or a long pass
  const b = sim.ball, focus = sim.phase === 'call' || sim.phase === 'pre' ? sim.los + sim.dir(sim.poss) * 4 : sim.carrier >= 0 ? sim.P[sim.carrier].x : b.x, tx = clamp(focus * YD, -FL + 5, FL - 5);
  CAM.x = damp(CAM.x, tx, 2.6, rdt); CAM.z = damp(CAM.z, sim.phase === 'live' ? clamp(b.z * YD * .3, -2.5, 2.5) - .4 : -.4, 2, rdt); CAM.y = .5;
  const uz = G.zoom || 1, foc = sim.ctl >= 0 ? sim.P[sim.ctl] : null; if (uz > 1.3 && foc) { const k = smooth(1.3, 3, uz); CAM.x = damp(CAM.x, lerp(tx, foc.x * YD, k), 4, rdt); CAM.z = damp(CAM.z, lerp(CAM.z, foc.z * YD, k), 4, rdt); } CAM.elev = damp(CAM.elev, lerp(33, 21, smooth(1.5, 4, uz)) * PI / 180, 3, rdt);
  CAM.zoom = uz * damp(CAM.zoomB = CAM.zoomB || 1.4, sim.phase === 'live' ? (b.st === 'kick' || b.st === 'air' ? 1.7 : 2.5) : sim.phase === 'call' || sim.phase === 'over' ? 1.6 : 2.3, 1.6, rdt); CAM.zoomB = CAM.zoom / uz;
  if (STAD.moon) { LT.moon.target.position.set(CAM.x, 0, 0); LT.moon.position.set(CAM.x + STAD.moon[0], STAD.moon[1], STAD.moon[2]); }
  updateLights(rdt, G.t, CAM.x, CAM.z); collectMistLights(); endParts(); endFX();
}
const _cr = new THREE.Vector3(), _cu = new THREE.Vector3(), _cd = new THREE.Vector3(), _ct = new THREE.Vector3();
// CINDERWATCH's camera: looking down from one side, its picture snapped to whole pixels of the small frame it draws
function applyCamera() {
  const cam = R.cam, e = CAM.elev, sy = Math.sin(CAM.yaw), cy = Math.cos(CAM.yaw);
  _cd.set(Math.cos(e) * sy, Math.sin(e), Math.cos(e) * cy); _cr.set(cy, 0, -sy); _cu.set(-Math.sin(e) * sy, Math.cos(e), -Math.sin(e) * cy);
  const aspect = R.dw / R.dh, base = Math.max(R.viewH, lerp(R.fitTall, R.fitW, smooth(.62, 1.15, aspect)) / aspect), vh = base / CAM.zoom;
  CAM.base = base; CAM.aspect = aspect; R.px = vh / R.ih; R.viewW = vh * aspect; R.dofScale = base / R.viewH / CAM.zoom;
  _ct.set(CAM.x, CAM.y, CAM.z).addScaledVector(_cr, FX.shakeX).addScaledVector(_cu, FX.shakeY);
  const u = _ct.dot(_cr), v = _ct.dot(_cu), us = Math.round(u / R.px) * R.px, vs = Math.round(v / R.px) * R.px;
  R.sub.set((u - us) / R.px, (v - vs) / R.px); R.ditherOfs.set(((Math.round(us / R.px) % 8) + 8) % 8, ((Math.round(vs / R.px) % 8) + 8) % 8);
  _ct.addScaledVector(_cr, us - u).addScaledVector(_cu, vs - v);
  cam.left = -vh * aspect / 2; cam.right = vh * aspect / 2; cam.top = vh / 2; cam.bottom = -vh / 2; cam.near = 1; cam.far = 210;
  cam.position.copy(_ct).addScaledVector(_cd, CAM.dist); cam.up.set(0, 1, 0); cam.lookAt(_ct); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  R.focusZ = CAM.dist; R.dofD = 26;
}
// a point of the screen (in its own pixels) as a place on the grass, in yards
function screenToField(px, py) {
  const cam = R.cam, nx = px / R.dw * 2 - 1, ny = 1 - py / R.dh * 2; _gv.copy(cam.position).addScaledVector(_cr, nx * cam.right).addScaledVector(_cu, ny * cam.top);
  const t = (_gv.y - .03) / _cd.y; return { x: (_gv.x - _cd.x * t) / YD, z: (_gv.z - _cd.z * t) / YD };
}
