// KILNBREAKER's check: a bell struck, every kind of sentry broken, a run lost, waves and jars on a screen; then the hip, a slash, a glaze and the sticks in an emulated Quest 3
const path = require('path'), fs = require('fs'), http = require('http'), { chromium } = require('playwright');
const FILE = path.resolve(process.argv[2] || 'dist/kilnbreaker.html'), ROOT = path.dirname(FILE), SHOTS = process.argv[3];
const IWER = fs.readFileSync(require.resolve('iwer/build/iwer.min.js'), 'utf8');
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const TYPES = { '.html': 'text/html', '.json': 'application/json', '.jpg': 'image/jpeg' }, missing = [];
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, d) => { if (e || !f.startsWith(ROOT)) { missing.push(q.url); r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];
const open = async (b, url, errs, init) => { const p = await b.newPage({ viewport: { width: 960, height: 540 }, ...(init ? { userAgent: 'Mozilla/5.0 (X11; Linux x86_64; Quest 3) AppleWebKit/537.36 OculusBrowser/40.0 Chrome/140.0 VR Safari/537.36' } : {}) }); p.on('pageerror', (e) => errs.push(e.message)); if (init) for (const i of init) await p.addInitScript(i);
  await p.goto(url); await p.waitForFunction(() => window.__kiln, null, { timeout: 60000 }); await p.waitForTimeout(1500); return p; };

async function screen(b, url, errs) {
  const p = await open(b, url, errs); await p.click('#play'); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const k = __kiln, o = {}; k.stopLoop(); k.yaw = 0; k.rig.position.set(-1.25, 0, 2.1); k.simulate(.3); k.pitch = .05; k.strike(); k.simulate(1.5); o.bell = k.mode + ' ' + k.wave;
    let g = false; const fight = (s) => { for (let i = 0; i < s * 60; i++) { const e = k.foes.filter((e) => e.alive).sort((a, b) => a.chest.distanceTo(k.head.pos) - b.chest.distanceTo(k.head.pos))[0];
      if (e) { const d = e.chest.clone().sub(k.head.pos), l = Math.hypot(d.x, d.z); k.yaw = Math.atan2(-d.x, -d.z); k.pitch = Math.atan2(d.y, l) + .1; const up = e.state === 'strike' || (e.state === 'wind' && e.t < .12);
        if (up !== g) k.setGuard(g = up); if (!up) { if (l < 1.5 && i % 26 === 0) k.strike(); if (l > 1.4) { k.rig.position.x += d.x / l * .04; k.rig.position.z += d.z / l * .04; } } } k.update(1 / 60); } };
    k.startRun(); k.queue.length = 0; o.kinds = {};
    for (const kind of ['ewer', 'slip', 'bast', 'spit', 'lord']) { k.queue.length = 0; const e = k.spawn(kind); let t = 0; while (e.alive && t < 90) { k.P.hp = 100; fight(.5); t += .5; } o.kinds[kind] = e.alive ? 'stands' : t; }
    k.startRun(); k.setGuard(false); g = false; let t = 0; while (k.mode === 'run' && t < 150) { k.simulate(1); t++; } o.lost = k.mode + ' after ' + t + ' s';
    k.startRun(); o.jars = 0; for (let i = 0; i < 240 && k.wave < 4; i++) { k.P.hp = 100; fight(1); if (k.mode === 'boon') { const j = k.hits.find((h) => h.jar && h.on && h.o.position.y > .1); if (j) { j.hit(5); o.jars++; } } } o.wave = k.wave;
    o.sound = k.foes.every((e) => e.p.every((v) => Number.isFinite(v.x + v.y + v.z))); k.render(); return o; });
  const g = await p.evaluate(() => { const k = __kiln, gl = k.renderer.getContext(), o = {}; while (gl.getError()); for (const n of ['full', 'balanced', 'light']) { k.setLook(n); k.render(); k.render(); const e = gl.getError(); k.renderer.info.reset(); k.renderer.render(k.scene, k.camera); o[n] = [e, k.renderer.info.render.calls, k.renderer.info.render.triangles]; } k.setLook('full'); k.render(); return o; });
  ok(Object.values(g).every((v) => !v[0]), 'every graphics level draws (error, draws, triangles): ' + JSON.stringify(g));
  if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, 'screen.png') }); }
  ok(r.bell === 'run 1', 'striking the first bell begins a run: ' + r.bell);
  ok(Object.values(r.kinds).every((v) => v !== 'stands'), 'every kind of sentry can be broken (seconds): ' + JSON.stringify(r.kinds));
  ok(r.lost.startsWith('lobby'), 'standing still loses: ' + r.lost);
  ok(r.wave >= 4 && r.jars >= 3, 'waves go on through the jars: wave ' + r.wave + ', ' + r.jars + ' jars'); ok(r.sound, 'no sentry has left the numbers'); await p.close();
}
async function quest(b, url, errs) {
  const p = await open(b, url, errs, [{ content: IWER }, { content: `{const d=new IWER.XRDevice(IWER.metaQuest3);d.installRuntime();d.stereoEnabled=false;window.D=d;d.position.set(0,1.65,0);d.controllers.right.position.set(.25,1.2,-.35);d.controllers.left.position.set(-.25,1.2,-.35)}` }]);
  await p.waitForFunction(() => !document.getElementById('vr').disabled, null, { timeout: 15000 }); await p.click('#vr'); await p.waitForTimeout(2500);
  const st = () => p.evaluate(() => ({ held: __kiln.hands[1].held?.k, slots: __kiln.weapons.filter((w) => w.slot >= 0).length, fo: __kiln.P.fo, x: __kiln.rig.position.x, z: __kiln.rig.position.z, ry: __kiln.rig.rotation.y, hp: __kiln.foes[0]?.hp }));
  const R = (x, y, z) => p.evaluate((a) => D.controllers.right.position.set(...a), [x, y, z]), btn = (h, n, v) => p.evaluate(([h, n, v]) => D.controllers[h].updateButtonValue(n, v), [h, n, v]), w = (ms) => p.waitForTimeout(ms);
  const n = await p.evaluate(() => { let n = 0; __kiln.scene.traverseVisible((m) => { if (m.isMesh) n += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1); }); return Math.round(n); });
  ok(n < 150000, 'the headset draws the lighter yard: ' + n + ' triangles an eye');
  await R(.25, .97, -.04); await w(500); await btn('right', 'squeeze', 1); await w(500); await R(.2, 1.25, -.4); await w(700);
  let s = await st(); ok(s.held === 'hook' && s.slots === 1, 'a blade is drawn from the hip: ' + s.held);
  const till = (f) => p.waitForFunction(f, null, { timeout: 12000 }).catch(() => {});
  await p.evaluate(() => { const k = __kiln, e = k.spawn('ewer'), z = k.head.pos.z - .85; e.place(0, z, 0); e.stagger(20); });
  for (let i = 0; i < 24 && (await st()).hp > 61; i++) { await R(i % 2 ? .5 : -.45, 1.35, -.5); await w(130); }
  s = await st(); ok(s.hp === undefined || s.hp < 62, 'a slash of the arm cuts: ' + s.hp + ' of 62');
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'quest.png') });
  await R(.25, .97, -.04); await w(2500); await btn('right', 'squeeze', 0); await till(() => !__kiln.hands[1].held && __kiln.weapons.filter((w) => w.slot >= 0).length === 2); s = await st(); ok(!s.held && s.slots === 2, 'let go at the hip it is sheathed');
  const f0 = s.fo; await btn('left', 'trigger', 1); await w(900); await btn('left', 'trigger', 0); await w(400); s = await st(); ok(s.fo < f0, 'the left trigger casts a glaze');
  await p.evaluate(() => D.controllers.right.updateAxes('thumbstick', 1, 0)); await w(400); await p.evaluate(() => { D.controllers.right.updateAxes('thumbstick', 0, 0); D.controllers.left.updateAxes('thumbstick', 0, -1); }); await w(700); const q = await st();
  ok(Math.abs(q.ry + Math.PI / 6) < .02 && Math.hypot(q.x - s.x, q.z - s.z) > .1, 'the right stick turns, the left walks'); await p.close();
}
(async () => {
  await new Promise((r) => srv.listen(0, r)); const url = `http://localhost:${srv.address().port}/${path.basename(FILE)}`, errs = [], x = process.env.PWCHROME || undefined;
  const a = await chromium.launch({ executablePath: x, args: ARGS }), c = await chromium.launch({ executablePath: x, args: [...ARGS, '--disable-blink-features=WebXR'] });
  try { await Promise.all([screen(a, url, errs), quest(c, url, errs)]); } catch (e) { ok(false, e.message.split('\n')[0]); }
  ok(!errs.length, 'no page errors ' + errs.slice(0, 3)); ok(!missing.length, 'every file is there ' + missing.slice(0, 5));
  await a.close(); await c.close(); srv.close(); process.exit(bad ? 1 : 0);
})();
