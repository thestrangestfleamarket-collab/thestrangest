// FOURTH & LONG's stadium, drawn only when asked for (the field floats alone in the air otherwise): two tiers of concrete steps with STADIUM JAM's crowd in the seats (each side's fans in its colours), the boards, benches, pylons, sticks, light towers and flags; the light by the hour, THE MARKET's haze in every material (../sushi/air.js), and the weather over the field: clear, overcast, rain, fog, snow
import * as THREE from 'three';
import { AIR, installAir } from '../sushi/air.js';
import { figureGeometry, crowdMaterial, CLOTHES } from '../jam/stadium.js';
import { FIELD } from './sim.js';
import { KIT, makePlayer } from './players.js';
import { buildExterior } from './exterior.js';
import { mergeStatic } from '../sushi/ctx.js';
import { realCrowd } from './crowd.js';
import { buildSky } from '../sushi/sky.js';
import * as EPH from '../sushi/ephem.js';

// how much farther from the field the stands sit than they first did (yards): room for the benches, the cameras and a walk round
export const GAP = 8;
export const WEATHER = { CLEAR: { cloud: 0.12, rain: 0, snow: 0, mist: 0.04, wind: 0.15 }, OVERCAST: { cloud: 0.82, rain: 0, snow: 0, mist: 0.18, wind: 0.35 }, RAIN: { cloud: 0.94, rain: 0.75, snow: 0, mist: 0.3, wind: 0.5 }, FOG: { cloud: 0.6, rain: 0, snow: 0, mist: 1, wind: 0.05 }, SNOW: { cloud: 0.9, rain: 0, snow: 0.8, mist: 0.35, wind: 0.3 } };
// where the sun stands and what it gives: [its direction, its colour, its strength, the air's colour, how much the towers' lamps are needed]
export const HOURS = { DAY: [[0.35, 0.85, 0.3], 0xfff4e4, 3.1, 0x6fa8e8, 0], DUSK: [[0.9, 0.17, 0.32], 0xffa860, 2.2, 0xd8845a, 0.45], NIGHT: [[-0.5, 0.35, -0.6], 0x8fa6d8, 0.22, 0x1a2c58, 1] };
// the sky's moments (New York, an October evening with the moon well up): early afternoon, the sun just over the stands, night
EPH.site(40.71, -74.0);
const JD = (() => { const y = new Date().getUTCFullYear(), at = (day, h) => EPH.jdOf(Date.UTC(y, 9, day) + (h + 74 / 15) * 3600e3); let best = 12, top = -99, dusk = 17.5, near = 99;
  for (let d = 1; d <= 31; d++) { const m = EPH.seen('moon', at(d, 21.5)), v = m.alt * (0.3 + m.lit); if (m.alt > 15 && v > top) { top = v; best = d; } }
  for (let h = 16; h < 19.5; h += 0.05) { const e = Math.abs(EPH.seen('sun', at(best, h)).alt - 4); if (e < near) { near = e; dusk = h; } } return { DAY: at(best, 13.2), DUSK: at(best, dusk), NIGHT: at(best, 21.5) }; })();
