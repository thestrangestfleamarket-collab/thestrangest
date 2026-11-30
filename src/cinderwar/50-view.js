// CINDERWAR: the war drawn with CINDERWATCH's kits and effects: units posed from the simulation, buildings and mines as models, shots, what the events look and sound like, the camera and the lights that follow it
const XR = { on: false, ar: false };
const CAM = { yaw: PI / 4, elev: 40 * PI / 180, dist: 95, x: 34, y: 0, z: 34, zoom: 1, tx: 34, tz: 34, tzoom: 1, base: 30, aspect: 1.6 };
const _cr = new THREE.Vector3(), _cu = new THREE.Vector3(), _cd = new THREE.Vector3(), _ct = new THREE.Vector3();
const V = { S: null, L: null, land: null, bm: new Map(), mm: [], ems: [], me: 0, emT: 0, shadowAt: [1e9, 1e9, 0], cannon: null, pick: null, sack: null };

function applyCamera() {
  const cam = R.cam, e = CAM.elev, sy = Math.sin(CAM.yaw), cy = Math.cos(CAM.yaw);
  _cd.set(Math.cos(e) * sy, Math.sin(e), Math.cos(e) * cy); _cr.set(cy, 0, -sy); _cu.set(-Math.sin(e) * sy, Math.cos(e), -Math.sin(e) * cy);
  const aspect = R.dw / R.dh, vh = CAM.base / CAM.zoom; CAM.aspect = aspect;
  R.px = vh / R.ih; R.viewW = vh * aspect; R.viewH2 = vh; R.dofScale = 1 / CAM.zoom;
  _ct.set(CAM.x, CAM.y, CAM.z).addScaledVector(_cr, FX.shakeX).addScaledVector(_cu, FX.shakeY);
  const u = _ct.dot(_cr), v = _ct.dot(_cu), us = Math.round(u / R.px) * R.px, vs = Math.round(v / R.px) * R.px;
  R.sub.set((u - us) / R.px, (v - vs) / R.px); R.ditherOfs.set(((Math.round(us / R.px) % 8) + 8) % 8, ((Math.round(vs / R.px) % 8) + 8) % 8);
  _ct.addScaledVector(_cr, us - u).addScaledVector(_cu, vs - v);
  cam.left = -vh * aspect / 2; cam.right = vh * aspect / 2; cam.top = vh / 2; cam.bottom = -vh / 2; cam.near = 1; cam.far = 240;
  cam.position.copy(_ct).addScaledVector(_cd, CAM.dist); cam.up.set(0, 1, 0); cam.lookAt(_ct); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  R.focusZ = CAM.dist; R.dofD = 40;
}
function updateCamera(dt) {
  const lim = WAR.HALF - 2; CAM.tx = clamp(CAM.tx, -lim, lim); CAM.tz = clamp(CAM.tz, -lim, lim); CAM.tzoom = clamp(CAM.tzoom, .34, 2.4);
  CAM.x = damp(CAM.x, CAM.tx, 14, dt); CAM.z = damp(CAM.z, CAM.tz, 14, dt); CAM.zoom = damp(CAM.zoom, CAM.tzoom, 10, dt);
  CAM.y = damp(CAM.y, V.L ? V.L.heightAt(CAM.x, CAM.z) : 0, 3, dt);
  const m = LT.moon, mp = V.L.bio.moonPos, sx = Math.round(CAM.x / 3) * 3, sz = Math.round(CAM.z / 3) * 3, half = clamp(Math.max(R.viewW || 40, (R.viewH2 || 30) / Math.sin(CAM.elev)) * .62, 22, 70);
  if (sx !== V.shadowAt[0] || sz !== V.shadowAt[1] || Math.abs(half - V.shadowAt[2]) > 2) {
    V.shadowAt = [sx, sz, half]; m.target.position.set(sx, 0, sz); m.position.set(sx + mp[0] * 1.6, mp[1] * 1.6, sz + mp[2] * 1.6); m.target.updateMatrixWorld();
    const c = m.shadow.camera; c.left = -half; c.right = half; c.top = half; c.bottom = -half; c.near = 5; c.far = 220; c.updateProjectionMatrix(); LT.shadowsAt = -1;
  }
}
function sfx(name, x, z, gain = 1, p = 0) {
  if (!AU.ready) return;
  const dx = x - CAM.x, dz = z - CAM.z, u = dx * Math.cos(CAM.yaw) - dz * Math.sin(CAM.yaw), d = Math.hypot(dx, dz), far = (R.viewW || 40) * .75;
  if (d > far * 1.6) return;
  AU.play(name, clamp(u / ((R.viewW || 40) * .5), -1, 1) * .75, gain * clamp(1.15 - d / far * .6, .25, 1) * (.6 + .4 * Math.min(1, CAM.zoom)), p);
}
function inView(x, z, pad = 2) { const dx = x - CAM.x, dz = z - CAM.z, u = dx * _cr.x + dz * _cr.z, v = dx * _cu.x + dz * _cu.z; return Math.abs(u) < R.viewW / 2 + pad && Math.abs(v) < R.viewH2 / 2 + pad + 3; }

