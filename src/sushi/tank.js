// the cart's koi tank (owner, 30 Nov 2026: "make the back of the food cart a huge fish tank with koi fish swimming, real water physics (pull from market apartment 100%)"): the whole back of the cart behind the counter, THE MARKET's apartment tank brought over as it is. Its look is the market's own file (../150ja-tankfx.js: sand, stones, wood, plants, glass, water, the light in it); its build, the water's wave equation, the caustics, the bubbles and the way each koi swims are the market's (src/150k-fishtank.js, src/141f-fishes.js), set down here without the apartment's settings. A pot of food on the counter: a pinch let go over the water and the koi rise for it; unfed they slow through the night
import * as THREE from 'three';
import { G, V3, mat, cyl, mesh } from './ctx.js';
import * as T from './tex.js';
import { Item } from './items.js';
import { PH } from './physics.js';
import { TANKFX } from '../150ja-tankfx.js';

// where it stands, in the cart's metres: its length, depth and height of glass, the height of its stand, its middle's z (plan: behind the back counter, between the back posts and the playhouse wall)
export const TANK = { W: 2.24, D: 0.5, H: 0.85, SH: 0.92, Z: 2.09 };
const GL = 0.012, NX = TANKFX.NX, NZ = TANKFX.NZ, HUNGRY = 0.3;
const hs = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const KOI = ['pfkoi', 'koi_showa', 'koi_gold', 'koi_sanke', 'koi_platinum', 'koi_asagi', 'koi_orange', 'koi_black', 'koi', 'koi_showa', 'koi_gold', 'koi_sanke'];   // the market's koi, each its own coat
const B64 = (s) => { const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u; }, F32 = (s) => new Float32Array(B64(s).buffer), U16 = (s) => new Uint16Array(B64(s).buffer);

// a pinch of fish food between the fingers: let go over the tank it is scattered on the water
class Pinch extends Item { constructor() { const g = new THREE.Group(); mesh(new THREE.IcosahedronGeometry(0.008, 0), mat({ color: 0xa0602a }), 0, 0, 0, g).castShadow = false; super('pinch', g, { radius: 0.03, name: 'pinch of fish food' }); }
  hint() { return 'let it go over the koi tank'; } onGround() { this.remove(); } }

