// GIANT's life: THE MARKET's trees (its leaf clumps and limbs, data/trees.json) standing in the parks and along the streets and coming apart into small blocks when struck, the season's leaves, people on the pavements who stare, run and fall, the traffic's driving (it brakes, swerves, piles up, flees, is crushed or kicked), fire engines, pigeons, boats on the rivers, piers, COLD BORE's helicopter circling you, and recorded sound (the city, the wind, birds in the parks, crashes, a horn)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const BASE = '/giant-assets/', SOUNDS = ['city.mp3', 'wind.mp3', 'birds.mp3', 'crash_light.ogg', 'crash_medium.ogg', 'crash_heavy.ogg', 'horn.ogg', 'scream.mp3'];
// a leaf's colour by the month in New York: bare and brown in winter, pale in spring, deep in summer, turned in the fall
export function leaf(r, month) {
  if (month >= 11 || month <= 2) return [.3 + r * .08, .26 + r * .06, .2];
  if (month <= 4) return [.3 + r * .12, .52 + r * .14, .2];
  if (month <= 8) return [.11 + r * .08, .27 + r * .13, .09];
  return [[.72, .36, .08], [.78, .56, .12], [.56, .18, .08], [.44, .36, .13], [.3, .38, .13], [.66, .46, .1]][Math.floor(r * 5.99)].map(v => v * (.8 + r * .3));
}

// the road grid as something to drive on: an avenue is a line of x, a street a line of z; one step of a drive from where u is (x, z, ax: 0 on an avenue, 1 on a street) to g, u.hd the way it heads; true once there
export function roads(NY) {
  const A = NY.AVES, ave = (x) => { let b = A[0]; for (let i = 1; i < A.length; i++) if (Math.abs(A[i] - x) < Math.abs(b - x)) b = A[i]; return b; }, st = (z) => NY.zOf(Math.round(NY.streetOf(z)));
  const drive = (u, g, step) => { let left = step;
    for (let k = 0; k < 4 && left > 1e-4; k++) {
      if (u.ax === 0) { const mine = g.ax === 0 && Math.abs(g.x - u.x) < 1, tz = mine || g.ax === 1 ? g.z : st(g.z), dz = tz - u.z, m = Math.min(Math.abs(dz), left); if (m > 0) { u.z += Math.sign(dz) * m; u.hd = dz > 0 ? 0 : Math.PI; left -= m; }
        if (Math.abs(tz - u.z) < 1e-3) { if (mine) return true; u.ax = 1; u.z = tz; } }
      else { const mine = g.ax === 1 && Math.abs(g.z - u.z) < 1, tx = mine || g.ax === 0 ? g.x : ave(g.x), dx = tx - u.x, m = Math.min(Math.abs(dx), left); if (m > 0) { u.x += Math.sign(dx) * m; u.hd = dx > 0 ? Math.PI / 2 : -Math.PI / 2; left -= m; }
        if (Math.abs(tx - u.x) < 1e-3) { if (mine) return true; u.ax = 0; u.x = tx; } } }
    return false; };
  return { ave, st, drive };
}

