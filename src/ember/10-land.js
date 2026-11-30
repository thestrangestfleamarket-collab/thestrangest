// EMBERFALL: the field of a stand: a nine by eleven grid laid on an open, level part of a Cinderwatch board, each tile's ground read from what the land has there
var EMB_ready, EMB_wait;
const TILE = 1.5, GC = 9, GR = 11;

function emStreamD(B, x, z) { return B.mirrored ? B.dStrAt(z, x) : B.dStrAt(x, z); }
function emPathI(B, x, z) { let b = 1e9, bi = 0; for (let i = 0; i < B.n; i++) { const d = dist2(x, z, B.px[i], B.pz[i]); if (d < b) { b = d; bi = i; } } return bi; }
function emGround(B, x, z) {
  for (const p of B.pads) if (dist2(x, z, p.x, p.z) < 1.4) return p.y + .06;
  if (B.dRoadAt(x, z) < ROAD_HALF + .2) return B.py[emPathI(B, x, z)] + .03;
  return B.heightAt(x, z);
}
function emWater(B, x, z) {
  for (const q of B.ponds) if (dist2(x, z, q.x, q.z) < q.r * q.r * .72) return q.y;
  if (emStreamD(B, x, z) > .95) return null;
  let b = 1e9, bi = 0; for (let u = 0; u < B.SP.length; u++) { const d = dist2(x, z, B.SP[u][0], B.SP[u][1]); if (d < b) { b = d; bi = u; } }
  return B.swl[bi];
}
function emSurf(B, x, z) { const g = emGround(B, x, z); if (B.dRoadAt(x, z) < ROAD_HALF + .2) return g; const w = emWater(B, x, z); return w !== null && w > g ? w : g; }

function emScan(B) {
  const N = 144, mid = new Uint16Array(N * N), top = new Uint16Array(N * N), H = B.heightAt;
  for (const pc of B.pieces) {
    const at = pc.mesh.geometry.attributes, P = at.position.array, S = at.aSurf.array;
    for (let i = 0, v = 0; i < P.length; i += 3, v += 4) {
      const x = P[i] + pc.cx, z = P[i + 2] + pc.cz; if (Math.abs(x) >= BH || Math.abs(z) >= BH) continue;
      const h = P[i + 1] + pc.cy - H(x, z); if (h < .7 || B.dRoadAt(x, z) < ROAD_HALF + .45) continue;
      const o = Math.floor((z + BH) * 4) * N + Math.floor((x + BH) * 4);
      if (h > 1.9 || S[v + 2] > 0) top[o]++; else mid[o]++;
    }
  }
  return { N, mid, top };
}
function emLetter(B, sc, x, z) {
  const key = B.bio.key, H = B.heightAt;
  for (const p of B.pads) if (dist2(x, z, p.x, p.z) < 1.1) return 'o';   // an old watch stone: cover
  if (B.dRoadAt(x, z) < 1.05) return emStreamD(B, x, z) < 1.7 ? 'b' : 'd';
  let lo = 1e9, hi = -1e9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const h = H(x + i * .55, z + j * .55); if (h < lo) lo = h; if (h > hi) hi = h; }
  if (hi - lo > .85 || Math.abs(x) > BH - .8 || Math.abs(z) > BH - .8) return 'r';
  let mid = 0, top = 0; const i0 = Math.floor((x - .6 + BH) * 4), i1 = Math.floor((x + .6 + BH) * 4), j0 = Math.floor((z - .6 + BH) * 4), j1 = Math.floor((z + .6 + BH) * 4);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (i < 0 || j < 0 || i >= sc.N || j >= sc.N) continue; mid += sc.mid[j * sc.N + i]; top += sc.top[j * sc.N + i]; }
  if (mid >= 14) return 'r';
  if (emWater(B, x, z) !== null) return key === 'ember' ? 'l' : key === 'frost' ? 'i' : 's';
  return top >= 36 ? 'f' : '.';
}

