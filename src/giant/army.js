// GIANT's army: an alert that rises with what you break, and what it sends against you (police cars, WAR TABLE's Apache gunships, HULL DOWN's tanks up the avenues, SKY ACES' F-16s on missile runs); their shots take time to arrive and cost you health, a miss wrecks the city; a fist, a leg or a thrown block destroys them; your health, your fall and the score
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { roads } from './life.js';

const BASE = '/giant-assets/', SOUNDS = ['gun_out.mp3', 'boom.mp3', 'boom_far.mp3', 'tracks.mp3', 'clang.mp3', 'missile.mp3', 'flyby.mp3', 'vulcan.mp3', 'explosion2.mp3', 'heli.mp3', 'shot.mp3', 'hit.mp3'];
const KP = 0, KH = 1, KT = 2, KJ = 3, NAME = ['police', 'heli', 'tank', 'jet'], POOL = [9, 7, 9, 3], BIG = [1.3, 1.25, 1.35, 1.3], RAD = [4.2, 10, 6.5, 11], CY = [.75, 0, 1.2, 0];
// how many of each may be out at each alert level, the heat each level takes, and the seconds of calm before anything comes
const CAPS = [[0, 0, 0, 0], [3, 0, 0, 0], [4, 2, 0, 0], [5, 3, 3, 0], [6, 4, 5, 1], [6, 4, 6, 2]], HEAT = [12, 70, 170, 300, 460], CALM = 22, WORD = ['', 'POLICE', 'GUNSHIPS', 'ARMOUR', 'AIR STRIKE', 'EVERYTHING THEY HAVE'];
// shots: 0 a police round, 1 a gunship's cannon, 2 a tank shell, 3 a missile, 4 a rocket: [speed, harm, seconds, width, length, colour, blast]
const SK = [[320, .06, 1.3, .22, 10, [1.6, 1.4, .8], 0], [430, .22, 1.4, .34, 18, [1.8, 1, .3], 0], [240, 4, 4, .8, 12, [1.7, 1, .4], 5.5], [170, 9, 10, 1.2, 8, [.9, .9, .9], 8], [250, 2.5, 3, .9, 6, [1.6, 1.2, .7], 4.5]];

