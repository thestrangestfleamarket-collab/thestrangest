// CONTRACT's harbour at night: a fenced compound on a quay (two warehouses, a container yard under a gantry crane, a guard hut with the floodlights' breaker, a moored freighter), its colliders, the moon and the floodlights with a few shadows at a time
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { computeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import { A, surface } from './assets.js';
import { BOUNDS, SWITCH } from './config.js';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const FLOOD_SHADOWS = 3;

// a box whose picture repeats every `rep` metres on each face
function boxGeo(w, h, d, rep = 2) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / rep, uv.getY(i) * dims[f][1] / rep); }
  return g;
}
function splitGaps(a, b, gaps) {
  const s = []; let cur = a;
  for (const g of [...gaps].sort((p, q) => p.c - q.c)) { const x = g.c - g.w / 2, e = g.c + g.w / 2; if (x > cur) s.push([cur, x]); cur = Math.max(cur, e); }
  if (cur < b) s.push([cur, b]);
  return s;
}

export class World {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.colliders = [];
    this.parts = { solid: new Map(), deco: new Map() }; // material -> geometries, merged at the end
    this.solid = new THREE.Group(); // stops bullets
    this.deco = new THREE.Group();
    scene.add(this.solid, this.deco);
    this.ray = new THREE.Raycaster();
    this.ray.firstHitOnly = true;
    this.floods = [];
    this.lightsOn = true;
    this.mats();
    this.sky();
    this.build();
    this.finish();
  }

  mats() {
    const M = this.M = {};
    M.ground = surface('asphalt_02', { color: 0x9a9a9a });
    M.concrete = surface('concrete_floor_02');
    M.iron = surface('corrugated_iron', { metal: 0.35, color: 0xb8c0c4 });
    M.ironDark = surface('corrugated_iron', { metal: 0.3, color: 0x6c7a80 });
    M.hut = surface('painted_concrete', { color: 0xd8d2c0 });
    M.brick = surface('brick_wall_001', { color: 0x9a8a80 });
    M.wood = surface('wood_floor_deck', { color: 0x9a8060 });
    M.steel = new THREE.MeshStandardMaterial({ color: 0xc28a1a, roughness: 0.6, metalness: 0.4 });
    M.dark = new THREE.MeshStandardMaterial({ color: 0x23272b, roughness: 0.8, metalness: 0.2 });
    M.hull = new THREE.MeshStandardMaterial({ color: 0x3a1c18, roughness: 0.7, metalness: 0.3 });
    M.hullTop = new THREE.MeshStandardMaterial({ color: 0xcfcfc8, roughness: 0.8 });
    M.water = new THREE.MeshStandardMaterial({ color: 0x050b12, roughness: 0.12, metalness: 0.6 });
    M.lamp = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffc98a, emissiveIntensity: 3 });
    M.lampOff = new THREE.MeshStandardMaterial({ color: 0x333333 });
    M.box = new THREE.MeshStandardMaterial({ color: 0x4a2a10, emissive: 0x220000, roughness: 0.6 });
    // a chain-link fence: a diamond mesh drawn once
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    x.strokeStyle = '#b9c0c4'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 32); x.lineTo(32, 0); x.lineTo(64, 32); x.lineTo(32, 64); x.closePath(); x.stroke();
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
    M.fence = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.5, roughness: 0.5 });
    const C = [0x8a2a1e, 0x1f4a78, 0x2f5a35, 0xb05a1a, 0x6b6f72, 0x2a6a6a, 0x6a2a4a];
    M.cont = C.map((color) => surface('container_side', { color, metal: 0.3 }));
  }

  add(geo, mat, x, y, z, { ry = 0, solid = true, collide = true } = {}) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.updateMatrix();
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m.matrix);
    const into = solid ? this.parts.solid : this.parts.deco;
    if (!into.has(mat)) into.set(mat, []); into.get(mat).push(g);
    if (collide) { g.computeBoundingBox(); const b = g.boundingBox; this.colliders.push({ minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z }); }
  }
  box(x, z, w, d, h, mat, o = {}) { this.add(boxGeo(w, h, d, o.rep || 2), mat, x, (o.y || 0) + h / 2, z, o); }
  wallX(x1, x2, z, gaps, h, mat, t = 0.25) { for (const [a, b] of splitGaps(x1, x2, gaps)) this.box((a + b) / 2, z, b - a, t, h, mat, { rep: 3 }); }
  wallZ(z1, z2, x, gaps, h, mat, t = 0.25) { for (const [a, b] of splitGaps(z1, z2, gaps)) this.box(x, (a + b) / 2, t, b - a, h, mat, { rep: 3 }); }
  // a placed model, its pieces merged into the scene by material, its footprint a collider
  prop(name, x, z, { ry = 0, s = 1, y = 0, collide = true } = {}) {
    const src = A.m[name]; if (!src) return;
    const o = src.clone(true); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); o.updateMatrixWorld(true);
    const box = new THREE.Box3();
    o.traverse((m) => {
      if (!m.isMesh) return;
      const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()); g.applyMatrix4(m.matrixWorld);
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (!g.attributes.normal) g.computeVertexNormals();
      g.morphAttributes = {};
      if (!this.parts.solid.has(m.material)) this.parts.solid.set(m.material, []); this.parts.solid.get(m.material).push(g);
      g.computeBoundingBox(); box.union(g.boundingBox);
    });
    if (collide) this.colliders.push({ minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z });
    return box;
  }
  container(x, z, ry, levels, ci) {
    const L = 6.06, H = 2.59, W = 2.44;
    for (let i = 0; i < levels; i++) this.add(boxGeo(L, H, W, 3), this.M.cont[(ci + i * 3) % this.M.cont.length], x + (i % 2 ? 0.12 : 0), i * H + H / 2, z, { ry, collide: i === 0 });
  }

  sky() {
    const s = this.scene;
    s.background = new THREE.Color(0x05070d);
    s.fog = new THREE.FogExp2(0x070a12, 0.018);
    this.hemi = new THREE.HemisphereLight(0x2a3a5c, 0x080808, 0.8);
    s.add(this.hemi);
    const moon = this.moon = new THREE.DirectionalLight(0xa9bce8, 0.85);
    moon.position.set(-30, 45, -40); moon.target.position.set(0, 0, 4);
    moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); moon.shadow.autoUpdate = false;
    const c = moon.shadow.camera; c.left = -52; c.right = 52; c.top = 52; c.bottom = -52; c.near = 1; c.far = 140; moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.04;
    s.add(moon, moon.target);
    // the moon's disc, stars and a far shore of lit windows: no lights, only points
    const disc = new THREE.Mesh(new THREE.CircleGeometry(6, 32), new THREE.MeshBasicMaterial({ color: 0xdfe6f2, fog: false }));
    disc.position.set(-90, 135, -180); disc.lookAt(0, 0, 0); s.add(disc);
    const sp = []; for (let i = 0; i < 1500; i++) { const a = Math.random() * Math.PI * 2, e = 0.12 + Math.random() * 1.3, r = 400; sp.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    s.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xcfd8ff, size: 1.3, sizeAttenuation: false, fog: false })));
    const wp = [], wc = []; const shore = new THREE.Group();
    for (let i = 0; i < 70; i++) {
      const x = -260 + i * 7.5 + Math.random() * 3, w = 5 + Math.random() * 4, h = 8 + Math.random() * 60, z = -230 - Math.random() * 40;
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 6), this.M.dark); b.position.set(x, h / 2 - 2, z); shore.add(b);
      for (let k = 0; k < h / 3; k++) if (Math.random() < 0.35) { wp.push(x - w / 2 + Math.random() * w, 1 + k * 3, z + 3.1); const warm = Math.random() < 0.7; wc.push(warm ? 1 : 0.7, warm ? 0.8 : 0.85, warm ? 0.5 : 1); }
    }
    this.merge(shore, this.deco);
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setAttribute('color', new THREE.Float32BufferAttribute(wc, 3));
    s.add(new THREE.Points(wg, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, fog: false })));
  }
  merge(group, into) {
    const by = new Map(); group.updateMatrixWorld(true);
    group.traverse((m) => { if (!m.isMesh) return; const g = m.geometry.clone().applyMatrix4(m.matrixWorld); if (!by.has(m.material)) by.set(m.material, []); by.get(m.material).push(g); });
    for (const [mat, gs] of by) into.add(new THREE.Mesh(mergeGeometries(gs), mat));
  }

  build() {
    const M = this.M;
    // ground, quay, water
    this.add(boxGeo(96, 0.4, 70, 6), M.ground, 0, -0.2, 4, { collide: false });
    this.add(boxGeo(96, 1.6, 0.6, 3), M.concrete, 0, -1, -30.4, { collide: false });
    this.add(boxGeo(96, 0.25, 0.6, 3), M.concrete, 0, 0.12, -29.95, { collide: false });
    for (let x = -40; x <= 40; x += 8) this.box(x, -29.6, 0.45, 0.45, 0.6, M.dark);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(600, 300), M.water); water.rotation.x = -Math.PI / 2; water.position.set(0, -1.3, -180); water.receiveShadow = true; this.scene.add(water);
    this.water = water;
    // the freighter alongside
    this.box(5, -36, 34, 7, 3.2, M.hull, { y: -1.4 }); this.box(5, -36, 33.6, 6.6, 0.15, M.wood, { y: 1.8 });
    this.box(17, -36, 6, 6, 5, M.hullTop, { y: 1.9 }); this.box(17, -36, 6.4, 6.4, 0.3, M.dark, { y: 6.9 });
    for (const x of [-8, -2]) this.container(x, -36, 0, 1, 3);
    this.box(5, -32.6, 0.2, 2.9, 0.2, M.dark, { y: 1.2, collide: false, solid: false });

    // fences, the gate, the street wall
    const fence = (x1, z1, x2, z2) => {
      const len = Math.hypot(x2 - x1, z2 - z1), g = new THREE.PlaneGeometry(len, 2.6); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 0.5, uv.getY(i) * 2.6 / 0.5);
      this.add(g, M.fence, (x1 + x2) / 2, 1.3, (z1 + z2) / 2, { ry: Math.atan2(-(z2 - z1), x2 - x1), solid: false, collide: false });
      this.colliders.push({ minX: Math.min(x1, x2) - 0.1, maxX: Math.max(x1, x2) + 0.1, minZ: Math.min(z1, z2) - 0.1, maxZ: Math.max(z1, z2) + 0.1 });
      for (let k = 0; k <= len; k += 3) { const t = k / len; this.box(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t, 0.08, 0.08, 2.8, M.dark, { collide: false, solid: false }); }
    };
    fence(-41, 28, -4, 28); fence(4, 28, 41, 28); fence(-41, -29.4, -41, 28); fence(41, -29.4, 41, 28);
    this.box(-4.2, 28, 0.35, 0.35, 3, M.dark); this.box(4.2, 28, 0.35, 0.35, 3, M.dark);
    this.box(-5.5, 30.4, 3, 0.1, 2.4, M.dark, { y: 0.1, collide: false, solid: false });
    this.wallX(-41, 41, 37, [], 3.2, M.brick, 0.4); this.wallZ(28, 37, -41.2, [], 3.2, M.brick, 0.4); this.wallZ(28, 37, 41.2, [], 3.2, M.brick, 0.4);

    // the two warehouses (roofed, dark inside but for one lamp each)
    const shed = (x0, x1, z0, z1, doorX, sideX, sideZ) => {
      const H = 7.5;
      this.add(boxGeo(x1 - x0, 0.05, z1 - z0, 3), M.concrete, (x0 + x1) / 2, 0.03, (z0 + z1) / 2, { collide: false });
      this.wallX(x0, x1, z0, [], H, M.iron); this.wallX(x0, x1, z1, [{ c: doorX, w: 5 }], H, M.iron);
      this.wallZ(z0, z1, x0, sideX === x0 ? [{ c: sideZ, w: 1.6 }] : [], H, M.iron); this.wallZ(z0, z1, x1, sideX === x1 ? [{ c: sideZ, w: 1.6 }] : [], H, M.iron);
      this.box(doorX, z1, 5.2, 0.4, 1.6, M.ironDark, { y: H - 1.6, collide: false });
      this.add(boxGeo(x1 - x0 + 0.6, 0.25, z1 - z0 + 0.6, 3), M.ironDark, (x0 + x1) / 2, H + 0.12, (z0 + z1) / 2, { collide: false });
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      // racks and crates
      for (const dz of [-5, 0]) { this.box(x0 + 1.2, cz + dz, 1.1, 4, 3.2, M.steel); this.box(x1 - 1.2, cz + dz, 1.1, 4, 3.2, M.steel); }
      this.prop('wooden_crate_02', cx - 3, cz - 4); this.prop('wooden_crate_02', cx - 3, cz - 2.9, { ry: 0.3 }); this.prop('old_military_crate', cx + 3, cz + 1, { ry: 1.2 });
      this.prop('barrel_01', cx + 4, cz - 5); this.prop('barrel_01', cx + 4.8, cz - 4.4); this.prop('cardboard_box_01', cx - 1, cz + 3, { s: 1.4 }); this.prop('propane_tank', cx + 2, cz - 6);
      this.box(cx, cz - 1.5, 2.4, 1.2, 0.9, M.wood); // a work table
      this.flood(cx, 6.6, cz, cx, 0, cz, { angle: 1.1, power: 260, dist: 26 });
    };
    shed(-34, -14, -24, -8, -23.5, -14, -13.2);
    shed(14, 34, -24, -8, 23.5, 14, -13.2);

    // the container yard and the gantry crane over it
    const C = [
      [-7, -25.5, 0, 2], [0, -25.5, 0, 1], [7, -25.5, 0, 3], [-8, -17.5, Math.PI / 2, 2], [8, -17.5, Math.PI / 2, 1], [-2.5, -14.5, 0, 1], [3.5, -11.5, 0, 2],
      [-30, 4, 0, 2], [-23, 4, 0, 1], [-30, 10, 0, 3], [-16, 9, Math.PI / 2, 2], [-8, 6, 0, 1], [-8, 12, 0, 2], [0, 16, 0, 1], [8, 8, 0, 2],
      [16, 10, Math.PI / 2, 1], [23, 5, 0, 3], [30, 5, 0, 1], [30, 12, 0, 2], [24, 16, 0, 1], [-24, 18, 0, 2], [-33, 21, 0, 1], [-15, 21, 0, 1], [33, 21, Math.PI / 2, 2],
    ];
    C.forEach(([x, z, r, n], i) => this.container(x, z, r, n, i));
    for (const [x, z] of [[-10.5, -27], [10.5, -27], [-10.5, -6.5], [10.5, -6.5]]) this.box(x, z, 0.8, 0.8, 15, M.steel);
    this.box(-10.5, -16.75, 0.6, 21, 1, M.steel, { y: 15, collide: false }); this.box(10.5, -16.75, 0.6, 21, 1, M.steel, { y: 15, collide: false });
    this.box(0, -18, 22, 1.2, 1.2, M.steel, { y: 15.4, collide: false }); this.box(0, -18, 3, 2.6, 2.2, M.hullTop, { y: 13.2, collide: false });
    this.box(0, -18, 0.08, 0.08, 7, M.dark, { y: 6.6, collide: false, solid: false });

    // the guard hut and its breaker
    this.add(boxGeo(6, 0.05, 5, 2), M.concrete, 11, 0.04, 24.5, { collide: false });
    this.wallX(8, 14, 22, [{ c: 11, w: 1.4 }], 2.9, M.hut); this.wallX(8, 14, 27, [], 2.9, M.hut);
    this.wallZ(22, 27, 8, [{ c: 24.5, w: 1.2 }], 2.9, M.hut); this.wallZ(22, 27, 14, [], 2.9, M.hut);
    this.add(boxGeo(6.6, 0.2, 5.6, 2), M.ironDark, 11, 3, 24.5, { collide: false });
    this.box(10, 26.4, 2, 0.8, 0.8, M.wood);
    this.breaker = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, 0.45), M.box); this.breaker.position.set(13.82, 1.4, SWITCH.z); this.scene.add(this.breaker);
    this.flood(11, 2.7, 24.5, 11, 0, 24.5, { angle: 1.3, power: 40, dist: 9 });

    // the floodlights on the yard (COLD BORE's street lamp)
    for (const [x, z, tx, tz] of [[-20, -2, -16, 4], [20, -2, 16, 4], [0, 25, 0, 18], [-36, 14, -30, 14], [36, 14, 30, 12], [0, -4, 0, -14]]) {
      const b = this.prop('street_lamp_01', x, z, { s: 1.5, ry: Math.atan2(tx - x, tz - z) });
      const top = b ? b.max.y : 7; this.flood(x, top - 0.3, z, tx, 0, tz, { angle: 0.95, power: 900, dist: 45 });
    }

    // loose cover on the ground
    const P = [
      ['barrel_01', -12, 0], ['barrel_01', -12.7, 0.6], ['barrel_01', -11.6, 0.9], ['barrel_01', 12, 2.4], ['barrel_01', 12.8, 2.8],
      ['concrete_road_barrier', -3, 2, 0], ['concrete_road_barrier', 3, -1.5, 0], ['concrete_road_barrier', -26, -3.5, 0.2], ['concrete_road_barrier', 27, -3, -0.2],
      ['wooden_crate_02', -18, 14], ['wooden_crate_02', -18.5, 15.1, 0.5], ['old_military_crate', 18, 20, 0.4], ['propane_tank', 26, -5], ['propane_tank', 26.8, -5.4],
      ['covered_car', -14, 32, Math.PI / 2], ['covered_car', 18, 32.5, -Math.PI / 2], ['metal_trash_can', 7, 30], ['metal_trash_can', 7.8, 30.3],
      ['ocean_buoy', -30, -27.5], ['old_tyre', -29, -26.8], ['old_tyre', 30, 24], ['metal_jerrycan_green', 9, 21.5], ['cardboard_box_01', -6, 22],
      ['wooden_crate_02', 36, -12], ['wooden_crate_02', -37, -14], ['old_military_crate', 36.5, -20, 0.2], ['barrel_01', -36, -22], ['barrel_01', -36.8, -21.3],
    ];
    for (const [n, x, z, ry] of P) this.prop(n, x, z, { ry: ry || 0 });
  }

  // a floodlight: a spot from (x,y,z) onto (tx,ty,tz) and a lamp you can see; only FLOOD_SHADOWS of them cast shadows at a time
  flood(x, y, z, tx, ty, tz, { angle, power, dist }) {
    const l = new THREE.SpotLight(0xffc98a, power, dist, angle * 0.5, 0.55, 2);
    l.position.set(x, y, z); l.target.position.set(tx, ty, tz);
    l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0008; l.shadow.normalBias = 0.05; l.shadow.camera.near = 0.5; l.shadow.camera.far = dist;
    l.castShadow = this.floods.length < FLOOD_SHADOWS;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), this.M.lamp); bulb.position.set(x, y + 0.1, z);
    this.scene.add(l, l.target, bulb);
    this.floods.push({ l, bulb, power, x, y, z });
  }
  setLights(on) {
    this.lightsOn = on;
    for (const f of this.floods) { f.l.intensity = on ? f.power : 0; f.bulb.material = on ? this.M.lamp : this.M.lampOff; }
    this.breaker.material.emissive.setHex(on ? 0x220000 : 0x002200);
  }
  // hand the floods' shadows to the ones nearest the eye (the count never changes, so no shader is rebuilt)
  shadowsNear(eye) {
    const order = [...this.floods].sort((a, b) => Math.hypot(a.x - eye.x, a.z - eye.z) - Math.hypot(b.x - eye.x, b.z - eye.z));
    order.forEach((f, i) => { const on = i < FLOOD_SHADOWS; if (f.l.castShadow !== on) { f.l.castShadow = on; f.l.shadow.needsUpdate = true; } f.l.shadow.autoUpdate = on && this.lightsOn; });
  }

  finish() {
    for (const [key, group] of [['solid', this.solid], ['deco', this.deco]])
      for (const [mat, gs] of this.parts[key]) {
        const g = mergeGeometries(gs, false); if (!g) { console.warn('CONTRACT: could not merge', mat); continue; }
        if (key === 'solid') g.computeBoundsTree();
        const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; group.add(m);
      }
    this.parts = null;
  }

  collide(pos, r = 0.33) {
    for (let it = 0; it < 2; it++) for (const c of this.colliders) {
      const cx = clamp(pos.x, c.minX, c.maxX), cz = clamp(pos.z, c.minZ, c.maxZ), dx = pos.x - cx, dz = pos.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2); pos.x += (dx / d) * (r - d); pos.z += (dz / d) * (r - d); }
      else { const l = pos.x - c.minX, rr = c.maxX - pos.x, b = pos.z - c.minZ, f = c.maxZ - pos.z, m = Math.min(l, rr, b, f); if (m === l) pos.x = c.minX - r; else if (m === rr) pos.x = c.maxX + r; else if (m === b) pos.z = c.minZ - r; else pos.z = c.maxZ + r; }
    }
    pos.x = clamp(pos.x, BOUNDS.x0, BOUNDS.x1); pos.z = clamp(pos.z, BOUNDS.z0, BOUNDS.z1);
    return pos;
  }
  rayWalls(o, d, max = 120) {
    this.ray.set(o, d); this.ray.far = max;
    const h = this.ray.intersectObjects(this.solid.children, false);
    return h.length ? h[0].distance : max;
  }
  update(dt, t) { this.water.position.y = -1.3 + Math.sin(t * 0.6) * 0.04; }
}
