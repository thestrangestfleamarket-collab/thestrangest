// THE GARAGE's five more guns, on a board on the right wall: a 9 mm pistol, a .357 revolver, a .308 bolt rifle, a 5.56 rifle and a 9 mm submachine gun; and the bookshelf's ammunition, five boxes for each gun and for the shotgun. Take one, put a magazine in, rack it once, fire
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROOM } from './garage.js';
import { plain, canvasTex } from './assets.js';

// cap: rounds to a magazine; rate: shots a second with the trigger held (0: one a pull); bolt: seconds to work the bolt; two: the off hand may steady it; spin: the cylinder is the magazine, nothing to rack
export const KINDS = [
  { id: 'pistol', name: '9 MM PISTOL', cal: '9 MM', per: '50 ROUNDS', col: '#1f4a8a', cap: 15, rate: 0, spread: 0.012, kick: 0.5, len: 0.2, snd: [0.7, 260, 0.16], at: [1.28, 0.28] },
  { id: 'revolver', name: '.357 REVOLVER', cal: '.357 MAG', per: '50 ROUNDS', col: '#7a5a12', cap: 6, rate: 0, spread: 0.01, kick: 0.8, len: 0.26, snd: [0.95, 190, 0.24], spin: true, at: [1.28, -0.28] },
  { id: 'rifle', name: '.308 BOLT RIFLE', cal: '.308 WIN', per: '20 ROUNDS', col: '#2c5a2a', cap: 5, rate: 0, bolt: 0.9, spread: 0.002, kick: 1, len: 0.78, snd: [1.2, 150, 0.34], two: true, at: [1.92, 0] },
  { id: 'ar', name: '5.56 RIFLE', cal: '5.56 MM', per: '30 ROUNDS', col: '#3a3a3a', cap: 30, rate: 10, spread: 0.008, kick: 0.45, len: 0.62, snd: [0.9, 230, 0.2], two: true, at: [1.68, 0] },
  { id: 'smg', name: '9 MM SMG', cal: '9 MM SMG', per: '50 ROUNDS', col: '#5a2a6a', cap: 30, rate: 14, spread: 0.02, kick: 0.3, len: 0.34, snd: [0.6, 280, 0.14], two: true, at: [1.47, 0] },
];
export const BOARD = new THREE.Vector3(ROOM.x1 - 0.05, 1.5, 1.55), SHELF = new THREE.Vector3(1.75, 0.985, ROOM.z1 - 0.3), MAGS = 3;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);

// each gun's grip at the origin, its barrel along -z
function shape(k, steel, poly, wood) {
  const B = (w, h, d, x, y, z, rx = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), C = (r, a, b, y) => new THREE.CylinderGeometry(r, r, Math.abs(b - a), 10).rotateX(Math.PI / 2).translate(0, y, (a + b) / 2);
  const g = new THREE.Group(), add = (mat, list) => { const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = true; g.add(m); };
  if (k.id === 'pistol') { add(steel, [B(0.027, 0.03, 0.19, 0, 0.05, -0.06), C(0.006, -0.15, -0.165, 0.052)]); add(poly, [B(0.028, 0.105, 0.045, 0, -0.012, 0.012, 0.22), B(0.026, 0.022, 0.13, 0, 0.026, -0.07), B(0.006, 0.03, 0.05, 0, 0.004, -0.04)]); }
  else if (k.id === 'revolver') { add(steel, [C(0.008, -0.05, -0.26, 0.055), B(0.012, 0.012, 0.2, 0, 0.068, -0.15), C(0.021, -0.005, -0.05, 0.046), B(0.018, 0.05, 0.075, 0, 0.04, -0.01), B(0.006, 0.028, 0.045, 0, 0.004, -0.03)]); add(wood, [B(0.03, 0.1, 0.042, 0, -0.03, 0.03, 0.38)]); }
  else if (k.id === 'rifle') { add(steel, [C(0.009, -0.1, -0.78, 0.05), C(0.014, 0.06, -0.14, 0.05), C(0.005, 0.03, 0.05, 0.05).rotateZ(-1.1).translate(0.03, 0.01, 0), C(0.017, -0.26, 0.02, 0.1), C(0.021, -0.3, -0.26, 0.1), C(0.021, 0.02, 0.06, 0.1), B(0.01, 0.03, 0.02, 0, 0.076, -0.05), B(0.01, 0.03, 0.02, 0, 0.076, -0.2)]); add(wood, [B(0.04, 0.045, 0.52, 0, 0.022, -0.2), B(0.036, 0.06, 0.11, 0, -0.012, 0.08, 0.5), B(0.038, 0.095, 0.3, 0, -0.01, 0.27, 0.12), B(0.04, 0.12, 0.02, 0, -0.03, 0.42)]); }
  else if (k.id === 'ar') { add(steel, [C(0.008, -0.3, -0.62, 0.05), C(0.011, -0.58, -0.62, 0.05), B(0.012, 0.05, 0.014, 0, 0.075, -0.5)]); add(poly, [B(0.036, 0.062, 0.2, 0, 0.045, -0.04), B(0.03, 0.02, 0.2, 0, 0.088, -0.04), C(0.022, -0.14, -0.42, 0.05), B(0.028, 0.095, 0.04, 0, -0.022, 0.022, 0.3), B(0.024, 0.15, 0.05, 0, -0.05, -0.085, -0.16), C(0.014, 0.06, 0.3, 0.05), B(0.034, 0.1, 0.11, 0, 0.022, 0.3), B(0.006, 0.026, 0.04, 0, 0.002, -0.03)]); }
  else { add(steel, [C(0.009, -0.16, -0.34, 0.045), B(0.008, 0.008, 0.2, 0.012, 0.03, 0.16), B(0.008, 0.008, 0.2, -0.012, 0.03, 0.16), B(0.034, 0.07, 0.012, 0, 0.01, 0.26)]); add(poly, [B(0.04, 0.06, 0.24, 0, 0.04, -0.04), B(0.028, 0.095, 0.04, 0, -0.022, 0.02, 0.25), B(0.022, 0.19, 0.036, 0, -0.085, -0.075), B(0.006, 0.026, 0.04, 0, 0.002, -0.025)]); }
  return g;
}

