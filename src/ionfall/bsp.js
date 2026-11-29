// IONFALL ARENA's maps: reads a Quake III format BSP (OpenArena's), builds its meshes and lightmaps, and traces boxes and rays through its brushes (the trace follows the GPL engine source, code/qcommon/cm_trace.c)
import * as THREE from 'three';

export const S = 0.03;
export const SOLID = 1, LAVA = 8, SLIME = 16, WATER = 32, PLAYERCLIP = 0x10000;
export const MASK_PLAYER = SOLID | PLAYERCLIP, MASK_SHOT = SOLID;
const EPS = 0.125 * S, ONE = S, CELL = 4;

export function parseEntities(txt) {
  const out = [], re = /\{([^}]*)\}/g; let m;
  while ((m = re.exec(txt))) { const e = {}, kv = /"([^"]*)"\s+"([^"]*)"/g; let k; while ((k = kv.exec(m[1]))) e[k[1]] = k[2]; if (e.classname) out.push(e); }
  return out;
}
export function vec(s, v) { const a = (s || '0 0 0').trim().split(/\s+/).map(Number); return (v || new THREE.Vector3()).set((a[0] || 0) * S, (a[2] || 0) * S, -(a[1] || 0) * S); }

export function loadBSP(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf);
  if (dv.getUint32(0, true) !== 0x50534249 || dv.getInt32(4, true) !== 46) throw new Error('not a version 46 BSP');
  const L = i => [dv.getInt32(8 + i * 8, true), dv.getInt32(12 + i * 8, true)], f32 = o => dv.getFloat32(o, true), i32 = o => dv.getInt32(o, true);
  const str = (o, n) => { let s = ''; for (let i = 0; i < n && u8[o + i]; i++) s += String.fromCharCode(u8[o + i]); return s; };
  let [o, n] = L(1); const textures = [];
  for (let i = 0; i < n / 72; i++) textures.push({ name: str(o + i * 72, 64).toLowerCase().replace(/\\/g, '/'), flags: i32(o + i * 72 + 64), contents: i32(o + i * 72 + 68) });
  [o, n] = L(2); const planes = new Float32Array(n / 16 * 4);
  for (let i = 0; i < n / 16; i++) { planes[i * 4] = f32(o + i * 16); planes[i * 4 + 1] = f32(o + i * 16 + 8); planes[i * 4 + 2] = -f32(o + i * 16 + 4); planes[i * 4 + 3] = f32(o + i * 16 + 12) * S; }
  [o, n] = L(3); const nodes = new Int32Array(n / 36 * 3);
  for (let i = 0; i < n / 36; i++) { nodes[i * 3] = i32(o + i * 36); nodes[i * 3 + 1] = i32(o + i * 36 + 4); nodes[i * 3 + 2] = i32(o + i * 36 + 8); }
  [o, n] = L(4); const leafs = new Int32Array(n / 48 * 2);
  for (let i = 0; i < n / 48; i++) { leafs[i * 2] = i32(o + i * 48 + 40); leafs[i * 2 + 1] = i32(o + i * 48 + 44); }
  [o, n] = L(6); const leafBrushes = new Int32Array(n / 4); for (let i = 0; i < n / 4; i++) leafBrushes[i] = i32(o + i * 4);
  [o, n] = L(7); const models = [];
  for (let i = 0; i < n / 40; i++) { const b = o + i * 40;
    models.push({ min: new THREE.Vector3(f32(b) * S, f32(b + 8) * S, -f32(b + 16) * S), max: new THREE.Vector3(f32(b + 12) * S, f32(b + 20) * S, -f32(b + 4) * S), face: i32(b + 24), nFaces: i32(b + 28), brush: i32(b + 32), nBrushes: i32(b + 36) }); }
  const [so] = L(9); [o, n] = L(8);
  const nB = n / 12, bStart = new Int32Array(nB), bCount = new Int32Array(nB), bContents = new Int32Array(nB); let total = 0;
  for (let i = 0; i < nB; i++) { bStart[i] = total; bCount[i] = i32(o + i * 12 + 4); total += bCount[i]; const t = i32(o + i * 12 + 8); bContents[i] = textures[t] ? textures[t].contents : 0; }
  const bp = new Float32Array(total * 4);
  for (let i = 0, k = 0; i < nB; i++) { const first = i32(o + i * 12); for (let j = 0; j < bCount[i]; j++, k++) { const p = i32(so + (first + j) * 8) * 4; bp[k * 4] = planes[p]; bp[k * 4 + 1] = planes[p + 1]; bp[k * 4 + 2] = planes[p + 2]; bp[k * 4 + 3] = planes[p + 3]; } }
  const bCheck = new Int32Array(nB);
  const entities = parseEntities(str(L(0)[0], L(0)[1]));

  // patches become thin prisms, one a triangle, found through a grid
  const prisms = [], grid = new Map(); let pCheck = new Int32Array(0);
  const gkey = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + (z + 512);
  function prism(a, b, c, contents, face) {
    const N = b.clone().sub(a).cross(c.clone().sub(a)); if (N.lengthSq() < 1e-10) return; N.normalize(); if (N.dot(face) < 0) N.negate();
    const Q = new Float32Array(20), d0 = N.dot(a); let i = 0;
    const set = (v, d) => { Q[i * 4] = v.x; Q[i * 4 + 1] = v.y; Q[i * 4 + 2] = v.z; Q[i * 4 + 3] = d; i++; };
    set(N, d0); set(N.clone().negate(), -(d0 - 0.3));
    for (const [p, q, r] of [[a, b, c], [b, c, a], [c, a, b]]) { const en = q.clone().sub(p).cross(N).normalize(); if (en.dot(r) - en.dot(p) > 0) en.negate(); set(en, en.dot(p)); }
    const mn = a.clone().min(b).min(c).addScalar(-0.35), mx = a.clone().max(b).max(c).addScalar(0.35), id = prisms.length; prisms.push({ P: Q, contents });
    for (let x = Math.floor(mn.x / CELL); x <= Math.floor(mx.x / CELL); x++) for (let y = Math.floor(mn.y / CELL); y <= Math.floor(mx.y / CELL); y++) for (let z = Math.floor(mn.z / CELL); z <= Math.floor(mx.z / CELL); z++) { const k = gkey(x, y, z); let g = grid.get(k); if (!g) grid.set(k, g = []); g.push(id); }
  }

  // the trace
  const T = { frac: 1, ss: false, as: false, pn: null, pi: 0, sx: 0, sy: 0, sz: 0, ex: 0, ey: 0, ez: 0, hx: 0, hy: 0, hz: 0, mask: 0 }; let check = 0;
  function clip(arr, start, count) {
    let enter = -1, leave = 1, getout = false, startout = false, cp = -1;
    for (let i = start * 4, e = (start + count) * 4; i < e; i += 4) {
      const nx = arr[i], ny = arr[i + 1], nz = arr[i + 2], d = arr[i + 3] + Math.abs(nx) * T.hx + Math.abs(ny) * T.hy + Math.abs(nz) * T.hz;
      const d1 = nx * T.sx + ny * T.sy + nz * T.sz - d, d2 = nx * T.ex + ny * T.ey + nz * T.ez - d;
      if (d2 > 0) getout = true; if (d1 > 0) startout = true;
      if (d1 > 0 && (d2 >= EPS || d2 >= d1)) return;
      if (d1 <= 0 && d2 <= 0) continue;
      if (d1 > d2) { let f = (d1 - EPS) / (d1 - d2); if (f < 0) f = 0; if (f > enter) { enter = f; cp = i; } }
      else { let f = (d1 + EPS) / (d1 - d2); if (f > 1) f = 1; if (f < leave) leave = f; }
    }
    if (!count) return;
    if (!startout) { T.ss = true; if (!getout) { T.as = true; T.frac = 0; } return; }
    if (enter < leave && enter > -1 && enter < T.frac) { T.frac = enter < 0 ? 0 : enter; T.pn = arr; T.pi = cp; }
  }
  function tnode(num, p1f, p2f, x1, y1, z1, x2, y2, z2) {
    if (T.frac <= p1f) return;
    if (num < 0) {
      const l = (-1 - num) * 2;
      for (let k = leafs[l], e = k + leafs[l + 1]; k < e; k++) { const b = leafBrushes[k]; if (bCheck[b] === check) continue; bCheck[b] = check; if (!(bContents[b] & T.mask)) continue; clip(bp, bStart[b], bCount[b]); if (!T.frac) return; }
      return;
    }
    const pi = nodes[num * 3] * 4, nx = planes[pi], ny = planes[pi + 1], nz = planes[pi + 2], d = planes[pi + 3];
    const t1 = nx * x1 + ny * y1 + nz * z1 - d, t2 = nx * x2 + ny * y2 + nz * z2 - d, off = Math.abs(nx) * T.hx + Math.abs(ny) * T.hy + Math.abs(nz) * T.hz;
    if (t1 >= off + ONE && t2 >= off + ONE) { tnode(nodes[num * 3 + 1], p1f, p2f, x1, y1, z1, x2, y2, z2); return; }
    if (t1 < -off - ONE && t2 < -off - ONE) { tnode(nodes[num * 3 + 2], p1f, p2f, x1, y1, z1, x2, y2, z2); return; }
    let side = 0, frac = 1, frac2 = 0;
    if (t1 < t2) { const id = 1 / (t1 - t2); side = 1; frac2 = (t1 + off + EPS) * id; frac = (t1 - off + EPS) * id; }
    else if (t1 > t2) { const id = 1 / (t1 - t2); frac2 = (t1 - off - EPS) * id; frac = (t1 + off + EPS) * id; }
    frac = frac < 0 ? 0 : frac > 1 ? 1 : frac; frac2 = frac2 < 0 ? 0 : frac2 > 1 ? 1 : frac2;
    tnode(nodes[num * 3 + 1 + side], p1f, p1f + (p2f - p1f) * frac, x1, y1, z1, x1 + frac * (x2 - x1), y1 + frac * (y2 - y1), z1 + frac * (z2 - z1));
    tnode(nodes[num * 3 + 2 - side], p1f + (p2f - p1f) * frac2, p2f, x1 + frac2 * (x2 - x1), y1 + frac2 * (y2 - y1), z1 + frac2 * (z2 - z1), x2, y2, z2);
  }
  // a box of half sizes h, centred on the points given, moved from s to e; out: fraction, x y z, nx ny nz, startsolid, allsolid
  function trace(out, sx, sy, sz, ex, ey, ez, hx, hy, hz, mask) {
    check++; T.frac = 1; T.ss = T.as = false; T.pn = null; T.sx = sx; T.sy = sy; T.sz = sz; T.ex = ex; T.ey = ey; T.ez = ez; T.hx = hx; T.hy = hy; T.hz = hz; T.mask = mask;
    tnode(0, 0, 1, sx, sy, sz, ex, ey, ez);
    if (prisms.length && T.frac > 0) {
      const x0 = Math.floor((Math.min(sx, ex) - hx) / CELL), x1 = Math.floor((Math.max(sx, ex) + hx) / CELL), y0 = Math.floor((Math.min(sy, ey) - hy) / CELL), y1 = Math.floor((Math.max(sy, ey) + hy) / CELL), z0 = Math.floor((Math.min(sz, ez) - hz) / CELL), z1 = Math.floor((Math.max(sz, ez) + hz) / CELL);
      if ((x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) < 400) for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) { const g = grid.get(gkey(x, y, z)); if (!g) continue;
        for (let i = 0; i < g.length; i++) { const id = g[i]; if (pCheck[id] === check) continue; pCheck[id] = check; const p = prisms[id]; if (p.contents & mask) clip(p.P, 0, 5); } }
    }
    const f = T.frac; out.fraction = f; out.x = sx + (ex - sx) * f; out.y = sy + (ey - sy) * f; out.z = sz + (ez - sz) * f; out.startsolid = T.ss; out.allsolid = T.as;
    if (T.pn) { out.nx = T.pn[T.pi]; out.ny = T.pn[T.pi + 1]; out.nz = T.pn[T.pi + 2]; } else { out.nx = 0; out.ny = 0; out.nz = 0; }
    return out;
  }
  function pointContents(x, y, z) {
    let num = 0, c = 0;
    while (num >= 0) { const pi = nodes[num * 3] * 4; num = planes[pi] * x + planes[pi + 1] * y + planes[pi + 2] * z - planes[pi + 3] < 0 ? nodes[num * 3 + 2] : nodes[num * 3 + 1]; }
    const l = (-1 - num) * 2;
    for (let k = leafs[l], e = k + leafs[l + 1]; k < e; k++) { const b = leafBrushes[k]; let inside = bCount[b] > 0;
      for (let i = bStart[b] * 4, n2 = (bStart[b] + bCount[b]) * 4; i < n2 && inside; i += 4) if (bp[i] * x + bp[i + 1] * y + bp[i + 2] * z - bp[i + 3] > 0) inside = false;
      if (inside) c |= bContents[b]; }
    return c;
  }

  // the picture
  const [vo] = L(10), [mo] = L(11), [fo, fn] = L(13), [lo, ln] = L(14), nLm = ln / 49152, cols = Math.ceil(Math.sqrt(nLm + 1)), rows = Math.ceil((nLm + 1) / cols);
  const lmData = new Uint8Array(cols * 128 * rows * 128 * 4).fill(255);
  for (let i = 0; i <= nLm; i++) { const cx = (i % cols) * 128, cy = Math.floor(i / cols) * 128;
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const d = ((cy + y) * cols * 128 + cx + x) * 4; let r = 110, g = 110, b = 110;
      if (i < nLm) { const s = lo + i * 49152 + (y * 128 + x) * 3; r = u8[s] * 2; g = u8[s + 1] * 2; b = u8[s + 2] * 2; const m = Math.max(r, g, b); if (m > 255) { const k = 255 / m; r *= k; g *= k; b *= k; } }
      lmData[d] = r; lmData[d + 1] = g; lmData[d + 2] = b; } }
  const lightmap = new THREE.DataTexture(lmData, cols * 128, rows * 128, THREE.RGBAFormat); lightmap.colorSpace = THREE.SRGBColorSpace; lightmap.magFilter = lightmap.minFilter = THREE.LinearFilter; lightmap.channel = 1; lightmap.needsUpdate = true;
  const lmU = (i, u) => ((i < 0 ? nLm : i) % cols + (i < 0 ? 0.5 : Math.min(Math.max(u, 0.004), 0.996))) / cols, lmV = (i, v) => (Math.floor((i < 0 ? nLm : i) / cols) + (i < 0 ? 0.5 : Math.min(Math.max(v, 0.004), 0.996))) / rows;
  const vert = (i, lm) => { const b = vo + i * 44; return [f32(b) * S, f32(b + 8) * S, -f32(b + 4) * S, f32(b + 12), f32(b + 16), lmU(lm, f32(b + 20)), lmV(lm, f32(b + 24))]; };

  function build(shaders, texture, drawModels) {
    const group = new THREE.Group(), buckets = new Map();
    const bucket = k => { let b = buckets.get(k); if (!b) buckets.set(k, b = { pos: [], uv: [], lm: [], idx: [] }); return b; };
    const push = (b, v) => { b.pos.push(v[0], v[1], v[2]); b.uv.push(v[3], v[4]); b.lm.push(v[5], v[6]); };
    const a = new THREE.Vector3(), b3 = new THREE.Vector3(), c3 = new THREE.Vector3();
    const faces = [];
    for (const mi of [0, ...drawModels]) { const m = models[mi]; if (m) for (let i = 0; i < m.nFaces; i++) faces.push([m.face + i, mi]); }
    for (const [fi, mi] of faces) {
      const f = fo + fi * 104, tex = textures[i32(f)], type = i32(f + 8), v0 = i32(f + 12), nv = i32(f + 16), m0 = i32(f + 20), nm = i32(f + 24), lm = i32(f + 28);
      if (!tex) continue; const sh = shaders[tex.name] || {}, draw = !(sh.nd || sh.sky || (tex.flags & 0x84));
      if (type === 1 || type === 3) {
        if (!draw) continue; const B = bucket(tex.name), base = B.pos.length / 3;
        for (let i = 0; i < nv; i++) push(B, vert(v0 + i, lm));
        for (let i = 0; i + 2 < nm; i += 3) B.idx.push(base + i32(mo + (m0 + i) * 4), base + i32(mo + (m0 + i + 2) * 4), base + i32(mo + (m0 + i + 1) * 4));
      } else if (type === 2) {
        const w = i32(f + 96), h = i32(f + 100), solid = mi === 0 && (tex.contents & (SOLID | PLAYERCLIP)) && !(tex.flags & 0x4000);
        for (const [lev, forDraw] of [[6, true], [3, false]]) {
          if (forDraw ? !draw : !solid) continue; const B = forDraw ? bucket(tex.name + '|2') : null;
          for (let py = 0; py + 2 < h; py += 2) for (let px = 0; px + 2 < w; px += 2) {
            const c = []; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) c.push(vert(v0 + (py + j) * w + px + i, lm));
            const pts = [], base = forDraw ? B.pos.length / 3 : 0;
            const face = new THREE.Vector3(); if (!forDraw) for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const nb = vo + (v0 + (py + j) * w + px + i) * 44 + 28; face.x += f32(nb); face.y += f32(nb + 8); face.z -= f32(nb + 4); }
            for (let j = 0; j <= lev; j++) for (let i = 0; i <= lev; i++) {
              const s = i / lev, t = j / lev, bs = [(1 - s) * (1 - s), 2 * s * (1 - s), s * s], bt = [(1 - t) * (1 - t), 2 * t * (1 - t), t * t], v = [0, 0, 0, 0, 0, 0, 0];
              for (let jj = 0; jj < 3; jj++) for (let ii = 0; ii < 3; ii++) { const k = bs[ii] * bt[jj], p = c[jj * 3 + ii]; for (let q = 0; q < 7; q++) v[q] += p[q] * k; }
              if (forDraw) push(B, v); else pts.push(v);
            }
            for (let j = 0; j < lev; j++) for (let i = 0; i < lev; i++) { const p = j * (lev + 1) + i, q = p + lev + 1;
              if (forDraw) B.idx.push(base + p, base + q, base + p + 1, base + p + 1, base + q, base + q + 1);
              else for (const [x, y, z] of [[p, q, p + 1], [p + 1, q, q + 1]]) { a.fromArray(pts[x]); b3.fromArray(pts[y]); c3.fromArray(pts[z]); prism(a.clone(), b3.clone(), c3.clone(), tex.contents, face); } }
          }
        }
      }
    }
    pCheck = new Int32Array(prisms.length);
    for (const [k, B] of buckets) {
      if (!B.idx.length) continue; const name = k.replace('|2', ''), sh = shaders[name] || {}, g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2)); g.setAttribute('uv1', new THREE.Float32BufferAttribute(B.lm, 2)); g.setIndex(B.idx);
      const side = (sh.two || k.endsWith('|2')) ? THREE.DoubleSide : THREE.FrontSide, map = texture(sh.m);
      const mat = sh.b === 'add' ? new THREE.MeshBasicMaterial({ map, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side })
        : new THREE.MeshBasicMaterial({ map, lightMap: sh.nl ? null : lightmap, lightMapIntensity: Math.PI * 1.9, transparent: sh.b === 'alpha', alphaTest: sh.a ? 0.5 : 0, depthWrite: sh.b !== 'alpha', side });
      if (sh.nl && sh.b !== 'add') mat.color.setScalar(0.85);
      const mesh = new THREE.Mesh(g, mat); if (sh.b) mesh.renderOrder = 2; group.add(mesh);
    }
    return group;
  }
  return { entities, models, textures, trace, pointContents, build, lightmap, min: models[0].min, max: models[0].max, stats: () => ({ brushes: nB, prisms: prisms.length, lightmaps: nLm }) };
}
