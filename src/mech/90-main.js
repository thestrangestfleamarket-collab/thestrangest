// CINDERSTRIDE: the eye, the controls, the loop and the front page
const CAM = { yaw: PI / 4, yawT: PI / 4, elev: 40 * PI / 180, dist: 110, x: 0, y: 0, z: 0, zoom: 1.15, zoomT: 1.15, base: 40, aspect: 1.6 };
const _cr = new THREE.Vector3(), _cu = new THREE.Vector3(), _cd = new THREE.Vector3(), _ct = new THREE.Vector3();
function applyCamera() {
  const cam = R.cam, e = CAM.elev, sy = Math.sin(CAM.yaw), cy = Math.cos(CAM.yaw);
  _cd.set(Math.cos(e) * sy, Math.sin(e), Math.cos(e) * cy); _cr.set(cy, 0, -sy); _cu.set(-Math.sin(e) * sy, Math.cos(e), -Math.sin(e) * cy);
  const aspect = R.dw / R.dh, base = Math.max(38, lerp(50, 66, smooth(.62, 1.15, aspect)) / aspect), vh = base / CAM.zoom;
  CAM.base = base; CAM.aspect = aspect; R.px = vh / R.ih; R.viewW = vh * aspect; R.dofScale = 2.1 / CAM.zoom;
  _ct.set(CAM.x, CAM.y + 1.5, CAM.z).addScaledVector(_cr, FX.shakeX).addScaledVector(_cu, FX.shakeY);
  const u = _ct.dot(_cr), v = _ct.dot(_cu), us = Math.round(u / R.px) * R.px, vs = Math.round(v / R.px) * R.px;
  R.sub.set((u - us) / R.px, (v - vs) / R.px); R.ditherOfs.set(((Math.round(us / R.px) % 8) + 8) % 8, ((Math.round(vs / R.px) % 8) + 8) % 8);
  _ct.addScaledVector(_cr, us - u).addScaledVector(_cu, vs - v);
  cam.left = -vh * aspect / 2; cam.right = vh * aspect / 2; cam.top = vh / 2; cam.bottom = -vh / 2; cam.near = 1; CAM.dist = Math.max(110, vh * 1.5); cam.far = CAM.dist * 2.3 + 60;
  cam.position.copy(_ct).addScaledVector(_cd, CAM.dist); cam.up.set(0, 1, 0); cam.lookAt(_ct); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  R.focusZ = CAM.dist; R.dofD = 70; G.viewR = Math.hypot(vh * aspect, vh / Math.sin(e)) * .5 + 5; G.detR = Math.min(G.viewR + 10, 78); G.far = Math.min(G.viewR + 10, 150);
}

