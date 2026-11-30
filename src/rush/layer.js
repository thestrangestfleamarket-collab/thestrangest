// SODIUM RUSH's racing, laid over SODIUM LOOP's running game (its street, cars, sound and dash): the race card and workshop on its depot screen, the cars against you, laps and places, the six kinds of event, nitrous
import { TRACKS } from './tracks.js';
import { CARS, CLASSES, UPGRADES, upCost, driveOf, gmaxOf } from './cars.js';
import { EVENTS, TIERS, NEED, Career } from './career.js';
import { windows } from './windows.js';

const $ = id => document.getElementById(id), R = window.RUSH, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = d => ((d + 0.5) % 1 + 1) % 1 - 0.5, mod1 = u => (u % 1 + 1) % 1;
const cash = n => '§' + Math.round(n).toLocaleString('en-US'), ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'], MEDAL = ['', 'Bronze', 'Silver', 'Gold'];
const stamp = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}.${Math.floor(t * 10 % 10)}`;
const MODES = { circuit: 'Circuit', time: 'Time trial', knockout: 'Knockout', drift: 'Drift', pursuit: 'Pursuit' };
const wait = setInterval(() => { if (window.__loop && window.__loop.X) { clearInterval(wait); boot(window.__loop, window.__loop.X); } }, 30);

function boot(G, X) {
  windows(G.scene, G.world.mats, G.hero.terminal.texture, G.renderer);
  // parked cars down the side streets (closed to the race)
  { const r = (k => () => (k = k * 16807 % 2147483647) / 2147483647)(91), Ys = window.RUSH.kit().Ys; for (const j of R.junctions()) for (const s of j.sides) if (r() < 0.8) { const ds = X.Ji[Math.floor(r() * 3)], c = X.kc(ds, { paint: ds.paints[Math.floor(r() * 3)] }), m = Ys(j.u, s, 0), z = -12 - r() * 14, fw = r() < 0.5 ? 1 : -1;
      c.group.position.set(-2.9 * fw, 0.01, z).applyMatrix4(m); c.group.quaternion.setFromRotationMatrix(m); c.group.rotateY(fw > 0 ? 0 : Math.PI); c.setLamps(false); G.scene.add(c.group); } }
  const { Ji, A, B, v, st, Ae } = X, car = new Career(), q = new URLSearchParams(location.search), N = 480, o = {};
  const carOf = i => CARS.find(c => c.id === Ji[i].id), idx = id => Ji.findIndex(d => d.id === id), lapsOf = e => e.mode === 'knockout' ? e.field : e.laps || 1;
  let ev = EVENTS.find(e => e.id === q.get('e')) || EVENTS.find(e => e.track === R.track.id && car.open(e.cls) && !car.s.medals[e.id]) || EVENTS.find(e => e.track === R.track.id) || EVENTS[0], tier = ev.cls, race = null;
  // the road's bends, once: how tight it is at each of N places round the lap
  const K = new Float32Array(N); for (let i = 0; i < N; i++) { const a = X.je(i / N - 0.003, o), ax = a.fx, az = a.fz, b = X.je(i / N + 0.003, o); K[i] = Math.max(1e-3, Math.abs(ax * b.fz - az * b.fx) / (0.006 * Ae)); }
  // a car's best speed at each place: no faster than the bend allows, slowing in time for the next and pulling out as it can; and the lap that makes
  function line(d, skill) { const lat = d.grip * 0.9 * skill, dec = d.brake * 0.7, ds = Ae / N, top = d.top * (0.9 + 0.1 * skill), t = new Float32Array(N); for (let i = 0; i < N; i++) t[i] = Math.min(top, Math.sqrt(lat / K[i]));
    for (let k = 2 * N; k >= 0; k--) { const i = k % N, n = (k + 1) % N; t[i] = Math.min(t[i], Math.sqrt(t[n] * t[n] + 2 * dec * ds)); }
    const f = Float32Array.from(t); for (let k = 0; k < 2 * N; k++) { const i = k % N, n = (k + 1) % N, a = Math.max(0.3, (d.accel * (1 - (f[i] / d.vmax) ** 2) - d.drag * f[i] * f[i]) * skill); f[n] = Math.min(f[n], Math.sqrt(f[i] * f[i] + 2 * a * ds)); }
    let lap = 0; for (let i = 0; i < N; i++) lap += ds / Math.max(3, f[i]); return { t, lat, dec, lap, top }; }

  // ---- the depot: the race card on the left, the workshop under the cars
  const card = document.createElement('section'); card.className = 'docket'; card.id = 'rushCard'; $('select').insertBefore(card, $('select').firstChild);
  const drv = $('drivers').closest('.docket'); drv.id = 'rushDrivers'; card.after(drv);
  const shop = document.createElement('div'); shop.id = 'rushShop'; $('paints').after(shop);
  const purse = document.createElement('div'); purse.id = 'rushCash'; $('start').before(purse);
  document.querySelector('.go .keys').innerHTML = '<kbd>W A S D</kbd> / arrows drive · <kbd>Shift</kbd> nitrous · <kbd>Space</kbd> handbrake · <kbd>C</kbd> cab view · <kbd>R</kbd> back on the road · <kbd>P</kbd> pause';
  $('touch').lastElementChild.prepend($('tNitro'));
  const mine = () => carOf(G.sel.car), owned = () => car.owns(mine().id);
  function menu() {
    const tr = TRACKS.find(t => t.id === ev.track);
    card.innerHTML = `<div class="label">The card · ${car.s.cash ? cash(car.s.cash) + ' banked' : 'nothing banked yet'}</div><h2>Race</h2><div class="tiers">${CLASSES.map(c => `<button class="tier" data-t="${c}" aria-pressed="${c === tier}" ${car.open(c) ? '' : 'disabled'}>${c}<i>${car.medalsIn(c)}/${EVENTS.filter(e => e.cls === c).length}</i></button>`).join('')}</div><div class="label">${TIERS[tier]}${car.open(tier) ? '' : ` · ${NEED} medals in the class below open it`}</div>
      <div class="opts">${EVENTS.filter(e => e.cls === tier).map(e => { const t = TRACKS.find(k => k.id === e.track), m = car.s.medals[e.id] | 0; return `<button class="opt ev" data-e="${e.id}" aria-pressed="${e === ev}"><span class="label">${MODES[e.mode]} · ${t.name}${e.mode === 'pursuit' ? '' : ' · ' + lapsOf(e) + (lapsOf(e) > 1 ? ' laps' : ' lap')}</span><b>${e.name}</b><span class="blurb">${cash(e.purse)}${m ? ` · <em class="m${m}">${MEDAL[m]}</em>` : ''}${car.s.best[e.id] ? ' · best ' + stamp(car.s.best[e.id]) : ''}</span></button>`; }).join('')}</div>
      <div class="label road"><b>${tr.name}</b> · ${tr.ward}${tr === R.track ? ' · ' + (Ae / 1000).toFixed(2) + ' km' : ''}</div><div class="blurb">${tr.blurb}</div>`;
    const c = mine(), has = owned(), up = has ? car.s.owned[c.id].up : {};
    shop.innerHTML = has ? `<span class="label">Workshop</span>` + Object.entries(UPGRADES).map(([k, u]) => { const l = up[k] | 0, cost = upCost(c, k, l); return `<button class="up" data-u="${k}" ${l >= 3 || car.s.cash < cost ? 'disabled' : ''} title="${u.blurb}"><b>${u.name}</b><span class="lv">${'●'.repeat(l)}${'○'.repeat(3 - l)}</span><span>${l >= 3 ? 'fitted' : cash(cost)}</span></button>`; }).join('') : `<span class="label">Not yours yet · ${cash(c.price)}</span>`;
    purse.textContent = cash(car.s.cash); $('start').textContent = !has ? (car.s.cash >= c.price ? 'Buy · ' + cash(c.price) : cash(c.price - car.s.cash) + ' short') : ev.track !== R.track.id ? 'Go to ' + tr.name : 'Start the race'; $('start').disabled = !has && car.s.cash < c.price;
    $('ward').textContent = `${R.track.name} · ${R.track.ward}`; tag(); }
  // each car in the pool wears its class and, till bought, its price
  function tag() { for (const b of $('cars').querySelectorAll('.opt')) { const c = carOf(+b.dataset.i); if (!c || b.querySelector('.own')) continue; if (c.price < 0) { b.hidden = true; continue; } const s = document.createElement('span'); s.className = 'own' + (car.owns(c.id) ? '' : ' no'); s.textContent = 'Class ' + c.cls + (car.owns(c.id) ? '' : ' · ' + cash(c.price)); b.prepend(s); } }
  new MutationObserver(() => { tag(); if (v.mode === 'select') { const c = mine(); if (c && car.owns(c.id) && car.s.car !== c.id) car.pick(c.id); queueMicrotask(menu); } }).observe($('cars'), { childList: true });
  card.addEventListener('click', e => { const t = e.target.closest('[data-t]'), b = e.target.closest('[data-e]'); if (t) { tier = t.dataset.t; ev = EVENTS.find(k => k.cls === tier && !car.s.medals[k.id]) || EVENTS.find(k => k.cls === tier); } if (b) ev = EVENTS.find(k => k.id === b.dataset.e); if (t || b) menu(); });
  shop.addEventListener('click', e => { const b = e.target.closest('[data-u]'); if (b && car.upgrade(b.dataset.u)) { X.h.drop(); menu(); } });
  function ready() { const c = mine(); if (!owned()) { if (car.buy(c.id)) { X.h.win(); menu(); } return false; }
    if (ev.track !== R.track.id) { location.search = '?t=' + ev.track + '&e=' + ev.id; return false; }
    const d = driveOf(c, car.s.owned[c.id].up); Ji[G.sel.car].drive = d; R.gmax = gmaxOf(d); R.on = true; R.traffic = ev.traffic !== undefined ? ev.traffic : ev.mode === 'time' ? 0 : ev.mode === 'drift' ? 3 : 5; return true; }
  $('start').onclick = () => { if (ready()) X.et(true); };
  $('btnVR').onclick = () => { if (v.mode !== 'select' || ready()) X.dt(); };
  $('ovSecondary').onclick = () => { X.xt(); menu(); };
  if (!car.owns((mine() || {}).id)) { G.sel.car = idx(car.s.car); G.sel.paint = 0; X.E(); X.nt(); }
  menu();

  // ---- a race
  let nitroKey = 0; addEventListener('keydown', e => { if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyN') nitroKey = 1; }); addEventListener('keyup', e => { if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyN') nitroKey = 0; }); addEventListener('blur', () => { nitroKey = 0; });
  { const b = $('tNitro'), set = n => e => { e.preventDefault(); nitroKey = n; b.classList.toggle('held', !!n); }; b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); set(1)(e); }); b.addEventListener('pointerup', set(0)); b.addEventListener('pointercancel', set(0)); }
  const padNitro = () => { const s = G.renderer.xr.getSession && G.renderer.xr.getSession(); if (!s) return 0; for (const src of s.inputSources) if (src.gamepad && src.gamepad.buttons[3] && src.gamepad.buttons[3].pressed) return 1; return 0; };
  const place = (u, off) => { G.teleport(mod1(u), off, 0); const p = X.Pi(A.x, A.z, mod1(u)); A.off = p.off; A.y = p.y; };
  const say = (t, who) => X.Ot(t, who || 'Race control');

  R.begin = () => { const c = mine(), d = Ji[G.sel.car].drive, u0 = A.u, m = ev.mode, laps = lapsOf(ev), field = m === 'pursuit' ? Array.from({ length: ev.cops }, (_, i) => ({ car: 'warden', skill: 0.97 + i * 0.01, name: 'WARD 41 · ' + (i + 7), cop: true, up: { engine: CLASSES.indexOf(ev.cls) - 1 } })) : car.field(ev);
    race = { ev, m, laps, d, base: { accel: d.accel, vmax: d.vmax, drag: d.drag }, t: -3.6, count: 4, u: u0, prog: 0, lapT: 0, bestLap: 0, nitro: 1, burn: 0, score: 0, combo: 0, comboT: 0, hits: 0, heat: 0, wrong: 0, done: false, out: 0, hud: 0, cars: [], line: u0, ref: line(driveOf(CARS.find(k => k.cls === ev.cls) || c), 0.95).lap };
    for (const z of st) { z.u = mod1(u0 + 0.12 + mod1(z.u - u0) * 0.8); }   // the street's own traffic, clear of the grid
    field.forEach((f, i) => { const k = CARS.find(x => x.id === f.car), ds = Ji[idx(k.id)], body = X.kc(ds, { paint: ds.paints[(i + 1) % 3] }), dr = driveOf(k, f.up), ln = line(dr, f.skill); G.scene.add(body.group);
      const lead = f.cop ? -(34 + i * 9) / Ae : (field.length - i) * 7.5 / Ae, z = { car: body, dir: 1, u: mod1(u0 + lead), off: f.cop ? (i % 2 ? R.lanes.inner : R.lanes.outer) : ((field.length - i) % 2 ? R.lanes.inner : R.lanes.outer), v: 0, base: 0, cool: 0, braking: false, race: true, cop: !!f.cop, name: f.name, dr, ln, skill: f.skill, lat: ln.lat, dec: ln.dec, acc: 1, prog: lead, lane: 0, think: i * 0.07, fin: 0, pu: 0 };
      z.lane = z.off; z.pu = z.u; st.push(z); race.cars.push(z); });
    place(u0, field.length % 2 || !field.length ? R.lanes.outer : R.lanes.inner); if (m !== 'pursuit' && field.length) place(u0, (R.lanes.inner + R.lanes.outer) / 2);
    R.hold = true; R.marks = [{ u: u0 }]; v.drop = 0; X.D.visible = false; $('pips').innerHTML = m === 'pursuit' || m === 'drift' ? '' : Array.from({ length: laps }, () => '<i></i>').join('');
    $('next').firstElementChild.textContent = m === 'drift' ? 'Drift' : m === 'time' ? 'Time trial' : m === 'pursuit' ? 'Pursuit' : 'Position'; document.body.classList.toggle('rush-cops', m === 'pursuit');
    say({ circuit: `${ev.name}. ${laps} ${laps > 1 ? 'laps' : 'lap'} of ${R.track.name}, ${field.length} against you. Mind the oncoming lane.`, time: `${ev.name}. The road is yours, {call}. Gold is ${stamp(race.ref * laps * 1.08)}.`, knockout: `${ev.name}. Last across the line each lap pulls over. Do not be last.`, drift: `${ev.name}. Slide it, {call}: ${(ev.gold || 0).toLocaleString('en-US')} points for gold. Touch nothing.`, pursuit: `Ward 41 has your plate, {call}. Get round ${R.track.name} and they lose you.` }[m]); hud(); };

  const gapTo = z => (z.prog - race.prog) * Ae;
  function order() { const all = race.cars.filter(z => !z.cop && !z.gone).map(z => ({ z, p: z.fin ? 1e6 - z.fin : z.prog })); all.push({ z: null, p: race.prog }); all.sort((a, b) => b.p - a.p); return all; }
  function hud() { const r = race, m = r.m, lap = clamp(Math.floor(r.prog) + 1, 1, r.laps), ord = order(), pos = ord.findIndex(k => !k.z);
    if (m === 'drift') { $('dropName').textContent = Math.round(r.score).toLocaleString('en-US'); $('dropDist').textContent = r.combo > 1 ? `+${Math.round(r.combo)} sliding` : `lap ${lap}/${r.laps} · gold ${r.ev.gold.toLocaleString('en-US')}`; }
    else if (m === 'time') { $('dropName').textContent = `Lap ${lap}/${r.laps}`; $('dropDist').textContent = `gold ${stamp(r.ref * r.laps * 1.08)}${r.bestLap ? ' · best lap ' + stamp(r.bestLap) : ''}`; }
    else if (m === 'pursuit') { const near = r.cars.reduce((a, z) => Math.min(a, Math.abs(gapTo(z))), 1e9); $('dropName').textContent = `${Math.round(clamp(r.prog / r.laps, 0, 1) * 100)}% clear`; $('dropDist').textContent = `nearest unit ${Math.round(near)} m · ${r.hits} ${r.hits === 1 ? 'knock' : 'knocks'}`; }
    else { const ahead = ord[pos - 1], behind = ord[pos + 1], g = ahead ? gapTo(ahead.z) : behind ? gapTo(behind.z) : 0, who = ahead ? ahead.z : behind && behind.z; $('dropName').textContent = `${ORD[pos]} of ${ord.length}`; $('dropDist').textContent = `lap ${lap}/${r.laps}` + (who && !who.fin ? ` · ${ahead ? '' : '+'}${Math.abs(g) < 995 ? Math.round(Math.abs(g)) + ' m' : '1 km+'} ${ahead ? 'to' : 'on'} ${who.name}` : ''); }
    [...$('pips').children].forEach((p, i) => p.classList.toggle('on', i < Math.floor(r.prog))); r.pos = pos; r.n = ord.length; }

  function finish(medal, title, body) { const r = race; r.done = true; R.hold = false; document.body.classList.remove('rush-cops', 'rush-nitro'); Object.assign(r.d, r.base); const pay = [0, 0.25, 0.5, 1][medal] * r.ev.purse, got = car.bank(r.ev, { medal, cash: pay, time: medal && r.m !== 'drift' && r.m !== 'pursuit' ? r.t : 0 }); v.mode = 'over';
    medal ? X.h.win() : X.h.fail(); const nxt = EVENTS[EVENTS.indexOf(r.ev) + 1], opened = medal && nxt && nxt.cls !== r.ev.cls && car.medalsIn(r.ev.cls) === NEED && got.first;
    X.at(`${r.ev.name} · ${MODES[r.m]}`, title, `${body} ${medal ? `<b>${MEDAL[medal]}</b>: ${cash(got.cash)} to the bank${got.first ? '' : ' (a tenth, for a medal you already hold)'}.` : 'No medal, no purse.'} You have <b>${cash(car.s.cash)}</b>.${opened ? ` <b>${TIERS[nxt.cls]}</b> is open.` : ''}`, medal ? 'Back to the card' : 'Run it again', () => { if (medal) { if (nxt && car.open(nxt.cls) && r.ev === ev) { ev = nxt; tier = ev.cls; } X.xt(); menu(); } else if (ready()) X.et(true); }); }

  R.step = dt => { const r = race; if (!r || r.done) return;
    r.t += dt; if (r.t < 0) { const n = Math.ceil(-r.t); if (n < r.count && n <= 3) { r.count = n; X.Zt(String(n), 0.7); X.h.radio(); } return; }
    if (R.hold) { R.hold = false; r.t = 0; X.Zt('GO', 1); X.h.drop(); }
    const du = wrap(A.u - r.u); r.u = A.u; const lap0 = Math.floor(r.prog); r.prog += du; r.lapT += dt;
    // nitrous: a bottle that burns while held and fills again slowly, faster while sliding
    const want = (nitroKey || padNitro()) && B.gas > 0 && r.nitro > 0.02 && A.v > 3; r.burn = want ? 1 : 0; r.nitro = clamp(r.nitro + dt * (want ? -1 / r.d.bottle : 0.035 + (A.slip > 0.15 && A.v > 10 ? 0.09 : 0)), 0, 1);
    r.d.accel = r.base.accel * (want ? 1.8 : 1); r.d.vmax = r.base.vmax * (want ? 1.22 : 1); r.d.drag = r.base.drag * (want ? 0.7 : 1); if (want) v.shake = Math.max(v.shake, 0.1);
    if (R.posts && R.posts.length) { if (!R.grid) { R.grid = new Map(); for (const p of R.posts) { const key = Math.floor(p.x / 6) + ',' + Math.floor(p.z / 6); (R.grid.get(key) || R.grid.set(key, []).get(key)).push(p); } }
      const hd = G.hero.design, rad = hd.beam * 0.47, sx = Math.sin(A.h), sz = Math.cos(A.h), gx = Math.floor(A.x / 6), gz = Math.floor(A.z / 6); r.knock = Math.max(0, (r.knock || 0) - dt);
      for (let ix = gx - 1; ix <= gx + 1; ix++) for (let iz = gz - 1; iz <= gz + 1; iz++) for (const p of R.grid.get(ix + ',' + iz) || []) for (const k of [-1, 0, 1]) { const cx = A.x + sx * hd.length * 0.3 * k, cz = A.z + sz * hd.length * 0.3 * k, dx = cx - p.x, dz = cz - p.z, dd = Math.hypot(dx, dz), lim = rad + p.r;
        if (dd < lim && dd > 1e-4) { A.x += dx / dd * (lim - dd); A.z += dz / dd * (lim - dd); const hit = Math.abs(A.v) * Math.abs((sx * -dx + sz * -dz) / dd); if (hit > 2 && r.knock <= 0) { r.knock = 0.6; A.v *= hit > 9 ? 0.35 : 0.65; v.shake = Math.min(1, hit / 14); X.h.thud(); r.combo = 0; } } } }
    const f = X.Pi(A.x, A.z, A.u), away = Math.cos(A.h - Math.atan2(f.fx, f.fz)) < -0.4 && A.v > 4; r.wrong = away ? r.wrong + dt : 0; if (r.wrong > 1.2) { r.wrong = -1.5; X.Zt('Wrong way', 1.2); }
    // the cars against you: each to its own best speed for the place, held a little to you, and round whatever is in its way
    for (const z of r.cars) { if (z.gone) continue; const p = wrap(z.u - z.pu); z.pu = z.u; z.prog += p; const i = Math.floor(mod1(z.u) * N) % N, gap = (r.prog - z.prog) * Ae;
      let band = z.cop ? clamp(1 + gap / 160, 0.75, 1.45) : clamp(1 + gap / 900, 0.93, 1.09); if (z.fin) band = 0.5;
      z.base = z.cop ? Math.min(z.ln.t[i] * 1.06, Math.max(A.v + 4, 14) * band + 2) : z.ln.t[i] * band; z.acc = Math.max(0.4, (z.dr.accel * (1 - (z.v / z.dr.vmax) ** 2) - z.dr.drag * z.v * z.v) * (z.cop ? 1.25 : z.skill));
      if ((z.think -= dt) <= 0) { z.think = 0.22; const lanes = z.cop && Math.abs(gap) < 45 ? [clamp(A.off, -R.lanes.max, R.lanes.max)] : [R.lanes.outer, R.lanes.inner, 0.2]; let best = z.lane, cost = 1e9;
        for (const L of lanes) { let c = Math.abs(L - z.lane) * 0.25 + (L < 1 ? 1.5 : 0); for (const w of st) { if (w === z) continue; const d = mod1((w.u - z.u)) * Ae, side = Math.abs(w.off - L) < 2.3; if (!side) continue; if (w.dir > 0 && d < 34 && w.v < z.v + 1) c += 6 - d / 8; if (w.dir < 0 && d < 170) c += 30; }
          if (!z.cop) { const d = mod1(A.u - z.u) * Ae; if (d < 30 && Math.abs(A.off - L) < 2.3 && A.v < z.v + 1) c += 6 - d / 8; } if (c < cost) { cost = c; best = L; } } z.lane = best; }
      z.off += clamp(z.lane - z.off, -2.4 * dt, 2.4 * dt);
      if (!z.fin && !z.cop && z.prog >= r.laps) { z.fin = r.t; } }
    // drift: points for a slide held at speed, banked when the car comes straight, lost on a knock
    if (r.m === 'drift') { if (A.slip > 0.14 && A.v > 9 && !A.onWalk) { r.combo += A.slip * A.v * dt * 27; r.comboT = 0.7; } else if (r.combo > 0 && (r.comboT -= dt) <= 0) { r.score += r.combo; if (r.combo > 300) X.Zt('+' + Math.round(r.combo), 0.9); r.combo = 0; } }
    if (r.m === 'pursuit') { const close = r.cars.some(z => Math.abs(gapTo(z)) < 11 && Math.abs(z.off - A.off) < 3.2); r.heat = clamp(r.heat + dt * (close && Math.abs(A.v) < 9 ? 0.45 : -0.25), 0, 1); $('rushHeat').style.opacity = r.heat ? 0.25 + r.heat * 0.75 : 0;
      if (r.heat >= 1) return finish(0, 'Pulled over', `Ward 41 boxed you in after ${stamp(r.t)}.`); }
    // a lap done
    if (Math.floor(r.prog) > lap0 && r.prog > 0) { const n = Math.floor(r.prog); if (!r.bestLap || r.lapT < r.bestLap) r.bestLap = r.lapT; const lt = r.lapT; r.lapT = 0;
      if (r.m === 'knockout') { const left = r.cars.filter(z => !z.gone), behind = left.filter(z => z.prog < r.prog); if (!behind.length) return finish(left.length === 1 ? 2 : left.length === 2 ? 1 : 0, 'Knocked out', `Last across the line on lap ${n}, with ${left.length} still running.`);
        const last = behind.reduce((a, z) => z.prog < a.prog ? z : a); last.gone = true; G.scene.remove(last.car.group); st.splice(st.indexOf(last), 1); if (left.length === 1) return finish(3, 'Last one running', `Every other car pulled over. ${stamp(r.t)} on the clock.`); X.Zt(`${last.name} is out`, 1.6); }
      else if (n >= r.laps) { if (r.m === 'drift') { r.score += r.combo; r.combo = 0; const g = r.ev.gold, md = r.score >= g ? 3 : r.score >= g * 0.6 ? 2 : r.score >= g * 0.35 ? 1 : 0; return finish(md, md ? 'Sideways' : 'Too tidy', `<b>${Math.round(r.score).toLocaleString('en-US')}</b> points (gold ${g.toLocaleString('en-US')}, silver ${(g * 0.6).toLocaleString('en-US')}, bronze ${(g * 0.35).toLocaleString('en-US')}).`); }
        if (r.m === 'time') { const g = r.ref * r.laps, md = r.t <= g * 1.08 ? 3 : r.t <= g * 1.17 ? 2 : r.t <= g * 1.3 ? 1 : 0; return finish(md, md ? 'On the board' : 'Off the pace', `<b>${stamp(r.t)}</b> (gold ${stamp(g * 1.08)}, silver ${stamp(g * 1.17)}, bronze ${stamp(g * 1.3)}). Best lap ${stamp(r.bestLap)}.`); }
        if (r.m === 'pursuit') { const md = r.hits <= 2 ? 3 : r.hits <= 5 ? 2 : 1; return finish(md, 'Lost them', `Clear of Ward 41 in <b>${stamp(r.t)}</b> with <b>${r.hits}</b> ${r.hits === 1 ? 'knock' : 'knocks'} (gold is two or fewer).`); }
        const pos = 1 + r.cars.filter(z => z.fin).length; return finish(pos <= 3 ? 4 - pos : 0, pos === 1 ? 'First home' : ORD[pos - 1] + ' home', `<b>${ORD[pos - 1]}</b> of ${r.cars.length + 1} in <b>${stamp(r.t)}</b>, best lap ${stamp(r.bestLap)}, ${v.hits} ${v.hits === 1 ? 'scrape' : 'scrapes'}.`); }
      else X.Zt(n === r.laps - 1 ? 'Last lap' : `Lap ${n + 1} · ${stamp(lt)}`, 1.4); }
    if ((r.hud -= dt) <= 0) { r.hud = 0.1; hud(); document.body.classList.toggle('rush-nitro', !!r.burn); } };
  R.hit = z => { const r = race; if (!r || r.done) return; r.combo = 0; if (z.cop) { r.hits++; r.heat = clamp(r.heat + 0.12, 0, 1); X.Zt('Ward 41 · knock ' + r.hits, 1); } else X.Zt(z.race ? 'Contact · ' + z.name : 'Scrape', 1); r.nitro = Math.max(0, r.nitro - 0.08); };
  R.arc = () => race ? race.nitro * R.gmax : 0;
  R.clock = () => race ? race.t < 0 ? '0:00.0' : stamp(race.t) : '';
  R.ward = w => race ? `${w} · ${race.ev.name}` : w;
  R.paused = () => race ? `${race.ev.name}, ${MODES[race.m].toLowerCase()} on ${R.track.name}. <b>${stamp(Math.max(0, race.t))}</b> gone${race.m === 'circuit' || race.m === 'knockout' ? `, running <b>${ORD[race.pos | 0]}</b> of ${race.n}` : ''}.` : '';
  // the car's own screen (what a headset reads): place, lap, clock, speed, the bottle
  R.terminal = k => { const r = race, W = 512, H = 256; k.fillStyle = '#06100f'; k.fillRect(0, 0, W, H); k.strokeStyle = '#2f5a55'; k.lineWidth = 3; k.strokeRect(5, 5, W - 10, H - 10); if (!r) return; k.textBaseline = 'alphabetic'; k.textAlign = 'left';
    k.fillStyle = '#ebe4d2'; k.font = '600 64px "IBM Plex Mono", monospace'; k.fillText(R.clock(), 20, 74); k.textAlign = 'right'; k.fillStyle = '#ffb04a'; k.font = '800 72px "Big Shoulders Display", sans-serif'; k.fillText(Math.round(Math.abs(A.v) * 3.6), W - 74, 78); k.fillStyle = '#8fa09d'; k.font = '400 16px "IBM Plex Mono", monospace'; k.fillText('KM/H', W - 20, 78); k.textAlign = 'left';
    k.fillStyle = '#24393a'; k.fillRect(22, 96, W - 44, 9); k.fillStyle = r.burn ? '#ffb04a' : '#8fdcd0'; k.fillRect(22, 96, (W - 44) * r.nitro, 9); k.fillStyle = '#8fa09d'; k.font = '400 15px "IBM Plex Mono", monospace'; k.fillText($('next').firstElementChild.textContent.toUpperCase(), 22, 136);
    k.fillStyle = '#ebe4d2'; k.font = '800 40px "Big Shoulders Display", sans-serif'; k.fillText($('dropName').textContent.toUpperCase(), 22, 174); k.fillStyle = '#8fdcd0'; k.font = '400 17px "IBM Plex Mono", monospace'; k.fillText($('dropDist').textContent, 22, 199);
    if (v.flashT > 0) { k.fillStyle = '#ffb04a'; k.font = '800 30px "Big Shoulders Display", sans-serif'; k.fillText(String(v.flash).toUpperCase(), 22, 238); } };
  window.__rush = { car, EVENTS, TRACKS, CARS, line, menu, get ev() { return ev; }, set ev(e) { ev = e; tier = e.cls; menu(); }, get race() { return race; }, ready, start() { if (ready()) { X.et(true); return true; } return false; } };
}
