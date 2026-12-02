// YOKOCHO's alley, built from a seed: rows of narrow buildings along each frontage, their doors, windows, signs, lanterns, pipes, poles and wires; returns geometry by surface, the lamps for the light bake, the glows and where the props stand
import * as THREE from 'three';
import { L, TILE } from './tex.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), T = (t) => t == null ? [1, 1, 1] : typeof t === 'number' ? [t, t, t] : t;
class Geo {
  constructor() { this.p = []; this.n = []; this.uv = []; this.l = []; this.t = []; this.i = []; this.nv = 0; }
  build() { const g = new THREE.BufferGeometry(), f = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.uv, 2)); g.setAttribute('aLayer', f(this.l, 1)); g.setAttribute('aTint', f(this.t, 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.i), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
}
const _a = V3(), _n = V3(), _m = new THREE.Matrix4(), UP = V3(0, 1, 0);

export class Builder {
  constructor(atlas, seed = 1985) {
    this.A = atlas; this.m = new THREE.Matrix4(); this.stack = []; this.chunks = []; this.ground = new Geo(); this.at = new Geo(); this.lights = []; this.glows = []; this.props = []; this.hums = []; this.chunk();
    let s = seed; this.r = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    this.ix = {};
  }
  chunk() { this.g = new Geo(); this.chunks.push(this.g); }
  push(m) { this.stack.push(this.m.clone()); this.m.multiply(m); } pop() { this.m.copy(this.stack.pop()); }
  rnd(a, b) { return a + this.r() * (b - a); } chance(p) { return this.r() < p; } of(a) { return a[Math.floor(this.r() * a.length)]; }
  pick(kind) { const l = this.A.list[kind]; if (!this.ix[kind]) this.ix[kind] = { i: Math.floor(this.r() * l.length) }; return l[this.ix[kind].i++ % l.length]; }
  // a rectangle from o along eu (su metres) and ev (sv metres), seen from the side cross(eu, ev) points to
  rect(layer, tint, o, eu, ev, su, sv, opt = {}) {
    const g = opt.geo || this.g, t = T(tint), tile = TILE[layer] * (opt.tile || 1), li = L[layer], u0 = opt.uo != null ? opt.uo : o[0] * eu[0] + o[1] * eu[1] + o[2] * eu[2], v0 = opt.vo != null ? opt.vo : o[0] * ev[0] + o[1] * ev[1] + o[2] * ev[2];
    _n.set(eu[1] * ev[2] - eu[2] * ev[1], eu[2] * ev[0] - eu[0] * ev[2], eu[0] * ev[1] - eu[1] * ev[0]).transformDirection(this.m);
    for (const [s, q] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { _a.set(o[0] + eu[0] * su * s + ev[0] * sv * q, o[1] + eu[1] * su * s + ev[1] * sv * q, o[2] + eu[2] * su * s + ev[2] * sv * q).applyMatrix4(this.m); g.p.push(_a.x, _a.y, _a.z); g.n.push(_n.x, _n.y, _n.z);
      const u = (u0 + su * s) / tile, v = (v0 + sv * q) / tile; opt.rot ? g.uv.push(v, u) : g.uv.push(u, v); g.l.push(li); g.t.push(t[0], t[1], t[2]); }
    g.i.push(g.nv, g.nv + 1, g.nv + 2, g.nv, g.nv + 2, g.nv + 3); g.nv += 4;
  }
  box(layer, tint, x0, y0, z0, x1, y1, z1, opt = {}) {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, s = opt.skip || '';
    if (!s.includes('f')) this.rect(layer, tint, [x0, y0, z1], [1, 0, 0], [0, 1, 0], dx, dy, opt); if (!s.includes('b')) this.rect(layer, tint, [x1, y0, z0], [-1, 0, 0], [0, 1, 0], dx, dy, opt);
    if (!s.includes('r')) this.rect(layer, tint, [x1, y0, z1], [0, 0, -1], [0, 1, 0], dz, dy, opt); if (!s.includes('l')) this.rect(layer, tint, [x0, y0, z0], [0, 0, 1], [0, 1, 0], dz, dy, opt);
    if (!s.includes('t')) this.rect(layer, tint, [x0, y1, z1], [1, 0, 0], [0, 0, -1], dx, dz, opt); if (!s.includes('d')) this.rect(layer, tint, [x0, y0, z0], [1, 0, 0], [0, 0, 1], dx, dz, opt);
  }
  // a wall facing +z at depth z with rectangular holes; each hole's sides are closed d deep
  wall(layer, tint, u0, u1, v0, v1, z, holes, opt = {}) {
    const us = [...new Set([u0, u1, ...holes.flatMap((h) => [h.u0, h.u1])])].filter((u) => u >= u0 && u <= u1).sort((a, b) => a - b), vs = [...new Set([v0, v1, ...holes.flatMap((h) => [h.v0, h.v1])])].filter((v) => v >= v0 && v <= v1).sort((a, b) => a - b);
    for (let j = 0; j < vs.length - 1; j++) { let run = null; for (let i = 0; i <= us.length - 1; i++) { const cu = (us[i] + us[i + 1]) / 2, cv = (vs[j] + vs[j + 1]) / 2, solid = i < us.length - 1 && !holes.some((h) => cu > h.u0 && cu < h.u1 && cv > h.v0 && cv < h.v1);
      if (solid && run == null) run = us[i]; if (!solid && run != null) { this.rect(layer, tint, [run, vs[j], z], [1, 0, 0], [0, 1, 0], us[i] - run, vs[j + 1] - vs[j], opt); run = null; } } }
    for (const h of holes) { const d = h.d, rl = h.layer || layer, rt = h.tint || tint;
      this.rect(rl, rt, [h.u0, h.v0, z], [0, 0, -1], [0, 1, 0], d, h.v1 - h.v0); this.rect(rl, rt, [h.u1, h.v0, z - d], [0, 0, 1], [0, 1, 0], d, h.v1 - h.v0);
      if (h.v0 > v0 + 0.01) this.rect(rl, rt, [h.u0, h.v0, z], [1, 0, 0], [0, 0, -1], h.u1 - h.u0, d); this.rect(rl, rt, [h.u0, h.v1, z - d], [1, 0, 0], [0, 0, 1], h.u1 - h.u0, d); }
  }
  // any three geometry, placed by a local matrix
  geom(layer, tint, geo, mat, uvs = 1) {
    const g = this.g, t = T(tint), li = L[layer], P = geo.attributes.position, N = geo.attributes.normal, UV = geo.attributes.uv, I = geo.index; _m.multiplyMatrices(this.m, mat);
    for (let i = 0; i < P.count; i++) { _a.fromBufferAttribute(P, i).applyMatrix4(_m); g.p.push(_a.x, _a.y, _a.z); _n.fromBufferAttribute(N, i).transformDirection(_m); g.n.push(_n.x, _n.y, _n.z); g.uv.push(UV.getX(i) * uvs, UV.getY(i) * uvs); g.l.push(li); g.t.push(t[0], t[1], t[2]); }
    for (let i = 0; i < I.count; i++) g.i.push(g.nv + I.getX(i)); g.nv += P.count;
  }
  tube(layer, tint, p, q, rad, sides = 5) { const a = V3(...p), b = V3(...q), d = b.clone().sub(a), len = d.length(); if (len < 1e-4) return; const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), V3(1, 1, 1)); this.geom(layer, tint, new THREE.CylinderGeometry(rad, rad, len, sides, 1, true), m, 0.3); }
  wire(p, q, sag, rad = 0.012) { let a = p; for (let i = 1; i <= 8; i++) { const t = i / 8, b = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - sag * 4 * t * (1 - t), p[2] + (q[2] - p[2]) * t]; this.tube('plain', 0.02, a, b, rad, 3); a = b; } }
  // a rectangle of the atlas; emit above 0 is a lit face
  aq(name, emit, o, eu, ev, su, sv, tint) {
    const g = this.at, R = this.A.R[name], t = T(tint); _n.set(eu[1] * ev[2] - eu[2] * ev[1], eu[2] * ev[0] - eu[0] * ev[2], eu[0] * ev[1] - eu[1] * ev[0]).transformDirection(this.m);
    for (const [s, q] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { _a.set(o[0] + eu[0] * su * s + ev[0] * sv * q, o[1] + eu[1] * su * s + ev[1] * sv * q, o[2] + eu[2] * su * s + ev[2] * sv * q).applyMatrix4(this.m); g.p.push(_a.x, _a.y, _a.z); g.n.push(_n.x, _n.y, _n.z); g.uv.push(R.u0 + (R.u1 - R.u0) * s, R.v0 + (R.v1 - R.v0) * q); g.l.push(emit); g.t.push(t[0], t[1], t[2]); }
    g.i.push(g.nv, g.nv + 1, g.nv + 2, g.nv, g.nv + 2, g.nv + 3); g.nv += 4;
  }
  ageom(name, emit, geo, mat) {
    const g = this.at, R = this.A.R[name], P = geo.attributes.position, N = geo.attributes.normal, UV = geo.attributes.uv, I = geo.index; _m.multiplyMatrices(this.m, mat);
    for (let i = 0; i < P.count; i++) { _a.fromBufferAttribute(P, i).applyMatrix4(_m); g.p.push(_a.x, _a.y, _a.z); _n.fromBufferAttribute(N, i).transformDirection(_m); g.n.push(_n.x, _n.y, _n.z); g.uv.push(R.u0 + (R.u1 - R.u0) * UV.getX(i), R.v0 + (R.v1 - R.v0) * UV.getY(i)); g.l.push(emit); g.t.push(1, 1, 1); }
    for (let i = 0; i < I.count; i++) g.i.push(g.nv + I.getX(i)); g.nv += P.count;
  }
  light(x, y, z, c, k, r) { _a.set(x, y, z).applyMatrix4(this.m); this.lights.push({ x: _a.x, y: _a.y, z: _a.z, c: [c[0] * k, c[1] * k, c[2] * k], r }); }
  glow(x, y, z, c, size, k) { _a.set(x, y, z).applyMatrix4(this.m); this.glows.push({ x: _a.x, y: _a.y, z: _a.z, c, size, k }); }
  prop(name, x, y, z, ry = 0, s = 1, tint = 1) { this.props.push({ name, tint: T(tint), m: this.m.clone().multiply(new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), V3(s, s, s))) }); }
  hum(x, y, z, kind) { _a.set(x, y, z).applyMatrix4(this.m); this.hums.push({ x: _a.x, y: _a.y, z: _a.z, kind }); }
}

