// THE STATION CHECK: node tests/station.cjs [dist/station.html] [folder for screenshots]. With a page, the room on a screen and in an emulated Quest 3 after the station's simulation with no page: a quiet day, the orbit, a breach, scrubbers, power, the reactor, coolant, fire, the airlock, contacts and weapons, docking, the computer, a saved state.
const path = require('path'), { pathToFileURL } = require('url');
const fails = [], ok = (c, m) => { if (!c) { fails.push(m); console.log((process.env.GITHUB_ACTIONS ? '::error title=station::' : 'FAIL ') + m); } else console.log('ok   ' + m); };

(async () => {
  const M = await import(pathToFileURL(path.resolve('src/station/sim.js')));
  const { create, step, cmd, read, air, tracks, spawn, board, move, elements, TLM, CMDS, ALARMS, COMPS, EQUIP, SYSTEMS } = M;
  const crewed = (o) => { const S = create(o); for (let i = 0; i < 8; i++) board(S, 'c' + i, ['ops', 'ops', 'ops', 'eng', 'eng', 'hab', 'hab', 'med'][i]); return S; };
  const kPa = (S, c) => air(S, c).P / 1000, f = (x, n = 1) => x.toFixed(n), worst = S => Math.max(0, ...Object.keys(S.alarm).map(a => ALARMS[a].lvl));
  const settled = () => step(crewed(), 7200);

  { const S = settled(), cs = Object.keys(COMPS);
    ok(cs.every(c => kPa(S, c) > 99 && kPa(S, c) < 103), 'two hours in, every compartment holds pressure (ops ' + f(kPa(S, 'ops')) + ' kPa)');
    ok(cs.every(c => c === 'lock' || (air(S, c).o2 > 20e3 && air(S, c).o2 < 22.5e3)), 'oxygen holds (ops ' + f(air(S, 'ops').o2 / 1000, 2) + ' kPa)');
    ok(cs.every(c => air(S, c).co2 < 700), 'carbon dioxide stays under the caution line (ops ' + f(air(S, 'ops').co2, 0) + ' Pa)');
    ok(cs.every(c => S.comp[c].T > 289 && S.comp[c].T < 300), 'cabins sit near 22 C (' + cs.map(c => f(S.comp[c].T - 273.15, 0)).join(' ') + ')');
    ok(S.lt.T > 275 && S.lt.T < 290 && S.rx.Tc > 600 && S.rx.Tc < 1100, 'the coolant loop and the core are in range (' + f(S.lt.T, 0) + ' K, ' + f(S.rx.Tc, 0) + ' K)');
    ok(read(S, 'eps.load') > 100e3 && read(S, 'eps.load') < 200e3 && S.rx.pe >= S.rx.used && read(S, 'bat.soc') > 80, 'the reactor carries the load and the battery is charging (' + f(read(S, 'eps.load') / 1000, 0) + ' kW, battery ' + f(read(S, 'bat.soc'), 0) + '%)');
    ok(worst(S) === 0, 'no alarm on a quiet station (' + Object.keys(S.alarm).join(' ') + ')'); }

  { const S = create(), e0 = elements(S); let sun = 0; for (let i = 0; i < 5580; i++) { step(S, 1); sun += S.orb.sun; }
    ok(e0.period > 5540 && e0.period < 5600 && Math.abs(e0.inc - 51.6) < 0.1, 'a 420 km orbit takes ' + f(e0.period / 60) + ' minutes at 51.6 degrees');
    ok(sun / 5580 > 0.55 && sun / 5580 < 0.75, 'it is in sunlight ' + f(100 * sun / 5580, 0) + '% of an orbit');
    const C = JSON.parse(JSON.stringify(S)); cmd(S, 'burn', 1); const m0 = S.prop.kg; step(S, 600); step(C, 600); const da = elements(S).a - elements(C).a;
    ok(da > 1500 && da < 2100 && S.prop.dv === 0, 'a 1 m/s burn raises the orbit ' + f(da, 0) + ' m'); ok(m0 - S.prop.kg > 600 && m0 - S.prop.kg < 760, 'and costs ' + f(m0 - S.prop.kg, 0) + ' kg of propellant'); }

  { const S = crewed(), w0 = S.atm.h2o; let amax = 0, amin = 1e9, a0 = 0, a1 = 0; const t0 = Date.now();
    for (let i = 0; i < 86400 / 60; i++) { step(S, 60); const e = elements(S); if (i < 93) a0 += e.a / 93; if (i >= 1440 - 93) a1 += e.a / 93; if (i > 60) { amax = Math.max(amax, e.alt); amin = Math.min(amin, e.alt); } }
    const drop = a0 - a1; ok(drop > 5 && drop < 150, 'drag lowers the orbit ' + f(drop, 0) + ' m in a day');
    ok(Object.keys(COMPS).every(c => kPa(S, c) > 99 && air(S, c).o2 > 20e3 && air(S, c).co2 < 700), 'a whole day: the air holds'); ok(worst(S) === 0, 'a whole day: no alarm (' + Object.keys(S.alarm).join(' ') + ')');
    ok(amin > 395e3 && amax < 445e3, 'the altitude stays between ' + f(amin / 1000, 0) + ' and ' + f(amax / 1000, 0) + ' km');
    ok(w0 - S.atm.h2o > 5 && w0 - S.atm.h2o < 40, 'eight people and the oxygen generator use ' + f(w0 - S.atm.h2o) + ' kg of water');
    console.log('     (a day in ' + (Date.now() - t0) + ' ms)'); }

  { const S = settled(); M.breach(S, 'ops', 0.01); step(S, 30);
    ok(S.atm.inhibit && !S.door['ops-spine'].open && S.alarm['eclss.inhibit'], 'a breach in ops: the doors close themselves and gas make-up stops');
    step(S, 600); ok(kPa(S, 'ops') < 50 && kPa(S, 'hab') > 97, 'ten minutes on ops is at ' + f(kPa(S, 'ops')) + ' kPa, quarters at ' + f(kPa(S, 'hab')));
    ok(S.alarm['pvlow.ops'] && M.hazard(S, 'ops') && !M.hazard(S, 'hab'), 'ops is not survivable, the rest is');
    ok(!cmd(S, 'door.open', 'ops-spine').ok, 'the door will not open against the pressure');
    cmd(S, 'patch', 'ops'); const ds = ['ops', 'eng', 'life', 'hab', 'med', 'dock'].map(d => d + '-spine'); for (const d of ds) cmd(S, 'door.auto', d, 0); ok(cmd(S, 'door.open', 'ops-spine', 1).ok, 'patched, it opens when forced'); for (const d of ds) cmd(S, 'door.open', d, 1); step(S, 120); cmd(S, 'atm.reset'); for (const d of ds) cmd(S, 'door.auto', d, 1);
    const n0 = S.atm.n2; step(S, 8 * 3600); ok(kPa(S, 'ops') > 99 && air(S, 'ops').o2 > 20e3 && n0 - S.atm.n2 > 20, 'eight hours later the station is back to pressure on ' + f(n0 - S.atm.n2, 0) + ' kg of nitrogen'); }

  { const S = settled(); for (let i = 0; i < 8; i++) move(S, 'c' + i, 'ops'); M.fail(S, 'cdraA'); M.fail(S, 'cdraB'); cmd(S, 'door.close', 'ops-spine'); let h = 0; while (!S.alarm['co2.ops'] && h < 48) { step(S, 3600); h++; }
    ok(h > 1 && h < 24, 'eight people shut in ops with no scrubbing: the carbon dioxide alarm comes after ' + h + ' hours'); ok(air(S, 'ops').o2 < 20.8e3, 'and the oxygen is falling (' + f(air(S, 'ops').o2 / 1000, 2) + ' kPa)');
    cmd(S, 'door.open', 'ops-spine'); cmd(S, 'repair', 'cdraA'); cmd(S, 'repair', 'cdraB'); step(S, 12 * 3600); ok(!S.alarm['co2.ops'] && S.eq.cdraA.run, 'door open and scrubbers repaired, it clears'); }

  { const S = settled(); cmd(S, 'rx.scram'); step(S, 900); ok(S.rx.pe < 30e3 && S.bat.p < -20e3 && worst(S) >= 3, 'a scram: the battery takes the load (' + f(-S.bat.p / 1000, 0) + ' kW)');
    let hrs = 0; while (!S.alarm['eps.shed'] && hrs < 20) { step(S, 600); hrs += 1 / 6; } const tr = Object.keys(S.eq).filter(e => S.eq[e].trip === 'undervoltage'), pris = tr.map(e => EQUIP[e].pri);
    ok(hrs > 0.5 && hrs < 6, 'the battery is down to a fifth after ' + f(hrs) + ' hours'); step(S, 3 * 3600);
    const shed = Object.keys(S.eq).filter(e => S.eq[e].trip === 'undervoltage'), kept = Object.keys(S.eq).filter(e => S.eq[e].run);
    ok(tr.length && Math.min(...pris) === 3 && S0run(tr), 'comforts are shed first (' + tr.slice(0, 3).join(' ') + ')'); ok(shed.length > tr.length && shed.some(e => EQUIP[e].pri < 3), 'then the rest, in order, as it runs flat (' + shed.length + ' tripped, ' + kept.length + ' running)');
    cmd(S, 'rx.reset'); step(S, 1200); for (const e of Object.keys(S.eq)) if (S.eq[e].trip) cmd(S, 'brk.close', e); step(S, 3600);
    ok(!S.rx.scram && S.rx.pe > 100e3 && !S.alarm['eps.shed'] && S.eq.galley.run && S.bat.p >= 0, 'reactor reset and breakers closed: everything runs again (' + f(S.rx.pe / 1000, 0) + ' kW)'); }

  { const S = settled(); cmd(S, 'laser.fire', 0); S.rx.auto = false; S.rx.rods = 1; step(S, 1800); const full = S.rx.pe; ok(full > 220e3 && full < 330e3 && S.rx.Tc < 1150, 'rods full out: ' + f(full / 1000, 0) + ' kW electrical at ' + f(S.rx.Tc, 0) + ' K');
    M.fail(S, 'rx.pumpA'); M.fail(S, 'rx.pumpB'); let peak = 0, sc = 0; for (let i = 0; i < 3600; i++) { step(S, 1); peak = Math.max(peak, S.rx.Tc); if (S.rx.scram && !sc) sc = i; }
    ok(S.rx.scram && sc > 5 && sc < 600, 'both primary pumps lost: the core scrams itself after ' + sc + ' s'); ok(peak < 1600 && S.rx.health === 1, 'decay heat peaks at ' + f(peak, 0) + ' K, short of damage');
    const T = create(); T.rx.auto = false; T.rx.rods = 1; step(T, 600); M.fail(T, 'rx.pumpA'); M.fail(T, 'rx.pumpB'); T.rx.Tc = 1700; step(T, 60); ok(T.rx.health < 1 && T.alarm['rx.damage'], 'a core past 1600 K is damaged'); }

  { const S = settled(); M.fail(S, 'lt.pumpA'); step(S, 1800); ok(S.alarm['tcs.pump'] && S.comp.ops.T < 303, 'one coolant pump lost: the cabins hold (' + f(S.comp.ops.T - 273.15) + ' C)');
    M.fail(S, 'lt.pumpB'); step(S, 60); ok(S.eq.radar.trip === 'overtemperature' && !S.eq.radar.run, 'both lost: loop-cooled equipment trips'); step(S, 3600); ok(S.comp.ops.T > 308 && S.alarm['temp.ops'], 'and ops heats to ' + f(S.comp.ops.T - 273.15) + ' C'); }

  { const S = settled(); cmd(S, 'door.close', 'med-spine'); M.ignite(S, 'med'); const o0 = S.comp.med.o2; step(S, 600);
    ok(S.comp.med.fire > 0.3 && S.alarm['fire.med'] && S.comp.med.o2 < o0 * 0.9 && S.comp.med.T > 300, 'a fire in medical grows, eats oxygen and heats the room (' + f(S.comp.med.T - 273.15, 0) + ' C)');
    cmd(S, 'fire.suppress', 'med'); step(S, 40); ok(S.comp.med.fire === 0 && S.comp.med.bottles === 1, 'a bottle puts it out');
    const T = settled(); cmd(T, 'door.close', 'med-spine'); M.ignite(T, 'med', 0.5); M.breach(T, 'med', 0.05); step(T, 900); ok(T.comp.med.fire === 0 && kPa(T, 'med') < 20, 'so does venting the room to space'); }

  { const S = settled(); ok(!cmd(S, 'door.open', 'lock-space').ok, 'the outer hatch will not open on a full airlock'); const d0 = moles(S, 'dock'); cmd(S, 'lock.depress'); step(S, 3600);
    ok(S.alk.mode === 'idle' && kPa(S, 'lock') < 2.1 && moles(S, 'dock') > d0, 'the pump takes the airlock to ' + f(kPa(S, 'lock')) + ' kPa and saves the air'); ok(cmd(S, 'door.open', 'lock-space').ok, 'then the hatch opens'); step(S, 60); ok(kPa(S, 'lock') < 0.01 && !cmd(S, 'door.open', 'dock-lock').ok && !S.atm.inhibit, 'the inner door holds against vacuum and nothing alarms');
    cmd(S, 'door.close', 'lock-space'); cmd(S, 'lock.repress'); step(S, 600); ok(S.alk.mode === 'idle' && kPa(S, 'lock') > 98 && cmd(S, 'door.open', 'dock-lock').ok, 'repressurised, the inner door opens'); }
  function S0run(tr) { return !tr.includes('cpu.main') && !tr.includes('oga'); }
  function moles(S, c) { const x = S.comp[c]; return x.o2 + x.n2 + x.co2; }

  { const S = settled(); cmd(S, 'eq.off', 'radar'); step(S, 2); const m = spawn(S, 'missile', { p: [0, 40e3, 0], v: [0, -500, 0] }); step(S, 2);
    ok(!tracks(S).length && !cmd(S, 'laser.target', m.id).ok, 'radar off: a missile is not seen and cannot be targeted'); cmd(S, 'eq.on', 'radar'); step(S, 2);
    ok(tracks(S).length === 1 && S.alarm['def.missile'], 'radar on: it is tracked and the alarm sounds'); cmd(S, 'eq.on', 'laser'); cmd(S, 'laser.target', m.id); cmd(S, 'laser.fire', 1); const l0 = read(S, 'eps.load'), q0 = S.lt.T; step(S, 3);
    ok(read(S, 'eps.load') > l0 + 250e3, 'the laser draws ' + f((read(S, 'eps.load') - l0) / 1000, 0) + ' kW'); step(S, 10); ok(!S.con.length && S.log.some(e => e.k === 'kill' && e.by === 'laser'), 'and burns the missile down');
    const d = spawn(S, 'debris', { r: 2, mass: 500, p: [0, 20e3, 0], v: [0, 0, 0] }); step(S, 2); cmd(S, 'laser.target', d.id); step(S, 600); ok(S.lt.T > q0 + 1 && !S.con.some(c => c.id === d.id) === false, 'ten minutes of lasing warms the coolant loop ' + f(S.lt.T - q0) + ' K'); }

  { const S = settled(); cmd(S, 'eq.on', 'pdc1'); cmd(S, 'eq.on', 'pdc2'); step(S, 2); const m = spawn(S, 'missile', { p: [30e3, 0, 0], v: [-800, 0, 0] }); step(S, 3); cmd(S, 'pdc.target', 'pdc1', m.id); cmd(S, 'pdc.target', 'pdc2', m.id); cmd(S, 'pdc.fire', 'pdc1', 1); cmd(S, 'pdc.fire', 'pdc2', 1); step(S, 60);
    ok(S.log.some(e => e.k === 'kill' && e.by.startsWith('pdc')) && !S.log.some(e => e.k === 'hit'), 'two cannons stop a missile inside 5 km (' + (6000 - S.pdc.pdc1.rounds - S.pdc.pdc2.rounds).toFixed(0) + ' rounds)');
    const m2 = spawn(S, 'missile', { p: [0, 0, 50e3], v: [0, 0, -500] }); step(S, 3); ok(cmd(S, 'icp.launch', m2.id).ok && S.icp.n === 11, 'an interceptor leaves'); step(S, 60); ok(S.log.some(e => e.k === 'kill' && e.by === 'interceptor'), 'and kills its missile');
    spawn(S, 'missile', { p: [0, -30e3, 0], v: [0, 600, 0] }); step(S, 90); const h = S.log.find(e => e.k === 'hit'); ok(h && S.comp[h.comp].breach > 0 && S.atm.inhibit, 'a missile left alone holes the hull (' + (h && h.comp) + ')'); }

  { const S = settled(); const h = spawn(S, 'hostile', { p: [0, 0, 120e3], v: [0, 0, -200] }); step(S, 900); ok(S.alarm['def.hostile'] && S.log.some(e => e.k === 'launch'), 'a hostile closes to stand off and launches');
    cmd(S, 'eq.on', 'laser'); cmd(S, 'eq.on', 'pdc1'); cmd(S, 'eq.on', 'pdc2'); let n = 0; while (S.con.length && n++ < 3000) { const ts = tracks(S), ms = ts.filter(t => t.kind === 'missile').sort((a, b) => a.range - b.range), tg = ms[0] || ts.find(t => t.kind === 'hostile'); if (tg) { cmd(S, 'laser.target', tg.id); cmd(S, 'laser.fire', 1); if (ms[0]) for (const g of ['pdc1', 'pdc2']) { cmd(S, 'pdc.target', g, ms[0].id); cmd(S, 'pdc.fire', g, 1); } } step(S, 1); }
    ok(!S.con.length && S.log.some(e => e.k === 'kill' && e.kind === 'hostile'), 'a crew that works the laser and cannons wins the fight in ' + n + ' s (loop ' + f(S.lt.T, 0) + ' K, battery ' + f(read(S, 'bat.soc'), 0) + '%)'); }

  { const mk = () => { const S = settled(); spawn(S, 'debris', { r: 0.3, mass: 40, cat: true, hit: 1500, v: [0, -8, 0] }); return S; };
    const A = mk(); step(A, 700); ok(A.alarm['def.conj'], 'catalogued debris on a collision course raises the alarm with ' + f(tracks(A)[0].tca / 60, 0) + ' minutes to go'); step(A, 900); ok(A.log.some(e => e.k === 'hit'), 'left alone it strikes');
    const B = mk(); cmd(B, 'burn', 0.5); step(B, 1700); ok(!B.log.some(e => e.k === 'hit') && !B.atm.inhibit, 'a half metre a second burn moves the station out of its way'); }

  { const S = settled(); const s = spawn(S, 'ship', { name: 'Tender 4', p: [0, -8000, 0], v: [0, 0, 0] }); step(S, 1200); ok(s.st === 'hold' && Math.abs(Math.hypot(...s.p) - 500) < 60, 'a ship comes in and holds at ' + f(Math.hypot(...s.p), 0) + ' m');
    ok(cmd(S, 'dock.clear', s.id).ok, 'cleared'); step(S, 900); ok(s.st === 'docked' && !S.log.some(e => e.k === 'hit'), 'it docks gently'); cmd(S, 'dock.release', s.id); step(S, 3600); ok(!S.con.length, 'released, it leaves'); }

  { const S = settled(); M.fail(S, 'cpu.main'); step(S, 5); ok(!S.cpu && S.alarm['cdh.cpu'], 'main computer lost: nothing automatic runs'); M.breach(S, 'hab', 0.02); step(S, 60); ok(S.door['hab-spine'].open, 'so no door closes on a breach'); cmd(S, 'eq.on', 'cpu.aux'); step(S, 5); ok(S.cpu && !S.alarm['cdh.cpu'], 'the backup computer takes over'); }

  { const S = crewed({ seed: 7, wear: true }); spawn(S, 'hostile', { p: [0, 0, 50e3] }); M.ignite(S, 'eng'); step(S, 300); const C = JSON.parse(JSON.stringify(S)); step(S, 900); step(C, 900);
    ok(JSON.stringify(S) === JSON.stringify(C), 'a saved state carries on exactly as the original'); }

  { const S = settled(); ok(M.procFor(S) === null, 'a quiet station asks for no procedure'); M.breach(S, 'ops', 0.02); step(S, 60); const P = M.PROCS.depress; ok(M.procFor(S) === 'depress' && P.steps[1].done(S) && !P.steps[3].done(S), 'a breach calls up RAPID DEPRESSURISATION: doors ticked, the patch still to do');
    step(S, 600); const me = S.crew.c0, far = S.crew.c5; ok(me.down && S.alarm['crew.down'] && far.hp === 1 && S.log.some(e => e.k === 'crew.down' && e.why), 'whoever stays in the holed room goes down (' + me.name + '), the rest are unhurt');
    cmd(S, 'patch', 'ops'); for (const d in S.door) cmd(S, 'door.auto', d, 0); for (const d of ['ops', 'eng', 'life', 'hab', 'med', 'dock']) cmd(S, 'door.open', d + '-spine', 1); step(S, 120); cmd(S, 'atm.reset'); step(S, 6 * 3600); ok(P.steps.filter(x => x.done).every(x => x.done(S)) && !me.down && me.hp === 1, 'patched and refilled, every step is ticked and they are back on their feet');
    ok(Object.values(M.PROCS).every(p => SYSTEMS[p.sys] && p.steps.length > 1) && Object.keys(ALARMS).filter(a => ALARMS[a].lvl >= 3 && !Object.values(M.PROCS).some(p => p.alarms.some(x => a.startsWith(x)))).length === 0, 'every warning and emergency has a procedure'); }
  { let bad = []; const S = settled(); for (const id in TLM) { const v = read(S, id); if (!(typeof v === 'string' || Number.isFinite(v))) bad.push(id); } ok(!bad.length, Object.keys(TLM).length + ' readings all read (' + bad.join(' ') + ')');
    bad = []; for (const id in CMDS) { try { const r = cmd(S, id, 'nonsense', 'nonsense'); if (typeof r.ok !== 'boolean') bad.push(id); } catch (e) { bad.push(id + ':' + e.message); } } ok(!bad.length, Object.keys(CMDS).length + ' commands all refuse nonsense without breaking (' + bad.join(' ') + ')');
    ok(Object.values(TLM).every(x => SYSTEMS[x.sys]) && Object.values(CMDS).every(x => SYSTEMS[x.sys] && x.doc) && Object.values(ALARMS).every(x => SYSTEMS[x.sys]) && Object.values(EQUIP).every(x => SYSTEMS[x.sys] && COMPS[x.comp]), 'every reading, command, alarm and piece of equipment belongs to a system the manual names'); }

  const fs = require('fs'), PAGE = process.argv[2] && path.resolve(process.argv[2]), OUT = process.argv[3];
  if (PAGE && fs.existsSync(PAGE)) { const { chromium } = require('playwright'), ROOT = path.dirname(PAGE); if (OUT) fs.mkdirSync(OUT, { recursive: true });
    const srv = require('http').createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'application/json' }); r.end(d); }); });
    await new Promise(r => srv.listen(0, r)); const URL = 'http://localhost:' + srv.address().port + '/' + path.basename(PAGE) + '?nolock&quiet&seed=3&lean', exe = process.env.PW_CHROMIUM || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
    const b = await chromium.launch({ executablePath: exe, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    { const pg = await b.newPage({ viewport: { width: 960, height: 540 } }), errs = []; pg.on('pageerror', e => errs.push(e.message.slice(0, 300))); await pg.goto(URL); await pg.waitForFunction(() => window.__station, null, { timeout: 120000 }); await pg.click('#screen'); await pg.waitForTimeout(3000);
      ok(await pg.evaluate(() => __station.G.mode === 'screen' && __station.S.t > 1), 'the page starts and the station runs');
      ok(await pg.evaluate(() => __station.panels.length === 11 && __station.panels.every(p => { p.redraw(); return p.btns.length > 0; })), 'eleven boards, each with its buttons');
      await pg.waitForTimeout(4000); const mv = await pg.evaluate(() => __station.things.map(t => { const p = t.b.translation(); return [t.name, Math.hypot(p.x - t.home[0], p.y - t.home[1], p.z - t.home[2])]; }).filter(m => m[1] > 0.06).map(m => m[0] + ' ' + m[1].toFixed(2)));
      ok(await pg.evaluate(() => __station.things.length > 25) && !mv.length, 'every loose thing is a body, and none starts inside another: all rest where they were put (' + mv.join(', ') + ')');
      const ch = await pg.evaluate(() => { const T = __station, c = T.things.filter(t => t.name === 'chair'); let near = 9; for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) { const a = c[i].b.translation(), b = c[j].b.translation(); near = Math.min(near, Math.hypot(a.x - b.x, a.z - b.z)); } return [c.length, near]; }); ok(ch[0] === 10 && ch[1] > 0.6, 'ten chairs, no two in the same place (nearest ' + ch[1].toFixed(2) + ' m apart)');
      const held = await pg.evaluate(async () => { const T = __station, m = T.things.find(t => t.name === 'mug' && t.home[0] < -4 && t.home[2] < 4), h = m.b.translation(); T.rig.position.set(h.x, 0, h.z - 1.3); T.look(Math.PI, -0.757); await new Promise(r => setTimeout(r, 1200)); return T.things.indexOf(m); });
      await pg.keyboard.press('KeyE'); await pg.waitForTimeout(600); await pg.evaluate(() => __station.look(Math.PI, 0.1)); await pg.waitForFunction(i => __station.things[i].b.translation().y > 1.2, held, { timeout: 30000 }).catch(() => { });
      ok(await pg.evaluate(i => __station.G.held[2] === __station.things[i] && __station.things[i].b.translation().y > 1.2, held), 'E picks up the mug you are looking at and it comes with your eye'); await pg.keyboard.press('KeyE'); await pg.waitForFunction(i => __station.things[i].b.translation().y < 1.0, held, { timeout: 40000 }).catch(() => { }); ok(await pg.evaluate(i => !__station.G.held[2] && __station.things[i].b.translation().y < 1.0, held), 'E again lets it fall');
      ok(await pg.evaluate(() => __station.click('power', 'SCRAM') && __station.S.rx.scram), 'SCRAM on the power console scrams the reactor');
      await pg.evaluate(() => { const T = __station; T.S.eq.galley.brk = false; T.S.eq.galley.trip = 'undervoltage'; T.rig.position.set(4.5, 0, 1.2); T.look(-Math.PI / 2, -0.275); }); await pg.waitForTimeout(800); await pg.mouse.click(480, 270); await pg.waitForTimeout(300);
      ok(await pg.evaluate(() => __station.S.eq.galley.trip === null), 'walking up to the ALARMS board and clicking RESET ALL BREAKERS resets them');
      await pg.evaluate(() => __station.click('alarm', 'HULL BREACH')); await pg.evaluate(() => __station.simulate(60)); ok(await pg.evaluate(() => __station.S.atm.inhibit && Object.keys(__station.S.alarm).some(a => a.startsWith('rdp.') || a.startsWith('plow.') || a === 'eclss.inhibit')), 'a drilled breach raises its alarms');
      const pushed = await pg.evaluate(async () => { const T = __station, c = T.things.filter(t => t.name === 'chair').sort((a, b) => Math.abs(a.home[0] - 0.5) - Math.abs(b.home[0] - 0.5))[0], h = c.b.translation(), z0 = h.z; T.rig.position.set(h.x, 0, h.z + 1.2); T.look(0, 0); return [z0, T.things.indexOf(c)]; });
      await pg.keyboard.down('KeyW'); await pg.waitForFunction(([z, i]) => __station.things[i].b.translation().z < z - 0.25, pushed, { timeout: 40000 }).catch(() => { }); await pg.keyboard.up('KeyW');
      const after = await pg.evaluate(i => { const T = __station, c = T.things[i].b.translation(); return [c.z, T.rig.position.z]; }, pushed[1]); ok(after[0] < pushed[0] - 0.2 && after[1] > after[0] + 0.4, 'walking into a chair pushes it along and you stay behind it (chair moved ' + (pushed[0] - after[0]).toFixed(2) + ' m)');
      const wall = await pg.evaluate(() => { __station.rig.position.set(6.2, 0, 2.6); __station.look(-Math.PI / 2, 0); return 1; }); await pg.keyboard.down('KeyW'); await pg.waitForTimeout(3000); await pg.keyboard.up('KeyW'); ok(await pg.evaluate(() => __station.rig.position.x) < 6.75, 'the wall stops you');
      const fl = await pg.evaluate(async () => { const T = __station, m = T.things.find(t => t.name === 'fruit'); T.click('eng', 'OPS'); T.simulate(2); await new Promise(r => setTimeout(r, 1500)); m.b.applyImpulse({ x: 0, y: m.b.mass() * 0.6, z: 0 }, true); const y0 = m.b.translation().y; await new Promise(r => setTimeout(r, 2500)); const y1 = m.b.translation().y, g0 = m.b.gravityScale(), far = T.things.find(t => t.g.position.z > T.ZE).b.gravityScale(); T.click('eng', 'OPS'); T.simulate(2); await new Promise(r => setTimeout(r, 3000)); return [g0, y1 - y0, m.b.gravityScale(), m.b.translation().y, far]; });
      ok(fl[0] === 0 && fl[1] > 0.04 && fl[4] === 1, 'gravity plating off at the console: this room has no gravity and a nudged apple drifts up (' + fl[1].toFixed(2) + ' m); Engineering keeps its own'); ok(fl[2] === 1 && fl[3] < 1.0, 'plating on again: it falls');
      ok(await pg.evaluate(async () => { const T = __station, v0 = T.veil.material.opacity; T.S.comp.ops.o2 *= 0.3; T.simulate(120); await new Promise(r => setTimeout(r, 2500)); const v1 = T.veil.material.opacity; T.S.comp.ops.o2 /= 0.3; T.S.crew.c0.hp = 1; return v0 < 0.05 && v1 > 0.4; }), 'thin air in the room: your sight closes in');
      const man = fs.readFileSync(path.join(ROOT, 'station-manual.html'), 'utf8'); ok(Object.values(SYSTEMS).every(y => man.includes(y.name)) && Object.keys(CMDS).every(c => man.includes('<td>' + c + '</td>')) && Object.values(M.PROCS).every(p => man.includes(p.title)), 'the manual has every system, command and procedure');
      await pg.evaluate(() => { const T = __station; T.SIM.cmd(T.S, 'door.close', 'ops-spine'); T.rig.position.set(0, 0, 4.6); T.look(Math.PI, 0); }); await pg.waitForTimeout(2500); await pg.keyboard.down('KeyW'); await pg.waitForTimeout(4000); await pg.keyboard.up('KeyW');
      ok(await pg.evaluate(() => __station.rig.position.z < 6 && __station.S.crew.c0.comp === 'ops'), 'the door to the spine, shut, stops you'); await pg.evaluate(() => __station.SIM.cmd(__station.S, 'door.open', 'ops-spine', 1)); await pg.waitForTimeout(2500);
      await pg.keyboard.down('KeyW'); await pg.waitForFunction(() => __station.rig.position.z > 7.5, null, { timeout: 60000 }).catch(() => { }); await pg.keyboard.up('KeyW'); await pg.waitForTimeout(600); ok(await pg.evaluate(() => __station.rig.position.z > 7.5 && __station.S.crew.c0.comp === 'spine'), 'open, you walk through into the spine, and the station knows you are there');
      ok(await pg.evaluate(async () => { const T = __station; T.SIM.fail(T.S, 'lt.pumpA'); T.simulate(2); T.rig.position.set(-2.6, 0, T.ZE + 6.0); T.look(Math.PI / 2, -0.15); await new Promise(r => setTimeout(r, 2500)); const hit = T.press(), z = T.S.crew.c0.comp, r0 = T.S.rep['lt.pumpA']; T.simulate(70); return hit && z === 'eng' && r0 <= 60 && !T.S.eq['lt.pumpA'].failed; }), 'in Engineering, working on the failed coolant pump at its cabinet mends it in a minute');
      ok(await pg.evaluate(async () => { const T = __station, w = () => new Promise(r => setTimeout(r, 1200)); T.click('holo', 'SHIP'); let ship = false; for (let i = 0; i < 20 && !ship; i++) { await w(); ship = T.hShip.visible && Object.keys(T.hShip.c).length === 8; } T.SIM.ignite(T.S, 'med'); T.simulate(2); let fire = false; for (let i = 0; i < 20 && !fire; i++) { T.S.comp.med.fire = Math.max(T.S.comp.med.fire, 0.05); await w(); fire = T.hShip.c.med.fill.material.color.getHex() === 0xff7a20; } T.S.comp.med.fire = 0; T.click('holo', '>'); const y0 = T.G.hyaw; T.click('holo', 'TILT UP'); return ship && fire && T.G.hyaw === y0 && T.G.hpitch > 0.45; }), 'the hologram shows the whole ship, a fire in Medical turns its compartment orange, and its panel tilts it');
      ok(await pg.evaluate(async () => { const T = __station, w = () => new Promise(r => setTimeout(r, 1500)); const m = T.SIM.spawn(T.S, 'missile', { p: [0, 30e3, 0], v: [0, -300, 0] }); T.simulate(3); T.click('holo', 'TACTICAL'); await w(); const blip = T.hTac.visible && T.hTac.blips[0].visible; T.G.sel = 0; T.panels.find(p => p.id === 'holo').btns.filter(b => b.label === '>')[1].fn(); const sel = T.G.sel === m.id; T.click('holo', 'LASER'); T.simulate(12); return blip && sel && T.S.log.some(e => e.k === 'kill' && e.by === 'laser'); }), 'in TACTICAL a missile is a blip; picking it and pressing LASER on the table burns it down');
      const z0 = await pg.evaluate(() => { __station.rig.position.set(0, 0, 4); __station.look(0, 0); return 4; }); await pg.keyboard.down('KeyW'); await pg.waitForFunction(() => __station.rig.position.z < 3.4, null, { timeout: 30000 }).catch(() => { }); await pg.keyboard.up('KeyW'); const z1 = await pg.evaluate(() => __station.rig.position.z); ok(z1 < z0 - 0.5, 'W walks forward (' + (z0 - z1).toFixed(1) + ' m)');
      await pg.keyboard.down('KeyW'); await pg.waitForFunction(() => { const p = __station.rig.position, a = (__station.lastZ === p.z); __station.lastZ = p.z; return a && p.z < 1.5; }, null, { timeout: 60000, polling: 1500 }).catch(() => { }); await pg.keyboard.up('KeyW'); const r = await pg.evaluate(() => { const p = __station.rig.position; return Math.hypot(p.x, p.z + 1.5); }); ok(r > 0.6, 'and a console stops you');
      if (OUT) await pg.screenshot({ path: path.join(OUT, '01-ops.png') }); ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : '')); await pg.close(); }
    { const IWER = fs.readFileSync(require.resolve('iwer/build/iwer.min.js'), 'utf8'), pg = await b.newPage({ viewport: { width: 800, height: 500 } }), errs = []; pg.on('pageerror', e => errs.push(e.message.slice(0, 300)));
      await pg.addInitScript(IWER + ';window.xrDevice=new IWER.XRDevice(IWER.metaQuest3);xrDevice.installRuntime({forceInstall:true});xrDevice.position.set(0,1.7,0);');
      await pg.goto(URL); await pg.waitForFunction(() => !document.getElementById('vr').disabled, null, { timeout: 120000 }).catch(() => { }); await pg.click('#vr');
      ok(await pg.waitForFunction(() => __station.renderer.xr.isPresenting && __station.G.mode === 'vr', null, { timeout: 60000 }).then(() => true, () => false), 'the headset starts'); await pg.waitForTimeout(1500);
      await pg.evaluate(() => { const T = __station; T.S.eq.galley.brk = false; T.S.eq.galley.trip = 'undervoltage'; const c = xrDevice.controllers.right; c.position.set(0.2, 1.0, -2.3); c.quaternion.set(0, Math.sin(-Math.PI / 4), 0, Math.cos(-Math.PI / 4)); }); await pg.waitForTimeout(600);
      await pg.evaluate(() => xrDevice.controllers.right.updateButtonValue('trigger', 1)); await pg.waitForTimeout(500); await pg.evaluate(() => xrDevice.controllers.right.updateButtonValue('trigger', 0)); await pg.waitForTimeout(300);
      ok(await pg.evaluate(() => __station.S.eq.galley.trip === null), 'a controller pointed at RESET ALL BREAKERS and its trigger pulled presses it');
      const hy = await pg.evaluate(async () => { const T = __station, c = xrDevice.controllers.left, y0 = T.G.hyaw; c.position.set(-1.9, 1.74, -0.9); await new Promise(r => setTimeout(r, 700)); c.updateButtonValue('squeeze', 1); await new Promise(r => setTimeout(r, 700)); c.position.set(-1.65, 1.74, -0.9); await new Promise(r => setTimeout(r, 900)); const y1 = T.G.hyaw; c.updateButtonValue('squeeze', 0); await new Promise(r => setTimeout(r, 400)); return [y0, y1, !T.G.hg]; });
      ok(Math.abs(hy[1] - hy[0]) > 0.3 && hy[2], 'a hand closed inside the hologram and moved turns it (' + (hy[1] - hy[0]).toFixed(2) + ' rad)');
      const z0 = await pg.evaluate(() => __station.rig.position.z); await pg.evaluate(() => xrDevice.controllers.left.updateAxes('thumbstick', 0, -1)); await pg.waitForFunction(z => __station.rig.position.z < z - 0.35, z0, { timeout: 30000 }).catch(() => { }); await pg.evaluate(() => xrDevice.controllers.left.updateAxes('thumbstick', 0, 0)); const z1 = await pg.evaluate(() => __station.rig.position.z);
      ok(z1 < z0 - 0.3, 'the left stick walks (' + (z0 - z1).toFixed(1) + ' m)'); const y0 = await pg.evaluate(() => __station.rig.rotation.y); await pg.evaluate(() => xrDevice.controllers.right.updateAxes('thumbstick', 1, 0)); await pg.waitForTimeout(400); await pg.evaluate(() => xrDevice.controllers.right.updateAxes('thumbstick', 0, 0));
      ok(Math.abs(await pg.evaluate(() => __station.rig.rotation.y) - y0 + Math.PI / 6) < 0.01, 'the right stick turns you a step'); ok(!errs.length, 'no page errors in the headset' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : '')); await pg.close(); }
    { const pg = await b.newPage({ viewport: { width: 480, height: 270 } }), errs = []; pg.on('pageerror', e => errs.push(e.message.slice(0, 300))); await pg.goto(URL.replace('&lean', '')); await pg.waitForFunction(() => window.__station, null, { timeout: 240000 }); await pg.click('#screen'); await pg.waitForFunction(() => __station.S.t > 2, null, { timeout: 240000 }).catch(() => { });
      ok(await pg.evaluate(() => __station.renderer.shadowMap.enabled && !!__station.renderer.info.render.frame) && !errs.length, 'with shadows, reflections and the lens on it still draws' + (errs.length ? ': ' + errs[0] : '')); if (OUT) await pg.screenshot({ path: path.join(OUT, '02-full.png'), timeout: 120000 }).catch(() => { }); await pg.close(); }
    await b.close(); srv.close(); }
  console.log(fails.length ? '\n' + fails.length + ' FAILED' : '\nall ok'); process.exit(fails.length ? 1 : 0);
})();
