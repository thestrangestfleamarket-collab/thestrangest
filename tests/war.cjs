// THE WAR TABLE CHECK: node tests/war.cjs [dist/war.html] [folder for pictures]. With no game data (the website has none): the data reader on a made-up disc, the engine's interface, the page asking for your data on a screen and in an emulated Quest 3. With WAR_DISC=<a disc image>: the page fetching the game through /war/disc. With WAR_DATA=<folder from tools/war-data.mjs>: a mission on a screen (a box of units picked and sent, the base deployed, a power plant built and placed), the ground with height and bodies standing on it; then the same table in an emulated Quest 3 in passthrough and in VR, worked by a controller's ray.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const fails = [], ok = (c, m) => { if (!c) { fails.push(m); console.log((process.env.GITHUB_ACTIONS ? '::error title=war::' : 'FAIL ') + m); } else console.log('ok   ' + m); };
const PAGE = path.resolve(process.argv[2] || 'dist/war.html'), OUT = process.argv[3], ASSETS = path.join(path.dirname(PAGE), 'war-assets'), DATA = process.env.WAR_DATA && path.resolve(process.env.WAR_DATA), DISC = process.env.WAR_DISC && path.resolve(process.env.WAR_DISC);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json' };
const srv = require('http').createServer((q, r) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (p === '/war/disc' || p === '/war/disc-real') { const m = /^bytes=(\d+)-(\d+)$/.exec(q.headers.range || ''); if (!DISC || !m || p === '/war/disc') { r.writeHead(502); r.end(); return; }
    const n = +m[2] - +m[1] + 1, buf = Buffer.alloc(n), fd = fs.openSync(DISC, 'r'); fs.readSync(fd, buf, 0, n, +m[1]); fs.closeSync(fd); r.writeHead(206, { 'content-type': 'application/octet-stream' }); r.end(buf); return; }
  const f = p === '/war' ? PAGE : p.startsWith('/war-assets/') ? path.join(ASSETS, p.slice(12)) : DATA && p.startsWith('/war-data/') ? path.join(DATA, p.slice(10)) : null;
  if (!f || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});

// a plain MIX archive: a count, the body's size, the index, the body
function mix(n, body) { const b = Buffer.alloc(6 + 12 * n + body); b.writeUInt16LE(n, 0); b.writeUInt32LE(body, 2); return new Uint8Array(b); }
// an ISO 9660 image holding the given files in its root
function iso(label, files) {
  const sector = 2048, names = Object.keys(files); let next = 20; const where = {};
  for (const n of names) { where[n] = next; next += Math.ceil(files[n].length / sector) || 1; }
  const img = Buffer.alloc(next * sector), pvd = 16 * sector, root = 18 * sector;
  img[pvd] = 1; img.write('CD001', pvd + 1); img.write(label.padEnd(32), pvd + 40);
  const rec = (at, name, lba, size, dir) => { const len = 33 + name.length + (name.length % 2 ? 0 : 1); img[at] = len; img.writeUInt32LE(lba, at + 2); img.writeUInt32LE(size, at + 10); img[at + 25] = dir ? 2 : 0; img[at + 32] = name.length; img.write(name, at + 33, 'latin1'); return len; };
  rec(pvd + 156, '\0', 18, sector, true);
  let at = root; at += rec(at, '\0', 18, sector, true); at += rec(at, '\x01', 18, sector, true);
  for (const n of names) { at += rec(at, n + ';1', where[n], files[n].length, false); Buffer.from(files[n]).copy(img, where[n] * sector); }
  return new Uint8Array(img);
}

