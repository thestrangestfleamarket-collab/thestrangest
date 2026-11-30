// bakes THE MARKET IN MINIATURE's model from THE MARKET: node tools/mini-bake.cjs [--list]  (after SKIP=g python3 build.py; PWCHROME the browser)
// opens dist/market.html on the river walk (the park's trees in their far, plain shapes), reads every still thing the market draws on the map (RING.cf) out of the page in metres from the map's middle, keeps what an eye over the table can see (every piece drawn in its own colour from all round and above; ramen-corner's way), puts every picture worn within its own edges on one sheet and turns a repeated one into its colour, and writes data/mini/corner.json and corner.bin in RAMEN's street's form (src/sushi/corner.js reads both): a drawing each for solid, cut-out and glass; TOP=<file.png> a picture of it; run it again when the map changes
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '..'), DIST = path.join(ROOT, 'dist'), OUT = path.join(ROOT, 'data/mini'), LIST = process.argv.includes('--list');
// see: how fine each look is (metres a pixel), how high the eyes stand (degrees) and how many ways round; unit, part: a piece larger than unit is kept by parts of part metres; small: a piece smaller than this (metres) is left out; sheet: the picture sheet's side; tris: at most this many triangles (the pieces with the most triangles for their size go first); down: nothing is read below this, a pit's floor is laid there
const REG = { see: { m: +process.env.SEE || 0.07, px: 2048, els: [12, 35, 62], az: 8, unit: 8, part: 5 }, small: +process.env.SMALL || 0.5, sheet: 4096, tris: +process.env.TRIS || 520000, up: 150, down: -2 };
const srv = require('http').createServer((q, r) => { const f = path.join(DIST, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); r.end(d); }); });

