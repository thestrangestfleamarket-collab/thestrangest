// THE CINDERSTRIDE CHECK: node tests/mech.cjs [dist/mech.html]. On a screen: the land is made from its seed (places, roads, the borrowed models), roads cross rivers on bridges, your mech walks, knocks a tree down and its guns hurt, the bots fight each other to kills; two pages find each other by a code (on one machine, #local) and one's shot hurts the other's bot; then in an emulated Quest 3 (IWER), in VR and in passthrough: the table is put before you, the left stick walks, the trigger fires, a grip carries the table, and leaving gives the screen back.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const fails = [], ok = (c, m) => { if (!c) { fails.push(m); console.log((process.env.GITHUB_ACTIONS ? '::error title=mech::' : 'FAIL ') + m); } else console.log('ok   ' + m); };
const PAGE = path.resolve(process.argv[2] || 'dist/mech.html'), DIR = path.dirname(PAGE), OUT = process.argv[3];
const srv = require('http').createServer((q, r) => { const u = q.url.split('?')[0], f = u === '/' ? PAGE : path.join(DIR, u); if (!f.startsWith(DIR) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const URL = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch({ ...(process.env.PWCHROME ? { executablePath: process.env.PWCHROME } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const errs = [], watch = pg => pg.on('pageerror', e => errs.push(e.message.slice(0, 300)));
  const until = (pg, fn, arg) => pg.waitForFunction(fn, arg, { polling: 50, timeout: 120000 }).then(() => true, () => false);
  const shot = async (pg, n) => { if (OUT) { fs.mkdirSync(OUT, { recursive: true }); await pg.screenshot({ path: path.join(OUT, n + '.png') }); } };

  const pg = await b.newPage({ viewport: { width: 640, height: 360 } }); watch(pg);
  await pg.goto(URL + '#seed=7'); ok(await until(pg, () => window.__mw && !document.getElementById('menu').hidden), 'the front page shows: a callsign, three chassis, alone or with friends');
  ok(await pg.evaluate(() => document.querySelectorAll('#mcls button').length === 3 && document.getElementById('xr').hidden), 'three chassis to pick; no headset buttons before a game');
  await pg.close();
  const sim = await b.newPage({ viewport: { width: 640, height: 360 } }); watch(sim);
  await sim.goto(URL + '#seed=7&solo=1&manual=1&bots=5'); ok(await until(sim, () => window.__mw && __mw.G.started), 'a game alone starts');
  const w = await sim.evaluate(() => { const W = __mw.WLD, types = {}; for (const p of W.pois) types[p.type] = 1; const bios = new Set(); for (let x = -300; x <= 300; x += 20) for (let z = -300; z <= 300; z += 20) bios.add(W.bioAt(x, z)); return { pois: W.pois.length, types: Object.keys(types).length, roads: W.roads.length, models: Object.keys(__mw.MODELS).length, chunks: W.chunks.size, bios: bios.size, ents: __mw.G.ents.length, same: W.hAt(10, 20) === W.hAt(10, 20) }; });
  ok(w.pois >= 24 && w.types >= 9 && w.roads >= w.pois, 'the land has its places (' + w.pois + ', of ' + w.types + ' kinds) and the roads between them (' + w.roads + ')');
  ok(w.bios === 5, 'all five of Cinderwatch\'s lands are on it'); ok(w.models >= 50, 'the other games\' models are in (' + w.models + ')'); ok(w.chunks > 40, 'the chunks round you are built (' + w.chunks + ')');
  ok(w.ents >= 6 + 10, 'your mech, five bots, the sentries and the tank drones are out (' + w.ents + ')');
  ok(await sim.evaluate(() => { const W = __mw.WLD; let n = 0; for (const p of W.pois.slice(1, 9)) if (W.path(W.pois[0].x, W.pois[0].z, p.x, p.z).length > 2) n++; return n >= 7; }), 'there is a way on foot from the first landing to the places');
  const brg = await sim.evaluate(() => { const W = __mw.WLD; let n = 0, over = 0; for (const l of W.bridgeCh.values()) for (const q of l) { n++; if (W.hAt(q[0], q[1]) < __mw.MW.WL && Math.abs(W.hWalk(q[0], q[1]) - q[3]) < .2 && q[3] > __mw.MW.WL + .9) over++; } return [W.bridgeCh.size, n, over]; });
  ok(brg[0] > 0 && brg[2] > 10, 'where a road meets a river a bridge carries it: the deck is the ground to walk on, the water under it (' + brg[2] + ' deck planks over water)');
  const tree = await sim.evaluate(() => { const M = __mw, G = M.G, me = G.me, x0 = me.x, z0 = me.z; let best = null; for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) for (const c of M.mwNear(x0 + i * 8, z0 + j * 8, 6)) if (c.tree && M.WLD.walk(c.x - 4, c.z, c.x, c.z) && (!best || Math.hypot(c.x - x0, c.z - z0) < Math.hypot(best.x - x0, best.z - z0))) best = c; if (!best) return null; me.x = best.x - 3.5; me.z = best.z; me.y = M.mwGround(me.x, me.z); const n0 = M.mwNear(best.x, best.z, 1).filter(c => c.tree).length, sy = Math.sin(M.CAM.yaw), cy = Math.cos(M.CAM.yaw); M.UIN.touch = true; M.UIN.mv = [cy, sy]; for (let i = 0; i < 50; i++) M.step(1 / 30); M.UIN.mv = [0, 0]; M.UIN.touch = false; const r = [n0, M.mwNear(best.x, best.z, 1).filter(c => c.tree).length, M.MW_FALLS.length, me.x - best.x]; me.x = x0; me.z = z0; me.y = M.mwGround(x0, z0); return r; });
  ok(tree && tree[0] === 1 && tree[1] === 0 && tree[2] >= 1 && tree[3] > 0, 'a mech walks through a tree and it goes down: no longer solid, seen to fall');
  const mv = await sim.evaluate(() => { const M = __mw, me = M.G.me, x0 = me.x, z0 = me.z; M.UIN.keys.KeyW = true; for (let i = 0; i < 90; i++) M.step(1 / 30); M.UIN.keys.KeyW = false; return Math.hypot(me.x - x0, me.z - z0); });
  ok(mv > 8, 'W walks the mech (' + mv.toFixed(1) + ' units in three seconds)');
  const hit = await sim.evaluate(() => { const M = __mw, G = M.G, me = G.me, bot = G.ents.find(e => e.bot), K = M.UIN, sy = Math.sin(M.CAM.yaw), cy = Math.cos(M.CAM.yaw); const put = () => { bot.x = me.x; bot.z = me.z + 20; bot.y = M.mwGround(bot.x, bot.z); bot.shield = 0; }; put(); me.shield = 0; const h0 = bot.hp; K.touch = true; K.aiming = true; K.aim = [-sy, cy]; K.tf2 = true; for (let i = 0; i < 90; i++) { M.step(1 / 30); put(); } K.touch = K.aiming = K.tf2 = false; return [h0, bot.hp, me.heat > 0]; });
  ok(hit[1] < hit[0] && hit[2], 'the guns hurt what they hit and heat the mech (bot armour ' + hit[0] + ' to ' + Math.round(hit[1]) + ')');
  const war = await sim.evaluate(() => { const M = __mw, G = M.G; for (let i = 0; i < 5400; i++) M.step(1 / 30); const m = G.ents.filter(e => e.kind === 'mech'); return { kills: m.reduce((s, e) => s + e.kills, 0), deaths: m.reduce((s, e) => s + e.deaths, 0), t: G.t }; });
  ok(war.kills >= 1 && war.deaths >= 1, 'left to it for three minutes the bots hunt and destroy each other (' + war.kills + ' kills)');
  await sim.evaluate(() => __mw.tick(1 / 30, true)); await shot(sim, '01-screen'); await sim.close();

  const ctx = await b.newContext({ viewport: { width: 480, height: 270 } }), host = await ctx.newPage(), join = await ctx.newPage(); watch(host); watch(join);
  await host.goto(URL + '#seed=11&host=TEST&local=1&bots=2&noscale=1'); ok(await until(host, () => window.__mw && __mw.G.started && __mw.NET.host), 'a host opens a game by a code');
  await join.goto(URL + '#join=TEST&local=1&noscale=1'); ok(await until(join, () => window.__mw && __mw.G.started && !__mw.NET.host && __mw.WLD.seed === 11), 'a second page joins by the code and raises the same land');
  ok(await until(join, () => __mw.G.byId.get('h') && __mw.G.ents.filter(e => e.bot === false && e.id[0] === 'b').length === 2 && __mw.G.ents.some(e => e.id[0] === 't')), 'the joiner sees the host\'s mech, its bots and its sentries');
  ok(await until(host, () => __mw.G.ents.some(e => e.id[0] === 'p' && !e.local)), 'the host sees the joiner');
  const h0 = await host.evaluate(() => { const b = __mw.G.byId.get('b0'); b.shield = 0; return b.hp; });
  await join.evaluate(() => { const b = __mw.G.byId.get('b0'); __mw.hurt(b, 50, __mw.G.me.id); });
  ok(await until(host, h => { const b = __mw.G.byId.get('b0'); return b.hp < h || !b.alive; }, h0), 'the joiner\'s hit on a bot is taken off its armour on the host');
  await host.close(); await join.close();

  for (const [mode, btn] of [['VR', '#xrvr'], ['passthrough', '#xrar']]) {
    const vr = await b.newPage({ viewport: { width: 640, height: 360 } }); watch(vr);
    await vr.addInitScript(fs.readFileSync(require.resolve('iwer/build/iwer.js'), 'utf8') + ';window.__xrd=new IWER.XRDevice(IWER.metaQuest3);window.__xrd.installRuntime({forceInstall:true});window.__xrd.position.set(0,1.6,0);');
    await vr.goto(URL + '#seed=7&solo=1&bots=1&quiet=1&noscale=1'); ok(await until(vr, btn => window.__mw && __mw.G.started && !document.querySelector(btn).hidden && !document.getElementById('xr').hidden, btn), mode + ': its button shows in a headset once a game is on');
    await vr.click(btn); ok(await until(vr, () => __mw.XR.on && __mw.XR.placed && __mw.R.renderer.xr.isPresenting), mode + ': the session starts');
    ok(await vr.evaluate(() => { const X = __mw.XR; return Math.abs(X.pos.z + .85) < .05 && X.pos.y > .9 && X.pos.y < 1.1 && X.panel.visible && __mw.MW.uClip.value.z === X.clipR; }), mode + ': the round table is put before you below eye height, the land cut at its edge, the board behind it');
    ok(await vr.evaluate(m => __mw.R.renderer.getClearAlpha() === (m === 'VR' ? 1 : 0), mode), mode + (mode === 'VR' ? ': the dark is drawn round the table' : ': nothing is drawn round the table'));
    const p0 = await vr.evaluate(() => [__mw.G.me.x, __mw.G.me.z]); await vr.evaluate(() => __xrd.controllers.left.updateAxis('thumbstick', 'y-axis', -1));
    ok(await until(vr, p => Math.hypot(__mw.G.me.x - p[0], __mw.G.me.z - p[1]) > 1.5, p0), mode + ': the left stick walks the mech'); await vr.evaluate(() => __xrd.controllers.left.updateAxis('thumbstick', 'y-axis', 0));
    await vr.evaluate(() => { const c = __xrd.controllers.right, X = __mw.XR, o = new THREE.Vector3(.2, 1.3, -.3), t = new THREE.Vector3(X.pos.x + .15, X.pos.y, X.pos.z - .1), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(o, t, new THREE.Vector3(0, 1, 0))); c.position.set(o.x, o.y, o.z); c.quaternion.set(q.x, q.y, q.z, q.w); __mw.G.me.shield = 0; });
    ok(await until(vr, () => __mw.XR.ray.has && __mw.UIN.ax !== undefined && Math.hypot(__mw.UIN.ax - __mw.G.me.x, __mw.UIN.az - __mw.G.me.z) < 20), mode + ': the right hand\'s ray lands on the table as the aim');
    await vr.evaluate(() => __xrd.controllers.right.updateButtonValue('trigger', 1)); ok(await until(vr, () => __mw.G.me.heat > 0), mode + ': the trigger fires'); await vr.evaluate(() => __xrd.controllers.right.updateButtonValue('trigger', 0));
    const z0 = await vr.evaluate(() => __mw.XR.pos.x);
    await vr.evaluate(() => __xrd.controllers.right.updateButtonValue('squeeze', 1)); await vr.waitForTimeout(400); await vr.evaluate(() => { const c = __xrd.controllers.right; c.position.set(c.position.x + .2, c.position.y, c.position.z); });
    ok(await until(vr, z => Math.abs(__mw.XR.pos.x - z - .2) < .03, z0), mode + ': a held grip carries the table with the hand'); await vr.evaluate(() => __xrd.controllers.right.updateButtonValue('squeeze', 0)); await shot(vr, '02-' + mode);
    await vr.evaluate(() => __mw.XR.leave()); ok(await until(vr, () => !__mw.XR.on && __mw.R.dw === 640 && !__mw.R.renderer.xr.isPresenting && __mw.MW.uClip.value.z === 0), mode + ': leaving gives the screen back');
    await vr.close();
  }
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); srv.close(); if (fails.length) { console.log(fails.length + ' failed'); process.exit(1); } console.log('all ok');
})();
