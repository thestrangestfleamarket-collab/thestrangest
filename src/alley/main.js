// YOKOCHO: a wet back alley of bars and lanterns at night to walk through, in a headset or on a screen; the page: loading, the renderer, the street's mirror, walking, the frame governor
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { fonts, makeAtlas } from './signs.js';
import { surfaces, propArray } from './tex.js';
import { U, bake, noiseTex, worldMat, groundMat, atlasMat, propMat, glowMat, skyMat, rain } from './light.js';
import { build } from './world.js';
import { Sound } from './audio.js';

const Q = new URLSearchParams(location.search), BASE = 'alley-assets/', $ = (id) => document.getElementById(id);
const HEADSET = /OculusBrowser|Quest|Pico|VisionOS/i.test(navigator.userAgent) || Q.has('headset');
for (const [k, u] of [['lit', 'uLit'], ['scat', 'uScat'], ['fog', 'uFogD'], ['glow', 'uGlow'], ['emit', 'uEmit'], ['wet', 'uWet']]) if (Q.has(k)) U[u].value = +Q.get(k);
const say = (t) => { $('load').textContent = t; };

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = +(Q.get('expo') || 1.15);
renderer.info.autoReset = false; renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(1); document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.05, 220), rig = new THREE.Group(); rig.add(camera); scene.add(rig); camera.position.y = 1.62;
const G = { ready: false, level: 0, renderer, scene, camera, rig, U }; window.__alley = G;

// the wet street's mirror: the lit things drawn again from under the ground, once for each eye
const REFL = 1;
const mirror = { rt: null, cam: new THREE.PerspectiveCamera(), M: new THREE.Matrix4(), on: !Q.has('noreflect'), busy: false, size: 0 };
function mirrorSize(n) { if (mirror.size === n) return; mirror.size = n; mirror.rt?.dispose(); mirror.rt = new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); if (G.groundM) G.groundM.uniforms.tRefl.value = mirror.rt.texture; }
const _p = new THREE.Vector3(), _f = new THREE.Vector3(), _u = new THREE.Vector3(), _r = new THREE.Matrix4();
function reflect(r, s, cam) {
  if (!mirror.on || mirror.busy) return; const v = mirror.cam; _p.setFromMatrixPosition(cam.matrixWorld); if (_p.y <= 0.02) return; _r.extractRotation(cam.matrixWorld); _f.set(0, 0, -1).applyMatrix4(_r); _u.set(0, 1, 0).applyMatrix4(_r);
  v.position.set(_p.x, -_p.y, _p.z); v.up.set(_u.x, -_u.y, _u.z); v.lookAt(_p.x + _f.x, -_p.y - _f.y, _p.z + _f.z); v.updateMatrix(); v.matrixWorld.copy(v.matrix); v.matrixWorldInverse.copy(v.matrixWorld).invert();
  v.projectionMatrix.copy(cam.projectionMatrix); v.projectionMatrix.elements[8] *= -1; v.projectionMatrixInverse.copy(v.projectionMatrix).invert();   // the mirrored view is flipped left to right, and so is an eye's off-centre frustum
  mirror.M.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
  mirror.busy = true; const rt0 = r.getRenderTarget(), xr0 = r.xr.enabled; r.xr.enabled = false; r.setRenderTarget(mirror.rt); r.state.buffers.depth.setMask(true); r.clear(); r.render(s, v);
  r.xr.enabled = xr0; r.setRenderTarget(rt0); if (cam.viewport) r.state.viewport(cam.viewport); mirror.busy = false;
}
mirror.cam.layers.set(REFL); mirror.cam.matrixAutoUpdate = false; mirror.cam.matrixWorldAutoUpdate = false;

