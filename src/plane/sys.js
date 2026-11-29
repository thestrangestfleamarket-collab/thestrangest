// Shared registries: collision obstacles, interactables, animated parts, global state.
import { THREE, clamp } from './util.js';

export const obstacles = [];      // {min:[x,y,z], max:[x,y,z], on:true}
export const interactables = [];  // {min,max,label,use(hit), enabled}
export const updaters = [];       // fn(dt, t)
export const bus = new EventTarget();
export const emit = (name, detail) => bus.dispatchEvent(new CustomEvent(name, { detail }));
export const on = (name, fn) => bus.addEventListener(name, e => fn(e.detail));

export const state = {
  // flight
  hdg: 284, hdgSel: 284, alt: 35000, altSel: 35000, mach: 0.85, ias: 284, vs: 0, bank: 0, pitch: 2.4,
  px: 0, pz: 0, time: 0,
  // lights / signs
  cabinMode: 1, // 0 dark, 1 night, 2 dim, 3 bright
  seatbelt: false, noSmoking: true, turb: 0, park: false, packs: 3, adv: {},
  ap: true, tas: 251, gamma: 0, throttle: 0.48, flaps: 0, gear: false, spoilers: false, onGround: false, brake: false, tod: 23, cover: 1, turbScale: 1, stormOn: true, guide: true,
  nav: true, strobe: true, beacon: true, logo: true, wingLt: false, landing: false,
  dome: false, panelLt: 0.8, storm: false,
};

export const heightBoxes = [];     // {x0,x1,z0,z1,top,deck} footprints that block light from above
export const platforms = [];       // thin shelves loose items can rest on: {x0,x1,z0,z1,top,deck}
export function addHeight(x0, x1, z0, z1, top, deck = 0) { const b = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), top, deck }; heightBoxes.push(b); return b; }
export function addObstacle(x0, x1, y0, y1, z0, z1) {
  const o = { min: [Math.min(x0, x1), y0, Math.min(z0, z1)], max: [Math.max(x0, x1), y1, Math.max(z0, z1)], on: true, occ: true };
  obstacles.push(o); return o;
}
export function addInteract(min, max, label, use, extra = {}) {
  const it = Object.assign({ min, max, label, use, enabled: true }, extra);
  interactables.push(it); return it;
}
export function boxAround(c, h) { return [[c[0] - h[0], c[1] - h[1], c[2] - h[2]], [c[0] + h[0], c[1] + h[1], c[2] + h[2]]]; }

// ray vs AABB; returns distance or Infinity
export function rayBox(o, d, min, max) {
  let t0 = 0, t1 = Infinity;
  for (let i = 0; i < 3; i++) {
    const oi = i === 0 ? o.x : i === 1 ? o.y : o.z, di = i === 0 ? d.x : i === 1 ? d.y : d.z;
    if (Math.abs(di) < 1e-8) { if (oi < min[i] || oi > max[i]) return Infinity; continue; }
    let a = (min[i] - oi) / di, b = (max[i] - oi) / di; if (a > b) { const t = a; a = b; b = t; }
    if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return Infinity;
  }
  return t0;
}

// Spring-driven instanced parts (bin doors, tray tables, shades, switches, lids).
// meshes: InstancedMesh[] that share instance transforms.
// each item: {base:Matrix4, kind:'rot'|'slide', axis:Vector3, amount:number}
export const allSets = [];
export function settle() { for (const s of allSets) { for (const i of s.active) { const it = s.items[i]; it.p = it.target; it.v = 0; s.write(i); } s.active.clear(); s.flush(); } for (const o of springs) { o.p = o.target; o.v = 1e-9; } }
const springs = [];
export class ToggleSet {
  constructor(meshes, opts = {}) {
    allSets.push(this);
    this.meshes = meshes; this.items = []; this.active = new Set();
    this.k = opts.k ?? 110; this.c = opts.c ?? 13;
    this._m = new THREE.Matrix4(); this._pm = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._v = new THREE.Vector3();
    updaters.push(dt => this.update(dt));
  }
  add(base, kind, axis, amount) {
    const it = { base, kind, axis, amount, p: 0, v: 0, target: 0 };
    this.items.push(it); const i = this.items.length - 1; this.write(i); return i;
  }
  toggle(i, to) { const it = this.items[i]; it.target = to ?? (it.target ? 0 : 1); this.active.add(i); return it.target; }
  set(i, to) { const it = this.items[i]; it.target = to; it.p = to; it.v = 0; this.write(i); this.flush(); }
  link(i, parentSet, pi, local) { const it = this.items[i]; it.parent = { set: parentSet, i: pi, local }; (parentSet.items[pi].kids ||= []).push([this, i]); this.write(i); }
  matrixOf(i, out) {
    const it = this.items[i];
    if (it.kind === 'rot') out.makeRotationFromQuaternion(this._q.setFromAxisAngle(it.axis, it.amount * it.p));
    else out.makeTranslation(this._v.copy(it.axis).multiplyScalar(it.amount * it.p));
    if (it.parent) { it.parent.set.matrixOf(it.parent.i, this._pm); out.premultiply(it.parent.local).premultiply(this._pm); } else out.premultiply(it.base);
    return out;
  }
  write(i) {
    this.matrixOf(i, this._m);
    for (const m of this.meshes) m.setMatrixAt(i, this._m);
    const k = this.items[i].kids; if (k) for (const [s, j] of k) { s.write(j); s.flush(); }
  }
  flush() { for (const m of this.meshes) m.instanceMatrix.needsUpdate = true; }
  update(dt) {
    if (!this.active.size) return;
    dt = Math.min(dt, 0.033);
    for (const i of this.active) {
      const it = this.items[i];
      it.v += (this.k * (it.target - it.p) - this.c * it.v) * dt; it.p += it.v * dt;
      if (it.p < -0.03) { it.p = -0.03; it.v *= -0.3; } if (it.p > 1.04) { it.p = 1.04; it.v *= -0.3; }
      if (Math.abs(it.target - it.p) < 0.001 && Math.abs(it.v) < 0.01) { it.p = it.target; it.v = 0; this.active.delete(i); }
      this.write(i);
    }
    this.flush();
  }
}

// Single-object spring toggles (doors etc.)
export function springObj(obj, apply, opts = {}) {
  const s = { p: 0, v: 0, target: 0, k: opts.k ?? 60, c: opts.c ?? 11 }; springs.push(s);
  apply(obj, 0);
  updaters.push(dt => {
    if (s.p === s.target && s.v === 0) return;
    dt = Math.min(dt, 0.033);
    s.v += (s.k * (s.target - s.p) - s.c * s.v) * dt; s.p += s.v * dt;
    if (Math.abs(s.target - s.p) < 0.001 && Math.abs(s.v) < 0.01) { s.p = s.target; s.v = 0; }
    apply(obj, clamp(s.p, -0.02, 1.03));
  });
  return s;
}
