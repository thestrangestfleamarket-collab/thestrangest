// SODIUM RUSH: what its engine (src/rush/engine.js) reads as it starts (which road to build, which cars are in the pool, what its street builder adds), set before it runs
import { TRACKS } from './tracks.js';
import { designs } from './cars.js';
import { install } from './street.js';
const q = new URLSearchParams(location.search), T = TRACKS.find(t => t.id === q.get('t')) || TRACKS[0];
// the street across (m from its middle; the engine, src/rush/engine.js, has the same): a lane each way of 3.5 m either side of the middle, then 2.3 m to park in, the kerb at 9.3, 3.6 m of pavement to the buildings at 12.9. A racing car's middle keeps to max, so its side stays in the lanes, clear of the parked cars
const lanes = { inner: 1.75, outer: 5.25, edge: 7, kerb: 9.3, front: 12.9, max: 5.9 };
window.RUSH = { lanes, on: false, hold: false, gmax: 200, traffic: 5, marks: [], track: T, path: T.path, wards: T.wards, quay: T.quay, cars: designs, step() {}, begin() {}, hit() {}, arc: () => 0, clock: () => '', ward: w => w, paused: () => '', terminal() {} };
install(window.RUSH);
