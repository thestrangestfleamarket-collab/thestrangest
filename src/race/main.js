// LIVING ROOM GRAND PRIX: toy cars racing a real circuit laid on your floor, in a Quest 3 in passthrough or on a screen (the page: room, track, cars, race, headset, sounds)
import * as THREE from 'three';
import { Vehicle, SPEC } from '../drive/vehicle.js';
import { CIRCUITS } from './circuits.js';
import { N, HALF_W, rect, simRoom, roomFrom, makeGrid, loadTrack, toRoom, autoFit } from './fit.js';

const $ = id => document.getElementById(id);
const K = 160, LAPS = 3, CARLEN = 3.9, KITS = ['convertible-60s', 'muscle-car-60s', 'wedge-coupe-80s', 'station-wagon-70s'];   // K: metres of the cars' world to one unit of a circuit
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

// ---------- renderer / scene ----------
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor');
const scene = new THREE.Scene(), BG = new THREE.Color(css('--tarmac')); scene.background = BG;
const camera = new THREE.PerspectiveCamera(55, 1, 0.02, 900);
scene.add(new THREE.HemisphereLight(0xffffff, 0x556070, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(2, 5, 3); scene.add(sun);
const world = new THREE.Group(); scene.add(world);
const roomGroup = new THREE.Group(), trackGroup = new THREE.Group(), raceGroup = new THREE.Group(), trackMeshes = new THREE.Group();
const solids = new THREE.Group(), outlines = new THREE.Group(), wallsG = new THREE.Group();
world.add(roomGroup, trackGroup); roomGroup.add(solids, outlines, wallsG); trackGroup.add(trackMeshes, raceGroup); raceGroup.scale.setScalar(1 / K);
const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true, depthWrite: false }));
{ const p = sky.geometry.attributes.position, c = new Float32Array(p.count * 3), top = new THREE.Color(0x6fb2e8), bot = new THREE.Color(0xe9eef2), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) { t.lerpColors(bot, top, Math.max(0, p.getY(i) / 400)); c.set([t.r, t.g, t.b], i * 3); }
  sky.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
sky.visible = false; scene.add(sky);

function geo(pos, idx, col) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
const capIndices = poly => THREE.ShapeUtils.triangulateShape(poly.map(p => new THREE.Vector2(p[0], p[1])), []).flat();
function prism(poly, y0, h) {
  const pos = [], idx = [], n = poly.length;
  for (const p of poly) pos.push(p[0], y0 + h, p[1]);
  idx.push(...capIndices(poly));
  for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n], k = pos.length / 3; pos.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y0 + h, b[1], a[0], y0 + h, a[1]); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  return geo(pos, idx);
}
const clearGroup = g => { for (const c of [...g.children]) { c.geometry?.dispose(); g.remove(c); } };

// ---------- room ----------
let room = null, grid = null;
const matFloor = new THREE.MeshLambertMaterial({ color: 0xb9a98e, side: THREE.DoubleSide }), matFurn = new THREE.MeshLambertMaterial({ color: 0x5d6f8a, side: THREE.DoubleSide });
const matWall = new THREE.MeshLambertMaterial({ color: 0xdfe3e6, side: THREE.DoubleSide }), matLine = new THREE.LineBasicMaterial({ color: 0xffc93c });
function buildRoomMeshes() {
  [solids, outlines, wallsG].forEach(clearGroup);
  const y = room.floorY, f = room.floor, fp = []; for (const p of f) fp.push(p[0], y - 0.002, p[1]);
  solids.add(new THREE.Mesh(geo(fp, capIndices(f)), matFloor));
  const loop = (poly, yy) => new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(poly.map(p => new THREE.Vector3(p[0], yy, p[1]))), matLine);
  outlines.add(loop(f, y + 0.004));
  for (const o of room.obstacles) { solids.add(new THREE.Mesh(prism(o.poly, y, o.h), matFurn)); outlines.add(loop(o.poly, y + 0.004)); }
  const pos = [], idx = [], H = 2.5;
  for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length], k = pos.length / 3; pos.push(a[0], y, a[1], b[0], y, b[1], b[0], y + H, b[1], a[0], y + H, a[1]); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  wallsG.add(new THREE.Mesh(geo(pos, idx), matWall));
}
function setRoom(r) { room = r; grid = makeGrid(r); buildRoomMeshes(); if (fitMode === 'auto') fit(); else applyPlace(); }

