// Boeing 747-400 airframe at 1:1 scale. Units: metres. x = nose(0) -> tail, y = up (main deck floor = 0), z = port(+)/starboard(-).
import { THREE, clamp, lerp, curve, merge, canvasTex, mat } from './util.js';
import { state, updaters } from './sys.js';

export const L = 68.6, R = 3.25, UF = 2.73, WALL_T = 0.15, PITCH = 0.508;
export const DOORS = [9.5, 18.8, 30.61, 40.74, 55.14], UP_DOOR = 15.24;
export const CAB_X0 = 3.75, CAB_X1 = 5.0 + PITCH * 108, UP_X1 = 5.0 + PITCH * 42, CK_X0 = 2.25, CK_X1 = 5.0 + PITCH * 3;

const topC = curve([[0, 0.25], [0.6, 1.5], [1.4, 2.45], [2.2, 3.25], [2.9, 3.95], [3.6, 4.55], [4.5, 4.95], [6, 5.3], [8, 5.5], [24, 5.5], [28.5, 5.05], [33.5, 4.15], [47, 4.15]]);
const pc = new Map();
export function prof(x) {
  const key = Math.round(x * 2000); let p = pc.get(key); if (p) return p;
  let a, yb, yt;
  if (x < 10) { const s = Math.sin(Math.PI / 2 * clamp(x / 10, 0, 1)); a = R * Math.pow(s, 0.55); const f = Math.pow(s, 0.6); yb = 0.25 - 2.6 * f; yt = 0.25 + 3.9 * f; }
  else if (x > 47) { const t = clamp((x - 47) / 21.6, 0, 1); a = R * (1 - t * t) + 0.18 * t; yb = -2.35 + 5.6 * Math.pow(t, 2.2); yt = 4.15 - 0.55 * t * t; }
  else { a = R; yb = -2.35; yt = 4.15; }
  const top = x < 34 ? Math.max(yt, topC(x)) : yt;
  const h = clamp((top - yt) / (5.5 - yt + 1e-6), 0, 1), bl = (yt - yb) / 2;
  const bu = lerp(bl * 0.6, 1.85, h), au = lerp(a * 0.6, 1.95, h);
  p = { a, yb, yt, top, bl, ycl: (yt + yb) / 2, bu, au, yu: top - bu };
  pc.set(key, p); return p;
}
// fuselage half-width at station x, height y
export function hw(x, y) {
  const p = prof(x); if (y <= p.yb || y >= p.top) return 0;
  let w = 0, d = (y - p.ycl) / p.bl; if (Math.abs(d) < 1) w = p.a * Math.sqrt(1 - d * d);
  d = (y - p.yu) / p.bu; if (Math.abs(d) < 1) w = Math.max(w, p.au * Math.sqrt(1 - d * d));
  if (y > p.ycl && y < p.yu) w = Math.max(w, lerp(p.a, p.au, (y - p.ycl) / (p.yu - p.ycl)));
  return w;
}
export const wallZ = (x, y) => Math.max(0, hw(x, y) - WALL_T);
function normalAt(x, y, s) {
  const e = 0.01, w = hw(x, y); if (w < 1e-4) return [0, y > prof(x).ycl ? 1 : -1, 0];
  const wx = (hw(x + e, y) - hw(Math.max(0, x - e), y)) / (2 * e), wy = (hw(x, y + e) - hw(x, y - e)) / (2 * e);
  const l = Math.hypot(wx, wy, 1); return [-wx / l, -wy / l, s / l];
}
export function belts(x) {
  const p = prof(x), H = p.top - p.yb;
  let B0 = Math.min(0.79, p.yb + H * 0.45), B1 = Math.min(1.25, p.yb + H * 0.6);
  B0 = Math.max(B0, p.yb + H * 0.2); B1 = Math.max(B1, p.yb + H * 0.3);
  return { B0, B1, U0: B1 + (p.top - B1) * 0.492, U1: B1 + (p.top - B1) * 0.6, p };
}
const TOPG = [0.8, 0.58, 0.36, 0.16, 0.018, 0];
function rowsOuter(x) {
  const { B0, B1, U0, U1, p } = belts(x), r = [];
  for (let k = 0; k < 8; k++) r.push(p.yb + (B0 - p.yb) * (1 - Math.cos(Math.PI / 2 * k / 8)));
  r.push(B0, B1, B1 + (U0 - B1) / 3, B1 + (U0 - B1) * 2 / 3, U0, U1);
  for (const g of TOPG) r.push(p.top - (p.top - U1) * g);
  return r;
}
const J_MAIN = 8, J_UP = 12;
const rowsInnerMain = x => { const b = belts(x); return [-0.03, 0.38, b.B0, b.B1, 1.52, 1.82]; };
const rowsInnerUp = x => { const b = belts(x); return [UF - 0.05, UF + 0.5, b.U0, b.U1, lerp(b.U1, b.p.top, 0.25), lerp(b.U1, b.p.top, 0.5)]; };
const rowsCockpit = x => rowsOuter(x).slice(10);

