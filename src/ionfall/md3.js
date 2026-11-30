// IONFALL ARENA's models: reads OpenArena's MD3 files (still ones, and the three-part players with their tags and frame animation)
import * as THREE from 'three';
import { S } from './bsp.js';

export function parseMD3(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf), i32 = o => dv.getInt32(o, true), f32 = o => dv.getFloat32(o, true);
  const str = (o, n) => { let s = ''; for (let i = 0; i < n && u8[o + i]; i++) s += String.fromCharCode(u8[o + i]); return s.toLowerCase(); };
  if (i32(0) !== 0x33504449) throw new Error('not an MD3');
  const nFrames = i32(76), nTags = i32(80), nSurf = i32(84), oTags = i32(96); let o = i32(100);
  const tags = {};
  for (let f = 0; f < nFrames; f++) for (let t = 0; t < nTags; t++) { const b = oTags + (f * nTags + t) * 112, name = str(b, 64), a = (tags[name] = tags[name] || []), m = new THREE.Matrix4(), ax = i => { const v = [f32(b + 76 + i * 12), f32(b + 84 + i * 12), -f32(b + 80 + i * 12)], l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
    const X = ax(0), Y = ax(1), Z = ax(2);
    m.set(X[0], Z[0], -Y[0], f32(b + 64) * S, X[1], Z[1], -Y[1], f32(b + 72) * S, X[2], Z[2], -Y[2], -f32(b + 68) * S, 0, 0, 0, 1); a.push(m); }
  const surfaces = [];
  for (let s = 0; s < nSurf; s++) {
    const name = str(o + 4, 64), nf = i32(o + 72), nsh = i32(o + 76), nv = i32(o + 80), nt = i32(o + 84), oT = o + i32(o + 88), oSh = o + i32(o + 92), oSt = o + i32(o + 96), oX = o + i32(o + 100);
    const idx = new Uint16Array(nt * 3); for (let i = 0; i < nt; i++) { idx[i * 3] = i32(oT + i * 12); idx[i * 3 + 1] = i32(oT + i * 12 + 8); idx[i * 3 + 2] = i32(oT + i * 12 + 4); }
    const uv = new Float32Array(nv * 2); for (let i = 0; i < nv * 2; i++) uv[i] = f32(oSt + i * 4);
    const frames = [];
    for (let f = 0; f < nf; f++) { const p = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) { const b = oX + (f * nv + i) * 8; p[i * 3] = dv.getInt16(b, true) / 64 * S; p[i * 3 + 1] = dv.getInt16(b + 4, true) / 64 * S; p[i * 3 + 2] = -dv.getInt16(b + 2, true) / 64 * S; } frames.push(p); }
    surfaces.push({ name, shader: nsh ? str(oSh, 64).replace(/\\/g, '/').replace(/\.(tga|jpg|jpeg|png)$/, '') : '', idx, uv, frames }); o += i32(o + 104);
  }
  return { nFrames, tags, surfaces };
}

// a mesh of one model; material(shaderName) gives each surface its material; skin maps surface names to shader names
export function makeModel(md3, material, skin) {
  const g = new THREE.Group(); g.userData.md3 = md3; g.userData.parts = [];
  for (const s of md3.surfaces) {
    const sh = skin ? skin[s.name] : s.shader; if (skin && !sh) continue;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(s.frames[0]), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(s.uv, 2)); geo.setIndex(new THREE.BufferAttribute(s.idx, 1));
    const m = new THREE.Mesh(geo, material(sh)); m.frustumCulled = md3.nFrames < 2; g.add(m); g.userData.parts.push({ s, geo });
  }
  return g;
}
export function setFrame(g, a, b, t) {
  for (const { s, geo } of g.userData.parts) { const A = s.frames[Math.min(a, s.frames.length - 1)], B = s.frames[Math.min(b, s.frames.length - 1)], P = geo.attributes.position.array;
    if (t <= 0 || A === B) P.set(A); else for (let i = 0; i < P.length; i++) P[i] = A[i] + (B[i] - A[i]) * t;
    geo.attributes.position.needsUpdate = true; }
}
export function tagOf(g, name, frame) { const t = g.userData.md3.tags[name]; return t ? t[Math.min(frame, t.length - 1)] : null; }

