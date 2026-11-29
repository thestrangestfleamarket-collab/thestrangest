// THE MARKET IN MINIATURE: the section as a small model on a table, in passthrough or on a screen; the map is panned, turned and zoomed inside the table's frame (the model: data/mini/, tools/mini-bake.cjs, read by RAMEN's street reader)
import * as THREE from 'three';
import { loadCorner, buildCorner } from '../sushi/corner.js';

const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setSize(innerWidth, innerHeight); renderer.setClearColor(0x000000, 0); renderer.localClippingEnabled = true; renderer.xr.enabled = true;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.02, 60);
scene.add(new THREE.HemisphereLight(0xe6efff, 0x8a7c68, 2.1)); const sun = new THREE.DirectionalLight(0xfff1d8, 2.2); sun.position.set(-0.5, 1, 0.35); scene.add(sun);

// the table: where it stands in the room, which way it faces and its size (S.table); the map inside its frame: the model's point at the frame's middle, its turn and how many table metres a model metre is (S.at, S.yaw, S.z)
const FW = 1.0, MAXZ = 1 / 18; let BOT = -0.3;   // BOT: the model's height that lies on the table's top (what is lower is cut away: open water shows the table's blue)
const table = new THREE.Group(), map = new THREE.Group(), tags = new THREE.Group(); scene.add(table); table.add(map, tags);
const S = { at: new THREE.Vector2(), yaw: 0, z: 1, fit: 1, FD: 1, box: [-1, -1, 1, 1], names: true };
const PL = [new THREE.Plane(), new THREE.Plane(), new THREE.Plane(), new THREE.Plane(), new THREE.Plane()], LOCAL = PL.map(() => new THREE.Plane());
const rot = (x, z, a) => { const c = Math.cos(a), s = Math.sin(a); return [c * x + s * z, -s * x + c * z]; };   // (as a turn of a about the table's up moves a point)
const modelAt = (lx, lz) => { const [x, z] = rot(lx, lz, -S.yaw); return [S.at.x + x / S.z, S.at.y + z / S.z]; };   // the model's point over a place on the table
const hold = (m, lx, lz) => { const [x, z] = rot(lx, lz, -S.yaw); S.at.set(m[0] - x / S.z, m[1] - z / S.z); };   // keeps that point of the model there
const clampZ = (z) => Math.min(MAXZ, Math.max(S.fit, z));
function lay() { const b = S.box; S.at.x = Math.min(b[2], Math.max(b[0], S.at.x)); S.at.y = Math.min(b[3], Math.max(b[1], S.at.y));
  map.scale.setScalar(S.z); map.rotation.y = S.yaw; const [x, z] = rot(S.at.x * S.z, S.at.y * S.z, S.yaw); map.position.set(-x, -BOT * S.z, -z); }
function zoom(f, lx = 0, lz = 0) { const m = modelAt(lx, lz); S.z = clampZ(S.z * f); hold(m, lx, lz); lay(); }
function reset() { S.at.set((S.box[0] + S.box[2]) / 2, (S.box[1] + S.box[3]) / 2); S.yaw = 0; S.z = S.fit; lay(); }

// what is under a point of the screen, on the table's top, in the table's own metres
const ray = new THREE.Raycaster(), top = new THREE.Plane(), v3 = new THREE.Vector3(), v3b = new THREE.Vector3();
function under(cx, cy) { const cam = renderer.xr.isPresenting ? renderer.xr.getCamera() : camera; ray.setFromCamera(new THREE.Vector2(cx / innerWidth * 2 - 1, 1 - cy / innerHeight * 2), cam);
  top.setFromNormalAndCoplanarPoint(v3.set(0, 1, 0), table.getWorldPosition(v3b)); if (!ray.ray.intersectPlane(top, v3)) return null; table.worldToLocal(v3); return [v3.x, v3.z]; }

