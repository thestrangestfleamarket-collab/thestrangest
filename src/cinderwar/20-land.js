// CINDERWAR: the land as numbers, no drawing: an island in a sea, heights, the tarn and its two rivers, falls, lakes, pits, forest, mines, roads, and the grid units walk on. The same on both sides of the middle (a half turn), so neither keep is better placed
const K_OPEN = 0, K_CLIFF = 1, K_WATER = 2, K_FOREST = 3, K_PIT = 4, K_ROAD = 5, K_FORD = 6, K_MINE = 7, K_EDGE = 8, K_RUIN = 9;
function distField(pts, res) {
  const H = WAR.HALF, G = Math.round(2 * H / res) + 1, d = new Float32Array(G * G), idx = new Uint16Array(G * G), n = pts.length;
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    const x = -H + i * res, z = -H + j * res; let b = 1e9, bi = 0;
    for (let k = 0; k < n; k++) { const dx = pts[k][0] - x, dz = pts[k][1] - z, q = dx * dx + dz * dz; if (q < b) { b = q; bi = k; } }
    d[j * G + i] = Math.sqrt(b); idx[j * G + i] = bi;
  }
  return {
    at(x, z) { const fx = clamp((x + H) / res, 0, G - 1.001), fz = clamp((z + H) / res, 0, G - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, o = j * G + i; return (d[o] * (1 - u) + d[o + 1] * u) * (1 - v) + (d[o + G] * (1 - u) + d[o + G + 1] * u) * v; },
    i(x, z) { return idx[clamp(Math.round((z + H) / res), 0, G - 1) * G + clamp(Math.round((x + H) / res), 0, G - 1)]; },
  };
}
function meander(a, b, amp, sd, step) {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), n = Math.max(2, Math.round(len / step)), px = -dz / len, pz = dx / len, out = [];
  for (let k = 0; k <= n; k++) { const t = k / n, o = (fbm(t * 3.3 + sd, sd * .37, 5, 3) - .5) * 2 * amp * Math.pow(Math.sin(PI * t), .7); out.push([a[0] + dx * t + px * o, a[1] + dz * t + pz * o]); }
  return out;
}

