// EMBERFALL: the HUD in Cinderwatch's pixel font and the pointer (pick a unit, a marked tile, a facing, END TURN; drag, wheel and pinch move Cinderwatch's camera); it stands where Cinderwatch's own UI did, under the same name
const UI = (() => {
  const U = { ctx: null, s: 3, mx: -1, my: -1, inside: false, touch: false, ptrs: new Map(), gest: null, btns: [], press: null, msg: null, keys: new Set(), titleT: 0, manual: true, goldShown: 0, insetTop: 0, hot: null, panning: false, wake: null, tile: null };
  const COLR = { bg: 'rgba(9,11,17,0.86)', bg2: 'rgba(24,27,38,0.94)', bd: '#5d4c35', bdHi: '#e8b04a', tx: '#efe4cd', dim: '#a79e8a', amber: '#e8b04a', ember: '#ff8a3c', cold: '#8fc7ff', red: '#e5553c', dark: '#0b0d14', ok: '#9fd08a' };
  const NAMES = { '.': 'Open ground', d: 'Road', f: 'Cover' };
  const groundText = (l, up) => { const t = SK.G.TERRAIN[l], w = []; if (t.solid) w.push('no way through'); if (t.cost > 1) w.push(t.cost + ' to enter'); if (t.cover) w.push('arrows halved'); if (t.slip) w.push('block halved'); if (up > 0) w.push('high ground: +1 reach at those below'); return (NAMES[l] || t.name) + (w.length ? ': ' + w.join(', ') : ''); };
  const PAN = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], KeyA: [1, 0], KeyD: [-1, 0], KeyW: [0, 1], KeyS: [0, -1] };
  const _pv = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3(), _c = { c: 0, r: 0 };
  function proj(x, y, z) { if (XR.on) return { x: R.dw / 2, y: R.dh * .62 }; _pv.set(x, y, z).project(R.cam); return { x: (_pv.x * .5 + .5) * R.dw, y: (1 - (_pv.y * .5 + .5)) * R.dh }; }
  U.proj = proj; U.playerActive = () => true; U.closeMenu = () => {}; U.coinFrom = () => {}; U.sawMonster = () => {}; U.ping = () => {};
  U.banner = (text, dur, big) => { U.msg = { text, t: 0, dur, big }; };
  U.keepAwake = () => { try { if (navigator.wakeLock && !document.hidden && (!U.wake || U.wake.released)) navigator.wakeLock.request('screen').then(w => { U.wake = w; }, () => {}); } catch (e) {} };
  U.dropTouches = () => { U.ptrs.clear(); U.gest = null; U.press = null; if (U.touch) U.inside = false; };

  function plate(x, y, w, h, o = {}) {
    const c = U.ctx, s = U.s; x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    c.fillStyle = o.bd || COLR.bd; c.fillRect(x + s, y, w - 2 * s, h); c.fillRect(x, y + s, w, h - 2 * s);
    c.fillStyle = o.bg || COLR.bg; c.fillRect(x + 2 * s, y + s, w - 4 * s, h - 2 * s); c.fillRect(x + s, y + 2 * s, w - 2 * s, h - 4 * s);
  }
  function text(str, x, y, col, o) { return PX.text(U.ctx, str, x, y, U.s, col || COLR.tx, o); }
  const tw = str => PX.measure(str) * U.s;
  const wrap = (str, maxW) => { const out = []; let cur = ''; for (const wd of str.split(' ')) { const t = cur ? cur + ' ' + wd : wd; if (cur && tw(t) > maxW) { out.push(cur); cur = wd; } else cur = t; } if (cur) out.push(cur); return out; };
  function inRect(r, x, y, min = 0) { const m = min * (R.dpr || 1), mw = Math.max(0, m - r.w) / 2, mh = Math.max(0, m - r.h) / 2; return x >= r.x - mw && x <= r.x + r.w + mw && y >= r.y - mh && y <= r.y + r.h + mh; }
  function btnAt(x, y) { for (const b of U.btns) if (inRect(b, x, y, U.touch ? 44 : 0)) return b; return null; }
  function audioGesture() { if (!AU.ready) AU.unlock(); }
  function setMute(b) { AU.setMuted(b); try { localStorage.setItem('emberfall.muted', b ? '1' : '0'); } catch (e) {} }

  function pick(mx, my) {
    const g = EM.grid, s = EM.s; if (!g || !s || G.phase !== 'play') return null;
    if (XR.on) { if (!XR.ray.has || XR.ray.d.y > -.02) return null; _o.copy(XR.ray.o); _d.copy(XR.ray.d); } else { _o.set(mx / R.dw * 2 - 1, 1 - my / R.dh * 2, -1).unproject(R.cam); R.cam.getWorldDirection(_d); }
    let best = null, bt = 1e9;
    for (let r = 0; r < GR; r++) for (let c = 0; c < GC; c++) {
      const y = g.y[r * GC + c], u = SK.G.unitAt(s, c, r);
      for (let h = 0; h <= (u ? 1.1 : 0); h += .55) {
        const t = (y + h - _o.y) / _d.y; if (t < 0 || t >= bt) continue;
        emCell(g, _o.x + _d.x * t, _o.z + _d.z * t, _c); const lim = h ? .3 : .5;
        if (Math.abs(_c.c - c) < lim && Math.abs(_c.r - r) < lim) { bt = t; best = { c, r }; }
      }
    }
    return best;
  }
  function onTap(x, y, held) {
    const b = held && inRect(held, x, y, U.touch ? 44 : 8) ? held : btnAt(x, y); if (b) { b.fn(); return; }
    const t = pick(x, y); if (t) emClick(t.c, t.r); else emClick(-1, -1);
  }

  function init() {
    const cv = document.getElementById('hud'); U.ctx = cv.getContext('2d'); U.ctx.imageSmoothingEnabled = false;
    U.touch = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
    try { if (localStorage.getItem('emberfall.muted') === '1') AU.muted = true; } catch (e) {}
    const D = () => R.dpr || 1, pos = e => [e.clientX * D(), e.clientY * D()];
    window.addEventListener('pointerdown', e => {
      const [x, y] = pos(e); U.touch = e.pointerType !== 'mouse'; U.mx = x; U.my = y; U.inside = true; U.ptrs.set(e.pointerId, { x, y, x0: x, y0: y }); audioGesture(); CAM.za = null;
      if (U.ptrs.size === 1) { const b = btnAt(x, y); U.gest = { mode: 'tap', hud: !!b, btn: b }; U.press = b ? b.id : null; }
      else if (U.ptrs.size === 2) { const [a, b] = [...U.ptrs.values()]; U.gest = { mode: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; U.press = null; }
      e.preventDefault();
    }, { passive: false });
    window.addEventListener('pointermove', e => {
      const [x, y] = pos(e), p = U.ptrs.get(e.pointerId);
      if (e.pointerType === 'mouse' || p) { U.mx = x; U.my = y; U.inside = true; }
      if (!p) return;
      const g = U.gest;
      if (g && g.mode === 'pinch' && U.ptrs.size >= 2) { p.x = x; p.y = y; const [a, b] = [...U.ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2; camPan(cx - g.cx, cy - g.cy); camZoomAt(d / g.d, cx, cy); g.d = d; g.cx = cx; g.cy = cy; return; }
      if (g && g.mode === 'tap' && !g.hud && Math.hypot(x - p.x0, y - p.y0) > (U.touch ? 10 : 6) * D()) { g.mode = 'pan'; U.press = null; }
      if (g && g.mode === 'pan') camPan(x - p.x, y - p.y);
      p.x = x; p.y = y;
    });
    const up = e => {
      const p = U.ptrs.get(e.pointerId); if (!p) return; U.ptrs.delete(e.pointerId); audioGesture(); U.keepAwake();
      const g = U.gest;
      if (U.ptrs.size === 0) { if (g && g.mode === 'tap' && e.type === 'pointerup') onTap(p.x, p.y, g.btn); U.gest = null; U.press = null; if (U.touch) U.inside = false; }
      else if (g && g.mode === 'pinch') U.gest = { mode: 'pan' };
    };
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    document.addEventListener('mouseleave', () => { if (!U.ptrs.size) U.inside = false; });
    window.addEventListener('wheel', e => { const [x, y] = pos(e), d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY; camZoomTo(camZoomNow() * Math.exp(-clamp(d, -160, 160) * (e.ctrlKey ? .012 : .0024)), x, y, 16); e.preventDefault(); }, { passive: false });
    const stop = e => { if (e.cancelable) e.preventDefault(); };
    for (const ev of ['touchmove', 'touchcancel', 'dblclick', 'gesturestart', 'gesturechange', 'gestureend', 'touchstart']) document.addEventListener(ev, stop, { passive: false });
    document.addEventListener('touchend', e => { audioGesture(); stop(e); if (!e.touches.length && U.ptrs.size) setTimeout(() => { if (U.ptrs.size) U.dropTouches(); }, 80); }, { passive: false });
    window.addEventListener('keyup', e => { U.keys.delete(e.code); });
    window.addEventListener('blur', () => U.keys.clear());
    window.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('keydown', e => {
      if (PAN[e.code] && !e.ctrlKey && !e.metaKey && !e.altKey) { U.keys.add(e.code); e.preventDefault(); }
      if (e.repeat) return; audioGesture(); U.keepAwake(); U.touch = false;
      const k = e.key;
      if (k === ' ' || k === 'Enter') { if (EM.over) emAgain(); else emEnd(); e.preventDefault(); }
      else if (k === 'Escape') { if (!(EM.s && EM.s.active)) { EM.sel = null; emMarks(); } }
      else if (k === '0' || k === 'f' || k === 'F' || k === 'Home') camReset();
      else if (k === 'm' || k === 'M') setMute(!AU.muted);
      else if (k === '+' || k === '=') camZoomBy(1.4);
      else if (k === '-' || k === '_') camZoomBy(1 / 1.4);
    });
  }

  function update(dt) {
    U.titleT += dt;
    const dpr = R.dpr || 1; let sc = Math.max(2, Math.round(clamp(Math.min(R.cssH / 430, R.cssW / 225), 1.6, 4) * dpr));
    while (sc > Math.max(2, Math.ceil(1.3 * dpr)) && 150 * sc + R.safe[0] + R.safe[2] > R.dw) sc--;
    U.s = sc; U.panning = !!(U.gest && U.gest.mode === 'pan');
    if (U.keys.size) { let kx = 0, ky = 0; for (const k of U.keys) { kx += PAN[k][0]; ky += PAN[k][1]; } if (kx || ky) { CAM.za = null; camPan(kx * R.dh * .9 * dt, ky * R.dh * .9 * dt); } }
    U.tile = EM.hover = (XR.on || (U.inside && !U.touch)) && !U.hot && !U.panning ? pick(U.mx, U.my) : null;
    R.canvas.style.cursor = U.panning ? 'grabbing' : U.hot || (U.tile && EM.s && (SK.G.unitAt(EM.s, U.tile.c, U.tile.r) || EM.moves.some(p => p.x === U.tile.c && p.y === U.tile.r))) ? 'pointer' : 'default';
  }

  function draw() {
    const c = U.ctx, s = U.s, W = R.dw, H = R.dh, pad = 5 * s, LH = PX.LINE * s, st = EM.s, GM = SK.G, g3 = 3 * s;
    c.clearRect(0, 0, W, H); U.btns.length = 0; let hot = null;
    const pix = Math.max(1, Math.round(R.dh / R.ih));
    for (const b of XR.on ? [] : G.hbars) {
      const p = proj(b.x, b.y, b.z), w = 5 * s, h = Math.max(pix, Math.round(s * .67)), x = Math.round(p.x - w / 2), y = Math.round(p.y);
      if (x < -w || x > W || y < 0 || y > H) continue;
      c.globalAlpha = b.f >= .999 ? .55 : .95; c.fillStyle = COLR.dark; c.fillRect(x - pix, y - pix, w + 2 * pix, h + 2 * pix);
      c.fillStyle = b.man ? '#7fb6ea' : (b.f > .5 ? '#d9a13c' : b.f > .25 ? '#e0762c' : '#e04a32'); c.fillRect(x, y, Math.max(pix, Math.round(w * b.f)), h); c.globalAlpha = 1;
    }
    if (!XR.on) for (const f of EM.floats) { const a = G.t - f.t0, p = proj(f.x, f.y + a * .8, f.z); text(f.text, p.x, p.y, f.col, { align: 'c', outline: COLR.dark, alpha: sat((1.2 - a) * 3) }); }
    const [iL, iT, iR, iB] = R.safe, Wr = W - iR, Hb = H - iB, mouse = U.inside && !U.touch && !U.panning;
    const over = (x, y, w, h) => mouse && U.mx >= x && U.mx <= x + w && U.my >= y && U.my <= y + h;
    const button = (id, x, y, w, h, fn, on, off) => { const ov = !off && over(x, y, w, h), down = !off && U.press === id; if (!off) U.btns.push({ id, x, y, w, h, fn }); if (ov) hot = id; plate(x, y + (down ? s : 0), w, h, ov || down ? { bd: COLR.bdHi, bg: COLR.bg2 } : on ? { bd: '#8a6a3a' } : off ? { bd: '#3a342c' } : {}); return down ? s : 0; };

    let mine = 0, foes = 0; for (const e of EM.ents.values()) if (e.owner === 0) mine++; else foes++;
    const play = !!st && G.phase === 'play', myTurn = play && EM.turn === 0 && !EM.over;
    const wn = 'Wave ' + EM.wave, sub = !play ? (G.phase === 'crumble' ? 'The land falls' : 'A new land rises') : EM.over ? 'Overrun' : EM.auto ? 'The computer plays both' : myTurn ? 'Your turn' : 'The horde moves';
    const bw = PX.iconSize('banner')[0] * s, hw = PX.iconSize('helm')[0] * s, sw = PX.iconSize('skull')[0] * s, cnt = bw + g3 + tw(wn) + 8 * s + hw + 2 * s + tw('' + mine) + 6 * s + sw + 2 * s + tw('' + foes);
    const x0 = 5 * s + iL, y0 = 5 * s + iT + U.insetTop, wT = Math.max(cnt, tw(sub)) + pad * 2, hT = LH * 2 + pad * 2 + s;
    plate(x0, y0, wT, hT, myTurn ? { bd: '#8a6a3a' } : {});
    let x = x0 + pad; PX.icon(c, 'banner', x, y0 + pad - s, s); x += bw + g3; text(wn, x, y0 + pad, COLR.amber); x += tw(wn) + 8 * s;
    PX.icon(c, 'helm', x, y0 + pad - s, s); x += hw + 2 * s; text('' + mine, x, y0 + pad, '#9fc8f0'); x += tw('' + mine) + 6 * s;
    PX.icon(c, 'skull', x, y0 + pad - s, s); x += sw + 2 * s; text('' + foes, x, y0 + pad, COLR.tx);
    text(sub, x0 + pad, y0 + pad + LH + s, myTurn ? COLR.tx : EM.over ? COLR.red : COLR.dim);

    const land = G.B ? G.B.bio.name : '', zb = LH + pad * 2 - s, snd = AU.ready && !AU.muted ? 'sound' : 'mute', [siw, sih] = PX.iconSize(snd);
    let xr = Wr - 5 * s - zb; const dyS = button('sound', xr, y0, zb, zb, () => { if (AU.ready) setMute(!AU.muted); }, !AU.ready); PX.icon(c, snd, xr + Math.round((zb - siw * s) / 2), y0 + dyS + Math.round((zb - sih * s) / 2), s, AU.ready ? 1 : .7);
    const wL = tw(land) + pad * 2; if (xr - g3 - wL > x0 + wT + g3) { plate(xr - g3 - wL, y0, wL, zb); text(land, xr - g3 - wL + pad, y0 + pad - s, COLR.dim); }

    const hB = LH + pad * 2 + 2 * s, wE = tw('END TURN') + pad * 4, xE = Wr - 5 * s - wE, yE = Hb - 5 * s - hB, canEnd = play && emMine(); let xHint = Wr;
    if (play && !EM.over && !EM.auto) {
      const dy = button('end', xE, yE, wE, hB, () => emEnd(), canEnd, !canEnd); text(myTurn ? 'END TURN' : 'WAIT', xE + wE / 2, yE + dy + Math.round((hB - LH) / 2) + s, canEnd ? '#ffe2a0' : COLR.dim, { align: 'c' });
      const u = EM.sel != null ? GM.unitById(st, EM.sel) : null, turnable = canEnd && u && u.owner === 0 && (st.active ? st.active.id === u.id : GM.canUse(st, 0, u));
      if (turnable) {
        const fb = 13 * s, gx = xE + wE - fb * 2 - g3, gy = yE - g3 - fb * 2 - g3, g = EM.grid, cy = Math.cos(CAM.yaw), sy = Math.sin(CAM.yaw);
        xHint = gx - g3; if (R.cssW >= 760) { xHint -= tw('Face and end') + g3; text('Face and end', xHint, gy + fb - Math.round(LH / 2) + g3, COLR.dim); }
        for (const f of ['N', 'E', 'S', 'W']) {
          const d = GM.DIRS[f], wx = d[0] * g.Cv[0] + d[1] * g.Rv[0], wz = d[0] * g.Cv[1] + d[1] * g.Rv[1], right = wx * cy - wz * sy > 0, upw = wx * sy + wz * cy < 0;
          const bx = gx + (right ? fb + g3 : 0), by = gy + (upw ? 0 : fb + g3), dyb = button('face' + f, bx, by, fb, fb, () => emEnd(f), u.facing === f), m = 3 * s, x1 = bx + m, x2 = bx + fb - m, y1 = by + m + dyb, y2 = by + fb - m + dyb;
          c.fillStyle = u.facing === f ? COLR.amber : COLR.tx; c.beginPath();
          const px = right ? x2 : x1, py = upw ? y1 : y2; c.moveTo(px, py); c.lineTo(right ? x1 : x2, py); c.lineTo(px, upw ? y2 : y1); c.closePath(); c.fill();
        }
      }
    }

    const sel = play && EM.sel != null ? GM.unitById(st, EM.sel) : null, hov = play && U.tile ? GM.unitAt(st, U.tile.c, U.tile.r) : null, u = hov || sel;
    let yUp = Hb - 5 * s;
    if (u && !EM.over) {
      const t = GM.stats(u), maxW = Math.min(xE - g3 - x0, 62 * 6 * s) - pad * 2, foe = u.owner === 1;
      const reach = t.kind === 'heal' ? 'Heals ' + t.pow : t.kind === 'snare' ? 'Snares' : 'Power ' + t.pow;
      const l1 = 'Move ' + t.move + ' · ' + reach + ' · Reach ' + (t.min === t.max ? t.max : t.min + '-' + t.max) + ' · Armor ' + t.armor + ' · Block ' + t.block;
      const state = u.snare > 0 ? 'Snared for ' + u.snare + (u.snare > 1 ? ' turns' : ' turn') : u.rec > 0 ? 'Resting for ' + u.rec + (u.rec > 1 ? ' turns' : ' turn') : st.active && st.active.id === u.id ? (st.active.acted ? 'Has acted' : 'Has moved') + ': end the turn when ready' : foe ? '' : 'Ready';
      const lines = wrap(l1, maxW).concat(R.cssH < 520 ? [] : wrap(t.info || '', maxW)); if (state) lines.push(state);
      const hp = u.hp + '/' + t.hp; let w = tw(t.name) + 10 * s + tw(hp); for (const l of lines) w = Math.max(w, tw(l)); w += pad * 2;
      const h = LH * (lines.length + 1) + pad * 2, y = yUp - h; plate(x0, y, w, h, foe ? { bd: '#7a3a2a' } : { bd: '#8a6a3a' });
      text(t.name, x0 + pad, y + pad - s, foe ? COLR.ember : COLR.amber); text(hp, x0 + w - pad, y + pad - s, u.hp / t.hp > .5 ? COLR.ok : u.hp / t.hp > .25 ? COLR.ember : COLR.red, { align: 'r' });
      lines.forEach((l, k) => text(l, x0 + pad, y + pad - s + (k + 1) * LH, state && k === lines.length - 1 ? (u.rec > 0 || u.snare > 0 ? COLR.cold : COLR.ok) : k === 0 ? COLR.tx : COLR.dim));
      yUp = y - g3;
    }
    if (play && !EM.over && !EM.auto) {
      const usable = myTurn && st.units.some(q => GM.canUse(st, 0, q));
      const hint = !myTurn ? '' : U.tile && !hov ? groundText(EM.grid.tiles[U.tile.r][U.tile.c], +EM.grid.high[U.tile.r][U.tile.c] - Math.min(...EM.grid.high.slice(GR - 3).join('').split('').map(Number))) : sel && sel.owner === 0 && (EM.moves.length || EM.acts.length) ? 'Blue: move there · Red: strike · Green: heal' : !usable ? 'All of yours are resting: end the turn' : !sel ? (U.touch ? 'Tap one of yours' : 'Click one of yours') : '';
      if (hint && x0 + tw(hint) + pad * 2 < (yUp > yE - g3 ? xE : xHint) - g3) { const w = tw(hint) + pad * 2, h = LH + pad * 2 - s; plate(x0, yUp - h, w, h); text(hint, x0 + pad, yUp - h + pad - s, COLR.dim); }
    }

    if (EM.boon && play && !EM.over) {
      const t1 = 'WAVE ' + (EM.wave - 1) + ' HELD', t2 = 'Choose one', rows = EM.boon.map(o => [o.b.name, o.b.text(o)]), bh = LH * 2 + pad * 2 + s;
      const w = Math.max(PX.measure(t1) * (s + 1), ...rows.map(r => Math.max(tw(r[0]), tw(r[1])) + pad * 4)) + pad * 4, h = PX.LINE * (s + 1) + LH + (bh + 2 * s) * rows.length + pad * 3, px = Math.round(W / 2 - w / 2), py = Math.round(H * .22);
      plate(px, py, w, h, { bd: COLR.ember }); PX.text(c, t1, W / 2, py + pad, s + 1, '#ffd9a8', { align: 'c' }); text(t2, W / 2, py + pad + PX.LINE * (s + 1) + s, COLR.dim, { align: 'c' });
      rows.forEach((r, i) => { const bx = px + pad * 2, bw2 = w - pad * 4, by = py + pad * 2 + PX.LINE * (s + 1) + LH + i * (bh + 2 * s), dy = button('boon' + i, bx, by, bw2, bh, () => emTake(i), true);
        text(r[0], W / 2, by + dy + pad, '#ffe2a0', { align: 'c' }); text(r[1], W / 2, by + dy + pad + LH, COLR.tx, { align: 'c' }); });
    }
    if (EM.over && play) {
      const k = s + 1, t1 = 'OVERRUN IN WAVE ' + EM.over.wave, t2 = EM.over.held === 1 ? 'You held one wave' : 'You held ' + EM.over.held + ' waves', t3 = (EM.best > 0 ? 'Best here: wave ' + EM.best + ' · ' : '') + 'Next: ' + EM_LEVELS[(EM.level + 1) % EM_LEVELS.length].name, bl = 'PLAY AGAIN';
      const w = Math.max(PX.measure(t1) * k, tw(t2), tw(t3), tw(bl) + pad * 4) + pad * 4, bh = LH + pad * 2 + 2 * s, h = PX.LINE * k + LH * (t3 ? 2 : 1) + bh + pad * 3 + 4 * s, px = Math.round(W / 2 - w / 2), py = Math.round(H * .3);
      plate(px, py, w, h, { bd: COLR.ember }); PX.text(c, t1, W / 2, py + pad, k, '#ffd9a8', { align: 'c' });
      text(t2, W / 2, py + pad + PX.LINE * k + s, COLR.tx, { align: 'c' }); if (t3) text(t3, W / 2, py + pad + PX.LINE * k + s + LH, COLR.dim, { align: 'c' });
      const bw2 = tw(bl) + pad * 4, bx = Math.round(W / 2 - bw2 / 2), by = py + h - pad - bh, dy = button('again', bx, by, bw2, bh, () => { emAgain(); sfx('uiClick', CAM.x, CAM.z, .8); }, true);
      text(bl, W / 2, by + dy + Math.round((bh - LH) / 2) + s, '#ffe2a0', { align: 'c' });
    }
    if (U.msg) {
      const m = U.msg; m.t += R.frameDt; const a = sat(Math.min(m.t * 3, (m.dur - m.t) * 2));
      if (m.t >= m.dur) U.msg = null; else { let sc = s + (m.big ? 2 : 1); while (sc > 2 && PX.measure(m.text) * sc + pad * 4 > Wr - iL - 6 * s) sc--; const w = PX.measure(m.text) * sc + pad * 4, h = PX.LINE * sc + pad * 2; c.globalAlpha = a; const yb = Math.max(Math.round(H * .16), y0 + hT + 4 * s); plate(Math.round(W / 2 - w / 2), yb, w, h, { bd: m.big ? COLR.ember : COLR.bdHi }); PX.text(c, m.text, W / 2, yb + pad, sc, m.big ? '#ffd9a8' : COLR.tx, { align: 'c' }); c.globalAlpha = 1; }
    }
    if (U.titleT < 7 && play && !EM.over && !EM.boon) {
      const a = sat(Math.min((U.titleT - .4) * 1.5, (6.6 - U.titleT) * 1.2));
      if (a > 0) {
        const lv = G.B.level, t2 = wrap(lv.line, Math.min(W - pad * 8, 64 * 6 * s)).concat(['Emberfall · ' + (EM.level + 1) + ' of ' + EM_LEVELS.length]), t1 = lv.name; let sc = s * 2; while (sc > s && PX.measure(t1) * sc + pad * 6 > W) sc--;
        let w = PX.measure(t1) * sc; for (const l of t2) w = Math.max(w, tw(l)); w += pad * 4; const h = PX.LINE * sc + LH * t2.length + pad * 2 + 2 * s, yy = Math.round(H * .2);
        c.globalAlpha = a; plate(Math.round(W / 2 - w / 2), yy, w, h); PX.text(c, t1, W / 2, yy + pad, sc, '#ffd9a8', { align: 'c' }); t2.forEach((l, k) => text(l, W / 2, yy + pad + PX.LINE * sc + s + k * LH, k < t2.length - 1 ? COLR.tx : COLR.dim, { align: 'c' })); c.globalAlpha = 1;
      }
    }
    if (HASH.fps) text(R.fpsText || '', x0, y0 + hT + g3, COLR.ok, { outline: COLR.dark });
    if (hot !== U.hot && hot) sfx('uiHover', CAM.x, CAM.z, .5);
    U.hot = hot;
  }
  U.tap = (x, y) => { audioGesture(); onTap(x, y); }; U.over = (x, y) => !!btnAt(x, y); U.callWave = () => emEnd(); U.pick = pick;
  U.init = init; U.update = update; U.draw = draw;
  return U;
})();