const WARM = [1, 0.6, 0.26], DARKWOOD = [0.16, 0.12, 0.1], ALU = [0.34, 0.36, 0.38];
const STYLES = [{ g: 'wood_black', u: 'wood_black' }, { g: 'cedar', gt: [0.2, 0.15, 0.13], u: 'plaster' }, { g: 'corrugated', u: 'corrugated', ut: [0.8, 0.75, 0.7] }, { g: 'siding', u: 'siding' }, { g: 'plaster_grey', u: 'iron' }, { g: 'tile', u: 'plaster', gt: [0.75, 0.7, 0.6] },
  { g: 'concrete', u: 'concrete' }, { g: 'wood_black', u: 'iron', ut: [0.6, 0.66, 0.6] }, { g: 'bamboo', gt: [0.6, 0.55, 0.45], u: 'plaster_grey' }, { g: 'siding', u: 'corrugated', ut: [0.55, 0.7, 0.75] }, { g: 'plaster', u: 'wood_black' }, { g: 'iron', gt: [0.7, 0.75, 0.7], u: 'iron', ut: [0.7, 0.75, 0.7] }];
const ROT = {};

function lantern(B, u, y, z, big) {
  const name = B.pick('lantern'), R = big ? 0.24 : 0.16, h = big ? 0.62 : 0.4, pts = []; for (let j = 0; j <= 8; j++) { const t = j / 8; pts.push(new THREE.Vector2(R * (0.6 + 0.4 * Math.sin(Math.PI * t)), (t - 0.5) * h)); }
  B.ageom(name, 1.7, new THREE.LatheGeometry(pts, 14), new THREE.Matrix4().makeTranslation(u, y, z));
  for (const s of [-1, 1]) B.geom('plain', 0.02, new THREE.CylinderGeometry(R * 0.62, R * 0.62, 0.04, 10), new THREE.Matrix4().makeTranslation(u, y + s * (h / 2 + 0.015), z));
  B.tube('plain', 0.02, [u, y + h / 2, z], [u, y + h / 2 + 0.25, z], 0.004, 3);
  const c = B.A.col[name], lc = [c[0] * 0.5 + 0.5, c[1] * 0.5 + 0.25, c[2] * 0.5 + 0.1]; B.light(u, y, z + 0.1, lc, big ? 1.5 : 0.9, big ? 5.5 : 4.5); B.glow(u, y, z, lc, big ? 1.1 : 0.75, 0.3);
}
function vsign(B, u, y0, h, w = 0.5) {   // a lit sign standing out from the wall, read from both ways along the alley
  const name = B.pick('v'), R = B.A.R[name], c = B.A.col[name], z0 = 0.14, e = 1.5; let hh = w / R.a; if (hh > h) { hh = h; w = h * R.a; }
  B.box('plain', 0.03, u - 0.07, y0, z0, u + 0.07, y0 + hh, z0 + w); for (const y of [y0 + hh * 0.2, y0 + hh * 0.8]) B.box('plain', 0.05, u - 0.02, y - 0.02, -0.02, u + 0.02, y + 0.02, z0);
  B.aq(name, e, [u + 0.072, y0, z0 + w], [0, 0, -1], [0, 1, 0], w, hh); B.aq(name, e, [u - 0.072, y0, z0], [0, 0, 1], [0, 1, 0], w, hh);
  const n = Math.max(1, Math.round(hh / 0.9)); for (let i = 0; i < n; i++) { const y = y0 + hh * (i + 0.5) / n; for (const s of [-1, 1]) B.light(u + s * 0.4, y, z0 + w / 2, c, 0.42, 5); }
  for (const s of [-1, 1]) B.glow(u + s * 0.1, y0 + hh / 2, z0 + w / 2, c, 0.5 + hh * 0.35, 0.22); if (B.chance(0.3)) B.hum(u, y0 + hh / 2, z0 + w / 2, 'neon');
  return hh;
}
function window_(B, holes, u, v, w, h, lit, shoji) {
  const d = 0.1, name = shoji ? B.pick('shoji') : lit ? B.pick('win') : B.pick('dark'); holes.push({ u0: u, u1: u + w, v0: v, v1: v + h, d });
  return () => { B.aq(name, lit ? (shoji ? 1.1 : 0.95) : 0.2, [u, v, -d + 0.005], [1, 0, 0], [0, 1, 0], w, h); B.box('plain', shoji ? DARKWOOD : ALU, u - 0.03, v - 0.05, -0.02, u + w + 0.03, v, 0.04);
    if (lit) { const c = B.A.col[name]; B.light(u + w / 2, v + h / 2, 0.4, c, 0.5, 4.2); B.glow(u + w / 2, v + h / 2, 0.02, c, 0.9, 0.1); } };
}
function bike(B, u, z, ry, tint) {
  B.push(new THREE.Matrix4().compose(V3(u, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, ry, 0, 'YXZ')), V3(1, 1, 1))); const t = (p, q, r = 0.014) => B.tube('plain', tint, [p[0], p[1], 0], [q[0], q[1], 0], r, 5);
  const A = [-0.52, 0.33], BB = [-0.06, 0.3], S = [-0.2, 0.86], Hd = [0.36, 0.9], Hb = [0.4, 0.64], F = [0.52, 0.33];
  for (const w of [A, F]) B.geom('plain', 0.03, new THREE.TorusGeometry(0.32, 0.018, 5, 18), new THREE.Matrix4().makeTranslation(w[0], w[1], 0));
  for (const w of [A, F]) for (let k = 0; k < 6; k++) { const a = k * Math.PI / 6; B.tube('plain', 0.25, [w[0] - Math.cos(a) * 0.31, w[1] - Math.sin(a) * 0.31, 0], [w[0] + Math.cos(a) * 0.31, w[1] + Math.sin(a) * 0.31, 0], 0.003, 3); }
  t(A, BB); t(BB, S, 0.016); t(A, [S[0], S[1] - 0.12]); t([S[0] + 0.02, S[1] - 0.14], Hb, 0.016); t(BB, Hb, 0.018); t(Hd, Hb, 0.016); t(Hb, F); t(Hd, [0.33, 1.03]); B.tube('plain', 0.2, [0.33, 1.03, -0.27], [0.33, 1.03, 0.27], 0.011, 5);
  B.box('plain', 0.03, S[0] - 0.13, S[1], -0.07, S[0] + 0.12, S[1] + 0.05, 0.07); B.box('metal', 0.5, 0.42, 0.78, -0.17, 0.7, 0.98, 0.17, { skip: 't' }); B.box('plain', 0.1, -0.78, 0.66, -0.07, -0.3, 0.68, 0.07); B.pop();
}