// one or two holds on the map (fingers, the mouse, hands): each keeps its point of the model under it; two also turn and zoom it
const G = { pts: new Map(), anchor: null };
function grab() { const p = [...G.pts.values()]; if (!p.length) { G.anchor = null; return; }
  if (p.length === 1) G.anchor = { n: 1, m: modelAt(p[0][0], p[0][1]) };
  else { const mx = (p[0][0] + p[1][0]) / 2, mz = (p[0][1] + p[1][1]) / 2, dx = p[1][0] - p[0][0], dz = p[1][1] - p[0][1]; G.anchor = { n: 2, m: modelAt(mx, mz), d: Math.hypot(dx, dz) || 1e-3, a: Math.atan2(dz, dx), z: S.z, yaw: S.yaw }; } }
function drag() { const p = [...G.pts.values()], A = G.anchor; if (!A || !p.length) return; if ((p.length > 1 ? 2 : 1) !== A.n) return grab();
  if (A.n === 1) hold(A.m, p[0][0], p[0][1]);
  else { const mx = (p[0][0] + p[1][0]) / 2, mz = (p[0][1] + p[1][1]) / 2, dx = p[1][0] - p[0][0], dz = p[1][1] - p[0][1]; S.z = clampZ(A.z * Math.hypot(dx, dz) / A.d); S.yaw = A.yaw - (Math.atan2(dz, dx) - A.a); hold(A.m, mx, mz); }
  lay(); }

// ---- on a screen: drag the map, wheel or pinch to zoom, right drag (or Shift) to look round
const O = { az: Math.PI + 0.45, el: 0.72, d: 2.1, orbit: null };
function eye() { const c = Math.cos(O.el); camera.position.set(Math.sin(O.az) * c * O.d, Math.sin(O.el) * O.d + 0.02, Math.cos(O.az) * c * O.d); camera.lookAt(0, 0.03, 0); }
const el = renderer.domElement, target = document.body;
target.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; if (e.button === 2 || e.shiftKey) { O.orbit = [e.clientX, e.clientY]; return; } const p = under(e.clientX, e.clientY); if (!p || G.pts.size > 1) return; G.pts.set(e.pointerId, p); grab(); });
target.addEventListener('pointermove', (e) => { if (O.orbit) { O.az -= (e.clientX - O.orbit[0]) * 0.006; O.el = Math.min(1.5, Math.max(0.12, O.el + (e.clientY - O.orbit[1]) * 0.005)); O.orbit = [e.clientX, e.clientY]; return; }
  if (!G.pts.has(e.pointerId)) return; const p = under(e.clientX, e.clientY); if (!p) return; G.pts.set(e.pointerId, p); drag(); });
for (const k of ['pointerup', 'pointercancel', 'pointerleave']) target.addEventListener(k, (e) => { O.orbit = null; if (G.pts.delete(e.pointerId)) grab(); });
target.addEventListener('contextmenu', (e) => e.preventDefault());
target.addEventListener('wheel', (e) => { e.preventDefault(); const p = under(e.clientX, e.clientY) || [0, 0]; zoom(Math.exp(-e.deltaY * 0.0016), p[0], p[1]); }, { passive: false });
addEventListener('keydown', (e) => { const k = e.key; if (k === '+' || k === '=') zoom(1.25); else if (k === '-') zoom(0.8); else if (k === '0') reset(); else if (k === 'n') names(); else if (k === 'q') { S.yaw += 0.1; lay(); } else if (k === 'e') { S.yaw -= 0.1; lay(); }
  else if (k.startsWith('Arrow')) { const d = 0.08, [x, z] = k === 'ArrowLeft' ? [d, 0] : k === 'ArrowRight' ? [-d, 0] : k === 'ArrowUp' ? [0, d] : [0, -d], c = rot(x, z, O.az), m = modelAt(0, 0); hold(m, c[0], c[1]); lay(); } });
