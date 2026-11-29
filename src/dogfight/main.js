// SPACE ACES' page: the headset (passthrough or space all round) or a screen, the fight a field in the room that you move, turn and zoom, the sticks that fly your ship, and the room everyone at /dogfight shares
import * as THREE from 'three';
import { Fight, CLASS, NAMES, ARENA, rot } from './sim.js';
import { View, TEAM } from './view.js';
import { Sound } from './audio.js';
import { Net } from './net.js';

const qs = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight); renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.03, 40000), view = new View(scene), W = view.W, snd = new Sound(), BACK = new THREE.Color(0x020309); scene.background = BACK;
addEventListener('resize', () => { if (renderer.xr.isPresenting) return; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
let sim = new Fight({ seed: +(qs.get('seed') || (Date.now() % 1e6)) });
const Z0 = 0.0021, ZMIN = 0.0006, ZMAX = 0.03, G = { xr: false, ar: false, started: false, cls: NAMES.includes(qs.get('ship')) ? qs.get('ship') : 'fighter', tpos: new THREE.Vector3(0, 1.2, -0.85), tyaw: 0, tscale: Z0 * 4, el: 0.37, focus: new THREE.Vector3(), t: 0, say: '', sayT: 0 };
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0), ZP = new THREE.Vector3(0, 0, 1);
const say = (t, s = 3) => { G.say = t; G.sayT = s; };

// ---- everyone here shares one fight: the one who has been here longest runs it, the rest fly their own ship and are told the rest ----
const VS = { slot: 0, peers: new Map(), host: true, ev: [], at: 0, pat: 0, on: false };
const lowest = () => { let m = VS.slot; for (const s of VS.peers.values()) m = Math.min(m, s); return m; }, mine = () => sim.of(VS.slot);
function seat() { const was = VS.host; VS.host = lowest() === VS.slot; if (VS.host) { if (!was) { sim.bolts.length = 0; for (const s of sim.ships) s.remote = s.owner != null && s.owner !== VS.slot; }   // the fight is mine to run now
    const here = new Set([VS.slot, ...VS.peers.values()]); for (const s of sim.ships) if (s.owner != null && !here.has(s.owner)) sim.leave(s.owner); for (const o of here) if (!sim.of(o)) { const s = sim.join(o, o === VS.slot ? G.cls : 'fighter'); s.remote = o !== VS.slot; } }
  else if (was) { sim = new Fight({ bots: false }); VS.ev.length = 0; } }
const net = new Net({
  welcome: (m) => { const old = mine(); VS.on = true; VS.peers.clear(); for (const p of m.peers || []) VS.peers.set(p.id, p.slot | 0); if (old) old.owner = m.slot | 0; VS.slot = m.slot | 0; seat(); if (VS.peers.size) say('OTHER PILOTS ARE HERE'); },
  'peer-join': (m) => { VS.peers.set(m.id, m.slot | 0); seat(); say('A PILOT HAS JOINED'); snd.play('order', 0.5); }, 'peer-leave': (m) => { VS.peers.delete(m.id); seat(); }, down: () => { VS.on = false; VS.peers.clear(); seat(); }, full: () => say('THE FIGHT IS FULL: YOU FLY AGAINST THE COMPUTER'),
  s: (m) => { if (VS.host) return; let lo = null; for (const [id, s] of VS.peers) if (lo == null || s < VS.peers.get(lo)) lo = id; if (m.id !== lo) return; sim.read(m.s, VS.slot); events(); },
  p: (m) => { if (!VS.host || !Array.isArray(m.p) || m.p.length !== 14 || !m.p.every(Number.isFinite)) return; const s = sim.of(VS.peers.get(m.id)); if (!s) return; const a = m.p; if (s.alive) { s.p = a.slice(0, 3); s.q = a.slice(3, 7); s.v = a.slice(7, 10); s.thr = a[10]; } s.in.fire = !!a[11]; s.in.boost = !!a[12]; s.next = NAMES[a[13] | 0] || 'fighter'; } });
seat();
function versus(dt) { if (!VS.on || !VS.peers.size) { VS.ev.length = 0; return; } VS.at += dt;
  if (VS.host) { if (VS.at >= 0.066) { VS.at = 0; net.send({ t: 's', s: sim.snapshot(VS.ev.splice(0)) }); } return; }
  const s = mine(); if (s && VS.at >= 0.05) { VS.at = 0; const r = v => Math.round(v * 100) / 100; net.send({ t: 'p', p: [...s.p.map(r), ...s.q.map(v => Math.round(v * 1000) / 1000), ...s.v.map(r), r(s.thr), s.in.fire ? 1 : 0, s.in.boost ? 1 : 0, NAMES.indexOf(G.cls)] }); } }

// ---- the controllers, the keys ----
const hands = [0, 1].map(i => { const c = renderer.xr.getController(i), h = { c, src: null, last: new THREE.Vector3(), now: new THREE.Vector3() }; scene.add(c); c.addEventListener('connected', e => { h.src = e.data; }); c.addEventListener('disconnected', () => { h.src = null; }); return h; });
const hand = (side) => hands.find(h => h.src && h.src.handedness === side && h.src.gamepad);
const keys = new Set(), tapped = new Set(), virt = {}, I = { pitch: 0, yaw: 0, roll: 0, thr: 0, b: {}, p: {} };
addEventListener('keydown', e => { if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); keys.add(e.code); tapped.add(e.code); }); addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
function readInput(dt) {
  const b = {}, L = hand('left'), R = hand('right'), k = (c) => keys.has(c) || tapped.has(c), dz = v => Math.abs(v) < 0.12 ? 0 : v; I.pitch = I.yaw = I.roll = I.thr = 0;
  // a held grip takes its hand's stick off the ship: left and right turn the field, up and down zoom it
  const field = (g) => { G.tyaw -= dz(g.axes[2] || 0) * 1.6 * dt; G.tscale = THREE.MathUtils.clamp(G.tscale * (1 - dz(g.axes[3] || 0) * 1.3 * dt), ZMIN, ZMAX); };
  if (G.xr) { if (R) { const g = R.src.gamepad; b.rgrip = g.buttons[1]?.pressed; if (b.rgrip) field(g); else { I.yaw = dz(g.axes[2] || 0); I.pitch = dz(g.axes[3] || 0); } b.fire = g.buttons[0]?.pressed; b.a = g.buttons[4]?.pressed; b.next = g.buttons[5]?.pressed; }
    if (L) { const g = L.src.gamepad; b.lgrip = g.buttons[1]?.pressed; if (b.lgrip) field(g); else { I.roll = dz(g.axes[2] || 0); I.thr = -dz(g.axes[3] || 0); } b.boost = g.buttons[0]?.pressed; b.next = b.next || g.buttons[5]?.pressed; } }
  else { I.yaw = (k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0); I.pitch = (k('KeyS') ? 1 : 0) - (k('KeyW') ? 1 : 0); I.roll = (k('KeyE') ? 1 : 0) - (k('KeyQ') ? 1 : 0); I.thr = (k('ShiftLeft') || k('ShiftRight') ? 1 : 0) - (k('ControlLeft') ? 1 : 0); b.fire = k('Space'); b.boost = k('KeyF'); b.next = k('KeyC'); tapped.clear(); }
  if (virt.fly) { I.pitch = virt.fly[0]; I.yaw = virt.fly[1]; I.roll = virt.fly[2] || 0; I.thr = virt.fly[3] || 0; } for (const n in virt.hold || {}) if (virt.hold[n]) b[n] = true; for (const n of virt.tap || []) b[n] = true; virt.tap = null;
  I.p = {}; for (const n in b) if (b[n] && !I.b[n]) I.p[n] = true; I.b = b;
  // a grip carries the field with its hand; both grips stretch and twist it between the hands
  if (G.xr) { const R2 = hand('right'), L2 = hand('left'), both = R2 && L2 && b.rgrip && b.lgrip;
    if (R2) R2.c.getWorldPosition(R2.now); if (L2) L2.c.getWorldPosition(L2.now);
    if (both) { const d0 = Math.hypot(R2.last.x - L2.last.x, R2.last.z - L2.last.z), d1 = Math.hypot(R2.now.x - L2.now.x, R2.now.z - L2.now.z);
      if (d0 > 0.05 && d1 > 0.05) { G.tscale = THREE.MathUtils.clamp(G.tscale * d1 / d0, ZMIN, ZMAX); let a = Math.atan2(R2.last.z - L2.last.z, R2.last.x - L2.last.x) - Math.atan2(R2.now.z - L2.now.z, R2.now.x - L2.now.x); G.tyaw += Math.atan2(Math.sin(a), Math.cos(a)); }
      G.tpos.add(v1.addVectors(R2.now, L2.now).sub(R2.last).sub(L2.last).multiplyScalar(0.5)); }
    else if (R2 && b.rgrip) G.tpos.add(v2.subVectors(R2.now, R2.last)); else if (L2 && b.lgrip) G.tpos.add(v2.subVectors(L2.now, L2.last));
    if (R2) R2.last.copy(R2.now); if (L2) L2.last.copy(L2.now); }
}
// the field in the room: zoomed in past its first size it is held on your own ship, so a close look keeps you in it
function place() {
  const me = mine(), k = THREE.MathUtils.clamp((G.tscale / Z0 - 1) / 1.2, 0, 1); if (me && me.alive) v1.set(me.p[0], me.p[1], me.p[2]).multiplyScalar(k); else v1.copy(G.focus).multiplyScalar(k > 0 ? 1 : 0); G.focus.lerp(v1, 0.12);
  m1.compose(G.tpos, q1.setFromAxisAngle(UP, G.tyaw), v1.setScalar(G.tscale)); W.matrix.multiplyMatrices(m1, m2.makeTranslation(-G.focus.x, -G.focus.y, -G.focus.z));
  const bs = Math.min(G.tscale, Z0 * 1.5); view.board.position.set(0, ARENA * bs * 0.62 + 0.16, -ARENA * bs * 0.2).applyAxisAngle(UP, G.tyaw).add(G.tpos); view.board.rotation.set(0, G.tyaw, 0); view.board.scale.setScalar(1.25);
  W.matrixWorldNeedsUpdate = true; W.updateMatrixWorld(true);
  if (!G.xr) { camera.position.set(G.tpos.x, G.tpos.y + Math.sin(G.el) * 1.6, G.tpos.z + Math.cos(G.el) * 1.6); camera.lookAt(G.tpos.x, G.tpos.y - 0.05, G.tpos.z); }
}
// on a screen: drag turns the field and tips the view, the wheel zooms
{ const el = renderer.domElement; let at = null; el.style.touchAction = 'none';
  el.addEventListener('pointerdown', e => { at = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); }); el.addEventListener('pointerup', () => { at = null; }); el.addEventListener('pointercancel', () => { at = null; });
  el.addEventListener('pointermove', e => { if (!at || G.xr) return; G.tyaw += (e.clientX - at[0]) * 0.006; G.el = THREE.MathUtils.clamp(G.el + (e.clientY - at[1]) * 0.005, 0.05, 1.45); at = [e.clientX, e.clientY]; });
  el.addEventListener('wheel', e => { e.preventDefault(); if (!G.xr) G.tscale = THREE.MathUtils.clamp(G.tscale * Math.exp(-THREE.MathUtils.clamp(e.deltaY, -600, 600) * 0.0012), ZMIN, ZMAX); }, { passive: false }); }
