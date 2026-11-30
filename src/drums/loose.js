// THE GARAGE's loose things: window glass that a shot breaks into falling shards, dust where a shot lands, the small things on the shelves and floor knocked flying by a shot or picked up and thrown, and a stack of 2x4s with a hammer and a box of nails to board the two windows shut
import * as THREE from 'three';
import { ROOM } from './garage.js';
import { model, plain, canvasTex } from './assets.js';

const LOOSE = new Set(['metal_toolbox', 'drill_01', 'adjustable_wrench', 'combination_wrench', 'handsaw_wood', 'pipe_wrench', 'ratchet_wrench', 'boombox', 'cardboard_box_01', 'plastic_crate_01', 'plastic_crate_02', 'metal_jerrycan', 'plastic_jerrycan', 'propane_tank', 'spray_paint_bottles', 'lubricant_spray', 'small_oil_can_01', 'tire_pump', 'metal_trash_can', 'trashbag', 'bleach_bottle', 'plastic_bottle_gallon', 'watering_can_metal_01', 'american_football', 'multi_cleaner_bottle', 'cassette_player', 'potted_plant_04', 'metal_stool_01', 'desk_lamp_arm_01', 'old_military_crate', 'wooden_crate_02', 'korean_fire_extinguisher_01', 'plastic_broom']);
const PLANKS = 10, LEN = 1.3, NEED = 3, STACK = new THREE.Vector3(ROOM.x0 + 0.3, 0, -1.35), KIT = new THREE.Vector3(ROOM.x0 + 0.62, 0, -0.95);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _e = new THREE.Euler(), _box = new THREE.Box3();

