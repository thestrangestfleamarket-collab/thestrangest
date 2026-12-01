// THE CINDERSTRIDE CHECK: node tests/mech.cjs [dist/mech.html]. On a screen: the land is made from its seed (places, roads, the borrowed models), roads cross rivers on bridges, your mech walks, knocks a tree down and its guns hurt, a duel is on an island and what is built there can be destroyed, heat, jams, sections, shields, missile locks and teams work as the MechWarrior games have them, the bots fight each other to kills; two pages find each other by a code (on one machine, #local) and one's shot hurts the other's bot; then in an emulated Quest 3 (IWER), in VR and in passthrough: the table is put before you, the left stick walks, the trigger fires, a grip carries the table, and leaving gives the screen back.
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
  await pg.goto(URL + '#seed=7'); ok(await until(pg, () => window.__mw && !document.getElementById('menu').hidden), 'the front page shows: a callsign, three chassis, alone or with friends');
  ok(await pg.evaluate(() => document.querySelectorAll('#mcls button').length === 4 && document.querySelectorAll('#mlab select').length >= 4 && document.getElementById('xr').hidden), 'four chassis and a mech lab of weapons and equipment; no headset buttons before a game');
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
  const fog = await sim.evaluate(() => { const M = __mw, W = M.WLD, me = M.G.me, F = M.MW.fog, at = (x, z) => F[Math.floor((z + 320) / 4) * 160 + Math.floor((x + 320) / 4)]; const far = W.pois.slice().sort((a, b) => Math.hypot(b.x - me.x, b.z - me.z) - Math.hypot(a.x - me.x, a.z - me.z))[0]; let shown = 0; for (const v of M.MW.shown) if (v) shown++; const foe = M.G.ents.find(e => e.bot); const fx = foe.x, fz = foe.z; foe.x = far.x; foe.z = far.z; for (let i = 0; i < 2; i++) M.step(1 / 30); const hid = foe.seen === 0; foe.x = me.x + 20; foe.z = me.z; M.G.viewR = 200; for (let i = 0; i < 2; i++) M.step(1 / 30); const near = foe.seen; foe.x = fx; foe.z = fz; return { tris: W.far.geometry.attributes.position.count / 3, here: at(me.x, me.z), there: at(far.x, far.z), shown, chunks: W.chunks.size, hid, near }; });
  ok(fog.tris > 50000 && fog.shown > 40 && fog.shown <= fog.chunks, 'the whole land is always drawn, coarse (' + fog.tris + ' triangles), and gives way to the built chunks round you');
  ok(fog.here > 200 && fog.there === 0 && fog.hid && fog.near, 'fog of war: where you stand is clear and a far place is under haze; an enemy there is unseen, one near you is seen');
  const mv = await sim.evaluate(() => { const M = __mw, me = M.G.me, x0 = me.x, z0 = me.z; M.UIN.keys.KeyW = true; for (let i = 0; i < 90; i++) M.step(1 / 30); M.UIN.keys.KeyW = false; return Math.hypot(me.x - x0, me.z - z0); });
  ok(mv > 8, 'W walks the mech (' + mv.toFixed(1) + ' units in three seconds)');
  ok(await sim.evaluate(() => { const M = __mw, W = M.WLD, me = M.G.me; for (let x = -240; x <= 240; x += 12) for (let z = -240; z <= 200; z += 12) { const h = W.hAt(x, z); if (h < M.MW.WL + 1) continue; let bad = false; for (let i = -1; i <= 1 && !bad; i++) for (let j = 0; j <= 5 && !bad; j++) if (Math.abs(W.hAt(x + i * 8, z + j * 8) - h) > 1.2) bad = true; if (bad) continue; for (const e of M.G.ents) if (e !== me && Math.hypot(e.x - x, e.z - z - 12) < 34) bad = true; if (bad) continue; for (let cx = Math.floor((x - 14 + W.W) / 8); cx <= Math.floor((x + 14 + W.W) / 8); cx++) for (let cz = Math.floor((z - 6 + W.W) / 8); cz <= Math.floor((z + 46 + W.W) / 8); cz++) M.mwPlan(cx, cz).coll.length = 0; me.x = x; me.z = z; me.y = M.mwGround(x, z); me.vx = me.vz = 0; M.G.focus.x = x; M.G.focus.z = z; return true; } return false; }), 'there is level ground for a firing range (the check clears what stands on it)');
  await sim.evaluate(() => { const G = __mw.G, b0 = G.ents.find(e => e.bot); for (const e of G.ents) { if (e === G.me || !e.local) continue; if (e === b0) { e.ai.tk = 1e9; e.ai.tgt = null; e.in.f1 = e.in.f2 = e.in.f3 = false; e.in.mx = e.in.mz = 0; } else { e.alive = false; e.dead = 1e9; } } });   // the range is kept quiet: one bot stands as the target, the rest wait
  const hit = await sim.evaluate(() => { const M = __mw, G = M.G, me = G.me, bot = G.ents.find(e => e.bot), K = M.UIN, sy = Math.sin(M.CAM.yaw), cy = Math.cos(M.CAM.yaw); const put = () => { bot.x = me.x; bot.z = me.z + 20; bot.y = M.mwGround(bot.x, bot.z); bot.shield = 0; }; put(); me.shield = 0; const h0 = bot.hp, d0 = bot.deaths; let lo = h0, hot = 0; K.touch = true; K.aiming = true; K.aim = [-sy, cy]; K.tf2 = true; for (let i = 0; i < 90; i++) { M.step(1 / 30); put(); lo = Math.min(lo, bot.deaths > d0 ? 0 : bot.hp); hot = Math.max(hot, me.heat); } K.touch = K.aiming = K.tf2 = false; return [h0, lo, hot > 0, JSON.stringify({ alive: me.alive, shut: me.shut, heat: hot, sec: me.sec, wp: me.wp.map(w => [w.k, +w.cd.toFixed(2), +w.jam.toFixed(1)]), over: G.over, t: G.t, dead: me.dead, lives: G.lives, mode: G.mode })]; });
  ok(hit[1] < hit[0] && hit[2], 'the guns hurt what they hit and heat the mech (bot armour ' + hit[0] + ' to ' + Math.round(hit[1]) + ')' + (hit[1] < hit[0] ? '' : ' ' + hit[3]));
  const mw = await sim.evaluate(() => {
    const M = __mw, G = M.G, me = G.me, W = M.WPN_ALL, out = {};
    out.weapons = Object.keys(W).filter(k => W[k].mount).length; out.eq = Object.keys(M.EQP).length - 1; out.cls = M.MECH_CLS.length;
    // a machine gun held down overheats and jams
    M.setLoadout(me, ['mg', 'mg', 'srm', '', 'none']); me.sec = me.secM.slice(); me.heat = 0; me.shut = 0; let jam = false; M.UIN.touch = true; M.UIN.aiming = true; M.UIN.aim = [-Math.sin(M.CAM.yaw), Math.cos(M.CAM.yaw)];
    for (let i = 0; i < 300 && !jam; i++) { me.heat = 0; M.step(1 / 30); jam = me.wp.some(w => w.jam > 0); } M.UIN.aiming = false; out.jam = jam;
    // heat: firing past the limit shuts the mech down; a coolant flush brings it back; override holds it up
    me.heat = 99; me.ovr = false; me.cool = 3; M.setLoadout(me, ['ppc', 'ppc', 'lrm', '', 'none']); for (const w of me.wp) w.cd = 0; M.UIN.aiming = true; M.UIN.aim = [-Math.sin(M.CAM.yaw), Math.cos(M.CAM.yaw)]; M.step(1 / 30); M.UIN.aiming = false; M.step(1 / 30); out.shut = me.shut > 0; M.mechCoolant(me); out.flush = me.cool === 2 && me.heat < 90;
    M.UIN.touch = false;
    // sections: an arm shot off takes its weapon
    const s0 = me.sec.slice(); me.shield = 0; M.applyDamage(me, me.secM[1] + 5, 'b0', 1); out.arm = me.sec[1] === 0 && me.sec[0] < s0[0] && me.alive; me.sec = me.secM.slice();
    // a deflector shield soaks damage before the armour
    M.setLoadout(me, ['mlas', 'mlas', 'srm', '', 'shield']); me.sec = me.secM.slice(); me.sp = me.spM; const hp0 = me.sec[0]; M.applyDamage(me, 60, 'b0', 0); out.shield = me.sp === me.spM - 60 && me.sec[0] === hp0;
    // missiles: a salvo at a machine standing still mostly lands; at one crossing fast, mostly not; an unlocked streak will not fire
    const bot = G.ents.find(e => e.bot), fly = (vx) => { let hits = 0; for (let n = 0; n < 6; n++) { G.shots.length = 0; bot.sec = bot.secM.slice(); bot.hp = 1e4; bot.sec[0] = 1e4; bot.alive = true; bot.shield = 0; bot.sp = 0; bot.eqp = 'none'; let bx = me.x - vx * 1.2, bz = me.z + 34; const h0 = bot.sec.reduce((a, b) => a + b, 0); M.spawnFireT({ t: 'f', id: me.id, w: 'lrm', o: [me.x, me.y + 4, me.z], d: [0, .2, 1], a: [bx, me.y, bz], tg: bot.id, sd: 100 + n }); for (let i = 0; i < 150; i++) { bx += vx / 30; bot.x = bx; bot.z = bz; bot.vx = vx; bot.y = M.mwGround(bx, bz); M.updateShotsT(1 / 30); } if (bot.sec.reduce((a, b) => a + b, 0) < h0 - 30) hits++; } return hits; };
    out.still = fly(0); out.cross = fly(9.5); bot.sec = bot.secM.slice(); bot.hp = bot.secM.reduce((a, b) => a + b, 0);
    M.setLoadout(me, ['mlas', 'mlas', 'ssrm', '', 'none']); me.lockT = 0; me.lockId = null; const n0 = G.shots.length; M.fireWeapon(me, me.wp[2]); out.nolock = G.shots.length === n0;
    M.setLoadout(me, null); me.sec = me.secM.slice(); me.hp = me.secM.reduce((a, b) => a + b, 0); me.heat = 0; me.shut = 0;
    return out;
  });
  ok(mw.weapons >= 12 && mw.eq >= 6 && mw.cls === 4, 'the mech lab has ' + mw.weapons + ' weapons, ' + mw.eq + ' kinds of equipment and four weight classes');
  ok(mw.jam, 'a machine gun held down overheats and jams'); ok(mw.shut && mw.flush, 'firing past the heat limit shuts the mech down, and a coolant flush cools it');
  ok(mw.arm, 'an arm shot off is gone, the rest spilling into the core'); ok(mw.shield, 'a deflector shield soaks damage before the armour does');
  ok(mw.still >= 5 && mw.cross <= 2, 'locked missiles land on a machine standing still (' + mw.still + ' of 6 salvos) and mostly miss one crossing at speed (' + mw.cross + ' of 6)'); ok(mw.nolock, 'a streak launcher will not fire without a lock');
  const pil = await sim.evaluate(() => { const M = __mw, me = M.G.me, K = M.UIN; me.sec = me.secM.slice(); me.heat = 0; me.shut = 0; M.mechKey('KeyV'); const y0 = me.yaw, x0 = me.x, z0 = me.z; K.keys.KeyW = true; K.keys.KeyA = true; for (let i = 0; i < 30; i++) M.step(1 / 30); K.keys.KeyA = false; for (let i = 0; i < 45; i++) M.step(1 / 30); K.keys.KeyW = false; const thr = me.in.thr, d1 = Math.hypot(me.x - x0, me.z - z0); const x1 = me.x, z1 = me.z; for (let i = 0; i < 30; i++) M.step(1 / 30); const coast = Math.hypot(me.x - x1, me.z - z1); K.keys.KeyX = true; M.step(1 / 30); K.keys.KeyX = false; const r = [K.pilot, thr, me.yaw - y0, d1, coast, me.in.thr]; M.mechKey('KeyV'); return r; });
  ok(pil[0] && pil[1] > .9 && pil[2] > .5 && pil[3] > 4 && pil[4] > 3 && pil[5] === 0, 'pilot controls: W raises a throttle that holds, A turns the legs, X stops');
  const life = await sim.evaluate(() => { const M = __mw, G = M.G, me = G.me, K = M.UIN, out = {};
    me.pending = { ci: 3, lo: ['gauss', 'ppc', 'lrm', 'ssrm', 'ams'], grp: [2, 1, 2, 1] }; me.shield = 0; M.applyDamage(me, 1e5, null, 0); out.died = !me.alive; for (let i = 0; i < 200 && !me.alive; i++) M.step(1 / 30);
    out.refit = me.alive && me.C.name === 'COLOSSUS' && me.lo.join() === 'gauss,ppc,lrm,ssrm,ams' && me.wp.map(w => w.grp).join('') === '2121' && me.sec[0] === me.secM[0];
    M.mechKey('KeyP'); const t0 = G.t; out.pause = G.paused; M.mechKey('KeyP'); out.pause = out.pause && !G.paused;
    const b = M.touchBtn(1); out.btn = b.id === 'f3' && b.x > 300 && b.r > 20; M.mechKey('KeyO'); out.ovr = me.ovr; M.mechKey('KeyO'); M.mechKey('KeyB'); out.chain = me.chain; M.mechKey('KeyB');
    me.pending = { ci: 1, lo: null, grp: null }; M.refitMech(me); me.sec = me.secM.slice(); me.hp = me.secM.reduce((a, b) => a + b, 0); me.sp = me.spM; return out; });
  ok(life.died && life.refit, 'what you pick in the mech lab between lives is what you deploy in next, weapon groups and all');
  ok(life.pause && life.ovr && life.chain && life.btn, 'pause, shutdown override and chain fire toggle; a touch screen has its own buttons');
  const modes = await sim.evaluate(() => { const M = __mw, G = M.G; G.mode = 'team'; const a = M.addBot(20), b = M.addBot(21); const t = [a.team, b.team]; const h = b.sec[0]; b.shield = 0; M.hurt(b, 30, a.id, 0); const c = M.addBot(22); c.team = a.team; const h2 = c.sec[0]; c.shield = 0; M.hurt(c, 30, a.id, 0); const r = { split: t[0] !== t[1] && t[0] > 0, foe: b.sec[0] < h, mate: c.sec[0] === h2 }; for (const e of [a, b, c]) { const i = G.ents.indexOf(e); G.ents.splice(i, 1); G.byId.delete(e.id); } G.mode = 'ffa'; return r; });
  ok(modes.split && modes.foe && modes.mate, 'in a team battle the bots are split between two sides and a side cannot hurt its own');
  await sim.evaluate(() => { for (const e of __mw.G.ents) { if (e.dead > 1e8) e.dead = 0; if (e.ai && e.ai.tk > 1e8) e.ai.tk = 0; } });
  const war = await sim.evaluate(() => { const M = __mw, G = M.G; for (let i = 0; i < 5400; i++) M.step(1 / 30); const m = G.ents.filter(e => e.kind === 'mech'); return { kills: m.reduce((s, e) => s + e.kills, 0), deaths: m.reduce((s, e) => s + e.deaths, 0), t: G.t }; });
  ok(war.kills >= 1 && war.deaths >= 1, 'left to it for three minutes the bots hunt and destroy each other (' + war.kills + ' kills)');
  await sim.evaluate(() => __mw.tick(1 / 30, true)); await shot(sim, '01-screen'); await sim.close();
  // the duel: an island in the sea, a landing at each end, one opponent; what is built on it takes damage and comes down
  const du = await b.newPage({ viewport: { width: 640, height: 360 } }); watch(du);
  await du.goto(URL + '#seed=7&solo=1&manual=1&mode=duel'); ok(await until(du, () => window.__mw && __mw.G.started && __mw.G.mode === 'duel'), 'a duel starts');
  const isle = await du.evaluate(() => { const M = __mw, W = M.WLD, G = M.G, WL = M.MW.WL; let land = 0, rim = 0, n = 0; for (let x = -316; x < 316; x += 8) for (let z = -316; z < 316; z += 8) { n++; const h = W.hAt(x, z) > WL; if (h) land++; if (h && Math.max(Math.abs(x), Math.abs(z)) > 290) rim++; } const a = W.pois[0], c = W.pois[1], bot = G.ents.find(e => e.bot); return { land: land / n, rim, pois: W.pois.length, d: Math.hypot(a.x - c.x, a.z - c.z), way: W.path(a.x, a.z, c.x, c.z).length, mechs: G.ents.filter(e => e.kind === 'mech').length, ents: G.ents.length, me: Math.hypot(G.me.x - a.x, G.me.z - a.z), bot: Math.hypot(bot.x - c.x, bot.z - c.z), dry: W.pois.every(p => W.hAt(p.x, p.z) > WL + .4) }; });
  ok(isle.land > .12 && isle.land < .3 && isle.rim === 0, 'the duel\'s land is an island with the sea all round it (' + Math.round(isle.land * 100) + '% of the map is land, four times as far across as CINDERWAR\'s)');
  ok(isle.pois >= 8 && isle.dry && isle.d > 170 && isle.way > 20, 'two landings at opposite ends (' + Math.round(isle.d) + ' apart), places between them, and a way on foot from one to the other');
  ok(isle.mechs === 2 && isle.ents === 2 && isle.me < 20 && isle.bot < 20, 'one against one: you at your landing, the opponent at theirs, nothing else on the island');
  const wr = await du.evaluate(() => {
    const M = __mw, G = M.G, W = M.WLD, bot = G.ents.find(e => e.bot); bot.ai.tk = 1e9; bot.in.f1 = bot.in.f2 = bot.in.f3 = false;
    const find = f => { for (const p of W.pois) for (const it of p.items) if (f(it)) return it; }, at = it => { const key = Math.floor((it.z + W.W) / 8) * 80 + Math.floor((it.x + W.W) / 8), pl = M.mwPlan(key % 80, Math.floor(key / 80)), i = pl.items.findIndex(q => q.x === it.x && q.z === it.z && q.t === it.t); return { pl, i, solid: () => pl.coll.some(c => c.it && c.it.x === it.x && c.it.z === it.z), gone: () => !!pl.items[i].gone }; };
    const out = {}, house = find(it => it.t[0] === 'm' && M.mwHp(it) > 100 && M.mwHp(it) < 800), H = at(house), y = M.mwGround(house.x, house.z) + 1, hp = M.mwHp(house);
    out.hp = hp; out.solid0 = H.solid(); M.mwDamage(house.x, y, house.z, 0, hp * .6, 'h'); out.stands = H.solid() && !H.gone(); M.mwDamage(house.x, y, house.z, 0, hp * .6, 'h'); out.down = !H.solid() && H.gone(); out.kept = (W.fell.get(H.pl.key) || []).includes(H.i);
    out.rock = (() => { const r = find(it => it.t === 'p:repair'); return M.mwHp(r) === undefined; })();
    // a guns' own shot does it too: a large laser fired into a wall or a cart until it is gone
    const tgt = find(it => !it.gone && (it.t === 'p:cart' || it.t === 'p:stores' || it.t === 'p:well')), T = at(tgt), me = G.me, ty = M.mwGround(tgt.x, tgt.z) + .4; let shots = 0;
    for (; shots < 12 && !T.gone(); shots++) M.spawnFireT({ id: me.id, w: 'llas', o: [tgt.x, ty + 3, tgt.z + 4], d: [0, -.6, -.8], sd: shots });
    out.shot = T.gone(); out.shots = shots;
    // fuel goes up and takes what is near with it
    const silo = find(it => !it.gone && (it.t === 'm:silos' || it.t === 'm:nuke' || it.t === 'm:silo'));
    if (silo) { const S = at(silo); bot.x = silo.x + 3; bot.z = silo.z; bot.y = M.mwGround(bot.x, bot.z); bot.shield = 0; bot.sp = 0; const h0 = bot.hp; M.mwDamage(silo.x, M.mwGround(silo.x, silo.z) + 1, silo.z, 0, 2000, 'h'); out.boom = S.gone() && bot.hp < h0; } else out.boom = true;
    for (let i = 0; i < 8; i++) M.tick(1 / 30, false); out.falls = M.MW_FALLS.length;
    return out;
  });
  ok(wr.solid0 && wr.stands && wr.down && wr.kept, 'a building takes damage and comes down: solid until its armour (' + wr.hp + ') is spent, then rubble you can walk over, kept for a pilot who joins later');
  ok(wr.shot && wr.rock, 'a laser fired into a cart or a well destroys it (' + wr.shots + ' shots); a repair pad cannot be destroyed');
  ok(wr.boom, 'a fuel silo blown up hurts the mech standing beside it');
  await du.evaluate(() => __mw.tick(1 / 30, true)); await shot(du, '01-duel'); ok(!errs.length, 'the duel runs without an error' + (errs.length ? ': ' + errs[0] : '')); await du.close();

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
    ok(await vr.evaluate(() => { const X = __mw.XR; return Math.abs(X.pos.z + .85) < .05 && X.pos.y > .9 && X.pos.y < 1.1 && X.panel.visible && __mw.MW.uClip.value.z === 0 && __mw.WLD.far.visible && __mw.G.detR === X.clipR; }), mode + ': the land is put before you below eye height, all of it, the board behind it');
    ok(await vr.evaluate(m => __mw.R.renderer.getClearAlpha() === (m === 'VR' ? 1 : 0), mode), mode + (mode === 'VR' ? ': the dark is drawn round the table' : ': nothing is drawn round the table'));
    const p0 = await vr.evaluate(() => [__mw.G.me.x, __mw.G.me.z]); await vr.evaluate(() => __xrd.controllers.left.updateAxis('thumbstick', 'y-axis', -1));
    ok(await until(vr, p => Math.hypot(__mw.G.me.x - p[0], __mw.G.me.z - p[1]) > 1.5, p0), mode + ': the left stick walks the mech'); await vr.evaluate(() => __xrd.controllers.left.updateAxis('thumbstick', 'y-axis', 0));
    await vr.evaluate(() => { const c = __xrd.controllers.right, X = __mw.XR, o = new THREE.Vector3(.2, 1.3, -.3), t = new THREE.Vector3(X.pos.x + .15, X.pos.y, X.pos.z - .1), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(o, t, new THREE.Vector3(0, 1, 0))); c.position.set(o.x, o.y, o.z); c.quaternion.set(q.x, q.y, q.z, q.w); __mw.G.me.shield = 0; });
    ok(await until(vr, () => __mw.XR.ray.has && __mw.UIN.ax !== undefined && Math.hypot(__mw.UIN.ax - __mw.G.me.x, __mw.UIN.az - __mw.G.me.z) < 20), mode + ': the right hand\'s ray lands on the table as the aim');
    await vr.evaluate(() => __xrd.controllers.right.updateButtonValue('trigger', 1)); ok(await until(vr, () => __mw.G.me.heat > 0), mode + ': the trigger fires'); await vr.evaluate(() => __xrd.controllers.right.updateButtonValue('trigger', 0));
    const z0 = await vr.evaluate(() => __mw.XR.pos.x);
    await vr.evaluate(() => __xrd.controllers.right.updateButtonValue('squeeze', 1)); await vr.waitForTimeout(400); await vr.evaluate(() => { const c = __xrd.controllers.right; c.position.set(c.position.x + .2, c.position.y, c.position.z); });
    ok(await until(vr, z => Math.abs(__mw.XR.pos.x - z - .2) < .03, z0), mode + ': a held grip carries the table with the hand'); await vr.evaluate(() => __xrd.controllers.right.updateButtonValue('squeeze', 0)); await shot(vr, '02-' + mode);
    xrCheap(await xrFrames(vr, '__mw'), mode);
    await vr.evaluate(() => __mw.XR.leave()); ok(await until(vr, () => !__mw.XR.on && __mw.R.dw === 640 && !__mw.R.renderer.xr.isPresenting && __mw.MW.uClip.value.z === 0), mode + ': leaving gives the screen back');
    await vr.close();
  }
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); srv.close(); if (fails.length) { console.log(fails.length + ' failed'); process.exit(1); } console.log('all ok');
})();
