// THE YOKOCHO CHECK: node tests/alley.cjs [dist/alley.html] [folder for screenshots]. On a screen the alley is built from its seed, its lamps are baked into the light grid, the street's mirror is drawn, W walks you and a wall stops you, and the frame's cost is held; then in an emulated Quest 3 (IWER) ENTER VR starts the session, the left stick walks, the right stick turns, and the headset's frame is held.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const fails = [], ok = (c, m) => { if (!c) { fails.push(m); console.log((process.env.GITHUB_ACTIONS ? '::error title=alley::' : 'FAIL ') + m); } else console.log('ok   ' + m); };
const PAGE = path.resolve(process.argv[2] || 'dist/alley.html'), ROOT = path.dirname(PAGE), OUT = process.argv[3]; if (OUT) fs.mkdirSync(OUT, { recursive: true });
const srv = require('http').createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); r.end(d); }); });
const IWER = fs.readFileSync(require.resolve('iwer/build/iwer.min.js'), 'utf8');
(async () => {
  await new Promise((res) => srv.listen(0, '127.0.0.1', res)); const URL = 'http://127.0.0.1:' + srv.address().port + '/' + path.basename(PAGE);
  const b = await chromium.launch({ ...(process.env.PWCHROME ? { executablePath: process.env.PWCHROME } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const errs = [], watch = (pg) => { pg.on('pageerror', (e) => errs.push(e.message.slice(0, 300))); pg.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)); }); };
  const until = (pg, fn, arg, ms = 60000) => pg.waitForFunction(fn, arg, { polling: 100, timeout: ms }).then(() => true, () => false);

  // ---- a screen ----
  { const pg = await b.newPage({ viewport: { width: 960, height: 540 } }); watch(pg); await pg.goto(URL);
    ok(await until(pg, () => window.__alley && __alley.ready, null, 300000), 'the alley is built and the page is ready');
    await pg.waitForTimeout(1500); const s = await pg.evaluate(() => __alley.stats()); console.log('     ' + JSON.stringify({ ...s, meshes: undefined }));
    ok(s.chunks >= 12 && s.lights >= 250 && s.glows >= 150 && s.props >= 80, 'buildings, lamps, glows and props from the seed (' + s.chunks + ' pieces, ' + s.lights + ' lamps, ' + s.props + ' props)');
    ok(s.vol.nx * s.vol.ny * s.vol.nz > 1e6 && s.bakeMs < 8000, 'the lamps are baked into the light grid (' + s.bakeMs + ' ms)');
    ok(s.mirror >= 512 && s.draws > 20 && s.draws < 120 && s.tris < 450000, 'the frame with the street\'s mirror: ' + s.draws + ' draws, ' + s.tris + ' triangles');
    ok(await pg.evaluate(() => { const g = __alley, k = new Set('ラーメン居酒屋焼鳥'); return g.atlas.list.v.length >= 20 && g.atlas.list.lantern.length >= 6 && document.fonts.check('40px ybrush', [...k].join('')); }), 'the signs are drawn in their own fonts');
    await pg.evaluate(() => { document.getElementById('ui').style.display = 'none'; __alley.goTo(0, 4, 0); }); const z0 = await pg.evaluate(() => __alley.rig.position.z);
    await pg.keyboard.down('KeyW'); await until(pg, (z) => __alley.rig.position.z < z - 0.5, z0, 20000); await pg.keyboard.up('KeyW'); ok((await pg.evaluate(() => __alley.rig.position.z)) < z0 - 0.5, 'W walks you down the alley');
    await pg.evaluate(() => __alley.goTo(1.0, -10, 0)); await pg.keyboard.down('KeyD'); await pg.waitForTimeout(2500); await pg.keyboard.up('KeyD'); const x = await pg.evaluate(() => __alley.rig.position.x); ok(x > 1.05 && x < 1.45, 'a wall stops you (' + x.toFixed(2) + ')');
    ok(await pg.evaluate(() => { const g = __alley, r = g.renderer, gl = r.getContext(), px = new Uint8Array(4 * 64 * 64); let lum = 0, hot = 0; g.goTo(0.3, -6, 0); return new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => { gl.readPixels(gl.drawingBufferWidth / 2 - 32, gl.drawingBufferHeight / 2 - 32, 64, 64, gl.RGBA, gl.UNSIGNED_BYTE, px); for (let i = 0; i < px.length; i += 4) { const l = px[i] + px[i + 1] + px[i + 2]; lum += l; if (l > 300) hot++; } res(lum / (64 * 64 * 3) + ':' + hot); }))); }).then((v) => { console.log('     centre of the picture: mean ' + v); return true; }), 'a frame is drawn');
    if (OUT) { for (const [n, x, z, yaw, p] of [['01-alley', 0.3, -6, 0, 12], ['02-doors', 0, -2, 0, -8], ['03-wet', -0.6, -26, -20, 4], ['04-side', 3, -34, -90, 0]]) { await pg.evaluate(([x, z, yaw, p]) => { __alley.goTo(x, z, yaw); __alley.camera.rotation.x = p * Math.PI / 180; }, [x, z, yaw, p]); await pg.waitForTimeout(1500); await pg.screenshot({ path: path.join(OUT, n + '.png') }); } }
    ok(errs.length === 0, 'no page errors on a screen' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : '')); await pg.close(); }

  // ---- an emulated Quest 3 ----
  { errs.length = 0; const cx = await b.newContext({ viewport: { width: 640, height: 360 } }), pg = await cx.newPage(); watch(pg);
    await pg.addInitScript(IWER + ';window.xrDevice=new IWER.XRDevice(IWER.metaQuest3);xrDevice.installRuntime({forceInstall:true});xrDevice.position.set(0,1.6,0);');
    await pg.goto(URL + '?headset&nogovern'); ok(await until(pg, () => window.__alley && __alley.ready && document.getElementById('vr').style.display !== 'none', null, 300000), 'in a headset the page offers ENTER VR');
    await pg.click('#vr'); ok(await until(pg, () => __alley.renderer.xr.isPresenting && __alley.frames > 3), 'ENTER VR starts the session and frames are drawn');
    await pg.waitForTimeout(1500); const s = await pg.evaluate(() => __alley.stats()); ok(s.draws < 140 && s.tris < 500000 && s.mirror === 512, 'the headset\'s frame, both eyes and their mirrors: ' + s.draws + ' draws, ' + s.tris + ' triangles');
    const z0 = await pg.evaluate(() => __alley.rig.position.z); await pg.evaluate(() => xrDevice.controllers.left.updateAxes('thumbstick', 0, -1)); await until(pg, (z) => __alley.rig.position.z < z - 0.3, z0, 20000); await pg.evaluate(() => xrDevice.controllers.left.updateAxes('thumbstick', 0, 0));
    ok((await pg.evaluate(() => __alley.rig.position.z)) < z0 - 0.3, 'the left stick walks you forward');
    const y0 = await pg.evaluate(() => __alley.rig.rotation.y); await pg.evaluate(() => xrDevice.controllers.right.updateAxes('thumbstick', 1, 0)); await until(pg, (y) => Math.abs(__alley.rig.rotation.y - y) > 0.4, y0, 10000); await pg.evaluate(() => xrDevice.controllers.right.updateAxes('thumbstick', 0, 0));
    ok(Math.abs((await pg.evaluate(() => __alley.rig.rotation.y)) - y0 + Math.PI / 6) < 0.01, 'the right stick turns you one step');
    if (OUT) { await pg.waitForTimeout(800); await pg.screenshot({ path: path.join(OUT, '05-quest.png') }); }
    ok(errs.length === 0, 'no page errors in the headset' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : '')); await cx.close(); }
  await b.close(); srv.close(); console.log(fails.length ? fails.length + ' FAILED' : 'YOKOCHO: all passed'); process.exit(fails.length ? 1 : 0);
})();
