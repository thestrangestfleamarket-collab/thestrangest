// EMBER BOWL: the words on the picture, in CINDERWATCH's pixel letters: the score, the down, the plays to choose from, what each key does, the word that comes up after a big play; and the mouse and keys
const UI = { ctx: null, mx: -1, my: -1, key: '', btns: [], inside: false, touch: false };
const KEYMAP = { Space: 'a', KeyE: 'b', KeyQ: 'x', KeyR: 'y', KeyF: 's', Tab: 'tab', Escape: 'menu', KeyM: 'menu', Digit1: 'n0', Digit2: 'n1', Digit3: 'n2', Digit4: 'n3', Digit5: 'n4', Digit6: 'n5' };
UI.init = () => {
  const hud = document.getElementById('hud'); UI.ctx = hud.getContext('2d');
  const xy = (e) => [e.clientX * (R.dpr || 1), e.clientY * (R.dpr || 1)];
  addEventListener('keydown', (e) => { if (KEYMAP[e.code] || /^Arrow/.test(e.code)) e.preventDefault(); KEYS.add(e.code); if (KEYMAP[e.code]) { G.btn[KEYMAP[e.code]] = true; if (!e.repeat) (G.tapped ||= {})[KEYMAP[e.code]] = true; } if (e.code === 'KeyP') G.paused = !G.paused; if (e.code === 'KeyN' && sim.phase === 'over') newGame(); wake(); UI.pad(); });
  addEventListener('keyup', (e) => { KEYS.delete(e.code); if (KEYMAP[e.code]) G.btn[KEYMAP[e.code]] = false; UI.pad(); });
  addEventListener('blur', () => { KEYS.clear(); G.btn = {}; UI.pad(); });
  addEventListener('pointermove', (e) => { if (XR.on) return; [UI.mx, UI.my] = xy(e); });
  addEventListener('pointerdown', (e) => { if (XR.on || (e.target && e.target.closest && e.target.closest('#xr'))) return; wake(); [UI.mx, UI.my] = xy(e); UI.press(UI.mx, UI.my, false); });
  addEventListener('wheel', (e) => { G.zoom = clamp((G.zoom || 1) * Math.exp(-e.deltaY * .0012), 1, 4.5); }, { passive: true });
  addEventListener('pointerup', () => { if (!XR.on) fieldRelease(); });
};
UI.pad = () => { if (XR.on) return; const k = (c) => KEYS.has(c) ? 1 : 0, x = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'), y = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown'), l = Math.hypot(x, y) || 1; G.pad.x = x / l; G.pad.z = -y / l; G.pad.sprint = KEYS.has('ShiftLeft') || KEYS.has('ShiftRight'); };
UI.over = (px, py) => UI.btns.find(b => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) || null;
UI.click = (id) => { const [k, a] = id.split(':');
  if (k === 'tab') { G.tab = a; G.page = 0; } else if (k === 'play') sim.pick(G.user, +a); else if (k === 'more') G.page++; else if (k === 'snap') G.btn.a = true, setTimeout(() => { G.btn.a = false; }, 80);
  else if (k === 'again') newGame(); else if (k === 'timeout') sim.timeout(G.user); else if (k === 'menu') G.menu = !G.menu;
  else if (k === 'lvl') G.opt.lvl = +a; else if (k === 'mode') G.opt.mode = a; else if (k === 'qlen') G.opt.qlen = +a; else if (k === 'night') setLook(+a); else if (k === 'new') newGame(); else if (k === 'view') { XR.on ? XR.setView(a) : (G.zoom = a === 'field' ? 3.6 : a === 'giant' ? 2.4 : 1); G.menu = false; } else if (k === 'vol') { G.quiet = !G.quiet; wake(); }
  UI.key = ''; };
