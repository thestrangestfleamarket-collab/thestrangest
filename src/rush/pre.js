// SODIUM RUSH: what SODIUM LOOP's script reads as it starts (which road to build, which cars are in the pool, what its street builder adds), set before it runs
import { TRACKS } from './tracks.js';
import { designs } from './cars.js';
import { install } from './street.js';
const q = new URLSearchParams(location.search), T = TRACKS.find(t => t.id === q.get('t')) || TRACKS[0];
window.RUSH = { on: false, hold: false, gmax: 200, traffic: 5, marks: [], track: T, path: T.path, wards: T.wards, quay: T.quay, cars: designs, step() {}, begin() {}, hit() {}, arc: () => 0, clock: () => '', ward: w => w, paused: () => '', terminal() {} };
install(window.RUSH);
