// SODIUM RUSH's cars: SODIUM LOOP's three, and ten more drawn by its own car builder from the same three bodies (longer, lower, wider), each with a class, a price and how it goes
const CLASSES = ['D', 'C', 'B', 'A', 'S'];
// id, the body it is cut from, class, price, top (km/h), pull (m/s²), grip (m/s²), brake, steer, heft (1-5: how little a knock costs it)
const CARS = [
  { id: 'pip', base: 'pip', cls: 'D', price: 0, top: 150, accel: 7.2, grip: 11.5, brake: 14, steer: 1.18, heft: 1 },
  { id: 'dray', base: 'dray', cls: 'D', price: 0, top: 156, accel: 6.6, grip: 10, brake: 11.5, steer: 0.9, heft: 5 },
  { id: 'wren', base: 'pip', cls: 'D', price: 4000, top: 162, accel: 7.8, grip: 11.8, brake: 14, steer: 1.2, heft: 1,
    d: { name: 'Wren 1100', kind: 'Short-tail runabout', plate: 'HL 110', blurb: 'A Pip cut shorter and lower, with the back seat left at the depot.', length: 3.2, beam: 1.62, h: 0.95, roof: 0.94, paints: ['#b5452f', '#e8dfc8', '#31506b'], lamps: { head: 'round', tail: 'square' }, spokes: 5 } },
  { id: 'heron', base: 'heron', cls: 'C', price: 9000, top: 186, accel: 8.6, grip: 11.2, brake: 13, steer: 1, heft: 2 },
  { id: 'piprs', base: 'pip', cls: 'C', price: 12000, top: 180, accel: 9.2, grip: 13, brake: 15.5, steer: 1.2, heft: 2,
    d: { name: 'Pip 2 RS', kind: 'Hot hatch', plate: 'HL 222', blurb: 'Wide arches and a stiff floor. Turns in before you have finished thinking it.', length: 3.5, beam: 1.76, h: 0.94, roof: 0.93, low: 0.86, tyre: 1.2, rim: 0.7, paints: ['#d8a53a', '#1d2326', '#c4332c'], lamps: { head: 'round', tail: 'tall' }, spokes: 6 } },
  { id: 'drover', base: 'dray', cls: 'C', price: 14000, top: 196, accel: 9.4, grip: 10.8, brake: 12.5, steer: 0.92, heft: 5,
    d: { name: 'Drover V8', kind: 'Street pickup', plate: 'HL 808', blurb: 'A Dray dropped on its springs with the big engine in. Nothing moves it off line.', length: 5.05, beam: 2.02, h: 0.9, roof: 0.9, low: 0.8, tyre: 1.15, rim: 0.62, paints: ['#1b1d1f', '#8f2a22', '#c9c2b4'], lamps: { head: 'twin', tail: 'square' }, spokes: 5 } },
  { id: 'lodestar', base: 'heron', cls: 'B', price: 24000, top: 212, accel: 9.8, grip: 12, brake: 14, steer: 0.96, heft: 4,
    d: { name: 'Lodestar 8', kind: 'Fast saloon', plate: 'HL 480', blurb: 'Four doors, a long boot and the mayor\'s engine. Heavy, and quicker than it looks.', length: 4.95, beam: 1.9, h: 1.06, roof: 1.1, paints: ['#20303a', '#8d8f8c', '#5a1f1c'], lamps: { head: 'rect', tail: 'split' }, spokes: 6, cabin: { back: -1.2, topBack: -0.82, topFront: 0.1, front: 0.7 } } },
  { id: 'heron-s', base: 'heron', cls: 'B', price: 27000, top: 218, accel: 10.4, grip: 12.8, brake: 15, steer: 1.02, heft: 2,
    d: { name: 'Heron 340 S', kind: 'Sport coupe', plate: 'HL 340', blurb: 'The Heron with the wet-weather kit: wider track, deeper nose, better manners.', length: 4.66, beam: 1.92, low: 0.84, tyre: 1.15, rim: 0.72, paints: ['#c4332c', '#ebe4d2', '#15191b'], lamps: { head: 'twin', tail: 'split' }, spokes: 7 } },
  { id: 'kite', base: 'heron', cls: 'B', price: 33000, top: 228, accel: 10.8, grip: 12.4, brake: 14.5, steer: 0.98, heft: 3,
    d: { name: 'Kite GT', kind: 'Grand tourer', plate: 'HL 600', blurb: 'A long bonnet with twelve reasons under it. Made for the wave wall.', length: 4.98, beam: 1.94, h: 0.98, roof: 0.98, low: 0.9, paints: ['#2f4a3a', '#b9b2a0', '#4a2440'], lamps: { head: 'round', tail: 'tall' }, spokes: 8, cabin: { back: -1.75, topBack: -0.95, topFront: -0.25, front: 0.3 } } },
  { id: 'tern', base: 'pip', cls: 'A', price: 52000, top: 242, accel: 12.4, grip: 14.6, brake: 17, steer: 1.16, heft: 2,
    d: { name: 'Tern Turbo', kind: 'Works rally hatch', plate: 'HL 444', blurb: 'Built for the hill stages and never sent home. All four wheels pull.', length: 3.72, beam: 1.84, h: 0.92, roof: 0.9, low: 0.82, tyre: 1.3, rim: 0.74, paints: ['#ebe4d2', '#2b6fb0', '#e06a1f'], lamps: { head: 'twin', tail: 'tall' }, spokes: 5 } },
  { id: 'merlin', base: 'heron', cls: 'A', price: 60000, top: 256, accel: 12.8, grip: 14, brake: 17, steer: 1.04, heft: 3,
    d: { name: 'Merlin R', kind: 'Mid-engine coupe', plate: 'HL 700', blurb: 'The cabin pushed forward, the engine where the boot was. Does not forgive.', length: 4.5, beam: 1.98, h: 0.93, roof: 0.955, low: 0.78, tyre: 1.3, rim: 0.76, paints: ['#e0b21c', '#1d2326', '#7d2f2a'], lamps: { head: 'rect', tail: 'split' }, spokes: 5, cabin: { back: -0.95, topBack: -0.45, topFront: 0.28, front: 1.0 }, seatZ: -0.05 } },
  { id: 'halcyon', base: 'heron', cls: 'S', price: 135000, top: 288, accel: 14.6, grip: 15.4, brake: 19, steer: 1.06, heft: 3,
    d: { name: 'Halcyon', kind: 'Hypercar', plate: 'HL 001', blurb: 'One was made for the relay company\'s owner. This is it.', length: 4.74, beam: 2.04, h: 0.9, roof: 0.95, low: 0.72, tyre: 1.4, rim: 0.8, paints: ['#101315', '#8fdcd0', '#ffb04a'], lamps: { head: 'tall', tail: 'split' }, spokes: 9, cabin: { back: -1.05, topBack: -0.5, topFront: 0.2, front: 0.98 }, seatZ: -0.08 } },
  { id: 'sodium', base: 'heron', cls: 'S', price: 160000, top: 302, accel: 15.4, grip: 15, brake: 19, steer: 1, heft: 4,
    d: { name: 'Sodium Special', kind: 'Record car', plate: 'NA 589', blurb: 'Long tail, covered wheels, the colour of the lamps. Holds the loop record.', length: 5.2, beam: 2, h: 0.92, roof: 0.95, low: 0.74, tyre: 1.35, rim: 0.5, paints: ['#ffb04a', '#ebe4d2', '#23282a'], lamps: { head: 'round', tail: 'tall' }, spokes: 3, cabin: { back: -1.9, topBack: -0.9, topFront: -0.2, front: 0.45 } } },
  { id: 'warden', base: 'heron', cls: 'X', price: -1, top: 250, accel: 12, grip: 13.5, brake: 16, steer: 1, heft: 4,
    d: { name: 'Ward Interceptor', kind: 'Ward 41 patrol', plate: 'W41 07', blurb: 'The ward\'s own.', length: 4.9, beam: 1.92, h: 1.04, roof: 1.08, paints: ['#12284a', '#12284a', '#12284a'], lamps: { head: 'rect', tail: 'square' }, spokes: 6, cabin: { back: -1.2, topBack: -0.8, topFront: 0.1, front: 0.7 } } },
];
// what a car buys in the workshop: three steps of each
const UPGRADES = { engine: { name: 'Engine', blurb: 'pull and top speed' }, tyres: { name: 'Tyres', blurb: 'grip in the wet' }, brakes: { name: 'Brakes', blurb: 'later into the corner' }, nitro: { name: 'Nitrous', blurb: 'a longer bottle' } };
const upCost = (c, k, lvl) => Math.round((1200 + Math.max(c.price, 6000) * 0.09) * (lvl + 1) * (k === 'engine' ? 1.4 : 1) / 50) * 50;
const DRAG = 0.0012;
// how a car goes with its workshop parts, in the terms SODIUM LOOP's driving reads: top (m/s) comes of its pull against the air
function driveOf(c, up = {}) { const e = up.engine | 0, top = c.top * (1 + 0.035 * e) / 3.6, accel = c.accel * (1 + 0.07 * e), vmax = Math.sqrt(accel / Math.max(1e-5, (accel - 0.45) / (top * top) - DRAG));
  return { vmax, accel, grip: c.grip * (1 + 0.05 * (up.tyres | 0)), brake: c.brake * (1 + 0.09 * (up.brakes | 0)), steer: c.steer, drag: DRAG, top, bottle: 3 + 0.9 * (up.nitro | 0) }; }
