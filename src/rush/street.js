// SODIUM RUSH's street: what its engine's world builder (src/rush/engine.js, through the hooks in tools/rush.cjs) is given to make a downtown of its street: side streets cut through its blocks, with crossings, signals and closed-road barriers; shops hollowed out and fronted in a dozen ways; fire escapes; power poles and their wires; street signs, hydrants, trees, meters, a bus stop, drains and manholes, all on the kerb line (RUSH.lanes: the kerb at K.ue) or the building line (K.Oe), never in the road; cars parked in the parking lane; and the posts a car can hit
let K = null, n = 0, J = null, A1 = null, G1 = null;
const lots = [], posts = [], held = { 1: [], '-1': [] }, noPark = { 1: [], '-1': [] }, parked = [];
const rng = s => { let t = (s * 2654435761) >>> 0 || 1; return () => (t = t * 1664525 + 1013904223 >>> 0) / 4294967296; };
const wrapd = d => ((d + 0.5) % 1 + 1) % 1 - 0.5, pickOf = (r, a) => a[Math.floor(r() * a.length)];
const SIDE = ['KILN ST', 'TALLOW AVE', '3RD ST', 'HERON ST', 'SALT LN', 'DOCK ST', 'WIRE AVE', 'LANTERN ST', '4TH ST', 'BRINE ST', 'MILL ST', '5TH AVE'];
const MAIN = { 'Market Row': 'MARKET ROW', 'Stair Terraces': 'TERRACE ST', 'Weir Quay': 'QUAY ST', 'Cannery Sheds': 'CANNERY RD', 'Relay Hill': 'RELAY HILL RD' };
const NEON = [['OPEN', '#ff3b30'], ['BEER', '#ffb040'], ['PIZZA', '#ff4d3a'], ['COFFEE', '#5fe8ff'], ['LIQUOR', '#ff5fb8'], ['ATM', '#58ff8a'], ['TATTOO', '#e05cff'], ['VACANCY', '#ff4040'], ['BAR', '#4f9dff'], ['LAUNDRY', '#6ff0ff'], ['24 HRS', '#ffe14a'], ['PAWN', '#ffc94a'], ['NOODLES', '#ff8a3a'], ['DINER', '#ff6fd0'], ['OPEN', '#3fa8ff'], ['LOTTO', '#8aff5a']];
const AW = [['#7d1c16', '#e6dcc6'], ['#1d4a34', '#e6dcc6'], ['#1c2a4a', '#d9d2bd'], ['#6b3a12', '#d8c9a0'], ['#7a1f1f'], ['#1d3d2e'], ['#2a2a2e'], ['#5a2140', '#e0d4c0']];
const TRIM = ['rushTrim0', 'rushTrim1', 'rushTrim2', 'rushTrim3', 'rushTrim4', 'frame'];