async function props(list) {
  const names = [...new Set(list.map((p) => p.name))], loader = new GLTFLoader(), images = [], parts = {};
  await Promise.all(names.map(async (n) => { const g = await loader.loadAsync(BASE + 'm/' + n + '.glb'); g.scene.updateMatrixWorld(true); parts[n] = []; g.scene.traverse((o) => { if (!o.isMesh || !o.material.map) return; let li = images.indexOf(o.material.map.image); if (li < 0) { li = images.length; images.push(o.material.map.image); } parts[n].push({ geo: o.geometry, m: o.matrixWorld.clone(), li }); }); }));
  const mat = propMat(propArray(images, HEADSET ? 256 : 512)), a = new THREE.Vector3(), m = new THREE.Matrix4(), out = [], bins = {};
  for (const pl of list) { a.setFromMatrixPosition(pl.m); (bins[Math.floor(a.z / 14) + ':' + (a.x > 2.5)] ||= []).push(pl); }
  for (const some of Object.values(bins)) { const p = [], nn = [], uv = [], l = [], t = [], idx = []; let nv = 0;
  for (const pl of some) for (const part of parts[pl.name]) { const P = part.geo.attributes.position, N = part.geo.attributes.normal, UV = part.geo.attributes.uv, I = part.geo.index; m.multiplyMatrices(pl.m, part.m);
    for (let i = 0; i < P.count; i++) { a.fromBufferAttribute(P, i).applyMatrix4(m); p.push(a.x, a.y, a.z); a.fromBufferAttribute(N, i).transformDirection(m); nn.push(a.x, a.y, a.z); uv.push(UV.getX(i), UV.getY(i)); l.push(part.li); t.push(pl.tint[0], pl.tint[1], pl.tint[2]); }
    for (let i = 0; i < I.count; i++) idx.push(nv + I.getX(i)); nv += P.count; }
  const g = new THREE.BufferGeometry(), f = (x, k) => new THREE.BufferAttribute(new Float32Array(x), k); g.setAttribute('position', f(p, 3)); g.setAttribute('normal', f(nn, 3)); g.setAttribute('uv', f(uv, 2)); g.setAttribute('aLayer', f(l, 1)); g.setAttribute('aTint', f(t, 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); out.push(new THREE.Mesh(g, mat)); }
  return out;
}

async function start() {
  say('fonts'); await fonts(BASE);
  const atlas = makeAtlas(HEADSET ? 0.75 : 1); U.uAtlas.value = new THREE.CanvasTexture(atlas.canvas); U.uAtlas.value.colorSpace = THREE.SRGBColorSpace; U.uAtlas.value.anisotropy = 4; G.atlas = atlas;
  say('building the alley'); await new Promise((r) => setTimeout(r)); const W = build(atlas, +(Q.get('seed') || 1985)); G.world = W;
  say('lighting ' + W.lights.length + ' lamps'); await new Promise((r) => setTimeout(r)); noiseTex(); const t0 = performance.now(); G.vol = bake(W.lights, W.box, 0.25); G.bakeMs = performance.now() - t0;
  let n = 0; const S = await surfaces(BASE, +(Q.get('tex') || 1024), HEADSET ? 4 : 8, () => say('surfaces ' + (++n) + '/16')); U.uCol.value = S.col; U.uNrm.value = S.nrm;
  say('props'); const pm = await props(W.props);

  const wm = worldMat(), both = (o) => { o.layers.enable(REFL); return o; }; G.chunks = W.chunks.map((g) => { const m = new THREE.Mesh(g, wm); scene.add(m); return m; });
  mirrorSize(HEADSET ? 512 : 1024); G.groundM = groundMat(mirror.rt.texture, mirror.M); G.groundM.uniforms.uReflOn.value = mirror.on ? 1 : 0; const ground = new THREE.Mesh(W.ground, G.groundM); ground.onBeforeRender = reflect; scene.add(ground);
  { const A = W.atlas, g = new THREE.BufferGeometry(), f = (x, k) => new THREE.BufferAttribute(new Float32Array(x), k); g.setAttribute('position', f(A.p, 3)); g.setAttribute('normal', f(A.n, 3)); g.setAttribute('uv', f(A.uv, 2)); g.setAttribute('aEmit', f(A.l, 1)); g.setAttribute('aTint', f(A.t, 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(A.i), 1)); scene.add(both(new THREE.Mesh(g, atlasMat()))); }
  { const n = W.glows.length, c = new Float32Array(n * 12), q = new Float32Array(n * 16), col = new Float32Array(n * 12), ix = new Uint32Array(n * 6);
    W.glows.forEach((gl, i) => { [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y], k) => { c.set([gl.x, gl.y, gl.z], (i * 4 + k) * 3); q.set([x, y, gl.size, gl.k], (i * 4 + k) * 4); col.set(gl.c, (i * 4 + k) * 3); }); ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(c.slice(), 3)); g.setAttribute('aC', new THREE.BufferAttribute(c, 3)); g.setAttribute('aG', new THREE.BufferAttribute(q, 4)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    const m = both(new THREE.Mesh(g, glowMat())); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); }
  pm.forEach((m) => scene.add(m)); G.props = pm; if (!HEADSET) { G.chunks.forEach(both); pm.forEach(both); }
  const sky = both(new THREE.Mesh(new THREE.SphereGeometry(100, 24, 12), skyMat())); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
  G.rain = rain(HEADSET ? 1800 : 3200); G.rain.renderOrder = 6; scene.add(G.rain);

  const at = (Q.get('at') || '').split(',').map(Number); rig.position.set(at.length > 1 ? at[0] : W.start[0], 0, at.length > 1 ? at[1] : W.start[2]); rig.rotation.y = +(Q.get('yaw') || 0) * Math.PI / 180;
  renderer.compile(scene, camera); G.ready = true; $('load').style.display = 'none'; $('go').style.display = ''; if (navigator.xr) navigator.xr.isSessionSupported('immersive-vr').then((ok) => { if (ok) $('vr').style.display = ''; });
  renderer.setAnimationLoop(frame);
}

// the screen's lens: bloom over the lamps
let composer, bloom;
function lens() { const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }); composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, camera)); bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), +(Q.get('bloom') || 0.5), 0.75, 1.0); composer.addPass(bloom); composer.addPass(new OutputPass()); composer.setSize(innerWidth, innerHeight); }
if (!Q.has('nolens')) lens();
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); composer?.setSize(innerWidth, innerHeight); });

