// HALCYON 747's small helpers: three, geometry builders, canvas and file textures
import * as THREE from 'three170';
export { THREE };

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Monotone cubic interpolation through [[x,y],...]
export function curve(pts) {
  const n = pts.length, xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return x => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

// ---- geometry helpers -------------------------------------------------
export function merge(geoms) {
  let nv = 0, ni = 0;
  const gs = geoms.filter(Boolean).map(g => {
    if (!g.index) { const n = g.attributes.position.count; const idx = new Uint32Array(n); for (let i = 0; i < n; i++) idx[i] = i; g.setIndex(new THREE.BufferAttribute(idx, 1)); }
    if (!g.attributes.normal) g.computeVertexNormals();
    nv += g.attributes.position.count; ni += g.index.count; return g;
  });
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni);
  let vo = 0, io = 0;
  for (const g of gs) {
    pos.set(g.attributes.position.array.subarray(0, g.attributes.position.count * 3), vo * 3);
    nor.set(g.attributes.normal.array.subarray(0, g.attributes.position.count * 3), vo * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array.subarray(0, g.attributes.position.count * 2), vo * 2);
    const a = g.index.array; for (let i = 0; i < a.length; i++) idx[io + i] = a[i] + vo;
    vo += g.attributes.position.count; io += a.length;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
export function mat(p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
  _e.set(r[0], r[1], r[2], 'YXZ'); _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(_v.set(p[0], p[1], p[2]), _q, _s.set(s[0], s[1], s[2]));
}
export function xf(g, p, r, s) { g.applyMatrix4(mat(p, r, s)); return g; }
// box with size along x (fore-aft), y (up), z (lateral), centred at (x,y,z)
export function box(sx, sy, sz, x = 0, y = 0, z = 0, r) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  if (r) g.applyMatrix4(mat([0, 0, 0], r));
  g.translate(x, y, z); return g;
}
export function cyl(r0, r1, h, x = 0, y = 0, z = 0, rot, seg = 12) {
  const g = new THREE.CylinderGeometry(r0, r1, h, seg);
  if (rot) g.applyMatrix4(mat([0, 0, 0], rot));
  g.translate(x, y, z); return g;
}
// Extrude a profile in the (x,y) plane along z, centred on z. pts: [[x,y],...]
export function extrudeZ(pts, width, bevel = 0) {
  const sh = new THREE.Shape(); pts.forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]));
  const g = new THREE.ExtrudeGeometry(sh, { depth: width - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, steps: 1, curveSegments: 4 });
  g.translate(0, 0, -(width - 2 * bevel) / 2); return g;
}
// Loft: profileFn(x) -> [[y,z],...] (same count for every x). Flat faces per profile segment.
export function loftX(profileFn, xs, flip = false) {
  const pos = [], uv = [];
  const P = xs.map(profileFn);
  const lens = [0]; for (let j = 1; j < P[0].length; j++) lens.push(lens[j - 1] + Math.hypot(P[0][j][0] - P[0][j - 1][0], P[0][j][1] - P[0][j - 1][1]));
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < P[0].length - 1; j++) {
    const a = [xs[i], ...P[i][j]], b = [xs[i + 1], ...P[i + 1][j]], c = [xs[i + 1], ...P[i + 1][j + 1]], d = [xs[i], ...P[i][j + 1]];
    const ua = [xs[i], lens[j]], ub = [xs[i + 1], lens[j]], uc = [xs[i + 1], lens[j + 1]], ud = [xs[i], lens[j + 1]];
    if (flip) { pos.push(...a, ...c, ...b, ...a, ...d, ...c); uv.push(...ua, ...uc, ...ub, ...ua, ...ud, ...uc); }
    else { pos.push(...a, ...b, ...c, ...a, ...c, ...d); uv.push(...ua, ...ub, ...uc, ...ua, ...uc, ...ud); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
export function quad(a, b, c, d, uvs) { // counter-clockwise a,b,c,d
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  const u = uvs || [[0, 0], [1, 0], [1, 1], [0, 1]];
  g.setAttribute('uv', new THREE.Float32BufferAttribute([...u[0], ...u[1], ...u[2], ...u[0], ...u[2], ...u[3]], 2));
  g.computeVertexNormals(); return g;
}

// ---- textures -----------------------------------------------------------
export function canvasTex(w, h, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'); draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = o.data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.wrapS = o.wrapS || THREE.RepeatWrapping; t.wrapT = o.wrapT || THREE.RepeatWrapping;
  t.anisotropy = o.aniso || 4;
  if (o.repeat) t.repeat.set(o.repeat[0], o.repeat[1]);
  t.userData.ctx = ctx; t.userData.canvas = c;
  return t;
}
const loader = new THREE.TextureLoader();
export function loadTex(url, o = {}) {
  const t = loader.load(url, undefined, undefined, () => { t.userData.failed = true; });
  t.colorSpace = o.data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  if (o.repeat) t.repeat.set(o.repeat[0], o.repeat[1]);
  return t;
}
export function rnd(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