// one building, W metres of frontage, in its own frame: x along the front, y up, z out into the alley
function lot(B, W, o) {
  const r = () => B.r(), st = o.style, floors = o.floors, H0 = 2.75, Hs = 2.55, H = H0 + (floors - 1) * Hs, D = 6, gl = st.g, gt = st.gt || 1, ul = st.u, ut = st.ut || 1, kind = o.kind, holes = [], after = [];
  const rot = (l) => ({ rot: l in ROT });
  // the ground floor
  if (kind === 'izakaya' || kind === 'ramen') {
    const dw = 1.7, du = B.rnd(0.5, Math.max(0.55, W - dw - 0.5)), dname = B.pick('sdoor'); holes.push({ u0: du, u1: du + dw, v0: 0, v1: 2.0, d: 0.16, layer: 'plain', tint: DARKWOOD });
    after.push(() => { B.aq(dname, 1.15, [du, 0.03, -0.155], [1, 0, 0], [0, 1, 0], dw, 1.97); B.box('plain', DARKWOOD, du - 0.06, 2.0, -0.02, du + dw + 0.06, 2.1, 0.05); B.box('plain', [0.2, 0.2, 0.2], du - 0.02, 0, -0.16, du + dw + 0.02, 0.03, 0.02);
      for (const y of [0.9, 1.6]) B.light(du + dw / 2, y, 0.45, WARM, 0.75, 5.5); B.glow(du + dw / 2, 1.1, 0.05, WARM, 1.5, 0.1);
      B.aq(B.pick('noren'), 0.1, [du + 0.05, 1.5, 0.07], [1, 0, 0], [0, 1, 0], dw - 0.1, 0.55); B.tube('hinoki', 0.5, [du - 0.05, 2.06, 0.07], [du + dw + 0.05, 2.06, 0.07], 0.014, 5);
      const side = du > W - du - dw ? -1 : 1, lu = side > 0 ? du + dw + 0.32 : du - 0.32; lantern(B, lu, 1.75, 0.3, kind === 'ramen'); if (B.chance(0.45)) lantern(B, side > 0 ? du - 0.28 : du + dw + 0.28, 1.8, 0.28, false);
      const hn = B.pick('h'), hw = Math.min(W - 0.4, 2.2), hu = Math.min(Math.max(0.2, du + dw / 2 - hw / 2), W - hw - 0.2); B.box('plain', 0.03, hu - 0.03, 2.98, 0, hu + hw + 0.03, 2.98 + hw / B.A.R[hn].a + 0.06, 0.1); B.aq(hn, 1.4, [hu, 3.01, 0.102], [1, 0, 0], [0, 1, 0], hw, hw / B.A.R[hn].a);
      for (const k of [0.25, 0.75]) B.light(hu + hw * k, 3.2, 0.45, B.A.col[hn], 0.45, 4.5); B.glow(hu + hw / 2, 3.2, 0.12, B.A.col[hn], 1.3, 0.14);
      if (B.chance(0.6)) { const sn = B.pick('stand'), su = side > 0 ? du - 0.5 : du + dw + 0.5; if (su > 0.3 && su < W - 0.3) { B.box('plain', 0.04, su - 0.2, 0, 0.22, su + 0.2, 1.05, 0.5); B.aq(sn, 1.3, [su - 0.18, 0.1, 0.502], [1, 0, 0], [0, 1, 0], 0.36, 0.92); B.light(su, 0.6, 0.85, B.A.col[sn], 0.35, 3.5); B.glow(su, 0.6, 0.52, B.A.col[sn], 0.7, 0.14); } }
      if (kind === 'ramen') { B.prop('small_lpg_tank', Math.max(0.3, du - 0.6), 0, 0.28, r() * 6); B.hum(du + dw / 2, 1.2, 0.1, 'kitchen'); } else if (B.chance(0.7)) { const cu = side > 0 ? Math.max(0.35, du - 0.9) : Math.min(W - 0.35, du + dw + 0.9); B.prop('plastic_crate_02', cu, 0, 0.3, r() * 0.3, 1, [0.9, 0.75, 0.3]); B.prop('plastic_crate_02', cu, 0.26, 0.3, r() * 0.3, 1, [0.9, 0.75, 0.3]); if (B.chance(0.5)) B.prop('plastic_crate_02', cu + 0.03, 0.52, 0.31, r() * 0.4, 1, [0.4, 0.5, 0.9]); }
      const mn = B.pick('menu'), mu = side > 0 ? du - 0.75 : du + dw + 0.15; if (mu > 0.1 && mu + 0.6 < W - 0.1 && B.chance(0.6)) { B.box('plain', 0.04, mu - 0.02, 1.28, 0, mu + 0.62, 1.76, 0.06); B.aq(mn, 1.1, [mu, 1.3, 0.062], [1, 0, 0], [0, 1, 0], 0.6, 0.44); B.light(mu + 0.3, 1.5, 0.4, B.A.col[mn], 0.3, 3); }
    });
    // a pent roof of tiles over the door
    after.push(() => { const y = 2.72, out = 0.72; B.rect('roof', 0.7, [0.05, y - 0.22, out], [1, 0, 0], [0, 0.33, -0.944], W - 0.1, out / 0.944); B.rect('plain', DARKWOOD, [W - 0.05, y - 0.25, out], [-1, 0, 0], [0, 0.33, -0.944], W - 0.1, out / 0.944); B.box('plain', DARKWOOD, 0.05, y - 0.27, out - 0.03, W - 0.05, y - 0.2, out + 0.01);
      for (let u = 0.25; u < W; u += 0.9) B.box('plain', DARKWOOD, u - 0.025, y - 0.3, 0, u + 0.025, y - 0.22, out - 0.05); });
    if (W - du - dw > 1.7 || du > 1.7) { const wu = du > 1.7 ? B.rnd(0.35, du - 1.3) : du + dw + B.rnd(0.35, W - du - dw - 1.3); after.push(window_(B, holes, wu, 1.0, 0.95, 0.85, true, true)); after.push(() => { for (let k = 0; k < 8; k++) B.box('plain', DARKWOOD, wu + 0.04 + k * 0.125, 0.95, 0.0, wu + 0.07 + k * 0.125, 1.9, 0.04); }); }
  } else if (kind === 'bar') {
    const du = B.rnd(0.4, W - 1.4), dw = 0.86; holes.push({ u0: du, u1: du + dw, v0: 0, v1: 2.02, d: 0.12 });
    const dt = B.of([[0.5, 0.12, 0.1], [0.12, 0.2, 0.3], [0.2, 0.14, 0.1], [0.1, 0.25, 0.18]]);
    after.push(() => { B.rect('hinoki', dt, [du, 0, -0.12], [1, 0, 0], [0, 1, 0], dw, 2.02, { rot: 1 }); B.box('plain', [0.5, 0.42, 0.2], du + dw - 0.14, 0.95, -0.12, du + dw - 0.1, 1.15, -0.07);
      const wn = B.pick('win'); B.aq(wn, 0.9, [du + dw * 0.3, 1.45, -0.115], [1, 0, 0], [0, 1, 0], dw * 0.4, 0.3); B.light(du + dw / 2, 1.6, 0.25, B.A.col[wn], 0.15, 2.5);
      const nn = B.pick('neon'), nw = Math.min(1.1, W - 0.6), nh = nw / B.A.R[nn].a, nu = Math.min(Math.max(0.2, du + dw / 2 - nw / 2), W - nw - 0.2); B.box('plain', 0.02, nu - 0.02, 2.18, 0, nu + nw + 0.02, 2.22 + nh, 0.05); B.aq(nn, 2.2, [nu, 2.2, 0.052], [1, 0, 0], [0, 1, 0], nw, nh);
      B.light(nu + nw / 2, 2.2 + nh / 2, 0.4, B.A.col[nn], 0.9, 4.5); B.glow(nu + nw / 2, 2.2 + nh / 2, 0.08, B.A.col[nn], 1.3, 0.22); B.hum(nu + nw / 2, 2.3, 0.1, 'neon');
      if (du > 1.2) B.prop('exterior_aircon_unit', du - 0.7, 0.06, 0.24, Math.PI, 1); else if (W - du - dw > 1.2) B.prop('exterior_aircon_unit', du + dw + 0.7, 0.06, 0.24, Math.PI, 1);
      for (let k = 0; k < 2; k++) if (B.chance(0.7)) { const pu = B.rnd(0.2, W - 0.7); if (pu + 0.42 < du || pu > du + dw) B.aq(B.pick('poster'), 0, [pu, 1.05 + r() * 0.3, 0.006], [1, 0, 0], [0, 1, 0], 0.4, 0.56, 0.8); } });
  } else if (kind === 'shutter') {
    const sw = Math.min(W - 0.8, 3), su = B.rnd(0.3, W - sw - 0.3), tint = B.of([[0.75, 0.78, 0.8], [0.45, 0.6, 0.7], [0.5, 0.65, 0.5], [0.8, 0.6, 0.45], [0.6, 0.6, 0.6]]); holes.push({ u0: su, u1: su + sw, v0: 0, v1: 2.35, d: 0.08 });
    after.push(() => { B.rect('shutter', tint, [su, 0, -0.08], [1, 0, 0], [0, 1, 0], sw, 2.35); B.box('plain', ALU, su - 0.05, 2.35, -0.02, su + sw + 0.05, 2.5, 0.06);
      if (B.chance(0.55)) { const vn = B.pick('vend'), vu = su + B.rnd(0.1, sw - 1.1); B.box('plain', vn === 'vd1' ? [0.5, 0.05, 0.04] : [0.6, 0.62, 0.65], vu, 0, 0.02, vu + 1.0, 1.83, 0.7); B.aq(vn, 1.35, [vu + 0.01, 0.02, 0.702], [1, 0, 0], [0, 1, 0], 0.98, 1.79); for (const y of [0.7, 1.4]) B.light(vu + 0.5, y, 1.1, B.A.col[vn], 0.8, 5.5); B.glow(vu + 0.5, 1.2, 0.72, B.A.col[vn], 1.6, 0.16); B.hum(vu + 0.5, 1, 0.5, 'neon'); B.prop('metal_trash_can', vu + (vu - su > 0.9 ? -0.4 : 1.35), 0, 0.3, r() * 6, 0.9); }
      else { bike(B, su + sw * 0.35, 0.32, B.rnd(-0.25, 0.25), [0.1, 0.12, 0.2]); if (B.chance(0.5)) bike(B, su + sw * 0.7, 0.36, Math.PI + B.rnd(-0.3, 0.3), [0.3, 0.05, 0.05]); } });
  } else {   // a house
    const du = B.rnd(0.4, W - 1.4), dw = 0.9; holes.push({ u0: du, u1: du + dw, v0: 0, v1: 1.98, d: 0.14 }); const lit = B.chance(0.45);
    after.push(() => { B.rect('cedar', [0.3, 0.24, 0.2], [du, 0, -0.14], [1, 0, 0], [0, 1, 0], dw, 1.98); const gname = lit ? B.pick('win') : B.pick('dark'); B.aq(gname, lit ? 0.8 : 0.2, [du + 0.14, 0.9, -0.135], [1, 0, 0], [0, 1, 0], dw - 0.28, 0.9);
      if (lit) B.light(du + dw / 2, 1.4, 0.35, B.A.col[gname], 0.4, 4); B.box('plain', DARKWOOD, du - 0.05, 1.98, -0.02, du + dw + 0.05, 2.06, 0.04);
      const pu = du > 1.3 ? du - 0.5 : du + dw + 0.5; if (pu > 0.3 && pu < W - 0.3) { B.prop(B.of(['potted_plant_02', 'planter_box_01']), pu, 0.1, 0.3, r() * 6, 0.8); if (B.chance(0.5)) B.prop('potted_plant_04', pu + 0.35, 0, 0.2, r() * 6, 1.6); if (B.chance(0.4)) B.prop('wooden_bucket_01', pu - 0.4, 0, 0.25, r() * 6, 0.9); }
      if (B.chance(0.35)) bike(B, Math.min(W - 1, Math.max(1, du + (du > W / 2 ? -1.2 : dw + 1.2))), 0.3, B.rnd(-0.2, 0.2), [0.05, 0.2, 0.1]); });
    if (W - du - dw > 1.8 || du > 1.8) { const wu = du > 1.8 ? B.rnd(0.35, du - 1.4) : du + dw + B.rnd(0.35, W - du - dw - 1.4); after.push(window_(B, holes, wu, 1.05, 1.1, 0.9, B.chance(0.5), B.chance(0.5))); }
    after.push(() => { const y = 2.5, out = 0.5; B.rect('iron', 0.5, [0.05, y - 0.12, out], [1, 0, 0], [0, 0.25, -0.968], W - 0.1, out / 0.968); B.rect('plain', DARKWOOD, [W - 0.05, y - 0.14, out], [-1, 0, 0], [0, 0.25, -0.968], W - 0.1, out / 0.968); });
  }
  B.wall(gl, gt, 0, W, 0, H0, 0, holes, rot(gl)); after.forEach((f) => f());
  B.box('concrete', 0.5, 0, 0, 0, W, 0.18, 0.025, { skip: 'bdlr' });
  // the floors above
  const uholes = [], uafter = [];
  for (let f = 1; f < floors; f++) { const y = H0 + (f - 1) * Hs, n = Math.max(1, Math.floor(W / 2.3)), gap = W / n;
    for (let k = 0; k < n; k++) { if (B.chance(0.15)) continue; const ww = Math.min(1.5, gap - 0.7), wu = k * gap + (gap - ww) / 2, wy = y + 0.85, lit = B.chance(o.simple ? 0.3 : 0.38); uafter.push(window_(B, uholes, wu, wy, ww, 1.15, lit, false));
      if (B.chance(0.4)) uafter.push(() => { for (const yy of [wy - 0.1, wy + 0.3, wy + 0.6]) B.tube('plain', 0.08, [wu - 0.1, yy, 0.14], [wu + ww + 0.1, yy, 0.14], 0.012, 4); for (const uu of [wu - 0.1, wu + ww + 0.1]) B.tube('plain', 0.08, [uu, wy - 0.15, 0.14], [uu, wy + 0.6, 0.14], 0.012, 4); });
      else if (B.chance(0.5)) uafter.push(() => { B.prop('exterior_aircon_unit', wu + ww / 2, wy - 0.72, 0.3, Math.PI, 0.9); B.box('plain', 0.08, wu + ww / 2 - 0.4, wy - 0.76, 0, wu + ww / 2 + 0.4, wy - 0.72, 0.5); B.tube('plain', [0.5, 0.5, 0.45], [wu + ww / 2 + 0.45, wy - 0.4, 0.05], [wu + ww / 2 + 0.45, 0.2, 0.05], 0.025, 5); }); } }
  if (floors > 1) { B.wall(ul, ut, 0, W, H0, H, 0, uholes, rot(ul)); uafter.forEach((f) => f()); B.box('plain', 0.06, 0, H0 - 0.06, 0, W, H0 + 0.04, 0.03, { skip: 'b' }); }
  // signs that stand out from the wall, pipes, the eave
  if (!o.simple) { if (floors > 1 && B.chance(0.7)) { const u = B.chance(0.5) ? B.rnd(0.25, 0.7) : W - B.rnd(0.25, 0.7), hh = vsign(B, u, H0 + B.rnd(0.15, 0.5), Math.min(H - H0 - 0.5, B.rnd(1.6, 3.4)), B.rnd(0.42, 0.58)); if (B.chance(0.25) && H - H0 - hh > 2.2) vsign(B, u, H0 + hh + 0.9, 1.3, 0.45); }
    if (B.chance(0.16)) { const rn = B.pick('round'), u = B.rnd(0.6, W - 0.6), y = H0 + B.rnd(0.3, 1.2), c = B.A.col[rn]; B.aq(rn, 1.5, [u + 0.04, y, 0.9], [0, 0, -1], [0, 1, 0], 0.75, 0.75); B.aq(rn, 1.5, [u - 0.04, y, 0.15], [0, 0, 1], [0, 1, 0], 0.75, 0.75); B.box('plain', 0.03, u - 0.02, y + 0.35, 0, u + 0.02, y + 0.4, 0.16); for (const s of [-1, 1]) B.light(u + s * 0.4, y + 0.37, 0.52, c, 0.45, 4.5); B.glow(u, y + 0.37, 0.52, c, 0.9, 0.2); } }
  const pu = B.chance(0.5) ? 0.09 : W - 0.09; B.tube('plain', B.of([[0.35, 0.33, 0.3], [0.2, 0.2, 0.2], [0.4, 0.26, 0.18]]), [pu, 0, 0.07], [pu, H, 0.07], 0.045, 6);
  B.rect(ul, ut, [0.02, 0, 0], [0, 0, -1], [0, 1, 0], D, H, rot(ul)); B.rect(ul, ut, [W - 0.02, 0, -D], [0, 0, 1], [0, 1, 0], D, H, rot(ul));
  { const out = 0.55, s = Math.hypot(0.42, 1.5); B.rect(B.chance(0.5) ? 'roof' : 'iron', 0.55, [-0.08, H - 0.06, out], [1, 0, 0], [0, 0.42 / s, -1.5 / s], W + 0.16, s); B.rect('plain', [0.1, 0.09, 0.08], [W + 0.08, H - 0.09, out], [-1, 0, 0], [0, 0.42 / s, -1.5 / s], W + 0.16, s); B.box('plain', [0.12, 0.1, 0.09], -0.08, H - 0.14, out - 0.02, W + 0.08, H - 0.05, out + 0.02); }
  return H;
}