export function buildLife(c) {
  const { scene, NY, head, headV, G, inside, shoreDist, trees, rnd, LOOK, spawn, puff } = c, month = c.month, bare = month >= 11 || month <= 2;
  const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _c = new THREE.Color(), _a = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const L = { steamT: 0, t: 0, kx: 1e9, kz: 1e9, snd: {}, loops: {}, hornT: 8, ready: false, near: [], gone: new Set(), felled: 0, alarm: 0, calmT: 99, hot: 0, down0: 0, dmg: { x: 0, z: 0, t: 0 }, on: { hit: [], update: [], unlock: [] }, sir: 0, blocks: [] };
  const R = roads(NY), _e = new THREE.Euler(0, 0, 0, 'YXZ'), clamp = (x, a, b) => x < a ? a : x > b ? b : x; let ps = 0x9e3779b9; const rr = () => { ps = (ps * 1664525 + 1013904223) >>> 0; return ps / 4294967296; };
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
    if (n) { L.felled += n; L.t = 0; L.kx = 1e9; } if (cy - r < 4) n += low(cx, cz, r, vx, vz); for (const f of L.on.hit) n += f(cx, cy, cz, r, vx, vy, vz); return n; };

  // how alarmed the streets are (0 to 1): it rises with what comes down and what goes off, and dies away; a scare is a place to run from for a moment
  const SC = []; for (let i = 0; i < 8; i++) SC.push({ x: 0, z: 0, r: 0, t: 0 }); let sn = 0;
  L.scare = (x, z, r, a = .2) => { const s = SC[sn = (sn + 1) % 8]; s.x = x; s.z = z; s.r = r; s.t = .8; L.alarm = Math.min(1, L.alarm + a); };
  const GN = 64, GC = 16, PG = new Uint8Array(GN * GN); let gx0 = 0, gz0 = 0;
  const cell = (x, z) => { const i = Math.floor((x - gx0) / GC), j = Math.floor((z - gz0) / GC); return i < 0 || j < 0 || i >= GN || j >= GN ? -1 : j * GN + i; };

  // people on the pavements round you: they walk; seeing you they stop and stare, then run from you and from what falls, along the pavement and round the corners; running spreads; some trip; they come back when it is calm
  // PM: 0 walking, 1 staring, 2 running, 3 fallen, 4 struck down, 5 gone till it is calm
  const PN = 520, people = inst(new THREE.BoxGeometry(.5, 1.7, .36), PN, new THREE.MeshLambertMaterial()); people.count = PN; for (let i = 0; i < PN; i++) people.setColorAt(i, _c.setRGB(.15 + hh(i, 1) * .6, .15 + hh(i, 2) * .5, .18 + hh(i, 3) * .5));
  const PX = new Float32Array(PN), PZ = new Float32Array(PN), PS = new Float32Array(PN), PT = new Float32Array(PN), PW = new Float32Array(PN), PD = new Int8Array(PN), PA = new Uint8Array(PN), PM = new Uint8Array(PN), PO = new Uint8Array(PN), PC = [0, 0, 0, 0, 0, 0]; let pInit = false, screamT = 0, pf = 0;
  const place = (i, edge) => { const s0 = Math.round(NY.streetOf(head.z)), byZ = edge && rr() < .4, s = s0 + (byZ ? (rr() < .5 ? -4 : 4) : Math.floor(rr() * 9) - 4); PA[i] = 0; PD[i] = rr() < .5 ? 1 : -1; PS[i] = 1 + rr() * .8; PZ[i] = NY.zOf(s) + (rr() < .5 ? 1 : -1) * (10.6 + rr() * 2.6); PX[i] = head.x + (edge && !byZ ? (rr() < .5 ? -1 : 1) * (296 + rr() * 24) : rr() * 640 - 320); PM[i] = 0; PT[i] = 0; PW[i] = PD[i] * Math.PI / 2; };
  function crowd(dt) {
    if (!pInit) { pInit = true; for (let i = 0; i < PN; i++) place(i, false); } pf++;
    const hx = head.x, hz = head.z, hs = Math.hypot(headV.x, headV.z), moving = hs > 3 && hs < 400, s0 = Math.round(NY.streetOf(hz)), zLo = NY.zOf(s0 + 4.5), zHi = NY.zOf(s0 - 4.5), wary = moving || L.alarm > .1;
    gx0 = Math.floor(hx / GC) * GC - GN * GC / 2; gz0 = Math.floor(hz / GC) * GC - GN * GC / 2; PG.fill(0);
    for (let i = 0; i < PN; i++) if (PM[i] === 2) { const k = cell(PX[i], PZ[i]); if (k >= 0 && (PG[k] & 63) < 60) PG[k]++; }
    const D = G.debris; for (let i = 0; i < D.length; i++) { const d = D[i]; if (d.asleep || d.dying || d.y > 70) continue; const k = cell(d.x, d.z); if (k >= 0) PG[k] |= d.y - d.r < 3 && !d.held ? 192 : 128; }
    for (const s of SC) { if (s.t <= 0) continue; s.t -= dt; for (let z = s.z - s.r; z <= s.z + s.r; z += GC) for (let x = s.x - s.r; x <= s.x + s.r; x += GC) { const k = cell(x, z); if (k >= 0) PG[k] |= 128; } }
    PC.fill(0);
    for (let i = 0; i < PN; i++) { let m = PM[i];
      if (m === 5) { if (L.calmT > 12 && rr() < dt * .05) { place(i, true); m = 0; } else { PC[5]++; people.setMatrixAt(i, _m.makeScale(0, 0, 0)); continue; } }
      let x = PX[i], z = PZ[i];
      if (Math.abs(x - hx) > 325 || z < zLo || z > zHi) { if (m === 2 || (L.alarm > .3 && rr() < .7)) { PM[i] = 5; PC[5]++; people.setMatrixAt(i, _m.makeScale(0, 0, 0)); continue; } if (Math.abs(x - hx) > 325) x += x > hx ? -640 : 640; if (z < zLo) z += 9 * NY.PITCH; else if (z > zHi) z -= 9 * NY.PITCH; if (m > 2) m = 0; }
      const dx = x - hx, dz = z - hz, d = Math.hypot(dx, dz), k = cell(x, z), fl = k >= 0 ? PG[k] : 0; let yaw = PW[i];
      if (d < 8 && moving && m !== 4) m = 4;
      if (m === 0) { if (PA[i]) z += PS[i] * PD[i] * dt; else x += PS[i] * PD[i] * dt; yaw = PA[i] ? (PD[i] > 0 ? 0 : Math.PI) : PD[i] * Math.PI / 2;
        if (fl & 128) m = fl & 64 && rr() < .3 ? 4 : 2; else if (d < 170 && (wary || d < 120) && rr() < dt * (2.6 - d / 75)) { m = 1; PT[i] = d < 60 ? .15 : .3 + rr() * 1.8 * (1 - L.alarm * .7); } else if (fl & 63 && rr() < dt * 3) { m = 1; PT[i] = .1 + rr() * .6; } }
      else if (m === 1) { PT[i] -= dt; yaw = Math.atan2(-dx, -dz); if (fl & 128) m = 2; else if (PT[i] <= 0) { if ((d < 240 && wary) || d < 50 || fl & 63) m = 2; else if (d > 200 || rr() < .5) m = 0; else PT[i] = 1 + rr() * 2; } }
      else if (m === 2) { const sp = (4.5 + PS[i] * 2) * dt;
        if (PA[i] === 0) { if (Math.abs(dx) > 6) PD[i] = dx > 0 ? 1 : -1; const a = R.ave(x), ln = a + (x < a ? -12.5 : 12.5), nx = x + sp * PD[i]; if ((x - ln) * (nx - ln) <= 0 && Math.abs(dz) > 25 && rr() < .45) { PA[i] = 1; x = ln; PD[i] = dz > 0 ? 1 : -1; } else x = nx; yaw = PD[i] * Math.PI / 2; }
        else { if (Math.abs(dz) > 6) PD[i] = dz > 0 ? 1 : -1; const zs = R.st(z), ln = zs + (z < zs ? -11.8 : 11.8), nz = z + sp * PD[i]; if ((z - ln) * (nz - ln) <= 0 && Math.abs(dx) > 25 && rr() < .4) { PA[i] = 0; z = ln; PD[i] = dx > 0 ? 1 : -1; } else z = nz; yaw = PD[i] > 0 ? 0 : Math.PI; }
        if (fl & 64 && rr() < dt * 2) m = 4; else if (rr() < dt * .05) { m = 3; PT[i] = 1.2 + rr() * 2; } else if (d > 290 && L.alarm < .4) m = 0; }
      else if (m === 3) { PT[i] -= dt; if (PT[i] <= 0) m = 2; }
      PX[i] = x; PZ[i] = z; PM[i] = m; PW[i] = yaw; PC[m]++;
      if (((i + pf) & 7) === 0 || pf < 2) PO[i] = inside(x, z) && shoreDist(x, z) > 22 ? 1 : 0; const ok = PO[i], lie = m > 2, sy = .85 + hh(i, 8) * .3; _q.setFromEuler(_e.set(lie ? Math.PI / 2 : m === 2 ? .3 : 0, yaw, 0)); people.setMatrixAt(i, _m.compose(_p.set(x, ok ? (lie ? .22 : .85 * sy) : -40, z), _q, _s.set(1, sy, 1))); }
    people.instanceMatrix.needsUpdate = true;
    screamT -= dt; if (PC[2] > 14 && screamT < 0) { screamT = 1.5 + rr() * 3; play('scream.mp3', .05 + Math.min(.12, PC[2] * .002), .85 + rr() * .4); }
  }
  // how many people are doing what, and how far from you those running are
  L.people = () => { let far = 0, n = 0; for (let i = 0; i < PN; i++) if (PM[i] === 2) { far += Math.hypot(PX[i] - head.x, PZ[i] - head.z); n++; } return { n: PN, walk: PC[0], stare: PC[1], run: PC[2], down: PC[3] + PC[4], away: PC[5], far: n ? far / n : 0, alarm: L.alarm }; };

  // the traffic: main.js's cars (its mesh and list), driven from here. A car coming at you brakes and swerves; stopped, it turns and flees or is left where it is; one going away speeds up; they run into each other and pile up, and honk; stepped on it is flat, kicked it flies
  // c.m: 0 driving, 1 stopped, 2 left there, 3 fleeing, 4 flat, 5 gone
  let TC = null, TA = null, cf = 0, honkT = 0;
  const horn = (d, v = 1) => { if (honkT > 0) return; honkT = .25 + rr() * .5; play(rr() < .7 ? 'horn.ogg' : 'crash_light.ogg', v * .22 / (1 + d / 90), .8 + rr() * .5); };
  const fresh = (c, far) => { const A = NY.AVES, hx = head.x, hz = head.z; c.m = 0; c.flat = 0; c.lead = -1; c.sw = 0; c.yo = 0; c.t = 0; c.v0 = 9 + rr() * 8; c.dir = rr() < .5 ? 1 : -1; const along = (far ? (rr() < .5 ? -1 : 1) * (385 + rr() * 60) : rr() * 900 - 450);
    if (rr() < .28) { const s = Math.round(NY.streetOf(hz)) + Math.floor(rr() * 11) - 5; c.ax = 1; c.road = s; c.rc = NY.zOf(s); c.dir = s % 2 ? -1 : 1; c.lat = rr() < .5 ? -1.9 : 1.9; c.p = hx + along; c.v0 *= .7; }
    else { let a0 = 0; while (a0 < A.length - 1 && A[a0] < hx - 520) a0++; let a1 = a0; while (a1 < A.length - 1 && A[a1 + 1] < hx + 520) a1++; c.a = a0 + Math.floor(rr() * (a1 - a0 + 1)); c.ax = 0; c.road = c.a; c.rc = A[c.a]; c.lat = -c.dir * (c.lane - 1.8); c.p = hz + along; }
    c.lo = c.lat; c.v = c.v0; c.ok = undefined; c.yaw = c.ax ? c.dir * Math.PI / 2 : c.dir > 0 ? 0 : Math.PI; };
  // a car under a foot or a fist: flat where it stands, or (hit hard) off down the street as a block of its own
  const stomp = (c, i, x, z, vx, vz) => { const sp = Math.hypot(vx, vz), col = TC.instanceColor.array, h = c.sz[1] / 2, w = c.sz[0] / 2, l = c.sz[2] / 2, k = sp > 100 ? 100 / sp : 1;
    if (sp > 60 && spawn(x, h + .4, z, c.ax ? l : w, h, c.ax ? w : l, [col[i * 3], col[i * 3 + 1], col[i * 3 + 2]], vx * k * 1.1 + (rr() - .5) * 8, 8 + rr() * 9, vz * k * 1.1 + (rr() - .5) * 8)) c.m = 5; else c.m = 4;
    c.flat = 1; c.v = 0; G.crushed = (G.crushed | 0) + 1; L.scare(x, z, 36, .08); puff(x, 2, z); L.thud = (L.thud | 0) + 1; };
  const bump = (c, o, x, z, d) => { c.v = 0; c.m = 1; c.t = 2 + rr() * 4; c.yo = (rr() - .5) * .9; if (o.m < 4) { o.yo += (rr() - .5) * .4; o.p += c.dir * .7; if (o.m === 0) { o.m = 1; o.t = 1 + rr() * 3; o.v = 0; } } puff(x, 1.5, z); if (d < 400) { play('crash_light.ogg', .5 / (1 + d / 70), .7 + rr() * .5); horn(d); } };
  L.drive = (dt, cars, CA) => { TC = cars; TA = CA; if (CA[0].v0 === undefined) for (const c of CA) fresh(c, false);
    const A = NY.AVES, hx = head.x, hz = head.z, hs = Math.hypot(headV.x, headV.z), moving = hs > 3 && hs < 400, wary = moving || L.alarm > .12, s0 = Math.round(NY.streetOf(hz)); cf++; honkT -= dt;
    for (let i = 0; i < CA.length; i++) { const c = CA[i];
      if (c.m === 5) { if (L.alarm < .3 && rr() < dt * .2) fresh(c, true); else { cars.setMatrixAt(i, _m.makeScale(0, 0, 0)); continue; } }
      if (c.ax ? Math.abs(c.p - hx) > 452 || Math.abs(c.road - s0) > 5 : Math.abs(c.p - hz) > 452 || Math.abs(c.rc - hx) > 800) { fresh(c, true); if (L.alarm > .4 && rr() < .6) { c.m = 5; cars.setMatrixAt(i, _m.makeScale(0, 0, 0)); continue; } }
      let x = c.ax ? c.p : c.rc + c.lo, z = c.ax ? c.rc + c.lo : c.p; const dx = x - hx, dz = z - hz, d = Math.hypot(dx, dz);
      if (c.m < 4 && d < 8.5 && moving) stomp(c, i, x, z, headV.x, headV.z);
      if (c.m === 0 || c.m === 3) { const al = (c.ax ? dx : dz) * c.dir, lat = Math.abs(c.ax ? dz : dx); let vt = c.m === 3 ? c.v0 * 1.9 : c.v0, brake = 5;
        if (c.m === 0 && wary && d < 240) { if (al < 0 && lat < 70) { const stop = 55 + (i % 7) * 10; vt = -al < stop ? 0 : Math.min(vt, (-al - stop) * .45); brake = 11; if (-al < stop + 45 && c.v > 2) c.sw = ((i % 3) - 1) * .4; if (c.v < .6 && vt < .6) { c.m = 1; c.v = 0; c.t = .4 + rr() * 3; if (rr() < .4) horn(d); } } else if (al >= 0 && d < 210) vt = c.v0 * 1.8; }
        for (const q of L.blocks) { if (!q.on) continue; const g = ((c.ax ? q.wx : q.wz) - c.p) * c.dir; if (g > 0 && g < 9 + c.v * 1.3 && Math.abs((c.ax ? q.wz : q.wx) - c.rc - c.lo) < 3.2) { vt = 0; brake = 12; } }
        if ((i & 3) === (cf & 3)) { let best = -1, bg = 60; for (let j = 0; j < CA.length; j++) { const o = CA[j]; if (o.ax !== c.ax || o.road !== c.road || j === i || o.m === 5 || Math.abs(o.lo - c.lo) > 1.6) continue; const g = (o.p - c.p) * c.dir; if (g > 0 && g < bg) { bg = g; best = j; } } c.lead = best; }
        if (c.lead >= 0) { const o = CA[c.lead], g = (o.p - c.p) * c.dir - (o.sz[2] + c.sz[2]) / 2, ov = o.m === 0 || o.m === 3 ? o.v * (o.dir === c.dir ? 1 : -1) : 0;
          if (g > -3 && g < 40 && o.m !== 5 && Math.abs(o.lo - c.lo) < 1.6) { if (g < .3) { if (c.v - ov > 3.5) bump(c, o, x, z, d); else { c.v = Math.min(c.v, Math.max(0, ov)); if (wary && c.v < .3 && d < 300 && rr() < dt * .25) horn(d, .7); } vt = Math.min(vt, Math.max(0, ov)); } else if (g < 3 + c.v * 1.1) vt = Math.min(vt, Math.max(0, ov - .5)); } }
        if (c.m !== 1) { c.v += clamp(vt - c.v, -brake * dt, 3.5 * dt); c.p += c.v * c.dir * dt; c.yo += clamp((c.v > 2 && vt < c.v - 1 ? c.sw : 0) - c.yo, -dt, dt); c.lo = clamp(c.lo + Math.sin(c.yo) * c.v * dt * (c.ax ? -c.dir : c.dir), -12.5, 12.5); if (!c.yo) c.lo += clamp(c.lat - c.lo, -4 * dt, 4 * dt); if (c.m === 3 && d > 340) c.m = 0; } }
      else if (c.m === 1) { c.t -= dt; if (c.t <= 0) { if (!wary || d > 250) { c.m = 0; c.sw = 0; } else if (rr() < .5) { c.m = 3; c.dir = -c.dir; c.lat = -c.lat; c.v = 1; c.sw = 0; c.yo = 0; c.lead = -1; } else c.m = 2; } }
      else if (c.m === 2) { if (L.calmT > 14 && rr() < dt * .12) { c.m = 0; c.sw = 0; } }
      let ty = (c.ax ? c.dir * Math.PI / 2 : c.dir > 0 ? 0 : Math.PI) + c.yo - c.yaw; ty -= Math.round(ty / (Math.PI * 2)) * Math.PI * 2; c.yaw += ty * Math.min(1, dt * 3.5);
      x = c.ax ? c.p : c.rc + c.lo; z = c.ax ? c.rc + c.lo : c.p; if (((i + cf) & 7) === 0 || c.ok === undefined) { const n = NY.streetOf(z), pk = NY.parkAt(n, x); c.ok = inside(x, z) && shoreDist(x, z) > 20 && !(pk && x > pk[3] + 20 && x < pk[4] - 20); } const ok = c.ok, fl = c.m === 4;
      cars.setMatrixAt(i, _m.compose(_p.set(x, ok ? (fl ? .42 : c.sz[1] / 2 + .25) : -50, z), _q.setFromAxisAngle(UP, c.yaw), _s.set(c.sz[0] * (fl ? 1.18 : 1), fl ? .34 : c.sz[1], c.sz[2] * (fl ? 1.06 : 1)))); }
    cars.instanceMatrix.needsUpdate = true; if (L.thud) { L.crash(3 + L.thud * 2); L.thud = 0; } };
  // a blow near the ground: the people and the cars it reaches
  const low = (cx, cz, r, vx, vz) => { let n = 0; for (let i = 0; i < PN; i++) if (PM[i] < 4 && Math.abs(PX[i] - cx) < r && Math.abs(PZ[i] - cz) < r) PM[i] = 4;
    if (TA) for (let i = 0; i < TA.length; i++) { const c = TA[i]; if (c.m > 3 || c.v0 === undefined) continue; const x = c.ax ? c.p : c.rc + c.lo, z = c.ax ? c.rc + c.lo : c.p; if (Math.hypot(x - cx, z - cz) < r + 2) { stomp(c, i, x, z, vx, vz); n++; } }
    for (const e of EM) if (e.on === 1 && Math.hypot(e.x - cx, e.z - cz) < r + 3) { e.on = 2; G.crushed = (G.crushed | 0) + 1; puff(e.x, 2, e.z); n++; } return n; };
  // something heavy rolling over the cars in its way (a tank): they are flat, and nobody's fault but its own
  L.press = (px, pz, r) => { if (TA) for (const c of TA) { if (c.m > 3 || c.v0 === undefined) continue; const x = c.ax ? c.p : c.rc + c.lo, z = c.ax ? c.rc + c.lo : c.p; if (Math.abs(x - px) < r && Math.abs(z - pz) < r) { c.m = 4; c.flat = 1; c.v = 0; puff(x, 1.5, z); L.thud = (L.thud | 0) + 1; } } };
  L.cars = () => { const n = [0, 0, 0, 0, 0, 0]; if (TA) for (const c of TA) n[c.m | 0]++; return { n: TA ? TA.length : 0, driving: n[0], stopped: n[1], left: n[2], fleeing: n[3], flat: n[4], gone: n[5], crushed: G.crushed | 0 }; };
  L.carNear = () => { let b = null, bd = 1e9; if (TA) for (const c of TA) { if (c.m > 3) continue; const x = c.ax ? c.p : c.rc + c.lo, z = c.ax ? c.rc + c.lo : c.p, d = Math.hypot(x - head.x, z - head.z); if (d < bd && inside(x, z)) { bd = d; b = { x, z, d, i: TA.indexOf(c) }; } } return b; };
  L.stomp = (i, vx = 5, vz = 0) => { const c = TA[i], x = c.ax ? c.p : c.rc + c.lo, z = c.ax ? c.rc + c.lo : c.p; stomp(c, i, x, z, vx, vz); return c.m; };

  // fire engines: when the streets have been alarmed a while they come up the avenues to where the damage is, lamps going, and stand off from you; they leave when it is calm
  const EN = 3, EM = [], emB = inst(new THREE.BoxGeometry(2.6, 3.1, 9.4), EN, lam({ color: 0xb01a14 })), emL = inst(new THREE.BoxGeometry(.9, .35, .5), EN * 2, new THREE.MeshBasicMaterial({ fog: false })); emB.visible = emL.visible = false; emB.count = EN; emL.count = EN * 2; let emT = 6;
  for (let i = 0; i < EN; i++) { EM.push({ on: 0, x: 0, z: 0, wx: 0, wz: 0, ax: 0, hd: 0, yaw: 0, g: { x: 0, z: 0, ax: 0 }, go: false }); L.blocks.push(EM[i]); }
  function engines(dt) { L.hot = L.alarm > .3 ? L.hot + dt : 0; emT -= dt; let any = false; const blink = Math.floor(G.clock * 5) % 2;
    if (L.hot > 4 && L.dmg.t > 0 && emT <= 0) { emT = 5; const e = EM.find(q => !q.on); if (e) { const ax = R.ave(L.dmg.x + (rr() - .5) * 300), sg = rr() < .5 ? 1 : -1; for (const k of [sg, -sg]) { const z = L.dmg.z + k * 470; if (inside(ax, z) && shoreDist(ax, z) > 25) { e.on = 1; e.x = ax; e.z = z; e.ax = 0; e.hd = e.yaw = k > 0 ? Math.PI : 0; e.go = false; e.g.ax = 0; e.g.x = R.ave(L.dmg.x); e.g.z = L.dmg.z + k * (38 + 22 * EM.indexOf(e)); break; } } } }
    for (let i = 0; i < EN; i++) { const e = EM[i]; if (!e.on) { emB.setMatrixAt(i, _m.makeScale(0, 0, 0)); emL.setMatrixAt(i * 2, _m); emL.setMatrixAt(i * 2 + 1, _m); continue; } any = true; const d = Math.hypot(e.x - head.x, e.z - head.z);
      if (e.on === 1) { if (L.calmT > 25 && !e.go) { e.go = true; e.g.ax = 0; e.g.x = e.ax ? R.ave(e.x) : e.x; e.g.z = e.z + (e.z > head.z ? 700 : -700); } if (d < 8.5 && Math.hypot(headV.x, headV.z) > 3) { e.on = 2; G.crushed = (G.crushed | 0) + 1; puff(e.x, 2, e.z); }
        else if (e.go || d > 80) { const ox = e.x, oz = e.z; R.drive(e, e.g, 17 * dt); if (!inside(e.x, e.z)) { e.x = ox; e.z = oz; } } if (d > 620 || (e.go && d > 520)) e.on = 0; L.sir = Math.max(L.sir, 1 / (1 + d / 90)); }
      else if (d > 520) e.on = 0;
      let ty = e.hd - e.yaw; ty -= Math.round(ty / (Math.PI * 2)) * Math.PI * 2; e.yaw += ty * Math.min(1, dt * 3); const fl = e.on === 2, rx = Math.cos(e.yaw) * -3.4, rz = Math.sin(e.yaw) * 3.4; _q.setFromAxisAngle(UP, e.yaw);
      e.wx = e.x + rx; e.wz = e.z + rz; emB.setMatrixAt(i, _m.compose(_p.set(e.x + rx, fl ? .5 : 1.85, e.z + rz), _q, _s.set(fl ? 1.15 : 1, fl ? .25 : 1, 1))); for (let k = 0; k < 2; k++) { emL.setMatrixAt(i * 2 + k, _m.compose(_p.set(e.x + rx + Math.cos(e.yaw) * (k ? .7 : -.7), fl ? -9 : 3.6, e.z + rz - Math.sin(e.yaw) * (k ? .7 : -.7)), _q, _s.set(1, 1, 1))); emL.setColorAt(i * 2 + k, (k ^ blink) ? _c.setRGB(1, .08, .05) : _c.setRGB(1, 1, 1)); } }
    emB.visible = emL.visible = any; if (any) { emB.instanceMatrix.needsUpdate = emL.instanceMatrix.needsUpdate = true; if (emL.instanceColor) emL.instanceColor.needsUpdate = true; } }
  L.engines = EM;

  // one step of the streets' mood and its people; react(dt) is that and the traffic, for a page stepped by hand
  function tick(dt) { const dd = G.down - L.down0; L.down0 = G.down; if (dd > 0) { L.alarm = Math.min(1, L.alarm + dd * .05); const d = G.debris[G.debris.length - 1]; if (d) { L.dmg.x = d.x; L.dmg.z = d.z; L.dmg.t = 60; } } L.dmg.t -= dt;
    L.alarm = Math.max(0, L.alarm - dt * .04); L.calmT = L.alarm < .1 ? L.calmT + dt : 0; crowd(dt); engines(dt); }
  L.react = (dt) => { tick(dt); if (TC) L.drive(dt, TC, TA); };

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
  L.unlock = (ac) => { if (AC || !ac) return; AC = ac; for (const f of L.on.unlock) f(ac); let left = SOUNDS.length; for (const f of SOUNDS) fetch(BASE + f).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => AC.decodeAudioData(b)).then(buf => { L.snd[f] = buf; }).catch(() => {}).finally(() => { if (--left === 0) { for (const f of ['city.mp3', 'wind.mp3', 'birds.mp3']) if (L.snd[f]) { const s = AC.createBufferSource(), g = gain(0); s.buffer = L.snd[f]; s.loop = true; s.connect(g); s.start(); L.loops[f] = g; } L.ready = true; } }); };
  const play = (f, v, rate = 1) => { if (!AC || !L.snd[f]) return false; const s = AC.createBufferSource(); s.buffer = L.snd[f]; s.playbackRate.value = rate; s.connect(gain(v)); s.start(); return true; };
  L.crash = (n) => { if (!AC || AC.currentTime - lastCrash < .12) return !!(AC && L.snd['crash_light.ogg']); lastCrash = AC.currentTime; return play(n < 3 ? 'crash_light.ogg' : n < 14 ? 'crash_medium.ogg' : 'crash_heavy.ogg', Math.min(1, .35 + n * .04), .55 + Math.random() * .25); };
  // a siren, made here: it is as loud as the nearest thing that carries one
  let sirG = null; const wail = (dt) => { if (!AC) return; if (!sirG) { if (L.sir < .02) return; const o = AC.createOscillator(), lf = AC.createOscillator(), lg = AC.createGain(), f = AC.createBiquadFilter(); sirG = AC.createGain(); o.type = 'sawtooth'; o.frequency.value = 900; lf.frequency.value = .32; lg.gain.value = 330; lf.connect(lg); lg.connect(o.frequency); f.type = 'lowpass'; f.frequency.value = 1800; sirG.gain.value = 0; o.connect(f); f.connect(sirG); sirG.connect(AC.destination); o.start(); lf.start(); } sirG.gain.value += (Math.min(.05, L.sir * .07) - sirG.gain.value) * Math.min(1, dt * 3); L.sir = 0; };
  function hear(dt) { if (!L.ready) return; const land = inside(head.x, head.z), n = NY.streetOf(head.z), park = land && !!NY.parkAt(n, head.x), set = (f, v) => { const g = L.loops[f]; if (g) g.gain.value += (v - g.gain.value) * Math.min(1, dt * 2); };
    set('city.mp3', land ? (park ? .12 : .34) * (.5 + .5 * G.day) : .06); set('wind.mp3', .1 + (land ? 0 : .12)); set('birds.mp3', park ? .3 * G.day : 0);
    wail(dt); L.hornT -= dt; if (L.hornT < 0) { L.hornT = 5 + Math.random() * 12; if (land && !park) play('horn.ogg', .05 + Math.random() * .08, .8 + Math.random() * .4); } }

  L.play = (f, v, rate) => play(f, v, rate);
  L.kinds = KINDS.length; L.stand = stand; L.streetTrees = ST;
  L.update = (dt) => { L.t -= dt; if (L.t <= 0 || Math.hypot(head.x - L.sx, head.z - L.sz) > 40) { L.t = 1; L.sx = head.x; L.sz = head.z; stand(); } if (Math.hypot(head.x - L.kx, head.z - L.kz) > 70) { L.kx = head.x; L.kz = head.z; plant(head.x, head.z); } L.steamT -= dt; if (L.steamT <= 0) { L.steamT = .22; const s0 = Math.round(NY.streetOf(head.z)); for (let k = 0; k < 3; k++) { const j = Math.floor(rnd() * 14), sn = s0 + (j % 7) - 3; let ax = NY.AVES[0]; for (const a of NY.AVES) if (Math.abs(a - head.x + ((j * 97) % 500) - 250) < Math.abs(ax - head.x + ((j * 97) % 500) - 250)) ax = a; const x = ax + 6, z = NY.zOf(sn) + 5; if (inside(x, z) && !NY.parkAt(sn, x) && hh(ax, sn) > .55) puff(x + rnd() * 2, 1 + rnd() * 3, z + rnd() * 2); } }
    tick(dt); for (const f of L.on.update) f(dt); flock(G.clock); sail(dt, G.clock); fly(dt, G.clock); hear(dt); };
  return L;
}