// ---------- track ----------
const place = { cx: 0, cz: 0, rot: 0, scale: 2 };
let fitMode = 'auto', fitNote = '', circuitIdx = 0, T = null, vt = new Float32Array(N);
function loadCircuit(i) {
  circuitIdx = i; T = loadTrack(CIRCUITS[i].pts);
  // the speed each point allows: what the tyres hold in its bend, then what braking for the next allows
  for (let k = 0; k < N; k++) vt[k] = Math.min(SPEC.topSpeed, Math.sqrt(8.5 / Math.max(T.kap[k] / K, 1e-4)));
  for (let pass = 0; pass < 2; pass++) for (let k = N - 1; k >= 0; k--) vt[k] = Math.min(vt[k], Math.sqrt(vt[(k + 1) % N] ** 2 + 2 * 6.5 * T.ds * K));
  clearGroup(trackMeshes);
  const strip = (r0, r1, y, colFn) => { const pos = [], idx = [], col = [];
    for (let k = 0; k <= N; k++) { const j = k % N, nx = -T.tz[j], nz = T.tx[j]; pos.push(T.px[j] + nx * r0, y, T.pz[j] + nz * r0, T.px[j] + nx * r1, y, T.pz[j] + nz * r1);
      const c = colFn(k); col.push(...c, ...c); if (k < N) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    return new THREE.Mesh(geo(pos, idx, col), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); };
  const grey = [0.16, 0.17, 0.2], red = [0.89, 0.23, 0.18], white = [0.95, 0.94, 0.9];
  trackMeshes.add(strip(-HALF_W, HALF_W, 0.0010, () => grey), strip(-HALF_W - 0.005, -HALF_W, 0.0014, k => (k >> 1) & 1 ? red : white), strip(HALF_W, HALF_W + 0.005, 0.0014, k => (k >> 1) & 1 ? red : white));
  const nx = -T.tz[0], nz = T.tx[0], w = 0.004, lp = [];
  for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) lp.push(T.px[0] + nx * HALF_W * s + T.tx[0] * w * t, 0.0018, T.pz[0] + nz * HALF_W * s + T.tz[0] * w * t);
  trackMeshes.add(new THREE.Mesh(geo(lp, [0, 1, 2, 0, 2, 3]), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })));
}
function applyPlace() {
  trackGroup.position.set(place.cx, room.floorY, place.cz); trackGroup.rotation.y = -place.rot; trackGroup.scale.setScalar(place.scale);
  $('rngRot').value = ((place.rot * 180 / Math.PI) % 360 + 360) % 360; $('rngSize').value = place.scale;
}
function fit() {
  const best = autoFit(T, grid); fitMode = 'auto';
  if (best) { Object.assign(place, best); fitNote = 'Auto-fit: largest clear layout'; }
  else { Object.assign(place, { cx: grid.cx, cz: grid.cz, rot: 0, scale: Math.max(0.5, Math.min(grid.w, grid.h) * 0.7) }); fitNote = 'Room is tight: placed in the middle, move it by hand'; }
  applyPlace();
}
function manual() { fitMode = 'manual'; fitNote = 'Placed by hand'; applyPlace(); }

// ---------- the cars' ground: flat floor, road or carpet, and the room's walls and furniture as things to hit ----------
const tmp = { x: 0, z: 0 };
const ground = {
  meta: { half: 1e9 }, height: () => 0,
  surface(x, z, y, o) { const on = T.road(x / K, z / K); o.y = 0; o.nx = 0; o.ny = 1; o.nz = 0; o.type = on ? 0 : 2; o.mu = on ? 1.05 : 0.7; o.bridge = false; return o; },
  collideCircle(px, pz, r, y0, y1, hits) {
    toRoom(place, px / K, pz / K, tmp); const c = grid.clear(tmp.x, tmp.z), need = 0.03; if (c >= need) return 0;
    const e = grid.cell * 1.5; let gx = grid.clear(tmp.x + e, tmp.z) - grid.clear(tmp.x - e, tmp.z), gz = grid.clear(tmp.x, tmp.z + e) - grid.clear(tmp.x, tmp.z - e);
    if (Math.abs(gx) + Math.abs(gz) < 1e-6) { gx = place.cx - tmp.x; gz = place.cz - tmp.z; }
    const l = Math.hypot(gx, gz) || 1, cs = Math.cos(place.rot), sn = Math.sin(place.rot); gx /= l; gz /= l;
    hits[0] = { nx: gx * cs + gz * sn, nz: -gx * sn + gz * cs, depth: Math.min(0.5, (need - c) * K / place.scale) }; return 1;
  },
};