export function buildArmy(c) {
  const { scene, rig, camera, renderer, NY, head, headV, G, Q, S, inside, shoreDist, LOOK, spawn, puff, staticAt, strike, hands, life } = c;
  const V = () => new THREE.Vector3(), clamp = (x, a, b) => x < a ? a : x > b ? b : x, UP = new THREE.Vector3(0, 1, 0), RD = roads(NY), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const _m = new THREE.Matrix4(), _b = new THREE.Matrix4(), _t = new THREE.Matrix4(), _r = new THREE.Matrix4(), _p = V(), _s = V(), _d = V(), _a = V(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _c = new THREE.Color(), _v4 = new THREE.Vector4(), FWD = new THREE.Vector3(0, 0, 1);
  let seed = 0x1234567; const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const A = { on: false, auto: !(Q.has('peace') || Q.has('noarmy') || Q.has('hold')), level: 0, best: 0, heat: 0, hp: 100, dead: false, deadT: 0, t: 0, quiet: 0, since: 99, flash: 0, shake: 0, kills: [0, 0, 0, 0], live: [0, 0, 0, 0], down0: 0, cr0: 0, spT: 0, own: false, god: false, say: '', sayT: 0, end: null, hits: 0 };

  // ---- what they look like: one instanced mesh a part, a box until its model comes (and if it never does)
  const P = {}, box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const part = (name, cap, geo, col) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: col }), cap); m.frustumCulled = false; m.visible = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < cap; i++) { m.setMatrixAt(i, ZERO); m.setColorAt(i, _c.setRGB(1, 1, 1)); } scene.add(m); P[name] = m; return m; };
  part('car', POOL[KP], box(1.9, 1.3, 4.7, 0, .85, 0), 0xe8eaf0); part('hull', POOL[KT], box(3.5, 1.3, 7.4, 0, .95, 0), 0x4a5238); part('turret', POOL[KT], box(2.6, .9, 3.6, 0, 2.05, -.2), 0x444c34); part('gun', POOL[KT], box(.3, .3, 5.2, 0, 0, 2.6), 0x3a402c);
  part('heli', POOL[KH], mergeGeometries([box(2.4, 2.8, 9, 0, 0, 1), box(.7, .9, 8, 0, .6, -6.5)]), 0x3c4234); part('rotor', POOL[KH], box(14.6, .12, .5), 0x1a1a1c); part('tail', POOL[KH], box(.12, 2.8, .3), 0x1a1a1c);
  part('jet', POOL[KJ], mergeGeometries([box(1.5, 1.5, 15), box(9.5, .25, 4, 0, 0, -1.5), box(.25, 3, 2.6, 0, 1.6, -6)]), 0x8a9098);
  const bars = new THREE.InstancedMesh(box(.8, .34, .5), new THREE.MeshBasicMaterial({ fog: false, toneMapped: false }), POOL[KP] * 2); bars.frustumCulled = false; bars.visible = false; for (let i = 0; i < POOL[KP] * 2; i++) { bars.setMatrixAt(i, ZERO); bars.setColorAt(i, _c.setRGB(1, 0, 0)); } scene.add(bars);
  const TRUN = V().set(.046, 1.69, 1.18), HUB = V().set(0, 1.5, 0), HAX = V().set(0, 1, 0), TUB = V().set(.5, 1.2, -10.5), TAX = V().set(1, 0, 0), NOSE = [0, 2, 3.6, 0];
  // a model's meshes, each with its place in the model worked into its points
  const bake = (root, F) => { root.updateMatrixWorld(true); const out = []; root.traverse(o => { if (!o.isMesh) return; const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); if (F) g.applyMatrix4(F); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); out.push({ g, o, n: o.name + ' ' + (o.parent ? o.parent.name : '') }); }); return out; };
  const skin = (o, extra) => new THREE.MeshLambertMaterial({ map: o.material.map || null, color: o.material.map ? 0xffffff : o.material.color ? o.material.color.clone() : 0xffffff, ...extra });
  // fewer triangles for a thing seen from a hundred metres up: points that fall in the same small cell become one
  const thin = (g, cell) => { const p = g.attributes.position, uv = g.attributes.uv, ix = g.index, n = ix ? ix.count : p.count, map = new Map(), Pn = [], Un = [], I = [];
    const at = (i) => { const v = ix ? ix.getX(i) : i, x = p.getX(v), y = p.getY(v), z = p.getZ(v), k = Math.round(x / cell) + ',' + Math.round(y / cell) + ',' + Math.round(z / cell); let j = map.get(k); if (j === undefined) { j = Pn.length / 3; map.set(k, j); Pn.push(x, y, z); if (uv) Un.push(uv.getX(v), uv.getY(v)); } return j; };
    for (let i = 0; i < n; i += 3) { const a = at(i), b = at(i + 1), d = at(i + 2); if (a !== b && b !== d && a !== d) I.push(a, b, d); }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(Pn, 3)); if (uv) o.setAttribute('uv', new THREE.Float32BufferAttribute(Un, 2)); o.setIndex(I); o.computeVertexNormals(); return o; };
  const set = (name, geo, mat) => { const m = P[name]; m.geometry.dispose(); m.geometry = geo; m.material.dispose(); m.material = mat; };
  const load = (f, fn) => new GLTFLoader().load(BASE + f, g => { try { fn(g); A.models = (A.models || 0) + 1; } catch (e) { console.warn('army model', f, e); } }, undefined, () => {});
  const centre = (g, out) => { g.computeBoundingBox(); return g.boundingBox.getCenter(out); }, thinAxis = (g, out) => { const s = g.boundingBox.getSize(_s); return out.set(s.x <= s.y && s.x <= s.z ? 1 : 0, s.y < s.x && s.y <= s.z ? 1 : 0, s.z < s.x && s.z < s.y ? 1 : 0); };
  // HULL DOWN's Challenger 2: hull, turret, gun (it faces -z as made; the gun is made at the origin and belongs at the trunnion)
  load('tank.glb', g => { const F = new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, -.33, 0); for (const { g: geo, o, n } of bake(g.scene, F)) { const k = /turret/i.test(n) ? 'turret' : /gun/i.test(n) ? 'gun' : 'hull'; if (k === 'gun') geo.translate(0, .33, 0); set(k, k === 'gun' ? thin(geo, .1) : thin(geo, .13), skin(o)); } });
  // WAR TABLE's Apache: body, rotor, tail rotor; turned nose to +z by where its tail rotor is, the main rotor's hub over the middle
  load('gunship.glb', g => { const all = bake(g.scene), tl = all.find(q => /back_rotor/i.test(q.n)), ro = all.find(q => /rotor/i.test(q.n) && q !== tl), bd = all.find(q => q !== tl && q !== ro && !/hellfire/i.test(q.n)); if (!tl || !ro || !bd) return;
    const bc = centre(bd.g, V()), tc = centre(tl.g, V()), rc = centre(ro.g, V()), nx = bc.x - tc.x, nz = bc.z - tc.z, nl = Math.hypot(nx, nz) || 1, th = Math.atan2(-nx / nl, nz / nl), sz = bd.g.boundingBox.getSize(V()), sc = 17.5 / Math.max(sz.x, sz.z);
    const F = new THREE.Matrix4().makeScale(sc, sc, sc).multiply(new THREE.Matrix4().makeRotationY(th)).multiply(new THREE.Matrix4().makeTranslation(-rc.x, -bc.y, -rc.z)); for (const q of [bd, ro, tl]) q.g.applyMatrix4(F);
    centre(ro.g, HUB); thinAxis(ro.g, HAX); ro.g.translate(-HUB.x, -HUB.y, -HUB.z); centre(tl.g, TUB); thinAxis(tl.g, TAX); tl.g.translate(-TUB.x, -TUB.y, -TUB.z); bd.g.computeBoundingBox(); NOSE[KH] = bd.g.boundingBox.max.z * .8;
    set('heli', bd.g, skin(bd.o)); set('rotor', ro.g, skin(ro.o, { side: THREE.DoubleSide })); set('tail', tl.g, skin(tl.o, { side: THREE.DoubleSide })); });
  // SKY ACES' F-16 (its far model: painted by its points)
  load('jet.glb', g => { const q = bake(g.scene, new THREE.Matrix4().makeRotationY(Math.PI))[0], bc = centre(q.g, V()), sz = q.g.boundingBox.getSize(V()), sc = 15.5 / Math.max(sz.x, sz.z); q.g.translate(-bc.x, -bc.y, -bc.z).scale(sc, sc, sc); if (!q.g.attributes.normal) q.g.computeVertexNormals(); set('jet', q.g, new THREE.MeshLambertMaterial({ vertexColors: !!q.g.attributes.color })); });
  // COLD BORE's car, as a police car
  load('police.glb', g => { const q = bake(g.scene, new THREE.Matrix4().makeRotationY(Math.PI / 2))[0]; q.g = thin(q.g, .09); const bc = centre(q.g, V()), sz = q.g.boundingBox.getSize(V()), sc = 4.7 / Math.max(sz.x, sz.z); q.g.translate(-bc.x, -q.g.boundingBox.min.y, -bc.z).scale(sc, sc, sc); const m = skin(q.o); set('car', q.g, m); new THREE.TextureLoader().load(BASE + 'police.jpg', t => { t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; m.map = t; m.needsUpdate = true; }); });

  // ---- the units, in pools. on: 0 not there, 1 alive, 2 a gunship coming down, 3 a wreck (it rides a loose block of main.js's, so it falls, lies, is picked up and thrown like one)
  const U = [[], [], [], []], ALL = [];
  for (let k = 0; k < 4; k++) for (let i = 0; i < POOL[k]; i++) { const u = { k, i, on: 0, x: 0, y: 0, z: 0, wx: 0, wz: 0, vx: 0, vy: 0, vz: 0, v: 0, yaw: 0, pit: 0, rol: 0, ty: 0, tp: 0, ax: 0, hd: 0, g: { x: 0, z: 0, ax: 0 }, gx: 1e9, gz: 1e9, st: 0, t: 0, cool: 0, burst: 0, bt: 0, slot: 0, d: null, fire: 0, ft: 0, spin: 0, a: 0, R: 200, dir: 1, lift: 0, sq: 1, rec: 0, skew: 0, runT: 0, age: 0, blocked: 0, ox: 0, oz: 0, pa: 30, fm: 0, snd: 0, ln: 3.4 }; U[k].push(u); ALL.push(u); if (k === KP || k === KT) life.blocks.push(u); }
  const free = (u) => { u.on = 0; u.d = null; };
  const slotOf = (k) => { let u = U[k].find(q => !q.on); if (!u) { let old = null; for (const q of U[k]) if (q.on === 3 && (!old || q.age > old.age)) old = q; if (old) { if (old.d) old.d.dying = true; free(old); u = old; } } return u; };
  const begin = (u, x, y, z) => { u.on = 1; u.x = u.wx = x; u.y = y; u.z = u.wz = z; u.vx = u.vy = u.vz = u.v = 0; u.pit = u.rol = 0; u.st = 0; u.t = 0; u.cool = 1.5 + r() * 3; u.burst = 0; u.d = null; u.fire = 0; u.lift = 0; u.sq = 1; u.rec = 0; u.gx = u.gz = 1e9; u.age = 0; u.blocked = 0; u.fm = 0; u.snd = 0; u.slot = (A.slots = (A.slots | 0) + 1); u.runT = 10 + r() * 12; return u; };
  // somewhere on the roads, a way off from you, that is land
  const roadFar = (out, R0) => { for (let n = 0; n < 12; n++) { const sg = r() < .5 ? 1 : -1, R = R0 + r() * 130; if (n % 3 < 2) { const x = RD.ave(head.x + (r() - .5) * 700), z = head.z + sg * R; if (inside(x, z) && shoreDist(x, z) > 26) { out.x = x; out.z = z; out.ax = 0; out.hd = sg > 0 ? Math.PI : 0; return true; } } else { const z = RD.st(head.z + (r() - .5) * 500), x = head.x + sg * R; if (inside(x, z) && shoreDist(x, z) > 26) { out.x = x; out.z = z; out.ax = 1; out.hd = sg > 0 ? -Math.PI / 2 : Math.PI / 2; return true; } } } return false; };
  const _o = { x: 0, z: 0, ax: 0, hd: 0 };
  function send(k, x, y, z) { const u = slotOf(k); if (!u) return null;
    if (k === KP || k === KT) { if (x === undefined) { if (!roadFar(_o, 400)) return null; begin(u, _o.x, 0, _o.z); u.ax = _o.ax; u.hd = u.yaw = u.ty = _o.hd; } else { begin(u, x, 0, z); const av = RD.ave(x), sz = RD.st(z); if (Math.abs(av - x) <= Math.abs(sz - z)) { u.ax = 0; u.x = av; } else { u.ax = 1; u.z = sz; } u.hd = u.yaw = u.ty = Math.atan2(head.x - x, head.z - z); } u.tp = 0; }
    else if (k === KH) { const a = r() * 6.283; if (x === undefined) begin(u, head.x + Math.cos(a) * 800, head.y + 90, head.z + Math.sin(a) * 800); else begin(u, x, y, z); u.a = Math.atan2(u.z - head.z, u.x - head.x); u.dir = r() < .5 ? 1 : -1; u.R = 92 + (u.slot % 4) * 20; u.yaw = Math.atan2(head.x - u.x, head.z - u.z); u.st = 1; }
    else { const a = r() * 6.283; if (x === undefined) begin(u, head.x + Math.cos(a) * 4200, head.y + 420, head.z + Math.sin(a) * 4200); else begin(u, x, y, z); u.yaw = Math.atan2(head.x - u.x, head.z - u.z); u.ox = (r() - .5) * 60; u.oz = (r() - .5) * 60; u.pa = 22 + r() * 24; }
    return u; }

  // ---- fire, smoke and flashes: one cloud of points
  const FN = 520, FP = new Float32Array(FN * 3).fill(-9999), FC = new Float32Array(FN * 4), FS = new Float32Array(FN), FV = new Float32Array(FN * 3), FT = new Float32Array(FN), FL = new Float32Array(FN), FZ = new Float32Array(FN), FG = new Float32Array(FN), FK = new Uint8Array(FN); let fn = 0, fLive = 0;
  const fgeo = new THREE.BufferGeometry(); fgeo.setAttribute('position', new THREE.BufferAttribute(FP, 3).setUsage(THREE.DynamicDrawUsage)); fgeo.setAttribute('aCol', new THREE.BufferAttribute(FC, 4).setUsage(THREE.DynamicDrawUsage)); fgeo.setAttribute('aSize', new THREE.BufferAttribute(FS, 1).setUsage(THREE.DynamicDrawUsage));
  const fmat = new THREE.ShaderMaterial({ uniforms: { uH: { value: 300 }, uK: { value: 1 }, uFogC: { value: new THREE.Color() }, uFogD: { value: .0004 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'attribute vec4 aCol; attribute float aSize; uniform float uH, uK, uFogD; uniform vec3 uFogC; varying vec4 vC;\nvoid main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float d = gl_Position.w * uK, f = exp(-uFogD * uFogD * d * d); gl_PointSize = min(512.0, aSize * projectionMatrix[1][1] * uH / max(d, 1.0)); vC = vec4(mix(uFogC * aCol.a, aCol.rgb, f), aCol.a); }',
    fragmentShader: 'varying vec4 vC;\nvoid main(){ float q = 1.0 - smoothstep(0.15, 0.5, length(gl_PointCoord - 0.5)); gl_FragColor = vC * q; }' });
  const fx = new THREE.Points(fgeo, fmat); fx.frustumCulled = false; fx.visible = false; fx.renderOrder = 5; fx.onBeforeRender = (rn) => { rn.getCurrentViewport(_v4); fmat.uniforms.uH.value = _v4.w / 2; }; scene.add(fx);
  // kinds: 0 flame, 1 smoke, 2 a flash, 3 black smoke
  const emit = (k, x, y, z, vx, vy, vz, size, life, grow = 0) => { const i = fn = (fn + 1) % FN, o = i * 3; FP[o] = x; FP[o + 1] = y; FP[o + 2] = z; FV[o] = vx; FV[o + 1] = vy; FV[o + 2] = vz; FT[i] = FL[i] = life; FZ[i] = size; FG[i] = grow; FK[i] = k; };
  const blast = (x, y, z, s) => { emit(2, x, y, z, 0, 0, 0, s * 7, .14); for (let i = 0; i < 6; i++) emit(0, x + (r() - .5) * s, y + (r() - .5) * s, z + (r() - .5) * s, (r() - .5) * s * 3, r() * s * 2.5, (r() - .5) * s * 3, s * (1.6 + r() * 1.6), .35 + r() * .4, s * 2); for (let i = 0; i < 5; i++) emit(1, x + (r() - .5) * s * 1.5, y + r() * s, z + (r() - .5) * s * 1.5, (r() - .5) * s, 2 + r() * s * .8, (r() - .5) * s, s * (2 + r() * 2), 1.8 + r() * 1.8, s * 1.6); };
  function fxStep(dt) { fLive = 0; for (let i = 0; i < FN; i++) { if (FT[i] <= 0) continue; const o = i * 3, c4 = i * 4; FT[i] -= dt; if (FT[i] <= 0) { FP[o + 1] = -9999; FS[i] = 0; continue; } fLive++; const u = FT[i] / FL[i], k = FK[i]; FP[o] += FV[o] * dt; FP[o + 1] += FV[o + 1] * dt; FP[o + 2] += FV[o + 2] * dt; FS[i] = FZ[i] + FG[i] * (1 - u);
      if (k === 0) { FV[o + 1] += 6 * dt; FC[c4] = 1.6 * u; FC[c4 + 1] = (.25 + .9 * u * u) * u; FC[c4 + 2] = .25 * u * u * u; FC[c4 + 3] = .15 * u; } else if (k === 2) { FC[c4] = 2 * u; FC[c4 + 1] = 1.8 * u; FC[c4 + 2] = 1.3 * u; FC[c4 + 3] = 0; } else { const a = (k === 3 ? .6 : .42) * Math.min(1, u * 1.6) * Math.min(1, (1 - u) * 8), g = k === 3 ? .07 : .5; FV[o] *= 1 - dt; FV[o + 2] *= 1 - dt; FC[c4] = g * a; FC[c4 + 1] = g * a; FC[c4 + 2] = g * 1.05 * a; FC[c4 + 3] = a; } }
    fx.visible = fLive > 0; if (fLive || fx.wasLive) { fgeo.attributes.position.needsUpdate = fgeo.attributes.aCol.needsUpdate = fgeo.attributes.aSize.needsUpdate = true; fmat.uniforms.uK.value = G.view; fmat.uniforms.uFogC.value.copy(scene.fog.color); fmat.uniforms.uFogD.value = scene.fog.density; } fx.wasLive = fLive > 0; }

  // ---- sound: recordings, heard from where they happen and as late as sound is
  let AC = null, RX = 1, RZ = 0; const SND = {}, lastAt = {}, loops = {};
  life.on.unlock.push(ac => { AC = ac; for (const f of SOUNDS) fetch(BASE + f).then(q => q.ok ? q.arrayBuffer() : Promise.reject()).then(b => AC.decodeAudioData(b)).then(buf => { SND[f] = buf; }).catch(() => {}); });
  const sfx = (f, x, y, z, vol = 1, rate = 1, gap = .07) => { if (!AC || !SND[f]) return; const now = AC.currentTime; if (now - (lastAt[f] || 0) < gap) return; lastAt[f] = now; const dx = x - head.x, dy = y - head.y, dz = z - head.z, d = Math.hypot(dx, dy, dz), g = vol * 150 / (150 + d); if (g < .004) return;
    const s = AC.createBufferSource(), gn = AC.createGain(); s.buffer = SND[f]; s.playbackRate.value = rate; gn.gain.value = Math.min(1, g); s.connect(gn); if (AC.createStereoPanner) { const pn = AC.createStereoPanner(); pn.pan.value = clamp((dx * RX + dz * RZ) / (d + 1), -1, 1) * .85; gn.connect(pn); pn.connect(AC.destination); } else gn.connect(AC.destination); s.start(now + Math.min(2.5, d / 343)); };
  const loop = (f, want, dt) => { if (!AC || !SND[f]) return; let l = loops[f]; if (!l) { if (want < .01) return; const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = SND[f]; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(AC.destination); s.start(); l = loops[f] = g; } l.gain.value += (want - l.gain.value) * Math.min(1, dt * 3); };

  // ---- shots
  const SN = 48, SH = [], shots = new THREE.InstancedMesh(box(1, 1, 1), new THREE.MeshBasicMaterial({ fog: false, toneMapped: false }), SN); shots.frustumCulled = false; shots.visible = false; shots.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < SN; i++) { SH.push({ on: false, k: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, tr: 0, sp: 0 }); shots.setMatrixAt(i, ZERO); shots.setColorAt(i, _c.setRGB(1, 1, 1)); } scene.add(shots); let sn = 0;
  const feet = () => rig.position.y, chest = (f) => rig.position.y + (head.y - rig.position.y) * f;
  // the way from a place to you, a little ahead of where you are going: into _d; the distance back
  const aim = (x, y, z, speed, f, lead) => { let tx = head.x, tz = head.z; const ty = chest(f), d = Math.hypot(tx - x, ty - y, tz - z), hv = Math.hypot(headV.x, headV.z), k = hv > 70 ? 70 / hv : hv < 400 ? 1 : 0, t = d / speed * lead; tx += headV.x * k * t; tz += headV.z * k * t; _d.set(tx - x, ty - y, tz - z).normalize(); return d; };
  const shoot = (k, x, y, z, dx, dy, dz) => { let s = null; for (let i = 0; i < SN; i++) { const q = SH[(sn + i) % SN]; if (!q.on) { s = q; sn = (sn + i + 1) % SN; break; } } if (!s) { s = SH[sn]; sn = (sn + 1) % SN; } const K = SK[k]; s.on = true; s.k = k; s.x = x; s.y = y; s.z = z; s.sp = K[0]; s.vx = dx * K[0]; s.vy = dy * K[0]; s.vz = dz * K[0]; s.t = K[2]; s.tr = 0; shots.setColorAt(SH.indexOf(s), _c.setRGB(K[5][0], K[5][1], K[5][2])); shots.instanceColor.needsUpdate = true; return s; };
  const spread = (a) => { _d.x += (r() - .5) * 2 * a; _d.y += (r() - .5) * 2 * a; _d.z += (r() - .5) * 2 * a; _d.normalize(); };
  // a shot's end: on you, on a building or on the ground
  function land(s, onYou) { const K = SK[s.k], x = s.x, y = s.y, z = s.z; s.on = false;
    if (onYou) { hurt(K[1]); if (K[6]) { blast(x, y, z, K[6] * .7); sfx('boom.mp3', x, y, z, 1.2, .9 + r() * .3); } else { emit(2, x, y, z, 0, 0, 0, 5, .1); sfx('hit.mp3', x, y, z, .5, .8 + r() * .5, .12); } return; }
    if (!K[6]) { emit(2, x, y, z, 0, 0, 0, 3.5, .08); if (r() < .4) puff(x, Math.max(1, y), z); return; }
    const gy = Math.max(y, 2); blast(x, gy, z, K[6]); for (let i = 0; i < 3; i++) puff(x + (r() - .5) * 6, gy, z + (r() - .5) * 6); sfx(Math.hypot(x - head.x, z - head.z) > 500 ? 'boom_far.mp3' : 'boom.mp3', x, y, z, 1.3, .85 + r() * .3);
    A.own = true; strike(x, gy, z, K[6], s.vx * .06, 3, s.vz * .06, Math.hypot(x - head.x, z - head.z) < LOOK.near + 60); A.own = false; life.scare(x, z, K[6] * 9, .12); }
  function shotStep(dt) { let any = false; const BR = 10;
    for (let i = 0; i < SN; i++) { const s = SH[i]; if (!s.on) { continue; } s.t -= dt;
      if (s.k === 3) { const cy = chest(.6), dx = head.x - s.x, dy = cy - s.y, dz = head.z - s.z, l = Math.hypot(dx, dy, dz) || 1; s.sp = Math.min(340, s.sp + 130 * dt); const il = Math.hypot(s.vx, s.vy, s.vz) || 1, ix = s.vx / il, iy = s.vy / il, iz = s.vz / il, w = Math.min(1, dt * 1.1); _d.set(ix + (dx / l - ix) * w, iy + (dy / l - iy) * w, iz + (dz / l - iz) * w).normalize(); s.vx = _d.x * s.sp; s.vy = _d.y * s.sp; s.vz = _d.z * s.sp; }
      if (s.k >= 3) { s.tr -= dt; if (s.tr <= 0) { s.tr = .05; emit(1, s.x, s.y, s.z, (r() - .5) * 2, 1 + r(), (r() - .5) * 2, 6, s.k === 3 ? 2.4 + r() * .8 : 1.4 + r() * .5, 13); emit(0, s.x, s.y, s.z, s.vx * .5, s.vy * .5, s.vz * .5, 7, .1); } }
      const n = Math.max(1, Math.ceil(s.sp * dt / 7)), h = dt / n;
      for (let j = 0; j < n && s.on; j++) { s.x += s.vx * h; s.y += s.vy * h; s.z += s.vz * h; const hx = s.x - head.x, hz = s.z - head.z;
        if (hx * hx + hz * hz < BR * BR && s.y > feet() && s.y < head.y + 7 && !A.dead) land(s, true); else if (s.y <= 0 && (s.y <= -3 || inside(s.x, s.z))) land(s, false); else if (s.y > 0 && staticAt(s.x, s.y, s.z) !== -1) land(s, false); }
      if (s.on && s.t <= 0) { if (SK[s.k][6]) blast(s.x, s.y, s.z, 3); s.on = false; }
      if (!s.on) { shots.setMatrixAt(i, ZERO); any = true; continue; } any = true; const K = SK[s.k]; _d.set(s.vx, s.vy, s.vz).normalize(); shots.setMatrixAt(i, _m.compose(_p.set(s.x - _d.x * K[4] * .5, s.y - _d.y * K[4] * .5, s.z - _d.z * K[4] * .5), _q.setFromUnitVectors(FWD, _d), _s.set(K[3], K[3], K[4]))); }
    if (any || shots.visible) shots.instanceMatrix.needsUpdate = true; shots.visible = any; }

  // ---- your health
  const buzz = (a, ms) => { for (const h of hands) { try { const hp = h.src && h.src.gamepad && h.src.gamepad.hapticActuators && h.src.gamepad.hapticActuators[0]; if (hp) hp.pulse(a, ms); } catch (e) {} } };
  function hurt(n) { A.hits++; if (A.dead || A.god) return; A.hp -= n; A.since = 0; A.flash = Math.min(1, A.flash + .1 + n * .07); A.shake = Math.min(1, A.shake + n * .12); buzz(Math.min(1, .3 + n * .1), 60 + n * 12); if (A.hp <= 0) die(); }
  function die() { A.hp = 0; A.dead = true; A.deadT = 0; A.fly0 = LOOK.fly; LOOK.fly = true; A.eye = head.y - rig.position.y; A.end = { secs: A.t, blocks: G.down, cars: G.crushed | 0, kills: A.kills.slice(), level: A.best }; for (const s of SH) s.on = false; A.flash = 1; sfx('explosion2.mp3', head.x, head.y, head.z, 1.2, .6); }
  function restart(city) { const was = A.dead; A.dead = false; A.hp = 100; A.heat = 0; A.level = 0; A.best = 0; A.t = 0; A.quiet = 0; A.since = 99; A.flash = 0; A.shake = 0; A.kills.fill(0); A.spT = 0; A.end = null; A.say = ''; A.hits = 0; seed = 0x1234567; A.slots = 0;
    for (const u of ALL) { if (u.on === 3 && u.d && !city) u.d.dying = true; free(u); } for (const s of SH) s.on = false; if (was) { LOOK.fly = A.fly0; camera.rotation.z = 0; rig.position.y = 0; }
    if (city && c.reset) c.reset(); G.crushed = 0; A.down0 = G.down; A.cr0 = 0; hudT = 0; }
  const again = () => { if (A.on && A.dead && A.deadT > 1.2) restart(true); };
  window.addEventListener('keydown', again); renderer.domElement.addEventListener('pointerdown', again);
  for (const h of hands) { h.g.addEventListener('selectstart', again); h.g.addEventListener('squeezestart', () => { again(); grab(h); }); }
  // a hand closing on one of them: it is a wreck in your hand
  function grab(h) { if (!A.on || A.dead || h.held || !h.has) return; let best = null, bd = 1e9; for (const u of ALL) { if (u.on !== 1 || u.k === KJ) continue; const d = Math.hypot(u.wx - h.p.x, (u.k === KH ? u.y : 1.5) - h.p.y, u.wz - h.p.z) - RAD[u.k]; if (d < 9 && d < bd) { bd = d; best = u; } }
    if (best && kill(best, 0, 0, 0, true) && best.d) { best.d.held = h; best.d.asleep = false; h.held = best.d; buzz(.6, 50); } }

  // ---- their end
  const WE = [[1, .72, 2.3], [1.5, 1.5, 5], [1.8, 1.2, 3.8]];
  const wreck = (u, x, y, z, vx, vy, vz, sq) => { const e = WE[u.k], B = BIG[u.k], d = spawn(x, y, z, e[0] * B, e[1] * sq * B, e[2] * B, [.1, .1, .1], vx, vy, vz); if (!d) { free(u); return null; } d.k = 0; _e.set(u.pit, u.yaw, u.rol); d.q.setFromEuler(_e); u.d = d; u.on = 3; u.sq = sq; u.age = 0; u.fire = u.k === KT ? 24 : 12; u.ft = 0; return d; };
  function kill(u, vx, vy, vz, held) { if (u.on !== 1) return 0; A.kills[u.k]++; A.heat += 10; A.quiet = 0; const y = u.k === KH || u.k === KJ ? u.y : 1.5, s = Math.hypot(vx, vy, vz), k = s > 80 ? 80 / s : 1;
    blast(u.wx, y, u.wz, u.k === KP ? 2.5 : 4.5); sfx(u.k === KT || u.k === KP ? 'clang.mp3' : 'explosion2.mp3', u.wx, y, u.wz, 1.2, .8 + r() * .3); if (u.k !== KP) sfx('explosion2.mp3', u.wx, y, u.wz, 1, .9, 0); life.scare(u.wx, u.wz, 50, .15);
    if (u.k === KJ) { for (let i = 0; i < 5; i++) spawn(u.x + (r() - .5) * 8, u.y + (r() - .5) * 3, u.z + (r() - .5) * 8, 1 + r() * 1.5, .4 + r() * .5, 1.5 + r() * 2, [.42, .45, .5], u.vx * .4 + vx * k * .5 + (r() - .5) * 30, u.vy * .3 + vy * k * .4 + r() * 12, u.vz * .4 + vz * k * .5 + (r() - .5) * 30); free(u); }
    else if (u.k === KH) { if (held) wreck(u, u.x, u.y, u.z, 0, 0, 0, 1); else { u.on = 2; u.vx = u.vx * .5 + vx * k * .8; u.vy = Math.max(u.vy, 0) + vy * k * .5 + 3; u.vz = u.vz * .5 + vz * k * .8; u.ft = 0; } }
    else { const flat = Math.hypot(vx, vz) < 70 && !held; wreck(u, u.wx, WE[u.k][1] * BIG[u.k] * (flat ? .45 : 1) + .3, u.wz, flat ? 0 : vx * k * .9, flat ? 0 : 7 + r() * 6, flat ? 0 : vz * k * .9, flat ? .45 : 1); }
    return 1; }
  life.on.hit.push((cx, cy, cz, rad, vx, vy, vz) => { if (A.own || !A.on || A.dead) return 0; let n = 0; for (const u of ALL) { if (u.on !== 1) continue; const dx = u.wx - cx, dy = (u.k === KH || u.k === KJ ? u.y : 1.2) - cy, dz = u.wz - cz, q = rad + RAD[u.k]; if (dx * dx + dy * dy + dz * dz < q * q) n += kill(u, vx, vy, vz); } return n; });
  // whatever is loose and moving fast, and a hand in a flyer's way
  function knocks() { const D = G.debris; for (let i = 0; i < D.length; i++) { const d = D[i]; if (d.asleep || d.dying) continue; if (d.vx * d.vx + d.vy * d.vy + d.vz * d.vz < 144) continue; for (const u of ALL) { if (u.on !== 1 || u.d === d) continue; const dx = u.wx - d.x, dy = (u.k === KH || u.k === KJ ? u.y : 1.2) - d.y, dz = u.wz - d.z, q = d.r + RAD[u.k]; if (dx * dx + dy * dy + dz * dz < q * q) kill(u, d.vx, d.vy, d.vz); } }
    for (const h of hands) { if (!h.has) continue; for (const u of ALL) { if (u.on !== 1 || u.k === KP || u.k === KT) continue; const dx = u.x - h.p.x, dy = u.y - h.p.y, dz = u.z - h.p.z, q = 6.5 + RAD[u.k]; if (dx * dx + dy * dy + dz * dz < q * q && Math.hypot(u.vx - h.v.x, u.vy - h.v.y, u.vz - h.v.z) > 10) kill(u, h.v.x + u.vx * .3, h.v.y, h.v.z + u.vz * .3); } } }

  // ---- how each moves and fights
  const turnTo = (a, b, max) => { let d = b - a; d -= Math.round(d / 6.2832) * 6.2832; return a + clamp(d, -max, max); }, off = (a, b) => { let d = b - a; d -= Math.round(d / 6.2832) * 6.2832; return Math.abs(d); };
  // a place to stand on the road nearest you, by the unit's turn in the line
  const post = (u, R0, R1) => { const hx = head.x, hz = head.z, s = u.slot, R = R0 + (R1 - R0) * ((s * .37) % 1), sg = s & 2 ? 1 : -1, g = u.g;
    for (const k of [sg, -sg]) { if ((s & 1) === 0) { g.ax = 0; g.x = RD.ave(hx); g.z = hz + k * R; } else { g.ax = 1; g.z = RD.st(hz); g.x = hx + k * R; } if (inside(g.x, g.z) && shoreDist(g.x, g.z) > 22) break; } u.gx = hx; u.gz = hz; };
  const roll = (u, dt, sp) => { u.v += clamp(sp - u.v, -dt * 14, dt * 6); const ox = u.x, oz = u.z; let there = RD.drive(u, u.g, u.v * dt); if (!inside(u.x, u.z) || shoreDist(u.x, u.z) < 14) { u.x = ox; u.z = oz; there = true; } if (there) u.v = 0; return there; };
  const leave = (u) => { u.st = 2; if (u.k === KP || u.k === KT) { const g = u.g; g.ax = u.ax; g.x = u.x + (u.ax ? (u.x > head.x ? 900 : -900) : 0); g.z = u.z + (u.ax ? 0 : (u.z > head.z ? 900 : -900)); } };
  const lane = (u, w, dt) => { u.ln += clamp(w - u.ln, -dt * 2.5, dt * 2.5); u.wx = u.x - Math.cos(u.yaw) * u.ln; u.wz = u.z + Math.sin(u.yaw) * u.ln; };
  const clear = (x, y, z, f) => { const tx = head.x, ty = chest(f), tz = head.z; for (let i = 1; i < 9; i++) { const t = i / 9.5; if (staticAt(x + (tx - x) * t, y + (ty - y) * t, z + (tz - z) * t) !== -1) return false; } return true; };

  function police(u, dt) { const d = Math.hypot(head.x - u.wx, head.z - u.wz); if (u.st !== 2 && Math.hypot(head.x - u.gx, head.z - u.gz) > 45) { post(u, 34, 82); u.st = 0; }
    if (u.st !== 1) { const there = roll(u, dt, u.st === 2 ? 20 : d < 140 ? 13 : 25); if (there && u.st === 0) { u.st = 1; u.skew = (u.i % 2 ? 1 : -1) * (.4 + r() * .5); } if (u.st === 2 && d > 640) { free(u); return; } }
    u.yaw = turnTo(u.yaw, u.hd + (u.st === 1 ? u.skew : 0), dt * 2.6); lane(u, 3.3, dt); life.sir = Math.max(life.sir, 1 / (1 + d / 90));
    u.cool -= dt; if (u.cool <= 0 && d < 175 && u.st !== 2 && !A.dead) { u.cool = .6 + r() * 1.1; aim(u.wx, 1.6, u.wz, SK[0][0], .25 + r() * .5, .6); spread(.11); shoot(0, u.wx, 1.6, u.wz, _d.x, _d.y, _d.z); emit(2, u.wx + _d.x * 2, 1.8, u.wz + _d.z * 2, 0, 0, 0, 4, .06); sfx('shot.mp3', u.wx, 1.6, u.wz, .55, .9 + r() * .3, .1); if (r() < .3) life.scare(u.wx, u.wz, 40, .03); } }

  function tank(u, dt) { const d = Math.hypot(head.x - u.wx, head.z - u.wz);
    if (u.st !== 2 && (Math.hypot(head.x - u.gx, head.z - u.gz) > 90 || (u.st === 1 && (d < 45 || d > 300)))) { post(u, 75, 175); u.st = 0; }
    if (u.st !== 1) { const there = roll(u, dt, 15); if (there && u.st === 0) u.st = 1; if (u.st === 2 && d > 680) { free(u); return; } }
    u.yaw = turnTo(u.yaw, u.hd, dt * 1.2); lane(u, u.st === 1 ? 1.5 : 3.6, dt); if (u.v > 1) { u.ft -= dt; if (u.ft <= 0) { u.ft = .15; life.press(u.wx + Math.sin(u.yaw) * 3, u.wz + Math.cos(u.yaw) * 3, 4.6); } } u.rec = Math.max(0, u.rec - dt * 1.8); u.snd = u.v > 1 ? 1 / (1 + d / 120) : 0;
    const f = u.blocked ? .93 : .62; aim(u.wx, 2.2, u.wz, SK[2][0], f, .75); const wy = Math.atan2(_d.x, _d.z), wp = clamp(Math.asin(_d.y), -.1, .65); u.ty = turnTo(u.ty, wy, dt * .8); u.tp += clamp(wp - u.tp, -dt * .5, dt * .5);
    u.cool -= dt; if (u.cool <= 0 && u.st !== 2 && !A.dead && d < 430 && (u.st === 1 || d < 270) && off(u.ty, wy) < .04 && Math.abs(u.tp - wp) < .03) { const cp = Math.cos(u.tp), fx0 = Math.sin(u.ty) * cp, fy0 = Math.sin(u.tp), fz0 = Math.cos(u.ty) * cp, B = BIG[KT], mx = u.wx + (Math.sin(u.ty) * TRUN.z + fx0 * 5.4) * B, my = (TRUN.y + fy0 * 5.4) * B, mz = u.wz + (Math.cos(u.ty) * TRUN.z + fz0 * 5.4) * B;
      if (!clear(mx, my, mz, f) && r() < .7) { u.cool = 1.2; if (++u.blocked > 3) { u.blocked = 0; u.slot++; u.gx = 1e9; } }
      else { u.cool = 6 + r() * 3; u.rec = 1; _d.set(fx0, fy0, fz0); spread(.028); shoot(2, mx, my, mz, _d.x, _d.y, _d.z); emit(2, mx, my, mz, 0, 0, 0, 11, .1); for (let i = 0; i < 4; i++) emit(1, mx + fx0 * i * 2, my + fy0 * i * 2, mz + fz0 * i * 2, fx0 * (9 - i * 2) + (r() - .5) * 3, 1.5 + r() * 2, fz0 * (9 - i * 2) + (r() - .5) * 3, 4, 1.6 + r(), 9); sfx('gun_out.mp3', mx, my, mz, 1.5, .9 + r() * .2, .05); life.scare(u.wx, u.wz, 45, .08); } } }

  function heli(u, dt) { let tx, tz, ty, max = 40; const dx = head.x - u.x, dz = head.z - u.z, d = Math.hypot(dx, dz); u.spin += dt * 34;
    if (u.on === 2) { u.vy -= 16 * dt; u.x += u.vx * dt; u.y += u.vy * dt; u.z += u.vz * dt; u.wx = u.x; u.wz = u.z; u.yaw += dt * 7.5; u.rol = Math.sin(u.spin * .2) * .4; u.pit = .2; u.ft -= dt; if (u.ft <= 0) { u.ft = .04; emit(3, u.x, u.y + 1, u.z, (r() - .5) * 3, 2, (r() - .5) * 3, 6, 1.6 + r(), 10); if (r() < .5) emit(0, u.x, u.y, u.z, 0, 2, 0, 5, .3); }
      const gy = inside(u.x, u.z) ? 0 : -3; if (u.y < gy + 2.5 || staticAt(u.x, u.y, u.z) !== -1) { const y = Math.max(u.y, gy + 2.5); blast(u.x, y, u.z, 8); sfx('boom.mp3', u.x, y, u.z, 1.5, .7); A.own = true; strike(u.x, y, u.z, 8, u.vx * .3, 2, u.vz * .3, d < LOOK.near + 60); A.own = false; life.scare(u.x, u.z, 70, .25); for (let i = 0; i < 3; i++) spawn(u.x + (r() - .5) * 6, y + 2, u.z + (r() - .5) * 6, .3 + r() * .4, .2, 2 + r() * 2, [.12, .12, .13], (r() - .5) * 30, 8 + r() * 12, (r() - .5) * 30); wreck(u, u.x, y, u.z, u.vx * .3, 3, u.vz * .3, 1); } return; }
    if (u.st === 2) { tx = u.x - dx / (d || 1) * 400; tz = u.z - dz / (d || 1) * 400; ty = head.y + 140; if (d > 1300) { free(u); return; } }
    else { if (u.st === 3) { max = 58; if (Math.hypot(head.x + Math.cos(u.a) * u.R - u.x, head.z + Math.sin(u.a) * u.R - u.z) < 45) { u.st = 1; u.runT = 12 + r() * 16; } } else { u.a += u.dir * .2 * dt * (120 / u.R); u.runT -= dt; if (u.runT <= 0 && d < u.R + 60) { u.st = 3; u.a += Math.PI; } }
      tx = head.x + Math.cos(u.a) * u.R; tz = head.z + Math.sin(u.a) * u.R; ty = head.y + (u.st === 3 ? 26 : 8 + (u.slot % 4) * 12); }
    if (staticAt(u.x + u.vx * 1.6, u.y - 7, u.z + u.vz * 1.6) !== -1 || staticAt(u.x, u.y - 11, u.z) !== -1 || staticAt(u.x + u.vx * .7, u.y - 4, u.z + u.vz * .7) !== -1) u.lift = Math.min(u.lift + 70 * dt, 420); else u.lift = Math.max(0, u.lift - 10 * dt);
    let wx = (tx - u.x) * .8, wz = (tz - u.z) * .8, wv = Math.hypot(wx, wz); if (wv > max) { wx *= max / wv; wz *= max / wv; } const e = Math.min(1, dt * 1.3), ax = (wx - u.vx) * e, az = (wz - u.vz) * e; u.vx += ax; u.vz += az; u.vy += (clamp((ty + u.lift - u.y) * .9, -22, 30) - u.vy) * Math.min(1, dt * 2);
    u.x += u.vx * dt; u.y += u.vy * dt; u.z += u.vz * dt; u.wx = u.x; u.wz = u.z; const sp = Math.hypot(u.vx, u.vz), face = d < 460 && u.st !== 2 ? Math.atan2(dx, dz) : Math.atan2(u.vx, u.vz); u.yaw = turnTo(u.yaw, face, dt * 1.6);
    const fs = u.vx * Math.sin(u.yaw) + u.vz * Math.cos(u.yaw), ls = u.vx * Math.cos(u.yaw) - u.vz * Math.sin(u.yaw); u.pit += (.1 + fs * .006 - u.pit) * Math.min(1, dt * 2); u.rol += (-ls * .009 - u.rol) * Math.min(1, dt * 2); u.snd = 1 / (1 + Math.hypot(d, u.y - head.y) / 110);
    const nose = NOSE[KH] * BIG[KH], gx = u.x + Math.sin(u.yaw) * nose, gy = u.y - 1.6, gz = u.z + Math.cos(u.yaw) * nose; u.cool -= dt;
    if (u.cool <= 0 && d < 340 && u.st !== 2 && !A.dead && off(u.yaw, Math.atan2(dx, dz)) < .3) { u.cool = 2.4 + r() * 2.6; u.burst = 6 + Math.floor(r() * 7); u.bt = 0; life.scare(head.x, head.z, 60, .06); sfx('vulcan.mp3', gx, gy, gz, .9, .9 + r() * .2, .2);
      if (r() < .3) for (const k of [-1, 1]) { aim(gx, gy, gz, SK[4][0], .55, .7); spread(.03); shoot(4, gx + Math.cos(u.yaw) * k * 2.2, gy, gz - Math.sin(u.yaw) * k * 2.2, _d.x, _d.y, _d.z); sfx('missile.mp3', gx, gy, gz, .7, 1.2, .3); } }
    if (u.burst > 0) { u.bt -= dt; if (u.bt <= 0) { u.bt = .075; u.burst--; aim(gx, gy, gz, SK[1][0], .3 + r() * .55, .7); spread(.09); shoot(1, gx, gy, gz, _d.x, _d.y, _d.z); emit(2, gx, gy, gz, 0, 0, 0, 5, .05); } } }

  function jet(u, dt) { const sp = 200, dx = head.x + u.ox - u.x, dz = head.z + u.oz - u.z, d = Math.hypot(dx, dz), to = Math.atan2(dx, dz), fx0 = Math.sin(u.yaw), fz0 = Math.cos(u.yaw); let alt = head.y + u.pa + Math.max(0, d - 700) * .14, rate = 0;
    if (u.st === 0) { const y0 = u.yaw; u.yaw = turnTo(u.yaw, to, dt * .6); rate = (u.yaw - y0) / dt;
      if (d < 1500 && u.fm < 2 && !A.dead && off(u.yaw, to) < .2) { u.t -= dt; if (u.t <= 0) { u.t = .3; const k = u.fm ? 1 : -1; u.fm++; aim(u.x, u.y, u.z, 300, .6, .5); shoot(3, u.x + fz0 * k * 3, u.y - 1.2, u.z - fx0 * k * 3, _d.x, _d.y, _d.z); sfx('missile.mp3', u.x, u.y, u.z, 1.6, .9 + r() * .2, .1); } }
      if (d < 620 && d > 140 && !A.dead && off(u.yaw, to) < .12) { u.bt -= dt; if (u.bt <= 0) { u.bt = .07; aim(u.x, u.y, u.z, SK[1][0], .3 + r() * .5, .4); spread(.07); shoot(1, u.x + fx0 * 8, u.y - 1, u.z + fz0 * 8, _d.x, _d.y, _d.z); if (!u.burst) { u.burst = 1; sfx('vulcan.mp3', u.x, u.y, u.z, 1.2, 1.1, .2); } } }
      if (d < 480 && !u.snd) { u.snd = 1; sfx('flyby.mp3', u.x, u.y, u.z, 2.2, 1, .5); }
      if (d < 110 || (dx * fx0 + dz * fz0 < 0 && d < 600)) { u.st = 1; u.t = 6.5 + r() * 3; } }
    else if (u.st === 1) { alt = head.y + 200; u.t -= dt; if (u.t <= 0) { u.st = 3; u.dir = r() < .5 ? 1 : -1; } }
    else if (u.st === 3) { alt = head.y + 260; const y0 = u.yaw; u.yaw = off(u.yaw, to) < 1.2 ? turnTo(u.yaw, to, dt * .5) : u.yaw + u.dir * dt * .5; rate = (u.yaw - y0) / dt; if (off(u.yaw, to) < .08) { u.st = 0; u.fm = 0; u.burst = 0; u.snd = 0; u.t = 0; u.ox = (r() - .5) * 60; u.oz = (r() - .5) * 60; u.pa = 22 + r() * 24; } }
    else { alt = head.y + 600; if (d > 5200) { free(u); return; } }
    if (staticAt(u.x + fx0 * 230, u.y - 9, u.z + fz0 * 230) !== -1 || staticAt(u.x + fx0 * 120, u.y - 9, u.z + fz0 * 120) !== -1 || staticAt(u.x + fx0 * 50, u.y - 6, u.z + fz0 * 50) !== -1) u.lift = Math.min(u.lift + 170 * dt, 520); else u.lift = Math.max(0, u.lift - 30 * dt);
    u.vy += (clamp((alt + u.lift - u.y) * .9, -70, 110) - u.vy) * Math.min(1, dt * 2.5); u.vx = Math.sin(u.yaw) * sp; u.vz = Math.cos(u.yaw) * sp; u.x += u.vx * dt; u.y += u.vy * dt; u.z += u.vz * dt; u.wx = u.x; u.wz = u.z; u.pit = -Math.atan2(u.vy, sp); u.rol += (clamp(rate * 2.4, -1.25, 1.25) - u.rol) * Math.min(1, dt * 3); }

  // ---- where every part is drawn
  const put = (m, i, M) => M.toArray(m.instanceMatrix.array, i * 16), tint = (m, i, v) => { const a = m.instanceColor.array; if (a[i * 3] !== v) { a[i * 3] = a[i * 3 + 1] = a[i * 3 + 2] = v; m.instanceColor.needsUpdate = true; } };
  const TOP = [0, 0, 0, 0], vis = (m, n) => { if (n || m.visible) m.instanceMatrix.needsUpdate = true; m.visible = n > 0; if (n) m.count = n; };
  function draw(dt) { const L = A.live; L.fill(0); let sndH = 0, sndT = 0; const blink = Math.floor(A.clock * 6) % 2;
    for (const u of ALL) { const k = u.k, w = u.on === 3;
      if (!u.on) { if (k === KP) { put(P.car, u.i, ZERO); put(bars, u.i * 2, ZERO); put(bars, u.i * 2 + 1, ZERO); } else if (k === KT) { put(P.hull, u.i, ZERO); put(P.turret, u.i, ZERO); put(P.gun, u.i, ZERO); } else if (k === KH) { put(P.heli, u.i, ZERO); put(P.rotor, u.i, ZERO); put(P.tail, u.i, ZERO); } else put(P.jet, u.i, ZERO); continue; }
      if (u.on === 1) { L[k]++; if (k === KH) sndH = Math.max(sndH, u.snd); else if (k === KT) sndT = Math.max(sndT, u.snd); }
      if (w) { const d = u.d; u.age += dt; u.ft -= dt; let gone = !d || d.dying; if (!gone && u.ft <= 0) { u.ft = .5; gone = G.debris.indexOf(d) < 0; } if (gone) { free(u); put(k === KP ? P.car : k === KT ? P.hull : k === KH ? P.heli : P.jet, u.i, ZERO); if (k === KP) { put(bars, u.i * 2, ZERO); put(bars, u.i * 2 + 1, ZERO); } if (k === KT) { put(P.turret, u.i, ZERO); put(P.gun, u.i, ZERO); } if (k === KH) { put(P.rotor, u.i, ZERO); put(P.tail, u.i, ZERO); } continue; }
        u.wx = u.x = d.x; u.wz = u.z = d.z; u.y = d.y; _b.compose(_p.set(d.x, d.y, d.z), d.q, _s.set(BIG[k], BIG[k] * u.sq, BIG[k])); if (CY[k]) _b.multiply(_t.makeTranslation(0, -CY[k], 0));
        if (u.fire > 0) { u.fire -= dt; u.bt -= dt; if (u.bt <= 0) { u.bt = .11; emit(0, d.x + (r() - .5) * 2, d.y + .5, d.z + (r() - .5) * 2, (r() - .5) * 2, 3 + r() * 3, (r() - .5) * 2, 3 + r() * 2.5, .45 + r() * .3, 2); if (r() < .6) emit(3, d.x, d.y + 2, d.z, (r() - .5) * 2 + 1.5, 5 + r() * 3, (r() - .5) * 2, 5, 2.6 + r() * 1.6, 13); } } }
      else if (k === KP || k === KT) _b.compose(_p.set(u.wx, 0, u.wz), _q.setFromAxisAngle(UP, u.yaw), _s.setScalar(BIG[k])); else { _e.set(u.pit, u.yaw, u.rol); _b.compose(_p.set(u.x, u.y, u.z), _q.setFromEuler(_e), _s.setScalar(BIG[k])); }
      const sh = w ? .16 : 1;
      if (k === KP) { put(P.car, u.i, _b); tint(P.car, u.i, sh); for (let j = 0; j < 2; j++) { if (w) put(bars, u.i * 2 + j, ZERO); else { put(bars, u.i * 2 + j, _m.copy(_b).multiply(_t.makeTranslation(j ? .45 : -.45, 1.8, -.15))); const a = bars.instanceColor.array, o = (u.i * 2 + j) * 3, lit = (j ^ blink) === 1; a[o] = j ? .05 : lit ? 1.6 : .25; a[o + 1] = .06; a[o + 2] = j ? (lit ? 1.8 : .3) : .05; } } }
      else if (k === KT) { put(P.hull, u.i, _b); tint(P.hull, u.i, sh); _m.copy(_b).multiply(_r.makeRotationY(u.ty - u.yaw)); put(P.turret, u.i, _m); tint(P.turret, u.i, sh); _m.multiply(_t.makeTranslation(TRUN.x, TRUN.y, TRUN.z - .5 * Math.sin(u.rec * Math.PI))).multiply(_r.makeRotationX(-u.tp)); put(P.gun, u.i, _m); tint(P.gun, u.i, sh); }
      else if (k === KH) { put(P.heli, u.i, _b); tint(P.heli, u.i, sh); _m.copy(_b).multiply(_t.makeTranslation(HUB.x, HUB.y, HUB.z)).multiply(_r.makeRotationAxis(HAX, w ? u.i : u.spin)); put(P.rotor, u.i, _m); tint(P.rotor, u.i, sh); _m.copy(_b).multiply(_t.makeTranslation(TUB.x, TUB.y, TUB.z)).multiply(_r.makeRotationAxis(TAX, w ? 1 : u.spin * 1.4)); put(P.tail, u.i, _m); tint(P.tail, u.i, sh); }
      else { put(P.jet, u.i, _b); } }
    TOP.fill(0); for (const u of ALL) if (u.on && u.i >= TOP[u.k]) TOP[u.k] = u.i + 1;
    vis(P.car, TOP[KP]); vis(bars, TOP[KP] * 2); if (TOP[KP]) bars.instanceColor.needsUpdate = true; vis(P.hull, TOP[KT]); vis(P.turret, TOP[KT]); vis(P.gun, TOP[KT]); vis(P.heli, TOP[KH]); vis(P.rotor, TOP[KH]); vis(P.tail, TOP[KH]); vis(P.jet, TOP[KJ]);
    loop('heli.mp3', A.dead ? 0 : sndH * .5, dt); loop('tracks.mp3', A.dead ? 0 : sndT * .45, dt); }

  // ---- what you see of it: the page's bar and words, the headset's bar in view, the red of a hit, the fall
  const $ = (id) => document.getElementById(id), elHp = $('hp'), elWar = $('war'), elHurt = $('hurt'), elDead = $('dead'); let hudT = 0, hudKey = '', vr = null, red = null, fin = null, vrKey = '';
  const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n), total = () => A.kills[0] + A.kills[1] + A.kills[2] + A.kills[3];
  const tally = (e) => [Math.floor(e.secs / 60) + ':' + String(Math.floor(e.secs % 60)).padStart(2, '0') + ' ON YOUR FEET', e.blocks + ' BLOCKS DOWN   ' + e.cars + ' CARS CRUSHED', e.kills[0] + ' POLICE   ' + e.kills[1] + ' GUNSHIPS   ' + e.kills[2] + ' TANKS   ' + e.kills[3] + ' JETS', 'ALERT ' + stars(e.level)];
  function vrHud() { if (vr) return; const mk = (w, h, pw, ph, y, z) => { const cv = document.createElement('canvas'); cv.width = pw; cv.height = ph; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); m.position.set(0, y, z); m.renderOrder = 999; m.frustumCulled = false; m.visible = false; camera.add(m); return { m, cv, g: cv.getContext('2d'), tx }; };
    vr = mk(.36, .09, 256, 64, -.4, -1.1); fin = mk(.9, .45, 512, 256, .02, -1.25); red = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ color: 0xc01008, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); red.position.set(0, 0, -.6); red.renderOrder = 998; red.frustumCulled = false; red.visible = false; camera.add(red); }
  function hud(dt) { const xr = renderer.xr.isPresenting; A.flash = Math.max(A.dead ? .55 : 0, A.flash - dt * 1.4); A.shake = Math.max(0, A.shake - dt * 2.2); A.sayT -= dt;
    if (!xr && !A.dead && (A.shake > 0 || camera.rotation.z)) camera.rotation.z = A.shake > 0 ? Math.sin(A.clock * 47) * A.shake * .035 : 0;
    if (elHurt) elHurt.style.opacity = A.on && !xr ? (A.flash * .6).toFixed(2) : '0';
    if (xr && A.on) { vrHud(); red.visible = A.flash > .01; red.material.opacity = A.flash * .45; vr.m.visible = !A.dead; fin.m.visible = A.dead; } else if (vr) vr.m.visible = fin.m.visible = red.visible = false;
    hudT -= dt; if (hudT > 0) return; hudT = .2; const key = (A.on ? 1 : 0) + '|' + Math.ceil(A.hp) + '|' + A.level + '|' + total() + '|' + (A.dead ? 1 : 0) + '|' + (A.sayT > 0 ? A.say : '') + '|' + (xr ? 1 : 0); if (key === hudKey) return; hudKey = key;
    const line = stars(A.level) + '   ' + total() + ' DESTROYED' + (A.sayT > 0 && A.say ? '   ' + A.say : '');
    if (elHp) { elHp.hidden = !A.on; elHp.firstElementChild.style.width = Math.max(0, A.hp) + '%'; elHp.firstElementChild.style.background = A.hp > 50 ? '#3fbf5a' : A.hp > 25 ? '#e8b04a' : '#d8362a'; }
    if (elWar) { elWar.hidden = !A.on; elWar.textContent = line; }
    if (elDead) { elDead.hidden = !(A.on && A.dead); if (A.dead && A.end) elDead.children[1].innerHTML = tally(A.end).join('<br>'); }
    if (xr && vr) { const g = vr.g; g.clearRect(0, 0, 256, 64); g.fillStyle = 'rgba(10,12,18,.7)'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#2a2d36'; g.fillRect(8, 8, 240, 18); g.fillStyle = A.hp > 50 ? '#3fbf5a' : A.hp > 25 ? '#e8b04a' : '#d8362a'; g.fillRect(8, 8, 2.4 * Math.max(0, A.hp), 18); g.fillStyle = '#ffd27a'; g.font = 'bold 22px monospace'; g.fillText(stars(A.level) + '  ' + total(), 8, 52, 240); vr.tx.needsUpdate = true;
      if (A.dead && A.end) { const f = fin.g; f.clearRect(0, 0, 512, 256); f.fillStyle = 'rgba(10,12,18,.86)'; f.fillRect(0, 0, 512, 256); f.fillStyle = '#ff5a48'; f.font = 'bold 44px monospace'; f.fillText('YOU FELL', 20, 56); f.fillStyle = '#e8e4d8'; f.font = '21px monospace'; tally(A.end).forEach((s, i) => f.fillText(s, 20, 98 + i * 30, 472)); f.fillStyle = '#ffd27a'; f.fillText('PULL A TRIGGER TO RISE AGAIN', 20, 236, 472); fin.tx.needsUpdate = true; } } }

  // ---- a step of the war
  A.clock = 0;
  A.update = (dt) => { A.clock += dt; fxStep(dt); hud(dt); if (!A.on) return;
    { const e = camera.matrixWorld.elements, l = Math.hypot(e[0], e[2]) || 1; RX = e[0] / l; RZ = e[2] / l; }
    if (A.dead) { A.deadT += dt; const k = Math.min(1, A.deadT / 1.6), ez = k * k * (3 - 2 * k); rig.position.y += (-(A.eye - 14) * ez - rig.position.y) * Math.min(1, dt * 6); if (!renderer.xr.isPresenting) camera.rotation.z = ez * .9; }
    else { A.t += dt; A.since += dt; if (A.since > 4) A.hp = Math.min(100, A.hp + dt * 3);
      const dn = G.down - A.down0, cr = (G.crushed | 0) - A.cr0; if (dn < 0) { restart(false); return; } A.down0 = G.down; A.cr0 = G.crushed | 0;
      if (dn > 0 || cr > 0) { A.heat += dn * .4 + cr * 3; A.quiet = 0; } else if (A.t > CALM) A.quiet += dt; if (A.level > 0) A.heat += dt * .5; if (A.quiet > 30) A.heat = Math.max(0, A.heat - dt * 3);
      let lv = 0; if (A.t > CALM) while (lv < 5 && A.heat >= HEAT[lv]) lv++; else A.heat = Math.min(A.heat, HEAT[1] - 1);
      if (lv > A.level) { A.say = WORD[lv]; A.sayT = 4; A.spT = Math.min(A.spT, 1); hudT = 0; } A.level = lv; A.best = Math.max(A.best, lv);
      A.spT -= dt; if (A.spT <= 0) { A.spT = 2.6; const cap = CAPS[lv]; let bk = -1, bd = 0; for (let k = 0; k < 4; k++) { const need = cap[k] - A.live[k]; if (need > bd) { bd = need; bk = k; } } if (bk >= 0) send(bk); for (const u of ALL) if (u.on === 1 && u.st !== 2 && A.live[u.k] > cap[u.k]) { leave(u); A.live[u.k]--; } } }
    if (!A.freeze) for (const u of ALL) if (u.on === 1 || u.on === 2) { if (u.k === KP) police(u, dt); else if (u.k === KT) tank(u, dt); else if (u.k === KH) heli(u, dt); else jet(u, dt); }
    if (!A.dead) knocks(); shotStep(dt); draw(dt); };
  life.on.update.push(A.update);

  // ---- for the page, and for a test to run a battle by hand
  A.start = () => { if (!A.on) { A.on = true; restart(false); } return A; }; A.stop = () => { for (const u of ALL) { if (u.on === 3 && u.d) u.d.dying = true; free(u); } for (const s of SH) s.on = false; if (A.dead) restart(false); A.on = false; draw(0); shotStep(0); hudKey = ''; hudT = 0; hud(0); return A; };
  A.restart = (city = true) => restart(city); A.hurt = hurt; A.send = (name, x, y, z) => { const u = send(NAME.indexOf(name), x, y, z); return u ? u.i : -1; };
  A.fire = (k, x, y, z) => { aim(x, y, z, SK[k][0], .6, 0); return !!shoot(k, x, y, z, _d.x, _d.y, _d.z); };
  A.units = () => ALL.filter(u => u.on).map(u => ({ kind: NAME[u.k], i: u.i, on: u.on, x: u.wx, y: u.k === KH || u.k === KJ || u.on === 3 ? u.y : 1.2, z: u.wz, st: u.st, rec: u.rec, burst: u.burst, still: !!(u.d && u.d.asleep), d: Math.hypot(u.wx - head.x, u.wz - head.z) }));
  A.flying = () => SH.filter(s => s.on).map(s => ({ k: s.k, x: s.x, y: s.y, z: s.z, t: s.t, d: Math.hypot(s.x - head.x, s.z - head.z) }));
  A.state = () => ({ on: A.on, level: A.level, best: A.best, heat: A.heat, hp: A.hp, dead: A.dead, t: A.t, hits: A.hits, kills: { police: A.kills[0], heli: A.kills[1], tank: A.kills[2], jet: A.kills[3], all: total() }, units: { police: A.live[0], heli: A.live[1], tank: A.live[2], jet: A.live[3] }, wrecks: ALL.filter(u => u.on === 3).length, shots: SH.filter(s => s.on).length, sparks: fLive, models: A.models | 0, end: A.end });
  if (A.auto) A.start(); else hud(0);
  return A;
}
