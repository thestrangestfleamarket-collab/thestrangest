// WAR TABLE: a 1995 real-time strategy game as a battlefield on a table, in a Quest's passthrough or VR or on a screen; this file is the page: the player's own game data, the loop, the pointers (a mouse, or a controller's ray), the build panel's presses, the campaign
import * as THREE from 'three';
import { Engine, INPUT, SIDEBAR, STRUCTURE, UNIT, TYPE, CELL } from './engine.js';
import { collectGameData, missingFiles } from './gamedata.js';
import { Table } from './table.js';
import { Panel, Banner } from './hud.js';
import { Sound } from './audio.js';

const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search);
const ASSETS = Q.get('assets') || '/war-assets/', TICK = 1000 / 15;
const LAST = { GDI: 15, NOD: 13 };

/* ---------------------------------------------------------------- the player's game data, kept in this browser */

const idb = (mode, fn) => new Promise((res, rej) => {
  const open = indexedDB.open('war-table', 1);
  open.onupgradeneeded = () => { open.result.createObjectStore('files'); open.result.createObjectStore('saves'); };
  open.onerror = () => rej(open.error);
  open.onsuccess = () => {
    const db = open.result, tx = db.transaction(['files', 'saves'], mode), out = fn(tx);
    tx.oncomplete = () => { db.close(); res(out && 'result' in out ? out.result : out); };
    tx.onerror = tx.onabort = () => { db.close(); rej(tx.error); };
  };
});

async function storedFiles() {
  const keys = await idb('readonly', (tx) => tx.objectStore('files').getAllKeys()).catch(() => []);
  if (!keys.length || missingFiles(new Map(keys.map((k) => [k, 0]))).length) return null;
  const files = new Map();
  for (const k of keys) files.set(k, new Uint8Array(await (await idb('readonly', (tx) => tx.objectStore('files').get(k))).arrayBuffer()));
  return files;
}