const ORDER = ['death1', 'dead1', 'death2', 'dead2', 'death3', 'dead3', 'gesture', 'attack', 'attack2', 'drop', 'raise', 'stand', 'stand2', 'walkcr', 'walk', 'run', 'back', 'swim', 'jump', 'land', 'jumpb', 'landb', 'idle', 'idlecr', 'turn'];
export function parseAnims(cfg) {
  const A = {}; let i = 0;
  for (const ln of cfg.split('\n')) { const m = ln.trim().match(/^(\d+)\s+(-?\d+)\s+(-?\d+)\s+(-?\d+)/); if (!m || i >= ORDER.length) continue; A[ORDER[i++]] = { first: +m[1], n: Math.abs(+m[2]), loop: +m[3], fps: Math.max(1, +m[4]) }; }
  if (A.walkcr && A.gesture) { const skip = A.walkcr.first - A.gesture.first; for (const k of ORDER.slice(13)) if (A[k]) A[k].first -= skip; }
  return A;
}

// a player: legs, a torso on the legs' tag, a head and a weapon on the torso's
export class PlayerModel {
  constructor(parts, anims, material, skins) {
    this.anims = anims; this.root = new THREE.Group(); this.inner = new THREE.Group(); this.inner.rotation.y = Math.PI / 2; this.inner.position.y = 24 * S; this.root.add(this.inner);
    this.legs = makeModel(parts.lower, material, skins.lower); this.torso = makeModel(parts.upper, material, skins.upper); this.head = makeModel(parts.head, material, skins.head); this.hand = new THREE.Group();
    this.inner.add(this.legs); this.legs.add(this.torso); this.torso.add(this.head); this.torso.add(this.hand);
    for (const g of [this.torso, this.head, this.hand]) g.matrixAutoUpdate = false;
    this.la = { name: '', t: 0, f: 0 }; this.ta = { name: '', t: 0, f: 0 }; this.play('idle', 'stand');
    const tw = parts.upper.tags.tag_weapon, at = f => new THREE.Vector3().setFromMatrixPosition(tw[Math.min(f, tw.length - 1)]), A = anims.attack, st = anims.stand; this.fireAnim = 'attack';
    if (tw && A && st) { const s0 = at(st.first); for (let i = 0; i < A.n; i++) if (at(A.first + i).distanceTo(s0) > 0.3) this.fireAnim = 'stand'; }
  }
  play(legs, torso) { if (legs && this.la.name !== legs && this.anims[legs]) { this.la.name = legs; this.la.t = 0; } if (torso && this.ta.name !== torso && this.anims[torso]) { this.ta.name = torso; this.ta.t = 0; } }
  step(st, dt, g) {
    const a = this.anims[st.name]; if (!a) return 0; st.t += dt; let f = st.t * a.fps;
    if (f >= a.n - 1) { if (a.loop > 0) f = (a.n - a.loop) + (f - (a.n - a.loop)) % Math.max(1, a.loop); else { f = a.n - 1; st.done = true; } } else st.done = false;
    const i = Math.floor(f), j = Math.min(i + 1, a.n - 1); setFrame(g, a.first + i, a.first + (a.loop > 0 && i + 1 >= a.n ? a.n - a.loop : j), f - i); return a.first + i;
  }
  update(dt) {
    const lf = this.step(this.la, dt, this.legs), tf = this.step(this.ta, dt, this.torso);
    let m = tagOf(this.legs, 'tag_torso', lf); if (m) this.torso.matrix.copy(m);
    m = tagOf(this.torso, 'tag_head', tf); if (m) this.head.matrix.copy(m);
    m = tagOf(this.torso, 'tag_weapon', tf); if (m) this.hand.matrix.copy(m);
  }
}
