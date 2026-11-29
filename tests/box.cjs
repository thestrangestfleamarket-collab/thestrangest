// THE RING FIGHTER CHECK: node tests/box.cjs [dist/box.html] [folder for screenshots]. The ring's rules (two corners and spectators, a hit's damage and its gap, the knockout, the next round); two linked pages through the real rules: BLUE hits RED, a guard takes most of it, a knockout on both and a new round; then an emulated Quest 3 puts on the gloves and lands a punch.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), { pathToFileURL } = require('url');
const fails = [], ok = (c, m) => { if (!c) { fails.push(m); console.log((process.env.GITHUB_ACTIONS ? '::error title=box::' : 'FAIL ') + m); } else console.log('ok   ' + m); };
const PAGE = path.resolve(process.argv[2] || 'dist/box.html'), ROOT = path.dirname(PAGE), OUT = process.argv[3]; if (OUT) fs.mkdirSync(OUT, { recursive: true });
const srv = require('http').createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'text/html' }); r.end(d); }); });
const IWER = fs.readFileSync(require.resolve('iwer/build/iwer.min.js'), 'utf8');

(async () => {
  const { BOX } = await import(pathToFileURL(path.resolve('worker/box.js')));
  // ---- the rules, no page ----
  { const got = [], later = []; let t = 1000; const r = new BOX.Ring((m, to, not) => got.push({ m, to, not }), (f, ms) => { later.push({ f, ms }); return later.length; }, () => { later.length = 0; }, () => t);
    const last = type => got.filter(g => g.m.type === type).pop();
    r.join('a', 'x'); ok(last('init').to === 'a' && last('init').m.slot === 0 && !r.active, 'the first in takes the BLUE corner and waits');
    r.join('b', 'x'); ok(last('init').m.slot === 1 && r.active && last('round_start').m.players.length === 2, 'the second takes RED and the round starts');
    r.join('c', 'x'); ok(last('init').m.role === 'spectator' && last('init').m.slot === -1, 'a third watches');
    r.message('c', { type: 'hit', targetId: 'a', damage: 30 }); r.message('a', { type: 'hit', targetId: 'a', damage: 30 }); ok(r.players.get('a').hp === 100, 'a spectator cannot hit, nor a fighter himself');
    r.message('a', { type: 'hit', targetId: 'b', damage: 999, zone: 'head', hitPos: [0, 1.6, 0] }); ok(r.players.get('b').hp === 65 && last('hit_confirmed').m.damage === 35 && last('hit_confirmed').m.zone === 'head', 'a hit takes at most 35');
    r.message('a', { type: 'hit', targetId: 'b', damage: 20 }); ok(r.players.get('b').hp === 65, 'a second hit inside 150 ms is dropped');
    t += 200; r.message('a', { type: 'hit', targetId: 'b', damage: 2, blocked: true, zone: 'heart' }); ok(r.players.get('b').hp === 63 && last('hit_confirmed').m.blocked && last('hit_confirmed').m.zone === 'body', 'a blocked hit is passed on as blocked');
    r.message('a', { type: 'pose', pose: { hPos: [0, 1.6, 0] } }); ok(!last('pose'), 'a broken pose is dropped');
    r.message('a', { type: 'pose', pose: { hPos: [0, 1.6, 9e9], hQuat: [0, 0, 0, 1], lPos: [0, 1, 0], lQuat: [0, 0, 0, 1], rPos: [0, 1, 0], rQuat: [0, 0, 0, 1] } }); ok(last('pose').not === 'a' && last('pose').m.pose.hPos[2] === 50, 'a pose goes to the others, kept in bounds');
    for (let i = 0; i < 2; i++) { t += 200; r.message('a', { type: 'hit', targetId: 'b', damage: 35 }); }
    ok(r.players.get('b').hp === 0 && !r.active && last('ko').m.winnerId === 'a' && r.players.get('a').wins === 1 && later.length === 1 && later[0].ms === BOX.NEXT_ROUND, 'no health left: a knockout, a win, the next round in 4.5 s');
    t += 200; r.message('a', { type: 'hit', targetId: 'b', damage: 35 }); ok(got.filter(g => g.m.type === 'ko').length === 1, 'no hit lands between rounds');
    later[0].f(); ok(r.active && r.players.get('b').hp === 100, 'the next round: both at 100');
    r.leave('b'); ok(!r.active && last('player_left').m.fighters.length === 1, 'a fighter leaves: the round stops');
    r.join('d', 'x'); ok(last('init').m.slot === 1 && r.active, 'the next one in takes the empty corner'); }

  // ---- two linked pages, the room's rules run here in place of the Durable Object ----
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const URL = 'http://127.0.0.1:' + srv.address().port + '/' + path.basename(PAGE);
  const b = await chromium.launch({ ...(process.env.PWCHROME ? { executablePath: process.env.PWCHROME } : {}), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const room = ctx => { const socks = new Map(); let n = 0;
    const ring = new BOX.Ring((m, to, not) => { const s = JSON.stringify(m); for (const [id, w] of socks) if (to ? id === to : id !== not) w.send(s); });
    return ctx.routeWebSocket(/\/parties\/box\/public$/, w => { const id = 'p' + (++n); socks.set(id, w); ring.join(id, 'public');
      w.onMessage(d => { try { ring.message(id, JSON.parse(d)); } catch (e) {} }); w.onClose(() => { socks.delete(id); ring.leave(id); }); }); };
  const errs = [], watch = pg => { pg.on('pageerror', e => errs.push(e.message.slice(0, 300))); pg.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)); }); };
  const ctx = await b.newContext({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 2 }); await room(ctx);
  const A = await ctx.newPage(), B = await ctx.newPage(); watch(A); watch(B);
  await A.goto(URL); await A.waitForFunction(() => window.__box && __box.id, null, { timeout: 120000 });
  await B.goto(URL); await B.waitForFunction(() => window.__box && __box.id, null, { timeout: 120000 });
  const tick = async (ms = 300) => { await A.bringToFront(); await A.waitForTimeout(ms / 2); await B.bringToFront(); await B.waitForTimeout(ms / 2); };
  const until = async (f, n = 80) => { for (let i = 0; i < n; i++) { if (await f()) return true; await tick(); } return false; };
  ok((await A.evaluate(() => __box.slot)) === 0 && (await B.evaluate(() => __box.slot)) === 1, 'the first page is BLUE, the second RED');
  ok(await until(async () => (await A.evaluate(() => __box.round && __box.opponent.group.visible)) && (await B.evaluate(() => __box.round && __box.opponent.group.visible))), 'the round starts and each sees the other');
  // BLUE walks up to RED, a little to the side so RED's resting gloves are not in the way
  await A.evaluate(() => __box.place(-0.3, -0.95, 0)); await tick(600);
  const hp = pg => pg.evaluate(() => __box.hp[1]);
  const swing = async () => { await A.bringToFront(); await A.evaluate(() => __box.punch('right')); await A.waitForTimeout(450); await B.bringToFront(); await B.waitForTimeout(150); };
  await swing(); ok(await until(async () => (await hp(A)) < 100 && (await hp(B)) === (await hp(A)), 20), 'BLUE lands a punch: RED loses health on both pages');
  const open = 100 - await hp(A); ok(open >= 8, 'an open punch takes at least 8 (' + open + ')');
  if (OUT) { await A.bringToFront(); await A.evaluate(() => { document.getElementById('ui').style.display = 'none'; __box.place(-0.9, -0.2, -0.45); }); await tick(500); await A.bringToFront(); await A.screenshot({ path: path.join(OUT, '01-ring.png') }); await A.evaluate(() => { document.getElementById('ui').style.display = ''; __box.place(-0.3, -0.95, 0); }); await tick(500); }
  // RED guards: gloves up in front of the chest, and stands square to the punch
  // (BLUE a step back, so the glove only reaches RED's body beside the raised gloves, whatever the frame rate)
  await B.evaluate(() => __box.guard(true)); await A.evaluate(() => __box.place(-0.13, -0.75, 0));
  await until(() => A.evaluate(() => __box.opponent.leftGlove.position.y > 1.57 && __box.opponent.rightGlove.position.y > 1.57), 40);
  const h1 = await hp(A); for (let i = 0; i < 8 && (await hp(A)) === h1; i++) { await swing(); await tick(300); }
  ok((await hp(A)) < h1 && h1 - (await hp(A)) <= 6 && /BLOCKED/.test(await A.evaluate(() => __box.banner)), 'RED guards: the punch is blocked and takes little (' + (h1 - await hp(A)) + ')');
  await B.evaluate(() => __box.guard(false)); await A.evaluate(() => __box.place(-0.3, -0.95, 0)); await tick(900);
  let ko = false; for (let i = 0; i < 40 && !ko; i++) { await swing(); ko = /KNOCKOUT/.test(await A.evaluate(() => __box.banner)); }
  ok(ko && /YOU WIN/.test(await A.evaluate(() => __box.banner)) && await until(() => B.evaluate(() => /YOU LOSE/.test(__box.banner)), 10) && (await hp(B)) === 0, 'RED\'s health runs out: a knockout, BLUE wins on both pages');
  ok(await until(async () => (await A.evaluate(() => __box.round && __box.hp[1] === 100)) && (await B.evaluate(() => __box.round && __box.rig.position.z < -1.7)), 40), 'the next round starts: full health, back in the corners');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await ctx.close();

  // ---- an emulated Quest 3 in the BLUE corner against a page in RED ----
  { const cx = await b.newContext({ viewport: { width: 640, height: 360 } }); await room(cx); const pg = await cx.newPage(), R = await cx.newPage(), e2 = []; pg.on('pageerror', e => e2.push(e.message.slice(0, 300)));
    await pg.addInitScript(IWER + ';window.xrDevice=new IWER.XRDevice(IWER.metaQuest3);xrDevice.installRuntime({forceInstall:true});xrDevice.position.set(0,1.6,0);');
    await pg.goto(URL); await pg.waitForFunction(() => window.__box && __box.id && !document.getElementById('vr-btn').disabled, null, { timeout: 120000 }).catch(() => {});
    await R.goto(URL); await R.waitForFunction(() => window.__box && __box.id, null, { timeout: 120000 });
    await pg.bringToFront(); await pg.click('#vr-btn');
    ok(await pg.waitForFunction(() => __box.renderer.xr.isPresenting && __box.hands.left.grip && __box.hands.right.grip, null, { timeout: 60000 }).then(() => true, () => false), 'ENTER VR FIGHT starts the session and puts a glove on each controller');
    const both = async (ms = 300) => { await R.bringToFront(); await R.waitForTimeout(ms / 2); await pg.bringToFront(); await pg.waitForTimeout(ms / 2); };
    await R.evaluate(() => __box.place(0.3, 0.9, Math.PI)); for (let i = 0; i < 40 && !(await pg.evaluate(() => __box.round && __box.opponent.group.visible && Math.abs(__box.opponent.head.position.z - 0.9) < 0.05)); i++) await both();
    await pg.evaluate(() => xrDevice.controllers.right.position.set(0.3, 1.25, -0.3)); await pg.waitForTimeout(400);
    await pg.evaluate(() => xrDevice.controllers.right.position.set(0.3, 1.25, -0.85)); await pg.waitForTimeout(400);
    let hit = false; for (let i = 0; i < 20 && !hit; i++) { await both(); hit = (await pg.evaluate(() => __box.hp[1])) < 100; }
    ok(hit && (await R.evaluate(() => __box.hp[1])) < 100, 'a real swing of the right controller into RED\'s body lands');
    const z0 = await pg.evaluate(() => __box.rig.position.z); await pg.evaluate(() => xrDevice.controllers.left.updateAxes('thumbstick', 0, -1)); await pg.waitForTimeout(500); await pg.evaluate(() => xrDevice.controllers.left.updateAxes('thumbstick', 0, 0));
    ok((await pg.evaluate(() => __box.rig.position.z)) < z0 - 0.05, 'the left stick walks you forward');
    ok(e2.length === 0, 'no page errors in the headset' + (e2.length ? ': ' + e2.join(' | ') : ''));
    await cx.close(); }

  await b.close(); srv.close(); console.log(fails.length ? fails.length + ' FAILED' : 'the ring fighter check passed'); process.exit(fails.length ? 1 : 0);
})();
