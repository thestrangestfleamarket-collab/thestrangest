// CONTRACT's check: two pages in one room (target and hitman), shots judged by zone and wall, the breaker, the knockout, the win, again; then the hitman in an emulated Quest 3
const path = require('path'), fs = require('fs'), http = require('http');
const { chromium } = require('playwright');
const FILE = path.resolve(process.argv[2] || 'dist/contract.html'), ROOT = path.dirname(FILE), SHOTS = process.argv[3]; // a folder for its pictures (the /vr list's is target.png)
const IWER = fs.readFileSync(require.resolve('iwer/build/iwer.min.js'), 'utf8');
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.ktx2': 'image/ktx2' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
});
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];

async function room(cx, url, errs) {
  const A = await cx.newPage(), B = await cx.newPage();
  for (const [n, p] of [['target', A], ['hitman', B]]) {
    p.on('pageerror', (e) => errs.push(n + ': ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error') errs.push(n + ': ' + m.text().slice(0, 200)); });
  }
  await A.goto(url); await B.goto(url + '&role=hitman');
  for (const p of [A, B]) await p.waitForFunction(() => window.__contract?.ready, null, { timeout: 240000 });
  await A.fill('#name', 'Tara'); await A.click('#host'); await A.waitForTimeout(400);
  const code = await A.textContent('#room-code');
  await B.fill('#name', 'Hugo'); await B.fill('#code', code); await B.click('#join');
  await A.waitForFunction(() => document.querySelector('#players').textContent.includes('Hugo'), null, { timeout: 20000 });
  await A.click('#start');
  for (const p of [A, B]) await p.waitForFunction(() => window.__contract.game?.active, null, { timeout: 20000 });
  return { A, B };
}
let HOST = null; // the hosting page: a move counts once the host has it
const place = async (p, x, z, ry) => {
  await p.evaluate(([x, z, ry]) => { const pl = __contract.game.player; pl.pos.x = x; pl.pos.z = z; pl.ry = ry; pl.yaw = ry + Math.PI; }, [x, z, ry]);
  const id = await p.evaluate(() => __contract.game.myId);
  await HOST.waitForFunction(([id, x, z]) => { const q = __contract.host.players.get(id); return q && Math.abs(q.x - x) < 0.05 && Math.abs(q.z - z) < 0.05; }, [id, x, z], { timeout: 15000 });
};
const settle = (p, f, a) => p.waitForFunction(f, a, { timeout: 8000 }).catch(() => {});
const hostP = (A, role) => A.evaluate((role) => { const p = [...__contract.host.players.values()].find((q) => q.role === role); return { health: p.health, alive: p.alive, ammo: p.ammo, stun: p.stun, x: p.x, z: p.z }; }, role);
// the hitman fires at a height on the target (from his own eye, through the page's own shot)
const fire = async (B, tx, ty, tz) => {
  const id = await B.evaluate(() => __contract.game.myId), a0 = await HOST.evaluate((id) => __contract.host.players.get(id).ammo, id);
  await B.evaluate(([tx, ty, tz]) => {
    const c = __contract, eye = c.game.player.headWorld(); eye.y = c.game.player.crouch ? 1.12 : 1.62;
    const d = eye.clone().set(tx, ty, tz).sub(eye).normalize(); c.game.player.last = 0; c.game.player.rl = 0; c.game.player.shoot(d);
  }, [tx, ty, tz]);
  await settle(HOST, ([id, a0]) => __contract.host.players.get(id).ammo !== a0, [id, a0]);
  await HOST.waitForTimeout(300); // past the cooldown
};