// ---------- cars: the racing-cars kit's models on the night drive's vehicle physics ----------
function boxCar(color) {
  const g = new THREE.Group(), m = c => new THREE.MeshLambertMaterial({ color: c }), box = (w, h, d, x, y, z, c) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m(c)); b.position.set(x, y, z); g.add(b); };
  box(1.6, 0.5, 3.8, 0, 0.55, 0, color); box(1.4, 0.45, 1.8, 0, 1.0, 0.3, 0x22252b); return g;
}
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
function kitPart(G, glass) {
  const g = new THREE.Group();
  for (const q of G) { const P = new Int16Array(b64(q.p).buffer), Nn = new Int8Array(b64(q.n).buffer), Cc = b64(q.c), I = new Uint16Array(b64(q.i).buffer), n = P.length / 3, p = new Float32Array(n * 3), nn = new Float32Array(n * 3), c = new Float32Array(n * 3);
    for (let v = 0; v < n; v++) for (let k = 0; k < 3; k++) { p[v * 3 + k] = P[v * 3 + k] * q.s[k] + q.o[k]; nn[v * 3 + k] = Nn[v * 3 + k] / 127; c[v * 3 + k] = Math.pow(Cc[v * 3 + k] / 255, 2.2); }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(p, 3)); ge.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); ge.setAttribute('color', new THREE.BufferAttribute(c, 3)); ge.setIndex(new THREE.BufferAttribute(I, 1));
    g.add(new THREE.Mesh(ge, new THREE.MeshLambertMaterial(glass ? { vertexColors: true, transparent: true, opacity: 0.55 } : { vertexColors: true }))); }
  return g;
}
function kitCar(d) {
  const g = new THREE.Group(), turn = new THREE.Group(), sc = CARLEN / d.size[2]; turn.rotation.y = Math.PI; turn.scale.setScalar(sc); g.add(turn);   // the kit's cars face +z, the physics' -z
  turn.add(kitPart(d.body), kitPart(d.glass, true)); g.userData.wheels = [];
  for (const w of d.wheels) { const h = new THREE.Group(), spin = kitPart(d.wheel); h.position.set(w[0], w[1], w[2]); h.add(spin); turn.add(h); g.userData.wheels.push({ h, spin, y: w[1], sc, front: w[2] > 0, left: w[0] > 0 }); }
  g.userData.eye = d.eye ? new THREE.Vector3(-d.eye[0] * sc, d.eye[1] * sc, -d.eye[2] * sc) : new THREE.Vector3(0, 1.15, 0.2);
  return g;
}
const COLORS = [0xe23b2e, 0x2f7de1, 0xffc93c, 0x35b56a];
const karts = COLORS.map((c, i) => { const veh = new Vehicle(ground); veh.power = true; veh.epb = false; veh.gear = 'D';
  const mesh = boxCar(c); mesh.userData.eye = new THREE.Vector3(0, 1.15, 0.2); raceGroup.add(mesh);
  return { veh, mesh, ai: i > 0, skill: [1, 0.86, 0.91, 0.96][i], off: 0, idx: 0, total: 0, finish: 0, stuck: 0, over: 0, in: { throttle: 0, brake: 1, steer: 0, handbrake: false } }; });
const player = karts[0];
fetch('race-assets/cars.json').then(r => r.ok ? r.json() : null).then(d => { if (!d) return;
  karts.forEach((k, i) => { const c = d.cars[KITS[i]]; if (!c) return; raceGroup.remove(k.mesh); k.mesh = kitCar(c); raceGroup.add(k.mesh); }); G.cars = true; }).catch(() => {});
const yawOf = i => Math.atan2(-T.tx[i], -T.tz[i]);
function gridStart() {
  karts.forEach((k, i) => { const slot = k.ai ? i - 1 : 3, idx = (N - 3 - slot * 3) % N; k.off = (slot % 2 ? 1 : -1) * 0.011; k.idx = idx; k.total = idx - N; k.finish = 0; k.stuck = 0; k.over = 0;
    k.veh.gear = 'D'; k.veh.place((T.px[idx] - T.tz[idx] * k.off) * K, (T.pz[idx] + T.tx[idx] * k.off) * K, yawOf(idx)); });
}
function backOnTrack(k) { const i = k.idx; k.veh.gear = 'D'; k.veh.place(T.px[i] * K, T.pz[i] * K, yawOf(i)); k.stuck = 0; k.over = 0; }
function nearest(k) {
  const x = k.veh.pos.x / K, z = k.veh.pos.z / K; let bi = k.idx, bd = 1e9;
  const scan = (from, to) => { for (let o = from; o <= to; o++) { const j = ((k.idx + o) % N + N) % N, d = (T.px[j] - x) ** 2 + (T.pz[j] - z) ** 2; if (d < bd) { bd = d; bi = j; } } };
  scan(-6, 14); if (bd > 0.1 ** 2) { bd = 1e9; scan(0, N - 1); }
  let d = bi - k.idx; if (d > N / 2) d -= N; if (d < -N / 2) d += N; k.total += d; k.idx = bi;
}
// a driver for a car: steers at a point ahead on the road and holds the speed the road allows there
const _f = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3();
function autopilot(k) {
  const v = k.veh, sp = v.fwdSpeed, ahead = Math.max(2, Math.round((5 + Math.max(0, sp) * 0.3) / (T.ds * K))), j = (k.idx + ahead) % N;
  const dx = (T.px[j] - T.tz[j] * k.off) * K - v.pos.x, dz = (T.pz[j] + T.tx[j] * k.off) * K - v.pos.z;
  _f.set(0, 0, -1).applyQuaternion(v.quat); _r.set(1, 0, 0).applyQuaternion(v.quat);
  const a = Math.atan2(dx * _r.x + dz * _r.z, dx * _f.x + dz * _f.z), want = vt[(k.idx + 2) % N] * k.skill;
  k.in.steer = Math.max(-1, Math.min(1, a * 2.4)); k.in.throttle = sp < want ? Math.max(0.15, Math.min(1, (want - sp) * 0.5)) : 0; k.in.brake = sp > want + 1 ? Math.min(1, (sp - want) * 0.25) : 0;
}
function stepCar(k, dt, hold) {
  const v = k.veh, i = k.in;
  if (hold) { v.update(dt, { throttle: 0, brake: 1, steer: 0, handbrake: false }); return; }
  v.extraCircles.length = 0;
  for (const o of karts) if (o !== k) { _f.set(0, 0, -1).applyQuaternion(o.veh.quat); v.extraCircles.push([o.veh.pos.x + _f.x * 1.1, o.veh.pos.z + _f.z * 1.1, 0.85, o.veh.pos.y], [o.veh.pos.x - _f.x * 1.1, o.veh.pos.z - _f.z * 1.1, 0.85, o.veh.pos.y]); }
  v.update(dt, i); nearest(k);
  _u.set(0, 1, 0).applyQuaternion(v.quat); k.over = _u.y < 0.35 ? k.over + dt : 0;
  k.stuck = (k.ai || k.auto) && Math.abs(v.fwdSpeed) < 0.8 ? k.stuck + dt : 0;
  if (k.over > 1.5 || k.stuck > 3 || !isFinite(v.pos.x + v.pos.y + v.pos.z)) backOnTrack(k);
}
function playerInput(c, dt) {
  const v = player.veh, i = player.in, sp = Math.abs(v.fwdSpeed);
  if (c.brake > 0.1 && v.fwdSpeed < 0.6 && c.throttle < 0.1) { v.gear = 'R'; i.throttle = c.brake; i.brake = 0; }
  else { if (v.gear === 'R' && (c.throttle > 0.1 || c.brake < 0.1)) v.gear = 'D'; i.throttle = v.gear === 'D' ? c.throttle : 0; i.brake = v.gear === 'D' ? c.brake : c.throttle; }
  i.steer += (c.steer * (0.3 + 0.7 / (1 + sp * sp / 180)) - i.steer) * Math.min(1, dt * 9);
}

