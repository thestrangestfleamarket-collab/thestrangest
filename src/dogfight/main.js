// SPACE ACES' page: the headset (passthrough or space all round) or a screen, the whole fight a field in front of you, your ship flown by the thumbsticks (or the mouse) and pointed by your right hand, its weapons and shield, and the room everyone at /dogfight shares
import * as THREE from 'three';
import { Fight, CLASS, NAMES, WEAPONS, look, rot } from './sim.js';
import { View, TEAM } from './view.js';
import { Sound } from './audio.js';
import { Net } from './net.js';

const qs = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight); renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.03, 40000), view = new View(scene), W = view.W, snd = new Sound(), BACK = new THREE.Color(0x020309); scene.background = BACK;
addEventListener('resize', () => { if (renderer.xr.isPresenting) return; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
let sim = new Fight({ seed: +(qs.get('seed') || (Date.now() % 1e6)) });
const TS = 0.9 / 840, LEAD = 150, G = { xr: false, ar: false, started: false, cls: NAMES.includes(qs.get('ship')) ? qs.get('ship') : 'fighter', tpos: new THREE.Vector3(0, 1.15, -0.75), tyaw: 0, tscale: TS, el: 0.55, w: 0, placed: false, mouse: null, down: false, wheel: 0, depth: 0, t: 0, say: '', sayT: 0 };   // the whole arena is 0.9 m across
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
  p: (m) => { if (!VS.host || !Array.isArray(m.p) || (m.p.length !== 14 && m.p.length !== 15) || !m.p.every(Number.isFinite)) return; const s = sim.of(VS.peers.get(m.id)); if (!s) return; const a = m.p; if (s.alive) { s.p = a.slice(0, 3); s.q = a.slice(3, 7); s.v = a.slice(7, 10); s.thr = a[10]; } s.in.fire = !!a[11]; s.in.boost = !!a[12]; s.next = NAMES[a[13] | 0] || 'fighter'; s.in.w = Math.max(0, Math.min(WEAPONS.length - 1, a[14] | 0)); } });
seat();
function versus(dt) { if (!VS.on || !VS.peers.size) { VS.ev.length = 0; return; } VS.at += dt;
  if (VS.host) { if (VS.at >= 0.066) { VS.at = 0; net.send({ t: 's', s: sim.snapshot(VS.ev.splice(0)) }); } return; }
  const s = mine(); if (s && VS.at >= 0.05) { VS.at = 0; const r = v => Math.round(v * 100) / 100; net.send({ t: 'p', p: [...s.p.map(r), ...s.q.map(v => Math.round(v * 1000) / 1000), ...s.v.map(r), r(s.thr), s.in.fire ? 1 : 0, s.in.boost ? 1 : 0, NAMES.indexOf(G.cls), G.w] }); } }