// a folder of the files beside the page, for whoever runs their own copy of the site (and the check): never on the website itself
async function hostedFiles() {
  const base = Q.get('data');
  if (!base) return null;
  const list = await fetch(base + 'manifest.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!list) return null;
  const files = new Map();
  for (const f of list.files) files.set(f.path, new Uint8Array(await (await fetch(base + f.path)).arrayBuffer()));
  return files;
}

// the freeware disc, read in parts through the website from the Internet Archive: only the files the game needs, never its music
async function fetchedFiles() {
  const DISC = Q.get('disc') || '/war/disc', PART = 4 << 20;
  let got = 0;
  const read = async (o, n) => {
    const out = new Uint8Array(n);
    for (let at = 0; at < n; at += PART) {
      const len = Math.min(PART, n - at);
      let r = null;
      for (let tries = 0; tries < 3 && !(r && r.status === 206); tries++) r = await fetch(DISC, { headers: { range: `bytes=${o + at}-${o + at + len - 1}` } }).catch(() => null);
      if (!r || r.status !== 206) throw new Error('the game data could not be fetched');
      out.set(new Uint8Array(await r.arrayBuffer()).subarray(0, len), at);
      got += len; status(`Getting the game: ${(got / 1048576).toFixed(0)} MB`);
    }
    return out;
  };
  status('Getting the game…');
  return keep(await collectGameData([{ name: 'GDI95.ISO', size: 0, read }], () => {}, ['SCORES.MIX']), 'The game data came incomplete.');
}

async function importFiles(list) {
  const sources = [...list].map((f) => ({ name: f.name, path: f.webkitRelativePath || f.name, size: f.size, read: async (o, n) => new Uint8Array(await f.slice(o, o + n).arrayBuffer()) }));
  if (!sources.length) return null;
  status('Reading…');
  return keep(await collectGameData(sources, status), 'Not enough to play.');
}

async function keep(files, why) {
  const missing = missingFiles(files);
  if (missing.length) { status(`${why} Still missing: ${missing.join(', ')}.`, true); return null; }
  await idb('readwrite', (tx) => { const s = tx.objectStore('files'); s.clear(); for (const [k, v] of files) s.put(new Blob([v]), k); }).catch(() => {});
  navigator.storage?.persist?.().catch(() => {});
  return files;
}

function status(text, bad = false) { const s = $('status'); if (s) { s.textContent = text; s.className = bad ? 'bad' : ''; } }

/* ---------------------------------------------------------------- the scene */

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight); renderer.setClearColor(0x05080a, 1);
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(0.5);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.02, 60); scene.add(camera);
addEventListener('resize', () => { if (renderer.xr.isPresenting) return; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// one sun, low enough to throw long shadows across the table, and the sky's fill
const sun = new THREE.DirectionalLight(0xfff1dc, 3.2), sky = new THREE.HemisphereLight(0xbfd4ff, 0x4a4234, 1.1);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.004;
scene.add(sun, sun.target, sky);
function light(dt) {
  const t = G.table, p = t.group.position, c = sun.shadow.camera, r = Math.hypot(t.width, t.depth) / 2 + 0.1;
  const w = t.weather.tick(G.paused || G.state !== 'play' ? 0 : dt);
  sun.color.copy(w.sun); sun.intensity = w.power; sky.intensity = w.fill;
  sun.target.position.copy(p); sun.position.copy(w.dir).applyAxisAngle(_up, t.group.rotation.y).multiplyScalar(2.2).add(p);
  if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.near = 0.5; c.far = 4.5; c.updateProjectionMatrix(); }
  // what is heard follows what falls
  const n = t.weather.now, S = G.sound;
  S.loop(ASSETS, 'rain', n.rain * 0.5); S.loop(ASSETS, 'wind', 0.08 + n.wind * 0.25); S.loop(ASSETS, 'birds', Math.max(0, 0.25 - n.rain - n.cloud * 0.15 - n.snow));
  if (t.weather.thunder) setTimeout(() => S.once(ASSETS, 'thunder', 0.9), 400 + Math.random() * 900);
  if (!G.ar) renderer.setClearColor(_sky.setRGB(0.02, 0.03, 0.04).lerp(_grey, n.cloud * 0.12 + n.mist * 0.2 + w.flash * 0.5), 1);
}
const _up = new THREE.Vector3(0, 1, 0), _sky = new THREE.Color(), _grey = new THREE.Color(0.5, 0.55, 0.6);

// the room you stand in when not in passthrough: a dark floor with a grid, nothing else
const room = new THREE.Group(); scene.add(room);
{
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24, 48, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: 'precision highp float; varying vec3 w; void main(){ vec2 a = abs(fract(w.xz - 0.5) - 0.5) / fwidth(w.xz); float l = 1.0 - min(min(a.x, a.y) * 0.7, 1.0); float d = length(w.xz); if (d > 12.0) discard; gl_FragColor = vec4(mix(vec3(0.02, 0.03, 0.026), vec3(0.14, 0.38, 0.22), l * 0.5) * (1.0 - smoothstep(1.5, 11.0, d)), 1.0); }',
  }));
  room.add(floor);
}

const G = {
  engine: null, table: null, panel: null, banner: null, sound: null,
  state: 'lobby', faction: 'GDI', scenario: 1, acc: 0, last: 0, paused: false, over: false,
  mode: '', placing: null, sidebar: null, ar: false, speed: +Q.get('fast') || 1,
  pointers: [], eye: new THREE.Vector3(), icons: new Map(),
};
window.__war = G;

function icon(asset) {
  if (G.icons.has(asset)) return G.icons.get(asset);
  const e = G.engine, s = e.shape(asset + 'ICNH', 0, true) || e.shape(asset + 'ICON', 0, false) || e.shape(asset + 'ICON', 0, true);
  let c = null;
  if (s) {
    c = document.createElement('canvas'); c.width = s.w; c.height = s.h;
    const img = new ImageData(s.w, s.h), pal = G.table.palette;
    for (let i = 0; i < s.w * s.h; i++) { const k = s.pixels[i] * 3; img.data.set([pal[k], pal[k + 1], pal[k + 2], 255], i * 4); }
    c.getContext('2d').putImageData(img, 0, 0);
  }
  G.icons.set(asset, c);
  return c;
}

