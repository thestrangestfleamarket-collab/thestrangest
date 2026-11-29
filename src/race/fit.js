// LIVING ROOM GRAND PRIX: the room as a floor outline and furniture footprints, the free floor as a grid of clearances, a circuit's tables, and the largest place a circuit fits (no screen)
export const N = 200, HALF_W = 0.028, EDGE = 0.006;
export const rect = (cx, cz, w, d) => [[cx - w / 2, cz - d / 2], [cx + w / 2, cz - d / 2], [cx + w / 2, cz + d / 2], [cx - w / 2, cz + d / 2]];
export function inPoly(x, z, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; }
  return c;
}
export function hull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const q of p) { while (lo.length > 1 && cr(lo.at(-2), lo.at(-1), q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (up.length > 1 && cr(up.at(-2), up.at(-1), q) <= 0) up.pop(); up.push(q); }
  lo.pop(); up.pop(); return lo.concat(up);
}
export function simRoom(rnd) {
  const r = (a, b) => a + rnd() * (b - a), table = rnd ? [r(-1.3, 1.3), r(-0.4, 1.1)] : [-1.25, 0.45], chair = rnd ? [r(-1.6, 1.6), r(0.2, 1.2)] : [1.6, -0.2];
  return { source: 'sim', floorY: 0, floor: rect(0, 0, 4.4, 3.4), obstacles: [{ poly: rect(0, -1.3, 1.9, 0.8), h: 0.75 }, { poly: rect(table[0], table[1], 0.9, 0.5), h: 0.4 }, { poly: rect(chair[0], chair[1], 0.65, 0.65), h: 0.8 }, { poly: rect(1.95, 1.45, 0.35, 0.35), h: 1.0 }] };
}
// what a headset reports (flat surfaces and solid things, in the room's own metres) as a room; null when no floor is among them
const SKIP = new Set(['floor', 'ceiling', 'wall', 'global mesh', 'door', 'window', 'wall art', 'wall_art', 'invisible wall face', 'inner wall face']);
export function roomFrom(flats, boxes) {
  const floors = flats.filter(f => f.label === 'floor'), floor = (floors.length ? floors : flats.filter(f => f.y < 0.25)).sort((a, b) => a.y - b.y)[0];
  if (!floor || floor.poly.length < 3) return null;
  const obstacles = [];
  for (const b of boxes) if (!SKIP.has(b.label) && b.lo < floor.y + 0.3 && b.pts.length > 2) obstacles.push({ poly: hull(b.pts), h: Math.max(0.05, b.hi - floor.y) });
  if (!obstacles.length) for (const f of flats) if (f !== floor && f.label !== 'ceiling' && f.y > floor.y + 0.05 && f.y < floor.y + 1.3 && f.poly.length > 2) obstacles.push({ poly: f.poly, h: f.y - floor.y });
  return { source: 'scan', floorY: floor.y, floor: floor.poly, obstacles };
}
export function makeGrid(room) {
  const f = room.floor, cell = 0.04; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const p of f) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
  const nx = Math.ceil((x1 - x0) / cell) + 2, nz = Math.ceil((z1 - z0) / cell) + 2; x0 -= cell; z0 -= cell;
  const d = new Float32Array(nx * nz), D = Math.SQRT2;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + (i + .5) * cell, z = z0 + (j + .5) * cell; d[j * nx + i] = inPoly(x, z, f) && !room.obstacles.some(o => inPoly(x, z, o.poly)) ? 1e3 : 0; }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; let v = d[k]; if (!v) continue;
    if (i > 0) v = Math.min(v, d[k - 1] + 1);
    if (j > 0) { v = Math.min(v, d[k - nx] + 1); if (i > 0) v = Math.min(v, d[k - nx - 1] + D); if (i < nx - 1) v = Math.min(v, d[k - nx + 1] + D); }
    d[k] = v; }
  for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const k = j * nx + i; let v = d[k]; if (!v) continue;
    if (i < nx - 1) v = Math.min(v, d[k + 1] + 1);
    if (j < nz - 1) { v = Math.min(v, d[k + nx] + 1); if (i > 0) v = Math.min(v, d[k + nx - 1] + D); if (i < nx - 1) v = Math.min(v, d[k + nx + 1] + D); }
    d[k] = v; }
  for (let k = 0; k < d.length; k++) d[k] = Math.max(0, d[k] - .5) * cell;
  const g = { x0, z0, cell, nx, nz, d, w: x1 - x0 - cell, h: z1 - z0 - cell, cx: (x0 + x1 + cell) / 2, cz: (z0 + z1 + cell) / 2 };
  g.clear = (x, z) => { const i = Math.floor((x - x0) / cell), j = Math.floor((z - z0) / cell); return i < 0 || j < 0 || i >= nx || j >= nz ? 0 : d[j * nx + i]; };
  return g;
}
// a circuit's tables: points, tangents, headings, the lap's length, each point's curvature, and a picture of where the road is
const RES = 288, SPAN = 0.6;
export function loadTrack(pts) {
  const T = { px: new Float32Array(N), pz: new Float32Array(N), tx: new Float32Array(N), tz: new Float32Array(N), ang: new Float32Array(N), kap: new Float32Array(N), len: 0, ds: 0, on: new Uint8Array(RES * RES) };
  for (let k = 0; k < N; k++) { T.px[k] = pts[k * 2]; T.pz[k] = pts[k * 2 + 1]; }
  for (let k = 0; k < N; k++) { const a = (k + N - 1) % N, b = (k + 1) % N, dx = T.px[b] - T.px[a], dz = T.pz[b] - T.pz[a], l = Math.hypot(dx, dz) || 1;
    T.tx[k] = dx / l; T.tz[k] = dz / l; T.ang[k] = Math.atan2(dz, dx); T.len += Math.hypot(T.px[b] - T.px[k], T.pz[b] - T.pz[k]); }
  T.ds = T.len / N;
  const raw = new Float32Array(N);
  for (let k = 0; k < N; k++) { let d = T.ang[(k + 1) % N] - T.ang[(k + N - 1) % N]; d = Math.atan2(Math.sin(d), Math.cos(d)); raw[k] = Math.abs(d) / (2 * T.ds); }
  for (let k = 0; k < N; k++) T.kap[k] = (raw[(k + N - 1) % N] + raw[k] + raw[(k + 1) % N]) / 3;
  const R = HALF_W + EDGE, cell = 2 * SPAN / RES, rc = Math.ceil(R / cell);
  for (let k = 0; k < N; k++) for (let s = 0; s < 4; s++) { const b = (k + 1) % N, f = s / 4, x = T.px[k] + (T.px[b] - T.px[k]) * f, z = T.pz[k] + (T.pz[b] - T.pz[k]) * f, ci = Math.floor((x + SPAN) / cell), cj = Math.floor((z + SPAN) / cell);
    for (let j = cj - rc; j <= cj + rc; j++) for (let i = ci - rc; i <= ci + rc; i++) { if (i < 0 || j < 0 || i >= RES || j >= RES) continue; const dx = (i + .5) * cell - SPAN - x, dz = (j + .5) * cell - SPAN - z; if (dx * dx + dz * dz <= R * R) T.on[j * RES + i] = 1; } }
  T.road = (x, z) => { const i = Math.floor((x + SPAN) / cell), j = Math.floor((z + SPAN) / cell); return i >= 0 && j >= 0 && i < RES && j < RES && T.on[j * RES + i] === 1; };
  return T;
}
export const toRoom = (P, x, z, out) => { const c = Math.cos(P.rot), s = Math.sin(P.rot); out.x = P.cx + P.scale * (x * c - z * s); out.z = P.cz + P.scale * (x * s + z * c); return out; };
// the largest turn, place and size at which the whole road lies on free floor; null when the room has no such place
export function autoFit(T, grid) {
  const M = N / 2, rx = new Float32Array(M), rz = new Float32Array(M), step = 0.1, margin = 0.03; let best = null;
  const feasible = s => { const need = (HALF_W + EDGE) * s + margin;
    for (let cz = grid.z0; cz <= grid.z0 + grid.nz * grid.cell; cz += step) for (let cx = grid.x0; cx <= grid.x0 + grid.nx * grid.cell; cx += step) {
      if (grid.clear(cx + rx[0] * s, cz + rz[0] * s) < need) continue; let ok = true;
      for (let k = 1; k < M; k++) if (grid.clear(cx + rx[k] * s, cz + rz[k] * s) < need) { ok = false; break; }
      if (ok) return [cx, cz]; }
    return null; };
  const maxS = Math.hypot(grid.w, grid.h) * 1.1;
  for (let r = 0; r < 36; r++) { const rot = r * Math.PI / 18, c = Math.cos(rot), s = Math.sin(rot);
    for (let k = 0; k < M; k++) { rx[k] = T.px[k * 2] * c - T.pz[k * 2] * s; rz[k] = T.px[k * 2] * s + T.pz[k * 2] * c; }
    let lo = best ? best.scale * 1.02 : 0.35, at = feasible(lo); if (!at) continue; let hi = maxS;
    for (let it = 0; it < 7; it++) { const mid = (lo + hi) / 2, a = feasible(mid); if (a) { lo = mid; at = a; } else hi = mid; }
    best = { cx: at[0], cz: at[1], rot, scale: lo }; }
  return best;
}