// ---- the controls on a screen: keys and a mouse, or two thumbs
const UIN = { pilot: false, thr: 0, b1: false, keys: {}, mx: 0, my: 0, b0: false, b2: false, touch: false, sticks: {}, mv: [0, 0], aim: [0, 0], aiming: false, tf2: false, tjump: false };
// the thumb buttons on a touch screen: [what it does, its label, which edge, how far up from the middle]
const TOUCH_BTNS = [['f2', 'MSL', 1, 0], ['f3', 'ALPHA', 1, 1], ['jump', 'JETS', 1, 2], ['tgt', 'TARGET', 0, 0], ['cool', 'COOL', 0, 1], ['ovr', 'OVERRIDE', 0, 2]];
function touchBtn(i) { const b = TOUCH_BTNS[i]; return { id: b[0], label: b[1], x: b[2] ? R.cssW - 44 : 44, y: Math.max(R.cssH * .62, 250) - b[3] * 62, r: 27 }; }
const _ao = new THREE.Vector3();
function groundRay(ox, oy, oz, dx, dy, dz, out) {
  let pt = 0; for (let t = 0; t < 330; t += .7) { const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t; if (y < mwGround(x, z)) { let a = pt, b = t; for (let k = 0; k < 6; k++) { const m = (a + b) / 2; if (oy + dy * m < mwGround(ox + dx * m, oz + dz * m)) b = m; else a = m; } out[0] = ox + dx * b; out[1] = oy + dy * b; out[2] = oz + dz * b; return true; } pt = t; }
  return false;
}
const _aim = [0, 0, 0];
function readInput(me) {
  const I = me.in, K = UIN.keys;
  if (XR.on) {
    I.mx = XR.move.x; I.mz = XR.move.y; I.f1 = XR.fire1; I.f2 = XR.fire2; I.f3 = XR.alpha; I.jump = XR.jump; I.pilot = false; I.sprint = XR.move.x * XR.move.x + XR.move.y * XR.move.y > .9;
    if (XR.ray.has && groundRay(XR.ray.o.x, XR.ray.o.y, XR.ray.o.z, XR.ray.d.x, XR.ray.d.y, XR.ray.d.z, _aim)) setAim(me, _aim[0], _aim[1], _aim[2]);
    return;
  }
  let fx = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + UIN.mv[0], fy = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0) - UIN.mv[1];
  const sy = Math.sin(CAM.yaw), cy = Math.cos(CAM.yaw); I.mx = cy * fx - sy * fy; I.mz = -sy * fx - cy * fy;
  I.pilot = UIN.pilot && !UIN.touch;
  if (I.pilot) { const dt = R.frameDt || 1 / 60; UIN.thr = clamp(UIN.thr + ((K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0)) * dt * 1.1, -.45, 1); if (K.KeyX) UIN.thr = 0; I.thr = Math.abs(UIN.thr) < .04 ? 0 : UIN.thr; I.turn = (K.KeyA || K.ArrowLeft ? 1 : 0) - (K.KeyD || K.ArrowRight ? 1 : 0); }
  I.jump = !!K.Space || UIN.tjump; I.sprint = !!(K.ShiftLeft || K.ShiftRight); I.f1 = UIN.b0 || UIN.aiming || !!K.Digit1; I.f2 = UIN.b2 || !!K.Digit2 || UIN.tf2; I.f3 = UIN.b1 || !!K.KeyF || !!UIN.tf3;
  if (UIN.touch) { if (UIN.aiming) { const ax = cy * UIN.aim[0] + sy * UIN.aim[1], az = -sy * UIN.aim[0] + cy * UIN.aim[1]; setAim(me, me.x + ax * 20, mwGround(me.x + ax * 20, me.z + az * 20), me.z + az * 20); } return; }
  const nx = UIN.mx / R.cssW * 2 - 1, ny = 1 - UIN.my / R.cssH * 2, c = R.cam;
  _ao.copy(c.position).addScaledVector(_cr, nx * (c.right - c.left) / 2).addScaledVector(_cu, ny * (c.top - c.bottom) / 2);
  if (groundRay(_ao.x, _ao.y, _ao.z, -_cd.x, -_cd.y, -_cd.z, _aim)) setAim(me, _aim[0], _aim[1], _aim[2]);
}
function setAim(me, x, y, z) {
  const I = me.in; I.ax = x; I.az = z; I.ay = y + 1.6; let bd = 3.2 * 3.2;
  for (const e of G.ents) { if (e === me || !e.alive) continue; const d = dist2(e.x, e.z, x, z); if (d < bd) { bd = d; I.ay = e.y + e.C.h * .55; } }
  UIN.ax = x; UIN.ay = y; UIN.az = z;
}
// the one-press controls, as the MechWarrior games have them
function mechKey(code) {
  const me = G.me; if (!me || !G.started) return;
  if (code === 'KeyV') { UIN.pilot = !UIN.pilot; UIN.thr = 0; try { localStorage.setItem('cs-pilot', UIN.pilot ? '1' : ''); } catch (e) {} setBanner(UIN.pilot ? 'PILOT CONTROLS: THROTTLE AND TURN' : 'ARCADE CONTROLS', 1.6); HUD.hint = 8; }
  if (code === 'KeyH') HUD.hint = HUD.hint > 0 ? 0 : 12;
  if ((code === 'KeyP' || code === 'Escape') && !NET.on) { G.paused = !G.paused; if (G.paused) UIN.keys = {}; }
  if (code === 'KeyL' && UIN.refit) UIN.refit();
  if (!me.alive) return;
  if (code === 'KeyR') mechTarget(me); if (code === 'KeyC') mechCoolant(me);
  if (code === 'KeyO') { me.ovr = !me.ovr; setBanner(me.ovr ? 'SHUTDOWN OVERRIDE ON' : 'SHUTDOWN OVERRIDE OFF', 1.2); }
  if (code === 'KeyB' || code === 'Backspace') { me.chain = !me.chain; setBanner(me.chain ? 'CHAIN FIRE' : 'GROUP FIRE', 1.2); }
}
function initInput() {
  const cv = R.canvas, down = e => { if (!AU.ready) AU.unlock(); UIN.mx = e.clientX; UIN.my = e.clientY; };
  window.addEventListener('keydown', e => { if (e.target && e.target.tagName === 'INPUT') return; UIN.keys[e.code] = true; if (e.code === 'KeyQ') CAM.yawT += PI / 4; if (e.code === 'KeyE') CAM.yawT -= PI / 4; if (e.code === 'Tab') { HUD.score = true; e.preventDefault(); } if (e.code === 'Space') e.preventDefault(); if (e.code === 'KeyM') AU.setMuted(!AU.muted); if (!e.repeat) mechKey(e.code); if (!AU.ready) AU.unlock(); });
  window.addEventListener('keyup', e => { UIN.keys[e.code] = false; if (e.code === 'Tab') HUD.score = false; });
  window.addEventListener('blur', () => { UIN.keys = {}; UIN.b0 = UIN.b1 = UIN.b2 = false; });
  cv.addEventListener('mousemove', e => { UIN.mx = e.clientX; UIN.my = e.clientY; UIN.touch = false; });
  cv.addEventListener('mousedown', e => { down(e); UIN.touch = false; if (e.button === 0) UIN.b0 = true; if (e.button === 2) UIN.b2 = true; if (e.button === 1) { UIN.b1 = true; e.preventDefault(); } });
  window.addEventListener('mouseup', e => { if (e.button === 0) UIN.b0 = false; if (e.button === 2) UIN.b2 = false; if (e.button === 1) UIN.b1 = false; });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => { CAM.zoomT = clamp(CAM.zoomT * Math.exp(-e.deltaY * .0012), .085, 2.2); e.preventDefault(); }, { passive: false });
  const tch = e => {
    e.preventDefault(); UIN.touch = true; if (!AU.ready) AU.unlock();
    for (const t of e.changedTouches) {
      if (e.type === 'touchstart') { let side = t.clientX > R.cssW / 2 ? 'aim' : 'mv'; for (let i = 0; i < TOUCH_BTNS.length; i++) { const b = touchBtn(i); if (Math.hypot(t.clientX - b.x, t.clientY - b.y) < b.r + 6) side = b.id; } if (side === 'tgt') mechKey('KeyR'); if (side === 'cool') mechKey('KeyC'); if (side === 'ovr') mechKey('KeyO'); UIN.sticks[t.identifier] = { x: t.clientX, y: t.clientY, side }; }
      const s = UIN.sticks[t.identifier]; if (!s) continue;
      if (e.type === 'touchend' || e.type === 'touchcancel') { if (s.side === 'mv') UIN.mv = [0, 0]; if (s.side === 'aim') UIN.aiming = false; if (s.side === 'f2') UIN.tf2 = false; if (s.side === 'f3') UIN.tf3 = false; if (s.side === 'jump') UIN.tjump = false; delete UIN.sticks[t.identifier]; continue; }
      const dx = (t.clientX - s.x) / 50, dy = (t.clientY - s.y) / 50, l = Math.max(1, Math.hypot(dx, dy));
      if (s.side === 'mv') UIN.mv = [dx / l, dy / l]; else if (s.side === 'aim') { UIN.aiming = Math.hypot(dx, dy) > .25; if (UIN.aiming) UIN.aim = [dx / l, -dy / l]; } else if (s.side === 'f2') UIN.tf2 = true; else if (s.side === 'f3') UIN.tf3 = true; else if (s.side === 'jump') UIN.tjump = true;
    }
  };
  for (const ev of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) cv.addEventListener(ev, tch, { passive: false });
}

