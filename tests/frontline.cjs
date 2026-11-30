// THE TABLETOP FRONTLINE CHECK: node tests/frontline.cjs [dist/frontline.html]. On a screen the menu shows, PLAY ON THIS SCREEN starts a battle of two bases that runs and in which a unit queued is built; then in an emulated Quest 3 (IWER) ENTER VR and ENTER MIXED REALITY each start the headset's session and the battle.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const fails = [], ok = (c, m) => { if (!c) { fails.push(m); console.log((process.env.GITHUB_ACTIONS ? '::error title=frontline::' : 'FAIL ') + m); } else console.log('ok   ' + m); };
const PAGE = path.resolve(process.argv[2] || 'dist/frontline.html');
const srv = require('http').createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(fs.readFileSync(PAGE)); });
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const URL = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch({ ...(process.env.PWCHROME ? { executablePath: process.env.PWCHROME } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const errs = [], watch = pg => pg.on('pageerror', e => errs.push(e.message.slice(0, 300)));
  const until = (pg, fn, arg) => pg.waitForFunction(fn, arg, { polling: 50, timeout: 90000 }).then(() => true, () => false);

  const pg = await b.newPage({ viewport: { width: 1280, height: 720 } }); watch(pg);
  await pg.goto(URL); ok(await until(pg, () => window.__game && document.getElementById('bFlat').offsetParent !== null), 'the page starts on its menu');
  ok(await pg.evaluate(() => { const t = new Set(__game.ents.map(e => e.team)); return __game.ents.length >= 10 && t.size === 2; }), 'two sides stand on the table');
  await pg.click('#bFlat'); ok(await until(pg, () => __game.state().time > 1 && !__game.state().over), 'PLAY ON THIS SCREEN starts the battle');
  const built = await pg.evaluate(() => { const G = __game, me = G.players()[0], n0 = G.ents.filter(e => e.team === 0 && e.type === 'harvester').length, c0 = me.credits, T = Object.keys(G.BTN || {}); let r; try { r = G.queueUnit(0, 'harvester'); } catch (e) { r = String(e); } for (let i = 0; i < 1200 && G.ents.filter(e => e.team === 0 && e.type === 'harvester').length === n0; i++) G.sim(1 / 30); return { n0, n1: G.ents.filter(e => e.team === 0 && e.type === 'harvester').length, c0, c1: me.credits, t: G.state().time, T: T.slice(0, 20), r: String(r).slice(0, 80), types: [...new Set(G.ents.map(e => e.type))] }; });
  ok(built.t > 2, 'the battle steps without the picture (' + built.t.toFixed(0) + ' s)');
  ok(built.n1 > built.n0, 'a harvester queued is paid for and built (' + built.n0 + ' to ' + built.n1 + ', ' + built.c0 + ' to ' + Math.round(built.c1) + ' credits)');
  await pg.close();

  for (const [mode, btn] of [['VR', '#bVR'], ['mixed reality', '#bAR']]) {
    const vr = await b.newPage({ viewport: { width: 1280, height: 720 } }); watch(vr);
    await vr.addInitScript(fs.readFileSync(require.resolve('iwer/build/iwer.js'), 'utf8') + ';window.__xrd=new IWER.XRDevice(IWER.metaQuest3);window.__xrd.installRuntime({forceInstall:true});window.__xrd.position.set(0,1.6,0);');
    await vr.goto(URL); await until(vr, () => window.__game && document.querySelector('#bVR').offsetParent !== null);
    await vr.click(btn); ok(await until(vr, () => navigator.xr && __game.state().time > 1 && document.getElementById('menu').hidden), mode + ': its button starts the battle');
    const t0 = (await vr.evaluate(() => __game.state().time)); ok(await until(vr, t0 => __game.state().time > t0 + .5, t0), mode + ': the battle runs on the headset\'s frames');
    await vr.close();
  }
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); srv.close(); console.log(fails.length ? fails.length + ' FAILED' : 'ALL OK'); process.exit(fails.length ? 1 : 0);
})();
