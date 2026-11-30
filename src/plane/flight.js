// Hand flying: a simple but physically based flight model for the 747-400, the settings menu, flight scenarios and the flying guide.
import { THREE, clamp, lerp, canvasTex } from './util.js';
import { state, updaters, emit, on } from './sys.js';
import { LU } from './lighting.js';

const D = Math.PI / 180, G = 9.81, MASS = 300000, S_WING = 541, KT = 1.94384, FT = 3.28084, EYE_GEAR = 5.0;
export const RW = { ax: -12.665, az: 0.6525, ux: 0.6712, uz: -0.7413, nx: 0.7413, nz: 0.6712, len: 3300, hdg: 42.2, elev: 2.1, name: 'Venice Marco Polo (LIPZ) runway 04R' };
const FLAPS = [0, 1, 5, 10, 20, 25, 30], F_CL = [0, 0.1, 0.25, 0.4, 0.65, 0.78, 0.9], F_CD = [0, 0.004, 0.012, 0.022, 0.045, 0.06, 0.08];
const rho = h => 1.225 * Math.exp(-h / 8500);

export async function init(app) {
  const F = { v: 251, theta: 2.4 * D, in: { pitch: 0, roll: 0, rudder: 0, thr: 0 }, keys: {}, n1: 87, scen: 'cruise', turned: 0, hdg0: 0 };
  app.flight = F;
  // ---- ground elevation on the CPU (same data the terrain shader uses)
  let elevData = null; { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 1024, 512); elevData = x.getImageData(0, 0, 1024, 512).data; }; im.src = '/plane-assets/earth_europe.png'; }
  const groundAt = (px, pz) => { const flat = 1 - clamp((Math.hypot(px + 11.56, pz + 0.57) - 4) / 5, 0, 1); let h = 0;
    if (elevData) { const lat = 45.5 - pz / 110.57, lon = 12.5 + px / (111.32 * Math.cos(lat * D)), u = clamp((lon + 15) / 60, 0, 0.999), v = clamp((60 - lat) / 30, 0, 0.999), o = (Math.floor(v * 512) * 1024 + Math.floor(u * 1024)) * 4; h = elevData[o + 2] > 128 ? elevData[o] * 20 * 1.45 + 40 : 0; }
    return lerp(h, RW.elev, flat * flat * (3 - 2 * flat)); };
  const rwPos = () => { const dx = (state.px - RW.ax) * 1000, dz = (state.pz - RW.az) * 1000; return { al: dx * RW.ux + dz * RW.uz, cr: dx * RW.nx + dz * RW.nz }; };
  F.groundAt = groundAt; F.rwPos = rwPos;

  // ---- controls
  const K = F.keys; addEventListener('keydown', e => { K[e.code] = true; if (e.repeat) return;
    if (e.code === 'KeyM' || e.code === 'Tab') { e.preventDefault(); menu.toggle(); }
    if (e.code === 'KeyH') { state.guide = !state.guide; emit('msg', state.guide ? 'Flying guide on.' : 'Flying guide off.'); }
    if (menu.open) { if (e.code === 'ArrowUp') menu.nav(-1); if (e.code === 'ArrowDown') menu.nav(1); if (e.code === 'ArrowLeft') menu.change(-1); if (e.code === 'ArrowRight' || e.code === 'Enter') menu.change(1); return; }
    if (e.code === 'Digit5') F.setAP(!state.ap);
    if (state.ap) return;
    if (e.code === 'Digit1') F.flapStep(-1); if (e.code === 'Digit2') F.flapStep(1); if (e.code === 'Digit3') F.gearLever(); if (e.code === 'Digit6') F.spoilers();
  });
  addEventListener('keyup', e => { K[e.code] = false; });
  F.flapStep = (d) => { if (state.guest) return emit('msg', 'Only the pilot flying (the first person aboard) can change the aircraft.'); if (state.ap) return emit('msg', 'Disengage the autopilot first (5, or CMD on the glareshield).'); const i = clamp(FLAPS.indexOf(state.flaps) + d, 0, FLAPS.length - 1); state.flaps = FLAPS[i]; emit('sfx', { name: 'latch', x: 4, vol: 0.4 }); emit('msg', 'Flaps ' + (state.flaps || 'up') + '.'); };
  F.gearLever = () => { if (state.guest) return emit('msg', 'Only the pilot flying (the first person aboard) can change the aircraft.'); if (state.ap) return emit('msg', 'The gear lever is locked in OFF at cruise. Disengage the autopilot and slow below 270 knots first.'); if (state.onGround) return emit('msg', 'The gear cannot be raised on the ground.'); if (state.ias > 270) return emit('msg', 'Too fast for the gear: slow below 270 knots.'); state.gear = !state.gear; emit('sfx', { name: 'bin_close', x: 8, vol: 0.9, rate: 0.5 }); emit('msg', state.gear ? 'Gear down.' : 'Gear up.'); };
  F.spoilers = () => { if (state.guest) return emit('msg', 'Only the pilot flying (the first person aboard) can change the aircraft.'); state.spoilers = !state.spoilers; emit('sfx', { name: 'latch', x: 4, vol: 0.4 }); emit('msg', state.spoilers ? 'Speedbrakes out.' : 'Speedbrakes in.'); };
  F.throttleStep = () => { if (state.guest) return emit('msg', 'Only the pilot flying (the first person aboard) can change the aircraft.'); if (state.ap) return emit('msg', 'The autothrottle is holding the levers. Disengage the autopilot to move them.'); state.throttle = state.throttle >= 0.99 ? 0 : Math.min(1, state.throttle + 0.25); emit('msg', 'Thrust ' + Math.round(state.throttle * 100) + '%.'); };
  F.setAP = (onv) => { if (state.guest) return emit('msg', 'Only the pilot flying (the first person aboard) can change the aircraft.'); if (onv && (state.onGround || state.alt < 1000)) return emit('msg', 'The autopilot will not engage below 1,000 ft.');
    state.ap = onv; emit('sfx', { name: 'chime', x: 4, vol: 0.5 });
    if (onv) { state.hdgSel = Math.round(state.hdg); state.altSel = Math.round(state.alt / 1000) * 1000; state.flaps = 0; state.gear = false; state.spoilers = false; state.pitch = 2.4; emit('msg', 'Autopilot engaged: holding heading ' + state.hdgSel + ' and ' + state.altSel + ' ft.'); }
    else { F.v = state.tas; F.theta = (state.pitch + state.vs / 900) * D; state.gamma = Math.asin(clamp(state.vs / FT / 60 / F.v, -0.3, 0.3)); state.throttle = 0.48; emit('msg', 'Autopilot off. You have control.'); } };

  // ---- scenarios
  F.start = (name) => { if (state.guest) return emit('msg', 'Only the pilot flying (the first person aboard) can change the aircraft.'); F.scen = name; guide.i = 0; F.turned = 0;
    if (name === 'cruise') { state.ap = true; state.px = 0; state.pz = 0; state.alt = 35000; state.altSel = 35000; state.hdg = state.hdgSel = 284; state.tas = 251; state.vs = 0; state.bank = 0; state.flaps = 0; state.gear = false; state.onGround = false; state.spoilers = false; state.pitch = 2.4; emit('msg', 'Cruising at 35,000 ft on autopilot.'); return; }
    state.ap = false; state.hdg = RW.hdg; state.bank = 0; state.vs = 0; state.spoilers = false; state.park = false; state.gear = true;
    if (name === 'takeoff') { state.px = RW.ax + RW.ux * 0.12; state.pz = RW.az + RW.uz * 0.12; state.alt = (RW.elev + EYE_GEAR) * FT; F.v = 0; F.theta = 0; state.gamma = 0; state.onGround = true; state.throttle = 0; state.flaps = 0; state.park = true; }
    else { state.px = RW.ax - RW.ux * 14; state.pz = RW.az - RW.uz * 14; state.alt = 2500; F.v = 88; state.gamma = -3 * D; F.theta = 1 * D; state.onGround = false; state.throttle = 0.42; state.flaps = 10; state.gear = false; }
    state.tas = F.v; if (app.captSeat && !app.renderer.xr.isPresenting || app.captSeat) emit('sit', app.captSeat);
    emit('msg', name === 'takeoff' ? 'Lined up on ' + RW.name + '. Press H for the flying guide.' : 'On final approach to ' + RW.name + ', 14 km out at 2,500 ft.'); };

  // ---- flight model
  updaters.unshift((dt) => {
    dt = Math.min(dt, 0.05);
    const altm = state.alt / FT, r = rho(altm), fi = Math.max(0, FLAPS.indexOf(state.flaps));
    if (state.ap || state.guest) { state.ias = state.tas * Math.sqrt(r / 1.225) * KT; F.n1 += ((state.ap ? 87.4 : 24 + 76 * state.throttle) - F.n1) * dt; state.n1 = F.n1; F.last = { pitch: 0, roll: 0, rud: 0 }; return; }
    const I = F.in, key = (a, b) => (K[a] ? 1 : 0) - (K[b] ? 1 : 0);
    const pitchIn = clamp(key('ArrowDown', 'ArrowUp') + I.pitch, -1, 1), rollIn = clamp(key('ArrowRight', 'ArrowLeft') + I.roll, -1, 1), rudIn = clamp(key('Period', 'Comma') + I.rudder, -1, 1);
    F.last = { pitch: pitchIn, roll: rollIn, rud: rudIn };
    state.throttle = clamp(state.throttle + (key('PageUp', 'PageDown') + I.thr) * 0.35 * dt, 0, 1); state.brake = !!K.Digit4 || state.park;
    let v = F.v; const q = 0.5 * r * v * v, eff = clamp(q / 2600, 0, 1);
    F.theta += pitchIn * 4.5 * D * eff * dt;
    const alpha = F.theta - state.gamma, clMax = 1.45 + F_CL[fi] * 0.9; let CL = 0.2 + 5.2 * alpha + F_CL[fi]; const stalled = CL > clMax; if (stalled) CL = clMax - (CL - clMax) * 0.6; CL = Math.max(CL, -0.6);
    const CDv = 0.02 + 0.045 * CL * CL + F_CD[fi] + (state.gear ? 0.02 : 0) + (state.spoilers ? 0.05 : 0);
    const Lf = q * S_WING * CL * (state.spoilers ? 0.75 : 1), Dg = q * S_WING * CDv, T = state.throttle * 4 * 245000 * Math.pow(r / 1.225, 0.75);
    const hg = groundAt(state.px, state.pz) + EYE_GEAR;
    if (state.onGround) {
      const mu = state.brake ? 0.38 : 0.02; let a = (T - Dg) / MASS - mu * G * Math.max(0, 1 - Lf / (MASS * G)); v = Math.max(0, v + a * dt);
      F.theta = clamp(F.theta, 0, 12.5 * D); if (eff < 0.5) F.theta = Math.max(0, F.theta - 3 * D * dt);
      state.bank = 0; state.gamma = 0; state.vs = 0; state.alt = hg * FT; state.hdg = (state.hdg + rudIn * 7 * clamp(v / 12, 0, 1) * clamp(30 / (v + 1), 0.15, 1) * dt + 360) % 360;
      if (Lf > MASS * G * 1.02 && F.theta > 3 * D) { state.onGround = false; state.gamma = 0.5 * D; emit('msg', 'Airborne.'); }
    } else {
      v = Math.max(20, v + ((T - Dg) / MASS - G * Math.sin(state.gamma)) * dt);
      state.bank = clamp(state.bank + rollIn * 14 * eff * dt, -60, 60);
      state.gamma += (Lf * Math.cos(state.bank * D) - MASS * G * Math.cos(state.gamma)) / (MASS * v) * dt; state.gamma = clamp(state.gamma, -0.5, 0.5);
      if (stalled) { F.theta -= 2.5 * D * dt; if (!F.stallMsg) { F.stallMsg = true; emit('msg', 'Stall: the wing has stopped lifting. Lower the nose and add thrust.'); } } else F.stallMsg = false;
      const dh = (G * Math.tan(state.bank * D) / v / D + rudIn * 1.5) * dt; state.hdg = (state.hdg + dh + 360) % 360; F.turned += Math.abs(dh);
      state.vs = v * Math.sin(state.gamma) * FT * 60; state.alt += state.vs / 60 * dt;
      if (state.alt / FT <= hg) { const { al, cr } = rwPos(), onRw = al > -50 && al < RW.len + 50 && Math.abs(cr) < 30, flat = Math.abs(hg - EYE_GEAR - RW.elev) < 3;
        if (state.gear && state.vs > -1000 && Math.abs(state.bank) < 8 && flat) { state.onGround = true; F.theta = Math.min(F.theta, 6 * D); emit('sfx', { name: 'bin_close', x: 30, vol: 1, rate: 0.6 });
          emit('msg', 'Touchdown at ' + Math.round(-state.vs) + ' ft/min' + (onRw ? (state.vs > -300 ? '. A smooth one.' : state.vs > -600 ? '. Firm but fine.' : '. Hard landing.') : ', off the runway.')); F.landed = { vs: state.vs, onRw }; }
        else { emit('msg', (state.gear ? 'Crashed' : 'Gear-up impact') + ' at ' + Math.round(-state.vs) + ' ft/min. Resetting to the approach.'); F.start('approach'); return; } }
    }
    F.v = v; state.tas = v; state.ias = v * Math.sqrt(r / 1.225) * KT; state.pitch = F.theta / D - state.vs / 900;
    F.n1 += ((24 + 76 * state.throttle) - F.n1) * Math.min(1, dt * 0.9); state.n1 = F.n1;
  });

  // ---- daylight on the aircraft and inside it
  const EXT = ['skin', 'wing', 'nacelle', 'belly', 'fin', 'fitting', 'joint', 'rivet'].map(k => app.M[k]).filter(Boolean); for (const m of EXT) m.userData.e0 = m.envMapIntensity;
  app.setDaylight = (day, sun) => { for (const m of EXT) { const want = day > 0.5 ? app.M.env.day : app.M.env.night; if (m.envMap !== want) { m.envMap = want; m.needsUpdate = true; } m.envMapIntensity = day > 0.5 ? 0.9 * (0.35 + 0.65 * sun) * (m.userData.e0 / 3.2) * 1.4 : m.userData.e0 * (1 - day * 0.6); }
    LU.uMoonIn.value.setRGB(lerp(0.010, 0.75, day * (0.3 + 0.7 * sun)), lerp(0.014, 0.72, day * (0.3 + 0.7 * sun)), lerp(0.026, 0.68, day * (0.3 + 0.7 * sun))); };

  // ---- panels (menu and guide): HTML on a screen, a floating card in VR
  const xr = () => app.renderer.xr.isPresenting;
  const card = (w, h, sx, sy, px, py) => { const tex = canvasTex(w, h, () => { }, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false })); sp.renderOrder = 60; sp.scale.set(sx, sy, 1); sp.position.set(px, py, -1.1); sp.visible = false; app.camera.add(sp);
    let last = ''; return { sp, draw(lines, sel = -1) { const k = lines.join('|') + sel; if (k === last) return; last = k; const c = tex.userData.ctx; c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(8,12,24,0.86)'; c.beginPath(); c.roundRect(0, 0, w, h, 18); c.fill(); c.textBaseline = 'middle';
        lines.forEach((l, i) => { c.font = (i === 0 ? '600 ' : '') + '26px "Avenir Next", "Segoe UI", Helvetica, Arial'; if (i === sel) { c.fillStyle = 'rgba(210,171,82,0.28)'; c.fillRect(8, 14 + i * 36, w - 16, 34); } c.fillStyle = i === 0 ? '#d2ab52' : '#f1ead8'; c.fillText(l, 22, 32 + i * 36); }); tex.needsUpdate = true; } }; };
  const wrap = (t, n) => { const out = []; let line = ''; for (const w of t.split(' ')) { if ((line + ' ' + w).length > n && line) { out.push(line); line = w; } else line = line ? line + ' ' + w : w; } out.push(line); return out; };

  // ---- settings menu
  const cyc = (arr, cur, d) => arr[(arr.indexOf(cur) + d + arr.length) % arr.length];
  const ITEMS = [
    ['Start at', () => ({ cruise: 'Cruise, 35,000 ft', takeoff: 'Runway, Venice (take off)', approach: 'Final approach, Venice' })[F.scen], d => F.start(cyc(['cruise', 'takeoff', 'approach'], F.scen, d))],
    ['Time of day', () => String(state.tod).padStart(2, '0') + ':00' + (state.tod < 5 || state.tod > 20 ? ' (night)' : state.tod < 8 ? ' (dawn)' : state.tod > 17 ? ' (dusk)' : ' (day)'), d => { state.tod = (state.tod + d + 24) % 24; }],
    ['Cloud', () => ({ 0: 'Clear', 0.6: 'Few', 1: 'Scattered', 1.5: 'Overcast' })[state.cover], d => { state.cover = cyc([0, 0.6, 1, 1.5], state.cover, d); }],
    ['Storm cell', () => state.stormOn ? 'On' : 'Off', () => { state.stormOn = !state.stormOn; }],
    ['Turbulence', () => ({ 0: 'Off', 1: 'Normal', 2: 'Rough' })[state.turbScale], d => { state.turbScale = cyc([0, 1, 2], state.turbScale, d); }],
    ['Autopilot', () => state.ap ? 'On' : 'Off (you fly)', () => F.setAP(!state.ap)],
    ['Flying guide', () => state.guide ? 'On' : 'Off', () => { state.guide = !state.guide; }],
    ['Cabin lights', () => ['Off', 'Night', 'Dim', 'Bright'][state.cabinMode], d => { state.cabinMode = (state.cabinMode + d + 4) % 4; }],
    ['Cloud detail', () => app.Q.get('clouds') === 'slices' ? 'Light' : 'Full volume (desktop)', () => { const q = app.Q; q.get('clouds') === 'slices' ? q.delete('clouds') : q.set('clouds', 'slices'); }],
    ['Frame rate', () => app.perf ? app.perf.fps + ' a second' + (app.perf.level ? ' (detail shed: ' + app.perf.level + ' of ' + app.perf.max + ')' : '') : '', () => { if (app.perf) app.perf.set((app.perf.level + 1) % (app.perf.max + 1)); }],
    ['Aboard', () => app.net && app.net.connected ? app.net.count + (app.net.host ? ' (you are flying)' : ' (you are a passenger)') : 'Just you (not connected)', () => emit('msg', 'Anyone who opens this page while you are here joins the same aircraft.')],
    ['Landscape', () => 'Europe (real map)', () => emit('msg', 'Europe is the only map bundled so far.')],
  ];
  const el = document.getElementById('menu'), mcard = card(640, 36 * (ITEMS.length + 1) + 30, 0.62, 0.62 * (36 * (ITEMS.length + 1) + 30) / 640, 0, 0.02);
  const menu = { open: false, sel: 0, toggle() { menu.open = !menu.open; if (menu.open) document.exitPointerLock?.(); menu.render(); }, nav(d) { menu.sel = (menu.sel + d + ITEMS.length) % ITEMS.length; menu.render(); }, change(d) { ITEMS[menu.sel][2](d); menu.render(); },
    render() { if (el) { el.hidden = !menu.open || xr(); if (!el.hidden) { el.innerHTML = '<h2>Flight settings</h2>' + ITEMS.map((it, i) => `<div class="row${i === menu.sel ? ' sel' : ''}" data-i="${i}"><span>${it[0]}</span><button data-d="-1" aria-label="Previous ${it[0]}">‹</button><b>${it[1]()}</b><button data-d="1" aria-label="Next ${it[0]}">›</button></div>`).join('') + '<p>M or Tab closes. Arrow keys also work.</p>'; } }
      mcard.sp.visible = menu.open && xr(); if (mcard.sp.visible) mcard.draw(['Flight settings   (right stick: choose and change)', ...ITEMS.map(it => it[0] + ':  ' + it[1]())], menu.sel + 1); } };
  el?.addEventListener('click', e => { const row = e.target.closest('.row'); if (!row) return; menu.sel = +row.dataset.i; menu.change(e.target.dataset.d ? +e.target.dataset.d : 1); });
  app.menu = menu;

  // ---- flying guide: one step at a time, each ticks off when you have done it
  const air = () => !state.onGround, STEPS = {
    takeoff: [
      ['You are in the captain\'s seat (left). Ahead: the left screen is your flight display. Speed is the tape on its left, altitude the tape on its right, and the blue-and-brown ball shows the nose and wings against the horizon. Press 2 three times (or click the flap lever, right side of the centre pedestal) to set flaps 10. Flaps let the wing lift at low speed.', () => state.flaps === 10],
      ['Release the parking brake: click the red handle at the back of the pedestal. (Hold 4 any time for the wheel brakes.)', () => !state.park],
      ['Push the four thrust levers fully forward: hold Page Up (VR: left stick forward). Watch N1, the fan speed on the centre screen, climb towards 100.', () => state.throttle > 0.95],
      ['Keep the white centreline lights under the nose with the rudder pedals: , and . keys (VR: left stick sideways). On the ground the pedals steer the nose wheel.', () => state.ias > 100],
      ['At 155 knots, rotate: pull the yoke back (Down arrow; VR: right stick back) until the nose is 10 to 12 degrees above the horizon on the flight display. Then hold it there.', air],
      ['You are flying. Once the altitude is climbing, raise the landing gear: press 3, or click the gear lever to the right of the centre screen. The wheels are pure drag now.', () => !state.gear],
      ['Hold about 12 degrees nose-up and let the speed build. Above 180 knots raise the flaps a notch at a time with 1, until they are up. Too slow with flaps up and the wing stalls.', () => state.flaps === 0 && state.alt > 1500],
      ['Climb to 5,000 ft. As you get there, lower the nose to about 3 degrees and pull the thrust back to about 60% (Page Down) so the speed stops rising. Pitch sets the climb, thrust sets the speed.', () => state.alt > 4800],
      ['Turn: roll the yoke left or right (arrow keys; VR: right stick sideways) to about 20 degrees of bank, then centre it. The aircraft keeps turning until you roll level again. Turn through 45 degrees.', () => F.turned > 45],
      ['That is a take-off and climb. Press 5 (or the CMD button, right end of the glareshield) to hand over to the autopilot, or open the menu (M) and choose "Final approach" to learn to land.', () => state.ap],
    ],
    approach: [
      ['You are 14 km from runway 04R at Venice, at 2,500 ft, flaps 10. The runway is straight ahead. Pull the thrust back to about 40% (Page Down) and let the speed fall towards 170 knots.', () => state.ias < 175],
      ['Lower the landing gear: 3, or the gear lever right of the centre screen.', () => state.gear],
      ['Extend the flaps to 30, one notch at a time with 2, as the speed falls. Each notch lets you fly slower. Aim for 145 to 150 knots.', () => state.flaps === 30],
      ['Left of the runway are four lights in a row (the PAPI). Two white and two red means you are on the correct 3-degree slope. More red: you are low, add thrust. More white: you are high, reduce thrust. Use small pitch changes to hold the speed.', () => state.alt < 600],
      ['Keep the runway centreline under the nose with small rolls. Aim to cross the green threshold lights at about 50 ft, descending around 700 ft/min.', () => state.alt < 80],
      ['Flare: close the thrust levers (hold Page Down) and ease the nose up 2 or 3 degrees to soften the touchdown.', () => state.onGround],
      ['You are down. Hold 4 for the wheel brakes, press 6 for the speedbrakes, and keep straight with the rudder (, and .) until you stop.', () => state.onGround && state.tas < 3],
      ['Landing complete. Set the parking brake on the pedestal. Open the menu (M) to fly it again or go back to the cruise.', () => false],
    ],
    cruise: [
      ['The autopilot is flying. Open the menu with M (VR: click the left stick) to change the weather, the time of day, or to start on the runway at Venice and learn to take off.', () => !state.ap || F.scen !== 'cruise'],
      ['You have control. Arrow keys move the yoke (VR: right stick), Page Up and Page Down move the thrust levers (VR: left stick), 5 re-engages the autopilot.', () => state.ap],
    ],
  };
  const guide = { i: 0 }, gel = document.getElementById('guide'), gcard = card(760, 250, 0.7, 0.7 * 250 / 760, 0, -0.42);
  updaters.push(() => {
    const list = STEPS[F.scen]; if (guide.i < list.length - 1 && list[guide.i][1]()) { guide.i++; emit('sfx', { name: 'switch', x: 4, vol: 0.4 }); }
    const show = state.guide && !menu.open, txt = list[guide.i][0], head = 'Flying guide  ' + (guide.i + 1) + '/' + list.length;
    if (gel) { gel.hidden = !show || xr(); if (!gel.hidden && gel.dataset.t !== txt) { gel.dataset.t = txt; gel.innerHTML = '<b>' + head + '</b><span></span><i>H hides this guide</i>'; gel.querySelector('span').textContent = txt; } }
    gcard.sp.visible = show && xr(); if (gcard.sp.visible) gcard.draw([head, ...wrap(txt, 58).slice(0, 6)]);
    if (el && !el.hidden === false && menu.open && !xr()) menu.render();
  });
  if (app.Q.get('tod')) state.tod = +app.Q.get('tod'); if (app.Q.get('cover')) state.cover = +app.Q.get('cover');
  if (app.Q.get('scen')) setTimeout(() => F.start(app.Q.get('scen')), 0);
}