function frontage(B, org, ry, len, o = {}) {
  B.push(new THREE.Matrix4().makeRotationY(ry).setPosition(org[0], 0, org[2])); let u = 0, run = 0;
  while (u < len - 0.01) { let W = B.rnd(2.9, 5.6); if (len - u - W < 2.9) W = len - u; const k = B.r(), kind = o.simple ? (k < 0.5 ? 'house' : k < 0.75 ? 'shutter' : 'bar') : k < 0.3 ? 'izakaya' : k < 0.43 ? 'ramen' : k < 0.63 ? 'bar' : k < 0.78 ? 'shutter' : 'house';
    B.push(new THREE.Matrix4().makeTranslation(u, 0, 0)); lot(B, W, { kind: W < 3.1 && (kind === 'izakaya' || kind === 'ramen') ? 'bar' : kind, style: B.of(STYLES), floors: 2 + (B.chance(0.45) ? 1 : 0) + (B.chance(0.12) ? 1 : 0), simple: o.simple }); B.pop(); u += W; run += W; if (run > 18) { B.chunk(); run = 0; } }
  B.pop(); B.chunk();
}
function pole(B, x, z, side) {
  B.geom('concrete', 0.5, new THREE.CylinderGeometry(0.1, 0.14, 8.6, 8), new THREE.Matrix4().makeTranslation(x, 4.3, z), 1); B.box('plain', 0.12, x - 0.9, 7.7, z - 0.04, x + 0.9, 7.78, z + 0.04); B.box('plain', 0.12, x - 0.7, 7.1, z - 0.04, x + 0.7, 7.18, z + 0.04);
  B.geom('plain', [0.3, 0.32, 0.33], new THREE.CylinderGeometry(0.2, 0.2, 0.62, 10), new THREE.Matrix4().makeTranslation(x - side * 0.05, 6.5, z + 0.3), 1);
  B.tube('plain', 0.1, [x, 5.3, z], [x - side * 0.9, 5.55, z], 0.025, 5); B.box('plain', 0.1, x - side * 0.9 - 0.2, 5.5, z - 0.07, x - side * 0.9 + 0.2, 5.58, z + 0.07);
  const c = [0.72, 0.95, 0.86]; B.aq('white', 3, [x - side * 0.9 - 0.18, 5.495, z + 0.06], [1, 0, 0], [0, 0, -1], 0.36, 0.12, c); B.light(x - side * 0.9, 5.2, z, c, 3.2, 9); B.light(x - side * 0.9, 3.5, z, c, 1.6, 7); B.glow(x - side * 0.9, 5.45, z, c, 1.5, 0.45);
  B.prop('utility_box_01', x, 1.0, z + 0.17, 0, 0.5);
}