function growBatch(b, cap) {
  if (b.cap >= cap) return; const old = b.mesh, geo = old.geometry; R.scene.remove(old);
  const m = b.mesh = new THREE.InstancedMesh(geo, MAT.inst, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
  b.flash = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); b.flash.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aFlash', b.flash);
  m.frustumCulled = false; m.castShadow = old.castShadow; m.receiveShadow = true; m.count = 0; b.cap = cap; R.scene.add(m); old.dispose();
}
function initWarKits() {
  const C2 = WAR.CAP + 10, I = KIT.item;
  for (const kit of [KIT.foot, KIT.skel]) for (const k in kit) growBatch(kit[k], k === 'uArm' || k === 'lArm' || k === 'uLeg' || k === 'lLeg' ? C2 * 2 : C2);
  for (const k in KIT.ogre) growBatch(KIT.ogre[k], /Arm|Leg/.test(k) ? 80 : 40);
  for (const k in KIT.golem) growBatch(KIT.golem[k], /Arm|Leg/.test(k) ? 60 : 30);
  for (const [k, n] of [['blade', C2], ['sword', C2], ['helm', C2], ['plate', 60], ['bow', C2], ['shieldH', C2], ['shieldR', C2], ['club', 40], ['greatsword', 40], ['stick', C2], ['hood', C2]]) if (I[k]) growBatch(I[k], n);
  growBatch(KIT.arrow, 200); growBatch(KIT.shell, 40);
  V.cannon = new PartBatch(S => {
    const w = COL.woodD, ir = COL.iron;
    S.box(.5, .16, .95, 0, .34, -.05, COL.wood, { l: L_WOOD }); S.box(.12, .12, .8, 0, .2, -.5, w, { l: L_WOOD, r: [.35, 0, 0] });
    for (const s of [-1, 1]) { S.cyl(.34, .09, s * .36, .34, .05, w, { n: 10, l: L_WOOD, r: [0, 0, HPI] }); S.cyl(.1, .12, s * .37, .34, .05, ir, { n: 6, l: L_METAL, r: [0, 0, HPI] }); }
    S.cyl(.15, 1.05, 0, .62, .2, mulC(ir, 1.2), { n: 8, l: L_METAL, rough: .45, r: [HPI - .22, 0, 0], rt: .8 }); S.cyl(.18, .14, 0, .52, -.26, COL.ironL, { n: 8, l: L_METAL, r: [HPI - .22, 0, 0] }); S.cyl(.17, .08, 0, .73, .68, COL.brass, { n: 8, l: L_METAL, r: [HPI - .22, 0, 0], rough: .4 });
  }, 30, { rad: .4 });
  V.sack = new PartBatch(S => { S.ico(.13, 0, 0, 0, mulC(COL.gold, 1.2), { sc: [1, .8, 1], l: L_METAL, rough: .35, emis: .12 }); S.ico(.07, .08, .07, .03, COL.gold, { l: L_METAL, rough: .3, emis: .2 }); }, C2, { rad: .1, shadow: false });
}
const _vm = new THREE.Matrix4(), _vq = new THREE.Quaternion(), _vp = new THREE.Vector3(), _vs = new THREE.Vector3(1, 1, 1), HORDE_TINT = [.92, .84, .7];
function rigUnit(r) {
  const t = r.type, I = KIT.item;
  if (r.side === 0) {
    if (t === 'siege') { _vm.compose(_vp.set(r.x, r.y, r.z), _vq.setFromAxisAngle(_upv, r.yaw), _vs.set(1, 1, 1)); if (r.atk >= 0 && r.atk < .4) _vm.multiply(_M[20].makeTranslation(0, 0, -.18 * Math.sin(r.atk / .4 * PI))); V.cannon.put(_vm, r.flash, null); return _vm; }
    r.weapon = t === 'worker' ? I.stick : t === 'knight' ? I.greatsword : t === 'archer' ? null : I.blade; r.shield = t === 'sword' ? I.shieldH : null; r.helm = t === 'sword' || t === 'knight'; r.plate = t === 'knight'; r.heavy = t === 'knight'; r.bow = t === 'archer'; r.wScale = t === 'knight' ? .78 : 1;
    return rigHuman(KIT.foot, SPEC.foot, r);
  }
  if (t === 'siege') { r.heavy = true; return rigHuman(KIT.golem, SPEC.golem, r); }
  if (t === 'knight') { r.weapon = I.club; r.wScale = 1.15; r.heavy = true; return rigHuman(KIT.ogre, SPEC.ogre, r); }
  r.weapon = t === 'worker' ? I.stick : t === 'archer' ? null : I.sword; r.shield = t === 'sword' ? I.shieldR : null; r.bow = t === 'archer'; r.hood = t === 'archer'; r.shamble = t === 'worker'; r.tint = t === 'worker' ? HORDE_TINT : null;
  return rigHuman(KIT.skel, SPEC.skel, r);
}
const SCALE = { worker: [.86, .86], sword: [1, 1], archer: [.96, .98], knight: [1.22, 1.3], siege: [1.15, 1.5] };
function drawUnit(u, a, t) {
  const x = lerp(u.px, u.x, a), z = lerp(u.pz, u.z, a); if (!inView(x, z)) { u.seen = false; return; } u.seen = true;
  const r = u.r || (u.r = { type: u.type, side: u.owner, scale: SCALE[u.type][u.owner] * (.96 + .08 * ((u.id * 37) % 10) / 10), flinch: 0, pitch: 0 });
  r.x = x; r.z = z; r.y = V.L.heightAt(x, z); r.yaw = u.yaw; r.ph = u.ph; r.mv = u.mv; r.atk = u.atk; r.flash = u.flash; r.draw = u.def.proj === 'arrow' && u.atk >= 0 ? (u.atk < .42 ? u.atk / .42 : 0) : 0;
  const w = V.L.waterAt(x, z); if (w > r.y) r.y = Math.max(r.y, w - .55);
  rigUnit(r);
  if (u.carry) { _vm.compose(_vp.set(x, r.y + 1.05 * r.scale, z), _vq.setFromAxisAngle(_upv, u.yaw), _vs.set(1, 1, 1)); V.sack.put(_vm, 0, null); }
  if (u.owner === 1 && u.type !== 'siege') { const c = u.type === 'knight' ? [3.2, 2.6, 1.6] : [3.4, .9, .2]; FX.add.push(x, r.y + (u.type === 'knight' ? 1.32 : 1.3) * r.scale, z, .5 * r.scale, .5 * r.scale, 0, 0, c[0] * .25, c[1] * .25, c[2] * .25, .7, 2, 0, 0, 0); }
}