function layout() {
  const t = G.table;
  G.panel.mesh.position.set(t.width / 2 + 0.26, 0.3, 0); G.panel.mesh.rotation.set(-0.3, -0.45, 0, 'YXZ');
  G.banner.mesh.position.set(0, 0.42, -t.depth / 2 - 0.12); G.banner.mesh.rotation.set(-0.15, 0, 0);
}

// puts the table in front of where you look, at a height to stand over
function recenter() {
  const cam = renderer.xr.isPresenting ? renderer.xr.getCamera() : camera, p = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld);
  const d = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld); d.y = 0; d.normalize();
  const t = G.table.group;
  t.position.set(p.x + d.x * 0.85, Math.max(0.55, Math.min(1.0, p.y - 0.75)), p.z + d.z * 0.85);
  t.rotation.set(0, Math.atan2(-d.x, -d.z), 0);
}

/* ---------------------------------------------------------------- missions */

function progress() { try { return JSON.parse(localStorage.getItem('warTable') || '{}'); } catch (e) { return {}; } }
function remember(faction, scenario) { const p = progress(); p[faction] = Math.max(p[faction] || 1, scenario); try { localStorage.setItem('warTable', JSON.stringify(p)); } catch (e) {} }

function startMission(faction, scenario) {
  const e = G.engine;
  let ok = false;
  // a mission can have several maps (A to D) reached from the east or the west; take the first that exists
  for (const direction of [0, 1]) { for (const variation of [0, 1, 2, 3]) { if ((ok = e.start({ scenario, faction, variation, direction }))) break; } if (ok) break; }
  if (!ok) { G.banner.say(`${faction} mission ${scenario} is not in your game data`, 0, '#ef6a5b'); return false; }
  G.faction = faction; G.scenario = scenario; G.over = false; G.paused = false; G.mode = ''; G.placing = null; G.acc = 0;
  G.icons.clear();
  G.table.reset(); G.table.tick();
  G.table.weather.begin(scenario + (faction === 'NOD' ? 3 : 0), G.table.map.theater);
  if (Q.has('weather')) G.table.weather.set(Q.get('weather').toUpperCase(), true);
  if (Q.has('hour')) G.table.weather.hour = +Q.get('hour');
  G.panel.menu = null; G.panel.scroll = [0, 0];
  const home = G.table.objects.find((o) => o.owner >= 0 && o.selectable && G.table.seen(o.cellX, o.cellY));
  G.state = 'play';
  const brief = e.briefing();
  G.banner.say(`${faction} · MISSION ${scenario}${brief ? '\n' + brief : ''}`, brief ? 14 : 4);
  return true;
}

function finish(won) {
  G.over = true;
  if (won) remember(G.faction, G.scenario + 1);
  const more = won && G.scenario < LAST[G.faction];
  G.banner.say(won ? 'MISSION ACCOMPLISHED' : 'MISSION FAILED', 0, won ? '#7ddc6a' : '#ef6a5b');
  G.panel.menu = { title: won ? 'VICTORY' : 'DEFEAT', items: [more ? { label: 'NEXT MISSION', id: 'next' } : null, { label: 'PLAY IT AGAIN', id: 'restart' }, { label: 'CHOOSE A MISSION', id: 'missions' }].filter(Boolean) };
}

function missionMenu() {
  const p = progress(), items = [];
  for (const f of ['GDI', 'NOD']) { const n = Math.min(p[f] || 1, LAST[f]); items.push({ label: `${f} · NEW CAMPAIGN`, id: `go:${f}:1` }); if (n > 1) items.push({ label: `${f} · MISSION ${n}`, id: `go:${f}:${n}` }); }
  G.panel.menu = { title: 'CHOOSE A SIDE', items };
}