// ---------- the race ----------
const G = { cars: false, auto: false };
let state = 'edit', view = 'ar', clock = 0, raceT = 0, lapStart = 0, bestLap = 0, lastLap = 0, result = null, fpAnchor = null;
function toEdit() { state = 'edit'; setView('ar'); gridStart(); result = null; syncUI(); }
function startRace() { gridStart(); state = 'countdown'; clock = 3; raceT = 0; lapStart = 0; bestLap = 0; lastLap = 0; result = null; snd.beepAt = 3; syncUI(); snd.start(); }
function setView(v) { view = v; if (v === 'ar') { world.matrixAutoUpdate = true; world.position.set(0, 0, 0); world.quaternion.identity(); world.scale.setScalar(1); fpAnchor = null; } syncUI(); }
function toggleView() { if (state !== 'edit') setView(view === 'ar' ? 'fp' : 'ar'); }
const fmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + s.toFixed(2).padStart(5, '0'); };
function tick(dt, c) {
  if (state === 'countdown') { clock -= dt; if (clock <= 0) state = 'race'; }
  const racing = state === 'race' || state === 'finished';
  if (racing) raceT += dt;
  if (state !== 'edit') for (const k of karts) {
    const before = Math.floor(k.total / N);
    if (k.ai || G.auto || state === 'finished') { k.auto = !k.ai; autopilot(k); } else { k.auto = false; playerInput(c, dt); }
    stepCar(k, dt, !racing);
    const laps = Math.floor(k.total / N);
    if (laps > before && !k.ai && racing) { if (before >= 0) { lastLap = raceT - lapStart; bestLap = bestLap ? Math.min(bestLap, lastLap) : lastLap; } lapStart = raceT; }
    if (laps >= LAPS && !k.finish) { k.finish = raceT; if (!k.ai) { state = 'finished'; result = { pos: karts.filter(o => o.finish).length, time: raceT }; syncUI(); } }
  }
  for (const k of karts) { const v = k.veh, m = k.mesh;
    m.position.copy(SPEC.com).applyQuaternion(v.quat).multiplyScalar(-1).add(v.pos); m.quaternion.copy(v.quat);
    if (m.userData.wheels) for (const w of m.userData.wheels) { const pw = v.wheels.find(q => q.front === w.front && q.left === w.left); w.h.position.y = w.y + pw.comp / w.sc; w.h.rotation.y = pw.steer; w.spin.rotation.x = -pw.spin; } }
}
const position = () => 1 + karts.filter(o => o.ai && (o.finish || o.total > player.total)).length;
function hud() {
  const c = CIRCUITS[circuitIdx], roomLen = T.len * place.scale;
  if (state === 'edit') return { title: c.name.toUpperCase(), lines: [`${c.km} km lap shrunk to ${roomLen.toFixed(1)} m  (1:${Math.round(c.km * 1000 / roomLen)})`, fitNote,
    room.source === 'fallback' ? 'No room scan found. Press X to scan the room.' : room.source === 'scan' ? `Room scan: ${room.obstacles.length} obstacle${room.obstacles.length === 1 ? '' : 's'}` : 'Demo room'] };
  if (state === 'finished') return { title: `FINISHED P${result.pos}`, lines: [`Race ${fmt(result.time)}`, `Best lap ${fmt(bestLap)}`] };
  const lap = Math.max(1, Math.min(LAPS, Math.floor(player.total / N) + 1));
  return { title: `LAP ${lap}/${LAPS}   P${position()}/4`, lines: [`Lap ${fmt(raceT - lapStart)}   Best ${bestLap ? fmt(bestLap) : '-:--.--'}`, `${Math.round(Math.abs(player.veh.fwdSpeed) * 3.6)} km/h` + (player.veh.gear === 'R' ? '   REVERSE' : '')] };
}