function controls() {
  const me = mine(), P = I.p;
  if (P.next) { G.cls = NAMES[(NAMES.indexOf(G.cls) + 1) % 3]; if (me && VS.host) me.next = G.cls; say('NEXT SHIP: ' + CLASS[G.cls].name, 2.5); snd.play('ui_click', 0.5); }
  if (!me) return; if (VS.host) me.next = G.cls; const N = me.in; N.pitch = I.pitch; N.yaw = I.yaw; N.roll = I.roll; N.thr = I.thr; N.fire = !!I.b.fire && me.alive; N.boost = !!I.b.boost;
  if (!VS.host && N.fire && me.cool <= 0 && sim.over < 0) { const C = CLASS[me.cls], f = rot(me.q, [0, 0, 1]); me.cool = 1 / C.gun.rate; sim.bolts.push({ p: me.p.map((v, i) => v + f[i] * C.len * 0.45), v: f.map((v, i) => v * C.gun.speed + me.v[i] * 0.5), t: C.gun.ttl, team: me.team, by: me.id, k: NAMES.indexOf(me.cls) }); snd.play(['gun', 'gun2', 'cannon'][NAMES.indexOf(me.cls)], 0.3); }   // a follower sees and hears its own shot at once; the fight's judge fires the one that counts
}
// the ship your nose is turned to
function target(me) { if (!me || !me.alive) return null; const f = rot(me.q, [0, 0, 1]); let best = null, bd = 0.5; for (const s of sim.ships) { if (s.team === me.team || !s.alive) continue; const dx = s.p[0] - me.p[0], dy = s.p[1] - me.p[1], dz = s.p[2] - me.p[2], d = Math.hypot(dx, dy, dz) || 1, a = (dx * f[0] + dy * f[1] + dz * f[2]) / d - d / 4000; if (a > bd) { bd = a; best = s; } } return best; }
function events() {
  const me = mine(), at = p => { v1.set(p[0], p[1], p[2]).applyMatrix4(W.matrixWorld); return [v1.x, v1.y, v1.z]; }, near = 1;
  for (const e of sim.ev) {
    if (e.t === 'fire') { if (!VS.host) { if (me && e.id === me.id) continue; sim.bolts.push({ p: e.p.slice(), v: e.v.slice(), t: CLASS[NAMES[e.k]].gun.ttl, team: e.team, by: e.id, k: e.k }); } if (!(me && e.id === me.id && !VS.host)) snd.play(['gun', 'gun2', 'cannon'][e.k], me && e.id === me.id ? 0.3 : 0.16, near ? null : at(e.p)); }
    else if (e.t === 'hit') { view.burst(e.p, e.sh ? 16 : 9, 0.25, e.sh ? 0x7fdcff : 0xffd9a0); if (me && e.id === me.id) { snd.play('hit', 0.6); buzz(0.8, 80); } }
    else if (e.t === 'boom') { view.boom(e.p, e.k); snd.play(['boom_s', 'boom_m', 'boom_l'][e.k], 0.7, near ? null : at(e.p)); if (me && e.id === me.id) { say('YOU ARE DOWN', 4); snd.play('alarm', 0.4); buzz(1, 400); } else if (me && e.by === me.id) { say('SHOT DOWN'); buzz(0.5, 120); } }
    else if (e.t === 'over') { say(TEAM[e.team].name + ' WINS', 8); snd.play(me && me.team === e.team ? 'win' : 'lose', 0.6); } else if (e.t === 'start') say('NEW FIGHT');
  }
  if (VS.host) VS.ev.push(...sim.ev); sim.ev.length = 0;
}
function buzz(s, ms) { if (!G.xr) return; for (const h of hands) try { h.src?.gamepad?.hapticActuators?.[0]?.pulse(s, ms); } catch (e) { } }
let acc = 0, last = 0;
function advance(dt) { if (!VS.host) { sim.drift(dt, VS.slot); events(); return; } acc += dt; let n = 0; while (acc >= 1 / 60 && n++ < 6) { sim.step(1 / 60); acc -= 1 / 60; events(); } if (n > 5) acc = 0; }
function frame(ms) {
  const dt = Math.min(0.05, (ms - last) / 1000 || 0.016); last = ms; G.t += dt; if (!G.started) { place(); renderer.render(scene, camera); return; }
  readInput(dt); controls(); advance(dt); versus(dt); place();
  const me = mine(), c = renderer.xr.isPresenting ? renderer.xr.getCamera() : camera; c.getWorldPosition(v3); if (G.sayT > 0) G.sayT -= dt;
  const line = G.sayT > 0 ? G.say : !me ? 'JOINING THE FIGHT...' : !me.alive ? 'BACK IN ' + Math.max(1, Math.ceil(me.dead)) + ' · NEXT SHIP: ' + CLASS[G.cls].name : '';
  view.update(sim, dt, { me, tgt: target(me), eye: v3, ar: G.ar, lines: line, n: VS.peers.size + 1 });
  c.getWorldDirection(v1); snd.hear(v3, v1, UP); if ($('hint')) $('hint').textContent = G.xr ? '' : hint(me);
  renderer.render(scene, camera);
}
function hint(me) { return !me || !me.alive ? 'C next ship   DRAG turn the field   WHEEL zoom' : 'W S nose down / up   A D turn   Q E roll   SHIFT CTRL throttle   SPACE fire   F boost   C next ship   DRAG turn the field   WHEEL zoom'; }