// ---- in the page ----
const bake = async (R) => {
  const D = __dbg, T = D.THREE, sc = D.scene, TL = D.cv().TILE, M = TL / 0.84, B = D.MAPK.BOD, F = D.MAPK.RING.cf, mid = [(F.x0 + F.x1) / 2, (F.y0 + F.y1) / 2], cx = B.XS(mid[0]), cz = B.ZS(mid[1]), gy = D.ground(cx, cz);
  const X0 = (B.XS(F.x0) - cx) / M, X1 = (B.XS(F.x1) - cx) / M, Z0 = (B.ZS(F.y0) - cz) / M, Z1 = (B.ZS(F.y1) - cz) / M, far = Math.hypot(X1 - X0, Z1 - Z0) * M;
  for (let i = 0; i < 600 && BATCH.left(far) > 0; i++) { BATCH.rush(250, far); await new Promise((r) => setTimeout(r, 60)); }
  if (window.FACADES) for (const n of FACADES.near) { n.r = 1e9; n.g.visible = true; }   // every front's close work
  const unpainted = BATCH.left(far); sc.updateMatrixWorld(true);
  const vis = (q) => { for (let p = q; p; p = p.parent) if (!p.visible) return false; return true; };
  const chain = (q) => { const c = []; for (let p = q; p; p = p.parent) if (p.name) c.push(p.name); return c.join('<'); };
  const at0 = new Map(); sc.traverse((q) => { if (q.isMesh) at0.set(q, q.matrixWorld.elements.slice(12, 15)); });
  await new Promise((r) => setTimeout(r, 6000)); sc.updateMatrixWorld(true);
  const moved = (q) => { const a = at0.get(q), e = q.matrixWorld.elements; return !a || Math.abs(a[0] - e[12]) + Math.abs(a[1] - e[13]) + Math.abs(a[2] - e[14]) > 1e-4; };
  const UNDER = /(^|<)(loop|loop-tunnels|down|trains|dungeon|mirror|skyline|farfolk)(<|$)/;
  const note = (S, k, t) => { S[k] = (S[k] || 0) + t; }, stat = {}, skipped = {};
  // a picture as the page holds it: its pixels (at most 512 a side), its mean colour, whether it has holes
  const texs = new Map(), TX = [];
  const tex = (t) => { if (!t || !t.image) return -1; let i = texs.get(t.uuid); if (i != null) return i; const im = t.image, w = im.width || im.videoWidth, h = im.height || im.videoHeight; if (!w) { texs.set(t.uuid, -1); return -1; }
    const k = Math.min(1, 512 / Math.max(w, h)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k)); const g = cv.getContext('2d', { willReadFrequently: true });
    try { if (im.data) { const c2 = document.createElement('canvas'); c2.width = w; c2.height = h; const dd = new ImageData(w, h), s = im.data, ch = s.length / (w * h); for (let j = 0; j < w * h; j++) { dd.data[j * 4] = s[j * ch]; dd.data[j * 4 + 1] = s[j * ch + (ch > 1 ? 1 : 0)]; dd.data[j * 4 + 2] = s[j * ch + (ch > 2 ? 2 : 0)]; dd.data[j * 4 + 3] = ch > 3 ? s[j * ch + 3] : 255; } c2.getContext('2d').putImageData(dd, 0, 0); g.drawImage(c2, 0, 0, cv.width, cv.height); } else g.drawImage(im, 0, 0, cv.width, cv.height); } catch (e) { texs.set(t.uuid, -1); return -1; }
    let px; try { px = g.getImageData(0, 0, cv.width, cv.height).data; } catch (e) { texs.set(t.uuid, -1); return -1; }
    const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }, srgb = t.colorSpace === T.SRGBColorSpace; let r = 0, gg = 0, b = 0, a = 0, holes = 0;
    for (let j = 0; j < px.length; j += 4) { const al = px[j + 3] / 255; if (al < 0.5) holes++; r += (srgb ? lin(px[j]) : px[j] / 255) * al; gg += (srgb ? lin(px[j + 1]) : px[j + 1] / 255) * al; b += (srgb ? lin(px[j + 2]) : px[j + 2] / 255) * al; a += al; }
    t.updateMatrix(); i = TX.push({ t, cv, mean: a ? [r / a, gg / a, b / a] : [1, 1, 1], holes: holes / (px.length / 4), mx: t.matrix.elements.slice(), flipY: t.flipY, u: [1e9, 1e9, -1e9, -1e9], area: 0 }) - 1; texs.set(t.uuid, i); return i; };
  const mats = new Map(), ML = [];
  const mat = (m, hasUv, glow) => { const k = m.uuid + (glow ? 'g' : '') + (hasUv ? 'u' : ''); if (mats.has(k)) return mats.get(k); const map = hasUv ? tex(m.map) : -1;
    const q = { c: m.color ? [m.color.r, m.color.g, m.color.b] : [1, 1, 1], map, tr: !!m.transparent && m.opacity < 0.99, op: m.opacity, at: m.alphaTest || (m.transparent && map >= 0 ? 0.4 : 0), side: m.side, vc: !!m.vertexColors, glow: !!glow };
    const i = ML.push({ q }) - 1; mats.set(k, i); return i; };
  const chunks = new Map(), v = new T.Vector3(), n = new T.Vector3(), nm = new T.Matrix3(), IM = new T.Matrix4(), WM = new T.Matrix4(), bb = new T.Box3(), ic = new T.Color();
  const buf = (A) => { const b = { a: new A(3072), n: 0 }; b.add = (x) => { if (b.n === b.a.length) { const a = new A(b.a.length * 2); a.set(b.a); b.a = a; } b.a[b.n++] = x; }; return b; };
  const CL = [null], SE = R.see, EDGE = [[1, 0, 0, -X0], [-1, 0, 0, X1], [0, 0, 1, -Z0], [0, 0, -1, Z1]];
  const one = (mw, g, m, start, count, tint, tag, vr) => { const P = g.attributes.position, idx = g.index, v0 = vr ? vr[0] : 0;
    if (vr) { bb.makeEmpty(); for (let i = v0; i < v0 + vr[1]; i++) bb.expandByPoint(v.fromBufferAttribute(P, i)); bb.applyMatrix4(mw); } else { if (!g.boundingBox) g.computeBoundingBox(); bb.copy(g.boundingBox).applyMatrix4(mw); }
    const x0 = (bb.min.x - cx) / M, x1 = (bb.max.x - cx) / M, y0 = (bb.min.y - gy) / M, y1 = (bb.max.y - gy) / M, z0 = (bb.min.z - cz) / M, z1 = (bb.max.z - cz) / M, size = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
    if (y1 < R.down || y0 > R.up || x1 < X0 || x0 > X1 || z1 < Z0 || z0 > Z1) return; if (size < R.small) { note(skipped, 'small ' + tag, 1); return; }
    const A = g.attributes, hasUv = !!(A.uv && m.map), gl = A.aGlow, mi = mat(m, hasUv, gl), tx = ML[mi].q.map >= 0 ? TX[ML[mi].q.map] : null, E = tx && tx.mx;
    let c = chunks.get(mi); if (!c) chunks.set(mi, c = { m: mi, P: buf(Float32Array), N: buf(Float32Array), U: tx ? buf(Float32Array) : null, C: buf(Float32Array), I: buf(Uint32Array), T: buf(Uint32Array), n: 0 });
    const N = A.normal, U = A.uv, C = A.color, aC = A.aCol, base = c.n, flip = mw.determinant() < 0; nm.getNormalMatrix(mw);
    const rec = (i) => { v.fromBufferAttribute(P, i).applyMatrix4(mw); const o = [(v.x - cx) / M, Math.max(R.down, (v.y - gy) / M), (v.z - cz) / M, 0, 1, 0, 0, 0, 1, 1, 1, gl ? gl.getX(i) : 0];
      if (N) { n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); o[3] = n.x; o[4] = n.y; o[5] = n.z; } if (c.U) { const a = U.getX(i), b = U.getY(i); o[6] = E[0] * a + E[3] * b + E[6]; o[7] = E[1] * a + E[4] * b + E[7]; }
      if (C && m.vertexColors) { o[8] = C.getX(i); o[9] = C.getY(i); o[10] = C.getZ(i); } if (aC) { o[8] *= aC.getX(i); o[9] *= aC.getY(i); o[10] *= aC.getZ(i); } if (tint) { o[8] *= tint.r; o[9] *= tint.g; o[10] *= tint.b; } return o; };
    const push = (o) => { c.P.add(o[0]); c.P.add(o[1]); c.P.add(o[2]); c.N.add(o[3]); c.N.add(o[4]); c.N.add(o[5]); if (c.U) { c.U.add(o[6]); c.U.add(o[7]); } c.C.add(o[8]); c.C.add(o[9]); c.C.add(o[10]); c.C.add(o[11]); return c.n++; };
    const small = size <= SE.unit, parts = small ? null : new Map(); let whole = 0;
    const tri = (a, b, c3) => { c.I.add(a); c.I.add(b); c.I.add(c3); let id; const p = c.P.a;
      if (small) { if (!whole) whole = CL.push({ t: 0, tag, m: mi, size }) - 1; id = whole; }
      else { const S = SE.part, k = Math.floor((p[a * 3] + p[b * 3] + p[c3 * 3]) / 3 / S) + ',' + Math.floor((p[a * 3 + 1] + p[b * 3 + 1] + p[c3 * 3 + 1]) / 3 / S) + ',' + Math.floor((p[a * 3 + 2] + p[b * 3 + 2] + p[c3 * 3 + 2]) / 3 / S); id = parts.get(k); if (!id) { id = CL.push({ t: 0, tag, m: mi, size }) - 1; parts.set(k, id); } }
      CL[id].t++; c.T.add(id); };
    const cnt = vr ? vr[1] : P.count, s = start || 0, e = Math.min(idx ? idx.count : v0 + cnt, count === Infinity || count == null ? Infinity : s + count);
    // the market's own cutting planes (a neighbouring section's copy) and the map's edge: a piece that crosses one is cut there
    const planes = (m.clippingPlanes || []).map((pl) => { const a = pl.normal.x, b = pl.normal.y, c3 = pl.normal.z; return [a, b, c3, (a * cx + b * gy + c3 * cz + pl.constant) / M]; });
    const inside = !planes.length && x0 >= X0 && x1 <= X1 && z0 >= Z0 && z1 <= Z1;
    if (inside) { for (let i = v0; i < v0 + cnt; i++) push(rec(i)); for (let i = s; i + 2 < e; i += 3) { const a = base + (idx ? idx.getX(i) : i) - v0, b2 = base + (idx ? idx.getX(i + 1) : i + 1) - v0, c2 = base + (idx ? idx.getX(i + 2) : i + 2) - v0; if (flip) tri(a, c2, b2); else tri(a, b2, c2); } return; }
    const all = planes.concat(EDGE), dist = (pl, o) => pl[0] * o[0] + pl[1] * o[1] + pl[2] * o[2] + pl[3];
    for (let i = s; i + 2 < e; i += 3) { let poly = [0, 1, 2].map((k) => rec(idx ? idx.getX(i + k) : i + k));
      for (const pl of all) { const nx = []; for (let k = 0; k < poly.length; k++) { const a = poly[k], b = poly[(k + 1) % poly.length], da = dist(pl, a), db = dist(pl, b); if (da >= 0) nx.push(a); if ((da >= 0) !== (db >= 0)) nx.push(a.map((x, j) => x + (b[j] - x) * (da / (da - db)))); } poly = nx; if (poly.length < 3) break; }
      if (poly.length < 3) continue; const ids = poly.map(push); for (let k = 1; k + 1 < ids.length; k++) { if (flip) tri(ids[0], ids[k + 1], ids[k]); else tri(ids[0], ids[k], ids[k + 1]); } } };
  sc.traverse((q) => { if (!q.isMesh || q.isSkinnedMesh || !q.geometry || !q.geometry.attributes.position || !vis(q)) return; const g = q.geometry, A = g.attributes, ch = chain(q), tag = (q.name || '') + '<' + ch.split('<').slice(-3).join('<');
    if (A.bi || A.pidx || A.skinIndex || A.reg || q.userData.sky || q.userData.PM) { note(skipped, 'body ' + tag, 1); return; }
    if (!q.isInstancedMesh && moved(q)) { note(skipped, 'moving ' + tag, 1); return; }
    if (UNDER.test(ch)) { note(skipped, 'not the street ' + tag, 1); return; }
    const mm = [].concat(q.material); if (mm.some((m) => !m || m.isShaderMaterial || m.visible === false || (m.blending === T.AdditiveBlending) || (m.transparent && m.opacity < 0.35 && !m.map))) { note(skipped, 'shader ' + tag + ' ' + (mm[0] && mm[0].type), 1); return; }
    const parts = mm.length > 1 && g.groups.length ? g.groups.map((G) => [mm[G.materialIndex], G.start, G.count]) : [[mm[0], g.drawRange.start, g.drawRange.count]];
    if (q.isBatchedMesh) { const nI = q.instanceCount ?? (q._instanceInfo ? q._instanceInfo.length : 0), m = mm[0]; for (let i = 0; i < nI; i++) { let ok = false; try { ok = q.getVisibleAt(i); } catch (e) { ok = false; } if (!ok) continue; const R0 = q.getGeometryRangeAt(q.getGeometryIdAt(i)); q.getMatrixAt(i, IM); WM.multiplyMatrices(q.matrixWorld, IM); let tint = null; if (q._colorsTexture) { try { q.getColorAt(i, ic); tint = ic; } catch (e) { tint = null; } }
        one(WM, g, m, g.index ? R0.indexStart : R0.vertexStart, g.index ? R0.indexCount : R0.vertexCount, tint, 'batched ' + tag, [R0.vertexStart, R0.vertexCount]); } return; }
    if (q.isInstancedMesh) { for (let i = 0; i < q.count; i++) { q.getMatrixAt(i, IM); WM.multiplyMatrices(q.matrixWorld, IM); if (Math.abs(WM.determinant()) < 1e-9) continue; let tint = null; if (q.instanceColor) { q.getColorAt(i, ic); tint = ic; } for (const [m, s, c] of parts) one(WM, g, m, s, c, tint, tag); } }
    else for (const [m, s, c] of parts) one(q.matrixWorld, g, m, s, c, null, tag); });
  // ---- what can be seen from over the table: every piece in its own colour, looked at straight down and from all round at each height, a square of the map at a time
  let all = 0; for (const c of chunks.values()) all += c.T.n;
  const seen = new Uint8Array(CL.length); let looks = 0;
  { const cv2 = document.createElement('canvas'), rn = new T.WebGLRenderer({ canvas: cv2, antialias: false }); rn.setPixelRatio(1); rn.setSize(16, 16, false); rn.toneMapping = T.NoToneMapping; rn.setClearColor(0x000000, 1);
    const rt = new T.WebGLRenderTarget(SE.px, SE.px, { magFilter: T.NearestFilter, minFilter: T.NearestFilter, generateMipmaps: false }), sc2 = new T.Scene(), white = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
    const VS = 'attribute vec3 cid; varying vec3 vC; varying vec2 vU; void main(){ vC = cid; vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      FS = 'uniform sampler2D map; uniform float at, dz; varying vec3 vC; varying vec2 vU; void main(){ if (at > 0.0 && texture2D(map, vU).a < at) discard; if (dz > 0.5) { vec2 f = floor(gl_FragCoord.xy); if (mod(f.x + f.y * 2.0 + floor(vC.r * 255.0 + 0.5), 4.0) > 0.5) discard; } gl_FragColor = vec4(vC, 1.0); }';
    const meshes = []; for (const c of chunks.values()) { const nt = c.T.n; if (!nt) continue; const q = ML[c.m].q, t = q.map >= 0 ? TX[q.map].t : null, P = new Float32Array(nt * 9), K = new Uint8Array(nt * 9), U = c.U ? new Float32Array(nt * 6) : null;
      for (let i = 0; i < nt; i++) { const id = c.T.a[i]; for (let k = 0; k < 3; k++) { const vi = c.I.a[i * 3 + k], w = i * 3 + k; P[w * 3] = c.P.a[vi * 3]; P[w * 3 + 1] = c.P.a[vi * 3 + 1]; P[w * 3 + 2] = c.P.a[vi * 3 + 2]; K[w * 3] = id & 255; K[w * 3 + 1] = (id >> 8) & 255; K[w * 3 + 2] = (id >> 16) & 255; if (U) { U[w * 2] = c.U.a[vi * 2]; U[w * 2 + 1] = c.U.a[vi * 2 + 1]; } } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('cid', new T.BufferAttribute(K, 3, true)); if (U) g.setAttribute('uv', new T.BufferAttribute(U, 2));
      const me = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { map: { value: t || white }, at: { value: t ? q.at || 0 : 0 }, dz: { value: q.tr ? 1 : 0 } }, vertexShader: VS, fragmentShader: FS, side: q.side })); me.frustumCulled = false; me.matrixAutoUpdate = false; sc2.add(me); meshes.push(me); }
    const span = SE.px * SE.m, px = new Uint8Array(SE.px * SE.px * 4), p32 = new Uint32Array(px.buffer), cam = new T.OrthographicCamera(-span / 2, span / 2, span / 2, -span / 2, 1, 4000), dirs = [[0, 1, 0]];
    for (const el of SE.els) for (let a = 0; a < SE.az; a++) { const e = el * Math.PI / 180, z = (a + (el > 30 ? 0.5 : 0)) / SE.az * Math.PI * 2; dirs.push([Math.cos(e) * Math.cos(z), Math.sin(e), Math.cos(e) * Math.sin(z)]); }
    rn.setRenderTarget(rt);
    for (const d of dirs) { const up = d[1] > 0.99 ? [0, 0, -1] : [0, 1, 0], dv = new T.Vector3(...d), r = new T.Vector3().crossVectors(new T.Vector3(...up), dv).normalize(), u = new T.Vector3().crossVectors(dv, r);
      // the map's corners in this look's own across and up, then squares over that
      let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const x of [X0, X1]) for (const z of [Z0, Z1]) for (const y of [0, 40]) { const p = new T.Vector3(x, y, z), a = p.dot(r), b = p.dot(u); a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
      for (let a = a0; a < a1; a += span) for (let b = b0; b < b1; b += span) { const c = r.clone().multiplyScalar(a + span / 2).addScaledVector(u, b + span / 2); cam.position.copy(c).addScaledVector(dv, 1500); cam.up.set(...up); cam.lookAt(c); cam.updateMatrixWorld(true); rn.clear(); rn.render(sc2, cam); rn.readRenderTargetPixels(rt, 0, 0, SE.px, SE.px, px);
        for (let i = 0; i < p32.length; i++) { const id = p32[i] & 0xffffff; if (id) seen[id] = 1; } looks++; } await new Promise((res) => setTimeout(res, 0)); }
    for (const me of meshes) { me.geometry.dispose(); me.material.dispose(); } rt.dispose(); rn.dispose(); }
  // at most R.tris triangles: of the seen pieces, those with the most triangles for their size are left out first
  let kept = 0, nSeen = 0; for (let id = 1; id < CL.length; id++) if (seen[id]) { kept += CL[id].t; nSeen++; }
  const seenT = kept; let cut = 0; if (kept > R.tris) { const ord = []; for (let id = 1; id < CL.length; id++) if (seen[id]) ord.push(id); const worth = (k) => Math.min(k.size, 8.66) ** 2 / k.t; ord.sort((a, b) => worth(CL[a]) - worth(CL[b])); for (const id of ord) { if (kept <= R.tris) break; seen[id] = 0; kept -= CL[id].t; cut++; note(skipped, 'too small for the count ' + CL[id].tag, CL[id].t); } }
  for (let id = 1; id < CL.length; id++) { const k = CL[id]; if (seen[id]) note(stat, k.tag, k.t); else if (!skipped['too small for the count ' + k.tag]) note(skipped, 'not seen ' + k.tag, k.t); }
  // ---- the pictures: one worn within its own edges goes on the sheet, at a size by the ground it covers; a repeated one becomes its mean colour
  const use = new Map();   // chunk -> kept triangles
  for (const c of chunks.values()) { const I0 = []; for (let t = 0; t < c.T.n; t++) if (seen[c.T.a[t]]) I0.push(c.I.a[t * 3], c.I.a[t * 3 + 1], c.I.a[t * 3 + 2]); if (!I0.length) continue; use.set(c, I0);
    const q = ML[c.m].q; if (q.map < 0) continue; const x = TX[q.map], P = c.P.a, U = c.U.a; let rep = false;
    for (let i = 0; i < I0.length; i += 3) { const a = I0[i], b = I0[i + 1], d = I0[i + 2]; for (const k of [a, b, d]) { const uu = U[k * 2], vv = U[k * 2 + 1]; if (uu < -0.02 || uu > 1.02 || vv < -0.02 || vv > 1.02) rep = true; x.u[0] = Math.min(x.u[0], uu); x.u[1] = Math.min(x.u[1], vv); x.u[2] = Math.max(x.u[2], uu); x.u[3] = Math.max(x.u[3], vv); }
      const ax = P[b * 3] - P[a * 3], ay = P[b * 3 + 1] - P[a * 3 + 1], az = P[b * 3 + 2] - P[a * 3 + 2], bx = P[d * 3] - P[a * 3], by = P[d * 3 + 1] - P[a * 3 + 1], bz = P[d * 3 + 2] - P[a * 3 + 2]; x.area += 0.5 * Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx); }
    if (rep) x.rep = true; }
  const on = TX.filter((x) => x.area > 0 && !x.rep), S = R.sheet, PAD = 4;
  for (const x of on) { x.u = [Math.max(0, x.u[0]), Math.max(0, x.u[1]), Math.min(1, x.u[2]), Math.min(1, x.u[3])]; x.sw = Math.max(1, (x.u[2] - x.u[0]) * x.cv.width); x.sh = Math.max(1, (x.u[3] - x.u[1]) * x.cv.height); }
  const lay = (d) => { let x = 0, y = 0, row = 0; for (const t of on) { const k = Math.min(1, d * Math.sqrt(t.area / (t.sw * t.sh))); t.w = Math.max(4, Math.round(t.sw * k)); t.h = Math.max(4, Math.round(t.sh * k)); } on.sort((a, b) => b.h - a.h);
    for (const t of on) { if (x + t.w + PAD * 2 > S) { x = 0; y += row; row = 0; } if (t.w + PAD * 2 > S) return false; t.x = x + PAD; t.y = y + PAD; x += t.w + PAD * 2; row = Math.max(row, t.h + PAD * 2); } return y + row <= S; };
  let lo = 0.2, hi = 64; for (let i = 0; i < 24; i++) { const d = (lo + hi) / 2; if (lay(d)) lo = d; else hi = d; } lay(lo);
  const sheet = document.createElement('canvas'); sheet.width = sheet.height = S; const sg = sheet.getContext('2d'); sg.clearRect(0, 0, S, S);
  for (const t of on) { const sx = t.u[0] * t.cv.width, sy = (t.flipY ? 1 - t.u[3] : t.u[1]) * t.cv.height;
    for (const [ox, oy] of [[-PAD, 0], [PAD, 0], [0, -PAD], [0, PAD], [-PAD, -PAD], [PAD, PAD], [-PAD, PAD], [PAD, -PAD], [-1, 0], [1, 0], [0, -1], [0, 1], [0, 0]]) { if (ox || oy) sg.globalCompositeOperation = 'destination-over'; else { sg.globalCompositeOperation = 'source-over'; sg.clearRect(t.x, t.y, t.w, t.h); } sg.drawImage(t.cv, sx, sy, t.sw, t.sh, t.x + ox, t.y + oy, t.w, t.h); } }
  sg.globalCompositeOperation = 'source-over'; sg.fillStyle = '#fff'; sg.fillRect(S - 8, S - 8, 8, 8);   // (the plain colours' white corner)
  // ---- the drawings: solid, cut-out, glass (and each again where both faces show)
  const b64 = (a) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const enc = (x) => Math.round(255 * (x <= 0.0031308 ? 12.92 * Math.max(0, x) : 1.055 * Math.pow(Math.min(1, x), 1 / 2.4) - 0.055));
  const kinds = new Map(), WH = [(S - 4) / S, (S - 4) / S];
  for (const [c, I0] of use) { const q = ML[c.m].q, x = q.map >= 0 ? TX[q.map] : null, sheeted = x && !x.rep, cutout = sheeted && (q.at > 0 || q.tr) && x.holes > 0.01, glass = q.tr && !cutout, key = (glass ? 'g' : cutout ? 'c' : 's') + (q.side === T.DoubleSide ? '2' : '');
    let k = kinds.get(key); if (!k) kinds.set(key, k = { q: { c: [1, 1, 1], map: 0, emap: -1, basic: false, tr: glass, op: glass ? 0.45 : 1, at: cutout ? 0.4 : 0, side: q.side === T.DoubleSide ? T.DoubleSide : T.FrontSide, vc: true, e: null, glow: true, fog: true }, P: [], N: [], U: [], C: [], I: [] });
    const used = new Map(), tint = x && x.rep ? x.mean : [1, 1, 1], base = k.P.length / 3;
    for (const i of I0) { let j = used.get(i); if (j == null) { j = base + used.size; used.set(i, j); k.P.push(c.P.a[i * 3], c.P.a[i * 3 + 1], c.P.a[i * 3 + 2]); k.N.push(c.N.a[i * 3], c.N.a[i * 3 + 1], c.N.a[i * 3 + 2]);
        if (sheeted) { const uu = Math.min(1, Math.max(0, (c.U.a[i * 2] - x.u[0]) / Math.max(1e-6, x.u[2] - x.u[0]))), vv = Math.min(1, Math.max(0, (c.U.a[i * 2 + 1] - x.u[1]) / Math.max(1e-6, x.u[3] - x.u[1]))), py = x.flipY ? x.y + (1 - vv) * x.h : x.y + vv * x.h; k.U.push((x.x + 0.5 + uu * (x.w - 1)) / S, 1 - (Math.min(x.y + x.h - 0.5, Math.max(x.y + 0.5, py))) / S); } else k.U.push(WH[0], 1 - WH[1]);
        k.C.push(c.C.a[i * 4] * q.c[0] * tint[0], c.C.a[i * 4 + 1] * q.c[1] * tint[1], c.C.a[i * 4 + 2] * q.c[2] * tint[2], c.C.a[i * 4 + 3]); } k.I.push(j); } }
  const out = []; let tris = 0;
  for (const k of kinds.values()) { const n2 = k.P.length / 3, lo3 = [1e9, 1e9, 1e9], hi3 = [-1e9, -1e9, -1e9]; for (let i = 0; i < k.P.length; i++) { const a = i % 3; if (k.P[i] < lo3[a]) lo3[a] = k.P[i]; if (k.P[i] > hi3[a]) hi3[a] = k.P[i]; }
    const P = new Uint16Array(k.P.length); for (let i = 0; i < k.P.length; i++) { const a = i % 3; P[i] = Math.round(((k.P[i] - lo3[a]) / Math.max(1e-6, hi3[a] - lo3[a])) * 65535); }
    const N = new Int8Array(k.N.length); for (let i = 0; i < k.N.length; i++) N[i] = Math.round(k.N[i] * 127);
    const U = new Uint16Array(k.U.length); for (let i = 0; i < k.U.length; i++) U[i] = Math.round(Math.min(1, Math.max(0, k.U[i])) * 65535);
    let ck = 1; for (let i = 0; i < k.C.length; i++) if (i % 4 < 3 && k.C[i] > ck) ck = k.C[i]; const C = new Uint8Array(k.C.length); for (let i = 0; i < k.C.length; i++) C[i] = i % 4 < 3 ? enc(k.C[i] / ck) : Math.round(255 * Math.min(1, Math.max(0, k.C[i])));
    const I = n2 > 65535 ? new Uint32Array(k.I) : new Uint16Array(k.I); tris += k.I.length / 3;
    out.push({ m: out.length, n: n2, lo: lo3, hi: hi3, ul: [0, 0], uh: [1, 1], ck, i32: n2 > 65535, P: b64(P), N: b64(N), U: b64(U), C: b64(C), I: b64(I), ni: k.I.length, q: k.q }); }
  return { unpainted, frame: { cx, cz, gy, M, TL, tile: mid, box: [X0, Z0, X1, Z1] }, sheet: sheet.toDataURL('image/webp', 0.86), S, chunks: out, stat, skipped, tris, all, seenT, cut, pieces: CL.length - 1, seen: nSeen, looks, pics: on.length, plain: TX.filter((x) => x.rep && x.area > 0).length, density: lo };
};