// ---------- sounds: the night drive's recordings, played by what the player's car does ----------
const snd = { ctx: null, buf: {}, beepAt: 0, hitT: 0,
  start() { if (this.ctx) { this.ctx.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const ctx = this.ctx = new AC();
    const loop = n => { const g = ctx.createGain(); g.gain.value = 0; g.connect(ctx.destination); const o = { g, src: null }; this.load(n).then(b => { if (!b) return; const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.connect(g); s.start(); o.src = s; }); return o; };
    this.motor = loop('motor_whine'); this.skid = loop('tire_skid'); this.roll = loop('road_roll'); for (const n of ['crash_light', 'crash_medium', 'warning_beep', 'start_chime']) this.load(n); },
  load(n) { return this.buf[n] || (this.buf[n] = fetch('race-assets/snd/' + n + '.ogg').then(r => r.ok ? r.arrayBuffer() : null).then(a => a ? this.ctx.decodeAudioData(a) : null).catch(() => null)); },
  play(n, vol) { if (!this.ctx) return; this.load(n).then(b => { if (!b) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); g.gain.value = vol; s.buffer = b; s.connect(g).connect(this.ctx.destination); s.start(); }); },
  tick(dt) { if (!this.ctx) return; const v = player.veh, on = state === 'race' || state === 'finished', sp = Math.abs(v.fwdSpeed), set = (o, x) => { o.g.gain.value += (x - o.g.gain.value) * Math.min(1, dt * 10); };
    set(this.motor, on ? 0.12 + 0.3 * player.in.throttle : 0); if (this.motor.src) this.motor.src.playbackRate.value = 0.6 + Math.min(1.6, v.motorRpm / 7000);
    set(this.skid, on ? Math.min(0.5, (v.skid || 0) * 0.6) : 0); set(this.roll, on ? Math.min(0.35, sp / 60) : 0); if (this.roll.src) this.roll.src.playbackRate.value = 0.7 + sp / 50;
    this.hitT -= dt; if (on && v.impact > 1.5 && this.hitT <= 0) { this.hitT = 0.4; this.play(v.impact > 6 ? 'crash_medium' : 'crash_light', Math.min(1, v.impact / 8)); }
    if (state === 'countdown' && Math.ceil(clock) < this.beepAt + 1 && clock > 0 && Math.ceil(clock) <= this.beepAt) { this.beepAt = Math.ceil(clock) - 1; this.play('warning_beep', 0.5); }
    if (state === 'race' && this.beepAt > -1) { this.beepAt = -1; this.play('start_chime', 0.7); } } };

// ---------- screen ----------
const sel = $('selCircuit'); CIRCUITS.forEach((c, i) => sel.add(new Option(`${c.name} (${c.km} km)`, i)));
function chooseCircuit(i) { loadCircuit((i + CIRCUITS.length) % CIRCUITS.length); sel.value = circuitIdx; gridStart(); if (fitMode === 'auto') fit(); else applyPlace(); }
sel.onchange = () => chooseCircuit(+sel.value);
$('rngRot').oninput = e => { place.rot = e.target.value * Math.PI / 180; manual(); };
$('rngSize').oninput = e => { place.scale = +e.target.value; manual(); };
$('btnAuto').onclick = () => fit();
$('btnShuffle').onclick = () => { fitMode = 'auto'; setRoom(simRoom(Math.random)); };
$('btnStart').onclick = startRace; $('btnPit').onclick = toEdit; $('btnView').onclick = toggleView;
const coarse = matchMedia('(pointer: coarse)').matches;
function syncUI() {
  const xr = renderer.xr.isPresenting;
  $('pit').hidden = state !== 'edit' || xr; $('racebar').hidden = state === 'edit' || xr; $('pads').hidden = !coarse || state === 'edit' || xr;
  $('btnView').textContent = view === 'fp' ? 'Room view' : 'Driver view'; $('btnShuffle').hidden = room?.source !== 'sim';
}
const keys = {};
addEventListener('keydown', e => { if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return; keys[e.code] = true;
  if (e.code === 'KeyV') toggleView(); if (e.code === 'KeyR') backOnTrack(player); if (e.code === 'Enter' && state === 'edit') startRace(); if (e.code === 'Escape' && state !== 'edit') toEdit();
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); });
addEventListener('keyup', e => { keys[e.code] = false; });
for (const [id, code] of [['padL', 'ArrowLeft'], ['padR', 'ArrowRight'], ['padG', 'ArrowUp'], ['padB', 'ArrowDown']]) { const b = $(id); b.onpointerdown = e => { keys[code] = true; b.setPointerCapture(e.pointerId); }; b.onpointerup = b.onpointercancel = () => { keys[code] = false; }; }
const orbit = { az: 0.5, el: 0.95, r: 5.2 }; let drag = null;
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = new THREE.Vector3();
function floorHit(e) { const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height * 2 - 1)); ray.setFromCamera(ndc, camera); return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -room.floorY), hit); }
canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); const h = state === 'edit' && floorHit(e);
  drag = h && Math.hypot(h.x - place.cx, h.z - place.cz) < 0.55 * place.scale ? { move: true, dx: place.cx - h.x, dz: place.cz - h.z } : { x: e.clientX, y: e.clientY }; };
