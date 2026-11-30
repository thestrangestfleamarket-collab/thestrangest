// THE GARAGE's street: the houses opposite, the pavements, the lamps, and THE MARKET's cars, parked at the kerb and passing; nobody walks it
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pbr, plain, slabGeo, model, canvasTex, P } from './assets.js';
import { ROOM } from './garage.js';

const Z0 = ROOM.z0, PAVE = Z0 - 10, ROADZ = Z0 - 14.3, FAR = Z0 - 18.6, FRONT = Z0 - 25, CAREND = 115, RUN = 125;
const HOUSES = [-78, -66, -54, -42, -30, -18, -6, 6, 18, 30, 42, 54, 66, 78], HOME = 4; // across the street, by x; the cast's `house` is an index into the first five
// roof shingles and a sash window (its glass and curtains by day; what glows when the lamp inside is on), drawn once
let SHINGLE, WIN;
function draw() {
  SHINGLE = canvasTex(256, 256, (c) => { c.fillStyle = '#8a8a8a'; c.fillRect(0, 0, 256, 256); for (let r = 0; r < 8; r++) for (let k = -1; k < 9; k++) { const x = k * 32 + (r % 2) * 16, v = 150 + ((r * 7 + k * 13) % 9) * 9; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(x + 1, r * 32 + 3, 30, 29); c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(x, r * 32, 32, 3); c.fillRect(x, r * 32, 1.5, 32); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(x + 1, r * 32 + 29, 30, 3); } });
  SHINGLE.wrapS = SHINGLE.wrapT = THREE.RepeatWrapping; SHINGLE.repeat.set(10, 3);
  const sash = (lit) => canvasTex(128, 128, (c) => {
    c.fillStyle = lit ? '#000' : '#e9e6dc'; c.fillRect(0, 0, 128, 128);
    const g = c.createLinearGradient(0, 8, 0, 120); if (lit) { g.addColorStop(0, '#ffe2a8'); g.addColorStop(1, '#c98a3a'); } else { g.addColorStop(0, '#5d7388'); g.addColorStop(0.55, '#27323c'); g.addColorStop(1, '#161c22'); }
    c.fillStyle = g; c.fillRect(8, 8, 112, 112);
    // curtains drawn back at each side, their folds
    for (const [x0, w] of [[8, 30], [90, 30]]) for (let k = 0; k < 6; k++) { const v = lit ? 150 + (k % 2) * 50 : 196 + (k % 2) * 26; c.fillStyle = lit ? `rgb(${v},${Math.round(v * 0.72)},${Math.round(v * 0.4)})` : `rgb(${v},${v - 6},${v - 18})`; c.fillRect(x0 + k * w / 6, 8, w / 6 + 0.5, 112); }
    if (!lit) { c.fillStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.moveTo(44, 8); c.lineTo(70, 8); c.lineTo(50, 120); c.lineTo(38, 120); c.fill(); }
    // the sash: a meeting rail and glazing bars
    c.fillStyle = lit ? '#1a1206' : '#f4f2ea'; c.fillRect(8, 61, 112, 6); c.fillRect(61, 8, 5, 112); c.fillRect(8, 33, 112, 2.5); c.fillRect(8, 92, 112, 2.5);
  });
  WIN = [sash(false), sash(true)];
}