// ---- starting ----
async function enter() {
  snd.start(); let kind = 'immersive-ar'; if (!(await navigator.xr.isSessionSupported(kind).catch(() => false))) kind = 'immersive-vr';
  let session; try { session = await navigator.xr.requestSession(kind, { requiredFeatures: ['local-floor'] }); } catch (e) { $('status').textContent = 'The headset did not start: ' + e.message; return; }
  G.xr = true; G.ar = kind === 'immersive-ar'; scene.background = null; renderer.setClearColor(0, 0); renderer.xr.setFoveation(1); await renderer.xr.setSession(session); begin();
  session.addEventListener('end', () => { G.xr = false; G.ar = false; G.started = false; scene.background = BACK; place(); $('lobby').classList.remove('hidden'); });
}
function begin() { G.started = true; $('lobby').classList.add('hidden'); $('hint').hidden = G.xr; const me = mine(); if (me && VS.host) { me.next = G.cls; if (me.cls !== G.cls) sim.spawn(me); } place(); say('RIGHT STICK FLIES · HOLD A GRIP TO MOVE THE FIELD, ITS STICK TURNS AND ZOOMS', 7); }
for (const b of document.querySelectorAll('[data-ship]')) b.onclick = () => { G.cls = b.dataset.ship; for (const o of document.querySelectorAll('[data-ship]')) o.setAttribute('aria-pressed', String(o === b)); $('about').textContent = CLASS[G.cls].say; };
place(); renderer.setAnimationLoop(frame);
view.load(k => { $('status').textContent = 'Loading the ships... ' + Math.round(k * 100) + '%'; }).then(async () => { view.rocks(sim.rocks); $('status').textContent = ''; $('screen').disabled = false; $('screen').textContent = 'PLAY ON THIS SCREEN'; $('screen').onclick = () => { snd.start(); begin(); };
  const ok = navigator.xr && ((await navigator.xr.isSessionSupported('immersive-ar').catch(() => false)) || (await navigator.xr.isSessionSupported('immersive-vr').catch(() => false))), b = $('enter'); b.disabled = !ok; b.textContent = ok ? 'ENTER HEADSET' : 'No headset found'; if (ok) b.onclick = enter; G.ready = true; if (qs.has('screen')) begin(); });
if (qs.has('local')) net.connect({ local: true, slot: +(qs.get('slot') || 0) }); else if (!qs.has('solo') && location.protocol !== 'file:') net.connect();
window.__dog = { get sim() { return sim; }, get me() { return mine(); }, G, VS, net, view, W, camera, scene, renderer, THREE, CLASS, Z0, enter, target,
  simulate(s) { for (let i = 0, n = Math.round(s * 60); i < n; i++) { readInput(1 / 60); controls(); if (VS.host) sim.step(1 / 60); else sim.drift(1 / 60, VS.slot); events(); } }, fly(p, y, r, t) { virt.fly = p || y || r || t ? [p, y, r || 0, t || 0] : null; }, tap(...n) { virt.tap = n; }, hold(n, on) { (virt.hold ||= {})[n] = on; } };