canvas.onpointermove = e => { if (!drag) return;
  if (drag.move) { const h = floorHit(e); if (h) { place.cx = h.x + drag.dx; place.cz = h.z + drag.dz; manual(); } }
  else { orbit.az -= (e.clientX - drag.x) * 0.006; orbit.el = Math.min(1.5, Math.max(0.15, orbit.el - (e.clientY - drag.y) * 0.005)); drag.x = e.clientX; drag.y = e.clientY; } };
canvas.onpointerup = canvas.onpointercancel = () => { drag = null; };
canvas.addEventListener('wheel', e => { e.preventDefault(); orbit.r = Math.min(12, Math.max(1.2, orbit.r * (1 + Math.sign(e.deltaY) * 0.08))); }, { passive: false });
const keyControls = () => ({ throttle: keys.ArrowUp || keys.KeyW ? 1 : 0, brake: keys.ArrowDown || keys.KeyS ? 1 : 0, steer: (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0) });
// where the driver's eyes are in the room, and which way the car points there
const eyeRoom = new THREE.Vector3();
function driverEye() {
  const m = player.mesh, e = _u.copy(m.userData.eye).applyQuaternion(m.quaternion).add(m.position); toRoom(place, e.x / K, e.z / K, tmp); eyeRoom.set(tmp.x, room.floorY + e.y * place.scale / K, tmp.z);
  _f.set(0, 0, -1).applyQuaternion(player.veh.quat); return Math.atan2(_f.z, _f.x) + place.rot;
}
function screenCamera() {
  if (view === 'fp') { const a = driverEye(); camera.near = 0.002; camera.position.copy(eyeRoom); camera.lookAt(eyeRoom.x + Math.cos(a), eyeRoom.y - 0.06, eyeRoom.z + Math.sin(a)); }
  else { camera.near = 0.02; const t = new THREE.Vector3(grid.cx, room.floorY, grid.cz), ce = Math.cos(orbit.el), R = orbit.r * Math.max(1, 1.15 / camera.aspect);
    camera.position.set(t.x + R * ce * Math.sin(orbit.az), t.y + R * Math.sin(orbit.el), t.z + R * ce * Math.cos(orbit.az)); camera.lookAt(t); }
  camera.updateProjectionMatrix();
}
function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!renderer.xr.isPresenting && w && h) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); } }
new ResizeObserver(resize).observe(canvas);

// ---------- headset ----------
const hudCanvas = document.createElement('canvas'); hudCanvas.width = 768; hudCanvas.height = 384;
const hudTex = new THREE.CanvasTexture(hudCanvas);
const hudMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3), new THREE.MeshBasicMaterial({ map: hudTex, transparent: true, depthTest: false }));
hudMesh.renderOrder = 10; hudMesh.visible = false; scene.add(hudMesh);
const XR_HELP = { edit: ['Hold right trigger: drag track on floor', 'Left stick: rotate / resize', 'Right stick: next circuit    A: auto-fit', 'B: start race    X: rescan room'],
  race: ['Right trigger: go    Left trigger: brake / reverse', 'Left stick: steer    A: car view / room view', 'Y: back on track    B: pits'] };
