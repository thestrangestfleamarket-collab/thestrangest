// CINDERSTRIDE: the instruments, drawn on the 2D canvas over the picture in Cinderwatch's pixel letters (in a headset the same canvas is a board behind the table)
const HUD = (() => {
  const H = { ctx: null, hits: [], place: '', placeT: 0, hint: 14, score: false };
  const hex = c => '#' + [0, 1, 2].map(i => Math.round(clamp(Math.sqrt(c[i] / 1.6), 0, 1) * 255).toString(16).padStart(2, '0')).join('');
  const _p = new THREE.Vector3();
  H.init = () => { H.ctx = document.getElementById('hud').getContext('2d'); };
  H.hitFrom = by => { const e = G.byId.get(by), me = G.me; if (!e || !me) return; H.hits.push({ a: Math.atan2(e.x - me.x, e.z - me.z), t: 1 }); if (H.hits.length > 6) H.hits.shift(); };
  H.proj = (x, y, z) => { _p.set(x, y, z).project(R.cam); return [(_p.x * .5 + .5) * R.dw, (.5 - _p.y * .5) * R.dh]; };
  function bar(g, x, y, w, h, f, col, back) { g.fillStyle = '#05070c'; g.fillRect(x - 2, y - 2, w + 4, h + 4); g.fillStyle = back || '#1b2030'; g.fillRect(x, y, w, h); g.fillStyle = col; g.fillRect(x, y, Math.round(w * sat(f)), h); }
  H.draw = dt => {
    const g = H.ctx, W = R.dw, Hh = R.dh, u = Math.max(1, Math.round(Math.min(W / 640, Hh / 360))), s = u, s2 = u * 2, me = G.me, sh = { shadow: '#05070c' };
    g.clearRect(0, 0, W, Hh); if (!G.started) return;
    if (XR.on) { g.fillStyle = 'rgba(6,8,14,.72)'; g.fillRect(0, 0, W, Hh); }
    const pad = 10 * u, sa = R.safe || [0, 0, 0, 0];
    H.hint = Math.max(0, H.hint - dt); H.placeT = Math.max(0, H.placeT - dt);
    // armour, heat, jets, weapons
    if (me) {
      const x = pad + sa[0], bw = 120 * u; let y = Hh - pad - sa[3] - 58 * u;
      PX.text(g, me.C.name + '  ' + me.name, x, y, s, hex(me.tint), sh); y += 11 * u;
      bar(g, x, y, bw, 7 * u, me.hp / me.C.hp, me.hp < me.C.hp * .3 ? '#e2452f' : '#e8b04a'); PX.text(g, 'ARMOUR ' + Math.max(0, Math.ceil(me.hp)), x + bw + 6 * u, y, s, '#ffe2a0', sh); y += 11 * u;
      bar(g, x, y, bw, 5 * u, me.heat / 100, me.shut > 0 ? '#ff5a3a' : me.heat > 75 ? '#ff8a3a' : '#5fb8ff'); PX.text(g, me.shut > 0 ? 'SHUTDOWN' : 'HEAT', x + bw + 6 * u, y - u, s, me.shut > 0 ? '#ff5a3a' : '#9fb4d0', sh); y += 9 * u;
      bar(g, x, y, bw, 5 * u, me.fuel, '#7fe0c0'); PX.text(g, 'JETS', x + bw + 6 * u, y - u, s, '#9fb4d0', sh); y += 10 * u;
      const w1 = WPN[me.C.w1], w2 = WPN[me.C.w2];
      bar(g, x, y, 58 * u, 4 * u, 1 - me.cd1 / w1.cd, '#ffe2a0'); bar(g, x + 62 * u, y, 58 * u, 4 * u, 1 - me.cd2 / w2.cd, '#ff9a5a'); y += 7 * u;
      PX.text(g, w1.name, x, y, s, '#ffe2a0', sh); PX.text(g, w2.name, x + 62 * u, y, s, '#ff9a5a', sh);
      if (me.boost > 0) PX.text(g, 'OVERCHARGE ' + Math.ceil(me.boost), x, Hh - pad - sa[3] - 70 * u, s, '#ffb040', sh);
      if (!me.alive && !G.over) PX.text(g, 'REDEPLOYING IN ' + Math.max(1, Math.ceil(me.dead)), W / 2, Hh * .58, s2, '#ffe2a0', { align: 'c', shadow: '#05070c' });
      for (const h of H.hits) { h.t -= dt * 1.4; if (h.t <= 0) continue; const a = h.a - CAM.yaw + PI, cx = W / 2 + Math.sin(a) * 70 * u * -1, cy = Hh / 2 + Math.cos(a) * 70 * u; g.globalAlpha = sat(h.t); g.fillStyle = '#ff4a30'; g.beginPath(); g.arc(cx, cy, 7 * u, 0, TAU); g.fill(); g.globalAlpha = 1; }
    }
    // the count, the clock, the place
    const ord = G.ents.filter(e => e.kind === 'mech').sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
    { const x = W - pad - sa[2]; let y = pad + sa[1];
      const mm = Math.floor(Math.max(0, G.clock) / 60), ss = Math.floor(Math.max(0, G.clock) % 60);
      PX.text(g, 'FIRST TO ' + G.limit + '   ' + mm + ':' + String(ss).padStart(2, '0'), x, y, s, '#a79e8a', { align: 'r', shadow: '#05070c' }); y += 11 * u;
      for (const e of ord.slice(0, H.score ? 12 : 6)) { const c = e === me ? '#ffffff' : hex(e.tint); PX.text(g, e.kills + '', x, y, s, c, { align: 'r', shadow: '#05070c' }); PX.text(g, e.name + (e.bot ? '' : ' ·') + (e.alive ? '' : ' ×'), x - 16 * u, y, s, c, { align: 'r', shadow: '#05070c' }); y += 9 * u; }
      y += 4 * u;
      for (const f of G.feed) { const age = G.t - f.t; if (age > 7) continue; const al = sat(7 - age); PX.text(g, f.plain ? f.a + ' ' + f.b : (f.a ? f.a + ' → ' : '× ') + f.b, x, y, s, f.mine ? '#ffe2a0' : '#c8c0b0', { align: 'r', shadow: '#05070c', alpha: al }); y += 9 * u; } }
    { const x = pad + sa[0]; let y = pad + sa[1];
      if (me) PX.text(g, me.kills + ' KILLS', x, y, s2, '#ffe2a0', sh), y += 18 * u;
      if (NET.on) PX.text(g, NET.status + (NET.host ? '  ' + (NET.peers + 1) + '/4' : ''), x, y, s, '#8fd0ff', sh), y += 10 * u;
      if (R.fpsText && HASH.fps) PX.text(g, R.fpsText, x, y, s, '#6a7080', sh); }
    if (H.placeT > 0) PX.text(g, H.place, W / 2, pad + sa[1] + 26 * u, s2, '#ffe2a0', { align: 'c', shadow: '#05070c', alpha: sat(H.placeT) });
    if (G.bannerT > 0) { G.bannerT -= dt; PX.text(g, G.banner, W / 2, Hh * .3, u * 3, '#ffe2a0', { align: 'c', outline: '#05070c', alpha: sat(G.bannerT * 2) }); }
    if (G.over > 0) { let y = Hh * .42; for (const e of ord.slice(0, 6)) { PX.text(g, e.name + '   ' + e.kills + ' / ' + e.deaths, W / 2, y, s2, e === me ? '#ffffff' : hex(e.tint), { align: 'c', shadow: '#05070c' }); y += 16 * u; } }
    if (H.hint > 0 && !XR.on) { const t = UIN.touch ? 'LEFT THUMB WALKS · RIGHT THUMB AIMS AND FIRES' : 'WASD WALK · MOUSE AIM · CLICK FIRE · RIGHT CLICK MISSILES · SPACE JETS · Q E TURN VIEW'; PX.text(g, t, W / 2, pad + sa[1] + 46 * u, s, '#c8c0b0', { align: 'c', shadow: '#05070c', alpha: sat(H.hint) }); }
    if (XR.on && H.hint > 0) PX.text(g, 'LEFT STICK WALKS · POINT RIGHT HAND TO AIM · TRIGGERS FIRE · A JETS · GRIP MOVES THE TABLE', W / 2, Hh - pad - 8 * u, s, '#c8c0b0', { align: 'c', shadow: '#05070c' });
    // the map
    if (WLD) {
      const ms = (XR.on ? 150 : 84) * u, mx = W - pad - sa[2] - ms, my = Hh - pad - sa[3] - ms, k = ms / (2 * WLD.W), to = (x, z) => [mx + (x + WLD.W) * k, my + (z + WLD.W) * k];
      g.fillStyle = '#05070c'; g.fillRect(mx - 2, my - 2, ms + 4, ms + 4); g.imageSmoothingEnabled = false; g.globalAlpha = .92; g.drawImage(WLD.map, mx, my, ms, ms); g.globalAlpha = 1;
      for (const p of WLD.pois) { const q = to(p.x, p.z); g.fillStyle = p.pads.length ? '#60ffb0' : '#e8dcc0'; g.fillRect(q[0] - u, q[1] - u, 2 * u, 2 * u); }
      for (const c of G.crates) if (c.on && me && dist2(c.x, c.z, me.x, me.z) < 150 * 150) { const q = to(c.x, c.z); g.fillStyle = c.kind ? '#ffb040' : '#60ffb0'; g.fillRect(q[0], q[1] - u, u, 3 * u); g.fillRect(q[0] - u, q[1], 3 * u, u); }
      for (const e of G.ents) { if (!e.alive || e === me) continue; if (me && dist2(e.x, e.z, me.x, me.z) > 140 * 140) continue; const q = to(e.x, e.z); g.fillStyle = e.kind === 'mech' ? hex(e.tint) : '#ff5040'; const r = e.kind === 'mech' ? 2 * u : u; g.fillRect(q[0] - r, q[1] - r, r * 2, r * 2); }
      if (me) { const q = to(me.x, me.z); g.fillStyle = '#ffffff'; g.fillRect(q[0] - 2 * u, q[1] - 2 * u, 4 * u, 4 * u); g.strokeStyle = '#ffffff'; g.lineWidth = u; g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[0] + Math.sin(me.tw) * 7 * u, q[1] + Math.cos(me.tw) * 7 * u); g.stroke(); }
    }
    // names over the machines (on a screen)
    if (!XR.on) for (const e of G.ents) { if (!e.seen || !e.alive || e === me || e.kind !== 'mech') continue; const q = H.proj(e.x, e.y + e.C.h + 1.5, e.z); PX.text(g, e.name, q[0], q[1] - 8 * u, s, hex(e.tint), { align: 'c', shadow: '#05070c' }); }
  };
  return H;
})();