$('zin').onclick = () => zoom(1.5); $('zout').onclick = () => zoom(1 / 1.5); $('reset').onclick = reset; $('names').onclick = () => names();
function names(on = !S.names) { S.names = on; }
addEventListener('resize', () => { if (renderer.xr.isPresenting) return; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// ---- in the headset: a grip (or a pinch of a tracked hand) holds the map, two zoom and turn it; a trigger carries the table, two size and turn it; the left stick slides the map, the right zooms and turns it
const XR = { place: false, hands: [0, 1].map((i) => ({ c: renderer.xr.getController(i), src: null, map: false, table: false })), carry: null, mode: null };
for (const h of XR.hands) { scene.add(h.c); const c = h.c;
  c.addEventListener('connected', (e) => { h.src = e.data; }); c.addEventListener('disconnected', () => { h.src = null; h.map = h.table = false; });
  const set = (k, on) => () => { const what = k === 'squeeze' || (h.src && (h.src.hand || h.src.targetRayMode === 'screen')) ? 'map' : 'table'; if (h.src && h.src.targetRayMode === 'screen') return; h[what] = on; XR.carry = null; G.pts.clear(); G.anchor = null; };
  c.addEventListener('selectstart', set('select', true)); c.addEventListener('selectend', set('select', false)); c.addEventListener('squeezestart', set('squeeze', true)); c.addEventListener('squeezeend', set('squeeze', false)); }
const wp = (h) => h.c.getWorldPosition(new THREE.Vector3());
function hands(dt) {
  const T = XR.hands.filter((h) => h.table), M = XR.hands.filter((h) => h.map && !h.table);
  if (T.length) { const p = T.map(wp), n = T.length;
    if (!XR.carry || XR.carry.n !== n) XR.carry = n === 1 ? { n, p: p[0], pos: table.position.clone() } : { n, mid: p[0].clone().add(p[1]).multiplyScalar(0.5), d: p[0].distanceTo(p[1]) || 1e-3, a: Math.atan2(p[1].z - p[0].z, p[1].x - p[0].x), pos: table.position.clone(), s: table.scale.x, yaw: table.rotation.y };
    const C = XR.carry;
    if (n === 1) table.position.copy(C.pos).add(p[0]).sub(C.p);
    else { const mid = p[0].clone().add(p[1]).multiplyScalar(0.5), s = Math.min(3, Math.max(0.3, C.s * p[0].distanceTo(p[1]) / C.d)), da = -(Math.atan2(p[1].z - p[0].z, p[1].x - p[0].x) - C.a), k = s / C.s, o = C.pos.clone().sub(C.mid), [x, z] = rot(o.x, o.z, da);
      table.scale.setScalar(s); table.rotation.y = C.yaw + da; table.position.set(mid.x + x * k, mid.y + o.y * k, mid.z + z * k); }
    table.updateMatrixWorld(true); }
  else XR.carry = null;
  if (M.length && !T.length) { table.updateMatrixWorld(true); const had = G.pts.size; G.pts.clear(); M.forEach((h, i) => { const l = table.worldToLocal(wp(h)); G.pts.set(i, [l.x, l.z]); }); if (had !== G.pts.size || !G.anchor) grab(); else drag(); }
  else if (G.pts.size && !T.length) { G.pts.clear(); G.anchor = null; }
  // the sticks
  const ses = renderer.xr.getSession(); if (!ses) return;
  for (const src of ses.inputSources) { const a = src.gamepad && src.gamepad.axes; if (!a || a.length < 4) continue; const x = Math.abs(a[2]) > 0.15 ? a[2] : 0, y = Math.abs(a[3]) > 0.15 ? a[3] : 0; if (!x && !y) continue;
    if (src.handedness === 'right') { if (y) zoom(Math.exp(-y * 1.6 * dt)); if (x) { S.yaw -= x * 1.4 * dt; lay(); } }
    else { const cam = renderer.xr.getCamera(), f = table.worldToLocal(cam.getWorldPosition(v3)), a0 = Math.atan2(-f.x, -f.z), [dx, dz] = rot(-x, y, a0), m = modelAt(0, 0), k = 0.5 * dt; hold(m, dx * k, dz * k); lay(); } }
}
function place() { const cam = renderer.xr.getCamera(), p = cam.getWorldPosition(new THREE.Vector3()), d = cam.getWorldDirection(new THREE.Vector3()); d.y = 0; if (d.lengthSq() < 1e-4) d.set(0, 0, -1); d.normalize();
  table.position.set(p.x + d.x * 0.85, Math.max(0.55, p.y - 0.6), p.z + d.z * 0.85); table.rotation.y = Math.atan2(d.x, d.z); table.scale.setScalar(1); }
async function enter(mode) {
  const ses = await navigator.xr.requestSession(mode, { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking', 'dom-overlay'], domOverlay: { root: document.body } });
  XR.mode = mode; XR.place = true; document.body.classList.add('xr'); renderer.xr.setReferenceSpaceType('local-floor'); await renderer.xr.setSession(ses); hint();
  ses.addEventListener('end', () => { XR.mode = null; document.body.classList.remove('xr'); for (const h of XR.hands) h.map = h.table = false; G.pts.clear(); G.anchor = null; table.position.set(0, 0, 0); table.rotation.y = 0; table.scale.setScalar(1); renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); hint(); });
}
function hint() { $('hint').textContent = XR.mode ? 'GRIP or PINCH: hold the map, two to zoom and turn · TRIGGER: carry the table · STICKS: slide, zoom, turn' : matchMedia('(pointer: coarse)').matches ? 'DRAG: move the map · PINCH: zoom and turn' : 'DRAG: move the map · WHEEL: zoom · RIGHT DRAG: look round · Q E: turn'; }
(async () => { const b = $('ar'), xr = navigator.xr, can = async (m) => { try { return !!xr && await xr.isSessionSupported(m); } catch (e) { return false; } };
  const mode = (await can('immersive-ar')) ? 'immersive-ar' : (await can('immersive-vr')) ? 'immersive-vr' : null;
  if (!mode) { b.textContent = 'NO HEADSET FOUND'; return; } b.textContent = mode === 'immersive-ar' ? 'VIEW IN YOUR ROOM' : 'VIEW IN VR'; b.disabled = false;
  b.onclick = () => { if (renderer.xr.isPresenting) renderer.xr.getSession().end(); else enter(mode).catch((e) => { $('hint').textContent = 'the headset did not start: ' + e.message; }); }; })();

// ---- the model, the table's top and frame, the names
const TAGS = [];
function nameTags(places) { if (!places.length) return; const cv = document.createElement('canvas'), W = 512, H = 48, cols = 2, rows = Math.ceil(places.length / cols); cv.width = W * cols; cv.height = H * rows; const g = cv.getContext('2d'); g.font = '700 26px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const ws = places.map(([name], i) => { const x = (i % cols) * W, y = Math.floor(i / cols) * H, w = Math.min(W - 8, g.measureText(name).width + 28); g.fillStyle = 'rgba(14,17,22,0.86)'; g.beginPath(); g.roundRect(x + (W - w) / 2, y + 5, w, H - 10, 10); g.fill(); g.fillStyle = '#fff4d6'; g.fillText(name, x + W / 2, y + H / 2 + 1, W - 30); return w; });
  const base = new THREE.CanvasTexture(cv); base.colorSpace = THREE.SRGBColorSpace; base.anisotropy = 4;
  places.forEach(([name, x, z, y], i) => { const t = base.clone(); t.repeat.set(ws[i] / cv.width, 1 / rows); t.offset.set(((i % cols) * W + (W - ws[i]) / 2) / cv.width, 1 - (Math.floor(i / cols) + 1) / rows); t.needsUpdate = true;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false })); s.renderOrder = 5; s.center.set(0.5, 0); s.userData = { m: [x, z], y: y || 12, w: ws[i] / H, name }; tags.add(s); TAGS.push(s); }); }
