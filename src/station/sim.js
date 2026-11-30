// STATION's whole station with no screen or network: power, reactor, coolant, air, doors, fire, orbit, contacts and weapons as one plain state; SI units (Pa, K, mol, W, m, s, kg)
export const R = 8.314, MU = 3.986004418e14, RE = 6378137, J2 = 0, SIG = 5.670374e-8, WE = 7.2921159e-5;
export const NOM = { P: 101325, o2: 0.21, T: 295 };
export const RX = { Pmax: 1.2e6, UA: 3000, C: 3e5, scram: 1300, melt: 1600 }, HT = { C: 5e6, A: 200 }, LT = { C: 8e6, A: 1800 };
export const SOL = { P: 80e3 }, BAT = { cap: 300 * 3.6e6, chg: 150e3, dis: 400e3, eff: 0.95 };
export const CREW = { o2: 3.04e-4, co2: 2.63e-4, heat: 100, water: 3.5 / 86400 };
export const WPN = { pdcRange: 5000, pdcRate: 60, pdcSigma: 1e-3, beam: 100e3, laserW: 300e3, aperture: 0.5, lambda: 1.06e-6, hpJ: 100e3 };
export const STN = { mass: 2e6, area: 3000, cd: 2.2, radius: 80, thrust: 4000, isp: 300 };

export const SYSTEMS = {
  eps: { name: 'Electrical power', text: 'A fission reactor on bus A, solar arrays on bus B (lit by the system\'s one star, eclipsed when the mouth is between) and a battery on the emergency bus E, joined by three ties. When supply falls short the lowest-priority loads trip first.' },
  rx: { name: 'Reactor', text: 'Control rods set fission power; two primary pumps carry core heat to the power converter, whose efficiency follows the core and radiator temperatures. The core scrams itself at ' + RX.scram + ' K.' },
  tcs: { name: 'Thermal control', text: 'Every watt used ends as heat. Air handlers pass cabin heat to the coolant loop; two pumps carry it to radiators that reject it to space. The reactor has its own hot loop and radiator.' },
  eclss: { name: 'Life support', text: 'The oxygen generator splits water, scrubbers remove carbon dioxide, nitrogen holds total pressure. All of it sits in the life support bay and reaches other compartments only through open doors and running air handlers.' },
  str: { name: 'Structure and doors', text: 'Eight pressure compartments joined by doors. A rapid fall in pressure closes automatic doors and stops gas make-up until reset.' },
  gnc: { name: 'Orbit', text: 'The station circles the mouth of a wormhole, 420 km above its throat, far outside the home galaxy. The mouth holds a planet\'s mass in a sphere 12,750 km across. Thin gas falling into it drags the station down; thrusters raise it again and move it out of the way of debris. Below 250 km there is no climbing back.' },
  cdh: { name: 'Computers and communications', text: 'The main or backup computer runs every automatic function. With neither running, the reactor, the air and the doors are in manual.' },
  sen: { name: 'Sensors', text: 'The radar tracks what is large or near enough. Catalogued objects are tracked from the ground while communications are up.' },
  def: { name: 'Defence', text: 'Two point-defence cannons for the last five kilometres, a laser that reaches as far as the radar sees, and interceptors. Each costs power and heat.' }
};

export const COMPS = { ops: { name: 'Operations', vol: 400 }, spine: { name: 'Spine', vol: 300 }, eng: { name: 'Engineering', vol: 600 }, life: { name: 'Life support bay', vol: 250 }, hab: { name: 'Quarters', vol: 500 }, med: { name: 'Medical', vol: 150 }, dock: { name: 'Docking bay', vol: 800 }, lock: { name: 'Airlock', vol: 30 } };
export const DOORS = { 'ops-spine': { a: 'ops', b: 'spine', area: 2 }, 'eng-spine': { a: 'eng', b: 'spine', area: 2 }, 'life-spine': { a: 'life', b: 'spine', area: 2 }, 'hab-spine': { a: 'hab', b: 'spine', area: 2 }, 'med-spine': { a: 'med', b: 'spine', area: 2 }, 'dock-spine': { a: 'dock', b: 'spine', area: 2 }, 'dock-lock': { a: 'dock', b: 'lock', area: 1.2, shut: true }, 'lock-space': { a: 'lock', b: 'space', area: 1.2, shut: true } };

// equipment: priority 0 is shed last; heat goes to its compartment's air, to the coolant loop, or nowhere that matters
export const EQUIP = {};
const eq = (id, name, sys, comp, W, bus, pri, heat = 'air', on = true) => { EQUIP[id] = { name, sys, comp, W, bus, pri, heat, on }; };
eq('rx.pumpA', 'Primary coolant pump A', 'rx', 'eng', 8000, 'A', 0, 'none'); eq('rx.pumpB', 'Primary coolant pump B', 'rx', 'eng', 8000, 'B', 0, 'none');
eq('lt.pumpA', 'Coolant loop pump A', 'tcs', 'eng', 3000, 'A', 0, 'loop'); eq('lt.pumpB', 'Coolant loop pump B', 'tcs', 'eng', 3000, 'B', 0, 'loop');
eq('oga', 'Oxygen generator', 'eclss', 'life', 300, 'A', 1); eq('cdraA', 'Carbon dioxide scrubber A', 'eclss', 'life', 1500, 'A', 1); eq('cdraB', 'Carbon dioxide scrubber B', 'eclss', 'life', 1500, 'B', 1);
eq('wrs', 'Water recovery', 'eclss', 'life', 1000, 'B', 1); eq('alk.pump', 'Airlock pump', 'eclss', 'dock', 50, 'B', 2);
Object.keys(COMPS).forEach((c, i) => { const v = COMPS[c].vol, b = i % 2 ? 'B' : 'A', n = COMPS[c].name; eq('ahu.' + c, n + ' air handler', 'tcs', c, Math.max(100, v), b, 1); eq('lights.' + c, n + ' lights', 'str', c, v * 2, i % 2 ? 'A' : 'B', 3); eq('grav.' + c, n + ' gravity plating', 'str', c, v * 10, b, 2); });
eq('cpu.main', 'Main computer', 'cdh', 'ops', 6000, 'E', 0); eq('cpu.aux', 'Backup computer', 'cdh', 'eng', 3000, 'E', 0, 'air', false);
eq('consoles', 'Operations consoles', 'cdh', 'ops', 4000, 'A', 1); eq('comms', 'Communications', 'cdh', 'ops', 3000, 'E', 1); eq('radar', 'Search and track radar', 'sen', 'ops', 25000, 'B', 2, 'loop');
eq('galley', 'Galley', 'str', 'hab', 10000, 'B', 3); eq('medbay', 'Medical equipment', 'str', 'med', 3000, 'A', 2); eq('shop', 'Workshop', 'str', 'eng', 10000, 'B', 3); eq('dockgear', 'Docking gear', 'str', 'dock', 8000, 'B', 3);
eq('rcs', 'Thruster valves and heaters', 'gnc', 'eng', 1500, 'E', 1, 'loop');
eq('pdc1', 'Point-defence cannon 1', 'def', 'ops', 6000, 'A', 2, 'loop', false); eq('pdc2', 'Point-defence cannon 2', 'def', 'ops', 6000, 'B', 2, 'loop', false); eq('laser', 'Defence laser', 'def', 'eng', 5000, 'A', 2, 'loop', false);

const KINDS = { debris: { r: 0.05, mass: 0.5 }, missile: { r: 0.3, mass: 200, hp: 6, warhead: true }, hostile: { r: 15, mass: 1e5, hp: 300, msl: 6, rof: 40, cool: 10, stand: 30e3, acc: 5 }, ship: { r: 10, mass: 5e4, hp: 200, st: 'approach' }, interceptor: { r: 0.2, mass: 80, hp: 1 } };