// ---- the land's look follows the land you stand in
const LOOKS = { bi: -1, cover: null, poi: null };
function updateLand(dt, instant) {
  const F = G.focus, bi = WLD.bioAt(F.x, F.z), b = BIOMES[bi];
  if (bi !== LOOKS.bi) {
    const keep = [SH.uCover.value.clone(), SH.uCoverCol.value.clone(), SH.uCoverP.value.clone(), SH.uWatA.value.clone(), SH.uWatB.value.clone()];
    setBiomeLook({ bio: b, mirrored: false }, instant || LOOKS.bi < 0);
    if (LOOKS.bi >= 0 && !instant) { SH.uCover.value.copy(keep[0]); SH.uCoverCol.value.copy(keep[1]); SH.uCoverP.value.copy(keep[2]); SH.uWatA.value.copy(keep[3]); SH.uWatB.value.copy(keep[4]); HUD.place = b.name.toUpperCase(); HUD.placeT = 4; }
    LOOKS.bi = bi; LT.beaconOn = 0;
  }
  const k = 1 - Math.exp(-dt * 1.2), cv = SH.uCover.value, cc = SH.uCoverCol.value, cp = SH.uCoverP.value, wa = SH.uWatA.value, wb = SH.uWatB.value;
  cv.x += (b.cover[0] - cv.x) * k; cv.y += (b.cover[1] - cv.y) * k; cv.z += (b.cover[2] - cv.z) * k; cv.w += (b.cover[3] - cv.w) * k;
  cc.x += (b.coverCol[0] - cc.x) * k; cc.y += (b.coverCol[1] - cc.y) * k; cc.z += (b.coverCol[2] - cc.z) * k;
  cp.x += (b.coverP[0] - cp.x) * k; cp.y += (b.coverP[1] - cp.y) * k; cp.z += (b.coverP[2] - cp.z) * k; cp.w += (b.coverP[3] - cp.w) * k;
  wa.x += (b.watA[0] - wa.x) * k; wa.y += (b.watA[1] - wa.y) * k; wa.z += (b.watA[2] - wa.z) * k; wb.x += (b.watB[0] - wb.x) * k; wb.y += (b.watB[1] - wb.y) * k; wb.z += (b.watB[2] - wb.z) * k;
  updateBiomeLook(dt);
  const p = b.moonPos, sx = Math.round(F.x / 2) * 2, sz = Math.round(F.z / 2) * 2; LT.moon.position.set(sx + p[0] * 1.4, p[1] * 1.4 + F.y, sz + p[2] * 1.4); LT.moon.target.position.set(sx, F.y, sz); LT.moon.target.updateMatrixWorld();
  LT.fill.position.set(F.x + 30, 14, F.z + 34);
  let at = null; for (const q of WLD.pois) if (dist2(q.x, q.z, F.x, F.z) < (q.R + 6) * (q.R + 6)) at = q;
  if (at !== LOOKS.poi) { LOOKS.poi = at; if (at && G.started) { HUD.place = at.name.toUpperCase(); HUD.placeT = 3.5; } }
}

