// FOURTH & LONG's players: Microsoft Rocketbox men on Rocketbox's recorded run, walk, stand and crouch (COLD BORE's files, /sniper-assets/p/, MIT), dressed here as football players: the cloth recoloured by which bone a point hangs on (jersey, pants, socks, cleats, bare forearms), a helmet with a face mask on the head bone, shoulder pads and numbers on the spine
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const BASE = '/sniper-assets/p/', BODIES = ['Male_Adult_08', 'Male_Adult_05'], MOVES = ['run', 'walk', 'idle', 'crouch'], FACE = /Bip01_[LRM][A-Z][a-z]|Eye|Jaw|Tongue|Finger/, TALL = 1.86, RUNV = 3.6, WALKV = 1.35;
// each side's kit: jersey, pants, socks, helmet, the helmet's stripe, the numbers
export const KIT = [{ name: 'HOME', css: '#17409a', jersey: 0x17409a, pants: 0xe9e9e4, sock: 0x17409a, helmet: 0xe9e9e4, stripe: 0x17409a, mask: 0x8a8d92, num: '#ffffff' }, { name: 'AWAY', css: '#a31621', jersey: 0xecece6, pants: 0xa31621, sock: 0xa31621, helmet: 0xa31621, stripe: 0xecece6, mask: 0x8a8d92, num: '#a31621' }];
// the parts of a uniform a player may colour, and the colours offered for each
export const PARTS = ['helmet', 'mask', 'jersey', 'num', 'stripe', 'pants', 'sock'], SWATCH = [0xe9e9e4, 0x101216, 0x8a8d92, 0x17409a, 0x0b1f4a, 0x3aa0e0, 0xa31621, 0x5a0f1c, 0xe86a10, 0xf2c21a, 0x1f6a3a, 0x0e3b2a, 0x5a2d91, 0x7a5a3a, 0xc8a24a];
const UPPER = { stiff: 1 }, A = { body: [], clip: {}, move: {}, ok: false }, lin = (hex) => new THREE.Color(hex);