const clamp = (x, a, b) => x < a ? a : x > b ? b : x, len = v => Math.hypot(v[0], v[1], v[2]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], unit = v => { const l = len(v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const capv = (v, m) => { const l = len(v); return l > m ? [v[0] * m / l, v[1] * m / l, v[2] * m / l] : v; };
const segd = (a, b) => { const d = add(b, a, -1), L = dot(d, d), t = L ? clamp(-dot(a, d) / L, 0, 1) : 0; return len(add(a, d, t)); };
const rnd = S => { let t = S.rng = (S.rng + 0x6D2B79F5) | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const ev = (S, k, d) => { S.log.push({ n: ++S.seq, t: S.t, k, ...d }); if (S.log.length > 300) S.log.shift(); };
const on = (S, id) => S.eq[id].run ? 1 : 0;
const moles = c => c.o2 + c.n2 + c.co2;
export const air = (S, id) => { const c = S.comp[id], k = R * c.T / COMPS[id].vol; return { P: moles(c) * k, o2: c.o2 * k, co2: c.co2 * k, T: c.T, g: on(S, 'grav.' + id) }; };
export const hazard = (S, id) => { const a = air(S, id), c = S.comp[id]; return c.fire > 0.2 ? 'fire' : a.P < 30e3 ? 'vacuum' : c.smoke > 0.6 ? 'smoke' : a.o2 < 16e3 ? 'hypoxia' : a.co2 > 2000 ? 'co2' : a.T > 320 ? 'heat' : a.T < 275 ? 'cold' : null; };
const mean = S => clamp(Math.sqrt(MU / len(S.orb.r) ** 3), 1e-4, 2e-3);

export function create(o = {}) {
  const S = { v: 1, t: 0, rng: (o.seed ?? 1) | 0, day0: o.day0 ?? 80, wear: !!o.wear, seq: 0, nid: 1, log: [], cpu: true, comp: {}, door: {}, eq: {}, crew: {}, alarm: {}, rep: {}, con: [] };
  for (const id in COMPS) { const n = NOM.P * COMPS[id].vol / (R * NOM.T); S.comp[id] = { o2: n * NOM.o2, co2: n * 0.003, n2: n * (1 - NOM.o2 - 0.003), T: NOM.T, fire: 0, supp: 0, bottles: 2, breach: 0, dpdt: 0, p0: NOM.P, smoke: 0, filter: 1 }; }
  for (const id in DOORS) S.door[id] = { open: !DOORS[id].shut, auto: true };
  for (const id in EQUIP) S.eq[id] = { on: EQUIP[id].on, brk: true, failed: false, trip: null, run: EQUIP[id].on, w: 0 };
  S.bus = { A: { live: true, load: 0 }, B: { live: true, load: 0 }, E: { live: true, load: 0 } }; S.tie = { AB: true, AE: true, BE: true };
  S.rx = { rods: 0.6, auto: true, scram: false, gen: true, Pf: 720e3, Pd: 43e3, Tc: 760, eta: 0.19, pe: 140e3, used: 0, want: 140e3, health: 1 };
  S.ht = { T: 500, rad: 1, health: 1 }; S.lt = { T: 281, rad: 1, health: 1, dry: 0, q: 0 };
  S.sol = { health: 1, p: 0 }; S.bat = { e: 0.8 * BAT.cap, health: 1, p: 0 };
  S.atm = { auto: true, inhibit: false, n2: 800, o2: 300, h2o: 2000, oga: 0, o2valve: false }; S.alk = { mode: 'idle' };
  const a = RE + 420e3, vc = Math.sqrt(MU / a), i = 51.6 * Math.PI / 180;
  S.orb = { r: [a, 0, 0], v: [0, vc * Math.cos(i), vc * Math.sin(i)], mass: STN.mass, sun: true }; S.prop = { kg: 40000, dv: 0 };
  S.pdc = { pdc1: { rounds: 3000, heat: 0, hot: false, tgt: 0, fire: false, firing: false }, pdc2: { rounds: 3000, heat: 0, hot: false, tgt: 0, fire: false, firing: false } };
  S.laser = { tgt: 0, fire: false, firing: false }; S.icp = { n: 12 };
  return S;
}

// ---- the crew and the scenario's hand (not the crew's commands) ----
export const board = (S, id, comp = 'dock', name = id) => { S.crew[id] = { comp, name, hp: 1, down: false }; };
const HARM = { vacuum: 1 / 15, fire: 1 / 30, smoke: 1 / 300, hypoxia: 1 / 150, co2: 1 / 900, heat: 1 / 900, cold: 1 / 3600 };   // how fast each hazard takes a person down, per second
export const move = (S, id, comp) => { if (S.crew[id] && COMPS[comp]) S.crew[id].comp = comp; };
export const leave = (S, id) => { delete S.crew[id]; };
export const breach = (S, comp, area) => { S.comp[comp].breach += area; ev(S, 'breach', { comp, area }); };
export const ignite = (S, comp, f = 0.05) => { S.comp[comp].fire = Math.max(S.comp[comp].fire, f); ev(S, 'fire', { comp }); };
export const fail = (S, id) => { const x = id === 'solar' ? S.sol : id === 'rad.lt' ? S.lt : id === 'rad.ht' ? S.ht : id === 'battery' ? S.bat : id === 'reactor' ? S.rx : null; if (x) x.health = 0; else if (S.eq[id]) S.eq[id].failed = true; else return; ev(S, 'fail', { id }); };
// trouble that can be called up: each takes the station and a dice (0..1); the room's director and the ALARMS board's drills are these
const pk = (r, a) => a[Math.floor(r() * a.length)];
export const DRILLS = { 'HULL BREACH': (S, r) => breach(S, pk(r, ['ops', 'eng', 'hab', 'med', 'dock']), 0.004 + r() * 0.01), 'FIRE': (S, r) => ignite(S, pk(r, ['eng', 'hab', 'med', 'dock', 'life'])), 'PUMP FAILURE': (S, r) => fail(S, pk(r, ['lt.pumpA', 'lt.pumpB', 'rx.pumpA', 'rx.pumpB', 'cdraA', 'oga'])),
  'DEBRIS': (S, r) => spawn(S, 'debris', { r: 0.3, mass: 30 + r() * 60, cat: true, hit: 1500, v: [0, -6 - r() * 6, (r() - 0.5) * 4] }), 'SHIP ARRIVAL': (S, r) => spawn(S, 'ship', { name: pk(r, ['Tender', 'Hauler', 'Courier', 'Tug']) + ' ' + (2 + Math.floor(r() * 30)), p: [(r() - 0.5) * 4000, -9000, (r() - 0.5) * 4000] }),
  'HOSTILE': (S, r) => { const a = r() * 6.283; spawn(S, 'hostile', { p: [Math.sin(a) * 40e3, Math.cos(a) * 110e3, (r() - 0.5) * 60e3], v: [0, 0, 0] }); } };
export const trouble = (S, r) => { const x = r(); DRILLS[x < 0.45 ? 'SHIP ARRIVAL' : x < 0.65 ? 'DEBRIS' : x < 0.8 ? 'PUMP FAILURE' : x < 0.88 ? 'FIRE' : x < 0.94 ? 'HULL BREACH' : 'HOSTILE'](S, r); };
const cwBack = (c, n) => { c.p = add(c.p, c.v, -1); const x = c.p[0], vy1 = c.v[1], vx = (c.v[0] - 3 * n * n * x - 2 * n * vy1) / (1 + 4 * n * n); c.v = [vx, vy1 + 2 * n * vx, c.v[2] + n * n * c.p[2]]; };
export function spawn(S, kind, o = {}) {
  const c = { id: S.nid++, kind, p: [0, 0, 0], v: [0, 0, 0], tracked: false, ...KINDS[kind], ...o }; if (c.hp == null) c.hp = 10 * c.mass; c.q = c.p.slice();
  if (o.hit) { const n = mean(S); c.p = (o.miss || [0, 0, 0]).slice(); for (let i = 0; i < Math.round(o.hit); i++) cwBack(c, n); delete c.hit; delete c.miss; }
  S.con.push(c); return c;
}

// ---- orbit ----
function accel(S, r, v, th) {
  const d = len(r), k = -MU / (d * d * d), z2 = 5 * r[2] * r[2] / (d * d), j = 1.5 * J2 * MU * RE * RE / d ** 5;
  const a = [r[0] * (k + j * (z2 - 1)), r[1] * (k + j * (z2 - 1)), r[2] * (k + j * (z2 - 3))];
  const vr = [v[0] + WE * r[1], v[1] - WE * r[0], v[2]], rho = 2.8e-12 * Math.exp(-(d - RE - 400e3) / 58e3), kd = -0.5 * rho * len(vr) * STN.cd * STN.area / S.orb.mass, s = len(v);
  return [a[0] + kd * vr[0] + th * v[0] / s, a[1] + kd * vr[1] + th * v[1] / s, a[2] + kd * vr[2] + th * v[2] / s];
}
function orbit(S, dt) {
  const O = S.orb, P = S.prop; let th = 0;
  if (P.dv && on(S, 'rcs') && P.kg > 0) { const d = Math.min(Math.abs(P.dv), STN.thrust / O.mass * dt), sg = Math.sign(P.dv); th = sg * d / dt; P.dv -= sg * d; const m = O.mass * d / (STN.isp * 9.80665); P.kg = Math.max(0, P.kg - m); O.mass -= m; for (const c of S.con) if (c.st !== 'docked') c.v[1] -= sg * d; if (!P.dv) ev(S, 'burn.done', {}); }
  const f = (r, v) => accel(S, r, v, th), k1 = f(O.r, O.v), r2 = add(O.r, O.v, dt / 2), v2 = add(O.v, k1, dt / 2), k2 = f(r2, v2), r3 = add(O.r, v2, dt / 2), v3 = add(O.v, k2, dt / 2), k3 = f(r3, v3), r4 = add(O.r, v3, dt), v4 = add(O.v, k3, dt), k4 = f(r4, v4);
  for (let i = 0; i < 3; i++) { O.r[i] += dt / 6 * (O.v[i] + 2 * v2[i] + 2 * v3[i] + v4[i]); O.v[i] += dt / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]); }
  const L = 2 * Math.PI * (S.day0 + S.t / 86400) / 365.25, e = 23.44 * Math.PI / 180, s = [Math.cos(L), Math.sin(L) * Math.cos(e), Math.sin(L) * Math.sin(e)], along = dot(O.r, s);
  O.s = s; O.sun = !(along < 0 && len(add(O.r, s, -along)) < RE);
}
export function elements(S) {
  const { r, v } = S.orb, d = len(r), s = len(v), a = 1 / (2 / d - s * s / MU), h = [r[1] * v[2] - r[2] * v[1], r[2] * v[0] - r[0] * v[2], r[0] * v[1] - r[1] * v[0]], e = Math.sqrt(Math.max(0, 1 - dot(h, h) / (MU * a)));
  let lon = (Math.atan2(r[1], r[0]) - WE * S.t) % (2 * Math.PI); if (lon > Math.PI) lon -= 2 * Math.PI; if (lon < -Math.PI) lon += 2 * Math.PI;
  return { alt: d - RE, speed: s, a, e, apo: a * (1 + e) - RE, peri: a * (1 - e) - RE, period: 2 * Math.PI * Math.sqrt(a * a * a / MU), inc: Math.acos(h[2] / len(h)) * 180 / Math.PI, lat: Math.asin(r[2] / d) * 180 / Math.PI, lon: lon * 180 / Math.PI };
}

// ---- power ----
const draw = (S, id) => id === 'oga' ? 300 + S.atm.oga * 677e3 : id === 'laser' ? (S.laser.firing ? WPN.laserW : 5000) : id === 'pdc1' || id === 'pdc2' ? (S.pdc[id].firing ? 20e3 : 6000) : id === 'alk.pump' ? (S.alk.mode === 'depress' ? 2000 : 50) : EQUIP[id].W;
function groups(S) { const g = { A: 'A', B: 'B', E: 'E' }, join = (a, b) => { const x = g[a], y = g[b]; for (const k in g) if (g[k] === y) g[k] = x; }; if (S.tie.AB) join('A', 'B'); if (S.tie.AE) join('A', 'E'); if (S.tie.BE) join('B', 'E'); return g; }
function power(S, dt) {
  const g = groups(S), B = S.bat; for (const id in S.eq) { const e = S.eq[id]; e.w = e.on && e.brk && !e.failed ? draw(S, id) : 0; }
  S.sol.p = 0; S.rx.used = 0; B.p = 0; S.rx.want = 0;
  for (const root of new Set(Object.values(g))) {
    const has = b => g[b] === root, ids = Object.keys(S.eq).filter(id => has(EQUIP[id].bus) && S.eq[id].w > 0);
    const sol = has('B') && S.orb.sun ? SOL.P * S.sol.health : 0, rx = has('A') && S.rx.gen ? S.rx.pe : 0, bmax = has('E') ? Math.min(BAT.dis * B.health, B.e / dt) : 0;
    let dem = ids.reduce((s, id) => s + S.eq[id].w, 0); const cap = sol + rx + bmax, live = cap > 1 || (has('A') && S.rx.gen && !S.rx.scram);
    if (!live) for (const id of ids) S.eq[id].w = 0;
    else if (dem > cap + 1) { const shed = []; for (const id of ids.sort((x, y) => EQUIP[y].pri - EQUIP[x].pri || S.eq[y].w - S.eq[x].w)) { if (dem <= cap) break; const e = S.eq[id]; dem -= e.w; e.w = 0; e.brk = false; e.trip = 'undervoltage'; shed.push(id); } ev(S, 'shed', { ids: shed }); }
    if (!live) dem = 0;
    if (live && has('E') && S.cpu && dem > sol + rx) { const soc = B.e / BAT.cap, tier = soc < 0.05 ? 1 : soc < 0.1 ? 2 : soc < 0.2 ? 3 : 9, shed = ids.filter(id => S.eq[id].w > 0 && EQUIP[id].pri >= tier); for (const id of shed) { const e = S.eq[id]; dem -= e.w; e.w = 0; e.brk = false; e.trip = 'undervoltage'; } if (shed.length) ev(S, 'shed', { ids: shed, tier }); }
    for (const b of 'ABE') if (has(b)) { S.bus[b].live = live; S.bus[b].load = Object.keys(S.eq).reduce((s, id) => s + (EQUIP[id].bus === b ? S.eq[id].w : 0), 0); }
    let need = dem; const su = Math.min(sol, need); need -= su; let ru = Math.min(rx, need); need -= ru; let want = 0;
    if (has('E')) {
      if (need > 0) { const d = Math.min(need, bmax); B.e -= d * dt; B.p = -d; }
      else { const room = (BAT.cap * B.health - B.e) / dt / BAT.eff, c = Math.max(0, Math.min(sol - su + rx - ru, BAT.chg, room)); B.e += c * BAT.eff * dt; B.p = c; ru += Math.max(0, c - (sol - su)); }
      want = B.e < 0.97 * BAT.cap * B.health ? 100e3 : 0;
    }
    if (has('B')) S.sol.p = su + Math.max(0, Math.min(B.p, sol - su));
    if (has('A')) { S.rx.used = ru; S.rx.want = clamp(dem - sol + want + 5000, 20e3, 400e3); }
  }
  for (const id in S.eq) S.eq[id].run = S.eq[id].w > 0;
  S.cpu = !!(on(S, 'cpu.main') || on(S, 'cpu.aux'));
}

// ---- reactor and coolant ----
function reactor(S, dt) {
  const x = S.rx, n = on(S, 'rx.pumpA') + on(S, 'rx.pumpB'), pf = [0.03, 0.6, 1][n];
  if (x.health <= 0 && !x.scram) x.scram = true;
  if (!x.scram && x.Tc > RX.scram) { x.scram = true; ev(S, 'rx.scram', { why: 'core temperature' }); }
  if (x.scram) x.rods = Math.max(0, x.rods - 0.5 * dt);
  else if (x.auto && S.cpu) { const t = clamp(x.want / (Math.max(x.eta, 0.05) * RX.Pmax), 0.02, 1); x.rods += clamp(t - x.rods, -0.02 * dt, 0.02 * dt); }
  const pt = x.rods * RX.Pmax * clamp(1 - 2e-4 * (x.Tc - 950), 0, 1.5) * Math.max(0, x.health);
  x.Pf += (pt - x.Pf) * (1 - Math.exp(-dt / 5)); x.Pd += (0.06 * x.Pf - x.Pd) * (1 - Math.exp(-dt / 600));
  const q = RX.UA * pf * (x.Tc - S.ht.T); x.Tc += (x.Pf + x.Pd - q) * dt / RX.C;
  x.eta = x.gen && n && x.health > 0 ? 0.55 * clamp(1 - S.ht.T / x.Tc, 0, 1) : 0; x.pe = x.eta * Math.max(0, q);
  const H = S.ht, Ts = S.orb.sun ? 230 : 180; H.q = 0.9 * SIG * HT.A * (H.T ** 4 - Ts ** 4) * H.rad * H.health; H.T += (q - x.used - H.q) * dt / HT.C;
  if (x.Tc > RX.melt && x.health > 0) { if (!x.hurt) { x.hurt = true; ev(S, 'rx.damage', {}); } x.health = Math.max(0, x.health - dt / 120); }
}
function coolant(S, dt, loopHeat) {
  const L = S.lt, n = on(S, 'lt.pumpA') + on(S, 'lt.pumpB'), pf = [0, 0.6, 1][n], Ts = S.orb.sun ? 230 : 180;
  L.q = pf * clamp((L.T - 278) / 4, 0, 1) * 0.9 * SIG * LT.A * (L.T ** 4 - Ts ** 4) * L.rad * L.health;
  if (pf) { L.T += (loopHeat - L.q) * dt / LT.C; L.dry = 0; } else { L.dry += dt; L.T += -30 * (L.T - 270) * dt / LT.C; }
  if (L.dry > 20 || L.T > 325) for (const id in S.eq) if (EQUIP[id].heat === 'loop' && S.eq[id].run && !id.startsWith('lt.')) trip(S, id, 'overtemperature');
}
const trip = (S, id, why) => { const e = S.eq[id]; e.brk = false; e.trip = why; e.run = false; ev(S, 'trip', { id, why }); };

// ---- air ----
const choke = (area, P, T) => 0.6 * 0.04042 * area * P / Math.sqrt(T) / 0.029;
function take(c, n) { const t = moles(c); if (t <= 0) return [0, 0, 0]; const f = Math.min(1, n / t), o = [c.o2 * f, c.n2 * f, c.co2 * f]; c.o2 -= o[0]; c.n2 -= o[1]; c.co2 -= o[2]; return o; }
function give(c, o) { c.o2 += o[0]; c.n2 += o[1]; c.co2 += o[2]; }
function flow(S, a, b, area, dt, tau) {
  const A = S.comp[a], Bc = S.comp[b], ka = R * A.T / COMPS[a].vol, kb = R * Bc.T / COMPS[b].vol, pa = moles(A) * ka, pb = moles(Bc) * kb, hi = pa > pb ? A : Bc, lo = pa > pb ? Bc : A;
  give(lo, take(hi, Math.min(Math.abs(pa - pb) / (ka + kb) * (1 - Math.exp(-dt / tau)), choke(area, Math.max(pa, pb), hi.T) * dt))); return Math.abs(pa - pb);
}
function atmosphere(S, dt, heat) {
  const M = S.atm, L = S.lt, lpf = [0, 0.6, 1][on(S, 'lt.pumpA') + on(S, 'lt.pumpB')]; let hx = 0;
  for (const id in S.crew) { const k = S.crew[id], hz = hazard(S, k.comp); k.hp = hz ? Math.max(0, k.hp - HARM[hz] * dt) : Math.min(1, k.hp + dt / 180); if (k.hp <= 0 && !k.down) { k.down = true; ev(S, 'crew.down', { id, name: k.name, comp: k.comp, why: hz }); } else if (k.down && k.hp > 0.3) { k.down = false; ev(S, 'crew.up', { id, name: k.name }); } }
  for (const id in S.crew) { const c = S.comp[S.crew[id].comp], d = Math.min(c.o2, CREW.o2 * dt); c.o2 -= d; c.co2 += d * CREW.co2 / CREW.o2; heat[S.crew[id].comp] += CREW.heat; M.h2o = Math.max(0, M.h2o - CREW.water * dt * (on(S, 'wrs') ? 0.1 : 1)); }
  const lf = S.comp.life, V = COMPS.life.vol, k = R * lf.T / V;
  for (const id of ['cdraA', 'cdraB']) if (on(S, id)) lf.co2 -= Math.min(lf.co2, 0.9 * 0.008 * lf.co2 / V * dt);
  const auto = M.auto && S.cpu; M.oga = on(S, 'oga') && M.h2o > 0 ? (auto ? clamp((21300 - lf.o2 * k) * 1e-5, 0, 0.01) : M.oga) : 0;
  lf.o2 += M.oga * dt; M.h2o = Math.max(0, M.h2o - M.oga * dt * 0.036);
  if ((M.o2valve || (auto && !M.inhibit && lf.o2 * k < 20500)) && M.o2 > 0) { lf.o2 += 0.2 * dt; M.o2 = Math.max(0, M.o2 - 0.2 * dt * 0.032); }
  const pn = lf.n2 * k, PN = NOM.P * (1 - NOM.o2); if (auto && !M.inhibit && pn < PN - 800 && M.n2 > 0) { const n = clamp((PN - pn) * 1e-4, 0, 0.5) * dt; lf.n2 += n; M.n2 = Math.max(0, M.n2 - n * 0.028); }
  for (const id in DOORS) { const D = DOORS[id], d = S.door[id]; if (!d.open) continue;
    if (D.b === 'space') { const a = air(S, D.a); take(S.comp[D.a], choke(D.area, a.P, a.T) * dt); continue; }
    flow(S, D.a, D.b, D.area, dt, 0.5);
    const A = S.comp[D.a], Bc = S.comp[D.b], va = COMPS[D.a].vol, vb = COMPS[D.b].vol, q = Math.max(0.01, 0.1 * Math.max(on(S, 'ahu.' + D.a) * (0.3 + 0.7 * A.filter), on(S, 'ahu.' + D.b) * (0.3 + 0.7 * Bc.filter))) * dt; { const x = q * (A.smoke - Bc.smoke); A.smoke -= x / va; Bc.smoke += x / vb; }
    for (const s of ['o2', 'n2', 'co2']) { const x = q * (A[s] / va - Bc[s] / vb); A[s] -= x; Bc[s] += x; }
    const xt = q * 41 * 29 * (A.T - Bc.T); A.T -= xt / (va * 4000); Bc.T += xt / (vb * 4000);
  }
  if (S.alk.mode === 'depress') { if (on(S, 'alk.pump')) give(S.comp.dock, take(S.comp.lock, 0.05 * moles(S.comp.lock) / COMPS.lock.vol * dt)); if (air(S, 'lock').P < 2000) { S.alk.mode = 'idle'; ev(S, 'lock.vacuum', {}); } }
  else if (S.alk.mode === 'repress') { if (flow(S, 'dock', 'lock', 5e-4, dt, 0.5) < 300) { S.alk.mode = 'idle'; ev(S, 'lock.equal', {}); } }
  for (const id in S.comp) { const c = S.comp[id], v = COMPS[id].vol;
    if (c.breach > 0) { const a = air(S, id); take(c, choke(c.breach, a.P, a.T) * dt); }
    if (c.fire > 0) { const pp = c.o2 * R * c.T / v;
      if (c.supp > 0) { c.supp -= dt; c.fire -= 0.15 * dt; } else if (pp > 13000) c.fire += 0.01 * c.fire * (1 - c.fire) * dt; else c.fire -= 0.05 * dt;
      const b = Math.min(c.o2, Math.max(0, c.fire) * 0.5 * clamp(pp / 21300, 0, 1) * dt); c.o2 -= b; c.co2 += b; heat[id] += b * 400e3 / dt;
      for (const e in S.eq) if (EQUIP[e].comp === id && !S.eq[e].failed && rnd(S) < c.fire * dt / 300) fail(S, e);
      c.smoke = Math.min(1, c.smoke + Math.max(0, c.fire) * dt * 40 / v); if (c.fire < 0.01) { c.fire = 0; ev(S, 'fire.out', { comp: id }); } }
    if (on(S, 'ahu.' + id)) { c.smoke -= c.smoke * Math.min(1, dt / 500 * c.filter); c.filter = Math.max(0, c.filter - dt / 2.6e6 * (1 + c.smoke * 400)); } if (c.breach > 0) c.smoke *= Math.max(0, 1 - dt / 60);
    const q = on(S, 'ahu.' + id) && lpf && c.T > L.T ? v * 6 * lpf * (0.3 + 0.7 * c.filter) * clamp((c.T - 294) / 2, 0, 1) * (c.T - L.T) : 0; hx += q;
    c.T += (heat[id] - q - 30 * (c.T - 290)) * dt / (v * 4000);
    const p = moles(c) * R * c.T / v; c.dpdt += ((p - c.p0) / dt - c.dpdt) * (1 - Math.exp(-dt / 3)); c.p0 = p;
    if (id !== 'lock' && c.dpdt < -20 && !M.inhibit) { M.inhibit = true; ev(S, 'depress', { comp: id }); if (S.cpu) for (const d in S.door) if (S.door[d].auto && S.door[d].open) { S.door[d].open = false; ev(S, 'door', { id: d, open: false, auto: true }); } }
    for (const e in S.eq) if (EQUIP[e].comp === id && EQUIP[e].heat === 'air' && S.eq[e].run && c.T > 335 && !e.startsWith('ahu.')) trip(S, e, 'overtemperature');
  }
  return hx;
}

// ---- contacts and weapons ----
const live = (S, id) => S.con.find(c => c.id === id && !c.dead && c.tracked);
function hurt(S, c, d, by) { c.hp -= d; if (c.hp <= 0 && !c.dead) { c.dead = true; ev(S, 'kill', { id: c.id, kind: c.kind, by }); } }
function impact(S, c) {
  c.dead = true; if (c.kind === 'debris' && c.mass < 0.001) return ev(S, 'ping', {});
  const ids = Object.keys(COMPS), tot = ids.reduce((s, i) => s + COMPS[i].vol, 0); let x = rnd(S) * tot, comp = ids[0]; for (const i of ids) { if (x < COMPS[i].vol) { comp = i; break; } x -= COMPS[i].vol; }
  const area = c.warhead ? 0.3 : Math.min(2, 0.008 * c.mass ** (2 / 3)), p = c.warhead ? 0.5 : Math.min(0.5, c.mass * 0.05); S.comp[comp].breach += area; ev(S, 'hit', { comp, area, kind: c.kind });
  for (const e in S.eq) if (EQUIP[e].comp === comp && !S.eq[e].failed && rnd(S) < p) fail(S, e);
  if (rnd(S) < p) ignite(S, comp); if (rnd(S) < 0.2) { const o = [S.sol, S.lt, S.ht][Math.floor(rnd(S) * 3)]; o.health = Math.max(0, o.health - 0.25); }
}
function contacts(S, dt) {
  const n = mean(S), radar = on(S, 'radar') && S.cpu, comms = on(S, 'comms');
  for (const c of S.con) { if (c.st === 'docked') continue; c.q = c.p.slice(); const d = len(c.p), ph = unit(c.p); let a = [0, 0, 0];
    if (c.kind === 'missile') a = capv(add(add(ph, [0, 0, 0], 0).map(v => -v * 1000), c.v, -1), 60);
    else if (c.kind === 'hostile') { a = capv(add(d > c.stand * 1.1 ? ph.map(v => -v * Math.min(300, (d - c.stand) / 30)) : [0, 0, 0], c.v, -1).map(v => v / 2), c.acc); c.cool -= dt; if (d < 60e3 && c.msl > 0 && c.cool <= 0) { c.msl--; c.cool = c.rof; const m = spawn(S, 'missile', { p: c.p.slice(), v: c.v.slice() }); ev(S, 'launch', { id: m.id, from: c.id }); } }
    else if (c.kind === 'interceptor') { const t = S.con.find(x => x.id === c.tgt && !x.dead); if (!t) { c.dead = true; continue; } const rel = add(t.p, c.p, -1), tgo = len(rel) / Math.max(2500, len(add(c.v, t.v, -1))); a = capv(add(unit(add(rel, t.v, tgo)).map(v => v * 2500), c.v, -1), 100); }
    else if (c.kind === 'ship') { if (c.st === 'approach' && d < 600) { c.st = 'hold'; ev(S, 'ship.hold', { id: c.id, name: c.name }); }
      const vd = c.st === 'approach' ? ph.map(v => -v * clamp(d / 200, 2, 100)) : c.st === 'hold' ? ph.map(v => v * (500 - d) / 20) : c.st === 'final' ? ph.map(v => -v * clamp(d / 100, 0.2, 5)) : ph.map(v => v * 20);
      a = capv(add(vd, c.v, -1).map(v => v / 5), 0.5);
      if (c.st === 'final' && d < 95) { c.st = 'docked'; c.v = [0, 0, 0]; ev(S, 'ship.docked', { id: c.id, name: c.name }); continue; } if (c.st === 'depart' && d > 50e3) { c.dead = true; continue; } }
    if (c.kind !== 'ship') { a[0] += 3 * n * n * c.p[0] + 2 * n * c.v[1]; a[1] -= 2 * n * c.v[0]; a[2] -= n * n * c.p[2]; }
    c.v = add(c.v, a, dt); c.p = add(c.p, c.v, dt);
    c.tracked = (radar && len(c.p) < 150e3 * (Math.PI * c.r * c.r) ** 0.25) || (!!c.cat && comms) || (c.kind === 'ship' && comms) || c.kind === 'interceptor';
  }
  for (const c of S.con) { if (c.dead || c.st === 'docked') continue;
    if (c.kind === 'interceptor') { const t = S.con.find(x => x.id === c.tgt && !x.dead); if (t && segd(add(c.q, t.q, -1), add(c.p, t.p, -1)) < 30) { c.dead = true; hurt(S, t, 50, 'interceptor'); } }
    else if (c.kind !== 'ship' ? segd(c.q, c.p) < STN.radius : (c.st !== 'final' && len(c.p) < STN.radius) || (c.st === 'final' && len(c.p) < 95 && len(c.v) > 2)) impact(S, c);
  }
  for (const id in S.pdc) { const g = S.pdc[id], t = g.fire && on(S, id) && S.cpu && !g.hot && g.rounds > 0 && live(S, g.tgt), d = t && len(t.p); g.firing = !!(t && d < WPN.pdcRange);
    if (g.firing) { const k = Math.min(g.rounds, WPN.pdcRate * dt), s = WPN.pdcSigma * d; g.rounds -= k; g.heat += dt; hurt(S, t, k * (1 - Math.exp(-t.r * t.r / (2 * s * s))) * 0.5, id); if (g.heat > 12) g.hot = true; }
    else { g.heat = Math.max(0, g.heat - 0.25 * dt); if (g.heat < 4) g.hot = false; } }
  const Z = S.laser, t = Z.fire && on(S, 'laser') && S.cpu && live(S, Z.tgt); Z.firing = !!t;
  if (t) { const w = Math.max(0.02, 1.22 * WPN.lambda * len(t.p) / WPN.aperture); hurt(S, t, WPN.beam * Math.min(1, t.r * t.r / (w * w)) * dt / WPN.hpJ, 'laser'); }
  if (S.con.some(c => c.dead)) S.con = S.con.filter(c => !c.dead);
}
export function tracks(S) {
  const n = mean(S); return S.con.filter(c => c.tracked).map(c => { const d = len(c.p), vv = dot(c.v, c.v); let tca = vv > 1e-9 ? -dot(c.p, c.v) / vv : 0, miss = tca > 0 ? len(add(c.p, c.v, tca)) : d;
    if (c.kind === 'debris' && tca > 30) { let p = c.p, v = c.v; miss = d; tca = 0; for (let k = 2; k <= 3600; k += 2) { v = [v[0] + (3 * n * n * p[0] + 2 * n * v[1]) * 2, v[1] - 2 * n * v[0] * 2, v[2] - n * n * p[2] * 2]; p = add(p, v, 2); const l = len(p); if (l < miss) { miss = l; tca = k; } } }
    return { id: c.id, kind: c.kind, name: c.name, st: c.st, iff: c.kind === 'ship' ? 'friend' : c.kind === 'hostile' || c.kind === 'missile' ? 'foe' : c.kind === 'interceptor' ? 'own' : 'none', range: d, rate: d ? dot(c.p, c.v) / d : 0, tca, miss, hp: c.hp }; });
}

// ---- alarms: 1 advisory, 2 caution, 3 warning, 4 emergency ----
export const ALARMS = {};
const al = (id, lvl, sys, text, test) => { ALARMS[id] = { lvl, sys, text, test }; };
al('eps.battery', 3, 'eps', 'Battery below 20 percent', S => S.bat.e < 0.2 * BAT.cap); al('eps.shed', 2, 'eps', 'Loads shed: breakers tripped on undervoltage', S => Object.values(S.eq).some(e => e.trip === 'undervoltage'));
for (const b of 'ABE') al('eps.bus' + b, 3, 'eps', 'Bus ' + b + ' dead', S => !S.bus[b].live);
al('rx.scram', 3, 'rx', 'Reactor scrammed', S => S.rx.scram); al('rx.temp', 2, 'rx', 'Core temperature high', S => S.rx.Tc > 1150); al('rx.pump', 2, 'rx', 'Primary coolant pump not running', S => on(S, 'rx.pumpA') + on(S, 'rx.pumpB') < 2); al('rx.damage', 4, 'rx', 'Core damage', S => S.rx.health < 1);
al('tcs.pump', 2, 'tcs', 'Coolant loop pump not running', S => on(S, 'lt.pumpA') + on(S, 'lt.pumpB') < 2); al('tcs.hot', 2, 'tcs', 'Coolant loop warm', S => S.lt.T > 300); al('tcs.vhot', 3, 'tcs', 'Coolant loop hot: equipment will trip', S => S.lt.T > 315);
al('eclss.n2', 2, 'eclss', 'Nitrogen below 10 percent', S => S.atm.n2 < 80); al('eclss.o2', 2, 'eclss', 'Reserve oxygen below 10 percent', S => S.atm.o2 < 30); al('eclss.h2o', 2, 'eclss', 'Water below 10 percent', S => S.atm.h2o < 200); al('eclss.inhibit', 2, 'eclss', 'Gas make-up inhibited after rapid depressurisation', S => S.atm.inhibit);
for (const c in COMPS) { const n = COMPS[c].name + ': ';
  al('fire.' + c, 4, 'eclss', n + 'fire', S => S.comp[c].fire > 0); al('rdp.' + c, 4, 'str', n + 'rapid depressurisation', S => c !== 'lock' && S.comp[c].dpdt < -5);
  al('plow.' + c, 2, 'eclss', n + 'pressure low', S => c !== 'lock' && air(S, c).P < 95e3); al('pvlow.' + c, 4, 'eclss', n + 'pressure below 70 kPa', S => c !== 'lock' && air(S, c).P < 70e3);
  al('o2.' + c, 3, 'eclss', n + 'oxygen low', S => c !== 'lock' && air(S, c).o2 < 19e3); al('co2.' + c, 2, 'eclss', n + 'carbon dioxide high', S => air(S, c).co2 > 700); al('co2v.' + c, 3, 'eclss', n + 'carbon dioxide very high', S => air(S, c).co2 > 1500);
  al('temp.' + c, 2, 'tcs', n + 'temperature high', S => S.comp[c].T > 308); al('smoke.' + c, 3, 'eclss', n + 'smoke', S => S.comp[c].smoke > 0.25); al('filt.' + c, 2, 'tcs', n + 'air filter clogged', S => S.comp[c].filter < 0.3); }
al('gnc.alt', 2, 'gnc', 'Altitude below 350 km', S => len(S.orb.r) - RE < 350e3); al('gnc.decay', 4, 'gnc', 'Altitude below 250 km', S => len(S.orb.r) - RE < 250e3);
al('crew.down', 4, 'eclss', 'Crew member down', S => Object.values(S.crew).some(k => k.down)); al('crew.hurt', 3, 'eclss', 'Crew member in danger', S => Object.values(S.crew).some(k => k.hp < 0.7 && !k.down));
al('cdh.cpu', 4, 'cdh', 'No computer running: all automatic functions stopped', S => !S.cpu); al('cdh.main', 2, 'cdh', 'Main computer down', S => !on(S, 'cpu.main'));
al('def.conj', 3, 'def', 'Collision course', (S, T) => T.some(t => t.iff === 'none' && t.tca > 0 && t.tca < 900 && t.miss < 1000)); al('def.hostile', 3, 'def', 'Hostile contact', (S, T) => T.some(t => t.kind === 'hostile')); al('def.missile', 4, 'def', 'Missile inbound', (S, T) => T.some(t => t.kind === 'missile'));
function alarms(S) { const T = S.con.length ? tracks(S) : []; for (const id in ALARMS) { const a = ALARMS[id].test(S, T); if (a && !S.alarm[id]) { S.alarm[id] = { t: S.t, ack: false }; ev(S, 'alarm', { id, lvl: ALARMS[id].lvl }); } else if (!a && S.alarm[id]) { delete S.alarm[id]; ev(S, 'clear', { id }); } } }

// ---- one step ----
function tick(S, dt) {
  orbit(S, dt); power(S, dt);
  const heat = {}; let loop = 0; for (const c in COMPS) heat[c] = 0;
  for (const id in S.eq) { const e = S.eq[id], E = EQUIP[id]; if (!e.run) continue; if (E.heat === 'air') heat[E.comp] += e.w; else if (E.heat === 'loop') loop += id === 'laser' && S.laser.firing ? e.w - WPN.beam : e.w; }
  loop += atmosphere(S, dt, heat); coolant(S, dt, loop); reactor(S, dt); contacts(S, dt);
  if (S.wear) for (const id in S.eq) if (!S.eq[id].failed && rnd(S) < dt / 1.44e7) fail(S, id);
  for (const id in S.rep) if ((S.rep[id] -= dt) <= 0) { delete S.rep[id]; const x = special(S, id); if (x) { x.health = 1; if (x === S.rx) x.hurt = false; } else { S.eq[id].failed = false; } ev(S, 'repaired', { id }); }
  S.t += dt; alarms(S);
}
export function step(S, dt) { while (dt > 1e-9) { const h = Math.min(1, dt); tick(S, h); dt -= h; } return S; }
const special = (S, id) => ({ solar: S.sol, 'rad.lt': S.lt, 'rad.ht': S.ht, battery: S.bat, reactor: S.rx })[id];

// ---- commands: the only way the crew changes the station; each returns nothing, or why not ----
export const CMDS = {};
const c = (id, sys, args, doc, run) => { CMDS[id] = { sys, args, doc, run }; };
const E = (S, id) => S.eq[id] ? null : 'no such equipment', num = x => typeof x === 'number' && isFinite(x), flag = x => x === true || x === 1 || x === '1' || x === 'on';
c('eq.on', 'eps', 'id', 'Switch a piece of equipment on.', (S, id) => E(S, id) || void (S.eq[id].on = true));
c('eq.off', 'eps', 'id', 'Switch a piece of equipment off.', (S, id) => E(S, id) || void (S.eq[id].on = false));
c('brk.close', 'eps', 'id', 'Close (reset) a breaker.', (S, id) => E(S, id) || void (S.eq[id].brk = true, S.eq[id].trip = null));
c('brk.open', 'eps', 'id', 'Open a breaker.', (S, id) => E(S, id) || void (S.eq[id].brk = false));
c('tie.set', 'eps', 'AB|AE|BE on|off', 'Close or open a bus tie.', (S, t, v) => t in S.tie ? void (S.tie[t] = flag(v)) : 'no such tie');
c('rx.rods', 'rx', '0..1', 'Set the control rods by hand; takes the reactor out of automatic.', (S, x) => !num(x) ? 'a number from 0 to 1' : S.rx.scram ? 'reactor is scrammed' : void (S.rx.auto = false, S.rx.rods = clamp(x, 0, 1)));
c('rx.auto', 'rx', 'on|off', 'Let the computer follow the load with the rods.', (S, v) => void (S.rx.auto = flag(v)));
c('rx.scram', 'rx', '', 'Drop the rods now.', S => { if (!S.rx.scram) { S.rx.scram = true; ev(S, 'rx.scram', { why: 'manual' }); } });
c('rx.reset', 'rx', '', 'Clear a scram once the core is below 1100 K.', S => S.rx.health <= 0 ? 'reactor is damaged' : S.rx.Tc > 1100 ? 'core too hot' : void (S.rx.scram = false));
c('rx.gen', 'rx', 'on|off', 'Connect or disconnect the power converter from bus A.', (S, v) => void (S.rx.gen = flag(v)));
c('rad.set', 'tcs', 'lt|ht 0..1', 'Deploy a radiator by a fraction.', (S, w, x) => !num(x) ? 'a number from 0 to 1' : w === 'lt' ? void (S.lt.rad = clamp(x, 0, 1)) : w === 'ht' ? void (S.ht.rad = clamp(x, 0, 1)) : 'lt or ht');
c('door.open', 'str', 'id [force]', 'Open a door. Refused across more than 5 kPa unless forced.', (S, id, force) => { const D = DOORS[id]; if (!D) return 'no such door'; const pa = air(S, D.a).P, pb = D.b === 'space' ? 0 : air(S, D.b).P; if (Math.abs(pa - pb) > 5000 && !flag(force)) return 'pressure difference ' + Math.round(Math.abs(pa - pb) / 1000) + ' kPa'; S.door[id].open = true; ev(S, 'door', { id, open: true }); });
c('door.close', 'str', 'id', 'Close a door.', (S, id) => DOORS[id] ? void (S.door[id].open = false, ev(S, 'door', { id, open: false })) : 'no such door');
c('door.auto', 'str', 'id on|off', 'Let a door close itself on a rapid depressurisation.', (S, id, v) => DOORS[id] ? void (S.door[id].auto = flag(v)) : 'no such door');
c('atm.auto', 'eclss', 'on|off', 'Automatic oxygen and nitrogen control.', (S, v) => void (S.atm.auto = flag(v)));
c('atm.reset', 'eclss', '', 'Allow gas make-up again after a rapid depressurisation.', S => void (S.atm.inhibit = false));
c('atm.o2valve', 'eclss', 'on|off', 'Open the reserve oxygen valve by hand.', (S, v) => void (S.atm.o2valve = flag(v)));
c('atm.oga', 'eclss', 'mol/s', 'Set the oxygen generator by hand (automatic control off).', (S, x) => !num(x) ? 'a rate' : S.atm.auto ? 'automatic control is on' : void (S.atm.oga = clamp(x, 0, 0.01)));
c('lock.depress', 'str', '', 'Pump the airlock down into the docking bay.', S => S.door['dock-lock'].open || S.door['lock-space'].open ? 'close both airlock doors' : void (S.alk.mode = 'depress'));
c('lock.repress', 'str', '', 'Let docking bay air into the airlock.', S => S.door['lock-space'].open ? 'close the outer hatch' : void (S.alk.mode = 'repress'));
c('lock.stop', 'str', '', 'Stop the airlock cycle.', S => void (S.alk.mode = 'idle'));
c('fire.suppress', 'eclss', 'compartment', 'Discharge a suppression bottle.', (S, id) => { const x = S.comp[id]; if (!x) return 'no such compartment'; if (!x.bottles) return 'no bottles left'; x.bottles--; x.supp = 30; ev(S, 'suppress', { comp: id }); });
c('filter.clean', 'tcs', 'compartment', 'Clean a compartment\'s air handler filter.', (S, id) => S.comp[id] ? void (S.comp[id].filter = 1, ev(S, 'filter', { comp: id })) : 'no such compartment');
c('patch', 'str', 'compartment', 'Seal a compartment\'s hull breach.', (S, id) => S.comp[id] ? void (S.comp[id].breach = 0, ev(S, 'patched', { comp: id })) : 'no such compartment');
c('repair', 'str', 'id [hand]', 'Start a repair: five minutes sent from a console, one minute by someone at the machine.', (S, id, by) => S.eq[id] || special(S, id) ? void (S.rep[id] = Math.min(S.rep[id] || 1e9, by === 'hand' ? 60 : 300)) : 'nothing by that name');
c('burn', 'gnc', 'm/s', 'Change speed along the orbit: positive raises it.', (S, x) => !num(x) || Math.abs(x) > 50 ? 'a speed change up to 50 m/s' : S.prop.kg <= 0 ? 'no propellant' : void (S.prop.dv = x, ev(S, 'burn', { dv: x })));
c('pdc.target', 'def', 'pdc1|pdc2 track', 'Point a cannon at a track.', (S, g, t) => !S.pdc[g] ? 'no such cannon' : !live(S, t) ? 'no such track' : void (S.pdc[g].tgt = t));
c('pdc.fire', 'def', 'pdc1|pdc2 on|off', 'Fire a cannon while its target is inside 5 km.', (S, g, v) => S.pdc[g] ? void (S.pdc[g].fire = flag(v)) : 'no such cannon');
c('laser.target', 'def', 'track', 'Point the laser at a track.', (S, t) => live(S, t) ? void (S.laser.tgt = t) : 'no such track');
c('laser.fire', 'def', 'on|off', 'Fire the laser: 300 kW from the bus, 200 kW into the coolant loop.', (S, v) => void (S.laser.fire = flag(v)));
c('icp.launch', 'def', 'track', 'Launch an interceptor.', (S, t) => !live(S, t) ? 'no such track' : S.icp.n <= 0 ? 'none left' : void (S.icp.n--, spawn(S, 'interceptor', { tgt: t, p: [0, 0, STN.radius] }), ev(S, 'icp', { tgt: t })));
c('dock.clear', 'sen', 'track', 'Clear a holding ship to dock.', (S, t) => { const x = S.con.find(k => k.id === t && k.kind === 'ship'); return !x ? 'no such ship' : x.st !== 'hold' ? 'not holding' : void (x.st = 'final'); });
c('dock.release', 'sen', 'track', 'Release a docked ship.', (S, t) => { const x = S.con.find(k => k.id === t && k.st === 'docked'); return x ? void (x.st = 'depart', x.p = [0, 0, 100]) : 'not docked'; });
c('alarm.ack', 'cdh', 'id', 'Acknowledge an alarm.', (S, id) => S.alarm[id] ? void (S.alarm[id].ack = true) : 'not active');
export function cmd(S, id, ...a) { const k = Object.hasOwn(CMDS, id) ? CMDS[id] : null; if (!k) return { ok: false, err: 'unknown command' }; const err = k.run(S, ...a); if (err) return { ok: false, err }; ev(S, 'cmd', { id, a }); return { ok: true }; }

// ---- telemetry: every reading a panel or the manual can show ----
export const TLM = {};
const t = (id, sys, name, unit, get, lo, hi) => { TLM[id] = { sys, name, unit, get, lo, hi }; };
t('time', 'cdh', 'Mission time', 's', S => S.t); t('cpu', 'cdh', 'Computer running', '', S => +S.cpu);
for (const b of 'ABE') t('bus.' + b, 'eps', 'Bus ' + b + ' load', 'W', S => S.bus[b].load);
t('eps.load', 'eps', 'Total load', 'W', S => S.bus.A.load + S.bus.B.load + S.bus.E.load); t('sol.p', 'eps', 'Solar power', 'W', S => S.sol.p); t('sol.sun', 'eps', 'In sunlight', '', S => +S.orb.sun);
t('bat.soc', 'eps', 'Battery charge', '%', S => 100 * S.bat.e / BAT.cap, 20); t('bat.p', 'eps', 'Battery power (charging positive)', 'W', S => S.bat.p);
t('rx.rods', 'rx', 'Control rods', '', S => S.rx.rods); t('rx.pf', 'rx', 'Fission power', 'W', S => S.rx.Pf + S.rx.Pd, null, 1.3e6); t('rx.tc', 'rx', 'Core temperature', 'K', S => S.rx.Tc, null, 1150);
t('rx.pe', 'rx', 'Electrical power available', 'W', S => S.rx.pe); t('rx.used', 'rx', 'Electrical power delivered', 'W', S => S.rx.used); t('rx.eta', 'rx', 'Conversion efficiency', '', S => S.rx.eta); t('rx.health', 'rx', 'Core health', '', S => S.rx.health, 1);
t('ht.t', 'tcs', 'Reactor loop temperature', 'K', S => S.ht.T, null, 650); t('ht.q', 'tcs', 'Reactor radiator rejection', 'W', S => S.ht.q);
t('lt.t', 'tcs', 'Coolant loop temperature', 'K', S => S.lt.T, 274, 300); t('lt.q', 'tcs', 'Radiator rejection', 'W', S => S.lt.q);
t('atm.n2', 'eclss', 'Nitrogen tank', 'kg', S => S.atm.n2, 80); t('atm.o2', 'eclss', 'Reserve oxygen tank', 'kg', S => S.atm.o2, 30); t('atm.h2o', 'eclss', 'Water tank', 'kg', S => S.atm.h2o, 200); t('atm.oga', 'eclss', 'Oxygen generation', 'mol/s', S => S.atm.oga);
for (const k in COMPS) { const n = COMPS[k].name + ' ';
  t('p.' + k, 'eclss', n + 'pressure', 'Pa', S => air(S, k).P, 95e3, 104e3); t('o2.' + k, 'eclss', n + 'oxygen', 'Pa', S => air(S, k).o2, 19e3, 24e3); t('co2.' + k, 'eclss', n + 'carbon dioxide', 'Pa', S => air(S, k).co2, null, 700);
  t('t.' + k, 'tcs', n + 'temperature', 'K', S => S.comp[k].T, 288, 308); t('fire.' + k, 'eclss', n + 'fire', '', S => S.comp[k].fire, null, 0); t('smoke.' + k, 'eclss', n + 'smoke', '', S => S.comp[k].smoke, null, 0.25); t('filt.' + k, 'tcs', n + 'air filter', '', S => S.comp[k].filter, 0.3); t('breach.' + k, 'str', n + 'hull breach', 'm2', S => S.comp[k].breach, null, 0); }
for (const d in DOORS) t('door.' + d, 'str', 'Door ' + d + ' open', '', S => +S.door[d].open);
for (const e in EQUIP) { t('w.' + e, EQUIP[e].sys, EQUIP[e].name + ' draw', 'W', S => S.eq[e].w); t('st.' + e, EQUIP[e].sys, EQUIP[e].name + ' state', '', S => S.eq[e].failed ? 'failed' : S.eq[e].trip ? 'tripped' : S.eq[e].run ? 'running' : !S.eq[e].on ? 'off' : !S.eq[e].brk ? 'open' : 'no power'); }
for (const k of ['alt', 'speed', 'apo', 'peri', 'period', 'inc', 'lat', 'lon']) t('orb.' + k, 'gnc', 'Orbit ' + k, k === 'speed' ? 'm/s' : k === 'period' ? 's' : k === 'inc' || k === 'lat' || k === 'lon' ? 'deg' : 'm', S => elements(S)[k], k === 'alt' ? 350e3 : undefined);
t('prop.kg', 'gnc', 'Propellant', 'kg', S => S.prop.kg, 4000); t('prop.dv', 'gnc', 'Burn remaining', 'm/s', S => S.prop.dv);
t('crew.n', 'eclss', 'Crew aboard', '', S => Object.keys(S.crew).length); t('crew.down', 'eclss', 'Crew down', '', S => Object.values(S.crew).filter(k => k.down).length, null, 0);
t('def.tracks', 'sen', 'Tracks held', '', S => S.con.filter(x => x.tracked).length); t('icp.n', 'def', 'Interceptors', '', S => S.icp.n, 2);
for (const g of ['pdc1', 'pdc2']) { t(g + '.rounds', 'def', EQUIP[g].name + ' rounds', '', S => S.pdc[g].rounds, 300); t(g + '.heat', 'def', EQUIP[g].name + ' barrel heat', '', S => S.pdc[g].heat, null, 12); }
export const read = (S, id) => TLM[id] ? TLM[id].get(S) : undefined;

// ---- procedures: the manual's checklists; a step with a test ticks itself when the station shows it done ----
export const PROCS = {};
const pr = (id, sys, title, alarms, steps) => { PROCS[id] = { sys, title, alarms, steps: steps.map(s => typeof s === 'string' ? { text: s } : { text: s[0], done: s[1] }) }; };
const holed = S => Object.keys(S.comp).filter(k => S.comp[k].breach > 0), burning = S => Object.keys(S.comp).filter(k => S.comp[k].fire > 0), shut = (S, k) => Object.keys(DOORS).every(d => (DOORS[d].a !== k && DOORS[d].b !== k) || !S.door[d].open);
const both = (S, a, b) => on(S, a) + on(S, b) === 2, noTrip = S => !Object.values(S.eq).some(e => e.trip);
pr('depress', 'str', 'RAPID DEPRESSURISATION', ['rdp.', 'pvlow.', 'plow.', 'eclss.inhibit'], ['Everyone out of the compartment that is losing pressure.', ['Its doors are closed (they close themselves if a computer is running).', S => holed(S).every(k => shut(S, k))], 'LIFE SUPPORT: find the compartment whose pressure is falling.',
  ['PATCH the breach.', S => !holed(S).length], ['Open its door (it must be forced against the pressure) and let the station refill it.', S => Object.keys(COMPS).every(k => k === 'lock' || air(S, k).P > 85e3)], ['MAKE-UP: RESET, so nitrogen and oxygen flow again.', S => !S.atm.inhibit], ['Pressure back above 95 kPa everywhere.', S => Object.keys(COMPS).every(k => k === 'lock' || air(S, k).P > 95e3)], 'Check the nitrogen tank: a large breach costs hundreds of kilograms.']);
pr('fire', 'eclss', 'FIRE', ['fire.', 'smoke.'], ['Everyone out of the burning compartment.', ['Close its door: starve it and keep the smoke in.', S => burning(S).every(k => shut(S, k))], ['SUPPRESS. Two bottles to a compartment.', S => !burning(S).length], 'No bottles left: with the door shut it burns its oxygen and dies, or vent the compartment to space.',
  ['Repair what the fire took.', S => !Object.values(S.eq).some(e => e.failed)], 'Open the door when the fire is out; watch carbon dioxide while the scrubbers clear it.', ['Smoke cleared: the air handler filters it out in some minutes, faster with a clean filter.', S => Object.values(S.comp).every(k => k.smoke < 0.25)]]);
pr('scram', 'rx', 'REACTOR SCRAM', ['rx.'], [['Both primary coolant pumps running. Repair or reset one that is not.', S => both(S, 'rx.pumpA', 'rx.pumpB')], ['Core below 1100 K.', S => S.rx.Tc < 1100], ['RESET the scram.', S => !S.rx.scram], ['AUTO on, so the rods follow the load.', S => S.rx.auto], 'The battery is carrying the station meanwhile: at 20 percent it starts shedding loads.', ['Reset any tripped breakers.', noTrip]]);
pr('power', 'eps', 'LOADS SHED OR BUS DEAD', ['eps.'], ['Find what failed: reactor scrammed, in eclipse with no reactor, a bus tie open.', ['All three bus ties closed.', S => S.tie.AB && S.tie.AE && S.tie.BE], ['Reactor delivering.', S => S.rx.pe > 50e3], 'Switch off what you can spare: galley, workshop, docking gear, weapons.', ['RESET ALL BREAKERS once there is power to carry them.', noTrip], ['Battery charging.', S => S.bat.p >= 0]]);
pr('coolant', 'tcs', 'COOLANT LOOP', ['tcs.', 'temp.'], [['Both coolant loop pumps running. Repair or reset one that is not.', S => both(S, 'lt.pumpA', 'lt.pumpB')], ['Radiators fully out.', S => S.lt.rad >= 1], 'Cut heat: cease the laser, radar off, galley and workshop off.', ['Loop below 300 K.', S => S.lt.T < 300], ['Reset equipment that tripped on temperature.', noTrip]]);
pr('co2', 'eclss', 'CARBON DIOXIDE HIGH', ['co2.', 'co2v.', 'o2.'], [['Both scrubbers running.', S => both(S, 'cdraA', 'cdraB')], ['Oxygen generator running.', S => !!on(S, 'oga')], ['Doors open between the affected compartment and the spine: air only reaches it through open doors.', S => Object.keys(DOORS).every(d => DOORS[d].shut || S.door[d].open)], ['Its air handler running.', S => Object.keys(COMPS).every(k => on(S, 'ahu.' + k))], 'It clears slowly: hours, not minutes. Move people out meanwhile.']);
pr('conj', 'def', 'COLLISION COURSE', ['def.conj'], ['SENSORS: select the track. TCA is seconds to closest approach, MISS the distance.', ['Burn +0.5 m/s as early as you can: a small burn early moves the station more than a large one late.', S => S.prop.dv !== 0 || !tracks(S).some(t => t.iff === 'none' && t.tca > 0 && t.miss < 1000)], ['Miss distance above 1000 m.', S => !tracks(S).some(t => t.iff === 'none' && t.tca > 0 && t.miss < 1000)], 'Small and late: the laser can burn down what the radar can see.']);
pr('attack', 'def', 'HOSTILE CONTACT', ['def.hostile', 'def.missile'], [['Radar on.', S => !!on(S, 'radar')], ['Laser and both cannons powered.', S => on(S, 'laser') + on(S, 'pdc1') + on(S, 'pdc2') === 3], 'Missiles first, nearest first: SENSORS to select, TACTICAL to engage.', 'Laser at any range it is tracked; cannons only fire inside 5 km; an interceptor for what gets through.', 'Watch the coolant loop and the battery: the laser puts 200 kW of heat into one and takes 300 kW from the other.', ['No hostile tracks.', S => !tracks(S).some(t => t.iff === 'foe')]]);
pr('cpu', 'cdh', 'NO COMPUTER', ['cdh.'], [['POWER, breakers: switch on the backup computer, or repair the main one.', S => S.cpu], 'Until then nothing is automatic: no door closes on a breach, the rods do not follow the load, the air is not controlled.']);
pr('crew', 'eclss', 'CREW MEMBER DOWN', ['crew.'], ['LIFE SUPPORT: find the compartment that is not survivable.', ['Make it survivable: pressure, oxygen, no fire.', S => Object.values(S.crew).every(k => !hazard(S, k.comp))], ['Everyone on their feet.', S => !Object.values(S.crew).some(k => k.down)]]);
pr('dock', 'sen', 'DOCKING A SHIP', [], ['A ship comes in and holds at 500 m.', 'SENSORS: select it. Check nothing else is closing.', ['CLEAR TO DOCK.', S => S.con.some(c => c.kind === 'ship' && (c.st === 'final' || c.st === 'docked'))], ['Docked.', S => S.con.some(c => c.st === 'docked')], 'RELEASE when its business is done.']);
pr('lock', 'str', 'AIRLOCK CYCLE', [], [['Both airlock doors closed.', S => !S.door['dock-lock'].open && !S.door['lock-space'].open], ['DEPRESS: the pump saves the air into the docking bay.', S => air(S, 'lock').P < 2500], ['OUTER HATCH open.', S => S.door['lock-space'].open], 'To come back: OUTER HATCH shut, REPRESS, then INNER DOOR.']);
pr('orbit', 'gnc', 'ORBIT DECAYING', ['gnc.'], [['Thruster valves powered.', S => !!on(S, 'rcs')], 'Burn +1.0 m/s, and again: each raises the orbit about 1.8 km and costs about 680 kg of propellant.', ['Altitude above 350 km.', S => len(S.orb.r) - RE > 350e3], 'Below 250 km the infalling gas thickens fast and the station cannot climb back out.']);
export function procFor(S) { let best = null, lvl = 0; for (const a in S.alarm) { const L = ALARMS[a].lvl + (S.alarm[a].ack ? 0 : 0.5); if (L <= lvl) continue; const p = Object.keys(PROCS).find(k => PROCS[k].alarms.some(x => a.startsWith(x))); if (p) { best = p; lvl = L; } } return best; }
