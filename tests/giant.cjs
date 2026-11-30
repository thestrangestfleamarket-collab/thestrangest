// THE GIANT CHECK: node tests/giant.cjs [dist/giant.html]. On a screen Manhattan stands (its lots, its parks, a landmark where it should be), a click punches blocks out, a building whose street floor is knocked out falls whole and its rubble goes to sleep, what was broken stays broken when you leave and come back, the clock and weather turn, the frame's cost is held; then in an emulated Quest 3 (IWER) your eyes are a giant's, a swung fist breaks a building and the left stick walks.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const fails = [], ok = (c, m) => { if (!c) { fails.push(m); console.log((process.env.GITHUB_ACTIONS ? '::error title=giant::' : 'FAIL ') + m); } else console.log('ok   ' + m); };
const PAGE = path.resolve(process.argv[2] || 'dist/giant.html');
const ROOT = path.dirname(PAGE), srv = require('http').createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = u === '/' ? PAGE : path.join(ROOT, u); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': u === '/' ? 'text/html' : 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const URL = 'http://127.0.0.1:' + srv.address().port + '/?hour=14&hold';
  const b = await chromium.launch({ ...(process.env.PWCHROME ? { executablePath: process.env.PWCHROME } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const errs = [], watch = pg => pg.on('pageerror', e => errs.push(e.message.slice(0, 300)));
  const until = (pg, fn, arg) => pg.waitForFunction(fn, arg, { polling: 50, timeout: 120000 }).then(() => true, () => false);

  const pg = await b.newPage({ viewport: { width: 640, height: 360 } }); watch(pg);
  await pg.goto(URL); ok(await until(pg, () => window.__giant && __giant.G.t > .3 && __giant.G.fps > 0), 'the page starts');
  const s0 = await pg.evaluate(() => { const g = __giant, e = g.lotOf('EMPIRE STATE'), p = g.NY.at(40.7484, -73.9857), cp = g.NY.at(40.7812, -73.9665), hud = g.NY.at(40.76, -74.02); return { s: g.stats(), w: g.where(), esb: e && [e.h, Math.hypot(e.x - p[0], e.z - p[1])], park: g.inside(cp[0], cp[1]) && !!g.NY.parkAt(g.NY.streetOf(cp[1]), cp[0]), river: !g.inside(hud[0], hud[1]) }; });
  ok(s0.s.lots > 9000 && s0.s.total > 400000, 'Manhattan stands: ' + s0.s.lots + ' buildings of ' + s0.s.total + ' blocks in all');
  ok(s0.w[0] === 'W 42 ST & 7 AV' && s0.esb && s0.esb[0] === 381 && s0.esb[1] < 150 && s0.park && s0.river, 'you start at ' + s0.w[0] + '; the Empire State is 381 m and where it should be; Central Park is a park, the Hudson is water');
  ok(s0.s.active > 8 && s0.s.blocks > 400 && s0.s.far > 500, 'the ' + s0.s.active + ' buildings round you are made of ' + s0.s.blocks + ' blocks, ' + s0.s.far + ' farther ones are shapes');
  ok(s0.s.calls <= 36 && s0.s.tris < 320000, 'one eye and the shadows draw it in ' + s0.s.calls + ' calls and ' + s0.s.tris + ' triangles');
  const city = await pg.evaluate(() => { const g = __giant, T = new Set(), F = new Set(), w = []; let alley = 0, yard = 0, rowed = 0, street = 0; for (const L of g.lots) { T.add(L.type); F.add(L.form); if (L.i % 9 === 0 && L.h > 12) { w.push(Math.max(L.bw, L.bd)); street = Math.max(street, L.bh); } if (L.face === 1 && rowed < 3000) { rowed++; const back = L.z + L.fd / 2, side = L.x + L.fw / 2; if (!g.lotAt(L.x, back + 2) && g.lotAt(L.x, back + 15)) yard++; if (!g.lotAt(side + 1.5, L.z) && g.lotAt(side + 9, L.z)) alley++; } }
    w.sort((a, b) => a - b); return { types: T.size, forms: F.size, rowed, yard, alley, w: w[w.length >> 1], street, mass: g.stats().mass, haze: g.hazeAt(g.LOOK.far), far: g.LOOK.far }; });
  ok(city.yard > city.rowed * .5 && city.alley > city.rowed * .05, 'there is room between the buildings: of ' + city.rowed + ' in a row ' + city.yard + ' back onto a yard and ' + city.alley + ' have an alley beside them');
  ok(city.w < 10 && city.street <= 4.5, 'a building breaks into small blocks: ' + city.w.toFixed(1) + ' m across, its street floor ' + city.street.toFixed(1) + ' m high');
  ok(city.types >= 10 && city.forms >= 5, 'the buildings are of ' + city.types + ' kinds and ' + city.forms + ' shapes');
  ok(city.mass > 1500 && city.haze > .2 && city.haze < .8, 'beyond ' + city.far + ' m the city goes on as ' + city.mass + ' masses, and the air has taken ' + (city.haze * 100).toFixed(0) + '% of it by there');
  ok(await pg.evaluate(() => { const g = __giant; let n = 0; for (let y = -.9; y < .6 && !n; y += .1) for (let x = -.8; x <= .8 && !n; x += .2) n = g.punch(x, y); return n > 0 && g.G.down > 0; }), 'a punch from the screen knocks blocks out');
  const t = await pg.evaluate(() => { const g = __giant; g.reset(); g.goTo('village'); const L = [...g.active].filter(l => l.ny >= 3 && !l.taper).sort((a, b) => b.total - a.total)[0], n = L.total, d0 = g.G.down; for (let z = 0; z < L.nz; z++) for (let x = 0; x < L.nx; x++) g.strike(L.x - L.fw / 2 + (x + .5) * L.bw, L.bh / 2, L.z - L.fd / 2 + (z + .5) * L.bd, 2, 20, 0, 0);
    const hit = g.G.down - d0; g.simulate(.1); const fell = n - L.left, t0 = performance.now(); g.simulate(14); const ms = (performance.now() - t0) / 840, s = g.stats(); g.goTo('harlem'); g.simulate(.5); const away = !L.occ; g.goTo('village'); g.simulate(.5); return { n, hit, fell, ms, awake: s.awake, loose: s.loose, away, still: L.left, i: L.i }; });
  ok(t.hit < t.n && t.fell === t.n, 'a building with its street floor knocked out (' + t.hit + ' blocks) falls whole (' + t.fell + ' of ' + t.n + ')');
  ok(t.awake === 0 && t.loose >= t.n, 'its rubble comes down and goes to sleep'); ok(t.ms < 1.5, 'a step of the fall costs ' + t.ms.toFixed(3) + ' ms');
  ok(t.away && t.still === 0, 'gone to Harlem and back, that building is still down');
  const w = await pg.evaluate(() => { const g = __giant; g.reset(); g.goTo('midtown'); let n = 0; for (const L of [...g.active]) for (let z = 0; z < L.nz; z++) for (let x = 0; x < L.nx; x++) g.strike(L.x - L.fw / 2 + (x + .5) * L.bw, L.bh / 2, L.z - L.fd / 2 + (z + .5) * L.bd, 2, 15, 0, 5); const t0 = performance.now(); g.simulate(3); const ms = (performance.now() - t0) / 180; g.simulate(25); return { ms, s: g.stats() }; });
  ok(w.s.down > 800 && w.ms < 8, 'every building round you in Midtown knocked down at once (' + w.s.down + ' blocks) costs ' + w.ms.toFixed(2) + ' ms a step'); ok(w.s.loose <= 660 && w.s.awake === 0, 'and the rubble kept is capped (' + w.s.loose + ')');
  const sky = await pg.evaluate(() => { const g = __giant; g.setHour(13); const day = [g.G.day, g.CU.uNight.value]; g.setHour(23); const night = [g.G.day, g.CU.uNight.value]; g.setWx('rain'); const wx = g.G.wx; g.setWx('clear'); g.setHour(14); return { day, night, wx }; });
  const lf = await pg.evaluate(async () => { const g = __giant; g.reset(); g.goTo('lawn'); for (let i = 0; i < 60 && g.life.near.length < 20; i++) await new Promise(r => setTimeout(r, 250)); const near = g.life.near.length, t = g.life.near[0], l0 = g.G.debris.length, u0 = g.stats().used; g.strike(t.x, 6, t.z, 6, 20, 0, 0); const made = g.G.debris.length - l0; g.life.stand(); const gone = !g.life.near.some(q => q.i === t.i); g.simulate(8); const s = g.stats(); g.reset(); return { kinds: g.life.kinds, near, made, gone, awake: s.awake, w: g.where(), trees: g.TR.length }; });
  ok(lf.kinds >= 10 && lf.trees > 6000 && lf.near >= 20 && lf.w[1] === 'CENTRAL PARK', 'in Central Park ' + lf.near + ' of ' + lf.trees + " trees stand round you clump by clump, THE MARKET's own in " + lf.kinds + ' kinds');
  ok(lf.made >= 4 && lf.gone && lf.awake === 0, 'a struck tree comes apart into ' + lf.made + ' small blocks that fall and lie still, and it is gone');
  ok(sky.day[0] > .9 && sky.day[1] < .1 && sky.night[0] < .1 && sky.night[1] > .9 && sky.wx === 'rain', 'the clock turns day to night (the windows light) and the weather changes');
  const fg = await pg.evaluate(() => { const g = __giant; g.setWx('fog'); const f = g.hazeAt(g.LOOK.far); g.setWx('clear'); return f; }); ok(fg > .97, 'in fog the far city is gone (' + (fg * 100).toFixed(0) + '% of it)');
  ok(await until(pg, () => __giant.TEX.n === 4), 'the four photographed surfaces arrive (brick, plaster, asphalt, paving)');
  await pg.evaluate(() => { __giant.reset(); __giant.goTo('harlem'); }); ok(await until(pg, () => __giant.stats().wires > 300 && __giant.stats().poles > 20), 'in Harlem the wires hang from pole to pole');
  const pw = await pg.evaluate(() => { const g = __giant, s = g.stats(), p = g.PWR[3]; g.strike(p.x, 5, p.z, 3, 10, 0, 0); return { poles: s.poles, wires: s.wires, down: g.G.polesDown }; });
  ok(pw.down === 1 && await until(pg, q => { const s = __giant.stats(); return s.poles === q.poles - 1 && s.wires < q.wires; }, pw), 'a struck pole comes down and takes its wires with it');
  await pg.close();

  const vr = await b.newPage({ viewport: { width: 640, height: 360 } }); watch(vr);
  await vr.addInitScript(fs.readFileSync(require.resolve('iwer/build/iwer.js'), 'utf8') + ';window.__xrd=new IWER.XRDevice(IWER.metaQuest3);window.__xrd.installRuntime({forceInstall:true});window.__xrd.position.set(0,1.6,0);');
  await vr.goto(URL + '&at=village'); ok(await until(vr, () => window.__giant && !document.getElementById('vr').hidden), 'in a headset PLAY IN VR shows');
  await vr.click('#vr'); ok(await until(vr, () => __giant.renderer.xr.isPresenting && __giant.G.t > .6 && __giant.G.view > 1), 'the session starts');
  const v0 = await vr.evaluate(() => { const g = __giant, s = g.stats(), inv = g.rig.matrixWorld.clone().invert(), c = g.renderer.xr.getCamera().cameras[0]; let best = null, bd = 1e9; for (const L of g.active) { const d = Math.hypot(L.x - g.head.x, L.z - g.head.z); if (d < bd && d > 25) { bd = d; best = L; } } const p = new g.head.constructor(best.x, Math.min(best.h * .5, 60), best.z).applyMatrix4(inv); return { s, best: p.toArray(), head: g.head.y, scale: c ? Math.hypot(c.matrixWorldInverse.elements[0], c.matrixWorldInverse.elements[1], c.matrixWorldInverse.elements[2]) : 0 }; });
  ok(v0.head > 80 && v0.head < 120 && Math.abs(v0.scale * 60 - 1) < .05, 'your eyes are ' + v0.head.toFixed(0) + ' m up and the city is a sixtieth its size to them');
  ok(v0.s.calls <= 76 && v0.s.tris < 560000, 'both eyes and the shadows draw it in ' + v0.s.calls + ' calls and ' + v0.s.tris + ' triangles');
  await vr.evaluate(t => __xrd.controllers.right.position.set(0, t[1], 0), v0.best); await vr.waitForTimeout(400);
  for (let i = 0; i <= 12; i++) { await vr.evaluate(([t, k]) => __xrd.controllers.right.position.set(t[0] * k * 1.25, t[1], t[2] * k * 1.25), [v0.best, i / 12]); await vr.waitForTimeout(40); }
  ok(await until(vr, () => __giant.G.down > 0), 'a fist swung through a building knocks blocks out'); ok(await until(vr, () => __giant.stats().awake === 0 && __giant.G.debris.length > 0), 'and they come to rest');
  const x0 = await vr.evaluate(() => __giant.rig.position.toArray()); await vr.evaluate(() => __xrd.controllers.left.updateAxis('thumbstick', 'y-axis', -1));
  ok(await until(vr, p => Math.hypot(__giant.rig.position.x - p[0], __giant.rig.position.z - p[2]) > 15, x0), 'the left stick walks'); await vr.evaluate(() => __xrd.controllers.left.updateAxis('thumbstick', 'y-axis', 0));
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); srv.close(); if (fails.length) { console.log(fails.length + ' failed'); process.exit(1); } console.log('all ok');
})();