(async () => {
  // the data reader
  const D = await import(require('url').pathToFileURL(path.resolve('src/war/gamedata.js')));
  ok(D.isPlainMix(mix(3, 100)) && !D.isPlainMix(mix(3, 100).subarray(1)) && !D.isPlainMix(new Uint8Array(4)), 'a MIX archive is told from something that is not one');
  const disc = {}; for (const n of ['CONQUER', 'DESERT', 'TEMPERAT', 'WINTER', 'SOUNDS', 'GENERAL', 'SCORES']) disc[n + '.MIX'] = mix(2, 5000 + n.length);
  const bytes = iso('GDI95', disc), src = (name, b) => ({ name, size: b.length, read: async (o, n) => b.subarray(o, o + n) });
  const got = await D.collectGameData([src('GDI95.ISO', bytes)]);
  ok(got.size === 7 && got.get('GENERAL.MIX').length === disc['GENERAL.MIX'].length && got.get('CONQUER.MIX').length === disc['CONQUER.MIX'].length, 'a disc image is read: its seven archives come out whole');
  ok(D.missingFiles(got).join() === 'CCLOCAL.MIX,TRANSIT.MIX,SPEECH.MIX,UPDATEC.MIX', 'what a disc without its installer still lacks is named');
  const two = await D.collectGameData([src('GDI95.ISO', bytes), src('NOD95.ISO', iso('NOD95', disc))]);
  ok(two.has('gdi/GENERAL.MIX') && two.has('nod/GENERAL.MIX') && two.has('CONQUER.MIX') && !two.has('GENERAL.MIX'), 'two discs: each side keeps its own missions, the rest is shared');
  let threw = false; try { D.explode(new Uint8Array([9, 9, 9])); } catch (e) { threw = true; } ok(threw, 'a stream that is not compressed data is refused');

  // the engine's interface (no game data: it is not started)
  const M = await require(path.join(ASSETS, 'tdengine.js'))({ print() {}, printErr() {}, locateFile: f => path.join(ASSETS, f) });
  const L = Object.fromEntries(M.UTF8ToString(M._td_layout()).split('\n').filter(Boolean).map(l => l.split('=')).map(([k, v]) => [k, +v]));
  ok(L.CNCObjectStruct > 300 && L['CNCObjectStruct.PositionX'] > 0 && L['CNCSidebarStruct.Entries'] > 0 && L['CNCShroudEntryStruct'] > 0, 'the engine loads and says how its state is laid out');
  ok(['_td_init', '_td_start', '_td_advance', '_td_state', '_td_shape', '_td_ground', '_td_remap', '_td_sound', '_td_input', '_td_sidebar', '_td_save_load'].every(f => typeof M[f] === 'function'), 'every call the page makes is there');

  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const URL = 'http://127.0.0.1:' + srv.address().port + '/war';
  const b = await chromium.launch({ ...(process.env.PWCHROME ? { executablePath: process.env.PWCHROME } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--autoplay-policy=no-user-gesture-required'] });
  const errs = [], watch = pg => pg.on('pageerror', e => errs.push(e.message.slice(0, 300)));
  const until = (pg, fn, arg) => pg.waitForFunction(fn, arg, { polling: 50, timeout: 90000 }).then(() => true, () => false);
  const shot = async (pg, n) => { if (OUT) { fs.mkdirSync(OUT, { recursive: true }); await pg.screenshot({ path: path.join(OUT, n + '.png') }); } };
  const XRD = fs.readFileSync(require.resolve('iwer/build/iwer.js'), 'utf8') + ';window.__xrd=new IWER.XRDevice(IWER.metaQuest3,{stereoEnabled:false});window.__xrd.installRuntime({forceInstall:true});window.__xrd.position.set(0,1.6,0);';

  // the page with no data, as the website serves it
  let pg = await b.newPage({ viewport: { width: 960, height: 540 } }); watch(pg);
  await pg.goto(URL); ok(await until(pg, () => window.__war && !document.getElementById('data').hidden), 'when the game cannot be fetched the page asks for a copy of yours');
  ok(await pg.evaluate(() => document.getElementById('play').hidden && __war.state === 'lobby' && !__war.engine), 'and starts nothing until it has it');
  await pg.setInputFiles('#pick', [{ name: 'CONQUER.MIX', mimeType: 'application/octet-stream', buffer: Buffer.from(mix(2, 64)) }]);
  ok(await until(pg, () => /missing/i.test(document.getElementById('status').textContent)), 'a file that is not enough is refused, and what is missing is named');
  await shot(pg, '01-no-data'); await pg.close();
  pg = await b.newPage({ viewport: { width: 960, height: 540 } }); watch(pg); await pg.addInitScript(XRD);
  await pg.goto(URL); ok(await until(pg, () => window.__war && !document.getElementById('data').hidden), 'in a headset the same');
  await pg.close();

  if (DISC) { pg = await b.newPage({ viewport: { width: 960, height: 540 } }); watch(pg);
    await pg.goto(URL + '?disc=/war/disc-real'); ok(await until(pg, () => window.__war && __war.engine && !document.getElementById('play').hidden), 'with a disc behind /war/disc the page fetches the game itself and is ready, nothing asked');
    await pg.reload(); ok(await until(pg, () => window.__war && __war.engine && !document.getElementById('play').hidden), 'and after a reload it is ready from what the browser kept');
    await pg.close(); }
  if (!DATA) console.log('     (no WAR_DATA folder: the game itself is not played; see tools/war-data.mjs)');
  else {
    const Q = '?data=/war-data/&fast=6';
    pg = await b.newPage({ viewport: { width: 960, height: 540 } }); watch(pg);
    await pg.goto(URL + Q + '&play=1'); ok(await until(pg, () => window.__war && __war.state === 'play' && __war.table.objects.length > 20), 'the first mission starts on a screen');
    ok(await pg.evaluate(() => { const t = __war.table, L = t.land; return t.map.w === 27 && t.map.h === 23 && L.mesh.geometry.attributes.position.count === 55 * 47 && L.water && Math.min(...L.heights) < -4 && Math.max(...L.heights) > 10 && Math.abs(L.height(300, 300)) < 4 && L.height(96, 24) > 8; }), 'the map is real ground: the sea lies lower than the land, the rock stands above it');
    ok(await until(pg, () => { const B = __war.table.bodies; return B.men.size >= 4 && [...B.flocks.values()].some(f => f && f.n >= 1 && f.parts.length); }), 'the soldiers are animated bodies and the construction vehicle a model, standing on it');
    ok(await pg.evaluate(() => { let sun = null; __war.table.group.parent.traverse(o => { if (o.isDirectionalLight) sun = o; }); return sun && sun.castShadow && __war.table.land.mesh.receiveShadow && __war.table.clip.length === 4; }), 'a sun lights it and throws shadows; nothing is drawn past the table\'s edge');
    const at = (x, y) => pg.evaluate(([x, y]) => { const v = __war.table.toWorld(x, y, 0).project(__war_camera()), r = document.querySelector('canvas').getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }, [x, y]);
    await pg.evaluate(() => { window.__war_camera = () => { let c = null; __war.table.group.parent.traverse(o => { if (o.isPerspectiveCamera) c = o; }); return c; }; });
    const men = await pg.evaluate(() => __war.table.objects.filter(o => o.type === 1 && o.owner === 0).map(o => [o.x, o.y]));
    const lo = [Math.min(...men.map(m => m[0])) - 14, Math.min(...men.map(m => m[1])) - 14], hi = [Math.max(...men.map(m => m[0])) + 14, Math.max(...men.map(m => m[1])) + 14];
    const a = await at(lo[0], lo[1]), c = await at(hi[0], hi[1]);
    await pg.mouse.move(a[0], a[1]); await pg.mouse.down(); await pg.mouse.move(c[0], c[1], { steps: 6 }); await pg.mouse.up();
    ok(await until(pg, n => __war.table.objects.filter(o => o.selected && o.type === 1).length >= n, men.length), 'a box dragged with the mouse picks the soldiers in it');
    const to = await at(lo[0] - 60, lo[1] + 40); await pg.mouse.click(to[0], to[1]);
    ok(await until(pg, x => __war.table.objects.some(o => o.selected && o.type === 1 && o.x < x - 20), lo[0] + 14), 'a click on the ground sends them there');
    const mcv = await pg.evaluate(() => { const m = __war.table.objects.find(o => o.name === 'MCV'); return [m.x, m.y]; }), mp = await at(mcv[0], mcv[1]);
    await pg.mouse.click(mp[0], mp[1]); await until(pg, () => __war.table.objects.some(o => o.name === 'MCV' && o.selected)); await pg.mouse.click(mp[0], mp[1]);
    ok(await until(pg, () => __war.table.objects.some(o => o.type === 4 && o.owner === 0 && o.asset === 'FACT')), 'a click on the picked construction vehicle sets up the base');
    ok(await until(pg, () => __war.sidebar && __war.sidebar.columns[0].some(e => e.asset === 'NUKE')), 'the build panel offers a power plant');
    const tile = await pg.evaluate(() => { const P = __war.panel, h = P.hits.find(q => q.id === 'build'), v = new (__war.table.group.position.constructor)((h.x + h.w / 2) / P.canvas.width - 0.5, 0.5 - (h.y + h.h / 2) / P.canvas.height, 0); v.x *= P.mesh.geometry.parameters.width; v.y *= P.mesh.geometry.parameters.height; P.mesh.localToWorld(v).project(__war_camera()); const r = document.querySelector('canvas').getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; });
    await pg.mouse.click(tile[0], tile[1]);
    ok(await until(pg, () => __war.sidebar.columns[0][0].constructing || __war.sidebar.columns[0][0].completed), 'a click on its picture on the panel starts building it');
    ok(await until(pg, () => __war.sidebar.columns[0][0].completed), 'it is finished and waits to be placed');
    await pg.mouse.click(tile[0], tile[1]); ok(await until(pg, () => !!__war.placing), 'a click on it picks it up to place');
    const spot = await pg.evaluate(() => { const t = __war.table, g = __war.engine.placement(), sw = t.map.w + 2, f = [...new Set(__war.placing.footprint)]; for (let y = 0; y < t.map.h; y++) for (let x = 0; x < t.map.w; x++) if ((g[(y + 1) * sw + x + 1] & 2) && f.every(o => g[(y + 1 + (o >> 7)) * sw + x + 1 + (o & 127)] & 1)) return [x * 24 + 12, y * 24 + 12]; return null; });
    const sp = await at(spot[0], spot[1]); await pg.mouse.move(sp[0], sp[1]); await pg.waitForTimeout(200); await shot(pg, '02-placing');
    ok(await pg.evaluate(() => __war.placeOk === true && __war.table.fills.length >= 4), 'its footprint shows green on ground it may stand on');
    await pg.mouse.click(sp[0], sp[1]);
    ok(await until(pg, () => __war.table.objects.some(o => o.type === 4 && o.owner === 0 && o.asset.startsWith('NUKE'))), 'a click there puts the power plant on the table');
    await pg.keyboard.press('Escape'); ok(await pg.evaluate(() => __war.paused && __war.panel.menu && __war.panel.menu.title === 'PAUSED'), 'Esc pauses and shows the menu');
    await shot(pg, '03-screen'); await pg.close();

    for (const [mode, btn] of [['passthrough', '#ar'], ['VR', '#vr']]) {
      const vr = await b.newPage({ viewport: { width: 960, height: 540 } }); watch(vr); await vr.addInitScript(XRD);
      await vr.goto(URL + Q); ok(await until(vr, btn => window.__war && __war.engine && !document.querySelector(btn).hidden, btn), mode + ': its button shows in a headset');
      await vr.click(btn); await vr.click('#goGDI');
      ok(await until(vr, () => __war.state === 'play' && __war.table.objects.length > 20 && __war.pointers.length === 3 && document.querySelector('canvas').getContext), mode + ': the mission starts');
      ok(await until(vr, () => { const p = __war.table.group.position; return p.z < -0.5 && p.y > 0.5 && p.y < 1.05; }), mode + ': the table is put before you, below eye height');
      ok(await vr.evaluate(m => __war.ar === (m !== 'VR'), mode), mode + (mode === 'VR' ? ': the dark room is drawn round the table' : ': nothing is drawn round the table'));
      const aim = (x, y) => vr.evaluate(([x, y]) => { const w = __war.table.toWorld(x, y, 0), c = __xrd.controllers.right; c.position.set(0.25, 1.25, -0.25); const f = [w.x - 0.25, w.y - 1.25, w.z + 0.25], l = Math.hypot(...f); f[0] /= l; f[1] /= l; f[2] /= l; const s = Math.sqrt((1 - f[2]) * 2); c.quaternion.set(f[1] / s, -f[0] / s, 0, s / 2); }, [x, y]);
      const pull = async () => { await vr.evaluate(() => __xrd.controllers.right.updateButtonValue('trigger', 1)); await vr.waitForTimeout(150); await vr.evaluate(() => __xrd.controllers.right.updateButtonValue('trigger', 0)); await vr.waitForTimeout(150); };
      const m = await vr.evaluate(() => { const o = __war.table.objects.find(q => q.name === 'MCV'); return [o.x, o.y]; });
      await aim(m[0], m[1]); ok(await until(vr, () => { const p = __war.pointers.find(q => q.live && q.hit); return !!p; }), mode + ': a controller\'s ray finds the ground');
      await pull(); ok(await until(vr, () => __war.table.objects.some(o => o.name === 'MCV' && o.selected)), mode + ': the trigger picks the unit under the ray');
      await pull(); ok(await until(vr, () => __war.table.objects.some(o => o.type === 4 && o.owner === 0 && o.asset === 'FACT')), mode + ': and again sets up the base');
      await vr.evaluate(() => __xrd.controllers.left.updateAxes('thumbstick', 0, -1)); await vr.waitForTimeout(1500); await vr.evaluate(() => __xrd.controllers.left.updateAxes('thumbstick', 0, 0));
      ok(await vr.evaluate(() => { const t = __war.table; return t.scale > Math.min(t.width / t.size.x, t.depth / t.size.y) * 1.08; }), mode + ': the whole map is on the table at first, and the left stick brings it closer');
      const c0 = await vr.evaluate(() => { const t = __war.table; t.center.x = t.size.x / 2; t.place(); return t.center.x; });
      await vr.evaluate(() => __xrd.controllers.right.updateAxes('thumbstick', -1, 0)); await vr.waitForTimeout(500); await vr.evaluate(() => __xrd.controllers.right.updateAxes('thumbstick', 0, 0));
      ok(await vr.evaluate(c => __war.table.center.x < c - 5, c0), mode + ': the right stick slides the map across the table');
      await shot(vr, mode === 'VR' ? '05-vr' : '04-passthrough'); await vr.close();
    }
  }
  ok(!errs.length, 'no script errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); srv.close();
  console.log(fails.length ? fails.length + ' FAILED' : 'ALL PASSED'); process.exit(fails.length ? 1 : 0);
})();
