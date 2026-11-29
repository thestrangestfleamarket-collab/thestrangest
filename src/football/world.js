// FOURTH & LONG's stadium, drawn only when asked for (the field floats alone in the air otherwise): two tiers of concrete steps with STADIUM JAM's crowd in the seats (each side's fans in its colours), the boards, benches, pylons, sticks, light towers and flags; the light by the hour, THE MARKET's haze in every material (../sushi/air.js), and the weather over the field: clear, overcast, rain, fog, snow
import * as THREE from 'three';
import { AIR, installAir } from '../sushi/air.js';
import { figureGeometry, crowdMaterial, CLOTHES } from '../jam/stadium.js';
import { FIELD } from './sim.js';
import { KIT, makePlayer } from './players.js';
import { buildExterior } from './exterior.js';
import { mergeStatic } from '../sushi/ctx.js';

export const WEATHER = { CLEAR: { cloud: 0.12, rain: 0, snow: 0, mist: 0.04, wind: 0.15 }, OVERCAST: { cloud: 0.82, rain: 0, snow: 0, mist: 0.18, wind: 0.35 }, RAIN: { cloud: 0.94, rain: 0.75, snow: 0, mist: 0.3, wind: 0.5 }, FOG: { cloud: 0.6, rain: 0, snow: 0, mist: 1, wind: 0.05 }, SNOW: { cloud: 0.9, rain: 0, snow: 0.8, mist: 0.35, wind: 0.3 } };
// where the sun stands and what it gives: [its direction, its colour, its strength, the air's colour, how much the towers' lamps are needed]
export const HOURS = { DAY: [[0.35, 0.85, 0.3], 0xfff4e4, 3.1, 0x6fa8e8, 0], DUSK: [[0.9, 0.17, 0.32], 0xffa860, 2.2, 0xd8845a, 0.45], NIGHT: [[-0.5, 0.35, -0.6], 0x8fa6d8, 0.22, 0x1a2c58, 1] };
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ADS = ['THE STRANGEST FLEA MARKET', 'RAMEN  ·  MARKET ST', 'THE LAST CHANCE', 'BALL', 'HALCYON GREENS', 'STADIUM JAM', 'THE CANTINA', 'SKY ACES', 'THE STRANGEST LANES', 'MIDNIGHT CRUMBS'];
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