const SEA = -2.2, B0 = 28;
function makeLand(seed, bio) {
  const H = WAR.HALF, N = WAR.N, sd = (seed * 53) % 997, rng = makeRng(seed * 7919 + 13);
  const sym = (x, z, f, s, o = 3) => .5 * (fbm(x * f + 11.3, z * f + 5.7, sd + s, o) + fbm(-x * f + 11.3, -z * f + 5.7, sd + s, o));
  const bases = [{ x: B0, z: B0 }, { x: -B0, z: -B0 }];
  const dBase = (x, z) => Math.min(Math.hypot(x - B0, z - B0), Math.hypot(x + B0, z + B0));
  const coast = (x, z) => H - Math.pow(Math.pow(x, 8) + Math.pow(z, 8), .125) + (sym(x, z, .08, 9, 2) - .5) * 5;
  const both = list => list.concat(list.map(p => Object.assign({}, p, { x: -p.x, z: -p.z })));

  const ex = -H - 2, ez = rng.range(22, 36), rA = meander([-3.2, 3.2], [ex, ez], rng.range(5, 8), sd * .13 + 1, .5);
  const RP = rA.concat(rA.map(p => [-p[0], -p[1]])), nA = rA.length;
  const fordI = [Math.round(nA * rng.range(.3, .4)), Math.round(nA * rng.range(.66, .76))];
  const fords = both(fordI.map(i => ({ x: rA[i][0], z: rA[i][1] })));
  const roads = [];
  for (const i of fordI) { const f = rA[i], a = meander([B0, B0], f, 5, sd * .21 + i, 1), b = meander(f, [-B0, -B0], 5, sd * .21 - i, 1), r = a.concat(b.slice(1)); roads.push(r, r.map(p => [-p[0], -p[1]])); }
  const roadPts = [].concat(...roads), dfRoad = distField(roadPts, 1), dfR = distField(RP, .5);
  const fordD = (x, z) => { let b = 1e9; for (const f of fords) b = Math.min(b, Math.hypot(x - f.x, z - f.z)); return b; };

  const hRaw = (x, z) => {
    let h = (sym(x, z, .045, 1) - .5) * 3.4 + (sym(x, z, .14, 2, 2) - .5) * .7;
    const db = dBase(x, z);
    const rk = smooth(5.5, 2, dfRoad.at(x, z)), rc = Math.hypot(x, z) * (.85 + .3 * sym(x, z, .12, 8, 2));
    let v = clamp((sym(x, z, .03, 3) - .5) * 26, 0, 3) * smooth(11, 20, db) * (1 - .72 * rk);
    const f = Math.floor(v), fr = v - f, ramp = Math.max(rk, smooth(.6, .66, sym(x, z, .09, 4, 2)));
    h += (f + lerp(smooth(.4, .6, fr), fr, ramp)) * 1.9 + 1.4 * smooth(17, 8, rc) + 2.3 * smooth(9.4, 8.8, rc);
    return lerp(h, .5, smooth(12.5, 8, db));
  };

  const mines = [], minesOk = (x, z, r) => mines.every(m => Math.hypot(x - m.x, z - m.z) > r && Math.hypot(x + m.x, z + m.z) > r);
  const flatAt = (x, z, r) => { const h0 = hRaw(x, z); for (let a = 0; a < 8; a++) if (Math.abs(hRaw(x + Math.cos(a * .785) * r, z + Math.sin(a * .785) * r) - h0) > .8) return false; return true; };
  { const a0 = Math.atan2(-B0, -B0); for (const [da, d, g] of [[.62, 9.5, 4000], [-.62, 10.5, 4000]]) mines.push({ x: B0 + Math.cos(a0 + da) * d, z: B0 + Math.sin(a0 + da) * d, gold: g }); }
  for (let t = 0, want = 3; t < 600 && want > 0; t++) {
    const x = rng.range(-H + 6, H - 6), z = rng.range(-H + 6, H - 6);
    if (coast(x, z) < 14 || x + z < 4 || dBase(x, z) < 24 || dfR.at(x, z) < 6 || Math.hypot(x, z) < 12 || !minesOk(x, z, 15) || !flatAt(x, z, 3)) continue;
    mines.push({ x, z, gold: 5000 }); want--;
  }
  const allMines = both(mines).map((m, i) => ({ id: i, x: m.x, z: m.z, gold: m.gold, max: m.gold, y: 0 }));
  for (const m of allMines) m.h0 = hRaw(m.x, m.z);

  const lakes = [{ x: 0, z: 0, r: 4.6, y: hRaw(0, 0) - .35 }], pits = [];
  const clear = (x, z, r) => dBase(x, z) > 15 + r && dfR.at(x, z) > 4.5 + r && dfRoad.at(x, z) > 2 + r && Math.hypot(x, z) > 11 + r && allMines.every(m => Math.hypot(x - m.x, z - m.z) > 5 + r) && lakes.every(q => Math.hypot(x - q.x, z - q.z) > q.r + r + 4 && Math.hypot(x + q.x, z + q.z) > q.r + r + 4) && pits.every(q => Math.hypot(x - q.x, z - q.z) > q.r + r + 4 && Math.hypot(x + q.x, z + q.z) > q.r + r + 4);
  for (let t = 0, want = 2; t < 500 && want > 0; t++) { const r = rng.range(2.6, 4), x = rng.range(-H + 7, H - 7), z = rng.range(-H + 7, H - 7); if (x + z < 2 || coast(x, z) < 11 + r || !clear(x, z, r)) continue; let y = 1e9; for (let a = 0; a < 12; a++) y = Math.min(y, hRaw(x + Math.cos(a * .52) * (r + 1.4), z + Math.sin(a * .52) * (r + 1.4))); lakes.push({ x, z, r, y: y - .3 }); lakes.push({ x: -x, z: -z, r, y: y - .3 }); want--; }
  for (let t = 0, want = 2; t < 2500 && want > 0; t++) { const r = rng.range(2.6, 4.2), x = rng.range(-H + 8, H - 8), z = rng.range(-H + 8, H - 8); if (x + z < 2 || coast(x, z) < 10 + r || !clear(x, z, r)) continue; pits.push({ x, z, r }); pits.push({ x: -x, z: -z, r }); want--; }
  const lakeD = (q, x, z) => Math.hypot(x - q.x, z - q.z) * (.84 + .32 * sym(x, z, .5, 60, 1));
  const pitD = (q, x, z) => Math.hypot(x - q.x, z - q.z) * (.82 + .36 * sym(x, z, .45, 61, 1));

  const WL = new Float32Array(RP.length);
  for (let s = 0; s < 2; s++) { let w = lakes[0].y; for (let k = 0; k < nA; k++) { const i = s * nA + k, p = RP[i]; w = Math.max(SEA, Math.min(w, lerp(hRaw(p[0], p[1]), SEA - 1.7, smooth(12, 1, coast(p[0], p[1]))) - .3)); WL[i] = w; } }
  const falls = [];
  for (let s = 0; s < 2; s++) {
    for (let k = 3; k < nA - 1; k++) {
      const i = s * nA + k, p = RP[i], q = RP[i + 1];
      if (WL[i] <= SEA + .01 || Math.abs(q[0]) > H - .3 || Math.abs(q[1]) > H - .3) break;
      const d = WL[i] - WL[i + 1]; if (d > .45) { let j = i + 1; while (j < s * nA + nA - 1 && j < i + 9 && WL[j] - WL[j + 1] > .1) j++; if (WL[i] - WL[j] < 1.1) continue; for (let m = i + 1; m < j; m++) WL[m] = WL[j]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; falls.push({ x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2, y: WL[i], drop: WL[i] - WL[j], dx: (q[0] - p[0]) / l, dz: (q[1] - p[1]) / l, w: 1.5, edge: false }); k = j - s * nA; }
    }
  }
  const isFord = (x, z) => fordD(x, z) < 2.4;
  const hAt = (x, z) => {
    let h = hRaw(x, z);
    for (const m of allMines) { const d = Math.hypot(x - m.x, z - m.z); if (d < 4.5) h = lerp(h, m.h0, smooth(4.5, 2.2, d)); }
    for (const q of lakes) { const d = lakeD(q, x, z); if (d < q.r + 2.2) h = lerp(h, q.y - 1.0, smooth(q.r + 2.2, q.r * .45, d)); }
    const ds = dfR.at(x, z);
    if (ds < 11) {
      const wl = WL[dfR.i(x, z)];
      h = lerp(h, wl + .3, smooth(lerp(4.4, 11, smooth(8, 3, fordD(x, z))), 2.5, ds));
      if (ds < 2.4) h = lerp(h, isFord(x, z) ? wl - .06 : wl - .7, smooth(2.4, 1.0, ds));
    }
    for (const q of pits) { const d = pitD(q, x, z); if (d < q.r + 1) h = lerp(h + .5 * smooth(q.r + 1, q.r, d) * smooth(q.r * .8, q.r, d), -11, smooth(q.r, q.r * .55, d)); }
    const cd = coast(x, z); if (cd < 12) h = lerp(h, SEA - 1.7, smooth(12, 1, cd));
    return h;
  };

  const NV = 2 * N + 1, HG = new Float32Array(NV * NV);
  for (let j = 0; j < NV; j++) for (let i = 0; i < NV; i++) HG[j * NV + i] = hAt(-H + i * .5, -H + j * .5);
  const heightAt = (x, z) => {
    const fx = clamp((x + H) * 2, 0, NV - 1.001), fz = clamp((z + H) * 2, 0, NV - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, o = j * NV + i;
    return (HG[o] * (1 - u) + HG[o + 1] * u) * (1 - v) + (HG[o + NV] * (1 - u) + HG[o + NV + 1] * u) * v;
  };
  for (const m of allMines) m.y = heightAt(m.x, m.z);
  for (const b of bases) b.y = heightAt(b.x, b.z);

  const kind = new Uint8Array(N * N), pass = new Uint8Array(N * N), trees = [];
  const hs = (i, j, s) => (j * N + i) * 2 < N * N ? h2(i, j, s) : h2(N - 1 - i, N - 1 - j, s);
  const waterAt = (x, z) => { let w = -99; const ds = dfR.at(x, z); if (ds < 2.3) w = WL[dfR.i(x, z)]; for (const q of lakes) if (lakeD(q, x, z) < q.r + 1.2) w = Math.max(w, q.y); if (coast(x, z) < 9 && heightAt(x, z) < SEA + .1) w = Math.max(w, SEA); return w; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = -H + i + .5, z = -H + j + .5, o = j * N + i, a = (2 * j) * NV + 2 * i;
    let lo = 1e9, hi = -1e9; for (let dj = 0; dj <= 2; dj++) for (let di = 0; di <= 2; di++) { const h = HG[a + dj * NV + di]; if (h < lo) lo = h; if (h > hi) hi = h; }
    const h = HG[a + NV + 1], ford = isFord(x, z) && dfR.at(x, z) < 2.6;
    let k = K_OPEN;
    if (i < 1 || j < 1 || i > N - 2 || j > N - 2) k = K_EDGE;
    else if (pits.some(q => pitD(q, x, z) < q.r * 1.02)) k = K_PIT;
    else if (ford) k = K_FORD;
    else if (waterAt(x, z) > h + .22) k = K_WATER;
    else if (hi - lo > .85) k = K_CLIFF;
    else if (allMines.some(m => Math.abs(x - m.x) < 1.2 && Math.abs(z - m.z) < 1.2)) k = K_MINE;
    else if (dfRoad.at(x, z) < 1.0) k = K_ROAD;
    else {
      const db = dBase(x, z), open = db > 14 && dfRoad.at(x, z) > 2.7 && dfR.at(x, z) > 3.2 && allMines.every(m => Math.hypot(x - m.x, z - m.z) > 5.5) && hi - lo < .6 && lakes.every(q => lakeD(q, x, z) > q.r + 2.4) && coast(x, z) > 7;
      const dense = sym(x, z, .065, 6, 2) > .515 || sym(x, z, .11, 7, 2) > .58;
      if (open && ((dense && hs(i, j, sd + 80) < .86) || hs(i, j, sd + 81) < .012)) k = K_FOREST;
    }
    kind[o] = k; pass[o] = (k === K_OPEN || k === K_ROAD || k === K_FORD) ? 0 : 1;
    if (k === K_FOREST) trees.push({ x, z, s: .75 + .6 * hs(i, j, sd + 84), v: Math.floor(hs(i, j, sd + 85) * 997), a: hs(i, j, sd + 86) * TAU });
  }

  const cell = (x, z) => clamp(Math.floor(z + H), 0, N - 1) * N + clamp(Math.floor(x + H), 0, N - 1);
  { const seen = new Uint8Array(N * N), q = [cell(B0, B0)]; seen[q[0]] = 1;
    for (let k = 0; k < q.length; k++) { const c = q[k], ci = c % N, cj = (c - ci) / N; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue; const o = j * N + i; if (!seen[o] && !pass[o]) { seen[o] = 1; q.push(o); } } }
    const near = (x, z) => { for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) if (seen[cell(x + di, z + dj)]) return true; return false; };
    if (!seen[cell(-B0, -B0)]) return 'bases apart'; for (const m of allMines) m.cut = !near(m.x, m.z); if (allMines.slice(0, 2).some(m => m.cut)) return 'mine cut off'; if (fords.some(f => !near(f.x, f.z))) return 'ford cut off';
    for (let o = 0; o < N * N; o++) if (!pass[o] && !seen[o]) pass[o] = 1;
    for (const b of bases) for (let dj = -5; dj <= 5; dj++) for (let di = -5; di <= 5; di++) if (pass[cell(b.x + di, b.z + dj)]) return 'base blocked'; }

  const ruins = [], RK = ['towerRuin', 'statue', 'graves', 'ribcage', 'well', 'wall', 'cairn', 'towerRuin', 'graves', 'statue'];
  for (let t = 0; t < 900 && ruins.length < RK.length * 2; t++) {
    const i = rng.int(4, N - 5), j = rng.int(4, N - 5), x = -H + i + .5, z = -H + j + .5; let ok = x + z > 3 && coast(x, z) > 13 && dBase(x, z) > 17 && dfRoad.at(x, z) > 3.5 && allMines.every(m => Math.hypot(x - m.x, z - m.z) > 7) && ruins.every(r => Math.hypot(x - r.x, z - r.z) > 9 && Math.hypot(x + r.x, z + r.z) > 9);
    for (let dj = -2; dj <= 2 && ok; dj++) for (let di = -2; di <= 2; di++) if (kind[(j + dj) * N + i + di] !== K_OPEN || pass[(j + dj) * N + i + di]) { ok = false; break; }
    if (!ok) continue;
    const k = RK[ruins.length >> 1], a = rng() * TAU;
    for (const sg of [1, -1]) { ruins.push({ x: x * sg, z: z * sg, kind: k, a: sg > 0 ? a : a + PI }); for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const o = cell(x * sg + di, z * sg + dj); kind[o] = K_RUIN; pass[o] = 1; } }
  }
  return { seed, sd, bio, H, N, NV, HG, heightAt, hAt, kind, pass, trees, bases, mines: allMines.filter(m => !m.cut).map((m, i) => Object.assign(m, { id: i })), lakes, pits, fords, roads, falls, ruins, coast, SEA, RP, nA, WL, dfR, dfRoad, lakeD, pitD, waterAt, cell, sym };
}
function newLand(seed, bio) { for (let k = 0; k < 40; k++) { const L = makeLand(seed + k * 17, bio); if (typeof L === 'object') return L; } throw new Error('no land for seed ' + seed); }
