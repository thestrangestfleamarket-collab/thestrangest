// THE RACE CHECK: node tests/race.cjs [dist/race.html]. LIVING ROOM GRAND PRIX starts on a screen with the kit's cars, every circuit is laid clear of the walls and furniture, a headset's room report becomes a room, a car driven by the page's own driver finishes three laps among the others, the keys drive and reverse, the driver view turns on; then in an emulated Quest 3 the passthrough session starts, a room is found, B starts the race, the trigger drives and A shrinks you into the car; no page errors.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const fails = [], ok = (c, m) => { if (!c) { fails.push(m); console.log((process.env.GITHUB_ACTIONS ? '::error title=race::' : 'FAIL ') + m); } else console.log('ok   ' + m); };
const PAGE = path.resolve(process.argv[2] || 'dist/race.html'), ROOT = path.dirname(PAGE), TYPES = { html: 'text/html', json: 'application/json', ogg: 'audio/ogg' };
const srv = require('http').createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream' }); r.end(d); }); });
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const URL = 'http://127.0.0.1:' + srv.address().port + '/' + path.basename(PAGE);
  const b = await chromium.launch({ ...(process.env.PWCHROME ? { executablePath: process.env.PWCHROME } : {}), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--autoplay-policy=no-user-gesture-required'] });
  const errs = [], watch = pg => pg.on('pageerror', e => errs.push(e.message.slice(0, 300)));
  const until = (pg, fn, arg) => pg.waitForFunction(fn, arg, { polling: 50, timeout: 60000 }).then(() => true, () => false);
  const pg = await b.newPage({ viewport: { width: 640, height: 400 } }); watch(pg);
  await pg.goto(URL); ok(await until(pg, () => !!window.__race), 'the page loads');
  ok(await until(pg, () => __race.G.cars && __race.karts.every(k => k.mesh.userData.wheels)), 'the four kit cars are fetched and stand on the grid');
  const R = (f, a) => pg.evaluate(f, a);
  const clear = () => { const g = __race, T = g.T, o = {}; let min = 1e9; for (let i = 0; i < 200; i++) { g.toRoom(g.place, T.px[i], T.pz[i], o); min = Math.min(min, g.grid.clear(o.x, o.z)); } return min >= 0.028 * g.place.scale; };
  ok(await R(`(() => { const clear = ${clear}; for (let i = 0; i < 6; i++) { __race.chooseCircuit(i); if (!clear() || __race.place.scale < 1.5) return false; } __race.chooseCircuit(0); return true; })()`), 'each of the six circuits is laid whole on free floor, at least 1.5 m across');
  ok(await R(`(() => { const g = __race, sq = (x, z, w, d) => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
    const r = g.roomFrom([{ poly: sq(0, 0, 5, 4), y: 0.01, label: 'floor' }, { poly: sq(0, 0, 5, 4), y: 2.6, label: 'ceiling' }], [{ pts: sq(-1.6, -1.4, 1.8, 0.9), lo: 0, hi: 0.8, label: 'couch' }, { pts: sq(1.9, 1.5, 0.8, 0.8), lo: 0.02, hi: 0.5, label: 'table' }, { pts: sq(0, 0, 5, 4), lo: 0, hi: 2.6, label: 'global mesh' }]);
    if (!r || r.obstacles.length !== 2) return false; g.setRoom(r); const clear = ${clear}; return g.room.source === 'scan' && clear(); })()`), "a headset's floor, couch and table become a room, and the circuit is laid clear of them");
  await R(() => { const g = __race; g.G.auto = true; g.startRace(); g.simulate(3.2); });
  ok(await R(() => __race.state === 'race'), 'START RACE counts down three seconds and the race is on');
  ok(await R(() => { const g = __race; for (let i = 0; i < 200 && g.state !== 'finished'; i++) g.simulate(1); return g.state === 'finished' && g.result.pos >= 1 && g.result.pos <= 4 && g.result.time > 30; }), 'a car on the page\'s own driver finishes three laps within 200 s');
  console.log('     race ' + await R(() => JSON.stringify({ result: __race.result, laps: __race.karts.map(k => +(k.total / 200).toFixed(2)) })));
  ok(await R(() => __race.karts.every(k => isFinite(k.veh.pos.x + k.veh.pos.y + k.veh.pos.z) && Math.abs(k.veh.pos.y) < 2 && k.total > 200)), 'every car is on the ground and has run more than a lap');
  await R(() => { const g = __race; g.G.auto = false; g.toEdit(); g.startRace(); g.simulate(3.2); g.keys.ArrowUp = true; g.simulate(2.5); });
  ok(await R(() => __race.player.veh.fwdSpeed > 4), 'the up key drives your car off the line');
  await R(() => { const g = __race; g.keys.ArrowUp = false; g.keys.ArrowDown = true; g.simulate(6); });
  ok(await R(() => __race.player.veh.gear === 'R' && __race.player.veh.fwdSpeed < -1), 'the down key brakes it, then reverses');
  await R(() => { __race.keys.ArrowDown = false; }); await pg.keyboard.press('KeyV');
  ok(await R(() => __race.view === 'fp'), 'V is the driver view'); await pg.waitForTimeout(400);
  if (process.argv[3]) { fs.mkdirSync(process.argv[3], { recursive: true }); await pg.screenshot({ path: path.join(process.argv[3], 'race-driver.png') }); await pg.keyboard.press('KeyV'); await pg.waitForTimeout(400); await pg.screenshot({ path: path.join(process.argv[3], 'race-room.png') }); }
  await pg.close();

  const vr = await b.newPage({ viewport: { width: 320, height: 180 } }); watch(vr);
  await vr.addInitScript(fs.readFileSync(require.resolve('iwer/build/iwer.js'), 'utf8') + ';window.__xrd=new IWER.XRDevice(IWER.metaQuest3);window.__xrd.installRuntime({forceInstall:true});window.__xrd.position.set(0,1.6,0);');
  await vr.goto(URL); ok(await until(vr, () => !!window.__race && !document.getElementById('btnAR').hidden), 'a Quest 3 is offered ENTER AR'); await vr.click('#btnAR');
  ok(await until(vr, () => __race.inAR && __race.room.source !== 'pending' && __race.room.source !== 'sim'), 'the passthrough session starts and, with no room scan, a patch of floor in front of you is used');
  const V = (f, a) => vr.evaluate(f, a), tap = async (h, id) => { await V(([h, id]) => __xrd.controllers[h].updateButtonValue(id, 1), [h, id]); await vr.waitForTimeout(250); await V(([h, id]) => __xrd.controllers[h].updateButtonValue(id, 0), [h, id]); await vr.waitForTimeout(150); };
  await V(() => { window.__s0 = __race.place.scale; __xrd.controllers.left.updateAxes('thumbstick', 0, -1); });
  ok(await until(vr, () => __race.place.scale > __s0 * 1.15), 'the left stick pushed up makes the track bigger');
  await V(() => __xrd.controllers.left.updateAxes('thumbstick', 0, 0)); await tap('right', 'a-button');
  ok(await until(vr, () => Math.abs(__race.place.scale - __s0) < 0.01), 'A fits it to the room again');
  await tap('right', 'b-button'); ok(await until(vr, () => __race.state === 'race'), 'B starts the race');
  await V(() => __xrd.controllers.right.updateButtonValue('trigger', 1));
  ok(await until(vr, () => __race.player.veh.fwdSpeed > 4), 'the right trigger drives your car');
  await tap('right', 'a-button'); ok(await until(vr, () => __race.view === 'fp' && !__race.renderer.xr.getCamera().position.equals({ x: 1e9, y: 0, z: 0 })), 'A shrinks you into the car');
  await tap('right', 'b-button'); ok(await until(vr, () => __race.state === 'edit' && __race.view === 'ar'), 'B goes back to setting the track');
  await vr.close();
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); srv.close(); console.log(fails.length ? fails.length + ' FAILED' : 'ALL OK'); process.exit(fails.length ? 1 : 0);
})();