// one bank of seats as real steps: rows of risers and treads from (off, y0) going out and up. Returned in a frame where +z is away from the field and x runs along it
function steps(len, rows, depth, rise) {
  const pos = [], uv = [], idx = []; let n = 0; const quad = (a, b, c, d, u0, u1, v0, v1) => { pos.push(...a, ...b, ...c, ...d); uv.push(u0, v0, u1, v0, u1, v1, u0, v1); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; }, h = len / 2;
  for (let k = 0; k < rows; k++) { const z = k * depth, y = k * rise; quad([-h, y, z], [h, y, z], [h, y + rise, z], [-h, y + rise, z], 0, len / 6, 0, 0.12); quad([-h, y + rise, z], [h, y + rise, z], [h, y + rise, z + depth], [-h, y + rise, z + depth], 0, len / 6, 0.12, 0.3); }
  const top = rows * rise, back = rows * depth; quad([h, 0, back], [-h, 0, back], [-h, top, back], [h, top, back], 0, len / 6, 0, top / 6);
  for (const s of [-1, 1]) { pos.push(s * h, 0, 0, s * h, 0, back, s * h, top, back); uv.push(0, 0, back / 6, 0, back / 6, top / 6); idx.push(...(s > 0 ? [n, n + 1, n + 2] : [n, n + 2, n + 1])); n += 3; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export function buildWorld(scene, W, o = {}) {
  installAir();
  const sun = new THREE.DirectionalLight(0xffffff, 2), hemi = new THREE.HemisphereLight(0xdfe9ff, 0x3a4a30, 1), flood = new THREE.DirectionalLight(0xf4f7ff, 0); flood.position.set(0.2, 1, 0.15); scene.add(sun, sun.target, hemi, flood); scene.fog = new THREE.FogExp2(0x8090a0, 0.001);
  const S = new THREE.Group(); W.add(S); const U = { uTime: { value: 0 }, uEnergy: { value: 0.08 } }, sides = [], lean = !!o.lean, out = { group: S, sides, U, wx: { ...WEATHER.CLEAR }, kind: 'CLEAR', hour: 'DAY', energy: 0.08 };
  const conc = new THREE.MeshLambertMaterial({ color: 0x9a9c9e }); new THREE.TextureLoader().load('/ball-assets/concrete_d.jpg', (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; conc.map = t; conc.color.set(0xc8c8c8); conc.needsUpdate = true; });
  const dark = new THREE.MeshLambertMaterial({ color: 0x23262c }), steel = new THREE.MeshLambertMaterial({ color: 0x70757c }), box = (w, h, d, m, x, y, z, p = S) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); p.add(b); return b; };
  // the ground round the field, the wall with its boards
  const apron = new THREE.Mesh(new THREE.BoxGeometry(216, 1.2, 164), new THREE.MeshLambertMaterial({ color: 0x2a6a2e })); apron.position.y = -0.66; S.add(apron);   // the ground the stadium stands on: one slab, floating with the field
  const adTex = canvasTex(2048, 64, (g, w, h) => { g.fillStyle = '#10141c'; g.fillRect(0, 0, w, h); g.font = '800 34px system-ui, sans-serif'; g.textBaseline = 'middle'; let x = 20; ADS.forEach((a, i) => { g.fillStyle = ['#ffe030', '#ffffff', '#40c8ff', '#ff7a30'][i % 4]; g.fillText(a, x, h / 2 + 2); x += g.measureText(a).width + 60; }); }); adTex.wrapS = THREE.RepeatWrapping;
  const adM = new THREE.MeshBasicMaterial({ map: adTex });
  // the four banks: [turn about y, how far its first row is from the middle, its length]; each a lower and an upper tier, the crowd sat on every row
  const people = [], BANKS = [[0, FIELD.W + 9, 132], [Math.PI, FIELD.W + 9, 132], [Math.PI / 2, 71, 84], [-Math.PI / 2, 71, 84]], sp = lean ? 1.25 : 0.86;
  let seed = 11; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  BANKS.forEach(([ry, off, len], bi) => { const g = new THREE.Group(); g.rotation.y = ry; S.add(g); sides.push(g); g.userData.n = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
    const tiers = [[off, 1.4, bi < 2 ? 22 : 18, 0.95, 0.55], [off + (bi < 2 ? 22 : 18) * 0.95 + 2.5, (bi < 2 ? 22 : 18) * 0.55 + 4.5, bi < 2 ? 14 : 8, 0.95, 0.72]];
    for (const [z0, y0, rows, depth, rise] of tiers) { const m = new THREE.Mesh(steps(len, rows, depth, rise), conc); m.position.set(0, y0, z0); g.add(m); box(len, y0, 0.6, dark, 0, y0 / 2, z0 - 0.3, g);
      for (let k = 0; k < rows; k++) for (let x = -len / 2 + 1; x < len / 2 - 1; x += sp) { if (R() < 0.1 || Math.abs((x + len) % 22 - 11) < 0.9) continue; people.push([g, x + (R() - 0.5) * 0.3, y0 + (k + 1) * rise, z0 + (k + 0.55) * depth, bi]); } }
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.3), adM.clone()); wall.material.map = adTex.clone(); wall.material.map.repeat.x = len / 110; wall.material.map.offset.x = bi * 0.23; wall.material.map.needsUpdate = true; wall.rotation.y = Math.PI; wall.position.set(0, 0.75, off - 0.65); g.add(wall);
    if (bi === 1) { box(46, 5, 6, dark, 0, tiers[1][1] + tiers[1][2] * 0.72 + 2.5, tiers[1][0] + tiers[1][2] * 0.95 + 3, g); box(44, 2, 0.2, new THREE.MeshBasicMaterial({ color: 0x8ab4d8 }), 0, tiers[1][1] + tiers[1][2] * 0.72 + 3, tiers[1][0] + tiers[1][2] * 0.95 - 0.1, g); }   // the press box
    for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.9).translate(1.6, 0, 0), new THREE.MeshBasicMaterial({ color: KIT[(bi + (s > 0 ? 1 : 0)) % 2].jersey, side: THREE.DoubleSide })), top = tiers[1][1] + tiers[1][2] * tiers[1][4]; box(0.15, 7, 0.15, steel, s * len * 0.3, top + 3.5, tiers[1][0] + tiers[1][2] * 0.95 + 0.3, g); f.position.set(s * len * 0.3, top + 6, tiers[1][0] + tiers[1][2] * 0.95 + 0.3); g.add(f); (out.flags ||= []).push(f); } });
  // the crowd: STADIUM JAM's figure and its material, one draw; six in ten wear a side's colour
  { const geo = figureGeometry(0), n = people.length, rand = new Float32Array(n * 3), mesh = new THREE.InstancedMesh(geo, crowdMaterial(U), n), d = new THREE.Object3D(), c = new THREE.Color(), by = [[], [], [], []]; geo.setAttribute('aRand', new THREE.InstancedBufferAttribute(rand, 3));
    people.sort((a, b) => a[4] - b[4]); people.forEach(([g, x, y, z, bi], i) => { d.position.set(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y); d.rotation.y = g.rotation.y + Math.PI + (R() - 0.5) * 0.3; const s = (0.9 + R() * 0.2) * 1.094; d.scale.set(s, s * 0.74, s); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
      const fan = R(); mesh.setColorAt(i, fan < 0.34 ? c.set(KIT[0].jersey) : fan < 0.6 ? c.set(KIT[1].pants) : c.set(CLOTHES[Math.floor(R() * CLOTHES.length)])); rand[i * 3] = R(); rand[i * 3 + 1] = R(); rand[i * 3 + 2] = R(); by[bi].push(i); });
    mesh.frustumCulled = false; S.add(mesh); out.crowd = mesh; out.count = n; out.spans = by.map(a => [a[0] ?? 0, a.length]); }
  const ext = out.ext = buildExterior(S, sides, { lean });
  // the sidelines: benches, players and a coach standing by, pylons, the sticks, the light towers
  out.bench = []; for (const s of [-1, 1]) { box(26, 0.5, 0.6, steel, 0, 0.45, s * (FIELD.W + 5)); box(26, 0.1, 0.5, new THREE.MeshLambertMaterial({ color: 0xc8ccd2 }), 0, 0.75, s * (FIELD.W + 5));
    box(3, 1.1, 1.4, new THREE.MeshLambertMaterial({ color: 0xe86a10 }), 16, 0.55, s * (FIELD.W + 5)); box(8, 2.6, 0.2, new THREE.MeshBasicMaterial({ color: s < 0 ? KIT[0].jersey : KIT[1].pants }), -18, 1.3, s * (FIELD.W + 7.2)); }
  const pyl = new THREE.MeshBasicMaterial({ color: 0xff6a10 }); for (const x of [-60, -50, 50, 60]) for (const z of [-FIELD.W, FIELD.W]) box(0.35, 0.55, 0.35, pyl, x, 0.27, z);
  out.sticks = [0, 1].map(i => { const g = new THREE.Group(); box(0.08, 2.6, 0.08, pyl, 0, 1.3, 0, g); box(0.5, 0.7, 0.06, i ? pyl : new THREE.MeshBasicMaterial({ color: 0x1a1a1a }), 0, 2.3, 0, g); g.position.z = -FIELD.W - 1.6; S.add(g); return g; });
  const lampM = new THREE.MeshBasicMaterial({ color: 0x555860 }); out.lampM = lampM; const masts = []; for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const g = new THREE.Group(); g.position.set(sx * 108, 0, sz * 84); g.lookAt(0, 0, 0); S.add(g); box(1.2, 46, 1.2, steel, 0, 23, 0, g); box(13, 6, 0.6, dark, 0, 47, 0.2, g); for (let i = 0; i < 15; i++) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.85, 10), lampM); l.position.set((i % 5 - 2) * 2.4, 45.2 + Math.floor(i / 5) * 1.9, 0.52); g.add(l); } masts.push(g); }
  // everything still is one mesh a surface, within each bank, tower and mast (each is hidden on its own); what moves is left alone
  for (const f of [...out.flags, ...ext.flags]) f.userData.dyn = true; for (const g of [...sides, ...ext.towers, ...masts, ...out.sticks]) g.userData.dyn = true; for (const g of [...sides, ...ext.towers, ...masts]) mergeStatic(g); mergeStatic(S);
  // the players and coach standing at each bench are made when the bodies have come
  out.staff = () => { if (lean) return; for (const s of [0, 1]) { const z = (s ? 1 : -1) * (FIELD.W + 3.2); [[-9, 51], [-5, 74], [3, 22], [8, 96], [12, 0]].forEach(([x, n], i) => { const p = makePlayer(s, n, { coach: i === 4 }); p.g.position.set(x, 0, z); p.g.rotation.y = s ? Math.PI : 0; p.update(0.5 + i, 0); S.add(p.g); out.bench.push(p); }); } };
  // rain and snow: streaks falling round where you look from, on the field's own scale so a table has its own small storm
  const NR = lean ? 900 : 1800, seedP = new Float32Array(NR * 3), rp = new Float32Array(NR * 6); for (let i = 0; i < NR * 3; i++) seedP[i] = Math.random();
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3).setUsage(THREE.DynamicDrawUsage)); const rm = new THREE.LineBasicMaterial({ color: 0xaab8c8, transparent: true, opacity: 0.35, depthWrite: false, fog: false }), rain = new THREE.LineSegments(rg, rm); rain.frustumCulled = false; rain.visible = false; W.add(rain);
  const frost = new THREE.Mesh(new THREE.PlaneGeometry(132, FIELD.W * 2 + 12), new THREE.MeshBasicMaterial({ color: 0xf2f6fa, transparent: true, opacity: 0, depthWrite: false })); frost.rotation.x = -Math.PI / 2; frost.position.y = 0.02; W.add(frost);
  const tc = new THREE.Color(), camL = new THREE.Vector3(); let time = 0;
  out.set = (kind, hour) => { out.kind = kind; out.hour = hour; out.wx = { ...WEATHER[kind] }; const wx = out.wx, [d, sc, sk, ac, lamps] = HOURS[hour], dim = 1 - 0.7 * ss(0.45, 0.95, wx.cloud), night = hour === 'NIGHT' ? 1 : hour === 'DUSK' ? 0.4 : 0, dir = new THREE.Vector3(...d).normalize();
    sun.position.copy(dir).multiplyScalar(50); sun.color.set(sc); sun.intensity = sk * dim; hemi.color.set(ac).lerp(tc.set(0xffffff), 0.45); hemi.groundColor.set(0x2c3a28); hemi.intensity = (hour === 'NIGHT' ? 0.2 : hour === 'DUSK' ? 0.6 : 1.05) * (0.65 + 0.35 * dim);
    flood.intensity = 2.4 * Math.max(lamps, 0.4 * (1 - dim)); lampM.color.set(flood.intensity > 0.5 ? 0xfffbe8 : 0x555860); out.night = night; 
    const fogC = new THREE.Color(ac).lerp(tc.set(0x8a929c), 0.3 + 0.5 * wx.cloud).multiplyScalar(hour === 'NIGHT' ? 0.22 : hour === 'DUSK' ? 0.7 : 1); scene.fog.color.copy(fogC); scene.fog.density = 0.0009 + 0.004 * wx.rain + 0.004 * wx.snow + 0.011 * wx.mist * wx.mist;
    AIR.mist[0] = 0.0006 + 0.012 * wx.mist; AIR.mist[1] = 1 / (3 + 5 * wx.mist); AIR.mist[2] = -0.1; AIR.sun[0] = dir.x; AIR.sun[1] = dir.y; AIR.sun[2] = dir.z; const glow = hour === 'NIGHT' ? 0 : 0.06 * dim; tc.set(sc); AIR.sunC[0] = tc.r * glow; AIR.sunC[1] = tc.g * glow; AIR.sunC[2] = tc.b * glow;
    ext.set(night); frost.material.opacity = wx.snow * 0.5; rm.color.set(wx.snow ? 0xffffff : 0xaab8c8); out.fogC = new THREE.Color(0x02030a); return out; };
  // shown: the stadium and sky are drawn (not in passthrough); cam: the eye; centre: where on the field the storm is centred; table: the field is a table
  out.update = (dt, cam, shown, table, centre) => { time += dt; U.uTime.value = time; out.energy += (0.08 - out.energy) * Math.min(1, dt * 0.35); U.uEnergy.value = out.energy; S.visible = shown;
    camL.copy(cam); W.worldToLocal(camL); for (const g of sides) { g.visible = !table || camL.y > 150 || camL.dot(g.userData.n) < 30; } hideSpan(out.crowd, sides.map(g => g.visible), out.spans);
    ext.update(dt, time, sides.map(g => g.visible), out.wx.wind);
    for (const f of out.flags) f.rotation.y = Math.sin(time * 2.2 + f.position.x) * 0.25 * (0.3 + out.wx.wind) + 0.4;
    const fall = out.wx.rain + out.wx.snow, n = Math.round(NR * Math.min(1, fall)); rain.visible = n > 0; if (!n) return;
    const snow = out.wx.snow > 0, bx = table ? 66 : 16, bz = table ? 32 : 16, bh = table ? 26 : 14, v = snow ? 2.2 : 16, L = snow ? 0.12 : table ? 1.6 : 0.7, wx = out.wx.wind * (snow ? 3 : 2), cx = table ? 0 : centre.x, cz = table ? 0 : centre.z;
    for (let i = 0; i < n; i++) { const x = cx + ((seedP[i * 3] * 2 * bx + wx * time) % (2 * bx)) - bx, z = cz + (seedP[i * 3 + 2] * 2 - 1) * bz + (snow ? Math.sin(time + i) * 0.4 : 0), y = bh - ((seedP[i * 3 + 1] * bh + time * v) % bh); rp[i * 6] = x; rp[i * 6 + 1] = y; rp[i * 6 + 2] = z; rp[i * 6 + 3] = x - wx / v * L; rp[i * 6 + 4] = y + L; rp[i * 6 + 5] = z; }
    rg.setDrawRange(0, n * 2); rg.attributes.position.needsUpdate = true; rm.opacity = snow ? 0.9 : 0.22 + 0.2 * out.wx.rain; };
  const hidden = new Set(), zero = new THREE.Matrix4().makeScale(0, 0, 0), keep = new Map(), m4 = new THREE.Matrix4();
  function hideSpan(mesh, vis, sp) { for (let b = 0; b < 4; b++) { const want = !vis[b]; if (want === hidden.has(b)) continue; const [a, n] = sp[b]; for (let i = a; i < a + n; i++) { if (want) { mesh.getMatrixAt(i, m4); keep.set(i, m4.clone()); mesh.setMatrixAt(i, zero); } else if (keep.has(i)) { mesh.setMatrixAt(i, keep.get(i)); keep.delete(i); } } want ? hidden.add(b) : hidden.delete(b); mesh.instanceMatrix.needsUpdate = true; } }
  out.cheer = (v) => { out.energy = Math.min(1, out.energy + v); };
  out.lights = { sun, hemi, flood }; out.set('CLEAR', 'DAY'); return out;
}