// which way each weather's wind blows, on the field's axes (toward cos, sin in x, z)
const WDIR = { CLEAR: 0.5, OVERCAST: 2.2, RAIN: 0.9, FOG: 4, SNOW: 2.7 };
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
  const apron = new THREE.Mesh(new THREE.BoxGeometry(216 + GAP * 2, 1.2, 164 + GAP * 2), new THREE.MeshLambertMaterial({ color: 0x2a6a2e })); apron.position.y = -0.66; S.add(apron);   // the ground the stadium stands on: one slab, floating with the field
  const adTex = canvasTex(2048, 64, (g, w, h) => { g.fillStyle = '#10141c'; g.fillRect(0, 0, w, h); g.font = '800 34px system-ui, sans-serif'; g.textBaseline = 'middle'; let x = 20; ADS.forEach((a, i) => { g.fillStyle = ['#ffe030', '#ffffff', '#40c8ff', '#ff7a30'][i % 4]; g.fillText(a, x, h / 2 + 2); x += g.measureText(a).width + 60; }); }); adTex.wrapS = THREE.RepeatWrapping;
  const adM = new THREE.MeshBasicMaterial({ map: adTex });
  // the four banks: [turn about y, how far its first row is from the middle, its length]; each a lower and an upper tier, the crowd sat on every row
  const people = [], OFFS = FIELD.W + 9 + GAP, OFFE = 71 + GAP, CR = OFFE - 66, BANKS = [[0, OFFS, 132], [Math.PI, OFFS, 132], [Math.PI / 2, OFFE, 2 * (OFFS - CR)], [-Math.PI / 2, OFFE, 2 * (OFFS - CR)]], TIERS = (off) => [[off, 1.4, 22, 0.95, 0.55], [off + 22 * 0.95 + 2.5, 22 * 0.55 + 4.5, 14, 0.95, 0.72]], sp = lean ? 1.25 : 0.86;
  let seed = 11; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  BANKS.forEach(([ry, off, len], bi) => { const g = new THREE.Group(); g.rotation.y = ry; S.add(g); sides.push(g); g.userData.n = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
    const tiers = TIERS(off);
    for (const [z0, y0, rows, depth, rise] of tiers) { const m = new THREE.Mesh(steps(len, rows, depth, rise), conc); m.position.set(0, y0, z0); g.add(m); box(len, y0, 0.6, dark, 0, y0 / 2, z0 - 0.3, g);
      for (let k = 0; k < rows; k++) for (let x = -len / 2 + 1; x < len / 2 - 1; x += sp) { if (R() < 0.1 || Math.abs((x + len) % 22 - 11) < 0.9) continue; people.push([g, x + (R() - 0.5) * 0.3, y0 + (k + 1) * rise, z0 + (k + 0.55) * depth, bi]); } }
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.3), adM.clone()); wall.material.map = adTex.clone(); wall.material.map.repeat.x = len / 110; wall.material.map.offset.x = bi * 0.23; wall.material.map.needsUpdate = true; wall.rotation.y = Math.PI; wall.position.set(0, 0.75, off - 0.65); g.add(wall);
    if (bi === 1) { box(46, 5, 6, dark, 0, tiers[1][1] + tiers[1][2] * 0.72 + 2.5, tiers[1][0] + tiers[1][2] * 0.95 + 3, g); box(44, 2, 0.2, new THREE.MeshBasicMaterial({ color: 0x8ab4d8 }), 0, tiers[1][1] + tiers[1][2] * 0.72 + 3, tiers[1][0] + tiers[1][2] * 0.95 - 0.1, g); }   // the press box
    for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.9).translate(1.6, 0, 0), new THREE.MeshBasicMaterial({ color: KIT[(bi + (s > 0 ? 1 : 0)) % 2].jersey, side: THREE.DoubleSide })), top = tiers[1][1] + tiers[1][2] * tiers[1][4]; box(0.15, 7, 0.15, steel, s * len * 0.3, top + 3.5, tiers[1][0] + tiers[1][2] * 0.95 + 0.3, g); f.position.set(s * len * 0.3, top + 6, tiers[1][0] + tiers[1][2] * 0.95 + 0.3); g.add(f); (out.flags ||= []).push(f); } });
  // a closed bowl: between each side bank and end bank a quarter-round corner of the same two tiers, its rows swept about the corner's own middle; a corner is drawn when both its neighbours are
  const corners = out.corners = [[1, 1, 0], [1, -1, Math.PI / 2], [-1, -1, Math.PI], [-1, 1, Math.PI * 1.5]].map(([sx, sz, p0], ci) => { const g = new THREE.Group(); g.position.set(sx * 66, 0, sz * (OFFS - CR)); g.userData.s = [sz > 0 ? 0 : 1, sx > 0 ? 2 : 3]; g.userData.dyn = true; S.add(g);
    for (const [z0, y0, rows, depth, rise] of TIERS(OFFS)) { const r0 = CR + z0 - OFFS, pts = []; for (let k = 0; k <= rows; k++) { pts.push(new THREE.Vector2(r0 + k * depth, y0 + k * rise)); if (k < rows) pts.push(new THREE.Vector2(r0 + k * depth, y0 + (k + 1) * rise)); }
      let lg = new THREE.LatheGeometry(pts, 14, p0, Math.PI / 2).toNonIndexed(); const uv = lg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 18, uv.getY(i) * rows * 1.2); lg.computeVertexNormals(); const m = new THREE.Mesh(lg, conc); m.material.side = THREE.DoubleSide; g.add(m);
      const front = new THREE.Mesh(new THREE.CylinderGeometry(r0 - 0.3, r0 - 0.3, y0, 14, 1, true, p0, Math.PI / 2), dark); front.material.side = THREE.DoubleSide; front.position.y = y0 / 2; g.add(front);
      for (let k = 0; k < rows; k++) { const rk = r0 + (k + 0.55) * depth, nseat = Math.floor(rk * Math.PI / 2 / sp); for (let j = 0; j < nseat; j++) { if (R() < 0.1) continue; const ph = p0 + (j + 0.5 + (R() - 0.5) * 0.3) / nseat * Math.PI / 2; people.push([g, g.position.x + Math.sin(ph) * rk, y0 + (k + 1) * rise, g.position.z + Math.cos(ph) * rk, 4 + ci, ph + Math.PI]); } } }
    return g; });
  // the crowd: STADIUM JAM's figure and its material, one draw; six in ten wear a side's colour
  { const geo = figureGeometry(0), n = people.length, rand = new Float32Array(n * 3), mesh = new THREE.InstancedMesh(geo, crowdMaterial(U), n), d = new THREE.Object3D(), c = new THREE.Color(), by = [[], [], [], [], [], [], [], []]; geo.setAttribute('aRand', new THREE.InstancedBufferAttribute(rand, 3));
    people.sort((a, b) => a[4] - b[4]); people.forEach(([g, x, y, z, bi, face], i) => { d.position.set(x, y, z); if (face === undefined) d.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y); d.rotation.y = (face ?? g.rotation.y + Math.PI) + (R() - 0.5) * 0.3; const s = (0.9 + R() * 0.2) * 1.094; d.scale.set(s, s * 0.74, s); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
      const fan = R(); mesh.setColorAt(i, fan < 0.34 ? c.set(KIT[0].jersey) : fan < 0.6 ? c.set(KIT[1].pants) : c.set(CLOTHES[Math.floor(R() * CLOTHES.length)])); rand[i * 3] = R(); rand[i * 3 + 1] = R(); rand[i * 3 + 2] = R(); by[bi].push(i); });
    mesh.frustumCulled = false; S.add(mesh); out.crowd = mesh; out.count = n; out.seatM = mesh.instanceMatrix.array.slice(); out.spans = by.map(a => [a[0] ?? 0, a.length]); }
  const ext = out.ext = buildExterior(S, sides, { lean, gap: GAP });
  // the sidelines: benches, players and a coach standing by, pylons, the sticks, the light towers
  out.bench = []; for (const s of [-1, 1]) { box(26, 0.5, 0.6, steel, 0, 0.45, s * (FIELD.W + 5)); box(26, 0.1, 0.5, new THREE.MeshLambertMaterial({ color: 0xc8ccd2 }), 0, 0.75, s * (FIELD.W + 5));
    box(3, 1.1, 1.4, new THREE.MeshLambertMaterial({ color: 0xe86a10 }), 16, 0.55, s * (FIELD.W + 5)); box(8, 2.6, 0.2, new THREE.MeshBasicMaterial({ color: s < 0 ? KIT[0].jersey : KIT[1].pants }), -18, 1.3, s * (FIELD.W + 7.2)); }
  const pyl = new THREE.MeshBasicMaterial({ color: 0xff6a10 }); for (const x of [-60, -50, 50, 60]) for (const z of [-FIELD.W, FIELD.W]) box(0.35, 0.55, 0.35, pyl, x, 0.27, z);
  out.sticks = [0, 1].map(i => { const g = new THREE.Group(); box(0.08, 2.6, 0.08, pyl, 0, 1.3, 0, g); box(0.5, 0.7, 0.06, i ? pyl : new THREE.MeshBasicMaterial({ color: 0x1a1a1a }), 0, 2.3, 0, g); g.position.z = -FIELD.W - 1.6; S.add(g); return g; });
  const lampM = new THREE.MeshBasicMaterial({ color: 0x555860 }); out.lampM = lampM; const gp = [], go = [], gi = [], masts = []; for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const g = new THREE.Group(); g.position.set(sx * (108 + GAP), 0, sz * (84 + GAP)); g.lookAt(0, 0, 0); S.add(g); box(1.2, 46, 1.2, steel, 0, 23, 0, g); box(13, 6, 0.6, dark, 0, 47, 0.2, g); for (let i = 0; i < 15; i++) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.85, 10), lampM); l.position.set((i % 5 - 2) * 2.4, 45.2 + Math.floor(i / 5) * 1.9, 0.52); g.add(l); }
    g.updateMatrix(); const c = new THREE.Vector3(0, 47.1, 0.7).applyMatrix4(g.matrix), k = gp.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { gp.push(c.x, c.y, c.z); go.push(u, v); } gi.push(k, k + 1, k + 2, k, k + 2, k + 3); masts.push(g); }
  // everything still is one mesh a surface, within each bank, tower and mast (each is hidden on its own); what moves is left alone
  for (const f of [...out.flags, ...ext.flags]) f.userData.dyn = true; for (const g of [...sides, ...ext.towers, ...masts, ...out.sticks]) g.userData.dyn = true; for (const g of [...sides, ...corners, ...ext.towers, ...masts]) mergeStatic(g); mergeStatic(S);
  // the players and coach standing at each bench are made when the bodies have come
  out.staff = () => { if (lean) return; for (const s of [0, 1]) { const z = (s ? 1 : -1) * (FIELD.W + 3.2); [[-9, 51], [-5, 74], [3, 22], [8, 96], [12, 0]].forEach(([x, n], i) => { const p = makePlayer(s, n, { coach: i === 4 }); p.g.position.set(x, 0, z); p.g.rotation.y = s ? Math.PI : 0; p.update(0.5 + i, 0); S.add(p.g); out.bench.push(p); }); } };
  // rain and snow: streaks falling round where you look from, on the field's own scale so a table has its own small storm
  const NR = lean ? 900 : 1800, seedP = new Float32Array(NR * 3), rp = new Float32Array(NR * 6); for (let i = 0; i < NR * 3; i++) seedP[i] = Math.random();
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3).setUsage(THREE.DynamicDrawUsage)); const rm = new THREE.LineBasicMaterial({ color: 0xaab8c8, transparent: true, opacity: 0.35, depthWrite: false, fog: false }), rain = new THREE.LineSegments(rg, rm); rain.frustumCulled = false; rain.visible = false; W.add(rain);
  // snow: soft flakes that drift, the same storm drawn as points
  const dot = (ring) => canvasTex(32, 32, (g) => { const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); if (ring) { r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.55, 'rgba(255,255,255,0)'); r.addColorStop(0.75, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); } else { r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.5, 'rgba(255,255,255,0.7)'); r.addColorStop(1, 'rgba(255,255,255,0)'); } g.fillStyle = r; g.fillRect(0, 0, 32, 32); });
  const fp = new Float32Array(NR * 3), sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(fp, 3).setUsage(THREE.DynamicDrawUsage)); const sm = new THREE.PointsMaterial({ map: dot(false), color: 0xffffff, size: 0.1, transparent: true, opacity: 0.9, depthWrite: false, fog: false }), snowP = new THREE.Points(sg, sm); snowP.frustumCulled = false; snowP.visible = false; W.add(snowP);
  // where the rain lands, life size: rings that open and fade on the grass round you
  const NS = lean ? 90 : 220, hp = new Float32Array(NS * 3), hc = new Float32Array(NS * 3), hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.BufferAttribute(hp, 3).setUsage(THREE.DynamicDrawUsage)); hg.setAttribute('color', new THREE.BufferAttribute(hc, 3).setUsage(THREE.DynamicDrawUsage));
  const hm = new THREE.PointsMaterial({ map: dot(true), size: 0.2, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), splash = new THREE.Points(hg, hm); splash.frustumCulled = false; splash.visible = false; W.add(splash);
  // what lies on the field: snow that gathers, thinner where the game is played, and the wet's dark and its shine under the sun, the moon and the four banks of lamps (one sheet, drawn only when there is any)
  const CU = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), fogSun: { value: AIR.sun }, fogSunC: { value: AIR.sunC }, fogMist: { value: AIR.mist }, uSnow: { value: 0 }, uWet: { value: 0 }, uSnowC: { value: new THREE.Color(0xf2f6fa) }, uL: { value: new THREE.Vector3(0, 1, 0) }, uLC: { value: new THREE.Color() }, uLampC: { value: new THREE.Color() }, uEye: { value: new THREE.Vector3() }, uSnowT: { value: null } }; { const t = new THREE.TextureLoader().load('/football-assets/tex/snow.jpg'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; CU.uSnowT.value = t; }
  const cover = new THREE.Mesh(new THREE.PlaneGeometry(132, FIELD.W * 2 + 12).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: CU, fog: true, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: '#include <fog_pars_vertex>\nvarying vec3 vP; void main(){ vP = position; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `#include <fog_pars_fragment>
      uniform float uSnow, uWet; uniform vec3 uSnowC, uL, uLC, uLampC, uEye; uniform sampler2D uSnowT; varying vec3 vP;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){ float n = vn(vP.xz * 0.35) * 0.6 + vn(vP.xz * 1.7) * 0.4, played = 1.0 - 0.25 * (1.0 - smoothstep(6.0, 24.0, abs(vP.z))) * (1.0 - smoothstep(48.0, 62.0, abs(vP.x)));
        float a = min(1.0, uSnow * 1.25) * played * (0.45 + 0.55 * smoothstep(1.0 - uSnow * 0.9, 1.7 - uSnow * 0.9, n + 0.5)) * 0.8; vec3 lie = texture2D(uSnowT, vP.xz * 0.22).rgb * 0.6 + texture2D(uSnowT, vP.zx * 0.037 + 0.3).rgb * 0.4; vec3 col = uSnowC * (lie / 0.58) * (0.94 + 0.06 * n) * a;   // photographed lying snow, at two sizes
        if (uWet > 0.01) { vec3 V = normalize(uEye - vP), N = normalize(vec3((n - 0.5) * 0.16, 1.0, (vn(vP.zx * 1.3) - 0.5) * 0.16)), R = reflect(-V, N); float w = uWet * (1.0 - a);
          vec3 s = uLC * pow(max(dot(R, uL), 0.0), 48.0);
          for (int i = 0; i < 4; i++) { vec3 lp = vec3(i < 2 ? 100.0 : -100.0, 47.0, (i == 0 || i == 2) ? 78.0 : -78.0); s += uLampC * pow(max(dot(R, normalize(lp - vP)), 0.0), 70.0); }
          col += s * w * (0.5 + n); a += (1.0 - a) * 0.3 * uWet;
          float pud = smoothstep(0.56, 0.7, vn(vP.xz * 0.16) * 0.7 + vn(vP.zx * 0.55) * 0.3) * w, fr = 0.06 + 0.94 * pow(1.0 - max(V.y, 0.0), 4.0); col += fogColor * fr * pud * 0.9 + s * pud; a += (1.0 - a) * pud * (0.35 + 0.5 * fr); }   // standing water: it mirrors the sky, more at a low angle
        gl_FragColor = vec4(col / max(a, 0.001), a);
        #include <fog_fragment>
        gl_FragColor.rgb *= a;
        #include <colorspace_fragment>
      }` })); cover.position.y = 0.02; cover.visible = false; cover.frustumCulled = false; W.add(cover);
  // the lamps' glow: one card a bank, turned to the eye, wider in rain and fog
  const GU = { uK: { value: 0 }, uSize: { value: 15 }, uHaze: { value: 0 }, uCol: { value: new THREE.Color(0xfff6dc) } }, glowG = new THREE.BufferGeometry(), glow = new THREE.Mesh(glowG, new THREE.ShaderMaterial({ uniforms: GU, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    vertexShader: 'attribute vec2 aO; uniform float uSize; varying vec2 vO; void main(){ vO = aO; vec4 mv = modelViewMatrix * vec4(position, 1.0); mv.xy += aO * uSize * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uCol; uniform float uK, uHaze; varying vec2 vO; void main(){ float r = length(vO), c = exp(-r * r * 30.0) * 1.1 + exp(-r * 3.2) * (0.3 + 0.5 * uHaze); gl_FragColor = vec4(uCol * c * uK * smoothstep(1.0, 0.6, r), 1.0);\n#include <colorspace_fragment>\n}' }));
  glow.frustumCulled = false; glow.visible = false; glow.userData.dyn = true; S.add(glow); glowG.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); glowG.setAttribute('aO', new THREE.Float32BufferAttribute(go, 2)); glowG.setIndex(gi);
  // the sky: THE MARKET's, as RAMEN carries it; made the first time the stadium is shown out of passthrough, and only drawn then
  let sky = null, skyUp = false, bolt = -1, nextBolt = 14, dayK = 1; const sunD = new THREE.Vector3(), moonD = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), fogSky = new THREE.Color(), fogBare = new THREE.Color(), base = { grey: new THREE.Color(), lit: new THREE.Color(), shade: new THREE.Color(), hemi: 1 };
  const skySet = () => { if (!sky) return; const wx = out.wx, Sk = sky.set(JD[out.hour], wx, null, 0.55), day = ss(-5, 9, Sk.e); fogSky.copy(Sk.horizon).lerp(tc.setRGB(0.5, 0.53, 0.57).multiplyScalar(0.1 + 0.9 * day), 0.25 + 0.5 * wx.cloud); sky.U.uFogC.value.copy(fogSky); base.grey.copy(sky.U.uGrey.value); base.lit.copy(sky.U.uLit.value); base.shade.copy(sky.U.uShade.value); };
  const fogSet = () => { scene.fog.color.copy(skyUp ? fogSky : fogBare); };
  const tc = new THREE.Color(), camL = new THREE.Vector3(), lv = new THREE.Vector3(); let time = 0, lie = 0, wet = 0;
  out.set = (kind, hour) => { out.kind = kind; out.hour = hour; out.wx = { ...WEATHER[kind] }; const wx = out.wx, [d, sc, sk, ac, lamps] = HOURS[hour], dim = 1 - 0.7 * ss(0.45, 0.95, wx.cloud), night = hour === 'NIGHT' ? 1 : hour === 'DUSK' ? 0.4 : 0, sd = EPH.seen('sun', JD[hour]), md = EPH.seen('moon', JD[hour]), dir = new THREE.Vector3(...d); EPH.dir(sd.alt, sd.az, sunD); EPH.dir(md.alt, md.az, moonD); if (hour !== 'NIGHT') dir.copy(sunD); else if (md.alt > 8) dir.copy(moonD); dir.y = Math.max(dir.y, 0.17); dir.normalize(); wx.wdir = WDIR[kind] ?? 0; dayK = hour === 'NIGHT' ? 0.35 : hour === 'DUSK' ? 0.75 : 1;
    sun.position.copy(dir).multiplyScalar(50); sun.userData.dir = dir.clone(); flood.userData.dir = new THREE.Vector3(0.2, 1, 0.15).normalize(); sun.color.set(sc); sun.intensity = sk * dim; hemi.color.set(ac).lerp(tc.set(0xffffff), 0.45); hemi.groundColor.set(0x2c3a28); hemi.intensity = (hour === 'NIGHT' ? 0.2 : hour === 'DUSK' ? 0.6 : 1.05) * (0.65 + 0.35 * dim);
    flood.intensity = 2.4 * Math.max(lamps, 0.4 * (1 - dim)); lampM.color.set(flood.intensity > 0.5 ? 0xfffbe8 : 0x555860); out.night = night; 
    const fogC = new THREE.Color(ac).lerp(tc.set(0x8a929c), 0.3 + 0.5 * wx.cloud).multiplyScalar(hour === 'NIGHT' ? 0.22 : hour === 'DUSK' ? 0.7 : 1); fogBare.copy(fogC); skySet(); fogSet(); scene.fog.density = 0.0034 + 0.004 * wx.cloud + 0.004 * wx.rain + 0.005 * wx.snow + 0.02 * wx.mist * wx.mist;   // the air has thickness: the far stand is paler than the near one on the clearest day
    AIR.mist[0] = 0.0016 + 0.014 * wx.mist; AIR.mist[1] = 1 / (3 + 5 * wx.mist); AIR.mist[2] = -0.1; AIR.sun[0] = dir.x; AIR.sun[1] = dir.y; AIR.sun[2] = dir.z; const glow = hour === 'NIGHT' ? 0 : 0.06 * dim; tc.set(sc); AIR.sunC[0] = tc.r * glow; AIR.sunC[1] = tc.g * glow; AIR.sunC[2] = tc.b * glow;
    ext.set(night); base.hemi = hemi.intensity; bolt = -1; nextBolt = 8 + Math.random() * 10; const lit = hour === 'NIGHT' ? 0.3 + 0.2 * flood.intensity : hour === 'DUSK' ? 0.8 : 1; CU.uSnowC.value.set(0xf2f6fa).multiplyScalar(lit * (0.75 + 0.25 * dim)).lerp(tc.set(sc), hour === 'DUSK' ? 0.2 : 0); CU.uLC.value.set(sc).multiplyScalar(Math.min(1.6, sk * dim * 0.5)); CU.uLampC.value.set(0xfff6dc).multiplyScalar(flood.intensity > 0.5 ? 0.5 : 0);
    GU.uK.value = flood.intensity > 0.5 ? 1 : 0; GU.uHaze.value = Math.min(1, wx.rain * 0.8 + wx.snow * 0.6 + wx.mist * 0.9); GU.uSize.value = 20 + 14 * GU.uHaze.value; if (time < 1) { lie = wx.snow; wet = wx.rain; } out.fogC = new THREE.Color(0x02030a); return out; };
  // shown: the stadium and sky are drawn (not in passthrough); cam: the eye; centre: where on the field the storm is centred; table: the field is a table
  out.update = (dt, cam, shown, table, centre) => { time += dt; U.uTime.value = time; out.energy += (0.08 - out.energy) * Math.min(1, dt * 0.35); U.uEnergy.value = out.energy; S.visible = shown;
    camL.copy(cam); W.worldToLocal(camL); for (const g of sides) { g.visible = !table || camL.y > 150 || camL.dot(g.userData.n) < 30; } for (const c of corners) c.visible = sides[c.userData.s[0]].visible && sides[c.userData.s[1]].visible; out.vis = [...sides.map(g => g.visible), ...corners.map(c => c.visible)]; hideSpan(out.crowd, out.vis, out.spans);
    // the people nearest the eye are real ones (crowd.js), fetched the first time the stands are shown
    if (shown && !out.real && !out.realWait) { out.realWait = true; const bank = new Uint8Array(out.count); out.spans.forEach(([a, n], b) => bank.fill(b, a, a + n)); out.seatOk = (i) => out.vis[bank[i]]; realCrowd(out.crowd, U, { lean, max: lean ? 60 : 200, fine: lean ? 20 : 26, renderer: out.renderer, matrices: out.seatM }).then((r) => { out.real = r; S.add(r.group); }).catch((e) => console.error('crowd', e && e.stack || e)); }
    if (shown && out.real) out.real.update(dt, camL, out.seatOk, sides.map(g => +g.visible).join(''), Math.min(1.1, Math.max(0.1, (hemi.intensity + 0.45 * sun.intensity + 0.45 * flood.intensity) / 2.3)));
    ext.update(dt, time, sides.map(g => g.visible), out.wx.wind, out.wx.wdir || 0);
    const wdir = out.wx.wdir || 0, blow = 0.3 + out.wx.wind; for (const f of out.flags) f.rotation.y = -wdir - f.parent.rotation.y + Math.sin(time * (1.6 + 2 * out.wx.wind) + f.position.x) * 0.22 * blow;
    // the sky, out of passthrough, round the eye; lightning in the rain: one soft swell of the clouds and the sky's fill, and the thunder after it
    const up = shown && !out.noSky && !table; if (up !== skyUp) { if (up && !sky) { sky = buildSky(scene); skySet(); } skyUp = up; sky.dome.visible = sky.stars.visible = up; fogSet(); }
    if (skyUp) { sky.update(dt, 1.5); sky.dome.position.copy(cam); sky.stars.matrix.setPosition(cam); sky.stars.matrixWorldNeedsUpdate = true;
      if (out.wx.rain > 0.5 && bolt < 0 && (nextBolt -= dt) < 0) { bolt = 0; nextBolt = 14 + Math.random() * 22; out.bolts = (out.bolts || 0) + 1; if (out.onThunder) out.onThunder(0.8 + Math.random() * 3); }
      if (bolt >= 0) { bolt += dt; const p = bolt < 0.14 ? ss(0, 0.14, bolt) : 1 - ss(0.14, 1.1, bolt), U = sky.U; U.uGrey.value.copy(base.grey).multiplyScalar(1 + 2.2 * p).addScalar(0.1 * p); U.uShade.value.copy(base.shade).multiplyScalar(1 + 1.6 * p).addScalar(0.06 * p); U.uLit.value.copy(base.lit).multiplyScalar(1 + 1.2 * p); hemi.intensity = base.hemi * (1 + 0.5 * p) + 0.12 * p; if (bolt > 1.1) { bolt = -1; hemi.intensity = base.hemi; } } }
    else if (bolt >= 0) { bolt = -1; hemi.intensity = base.hemi; }
    glow.visible = shown && GU.uK.value > 0;
    // what has gathered on the field comes and goes slowly
    const k = Math.min(1, dt / 12); lie += (out.wx.snow - lie) * (out.wx.snow > lie ? k : k * 0.5); wet += (out.wx.rain - wet) * k * 2; if (lie < 0.01 && !out.wx.snow) lie = 0; if (wet < 0.01 && !out.wx.rain) wet = 0;
    cover.visible = lie > 0 || wet > 0; if (cover.visible) { CU.uSnow.value = lie; CU.uWet.value = wet; CU.uEye.value.copy(camL); CU.uL.value.copy(lv.copy(sun.userData.dir).applyAxisAngle(UP, -W.rotation.y)); }
    const fall = out.wx.rain + out.wx.snow, n = Math.round(NR * Math.min(1, fall)), snow = out.wx.snow > 0; rain.visible = n > 0 && !snow; snowP.visible = n > 0 && snow; splash.visible = !table && out.wx.rain > 0.2; if (!n) return;
    // the storm is round the eye when you stand on the field, thickest close by, and over the whole field when it is a table; it falls aslant with the wind
    const bx = table ? 66 : snow ? 11 : 15, bz = table ? 32 : snow ? 11 : 15, bh = table ? 26 : snow ? 9 : 13, v = snow ? 2.2 : 16, L = snow ? 0 : table ? 1.6 : 0.75, wk = out.wx.wind * (snow ? 3.5 : 9), wxv = Math.cos(wdir) * wk, wzv = Math.sin(wdir) * wk, cx = table ? 0 : camL.x, cz = table ? 0 : camL.z, near = table ? 1 : 1.6;
    const wrap = (u) => u - Math.floor(u), bend = (u) => { const q = u * 2 - 1; return Math.sign(q) * Math.pow(Math.abs(q), near); };
    for (let i = 0; i < n; i++) { const s1 = seedP[i * 3], s2 = seedP[i * 3 + 1], s3 = seedP[i * 3 + 2], vi = v * (0.75 + 0.5 * wrap(s1 * 7.13));
      let x = cx + bend(wrap(s1 + wxv * time / (2 * bx))) * bx, z = cz + bend(wrap(s3 + wzv * time / (2 * bz))) * bz; const y = bh * (1 - wrap(s2 + time * vi / bh));
      if (snow) { x += Math.sin(time * 0.7 + i) * 0.45; z += Math.cos(time * 0.55 + i * 1.3) * 0.45; fp[i * 3] = x; fp[i * 3 + 1] = y; fp[i * 3 + 2] = z; }
      else { rp[i * 6] = x; rp[i * 6 + 1] = y; rp[i * 6 + 2] = z; rp[i * 6 + 3] = x - wxv / vi * L; rp[i * 6 + 4] = y + L; rp[i * 6 + 5] = z - wzv / vi * L; } }
    if (snow) { sg.setDrawRange(0, n); sg.attributes.position.needsUpdate = true; sm.size = (table ? 0.34 : 0.075) * W.scale.x; sm.opacity = 0.55 + 0.4 * dayK; }
    else { rg.setDrawRange(0, n * 2); rg.attributes.position.needsUpdate = true; rm.opacity = (0.2 + 0.2 * out.wx.rain) * (0.55 + 0.45 * dayK); }
    if (splash.visible) { hm.size = 0.13 * W.scale.x; const life = 0.26, b = 0.22 * out.wx.rain * (0.4 + 0.6 * dayK); for (let i = 0; i < NS; i++) { const ph = time / life + seedP[i * 3], kk = Math.floor(ph), f = ph - kk, a = wrap(Math.sin(kk * 12.9898 + i * 78.233) * 43758.5453), r = wrap(Math.sin(kk * 39.346 + i * 11.135) * 24634.6345), d = 1.2 + 10 * r * r, c = b * (1 - f);
        hp[i * 3] = camL.x + Math.cos(a * 6.2832) * d; hp[i * 3 + 1] = 0.05; hp[i * 3 + 2] = camL.z + Math.sin(a * 6.2832) * d; hc[i * 3] = hc[i * 3 + 1] = hc[i * 3 + 2] = c; } hg.attributes.position.needsUpdate = true; hg.attributes.color.needsUpdate = true; } };
  const hidden = new Set(), zero = new THREE.Matrix4().makeScale(0, 0, 0), keep = new Map(), m4 = new THREE.Matrix4();
  function hideSpan(mesh, vis, sp) { for (let b = 0; b < sp.length; b++) { const want = !vis[b]; if (want === hidden.has(b)) continue; const [a, n] = sp[b]; for (let i = a; i < a + n; i++) { if (want) { mesh.getMatrixAt(i, m4); keep.set(i, m4.clone()); mesh.setMatrixAt(i, zero); } else if (keep.has(i)) { mesh.setMatrixAt(i, keep.get(i)); keep.delete(i); } } want ? hidden.add(b) : hidden.delete(b); mesh.instanceMatrix.needsUpdate = true; } }
  out.cheer = (v) => { out.energy = Math.min(1, out.energy + v); };
  out.lights = { sun, hemi, flood }; out.set('CLEAR', 'DAY'); return out;
}