const _torch = [];
function step(dt) {
  G.t += dt; SH.uTime.value = G.t; const me = G.me;
  beginParts(); G.hbars.length = 0; updateFX(dt, G.t);
  if (me && me.alive && !G.over) readInput(me); else if (me) { me.in.mx = me.in.mz = 0; me.in.f1 = me.in.f2 = me.in.jump = false; }
  for (const e of G.ents) {
    if (!e.local) { simRemote(e, dt); continue; }
    if (!e.alive) { if (!G.over) { e.dead -= dt; if (e.dead <= 0) { refitMech(e); spawnEnt(e); e.bornAt = G.t; } } continue; }
    if (G.over) { e.in.mx = e.in.mz = 0; e.in.f1 = e.in.f2 = false; }
    if (e.kind === 'mech') { if (e.bot && !G.over) botThink(e, dt); simMech(e, dt); } else if (!G.over) simNeutral(e, dt);
  }
  updateShots(dt); updateCrates(dt);
  if (G.warn > .5 && Math.floor(G.t * 3) !== Math.floor((G.t - dt) * 3) && me) mwSfx('uiDeny', me.x, me.z, .5, 1.5);
  if (me) { const F = G.focus, k = 1 - Math.exp(-dt * 9); F.x += (me.x - F.x) * k; F.z += (me.z - F.z) * k; F.y += (me.y - F.y) * (1 - Math.exp(-dt * 4)); }
  for (const e of G.ents) drawEnt(e);
  for (const b of G.hbars) { const c = b.me ? [.5, 1.6, .8] : b.f > .5 ? [1.7, 1.2, .4] : b.f > .25 ? [1.8, .8, .25] : [1.9, .35, .25]; FX.add.push(b.x, b.y, b.z, b.w * 1.06, .34, 0, 0, .12, .12, .14, 1, 6, 0, 0, 0); FX.add.push(b.x, b.y, b.z, b.w * Math.max(.05, b.f), .22, 0, 0, c[0], c[1], c[2], 1, 6, 0, 0, 0); }
  for (const b of G.hbars) if (b.sp > 0) FX.add.push(b.x, b.y + .3, b.z, b.w * b.sp, .14, 0, 0, .4, 1.3, 2.4, 1, 6, 0, 0, 0);
  if (me && me.alive) { const T = G.byId.get(me.lockId) || G.byId.get(me.tgt); if (T && T.alive && T.seen) { const lk = T.id === me.lockId ? me.lockT : 0, r = T.C.h * (2.2 - lk * .9), y = T.y + T.C.h * .5, on = lk >= 1; FX.add.push(T.x, y, T.z, r, r, G.t * (on ? 0 : 3), 0, 2.6, on ? .3 : 1.6, on ? .2 : .4, .9, 4, 0, .7, 0); } }
  if (me && me.alive && UIN.ax !== undefined && !G.over) { const y = mwGround(UIN.ax, UIN.az) + .12, ok = me.shut <= 0, r = 2.2 + .25 * Math.sin(G.t * 6); FX.add.push(UIN.ax, y, UIN.az, r, r, G.t, 0, ok ? 2.4 : 2.6, ok ? 1.5 : .3, ok ? .5 : .2, .9, 4, 0, .62, 1); FX.add.push(UIN.ax, y + .1, UIN.az, .5, .5, 0, 0, 2.6, 1.8, .8, .9, 0, 0, 0, 0); }
  updateDebris(dt, mwGround, () => {}); mwFalls(dt);
  const F = G.focus;
  MW.uClip.value.z = 0; MW.uFoc.value.set(F.x, F.z);
  if (XR.on) { G.viewR = 700; G.detR = XR.clipR; G.far = 110; MW.uWx.value.set(F.x, F.z, Math.min(XR.clipR, 40)); } else MW.uWx.value.set(F.x, F.z, 36);
  G.fogT = (G.fogT || 0) - dt; if (G.fogT <= 0) { G.fogT = .35; for (const e of G.ents) if (e.alive && e.kind === 'mech' && (e === me || (me && e.team && e.team === me.team))) mwReveal(e.x, e.z, 135); }
  { const L = LOOK.cur; if (L) MW.uHaze.value.set(L.mAmb[0] * 1.6 + .02, L.mAmb[1] * 1.6 + .02, L.mAmb[2] * 1.6 + .03); }
  if (me && Math.hypot(me.x - F.x, me.z - F.z) > 30) { F.x = me.x; F.z = me.z; F.y = me.y; CAM.x = F.x; CAM.z = F.z; }
  mwStream(F.x, F.z, 14, 999); G.left = mwStream(F.x, F.z, G.detR + 4, 40);
  { const want = Math.min(G.detR - 5, WLD.builtR - 1), cur = MW.uDet.value.x; MW.uDet.value.x = want < cur ? want : Math.min(want, cur + Math.max(4, cur) * dt * 1.5); MW.uDet.value.y = Math.min(22, MW.uDet.value.x * .45); }   // the round edge where built ground gives way to the coarse land never runs past what is built
  CAM.yaw = damp(CAM.yaw, CAM.yawT, 7, dt); CAM.zoom = damp(CAM.zoom, CAM.zoomT, 6, dt);
  const la = me && me.alive && UIN.ax !== undefined && !UIN.touch ? .16 : 0; CAM.x = damp(CAM.x, F.x + (la ? (UIN.ax - F.x) * la : 0), 5, dt); CAM.z = damp(CAM.z, F.z + (la ? (UIN.az - F.z) * la : 0), 5, dt); CAM.y = F.y;
  updateLand(dt); updateLights(dt, G.t, F.x, F.z);
  _torch.length = 0; for (const e of G.ents) if (e.seen && e.alive && e.kind === 'mech') { e.lI = 16 + e.jetOn * 60 + e.boost * 3; e.lx = e.x; e.ly = e.y + e.C.h * .8; e.lz = e.z; e.lCol = e.jetOn > .3 ? 0x60b0ff : 0xffb070; e.lseed = e.C.s; _torch.push(e); }
  updateTorchLights(dt, _torch, F.x, F.z); collectMistLights();
  endParts(); endFX();
  if (NET.host) { if (G.over > 0) { G.over -= dt; if (G.over <= 0) { G.over = 0; newMatch(); NET.send({ t: 'new' }); } } else { G.clock -= dt; if (G.clock <= 0) { const m = G.ents.filter(e => e.kind === 'mech').sort((a, b) => b.kills - a.kills)[0]; endMatch(m ? m.id : null); } } }
  else if (G.over > 0) G.over = Math.max(.01, G.over - dt); else G.clock -= dt;
  netTick(dt);
  if (AU.ready) { let heat = 0; for (const s of G.shots) if (s.real || dist2(s.x, s.z, F.x, F.z) < 900) heat++; AU.setAmbience(sat(LT.envK && LT.envSrc.length ? .25 : .05), sat(.6 * BIOMES[Math.max(0, LOOKS.bi)].wind), sat(heat / 14 + (me && me.hp < me.C.hp * .35 ? .6 : 0))); AU.update(dt); }
}