// what a point of the cloth is, by the bone that holds it: 1 jersey, 2 pants, 3 bare skin (forearm, neck), 4 sock, 5 cleat, 6 sleeve (the upper arm: jersey to the stripe, bare below it)
function zoneOf(name) { return /Spine|Clavicle/.test(name) ? 1 : /UpperArm/.test(name) ? 6 : /Pelvis|Thigh/.test(name) ? 2 : /Forearm|Neck/.test(name) ? 3 : /Calf/.test(name) ? 4 : /Foot|Toe/.test(name) ? 5 : 0; }
// the body's cloth, recoloured: the photograph's folds and shade are kept, its colour is the kit's
// aRest is where the point is on the body stood at rest: how far out to the side, how high (both in body heights), and how squarely it faces outward: a sleeve ends in a stripe and bare arm, the pants carry a stripe down the outside, the sock is white below the calf
function dress(src, T) {
  const m = new THREE.MeshLambertMaterial({ map: src.map, side: THREE.FrontSide }), U = T.U;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aZone; attribute vec3 aRest; varying float vZone; varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZone = aZone; vRest = aRest;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vZone; varying vec3 vRest; uniform vec3 uJ, uP, uK, uS;').replace('#include <map_fragment>', `#include <map_fragment>
      { float l = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)), sh = 0.8 + 0.34 * smoothstep(0.0, 0.5, l); vec3 skin = vec3(0.36, 0.23, 0.15) * (0.8 + 0.5 * l);
        if (vZone > 5.5) diffuseColor.rgb = vRest.x > 0.205 ? skin : vRest.x > 0.182 ? uS * sh : uJ * sh;
        else if (vZone > 4.5) diffuseColor.rgb = vec3(0.03) + 0.1 * l; else if (vZone > 3.5) diffuseColor.rgb = (vRest.y < 0.13 ? vec3(0.9) : vRest.y < 0.15 ? uS : uK) * sh; else if (vZone > 2.5) diffuseColor.rgb = skin;
        else if (vZone > 1.5) diffuseColor.rgb = (vRest.z > 0.9 && vRest.y < 0.5 ? uS : uP) * sh; else if (vZone > 0.5) diffuseColor.rgb = uJ * sh; }`); };
  m.customProgramCacheKey = () => 'fb-kit'; return m;
}
function numbers(kit, c = document.createElement('canvas')) {   // every number 0..99 on its jersey's colour, one picture a side; the corner is plain white
  c.width = c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#' + lin(kit.jersey).getHexString(); g.fillRect(0, 0, 1024, 1024); g.fillStyle = kit.num; g.font = '900 78px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let n = 1; n < 100; n++) g.fillText(String(n), (n % 10) * 102.4 + 51.2, Math.floor(n / 10) * 102.4 + 54); g.fillStyle = '#fff'; g.fillRect(0, 0, 100, 100); return c;
}
// the gear's material: each point of the helmet and pads is marked with which part it is (its colour's red; green 0), and takes that part's colour from the side's kit, so a part is recoloured without rebuilding anything
const PART = { helmet: 0, stripe: 1, mask: 2, jersey: 3 };
function gearMat(T) { const m = new THREE.MeshPhongMaterial({ vertexColors: true, map: T.num, specular: 0x555555, shininess: 55 }); m.onBeforeCompile = (s) => { s.uniforms.uPart = T.G.uPart; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uPart[4];').replace('#include <color_fragment>', '#include <color_fragment>\nif (vColor.g < 0.5) diffuseColor.rgb = uPart[int(vColor.r * 8.0 + 0.5)];'); }; m.customProgramCacheKey = () => 'fb-gear'; return m; }
// the colour a side is shown by on the boards and the end zone: its jersey's, or its pants' when the jersey is too pale to carry white letters
const cssOf = (k) => { const j = lin(k.jersey), hsl = j.getHSL({}); return '#' + (hsl.l > 0.6 ? lin(k.pants) : j).getHexString(); };
// a side's colours put where its materials read them
function paint(T) { const k = T.k; T.U.uJ.value.set(k.jersey); T.U.uP.value.set(k.pants); T.U.uK.value.set(k.sock); T.U.uS.value.set(k.stripe); ['helmet', 'stripe', 'mask', 'jersey'].forEach((n, i) => T.G.uPart.value[i].set(k[n])); numbers(k, T.num.image); T.num.needsUpdate = true; k.css = cssOf(k); }
export function setKit(side, part, hex) { KIT[side][part] = part === 'num' ? '#' + lin(hex).getHexString() : hex; KIT[side].css = cssOf(KIT[side]); if (A.kit) paint(A.kit[side]); }
const tone = (g, part, uv) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { if (part === 'white') col.fill(1, i * 3, i * 3 + 3); else col[i * 3] = PART[part] / 8; } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (!uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2).fill(0.04), 2)); return g; };
function helmetGeo(kit) {
  const P = [tone(new THREE.SphereGeometry(0.128, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.68).scale(1, 1.04, 1.14), 'helmet'), tone(new THREE.BoxGeometry(0.028, 0.012, 0.25).translate(0, 0.131, -0.005), 'stripe')];
  for (const s of [-1, 1]) P.push(tone(new THREE.SphereGeometry(0.05, 8, 6).scale(0.5, 1.3, 1).translate(s * 0.112, -0.035, 0.03), 'helmet'));          // ear pieces
  for (const [y, r] of [[-0.03, 0.118], [-0.065, 0.112], [-0.1, 0.1]]) P.push(tone(new THREE.TorusGeometry(r, 0.0065, 5, 14, Math.PI).rotateX(Math.PI / 2).translate(0, y, 0.045), 'mask'));   // the mask's bars
  P.push(tone(new THREE.CylinderGeometry(0.006, 0.006, 0.075, 5).translate(0, -0.065, 0.158), 'mask'));
  return mergeGeometries(P);
}
// the helmet seen from far off: the shell and its stripe, no mask
function helmetFar(kit) { return mergeGeometries([tone(new THREE.SphereGeometry(0.128, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.68).scale(1, 1.04, 1.14), 'helmet'), tone(new THREE.BoxGeometry(0.028, 0.012, 0.25).translate(0, 0.131, -0.005), 'stripe')]); }
// a body for far off: points that share a small cell, a part of the kit and the bone that holds them become one point, and the triangles that close up are dropped (a fifth of the triangles; its bones, cloth and picture as they were)
export function thin(g, cell) {
  const P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, Z = g.attributes.aZone, I = g.index, map = new Map(), to = new Int32Array(P.count), keep = [];
  for (let i = 0; i < P.count; i++) { let w = 0, k = 0; for (let j = 0; j < 4; j++) if (SW.getComponent(i, j) > w) { w = SW.getComponent(i, j); k = SI.getComponent(i, j); }
    const key = Math.round(P.getX(i) / cell) + ',' + Math.round(P.getY(i) / cell) + ',' + Math.round(P.getZ(i) / cell) + ',' + (Z ? Z.getX(i) : 0) + ',' + k; let n = map.get(key); if (n === undefined) { n = keep.length; map.set(key, n); keep.push(i); } to[i] = n; }
  const out = new THREE.BufferGeometry(), idx = []; for (let i = 0; i < I.count; i += 3) { const a = to[I.getX(i)], b = to[I.getX(i + 1)], c = to[I.getX(i + 2)]; if (a !== b && b !== c && a !== c) idx.push(a, b, c); }
  for (const name in g.attributes) { const A = g.attributes[name], n = A.itemSize, arr = new A.array.constructor(keep.length * n); keep.forEach((v, j) => { for (let c = 0; c < n; c++) arr[j * n + c] = A.array[v * n + c]; }); out.setAttribute(name, new THREE.BufferAttribute(arr, n, A.normalized)); }
  out.setIndex(idx); return out;
}
function torsoGeo(kit, n) {
  const pad = mergeGeometries([tone(new THREE.SphereGeometry(1, 14, 8).scale(0.2, 0.085, 0.155), 'jersey'), ...[-1, 1].map(sd => tone(new THREE.SphereGeometry(1, 10, 7).scale(0.115, 0.07, 0.135).rotateZ(-sd * 0.3).translate(sd * 0.205, -0.02, 0), 'jersey')), ...[-1, 1].map(sd => tone(new THREE.TorusGeometry(0.112, 0.012, 5, 14).scale(1, 1, 1.2).rotateY(Math.PI / 2).rotateZ(-sd * 0.3).translate(sd * 0.215, -0.02, 0), 'stripe'))]), u = (n % 10) / 10, v = 1 - Math.floor(n / 10) / 10, tile = (z, ry) => { const p = new THREE.PlaneGeometry(0.2, 0.2).rotateY(ry).translate(0, -0.2, z), uv = p.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, u + uv.getX(i) * 0.1, v - 0.1 + uv.getY(i) * 0.1); return tone(p, 'white', true); };
  return mergeGeometries([pad, tile(0.135, 0), tile(-0.14, Math.PI)]);
}

export async function loadPlayers() {
  const gl = new GLTFLoader(), jobs = [];
  for (const n of BODIES) jobs.push(gl.loadAsync(BASE + n + '.glb').then((g) => { g.scene.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g.scene); A.body.push({ scene: g.scene, fit: TALL / (b.max.y - b.min.y), tall: b.max.y - b.min.y, top: b.max.y }); }));
  // each motion kept as turns of the body's bones and the hips' rise, its run held in place (as COLD BORE keeps them)
  for (const c of MOVES) jobs.push(gl.loadAsync(BASE + 'a_m_' + c + '.glb').then((g) => { const clip = g.animations[0], keep = [];
    for (const t of clip.tracks) { if (FACE.test(t.name)) continue; if (t.name.endsWith('.quaternion')) keep.push(t); else if (/Pelvis\.position$/.test(t.name)) { const v = t.values, n = v.length / 3; for (let a = 0; a < 3; a++) { const d = v[(n - 1) * 3 + a] - v[a]; if (Math.abs(d) > 8) for (let i = 0; i < n; i++) v[i * 3 + a] = v[a] + (v[i * 3 + a] - v[a] - d * i / (n - 1)); } keep.push(t); } }
    clip.tracks = keep; clip.name = c; A.clip[c] = clip; }));
  // the recorded moves (tools/football-moves.mjs): Quaternius' clips on these bodies' own bones; those in UPPER are also kept as the trunk and arms alone, to play over the legs' own run
  jobs.push(fetch('/football-assets/moves.json').then(r => r.ok ? r.json() : null).then((M) => { if (!M) return; const raw = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Int16Array(u.buffer); };
    for (const name in M.clips) { const c = M.clips[name], q = raw(c.q), nb = M.bones.length, times = Float32Array.from({ length: c.n }, (_, i) => i * c.dur / (c.n - 1)), tracks = [], up = [];
      M.bones.forEach((bn, bi) => { const v = new Float32Array(c.n * 4); for (let f = 0; f < c.n; f++) for (let k = 0; k < 4; k++) v[f * 4 + k] = q[(f * nb + bi) * 4 + k] / 32767; const t = new THREE.QuaternionKeyframeTrack(bn + '.quaternion', times, v); tracks.push(t); if (/Spine1|Spine2|Neck|Head|Clavicle|UpperArm|Forearm|Hand/.test(bn)) up.push(t); });
      tracks.push(new THREE.VectorKeyframeTrack('Bip01_Pelvis.position', times, Float32Array.from(c.p)));
      A.move[name] = { clip: new THREE.AnimationClip(name, c.dur, UPPER[name] ? up : tracks), loop: !!c.loop, dur: c.dur, upper: !!UPPER[name] }; } }).catch(() => {}));
  await Promise.all(jobs);
  A.kit = KIT.map(k => ({ k, num: new THREE.CanvasTexture(numbers(k)), helm: helmetGeo(k), helmFar: helmetFar(k), mats: new Map(), U: { uJ: { value: lin(0) }, uP: { value: lin(0) }, uK: { value: lin(0) }, uS: { value: lin(0) } }, G: { uPart: { value: [lin(0), lin(0), lin(0), lin(0)] } } }));
  for (const t of A.kit) { t.num.colorSpace = THREE.SRGBColorSpace; t.num.anisotropy = 4; t.gear = gearMat(t); paint(t); }
  // which part of the kit each point of each body is: by the bone that holds it most
  for (const b of A.body) b.scene.traverse((m) => { if (!m.isSkinnedMesh) return; const g = m.geometry, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, z = new Float32Array(SI.count), cloth = /body/.test(m.material.name);
    if (cloth) for (let i = 0; i < SI.count; i++) { let w = 0, k = 0; for (let j = 0; j < 4; j++) if (SW.getComponent(i, j) > w) { w = SW.getComponent(i, j); k = SI.getComponent(i, j); } z[i] = zoneOf(m.skeleton.bones[k].name); }
    g.setAttribute('aZone', new THREE.BufferAttribute(z, 1)); if (!g.boundingBox) g.computeBoundingBox(); { m.updateMatrixWorld(true); const P = g.attributes.position, N = g.attributes.normal, r = new Float32Array(P.count * 3), v = new THREE.Vector3(), nv = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld), bx = new THREE.Box3().setFromObject(b.scene), H = bx.max.y - bx.min.y, cx = (bx.min.x + bx.max.x) / 2;
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); nv.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); r[i * 3] = Math.abs(v.x - cx) / H; r[i * 3 + 1] = (v.y - bx.min.y) / H; r[i * 3 + 2] = Math.sign(v.x - cx) * nv.x; } g.setAttribute('aRest', new THREE.BufferAttribute(r, 3)); } const far = thin(g, (g.boundingBox.max.y - g.boundingBox.min.y + g.boundingBox.max.z - g.boundingBox.min.z + g.boundingBox.max.x - g.boundingBox.min.x) / 62); g.userData.far = far; A.tris = A.tris || [0, 0]; A.tris[0] += g.index.count / 3; A.tris[1] += far.index.count / 3; });
  A.ok = true;
}
// one player (yards: he is made a yard-world's size). coach: a man in his own clothes, no kit
export function makePlayer(side, number, o = {}) {
  const src = A.body[(o.coach ? 1 : number) % A.body.length], T = A.kit[side], g = new THREE.Group(), body = SkeletonUtils.clone(src.scene); g.rotation.order = 'YXZ';
  const parts = [];
  body.traverse((m) => { if (!m.isMesh) return; m.frustumCulled = false; m.castShadow = !o.coach; if (m.geometry.userData.far && !o.coach) parts.push([m, m.geometry, m.geometry.userData.far]); if (o.coach) { m.material = new THREE.MeshLambertMaterial({ map: m.material.map, transparent: m.material.transparent, alphaTest: 0.4 }); return; }
    if (m.material.transparent || /opacity|hair/i.test(m.material.name)) { m.visible = false; return; }
    let k = T.mats.get(m.material); if (!k) { k = dress(m.material, T); T.mats.set(m.material, k); } m.material = k; });
  body.updateMatrixWorld(true);
  if (!o.coach) { const head = body.getObjectByName('Bip01_Head'), neck = body.getObjectByName('Bip01_Neck'), hp = head.getWorldPosition(new THREE.Vector3()), np = neck.getWorldPosition(new THREE.Vector3()), s = src.tall / 1.78;   // the gear is sized by the body's own height, the helmet set by the top of its head
    const put = (bone, geo, x, y, z) => { const m = new THREE.Mesh(geo, T.gear); m.castShadow = true; m.position.set(x, y, z); m.scale.setScalar(s); m.frustumCulled = false; m.updateMatrixWorld(true); bone.attach(m); return m; };
    parts.push([put(head, T.helm, hp.x, src.top - 0.118 * s, hp.z + 0.018 * s), T.helm, T.helmFar]); put(neck.parent, torsoGeo(T.k, number), np.x, np.y - 0.03 * s, np.z - 0.012 * s); }
  body.scale.multiplyScalar(src.fit / 0.9144); g.add(body);
  const rh = body.getObjectByName('Bip01_R_Hand');
  const mixer = new THREE.AnimationMixer(body), acts = {}, wt = {}; for (const c of MOVES) { acts[c] = mixer.clipAction(A.clip[c]); acts[c].play(); acts[c].setEffectiveWeight(0); wt[c] = 0; } let cur = 'idle', one = '', oneT = 0; acts.idle.setEffectiveWeight(1); wt.idle = 1; mixer.update(Math.random() * 2);
  const act = (n) => { if (acts[n]) return acts[n]; const m = A.move[n]; if (!m) return null; const a = acts[n] = mixer.clipAction(m.clip); a.setLoop(m.loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true; a.play(); a.setEffectiveWeight(0); wt[n] = 0; return a; };
  // the throw, made on his own bones: the arm cocked by the ear, whipped through, across the body; each bone turned to point where that moment wants it, over whatever the motion left
  const arm = o.coach ? null : ['Bip01_R_UpperArm', 'Bip01_R_Forearm', 'Bip01_R_Hand', 'Bip01_Spine1'].map(n => body.getObjectByName(n)); let thr = null, far = false;
  const KEY = [[[-0.72, 0.38, -0.58], [-0.12, 0.96, -0.24], 0.5], [[-0.4, 0.62, 0.68], [-0.15, 0.72, 0.68], -0.35], [[0.3, -0.25, 0.92], [0.42, -0.5, 0.76], -0.6]], _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _w = new THREE.Quaternion(), _p = new THREE.Quaternion(), mixv = (i, k, u, out) => out.set(...KEY[i][k]).lerp(_b.set(...KEY[i + 1][k]), u).normalize();
  const point = (bone, child, dir, w) => { bone.getWorldPosition(_a); child.getWorldPosition(_b); _b.sub(_a).normalize(); _q.setFromUnitVectors(_b, dir); bone.getWorldQuaternion(_w); bone.parent.getWorldQuaternion(_p); _q.multiply(_w); _p.invert().multiply(_q); bone.quaternion.slerp(_p, w); bone.updateMatrixWorld(true); };
  const pose = () => { if (!thr || !arm || !arm[0]) return; const T = thr.t, cock = thr.hold ? Math.min(1, T / 0.16) : 1, u = thr.hold ? 0 : Math.min(1, T / 0.3), seg = u < 0.42 ? 0 : 1, f = seg ? (u - 0.42) / 0.58 : u / 0.42, w = thr.hold ? cock : u < 0.8 ? 1 : (1 - u) / 0.2;
    g.updateMatrixWorld(true); g.getWorldQuaternion(_w); const gq = _w.clone(); if (arm[3]) { arm[3].rotateY((KEY[seg][2] + (KEY[seg + 1][2] - KEY[seg][2]) * f) * 0.5 * w); arm[3].updateMatrixWorld(true); }
    point(arm[0], arm[1], mixv(seg, 0, f, _d).applyQuaternion(gq), w); point(arm[1], arm[2], mixv(seg, 1, f, _d).applyQuaternion(gq), w); };
  return { g, body, tris: A.tris,
    // far: the body thinned and the helmet plain
    get far() { return far; },
    lod(on) { if (on === far) return; far = on; for (const [m, hi, lo] of parts) m.geometry = on ? lo : hi; },
    // hold: the arm cocked and kept there; then throw() whips it through
    wind() { if (!thr || !thr.hold) thr = { t: 0, hold: true }; }, throw() { thr = { t: 0, hold: false }; }, relax() { if (thr && thr.hold) thr = null; },
    // how he moves: v in yards a second; set: crouched at the line; move: a recorded move played now (o.at: seconds into it, o.rate: its speed), over the whole body or, for those in UPPER, the trunk and arms
    update(dt, v, set, still, move = '', o = {}) { const mps = v * 0.9144, fast = mps > 6.2 && act('sprint'), want = still ? cur : set && mps < 0.5 ? 'crouch' : fast ? 'sprint' : mps > 2.4 ? 'run' : mps > 0.45 ? 'walk' : 'idle';
      if (want !== cur) { if (wt[want] < 0.02) acts[want].time = 0; cur = want; }
      if (move && !act(move)) move = ''; if (move !== one) { one = move; oneT = 0; if (move) { const a = acts[move]; a.reset(); a.time = Math.min(o.at || 0, A.move[move].dur - 0.01); a.play(); } } if (one) { acts[one].timeScale = o.rate || 1; oneT += dt; }
      const whole = one && !A.move[one].upper, k = Math.min(1, dt * (whole ? 16 : 9)); for (const n in wt) { const to = n === one ? (whole ? 1 : 9) : n === cur ? (whole ? 0 : 1) : 0; wt[n] += (to - wt[n]) * k; if (wt[n] < 0.004 && to === 0) wt[n] = 0; acts[n].setEffectiveWeight(wt[n]); }
      acts.run.timeScale = Math.min(2.1, Math.max(0.7, mps / RUNV)); acts.walk.timeScale = Math.min(1.8, Math.max(0.6, mps / WALKV)); if (acts.sprint) acts.sprint.timeScale = Math.min(1.5, Math.max(0.8, mps / 7.2)); if (!still) mixer.update(dt); if (thr) { thr.t += dt; if (!thr.hold && thr.t > 0.3) thr = null; else pose(); } },
    get moving() { return one; }, hand(v) { return rh ? rh.getWorldPosition(v) : null; }, has: (n) => A.move[n] ? A.move[n].dur : 0 };
}
export const playersReady = () => A.ok;
