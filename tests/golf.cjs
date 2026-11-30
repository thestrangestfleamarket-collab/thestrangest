// THE GOLF CHECK: node tests/golf.cjs [dist/golf.html] [folder for screenshots]. HALCYON GREENS loads its pictures, the start card shows, PLAY starts the first of three holes with its three steps, PUTT held and let go rolls the ball, the menu pauses and resumes, each hole holed out leads to the next and the card follows the third, the koi swim and keep to the water, the frame stays light, PLAY AGAIN starts over; then an emulated Quest 3; no page errors.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const fails = [], ok = (c, m) => { if (!c) { fails.push(m); console.log((process.env.GITHUB_ACTIONS ? '::error title=golf::' : 'FAIL ') + m); } else console.log('ok   ' + m); };
const PAGE = path.resolve(process.argv[2] || 'dist/golf.html'), ROOT = path.dirname(PAGE), OUT = process.argv[3]; if (OUT) fs.mkdirSync(OUT, { recursive: true });
// served over http as the website serves it (a browser will not fetch the page's own files from disk)
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.txt': 'text/plain' };
const srv = require('http').createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const FILE = 'http://127.0.0.1:' + srv.address().port + '/' + path.basename(PAGE);
  // no hole bends tighter than its own half width (its inner wall would cross itself), measured on the same curve holes.js builds
  { const THREE = await import('three'), { COURSES } = await import(require('url').pathToFileURL(path.resolve('src/golf/courses.js')));
    for (const h of COURSES[0].holes) { const c = new THREE.CatmullRomCurve3(h.path.map(p => new THREE.Vector3(p[0], 0, p[2])), false, 'catmullrom', 0.5), w = new THREE.CatmullRomCurve3(h.path.map(p => new THREE.Vector3(p[3], 0, 0)), false, 'catmullrom', 0.5); let worst = 1e9; const N = 400;
      for (let i = 2; i < N - 2; i++) { const a = c.getPointAt((i - 2) / N), b = c.getPointAt(i / N), d = c.getPointAt((i + 2) / N), A = b.distanceTo(d), B = a.distanceTo(d), C = a.distanceTo(b), q = (A + B + C) / 2, R = A * B * C / (4 * Math.sqrt(Math.max(1e-12, q * (q - A) * (q - B) * (q - C)))); worst = Math.min(worst, R - w.getPointAt(i / N).x / 2); }
      ok(worst > 0.1, h.name + ': its tightest bend clears the inner wall by ' + worst.toFixed(2) + ' m, ' + c.getLength().toFixed(1) + ' m long'); } }
  const b = await chromium.launch({ ...(process.env.PWCHROME ? { executablePath: process.env.PWCHROME } : {}), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await b.newPage({ viewport: { width: 960, height: 540 } }), errs = [], miss = [];
  pg.on('pageerror', e => errs.push(e.message.slice(0, 300))); pg.on('requestfailed', r => miss.push(r.url().split('/').pop()));
  pg.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)); });
  let n = 0; const shot = async name => { if (OUT) await pg.screenshot({ path: path.join(OUT, String(++n).padStart(2, '0') + '-' + name + '.png'), timeout: 120000 }); };
  await pg.addInitScript(() => localStorage.setItem('halcyon-settings-2', JSON.stringify({ quality: 'low', name: 'Tester' })));
  const t0 = Date.now(); await pg.goto(FILE + '?still'); await pg.waitForFunction(() => window.__game, null, { timeout: 420000 }).catch(() => {});
  const ev = (f, a) => pg.evaluate(f, a), G = () => ev(() => { const g = __game; return { phase: g.game.phase, menu: g.game.menu, strokes: g.game.strokes, rest: g.ball.atRest, holed: g.ball.holed, z: g.ball.z, page: g.game.page }; });
  const up = await ev(() => !!window.__game); ok(up, 'the page starts with its sky, ground, wood and models loaded (' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)');
  if (!up) { console.log('loading screen says: ' + await pg.textContent('#loading').catch(() => '?') + (errs.length ? '\npage errors: ' + errs.join(' | ') : '')); await b.close(); srv.close(); process.exit(1); }
  ok(miss.length === 0, 'every picture and model is found' + (miss.length ? ': ' + miss.join(', ') : ''));
  const vis = id => ev(i => { const e = document.getElementById(i); return !!e && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' && e.getClientRects().length > 0; }, id);
  ok((await G()).phase === 'menu' && (await G()).menu && await vis('start') && await vis('bPlay') && !(await vis('putt')), 'it opens on the start card: PLAY, graphics, how to play'); await shot('start');
  await pg.click('#bPlay'); await pg.waitForFunction(() => __game.ball.atRest, null, { timeout: 120000 }).catch(() => {});
  let s = await G(); ok(s.phase === 'play' && !s.menu && s.strokes === 0 && !(await vis('start')), 'PLAY puts the ball on the tee'); 
  ok(await vis('steps') && await vis('putt') && await ev(() => !document.getElementById('putt').disabled && /HOLD TO PUTT/.test(document.getElementById('putt').textContent)), 'the three steps and the PUTT button are on the screen'); await shot('tee');
  const z0 = s.z, box = await pg.locator('#putt').boundingBox();
  await pg.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await pg.mouse.down();
  await pg.waitForFunction(() => __game.power > 0.3, null, { timeout: 120000 }).catch(() => {}); const pw = await ev(() => __game.power); await shot('power'); await pg.mouse.up();
  ok(pw > 0.3 && (await G()).strokes === 1, 'holding PUTT fills the bar, letting go putts (' + pw.toFixed(2) + ')');
  await pg.waitForFunction(() => __game.ball.atRest && !__game.game.moving, null, { timeout: 240000 }).catch(() => {});
  s = await G(); ok(s.strokes === 1 && z0 - s.z > 0.5, 'the ball rolls up the green and stops (' + (z0 - s.z).toFixed(2) + ' m)'); ok(!(await vis('steps')), 'the steps go away after the first putt');
  await pg.click('#bMenu'); ok((await G()).menu && await vis('pause') && !(await vis('putt')), 'Menu pauses: resume, restart, reset ball'); await shot('pause');
  await pg.click('#bResume'); ok(!(await G()).menu && !(await vis('pause')) && await vis('putt'), 'RESUME goes back to the hole');
  await ev(() => { const g = __game, h = g.game.hole; Object.assign(g.ball, { x: h.cup.x, z: h.cup.z + 0.3, y: h.cup.y + g.ball.r + 0.002, vx: 0, vy: 0, vz: 0, atRest: false, restT: 0 }); });
  await pg.waitForFunction(() => __game.ball.atRest, null, { timeout: 120000 }).catch(() => {});
  ok(await ev(() => __game.hit(0, -1, 1)), 'a short putt at the cup');
  await pg.waitForFunction(() => __game.ball.holed, null, { timeout: 120000 }).catch(() => {});
  s = await G(); ok(s.holed && s.strokes === 2, 'it drops in for a two'); await shot('holed');
  for (const n of [1, 2]) {
    await pg.waitForFunction(k => __game.game.holeIdx === k && __game.game.phase === 'play' && __game.ball.atRest, n, { timeout: 240000 }).catch(() => {});
    const h = await ev(() => { const g = __game, h = g.game.hole; return { i: g.game.holeIdx, par: h.par, len: Math.hypot(h.cup.x - h.tee.x, h.cup.z - h.tee.z), strokes: g.game.strokes, top: document.getElementById('top').textContent }; });
    ok(h.i === n && h.strokes === 0 && new RegExp('Hole ' + (n + 1) + ' of 3').test(h.top), 'hole ' + (n + 1) + ' follows on its own, par ' + h.par + ', ' + h.len.toFixed(1) + ' m from tee to cup'); await shot('hole' + (n + 1));
    ok(await ev(() => __game.hit(-Math.sin(__game.orbit.yaw), -Math.cos(__game.orbit.yaw), 1.6)), 'a putt along its green'); await pg.waitForFunction(() => __game.ball.atRest && !__game.game.moving, null, { timeout: 240000 }).catch(() => {});
    ok((await G()).phase === 'play' && await ev(() => { const g = __game; return g.ball.y > g.game.hole.tee.y - 0.3; }), 'the ball stays on hole ' + (n + 1));
    await ev(() => { const g = __game, h = g.game.hole; Object.assign(g.ball, { x: h.cup.x, z: h.cup.z + 0.3, y: h.cup.y + g.ball.r + 0.002, vx: 0, vy: 0, vz: 0, atRest: false, restT: 0 }); });
    await pg.waitForFunction(() => __game.ball.atRest, null, { timeout: 120000 }).catch(() => {}); await ev(() => __game.hit(0, -1, 1)); await pg.waitForFunction(() => __game.ball.holed, null, { timeout: 120000 }).catch(() => {}); ok((await G()).holed, 'hole ' + (n + 1) + ' is holed out'); }
  { const w = await ev(() => { const e = __game.game.env, W = e.pool, p0 = W.peak; e.splash(14.3, -17.0, 0.05); let n = 0; __game.scene.traverse(o => { if (o.isInstancedMesh && o.geometry.attributes.aSw) n += o.count; }); return { p0, n, koi: e.koi.length, hid: e.koi.every(k => !k.g.visible) }; }); await pg.waitForTimeout(600);
    const p1 = await ev(() => __game.game.env.pool.peak);
    ok(w.p0 > 0 && p1 > w.p0 && p1 > 0.004, 'the plunge pool is live water: the falls keep it moving and a ball makes a wave (' + w.p0.toFixed(4) + ' to ' + p1.toFixed(4) + ' m)');
    ok(w.n === w.koi && w.hid, 'the koi are THE MARKET\'s own models (' + w.n + ' of ' + w.koi + ')'); }
  { await pg.waitForFunction(() => __game.game.env.life.ready, null, { timeout: 60000 }).catch(() => {});
    const l0 = await ev(() => __game.game.env.life.list.map(c => [c.kind, c.x, c.z])); await pg.waitForTimeout(3000);
    const l1 = await ev(() => { const e = __game.game.env; return e.life.list.map(c => ({ k: c.kind, x: c.x, z: c.z, wet: e.waterAt(c.x, c.z) > e.terrainH(c.x, c.z), vis: c.P.root.visible })); });
    const kinds = new Set(l1.map(c => c.k)), moved = l1.filter((c, i) => Math.hypot(c.x - l0[i][1], c.z - l0[i][2]) > 0.003).length;
    ok(['duck', 'crow', 'deer', 'frog', 'hare', 'butterfly'].every(k => kinds.has(k)) && l1.filter(c => c.k === 'duck').every(c => c.wet) && l1.filter(c => c.k === 'deer' || c.k === 'hare').every(c => !c.wet) && moved >= 5, 'wildlife: THE MARKET\'s ducks on the pool, crows, deer, a hare, frogs and butterflies, and they move (' + l1.length + ', ' + moved + ' moved)'); }
  { const k0 = await ev(() => __game.game.env.koi.map(k => [k.x, k.z])); await pg.waitForTimeout(8000);
    const k1 = await ev(() => { const e = __game.game.env; return e.koi.map(k => ({ x: k.x, z: k.z, wet: e.waterAt(k.x, k.z) > -100, pool: k.pool })); });
    ok(k1.length >= 8 && k1.every(k => k.wet) && k1.filter((k, i) => Math.hypot(k.x - k0[i][0], k.z - k0[i][1]) > 0.005).length >= k1.length - 1 && k1.some(k => k.pool) && k1.some(k => !k.pool), k1.length + ' koi swim, in the pool and in the stream, and keep to the water'); }
  { const r = await ev(() => { const i = __game.renderer.info.render; return { calls: i.calls, tris: i.triangles }; }); ok(r.calls < 160 && r.tris < 330000, 'the frame stays light on LOW: ' + r.calls + ' draws, ' + r.tris + ' triangles'); }
  await pg.waitForFunction(() => __game.game.phase === 'done', null, { timeout: 240000 }).catch(() => {});
  s = await G(); ok(s.phase === 'done' && s.menu && await vis('result') && /par/.test(await pg.textContent('#rTitle')) && /The Meander 2 · The Far Bank 2 · The Long Way Round 2 — 6 strokes, par 12/.test(await pg.textContent('#rLine')), 'the card follows the third hole: ' + await pg.textContent('#rTitle') + ' | ' + await pg.textContent('#rLine')); await shot('result');
  await pg.click('#bAgain'); await pg.waitForFunction(() => __game.ball.atRest, null, { timeout: 120000 }).catch(() => {});
  s = await G(); ok(s.phase === 'play' && !s.menu && s.strokes === 0 && !s.holed && Math.abs(s.z - z0) < 0.05 && await vis('putt'), 'PLAY AGAIN starts the hole over from the tee');
  {
    const roll = (x, z) => ev(async ([x, z]) => { const g = __game, b = g.ball; g.gotoHole(2); b.x = x; b.z = z; b.y = g.game.hole.world.heightAt(x, z, 5) + b.r + 0.002; b.vx = 1.6; b.vy = 0; b.vz = 0.65; b.atRest = false; g.game.moving = true; await new Promise(r => setTimeout(r, 3500)); return { d: Math.hypot(b.x - x, b.z - z), surf: b.surf, marks: g.sand.marks }; }, [x, z]);
    const onSand = await roll(2.75, -14.2), onGreen = await roll(-0.2, -13.2); await ev(() => __game.gotoHole(0));
    ok(onSand.surf === 1 && onSand.marks > 0 && onSand.d < onGreen.d * 0.6, 'sand: hole three has a stretch of it, a ball stops far sooner there than on the green and leaves its furrow (' + onSand.d.toFixed(2) + ' m against ' + onGreen.d.toFixed(2) + ', ' + onSand.marks + ' marks)'); }
  { await ev(() => { const w = __game.game.env.weather; w.left = 40; }); await pg.waitForTimeout(5000);
    const r = await ev(() => { const e = __game.game.env; let vis = false; __game.scene.traverse(o => { if (o.isLineSegments && o.visible && o.geometry.drawRange.count > 50) vis = true; }); return { rain: e.weather.rain, vis }; });
    ok(r.rain > 0.03 && r.vis, 'a shower comes over: rain falls round you (' + r.rain.toFixed(2) + ')'); await ev(() => { __game.game.env.weather.left = 0; }); }
  // ---- an emulated Quest 3: PLAY IN VR starts the hole with the putter in hand and the first card by the ball; B opens the board
  { const IWER = fs.readFileSync(require.resolve('iwer/build/iwer.min.js'), 'utf8'), q = await b.newPage({ viewport: { width: 960, height: 540 } });
    q.on('pageerror', e => errs.push('vr: ' + e.message.slice(0, 300))); q.on('console', m => { if (m.type() === 'error') errs.push('vr console: ' + m.text().slice(0, 300)); });
    await q.addInitScript(IWER + ';window.xrDevice=new IWER.XRDevice(IWER.metaQuest3);xrDevice.installRuntime({forceInstall:true});xrDevice.position.set(0,1.6,0);');
    await q.addInitScript(() => localStorage.setItem('halcyon-settings-2', JSON.stringify({ quality: 'low', name: 'Tester' })));
    await q.goto(FILE + '?still'); await q.waitForFunction(() => window.__game, null, { timeout: 420000 }).catch(() => {});
    await q.waitForFunction(() => !document.getElementById('bVR').hidden, null, { timeout: 30000 }).catch(() => {});
    ok(await q.evaluate(() => !document.getElementById('bVR').hidden), 'a headset is offered PLAY IN VR'); await q.evaluate(() => { document.getElementById('bVR').click(); });
    await q.waitForFunction(() => __game.renderer.xr.isPresenting && __game.game.phase === 'play' && __game.tips.mesh.visible && __game.putter.visible, null, { timeout: 180000 }).catch(() => {});
    const v = await q.evaluate(() => { const g = __game; return { xr: g.renderer.xr.isPresenting, phase: g.game.phase, menu: g.game.menu, tips: g.tips.mesh.visible, putter: g.putter.visible, board: g.panel.mesh.visible, hud: getComputedStyle(document.getElementById('putt')).display }; });
    ok(v.xr && v.phase === 'play' && !v.menu && v.tips && v.putter && !v.board, 'in the headset the hole starts at once: putter in hand, the first card by the ball, no menu in the way ' + JSON.stringify(v));
    { const st = () => q.evaluate(() => ({ L: __game.putterL, tilt: __game.settings.putterTilt, twist: __game.settings.putterTwist, auto: __game.settings.autoPutter, rx: __game.putter.rotation.x, card: __game.fitCard.mesh.visible, kept: JSON.parse(localStorage.getItem('halcyon-settings-2') || '{}') })), R = 'xrDevice.controllers.right';
      const a0 = await st(); await q.evaluate(`${R}.updateButtonValue('squeeze', 1); ${R}.updateAxes('thumbstick', 0.9, -0.9)`);
      await q.waitForFunction(t => __game.settings.putterTilt > t + 0.15 && !__game.settings.autoPutter && __game.fitCard.mesh.visible, a0.tilt, { timeout: 120000 }).catch(() => {});
      const a1 = await st(); ok(a1.card && !a1.auto && a1.tilt > a0.tilt + 0.15 && a1.L > a0.L && Math.abs(a1.rx - a1.tilt) < 0.4, 'grip held, the stick lengthens the club and tilts its shaft, a card says by how much (' + a0.L.toFixed(2) + ' to ' + a1.L.toFixed(2) + ' m, ' + Math.round(a1.tilt * 57.3) + ' deg)');
      await q.evaluate(`${R}.updateButtonValue('trigger', 1); ${R}.updateAxes('thumbstick', -0.9, 0)`); await q.waitForFunction(() => __game.settings.putterTwist > 0.15, null, { timeout: 120000 }).catch(() => {});
      await q.evaluate(`${R}.updateButtonValue('trigger', 0); ${R}.updateAxes('thumbstick', 0, 0); ${R}.updateButtonValue('squeeze', 0)`); await q.waitForFunction(() => !__game.fitCard.mesh.visible, null, { timeout: 60000 }).catch(() => {});
      const a2 = await st(); ok(a2.twist > 0.15 && !a2.card && Math.abs((a2.kept.putterTilt || 0) - a2.tilt) < 1e-6 && a2.kept.autoPutter === false, 'with the trigger it turns the face; letting go keeps the fit (' + Math.round(a2.twist * 57.3) + ' deg)');
      await q.evaluate(`${R}.updateButtonValue('squeeze', 1); ${R}.updateButtonValue('thumbstick', 1)`); await q.waitForFunction(() => __game.settings.autoPutter && __game.settings.putterTilt === 0, null, { timeout: 60000 }).catch(() => {});
      await q.evaluate(`${R}.updateButtonValue('thumbstick', 0); ${R}.updateButtonValue('squeeze', 0)`); const a3 = await st(); ok(a3.auto && a3.tilt === 0 && a3.twist === 0, 'the stick pressed puts the club back'); }
    { const L = 'xrDevice.controllers.left', R = 'xrDevice.controllers.right', P = () => q.evaluate(() => { const g = __game, m = g.panel.mesh, n = g.note.mesh; return { vis: m.visible, float: g.xrm.float, scale: m.scale.x, pos: m.position.toArray(), note: n.visible, npos: n.position.toArray(), ball: [g.ball.x, g.ball.y, g.ball.z], menu: g.game.menu }; }), wait = ms => q.waitForTimeout(ms);
      await q.evaluate(`${L}.position.set(-0.15, 1.35, -0.3); ${L}.quaternion.set(0, 0, 0, 1)`); await q.waitForFunction(() => __game.panel.mesh.visible, null, { timeout: 60000 }).catch(() => {});
      let v = await P(); ok(v.vis && !v.float && v.scale < 0.3 && !v.menu, 'the wrist turned to your face shows the menu on it, small, the game still on');
      await q.evaluate(`${L}.quaternion.set(0, 0, 1, 0)`); await q.waitForFunction(() => !__game.panel.mesh.visible, null, { timeout: 60000 }).catch(() => {}); ok(!(await P()).vis, 'turned away it is gone');
      ok(v.note && Math.hypot(v.npos[0] - v.ball[0], v.npos[2] - v.ball[2]) > 1.2 && v.npos[1] < v.ball[1] + 0.8, 'the first card stands low beyond the ball, not over it');
      await q.evaluate(`${R}.updateButtonValue('b-button', 1)`); await q.waitForFunction(() => __game.xrm.float && __game.panel.mesh.visible, null, { timeout: 60000 }).catch(() => {}); await q.evaluate(`${R}.updateButtonValue('b-button', 0)`); await wait(1500);
      v = await P(); ok(v.vis && v.float && v.scale > 0.5 && v.pos[1] < 1.45 && !v.menu, 'B lifts the menu off the wrist to float low at your side');
      // a grip on the floating menu carries it: aim the right controller at it, hold the grip, move the hand
      await q.evaluate(() => { const g = __game, c = xrDevice.controllers.right, m = g.panel.mesh, rp = g.ctrls[0].parent.position; c.position.set(0.2, 1.3, 0); const d = [m.position.x - rp.x - 0.2, m.position.y - rp.y - 1.3, m.position.z - rp.z], l = Math.hypot(...d); const f = d.map(x => x / l), yaw = Math.atan2(-f[0], -f[2]), pitch = Math.asin(f[1]), ry = g.ctrls[0].parent.rotation.y; const cy = Math.cos((yaw - ry) / 2), sy = Math.sin((yaw - ry) / 2), cx = Math.cos(pitch / 2), sx = Math.sin(pitch / 2); c.quaternion.set(cy * sx, sy * cx, -sy * sx, cy * cx); });
      await wait(2500); await q.evaluate(`${R}.updateButtonValue('squeeze', 1)`); await q.waitForFunction(() => __game.ctrls.some(c => c.userData.hold), null, { timeout: 60000 }).catch(() => {});
      const held = await q.evaluate(() => __game.ctrls.some(c => c.userData.hold && c.userData.hold.mesh === __game.panel.mesh)), p0 = (await P()).pos;
      await q.evaluate(`${R}.position.set(0.5, 1.6, 0.1)`); await wait(2500); const p1 = (await P()).pos; await q.evaluate(`${R}.updateButtonValue('squeeze', 0)`); await wait(1500); const p2 = (await P()).pos;
      ok(held && Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]) > 0.2 && Math.hypot(p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]) < 0.02, 'a grip on the menu carries it with the hand and it stays where it is left'); }
    if (OUT) await q.screenshot({ path: path.join(OUT, 'vr-board.png'), timeout: 120000 }); await q.close(); }
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); srv.close(); if (fails.length) { console.log(fails.length + ' failed'); process.exit(1); } console.log('all ok');
})();