// walking: keys and the mouse on a screen, the sticks in a headset
const keys = {}, snd = new Sound(BASE); let pitch = 0, snap = 0, stepD = 0;
addEventListener('keydown', (e) => { keys[e.code] = 1; }); addEventListener('keyup', (e) => { keys[e.code] = 0; });
renderer.domElement.addEventListener('click', () => { if (G.ready && !renderer.xr.isPresenting) renderer.domElement.requestPointerLock?.(); });
document.addEventListener('pointerlockchange', () => { $('ui').style.display = document.pointerLockElement ? 'none' : ''; });
addEventListener('mousemove', (e) => { if (document.pointerLockElement !== renderer.domElement) return; rig.rotation.y -= e.movementX * 0.0022; pitch = Math.max(-1.4, Math.min(1.4, pitch - e.movementY * 0.0022)); camera.rotation.x = pitch; });
$('go').onclick = () => { snd.start(G.world.hums); renderer.domElement.requestPointerLock?.(); };
$('vr').onclick = async () => { snd.start(G.world.hums); const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] }); camera.position.y = 0; camera.rotation.set(0, 0, 0); await renderer.xr.setSession(s); $('ui').style.display = 'none'; s.addEventListener('end', () => { camera.position.y = 1.62; $('ui').style.display = ''; }); };
const inside = (x, z) => G.world.walk.some((r) => x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]);
const head = new THREE.Vector3(), fwd = new THREE.Vector3();
function move(dt) {
  let mx = 0, mz = 0, run = keys.ShiftLeft ? 2.2 : 1; const xr = renderer.xr.isPresenting;
  if (xr) { for (const src of renderer.xr.getSession().inputSources) { const a = src.gamepad?.axes; if (!a || a.length < 4) continue; if (src.handedness === 'left') { mx += a[2]; mz += a[3]; } else { if (Math.abs(a[2]) > 0.6) { if (!snap) { rig.rotation.y -= Math.sign(a[2]) * Math.PI / 6; snap = 1; } } else if (Math.abs(a[2]) < 0.3) snap = 0; if (Math.abs(a[3]) > 0.5 && Math.abs(a[2]) < 0.4) mz += a[3]; } } }
  else { mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0); mz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0); }
  const cam = xr ? renderer.xr.getCamera() : camera; cam.getWorldPosition(head); cam.getWorldDirection(fwd); fwd.y = 0; if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1); fwd.normalize();
  const l = Math.hypot(mx, mz); if (l > 0.15) { const k = Math.min(1, l) / l * 1.5 * run * dt, dx = (-fwd.z * mx - fwd.x * mz) * k, dz = (fwd.x * mx - fwd.z * mz) * k;
    if (inside(head.x + dx, head.z)) rig.position.x += dx; if (inside(head.x, head.z + dz)) rig.position.z += dz; stepD += Math.hypot(dx, dz); if (stepD > 0.75) { stepD = 0; snd.step(); } }
  snd.listen(head, fwd);
}
G.goTo = (x, z, yaw = 0) => { rig.position.set(x, 0, z); rig.rotation.y = yaw * Math.PI / 180; };

// the frame governor: a headset that runs late gives up the mirror's sharpness, then the mirror, then half the rain
let acc = 0, cnt = 0, late = 0;
function govern(dt) {
  if (!renderer.xr.isPresenting || Q.has('nogovern')) return; acc += dt; if (++cnt < 90) return; const avg = acc / cnt; acc = cnt = 0; late = avg > 1 / 72 * 1.12 ? late + 1 : 0; if (late < 2 || G.level >= 3) return; late = 0; G.level++;
  if (G.level === 1) mirrorSize(256); if (G.level === 2) { mirror.on = false; G.groundM.uniforms.uReflOn.value = 0; } if (G.level === 3) G.rain.geometry.setDrawRange(0, G.rain.geometry.index.count / 2);
}
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(0.05, clock.getDelta()); U.uTime.value += dt; move(dt); G.rain.material.uniforms.uHead.value.copy(head); govern(dt);
  if (renderer.xr.isPresenting || !composer) renderer.render(scene, camera); else composer.render(dt);
  G.info = { draws: renderer.info.render.calls, tris: renderer.info.render.triangles }; renderer.info.reset(); G.frames = (G.frames || 0) + 1;
}
G.stats = () => ({ ...G.info, meshes: scene.children.filter((o) => o.isMesh).map((o) => Math.round(o.geometry.index.count / 3)).join(' '), lights: G.world.lights.length, glows: G.world.glows.length, props: G.world.props.length, chunks: G.chunks.length, vol: G.vol, bakeMs: Math.round(G.bakeMs), level: G.level, mirror: mirror.on ? mirror.size : 0 });
start().catch((e) => { say('could not start: ' + e.message); console.error(e); });