async function saveGame() {
  if (!G.engine.save('slot1')) return G.banner.say('Could not save', 3, '#ef6a5b');
  const bytes = G.engine.m.FS.readFile('/save/slot1');
  await idb('readwrite', (tx) => tx.objectStore('saves').put({ bytes, faction: G.faction, scenario: G.scenario }, 'slot1')).catch(() => {});
  G.banner.say('SAVED', 2);
}
async function loadGame() {
  const s = await idb('readonly', (tx) => tx.objectStore('saves').get('slot1')).catch(() => null);
  if (!s) return G.banner.say('Nothing saved yet', 3);
  G.engine.m.FS.writeFile('/save/slot1', s.bytes);
  if (!G.engine.load('slot1')) return G.banner.say('Could not load', 3, '#ef6a5b');
  G.faction = s.faction; G.scenario = s.scenario; G.over = false; G.paused = false; G.panel.menu = null; G.icons.clear();
  G.table.reset(); G.table.tick(); G.state = 'play'; G.banner.say('LOADED', 2);
}

function press(id, entry) {
  const e = G.engine;
  G.sound.wake();
  if (id === 'build') {
    if (entry.completed && (entry.type === TYPE.BUILDING || entry.type === 15)) { e.sidebarRequest(SIDEBAR.START_PLACEMENT, entry); G.placing = entry; G.mode = ''; }
    else if (entry.completed) { /* a finished unit drives out by itself */ }
    else if (entry.onHold) e.sidebarRequest(SIDEBAR.START, entry);
    else if (entry.constructing) e.sidebarRequest(SIDEBAR.HOLD, entry);
    else if (!entry.busy) e.sidebarRequest(SIDEBAR.START, entry);
  } else if (id === 'repair' || id === 'sell') { G.mode = G.mode === id ? '' : id; cancelPlacing(); }
  else if (id === 'stop') e.unit(UNIT.STOP);
  else if (id === 'guard') e.unit(UNIT.GUARD);
  else if (id === 'scatter') e.unit(UNIT.SCATTER);
  else if (id === 'menu') { G.paused = true; G.panel.menu = { title: 'PAUSED', items: [{ label: 'RESUME', id: 'resume' }, { label: 'SAVE', id: 'save' }, { label: 'LOAD', id: 'load' }, { label: 'RESTART MISSION', id: 'restart' }, { label: 'CHOOSE A MISSION', id: 'missions' }, { label: G.sound.on ? 'SOUND: ON' : 'SOUND: OFF', id: 'sound' }] }; }
  else if (id === 'menu:resume') { G.paused = false; G.panel.menu = null; }
  else if (id === 'menu:save') saveGame();
  else if (id === 'menu:load') loadGame();
  else if (id === 'menu:restart') startMission(G.faction, G.scenario);
  else if (id === 'menu:next') startMission(G.faction, G.scenario + 1);
  else if (id === 'menu:missions') missionMenu();
  else if (id === 'menu:sound') { G.sound.on = !G.sound.on; press('menu'); }
  else if (id.startsWith('menu:go:')) { const [, , f, n] = id.split(':'); startMission(f, +n); }
  G.panel.last = '';
}

function cancelPlacing() { if (G.placing) { G.engine.sidebarRequest(SIDEBAR.CANCEL_PLACE, G.placing); G.placing = null; } }

/* ---------------------------------------------------------------- pointers: a mouse, or each controller */

const ray = new THREE.Raycaster();
function makePointer() { return { origin: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1), live: false, hit: null, onPanel: null, down: [null, null], length: 2 }; }

function aim(p) {
  p.hit = null; p.onPanel = null; p.length = 2;
  if (!p.live || G.state === 'lobby') return;
  ray.set(p.origin, p.dir);
  const h = ray.intersectObject(G.panel.mesh, false)[0];
  if (h && h.uv) { p.onPanel = h.uv.clone(); p.length = h.distance; return; }
  const m = G.table.pick(ray.ray);
  if (m) { p.hit = { x: m.x, y: m.y }; p.length = m.z; }
}

function buildingAt(x, y) {
  let best = null;
  for (const o of G.table.objects) { if (o.type !== TYPE.BUILDING || o.baseId) continue; const l = o.flags & 0x20 ? o.x - o.w / 2 : o.x, u = o.flags & 0x20 ? o.y - o.h / 2 : o.y; if (x >= l && y >= u && x <= l + o.w && y <= u + o.h) best = o; }
  return best;
}

