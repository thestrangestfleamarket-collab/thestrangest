// IONFALL ARENA: a free-for-all arena shooter against four bots, in a headset or on a screen, on OpenArena's maps, models and sounds (the page: movement and weapons after the GPL game source, bots, HUD, controls)
import * as THREE from 'three';
import { S, loadBSP, vec, MASK_PLAYER, MASK_SHOT, LAVA, SLIME } from './bsp.js';
import { parseMD3, makeModel, PlayerModel, parseAnims, tagOf } from './md3.js';
const T = THREE, V3 = T.Vector3, rand = Math.random, crand = () => rand() * 2 - 1;
const $ = id => document.getElementById(id), menu = $('menu'), Q = new URLSearchParams(location.search);
const BASE = 'ionfall-assets/';

// ------------------------------------------------------------------ renderer
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;
renderer.domElement.className = 'game';
document.body.insertBefore(renderer.domElement, menu);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(85, window.innerWidth / window.innerHeight, 0.05, 900), rig = new T.Group();
scene.add(rig); rig.add(camera);
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
{
  const tex = canvasTex(32, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#070818'); gr.addColorStop(0.3, '#1c1546'); gr.addColorStop(0.44, '#6a2c6e'); gr.addColorStop(0.5, '#ff8f4f'); gr.addColorStop(0.53, '#4a2a5a'); gr.addColorStop(1, '#120d24'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const sky = new T.Mesh(new T.SphereGeometry(700, 24, 16), new T.MeshBasicMaterial({ map: tex, side: T.BackSide, depthWrite: false })); sky.renderOrder = -1; scene.add(sky);
  const sg = new T.BufferGeometry(), pts = [];
  for (let i = 0; i < 600; i++) { const a = rand() * 6.283, y = crand(), r = Math.sqrt(1 - y * y); pts.push(Math.cos(a) * r * 650, y * 650, Math.sin(a) * r * 650); }
  sg.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); scene.add(new T.Points(sg, new T.PointsMaterial({ color: 0xffffff, size: 2.4 })));
}

// ------------------------------------------------------------------ OpenArena's files
const INDEX = await fetch(BASE + 'index.json').then(r => r.json()), SH = INDEX.shaders;
const grey = canvasTex(8, 8, g => { g.fillStyle = '#777'; g.fillRect(0, 0, 8, 8); g.fillStyle = '#888'; g.fillRect(0, 0, 4, 4); g.fillRect(4, 4, 4, 4); });
grey.wrapS = grey.wrapT = T.RepeatWrapping;
const texLoader = new T.TextureLoader(), texCache = new Map(), matCache = new Map();
function tex(path) {
  if (!path) return grey; let t = texCache.get(path);
  if (!t) { t = texLoader.load(BASE + path); t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; texCache.set(path, t); }
  return t;
}
function modelMat(name) {
  let m = matCache.get(name);
  if (!m) { const sh = SH[name] || {};
    m = new T.MeshBasicMaterial({ map: tex(sh.m), color: 0xe4e4e4, transparent: !!sh.b, blending: sh.b === 'add' ? T.AdditiveBlending : T.NormalBlending, depthWrite: !sh.b, alphaTest: sh.a ? 0.5 : 0, side: sh.two ? T.DoubleSide : T.FrontSide });
    if (sh.nd) m.visible = false; matCache.set(name, m); }
  return m;
}
const MD = {}, getMD3 = async path => (MD[path] = MD[path] || parseMD3(await fetch(BASE + path).then(r => r.arrayBuffer())));
const BOTS = [['Vex', 'assassin', 0xff5a5a], ['Orrin', 'beret', 0x6cff8a], ['Kaida', 'kyonshi', 0xffd24a], ['Muon', 'tony', 0xb48cff]];
await Promise.all([...Object.values(INDEX.models).map(getMD3), ...BOTS.flatMap(b => ['lower', 'upper', 'head'].map(p => getMD3('models/players/' + b[1] + '/' + p + '.md3')))]);
const still = key => makeModel(MD[INDEX.models[key]], modelMat);

// ------------------------------------------------------------------ audio
let ac = null, master = null; const SND = {}, listener = new V3(), earR = new V3(1, 0, 0);
try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.6; master.connect(ac.destination);
  for (const k of INDEX.sounds) fetch(BASE + 'snd/' + k + '.mp3').then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(b => { SND[k] = b; }).catch(() => {});
} catch (e) { ac = null; }
function sfx(name, pos, vol) {
  const b = SND[name]; if (!ac || ac.state !== 'running' || !b) return;
  let v = vol || 1, pan = 0;
  if (pos) { const dx = pos.x - listener.x, dy = pos.y - listener.y, dz = pos.z - listener.z, d2 = dx * dx + dy * dy + dz * dz; v *= 1 / (1 + d2 / 120); if (v < 0.03) return; const d = Math.sqrt(d2); if (d > 0.5) pan = (dx * earR.x + dz * earR.z) / d * 0.8; }
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = v; s.connect(g);
  if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(master); } else g.connect(master);
  s.start();
}

// ------------------------------------------------------------------ effects
const fx = [], unitCyl = new T.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2), unitSph = new T.SphereGeometry(1, 12, 8);
const glow = (color, op) => new T.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, blending: T.AdditiveBlending });
function beam(a, b, color, r, life) { const m = new T.Mesh(unitCyl, glow(color, 1)); m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b); m.scale.set(r, r, Math.max(0.01, a.distanceTo(b))); m.renderOrder = 3; scene.add(m); fx.push({ m, life, max: life, grow: 0 }); }
function burst(p, color, size, life) { const m = new T.Mesh(unitSph, glow(color, 1)); m.position.copy(p); m.scale.setScalar(size * 0.3); m.renderOrder = 3; scene.add(m); fx.push({ m, life, max: life, grow: size }); }
function updateFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.life -= dt;
    if (f.life <= 0) { scene.remove(f.m); f.m.material.dispose(); fx.splice(i, 1); continue; }
    const k = f.life / f.max; f.m.material.opacity = k; if (f.grow) f.m.scale.setScalar(f.grow * (1 - k * 0.7)); }
}

// ------------------------------------------------------------------ the map
const HW = 15 * S, H = 56 * S, EYE = 50 * S, STEP = 18 * S, GRAV = 800 * S, JUMP = 270 * S, SPEED = 320 * S, STOP = 100 * S;
const ITEMS = {
  weapon_shotgun: { kind: 'weapon', w: 1, t: 5 }, weapon_grenadelauncher: { kind: 'weapon', w: 2, t: 5 }, weapon_rocketlauncher: { kind: 'weapon', w: 3, t: 5 }, weapon_lightning: { kind: 'weapon', w: 4, t: 5 },
  weapon_railgun: { kind: 'weapon', w: 5, t: 5 }, weapon_plasmagun: { kind: 'weapon', w: 6, t: 5 },
  ammo_shells: { kind: 'ammo', w: 1, n: 10, t: 40 }, ammo_grenades: { kind: 'ammo', w: 2, n: 5, t: 40 }, ammo_rockets: { kind: 'ammo', w: 3, n: 5, t: 40 }, ammo_lightning: { kind: 'ammo', w: 4, n: 60, t: 40 },
  ammo_slugs: { kind: 'ammo', w: 5, n: 10, t: 40 }, ammo_cells: { kind: 'ammo', w: 6, n: 30, t: 40 },
  item_health_small: { kind: 'health', n: 5, max: 200, t: 35, snd: 'health_small' }, item_health: { kind: 'health', n: 25, max: 100, t: 35, snd: 'health' }, item_health_large: { kind: 'health', n: 50, max: 100, t: 35, snd: 'health_large' },
  item_health_mega: { kind: 'health', n: 100, max: 200, t: 35, snd: 'health_mega' }, item_armor_shard: { kind: 'armor', n: 5, t: 25, snd: 'shard' }, item_armor_combat: { kind: 'armor', n: 50, t: 25, snd: 'armor' },
  item_armor_body: { kind: 'armor', n: 100, t: 25, snd: 'armor' }, item_quad: { kind: 'quad', t: 120, snd: 'quad' },
};
let world = null, mapGroup = null, mapId = '', mapName = '', ready = false;
const spawns = [], items = [], pushes = [], teles = [], hurts = [], itemGroup = new T.Group(); scene.add(itemGroup);
const TR = {}, TR2 = {};
const ptrace = (out, x1, y1, z1, x2, y2, z2) => { world.trace(out, x1, y1 + H / 2, z1, x2, y2 + H / 2, z2, HW, H / 2, HW, MASK_PLAYER); out.y -= H / 2; return out; };
const tmpD = new V3();
function ray(o, d, max) { world.trace(TR2, o.x, o.y, o.z, o.x + d.x * max, o.y + d.y * max, o.z + d.z * max, 0, 0, 0, MASK_SHOT); return TR2.fraction * max; }
function dropToFloor(p) { ptrace(TR, p.x, p.y + 0.1, p.z, p.x, p.y - 6, p.z); if (!TR.startsolid && TR.fraction < 1) p.y = TR.y; return p; }