let hudKey = '';
function drawHud() {
  const h = hud(), big = state === 'countdown' ? String(Math.ceil(clock)) : '', help = XR_HELP[state === 'edit' ? 'edit' : 'race'], key = JSON.stringify([h, big, state]);
  if (key === hudKey) return; hudKey = key;
  const g = hudCanvas.getContext('2d'), F = (w, px) => `${w} ${px}px "Barlow Condensed", "Arial Narrow", sans-serif`; g.clearRect(0, 0, 768, 384);
  g.fillStyle = 'rgba(23,27,36,.88)'; g.fillRect(0, 0, 768, 384); g.fillStyle = '#e23b2e'; g.fillRect(0, 0, 768, 10);
  g.fillStyle = '#ffc93c'; g.font = F(700, 54); g.fillText(h.title, 28, 74);
  g.fillStyle = '#f1efe6'; g.font = F(500, 32); h.lines.filter(Boolean).forEach((l, i) => g.fillText(l, 28, 122 + i * 38));
  g.fillStyle = '#9aa3b2'; g.font = F(500, 26); help.forEach((l, i) => g.fillText(l, 28, 384 - 16 - (help.length - 1 - i) * 31));
  if (big) { g.fillStyle = '#ffc93c'; g.font = F(700, 150); g.textAlign = 'right'; g.fillText(big, 740, 150); g.textAlign = 'left'; }
  hudTex.needsUpdate = true;
}
const aim = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xffc93c }));
aim.frustumCulled = false; aim.visible = false; scene.add(aim);
let xrSession = null, lastScan = -1, scanSig = '', headSeen = false, captured = false;
const prevBtn = { left: [], right: [] }, latch = { v: false }, head = { pos: new THREE.Vector3(), fwd: new THREE.Vector3(0, 0, -1) };
const mat4 = pose => new THREE.Matrix4().fromArray(pose.transform.matrix);
function scanRoom(frame, ref) {
  const planes = frame.detectedPlanes, meshes = frame.detectedMeshes; let sig = (planes?.size || 0) + '/' + (meshes?.size || 0);
  planes?.forEach(p => { sig += '|' + p.lastChangedTime; }); if (sig === scanSig && room.source !== 'pending') return; scanSig = sig;
  const v = new THREE.Vector3(), flats = [], boxes = [];
  planes?.forEach(p => { const pose = frame.getPose(p.planeSpace, ref); if (!pose || p.orientation !== 'horizontal') return;
    const m = mat4(pose), poly = p.polygon.map(q => { v.set(q.x, q.y, q.z).applyMatrix4(m); return [v.x, v.z]; });
    if (poly.length > 1 && Math.hypot(poly[0][0] - poly.at(-1)[0], poly[0][1] - poly.at(-1)[1]) < 1e-4) poly.pop();
    flats.push({ poly, y: pose.transform.position.y, label: p.semanticLabel || '' }); });
  meshes?.forEach(mesh => { const pose = frame.getPose(mesh.meshSpace, ref); if (!pose) return; const m = mat4(pose), vs = mesh.vertices, pts = []; let lo = 1e9, hi = -1e9;
    for (let i = 0; i < vs.length; i += 3) { v.set(vs[i], vs[i + 1], vs[i + 2]).applyMatrix4(m); pts.push([v.x, v.z]); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); }
    boxes.push({ pts, lo, hi, label: mesh.semanticLabel || '' }); });
  const r = roomFrom(flats, boxes);
  if (r) setRoom(r);
  else if (room.source !== 'fallback' && headSeen) { const f = head.fwd, l = Math.hypot(f.x, f.z) || 1; setRoom({ source: 'fallback', floorY: 0, floor: rect(head.pos.x + f.x / l * 1.6, head.pos.z + f.z / l * 1.6, 3, 3), obstacles: [] }); }
}
function xrInput(frame, ref, dt) {
  const c = { throttle: 0, brake: 0, steer: 0 }; aim.visible = false;
  for (const src of xrSession.inputSources) {
    const gp = src.gamepad, hand = src.handedness; if (!gp || !prevBtn[hand]) continue;
    const b = gp.buttons.map(x => x.pressed), was = prevBtn[hand], edge = i => b[i] && !was[i], sx = gp.axes[2] || 0, sy = gp.axes[3] || 0, trig = gp.buttons[0]?.value || 0;
    if (state === 'edit') {
      if (hand === 'right') {
        const pose = trig > 0.5 && frame.getPose(src.targetRaySpace, ref);
        if (pose) { const m = mat4(pose), o = new THREE.Vector3().setFromMatrixPosition(m), d = new THREE.Vector3(0, 0, -1).transformDirection(m);
          if (d.y < -0.05) { const t = (room.floorY - o.y) / d.y, hx = o.x + d.x * t, hz = o.z + d.z * t; place.cx += (hx - place.cx) * Math.min(1, dt * 12); place.cz += (hz - place.cz) * Math.min(1, dt * 12); manual();
            aim.geometry.setFromPoints([o, new THREE.Vector3(hx, room.floorY, hz)]); aim.visible = true; } }
        if (Math.abs(sx) > 0.7 && !latch.v) { latch.v = true; chooseCircuit(circuitIdx + Math.sign(sx)); }
        if (Math.abs(sx) < 0.3) latch.v = false;
        if (edge(4)) fit(); if (edge(5)) startRace();
      } else {
        if (Math.abs(sx) > 0.15) { place.rot += sx * 1.5 * dt; manual(); }
        if (Math.abs(sy) > 0.15) { place.scale = Math.min(8, Math.max(0.4, place.scale * (1 - sy * 0.8 * dt))); manual(); }
        if (edge(4) && xrSession.initiateRoomCapture && !captured) { captured = true; xrSession.initiateRoomCapture().catch(() => {}); }
      }
    } else if (hand === 'right') { c.throttle = trig; if (Math.abs(sx) > 0.15 && !c.steer) c.steer = sx; if (edge(4)) toggleView(); if (edge(5)) toEdit(); }
    else { c.brake = trig; if (Math.abs(sx) > 0.15) c.steer = sx; if (edge(5)) backOnTrack(player); }
    prevBtn[hand] = b;
  }
  return c;
}
// the car view in the headset: the whole room grows round the car until the car is life size, the driver's eyes where your head was
function xrPlaceWorld() {
  if (view !== 'fp') return; const a = driverEye();
  if (!fpAnchor) fpAnchor = { pos: head.pos.clone(), yaw: Math.atan2(head.fwd.z, head.fwd.x) };
  const S = K / place.scale;
  world.matrixAutoUpdate = false; world.matrix.makeTranslation(fpAnchor.pos.x, fpAnchor.pos.y, fpAnchor.pos.z).multiply(new THREE.Matrix4().makeRotationY(a - fpAnchor.yaw)).multiply(new THREE.Matrix4().makeScale(S, S, S))
    .multiply(new THREE.Matrix4().makeTranslation(-eyeRoom.x, -eyeRoom.y, -eyeRoom.z)); world.matrixWorldNeedsUpdate = true;
}
function xrPlaceHud() {
  hudMesh.visible = true;
  if (view === 'fp' && fpAnchor) { const a = fpAnchor.yaw; hudMesh.position.set(fpAnchor.pos.x + Math.cos(a) * 0.9, fpAnchor.pos.y - 0.32, fpAnchor.pos.z + Math.sin(a) * 0.9); hudMesh.scale.setScalar(0.8); hudMesh.lookAt(fpAnchor.pos); }
  else { hudMesh.position.set(place.cx, room.floorY + 0.55, place.cz); hudMesh.scale.setScalar(1); hudMesh.lookAt(head.pos); }
}
async function enterAR() {
  const s = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['local-floor'], optionalFeatures: ['plane-detection', 'mesh-detection', 'anchors', 'hit-test'] });
  xrSession = s; room.source = 'pending'; scanSig = ''; headSeen = false; captured = false; fitMode = 'auto'; scene.background = null; snd.start();
  await renderer.xr.setSession(s); toEdit();
  s.addEventListener('end', () => { xrSession = null; scene.background = BG; hudMesh.visible = aim.visible = false; fitMode = 'auto'; toEdit(); setRoom(simRoom()); resize(); });
}
if (navigator.xr?.isSessionSupported) navigator.xr.isSessionSupported('immersive-ar').then(ok => { if (!ok) return; $('btnAR').hidden = false; $('btnAR').onclick = () => enterAR().catch(e => { $('hint').textContent = 'Could not start AR: ' + e.message; }); }).catch(() => {});

