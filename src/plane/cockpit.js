// Flight deck: panels with live displays, overhead switches wired to aircraft systems, MCP, yokes, seats, door.
import { THREE, clamp, lerp, merge, mat, box, cyl, extrudeZ, loftX, quad, canvasTex } from './util.js';
import { state, updaters, addObstacle, addInteract, ToggleSet, springObj, emit } from './sys.js';
import { addSpot } from './lighting.js';
import { wallZ, UF, CK_X1 } from './airframe.js';
import { softLoft } from './cabin.js';

export async function init(app) {
  const { scene, M } = app;
  const root = new THREE.Group(); root.name = 'cockpit'; scene.add(root);
  const G = {}, add = (m, g) => { (G[m] = G[m] || []).push(g); return g; };
  const clampTex = { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, aniso: 8 };
  const panelMats = [];
  const lit = (tex) => { const m = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, side: THREE.DoubleSide }); panelMats.push(m); return m; };

  // ---- rear wall + door
  const X = CK_X1, DW = 0.36;
  for (const s of [1, -1]) {
    const pos = []; const n = 10, y0 = UF, y1 = UF + 2.75;
    for (let i = 0; i < n; i++) { const ya = lerp(y0, y1, i / n), yb = lerp(y0, y1, (i + 1) / n), wa = Math.max(DW, wallZ(X, ya) + 0.05), wb = Math.max(DW, wallZ(X, yb) + 0.05); pos.push(X, ya, s * DW, X, ya, s * wa, X, yb, s * wb, X, ya, s * DW, X, yb, s * wb, X, yb, s * DW); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2)); g.computeVertexNormals(); add('bin', g);
    addObstacle(X - 0.03, X + 0.03, UF, UF + 2.2, s * DW, s * 2.6);
  }
  add('bin', box(0.03, 0.9, DW * 2, X, UF + 2.3, 0));
  const door = new THREE.Mesh(merge([box(0.03, 1.85, DW * 2 - 0.01, 0, 0.925, DW), box(0.05, 0.03, 0.09, 0.03, 1.0, DW * 2 - 0.08), box(0.05, 0.03, 0.09, -0.03, 1.0, DW * 2 - 0.08)]), M.laminate);
  door.position.set(X, UF, -DW); root.add(door);
  const dOb = addObstacle(X - 0.03, X + 0.03, UF, UF + 1.9, -DW, DW), dSp = springObj(door, (o, p) => { o.rotation.y = p * 1.62; }, { k: 40, c: 9 });
  let dOpen = false; addInteract([X - 0.08, UF + 0.2, -DW], [X + 0.08, UF + 1.85, DW], 'Flight deck door', () => { dOpen = !dOpen; dSp.target = dOpen ? 1 : 0; dOb.on = !dOpen; emit('sfx', { name: 'door', x: X }); });

  // ---- cabin side of the wall: closets either side of a short vestibule, placards, keypad
  const sign = (t, w, h, x, y, z, bg, fg) => { const tex = canvasTex(256, 64, (c) => { c.fillStyle = bg; c.fillRect(0, 0, 256, 64); c.fillStyle = fg; c.font = '600 24px Helvetica, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 128, 33); }, clampTex); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex })); m.position.set(x, y, z); m.rotation.y = Math.PI / 2; root.add(m); };
  sign('FLIGHT DECK', 0.3, 0.075, X + 0.035, UF + 2.0, 0, '#1a1206', '#ffb23a'); sign('CREW ONLY', 0.2, 0.05, X + 0.022, UF + 1.6, 0, '#d8d4ca', '#b3261e');
  add('darkPlastic', box(0.02, 0.12, 0.08, X + 0.02, UF + 1.2, DW + 0.08)); add('chrome', box(0.05, 1.92, 0.025, X, UF + 0.96, DW + 0.012)); add('chrome', box(0.05, 1.92, 0.025, X, UF + 0.96, -DW - 0.012));
  sign('CREW REST', 0.2, 0.05, X + 0.584, UF + 1.86, -0.76, '#d8d4ca', '#2a2c31');
  for (const s of [-1, 1]) {
    add('laminate', box(0.55, 1.2, 0.28, X + 0.3, UF + 0.6, s * 1.58)); add('laminate', box(0.55, 0.1, 0.92, X + 0.3, UF + 1.81, s * 0.98)); add('laminate', box(0.03, 1.8, 0.92, X + 0.03, UF + 0.9, s * 0.98));
    for (const zz of [0.535, 0.99, 1.44]) add('laminate', box(0.55, 1.8, 0.03, X + 0.3, UF + 0.9, s * zz)); add('greyPlastic', box(0.55, 0.06, 0.92, X + 0.3, UF + 0.03, s * 0.98));
    add('white', box(0.5, 0.04, 0.42, X + 0.3, UF + 0.44, s * 0.76)); add('white', box(0.5, 0.03, 0.42, X + 0.3, UF + 1.15, s * 0.76));
    add('chrome', cyl(0.01, 0.01, 0.42, X + 0.3, UF + 1.66, s * 1.215, [Math.PI / 2, 0, 0], 8)); 
    addObstacle(X, X + 0.58, UF, UF + 1.9, s * 0.52, s * 2.6).occ = false;
    for (const [zc, w, lab] of [[0.76, 0.44, s < 0 ? 'Crew rest door' : 'Coat closet'], [1.22, 0.44, s < 0 ? 'Crew closet' : 'Coat closet']]) app.hinged(mat([X + 0.59, UF + 0.07, s * zc - w / 2], [0, -Math.PI / 2, 0], [w, 1.72, w]), 1.6, lab);
    add('red', cyl(0.045, 0.045, 0.3, X + 0.5, UF + 0.62, s * 0.46, null, 12)); add('black', cyl(0.018, 0.02, 0.07, X + 0.5, UF + 0.8, s * 0.46, null, 8)); add('chrome', box(0.02, 0.025, 0.1, X + 0.5, UF + 0.64, s * 0.5));
    { const n = new THREE.Vector3(X + 0.55, UF + 0.84, s * 0.46), dv = new THREE.Vector3(1, 0, 0); addInteract([X + 0.44, UF + 0.46, s * 0.46 - 0.06], [X + 0.56, UF + 0.86, s * 0.46 + 0.06], 'Fire extinguisher', () => { app.fluid.spray(n, dv); emit('sfx', { name: 'spray', x: X, vol: 0.8 }); emit('msg', 'A short burst of extinguishing agent.'); }); }
  }
  // ---- coaming, glareshield, panel carcass, pedestal, side consoles
  add('black', loftX(x => { const y = lerp(2.9, 3.6, clamp((x - 2.3) / 1.1, 0, 1)), w = wallZ(x, y) + 0.1; return [[y, -w], [y, w]]; }, [2.3, 2.85, 3.4], true));
  add('brownDark', box(0.3, 0.07, 2.7, 3.33, 3.585, 0)); add('brown', box(0.12, 0.6, 2.7, 3.3, 3.26, 0)); add('brown', box(0.5, 0.45, 2.7, 3.1, 2.84, 0));
  add('brown', box(1.05, 0.56, 0.54, 3.975, UF + 0.28, 0));
  for (const s of [1, -1]) { add('brown', box(1.15, 0.5, 0.42, 4.125, UF + 0.25, s * 1.2)); add('darkPlastic', cyl(0.035, 0.035, 0.05, 3.7, UF + 0.525, s * 1.2, null, 12)); add('brownDark', box(0.3, 0.2, 0.2, 4.45, UF + 0.6, s * 1.25)); }
  addObstacle(2.2, 3.52, UF, UF + 2, -2.5, 2.5).occ = false; addObstacle(3.45, 4.5, UF, UF + 0.6, -0.27, 0.27); for (const s of [1, -1]) addObstacle(3.55, 4.7, UF, UF + 0.52, s * 0.99, s * 2.5);

  // ---- main instrument panel (live canvas)
  const PW = 2048, PH = 512;
  const D = { cpfd: [70, 70, 330, 330], cnd: [430, 70, 330, 330], eicas: [860, 70, 330, 330], fnd: [1290, 70, 330, 330], fpfd: [1650, 70, 330, 330] };
  const panelTex = canvasTex(PW, PH, (c) => {
    c.fillStyle = '#6b4a35'; c.fillRect(0, 0, PW, PH);
    c.fillStyle = '#3a2a22'; for (const k in D) { const [x, y, w, h] = D[k]; c.fillRect(x - 16, y - 16, w + 32, h + 32); c.strokeStyle = '#111'; c.lineWidth = 3; c.strokeRect(x - 16, y - 16, w + 32, h + 32); }
    c.fillStyle = '#c9c9c9'; for (const k in D) { const [x, y, w, h] = D[k]; for (const [px, py] of [[x - 10, y - 10], [x + w + 10, y - 10], [x - 10, y + h + 10], [x + w + 10, y + h + 10]]) { c.beginPath(); c.arc(px, py, 3, 0, 7); c.fill(); } }
    // standby instruments + gear lever + brake pressure
    c.fillStyle = '#111'; c.fillRect(1222, 240, 26, 150); c.fillStyle = '#eee'; c.beginPath(); c.arc(1235, 262, 17, 0, 7); c.fill();
    c.fillStyle = '#7b7f86'; for (let x = 20; x < PW; x += 170) for (const y of [14, 498]) { c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); c.strokeStyle = '#222'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - 3, y); c.lineTo(x + 3, y); c.stroke(); } // panel screws
  }, clampTex);
  const pc = panelTex.userData.ctx;
  const pA = [3.385, 3.0, 1.3], pB = [3.385, 3.0, -1.3], pC = [3.345, 3.56, -1.3], pD = [3.345, 3.56, 1.3];
  root.add(new THREE.Mesh(quad(pA, pB, pC, pD), lit(panelTex)));

  const PP = (px, py, off = 0) => { const y = 3.56 - py / 512 * 0.56; return [3.385 - (y - 3.0) / 0.56 * 0.04 + off, y, 1.3 - px / 2048 * 2.6]; };
  for (const k in D) {
    const [x, y, w, h] = D[k], c = PP(x + w / 2, y + h / 2), wz = w / 2048 * 2.6, hy = h / 512 * 0.56, t = 0.016;
    add('brownDark', box(0.016, t, wz + 2 * t, c[0] + 0.008, c[1] + hy / 2 + t / 2, c[2])); add('brownDark', box(0.016, t, wz + 2 * t, c[0] + 0.01, c[1] - hy / 2 - t / 2, c[2]));
    add('brownDark', box(0.016, hy, t, c[0] + 0.009, c[1], c[2] + wz / 2 + t / 2)); add('brownDark', box(0.016, hy, t, c[0] + 0.009, c[1], c[2] - wz / 2 - t / 2));
    { const a = PP(x, 462), b = PP(x + w, 496, 0.03); addInteract([a[0] - 0.01, b[1], Math.min(a[2], b[2])], [3.54, a[1], Math.max(a[2], b[2])], 'Display brightness', () => { state.panelLt = state.panelLt > 0.8 ? 0.2 : state.panelLt + 0.4; emit('sfx', { name: 'switch', x: 4, vol: 0.4 }); }); }
    for (const f of [0.2, 0.5, 0.8]) { const q = PP(x + w * f, 478, 0.008); add('darkPlastic', cyl(0.008, 0.009, 0.016, q[0], q[1], q[2], [0, 0, Math.PI / 2], 8)); }
  }
  for (const [px, py] of [[795, 150], [795, 300], [1235, 150]]) { const q = PP(px, py, 0.006), g = new THREE.TorusGeometry(0.039, 0.006, 6, 18); g.rotateY(Math.PI / 2); g.translate(q[0], q[1], q[2]); add('black', g); }
  { const q = PP(1235, 262); add('darkPlastic', box(0.075, 0.014, 0.014, q[0] + 0.037, q[1], q[2])); add('white', cyl(0.024, 0.024, 0.018, q[0] + 0.08, q[1], q[2], [Math.PI / 2, 0, 0], 14));
    addInteract([q[0], q[1] - 0.04, q[2] - 0.04], [3.54, q[1] + 0.04, q[2] + 0.04], 'Landing gear lever', () => app.flight.gearLever()); }
  for (const s of [1, -1]) { add('red', box(0.012, 0.03, 0.04, 3.487, 3.585, s * 0.6)); add('amber', box(0.012, 0.03, 0.04, 3.487, 3.585, s * 0.66)); add('chrome', cyl(0.012, 0.012, 0.5, 3.56, UF + 0.3, s * 0.6, [Math.PI / 2, 0, 0], 8)); }
  { const z = uz0(650); add('darkPlastic', cyl(0.018, 0.018, 0.012, 3.492, 3.575, z, [Math.PI / 2, 0, 0], 14)); }
  function pfd([x, y, w, h]) {
    const c = pc; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = '#050608'; c.fillRect(x, y, w, h);
    const cx = x + w * 0.47, cy = y + h * 0.5, R = w * 0.3;
    c.save(); c.beginPath(); c.roundRect(cx - R, cy - R, 2 * R, 2 * R, 18); c.clip(); c.translate(cx, cy); c.rotate(-state.bank * Math.PI / 180); const pp = (state.pitch + state.vs / 900) * 5;
    c.fillStyle = '#2f6fd0'; c.fillRect(-300, -300 + pp, 600, 300); c.fillStyle = '#7a4a1c'; c.fillRect(-300, pp, 600, 300); c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(-300, pp); c.lineTo(300, pp); c.stroke();
    c.font = '11px Helvetica, Arial'; c.fillStyle = '#fff'; c.textAlign = 'center';
    for (const d of [-20, -10, 10, 20]) { c.beginPath(); c.moveTo(-26, pp - d * 5); c.lineTo(26, pp - d * 5); c.stroke(); c.fillText(Math.abs(d), -38, pp - d * 5 + 4); }
    for (const d of [-15, -5, 5, 15]) { c.beginPath(); c.moveTo(-12, pp - d * 5); c.lineTo(12, pp - d * 5); c.stroke(); }
    c.restore();
    c.fillStyle = '#000'; c.strokeStyle = '#fff'; c.lineWidth = 2; c.fillRect(cx - 62, cy - 4, 40, 8); c.strokeRect(cx - 62, cy - 4, 40, 8); c.fillRect(cx + 22, cy - 4, 40, 8); c.strokeRect(cx + 22, cy - 4, 40, 8); c.fillRect(cx - 3, cy - 3, 6, 6); c.strokeRect(cx - 3, cy - 3, 6, 6);
    c.strokeStyle = '#d048d0'; c.beginPath(); c.moveTo(cx - 55, cy - 9); c.lineTo(cx + 55, cy - 9); c.moveTo(cx, cy - 60); c.lineTo(cx, cy + 40); c.stroke(); // flight director
    // tapes
    const tape = (tx, val, step, px, fmt, wd) => { c.fillStyle = '#3b3f46'; c.fillRect(tx, cy - R, wd, 2 * R); c.fillStyle = '#fff'; c.font = '13px Helvetica, Arial'; c.textAlign = 'right';
      const base = Math.round(val / step) * step; for (let i = -4; i <= 4; i++) { const v = base + i * step, yy = cy - (v - val) / step * px; if (yy < cy - R + 8 || yy > cy + R - 4) continue; c.fillText(fmt(v), tx + wd - 6, yy + 5); }
      c.fillStyle = '#000'; c.strokeStyle = '#fff'; c.fillRect(tx - 2, cy - 14, wd + 4, 28); c.strokeRect(tx - 2, cy - 14, wd + 4, 28); c.fillStyle = '#fff'; c.font = '600 17px Helvetica, Arial'; c.fillText(fmt(Math.round(val)), tx + wd - 5, cy + 6); };
    tape(x + 8, state.ias, 20, 30, v => v, 44); tape(x + w - 70, state.alt, 200, 30, v => v, 64);
    c.fillStyle = '#35e05a'; c.font = '600 14px Helvetica, Arial'; c.textAlign = 'center'; c.fillText('SPD', cx - 70, y + 22); c.fillText(Math.abs(state.hdgSel - state.hdg) > 0.5 ? 'HDG SEL' : 'LNAV', cx, y + 22); c.fillText(Math.abs(state.vs) > 50 ? 'V/S' : 'VNAV PTH', cx + 78, y + 22); c.fillText('CMD', cx, y + 42);
    c.fillStyle = '#d048d0'; c.fillText('.850', x + 30, y + 44); c.fillText(String(state.altSel), x + w - 38, y + 44);
    c.fillStyle = '#fff'; c.font = '600 15px Helvetica, Arial'; c.fillText(String(Math.round(state.hdg)).padStart(3, '0') + '° MAG', cx, y + h - 12);
    if (!state.ap && app.flight) { const q = app.flight.rwPos(); if (q.al < 300 && q.al > -40000 && Math.abs(q.cr) < 9000) { // instrument landing guidance: fly towards the diamonds
        const loc = clamp(Math.atan2(q.cr, 3600 - q.al) * 57.3 / 2.5, -1, 1), hAgl = state.alt / 3.28084 - 7.1, gs = clamp((Math.atan2(hAgl, 300 - q.al) * 57.3 - 3) / 0.7, -1, 1), dm = (px, py) => { c.beginPath(); c.moveTo(px, py - 7); c.lineTo(px + 5, py); c.lineTo(px, py + 7); c.lineTo(px - 5, py); c.closePath(); c.fill(); };
        c.strokeStyle = '#fff'; c.lineWidth = 1; for (const k of [-1, -0.5, 0.5, 1]) { c.beginPath(); c.arc(cx + k * 60, cy + R + 14, 3, 0, 7); c.stroke(); c.beginPath(); c.arc(cx + R + 12, cy + k * 60, 3, 0, 7); c.stroke(); }
        c.fillStyle = '#d048d0'; dm(cx - loc * 60, cy + R + 14); dm(cx + R + 12, cy + gs * 60); } }
    c.restore();
  }
  function nd([x, y, w, h]) {
    const c = pc; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = '#050608'; c.fillRect(x, y, w, h);
    const cx = x + w / 2, cy = y + h * 0.86, R = h * 0.7; c.strokeStyle = '#fff'; c.fillStyle = '#fff'; c.lineWidth = 1.5; c.font = '12px Helvetica, Arial'; c.textAlign = 'center';
    c.beginPath(); c.arc(cx, cy, R, Math.PI * 1.17, Math.PI * 1.83); c.stroke(); c.beginPath(); c.arc(cx, cy, R / 2, Math.PI * 1.17, Math.PI * 1.83); c.setLineDash([4, 6]); c.stroke(); c.setLineDash([]);
    for (let d = Math.floor((state.hdg - 60) / 10) * 10; d <= state.hdg + 60; d += 10) { const a = (d - state.hdg) * Math.PI / 180; if (Math.abs(a) > 1.02) continue; const sx = Math.sin(a), sy = -Math.cos(a); c.beginPath(); c.moveTo(cx + sx * R, cy + sy * R); c.lineTo(cx + sx * (R - 9), cy + sy * (R - 9)); c.stroke(); if (d % 30 === 0) c.fillText(String(((d % 360) + 360) % 360 / 10), cx + sx * (R - 20), cy + sy * (R - 20) + 4); }
    const ra = (284 - state.hdg) * Math.PI / 180; c.strokeStyle = '#d048d0'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.sin(ra) * R * 1.1, cy - Math.cos(ra) * R * 1.1); c.stroke();
    c.fillStyle = '#fff'; for (const [t, k] of [['ORLIN', 0.42], ['VESPA', 0.83]]) { const px = cx + Math.sin(ra) * R * k, py = cy - Math.cos(ra) * R * k; c.beginPath(); c.moveTo(px, py - 6); c.lineTo(px + 5, py + 4); c.lineTo(px - 5, py + 4); c.closePath(); c.stroke(); c.fillText(t, px + 30, py + 4); }
    c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(cx, cy - 4); c.lineTo(cx - 9, cy + 12); c.lineTo(cx + 9, cy + 12); c.closePath(); c.stroke();
    const sa = (state.hdgSel - state.hdg) * Math.PI / 180; c.strokeStyle = '#d048d0'; c.setLineDash([5, 5]); c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.sin(sa) * R, cy - Math.cos(sa) * R); c.stroke(); c.setLineDash([]);
    c.textAlign = 'left'; c.fillStyle = '#fff'; c.fillText('GS 492  TAS 488', x + 8, y + 18); c.fillStyle = '#35e05a'; c.fillText('HDG ' + String(Math.round(state.hdg)).padStart(3, '0') + ' MAG', x + 8, y + 36); c.textAlign = 'right'; c.fillStyle = '#d048d0'; c.fillText('VESPA', x + w - 8, y + 18); c.fillStyle = '#fff'; c.fillText('214 NM', x + w - 8, y + 36);
    c.restore();
  }
  // Legends: each character is cut as real geometry (rasterised once from the typeface, then built as raised strips), lit from behind like a lightplate.
  const legendMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false, side: THREE.DoubleSide }), legendQ = [];
  const ecv = document.createElement('canvas'), ectx = ecv.getContext('2d', { willReadFrequently: true }), EK = 1.5;
  const engrave = (S, text, cx, cy, px, align = 'center', weight = '600') => {
    const font = `${weight} ${px * EK}px Helvetica, Arial`; ectx.font = font; const w = Math.ceil(ectx.measureText(text).width) + 4, h = Math.ceil(px * EK * 1.4); ecv.width = w; ecv.height = h;
    ectx.fillStyle = '#000'; ectx.fillRect(0, 0, w, h); ectx.fillStyle = '#fff'; ectx.font = font; ectx.textBaseline = 'alphabetic'; const by = Math.round(px * EK * 1.05); ectx.fillText(text, 2, by);
    const d = ectx.getImageData(0, 0, w, h).data, x0 = align === 'center' ? cx - (w / EK) / 2 : cx;
    for (let r = 0; r < h; r++) { let st = -1; for (let c = 0; c <= w; c++) { const on = c < w && d[(r * w + c) * 4] > 110; if (on && st < 0) st = c; if (!on && st >= 0) { const xa = x0 + (st - 2) / EK, xb = x0 + (c - 2) / EK, ya = cy + (r - by) / EK, yb = cy + (r + 1 - by) / EK; legendQ.push(S(xa, yb), S(xb, yb), S(xb, ya), S(xa, yb), S(xb, ya), S(xa, ya)); st = -1; } } }
  };
  const S_PANEL = (px, py) => PP(px, py, 0.0012), S_MCP = (px, py) => [3.4832, 3.645 - py / 128 * 0.1, 0.44 - px / 1024 * 0.88], S_PED = (px, py) => QP(px, py, 0.0012);
  for (const [t, x] of [['CAPT PFD', 235], ['CAPT ND', 595], ['EICAS', 1025], ['F/O ND', 1455], ['F/O PFD', 1815]]) engrave(S_PANEL, t, x, 452, 15);
  engrave(S_PANEL, 'GEAR', 1235, 410, 13); engrave(S_PANEL, 'UP', 1262, 250, 13); engrave(S_PANEL, 'DN', 1262, 385, 13); engrave(S_PANEL, 'STBY ATT', 795, 198, 10); engrave(S_PANEL, 'STBY IAS', 795, 348, 10); engrave(S_PANEL, 'STBY ALT', 1235, 198, 10);
  for (const [x, lab] of [[200, 'IAS / MACH'], [480, 'HDG'], [650, 'VERT SPD'], [830, 'ALTITUDE']]) { engrave(S_MCP, lab, x, 11, 12); engrave(S_MCP, '-', x - 40, 97, 14); engrave(S_MCP, '+', x + 40, 97, 14); }
  for (const [x, y, t] of [[60, 40, 'A/T ARM'], [60, 92, 'THR'], [330, 40, 'LNAV'], [330, 92, 'VNAV'], [400, 92, 'FLCH'], [560, 92, 'HOLD'], [940, 30, 'CMD L'], [940, 64, 'CMD C'], [940, 98, 'CMD R'], [740, 92, 'LOC'], [980, 64, 'APP']]) engrave(S_MCP, t, x, y + 9, 11);

  // Standby instruments: mechanical. A gyro ball, and pointers on spindles over dials with cut index marks.
  const stby = {};
  { const dial = (px, py) => { const q = PP(px, py, 0.003), g = new THREE.Group(); g.position.set(q[0], q[1], q[2]); root.add(g); add('black', cyl(0.036, 0.036, 0.004, q[0] - 0.001, q[1], q[2], [0, 0, Math.PI / 2], 24)); return g; };
    const ticks = (g, n, big) => { const parts = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, L2 = i % big === 0 ? 0.008 : 0.004, r = 0.031 - L2 / 2, b = new THREE.BoxGeometry(0.0008, L2, 0.0012); b.rotateX(-a); b.translate(0.0018, Math.cos(a) * r, -Math.sin(a) * r); parts.push(b); } g.add(new THREE.Mesh(merge(parts), legendMat)); };
    const needle = (g, len, wd) => { const m = new THREE.Mesh(merge([box(0.001, len, wd, 0.004, len / 2 - 0.004, 0), cyl(0.004, 0.004, 0.003, 0.004, 0, 0, [0, 0, Math.PI / 2], 10)]), M.white); g.add(m); return m; };
    const gi = dial(795, 300); ticks(gi, 40, 5); stby.ias = needle(gi, 0.027, 0.002);
    const ga = dial(1235, 150); ticks(ga, 50, 5); stby.alt100 = needle(ga, 0.028, 0.0018); stby.alt1000 = needle(ga, 0.017, 0.0035);
    const gt = dial(795, 150), ball = new THREE.Group(); gt.add(ball); stby.ball = ball;
    const top = new THREE.SphereGeometry(0.03, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), bot = new THREE.SphereGeometry(0.03, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    ball.add(new THREE.Mesh(top, new THREE.MeshBasicMaterial({ color: 0x2f6fd0 })), new THREE.Mesh(bot, new THREE.MeshBasicMaterial({ color: 0x6a3f18 })));
    { const eq = new THREE.TorusGeometry(0.0301, 0.0006, 4, 28); eq.rotateX(Math.PI / 2); ball.add(new THREE.Mesh(eq, M.white)); for (const d of [10, -10, 20, -20]) { const r = d * Math.PI / 180, t2 = new THREE.TorusGeometry(0.0301 * Math.cos(r), 0.0004, 4, 20, 0.5); t2.rotateX(Math.PI / 2); t2.rotateY(-0.25); t2.translate(0, 0.0301 * Math.sin(r), 0); ball.add(new THREE.Mesh(t2, M.white)); } }
    ball.scale.set(0.35, 1, 1); ball.position.x = 0.002;
    gt.add(new THREE.Mesh(merge([box(0.001, 0.0016, 0.012, 0.0135, 0, 0.012), box(0.001, 0.0016, 0.012, 0.0135, 0, -0.012), box(0.001, 0.003, 0.003, 0.0135, 0, 0)]), new THREE.MeshBasicMaterial({ color: 0xffa51e })));
  }
  const _qb = new THREE.Quaternion(), _qp = new THREE.Quaternion(), AX = new THREE.Vector3(1, 0, 0), AZ = new THREE.Vector3(0, 0, 1);
  function standby() {
    stby.ias.rotation.x = -(state.ias / 400) * Math.PI * 2; stby.alt100.rotation.x = -((state.alt % 1000) / 1000) * Math.PI * 2; stby.alt1000.rotation.x = -((state.alt % 10000) / 10000) * Math.PI * 2;
    _qb.setFromAxisAngle(AX, state.bank * Math.PI / 180); _qp.setFromAxisAngle(AZ, -(state.pitch + state.vs / 900) * Math.PI / 180); stby.ball.quaternion.copy(_qb).multiply(_qp);
  }
  function eicas([x, y, w, h], t) {
    const c = pc; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = '#050608'; c.fillRect(x, y, w, h); c.font = '13px Helvetica, Arial'; c.textAlign = 'center';
    for (let i = 0; i < 4; i++) {
      const cx = x + 48 + i * 78, n1 = (state.n1 ?? 87.4) + Math.sin(t * 0.3 + i) * 0.15, egt = 612 + i * 3 + Math.sin(t * 0.2 + i * 2) * 2;
      for (const [cy, v, mx, lab] of [[y + 70, n1, 110, 'N1'], [y + 170, egt, 950, 'EGT']]) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, 28, 0, Math.PI * 1.25); c.stroke(); const a = v / mx * Math.PI * 1.25; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * 28, cy + Math.sin(a) * 28); c.stroke(); c.strokeStyle = '#e03030'; c.beginPath(); c.arc(cx, cy, 28, Math.PI * 1.17, Math.PI * 1.25); c.stroke(); c.fillStyle = '#fff'; c.fillText(v.toFixed(lab === 'N1' ? 1 : 0), cx + 4, cy - 34); if (i === 0) { c.fillStyle = '#35c8e0'; c.fillText(lab, x + w / 2 - 4, cy + 44); } }
    }
    c.fillStyle = '#35c8e0'; c.textAlign = 'left'; c.fillText('TAT -19c   SAT -54c', x + 10, y + 252); c.fillText('TOTAL FUEL', x + 10, y + 290); c.fillStyle = '#fff'; c.font = '600 17px Helvetica, Arial'; c.fillText((92.4 - t * 0.0029).toFixed(1) + ' KGS x 1000', x + 110, y + 291);
    c.fillStyle = '#ffb030'; c.font = '12px Helvetica, Arial'; c.textAlign = 'left'; { let n = 0; for (const k in state.adv) if (state.adv[k] && n < 6) { c.fillText(k, x + 200, y + 20 + n * 15); n++; } }
    c.fillStyle = '#35e05a'; c.font = '13px Helvetica, Arial'; let yy = 240; for (const m of [state.ap ? '' : 'FLAPS ' + (state.flaps || 'UP'), state.gear ? 'GEAR DOWN' : '', state.spoilers ? 'SPEEDBRAKES' : '', state.ap ? '' : 'A/P OFF', state.seatbelt ? 'SEATBELTS ON' : '', state.noSmoking ? 'NO SMOKING ON' : '', state.park ? 'PARK BRAKE SET' : '', 'AUTOBRAKES OFF']) if (m) { c.fillText(m, x + 200, y + (yy += 16)); }
    c.restore();
  }

  function uz0(u) { return 0.44 - u / 1024 * 0.88; }
  // ---- MCP (autopilot panel)
  const mcpTex = canvasTex(1024, 128, () => { }, clampTex), mc = mcpTex.userData.ctx;
  const MZ = 0.44, mcpQ = quad([3.482, 3.545, MZ], [3.482, 3.545, -MZ], [3.482, 3.645, -MZ], [3.482, 3.645, MZ]);
  add('brownDark', box(0.06, 0.12, MZ * 2 + 0.04, 3.45, 3.595, 0)); root.add(new THREE.Mesh(mcpQ, lit(mcpTex)));
  const knobs = [];
  function drawMCP() {
    const c = mc; c.fillStyle = '#6b4a35'; c.fillRect(0, 0, 1024, 128); c.textAlign = 'center';
    const win = (x, w, lab, val) => { c.fillStyle = '#0a0a0a'; c.fillRect(x - w / 2, 14, w, 40); c.fillStyle = '#ffb648'; c.font = '600 32px "Courier New", monospace'; c.fillText(val, x, 46); c.fillStyle = '#16171a'; c.beginPath(); c.arc(x, 92, 22, 0, 7); c.fill(); c.strokeStyle = '#888'; c.lineWidth = 2; c.stroke(); };
    win(200, 110, 'IAS / MACH', '.850'); win(480, 90, 'HDG', String(Math.round(state.hdgSel)).padStart(3, '0')); win(650, 120, 'VERT SPD', (state.vs > 50 ? '+' : state.vs < -50 ? '-' : ' ') + String(Math.round(Math.abs(state.vs) / 100) * 100).padStart(4, '0')); win(830, 130, 'ALTITUDE', String(state.altSel));
    const btn = (x, y, t, on) => { c.fillStyle = '#1c1d20'; c.fillRect(x - 26, y - 14, 52, 28); c.fillStyle = on ? '#6dff8a' : '#333'; c.fillRect(x - 18, y - 11, 36, 5); };
    btn(60, 40, 'A/T ARM', 1); btn(60, 92, 'THR', 0); btn(330, 40, 'LNAV', Math.abs(state.hdgSel - state.hdg) < 0.5); btn(330, 92, 'VNAV', 1); btn(400, 92, 'FLCH', 0); btn(560, 92, 'HOLD', 0);
    btn(940, 30, 'CMD L', 1); btn(940, 64, 'CMD C', 0); btn(940, 98, 'CMD R', 0); btn(740, 92, 'LOC', 0); btn(1000 - 20, 64, 'APP', 0);
    mcpTex.needsUpdate = true;
  }
  const uz = u => MZ - u / 1024 * MZ * 2;
  const knob = (u, lab, fn) => { for (const d of [-1, 1]) { const z = uz(u + d * 40); addInteract([3.44, 3.545, z - 0.022], [3.52, 3.6, z + 0.022], lab + (d < 0 ? ' −' : ' +'), () => { fn(d); emit('sfx', { name: 'switch', x: 3.5, vol: 0.5 }); drawMCP(); }); } add('darkPlastic', cyl(0.014, 0.016, 0.03, 3.495, 3.573, uz(u), [0, 0, Math.PI / 2], 12)); };
  knob(480, 'Heading', d => { state.hdgSel = (state.hdgSel + d * 10 + 360) % 360; emit('msg', 'Heading select ' + String(Math.round(state.hdgSel)).padStart(3, '0') + '°. The autopilot is turning.'); });
  knob(830, 'Altitude', d => { state.altSel = clamp(state.altSel + d * 1000, 29000, 41000); emit('msg', 'Altitude select ' + state.altSel + ' ft.'); });
  knob(200, 'Speed', () => emit('msg', 'Autothrottle is holding Mach 0.85.'));

  // ---- pedestal top (CDUs, lower EICAS, radios) + levers
  const pedTex = canvasTex(512, 1024, (c) => {
    c.fillStyle = '#5e4130'; c.fillRect(0, 0, 512, 1024); c.textAlign = 'center';
    const cdu = (x, y) => { c.fillStyle = '#4d4a44'; c.fillRect(x, y, 150, 230); c.fillStyle = '#04120a'; c.fillRect(x + 18, y + 12, 114, 86); c.fillStyle = '#5dff8a'; c.font = '9px "Courier New", monospace'; c.textAlign = 'left'; ['  ACT RTE 1 LEGS  1/4', '284°        214NM', 'VESPA    .850/FL350', '291°        388NM', 'ORLIN    .850/FL350', '<RTE 2 LEGS   STEP>'].forEach((t, i) => c.fillText(t, x + 21, y + 26 + i * 13)); c.fillStyle = '#1a1a1c'; for (let r = 0; r < 6; r++) for (let k = 0; k < 7; k++) c.fillRect(x + 12 + k * 19, y + 110 + r * 19, 14, 13); c.textAlign = 'center'; };
    cdu(40, 30); cdu(322, 30); c.fillStyle = '#050608'; c.fillRect(196, 40, 120, 150); c.fillStyle = '#35c8e0'; c.font = '10px Helvetica, Arial'; c.fillText('STATUS', 256, 56); c.fillStyle = '#fff'; ['HYD QTY 0.98', 'APU  OFF', 'OXY 1840 PSI', 'DOORS CLOSED'].forEach((t, i) => c.fillText(t, 256, 80 + i * 18));
    c.fillStyle = '#1b1c1f'; c.fillRect(120, 300, 272, 300); c.fillStyle = '#0a0a0b'; for (let i = 0; i < 4; i++) c.fillRect(170 + i * 48, 320, 14, 250); c.fillRect(134, 320, 12, 250); c.fillRect(372, 320, 12, 250);
    for (let r = 0; r < 3; r++) for (const x of [40, 322]) { c.fillStyle = '#4d4a44'; c.fillRect(x, 640 + r * 120, 150, 104); c.fillStyle = '#0a0a0a'; c.fillRect(x + 10, 650 + r * 120, 58, 24); c.fillRect(x + 82, 650 + r * 120, 58, 24); c.fillStyle = '#ffb648'; c.font = '600 15px "Courier New", monospace'; c.fillText(['118.250', '121.500', '2341', '109.90', '113.70', '1200'][r * 2 % 6], x + 39, 668 + r * 120); c.fillText(['124.850', '132.025', '7000', '110.30', '115.90', '2000'][r * 2 % 6], x + 111, 668 + r * 120); c.fillStyle = '#16171a'; c.beginPath(); c.arc(x + 75, 710 + r * 120, 18, 0, 7); c.fill(); }
    c.fillStyle = '#4d4a44'; c.fillRect(196, 640, 120, 344); c.fillStyle = '#b3261e'; c.fillRect(226, 900, 60, 40);
  }, clampTex);
  // canvas top = forward. Viewer faces -x: left = +z.
  root.add(new THREE.Mesh(quad([4.5, UF + 0.562, 0.27], [4.5, UF + 0.562, -0.27], [3.45, UF + 0.562, -0.27], [3.45, UF + 0.562, 0.27]), lit(pedTex)));
  const QP = (px, py, h = 0) => [3.45 + py / 1024 * 1.05, UF + 0.562 + h, 0.27 - px / 512 * 0.54];
  for (const [x0, y0] of [[40, 30], [322, 30]]) {
    const kg = []; for (let r = 0; r < 6; r++) for (let k = 0; k < 7; k++) { const q = QP(x0 + 19 + k * 19, y0 + 116.5 + r * 19, 0.003); kg.push(box(0.012, 0.006, 0.013, q[0], q[1], q[2])); } add('darkPlastic', merge(kg));
    const a = QP(x0 + 75, y0 + 55, 0.005); add('brownDark', box(0.006, 0.01, 0.13, a[0] - 0.047, a[1], a[2])); add('brownDark', box(0.006, 0.01, 0.13, a[0] + 0.047, a[1], a[2])); add('brownDark', box(0.1, 0.01, 0.006, a[0], a[1], a[2] + 0.062)); add('brownDark', box(0.1, 0.01, 0.006, a[0], a[1], a[2] - 0.062));
    for (let r = 0; r < 3; r++) { const q = QP(x0 + 75, 710 + r * 120, 0.011); add('darkPlastic', cyl(0.015, 0.018, 0.022, q[0], q[1], q[2], null, 12)); add('white', box(0.003, 0.002, 0.014, q[0], q[1] + 0.012, q[2])); }
  }
  for (let i = 0; i < 4; i++) { const q = QP(177 + i * 48, 618); add('chrome', cyl(0.005, 0.007, 0.03, q[0], q[1] + 0.015, q[2], null, 8)); add('white', cyl(0.011, 0.011, 0.012, q[0], q[1] + 0.034, q[2], null, 10)); }
  { const q = QP(256, 920); add('red', box(0.045, 0.03, 0.06, q[0], q[1] + 0.015, q[2])); const h = QP(256, 800); add('darkPlastic', box(0.17, 0.035, 0.05, h[0], h[1] + 0.02, h[2])); add('darkPlastic', box(0.04, 0.02, 0.06, h[0] - 0.07, h[1] + 0.008, h[2])); add('darkPlastic', box(0.04, 0.02, 0.06, h[0] + 0.07, h[1] + 0.008, h[2]));
    for (const dz of [0.292, -0.292]) { add('black', cyl(0.07, 0.07, 0.012, 3.98, UF + 0.47, dz, [Math.PI / 2, 0, 0], 20)); add('white', box(0.03, 0.004, 0.014, 3.98, UF + 0.54, dz)); } }   // stab trim wheels on the pedestal flanks
  engrave(S_PED, 'SPD BRK', 140, 590, 11); engrave(S_PED, 'FLAP', 378, 590, 11); [0, 1, 2, 3].forEach(i => engrave(S_PED, String(i + 1), 177 + i * 48, 590, 11)); engrave(S_PED, 'STAB TRIM', 256, 660, 11); engrave(S_PED, 'PARK BRAKE', 256, 960, 11);
  const pbox = (px0, py0, px1, py1, h, lab, fn) => { const a = QP(px0, py0), b = QP(px1, py1); addInteract([Math.min(a[0], b[0]), a[1] - 0.005, Math.min(a[2], b[2])], [Math.max(a[0], b[0]), a[1] + h, Math.max(a[2], b[2])], lab, fn); };
  const pctx = pedTex.userData.ctx, SCRATCH = ['FL370', '.840', 'VESPA', 'DIRECT TO', 'STEP CLB', ''];
  [[40, 30], [322, 30]].forEach(([x0, y0], n) => { let k = 0;
    pbox(x0 + 8, y0 + 105, x0 + 142, y0 + 225, 0.02, 'Flight computer keypad', () => { pctx.fillStyle = '#04120a'; pctx.fillRect(x0 + 19, y0 + 84, 112, 13); pctx.fillStyle = '#5dff8a'; pctx.font = '9px "Courier New", monospace'; pctx.textAlign = 'left'; pctx.fillText(SCRATCH[k++ % SCRATCH.length], x0 + 21, y0 + 94); pedTex.needsUpdate = true; emit('sfx', { name: 'switch', x: 4, vol: 0.35, rate: 1.5 }); });
    for (let r = 0; r < 3; r++) { let f = [118.25, 121.5, 113.7][r];
      pbox(x0 + 55, 690 + r * 120, x0 + 95, 730 + r * 120, 0.035, ['VHF radio tuning', 'HF radio tuning', 'Nav radio tuning'][r], () => { f = +(f + (r === 2 ? 0.05 : 0.025)).toFixed(3); pctx.fillStyle = '#0a0a0a'; pctx.fillRect(x0 + 82, 650 + r * 120, 58, 24); pctx.fillStyle = '#ffb648'; pctx.font = '600 15px "Courier New", monospace'; pctx.textAlign = 'center'; pctx.fillText(f.toFixed(r === 2 ? 2 : 3), x0 + 111, 668 + r * 120); pedTex.needsUpdate = true; emit('sfx', { name: 'switch', x: 4, vol: 0.3, rate: 1.8 }); }); }
  });
  for (let i = 0; i < 4; i++) pbox(165 + i * 48, 604, 189 + i * 48, 632, 0.05, 'Engine ' + (i + 1) + ' fuel control', () => { emit('sfx', { name: 'latch', x: 4, vol: 0.4 }); emit('msg', 'Fuel control ' + (i + 1) + ' is at RUN. The switch is spring-gated and stays there in flight.'); });
  pbox(226, 895, 286, 945, 0.04, 'Parking brake', () => { state.park = !state.park; emit('sfx', { name: 'latch', x: 4, vol: 0.5 }); emit('msg', state.park ? 'Parking brake set. It shows on the engine display.' : 'Parking brake released.'); });
  pbox(180, 780, 332, 830, 0.05, 'Handset', () => { emit('sfx', { name: 'chime', x: 20, vol: 0.6 }); emit('msg', 'Cabin call. The chime sounds through the cabin.'); });
  addInteract([3.95, UF + 0.56, 0.1], [4.02, UF + 0.72, 0.15], 'Speedbrake lever', () => app.flight.spoilers());
  addInteract([4.02, UF + 0.56, -0.15], [4.09, UF + 0.72, -0.1], 'Flap lever', () => app.flight.flapStep(state.flaps >= 30 ? -6 : 1));
  for (const dz of [0.292, -0.292]) addInteract([3.9, UF + 0.4, dz - 0.03], [4.06, UF + 0.56, dz + 0.03], 'Stabiliser trim wheel', () => { emit('sfx', { name: 'switch', x: 4, vol: 0.3, rate: 0.6 }); emit('msg', 'The autopilot is trimming. The wheel clicks round a notch and settles back.'); });
  for (const z of [0.6, -0.6]) addInteract([3.5, UF + 0.7, z - 0.2], [3.62, UF + 1.02, z + 0.2], 'Control yoke', () => emit('msg', 'The autopilot is flying. The yoke is stiff in your hands and holds its position.'));
  for (const s2 of [1, -1]) addInteract([3.65, UF + 0.5, s2 * 1.2 - 0.05], [3.75, UF + 0.6, s2 * 1.2 + 0.05], 'Nose-wheel tiller', () => emit('msg', 'The tiller only steers the nose wheel on the ground.'));
  const levers = new THREE.Group(); levers.position.set(3.93, UF + 0.5, 0); root.add(levers);
  const lg = []; for (let i = 0; i < 4; i++) { const z = 0.072 - i * 0.048; lg.push(box(0.022, 0.2, 0.012, 0, 0.1, z), box(0.05, 0.035, 0.036, 0, 0.21, z), box(0.012, 0.09, 0.008, -0.03, 0.16, z, [0, 0, 0.7])); }
  levers.add(new THREE.Mesh(merge(lg), M.white)); const lvS = { target: 0 }; updaters.push(() => { levers.rotation.z = 0.55 - 0.6 * (state.ap ? 0.48 : state.throttle); });
  addInteract([3.46, 3.56, uz(940) - 0.03], [3.52, 3.645, uz(940) + 0.03], 'Autopilot CMD', () => app.flight.setAP(!state.ap));
  addInteract([3.82, UF + 0.56, -0.12], [4.02, UF + 0.78, 0.12], 'Thrust levers', () => app.flight.throttleStep());
  add('white', box(0.03, 0.14, 0.02, 3.98, UF + 0.63, 0.125, [0, 0, 0.5])); add('white', box(0.03, 0.14, 0.02, 4.05, UF + 0.63, -0.125, [0, 0, -0.2]));

  // ---- overhead panel with working switches
  const oA = [3.78, 4.38, 0.44], oB = [3.78, 4.38, -0.44], oC = [4.62, 4.71, -0.44], oD = [4.62, 4.71, 0.44];
  const SW = [ // [u, v, label, state key | null]
    [0.1, 0.1, 'LANDING', 'landing'], [0.22, 0.1, 'NAV', 'nav'], [0.34, 0.1, 'STROBE', 'strobe'], [0.46, 0.1, 'BEACON', 'beacon'], [0.58, 0.1, 'LOGO', 'logo'], [0.7, 0.1, 'WING', 'wingLt'],
    [0.1, 0.27, 'DOME', 'dome'], [0.22, 0.27, 'STORM', 'storm'], [0.46, 0.27, 'SEATBELTS', 'seatbelt'], [0.58, 0.27, 'NO SMOKING', 'noSmoking'], [0.84, 0.1, 'CABIN LTS', 'cabin'], [0.84, 0.27, 'PANEL LTS', 'panel'],
  ];
  const groups = [['FUEL PUMPS', 0.46, 8], ['HYDRAULICS', 0.62, 4], ['ELEC / GEN', 0.62, 4, 0.5], ['ANTI-ICE', 0.78, 6], ['PACKS', 0.78, 3, 0.62], ['IRS', 0.92, 3], ['YAW DAMPER', 0.92, 2, 0.4], ['APU', 0.92, 1, 0.7]];
  for (const [name, v, n, u0 = 0.08] of groups) for (let i = 0; i < n; i++) SW.push([u0 + i * 0.105, v, name + ' ' + (i + 1), null, i === 0 ? name : '']);
  const ohTex = canvasTex(1024, 1024, (c) => {
    c.fillStyle = '#6b4a35'; c.fillRect(0, 0, 1024, 1024); c.strokeStyle = '#1a1b1e'; c.lineWidth = 3; for (const y of [370, 540, 700, 850]) { c.beginPath(); c.moveTo(20, 1024 - y); c.lineTo(1004, 1024 - y); c.stroke(); }
    c.textAlign = 'center';
    for (const [u, v, lab, key, title] of SW) { const x = u * 1024, y = (1 - v) * 1024; c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(x, y, 20, 0, 7); c.fill(); }
    c.fillStyle = '#c9c9c9'; for (let x = 24; x < 1024; x += 122) for (const y of [16, 1008]) { c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); }
  }, clampTex);
  root.add(new THREE.Mesh(quad(oB, oA, oD, oC, [[1, 0], [0, 0], [0, 1], [1, 1]]), lit(ohTex)));
  add('black', (() => { const g = quad(oA, oB, oC, oD); g.translate(0, 0.012, 0); return g; })());
  const vA = new THREE.Vector3(...oA), vU = new THREE.Vector3(...oB).sub(vA), vV = new THREE.Vector3(...oD).sub(vA), nrm = new THREE.Vector3().crossVectors(vU, vV).normalize(); if (nrm.y > 0) nrm.negate();
  const bx = vV.clone().normalize(), bz = new THREE.Vector3().crossVectors(bx, nrm).normalize();
  [0.62, 0.7, 0.78, 0.86].forEach((u, i) => {
    const p = vA.clone().addScaledVector(vU, u).addScaledVector(vV, 0.365), m = new THREE.Matrix4().makeBasis(bx, nrm, bz).setPosition(p);
    add('black', cyl(0.008, 0.008, 0.03, 0, 0.015, 0, null, 8).applyMatrix4(m)); add('red', box(0.034, 0.02, 0.016, 0, 0.04, 0).applyMatrix4(m));
    addInteract([p.x - 0.026, p.y - 0.07, p.z - 0.026], [p.x + 0.026, p.y + 0.01, p.z + 0.026], 'Engine ' + (i + 1) + ' fire handle', () => { emit('sfx', { name: 'latch', x: 4, vol: 0.4 }); emit('msg', 'Locked. The handle only releases when a fire is detected.'); });
  });
  { const S_OH = (px, py) => { const v = vA.clone().addScaledVector(vU, px / 1024).addScaledVector(vV, 1 - py / 1024).addScaledVector(nrm, 0.0012); return [v.x, v.y, v.z]; };
    for (const [u, v, lab, key, title] of SW) { const x = u * 1024, y = (1 - v) * 1024; engrave(S_OH, key ? lab : lab.split(' ').pop(), x, y + 44, 15); engrave(S_OH, 'ON', x, y - 28, 11, 'center', '400'); if (title) engrave(S_OH, title, x - 22, y - 50, 17, 'left'); }
    engrave(S_OH, 'ENG FIRE', 0.6 * 1024 - 20, (1 - 0.365) * 1024 - 34, 17, 'left'); [0.62, 0.7, 0.78, 0.86].forEach((u, i) => engrave(S_OH, String(i + 1), u * 1024, (1 - 0.365) * 1024 + 34, 13)); }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(legendQ.flat(), 3)); const lm = new THREE.Mesh(g, legendMat); lm.name = 'legends'; root.add(lm); app.legendTris = legendQ.length / 3; }
  const synced = [];
  const swG = merge([cyl(0.006, 0.008, 0.034, 0, 0.017, 0, null, 8), cyl(0.011, 0.011, 0.006, 0, 0.003, 0, null, 10)]);
  const imSw = new THREE.InstancedMesh(swG, M.chrome, SW.length); root.add(imSw); const swSet = new ToggleSet([imSw], { k: 400, c: 22 });
  SW.forEach(([u, v, lab, key], i) => {
    const p = vA.clone().addScaledVector(vU, u).addScaledVector(vV, v).addScaledVector(nrm, 0.002);
    const base = new THREE.Matrix4().makeBasis(bx, nrm, bz).setPosition(p).multiply(new THREE.Matrix4().makeRotationZ(-0.45));
    const id = swSet.add(base, 'rot', new THREE.Vector3(0, 0, 1), 0.9);
    const normalOff = /^(ANTI-ICE|APU)/.test(lab), isOn = () => key === 'cabin' ? state.cabinMode > 1 : key === 'panel' ? state.panelLt > 0.5 : key ? !!state[key] : !normalOff;
    swSet.set(id, isOn() ? 1 : 0); let local = isOn(); if (key) synced.push({ id, isOn });
    addInteract([p.x - 0.026, p.y - 0.06, p.z - 0.026], [p.x + 0.026, p.y + 0.02, p.z + 0.026], lab, () => {
      emit('sfx', { name: 'switch', x: p.x });
      if (key === 'cabin') { state.cabinMode = (state.cabinMode + 1) % 4; emit('msg', 'Cabin lighting: ' + ['off', 'night', 'dim', 'bright'][state.cabinMode]); }
      else if (key === 'panel') state.panelLt = state.panelLt > 0.5 ? 0.3 : 1;
      else if (key) { state[key] = !state[key]; if (key === 'seatbelt' || key === 'noSmoking') emit('sfx', { name: 'chime', x: 20, vol: 0.9 }); }
      else { local = !local; const off = local === normalOff; state.adv[lab + (local ? ' ON' : ' OFF')] = off; state.adv[lab + (local ? ' OFF' : ' ON')] = false; if (/^PACKS/.test(lab)) state.packs += local ? 1 : -1; }
      swSet.toggle(id, (key ? isOn() : local) ? 1 : 0);
    });
  });

  // ---- yokes, seats, pedals
  const SLs = 0.18, tl = Math.hypot(SLs, 1), Ts = [SLs / tl, 1 / tl], FNs = [-Ts[1], Ts[0]], bps = (q, off = 0) => [0.22 + Ts[0] * q + FNs[0] * off, 0.48 + Ts[1] * q + FNs[1] * off];
  const arm = z => merge([softLoft([{ p: [-0.2, 0.66], ht: 0.015, hw: 0.03, zc: z }, { p: [-0.15, 0.68], ht: 0.025, hw: 0.036, zc: z, pw: 4 }, { p: [0.18, 0.68], ht: 0.025, hw: 0.036, zc: z, pw: 4 }, { p: [0.24, 0.67], ht: 0.015, hw: 0.03, zc: z }], 8), box(0.04, 0.22, 0.03, 0.2, 0.57, z)]);
  const seatG = merge([
    softLoft([{ p: [-0.27, 0.44], ht: 0.03, hw: 0.21 }, { p: [-0.23, 0.45], ht: 0.06, hw: 0.245, pw: 3.5 }, { p: [0.1, 0.445], ht: 0.062, hw: 0.25, pw: 4, dish: 0.014 }, { p: [0.2, 0.43], ht: 0.04, hw: 0.24 }], 12),
    softLoft([{ p: bps(-0.02), n: FNs, ht: 0.03, hw: 0.21 }, { p: bps(0.06), n: FNs, ht: 0.055, hw: 0.24, pw: 3.5, dish: 0.014 }, { p: bps(0.3), n: FNs, ht: 0.055, hw: 0.245, pw: 3.5, dish: 0.022 }, { p: bps(0.54), n: FNs, ht: 0.045, hw: 0.235, pw: 3.5, dish: 0.012 }, { p: bps(0.62), n: FNs, ht: 0.02, hw: 0.19 }], 12),
    softLoft([{ p: bps(0.64, 0.01), n: FNs, ht: 0.02, hw: 0.12 }, { p: bps(0.68, 0.015), n: FNs, ht: 0.045, hw: 0.16, pw: 3, dish: 0.015 }, { p: bps(0.82, 0.015), n: FNs, ht: 0.045, hw: 0.16, pw: 3, dish: 0.015 }, { p: bps(0.86, 0.01), n: FNs, ht: 0.02, hw: 0.12 }], 10)]);
  const seatB = merge([softLoft([{ p: bps(-0.06, -0.055), n: FNs, ht: 0.014, hw: 0.21, pw: 6 }, { p: bps(0.0, -0.06), n: FNs, ht: 0.016, hw: 0.258, pw: 6 }, { p: bps(0.58, -0.055), n: FNs, ht: 0.016, hw: 0.25, pw: 6 }, { p: bps(0.66, -0.04), n: FNs, ht: 0.012, hw: 0.2, pw: 4 }], 10),
    box(0.4, 0.3, 0.4, 0, 0.2, 0), box(0.5, 0.03, 0.5, -0.02, 0.37, 0), arm(0.3), arm(-0.3), box(0.03, 0.26, 0.38, bps(0.24, -0.085)[0], bps(0.24, -0.085)[1], 0, [0, 0, -Math.atan(SLs)]), box(0.012, 0.05, 0.3, bps(0.4, -0.1)[0], bps(0.4, -0.1)[1], 0, [0, 0, -Math.atan(SLs)]), box(0.03, 0.12, 0.03, bps(0.64, -0.01)[0], bps(0.64, -0.01)[1], 0.06), box(0.03, 0.12, 0.03, bps(0.64, -0.01)[0], bps(0.64, -0.01)[1], -0.06)]);
  const seatM = merge([box(0.95, 0.03, 0.05, 0.12, 0.015, 0.2), box(0.95, 0.03, 0.05, 0.12, 0.015, -0.2), box(0.03, 0.1, 0.03, -0.2, 0.3, 0.26), cyl(0.014, 0.014, 0.05, -0.2, 0.36, 0.26, null, 8)]);
  const strapA = Math.atan(SLs), seatS = merge([box(0.01, 0.56, 0.045, bps(0.32, 0.062)[0], bps(0.32, 0.062)[1], 0.09, [0, 0, -strapA]), box(0.01, 0.56, 0.045, bps(0.32, 0.062)[0], bps(0.32, 0.062)[1], -0.09, [0, 0, -strapA]), box(0.045, 0.006, 0.5, 0.06, 0.512, 0), box(0.2, 0.006, 0.04, -0.06, 0.512, 0)]);
  const buckle = merge([cyl(0.03, 0.03, 0.014, 0.04, 0.52, 0, null, 12), box(0.02, 0.01, 0.03, bps(0.6, 0.066)[0], bps(0.6, 0.066)[1], 0.09), box(0.02, 0.01, 0.03, bps(0.6, 0.066)[0], bps(0.6, 0.066)[1], -0.09)]);
  for (const [x, z, pilot] of [[4.08, 0.6, 1], [4.08, -0.6, 1], [5.55, 1.12, 0], [5.55, -1.12, 0]]) {
    add('sheepskin', seatG.clone().translate(x, UF, z)); add('darkPlastic', seatB.clone().translate(x, UF, z)); add('aluClean', seatM.clone().translate(x, UF, z)); add('belt', seatS.clone().translate(x, UF, z)); add('chrome', buckle.clone().translate(x, UF, z));
    addObstacle(x - 0.28, x + 0.4, UF, UF + 1.2, z - 0.27, z + 0.27).occ = false;
    const S = { x, z, fy: UF, cls: 'crew', eye: [x + 0.08, UF + 1.2, z] };
    addInteract([x - 0.27, UF + 0.36, z - 0.26], [x + 0.38, UF + 1.25, z + 0.26], pilot ? (z > 0 ? "Sit in the captain's seat" : "Sit in the first officer's seat") : 'Sit in the observer seat', () => emit('sit', S)).seat = S; if (pilot && z > 0) app.captSeat = S;
    if (pilot) { const col = new THREE.Group(); col.position.set(3.6, UF, z); root.add(col); col.add(new THREE.Mesh(merge([cyl(0.03, 0.04, 0.72, 0, 0.36, 0, [0, 0, 0.12]), box(0.05, 0.07, 0.1, -0.045, 0.74, 0)]), M.darkPlastic));
      const wheel = new THREE.Mesh(merge([(() => { const g = new THREE.TorusGeometry(0.17, 0.017, 8, 20, Math.PI * 1.25); g.rotateZ(-Math.PI * 0.125 + Math.PI); g.rotateY(Math.PI / 2); g.translate(0, 0.08, 0); return g; })(), box(0.03, 0.04, 0.3, 0, 0, 0)]), M.darkPlastic); wheel.position.set(-0.05, 0.76, 0); col.add(wheel);
      const ped = [-0.11, 0.11].map(dz => { const m = new THREE.Mesh(merge([box(0.025, 0.15, 0.1, 0, 0.1, 0, [0, 0, -0.5]), box(0.03, 0.2, 0.02, -0.04, 0, 0, [0, 0, -0.2])]), M.powder); m.position.set(3.5, UF + 0.1, z + dz); root.add(m); return m; });
      let yp = 0, yr = 0, rd = 0; updaters.push((dt) => { const L = app.flight?.last || { pitch: 0, roll: 0, rud: 0 }, k = Math.min(1, dt * 8), apOn = state.ap; yp += ((apOn ? 0 : L.pitch) - yp) * k; yr += ((apOn ? state.bank / 60 : L.roll) - yr) * k; rd += (L.rud - rd) * k; col.rotation.z = -yp * 0.14; wheel.rotation.x = yr * 1.1; ped[0].position.x = 3.5 - rd * 0.06; ped[1].position.x = 3.5 + rd * 0.06; }); }
  }

  for (const s of [1, -1]) { const g = []; for (let r = 0; r < 7; r++) for (let k = 0; k < 9; k++) g.push(cyl(0.008, 0.008, 0.012, X - 0.03, UF + 1.0 + r * 0.09, s * (0.55 + k * 0.07), [0, 0, Math.PI / 2], 6)); add('black', merge(g)); add('brown', box(0.012, 0.75, 0.72, X - 0.02, UF + 1.28, s * 0.83)); }
  // map lights (tight warm pools over each pilot), compass on the centre post, clipboards on the yokes
  for (const z of [0.6, -0.6]) { const ml = addSpot([4.2, UF + 1.72, z], [0.22, 0.17, 0.11], 0.88); addInteract([4.14, UF + 1.66, z - 0.06], [4.26, UF + 1.8, z + 0.06], 'Map light', () => { ml.on = !ml.on; emit('sfx', { name: 'switch', x: 4, vol: 0.5 }); }); add('darkPlastic', cyl(0.02, 0.028, 0.05, 4.2, UF + 1.74, z, null, 10)); add('white', box(0.012, 0.13, 0.1, 3.52, UF + 0.92, z, [0, 0, 0.5])); }
  add('darkPlastic', box(0.07, 0.06, 0.09, 3.66, 4.42, 0)); add('white', cyl(0.028, 0.028, 0.006, 3.696, 4.42, 0, [0, 0, Math.PI / 2], 12));
  // ---- lighting
  const mm = { powder: M.powder, aluClean: M.aluClean, steel: M.steel, blanket: M.blanket, greyPlastic: M.greyPlastic, belt: M.belt, amber: new THREE.MeshBasicMaterial({ color: 0xffa51e }), brown: M.brown, brownDark: M.brownDark, red: M.red, laminate: M.laminate, chrome: M.chrome, black: M.black, darkPlastic: M.darkPlastic, bin: M.bin, white: M.white, metal: M.metal, sheepskin: M.sheepskin };
  for (const k in G) root.add(new THREE.Mesh(merge(G[k]), mm[k]));
  drawMCP();
  let acc = 1, lastKey = '', stT = 9;
  updaters.push((dt, t) => {
    const k = lerp(0.45, 1, state.panelLt); for (const m of panelMats) m.color.setScalar(k); legendMat.color.setRGB(1.0 * k, 0.85 * k, 0.63 * k);
    acc += dt; if (acc < 0.3) return; acc = 0;
    if ((stT += 0.3) > 2) { stT = 0; const c = pctx; c.fillStyle = '#050608'; c.fillRect(196, 40, 120, 150); c.textAlign = 'center'; c.fillStyle = '#35c8e0'; c.font = '10px Helvetica, Arial'; c.fillText('STATUS', 256, 56);
      const n = Object.values(state.adv).filter(Boolean).length, rows = [['HYD QTY 0.98', 0], ['APU ' + (state.adv['APU 1 ON'] ? 'RUN' : 'OFF'), state.adv['APU 1 ON']], ['PACKS ' + state.packs + '/3', state.packs < 3], ['PARK BRK ' + (state.park ? 'SET' : 'REL'), state.park], ['CAB ALT ' + Math.round(state.alt * 0.19 / 100) * 100, 0], ['SEATBELTS ' + (state.seatbelt ? 'ON' : 'OFF'), 0], [n ? n + ' ADVISORY' : 'NO ADVISORY', n]];
      rows.forEach(([t2, warn], k) => { c.fillStyle = warn ? '#ffb030' : '#fff'; c.fillText(t2, 256, 76 + k * 16); }); pedTex.needsUpdate = true; app.statusDrawn = (app.statusDrawn || 0) + 1; }
    for (const q of synced) { const want = q.isOn() ? 1 : 0; if (swSet.items[q.id].target !== want) swSet.toggle(q.id, want); }
    const p = app.playerPos ? app.playerPos() : { x: 4, y: 3.8 }; if (p.x > 9 || p.y < 2.2) return;
    pfd(D.cpfd); pfd(D.fpfd); nd(D.cnd); nd(D.fnd); eicas(D.eicas, t); standby(); panelTex.needsUpdate = true;
    const key = Math.round(state.vs / 100) + ':' + (Math.abs(state.hdgSel - state.hdg) < 0.5); if (key !== lastKey) { lastKey = key; drawMCP(); }
  });
  pfd(D.cpfd); pfd(D.fpfd); nd(D.cnd); nd(D.fnd); eicas(D.eicas, 0); standby(); panelTex.needsUpdate = true;
  app.cockpit = { root, swSet, synced };
}