let _last = 0, _acc = 0, _frames = 0, _slow = 0, _fast = 0, _hold = 0, _back = 12;
function frame(now) {
  if (!XR.on && now - _last < 10.5) return;
  const raw = (now - _last) / 1000, rdt = Math.min(.05, Math.max(.001, raw)); _last = now; R.frameDt = rdt;
  if (!G.started) { netTick(rdt); return; }
  if (G.paused && !NET.on && !XR.on) { applyCamera(); renderFrame(); HUD.draw(0); return; }
  step(rdt); R.fade = Math.min(1, R.fade + rdt * 1.6);
  if (XR.on) { XRP.budget(raw); XR.update(rdt); XR.hud(rdt); XR.render(); return; }
  applyCamera(); renderFrame(); HUD.draw(rdt);
  if (document.hidden || raw > .25) { _acc = 0; _frames = 0; return; }
  _acc += raw; _frames++;
  if (_acc >= 2) {
    const ms = _acc / _frames * 1000; R.fpsText = (1000 / ms).toFixed(0) + ' fps  ' + R.iw + 'x' + R.ih + '  calls ' + R.renderer.info.render.calls + '  tris ' + R.renderer.info.render.triangles;
    if (ms > 22.5) { _slow++; _fast = 0; } else { _slow = 0; _fast = ms < 18.6 ? _fast + 1 : 0; } _hold -= _acc;
    if (!HASH.noscale) {
      if (_slow >= 3 && R.quality <= .55 && !R.lite) { R.lite = 1; _slow = 0; resizeRenderer(); LT.moon.shadow.mapSize.set(1024, 1024); if (LT.moon.shadow.map) { LT.moon.shadow.map.dispose(); LT.moon.shadow.map = null; } }
      if (_slow >= 2 && R.quality > .55) { R.quality = Math.max(.55, R.quality - (R.quality > .7 ? .3 : .15)); resizeRenderer(); _slow = 0; _hold = _back; _back = Math.min(480, _back * 2); }
      else if (_fast >= 3 && R.quality < 1 && _hold <= 0) { R.quality = Math.min(1, R.quality + .15); resizeRenderer(); _fast = 0; }
    }
    _acc = 0; _frames = 0;
  }
}