const gmaxOf = d => Math.max(200, Math.ceil((d.top * 3.6 * 1.12 + 8) / 40) * 40);
// the designs added to SODIUM LOOP's list, each its own row cut from one of the three
function designs(list) { const by = Object.fromEntries(list.map(d => [d.id, d]));
  for (const c of CARS) { const b = by[c.base]; let d = by[c.id];
    if (!d) { const o = c.d, L = o.length / b.length, W = o.beam / b.beam, H = o.h || 1; d = JSON.parse(JSON.stringify(b));
      Object.assign(d, { id: c.id, name: o.name, kind: o.kind, plate: o.plate, blurb: o.blurb, length: o.length, beam: o.beam, paints: o.paints, lamps: o.lamps, spokes: o.spokes || b.spokes, rim: o.rim || b.rim });
      d.body = b.body.map(r => [r[0], r[1] * W, r[2] * H, r[3] * H, r[4] * (o.low || 1)]); d.axles = b.axles.map(a => [a[0] * L, a[1], a[2] * (o.tyre || 1), a[3] * W - (o.tyre ? a[2] * (o.tyre - 1) * 0.5 : 0)]);
      const k = d.cabin; for (const z of ['back', 'front', 'topBack', 'topFront']) k[z] = (o.cabin && o.cabin[z] !== undefined ? o.cabin[z] : b.cabin[z]) * L; k.roof = b.cabin.roof * (o.roof || H); k.topW = b.cabin.topW * W; d.seatZ = (o.seatZ !== undefined ? o.seatZ : b.seatZ) * L; list.push(d); }
    const dr = driveOf(c); d.drive = dr; d.stats = { pace: Math.max(1, Math.min(5, Math.round((c.top - 130) / 34))), grip: Math.max(1, Math.min(5, Math.round((c.grip - 8.5) / 1.4))), heft: c.heft }; d.cls = c.cls; }
  return list; }
export { CARS, CLASSES, UPGRADES, upCost, driveOf, gmaxOf, designs };
