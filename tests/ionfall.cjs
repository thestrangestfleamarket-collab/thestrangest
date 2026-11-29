// THE IONFALL CHECK: node tests/ionfall.cjs [dist/ionfall.html]. IONFALL ARENA starts on a screen, the bots fight each other and score, a jump pad lifts you onto a tower, a weapon is picked up, your fire frags a bot, a round ends at the frag limit and starts again; then in an emulated Quest 3 the session starts, the stick moves you and the trigger fires; no page errors.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const fails = [], ok = (c, m) => { if (!c) { fails.push(m); console.log((process.env.GITHUB_ACTIONS ? '::error title=ionfall::' : 'FAIL ') + m); } else console.log('ok   ' + m); };
const PAGE = path.resolve(process.argv[2] || 'dist/ionfall.html'), ROOT = path.dirname(PAGE);
const srv = require('http').createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'text/html' }); r.end(d); }); });
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const URL = 'http://127.0.0.1:' + srv.address().port + '/' + path.basename(PAGE);
  const b = await chromium.launch({ ...(process.env.PWCHROME ? { executablePath: process.env.PWCHROME } : {}), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const errs = [], watch = pg => pg.on('pageerror', e => errs.push(e.message.slice(0, 300)));
  const until = (pg, fn, arg) => pg.waitForFunction(fn, arg, { polling: 50, timeout: 60000 }).then(() => true, () => false);
  const pg = await b.newPage({ viewport: { width: 400, height: 240 } }); watch(pg);
  await pg.goto(URL); ok(await until(pg, () => !!window.__ionfall), 'the page loads');
  await pg.click('#btnDesk');
  ok(await until(pg, () => __ionfall.started && __ionfall.player.alive), 'PLAY ON A SCREEN starts a round and you spawn');
  const R = (f, a) => pg.evaluate(f, a);
  await R(() => { const g = __ionfall; g.player.health = 1e6; g.simulate(60); });
  ok(await R(() => __ionfall.ents.filter(e => e.isBot).reduce((s, e) => s + Math.max(0, e.score), 0) >= 1), 'the bots fight each other and score');
  ok(await R(() => __ionfall.ents.every(e => isFinite(e.pos.x + e.pos.y + e.pos.z) && e.pos.y > -1 && Math.abs(e.pos.x) < 28 && Math.abs(e.pos.z) < 28)), 'nobody has left the arena');
  ok(await R(() => { const g = __ionfall, p = g.player; p.pos.copy(g.pads[0].pos); p.vel.set(0, 0, 0); g.simulate(1.6); return p.pos.y > 4.9 && p.onGround; }), 'a jump pad lands you on its tower');
  ok(await R(() => { const g = __ionfall, p = g.player, k = g.pickups.find(q => q.type === 'launcher'); k.active = true; p.pos.copy(g.NODES[k.node]); p.vel.set(0, 0, 0); g.simulate(0.1); return p.has[1] && p.ammo[1] === 10 && p.weapon === 1; }), 'walking over the Launcher takes it');
  await pg.keyboard.press('Digit1'); await pg.mouse.move(200, 120); await pg.mouse.down();
  ok(await R(() => { const g = __ionfall, p = g.player, bot = g.ents[1], s0 = p.score; p.pos.set(-20, 0, 0); p.yaw = 0; p.pitch = 0; p.vel.set(0, 0, 0);
    for (let i = 0; i < 600 && p.score === s0; i++) { if (bot.alive) { bot.pos.set(-20, 0, -4); bot.vel.set(0, 0, 0); } g.simulate(1 / 60); } return p.score === s0 + 1; }), 'holding fire on a bot frags it and scores');
  await pg.mouse.up();
  ok(await R(() => { const g = __ionfall, p = g.player, bot = g.ents[1]; p.has[1] = true; p.ammo[1] = 10; p.weapon = 1; p.health = 100; p.armor = 0; p.pos.set(-20, 0, 0); p.vel.set(0, 0, 0); p.pitch = -1.5; return 1; }) && (await pg.mouse.down(), await R(() => { const g = __ionfall, p = g.player; g.simulate(0.5); return p.health < 100 && p.health > 0 && p.pos.y > 1; })), 'a rocket at your feet hurts and throws you up');
  await pg.mouse.up();
  ok(await R(() => { const g = __ionfall, p = g.player, bot = g.ents[2]; p.weapon = 0; p.pitch = 0; p.score = g.FRAGLIMIT - 1; return 1; }) && (await pg.mouse.down(), await R(() => { const g = __ionfall, p = g.player, bot = g.ents[2]; for (let i = 0; i < 900 && !g.over; i++) { p.pos.set(-20, 0, 0); p.yaw = 0; if (bot.alive) { bot.pos.set(-20, 0, -4); bot.vel.set(0, 0, 0); } g.simulate(1 / 60); } return g.over; })), 'the round ends at the frag limit');
  await pg.mouse.up();
  ok(await R(() => { const g = __ionfall; g.simulate(9); return !g.over && g.ents.every(e => e.score <= 2); }), 'and a new round starts from nothing');
  await pg.close();

  const vr = await b.newPage({ viewport: { width: 320, height: 180 } }); watch(vr);
  await vr.addInitScript(fs.readFileSync(require.resolve('iwer/build/iwer.js'), 'utf8') + ';window.__xrd=new IWER.XRDevice(IWER.metaQuest3);window.__xrd.installRuntime({forceInstall:true});window.__xrd.position.set(0,1.7,0);');
  await vr.goto(URL); await until(vr, () => !!window.__ionfall && !document.getElementById('btnVR').disabled); await vr.click('#btnVR');
  ok(await until(vr, () => __ionfall.inVR && __ionfall.started && __ionfall.player.alive), 'ENTER VR starts the headset session and you spawn');
  const V = (f, a) => vr.evaluate(f, a);
  await V(() => { const g = __ionfall; for (const e of g.ents) if (e.isBot) { e.alive = false; e.respawnT = 1e9; e.mesh.visible = false; } g.player.health = 1e6; window.__p0 = g.player.pos.clone(); __xrd.controllers.left.updateAxes('thumbstick', 0, -1); });
  ok(await until(vr, () => __ionfall.player.pos.distanceTo(__p0) > 1.5), 'the left stick walks you where you look');
  await V(() => { const g = __ionfall, p = g.player; __xrd.controllers.left.updateAxes('thumbstick', 0, 0); window.__y0 = p.yaw; __xrd.controllers.right.updateAxes('thumbstick', 1, 0); });
  ok(await until(vr, () => Math.abs(__ionfall.player.yaw - __y0) > 0.4), 'the right stick turns you a step');
  await V(() => { const g = __ionfall, p = g.player; __xrd.controllers.right.updateAxes('thumbstick', 0, 0); p.has[1] = true; p.ammo[1] = 5; p.weapon = 1; __xrd.controllers.right.updateButtonValue('trigger', 1); });
  ok(await until(vr, () => __ionfall.player.ammo[1] < 5), 'the right trigger fires the weapon in your hand');
  await V(() => { __xrd.controllers.right.updateButtonValue('trigger', 0); __xrd.controllers.right.updateButtonValue('a-button', 1); });
  ok(await until(vr, () => __ionfall.player.vel.y > 2), 'A jumps');
  await vr.close();
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); srv.close(); console.log(fails.length ? fails.length + ' FAILED' : 'ALL OK'); process.exit(fails.length ? 1 : 0);
})();