// ---- starting a game: the land from its seed, the chunks round where you land, your mech, and (the host's) everything else
function startGame(o) {
  const ld = document.getElementById('load');
  WLD = makeWorld(o.seed, o.mode === 'duel' ? 'isle' : 'wide'); R.scene.add(WLD.group); FX.groundAt = mwGround; initCrates();
  if (Array.isArray(o.fell)) for (const r of o.fell.slice(0, 300)) if (Array.isArray(r) && r[0] >= 0 && r[0] < MW.NC * MW.NC && Array.isArray(r[1])) WLD.fell.set(r[0] | 0, r[1].slice(0, 64).map(i => i | 0));
  if (Array.isArray(o.off)) for (const k of o.off) if (G.crates[k | 0]) G.crates[k | 0].on = false;
  G.mode = MODES[o.mode] ? o.mode : 'ffa'; G.skill = clamp(o.skill === undefined ? 1 : o.skill | 0, 0, 3); G.time = clamp(o.time | 0 || 600, 120, 1800); G.wave = clamp(o.wave | 0 || 1, 1, 99); G.waveK = 0; G.lives = typeof o.lives === 'number' ? o.lives | 0 : 5;
  G.limit = clamp(o.limit | 0 || 15, 3, 50); G.clock = typeof o.clock === 'number' ? clamp(o.clock, 0, G.time) : G.time; G.t = 0;
  const me = G.me = addEnt({ id: NET.id, ci: o.ci, lo: o.lo, grp: o.grp, name: o.name, local: true, own: NET.id, team: G.mode === 'ffa' || G.mode === 'duel' ? 0 : clamp(o.team | 0 || 1, 1, 2) }); spawnEnt(me, HASH.at ? (p => ({ x: +p[0], z: +p[1] }))(HASH.at.split(',')) : G.mode === 'duel' ? WLD.pois[NET.host ? 0 : 1].spawns[0] : G.mode === 'ffa' ? WLD.pois[NET.host ? 0 : 1 + Math.floor(Math.random() * 3)].spawns[0] : (s => s[Math.floor(Math.random() * s.length)])(WLD.pois[G.mode === 'team' && me.team === 2 ? 2 : 0].spawns));
  if (NET.host) { for (let i = 0; i < (G.mode === 'hold' ? 2 : G.mode === 'duel' ? 1 : o.bots); i++) addBot(i); if (!HASH.quiet && G.mode !== 'duel') spawnNeutrals(); }
  G.focus.x = CAM.x = me.x; G.focus.z = CAM.z = me.z; G.focus.y = me.y; me.in.ax = me.x; me.in.az = me.z + 5;
  LOOKS.bi = -1; updateLand(0, true); applyCamera();
  mwFar(); mwReveal(me.x, me.z, 135); mwStream(me.x, me.z, (XR.on ? XR.clipR : G.detR) + 4, 999); G.left = 0;
  G.started = true; setBanner(G.mode === 'hold' ? 'HOLD THE LINE' : G.mode === 'team' ? 'TEAM BATTLE' : G.mode === 'duel' ? 'DUEL: FIRST TO ' + G.limit : 'FIRST TO ' + G.limit, 3); HUD.hint = 16;
  if (ld) ld.remove(); document.getElementById('menu').hidden = true; document.getElementById('xr').hidden = !(XR.can.ar || XR.can.vr); _last = performance.now();
}
function initMenu() {
  const $ = id => document.getElementById(id), menu = $('menu'), st = $('mstat'), get = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  let ci = clamp(+get('cs-ci', 1) | 0, 0, 3), los = {}, grps = {}; try { los = JSON.parse(get('cs-lo', '{}')) || {}; grps = JSON.parse(get('cs-grp', '{}')) || {}; } catch (e) { los = {}; grps = {}; }
  const grpOf = () => [0, 1, 2, 3].map(i => { const v = grps[ci] && grps[ci][i]; return v === 1 || v === 2 ? v : i < 2 ? 1 : 2; });
  $('mname').value = get('cs-name', '').slice(0, 10); UIN.pilot = !!get('cs-pilot', ''); $('mctl').value = UIN.pilot ? 'pilot' : 'arcade';
  for (const [id, key, d] of [['mmode', 'cs-mode', 'ffa'], ['mskill', 'cs-skill', '1'], ['mbots', 'cs-bots', '5'], ['mlimit', 'cs-limit', '15'], ['mtime', 'cs-time', '10']]) { $(id).value = get(key, d); $(id).onchange = () => put(key, $(id).value); }
  $('mctl').onchange = () => { UIN.pilot = $('mctl').value === 'pilot'; put('cs-pilot', UIN.pilot ? '1' : ''); };
  const cls = $('mcls'), lab = $('mlab'), tons = $('mtons'); let over = false;
  MECH_CLS.forEach((c, i) => { const b = document.createElement('button'); b.innerHTML = '<b>' + c.name + '</b><small>' + c.wt + ' · ' + c.tons + ' T<br>' + c.blurb + '</small>'; b.onclick = () => { ci = i; pick(); }; cls.appendChild(b); });
  const cur = () => loadoutOf(ci, los[ci]);
  const pick = () => {
    [...cls.children].forEach((b, i) => b.classList.toggle('on', i === ci)); const lo = cur(); lab.innerHTML = '';
    [['LEFT ARM', 'arm'], ['RIGHT ARM', 'arm'], ['TORSO MOUNT', 'rack'], ['SECOND MOUNT', 'rack'], ['EQUIPMENT', 'eq']].forEach(([label, kind], i) => {
      if (i === 3 && ci !== 3) return; const d = document.createElement('div'), sel = document.createElement('select'); d.innerHTML = '<span>' + label + '</span>';
      const list = kind === 'eq' ? Object.keys(EQP) : Object.keys(WPN).filter(k => WPN[k].mount === kind);
      for (const k of list) { const o = document.createElement('option'), D = kind === 'eq' ? EQP[k] : WPN[k]; o.value = k; o.textContent = D.name + '  ' + D.tons + ' T' + (kind === 'eq' ? '' : '  ·  ' + D.dmg + (D.n > 1 ? '×' + D.n : '') + ' dmg  ' + (D.dmg * (D.n || 1) / D.cd).toFixed(0) + '/s  heat ' + D.heat + '  ' + Math.round(D.range * 5) + ' m'); sel.appendChild(o); }
      sel.value = lo[i]; sel.onchange = () => { const n = cur(); n[i] = sel.value; los[ci] = n; put('cs-lo', JSON.stringify(los)); tally(); }; d.appendChild(sel);
      if (kind !== 'eq') { const gs = document.createElement('select'); gs.className = 'grp'; gs.innerHTML = '<option value="1">GROUP 1 · CLICK</option><option value="2">GROUP 2 · RIGHT CLICK</option>'; gs.value = grpOf()[i]; gs.onchange = () => { const n = grpOf(); n[i] = +gs.value; grps[ci] = n; put('cs-grp', JSON.stringify(grps)); }; d.appendChild(gs); }
      lab.appendChild(d);
    });
    tally();
  };
  const tally = () => { const raw = (los[ci] || MECH_CLS[ci].lo), t = loadoutTons(raw.map((k, i) => i === 3 && ci !== 3 ? '' : k)), cap = MECH_CLS[ci].tons, e = EQP[raw[4]]; over = t > cap; tons.textContent = t + ' / ' + cap + ' TONS' + (over ? '  ·  TOO HEAVY: IT WILL NOT DEPLOY' : '') + (e && e.blurb ? '  ·  ' + e.blurb : ''); tons.style.color = over ? '#ff5a3a' : '#a79e8a'; for (const b of menu.querySelectorAll('button.go')) b.disabled = over; };
  pick();
  const opts = () => { const name = ($('mname').value || 'PILOT').replace(/[^A-Za-z0-9 _\-]/g, '').slice(0, 10).toUpperCase() || 'PILOT'; put('cs-name', name); put('cs-ci', ci); return { ci, lo: cur(), grp: grpOf(), name, bots: clamp(+$('mbots').value | 0, 0, 9), mode: $('mmode').value, skill: +$('mskill').value | 0, limit: +$('mlimit').value | 0, time: (+$('mtime').value | 0) * 60 }; };
  const busy = t => { st.textContent = t; for (const b of menu.querySelectorAll('button.go')) b.disabled = !!t || over; };
  const go = (o) => { busy('Raising the land…'); setTimeout(() => { try { startGame(o); } catch (e) { busy(''); st.textContent = 'Could not start: ' + e.message; throw e; } }, 30); };
  const seed = () => HASH.seed ? +HASH.seed : 1 + Math.floor(Math.random() * 9000), joined = m => go(Object.assign(HASH.ci !== undefined ? { ci: clamp(+HASH.ci | 0, 0, 3), lo: null, grp: null, name: opts().name } : opts(), { seed: m.seed, limit: m.limit, clock: m.clock, off: m.off, fell: m.fell, mode: m.mode, time: m.time, skill: m.skill, team: m.team, wave: m.wave, lives: m.lives, bots: 0 }));
  NET.fail = t => { netClose(); busy(''); st.textContent = t; };
  $('msolo').onclick = () => { if (!AU.ready) AU.unlock(); netClose(); go(Object.assign(opts(), { seed: seed() })); };
  $('mhost').onclick = () => { if (!AU.ready) AU.unlock(); const code = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join(''); busy('Opening game ' + code + '…'); netOpen('host', code, () => go(Object.assign(opts(), { seed: seed() }))); };
  $('mjoin').onclick = () => { if (!AU.ready) AU.unlock(); const code = $('mcode').value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); if (code.length !== 4) { st.textContent = 'Type the four-letter code your host sees.'; return; } busy('Looking for game ' + code + '…'); netOpen('join', code, joined); };
  // the lab again between lives: what you pick is fitted the next time you deploy
  UIN.refit = () => { if (!G.started || XR.on) return; const open = menu.hidden; menu.hidden = !open; menu.classList.toggle('refit', open); st.textContent = ''; };
  $('mrefit').onclick = () => { if (over || !G.me) return; G.me.pending = { ci, lo: cur(), grp: grpOf() }; put('cs-ci', ci); menu.hidden = true; setBanner(G.me.alive ? 'REFIT ON YOUR NEXT DEPLOY' : 'REFITTING', 2); };
  $('mback').onclick = () => { menu.hidden = true; };
  menu.hidden = false;
  const H = o => { const b = opts(); if (HASH.ci !== undefined) { b.ci = clamp(+HASH.ci | 0, 0, 3); b.lo = HASH.lo ? String(HASH.lo).split(',') : MECH_CLS[b.ci].lo; } if (HASH.mode) b.mode = HASH.mode; if (HASH.skill !== undefined) b.skill = +HASH.skill; if (HASH.pilot !== undefined) UIN.pilot = !!+HASH.pilot; return Object.assign(b, o); };
  if (HASH.solo) go(H({ seed: +(HASH.seed || 7), bots: HASH.bots !== undefined ? +HASH.bots : 5 }));
  else if (HASH.host) netOpen('host', String(HASH.host), () => go(H({ seed: +(HASH.seed || 7), bots: HASH.bots !== undefined ? +HASH.bots : 3 })));
  else if (HASH.join) netOpen('join', String(HASH.join), joined);
}

