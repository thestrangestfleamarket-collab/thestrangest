// Cabin interior: both passenger decks, seats, bins, monuments, stairs.
import { THREE, clamp, lerp, merge, mat, box, cyl, extrudeZ, loftX, quad, canvasTex, rnd } from './util.js';
import { state, updaters, addObstacle, addInteract, addHeight, platforms, ToggleSet, springObj, emit } from './sys.js';
import { addSpot } from './lighting.js';
import { makeCurtains, makeLoose, makeCarts } from './physics.js';
import { makeFluid } from './fluid.js';
import { wallZ, belts, prof, UF, CAB_X0, CAB_X1, UP_X1, CK_X1, DOORS, UP_DOOR } from './airframe.js';

export const STAIR = { x0: 19.4, x1: 22.6, z0: 0.15, z1: 0.93 };   // base at x0 (door 2 cross-aisle), climbs aft to x1
export const seats = [];
const G = {};                       // static geometry buckets by material name
const add = (m, g) => { (G[m] = G[m] || []).push(g); return g; };
const R = rnd(747);
const X_AXIS = new THREE.Vector3(1, 0, 0), Y_AXIS = new THREE.Vector3(0, 1, 0), Z_AXIS = new THREE.Vector3(0, 0, 1);
const CLAMP = { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping };

