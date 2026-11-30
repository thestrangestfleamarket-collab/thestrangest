// THE EMBERFALL CHECK: node tests/ember.cjs [dist/ember.html] [folder for pictures]. The page starts on the first of EMBERFALL's own lands with the grid drawn on it; your ten and the first wave stand on open tiles at the land's height, a person about a tile tall; a click picks a unit, a click on a marked tile moves it, a click on a foe strikes; the horde takes its turn. Then every level: it builds with no tower pad and none of the tower defense's furniture its row does not name, its tiles and heights are well-formed, no open tile of either side's rows is sealed off, everyone stands at the land's height, two computers play it to OVERRUN, the best wave is kept for that level, and PLAY AGAIN raises the next level (the last wraps to the first). Then a boon, and an emulated Quest 3, in VR and in passthrough: the land a table before you, a ray picks a unit and ends the turn on the board, a grip carries the table.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const fails = [], ok = (c, m) => { if (!c) { fails.push(m); console.log((process.env.GITHUB_ACTIONS ? '::error title=ember::' : 'FAIL ') + m); } else console.log('ok   ' + m); };
const PAGE = path.resolve(process.argv[2] || 'dist/ember.html'), OUT = process.argv[3];
const srv = require('http').createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(fs.readFileSync(PAGE)); });
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const URL = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.PWCHROME || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const errs = [], watch = pg => pg.on('pageerror', e => errs.push(e.message.slice(0, 300)));
  const until = (pg, fn, arg, timeout = 120000) => pg.waitForFunction(fn, arg, { polling: 100, timeout }).then(() => true, () => false);
  const shot = async (pg, n) => { if (OUT) { fs.mkdirSync(OUT, { recursive: true }); await pg.screenshot({ path: path.join(OUT, n + '.png'), timeout: 120000 }); } };
  // a dozen headset frames with the head leant and turned: how often the board goes to the GPU, the point lights and shadow casters, the most shadow maps drawn in a frame, how far the board moved in the room
  const xrFrames = (pg, g) => pg.evaluate(async g => {
    const W = window[g], r = W.R.renderer, gl = r.getContext(), hud = document.getElementById('hud'), s = r.xr.getSession(), X = W.XR, p0 = X.panel.position.clone(), ti = gl.texImage2D, ts = gl.texSubImage2D, sr = r.shadowMap.render;
    let ups = 0, frames = 0, sh = 0, maxSh = 0;
    gl.texImage2D = function (...a) { if (a.includes(hud)) ups++; return ti.apply(this, a); }; gl.texSubImage2D = function (...a) { if (a.includes(hud)) ups++; return ts.apply(this, a); };
    r.shadowMap.render = function (ls) { for (const l of ls) if (l.castShadow && l.visible && l.shadow.needsUpdate && l.intensity > 0) sh += l.isPointLight ? 6 : 1; return sr.apply(this, arguments); };
    __xrd.position.set(.2, 1.55, .1); __xrd.quaternion.set(0, .2588, 0, .9659);
    await new Promise(done => { const f = () => { maxSh = Math.max(maxSh, sh); sh = 0; if (++frames < 13) s.requestAnimationFrame(f); else done(); }; s.requestAnimationFrame(f); });
    gl.texImage2D = ti; gl.texSubImage2D = ts; r.shadowMap.render = sr; __xrd.position.set(0, 1.6, 0); __xrd.quaternion.set(0, 0, 0, 1);
    let pl = 0, cast = 0; W.R.scene.traverseVisible(o => { if (o.isPointLight) pl++; if (o.isLight && o.castShadow) cast++; });
    return { ups, frames: frames - 1, maxSh, pl, cast, moved: X.panel.position.distanceTo(p0) };
  }, g);
  const xrCheap = (h, mode) => ok(h.ups <= h.frames / 2 && h.maxSh <= 1 && h.pl <= 7 && h.cast <= 2 && h.moved < 1e-3, mode + ': a headset frame stays cheap and steady (the board sent to the GPU ' + h.ups + ' times in ' + h.frames + ' frames, ' + h.pl + ' point lights, ' + h.cast + ' shadow casters, at most ' + h.maxSh + ' shadow map a frame) and the board stays put as the head leans and turns (' + h.moved.toFixed(4) + ' m)');

  const pg = await b.newPage({ viewport: { width: 640, height: 360 } }); watch(pg);
  await pg.goto(URL + '#seed=4');
  ok(await until(pg, () => window.__ember && __ember.state && __ember.G.t > .9), 'the page starts and a stand begins');
  const land = await pg.evaluate(() => { const e = __ember, g = e.grid, TR = e.SK.G.TERRAIN, b = e.board(); return { b, level: e.level, name: e.SK.G.MAPS.ember.name, rows: g.tiles.length, cols: g.tiles[0].length, open: g.tiles.join('').split('').filter(l => !TR[l].solid).length, letters: g.tiles.join('').split('').every(l => TR[l]), lines: !!(e.EM.lines && e.EM.lines.parent), fill: !!(e.EM.fill && e.EM.fill.parent), rings: e.EM.rings.count, map: e.SK.G.MAPS.ember.mode, phase: e.G.phase, mons: e.G.mons.length, towers: e.G.towers.length }; });
  ok(land.level === 0 && land.b.id === 'weir' && land.b.pieces >= 36 && land.b.bio === 'ashen' && land.phase === 'play' && land.towers === 0 && land.b.pads === 0, 'the first level stands (' + land.name + ', ' + land.b.pieces + ' pieces of ' + land.b.kinds.join('+') + ') with no pad and no tower defense running on it');
  ok(land.rows === 11 && land.cols === 9 && land.letters && land.open >= 60 && land.lines && land.fill && land.rings === 14 && land.map === 'horde' && land.b.falls >= 1 && land.b.edgeFall, 'a nine by eleven grid is drawn on it, ' + land.open + ' tiles open, a ring under each of the fourteen, a fall above the pool and one off the land\'s edge');
  const set = await pg.evaluate(() => {
    const e = __ember, s = e.state, G = e.SK.G, ents = e.ents(), g = e.grid;
    const stand = ents.every(n => { const u = G.unitById(s, n.id), t = e.tile(n.c, n.r); return u && u.x === n.c && u.y === n.r && !G.ground(s, u.x, u.y).solid && Math.abs(n.y - e.ground(n.x, n.z)) < .02 && t.x > 0 && t.x < 640 && t.y > 0 && t.y < 360; });
    const centred = ents.every(n => { const dx = n.x - (g.O[0] + n.c * g.Cv[0] + n.r * g.Rv[0]), dz = n.z - (g.O[1] + n.c * g.Cv[1] + n.r * g.Rv[1]); return Math.hypot(dx, dz) < .05; });
    const tall = ents.filter(n => n.owner === 0).map(n => n.top / 1.5);
    return { mine: s.units.filter(u => u.owner === 0).length, foes: s.units.filter(u => u.owner === 1).length, zone: s.units.every(u => (u.owner === 0 ? u.y >= 8 : u.y < 3)), types: [...new Set(s.units.map(u => u.type))].sort().join(' '), ents: ents.length, stand, centred, lo: Math.min(...tall), hi: Math.max(...tall), wave: s.horde.wave, drawn: e.G.mons.length };
  });
  ok(set.mine === 10 && set.foes === 4 && set.zone && set.wave === 1 && set.ents === 14 && set.drawn === 4, 'your ten stand on the near rows and the first wave of four on the far ones (' + set.types + ')');
  ok(set.stand && set.centred, 'every one of them is on an open tile, at its middle, at the ground\'s height, in view');
  ok(set.lo >= .88 && set.hi <= 1.08, 'a person is about a tile tall (' + set.lo.toFixed(2) + ' to ' + set.hi.toFixed(2) + ' of a tile)');
  await shot(pg, '01-start');

  const settle = (what = 'true') => pg.evaluate(w => { const f = new Function('return ' + w); let n = 0; while (n++ < 900 && !(__ember.G.t >= __ember.EM.busy && f())) __ember.simulate(.1); __ember.tick(1 / 30, true); return n < 900; }, what);
  const mover = await pg.evaluate(() => { const e = __ember, s = e.state, u = s.units.find(q => q.type === 'strider'); return { id: u.id, at: e.tile(u.x, u.y), x: u.x, y: u.y }; });
  await until(pg, () => __ember.G.t >= __ember.EM.busy);
  await pg.mouse.move(mover.at.x, mover.at.y - 8); ok(await until(pg, m => { const t = __ember.EM.hover; return t && t.c === m.x && t.r === m.y; }, mover, 30000), 'the pointer over a unit finds its tile');
  await pg.mouse.click(mover.at.x, mover.at.y - 8);
  ok(await until(pg, id => __ember.EM.sel === id && __ember.EM.moves.length > 0, mover.id, 30000), 'a click on one of yours picks it and marks where it can go');
  await shot(pg, '02-picked');
  await pg.evaluate(() => __ember.R.renderer.setAnimationLoop(null));
  const to = await pg.evaluate(() => { const e = __ember, m = e.EM.moves.slice().sort((p, q) => p.y - q.y || Math.abs(p.x - 4) - Math.abs(q.x - 4))[0]; return { x: m.x, y: m.y, at: e.tile(m.x, m.y) }; });
  await pg.mouse.click(to.at.x, to.at.y);
  ok(await until(pg, a => { const u = __ember.SK.G.unitById(__ember.state, a.id); return u.x === a.x && u.y === a.y && __ember.state.active && __ember.state.active.moved; }, { id: mover.id, x: to.x, y: to.y }, 30000), 'a click on a marked tile moves it there in the rules');
  await settle();
  ok(await until(pg, a => { const n = __ember.ents().find(q => q.id === a.id), t = __ember.grid, wx = t.O[0] + a.x * t.Cv[0] + a.y * t.Rv[0], wz = t.O[1] + a.x * t.Cv[1] + a.y * t.Rv[1]; return !n.walking && Math.hypot(n.x - wx, n.z - wz) < .05 && Math.abs(n.y - __ember.ground(n.x, n.z)) < .02; }, { id: mover.id, x: to.x, y: to.y }, 60000), 'and it walks there over the ground');

  const endTurn = async () => { await settle('__ember.state.turn === 0'); await pg.keyboard.press('Space'); };
  const before = await pg.evaluate(() => __ember.state.units.filter(u => u.owner === 1).map(u => u.id + ':' + u.x + ',' + u.y).join(' '));
  await endTurn();
  ok(await pg.evaluate(() => { let n = 0; while (n++ < 100 && __ember.EM.turn !== 1) __ember.simulate(.1); return __ember.EM.turn === 1 && __ember.state.turn === 1; }), 'END TURN gives the horde its turn');
  await pg.evaluate(() => { __ember.simulate(1.2); __ember.tick(1 / 30, true); }); await shot(pg, '03-horde');
  ok(await settle('__ember.state.turn === 0 && __ember.EM.turn === 0'), 'the horde plays in the page and the turn comes back');
  const after = await pg.evaluate(() => __ember.state.units.filter(u => u.owner === 1).map(u => u.id + ':' + u.x + ',' + u.y).join(' '));
  ok(before !== after, 'the horde has moved (' + before + ' -> ' + after + ')');

  let struck = null;
  for (let turn = 0; turn < 14 && !struck; turn++) {
    await settle('__ember.state.turn === 0 || __ember.EM.over');
    const aim = await pg.evaluate(() => {
      const e = __ember, s = e.state, G = e.SK.G;
      for (const u of s.units) { if (u.owner !== 0 || !G.canUse(s, 0, u) || G.stats(u).kind === 'heal' || G.stats(u).kind === 'blast') continue; const t = G.targets(s, u).find(p => { const v = G.unitAt(s, p.x, p.y); return v && v.owner === 1; }); if (t) { const v = G.unitAt(s, t.x, t.y); return { id: u.id, type: u.type, at: e.tile(u.x, u.y), foe: v.id, hp: v.hp, to: e.tile(t.x, t.y) }; } }
      return null;
    });
    if (!aim) { await endTurn(); await pg.evaluate(() => __ember.simulate(.5)); continue; }
    await pg.mouse.click(aim.at.x, aim.at.y - 8);
    await until(pg, id => __ember.EM.sel === id && __ember.EM.acts.length > 0, aim.id, 30000);
    await pg.evaluate(() => __ember.tick(1 / 30, true)); await shot(pg, '04-aim');
    await pg.mouse.click(aim.to.x, aim.to.y - 8);
    struck = (await until(pg, id => __ember.state.active && __ember.state.active.id === id && __ember.state.active.acted, aim.id, 30000)) ? aim : null;
    if (!struck) break;
    await pg.evaluate(() => { __ember.simulate(.45); __ember.tick(1 / 30, true); }); await shot(pg, '05-struck'); await settle();
    const seen = await pg.evaluate(a => { const u = __ember.SK.G.unitById(__ember.state, a.foe), n = __ember.ents().find(q => q.id === a.foe); return { hp: u ? u.hp : 0, shown: n ? n.hp : 0, gone: !u && !n }; }, aim);
    ok(seen.gone || seen.hp === seen.shown, 'a click on a marked foe strikes it: the ' + aim.type + ' ' + (seen.gone ? 'kills it' : seen.hp < aim.hp ? 'wounds it (' + aim.hp + ' to ' + seen.hp + ')' : 'is blocked') + ', and the picture shows the same health');
  }
  ok(!!struck, 'one of yours got a strike in through the page');
  await pg.close();

  // every level: what it is made of, its tiles and heights, a whole stand by two computers, and the next level after it
  const N = 5;
  for (let n = 1; n <= N; n++) {
    const au = await b.newPage({ viewport: { width: 640, height: 360 } }); watch(au);
    await au.goto(URL + '#level=' + n + '&seed=' + (6 + n) + '&auto&haste&manual');
    ok(await until(au, () => window.__ember && __ember.state), 'level ' + n + ': #level=' + n + ' starts it');
    const lv = await au.evaluate(() => {
      const e = __ember, g = e.grid, G = e.SK.G, TR = G.TERRAIN, s = e.state, b = e.board(), spec = e.levels[e.level], open = (c, r) => c >= 0 && r >= 0 && c < 9 && r < 11 && !TR[g.tiles[r][c]].solid;
      const formed = e.levels.length === 5 && spec.land.length === 24 && spec.high.length === 24 && spec.land.concat(spec.high).every(r => r.replace(/ /g, '').length === 24) && g.tiles.length === 11 && g.high.length === 11 && g.tiles.every(r => r.length === 9 && [...r].every(l => TR[l])) && g.high.every(r => /^[0-9]{9}$/.test(r)) && s.map === 'ember' && G.MAPS.ember.high === g.high && G.MAPS.ember.tiles === g.tiles;
      const seen = new Set(), start = [...Array(99).keys()].find(i => open(i % 9, (i - i % 9) / 9)), q = [start]; seen.add(start);
      while (q.length) { const i = q.pop(), c = i % 9, r = (i - c) / 9; for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = c + dc, y = r + dr, j = y * 9 + x; if (!open(x, y) || seen.has(j) || Math.abs(g.high[y][x] - g.high[r][c]) > 1) continue; seen.add(j); q.push(j); } }
      let mine = 0, theirs = 0, sealed = 0, up = 0; for (let r = 0; r < 11; r++) for (let c = 0; c < 9; c++) { if (!open(c, r)) continue; if (r >= 8) mine++; if (r < 3) theirs++; if ((r >= 8 || r < 3) && !seen.has(r * 9 + c)) sealed++; if (+g.high[r][c] > 0) up++; }
      // a unit's feet are on the land (or the deck or ice over it) at the middle of its tile, and a tile a level up is a step up in the world
      const ents = e.ents(), feet = ents.every(n => Math.abs(n.y - e.ground(n.x, n.z)) < .02 && Math.abs(n.y - g.y[n.r * 9 + n.c]) < .02 && Math.hypot(n.x - (g.O[0] + n.c * g.Cv[0] + n.r * g.Rv[0]), n.z - (g.O[1] + n.c * g.Cv[1] + n.r * g.Rv[1])) < .05);
      let steps = true; const dry = l => !'swlib'.includes(l); for (let r = 0; r < 11; r++) for (let c = 0; c < 8; c++) if (open(c, r) && open(c + 1, r) && dry(g.tiles[r][c]) && dry(g.tiles[r][c + 1])) { const d = (g.y[r * 9 + c + 1] - g.y[r * 9 + c]) - (g.high[r][c + 1] - g.high[r][c]) * .7; if (Math.abs(d) > .2) steps = false; }
      return { b, id: spec.id, name: spec.name, line: spec.line, level: e.level, formed, mine, theirs, sealed, up, feet, steps, units: s.units.filter(u => u.owner === 0).length, foes: s.units.filter(u => u.owner === 1).length, ents: ents.length, tiles: g.tiles.join('/') };
    });
    const furn = lv.b.kinds.filter(k => k !== 'chunk' && !(k === 'cave' && lv.b.cave));
    ok(lv.level === n - 1 && lv.b.pads === 0 && furn.length === 0 && !lv.b.kinds.includes('keep') && !lv.b.kinds.includes('beaconTower') && lv.b.fires >= 1, 'level ' + n + ' (' + lv.name + ', ' + lv.b.bio + '): its own land, no tower pad, no keep or beacon tower' + (lv.b.cave ? ', the cave mouth its row names' : ', no cave'));
    ok(lv.formed && lv.mine >= 12 && lv.theirs >= 12, 'level ' + n + ': a 24 by 24 map with a well-formed nine by eleven of tiles and heights at its middle (' + lv.mine + ' open tiles in your rows, ' + lv.theirs + ' in the horde\'s, ' + lv.up + ' above the lowest)');
    ok(lv.sealed === 0, 'level ' + n + ': every open tile of both sides\' rows can be reached from the rest of the field');
    ok(lv.units === 10 && lv.foes === 4 && lv.ents === 14 && lv.feet && lv.steps, 'level ' + n + ': your ten and the first four stand at the land\'s height on their tiles, and a level in the rules is a step in the land');
    const stand = await au.evaluate(() => { const e = __ember, t0 = performance.now(); let n = 0; while (!e.EM.over && n < 14000 && performance.now() - t0 < 100000) { e.step(1 / 30); n++; } const s = e.state; return { n, over: e.EM.over, winner: s.winner, wave: s.horde.wave, mine: s.units.filter(u => u.owner === 0).length, turns: s.turnNo, kept: +localStorage.getItem('emberfall.best.' + e.levels[e.level].id) }; });
    ok(stand.over && stand.winner === 1 && stand.mine === 0 && stand.over.wave === stand.wave && stand.wave >= 2 && stand.kept === stand.wave, 'level ' + n + ': two computers play a whole stand: OVERRUN IN WAVE ' + stand.wave + ' after ' + stand.turns + ' turns, and that wave is kept as this level\'s best');
    if (n === 1 || n === N) {
      await au.evaluate(() => { __ember.EM.haste = false; __ember.tick(1 / 30, true); }); if (n === 1) await shot(au, '06-overrun');
      const again = await au.evaluate(() => { const e = __ember, b = e.UI.btns.find(q => q.id === 'again'); if (!b) return null; e.UI.tap(b.x + b.w / 2, b.y + b.h / 2); const fell = e.G.phase; e.EM.haste = true; let n = 0; while (!e.state && n < 1500) { e.step(1 / 30); n++; } const s = e.state; return s && { fell, level: e.level, id: e.board().id, pads: e.board().pads, mine: s.units.filter(u => u.owner === 0).length, foes: s.units.filter(u => u.owner === 1).length, wave: s.horde.wave, over: e.EM.over, phase: e.G.phase, ents: e.ents().length, best: e.EM.best }; });
      ok(again && again.fell === 'crumble' && again.phase === 'play' && again.level === n % N && again.id !== lv.id && again.pads === 0 && again.mine === 10 && again.foes === 4 && again.wave === 1 && !again.over && again.ents === 14 && again.best === 0, 'PLAY AGAIN after level ' + n + ': the land falls and ' + (n === N ? 'the first level rises again' : 'the next level rises') + ' (' + (again && again.id) + '), your ten against a first wave');
      if (n === 1) { await au.evaluate(() => { __ember.EM.haste = false; for (let i = 0; i < 30; i++) __ember.tick(1 / 30, false); __ember.tick(1 / 30, true); }); await shot(au, '07-again'); }
    }
    await au.close();
  }

  { const bo = await b.newPage({ viewport: { width: 640, height: 360 } }); watch(bo);   // a wave held earns one of three
    await bo.goto(URL + '#seed=4'); await until(bo, () => window.__ember && __ember.state && __ember.G.t > .9);
    const o = await bo.evaluate(() => { const E = __ember, s = E.state; s.units.find(u => u.owner === 0).hp = 5; const n = s.units.filter(u => u.owner === 0).length; E.offer(); E.tick(1 / 30, false); return { n, three: E.EM.boon.length, first: E.EM.boon[0].b.id, btn: E.UI.btns.filter(q => /^boon/.test(q.id)).map(q => [q.x + q.w / 2, q.y + q.h / 2]), kinds: E.EM.boon.map(q => q.b.id), mine: E.state.turn === 0 }; });
    const d = await bo.evaluate(() => __ember.R.dpr || 1);
    await bo.mouse.click(o.btn[0][0] / d, o.btn[0][1] / d); const took = await until(bo, () => !__ember.EM.boon, null, 20000);
    const after = await bo.evaluate(() => { const E = __ember, s = E.state, hurt = s.units.filter(u => u.owner === 0).sort((p, q) => p.hp / E.SK.G.stats(p).hp - q.hp / E.SK.G.stats(q).hp)[0]; E.offer(); const i = E.EM.boon.findIndex(q => q.b.id !== 'rally'), id = E.EM.boon[i].b.id, n0 = s.units.filter(u => u.owner === 0).length; E.take(i); return { hp: hurt.hp, id, n: s.units.filter(u => u.owner === 0).length - n0, ups: s.units.filter(u => u.owner === 0 && u.up).length, ents: E.ents().filter(q => q.owner === 0).length, units: s.units.filter(u => u.owner === 0).length, ok: E.SK.G.apply(s, 0, { type: 'end' }).ok }; });
    ok(o.three === 3 && o.first === 'rally' && o.btn.length === 3 && new Set(o.kinds).size === 3 && took && after.hp > 5 && (after.id === 'recruit' ? after.n === 1 : after.ups > 0) && after.ents === after.units && after.ok, 'a wave held earns one of three on a card: RALLY mends by a click on it, and a ' + after.id + ' changes your side in the rules, which go on from it');
    await bo.close(); }
  // in an emulated Quest 3 (IWER), in VR and in passthrough: the land is a table before you, a controller's ray picks a unit and presses END TURN on the board, a grip carries the table
  for (const [mode, btn] of [['VR', '#xrvr'], ['passthrough', '#xrar']]) {
    const vr = await b.newPage({ viewport: { width: 640, height: 360 } }); watch(vr);
    await vr.addInitScript(fs.readFileSync(require.resolve('iwer/build/iwer.js'), 'utf8') + ';window.__xrd=new IWER.XRDevice(IWER.metaQuest3);window.__xrd.installRuntime({forceInstall:true});window.__xrd.position.set(0,1.6,0);');
    await vr.goto(URL + '#seed=4'); ok(await until(vr, btn => window.__ember && __ember.state && __ember.G.t > .9 && !document.querySelector(btn).hidden, btn), mode + ': its button shows in a headset');
    await vr.click(btn); ok(await until(vr, () => __ember.XR.on && __ember.XR.placed && __ember.R.renderer.xr.isPresenting), mode + ': the session starts');
    ok(await vr.evaluate(m => { const X = __ember.XR; return X.panel.visible && __ember.R.dw === X.W && __ember.R.renderer.getClearAlpha() === (m === 'VR' ? 1 : 0); }, mode), mode + ': the land is a table before you, the board behind it, ' + (mode === 'VR' ? 'the dark round it' : 'your room round it'));
    const aim = what => vr.evaluate(what => {
      const E = __ember, X = E.XR, c = __xrd.controllers.right, o = new THREE.Vector3(.2, 1.3, -.2); let t;
      if (what === 'unit') { const n = E.ents().find(q => q.owner === 0 && q.type === 'strider'); t = new THREE.Vector3(n.x, n.y + .3, n.z).applyMatrix4(new THREE.Matrix4().copy(X.rig.matrixWorld).invert()); }
      else { const bt = E.UI.btns.find(q => q.id === 'end'); t = new THREE.Vector3(((bt.x + bt.w / 2) / X.W - .5) * X.PW, (.5 - (bt.y + bt.h / 2) / X.H) * X.PH, 0).applyMatrix4(X.panel.matrix); }
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(o, t, new THREE.Vector3(0, 1, 0))); c.position.set(o.x, o.y, o.z); c.quaternion.set(q.x, q.y, q.z, q.w);
    }, what);
    const pull = async () => { await vr.evaluate(() => __xrd.controllers.right.updateButtonValue('trigger', 1)); await vr.waitForTimeout(250); await vr.evaluate(() => __xrd.controllers.right.updateButtonValue('trigger', 0)); };
    await aim('unit'); ok(await until(vr, () => !!__ember.UI.tile), mode + ': the ray on the land finds a tile');
    await pull(); ok(await until(vr, () => __ember.EM.sel != null && __ember.EM.moves.length > 0), mode + ': the trigger picks the unit there and marks where it can go');
    await aim('end'); ok(await until(vr, () => __ember.UI.hot === 'end'), mode + ': the ray on the board lights END TURN');
    await pull(); ok(await until(vr, () => __ember.state.turn === 1 || __ember.state.turnNo > 1), mode + ': the trigger on it ends the turn');
    const x0 = await vr.evaluate(() => __ember.XR.pos.x);
    await vr.evaluate(() => __xrd.controllers.right.updateButtonValue('squeeze', 1)); await vr.waitForTimeout(300); await vr.evaluate(() => { const c = __xrd.controllers.right; c.position.set(c.position.x + .2, c.position.y, c.position.z); });
    ok(await until(vr, z => Math.abs(__ember.XR.pos.x - z - .2) < .02, x0), mode + ': a held grip carries the table with the hand'); await vr.evaluate(() => __xrd.controllers.right.updateButtonValue('squeeze', 0));
    await shot(vr, '08-' + mode);
    xrCheap(await xrFrames(vr, '__ember'), mode);
    await vr.evaluate(() => __ember.XR.leave()); ok(await until(vr, () => !__ember.XR.on && __ember.R.dw === 640 && !__ember.R.renderer.xr.isPresenting), mode + ': leaving gives the screen back');
    await vr.close();
  }
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); srv.close(); if (fails.length) { console.log(fails.length + ' failed'); process.exit(1); } console.log('all ok');
})();