function down(p, button) {
  G.sound.wake();
  aim(p);
  if (button === 0 && p.onPanel) { G.panel.press(p.onPanel); return; }
  if (!p.hit) return;
  p.down[button] = { x: p.hit.x, y: p.hit.y, cx: G.table.center.x, cy: G.table.center.y, moved: false, at: performance.now() };
}

function up(p, button) {
  const d = p.down[button];
  p.down[button] = null;
  if (!d || G.state !== 'play' || G.over) return;
  const e = G.engine, at = p.hit || d;
  if (button === 0) {
    if (G.placing) { if (G.placeOk) { e.place(G.placing, Math.floor(at.x / CELL), Math.floor(at.y / CELL)); G.placing = null; } return; }
    if (G.mode) { const b = buildingAt(at.x, at.y); if (b) e.structure(G.mode === 'sell' ? STRUCTURE.SELL : STRUCTURE.REPAIR, b.id); return; }
    if (d.moved) e.input(INPUT.AREA, Math.min(d.x, at.x), Math.min(d.y, at.y), Math.max(d.x, at.x), Math.max(d.y, at.y));
    else e.input(INPUT.LEFT, at.x, at.y);
  } else if (!d.moved) {
    if (G.placing) cancelPlacing(); else if (G.mode) G.mode = ''; else e.input(INPUT.RIGHT, at.x, at.y);
  }
}

function drag(p) {
  const t = G.table, a = p.down[0], b = p.down[1];
  if (a && p.hit && (Math.abs(p.hit.x - a.x) > 5 || Math.abs(p.hit.y - a.y) > 5)) a.moved = true;
  if (b && p.hit) {
    // the grabbed spot of the map stays under the ray
    const dx = p.hit.x - b.x, dy = p.hit.y - b.y;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) b.moved = true;
    if (b.moved) { t.center.x -= dx; t.center.y -= dy; t.place(); }
  }
}

function marks() {
  const t = G.table; t.marks = []; t.fills = [];
  for (const p of G.pointers) {
    const a = p.down[0];
    if (a && a.moved && p.hit && !G.placing && !G.mode) {
      const x0 = a.x, y0 = a.y, x1 = p.hit.x, y1 = p.hit.y;
      t.marks.push({ color: [1, 1, 1], points: [[x0, y0], [x1, y0], [x1, y0], [x1, y1], [x1, y1], [x0, y1], [x0, y1], [x0, y0]] });
    }
    if (p.hit) {
      const x = p.hit.x, y = p.hit.y, r = 4, c = G.mode === 'sell' ? [1, 0.8, 0.2] : G.mode === 'repair' ? [0.4, 0.8, 1] : [0.6, 1, 0.55];
      t.marks.push({ color: c, points: [[x - r, y], [x + r, y], [x, y - r], [x, y + r]] });
    }
  }
  const p = G.pointers.find((q) => q.hit);
  if (G.placing && p) {
    const ok = G.engine.placement(), cx = Math.floor(p.hit.x / CELL), cy = Math.floor(p.hit.y / CELL), sw = t.map.w + 2;
    const cells = [], at = (x, y) => (ok && x >= -1 && y >= -1 && x <= t.map.w && y <= t.map.h ? ok[(y + 1) * sw + x + 1] : 0), near = !!(at(cx, cy) & 2);
    for (const off of new Set(G.placing.footprint.length ? G.placing.footprint : [0])) { const x = cx + (off & 127), y = cy + (off >> 7); cells.push({ x, y, clear: !!(at(x, y) & 1) }); }
    G.placeOk = near && cells.every((c) => c.clear);
    for (const c of cells) t.fills.push({ x: c.x * CELL, y: c.y * CELL, w: CELL, h: CELL, color: c.clear && near ? [0.2, 1, 0.3] : [1, 0.15, 0.1], alpha: 0.45 });
  }
}

/* ---------------------------------------------------------------- the screen: a mouse and keys */