async function loadMap(id) {
  ready = false; $('note').textContent = 'Loading the arena…';
  if (mapGroup) { scene.remove(mapGroup); mapGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  itemGroup.clear(); spawns.length = items.length = pushes.length = teles.length = hurts.length = 0; clearShots();
  const buf = await fetch(BASE + 'maps/' + id + '.bsp').then(r => r.arrayBuffer());
  world = loadBSP(buf); mapId = id; mapName = (INDEX.maps.find(m => m.id === id) || {}).name || id;
  const E = world.entities, named = {}; for (const e of E) if (e.targetname) named[e.targetname] = e;
  mapGroup = world.build(SH, tex, E.filter(e => /^func_/.test(e.classname) && /^\*\d+$/.test(e.model || '')).map(e => +e.model.slice(1))); scene.add(mapGroup);
  const box = e => world.models[+((e.model || '*0').slice(1))];
  for (const e of E) {
    const c = e.classname;
    if (c === 'info_player_deathmatch' || c === 'info_player_start') { const p = vec(e.origin); p.y -= 24 * S; dropToFloor(p); spawns.push({ pos: p, yaw: ((+e.angle || 0) - 90) * Math.PI / 180 }); }
    else if (ITEMS[c] && INDEX.models[c]) { const def = ITEMS[c], p = dropToFloor(vec(e.origin)), mesh = still(c); mesh.position.copy(p); itemGroup.add(mesh); items.push({ def, cls: c, pos: p, mesh, active: true, t: 0, node: -1 }); }
    else if (c === 'trigger_push' && box(e) && named[e.target]) {
      const m = box(e), o = m.min.clone().add(m.max).multiplyScalar(0.5), tp = vec(named[e.target].origin), h = tp.y - o.y, time = Math.sqrt(Math.max(h, 0.01) / (0.5 * GRAV)), v = new V3(tp.x - o.x, 0, tp.z - o.z).multiplyScalar(1 / time); v.y = time * GRAV;
      pushes.push({ min: m.min, max: m.max, vel: v, pos: o });
    } else if (c === 'trigger_teleport' && box(e) && named[e.target]) { const m = box(e), d = named[e.target], p = vec(d.origin); p.y -= 24 * S; teles.push({ min: m.min, max: m.max, pos: p, yaw: ((+d.angle || 0) - 90) * Math.PI / 180 }); }
    else if (c === 'trigger_hurt' && box(e)) { const m = box(e); hurts.push({ min: m.min, max: m.max, dmg: +e.dmg || 5 }); }
  }
  if (!spawns.length) spawns.push({ pos: world.min.clone().add(world.max).multiplyScalar(0.5), yaw: 0 });
  await buildNav();
  ready = true; $('note').textContent = xrNote; resetMatch();
}

// ------------------------------------------------------------------ movement (after bg_pmove.c and bg_slidemove.c)
function clipVel(v, nx, ny, nz) { let b = v.x * nx + v.y * ny + v.z * nz; b = b < 0 ? b * 1.001 : b / 1.001; v.x -= nx * b; v.y -= ny * b; v.z -= nz * b; }
function groundTrace(e) {
  const p = e.pos; ptrace(TR, p.x, p.y, p.z, p.x, p.y - 0.25 * S, p.z); e.steep = false;
  if (TR.fraction === 1 && !TR.allsolid) { e.onGround = false; return; }
  if (TR.allsolid) { e.onGround = true; e.gn.set(0, 1, 0); return; }
  if (e.vel.y > 0 && e.vel.x * TR.nx + e.vel.y * TR.ny + e.vel.z * TR.nz > 10 * S) { e.onGround = false; return; }
  e.gn.set(TR.nx, TR.ny, TR.nz); if (TR.ny < 0.7) { e.onGround = false; e.steep = true; return; }
  e.onGround = true;
}
const PL = new Float32Array(15), EV = new V3(), CV = new V3(), ECV = new V3(), DIR = new V3();
function slideMove(e, dt, gravity) {
  const v = e.vel, p = e.pos; EV.copy(v); let time = dt, np = 0, bump;
  const ground = e.onGround || e.steep;
  if (gravity) { EV.y -= GRAV * dt; v.y = (v.y + EV.y) * 0.5; if (ground) clipVel(v, e.gn.x, e.gn.y, e.gn.z); }
  if (ground) { PL[0] = e.gn.x; PL[1] = e.gn.y; PL[2] = e.gn.z; np = 1; }
  const sl = v.length(); if (sl > 0) { PL[np * 3] = v.x / sl; PL[np * 3 + 1] = v.y / sl; PL[np * 3 + 2] = v.z / sl; np++; }
  for (bump = 0; bump < 4; bump++) {
    ptrace(TR, p.x, p.y, p.z, p.x + v.x * time, p.y + v.y * time, p.z + v.z * time);
    if (TR.allsolid) { v.y = 0; return true; }
    if (TR.fraction > 0) p.set(TR.x, TR.y, TR.z);
    if (TR.fraction === 1) break;
    time -= time * TR.fraction;
    if (np >= 5) { v.set(0, 0, 0); return true; }
    let i;
    for (i = 0; i < np; i++) if (TR.nx * PL[i * 3] + TR.ny * PL[i * 3 + 1] + TR.nz * PL[i * 3 + 2] > 0.99) { v.x += TR.nx * S; v.y += TR.ny * S; v.z += TR.nz * S; break; }
    if (i < np) continue;
    PL[np * 3] = TR.nx; PL[np * 3 + 1] = TR.ny; PL[np * 3 + 2] = TR.nz; np++;
    for (i = 0; i < np; i++) {
      const ax = PL[i * 3], ay = PL[i * 3 + 1], az = PL[i * 3 + 2];
      if (v.x * ax + v.y * ay + v.z * az >= 0.1 * S) continue;
      CV.copy(v); clipVel(CV, ax, ay, az); ECV.copy(EV); clipVel(ECV, ax, ay, az);
      for (let j = 0; j < np; j++) {
        if (j === i) continue; const bx = PL[j * 3], by = PL[j * 3 + 1], bz = PL[j * 3 + 2];
        if (CV.x * bx + CV.y * by + CV.z * bz >= 0.1 * S) continue;
        clipVel(CV, bx, by, bz); clipVel(ECV, bx, by, bz);
        if (CV.x * ax + CV.y * ay + CV.z * az >= 0) continue;
        DIR.set(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx).normalize();
        CV.copy(DIR).multiplyScalar(DIR.dot(v)); ECV.copy(DIR).multiplyScalar(DIR.dot(EV));
        for (let k = 0; k < np; k++) { if (k === i || k === j) continue; if (CV.x * PL[k * 3] + CV.y * PL[k * 3 + 1] + CV.z * PL[k * 3 + 2] >= 0.1 * S) continue; v.set(0, 0, 0); return true; }
      }
      v.copy(CV); EV.copy(ECV); break;
    }
  }
  if (gravity) v.copy(EV);
  return bump !== 0;
}
const SO = new V3(), SV = new V3();
function stepSlideMove(e, dt, gravity) {
  const p = e.pos, v = e.vel; SO.copy(p); SV.copy(v);
  if (!slideMove(e, dt, gravity)) return;
  ptrace(TR, SO.x, SO.y, SO.z, SO.x, SO.y - STEP, SO.z);
  if (v.y > 0 && (TR.fraction === 1 || TR.ny < 0.7)) return;
  ptrace(TR, SO.x, SO.y, SO.z, SO.x, SO.y + STEP, SO.z); if (TR.allsolid) return;
  const step = TR.y - SO.y; p.set(TR.x, TR.y, TR.z); v.copy(SV);
  slideMove(e, dt, gravity);
  ptrace(TR, p.x, p.y, p.z, p.x, p.y - step, p.z); if (!TR.allsolid) p.set(TR.x, TR.y, TR.z);
  if (TR.fraction < 1) clipVel(v, TR.nx, TR.ny, TR.nz);
}
function accelerate(v, wx, wy, wz, wishspeed, a, dt) { const add = wishspeed - (v.x * wx + v.y * wy + v.z * wz); if (add <= 0) return; const as = Math.min(a * wishspeed * dt, add); v.x += as * wx; v.y += as * wy; v.z += as * wz; }
const WV = new V3();
function pmove(e, dt) {
  const v = e.vel; let jumped = false;
  groundTrace(e);
  let wx = e.wish.x, wz = e.wish.z; const wl = Math.hypot(wx, wz); if (wl > 1e-3) { wx /= wl; wz /= wl; } else wx = wz = 0;
  const wishspeed = SPEED * Math.min(1, wl) * (e.haste || 1);
  if (e.onGround && e.jump) { v.y = JUMP; e.onGround = false; jumped = true; }
  if (e.onGround) {
    const sp = Math.hypot(v.x, v.z);
    if (sp < S) { v.x = 0; v.z = 0; } else { const k = Math.max(sp - Math.max(sp, STOP) * 6 * dt, 0) / sp; v.x *= k; v.y *= k; v.z *= k; }
    WV.set(wx, 0, wz); clipVel(WV, e.gn.x, e.gn.y, e.gn.z); const l = WV.length(); if (l > 1e-4) accelerate(v, WV.x / l, WV.y / l, WV.z / l, wishspeed, 10, dt);
    const vl = v.length(); clipVel(v, e.gn.x, e.gn.y, e.gn.z); const nl = v.length(); if (nl > 1e-6) v.multiplyScalar(vl / nl);
    if (v.x !== 0 || v.z !== 0) stepSlideMove(e, dt, false);
  } else {
    accelerate(v, wx, 0, wz, wishspeed, 1, dt);
    if (e.steep) clipVel(v, e.gn.x, e.gn.y, e.gn.z);
    stepSlideMove(e, dt, true);
  }
  groundTrace(e);
  return jumped;
}
const inBox = (e, b) => e.pos.x + HW > b.min.x && e.pos.x - HW < b.max.x && e.pos.y + H > b.min.y && e.pos.y < b.max.y && e.pos.z + HW > b.min.z && e.pos.z - HW < b.max.z;
// what the map does to someone standing in it: 'pad', 'tele', 'hurt' or ''
function touch(e, real) {
  for (const p of pushes) if (inBox(e, p)) { e.vel.copy(p.vel); e.onGround = false; if (real && e.padT <= 0) sfx('pad', e.pos); e.padT = 0.3; return 'pad'; }
  for (const t of teles) if (inBox(e, t)) { if (real) { burst(tmpD.copy(e.pos).setY(e.pos.y + 1), 0x62e6ff, 1.6, 0.4); sfx('teleout', e.pos); }
    e.pos.copy(t.pos); e.yaw = t.yaw; e.vel.set(-Math.sin(t.yaw), 0, -Math.cos(t.yaw)).multiplyScalar(400 * S); if (real) { sfx('telein', e.pos); if (e === player) viewY = e.pos.y; } return 'tele'; }
  for (const h of hurts) if (inBox(e, h)) { if (real && e.hurtT <= 0) { e.hurtT = 0.1; damage(e, h.dmg, null, null, 0); } return 'hurt'; }
  if (e.pos.y < world.min.y - 4) { if (real) kill(e, null); return 'hurt'; }
  const c = world.pointContents(e.pos.x, e.pos.y + 0.1, e.pos.z);
  if (c & (LAVA | SLIME)) { if (real && e.hurtT <= 0) { e.hurtT = 0.2; damage(e, c & LAVA ? 15 : 5, null, null, 0); } return 'hurt'; }
  return '';
}

// ------------------------------------------------------------------ where bots can walk: found by walking it
const nav = { nodes: [], cells: new Map(), ready: false };
const cellKey = p => Math.round(p.x / 3.2) + ',' + Math.round(p.y / 1.3) + ',' + Math.round(p.z / 3.2);
const SIM = { pos: new V3(), vel: new V3(), wish: new V3(), gn: new V3(0, 1, 0), jump: false, onGround: false, steep: false, padT: 0, hurtT: 0, yaw: 0 };
function walkSim(from, dx, dz) {
  const e = SIM; e.pos.copy(from); e.vel.set(0, 0, 0); e.wish.set(dx, 0, dz); let via = null, fall = 0;
  for (let t = 0; t < 0.5; t += 0.05) { pmove(e, 0.05); const r = touch(e, false); if (r === 'hurt') return null; if (r) { via = via || e.pos.clone(); if (r === 'tele') { e.vel.set(0, 0, 0); break; } e.wish.set(0, 0, 0); } }
  e.wish.set(0, 0, 0);
  while (!e.onGround) { pmove(e, 0.05); const r = touch(e, false); if (r === 'hurt' || (fall += 0.05) > 4 || (!via && e.pos.y < from.y - 9)) return null; if (r === 'tele') e.vel.set(0, 0, 0); }
  if (touch(e, false) === 'hurt') return null;
  return { pos: e.pos.clone(), via };
}
function navNode(p) { const k = cellKey(p); let i = nav.cells.get(k); if (i === undefined && nav.nodes.length < 1400) { i = nav.nodes.length; nav.nodes.push({ p: p.clone(), adj: [], via: [] }); nav.cells.set(k, i); return [i, true]; } return [i, false]; }
async function buildNav() {
  nav.nodes.length = 0; nav.cells.clear(); nav.ready = false; const queue = [];
  const baked = Q.has('bake') ? null : await fetch(BASE + 'nav/' + mapId + '.json').then(r => r.ok ? r.json() : null).catch(() => null);
  if (baked) {
    baked.p.forEach((a, i) => { const n = { p: new V3(a[0], a[1], a[2]), adj: baked.adj[i], via: baked.via[i].map(v => v && new V3(v[0], v[1], v[2])) }; nav.nodes.push(n); nav.cells.set(cellKey(n.p), i); });
    for (const it of items) it.node = nearestNode(it.pos); nav.ready = true; return;
  }
  for (const s of [...spawns, ...items, ...teles]) { const [i, fresh] = navNode(s.pos); if (fresh) queue.push(i); }
  let t0 = performance.now();
  while (queue.length) {
    const ai = queue.shift(), a = nav.nodes[ai];
    for (let d = 0; d < 8; d++) {
      const ang = d * Math.PI / 4, r = walkSim(a.p, Math.cos(ang), Math.sin(ang)); if (!r) continue;
      if (!r.via && Math.hypot(r.pos.x - a.p.x, r.pos.z - a.p.z) < 0.6) continue;
      const [bi, fresh] = navNode(r.pos); if (bi === undefined || bi === ai) continue; const b = nav.nodes[bi];
      if (!fresh && (Math.hypot(r.pos.x - b.p.x, r.pos.z - b.p.z) > 2.1 || Math.abs(r.pos.y - b.p.y) > 0.9)) continue;
      if (!a.adj.includes(bi)) { a.adj.push(bi); a.via.push(r.via); }
      if (fresh) queue.push(bi);
    }
    if (performance.now() - t0 > 12) { await new Promise(r => setTimeout(r, 0)); t0 = performance.now(); }
  }
  for (const it of items) it.node = nearestNode(it.pos);
  nav.ready = true;
}
function nearestNode(p) { let b = -1, bd = 1e9; for (let i = 0; i < nav.nodes.length; i++) { const n = nav.nodes[i].p, dy = Math.abs(n.y - p.y); if (dy > 1.4) continue; const d = (n.x - p.x) ** 2 + (n.z - p.z) ** 2 + dy; if (d < bd) { bd = d; b = i; } } return b; }
function findPath(a, b) {
  const N = nav.nodes.length; if (a < 0 || b < 0) return [];
  const prev = new Int32Array(N).fill(-1), q = [a]; prev[a] = a;
  for (let h = 0; h < q.length; h++) { const c = q[h]; if (c === b) break; for (const n of nav.nodes[c].adj) if (prev[n] < 0) { prev[n] = c; q.push(n); } }
  if (prev[b] < 0) return []; const path = [];
  for (let c = b; c !== a; c = prev[c]) { const pr = nav.nodes[prev[c]]; path.unshift({ n: c, via: pr.via[pr.adj.indexOf(c)] }); }
  return path;
}

// ------------------------------------------------------------------ everyone
const W = [
  { name: 'MACHINEGUN', key: 'weapon_machinegun', cd: 0.1, color: 0xffe08a, snd: 'machinegun' }, { name: 'SHOTGUN', key: 'weapon_shotgun', cd: 1, color: 0xffb060, snd: 'shotgun', pick: 10 },
  { name: 'GRENADES', key: 'weapon_grenadelauncher', cd: 0.8, color: 0x9be36a, snd: 'grenade', pick: 10 }, { name: 'ROCKETS', key: 'weapon_rocketlauncher', cd: 0.8, color: 0xff7a3d, snd: 'rocket', pick: 10 },
  { name: 'LIGHTNING', key: 'weapon_lightning', cd: 0.05, color: 0x9fd8ff, snd: 'lightning', pick: 100 }, { name: 'RAILGUN', key: 'weapon_railgun', cd: 1.5, color: 0x6cff8a, snd: 'railgun', pick: 10 },
  { name: 'PLASMA', key: 'weapon_plasmagun', cd: 0.1, color: 0x7aa0ff, snd: 'plasma', pick: 50 },
];
const FRAGLIMIT = 15;
function makeEnt(name, color, isBot, skin) {
  return { name, color, skin, css: '#' + color.toString(16).padStart(6, '0'), isBot, pos: new V3(), vel: new V3(), wish: new V3(), gn: new V3(0, 1, 0), yaw: 0, pitch: 0, onGround: false, steep: false, jump: false,
    health: 100, armor: 0, alive: false, respawnT: isBot ? 0 : Infinity, score: 0, weapon: 0, has: [true], ammo: [0], cool: 0, quadT: 0, padT: 0, hurtT: 0, sndT: 0, decayT: 0, fireT: 0, model: null, ai: null, shown: -1 };
}
const player = makeEnt('You', 0x62e6ff, false), ents = [player];
for (const [n, skin, c] of BOTS) {
  const b = makeEnt(n, c, true, skin), d = 'models/players/' + skin + '/', P = INDEX.players[skin];
  b.model = new PlayerModel({ lower: MD[d + 'lower.md3'], upper: MD[d + 'upper.md3'], head: MD[d + 'head.md3'] }, parseAnims(P.anim), modelMat, P.skin);
  b.guns = W.map(w => { const g = still(w.key); g.visible = false; b.model.hand.add(g); return g; });
  b.model.root.visible = false; scene.add(b.model.root);
  b.ai = { path: [], target: null, react: 0, scanT: rand(), strafe: 1, strafeT: 0, err: new V3(), errT: 0, burstT: 0, nodeT: 0, stuckT: 0, stuckN: 0, last: new V3(), trig: 0 };
  ents.push(b);
}
let matchOver = false, overT = 0, big = '', hurt = 0, hitMark = 0, started = false, inVR = false, viewY = 0;
const feed = [];
function say(text, css) { feed.push({ text, css, t: 4.5 }); if (feed.length > 4) feed.shift(); }
function spawn(e) {
  let best = spawns[0], bs = -1;
  for (const s of spawns) { let md = 60; for (const u of ents) if (u !== e && u.alive) md = Math.min(md, u.pos.distanceTo(s.pos)); md += rand() * 10; if (md > bs) { bs = md; best = s; } }
  e.pos.copy(best.pos); e.vel.set(0, 0, 0); e.wish.set(0, 0, 0); e.health = 125; e.armor = 0; e.alive = true; e.onGround = false; e.weapon = 0; e.has = [true, false, false, false, false, false, false]; e.ammo = [0, 0, 0, 0, 0, 0, 0];
  e.cool = 0.4; e.quadT = 0; e.yaw = best.yaw; e.pitch = 0; e.padT = e.hurtT = 0;
  if (e.isBot) { e.model.root.visible = true; e.model.play('idle', 'stand'); e.ai.path = []; e.ai.target = null; } else { viewY = e.pos.y; big = ''; showGun(); }
  burst(tmpD.copy(best.pos).setY(best.pos.y + 1), e.color, 1.6, 0.4); sfx('telein', e.pos, 0.6);
}
// dir: which way it pushes (a unit vector) or null
function damage(e, amt, att, dir, knock) {
  if (!e.alive || matchOver) return;
  if (att && att.quadT > 0) { amt *= 3; knock *= 3; }
  if (dir && knock) { const k = Math.min(knock, 200) * 5 * S; e.vel.x += dir.x * k; e.vel.y += dir.y * k; e.vel.z += dir.z * k; if (e.vel.y > 1) e.onGround = false; }
  if (att === e) amt *= 0.5;
  amt = Math.ceil(amt); const a = Math.min(e.armor, Math.ceil(amt * 0.66)); e.armor -= a; e.health -= amt - a;
  if (e === player) { hurt = Math.min(1, hurt + amt / 60); pulseHaptic(0.6, 60); } else if (att === player) { hitMark = 0.15; if (player.sndT <= 0) { sfx('hit'); player.sndT = 0.06; } }
  if (e.health <= 0) kill(e, att); else if (e.isBot && e.sndT <= 0) { sfx(e.skin + '_pain50', e.pos); e.sndT = 0.5; }
}
function kill(e, att) {
  e.alive = false; e.respawnT = 2.5; e.quadT = 0;
  if (e.isBot) { e.model.play('death1', 'death1'); sfx(e.skin + '_death', e.pos); for (const g of e.guns) g.visible = false; e.shown = -1; }
  if (e.health < -40) { burst(tmpD.copy(e.pos).setY(e.pos.y + 1), 0xff3030, 2.2, 0.5); sfx('gib', e.pos); if (e.isBot) e.model.root.visible = false; }
  if (att && att !== e) { att.score++; say(att.name + ' fragged ' + e.name, att.css); if (att === player) sfx(att.score % 3 === 0 ? 'excellent' : 'frag1', null, 0.8); }
  else { e.score--; say(e.name + (att ? ' blew up' : ' fell to the arena'), e.css); }
  if (e === player) big = 'FRAGGED';
  if (att && att.score >= FRAGLIMIT && !matchOver) { matchOver = true; overT = 7; big = (att === player ? 'YOU WIN' : att.name.toUpperCase() + ' WINS') + ' THE ROUND'; sfx(att === player ? 'win' : 'lose', null, 0.8); }
}
function resetMatch() {
  matchOver = false; big = ''; clearShots();
  for (const e of ents) { e.score = 0; e.alive = false; if (e.model) e.model.root.visible = false; if (e.isBot || started) e.respawnT = 0.2 + rand() * 0.6; }
  for (const p of items) { p.active = true; p.mesh.visible = true; }
  if (started) sfx('fight', null, 0.8);
}

// ------------------------------------------------------------------ weapons (numbers after g_weapon.c and g_missile.c)
const shots = [], tmpMin = new V3(), tmpMax = new V3();
function clearShots() { for (const r of shots) scene.remove(r.mesh); shots.length = 0; }
function rayBox(o, d, mn, mx) {
  let t0 = 0, t1 = 1e9, a, b, i, t;
  i = 1 / (d.x || 1e-9); a = (mn.x - o.x) * i; b = (mx.x - o.x) * i; if (a > b) { t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return 1e9;
  i = 1 / (d.y || 1e-9); a = (mn.y - o.y) * i; b = (mx.y - o.y) * i; if (a > b) { t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return 1e9;
  i = 1 / (d.z || 1e-9); a = (mn.z - o.z) * i; b = (mx.z - o.z) * i; if (a > b) { t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return 1e9;
  return t0;
}
function entRay(o, d, maxT, self, skip) {
  let t = maxT, hit = null;
  for (const u of ents) { if (u === self || !u.alive || (skip && skip.includes(u))) continue;
    tmpMin.set(u.pos.x - HW, u.pos.y, u.pos.z - HW); tmpMax.set(u.pos.x + HW, u.pos.y + H, u.pos.z + HW); const tu = rayBox(o, d, tmpMin, tmpMax); if (tu < t) { t = tu; hit = u; } }
  return { t, hit };
}
function bullet(e, o, d, dmg, range, m, color, r, life) {
  const h = entRay(o, d, ray(o, d, range), e), end = o.clone().addScaledVector(d, h.t);
  if (h.hit) damage(h.hit, dmg, e, d, dmg); if (m) beam(m, end, color, r, life); return { end, hit: h.hit };
}
function spread(d, s) { const r = new V3(-d.z, 0, d.x); if (r.lengthSq() < 1e-6) r.set(1, 0, 0); r.normalize(); const u = new V3().crossVectors(r, d); return d.clone().addScaledVector(r, crand() * s).addScaledVector(u, crand() * s).normalize(); }
function missile(kind, e, m, dir, speed, color, size) {
  const mesh = kind === 'plasma' ? new T.Mesh(unitSph, glow(color, 0.95)) : still(kind); if (kind === 'plasma') mesh.scale.setScalar(size); else mesh.rotation.order = 'YXZ';
  mesh.position.copy(m); scene.add(mesh); shots.push({ kind, mesh, pos: m.clone(), vel: dir.clone().multiplyScalar(speed), owner: e, life: kind === 'grenade' ? 2.5 : 10, trail: 0 });
}
function fire(e, o, d, muzzle) {
  if (e.cool > 0 || matchOver) return false;
  let w = e.weapon; if (w > 0 && e.ammo[w] <= 0) { e.weapon = w = 0; if (e === player) { showGun(); sfx('noammo'); } }
  e.cool = W[w].cd; if (w > 0) e.ammo[w]--; e.fireT = 0.25;
  const m = muzzle || o, aim = () => o.clone().addScaledVector(d, Math.min(ray(o, d, 90), 90)).sub(m).normalize();
  if (w !== 4 || e.sndT <= 0) { sfx(W[w].snd, o, w === 4 ? 0.5 : 1); if (w === 4) e.sndT = 0.25; }
  if (e.quadT > 0 && w !== 4) sfx('quadfire', o, 0.6);
  if (w === 0) { const r = bullet(e, o, spread(d, 200 / 8192), 7, 250, m, 0xffe9a0, 0.008, 0.07); burst(r.end, 0xffe9a0, r.hit ? 0.3 : 0.14, 0.1); }
  else if (w === 1) for (let i = 0; i < 11; i++) { const r = bullet(e, o, spread(d, 700 / 8192), 10, 250, i % 3 ? null : m, 0xffc880, 0.006, 0.06); burst(r.end, 0xffc880, 0.14, 0.1); }
  else if (w === 2) { const dir = aim(); dir.y += 0.2; dir.normalize(); missile('grenade', e, m, dir, 700 * S); }
  else if (w === 3) missile('rocket', e, m, aim(), 900 * S);
  else if (w === 4) { const r = bullet(e, o, d, 8, 768 * S, m, 0xbfe6ff, 0.02, 0.07); beam(m, r.end, 0x6aa8ff, 0.045, 0.07); if (r.hit) burst(r.end, 0xbfe6ff, 0.3, 0.1); }
  else if (w === 5) {
    const max = ray(o, d, 400), done = []; let end = o.clone().addScaledVector(d, max);
    for (let i = 0; i < 4; i++) { const h = entRay(o, d, max, e, done); if (!h.hit) break; done.push(h.hit); damage(h.hit, 100, e, d, 100); }
    beam(m, end, e.color, 0.03, 0.9); beam(m, end, 0xffffff, 0.01, 0.5); burst(end, e.color, 0.7, 0.35);
  } else missile('plasma', e, m, aim(), 2000 * S, 0x8fb4ff, 0.12);
  return true;
}
const tmpC = new V3();
function splash(p, owner, direct, dmg, radius, dir) {
  for (const u of ents) {
    if (!u.alive) continue; tmpC.set(u.pos.x, u.pos.y + H / 2, u.pos.z);
    if (u === direct) { damage(u, dmg, owner, dir, dmg); continue; }
    const dist = Math.max(0, tmpC.distanceTo(p) - HW); if (dist >= radius) continue;
    const pts = dmg * (1 - dist / radius); tmpC.y += 0.25; tmpC.sub(p).normalize(); damage(u, pts, owner, tmpC, pts);
  }
}
function updateShots(dt) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const r = shots[i], sp = r.vel.length(), len = sp * dt; r.life -= dt;
    if (r.kind === 'grenade') r.vel.y -= GRAV * dt;
    tmpD.copy(r.vel).multiplyScalar(1 / (sp || 1)); const wt = ray(r.pos, tmpD, len), h = entRay(r.pos, tmpD, wt, r.owner); let boom = r.life <= 0 || !!h.hit;
    if (!boom && wt < len) {
      if (r.kind === 'grenade') { r.pos.addScaledVector(tmpD, Math.max(0, wt - 0.02)); const dn = r.vel.x * TR2.nx + r.vel.y * TR2.ny + r.vel.z * TR2.nz; r.vel.x -= 2 * dn * TR2.nx; r.vel.y -= 2 * dn * TR2.ny; r.vel.z -= 2 * dn * TR2.nz; r.vel.multiplyScalar(0.65);
        if (TR2.ny > 0.2 && r.vel.length() < 40 * S) r.vel.set(0, 0, 0); else sfx('bounce', r.pos, 0.6); }
      else boom = true;
    } else if (!boom) r.pos.addScaledVector(tmpD, len);
    if (boom) {
      r.pos.addScaledVector(tmpD, Math.max(0, Math.min(h.t, len) - 0.03));
      if (r.kind === 'plasma') { splash(r.pos, r.owner, h.hit, h.hit ? 20 : 15, 20 * S + 0.3, tmpD.clone()); burst(r.pos, 0x8fb4ff, 0.6, 0.2); sfx('plasmahit', r.pos, 0.5); }
      else { splash(r.pos, r.owner, h.hit, 100, (r.kind === 'rocket' ? 120 : 150) * S, tmpD.clone()); burst(r.pos, 0xffa53d, 3.2, 0.45); burst(r.pos, 0xffffff, 1.4, 0.2); sfx('boom', r.pos); }
      scene.remove(r.mesh); shots.splice(i, 1); continue;
    }
    r.mesh.position.copy(r.pos);
    if (r.kind !== 'plasma') { if (sp > 0.1) { r.mesh.rotation.y = Math.atan2(-r.vel.z, r.vel.x); r.mesh.rotation.z = Math.asin(Math.max(-1, Math.min(1, r.vel.y / sp))); } r.trail -= dt; if (r.trail <= 0) { r.trail = 0.04; burst(r.pos, r.kind === 'rocket' ? 0xff8030 : 0x9a9a9a, 0.26, 0.35); } }
  }
}
function wants(e, it) {
  const d = it.def;
  if (d.kind === 'weapon') return !e.has[d.w] || e.ammo[d.w] < 200; if (d.kind === 'ammo') return e.ammo[d.w] < 200;
  if (d.kind === 'health') return e.health < d.max; if (d.kind === 'armor') return e.armor < 200; return true;
}
function take(e, it) {
  const d = it.def; let snd = d.snd;
  if (d.kind === 'weapon') { const had = e.has[d.w]; e.has[d.w] = true; e.ammo[d.w] = Math.min(200, e.ammo[d.w] + (had ? 5 : W[d.w].pick)); snd = 'weapon'; if (!had && e === player) { e.weapon = d.w; showGun(); } }
  else if (d.kind === 'ammo') { e.ammo[d.w] = Math.min(200, e.ammo[d.w] + d.n); snd = 'ammo'; }
  else if (d.kind === 'health') e.health = Math.min(d.max, e.health + d.n);
  else if (d.kind === 'armor') e.armor = Math.min(200, e.armor + d.n);
  else { e.quadT = 30; if (e === player) say('QUAD DAMAGE', '#7aa0ff'); }
  it.active = false; it.mesh.visible = false; it.t = d.t; sfx(snd, it.pos);
}

// ------------------------------------------------------------------ bots
const tmpEye = new V3(), tmpDir = new V3(), tmpAim = new V3();
function los(e, u) { tmpEye.set(e.pos.x, e.pos.y + EYE, e.pos.z); tmpDir.set(u.pos.x - tmpEye.x, u.pos.y + H / 2 - tmpEye.y, u.pos.z - tmpEye.z); const d = tmpDir.length(); tmpDir.multiplyScalar(1 / d); return ray(tmpEye, tmpDir, d) >= d - 0.01; }
function botWeapon(e, dist) {
  const ok = w => e.has[w] && e.ammo[w] > 0;
  if (ok(5) && dist > 10) return 5; if (ok(3) && dist > 4.5) return 3; if (ok(4) && dist < 21) return 4; if (ok(6)) return 6; if (ok(1) && dist < 12) return 1; if (ok(5)) return 5; return 0;
}
function thinkBot(e, dt) {
  const ai = e.ai; e.jump = false; e.wish.set(0, 0, 0);
  ai.scanT -= dt;
  if (ai.scanT <= 0) { ai.scanT = 0.2; let best = null, bd = 45; for (const u of ents) { if (u === e || !u.alive) continue; const d = u.pos.distanceTo(e.pos); if (d < bd && los(e, u)) { bd = d; best = u; } }
    if (best !== ai.target) { ai.target = best; ai.react = 0.35 + rand() * 0.4; } }
  if (ai.target && !ai.target.alive) ai.target = null;
  if (!ai.path.length && nav.ready) {
    let goal = -1; if (rand() < 0.75) { const av = items.filter(p => p.active && p.node >= 0 && wants(e, p) && (p.def.kind !== 'ammo' || e.has[p.def.w])); if (av.length) goal = av[(rand() * av.length) | 0].node; }
    if (goal < 0) goal = (rand() * nav.nodes.length) | 0;
    ai.path = findPath(nearestNode(e.pos), goal); ai.nodeT = 0; ai.trig = 0;
  }
  if (ai.path.length) {
    const step = ai.path[0], n = nav.nodes[step.n].p, tgt = step.via && !ai.trig ? step.via : n, dx = tgt.x - e.pos.x, dz = tgt.z - e.pos.z, d = Math.hypot(dx, dz);
    if (Math.hypot(n.x - e.pos.x, n.z - e.pos.z) < 0.9 && Math.abs(n.y - e.pos.y) < 1.3) { ai.path.shift(); ai.nodeT = 0; ai.trig = 0; }
    else if (d > 0.01 && (e.onGround || e.padT <= 0)) e.wish.set(dx / d, 0, dz / d);
    ai.nodeT += dt; if (ai.nodeT > 6) ai.path = [];
  }
  ai.stuckT += dt;
  if (ai.stuckT > 1) { ai.stuckT = 0; if (e.onGround && ai.last.distanceTo(e.pos) < 0.5) { e.jump = true; if (++ai.stuckN >= 2) { ai.path = []; ai.stuckN = 0; } } else ai.stuckN = 0; ai.last.copy(e.pos); }
  const t = ai.target;
  if (t) {
    const dist = t.pos.distanceTo(e.pos);
    if (e.onGround && dist < 30) {
      ai.strafeT -= dt; if (ai.strafeT <= 0) { ai.strafeT = 0.5 + rand(); ai.strafe = rand() < 0.5 ? -1 : 1; }
      const sx = -e.wish.z * ai.strafe, sz = e.wish.x * ai.strafe;
      ptrace(TR, e.pos.x + sx * 1.2, e.pos.y + 0.3, e.pos.z + sz * 1.2, e.pos.x + sx * 1.2, e.pos.y - 1.2, e.pos.z + sz * 1.2);
      if (TR.fraction < 1 && !TR.startsolid) { e.wish.x += sx * 0.7; e.wish.z += sz * 0.7; e.wish.normalize(); }
    }
    const w = e.weapon = botWeapon(e, dist);
    ai.errT -= dt; if (ai.errT <= 0) { ai.errT = 0.35; ai.err.set(rand() - rand(), (rand() - rand()) * 0.6, rand() - rand()).multiplyScalar(0.1); }
    tmpEye.set(e.pos.x, e.pos.y + EYE, e.pos.z); tmpAim.set(t.pos.x, t.pos.y + H * 0.55, t.pos.z);
    if (w === 3) { tmpAim.addScaledVector(t.vel, dist / (900 * S)); tmpAim.y = t.pos.y + 0.3 + (t.onGround ? 0 : 0.6); } else if (w === 6) tmpAim.addScaledVector(t.vel, dist / (2000 * S));
    tmpDir.copy(tmpAim).sub(tmpEye).normalize().add(ai.err).normalize();
    e.yaw = Math.atan2(-tmpDir.x, -tmpDir.z);
    ai.react -= dt;
    if (ai.react <= 0) { ai.burstT -= dt; if (ai.burstT < -0.5) ai.burstT = 0.4 + rand() * 0.5;
      if ((w !== 0 && w !== 4 && w !== 6) || ai.burstT > 0) fire(e, tmpEye.clone().addScaledVector(tmpDir, 0.5), tmpDir.clone()); }
  } else if (e.wish.lengthSq() > 0.01) { let dy = Math.atan2(-e.wish.x, -e.wish.z) - e.yaw; while (dy > Math.PI) dy -= 6.283; while (dy < -Math.PI) dy += 6.283; e.yaw += dy * Math.min(1, dt * 8); }
}
function showBot(e, dt) {
  const m = e.model;
  if (e.alive) { m.root.position.copy(e.pos); m.root.rotation.y = e.yaw; m.play(e.onGround ? (Math.hypot(e.vel.x, e.vel.z) > 1 ? 'run' : 'idle') : 'jump', e.fireT > 0 ? m.fireAnim : 'stand');
    if (e.shown !== e.weapon) { for (let i = 0; i < e.guns.length; i++) e.guns[i].visible = i === e.weapon; e.shown = e.weapon; } }
  if (m.root.visible) m.update(dt);
}

// ------------------------------------------------------------------ your hands, the gun, the HUD
const gun = new T.Group(), gunHold = new T.Group(); gunHold.rotation.y = Math.PI / 2; gun.add(gunHold);
const viewGuns = W.map(w => {
  const g = still(w.key), t = tagOf(g, 'tag_flash', 0), bb = new T.Box3().setFromObject(g), k = Math.min(1, 0.62 / Math.max(0.1, bb.max.x - bb.min.x));
  g.scale.setScalar(k); g.position.set(-0.12 - bb.min.x * k, -(bb.min.y + bb.max.y) / 2 * k, -(bb.min.z + bb.max.z) / 2 * k); g.visible = false;
  g.userData.flash = (t ? new V3().setFromMatrixPosition(t) : new V3(bb.max.x, 0, 0)).multiplyScalar(k).add(g.position); gunHold.add(g); return g;
});
const laser = new T.Mesh(new T.CylinderGeometry(0.0025, 0.0025, 25, 4).rotateX(Math.PI / 2), glow(0x62e6ff, 0.35)); laser.position.set(0, 0.06, -12.9); gun.add(laser);
gun.visible = false;
function showGun() { for (let i = 0; i < viewGuns.length; i++) viewGuns[i].visible = i === player.weapon; laser.material.color.setHex(W[player.weapon].color); }
const ctrls = [0, 1].map(i => {
  const c = renderer.xr.getController(i); rig.add(c);
  const hand = new T.Mesh(new T.BoxGeometry(0.04, 0.04, 0.1), new T.MeshBasicMaterial({ color: 0x62e6ff })); c.add(hand); c.userData.marker = hand;
  c.addEventListener('connected', ev => { c.userData.hand = ev.data.handedness; placeGun(); }); c.addEventListener('disconnected', () => { c.userData.hand = null; placeGun(); });
  return c;
});
function placeGun() {
  if (inVR) { const c = ctrls.find(c => c.userData.hand === 'right') || ctrls.find(c => c.userData.hand) || ctrls[0]; c.add(gun); gun.position.set(0, -0.03, 0.05); for (const k of ctrls) k.userData.marker.visible = k !== c; }
  else { camera.add(gun); gun.position.set(0.2, -0.22, -0.42); }
  laser.visible = inVR;
}
placeGun();
const HUD_FONT = '"Trebuchet MS",system-ui,sans-serif';
const hudCanvas = document.createElement('canvas'); hudCanvas.width = 1024; hudCanvas.height = 512;
const hg = hudCanvas.getContext('2d'), hudTex = new T.CanvasTexture(hudCanvas); hudTex.colorSpace = T.SRGBColorSpace;
const hud = new T.Mesh(new T.PlaneGeometry(1.4, 0.7), new T.MeshBasicMaterial({ map: hudTex, transparent: true, depthTest: false, depthWrite: false }));
hud.position.set(0, 0, -1.4); hud.renderOrder = 999; hud.visible = false; camera.add(hud);
let hudKey = '';
function fitHud() { if (inVR) { hud.scale.setScalar(1); return; } const hh = 2 * 1.4 * Math.tan(camera.fov * Math.PI / 360); hud.scale.setScalar(Math.min(hh / 0.7, hh * camera.aspect / 1.4) * 0.97); }
const hex = c => '#' + c.toString(16).padStart(6, '0');
function drawHud() {
  const e = player, sb = ents.filter(u => u.isBot || started).sort((a, b) => b.score - a.score), hq = Math.ceil(hurt * 4);
  const key = [e.alive, Math.ceil(e.health), Math.ceil(e.armor), e.weapon, e.ammo.join(), e.has.join(), Math.ceil(e.quadT), hq, hitMark > 0, big, inVR, feed.map(f => f.text).join('|'), sb.map(s => s.name + s.score).join()].join('/');
  if (key === hudKey) return; hudKey = key;
  const g = hg; g.clearRect(0, 0, 1024, 512); g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = 6; g.textBaseline = 'alphabetic';
  if (hq) { g.shadowBlur = 0; g.strokeStyle = `rgba(255,40,70,${hq * 0.2})`; g.lineWidth = 46; g.strokeRect(0, 0, 1024, 512); g.shadowBlur = 6; }
  g.font = '600 13px ' + HUD_FONT; g.fillStyle = '#b3abd2'; g.textAlign = 'left'; g.fillText('FIRST TO ' + FRAGLIMIT, 24, 30);
  g.font = '600 21px ' + HUD_FONT;
  sb.forEach((s, i) => { g.fillStyle = s.css; g.textAlign = 'left'; g.fillText(s.name, 24, 58 + i * 25); g.textAlign = 'right'; g.fillText(String(s.score), 170, 58 + i * 25); });
  g.textAlign = 'right'; g.font = '500 18px ' + HUD_FONT; feed.forEach((f, i) => { g.fillStyle = f.css; g.fillText(f.text, 1000, 34 + i * 24); });
  g.textAlign = 'left'; g.font = '600 13px ' + HUD_FONT; g.fillStyle = '#b3abd2'; g.fillText('HEALTH', 24, 432); g.fillText('ARMOR', 190, 432);
  g.font = '700 60px ' + HUD_FONT; const hp = Math.max(0, Math.ceil(e.health));
  g.fillStyle = hp > 50 ? '#f1ecff' : hp > 25 ? '#ffa53d' : '#ff4a66'; g.fillText(String(hp), 22, 488); g.fillStyle = '#ffd24a'; g.fillText(String(Math.ceil(e.armor)), 188, 488);
  const w = W[e.weapon]; g.textAlign = 'right'; g.font = '600 13px ' + HUD_FONT; g.fillStyle = '#b3abd2'; g.fillText(w.name, 1000, 432);
  g.font = '700 60px ' + HUD_FONT; g.fillStyle = hex(w.color); g.fillText(e.weapon === 0 ? '∞' : String(e.ammo[e.weapon]), 1000, 488);
  g.font = '600 14px ' + HUD_FONT; g.textAlign = 'center'; let x = 512 - (e.has.filter(Boolean).length - 1) * 42;
  W.forEach((ww, i) => { if (!e.has[i]) return; g.fillStyle = i === e.weapon ? hex(ww.color) : '#8d86ad'; g.fillText((i + 1) + ' ' + ww.name.slice(0, 4), x, 470); g.fillText(i ? String(e.ammo[i]) : '∞', x, 490); x += 84; });
  if (e.quadT > 0) { g.font = '700 22px ' + HUD_FONT; g.fillStyle = '#7aa0ff'; g.fillText('QUAD ' + Math.ceil(e.quadT), 512, 430); }
  if (!inVR && e.alive) { g.shadowBlur = 3; g.strokeStyle = hitMark > 0 ? '#ff4a66' : '#f1ecff'; g.lineWidth = 2; g.beginPath();
    g.moveTo(498, 256); g.lineTo(507, 256); g.moveTo(517, 256); g.lineTo(526, 256); g.moveTo(512, 242); g.lineTo(512, 251); g.moveTo(512, 261); g.lineTo(512, 270); g.stroke(); }
  if (big) { g.shadowBlur = 10; g.textAlign = 'center'; g.font = '700 46px ' + HUD_FONT; g.fillStyle = matchOver ? '#ffa53d' : '#ff4a66'; g.fillText(big, 512, 190); }
  hudTex.needsUpdate = true;
}

// ------------------------------------------------------------------ input
const keys = {}; let mouseDown = false, locked = false, paused = false, snapReady = true, swapReady = true, rightPad = null, xrNote = '';
function nextWeapon(dir) { const e = player; for (let i = 1; i <= W.length; i++) { const w = (e.weapon + dir * i + W.length * 2) % W.length; if (e.has[w] && (w === 0 || e.ammo[w] > 0)) { e.weapon = w; showGun(); sfx('change', null, 0.5); return; } } }
function setWeapon(w) { if (player.has[w] && (w === 0 || player.ammo[w] > 0) && w !== player.weapon) { player.weapon = w; showGun(); sfx('change', null, 0.5); } }
function pulseHaptic(s, ms) { try { const h = rightPad && rightPad.hapticActuators && rightPad.hapticActuators[0]; if (h && h.pulse) h.pulse(s, ms); } catch (e) { /* no rumble on this controller */ } }
window.addEventListener('keydown', e => {
  keys[e.code] = true; if (!started || paused) return;
  if (e.code === 'Space') e.preventDefault();
  const m = /^Digit([1-7])$/.exec(e.code); if (m) setWeapon(+m[1] - 1); if (e.code === 'KeyQ') nextWeapon(1);
  if (e.code === 'Escape' && !locked && !inVR) pause();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouseDown = false; });
renderer.domElement.addEventListener('mousedown', e => { if (e.button === 0) mouseDown = true; });
window.addEventListener('mouseup', e => { if (e.button === 0) mouseDown = false; });
window.addEventListener('mousemove', e => { if (!started || paused || inVR || !(locked || mouseDown)) return; player.yaw -= e.movementX * 0.0022; player.pitch = Math.max(-1.5, Math.min(1.5, player.pitch - e.movementY * 0.0022)); });
window.addEventListener('wheel', e => { if (started && !paused) nextWeapon(e.deltaY > 0 ? 1 : -1); }, { passive: true });
document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === renderer.domElement; if (was && !locked && started && !inVR) pause(); });
function pause() { paused = true; mouseDown = false; menu.hidden = false; $('btnDesk').textContent = 'Resume'; $('blurb').textContent = 'Paused. The round is waiting for you.'; }
function begin() {
  if (ac) ac.resume(); menu.hidden = true; paused = false; hud.visible = true; gun.visible = true; placeGun(); fitHud(); hudKey = '';
  if (!started) { started = true; player.respawnT = 0; if (inVR) camera.position.set(0, 0, 0); sfx('fight', null, 0.8); }
}
$('btnDesk').addEventListener('click', () => { if (inVR || !ready) return; begin(); camera.position.set(0, EYE, 0); try { const p = renderer.domElement.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* the mouse still aims while held */ } });
const xrOK = navigator.xr && navigator.xr.isSessionSupported ? navigator.xr.isSessionSupported('immersive-vr').catch(() => false) : Promise.resolve(false);
xrOK.then(ok => { if (!ok) { $('btnVR').disabled = true; xrNote = 'No VR headset found in this browser. Open this page in a headset browser to play in VR.'; if (ready) $('note').textContent = xrNote; } });
$('btnVR').addEventListener('click', async () => {
  if (!ready) return;
  try {
    const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] });
    if (document.pointerLockElement) document.exitPointerLock();
    await renderer.xr.setSession(session); inVR = true; camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0); begin();
    session.addEventListener('end', () => { inVR = false; rightPad = null; camera.position.set(0, EYE, 0); placeGun(); onResize(); if (started) pause(); });
  } catch (err) { $('note').textContent = 'Could not start VR: ' + (err && err.message ? err.message : err); }
});
function onResize() { if (renderer.xr.isPresenting) return; camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); fitHud(); }
window.addEventListener('resize', onResize);
for (const m of INDEX.maps) { const b = document.createElement('button'); b.textContent = m.name; b.dataset.map = m.id; b.setAttribute('aria-pressed', 'false'); b.addEventListener('click', () => { if (ready && m.id !== mapId) pickMap(m.id); }); $('maps').appendChild(b); }
function pickMap(id) { for (const b of $('maps').children) b.setAttribute('aria-pressed', String(b.dataset.map === id)); return loadMap(id); }

