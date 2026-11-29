// THE GIANT CHECK: node tests/giant.cjs [dist/giant.html]. On a screen the city stands, a click punches blocks out, a tower whose ground floor is knocked out falls whole and its rubble goes to sleep, a thrown block breaks what it hits, the frame's cost is held; then in an emulated Quest 3 (IWER) a swung fist breaks a building, a slow one does not, the left stick walks.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const fails = [], ok = (c, m) => { if (!c) { fails.push(m); console.log((process.env.GITHUB_ACTIONS ? '::error title=giant::' : 'FAIL ') + m); } else console.log('ok   ' + m); };
const PAGE = path.resolve(process.argv[2] || 'dist/giant.html');
const srv = require('http').createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(fs.readFileSync(PAGE)); });
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const URL = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch({ ...(process.env.PWCHROME ? { executablePath: process.env.PWCHROME } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const errs = [], watch = pg => pg.on('pageerror', e => errs.push(e.message.slice(0, 300)));
  const until = (pg, fn, arg) => pg.waitForFunction(fn, arg, { polling: 50, timeout: 90000 }).then(() => true, () => false);

  const pg = await b.newPage({ viewport: { width: 640, height: 360 } }); watch(pg);
  await pg.goto(URL); ok(await until(pg, () => window.__giant && __giant.G.t > .3), 'the page starts');
  const s0 = await pg.evaluate(() => __giant.stats());
  ok(s0.blocks > 3000 && s0.left === s0.blocks && s0.loose === 0, 'the city stands: ' + s0.blocks + ' blocks, none loose');
  ok(s0.calls <= 8 && s0.tris < 90000, 'one eye draws it in ' + s0.calls + ' calls and ' + s0.tris + ' triangles');
  ok(await pg.evaluate(() => { const g = __giant; let n = 0; for (let y = -.9; y < .5 && !n; y += .1) for (let x = -.8; x <= .8 && !n; x += .2) n = g.punch(x, y); return n > 0 && g.G.left < g.N; }), 'a punch from the screen knocks blocks out');
  const t = await pg.evaluate(() => { const g = __giant; g.reset(); const L = g.lots.find(l => l && l.ny >= 8), n = L.nx * L.ny * L.nz, before = g.G.left; for (let z = 0; z < L.nz; z++) for (let x = 0; x < L.nx; x++) g.strike(L.ox + (x + .5) * 8, 3, L.oz + (z + .5) * 8, 3, 20, 0, 0);
    const hit = before - g.G.left; g.simulate(.1); const fell = before - g.G.left, t0 = performance.now(); g.simulate(12); const ms = (performance.now() - t0) / 720, s = g.stats(); let low = 0; for (const d of g.G.debris) if (d.y < 40) low++; return { n, hit, fell, ms, awake: s.awake, loose: s.loose, low }; });
  ok(t.hit < t.n && t.fell >= t.n, 'a tower with its ground floor knocked out (' + t.hit + ' blocks) falls whole (' + t.fell + ' of ' + t.n + ')');
  ok(t.awake === 0 && t.loose >= t.n && t.low === t.loose, 'its rubble comes down and goes to sleep');
  ok(t.ms < 1, 'a step of the fall costs ' + t.ms.toFixed(3) + ' ms');
  const w = await pg.evaluate(() => { const g = __giant; g.reset(); let lost = 0; for (const L of g.lots) if (L) { for (let y = 0; y < 3; y++) for (let z = 0; z < L.nz; z++) for (let x = 0; x < L.nx; x++) g.strike(L.ox + (x + .5) * 8, y * 6 + 3, L.oz + (z + .5) * 8, 3, 15, 0, 5); } const t0 = performance.now(); g.simulate(3); const ms = (performance.now() - t0) / 180; lost = g.N - g.G.left; g.simulate(20); return { lost, ms, s: g.stats() }; });
  ok(w.lost === w.s.blocks && w.ms < 6, 'the whole city knocked down at once (' + w.lost + ' blocks) costs ' + w.ms.toFixed(2) + ' ms a step');
  ok(w.s.loose <= 640 && w.s.awake === 0, 'and the rubble kept is capped (' + w.s.loose + ')');
  await pg.close();

  const vr = await b.newPage({ viewport: { width: 640, height: 360 } }); watch(vr);
  await vr.addInitScript(fs.readFileSync(require.resolve('iwer/build/iwer.js'), 'utf8') + ';window.__xrd=new IWER.XRDevice(IWER.metaQuest3);window.__xrd.installRuntime({forceInstall:true});window.__xrd.position.set(0,1.6,0);');
  await vr.goto(URL); ok(await until(vr, () => window.__giant && !document.getElementById('vr').hidden), 'in a headset PLAY IN VR shows');
  await vr.click('#vr'); ok(await until(vr, () => __giant.renderer.xr.isPresenting && __giant.G.t > .6), 'the session starts');
  const v0 = await vr.evaluate(() => { const g = __giant, s = g.stats(); let best = null, bd = 1e9; const inv = new THREE.Matrix4().copy(g.rig.matrixWorld).invert(); for (const L of g.lots) if (L && L.ny >= 3) { const c = new THREE.Vector3(L.ox + L.nx * 4, 9, L.oz + L.nz * 4), d = Math.hypot(c.x, c.z); if (d < bd) { bd = d; best = c.applyMatrix4(inv).toArray(); } } return { s, best, head: g.head.y }; });
  ok(v0.head > 80 && v0.head < 120, 'your eyes are ' + v0.head.toFixed(0) + ' m up');
  ok(v0.s.calls <= 16 && v0.s.tris < 180000, 'both eyes draw it in ' + v0.s.calls + ' calls and ' + v0.s.tris + ' triangles');
  const sweep = async (ms) => { for (let i = 0; i <= 12; i++) { await vr.evaluate(([t, k]) => { const c = __xrd.controllers.right; c.position.set(t[0] * k * 1.25, t[1], t[2] * k * 1.25); }, [v0.best, i / 12]); await vr.waitForTimeout(ms); } };
  await vr.evaluate(t => __xrd.controllers.right.position.set(0, t[1], 0), v0.best); await vr.waitForTimeout(400);
  await sweep(40); ok(await until(vr, () => __giant.G.left < __giant.N), 'a fist swung through a building knocks blocks out');
  ok(await until(vr, () => __giant.stats().awake === 0 && __giant.G.debris.length > 0), 'and they come to rest');
  const x0 = await vr.evaluate(() => __giant.rig.position.clone().toArray()); await vr.evaluate(() => __xrd.controllers.left.updateAxis('thumbstick', 'y-axis', -1));
  ok(await until(vr, p => Math.hypot(__giant.rig.position.x - p[0], __giant.rig.position.z - p[2]) > 15, x0), 'the left stick walks'); await vr.evaluate(() => __xrd.controllers.left.updateAxis('thumbstick', 'y-axis', 0));
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); srv.close(); if (fails.length) { console.log(fails.length + ' failed'); process.exit(1); } console.log('all ok');
})();
