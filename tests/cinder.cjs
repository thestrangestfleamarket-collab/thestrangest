// THE CINDERWATCH CHECK: node tests/cinder.cjs [dist/cinder.html]. On a screen the commander holds the keep by itself and a click on a pad opens the build menu; then in an emulated Quest 3 (IWER), in VR and in passthrough: the table is put before you, a controller's ray on a pad opens the menu, its ray on the board behind the table builds a tower, a grip moves the table, a stick sizes it, and leaving gives the screen back.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const fails = [], ok = (c, m) => { if (!c) { fails.push(m); console.log((process.env.GITHUB_ACTIONS ? '::error title=cinder::' : 'FAIL ') + m); } else console.log('ok   ' + m); };
const PAGE = path.resolve(process.argv[2] || 'dist/cinder.html'), OUT = process.argv[3];
const srv = require('http').createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(fs.readFileSync(PAGE)); });
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const URL = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch({ ...(process.env.PWCHROME ? { executablePath: process.env.PWCHROME } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const errs = [], watch = pg => pg.on('pageerror', e => errs.push(e.message.slice(0, 300)));
  const until = (pg, fn, arg) => pg.waitForFunction(fn, arg, { polling: 50, timeout: 90000 }).then(() => true, () => false);
  const shot = async (pg, n) => { if (OUT) { fs.mkdirSync(OUT, { recursive: true }); await pg.screenshot({ path: path.join(OUT, n + '.png') }); } };
  // a dozen headset frames with the head leant and turned: how often the board goes to the GPU, the point lights and shadow casters, the most shadow maps drawn in a frame, how far the board moved in the room
  const xrFrames = (pg, g) => pg.evaluate(async g => {
    const W = window[g], r = W.R.renderer, gl = r.getContext(), hud = document.getElementById('hud'), s = r.xr.getSession(), X = W.XR, p0 = X.panel.position.clone(), ti = gl.texImage2D, ts = gl.texSubImage2D, sr = r.shadowMap.render;
    let ups = 0, frames = 0, sh = 0, maxSh = 0;
    gl.texImage2D = function (...a) { if (a.includes(hud)) ups++; return ti.apply(this, a); }; gl.texSubImage2D = function (...a) { if (a.includes(hud)) ups++; return ts.apply(this, a); };
    r.shadowMap.render = function (ls) { for (const l of ls) if (l.castShadow && l.visible && l.shadow.needsUpdate && l.intensity > 0) sh += l.isPointLight ? 6 : 1; return sr.apply(this, arguments); };
    __xrd.position.set(.2, 1.55, .1); __xrd.quaternion.set(0, .2588, 0, .9659);
    await new Promise(done => { const f = () => { maxSh = Math.max(maxSh, sh); sh = 0; if (++frames < 13) s.requestAnimationFrame(f); else done(); }; s.requestAnimationFrame(f); });
    gl.texImage2D = ti; gl.texSubImage2D = ts; r.shadowMap.render = sr; __xrd.position.set(0, 1.6, 0); __xrd.quaternion.set(0, 0, 0, 1);
    let pl = 0, cast = 0; W.R.scene.traverseVisible(o => { if (o.isPointLight) pl++; if (o.isLight && o.castShadow) cast++; });
    return { ups, frames: frames - 1, maxSh, pl, cast, moved: X.panel.position.distanceTo(p0) };
  }, g);
  const xrCheap = (h, mode) => ok(h.ups <= h.frames / 2 && h.maxSh <= 1 && h.pl <= 7 && h.cast <= 2 && h.moved < 1e-3, mode + ': a headset frame stays cheap and steady (the board sent to the GPU ' + h.ups + ' times in ' + h.frames + ' frames, ' + h.pl + ' point lights, ' + h.cast + ' shadow casters, at most ' + h.maxSh + ' shadow map a frame) and the board stays put as the head leans and turns (' + h.moved.toFixed(4) + ' m)');

  const pg = await b.newPage({ viewport: { width: 640, height: 360 } }); watch(pg);
  await pg.goto(URL + '#seed=4&ff=40'); ok(await until(pg, () => window.__cw && __cw.G.t > 40.2), 'the page starts and the battle runs');
  ok(await pg.evaluate(() => __cw.G.towers.length > 0 && __cw.G.slain > 0 && __cw.G.lives > 0 && !__cw.UI.manual), 'the commander has built towers and killed monsters by itself');
  ok(await pg.evaluate(() => document.getElementById('xr').hidden), 'with no headset the headset buttons stay hidden');
  const at = await pg.evaluate(() => { const p = __cw.G.B.pads.find(q => !q.tower), s = __cw.UI.proj(p.x, p.y, p.z), d = __cw.R.dpr || 1; return [s.x / d, s.y / d]; });
  await pg.mouse.click(at[0], at[1]); ok(await until(pg, () => __cw.UI.menu && __cw.UI.manual), 'a click on an empty pad opens the build menu and puts you in command');
  await shot(pg, '01-screen'); await pg.close();

  for (const [mode, btn] of [['VR', '#xrvr'], ['passthrough', '#xrar']]) {
    const vr = await b.newPage({ viewport: { width: 640, height: 360 } }); watch(vr);
    await vr.addInitScript(fs.readFileSync(require.resolve('iwer/build/iwer.js'), 'utf8') + ';window.__xrd=new IWER.XRDevice(IWER.metaQuest3);window.__xrd.installRuntime({forceInstall:true});window.__xrd.position.set(0,1.6,0);');
    await vr.goto(URL + '#seed=4&ff=40'); ok(await until(vr, btn => window.__cw && !document.querySelector(btn).hidden, btn), mode + ': its button shows in a headset');
    await vr.click(btn); ok(await until(vr, () => __cw.XR.on && __cw.XR.placed && __cw.R.renderer.xr.isPresenting), mode + ': the session starts');
    ok(await vr.evaluate(() => { const X = __cw.XR; return Math.abs(X.pos.z + .95) < .05 && X.pos.y > .9 && X.pos.y < 1.05 && X.panel.visible && __cw.R.dw === X.W; }), mode + ': the table is put before you below eye height, the board behind it');
    ok(await vr.evaluate(m => __cw.R.renderer.getClearAlpha() === (m === 'VR' ? 1 : 0), mode), mode + (mode === 'VR' ? ': the dark is drawn round the table' : ': nothing is drawn round the table'));
    const aim = (what) => vr.evaluate(what => {
      const X = __cw.XR, c = __xrd.controllers.right, o = new THREE.Vector3(.2, 1.3, -.2); let t;
      if (what === 'pad') { const p = __cw.G.B.pads.find(q => !q.tower); t = new THREE.Vector3(p.x, p.y, p.z).applyMatrix4(new THREE.Matrix4().copy(X.rig.matrixWorld).invert()); }
      else { const bt = __cw.UI.btns[0]; t = new THREE.Vector3(((bt.x + bt.w / 2) / X.W - .5) * X.PW, (.5 - (bt.y + bt.h / 2) / X.H) * X.PH, 0).applyMatrix4(X.panel.matrix); }
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(o, t, new THREE.Vector3(0, 1, 0))); c.position.set(o.x, o.y, o.z); c.quaternion.set(q.x, q.y, q.z, q.w);
    }, what);
    const pull = async () => { await vr.evaluate(() => __xrd.controllers.right.updateButtonValue('trigger', 1)); await vr.waitForTimeout(250); await vr.evaluate(() => __xrd.controllers.right.updateButtonValue('trigger', 0)); };
    await aim('pad'); ok(await until(vr, () => __cw.UI.hover && !__cw.UI.hover.tower), mode + ': the ray on an empty pad lights it');
    await pull(); ok(await until(vr, () => __cw.UI.menu && __cw.UI.manual && __cw.UI.btns.length === 4), mode + ': the trigger opens the build menu on the board');
    const n = await vr.evaluate(() => { __cw.G.gold += 500; return __cw.G.towers.length; });
    await aim('button'); ok(await until(vr, () => __cw.UI.hotBtn && __cw.UI.hotBtn.id === 'barcher'), mode + ': the ray on the board lights a button');
    await pull(); ok(await until(vr, n => __cw.G.towers.length === n + 1 && !__cw.UI.menu, n), mode + ': the trigger on it builds the tower');
    const z0 = await vr.evaluate(() => __cw.XR.pos.x);
    await vr.evaluate(() => __xrd.controllers.right.updateButtonValue('squeeze', 1)); await vr.waitForTimeout(300); await vr.evaluate(() => { const c = __xrd.controllers.right; c.position.set(c.position.x + .2, c.position.y, c.position.z); });
    ok(await until(vr, z => Math.abs(__cw.XR.pos.x - z - .2) < .02, z0), mode + ': a held grip carries the table with the hand'); await vr.evaluate(() => __xrd.controllers.right.updateButtonValue('squeeze', 0));
    const s0 = await vr.evaluate(() => __cw.XR.scale); await vr.evaluate(() => __xrd.controllers.right.updateAxis('thumbstick', 'y-axis', -1));
    ok(await until(vr, s => __cw.XR.scale > s * 1.2, s0), mode + ': the stick pushed forward makes the table larger'); await vr.evaluate(() => __xrd.controllers.right.updateAxis('thumbstick', 'y-axis', 0));
    ok(await vr.evaluate(() => __cw.XR.bars.geometry.drawRange.count >= 0 && __cw.G.lives > 0), mode + ': the battle goes on'); await shot(vr, '02-' + mode);
    xrCheap(await xrFrames(vr, '__cw'), mode);
    await vr.evaluate(() => __cw.XR.leave()); ok(await until(vr, () => !__cw.XR.on && __cw.R.dw === 640 && !__cw.R.renderer.xr.isPresenting), mode + ': leaving gives the screen back');
    await vr.close();
  }
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); srv.close(); if (fails.length) { console.log(fails.length + ' failed'); process.exit(1); } console.log('all ok');
})();