function label(text, w, h, bg, fg, font) {
  return canvasTex(w, h, (c) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; c.font = font || `600 ${h * 0.55}px Helvetica, Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + 1); }, CLAMP);
}
function bulkhead(x, y0, y1, face, zLimit = 99, off = 0) {
  const pos = [], uv = [], n = 8;
  for (let i = 0; i < n; i++) {
    const ya = lerp(y0, y1, i / n), yb = lerp(y0, y1, (i + 1) / n), wa = Math.min(zLimit, wallZ(x, ya) + off), wb = Math.min(zLimit, wallZ(x, yb) + off);
    const a = [x, ya, -wa], b = [x, ya, wa], c = [x, yb, wb], d = [x, yb, -wb];
    for (const p of (face > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c])) { pos.push(...p); uv.push(p[2], p[1]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
function floorStrip(x0, x1, y, wFn, zMin = -99, zMax = 99) {
  const pos = [], uv = [], n = Math.max(1, Math.ceil((x1 - x0) / 0.5));
  for (let i = 0; i < n; i++) {
    const xa = lerp(x0, x1, i / n), xb = lerp(x0, x1, (i + 1) / n);
    const a = [xa, y, Math.max(zMin, -wFn(xa))], b = [xb, y, Math.max(zMin, -wFn(xb))], c = [xb, y, Math.min(zMax, wFn(xb))], d = [xa, y, Math.min(zMax, wFn(xa))];
    for (const p of [a, d, c, a, c, b]) { pos.push(...p); uv.push(p[0] * 1.6, p[2] * 1.6); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
const range = (x0, x1, n) => Array.from({ length: n + 1 }, (_, i) => lerp(x0, x1, i / n));
// Soft upholstered / moulded solid: superellipse sections lofted along a path in the x-y plane.
// sec: {p:[x,y], n:[nx,ny] (front direction), ht, hw, pw, dish, zc}
export function softLoft(secs, ring = 10) {
  const pos = [], uv = [], idx = []; let len = 0;
  secs.forEach((s, i) => {
    if (i) len += Math.hypot(s.p[0] - secs[i - 1].p[0], s.p[1] - secs[i - 1].p[1]);
    const pw = s.pw || 3, n = s.n || [0, 1];
    for (let k = 0; k <= ring; k++) {
      const th = k / ring * Math.PI * 2, cz = Math.cos(th), sn = Math.sin(th);
      const z = s.hw * Math.sign(cz) * Math.pow(Math.abs(cz), 2 / pw); let d = s.ht * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / pw);
      if (d > 0 && s.dish) d -= s.dish * (1 - (z / s.hw) ** 2);
      pos.push(s.p[0] + d * n[0], s.p[1] + d * n[1], z + (s.zc || 0)); uv.push(k / ring * 2, len * 2.5);
    }
  });
  const W = ring + 1;
  for (let i = 0; i < secs.length - 1; i++) for (let k = 0; k < ring; k++) { const a = i * W + k, b = a + 1, c = a + W + 1, d = a + W; idx.push(a, d, c, a, c, b); }
  for (const [i, flip] of [[0, false], [secs.length - 1, true]]) { const c = pos.length / 3, s = secs[i]; pos.push(s.p[0], s.p[1], s.zc || 0); uv.push(0.5, 0.5); for (let k = 0; k < ring; k++) flip ? idx.push(c, i * W + k + 1, i * W + k) : idx.push(c, i * W + k, i * W + k + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const latheY = (pts, x, y, z, seg = 16, sc) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg); if (sc) g.scale(sc[0], sc[1], sc[2]); g.translate(x, y, z); return g; };

// ---------------------------------------------------------------------------
export async function init(app) {
  const { scene, M, air } = app;
  const root = new THREE.Group(); root.name = 'cabin'; scene.add(root);
  const inst = (geom, material, n) => { const m = new THREE.InstancedMesh(geom, material, n); m.count = 0; root.add(m); return m; };
  const push = (im, mtx) => { im.setMatrixAt(im.count++, mtx); };
  const fin = (...ims) => { for (const im of ims) { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); } };

  // ===== floors & bulkheads =====
  const wMain = x => wallZ(x, 0.02) + 0.05, wUp = x => wallZ(x, UF) + 0.05;
  add('carpet', floorStrip(CAB_X0, CAB_X1, 0, wMain));
  add('carpet', floorStrip(2.2, STAIR.x0, UF, wUp));
  add('carpet', floorStrip(STAIR.x0, STAIR.x1, UF, wUp, -99, STAIR.z0));
  add('carpet', floorStrip(STAIR.x0, STAIR.x1, UF, wUp, STAIR.z1, 99));
  add('carpet', floorStrip(STAIR.x1, UP_X1, UF, wUp));
  add('laminate', bulkhead(CAB_X0, 0, 2.4, 1)); add('laminate', bulkhead(CAB_X1, 0, 2.4, -1));
  add('laminate', bulkhead(UP_X1, UF, prof(UP_X1).top - 0.12, -1));

  // ===== main deck ceiling / overhead bins =====
  const W = x => wallZ(x, 1.82);
  const zones = [
    { x0: CAB_X0, x1: 9.0 }, { x0: 9.0, x1: 11.6 }, { x0: 11.6, x1: 18.2, out: 1, ctr: 1 },
    { x0: 18.2, x1: STAIR.x0 }, { x0: STAIR.x0, x1: STAIR.x1, hole: 1 }, { x0: STAIR.x1, x1: 23.0 },
    { x0: 23.0, x1: 30.0, out: 1, ctr: 1 }, { x0: 30.0, x1: 33.6 }, { x0: 33.6, x1: 38.9, out: 1, ctr: 1 },
    { x0: 38.9, x1: 41.3 }, { x0: 41.3, x1: 54.5, out: 1, ctr: 1 }, { x0: 54.5, x1: CAB_X1 },
  ];
  const doorGeom = (dy, dz, bulge, len) => { const pts = []; for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push([dy * t, dz * t + bulge * Math.sin(Math.PI * t)]); } return loftX(() => pts, [-len / 2, len / 2]); };
  const BL = 1.0;
  const outDoor = merge([doorGeom(-0.61, 0.20, -0.07, BL), box(0.9, 0.018, 0.014, 0, -0.5, 0.145, [-0.3, 0, 0]), box(0.94, 0.006, 0.006, 0, -0.06, -0.005), box(0.94, 0.006, 0.006, 0, -0.585, 0.186)]), ctrDoor = merge([doorGeom(-0.5, -0.05, 0.045, BL), box(0.9, 0.018, 0.014, 0, -0.4, -0.028, [0.1, 0, 0]), box(0.94, 0.006, 0.006, 0, -0.05, 0.012)]);
  const latchG = merge([box(0.13, 0.03, 0.012, 0, 0, 0), box(0.09, 0.012, 0.02, 0, -0.012, 0.004)]);
  const outLatch = latchG.clone().applyMatrix4(mat([0, -0.56, 0.176], [-0.3, 0, 0])), ctrLatch = latchG.clone().applyMatrix4(mat([0, -0.45, -0.042], [0.1, 0, 0]));
  const imOut = inst(outDoor, M.binDoor, 220), imOutL = inst(outLatch, M.chrome, 220), imCtr = inst(ctrDoor, M.binDoor, 160), imCtrL = inst(ctrLatch, M.chrome, 160);
  const outSet = new ToggleSet([imOut, imOutL], { k: 70, c: 9 }), ctrSet = new ToggleSet([imCtr, imCtrL], { k: 70, c: 9 });
  const cap = (x, pts, s, m = 'bin') => {
    for (let i = 1; i < pts.length - 1; i++) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([x, pts[0][0], pts[0][1] * s, x, pts[i][0], pts[i][1] * s, x, pts[i + 1][0], pts[i + 1][1] * s], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 2)); g.computeVertexNormals(); add(m, g); }
  };
  for (const z of zones) {
    const n = Math.max(1, Math.round((z.x1 - z.x0) / 1.016)), xs = range(z.x0, z.x1, n);
    for (const s of [1, -1]) {
      const S = p => p.map(([y, zz]) => [y, zz * s]);
      if (z.out) {
        add('bin', loftX(x => S([[1.82, W(x)], [1.72, W(x) - 0.03], [1.66, W(x) - 0.72], [1.71, W(x) - 0.72]]), xs, s < 0));
        add('binIn', loftX(x => S([[1.71, W(x) - 0.72], [1.75, W(x) - 0.06], [2.27, W(x) - 0.2], [2.27, W(x) - 0.92]]), xs, s < 0));
        add('ceiling', loftX(x => S([[2.27, W(x) - 0.92], [2.3, W(x) - 0.93], [2.38, W(x) - 1.04], [2.38, z.ctr ? 1.0 : 0]]), xs, s < 0));
        add('wash', loftX(x => S([[2.372, W(x) - 1.06], [2.372, W(x) - 1.15]]), xs, s < 0));
        add('sideWash', loftX(x => S([[1.712, W(x) - 0.05], [1.706, W(x) - 0.11]]), xs, s < 0));
        for (const xe of [z.x0, z.x1]) cap(xe, [[1.82, W(xe)], [1.72, W(xe) - 0.03], [1.66, W(xe) - 0.72], [2.27, W(xe) - 0.92], [2.38, W(xe) - 1.04], [2.38, W(xe) - 0.2]], s);
        for (let i = 0; i < n; i++) {
          const xm = (xs[i] + xs[i + 1]) / 2, len = xs[i + 1] - xs[i] - 0.012, w = W(xm), yaw = -Math.atan(s * (W(xs[i + 1]) - W(xs[i])) / (xs[i + 1] - xs[i]));
          const id = outSet.add(mat([xm, 2.27, (w - 0.92) * s], [0, yaw, 0], [len / BL, 1, s]), 'rot', X_AXIS, 1.72);
          addInteract([xs[i], 1.6, Math.min(s * (w - 1.0), s * (w - 0.6))], [xs[i + 1], 2.3, Math.max(s * (w - 1.0), s * (w - 0.6))], 'Overhead bin', () => { emit('sfx', { name: outSet.toggle(id) ? 'latch' : 'bin_close', x: xm }); });
        }
      } else {
        const zEnd = z.hole ? (s > 0 ? STAIR.z1 : -STAIR.z0) : 0;
        add('ceiling', loftX(x => S([[1.82, W(x)], [1.95, W(x) - 0.03], [2.2, W(x) - 0.2], [2.34, W(x) - 0.5], [2.38, W(x) - 0.8], [2.38, zEnd]]), xs, s < 0));
        add('wash', loftX(x => S([[2.372, W(x) - 0.86], [2.372, W(x) - 0.96]]), xs, s < 0));
      }
      if (z.ctr) {
        add('ceiling', loftX(() => S([[2.38, 1.0], [2.33, 1.0]]), xs, s < 0));
        add('binIn', loftX(() => S([[2.33, 1.0], [2.33, 0.02], [1.85, 0.02], [1.85, 0.95]]), xs, s < 0));
        add('bin', loftX(() => S([[1.85, 0.95], [1.80, 0.95], [1.80, 0]]), xs, s < 0));
        for (const xe of [z.x0, z.x1]) cap(xe, [[2.38, 0], [2.38, 1.0], [2.3, 1.0], [1.80, 0.95], [1.80, 0]], s);
        for (let i = 0; i < n; i++) {
          const xm = (xs[i] + xs[i + 1]) / 2, len = xs[i + 1] - xs[i] - 0.012;
          const id = ctrSet.add(mat([xm, 2.30, 1.0 * s], [0, 0, 0], [len / BL, 1, s]), 'rot', X_AXIS, -1.6);
          addInteract([xs[i], 1.78, s > 0 ? 0.6 : -1.05], [xs[i + 1], 2.32, s > 0 ? 1.05 : -0.6], 'Overhead bin', () => { emit('sfx', { name: ctrSet.toggle(id) ? 'latch' : 'bin_close', x: xm }); });
        }
      }
    }
  }
  { const seams = [], slats = [], fit = [];
    for (const z of zones) { const n = Math.max(1, Math.round((z.x1 - z.x0) / 1.016)), xs = range(z.x0, z.x1, n);
      for (let i = 0; i < n; i++) { const xm = (xs[i] + xs[i + 1]) / 2; for (const sd of [1, -1]) { const zo = sd * (z.out ? W(xm) - 1.5 : W(xm) - 1.25), hw2 = z.out ? 0.45 : 0.28;
          if (z.hole && sd > 0) continue; seams.push(box(0.006, 0.004, 2 * hw2, xs[i], 2.378, zo));
          for (let k = 0; k < 7; k++) slats.push(box(0.2, 0.006, 0.008, xm - 0.2, 2.377, zo - 0.045 + k * 0.015)); fit.push(cyl(0.022, 0.022, 0.006, xm + 0.25, 2.377, zo, null, 12)); } } }
    add('black', merge(slats)); add('darkPlastic', merge(seams)); add('chrome', merge(fit));
    const wx = []; for (let x = CAB_X0 + 1.016; x < CAB_X1 - 0.5; x += 1.016) if (!DOORS.some(d => Math.abs(x - d) < 0.62)) wx.push(x);
    for (const sd of [1, -1]) { for (const x of wx) add('darkPlastic', loftX(xx => [0.4, 0.8, 1.25, 1.52, 1.8].map(y => [y, sd * (wallZ(xx, y) - 0.003)]), [x - 0.004, x + 0.004], sd < 0));
      const lx = range(CAB_X0, CAB_X1, 110);
      add('kick', loftX(xx => [0.0, 0.13, 0.26, 0.386].map(y => [y, sd * (wallZ(xx, y) - 0.005)]), lx, sd < 0));
      add('seatShell', loftX(xx => [[0.385, sd * (wallZ(xx, 0.385) - 0.004)], [0.4, sd * (wallZ(xx, 0.4) - 0.012)], [0.415, sd * (wallZ(xx, 0.415) - 0.004)]], lx, sd < 0));
      for (const y of [0.16, 0.2, 0.24]) add('black', loftX(xx => [[y - 0.008, sd * (wallZ(xx, y) - 0.009)], [y + 0.008, sd * (wallZ(xx, y) - 0.009)]], lx, sd < 0)); } }
  imOut.count = imOutL.count = outSet.items.length; imCtr.count = imCtrL.count = ctrSet.items.length; fin(imOut, imOutL, imCtr, imCtrL);

  // ===== seats =====
  const SL = 0.2143, tl = Math.hypot(SL, 1), T = [SL / tl, 1 / tl], FN = [-T[1], T[0]];           // back slope tangent / front normal
  const B0 = [0.235, 0.455], bp = (s, off = 0) => [B0[0] + T[0] * s + FN[0] * off, B0[1] + T[1] * s + FN[1] * off];
  const HX = 0.2, HY = 0.44, rel = g => g.translate(-HX, -HY, 0);
  const cushG = softLoft([
    { p: [-0.275, 0.415], ht: 0.03, hw: 0.2 }, { p: [-0.24, 0.425], ht: 0.055, hw: 0.218, pw: 3.5 }, { p: [-0.05, 0.42], ht: 0.062, hw: 0.222, pw: 4, dish: 0.012 }, { p: [0.12, 0.415], ht: 0.058, hw: 0.222, pw: 4, dish: 0.014 }, { p: [0.2, 0.41], ht: 0.04, hw: 0.215 },
  ], 12);
  const backFabG = rel(merge([
    softLoft([{ p: bp(-0.02), n: FN, ht: 0.03, hw: 0.205 }, { p: bp(0.06), n: FN, ht: 0.05, hw: 0.22, pw: 3.5, dish: 0.012 }, { p: bp(0.2), n: FN, ht: 0.056, hw: 0.224, pw: 3.5, dish: 0.02 }, { p: bp(0.4), n: FN, ht: 0.048, hw: 0.224, pw: 3.5, dish: 0.022 }, { p: bp(0.56), n: FN, ht: 0.042, hw: 0.22, pw: 3.5, dish: 0.012 }, { p: bp(0.69), n: FN, ht: 0.032, hw: 0.2 }, { p: bp(0.72), n: FN, ht: 0.015, hw: 0.17 }], 12),
    softLoft([{ p: bp(0.5, 0.045), n: FN, ht: 0.018, hw: 0.12 }, { p: bp(0.54, 0.05), n: FN, ht: 0.03, hw: 0.165, pw: 2.6, dish: 0.022 }, { p: bp(0.64, 0.05), n: FN, ht: 0.03, hw: 0.165, pw: 2.6, dish: 0.022 }, { p: bp(0.69, 0.045), n: FN, ht: 0.016, hw: 0.12 }], 10),
  ]));
  const backX = y => bp((y - B0[1]) / T[1], -0.062)[0];          // rear surface of the shell at height y
  const backShellG = rel(merge([
    softLoft([{ p: bp(-0.07, -0.045), n: FN, ht: 0.012, hw: 0.2, pw: 6 }, { p: bp(0.0, -0.05), n: FN, ht: 0.014, hw: 0.232, pw: 6 }, { p: bp(0.62, -0.05), n: FN, ht: 0.014, hw: 0.232, pw: 6 }, { p: bp(0.72, -0.04), n: FN, ht: 0.012, hw: 0.19, pw: 4 }], 10),
    box(0.016, 0.018, 0.05, backX(0.82) + 0.006, 0.82, 0),                               // tray latch
    cyl(0.011, 0.011, 0.012, backX(0.82) + 0.016, 0.82, 0, [0, 0, Math.PI / 2], 8),
    box(0.03, 0.13, 0.37, backX(0.5) + 0.012, 0.5, 0, [0, 0, -Math.atan(SL)]),            // literature pocket
    box(0.014, 0.17, 0.27, backX(0.97) + 0.004, 0.97, 0, [0, 0, -Math.atan(SL)]),         // screen bezel
  ]));
  const pocketG = rel(merge([softLoft([{ p: bp(0.545, 0.074), n: FN, ht: 0.003, hw: 0.11 }, { p: bp(0.56, 0.077), n: FN, ht: 0.004, hw: 0.125, pw: 6 }, { p: bp(0.675, 0.077), n: FN, ht: 0.004, hw: 0.125, pw: 6 }, { p: bp(0.69, 0.072), n: FN, ht: 0.003, hw: 0.11 }], 8)]));
  const litG = k => rel(k ? box(0.004, 0.05, 0.3, backX(0.585) + 0.016, 0.585, 0.01, [0, 0, -Math.atan(SL)]) : box(0.004, 0.035, 0.2, backX(0.58) + 0.022, 0.58, -0.04, [0, 0, -Math.atan(SL)]));
  const arm = z => softLoft([{ p: [-0.27, 0.6], ht: 0.012, hw: 0.022, zc: z }, { p: [-0.23, 0.628], ht: 0.022, hw: 0.028, zc: z, pw: 4 }, { p: [0.12, 0.632], ht: 0.022, hw: 0.028, zc: z, pw: 4 }, { p: [0.2, 0.625], ht: 0.014, hw: 0.024, zc: z }], 8);
  const shroud = z => extrudeZ([[-0.21, 0.34], [-0.25, 0.44], [-0.22, 0.6], [0.14, 0.61], [0.23, 0.46], [0.2, 0.3], [-0.12, 0.29]], 0.022, 0.004).translate(0, 0, z);
  const armG = arm(0).translate(-0.2, -0.63, 0);
  const shellG = merge([shroud(0.236), shroud(-0.236), box(0.44, 0.035, 0.43, -0.03, 0.352, 0), cyl(0.011, 0.011, 0.008, -0.12, 0.652, -0.236, null, 8), box(0.3, 0.05, 0.36, -0.02, 0.3, 0)]);
  const metalG = merge([
    box(0.035, 0.3, 0.03, -0.17, 0.16, 0.2, [0, 0, 0.12]), box(0.035, 0.3, 0.03, 0.15, 0.16, 0.2, [0, 0, -0.12]), box(0.035, 0.3, 0.03, -0.17, 0.16, -0.2, [0, 0, 0.12]), box(0.035, 0.3, 0.03, 0.15, 0.16, -0.2, [0, 0, -0.12]),
    box(0.42, 0.025, 0.035, -0.01, 0.015, 0.2), box(0.42, 0.025, 0.035, -0.01, 0.015, -0.2), box(0.03, 0.03, 0.4, -0.15, 0.27, 0), box(0.03, 0.03, 0.4, 0.13, 0.27, 0),
    cyl(0.012, 0.012, 0.42, -0.2, 0.1, 0, [Math.PI / 2, 0, 0], 6),                         // baggage restraint bar
  ]);
  const scrY = 0.97, sx = backX(scrY) + 0.0125, sdy = 0.07, sdx = sdy * SL;
  const screenG = rel(quad([sx - sdx, scrY - sdy, 0.12], [sx - sdx, scrY - sdy, -0.12], [sx + sdx, scrY + sdy, -0.12], [sx + sdx, scrY + sdy, 0.12]));
  const trayG = merge([box(0.014, 0.23, 0.4, 0, 0.115, 0), box(0.004, 0.2, 0.37, -0.008, 0.115, 0)]); trayG.applyMatrix4(mat([0, 0, 0], [0, 0, -Math.atan(SL)]));
  const TRAY_H = [backX(0.57) + 0.009, 0.57];
  const strapG = box(0.17, 0.005, 0.042, -0.085, 0, 0), buckleG = merge([box(0.05, 0.012, 0.05, -0.175, 0.003, 0), box(0.02, 0.008, 0.03, -0.205, 0.003, 0)]);
  const NS = 460;
  const imCush = inst(cushG, M.fabricEco, NS), imBackF = inst(backFabG, M.fabricEco, NS), imBackS = inst(backShellG, M.seatShell, NS), imPocket = inst(pocketG, M.pillow, NS), imArm = inst(armG, M.seatShell, NS * 2), imShell = inst(shellG, M.seatShell, NS), imMetal = inst(metalG, M.frame747, NS), imTray = inst(trayG, M.plastic, NS);
  const imStrap = inst(strapG, M.belt, NS * 2), imBuckle = inst(buckleG, M.chrome, NS * 2);
  const ifeTex = canvasTex(256, 128, (c) => {
    c.fillStyle = '#06122b'; c.fillRect(0, 0, 256, 128);
    c.fillStyle = '#0d2a1d'; c.beginPath(); c.ellipse(60, 90, 70, 30, 0.3, 0, 7); c.fill(); c.beginPath(); c.ellipse(215, 40, 60, 34, -0.2, 0, 7); c.fill();
    c.strokeStyle = '#d2ab52'; c.lineWidth = 2; c.beginPath(); c.moveTo(30, 96); c.quadraticCurveTo(120, 10, 222, 44); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(148, 40, 4, 0, 7); c.fill();
    c.fillStyle = '#9fb0d8'; c.font = '11px Helvetica, Arial'; c.fillText('ALT 35,000 ft   GS 492 kt', 8, 14); c.fillText('HALCYON 747', 8, 122);
  });
  const imScr = inst(screenG, new THREE.MeshBasicMaterial({ map: ifeTex }), NS);
  { let acc = 0; updaters.push((dt, t) => { acc += dt; if (acc < 4) return; acc = 0; const c = ifeTex.userData.ctx, k = (t / 900) % 1;
    c.fillStyle = '#06122b'; c.fillRect(0, 0, 256, 128); c.fillStyle = '#0d2a1d'; c.beginPath(); c.ellipse(60, 90, 70, 30, 0.3, 0, 7); c.fill(); c.beginPath(); c.ellipse(215, 40, 60, 34, -0.2, 0, 7); c.fill();
    c.strokeStyle = '#d2ab52'; c.lineWidth = 2; c.beginPath(); c.moveTo(30, 96); c.quadraticCurveTo(120, 10, 222, 44); c.stroke();
    const u = 0.35 + 0.4 * k, px = (1 - u) * (1 - u) * 30 + 2 * u * (1 - u) * 120 + u * u * 222, py = (1 - u) * (1 - u) * 96 + 2 * u * (1 - u) * 10 + u * u * 44;
    c.fillStyle = '#fff'; c.beginPath(); c.arc(px, py, 4, 0, 7); c.fill();
    c.fillStyle = '#9fb0d8'; c.font = '11px Helvetica, Arial'; c.fillText('ALT ' + Math.round(state.alt).toLocaleString('en-US') + ' ft   HDG ' + String(Math.round(state.hdg)).padStart(3, '0'), 8, 14); c.fillText('HALCYON 747   GS 492 kt', 8, 122); ifeTex.needsUpdate = true; }); }
  const imLitA = inst(litG(0), M.paper, NS), imLitB = inst(litG(1), M.paper, NS), litSetA = new ToggleSet([imLitA], { k: 200, c: 30 }), litSetB = new ToggleSet([imLitB], { k: 200, c: 30 }); imLitA.frustumCulled = imLitB.frustumCulled = false;
  const recSet = new ToggleSet([imBackF, imBackS, imPocket, imScr], { k: 26, c: 8 }), traySet = new ToggleSet([imTray], { k: 90, c: 12 }), beltSet = new ToggleSet([imStrap, imBuckle], { k: 120, c: 13 });
  const COL = { eco: new THREE.Color(0x26406e), biz: new THREE.Color(0x56627a), first: new THREE.Color(0xc9a678) };
  const SCR_ON = new THREE.Color(0.5, 0.5, 0.5), SCR_OFF = new THREE.Color(0.012, 0.012, 0.014);
  // lit reading-light lenses (the beam itself is only seen where it lands)
  const lensG = new THREE.CircleGeometry(0.022, 12); lensG.rotateX(Math.PI / 2);
  const imLens = inst(lensG, new THREE.MeshBasicMaterial({ color: 0xfff0d0 }), 120); imLens.frustumCulled = false;
  const refreshLens = () => { imLens.count = 0; for (const r of seats) if (r.spot.on && imLens.count < 120) push(imLens, mat([r.lx + r.aim * 0.012, r.spot.pos[1] + 0.03, r.spot.pos[2]])); imLens.instanceMatrix.needsUpdate = true; };
  const armSet = new ToggleSet([imArm], { k: 70, c: 10 });
  const imHook = inst(merge([box(0.012, 0.04, 0.02, 0, 0.02, 0), box(0.016, 0.01, 0.02, 0.006, 0.04, 0)]), M.darkPlastic, NS), hookSet = new ToggleSet([imHook], { k: 160, c: 14 }); imHook.frustumCulled = false; app.vents = [];
  function seat(x, z, cls, fy = 0, yaw = 0, lowArm = true) {
    const sc = cls === 'eco' ? [1, 1, 1] : cls === 'biz' ? [1.12, 1.04, 1.16] : [1.25, 1.06, 1.3];
    const m = mat([x, fy, z], [0, yaw, 0], sc), i = seats.length, cy = Math.cos(yaw), sy = Math.sin(yaw);
    push(imCush, m); imCush.setColorAt(i, COL[cls]); push(imShell, m); push(imMetal, m);
    const P = (lx, ly, lz = 0) => { const a = lx * sc[0], c = lz * sc[2]; return [x + a * cy + c * sy, fy + ly * sc[1], z - a * sy + c * cy]; };
    const ib = (a, b, lab, fn) => { const p = P(...a), q = P(...b); return addInteract([Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.min(p[2], q[2])], [Math.max(p[0], q[0]), Math.max(p[1], q[1]), Math.max(p[2], q[2])], lab, fn); };
    recSet.add(mat(P(HX, HY), [0, yaw, 0], sc), 'rot', Z_AXIS, -0.3);
    for (const im of [imBackF, imBackS, imPocket, imScr]) im.count = i + 1;
    imBackF.setColorAt(i, COL[cls]); const scrOn = R() < 0.55; imScr.setColorAt(i, scrOn ? SCR_ON : SCR_OFF);
    const tid = traySet.add(new THREE.Matrix4(), 'rot', Z_AXIS, -1.36); traySet.link(tid, recSet, i, mat([TRAY_H[0] - HX, TRAY_H[1] - HY, 0])); imTray.count = i + 1;
    const b0 = beltSet.add(mat(P(0.1, 0.492, 0.19), [0, yaw, 0], sc), 'rot', Y_AXIS, -Math.PI / 2 + 0.06), b1 = beltSet.add(mat(P(0.1, 0.492, -0.19), [0, yaw, 0], sc), 'rot', Y_AXIS, Math.PI / 2 - 0.06);
    imStrap.count = imBuckle.count = beltSet.items.length;
    const ly = fy ? fy + 1.95 : 1.652, e = P(0.1, 0, 0);
    const S = { i, x, z, fy, cls, sc, yaw, eye: [e[0], fy + 1.2, e[2]], recline: 0, belt: false, screen: scrOn, spot: addSpot([x - 0.02, ly, z], [0.95, 0.8, 0.55], 0.9, false) };
    seats.push(S); addHeight(x - 0.27 * sc[0], x + 0.2 * sc[0], z - 0.235 * sc[2], z + 0.235 * sc[2], fy + 0.48, fy ? 1 : 0); addHeight(x + 0.2 * sc[0], x + 0.44 * sc[0], z - 0.235 * sc[2], z + 0.235 * sc[2], fy + 1.12, fy ? 1 : 0);
    ib([0.12, 0.52, -0.2], [0.4, 1.16, 0.2], 'Sit down', () => emit('sit', S)).seat = S;
    ib([0.42, 0.62, -0.19], [0.5, 0.84, 0.19], 'Tray table', () => { traySet.toggle(tid); emit('sfx', { name: 'latch', x, vol: 0.5 }); });
    ib([0.41, 0.9, -0.13], [0.5, 1.05, 0.13], 'Seat-back screen', () => { S.screen = !S.screen; imScr.setColorAt(i, S.screen ? SCR_ON : SCR_OFF); imScr.instanceColor.needsUpdate = true; emit('sfx', { name: 'switch', x, vol: 0.3 }); });
    for (const az of lowArm ? [0.236, -0.236] : [0.236]) { const aid = armSet.add(mat(P(0.2, 0.63, az), [0, yaw, 0], sc), 'rot', Z_AXIS, -1.35); imArm.count = armSet.items.length;
      ib([-0.05, 0.6, az - 0.03], [0.2, 0.67, az + 0.03], 'Armrest', () => { armSet.toggle(aid); emit('sfx', { name: 'latch', x, vol: 0.3, rate: 0.9 }); }); }
    const la = litSetA.add(new THREE.Matrix4(), 'slide', new THREE.Vector3(SL, 1, 0).normalize(), -0.085), lb = litSetB.add(new THREE.Matrix4(), 'slide', new THREE.Vector3(SL, 1, 0).normalize(), -0.085); litSetA.link(la, recSet, i, new THREE.Matrix4()); litSetB.link(lb, recSet, i, new THREE.Matrix4()); imLitA.count = imLitB.count = i + 1;
    ib([0.36, 0.42, -0.17], [0.5, 0.56, 0.17], 'Seat pocket', () => { const o = P(0.5, 0.6, 0); S.pk = (S.pk || 0) + 1; if (S.pk > 2) { emit('msg', 'The pocket is empty.'); return; } (S.pk === 1 ? litSetA : litSetB).toggle(S.pk === 1 ? la : lb, 1); dispense(S.pk === 1 ? cards : mags, new THREE.Vector3(o[0], o[1], o[2]), { x: cy * 0.5, z: -sy * 0.5 }); });
    { const hid = hookSet.add(new THREE.Matrix4(), 'rot', Z_AXIS, -1.45); hookSet.link(hid, recSet, i, mat([backX(1.07) + 0.01 - HX, 1.07 - HY, 0.12])); imHook.count = i + 1;
      ib([0.4, 1.05, 0.08], [0.5, 1.13, 0.16], 'Coat hook', () => { hookSet.toggle(hid); emit('sfx', { name: 'switch', x, vol: 0.35, rate: 1.4 }); }); }
    ib([-0.17, 0.62, -0.27], [-0.07, 0.69, -0.2], 'Recline seat', () => { S.recline = recSet.toggle(i); emit('sfx', { name: 'latch', x, vol: 0.35, rate: 0.7 }); });
    ib([-0.24, 0.45, -0.2], [0.1, 0.56, 0.2], 'Seatbelt', () => { S.belt = !S.belt; beltSet.toggle(b0, S.belt ? 1 : 0); beltSet.toggle(b1, S.belt ? 1 : 0); emit('sfx', { name: 'buckle', x, vol: 0.7 }); if (S.belt) emit('msg', 'Seatbelt fastened.'); });
    S.lx = x - 0.02; S.aim = 0;
    addInteract([x - 0.1, ly - 0.04, z - 0.2], [x + 0.03, ly + 0.05, z + 0.2], 'Reading light', () => { S.spot.on = !S.spot.on; refreshLens(); emit('sfx', { name: 'switch', x, vol: 0.5 }); });
    addInteract([x - 0.2, ly - 0.04, z - 0.2], [x - 0.11, ly + 0.05, z + 0.2], 'Aim reading light', () => { S.aim = S.aim === 0 ? -1 : S.aim === -1 ? 1 : 0; S.spot.pos[0] = S.lx + S.aim * 0.16; S.spot.on = true; refreshLens(); emit('sfx', { name: 'switch', x, vol: 0.3, rate: 1.6 }); emit('msg', 'Reading light aimed ' + ['forward', 'straight down', 'aft'][S.aim + 1] + '.'); });
    { const v = { x: x + 0.1, y: ly, z, on: false }; app.vents.push(v); addInteract([x + 0.04, ly - 0.04, z - 0.2], [x + 0.17, ly + 0.05, z + 0.2], 'Air vent', () => { v.on = !v.on; emit('sfx', { name: 'switch', x, vol: 0.3, rate: 1.3 }); emit('msg', v.on ? 'Air vent open.' : 'Air vent closed.'); }); }
    if (R() < 0.035) S.spot.on = true;
    if (cls !== 'crew') { const q = R(); if (q < 0.2 && pillowDefs.length < 140) pillowDefs.push({ pos: P(0.08, 0.6, 0), yaw }); else if (q < 0.34 && blanketDefs.length < 100) blanketDefs.push({ pos: P(-0.07, 0.525, 0), yaw, tilt: 0 }); }
    push(imVest, m);
    if (cls === 'first') {                                   // side console with cocktail shelf, and an ottoman
      const side = z >= 0 ? 1 : -1;
      add('seatShell', box(0.62, 0.62, 0.16, -0.02, 0.31, side * 0.36).applyMatrix4(m)); add('wood', box(0.5, 0.02, 0.2, -0.05, 0.63, side * 0.37).applyMatrix4(m)); add('chrome', cyl(0.045, 0.045, 0.01, -0.18, 0.645, side * 0.37, null, 12).applyMatrix4(m));
      add('leather', softLoft([{ p: [-0.95, 0.2], ht: 0.1, hw: 0.17 }, { p: [-0.9, 0.2], ht: 0.19, hw: 0.21, pw: 4 }, { p: [-0.62, 0.2], ht: 0.19, hw: 0.21, pw: 4 }, { p: [-0.57, 0.2], ht: 0.1, hw: 0.17 }], 10).applyMatrix4(m));
    }
    return sc;
  }
  // loose soft goods left on some seats
  const pool = (geom, n, label, R2) => makeLoose(app, root, inst(geom, M.paper, n), Array.from({ length: n }, () => ({ pos: [30, -400, 0], tilt: 0 })), label, R2);
  const cards = pool(box(0.21, 0.004, 0.1, 0, 0, 0), 30, 'Safety card', 0.01), towels = pool(box(0.2, 0.005, 0.12, 0, 0, 0), 24, 'Paper towel', 0.012); cards.n = towels.n = 0; app.towels = towels; app.cards = cards; const mags = pool(box(0.21, 0.008, 0.28, 0, 0, 0), 20, 'Magazine', 0.012); mags.n = 0; app.mags = mags;
  const dispense = (bodies, wp, push) => { const b = bodies[bodies.n++ % bodies.length]; b.p.copy(wp); b.v.set(push.x, -0.3, push.z); b.spin = 2; b.rest = false; emit('sfx', { name: 'paper', x: wp.x, vol: 0.5 }); };
  const pillowDefs = [], imPillow = inst(softLoft([{ p: [-0.16, 0], ht: 0.012, hw: 0.11 }, { p: [-0.12, 0], ht: 0.05, hw: 0.155, pw: 2.6 }, { p: [0.12, 0], ht: 0.05, hw: 0.155, pw: 2.6 }, { p: [0.16, 0], ht: 0.012, hw: 0.11 }], 10), M.pillow, 140);
  const blanketDefs = [], imBlanket = inst(merge([softLoft([{ p: [-0.13, 0], ht: 0.012, hw: 0.14 }, { p: [-0.1, 0], ht: 0.03, hw: 0.165, pw: 5 }, { p: [0.1, 0], ht: 0.03, hw: 0.165, pw: 5 }, { p: [0.13, 0], ht: 0.012, hw: 0.14 }], 8), box(0.2, 0.004, 0.05, 0, 0.031, 0)]), M.blanket, 100);
  const imVest = inst(box(0.26, 0.05, 0.32, -0.04, 0.245, 0), M.vest, 460);
  const psuBlocks = [];
  function block(x, zs, cls, fy = 0, yaw = 0) {
    if (!zs.length) return; let sc;
    const zmin = Math.min(...zs); for (const z of zs) sc = seat(x, z, cls, fy, yaw, z === zmin);
    const h = 0.25 * sc[2]; psuBlocks.push({ x, zs, fy });
    addObstacle(x - 0.28 * sc[0], x + 0.44 * sc[0], fy, fy + 1.2, Math.min(...zs) - h, Math.max(...zs) + h).occ = false;
  }
  const fits = (x, z) => Math.abs(z) + 0.27 < wallZ(x + 0.1, 0.3) && Math.abs(z) + 0.27 < wallZ(x + 0.3, 0.75);
  for (const x of [5.3, 6.85, 8.15]) for (const s of [1, -1]) { const w = wallZ(x, 0.4), slope = (wallZ(x + 0.3, 0.4) - wallZ(x - 0.3, 0.4)) / 0.6; block(x, [s * (w - 0.72)], 'first', 0, -s * clamp(Math.atan(slope), 0, 0.4)); }
  for (const x of [6.7, 8.15]) { block(x, [0.45], 'first', 0, 0); block(x, [-0.45], 'first', 0, 0); }
  for (let x = 12.4; x < 17.6; x += 1.0) { block(x, [-0.56, 0, 0.56], 'biz'); for (const s of [1, -1]) block(x, [s * 1.78, s * 2.34], 'biz'); }
  const ecoRow = (x, ctr = true, out = true) => { if (ctr) block(x, [-0.705, -0.235, 0.235, 0.705], 'eco'); if (out) for (const s of [1, -1]) block(x, [1.775, 2.265, 2.755].filter(z => fits(x, z)).map(z => z * s), 'eco'); };
  for (let x = 21.4; x < 29.5; x += 0.8) ecoRow(x, x > 23.7);            // zone C (centre starts behind the stair/galley block)
  for (let x = 32.1; x < 38.6; x += 0.8) ecoRow(x, x > 34.4);            // zone D (centre starts behind the lavatory block)
  for (let x = 42.0; x < 53.3; x += 0.8) ecoRow(x, x > 44.9);            // zone E (centre starts behind the door 4 lavatory block)
  for (let x = 8.3; x < 18.9; x += 0.96) { if (Math.abs(x + 0.1 - UP_DOOR) < 0.75) continue; for (const s of [1, -1]) { if (s < 0 && x > 18.5) continue; block(x, [s * 0.62, s * 1.2], 'biz', UF); } }
  for (const z of [-0.754, -0.251, 0.251, 0.754]) for (const [y, arr, R2] of [[0.55, blanketDefs, 0.035], [1.05, blanketDefs, 0.035], [1.5, pillowDefs, 0.07]]) arr.push({ pos: [CAB_X0 + 0.18, y + 0.008 + R2, z], yaw: 0, tilt: 0 });
  blanketDefs.push({ pos: [CK_X1 + 0.3, UF + 0.495, -0.76], yaw: 0, tilt: 0 }); pillowDefs.push({ pos: [CK_X1 + 0.3, UF + 1.235, -0.76], yaw: 0, tilt: 0 });
  for (const top of [0.46, 1.165]) platforms.push({ x0: CK_X1 + 0.05, x1: CK_X1 + 0.56, z0: -0.97, z1: -0.55, top: UF + top, deck: 1 });
  app.pillows = makeLoose(app, root, imPillow, pillowDefs, 'Pillow'); app.blankets = makeLoose(app, root, imBlanket, blanketDefs, 'Blanket', 0.035); fin(imVest); imArm.frustumCulled = false; hookSet.flush(); litSetA.flush(); litSetB.flush(); fin(imCush, imBackF, imBackS, imPocket, imShell, imMetal, imScr, imTray, imStrap, imBuckle);
  imCush.instanceColor.needsUpdate = true; imBackF.instanceColor.needsUpdate = true; imScr.instanceColor.needsUpdate = true;
  refreshLens();

  // ===== window shades =====
  const imShade = inst(new THREE.PlaneGeometry(0.36, 0.47), M.std({ color: 0xc9c5ba, roughness: 0.8, side: THREE.DoubleSide, envMapIntensity: 0.4 }), air.windows.length);
  const shadeSet = new ToggleSet([imShade], { k: 60, c: 12 });
  for (const w of air.windows) {
    const X = new THREE.Vector3(1, 0, 0), U = new THREE.Vector3(...w.up), N = new THREE.Vector3().crossVectors(X, U).normalize(); U.crossVectors(N, X);
    const b = new THREE.Matrix4().makeBasis(X, U, N).setPosition(w.c[0] + U.x * 0.47, w.c[1] + U.y * 0.47, w.c[2] + U.z * 0.47);
    const id = shadeSet.add(b, 'slide', new THREE.Vector3(0, -1, 0), 0.47); imShade.count = shadeSet.items.length;
    const hid = w.c[0] > 58 || (w.c[2] < 0 && w.c[1] < 2 && w.c[0] > 55.7 && w.c[0] < 56.9);
    if (hid || R() < 0.22) shadeSet.set(id, 1);
    if (!hid) addInteract([w.c[0] - 0.2, w.c[1] - 0.28, w.c[2] - 0.1], [w.c[0] + 0.2, w.c[1] + 0.28, w.c[2] + 0.1], 'Window shade', () => { shadeSet.toggle(id); emit('sfx', { name: 'switch', x: w.c[0], vol: 0.6 }); });
  }
  fin(imShade);

  // ===== passenger service units =====
  const psuTex = canvasTex(256, 256, (c) => {
    for (let half = 0; half < 2; half++) {
      c.save(); c.translate(0, half * 128); c.fillStyle = '#cbc7bd'; c.fillRect(0, 0, 256, 128); c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 2; c.strokeRect(3, 3, 250, 122);
      for (let i = 0; i < 3; i++) {
        c.fillStyle = '#2b2b2b'; c.beginPath(); c.arc(48 + i * 80, 38, 15, 0, 7); c.fill(); c.fillStyle = '#8b8472'; c.beginPath(); c.arc(48 + i * 80, 38, 9, 0, 7); c.fill();
        c.fillStyle = '#55585e'; c.beginPath(); c.arc(48 + i * 80, 98, 13, 0, 7); c.fill(); c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(48 + i * 80, 98, 6, 0, 7); c.fill();
      }
      c.fillStyle = '#17181b'; c.fillRect(70, 60, 116, 18); c.fillStyle = half ? '#ffb23a' : '#3a2c16'; c.font = '600 11px Helvetica, Arial'; c.textAlign = 'center'; c.fillText('FASTEN SEAT BELT', 128, 73);
      c.restore();
    }
  }, { wrapS: THREE.ClampToEdgeWrapping });
  psuTex.repeat.set(1, 0.5);
  const psuG = new THREE.PlaneGeometry(0.34, 0.5); psuG.rotateX(Math.PI / 2);
  const imPsu = inst(psuG, M.std({ map: psuTex, roughness: 0.6 }), 300);
  for (const b of psuBlocks) {
    const zc = (Math.min(...b.zs) + Math.max(...b.zs)) / 2, n = b.zs.length;
    if (b.fy) continue;
    if (Math.abs(zc) > 1.4) { if (b.x > 11.8) push(imPsu, mat([b.x + 0.03, 1.688, Math.sign(zc) * (W(b.x) - 0.38)], [-Math.sign(zc) * 0.087, 0, 0], [1, 1, 1.2])); }
    else if (b.x > 11.8) push(imPsu, mat([b.x + 0.03, 1.796, zc], [0, 0, 0], [1, 1, n * 0.5]));
  }
  fin(imPsu);
  for (const S of seats) if (!S.fy && S.x < 11.8) S.spot.pos[1] = 2.3;            // nose: lights are in the ceiling
  let sbOn = null; updaters.push(() => { if (sbOn === state.seatbelt) return; sbOn = state.seatbelt; psuTex.offset.y = sbOn ? 0 : 0.5; });

  // ===== hinged doors (closets, stowage) and door mode levers =====
  const doorG = merge([box(1, 1, 0.012, 0.5, 0.5, 0), box(0.04, 0.07, 0.02, 0.9, 0.5, -0.016)]);
  const imDoorB = inst(doorG, M.bin, 40), doorSetB = new ToggleSet([imDoorB], { k: 45, c: 9 }), imDoorM = inst(doorG, M.aluScratched, 200), doorSetM = new ToggleSet([imDoorM], { k: 60, c: 10 });
  imDoorB.frustumCulled = imDoorM.frustumCulled = false;
  const hinged = (set, im, base, angle, lab) => { const id = set.add(base, 'rot', Y_AXIS, angle); im.count = set.items.length;
    const bb = (mtx, zt) => { const a = new THREE.Vector3(0, 0, -zt).applyMatrix4(mtx), b = new THREE.Vector3(1, 1, zt).applyMatrix4(mtx); return [[Math.min(a.x, b.x), Math.min(a.y, b.y), Math.min(a.z, b.z)], [Math.max(a.x, b.x), Math.max(a.y, b.y), Math.max(a.z, b.z)]]; };
    const shut = bb(base, 0.1), open = bb(new THREE.Matrix4().multiplyMatrices(base, new THREE.Matrix4().makeRotationY(angle)), 0.06);
    const it = addInteract(shut[0].slice(), shut[1].slice(), lab, () => { const o = set.toggle(id) ? open : shut; it.min = o[0].slice(); it.max = o[1].slice(); emit('sfx', { name: 'latch', x: shut[0][0], vol: 0.6 }); }); return id; };
  app.hinged = (base, angle, lab) => hinged(doorSetB, imDoorB, base, angle, lab);
  const imLever = inst(box(0.03, 0.09, 0.02, 0, 0.045, 0), M.red, 12), leverSet = new ToggleSet([imLever], { k: 80, c: 9 }); imLever.frustumCulled = false;
  // ===== cabin doors =====
  const exitMat = new THREE.MeshBasicMaterial({ map: label('EXIT', 128, 48, '#a3120c', '#ffffff') });
  for (const d of DOORS) for (const s of [1, -1]) {
    const ys = [0.02, 0.5, 1.0, 1.5, 1.95];
    add('bin', loftX(x => ys.map(y => [y, s * (wallZ(x, y) - 0.06)]), [d - 0.54, d + 0.54], s < 0));
    const zf = y => s * (wallZ(d, y) - 0.06);
    for (const xe of [d - 0.54, d + 0.54]) add('greyPlastic', box(0.03, 1.93, 0.07, xe, 0.985, s * (wallZ(d, 1.0) - 0.05), [s * 0.12, 0, 0]));
    add('greyPlastic', softLoft([{ p: [d - 0.48, 0.24], ht: 0.16, hw: 0.1, zc: zf(0.25) - s * 0.1 }, { p: [d - 0.42, 0.24], ht: 0.21, hw: 0.14, zc: zf(0.25) - s * 0.1, pw: 4 }, { p: [d + 0.42, 0.24], ht: 0.21, hw: 0.14, zc: zf(0.25) - s * 0.1, pw: 4 }, { p: [d + 0.48, 0.24], ht: 0.16, hw: 0.1, zc: zf(0.25) - s * 0.1 }], 10)); // slide bustle
    add('black', cyl(0.11, 0.11, 0.02, d, 1.3, zf(1.3) - s * 0.012, [Math.PI / 2, 0, 0], 16)); add('chrome', cyl(0.125, 0.125, 0.012, d, 1.3, zf(1.3) - s * 0.008, [Math.PI / 2, 0, 0], 16));
    const h = new THREE.Mesh(merge([box(0.32, 0.05, 0.035, 0.14, 0, 0), cyl(0.035, 0.035, 0.05, 0, 0, 0, [Math.PI / 2, 0, 0])]), M.red);
    h.position.set(d - 0.12, 0.95, zf(0.95) - s * 0.04); root.add(h);
    const sp = springObj(h, (o, p) => { o.rotation.z = p * 0.9 * s; }, { k: 50, c: 6 });
    addInteract([d - 0.25, 0.8, Math.min(zf(0.95), zf(0.95) - s * 0.15)], [d + 0.3, 1.12, Math.max(zf(0.95), zf(0.95) - s * 0.15)], 'Door handle', () => { sp.target = 1; setTimeout(() => sp.target = 0, 500); emit('sfx', { name: 'latch', x: d }); emit('msg', 'The door is plugged shut by cabin pressure. It stays closed at cruise altitude.'); });
    add('tread', box(1.12, 0.006, 0.3, d, 0.003, s * (wallZ(d, 0.05) - 0.2)));
    for (const dx of [-0.67, 0.67]) { const zz = s * (wallZ(d + dx, 1.4) - 0.045); add('chrome', box(0.022, 0.36, 0.022, d + dx, 1.4, zz)); add('chrome', box(0.022, 0.022, 0.05, d + dx, 1.57, zz + s * 0.02)); add('chrome', box(0.022, 0.022, 0.05, d + dx, 1.23, zz + s * 0.02)); }
    add('darkPlastic', box(0.13, 0.2, 0.03, d + 0.33, 1.55, zf(1.55) - s * 0.02)); { const id = leverSet.add(mat([d + 0.33, 1.54, zf(1.58) - s * 0.045], [0, 0, 0.5]), 'rot', Z_AXIS, -1.0); imLever.count = leverSet.items.length; const zz = zf(1.58) - s * 0.045; addInteract([d + 0.26, 1.46, zz - 0.04], [d + 0.4, 1.66, zz + 0.04], 'Door mode selector', () => { const a = leverSet.toggle(id); emit('sfx', { name: 'latch', x: d, vol: 0.6 }); emit('msg', a ? 'Slide disarmed (manual). The escape slide will not deploy if this door opens.' : 'Slide armed (automatic).'); }); } add('ledGreen', box(0.03, 0.015, 0.012, d + 0.33, 1.47, zf(1.47) - s * 0.04));
    add('white', box(0.2, 0.05, 0.012, d - 0.2, 1.62, zf(1.62) - s * 0.012)); add('lavLight', box(0.16, 0.03, 0.03, d, 1.99, s * (wallZ(d, 1.99) - 0.1)));
    const e = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.11), exitMat); e.position.set(d, 2.06, s * (wallZ(d, 2.06) - 0.2)); e.rotation.y = s > 0 ? Math.PI : 0; e.rotation.x = s * 0.5; root.add(e);
  }

  // ===== lavatories =====
  const lavSign = new THREE.MeshBasicMaterial({ map: label('LAVATORY', 256, 64, '#d8d4ca', '#2a2c31') });
  const placard = (t, bg = '#f4f1e8', fg = '#b3261e') => M.std({ map: label(t, 256, 48, bg, fg, '600 20px Helvetica, Arial'), roughness: 0.6 });
  const plNoSmoke = placard('NO SMOKING IN LAVATORY'), plWaste = placard('WASTE', '#c8ccd0', '#222'), plPush = placard('PUSH TO FLUSH', '#c8ccd0', '#222');
  const returnMat = new THREE.MeshBasicMaterial({ map: label('RETURN TO SEAT', 256, 48, '#1a1206', '#ffb23a', '600 22px Helvetica, Arial') });
  const lavatories = [];
  const fluid = app.fluid = makeFluid(app, root);
  const imFlap = inst(box(0.16, 0.1, 0.008, 0, -0.05, 0), M.chrome, 20), flapSet = new ToggleSet([imFlap], { k: 90, c: 9 });
  const waterMat = M.std({ color: 0xbfd8e6, transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0.2 });
  // Built in a local frame: lx = depth in from the door face, lz = across. dir=+1: door faces forward (-x); dir=-1: door faces aft.
  function lavatory(xDoor, dir, z0, z1, fy = 0, h = 2.1, doorName = 'Lavatory door') {
    const d = 1.14, w = z1 - z0, t = 0.03, wc = w / 2, dw = 0.6;
    const Lm = mat([xDoor, fy, dir > 0 ? z0 : z1], [0, dir > 0 ? 0 : Math.PI, 0]);
    const put = (m, g) => add(m, g.applyMatrix4(Lm)), grp = new THREE.Group(); grp.applyMatrix4(Lm); root.add(grp);
    const pq = (a, b, c, e, m) => grp.add(new THREE.Mesh(quad(a, b, c, e), m));
    const wb = (a, b) => { const p = new THREE.Vector3(...a).applyMatrix4(Lm), q = new THREE.Vector3(...b).applyMatrix4(Lm); return [[Math.min(p.x, q.x), Math.min(p.y, q.y), Math.min(p.z, q.z)], [Math.max(p.x, q.x), Math.max(p.y, q.y), Math.max(p.z, q.z)]]; };
    const ob = (a, b) => { const [mn, mx] = wb(a, b); return addObstacle(mn[0], mx[0], mn[1], mx[1], mn[2], mx[2]); };
    put('lavWall', box(t, h, w, d, h / 2, wc)); put('lavWall', box(d, h, t, d / 2, h / 2, 0)); put('lavWall', box(d, h, t, d / 2, h / 2, w));
    put('lavWall', box(t, h, wc - dw / 2, 0, h / 2, (wc - dw / 2) / 2)); put('lavWall', box(t, h, wc - dw / 2, 0, h / 2, w - (wc - dw / 2) / 2));
    put('lavWall', box(t, h - 1.9, dw, 0, 1.9 + (h - 1.9) / 2, wc)); put('white', box(d, t, w, d / 2, h, wc));
    for (const zz of [wc - dw / 2 - 0.02, wc + dw / 2 + 0.02]) put('chrome', box(0.045, 1.9, 0.02, 0, 0.95, zz));
    put('vinyl', box(d - 0.04, 0.012, w - 0.04, d / 2, 0.006, wc)); put('vinyl', box(d - 0.04, 0.06, 0.012, d / 2, 0.03, 0.03)); put('vinyl', box(d - 0.04, 0.06, 0.012, d / 2, 0.03, w - 0.03));
    ob([d - t, 0, 0], [d + t, h, w]); ob([0, 0, -t], [d, h, t]); ob([0, 0, w - t], [d, h, w + t]); ob([-t, 0, 0], [t, h, wc - dw / 2]); ob([-t, 0, wc + dw / 2], [t, h, w]);
    // toilet: stainless bowl, dark shroud and seat, vacuum flush
    const tz = w - 0.3, tx = d - 0.36;
    put('darkPlastic', latheY([[0.13, 0], [0.15, 0.06], [0.165, 0.3], [0.2, 0.39], [0.205, 0.41], [0.16, 0.415]], tx, 0, tz, 18, [1.15, 1, 0.95]));
    put('chromeD', latheY([[0.16, 0.415], [0.13, 0.33], [0.06, 0.22], [0.03, 0.2]], tx, 0, tz, 18, [1.15, 1, 0.95]));
    { const g = new THREE.TorusGeometry(0.175, 0.026, 8, 22); g.rotateX(Math.PI / 2); g.scale(1.15, 0.6, 0.95); g.translate(tx, 0.425, tz); put('darkPlastic', g); }
    const W3 = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(Lm), Wd = (x, z) => new THREE.Vector3(x, 0, z).transformDirection(Lm);
    const flap = new THREE.Mesh(cyl(0.036, 0.036, 0.004, 0.036, 0, 0, null, 12), M.black); flap.position.set(tx - 0.036, 0.208, tz); grp.add(flap);
    const bowl = { c: W3(tx, 0, tz), y: fy + 0.4, R: 0.13, flap, t: 0 };
    const lidG = new THREE.CylinderGeometry(0.2, 0.2, 0.022, 22); lidG.scale(1.15, 1, 0.95); lidG.translate(-0.225, 0.011, 0);
    const lid = new THREE.Mesh(lidG, M.darkPlastic); lid.position.set(d - 0.15, 0.452, tz); grp.add(lid); const lidS = springObj(lid, (o, p) => { o.rotation.z = -p * 1.5; }, { k: 45, c: 8 });
    { const [mn, mx] = wb([tx - 0.24, 0.4, tz - 0.2], [tx + 0.16, 0.56, tz + 0.2]); addInteract(mn, mx, 'Toilet lid', () => { lidS.target = lidS.target ? 0 : 1; emit('sfx', { name: 'latch', x: xDoor, vol: 0.4, rate: 0.8 }); }); }
    ob([d - 0.52, 0, tz - 0.25], [d, 1.1, tz + 0.25]).occ = false; ob([d - 0.64, 0, 0], [d, 0.85, 0.39]).occ = false;
    { const a = W3(d - 0.76, 0, 0.02), b = W3(d, 0, 0.39); addHeight(a.x, b.x, a.z, b.z, fy + 0.83, fy ? 1 : 0); }
    put('lavWall', box(0.13, 1.05, 0.56, d - 0.065, 0.525, tz)); put('white', box(0.16, 0.03, 0.58, d - 0.08, 1.06, tz));
    put('chrome', box(0.012, 0.09, 0.09, d - 0.136, 0.88, tz)); put('black', cyl(0.028, 0.028, 0.014, d - 0.146, 0.88, tz, [0, 0, Math.PI / 2], 12));
    pq([d - 0.132, 0.96, tz + 0.1], [d - 0.132, 0.96, tz - 0.1], [d - 0.132, 1.0, tz - 0.1], [d - 0.132, 1.0, tz + 0.1], plPush);
    { const [mn, mx] = wb([d - 0.2, 0.8, tz - 0.1], [d - 0.1, 1.0, tz + 0.1]); addInteract(mn, mx, 'Flush', () => { if (bowl.t > 0) return; fluid.flush(bowl); emit('sfx', { name: 'flush', x: xDoor }); }); }
    // vanity with a stainless basin let into the counter
    const vw = 0.36, vx0 = d - 0.76, vz = t / 2;
    put('lavWall', box(0.72, 0.78, vw - 0.02, vx0 + 0.38, 0.39, vz + vw / 2)); put('chrome', box(0.5, 0.012, 0.012, vx0 + 0.36, 0.62, vz + vw + 0.002));
    { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.76, 0); sh.lineTo(0.76, vw + 0.02); sh.lineTo(0, vw + 0.02); sh.closePath(); const hole = new THREE.Path(); hole.absellipse(0.36, 0.2, 0.16, 0.12, 0, Math.PI * 2, true); sh.holes.push(hole);
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false, curveSegments: 20 }); g.rotateX(Math.PI / 2); g.translate(vx0, 0.815, vz); put('greyPlastic', g); }
    put('chromeD', latheY([[0.165, 0], [0.15, -0.05], [0.09, -0.1], [0.02, -0.115]], vx0 + 0.36, 0.79, vz + 0.2, 20, [1, 1, 0.75]));
    put('black', cyl(0.018, 0.018, 0.004, vx0 + 0.36, 0.677, vz + 0.2, null, 10)); put('chrome', cyl(0.02, 0.024, 0.05, vx0 + 0.36, 0.84, vz + 0.045, null, 12));
    { const g = new THREE.TorusGeometry(0.07, 0.011, 8, 12, Math.PI * 0.6); g.rotateY(-Math.PI / 2); g.translate(vx0 + 0.36, 0.865, vz + 0.115); put('chrome', g); }
    put('chrome', cyl(0.016, 0.016, 0.02, vx0 + 0.44, 0.86, vz + 0.06, null, 10)); put('red', cyl(0.006, 0.006, 0.022, vx0 + 0.44, 0.862, vz + 0.06, null, 6));
    put('white', box(0.06, 0.11, 0.045, vx0 + 0.6, 0.99, vz + 0.03)); put('chrome', cyl(0.006, 0.006, 0.04, vx0 + 0.6, 0.92, vz + 0.035, null, 6));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), waterMat); disc.position.set(vx0 + 0.36, 0.68, vz + 0.2); disc.visible = false; grp.add(disc);
    const basin = fluid.basin({ apply(v) { disc.visible = v > 0.02; const r = 0.03 + 0.085 * Math.min(1, v); disc.position.y = 0.682 + 0.04 * Math.min(1, v); disc.scale.set(r, 1, r * 0.75); }, killY() { return fy + 0.684 + 0.04 * Math.min(1, this.vol); } });
    const spout = W3(vx0 + 0.36, 0.862, vz + 0.185), sdir = Wd(0, 1); let tapT = 0;
    { const [mn, mx] = wb([vx0 + 0.22, 0.8, vz], [vx0 + 0.5, 0.98, vz + 0.24]); addInteract(mn, mx, 'Tap', () => { if (performance.now() < tapT) return; tapT = performance.now() + 4200; fluid.tap(spout, sdir, basin); emit('sfx', { name: 'tap', x: xDoor }); }); }
    { const [mn, mx] = wb([vx0 + 0.56, 0.9, vz], [vx0 + 0.64, 1.06, vz + 0.07]), sp = W3(vx0 + 0.6, 0.9, vz + 0.04); addInteract(mn, mx, 'Soap dispenser', () => { fluid.soap(sp, basin); emit('sfx', { name: 'switch', x: xDoor, vol: 0.4 }); }); }
    const mirMat = M.std({ color: 0xffffff, metalness: 1, roughness: 0.04, envMapIntensity: 1 }); mirMat.userData.fixedEnv = true;
    const mir = new THREE.Mesh(quad([vx0 + 0.02, 1.02, vz + 0.012], [d - 0.14, 1.02, vz + 0.012], [d - 0.14, 1.72, vz + 0.012], [vx0 + 0.02, 1.72, vz + 0.012]), mirMat); grp.add(mir);
    const mc = new THREE.Vector3((vx0 + d - 0.12) / 2, 1.37, vz + 0.1).applyMatrix4(Lm), cc = new THREE.Vector3(d / 2, 1.0, wc).applyMatrix4(Lm);
    put('chrome', box(0.62, 0.02, 0.014, vx0 + 0.31, 1.01, vz + 0.012)); put('chrome', box(0.62, 0.02, 0.014, vx0 + 0.31, 1.73, vz + 0.012));
    put('lavLight', box(0.56, 0.05, 0.035, vx0 + 0.31, 1.8, vz + 0.03)); put('white', box(0.6, 0.07, 0.05, vx0 + 0.31, 1.8, vz + 0.02));
    put('white', box(0.3, 0.012, 0.09, vx0 + 0.18, 0.98, vz + 0.05)); put('white', box(0.12, 0.07, 0.07, vx0 + 0.14, 1.02, vz + 0.05));
    put('chrome', box(0.2, 0.3, 0.02, d - 0.26, 1.35, vz + 0.02)); put('black', box(0.14, 0.012, 0.022, d - 0.26, 1.215, vz + 0.022));                 // paper towel dispenser
    { const [mn, mx] = wb([d - 0.37, 1.18, vz], [d - 0.15, 1.52, vz + 0.06]), wp = W3(d - 0.26, 1.2, vz + 0.07), pd = Wd(0, 1).multiplyScalar(0.5); addInteract(mn, mx, 'Paper towel dispenser', () => dispense(towels, wp, pd)); }
    { const [mn, mx] = wb([0.34, 0.64, w - 0.14], [0.5, 0.82, w - 0.02]), wp = W3(0.42, 0.66, w - 0.15), pd = Wd(0, -1).multiplyScalar(0.3); addInteract(mn, mx, 'Toilet paper', () => dispense(towels, wp, pd)); }
    { const id = flapSet.add(new THREE.Matrix4().multiplyMatrices(Lm, mat([vx0 + 0.2, 0.55, vz + vw - 0.006])), 'rot', X_AXIS, 0.95); imFlap.count = flapSet.items.length; const [mn, mx] = wb([vx0 + 0.12, 0.45, vz + vw - 0.03], [vx0 + 0.28, 0.55, vz + vw + 0.03]); addInteract(mn, mx, 'Waste flap', () => { flapSet.toggle(id, 1); setTimeout(() => flapSet.toggle(id, 0), 1100); emit('sfx', { name: 'latch', x: xDoor, vol: 0.4 }); }); }
    pq([vx0 + 0.13, 0.56, vz + vw + 0.004], [vx0 + 0.27, 0.56, vz + vw + 0.004], [vx0 + 0.27, 0.59, vz + vw + 0.004], [vx0 + 0.13, 0.59, vz + vw + 0.004], plWaste);
    put('white', cyl(0.05, 0.05, 0.1, 0.42, 0.72, w - 0.075, [0, 0, Math.PI / 2], 14)); put('chrome', box(0.14, 0.02, 0.06, 0.42, 0.79, w - 0.045));
    { const g = new THREE.TorusGeometry(0.16, 0.012, 6, 14, Math.PI); g.rotateZ(-Math.PI / 2); g.rotateY(Math.PI / 2); g.scale(1, 1, 0.35); g.translate(0.5, 1.05, w - 0.02); put('chrome', g); }
    pq([0.72, 1.5, w - t], [0.4, 1.5, w - t], [0.4, 1.56, w - t], [0.72, 1.56, w - t], plNoSmoke); pq([0.72, 1.62, w - t], [0.4, 1.62, w - t], [0.4, 1.68, w - t], [0.72, 1.68, w - t], returnMat);
    put('lavLight', cyl(0.07, 0.07, 0.01, d / 2, h - 0.02, wc + 0.1, null, 14)); put('black', cyl(0.04, 0.04, 0.02, d / 2 + 0.2, h - 0.025, wc - 0.15, null, 10));
    // bifold door: hinged at the far jamb, the centre crease folds into the lavatory
    const half = dw / 2, pg = () => merge([box(0.022, 1.88, half - 0.006, 0, 0.94, -half / 2), box(0.004, 1.5, half - 0.06, -0.013, 0.95, -half / 2)]);
    const A = new THREE.Mesh(pg(), M.bin), B = new THREE.Mesh(pg(), M.bin); A.position.set(0, 0, wc + half); B.position.set(0, 0, -half); A.add(B); grp.add(A);
    B.add(new THREE.Mesh(merge([box(0.03, 0.02, 0.07, -0.022, 1.02, -half + 0.07), box(0.03, 0.02, 0.07, 0.022, 1.02, -half + 0.07), box(0.012, 0.03, 0.06, 0.016, 1.1, -half + 0.07), box(0.03, 0.06, 0.09, -0.02, 1.2, -half / 2)]), M.chrome));
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.065), lavSign); sg.rotation.y = -Math.PI / 2; sg.position.set(-0.016, 1.62, -half / 2 - 0.0); A.add(sg);
    const occ = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.025), new THREE.MeshBasicMaterial({ color: 0x1f9d4a })); occ.rotation.y = -Math.PI / 2; occ.position.set(-0.016, 1.1, -half + 0.07); B.add(occ);
    const dob = ob([-t, 0, wc - half], [t, 1.9, wc + half]);
    const sp = springObj(A, (o, p) => { o.rotation.y = -p * 1.4; B.rotation.y = p * 2.8; }, { k: 40, c: 9 });
    const L = { open: false, locked: false, fy, mir, mirMat, mc, cc, done: false };
    { const [mn, mx] = wb([0.02, 1.0, wc - half - 0.2], [0.1, 1.2, wc - half - 0.04]); put('chrome', box(0.012, 0.05, 0.11, 0.022, 1.1, wc - half - 0.12)); put('red', box(0.014, 0.03, 0.03, 0.03, 1.1, wc - half - 0.14));
      addInteract(mn, mx, 'Door lock', () => { if (L.open) { emit('msg', 'Close the door first.'); return; } L.locked = !L.locked; occ.material.color.set(L.locked ? 0xc62020 : 0x1f9d4a); const k = L.locked ? 1.5 : 1; L.spot.color = [3.3 * k, 3.15 * k, 2.9 * k]; emit('sfx', { name: 'door', x: xDoor, vol: 0.6, rate: 1.4 }); emit('msg', L.locked ? 'Locked. The sign outside shows occupied and the light comes up.' : 'Unlocked.'); }); }
    { const [mn, mx] = wb([-0.06, 0.2, wc - half], [0.07, 1.88, wc + half]); addInteract(mn, mx, doorName, () => { if (L.locked) { emit('msg', 'The door is locked from inside.'); return; } L.open = !L.open; sp.target = L.open ? 1 : 0; dob.on = !L.open; emit('sfx', { name: 'door', x: xDoor });
        const hp = app.playerPos ? app.playerPos() : null; if (hp && Math.abs(hp.y - fy - 1.6) < 1) { const q = new THREE.Vector3(hp.x, fy, hp.z).applyMatrix4(Lm.clone().invert());
          if (q.z > wc - half - 0.2 && q.z < wc + half + 0.2 && q.x > -0.28 && q.x < 0.3) { const inside = q.x > 0.03, t2 = new THREE.Vector3(inside ? 0.3 : -0.3, 0, inside ? Math.min(q.z, wc - 0.05) : q.z).applyMatrix4(Lm); app.rig.position.x += t2.x - hp.x; app.rig.position.z += t2.z - hp.z; } } }); }
    lavatories.push(L); const lp = new THREE.Vector3(d / 2, h - 0.05, wc).applyMatrix4(Lm); L.spot = addSpot([lp.x, lp.y, lp.z], [3.3, 3.15, 2.9], 0.72);
  }
  const captureMirror = (L) => {
    L.done = true; const rt = new THREE.WebGLCubeRenderTarget(128, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.CubeCamera(0.04, 8, rt);
    cam.position.copy(L.mc); L.mir.visible = false; cam.update(app.renderer, scene); L.mir.visible = true; L.mirMat.envMap = rt.texture; L.mirMat.needsUpdate = true;
  };
  { let acc = 0; updaters.push((dt) => { acc += dt; if (acc < 0.6) return; acc = 0; const p = app.playerPos ? app.playerPos() : null; if (!p) return;
    for (const L of lavatories) if (!L.done && Math.abs(p.x - L.cc.x) < 2.2 && Math.abs(p.z - L.cc.z) < 2.2 && Math.abs(p.y - 1.6 - L.fy) < 1.2) { captureMirror(L); break; } }); }
  app.captureMirrors = () => lavatories.forEach(captureMirror);
  // outboard lavatories run to the sidewall, with a filler so nothing is left open behind them
  const outLav = (x0, s) => { const a = 1.5, b = 2.86; s > 0 ? lavatory(x0, 1, a, b) : lavatory(x0, 1, -b, -a); add('laminate', box(1.14, 1.75, 0.3, x0 + 0.57, 0.875, s * 3.0)); addObstacle(x0, x0 + 1.14, 0, 2.1, s * 2.86, s * 3.4); };
  for (const s of [1, -1]) { outLav(10.25, s); outLav(19.4, s); }
  imFlap.frustumCulled = false;
  // door 3: centre block of four, back to back
  for (const [z0, z1] of [[0, 0.97], [-0.97, 0]]) { lavatory(31.15, 1, z0, z1, 0, 2.36); lavatory(33.43, -1, z0, z1, 0, 2.36); }
  // door 4: one wide accessible lavatory facing the cross-aisle, two standard ones behind it facing aft
  lavatory(41.47, 1, -0.97, 0.97, 0, 2.36, 'Accessible lavatory door'); for (const [z0, z1] of [[0, 0.97], [-0.97, 0]]) lavatory(43.75, -1, z0, z1, 0, 2.36);
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.085), new THREE.MeshBasicMaterial({ map: label('ACCESSIBLE', 256, 64, '#1d4f91', '#ffffff') })); m.position.set(41.45, 1.98, 0); m.rotation.y = -Math.PI / 2; root.add(m); }
  lavatory(55.7, 1, 0, 0.98, 0, 2.36); lavatory(55.7, 1, -0.98, 0, 0, 2.36);
  lavatory(23.6, 1, -1.6, -0.56, UF, 1.92); flapSet.flush();                            // upper deck, aft starboard by the stair head, door faces forward

  // ===== galleys (3D units: carts, ovens, brewers, stowage) =====
  const cart = {
    metal: merge([box(0.4, 0.93, 0.285, -0.19, 0.555, 0), box(0.012, 0.86, 0.26, 0.012, 0.55, 0), box(0.41, 0.012, 0.3, -0.19, 1.022, 0)]),
    dark: merge([box(0.004, 0.72, 0.21, 0.019, 0.5, 0), ...[[-0.33, 0.11], [-0.33, -0.11], [-0.05, 0.11], [-0.05, -0.11]].map(([x, z]) => cyl(0.035, 0.035, 0.03, x, 0.04, z, [Math.PI / 2, 0, 0], 10))]),
    chrome: merge([cyl(0.009, 0.009, 0.22, 0.045, 0.975, 0, [Math.PI / 2, 0, 0], 8), box(0.04, 0.012, 0.012, 0.028, 0.975, 0.1), box(0.04, 0.012, 0.012, 0.028, 0.975, -0.1), box(0.4, 0.05, 0.02, -0.19, 0.1, 0.14), box(0.4, 0.05, 0.02, -0.19, 0.1, -0.14)]),
    red: merge([box(0.014, 0.05, 0.035, 0.024, 0.9, 0.085), box(0.05, 0.016, 0.05, 0.03, 0.03, -0.07)]),
    white: merge([box(0.004, 0.045, 0.1, 0.02, 0.9, -0.04), box(0.05, 0.016, 0.05, 0.03, 0.03, 0.07)]),
  };
  const NC = 80, imCart = { metal: inst(cart.metal, M.aluScratched, NC), dark: inst(cart.dark, M.darkPlastic, NC), chrome: inst(cart.chrome, M.chrome, NC), red: inst(cart.red, M.red, NC), white: inst(cart.white, M.white, NC) };
  const cartSet = new ToggleSet(Object.values(imCart), { k: 30, c: 9 });
  const oven = {
    metal: merge([box(0.022, 0.38, 0.29, 0.011, 0.19, 0.145), box(0.006, 0.05, 0.27, 0.025, 0.345, 0.145)]),
    dark: box(0.004, 0.2, 0.2, 0.024, 0.17, 0.15), chrome: merge([cyl(0.008, 0.008, 0.24, 0.045, 0.3, 0.145, [Math.PI / 2, 0, 0], 8), box(0.03, 0.012, 0.012, 0.03, 0.3, 0.04), box(0.03, 0.012, 0.012, 0.03, 0.3, 0.25)]),
  };
  const NO = 40, imOven = { metal: inst(oven.metal, M.steel, NO), dark: inst(oven.dark, M.black, NO), chrome: inst(oven.chrome, M.chrome, NO) };
  const ovenSet = new ToggleSet(Object.values(imOven), { k: 40, c: 9 });
  const cartDefs = [], cupDefs = [], trayDefs = [], jugDefs = []; let carts = null;
  function galleyFace(xFace, f, z0, z1, fy, h, D) {
    const wd = z1 - z0, Lm = mat([xFace, fy, f > 0 ? z0 : z1], [0, f > 0 ? 0 : Math.PI, 0]), Lx = g => g.applyMatrix4(Lm), put = (m, g) => add(m, Lx(g));
    const W2 = (lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyMatrix4(Lm);
    const ibox = (a, b, label, fn) => { const p = W2(...a), q = W2(...b); return addInteract([Math.min(p.x, q.x), Math.min(p.y, q.y), Math.min(p.z, q.z)], [Math.max(p.x, q.x), Math.max(p.y, q.y), Math.max(p.z, q.z)], label, fn); };
    put('laminate', box(D, h, 0.03, -D / 2, h / 2, 0.015)); put('laminate', box(D, h, 0.03, -D / 2, h / 2, wd - 0.015)); put('laminate', box(0.03, 0.09, wd, -0.015, h - 0.045, wd / 2));
    put('metal', box(D, 0.03, wd - 0.06, -D / 2, 1.045, wd / 2)); { const a = W2(-D, 0, 0.03), b = W2(0, 0, wd - 0.03); addHeight(a.x, b.x, a.z, b.z, fy + 1.06, fy ? 1 : 0); } put('chrome', box(0.02, 0.035, wd - 0.06, -0.01, 1.045, wd / 2));
    put('laminate', box(D, 0.022, wd - 0.06, -D / 2, 1.35, wd / 2)); put('laminate', box(D, 0.022, wd - 0.06, -D / 2, 1.8, wd / 2));
    put('metal', box(0.01, 0.3, wd - 0.06, -D + 0.006, 1.2, wd / 2)); put('galleyLight', box(0.05, 0.012, wd - 0.2, -0.12, 1.332, wd / 2));
    const sp = W2(-0.1, 1.3, wd / 2); addSpot([sp.x, sp.y, sp.z], [0.5, 0.45, 0.36], 0.55);
    // carts
    const nC = Math.max(1, Math.floor((wd - 0.06) / 0.305)), pc = (wd - 0.06) / nC;
    for (let i = 0; i < nC; i++) {
      const lz = 0.03 + pc * (i + 0.5), id = cartSet.add(new THREE.Matrix4().multiplyMatrices(Lm, mat([0, 0, lz])), 'slide', X_AXIS, 0.42), ci = cartDefs.length;
      const it = ibox([-0.02, 0.05, lz - 0.14], [0.06, 1.02, lz + 0.14], 'Service cart', () => carts.toggle(ci)); const o = W2(0.23, 0, lz);
      cartDefs.push({ id, it, fy, out: new THREE.Vector3(o.x, 0, o.z), yaw: f > 0 ? 0 : Math.PI });
    }
    // work deck: brewers, hot-water spigot, cup tubes
    const nB = wd > 1.3 ? 2 : 1;
    for (let i = 0; i < nB; i++) {
      const lz = 0.2 + i * 0.3;
      put('metal', box(0.2, 0.27, 0.2, -D + 0.12, 1.2, lz)); put('black', cyl(0.05, 0.055, 0.13, -D + 0.2, 1.13, lz, null, 12)); put('chrome', cyl(0.056, 0.056, 0.012, -D + 0.2, 1.066, lz, null, 12)); put('darkPlastic', box(0.012, 0.09, 0.016, -D + 0.262, 1.14, lz));
      put('black', box(0.006, 0.035, 0.12, -D + 0.221, 1.3, lz)); put('ledGreen', box(0.004, 0.008, 0.012, -D + 0.225, 1.3, lz + 0.04));
      ibox([-D + 0.02, 1.06, lz - 0.1], [0.01, 1.34, lz + 0.1], 'Coffee maker', () => { emit('sfx', { name: 'tap', x: xFace, vol: 0.5 }); emit('msg', 'Brewing. It will still taste like aeroplane coffee.'); });
    }
    for (let k = 0; k < 3; k++) put('white', cyl(0.04, 0.04, 0.24, -D + 0.07, 1.2, wd - 0.12 - k * 0.1, null, 10));
    if (wd > 1.0) { const tz = wd * 0.62; for (let k = 0; k < 3; k++) { const q = W2(-0.2, 1.068 + k * 0.016, tz); trayDefs.push({ pos: [q.x, q.y, q.z], yaw: f > 0 ? 0 : Math.PI, tilt: 0 }); } for (let k = 0; k < 4; k++) { const q = W2(-0.13 - (k % 2) * 0.09, 1.1, tz + 0.28 + (k >> 1) * 0.08); cupDefs.push({ pos: [q.x, q.y, q.z], tilt: 0 }); } { const q = W2(-0.3, 1.145, tz - 0.3); jugDefs.push({ pos: [q.x, q.y, q.z], yaw: f > 0 ? 0 : Math.PI, tilt: 0 }); } }
    put('chrome', cyl(0.012, 0.012, 0.1, -D + 0.1, 1.22, wd - 0.5, [0, 0, Math.PI / 2], 8)); put('red', box(0.02, 0.03, 0.02, -D + 0.15, 1.25, wd - 0.5));
    // ovens (hinged doors) then stowage units
    const nO = clamp(Math.floor((wd - 0.06) / 0.32) - 1, 1, 3);
    for (let i = 0; i < nO; i++) {
      const lz = 0.04 + i * 0.31;
      put('darkPlastic', box(D - 0.06, 0.4, 0.3, -D / 2 - 0.02, 1.57, lz + 0.15)); put('metal', box(D - 0.1, 0.012, 0.26, -D / 2 - 0.02, 1.5, lz + 0.15)); put('metal', box(D - 0.1, 0.012, 0.26, -D / 2 - 0.02, 1.63, lz + 0.15));
      put('ledGreen', box(0.004, 0.008, 0.02, 0.0, 1.775, lz + 0.05));
      const id = ovenSet.add(new THREE.Matrix4().multiplyMatrices(Lm, mat([-0.012, 1.38, lz + 0.005])), 'rot', Y_AXIS, 1.7);
      ibox([-0.03, 1.38, lz], [0.06, 1.77, lz + 0.3], 'Oven door', () => { ovenSet.toggle(id); emit('sfx', { name: 'latch', x: xFace }); });
    }
    const unit = (lz0, lz1, y0, y1) => { const c = (lz0 + lz1) / 2, w = lz1 - lz0 - 0.012, hh = y1 - y0 - 0.012, cy = (y0 + y1) / 2, dx = -D / 2 - 0.015, dd = D - 0.05;
      put('metal', box(dd, 0.01, w, dx, y0 + 0.011, c)); put('metal', box(dd, 0.01, w, dx, y1 - 0.011, c)); put('metal', box(dd, hh, 0.01, dx, cy, c - w / 2 + 0.005)); put('metal', box(dd, hh, 0.01, dx, cy, c + w / 2 - 0.005)); put('black', box(0.01, hh, w, -D + 0.04, cy, c));
      put('greyPlastic', box(dd * 0.6, hh * 0.55, w * 0.72, dx, y0 + 0.018 + hh * 0.275, c)); put('white', box(0.004, 0.04, w * 0.4, dx + dd * 0.3 + 0.003, y0 + hh * 0.35, c));
      hinged(doorSetM, imDoorM, new THREE.Matrix4().multiplyMatrices(Lm, mat([0.008, y0 + 0.006, c - w / 2], [0, -Math.PI / 2, 0], [w, hh, w])), 1.7, 'Stowage door'); };
    let lz = 0.04 + nO * 0.31; while (lz < wd - 0.2) { const e = Math.min(wd - 0.03, lz + 0.42); unit(lz, e, 1.365, 1.79); lz = e; }
    lz = 0.03; while (lz < wd - 0.2) { const e = Math.min(wd - 0.03, lz + 0.42); unit(lz, e, 1.815, h - 0.09); lz = e; }
  }
  function galley(x0, x1, z0, z1, faces = [-1, 1], fy = 0, h = 2.2) {
    const D = Math.min(0.46, (x1 - x0) / Math.max(1, faces.length) - 0.03);
    const cx0 = faces.includes(-1) ? x0 + D : x0, cx1 = faces.includes(1) ? x1 - D : x1;
    if (cx1 - cx0 > 0.01) add('laminate', box(cx1 - cx0, h, z1 - z0, (cx0 + cx1) / 2, fy + h / 2, (z0 + z1) / 2));
    add('laminate', box(x1 - x0, 0.03, z1 - z0, (x0 + x1) / 2, fy + h - 0.015, (z0 + z1) / 2)); add('greyPlastic', box(x1 - x0, 0.03, z1 - z0, (x0 + x1) / 2, fy + 0.015, (z0 + z1) / 2));
    addObstacle(x0, x1, fy, fy + h, z0, z1).occ = false; if (cx1 - cx0 > 0.05) { addHeight(cx0, cx1, z0, z1, fy + h, fy ? 1 : 0); addObstacle(cx0, cx1, fy, fy + h, z0, z1); }
    for (const f of faces) galleyFace(f < 0 ? x0 : x1, f, z0, z1, fy, h, D);
  }
  galley(10.25, 11.5, -0.95, 0.95); galley(19.4, 20.5, -0.95, 0.11, [-1]); galley(39.05, 40.2, -0.95, 0.95);
  { const w = wallZ(57.2, 0.6) - 0.02; galley(56.84, CAB_X1, -w, w, [-1]); }
  galley(25.3, UP_X1, -1.62, 1.62, [-1], UF, 1.95);
  { const base = mat([22.33, 0, -1.0], [0, Math.PI / 2, 0]), id = cartSet.add(base, 'slide', X_AXIS, 0.42), ci = cartDefs.length;
    const it = addInteract([22.19, 0.05, -1.0], [22.47, 1.02, -0.6], 'Service cart', () => carts.toggle(ci)); cartDefs.push({ id, it, fy: 0, out: new THREE.Vector3(22.33, 0, -1.25), yaw: Math.PI / 2 }); }
  { const imCup = inst(cyl(0.03, 0.024, 0.075, 0, 0, 0, null, 10), M.white, 40); app.cups = makeLoose(app, root, imCup, cupDefs, 'Cup', 0.04);
    app.trays = makeLoose(app, root, inst(box(0.26, 0.014, 0.34, 0, 0, 0), M.greyPlastic, 40), trayDefs, 'Meal tray', 0.008);
    app.jugs = makeLoose(app, root, inst(merge([cyl(0.06, 0.06, 0.17, 0, 0, 0, null, 14), box(0.02, 0.09, 0.02, 0.07, 0.015, 0)]), M.steel, 12), jugDefs, 'Jug', 0.085); }
  carts = app.carts = makeCarts(app, Object.values(imCart), cartSet, cartDefs);
  for (const im of Object.values(imCart)) { im.count = cartSet.items.length; im.frustumCulled = false; } for (const im of Object.values(imOven)) im.count = ovenSet.items.length; fin(...Object.values(imCart), ...Object.values(imOven));
  // door 2 block beside the stairs: closets and the cart lift (doors face the starboard aisle)
  add('laminate', box(2.1, 2.3, 0.56, 21.55, 1.15, -0.17)); addObstacle(20.5, 22.6, 0, 2.3, -1.0, 0.11); addHeight(19.4, 22.6, -1.0, 0.11, 2.3);
  add('laminate', box(2.1, 0.04, 0.55, 21.55, 2.28, -0.725)); add('greyPlastic', box(2.1, 0.07, 0.55, 21.55, 0.035, -0.725)); add('chrome', cyl(0.012, 0.012, 1.55, 21.28, 1.86, -0.72, [0, 0, Math.PI / 2], 8));
  for (let i = 0; i <= 4; i++) add('laminate', box(0.03, 2.3, 0.55, 20.515 + i * 0.5175, 1.15, -0.725));
  { const hang = [];
    for (const [xc, m, yc, zc, ry] of [[20.68, 'jump'], [20.86, 'curtain'], [21.2, 'jump'], [21.42, 'leather'], [21.75, 'curtain'], [21.9, 'jump'], [CK_X1 + 0.3, 'jump', UF + 1.645, -1.21, 1]]) {
      const y0 = yc ?? 1.845, z0 = zc ?? -0.72;
      const g = merge([softLoft([{ p: [0, -0.03], n: [1, 0], ht: 0.012, hw: 0.04 }, { p: [0, -0.09], n: [1, 0], ht: 0.03, hw: 0.2, pw: 3 }, { p: [0, -0.53], n: [1, 0], ht: 0.036, hw: 0.21, pw: 3 }, { p: [0, -0.86], n: [1, 0], ht: 0.03, hw: 0.2, pw: 3 }, { p: [0, -0.9], n: [1, 0], ht: 0.01, hw: 0.17 }], 8), box(0.006, 0.05, 0.006, 0, -0.01, 0)]);
      if (ry) g.rotateY(Math.PI / 2);
      const mesh = new THREE.Mesh(g, M[m]); mesh.position.set(xc, y0, z0); root.add(mesh); const h = { mesh, a: 0, v: 0, ph: xc * 7, ry }; hang.push(h);
      addInteract(ry ? [xc - 0.2, y0 - 0.9, z0 - 0.05] : [xc - 0.05, y0 - 0.95, z0 - 0.21], ry ? [xc + 0.27, y0 - 0.05, z0 + 0.05] : [xc + 0.05, y0 - 0.05, z0 + 0.21], ry ? 'Uniform jacket' : 'Coat', () => { h.v += (Math.random() < 0.5 ? -1 : 1) * 1.6; emit('sfx', { name: 'step', x: xc, vol: 0.25, rate: 1.4 }); }); }
    app.coats = hang; let t = 0;
    updaters.push((dt) => { dt = Math.min(dt, 0.033); t += dt; for (const h of hang) { if (!state.turb && Math.abs(h.a) < 1e-4 && Math.abs(h.v) < 1e-4) continue; h.v += (-9.81 / 0.55 * Math.sin(h.a) - 0.9 * h.v + state.turb * 2.2 * Math.sin(t * 3.1 + h.ph)) * dt; h.a += h.v * dt; if (Math.abs(h.a) > 0.22) { h.a = Math.sign(h.a) * 0.22; h.v *= -0.4; } if (h.ry) h.mesh.rotation.z = h.a; else h.mesh.rotation.x = h.a; } }); }

  for (let i = 0; i < 4; i++) hinged(doorSetB, imDoorB, mat([20.535 + i * 0.5175, 0.075, -1.006], [0, 0, 0], [0.5, 2.19, 0.5]), 1.65, i === 3 ? 'Cart lift door' : 'Coat closet');
  // cabin crew rest: a door by door 5 on the starboard side, a ladder behind it up to the bunks over the aft cabin
  { const x0 = 55.8, x1 = 56.84, zo = -wallZ(56.3, 0.8) + 0.03, zi = -1.72, w = zi - zo - 0.03, xr = x1 - 0.14;
    add('laminate', box(x1 - x0, 2.2, 0.03, (x0 + x1) / 2, 1.1, zi)); add('laminate', box(x1 - x0, 0.03, w + 0.06, (x0 + x1) / 2, 2.2, zi - w / 2)); add('laminate', box(0.03, 0.12, w + 0.03, x0, 2.14, zi - w / 2)); add('greyPlastic', box(x1 - x0, 0.07, w, (x0 + x1) / 2, 0.035, zi - w / 2));
    addObstacle(x0, x1, 0, 2.2, zi - 0.02, zi + 0.02); addHeight(x0, x1, zo, zi, 2.2);
    for (const z of [zi - 0.2, zi - w + 0.17]) add('chrome', cyl(0.016, 0.016, 2.05, xr, 1.1, z, null, 8)); for (let i = 0; i < 7; i++) add('chrome', cyl(0.013, 0.013, w - 0.37, xr, 0.3 + i * 0.28, zi - w / 2 - 0.015, [Math.PI / 2, 0, 0], 8));
    add('black', box(0.5, 0.02, w - 0.12, xr - 0.2, 2.17, zi - w / 2)); add('chrome', box(0.1, 0.02, 0.03, xr - 0.4, 2.15, zi - w / 2));
    hinged(doorSetB, imDoorB, mat([x0, 0.075, zi - 0.015], [0, Math.PI / 2, 0], [w, 2.04, w]), 1.5, 'Cabin crew rest door');
    addInteract([xr - 0.08, 0.2, zi - w + 0.1], [xr + 0.08, 2.1, zi - 0.1], 'Crew rest ladder', () => { emit('sfx', { name: 'latch', x: xr, rate: 0.7 }); emit('msg', 'The ladder goes up to the cabin crew bunks over the aft cabin. The hatch is latched from above.'); });
    { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.06), new THREE.MeshBasicMaterial({ map: label('CREW REST', 256, 64, '#d8d4ca', '#2a2c31') })); m.position.set(x0 - 0.012, 2.14, zi - w / 2); m.rotation.y = -Math.PI / 2; root.add(m); } }
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.06), new THREE.MeshBasicMaterial({ map: label('CART LIFT', 256, 64, '#d8d4ca', '#2a2c31') })); m.position.set(22.07, 1.7, -1.014); m.rotation.y = Math.PI; root.add(m); }
  // galley floor mats (vinyl, not carpet) at each service area
  for (const [x0, x1, hw] of [[9.0, 10.25, 1.6], [18.3, 19.4, 1.6], [40.2, 41.24, 1.6], [55.64, 56.84, 0]]) { const w = hw || wallZ((x0 + x1) / 2, 0.1) - 0.1; add('vinyl', box(x1 - x0, 0.006, 2 * w, (x0 + x1) / 2, 0.003, 0)); }
  add('vinyl', box(1.2, 0.006, 3.2, 24.7, UF + 0.003, 0));
  // class dividers at the head of each seat zone
  const divider = (x, ctr, out) => {
    if (ctr) { add('laminate', box(0.04, 1.62, 2.0, x, 0.81, 0)); addObstacle(x - 0.02, x + 0.02, 0, 1.62, -1.0, 1.0); addHeight(x - 0.05, x + 0.05, -1.0, 1.0, 1.62); add('white', box(0.012, 0.16, 1.5, x + 0.03, 0.62, 0)); }
    if (out) for (const s of [1, -1]) { const w = wallZ(x, 0.8); add('laminate', box(0.04, 1.62, w - 1.48, x, 0.81, s * (1.48 + w) / 2)); addObstacle(x - 0.02, x + 0.02, 0, 1.62, s * 1.48, s * (w + 0.3)); addHeight(x - 0.05, x + 0.05, s * 1.48, s * (w + 0.3), 1.62); add('white', box(0.012, 0.16, w - 1.8, x + 0.03, 0.62, s * (1.5 + w) / 2)); }
  };
  const logoMat = new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(128, 128, (c) => { c.clearRect(0, 0, 128, 128); c.fillStyle = '#b08f45'; c.beginPath(); c.arc(64, 64, 46, 0, 7); c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(81, 54, 40, 0, 7); c.fill(); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#b08f45'; for (const [x, y, r] of [[92, 44, 4], [106, 68, 2.5], [84, 78, 2]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } }, CLAMP), color: 0x9a9a9a });
  const dividerArt = (x, ctr, out) => {
    if (ctr) { add('darkPlastic', box(0.03, 0.34, 0.56, x + 0.035, 1.28, 0)); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.28), imScr.material); m.material = new THREE.MeshBasicMaterial({ map: ifeTex, color: 0x8a8a8a }); m.position.set(x + 0.052, 1.28, 0); m.rotation.y = Math.PI / 2; root.add(m); addInteract([x, 1.1, -0.28], [x + 0.08, 1.46, 0.28], 'Bulkhead screen', () => { m.userData.off = !m.userData.off; m.material.color.set(m.userData.off ? 0x040404 : 0x8a8a8a); emit('sfx', { name: 'switch', x, vol: 0.3 }); }); }
    if (out) for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), logoMat); m.position.set(x + 0.022, 1.3, s * 2.2); m.rotation.y = Math.PI / 2; root.add(m); }
  };
  dividerArt(23.25, true, false); dividerArt(41.45, false, true); dividerArt(31.55, false, true);
  divider(11.75, false, false); divider(23.25, true, false); divider(31.55, false, true); divider(41.45, false, true);
  divider(8.95, false, true); divider(18.25, false, true); divider(54.55, false, true);
  const panG = merge([box(0.05, 0.4, 0.42, 0.03, 0.2, 0), box(0.01, 0.34, 0.36, 0.06, 0.2, 0)]), imPan = inst(panG, M.jump, 24), panSet = new ToggleSet([imPan], { k: 60, c: 8 });
  const jumps = []; for (const [xw, f] of [[8.97, 1], [18.27, 1], [31.53, -1], [41.43, -1], [54.57, 1]]) for (const zc of [2.2, -2.2]) { jumps.push([xw, f, zc, 0, true]); jumps.push([xw, f, zc - Math.sign(zc) * 0.47, 0, false]); }
  for (const [xw, f, zc, fy, kit] of jumps) {
    const Lm = mat([xw, fy, zc], [0, f > 0 ? 0 : Math.PI, 0]), put = (m, g) => add(m, g.applyMatrix4(Lm)), ez = 0.34 * Math.sign(zc) * f, iz = -0.3 * Math.sign(zc) * f;
    put('greyPlastic', box(0.035, 1.05, 0.46, 0.018, 0.95, 0)); put('jump', softLoft([{ p: [0.06, 0.52], n: [1, 0], ht: 0.02, hw: 0.18 }, { p: [0.06, 0.6], n: [1, 0], ht: 0.04, hw: 0.2, pw: 4 }, { p: [0.06, 1.0], n: [1, 0], ht: 0.04, hw: 0.2, pw: 4 }, { p: [0.06, 1.08], n: [1, 0], ht: 0.02, hw: 0.18 }], 10));
    put('jump', softLoft([{ p: [0.06, 1.18], n: [1, 0], ht: 0.02, hw: 0.11 }, { p: [0.06, 1.24], n: [1, 0], ht: 0.045, hw: 0.14, pw: 3 }, { p: [0.06, 1.38], n: [1, 0], ht: 0.045, hw: 0.14, pw: 3 }, { p: [0.06, 1.44], n: [1, 0], ht: 0.02, hw: 0.11 }], 10));
    if (kit) { const a = new THREE.Vector3(0.02, 0.5, ez - 0.06).applyMatrix4(Lm), b = new THREE.Vector3(0.14, 0.9, ez + 0.06).applyMatrix4(Lm), n = new THREE.Vector3(0.12, 0.88, ez).applyMatrix4(Lm), dv = new THREE.Vector3(1, 0, 0).transformDirection(Lm);
      addInteract([Math.min(a.x, b.x), a.y, Math.min(a.z, b.z)], [Math.max(a.x, b.x), b.y, Math.max(a.z, b.z)], 'Fire extinguisher', () => { fluid.spray(n, dv); emit('sfx', { name: 'spray', x: xw, vol: 0.8 }); emit('msg', 'A short burst of extinguishing agent.'); }); }
    if (kit) { put('red', cyl(0.05, 0.05, 0.3, 0.075, 0.66, ez, null, 12)); put('black', cyl(0.018, 0.022, 0.07, 0.075, 0.84, ez, null, 8)); put('chrome', box(0.02, 0.025, 0.115, 0.07, 0.69, ez)); put('darkPlastic', box(0.03, 0.03, 0.06, 0.1, 0.86, ez)); }
    if (kit) { const a = new THREE.Vector3(0, 1.18, iz - 0.055).applyMatrix4(Lm), b = new THREE.Vector3(0.12, 1.42, iz + 0.055).applyMatrix4(Lm); addInteract([Math.min(a.x, b.x), 1.18, Math.min(a.z, b.z)], [Math.max(a.x, b.x), 1.42, Math.max(a.z, b.z)], 'Interphone', () => { emit('sfx', { name: 'chime', x: xw, vol: 0.5 }); emit('msg', 'Cabin interphone. You call the flight deck; nobody answers.'); }); }
    if (kit) { put('greyPlastic', box(0.05, 0.2, 0.09, 0.04, 1.3, iz)); put('black', box(0.02, 0.17, 0.05, 0.07, 1.3, iz)); }
    for (const dz of [-0.1, 0.1]) put('belt', box(0.006, 0.62, 0.045, 0.105, 0.86, dz)); put('chrome', box(0.014, 0.05, 0.06, 0.11, 0.6, 0));
    const id = panSet.add(new THREE.Matrix4().multiplyMatrices(Lm, mat([0.045, 0.45, 0])), 'rot', Z_AXIS, -1.5); imPan.count = panSet.items.length;
    const e = new THREE.Vector3(0.3, 0, 0).applyMatrix4(Lm), S = { x: e.x, z: e.z, fy, cls: 'crew', yaw: f > 0 ? Math.PI : 0, eye: [e.x, fy + 1.22, e.z] };
    const a = new THREE.Vector3(-0.02, 0.4, -0.23).applyMatrix4(Lm), b = new THREE.Vector3(0.5, 1.5, 0.23).applyMatrix4(Lm);
    addInteract([Math.min(a.x, b.x), fy + 0.4, Math.min(a.z, b.z)], [Math.max(a.x, b.x), fy + 1.5, Math.max(a.z, b.z)], 'Crew jump seat', () => { const o = panSet.toggle(id); emit('sfx', { name: 'latch', x: xw, rate: 0.8 }); if (o) emit('sit', S); });
  }
  fin(imPan);
  // curtains: nine free-hanging pleats per aisle on a ceiling track, simulated in physics.js
  { const pleat = softLoft([{ p: [0, 0], n: [1, 0], ht: 0.012, hw: 0.02, pw: 2 }, { p: [0, -0.06], n: [1, 0], ht: 0.03, hw: 0.036, pw: 2 }, { p: [0, -1.1], n: [1, 0], ht: 0.033, hw: 0.04, pw: 2 }, { p: [0, -2.2], n: [1, 0], ht: 0.036, hw: 0.044, pw: 2 }], 7), defs = [];
    for (const x of [8.95, 11.75, 18.25, 23.25, 31.55, 41.45, 54.55]) for (const sd of [1, -1]) { defs.push({ x, z: sd * 1.53, dir: -sd, width: 0.6 }); add('chrome', box(0.02, 0.02, 0.66, x, 2.345, sd * 1.24)); }
    defs.push({ x: 7.85, z: 0.37, dir: -1, width: 0.74, top: UF + 1.98, floor: UF }); add('chrome', box(0.02, 0.02, 0.8, 7.85, UF + 1.995, 0));
    app.curtains = makeCurtains(app, root, M.curtain, pleat, defs); }
  // nose closet wall: door seams and handles on the forward bulkhead
  { const X0 = CAB_X0, X1 = CAB_X0 + 0.36, xm = (X0 + X1) / 2, dp = X1 - X0;
    add('laminate', box(dp, 0.03, 2.04, xm, 1.965, 0)); add('greyPlastic', box(dp, 0.05, 2.04, xm, 0.025, 0)); for (let i = 0; i <= 4; i++) add('laminate', box(dp, 1.95, 0.03, xm, 0.99, -1.005 + i * 0.5025));
    for (const z of [-0.754, -0.251, 0.251, 0.754]) { for (const y of [0.55, 1.05, 1.5]) { add('white', box(dp - 0.03, 0.014, 0.46, xm - 0.01, y, z)); platforms.push({ x0: X0, x1: X1, z0: z - 0.23, z1: z + 0.23, top: y + 0.008, deck: 0 }); }
      hinged(doorSetB, imDoorB, mat([X1 + 0.008, 0.055, z - 0.236], [0, -Math.PI / 2, 0], [0.472, 1.9, 0.472]), 1.6, 'Stowage locker'); }
    addObstacle(X0, X1, 0, 1.98, -1.02, 1.02); addHeight(X0, X1, -1.02, 1.02, 1.98).hollow = true; }
  // flight-attendant panel (cabin lighting) on the lavatory wall facing door 2
  const fa = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.1), new THREE.MeshBasicMaterial({ map: label('CABIN LTS', 256, 128, '#1d1f24', '#ffd9a8', '600 40px Helvetica, Arial') })); fa.position.set(19.376, 1.45, 1.72); fa.rotation.y = -Math.PI / 2; root.add(fa);
  add('darkPlastic', box(0.012, 0.16, 0.26, 19.384, 1.45, 1.72));
  addInteract([19.3, 1.36, 1.58], [19.42, 1.54, 1.86], 'Cabin lighting', () => { state.cabinMode = (state.cabinMode + 1) % 4; emit('sfx', { name: 'switch', x: 19.4 }); emit('msg', 'Cabin lighting: ' + ['off', 'night', 'dim', 'bright'][state.cabinMode]); });
  // seat tracks let into the floor, ceiling exit signs at each cross-aisle
  for (const z of [0.5, 1.52, 2.0, 2.5]) for (const s of [1, -1]) { add('aluClean', box(42.4, 0.004, 0.03, 32.8, 0.002, s * z)); }
  for (const d of DOORS) { add('darkPlastic', box(0.03, 0.14, 0.36, d, 2.3, 0)); for (const f of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.11), exitMat); m.position.set(d + f * 0.017, 2.3, 0); m.rotation.y = f * Math.PI / 2; root.add(m); } }
  // floor-proximity escape path lights along both aisles
  { const g = []; for (let x = 12; x < 54; x += 1.6) for (const z of [1.03, -1.03]) g.push(box(0.12, 0.004, 0.02, x, 0.004, z)); add('pathLight', merge(g)); }

  // ===== stairs (straight, base at the door-2 cross-aisle, climbing aft) =====
  const NST = 14, run = (STAIR.x1 - STAIR.x0) / NST, rise = UF / NST, zc = (STAIR.z0 + STAIR.z1) / 2, sw = STAIR.z1 - STAIR.z0;
  for (let i = 0; i < NST; i++) { const x = STAIR.x0 + run * (i + 0.5), top = rise * (i + 1); add('carpet', box(run, 0.04, sw, x, top - 0.02, zc)); add('greyPlastic', box(0.02, rise, sw, x - run / 2, top - rise / 2, zc)); add('tread', box(0.05, 0.012, sw, x - run / 2 + 0.02, top + 0.002, zc)); add('pathLight', box(0.006, 0.012, sw - 0.1, x - run / 2 - 0.011, top - 0.03, zc)); }
  for (const z of [STAIR.z0 - 0.02, STAIR.z1 + 0.02]) {
    add('laminate', extrudeZ([[STAIR.x0, 0], [STAIR.x1 + 0.04, 0], [STAIR.x1 + 0.04, UF + 1.0], [STAIR.x1, UF + 1.0], [STAIR.x0, 1.0]], 0.04).translate(0, 0, z)); addObstacle(STAIR.x0, STAIR.x1, 0, UF + 1.0, z - 0.02, z + 0.02);
    const len = Math.hypot(STAIR.x1 - STAIR.x0, UF), ang = Math.atan2(UF, STAIR.x1 - STAIR.x0);
    add('chrome', cyl(0.018, 0.018, len, (STAIR.x0 + STAIR.x1) / 2, UF / 2 + 0.92, z + (z < zc ? 0.05 : -0.05), [0, 0, ang - Math.PI / 2], 8));
  }
  add('laminate', box(0.04, UF - 0.02, sw + 0.08, STAIR.x1 + 0.02, (UF - 0.02) / 2, zc)); addObstacle(STAIR.x1, STAIR.x1 + 0.04, 0, UF - 0.1, STAIR.z0, STAIR.z1);
  add('laminate', box(0.04, 1.0, sw + 0.08, STAIR.x0 - 0.02, UF + 0.5, zc)); addObstacle(STAIR.x0 - 0.04, STAIR.x0, 1.95, UF + 1.0, STAIR.z0, STAIR.z1);
  add('laminate', box(STAIR.x1 - STAIR.x0, 0.2, 0.04, (STAIR.x0 + STAIR.x1) / 2, UF - 0.1, STAIR.z0 - 0.02));
  addSpot([21.0, UF + 1.9, 0.55], [0.7, 0.6, 0.45], 0.6); addSpot([20.2, 2.3, 0.55], [0.35, 0.3, 0.22], 0.6);

  // ===== upper deck furnishings =====
  const upXs = range(CK_X1, UP_X1, 20), WuB = x => wallZ(x, UF + 0.5), BINZ = 1.72;
  const imUp = inst(doorGeom(-0.4, -0.1, 0.035, 1), M.bin, 80), imUpL = inst(latchG.clone().applyMatrix4(mat([0, -0.36, -0.076], [0.25, 0, 0])), M.chrome, 80), upSet = new ToggleSet([imUp, imUpL], { k: 70, c: 9 });
  const lidG = merge([box(0.99, 0.02, 1, 0, 0.01, -0.5), box(0.12, 0.012, 0.04, 0, 0.026, -0.94)]), imLid = inst(lidG, M.bin, 44), lidSet = new ToggleSet([imLid], { k: 60, c: 9 });
  for (const s of [1, -1]) {
    add('bin', loftX(() => [[UF, s * BINZ], [UF + 0.52, s * BINZ], [UF + 0.52, s * (BINZ + 0.03)]], upXs, s > 0));
    add('binIn', loftX(x => [[UF + 0.52, s * (BINZ + 0.03)], [UF + 0.1, s * (BINZ + 0.03)], [UF + 0.1, s * Math.max(BINZ + 0.05, WuB(x))]], upXs, s > 0));
    for (let i = 0; i < upXs.length - 1; i++) {
      const xm = (upXs[i] + upXs[i + 1]) / 2, w = WuB(xm), wd = w - BINZ; if (wd < 0.15 || Math.abs(xm - UP_DOOR) < 0.6 || (s < 0 && xm > 23.3 && xm < 25)) continue;
      const id = lidSet.add(mat([xm, UF + 0.52, s * w], [0, 0, 0], [(upXs[i + 1] - upXs[i]) - 0.01, 1, s * wd]), 'rot', X_AXIS, -1.25); imLid.count = lidSet.items.length;
      addInteract([upXs[i], UF + 0.3, Math.min(s * BINZ, s * w)], [upXs[i + 1], UF + 0.62, Math.max(s * BINZ, s * w)], 'Side stowage bin', () => { lidSet.toggle(id); emit('sfx', { name: 'latch', x: xm }); });
    }
    const rowTop = x => { const b = belts(x); return lerp(b.U1, b.p.top, 0.5); };
    // arched crown following the fuselage, with a flat centre strip
    add('ceiling', loftX(x => { const y0 = rowTop(x), y1 = prof(x).top - 0.2, pts = []; for (let k = 0; k <= 5; k++) { const y = lerp(y0, y1, k / 5); pts.push([y, s * wallZ(x, y)]); } pts.push([y1 + 0.03, s * (wallZ(x, y1) - 0.1)], [y1 + 0.03, 0]); return pts; }, upXs, s < 0));
    // shallow overhead bins
    const YB = UF + 1.4, zb = x => wallZ(x, YB), zh = x => wallZ(x, YB + 0.38) - 0.05;
    add('bin', loftX(x => [[YB + 0.04, s * zb(x)], [YB, s * (zb(x) - 0.03)], [YB - 0.02, s * (zb(x) - 0.34)], [YB + 0.02, s * (zb(x) - 0.34)]], upXs, s < 0));
    add('binIn', loftX(x => [[YB + 0.02, s * (zb(x) - 0.34)], [YB + 0.04, s * (zb(x) - 0.03)], [YB + 0.38, s * (zh(x) + 0.04)], [YB + 0.4, s * zh(x)]], upXs, s < 0));
    add('sideWash', loftX(x => [[YB - 0.012, s * (zb(x) - 0.05)], [YB - 0.016, s * (zb(x) - 0.11)]], upXs, s < 0));
    add('wash', loftX(x => [[YB + 0.41, s * (zh(x) - 0.02)], [YB + 0.43, s * (zh(x) - 0.08)]], upXs, s < 0));
    for (let i = 0; i < upXs.length - 1; i++) {
      const xm = (upXs[i] + upXs[i + 1]) / 2; if (Math.abs(xm - UP_DOOR) < 0.7 || xm > 24.9 || xm < CK_X1 + 1.3 || (s < 0 && xm > 23.3)) continue;
      const id = upSet.add(mat([xm, YB + 0.4, s * zh(xm)], [0, 0, 0], [(upXs[i + 1] - upXs[i]) - 0.012, 1, s]), 'rot', X_AXIS, 1.45);
      addInteract([upXs[i], YB - 0.02, Math.min(s * zh(xm), s * (zb(xm) - 0.4))], [upXs[i + 1], YB + 0.42, Math.max(s * zh(xm), s * (zb(xm) - 0.4))], 'Overhead bin', () => { emit('sfx', { name: upSet.toggle(id) ? 'latch' : 'bin_close', x: xm }); });
    }
    // upper deck emergency exit with its slide pack
    const ez = y => s * (wallZ(UP_DOOR, y) - 0.05);
    add('bin', loftX(x => [UF + 0.02, UF + 0.6, UF + 1.2, UF + 1.83].map(y => [y, s * (wallZ(x, y) - 0.05)]), [UP_DOOR - 0.54, UP_DOOR + 0.54], s < 0));
    add('greyPlastic', softLoft([{ p: [UP_DOOR - 0.5, UF + 0.44], ht: 0.3, hw: 0.2, zc: ez(UF + 0.4) - s * 0.28 }, { p: [UP_DOOR - 0.44, UF + 0.44], ht: 0.42, hw: 0.29, zc: ez(UF + 0.4) - s * 0.28, pw: 4 }, { p: [UP_DOOR + 0.44, UF + 0.44], ht: 0.42, hw: 0.29, zc: ez(UF + 0.4) - s * 0.28, pw: 4 }, { p: [UP_DOOR + 0.5, UF + 0.44], ht: 0.3, hw: 0.2, zc: ez(UF + 0.4) - s * 0.28 }], 10));
    add('black', cyl(0.09, 0.09, 0.02, UP_DOOR, UF + 1.35, ez(UF + 1.35) - s * 0.012, [Math.PI / 2 - s * 0.35, 0, 0], 14)); add('red', box(0.28, 0.045, 0.03, UP_DOOR, UF + 1.05, ez(UF + 1.05) - s * 0.03));
    addObstacle(UP_DOOR - 0.5, UP_DOOR + 0.5, UF, UF + 0.9, s * 1.1, s * 2.4);
    addInteract([UP_DOOR - 0.2, UF + 0.95, Math.min(ez(UF + 1.05), ez(UF + 1.05) - s * 0.12)], [UP_DOOR + 0.2, UF + 1.15, Math.max(ez(UF + 1.05), ez(UF + 1.05) - s * 0.12)], 'Upper exit handle', () => { emit('sfx', { name: 'latch', x: UP_DOOR }); emit('msg', 'The exit is plugged shut by cabin pressure. It stays closed in flight.'); });
    { const e = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.11), exitMat); e.position.set(UP_DOOR, UF + 1.86, s * (wallZ(UP_DOOR, UF + 1.86) - 0.12)); e.rotation.y = s > 0 ? Math.PI : 0; e.rotation.x = s * 0.6; root.add(e); }
  }
  imUp.count = imUpL.count = upSet.items.length; fin(imUp, imUpL);
  fin(imLid);

  // ===== fixed downlights =====
  for (const d of DOORS) addSpot([d, 2.33, 0], [0.5, 0.42, 0.3], 0.62);

  // ===== emit static meshes =====
  const matMap = { carpet: M.carpet, laminate: M.laminate, bin: M.bin, binIn: M.binIn, ceiling: M.ceiling, wash: M.wash, sideWash: M.sideWash, white: M.white, black: M.black, red: M.red, chrome: M.chrome, darkPlastic: M.darkPlastic,
    chromeD: M.steel, metal: M.metal, greyPlastic: M.greyPlastic,
    mirror: M.std({ color: 0xdfe6ea, metalness: 1, roughness: 0.12, envMapIntensity: 1.5 }),
    lavLight: new THREE.MeshBasicMaterial({ color: 0xfff1dc }), kick: M.kick, lavWall: M.lavWall, vinyl: M.vinyl, seatShell: M.seatShell, aluClean: M.aluClean, tread: M.tread, steel: M.steel, pillow: M.pillow, leather: M.leather, jump: M.jump, blanket: M.blanket, curtain: M.curtain, tieback: M.tieback, wood: M.wood, belt: M.belt, pathLight: new THREE.MeshBasicMaterial({ color: 0x3c8f5a }), galleyLight: new THREE.MeshBasicMaterial({ color: 0x9a8468 }), ledGreen: new THREE.MeshBasicMaterial({ color: 0x4dff7a }) };
  for (const k in G) { const m = new THREE.Mesh(merge(G[k]), matMap[k]); m.name = 'static:' + k; root.add(m); }

  app.cabin = { root, lavatories, sets: { hookSet, armSet, doorSetB, doorSetM, leverSet, flapSet, panSet, outSet, ctrSet, upSet, traySet, shadeSet, lidSet, recSet, beltSet, cartSet, ovenSet }, seats };
}

// ---- collision queries used by the player ----
export function mainHalfWidth(x) { return wallZ(x, 0.45); }
export function upperHalfWidth(x) { return Math.min(1.72, wallZ(x, UF + 0.3)); }