// ---------- loop ----------
let last = 0;
renderer.setAnimationLoop((t, frame) => {
  const dt = Math.min(0.033, (t - last) / 1000 || 0); last = t;
  const xr = renderer.xr.isPresenting && frame && xrSession; let c;
  if (xr) { const ref = renderer.xr.getReferenceSpace(), vp = frame.getViewerPose(ref);
    if (vp) { const m = mat4(vp); head.pos.setFromMatrixPosition(m); head.fwd.set(0, 0, -1).transformDirection(m); headSeen = true; }
    if (state === 'edit' && t - lastScan > 1000) { lastScan = t; scanRoom(frame, ref); }
    c = room.source === 'pending' ? { throttle: 0, brake: 0, steer: 0 } : xrInput(frame, ref, dt);
  } else c = keyControls();
  if (dt > 0) tick(dt, c); snd.tick(dt);
  const fp = view === 'fp';
  solids.visible = !xr || fp; wallsG.visible = fp; outlines.visible = !!xr && !fp && state === 'edit'; sky.visible = fp;
  if (xr) { xrPlaceWorld(); drawHud(); xrPlaceHud(); } else screenCamera();
  const h = hud(); $('readout').innerHTML = `<b>${h.title}</b>\n${h.lines.filter(Boolean).join('\n')}`;
  const big = state === 'countdown' ? String(Math.ceil(clock)) : ''; $('big').hidden = !big; $('big').textContent = big;
  renderer.render(scene, camera);
});

loadCircuit(0); room = simRoom(); grid = makeGrid(room); buildRoomMeshes(); fit(); gridStart(); syncUI(); resize();
window.__race = { G, K, LAPS, place, karts, player, renderer, get T() { return T; }, get state() { return state; }, get view() { return view; }, get room() { return room; }, get grid() { return grid; }, get inAR() { return !!xrSession; }, get result() { return result; },
  startRace, toggleView, toEdit, chooseCircuit, fit, setRoom, roomFrom, toRoom, keys, simulate(s) { for (let i = 0, n = Math.round(s * 60); i < n; i++) tick(1 / 60, keyControls()); } };