const mouse = makePointer(); G.pointers.push(mouse);
const keys = new Set();
function mouseRay(ev) {
  const r = renderer.domElement.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), camera);
  mouse.origin.copy(ray.ray.origin); mouse.dir.copy(ray.ray.direction); mouse.live = true;
}
renderer.domElement.addEventListener('pointermove', (ev) => { if (!renderer.xr.isPresenting) { mouseRay(ev); aim(mouse); drag(mouse); } });
renderer.domElement.addEventListener('pointerdown', (ev) => { if (!renderer.xr.isPresenting && G.state !== 'lobby') { mouseRay(ev); renderer.domElement.setPointerCapture(ev.pointerId); down(mouse, ev.button === 2 ? 1 : 0); } });
renderer.domElement.addEventListener('pointerup', (ev) => { if (!renderer.xr.isPresenting) { mouseRay(ev); aim(mouse); up(mouse, ev.button === 2 ? 1 : 0); } });
renderer.domElement.addEventListener('contextmenu', (ev) => ev.preventDefault());
renderer.domElement.addEventListener('wheel', (ev) => { if (G.table && G.table.map) { G.table.scale *= ev.deltaY < 0 ? 1.12 : 0.89; G.table.place(); } ev.preventDefault(); }, { passive: false });
addEventListener('keydown', (ev) => { keys.add(ev.code); if (G.state !== 'play') return; if (ev.code === 'Escape') press(G.panel.menu ? 'menu:resume' : 'menu'); if (ev.code === 'KeyX') press('stop'); if (ev.code === 'KeyG') press('guard'); });
addEventListener('keyup', (ev) => keys.delete(ev.code));

function screenView() {
  // seated at the table's near side, looking down across it
  const t = G.table;
  if (G.cam) { camera.position.fromArray(G.cam); camera.lookAt(G.cam[3], G.cam[4], G.cam[5]); return; }
  camera.position.set(t.group.position.x + 0.22, t.group.position.y + 0.85, t.group.position.z + t.depth / 2 + 0.7);
  camera.lookAt(t.group.position.x + 0.22, t.group.position.y + 0.05, t.group.position.z);
}

/* ---------------------------------------------------------------- the headset: each controller's ray */

const hands = [0, 1].map((i) => {
  const space = renderer.xr.getController(i); scene.add(space);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0x9cf58c, transparent: true, opacity: 0.8 }));
  line.visible = false; space.add(line);
  const p = makePointer(), h = { space, line, p, source: null, prev: [] };
  G.pointers.push(p);
  space.addEventListener('connected', (e) => { h.source = e.data; line.visible = true; });
  space.addEventListener('disconnected', () => { h.source = null; line.visible = false; p.live = false; p.down = [null, null]; });
  space.addEventListener('selectstart', () => down(p, 0)); space.addEventListener('selectend', () => { aim(p); up(p, 0); });
  space.addEventListener('squeezestart', () => down(p, 1)); space.addEventListener('squeezeend', () => { aim(p); up(p, 1); });
  return h;
});

function handsStep(dt) {
  const t = G.table;
  for (const h of hands) {
    h.p.live = !!h.source && renderer.xr.isPresenting;
    if (!h.p.live) continue;
    h.space.updateMatrixWorld();
    h.p.origin.setFromMatrixPosition(h.space.matrixWorld); h.p.dir.set(0, 0, -1).transformDirection(h.space.matrixWorld);
    aim(h.p); drag(h.p);
    h.line.scale.z = h.p.length; h.line.material.opacity = h.p.hit || h.p.onPanel ? 0.85 : 0.25;
    const pad = h.source.gamepad;
    if (!pad || G.state === 'lobby') continue;
    const ax = pad.axes.length >= 4 ? pad.axes[2] : pad.axes[0] || 0, ay = pad.axes.length >= 4 ? pad.axes[3] : pad.axes[1] || 0;
    if (h.source.handedness !== 'left') {
      // the right stick slides the map under the table; the left sizes it and turns the table
      if (Math.abs(ax) > 0.2 || Math.abs(ay) > 0.2) { t.center.x += ax * dt * 0.45 / t.scale; t.center.y += ay * dt * 0.45 / t.scale; t.place(); }
    } else {
      if (Math.abs(ay) > 0.25) { t.scale *= 1 - ay * dt * 0.9; t.place(); }
      if (Math.abs(ax) > 0.4) t.group.rotation.y -= ax * dt * 1.2;
    }
    const edge = (i) => pad.buttons[i] && pad.buttons[i].pressed && !h.prev[i];
    const left = h.source.handedness === 'left';
    if (edge(4)) { if (left) recenter(); else if (G.state === 'play') press('stop'); }
    if (edge(5)) { if (left) { t.group.position.y = t.group.position.y > 0.8 ? 0.6 : t.group.position.y + 0.15; } else if (G.state === 'play') press(G.panel.menu && G.paused ? 'menu:resume' : 'menu'); }
    h.prev = pad.buttons.map((b) => b.pressed);
  }
}

