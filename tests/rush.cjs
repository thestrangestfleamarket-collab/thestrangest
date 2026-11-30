// THE SODIUM RUSH CHECK: node tests/rush.cjs [dist/rush.html]. The street is a city street (two lanes each way, a parking lane, kerbs, pavements) with nothing standing in the road; the depot shows the race card and thirteen cars; a car not owned cannot start; a whole race is driven (by a hand on the wheel here) to its result and its purse, every other car keeping to its lanes; the kerb holds your car off the pavement; nitrous pulls; another road builds; and in an emulated Quest 3 (IWER) DRIVE IN VR starts the session and the race.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const fails = [], ok = (c, m) => { if (!c) { fails.push(m); console.log((process.env.GITHUB_ACTIONS ? '::error title=rush::' : 'FAIL ') + m); } else console.log('ok   ' + m); };
const PAGE = path.resolve(process.argv[2] || 'dist/rush.html');
const srv = require('http').createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(fs.readFileSync(PAGE)); });
// a hand on the wheel: holds the lane, slows for the bends, for so many seconds or till the race is over
const DRIVE = `window.__drive = (secs, each) => { const L = __loop, X = L.X, A = L.P, B = L.input, far = {}; let tb = null;
  L.sim(secs, () => { const r = __rush.race; if (!tb) tb = __rush.line({ ...r.d, ...r.base }, 0.97).t; const p = X.Pi(A.x, A.z, A.u); X.je(A.u + Math.max(8, A.v * 0.35) / X.Ae, far);
    const hd = Math.atan2(far.fx * 10 + p.rx * (RUSH.lanes.outer - p.off), far.fz * 10 + p.rz * (RUSH.lanes.outer - p.off)), t = tb[Math.floor(((A.u % 1) + 1) % 1 * 480) % 480]; B.axis = Math.max(-1, Math.min(1, Math.atan2(Math.sin(hd - A.h), Math.cos(hd - A.h)) * 3)); B.gas = A.v < t ? 1 : 0; B.brake = A.v > t + 1.5 ? 1 : 0; if (each) each(r); });
  B.gas = B.brake = B.axis = 0; };`;
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const URL = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch({ ...(process.env.PWCHROME ? { executablePath: process.env.PWCHROME } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const errs = [], watch = pg => pg.on('pageerror', e => errs.push(e.message.slice(0, 300)));
  const until = (pg, fn, arg) => pg.waitForFunction(fn, arg, { polling: 50, timeout: 180000 }).then(() => true, () => false);
  const press = (pg, id) => pg.evaluate(id => document.getElementById(id).click(), id), text = (pg, id) => pg.evaluate(id => document.getElementById(id).textContent, id);

  const pg = await b.newPage({ viewport: { width: 1280, height: 720 } }); watch(pg); await pg.addInitScript(DRIVE);
  await pg.goto(URL); ok(await until(pg, () => window.__rush && __loop.G.mode === 'select' && __loop.G.t > .2), 'the page starts at the depot');
  const menu = await pg.evaluate(() => ({ evs: document.querySelectorAll('#rushCard .ev').length, cars: [...document.querySelectorAll('#cars .opt')].filter(b => !b.hidden).length, tiers: [...document.querySelectorAll('.tier')].map(t => t.disabled), start: document.getElementById('start').textContent, len: __loop.X.Ae, roads: __rush.TRACKS.length, all: __rush.EVENTS.length }));
  ok(menu.evs === 5 && menu.all === 23 && menu.roads === 6, 'the race card shows class D\'s five events of twenty-three, on six roads');
  ok(menu.cars === 13, 'thirteen cars are in the pool (' + menu.cars + ')');
  const st = await pg.evaluate(() => { const X = __loop.X, R = RUSH, l = R.lanes; return { ue: X.ue, Oe: X.Oe, l, park: R.parked.length, parkOut: R.parked.filter(p => Math.abs(p.off) - p.beam / 2 < l.edge || Math.abs(p.off) + p.beam / 2 > X.ue).length,
    posts: R.posts.filter(p => { const o = Math.abs(X.Pi(p.x, p.z).off); return o - p.r < X.ue && !(o > l.edge + 0.2 && o < X.ue); }).length }; });
  ok(st.ue * 2 >= 18 && st.l.outer - st.l.inner === 3.5 && st.l.inner === 1.75 && st.l.edge === 7 && st.Oe - st.ue >= 3.5, 'the street is ' + (st.ue * 2).toFixed(1) + ' m kerb to kerb: two lanes of 3.5 m each way, a parking lane, and ' + (st.Oe - st.ue).toFixed(1) + ' m of pavement each side');
  ok(st.park > 10 && !st.parkOut, st.park + ' cars are parked, all in the parking lane'); ok(!st.posts, 'nothing that stands (lamps, poles, signs, hydrants, shelters, trees) is in the road (' + st.posts + ' are)'); ok(!menu.tiers[0] && menu.tiers.slice(1).every(Boolean), 'only class D is open to begin');
  ok(menu.start === 'Start the race', 'in a car you own START THE RACE stands ready');
  const lock = await pg.evaluate(() => { const i = __loop.X.Ji.findIndex(d => d.id === 'halcyon'); document.querySelector('#cars [data-i="' + i + '"]').click(); return new Promise(r => setTimeout(() => { const s = document.getElementById('start'); s.click(); r({ t: s.textContent, off: s.disabled, mode: __loop.G.mode, hero: __loop.hero.design.id }); }, 60)); });
  ok(lock.hero === 'halcyon' && /short/.test(lock.t) && lock.off && lock.mode === 'select', 'a car not bought can be looked at, not raced (' + lock.t + ')');
  await pg.evaluate(() => { const i = __loop.X.Ji.findIndex(d => d.id === 'pip'); document.querySelector('#cars [data-i="' + i + '"]').click(); }); await pg.waitForTimeout(80);
  await press(pg, 'start'); ok(await until(pg, () => __loop.G.mode === 'drive' && __rush.race), 'START THE RACE starts FIRST SHIFT');
  const grid = await pg.evaluate(() => { const L = __loop, u0 = L.P.u; L.sim(2, () => { L.input.gas = 1; }); const held = L.P.v, r = __rush.race; return { held, du: L.P.u - u0, n: r.cars.length, ahead: r.cars.every(z => z.prog > 0), t: r.t, pos: document.getElementById('dropName').textContent }; });
  ok(grid.held === 0 && grid.du === 0 && grid.t < 0, 'the car is held on the grid through the count'); ok(grid.n === 4 && grid.ahead && /5th of 5/i.test(grid.pos), 'four cars line up ahead of you (' + grid.pos + ')');
  const nit = await pg.evaluate(() => { const L = __loop, r = __rush.race; __drive(4); const a0 = r.d.accel; dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft' })); __drive(1); const a1 = r.d.accel, n = r.nitro; dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftLeft' })); __drive(0.2); return { a0, a1, n, a2: r.d.accel, v: L.P.v }; });
  ok(nit.a1 > nit.a0 * 1.5 && nit.n < 1 && nit.a2 === nit.a0, 'SHIFT burns the nitrous for more pull, and lets go'); ok(nit.v > 10, 'the car is away (' + (nit.v * 3.6).toFixed(0) + ' km/h)');
  const end = await pg.evaluate(() => { const l = RUSH.lanes, X = __loop.X; let side = 0, who = ''; __drive(240, r => { for (const z of __loop.traffic) { const s = Math.abs(z.off) + z.car.design.beam / 2; if (s > side) { side = s; who = z.name || z.car.design.id; } } }); const r = __rush.race; return { mode: __loop.G.mode, prog: r.prog, t: r.t, rivals: r.cars.map(z => z.prog), title: document.getElementById('ovTitle').textContent, body: document.getElementById('ovBody').textContent, cash: __rush.car.s.cash, medal: __rush.car.s.medals.d1 | 0, side, who, edge: l.edge, ue: X.ue }; });
  ok(end.mode === 'over' && end.prog >= 2, 'two laps end the race (' + end.t.toFixed(1) + ' s: ' + end.title + ')'); ok(end.rivals.every(p => p > 1.2), 'the other cars raced it too (' + end.rivals.map(p => p.toFixed(2)).join(' ') + ' laps)');
  ok(end.side > 4 && end.side <= end.edge, 'through the race every other car kept to its lanes, its side never past ' + end.side.toFixed(2) + ' m from the middle (' + end.who + '), the lanes ending at ' + end.edge + ' and the kerb at ' + end.ue);
  ok(/of 5 in/.test(end.body) && (end.medal ? end.cash > 0 : end.cash === 0), 'the result gives your place and banks its purse (' + end.cash + ')');
  await press(pg, 'ovSecondary'); ok(await until(pg, () => __loop.G.mode === 'select' && __loop.traffic.every(z => !z.race)), 'BACK TO THE DEPOT clears the grid away');
  const go = await pg.evaluate(() => { __rush.ev = __rush.EVENTS.find(e => e.id === 'd3'); return document.getElementById('start').textContent; }); ok(/Go to TALLOW GRID/i.test(go), 'an event on another road offers to go there (' + go + ')');
  await press(pg, 'start'); ok(await until(pg, () => window.__rush && RUSH.track.id === 'grid' && __rush.ev.id === 'd3' && __loop.G.mode === 'select'), 'and the page comes back on that road with the event chosen');
  const road = await pg.evaluate(() => ({ len: __loop.X.Ae, lamps: __loop.world.lamps.length })); ok(Math.abs(road.len - menu.len) > 200 && road.lamps > 20, 'TALLOW GRID is its own street (' + Math.round(road.len) + ' m against ' + Math.round(menu.len) + ', ' + road.lamps + ' lamps)');
  await press(pg, 'start'); await until(pg, () => __loop.G.mode === 'drive' && __rush.race);
  const tt = await pg.evaluate(() => { __drive(30); const r = __rush.race; return { m: r.m, n: r.cars.length, prog: r.prog, name: document.getElementById('dropName').textContent }; }); ok(tt.m === 'time' && tt.n === 0 && tt.prog > 0.1, 'a time trial runs alone (' + tt.name + ')');
  const kerb = await pg.evaluate(() => { const L = __loop, A = L.P, B = L.input, X = L.X, D = L.hero.design, g = RUSH.grid; let most = 0, walk = false; RUSH.grid = new Map(); L.teleport(A.u, RUSH.lanes.outer, 14);   // the parked cars set aside: the kerb alone holds it
    for (const ax of [-1, 1, -1]) L.sim(3.5, () => { B.gas = 1; B.axis = ax; const p = X.Pi(A.x, A.z, A.u), a = A.h - Math.atan2(p.fx, p.fz), s = Math.abs(p.off) + D.length / 2 * Math.abs(Math.sin(a)) + D.beam / 2 * Math.abs(Math.cos(a)); most = Math.max(most, s); walk = walk || A.onWalk; }); B.gas = B.axis = 0; RUSH.grid = g; return { most, walk, ue: X.ue }; });
  ok(kerb.most > kerb.ue - 0.3 && kerb.most <= kerb.ue + 0.02 && !kerb.walk, 'steered hard at the kerbs, the car is held at them, never on the pavement (its furthest corner ' + kerb.most.toFixed(2) + ' m out, the kerb at ' + kerb.ue + ')');
  await pg.close();

  const vr = await b.newPage({ viewport: { width: 1280, height: 720 } }); watch(vr);
  await vr.addInitScript(fs.readFileSync(require.resolve('iwer/build/iwer.js'), 'utf8') + ';window.__xrd=new IWER.XRDevice(IWER.metaQuest3);window.__xrd.installRuntime({forceInstall:true});window.__xrd.position.set(0,1.6,0);');
  await vr.goto(URL); ok(await until(vr, () => window.__rush && document.getElementById('btnVR').offsetParent !== null), 'in a headset DRIVE IN VR shows');
  await press(vr, 'btnVR'); ok(await until(vr, () => __loop.renderer.xr.isPresenting && __loop.G.mode === 'drive' && __rush.race), 'it starts the headset\'s session and the race');
  const t0 = await vr.evaluate(() => __loop.G.t); ok(await until(vr, t0 => __loop.G.t > t0 + .5, t0), 'the game runs on the headset\'s frames');
  await vr.close();
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); srv.close(); console.log(fails.length ? fails.length + ' FAILED' : 'ALL OK'); process.exit(fails.length ? 1 : 0);
})();
