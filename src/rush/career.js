// SODIUM RUSH's career, with no screen: the events in their tiers, who you race, what you own and have won (kept in the browser)
import { CARS, CLASSES, UPGRADES, upCost } from './cars.js';

// id, tier (the class of the cars against you), road, mode, laps, cars against you, purse; gold: a drift's points for gold
const EVENTS = [
  { id: 'd1', cls: 'D', track: 'loop', mode: 'circuit', laps: 2, field: 4, purse: 1500, name: 'FIRST SHIFT' },
  { id: 'd2', cls: 'D', track: 'oval', mode: 'circuit', laps: 3, field: 5, purse: 1800, name: 'ROUND THE CANNERY' },
  { id: 'd3', cls: 'D', track: 'grid', mode: 'time', laps: 1, purse: 1500, name: 'TALLOW GRID ALONE' },
  { id: 'd4', cls: 'D', track: 'oval', mode: 'knockout', field: 4, purse: 2600, name: 'LAST ONE HOME' },
  { id: 'd5', cls: 'D', track: 'harbour', mode: 'circuit', laps: 1, field: 5, purse: 3200, name: 'SALTGATE NIGHT' },
  { id: 'c1', cls: 'C', track: 'grid', mode: 'circuit', laps: 2, field: 5, purse: 4200, name: 'ROW HOUSES' },
  { id: 'c2', cls: 'C', track: 'loop', mode: 'drift', laps: 2, purse: 3800, gold: 6000, name: 'WET PAINT' },
  { id: 'c3', cls: 'C', track: 'climb', mode: 'circuit', laps: 1, field: 5, purse: 4600, name: 'UP TO THE MAST' },
  { id: 'c4', cls: 'C', track: 'harbour', mode: 'pursuit', laps: 1, cops: 2, purse: 5200, name: 'WARD 41' },
  { id: 'c5', cls: 'C', track: 'night', mode: 'circuit', laps: 1, field: 5, purse: 6200, name: 'ALL OF HALDEN' },
  { id: 'b1', cls: 'B', track: 'harbour', mode: 'circuit', laps: 2, field: 5, purse: 8500, name: 'QUAY RUNNERS' },
  { id: 'b2', cls: 'B', track: 'grid', mode: 'knockout', field: 5, purse: 9500, name: 'NO ROOM' },
  { id: 'b3', cls: 'B', track: 'climb', mode: 'time', laps: 1, purse: 8000, name: 'THE HILL ALONE' },
  { id: 'b4', cls: 'B', track: 'oval', mode: 'circuit', laps: 5, field: 5, traffic: 9, purse: 11000, name: 'SHIFT CHANGE' },
  { id: 'b5', cls: 'B', track: 'night', mode: 'circuit', laps: 1, field: 5, purse: 14000, name: 'SIX WARDS' },
  { id: 'a1', cls: 'A', track: 'loop', mode: 'circuit', laps: 4, field: 5, purse: 17000, name: 'LANTERN CUP' },
  { id: 'a2', cls: 'A', track: 'harbour', mode: 'drift', laps: 1, purse: 15000, gold: 9000, name: 'STANDING WATER' },
  { id: 'a3', cls: 'A', track: 'night', mode: 'pursuit', laps: 1, cops: 3, purse: 21000, name: 'ALL UNITS' },
  { id: 'a4', cls: 'A', track: 'climb', mode: 'circuit', laps: 2, field: 5, purse: 19000, name: 'LAMPS BELOW' },
  { id: 'a5', cls: 'A', track: 'oval', mode: 'knockout', field: 5, purse: 26000, name: 'THIN AIR' },
  { id: 's1', cls: 'S', track: 'harbour', mode: 'circuit', laps: 3, field: 5, purse: 34000, name: 'BRACKWATER' },
  { id: 's2', cls: 'S', track: 'loop', mode: 'time', laps: 2, purse: 30000, name: 'THE RECORD' },
  { id: 's3', cls: 'S', track: 'night', mode: 'circuit', laps: 2, field: 5, purse: 60000, name: 'THE LONG NIGHT' },
];
const TIERS = { D: 'COURIER CLASS', C: 'TALLOW IRON', B: 'WET WEATHER', A: 'OUTER BELT', S: 'THE LONG NIGHT' }, NEED = 3;   // medals in a tier that open the next
const SKILL = { D: 0.88, C: 0.91, B: 0.935, A: 0.955, S: 0.975 };
const DRIVERS = ['M. OKAFOR', 'T. HALE', 'R. VOSS', 'I. PRZYBYL', 'S. NAKADA', 'J. ARBOUR', 'D. KESTLE', 'A. MARCHETTI', 'L. DUVEEN', 'C. HOLLIS', 'P. ANSTRUTHER', 'N. BRANDT'];
const KEY = 'sodium-rush-1';

