// EMBERFALL: a level's land built from its map (10-levels.js) with Cinderwatch's own triangles, materials, rock, water, falls, masonry, props and plants: no road, no pads, no keep; it hands the engine the board it expects and the stand its grid
var EMB_ready, EMB_wait;
const TILE = 1.5, GC = 9, GR = 11, EN = 24, ER0 = 7, EK0 = 7, EH = .7, EX0 = -17.75, EZ0 = 18.25;
const EM_BED = { w: 1.15, s: .27, l: .55, i: .6 }, EM_DIP = { w: .14, s: .14, l: .17, i: .09 }, EM_MAT = {};
const emTX = R => EX0 + (R + .5) * TILE, emTZ = K => EZ0 - (K + .5) * TILE;

// deep water that does not take the land's own look (the black holes in a frozen tarn, the pools of a fen): Cinderwatch's water material with a look of its own, `open` in a level's row
function emOpenWater(col) {
  if (!EM_MAT.open) {
    const m = EM_MAT.open = litMaterial('water', { color: new THREE.Color(.012, .02, .03), roughness: .1 }), f = m.onBeforeCompile;
    EM_MAT.openU = { uWat: { value: new THREE.Vector4(0, .25, .8, 0) }, uWatA: { value: new THREE.Vector3() }, uWatB: { value: new THREE.Vector3(.3, .4, .5) } };
    m.onBeforeCompile = sh => { f(sh); Object.assign(sh.uniforms, EM_MAT.openU); };
    m.customProgramCacheKey = () => 'cw-water-open';
  }
  EM_MAT.openU.uWatA.value.fromArray(col);
  return EM_MAT.open;
}