// ---- the controllers, the keys ----
const hands = [0, 1].map(i => { const c = renderer.xr.getController(i), h = { c, src: null, last: new THREE.Vector3(), now: new THREE.Vector3() }; scene.add(c); c.addEventListener('connected', e => { h.src = e.data; }); c.addEventListener('disconnected', () => { h.src = null; }); return h; });
const hand = (side) => hands.find(h => h.src && h.src.handedness === side && h.src.gamepad);
const keys = new Set(), tapped = new Set(), virt = {}, I = { goal: null, aim: null, b: {}, p: {} }, ray = new THREE.Raycaster(), plane = new THREE.Plane(), FLIP = new THREE.Quaternion().setFromAxisAngle(UP, Math.PI);
addEventListener('keydown', e => { if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); keys.add(e.code); tapped.add(e.code); const n = +e.key; if (n >= 1 && n <= WEAPONS.length) pick(n - 1); }); addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
function readInput(dt) {
  const b = {}, L = hand('left'), R = hand('right'), k = (c) => keys.has(c) || tapped.has(c); I.goal = I.aim = null;
  if (G.xr) {
    // the thumbsticks fly the ship: the left one across the field the way you face (forward, back, left, right), the right one up and down; the controller only points the nose
    const dz = v => Math.abs(v) > 0.15 ? (v - Math.sign(v) * 0.15) / 0.85 : 0, la = L ? L.src.gamepad.axes : [], ra = R ? R.src.gamepad.axes : [], mx = dz(la[2] || 0), mf = -dz(la[3] || 0), my = -dz(ra[3] || 0), me = mine();
    if (R) { const g = R.src.gamepad; b.fire = g.buttons[0]?.pressed; b.wnext = g.buttons[4]?.pressed; b.wprev = g.buttons[5]?.pressed; R.c.getWorldQuaternion(q1); q2.setFromAxisAngle(UP, -G.tyaw).multiply(q1).multiply(FLIP); I.aim = [q2.x, q2.y, q2.z, q2.w]; }
    if (L) { const g = L.src.gamepad; b.boost = g.buttons[0]?.pressed; b.lgrip = g.buttons[1]?.pressed; b.next = g.buttons[5]?.pressed; }
    if (me && me.alive && (L || R)) { renderer.xr.getCamera().getWorldDirection(v3); v3.y = 0; if (v3.lengthSq() < 1e-4) v3.set(0, 0, -1); v3.normalize();
      v2.set(-v3.z * mx + v3.x * mf, my, v3.x * mx + v3.z * mf).applyAxisAngle(UP, -G.tyaw); I.goal = [me.p[0] + v2.x * LEAD, me.p[1] + v2.y * LEAD, me.p[2] + v2.z * LEAD]; } }
  else {
    // the mouse flies the ship across the field as you see it; W and S take it nearer and farther; it faces where it is going
    b.fire = k('Space') || G.down; b.boost = k('ShiftLeft') || k('ShiftRight'); b.next = k('KeyC'); b.wnext = k('KeyE') || G.wheel > 0; b.wprev = k('KeyQ') || G.wheel < 0; G.wheel = 0;
    G.depth = THREE.MathUtils.clamp(G.depth + ((k('KeyS') || k('ArrowDown') ? 1 : 0) - (k('KeyW') || k('ArrowUp') ? 1 : 0)) * 0.5 * dt, -0.45, 0.45);
    if (G.mouse) { camera.getWorldDirection(v3); plane.setFromNormalAndCoplanarPoint(v3, v2.copy(G.tpos).addScaledVector(v3, -G.depth)); ray.setFromCamera(G.mouse, camera); if (ray.ray.intersectPlane(plane, v2)) { W.worldToLocal(v2); I.goal = [v2.x, v2.y, v2.z]; } }
    tapped.clear(); }
  if (virt.goal) I.goal = virt.goal.slice(); if (virt.aim) I.aim = look(virt.aim); for (const n in virt.hold || {}) if (virt.hold[n]) b[n] = true; for (const n of virt.tap || []) b[n] = true; virt.tap = null;
  I.p = {}; for (const n in b) if (b[n] && !I.b[n]) I.p[n] = true; I.b = b;
  // the left grip carries the field
  if (G.xr) { const L2 = hand('left'); if (L2) { L2.c.getWorldPosition(L2.now); if (b.lgrip) { v2.subVectors(L2.now, L2.last); G.tpos.add(v2); } L2.last.copy(L2.now); } }
}
function pick(w) { if (w === G.w) return; G.w = w; say(WEAPONS[w].name, 1.6); snd.play('ui_click', 0.5); }
// the whole fight at one size, the same all the time
function place() {
  W.matrix.compose(G.tpos, q1.setFromAxisAngle(UP, G.tyaw), v1.setScalar(G.tscale));
  view.board.position.set(0, 0.66, -0.2).applyAxisAngle(UP, G.tyaw).add(G.tpos); view.board.rotation.set(0, G.tyaw, 0); view.board.scale.setScalar(1.2);
  W.matrixWorldNeedsUpdate = true; W.updateMatrixWorld(true);
  if (!G.xr) { const D = 0.86; camera.position.set(G.tpos.x + Math.sin(G.tyaw) * Math.cos(G.el) * D, G.tpos.y + Math.sin(G.el) * D, G.tpos.z + Math.cos(G.tyaw) * Math.cos(G.el) * D); camera.lookAt(G.tpos.x, G.tpos.y, G.tpos.z); camera.updateMatrixWorld(); view.board.position.copy(camera.localToWorld(v1.set(0, 0.405, -0.8))); view.board.quaternion.copy(camera.quaternion); view.board.scale.setScalar(0.72); }   // on a screen the board sits at the top of the view
}
// on a screen: the mouse flies, a click fires, the wheel changes weapon, a right-button drag turns the view
{ const el = renderer.domElement; let at = null; el.style.touchAction = 'none'; el.addEventListener('contextmenu', e => e.preventDefault());
  const ndc = e => { const r = el.getBoundingClientRect(); return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); };
  el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); if (e.button === 2) at = [e.clientX, e.clientY]; else { G.down = true; G.mouse = ndc(e); } });
  el.addEventListener('pointerup', e => { if (e.button === 2) at = null; else G.down = false; }); el.addEventListener('pointercancel', () => { at = null; G.down = false; });
  el.addEventListener('pointermove', e => { if (G.xr) return; if (at) { G.tyaw -= (e.clientX - at[0]) * 0.006; G.el = THREE.MathUtils.clamp(G.el + (e.clientY - at[1]) * 0.005, 0.05, 1.45); at = [e.clientX, e.clientY]; } else G.mouse = ndc(e); });
  el.addEventListener('wheel', e => { e.preventDefault(); if (!G.xr && Math.abs(e.deltaY) > 1) G.wheel = Math.sign(e.deltaY); }, { passive: false }); }
