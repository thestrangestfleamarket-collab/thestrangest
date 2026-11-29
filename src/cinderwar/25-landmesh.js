// CINDERWAR: the land drawn with CINDERWATCH's builder and materials: ground in chunks, the board's cut sides, rivers, lakes, falls, a forest of instanced trees, ruins and loose rock
function buildLandMesh(L) {
  const H = L.H, CH = 8, NC = 11, bio = L.bio, sd = L.sd, NV = L.NV, HG = L.HG, rng = makeRng(L.seed * 131 + 5); soupRng = makeRng(L.seed * 131 + 7);
  const group = new THREE.Group(), chunks = [];
  for (let j = 0; j < NC; j++) for (let i = 0; i < NC; i++) chunks.push({ soup: new Soup(), water: new Soup(), cx: -H + (i + .5) * CH, cz: -H + (j + .5) * CH });
  const chunkAt = (x, z) => chunks[clamp(Math.floor((z + H) / CH), 0, NC - 1) * NC + clamp(Math.floor((x + H) / CH), 0, NC - 1)];
  const put = (T, x, z, o = {}) => { const y = o.y === undefined ? L.heightAt(x, z) + (o.dy || 0) : o.y; chunkAt(x, z).soup.merge(T, { p: [x, y, z], ry: o.ry || 0, s: o.s, ao: o.ao === undefined ? [0, .55, .6] : o.ao }); };

  const tcol = (x, z, ny, h) => {
    const n1 = fbm(x * .3 + sd, z * .3, 3, 2), n2 = h2(Math.floor(x * 2 + 99), Math.floor(z * 2 + 99), sd + 2);
    if (h < -1.6) return [mulC(mixC(COL.stoneD, COL.basalt, n1), .5 + .3 * n2), L_ROCK, 1, bio.vein ? .02 * smooth(-3, -10, h) : 0];
    if (ny < .8) { let c = mixC(COL.stoneD, COL.stone, n1 * .9 + .1); return [mulC(c, .82 + .32 * n2), L_ROCK, .96]; }
    const w = L.waterAt(x, z), glow = bio.bankGlow && w > -90 ? smooth(.9, .1, h - w) : 0;
    if (w > -90 && h < w + .32) return [mixC(mulC(mixC(COL.mud, COL.earthD, n1), .6 + .25 * n2), [.42, .09, .02], glow * .16), L_DIRT, glow ? .9 : .5, glow * .012];
    const dr = L.dfRoad.at(x, z), k = L.kind[L.cell(x, z)];
    let c = mixC(COL.earth, COL.grass, smooth(.4, .62, n1));
    if (k === K_FOREST) c = mixC(c, COL.earthD, .55);
    if (dr < 1.0) return [mulC(mixC(COL.road, COL.roadD, smooth(.45, .7, fbm(x * .5, z * .5, sd + 21, 2))), .8 + .3 * n2), L_COBBLE, .7];
    c = mixC(c, COL.earthD, smooth(2.6, 1.0, dr) * .6);
    return [mulC(c, .84 + .3 * n2), L_DIRT, .97];
  };
  const vtx = (i, j) => [-H + i * .5, HG[j * NV + i], -H + j * .5];
  for (let j = 0; j < NV - 1; j++) for (let i = 0; i < NV - 1; i++) {
    const a = vtx(i, j), b = vtx(i + 1, j), c = vtx(i + 1, j + 1), d = vtx(i, j + 1), S = chunkAt(a[0] + .25, a[2] + .25).soup;
    const tris = ((i + j) & 1) ? [[a, d, c], [a, c, b]] : [[a, d, b], [b, d, c]];
    for (const t of tris) {
      _sa.set(t[1][0] - t[0][0], t[1][1] - t[0][1], t[1][2] - t[0][2]); _sb.set(t[2][0] - t[0][0], t[2][1] - t[0][1], t[2][2] - t[0][2]); _sn.crossVectors(_sa, _sb).normalize();
      const m = tcol((t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][2] + t[1][2] + t[2][2]) / 3, _sn.y, (t[0][1] + t[1][1] + t[2][1]) / 3);
      S.tri(t[0], t[1], t[2], m[0], m[1], m[2], m[3] ? { emis: m[3] } : undefined);
    }
  }

  const SC = bio.strata.map(h => C(h)), LV = []; { let y = 12, i = 0; while (y > -9) { LV.push(y); y -= .6 + 1.0 * h2(i++, 9, sd + 47); } LV.push(-9.5); }
  const side = (ax, az, ay, bx, bz, by, ox, oz) => {
    const S = chunkAt((ax + bx) / 2 - ox * .1, (az + bz) / 2 - oz * .1).soup; let ya = ay, yb = by, k = 0; while (LV[k] > Math.min(ay, by) - .3) k++;
    for (; k < LV.length; k++) {
      const lo = LV[k], col = mulC(k ? SC[(k * 3 + Math.floor(h2(k, 7, sd + 40) * 3)) % SC.length] : COL.earthD, (.8 + .35 * h2(k, 3, sd + 41)) * (lo < -5 ? .6 : 1)), inn = (k & 1) * .12 + Math.max(0, -3 - lo) * .12;
      const a1 = [ax - ox * inn, ya, az - oz * inn], a2 = [ax - ox * inn, lo, az - oz * inn], b2 = [bx - ox * inn, lo, bz - oz * inn], b1 = [bx - ox * inn, yb, bz - oz * inn];
      _sa.set(a2[0] - a1[0], a2[1] - a1[1], a2[2] - a1[2]); _sb.set(b2[0] - a1[0], b2[1] - a1[1], b2[2] - a1[2]); _sn.crossVectors(_sa, _sb);
      if (_sn.x * ox + _sn.z * oz >= 0) S.quad(a1, a2, b2, b1, col, L_ROCK, .97); else S.quad(a1, b1, b2, a2, col, L_ROCK, .97);
      ya = yb = lo;
    }
  };
  for (let i = 0; i < NV - 1; i += 2) {
    const e = NV - 1, x0 = -H + i * .5, x1 = x0 + 1;
    side(x0, -H, HG[i], x1, -H, HG[i + 2], 0, -1); side(x0, H, HG[e * NV + i], x1, H, HG[e * NV + i + 2], 0, 1);
    side(-H, x0, HG[i * NV], -H, x1, HG[(i + 2) * NV], -1, 0); side(H, x0, HG[i * NV + e], H, x1, HG[(i + 2) * NV + e], 1, 0);
  }

  const waterV = (S, x, y, z, u, w, flow, rough) => S.v(x, y, z, 0, 1, 0, 1, 1, 1, u, w, 0, rough, flow, 0);
  for (let s = 0; s < 2; s++) {
    const sv = [];
    for (let k = 0; k < L.nA; k++) {
      const i = s * L.nA + k, p = L.RP[i], a = L.RP[s * L.nA + Math.max(0, k - 1)], b = L.RP[s * L.nA + Math.min(L.nA - 1, k + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, w = 2.0 + .25 * Math.sin(k * .35);
      if (Math.abs(p[0]) > H + .6 || Math.abs(p[1]) > H + .6) break;
      sv.push([clamp(p[0], -H, H), L.WL[i], clamp(p[1], -H, H), -dz / l * w, dx / l * w, k * .5, w]);
    }
    for (let u = 0; u < sv.length - 1; u++) {
      const a = sv[u], b = sv[u + 1], S = chunkAt((a[0] + b[0]) / 2, (a[2] + b[2]) / 2).water, fl = 1.25 + 2 * smooth(.1, .5, a[1] - b[1]);
      const q = [[a[0] - a[3], a[1], a[2] - a[4], -a[6], a[5]], [a[0] + a[3], a[1], a[2] + a[4], a[6], a[5]], [b[0] + b[3], b[1], b[2] + b[4], b[6], b[5]], [b[0] - b[3], b[1], b[2] - b[4], -b[6], b[5]]];
      for (const k of [0, 1, 2, 0, 2, 3]) waterV(S, q[k][0], q[k][1], q[k][2], q[k][3], q[k][4], fl, .24);
    }
  }
  for (const q of L.lakes) {
    const R = q.r + 1.6, S = chunkAt(q.x, q.z).water;
    for (let k = 0; k < 20; k++) { const a = k / 20 * TAU, b = (k + 1) / 20 * TAU; waterV(S, q.x, q.y, q.z, q.x * .8, q.z * .8, .02, .14); waterV(S, q.x + Math.cos(b) * R, q.y, q.z + Math.sin(b) * R, (q.x + Math.cos(b) * R) * .8, (q.z + Math.sin(b) * R) * .8, .02, .14); waterV(S, q.x + Math.cos(a) * R, q.y, q.z + Math.sin(a) * R, (q.x + Math.cos(a) * R) * .8, (q.z + Math.sin(a) * R) * .8, .02, .14); }
  }

  for (const r of L.ruins) {
    const T = new Soup();
    if (r.kind === 'graves') { for (let a = 0; a < 3; a++) for (let c = 0; c < 3; c++) { if (rng() < .2) continue; const G2 = new Soup(); PROP.grave(G2, rng); T.merge(G2, { p: [(c - 1) * 1.0 + rng.range(-.12, .12), 0, (a - 1) * 1.05], ry: rng.range(-.2, .2) }); } }
    else if (r.kind === 'wall') PROP.wallRun(T, rng, 2.8, rng.range(1.8, 3));
    else if (r.kind === 'cairn') { for (let k = 0; k < 3; k++) { const G2 = new Soup(); PROP.cairn(G2, rng); T.merge(G2, { p: [rng.range(-.9, .9), 0, rng.range(-.9, .9)] }); } }
    else PROP[r.kind](T, rng);
    put(T, r.x, r.z, { ry: r.a, s: r.kind === 'towerRuin' ? .62 : r.kind === 'ribcage' ? .7 : 1 });
  }
  const openAt = (x, z) => { const k = L.kind[L.cell(x, z)]; return k === K_OPEN; };
  for (let k = 0; k < 420; k++) {
    const x = rng.range(-H + 1, H - 1), z = rng.range(-H + 1, H - 1), kd = L.kind[L.cell(x, z)]; if (kd === K_ROAD || kd === K_FORD || kd === K_WATER || kd === K_MINE || kd === K_PIT) continue;
    const big = (kd === K_CLIFF || kd === K_FOREST) && rng() < .5, r = big ? rng.range(.5, 1.2) : rng.range(.12, .3), T = new Soup(); T.rock(r, 0, r * .28, 0, mixC(COL.stoneD, COL.stone, rng())); put(T, x, z, { ao: [0, r * .6, .6] });
  }
  for (let k = 0, n = Math.round(bio.tufts * 4.5); k < n; k++) { const x = rng.range(-H + .8, H - .8), z = rng.range(-H + .8, H - .8); if (!openAt(x, z) && L.kind[L.cell(x, z)] !== K_FOREST) continue; const T = new Soup(); PROP.tuft(T, rng); put(T, x, z, { ao: null, s: rng.range(.8, 1.5) }); }
  for (const f of L.fords) for (let k = 0; k < 9; k++) { const x = f.x + rng.range(-2.4, 2.4), z = f.z + rng.range(-2.4, 2.4); if (L.kind[L.cell(x, z)] !== K_FORD) continue; const r = rng.range(.22, .42), T = new Soup(); T.rock(r, 0, 0, 0, mixC(COL.stoneD, COL.stoneL, rng()), { sq: .45 }); put(T, x, z, { y: L.waterAt(x, z) - .02, ao: null }); }

  for (const ch of chunks) {
    const P = ch.soup.P; for (let i = 0; i < P.length; i += 3) { P[i] -= ch.cx; P[i + 2] -= ch.cz; }
    const mesh = new THREE.Mesh(ch.soup.build(), MAT.world); mesh.castShadow = mesh.receiveShadow = true; mesh.position.set(ch.cx, 0, ch.cz); group.add(mesh);
    if (ch.water.verts) { const W = ch.water.P; for (let i = 0; i < W.length; i += 3) { W[i] -= ch.cx; W[i + 2] -= ch.cz; } const wm = new THREE.Mesh(ch.water.build(), MAT.water); wm.receiveShadow = true; mesh.add(wm); }
    ch.soup = ch.water = null;
  }

  for (const f of L.falls) {
    const ex = -f.dz, ez = f.dx, T = Math.sqrt(f.drop / 4.5), v0 = f.edge ? 1.5 : 1.0 + .5 * f.drop / T / 4, NR = 14, pos = [], uv = [], idx = [];
    for (let r = 0; r <= NR; r++) { const v = r / NR, tau = T * v, out = (f.edge ? .25 : -.2) + v0 * tau, dy = -4.5 * tau * tau + .06, ww = f.w * (1 + .3 * v); for (const sg of [-1, 1]) { pos.push(f.x + f.dx * out + ex * ww * sg, f.y + dy, f.z + f.dz * out + ez * ww * sg); uv.push(sg * .5 + .5, v * (f.edge ? 1 : .8)); } }
    for (let i = 0; i < NR; i++) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx);
    const fm = new THREE.Mesh(g, MAT.fall); fm.renderOrder = 2; group.add(fm);
  }

  const kinds = bio.trees.map(t => t[0]), vars = []; if (kinds[0] === 'willow' && kinds[1]) kinds.reverse();
  for (let k = 0; k < kinds.length && k < 2; k++) for (let v = 0, n = k ? 2 : 4; v < n; v++) { const S = new Soup(), lean = kinds[k] === 'tree' || kinds[k] === 'charred', h = (lean ? 1.75 : 2.5) + (lean ? .5 : 1.1) * v / 3 + (k ? .3 : 0); PROP[kinds[k]](S, makeRng(L.seed * 31 + k * 7 + v), h); const g = S.build(); g.userData.up = lean ? 1.55 : 1; vars.push(g); }
  const bins = {}, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  for (const t of L.trees) { const v = (t.v % 7 < 5 || vars.length < 5) ? t.v % 4 : 4 + (t.v % 2), key = v + '_' + Math.floor((t.x + H) / 15) + '_' + Math.floor((t.z + H) / 15); (bins[key] || (bins[key] = { v, list: [] })).list.push(t); }
  let treeTris = 0;
  for (const key in bins) {
    const b = bins[key], im = new THREE.InstancedMesh(vars[b.v], MAT.world, b.list.length); const up = vars[b.v].userData.up;
    b.list.forEach((t, i) => { _m.compose(_p.set(t.x, L.heightAt(t.x, t.z) - .05, t.z), _q.setFromAxisAngle(_upv, t.a), _s.set(t.s * up, t.s * up * (.9 + .25 * ((t.v % 13) / 13)), t.s * up)); im.setMatrixAt(i, _m); });
    im.instanceMatrix.needsUpdate = true; im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); group.add(im); treeTris += vars[b.v].attributes.position.count / 3 * b.list.length;
  }
  group.userData.treeTris = treeTris;
  return group;
}