async function enterXR(mode) {
  let session;
  try { session = await navigator.xr.requestSession(mode, { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] }); }
  catch (e) { status('Could not start the headset: ' + e.message, true); return; }
  G.ar = mode === 'immersive-ar';
  room.visible = !G.ar; renderer.setClearColor(0x05080a, G.ar ? 0 : 1);
  G.needCenter = 3;
  // the headset draws everything twice at a high frame rate: fewer animated bodies, a smaller shadow map
  G.table.bodies.max = 20; sun.shadow.mapSize.set(1024, 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  session.addEventListener('end', () => { room.visible = true; renderer.setClearColor(0x05080a, 1); G.ar = false; G.table.group.position.set(0, 0.75, 0); G.table.group.rotation.set(0, 0, 0); G.table.bodies.max = 48; });
  await renderer.xr.setSession(session);
  G.sound.wake();
}

/* ---------------------------------------------------------------- the loop */

function step(now) {
  const dt = Math.min(0.1, (now - (G.last || now)) / 1000); G.last = now;
  const xr = renderer.xr.isPresenting, t = G.table;
  if (!t) { renderer.render(scene, camera); return; }
  if (xr) {
    if (G.needCenter && renderer.xr.getCamera().matrixWorld.elements[13] !== 0 && --G.needCenter === 0) recenter();
    handsStep(dt);
  } else if (t.map) {
    const k = dt * 0.5 / t.scale, kx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0), ky = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
    if (kx || ky) { t.center.x += kx * k; t.center.y += ky * k; t.place(); aim(mouse); }
    screenView();
  }

  if (G.state === 'play' && !G.paused && !G.over) {
    G.acc += dt * 1000 * G.speed;
    let n = 0;
    while (G.acc >= TICK && n++ < 4 * G.speed) {
      G.acc -= TICK;
      const alive = G.engine.step(), events = G.engine.events();
      G.sound.events(events, (x, y) => t.toWorld(x - t.map.x * CELL, y - t.map.y * CELL, 4));
      for (const ev of events) {
        if (ev.kind === 'over') finish(ev.a === 1);
        else if (ev.kind === 'message' && ev.name) G.banner.say(ev.name, 5);
        else if (ev.kind === 'center') { t.center.set(ev.a - t.map.x * CELL, ev.b - t.map.y * CELL); t.place(); }
      }
      if (!alive && !G.over) finish(false);
      if (G.over) break;
    }
    if (n) { t.tickMs = TICK / G.speed; t.tick(); G.sidebar = G.engine.sidebar(); }
    if (G.acc > TICK * 4) G.acc = 0;
  }
  if (G.state !== 'lobby') {
    G.panel.set(G.sidebar, { mode: G.mode, placing: G.placing, title: `${G.faction} · MISSION ${G.scenario}` });
    G.banner.tick();
    marks();
    light(dt * G.speed);
    const cam = xr ? renderer.xr.getCamera() : camera;
    G.eye.setFromMatrixPosition(cam.matrixWorld);
    t.draw(G.eye);
    G.sound.listen(G.eye, _f.set(0, 0, -1).transformDirection(cam.matrixWorld), _u.set(0, 1, 0).transformDirection(cam.matrixWorld));
  }
  renderer.render(scene, camera);
}
const _f = new THREE.Vector3(), _u = new THREE.Vector3();

