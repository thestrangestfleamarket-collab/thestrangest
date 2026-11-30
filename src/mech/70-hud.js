// CINDERSTRIDE: the instruments, drawn on the 2D canvas over the picture in Cinderwatch's pixel letters (in a headset the same canvas is a board behind the table)
const HUD = (() => {
  const H = { ctx: null, hitT: 0, hits: [], place: '', placeT: 0, hint: 16, score: false };
  const hex = c => '#' + [0, 1, 2].map(i => Math.round(clamp(Math.sqrt(c[i] / 1.6), 0, 1) * 255).toString(16).padStart(2, '0')).join('');
  const _p = new THREE.Vector3();
  H.init = () => { H.ctx = document.getElementById('hud').getContext('2d'); };
  H.hitFrom = by => { const e = G.byId.get(by), me = G.me; if (!e || !me) return; H.hits.push({ a: Math.atan2(e.x - me.x, e.z - me.z), t: 1 }); if (H.hits.length > 6) H.hits.shift(); };
  H.proj = (x, y, z) => { _p.set(x, y, z).project(R.cam); return [(_p.x * .5 + .5) * R.dw, (.5 - _p.y * .5) * R.dh]; };
  function bar(g, x, y, w, h, f, col, back) { g.fillStyle = '#05070c'; g.fillRect(x - 2, y - 2, w + 4, h + 4); g.fillStyle = back || '#1b2030'; g.fillRect(x, y, w, h); g.fillStyle = col; g.fillRect(x, y, Math.round(w * sat(f)), h); }
  const secCol = f => f <= 0 ? '#20222a' : f > .66 ? '#6fd08a' : f > .33 ? '#e8b04a' : '#e2452f';
  // the armour diagram: core, the two arms, the legs
  function doll(g, x, y, u, e) {
    const f = i => e.secM[i] > 0 ? e.sec[i] / e.secM[i] : 0; g.fillStyle = '#05070c'; g.fillRect(x - 2, y - 2, 30 * u + 4, 30 * u + 4);
    g.fillStyle = secCol(f(0)); g.fillRect(x + 9 * u, y + 2 * u, 12 * u, 14 * u); g.fillStyle = secCol(f(2)); g.fillRect(x + 1 * u, y + 4 * u, 6 * u, 13 * u); g.fillStyle = secCol(f(1)); g.fillRect(x + 23 * u, y + 4 * u, 6 * u, 13 * u);
    g.fillStyle = secCol(f(3)); g.fillRect(x + 9 * u, y + 18 * u, 5 * u, 11 * u); g.fillRect(x + 16 * u, y + 18 * u, 5 * u, 11 * u);
  }
  H.draw = dt => {
    const g = H.ctx, W = R.dw, Hh = R.dh, u = Math.max(1, Math.round(Math.min(W / 640, Hh / 360))), s = u, s2 = u * 2, me = G.me, sh = { shadow: '#05070c' };
    g.clearRect(0, 0, W, Hh); if (!G.started) return;
    if (XR.on) { g.fillStyle = 'rgba(6,8,14,.72)'; g.fillRect(0, 0, W, Hh); }
    const pad = 10 * u, sa = R.safe || [0, 0, 0, 0];
    H.hint = Math.max(0, H.hint - dt); H.placeT = Math.max(0, H.placeT - dt);
    if (me) {
      const x = pad + sa[0], bw = 96 * u, nw = me.wp.length, mh = maxHp(me); let y = Hh - pad - sa[3] - (54 + nw * 9) * u;
      PX.text(g, me.C.name + '  ' + me.name, x, y, s, hex(me.tint), sh); y += 11 * u;
      doll(g, x, y, u, me); const bx = x + 36 * u, tx2 = bx + bw + 5 * u;
      bar(g, bx, y, bw, 5 * u, me.hp / mh, me.hp < mh * .3 ? '#e2452f' : '#e8b04a'); PX.text(g, 'ARMOUR ' + Math.max(0, Math.ceil(me.hp)), tx2, y - u, s, '#ffe2a0', sh);
      bar(g, bx, y + 9 * u, bw, 5 * u, me.heat / 100, me.shut > 0 || me.heat >= 100 ? '#ff5a3a' : me.heat > 75 ? '#ff8a3a' : '#5fb8ff');
      PX.text(g, me.shut > 0 ? 'SHUTDOWN' : (me.ovr ? 'HEAT OVERRIDE' : 'HEAT') + '   COOLANT ' + me.cool, tx2, y + 8 * u, s, me.shut > 0 ? '#ff5a3a' : me.ovr ? '#ffb040' : '#9fb4d0', sh);
      bar(g, bx, y + 18 * u, bw, 5 * u, me.fuel, me.sec[3] > 0 ? '#7fe0c0' : '#444a58'); PX.text(g, me.in.pilot ? 'JETS   THROTTLE ' + Math.round(me.in.thr * 100) : 'JETS', tx2, y + 17 * u, s, '#9fb4d0', sh);
      if (me.spM) { bar(g, bx, y + 27 * u, bw, 4 * u, me.sp / me.spM, '#58c8ff'); PX.text(g, 'SHIELD ' + Math.ceil(me.sp), tx2, y + 25 * u, s, '#8fd0ff', sh); }
      else if (EQP[me.eqp] && me.eqp !== 'none') PX.text(g, EQP[me.eqp].name, bx, y + 25 * u, s, '#8fd0ff', sh);
      y += 37 * u;
      for (const w of me.wp) {
        const D = WPN[w.k], lost = w.slot < 2 && me.sec[w.slot + 1] <= 0, jam = w.jam > 0, col = lost ? '#5a5f6a' : jam ? '#ff5a3a' : w.grp === 1 ? '#ffe2a0' : '#ff9a5a';
        PX.text(g, String(w.grp), x, y, s, col, sh); bar(g, x + 8 * u, y + u, 26 * u, 4 * u, lost ? 0 : 1 - Math.max(0, w.cd) / D.cd, col);
        if (D.bh && !lost) { g.fillStyle = w.bh > .75 ? '#ff5a3a' : '#c07a30'; g.fillRect(x + 8 * u, y + 5 * u, Math.round(26 * u * sat(jam ? 1 : w.bh)), u); }
        PX.text(g, D.name + (lost ? '  LOST' : jam ? '  OVERHEATED' : D.homing ? (me.lockT >= 1 ? '  LOCKED' : me.lockId ? '  LOCKING' : '') : ''), x + 38 * u, y, s, col, sh); y += 9 * u;
      }
      if (me.boost > 0) PX.text(g, 'OVERCHARGE ' + Math.ceil(me.boost), x + 150 * u, Hh - pad - sa[3] - 8 * u, s, '#ffb040', sh);
      if (me.chain) PX.text(g, 'CHAIN FIRE', x + 150 * u, Hh - pad - sa[3] - 17 * u, s, '#9fb4d0', sh);
      if (!me.alive && !G.over) PX.text(g, 'REDEPLOYING IN ' + Math.max(1, Math.ceil(me.dead)), W / 2, Hh * .58, s2, '#ffe2a0', { align: 'c', shadow: '#05070c' });
      if (G.warn > .1 && me.alive) PX.text(g, 'MISSILE INCOMING', W / 2, Hh * .2, s2, '#ff4a30', { align: 'c', outline: '#05070c', alpha: .5 + .5 * Math.sin(G.t * 18) });
      if (H.hitT > 0 && !XR.on && !UIN.touch) { H.hitT -= dt; const cx = UIN.mx * (R.dpr || 1), cy = UIN.my * (R.dpr || 1); g.strokeStyle = '#ffffff'; g.lineWidth = 2 * u; g.globalAlpha = sat(H.hitT * 8); g.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(cx + a * 5 * u, cy + b * 5 * u); g.lineTo(cx + a * 11 * u, cy + b * 11 * u); } g.stroke(); g.globalAlpha = 1; }
      // where the enemies you cannot see are: a mark at the screen's edge toward each of the nearest
      if (!XR.on && me.alive) { const sy = Math.sin(CAM.yaw), cy = Math.cos(CAM.yaw), far = G.ents.filter(e => e.alive && !e.seen && e.kind === 'mech' && foes(me, e) && dist2(e.x, e.z, me.x, me.z) < (e.eqp === 'ecm' ? 45 * 45 : 120 * 120)).sort((a, b) => dist2(a.x, a.z, me.x, me.z) - dist2(b.x, b.z, me.x, me.z)).slice(0, 3);
        for (const e of far) { const dx = e.x - me.x, dz = e.z - me.z, rx = dx * cy - dz * sy, ry = dx * sy + dz * cy, l = Math.hypot(rx, ry) || 1, k = Math.min((W / 2 - 26 * u) / Math.abs(rx / l || 1e-6), (Hh / 2 - 26 * u) / Math.abs(ry / l || 1e-6)), px = W / 2 + rx / l * k, py = Hh / 2 + ry / l * k; g.fillStyle = '#05070c'; g.fillRect(px - 4 * u, py - 4 * u, 8 * u, 8 * u); g.fillStyle = hex(e.tint); g.fillRect(px - 3 * u, py - 3 * u, 6 * u, 6 * u); PX.text(g, Math.round(l * 5) + ' M', px, py + 6 * u, s, '#c8c0b0', { align: 'c', shadow: '#05070c' }); } }
      for (const h of H.hits) { h.t -= dt * 1.4; if (h.t <= 0) continue; const a = h.a - CAM.yaw + PI, cx = W / 2 + Math.sin(a) * 70 * u * -1, cy = Hh / 2 + Math.cos(a) * 70 * u; g.globalAlpha = sat(h.t); g.fillStyle = '#ff4a30'; g.beginPath(); g.arc(cx, cy, 7 * u, 0, TAU); g.fill(); g.globalAlpha = 1; }
      // the machine you have targeted
      const T = G.byId.get(me.tgt || me.lockId);
      if (T && T.alive && me.alive) {
        const tx = W / 2 - 60 * u, ty = Hh - pad - sa[3] - 34 * u, d = Math.hypot(T.x - me.x, T.z - me.z);
        doll(g, tx, ty, u, T.kind === 'mech' ? T : { sec: [T.hp, T.hp, T.hp, T.hp], secM: [T.C.hp, T.C.hp, T.C.hp, T.C.hp] });
        PX.text(g, T.name, tx + 36 * u, ty, s, T.tint ? hex(T.tint) : '#ff5040', sh); PX.text(g, (T.kind === 'mech' ? T.C.wt + ' ' + T.C.name : T.kind === 'tank' ? 'TANK DRONE' : 'SENTRY GUN') + '  ' + Math.round(d * 5) + ' M', tx + 36 * u, ty + 9 * u, s, '#c8c0b0', sh);
        if (T.spM) bar(g, tx + 36 * u, ty + 20 * u, 60 * u, 2 * u, T.sp / T.spM, '#58c8ff');
        if (T.kind === 'mech' && T.eqp !== 'none' && EQP[T.eqp]) PX.text(g, EQP[T.eqp].name, tx + 36 * u, ty + 24 * u, s, '#8fd0ff', sh);
      }
    }
    // the count, the clock, the place
    const ord = G.ents.filter(e => e.kind === 'mech').sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
    { const x = W - pad - sa[2]; let y = pad + sa[1];
      const mm = Math.floor(Math.max(0, G.clock) / 60), ss = Math.floor(Math.max(0, G.clock) % 60), ck = mm + ':' + String(ss).padStart(2, '0');
      PX.text(g, G.mode === 'hold' ? 'HOLDOUT  WAVE ' + G.wave + '  LIVES ' + Math.max(0, G.lives) : G.mode === 'team' ? 'TEAMS TO ' + G.limit * 2 + '   ' + ck : 'FIRST TO ' + G.limit + '   ' + ck, x, y, s, '#a79e8a', { align: 'r', shadow: '#05070c' }); y += 11 * u;
      if (G.mode === 'team') { PX.text(g, 'EMBER ' + teamKills(1), x - 60 * u, y, s2, '#ff8a4a', { align: 'r', shadow: '#05070c' }); PX.text(g, 'FROST ' + teamKills(2), x, y, s2, '#6ab8ff', { align: 'r', shadow: '#05070c' }); y += 18 * u; }
      for (const e of ord.slice(0, H.score ? 14 : 6)) { const c = e === me ? '#ffffff' : hex(e.tint); PX.text(g, e.kills + '', x, y, s, c, { align: 'r', shadow: '#05070c' }); PX.text(g, e.name + (e.bot ? '' : ' ·') + (e.alive ? '' : ' ×'), x - 16 * u, y, s, c, { align: 'r', shadow: '#05070c' }); y += 9 * u; }
      y += 4 * u;
      for (const f of G.feed) { const age = G.t - f.t; if (age > 7) continue; const al = sat(7 - age); PX.text(g, f.plain ? f.a + ' ' + f.b : (f.a ? f.a + ' → ' : '× ') + f.b, x, y, s, f.mine ? '#ffe2a0' : '#c8c0b0', { align: 'r', shadow: '#05070c', alpha: al }); y += 9 * u; } }
    { const x = pad + sa[0]; let y = pad + sa[1];
      if (me) PX.text(g, me.kills + ' KILLS', x, y, s2, '#ffe2a0', sh), y += 18 * u;
      if (NET.on) PX.text(g, NET.status + (NET.host ? '  ' + (NET.peers + 1) + '/4' : ''), x, y, s, '#8fd0ff', sh), y += 10 * u;
      if (R.fpsText && HASH.fps) PX.text(g, R.fpsText, x, y, s, '#6a7080', sh); }
    if (H.placeT > 0) PX.text(g, H.place, W / 2, pad + sa[1] + 26 * u, s2, '#ffe2a0', { align: 'c', shadow: '#05070c', alpha: sat(H.placeT) });
    if (G.bannerT > 0) { G.bannerT -= dt; PX.text(g, G.banner, W / 2, Hh * .3, u * 3, '#ffe2a0', { align: 'c', outline: '#05070c', alpha: sat(G.bannerT * 2) }); }
    if (G.over > 0) { let y = Hh * .42; for (const e of ord.slice(0, 6)) { PX.text(g, e.name + '   ' + e.kills + ' / ' + e.deaths, W / 2, y, s2, e === me ? '#ffffff' : hex(e.tint), { align: 'c', shadow: '#05070c' }); y += 16 * u; } }
    if (H.hint > 0 && !XR.on) {
      const l = UIN.touch ? ['LEFT THUMB WALKS · RIGHT THUMB AIMS AND FIRES'] : [UIN.pilot ? 'W S THROTTLE · A D TURN · X STOP' : 'WASD WALK · Q E TURN VIEW', 'MOUSE AIMS THE TORSO · CLICK GUNS · RIGHT CLICK MISSILES', 'F ALPHA STRIKE · SPACE JETS · SHIFT SPRINT (MASC)', 'R TARGET AND LOCK · C COOLANT · O OVERRIDE · B CHAIN FIRE', 'L MECH LAB · P PAUSE · V PILOT CONTROLS · TAB SCORES · H THIS HELP'];
      l.forEach((t, i) => PX.text(g, t, W / 2, pad + sa[1] + (46 + i * 9) * u, s, '#c8c0b0', { align: 'c', shadow: '#05070c', alpha: sat(H.hint) }));
    }
    if (XR.on && H.hint > 0) { PX.text(g, 'LEFT STICK WALKS · RIGHT HAND AIMS · RIGHT TRIGGER GUNS · LEFT TRIGGER MISSILES · A JETS', W / 2, Hh - pad - 17 * u, s, '#c8c0b0', { align: 'c', shadow: '#05070c' }); PX.text(g, 'B TARGET · Y COOLANT · X ALPHA STRIKE · GRIP MOVES THE TABLE · RIGHT STICK TURNS AND SIZES IT', W / 2, Hh - pad - 8 * u, s, '#c8c0b0', { align: 'c', shadow: '#05070c' }); }
    if (UIN.touch && !XR.on && me) for (let i = 0; i < TOUCH_BTNS.length; i++) { const b = touchBtn(i), d = R.dpr || 1, on = b.id === 'ovr' ? me.ovr : b.id === 'jump' ? UIN.tjump : b.id === 'f2' ? UIN.tf2 : b.id === 'f3' ? UIN.tf3 : false; g.globalAlpha = on ? .85 : .45; g.fillStyle = on ? '#e8b04a' : '#0a0d14'; g.beginPath(); g.arc(b.x * d, b.y * d, b.r * d, 0, TAU); g.fill(); g.strokeStyle = '#e8b04a'; g.lineWidth = u; g.stroke(); g.globalAlpha = 1; PX.text(g, b.label, b.x * d, b.y * d - 3 * u, s, on ? '#05070c' : '#ffe2a0', { align: 'c' }); }
    if (G.paused) PX.text(g, 'PAUSED', W / 2, Hh * .45, u * 3, '#ffe2a0', { align: 'c', outline: '#05070c' });
    if (me && !me.alive && !G.over && !XR.on && !UIN.touch) PX.text(g, 'L · CHANGE MECH OR WEAPONS', W / 2, Hh * .58 + 20 * u, s, '#c8c0b0', { align: 'c', shadow: '#05070c' });
    // the map
    if (WLD) {
      const ms = (XR.on ? 150 : 84) * u, mx = W - pad - sa[2] - ms, my = Hh - pad - sa[3] - ms, V = WLD.isle ? 216 : WLD.W, k = ms / (2 * V), to = (x, z) => [mx + (x + V) * k, my + (z + V) * k];
      g.fillStyle = '#05070c'; g.fillRect(mx - 2, my - 2, ms + 4, ms + 4); g.imageSmoothingEnabled = false; g.globalAlpha = .92; g.drawImage(WLD.map, (WLD.W - V) / 4, (WLD.W - V) / 4, V / 2, V / 2, mx, my, ms, ms); g.globalAlpha = 1;
      for (const p of WLD.pois) { const q = to(p.x, p.z); g.fillStyle = p.pads.length ? '#60ffb0' : '#e8dcc0'; g.fillRect(q[0] - u, q[1] - u, 2 * u, 2 * u); }
      for (const c of G.crates) if (c.on && me && dist2(c.x, c.z, me.x, me.z) < 150 * 150) { const q = to(c.x, c.z); g.fillStyle = c.kind ? '#ffb040' : '#60ffb0'; g.fillRect(q[0], q[1] - u, u, 3 * u); g.fillRect(q[0] - u, q[1], 3 * u, u); }
      for (const e of G.ents) { if (!e.alive || e === me) continue; const mate = me && e.team && e.team === me.team, d2 = me ? dist2(e.x, e.z, me.x, me.z) : 0; if (!mate && d2 > (e.eqp === 'ecm' ? 45 * 45 : 120 * 120)) continue; const q = to(e.x, e.z); g.fillStyle = e.kind === 'mech' ? hex(e.tint) : '#ff5040'; const r = e.kind === 'mech' ? 2 * u : u; g.fillRect(q[0] - r, q[1] - r, r * 2, r * 2); }
      if (me) { const q = to(me.x, me.z); g.fillStyle = '#ffffff'; g.fillRect(q[0] - 2 * u, q[1] - 2 * u, 4 * u, 4 * u); g.strokeStyle = '#ffffff'; g.lineWidth = u; g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[0] + Math.sin(me.tw) * 7 * u, q[1] + Math.cos(me.tw) * 7 * u); g.stroke(); }
    }
    // names over the machines (on a screen)
    if (!XR.on) for (const e of G.ents) { if (!e.seen || !e.alive || e === me || e.kind !== 'mech') continue; const q = H.proj(e.x, e.y + e.C.h + 1.5, e.z); PX.text(g, e.name, q[0], q[1] - 8 * u, s, hex(e.tint), { align: 'c', shadow: '#05070c' }); }
  };
  return H;
})();