const IN = { mx: 0, my: 0, fire: false, jump: false }, dz = v => Math.abs(v) < 0.15 ? 0 : v;
function readInput() {
  IN.mx = IN.my = 0; IN.fire = IN.jump = false;
  if (!inVR) { IN.mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0); IN.my = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0); IN.fire = mouseDown; IN.jump = !!keys.Space; return; }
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
    camera.getWorldDirection(fwd); fwd.y = 0; if (fwd.lengthSq() < 1e-4) fwd.set(-Math.sin(e.yaw), 0, -Math.cos(e.yaw)); fwd.normalize();
    e.wish.set(fwd.x * IN.my - fwd.z * IN.mx, 0, fwd.z * IN.my + fwd.x * IN.mx); e.jump = IN.jump;
    pmove(e, dt);
    viewY = Math.abs(e.pos.y - viewY) > 1 || !e.onGround ? e.pos.y : viewY + (e.pos.y - viewY) * Math.min(1, dt * 18);
  }
  rig.position.set(e.pos.x, viewY, e.pos.z); rig.rotation.y = e.yaw; if (!inVR) camera.rotation.set(e.pitch, 0, 0);
  rig.updateMatrixWorld(true); listener.copy(e.pos).y += EYE; earR.set(1, 0, 0).transformDirection(camera.matrixWorld);
  if (e.alive && IN.fire) {
    pMuzzle.copy(viewGuns[e.weapon].userData.flash); gunHold.localToWorld(pMuzzle);
    if (inVR) { pDir.set(0, 0, -1).transformDirection(gun.matrixWorld); pOrigin.copy(pMuzzle).addScaledVector(pDir, -0.3); } else { camera.getWorldPosition(pOrigin); camera.getWorldDirection(pDir); }
    if (fire(e, pOrigin.clone(), pDir.clone(), pMuzzle.clone())) pulseHaptic(e.weapon === 0 || e.weapon === 4 || e.weapon === 6 ? 0.3 : 0.9, e.weapon === 0 || e.weapon === 4 || e.weapon === 6 ? 30 : 90);
  }
}
let time = 0;
function update(dt) {
  time += dt; if (!ready) return;
  if (matchOver) { overT -= dt; if (overT <= 0) resetMatch(); }
  for (const e of ents) {
    e.cool = Math.max(0, e.cool - dt); e.padT -= dt; e.hurtT -= dt; e.sndT -= dt; e.fireT -= dt;
    if (!e.alive) { e.respawnT -= dt; if (e.respawnT <= 0 && !matchOver) spawn(e); continue; }
    if (e.quadT > 0) e.quadT -= dt;
    e.decayT += dt; if (e.decayT >= 1) { e.decayT = 0; if (e.health > 100) e.health--; if (e.armor > 100) e.armor--; }
    if (e.isBot) { thinkBot(e, dt); pmove(e, dt); }
  }
  if (started) updatePlayer(dt);
  else { const s = spawns[0], a = time * 0.15; rig.position.set(s.pos.x, s.pos.y, s.pos.z); rig.rotation.y = a; camera.position.set(0, EYE + 0.4, 0); camera.rotation.set(-0.05, 0, 0); listener.copy(s.pos); }
  for (const e of ents) {
    if (e.alive) { const r = touch(e, true); if (r && e.ai) e.ai.trig = 1; if (!e.alive) continue;
      for (const p of items) if (p.active && Math.abs(e.pos.y + 0.5 - p.pos.y) < 1.3 && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 1.0 && wants(e, p)) take(e, p); }
  }
  for (const e of ents) if (e.isBot) showBot(e, dt);
  updateShots(dt); updateFx(dt);
  for (const p of items) { if (!p.active) { p.t -= dt; if (p.t <= 0) { p.active = true; p.mesh.visible = true; sfx('respawn', p.pos, 0.5); } } p.mesh.rotation.y = time * 1.6; p.mesh.position.y = p.pos.y + 0.55 + Math.sin(time * 2.2 + p.pos.x) * 0.08; }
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
window.__ionfall = { navDump() { const r = v => [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)]; return { p: nav.nodes.map(n => r(n.p)), adj: nav.nodes.map(n => n.adj), via: nav.nodes.map(n => n.via.map(v => v ? r(v) : 0)) }; }, calm() { hurt = hitMark = 0; feed.length = 0; hudKey = ''; drawHud(); }, ents, player, items, shots, pushes, teles, spawns, nav, W, FRAGLIMIT, THREE, renderer, scene, camera, rig, pickMap, simulate(sec) { for (let t = 0; t < sec; t += 1 / 60) update(1 / 60); },
  get world() { return world; }, get map() { return mapId; }, get ready() { return ready; }, get started() { return started; }, get inVR() { return inVR; }, get over() { return matchOver; } };
const first = INDEX.maps.find(m => m.id === Q.get('map')) || INDEX.maps[0];
pickMap(first.id);