function showTags() { const hw = FW / 2, hd = S.FD / 2, cam = renderer.xr.isPresenting ? renderer.xr.getCamera() : camera, k = 0.017 * Math.min(3, Math.max(0.4, cam.getWorldPosition(v3).distanceTo(table.getWorldPosition(v3b)))) / table.scale.x, shown = [];
  // a name is shown when its place is on the table and no name before it stands in its way: more of them as the map is zoomed
  for (const s of TAGS) { const u = s.userData, [x, z] = rot((u.m[0] - S.at.x) * S.z, (u.m[1] - S.at.y) * S.z, S.yaw); s.visible = S.names && Math.abs(x) < hw && Math.abs(z) < hd && !shown.some((o) => Math.abs(o[0] - x) < (o[2] + u.w) * k * 0.5 && Math.abs(o[1] - z) < k * 2.2); if (!s.visible) continue; shown.push([x, z, u.w]); s.position.set(x, Math.max(0, u.y - BOT) * S.z + 0.012, z); s.scale.set(k * u.w, k, 1); } }
const ready = (async () => {
  const D = await loadCorner('/mini-assets/'), C = buildCorner(map); if (Q.has('low')) BOT = +Q.get('low'); const b = (S.box = D.J.frame.box || [-165, -185, 165, 185]), W = b[2] - b[0], Dp = b[3] - b[1];
  S.fit = FW / W; S.FD = FW * Dp / W; const hw = FW / 2, hd = S.FD / 2;
  LOCAL[0].set(new THREE.Vector3(1, 0, 0), hw); LOCAL[1].set(new THREE.Vector3(-1, 0, 0), hw); LOCAL[2].set(new THREE.Vector3(0, 0, 1), hd); LOCAL[3].set(new THREE.Vector3(0, 0, -1), hd); LOCAL[4].set(new THREE.Vector3(0, 1, 0), 0);
  C.group.traverse((o) => { if (o.isMesh) { o.material.clippingPlanes = PL; o.frustumCulled = false; if (o.material.map) { o.material.map.anisotropy = 8; o.material.map.generateMipmaps = true; o.material.map.minFilter = THREE.LinearMipmapLinearFilter; o.material.map.needsUpdate = true; } } });
  const wood = new THREE.MeshLambertMaterial({ color: 0x3b2a1c }), felt = new THREE.MeshLambertMaterial({ color: 0x24506b });   // (the felt is the water's colour: the river and lakes are open ground in the model)
  const slab = new THREE.Mesh(new THREE.BoxGeometry(FW + 0.05, 0.035, S.FD + 0.05), wood); slab.position.y = -0.0185; const topM = new THREE.Mesh(new THREE.PlaneGeometry(FW, S.FD), felt); topM.rotation.x = -Math.PI / 2; topM.position.y = -0.0005; table.add(slab, topM);
  nameTags((D.J.places || []).slice().sort((a, b) => (b[0] === 'THE PARK') - (a[0] === 'THE PARK'))); reset(); $('load').remove(); return C;
})();

let last = 0;
renderer.setAnimationLoop((t) => { const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
  if (renderer.xr.isPresenting) { if (XR.place) { const p = renderer.xr.getCamera().getWorldPosition(v3); if (p.lengthSq() > 1e-6) { place(); XR.place = false; } } hands(dt); } else eye();
  table.updateMatrixWorld(true); for (let i = 0; i < PL.length; i++) PL[i].copy(LOCAL[i]).applyMatrix4(table.matrixWorld);
  showTags(); renderer.render(scene, camera); M.frames++; });
hint();
const M = window.__mini = { frames: 0, THREE, renderer, scene, camera, table, map, S, O, XR, G, TAGS, ready, zoom, reset, lay, names, modelAt, under, get tris() { return renderer.info.render.triangles; }, get calls() { return renderer.info.render.calls; } };