class Career {
  constructor(store) { this.store = store === undefined ? (typeof localStorage !== 'undefined' ? localStorage : null) : store;
    this.s = { cash: 0, car: 'pip', owned: { pip: { up: {} }, dray: { up: {} } }, medals: {}, best: {}, opts: {} };
    try { const v = this.store && JSON.parse(this.store.getItem(KEY) || 'null'); if (v && v.owned && v.owned[v.car]) this.s = Object.assign(this.s, v); } catch (e) { /* a private window */ } }
  save() { try { if (this.store) this.store.setItem(KEY, JSON.stringify(this.s)); } catch (e) { /* a private window */ } }
  car(id = this.s.car) { return CARS.find(c => c.id === id); }
  owns(id) { return !!this.s.owned[id]; }
  medalsIn(cls) { return EVENTS.filter(e => e.cls === cls && this.s.medals[e.id]).length; }
  open(cls) { const i = CLASSES.indexOf(cls); return i <= 0 || this.medalsIn(CLASSES[i - 1]) >= NEED; }
  buy(id) { const c = this.car(id); if (!c || c.price < 0 || this.owns(id) || this.s.cash < c.price) return false; this.s.cash -= c.price; this.s.owned[id] = { up: {} }; this.s.car = id; this.save(); return true; }
  pick(id) { if (!this.owns(id)) return false; this.s.car = id; this.save(); return true; }
  upgrade(k) { const o = this.s.owned[this.s.car], lvl = o.up[k] | 0, c = this.car(); if (!UPGRADES[k] || lvl >= 3) return false; const cost = upCost(c, k, lvl); if (this.s.cash < cost) return false; this.s.cash -= cost; o.up[k] = lvl + 1; this.save(); return true; }
  // the cars against you in an event: of its class (and the one below, to fill), each with a driver
  field(ev) { const cls = ev.cls, pool = CARS.filter(c => c.cls === cls && c.price >= 0), low = CARS.filter(c => c.cls === CLASSES[CLASSES.indexOf(cls) - 1] && c.price >= 0), out = [], n = ev.field || 0;
    for (let i = 0; i < n; i++) { const c = i < pool.length * 2 ? pool[i % pool.length] : low[i % Math.max(1, low.length)] || pool[0]; out.push({ car: c.id, ai: true, skill: (SKILL[cls] || 0.9) + (i - n / 2) * 0.008, name: DRIVERS[(i * 5 + ev.id.charCodeAt(1) * 3) % DRIVERS.length], up: cls === 'S' ? { engine: 2, tyres: 2 } : cls === 'A' ? { engine: 1, tyres: 1 } : {} }); }
    return out; }
  // what an event's result is worth: the medal kept if better, the purse paid once in full and a tenth after
  bank(ev, res) { const had = this.s.medals[ev.id] | 0, first = res.medal > had, cash = first ? res.cash : Math.round(res.cash * 0.1 / 50) * 50; if (first) this.s.medals[ev.id] = res.medal;
    if (res.time && res.medal && (!this.s.best[ev.id] || res.time < this.s.best[ev.id])) this.s.best[ev.id] = res.time; this.s.cash += cash; this.save(); return { cash, first }; }
}
export { EVENTS, TIERS, NEED, Career, SKILL, DRIVERS };
