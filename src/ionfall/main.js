// IONFALL ARENA: a free-for-all arena shooter against four bots, in a headset or on a screen (the whole game: arena, movement, weapons, bots, HUD)
import * as THREE from 'three';
const T = THREE, V3 = T.Vector3;
const rand = Math.random;
const menu = document.getElementById('menu');
const $ = id => document.getElementById(id);

// ------------------------------------------------------------------ renderer
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;
renderer.domElement.className = 'game';
document.body.insertBefore(renderer.domElement, menu);

const scene = new T.Scene();
scene.fog = new T.Fog(0x4a2a5a, 35, 170);
const camera = new T.PerspectiveCamera(80, window.innerWidth / window.innerHeight, 0.05, 500);
const rig = new T.Group(); scene.add(rig); rig.add(camera);
scene.add(new T.HemisphereLight(0xc6d6ff, 0x3a2640, 2.8));
const sun = new T.DirectionalLight(0xffc48a, 2.6); sun.position.set(30, 40, -60); scene.add(sun);

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
// sky dome
{
  const tex = canvasTex(32, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#070818'); gr.addColorStop(0.3, '#1c1546'); gr.addColorStop(0.44, '#6a2c6e');
    gr.addColorStop(0.5, '#ff8f4f'); gr.addColorStop(0.53, '#4a2a5a'); gr.addColorStop(1, '#120d24');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  scene.add(new T.Mesh(new T.SphereGeometry(400, 24, 16), new T.MeshBasicMaterial({ map: tex, side: T.BackSide, fog: false })));
  const sg = new T.BufferGeometry(), pts = [];
  for (let i = 0; i < 500; i++) { const a = rand() * 6.283, y = 0.15 + rand() * 0.85, r = Math.sqrt(1 - y * y); pts.push(Math.cos(a) * r * 380, y * 380, Math.sin(a) * r * 380); }
  sg.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
  scene.add(new T.Points(sg, new T.PointsMaterial({ color: 0xffffff, size: 1.6, fog: false, sizeAttenuation: true })));
}

// ------------------------------------------------------------------ arena
function panelMat(base, line, accent) {
  const t = canvasTex(128, 128, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${rand() * 0.045})`; g.fillRect(rand() * 128, rand() * 128, 5, 5); }
    g.strokeStyle = line; g.lineWidth = 4; g.strokeRect(2, 2, 124, 124);
    g.fillStyle = accent; g.fillRect(10, 10, 14, 4); g.fillRect(104, 114, 14, 4);
  });
  t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
  return new T.MeshLambertMaterial({ map: t });
}
const M = {
  floor: panelMat('#2b3352', '#3f4a78', '#62e6ff'),
  wall: panelMat('#221f3d', '#39335f', '#ffa53d'),
  plat: panelMat('#473a55', '#63527a', '#ffa53d'),
  slab: panelMat('#27474f', '#3b6772', '#62e6ff'),
  cover: panelMat('#5a4631', '#7c6244', '#ffa53d'),
  amber: new T.MeshBasicMaterial({ color: 0xffa53d }),
  cyan: new T.MeshBasicMaterial({ color: 0x62e6ff }),
};
const solids = [];
function boxMesh(x0, y0, z0, x1, y1, z1, mat) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0, g = new T.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0] * 0.5, uv.getY(k) * dims[f][1] * 0.5); }
  const m = new T.Mesh(g, mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); scene.add(m); return m;
}
function solid(x0, y0, z0, x1, y1, z1, mat) {
  const a = Math.min(x0, x1), b = Math.max(x0, x1), c = Math.min(z0, z1), d = Math.max(z0, z1);
  boxMesh(a, y0, c, b, y1, d, mat);
  solids.push({ min: new V3(a, y0, c), max: new V3(b, y1, d) });
}
function deco(x0, y0, z0, x1, y1, z1, mat) { boxMesh(Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), mat); }

solid(-28, -1, -28, 28, 0, 28, M.floor);
solid(-29, 0, -29, -28, 11, 29, M.wall); solid(28, 0, -29, 29, 11, 29, M.wall);
solid(-28, 0, -29, 28, 11, -28, M.wall); solid(-28, 0, 28, 28, 11, 29, M.wall);
solid(-6, 0, -6, 6, 3, 6, M.plat);
for (let k = 1; k <= 11; k++) {
  const z0 = 6 + (11 - k) * 0.5, z1 = z0 + 0.5;
  solid(-2, 0, z0, 2, k * 0.25, z1, M.plat); solid(-2, 0, -z1, 2, k * 0.25, -z0, M.plat);
}
for (const sx of [-1, 1]) {
  for (const sz of [-1, 1]) {
    solid(20 * sx, 4.5, 20 * sz, 28 * sx, 5, 28 * sz, M.slab);
    solid(25 * sx, 0, 25 * sz, 28 * sx, 4.5, 28 * sz, M.wall);
    deco(20 * sx, 5, 20 * sz, 20.12 * sx, 5.04, 28 * sz, M.cyan); deco(20 * sx, 5, 20 * sz, 28 * sx, 5.04, 20.12 * sz, M.cyan);
  }
  solid(25 * sx, 4.5, -20, 28 * sx, 5, 20, M.slab);
  deco(25 * sx, 5, -20, 25.12 * sx, 5.04, 20, M.cyan);
  solid(13 * sx, 0, -3, 15 * sx, 2.5, 3, M.cover);
  solid(-4, 0, 18 * sx, 4, 2.5, 20 * sx, M.cover);
  deco(27.95 * sx, 7, -28, 28 * sx, 7.25, 28, M.amber); deco(-28, 7, 27.95 * sx, 28, 7.25, 28 * sx, M.amber);
  deco(-6, 3, 5.88 * sx, 6, 3.04, 6 * sx, M.amber); deco(5.88 * sx, 3, -6, 6 * sx, 3.04, 6, M.amber);
}

const pads = [];
for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
  const pos = new V3(14 * sx, 0, 14 * sz);
  const base = new T.Mesh(new T.CylinderGeometry(1.25, 1.35, 0.08, 24), M.amber); base.position.copy(pos).y = 0.04; scene.add(base);
  const ring = new T.Mesh(new T.TorusGeometry(0.8, 0.05, 6, 24), new T.MeshBasicMaterial({ color: 0xffe0a0, transparent: true }));
  ring.rotation.x = Math.PI / 2; ring.position.copy(pos); scene.add(ring);
  pads.push({ pos, vel: new V3(8.5 * sx, 16, 8.5 * sz), ring });
}

// ------------------------------------------------------------------ nav graph
const NODES = [[0, 3, 0], [0, 3, 5], [0, 0, 13.5], [0, 3, -5], [0, 0, -13.5], [10, 0, 13.5], [-10, 0, 13.5], [10, 0, -13.5], [-10, 0, -13.5],
  [10, 0, 0], [-10, 0, 0], [14, 0, 14], [-14, 0, 14], [14, 0, -14], [-14, 0, -14], [26.5, 5, 23], [-26.5, 5, 23], [26.5, 5, -23], [-26.5, 5, -23],
  [26.5, 5, 0], [-26.5, 5, 0], [20, 0, 8], [-20, 0, 8], [20, 0, -8], [-20, 0, -8], [12, 0, 23], [-12, 0, 23], [12, 0, -23], [-12, 0, -23]].map(a => new V3(a[0], a[1], a[2]));
const ADJ = NODES.map(() => []);
[[0, 1], [0, 3], [1, 2], [3, 4], [2, 5], [2, 6], [4, 7], [4, 8], [5, 9], [9, 7], [6, 10], [10, 8], [21, 23], [22, 24], [21, 5], [23, 7], [22, 6], [24, 8],
  [25, 26], [27, 28], [25, 5], [26, 6], [27, 7], [28, 8], [15, 19], [19, 17], [16, 20], [20, 18]].forEach(([a, b]) => { ADJ[a].push(b); ADJ[b].push(a); });
[[5, 11], [21, 11], [25, 11], [11, 15], [6, 12], [22, 12], [26, 12], [12, 16], [7, 13], [23, 13], [27, 13], [13, 17], [8, 14], [24, 14], [28, 14], [14, 18],
  [19, 21], [19, 23], [20, 22], [20, 24], [15, 25], [16, 26], [17, 27], [18, 28]].forEach(([a, b]) => ADJ[a].push(b));
const SPAWNS = [21, 22, 23, 24, 25, 26, 27, 28];
function nearestNode(p) {
  let b = 0, bd = 1e9;
  for (let i = 0; i < NODES.length; i++) { const n = NODES[i]; if (Math.abs(n.y - p.y) > 1.3) continue; const d = (n.x - p.x) ** 2 + (n.z - p.z) ** 2; if (d < bd) { bd = d; b = i; } }
  return b;
}
function bfs(a, b) {
  const prev = new Int16Array(NODES.length).fill(-1), q = [a]; prev[a] = a;
  while (q.length) { const c = q.shift(); if (c === b) break; for (const n of ADJ[c]) if (prev[n] < 0) { prev[n] = c; q.push(n); } }
  if (prev[b] < 0) return [a];
  const path = []; for (let c = b; c !== a; c = prev[c]) path.unshift(c); path.unshift(a); return path;
}

// ------------------------------------------------------------------ physics
const HW = 0.35, H = 1.7, EYE = 1.55, STEP = 0.35, GRAV = 20, JUMP = 7.2, SPEED = 7.5, EPS = 1e-4;
function hitSolid(x, y, z) {
  for (let i = 0; i < solids.length; i++) { const s = solids[i]; if (x + HW > s.min.x && x - HW < s.max.x && y + H > s.min.y && y < s.max.y && z + HW > s.min.z && z - HW < s.max.z) return s; }
  return null;
}
function footY(x, y, z, drop) {
  let best = -1e9;
  for (let i = 0; i < solids.length; i++) { const s = solids[i]; if (x + HW > s.min.x && x - HW < s.max.x && z + HW > s.min.z && z - HW < s.max.z && s.max.y <= y + 1e-3 && s.max.y > best) best = s.max.y; }
  return (best >= y - drop && !hitSolid(x, best, z)) ? best : null;
}
function slide(px, pz, dx, dz, y, out) {
  let x = px + dx, z = pz, s; out.bx = out.bz = false;
  if (dx !== 0 && (s = hitSolid(x, y, z))) { x = dx > 0 ? s.min.x - HW - EPS : s.max.x + HW + EPS; if (hitSolid(x, y, z)) x = px; out.bx = true; }
  z = pz + dz;
  if (dz !== 0 && (s = hitSolid(x, y, z))) { z = dz > 0 ? s.min.z - HW - EPS : s.max.z + HW + EPS; if (hitSolid(x, y, z)) z = pz; out.bz = true; }
  out.x = x; out.z = z;
}
function accel(v, wx, wz, wishspeed, a, dt) {
  const add = wishspeed - (v.x * wx + v.z * wz); if (add <= 0) return;
  const as = Math.min(a * wishspeed * dt, add); v.x += as * wx; v.z += as * wz;
}
const SA = {}, SB = {};
function moveEnt(e, dt) {
  const p = e.pos, v = e.vel; let s;
  if ((s = hitSolid(p.x, p.y, p.z))) p.y = s.max.y;
  let wx = e.wish.x, wz = e.wish.z; const wl = Math.hypot(wx, wz);
  if (wl > 1e-3) { wx /= wl; wz /= wl; } else { wx = wz = 0; }
  const wishspeed = SPEED * Math.min(1, wl);
  let jumped = false;
  if (e.onGround && e.jump) { v.y = JUMP; e.onGround = false; jumped = true; }
  if (e.onGround) {
    const sp = Math.hypot(v.x, v.z);
    if (sp > 0) { const k = Math.max(sp - Math.max(sp, 2) * 6 * dt, 0) / sp; v.x *= k; v.z *= k; }
    accel(v, wx, wz, wishspeed, 10, dt);
  } else accel(v, wx, wz, wishspeed, 1.2, dt);
  v.y -= GRAV * dt;
  const mx = v.x * dt, mz = v.z * dt;
  slide(p.x, p.z, mx, mz, p.y, SA);
  let nx = SA.x, nz = SA.z, ny = p.y, bx = SA.bx, bz = SA.bz;
  if ((bx || bz) && e.onGround && !hitSolid(p.x, p.y + STEP, p.z)) {
    slide(p.x, p.z, mx, mz, p.y + STEP, SB);
    if ((SB.x - p.x) ** 2 + (SB.z - p.z) ** 2 > (SA.x - p.x) ** 2 + (SA.z - p.z) ** 2 + 1e-8) {
      const f = footY(SB.x, p.y + STEP, SB.z, STEP + 0.01);
      if (f !== null) { nx = SB.x; nz = SB.z; ny = f; bx = SB.bx; bz = SB.bz; }
    }
  }
  if (bx) v.x = 0; if (bz) v.z = 0;
  let y = ny + v.y * dt;
  if ((s = hitSolid(nx, y, nz))) {
    if (v.y <= 0) { y = s.max.y; let g = 0; while ((s = hitSolid(nx, y, nz)) && g++ < 4) y = s.max.y; }
    else y = s.min.y - H - EPS;
    v.y = 0;
  }
  const was = e.onGround;
  let f = v.y <= 0 ? footY(nx, y, nz, 0.02) : null;
  if (f === null && was && !jumped && v.y <= 0) f = footY(nx, y, nz, STEP + 0.05);
  if (f !== null) { y = f; v.y = 0; e.onGround = true; } else e.onGround = false;
  p.set(nx, y, nz);
  return jumped;
}
function rayBox(o, d, mn, mx) {
  let t0 = 0, t1 = 1e9, a, b, i, t;
  i = 1 / (d.x || 1e-9); a = (mn.x - o.x) * i; b = (mx.x - o.x) * i; if (a > b) { t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return 1e9;
  i = 1 / (d.y || 1e-9); a = (mn.y - o.y) * i; b = (mx.y - o.y) * i; if (a > b) { t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return 1e9;
  i = 1 / (d.z || 1e-9); a = (mn.z - o.z) * i; b = (mx.z - o.z) * i; if (a > b) { t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return 1e9;
  return t0;
}
function rayWorld(o, d, max) { let t = max; for (let i = 0; i < solids.length; i++) { const u = rayBox(o, d, solids[i].min, solids[i].max); if (u < t) t = u; } return t; }

// ------------------------------------------------------------------ audio
let ac = null, master = null; const listener = new V3();
function initAudio() { if (ac) { ac.resume(); return; } try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination); } catch (e) { ac = null; } }
function tone(type, f0, f1, dur, vol) {
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
let noiseBuf = null;
function noise(dur, vol, lp) {
  if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rand() * 2 - 1; }
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime;
  s.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.setValueAtTime(lp, t); f.frequency.exponentialRampToValueAtTime(80, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.02);
}
function sfx(name, pos) {
  if (!ac || ac.state !== 'running') return;
  let v = 1; if (pos) { const d2 = pos.distanceToSquared(listener); v = 1 / (1 + d2 / 150); if (v < 0.04) return; }
  switch (name) {
    case 'pulse': tone('square', 880, 260, 0.07, 0.1 * v); break;
    case 'rocket': noise(0.3, 0.3 * v, 900); tone('sawtooth', 220, 70, 0.25, 0.12 * v); break;
    case 'boom': noise(0.8, 0.8 * v, 600); tone('sine', 90, 30, 0.5, 0.5 * v); break;
    case 'lance': tone('sawtooth', 1900, 110, 0.5, 0.2 * v); tone('sine', 300, 2400, 0.12, 0.12 * v); break;
    case 'pickup': tone('sine', 620, 1240, 0.16, 0.25 * v); break;
    case 'hurt': tone('square', 210, 80, 0.16, 0.2); break;
    case 'hit': tone('sine', 1500, 1300, 0.05, 0.2); break;
    case 'pad': tone('sine', 180, 900, 0.3, 0.3 * v); break;
    case 'jump': tone('triangle', 240, 380, 0.08, 0.07); break;
    case 'frag': tone('triangle', 520, 1040, 0.3, 0.25); break;
    case 'die': tone('sawtooth', 300, 50, 0.6, 0.25); break;
  }
}

// ------------------------------------------------------------------ effects
const fx = [], unitCyl = new T.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2), unitSph = new T.SphereGeometry(1, 12, 8);
function glow(color, op) { return new T.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, blending: T.AdditiveBlending, fog: false }); }
function beam(a, b, color, r, life) {
  const m = new T.Mesh(unitCyl, glow(color, 1)); m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b); m.scale.set(r, r, a.distanceTo(b)); scene.add(m);
  fx.push({ m, life, max: life, grow: 0 });
}
function burst(p, color, size, life) {
  const m = new T.Mesh(unitSph, glow(color, 1)); m.position.copy(p); m.scale.setScalar(size * 0.3); scene.add(m); fx.push({ m, life, max: life, grow: size });
}
function updateFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i]; f.life -= dt;
    if (f.life <= 0) { scene.remove(f.m); f.m.material.dispose(); fx.splice(i, 1); continue; }
    const k = f.life / f.max; f.m.material.opacity = k; if (f.grow) f.m.scale.setScalar(f.grow * (1 - k * 0.7));
  }
}

// ------------------------------------------------------------------ entities
const WEAPONS = [
  { name: 'PULSE', cd: 0.11, color: 0x62e6ff },
  { name: 'LAUNCHER', cd: 0.85, color: 0xffa53d, max: 30 },
  { name: 'LANCE', cd: 1.5, color: 0xff5cf0, max: 25 },
];
const FRAGLIMIT = 15;
function makeEnt(name, color, isBot) {
  return { name, color, css: '#' + color.toString(16).padStart(6, '0'), isBot, pos: new V3(), vel: new V3(), wish: new V3(), yaw: 0, pitch: 0,
    onGround: false, jump: false, health: 100, armor: 0, alive: false, respawnT: isBot ? 0 : Infinity, score: 0, weapon: 0, has: [true, false, false], ammo: [0, 0, 0], cool: 0, mesh: null, ai: null };
}
function botMesh(color) {
  const g = new T.Group(), dark = new T.MeshLambertMaterial({ color: 0x3a4058 }), col = new T.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.4 });
  const add = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  add(new T.ConeGeometry(0.3, 0.55, 8), col, 0, 0.38, 0).rotation.x = Math.PI;
  add(new T.BoxGeometry(0.62, 0.7, 0.4), dark, 0, 1.0, 0);
  add(new T.BoxGeometry(0.4, 0.3, 0.05), col, 0, 1.05, -0.21);
  add(new T.SphereGeometry(0.2, 12, 10), dark, 0, 1.55, 0);
  add(new T.BoxGeometry(0.3, 0.08, 0.1), new T.MeshBasicMaterial({ color }), 0, 1.57, -0.15);
  add(new T.SphereGeometry(0.14, 8, 6), col, 0.4, 1.3, 0); add(new T.SphereGeometry(0.14, 8, 6), col, -0.4, 1.3, 0);
  add(new T.CylinderGeometry(0.06, 0.06, 0.6, 8).rotateX(Math.PI / 2), dark, 0.42, 1.05, -0.2);
  g.visible = false; scene.add(g); return g;
}
const player = makeEnt('You', 0x62e6ff, false);
const ents = [player];
[['Vex', 0xff5a5a], ['Orrin', 0x6cff8a], ['Kaida', 0xffd24a], ['Muon', 0xb48cff]].forEach(([n, c], i) => {
  const b = makeEnt(n, c, true); b.mesh = botMesh(c); b.respawnT = 0.2 + i * 0.4;
  b.ai = { path: [], target: null, react: 0, scanT: rand(), strafe: 1, strafeT: 0, err: new V3(), errT: 0, burstT: 0, nodeT: 0, stuckT: 0, stuckN: 0, last: new V3() };
  ents.push(b);
});
let matchOver = false, overT = 0, big = '', hurt = 0, hitMark = 0, started = false, inVR = false, viewY = 0;
const feed = [];
function say(text, css) { feed.push({ text, css, t: 4.5 }); if (feed.length > 4) feed.shift(); }

function spawn(e) {
  let best = NODES[SPAWNS[0]], bs = -1;
  for (const i of SPAWNS) { const n = NODES[i]; let md = 60; for (const u of ents) if (u !== e && u.alive) md = Math.min(md, u.pos.distanceTo(n)); md += rand() * 8; if (md > bs) { bs = md; best = n; } }
  e.pos.copy(best); e.vel.set(0, 0, 0); e.wish.set(0, 0, 0); e.health = 100; e.armor = 0; e.alive = true; e.onGround = false; e.weapon = 0; e.has = [true, false, false]; e.ammo = [0, 0, 0]; e.cool = 0.3;
  e.yaw = Math.atan2(best.x, best.z); e.pitch = 0;
  if (e.isBot) { e.mesh.visible = true; e.ai.path = []; e.ai.target = null; } else { viewY = e.pos.y; big = ''; setGunLook(); }
  burst(new V3(best.x, best.y + 1, best.z), e.color, 1.6, 0.4);
}
function damage(e, amt, att) {
  if (!e.alive || matchOver) return;
  const a = Math.min(e.armor, amt * 0.66); e.armor -= a; e.health -= amt - a;
  if (e === player) { hurt = Math.min(1, hurt + amt / 60); sfx('hurt'); pulseHaptic(0.6, 60); }
  else if (att === player) { hitMark = 0.15; sfx('hit'); }
  if (e.health <= 0) kill(e, att);
}
function kill(e, att) {
  e.alive = false; e.respawnT = 2.5; if (e.mesh) e.mesh.visible = false;
  burst(new V3(e.pos.x, e.pos.y + 1, e.pos.z), e.color, 2.4, 0.5);
  if (att && att !== e) { att.score++; say(att.name + ' fragged ' + e.name, att.css); if (att === player) sfx('frag'); }
  else { e.score--; say(e.name + ' self-destructed', e.css); }
  if (e === player) { big = 'FRAGGED'; sfx('die'); }
  if (att && att.score >= FRAGLIMIT && !matchOver) { matchOver = true; overT = 7; big = (att === player ? 'YOU WIN' : att.name.toUpperCase() + ' WINS') + ' THE ROUND'; }
}
function resetMatch() {
  matchOver = false; big = '';
  for (const e of ents) { e.score = 0; e.alive = false; if (e.mesh) e.mesh.visible = false; if (e.isBot || started) e.respawnT = rand() * 0.5; }
  for (const p of pickups) { p.active = true; p.mesh.visible = true; }
}

// ------------------------------------------------------------------ weapons
const rockets = [], tmpMin = new V3(), tmpMax = new V3();
function entRay(o, d, e, maxT, self) {
  let t = maxT, hit = null;
  for (const u of ents) {
    if (u === self || !u.alive) continue;
    tmpMin.set(u.pos.x - 0.42, u.pos.y, u.pos.z - 0.42); tmpMax.set(u.pos.x + 0.42, u.pos.y + 1.8, u.pos.z + 0.42);
    const tu = rayBox(o, d, tmpMin, tmpMax); if (tu < t) { t = tu; hit = u; }
  }
  return { t, hit };
}
function hitscan(e, o, d, dmg, range) {
  const r = entRay(o, d, e, rayWorld(o, d, range), e), end = o.clone().addScaledVector(d, r.t);
  if (r.hit) damage(r.hit, dmg, e); return { end, hit: r.hit };
}
function fire(e, o, d, muzzle) {
  if (e.cool > 0 || matchOver) return false;
  let w = e.weapon; if (w > 0 && e.ammo[w] <= 0) { e.weapon = w = 0; if (e === player) setGunLook(); }
  e.cool = WEAPONS[w].cd; if (w > 0) e.ammo[w]--;
  const m = muzzle || o;
  if (w === 0) {
    const d2 = d.clone(); d2.x += (rand() - 0.5) * 0.03; d2.y += (rand() - 0.5) * 0.03; d2.z += (rand() - 0.5) * 0.03; d2.normalize();
    const r = hitscan(e, o, d2, 9, 150); beam(m, r.end, 0x7fe8ff, 0.012, 0.09); burst(r.end, 0x7fe8ff, r.hit ? 0.35 : 0.15, 0.12); sfx('pulse', o);
  } else if (w === 1) {
    const aim = o.clone().addScaledVector(d, Math.min(rayWorld(o, d, 80), 80)), dir = aim.sub(m).normalize();
    const mesh = new T.Mesh(new T.CylinderGeometry(0.06, 0.09, 0.4, 8).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffc070 }));
    mesh.position.copy(m); mesh.lookAt(m.clone().add(dir)); scene.add(mesh);
    rockets.push({ mesh, pos: m.clone(), dir, owner: e, life: 6, trail: 0 }); sfx('rocket', o);
  } else {
    const r = hitscan(e, o, d, 80, 250); beam(m, r.end, 0xff5cf0, 0.035, 0.6); beam(m, r.end, 0xffffff, 0.012, 0.35); burst(r.end, 0xff5cf0, 0.7, 0.3); sfx('lance', o);
  }
  return true;
}
const tmpC = new V3();
function explode(p, owner, direct, dir) {
  burst(p, 0xffa53d, 3.2, 0.45); burst(p, 0xffffff, 1.4, 0.2); sfx('boom', p);
  for (const u of ents) {
    if (!u.alive) continue;
    tmpC.set(u.pos.x, u.pos.y + 0.9, u.pos.z);
    const dist = u === direct ? 0 : Math.max(0, tmpC.distanceTo(p) - 0.5); if (dist >= 4.5) continue;
    const dmg = 100 * (1 - dist / 4.5);
    if (u === direct) tmpC.copy(dir); else tmpC.sub(p).normalize();
    u.vel.addScaledVector(tmpC, dmg * 0.1); if (u.vel.y > 1) u.onGround = false;
    damage(u, u === owner ? dmg * 0.4 : dmg, owner);
  }
}
function updateRockets(dt) {
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i], len = 30 * dt, hit = entRay(r.pos, r.dir, null, rayWorld(r.pos, r.dir, len), r.owner);
    r.life -= dt;
    if (hit.t < len || r.life <= 0) { r.pos.addScaledVector(r.dir, Math.max(0, hit.t - 0.05)); explode(r.pos, r.owner, hit.hit, r.dir); scene.remove(r.mesh); r.mesh.geometry.dispose(); rockets.splice(i, 1); continue; }
    r.pos.addScaledVector(r.dir, len); r.mesh.position.copy(r.pos);
    r.trail -= dt; if (r.trail <= 0) { r.trail = 0.04; burst(r.pos, 0xff8030, 0.28, 0.35); }
  }
}

// ------------------------------------------------------------------ pickups
const pickups = [];
function pickupMesh(type) {
  const g = new T.Group(), lam = (c) => new T.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.6 });
  if (type === 'health') { g.add(new T.Mesh(new T.BoxGeometry(0.6, 0.2, 0.2), lam(0x58ff8c))); g.add(new T.Mesh(new T.BoxGeometry(0.2, 0.6, 0.2), lam(0x58ff8c))); }
  else if (type === 'armor') g.add(new T.Mesh(new T.OctahedronGeometry(0.38), lam(0xffd24a)));
  else if (type === 'launcher') { const m = new T.Mesh(new T.CylinderGeometry(0.13, 0.13, 0.9, 10), lam(0xffa53d)); m.rotation.z = Math.PI / 2; g.add(m); }
  else if (type === 'lance') { g.add(new T.Mesh(new T.BoxGeometry(1.1, 0.1, 0.1), lam(0xff5cf0))); g.add(new T.Mesh(new T.BoxGeometry(0.3, 0.22, 0.16), lam(0xffffff))); }
  else g.add(new T.Mesh(new T.BoxGeometry(0.4, 0.3, 0.4), lam(0xd8e4ff)));
  scene.add(g); return g;
}
[['lance', 0], ['launcher', 19], ['launcher', 4], ['armor', 20], ['health', 25], ['health', 26], ['health', 27], ['health', 28], ['ammo', 9], ['ammo', 10]].forEach(([type, node]) => {
  const pos = NODES[node].clone(); pos.y += 0.9; const mesh = pickupMesh(type); mesh.position.copy(pos);
  const ring = new T.Mesh(new T.TorusGeometry(0.55, 0.03, 6, 20), M.cyan); ring.rotation.x = Math.PI / 2; ring.position.copy(NODES[node]).y += 0.05; scene.add(ring);
  pickups.push({ type, node, pos, mesh, active: true, t: 0 });
});
function wants(e, p) {
  switch (p.type) {
    case 'health': return e.health < 100; case 'armor': return e.armor < 100;
    case 'launcher': return e.ammo[1] < 30; case 'lance': return e.ammo[2] < 25;
    default: return (e.has[1] && e.ammo[1] < 30) || (e.has[2] && e.ammo[2] < 25);
  }
}
function take(e, p) {
  switch (p.type) {
    case 'health': e.health = Math.min(100, e.health + 35); break;
    case 'armor': e.armor = Math.min(100, e.armor + 50); break;
    case 'launcher': { const had = e.has[1]; e.has[1] = true; e.ammo[1] = Math.min(30, e.ammo[1] + 10); if (!had && e === player) { e.weapon = 1; setGunLook(); } break; }
    case 'lance': { const had = e.has[2]; e.has[2] = true; e.ammo[2] = Math.min(25, e.ammo[2] + 8); if (!had && e === player) { e.weapon = 2; setGunLook(); } break; }
    default: if (e.has[1]) e.ammo[1] = Math.min(30, e.ammo[1] + 5); if (e.has[2]) e.ammo[2] = Math.min(25, e.ammo[2] + 5);
  }
  p.active = false; p.mesh.visible = false; p.t = (p.type === 'health' || p.type === 'ammo') ? 15 : 20; sfx('pickup', p.pos);
  if (e === player) say('Picked up ' + p.type, '#f1ecff');
}

// ------------------------------------------------------------------ bots
const tmpEye = new V3(), tmpDir = new V3(), tmpAim = new V3();
function los(e, u) {
  tmpEye.set(e.pos.x, e.pos.y + 1.45, e.pos.z); tmpDir.set(u.pos.x - tmpEye.x, u.pos.y + 0.9 - tmpEye.y, u.pos.z - tmpEye.z);
  const d = tmpDir.length(); tmpDir.multiplyScalar(1 / d); return rayWorld(tmpEye, tmpDir, d) >= d;
}
function thinkBot(e, dt) {
  const ai = e.ai; e.jump = false;
  ai.scanT -= dt;
  if (ai.scanT <= 0) {
    ai.scanT = 0.2; let best = null, bd = 45;
    for (const u of ents) { if (u === e || !u.alive) continue; const d = u.pos.distanceTo(e.pos); if (d < bd && los(e, u)) { bd = d; best = u; } }
    if (best !== ai.target) { ai.target = best; ai.react = 0.35 + rand() * 0.4; }
  }
  if (ai.target && !ai.target.alive) ai.target = null;
  if (!ai.path.length) {
    let goal = -1;
    if (rand() < 0.65) { const av = pickups.filter(p => p.active && wants(e, p)); if (av.length) goal = av[(rand() * av.length) | 0].node; }
    if (goal < 0) goal = (rand() * NODES.length) | 0;
    ai.path = bfs(nearestNode(e.pos), goal); ai.nodeT = 0;
  }
  const n = NODES[ai.path[0]], dx = n.x - e.pos.x, dz = n.z - e.pos.z, d = Math.hypot(dx, dz);
  if (d < 0.9 && Math.abs(n.y - e.pos.y) < 1.5) { ai.path.shift(); ai.nodeT = 0; }
  else if (d > 0.01) e.wish.set(dx / d, 0, dz / d);
  ai.nodeT += dt; if (ai.nodeT > 7) ai.path = [];
  ai.stuckT += dt;
  if (ai.stuckT > 1) {
    ai.stuckT = 0;
    if (e.onGround && ai.last.distanceTo(e.pos) < 0.5) { e.jump = true; if (++ai.stuckN >= 2) { ai.path = []; ai.stuckN = 0; } } else ai.stuckN = 0;
    ai.last.copy(e.pos);
  }
  const t = ai.target;
  if (t) {
    const dist = t.pos.distanceTo(e.pos);
    if (e.onGround && e.pos.y < 2 && dist < 30) {
      ai.strafeT -= dt; if (ai.strafeT <= 0) { ai.strafeT = 0.5 + rand(); ai.strafe = rand() < 0.5 ? -1 : 1; }
      const wx = e.wish.x, wz = e.wish.z; e.wish.x += -wz * 0.7 * ai.strafe; e.wish.z += wx * 0.7 * ai.strafe; e.wish.normalize();
      if (rand() < dt * 0.4) e.jump = true;
    }
    let w = 0; if (e.has[2] && e.ammo[2] > 0 && dist > 10) w = 2; else if (e.has[1] && e.ammo[1] > 0 && dist > 6) w = 1;
    e.weapon = w;
    ai.errT -= dt; if (ai.errT <= 0) { ai.errT = 0.35; ai.err.set(rand() - rand(), (rand() - rand()) * 0.6, rand() - rand()).multiplyScalar(0.09); }
    tmpEye.set(e.pos.x, e.pos.y + 1.45, e.pos.z); tmpAim.set(t.pos.x, t.pos.y + 0.9, t.pos.z);
    if (w === 1) { tmpAim.addScaledVector(t.vel, dist / 30); tmpAim.y = t.pos.y + 0.3 + (t.onGround ? 0 : 0.6); }
    tmpDir.copy(tmpAim).sub(tmpEye).normalize().add(ai.err).normalize();
    e.yaw = Math.atan2(-tmpDir.x, -tmpDir.z);
    ai.react -= dt;
    if (ai.react <= 0) {
      ai.burstT -= dt; if (ai.burstT < -0.5) ai.burstT = 0.4 + rand() * 0.5;
      if (w !== 0 || ai.burstT > 0) fire(e, tmpEye.clone().addScaledVector(tmpDir, 0.45), tmpDir.clone());
    }
  } else if (e.wish.lengthSq() > 0.01) {
    let dy = Math.atan2(-e.wish.x, -e.wish.z) - e.yaw; while (dy > Math.PI) dy -= 6.283; while (dy < -Math.PI) dy += 6.283;
    e.yaw += dy * Math.min(1, dt * 8);
  }
}

// ------------------------------------------------------------------ player rig, gun, HUD
const gun = new T.Group();
const gunStrip = new T.Mesh(new T.BoxGeometry(0.02, 0.02, 0.22), new T.MeshBasicMaterial({ color: 0x62e6ff }));
{
  const dark = new T.MeshLambertMaterial({ color: 0x2c3046 });
  const body = new T.Mesh(new T.BoxGeometry(0.06, 0.09, 0.3), dark); body.position.z = -0.1; gun.add(body);
  const barrel = new T.Mesh(new T.CylinderGeometry(0.02, 0.025, 0.14, 8).rotateX(Math.PI / 2), dark); barrel.position.set(0, 0.01, -0.3); gun.add(barrel);
  const grip = new T.Mesh(new T.BoxGeometry(0.04, 0.1, 0.05), dark); grip.position.set(0, -0.08, 0); grip.rotation.x = 0.3; gun.add(grip);
  gunStrip.position.set(0, 0.05, -0.1); gun.add(gunStrip);
}
const laser = new T.Mesh(new T.CylinderGeometry(0.0025, 0.0025, 25, 4).rotateX(Math.PI / 2), glow(0x62e6ff, 0.35)); laser.position.z = -12.8; gun.add(laser);
gun.visible = false;
function setGunLook() { const c = WEAPONS[player.weapon].color; gunStrip.material.color.setHex(c); laser.material.color.setHex(c); }
const ctrls = [0, 1].map(i => {
  const c = renderer.xr.getController(i); rig.add(c);
  const hand = new T.Mesh(new T.BoxGeometry(0.04, 0.04, 0.1), new T.MeshLambertMaterial({ color: 0x62e6ff })); c.add(hand); c.userData.marker = hand;
  c.addEventListener('connected', ev => { c.userData.hand = ev.data.handedness; placeGun(); });
  c.addEventListener('disconnected', () => { c.userData.hand = null; placeGun(); });
  return c;
});
function placeGun() {
  if (inVR) {
    const c = ctrls.find(c => c.userData.hand === 'right') || ctrls.find(c => c.userData.hand) || ctrls[0];
    c.add(gun); gun.position.set(0, 0, 0); for (const k of ctrls) k.userData.marker.visible = k !== c;
  } else { camera.add(gun); gun.position.set(0.22, -0.2, -0.4); }
  laser.visible = inVR;
}
placeGun();

const HUD_FONT = '"Trebuchet MS",system-ui,sans-serif';
const hudCanvas = document.createElement('canvas'); hudCanvas.width = 1024; hudCanvas.height = 512;
const hg = hudCanvas.getContext('2d'), hudTex = new T.CanvasTexture(hudCanvas); hudTex.colorSpace = T.SRGBColorSpace;
const hud = new T.Mesh(new T.PlaneGeometry(1.4, 0.7), new T.MeshBasicMaterial({ map: hudTex, transparent: true, depthTest: false, depthWrite: false, fog: false }));
hud.position.set(0, 0, -1.4); hud.renderOrder = 999; hud.visible = false; camera.add(hud);
let hudKey = '';
function fitHud() {
  if (inVR) { hud.scale.setScalar(1); return; }
  const hh = 2 * 1.4 * Math.tan(camera.fov * Math.PI / 360); hud.scale.setScalar(Math.min(hh / 0.7, hh * camera.aspect / 1.4) * 0.97);
}
function drawHud() {
  const e = player, sb = ents.filter(u => u.isBot || started).sort((a, b) => b.score - a.score), hq = Math.ceil(hurt * 4);
  const key = [e.alive, Math.ceil(e.health), Math.ceil(e.armor), e.weapon, e.ammo[e.weapon], hq, hitMark > 0, big, inVR, feed.map(f => f.text).join('|'), sb.map(s => s.name + s.score).join()].join('/');
  if (key === hudKey) return; hudKey = key;
  const g = hg; g.clearRect(0, 0, 1024, 512); g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 6; g.textBaseline = 'alphabetic';
  if (hq) { g.shadowBlur = 0; g.strokeStyle = `rgba(255,40,70,${hq * 0.2})`; g.lineWidth = 46; g.strokeRect(0, 0, 1024, 512); g.shadowBlur = 6; }
  g.font = '600 13px ' + HUD_FONT; g.fillStyle = '#b3abd2'; g.textAlign = 'left'; g.fillText('FIRST TO ' + FRAGLIMIT, 24, 30);
  g.font = '600 21px ' + HUD_FONT;
  sb.forEach((s, i) => { g.fillStyle = s.css; g.textAlign = 'left'; g.fillText(s.name, 24, 58 + i * 25); g.textAlign = 'right'; g.fillText(String(s.score), 170, 58 + i * 25); });
  g.textAlign = 'right'; g.font = '500 18px ' + HUD_FONT;
  feed.forEach((f, i) => { g.fillStyle = f.css; g.fillText(f.text, 1000, 34 + i * 24); });
  g.textAlign = 'left'; g.font = '600 13px ' + HUD_FONT; g.fillStyle = '#b3abd2'; g.fillText('HEALTH', 24, 432); g.fillText('ARMOR', 190, 432);
  g.font = '700 60px ' + HUD_FONT; const hp = Math.max(0, Math.ceil(e.health));
  g.fillStyle = hp > 50 ? '#f1ecff' : hp > 25 ? '#ffa53d' : '#ff4a66'; g.fillText(String(hp), 22, 488);
  g.fillStyle = '#ffd24a'; g.fillText(String(Math.ceil(e.armor)), 188, 488);
  const w = WEAPONS[e.weapon], wc = '#' + w.color.toString(16).padStart(6, '0');
  g.textAlign = 'right'; g.font = '600 13px ' + HUD_FONT; g.fillStyle = '#b3abd2'; g.fillText(w.name, 1000, 432);
  g.font = '700 60px ' + HUD_FONT; g.fillStyle = wc; g.fillText(e.weapon === 0 ? '∞' : String(e.ammo[e.weapon]), 1000, 488);
  if (!inVR && e.alive) {
    g.shadowBlur = 3; g.strokeStyle = hitMark > 0 ? '#ff4a66' : '#f1ecff'; g.lineWidth = 2; g.beginPath();
    g.moveTo(512 - 14, 256); g.lineTo(512 - 5, 256); g.moveTo(512 + 5, 256); g.lineTo(512 + 14, 256); g.moveTo(512, 256 - 14); g.lineTo(512, 256 - 5); g.moveTo(512, 256 + 5); g.lineTo(512, 256 + 14); g.stroke();
  }
  if (big) { g.shadowBlur = 10; g.textAlign = 'center'; g.font = '700 46px ' + HUD_FONT; g.fillStyle = matchOver ? '#ffa53d' : '#ff4a66'; g.fillText(big, 512, 190); }
  hudTex.needsUpdate = true;
}

// ------------------------------------------------------------------ input
const keys = {}; let mouseDown = false, locked = false, paused = false, snapReady = true, swapReady = true, rightPad = null;
function nextWeapon(dir) { const e = player; for (let i = 1; i <= 3; i++) { const w = (e.weapon + dir * i + 3) % 3; if (e.has[w] && (w === 0 || e.ammo[w] > 0)) { e.weapon = w; setGunLook(); return; } } }
function setWeapon(w) { if (player.has[w] && (w === 0 || player.ammo[w] > 0)) { player.weapon = w; setGunLook(); } }
function pulseHaptic(s, ms) { try { const h = rightPad && rightPad.hapticActuators && rightPad.hapticActuators[0]; if (h && h.pulse) h.pulse(s, ms); } catch (e) {} }
window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (!started || paused) return;
  if (e.code === 'Space') e.preventDefault();
  if (e.code === 'Digit1') setWeapon(0); if (e.code === 'Digit2') setWeapon(1); if (e.code === 'Digit3') setWeapon(2); if (e.code === 'KeyQ') nextWeapon(1);
  if (e.code === 'Escape' && !locked && !inVR) pause();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouseDown = false; });
renderer.domElement.addEventListener('mousedown', e => { if (e.button === 0) mouseDown = true; });
window.addEventListener('mouseup', e => { if (e.button === 0) mouseDown = false; });
window.addEventListener('mousemove', e => {
  if (!started || paused || inVR || !(locked || mouseDown)) return;
  player.yaw -= e.movementX * 0.0022; player.pitch = Math.max(-1.5, Math.min(1.5, player.pitch - e.movementY * 0.0022));
});
window.addEventListener('wheel', e => { if (started && !paused) nextWeapon(e.deltaY > 0 ? 1 : -1); }, { passive: true });
document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === renderer.domElement; if (was && !locked && started && !inVR) pause(); });
function pause() { paused = true; mouseDown = false; menu.hidden = false; $('btnDesk').textContent = 'Resume'; $('blurb').textContent = 'Paused. The round is waiting for you.'; }
function begin() {
  initAudio(); menu.hidden = true; paused = false; hud.visible = true; gun.visible = true; placeGun(); fitHud(); hudKey = '';
  if (!started) { started = true; player.respawnT = 0; if (inVR) { camera.position.set(0, 0, 0); } }
}
$('btnDesk').addEventListener('click', () => {
  if (inVR) return; begin(); camera.position.set(0, EYE, 0);
  try { const p = renderer.domElement.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
});
const xrOK = navigator.xr && navigator.xr.isSessionSupported ? navigator.xr.isSessionSupported('immersive-vr').catch(() => false) : Promise.resolve(false);
xrOK.then(ok => { if (!ok) { $('btnVR').disabled = true; $('note').textContent = 'No VR headset found in this browser. Open this page in a headset browser over HTTPS to play in VR.'; } });
$('btnVR').addEventListener('click', async () => {
  try {
    const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] });
    if (document.pointerLockElement) document.exitPointerLock();
    await renderer.xr.setSession(session); inVR = true; camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0); begin();
    session.addEventListener('end', () => { inVR = false; rightPad = null; camera.position.set(0, EYE, 0); placeGun(); onResize(); if (started) pause(); });
  } catch (err) { $('note').textContent = 'Could not start VR: ' + (err && err.message ? err.message : err); }
});
function onResize() {
  if (renderer.xr.isPresenting) return;
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); fitHud();
}
window.addEventListener('resize', onResize);

const IN = { mx: 0, my: 0, fire: false, jump: false };
function dz(v) { return Math.abs(v) < 0.15 ? 0 : v; }
function readInput() {
  IN.mx = IN.my = 0; IN.fire = IN.jump = false;
  if (!inVR) {
    IN.mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0); IN.my = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    IN.fire = mouseDown; IN.jump = !!keys.Space; return;
  }
  const s = renderer.xr.getSession(); if (!s) return;
  let turn = 0, swap = false; const srcs = s.inputSources, single = srcs.length === 1;
  for (const src of srcs) {
    const gp = src.gamepad; if (!gp) continue;
    const ax = gp.axes, b = gp.buttons, sx = dz(ax.length >= 4 ? ax[2] : ax[0] || 0), sy = dz(ax.length >= 4 ? ax[3] : ax[1] || 0), on = i => !!(b[i] && b[i].pressed);
    if (src.handedness === 'left' && !single) { IN.mx = sx; IN.my = -sy; if (on(0) || on(4)) IN.jump = true; if (on(5)) swap = true; }
    else { rightPad = gp; turn = sx; if (single) IN.my = -sy; IN.fire = on(0); if (on(4)) IN.jump = true; if (on(1) || on(5)) swap = true; }
  }
  if (Math.abs(turn) > 0.6) { if (snapReady) { player.yaw -= Math.sign(turn) * Math.PI / 6; snapReady = false; } } else if (Math.abs(turn) < 0.3) snapReady = true;
  if (swap) { if (swapReady) { nextWeapon(1); swapReady = false; } } else swapReady = true;
}

// ------------------------------------------------------------------ main loop
const fwd = new V3(), pOrigin = new V3(), pDir = new V3(), pMuzzle = new V3();
function updatePlayer(dt) {
  const e = player; readInput();
  if (e.alive) {
    camera.getWorldDirection(fwd); fwd.y = 0;
    if (fwd.lengthSq() < 1e-4) fwd.set(-Math.sin(e.yaw), 0, -Math.cos(e.yaw)); fwd.normalize();
    e.wish.set(fwd.x * IN.my - fwd.z * IN.mx, 0, fwd.z * IN.my + fwd.x * IN.mx); e.jump = IN.jump;
    if (moveEnt(e, dt)) sfx('jump');
    viewY = Math.abs(e.pos.y - viewY) > 1 || !e.onGround ? e.pos.y : viewY + (e.pos.y - viewY) * Math.min(1, dt * 18);
  }
  rig.position.set(e.pos.x, viewY, e.pos.z); rig.rotation.y = e.yaw;
  if (!inVR) camera.rotation.set(e.pitch, 0, 0);
  rig.updateMatrixWorld(true);
  listener.copy(e.pos);
  if (e.alive && IN.fire) {
    pMuzzle.set(0, 0.01, -0.38); gun.localToWorld(pMuzzle);
    if (inVR) { pDir.set(0, 0, -1).transformDirection(gun.matrixWorld); pOrigin.copy(pMuzzle); }
    else { camera.getWorldPosition(pOrigin); camera.getWorldDirection(pDir); }
    if (fire(e, pOrigin.clone(), pDir.clone(), pMuzzle.clone())) pulseHaptic(e.weapon === 0 ? 0.3 : 0.9, e.weapon === 0 ? 30 : 90);
  }
}
let time = 0;
function update(dt) {
  time += dt;
  if (matchOver) { overT -= dt; if (overT <= 0) resetMatch(); }
  for (const e of ents) {
    e.cool = Math.max(0, e.cool - dt);
    if (!e.alive) { e.respawnT -= dt; if (e.respawnT <= 0 && !matchOver) spawn(e); continue; }
    if (e.isBot) { thinkBot(e, dt); moveEnt(e, dt); }
  }
  if (started) updatePlayer(dt);
  else { const a = time * 0.08; rig.position.set(Math.sin(a) * 36, 13, Math.cos(a) * 36); rig.rotation.y = a; camera.position.set(0, EYE, 0); camera.rotation.set(-0.38, 0, 0); listener.copy(rig.position); }
  for (const e of ents) {
    if (!e.alive) continue;
    if (e.onGround) for (const p of pads) if (Math.abs(e.pos.y - p.pos.y) < 0.3 && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 1.3) { e.vel.copy(p.vel); e.onGround = false; sfx('pad', p.pos); }
    for (const p of pickups) if (p.active && Math.abs(e.pos.y + 0.9 - p.pos.y) < 1.4 && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 1.1 && wants(e, p)) take(e, p);
    if (e.pos.y < -30) kill(e, null);
    if (e.mesh) { e.mesh.position.set(e.pos.x, e.pos.y + Math.sin(time * 5 + e.color) * 0.04, e.pos.z); e.mesh.rotation.y = e.yaw; }
  }
  updateRockets(dt); updateFx(dt);
  for (const p of pickups) { if (!p.active) { p.t -= dt; if (p.t <= 0) { p.active = true; p.mesh.visible = true; } } p.mesh.rotation.y = time * 1.6; p.mesh.position.y = p.pos.y + Math.sin(time * 2.2 + p.node) * 0.12; }
  for (const p of pads) { const k = (time * 0.9 + p.pos.x * 0.1) % 1; p.ring.position.y = 0.15 + k * 1.4; p.ring.material.opacity = 1 - k; }
  for (let i = feed.length - 1; i >= 0; i--) { feed[i].t -= dt; if (feed[i].t <= 0) feed.splice(i, 1); }
  hurt = Math.max(0, hurt - dt * 1.4); hitMark = Math.max(0, hitMark - dt);
  if (started) drawHud();
}
let last = performance.now();
renderer.setAnimationLoop(() => {
  const now = performance.now(), dt = Math.min((now - last) / 1000, 0.05); last = now;
  if (!paused) update(dt);
  renderer.render(scene, camera);
});
window.__ionfall = { ents, player, pickups, rockets, pads, NODES, FRAGLIMIT, simulate(sec) { for (let t = 0; t < sec; t += 1 / 60) update(1 / 60); }, get started() { return started; }, get inVR() { return inVR; }, get over() { return matchOver; } };
