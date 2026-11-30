// CINDERWAR: the player's hands and eyes on a screen: selecting, orders, placing buildings, the build and train cards, the minimap, bars and words over the field. Everything it does to the war is a cmd()
const UI = {
  sel: [], selB: 0, placing: null, amode: false, groups: {}, mx: -1, my: -1, inside: false, drag: null, pan: null, texts: [], pings: [], cardKey: '', hover: null, msgT: 0, frame: 0, mmBase: null, lastAlarm: -9, lastTap: [0, 0, -9], gt: null,
};
const $ = id => document.getElementById(id);
function toScreen(x, y, z, out) { const dx = x - _ct.x, dy = y - _ct.y, dz = z - _ct.z, u = dx * _cr.x + dz * _cr.z, v = dx * _cu.x + dy * _cu.y + dz * _cu.z; out[0] = (u / R.viewW + .5) * innerWidth; out[1] = (.5 - v / R.viewH2) * innerHeight; return out; }
function toGround(px, py) {
  const u = (px / innerWidth - .5) * R.viewW, v = (.5 - py / innerHeight) * R.viewH2, L = V.L;
  let ox = _ct.x + _cr.x * u + _cu.x * v + _cd.x * 60, oy = _ct.y + _cu.y * v + _cd.y * 60, oz = _ct.z + _cr.z * u + _cu.z * v + _cd.z * 60, t0 = 0, t1 = 0;
  for (let t = 0; t < 140; t += .5) { const y = oy - _cd.y * t; if (y <= L.heightAt(clamp(ox - _cd.x * t, -L.H, L.H), clamp(oz - _cd.z * t, -L.H, L.H))) { t1 = t; break; } t0 = t; t1 = t + .5; }
  for (let k = 0; k < 6; k++) { const t = (t0 + t1) / 2; if (oy - _cd.y * t <= L.heightAt(clamp(ox - _cd.x * t, -L.H, L.H), clamp(oz - _cd.z * t, -L.H, L.H))) t1 = t; else t0 = t; }
  return { x: clamp(ox - _cd.x * t1, -L.H + .5, L.H - .5), z: clamp(oz - _cd.z * t1, -L.H + .5, L.H - .5) };
}
const _s2 = [0, 0];
Object.assign(UI, {
  msg(t) { const m = $('msg'); m.textContent = t; m.style.display = 'block'; UI.msgT = 2.6; },
  floatText(x, z, s) { if (inView(x, z)) UI.texts.push({ x, z, y: V.L.heightAt(x, z) + 1.6, s, t: 0 }); },
  units() { const S = V.S, out = []; for (const id of UI.sel) { const u = S.byId.get(id); if (u && !u.dead) out.push(u); } if (out.length !== UI.sel.length) UI.sel = out.map(u => u.id); return out; },
  pickAt(px, py) {
    const S = V.S; let best = null, bd = 26 * Math.max(.7, CAM.zoom);
    for (const u of S.units) { if (u.dead || !u.seen) continue; toScreen(u.x, u.r.y + .7, u.z, _s2); const d = Math.hypot(_s2[0] - px, _s2[1] - py); if (d < bd) { bd = d; best = u; } }
    if (best) return best;
    const g = toGround(px, py);
    for (const b of S.builds) { if (b.dead) continue; toScreen(b.x, b.y + 1, b.z, _s2); if (S.edgeDist(b, g.x, g.z) < .2 || Math.hypot(_s2[0] - px, _s2[1] - py) < b.size * 9 * CAM.zoom) return b; }
    for (const m of S.mines) if (m.gold > 0 && Math.hypot(m.x - g.x, m.z - g.z) < 1.7) return { mine: m };
    return null;
  },
  select(list, add) { UI.selB = 0; UI.sel = add ? Array.from(new Set(UI.sel.concat(list))) : list; UI.placing = null; UI.amode = false; },
  order(px, py) {
    const S = V.S, me = V.me, g = toGround(px, py), hit = UI.pickAt(px, py);
    if (UI.selB) { const b = S.byId.get(UI.selB); if (b && b.owner === me) { S.cmd(me, { t: 'rally', b: b.id, x: hit && hit.mine ? hit.mine.x : g.x, z: hit && hit.mine ? hit.mine.z : g.z, mine: hit && hit.mine ? hit.mine.id : -1 }); UI.ping(g.x, g.z, [.6, 2, .8]); sfx('uiClick', g.x, g.z, .5); } return; }
    const us = UI.units(), ids = us.map(u => u.id); if (!ids.length) return;
    if (hit && hit.mine) { const w = us.filter(u => u.type === 'worker').map(u => u.id), o = us.filter(u => u.type !== 'worker').map(u => u.id); if (w.length) S.cmd(me, { t: 'harvest', ids: w, mine: hit.mine.id }); if (o.length) S.cmd(me, { t: 'move', ids: o, x: g.x, z: g.z }); UI.ping(hit.mine.x, hit.mine.z, [2.4, 1.8, .4]); }
    else if (hit && hit.owner !== undefined && hit.owner !== me) { S.cmd(me, { t: 'attack', ids, id: hit.id }); UI.ping(hit.x, hit.z, [2.6, .5, .3]); }
    else if (hit && !hit.u && hit.owner === me && hit.def.drop && us.some(u => u.type === 'worker')) { S.cmd(me, { t: 'drop', ids }); UI.ping(hit.x, hit.z, [2.4, 1.8, .4]); }
    else { S.cmd(me, { t: UI.amode ? 'amove' : 'move', ids, x: g.x, z: g.z }); UI.ping(g.x, g.z, UI.amode ? [2.6, .5, .3] : [.6, 2, .8]); }
    UI.amode = false; sfx('uiClick', g.x, g.z, .4);
  },
  ping(x, z, c) { fxTimed(4, x, V.L.heightAt(x, z) + .08, z, 2.2, 2.2, c[0], c[1], c[2], 1, .45, { ground: true }); },
  tryPlace(px, py, keep) {
    const S = V.S, g = toGround(px, py), r = S.cmd(V.me, { t: 'build', type: UI.placing, x: g.x, z: g.z });
    if (r === true) { if (!keep) UI.placing = null; } else { UI.msg(r || 'Cannot build there'); sfx('uiDeny', g.x, g.z, .6); }
  },
  home() { const k = V.S.builds.find(b => b.owner === V.me && b.type === 'keep'); if (k) { const l = Math.hypot(k.x, k.z) || 1; CAM.tx = k.x - k.x / l * 10; CAM.tz = k.z - k.z / l * 10; } },
  cards() {
    const S = V.S, me = V.me, b = UI.selB ? S.byId.get(UI.selB) : null, out = [];
    if (b && b.owner === me && b.done && b.def.trains) for (const t of b.def.trains) out.push({ kind: 'train', type: t, def: DEFS[me][t], b });
    else for (const t of BUILD_KEYS) out.push({ kind: 'build', type: t, def: DEFS[me][t] });
    return out;
  },
  click(card) {
    const S = V.S, me = V.me;
    if (card.kind === 'train') { const r = S.cmd(me, { t: 'train', b: card.b.id, type: card.type }); if (r !== true) { UI.msg(r || 'Cannot train that'); sfx('uiDeny', CAM.x, CAM.z, .6); } else sfx('uiClick', CAM.x, CAM.z, .5); }
    else { const d = card.def; if (d.needs && !S.has(me, d.needs)) { UI.msg('Needs a ' + DEFS[me][d.needs].name); sfx('uiDeny', CAM.x, CAM.z, .6); return; } if (S.players[me].gold < d.cost) { UI.msg('Not enough gold'); sfx('uiDeny', CAM.x, CAM.z, .6); return; } UI.placing = UI.placing === card.type ? null : card.type; UI.amode = false; sfx('uiClick', CAM.x, CAM.z, .5); }
  },
  init() {
    const cv = R.canvas, hud = $('hud'); UI.ctx = hud.getContext('2d');
    addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('pointermove', e => { UI.mx = e.clientX; UI.my = e.clientY; UI.inside = true; if (UI.pan) { const k = R.viewW / innerWidth, dx = (e.clientX - UI.pan[0]) * k, dy = (e.clientY - UI.pan[1]) * k / Math.sin(CAM.elev); CAM.tx += -_cr.x * dx - Math.sin(CAM.yaw) * dy; CAM.tz += -_cr.z * dx - Math.cos(CAM.yaw) * dy; UI.pan = [e.clientX, e.clientY]; } });
    document.addEventListener('pointerleave', () => { UI.inside = false; }); document.addEventListener('pointerenter', () => { UI.inside = true; });
    cv.addEventListener('pointerdown', e => {
      if (!V.S) return; if (!AU.ready) AU.unlock(); cv.setPointerCapture(e.pointerId); UI.mx = e.clientX; UI.my = e.clientY;
      if (e.button === 1) { UI.pan = [e.clientX, e.clientY]; return; }
      if (e.button === 2) { if (UI.placing || UI.amode) { UI.placing = null; UI.amode = false; } else UI.order(e.clientX, e.clientY); return; }
      if (UI.placing) { UI.tryPlace(e.clientX, e.clientY, e.shiftKey); return; }
      if (UI.amode) { UI.order(e.clientX, e.clientY); return; }
      UI.drag = { x: e.clientX, y: e.clientY, add: e.shiftKey, box: false };
    });
    cv.addEventListener('pointerup', e => {
      if (e.button === 1) { UI.pan = null; return; }
      const d = UI.drag; UI.drag = null; $('sel').style.display = 'none'; if (!d || !V.S) return;
      const S = V.S, me = V.me;
      if (d.box) {
        const x0 = Math.min(d.x, e.clientX), x1 = Math.max(d.x, e.clientX), y0 = Math.min(d.y, e.clientY), y1 = Math.max(d.y, e.clientY), got = [];
        for (const u of S.units) { if (u.dead || u.owner !== me || !u.seen) continue; toScreen(u.x, u.r.y + .6, u.z, _s2); if (_s2[0] >= x0 && _s2[0] <= x1 && _s2[1] >= y0 && _s2[1] <= y1) got.push(u); }
        const army = got.filter(u => u.type !== 'worker'); UI.select((army.length ? army : got).map(u => u.id), d.add); return;
      }
      const hit = UI.pickAt(e.clientX, e.clientY), now = performance.now();
      if (hit && hit.u && hit.owner === me) {
        if (now - UI.lastTap[2] < 350 && Math.hypot(e.clientX - UI.lastTap[0], e.clientY - UI.lastTap[1]) < 12) UI.select(S.units.filter(u => u.owner === me && u.type === hit.type && u.seen && !u.dead).map(u => u.id), d.add);
        else UI.select([hit.id], d.add);
      } else if (hit && hit.owner !== undefined && !hit.u) { UI.sel = []; UI.selB = hit.id; UI.placing = null; }
      else if (hit && hit.u) { UI.sel = []; UI.selB = hit.id; }
      else if (!d.add) { UI.sel = []; UI.selB = 0; }
      UI.lastTap = [e.clientX, e.clientY, now];
    });
    cv.addEventListener('wheel', e => { e.preventDefault(); CAM.tzoom *= Math.exp(-e.deltaY * .0012); }, { passive: false });
    addEventListener('keydown', e => {
      if (!V.S || e.repeat) { if (e.key.startsWith('Arrow')) UI.keys[e.key] = true; return; }
      const k = e.key.toLowerCase(), S = V.S, me = V.me; UI.keys[e.key] = true;
      if (k === 'escape') { if (UI.placing || UI.amode) { UI.placing = null; UI.amode = false; } else { UI.sel = []; UI.selB = 0; } }
      else if (k === 'a' && UI.units().length) { UI.amode = true; UI.placing = null; }
      else if (k === 's') S.cmd(me, { t: 'stop', ids: UI.sel });
      else if (k === 'h') UI.home();
      else if (k === 'p') { WARGAME.paused = !WARGAME.paused; UI.msg(WARGAME.paused ? 'Paused' : 'On with it'); }
      else if (k === 'k') $('keys').hidden = !$('keys').hidden;
      else if (k >= '1' && k <= '9') { if (e.ctrlKey || e.metaKey) { UI.groups[k] = UI.sel.slice(); e.preventDefault(); } else if (UI.groups[k]) { const same = UI.groups[k].length && UI.groups[k].every(id => UI.sel.includes(id)); UI.select(UI.groups[k].filter(id => S.byId.has(id))); const us = UI.units(); if (same && us.length) { CAM.tx = us[0].x; CAM.tz = us[0].z; } } }
      else { const i = 'qwert'.indexOf(k), c = UI.cards(); if (i >= 0 && c[i]) UI.click(c[i]); }
    });
    addEventListener('keyup', e => { UI.keys[e.key] = false; });
    addEventListener('blur', () => { UI.keys = {}; UI.inside = false; });
    const mm = $('mmc'), mmAt = e => { const r = mm.getBoundingClientRect(), dx = (e.clientX - (r.left + r.width / 2)) / .7, dy = (e.clientY - (r.top + r.height / 2)) / .7, c = Math.SQRT1_2, lx = (dx * c + dy * c) * 176 / 204, ly = (-dx * c + dy * c) * 176 / 204; return { x: clamp(lx / 2, -43, 43), z: clamp(ly / 2, -43, 43) }; };
    const mmGo = e => { const p = mmAt(e); if (e.buttons & 2) { const ids = UI.units().map(u => u.id); if (ids.length) V.S.cmd(V.me, { t: UI.amode ? 'amove' : 'move', ids, x: p.x, z: p.z }); } else { CAM.tx = p.x; CAM.tz = p.z; } };
    mm.addEventListener('pointerdown', e => { e.preventDefault(); mm.setPointerCapture(e.pointerId); mmGo(e); }); mm.addEventListener('pointermove', e => { if (e.buttons & 1) mmGo(e); });
  },
  keys: {},
  buildMinimap() {
    const L = V.L, N = L.N, c = document.createElement('canvas'); c.width = c.height = 176; const x = c.getContext('2d'), im = x.createImageData(176, 176), d = im.data;
    const pal = { [K_OPEN]: COL.grass, [K_CLIFF]: COL.stone, [K_WATER]: [.1, .2, .34], [K_FOREST]: mulC(COL.leaf, .9), [K_PIT]: [.01, .01, .015], [K_ROAD]: COL.road, [K_FORD]: [.3, .42, .5], [K_MINE]: COL.gold, [K_EDGE]: COL.stoneD, [K_RUIN]: COL.stoneL };
    for (let j = 0; j < 176; j++) for (let i = 0; i < 176; i++) { const o = (j >> 1) * N + (i >> 1), k = L.kind[o], p = pal[k], h = L.HG[j * L.NV + i], sh = clamp(.75 + (h - L.HG[Math.min(175, j + 1) * L.NV + Math.min(175, i + 1)]) * .5 + h * .05, .45, 1.5), q = (j * 176 + i) * 4, g = v => clamp(Math.pow(v * sh * 2.6, .5) * 255, 0, 255); d[q] = g(p[0]); d[q + 1] = g(p[1]); d[q + 2] = g(p[2]); d[q + 3] = 255; }
    x.putImageData(im, 0, 0); UI.mmBase = c;
  },
  drawMinimap() {
    const S = V.S, x = $('mmc').getContext('2d'), P = v => (v + 44) * 2; x.drawImage(UI.mmBase, 0, 0);
    for (const m of S.mines) if (m.gold > 0) { x.fillStyle = '#ffd040'; x.fillRect(P(m.x) - 3, P(m.z) - 3, 6, 6); }
    for (const b of S.builds) { x.fillStyle = SIDES[b.owner].hex; x.fillRect(P(b.x) - b.size, P(b.z) - b.size, b.size * 2, b.size * 2); x.strokeStyle = '#000'; x.strokeRect(P(b.x) - b.size + .5, P(b.z) - b.size + .5, b.size * 2 - 1, b.size * 2 - 1); }
    for (const u of S.units) { x.fillStyle = u.owner === V.me ? '#bfe0ff' : '#ff8a6a'; x.fillRect(P(u.x) - 1.5, P(u.z) - 1.5, 3, 3); }
    const al = S.players[V.me].alarm; if (al && S.t - al.t < 3 && (S.tick >> 3) & 1) { x.strokeStyle = '#ff3020'; x.lineWidth = 2; x.beginPath(); x.arc(P(al.x), P(al.z), 9, 0, TAU); x.stroke(); }
    x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.beginPath(); for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const g = toGround(u * innerWidth, v * innerHeight); if (u + v === 0) x.moveTo(P(g.x), P(g.z)); else x.lineTo(P(g.x), P(g.z)); } x.closePath(); x.stroke();
  },
  renderCards() {
    const S = V.S, me = V.me, cards = UI.cards(), key = cards.map(c => c.kind + c.type + (c.b ? c.b.id : '')).join('|'), box = $('cards'), pl = S.players[me];
    if (key !== UI.cardKey) {
      UI.cardKey = key; box.innerHTML = '';
      cards.forEach((c, i) => { const el = document.createElement('button'); el.className = 'cd'; el.innerHTML = '<u>' + 'QWERT'[i] + '</u><s></s><span>' + c.def.name + '</span><i>' + c.def.cost + '</i><em></em>'; el.onclick = () => UI.click(UI.cards()[i]); el.onmouseenter = () => { UI.hover = i; }; el.onmouseleave = () => { UI.hover = null; }; box.appendChild(el); });
    }
    cards.forEach((c, i) => {
      const el = box.children[i]; if (!el) return; const need = c.def.needs && !S.has(me, c.def.needs), off = need || pl.gold < c.def.cost;
      el.classList.toggle('off', !!off); el.classList.toggle('on', c.kind === 'build' && UI.placing === c.type);
      if (c.kind === 'train') { const n = c.b.queue.filter(q => q.type === c.type).length, q0 = c.b.queue[0]; el.children[1].textContent = n ? '×' + n : ''; el.children[4].style.width = q0 && q0.type === c.type ? Math.round(q0.t / c.def.time * 100) + '%' : '0'; }
    });
    const b = UI.selB ? S.byId.get(UI.selB) : null, us = UI.units(), h = UI.hover !== null ? cards[UI.hover] : null; let name = 'Build', sub = '', info = '';
    if (h) { info = '<b>' + h.def.name + '</b> · ' + h.def.cost + ' gold<br>' + h.def.tip + (h.def.needs && !S.has(me, h.def.needs) ? '<br>Needs a ' + DEFS[me][h.def.needs].name + '.' : ''); }
    if (b) { name = b.def.name; sub = b.owner === me ? (b.done ? '' : 'building ' + Math.round(b.built * 100) + '%') : 'enemy'; if (!h) info = Math.ceil(b.hp) + ' / ' + b.maxHp + ' strength' + (b.owner === me && b.def.trains ? '<br>Right click sets where new troops gather.' : ''); }
    else if (us.length) { const n = {}; for (const u of us) n[u.def.name] = (n[u.def.name] || 0) + 1; name = us.length === 1 ? us[0].def.name : us.length + ' selected'; if (!h) info = Object.keys(n).map(k => n[k] + ' ' + k).join(', ') + (UI.amode ? '<br><b>Attack-move:</b> click where to go.' : ''); }
    else if (!h) info = UI.placing ? 'Click the ground to place. Right click to cancel.' : 'Pick a building to raise, or select your troops.';
    $('sname').textContent = name; $('ssub').textContent = sub; $('info').innerHTML = info;
    $('gold').textContent = '◆ ' + Math.floor(pl.gold); $('pop').textContent = 'Army ' + S.count(me) + '/' + WAR.CAP; const t = Math.floor(S.t); $('clock').textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  },
  update(dt) {
    const S = V.S; if (!S || !UI.mmBase) return; UI.frame++;
    if (UI.msgT > 0) { UI.msgT -= dt; if (UI.msgT <= 0) $('msg').style.display = 'none'; }
    let px = 0, pz = 0; const K = UI.keys, sp = 26 / CAM.zoom * dt;
    if (K.ArrowLeft) px -= 1; if (K.ArrowRight) px += 1; if (K.ArrowUp) pz += 1; if (K.ArrowDown) pz -= 1;
    if (UI.inside && !UI.drag && !UI.pan && document.hasFocus()) { if (UI.mx >= 0 && UI.mx < 6) px -= 1; if (UI.mx > innerWidth - 7) px += 1; if (UI.my >= 0 && UI.my < 6) pz += 1; if (UI.my > innerHeight - 7) pz -= 1; }
    if (px || pz) { CAM.tx += (_cr.x * px - Math.sin(CAM.yaw) * pz) * sp; CAM.tz += (_cr.z * px - Math.cos(CAM.yaw) * pz) * sp; }
    if (UI.drag && !UI.drag.box && Math.hypot(UI.mx - UI.drag.x, UI.my - UI.drag.y) > 6) UI.drag.box = true;
    if (UI.drag && UI.drag.box) { const s = $('sel').style, d = UI.drag; s.display = 'block'; s.left = Math.min(d.x, UI.mx) + 'px'; s.top = Math.min(d.y, UI.my) + 'px'; s.width = Math.abs(UI.mx - d.x) + 'px'; s.height = Math.abs(UI.my - d.y) + 'px'; }
    const me = V.me, al = S.players[me].alarm; if (al && al.t > UI.lastAlarm + 12 && !inView(al.x, al.z, -4)) { UI.lastAlarm = al.t; UI.msg(al.b ? 'Your buildings are under attack' : 'Your troops are under attack'); sfx('uiDeny', CAM.x, CAM.z, .8); }
    R.canvas.style.cursor = UI.placing ? 'cell' : UI.amode ? 'crosshair' : 'default';
    if (UI.frame % 4 === 0) UI.renderCards(); if (UI.frame % 3 === 0) UI.drawMinimap();
  },
  world(t) {
    const S = V.S, me = V.me, H = V.L.heightAt;
    for (const u of UI.units()) { if (!u.seen) continue; const c = SIDES[u.owner].ring, s = u.rad * 4.6; FX.add.push(u.x, u.r.y + .06, u.z, s, s, 0, 0, c[0], c[1], c[2], 1.6, 4, 0, .35, 1); }
    const b = UI.selB ? S.byId.get(UI.selB) : null;
    if (b && !b.dead) { const c = SIDES[b.owner].ring, s = b.size * 2.3; if (b.u) { if (b.seen) FX.add.push(b.x, b.r.y + .06, b.z, 1.6, 1.6, 0, 0, c[0], c[1], c[2], 1.6, 4, 0, .35, 1); } else { FX.add.push(b.x, H(b.x, b.z) + .1, b.z, s, s, 0, 0, c[0], c[1], c[2], 1.4, 4, 0, .35, 1); if (b.rally && b.owner === me) FX.add.push(b.rally.x, H(b.rally.x, b.rally.z) + .1, b.rally.z, 1.4, 1.4, 0, 0, .6, 2, .8, 1.5, 4, 0, .2 + .15 * Math.sin(t * 5), 1); if (b.def.range && b.owner === me) { const r = (b.def.range + b.size / 2) * 2 / .79; FX.add.push(b.x, H(b.x, b.z) + .15, b.z, r, r, 0, 0, 1, .8, .4, .5, 4, 0, .52, 1); } } }
    if (UI.placing && UI.inside) {
      const g = toGround(UI.mx, UI.my), f = S.footprint(UI.placing, g.x, g.z), why = S.canPlace(me, UI.placing, g.x, g.z), N = V.L.N, def = DEFS[me][UI.placing];
      for (let j = 0; j < f.size; j++) for (let i = 0; i < f.size; i++) { const ci = f.i0 + i, cj = f.j0 + j, x = -44 + ci + .5, z = -44 + cj + .5, bad = ci < 1 || cj < 1 || ci >= N - 1 || cj >= N - 1 || S.pass[cj * N + ci] || S.occ[cj * N + ci], ok = !why && !bad; FX.add.push(x, H(x, z) + .12, z, 1.25, 1.25, 0, 0, ok ? .3 : 2.2, ok ? 1.8 : .25, ok ? .5 : .15, 1, 0, 0, 0, 1); }
      if (def.range) { const r = (def.range + f.size / 2) * 2 / .79; FX.add.push(f.x, H(f.x, f.z) + .15, f.z, r, r, 0, 0, 1, .8, .4, .6, 4, 0, .52, 1); }
      UI.why = why;
    }
  },
  draw(dt) {
    const S = V.S, x = UI.ctx, dpr = R.dpr || 1; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, innerWidth, innerHeight); if (!S) return;
    const bar = (wx, wy, wz, w, f, own) => { toScreen(wx, wy, wz, _s2); const X = Math.round(_s2[0] - w / 2), Y = Math.round(_s2[1]); x.fillStyle = 'rgba(0,0,0,.75)'; x.fillRect(X - 1, Y - 1, w + 2, 6); x.fillStyle = f > .5 ? (own ? '#6fd06f' : '#e8b04a') : f > .25 ? '#e88a3a' : '#e84a3a'; x.fillRect(X, Y, Math.max(1, Math.round(w * f)), 4); };
    const selU = new Set(UI.sel), z = Math.max(.7, CAM.zoom);
    for (const u of S.units) { if (u.dead || !u.seen) continue; if (u.hp < u.maxHp || selU.has(u.id)) bar(u.x, u.r.y + 1.75 * u.r.scale, u.z, Math.round(22 * z * (u.rad / .3)), sat(u.hp / u.maxHp), u.owner === V.me); }
    for (const b of S.builds) { if (b.dead || !inView(b.x, b.z, 4)) continue; const o = V.bm.get(b.id); if (b.hp < b.maxHp || b.id === UI.selB || !b.done) bar(b.x, b.y + (o ? o.top : 3) + .6, b.z, Math.round(b.size * 16 * z), sat(b.hp / b.maxHp), b.owner === V.me); }
    x.font = '700 13px ui-monospace,Menlo,Consolas,monospace'; x.textAlign = 'center';
    for (let i = UI.texts.length - 1; i >= 0; i--) { const t = UI.texts[i]; t.t += dt; if (t.t > 1.1) { UI.texts.splice(i, 1); continue; } toScreen(t.x, t.y + t.t * 1.2, t.z, _s2); x.globalAlpha = 1 - t.t / 1.1; x.fillStyle = '#000'; x.fillText(t.s, _s2[0] + 1, _s2[1] + 1); x.fillStyle = '#ffd884'; x.fillText(t.s, _s2[0], _s2[1]); } x.globalAlpha = 1;
    if (UI.placing && UI.inside && UI.why) { x.fillStyle = '#000'; x.fillText(UI.why, UI.mx + 1, UI.my - 17); x.fillStyle = '#ff8a6a'; x.fillText(UI.why, UI.mx, UI.my - 18); }
  },
});