export function build(atlas, seed) {
  const B = new Builder(atlas, seed), HW = 1.6, Z0 = 12, Z1 = -72, SZ0 = -35, SZ1 = -33, SX = 15.6, q = Math.PI / 2;
  frontage(B, [-HW, 0, Z0], q, Z0 - Z1); frontage(B, [HW, 0, Z1], -q, SZ0 - Z1); frontage(B, [HW, 0, SZ1], -q, Z0 - SZ1);
  frontage(B, [SX, 0, SZ1], Math.PI, SX - HW); frontage(B, [HW, 0, SZ0], 0, SX - HW); frontage(B, [SX, 0, SZ0 - 3], -q, 8, { simple: 1 });
  frontage(B, [-14, 0, Z1 - 4], 0, 28); frontage(B, [-HW, 0, Z1], Math.PI, 12, { simple: 1 }); frontage(B, [HW + 12, 0, Z1], Math.PI, 12, { simple: 1 });
  frontage(B, [14, 0, Z0 + 4], Math.PI, 28); frontage(B, [-HW - 12, 0, Z0], 0, 12, { simple: 1 }); frontage(B, [HW, 0, Z0], 0, 12, { simple: 1 });
  // a small shrine at the side alley's end
  { const x = SX - 1.3, z = (SZ0 + SZ1) / 2, red = [0.55, 0.06, 0.03]; for (const s of [-1, 1]) B.geom('plain', red, new THREE.CylinderGeometry(0.07, 0.08, 2.3, 8), new THREE.Matrix4().makeTranslation(x, 1.15, z + s * 0.72), 1);
    B.box('plain', red, x - 0.06, 2.25, z - 1.0, x + 0.06, 2.37, z + 1.0); B.box('plain', 0.03, x - 0.07, 2.37, z - 1.05, x + 0.07, 2.42, z + 1.05); B.box('plain', red, x - 0.04, 1.85, z - 0.75, x + 0.04, 1.93, z + 0.75);
    B.box('concrete', 0.6, SX - 0.75, 0, z - 0.4, SX - 0.15, 0.6, z + 0.4); B.box('wood_black', 1, SX - 0.7, 0.6, z - 0.32, SX - 0.2, 1.15, z + 0.32); B.rect('roof', 0.6, [SX - 0.85, 1.12, z - 0.45], [0, 0, 1], [0.5, 0.35, 0], 0.9, 0.9);
    B.push(new THREE.Matrix4().makeRotationY(-q).setPosition(SX - 0.6, 0, z)); lantern(B, -0.75, 1.0, 0.25, false); lantern(B, 0.75, 1.0, 0.25, false); B.pop(); }
  B.chunk();
  // poles, their lamps and the wires overhead
  const poles = [[-HW + 0.2, 4, 1], [HW - 0.2, -14, -1], [-HW + 0.2, -30, 1], [HW - 0.2, -48, -1], [-HW + 0.2, -64, 1]]; for (const [x, z, s] of poles) pole(B, x, z, -s);
  for (let i = 0; i < poles.length - 1; i++) { const a = poles[i], b = poles[i + 1]; for (const k of [-0.8, 0, 0.8]) B.wire([a[0] + k, 7.8, a[1]], [b[0] + k, 7.8, b[1]], 0.5); for (const k of [-0.6, 0.6]) B.wire([a[0] + k, 7.2, a[1]], [b[0] + k, 7.2, b[1]], 0.65); B.wire([a[0], 6.2, a[1]], [b[0], 6.2, b[1]], 0.8, 0.02);
    B.wire([a[0], 6.9, a[1]], [-a[0] * 1.1, 5.2 + B.r(), a[1] - 3 - B.r() * 4], 0.3); B.wire([b[0], 6.6, b[1]], [-b[0] * 1.1, 4.8 + B.r(), b[1] + 4 + B.r() * 4], 0.4); }
  for (let z = 6; z > -68; z -= B.rnd(5, 9)) if (B.chance(0.6)) B.wire([-HW - 0.05, B.rnd(3.4, 6), z], [HW + 0.05, B.rnd(3.4, 6), z + B.rnd(-2, 2)], B.rnd(0.15, 0.4), 0.009);
  // loose things along the walls
  for (let i = 0; i < 26; i++) { const s = B.chance(0.5) ? -1 : 1, z = B.rnd(Z1 + 2, Z0 - 2), x = s * (HW - B.rnd(0.22, 0.4)); if (s > 0 && z > SZ0 - 0.6 && z < SZ1 + 0.6) continue;
    const n = B.of(['trashbag', 'trashbag', 'cardboard_box_01', 'plastic_crate_02', 'wooden_crate_02', 'metal_stool_01', 'wine_barrel_01', 'metal_trash_can', 'wooden_bucket_01', 'potted_plant_02']); B.prop(n, x, n === 'potted_plant_02' ? 0.1 : 0, z, B.r() * 6, n === 'wine_barrel_01' ? 0.8 : 1); if (n === 'trashbag' && B.chance(0.6)) B.prop('trashbag', x + B.rnd(-0.1, 0.1), 0, z + 0.45, B.r() * 6, 0.9); }
  B.chunk();
  // the ground: asphalt, a strip of paving along each wall
  const G = { geo: B.ground }, gr = (layer, tint, x0, z0, x1, z1) => B.rect(layer, tint, [x0, 0, z1], [1, 0, 0], [0, 0, -1], x1 - x0, z1 - z0, G);
  gr('asphalt', 0.8, -HW + 0.32, Z1, HW - 0.32, Z0); gr('paving', 0.7, -HW, Z1, -HW + 0.32, Z0); gr('paving', 0.7, HW - 0.32, Z1, HW, Z0);
  gr('asphalt', 0.75, HW, SZ0, SX, SZ1); gr('asphalt', 0.8, -14, Z1 - 4, 14, Z1); gr('asphalt', 0.8, -14, Z0, 14, Z0 + 4);
  const pad = 0.28, walk = [[-HW + pad, Z1 - 1.5, HW - pad, Z0 + 1.5], [HW - pad - 0.1, SZ0 + pad, SX - 2.1, SZ1 - pad], [-9, Z1 - 4 + pad + 0.6, 9, Z1 - 0.8], [-9, Z0 + 0.8, 9, Z0 + 4 - pad - 0.6]];
  return { chunks: B.chunks.filter((g) => g.nv).map((g) => g.build()), ground: B.ground.build(), atlas: B.at, lights: B.lights, glows: B.glows, props: B.props, hums: B.hums, walk, box: { min: [-15, 0, Z1 - 6], max: [17, 10, Z0 + 6] }, start: [0, 0, 6] };
}
