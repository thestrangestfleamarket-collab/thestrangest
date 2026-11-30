// THE CINDERWAR CHECK: node tests/cinderwar.cjs [dist/cinderwar.html] [shots dir]. The menu shows; a war starts on a land six times CINDERWATCH's with its rivers, falls, pits, forest and mines, the same from both corners; the mouse selects, orders, places a building and trains; then two computer commanders play a whole war with no error.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const fails = [], ok = (c, m) => { if (!c) { fails.push(m); console.log((process.env.GITHUB_ACTIONS ? '::error title=cinderwar::' : 'FAIL ') + m); } else console.log('ok   ' + m); };
const PAGE = path.resolve(process.argv[2] || 'dist/cinderwar.html'), OUT = process.argv[3];
const srv = require('http').createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(fs.readFileSync(PAGE)); });
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const URL = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch({ ...(process.env.PWCHROME ? { executablePath: process.env.PWCHROME } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const errs = [], watch = pg => pg.on('pageerror', e => errs.push(e.message.slice(0, 300)));
  const until = (pg, fn, arg) => pg.waitForFunction(fn, arg, { polling: 50, timeout: 120000 }).then(() => true, () => false);
  const shot = async (pg, n) => { if (OUT) { fs.mkdirSync(OUT, { recursive: true }); await pg.screenshot({ path: path.join(OUT, n + '.png') }); } };

  const pg = await b.newPage({ viewport: { width: 1280, height: 720 } }); watch(pg);
  await pg.goto(URL + '#seed=5&noscale'); ok(await until(pg, () => window.__war && !document.getElementById('menu').hidden), 'the menu shows: a land and a level to pick');
  await pg.click('#mgo'); ok(await until(pg, () => __war.S && __war.R.fade >= 1), 'MARCH starts a war');
  const land = await pg.evaluate(() => { const L = __war.W.L, c = new Array(10).fill(0); for (const k of L.kind) c[k]++; let asym = 0; for (let o = 0; o < L.N * L.N; o++) if (L.kind[o] !== L.kind[L.N * L.N - 1 - o]) asym++; return { area: L.N * L.N, c, asym, falls: L.falls.length, inner: L.falls.filter(f => !f.edge).length, pits: L.pits.length, lakes: L.lakes.length, trees: L.trees.length, mines: L.mines.length, ruins: L.ruins.length, hi: Math.max(...L.HG), lo: Math.min(...L.HG), sea: (() => { for (let k = 0; k < L.N; k++) for (const [x, z] of [[-L.H + .6, -L.H + k + .5], [L.H - .6, -L.H + k + .5], [-L.H + k + .5, -L.H + .6], [-L.H + k + .5, L.H - .6]]) if (L.heightAt(x, z) > L.SEA) return false; return true; })() }; });
  ok(land.area >= 6 * 36 * 36 * .99, 'the land is six times CINDERWATCH\'s board (' + land.area + ' against ' + 36 * 36 + ')');
  ok(land.falls >= 2 && land.inner >= 2 && land.sea && land.pits >= 2 && land.lakes >= 3 && land.trees > 500 && land.mines >= 6 && land.hi - land.lo > 8 && land.c[1] > 200, 'it has hills and cliffs, two rivers with falls that run down to the sea all round it, lakes, pits, dense forest and mines');
  ok(land.asym === 0, 'it is the same land from both corners');
  ok(await pg.evaluate(() => { const S = __war.S, k = S.builds.filter(b => b.type === 'keep'); return k.length === 2 && k[0].x > 26 && k[0].z > 26 && k[1].x < -26 && k[1].z < -26 && S.units.filter(u => u.owner === 0).length === 5 && S.units.filter(u => u.owner === 1).length === 5; }), 'each side starts with a keep in its corner and five workers');
  await pg.waitForTimeout(600);
  const at = (what) => pg.evaluate(what => { const S = __war.S, o = [0, 0]; let p; if (what === 'worker') { const u = S.units.find(u => u.owner === 0 && u.seen); p = [u.x, u.r.y + .7, u.z, u.id]; } else if (what === 'keep') { const k = S.builds.find(b => b.owner === 0 && b.type === 'keep'); p = [k.x, k.y + 1, k.z, k.id]; } else p = what; __war.toScreen(p[0], p[1], p[2], o); return [o[0], o[1], p[3]]; }, what);
  await pg.evaluate(() => { __war.W.paused = true; });
  let p = await at('worker'); await pg.mouse.click(p[0], p[1]); ok(await pg.evaluate(id => __war.UI.sel.length === 1 && __war.UI.sel[0] === id, p[2]), 'a click selects a worker');
  const free = await pg.evaluate(() => { const S = __war.S, k = S.builds.find(b => b.owner === 0 && b.type === 'keep'); for (let r = 6; r < 12; r++) for (let a = 0; a < 6.3; a += .4) { const x = k.x - Math.abs(Math.cos(a)) * r, z = k.z - Math.abs(Math.sin(a)) * r; if (!S.canPlace(0, 'barracks', x, z)) return [x, __war.W.L.heightAt(x, z), z]; } return null; });
  ok(!!free, 'there is ground by the keep to build on'); p = await at(free);
  await pg.mouse.click(p[0], p[1], { button: 'right' }); ok(await pg.evaluate(() => { const u = __war.S.byId.get(__war.UI.sel[0]); return u.ord && u.ord.t === 'move'; }), 'a right click on the ground sends it there');
  await pg.mouse.move(100, 120); await pg.mouse.down(); await pg.mouse.move(700, 400, { steps: 4 }); await pg.mouse.move(1180, 600, { steps: 4 }); await pg.mouse.up();
  ok(await pg.evaluate(() => __war.UI.sel.length >= 4), 'a dragged box selects the troops in it');
  await pg.keyboard.press('q'); ok(await pg.evaluate(() => __war.UI.placing === 'barracks'), 'Q arms the first build card');
  await pg.mouse.click(p[0], p[1]); ok(await pg.evaluate(() => __war.S.builds.some(b => b.owner === 0 && b.type === 'barracks') && __war.S.players[0].gold === 170 && !__war.UI.placing), 'a click places the barracks and takes its cost');
  p = await at('keep'); await pg.keyboard.press('Escape'); await pg.mouse.click(p[0], p[1]); ok(await pg.evaluate(id => __war.UI.selB === id, p[2]), 'a click selects the keep');
  await pg.keyboard.press('q'); ok(await pg.evaluate(() => __war.S.builds.find(b => b.owner === 0 && b.type === 'keep').queue.length === 1 && __war.S.players[0].gold === 120), 'Q on the keep\'s card queues a worker');
  await pg.evaluate(() => { __war.W.paused = false; __war.simulate(60); });
  ok(await pg.evaluate(() => { const S = __war.S; return S.units.filter(u => u.owner === 0).length >= 6 && S.players[0].mined > 100 && S.builds.find(b => b.owner === 0 && b.type === 'barracks').done; }), 'a minute on: the worker is trained, gold comes in, the barracks stands');
  await pg.waitForTimeout(500); await shot(pg, '01-base'); await pg.close();

  const au = await b.newPage({ viewport: { width: 1280, height: 720 } }); watch(au);
  await au.goto(URL + '#seed=11&go&auto&noscale&land=frost'); ok(await until(au, () => window.__war && __war.S && __war.R.fade >= 1), 'a war of two computer commanders starts');
  let res = null; for (let k = 0; k < 26 && !(res && res.over); k++) res = await au.evaluate(() => { __war.simulate(60); const S = __war.S; return { t: S.t, over: S.over, n: S.units.length, b: S.builds.length, kills: S.players.map(p => p.kills), mined: S.players.map(p => p.mined) }; });
  ok(res.kills[0] > 10 && res.kills[1] > 10 && res.mined[0] > 2000 && res.mined[1] > 2000, 'both dig, build and fight (' + JSON.stringify(res) + ')');
  ok(!!res.over || res.t > 1500, 'the war ends with a keep razed, or is still fought after twenty-five minutes');
  await au.waitForTimeout(800); await shot(au, '02-war'); await au.close();
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); srv.close(); console.log(fails.length ? fails.length + ' FAILED' : 'all ok'); process.exit(fails.length ? 1 : 0);
})();
