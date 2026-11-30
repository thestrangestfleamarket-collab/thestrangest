// THE EMBER BOWL CHECK: node tests/ember.cjs [dist/ember.html] [folder for pictures]. On a screen: a play is called from the board, snapped with the key and played to the whistle; the menu changes the night and what it does to the game; the wheel comes in close. Then in an emulated Quest 3 (IWER), in VR and in passthrough: the field is a table before you, a controller's ray on the board calls a play, A snaps it, ON THE GRASS stands you life size behind your side, the stick shrinks it back to a table.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const fails = [], ok = (c, m) => { if (!c) { fails.push(m); console.log((process.env.GITHUB_ACTIONS ? '::error title=ember::' : 'FAIL ') + m); } else console.log('ok   ' + m); };
const PAGE = path.resolve(process.argv[2] || 'dist/ember.html'), OUT = process.argv[3];
const srv = require('http').createServer((q, r) => { if (q.url.split('#')[0].split('?')[0] !== '/') { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'text/html' }); r.end(fs.readFileSync(PAGE)); });
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const URL = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch({ ...(process.env.PWCHROME ? { executablePath: process.env.PWCHROME } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const errs = [], watch = pg => pg.on('pageerror', e => errs.push(e.message.slice(0, 300)));
  const until = (pg, fn, arg) => pg.waitForFunction(fn, arg, { polling: 50, timeout: 120000 }).then(() => true, () => false);
  const shot = async (pg, n) => { if (OUT) { fs.mkdirSync(OUT, { recursive: true }); await pg.screenshot({ path: path.join(OUT, n + '.png') }); } };
  const GO = '#seed=3&noko=1&noscale=1';

  const pg = await b.newPage({ viewport: { width: 640, height: 360 } }); watch(pg);
  await pg.goto(URL + GO, { timeout: 180000, waitUntil: 'domcontentloaded' }); ok(await until(pg, () => window.__ember && __ember.sim.phase === 'call' && __ember.G.t > .5), 'the page starts and asks for a play');
  ok(await pg.evaluate(() => document.getElementById('xr').hidden), 'with no headset the headset buttons stay hidden');
  ok(await pg.evaluate(() => __ember.STAD.crowd.length === 8 && __ember.PK.torso && __ember.PK.dig.length === 10 && __ember.EXTRA.length === 16 && __ember.STAD.people > 3000), 'the stadium, its crowd, the two sides, the officials and the benches are built');
  await pg.evaluate(() => { __ember.click('tab:SHORT'); __ember.click('play:' + FB.OFFENSE.findIndex(p => p.name === 'CURLS')); });
  ok(await until(pg, () => __ember.sim.phase === 'pre' && __ember.sim.play.name === 'CURLS'), 'a play picked from the board lines both sides up'); await shot(pg, 'ember-01-lined-up');
  await pg.keyboard.press('Space'); ok(await until(pg, () => __ember.sim.phase === 'live'), 'the key snaps the ball');
  ok(await until(pg, () => __ember.ST.some(s => s.pose === 'run') && __ember.ST.some(s => s.pose === 'block')), 'men run and men block'); await shot(pg, 'ember-02-live');
  ok(await pg.evaluate(() => { const e = __ember, s = e.sim, r = s.team(0).filter(p => p.elig)[0]; return e.press(r.x, r.z) && (e.release(), true); }) && await until(pg, () => __ember.sim.thrown || __ember.sim.phase !== 'live'), 'a press by a receiver throws to him');
  ok(await pg.evaluate(() => { for (let i = 0; i < 600 && __ember.sim.phase === 'live'; i++) __ember.simulate(.1); return __ember.sim.phase !== 'live' && __ember.sim.stats.plays === 1; }), 'the play runs to the whistle');
  ok(await pg.evaluate(() => { const e = __ember; e.click('menu'); e.click('night:1'); const r = e.G.menu && e.G.night === 1 && e.sim.wx.wet > .5; e.click('menu'); return r && !e.G.menu; }), 'the menu makes it a night of snow, and the ball wet');
  ok(await pg.evaluate(() => { __ember.click('view:field'); return __ember.G.zoom > 3; }) && await until(pg, () => __ember.CAM.zoom > 4), 'UP CLOSE brings the picture in'); await pg.waitForTimeout(1500); await shot(pg, 'ember-03-close');
  await pg.close();

  for (const [mode, btn] of [['VR', '#xrvr'], ['passthrough', '#xrar']]) {
    const vr = await b.newPage({ viewport: { width: 640, height: 360 } }); watch(vr);
    await vr.addInitScript(fs.readFileSync(require.resolve('iwer/build/iwer.js'), 'utf8') + ';window.__xrd=new IWER.XRDevice(IWER.metaQuest3);window.__xrd.installRuntime({forceInstall:true});window.__xrd.position.set(0,1.6,0);');
    await vr.goto(URL + GO, { timeout: 180000, waitUntil: 'domcontentloaded' }); ok(await until(vr, btn => window.__ember && !document.querySelector(btn).hidden, btn), mode + ': its button shows in a headset');
    await vr.click(btn); ok(await until(vr, () => __ember.XR.on && __ember.XR.placed && __ember.R.renderer.xr.isPresenting), mode + ': the session starts');
    ok(await vr.evaluate(() => { const X = __ember.XR; return Math.abs(X.pos.z + .95) < .05 && X.pos.y > .9 && X.pos.y < 1.05 && X.panel.visible && X.view === 'table' && Math.abs(X.scale - 1 / 64) < 1e-6; }), mode + ': the field is a table before you, the board behind it');
    ok(await vr.evaluate(m => __ember.R.renderer.getClearAlpha() === (m === 'VR' ? 1 : 0), mode), mode + (mode === 'VR' ? ': the dark is drawn round the table' : ': the room shows round the table'));
    await vr.evaluate(() => { const X = __ember.XR, c = __xrd.controllers.right, o = new THREE.Vector3(.2, 1.3, -.2), bt = __ember.UI.btns.find(q => q.id.startsWith('play:')), t = new THREE.Vector3(((bt.x + bt.w / 2) / X.W - .5) * X.PW, (.5 - (bt.y + bt.h / 2) / X.H) * X.PH, 0).applyMatrix4(X.panel.matrix);
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(o, t, new THREE.Vector3(0, 1, 0))); c.position.set(o.x, o.y, o.z); c.quaternion.set(q.x, q.y, q.z, q.w); });
    ok(await until(vr, () => __ember.UI.mx >= 0), mode + ': the ray lands on a play on the board');
    await vr.evaluate(() => __xrd.controllers.right.updateButtonValue('trigger', 1)); await vr.waitForTimeout(250); await vr.evaluate(() => __xrd.controllers.right.updateButtonValue('trigger', 0));
    ok(await until(vr, () => __ember.sim.phase === 'pre'), mode + ': the trigger calls it');
    await vr.evaluate(() => __xrd.controllers.right.updateButtonValue('a-button', 1)); ok(await until(vr, () => __ember.sim.phase === 'live'), mode + ': A snaps the ball'); await vr.evaluate(() => __xrd.controllers.right.updateButtonValue('a-button', 0)); await shot(vr, 'ember-04-' + mode + '-table');
    await vr.evaluate(() => { for (let i = 0; i < 600 && __ember.sim.phase === 'live'; i++) __ember.simulate(.1); __ember.click('view:field'); });
    ok(await until(vr, () => { const X = __ember.XR, h = new THREE.Vector3().setFromMatrixPosition(__ember.R.renderer.xr.getCamera().matrixWorld), s = __ember.sim; const m = .9144 / .42, man = __ember.sim.P[0], top = __ember.ST[0] && 1.46 * 1.25; return Math.abs(X.scale - m) < 1e-6 && X.view === 'field' && h.y * m > 1.3 && h.y * m < 1.9 && Math.abs(h.z) < 1.5 && (s.los * .42 - h.x) * s.dir(0) * m > 6 && top > 1.7 && top < 1.95; }), mode + ': ON THE GRASS stands you on a field a yard to the yard, eyes at a man\'s height, nine yards behind your line'); await vr.waitForTimeout(800); await shot(vr, 'ember-05-' + mode + '-grass');
    await vr.evaluate(() => __xrd.controllers.right.updateAxis('thumbstick', 'y-axis', 1)); ok(await until(vr, () => __ember.XR.scale < 1.2 && __ember.XR.view === 'table'), mode + ': the stick pulled back shrinks it toward a table again'); await vr.evaluate(() => __xrd.controllers.right.updateAxis('thumbstick', 'y-axis', 0));
    await vr.evaluate(() => __ember.XR.leave()); ok(await until(vr, () => !__ember.XR.on && !__ember.R.renderer.xr.isPresenting), mode + ': leaving gives the screen back');
    await vr.close();
  }
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); srv.close(); if (fails.length) { console.log(fails.length + ' failed'); process.exit(1); } console.log('all ok');
})();
