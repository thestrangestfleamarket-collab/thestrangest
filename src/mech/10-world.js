// CINDERSTRIDE: the land. One seed makes all of it: five lands laid side by side, hills, terraced mesas, rivers and lakes, roads between
// thirty places, and what stands in each 8-unit chunk. A chunk is planned (what stands where: cheap, kept for everyone's collisions)
// and, only round the eye, built (Cinderwatch's terrain triangles and props in one mesh).
const MW = { W: 320, CH: 8, NC: 80, CELL: .5, WL: -3.1, RW: 1.7, uClip: { value: new THREE.Vector3(0, 0, 0) }, uWx: { value: new THREE.Vector3(0, 0, 24) } };
MW.shown = new Uint8Array(80 * 80); MW.fog = new Uint8Array(160 * 160);
{ const t1 = new THREE.DataTexture(MW.shown, 80, 80, THREE.RedFormat), t2 = new THREE.DataTexture(MW.fog, 160, 160, THREE.RedFormat); t2.magFilter = t2.minFilter = THREE.LinearFilter; t1.needsUpdate = t2.needsUpdate = true; MW.uShownT = { value: t1 }; MW.uFogT = { value: t2 }; MW.uHaze = { value: new THREE.Vector3(.06, .09, .15) }; MW.uFoc = { value: new THREE.Vector2() }; MW.uDet = { value: new THREE.Vector2(60, 18) }; }
let WLD = null;
const MW_PAL = [], MW_STRATA = [];
function mwInitPalettes() {
  for (const b of BIOMES) { applyBiomePalette(b); MW_PAL.push(Object.assign({}, COL)); MW_STRATA.push(b.strata.map(h => C(h))); }
  applyBiomePalette(BIOMES[0]);
}
// Cinderwatch's lit material, cut off past a distance from the eye's centre (the table's edge in a headset)
function mwMat(kind, params, far) {
  const m = litMaterial(kind, params), base = m.onBeforeCompile; m.customProgramCacheKey = () => 'mw-' + kind + (far ? '-far' : '');
  m.onBeforeCompile = sh => {
    base(sh); sh.uniforms.uClip = MW.uClip;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vMW;').replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef USE_INSTANCING\nvMW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xz;\n#else\nvMW = (modelMatrix * vec4(transformed, 1.0)).xz;\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vMW; uniform vec3 uClip;').replace('void main() {', 'void main() {\nif (uClip.z > 0.0 && length(vMW - uClip.xy) > uClip.z) discard;');
    if (kind !== 'inst') {
      // what you have not been near lies under a drifting fog that comes on slowly, its edge blurred and wandering, and everything thins into the air with distance
      sh.uniforms.uShownT = MW.uShownT; sh.uniforms.uFogT = MW.uFogT; sh.uniforms.uHaze = MW.uHaze; sh.uniforms.uFoc = MW.uFoc; sh.uniforms.uDet = MW.uDet;
      sh.fragmentShader = sh.fragmentShader.replace('varying vec2 vMW;', 'varying vec2 vMW; uniform sampler2D uShownT; uniform sampler2D uFogT; uniform vec3 uHaze; uniform vec2 uFoc; uniform vec2 uDet;')
        .replace('void main() {', 'void main() {\nvec2 mwUv = (vMW + ' + MW.W.toFixed(1) + ') / ' + (MW.W * 2).toFixed(1) + ';' + '\nfloat mwT = clamp((length(vMW - uFoc) - (uDet.x - uDet.y)) / uDet.y, 0.0, 1.0), mwD = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));' + (far ? '\nif (mwT < mwD && texture2D(uShownT, mwUv).r > 0.5) discard;' : '\nif (mwT >= mwD && mwT > 0.0) discard;'))
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>
{ float t = uTime * 0.02, w1 = cwN(vMW * 0.02 + t), w2 = cwN(vMW * 0.02 + 7.3 - t);
  vec2 fu = mwUv + (vec2(w1, w2) - 0.5) * 0.07; float fg = 0.0;
  fg += texture2D(uFogT, fu).r * 0.28; fg += texture2D(uFogT, fu + vec2(0.022, 0.006)).r * 0.18; fg += texture2D(uFogT, fu - vec2(0.022, 0.006)).r * 0.18; fg += texture2D(uFogT, fu + vec2(-0.006, 0.022)).r * 0.18; fg += texture2D(uFogT, fu - vec2(-0.006, 0.022)).r * 0.18;
  fg = fg * fg * (3.0 - 2.0 * fg);
  float hz = cwN(vMW * 0.03 + uTime * 0.025) * 0.5 + cwN(vMW * 0.08 - uTime * 0.04) * 0.3 + cwN(vMW * 0.2 + uTime * 0.06) * 0.2;
  float k = (1.0 - fg) * (0.66 + 0.32 * hz) + fg * (smoothstep(uDet.x - uDet.y, uDet.x + 60.0, length(vMW - uFoc)) * 0.22 + smoothstep(90.0, 460.0, length(vMW - uFoc)) * 0.3);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze * (0.75 + 0.6 * hz), clamp(k, 0.0, 0.97)); }`);
      if (far) sh.fragmentShader = sh.fragmentShader.replace('if (uCover.x > 0.001) {', 'if (false) {');
      else sh.fragmentShader = sh.fragmentShader.replace('if (uCover.x > 0.001) {', 'if (uCover.x > 0.001 && vSurf.z > -0.5) {');
    }
  };
  return m;
}
// each land's own lying snow, ash, moss or sand, put on the ground's colour by how level it is (the shader's cover, which is one land's for the whole picture, is left to the props)
function mwCover(c, bi, ny, n, k) { const b = BIOMES[bi], cv = b.cover[0] * (k === undefined ? 1 : k) * smooth(b.cover[1], b.cover[1] + .2, ny + (n - .5) * b.cover[2] * .5); return cv > .01 ? [mixC(c, mulC(b.coverCol, 1.3 * (.9 + .2 * n)), cv * .94), cv] : [c, 0]; }
// the whole land as one coarse mesh (4-unit cells), each triangle its land's colours, snow or ash laid on by slope, water as flat sheets in each land's own colour
function mwFar() {
  const w = WLD, W = w.W, N = 160, st = 4, S = new Soup(), H = new Float32Array((N + 1) * (N + 1)), WL = MW.WL, sd = w.sd;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H[j * (N + 1) + i] = w.hAt(-W + i * st, -W + j * st);
  soupRng = makeRng(99);
  const wat = [[.02, .035, .06], [.2, .28, .36], [.02, .05, .025], [.9, .22, .03], [.015, .07, .08]];
  const col = (bi, x, z, ny, h) => {
    const P = MW_PAL[bi], b = BIOMES[bi], n1 = fbm(x * .08 + sd, z * .08, 3, 2); let c, l = L_DIRT;
    if (ny < .82) { c = mixC(mixC(P.stoneD, P.stone, n1), MW_STRATA[bi][((Math.floor(h / .85) % 8) + 8) % 8], .5); l = L_ROCK; }
    else if (h > WL - .2 && w.dRoad(x, z) < 2.8) c = mixC(P.roadD, P.road, n1);
    else if (h < WL + .4) c = mulC(mixC(P.mud, P.earthD, n1), .7);
    else c = mixC(P.earth, P.grass, smooth(.4, .62, n1));
    if (l === L_DIRT) c = mwCover(c, bi, ny, n1)[0];
    return [c, l];
  };
  const VC = [], VN = [], hv = (i, j) => H[clamp(j, 0, N) * (N + 1) + clamp(i, 0, N)];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = -W + i * st, z = -W + j * st, nx = hv(i - 1, j) - hv(i + 1, j), nz = hv(i, j - 1) - hv(i, j + 1), l = Math.hypot(nx, 2 * st, nz), ny = 2 * st / l, h = hv(i, j), q = w.bio2(x, z), qa = q.a, qb = q.b, wa = q.wa;
    let m = col(qa, x, z, ny, h); if (wa < .99) m = [mixC(col(qb, x, z, ny, h)[0], m[0], wa), m[1]]; VC.push(m); VN.push([nx / l, ny, nz / l]);
  }
  const P = (i, j) => { const o = j * (N + 1) + i; return [-W + i * st, H[o], -W + j * st, VC[o][0], o]; }, nrm = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const o = j * (N + 1) + i, x = -W + i * st, z = -W + j * st, a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
    for (const t of ((i + j) & 1) ? [[a, d, c], [a, c, b]] : [[a, d, b], [b, d, c]]) { const n0 = S.P.length; S.tri(t[0], t[1], t[2], t[0][3], VC[t[0][4]][1], .96, { uvs: .06 }); if (S.P.length > n0) for (const q of t) nrm.push(VN[q[4]]); }
    if (Math.min(H[o], H[o + 1], H[o + N + 1], H[o + N + 2]) < WL) { const bi = w.bioAt(x + 2, z + 2), y = WL - .03, n0 = S.P.length; S.quad([x, y, z], [x, y, z + st], [x + st, y, z + st], [x + st, y, z], wat[bi], L_PLAIN, bi === 1 ? .35 : .14, bi === 3 ? { emis: .22, uvs: .06 } : { uvs: .06 }); for (let q = n0; q < S.P.length; q += 3) nrm.push([0, 1, 0]); }
  }
  for (let q = 0; q < nrm.length; q++) { S.N[q * 3] = nrm[q][0]; S.N[q * 3 + 1] = nrm[q][1]; S.N[q * 3 + 2] = nrm[q][2]; }
  const mesh = new THREE.Mesh(S.build(), MW.matFar); mesh.frustumCulled = false; mesh.position.y = -.12; mesh.updateMatrixWorld(true); w.group.add(mesh); w.far = mesh;
  MW.shown.fill(0); MW.fog.fill(0); MW.uShownT.value.needsUpdate = true; MW.uFogT.value.needsUpdate = true;
}
// what you have been near is cleared of haze for good (160 x 160 cells of 4 units)
function mwReveal(x, z, r) {
  const W = WLD.W, ci = Math.floor((x + W) / 4), cj = Math.floor((z + W) / 4), n = Math.ceil(r / 4), F = MW.fog; let ch = false;
  for (let j = Math.max(0, cj - n); j <= Math.min(159, cj + n); j++) for (let i = Math.max(0, ci - n); i <= Math.min(159, ci + n); i++) { const d = Math.hypot(i - ci, j - cj) * 4, v = Math.round(255 * smooth(r, r * .28, d)), o = j * 160 + i; if (v > F[o]) { F[o] = v; ch = true; } }
  if (ch) MW.uFogT.value.needsUpdate = true;
}
function mwSeen(x, z) { const W = WLD.W; return MW.fog[clamp(Math.floor((z + W) / 4), 0, 159) * 160 + clamp(Math.floor((x + W) / 4), 0, 159)] > 90; }

const MW_POI = {
  base: 11, town: 15, fort: 12, depot: 12, airfield: 14, ruin: 10, camp: 7, farm: 11, shrine: 7, outpost: 9,
  names: { base: 'Landing', town: 'Town', fort: 'Hold', depot: 'Depot', airfield: 'Airfield', ruin: 'Ruin', camp: 'Camp', farm: 'Steading', shrine: 'Shrine', outpost: 'Outpost' },
  order: ['town', 'depot', 'fort', 'ruin', 'airfield', 'farm', 'outpost', 'shrine', 'camp', 'town', 'ruin', 'camp', 'farm', 'outpost', 'fort', 'shrine', 'depot', 'town', 'ruin', 'camp', 'outpost', 'ruin', 'farm', 'camp', 'shrine', 'town'],
};
const MW_NAMES = ['Ash', 'Cinder', 'Grey', 'Hollow', 'Iron', 'Raven', 'Salt', 'Thorn', 'Wolf', 'Bleak', 'Ember', 'Frost', 'Mire', 'Dusk', 'Stone', 'Black', 'Red', 'High', 'Low', 'Far', 'Old', 'Wyrm', 'Bone', 'Storm', 'Gallow', 'Kings', 'Widow', 'Lantern', 'Rook', 'Sable'];

function makeWorld(seed, kind) {
  const isle = kind === 'isle', IR = 176, W = MW.W, WL = MW.WL, RW = MW.RW, sd = (seed * 53) % 997, rng = makeRng(seed * 7919 + 13);
  // ---- the five lands: nine sites on a loose 3x3, each land at least once, the border between two warped by noise
  const sites = [], ord = [0, 1, 2, 3, 4, 0, 1, 2, 3, 4].sort(() => rng() - .5).slice(0, 9);
  { const have = new Set(ord); for (let b = 0; b < 5; b++) if (!have.has(b)) ord[rng.int(0, 8)] = b; }
  if (isle) for (let k = 0; k < 9; k++) if (ord[k] === 3) ord[k] = (k + seed) % 3;   // no lava for a sea
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) sites.push({ x: (i - 1) * W * .66 + rng.range(-1, 1) * W * .13, z: (j - 1) * W * .66 + rng.range(-1, 1) * W * .13, b: ord[j * 3 + i] });
  const B2 = { a: 0, b: 0, wa: 1 };
  const bio2 = (x, z) => {
    const wx = x + (fbm(x * .011 + sd, z * .011, sd + 80, 2) - .5) * 70, wz = z + (fbm(x * .011 + 40, z * .011 + sd, sd + 81, 2) - .5) * 70;
    let d1 = 1e9, d2 = 1e9, a = 0, b = 0;
    for (const s of sites) { const d = Math.hypot(wx - s.x, wz - s.z); if (d < d1) { if (s.b !== a) { d2 = d1; b = a; } d1 = d; a = s.b; } else if (d < d2 && s.b !== a) { d2 = d; b = s.b; } }
    B2.a = a; B2.b = b; B2.wa = .5 + .5 * smooth(0, 16, d2 - d1); return B2;
  };
  const bioAt = (x, z) => bio2(x, z).a;
  // ---- the ground before roads and places
  const terr = (c, st) => { if (c < .02) return c; const v = c / st, f = Math.floor(v); return (f + smooth(.45, .9, v - f)) * st; };
  // the duel's island: a warped round shore, the sea all round it, craters to fight from and a high middle
  const pits = []; if (isle) for (let k = 0; k < 7; k++) { const a = rng() * TAU, d = rng.range(30, IR * .72); pits.push([Math.cos(a) * d, Math.sin(a) * d, rng.range(8, 13)]); }
  const shore = (x, z) => IR * (1 + (fbm(x * .009 + sd, z * .009 + 7, sd + 60, 3) - .5) * .5) - Math.hypot(x, z);
  let _riv = 0;
  const hNat = (x, z) => {
    const q = bio2(x, z), ra = BIOMES[q.a].relief, rb = BIOMES[q.b].relief, wa = q.wa, r0 = lerp(rb[0], ra[0], wa), r1 = lerp(rb[1], ra[1], wa), r2 = lerp(rb[2], ra[2], wa), r3 = lerp(rb[3], ra[3], wa);
    let h = (fbm(x * .011 + sd, z * .011 + 3.1, sd, 4) - .5) * 11 + (fbm(x * .055 + sd, z * .055 + 3.1, sd + 3, 3) - .5) * r0 * 1.2 + (fbm(x * .17 + 3, z * .17 + 7, sd + 5, 2) - .5) * r1;
    if (r3 > .01) { const w = x * .42 + z * .2 + (fbm(x * .09, z * .09, sd + 70, 2) - .5) * 5, r = 1 - Math.abs(Math.sin(w)); h += r3 * r * r * (.4 + .9 * fbm(x * .07 + 9, z * .07, sd + 71, 2)); }
    const riv = Math.abs(fbm(x * .0052 + 9.3, z * .0052 + sd, sd + 30, 3) - .5), d = W - Math.max(Math.abs(x), Math.abs(z)) + (fbm(x * .07, z * .07, sd + 9, 2) - .5) * 5;
    const m = fbm(x * .016 + 50, z * .016 + sd, sd + 20, 3);
    let c = terr(smooth(.565, .7, m) * 8.5 * r2 * (1 - smooth(.075, .035, riv)), 1.7);
    if (isle) c = Math.max(c, terr(smooth(.5, .72, fbm(x * .013 + 21, z * .013 + sd, sd + 61, 3)) * smooth(95, 40, Math.hypot(x, z)) * 7.5 * (1 - smooth(.075, .035, riv)), 1.7));
    else c = Math.max(c, terr(smooth(13, 3, d) * 11, 1.7));
    h += c;
    const k = smooth(.04, .011, riv) * smooth(5, 15, d); _riv = k;
    if (k > 0) h = lerp(h, WL - .8, k);
    if (isle) {
      for (const p of pits) { const q = Math.hypot(x - p[0], z - p[1]); if (q < p[2] + 3) h = Math.max(Math.min(h, WL + .5), h - 4.2 * smooth(p[2], p[2] * .45, q) + .9 * smooth(p[2] * .7, p[2], q) * smooth(p[2] + 3, p[2], q)); }
      const sh = shore(x, z); if (sh < 30) h = lerp(WL - 1.7, Math.max(h, WL + .5), smooth(-6, 30, sh)) + (sh > 4 ? 0 : -.4 * smooth(4, -6, sh));
    }
    return Math.max(h, WL - 1.7);
  };
  // ---- places: four landings, one a quarter, then the rest wherever the ground is level and dry
  const pois = [], flat = (x, z, r) => { const h0 = hNat(x, z); if (h0 < WL + 1.1) return 99; let d = 0; for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; d = Math.max(d, Math.abs(hNat(x + Math.cos(a) * r, z + Math.sin(a) * r) - h0)); } return d; };
  const nm = MW_NAMES.slice().sort(() => rng() - .5);
  const place = (type, x0, z0, spread) => {
    for (let t = 0; t < 400; t++) {
      const x = x0 + rng.range(-spread, spread), z = z0 + rng.range(-spread, spread), R = MW_POI[type];
      if (Math.abs(x) > W - 48 || Math.abs(z) > W - 48) continue;
      if (pois.some(p => Math.hypot(p.x - x, p.z - z) < (isle ? 44 : 58))) continue;
      if (isle && shore(x, z) < R + 26) continue;
      if (flat(x, z, R) > (t < 250 ? 2.2 : 4)) continue;
      const p = { id: pois.length, type, x, z, R, y: Math.max(hNat(x, z), WL + .6), ry: rng() * TAU, name: nm[pois.length % nm.length] + ' ' + MW_POI.names[type], items: [], turrets: [], spawns: [], pads: [], seed: rng.int(1, 1e6) };
      pois.push(p); return p;
    }
    return null;
  };
  if (isle) { const a = rng() * TAU, d = IR * .62; place('base', Math.cos(a) * d, Math.sin(a) * d, 16); place('base', -Math.cos(a) * d, -Math.sin(a) * d, 16); for (let k = 0; k < 12; k++) place(MW_POI.order[k], 0, 0, IR * .8); }
  else { for (const [qx, qz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) place('base', qx * W * .5, qz * W * .5, W * .22); for (let k = 0; k < MW_POI.order.length; k++) place(MW_POI.order[k], 0, 0, W - 50); }
  // ---- roads: every place to its two nearest, and the lot joined up
  const edges = new Map(), par = pois.map((_, i) => i), find = i => par[i] === i ? i : (par[i] = find(par[i]));
  const link = (i, j) => { if (i === j) return; const k = Math.min(i, j) + '_' + Math.max(i, j); if (!edges.has(k)) { edges.set(k, [i, j]); par[find(i)] = find(j); } };
  for (const p of pois) { const near = pois.filter(q => q !== p).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); for (let k = 0; k < 2 && k < near.length; k++) link(p.id, near[k].id); }
  for (let guard = 0; guard < 40; guard++) {
    let best = null;
    for (const a of pois) for (const b of pois) if (find(a.id) !== find(b.id)) { const d = Math.hypot(a.x - b.x, a.z - b.z); if (!best || d < best[0]) best = [d, a.id, b.id]; }
    if (!best) break; link(best[1], best[2]);
  }
  const GN = 2 * W, dR = new Float32Array(GN * GN).fill(99), yR = new Float32Array(GN * GN), dP = new Float32Array(GN * GN).fill(99), yP = new Float32Array(GN * GN), dB = new Float32Array(GN * GN).fill(99), yB = new Float32Array(GN * GN), bridgeCh = new Map();
  const roads = [], roadCh = new Map();
  for (const [i, j] of edges.values()) {
    const a = pois[i], b = pois[j], dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), nmid = Math.max(1, Math.floor(L / 55)), way = [[a.x, a.z]];
    for (let k = 1; k <= nmid; k++) { const u = k / (nmid + 1), o = rng.range(-1, 1) * L * .1; way.push([a.x + dx * u - dz / L * o, a.z + dz * u + dx / L * o]); }
    way.push([b.x, b.z]);
    const poly = relax(catmull(way, .5), 8), n = poly.length; let y = new Float32Array(n), t = new Float32Array(n);
    for (let k = 0; k < n; k++) { const e0 = k * .5, e1 = (n - 1 - k) * .5; y[k] = Math.max(hNat(poly[k][0], poly[k][1]), WL + .3); if (e0 < 16) y[k] = lerp(a.y, y[k], smooth(8, 16, e0)); if (e1 < 16) y[k] = lerp(b.y, y[k], smooth(8, 16, e1)); }
    // a bridge where the road meets a river: the bed is left alone and a deck carries the road from bank to bank (a lake too wide for one keeps its causeway)
    const br = new Uint8Array(n), spans = [];
    for (let k = 40; k < n - 40; k++) {
      if (hNat(poly[k][0], poly[k][1]) >= WL + .05) continue; let k1 = k; while (k1 < n - 41 && hNat(poly[k1 + 1][0], poly[k1 + 1][1]) < WL + .05) k1++;
      if ((k1 - k) * .5 <= 70) { const s0 = Math.max(34, k - 6), s1 = Math.min(n - 35, k1 + 6), ya = Math.max(y[s0], WL + 1.3), yb = Math.max(y[s1], WL + 1.3); for (let q = s0; q <= s1; q++) { br[q] = 1; y[q] = lerp(ya, yb, (q - s0) / (s1 - s0)); } spans.push([s0, s1]); }
      k = k1 + 7;
    }
    for (let pass = 0; pass < 2; pass++) { for (let k = 0; k < n; k++) { let s = 0, c = 0; for (let q = -22; q <= 22; q++) { s += y[clamp(k + q, 0, n - 1)]; c++; } t[k] = s / c; } const sw = y; y = t; t = sw; }
    for (let k = 0; k < n; k++) y[k] = Math.max(y[k], WL + .3);
    for (const [s0, s1] of spans) for (let q = Math.max(0, s0 - 30); q <= Math.min(n - 1, s1 + 30); q++) y[q] = Math.max(y[q], WL + 1.15 - .85 * smooth(0, 30, Math.max(s0 - q, q - s1, 0)));
    const rd = { pts: poly, y, a: i, b: j }; roads.push(rd);
    for (const [s0, s1] of spans) for (let q = s0; q <= s1; q++) {
      const u = (q - s0) / (s1 - s0), [x, z] = poly[q], yd = Math.max(y[q], WL + 1.1) + .5 * Math.sin(u * PI), gx = Math.round(x + W), gz = Math.round(z + W); y[q] = yd;
      for (let v = -4; v <= 4; v++) for (let uu = -4; uu <= 4; uu++) { const cx = gx + uu, cz = gz + v; if (cx < 0 || cz < 0 || cx >= GN || cz >= GN) continue; const d = Math.hypot(cx - W - x, cz - W - z), o = cz * GN + cx; if (d < dB[o]) { dB[o] = d; yB[o] = yd; } }
      if (q % 2 === 0) { const key = Math.floor((z + W) / MW.CH) * MW.NC + Math.floor((x + W) / MW.CH); let l = bridgeCh.get(key); if (!l) bridgeCh.set(key, l = []); l.push([x, z, Math.atan2(poly[q + 1][0] - poly[q - 1][0], poly[q + 1][1] - poly[q - 1][1]), yd, q === s0 || q === s1 || q + 1 === s1 ? 2 : (q - s0) % 12 === 6 ? 1 : 0]); }
    }
    for (let k = 0; k < n; k++) {
      if (br[k]) continue;
      const [x, z] = poly[k], gx = Math.round(x + W), gz = Math.round(z + W);
      for (let v = -7; v <= 7; v++) for (let u = -7; u <= 7; u++) { const cx = gx + u, cz = gz + v; if (cx < 0 || cz < 0 || cx >= GN || cz >= GN) continue; const d = Math.hypot(cx - W - x, cz - W - z), o = cz * GN + cx; if (d < dR[o]) { dR[o] = d; yR[o] = y[k]; } }
      if (k % 4 === 0 && k > 0 && k < n - 1) { const key = Math.floor((z + W) / MW.CH) * MW.NC + Math.floor((x + W) / MW.CH); let l = roadCh.get(key); if (!l) roadCh.set(key, l = []); l.push([x, z, poly[k + 1][0] - poly[k - 1][0], poly[k + 1][1] - poly[k - 1][1]]); }
    }
  }
  for (const p of pois) { const gx = Math.round(p.x + W), gz = Math.round(p.z + W), r = Math.ceil(p.R + 7); for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) { const cx = gx + u, cz = gz + v; if (cx < 0 || cz < 0 || cx >= GN || cz >= GN) continue; const d = Math.max(0, Math.hypot(cx - W - p.x, cz - W - p.z) - p.R), o = cz * GN + cx; if (d < dP[o]) { dP[o] = d; yP[o] = p.y; } } }
  const gridAt = (arr, x, z) => { const fx = clamp(x + W, 0, GN - 1.001), fz = clamp(z + W, 0, GN - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, o = j * GN + i; return (arr[o] * (1 - u) + arr[o + 1] * u) * (1 - v) + (arr[o + GN] * (1 - u) + arr[o + GN + 1] * u) * v; };
  const dRoad = (x, z) => gridAt(dR, x, z), dPoi = (x, z) => gridAt(dP, x, z);
  const hAt = (x, z) => {
    let h = hNat(x, z);
    const dr = gridAt(dR, x, z); if (dr < RW + 3.4) { h = lerp(h, gridAt(yR, x, z), smooth(RW + 3.4, RW + .4, dr)); if (dr < RW - .15) h -= .07; }
    const dp = gridAt(dP, x, z); if (dp < 5.5) h = lerp(h, gridAt(yP, x, z), smooth(5.5, .5, dp));
    return h;
  };
  // the ground to stand on: the land, or a bridge's deck over it
  const hWalk = (x, z) => { const h = hAt(x, z); return gridAt(dB, x, z) < 2.05 ? Math.max(h, gridAt(yB, x, z)) : h; };
  // ---- what stands at each place
  for (const p of pois) mwDressPoi(p, makeRng(p.seed), hAt);
  const poiCh = new Map();
  for (const p of pois) for (const it of p.items) { const key = Math.floor((it.z + W) / MW.CH) * MW.NC + Math.floor((it.x + W) / MW.CH); let l = poiCh.get(key); if (!l) poiCh.set(key, l = []); l.push(it); }
  // ---- a coarse map for finding a way: 4-unit cells, the step between two cells tried when first asked
  const NN = 160, NS = 4, navH = new Float32Array(NN * NN), navE = new Int8Array(NN * NN * 8);
  for (let j = 0; j < NN; j++) for (let i = 0; i < NN; i++) navH[j * NN + i] = hWalk(-W + (i + .5) * NS, -W + (j + .5) * NS);
  const D8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const walk = (x0, z0, x1, z1) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .5); let hp = hWalk(x0, z0); for (let k = 1; k <= n; k++) { const u = k / n, h = hWalk(lerp(x0, x1, u), lerp(z0, z1, u)); if (h < WL - 1.15 || Math.abs(h - hp) > .62) return false; hp = h; } return true; };
  const navEdge = (i, j, d) => { const o = (j * NN + i) * 8 + d; let e = navE[o]; if (!e) { const ni = i + D8[d][0], nj = j + D8[d][1]; e = (ni < 1 || nj < 1 || ni >= NN - 1 || nj >= NN - 1) ? -1 : walk(-W + (i + .5) * NS, -W + (j + .5) * NS, -W + (ni + .5) * NS, -W + (nj + .5) * NS) ? 1 : -1; navE[o] = e; navE[(nj * NN + ni) * 8 + (d + 4) % 8] = e; } return e > 0; };
  const path = (x0, z0, x1, z1) => {
    const ci = v => clamp(Math.floor((v + W) / NS), 1, NN - 2), s = ci(z0) * NN + ci(x0), g = ci(z1) * NN + ci(x1); if (s === g) return [[x1, z1]];
    const gi = g % NN, gj = Math.floor(g / NN), open = [s], gs = new Map([[s, 0]]), from = new Map(), fs = new Map([[s, 0]]), done = new Set(); let n = 0, best = s, bh = 1e9;
    while (open.length && n++ < 5000) {
      let bi = 0; for (let k = 1; k < open.length; k++) if (fs.get(open[k]) < fs.get(open[bi])) bi = k;
      const c = open[bi]; open[bi] = open[open.length - 1]; open.pop(); if (c === g) { best = g; break; } if (done.has(c)) continue; done.add(c);
      const i = c % NN, j = Math.floor(c / NN), hh = Math.hypot(i - gi, j - gj); if (hh < bh) { bh = hh; best = c; }
      for (let d = 0; d < 8; d++) { if (!navEdge(i, j, d)) continue; const q = (j + D8[d][1]) * NN + i + D8[d][0]; if (done.has(q)) continue; const ng = gs.get(c) + (d & 1 ? 1.414 : 1) * (navH[q] < WL ? (bioAt(-W + (q % NN + .5) * NS, -W + (Math.floor(q / NN) + .5) * NS) === 3 ? 40 : 2.2) : 1); if (ng < (gs.has(q) ? gs.get(q) : 1e9)) { gs.set(q, ng); from.set(q, c); fs.set(q, ng + Math.hypot(q % NN - gi, Math.floor(q / NN) - gj)); open.push(q); } }
    }
    const out = []; for (let c = best; c !== s && c !== undefined; c = from.get(c)) out.push([-W + (c % NN + .5) * NS, -W + (Math.floor(c / NN) + .5) * NS]);
    out.reverse(); if (best === g) out.push([x1, z1]); return out;
  };
  // ---- the map in the corner of the screen
  const map = document.createElement('canvas'); map.width = map.height = NN;
  { const g = map.getContext('2d'), im = g.createImageData(NN, NN), px = im.data, key = [[.42, .44, .5], [.72, .78, .88], [.3, .46, .3], [.4, .26, .24], [.78, .64, .44]], wat = [[.16, .26, .4], [.6, .75, .88], [.14, .26, .16], [1, .42, .08], [.1, .38, .42]];
    for (let j = 0; j < NN; j++) for (let i = 0; i < NN; i++) {
      const x = -W + (i + .5) * NS, z = -W + (j + .5) * NS, h = navH[j * NN + i], b = bioAt(x, z), sl = Math.abs(h - navH[j * NN + Math.min(NN - 1, i + 1)]) + Math.abs(h - navH[Math.min(NN - 1, j + 1) * NN + i]);
      let c = h < WL ? wat[b] : mulC(key[b], clamp(.62 + h * .045 - sl * .09, .3, 1.15)); if ((h >= WL && gridAt(dR, x, z) < 2.4) || gridAt(dB, x, z) < 2.4) c = mixC(c, [.85, .8, .7], .7);
      const o = (j * NN + i) * 4; px[o] = c[0] * 255; px[o + 1] = c[1] * 255; px[o + 2] = c[2] * 255; px[o + 3] = 255;
    }
    g.putImageData(im, 0, 0); }
  return { seed, sd, W, isle, shore, pits, sites, bio2, bioAt, hNat, hAt, hWalk, bridgeCh, fell: new Map(), pois, roads, roadCh, poiCh, dRoad, dPoi, path, walk, map, chunks: new Map(), plans: new Map(), group: new THREE.Group(), shown: [], rivAt: (x, z) => { hNat(x, z); return _riv; } };
}

// what a place is made of, in its own turned frame: Cinderwatch's props ('p:') and the other games' models ('m:')
function mwDressPoi(p, rng, hAt) {
  const cs = Math.cos(p.ry), sn = Math.sin(p.ry), R = p.R;
  const put = (t, lx, lz, o = {}) => { const it = Object.assign({ t, x: p.x + lx * cs + lz * sn, z: p.z - lx * sn + lz * cs, ry: p.ry + (o.a || 0), s: 1, seed: rng.int(1, 1e6) }, o); p.items.push(it); return it; };
  const ring = (n, r, f, a0 = 0) => { for (let k = 0; k < n; k++) { const a = a0 + k / n * TAU; f(Math.cos(a) * r, Math.sin(a) * r, a, k); } };
  const turret = (lx, lz) => p.turrets.push({ x: p.x + lx * cs + lz * sn, z: p.z - lx * sn + lz * cs });
  const spawn = (lx, lz) => p.spawns.push({ x: p.x + lx * cs + lz * sn, z: p.z - lx * sn + lz * cs });
  const pad = (lx, lz) => { p.pads.push({ x: p.x + lx * cs + lz * sn, z: p.z - lx * sn + lz * cs, y: p.y }); put('p:repair', lx, lz); };
  const clutter = (lx, lz) => put('p:stores', lx, lz, { a: rng() * TAU });
  const T = p.type;
  if (T !== 'ruin' && T !== 'shrine' && T !== 'camp') ring(T === 'town' || T === 'airfield' ? 4 : 3, R * .5, (x, z, a) => put('p:lamp', x, z, { a: -a }), rng() * TAU);
  if (T === 'base') {
    pad(0, 0); put('m:hand', -6.5, -5, { s: 7, a: .3 }); put('m:mast', 7, -6, { s: 2.6 }); put('m:fix', 6.5, 5.5, { s: 7.5, a: -HPI });
    ring(7, R - 1.2, (x, z, a, k) => { if (k % 3 !== 1) put('m:sandbags', x, z, { s: 2.6, a: -a + HPI }); }, .4);
    ring(4, R - .6, (x, z, a) => put('p:banner', x, z, { a: -a, col: 1 }), 1.1); clutter(-3, 6); clutter(3.5, -7.5); put('m:jeep', -7, 3.5, { s: 3.2, a: 1 });
    spawn(0, 0); spawn(-4, 2); spawn(4, -2); spawn(2, 5);
  } else if (T === 'town') {
    put('p:well', 0, 0); put('p:statue', 2.6, 2.2); const hs = ['cottage', 'villa', 'h6', 'h9', 'shop', 'cottage', 'villa', 'barn'], n = rng.int(6, 8);
    put('m:church', 0, -R + 4.5, { s: 9.5, a: PI });
    ring(n, R - 4.2, (x, z, a, k) => { if (Math.abs(angDiff(a, -HPI)) < .55) return; const m = hs[(k + p.id) % hs.length]; put('m:' + m, x, z, { s: m === 'cottage' ? 4.6 : m === 'barn' ? 7 : 5.6, a: -a + HPI + rng.range(-.2, .2) }); }, rng() * .5);
    for (let k = 0; k < 4; k++) { const a = rng() * TAU, d = rng.range(4, 7); put('p:fence', Math.cos(a) * d, Math.sin(a) * d, { a: rng() * TAU, len: rng.range(2.5, 4.5) }); }
    put('m:' + rng.pick(['trabant', 'van', 'tractor']), 4.5, -2.5, { s: 3, a: rng() * TAU }); put('p:cart', -4, 2.5, { a: rng() * TAU }); put('p:signpost', 1.2, 5.2); clutter(-2.5, -3.5); put('m:stonewall', -5.5, 5.5, { s: 5, a: .7 });
    ring(3, 5.5, (x, z, a) => put('p:banner', x, z, { a: -a, col: 0 }), .9); spawn(3, 4); spawn(-4, -3);
  } else if (T === 'fort') {
    const q = R - 3;
    for (const [x, z, a] of [[0, -q, 0], [q, 0, HPI], [0, q, 0], [-q, 0, HPI]]) { put('p:wall', x - (a ? 0 : 3.2), z - (a ? 3.2 : 0), { a, len: 5.2, hm: 3 }); if (x || z > 0 || 1) put('p:wall', x + (a ? 0 : 3.6), z + (a ? 3.6 : 0), { a, len: 4.2, hm: 2.6 }); }
    for (const [x, z] of [[-q, -q], [q, -q], [q, q], [-q, q]]) put('p:towerRuin', x, z);
    put('m:tmpl', 0, 0, { s: 6.5 }); turret(-4.5, 4.5); turret(4.5, -4.5); ring(4, 4.6, (x, z, a) => put('p:banner', x, z, { a: -a, col: 0 }), .3); clutter(3.5, 3.5); clutter(-3.5, -3.5); put('p:palisade', 0, q + 2.2, { len: 4 });
    spawn(-2, -5); spawn(2, 5);
  } else if (T === 'depot') {
    pad(0, 5); put('m:silos', -6, -5, { s: 6.5 }); put('m:proc', 5.5, -5.5, { s: 7 }); put('m:silo', -7, 3, { s: 3.6 }); put('m:nuke', 7, 3.5, { s: 4.4 }); put('m:stacks', 0, -8.5, { s: 5 });
    put('m:truck', 2.5, .5, { s: 5.6, a: .6 }); put('m:harv', -2.8, -1, { s: 6, a: 2.2 }); ring(6, R - .8, (x, z, a, k) => { if (k !== 1) put('m:brik', x, z, { s: 2.4, a: -a }); }, .2); turret(-5.5, 8); clutter(4, 7.5); clutter(-3.5, 3.5);
    spawn(3, 3); spawn(-3, 6);
  } else if (T === 'airfield') {
    put('m:hpad', -5, 0, { s: 8.5 }); put('m:hpad', 6, 3, { s: 8.5 }); put('m:chopper', -5, 0, { s: 6.5, a: .5, dy: .1 }); put('m:weap', 1, -9, { s: 10 }); put('m:mast', 10.5, -6, { s: 2.6 });
    put('m:sam', -10.5, -6.5, { s: 4 }); put('m:jeep', 9, -1.5, { s: 3.2, a: 2 }); ring(5, R - 1, (x, z, a) => put('m:barrier', x, z, { s: 2.2, a: -a + HPI }), .9); turret(11, 6.5); pad(6, 3); clutter(-9.5, 6); spawn(0, 4); spawn(-9, 3);
  } else if (T === 'ruin') {
    put('p:towerRuin', 0, 0); for (let k = 0; k < 3; k++) { const a = rng() * TAU, d = rng.range(4.5, 7); put('p:wall', Math.cos(a) * d, Math.sin(a) * d, { a: rng() * TAU, len: rng.range(4, 6.5), hm: rng.range(1.8, 3.2) }); }
    put('p:statue', 4, -3); put('p:graves', -5, 3.5, { a: rng() * TAU }); put('p:ribcage', 5.5, 4.5, { a: rng() * TAU }); put('p:gibbet', -3, -5.5); put('m:brokenwall', 2, 6.5, { s: 5, a: rng() * TAU }); put('m:rubble', -6, -2, { s: 3.5 });
    put('p:bones', 2, 2.5); put('p:cairn', -2, 3); spawn(3, -6); spawn(-4, 6);
  } else if (T === 'camp') {
    put('p:campfire', 0, 0); ring(5, R - 1.4, (x, z, a, k) => { if (k !== 2) put('p:palisade', x, z, { a: -a + HPI, len: 3.6 }); }, rng()); put('p:cart', 2.6, 1.6, { a: rng() * TAU }); clutter(-2.6, 1.8); clutter(1, -3);
    put('p:banner', -1.5, -3.2, { col: 1 }); put('p:signpost', 4.4, -2.4); put('m:hedgehog', -4.5, -3.5, { s: 1.6 }); spawn(0, 3); spawn(-3, -1);
  } else if (T === 'farm') {
    put('m:barn', -4.5, -4, { s: 7.5, a: .2 }); put('m:mill', 5, -4.5, { s: 5.5 }); put('m:cottage', 5, 4.5, { s: 4.8, a: -HPI }); put('m:watertower', -6.5, 5, { s: 2.3 }); put('m:tractor', -.5, 1.5, { s: 3, a: 1.2 });
    for (const [x, z, a, l] of [[0, R - 1.5, 0, 6], [-R + 1.5, 0, HPI, 6], [R - 1.5, 0, HPI, 5], [0, -R + 1, 0, 5]]) put('p:fence', x, z, { a, len: l });
    put('p:well', 1.5, -1.2); put('p:cart', 2, 7, { a: rng() * TAU }); clutter(-2, -6.5); spawn(0, 4); spawn(-3, 0);
  } else if (T === 'shrine') {
    put('m:obli', 0, 0, { s: 2.4, glow: 1 }); ring(5, 3.3, (x, z, a) => put('m:tib', x, z, { s: rng.range(1, 1.9), a: rng() * TAU, glow: 1 }), rng()); ring(4, 5.2, (x, z) => put('p:cairn', x, z), rng());
    put('p:statue', -3.8, -3.8); put('p:bones', 3, 3.5); spawn(0, 5); spawn(-5, 0);
  } else {
    put('m:' + (rng() < .5 ? 'gtwr' : 'atwr'), 0, 0, { s: 2.8 }); ring(6, R - 1.5, (x, z, a, k) => put(k & 1 ? 'm:sandbags' : 'm:hedgehog', x, z, { s: k & 1 ? 2.6 : 1.6, a: -a + HPI }), rng());
    put('m:' + rng.pick(['apc', 'arty', 'mlrs']), 3.8, 2.8, { s: 5.5, a: rng() * TAU }); turret(-4.5, 3.5); clutter(-3, -3.5); put('p:banner', 1.8, -2.2, { col: 0 }); spawn(4, -4); spawn(-5, -1);
  }
}

// how wide and how tall a thing is to walk or shoot into: [radius, height] in units of its size 1 (a model's are read from its bounds)
const MW_COLL = { 'p:tree': [.34, 4], 'p:pine': [.36, 4.4], 'p:willow': [.4, 3.6], 'p:charred': [.3, 3.6], 'p:palm': [.3, 3.6], 'p:rock': [.8, 1.1], 'p:well': [.85, 1.4], 'p:statue': [.75, 2.5], 'p:towerRuin': [1.75, 4.2], 'p:cart': [.9, 1.1], 'p:stores': [.7, .9], 'p:gibbet': [.25, 3], 'p:spire': [.3, 1], 'p:basalt': [.8, 1.5], 'p:cactus': [.3, 1.7], 'p:campfire': [.5, .4], 'p:ribcage': [1.2, 1.2], 'p:crystal': [.4, 1.2], 'p:stump': [.3, .5], 'p:log': [.6, .5] };
const MW_NOCOLL = { 'm:hpad': 1, 'p:repair': 1, 'p:banner': 1, 'p:bones': 1, 'p:cairn': 1, 'p:signpost': 1, 'p:graves': 1, 'p:fence': 1, 'p:tuft': 1, 'p:drift': 1, 'p:reeds': 1, 'p:lily': 1, 'p:shroom': 1, 'p:vent': 1, 'p:jar': 1, 'p:web': 1, 'p:pebble': 1, 'p:lamp': 1 };
const MW_TREE = { 'p:tree': 1, 'p:pine': 1, 'p:willow': 1, 'p:charred': 1, 'p:palm': 1, 'p:cactus': 1 };
// what it takes to bring a thing down (nothing: it cannot be), and how wide a blast it makes when it goes
const MW_HP = { 'p:well': 120, 'p:statue': 110, 'p:towerRuin': 520, 'p:cart': 40, 'p:stores': 30, 'p:gibbet': 30, 'p:ribcage': 60, 'p:stump': 25, 'p:log': 30, 'p:spire': 160, 'p:crystal': 40, 'p:wall': 230, 'p:palisade': 90, 'p:fence': 8, 'p:banner': 8, 'p:signpost': 8, 'p:lamp': 8, 'p:graves': 20, 'p:jar': 8 };
const MW_FIXED = { 'm:rocks': 1, 'm:crag': 1, 'm:hpad': 1, 'm:rubble': 1 }, MW_BOOM = { 'm:silo': 6, 'm:silos': 8, 'm:nuke': 10, 'm:stacks': 5, 'p:stores': 2.5 };
function mwHp(it) {
  const t = it.t; if (MW_TREE[t]) return 40; if (t[0] !== 'm') return MW_HP[t];
  const m = MODELS[t.slice(2)]; if (!m || MW_FIXED[t]) return undefined; const s = it.s || 1; return Math.round(clamp(30 + m.dim[0] * m.dim[1] * m.dim[2] * s * s * s * 2.2, 40, 900));
}
// half its length, half its width and its height, in its own frame
function mwFoot(it) {
  const t = it.t, s = it.s || 1; if (t === 'p:wall' || t === 'p:palisade' || t === 'p:fence') return [it.len / 2, .4, t === 'p:wall' ? (it.hm || 2) * .8 : 1.2];
  if (t[0] === 'm') { const m = MODELS[t.slice(2)]; return m ? [m.dim[0] * s / 2, m.dim[2] * s / 2, m.dim[1] * s] : [.5, .5, 1]; }
  const c = MW_COLL[t]; return c ? [c[0] * s, c[0] * s, c[1] * s] : [.4, .4, 1.5];
}
// what is left where a thing stood: a stump, splinters, or broken stone and iron over its footprint
function mwRuinSoup(it, T, rng) {
  const t = it.t; if (MW_TREE[t]) return PROP.stump(T, rng);
  const [rx, rz, h] = mwFoot(it), metal = t[0] === 'm' && MODEL_METAL.test(t.slice(2)), wood = t === 'p:palisade' || t === 'p:fence' || t === 'p:cart' || t === 'p:stores' || t === 'p:gibbet' || t === 'p:signpost' || t === 'p:banner' || t === 'p:log' || t === 'p:stump';
  const col = () => mulC(metal ? mixC(COL.iron, COL.ironL, rng()) : wood ? mixC(COL.woodD, COL.bark, rng()) : mixC(COL.stoneD, COL.stone, rng()), .5 + .35 * rng()), k = clamp(Math.sqrt(rx * rz) * .55, .5, 1.5);
  const n = clamp(Math.round(rx * rz * 2.6) + 3, 3, 20);
  for (let i = 0; i < n; i++) { const x = rng.range(-rx, rx) * 1.1, z = rng.range(-rz, rz) * 1.1, r = rng.range(.14, .42) * k; if (wood) T.box(r * 3, .08, .1, x, .06, z, col(), { l: L_WOOD, r: [0, rng() * TAU, rng.range(-.2, .2)] }); else T.rock(r, x, r * .3, z, col(), {}); }
  if (!wood && rx * rz > 1.4) {
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + rng(), x = Math.cos(a) * rx * .9, z = Math.sin(a) * rz * .9, hh = rng.range(.25, Math.min(1.3, h * .35)), w = rng.range(.5, 1.2) * k; T.box(w, hh, .3 * k, x, hh / 2, z, col(), { l: metal ? L_METAL : L_MASON, r: [rng.range(-.12, .12), rng() * TAU, rng.range(-.12, .12)] }); }
    for (let i = 0; i < 3; i++) T.box(rng.range(1, 2.2) * k, .12, .14, rng.range(-rx, rx) * .6, .12 + i * .07, rng.range(-rz, rz) * .6, mulC(COL.woodD, .35), { l: L_WOOD, r: [rng.range(-.25, .25), rng() * TAU, 0] });
  }
}
function mwColliders(it, y, out) {
  const t = it.t, s = it.s || 1; if (it.gone) return;
  if (MW_NOCOLL[t]) return;
  if (t === 'p:wall' || t === 'p:palisade') { const n = Math.max(2, Math.round(it.len / .9)), cs = Math.cos(it.ry), sn = Math.sin(it.ry); for (let k = 0; k < n; k++) { const u = (k + .5) / n - .5; out.push({ x: it.x + cs * u * it.len, z: it.z - sn * u * it.len, r: .55, y, h: t === 'p:wall' ? (it.hm || 2) * .8 : 1.5, it }); } return; }
  if (t[0] === 'm') {
    const m = MODELS[t.slice(2)]; if (!m) return; const dx = m.dim[0] * s, dz = m.dim[2] * s, h = m.dim[1] * s, lo = Math.min(dx, dz), hi = Math.max(dx, dz);
    if (hi > lo * 1.7) { const n = Math.round(hi / lo), ax = dx > dz ? it.ry : it.ry + HPI, cs = Math.cos(ax), sn = Math.sin(ax); for (let k = 0; k < n; k++) { const u = ((k + .5) / n - .5) * hi; out.push({ x: it.x + cs * u, z: it.z - sn * u, r: lo * .48, y, h, it }); } }
    else out.push({ x: it.x, z: it.z, r: (lo + hi) * .23, y, h, it, soft: mwHp(it) <= 60 });
    return;
  }
  const c = MW_COLL[t]; if (c) out.push({ x: it.x, z: it.z, r: c[0] * (t === 'p:rock' ? s : Math.max(1, s * .9)), y, h: c[1] * (it.h ? it.h / 4 : s), tree: MW_TREE[t] ? it : null, it, soft: mwHp(it) <= 60 });
}

// what stands in one chunk: the places' own things, then the wild (trees by the land, rocks, tufts, each land's own dressing, wrecks by the road)
function mwPlan(cx, cz) {
  const w = WLD, key = cz * MW.NC + cx; let pl = w.plans.get(key); if (pl) return pl;
  if (w.plans.size > 2600) { for (const [k, v] of w.plans) if (!w.chunks.has(k)) w.plans.delete(k); }
  const CH = MW.CH, x0 = -w.W + cx * CH, z0 = -w.W + cz * CH, rng = makeRng(Math.floor(h2(cx, cz, w.seed) * 4e9) + 1), items = [], coll = [], fires = [], env = [];
  const bi = w.bioAt(x0 + CH / 2, z0 + CH / 2), bio = BIOMES[bi], H = w.hAt, WL = MW.WL;
  pl = { cx, cz, key, x0, z0, bi, items, coll, fires, env }; w.plans.set(key, pl);
  if (cx < 0 || cz < 0 || cx >= MW.NC || cz >= MW.NC) return pl;
  const mine = w.poiCh.get(key); if (mine) for (const it of mine) items.push(it);
  const slope = (x, z) => Math.abs(H(x + .5, z) - H(x - .5, z)) + Math.abs(H(x, z + .5) - H(x, z - .5)), placed = [];
  const free = (x, z, r, o) => {
    if (w.dRoad(x, z) < MW.RW + .5 + r || w.dPoi(x, z) < 1 + r) return false;
    const h = H(x, z); if (!(o && o.wet) && h < WL + .3) return false; if (o && o.wet && (h > WL + o.wet || h < WL - .5)) return false;
    if (!(o && o.steep) && slope(x, z) > (o && o.maxSlope || .36)) return false;
    for (const q of placed) if (dist2(x, z, q[0], q[1]) < (q[2] + r) * (q[2] + r)) return false;
    return true;
  };
  const drop = (t, r, o = {}) => { for (let k = 0; k < 6; k++) { const x = x0 + rng() * CH, z = z0 + rng() * CH; if (!free(x, z, r, o)) continue; placed.push([x, z, r]); const it = Object.assign({ t, x, z, ry: rng() * TAU, s: 1, seed: rng.int(1, 1e6) }, o.it); items.push(it); return it; } return null; };
  const many = (n, f) => { let k = Math.floor(n); if (rng() < n - k) k++; for (let i = 0; i < k; i++) f(); };
  const wood = smooth(w.isle ? .42 : .5, w.isle ? .6 : .68, fbm((x0 + 4) * .028 + w.sd, (z0 + 4) * .028, w.sd + 90, 3));
  { let tot = 0; for (const t of bio.trees) tot += t[1]; many((tot / 20) * (w.isle ? .4 + 5.6 * wood : .25 + 4.2 * wood), () => { let k = rng() * tot, tr = bio.trees[0]; for (const t of bio.trees) { if (k < t[1]) { tr = t; break; } k -= t[1]; } const h = rng.range(tr[2], tr[3]) * 1.25; drop('p:' + tr[0], .6, { it: { h } }); }); }
  many(bio.rocks / 26, () => { const r = rng() < .22 ? rng.range(.6, 1.5) : rng.range(.16, .5); drop(r > .5 ? 'p:rock' : 'p:pebble', r * .8, { steep: true, it: { s: r } }); });
  many(bio.stumps / 22, () => drop('p:stump', .4)); many(.16, () => drop('p:bones', .5)); many(.1, () => drop('p:cairn', .5));
  many(.05, () => drop('m:' + rng.pick(['rocks', 'crag', 'rocks']), 2.2, { steep: true, it: { s: rng.range(3, 5.5) } }));
  if (bi === 0) { many(.14, () => drop('p:log', .9)); many(.03, () => drop('p:graves', 3)); many(.04, () => drop('m:deadtree', .8, { it: { s: rng.range(2, 3.2) } })); many(.02, () => drop('p:ribcage', 2.2)); }
  if (bi === 1) { many(1.5, () => drop('p:drift', .3, { steep: true, it: { s: rng.range(.5, 1.25) } })); many(.2, () => drop('p:crystal', .5, { it: { glow: 1 } })); many(.1, () => drop('p:log', .9)); many(.03, () => drop('m:tib', .8, { it: { s: rng.range(1.2, 2.2), glow: 1 } })); }
  if (bi === 2) { many(2.4, () => drop('p:reeds', .1, { wet: .55 })); many(.8, () => drop('p:lily', .1, { wet: .02 })); many(.7, () => drop('p:shroom', .35, { it: { glow: rng() < .25 ? 1 : 0 } })); many(.22, () => drop('p:log', .9)); }
  if (bi === 3) { many(.45, () => drop('p:basalt', 1)); many(.3, () => drop('p:spire', .8, { steep: true, it: { h: rng.range(2.2, 5) } })); many(.18, () => drop('p:vent', .8)); many(.05, () => drop('m:deadtree', .8, { it: { s: rng.range(2, 3) } })); }
  if (bi === 4) { many(.55, () => drop('p:cactus', .4)); many(.28, () => drop('p:spire', .8, { steep: true, it: { h: rng.range(2.4, 5.4) } })); many(.9, () => drop('p:reeds', .1, { wet: .5 })); many(.5, () => drop('p:palm', .5, { wet: 1.6, it: { h: rng.range(3.6, 5.2) } })); many(.03, () => drop('p:jar', .5)); }
  const rd = w.roadCh.get(key);
  if (rd) {
    const beside = (t, d, o) => { const q = rng.pick(rd), l = Math.hypot(q[2], q[3]) || 1, sgn = rng.sign(), x = q[0] - q[3] / l * sgn * (MW.RW + d), z = q[1] + q[2] / l * sgn * (MW.RW + d); if (w.dRoad(x, z) < MW.RW + d - .3 || w.dPoi(x, z) < 2 || H(x, z) < WL + .3 || slope(x, z) > .45) return; for (const p of placed) if (dist2(x, z, p[0], p[1]) < 2.5) return; placed.push([x, z, 1]); items.push(Object.assign({ t, x, z, ry: Math.atan2(-q[3], q[2]) + (o && o.turn || 0), s: 1, seed: rng.int(1, 1e6) }, o && o.it)); };
    many(.2, () => beside('p:fence', 1, { it: { len: rng.range(2.5, 4.5) } })); many(.1, () => beside('p:palisade', .9, { it: { len: rng.range(2.6, 4) } })); many(.1, () => beside('p:banner', .8, { turn: HPI, it: { col: rng() < .5 ? 0 : 1 } }));
    many(.04, () => beside('p:signpost', .8)); many(.035, () => beside('p:cart', 1.3)); many(.02, () => beside('p:gibbet', 1.3, { turn: HPI }));
    many(.045, () => beside('m:' + rng.pick(['wreck', 'cars', 'tank', 'tank2', 'truck', 'apc', 'trabant', 'van']), 2.6, { turn: rng.range(-.5, .5), it: { s: rng.range(5, 5.8), wreck: 1 } })); many(.03, () => beside('m:pylon', 2.2, { it: { s: 2.4 } }));
    many(.7, () => beside('p:pebble', rng.range(.1, .4), { it: { s: rng.range(.08, .17) } }));
  }
  many(bio.tufts / 22, () => drop('p:tuft', .05, { maxSlope: .5, it: { s: rng.range(.8, 1.5) } }));
  { const f = w.fell.get(key); if (f) for (const i of f) if (items[i]) items[i] = Object.assign({}, items[i], { gone: true }); }
  for (const it of items) {
    if (it.gone) continue; const y = H(it.x, it.z); mwColliders(it, y, coll);
    if (it.t === 'p:vent') fires.push({ x: it.x, y: y + .12, z: it.z, size: .5, layers: 0, smoke: 1.3, embers: 1.1, glow: .55 });
    if (it.t === 'p:campfire') { fires.push({ x: it.x, y: y + .25, z: it.z, size: .8, layers: 2, smoke: .6, embers: 1, glow: 1 }); env.push({ x: it.x, y: y + 1.2, z: it.z, c: 0xff8a3a, I: 40, d: 11, flick: 1 }); }
    if (it.glow && it.t !== 'p:shroom') env.push({ x: it.x, y: y + 1, z: it.z, c: bi === 3 ? 0xff5a1e : it.t === 'm:obli' ? 0xb090ff : 0x7fc8ff, I: 9, d: 8 });
    if (it.t === 'p:lamp') env.push({ x: it.x, y: y + 2.4, z: it.z, c: 0xffb060, I: 34, d: 13, flick: 1 });
    if (it.t === 'p:repair') env.push({ x: it.x, y: y + 1.2, z: it.z, c: 0x60ffb0, I: 14, d: 9 });
  }
  return pl;
}

// one thing as Cinderwatch triangles, at the origin
function mwItemSoup(it, T, rng, bi) {
  const t = it.t.slice(2);
  if (it.t[0] === 'm') { const m = MODELS[t]; if (m) T.merge(m.soup, { s: it.s, tint: it.wreck ? [.42, .36, .32] : it.glow ? null : null }); if (it.glow && m) { for (let i = 3; i < T.S.length; i += 4) T.S[i] = .09; } return; }
  switch (t) {
    case 'tree': PROP.tree(T, rng, it.h); break; case 'pine': PROP.pine(T, rng, it.h); break; case 'willow': PROP.willow(T, rng, it.h); break; case 'charred': PROP.charred(T, rng, it.h); break; case 'palm': PROP.palm(T, rng, it.h); break;
    case 'rock': case 'pebble': T.rock(it.s, 0, it.s * .28, 0, mixC(COL.stoneD, COL.stone, rng()), {}); break;
    case 'stump': PROP.stump(T, rng); break; case 'bones': PROP.bones(T, rng, rng.int(3, 6)); break; case 'cairn': PROP.cairn(T, rng); break; case 'log': PROP.log(T, rng); break; case 'ribcage': PROP.ribcage(T, rng); break;
    case 'drift': PROP.drift(T, rng, it.s, BIOMES[1].coverCol); break; case 'crystal': PROP.crystal(T, rng, COL.ice, .05); break; case 'reeds': PROP.reeds(T, rng); break; case 'lily': PROP.lily(T, rng); break; case 'shroom': PROP.shroom(T, rng); break;
    case 'basalt': PROP.basalt(T, rng); break; case 'spire': PROP.spire(T, rng, it.h, bi === 4 ? MW_STRATA[4] : [COL.stoneD, COL.stone, C(0x5a2a22), COL.stoneD]); break; case 'vent': PROP.vent(T, rng); break; case 'cactus': PROP.cactus(T, rng); break; case 'jar': PROP.jar(T, rng); break;
    case 'tuft': PROP.tuft(T, rng); break; case 'well': PROP.well(T, rng); break; case 'statue': PROP.statue(T, rng); break; case 'towerRuin': PROP.towerRuin(T, rng); break; case 'cart': PROP.cart(T, rng, rng() < .4); break;
    case 'signpost': PROP.signpost(T, rng); break; case 'gibbet': PROP.gibbet(T, rng); break; case 'fence': PROP.fence(T, rng, it.len); break; case 'palisade': PROP.palisade(T, rng, it.len); break; case 'wall': PROP.wallRun(T, rng, it.len, it.hm); break;
    case 'banner': PROP.banner(T, rng, it.col ? COL.clothR : COL.clothB); break;
    case 'graves': { for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { if (rng() < .2) continue; const G2 = new Soup(); PROP.grave(G2, rng); T.merge(G2, { p: [(c - 1.5) * 1.15 + rng.range(-.15, .15), 0, (r - 1) * 1.5 + rng.range(-.15, .15)], ry: rng.range(-.2, .2) }); } const F = new Soup(); PROP.fence(F, rng, 4.6); T.merge(F, { p: [0, 0, -2.5] }); break; }
    case 'stores': PROP.barrel(T, 0, 0, 0, 1.3, rng); if (rng() < .7) PROP.barrel(T, .65, 0, .2, 1.2, rng); PROP.crate(T, -.15, 0, .75, .7, rng, rng()); if (rng() < .5) PROP.crate(T, -.15, .7, .75, .5, rng, rng()); break;
    case 'lamp': T.box(.12, 2.6, .12, 0, 1.3, 0, COL.iron, { l: L_METAL }); T.box(.5, .08, .08, .2, 2.6, 0, COL.iron, { l: L_METAL }); T.box(.22, .3, .22, .42, 2.4, 0, [1, .7, .3], { emis: .8, jit: 0 }); T.box(.3, .06, .3, .42, 2.58, 0, COL.iron, { l: L_METAL }); break;
    case 'campfire': for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; T.rock(.2, Math.cos(a) * .62, .08, Math.sin(a) * .62, mixC(COL.stoneD, COL.stone, rng()), {}); } for (let k = 0; k < 4; k++) { const a = k * 1.6 + .3; T.seg([Math.cos(a) * .5, .05, Math.sin(a) * .5], [-Math.cos(a) * .2, .5, -Math.sin(a) * .2], .07, .06, mulC(COL.bark, .7), { l: L_WOOD, n: 5 }); } T.cyl(.3, .06, 0, .06, 0, COL.ember, { n: 8, emis: .35, jit: 0 }); break;
    case 'repair': T.cyl(2.6, .14, 0, .02, 0, COL.ironL, { n: 16, l: L_METAL, rough: .6 }); T.cyl(2.2, .05, 0, .11, 0, [.12, .5, .3], { n: 16, emis: .12, jit: 0 }); T.cyl(1.9, .06, 0, .12, 0, COL.iron, { n: 16, l: L_METAL }); for (const [bx, bz, bw, bd] of [[0, 0, 1.9, .5], [0, 0, .5, 1.9]]) T.box(bw, .04, bd, bx, .17, bz, [.2, .9, .5], { emis: .2, jit: 0 }); for (let k = 0; k < 4; k++) { const a = k * HPI + .785; T.box(.3, 1.1, .3, Math.cos(a) * 2.5, .55, Math.sin(a) * 2.5, COL.iron, { l: L_METAL }); T.box(.16, .16, .16, Math.cos(a) * 2.5, 1.2, Math.sin(a) * 2.5, [.2, .9, .5], { emis: .5, jit: 0 }); } break;
  }
}

function mwBuild(pl) {
  const w = WLD, CH = MW.CH, CELL = MW.CELL, NV = CH / CELL + 1, x0 = pl.x0, z0 = pl.z0, WL = MW.WL, sd = w.sd, S = new Soup(), WS = new Soup();
  const HG = new Float32Array(NV * NV), TG = new Float32Array(NV * NV), VX = new Float32Array(NV * NV), VY = new Float32Array(NV * NV), VZ = new Float32Array(NV * NV);
  soupRng = makeRng(pl.key * 131 + 5);
  for (let j = 0; j < NV; j++) for (let i = 0; i < NV; i++) {
    let x = x0 + i * CELL, z = z0 + j * CELL; const o = j * NV + i, gi = Math.round((x + w.W) / CELL), gj = Math.round((z + w.W) / CELL);
    TG[o] = w.hAt(x, z); HG[o] = w.hWalk(x, z);
    if (i % (NV - 1) !== 0) x += (h2(gi, gj, sd) - .5) * .26; if (j % (NV - 1) !== 0) z += (h2(gi, gj, sd + 1) - .5) * .26;
    VX[o] = x; VZ[o] = z; VY[o] = (i % (NV - 1) !== 0 || j % (NV - 1) !== 0) ? w.hAt(x, z) : TG[o];
  }
  let wet = false;
  const tcol = (P, ST, bio, x, z, ny, h, bi) => { const m = tcol0(P, ST, bio, x, z, ny, h); if (m[1] === L_ROCK) return m; const q = mwCover(m[0], bi, ny, h2(Math.floor(x * 1.3 + 500), Math.floor(z * 1.3 + 500), sd + 6) * .6 + fbm(x * .3 + sd, z * .3, 3, 2) * .4, m[1] === L_COBBLE ? bio.cover[3] * .7 : 1); return q[1] ? [q[0], m[1], lerp(m[2], bio.coverP[0], q[1]), m[3] * (1 - q[1])] : m; };
  const tcol0 = (P, ST, bio, x, z, ny, h) => {
    const n1 = fbm(x * .3 + sd, z * .3, 3, 2), n2 = h2(Math.floor(x * 2 + 999), Math.floor(z * 2 + 999), sd + 2);
    if (ny < .8) { let c = mixC(P.stoneD, P.stone, n1 * .9 + .1); c = mixC(c, ST[((Math.floor(h / .85) % ST.length) + ST.length) % ST.length], .5); return [mulC(c, .8 + .3 * n2), L_ROCK, .96, 0]; }
    const dr = w.dRoad(x, z);
    if (dr < MW.RW - .1 && h > WL - .2) return [mulC(mixC(P.roadD, P.road, n1), .82 + .3 * n2), L_COBBLE, .9, 0];
    const glow = bio.bankGlow ? smooth(WL + 1.1, WL + .2, h) : 0;
    if (h < WL + .4) return [mixC(mulC(mixC(P.mud, P.earthD, n1), .6 + .25 * n2), [.42, .09, .02], glow * .16), L_DIRT, glow ? .9 : .5, glow * .012];
    let c = mixC(P.earth, P.grass, smooth(.4, .62, n1)); c = mixC(c, P.earthD, Math.max(smooth(2.4, .5, dr - MW.RW) * .55, smooth(1.5, 0, w.dPoi(x, z)) * .5));
    return [mixC(mulC(c, .84 + .3 * n2), [.42, .09, .02], glow * .1), L_DIRT, .97, glow * .007];
  };
  const vtx = o => [VX[o], VY[o], VZ[o]];
  for (let j = 0; j < NV - 1; j++) for (let i = 0; i < NV - 1; i++) {
    const oa = j * NV + i, a = vtx(oa), b = vtx(oa + 1), c = vtx(oa + NV + 1), d = vtx(oa + NV);
    const gi = Math.round((x0 + w.W) / CELL) + i, gj = Math.round((z0 + w.W) / CELL) + j, tris = ((gi + gj) & 1) ? [[a, d, c], [a, c, b]] : [[a, d, b], [b, d, c]];
    for (const t of tris) {
      _sa.set(t[1][0] - t[0][0], t[1][1] - t[0][1], t[1][2] - t[0][2]); _sb.set(t[2][0] - t[0][0], t[2][1] - t[0][1], t[2][2] - t[0][2]); _sn.crossVectors(_sa, _sb).normalize();
      const mx = (t[0][0] + t[1][0] + t[2][0]) / 3, mz = (t[0][2] + t[1][2] + t[2][2]) / 3, my = (t[0][1] + t[1][1] + t[2][1]) / 3, ny = _sn.y, q = w.bio2(mx, mz), qa = q.a, qb = q.b, wa = q.wa;
      let m = tcol(MW_PAL[qa], MW_STRATA[qa], BIOMES[qa], mx, mz, ny, my, qa);
      if (wa < .995) { const m2 = tcol(MW_PAL[qb], MW_STRATA[qb], BIOMES[qb], mx, mz, ny, my, qb); m = [mixC(m2[0], m[0], wa), m[1], m[2], lerp(m2[3], m[3], wa)]; }
      S.tri(t[0], t[1], t[2], m[0], m[1], m[2], { emis: m[3], sway: -1 });
    }
    if (Math.min(TG[oa], TG[oa + 1], TG[oa + NV], TG[oa + NV + 1]) < WL - .02) {
      wet = true; const xa = x0 + i * CELL, za = z0 + j * CELL, fl = .04 + .5 * w.rivAt(xa, za);
      for (const [dx, dz] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) WS.v(xa + dx * CELL, WL, za + dz * CELL, 0, 1, 0, 1, 1, 1, (xa + dx * CELL) * .8, (za + dz * CELL) * .8, 0, .16, fl, 0);
    }
  }
  const hLoc = (x, z) => { const fx = clamp((x - x0) / CELL, 0, NV - 1.001), fz = clamp((z - z0) / CELL, 0, NV - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, o = j * NV + i; return (HG[o] * (1 - u) + HG[o + 1] * u) * (1 - v) + (HG[o + NV] * (1 - u) + HG[o + NV + 1] * u) * v; };
  applyBiomePalette(BIOMES[pl.bi]);
  for (const it of pl.items) {
    const T = new Soup(), t = it.t; if (it.gone) mwRuinSoup(it, T, makeRng(it.seed)); else mwItemSoup(it, T, makeRng(it.seed), pl.bi); if (!T.P.length) continue;
    const inside = it.x >= x0 && it.x <= x0 + CH && it.z >= z0 && it.z <= z0 + CH, y = (t === 'p:lily' ? WL + .012 : inside ? hLoc(it.x, it.z) : w.hAt(it.x, it.z)) + (it.dy || 0) - (t[0] === 'm' ? .06 : 0);
    S.merge(T, { p: [it.x, y, it.z], ry: it.ry, s: it.gone || t[0] === 'm' || t === 'p:rock' || t === 'p:pebble' || t === 'p:drift' ? 1 : it.s, ao: t[0] === 'm' || t === 'p:tuft' || t === 'p:bones' || t === 'p:lily' || t === 'p:repair' ? null : [0, .55, .6] });
  }
  const brg = w.bridgeCh.get(pl.key);
  if (brg) for (const [x, z, ry, y, kind] of brg) {
    const cs = Math.cos(ry), sn = Math.sin(ry), wd = () => mulC(COL.wood, .75 + .35 * soupRng());
    S.box(3.9, .16, 1.04, x, y - .08, z, wd(), { l: L_WOOD, r: [0, ry, 0] });
    for (const sd of [-1, 1]) {
      const px = x + cs * sd * 1.85, pz = z - sn * sd * 1.85;
      S.box(.14, .14, 1.06, px, y + .78, pz, COL.woodD, { l: L_WOOD, r: [0, ry, 0] }); S.box(.2, .26, 1.06, px, y - .2, pz, COL.woodD, { l: L_WOOD, r: [0, ry, 0] });
      if (kind) S.box(.2, 1.0, .2, px, y + .42, pz, COL.woodD, { l: L_WOOD, r: [0, ry, 0] });
      if (kind) { const g = Math.min(w.hAt(px, pz), y - .5) - .6, h = y - .3 - g; S.box(kind === 2 ? .9 : .6, h, kind === 2 ? 1.5 : .8, px - cs * sd * .1, g + h / 2, pz + sn * sd * .1, mixC(COL.stoneD, COL.stone, soupRng()), { l: L_MASON, r: [0, ry, 0] }); if (kind === 2) S.box(.3, .3, .3, px, y + 1.05, pz, COL.ember, { emis: .35, jit: 0 }); }
    }
    if (kind === 1) S.box(4.3, .22, .3, x, y - .28, z, COL.woodD, { l: L_WOOD, r: [0, ry, 0] });
  }
  applyBiomePalette(BIOMES[0]);
  const mesh = new THREE.Mesh(S.build(), MW.matWorld); mesh.castShadow = true; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
  if (wet) { const wm = new THREE.Mesh(WS.build(), MW.matWater); wm.receiveShadow = true; wm.matrixAutoUpdate = false; mesh.add(wm); }
  return { pl, key: pl.key, mesh, HG, NV, x0, z0, cx: x0 + CH / 2, cz: z0 + CH / 2, shown: false, flames: [], used: 0 };
}

// the ground under a point: from the built chunk if there is one (cheap), else worked out
function mwGround(x, z) {
  const w = WLD, CH = MW.CH, c = w.chunks.get(Math.floor((z + w.W) / CH) * MW.NC + Math.floor((x + w.W) / CH));
  if (!c) return w.hWalk(x, z);
  const fx = clamp((x - c.x0) / MW.CELL, 0, c.NV - 1.001), fz = clamp((z - c.z0) / MW.CELL, 0, c.NV - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, o = j * c.NV + i, H = c.HG;
  return (H[o] * (1 - u) + H[o + 1] * u) * (1 - v) + (H[o + c.NV] * (1 - u) + H[o + c.NV + 1] * u) * v;
}
// everything solid within r of a point
const _mwc = [];
function mwNear(x, z, r) {
  const w = WLD, CH = MW.CH, i0 = Math.floor((x - r - 3 + w.W) / CH), i1 = Math.floor((x + r + 3 + w.W) / CH), j0 = Math.floor((z - r - 3 + w.W) / CH), j1 = Math.floor((z + r + 3 + w.W) / CH); _mwc.length = 0;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const pl = mwPlan(i, j); for (const c of pl.coll) if (Math.abs(c.x - x) < r + c.r && Math.abs(c.z - z) < r + c.r) _mwc.push(c); }
  return _mwc;
}
// keep the chunks round the eye built and shown; returns how many are still to build
function mwStream(fx, fz, rad, budget) {
  const w = WLD, CH = MW.CH, ci = Math.floor((fx + w.W) / CH), cj = Math.floor((fz + w.W) / CH), n = Math.ceil(rad / CH) + 1, want = []; w.tick = (w.tick || 0) + 1;
  for (let j = cj - n; j <= cj + n; j++) for (let i = ci - n; i <= ci + n; i++) {
    if (i < 0 || j < 0 || i >= MW.NC || j >= MW.NC) continue;
    const d = Math.hypot(-w.W + (i + .5) * CH - fx, -w.W + (j + .5) * CH - fz); if (d > rad + CH * .75) continue;
    const key = j * MW.NC + i, c = w.chunks.get(key); if (c) { c.used = w.tick; if (c.mesh.frustumCulled === XR.on) c.mesh.traverse(o => { o.frustumCulled = !XR.on; }); if (!c.shown) { c.shown = true; MW.shown[c.key] = 255; MW.uShownT.value.needsUpdate = true; w.group.add(c.mesh); for (const f of c.pl.fires) c.flames.push(addFlame(Object.assign({}, f))); } } else want.push([d, i, j]);
  }
  want.sort((a, b) => a[0] - b[0]); let left = want.length;
  const t0 = performance.now();
  for (const q of want) { if (budget <= 0 || performance.now() - t0 > (XR.on ? 3 : 9) && budget < 900) break; const c = mwBuild(mwPlan(q[1], q[2])); c.mesh.traverse(o => { o.frustumCulled = !XR.on; }); c.mesh.updateMatrixWorld(true); c.used = w.tick; c.shown = true; MW.shown[c.key] = 255; MW.uShownT.value.needsUpdate = true; w.chunks.set(c.key, c); w.group.add(c.mesh); for (const f of c.pl.fires) c.flames.push(addFlame(Object.assign({}, f))); budget--; left--; }   // in a headset at most 3 ms of building a frame, so walking never costs a missed frame (what is not built yet stays the coarse land)
  w.builtR = left > 0 ? Math.max(6, want[want.length - left][0] - CH * .8) : rad;   // how far out from the eye every chunk is built
  if (w.tick % 20 === 0) {
    w.shown.length = 0;
    for (const c of w.chunks.values()) {
      if (c.used === w.tick) { w.shown.push(c); continue; }
      if (c.shown) { c.shown = false; MW.shown[c.key] = 0; MW.uShownT.value.needsUpdate = true; w.group.remove(c.mesh); for (const f of c.flames) removeFlame(f); c.flames.length = 0; }
      if (w.chunks.size > 900 && w.tick - c.used > 600) { c.mesh.traverse(o => { if (o.geometry) o.geometry.dispose(); }); w.chunks.delete(c.key); }
    }
    const src = []; for (const c of w.shown) for (const e of c.pl.env) src.push(e); src.sort((a, b) => dist2(a.x, a.z, fx, fz) - dist2(b.x, b.z, fx, fz)); LT.envSrc = src.slice(0, 3); LT.envK = 1;
  }
  return left;
}

// a tree or a built thing goes down: gone from what is solid and from its chunk (a stump or rubble stays), and, near the eye, seen to fall or sink
const MW_FALLS = [];
function mwFell(key, i, ang) {
  const w = WLD, pl = w.plans.get(key) || mwPlan(key % MW.NC, Math.floor(key / MW.NC)), it = pl.items[i]; if (!it || it.gone || mwHp(it) === undefined) return false; const tree = !!MW_TREE[it.t];
  let f = w.fell.get(key); if (!f) w.fell.set(key, f = []); if (f.length < 64) f.push(i);
  const gone = pl.items[i] = Object.assign({}, it, { gone: true }); pl.coll = pl.coll.filter(c => c.it !== it); pl.env = pl.env.filter(e => e.x !== it.x || e.z !== it.z);
  const c = w.chunks.get(key);
  if (c) { const n = mwBuild(pl); n.used = c.used; n.shown = c.shown; n.flames = c.flames; n.mesh.updateMatrixWorld(true); if (c.shown) { w.group.remove(c.mesh); w.group.add(n.mesh); } c.mesh.traverse(o => { if (o.geometry) o.geometry.dispose(); }); w.chunks.set(key, n); }
  if (dist2(it.x, it.z, G.focus.x, G.focus.z) < G.far * G.far && MW_FALLS.length < 24) {
    const T = new Soup(); applyBiomePalette(BIOMES[pl.bi]); soupRng = makeRng(it.seed); mwItemSoup(it, T, makeRng(it.seed), pl.bi); applyBiomePalette(BIOMES[0]);
    const g = new THREE.Group(), tilt = new THREE.Group(), m = new THREE.Mesh(T.build(), MW.matWorld), y = mwGround(it.x, it.z); m.castShadow = true; m.rotation.y = it.ry - ang; m.scale.setScalar(it.t[0] === 'm' ? 1 : it.s || 1); tilt.add(m); g.add(tilt); g.position.set(it.x, y, it.z); g.rotation.y = ang; w.group.add(g);
    const ft = mwFoot(it), big = Math.sqrt(ft[0] * ft[1]);
    MW_FALLS.push({ g, tilt, m, t: 0, x: it.x, y, z: it.z, ang, h: tree ? it.h || 3 : ft[2], hit: false, sink: !tree, big });
    if (tree) { fxDust(it.x, y, it.z, 4, .8, { speed: 1.6 }); mwSfx('hammer', it.x, it.z, .8, .6); }
    else { const B = MW_BOOM[it.t]; fxExplosion(it.x, y + ft[2] * .4, it.z, B ? B * .32 : clamp(big * .45, .4, 1.6)); for (let k = 0; k < 4 + big * 2; k++) fxDust(it.x + rr(-ft[0], ft[0]), y + rr(0, ft[2] * .5), it.z + rr(-ft[1], ft[1]), 3, .7 + big * .25, { speed: 2 }); fxSparks(it.x, y + ft[2] * .5, it.z, 8, 7, 2.4, 1.4, .5, { size: .08 }); mwSfx(B ? 'explode' : 'crumble', it.x, it.z, clamp(.3 + big * .2, .3, 1), 1.2 - Math.min(.5, big * .1)); FX.shake = Math.min(1, FX.shake + .05 * big); if (big > 1.2) FX.decals.add(mwGround, it.x, it.z, big * 1.5, .03, .03, .035, .7, 60); }
  }
  return true;
}
function mwFalls(dt) {
  for (let i = MW_FALLS.length - 1; i >= 0; i--) {
    const f = MW_FALLS[i]; f.t += dt;
    if (f.sink) { const u = f.t / (.7 + f.big * .25); f.g.position.y = f.y - f.h * u * u; f.tilt.rotation.x = Math.sin(f.t * 31) * .02; if (rnd() < dt * 14) fxSmoke(f.x + rr(-f.big, f.big), f.y + .4, f.z + rr(-f.big, f.big), 0, 1.4, 0, 1.6, .9, 1.4, .16, .15, .14, .5, {}); if (u >= 1) { WLD.group.remove(f.g); f.m.geometry.dispose(); MW_FALLS.splice(i, 1); } continue; }
    f.tilt.rotation.x = Math.min(1.5, 2.6 * f.t * f.t);
    if (!f.hit && f.tilt.rotation.x >= 1.5) { f.hit = true; const dx = Math.sin(f.ang), dz = Math.cos(f.ang); for (let k = 1; k <= 3; k++) fxDust(f.x + dx * f.h * k / 3, f.y, f.z + dz * f.h * k / 3, 3, .9, { speed: 1.8 }); mwSfx('crumble', f.x, f.z, .35, 1.5); FX.shake = Math.min(1, FX.shake + .08); }
    if (f.t > 5) f.g.position.y = f.y - (f.t - 5) * .5;
    if (f.t > 7.5) { WLD.group.remove(f.g); f.m.geometry.dispose(); MW_FALLS.splice(i, 1); }
  }
}
