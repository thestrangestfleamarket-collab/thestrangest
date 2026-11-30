// THE PLANE CHECK: node tests/plane.cjs [folder for screenshots]. What a passenger may send, cut to size; then the website's own worker (wrangler dev): /plane starts for anyone and its files come, two pages are aboard one aircraft, each sees the other, the first aboard is the pilot flying and the second follows the aircraft's state and takes over when the first leaves; then an emulated Quest 3 enters VR and walks
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), os = require('os'), { spawn } = require('child_process'), { pathToFileURL } = require('url');
const fails = [], ok = (c, m) => { if (!c) { fails.push(m); console.log((process.env.GITHUB_ACTIONS ? '::error title=plane::' : 'FAIL ') + m); } else console.log('ok   ' + m); };
const ROOT = path.resolve(__dirname, '..'), OUT = process.argv[2], PORT = 8797, O = 'http://127.0.0.1:' + PORT; if (OUT) fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const { PLANE: P } = await import(pathToFileURL(path.join(ROOT, 'worker/plane.js')));
  { const c = P.clean({ p: [1, 2, 3], yw: 9e9, st: 5, hue: 4, x: 'no', fs: { px: 1, gear: true, scen: 'cruise', bad: {}, alt: 'high' } });
    ok(c.p.join() === '1,2,3' && c.yw === 1000 && c.st === 1 && c.hue === 1 && !('x' in c) && c.fs.px === 1 && c.fs.gear === true && c.fs.scen === 'cruise' && !('bad' in c.fs) && !('alt' in c.fs), 'what a passenger sends is cut to size');
    ok(P.clean([1]) === null && P.clean('x') === null && !('p' in P.clean({ p: ['a', 1, 2] })) && P.clean({}).fs === null, 'and nonsense is dropped'); }
  const CFG = path.join(ROOT, '.site-wrangler.jsonc'); fs.writeFileSync(CFG, fs.readFileSync(path.join(ROOT, 'wrangler.jsonc'), 'utf8').replace(/^\s*"ai"\s*:\s*\{[^}]*\},?\s*$/m, '')); process.on('exit', () => { try { fs.unlinkSync(CFG); } catch (e) {} });
  const w = spawn('npx', ['wrangler', 'dev', '-c', CFG, '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'DEV_AUTH:1', '--show-interactive-dev-session=false', '--persist-to', fs.mkdtempSync(path.join(os.tmpdir(), 'plane-'))], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
  let log = ''; w.stdout.on('data', d => log += d); w.stderr.on('data', d => log += d);
  const stop = () => { try { process.kill(-w.pid, 'SIGKILL'); } catch (e) { try { w.kill('SIGKILL'); } catch (_) {} } }; process.on('exit', stop);
  let up = false; for (let i = 0; i < 120 && !up; i++) { await new Promise(r => setTimeout(r, 1000)); try { up = (await fetch(O + '/plane', { redirect: 'manual' })).status === 200; } catch (e) {} }
  ok(up, 'the worker starts and /plane is the page'); if (!up) { console.log(log.slice(-1500)); stop(); process.exit(1); }
  ok((await fetch(O + '/plane-assets/stars.json')).status === 200 && (await fetch(O + '/plane-assets/sfx/cabin_loop.mp3')).status === 200, '/plane-assets/ hands out its files');
  const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], launch = () => chromium.launch({ ...(process.env.PWCHROME ? { executablePath: process.env.PWCHROME } : {}), args: ARGS });
  const errs = [], till = (pg, f, a) => pg.waitForFunction(f, a, { timeout: 240000, polling: 250 }).then(() => true).catch(() => false);
  const open = async (init) => { const b = await launch(), pg = await b.newPage({ viewport: { width: 320, height: 200 } }); pg.on('pageerror', e => errs.push(e.message.slice(0, 300))); pg.on('console', m => { if (m.type() === 'error' && /module failed/.test(m.text())) errs.push(m.text().slice(0, 300)); });
    if (init) await pg.addInitScript(init); await pg.goto(O + '/plane?clouds=slices'); await pg.waitForFunction(() => window.__frames > 3 && window.__app && __app.net && __app.flight && __app.player, null, { timeout: 600000, polling: 250 }); return pg; };
  const A = await open(); ok(await till(A, () => __app.net.connected && __app.net.host), 'the first page boards and is the pilot flying');
  const B = await open(); ok(await till(A, () => __app.net.count === 2) && await till(B, () => __app.net.count === 2 && !__app.net.host && __sys.state.guest), 'two pages at /plane are aboard one aircraft, the second a passenger');
  ok(await till(B, () => { const f = [...__app.net.peers.values()][0]; return f && f.seen && f.g.visible; }), 'the passenger sees the pilot\'s figure');
  await A.evaluate(() => { __sys.state.tod = 12; __sys.state.hdgSel = 123; }); ok(await till(B, () => __sys.state.tod === 12 && __sys.state.hdgSel === 123), 'the pilot\'s aircraft is the passenger\'s too');
  ok(await B.evaluate(() => { const s = __sys.state, a = s.ap, g = s.gear, f = s.flaps; __app.flight.setAP(!a); __app.flight.gearLever(); __app.flight.flapStep(1); return s.ap === a && s.gear === g && s.flaps === f; }), 'a passenger\'s hands do not move the controls');
  if (OUT) await B.screenshot({ path: path.join(OUT, 'plane-two.png') });
  await A.context().browser().close(); ok(await till(B, () => __app.net.count === 1 && __app.net.host && !__sys.state.guest), 'the pilot leaves and the passenger is the pilot flying'); await B.context().browser().close();
  // an emulated Quest 3
  const V = await open(fs.readFileSync(require.resolve('iwer/build/iwer.min.js'), 'utf8') + ';window.__xrd=new IWER.XRDevice(IWER.metaQuest3);window.__xrd.installRuntime({forceInstall:true});window.__xrd.position.set(0,1.7,0);');
  ok(await V.evaluate(() => !document.getElementById('vr').disabled), 'ENTER VR is offered to a headset'); await V.click('#vr');
  ok(await till(V, () => __app.renderer.xr.isPresenting), 'the headset enters VR'); const f0 = await V.evaluate(() => window.__frames), p0 = await V.evaluate(() => __app.rig.position.toArray());
  ok(await till(V, f0 => window.__frames > f0 + 3, f0), 'and frames are drawn in it');
  await V.evaluate(() => __xrd.controllers.left.updateAxes('thumbstick', 0, -1)); await till(V, f0 => window.__frames > f0 + 12, f0); await V.evaluate(() => __xrd.controllers.left.updateAxes('thumbstick', 0, 0));
  const p1 = await V.evaluate(() => __app.rig.position.toArray()); ok(Math.hypot(p1[0] - p0[0], p1[2] - p0[2]) > .02, 'the left stick walks (' + Math.hypot(p1[0] - p0[0], p1[2] - p0[2]).toFixed(2) + ' m)');
  const hy = () => V.evaluate(() => { const v = new __app.THREE.Vector3(); __app.camera.getWorldPosition(v); return v.y; }), fr = async n => { const f = await V.evaluate(() => window.__frames); await till(V, f => window.__frames > f, f + n); };
  const y0 = await hy(); await V.evaluate(() => __xrd.position.set(0, 0.9, 0)); await fr(4); const y1 = await hy(); ok(y0 - y1 > .7 && !(await V.evaluate(() => __app.player.P.oob)), 'ducking lowers your view (' + (y0 - y1).toFixed(2) + ' m)');
  await V.evaluate(() => __xrd.position.set(0, 0.03, 0)); await fr(8); ok(await V.evaluate(() => __app.player.P.oob), 'a head through the floor is OUT OF BOUNDS'); await V.evaluate(() => __xrd.position.set(0, 1.7, 0)); await fr(8); ok(!(await V.evaluate(() => __app.player.P.oob)), 'and back in the cabin it clears');
  await V.evaluate(() => __xrd.controllers.right.updateButtonValue('a-button', 1)); ok(await V.waitForFunction(() => __app.player.P.jy > 0, null, { timeout: 60000, polling: 'raf' }).then(() => true).catch(() => false), 'A jumps'); await V.evaluate(() => __xrd.controllers.right.updateButtonValue('a-button', 0));
  ok(await V.evaluate(() => __app.perf.level >= 1 && __app.renderer.info.render.triangles < 1400000), 'the headset draws the lighter picture (' + await V.evaluate(() => __app.renderer.info.render.triangles) + ' triangles for both eyes)');
  if (OUT) await V.screenshot({ path: path.join(OUT, 'plane-vr.png') }); await V.context().browser().close();
  ok(!errs.length, 'no errors on the pages' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  stop(); console.log(fails.length ? fails.length + ' FAILED' : 'ALL OK'); process.exit(fails.length ? 1 : 0);
})();