// the market's fish (141f): a body one unit long that swims by a wave down it, each fish of a school its own phase and beat
const swimMat = (map, vc) => { const m = new THREE.MeshLambertMaterial({ map: map || null, vertexColors: !!vc, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*.3;');
    sh.vertexShader = 'attribute vec3 aSw;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float w=clamp(.5-position.x,0.,1.), ph=aSw.x, a=aSw.y; transformed.z+=a*(.04+w*w*.22)*sin(ph+position.x*7.); }`); };
  m.customProgramCacheKey = () => 'koiswim' + (map ? 1 : 0) + (vc ? 1 : 0); return m; };
const fishGeo = (d) => { const g = new THREE.BufferGeometry(); if (d.u) { g.setAttribute('position', new THREE.BufferAttribute(F32(d.p), 3)); g.setAttribute('uv', new THREE.BufferAttribute(U16(d.u), 2, true)); g.setIndex(new THREE.BufferAttribute(U16(d.i), 1)); }
  else { const p = F32(d.p), c = B64(d.c), n = c.length / 3, C = new Float32Array(n * 3), q = new THREE.Color(); for (let i = 0; i < n; i++) { q.setRGB(c[i * 3] / 255, c[i * 3 + 1] / 255, c[i * 3 + 2] / 255, THREE.SRGBColorSpace); C[i * 3] = q.r; C[i * 3 + 1] = q.g; C[i * 3 + 2] = q.b; }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); }
  g.computeVertexNormals(); g.computeBoundingSphere(); return g; };

export function buildTank(scene) {
  const { W: TW, D: TD, H: TH, SH } = TANK, SW = TW - 2 * GL, SD = TD - 2 * GL, WY = SH + TH * 0.9, W2 = SW / 2, D2 = SD / 2;
  const FX = TANKFX.kit || (TANKFX.kit = TANKFX.make()), U = FX.uniforms(), sandY = FX.sandY(SH, SD);
  const tg = new THREE.Group(); tg.position.set(0, 0, TANK.Z); tg.userData.nopick = true; scene.add(tg);
  const tank = { ready: false, hunger: 0.12, fed: 0, root: tg };
  const S = { SW, SD, SH, WY, sandY, h: new Float32Array(NX * NZ), p: new Float32Array(NX * NZ), acc: 0, E: 0, steps: 0, fish: [], sch: {}, bubs: [], pel: [], t: Math.random() * 100, wt: 0, up: 0 }; tank.T = S; tank.flakes = S.pel;
  const P = (geo, m, x = 0, y = 0, z = 0, cast = false) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = false; o.userData.nopick = true; tg.add(o); return o; };
  const IN = (gm, ro, y = 0) => { const m = P(gm[0], gm[1], 0, y, 0); if (ro) m.renderOrder = ro; return m; };
  U.uWD.value.set(SW, SD); U.uB0.value.set(-SW / 2, SH + 0.02, -SD / 2); U.uB1.value.set(SW / 2, WY, SD / 2); U.uTop.value = WY - 0.006; U.uBar.value.set(TW / 2 - 0.08, SH + TH + 0.04, 0.05);
  // a few parts in their own colours as one mesh: [geometry, rgb, x, y, z, rx, ry, rz]
  const ONE = new V3(1, 1, 1), merge = (list) => { let n = 0; const Gs = list.map(([q, col, x, y, z, rx = 0, ry = 0, rz = 0]) => { const a = q.index ? q.toNonIndexed() : q; a.applyMatrix4(new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), ONE)); a.computeVertexNormals(); n += a.attributes.position.count; return [a, col]; });
    const Pp = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), cc = new THREE.Color(); let o = 0;
    for (const [a, col] of Gs) { const k = a.attributes.position.count; Pp.set(a.attributes.position.array, o * 3); N.set(a.attributes.normal.array, o * 3); cc.setRGB(col[0] / 255, col[1] / 255, col[2] / 255, THREE.SRGBColorSpace); for (let i = 0; i < k; i++) { C[(o + i) * 3] = cc.r; C[(o + i) * 3 + 1] = cc.g; C[(o + i) * 3 + 2] = cc.b; } o += k; }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(Pp, 3)); bg.setAttribute('normal', new THREE.BufferAttribute(N, 3)); bg.setAttribute('color', new THREE.BufferAttribute(C, 3)); return bg; };
  const vc = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true, ...o }), wv = (o, w) => FX.wet(vc(o), U, { grain: 2, ...w }), B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  // the stand: the cart's own dark wood, a cabinet the length of the tank
  { const wood = T.surface(mat({ map: T.photo('wood_dark'), color: 0x9a8070 }), { grime: 0.4 }); P(B(TW + 0.06, SH - 0.03, TD + 0.06), wood, 0, (SH - 0.03) / 2, 0, true); P(B(TW + 0.12, 0.03, TD + 0.1), wood, 0, SH - 0.015, 0); }
  if (PH.ready) PH.box(0, (SH + TH + 0.12) / 2, TANK.Z, TW / 2 + 0.03, (SH + TH + 0.12) / 2, TD / 2 + 0.03);   // solid to what is thrown at it
  // the classic hooded tank of the time: moulded black trim top and bottom, a centre brace, a low hood with its feeding flap, the tube under it; clear silicone in the corners
  { const tc = [24, 24, 26], RL = []; for (const [y, h, o] of [[SH + TH - 0.012, 0.045, 0.018], [SH + 0.012, 0.04, 0.016]]) RL.push([B(TW + o * 2, h, o), tc, 0, y, -TD / 2 - o / 2 + 0.004], [B(TW + o * 2, h, o), tc, 0, y, TD / 2 + o / 2 - 0.004], [B(o, h, TD), tc, -TW / 2 - o / 2 + 0.004, y, 0], [B(o, h, TD), tc, TW / 2 + o / 2 - 0.004, y, 0]);
    RL.push([B(0.03, 0.012, TD - 0.04), tc, 0, SH + TH + 0.01, 0]);
    const hp = new THREE.Shape(); hp.moveTo(-TD / 2 - 0.02, 0); hp.lineTo(TD / 2 + 0.02, 0); hp.lineTo(TD / 2 + 0.02, 0.11); hp.lineTo(-TD / 2 + 0.06, 0.11); hp.lineTo(-TD / 2 - 0.02, 0.05); hp.closePath();
    const hg = new THREE.ExtrudeGeometry(hp, { depth: TW + 0.03, bevelEnabled: false }); hg.rotateY(Math.PI / 2); hg.translate(-(TW + 0.03) / 2, 0, 0);
    RL.push([hg, tc, 0, SH + TH + 0.012, 0], [B(TW * 0.4, 0.004, 0.12), [12, 12, 14], -TW * 0.18, SH + TH + 0.123, -TD * 0.18], [B(0.06, 0.012, 0.02), [58, 58, 62], -TW * 0.18, SH + TH + 0.13, -TD * 0.18 - 0.07]);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) RL.push([B(0.008, TH - 0.03, 0.008), [30, 32, 34], sx * (TW / 2 - GL - 0.003), SH + TH / 2, sz * (TD / 2 - GL - 0.003)]);
    P(merge(RL), vc({ flatShading: false, roughness: 0.55 })); }
  const bar = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }); P(B(TW * 0.8, 0.012, 0.03), bar, 0, SH + TH + 0.03, 0.05);
  // the kit every tank has: a dark backing on the back glass, the filter's intake and return in one back corner, the heater and a thermometer in the other; the side panes mirror the water from inside
  { const blk = [18, 20, 24], Cy = (r, l) => new THREE.CylinderGeometry(r, r, l, 8), pl = (w, h, ry, x, y, z) => { const g = new THREE.PlaneGeometry(w, h); g.rotateY(ry); g.translate(x, y, z); return g; };
    IN([merge([[Cy(0.012, TH * 0.7), blk, -SW / 2 + 0.06, SH + TH * 0.55, SD / 2 - 0.05], [B(0.05, 0.07, 0.05), blk, -SW / 2 + 0.06, SH + TH * 0.2, SD / 2 - 0.05], [Cy(0.01, 0.3), blk, -SW / 2 + 0.2, WY + 0.03, SD / 2 - 0.05, 0, 0, Math.PI / 2],
      [Cy(0.014, 0.26), [190, 210, 215], SW / 2 - 0.06, SH + TH * 0.5, SD / 2 - 0.05], [Cy(0.015, 0.04), [230, 120, 40], SW / 2 - 0.06, SH + TH * 0.5 - 0.15, SD / 2 - 0.05], [B(0.012, 0.14, 0.004), [235, 235, 225], SW / 2 - 0.14, SH + TH * 0.6, SD / 2 - 0.012]]), wv({ flatShading: false, roughness: 0.6 }, { grain: 0 })]);
    IN([pl(SW, TH - 0.01, Math.PI, 0, SH + TH / 2, SD / 2 - 0.004), FX.wet(new THREE.MeshStandardMaterial({ color: 0x060b12, roughness: 1 }), U, { far: 0.3 })]);
    const lm = FX.wet(new THREE.MeshStandardMaterial({ color: 0x04080c, roughness: 1 }), U, { far: 1.5 }); IN([pl(SD, WY - SH, Math.PI / 2, -SW / 2 + 0.002, (WY + SH) / 2, 0), lm]); IN([pl(SD, WY - SH, -Math.PI / 2, SW / 2 - 0.002, (WY + SH) / 2, 0), lm]); }
  // the sand, the stones, the wood and the plants: lit by the tank's own light, the surface's caustics moving over all of it
  const SG = FX.sand(SW, SD, SH, sandY, U, [0.86, 0.8, 0.66]), sand = SG[1]; IN(SG, 0, SH + 0.04);
  const BD = FX.bed(SW, SD, SH, WY, sandY, U); IN(BD.pebbles); IN(BD.driftwood); IN(BD.plants); S.anch = BD.anch;
  // the water: shafts of light and motes through its depth, its open top a live surface, the glass round it
  IN(FX.rays(SW, SD, SH, WY, U), 2); S.surf = IN(FX.surface(SW, SD, WY, U), 3, WY);
  { const gg = merge([[B(TW, TH, GL), [255, 255, 255], 0, SH + TH / 2, -TD / 2 + GL / 2], [B(TW, TH, GL), [255, 255, 255], 0, SH + TH / 2, TD / 2 - GL / 2], [B(GL, TH, TD), [255, 255, 255], -TW / 2 + GL / 2, SH + TH / 2, 0], [B(GL, TH, TD), [255, 255, 255], TW / 2 - GL / 2, SH + TH / 2, 0]]); gg.deleteAttribute('color'); IN(FX.glass(gg, U), 4); }
  // what THE MARKET's copy of the cart shows of the tank (tools/ramen-cart.cjs shows it while it reads the cart): the lit water as one plain block; never drawn here
  { const far = P(B(SW, WY - SH - 0.03, SD), mat({ color: 0x5fa8a4, emissive: 0x5fa8a4, emissiveIntensity: 0.9 }), 0, (WY + SH) / 2 + 0.015, 0); far.visible = false; tank.far = far; }
  // the bubbles and the food: small instanced spheres
  const bub = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), FX.bubble(U), 72); bub.count = 0; bub.frustumCulled = false; bub.instanceMatrix.setUsage(THREE.DynamicDrawUsage); bub.userData.nopick = true; tg.add(bub); bub.renderOrder = 3;
  const food = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xa0602a, roughness: 0.9 }), 16); food.count = 0; food.frustumCulled = false; food.instanceMatrix.setUsage(THREE.DynamicDrawUsage); food.userData.nopick = true; tg.add(food);
  // the live surface: a height for every point of a 96 x 56 grid, stepped 60 times a second; its curvature is the light it focuses onto the sand
  const ftx = new THREE.DataTexture(new Uint8Array(NX * NZ * 4).fill(128), NX, NZ); ftx.magFilter = ftx.minFilter = THREE.LinearFilter; ftx.needsUpdate = true; U.uF.value = ftx;
  // fresh water under a warm white tube
  { const at = [0.55, 0.82, 0.84], ad = 2.2, L = new THREE.Color('#fff0d8'); U.uWC.value.setRGB(...at); U.uFog.value = 0.55 / ad; U.uAb.value.set(1 - at[0], 1 - at[1], 1 - at[2]).multiplyScalar(0.9 / Math.max(0.6, ad)); sand.color.setRGB(0.86, 0.8, 0.66); U.uL.value.copy(L); U.uK.value = 1; bar.color.copy(L); }

  // ---- the koi: one small instanced school a coat, the market's own models and swim
  fetch('/sushi-assets/koi.json').then((r) => r.json()).then((D) => { const tl = new THREE.TextureLoader(), n = {}; for (const id of KOI) n[id] = (n[id] || 0) + 1;
    for (const id in n) { const d0 = D[id]; if (!d0) continue; const d = d0.of ? { ...D[d0.of], ...d0 } : d0; let map = null; if (d.t) { map = tl.load(d.t); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; }
      const g = fishGeo(d), sw = new THREE.InstancedBufferAttribute(new Float32Array(n[id] * 3), 3); sw.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aSw', sw);
      const im = new THREE.InstancedMesh(g, FX.wet(swimMat(map, !d.t), U, { gain: 0.45 }), n[id]); im.count = 0; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.userData.nopick = true; tg.add(im); S.sch[id] = { im, sw, n: 0 }; }
    KOI.forEach((id, i) => { if (!S.sch[id]) return; const R = Math.random, a = S.anch[Math.floor(R() * S.anch.length)], L = 0.27 * (0.82 + hs(i, 5) * 0.36);
      const f = { id, L, sp: 0.1, v: 0.07, x: (hs(i, 21) - 0.5) * SW * 0.7, z: (hs(i, 22) - 0.5) * SD * 0.5, y: SH + 0.3 + hs(i, 23) * (WY - SH - 0.45), h: hs(i, 24) * 6.28, tx: 0, ty: 0, tz: 0, t: 0, ph: hs(i, 25) * 6.28, pt: 0, k: 0.75 + R() * 0.5, lazy: R() * 0.45, d0: 0.35 + R() * 0.18, dir: R() < 0.5 ? 1 : -1, ax: a[0], az: a[1], rest: 0, dart: 0 };
      f.d1 = f.d0 + (0.8 - f.d0) * (0.5 + R() * 0.5); f.tx = f.x; f.ty = f.y; f.tz = f.z; S.fish.push(f); });
    tank.ready = S.fish.length > 0; }).catch((e) => console.warn('the koi did not come', e));
  // a koi cruises the length of the tank and back, at its own pace and depth, resting now and then (the market's "cruise")
  const pick = (f, x0, x1, z0, z1, yb, yt) => { const R = Math.random, yy = () => yb + (yt - yb) * (f.d0 + (f.d1 - f.d0) * R()); f.rest = R() < f.lazy ? 1 + R() * 3 : 0;
    if (R() < 0.8) { f.dir = -f.dir; f.tx = f.dir > 0 ? x1 - R() * (x1 - x0) * 0.12 : x0 + R() * (x1 - x0) * 0.12; f.tz = z0 + (z1 - z0) * (0.25 + 0.5 * R()); f.ty = yy(); f.t = 8 + R() * 8; }
    else { f.t = 3 + R() * 6; f.tx = x0 + R() * (x1 - x0); f.tz = z0 + R() * (z1 - z0); f.ty = yy(); } };

  // ---- the water's physics: a height field (the wave equation, damped, walls reflecting); ripples travel at .25 m/s whichever way they go
  const poke = (x, z, a, r) => { const dx = SW / (NX - 1), dz = SD / (NZ - 1), cx = (x + SW / 2) / dx, cz = (z + SD / 2) / dz, R = Math.ceil(r / dx) + 1;
    for (let j = Math.max(0, Math.floor(cz - R)); j <= Math.min(NZ - 1, Math.ceil(cz + R)); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(NX - 1, Math.ceil(cx + R)); i++) { const d2 = ((i - cx) * dx) ** 2 + ((j - cz) * dz) ** 2; if (d2 < r * r * 4) S.h[j * NX + i] -= a * Math.exp(-d2 / (r * r)); } };
  const step = () => { const sp = 0.25, h = S.h, p = S.p, Dm = 0.994, a = (sp / 60 * (NX - 1) / SW) ** 2, b = (sp / 60 * (NZ - 1) / SD) ** 2, q = Math.min(1, 0.46 / (a + b)), Cx = a * q, Cz = b * q; let E = 0, pk = 0;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i, c = h[k], l = h[i ? k - 1 : k], r = h[i < NX - 1 ? k + 1 : k], u = h[j ? k - NX : k], d = h[j < NZ - 1 ? k + NX : k]; p[k] = (2 * c - p[k] + Cx * (l + r - 2 * c) + Cz * (u + d - 2 * c)) * Dm; const m = Math.abs(p[k]); E += m; if (m > pk) pk = m; }
    S.h = p; S.p = h; S.E = E / (NX * NZ); S.peak = pk; S.steps++; };
  const shape = () => { const h = S.h, g = S.surf.geometry, Pp = g.attributes.position, N = g.attributes.normal, dx = SW / (NX - 1), dz = SD / (NZ - 1), F = ftx.image.data;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i, l = h[i ? k - 1 : k], r = h[i < NX - 1 ? k + 1 : k], u = h[j ? k - NX : k], d = h[j < NZ - 1 ? k + NX : k], sx = (r - l) / (2 * dx), sz = (d - u) / (2 * dz), n = 1 / Math.hypot(sx, 1, sz);
      Pp.setY(k, h[k]); N.setXYZ(k, -sx * n, n, -sz * n); F[k * 4] = Math.max(0, Math.min(255, 128 - (l + r + u + d - 4 * h[k]) * 26000)); }
    Pp.needsUpdate = N.needsUpdate = true; ftx.needsUpdate = true; };
  tank.water = { poke, get peak() { return S.peak || 0; }, get steps() { return S.steps; } };

  // ---- the food on the counter's end, and the water's open top to let a pinch go over
  const potM = T.surface(mat({ color: 0x7a5232 }), { grime: 0.3 }), pot = new V3(-1.0, 0.95, 1.44);
  cyl(0.035, 0.03, 0.06, potM, pot.x, 0.93, pot.z, scene, 12).userData.keep = true; cyl(0.032, 0.032, 0.006, mat({ color: 0x8a6a3a }), pot.x, 0.958, pot.z, scene, 12).userData.keep = true;
  G.sources.push({ pos: pot, r: 0.06, name: 'fish food (a pinch)', can: () => true, take: () => new Pinch() });
  for (const x of [-0.75, 0, 0.75]) { const over = new V3(x, WY + 0.08, TANK.Z - 0.1); G.targets.push({ getPos: () => over, r: 0.5, prio: 2, accepts: (it) => it.kind === 'pinch', receive: (it) => { const at = it.obj.position.x; it.remove(); tank.feed(Math.abs(at - x) < 0.6 ? at : x); } }); }
  tank.feed = (x = 0) => { S.up = 30; const cx = Math.max(-W2 + 0.2, Math.min(W2 - 0.2, x)), cz = -SD * 0.15 + (Math.random() - 0.5) * SD * 0.3;
    for (let i = 0; i < 12; i++) { const px = cx + (Math.random() - 0.5) * 0.25, pz = Math.max(-D2 + 0.03, Math.min(D2 - 0.03, cz + (Math.random() - 0.5) * 0.18)); S.pel.push({ x: px, y: WY, z: pz, t: Math.random() * 0.4 }); poke(px, pz, 0.004, 0.025); }
    S.pel.splice(0, Math.max(0, S.pel.length - 16)); G.audio?.play('plop', new V3(cx, WY, TANK.Z)); G.talk?.seen?.('feed the koi'); };

  // ---- each frame: the fish swim, the bubbles rise, the food falls, the surface moves
  const Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), E3 = new THREE.Euler(0, 0, 0, 'XYZ'), Pv = new V3(), Sv = new V3(), WHITE = new THREE.Color(1, 1, 1);
  tank.update = (dt) => { const K = G.clock, run = K && K.running ? (dt * K.speed) / K.run : 0; dt = Math.min(dt, 0.05); S.t += dt; S.wt += dt * 0.4; U.uT.value = S.wt; U.uE.value = Math.min(1, S.E * 400);
    tank.hunger = Math.min(1, tank.hunger + run / 0.75); const vigor = 1 - 0.6 * Math.max(0, (tank.hunger - HUNGRY) / (1 - HUNGRY));
    const up = S.up > 0 ? Math.min(1, S.up / 3, (30 - S.up) / 0.6) : 0; if (S.up > 0) S.up -= dt;   // fed: they swim to the top and quicker, then settle back
    // the filter's return stirs one corner a little, always
    if (Math.random() < dt * 6) poke(-W2 + 0.1 + Math.random() * 0.22, D2 - 0.1, 0.0008, 0.035); if (Math.random() < dt * 2) poke((Math.random() - 0.5) * SW * 0.9, (Math.random() - 0.5) * SD * 0.9, 0.00035, 0.05);
    if (S.bubs.length < 60 && Math.random() < dt * 7) S.bubs.push({ x: -W2 + 0.1 + Math.random() * 0.2, y: WY - 0.03 - Math.random() * 0.12, z: D2 - 0.1 + (Math.random() - 0.5) * 0.04, r: 0.0015 + Math.random() * 0.002, ph: Math.random() * 6 });
    tg.updateWorldMatrix(true, false); U.uTI.value.copy(tg.matrixWorld).invert(); if (G.camera) U.uCam.value.setFromMatrixPosition(G.camera.matrixWorld).applyMatrix4(U.uTI.value);
    // a hand put in through the hood's flap rings the water
    let scare = 0;
    for (const h of G.hands || []) { if (!h.active && G.mode !== 'vr') continue; const hp = h.pos, lz = hp.z - TANK.Z; if (Math.abs(hp.x) < W2 && Math.abs(lz) < D2 && hp.y < WY + 0.01 && hp.y > SH) { const v = h.vs ? h.vs.length() : 0.5; if (Math.random() < dt * 20) poke(hp.x, lz, Math.min(0.006, 0.0006 + v * 0.002), 0.025); if (v > 0.3) scare = 1; } }
    let nb = 0; for (let i = S.bubs.length - 1; i >= 0; i--) { const b = S.bubs[i]; b.y += (0.05 + b.r * 30) * dt; b.ph += dt * 9; b.x += Math.sin(b.ph) * 0.012 * dt; b.z += Math.cos(b.ph * 0.7) * 0.008 * dt; if (b.y >= WY - b.r) { poke(b.x, b.z, 0.0005 + b.r * 0.18, 0.035); S.bubs.splice(i, 1); continue; }
      if (nb < 72) { Mx.compose(Pv.set(b.x, b.y, b.z), Q.identity(), Sv.setScalar(b.r)); bub.setMatrixAt(nb++, Mx); } }
    bub.count = nb; bub.instanceMatrix.needsUpdate = true;
    // the food: floats a moment where it fell, then sinks and drifts, and is gone when a fish takes it or it lies on the sand a while
    let nf = 0; for (let i = S.pel.length - 1; i >= 0; i--) { const q = S.pel[i]; q.t += dt; if (q.t > 1.4) q.y = Math.max(sandY(q.x, q.z) + 0.006, q.y - 0.035 * dt); else q.y = WY - 0.004; q.x += Math.sin(q.t * 1.3 + i) * 0.004 * dt;
      if (q.t > 40) { S.pel.splice(i, 1); continue; } if (nf < 16) { Mx.compose(Pv.set(q.x, q.y, q.z), Q.identity(), Sv.setScalar(0.008)); food.setMatrixAt(nf++, Mx); } }
    food.count = nf; food.instanceMatrix.needsUpdate = true;
    // the fish: each turns smoothly, keeps off the glass and its neighbours; fed, it rises and chases the food; at the top it breaks the surface
    for (const k in S.sch) S.sch[k].n = 0;
    for (const f of S.fish) { const m = f.L * 0.55 + 0.03, x0 = -W2 + m, x1 = W2 - m, z0 = -D2 + Math.min(m, D2 * 0.8), z1 = D2 - Math.min(m, D2 * 0.8), yb = sandY(f.x, f.z) + f.L * 0.22 + 0.03, yt = WY - f.L * 0.18 - 0.02; let sp = f.sp * f.k * vigor * (1 + up * 0.8); f.t -= dt; if (f.rest > 0 && !up) { f.rest -= dt; sp *= 0.08; } if (scare) { f.dart = 0.8; f.rest = 0; } if (f.dart > 0) { f.dart -= dt; sp *= 2.6; } else if (Math.random() < dt * 0.03) f.dart = 0.5;
      let tgt = null; if (S.pel.length && up > 0) { let bd = 1e9; for (const q of S.pel) { const d = Math.hypot(q.x - f.x, q.y - f.y, q.z - f.z); if (d < bd) { bd = d; tgt = q; } } }
      if (tgt) { f.tx = tgt.x; f.ty = tgt.y; f.tz = tgt.z; sp *= 1.4; if (Math.hypot(tgt.x - f.x, tgt.y - f.y, tgt.z - f.z) < f.L * 0.45) { S.pel.splice(S.pel.indexOf(tgt), 1); if (tgt.y > WY - 0.03) poke(tgt.x, tgt.z, 0.003, 0.03); f.t = 0; tank.fed++; tank.hunger = Math.max(0, tank.hunger - 0.05); } }
      else if (f.t <= 0 || Math.hypot(f.tx - f.x, f.tz - f.z) < f.L * 0.6) pick(f, x0, x1, z0, z1, yb, yt);
      const ty = up > 0 && !tgt ? yt - 0.02 : f.ty;
      const want = Math.atan2(-(f.tz - f.z), f.tx - f.x), dh = Math.atan2(Math.sin(want - f.h), Math.cos(want - f.h)); { const tr = 1.6 * Math.min(1, 0.4 + 0.12 / f.L); f.h += Math.max(-tr * dt, Math.min(tr * dt, dh)); } f.v += (sp * (Math.abs(dh) < 1.2 ? 1 : 0.35) - f.v) * Math.min(1, dt * 1.2);
      for (const o of S.fish) { if (o === f) continue; const ax = f.x - o.x, az = f.z - o.z, ay = f.y - o.y, d = Math.hypot(ax, ay, az), r = (f.L + o.L) * 0.42; if (d < r && d > 1e-4) { const k = (r - d) / r * dt * 0.5; f.x += ax / d * k; f.z += az / d * k; f.y += ay / d * k * 0.5; } }
      f.x += Math.cos(f.h) * f.v * dt; f.z -= Math.sin(f.h) * f.v * dt; if (f.x < x0 || f.x > x1 || f.z < z0 || f.z > z1) { f.x = Math.max(x0, Math.min(x1, f.x)); f.z = Math.max(z0, Math.min(z1, f.z)); f.t = 0; }
      const vy = (ty - f.y) * Math.min(1, dt * 0.8); f.y = Math.max(yb, Math.min(yt, f.y + vy)); f.pt += (Math.max(-0.4, Math.min(0.4, vy / Math.max(dt, 1e-3) / Math.max(f.v, 0.05))) - f.pt) * Math.min(1, dt * 3);
      if (f.y > yt - 0.01 && f.v > 0.03 && Math.random() < dt * 8) poke(f.x + Math.cos(f.h) * f.L * 0.4, f.z - Math.sin(f.h) * f.L * 0.4, 0.0006 * f.v / 0.1, 0.03 + f.L * 0.1);   // (a koi this size, a gentler ring than the market's small fish make)
      f.ph += dt * (3 + 12 * f.v) * Math.min(1, Math.sqrt(0.16 / f.L));
      const C = S.sch[f.id], i = C.n++; E3.set(0, f.h, f.pt); Q.setFromEuler(E3); Mx.compose(Pv.set(f.x, f.y, f.z), Q, Sv.setScalar(f.L)); C.im.setMatrixAt(i, Mx); C.im.setColorAt(i, WHITE); C.sw.setXYZ(i, f.ph, 0.6 + Math.min(1.4, f.v * 2), 0); }
    for (const k in S.sch) { const C = S.sch[k]; C.im.count = C.n; C.im.instanceMatrix.needsUpdate = true; if (C.im.instanceColor) C.im.instanceColor.needsUpdate = true; C.sw.needsUpdate = true; }
    // the surface: 60 steps a second (at most three a frame), then shaped
    S.acc = Math.min(S.acc + dt, 0.05); let n = 0; while (S.acc >= 1 / 60) { S.acc -= 1 / 60; step(); n++; } if (n) shape(); };
  tank.state = () => (tank.hunger > HUNGRY ? 'hungry' : 'fed');
  G.clock?.on('reset', () => { tank.hunger = 0.12; S.pel.length = 0; tank.fed = 0; S.up = 0; });
  G.tank = tank; return tank;
}