function controls() {
  const me = mine(), P = I.p;
  if (P.next) { G.cls = NAMES[(NAMES.indexOf(G.cls) + 1) % 3]; if (me && VS.host) me.next = G.cls; say('NEXT SHIP: ' + CLASS[G.cls].name, 2.5); snd.play('ui_click', 0.5); }
  if (P.wnext || P.wprev) pick((G.w + (P.wnext ? 1 : WEAPONS.length - 1)) % WEAPONS.length);
  if (!me) return; if (VS.host) me.next = G.cls; const N = me.in; N.goal = I.goal || (me.alive ? (N.goal || me.p.slice()) : null); N.aim = I.aim; N.w = G.w; N.assist = G.xr ? 0.975 : 0.93; N.fire = !!I.b.fire && me.alive; N.boost = !!I.b.boost;
  if (!VS.host && N.fire && me.alive && me.cool <= 0 && sim.over < 0) { sim.shoot(me); snd.play(WEAPONS[G.w].snd, 0.3); }   // a follower sees and hears its own shot at once; the fight's judge fires the one that counts
}
// the ship your nose is turned to
function target(me) { if (!me || !me.alive) return null; const f = rot(me.q, [0, 0, 1]); let best = null, bd = 0.5; for (const s of sim.ships) { if (s.team === me.team || !s.alive) continue; const dx = s.p[0] - me.p[0], dy = s.p[1] - me.p[1], dz = s.p[2] - me.p[2], d = Math.hypot(dx, dy, dz) || 1, a = (dx * f[0] + dy * f[1] + dz * f[2]) / d - d / 4000; if (a > bd) { bd = a; best = s; } } return best; }
function events() {
  const me = mine(), at = p => { v1.set(p[0], p[1], p[2]).applyMatrix4(W.matrixWorld); return [v1.x, v1.y, v1.z]; }, near = 1;
  for (const e of sim.ev) {
    if (e.t === 'fire') { if (!VS.host) { if (me && e.id === me.id) continue; const P = e.w >= 0 ? WEAPONS[e.w] : null; sim.bolts.push({ p: e.p.slice(), v: e.v.slice(), t: (P || CLASS[NAMES[e.k]].gun).ttl, team: e.team, by: e.id, k: e.k, w: e.w ?? -1, home: P && P.home ? P.home : 0, tg: e.tg ?? -1 }); } if (!(me && e.id === me.id && !VS.host)) snd.play(e.w >= 0 ? WEAPONS[e.w].snd : ['gun', 'gun2', 'cannon'][e.k], me && e.id === me.id ? 0.3 : 0.16, near ? null : at(e.p)); }
    else if (e.t === 'hit') { view.burst(e.p, e.sh ? 16 : 9, 0.25, e.sh ? 0x7fdcff : 0xffd9a0); if (e.sh) view.shieldHit(e.id); if (me && e.id === me.id) { snd.play('hit', 0.6); buzz(0.8, 80); } }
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
  if (G.xr && !G.placed) { const c = renderer.xr.getCamera(); c.getWorldPosition(v1); c.getWorldDirection(v2); v2.y = 0; if (v2.lengthSq() > 1e-4) { v2.normalize(); G.tpos.set(v1.x + v2.x * 0.72, v1.y - 0.32, v1.z + v2.z * 0.72); G.tyaw = Math.atan2(-v2.x, -v2.z); G.placed = true; } }   // the field set down in front of you, at chest height
  readInput(dt); controls(); advance(dt); versus(dt); place();
  const me = mine(), c = renderer.xr.isPresenting ? renderer.xr.getCamera() : camera; c.getWorldPosition(v3); if (G.sayT > 0) G.sayT -= dt;
  const line = G.sayT > 0 ? G.say : !me ? 'JOINING THE FIGHT...' : !me.alive ? 'BACK IN ' + Math.max(1, Math.ceil(me.dead)) + ' · NEXT SHIP: ' + CLASS[G.cls].name : '';
  view.update(sim, dt, { me, tgt: target(me), eye: v3, ar: G.ar, lines: line, n: VS.peers.size + 1, gun: WEAPONS[G.w], wi: G.w, xr: G.xr });
  c.getWorldDirection(v1); snd.hear(v3, v1, UP); if ($('hint')) $('hint').textContent = G.xr ? '' : hint(me);
  renderer.render(scene, camera);
}
function hint(me) { return !me || !me.alive ? 'C next ship   RIGHT-DRAG turn the view   WHEEL or 1-5 weapon' : 'MOUSE flies   CLICK or SPACE fires   W S nearer / farther   WHEEL, Q E or 1-5 weapon   SHIFT boost   C next ship   RIGHT-DRAG turn the view'; }

// ---- starting ----
async function enter() {
  snd.start(); let kind = 'immersive-ar'; if (!(await navigator.xr.isSessionSupported(kind).catch(() => false))) kind = 'immersive-vr';
  let session; try { session = await navigator.xr.requestSession(kind, { requiredFeatures: ['local-floor'] }); } catch (e) { $('status').textContent = 'The headset did not start: ' + e.message; return; }
  G.xr = true; G.ar = kind === 'immersive-ar'; scene.background = null; renderer.setClearColor(0, 0); renderer.xr.setFoveation(1); await renderer.xr.setSession(session); begin();
  session.addEventListener('end', () => { G.xr = false; G.ar = false; G.started = false; G.placed = false; G.tpos.set(0, 1.15, -0.75); G.tyaw = 0; scene.background = BACK; place(); $('lobby').classList.remove('hidden'); });
}
function begin() { G.started = true; $('lobby').classList.add('hidden'); $('hint').hidden = G.xr; const me = mine(); if (me && VS.host) { me.next = G.cls; if (me.cls !== G.cls) sim.spawn(me); } if (!G.xr) G.mouse = new THREE.Vector2(0, 0); place(); say(G.xr ? 'STICKS FLY · RIGHT HAND POINTS · TRIGGER FIRES · A B CHANGE WEAPON' : 'THE MOUSE FLIES YOUR SHIP · CLICK FIRES · WHEEL CHANGES WEAPON', 7); }
for (const b of document.querySelectorAll('[data-ship]')) b.onclick = () => { G.cls = b.dataset.ship; for (const o of document.querySelectorAll('[data-ship]')) o.setAttribute('aria-pressed', String(o === b)); $('about').textContent = CLASS[G.cls].say; };
place(); renderer.setAnimationLoop(frame);
view.load(k => { $('status').textContent = 'Loading the ships... ' + Math.round(k * 100) + '%'; }).then(async () => { view.rocks(sim.rocks); $('status').textContent = ''; $('screen').disabled = false; $('screen').textContent = 'PLAY ON THIS SCREEN'; $('screen').onclick = () => { snd.start(); begin(); };
  const ok = navigator.xr && ((await navigator.xr.isSessionSupported('immersive-ar').catch(() => false)) || (await navigator.xr.isSessionSupported('immersive-vr').catch(() => false))), b = $('enter'); b.disabled = !ok; b.textContent = ok ? 'ENTER HEADSET' : 'No headset found'; if (ok) b.onclick = enter; G.ready = true; if (qs.has('screen')) begin(); });
if (qs.has('local')) net.connect({ local: true, slot: +(qs.get('slot') || 0) }); else if (!qs.has('solo') && location.protocol !== 'file:') net.connect();
window.__dog = { get sim() { return sim; }, get me() { return mine(); }, G, VS, net, view, W, camera, scene, renderer, THREE, CLASS, WEAPONS, TS, enter, target, pick,
  simulate(s) { for (let i = 0, n = Math.round(s * 60); i < n; i++) { readInput(1 / 60); controls(); if (VS.host) sim.step(1 / 60); else sim.drift(1 / 60, VS.slot); events(); } }, goal(p, aim) { virt.goal = p || null; virt.aim = aim || null; }, tap(...n) { virt.tap = n; }, hold(n, on) { (virt.hold ||= {})[n] = on; } };