(async () => {
  await new Promise((r) => srv.listen(0, r));
  const url = `http://localhost:${srv.address().port}/${path.basename(FILE)}?local`;
  const b = await chromium.launch({ executablePath: process.env.PWCHROME || undefined, args: ARGS });
  const errs = [];
  try {
    // ---------- a match on two screens ----------
    const cx = await b.newContext({ viewport: { width: 960, height: 540 } });
    const { A, B } = await room(cx, url, errs); HOST = A;
    ok(true, 'two pages in one room, the match starts');
    const st = await A.evaluate(() => ({ s: __contract.stats(), roles: [...__contract.host.players.values()].map((p) => p.role + ':' + p.health) }));
    ok(st.roles.includes('target:150') && st.roles.includes('hitman:100'), 'target 150, hitman 100: ' + st.roles);
    console.log('     frame on a screen: ' + JSON.stringify(st.s));

    // an open line in the yard: find one in the page
    const lane = await A.evaluate(() => {
      const w = __contract.world, V = __contract.camera.position.constructor;
      for (let z = 14; z <= 26; z += 1) for (let x = -30; x <= 30; x += 2) {
        const o = new V(x, 1.5, z), d = new V(0, 0, 1); if (w.rayWalls(o, d, 9) < 9 && w.rayWalls(new V(x, 0.6, z), d, 9) < 9) continue;
        let free = true; for (const [dx, dz] of [[0, 0], [0, 8]]) { const p = new V(x + dx, 1, z + dz), q = p.clone(); w.collide(q, 0.35); if (q.distanceTo(p) > 1e-3) free = false; }
        if (free) return { x, z };
      }
      return null;
    });
    ok(!!lane, 'an open lane in the yard: ' + JSON.stringify(lane));
    await place(A, lane.x, lane.z, Math.PI); await place(B, lane.x, lane.z + 8, 0);
    await A.waitForTimeout(500);
    const tp = await hostP(A, 'target');
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await place(B, lane.x + 1, lane.z + 9, Math.PI); await A.evaluate(() => { const p = __contract.game.player; p.third = true; p.yaw = Math.PI + 0.12; p.pitch = -0.05; }); await A.waitForTimeout(5000); await A.addStyleTag({ content: '#h-msgs,#h-prompt{opacity:0!important}' }); await A.screenshot({ path: path.join(SHOTS, 'target.png') }); await B.screenshot({ path: path.join(SHOTS, 'hitman.png') }); await place(B, lane.x, lane.z + 8, 0); }
    ok(Math.abs(tp.x - lane.x) < 0.05 && Math.abs(tp.z - lane.z) < 0.05, 'the host follows where the target walks');

    await fire(B, lane.x, 1.25, lane.z); await A.waitForTimeout(400);
    let t = await hostP(A, 'target'); ok(t.health === 116, 'a body shot: 150 -> ' + t.health);
    await fire(B, lane.x, 0.5, lane.z); await A.waitForTimeout(400);
    t = await hostP(A, 'target'); ok(t.health === 94, 'a leg shot: -> ' + t.health);
    const h = await hostP(A, 'hitman'); ok(h.ammo === 10, 'the hitman spent two rounds: ' + h.ammo);
    await A.waitForFunction(() => __contract.game.health === 94, null, { timeout: 5000 }).catch(() => {});
    ok(await A.evaluate(() => __contract.game.health) === 94, 'the target\'s own page shows 94');

    // a wall between them stops the shot: put the hitman behind the warehouse wall
    await place(B, -24, -26, 0); await place(A, -24, -16, Math.PI); await A.waitForTimeout(500);
    await fire(B, -24, 1.25, -16); await A.waitForTimeout(400);
    t = await hostP(A, 'target'); ok(t.health === 94, 'a wall stops the shot: ' + t.health);

    // the breaker
    const lights0 = await A.evaluate(() => __contract.host.lights);
    await A.evaluate(() => { const { x, z } = { x: 13.2, z: 24.6 }; const pl = __contract.game.player; pl.pos.x = x; pl.pos.z = z; });
    await place(A, 13.2, 24.6, 0); await A.keyboard.press('KeyE');
    await settle(B, () => __contract.game.state.lights === 0);
    const lights1 = await B.evaluate(() => ({ host: __contract.game.state.lights, lamp: __contract.world.floods[0].l.intensity }));
    ok(lights0 === true && lights1.host === 0 && lights1.lamp === 0, 'the breaker puts the floodlights out on the other page: ' + JSON.stringify([lights1, await hostP(A, 'target')]));
    await A.keyboard.press('KeyE'); await settle(B, () => __contract.game.state.lights === 1);
    ok(await B.evaluate(() => __contract.world.floods[0].l.intensity > 0), 'and back on');

    // the knockout from behind
    await place(B, lane.x, lane.z + 4, Math.PI); await place(A, lane.x, lane.z + 5.2, Math.PI); await A.waitForTimeout(500);
    await A.keyboard.press('KeyE'); await settle(A, () => [...__contract.host.players.values()].some((p) => p.stun > 0));
    let hs = await hostP(A, 'hitman'); ok(hs.stun > 3, 'the target knocks the hitman down from behind: stun ' + hs.stun);
    await fire(B, lane.x, 1.25, lane.z + 5.2); await A.waitForTimeout(300);
    t = await hostP(A, 'target'); ok(t.health === 94, 'a knocked-down hitman cannot fire');
    await A.evaluate(() => { for (const p of __contract.host.players.values()) p.stun = 0; });

    // the target fires back and wins
    await place(A, lane.x, lane.z, 0); await place(B, lane.x, lane.z + 8, 0); await A.waitForTimeout(500);
    for (let i = 0; i < 3; i++) await fire(A, lane.x, 1.25, lane.z + 8);
    hs = await hostP(A, 'hitman'); ok(!hs.alive, 'three body shots put the hitman down: ' + hs.health);
    await B.waitForFunction(() => getComputedStyle(document.getElementById('end')).display !== 'none', null, { timeout: 5000 }).catch(() => {});
    const endB = await B.textContent('#end-title'), endA = await A.textContent('#end-title');
    ok(endA === 'CONTRACT SURVIVED' && endB === 'CONTRACT FAILED', 'the target wins, the hitman loses: ' + endA + ' / ' + endB);

    // again, and the hitman wins by the head
    await A.click('#again'); for (const p of [A, B]) await p.waitForFunction(() => window.__contract.game?.active && !window.__contract.game.over, null, { timeout: 20000 });
    ok(true, 'PLAY AGAIN starts a new match');
    await place(A, lane.x, lane.z, Math.PI); await place(B, lane.x, lane.z + 8, 0); await A.waitForTimeout(500);
    await fire(B, lane.x, 1.62, lane.z); await A.waitForTimeout(400);
    await fire(B, lane.x, 1.25, lane.z); await A.waitForTimeout(400);
    await fire(B, lane.x, 1.25, lane.z); await A.waitForTimeout(600);
    t = await hostP(A, 'target'); ok(!t.alive, 'a head shot and two to the body put the target down');
    await B.waitForFunction(() => document.getElementById('end-title').textContent === 'CONTRACT COMPLETE', null, { timeout: 5000 }).catch(() => {});
    ok(await B.textContent('#end-title') === 'CONTRACT COMPLETE', 'the hitman wins');

    // the clock: the target wins at dawn
    await A.click('#again'); for (const p of [A, B]) await p.waitForFunction(() => window.__contract.game?.active && !window.__contract.game.over, null, { timeout: 20000 });
    await A.evaluate(() => { __contract.host.time = 0.2; }); await settle(A, () => /dawn/i.test(document.getElementById('end').textContent));
    ok(/dawn/i.test(await A.textContent('#end')), 'the target wins when the clock runs out');
    
    await cx.close();

    // ---------- the hitman in an emulated Quest 3 ----------
    const vx = await b.newContext({ viewport: { width: 960, height: 540 } });
    await vx.addInitScript({ content: IWER + ';window.__xrDevice=new IWER.XRDevice(IWER.metaQuest3);window.__xrDevice.installRuntime({forceInstall:true});window.__xrDevice.position.set(0,1.6,0);' });
    const v = await room(vx, url, errs); HOST = v.A;
    await v.B.waitForFunction(() => getComputedStyle(document.getElementById('vr')).display !== 'none', null, { timeout: 15000 });
    await v.B.click('#vr');
    await v.B.waitForFunction(() => __contract.renderer.xr.isPresenting, null, { timeout: 15000 });
    ok(true, 'the hitman enters VR');
    await place(v.A, lane.x, lane.z, Math.PI); await place(v.B, lane.x, lane.z + 8, 0); await v.A.waitForTimeout(800);
    const z0 = await v.B.evaluate(() => __contract.game.player.pos.z);
    await v.B.evaluate(() => { const d = window.__xrDevice; d.controllers.left.updateAxes('thumbstick', 0, -1); });
    await v.B.waitForFunction((z0) => Math.abs(__contract.game.player.pos.z - z0) > 0.6, z0, { timeout: 30000 }).catch(() => {});
    await v.B.evaluate(() => { window.__xrDevice.controllers.left.updateAxes('thumbstick', 0, 0); });
    const z1 = await v.B.evaluate(() => __contract.game.player.pos.z);
    ok(Math.abs(z1 - z0) > 0.5, `the left stick walks: ${z0.toFixed(2)} -> ${z1.toFixed(2)}`);
    const a0 = (await hostP(v.A, 'hitman')).ammo;
    await v.B.evaluate(() => { const c = window.__xrDevice.controllers.right; c.updateButtonValue('trigger', 1); });
    await settle(v.A, (a0) => [...__contract.host.players.values()].find((p) => p.role === 'hitman').ammo !== a0, a0);
    await v.B.evaluate(() => { window.__xrDevice.controllers.right.updateButtonValue('trigger', 0); });
    ok((await hostP(v.A, 'hitman')).ammo === a0 - 1, 'the right trigger fires the pistol in the hand');
    await v.B.waitForTimeout(1500);
    const vs = await v.B.evaluate(() => __contract.stats());
    console.log('     frame in the headset (both eyes): ' + JSON.stringify(vs));
    ok(vs.draws < 400 && vs.tris < 1200000, 'the headset frame holds: ' + vs.draws + ' draws, ' + vs.tris + ' triangles');
    await vx.close();
  } catch (e) { ok(false, 'threw: ' + e.message.split('\n')[0]); }
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''));
  await b.close(); srv.close();
  console.log(bad ? `${bad} FAILED` : 'all passed');
  process.exit(bad ? 1 : 0);
})();