// a press at a point of the picture: a button, or the grass under it
UI.press = (px, py, ray) => { const b = UI.over(px, py); if (b) { UI.click(b.id); return true; } if (ray) return false; const p = screenToField(px, py); return fieldPress(p.x, p.z); };
UI.tap = (px, py) => UI.press(px, py, true);
UI.closeMenu = () => {};
UI.draw = () => {
  const c = UI.ctx, W = R.dw, H = R.dh, s = Math.max(2, Math.round(H / 300)), off = sim.poss === G.user, ph = sim.phase, hot = UI.over(UI.mx, UI.my), bn = G.banner;
  const mm = Math.floor(sim.clock / 60), ss = String(Math.floor(sim.clock % 60)).padStart(2, '0');
  const key = [W, H, sim.score, sim.q, mm, ss, ph, sim.msg, sim.down, sim.los, sim.poss, G.tab, G.page, hot && hot.id, bn ? bn.text + Math.floor(bn.t * 20) : '', sim.call[G.user], Math.ceil(sim.pc || 0), sim.ctl === sim.qb, sim.carrier, G.paused, sim.play && ph === 'pre' ? sim.play.name : '', G.menu, G.night, G.opt.lvl, G.opt.mode, G.opt.qlen, G.quiet, sim.to, XR.on, XR.view, Math.round((G.zoom || 1) * 4)].join('|');
  if (key === UI.key) return; UI.key = key; UI.fresh = true; c.clearRect(0, 0, W, H); c.imageSmoothingEnabled = false; UI.btns.length = 0;
  const T = (t, x, y, k, col, al) => PX.text(c, t, x, y, k, col, { align: al || 'l', shadow: '#05060a' }), box = (x, y, w, h, col, a = .82) => { c.globalAlpha = a; c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); c.globalAlpha = 1; };
  const btn = (id, label, x, y, w, h, on, k = s) => { const hv = hot && hot.id === id; box(x, y, w, h, on ? '#e8b04a' : hv ? '#3a4460' : '#141824', .9); if (hv) { c.strokeStyle = '#ffd98a'; c.lineWidth = s; c.strokeRect(x + s / 2, y + s / 2, w - s, h - s); } T(label, x + w / 2, y + (h - PX.CAP * k) / 2, k, on ? '#1a1206' : '#f0e6cc', 'c'); UI.btns.push({ id, x, y, w, h }); };
  // the score: each side in its colour, the quarter and clock between
  const bw = 96 * s, bh = 15 * s, cx = W / 2, y0 = 5 * s; box(cx - bw - 30 * s, y0, bw, bh, TEAMS[0].css, .9); box(cx + 30 * s, y0, bw, bh, TEAMS[1].css, .9); box(cx - 30 * s, y0, 60 * s, bh, '#0c0f18', .92);
  T(sim.names[0] + (sim.poss === 0 ? ' *' : ''), cx - bw - 26 * s, y0 + 4 * s, s, '#fff'); T(String(sim.score[0]), cx - 34 * s, y0 + 4 * s, s, '#fff', 'r'); T(String(sim.score[1]), cx + 34 * s, y0 + 4 * s, s, '#fff'); T((sim.poss === 1 ? '* ' : '') + sim.names[1], cx + bw + 26 * s, y0 + 4 * s, s, '#fff', 'r');
  T(ph === 'over' ? 'FINAL' : 'Q' + Math.min(4, sim.q) + ' ' + mm + ':' + ss, cx, y0 + 4 * s, s, '#ffe2a0', 'c');
  if (ph !== 'over') T(sim.downText + '   ' + sim.yard, cx, y0 + bh + 4 * s, s, '#ffe2a0', 'c');
  if (bn) { const u = easeOut(Math.min(1, bn.t / .3)), o = Math.min(1, (bn.dur - bn.t) / .3), k2 = s * 3, w = PX.measure(bn.text) * k2 + 30 * s, bx = cx - w / 2 + (1 - u) * W * .5, by = H * .3; box(bx, by, w, 18 * k2 / 3 + 10 * s, TEAMS[bn.team].css, .9 * o); PX.text(c, bn.text, bx + w / 2, by + 6 * s, k2, '#fff', { align: 'c', shadow: '#05060a', alpha: o }); }
  T('TO ' + sim.to[0], cx - bw - 26 * s, y0 + bh + 4 * s, s, '#a79e8a'); T('TO ' + sim.to[1], cx + bw + 26 * s, y0 + bh + 4 * s, s, '#a79e8a', 'r');
  btn('menu', G.menu ? 'BACK' : 'MENU', W - 50 * s, y0, 44 * s, 13 * s, G.menu);
  if (G.menu) { const mw = 300 * s, mh = 172 * s, mx = cx - mw / 2, my = H / 2 - mh / 2, row = (i, label, opts, cur, id) => { const y = my + 22 * s + i * 20 * s; T(label, mx + 10 * s, y + 4 * s, s, '#a79e8a'); const w = (mw - 90 * s) / opts.length; opts.forEach(([n, v], j) => btn(id + ':' + v, n, mx + 80 * s + j * w, y, w - 3 * s, 14 * s, v === cur)); };
    box(mx, my, mw, mh, '#0c0f18', .94); T('EMBER BOWL', cx, my + 7 * s, s, '#ffe2a0', 'c');
    row(0, 'LEVEL', FB.LEVELS.map((l, i) => [l.name, i]), G.opt.lvl, 'lvl'); row(1, 'GAME', [['FULL GAME', 'game'], ['2 MIN DRILL', 'drill'], ['PRACTICE', 'practice']], G.opt.mode, 'mode'); row(2, 'QUARTERS', [['1 MIN', 60], ['3 MIN', 180], ['5 MIN', 300]], G.opt.qlen, 'qlen'); row(3, 'NIGHT', NIGHTS.map((n, i) => [n[0], i]), G.night, 'night'); row(5, 'VIEW', [['TABLE', 'table'], ['GIANT', 'giant'], [XR.on ? 'ON THE GRASS' : 'UP CLOSE', 'field']], XR.on ? XR.view : G.zoom > 3 ? 'field' : G.zoom > 1.5 ? 'giant' : 'table', 'view'); row(4, 'SOUND', [[G.quiet ? 'OFF' : 'ON', 'x']], 'x', 'vol');
    btn('new', 'NEW GAME', cx - 104 * s, my + mh - 24 * s, 100 * s, 16 * s, true); btn('menu', 'BACK TO THE GAME', cx + 4 * s, my + mh - 24 * s, 100 * s, 16 * s, false); return; }
  const bot = H - 8 * s;
  if (ph === 'call') { const cats = tabFix(), L = playList(), pages = Math.ceil(L.length / 6), pg = G.page % pages, pw = 104 * s, phh = 16 * s, gap = 4 * s, x0 = cx - (pw * 3 + gap * 2) / 2, yy = bot - phh * 2 - gap - 20 * s;
    T(off ? 'OFFENSE: CHOOSE A PLAY' : 'DEFENSE: CHOOSE A PLAY', x0, yy - 2 * s, s, '#a79e8a'); cats.forEach((n, i) => btn('tab:' + n, n, x0 + pw * 3 + gap * 2 - (cats.length - i) * 44 * s, yy - 6 * s, 42 * s, 13 * s, n === G.tab));
    L.slice(pg * 6, pg * 6 + 6).forEach(([p, i], k) => { const x = x0 + (k % 3) * (pw + gap), y = yy + 10 * s + Math.floor(k / 3) * (phh + gap), tip = sim.tip && sim.tip[G.user] === i; btn('play:' + i, (k + 1) + ' ' + p.name, x, y, pw, phh, false); if (tip) T('*', x + pw - 7 * s, y + 4 * s, s, '#ffd24a'); });
    if (pages > 1) btn('more', 'MORE ' + (pg + 1) + '/' + pages, x0 + pw * 3 + gap * 2 - 60 * s, bot - 12 * s, 60 * s, 12 * s, false); T("* COACH'S PICK   TAB: KIND   1-6: CALL IT", x0, bot - 9 * s, s, '#a79e8a'); }
  else if (ph === 'over') { const y = H * .3, bx = sim.box || []; box(cx - 130 * s, y - 6 * s, 260 * s, 112 * s, '#0c0f18', .92); T(sim.msg || 'FINAL', cx, y, s * 2, '#ffe2a0', 'c');
    [['', sim.names[0], sim.names[1]], ['PASSING', ...bx.map(b => b.comp + '/' + b.att + '  ' + Math.round(b.pass) + ' YD')], ['RUSHING', ...bx.map(b => b.runs + '  ' + Math.round(b.rush) + ' YD')], ['TOUCHDOWNS', ...bx.map(b => String(b.td || 0))], ['TURNOVERS', ...bx.map(b => String((b.int || 0) + (b.fum || 0)))]].forEach((r, i) => { T(r[0], cx - 120 * s, y + 24 * s + i * 11 * s, s, '#a79e8a'); T(r[1] || '', cx + 20 * s, y + 24 * s + i * 11 * s, s, i ? '#fff' : TEAMS[0].css, 'r'); T(r[2] || '', cx + 120 * s, y + 24 * s + i * 11 * s, s, i ? '#fff' : TEAMS[1].css, 'r'); });
    btn('again', 'PLAY AGAIN', cx - 50 * s, y + 84 * s, 100 * s, 16 * s, true); }
  else { const me = sim.ctl >= 0 ? sim.P[sim.ctl] : null, xr = XR.on; let h = '';
    if (ph === 'pre') { T(sim.isKO ? 'KICKOFF' : off ? sim.play.name : sim.dplay.name, cx, bot - 22 * s, s * 2, '#fff', 'c'); h = xr ? (off ? 'A SNAP   B OTHER PLAY' : 'B SWITCH PLAYER   LEFT STICK MOVE') : off ? 'SPACE SNAP   E OTHER PLAY' : 'E SWITCH PLAYER   WASD MOVE'; if (off && !sim.isKO) btn('snap', 'SNAP', cx - 30 * s, bot - 40 * s, 60 * s, 14 * s, true); }
    else if (ph === 'dead') { T(sim.msg, cx, bot - 22 * s, s * 2, '#fff', 'c'); h = xr ? 'A NEXT PLAY' : 'SPACE NEXT PLAY'; if (sim.to[G.user] > 0 && sim.lastRun > 0) btn('timeout', 'TIMEOUT', cx + 90 * s, bot - 24 * s, 56 * s, 13 * s, false); }
    else if (me && me.id === sim.qb && sim.canThrow()) h = xr ? 'POINT AT A RECEIVER, TRIGGER: THROW (HOLD: BULLET)   B THROW AWAY' : 'CLICK NEAR A RECEIVER TO THROW (HOLD: BULLET)   E THROW AWAY   WASD MOVE';
    else if (me && me.id === sim.carrier) h = xr ? 'A JUKE  B SPIN  X DIVE  Y HURDLE' : 'WASD RUN  SHIFT SPRINT  SPACE JUKE  E SPIN  Q DIVE  R HURDLE  F STIFF ARM';
    else if (me) h = xr ? 'A DIVE TACKLE  X HIT  Y JUMP  B SWITCH' : 'WASD MOVE  SHIFT SPRINT  SPACE DIVE TACKLE  Q HIT  R JUMP  E SWITCH';
    T(h, cx, bot - 7 * s, s, '#a79e8a', 'c'); }
  if (G.paused) T('PAUSED (P)', cx, H * .5, s * 2, '#ffe2a0', 'c');
};
function wake() { if (snd) { snd.start(); snd.base = G.quiet ? 0 : .035; snd.crowd(snd.base); if (snd.ac) { G.quiet ? snd.ac.suspend() : snd.ac.resume(); } } }