export const stations = (() => {
  const xs = [0, 0.15, 0.4, 0.8, 1.2, 1.7, 2.25, 3.0, 3.75, 3.85, 4.4, 4.5, 5.0];
  for (let k = 1; k <= 108; k++) xs.push(5.0 + PITCH * k);
  let x = xs[xs.length - 1]; while (x < 67.9) { x += 0.75; xs.push(Math.min(x, 68.2)); }
  xs.push(L); return xs;
})();
const nearDoor = xc => DOORS.some(d => Math.abs(xc - d) < 0.62);
const mainWin = xc => xc > 5.3 && xc < 58.9 && !nearDoor(xc);
const upWin = xc => xc > 7.3 && xc < 24.3 && Math.abs(xc - UP_DOOR) > 0.62;
// cockpit glazing in outer-row band indices
function cockpitGlass(xc, j) {
  if (xc > 2.25 && xc < 3.75) return j >= 14 && j <= 17;      // windshield
  if (xc > 3.85 && xc < 4.4) return j >= 13 && j <= 15;       // side window 2
  if (xc > 4.5 && xc < 5.0) return j >= 13 && j <= 14;        // side window 3
  return false;
}

// Generic shell builder. Returns {geom, glass:[quads], wins:[{s,i,pts,c}], frames:[]}
function shell({ xs, rowsFn, off = 0, inward = false, type, uv, holeW, holeH, frameTo }) {
  const pos = [], nor = [], uvs = [], uv2 = [], idx = [], wins = [], glass = [], frames = [];
  const P = (x, y, s, o = off) => [x, y, s * Math.max(0, hw(x, y) - o)];
  for (const s of [1, -1]) {
    const base = pos.length / 3, rows = xs.map(rowsFn), nr = rows[0].length;
    for (let i = 0; i < xs.length; i++) for (let j = 0; j < nr; j++) {
      const x = xs[i], y = rows[i][j], n = normalAt(x, y, s), k = inward ? -1 : 1;
      pos.push(...P(x, y, s)); nor.push(n[0] * k, n[1] * k, n[2] * k);
      const t = uv(x, y, s, hw(x, y)); uvs.push(t[0], t[1]); uv2.push(x * 0.8, (y + s * 0.37) * 0.8);
    }
    const V = (i, j) => base + i * nr + j;
    const flip = (s < 0) !== inward;
    const tri = (a, b, c) => flip ? idx.push(a, c, b) : idx.push(a, b, c);
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < nr - 1; j++) {
      const xc = (xs[i] + xs[i + 1]) / 2, ty = type(xc, j, i);
      if (ty === 'skin') { tri(V(i, j), V(i + 1, j), V(i + 1, j + 1)); tri(V(i, j), V(i + 1, j + 1), V(i, j + 1)); continue; }
      const a = P(xs[i], rows[i][j], s), b = P(xs[i + 1], rows[i + 1][j], s), c = P(xs[i + 1], rows[i + 1][j + 1], s), d = P(xs[i], rows[i][j + 1], s);
      if (ty === 'glass') {
        if (!inward) glass.push(s > 0 ? [a, b, c, d] : [a, d, c, b]);
        if (frameTo !== undefined) {
          const Q = (ii, jj) => P(xs[ii], rows[ii][jj], s, frameTo);
          const e = [[i, j, i + 1, j, j - 1, i], [i + 1, j, i + 1, j + 1, j, i + 1], [i + 1, j + 1, i, j + 1, j + 1, i], [i, j + 1, i, j, j, i - 1]];
          for (const [i0, j0, i1, j1, nj, ni] of e) {
            const nxc = (xs[clamp(ni, 0, xs.length - 2)] + xs[clamp(ni, 0, xs.length - 2) + 1]) / 2;
            if (nj < 0 || nj >= nr - 1 || type(nxc, nj, ni) !== 'glass') frames.push([P(xs[i0], rows[i0][j0], s), P(xs[i1], rows[i1][j1], s), Q(i1, j1), Q(i0, j0)]);
          }
        }
        continue;
      }
      if (ty === 'win') {
        const W = xs[i + 1] - xs[i], H = Math.hypot(d[1] - a[1], d[2] - a[2]);
        const bil = (u, v) => [0, 1, 2].map(q => (a[q] * (1 - u) + b[q] * u) * (1 - v) + (d[q] * (1 - u) + c[q] * u) * v);
        const n0 = normalAt(xc, (a[1] + d[1]) / 2, s), kk = inward ? -1 : 1, v0 = pos.length / 3, N = 6, ring = [];
        const bp = []; for (let q = 0; q < N; q++) bp.push([q / N, 0]); for (let q = 0; q < N; q++) bp.push([1, q / N]); for (let q = 0; q < N; q++) bp.push([1 - q / N, 1]); for (let q = 0; q < N; q++) bp.push([0, 1 - q / N]);
        for (const [u, v] of bp) {
          const th = Math.atan2((v - 0.5) * H, (u - 0.5) * W), cs = Math.cos(th), sn = Math.sin(th);
          const hx = holeW / 2 * Math.sign(cs) * Math.pow(Math.abs(cs), 0.6), hy = holeH / 2 * Math.sign(sn) * Math.pow(Math.abs(sn), 0.6);
          const pb = bil(u, v), hu = 0.5 + hx / W, hv = 0.5 + hy / H, ph = bil(hu, hv);
          pos.push(...pb, ...ph); nor.push(n0[0] * kk, n0[1] * kk, n0[2] * kk, n0[0] * kk, n0[1] * kk, n0[2] * kk);
          const t1 = uv(pb[0], pb[1], s, Math.abs(pb[2]) + off), t2 = uv(ph[0], ph[1], s, Math.abs(ph[2]) + off);
          uvs.push(t1[0], t1[1], t2[0], t2[1]); uv2.push(pb[0] * 0.8, pb[1] * 0.8, ph[0] * 0.8, ph[1] * 0.8);
          ring.push(ph);
        }
        const M = bp.length;
        for (let q = 0; q < M; q++) { const q1 = (q + 1) % M; tri(v0 + 2 * q, v0 + 2 * q1, v0 + 2 * q1 + 1); tri(v0 + 2 * q, v0 + 2 * q1 + 1, v0 + 2 * q + 1); }
        const up = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; const ul = Math.hypot(...up);
        wins.push({ s, i, j, pts: ring, c: bil(0.5, 0.5), n: n0, up: up.map(v => v / ul) });
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('uv1', new THREE.Float32BufferAttribute(uv2, 2));
  g.setIndex(idx);
  return { geom: g, wins, glass, frames };
}
function weld(g) { // share vertices by position so normals come out smooth
  const p = g.attributes.position, map = new Map(), pos = [], idx = [];
  for (let i = 0; i < p.count; i++) { const k = Math.round(p.getX(i) * 2000) + ',' + Math.round(p.getY(i) * 2000) + ',' + Math.round(p.getZ(i) * 2000); let j = map.get(k); if (j === undefined) { j = pos.length / 3; map.set(k, j); pos.push(p.getX(i), p.getY(i), p.getZ(i)); } idx.push(j); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(idx); o.computeVertexNormals(); return o;
}
function quadsGeom(quads) {
  const pos = []; for (const [a, b, c, d] of quads) pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}

// ---- livery ---------------------------------------------------------------
const LY0 = -2.6, LY1 = 5.8;
function liveryTex() {
  return canvasTex(4096, 2048, (c, W, H) => {
    const hh = H / 2, X = x => x / L * W, Y = (y, half) => half * hh + (1 - (y - LY0) / (LY1 - LY0)) * hh;
    for (let half = 0; half < 2; half++) {
      c.save(); c.beginPath(); c.rect(0, half * hh, W, hh); c.clip();
      c.fillStyle = '#eceef0'; c.fillRect(0, half * hh, W, hh);
      // belly + cheat line sweeping up to the tail
      c.fillStyle = '#b9bec6'; c.beginPath(); c.moveTo(0, Y(-0.9, half)); c.lineTo(X(44), Y(-0.9, half)); c.bezierCurveTo(X(54), Y(-0.9, half), X(60), Y(1.5, half), X(L), Y(3.2, half)); c.lineTo(X(L), Y(LY0, half)); c.lineTo(0, Y(LY0, half)); c.fill();
      c.lineWidth = 5; c.strokeStyle = '#12254a'; c.beginPath(); c.moveTo(0, Y(-0.82, half)); c.lineTo(X(44), Y(-0.82, half)); c.bezierCurveTo(X(54), Y(-0.82, half), X(60), Y(1.6, half), X(L), Y(3.3, half)); c.stroke();
      c.lineWidth = 2.5; c.strokeStyle = '#c9a24a'; c.beginPath(); c.moveTo(0, Y(-0.7, half)); c.lineTo(X(44), Y(-0.7, half)); c.bezierCurveTo(X(54), Y(-0.7, half), X(60), Y(1.72, half), X(L), Y(3.42, half)); c.stroke();
      // tail colour band
      const g = c.createLinearGradient(X(55), 0, X(63), 0); g.addColorStop(0, 'rgba(18,37,74,0)'); g.addColorStop(1, 'rgba(18,37,74,1)');
      c.fillStyle = g; c.fillRect(X(55), half * hh, X(L - 55), hh);
      // titles
      c.save(); const tx = X(13.5), ty = Y(2.15, half); c.translate(tx, ty); if (half) c.scale(-1, 1);
      c.fillStyle = '#12254a'; c.font = '600 132px Georgia, "Times New Roman", serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('H A L C Y O N', 0, 0); c.restore();
      c.save(); c.translate(X(52), Y(-0.1, half)); if (half) c.scale(-1, 1); c.fillStyle = '#12254a'; c.font = '500 34px Helvetica, Arial, sans-serif'; c.textAlign = 'center'; c.fillText('747-400', 0, 0); c.restore();
      c.restore();
    }
  }, { aniso: 8, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
}
const liveryUV = (x, y, s) => [x / L, (s > 0 ? 0.5 : 0) + 0.5 * clamp((y - LY0) / (LY1 - LY0), 0.002, 0.998)];

// ---- lifting surfaces --------------------------------------------------------
// sections: [{le:[x,y,z], chord, tc, th:[x,y,z] thickness dir, camber}]
function airfoilLoft(secs, sub = 6, M = 14) {
  const pos = [], uv = [], idx = [], rings = [];
  const all = [];
  for (let k = 0; k < secs.length - 1; k++) for (let q = 0; q < (k === secs.length - 2 ? sub + 1 : sub); q++) {
    const t = q / sub, A = secs[k], B = secs[k + 1];
    all.push({ le: A.le.map((v, i) => lerp(v, B.le[i], t)), chord: lerp(A.chord, B.chord, t), tc: lerp(A.tc, B.tc, t), th: A.th.map((v, i) => lerp(v, B.th[i], t)), camber: lerp(A.camber || 0, B.camber || 0, t), v: (k + t) / (secs.length - 1) });
  }
  const R2 = 2 * M;
  for (const S of all) {
    rings.push(pos.length / 3);
    for (let q = 0; q < R2; q++) {
      const upper = q < M, ph = upper ? q / M : (q - M) / M, xc = upper ? (1 + Math.cos(ph * Math.PI)) / 2 : (1 - Math.cos(ph * Math.PI)) / 2;
      const yt = 5 * S.tc * (0.2969 * Math.sqrt(xc) - 0.126 * xc - 0.3516 * xc * xc + 0.2843 * xc ** 3 - 0.1036 * xc ** 4);
      const yc = 4 * S.camber * xc * (1 - xc), o = (yc + (upper ? yt : -yt)) * S.chord;
      pos.push(S.le[0] + xc * S.chord, S.le[1] + S.th[1] * o, S.le[2] + S.th[2] * o);
      uv.push(xc, (upper ? 0.5 : 0) + 0.5 * S.v);
    }
  }
  for (let r = 0; r < all.length - 1; r++) for (let q = 0; q < R2; q++) {
    const a = rings[r] + q, b = rings[r] + (q + 1) % R2, c = rings[r + 1] + (q + 1) % R2, d = rings[r + 1] + q;
    idx.push(a, b, c, a, c, d);
  }
  const last = rings[rings.length - 1]; for (let q = 1; q < R2 - 1; q++) idx.push(last, last + q, last + q + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
function mirrorZ(g) {
  const m = g.clone(); m.applyMatrix4(new THREE.Matrix4().makeScale(1, 1, -1));
  const a = m.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; }
  m.computeVertexNormals(); return m;
}
export const wingY = z => -1.35 + 0.1228 * (Math.abs(z) - 3.2);
export const wingLE = z => 21.5 + 0.869 * (Math.abs(z) - 3.2);

function wingTex() {
  return canvasTex(1024, 1024, (c, W, H) => {
    c.fillStyle = '#9aa0a8'; c.fillRect(0, 0, W, H);
    for (let half = 0; half < 2; half++) {
      const y0 = half ? 0 : H / 2, hh = H / 2; // canvas top = v 1 -> upper surface is top half
      c.save(); c.translate(0, y0);
      c.fillStyle = half ? '#a3a9b1' : '#8f959d'; c.fillRect(0, 0, W, hh);
      c.fillStyle = '#c4c9cf'; c.fillRect(0, 0, W * 0.1, hh);                     // polished leading edge / slats
      c.strokeStyle = 'rgba(20,25,35,0.55)'; c.lineWidth = 1.5;
      const line = (u0, v0, u1, v1) => { c.beginPath(); c.moveTo(u0 * W, (1 - v0) * hh); c.lineTo(u1 * W, (1 - v1) * hh); c.stroke(); };
      line(0.1, 0, 0.1, 1); for (let v = 0.08; v < 1; v += 0.115) line(0, v, 0.1, v);  // slat segments
      line(0.62, 0.05, 0.62, 0.7); line(0.76, 0, 0.76, 1);                          // spoiler + flap hinge lines
      for (let v = 0.05; v < 0.7; v += 0.108) line(0.62, v, 0.76, v);
      for (const v of [0.3, 0.42, 0.72, 0.95]) line(0.76, v, 1, v);                 // flap / aileron splits
      c.strokeStyle = 'rgba(20,25,35,0.22)'; c.lineWidth = 1;
      for (let u = 0.2; u < 0.62; u += 0.105) line(u, 0, u, 1);
      for (let v = 0.1; v < 1; v += 0.1) line(0.1, v, 0.62, v);
      c.fillStyle = 'rgba(20,25,35,0.3)';
      for (let u = 0.2; u < 0.62; u += 0.105) for (let v = 0; v < 1; v += 0.006) c.fillRect(u * W + 3, (1 - v) * hh, 1, 1);
      if (half) { c.strokeStyle = 'rgba(10,10,10,0.6)'; c.lineWidth = 2; line(0.3, 0.02, 0.3, 0.28); line(0.56, 0.02, 0.56, 0.28); }
      c.restore();
    }
  }, { aniso: 8 });
}
function finTex() {
  return canvasTex(512, 1024, (c, W, H) => {
    c.fillStyle = '#12254a'; c.fillRect(0, 0, W, H);
    for (let half = 0; half < 2; half++) {
      const y0 = half ? 0 : H / 2, hh = H / 2;
      c.save(); c.translate(W * 0.5, y0 + hh * 0.48);
      c.fillStyle = '#d2ab52'; c.beginPath(); c.arc(0, 0, 105, 0, 7); c.fill();
      c.fillStyle = '#12254a'; c.beginPath(); c.arc(38, -22, 92, 0, 7); c.fill();
      c.fillStyle = '#d2ab52'; for (const [x, y, r] of [[60, -40, 7], [95, 10, 4], [40, 30, 3]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
      c.restore();
      c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(W * 0.72, y0); c.lineTo(W * 0.72, y0 + hh); c.stroke();
    }
  });
}

function glowTex() {
  return canvasTex(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.15, 'rgba(255,255,255,0.7)'); g.addColorStop(0.45, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
}

export function buildAirframe(M) {
  const root = new THREE.Group(); root.name = 'airframe';
  const out = { root, windows: [] };

  // --- outer skin
  const outerType = (xc, j) => (j === J_MAIN && mainWin(xc)) || (j === J_UP && upWin(xc)) ? 'win' : cockpitGlass(xc, j) ? 'glass' : 'skin';
  const O = shell({ xs: stations, rowsFn: rowsOuter, type: outerType, uv: liveryUV, holeW: 0.25, holeH: 0.35 });
  M.skin.map = liveryTex();
  const skin = new THREE.Mesh(O.geom, M.skin); skin.name = 'skin'; root.add(skin);

  // --- inner liners (share window cells with the skin)
  const sub = (a, b) => stations.filter(x => x >= a - 1e-6 && x <= b + 1e-6);
  const IM = shell({ xs: sub(CAB_X0, CAB_X1), rowsFn: rowsInnerMain, off: WALL_T, inward: true, type: (xc, j) => j === 2 && mainWin(xc) ? 'win' : 'skin', uv: (x, y) => [x / (PITCH * 2), y / 1.85], holeW: 0.3, holeH: 0.42 });
  const IU = shell({ xs: sub(CK_X1, UP_X1), rowsFn: rowsInnerUp, off: WALL_T, inward: true, type: (xc, j) => j === 2 && upWin(xc) ? 'win' : 'skin', uv: (x, y) => [x / (PITCH * 2), (y - UF) / 1.85], holeW: 0.3, holeH: 0.42 });
  const IC = shell({ xs: sub(CK_X0, CK_X1), rowsFn: rowsCockpit, off: 0.07, inward: true, frameTo: 0, type: (xc, j) => cockpitGlass(xc, j + 10) ? 'glass' : 'skin', uv: (x, y) => [x, y] });
  root.add(new THREE.Mesh(merge([IM.geom, IU.geom]), M.wall));
  root.add(new THREE.Mesh(IC.geom, M.cockpitLiner));
  root.add(new THREE.Mesh(quadsGeom(IC.frames), M.frame));

  // --- window reveals, panes, shade transforms
  const key = w => w.s + ':' + Math.round(w.c[0] * 100) + ':' + (w.c[1] > 2.4 ? 'u' : 'm');
  const inner = new Map(); for (const w of [...IM.wins, ...IU.wins]) inner.set(key(w), w);
  const rev = [], panes = [...O.glass];
  for (const w of O.wins) {
    const iw = inner.get(key(w)); if (!iw) continue;
    const n = w.pts.length, mid = [], gl = [];
    for (let q = 0; q < n; q++) { mid.push(w.pts[q].map((v, k) => lerp(v, iw.pts[q][k], 0.3))); }
    const gc = w.c.map((v, k) => lerp(v, iw.c[k], 0.3));
    for (let q = 0; q < n; q++) {
      const q1 = (q + 1) % n;
      rev.push([w.pts[q], w.pts[q1], iw.pts[q1], iw.pts[q]]);
      panes.push(w.s > 0 ? [gc, mid[q], mid[q1], gc] : [gc, mid[q1], mid[q], gc]);
    }
    const c = w.c.map((v, k) => lerp(v, iw.c[k], 0.72));
    out.windows.push({ s: w.s, x: c[0], c, up: w.up, n: w.n, upper: w.c[1] > 2.4 });
  }
  M.frame.side = THREE.DoubleSide;
  root.add(new THREE.Mesh(weld(quadsGeom(rev)), M.reveal));
  const glass = new THREE.Mesh(quadsGeom(panes), M.glass); glass.renderOrder = 5; root.add(glass);

  // --- wings
  const exterior = new THREE.Group(); exterior.name = 'exterior'; root.add(exterior);
  const zs = [1.2, 3.2, 11.5, 20.5, 29.6], te = [36.0, 36.2, 37.0, 42.7, 48.45];
  const secs = zs.map((z, i) => ({ le: [wingLE(z), wingY(z), z], chord: te[i] - wingLE(z), tc: lerp(0.135, 0.085, i / 4), th: [0, 1, 0], camber: 0.015 }));
  const wl = airfoilLoft(secs, 5, 14);
  const tip = secs[4], wlet = airfoilLoft([{ ...tip, tc: 0.08 }, { le: [tip.le[0] + 0.5, tip.le[1] + 0.25, tip.le[2] + 0.25], chord: 3.2, tc: 0.08, th: [0, 0.8, -0.6], camber: 0 }, { le: [tip.le[0] + 2.6, tip.le[1] + 1.9, tip.le[2] + 1.05], chord: 1.25, tc: 0.08, th: [0, 0.5, -0.87], camber: 0 }], 3, 14);
  M.wing.map = wingTex();
  // flap track fairings
  const canoes = [];
  for (const z of [6.2, 10.2, 15.5, 19.5]) {
    const t = (z - 3.2) / 26.4, teX = z < 11.5 ? lerp(36.2, 37, (z - 3.2) / 8.3) : lerp(37, 48.45, (z - 11.5) / 18.1);
    const g = new THREE.SphereGeometry(1, 10, 8); g.applyMatrix4(mat([teX - 1.6, wingY(z) - 0.42 + t * 0.1, z], [0, 0, 0.06], [2.6, 0.3, 0.26])); canoes.push(g);
  }
  // engines
  const engParts = [], fanParts = [];
  const lathe = (pts, seg = 28) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[1], -p[0])), seg); g.rotateZ(Math.PI / 2); return g; };
  for (const [z, x0] of [[11.7, 23.6], [20.8, 31.6]]) {
    const y = wingY(z) - 1.95, T = g => { g.translate(x0, y, z); return g; };
    engParts.push(T(lathe([[0.9, 1.08], [0.25, 1.1], [0.02, 1.17], [0, 1.24], [0.12, 1.33], [0.7, 1.4], [2.0, 1.38], [3.1, 1.24], [3.75, 1.08], [3.7, 0.98], [3.2, 0.95]])));
    engParts.push(T(lathe([[3.2, 0.82], [4.2, 0.74], [5.0, 0.56], [4.95, 0.5], [4.6, 0.48]])));
    engParts.push(T(lathe([[4.6, 0.36], [5.2, 0.3], [5.9, 0.03]])));
    const fan = new THREE.CircleGeometry(1.09, 36); fan.rotateY(-Math.PI / 2); fan.translate(x0 + 0.9, y, z); fanParts.push(fan);
    const sp = lathe([[0.45, 0.02], [0.7, 0.2], [0.9, 0.27]], 14); sp.translate(x0, y, z); engParts.push(sp);
    // pylon
    const py = airfoilLoft([{ le: [x0 + 0.5, y + 1.25, z], chord: 6.2, tc: 0.07, th: [0, 0, 1], camber: 0 }, { le: [x0 + 2.4, wingY(z) + 0.05, z], chord: 6.0, tc: 0.06, th: [0, 0, 1], camber: 0 }], 2, 8);
    engParts.push(py);
  }
  const fanTex = canvasTex(256, 256, (c) => {
    c.fillStyle = '#05060a'; c.fillRect(0, 0, 256, 256); c.translate(128, 128);
    for (let i = 0; i < 38; i++) { c.rotate(Math.PI * 2 / 38); const g = c.createLinearGradient(0, -8, 0, 8); g.addColorStop(0, '#0a0c12'); g.addColorStop(0.5, '#59606d'); g.addColorStop(1, '#0a0c12'); c.fillStyle = g; c.beginPath(); c.moveTo(30, -2); c.quadraticCurveTo(80, -14, 126, -4); c.lineTo(126, 6); c.quadraticCurveTo(80, -2, 30, 3); c.fill(); }
    c.fillStyle = '#c8ccd2'; c.beginPath(); c.arc(0, 0, 30, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 14, 0, 4); c.stroke();
  });
  // static wicks along the outer trailing edge, nacelle strakes
  for (let z = 21; z < 29.5; z += 1.05) { const teX = lerp(37, 48.45, (z - 11.5) / 18.1); const g = new THREE.CylinderGeometry(0.006, 0.01, 0.32, 5); g.rotateZ(Math.PI / 2); g.translate(teX + 0.14, wingY(z) + 0.02, z); canoes.push(g); }
  for (const [z, x0] of [[11.7, 23.6], [20.8, 31.6]]) { const g = new THREE.BoxGeometry(1.5, 0.02, 0.32); g.applyMatrix4(mat([x0 + 1.6, wingY(z) - 1.25, z - 1.12], [0.9, 0, 0])); canoes.push(g); }
  const wingGeo = merge([wl, wlet]); wingGeo.computeVertexNormals();
  const eng = merge([...engParts, ...canoes]); eng.computeVertexNormals();
  const fanG = merge(fanParts);
  const pivot = [0, -1.35, 3.2];
  out.wings = [];
  for (const s of [1, -1]) {
    const grp = new THREE.Group(); grp.position.set(pivot[0], pivot[1], pivot[2] * s);
    const a = s > 0 ? wingGeo.clone() : mirrorZ(wingGeo), b = s > 0 ? eng.clone() : mirrorZ(eng), f = s > 0 ? fanG.clone() : mirrorZ(fanG);
    for (const g of [a, b, f]) g.translate(-pivot[0], -pivot[1], -pivot[2] * s);
    grp.add(new THREE.Mesh(a, M.wing), new THREE.Mesh(b, M.nacelle), new THREE.Mesh(f, new THREE.MeshBasicMaterial({ map: fanTex })));
    { const mk = (z0, x0, z1, x1, chord, top) => { const zm = (z0 + z1) / 2, xm = (x0 + x1) / 2, len = Math.hypot(z1 - z0, x1 - x0), yaw = Math.atan2(x1 - x0, z1 - z0), g = new THREE.Group();
        g.position.set(xm - chord - pivot[0], wingY(zm) - pivot[1] + (top ? 0.24 : -0.02) * (1 - (zm - 3.2) / 40), zm * s - pivot[2] * s); g.rotation.y = -yaw * s;
        const m = new THREE.Mesh(new THREE.BoxGeometry(chord, top ? 0.05 : 0.14, len * 0.96), M.wing); m.position.x = chord / 2; g.add(m); grp.add(g); return g; };
      const fl = [mk(3.6, 36.25, 11.2, 36.95, 2.3), mk(11.9, 37.2, 20.2, 42.5, 1.9)], sp = [mk(6, 35.0, 11, 35.5, 1.5, true), mk(12.2, 35.7, 19.5, 40.4, 1.3, true)]; let fk = 0, sk = 0;
      updaters.push((dt) => { fk += clamp(state.flaps / 30 - fk, -dt * 0.12, dt * 0.12); sk += clamp((state.spoilers ? 1 : 0) - sk, -dt * 1.5, dt * 1.5);
        for (const g of fl) { g.rotation.z = -fk * 0.62; g.children[0].position.x = g.children[0].geometry.parameters.width / 2 + fk * 0.7; g.visible = fk > 0.005; } for (const g of sp) { g.rotation.z = sk * 0.75; g.visible = sk > 0.01; } }); }
    exterior.add(grp); out.wings.push(grp);
  }
  // wing-body fairing
  const fair = new THREE.SphereGeometry(1, 24, 14); fair.applyMatrix4(mat([29.5, -1.75, 0], [0, 0, 0], [12.5, 1.25, 3.9]));
  exterior.add(new THREE.Mesh(fair, M.belly));

  // --- real skin joints, door gaps and rivets (modelled, not painted)
  { const Pn = (x, y, sd, o) => { const n = normalAt(x, y, sd), w = hw(x, y); return [x + n[0] * o, y + n[1] * o, sd * w + n[2] * o]; }, q = [], rivP = [], rivN = [];
    const ringPts = (x, sd) => { const r = rowsOuter(x), out = []; for (let j = 0; j < r.length - 1; j++) for (let k = 0; k < 3; k++) out.push(lerp(r[j], r[j + 1], k / 3)); out.push(r[r.length - 1]); return out; };
    for (let x = 4.064; x < L - 2; x += 2.032) for (const sd of [1, -1]) { const ys = ringPts(x, sd);
      for (let j = 0; j < ys.length - 1; j++) { const a0 = Pn(x - 0.003, ys[j], sd, 0.0015), a1 = Pn(x + 0.003, ys[j], sd, 0.0015), b1 = Pn(x + 0.003, ys[j + 1], sd, 0.0015), b0 = Pn(x - 0.003, ys[j + 1], sd, 0.0015); q.push(sd > 0 ? [a0, a1, b1, b0] : [a0, b0, b1, a1]);
        const len = Math.hypot(ys[j + 1] - ys[j], hw(x, ys[j + 1]) - hw(x, ys[j])), n = Math.max(1, Math.round(len / 0.09)); for (let k = 0; k < n; k++) { const y = lerp(ys[j], ys[j + 1], k / n); for (const dx of [-0.022, 0.022]) { rivP.push(Pn(x + dx, y, sd, 0.0005)); rivN.push(normalAt(x, y, sd)); } } } }
    const lap = (y, x0, x1, sd) => { for (let x = x0; x < x1; x += 0.5) { const xe = Math.min(x1, x + 0.5); if (hw(x, y) < 0.3 || hw(xe, y) < 0.3) continue; const a0 = Pn(x, y - 0.003, sd, 0.0015), a1 = Pn(xe, y - 0.003, sd, 0.0015), b1 = Pn(xe, y + 0.003, sd, 0.0015), b0 = Pn(x, y + 0.003, sd, 0.0015); q.push(sd > 0 ? [a0, a1, b1, b0] : [a0, b0, b1, a1]); } };
    const gap = (x, y0, y1, w, sd) => { const g = 0.006, xa = x - w / 2, xb = x + w / 2, seg = (pa, pb, horiz) => { const n = 8; for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, ax = lerp(pa[0], pb[0], t0), ay = lerp(pa[1], pb[1], t0), bx = lerp(pa[0], pb[0], t1), by = lerp(pa[1], pb[1], t1);
          const c = horiz ? [Pn(ax, ay - g, sd, 0.002), Pn(bx, by - g, sd, 0.002), Pn(bx, by + g, sd, 0.002), Pn(ax, ay + g, sd, 0.002)] : [Pn(ax - g, ay, sd, 0.002), Pn(ax + g, ay, sd, 0.002), Pn(bx + g, by, sd, 0.002), Pn(bx - g, by, sd, 0.002)]; q.push(c, [c[0], c[3], c[2], c[1]]);
          if (k % 1 === 0) for (const o of [-0.03, 0.03]) { const rx = horiz ? ax : ax + o, ry = horiz ? ay + o : ay; rivP.push(Pn(rx, ry, sd, 0.0005)); rivN.push(normalAt(rx, ry, sd)); } } };
      seg([xa, y0], [xa, y1], false); seg([xb, y0], [xb, y1], false); seg([xa, y0], [xb, y0], true); seg([xa, y1], [xb, y1], true);
      const h = Pn(x, (y0 + y1) / 2, sd, 0.004), hb = new THREE.BoxGeometry(0.24, 0.07, 0.012); hb.lookAt(new THREE.Vector3(...normalAt(x, (y0 + y1) / 2, sd))); hb.translate(h[0], h[1], h[2]); doorBits.push(hb); };
    const doorBits = [];
    for (const sd of [1, -1]) { for (const y of [-1.6, -0.2, 2.1, 3.0, 4.4]) lap(y, 1.5, L - 1.5, sd); for (const d of DOORS) gap(d, 0.02, 1.95, 1.07, sd); gap(UP_DOOR, UF + 0.02, UF + 1.85, 1.07, sd); }
    gap(8.0, -2.0, -1.0, 2.2, -1); gap(40.5, -2.0, -1.0, 2.6, -1);
    const jm = new THREE.Mesh(quadsGeom(q), M.joint); jm.name = 'joints'; root.add(jm); root.add(new THREE.Mesh(merge(doorBits), M.fitting));
    const rg = new THREE.ConeGeometry(0.0045, 0.0018, 5); rg.translate(0, 0.0009, 0); const riv = new THREE.InstancedMesh(rg, M.rivet, rivP.length), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    rivP.forEach((p, i) => { qq.setFromUnitVectors(up, v.set(...rivN[i])); m4.compose(new THREE.Vector3(...p), qq, one); riv.setMatrixAt(i, m4); }); riv.name = 'rivets'; root.add(riv); out.rivets = rivP.length; }
  // --- small fuselage fittings: blade antennas, pitot probes, wipers, tail wicks
  const fit = [];
  for (const x of [11.5, 19.5, 30.5, 44]) { const g = new THREE.BoxGeometry(0.42, 0.34, 0.025); g.applyMatrix4(mat([x, prof(x).top + 0.14, 0], [0, 0, -0.5])); fit.push(g); }
  for (const x of [15, 27, 38]) { const g = new THREE.BoxGeometry(0.38, 0.3, 0.025); g.applyMatrix4(mat([x, prof(x).yb - 0.12, 0], [0, 0, 0.5])); fit.push(g); }
  for (const s of [1, -1]) {
    for (const y of [1.25, 1.75]) { const g = new THREE.CylinderGeometry(0.012, 0.018, 0.26, 6); g.rotateZ(Math.PI / 2); g.translate(3.05, y, s * (hw(3.2, y) + 0.07)); fit.push(g); const b = new THREE.BoxGeometry(0.08, 0.03, 0.09); b.translate(3.17, y, s * (hw(3.2, y) + 0.03)); fit.push(b); }
    { const y = 3.52, z = s * 0.55, g = new THREE.BoxGeometry(0.03, 0.03, 0.62); g.applyMatrix4(mat([2.72, y + 0.02, z], [0, s * 0.25, s * 0.08])); fit.push(g); }
    for (let z = 6; z < 10.6; z += 1.1) { const t = (z - 0.4) / 10.7, g = new THREE.CylinderGeometry(0.006, 0.01, 0.3, 5); g.rotateZ(Math.PI / 2); g.translate(lerp(65.6, 69.3, t) + 0.13, lerp(3.15, 4.45, t), s * z); fit.push(g); }
  }
  exterior.add(new THREE.Mesh(merge(fit), M.fitting));
  // --- landing gear: nose gear, two wing gears and two body gears, sixteen main wheels. Shown when the gear is down.
  { const parts = [], tyres = [], Yw = -5.0 + 0.62, wheel = (x, z) => { const g = new THREE.CylinderGeometry(0.62, 0.62, 0.42, 18); g.rotateX(Math.PI / 2); g.translate(x, Yw, z); tyres.push(g); const h = new THREE.CylinderGeometry(0.3, 0.3, 0.44, 12); h.rotateX(Math.PI / 2); h.translate(x, Yw, z); parts.push(h); };
    const leg = (x, z, top) => { const g = new THREE.CylinderGeometry(0.16, 0.2, top - Yw, 10); g.translate(x, (top + Yw) / 2, z); parts.push(g); };
    leg(7.6, 0, -1.9); for (const z of [-0.45, 0.45]) { const g = new THREE.CylinderGeometry(0.5, 0.5, 0.36, 16); g.rotateX(Math.PI / 2); g.translate(7.6, -5.0 + 0.5, z); tyres.push(g); }
    for (const [x, z] of [[30.4, 5.5], [30.4, -5.5], [33.6, 1.9], [33.6, -1.9]]) { leg(x, z, -1.6); const b = new THREE.BoxGeometry(1.9, 0.22, 0.3); b.translate(x, Yw, z); parts.push(b); for (const dx of [-0.75, 0.75]) for (const dz of [-0.56, 0.56]) wheel(x + dx, z + dz); }
    const gear = new THREE.Group(); gear.add(new THREE.Mesh(merge(parts), M.fitting), new THREE.Mesh(merge(tyres), M.tyre)); gear.visible = false; exterior.add(gear); let k = 0;
    updaters.push((dt) => { k = clamp(k + (state.gear ? 1 : -1) * dt / 3.5, 0, 1); gear.visible = k > 0.02; gear.scale.y = 0.25 + 0.75 * k; gear.position.y = -2.0 * (1 - k) * 0.75; }); }
  // --- empennage
  M.fin.map = finTex();
  const fin = airfoilLoft([{ le: [54.0, 3.3, 0], chord: 11.2, tc: 0.1, th: [0, 0, 1] }, { le: [56.2, 4.6, 0], chord: 9.4, tc: 0.1, th: [0, 0, 1] }, { le: [65.6, 14.3, 0], chord: 4.0, tc: 0.09, th: [0, 0, 1] }], 5, 12);
  fin.computeVertexNormals(); exterior.add(new THREE.Mesh(fin, M.fin));
  const stab = airfoilLoft([{ le: [58.0, 3.15, 0.4], chord: 7.6, tc: 0.1, th: [0, 1, 0] }, { le: [66.4, 4.45, 11.1], chord: 2.9, tc: 0.09, th: [0, 1, 0] }], 8, 12);
  const stabs = merge([stab, mirrorZ(stab)]); stabs.computeVertexNormals(); exterior.add(new THREE.Mesh(stabs, M.wing));

  // --- exterior lights
  const gt = glowTex(), lights = new THREE.Group(); exterior.add(lights);
  const spr = (col, size, x, y, z) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, color: col, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.scale.setScalar(size); s.position.set(x, y, z); lights.add(s); return s; };
  const tipX = wingLE(29.6) + 3.2, tipY = wingY(29.6) + 0.3;
  const navL = spr(0xff2020, 2.2, tipX - 2.6, tipY - 0.2, 29.9), navR = spr(0x20ff50, 2.2, tipX - 2.6, tipY - 0.2, -29.9), navT = spr(0xffffff, 1.6, 68.7, 3.4, 0);
  const stL = spr(0xffffff, 9, tipX - 2.2, tipY - 0.2, 30.0), stR = spr(0xffffff, 9, tipX - 2.2, tipY - 0.2, -30.0), stT = spr(0xffffff, 6, 68.8, 3.3, 0);
  const bcT = spr(0xff1808, 5, 27, 5.6, 0), bcB = spr(0xff1808, 5, 30, -3.1, 0);
  const ldL = spr(0xfff4d8, 14, 22.6, -1.2, 4.2), ldR = spr(0xfff4d8, 14, 22.6, -1.2, -4.2);
  updaters.push((dt, t) => {
    const ph = t % 1.25, strobe = state.strobe && (ph < 0.05 || (ph > 0.14 && ph < 0.19));
    stL.visible = stR.visible = stT.visible = strobe;
    navL.visible = navR.visible = navT.visible = state.nav;
    const b = state.beacon ? Math.max(0, Math.sin(t * Math.PI * 2 / 1.1)) ** 6 : 0; bcT.material.opacity = bcB.material.opacity = b;
    ldL.visible = ldR.visible = state.landing;
    M.fin.emissiveIntensity = state.logo ? 0.55 : 0; M.wing.emissiveIntensity = state.wingLt ? 0.12 : 0;
    const fx = Math.sin(t * 0.7) * 0.0022 + Math.sin(t * 1.9 + 1) * 0.0011;
    out.wings[0].rotation.x = -fx; out.wings[1].rotation.x = fx;
  });
  return out;
}