export function buildStreet(scene, low) {
  if (!WIN) draw();
  const group = new THREE.Group();
  scene.add(group);
  const bins = new Map();
  const box = (mat, w, h, d, x, y, z) => { if (!bins.has(mat)) bins.set(mat, []); bins.get(mat).push(slabGeo(w, h, d, mat.userData.tile || 1, x, y, z)); };
  const raw = (mat, g) => { if (!bins.has(mat)) bins.set(mat, []); bins.get(mat).push(g.index ? g.toNonIndexed() : g); };
  const M = {
    road: pbr('road', { tile: 4, env: 0.15, color: 0x8a8c90 }), pave: pbr('walk', { tile: 2.2, env: 0.15, color: 0xcfcbc2 }), grass: pbr('lawn', { tile: 3.2, env: 0.1, color: 0xb9c79a }), joint: plain(0x3a3832, { rough: 1 }),
    brick: [0xffffff, 0xd8c6b0, 0xb9a48f, 0xe6d6c8, 0xc8ccd0, 0xe8dcc0].map((c) => pbr('brick', { tile: 1.8, env: 0.2, color: c })), fence: pbr('fence', { tile: 1.2, env: 0.2 }),
    board: [0xe9e4d6, 0xb8c4c8, 0xd8c9a4, 0x9aa890].map((c) => pbr('siding', { tile: 2.2, env: 0.2, color: c })), render: [0xe6dccb, 0xd9cdb8, 0xc9d0cf].map((c) => pbr('plaster', { tile: 2.6, env: 0.15, color: c })),
    roof: [0x6a6d74, 0x7a6258, 0x55665c].map((c) => new THREE.MeshStandardMaterial({ map: SHINGLE, color: c, roughness: 0.95, envMapIntensity: 0.2 })), trim: plain(0xe9e6dc, { rough: 0.6 }), door: [plain(0x7a2a24, { rough: 0.5 }), plain(0x23405e, { rough: 0.5 }), plain(0x2f4a36, { rough: 0.5 })],
    steel: plain(0x6e7379, { rough: 0.4, metal: 0.8 }), line: plain(0xd8d2b0, { rough: 0.8 }),
    win: new THREE.MeshStandardMaterial({ map: WIN[0], emissiveMap: WIN[1], roughness: 0.25, emissive: 0xffc878, emissiveIntensity: 0 }),
  };
  M.winD = M.win.clone(); // a window with nobody home
  const pane = (mat, w, h, x, y, z, ry = 0) => raw(mat, new THREE.PlaneGeometry(w, h).rotateY(ry).translate(x, y, z));
  // the ground: your pavement, the road with its line, the far pavement, lawns behind
  box(M.pave, 2 * RUN, 0.12, 1.7, 0, -0.03, PAVE);
  box(M.road, 2 * RUN, 0.1, 7, 0, -0.09, ROADZ);
  for (let x = -RUN; x < RUN; x += 6) box(M.line, 2.4, 0.01, 0.12, x, -0.036, ROADZ);
  box(M.pave, 2 * RUN, 0.12, 1.7, 0, -0.03, FAR);
  for (let x = -RUN; x < RUN; x += 1.6) { box(M.joint, 0.025, 0.004, 1.7, x, 0.031, PAVE); box(M.joint, 0.025, 0.004, 1.7, x, 0.031, FAR); }
  box(M.grass, 2 * RUN, 0.1, 60, 0, -0.09, FAR - 30.8);
  box(M.grass, 2 * RUN, 0.1, 40, 0, -0.1, Z0 + 14);
  const solids = [], houses = [], casters = [];
  // the houses opposite: brick, a hipped roof, a porch, windows that light at night, a path, a mailbox at the kerb
  HOUSES.forEach((hx, i) => {
    const w = 9 + (i % 2), d = 7, h = 3 + (i % 3) * 0.25, z = FRONT - d / 2, br = i % 3 === 1 ? M.board[(i * 3 + 1) % 4] : i % 3 === 2 ? M.render[i % 3] : M.brick[(i * 5 + 1) % 6];
    box(br, w, h, d, hx, h / 2, z); box(M.trim, w + 0.7, 0.16, d + 0.7, hx, h + 0.02, z); box(M.steel, w + 0.86, 0.09, 0.1, hx, h - 0.02, FRONT + 0.4); solids.push([hx - w / 2 - 0.2, z - d / 2 - 0.2, hx + w / 2 + 0.2, z + d / 2 + 0.2]); houses.push({ x: hx, z, w, d, h, i, far: true, door: hx + (i % 2 ? 1.6 : -1.4) }); casters.push([hx, z, w, d, h + 0.9]);
    const rg = new THREE.CylinderGeometry(0.02, 1, 1.9, 4, 1).rotateY(Math.PI / 4); rg.scale(w * 0.78, 1, d * 0.8); rg.translate(hx, h + 0.95, z);
    raw(M.roof[(i * 2) % 3], rg);
    const dx = hx + (i % 2 ? 1.6 : -1.4);
    box(M.trim, 1.1, 2.15, 0.1, dx, 1.07, FRONT + 0.02); box(M.door[i % 3], 0.92, 2.0, 0.12, dx, 1.0, FRONT + 0.03);
    box(M.pave, 2.4, 0.18, 1.3, dx, 0.07, FRONT + 0.65); box(M.pave, 1.1, 0.06, FRONT - FAR - 1.4, dx, -0.01, (FRONT + FAR) / 2 + 0.6);
    for (const wx of [-3, i % 2 ? -0.6 : 1.2, 3]) { if (Math.abs(hx + wx - dx) < 1) continue; box(M.trim, 1.25, 1.3, 0.08, hx + wx, 1.75, FRONT + 0.02); pane(Math.sin(hx * 3.7 + wx * 5.1) > 0.25 ? M.winD : M.win, 1.1, 1.15, hx + wx, 1.75, FRONT + 0.065); box(M.trim, 1.4, 0.06, 0.16, hx + wx, 1.1, FRONT + 0.06); if (i % 3 !== 1) for (const sx of [-0.82, 0.82]) box(M.door[(i + 1) % 3], 0.34, 1.25, 0.05, hx + wx + sx, 1.75, FRONT + 0.03); }
    box(M.steel, 0.07, 1.05, 0.07, dx + 1.1, 0.5, FAR + 0.75); box(M.trim, 0.2, 0.2, 0.42, dx + 1.1, 1.1, FAR + 0.75);
    if (Math.abs(hx) > 31) return;
    model('potted_plant_01', hx - 3.6, 0, FRONT + 0.9, i, { h: 1.3, shadow: false }, group);
  });
  // your own side: a neighbour's house each way, your mailbox by the drive
  for (const s of [-1, 1]) for (const k of [0, 1, 2, 3, 4]) { const hx = s * (17 + k * 14), br = k % 2 ? M.board[s > 0 ? 0 : 2] : M.brick[s > 0 ? 2 : 1]; box(br, 10, 3.1, 8, hx, 1.55, Z0 - 2.5); box(M.trim, 10.7, 0.16, 8.7, hx, 3.12, Z0 - 2.5); solids.push([hx - 5.2, Z0 - 6.7, hx + 5.2, Z0 + 1.7]); houses.push({ x: hx, z: Z0 - 2.5, w: 10, d: 8, h: 3.1, i: k, far: false }); casters.push([hx, Z0 - 2.5, 10, 8, 4]); const rg = new THREE.CylinderGeometry(0.02, 1, 1.9, 4, 1).rotateY(Math.PI / 4); rg.scale(7.8, 1, 6.4); rg.translate(hx, 4.05, Z0 - 2.5); raw(M.roof[0], rg);
    for (const wx of [-2.5, 2.5]) { box(M.trim, 1.25, 1.3, 0.08, hx + wx, 1.75, Z0 - 6.52); pane(Math.sin(hx * 2.3 + wx) > 0.2 ? M.winD : M.win, 1.1, 1.15, hx + wx, 1.75, Z0 - 6.565, Math.PI); } if (!k) { box(M.fence, 0.05, 1.1, 6, s * 10.5, 0.55, Z0 - 5.5); solids.push([s * 10.5 - 0.15, Z0 - 8.5, s * 10.5 + 0.15, Z0 - 2.5]); } }
  box(M.steel, 0.07, 1.05, 0.07, 2.4, 0.5, PAVE + 1.05); box(M.trim, 0.2, 0.2, 0.42, 2.4, 1.1, PAVE + 1.05);
  for (const [mat, list] of bins) { const m = new THREE.Mesh(mergeGeometries(list), mat); m.receiveShadow = true; m.castShadow = false; group.add(m); }
  // lamps along your kerb, a hydrant
  const lampM = new THREE.MeshBasicMaterial({ color: 0x33302a }), lamps = [];
  for (const x of [-63, -45, -27, -9, 9, 27, 45, 63]) { solids.push([x - 0.2, PAVE - 1.2, x + 0.2, PAVE - 0.8]); casters.push([x, PAVE - 1.0, 0.16, 0.16, 4.5]); model('street_lamp_01', x, 0, PAVE - 1.0, 0, { h: 4.6, shadow: false }, group); const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), lampM); b.position.set(x, 4.35, PAVE - 1.0); group.add(b); }
  for (const x of [-9, 9]) { const l = new THREE.PointLight(0xffc27a, 0, 16, 1.6); l.position.set(x, 4.2, PAVE - 1.0); group.add(l); lamps.push(l); }
  { const hy = model('fire_hydrant', 6.2, 0, PAVE - 0.55, 0, { h: 0.75, shadow: false }, group); hy.traverse((o) => { if (o.name && /^fire_hydrant/.test(o.name) && !/_aged$/.test(o.name)) o.visible = false; }); }
  // THE MARKET's cars: each kind built once from its packed points, then copied; a car's nose is +x here
  const b64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0)), paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.25 }), glass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.6 }), tyre = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  for (const m of [paint, glass, tyre]) m.userData.ambC = new THREE.Color(0.5, 0.5, 0.5);
  const part = (G) => mergeGeometries(G.map((q) => { const Pn = new Int16Array(b64(q.p).buffer), Nn = new Int8Array(b64(q.n).buffer), Cc = b64(q.c), I = new Uint16Array(b64(q.i).buffer), n = Pn.length / 3, p = new Float32Array(n * 3), nn = new Float32Array(n * 3), c = new Float32Array(n * 3);
    for (let v = 0; v < n; v++) for (let k = 0; k < 3; k++) { p[v * 3 + k] = Pn[v * 3 + k] * q.s[k] + q.o[k]; nn[v * 3 + k] = Nn[v * 3 + k] / 127; c[v * 3 + k] = Math.pow(Cc[v * 3 + k] / 255, 2.2); }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(p, 3)); ge.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); ge.setAttribute('color', new THREE.BufferAttribute(c, 3)); ge.setIndex(new THREE.BufferAttribute(I, 1)); return ge; }));
  const KITS = Object.keys(P.cars), kinds = KITS.map((k) => { const d = P.cars[k]; return { d, body: part(d.body), glass: part(d.glass), wheels: mergeGeometries(d.wheels.map((w) => part(d.wheel).translate(w[0], w[1], w[2]))) }; });
  const eyeG = mergeGeometries([new THREE.SphereGeometry(0.09, 6, 5).translate(0.55, 0.62, 0), new THREE.SphereGeometry(0.09, 6, 5).translate(-0.55, 0.62, 0)]), eyeM = new THREE.MeshBasicMaterial({ color: 0xfff1c8, fog: false });
  const makeCar = (v) => { const g = new THREE.Group(), k = kinds[v % kinds.length]; if (!k) return g; const t = new THREE.Group(); t.rotation.y = Math.PI / 2;
    for (const [geo, mat] of [[k.body, paint], [k.glass, glass], [k.wheels, tyre]]) { const m = new THREE.Mesh(geo, mat); m.castShadow = false; m.receiveShadow = true; t.add(m); }
    const eyes = new THREE.Mesh(eyeG, eyeM); eyes.position.z = k.d.size[2] / 2 - 0.06; eyes.visible = false; t.add(eyes); g.add(t); g.userData.eyes = eyes; g.userData.len = k.d.size[2]; g.userData.wide = k.d.size[0]; g.userData.high = k.d.size[1]; group.add(g); return g; };
  // two left at the kerb, three that pass, taken in turn
  const park = (v, x, z, ry) => { const c = makeCar(v), l = c.userData.len || 4.6; c.position.set(x, 0, z); c.rotation.y = ry; solids.push([x - l / 2 - 0.1, z - 1.05, x + l / 2 + 0.1, z + 1.05]); casters.push([x, z, l, 1.8, c.userData.high || 1.2]); return c; };
  const parked = [park(2, -13, FAR + 1.25, Math.PI), park(5, 21, PAVE - 1.25, 0)];
  const cars = [0, 1, 3, 4].map((v) => { const g = makeCar(v); g.visible = false; return { g, on: false, dir: 1, v: 9 }; });
  let nextCar = 4;
  const S = {
    group, solids, houses, casters, M, makeCar, cars, parked, FAR, FRONT, RUN, hour: 12, PAVE, ROADZ, time: 0, dayN: 0, carNear: 99,
    update(dt, time, hour, ctx) {
      S.time = time; S.hour = hour;
      const dark = 1 - ctx.day, night = hour >= 22 || hour < 7;
      M.win.emissiveIntensity = dark * 1.1; M.winD.emissiveIntensity = dark * 0.06; lampM.color.setRGB(0.2 + dark * 1.6, 0.16 + dark * 1.28, 0.1 + dark * 0.8); for (const l of lamps) l.intensity = dark * 26;
      nextCar -= dt;
      if (nextCar < 0) { nextCar = (night ? 25 : 7) + Math.random() * (night ? 50 : 16); const c = cars.find((k) => !k.on); if (c) { c.on = true; c.dir = Math.random() < 0.5 ? 1 : -1; c.v = 8 + Math.random() * 4; c.g.visible = true; c.g.position.set(-c.dir * CAREND, 0, ROADZ + c.dir * 1.75); c.g.rotation.y = c.dir > 0 ? 0 : Math.PI; } }
      let near = 99;
      for (const c of cars) { if (!c.on) continue; c.g.position.x += c.dir * c.v * dt; c.g.userData.eyes.visible = dark > 0.4; near = Math.min(near, Math.abs(c.g.position.x)); if (Math.abs(c.g.position.x) > CAREND + 2) { c.on = false; c.g.visible = false; } }
      S.carNear = near;
    },
  };
  return S;
}
