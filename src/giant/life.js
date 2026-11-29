// GIANT's life: THE MARKET's trees (its leaf clumps and limbs, data/trees.json) standing in the parks and along the streets and coming apart into small blocks when struck, the season's leaves, people on the pavements, pigeons, boats on the rivers, piers, COLD BORE's helicopter circling you, and recorded sound (the city, the wind, birds in the parks, crashes, a horn)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const BASE = '/giant-assets/', SOUNDS = ['city.mp3', 'wind.mp3', 'birds.mp3', 'crash_light.ogg', 'crash_medium.ogg', 'crash_heavy.ogg', 'horn.ogg'];
// a leaf's colour by the month in New York: bare and brown in winter, pale in spring, deep in summer, turned in the fall
export function leaf(r, month) {
  if (month >= 11 || month <= 2) return [.3 + r * .08, .26 + r * .06, .2];
  if (month <= 4) return [.3 + r * .12, .52 + r * .14, .2];
  if (month <= 8) return [.11 + r * .08, .27 + r * .13, .09];
  return [[.72, .36, .08], [.78, .56, .12], [.56, .18, .08], [.44, .36, .13], [.3, .38, .13], [.66, .46, .1]][Math.floor(r * 5.99)].map(v => v * (.8 + r * .3));
}

export function buildLife(c) {
  const { scene, NY, head, headV, G, inside, shoreDist, trees, rnd, LOOK, spawn, puff } = c, month = c.month, bare = month >= 11 || month <= 2;
  const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _c = new THREE.Color(), _a = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const L = { steamT: 0, t: 0, kx: 1e9, kz: 1e9, snd: {}, loops: {}, hornT: 8, ready: false, near: [], gone: new Set(), felled: 0 };
  const hh = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

  // THE MARKET's trees: each kind its leaf clumps [x, y, z, r] and limbs, in units of its own height
  const KINDS = ((typeof window !== 'undefined' && window.GIANT_TREES) || []).filter(k => k && k.cl && k.cl.length).map(k => ({ cl: k.cl.slice(0, 9), lb: (k.lb && k.lb.length ? k.lb : [[0, 0, 0, 0, .4, 0, .05]]).slice(0, 3), rad: Math.max(...k.cl.map(q => Math.hypot(q[0], q[2]) + q[3])) }));
  if (!KINDS.length) KINDS.push({ cl: [[0, .68, 0, .3], [.16, .56, .1, .24], [-.15, .6, -.08, .25]], lb: [[0, 0, 0, 0, .45, 0, .05]], rad: .4 });
  const lam = (o = {}) => new THREE.MeshLambertMaterial({ flatShading: true, ...o }), inst = (geo, cap, mat, shadow) => { const m = new THREE.InstancedMesh(geo, mat || lam(), cap); m.frustumCulled = false; m.count = 0; m.castShadow = !!shadow && LOOK.shadow; m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; };
  const ico = new THREE.IcosahedronGeometry(1, 0), NCAP = 2200, crowns = inst(ico, NCAP, null, true), limbs = inst(new THREE.CylinderGeometry(.7, 1, 1, 5, 1, true).translate(0, .5, 0), 700, lam({ color: 0x4a3a2c }), true), canopy = inst(ico, 3000, null, false);
  const BARK = [.3, .23, .17], col = (i) => leaf(hh(i, 7), month), kindOf = (i) => KINDS[i % KINDS.length];
  // every tree round you: the near ones clump by clump, the rest one rounded crown each; a struck one is taken out
  function stand() {
    let n = 0, l = 0, f = 0; L.near.length = 0; const hx = head.x, hz = head.z, near = [];
    for (let i = 0; i < trees.length; i++) { if (L.gone.has(i)) continue; const t = trees[i], dx = t[0] - hx, dz = t[1] - hz, d2 = dx * dx + dz * dz; if (d2 > 1500 * 1500) continue;
      if (d2 < 150 * 150) { near.push([d2, i]); continue; } if (f >= 2400 || (d2 > 420 * 420 && i % 3)) continue; const k = kindOf(i), big = d2 > 420 * 420 ? 1.7 : 1, r = Math.max(2.4, k.rad * t[3]) * big, cl = col(i);
      canopy.setMatrixAt(f, _m.compose(_p.set(t[0], t[3] * .64, t[1]), _q.identity(), _s.set(r, t[3] * .4 * (bare ? .8 : 1), r))); canopy.setColorAt(f++, _c.setRGB(cl[0], cl[1], cl[2])); }
    near.sort((a, b) => a[0] - b[0]);
    for (const [, i] of near) { const t = trees[i], k = kindOf(i), H = t[3], yaw = i * 2.4, cy = Math.cos(yaw), sy = Math.sin(yaw); if (n + k.cl.length > NCAP || l + k.lb.length > 700) { if (f < 3000) { const cl = col(i); canopy.setMatrixAt(f, _m.compose(_p.set(t[0], H * .64, t[1]), _q.identity(), _s.set(k.rad * H, H * .4, k.rad * H))); canopy.setColorAt(f++, _c.setRGB(cl[0], cl[1], cl[2])); } continue; }
      k.cl.forEach((q, j) => { const cl = leaf(hh(i, j + 3), month), sh = .78 + .4 * q[1], r = q[3] * H * (bare ? .8 : 1.12); crowns.setMatrixAt(n, _m.compose(_p.set(t[0] + (q[0] * cy + q[2] * sy) * H, q[1] * H, t[1] + (-q[0] * sy + q[2] * cy) * H), _q.setFromAxisAngle(UP, yaw + j), _s.set(r, r * .84, r))); crowns.setColorAt(n++, _c.setRGB(cl[0] * sh, cl[1] * sh, cl[2] * sh)); });
      for (const b of k.lb) { _a.set((b[3] - b[0]) * cy + (b[5] - b[2]) * sy, b[4] - b[1], -(b[3] - b[0]) * sy + (b[5] - b[2]) * cy).multiplyScalar(H); const len = _a.length() * (b === k.lb[0] ? 1.5 : 1), r = Math.max(.25, b[6] * H); limbs.setMatrixAt(l++, _m.compose(_p.set(t[0] + (b[0] * cy + b[2] * sy) * H, b[1] * H, t[1] + (-b[0] * sy + b[2] * cy) * H), _q.setFromUnitVectors(UP, _a.normalize()), _s.set(r, len, r))); }
      L.near.push({ i, x: t[0], z: t[1], H, R: k.rad * H, k }); }
    crowns.count = n; limbs.count = l; canopy.count = f; for (const m of [crowns, limbs, canopy]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
  // the trees along the streets round you (a crown and a stem each); a struck one is remembered by where it stood
  const SCAP = 900, sCrown = inst(ico, SCAP, null, true), sStem = inst(new THREE.BoxGeometry(1, 1, 1), SCAP, lam({ color: 0x3e3026 })), ST = [];
  function plant(hx, hz) { let n = 0; ST.length = 0; const R = 280, A = NY.AVES;
    for (let s = Math.floor(NY.streetOf(hz + R)); s <= Math.ceil(NY.streetOf(hz - R)); s++) { const z = NY.zOf(s); for (let x = Math.floor((hx - R) / 15) * 15; x < hx + R && n < SCAP - 2; x += 15) { const r = hh(x, s); if (r < .22) continue; let nearAve = false; for (const a of A) if (Math.abs(a - x) < 19) { nearAve = true; break; }
      if (nearAve || !inside(x, z) || shoreDist(x, z) < 25 || NY.parkAt(s, x)) continue; for (const k of [1, -1]) { if (hh(x + k, s * 3) < .2) continue; const key = 's' + x + ':' + s + ':' + k; if (L.gone.has(key)) continue; const lf = leaf(hh(x * k, s + 5), month), H = 7 + r * 5, cr = (2.4 + r * 1.6) * (bare ? .75 : 1), tx = x + r * 5, tz = z + 9.8 * k;
        sCrown.setMatrixAt(n, _m.compose(_p.set(tx, H * .72, tz), _q.setFromAxisAngle(UP, r * 6), _s.set(cr, H * .34, cr))); sCrown.setColorAt(n, _c.setRGB(lf[0], lf[1], lf[2])); sStem.setMatrixAt(n, _m.compose(_p.set(tx, H * .25, tz), _q.identity(), _s.set(.35, H * .5, .35))); ST.push({ key, x: tx, z: tz, H, R: cr, col: lf }); n++; } } }
    sCrown.count = sStem.count = n; sCrown.instanceMatrix.needsUpdate = sStem.instanceMatrix.needsUpdate = true; if (sCrown.instanceColor) sCrown.instanceColor.needsUpdate = true; }
  // a blow at a point: every tree it reaches comes apart, each clump a small block of its own colour, its stem two of bark
  L.hit = (cx, cy, cz, r, vx, vy, vz) => { let n = 0;
    for (const t of L.near) { if (L.gone.has(t.i) || cy - r > t.H || Math.hypot(t.x - cx, t.z - cz) > r + t.R * .75) continue; L.gone.add(t.i); n++; const yaw = t.i * 2.4, cyw = Math.cos(yaw), syw = Math.sin(yaw);
      t.k.cl.forEach((q, j) => { const e = Math.max(.7, q[3] * t.H * .55), cl = leaf(hh(t.i, j + 3), month); spawn(t.x + (q[0] * cyw + q[2] * syw) * t.H, q[1] * t.H, t.z + (-q[0] * syw + q[2] * cyw) * t.H, e, e * .8, e, cl, vx * .8 + (rnd() - .5) * 9, vy * .6 + 2 + rnd() * 6, vz * .8 + (rnd() - .5) * 9); });
      for (let j = 0; j < 2; j++) spawn(t.x, t.H * (.14 + j * .22), t.z, .5, t.H * .1, .5, BARK, vx * .6 + (rnd() - .5) * 4, 2 + rnd() * 3, vz * .6 + (rnd() - .5) * 4); }
    for (const t of ST) { if (L.gone.has(t.key) || cy - r > t.H || Math.hypot(t.x - cx, t.z - cz) > r + t.R * .7) continue; L.gone.add(t.key); n++; for (let j = 0; j < 3; j++) spawn(t.x + (rnd() - .5) * 2, t.H * (.55 + j * .12), t.z + (rnd() - .5) * 2, t.R * .45, t.R * .4, t.R * .45, t.col, vx * .8 + (rnd() - .5) * 8, vy * .6 + 2 + rnd() * 5, vz * .8 + (rnd() - .5) * 8); spawn(t.x, t.H * .25, t.z, .3, t.H * .2, .3, BARK, vx * .6, 2 + rnd() * 2, vz * .6); }
    if (n) { L.felled += n; L.t = 0; L.kx = 1e9; } return n; };

  // people on the pavements and in the parks round you
  const PN = 520, people = inst(new THREE.BoxGeometry(.5, 1.7, .36), PN, new THREE.MeshLambertMaterial()); people.count = PN; for (let i = 0; i < PN; i++) people.setColorAt(i, _c.setRGB(.15 + hh(i, 1) * .6, .15 + hh(i, 2) * .5, .18 + hh(i, 3) * .5));
  function walk(t) { const s0 = Math.round(NY.streetOf(head.z)); for (let i = 0; i < PN; i++) { const s = s0 + (i % 9) - 4, side = i % 2 ? 1 : -1, dir = hh(i, 9) < .5 ? 1 : -1, sp = 1 + hh(i, 4) * .8, x = head.x + ((((hh(i, 5) * 640 + t * sp * dir - head.x) % 640) + 640) % 640) - 320, z = NY.zOf(s) + side * (10.6 + hh(i, 6) * 2.6);
      const ok = inside(x, z) && shoreDist(x, z) > 22 && !(Math.hypot(x - head.x, z - head.z) < 8 && headV.lengthSq() > 9); people.setMatrixAt(i, _m.compose(_p.set(x, ok ? .85 : -40, z), _q.identity(), _s.set(1, .85 + hh(i, 8) * .3, 1))); }
    people.instanceMatrix.needsUpdate = true; }

  // pigeons: three flocks wheeling round you
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, -.5, -1.6, 0, .25, 0, 0, .3, 0, 0, -.5, 0, 0, .3, 1.6, 0, .25]), 3));
  const birds = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ color: 0x3a3c42, side: THREE.DoubleSide }), 84); birds.frustumCulled = false; scene.add(birds); const _r = new THREE.Matrix4();
  function flock(t) { for (let i = 0; i < 84; i++) { const f = i % 3, a = t * (.22 + f * .07) * (f === 1 ? -1 : 1) + f * 2.1 + (i / 3) * .11, R = 70 + f * 45 + Math.sin(t * .3 + i) * 14, y = 34 + f * 30 + Math.sin(t * .5 + i * .7) * 9;
      _p.set(head.x + Math.cos(a) * R + Math.sin(i * 1.7) * 12, y, head.z + Math.sin(a) * R + Math.cos(i * 2.3) * 12); _q.setFromAxisAngle(UP, -a + (f === 1 ? 0 : Math.PI)); birds.setMatrixAt(i, _m.compose(_p, _q, _s.set(1, 1, 1)).multiply(_r.makeRotationZ(Math.sin(t * 9 + i) * .5))); }
    birds.instanceMatrix.needsUpdate = true; birds.visible = G.day > .15; }

  // the shores, by how far along the island: where the water begins on each side
  const WEST = new Map(), EAST = new Map(); for (let z = -15200; z <= 7000; z += 100) { let a = null, b = null; for (let x = -3300; x <= 3300; x += 20) if (inside(x, z)) { if (a === null) a = x; b = x; } if (a !== null) { WEST.set(z, a); EAST.set(z, b); } }
  const shore = (M, z) => { const k = Math.round(z / 100) * 100; return M.has(k) ? M.get(k) : M.get(z < 0 ? -15200 : 7000) ?? (M === WEST ? -400 : 400); };
  { const list = []; for (let s = -24; s <= 58; s += 3) { const z = NY.zOf(s); if (WEST.has(Math.round(z / 100) * 100)) list.push([shore(WEST, z) - 62, z, 130, 26]); } for (let s = -32; s <= 30; s += 5) { const z = NY.zOf(s); if (EAST.has(Math.round(z / 100) * 100)) list.push([shore(EAST, z) + 45, z, 95, 22]); }
    const piers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0x8a8a84 }), list.length); piers.frustumCulled = false; piers.receiveShadow = true; list.forEach((p, i) => piers.setMatrixAt(i, _m.compose(_p.set(p[0], -1.2, p[1]), _q.identity(), _s.set(p[2], 4, p[3])))); scene.add(piers); }
  const BN = 14, boats = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), BN * 2); boats.frustumCulled = false; scene.add(boats);
  const BO = []; for (let i = 0; i < BN; i++) { const ferry = i === 0, west = i % 2 === 0; BO.push({ west, z: -13000 + rnd() * 19000, v: (5 + rnd() * 6) * (rnd() < .5 ? 1 : -1), off: west ? 300 + rnd() * 600 : 160 + rnd() * 220, len: ferry ? 90 : 26 + rnd() * 60, ferry });
    boats.setColorAt(i * 2, ferry ? _c.setRGB(.9, .45, .1) : rnd() < .5 ? _c.setRGB(.85, .85, .82) : _c.setRGB(.25, .28, .32)); boats.setColorAt(i * 2 + 1, _c.setRGB(.92, .92, .9)); }
  function sail(dt, t) { for (let i = 0; i < BN; i++) { const b = BO[i]; let x, z;
      if (b.ferry) { const k = (t * .012) % 2, u = k < 1 ? k : 2 - k; x = 420 - u * 900; z = 6050 + u * 4200; } else { b.z += b.v * dt; if (b.z > 6800) b.z = -13000; if (b.z < -13000) b.z = 6800; z = b.z; x = b.west ? shore(WEST, z) - b.off : shore(EAST, z) + b.off; }
      const w = b.len * .26; boats.setMatrixAt(i * 2, _m.compose(_p.set(x, -1.2, z), _q.identity(), _s.set(w, 5, b.len))); boats.setMatrixAt(i * 2 + 1, _m.compose(_p.set(x, 3.2, z), _q.identity(), _s.set(w * .7, 4.5, b.len * .5))); }
    boats.instanceMatrix.needsUpdate = true; }

  // COLD BORE's helicopter, circling to look at you
  let heli = null, rotor = null, tail = null;
  new GLTFLoader().load(BASE + 'chopper.glb', g => { const box = new THREE.Box3().setFromObject(g.scene), len = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) || 1, hold = new THREE.Group(); g.scene.scale.setScalar(15 / len); hold.add(g.scene);
    g.scene.traverse(o => { if (o.isMesh) { const m = o.material; o.material = new THREE.MeshLambertMaterial({ map: m.map || null, color: m.color ? m.color.clone() : 0xffffff }); o.frustumCulled = false; } if (o.name === 'rotor') rotor = o; if (o.name === 'tail') tail = o; }); heli = hold; scene.add(hold); }, undefined, () => {});
  function fly(dt, t) { if (!heli) return; const a = t * .22, R = 175; heli.position.set(head.x + Math.cos(a) * R, head.y + 22 + Math.sin(t * .4) * 8, head.z + Math.sin(a) * R); heli.rotation.set(0, -a + Math.PI, .16); if (rotor) rotor.rotation.y += dt * 34; if (tail) tail.rotation.x += dt * 40; }

  // sound: recordings, fetched when the page is first touched
  let AC = null, lastCrash = 0;
  const gain = (v) => { const g = AC.createGain(); g.gain.value = v; g.connect(AC.destination); return g; };
  L.unlock = (ac) => { if (AC || !ac) return; AC = ac; let left = SOUNDS.length; for (const f of SOUNDS) fetch(BASE + f).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => AC.decodeAudioData(b)).then(buf => { L.snd[f] = buf; }).catch(() => {}).finally(() => { if (--left === 0) { for (const f of ['city.mp3', 'wind.mp3', 'birds.mp3']) if (L.snd[f]) { const s = AC.createBufferSource(), g = gain(0); s.buffer = L.snd[f]; s.loop = true; s.connect(g); s.start(); L.loops[f] = g; } L.ready = true; } }); };
  const play = (f, v, rate = 1) => { if (!AC || !L.snd[f]) return false; const s = AC.createBufferSource(); s.buffer = L.snd[f]; s.playbackRate.value = rate; s.connect(gain(v)); s.start(); return true; };
  L.crash = (n) => { if (!AC || AC.currentTime - lastCrash < .12) return !!(AC && L.snd['crash_light.ogg']); lastCrash = AC.currentTime; return play(n < 3 ? 'crash_light.ogg' : n < 14 ? 'crash_medium.ogg' : 'crash_heavy.ogg', Math.min(1, .35 + n * .04), .55 + Math.random() * .25); };
  function hear(dt) { if (!L.ready) return; const land = inside(head.x, head.z), n = NY.streetOf(head.z), park = land && !!NY.parkAt(n, head.x), set = (f, v) => { const g = L.loops[f]; if (g) g.gain.value += (v - g.gain.value) * Math.min(1, dt * 2); };
    set('city.mp3', land ? (park ? .12 : .34) * (.5 + .5 * G.day) : .06); set('wind.mp3', .1 + (land ? 0 : .12)); set('birds.mp3', park ? .3 * G.day : 0);
    L.hornT -= dt; if (L.hornT < 0) { L.hornT = 5 + Math.random() * 12; if (land && !park) play('horn.ogg', .05 + Math.random() * .08, .8 + Math.random() * .4); } }

  L.kinds = KINDS.length; L.stand = stand; L.streetTrees = ST;
  L.update = (dt) => { L.t -= dt; if (L.t <= 0 || Math.hypot(head.x - L.sx, head.z - L.sz) > 40) { L.t = 1; L.sx = head.x; L.sz = head.z; stand(); } if (Math.hypot(head.x - L.kx, head.z - L.kz) > 70) { L.kx = head.x; L.kz = head.z; plant(head.x, head.z); } L.steamT -= dt; if (L.steamT <= 0) { L.steamT = .22; const s0 = Math.round(NY.streetOf(head.z)); for (let k = 0; k < 3; k++) { const j = Math.floor(rnd() * 14), sn = s0 + (j % 7) - 3; let ax = NY.AVES[0]; for (const a of NY.AVES) if (Math.abs(a - head.x + ((j * 97) % 500) - 250) < Math.abs(ax - head.x + ((j * 97) % 500) - 250)) ax = a; const x = ax + 6, z = NY.zOf(sn) + 5; if (inside(x, z) && !NY.parkAt(sn, x) && hh(ax, sn) > .55) puff(x + rnd() * 2, 1 + rnd() * 3, z + rnd() * 2); } }
    walk(G.clock); flock(G.clock); sail(dt, G.clock); fly(dt, G.clock); hear(dt); };
  return L;
}