/* ---------------------------------------------------------------- the start */

async function boot(files) {
  status('Starting the game…');
  if (!window.TDEngine) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = ASSETS + 'tdengine.js'; s.onload = res; s.onerror = () => rej(new Error('the engine did not load')); document.head.append(s); });
  G.engine = await Engine.create(window.TDEngine, files, { locateFile: (f) => ASSETS + f });
  G.table = new Table(renderer, G.engine, 1.3, 0.9, ASSETS);
  G.table.group.position.set(0, 0.75, 0);
  scene.add(G.table.group);
  G.panel = new Panel(icon); G.panel.onPress = press;
  G.banner = new Banner();
  G.table.group.add(G.panel.mesh, G.banner.mesh);
  G.sound = new Sound(G.engine);
  layout();
  status('');
  $('data').hidden = true; $('play').hidden = false;
  const p = progress();
  for (const f of ['GDI', 'NOD']) { const b = $('go' + f); b.textContent = `${f}${(p[f] || 1) > 1 ? ' · mission ' + Math.min(p[f], LAST[f]) : ''}`; b.onclick = () => begin(f, Math.min(p[f] || 1, LAST[f])); }
}

// mode: 'immersive-ar', 'immersive-vr', or null for the screen; left out, whichever the page's buttons chose
function begin(faction, scenario, mode = G.wantXR) {
  G.sound.wake();
  $('lobby').classList.add('hidden');
  if (!startMission(faction, scenario)) { $('lobby').classList.remove('hidden'); status(`${faction} mission ${scenario} is not in your game data`, true); return; }
  if (mode) enterXR(mode);
}

async function init() {
  renderer.setAnimationLoop(step);
  const xr = navigator.xr, vr = xr ? await xr.isSessionSupported('immersive-vr').catch(() => false) : false, ar = xr ? await xr.isSessionSupported('immersive-ar').catch(() => false) : false;
  $('ar').hidden = !ar; $('vr').hidden = !vr;
  $('ar').onclick = () => { G.wantXR = 'immersive-ar'; $('ar').classList.add('on'); $('vr').classList.remove('on'); };
  $('vr').onclick = () => { G.wantXR = 'immersive-vr'; $('vr').classList.add('on'); $('ar').classList.remove('on'); };
  if (ar) $('ar').onclick(); else if (vr) $('vr').onclick();
  if (!ar && !vr) $('note').textContent = window.isSecureContext ? 'No headset found in this browser: it plays here on the screen. Open this page in a Quest\'s browser for the table in your room.' : 'A headset needs a secure page (https).';

  $('pick').addEventListener('change', async () => { try { const f = await importFiles($('pick').files); if (f) await boot(f); } catch (e) { console.error(e); status('Import failed: ' + e.message, true); } });
  $('drop').addEventListener('click', () => $('pick').click());
  for (const ev of ['dragenter', 'dragover']) $('drop').addEventListener(ev, (e) => { e.preventDefault(); $('drop').classList.add('over'); });
  for (const ev of ['dragleave', 'drop']) $('drop').addEventListener(ev, (e) => { e.preventDefault(); $('drop').classList.remove('over'); });
  $('drop').addEventListener('drop', async (e) => { try { const f = await importFiles(e.dataTransfer.files); if (f) await boot(f); } catch (err) { status('Import failed: ' + err.message, true); } });
  $('forget').onclick = async () => { await idb('readwrite', (tx) => tx.objectStore('files').clear()); location.reload(); };

  try {
    let files = (await hostedFiles()) || (await storedFiles());
    if (!files && !Q.has('nodisc')) files = await fetchedFiles().catch((e) => { status(e.message + '. You can use your own copy instead.', true); return null; });
    if (files) await boot(files); else $('data').hidden = false;
  } catch (e) { console.error(e); $('data').hidden = false; status('Could not start: ' + e.message, true); }
  if (Q.has('play') && G.engine) begin(Q.get('side') || 'GDI', +Q.get('play') || 1, null);
}
init();
