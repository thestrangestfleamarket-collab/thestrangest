// THE MARKET IN MINIATURE'S CHECK: node tests/mini.cjs [dist/mini.html] [folder for screenshots]. The model comes and is cheap to draw; on a screen the map is dragged, zoomed about the pointer (never past the whole map or the closest look), turned and set back, names thin out; then an emulated Quest 3 in passthrough: the table stands before you, two grips zoom and turn the map, one slides it, a trigger carries the table, the stick zooms.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const fails = [], ok = (c, m) => { if (!c) { fails.push(m); console.log((process.env.GITHUB_ACTIONS ? '::error title=mini::' : 'FAIL ') + m); } else console.log('ok   ' + m); };
const PAGE = path.resolve(process.argv[2] || 'dist/mini.html'), ROOT = path.dirname(PAGE), OUT = process.argv[3]; if (OUT) fs.mkdirSync(OUT, { recursive: true });
const srv = require('http').createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); r.end(d); }); });
const IWER = fs.readFileSync(require.resolve('iwer/build/iwer.min.js'), 'utf8');

(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const URL = 'http://127.0.0.1:' + srv.address().port + '/' + path.basename(PAGE);
  const b = await chromium.launch({ ...(process.env.PWCHROME ? { executablePath: process.env.PWCHROME } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errs = [], watch = pg => { pg.on('pageerror', e => errs.push(e.message.slice(0, 300))); pg.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)); }); };
  const drawn = (pg, n = 2) => pg.evaluate(async n => { const f = __mini.frames; while (__mini.frames < f + n) await new Promise(r => setTimeout(r, 30)); }, n);
  const st = pg => pg.evaluate(() => { const m = __mini, S = m.S; return { z: S.z, fit: S.fit, yaw: S.yaw, at: [S.at.x, S.at.y], tris: m.tris, calls: m.calls, tags: m.TAGS.filter(t => t.visible).length, all: m.TAGS.length, tp: m.table.position.toArray(), ts: m.table.scale.x, ty: m.table.rotation.y }; });

  // ---- on a screen ----
  { const pg = await b.newPage({ viewport: { width: 960, height: 600 } }); watch(pg); await pg.goto(URL); await pg.evaluate(() => __mini.ready); await drawn(pg, 3);
    const a = await st(pg); ok(a.tris > 100000 && a.tris < 700000 && a.calls < 45, 'the model is there and cheap: ' + a.tris + ' triangles in ' + a.calls + ' draws');
    ok(Math.abs(a.z - a.fit) < 1e-9 && a.all > 10 && a.tags > 0 && a.tags < a.all, 'it starts as the whole map, with the names that have room (' + a.tags + ' of ' + a.all + ')');
    if (OUT) await pg.screenshot({ path: path.join(OUT, 'whole.png') });
    const m0 = await pg.evaluate(() => __mini.modelAt(...__mini.under(430, 330))); await pg.mouse.move(430, 330); for (let i = 0; i < 6; i++) await pg.mouse.wheel(0, -300); await drawn(pg);
    const c = await st(pg), m1 = await pg.evaluate(() => __mini.modelAt(...__mini.under(430, 330)));
    ok(c.z > a.z * 5 && Math.hypot(m1[0] - m0[0], m1[1] - m0[1]) < 1, 'the wheel zooms in on what is under the pointer (' + (c.z / a.z).toFixed(1) + ' times)'); ok(c.tags > 0, 'zoomed in, names still show');
    for (let i = 0; i < 30; i++) await pg.mouse.wheel(0, -600); await drawn(pg); const d = await st(pg); ok(Math.abs(d.z - 1 / 18) < 1e-6, 'the closest look is 1:18');
    if (OUT) { await pg.evaluate(() => { __mini.O.el = 0.35; __mini.O.d = 1.3; }); await drawn(pg, 3); await pg.screenshot({ path: path.join(OUT, 'close.png') }); }
    await pg.mouse.move(480, 330); await pg.mouse.down(); await pg.mouse.move(540, 360, { steps: 4 }); await pg.mouse.up(); await drawn(pg); const e = await st(pg);
    ok(Math.hypot(e.at[0] - d.at[0], e.at[1] - d.at[1]) > 0.2 && e.z === d.z, 'a drag slides the map');
    await pg.keyboard.press('q'); await drawn(pg); ok(Math.abs((await st(pg)).yaw - 0.1) < 1e-6, 'Q turns it');
    for (let i = 0; i < 40; i++) await pg.mouse.wheel(0, 600); await drawn(pg); ok(Math.abs((await st(pg)).z - a.fit) < 1e-9, 'zoomed out it stops at the whole map');
    await pg.click('#zin'); await pg.click('#names'); await drawn(pg); const f = await st(pg); ok(f.z > a.fit && f.tags === 0, 'the + button zooms, the names button hides the names');
    await pg.click('#reset'); await drawn(pg); const g = await st(pg); ok(g.z === a.fit && g.yaw === 0, 'the whole-map button sets it back');
    ok(await pg.evaluate(() => document.getElementById('ar').disabled), 'with no headset the room button is off'); await pg.close(); }

  // ---- an emulated Quest 3, in passthrough ----
  { const ctx = await b.newContext({ viewport: { width: 960, height: 600 } }), pg = await ctx.newPage(); watch(pg);
    await pg.addInitScript(IWER + ';window.xrDevice=new IWER.XRDevice(IWER.metaQuest3);xrDevice.installRuntime({forceInstall:true});xrDevice.position.set(0,1.6,0);');
    await pg.goto(URL); await pg.evaluate(() => __mini.ready); await pg.waitForFunction(() => !document.getElementById('ar').disabled, null, { timeout: 30000 });
    ok(/ROOM/.test(await pg.textContent('#ar')), 'a headset that can show the room is offered it'); await pg.click('#ar'); await pg.waitForFunction(() => __mini.renderer.xr.isPresenting && !__mini.XR.place, null, { timeout: 30000 }); await drawn(pg, 3);
    const a = await st(pg); ok(__near(a.tp, [0, 1.0, -0.85], 0.06) && a.ts === 1, 'the table stands before you at waist height: ' + a.tp.map(v => v.toFixed(2)));
    ok(await pg.evaluate(() => __mini.XR.mode === 'immersive-ar' && __mini.renderer.getClearAlpha() === 0), 'the room shows round it (passthrough, nothing drawn behind)');
    const put = (l, r) => pg.evaluate(([l, r]) => { const c = xrDevice.controllers; if (l) c.left.position.set(...l); if (r) c.right.position.set(...r); }, [l, r]), btn = (h, k, v) => pg.evaluate(([h, k, v]) => xrDevice.controllers[h].updateButtonValue(k, v), [h, k, v]);
    // two grips over the table, drawn apart: the map zooms; turned: it turns
    await put([-0.1, 1.1, -0.85], [0.1, 1.1, -0.85]); await drawn(pg); await btn('left', 'squeeze', 1); await btn('right', 'squeeze', 1); await drawn(pg, 4);
    await put([-0.3, 1.1, -0.85], [0.3, 1.1, -0.85]); await drawn(pg, 4); const c = await st(pg); ok(Math.abs(c.z / a.z - 3) < 0.15 && __near(c.tp, a.tp, 1e-6), 'two grips drawn apart zoom the map (' + (c.z / a.z).toFixed(2) + ' times), the table stays');
    await put([-0.3, 1.1, -0.65], [0.3, 1.1, -1.05]); await drawn(pg, 4); const d = await st(pg); ok(Math.abs(d.yaw - c.yaw) > 0.4, 'turned about each other they turn it');
    await put([-0.1, 1.1, -0.65], [0.1, 1.1, -0.95]); await drawn(pg, 4); await btn('left', 'squeeze', 0); await drawn(pg, 3);
    // one grip slides it
    const e = await st(pg); await put(null, [0.25, 1.1, -0.85]); await drawn(pg, 4); const f = await st(pg); ok(Math.hypot(f.at[0] - e.at[0], f.at[1] - e.at[1]) > 5 && f.z === e.z, 'one grip slides the map'); await btn('right', 'squeeze', 0); await drawn(pg, 2);
    // a trigger carries the table
    await put(null, [0.1, 1.0, -0.8]); await drawn(pg); await btn('right', 'trigger', 1); await drawn(pg, 4); await put(null, [0.4, 1.2, -0.6]); await drawn(pg, 4); const g = await st(pg);
    ok(__near(g.tp, [a.tp[0] + 0.3, a.tp[1] + 0.2, a.tp[2] + 0.2], 0.02) && g.z === f.z, 'a trigger carries the table'); await btn('right', 'trigger', 0); await drawn(pg, 2);
    // the right stick zooms out to the whole map and no further
    await pg.evaluate(() => xrDevice.controllers.right.updateAxes('thumbstick', 0, 1)); await pg.waitForFunction(() => Math.abs(__mini.S.z - __mini.S.fit) < 1e-9, null, { timeout: 60000 }).catch(() => {}); const h = await st(pg); ok(Math.abs(h.z - h.fit) < 1e-9, 'the right stick zooms out, to the whole map');
    await pg.evaluate(() => xrDevice.controllers.right.updateAxes('thumbstick', 0, 0));
    if (OUT) await pg.screenshot({ path: path.join(OUT, 'headset.png') });
    await pg.evaluate(() => __mini.renderer.xr.getSession().end()); await pg.waitForFunction(() => !__mini.renderer.xr.isPresenting, null, { timeout: 20000 }); await drawn(pg, 2); const k = await st(pg); ok(__near(k.tp, [0, 0, 0], 1e-6), 'leaving the headset puts the table back on the screen'); await ctx.close(); }

  ok(!errs.length, 'no errors on the page' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); srv.close(); console.log(fails.length ? fails.length + ' FAILED' : 'ALL OK'); process.exit(fails.length ? 1 : 0);
})();
function __near(a, b, e) { return a.every((v, i) => Math.abs(v - b[i]) <= e); }