function emLay(B, sc, a0, c0, force) {
  const mir = B.mirrored, TR = SK.G.TERRAIN, n = GC * GR;
  const O = mir ? [c0 + TILE / 2, a0 + TILE / 2] : [a0 + TILE / 2, c0 + (GC - .5) * TILE], Rv = mir ? [0, TILE] : [TILE, 0], Cv = mir ? [TILE, 0] : [0, -TILE];
  const L = [];
  for (let r = 0; r < GR; r++) for (let c = 0; c < GC; c++) L.push(emLetter(B, sc, O[0] + c * Cv[0] + r * Rv[0], O[1] + c * Cv[1] + r * Rv[1]));
  const comp = new Int16Array(n).fill(-1), size = []; let main = -1;
  for (let s = 0; s < n; s++) {
    if (comp[s] >= 0 || TR[L[s]].solid) continue;
    const id = size.length, q = [s]; comp[s] = id; let k = 0;
    while (k < q.length) { const i = q[k++], c = i % GC, r = (i - c) / GC; for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = c + dc, y = r + dr, j = y * GC + x; if (x < 0 || y < 0 || x >= GC || y >= GR || comp[j] >= 0 || TR[L[j]].solid) continue; comp[j] = id; q.push(j); } }
    size.push(q.length); if (main < 0 || q.length > size[main]) main = id;
  }
  if (main < 0) return null;
  let mine = 0, theirs = 0, feat = 0, rock = 0;
  for (let i = 0; i < n; i++) {
    if (!TR[L[i]].solid && comp[i] !== main) L[i] = 'r';
    const r = Math.floor(i / GC), open = !TR[L[i]].solid;
    if (open && r >= GR - 3) mine++; if (open && r < 3) theirs++;
    if (open && L[i] !== '.') feat++; if (!open && r >= 3 && r < GR - 3) rock++;
  }
  if (!force && (mine < 12 || theirs < 12)) return null;
  const y = new Float32Array(n), wl = new Float32Array(n).fill(-99); let lo = 1e9, hi = -1e9, sum = 0;
  for (let i = 0; i < n; i++) {
    const c = i % GC, r = (i - c) / GC, x = O[0] + c * Cv[0] + r * Rv[0], z = O[1] + c * Cv[1] + r * Rv[1];
    y[i] = emGround(B, x, z);
    if (L[i] === 'i') { const w = emWater(B, x, z); if (w !== null) { wl[i] = w + .02; y[i] = Math.max(y[i], wl[i]); } }
    if (!TR[L[i]].solid) { lo = Math.min(lo, y[i]); hi = Math.max(hi, y[i]); } sum += y[i];
  }
  const tiles = []; for (let r = 0; r < GR; r++) tiles.push(L.slice(r * GC, r * GC + GC).join(''));
  return {
    O, Rv, Cv, tiles, y, wl, score: size[main] + Math.min(feat, 14) * .3 + Math.min(rock, 9) * .35 - (hi - lo) * .9 - (27 - mine) * .6 - (27 - theirs) * .3,
    cx: O[0] + (GC - 1) / 2 * Cv[0] + (GR - 1) / 2 * Rv[0], cz: O[1] + (GC - 1) / 2 * Cv[1] + (GR - 1) / 2 * Rv[1], cy: sum / n,
  };
}
function emSite(B) {
  const sc = emScan(B); let best = null;
  for (let a0 = -12.5; a0 <= .76; a0 += .75) for (let c0 = -10.25; c0 <= 3.76; c0 += .75) { const g = emLay(B, sc, a0, c0); if (g && (!best || g.score > best.score)) best = g; }
  return best || emLay(B, sc, -6, -2, true);
}
function emPos(g, c, r, out) { out = out || {}; out.x = g.O[0] + c * g.Cv[0] + r * g.Rv[0]; out.z = g.O[1] + c * g.Cv[1] + r * g.Rv[1]; return out; }
function emCell(g, x, z, out) { const dx = x - g.O[0], dz = z - g.O[1]; out.c = (dx * g.Cv[0] + dz * g.Cv[1]) / (TILE * TILE); out.r = (dx * g.Rv[0] + dz * g.Rv[1]) / (TILE * TILE); return out; }
function emYaw(g, dc, dr) { return Math.atan2(dc * g.Cv[0] + dr * g.Rv[0], dc * g.Cv[1] + dr * g.Rv[1]); }