(async () => {
  await new Promise((res) => srv.listen(0, '127.0.0.1', res)); const base = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch({ ...(process.env.PWCHROME ? { executablePath: process.env.PWCHROME } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on('pageerror', (e) => console.log('PAGEERR', e.message.slice(0, 300)));
  await p.goto(`${base}/market.html?fresh=1&at=-6.8,-48.6&hour=13&view=first&cull=0&freepics=0&dither=0`); await p.waitForFunction('window.__started', null, { timeout: 900000 }); await p.waitForTimeout(+process.env.WAIT || 60000);
  const r = await p.evaluate(bake, REG); await b.close(); srv.close();
  const top = (S, n) => Object.entries(S).sort((a, c) => c[1] - a[1]).slice(0, n).map(([k, t]) => t + ' ' + k).join('\n');
  console.log('unpainted', r.unpainted, 'frame', JSON.stringify(r.frame), 'read', r.all, 'triangles in', r.pieces, 'pieces; seen', r.seen, 'pieces,', r.seenT, 'triangles, in', r.looks, 'looks; kept', r.tris, '(left out for the count:', r.cut, 'pieces) drawings', r.chunks.length, 'pictures on the sheet', r.pics, 'at', +r.density.toFixed(2), 'px/m, made plain', r.plain);
  if (LIST) { console.log('--- kept, by triangles\n' + top(r.stat, 80) + '\n--- left out\n' + top(r.skipped, 80)); return; }
  fs.mkdirSync(OUT, { recursive: true });
  const bufs = []; let off = 0; const put = (s) => { const d = Buffer.from(s, 'base64'), at = off; bufs.push(d); off += d.length; const pad = (4 - (off % 4)) % 4; if (pad) { bufs.push(Buffer.alloc(pad)); off += pad; } return [at, d.length]; };
  const r3 = (a) => a.map((x) => +x.toFixed(3));
  // the names: each place of the level file where it stands, in the model's metres
  const W = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/world.json'), 'utf8')), mt = (x, y) => [+((x - r.frame.tile[0]) * 0.84).toFixed(1), +((y - r.frame.tile[1]) * 0.84).toFixed(1)];
  const places = W.places.filter((q) => q.name && q.y0 != null).map((q) => [q.name, ...mt((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2)]); if (W.park) places.push(['THE PARK', ...mt((W.park.x0 + W.park.x1) / 2, (W.park.y0 + W.park.y1) / 2)]);
  const chunks = r.chunks.map((c) => ({ m: c.m, n: c.n, ni: c.ni, i32: c.i32 ? 1 : 0, lo: r3(c.lo), hi: r3(c.hi), ul: c.ul, uh: c.uh, ck: +c.ck.toFixed(3), P: put(c.P), N: put(c.N), U: put(c.U), C: put(c.C), I: put(c.I) }));
  const texs = [{ w: r.S, h: r.S, rep: [1, 1], off: [0, 0], wrap: [1001, 1001], flipY: true, rot: 0, near: false, srgb: true, at: put(r.sheet.split(',')[1]) }];
  fs.writeFileSync(path.join(OUT, 'corner.bin'), require('zlib').gzipSync(Buffer.concat(bufs), { level: 9 }));
  fs.writeFileSync(path.join(OUT, 'corner.json'), JSON.stringify({ v: 1, frame: { tile: r3(r.frame.tile), at: r3([r.frame.cx, r.frame.cz]), M: +r.frame.M.toFixed(5), box: r3(r.frame.box), low: REG.down }, tris: r.tris, mats: r.chunks.map((c) => c.q), texs, chunks, lights: [], places }));
  if (process.env.TOP) fs.writeFileSync(process.env.TOP, Buffer.from(r.sheet.split(',')[1], 'base64'));
  const du = (f) => fs.statSync(path.join(OUT, f)).size; console.log('corner.bin', du('corner.bin'), 'of it the sheet', texs[0].at[1], 'corner.json', du('corner.json'));
})();
