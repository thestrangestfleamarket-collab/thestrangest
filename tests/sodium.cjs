// THE SODIUM LOOP CHECK: node tests/sodium.cjs [dist/sodium.html]. On a screen the garage shows, a shift starts, the clock runs down and the car drives off under the throttle; then in an emulated Quest 3 (IWER) DRIVE IN VR shows, starts the headset's session and the shift.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const fails = [], ok = (c, m) => { if (!c) { fails.push(m); console.log((process.env.GITHUB_ACTIONS ? '::error title=sodium::' : 'FAIL ') + m); } else console.log('ok   ' + m); };
const PAGE = path.resolve(process.argv[2] || 'dist/sodium.html');
const srv = require('http').createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(fs.readFileSync(PAGE)); });
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const URL = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch({ ...(process.env.PWCHROME ? { executablePath: process.env.PWCHROME } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const errs = [], watch = pg => pg.on('pageerror', e => errs.push(e.message.slice(0, 300)));
  const until = (pg, fn, arg) => pg.waitForFunction(fn, arg, { polling: 50, timeout: 90000 }).then(() => true, () => false);
  const press = (pg, id) => pg.evaluate(id => document.getElementById(id).click(), id);

  const pg = await b.newPage({ viewport: { width: 1280, height: 720 } }); watch(pg);
  await pg.goto(URL); ok(await until(pg, () => window.__loop && __loop.G.mode === 'select' && __loop.G.t > .2), 'the page starts in the garage');
  ok(await pg.evaluate(() => document.getElementById('btnVR').offsetParent === null), 'with no headset DRIVE IN VR stays hidden');
  await press(pg, 'start'); ok(await until(pg, () => __loop.G.mode === 'drive' && __loop.G.time > 0), 'START THE SHIFT starts the shift and its clock');
  const run = await pg.evaluate(() => { const L = __loop, t0 = L.G.time, u0 = L.P.u; L.sim(4, () => { L.input.gas = 1; }); return { dt: t0 - L.G.time, v: L.P.v, du: L.P.u - u0 }; });
  ok(run.dt > 3 && run.dt < 5, 'four seconds simulated take four off the clock (' + run.dt.toFixed(2) + ')');
  ok(run.v > 3 && run.du !== 0, 'under the throttle the car drives off along the loop (' + run.v.toFixed(1) + ' m/s)');
  await pg.close();

  const vr = await b.newPage({ viewport: { width: 1280, height: 720 } }); watch(vr);
  await vr.addInitScript(fs.readFileSync(require.resolve('iwer/build/iwer.js'), 'utf8') + ';window.__xrd=new IWER.XRDevice(IWER.metaQuest3);window.__xrd.installRuntime({forceInstall:true});window.__xrd.position.set(0,1.6,0);');
  await vr.goto(URL); ok(await until(vr, () => window.__loop && document.getElementById('btnVR').offsetParent !== null), 'in a headset DRIVE IN VR shows');
  await press(vr, 'btnVR'); ok(await until(vr, () => __loop.renderer.xr.isPresenting && __loop.G.mode === 'drive'), 'it starts the headset\'s session and the shift');
  const t0 = await vr.evaluate(() => __loop.G.t); ok(await until(vr, t0 => __loop.G.t > t0 + .5, t0), 'the game runs on the headset\'s frames');
  await vr.close();
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); srv.close(); console.log(fails.length ? fails.length + ' FAILED' : 'ALL OK'); process.exit(fails.length ? 1 : 0);
})();