// ---- the two sheets every sign, awning, shutter, poster and neon is drawn on
const HW = '"Arial Narrow", "Helvetica Neue", Arial, sans-serif', BS = '"Big Shoulders Display", "Arial Narrow", sans-serif';
function txt(c, s, x, y, px, col, wt = 700, fam = HW, max) { c.font = `${wt} ${px}px ${fam}`; c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y, max); }
function rr(c, x, y, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); }
function diamond(c, w, h, inner) { c.beginPath(); c.moveTo(w / 2, 4); c.lineTo(w - 4, h / 2); c.lineTo(w / 2, h - 4); c.lineTo(4, h / 2); c.closePath(); c.fillStyle = '#e8b31c'; c.fill(); c.lineWidth = 6; c.strokeStyle = '#151515'; c.beginPath(); c.moveTo(w / 2, 16); c.lineTo(w - 16, h / 2); c.lineTo(w / 2, h - 16); c.lineTo(16, h / 2); c.closePath(); c.stroke(); inner(c); }
function plain(lines, border = '#111', bg = '#f1efe6') { return (c, w, h) => { c.fillStyle = bg; rr(c, 2, 2, w - 4, h - 4, 10); c.fill(); c.lineWidth = 5; c.strokeStyle = border; rr(c, 9, 9, w - 18, h - 18, 7); c.stroke(); let y = 24; for (const [s, px, col] of lines) { txt(c, s, w / 2, y + px / 2, px, col || '#151515', 700, HW, w - 30); y += px * 1.08; } }; }
function sprites() { const S = [], A = (key, w, h, draw) => S.push({ key, w, h, draw, g: 0 }), G = (key, w, h, draw) => S.push({ key, w, h, draw, g: 1 });
  for (const nm of [...SIDE, ...Object.values(MAIN)]) A('blade:' + nm, 384, 72, (c, w, h) => { c.fillStyle = '#0c5a35'; rr(c, 1, 1, w - 2, h - 2, 9); c.fill(); c.lineWidth = 3; c.strokeStyle = '#e9efe8'; rr(c, 6, 6, w - 12, h - 12, 7); c.stroke(); txt(c, nm, w / 2 + 18, h / 2 + 2, 46, '#f3f6ef', 700, HW, w - 96); txt(c, String(100 + (nm.length * 37) % 9 * 100), 40, h / 2 + 1, 20, '#f3f6ef', 700, HW); });
  A('stop', 192, 192, (c, w) => { c.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; c.lineTo(w / 2 + Math.cos(a) * w * 0.49, w / 2 + Math.sin(a) * w * 0.49); } c.closePath(); c.fillStyle = '#b3160f'; c.fill(); c.lineWidth = 6; c.strokeStyle = '#f4f0ea'; c.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; c.lineTo(w / 2 + Math.cos(a) * w * 0.43, w / 2 + Math.sin(a) * w * 0.43); } c.closePath(); c.stroke(); txt(c, 'STOP', w / 2, w / 2 + 3, 62, '#f4f0ea', 700, HW); });
  A('speed', 160, 200, plain([['SPEED', 34], ['LIMIT', 34], ['25', 92]]));
  A('nopark', 160, 200, (c, w, h) => { plain([['NO', 30, '#b3160f'], ['PARKING', 28, '#b3160f'], ['ANY TIME', 26]])(c, w, h); c.lineWidth = 7; c.strokeStyle = '#b3160f'; c.beginPath(); c.arc(w / 2, 150, 30, 0, 7); c.stroke(); txt(c, 'P', w / 2, 151, 40, '#151515'); c.beginPath(); c.moveTo(w / 2 - 21, 129); c.lineTo(w / 2 + 21, 171); c.stroke(); });
  A('tow', 160, 200, plain([['TOW', 40, '#b3160f'], ['AWAY', 40, '#b3160f'], ['ZONE', 34], ['NO STOPPING', 22], ['7AM–7PM', 22]]));
  A('loading', 160, 200, plain([['LOADING', 32], ['ZONE', 40], ['30 MIN', 26], ['7AM–6PM', 24], ['MON–SAT', 24]]));
  A('clean', 160, 200, (c, w, h) => { plain([['NO', 28, '#18663a'], ['PARKING', 26, '#18663a'], ['TUESDAY', 24], ['8AM–10AM', 24], ['STREET', 22], ['CLEANING', 22]])(c, w, h); });
  A('noturn', 160, 200, plain([['NO', 40], ['TURN', 40], ['ON', 34], ['RED', 44, '#b3160f']]));
  A('bus', 160, 240, (c, w, h) => { c.fillStyle = '#f1efe6'; rr(c, 2, 2, w - 4, h - 4, 10); c.fill(); c.fillStyle = '#17345f'; rr(c, 10, 10, w - 20, 120, 8); c.fill(); c.fillStyle = '#f1efe6'; rr(c, 38, 30, 84, 64, 8); c.fill(); c.fillStyle = '#17345f'; c.fillRect(46, 40, 30, 22); c.fillRect(84, 40, 30, 22); c.beginPath(); c.arc(56, 98, 9, 0, 7); c.arc(104, 98, 9, 0, 7); c.fillStyle = '#f1efe6'; c.fill(); txt(c, 'BUS STOP', w / 2, 154, 30, '#17345f'); txt(c, '4 · 11 · 31', w / 2, 192, 28, '#151515'); txt(c, 'NIGHT LINE', w / 2, 222, 20, '#151515'); });
  A('sigahead', 192, 192, (c, w, h) => diamond(c, w, h, c => { c.fillStyle = '#151515'; rr(c, 76, 44, 40, 104, 8); c.fill(); for (const [y, col] of [[64, '#c0201a'], [96, '#e8b31c'], [128, '#1f9a4a']]) { c.beginPath(); c.arc(96, y, 12, 0, 7); c.fillStyle = col; c.fill(); } }));
  A('ped', 192, 192, (c, w, h) => diamond(c, w, h, c => { c.fillStyle = '#151515'; c.beginPath(); c.arc(100, 52, 12, 0, 7); c.fill(); c.lineWidth = 13; c.lineCap = 'round'; c.strokeStyle = '#151515'; c.beginPath(); c.moveTo(98, 70); c.lineTo(92, 112); c.lineTo(74, 146); c.moveTo(92, 112); c.lineTo(114, 144); c.moveTo(97, 80); c.lineTo(76, 100); c.moveTo(97, 80); c.lineTo(120, 98); c.stroke(); }));
  A('oneway', 288, 96, (c, w, h) => { c.fillStyle = '#151515'; rr(c, 1, 1, w - 2, h - 2, 6); c.fill(); c.fillStyle = '#f1efe6'; c.beginPath(); c.moveTo(14, 34); c.lineTo(200, 34); c.lineTo(200, 14); c.lineTo(272, 48); c.lineTo(200, 82); c.lineTo(200, 62); c.lineTo(14, 62); c.closePath(); c.fill(); txt(c, 'ONE WAY', 110, 49, 30, '#151515'); });
  A('closed', 384, 112, (c, w, h) => { for (let x = -h; x < w + h; x += 40) { c.fillStyle = (x / 40 | 0) % 2 ? '#f1efe6' : '#e2621b'; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 20, 0); c.lineTo(x + 20 - h, h); c.lineTo(x - h, h); c.closePath(); c.fill(); } c.fillStyle = '#f1efe6'; rr(c, 24, 18, w - 48, h - 36, 4); c.fill(); txt(c, 'ROAD CLOSED', w / 2, h / 2 + 2, 52, '#151515'); });
  A('stripes', 256, 48, (c, w, h) => { for (let x = -h; x < w + h; x += 32) { c.fillStyle = (x / 32 | 0) % 2 ? '#f1efe6' : '#e2621b'; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 16, 0); c.lineTo(x + 16 - h, h); c.lineTo(x - h, h); c.closePath(); c.fill(); } });
  AW.forEach(([a, b], i) => A('aw' + i, 256, 256, (c, w, h) => { c.fillStyle = a; c.fillRect(0, 0, w, h); if (b) { c.fillStyle = b; for (let x = 18; x < w; x += 36) c.fillRect(x, 0, 18, h); } const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,.25)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }));
  for (const [nm, fg, bg] of K.Qu) A('val:' + nm, 512, 64, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.beginPath(); for (let x = 0; x <= w; x += 32) { c.moveTo(x, h - 8); c.arc(x + 16, h - 8, 16, Math.PI, 0, true); } c.fillStyle = 'rgba(0,0,0,.25)'; c.fill(); txt(c, nm, w / 2, h / 2 - 3, 38, fg, 700, BS, w - 30); });
  for (let i = 0; i < 4; i++) A('shutter' + i, 256, 256, (c, w, h) => { const r = rng(i + 77); c.fillStyle = '#6d7072'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) { c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(0, y, w, 2); c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(0, y + 5, w, 3); } c.fillStyle = 'rgba(60,40,20,.35)'; for (let k = 0; k < 30; k++) c.fillRect(r() * w, r() * h, 2 + r() * 6, 8 + r() * 30);
    if (i) { c.lineCap = 'round'; c.lineJoin = 'round'; for (let k = 0; k < 3 + i; k++) { c.strokeStyle = pickOf(r, ['#e0402a', '#2fd0ff', '#f5e04a', '#ff6fd0', '#f1efe6', '#58ff8a', '#121212']); c.lineWidth = 5 + r() * 9; c.beginPath(); let x = r() * w * 0.7, y = 40 + r() * h * 0.7; c.moveTo(x, y); for (let s = 0; s < 6; s++) { x += 10 + r() * 34; y += (r() - 0.5) * 60; c.quadraticCurveTo(x - 14, y - 40 * r(), x, y); } c.stroke(); } txt(c, pickOf(r, ['KR8', 'NOX', 'VEGA', 'ZORP', 'MIKA', 'RUST']), w * 0.5, h * 0.42, 70, pickOf(r, ['#f1efe6', '#2fd0ff', '#f5e04a']), 800, BS); } });
  A('ply', 256, 256, (c, w, h) => { const r = rng(5); c.fillStyle = '#9b7a4e'; c.fillRect(0, 0, w, h); for (let k = 0; k < 40; k++) { c.strokeStyle = `rgba(70,45,20,${0.1 + r() * 0.2})`; c.lineWidth = 1 + r() * 3; c.beginPath(); const y = r() * h; c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 20, w * 0.6, y + (r() - 0.5) * 20, w, y + (r() - 0.5) * 10); c.stroke(); } c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(0, h / 2 - 2, w, 4); for (let k = 0; k < 4; k++) { c.fillStyle = pickOf(r, ['#e9e2cc', '#f5d24a', '#ff7a5a', '#9fd8ff']); const x = 20 + r() * 160, y = 20 + r() * 170; c.save(); c.translate(x, y); c.rotate((r() - 0.5) * 0.3); c.fillRect(0, 0, 52, 70); c.fillStyle = '#222'; c.fillRect(6, 10, 40, 8); c.fillRect(6, 26, 30, 4); c.fillRect(6, 36, 36, 4); c.restore(); } });
  const PT = [['LIVE TONIGHT', 'THE NIGHT SHIFT', '#e0402a'], ['ROOM FOR RENT', 'ASK INSIDE', '#f1efe6'], ['RELAY BALL', 'SAT 9PM', '#2fd0ff'], ['LOST CAT', 'ANSWERS TO PIP', '#f5e04a'], ['CASH FOR GOLD', 'NO QUESTIONS', '#58ff8a'], ['SODIUM COLA', 'ICE COLD', '#ff6fd0']];
  PT.forEach(([a, b, col], i) => A('poster' + i, 128, 176, (c, w, h) => { c.fillStyle = i % 2 ? '#1b1b1d' : '#ece6d2'; c.fillRect(0, 0, w, h); c.fillStyle = col; c.fillRect(8, 8, w - 16, 70); txt(c, a, w / 2, 100, 18, i % 2 ? '#f1efe6' : '#151515', 800, BS, w - 12); txt(c, b, w / 2, 128, 14, i % 2 ? col : '#444', 700, HW, w - 12); for (let k = 0; k < 3; k++) { c.fillStyle = i % 2 ? '#555' : '#999'; c.fillRect(14, 146 + k * 8, w - 28 - k * 20, 3); } }));
  const MU = [['HALDEN COAL & ICE', 'DELIVERED DAILY', '#d8cba8', '#5a2a1a'], ['DRINK SODIUM COLA', '5¢ · ICE COLD', '#e8dcc0', '#7a1d18'], ['MERCHANTS HOTEL', 'ROOMS · BATHS · $1', '#d9d0b0', '#1f3a3a']];
  MU.forEach(([a, b, fg, bg], i) => A('mural' + i, 384, 192, (c, w, h) => { const r = rng(i + 31); c.fillStyle = bg; c.fillRect(0, 0, w, h); txt(c, a, w / 2, 70, 46, fg, 800, BS, w - 24); txt(c, b, w / 2, 130, 30, fg, 700, BS, w - 40); c.strokeStyle = fg; c.lineWidth = 3; c.strokeRect(10, 10, w - 20, h - 20); for (let k = 0; k < 900; k++) { c.fillStyle = `rgba(${r() < 0.5 ? '120,60,40' : '20,10,8'},${r() * 0.55})`; c.fillRect(r() * w, r() * h, 3 + r() * 14, 2 + r() * 5); } for (let y = 0; y < h; y += 12) { c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(0, y, w, 2); } }));
  A('tactile', 96, 96, (c, w, h) => { c.fillStyle = '#d7a91c'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 8; y < h; y += 14) for (let x = 8; x < w; x += 14) { c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); } });
  for (let i = 0; i < 12; i++) A('num' + i, 128, 56, (c, w, h) => txt(c, String([112, 214, 38, 401, 77, 230, 19, 515, 88, 306, 64, 142][i]), w / 2, h / 2 + 2, 46, '#d9b35a', 700, '"Georgia", serif'));
  A('chalk', 112, 176, (c, w, h) => { c.fillStyle = '#1c2220'; c.fillRect(0, 0, w, h); c.strokeStyle = '#7a5a3a'; c.lineWidth = 8; c.strokeRect(4, 4, w - 8, h - 8); txt(c, 'TODAY', w / 2, 30, 20, '#f1efe6', 700, BS); ['SOUP', 'PIE', 'COFFEE', '$2'].forEach((s, k) => txt(c, s, w / 2, 62 + k * 28, 18, ['#f5e04a', '#ff8a8a', '#9fd8ff', '#f1efe6'][k], 700, '"Comic Sans MS", cursive')); });
  const AD = [['SODIUM COLA', 'THE TASTE OF NIGHT', '#c62828', '#fbe9d0'], ['HALDEN RELAY', 'WE GET IT THERE', '#0f3b3a', '#8fdcd0'], ['NIGHT PHARMACY', 'OPEN ALL HOURS', '#0b2a1a', '#aef5c8']];
  AD.forEach(([a, b, bg, fg], i) => A('ad' + i, 192, 288, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, bg); g.addColorStop(1, '#0a0a0a'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.beginPath(); c.arc(w / 2, 110, 56, 0, 7); c.fillStyle = fg; c.globalAlpha = 0.85; c.fill(); c.globalAlpha = 1; txt(c, a, w / 2, 200, 30, fg, 800, BS, w - 16); txt(c, b, w / 2, 236, 18, '#f1efe6', 700, HW, w - 16); }));
  A('bustxt', 256, 96, (c, w, h) => txt(c, 'BUS', w / 2, h / 2 + 4, 104, '#e6e2d6', 700, HW));
  A('stoptxt', 256, 96, (c, w, h) => txt(c, 'STOP', w / 2, h / 2 + 4, 104, '#e6e2d6', 700, HW));
  A('mail', 128, 64, (c, w, h) => { c.fillStyle = '#1b3264'; c.fillRect(0, 0, w, h); txt(c, 'MAIL', w / 2, h / 2 + 2, 34, '#f1efe6', 800, BS); });
  NEON.forEach(([s, col], i) => G('neon' + i, 256, 96, (c, w, h) => { c.lineJoin = 'round'; c.font = `800 ${s.length > 6 ? 46 : 60}px ${BS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const [lw, blur, st] of [[7, 22, col], [4, 10, col], [1.6, 4, '#fff6ec']]) { c.lineWidth = lw; c.shadowBlur = blur; c.shadowColor = col; c.strokeStyle = st; c.strokeText(s, w / 2, h / 2 + 2, w - 30); } if (i % 3 === 0) { c.lineWidth = 3; c.strokeStyle = col; c.shadowBlur = 14; rr(c, 8, 8, w - 16, h - 16, 18); c.stroke(); } }));
  return S; }
// shelf-packed: where each picture sits on its sheet
const REG = {};
function layout() { const S = sprites(), sheets = [{ W: 2048, H: 0, list: [] }, { W: 1024, H: 0, list: [] }];
  for (const g of [0, 1]) { const sh = sheets[g], L = S.filter(s => s.g === g).sort((a, b) => b.h - a.h); let x = 0, y = 0, row = 0; for (const s of L) { if (x + s.w + 4 > sh.W) { x = 0; y += row + 4; row = 0; } s.x = x + 2; s.y = y + 2; x += s.w + 4; row = Math.max(row, s.h); sh.list.push(s); REG[s.key] = [sh, s]; } let H = 64; while (H < y + row + 4) H *= 2; sh.H = H; }
  return sheets; }
function paint(sh, glow) { return K.Di(sh.W, sh.H, c => { if (glow) { c.fillStyle = '#000'; c.fillRect(0, 0, sh.W, sh.H); } for (const s of sh.list) { c.save(); c.translate(s.x, s.y); c.beginPath(); c.rect(0, 0, s.w, s.h); c.clip(); s.draw(c, s.w, s.h); c.restore(); } }); }

// ---- small shapes, in whatever frame they are added in
const v3 = (x, y, z) => K.gt(x, y, z), box = (w, h, d, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) => K.It(w, h, d, x, y, z, ry, rx, rz), cyl = (a, b, h, x = 0, y = 0, z = 0, seg = 10, ax = 'y') => K.Ve(a, b, h, x, y, z, seg, ax), beam = (a, b, w = 0.05, d = w) => K.Ne(a, b, w, d);
function uvs(g, key) { const [sh, s] = REG[key], U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, (s.x + U.getX(i) * s.w) / sh.W, 1 - (s.y + (1 - U.getY(i)) * s.h) / sh.H); return g; }
const quad = (a, b, c, d, key) => { const g = K.Ln(a, b, c, d); return key ? uvs(g, key) : g; };
// a picture facing +z (or, with back, also -z), centred at x, y, z
const card = (key, w, h, x, y, z) => quad(v3(x - w / 2, y - h / 2, z), v3(x + w / 2, y - h / 2, z), v3(x + w / 2, y + h / 2, z), v3(x - w / 2, y + h / 2, z), key);
const cardB = (key, w, h, x, y, z) => quad(v3(x + w / 2, y - h / 2, z), v3(x - w / 2, y - h / 2, z), v3(x - w / 2, y + h / 2, z), v3(x + w / 2, y + h / 2, z), key);
// facing +x (sgn 1) or -x
const cardX = (key, w, h, x, y, z, sgn) => sgn > 0 ? quad(v3(x, y - h / 2, z + w / 2), v3(x, y - h / 2, z - w / 2), v3(x, y + h / 2, z - w / 2), v3(x, y + h / 2, z + w / 2), key) : quad(v3(x, y - h / 2, z - w / 2), v3(x, y - h / 2, z + w / 2), v3(x, y + h / 2, z + w / 2), v3(x, y + h / 2, z - w / 2), key);
// lying flat, facing up, its top toward -z
const flatR = (key, w, h, x, y, z) => quad(v3(x + w / 2, y, z - h / 2), v3(x - w / 2, y, z - h / 2), v3(x - w / 2, y, z + h / 2), v3(x + w / 2, y, z + h / 2), key);
const flat = (key, w, h, x, y, z) => quad(v3(x - w / 2, y, z + h / 2), v3(x + w / 2, y, z + h / 2), v3(x + w / 2, y, z - h / 2), v3(x - w / 2, y, z - h / 2), key);
function basis(p, fx, fz) { const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l; return new K.Kt().makeBasis(v3(fz, 0, -fx), v3(0, 1, 0), v3(fx, 0, fz)).setPosition(p.x, p.y, p.z); }
// a frame on the street: at place u, offset off (on its surface, lifted), its +z along the road (face 1 / -1) or across it ('in' toward the middle, 'out' away)
function at(u, off, face, lift = 0) { const p = K.kn(u, off, lift), f = K.je(u); if (face === 1 || face === -1) return basis(p, f.fx * face, f.fz * face); const s = (face === 'in' ? -1 : 1) * (Math.sign(off) || 1); return basis(p, f.rx * s, f.rz * s); }
const spin = (m, a) => m.clone().multiply(new K.Kt().makeRotationY(a));
const post = (m, r, x = 0, z = 0) => { const p = v3(x, 0, z).applyMatrix4(m); posts.push({ x: p.x, z: p.z, r }); };
const Lm = () => K.Ae;

// ---- where the side streets meet the road: straight, level stretches of the town, clear of the landmarks and each other
function plan() { if (J) return J; J = []; const L = Lm(), r = rng(9 + Math.round(L)), quay = u => u > K.Vn[0] && u < K.Vn[1], y = Math.round(L / 27);
  const lampNear = (u, s) => { for (let i = 0; i < y; i++) if ((i % 2 ? 1 : -1) === s && Math.abs(wrapd((i + 0.5) / y - u)) * L < 6) return true; return false; };
  const bad = u => [[0.6, 16], [0.955, 18], [0.415, 12], [0.82, 14]].some(([c, m]) => Math.abs(wrapd(u - c)) * L < m) || K.Dn.some(d => Math.abs(wrapd(u - d.u)) * L < 12) || (u > 0.004 && u < 0.12) || Math.abs(wrapd(u - K.Pr)) * L < 30;
  let last = -1e9, k = 0, flip = 1;
  for (let d = 50; d < L - 50; d += 4) { const u = d / L, w = K.Xs(u).name; if (!MAIN[w] || w === 'Relay Hill' || bad(u) || d - last < 130) continue;
    let c = 0; for (const e of [-14, -7, 0, 7, 14]) c = Math.max(c, Math.abs(K.Ku(u + e / L))); if (c > 0.022 || Math.abs(K.je(u).grade) > 0.035) continue;
    let sides = r() < 0.35 ? [1, -1] : [flip]; sides = sides.filter(s => !(s < 0 && (quay(u) || quay(u - 0.01) || quay(u + 0.01))) && !lampNear(u, s)); if (!sides.length) continue; flip = -flip;
    J.push({ d, u, sides, ward: w, main: MAIN[w], name: SIDE[k++ % SIDE.length], sig: r() < 0.6 }); last = d; }
  return J; }
// a building being laid along the road: start (m along the road), length, side; leave the side streets open
function gap(C, len, side) { try { init(); for (const j of plan()) { if (!j.sides.includes(side)) continue; const a = j.d - 6.9, b = j.d + 6.9; if (C < b && C + len > a) return a - C >= 5 ? { len: a - C - 0.1 } : { skip: b + 0.1 }; } } catch (e) { console.warn(e); } return null; }

// ---- a building's body: a shop's ground floor hollowed three metres deep (its counter, shelves and lit back wall, which SODIUM LOOP builds there, now seen through the glass); fire escapes, air conditioners, windows on a corner's flank
function body($, st, C, N, Ot, V, mt, et, xt, tt, ward, O, u, side) { try { init(); const r = rng(++n * 3 + 11), at_ = Math.max(2, Math.round(C / 3.1)), Ct = C / at_;
    lots.push({ u, side, half: C / 2, N });
    if (et > 0) { const D = 3; $(st, box(C, Ot, V - mt, 0, -Ot / 2, -(V + mt) / 2)); $(st, box(C, et, V - D, 0, et / 2, -(V + D) / 2)); $(st, box(C, N - et, V - mt, 0, (N + et) / 2, -(V + mt) / 2));
      for (const s of [-1, 1]) $('wallDark', box(0.3, et, D - mt, s * (C / 2 - 0.15), et / 2, -(D + mt) / 2));
      $('wallDark', box(C - 0.6, 0.06, D - mt, 0, et - 0.03, -(D + mt) / 2)); for (let k = 0; k < at_; k++) $('bulb', box(Math.min(1.4, Ct * 0.5), 0.03, 0.18, -C / 2 + (k + 0.5) * Ct, et - 0.07, -1.4)); }
    const esc = (ward === 'Market Row' || ward === 'Weir Quay') && xt >= 3 && at_ >= 3 && r() < 0.4 ? Math.floor(r() * (at_ - 1)) : -1;
    if (esc >= 0) escape($, -C / 2 + esc * Ct + 0.3, -C / 2 + (esc + 2) * Ct - 0.3, 1, xt - 1, et, tt);
    for (let f = et > 0 ? 0 : 1; f < xt; f++) for (let b = 0; b < at_; b++) { if (esc >= 0 && (b === esc || b === esc + 1)) continue; if (r() < 0.07) { const x = -C / 2 + (b + 0.5) * Ct, y = et + f * tt + tt / 2 + 0.2 - 1.2; $('steel', box(0.62, 0.4, 0.5, x, y + 0.21, 0.22)); $('rushBlack', box(0.52, 0.3, 0.02, x, y + 0.21, 0.475)); } }
    // a corner: windows down the flank that faces the side street
    for (const j of plan()) { if (!j.sides.includes(side)) continue; for (const sg of [-1, 1]) { const p = v3(sg * C / 2, 0, 0).applyMatrix4(O), q = K.Pi(p.x, p.z, u); if (Math.abs(wrapd(q.u - j.u)) * Lm() > 8.5) continue;
        const x = sg * (C / 2 + 0.012); for (let f = 0; f < xt + (et > 0 ? 1 : 0); f++) { const y0 = f === 0 && et > 0 ? 0 : et + (f - (et > 0 ? 1 : 0)) * tt; if (f === 0 && et > 0) { const m = r(); $('rushSign', cardX('mural' + Math.floor(m * 3), Math.min(V - 2, 7), 3.2, x, 1.9, -V / 2, sg)); continue; }
          for (let z = -1.6; z > -V + 1.2; z -= 3) { const m = r(), k = m < 0.22 ? 'winWarm' : m < 0.3 ? 'winCool' : m < 0.42 ? 'winDim' : 'winDark', yy = y0 + tt / 2 + 0.2; $(k, cardX(null, 1.5, 2.2, x, yy, z, sg)); $('wallDark', box(0.14, 0.08, 1.7, x + sg * 0.05, yy - 1.15, z)); $('frame', box(0.05, 2.2, 0.05, x + sg * 0.02, yy, z)); } } } }
    return et > 0; } catch (e) { console.warn(e); return false; } }
function escape($, x0, x1, f0, f1, et, tt) { const w = x1 - x0, xc = (x0 + x1) / 2, D = 1.15, Bk = 'rushBlack';
  for (let f = f0; f <= f1; f++) { const y = et + f * tt + 0.5; $(Bk, box(w, 0.05, D, xc, y, D / 2)); $(Bk, box(w, 0.04, 0.04, xc, y + 0.95, D)); $(Bk, box(w, 0.03, 0.03, xc, y + 0.5, D));
    for (const s of [-1, 1]) { $(Bk, box(0.04, 0.04, D, xc + s * w / 2, y + 0.95, D / 2)); $(Bk, box(0.04, 0.95, 0.04, xc + s * w / 2, y + 0.47, D)); for (let b = 1; b < 7; b++) $(Bk, box(0.015, 0.95, 0.015, xc + s * w / 2, y + 0.47, b * D / 7)); $(Bk, beam(v3(xc + s * (w / 2 - 0.25), y - 0.9, 0.03), v3(xc + s * (w / 2 - 0.25), y - 0.02, D - 0.1), 0.045)); }
    const nb = Math.round(w / 0.13); for (let b = 1; b < nb; b++) $(Bk, box(0.015, 0.95, 0.015, x0 + b * w / nb, y + 0.47, D));
    if (f > f0) { const xa = x1 - 0.45, xb = x0 + 1.05, yb = y - tt; for (const z of [0.36, 0.98]) $(Bk, beam(v3(xa, y, z), v3(xb, yb, z), 0.06, 0.03)); const nt = Math.ceil(tt / 0.2); for (let t = 1; t < nt; t++) $(Bk, box(0.22, 0.025, 0.62, xa + (xb - xa) * t / nt, y + (yb - y) * t / nt, 0.67)); $(Bk, beam(v3(xa, y + 0.9, 0.98), v3(xb, yb + 0.9, 0.98), 0.03)); } }
  const y = et + f0 * tt + 0.5; for (const xr of [x0 + 0.35, x0 + 0.75]) $(Bk, box(0.035, 2.3, 0.035, xr, y - 0.4, D - 0.08)); for (let k = 0; k < 8; k++) $(Bk, box(0.4, 0.025, 0.025, x0 + 0.55, y + 0.6 - k * 0.3, D - 0.08)); }

// ---- a shopfront, in place of SODIUM LOOP's one awning-and-mullions kind: each its own trade, frame colour, bulkhead, door, glass, awning, neon and posters
const TYPES = { 'Market Row': ['classic', 'classic', 'modern', 'modern', 'cafe', 'cafe', 'bar', 'bodega', 'bodega', 'shutter', 'shutter', 'boarded'], 'Weir Quay': ['bar', 'bar', 'bar', 'classic', 'shutter', 'shutter', 'shutter', 'boarded', 'boarded', 'bodega'], 'Stair Terraces': ['classic', 'classic', 'cafe', 'cafe', 'bodega', 'bodega', 'modern', 'shutter'] };
function shop($, C, et, at_, Ct, name, fg, bg, ward, O) { try { init(); const r = rng(++n * 5 + 1), T = pickOf(r, TYPES[ward] || TYPES['Market Row']), tr = T === 'modern' ? 'rushBlack' : pickOf(r, TRIM), top = et - 0.62, hb = T === 'modern' ? 0.3 : 0.55, glass = T === 'bar' ? 'rushTint' : 'rushGlass', bulk = T === 'modern' || T === 'bodega' ? 'rushGranite' : tr, dk = Math.min(at_ - 1, Math.max(0, Math.floor(at_ / 2) - (r() < 0.5 ? 1 : 0)));
    const pane = (xa, xb, noBulk) => { const w = xb - xa, xm = (xa + xb) / 2; if (w < 0.25) return; $(glass, box(w, top - hb, 0.015, xm, (top + hb) / 2, -0.2)); if (!noBulk) { $(bulk, box(w, hb, 0.1, xm, hb / 2, -0.18)); T !== 'modern' && $(tr, box(w - 0.24, hb - 0.2, 0.03, xm, hb / 2, -0.12)); }
      $(tr, box(w, 0.07, 0.16, xm, hb + 0.03, -0.15)); $(tr, box(w, 0.1, 0.12, xm, top - 0.05, -0.16)); for (const x of [xa + 0.035, xb - 0.035]) $(tr, box(0.07, top, 0.12, x, top / 2, -0.16));
      if (T === 'classic' && w > 0.8) { $(tr, box(w, 0.06, 0.08, xm, top - 0.55, -0.17)); for (let x = xa + 0.4; x < xb - 0.2; x += 0.4) $(tr, box(0.035, 0.5, 0.06, x, top - 0.3, -0.17)); } else if (w > 2.1) $(tr, box(0.05, top - hb, 0.1, xm, (top + hb) / 2, -0.17)); };
    const closed = T === 'shutter' || T === 'boarded', tag = r() < 0.6;
    let neonAt = null;
    for (let k = 0; k < at_; k++) { const x0 = -C / 2 + k * Ct + 0.28, x1 = -C / 2 + (k + 1) * Ct - 0.28, w = x1 - x0, xm = (x0 + x1) / 2;
      if (T === 'shutter') { $('rushSign', card('shutter' + (tag && r() < 0.6 ? 1 + Math.floor(r() * 3) : 0), w + 0.05, top + 0.05, xm, (top + 0.05) / 2, -0.06)); $('steel', box(w + 0.1, 0.34, 0.32, xm, top + 0.14, -0.05)); $('rushBlack', box(0.05, top, 0.06, x0 - 0.02, top / 2, -0.04)); $('rushBlack', box(0.05, top, 0.06, x1 + 0.02, top / 2, -0.04)); continue; }
      if (T === 'boarded' && k !== dk) { pane(x0, x1); $('rushSign', card('ply', w, top - 0.1, xm, top / 2, -0.09)); for (const y of [0.6, top - 0.6]) $('rushTrim3', box(w + 0.1, 0.12, 0.04, xm, y, -0.05)); continue; }
      if (k === dk && w > 1.3) { const dw = w > 2.3 ? 1.8 : 1.0, d0 = xm - dw / 2, d1 = xm + dw / 2; pane(x0, d0 - 0.04); pane(d1 + 0.04, x1);
        for (const x of [d0 - 0.02, d1 + 0.02]) $(tr, box(0.07, top, 0.14, x, top / 2, -0.16)); $(tr, box(dw, 0.1, 0.14, xm, 2.42, -0.16)); $(glass, box(dw, top - 2.47, 0.015, xm, (top + 2.47) / 2, -0.2)); $(tr, box(dw, 0.1, 0.12, xm, top - 0.05, -0.16));
        for (const [a, b] of dw > 1.5 ? [[d0, xm], [xm, d1]] : [[d0, d1]]) { const lm = (a + b) / 2, lw = b - a - 0.04; $(T === 'bar' ? 'rushTint' : 'rushGlass', box(lw - 0.2, 1.85, 0.015, lm, 1.25, -0.34)); for (const x of [a + 0.07, b - 0.07]) $(tr, box(0.1, 2.32, 0.05, x, 1.18, -0.34)); $(tr, box(lw, 0.12, 0.05, lm, 2.3, -0.34)); $(tr, box(lw, 0.3, 0.05, lm, 0.17, -0.34)); $('rushBrass', box(0.05, 0.4, 0.06, dw > 1.5 ? (a === d0 ? b - 0.16 : a + 0.16) : b - 0.2, 1.1, -0.29)); }
        $('rushSign', card('num' + Math.floor(r() * 12), 0.5, 0.22, xm, 2.66, -0.19)); continue; }
      pane(x0, x1); if (!neonAt && !closed && r() < (T === 'bar' || T === 'bodega' ? 0.9 : 0.45)) neonAt = xm; }
    if (neonAt !== null) { const pool = T === 'bar' ? [1, 8, 4, 0] : T === 'bodega' ? [5, 10, 15, 0] : T === 'cafe' ? [3, 13, 14] : [0, 14, 6, 11, 12, 9, 2]; $('rushNeon', card('neon' + pickOf(r, pool), 1.15, 0.43, neonAt, 1.95, -0.24)); }
    if (T === 'bodega' || T === 'boarded') for (let k = 0; k < 3; k++) $('rushSign', card('poster' + Math.floor(r() * 6), 0.42, 0.58, -C / 2 + 0.7 + r() * (C - 1.4), 1.3 + r() * 0.4, -0.215));
    if (T === 'classic' || T === 'cafe' || T === 'bodega' || T === 'bar' && r() < 0.4) awning($, C, et, 'aw' + Math.floor(r() * AW.length), name, r);
    if (T === 'cafe') { for (const x of [-C / 4, C / 4]) { if (Math.abs(x) > C / 2 - 0.8) continue; $('rushBlack', cyl(0.36, 0.36, 0.03, x, 0.74, 1.05, 16)); $('rushBlack', cyl(0.03, 0.03, 0.72, x, 0.37, 1.05, 6)); $('rushBlack', cyl(0.22, 0.22, 0.02, x, 0.01, 1.05, 12));
        for (const s of [-1, 1]) { const cx = x + s * 0.62; $('rushBlack', box(0.42, 0.03, 0.42, cx, 0.46, 1.05)); $('rushBlack', box(0.03, 0.42, 0.42, cx + s * 0.2, 0.68, 1.05)); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) $('rushBlack', box(0.025, 0.46, 0.025, cx + a * 0.18, 0.23, 1.05 + b * 0.18)); }
        post(O, 0.9, x, 1.05); }
      const ax = C / 2 - 1.1; $('rushSign', quad(v3(ax - 0.28, 0, 1.95), v3(ax + 0.28, 0, 1.95), v3(ax + 0.28, 0.92, 1.7), v3(ax - 0.28, 0.92, 1.7), 'chalk')); $('rushSign', quad(v3(ax + 0.28, 0, 1.45), v3(ax - 0.28, 0, 1.45), v3(ax - 0.28, 0.92, 1.7), v3(ax + 0.28, 0.92, 1.7), 'chalk')); post(O, 0.35, ax, 1.7); }
    if (T === 'bodega') { const x = -C / 2 + 1.4; $('rushGreen', box(1.7, 0.75, 0.85, x, 0.375, 0.55)); for (let k = 0; k < 6; k++) { const m = pickOf(r, ['rushHydrant', 'rushYellow', 'cloth2', 'rushCurbRed', 'rushLeaf']); $('rushWood', box(0.5, 0.12, 0.36, x - 0.55 + (k % 3) * 0.55, 0.8 + Math.floor(k / 3) * 0.02, 0.35 + Math.floor(k / 3) * 0.4, 0, -0.25)); $(m, box(0.44, 0.1, 0.3, x - 0.55 + (k % 3) * 0.55, 0.88 + Math.floor(k / 3) * 0.02, 0.35 + Math.floor(k / 3) * 0.4, 0, -0.25)); } post(O, 1, x, 0.55); }
    return true; } catch (e) { console.warn(e); return false; } }
function awning($, C, et, key, name, r) { const hx = C / 2 - 0.45, P = 1.35 + r() * 0.3, y0 = et - 0.3, y1 = y0 - 0.85, val = REG['val:' + name] && r() < 0.6 ? 'val:' + name : key;
  $('rushCanvas', quad(v3(-hx, y1, P), v3(hx, y1, P), v3(hx, y0, 0.02), v3(-hx, y0, 0.02), key)); $('rushCanvas', quad(v3(-hx, y1 - 0.3, P), v3(hx, y1 - 0.3, P), v3(hx, y1, P), v3(-hx, y1, P), val));
  for (const s of [-1, 1]) { $('rushCanvas', quad(v3(s * hx, y0, 0.02), v3(s * hx, y1, P), v3(s * hx, y1 - 0.3, P), v3(s * hx, y1 - 0.3, P), key)); $('rushBlack', beam(v3(s * (hx - 0.1), y0 - 1, 0.02), v3(s * (hx - 0.1), y1 - 0.02, P - 0.05), 0.03)); } }

// ---- a house door: lamps either side, its number, a rail up the steps, sometimes a roller shutter
function door($, C, ward, O) { try { init(); const r = rng(++n * 13 + 5);
    if (r() < 0.75) for (const s of [-1, 1]) { $('rushBlack', box(0.1, 0.28, 0.14, s * 1.4, 2.4, 0.07)); $('bulb', box(0.12, 0.16, 0.1, s * 1.4, 2.38, 0.17)); }
    $('rushSign', card('num' + Math.floor(r() * 12), 0.44, 0.19, r() < 0.5 ? 1.75 : -1.75, 2.0, 0.015));
    if (ward === 'Stair Terraces') for (const s of [-1, 1]) { $('rushBlack', beam(v3(s * 1.05, 1.15, 1.1), v3(s * 1.05, 1.15, 0.05), 0.04)); $('rushBlack', box(0.035, 0.9, 0.035, s * 1.05, 0.7, 1.08)); }
    else if (ward === 'Market Row' && r() < 0.35) { $('rushSign', card('shutter' + Math.floor(r() * 4), 2.3, 2.6, 0, 1.3, -0.1)); $('steel', box(2.45, 0.3, 0.3, 0, 2.72, -0.06)); } } catch (e) { console.warn(e); } }

// ---- the street itself, once the buildings stand
function street(u, d, e) { try { init(); mats(d); const L = Lm(), r = rng(4242 + Math.round(L)), add = (k, g, m) => u.add(k, g, m), y = Math.round(L / 27);
    const free = (s, dd, h) => !held[s].some(([a, b]) => dd + h > a && dd - h < b), take = (s, dd, h) => held[s].push([dd - h, dd + h]), uOf = dd => ((dd / L) % 1 + 1) % 1;
    for (let i = 0; i < y; i++) { const uu = (i + 0.5) / y, s = i % 2 ? 1 : -1, p = K.kn(uu, s * (K.ue + 0.55)); posts.push({ x: p.x, z: p.z, r: 0.16 }); take(s, uu * L, 1.2); }
    const park = (s, dd, h) => noPark[s].push([dd - h, dd + h]);
    for (const c of K.Dn) { const p = K.kn(c.u, K.ue + 1); posts.push({ x: p.x, z: p.z, r: 0.5 }); take(1, c.u * L, 3); }
    for (const [c, m] of [[0.6, 9], [0.955, 10]]) for (const s of [1, -1]) { take(s, c * L, m); park(s, c * L, m + 3); }
    for (const j of plan()) { for (const s of [1, -1]) { take(s, j.d, j.sides.includes(s) ? 10 : j.sig ? 9 : 2); park(s, j.d, j.sides.includes(s) || j.sig ? 12.5 : 3); } junction(add, j); }
    // power: poles on the right of the loop every forty metres or so, three wires on the crossarm and a telephone cable below, drops to the houses
    const poles = []; for (let dd = 6; dd < L - 6; dd += 38 + r() * 6) { if (!free(1, dd, 1.2)) { dd -= 30; continue; } take(1, dd, 1.2); const uu = uOf(dd), m = at(uu, K.ue + 0.75, 'in'); pole(add, m, poles.length % 3 === 1); post(m, 0.22); poles.push({ dd, m, uu }); }
    const WZ = [-0.85, 0.35, 1.45];
    for (let i = 0; i < poles.length; i++) { const a = poles[i], b = poles[(i + 1) % poles.length], span = ((b.dd - a.dd) % L + L) % L; if (span > 75 || span < 5) continue;
      for (const z of WZ) wire(add, v3(0, 9.86, z).applyMatrix4(a.m), v3(0, 9.86, z).applyMatrix4(b.m), 0.011 * span, 0.018); wire(add, v3(0, 7.45, 0.45).applyMatrix4(a.m), v3(0, 7.45, 0.45).applyMatrix4(b.m), 0.02 * span, 0.045); }
    for (const p of poles) { const near = s => lots.some(l => l.side === s && Math.abs(wrapd(l.u - p.uu)) * L < l.half - 1); if (near(1) && r() < 0.55) wire(add, v3(0, 9.0, -0.2).applyMatrix4(p.m), K.kn(uOf(p.dd + 2), K.Oe + 0.12, 6.3), 0.25, 0.015); if (near(-1) && r() < 0.35) wire(add, v3(0, 9.45, 1.45).applyMatrix4(p.m), K.kn(p.uu, -K.Oe - 0.12, 6.9), 0.55, 0.015); }
    // hydrants, with the curb painted red either side of them
    for (let dd = 20; dd < L - 10; dd += 70 + r() * 30) { const s = Math.round(dd / 80) % 2 ? 1 : -1; if (!free(s, dd, 5)) continue; take(s, dd, 1); park(s, dd, 5); const m = at(uOf(dd), s * (K.ue + 0.55), 'in'); hydrant(add, m); post(m, 0.25); curb(add, uOf(dd), s, 4.5, 'rushCurbRed'); }
    // a bus stop: shelter, sign, red curb, BUS on the road
    for (let dd = 60; dd < L - 60; dd += 7) { const uu = uOf(dd), w = K.Xs(uu).name, s = 1; if (!(w === 'Market Row' || w === 'Weir Quay') || !free(s, dd, 12) || plan().some(j => Math.abs(j.d - dd) < 30)) continue; let lamp = false; for (let i = 0; i < y; i++) if ((i % 2 ? 1 : -1) === s && Math.abs(wrapd((i + 0.5) / y - uu)) * L < 3.5) lamp = true; if (lamp) continue;
      take(s, dd, 12); park(s, dd - 4, 16); shelter(add, at(uu, s * (K.ue + 2.3), 'in'), r); const m = at(uOf(dd + 5), s * (K.ue + 0.6), -s); signpost(add, m, 'bus', 0.5, 0.75, 2.45); post(m, 0.12); curb(add, uOf(dd - 2), s, 9, 'rushCurbRed'); roadText(add, uOf(dd - 14), s, K.ue - 1.2, 'bustxt', 2.0, 0.8); roadText(add, uOf(dd - 11), s, K.ue - 1.2, 'stoptxt', 2.0, 0.8); bay(add, uOf(dd - 2), s, 26); break; }
    // trees in their pits, along the shopping and terrace streets
    for (const s of [1, -1]) for (let dd = s > 0 ? 9 : 15; dd < L - 6; dd += 12 + r() * 4) { const uu = uOf(dd), w = K.Xs(uu).name; if (!(w === 'Market Row' || w === 'Stair Terraces') || r() < 0.3 || !free(s, dd, 2)) continue; if (s < 0 && uu > K.Vn[0] && uu < K.Vn[1]) continue; take(s, dd, 1.5); const m = at(uu, s * (K.ue + 1.0), 'in'); tree(add, m, r); post(m, 0.24); }
    // signs on posts: speed limit, parking rules
    for (const s of [1, -1]) { let k = 0; for (let dd = 30 + (s > 0 ? 0 : 20); dd < L - 10; dd += 40 + r() * 25) { if (!free(s, dd, 0.8)) continue; take(s, dd, 0.6); const key = k++ % 5 === 0 ? 'speed' : pickOf(r, ['nopark', 'tow', 'loading', 'clean', 'nopark']), m = at(uOf(dd), s * (K.ue + 0.75), -s); signpost(add, m, key, 0.48, key === 'speed' ? 0.6 : 0.6, 2.35); post(m, 0.1); } }
    // meters along the Row; boxes, bins and mail at the corners
    for (const s of [1, -1]) for (let dd = 12; dd < L - 6; dd += 6.5) { const uu = uOf(dd); if (K.Xs(uu).name !== 'Market Row' || r() < 0.55 || !free(s, dd, 0.5)) continue; if (s < 0 && uu > K.Vn[0] && uu < K.Vn[1]) continue; take(s, dd, 0.4); const m = at(uu, s * (K.ue + 0.6), 'in'); meter(add, m); post(m, 0.12); }
    for (const j of plan()) for (const s of [1, -1]) for (const g of [-1, 1]) { const dd = j.d + g * (j.sides.includes(s) ? 11.5 : 9.5); if (!free(s, dd, 1) || (s < 0 && uOf(dd) > K.Vn[0] && uOf(dd) < K.Vn[1])) continue; take(s, dd, 1); const m = at(uOf(dd), s * (K.ue + 0.85), 'in'), k = r(); if (k < 0.35) news(add, m, r); else if (k < 0.6) bin(add, m); else if (k < 0.8) mailbox(add, m); else rack(add, m); post(m, 0.55); }
    // cars parked along the kerb, in the parking lane, where the kerb is free: the engine's own cars (src/rush/engine.js), merged into the street
    parkCars(e, d, r, (s, dd, h) => !noPark[s].some(([a, b]) => dd + h > a && dd - h < b), uOf);
    // drains at the gutter and manholes in the lanes
    for (const s of [1, -1]) for (let dd = 10 + (s > 0 ? 0 : 22); dd < L - 5; dd += 44) { const m = at(uOf(dd), s * (K.ue - 0.25), 1, 0.006); add('rushBlack', box(0.95, 0.02, 0.42), m); for (let k = -3; k <= 3; k++) add('prop', box(0.05, 0.022, 0.36, k * 0.12), m); add('prop', box(0.95, 0.07, 0.03, 0, 0.04, s > 0 ? 0 : 0), at(uOf(dd), s * (K.ue - 0.01), 1, 0.04)); }
    for (let dd = 17; dd < L - 5; dd += 31 + r() * 12) { if (plan().some(j => Math.abs(j.d - dd) < 14)) continue; const m = at(uOf(dd), (r() < 0.5 ? -1 : 1) * (0.9 + r() * 5.2), 1, 0.003); add('rushBlack', cyl(0.38, 0.38, 0.018, 0, 0, 0, 18), m); add('steel', cyl(0.4, 0.4, 0.008, 0, -0.004, 0, 18), m); }
  } catch (e) { console.warn(e); } }
function pole(add, m, xfm) { add('rushWood', cyl(0.12, 0.17, 10.6, 0, 5.2, 0, 8), m); add('rushWood', box(0.11, 0.12, 2.7, 0, 9.7, 0.3), m); for (const z of [-0.85, 0.35, 1.45]) { add('rushPaint', cyl(0.045, 0.065, 0.2, 0, 9.86, z, 8), m); } for (const z of [-0.5, 1.1]) add('rushWood', beam(v3(0, 9.0, 0), v3(0, 9.64, z), 0.05), m);
  add('rushWood', box(0.08, 0.1, 1.1, 0, 7.6, 0.25), m); add('rushBlack', box(0.12, 0.12, 0.3, 0, 7.48, 0.45), m); add('steel', box(0.12, 0.2, 0.05, 0, 1.9, 0.17), m);
  if (xfm) { add('steel', cyl(0.3, 0.3, 1.0, 0, 8.35, -0.42, 12), m); add('steel', cyl(0.32, 0.32, 0.05, 0, 8.87, -0.42, 12), m); for (const x of [-0.12, 0.12]) add('rushPaint', cyl(0.035, 0.05, 0.16, x, 8.98, -0.42, 6), m); add('rushBlack', box(0.08, 0.5, 0.2, 0, 8.4, -0.12), m); } }
function wire(add, a, b, sag, w) { const N = 10; let p = a.clone(); for (let i = 1; i <= N; i++) { const t = i / N, q = a.clone().lerp(b, t); q.y -= 4 * sag * t * (1 - t); add('rushWire', beam(p, q, w), null); p = q; } }
function hydrant(add, m) { add('rushHydrant', cyl(0.18, 0.18, 0.05, 0, 0.025, 0, 12), m); add('rushHydrant', cyl(0.13, 0.15, 0.6, 0, 0.32, 0, 12), m); add('rushHydrant', cyl(0.07, 0.15, 0.16, 0, 0.69, 0, 12), m); add('rushHydrant', cyl(0.035, 0.035, 0.06, 0, 0.8, 0, 6), m); add('rushHydrant', cyl(0.05, 0.05, 0.36, 0, 0.47, 0, 8, 'x'), m); add('rushHydrant', cyl(0.075, 0.075, 0.12, 0, 0.42, 0.14, 10, 'z'), m); add('rushYellow', cyl(0.08, 0.08, 0.02, 0, 0.42, 0.205, 10, 'z'), m); }
function curb(add, u, s, half, key) { const L = Lm(), N = Math.max(2, Math.round(half)); for (let i = 0; i < N; i++) { const a = u + (-half + 2 * half * i / N) / L, b = u + (-half + 2 * half * (i + 1) / N) / L, o0 = s * K.ue, o1 = s * (K.ue + 0.3);
    const P0 = K.kn(a, o0, 0.006), P1 = K.kn(b, o0, 0.006), Q0 = K.kn(a, o1, 0.006), Q1 = K.kn(b, o1, 0.006); up(add, key, P0, P1, Q1, Q0); const F0 = K.kn(a, s * (K.ue - 0.012), 0), F1 = K.kn(b, s * (K.ue - 0.012), 0); const T0 = F0.clone(), T1 = F1.clone(); T0.y = P0.y; T1.y = P1.y; side(add, key, F0, F1, T1, T0); } }
function up(add, key, a, b, c, d, tex) { const g = K.Ln(a, b, c, d); const n = g.attributes.normal; if (n.getY(0) < 0) return add(key, tex ? uvs(K.Ln(b, a, d, c), tex) : K.Ln(b, a, d, c), null); add(key, tex ? uvs(g, tex) : g, null); }
function side(add, key, a, b, c, d) { add(key, K.Ln(a, b, c, d), null); add(key, K.Ln(b, a, d, c), null); }
// text painted on the road, read by a driver going the way s, centred off from the middle
function roadText(add, u, s, off, key, w, h) { const L = Lm(), pt = (al, ac) => K.kn(u + s * al / L, s * off + s * ac, 0.012); add('rushPaintTex', uvs(K.Ln(pt(-h / 2, -w / 2), pt(-h / 2, w / 2), pt(h / 2, w / 2), pt(h / 2, -w / 2)), key), null); }
// a painted bar on the road: from along a0 to a1 (m from u), across from o0 to o1
function bar(add, key, u, a0, a1, o0, o1) { const L = Lm(); up(add, key, K.kn(u + a0 / L, o0, 0.01), K.kn(u + a1 / L, o0, 0.01), K.kn(u + a1 / L, o1, 0.01), K.kn(u + a0 / L, o1, 0.01)); }
function signpost(add, m, key, w, h, y, back = true) { add('steel', box(0.05, y + h / 2, 0.05, 0, (y + h / 2) / 2, 0), m); add('steel', box(w + 0.02, h + 0.02, 0.012, 0, y, 0.03), m); add('rushSign', card(key, w, h, 0, y, 0.04), m); }
function plate(add, m, key, w, h, x, y, z) { add('rushSign', card(key, w, h, x, y, z + 0.012), m); add('rushSign', cardB(key, w, h, x, y, z - 0.012), m); add('steel', box(w, h, 0.02, x, y, z), m); }
function tree(add, m, r) { add('rushBlack', box(1.25, 0.02, 1.25, 0, 0.01, 0), m); for (let k = -2; k <= 2; k++) add('prop', box(1.1, 0.025, 0.04, 0, 0.012, k * 0.24), m); add('rushBark', cyl(0.08, 0.13, 3.4, 0, 1.7, 0, 7), m); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add('rushBlack', box(0.03, 1.0, 0.03, a * 0.5, 0.5, b * 0.5), m); add('rushBlack', box(1.0, 0.03, 0.03, 0, 0.95, 0.5), m); add('rushBlack', box(1.0, 0.03, 0.03, 0, 0.95, -0.5), m);
  const h = 4.6 + r() * 1.2; for (let k = 0; k < 11; k++) { const a = r() * 6.3, d_ = k ? 0.5 + r() * 0.8 : 0, rr_ = 0.55 + r() * 0.45; add(k % 3 ? 'rushLeaf' : 'rushLeaf2', new K.ln(rr_, 6, 4).scale(1, 0.75 + r() * 0.3, 1).rotateY(r() * 3).translate(Math.cos(a) * d_, h - 0.9 + r() * 1.6 - d_ * 0.3, Math.sin(a) * d_), m); } for (const a of [0.6, 2.4, 4.3]) add('rushBark', beam(v3(0, 2.8, 0), v3(Math.cos(a) * 0.8, h - 0.4, Math.sin(a) * 0.8), 0.07), m); }
function meter(add, m) { add('rushBlack', cyl(0.035, 0.035, 1.2, 0, 0.6, 0, 6), m); add('steel', box(0.24, 0.4, 0.17, 0, 1.38, 0), m); add('steel', cyl(0.12, 0.12, 0.17, 0, 1.58, 0, 10, 'z'), m); add('rushPaint', box(0.14, 0.1, 0.01, 0, 1.47, 0.09), m); }
function news(add, m, r) { [-0.55, 0, 0.55].forEach((x, i) => { const k = pickOf(r, ['rushBlue', 'rushHydrant', 'rushYellow', 'rushGreen', 'rushPaint']); add(k, box(0.46, 0.75, 0.45, x, 0.55, 0), m); add('rushBlack', box(0.05, 0.18, 0.05, x - 0.18, 0.09, 0), m); add('rushBlack', box(0.05, 0.18, 0.05, x + 0.18, 0.09, 0), m); add('rushTint', box(0.34, 0.26, 0.01, x, 0.68, 0.23), m); add('rushPaint', box(0.3, 0.18, 0.005, x, 0.68, 0.22), m); }); }
function bin(add, m) { add('rushGreen', cyl(0.3, 0.27, 0.92, 0, 0.46, 0, 14), m); add('rushGreen', cyl(0.33, 0.33, 0.06, 0, 0.95, 0, 14), m); add('prop', cyl(0.24, 0.24, 0.02, 0, 0.985, 0, 12), m); for (let k = 0; k < 6; k++) add('rushBlack', box(0.02, 0.86, 0.02, Math.cos(k) * 0.29, 0.45, Math.sin(k) * 0.29), m); }
function mailbox(add, m) { add('rushBlue', box(0.5, 0.85, 0.48, 0, 0.62, 0), m); add('rushBlue', cyl(0.25, 0.25, 0.48, 0, 1.04, 0, 12, 'z'), m); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add('rushBlue', box(0.05, 0.2, 0.05, a * 0.2, 0.1, b * 0.2), m); add('rushSign', card('mail', 0.32, 0.16, 0, 0.82, 0.245), m); add('rushBlack', box(0.34, 0.04, 0.02, 0, 1.06, 0.25), m); }
function rack(add, m) { for (const x of [-0.6, 0, 0.6]) { add('steel', box(0.05, 0.75, 0.05, x, 0.37, -0.3), m); add('steel', box(0.05, 0.75, 0.05, x, 0.37, 0.3), m); add('steel', box(0.05, 0.05, 0.65, x, 0.75, 0), m); } }
function shelter(add, m, r) { for (const [x, z] of [[-2, -0.65], [2, -0.65], [-2, 0.55], [2, 0.55]]) add('rushBlack', box(0.07, 2.35, 0.07, x, 1.17, z), m); add('rushBlack', box(4.3, 0.09, 1.65, 0, 2.38, -0.05), m); add('rushGlass', box(4.0, 2.0, 0.015, 0, 1.2, -0.66), m); for (const s of [-1, 1]) add('rushGlass', box(0.015, 2.0, 0.9, s * 2.0, 1.2, -0.2), m);
  add('rushBlack', box(0.16, 1.9, 1.3, 2.12, 1.15, -0.05), m); const k = 'ad' + Math.floor(r() * 3); add('rushLit', cardX(k, 1.15, 1.7, 2.205, 1.15, -0.05, 1), m); add('rushLit', cardX(k, 1.15, 1.7, 2.035, 1.15, -0.05, -1), m);
  add('steel', box(2.6, 0.05, 0.42, -0.4, 0.46, -0.42), m); for (const x of [-1.5, 0.7]) add('steel', box(0.05, 0.45, 0.35, x, 0.23, -0.42), m); add('bulb', box(3.6, 0.02, 0.08, 0, 2.32, -0.05), m); post(m, 0.5, -1.4, 0); post(m, 0.5, 0, 0); post(m, 0.5, 1.4, 0); post(m, 0.5, 2.1, 0); }

// a bus bay: the parking lane boxed in yellow, len m long, centred at u
function bay(add, u, s, len) { const o0 = s * (K.ue - 2.25), o1 = s * (K.ue - 0.15); bar(add, 'rushYellowLine', u, -len / 2, len / 2, o0, o0 + s * 0.15); for (const a of [-len / 2, len / 2 - 0.15]) bar(add, 'rushYellowLine', u, a, a + 0.15, o0, o1); }
// ---- parked cars: the engine's own car builder (src/rush/engine.js: its three bodies), each car's parts coloured from one strip of colours, so a stretch of them is one draw; tyres made plain, rims left off; a stretch is drawn only near the camera (frame)
const PARK_PAINT = ['#6f2a26', '#2f4a57', '#b9b2a0', '#3f5546', '#1c1e20', '#8c6a3a', '#5d6266', '#d8d2c2'], PARK_PART = { trim: '#17191a', dark: '#060707', tire: '#0d0e0d', glassUse: '#0b1114', tail: '#5a1a12', head: '#b8b4a8' }, PARK_CELLS = [...PARK_PAINT, ...Object.values(PARK_PART)];
const cell = c => [(PARK_CELLS.indexOf(c) + 0.5) / PARK_CELLS.length, 0.5], chunks = [];
let PROTO = null;
function protos() { if (PROTO) return PROTO; PROTO = []; for (let k = 0; k < 3; k++) { const c = K.kc(K.Ji[k], {}), parts = []; c.group.updateMatrixWorld(true);
    c.group.traverse(o => { if (!o.isMesh || !o.visible || Array.isArray(o.material) || o.material.transparent || !(o.name === 'paint' || PARK_PART[o.name])) return; let q;
      if (o.name === 'tire') { const b = o.geometry.clone().applyMatrix4(o.matrixWorld); b.computeBoundingBox(); const B = b.boundingBox, rr_ = (B.max.y - B.min.y) / 2; q = cyl(rr_, rr_, B.max.x - B.min.x, (B.max.x + B.min.x) / 2, (B.max.y + B.min.y) / 2, (B.max.z + B.min.z) / 2, 10, 'x'); b.dispose(); }
      else { q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); q.applyMatrix4(o.matrixWorld); if (o.matrixWorld.determinant() < 0) flip(q); }
      if (q.index) q = q.toNonIndexed(); for (const a of Object.keys(q.attributes)) if (!['position', 'normal'].includes(a)) q.deleteAttribute(a); if (!q.attributes.normal) q.computeVertexNormals(); parts.push([o.name, q]); });
    c.group.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); PROTO.push({ ds: K.Ji[k], parts }); }
  return PROTO; }
function flip(g) { for (const a of Object.values(g.attributes)) { const n = a.itemSize, A = a.array; for (let i = 0; i < a.count; i += 3) for (let k = 0; k < n; k++) { const t = A[(i + 1) * n + k]; A[(i + 1) * n + k] = A[(i + 2) * n + k]; A[(i + 2) * n + k] = t; } } }
function parkCars(e, d, r, ok, uOf) { const L = Lm(), P = protos(), off = K.ue - 1.15, wards = ['Market Row', 'Stair Terraces', 'Weir Quay'], CH = 60, bins = new Map();
  for (const s of [1, -1]) { let dd = 14 + r() * 8, run = 0;
    while (dd < L - 8) { const ds = P[Math.floor(r() * 3)], len = ds.ds.length, uu = uOf(dd), w = K.Xs(uu).name, quay = s < 0 && uu > K.Vn[0] - 0.01 && uu < K.Vn[1] + 0.01;
      let bend = 0; for (const e_ of [-len, 0, len]) bend = Math.max(bend, Math.abs(K.Ku(uOf(dd + e_))));
      if (!wards.includes(w) || quay || bend > 0.012 || !ok(s, dd, len / 2 + 0.6) || (run > 4 && r() < 0.5)) { dd += 6 + r() * 10; run = 0; continue; }
      if (r() < 0.3) { dd += len + 2 + r() * 6; run = 0; continue; }   // a space
      const m = at(uu, s * off, s), paint = cell(PARK_PAINT[Math.floor(r() * PARK_PAINT.length)]), list = bins.get(Math.floor(dd / CH)) || bins.set(Math.floor(dd / CH), []).get(Math.floor(dd / CH));
      for (const [nm, g] of ds.parts) { const q = g.clone().applyMatrix4(m), uv = nm === 'paint' ? paint : cell(PARK_PART[nm]), U = new Float32Array(q.attributes.position.count * 2); for (let i = 0; i < U.length; i += 2) { U[i] = uv[0]; U[i + 1] = uv[1]; } q.setAttribute('uv', new g.attributes.position.constructor(U, 2)); list.push(q); }
      for (const z of [-len * 0.3, 0, len * 0.3]) post(m, ds.ds.beam * 0.5, 0, z);
      const p = K.kn(uu, s * off); parked.push({ x: p.x, z: p.z, u: uu, off: s * off, len, beam: ds.ds.beam });
      dd += len + 0.9 + r() * 1.6; run++; } }
  const t = K.Di(PARK_CELLS.length * 4, 4, c => PARK_CELLS.forEach((p, i) => { c.fillStyle = p; c.fillRect(i * 4, 0, 4, 4); })); t.generateMipmaps = false; t.minFilter = t.magFilter = 1003;
  const mat = new K.Se({ map: t, roughness: 0.38, metalness: 0.45, envMapIntensity: 1.3 });
  for (const list of bins.values()) { const g = K.so(list, false); list.forEach(q => q.dispose()); g.computeBoundingSphere(); const mesh = new K.Wt(g, mat); mesh.name = 'rushParked'; e.add(mesh); chunks.push(mesh); } }
// each frame: a stretch of parked cars is drawn only within reach of the camera
const NEAR = 100;
function frame(p) { for (const m of chunks) { const b = m.geometry.boundingSphere; m.visible = b.center.distanceTo(p) < NEAR + b.radius; } }

// ---- a side street: raised crossing over the mouth, the street itself running off between buildings to a facade, its signs and signals and the barriers that close it
function junction(add, j) { const L = Lm(), r = rng(j.d * 7 + 1);
  for (const s of j.sides) { const P = K.Oe - K.ue, M0 = K.Ys(j.u, s, 0), M = M0.clone().multiply(new K.Kt().makeRotationZ(Math.atan(-s * K.je(j.u).grade))), A = (k, g) => add(k, g, M), A0 = (k, g) => add(k, g, M0), Z = 36;
    A('road', top(8, Z + P - 0.9, 0.008, P - 0.9)); A('wallDark', box(8, 1.2, Z + P - 0.9, 0, -0.6, (P - 0.9 - Z) / 2));
    A('road', uvQ(quad(v3(-4, -0.175, P + 0.85), v3(4, -0.175, P + 0.85), v3(4, -0.028, P - 0.1), v3(-4, -0.028, P - 0.1)), 8, 1)); A('road', uvQ(quad(v3(-4, -0.028, P - 0.1), v3(4, -0.028, P - 0.1), v3(4, 0.008, P - 0.9), v3(-4, 0.008, P - 0.9)), 8, 1));
    for (const g of [-1, 1]) { A('walk', top(2.9, Z, 0.165, 0, g * 5.45)); A('kerb', box(0.25, 1.2, Z, g * 4.12, -0.43, -Z / 2)); A('walk', box(2.9, 1.2, Z, g * 5.45, -0.44, -Z / 2)); A('walk', quad(v3(g > 0 ? 4 : -6.9, -0.01, 0.9), v3(g > 0 ? 6.9 : -4, -0.01, 0.9), v3(g > 0 ? 6.9 : -4, 0.165, 0), v3(g > 0 ? 4 : -6.9, 0.165, 0)));
      A('rushSign', flat('tactile', 1.2, 0.6, g * 5.4, 0.012, 0.6)); }
    for (let x = -3.5; x <= 3.5; x += 1) A('rushPaint', flat(null, 0.5, 2.0, x, 0.012, P * 0.4)); A('rushPaint', flat(null, 4, 0.4, -2, 0.012, -2.4)); A('rushPaintTex', flatR('stoptxt', 2.6, 1.0, -2, 0.012, -4.2));
    for (const x of [-0.1, 0.1]) A('rushYellowLine', flat(null, 0.1, Z - 4, x, 0.011, -2.6 - (Z - 4) / 2));
    // barriers closing it
    for (const x of [-2.4, 0, 2.4]) { for (const g of [-1, 1]) for (const z of [-1.55, -1.25]) A('rushPaint', beam(v3(x + g * 0.95, 0, z), v3(x + g * 0.95, 1.05, -1.4), 0.05)); A('rushSign', card('stripes', 2.2, 0.25, x, 0.95, -1.36)); A('rushSign', cardB('stripes', 2.2, 0.25, x, 0.95, -1.44)); A('rushSign', card('stripes', 2.2, 0.25, x, 0.55, -1.36)); A('rushLensA', cyl(0.07, 0.07, 0.12, x + 0.8, 1.17, -1.4, 10)); }
    A('rushSign', card('closed', 1.6, 0.47, 0, 1.55, -1.34)); A('steel', box(0.04, 0.6, 0.04, 0, 1.25, -1.4));
    // its buildings and the facade closing the view
    for (const g of [-1, 1]) { let z = -8.5; while (z > -Z + 2) { const w = 7 + r() * 6, h = 10 + r() * 9, dz = Math.min(w, z + Z), k = pickOf(r, ['brick', 'render', 'wall', 'brick']), x0 = g * 7.05; A0(k, box(14, h + 6, dz, g * (7.05 + 7), h / 2 - 3, z - dz / 2)); A0('wallDark', box(0.4, 0.5, dz, x0 + g * 0.1, h - 0.1, z - dz / 2));
        for (let yy = 1.7; yy < h - 1.5; yy += 3.1) for (let zz = z - 1.4; zz > z - dz + 0.9; zz -= 2.6) { const m = r(), wk = m < 0.25 ? 'winWarm' : m < 0.33 ? 'winCool' : m < 0.45 ? 'winDim' : 'winDark'; A0(wk, cardX(null, 1.3, 2.0, x0 - g * 0.012, yy, zz, -g)); A0('wallDark', box(0.12, 0.07, 1.45, x0 - g * 0.04, yy - 1.04, zz)); }
        z -= dz + 0.1; } }
    { const h = 14 + r() * 6; A0(pickOf(r, ['brick', 'render']), box(44, h + 6, 10, 0, h / 2 - 3, -Z - 5)); A0('wallDark', box(44, 0.6, 0.5, 0, h - 0.2, -Z)); for (let yy = 1.7; yy < h - 1.5; yy += 3.1) for (let x = -12.5; x <= 12.5; x += 2.6) { const m = r(), wk = m < 0.28 ? 'winWarm' : m < 0.36 ? 'winCool' : m < 0.48 ? 'winDim' : 'winDark'; A0(wk, card(null, 1.3, 2.0, x, yy, -Z + 0.012)); A0('wallDark', box(1.45, 0.07, 0.12, x, yy - 1.04, -Z + 0.04)); } A0('rushNeon', card('neon' + pickOf(r, [7, 10, 1]), 1.6, 0.6, -6, 3.0, -Z + 0.03)); }
    // its lamp, and a pool of light under it
    A('steel', cyl(0.08, 0.11, 7.6, 4.6, 3.8, -18, 8)); A('steel', beam(v3(4.6, 7.5, -18), v3(2.4, 7.7, -18), 0.07)); A('rushBlack', box(0.7, 0.16, 0.34, 2.2, 7.65, -18)); A('lampAmber', box(0.5, 0.03, 0.24, 2.2, 7.56, -18)); A('poolAmber', flat(null, 9, 9, 1.5, 0.02, -18));
    // corner signs: the two street names; a stop sign where there are no signals
    { A('steel', cyl(0.04, 0.04, 3.4, 4.75, 1.7, 1.4, 8)); plate(add, M, 'blade:' + j.main, 1.5, 0.28, 4.75, 3.25, 1.4); plate(add, spin(M, Math.PI / 2), 'blade:' + j.name, 1.5, 0.28, -1.4, 3.0, 4.75); post(M, 0.1, 4.75, 1.4); }
    if (!j.sig) { const Ms = spin(M, Math.PI); add('steel', box(0.05, 2.2, 0.05, 4.7, 1.1, -0.6), Ms); add('steel', cyl(0.38, 0.38, 0.012, 4.7, 2.2, -0.62, 8, 'z'), Ms); add('rushSign', card('stop', 0.75, 0.75, 4.7, 2.2, -0.608), Ms); post(M, 0.1, -4.7, 0.6); }
  }
  // the crossing over the road, and the signals
  if (j.sig) { const W = K.ue, arm = W + 0.8 - 1.2; for (const x of [-5.3, 5.3]) for (let o = -(W - 0.7); o <= W - 0.69; o += (2 * W - 1.4) / Math.round((2 * W - 1.4) / 1.15)) bar(add, 'rushPaint', j.u, x - 1.2, x + 1.2, o - 0.28, o + 0.28);
    for (const dir of [1, -1]) { bar(add, 'rushPaint', j.u, -dir * 7.4, -dir * 7.85, dir * 0.3, dir * (W - 0.2)); const up_ = j.u + dir * 7.7 / L, Mp = at(up_, dir * (W + 0.8), 'in'), Mq = at(up_, dir * (W + 0.8), -dir, 3.0);
      add('rushBlack', cyl(0.12, 0.16, 6.3, 0, 3.15, 0, 10), Mp); add('rushBlack', box(0.13, 0.13, arm + 0.3, 0, 6.0, (arm + 0.3) / 2), Mp); add('rushBlack', beam(v3(0, 4.7, 0), v3(0, 5.95, 3.2), 0.07), Mp); add('rushBlack', cyl(0.3, 0.3, 0.3, 0, 0.15, 0, 10), Mp); post(Mp, 0.22);
      for (const o of [5.25, 1.75]) { const Mh = at(up_, dir * o, -dir, 5.0); head(add, Mh, 'rushLensG', 2, 0); add('rushBlack', box(0.04, 0.5, 0.04, 0, 0.95, 0), Mh); } head(add, Mq, 'rushLensG', 2, 0.24);
      plate(add, at(up_, dir * 3.5, -dir, 5.65), 'blade:' + j.name, 2.0, 0.38, 0, 0, 0);
      const Mw = at(up_, dir * (W + 0.8), 'in', 2.7); add('rushBlack', box(0.34, 0.34, 0.22, 0, 0, 0.26), Mw); add('rushLensA', box(0.2, 0.2, 0.02, 0, 0, 0.38), Mw);
      if (j.sides.includes(dir)) head(add, at(up_, dir * (W + 0.8), 'out', 3.0), 'rushLensR', 0, 0.24);
      const ua = j.u - dir * 58 / L, Ma = at(ua, dir * (W + 0.75), -dir); signpost(add, Ma, 'sigahead', 0.7, 0.7, 2.3); post(Ma, 0.1);
      const Mn = at(j.u - dir * 8.6 / L, dir * (W + 0.75), -dir); signpost(add, Mn, 'noturn', 0.4, 0.5, 2.3); post(Mn, 0.1); } }
  else for (const dir of [1, -1]) { const ua = j.u - dir * 45 / L, Ma = at(ua, dir * (K.ue + 0.75), -dir); signpost(add, Ma, 'ped', 0.7, 0.7, 2.3); post(Ma, 0.1); } }
// a signal head facing +z, pushed out by dz; lens which (0 red, 1 amber, 2 green) lit
function head(add, m, lit, which, dz) { add('rushYellow', box(0.36, 1.02, 0.26, 0, 0.2, dz), m); add('rushBlack', box(0.62, 1.28, 0.02, 0, 0.2, dz - 0.14), m); [0.53, 0.2, -0.13].forEach((y, i) => { add(i === which ? lit : 'rushLensOff', cyl(0.11, 0.11, 0.03, 0, y, dz + 0.14, 14, 'z'), m); add('rushBlack', box(0.28, 0.02, 0.2, 0, y + 0.13, dz + 0.23), m); }); }
// a level top face, w across and len long, from z0 back (toward -z), at height h, centred at x; its texture in metres
function top(w, len, h, z0, x = 0) { return uvQ(quad(v3(x - w / 2, h, z0), v3(x + w / 2, h, z0), v3(x + w / 2, h, z0 - len), v3(x - w / 2, h, z0 - len)), w, len); }
function uvQ(g, w, len) { const U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * w / 6, U.getY(i) * len / 6); return g; }

// ---- the materials added to SODIUM LOOP's own
function mats(d) { if (d.rushSign) return; const [a, g] = SHEETS; A1 = paint(a, false); G1 = paint(g, true); const S = (c, r = 0.7, m = 0, o = {}) => new K.Se({ color: c, roughness: r, metalness: m, ...o }), B = (r, g_, b) => new K.pe({ color: new K.Ft(r, g_, b) });
  Object.assign(d, { rushGlass: S('#14232a', 0.04, 0.7, { transparent: true, opacity: 0.3, envMapIntensity: 2, depthWrite: false }), rushTint: S('#07090a', 0.06, 0.6, { transparent: true, opacity: 0.72, envMapIntensity: 1.6, depthWrite: false }),
    rushSign: new K.Se({ map: A1, emissive: new K.Ft(1, 1, 1), emissiveMap: A1, emissiveIntensity: 0.26, roughness: 0.55, alphaTest: 0.5 }), rushLit: new K.pe({ map: A1, color: new K.Ft(1.35, 1.35, 1.35) }), rushPaintTex: new K.Se({ map: A1, roughness: 0.75, alphaTest: 0.5 }), rushCanvas: new K.Se({ map: A1, roughness: 0.85, side: K.Ke }),
    rushNeon: new K.pe({ map: G1, color: new K.Ft(1.8, 1.8, 1.8), transparent: true, blending: K.pn, depthWrite: false }),
    rushPaint: S('#cfcbbf', 0.72), rushYellowLine: S('#c9971c', 0.72), rushCurbRed: S('#8a2418', 0.8), rushWood: S('#3d2c20', 0.92), rushWire: S('#0b0b0b', 0.6, 0.2), rushHydrant: S('#a8281c', 0.45, 0.2), rushGreen: S('#1f3d2c', 0.55, 0.35), rushBlue: S('#1c3468', 0.45, 0.3), rushBlack: S('#151617', 0.5, 0.45), rushYellow: S('#b88a14', 0.5, 0.2), rushLeaf: S('#2a3d22', 0.85), rushLeaf2: S('#384a26', 0.85), rushBark: S('#2c2219', 0.95), rushGranite: S('#26272a', 0.3, 0.2), rushBrass: S('#a78440', 0.32, 0.85),
    rushTrim0: S('#1f3b2e', 0.55, 0.1), rushTrim1: S('#4a1612', 0.55, 0.1), rushTrim2: S('#1a2740', 0.55, 0.1), rushTrim3: S('#5a4632', 0.7, 0.05), rushTrim4: S('#c9bf9f', 0.6, 0.05),
    rushLensG: B(0.35, 2.6, 1.25), rushLensR: B(2.8, 0.25, 0.12), rushLensA: B(2.6, 1.15, 0.12), rushLensOff: S('#161616', 0.3, 0.3) }); }
let SHEETS = null;
function init() { if (!K) { K = window.RUSH.kit(); SHEETS = layout(); } }
export function install(R) { Object.assign(R, { gap, body, shop, door, street, frame, posts, lots, parked, parkedChunks: chunks, junctions: () => J || [] }); }