export function buildArms(scene, sound, H) {
  const poly = plain(0x1b1c1e, { rough: 0.7, metal: 0.1 });
  // the board and its pegs
  const peg = [];
  for (const k of KINDS) for (const d of k.len > 0.3 ? [-k.len * 0.55, 0.05] : [-0.03]) peg.push(new THREE.CylinderGeometry(0.006, 0.006, 0.07, 6).rotateZ(Math.PI / 2).translate(BOARD.x - 0.02, k.at[0] - (k.len > 0.3 ? 0.012 : 0.02), BOARD.z + k.at[1] + d));
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.0, 1.3), H.wood); board.position.set(ROOM.x1 - 0.012, 1.6, BOARD.z); board.receiveShadow = true;
  scene.add(board, new THREE.Mesh(mergeGeometries(peg), H.steel));
  const guns = KINDS.map((k, i) => { const g = shape(k, H.steel, poly, H.wood); scene.add(g); return { k, i, g, home: new THREE.Vector3(BOARD.x - 0.03, k.at[0], BOARD.z + k.at[1] + (k.len > 0.3 ? -k.len * 0.2 : 0)), mag: -1, chamber: false, where: 'board', floor: new THREE.Vector3(), cool: 0, kick: 0, fore: false, shots: 0 }; });
  // the bookshelf's middle shelf: a stack of five boxes for each gun, and five of shells
  const boxG = new THREE.BoxGeometry(0.15, 0.048, 0.1), stacks = [{ id: 'shells', cal: '12 GA', per: '25 SHELLS', col: '#9c1f1a' }, ...KINDS].map((k, s) => {
    const label = canvasTex(96, 32, (c) => { c.fillStyle = k.col; c.fillRect(0, 0, 96, 32); c.fillStyle = '#f1e2b0'; c.font = 'bold 15px sans-serif'; c.textAlign = 'center'; c.fillText(k.cal, 48, 15); c.font = '8px sans-serif'; c.fillText(k.per, 48, 26); });
    const mat = new THREE.MeshStandardMaterial({ map: label, roughness: 0.8 }), x = SHELF.x - 0.44 + s * 0.176, boxes = [];
    for (let j = 0; j < 5; j++) { const m = new THREE.Mesh(boxG, mat); m.position.set(x + ((j * 7 + s) % 3 - 1) * 0.004, SHELF.y + 0.024 + j * 0.049, SHELF.z + 0.03); m.rotation.y = ((j * 5 + s) % 3 - 1) * 0.03; m.castShadow = true; scene.add(m); boxes.push(m); }
    return { id: k.id, boxes, left: 5, at: new THREE.Vector3(x, SHELF.y + 0.14, SHELF.z + 0.03) };
  });
  const magG = new THREE.BoxGeometry(0.02, 0.11, 0.034), inHand = new THREE.Mesh(magG, poly); inHand.visible = false; scene.add(inHand);
  const fire = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.2, 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.85, depthWrite: false, fog: false })); fire.visible = false; scene.add(fire);
  const A = { guns, stacks, held: null, pouch: Object.fromEntries(KINDS.map((k) => [k.id, 0])), magHand: false, act: 0, fireT: 0 };
  const status = (G) => H.say(G.k.name + ' · ' + (G.k.spin ? Math.max(0, G.mag) + ' IN THE CYLINDER' : (G.chamber ? 'READY · ' : G.mag > 0 ? 'RACK IT · ' : '') + (G.mag < 0 ? 'NO MAGAZINE' : G.mag + ' IN THE MAGAZINE')) + ' · ' + A.pouch[G.k.id] + ' ON YOU');
  // a box off its stack: three magazines' worth onto your belt (the shells go to the shotgun's own count)
  const take = (st) => { if (st.left <= 0) return false; st.boxes[--st.left].visible = false; sound.action('shell'); if (st.id === 'shells') H.takeShells(); else { A.pouch[st.id] += MAGS; H.say(KINDS.find((k) => k.id === st.id).name + ' · ' + A.pouch[st.id] + ' MAGAZINES ON YOU'); } return true; };
  const fill = (G) => { G.mag = G.k.cap; if (G.k.spin) G.chamber = true; sound.action('fwd'); H.pulse('left', 0.6, 30); H.pulse('right', 0.3, 20); status(G); };
  const rack = (G) => { if (G.k.spin || G.mag <= 0 || G.chamber) return false; G.mag--; G.chamber = true; sound.action('back'); setTimeout(() => sound.action('fwd'), 110); H.pulse('left', 0.7, 40); status(G); return true; };
  function shoot(G, eye) {
    if (G.cool > 0) return false;
    if (!G.chamber || (G.k.spin && G.mag <= 0)) { sound.action('dry'); G.cool = 0.15; return false; }
    const mz = _a.set(0, 0.05, -G.k.len).applyQuaternion(G.g.quaternion).add(G.g.position).clone(), o = eye ? eye.pos.clone() : mz, d = _b.set(0, 0, -1).applyQuaternion(eye ? eye.quat : G.g.quaternion).add(_a.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(2 * G.k.spread)).normalize().clone();
    sound.shot(...G.k.snd); H.flash(mz); fire.visible = true; fire.position.copy(mz); fire.quaternion.copy(G.g.quaternion); A.fireT = 0.05;
    H.pulse('right', Math.min(1, 0.5 + G.k.kick * 0.5), 60 + G.k.kick * 60); if (G.fore) H.pulse('left', 0.5, 60);
    H.land(o, d); G.shots++; G.kick = G.k.kick;
    if (G.k.spin) { G.mag--; G.chamber = G.mag > 0; } else if (G.mag > 0) G.mag--; else G.chamber = false;
    G.cool = G.k.bolt || (G.k.rate ? 1 / G.k.rate : 0.12);
    if (G.k.bolt) { setTimeout(() => sound.action('back'), 300); setTimeout(() => sound.action('fwd'), 600); }
    if (!G.chamber) status(G);
    return true;
  }
  const put = (G, R) => { A.held = null; G.fore = false; A.magHand = false; if (!R || R.distanceTo(G.home) < 0.6) G.where = 'board'; else { G.where = 'floor'; G.floor.set(Math.min(ROOM.x1 - 0.2, R.x), 0.03, R.z); } };
  A.drop = () => { if (A.held !== null) put(guns[A.held]); };
  A.reset = () => { for (const st of stacks) { st.left = 5; for (const m of st.boxes) m.visible = true; } };
  A.shoot = (fromEye) => A.held !== null && shoot(guns[A.held], fromEye ? A.eye : undefined);
  // inp as the shotgun's; other: the shotgun is in the hand
  A.update = (dt, inp, other) => {
    const R = inp.R, L = inp.L; A.eye = inp.head;
    if (A.fireT > 0) { A.fireT -= dt; if (A.fireT <= 0) fire.visible = false; }
    for (const G of guns) { G.cool = Math.max(0, G.cool - dt); G.kick = Math.max(0, G.kick - dt * 7); }
    const G = A.held === null ? null : guns[A.held];
    if (inp.vr) {
      if (!G && !other && R.gripDown) { let best = null, bd = 0.3; for (const g of guns) { const d = R.pos.distanceTo(g.g.position); if (d < bd) { bd = d; best = g; } } if (best) { A.held = best.i; best.where = 'hand'; status(best); } }
      else if (G && R.gripUp) put(G, R.pos);
      else if (G) {
        const g = G.g; g.position.copy(R.pos);
        _a.copy(L.pos).sub(R.pos); _b.set(0, 0, -1).applyQuaternion(g.quaternion); const along = _a.dot(_b), off = _a.addScaledVector(_b, -along).length();
        // the off hand: on the fore-end it steadies the barrel; at the back of the action it racks; at a box or the hip it takes a magazine
        if (L.gripDown && !A.magHand) {
          if (!G.chamber && !G.k.spin && G.mag > 0 && along > -0.12 && along < 0.14 && off < 0.13) rack(G);
          else if (G.k.two && along > 0.16 && along < G.k.len && off < 0.16) G.fore = true;
          else { const st = stacks.find((s) => s.id === G.k.id); _a.copy(L.pos).sub(inp.head.pos); if (L.pos.distanceTo(st.at) < 0.3) take(st); if (A.pouch[G.k.id] > 0 && (L.pos.distanceTo(st.at) < 0.3 || (_a.y < -0.3 && _a.y > -1.0 && Math.hypot(_a.x, _a.z) < 0.45))) { A.pouch[G.k.id]--; A.magHand = true; H.pulse('left', 0.3, 15); } }
        }
        if (!L.grip) { G.fore = false; if (A.magHand) { A.magHand = false; A.pouch[G.k.id]++; } }
        if (G.fore) { _m.lookAt(R.pos, L.pos, UP); g.quaternion.setFromRotationMatrix(_m).multiply(_q.setFromAxisAngle(_b.set(1, 0, 0), -0.06 + G.kick * 0.05)); }
        else g.quaternion.copy(R.quat).multiply(_q.setFromAxisAngle(_b.set(1, 0, 0), -0.55 + G.kick * 0.18));
        if (A.magHand && L.pos.distanceTo(_a.set(0, -0.07, G.k.id === 'pistol' || G.k.spin ? 0.01 : -0.08).applyQuaternion(g.quaternion).add(g.position)) < 0.1) { A.magHand = false; fill(G); }
        if (R.trigDown || (G.k.rate && R.trig)) shoot(G);
      }
      // empty handed at the shelf: a box of whatever is there
      if (!G && L.gripDown) for (const st of stacks) if (L.pos.distanceTo(st.at) < 0.16) { take(st); break; }
      inHand.visible = A.magHand; if (A.magHand) { inHand.position.copy(L.pos); inHand.quaternion.copy(L.quat); }
    } else if (inp.screen) {
      const sc = inp.screen, dB = Math.hypot(inp.feet.x - BOARD.x, inp.feet.z - BOARD.z), by = dB < 1.5 && dB < Math.hypot(inp.feet.x - H.rack.x, inp.feet.z - H.rack.z); A.near = by;
      // E at the board: the next gun down the board, then none
      if (sc.use && !other && by) { const n = A.held === null ? 0 : A.held + 1; A.drop(); if (n < guns.length) { A.held = n; guns[n].where = 'hand'; status(guns[n]); } }
      else if (G) {
        const g = G.g; g.quaternion.copy(inp.head.quat).multiply(_q.setFromAxisAngle(_b.set(1, 0, 0), G.kick * 0.12));
        g.position.copy(_a.set(0.17, -0.17 - (A.act > 0 ? 0.04 : 0), G.k.len > 0.3 ? -0.3 : -0.42).applyQuaternion(inp.head.quat).add(inp.head.pos));
        // R: a box off the shelf if you have none, a magazine in, racked
        if (A.act > 0) { A.act -= dt; if (A.act <= 0) { A.pouch[G.k.id]--; G.mag = G.k.cap; G.chamber = G.k.spin || G.chamber; sound.action('fwd'); if (!G.chamber) rack(G); else status(G); } }
        else if (sc.reload) { if (!A.pouch[G.k.id]) take(stacks.find((s) => s.id === G.k.id)); if (A.pouch[G.k.id] > 0) { A.act = 0.6; sound.action('back'); } else H.say('NO MORE ON THE SHELF'); }
        else if (sc.fire || (G.k.rate && sc.hold)) shoot(G, inp.head);
      }
      inHand.visible = false;
    }
    for (const g of guns) if (g.i !== A.held) { if (g.where === 'board') { g.g.position.copy(g.home); g.g.rotation.set(0, 0, 0); } else { g.g.position.copy(g.floor); g.g.rotation.set(0, 0.7, Math.PI / 2); } }
  };
  return A;
}