function boot() {
  if (window.matchMedia && matchMedia('(pointer: coarse)').matches && !HASH.noscale) R.quality = .85;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) FX.shakeK = .25;
  initRenderer(); initMaterials(); MAT.inst = mwMat('inst'); MW.matWorld = mwMat('world'); MW.matFar = mwMat('world', {}, true); MW.matWater = mwMat('water', { color: new THREE.Color(0.012, 0.02, 0.03), roughness: 0.1 });
  resizeRenderer(); initLights(); initFX(); initWeather(); mwInitPalettes(); LT.beaconOn = 0;
  { const sc = LT.moon.shadow.camera; sc.left = -56; sc.right = 56; sc.top = 56; sc.bottom = -56; sc.near = 5; sc.far = 190; sc.updateProjectionMatrix(); }
  // the sprites and the weather stop at the table's edge too, and the weather follows the eye
  for (const b of [FX.add, FX.alpha]) { const m = b.mesh.material; m.uniforms.uClip = MW.uClip; m.vertexShader = 'uniform vec3 uClip;\n' + m.vertexShader.replace(/\}\s*$/, 'if (uClip.z > 0.0 && length(iPos.xz - uClip.xy) > uClip.z) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);\n}'); }
  { const m = WX.mesh.material; m.uniforms.uWx = MW.uWx; m.vertexShader = 'uniform vec3 uWx;\n' + m.vertexShader.replace('vec3(iSeed.x * 48.0, iSeed.y * span, iSeed.z * 48.0)', 'vec3(iSeed.x * uWx.z * 2.0, iSeed.y * span, iSeed.z * uWx.z * 2.0)').replace('p.x = mod(p.x, 48.0) - 24.0; p.z = mod(p.z, 48.0) - 24.0;', 'p.x = mod(p.x - uWx.x, uWx.z * 2.0) - uWx.z + uWx.x; p.z = mod(p.z - uWx.y, uWx.z * 2.0) - uWx.z + uWx.y;').replace('smoothstep(24.0, 21.0, max(abs(p.x), abs(p.z)))', 'smoothstep(uWx.z, uWx.z * 0.86, length(p.xz - uWx.xy))'); }
  window.addEventListener('resize', resizeRenderer); window.addEventListener('orientationchange', () => setTimeout(resizeRenderer, 120));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resizeRenderer);
  R.canvas.addEventListener('webglcontextlost', e => e.preventDefault()); R.canvas.addEventListener('webglcontextrestored', () => location.reload());
  document.addEventListener('visibilitychange', () => { AU.setPaused(document.hidden); if (!document.hidden) _last = performance.now(); });
  window.addEventListener('pagehide', () => netClose());
  window.__mw = { mwReveal, touchBtn, refitMech, netTick, spawnFireT: ev => spawnFire(ev, true), updateShotsT: updateShots, WPN_ALL: WPN, EQP, MECH_CLS, setLoadout, mechCoolant, mechTarget, mechKey, fireWeapon, G, R, CAM, XR, NET, FX, LT, MW, MODELS, MK, HUD, UIN, WPN, mwNear, mwFell, mwDamage, mwHp, MW_FALLS, get WLD() { return WLD; }, mwGround, mwPlan, step, startGame, hurt, applyDamage, addBot, tick(dt, render) { R.frameDt = dt; step(dt); R.fade = 1; applyCamera(); if (render) renderFrame(); HUD.draw(dt); } };
  return mwFetchModels().then(() => {
    initKits(); initMechKits(); HUD.init(); XR.init(); initInput(); initMenu();
    const ld = document.getElementById('load'); if (ld && !G.started) ld.hidden = true;
    if (!HASH.manual) { _last = performance.now(); R.renderer.setAnimationLoop(frame); }
  });
}
(function start() {
  const fail = e => { const ld = document.getElementById('load'); if (ld) { ld.hidden = false; ld.innerHTML = 'Cinderstride could not start.<br><small>It needs a browser with WebGL 2 turned on.</small>'; } console.error(e); };
  requestAnimationFrame(() => setTimeout(() => { try { boot().catch(fail); } catch (e) { fail(e); throw e; } }, 0));
})();