function towerSoup(kind, lvl, sc) { const bp = blueprint(kind, lvl), M = new Soup(); for (const p of bp.pieces) M.merge(p.soup, { p: [0, p.y * sc, 0], s: sc, ao: [0, 1.0, .72] }); return { soup: M, flame: bp.mounts.flame ? bp.mounts.flame.map(v => v * sc) : null, top: bp.mounts.top * sc }; }
function withPalette(side, fn) {
  if (!side) return fn(); const keep = Object.assign({}, COL), swap = { stone: 'basalt', stoneL: 'basaltL', wood: 'woodD', woodL: 'boneD', woodD: 'bark', clothB: 'clothR', thatch: 'ash', slate: 'iron' };
  for (const k in swap) COL[k] = keep[swap[k]]; COL.stoneD = mulC(keep.basalt, .7);
  try { return fn(); } finally { Object.assign(COL, keep); }
}
function buildingSoup(type, side, size) {
  return withPalette(side, () => {
    const S = new Soup(), st = COL.stone, sl = COL.stoneL, sd = COL.stoneD, rng = makeRng(type.length * 31 + side * 7 + 5), cloth = side ? COL.clothR : COL.clothB; let flame = null, top = 3;
    if (type === 'keep') {
      const w = 3.9; S.box(w, 1.5, w, 0, .75, 0, st, { l: L_MASON }); S.box(w + .3, .3, w + .3, 0, .15, 0, sd, { l: L_MASON });
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { S.cyl(.7, 2.7, a * w / 2, 1.35, b * w / 2, sl, { n: 8, l: L_MASON }); S.cyl(.84, .3, a * w / 2, 2.8, b * w / 2, st, { n: 8, l: L_MASON }); for (let k = 0; k < 8; k += 2) S.box(.3, .32, .26, a * w / 2 + Math.cos(k * .785) * .7, 3.1, b * w / 2 + Math.sin(k * .785) * .7, sl, { l: L_MASON, r: [0, -k * .785, 0] }); S.cone(.72, side ? 1.5 : 1.0, a * w / 2, side ? 3.9 : 3.6, b * w / 2, side ? COL.iron : COL.slate, { n: 8, l: L_SLATE }); }
      for (let k = -3; k <= 3; k += 2) for (const [ax, az] of [[1, 0], [0, 1]]) for (const sg of [-1, 1]) S.box(ax ? .28 : .4, .34, ax ? .4 : .28, ax ? sg * w / 2 : k * .5, 1.67, ax ? k * .5 : sg * w / 2, sl, { l: L_MASON });
      S.box(2.2, 2.6, 2.2, 0, 2.8, 0, st, { l: L_MASON }); S.box(2.5, .3, 2.5, 0, 4.2, 0, sl, { l: L_MASON }); for (let k = 0; k < 8; k++) { const a = k * .785; S.box(.34, .36, .3, Math.cos(a) * 1.15, 4.5, Math.sin(a) * 1.15, sl, { l: L_MASON, r: [0, -a, 0] }); }
      S.box(.9, 1.2, .2, 0, .6, w / 2 + .02, COL.woodD, { l: L_WOOD }); S.box(1.1, .14, .24, 0, 1.25, w / 2 + .02, sd, { l: L_MASON });
      S.cyl(.06, 2.2, 0, 5.4, 0, COL.woodD, { n: 5, l: L_WOOD }); clothPanel(S, { x0: .06, x1: 1.0, yTop: 6.4, len: .75, z: 0, col: cloth, col2: COL.gold, rng, nx: 5, ny: 4, sway: .5, rag: .1 });
      flame = [0, 4.45, 0]; top = 6.5;
    } else if (type === 'barracks') { const t = towerSoup('guard', 2, 1.45); S.merge(t.soup, {}); flame = t.flame; top = t.top; }
    else if (type === 'tower') { const t = towerSoup('archer', 1, 1.0); S.merge(t.soup, {}); flame = t.flame; top = t.top; }
    else if (type === 'hall') {
      const w = 3.3, d = 2.7; S.box(w, 1.5, d, 0, .75, 0, st, { l: L_MASON }); S.box(w + .25, .25, d + .25, 0, .12, 0, sd, { l: L_MASON });
      for (const sg of [-1, 1]) { S.quad([-w / 2 - .2, 1.5, sg * (d / 2 + .25)], [w / 2 + .2, 1.5, sg * (d / 2 + .25)], [w / 2 + .2, 2.9, 0], [-w / 2 - .2, 2.9, 0], side ? COL.iron : COL.slate, L_SLATE, .8); S.quad([-w / 2 - .2, 1.5, sg * (d / 2 + .25)], [-w / 2 - .2, 2.9, 0], [w / 2 + .2, 2.9, 0], [w / 2 + .2, 1.5, sg * (d / 2 + .25)], side ? COL.iron : COL.slate, L_SLATE, .8); }
      for (const sg of [-1, 1]) { S.tri([sg * w / 2, 1.5, -d / 2], [sg * w / 2, 1.5, d / 2], [sg * w / 2, 2.85, 0], sl, L_MASON, .9); S.tri([sg * w / 2, 1.5, d / 2], [sg * w / 2, 1.5, -d / 2], [sg * w / 2, 2.85, 0], sl, L_MASON, .9); }
      S.box(.7, 3.6, .7, w / 2 - .5, 1.8, -d / 2 + .5, sd, { l: L_MASON }); S.box(.86, .2, .86, w / 2 - .5, 3.65, -d / 2 + .5, sl, { l: L_MASON });
      S.box(1.0, 1.15, .2, -.3, .58, d / 2 + .02, COL.woodD, { l: L_WOOD }); S.box(.5, .5, .5, -w / 2 - .5, .25, .6, COL.iron, { l: L_METAL, rough: .5 }); S.box(.8, .12, .5, -w / 2 - .5, .56, .6, COL.ironL, { l: L_METAL, rough: .4 });
      PROP.barrel(S, w / 2 + .45, 0, .7, 1, rng); PROP.crate(S, w / 2 + .5, 0, -.1, .5, rng, .3);
      flame = [w / 2 - .5, 3.75, -d / 2 + .5]; top = 3.9;
    } else {
      const w = 2.4; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) S.box(.18, 1.7, .18, a * w / 2, .85, b * w / 2, COL.woodD, { l: L_WOOD });
      S.box(w, .12, w, 0, .1, 0, COL.wood, { l: L_WOOD }); S.box(w + .1, 1.0, .1, 0, .6, -w / 2, COL.wood, { l: L_WOOD }); for (const sg of [-1, 1]) S.box(.1, 1.0, w, sg * w / 2, .6, 0, COL.wood, { l: L_WOOD });
      for (const sg of [-1, 1]) { S.quad([-w / 2 - .25, 1.7, sg * (w / 2 + .3)], [w / 2 + .25, 1.7, sg * (w / 2 + .3)], [w / 2 + .25, 2.5, 0], [-w / 2 - .25, 2.5, 0], COL.thatch, L_THATCH, .95); S.quad([-w / 2 - .25, 1.7, sg * (w / 2 + .3)], [-w / 2 - .25, 2.5, 0], [w / 2 + .25, 2.5, 0], [w / 2 + .25, 1.7, sg * (w / 2 + .3)], COL.thatch, L_THATCH, .95); }
      PROP.barrel(S, -.6, .16, -.4, 1.1, rng); PROP.barrel(S, -.1, .16, -.6, 1, rng); PROP.crate(S, .6, .16, -.3, .6, rng, .2); PROP.crate(S, .55, .76, -.3, .42, rng, .7); PROP.crate(S, .2, .16, .5, .5, rng, 1.1);
      S.box(.34, .3, .3, -.6, .3, .6, COL.gold, { l: L_METAL, rough: .35, emis: .08 }); flame = [w / 2 + .1, 1.9, w / 2 + .1]; top = 2.6;
    }
    return { soup: S, flame, top };
  });
}
function addBuildingModel(b) {
  const m = buildingSoup(b.type, b.owner, b.size), S = m.soup, g = new THREE.Group(), h = b.y - b.lo + .5, w = b.size - .25;
  S.box(w, h, w, 0, -h / 2 + .02, 0, mulC(b.owner ? COL.basalt : COL.stoneD, .9), { l: L_MASON });
  const mesh = new THREE.Mesh(S.build(), MAT.world); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); g.position.set(b.x, b.y, b.z); g.rotation.y = b.owner ? PI : 0; V.land.add(g);
  const sg = b.owner ? -1 : 1, o = { g, mesh, top: m.top, flame: null, fires: [], em: null, hpSeen: 1 };
  if (m.flame) { const fx = b.x + m.flame[0] * sg, fy = b.y + m.flame[1], fz = b.z + m.flame[2] * sg; o.flame = addFlame({ x: fx, y: fy, z: fz, size: b.type === 'keep' ? 1.0 : .55, layers: b.type === 'keep' ? 2 : 1, embers: b.type === 'keep' ? 1.2 : .5, glow: 1, on: 0, smoke: b.type === 'hall' ? 3 : 0 }); o.em = { alive: true, on: 0, x: fx, y: fy + .3, z: fz, r: 1, g: b.owner ? .4 : .56, b: b.owner ? .2 : .26, I: b.type === 'keep' ? 170 : 80, range: b.type === 'keep' ? 20 : 12, seed: b.id * 1.7 }; V.ems.push(o.em); }
  V.bm.set(b.id, o); LT.shadowsAt = -1; return o;
}
function dropBuildingModel(id) { const o = V.bm.get(id); if (!o) return; V.land.remove(o.g); o.mesh.geometry.dispose(); removeFlame(o.flame); for (const f of o.fires) removeFlame(f); if (o.em) { o.em.alive = false; const i = V.ems.indexOf(o.em); if (i >= 0) V.ems.splice(i, 1); } V.bm.delete(id); LT.shadowsAt = -1; }
function buildMines() {
  for (const m of V.S.mines) {
    const S = new Soup(), rng = makeRng(m.id * 91 + 3); soupRng = makeRng(m.id * 17 + 9);
    for (let k = 0; k < 6; k++) { const a = k * 1.05 + rng(), r = rng.range(.35, .7); S.rock(r, Math.cos(a) * .75, r * .3, Math.sin(a) * .75, mixC(COL.stoneD, COL.stone, rng())); }
    S.rock(.85, 0, .4, 0, mixC(COL.stoneD, COL.stoneL, .5), { sq: .9 });
    for (let k = 0; k < 9; k++) { const a = rng() * TAU, r = rng.range(.1, .95), h = rng.range(.35, .9); S.cone(.13, h, Math.cos(a) * r, .55 + h * .3 - r * .25, Math.sin(a) * r, mulC(COL.gold, 1.25), { n: 5, l: L_METAL, rough: .25, emis: .22, r: [rng.range(-.5, .5), rng() * 3, rng.range(-.5, .5)] }); }
    const mesh = new THREE.Mesh(S.build(), MAT.world); mesh.castShadow = mesh.receiveShadow = true; mesh.position.set(m.x, m.y - .05, m.z); V.land.add(mesh); V.mm[m.id] = mesh;
  }
}
function startView(S, L, me) {
  V.S = S; V.L = L; V.me = me; V.land = buildLandMesh(L); R.scene.add(V.land); buildMines();
  FX.groundAt = L.heightAt; LT.beaconOn = 0; LT.beacon.castShadow = false; LT.beaconPos = null; LT.envSrc = []; LT.envK = 0; LT.emitters = [];
  setBiomeLook({ bio: L.bio, mirrored: false }, true);
  for (const l of [LOOK.cur, LOOK.to]) { const n = [.6, .67, .82]; for (let i = 0; i < 3; i++) { l.hs[i] = lerp(l.hs[i], n[i], .6); l.mc[i] = lerp(l.mc[i], .85, .4); } l.hi[0] *= 2.3; l.mi[0] *= 1.9; l.fi[0] *= 1.6; l.mist[2] *= .45; l.grade[1] *= 1.1; }
  if (L.bio.wat[0] === 3) { SH.uWat.value.set(0, .6, .8, 0); SH.uWatA.value.set(.012, .05, .05); }
  for (const b of S.builds) addBuildingModel(b);
  const k = S.builds.find(b => b.owner === me && b.type === 'keep'); UI.home(); CAM.x = CAM.tx; CAM.z = CAM.tz; CAM.tzoom = CAM.zoom = .8;
}
const _shp = [0, 0, 0], _shd = [0, 0, 0];
function shotPos(s, t, out) { const d = Math.hypot(s.tx - s.x0, s.tz - s.z0), h = d * (s.kind === 'shell' ? .3 : .1) + .2, y0 = V.L.heightAt(s.x0, s.z0) + s.y0, y1 = V.L.heightAt(s.tx, s.tz) + .7; out[0] = lerp(s.x0, s.tx, t); out[2] = lerp(s.z0, s.tz, t); out[1] = lerp(y0, y1, t) + 4 * h * t * (1 - t); return out; }
function playEvents(S) {
  const H = V.L.heightAt;
  for (const e of S.events) {
    const t = e.t;
    if (t === 'shoot') { if (e.kind === 'shell') { const y = H(e.e.x, e.e.z) + .8; sfx('cannon', e.e.x, e.e.z, .9); lightFlash(e.e.x, y + .5, e.e.z, 0xffb060, 160, .2, 12); for (let k = 0; k < 5; k++) fxSmoke(e.e.x + Math.sin(e.e.yaw) * .8, y, e.e.z + Math.cos(e.e.yaw) * .8, Math.sin(e.e.yaw) * rr(.5, 2), rr(.3, 1), Math.cos(e.e.yaw) * rr(.5, 2), rr(.8, 1.6), rr(.3, .5), 1, .3, .28, .26, .5, { drag: 1.6 }); } else sfx('bow', e.e.x, e.e.z, .55); }
    else if (t === 'hit') { const o = e.on, y = H(o.x, o.z) + (o.u ? .8 : 1.2), dx = o.x - e.e.x, dz = o.z - e.e.z, l = Math.hypot(dx, dz) || 1; if (inView(o.x, o.z)) fxSparks(o.x - dx / l * o.rad * .7, y, o.z - dz / l * o.rad * .7, o.u ? 4 : 7, 3, 2.4, 1.6, .7, { size: .05 }); sfx(e.e.def.bld > 1 ? 'bossStep' : (e.e.id + S.tick) % 3 ? 'clash' : 'slash', o.x, o.z, .55); if (!o.u && e.e.def.bld > 1) fxDust(o.x, y - .6, o.z, 3, .8); }
    else if (t === 'thud') { sfx('arrowHit', e.x, e.z, .5); if (e.on && inView(e.x, e.z)) fxSparks(e.x, H(e.x, e.z) + .9, e.z, 3, 2.2, 2.2, 1.2, .4, { size: .04 }); }
    else if (t === 'boom') { fxExplosion(e.x, H(e.x, e.z) + .1, e.z, .8); sfx('explode', e.x, e.z, .9); FX.shake = Math.min(FX.shake, inView(e.x, e.z) ? .5 : 0); }
    else if (t === 'die') { const u = e.e, r = u.r; if (r && u.seen) { const by = e.by, dx = by && !by.dead ? u.x - by.x : 0, dz = by && !by.dead ? u.z - by.z : 0, l = Math.hypot(dx, dz) || 1; shatter(rigUnit, r, [dx / l * 1.6, .8, dz / l * 1.6], { spread: .9, life: .9 }); fxDust(u.x, r.y + .1, u.z, 3, .5, { a: .35 }); } sfx(u.owner ? 'boneRattle' : 'footmanDie', u.x, u.z, .75); }
    else if (t === 'raze') { const b = e.e, y = H(b.x, b.z); for (let k = 0; k < 4; k++) fxExplosion(b.x + rr(-1, 1) * b.size * .35, y + rr(.3, 2), b.z + rr(-1, 1) * b.size * .35, b.type === 'keep' ? 1.6 : 1); fxDust(b.x, y, b.z, 14, b.size * .8, { speed: 3 }); sfx('crumble', b.x, b.z, 1); sfx('explode', b.x, b.z, 1); dropBuildingModel(b.id); FX.decals && FX.decals.add && 0; }
    else if (t === 'place') { addBuildingModel(e.e); sfx('hammer', e.e.x, e.e.z, .8, .3); fxDust(e.e.x, H(e.e.x, e.e.z) + .1, e.e.z, 7, 1.2, { speed: 1.6 }); }
    else if (t === 'built') { sfx('buildDone', e.e.x, e.e.z, .9); }
    else if (t === 'dig') { if (e.e.seen) { sfx('hammer', e.m.x, e.m.z, .25, .6); fxSparks(lerp(e.e.x, e.m.x, .6), e.m.y + .6, lerp(e.e.z, e.m.z, .6), 2, 2, 2.6, 2, .7, { size: .04 }); } }
    else if (t === 'gold') { if (e.e.owner === V.me) { sfx('coin', e.e.x, e.e.z, .35); UI.floatText && UI.floatText(e.e.x, e.e.z, '+' + e.n); } }
    else if (t === 'spent') { const mesh = V.mm[e.m.id]; if (mesh) { mesh.visible = false; fxDust(e.m.x, e.m.y, e.m.z, 8, 1.2); } }
  }
}
const _ems = [];
function drawWar(S, a, dt, t) {
  for (const u of S.units) if (!u.dead) drawUnit(u, a, t);
  for (const s of S.shots) {
    const p = shotPos(s, s.t, _shp), q = shotPos(s, Math.min(1, s.t + .04), _shd);
    if (s.kind === 'shell') { _vm.compose(_vp.set(p[0], p[1], p[2]), _vq.identity(), _vs.set(1, 1, 1)); KIT.shell.put(_vm, 0, null); if (rnd() < .5) fxSmoke(p[0], p[1], p[2], 0, .2, 0, .5, .16, .5, .3, .28, .26, .35, { drag: 1 }); }
    else KIT.arrow.put(arrowMatrix(p[0], p[1], p[2], q[0] - p[0], q[1] - p[1], q[2] - p[2]), 0, null);
  }
  for (const b of S.builds) {
    const o = V.bm.get(b.id); if (!o) continue;
    const k = b.done ? 1 : .08 + .92 * b.built; o.mesh.scale.y = k; o.mesh.position.y = 0;
    if (o.flame) { o.flame.on = damp(o.flame.on, b.done ? 1 : 0, 3, dt); o.em.on = o.flame.on; }
    if (!b.done && inView(b.x, b.z) && rnd() < dt * 5) fxDust(b.x + rr(-1, 1) * b.size * .4, b.y + .2, b.z + rr(-1, 1) * b.size * .4, 1, .5, { a: .3 });
    const want = b.done ? (b.hp < b.maxHp * .3 ? 3 : b.hp < b.maxHp * .6 ? 1 : 0) : 0;
    while (o.fires.length < want) { const f = addFlame({ x: b.x + rr(-1, 1) * b.size * .32, y: b.y + rr(.8, o.top * .7), z: b.z + rr(-1, 1) * b.size * .32, size: rr(.7, 1.1), layers: 2, embers: 1.2, glow: .9, smoke: 4 }); o.fires.push(f); }
    while (o.fires.length > want) removeFlame(o.fires.pop());
  }
  const spray = V.L.bio.spray;
  if (spray !== 'none') for (const f of V.L.falls) {
    if (!inView(f.x, f.z, 6)) continue; const T = Math.sqrt(f.drop / 4.5), out = (f.edge ? .25 : -.2) + (f.edge ? 1.5 : 1.0 + .5 * f.drop / T / 4) * T, bx = f.x + f.dx * out, bz = f.z + f.dz * out, by = f.y - f.drop, ex = -f.dz, ez = f.dx;
    if (spray === 'lava') { if (rnd() < dt * 8) fxPart(bx + ex * rr(-1, 1) * f.w, by + rr(0, f.drop), bz + ez * rr(-1, 1) * f.w, f.dx * rr(.2, 1.2), rr(.2, 1.6), f.dz * rr(.2, 1.2), rr(.6, 1.3), rr(.045, .075), rr(1.8, 3), rr(.6, 1.1), .12, { grav: 2.5, drag: .4, wob: 1 }); }
    else { if (rnd() < dt * 14) fxSmoke(bx + ex * rr(-1, 1) * f.w, by + rr(.1, .5), bz + ez * rr(-1, 1) * f.w, f.dx * rr(.1, .6), rr(.3, 1.1), f.dz * rr(.1, .6), rr(.9, 1.7), rr(.35, .6), .9, .9, 1.15, 1.5, .16, { drag: .5 }); if (rnd() < dt * 14) fxPart(bx + ex * rr(-1, 1) * f.w, by + .2, bz + ez * rr(-1, 1) * f.w, f.dx * rr(.4, 1.4) + rr(-.3, .3), rr(1, 3), f.dz * rr(.4, 1.4) + rr(-.3, .3), rr(.4, .8), rr(.04, .065), .5, .65, .9, { grav: 9, drag: .2 }); }
  }
  for (const m of S.mines) { const mesh = V.mm[m.id]; if (mesh && mesh.visible) { const k = .45 + .55 * m.gold / m.max; mesh.scale.set(k, k, k); } }
  V.emT -= dt; if (V.emT <= 0) { V.emT = .5; _ems.length = 0; for (const e of V.ems) _ems.push(e); _ems.sort((p, q) => dist2(p.x, p.z, CAM.x, CAM.z) - dist2(q.x, q.z, CAM.x, CAM.z)); LT.emitters = _ems.slice(0, 12); }
}