export function buildLoose(scene, garage, sound, H) {
  const X = { nails: 0, sealed: [false, false], broken: 0, knocked: 0 };
  // ---- glass: every pane of the two windows and the door's lights ----
  const panes = garage.glass.map((p) => ({ ...p, whole: true }));
  const shardG = new THREE.BufferGeometry(); shardG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.05, 0, -0.035, -0.03, 0, 0.04, -0.025, 0], 3)); shardG.computeVertexNormals();
  const NS = 90, shards = new THREE.InstancedMesh(shardG, new THREE.MeshBasicMaterial({ color: 0xcfe2ea, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }), NS), sh = [];
  shards.frustumCulled = false; shards.count = NS; scene.add(shards);
  for (let i = 0; i < NS; i++) { sh.push({ p: new THREE.Vector3(0, -9, 0), v: new THREE.Vector3(), r: new THREE.Vector3(), w: new THREE.Vector3(), s: 1, live: false }); shards.setMatrixAt(i, _m.makeTranslation(0, -9, 0)); }
  let shI = 0;
  function smash(p, d) {
    p.whole = false; p.mesh.visible = false; if (p.halo) p.halo.visible = false; X.broken++; sound.fx('glass');
    p.mesh.updateWorldMatrix(true, false); const n = _c.set(0, 0, 1).transformDirection(p.mesh.matrixWorld).clone();
    for (let k = 0; k < 22; k++) { const s = sh[shI++ % NS]; s.live = true; s.s = 0.5 + Math.random() * 1.3;
      s.p.set((Math.random() - 0.5) * p.w, (Math.random() - 0.5) * p.h, 0).applyMatrix4(p.mesh.matrixWorld);
      s.v.copy(d).multiplyScalar(1.5 + Math.random() * 2.5).addScaledVector(n, (Math.random() - 0.5) * 1.2); s.v.y += Math.random() * 1.2; s.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); s.w.set(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6); }
  }
  // a shot from o along d: any whole pane it crosses within `far` breaks, and the shot goes on
  X.glass = (o, d, far) => { for (const p of panes) { if (!p.whole || !p.mesh.visible) continue; p.mesh.updateWorldMatrix(true, false); _m.copy(p.mesh.matrixWorld).invert(); _a.copy(o).applyMatrix4(_m); _b.copy(d).transformDirection(_m); if (Math.abs(_b.z) < 1e-4) continue; const t = -_a.z / _b.z; if (t <= 0 || t > far) continue; _a.addScaledVector(_b, t); if (Math.abs(_a.x) < p.w / 2 && Math.abs(_a.y) < p.h / 2) smash(p, d); } };

  // ---- dust where a shot lands ----
  const ND = 96, dpos = new Float32Array(ND * 3).fill(-9), dust = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xb9b2a4, size: 0.035, transparent: true, opacity: 0.6, depthWrite: false, sizeAttenuation: true })), dv = [];
  dust.geometry.setAttribute('position', new THREE.BufferAttribute(dpos, 3).setUsage(THREE.DynamicDrawUsage)); dust.frustumCulled = false; scene.add(dust);
  for (let i = 0; i < ND; i++) dv.push({ v: new THREE.Vector3(), t: 0 });
  let dI = 0;
  X.puff = (at, n) => { for (let k = 0; k < 7; k++) { const i = dI++ % ND, q = dv[i]; q.t = 0.5 + Math.random() * 0.4; q.v.copy(n).multiplyScalar(0.6 + Math.random() * 1.2).add(_a.set(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.5)); dpos[i * 3] = at.x; dpos[i * 3 + 1] = at.y; dpos[i * 3 + 2] = at.z; } };

  // ---- the small things: at rest until struck or taken, then a body that falls, bounces and comes to rest ----
  const things = [];
  garage.group.traverse((g) => { if (!g.userData.kind || !LOOSE.has(g.userData.kind) || !g.userData.size) return; const s = g.userData.size; if (g.position.y > 2.2) return; things.push({ g, r: Math.max(0.03, Math.min(s.x, s.y, s.z) * 0.5), half: s.y / 2, v: new THREE.Vector3(), w: new THREE.Vector3(), rest: true, held: null, mass: Math.max(0.3, s.x * s.y * s.z * 60) }); });
  const thingOf = (o) => { for (let p = o; p; p = p.parent) if (p.userData.kind && LOOSE.has(p.userData.kind)) return things.find((t) => t.g === p); return null; };
  const fling = (t, v) => { t.rest = false; t.v.copy(v); t.w.set(Math.random() * 8 - 4, Math.random() * 8 - 4, Math.random() * 8 - 4); X.knocked++; };
  // what a shot met: dust from it, and a small thing is thrown
  X.struck = (hit, d) => { if (hit.face) X.puff(hit.point, _b.copy(hit.face.normal).transformDirection(hit.object.matrixWorld)); const t = thingOf(hit.object); if (t && !t.held) { fling(t, _a.copy(d).multiplyScalar(Math.min(7, 2.2 / t.mass + 1.5)).add(_b.set(Math.random() - 0.5, 1.5 + Math.random(), Math.random() - 0.5))); sound.fx('thud'); return true; } return false; };

  // ---- the 2x4s, the hammer and the nails ----
  const wood = plain(0xd6b582, { rough: 0.85 }), steel = plain(0x8a8f96, { rough: 0.4, metal: 0.85 }), plankG = new THREE.BoxGeometry(0.04, 0.09, LEN), nailG = new THREE.CylinderGeometry(0.007, 0.007, 0.012, 6).rotateZ(Math.PI / 2);
  const planks = []; for (let i = 0; i < PLANKS; i++) { const m = new THREE.Mesh(plankG, wood); m.castShadow = true; m.receiveShadow = true; scene.add(m); const heads = [-1, 1].map((s) => { const h = new THREE.Mesh(nailG, steel); h.position.set(0.024, 0, s * (LEN / 2 - 0.1)); h.visible = false; m.add(h); return h; }); planks.push({ i, m, heads, at: 'stack', hits: [0, 0], win: -1, v: 0 }); }
  const home = (p, k) => { p.m.position.set(STACK.x + (k % 2) * 0.1 - 0.05, 0.045 + Math.floor(k / 2) * 0.092, STACK.z); p.m.rotation.set(0, (k * 7 % 5 - 2) * 0.012, Math.PI / 2); };
  const restack = () => { let k = 0; for (const p of planks) if (p.at === 'stack') home(p, k++); };
  restack();
  const hammer = model('cross_pein_hammer', KIT.x, 0.03, KIT.z, 0, { h: 0.32, rx: Math.PI / 2, rz: 0.6 }, scene), ham = { g: hammer, held: null, at: new THREE.Vector3(KIT.x, 0.03, KIT.z), head: new THREE.Vector3(), prev: new THREE.Vector3(), vel: new THREE.Vector3(), cool: 0 };
  const nlabel = canvasTex(96, 48, (c) => { c.fillStyle = '#c9a25a'; c.fillRect(0, 0, 96, 48); c.fillStyle = '#2a2116'; c.font = 'bold 20px sans-serif'; c.textAlign = 'center'; c.fillText('NAILS', 48, 22); c.font = '10px sans-serif'; c.fillText('3 INCH · 1 LB', 48, 38); });
  const nbox = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.09), new THREE.MeshStandardMaterial({ map: nlabel, roughness: 0.85 })); nbox.position.set(KIT.x + 0.05, 0.035, KIT.z + 0.3); nbox.castShadow = true; scene.add(nbox);
  // where a plank goes over each window: against the wall's inner face, across the opening
  const wins = garage.windows.map((w, i) => ({ i, z: w.z, y0: w.y0, y1: w.y1, w: w.w, x: ROOM.x0 + 0.03 }));
  const over = (wn) => planks.filter((p) => p.win === wn.i && p.at !== 'stack' && p.at !== 'hand' && p.at !== 'floor');
  const place = (p, wn, y) => { const n = over(wn).length; p.at = 'placed'; p.win = wn.i; p.hits = [0, 0]; for (const h of p.heads) h.visible = false; p.m.position.set(wn.x + 0.02 + (n % 2) * 0.004, Math.max(wn.y0 + 0.03, Math.min(wn.y1 - 0.03, y)), wn.z); p.m.rotation.set((Math.random() - 0.5) * 0.12, 0, 0); sound.fx('thud'); H.say('HELD IN PLACE · NAIL BOTH ENDS'); };
  const drive = (p, end) => { if (p.at !== 'placed' || p.hits[end] >= 2) return false; if (!p.hits[end]) { if (X.nails <= 0) { H.say('NO NAILS ON YOU'); return false; } X.nails--; } p.hits[end]++; sound.fx('knock'); const h = p.heads[end]; h.visible = true; h.position.x = p.hits[end] >= 2 ? 0.021 : 0.034;
    if (p.hits[0] >= 2 && p.hits[1] >= 2) { p.at = 'nailed'; p.m.rotation.x *= 0.5; const wn = wins[p.win], n = planks.filter((q) => q.win === wn.i && q.at === 'nailed').length; if (n >= NEED && !X.sealed[wn.i]) { X.sealed[wn.i] = true; H.say('WINDOW BOARDED SHUT'); } else H.say('NAILED · ' + n + ' OF ' + NEED + ' ON THIS WINDOW'); } return true; };
  const nearWin = (pos, r) => wins.find((wn) => Math.abs(pos.x - wn.x) < r && Math.abs(pos.z - wn.z) < wn.w / 2 + 0.35 && pos.y > wn.y0 - 0.35 && pos.y < wn.y1 + 0.35);
  X.planks = planks; X.things = things; X.panes = panes; X.hammer = ham; X.place = (i, wn, y) => place(planks[i], wins[wn], y); X.drive = (i, end) => drive(planks[i], end);

  const hand = { right: { thing: null, plank: null, prev: new THREE.Vector3(), vel: new THREE.Vector3() }, left: { thing: null, plank: null, prev: new THREE.Vector3(), vel: new THREE.Vector3() } };
  let carry = null, endI = 0;
  // inp as the gun's; busy: a gun is in the hand
  X.update = (dt, inp, busy) => {
    // shards and dust fall; a thrown thing flies, meets the floor and the walls, and stops
    for (let i = 0; i < NS; i++) { const s = sh[i]; if (!s.live) continue; s.v.y -= 9.8 * dt; s.p.addScaledVector(s.v, dt); s.r.addScaledVector(s.w, dt); if (s.p.y < 0.01) { s.p.y = 0.01; s.v.set(0, 0, 0); s.w.set(0, 0, 0); s.r.x = Math.PI / 2; s.r.z = 0; s.live = false; } _m.compose(s.p, _q.setFromEuler(_e.set(s.r.x, s.r.y, s.r.z)), _a.setScalar(s.s)); shards.setMatrixAt(i, _m); }
    shards.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < ND; i++) { const q = dv[i]; if (q.t <= 0) continue; q.t -= dt; q.v.y -= 2.5 * dt; q.v.multiplyScalar(1 - 2.5 * dt); dpos[i * 3] += q.v.x * dt; dpos[i * 3 + 1] += q.v.y * dt; dpos[i * 3 + 2] += q.v.z * dt; if (q.t <= 0) dpos[i * 3 + 1] = -9; }
    dust.geometry.attributes.position.needsUpdate = true;
    for (const t of things) { if (t.rest || t.held) continue; const p = t.g.position, inside = p.x > ROOM.x0 - 0.3 && p.x < ROOM.x1 + 0.3 && p.z < ROOM.z1 + 0.3 && p.z > ROOM.z0;
      t.v.y -= 9.8 * dt; p.addScaledVector(t.v, dt); t.g.rotation.x += t.w.x * dt; t.g.rotation.y += t.w.y * dt; t.g.rotation.z += t.w.z * dt;
      if (inside) { for (const [ax, lo, hi] of [['x', ROOM.x0 + t.r, ROOM.x1 - t.r], ['z', -99, ROOM.z1 - t.r]]) { if (p[ax] < lo) { p[ax] = lo; t.v[ax] = Math.abs(t.v[ax]) * 0.4; } else if (p[ax] > hi) { p[ax] = hi; t.v[ax] = -Math.abs(t.v[ax]) * 0.4; } } }
      if (p.y < 0) { p.y = 0; if (Math.abs(t.v.y) > 1.2) sound.fx('thud'); t.v.y = -t.v.y * 0.3; t.v.x *= 0.6; t.v.z *= 0.6; t.w.multiplyScalar(0.5); if (t.v.lengthSq() < 0.25) { t.rest = true; t.v.set(0, 0, 0); t.g.rotation.x = Math.round(t.g.rotation.x / (Math.PI / 2)) * (Math.PI / 2); t.g.rotation.z = Math.round(t.g.rotation.z / (Math.PI / 2)) * (Math.PI / 2); } } }
    for (const p of planks) if (p.at === 'floor' && p.m.position.y > 0.03) { p.v -= 9.8 * dt; p.m.position.y = Math.max(0.03, p.m.position.y + p.v * dt); if (p.m.position.y <= 0.03) { sound.fx('thud'); p.m.rotation.set(0, p.m.rotation.y, Math.PI / 2); } }
    ham.cool = Math.max(0, ham.cool - dt);
    if (inp.vr) {
      for (const side of ['right', 'left']) {
        const I = side === 'right' ? inp.R : inp.L, hs = hand[side], free = !(busy && side === 'right') && !hs.thing && !hs.plank && ham.held !== side;
        hs.vel.copy(I.pos).sub(hs.prev).divideScalar(Math.max(dt, 0.004)); hs.prev.copy(I.pos);
        if (I.gripDown && free && !(busy && side === 'left')) {
          // the nearest of: the hammer, the nails, a plank (off the stack's top, the floor, or one not yet nailed), a small thing
          if (I.pos.distanceTo(ham.g.position) < 0.25 && !ham.held) { ham.held = side; H.say('THE HAMMER'); }
          else if (I.pos.distanceTo(nbox.position) < 0.25) { X.nails = 24; sound.action('shell'); H.say('24 NAILS ON YOU'); }
          else { let best = null, bd = 0.3; for (const p of planks) { if (p.at === 'hand' || p.at === 'nailed' || (p.at === 'placed' && (p.hits[0] >= 2 || p.hits[1] >= 2))) continue; _a.copy(I.pos).sub(p.m.position); const d = Math.hypot(_a.x, _a.y, Math.max(0, Math.abs(_a.z) - LEN / 2)); if (d < bd || (d < bd + 0.02 && best && p.at === 'stack' && p.m.position.y > best.m.position.y)) { bd = d; best = p; } }
            if (best) { best.at = 'hand'; best.win = -1; hs.plank = best; restack(); }
            else { let t = null, td = 0.26; for (const q of things) { if (q.held) continue; _box.setFromObject(q.g); const d = _box.distanceToPoint(I.pos); if (d < td - 0.16) { td = d + 0.16; t = q; } } if (t) { t.held = side; t.rest = true; hs.thing = t; t.off = _a.copy(t.g.position).sub(I.pos).clone(); } } }
        }
        if (hs.plank) { const p = hs.plank; p.m.position.copy(I.pos); _e.setFromQuaternion(I.quat, 'YXZ'); p.m.rotation.set(0, _e.y, 0); const wn = nearWin(I.pos, 0.45); if (wn) p.m.rotation.set(0, 0, 0);
          if (!I.grip) { hs.plank = null; if (wn) place(p, wn, I.pos.y); else { p.at = 'floor'; p.v = 0; } } }
        if (hs.thing) { const t = hs.thing; t.g.position.copy(I.pos).add(t.off); if (!I.grip) { hs.thing = null; t.held = null; fling(t, hs.vel); t.w.multiplyScalar(0.4); X.knocked--; } }
        if (ham.held === side) {
          ham.g.position.copy(I.pos); ham.g.quaternion.copy(I.quat).multiply(_q.setFromEuler(_e.set(-Math.PI / 2 + 0.6, 0, 0)));
          ham.head.copy(_a.set(0, 0.17, -0.25).applyQuaternion(I.quat).add(I.pos)); ham.vel.copy(ham.head).sub(ham.prev).divideScalar(Math.max(dt, 0.004)); ham.prev.copy(ham.head);
          // the head brought down on an end of a plank held over a window drives a nail there: two blows to an end
          if (ham.cool <= 0 && ham.vel.x < -0.9) for (const p of planks) { if (p.at !== 'placed') continue; for (const end of [0, 1]) { _b.set(p.m.position.x + 0.03, p.m.position.y, p.m.position.z + (end ? 1 : -1) * (LEN / 2 - 0.1)); if (ham.head.distanceTo(_b) < 0.13 && drive(p, end)) { ham.cool = 0.22; H.pulse(side, 1, 60); } } }
          if (!I.grip) { ham.held = null; ham.at.set(I.pos.x, 0.03, I.pos.z); ham.g.rotation.set(Math.PI / 2, 0, 0.6); ham.g.position.copy(ham.at); }
        }
      }
    } else if (inp.screen) {
      const sc = inp.screen, f = inp.feet, by = (x, z, r) => Math.hypot(f.x - x, f.z - z) < r, wn = wins.find((w) => by(w.x, w.z, 1.5));
      // E at the stack takes a board and E at a window sets it there; F at the window is a hammer blow, nails from the box as needed
      if (sc.use && !busy) { if (carry) { if (wn) { const n = over(wn).length; place(carry, wn, wn.y0 + 0.08 + (n % 6) * 0.14); } else { carry.at = 'floor'; carry.v = 0; carry.m.position.set(f.x, 0.5, f.z - 0.4); } carry = null; }
        else if (by(STACK.x, STACK.z, 1.3)) { const top = planks.filter((p) => p.at === 'stack').pop(); if (top) { carry = top; top.at = 'hand'; restack(); H.say('A BOARD · E AT A WINDOW SETS IT'); } } }
      if (carry) { carry.m.position.copy(_a.set(0, -0.3, -0.7).applyQuaternion(inp.head.quat).add(inp.head.pos)); carry.m.rotation.set(0, 0, 0); }
      if (sc.pump && !busy && wn && ham.cool <= 0) { const p = planks.find((q) => q.win === wn.i && q.at === 'placed'); if (p) { if (!X.nails) X.nails = 24; const end = p.hits[0] < 2 ? 0 : 1; drive(p, end); ham.cool = 0.15; endI++; } }
    }
  };
  // the day's reset: glass back, boards back on the stack
  X.reset = () => { for (const p of panes) { p.whole = true; p.mesh.visible = true; if (p.halo) p.halo.visible = true; } for (const p of planks) { p.at = 'stack'; p.win = -1; p.hits = [0, 0]; for (const h of p.heads) h.visible = false; } restack(); X.sealed = [false, false]; };
  return X;
}