function emBuildBoard(li, seed) {
  const lv = EM_LEVELS[li], base = BIOMES.find(b => b.key === lv.bio), air = lv.air || {};
  const lit = lv.lit || [1.5, 1.35, 1.5];   // these lands have no great beacon and no towers: the sky, the moon and the fill light carry more
  const bio = Object.assign({}, base, air, { name: lv.name, wx: Object.assign({}, base.wx, air.wx), beacon: lv.beacon || .15 });
  bio.hemi = [bio.hemi[0], bio.hemi[1], bio.hemi[2] * lit[0]]; bio.moon = [bio.moon[0], bio.moon[1] * lit[1]]; bio.fill = [bio.fill[0], bio.fill[1] * lit[2]];
  applyBiomePalette(bio);
  const rng = makeRng(seed * 9176 + 11 + li * 977); soupRng = makeRng(seed * 131 + 5 + li);
  const sd = (seed * 53 + li * 7) % 997, key = bio.key, cl = v => clamp(v, 0, EN - 1);
  const land = lv.land.map(r => r.replace(/ /g, '').split('')), z0 = parseInt(lv.zero, 36);
  const LV = lv.high.map((r, R) => Array.from(r.replace(/ /g, ''), (c, K) => land[R][K] === 'q' ? -5 : parseInt(c, 36) - z0));
  for (let R = 0; R < EN; R++) for (let K = 0; K < EN; K++) if (land[R][K] === 's' && (R === 0 || K === 0 || R === EN - 1 || K === EN - 1)) land[R][K] = '.';
  const at = (R, K) => land[cl(R)][cl(K)], lev = (R, K) => LV[cl(R)][cl(K)], N4 = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const wetL = land.map((row, R) => row.map((c, K) => { if (EM_BED[c]) return c; if (c !== 'b') return ''; for (const [dR, dK] of N4) { const n = at(R + dR, K + dK); if (EM_BED[n]) return n; } return 'w'; }));
  const wet = (R, K) => wetL[cl(R)][cl(K)], inPlay = (R, K) => R >= ER0 && R < ER0 + GR && K >= EK0 && K < EK0 + GC;
  const tileOf = (x, z) => [cl(Math.floor((x - EX0) / TILE)), cl(Math.floor((EZ0 - z) / TILE))];
  const fld = (x, z, f, sharp) => {
    const u = (x - EX0) / TILE - .5, v = (EZ0 - z) / TILE - .5, r0 = Math.floor(u), k0 = Math.floor(v); let a = u - r0, b = v - k0;
    if (sharp) { a = smooth(.36, .64, a); b = smooth(.36, .64, b); }
    return lerp(lerp(f(r0, k0), f(r0, k0 + 1), b), lerp(f(r0 + 1, k0), f(r0 + 1, k0 + 1), b), a);
  };
  const fY = (R, K) => lev(R, K) * EH, fWet = (R, K) => wet(R, K) ? 1 : 0, fBed = (R, K) => EM_BED[wet(R, K)] || 0, fRock = (R, K) => at(R, K) === 'r' ? 1 : 0;
  const wlAt = (x, z) => {
    const u = (x - EX0) / TILE - .5, v = (EZ0 - z) / TILE - .5, r0 = Math.floor(u), k0 = Math.floor(v), a = u - r0, b = v - k0; let best = -1, y = null;
    for (let dr = 0; dr < 2; dr++) for (let dk = 0; dk < 2; dk++) { const w = wet(r0 + dr, k0 + dk); if (!w) continue; const wt = (dr ? a : 1 - a) * (dk ? b : 1 - b); if (wt > best) { best = wt; y = lev(r0 + dr, k0 + dk) * EH - EM_DIP[w]; } }
    return y;
  };
  const rockH = key === 'ember' ? 1.5 : key === 'dunes' ? 1.3 : 1.1;
  const hAt = (x, z) => {
    let h = fld(x, z, fY, true); const [R, K] = tileOf(x, z), ch = land[R][K];
    const near = R >= ER0 - 1 && R <= ER0 + GR && K >= EK0 - 1 && K <= EK0 + GC, amp = 'hxpb'.includes(ch) ? 0 : near ? .04 : .2;
    h += (fbm(x * .42 + sd, z * .42, sd + 3, 3) - .5) * 2 * amp + (near || ch === 'q' ? 0 : (fbm(x * .11, z * .11 + sd, sd + 5, 2) - .5) * .5);
    const rk = fld(x, z, fRock); if (rk > .3) h += smooth(.3, .9, rk) * rockH * (.65 + .7 * fbm(x * .8, z * .8, sd + 9, 2));
    const w = fld(x, z, fWet);
    if (w > .42) { const wl = wlAt(x, z), dep = fld(x, z, fBed) / w; h = Math.min(h, wl - Math.max(.06, dep * smooth(.42, .8, w)) + (fbm(x * .9, z * .9, sd + 21, 2) - .5) * .07); }
    return h;
  };

  const chunks = [];
  for (let j = 0; j < NCH; j++) for (let i = 0; i < NCH; i++) chunks.push({ i, j, soup: new Soup(), water: new Soup(), open: new Soup(), fall: new Soup(), cx: -BH + (i + .5) * CHUNK, cz: -BH + (j + .5) * CHUNK, extras: [], kind: 'chunk' });
  const chunkAt = (x, z) => chunks[clamp(Math.floor((z + BH) / CHUNK), 0, NCH - 1) * NCH + clamp(Math.floor((x + BH) / CHUNK), 0, NCH - 1)];
  const NV = Math.round(2 * BH / CELL) + 1, CPC = Math.round(CHUNK / CELL);
  const VX = new Float32Array(NV * NV), VZ = new Float32Array(NV * NV), VY = new Float32Array(NV * NV), HG = new Float32Array(NV * NV);
  for (let j = 0; j < NV; j++) for (let i = 0; i < NV; i++) {
    let x = -BH + i * CELL, z = -BH + j * CELL; const o = j * NV + i;
    HG[o] = hAt(x, z);
    if (i % CPC !== 0) x += (h2(i, j, sd) - .5) * .16; if (j % CPC !== 0) z += (h2(i, j, sd + 1) - .5) * .16;
    VX[o] = x; VZ[o] = z; VY[o] = hAt(x, z);
  }
  const heightAt = (x, z) => {
    const fx = clamp((x + BH) / CELL, 0, NV - 1.001), fz = clamp((z + BH) / CELL, 0, NV - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, o = j * NV + i;
    return (HG[o] * (1 - u) + HG[o + 1] * u) * (1 - v) + (HG[o + NV] * (1 - u) + HG[o + NV + 1] * u) * v;
  };
  const SC = bio.strata.map(h => C(h)), strataCol = k => k === 0 ? mulC(COL.earthD, 1.1) : mulC(SC[((k * 3 + Math.floor(h2(k, 7, sd + 40) * 3)) % SC.length + SC.length) % SC.length], .8 + .35 * h2(k, 3, sd + 41));
  const GLOW = [.42, .09, .02];
  const tcol = (x, y, z, ny) => {
    const n1 = fbm(x * .3 + sd, z * .3, 3, 2), n2 = h2(Math.floor(x * 2 + 99), Math.floor(z * 2 + 99), sd + 2), [R, K] = tileOf(x, z), ch = land[R][K], w = fld(x, z, fWet);
    if (ch === 'q' || y < -2.6) return [mulC(COL.stoneD, .22 + .12 * n1), L_ROCK, 1, .03];
    if (ny < .8 || fld(x, z, fRock) > .55) {
      let c = mixC(strataCol(Math.floor((y + 20) / .44) + 3), mixC(COL.stoneD, COL.stone, n1 * .9 + .1), .5); if (ny > .93 && n1 > .5) c = mixC(c, COL.grassD, .4);
      return [mulC(c, .82 + .32 * n2), L_ROCK, .96, bio.vein && w > .2 ? .02 : 0];
    }
    const glow = bio.bankGlow ? smooth(.0, .5, w) : 0;
    if (w > .28) return [mixC(mulC(mixC(COL.mud, COL.earthD, n1), .6 + .25 * n2), GLOW, glow * .3), L_DIRT, glow ? .9 : .5, glow * .045];
    if (ch === 'd') return [mulC(mixC(COL.road, COL.roadD, smooth(.5, .75, n1) * .6), .95 + .4 * n2), L_COBBLE, .6, bio.cover[0] > .3 ? .012 : 0];
    if (ch === 'h' || ch === 'x' || ch === 'p' || ch === 'g') return [mulC(mixC(COL.stoneD, COL.stoneL, n1), .8 + .3 * n2), L_MASON, .9];
    if (ch === 'a') return [mulC(COL.ash, .7 + .35 * n2), L_DIRT, 1];
    if (ch === 'u') return [mulC(COL.sand, .95 + .3 * n2), L_DIRT, 1];
    if (ch === 'n') return [mulC(COL.snow, .5 + .12 * n2), L_PLAIN, .8];
    let c = mixC(COL.earth, COL.grass, smooth(.4, .62, n1)); if (w > .05) c = mixC(c, COL.earthD, .5);
    return [mixC(mulC(c, .84 + .3 * n2), GLOW, glow * .2), L_DIRT, .97, glow * .022];
  };
  const vtx = o => [VX[o], VY[o], VZ[o]];
  for (let j = 0; j < NV - 1; j++) for (let i = 0; i < NV - 1; i++) {
    const S = chunks[Math.floor(j / CPC) * NCH + Math.floor(i / CPC)].soup, oa = j * NV + i, a = vtx(oa), b = vtx(oa + 1), c = vtx(oa + NV + 1), d = vtx(oa + NV);
    for (const t of ((i + j) & 1) ? [[a, d, c], [a, c, b]] : [[a, d, b], [b, d, c]]) {
      _sa.set(t[1][0] - t[0][0], t[1][1] - t[0][1], t[1][2] - t[0][2]); _sb.set(t[2][0] - t[0][0], t[2][1] - t[0][1], t[2][2] - t[0][2]); _sn.crossVectors(_sa, _sb).normalize();
      const m = tcol((t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3, (t[0][2] + t[1][2] + t[2][2]) / 3, _sn.y);
      S.tri(t[0], t[1], t[2], m[0], m[1], m[2], m[3] ? { emis: m[3] } : undefined);
    }
  }
  // the land's edge: banded rock down to the dark, as Cinderwatch cuts it
  const facing = (S, a, b, c, d, ox, oz, col, layer, rough, o) => {
    _sa.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); _sb.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); _sn.crossVectors(_sa, _sb);
    if (_sn.x * ox + _sn.z * oz + _sn.y * 1e-3 >= 0) S.quad(a, b, c, d, col, layer, rough, o); else S.quad(a, d, c, b, col, layer, rough, o);
  };
  const LVS = []; { let y = 13, i = 0; while (y > -11) { LVS.push(y); y -= .5 + .95 * h2(i++, 9, sd + 47); } LVS.push(-99); }
  const insetBase = (y, k) => y > -.5 ? -(k & 1) * .1 : -(Math.min(1.0, (-.5 - y) * .2) + (k & 1) * .16) + (y < -4.0 ? (-4.0 - y) * .6 : 0);
  const inset = (y, k, t) => insetBase(y, k) + (vnoise(t * .8, k * 3.1, sd + 45) - .5) * .14;
  const wallColumn = (S, ax, az, ay, bx, bz, by, ox, oz, outer, t0, t1) => {
    if (!outer) { if (Math.max(ay, by) > -4.6) facing(S, [ax, ay, az], [ax, -4.6, az], [bx, -4.6, bz], [bx, by, bz], ox, oz, mulC(COL.stoneD, .7), L_ROCK, 1); return; }
    const bot = t => -5.0 - 2.2 * fbm(t * .45, 1.7, sd + 43, 2) - (h2(Math.floor(t * 2), 5, sd + 44) > .8 ? 1.3 : 0), botA = bot(t0), botB = bot(t1);
    let yA = ay, yB = by, inA = 0, inB = 0, lvl = Math.min(ay, by) - .32, j = 0; while (LVS[j] > lvl - .3) j++;
    for (let step = 0; step < 40; step++) {
      const wob = step ? .2 : 0, loA = Math.max(lvl + wob * (vnoise(t0 * 1.3, j, sd + 46) - .5), botA), loB = Math.max(lvl + wob * (vnoise(t1 * 1.3, j, sd + 46) - .5), botB);
      const vk = bio.vein && step > 0 && (j % 6) === 2 ? smooth(.5, .68, vnoise(t0 * .35, j * 1.7, sd + 48)) : 0, vein = vk > .01, col = vein ? mixC(strataCol(j + 3), [.5, .11, .02], vk) : strataCol(step === 0 ? 0 : j + 3);
      const a1 = [ax - ox * inA, yA, az - oz * inA], a2 = [ax - ox * inA, loA, az - oz * inA], b2 = [bx - ox * inB, loB, bz - oz * inB], b1 = [bx - ox * inB, yB, bz - oz * inB];
      const glow = { emis: vein ? .008 + .075 * vk : .03 * smooth(-7.5, -1, (loA + yA) * .5) + .008 };
      if (yA - loA > .01 || yB - loB > .01) facing(S, a1, a2, b2, b1, ox, oz, col, step === 0 ? L_DIRT : L_ROCK, .97, glow);
      if (lvl <= botA && lvl <= botB) break;
      const nl = LVS[j++], nA = inset(nl + .4, j, t0), nB = inset(nl + .4, j, t1), l1 = [ax - ox * nA, loA, az - oz * nA], l2 = [bx - ox * nB, loB, bz - oz * nB];
      S.quad(a2, l1, l2, b2, mulC(col, 1.3), L_ROCK, .97, glow); S.quad(a2, b2, l2, l1, mulC(col, .45), L_ROCK, .97);
      yA = loA; yB = loB; inA = nA; inB = nB; lvl = nl;
    }
  };
  for (const ch of chunks) {
    const S = ch.soup, i0 = ch.i * CPC, j0 = ch.j * CPC;
    for (let k = 0; k < CPC; k++) {
      let o1 = j0 * NV + i0 + k, o2 = o1 + 1; wallColumn(S, VX[o1], VZ[o1], VY[o1], VX[o2], VZ[o2], VY[o2], 0, -1, ch.j === 0, VX[o1], VX[o2]);
      o1 = (j0 + CPC) * NV + i0 + k; o2 = o1 + 1; wallColumn(S, VX[o1], VZ[o1], VY[o1], VX[o2], VZ[o2], VY[o2], 0, 1, ch.j === NCH - 1, VX[o1] + 50, VX[o2] + 50);
      o1 = (j0 + k) * NV + i0; o2 = o1 + NV; wallColumn(S, VX[o1], VZ[o1], VY[o1], VX[o2], VZ[o2], VY[o2], -1, 0, ch.i === 0, VZ[o1] + 100, VZ[o2] + 100);
      o1 = (j0 + k) * NV + i0 + CPC; o2 = o1 + NV; wallColumn(S, VX[o1], VZ[o1], VY[o1], VX[o2], VZ[o2], VY[o2], 1, 0, ch.i === NCH - 1, VZ[o1] + 150, VZ[o2] + 150);
    }
    const inx = (ch.i === 0 ? 2.1 : 0) - (ch.i === NCH - 1 ? 2.1 : 0), inz = (ch.j === 0 ? 2.1 : 0) - (ch.j === NCH - 1 ? 2.1 : 0), edge = inx || inz;
    S.rock(edge ? 2.3 : 3.3, ch.cx + inx, edge ? -6.4 : -4.8, ch.cz + inz, mulC(COL.stoneD, .7), { sq: edge ? .9 : .62, d: 1, jit: .1 });
  }

  // water, lava and ice lie a hand below their banks, each tile's at its own level; where a level drops the sheet runs down as a chute and a fall hangs before it
  const waterV = (S, x, y, z, u, w, flow, rough) => S.v(x, y, z, 0, 1, 0, 1, 1, 1, u, w, 0, rough, flow, 0), still = lv.flow < .1;
  for (let j = 0; j < NV - 1; j++) for (let i = 0; i < NV - 1; i++) {
    const P = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(([a, b]) => [-BH + a * CELL, -BH + b * CELL]), W = P.map(p => fld(p[0], p[1], fWet)), m = Math.max(W[0], W[1], W[2], W[3]);
    if (m <= .42) continue;
    const top = wlAt(P[W.indexOf(m)][0], P[W.indexOf(m)][1]), Y = P.map(p => { const y = wlAt(p[0], p[1]); return y === null ? top : y; }), [R, K] = tileOf(P[W.indexOf(m)][0], P[W.indexOf(m)][1]), ch = wet(R, K) || 'w';
    const cnk = chunks[Math.floor(j / CPC) * NCH + Math.floor(i / CPC)], S = lv.open && ch === 'w' ? cnk.open : cnk.water, slow = still || ch === 's';
    for (const k of [0, 1, 2, 0, 2, 3]) waterV(S, P[k][0], Y[k], P[k][1], P[k][0] * .8, P[k][1] * (slow ? .8 : .5), slow ? .03 : lv.flow, ch === 's' ? .16 : .22);
  }
  const falls = [];
  for (let K = 1; K < EN; K++) for (let R = 0; R < EN; R++) {
    if (!(wet(R, K) && wet(R, K - 1) && LV[R][K] - LV[R][K - 1] >= 2) || (R > 0 && wet(R - 1, K) && wet(R - 1, K - 1) && LV[R - 1][K] - LV[R - 1][K - 1] >= 2)) continue;
    let R1 = R; while (R1 + 1 < EN && wet(R1 + 1, K) && wet(R1 + 1, K - 1) && LV[R1 + 1][K] - LV[R1 + 1][K - 1] >= 2) R1++;
    const xa = emTX(R) - .7, xb = emTX(R1) + .7, ze = EZ0 - K * TILE, yU = LV[R][K] * EH - EM_DIP[wet(R, K)] + .03, yD = LV[R][K - 1] * EH - EM_DIP[wet(R, K - 1)] + .02, S = chunkAt((xa + xb) / 2, ze + .3).fall, NR = 12;
    for (let r = 0; r < NR; r++) {
      const q = [r / NR, (r + 1) / NR].map(v => [ze - .27 + .8 * Math.pow(v, .8), yU - (yU - yD) * Math.pow(v, 1.7), v, 1 + .1 * v]), xm = (xa + xb) / 2, hw = (xb - xa) / 2;
      const V = [[xm - hw * q[0][3], q[0], 0], [xm + hw * q[0][3], q[0], 1], [xm + hw * q[1][3], q[1], 1], [xm - hw * q[1][3], q[1], 0]];
      for (const k of [0, 1, 2, 0, 2, 3]) S.v(V[k][0], V[k][1][1], V[k][1][0], 0, 0, 1, 1, 1, 1, V[k][2], V[k][1][2], 0, 0);
    }
    falls.push({ x: (xa + xb) / 2, z: ze + .5, y: yD, top: yU, w: (xb - xa) / 2 });
    if (key === 'frost') { const T = new Soup(), n = Math.round((xb - xa) * 5); PROP.icicles(T, rng, xb - xa, n, 1.6); for (let k = 0; k < 5; k++) { const h = (yU - yD) * rng.range(.6, 1), x = rng.range(-.45, .45) * (xb - xa); T.cone(rng.range(.12, .2), h, x, -h / 2, rng.range(.1, .3), COL.ice, { n: 6, r: [PI, 0, 0], rough: .14, emis: .02 }); } chunkAt((xa + xb) / 2, ze).soup.merge(T, { p: [(xa + xb) / 2, yU + .05, ze - .2], ao: null }); }
  }
  let fallAt = null;
  { const run = []; for (let R = 0; R < EN; R++) if (wet(R, 0) && wet(R, 0) !== 's') run.push(R);
    if (run.length) {
      const x = (emTX(run[0]) + emTX(run[run.length - 1])) / 2, w = Math.min(1.5, run.length * TILE / 2 - .15), y = lev(run[0], 0) * EH - EM_DIP[wet(run[0], 0)], S = chunkAt(x, BH - .5).soup, rc = () => mulC(mixC(COL.stoneD, COL.stone, rng()), .9), ext = .55;
      S.box(w * 2 + 1.1, .5, ext + .5, x, y - .56, BH + (ext - .5) / 2, rc(), { l: L_ROCK, jit: .04 }); S.rock(w * .6 + .15, x, y - .9, BH + ext * .15, rc(), { sq: .55 });
      for (const s of [-1, 1]) for (const [o, r, dy] of [[ext * .1, .44, .1], [ext * .62, .32, .02]]) S.rock(r, x + s * (w + .34), y + dy, BH + o, rc(), { sq: .72 });
      { const q = [[x - w, BH - .02, -w, 0], [x + w, BH - .02, w, 0], [x + w, BH + ext + .06, w, ext], [x - w, BH + ext + .06, -w, ext]]; for (const k of [0, 3, 2, 0, 2, 1]) waterV(chunkAt(x, BH - .5).water, q[k][0], y, q[k][1], q[k][2], q[k][3] + BH * .5, lv.flow, .24); }
      fallAt = { x, y, z: BH, ox: 0, oz: 1, w, ext, v0: 1.7 };
    } }

  const fires = [], env = [], lamps = [], structs = [];
  const B = {
    seed, index: li, level: lv, lay: { cave: { x: -14.6, z: 0 } }, L: 1, n: 3, px: new Float32Array([-17, -14.5, -12]), pz: new Float32Array(3), py: new Float32Array(3), tx: new Float32Array([1, 1, 1]), tz: new Float32Array(3),
    pads: [], kx: 0, zc: 0, keepY: 0, heightAt, hAt, chunks, structs, fires, glows: [], chunkAt, rng, sd, bio, ponds: [], env, lamps, falls, dRoadAt: () => 99, dStrAt: () => 99, cross: { x: 0, z: 0 }, ci0: 0, wlc: 0, swl: [0], SP: [[0, 0], [0, 1]], fallAt, mirrored: false,
    put(T, x, z, o = {}) { const y = o.y === undefined ? heightAt(x, z) + (o.dy || 0) : o.y; chunkAt(x, z).soup.merge(T, { p: [x, y, z], ry: o.ry || 0, r: o.r, s: o.s, tint: o.tint, ao: o.ao === undefined ? [0, .55, .6] : o.ao }); },
  };
  const drop = (build, x, z, o = {}) => { if (Math.abs(x) > BH - .5 || Math.abs(z) > BH - .5) return; const T = new Soup(); build(T); B.put(T, x, z, Object.assign({ ry: rng() * TAU }, o)); };
  const mc = () => mixC(COL.stoneD, COL.stoneL, rng() * .8 + .1), lamp = (x, y, z, hex, I, range) => { const c = C(hex); if (lamps.length < 12) lamps.push({ x, y, z, r: c[0], g: c[1], b: c[2], I, range, on: 1, alive: true, seed: rng() * 50, spot: false, fl: 1, _spot: 0 }); };

  // what stands on a tile by its letter
  const fl = land.map(r => r.map(() => -99)), isMas = c => c === 'h' || c === 'x';
  const treeOf = { ashen: 'tree', frost: 'pine', fen: 'tree', ember: 'charred', dunes: 'palm' }[key], treeH = { ashen: [3, 4.6], frost: [3.2, 5.6], fen: [2.8, 4.4], ember: [2.6, 4.4], dunes: [3, 4.6] }[key];
  for (let R = 0; R < EN; R++) for (let K = 0; K < EN; K++) {
    const ch = land[R][K], x = emTX(R), z = emTZ(K), yT = LV[R][K] * EH, play = inPlay(R, K), S = chunkAt(x, z).soup;
    const wetBy = N4.some(([a, b]) => wet(R + a, K + b));
    if (wetL[R][K] === 'i' && ch !== 'b') fl[R][K] = yT - EM_DIP.i;
    if (ch === 'h' || ch === 'x') {
      let x0 = -.75, x1 = .75, zA = -.75, zB = .75, lo = LV[R][K]; const rag = ch === 'x', top = rag ? yT + rng.range(1.5, 2.3) : yT + .04;
      N4.forEach(([dR, dK]) => { const c = at(R + dR, K + dK); if (isMas(c) && (rag || c === 'x' || lev(R + dR, K + dK) === LV[R][K])) return; if (dR < 0) x0 -= .27; else if (dR > 0) x1 += .27; else if (dK < 0) zB += .27; else zA -= .27; lo = Math.min(lo, lev(R + dR, K + dK)); });
      const bot = lo * EH - .35, cx = x + (x0 + x1) / 2, cz = z + (zA + zB) / 2, w = x1 - x0, d = zB - zA, n = Math.max(1, Math.round((top - bot) / .5));
      for (let k = 0; k < n; k++) S.box(w - (k & 1 ? .03 : 0), (top - bot) / n, d - (k & 1 ? .03 : 0), cx, bot + (k + .5) * (top - bot) / n, cz, mc(), { l: L_MASON, jit: .04 });
      if (rag) { for (let k = 0; k < 3; k++) S.box(rng.range(.4, .7), rng.range(.25, .6), rng.range(.5, 1.2), x + rng.range(-.4, .4), top + .12, z + rng.range(-.25, .25), mc(), { l: L_MASON }); for (let k = 0; k < 3; k++) S.rock(rng.range(.18, .34), x + rng.range(-1, -.75), yT + .1, z + rng.range(-.7, .7), mc()); }
      else {
        fl[R][K] = top; S.box(w + .08, .09, d + .08, cx, top - .045, cz, mulC(COL.stoneL, .9), { l: L_MASON, jit: .03 });
        N4.forEach(([dR, dK]) => { if (dR > 0 || isMas(at(R + dR, K + dK)) || lev(R + dR, K + dK) > LV[R][K] - 2) return; for (const s of [-.42, .42]) { if (rng() < .22) continue; const hh = rng.range(.32, .46); S.box(dR ? .3 : .46, hh, dR ? .46 : .3, x + (dR ? dR * .86 : s), top + hh / 2, z + (dK ? -dK * .86 : s), mc(), { l: L_MASON }); } });
      }
    } else if (ch === 'p') {
      const h = play ? rng.range(1.5, 2.3) : rng.range(2.4, 3.6), c = mixC(COL.stone, COL.stoneL, rng()), T = new Soup();
      T.box(.78, .22, .78, 0, .11, 0, mc(), { l: L_MASON }); T.cyl(.27, h, 0, .22 + h / 2, 0, c, { n: 10, l: L_MASON, rt: .9 });
      if (rng() < .5) T.box(.7, .2, .7, 0, .32 + h, 0, mc(), { l: L_MASON, r: [rng.range(-.08, .08), rng(), 0] }); else T.cyl(.26, .3, rng.range(.5, .62), .16, rng.range(-.3, .3), c, { n: 10, l: L_MASON, r: [HPI, rng() * 3, 0] });
      B.put(T, x, z, { y: yT, ry: rng() * TAU });
    } else if (ch === 'b') {
      const alongR = !wet(R - 1, K) || !wet(R + 1, K) || at(R - 1, K) === 'b' || at(R + 1, K) === 'b', T = new Soup(), top = .1, bed = EM_BED[wetL[R][K]] + .3;
      fl[R][K] = yT + top;
      if (key === 'frost') {
        for (let k = 0; k < 6; k++) T.box(.235, .07, 1.2 + rng.range(-.06, .06), -.625 + k * .25, top - .035, rng.range(-.03, .03), mulC(COL.wood, .7 + .4 * rng()), { l: L_WOOD });
        for (const s of [-.5, .5]) { T.box(1.5, .1, .1, 0, top - .12, s, COL.woodD, { l: L_WOOD }); for (const e of [-.6, .6]) T.cyl(.07, bed + .5, e, top - bed / 2 + .1, s * 1.16, COL.woodD, { n: 6, l: L_WOOD }); }
      } else {
        const dark = key === 'ember', c = () => dark ? mulC(mixC(COL.stoneD, COL.stone, rng()), .8) : mc(), ly = dark ? L_ROCK : L_MASON;
        T.box(1.52, .2, 1.26, 0, top - .1, 0, dark ? c() : mixC(COL.stone, COL.stoneL, .6), { l: ly }); T.box(.5, bed, 1.0, 0, top - .2 - bed / 2, 0, c(), { l: ly });
        for (const s of [-.6, .6]) for (const e of [-.5, 0, .5]) T.box(.48, dark ? .12 : .2, .16, e, top + (dark ? .06 : .1), s, c(), { l: ly });
      }
      B.put(T, x, z, { y: yT, ry: alongR ? 0 : HPI, ao: null });
    } else if (ch === 'd' && wetBy) {
      N4.forEach(([dR, dK]) => { if (!wet(R + dR, K + dK) || at(R + dR, K + dK) === 'b') return; for (const e of [-.5, 0, .5]) { if (rng() < .15) continue; S.box(dR ? .2 : .4, rng.range(.14, .24), dR ? .4 : .2, x + (dR ? dR * .64 : e), yT + .06, z + (dK ? -dK * .64 : e), mc(), { l: L_MASON, r: [rng.range(-.08, .08), rng.range(-.2, .2), rng.range(-.08, .08)] }); } });
    } else if (ch === 'r') {
      const n = play ? 2 : rng() < .5 ? 1 : 0;
      for (let k = 0; k < n; k++) { const r = rng.range(.34, .6), px = x + rng.range(-.4, .4), pz = z + rng.range(-.4, .4); if (key === 'ember' && rng() < .5) drop(T => PROP.basalt(T, rng), px, pz); else if (key === 'frost' && rng() < .3) drop(T => PROP.crystal(T, rng, COL.ice, .03), px, pz); else drop(T => T.rock(r, 0, r * .25, 0, mixC(COL.stoneD, COL.stone, rng())), px, pz, { ao: [0, r * .6, .6] }); }
    } else if (ch === 'T') {
      const kind = key === 'fen' && rng() < .35 ? 'willow' : key === 'frost' && rng() < .12 ? 'tree' : treeOf, h = rng.range(treeH[0], treeH[1]);
      drop(T => PROP[kind](T, rng, h), x + rng.range(-.4, .4), z + rng.range(-.4, .4));
      if (key === 'frost' && rng() < .5) drop(T => PROP.pine(T, rng, h * rng.range(.5, .8)), x + rng.range(-.6, .6), z + rng.range(-.6, .6));
      if (rng() < .3) drop(T => PROP.stump(T, rng), x + rng.range(-.6, .6), z + rng.range(-.6, .6));
    } else if (ch === 'f') {
      const back = () => [x - rng.range(.25, .6), z - rng.range(.25, .6)], ring = (r0 = .38, r1 = .64) => { const a = rng() * TAU, d = rng.range(r0, r1); return [x + Math.cos(a) * d, z + Math.sin(a) * d]; };
      if (key === 'fen' || wetBy) { for (let k = 0; k < 6; k++) { const p = ring(); drop(T => PROP.reeds(T, rng), p[0], p[1], { ao: null }); } if (key === 'fen') for (let k = 0; k < 2; k++) { const p = ring(.5, .68); drop(T => PROP.shroom(T, rng), p[0], p[1], { ao: null, s: 1.3 }); } }
      else if (key === 'frost') { for (let k = 0; k < 2; k++) { const p = back(), h = rng.range(1.9, 2.5); drop(T => PROP.pine(T, rng, h), p[0] + k * .5, p[1] + (1 - k) * .5); } drop(T => PROP.drift(T, rng, .5, bio.coverCol), x + .4, z + .4, { ao: null }); }
      else { const p = back(), h = rng.range(2.2, 2.9); drop(T => PROP[treeOf](T, rng, h), p[0], p[1]); const q = ring(.5, .66); drop(T => PROP.log(T, rng), q[0], q[1], { s: .6 }); }
      for (let k = 0; k < 4; k++) { const p = ring(.2, .7); drop(T => PROP.tuft(T, rng), p[0], p[1], { ao: null, s: rng.range(1, 1.6) }); }
    } else if (ch === 'v') {
      drop(T => PROP.vent(T, rng), x, z); fires.push({ x, y: yT + .12, z, size: .5, fx: { layers: 0, smoke: 1.5, embers: 1.1, glow: .55 } });
    } else if (ch === 'a' || ch === 'n' || ch === 'u') {
      const col = ch === 'a' ? mulC(COL.ash, .8) : ch === 'u' ? mulC(COL.sand, 1.05) : bio.coverCol;
      for (let k = 0; k < (ch === 'n' ? 3 : 2); k++) { const r = rng.range(.45, .7); drop(T => PROP.drift(T, rng, r, col), x + rng.range(-.35, .35), z + rng.range(-.35, .35), { ao: null }); }
    } else if (ch === 'g') {
      for (let k = 0; k < 7; k++) { const s = rng.range(.2, .42); S.box(s * 1.4, s * .7, s, x + rng.range(-.6, .6), yT + s * .2, z + rng.range(-.6, .6), mc(), { l: L_MASON, r: [rng.range(-.4, .4), rng() * 3, rng.range(-.4, .4)] }); }
      for (let k = 0; k < 4; k++) S.rock(rng.range(.1, .2), x + rng.range(-.6, .6), yT + .05, z + rng.range(-.6, .6), mc());
    } else if (ch === 'w' && key === 'frost') {
      const wy = yT - EM_DIP.w, ice = () => ({ sq: .5, rough: .2, emis: .014, l: L_PLAIN });
      N4.forEach(([dR, dK]) => { if (wet(R + dR, K + dK) !== 'i') return; for (let k = 0; k < 3; k++) { const e = rng.range(-.7, .7); S.rock(rng.range(.13, .26), x + (dR ? dR * .66 : e), wy + .06, z + (dK ? -dK * .66 : e), COL.ice, ice()); } });
      for (let k = 0; k < 2; k++) S.cyl(rng.range(.16, .3), .06, x + rng.range(-.4, .4), wy + .01, z + rng.range(-.4, .4), mulC(COL.ice, .9), { n: 6, rough: .25, emis: .01, r: [0, rng() * 3, 0] });
    } else if (ch === 's' && (key === 'fen' || key === 'ashen') && !play) {
      const wy = yT - EM_DIP.s;
      if (wetBy && N4.some(([a, b]) => !wet(R + a, K + b)) && rng() < .55) drop(T => PROP.reeds(T, rng), x + rng.range(-.5, .5), z + rng.range(-.5, .5), { ao: null });
      if (key === 'fen' && rng() < .3) drop(T => PROP.lily(T, rng), x + rng.range(-.4, .4), z + rng.range(-.4, .4), { y: wy + .012, ao: null });
    }
  }
  for (let k = 0, n = Math.round(bio.tufts * 1.3); k < n; k++) {
    const x = rng.range(-BH + .8, BH - .8), z = rng.range(-BH + .8, BH - .8), [R, K] = tileOf(x, z);
    if (!'.fTn'.includes(land[R][K]) || fld(x, z, fWet) > .3 || Math.abs(heightAt(x + .3, z) - heightAt(x - .3, z)) + Math.abs(heightAt(x, z + .3) - heightAt(x, z - .3)) > .3) continue;
    drop(T => PROP.tuft(T, rng), x, z, { ao: null, s: rng.range(.8, 1.5) });
  }
  for (let k = 0; k < bio.rocks; k++) {
    const x = rng.range(-BH + .8, BH - .8), z = rng.range(-BH + .8, BH - .8), [R, K] = tileOf(x, z), play = inPlay(R, K);
    if (!'.adunT'.includes(land[R][K]) || fld(x, z, fWet) > .3) continue;
    const r = play || rng() > .2 ? rng.range(.07, .2) : rng.range(.4, .9); drop(T => T.rock(r, 0, r * .28, 0, mixC(COL.stoneD, COL.stone, rng())), x, z, { ao: [0, r * .6, .6] });
  }

  // what the level's row names: the watchfire, lights, ruins and the camp
  const at2 = (R, K) => [EX0 + (R + .5) * TILE, EZ0 - (K + .5) * TILE], flY = (x, z) => { const [R, K] = tileOf(x, z); return Math.max(heightAt(x, z), fl[R][K]); };
  { const [x, z] = at2(lv.fire[0], lv.fire[1]), y = flY(x, z), T = new Soup();
    for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; T.rock(rng.range(.14, .2), Math.cos(a) * .52, .06, Math.sin(a) * .52, mc(), { sq: .8 }); }
    for (let k = 0; k < 5; k++) { const a = k * 1.3; T.seg([Math.cos(a) * .42, .05, Math.sin(a) * .42], [-Math.cos(a) * .1, .5, -Math.sin(a) * .1], .07, .05, mulC(COL.bark, .8), { l: L_WOOD, n: 5, emis: .04 }); }
    T.cyl(.4, .05, 0, .04, 0, COL.ember, { n: 8, emis: .4, jit: 0 });
    B.put(T, x, z, { y, ao: null }); fires.push({ x, y: y + .3, z, size: 1.05, fx: { layers: 2, embers: 1.6, glow: 1, smoke: 1.2 } }); B.beacon = { x, y: y + .9, z }; B.gate = { x, y, z }; }
  const SIMPLE = { ruin: (T) => PROP.towerRuin(T, rng), statue: T => PROP.statue(T, rng), well: T => PROP.well(T, rng), ribs: T => PROP.ribcage(T, rng), gibbet: T => PROP.gibbet(T, rng), sign: T => PROP.signpost(T, rng), cairn: T => PROP.cairn(T, rng), log: T => PROP.log(T, rng), basalt: T => PROP.basalt(T, rng), cactus: T => PROP.cactus(T, rng), vent: T => PROP.vent(T, rng), crystal: T => PROP.crystal(T, rng, COL.ice, .03) };
  for (const p of lv.props) {
    const kind = p[0], [x, z] = at2(p[1], p[2]), y = flY(x, z), a = p[3], b = p[4], c = p[5];
    if (SIMPLE[kind]) { drop(SIMPLE[kind], x, z, { y, ry: a === undefined ? rng() * TAU : a }); if (kind === 'vent') fires.push({ x, y: y + .12, z, size: .5, fx: { layers: 0, smoke: 1.3, embers: 1.1, glow: .55 } }); }
    else if (kind === 'graves') { const cs = Math.cos(a), sn = Math.sin(a); for (let r = 0; r < 3; r++) for (let q = 0; q < 4; q++) { if (rng() < .2) continue; const lx = (q - 1.5) * 1.15 + rng.range(-.15, .15), lz = (r - 1) * 1.4 + rng.range(-.15, .15); drop(T => PROP.grave(T, rng), x + lx * cs + lz * sn, z - lx * sn + lz * cs, { ry: a + rng.range(-.2, .2) }); } }
    else if (kind === 'fence') drop(T => PROP.fence(T, rng, a), x, z, { y, ry: b });
    else if (kind === 'palisade') drop(T => PROP.palisade(T, rng, a), x, z, { y, ry: b });
    else if (kind === 'wall') drop(T => PROP.wallRun(T, rng, a, b), x, z, { y, ry: c });
    else if (kind === 'cart') drop(T => PROP.cart(T, rng, rng() < .4), x, z, { y, ry: a });
    else if (kind === 'banner') drop(T => PROP.banner(T, rng, b === 'r' ? COL.clothR : COL.clothB, 2.6), x, z, { y, ry: a, ao: null });
    else if (kind === 'camp') drop(T => { PROP.barrel(T, 0, 0, 0, 1, rng); PROP.barrel(T, .5, 0, .15, .9, rng); PROP.crate(T, -.1, 0, .6, .5, rng, rng()); PROP.crate(T, -.12, .5, .6, .38, rng, rng()); PROP.crate(T, .7, 0, -.5, .45, rng, rng()); }, x, z, { y });
    else if (kind === 'jars') drop(T => { PROP.jar(T, rng); const J = new Soup(); PROP.jar(J, rng); T.merge(J, { p: [.42, 0, .1] }); const J2 = new Soup(); PROP.jar(J2, rng); T.merge(J2, { p: [.15, 0, .45], r: [1.3, rng() * 3, 0] }); }, x, z, { y });
    else if (kind === 'spire') drop(T => PROP.spire(T, rng, a, key === 'dunes' ? SC : [COL.stoneD, COL.stone, C(0x5a2a22), COL.stoneD]), x, z);
    else if (kind === 'palm' || kind === 'willow' || kind === 'pine' || kind === 'tree' || kind === 'charred') drop(T => PROP[kind](T, rng, a), x, z);
    else if (kind === 'pier') drop(T => { T.box(.62, a, .62, 0, a / 2, 0, mixC(COL.stone, COL.stoneL, .4), { l: L_MASON, jit: .03 }); for (let k = 0; k < 3; k++) T.box(.66, .16, .66, 0, .5 + k * (a - .7) / 2.2, 0, mc(), { l: L_MASON }); T.box(.76, .16, .76, 0, a + .05, 0, COL.stoneL, { l: L_MASON }); for (let k = 0; k < 2; k++) T.box(rng.range(.2, .34), rng.range(.2, .4), rng.range(.2, .34), rng.range(-.16, .16), a + .28, rng.range(-.16, .16), mc(), { l: L_MASON }); }, x, z, { y: heightAt(x, z) - .1, ry: 0, ao: [0, 1.2, .7] });
    else if (kind === 'brazier') {
      drop(T => { T.cyl(.2, .5, 0, .25, 0, mc(), { n: 8, l: L_MASON, rt: .8 }); T.cyl(.2, .2, 0, .62, 0, COL.iron, { n: 8, l: L_METAL, rt: 1.6, rough: .7 }); for (let k = 0; k < 3; k++) { const q = k * 2.1; T.seg([Math.cos(q) * .16, .5, Math.sin(q) * .16], [Math.cos(q) * .3, .04, Math.sin(q) * .3], .03, .03, COL.iron, { l: L_METAL, n: 4 }); } T.cyl(.25, .04, 0, .72, 0, COL.ember, { n: 8, emis: .5, jit: 0 }); }, x, z, { y, ao: null });
      fires.push({ x, y: y + .78, z, size: .5, fx: { embers: .7, glow: .9 } }); lamp(x, y + 1.3, z, 0xff9646, 52, 9);
    } else if (kind === 'lantern') {
      const col = C(a);
      drop(T => { T.box(.09, 1.6, .09, 0, .8, 0, COL.woodD, { l: L_WOOD, r: [0, 0, .05] }); T.seg([0, 1.5, 0], [.34, 1.62, 0], .03, .03, COL.woodD, { l: L_WOOD, n: 4 }); T.box(.16, .2, .16, .34, 1.4, 0, COL.iron, { l: L_METAL }); T.box(.11, .13, .11, .34, 1.4, 0, mulC(col, .9), { emis: .5, jit: 0 }); }, x, z, { y, ry: 0, ao: null });
      const px = x, pz = z; fires.push({ x: px + .34 * Math.cos(0), y: y + 1.36, z: pz, size: .3, fx: { r: col[0] * 1.2, g: col[1] * 1.2, b: col[2] * 1.2, embers: .15, glow: 1.6 } }); lamp(px, y + 1.5, pz, a, 40, 8.5);
    } else if (kind === 'glow') env.push({ x, y: y + a, z, c: b, I: c, d: p[6], flick: key === 'ember' ? 1 : 0 });
  }
  if (lv.cave !== undefined) { B.zc = emTZ(lv.cave); B.py.fill(LV[1][lv.cave] * EH); B.pz.fill(B.zc); buildCave(B); }
  else B.cave = { x: -14.5, y: 0, z: 0, s: .6 };

  // the stand's grid: the nine by eleven at the middle, its ground and levels for the rules, where a unit's feet are on each tile
  { const tiles = [], high = [], y = new Float32Array(GC * GR); let lo = 99, sum = 0;
    for (let r = 0; r < GR; r++) for (let c = 0; c < GC; c++) lo = Math.min(lo, LV[ER0 + r][EK0 + c]);
    for (let r = 0; r < GR; r++) { tiles.push(land[ER0 + r].slice(EK0, EK0 + GC).join('')); high.push(LV[ER0 + r].slice(EK0, EK0 + GC).map(v => clamp(v - lo, 0, 9)).join('')); }
    for (let r = 0; r < GR; r++) for (let c = 0; c < GC; c++) { const R = ER0 + r, K = EK0 + c; y[r * GC + c] = Math.max(heightAt(emTX(R), emTZ(K)), fl[R][K]); sum += LV[R][K] * EH; }
    B.grid = { O: [emTX(ER0), emTZ(EK0)], Rv: [TILE, 0], Cv: [0, -TILE], tiles, high, y, cx: emTX(ER0 + (GR - 1) / 2), cz: emTZ(EK0 + (GC - 1) / 2), cy: sum / (GC * GR) }; }
  B.floorAt = flY;
  B.surfAt = (x, z) => { const [R, K] = tileOf(x, z), w = wetL[R][K], f = flY(x, z); return w && land[R][K] !== 'b' ? Math.max(f, LV[R][K] * EH - EM_DIP[w]) : f; };
  for (const ch of chunks) { if (ch.open.verts) ch.extras.push({ soup: ch.open, mat: emOpenWater(lv.open) }); if (ch.fall.verts) ch.extras.push({ soup: ch.fall, mat: MAT.fall, order: 2 }); }
  finalizeBoard(B);
  return B;
}

function emPos(g, c, r, out) { out = out || {}; out.x = g.O[0] + c * g.Cv[0] + r * g.Rv[0]; out.z = g.O[1] + c * g.Cv[1] + r * g.Rv[1]; return out; }
function emCell(g, x, z, out) { const dx = x - g.O[0], dz = z - g.O[1]; out.c = (dx * g.Cv[0] + dz * g.Cv[1]) / (TILE * TILE); out.r = (dx * g.Rv[0] + dz * g.Rv[1]) / (TILE * TILE); return out; }
function emYaw(g, dc, dr) { return Math.atan2(dc * g.Cv[0] + dr * g.Rv[0], dc * g.Cv[1] + dr * g.Rv[1]); }
