// GIANT: a giant in Manhattan, for a Quest 3 or a screen. The island at its real size (nyc.js); buildings near you are made of blocks that a fist, a leg or a thrown block knocks out, and what they held up falls; farther ones are one shape each; THE MARKET's sky, sun, moon and haze over it by New York's clock
import * as THREE from 'three';
import * as EPH from '../sushi/ephem.js';
import { AIR, installAir } from '../sushi/air.js';
import { buildSky } from '../sushi/sky.js';
import * as NY from './nyc.js';
import { buildLife } from './life.js';
import { buildArmy } from './army.js';

const Q = new URLSearchParams(location.search), num = (k, d) => Q.has(k) ? +Q.get(k) : d;
const S = num('tall', 60), GRAV = 20, R_HAND = 6.5, R_LEG = 6, HIT = 6, CAP = num('cap', 800), DN = 300, POOL = num('pool', 10000), FARCAP = 5600, CELL = 64, BLOCK = num('block', 6.5), GX = .2, GY = .12;
const LOOK = { near: num('near', 200), far: num('far', 1300), shadow: !Q.has('noshadow'), step: 0 };
let seed = num('seed', 7) >>> 0;
const rnd = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const V = () => new THREE.Vector3(), clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const UP = new THREE.Vector3(0, 1, 0), MONTH = Q.has('month') ? num('month', 6) - 1 : new Date(Date.now() - 5 * 3600e3).getUTCMonth();
let life = null, TR = null;

installAir(); EPH.site(40.7484, -73.985);
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.xr.enabled = true; renderer.info.autoReset = false; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = LOOK.shadow; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x9ec4e8, .0004);
const rig = new THREE.Group(); rig.scale.setScalar(S); scene.add(rig);
const camera = new THREE.PerspectiveCamera(70, 1, 2, 42000); camera.position.set(0, 1.7, 0); camera.rotation.order = 'YXZ'; rig.add(camera);
const hemi = new THREE.HemisphereLight(0xcfe2ff, 0x5a544c, 1.2); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d8, 2.4); sun.castShadow = LOOK.shadow; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0005; sun.shadow.normalBias = 1.2;
Object.assign(sun.shadow.camera, { left: -420, right: 420, top: 420, bottom: -420, near: 50, far: 3200 }); scene.add(sun, sun.target);

// the island
const SH = NY.SHORE.map(p => NY.at(p[0], p[1])), SHN = SH.length;
const inside = (x, z) => { let c = false; for (let i = 0, j = SHN - 1; i < SHN; j = i++) { const a = SH[i], b = SH[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const shoreDist = (x, z) => { let d = 1e9; for (let i = 0, j = SHN - 1; i < SHN; j = i++) { const a = SH[i], b = SH[j], ex = b[0] - a[0], ez = b[1] - a[1], t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez), 0, 1); d = Math.min(d, Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t)); } return d; };
const OUT = SH.map((p, i) => { const a = SH[(i + SHN - 1) % SHN], b = SH[(i + 1) % SHN]; let nx = b[1] - a[1], nz = -(b[0] - a[0]); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; const s = inside(p[0] + nx * 5, p[1] + nz * 5) ? -1 : 1, w = NY.SHORE[i][2]; return [p[0] + nx * s * w, p[1] + nz * s * w]; });
const insideP = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const WHITE = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); WHITE.needsUpdate = true;
// photographed brick, plaster, asphalt and paving (CC0, borrowed from COLD BORE and the ball game): until each arrives the worked-out colour stands alone
const TEX = { n: 0, files: ['brick_wall_001_d.jpg', 'grey_plaster_02_d.jpg', 'asphalt_d.jpg', 'rectangular_paving_d.jpg'] };
const CU = { uCut: { value: new THREE.Vector3(1e9, 1e9, 0) }, uBrick: { value: WHITE }, uPlas: { value: WHITE }, uAsph: { value: WHITE }, uPave: { value: WHITE }, uTexOn: { value: new THREE.Vector4(0, 0, 0, 0) }, uNight: { value: 0 }, uSkyC: { value: new THREE.Color(0x9ec4e8) }, uSunW: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color(0) }, uT: { value: 0 } };
if (!Q.has('notex')) if (!Q.has('notex')) { const tl = new THREE.TextureLoader(); TEX.files.forEach((f, k) => tl.load('/giant-assets/' + f, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; CU[['uBrick', 'uPlas', 'uAsph', 'uPave'][k]].value = t; CU.uTexOn.value.setComponent(k, 1); TEX.n++; }, undefined, () => {})); }
const NOISE = 'float cwH(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\nfloat cwN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(cwH(i), cwH(i + vec2(1.0, 0.0)), f.x), mix(cwH(i + vec2(0.0, 1.0)), cwH(i + vec2(1.0, 1.0)), f.x), f.y); }\nfloat cwB(vec2 f, vec2 a, vec2 b){ return step(a.x, f.x) * step(f.x, b.x) * step(a.y, f.y) * step(f.y, b.y); }';
// the roadway: worn asphalt (its picture under the worked-out wear), a gutter along the kerbs, lane lines down the streets and avenues, crossings at every corner
const roadMat = () => { const m = new THREE.MeshLambertMaterial({ color: 0xffffff }); m.onBeforeCompile = sh => { sh.uniforms.uAve = { value: NY.AVES }; sh.uniforms.uNight = CU.uNight; sh.uniforms.uAsph = CU.uAsph; sh.uniforms.uTexOn = CU.uTexOn;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uNight; uniform sampler2D uAsph; uniform vec4 uTexOn; uniform float uAve[' + NY.AVES.length + '];\n' + NOISE).replace('#include <color_fragment>', `#include <color_fragment>
  { vec3 c = vec3(0.105, 0.108, 0.115) * (0.8 + 0.4 * cwN(vW.xz * 0.3)) * (0.9 + 0.2 * cwN(vW.xz * 2.1)); float dz = abs(fract(vW.z / ${NY.PITCH.toFixed(1)} + 0.5) - 0.5) * ${NY.PITCH.toFixed(1)}, da = 1e5; for (int i = 0; i < ${NY.AVES.length}; i++) da = min(da, abs(vW.x - uAve[i]));
    float lf = clamp(1.0 - (fwidth(vW.x) + fwidth(vW.z)) * 0.8, 0.0, 1.0), on = step(da, 11.0) + step(dz, 8.0);
    c *= mix(vec3(1.0), min(texture2D(uAsph, vW.xz * 0.13).rgb * vec3(9.76, 9.94, 11.17), 1.7), uTexOn.z); c *= 1.0 - 0.3 * lf * max(step(7.25, dz) * step(dz, 8.1) * step(11.0, da), step(10.25, da) * step(da, 11.1) * step(8.0, dz)) * (0.6 + 0.6 * cwN(vW.xz * 1.3));
    float st = step(dz, 0.13) * step(0.45, fract(vW.x / 7.0)) * step(15.0, da), al = (step(abs(da - 3.6), 0.13) + step(abs(da - 7.2), 0.13)) * step(0.45, fract(vW.z / 7.0)) * step(12.0, dz);
    float cw = step(da, 10.6) * step(8.5, dz) * step(dz, 11.3) * step(0.5, fract(vW.x / 1.3)) + step(11.6, da) * step(da, 14.4) * step(dz, 7.6) * step(0.5, fract(vW.z / 1.3));
    c *= 1.0 - 0.25 * lf * min(on, 1.0) * step(0.62, cwN(vec2(vW.x * 0.9, vW.z * 0.07) + cwN(vW.xz * 0.05) * 3.0)); c *= 0.86 + 0.28 * step(0.5, cwH(floor(vW.xz / vec2(9.0, 31.0)))) * lf; { vec2 mh = fract(vW.xz / 23.0) - 0.5; c = mix(c, vec3(0.05), lf * step(length(mh) * 23.0, 0.5) * step(0.4, cwH(floor(vW.xz / 23.0)))); }
    c = mix(c, vec3(0.34, 0.1, 0.08), 0.55 * lf * step(abs(da - 9.0), 1.7) * step(12.0, dz) * step(0.5, cwH(vec2(floor(vW.x / 400.0), 7.0))));
    diffuseColor.rgb = mix(c, vec3(0.74, 0.73, 0.68), min(1.0, st + al + cw) * lf * 0.85 * min(on, 1.0)); }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.7, 0.4) * 0.9 * uNight;'); }; return m; };
// the blocks' own ground: concrete flags with their joints and a kerb; a car park's bays, a plaza's paving; a park's turf, worn paths and rock; water
const slabMat = () => { const m = new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.onBeforeCompile = sh => { sh.uniforms.uNight = CU.uNight; sh.uniforms.uPlas = CU.uPlas; sh.uniforms.uPave = CU.uPave; sh.uniforms.uTexOn = CU.uTexOn;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec2 vSu, vSs;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSu = uv;\n#ifdef USE_INSTANCING\nvSs = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[2].xyz)); vW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#endif');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec2 vSu, vSs; uniform float uNight; uniform sampler2D uPlas, uPave; uniform vec4 uTexOn; float cwPk = 0.0;\n' + NOISE).replace('#include <color_fragment>', `#include <color_fragment>
  { vec3 b = diffuseColor.rgb; float park = step(b.r * 1.15, b.g), wet = step(b.g * 1.1, b.b), lf = clamp(1.0 - fwidth(vW.x) * 0.9, 0.0, 1.0); vec2 e2 = min(vSu, 1.0 - vSu) * vSs; float e = min(e2.x, e2.y);
    vec3 pv = b * (0.9 + 0.2 * cwN(vW.xz * 0.7)); pv *= mix(vec3(1.0), min(texture2D(uPlas, vW.xz * 0.19).rgb * vec3(3.61, 4.45, 6.5), 1.6), uTexOn.y * 0.6); vec3 pvt = min(texture2D(uPave, vW.xz * 0.27).rgb * vec3(4.6, 6.58, 10.99), 1.6); float plz = step(0.62, b.r) * (1.0 - park) * (1.0 - wet), dk = step(b.r, 0.3) * (1.0 - park) * (1.0 - wet); pv *= 1.0 - 0.14 * lf * max(step(0.93, fract(vW.x / 1.6)), step(0.93, fract(vW.z / 1.6))); pv = mix(pv, b * mix(vec3(1.0), pvt, uTexOn.w), plz); pv = mix(pv, b * 1.2, step(e, 0.45) * (1.0 - plz)); pv *= 1.0 - 0.3 * lf * step(0.9, cwN(vW.xz * 0.9)); pv *= mix(1.0, 0.62, smoothstep(1.6, 3.3, e)); pv = mix(pv, vec3(0.16, 0.13, 0.1), lf * step(abs(e - 1.2), 0.5) * step(0.62, cwH(floor(vW.xz / 7.5))) * cwB(fract(vW.xz / 7.5), vec2(0.4), vec2(0.6)));
    { vec2 p = vSu * vSs; vec3 cp = b * (0.75 + 0.5 * cwN(vW.xz * 0.4)) * (0.9 + 0.2 * cwN(vW.xz * 2.3)); cp = mix(cp, vec3(0.62, 0.62, 0.58), 0.8 * lf * step(fract(p.x / 2.7), 0.05) * min(1.0, step(p.y, 5.6) + step(vSs.y - 5.6, p.y)) * step(0.4, e)); pv = mix(pv, cp, dk); }
    float g1 = cwN(vW.xz * 0.045), g2 = cwN(vW.xz * 0.55), pth = min(abs(cwN(vW.xz * 0.011 + 5.0) - 0.5), abs(cwN(vW.xz * 0.017 + 31.0) - 0.5));
    vec3 pk = b * (0.7 + 0.6 * g1) * (0.88 + 0.24 * g2); pk = mix(pk, pk * vec3(0.8, 0.86, 0.7), smoothstep(0.55, 0.7, cwN(vW.xz * 0.021 + 77.0)));
    pk = mix(pk, vec3(0.45, 0.41, 0.33) * (0.9 + 0.2 * g2), 1.0 - smoothstep(0.004, 0.009, pth)); pk = mix(pk, vec3(0.34, 0.34, 0.33) * (0.75 + 0.5 * g2), smoothstep(0.83, 0.87, cwN(vW.xz * 0.028 + 9.0)));
    diffuseColor.rgb = mix(mix(pv, pk, park), b * (0.85 + 0.3 * cwN(vW.xz * 0.15)), wet); cwPk = max(park, wet); }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.7, 0.4) * mix(0.75, 0.12, cwPk) * uNight;'); }; return m; };
const flat = (geo, col, y, o = {}) => { const m = new THREE.Mesh(geo, o.road ? roadMat() : new THREE.MeshLambertMaterial({ color: col })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
const water = flat(new THREE.PlaneGeometry(60000, 60000), 0x2a4254, -3);
{ const s = new THREE.Shape(); SH.forEach((p, i) => i ? s.lineTo(p[0], -p[1]) : s.moveTo(p[0], -p[1])); flat(new THREE.ShapeGeometry(s), 0x3a3b3e, 0, { road: 1 });
  const o = new THREE.Shape(); o.moveTo(-16000, -14000); o.lineTo(16000, -14000); o.lineTo(16000, 22000); o.lineTo(-16000, 22000); const h = new THREE.Path(); OUT.forEach((p, i) => i ? h.lineTo(p[0], -p[1]) : h.moveTo(p[0], -p[1])); o.holes.push(h); flat(new THREE.ShapeGeometry(o), 0x55584e, -.5); }

// the buildings' surface: floors and windows worked out from where a point is on its building, the same on a block and on a far shape; photographed brick and plaster under it; lit at night
// aKind packs: the stuff (0 masonry, 1 glass, 2 plain, 3 glass hung with lit signs) + 4 x the kind of house (see lot) + 64 if brick + 128 x which walls face a street, and the roof's height / 1000
// lod: 0 all of it, 1 from far off (no pictures, no shop fronts), 2 a block's mass beyond LOOK.far (walls, an even grain of windows, a roof)
const cityMat = (lod = 0) => { const m = new THREE.MeshLambertMaterial(); m.defines = { CW_LOD: lod }; if (lod === 2) m.defines.CW_MASS = ''; m.onBeforeCompile = sh => { Object.assign(sh.uniforms, CU);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aHome; attribute float aKind; attribute vec4 aLot; varying vec3 vBP; varying vec3 vBN; varying float vKind; varying vec4 vLot;\n#ifdef CW_MASS\nattribute vec2 aCut; uniform vec3 uCut;\n#endif')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvBP = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)) + aHome; vBN = normal; vKind = aKind; vLot = aLot;\n#endif\n#ifdef CW_MASS\nif (distance(aCut, uCut.xy) < uCut.z) transformed *= 0.0;\n#endif');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBP; varying vec3 vBN; varying float vKind; varying vec4 vLot; uniform float uNight, uT; uniform vec3 uSkyC, uSunW, uSunC; uniform sampler2D uBrick, uPlas; uniform vec4 uTexOn; float cwLit = 0.0, cwWin = 0.0; vec3 cwGlow = vec3(0.0);\n' + NOISE)
    .replace('#include <color_fragment>', `#include <color_fragment>
#if CW_LOD == 2
  { float kI = floor(vKind + 0.001), mt = mod(kI, 4.0), y = vBP.y, top = step(0.5, abs(vBN.y)), plain = step(1.5, mt) * step(mt, 2.5), gl = min(mt, 1.0) * (1.0 - plain), xs = step(0.5, abs(vBN.x)), side = (1.0 - top) * (1.0 - plain);
    vec2 bk = floor(vLot.xy * 0.37); float b1 = cwH(bk), b2 = cwH(bk + 17.0), b3 = cwH(bk + 41.0), a = mix(vBP.x, vBP.z, xs);
    vec2 cell = vec2(a / mix(3.4, 1.8, gl), (y - 4.4) / mix(3.6, 4.0, gl)); vec3 base = diffuseColor.rgb, wall = base * mix(0.76, 1.0, smoothstep(0.0, 16.0, y)) * (0.9 + 0.2 * cwN(vBP.xz * 0.05 + y * 0.03));
    float w = mix(0.24, 0.8, gl) * (1.0 - mix(0.1, 0.34, b3) * gl) * side * step(4.4, y), refl = mix(0.18, mix(0.3, 0.72, smoothstep(0.0, 160.0, y)), gl);
    vec3 col = mix(wall, mix(vec3(0.06, 0.09, 0.13), uSkyC, refl), w); col = mix(col, wall * 0.62, side * step(y, 4.4));
    vec3 cover = b2 > 0.72 ? vec3(0.5, 0.51, 0.52) : b1 > 0.6 ? vec3(0.3, 0.27, 0.23) : vec3(0.14, 0.14, 0.15); col = mix(col, cover * (0.75 + 0.5 * cwN(vBP.xz * 0.35)), top * (1.0 - plain));
    col *= mix(1.0, 0.5, uNight * (1.0 - plain * 0.5)); diffuseColor.rgb = mix(col, base * mix(1.0, 0.6, uNight), plain);
    cwWin = w; cwLit = w * step(0.72, cwH(floor(cell / vec2(2.0, 1.0)) + bk + 3.0)) * (0.35 + 0.65 * cwH(floor(cell / vec2(7.0, 2.0)) + bk)) * 0.42 * uNight; }
#else
  { float kI = floor(vKind + 0.001), roofY = fract(vKind) * 1000.0, mt = mod(kI, 4.0), ty = mod(floor(kI / 4.0), 16.0), brk = mod(floor(kI / 64.0), 2.0), fc = floor(kI / 128.0), y = vBP.y;
    float top = step(0.5, abs(vBN.y)), plain = step(1.5, mt) * step(mt, 2.5), signs = step(2.5, mt), gl = min(mt, 1.0) * (1.0 - plain), xs = step(0.5, abs(vBN.x)), side = (1.0 - top) * (1.0 - plain);
    // along the wall from the lot's corner, and the wall's length; which walls are on the street, which on the lot line
    float a = mix(vBP.x - vLot.x + vLot.z * 0.5, vBP.z - vLot.y + vLot.w * 0.5, xs), len = max(mix(vLot.z, vLot.w, xs), 2.0);
    float front = fc < 0.5 ? 1.0 : (1.0 - xs) * (fc > 2.5 ? 1.0 : step(0.0, vBN.z * (fc < 1.5 ? -1.0 : 1.0))), party = fc < 0.5 ? 0.0 : xs;
    vec2 bk = floor(vLot.xy * 0.37); float b1 = cwH(bk), b2 = cwH(bk + 17.0), b3 = cwH(bk + 41.0), b4 = cwH(bk + 71.0);
    float t1 = step(abs(ty - 1.0), 0.5), t2 = step(abs(ty - 2.0), 0.5), t3 = step(abs(ty - 3.0), 0.5), t4 = step(abs(ty - 4.0), 0.5), t5 = step(abs(ty - 5.0), 0.5), t7 = step(abs(ty - 7.0), 0.5), t8 = step(abs(ty - 8.0), 0.5), t9 = step(abs(ty - 9.0), 0.5), t10 = step(abs(ty - 10.0), 0.5), t11 = step(abs(ty - 11.0), 0.5);
    float com = step(0.5, b3), shopB = min(1.0, (step(ty, 0.5) + t1 + t4 + t9 + (t3 * step(0.7, b3) + (t5 + t11) * com)) * (1.0 - gl) + signs), resB = t2 + t7 + t3 * (1.0 - step(0.7, b3)) + t11 * (1.0 - com), lobB = gl * (1.0 - signs) + t5 * (1.0 - com);
    float y0 = mix(4.4, mix(0.6, 1.5, t2), resB), fh = mix(mix(3.1, 4.2, b2), mix(3.6, 4.3, b2), gl) * (1.0 + 1.5 * t10), nb = max(1.0, floor(len / (mix(mix(2.6, 4.2, b1), mix(1.3, 2.3, b1), gl) * (1.0 + 0.45 * t4 + 0.3 * t10)) + 0.5));
    vec2 cell = vec2(a * nb / len, (y - y0) / fh), f = fract(cell), id = floor(cell) + bk; float fw = max(fwidth(cell.x), fwidth(cell.y)), fade = clamp(1.0 - (fw - 0.3) * 2.2, 0.0, 1.0), h = cwH(id), up = step(y0, y), afw = fwidth(a) + fwidth(y);
    // the stuff of the wall: the picture of brick or of plaster, in the building's own colour
    vec2 uw = mix(vec2(a, y), vBP.xz, top); float bkw = brk * (1.0 - gl);
#if CW_LOD == 0
    vec3 dB = mix(vec3(1.0), min(texture2D(uBrick, uw * 0.8).rgb * vec3(7.35, 14.0, 22.3), 1.7), uTexOn.x * 0.8), dP = mix(vec3(1.0), min(texture2D(uPlas, uw * 0.15).rgb * vec3(3.61, 4.45, 6.5), 1.6), uTexOn.y * 0.65 * (1.0 - gl * (1.0 - top)));
#else
    vec3 dB = vec3(1.0), dP = vec3(1.0);
#endif
    vec3 base = diffuseColor.rgb, wall = base * mix(dP, dB, bkw * (1.0 - top));
    float jh = mix(0.62, 0.45, bkw), jl = mix(1.4, 0.95, bkw), bf = clamp(1.0 - (fwidth(y / jh) - 0.25) * 3.0, 0.0, 1.0) * (1.0 - gl) * (1.0 - bkw * uTexOn.x), row = floor(y / jh);
    wall *= 1.0 - mix(0.1, 0.16, bkw) * bf * max(step(0.88, fract(y / jh)), step(0.94, fract(a / jl + row * 0.5))); wall *= 1.0 + 0.06 * (cwH(vec2(floor(a / jl + row * 0.5), row)) - 0.5) * bf;
    float dress = (1.0 - gl) * (1.0 - party) * up * (1.0 - t7 - t8);
    wall = mix(wall, base * 1.13, dress * fade * step(0.91, f.y) * 0.6); wall = mix(wall, base * 1.12, dress * step(0.5, b2) * fade * (step(f.x, 0.07) + step(0.93, f.x)) * 0.7);
    // an apartment house's or an office block's stone base
    wall = mix(wall, vec3(0.7, 0.67, 0.6) * dP * (0.9 + 0.2 * b1), (t3 + t5) * (1.0 - party) * step(y, y0 + fh * (1.0 + step(60.0, roofY))) * 0.8);
    // the cornice: a deep band with its shadow under it; a plain coping on the newer ones
    float corn = (1.0 - gl) * (1.0 - party) * (1.0 - t7 - t11 - t8);
    wall = mix(wall, base * 1.25, corn * step(roofY - 1.3, y) * 0.85); wall *= 1.0 - 0.38 * corn * step(roofY - 2.3, y) * step(y, roofY - 1.3); wall = mix(wall, vec3(0.62, 0.61, 0.58), (1.0 - gl) * (1.0 - corn) * step(roofY - 0.4, y) * 0.8);
    // soot and rain streaks; darker toward the street
    wall *= mix(0.76, 1.0, smoothstep(0.0, 16.0, y)) * (0.9 + 0.2 * cwN(vBP.xz * 0.05 + y * 0.03)) * (1.0 - 0.16 * cwN(vec2(a * 0.7, y * 0.045)) * (1.0 - gl));
    // a lot-line wall: bare, tarred on some, an old painted advertisement fading on others
    wall = mix(wall, vec3(0.11, 0.11, 0.12), party * step(0.66, b4) * 0.85);
#if CW_LOD == 0
    { vec2 gs = vec2(a / len, y / max(roofY, 1.0)); float ghost = party * step(b4, 0.24) * step(12.0, roofY) * cwB(gs, vec2(0.12, 0.5), vec2(0.88, 0.86));
      wall = mix(wall, mix(vec3(0.8, 0.76, 0.64), vec3(0.18, 0.24, 0.4), step(0.5, fract(gs.y * 11.0 + b1)) * step(0.35, b2)), ghost * (0.22 + 0.3 * cwN(vec2(a, y) * 0.7))); }
#endif
    float wv = mix(0.19, 0.31, b3), wt = mix(0.72, 0.86, b1), sill = 0.22, sp = mix(0.1, 0.34, b3);
    wv = mix(wv, 0.41, t4); wt = mix(wt, 0.9, t4 + t10); sill = mix(sill, 0.12, t4 + t10); wv = mix(wv, 0.5, t11 * step(0.4, b1)); sill = mix(sill, 0.42, t11); wt = mix(wt, 0.8, t11); wv = mix(wv, 0.2, t7); wv = mix(wv, 0.17, t10);
    float winM = cwB(f, vec2(0.5 - wv, sill), vec2(0.5 + wv, wt)) * (1.0 - t10 * step(wt - 0.25 * abs(f.x - 0.5) / wv, f.y)), hasW = 1.0 - party * step(cwH(id + 5.0), 0.84) - (1.0 - party) * (t8 + t10 * xs * 0.0) * step(cwH(id + 5.0), 0.5);
    float winG = step(0.05, f.x) * step(sp, f.y), win = mix(winM * hasW, winG, gl);
    float trim = (1.0 - gl) * front * (1.0 - t7 - t8 - t11) * hasW * (cwB(f, vec2(0.46 - wv, sill - 0.06), vec2(0.54 + wv, sill)) + cwB(f, vec2(0.46 - wv, wt), vec2(0.54 + wv, wt + 0.06)));
    float deep = (1.0 - gl) * winM * max(step(wt - 0.14, f.y), step(f.x, 0.57 - wv)), w = mix(mix(0.24, 0.8, gl) * (1.0 - sp * gl) * mix(1.0, 0.2, party), win, fade) * side * up;
    vec3 tint = mix(vec3(1.0), b3 > 0.8 ? vec3(1.12, 0.92, 0.72) : vec3(0.8, 0.98, 0.9), gl * b1 * 0.7);
    // glass: the sky in it, brighter up the tower, clouds drifting across, each pane a little off true
    float refl = mix(0.18, mix(0.3, 0.72, smoothstep(0.0, 160.0, y)), gl) * (0.8 + 0.4 * cwN(vec2(a * 0.02 + uT * 0.01 + b1 * 9.0, y * 0.015)));
    vec3 pane = mix(vec3(0.06, 0.09, 0.13), uSkyC, refl) * tint * (0.94 + 0.12 * h) * (1.0 - 0.55 * deep * fade);
    pane = mix(pane, vec3(0.75, 0.72, 0.64) * (0.5 + 0.5 * base), (1.0 - gl) * step(0.72, h) * step(f.y, mix(wt, sill, 0.45)) * fade * 0.8);
    pane = mix(pane, base * 0.9, (1.0 - gl) * step(h, 0.07) * step(f.y, 0.42) * fade);
    pane *= 1.0 - 0.6 * (1.0 - gl) * fade * mix(step(abs(f.y - (sill + wt) * 0.5), 0.014), step(0.93, fract((f.x - 0.5 + wv) / (2.0 * wv) * 3.0)) + step(abs(f.y - mix(sill, wt, 0.66)), 0.012), t4);
    wall = mix(wall, base * 1.25, trim * fade * side * up); wall = mix(wall, base * 0.5, gl * (1.0 - winG) * fade * 0.75);
#if CW_LOD == 0
    // a fire escape down the front of a tenement, and down the back of most low houses
    float feB = max(t1, step(ty, 0.5) * step(0.4, b3)) * front + (t1 + t2 + t3) * (1.0 - front) * (1.0 - party) * step(0.4, b4);
    float fe = (1.0 - gl) * side * feB * step(roofY, 34.0) * up * step(y, roofY - 2.5) * step(abs(mod(floor(cell.x) + 2.0 - floor(nb * 0.5), 5.0) - 2.0), 0.5) * fade;
    wall = mix(wall, vec3(0.045), fe * max(step(f.y, 0.1), max(step(abs(f.x - f.y * 0.8 - 0.1), 0.05), step(abs(f.y - 0.36), 0.025) + step(f.x, 0.05) + step(0.95, f.x))) * 0.9); pane *= 1.0 - 0.35 * fe;
#endif
    vec3 col = mix(wall, pane, w);
    { float nbb = mix(4.0, 6.0, b1), nf = mix(3.0, 6.0, b3), mf = clamp(1.0 - (fw / nbb - 0.3) * 2.2, 0.0, 1.0), pier = step(0.86, fract(cell.x / nbb + 0.07)), band = step(0.84, fract(cell.y / nf + b2)), sd = side * up * (1.0 - party);
      col *= 1.0 + sd * mf * (mix(0.13, -0.24, gl) * pier + mix(0.11, -0.3, gl) * band * step(0.3, b2)); col *= 1.0 + sd * 0.1 * (cwH(floor(cell / vec2(nbb, nf)) + bk) - 0.5) * mf; col *= 1.0 + side * 0.07 * (cwN(vec2(a * 0.11, y * 0.09) + bk) - 0.5); }
    // the street floor
    float gwin = 0.0; vec3 gem = vec3(0.0);
#if CW_LOD == 0
    if (side > 0.5 && y < 4.45) { float gfd = clamp(1.0 - (afw - 0.12) * 5.0, 0.0, 1.0), gz = 1.0; vec3 g = wall * 0.86, gc = g, avg = g;
      if (resB > 0.5) { gz = step(y, y0); gc = mix(wall * 0.8, vec3(0.5, 0.48, 0.44) * dP, t2 * 0.5); gc = mix(gc, vec3(0.05, 0.06, 0.07), t2 * (1.0 - party) * gfd * cwB(vec2(f.x, y), vec2(0.5 - wv * 0.8, 0.4), vec2(0.5 + wv * 0.8, 1.15))); avg = gc; }
      else if (front < 0.5) { float rw = (1.0 - party) * step(0.45, cwH(vec2(floor(cell.x), 3.0) + bk)) * cwB(vec2(f.x, y), vec2(0.5 - wv, 1.2), vec2(0.5 + wv, 2.9)); gc = mix(g, vec3(0.06, 0.07, 0.09), rw); gc = mix(gc, g * 0.55, (1.0 - party) * step(cwH(vec2(floor(cell.x), 3.0) + bk), 0.12) * cwB(vec2(f.x, y), vec2(0.3, 0.0), vec2(0.7, 2.3))); }
      else if (shopB > 0.5) {
        // a shop to each bay: bulkhead, plate glass in its frame, a door set back, the signboard and its lettering, an awning on some, the shutter down on others
        float nby = max(1.0, floor(len / mix(4.4, 7.2, b3) + 0.5)), bwid = len / nby, bi = floor(a / bwid), xm = a - bi * bwid; vec2 sd = vec2(bi, 0.0) + bk; float s1 = cwH(sd + 1.3), s2 = cwH(sd + 2.7), s3 = cwH(sd + 4.1), s4 = cwH(sd + 6.5), s5 = cwH(sd + 8.9);
        float pier = min(1.0, step(xm, 0.3) + step(bwid - 0.3, xm)), np = max(2.0, floor(bwid / 1.8)), px = clamp((xm - 0.3) / (bwid - 0.6), 0.0, 0.999) * np, pw = (bwid - 0.6) / np, pm = fract(px) * pw, door = step(abs(floor(px) - floor(s4 * np)), 0.5), mul = min(1.0, step(pm, 0.05) + step(pw - 0.05, pm));
        vec3 hue = 0.5 + 0.5 * cos(6.2831 * (s2 + vec3(0.0, 0.33, 0.67))), sc = s1 < 0.28 ? vec3(0.07, 0.075, 0.08) : s1 < 0.4 ? vec3(0.78, 0.76, 0.68) : mix(vec3(0.12), hue, 0.6) * (0.35 + 0.5 * s3), frame = s3 < 0.5 ? vec3(0.09, 0.09, 0.1) : mix(sc, vec3(0.55, 0.56, 0.58), 0.5);
        vec3 ins = mix(vec3(0.04, 0.045, 0.05), vec3(0.34, 0.31, 0.26) * (0.6 + 0.8 * hue * s1), 0.5 * step(0.5, cwH(floor(vec2(xm * 2.2 + bi * 9.0, y * 2.6)))) * step(y, 2.0) * step(0.3, fract(y * 1.3))); ins = mix(ins, uSkyC * 0.5, 0.16 + 0.12 * smoothstep(1.2, 3.0, y));
        float glz = step(0.62, y) * step(y, 2.95), band = step(3.0, y) * step(y, 3.78), lit = step(0.22, s2), shut = step(0.9 - 0.3 * uNight, s5);
        vec3 shop = mix(mix(frame, ins, glz * (1.0 - mul)), sc * 0.8 + 0.02, step(y, 0.62));
        float dfr = min(1.0, step(pm, 0.1) + step(pw - 0.1, pm) + step(abs(y - 2.25), 0.045) + step(y, 0.14));
        shop = mix(shop, mix(ins * 0.6, frame, dfr), door * step(y, 2.95)); shop = mix(shop, vec3(0.8, 0.78, 0.7), door * step(abs(pm - pw * 0.78), 0.03) * step(abs(y - 1.15), 0.22));
        // a small lit sign in the window
        float neon = (1.0 - door) * step(0.55, s5 * s2 + 0.3) * cwB(vec2(pm / pw, y), vec2(0.25, 1.9), vec2(0.75, 2.25)) * step(0.5, cwH(vec2(floor(px), 5.0) + sd)) * (1.0 - mul);
        shop = mix(shop, hue.gbr, neon * 0.8);
        shop = mix(shop, vec3(0.44, 0.45, 0.47) * (0.72 + 0.28 * step(0.5, fract(y / 0.11))), shut * step(y, 2.95)); shop = mix(shop, hue.brg * 0.8, shut * step(y, 2.95) * step(0.5, s2) * step(0.6, cwN(vec2(xm * 1.3 + bi * 3.0, y * 1.8))) * 0.75);
        shop = mix(shop, frame, step(2.95, y) * step(y, 3.0));
        float nl = 4.0 + floor(s2 * 7.0), lx = (xm / bwid - 0.14) / 0.72, ly = (y - 3.14) / 0.5, gi = floor(lx * nl), gf = fract(lx * nl) * 4.0;
        float let = step(0.0, lx) * step(lx, 1.0) * step(0.0, ly) * step(ly, 1.0) * step(gf, 3.0) * step(0.4, cwH(floor(vec2(gf, ly * 4.0)) + vec2(gi * 3.1, bi * 7.7) + bk)) * step(0.16, cwH(vec2(gi, bi) + bk + 9.0));
        vec3 sgC = s4 < 0.3 ? vec3(0.84, 0.82, 0.74) : s4 < 0.55 ? vec3(0.05, 0.05, 0.06) : hue.brg * 0.55 + 0.05, ltC = s4 < 0.3 ? mix(vec3(0.6, 0.06, 0.05), vec3(0.05, 0.1, 0.35), step(0.5, s1)) : s4 < 0.55 ? vec3(0.9, 0.72, 0.3) : vec3(0.95, 0.93, 0.86);
        shop = mix(shop, mix(sgC, ltC, let * gfd), band);
        // the awning: striped on some, its valance, its shadow on the glass
        float awn = step(0.48, s3) * (1.0 - shut * 0.0), awy = (y - 2.3) / 0.72; vec3 awc = mix(mix(vec3(0.1), hue.gbr, 0.65) * 0.7, vec3(0.86, 0.84, 0.78), step(0.5, fract(xm / 0.5)) * step(0.55, s1)) * (0.62 + 0.38 * awy) * (1.0 - 0.25 * step(awy, 0.25));
        shop *= 1.0 - 0.45 * awn * step(1.75, y) * step(y, 2.3);
        shop = mix(shop, awc, awn * step(0.0, awy - 0.1 * abs(sin(xm * 6.2831))) * step(awy, 1.0));
        gc = mix(g, shop, (1.0 - pier) * step(y, 3.78)); gc = mix(gc, g * 1.22, step(4.12, y)); avg = mix(g, mix(ins, sc, 0.5), 0.6);
        float open = glz * (1.0 - mul) * (1.0 - pier) * (1.0 - shut) * (1.0 - awn * step(2.3, y)); gwin = open * gfd;
        gem = (mix(vec3(1.0, 0.78, 0.48), vec3(0.85, 0.95, 1.0), step(0.6, s3)) * (0.1 + ins * 1.5) * open * lit * 0.6 + mix(sgC, ltC, let) * band * (1.0 - pier) * step(0.35, s1) * 0.7) * uNight + hue.gbr * neon * (1.0 - shut) * (0.5 + 0.7 * uNight); }
      else if (lobB > 0.5) {
        // a tower's lobby: glass to the ceiling, the lit wall behind it, the doors under a canopy
        float cx = abs(a - len * 0.5), mul = min(1.0, step(f.x, 0.05) + step(0.95, f.x)), glz = step(0.25, y) * step(y, 3.8) * (1.0 - mul); vec3 fr = b4 < 0.5 ? vec3(0.1, 0.1, 0.11) : vec3(0.3, 0.24, 0.15);
        vec3 ins = mix(vec3(0.06, 0.07, 0.08), vec3(0.5, 0.44, 0.34) * (0.7 + 0.5 * cwN(vec2(a * 0.25, 2.0) + bk)), 0.4 * step(0.9, y) * step(y, 3.3)); ins = mix(ins, uSkyC * 0.6, 0.3);
        gc = mix(fr, ins, glz); gc = mix(gc, mix(g, fr, gl), step(3.8, y)); gc = mix(gc, fr * 1.5 + 0.12, step(cx, 2.4) * min(1.0, step(abs(cx - 1.2), 0.06) + step(cx, 0.05) + step(abs(y - 2.4), 0.05)) * step(y, 3.0));
        gc = mix(gc, vec3(0.62, 0.62, 0.64) * (0.8 + 0.2 * step(3.12, y)), step(cx, 3.3) * step(2.95, y) * step(y, 3.3)); avg = mix(fr, ins, 0.7); gwin = glz * gfd; gem = vec3(1.0, 0.82, 0.55) * (0.08 + ins * 1.3) * glz * uNight; }
      else if (t8 > 0.5) {
        // a garage or a warehouse: roll-up doors, a few high windows
        float nby = max(1.0, floor(len / 6.0 + 0.5)), bwid = len / nby, bi = floor(a / bwid), xm = a - bi * bwid, s1 = cwH(vec2(bi, 1.0) + bk), dr = step(s1, 0.62) * step(0.5, xm) * step(xm, bwid - 0.5) * step(y, 3.7);
        vec3 dc = mix(vec3(0.45, 0.46, 0.48), 0.2 + 0.45 * vec3(b1, b2, b4), 0.5) * (0.74 + 0.26 * step(0.5, fract(y / 0.17)));
        gc = mix(g, dc, dr); gc = mix(gc, vec3(0.07, 0.08, 0.1), step(0.62, s1) * cwB(vec2(fract(xm / 2.2), y), vec2(0.15, 2.5), vec2(0.85, 3.5))); gc = mix(gc, mix(vec3(0.8, 0.78, 0.7), vec3(0.1, 0.2, 0.45), step(0.5, b4)), step(0.5, b2) * step(3.85, y) * step(y, 4.3) * 0.8); }
      else { float cx = abs(a - len * 0.5); gc = mix(g, vec3(0.3, 0.1, 0.07) * (0.8 + 0.2 * step(0.5, fract(cx / 0.4))), step(cx, 1.7) * step(y, 3.5 - cx * cx * 0.6)); }
      col = mix(col, mix(avg, gc, gfd), gz); }
    // a house's own door: up a stoop, or under a canopy to the kerb
    { float dr = resB * front * side; float dcell = step(abs(floor(cell.x) - (b4 < 0.5 ? 0.0 : nb - 1.0)), 0.5), dx = abs(f.x - 0.5) * len / nb;
      float st = dr * t2 * dcell * step(dx, 1.25) * step(y, 1.5) * step(y, 1.5 - 0.0), dd = dr * t2 * dcell * step(dx, 0.62) * step(1.5, y) * step(y, 4.0);
      col = mix(col, vec3(0.42, 0.4, 0.37) * dP * (0.75 + 0.25 * step(0.5, fract(y / 0.38))), st); col = mix(col, mix(b1 < 0.4 ? vec3(0.05) : b1 < 0.7 ? vec3(0.3, 0.07, 0.06) : vec3(0.07, 0.17, 0.11), base * 1.3, step(0.5, dx) + step(3.85, y)), dd);
      float cx = abs(a - len * 0.5), ap = dr * (1.0 - t2), dg = ap * step(cx, 1.0) * step(y, 2.5), cn = ap * t3 * step(cx, 1.9) * step(2.62, y) * step(y, 3.05);
      col = mix(col, mix(vec3(0.06, 0.07, 0.08), vec3(0.34, 0.3, 0.22), min(1.0, step(0.9, cx) + step(cx, 0.04) + step(2.42, y))), dg); col = mix(col, (b4 < 0.3 ? vec3(0.06, 0.2, 0.12) : b4 < 0.6 ? vec3(0.3, 0.06, 0.08) : b4 < 0.8 ? vec3(0.07, 0.1, 0.25) : vec3(0.06)) * (0.8 + 0.5 * step(2.95, y)), cn);
      col = mix(col, vec3(0.5, 0.5, 0.48), ap * t3 * step(abs(cx - 1.84), 0.05) * step(y, 2.62)); gem += vec3(1.0, 0.8, 0.5) * (dg * 0.5 * step(cx, 0.88) + 0.6 * dr * step(abs(cx - 1.35), 0.14) * step(abs(y - 2.2), 0.16) * (1.0 - t2)) * uNight;
      // a church's round window
      float rose = t10 * front * side * step(length(vec2(cx, y - min(roofY * 0.62, 12.0))), 1.8); col = mix(col, mix(vec3(0.08, 0.1, 0.2), vec3(0.4, 0.12, 0.1), step(0.5, fract(atan(cx, y - min(roofY * 0.62, 12.0)) * 1.9))), rose); }
#else
    col = mix(col, mix(wall * 0.8, vec3(0.07, 0.08, 0.1), 0.45 * front * (1.0 - resB)), side * step(y, y0));
#endif
    // lit signs hung on the lower fronts (Times Square): big panels, each its own colour, changing
    vec2 sc = vec2(a / 11.0, y / 7.0), sf = fract(sc), si = floor(sc) + bk; float sh2 = cwH(si), sgn = signs * side * step(5.0, y) * step(y, 46.0) * step(0.42, sh2) * cwB(sf, vec2(0.06), vec2(0.94));
    vec3 sgc = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + sh2 * 3.0 + floor(uT * (0.15 + sh2 * 0.3) + sh2 * 9.0) * 0.37)); sgc *= 0.55 + 0.45 * cwN(sf * vec2(5.0, 3.0) + floor(uT * 0.6 + sh2 * 5.0));
    col = mix(col, sgc, sgn * 0.9); cwGlow = sgc * sgn * (0.35 + 0.9 * uNight) + gem; cwGlow += wall * vec3(1.0, 0.7, 0.4) * 0.5 * uNight * side * smoothstep(20.0, 2.0, y) * (1.0 - w);
    // the roof: its own covering, a parapet, plant and skylights
    vec2 lp = abs(vBP.xz - vLot.xy), rf = fract(vBP.xz / 3.6); float edge = min(vLot.z * 0.5 - lp.x, vLot.w * 0.5 - lp.y), rh = cwH(floor(vBP.xz / 3.6) + bk), rfd = clamp(1.0 - (fwidth(vBP.x / 3.6) - 0.3) * 2.0, 0.0, 1.0);
    vec3 cover = b2 > 0.8 ? vec3(0.44, 0.45, 0.46) : b3 > 0.93 ? vec3(0.2, 0.33, 0.17) : b1 > 0.6 ? vec3(0.27, 0.24, 0.21) : b4 > 0.86 ? vec3(0.46, 0.44, 0.4) : vec3(0.12, 0.12, 0.13);
    vec3 roofC = cover * dP * (0.75 + 0.5 * cwN(vBP.xz * 0.35)) * (0.9 + 0.2 * cwN(vBP.xz * 2.3)); roofC *= 1.0 - 0.2 * rfd * step(0.94, fract(vBP.x / 7.2 + b1));
    roofC = mix(roofC, vec3(0.58, 0.59, 0.61) * (0.8 + 0.4 * rh), rfd * step(0.9 - 0.05 * gl, rh) * cwB(rf, vec2(0.18), vec2(0.82))); roofC = mix(roofC, vec3(0.3, 0.42, 0.5), rfd * step(rh, 0.035) * cwB(rf, vec2(0.25), vec2(0.75)));
    roofC = mix(roofC, vec3(0.34, 0.35, 0.37), gl * step(lp.x, vLot.z * 0.3) * step(lp.y, vLot.w * 0.3) * 0.8); roofC = mix(roofC, mix(base, vec3(0.5), 0.4) * 0.95, step(edge, 0.8)); roofC *= mix(0.6, 1.0, smoothstep(0.8, 2.2, edge) + step(edge, 0.8));
    col = mix(col, roofC, top * (1.0 - plain)); col *= mix(1.0, 0.5, uNight * (1.0 - plain * 0.5)); diffuseColor.rgb = mix(col, base * mix(1.0, 0.6, uNight), plain);
    // lit windows: each its own near to, whole floors and blocks of floors from far off
    float far2 = step(0.72, cwH(floor(cell / vec2(2.0, 1.0)) + bk + 3.0)) * (0.35 + 0.65 * cwH(floor(cell / vec2(7.0, 2.0)) + bk)) * mix(0.25, 1.0, step(0.35, cwH(vec2(floor(cell.y / 3.0), 5.0) + bk)));
    cwWin = w + gwin * 0.6; cwLit = w * mix(far2 * 0.42, step(0.66, h) * (0.5 + 0.5 * fract(h * 7.3)), fade) * uNight; cwLit *= mix(1.0, (0.4 + 0.6 * smoothstep(0.3, 0.85, f.y)) * (0.7 + 0.6 * cwH(id + floor(f * vec2(2.0, 1.0)) * 3.0)) * (1.0 - 0.5 * step(0.8, cwH(id + 9.0)) * step(f.y, 0.6)), fade); }
#endif`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance += mix(vec3(1.0, 0.76, 0.44), vec3(0.8, 0.9, 1.0), step(0.86, fract(vLot.x * 0.173))) * cwLit * 0.7 + cwGlow;
  { vec3 cwL = normalize((viewMatrix * vec4(uSunW, 0.0)).xyz); totalEmissiveRadiance += uSunC * cwWin * pow(max(dot(reflect(-cwL, normalize(normal)), normalize(vViewPosition)), 0.0), 36.0) * 1.4; }`); }; return m; };
// a car: its glass, and its lamps after dark
const carMat = () => { const m = new THREE.MeshLambertMaterial(); m.onBeforeCompile = sh => { sh.uniforms.uNight = CU.uNight;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; uniform float uNight; vec3 cwLamp = vec3(0.0);').replace('#include <color_fragment>', `#include <color_fragment>
  { float gls = step(0.06, vP.y) * step(vP.y, 0.4) * max(step(abs(vP.z), 0.34) * step(0.49, abs(vP.x)), step(0.49, abs(vP.z)) * step(abs(vP.x), 0.42)) + step(0.49, vP.y) * step(abs(vP.z + 0.05), 0.16) * step(abs(vP.x), 0.4) * 0.0;
    diffuseColor.rgb = mix(diffuseColor.rgb * (0.85 + 0.15 * step(vP.y, 0.05)), vec3(0.05, 0.07, 0.09), gls); diffuseColor.rgb *= 1.0 - 0.75 * step(vP.y, -0.3) * step(0.3, abs(vP.z)) * step(abs(vP.z), 0.44) * step(0.49, abs(vP.x));
    float lamp = step(0.49, abs(vP.z)) * step(-0.25, vP.y) * step(vP.y, 0.02) * step(0.24, abs(vP.x)); cwLamp = (vP.z > 0.0 ? vec3(1.0, 0.95, 0.8) : vec3(1.0, 0.08, 0.05)) * lamp * (0.25 + 1.6 * uNight); }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += cwLamp;'); }; return m; };
const boxMesh = (cap, shadow, lod = 0) => { const g = new THREE.BoxGeometry(1, 1, 1); g.setAttribute('aHome', new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3)); g.setAttribute('aKind', new THREE.InstancedBufferAttribute(new Float32Array(cap), 1)); g.setAttribute('aLot', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4)); if (lod === 2) g.setAttribute('aCut', new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2));
  const m = new THREE.InstancedMesh(g, cityMat(lod), cap); m.frustumCulled = false; m.castShadow = m.receiveShadow = shadow; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); m.count = 0; scene.add(m); return m; };
const _m = new THREE.Matrix4(), _p = V(), _s = V(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color();
const put = (mesh, i, x, y, z, sx, sy, sz, col, kind, yaw = 0, hy = y, roof = sy, lot = null) => { mesh.geometry.attributes.aLot.array.set(lot ? [lot.x, lot.z, lot.fw, lot.fd] : [x, z, sx, sz], i * 4); _m.compose(_p.set(x, y, z), _q.setFromAxisAngle(UP, yaw), _s.set(sx, sy, sz)).toArray(mesh.instanceMatrix.array, i * 16); const h = mesh.geometry.attributes.aHome.array; h[i * 3] = x; h[i * 3 + 1] = hy; h[i * 3 + 2] = z; mesh.geometry.attributes.aKind.array[i] = kind + Math.min(roof, 990) / 1000; mesh.instanceColor.array.set(col, i * 3); };
const flush = (mesh) => { mesh.geometry.attributes.aLot.needsUpdate = true; mesh.instanceMatrix.needsUpdate = true; mesh.geometry.attributes.aHome.needsUpdate = true; mesh.geometry.attributes.aKind.needsUpdate = true; mesh.instanceColor.needsUpdate = true; };

const SPIRE = { 'ONE WORLD TRADE': 124, 'EMPIRE STATE': 62, 'CHRYSLER': 37, 'BANK OF AMERICA': 78, 'ONE VANDERBILT': 30, 'WOOLWORTH': 12, '40 WALL': 14, '70 PINE': 12, 'RIVERSIDE CHURCH': 10 };
// the lots: one building each. A block is laid out as New York's are: buildings on the avenue at its ends, two rows back to back down its middle with yards between them, alleys and empty lots here and there; towers take the block's whole depth, some behind a plaza
const lots = [], rows = new Map(), hash = new Map(), slabs = [], trees = [], masses = [], carParks = new Map(), hk = (x, z) => (Math.floor(x / CELL) + 600) * 2000 + Math.floor(z / CELL) + 600;
const has = (L, c) => !L.mask || L.mask[c] > 0;
// a building's shape as boxes of its blocks [x0, x1, z0, z1, y0, y1]: 1 stepped back up the tower, 2 a tower on a podium, 3 wings round a court, 4 a steeple, 5 a penthouse
const shapeOf = (L, nx, ny, nz) => { const u = (k) => (L.bulk * k) % 1, f = L.form, back = L.face === 2 ? 0 : 1;
  if (f === 1 && ny >= 4) { const a = Math.max(2, Math.round(ny * .55)), b = clamp(Math.round(ny * .85), a + 1, ny), iz = nz >= 4 ? 1 : 0, cx = (nx - 1) >> 1, cz = (nz - 1) >> 1, B = [[0, nx, 0, nz, 0, a], [1, nx - 1, iz, nz - iz, a, b]]; if (b < ny) B.push([cx, cx + (nx % 2 ? 1 : 2), cz, cz + (nz % 2 ? 1 : 2), b, ny]); return B; }
  if (f === 2 && ny >= 4 && nx * nz >= 6) { const p = clamp(Math.round(ny * .22), 1, 3); let wx = clamp(Math.round(nx * (.45 + .3 * u(3.7))), 1, nx), wz = clamp(Math.round(nz * (.45 + .3 * u(5.3))), 1, nz); if (wx === nx && wz === nz) { if (nx >= nz) wx--; else wz--; } const ox = Math.floor(u(7.9) * (nx - wx + 1)), oz = Math.floor(u(9.1) * (nz - wz + 1)); return [[0, nx, 0, nz, 0, p], [ox, ox + wx, oz, oz + wz, p, ny]]; }
  if (f === 3 && nx >= 3 && nz >= 2 && ny >= 3) { const a = Math.max(1, Math.floor(nx / 3)), k = Math.ceil(nz / 2), z0 = back ? 0 : nz - k, w0 = back ? k : 0, w1 = back ? nz : nz - k; return [[0, nx, z0, z0 + k, 0, ny], [0, a, w0, w1, 0, ny], [nx - a, nx, w0, w1, 0, ny], [a, nx - a, w0, w1, 0, 1]]; }
  if (f === 4 && ny >= 3) { const s = Math.max(1, Math.round(ny * .45)), cx = Math.floor(u(3.3) * nx), zf = back ? 0 : nz - 1; return [[0, nx, 0, nz, 0, ny - s], [cx, cx + 1, zf, zf + 1, ny - s, ny]]; }
  if (f === 5 && nx >= 3 && ny >= 3) { const iz = nz >= 3 ? 1 : 0; return [[0, nx, 0, nz, 0, ny - 1], [1, nx - 1, iz, nz - iz, ny - 1, ny]]; }
  return null; };
// a building's blocks: its shop floor is one layer of them, the layers thicken up the tower (L.ys); L.bh is the street layer's height
const dims = (L) => { const ys = [0], h = L.h; if (h < 7) ys.push(h); else { let t = 4.4, y = 4.4; ys.push(y); const cap = Math.max(26, h / 11); while (h - y > .01) { t = Math.min(t * 1.22, cap); y = h - y < t * 1.4 ? h : y + t; ys.push(y); } }
  const ny = ys.length - 1, cell = clamp(BLOCK + h * .05, BLOCK, 15); let nx = clamp(Math.round(L.fw / cell), 2, 7), nz = clamp(Math.round(L.fd / cell), 2, 8); if (L.form === 1) { nx = Math.max(nx, 3); nz = Math.max(nz, 3); } if (L.name) { nx = clamp(Math.round(L.fw / 11), 3, 5); nz = clamp(Math.round(L.fd / 11), 3, 5); }
  while (nx * nz * ny > 200 && (nx > 3 || nz > 3)) { if (nx >= nz) nx--; else nz--; }
  const sh = L.sh = shapeOf(L, nx, ny, nz), n = nx * ny * nz; L.mask = null; if (sh) { const m = L.mask = new Uint8Array(n); for (const b of sh) for (let y = b[4]; y < b[5]; y++) for (let z = b[2]; z < b[3]; z++) for (let x = b[0]; x < b[1]; x++) m[(y * nz + z) * nx + x] = b[5]; }
  Object.assign(L, { nx, ny, nz, ys, bw: L.fw / nx, bh: ys[1], bd: L.fd / nz, taper: L.form === 1 && sh ? 1 : 0, kind: L.glass + 4 * L.type + 64 * L.brick + 128 * L.face }); let t = 0; for (let c = 0; c < n; c++) if (has(L, c)) t++; L.total = L.left = t; L.gone = null; L.occ = null; L.top = L.h; };
const layerOf = (L, y) => { const ys = L.ys; let k = 0; while (k < L.ny - 1 && y >= ys[k + 1]) k++; return k; };
const PAL = { brown: [[.36, .25, .2], [.42, .28, .22], [.3, .22, .19], [.5, .36, .3], [.56, .5, .44], [.6, .24, .18]], white: [[.82, .8, .74], [.74, .7, .62], [.8, .74, .62], [.66, .68, .7], [.86, .84, .8]], proj: [[.5, .3, .24], [.56, .36, .28], [.6, .46, .36]] };
// a lot's building: how tall, of what, and which kind of house it is (type: 1 tenement, 2 row house, 3 apartment house, 4 loft, 5 office block, 6 glass tower, 7 housing project, 8 warehouse or garage, 9 one-storey shops, 10 church, 11 post-war slab); role: 0 through the block, 1 on the avenue, 2 in a row, 3 in a project, 4 a landmark; face: which walls are on a street (0 all, 1 the uptown one, 2 the downtown one, 3 both)
function lot(x, z, fw, fd, n, H, role, face, mark) {
  if (!mark && (!inside(x, z) || shoreDist(x, z) < 30)) return null;
  const m = Math.min(fw, fd), low = H[2] < 45, west = x < -1385 || H[0] === 'TRIBECA'; let h = lerp(H[1], H[2], Math.pow(rnd(), 1.6)); if (rnd() < H[3] * (role === 2 ? .4 : 1.5)) h = lerp(H[2], H[4], rnd()); if (role === 1) h *= 1.12; h = Math.min(h, m * (H[1] >= 45 ? 9 : 4.2));
  let glass = rnd() < H[6] * (h > H[2] ? 1.6 : 1) * (m < 18 ? .3 : 1) ? 1 : 0, mat = glass ? 'glass' : rnd() < .22 ? ['brick', 'stone', 'grey'][Math.floor(rnd() * 3)] : H[5], type = 0, form = 0, pal = null; const q = rnd(), q2 = rnd();
  if (role === 3) { type = 7; mat = 'brick'; glass = 0; pal = PAL.proj; h = H[1] >= 30 ? lerp(H[1], H[2], rnd()) : 36 + rnd() * 26; }
  else if (glass) { type = 6; form = h > 60 ? (q < .4 ? 2 : q < .55 ? 5 : 0) : 0; }
  else if (role === 2 && low && q < .05) { type = q2 < .6 ? 9 : 8; h = 5 + rnd() * 4.5; }
  else if (role !== 1 && fw >= 17 && fw <= 36 && H[1] < 45 && q < .03) { type = 10; form = 4; h = 34 + rnd() * 16; mat = 'stone'; }
  else if (h > 80) { type = mat === 'grey' && q < .5 ? 11 : 5; form = type === 5 ? (q2 < .6 ? 1 : q2 < .75 ? 5 : 0) : q2 < .3 ? 2 : 0; }
  else if (h > 34) { type = mat === 'grey' ? (q < .7 ? 11 : 5) : q < .55 ? 3 : q < .75 ? 11 : q < .9 ? 5 : 7; if (type === 11 && mat === 'brick') pal = PAL.white; form = type === 3 ? (fw >= 28 && q2 < .5 ? 3 : q2 < .7 ? 5 : 0) : type === 5 ? (q2 < .35 ? 1 : q2 < .5 ? 5 : 0) : type === 11 ? (q2 < .25 ? 2 : 0) : 0; }
  else if (mat === 'grey') type = west || q < .4 ? 8 : 11;
  else if (mat === 'stone') { type = q < .45 ? 4 : q < .8 ? 2 : 3; if (type === 2) pal = PAL.brown; }
  else { type = west && q < .35 ? 8 : fw <= 24 && q < .45 && role === 2 ? 2 : q < .82 ? 1 : q < .92 ? 4 : 3; if (type === 2 && q2 < .5) pal = PAL.brown; }
  if (type === 2) h = Math.min(h, 13 + rnd() * 7); else if (type === 1) h = Math.min(h, 20 + rnd() * 8);
  const sh = .76 + rnd() * .42, warm = (rnd() - .5) * .12, col = (pal ? pal[Math.floor(rnd() * pal.length)] : NY.tone(mat, rnd())).map((v, k) => Math.min(1, v * sh * (1 + warm * (1 - k))));
  if (glass && H[0] === 'TIMES SQUARE' && x > -640 && x < -230 && n >= 42 && n <= 50) glass = 3; if (face === 3 && (glass || h > 60)) face = 0;
  const L = { i: lots.length, x, z, fw, fd, h, col, glass, type, form, face, brick: mat === 'brick' ? 1 : 0, bulk: rnd(), name: '', n, bx: 0, bz: 0, tall: 0, dirty: false, px: 0, pz: 0 }; if (mark) Object.assign(L, { h: mark[3], col: mark[4], glass: mark[5], form: mark[6], type: mark[5] ? 6 : 5, brick: 0, name: mark[0] }); dims(L); lots.push(L);
  if (!rows.has(n)) rows.set(n, []); rows.get(n).push(L); const key = hk(x, z); if (!hash.has(key)) hash.set(key, []); hash.get(key).push(L); return L; }
const DEEP = 28, MARK = {}, pickW = () => { const r = rnd(); return r < .4 ? 13 + rnd() * 6 : r < .75 ? 19 + rnd() * 9 : 28 + rnd() * 16; }, gapRow = () => { const r = rnd(); return r < .45 ? 0 : r < .7 ? 1 + rnd() * 1.5 : 3 + rnd() * 3.5; };
for (const t of NY.TOWERS) { const [x, z] = NY.at(t[1], t[2]); let ai = 0; while (ai < NY.AVES.length - 2 && NY.AVES[ai + 1] < x) ai++; const k = ai * 1000 + Math.floor(NY.streetOf(z)); (MARK[k] = MARK[k] || []).push([x, t]); }
// open ground in a block: 0 a car park, 1 a yard or garden, 2 a paved plaza
const patch = (x, z, w, d, kind, n) => { if (!inside(x, z) || shoreDist(x, z) < 24) return; slabs.push([x, z, w, d, kind === 0 ? [.17, .17, .18] : kind === 1 ? [.2 + rnd() * .08, .33 + rnd() * .1, .16] : [.68, .66, .62], .36]); if (kind === 0) { if (!carParks.has(n)) carParks.set(n, []); carParks.get(n).push([x, z, w, d]); } };
function fill(a, b, endA, endB, zc, n, H, out) {
  const big = H[1] >= 45, low = H[2] < 45, add = (L) => { if (L) out.push(L); }; if (b - a < 13) return;
  if (H[0] === 'STUYVESANT TOWN' || (low && H[4] <= 80 && b - a > 150 && rnd() < H[3] * 1.3)) { patch((a + b) / 2, zc, b - a, 2 * DEEP, 1, n); for (let x = a + 5 + rnd() * 10; ;) { const w = rnd() < .5 ? 24 + rnd() * 4 : 40 + rnd() * 8, d = w > 30 ? 20 + rnd() * 4 : 26 + rnd() * 18; if (x + w > b - 3) break; add(lot(x + w / 2, zc + (rnd() - .5) * (2 * DEEP - d - 6), w, d, n, H, 3, 0)); x += w + 18 + rnd() * 22; } return; }
  const ave = (xa, xb) => { const k = rnd() < .3 ? 1 : rnd() < .7 ? 2 : 3, g = rnd() < .5 ? 0 : 1 + rnd() * 3, d = (2 * DEEP - g * (k - 1)) / k; for (let j = 0; j < k; j++) add(lot((xa + xb) / 2, zc - DEEP + d / 2 + j * (d + g), xb - xa, d, n, H, 1, 0)); };
  if (!big && b - a > 70) { if (endA) { const w = 18 + rnd() * 12; ave(a, a + w); a += w + gapRow(); } if (endB) { const w = 18 + rnd() * 12; ave(b - w, b); b -= w + gapRow(); } }
  let x = a;
  if (big) { while (b - x >= 24) { let w = 28 + rnd() * 28; if (b - x - w < 24) w = b - x > 58 ? (b - x) / 2 - 2 : b - x; const r = rnd();
      if (r < .06 && w < 45) patch(x + w / 2, zc, w, 2 * DEEP, 2, n);
      else if (r < .68) { const s1 = rnd() < .3 ? 3 + rnd() * 9 : 0, s2 = rnd() < .3 ? 3 + rnd() * 9 : 0; add(lot(x + w / 2, zc + (s1 - s2) / 2, w, 2 * DEEP - s1 - s2, n, H, 0, 0)); }
      else { const g = 3 + rnd() * 7, d = DEEP - g / 2; add(lot(x + w / 2, zc - g / 2 - d / 2, w, d, n, H, 0, 0)); add(lot(x + w / 2, zc + g / 2 + d / 2, w, d, n, H, 0, 0)); }
      x += w + (rnd() < .45 ? 0 : rnd() < .7 ? 3 + rnd() * 5 : 8 + rnd() * 10); } return; }
  while (b - x >= 13) {
    if (rnd() < (low ? .07 : .2) && b - x >= 26) { let w = 24 + rnd() * 24; if (b - x - w < 13) w = Math.min(b - x, 56); const s1 = rnd() < .3 ? 2 + rnd() * 5 : 0; add(lot(x + w / 2, zc + s1 / 2, w, 2 * DEEP - s1, n, H, 0, 3)); x += w + gapRow(); continue; }
    const len = Math.min(b - x, 40 + rnd() * 70), x2 = b - x - len < 13 ? b : x + len, yard = 5 + rnd() * 8; if (rnd() < .7) patch((x + x2) / 2, zc, x2 - x - 1, yard - .6, 1, n);
    for (const s of [-1, 1]) { const set = rnd() < .3 ? 1 + rnd() * 3 : 0; let u = x; while (x2 - u >= 13) { let w = pickW(); if (x2 - u - w < 13) w = x2 - u > 46 ? (x2 - u) / 2 : x2 - u; const d = DEEP - yard / 2 - set - (rnd() < .15 ? rnd() * 2.5 : 0);
        if (rnd() < (low ? .08 : .05) && w >= 15) patch(u + w / 2, zc + s * (yard / 2 + DEEP) / 2, w - 1, DEEP - yard / 2, rnd() < .55 ? 0 : rnd() < .6 ? 1 : 2, n); else add(lot(u + w / 2, zc + s * (yard / 2 + d / 2), w, d, n, H, 2, s < 0 ? 1 : 2));
        u += w + gapRow(); } }
    x = x2 + gapRow(); }
}
for (let ai = 0; ai < NY.AVES.length - 1; ai++) { const x0 = NY.AVES[ai] + 15, x1 = NY.AVES[ai + 1] - 15, w = x1 - x0, xm = (x0 + x1) / 2;
  for (let n = -46; n < 228; n++) { const zc = NY.zOf(n + .5); if (!inside(xm, zc) || shoreDist(xm, zc) < 34) continue; const park = NY.parkAt(n + .5, xm), wet = park && park[0] === 'CENTRAL PARK' && NY.WATERS.some(q => n >= q[0] && n < q[1] && xm > q[2] && xm < q[3]);
    slabs.push([xm, zc, park ? w + 31 : w + 8, park ? NY.PITCH + .5 : NY.PITCH - 16, wet ? [.16, .27, .34] : park ? [.2 + rnd() * .12, .34 + rnd() * .12, .16 + rnd() * .06] : [.55, .54, .52]]);
    if (park) { if (!wet) for (let k = 0, grove = rnd(), m = Math.round(w * 64 / 190 * Math.min(1.25, .12 + grove * grove * 1.7)); k < m; k++) trees.push([x0 - 12 + rnd() * (w + 24), zc + (rnd() - .5) * 78, 4 + rnd() * 5, 11 + rnd() * 15]); continue; }
    const H = NY.hood(n + .5, xm), out = [], marks = (MARK[ai * 1000 + n] || []).map(m => [clamp(m[0], x0 + 27, x1 - 27), m[1]]).sort((p, q) => p[0] - q[0]); let a = x0 + 1;
    for (const m of marks) { if (m[0] - 26 < a - 1) continue; fill(a, m[0] - 27, a === x0 + 1, false, zc, n, H, out); const L = lot(m[0], zc, 50, 2 * DEEP, n, H, 4, 0, m[1]); L.tall = 1; out.push(L); m[1].done = 1; a = m[0] + 27; }
    fill(a, x1 - 1, a === x0 + 1, true, zc, n, H, out); if (!out.length) continue;
    // what the block is from far off: one mass as tall as its ordinary buildings, and its towers each their own
    let ar = 0, hs = 0, gl = 0, br = 0, xa = 1e9, xb = -1e9; const c = [0, 0, 0], mean = out.reduce((s, L) => s + L.h, 0) / out.length;
    for (const L of out) { L.bx = xm; L.bz = zc; if (L.h > Math.max(70, mean * 1.8)) L.tall = 1; if (L.tall) continue; const q = L.fw * L.fd; ar += q; hs += q * L.h; if (L.glass) gl += q; if (L.brick) br += q; for (let k = 0; k < 3; k++) c[k] += L.col[k] * q; xa = Math.min(xa, L.x - L.fw / 2); xb = Math.max(xb, L.x + L.fw / 2); }
    if (ar > 0) masses.push([(xa + xb) / 2, zc, xb - xa, 2 * DEEP, hs / ar * .94, c.map(v => v / ar), (gl > ar / 2 ? 1 : 0) + (br > ar / 2 ? 64 : 0), xm]); } }
for (const t of NY.TOWERS) { if (t.done) continue; const [x, z] = NY.at(t[1], t[2]); let best = null, bd = 1e9; for (const L of lots) { const d = Math.hypot(L.x - x, L.z - z) + (L.fw < 30 || L.fd < 40 ? 80 : 0); if (d < bd && !L.name) { bd = d; best = L; } } if (best && bd < 240) { Object.assign(best, { h: t[3], col: t[4], glass: t[5], form: t[6], type: t[5] ? 6 : 5, brick: 0, face: 0, name: t[0], tall: 1 }); dims(best); } }
const TOTAL = lots.reduce((a, L) => a + L.total, 0);

// the ground's pieces, the trees, the far shores, the bridges: never broken
{ const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); const m = new THREE.InstancedMesh(g, slabMat(), slabs.length); m.frustumCulled = false; m.receiveShadow = true;
  slabs.forEach((s, i) => { m.setMatrixAt(i, _m.compose(_p.set(s[0], s[5] || .3, s[1]), _q.identity(), _s.set(s[2], 1, s[3]))); m.setColorAt(i, _c.setRGB(...s[4])); }); scene.add(m);
  TR = trees.length > 13000 ? trees.filter((_, i) => Math.floor(i * 13000 / trees.length) !== Math.floor((i - 1) * 13000 / trees.length)) : trees; }
const back = boxMesh(3400, false, 1); let bn = 0; const stone = [.62, .6, .56], steel = [.42, .44, .48];
for (let i = 0; i < 60000 && bn < 2700; i++) { const x = -6500 + rnd() * 12500, z = -15500 + rnd() * 23500; if (insideP(OUT, x, z) || shoreDist(x, z) > 3600) continue; let h = 8 + rnd() * rnd() * 34, gl = 0;
  for (const f of NY.FAR) { const [fx, fz] = NY.at(f[0], f[1]), d = Math.hypot(x - fx, z - fz); if (d < f[2]) { h = Math.max(h, f[3] * (1 - d / f[2]) * (.3 + rnd() * .9)); gl = rnd() < .6 ? 1 : 0; } }
  const w = 30 + rnd() * 40; put(back, bn++, x, h / 2, z, w, h, 30 + rnd() * 40, NY.tone(gl ? 'glass' : rnd() < .5 ? 'brick' : 'grey', rnd()), gl, NY.GRID * (rnd() < .5 ? 0 : -1.2)); }
for (const b of NY.BRIDGES) { const [ax, az] = NY.at(...b[1]), [bx, bz] = NY.at(...b[2]), len = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(-(bz - az), bx - ax);
  put(back, bn++, (ax + bx) / 2, b[4], (az + bz) / 2, len, 5, 26, steel, 2, yaw); for (const t of [.3, .7]) put(back, bn++, lerp(ax, bx, t), b[3] / 2, lerp(az, bz, t), 12, b[3], 32, b[0] === 'BROOKLYN BRIDGE' ? stone : steel, 2, yaw); }
{ const z0 = NY.zOf(59), z1 = NY.zOf(110), wl = [.5, .48, .44]; put(back, bn++, -820, .7, (z0 + z1) / 2, .8, 1.4, z0 - z1, wl, 2); put(back, bn++, -15, .7, (z0 + z1) / 2, .8, 1.4, z0 - z1, wl, 2); put(back, bn++, -417, .7, z0 - 9, 806, 1.4, .8, wl, 2); put(back, bn++, -417, .7, z1 + 9, 806, 1.4, .8, wl, 2); }
{ const [x, z] = NY.at(...NY.LIBERTY); put(back, bn++, x, -.2, z, 260, 1, 200, [.3, .42, .26], 2); put(back, bn++, x, 23, z, 20, 47, 20, stone, 2); put(back, bn++, x, 69, z, 9, 46, 8, [.36, .62, .52], 2); put(back, bn++, x + 5, 96, z, 3, 16, 3, [.36, .62, .52], 2); put(back, bn++, x + 5, 105, z, 4, 3, 4, [.9, .75, .3], 2);
  const [gx, gz] = NY.at(...NY.GOVERNORS); put(back, bn++, gx, -.2, gz, 900, 1, 600, [.3, .42, .26], 2, .4);
  const [r0x, r0z] = NY.at(...NY.ROOSEVELT[0]), [r1x, r1z] = NY.at(...NY.ROOSEVELT[1]); put(back, bn++, (r0x + r1x) / 2, -.2, (r0z + r1z) / 2, Math.hypot(r1x - r0x, r1z - r0z), 1, 190, [.44, .46, .42], 2, Math.atan2(-(r1z - r0z), r1x - r0x)); for (let i = 0; i < 16; i++) { const t = .08 + i / 18; put(back, bn++, lerp(r0x, r1x, t), 22, lerp(r0z, r1z, t), 50, 44 + rnd() * 30, 40, NY.tone('brick', rnd()), 0, Math.atan2(-(r1z - r0z), r1x - r0x)); } }
back.count = bn; flush(back);
// a lot's shape as boxes, up to `top`; and the city beyond LOOK.far: each block one mass, each tower its own shape (the shader takes away those the far shapes stand in for)
const shape = (mesh, n, L, top) => { if (!L.sh) { put(mesh, n++, L.x, top / 2, L.z, L.fw, top, L.fd, L.col, L.kind, 0, top / 2, L.h, L); return n; }
  for (const b of L.sh) { const y0 = L.ys[b[4]], y1 = Math.min(L.ys[b[5]], top); if (y1 > y0) put(mesh, n++, L.x - L.fw / 2 + (b[0] + b[1]) / 2 * L.bw, (y0 + y1) / 2, L.z - L.fd / 2 + (b[2] + b[3]) / 2 * L.bd, (b[1] - b[0]) * L.bw, y1 - y0, (b[3] - b[2]) * L.bd, L.col, L.kind, 0, (y0 + y1) / 2, L.ys[b[5]], L); } return n; };
const mass = boxMesh(masses.length + lots.reduce((a, L) => a + (L.tall ? (L.sh ? L.sh.length : 1) + 1 : 0), 0), false, 2);
{ let n = 0; const ac = mass.geometry.attributes.aCut.array, cut = (a, b, x, z) => { for (let i = a; i < b; i++) { ac[i * 2] = x; ac[i * 2 + 1] = z; } };
  for (const q of masses) { put(mass, n, q[0], q[4] / 2, q[1], q[2], q[4], q[3], q[5], q[6]); cut(n, n + 1, q[7], q[1]); n++; }
  for (const L of lots) if (L.tall) { const n0 = n; n = shape(mass, n, L, L.h); if (SPIRE[L.name]) put(mass, n++, L.x, L.h + SPIRE[L.name] / 2, L.z, 3.2, SPIRE[L.name], 3.2, [.5, .52, .55], 2); cut(n0, n, L.bx, L.bz); }
  mass.count = n; flush(mass); }

// the blocks near you (a pool), and the far shapes
const near = boxMesh(POOL, LOOK.shadow), far = boxMesh(1800, LOOK.shadow), farN = boxMesh(FARCAP, false, 1), MA = near.instanceMatrix.array; near.instanceMatrix.setUsage(THREE.DynamicDrawUsage); far.instanceMatrix.setUsage(THREE.DynamicDrawUsage); farN.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
const HX = new Float32Array(POOL), HY = new Float32Array(POOL), HZ = new Float32Array(POOL), EX = new Float32Array(POOL), EY = new Float32Array(POOL), EZ = new Float32Array(POOL), BL = new Int32Array(POOL), BC = new Int32Array(POOL), ST = new Uint8Array(POOL);
const heap = []; for (let i = 0; i < POOL; i++) heap.push(i); let used = 0, hi = -1, moved = true;
const alloc = () => { const v = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; for (let i = 0; ;) { let a = 2 * i + 1, b = a + 1, m = i; if (a < heap.length && heap[a] < heap[m]) m = a; if (b < heap.length && heap[b] < heap[m]) m = b; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } } used++; if (v > hi) hi = v; return v; };
const release = (v) => { ST[v] = 0; MA.fill(0, v * 16, v * 16 + 16); heap.push(v); for (let i = heap.length - 1; i > 0;) { const p = (i - 1) >> 1; if (heap[p] <= heap[i]) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; } used--; moved = true; };
const active = new Set();
function activate(L) {
  if (L.occ || L.left <= 0 || heap.length < L.left + 40) return false; const { nx, ny, nz, ys } = L, occ = L.occ = new Int32Array(nx * ny * nz).fill(-1);
  for (let c = 0; c < occ.length; c++) { if (!has(L, c) || (L.gone && L.gone[c])) continue; const x = c % nx, z = Math.floor(c / nx) % nz, y = Math.floor(c / (nx * nz)), id = alloc(); occ[c] = id; ST[id] = 1; BL[id] = L.i; BC[id] = c;
    HX[id] = L.x - L.fw / 2 + (x + .5) * L.bw; HY[id] = (ys[y] + ys[y + 1]) / 2; HZ[id] = L.z - L.fd / 2 + (z + .5) * L.bd; EX[id] = L.bw / 2; EY[id] = (ys[y + 1] - ys[y]) / 2; EZ[id] = L.bd / 2; put(near, id, HX[id], HY[id], HZ[id], L.bw - GX, EY[id] * 2 - GY, L.bd - GX, L.col, L.kind, 0, HY[id], L.mask ? ys[L.mask[c]] : L.h, L); }
  active.add(L); moved = true; G.farT = 0; return true;
}
function deactivate(L) { const occ = L.occ; if (!occ) return; if (L.left < L.total) { L.gone = new Uint8Array(occ.length); let top = 0; for (let c = 0; c < occ.length; c++) { if (occ[c] < 0 && has(L, c)) L.gone[c] = 1; else if (occ[c] >= 0) top = Math.max(top, Math.floor(c / (L.nx * L.nz)) + 1); } L.top = L.ys[top]; } for (let c = 0; c < occ.length; c++) if (occ[c] >= 0) release(occ[c]); L.occ = null; active.delete(L); G.farT = 0; }
// the lots of the blocks within LOOK.far, one shape each (or a few), those near enough to throw a shadow on you in a mesh of their own; the masses stand in for the rest (uCut)
function farShapes(hx, hz) { let n = 0, m = 0, be = 0; const R2 = LOOK.far * LOOK.far, n0 = Math.floor(NY.streetOf(hz + LOOK.far)) - 1, n1 = Math.ceil(NY.streetOf(hz - LOOK.far)); CU.uCut.value.set(hx, hz, LOOK.far);
  for (let r = n0; r <= n1; r++) { const row = rows.get(r); if (!row) continue; for (const L of row) { const dx = L.bx - hx, dz = L.bz - hz; if (dx * dx + dz * dz >= R2 || L.left <= 0) continue; if (L.h > 140 && L.top >= L.h * .95 && be < BEN) { BEP[be * 3] = L.x; BEP[be * 3 + 1] = L.h + (SPIRE[L.name] || 0) + 3; BEP[be * 3 + 2] = L.z; be++; } if (L.occ) continue; if (dx * dx + dz * dz < 560 * 560 && n < 1790) { n = shape(far, n, L, L.top); continue; } if (m >= FARCAP - 6) continue; if (SPIRE[L.name] && !L.gone) put(farN, m++, L.x, L.h + SPIRE[L.name] / 2, L.z, 3.2, SPIRE[L.name], 3.2, [.5, .52, .55], 2);
    m = shape(farN, m, L, L.top); } }
  far.count = n; flush(far); farN.count = m; flush(farN); beGeo.setDrawRange(0, be); beGeo.attributes.position.needsUpdate = true; }
function manage(dt, all) {
  G.nearT -= dt; G.farT -= dt; const hx = head.x, hz = head.z;
  if (G.nearT <= 0 || all) { G.nearT = .2; const R = LOOK.near, list = []; for (const L of active) if (Math.hypot(L.x - hx, L.z - hz) > R + 90) deactivate(L);
    for (let r = Math.floor(NY.streetOf(hz + R)); r <= Math.ceil(NY.streetOf(hz - R)); r++) { const row = rows.get(r); if (row) for (const L of row) if (!L.occ && L.left > 0) { const d = Math.hypot(L.x - hx, L.z - hz); if (d < R) list.push([d, L]); } }
    list.sort((a, b) => a[0] - b[0]); for (let i = 0, k = 0; i < list.length && (all || k < 8); i++) if (activate(list[i][1])) k++; }
  if (G.farT <= 0 || Math.hypot(hx - G.farX, hz - G.farZ) > 60) { G.farT = 1.5; G.farX = hx; G.farZ = hz; farShapes(hx, hz); }
}

const dustGeo = new THREE.BufferGeometry(), DP = new Float32Array(DN * 3).fill(-9999), DV = new Float32Array(DN * 3), DT = new Float32Array(DN); let dn = 0;
dustGeo.setAttribute('position', new THREE.BufferAttribute(DP, 3).setUsage(THREE.DynamicDrawUsage));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 16, color: 0xc9c2b6, transparent: true, opacity: .5, depthWrite: false })); dust.frustumCulled = false; scene.add(dust);
const puff = (x, y, z) => { const i = dn = (dn + 1) % DN; DP[i * 3] = x; DP[i * 3 + 1] = y; DP[i * 3 + 2] = z; DV[i * 3] = (rnd() - .5) * 9; DV[i * 3 + 1] = 2 + rnd() * 6; DV[i * 3 + 2] = (rnd() - .5) * 9; DT[i] = 1.8 + rnd(); };
const RN = 1600, rainGeo = new THREE.BufferGeometry(), RP = new Float32Array(RN * 3); for (let i = 0; i < RN * 3; i++) RP[i] = rnd(); rainGeo.setAttribute('position', new THREE.BufferAttribute(RP, 3).setUsage(THREE.DynamicDrawUsage));
const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({ size: 3, color: 0xc8d4e0, transparent: true, opacity: .6, depthWrite: false })); rain.frustumCulled = false; rain.visible = false; scene.add(rain); const RO = new Float32Array(RN * 3).map(() => rnd());

let AC = null, lastSnd = 0, sndN = 0;
const audio = () => { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (AC && AC.state === 'suspended') AC.resume(); if (AC && life) life.unlock(AC); };
const crash = n => { if (!AC || AC.currentTime - lastSnd < .07) return; lastSnd = AC.currentTime; const len = .3 + Math.min(.6, n * .03), b = AC.createBuffer(1, Math.floor(AC.sampleRate * len), AC.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) { const t = i / a.length; a[i] = (Math.random() * 2 - 1) * (1 - t) * (1 - t); }
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = 220 + Math.random() * 220; g.gain.value = Math.min(.9, .25 + n * .05); s.connect(f); f.connect(g); g.connect(AC.destination); s.start(); };

const G = { view: 1, clock: 0, kitT: 0, kitX: 1e9, kitZ: 1e9, debris: [], down: 0, t: 0, fps: 0, cost: 0, nearT: 0, farT: 0, farX: 1e9, farZ: 1e9, hour: 0, wx: 'clear', slow: 0, river: 0, wires: 0, low: 0, day: 1, pT: 0 };
const head = V(), headLast = V(), headV = V();
// what stands at a point: a block's number, -2 a building not yet made of blocks, -1 nothing; HL is its lot
let HL = null;
function staticAt(x, y, z) { if (y < 0) return -1; const ix = Math.floor(x / CELL), iz = Math.floor(z / CELL);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const list = hash.get((ix + a + 600) * 2000 + iz + b + 600); if (!list) continue; for (const L of list) { const lx = x - (L.x - L.fw / 2), lz = z - (L.z - L.fd / 2); if (lx < 0 || lz < 0 || lx >= L.fw || lz >= L.fd || y >= L.h) continue; HL = L;
    if (!L.occ) return L.left > 0 && y < L.top ? -2 : -1; return L.occ[(layerOf(L, y) * L.nz + Math.floor(lz / L.bd)) * L.nx + Math.floor(lx / L.bw)]; } } return -1; }
function breakBlock(id, vx, vy, vz) {
  if (ST[id] !== 1) return null; const L = lots[BL[id]]; ST[id] = 2; L.occ[BC[id]] = -1; L.left--; L.dirty = true; G.down++; sndN++;
  const d = { id, x: HX[id], y: HY[id], z: HZ[id], ex: EX[id], ey: EY[id], ez: EZ[id], r: (EX[id] + EY[id] + EZ[id]) / 3, vx, vy, vz, q: new THREE.Quaternion(), wx: (rnd() - .5) * 2.4, wy: (rnd() - .5) * 2.4, wz: (rnd() - .5) * 2.4, rest: 0, asleep: false, held: null, thrown: false, k: 1, dying: false, hits: 0 };
  G.debris.push(d); puff(d.x, d.y, d.z); return d;
}
function spawn(x, y, z, ex, ey, ez, col, vx, vy, vz) { if (heap.length < 60) return null; const id = alloc(); ST[id] = 2; BL[id] = -1; HX[id] = x; HY[id] = y; HZ[id] = z; EX[id] = ex; EY[id] = ey; EZ[id] = ez; put(near, id, x, y, z, ex * 2, ey * 2, ez * 2, col, 2);
  const d = { id, x, y, z, ex: ex + GX / 2, ey: ey + GY / 2, ez: ez + GX / 2, r: (ex + ey + ez) / 3, vx, vy, vz, q: new THREE.Quaternion(), wx: (rnd() - .5) * 4, wy: (rnd() - .5) * 4, wz: (rnd() - .5) * 4, rest: 0, asleep: false, held: null, thrown: false, k: 1, dying: false, hits: 9 }; G.debris.push(d); moved = true; return d; }
const putDeb = d => { moved = true; _m.compose(_p.set(d.x, d.y, d.z), d.q, _s.set((d.ex * 2 - GX) * d.k, (d.ey * 2 - GY) * d.k, (d.ez * 2 - GX) * d.k)).toArray(MA, d.id * 16); };
function hitSphere(cx, cy, cz, r, vx, vy, vz, wake) {
  let n = 0; const ix0 = Math.floor((cx - r - 30) / CELL), ix1 = Math.floor((cx + r + 30) / CELL), iz0 = Math.floor((cz - r - 30) / CELL), iz1 = Math.floor((cz + r + 30) / CELL);
  for (let ix = ix0; ix <= ix1; ix++) for (let iz = iz0; iz <= iz1; iz++) { const list = hash.get((ix + 600) * 2000 + iz + 600); if (!list) continue; for (const L of list) {
    if (Math.abs(cx - L.x) > L.fw / 2 + r || Math.abs(cz - L.z) > L.fd / 2 + r || cy - r > L.h) continue; if (!L.occ && !(wake && activate(L))) continue;
    const ox = L.x - L.fw / 2, oz = L.z - L.fd / 2, ax = Math.max(0, Math.floor((cx - r - ox) / L.bw)), bx = Math.min(L.nx - 1, Math.floor((cx + r - ox) / L.bw)), az = Math.max(0, Math.floor((cz - r - oz) / L.bd)), bz = Math.min(L.nz - 1, Math.floor((cz + r - oz) / L.bd)), ay = layerOf(L, cy - r), by = layerOf(L, cy + r);
    for (let y = ay; y <= by; y++) for (let z = az; z <= bz; z++) for (let x = ax; x <= bx; x++) { const id = L.occ[(y * L.nz + z) * L.nx + x]; if (id < 0) continue;
      const dx = cx - clamp(cx, HX[id] - EX[id], HX[id] + EX[id]), dy = cy - clamp(cy, HY[id] - EY[id], HY[id] + EY[id]), dz = cz - clamp(cz, HZ[id] - EZ[id], HZ[id] + EZ[id]); if (dx * dx + dy * dy + dz * dz > r * r) continue;
      breakBlock(id, vx * 1.1 + (rnd() - .5) * 6, vy * 1.1 + 3 + rnd() * 5, vz * 1.1 + (rnd() - .5) * 6); const l = Math.hypot(vx, vz) || 1; L.px = vx / l; L.pz = vz / l; n++; } } }
  return n;
}
const _seen = new Uint8Array(1024), _qu = new Int32Array(1024);
function settle(L) {
  L.dirty = false; if (!L.occ) return; const { nx, ny, nz, occ } = L, n = nx * ny * nz, lay = nx * nz; _seen.fill(0, 0, n); let h = 0, t = 0;
  for (let c = 0; c < lay; c++) if (occ[c] >= 0) { _seen[c] = 1; _qu[t++] = c; }
  const go = c => { if (occ[c] >= 0 && !_seen[c]) { _seen[c] = 1; _qu[t++] = c; } };
  while (h < t) { const c = _qu[h++], x = c % nx, z = Math.floor(c / nx) % nz, y = Math.floor(c / lay); if (x > 0) go(c - 1); if (x < nx - 1) go(c + 1); if (z > 0) go(c - nx); if (z < nz - 1) go(c + nx); if (y > 0) go(c - lay); if (y < ny - 1) go(c + lay); }
  for (let c = 0; c < n; c++) if (occ[c] >= 0 && !_seen[c]) breakBlock(occ[c], L.px * 5 + (rnd() - .5) * 3, -1 - rnd() * 2, L.pz * 5 + (rnd() - .5) * 3);
  L.dirty = false; for (const d of G.debris) if (d.asleep && Math.abs(d.x - L.x) < L.fw && Math.abs(d.z - L.z) < L.fd) { d.asleep = false; d.rest = 0; }
}
function kick(cx, cy, cz, r, vx, vy, vz) { for (const d of G.debris) { if (d.held || d.dying) continue; const dx = d.x - cx, dy = d.y - cy, dz = d.z - cz, rr = r + d.r; if (dx * dx + dy * dy + dz * dz < rr * rr) { d.vx = vx * 1.1 + (rnd() - .5) * 4; d.vy = vy + 4 + rnd() * 4; d.vz = vz * 1.1 + (rnd() - .5) * 4; d.asleep = false; d.rest = 0; } } }
function strike(cx, cy, cz, r, vx, vy, vz, wake) { const n = hitSphere(cx, cy, cz, r, vx, vy, vz, wake); kick(cx, cy, cz, r, vx, vy, vz); if (life && life.hit(cx, cy, cz, r, vx, vy, vz)) sndN++; for (const p of PWR) if (!p.down && cy - r < 11 && (p.x - cx) * (p.x - cx) + (p.z - cz) * (p.z - cz) < (r + .5) * (r + .5)) { p.down = 1; polesDown.add(p.key); spawn(p.x, 5.6, p.z, .17, 5.2, .17, [.25, .18, .13], vx * .5, 2, vz * .5); G.kitX = 1e9; G.polesDown = polesDown.size; sndN++; } return n; }
const _ax = [V(), V(), V()], _fix = new THREE.Quaternion();
function lie(d, ground) { const e = [d.ex, d.ey, d.ez]; let b = 0, by = 0; for (let i = 0; i < 3; i++) { _ax[i].set(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0).applyQuaternion(d.q); if (Math.abs(_ax[i].y) > Math.abs(by)) { by = _ax[i].y; b = i; } }
  d.q.premultiply(_fix.setFromUnitVectors(_ax[b], _p.set(0, Math.sign(by) || 1, 0))); if (ground) d.y = e[b]; }
// when the frames come slowly the fall keeps to the clock: up to four steps a frame
function physics(dt) { const now = performance.now(), n = clamp(Math.round((now - G.pT) / 1000 / dt), 1, 4); G.pT = now; for (let k = 0; k < n; k++) fall(dt); }
function fall(dt) {
  for (const L of active) if (L.dirty) settle(L);
  const D = G.debris;
  for (let i = D.length - 1; i >= 0; i--) {
    const d = D[i];
    if (d.dying) { d.k -= dt * 2.5; if (d.k <= 0) { release(d.id); D.splice(i, 1); } else putDeb(d); continue; }
    if (d.held || d.asleep) continue;
    d.vy -= GRAV * dt; const ox = d.x, oy = d.y, oz = d.z; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
    let hit = staticAt(d.x, d.y, d.z); if (hit === -2) hit = activate(HL) ? staticAt(d.x, d.y, d.z) : -2;
    if (hit >= 0 || hit === -2) {
      const sp = Math.hypot(d.vx, d.vy, d.vz);
      if (hit >= 0 && d.hits < 4 && sp > (d.thrown ? 12 : 24)) { breakBlock(hit, d.vx * .5, d.vy * .5 + 2, d.vz * .5); d.hits++; d.vx *= .55; d.vy *= .55; d.vz *= .55; }
      else { d.x = ox; d.y = oy; d.z = oz; if (d.vy < 0 && staticAt(ox, oy - d.ey * 1.1 - 1, oz) !== -1) { d.vy = 0; d.vx *= .5; d.vz *= .5; } else { d.vx *= -.25; d.vz *= -.25; d.vy = Math.min(d.vy, 0); } d.wx *= .5; d.wy *= .5; d.wz *= .5; }
    }
    let grounded = false; const gy = inside(d.x, d.z) ? 0 : -3;
    if (d.y < gy + d.r) { d.y = gy + d.r; if (d.vy < -3) { d.vy *= -.2; puff(d.x, gy + 1, d.z); } else d.vy = 0; d.vx *= .7; d.vz *= .7; d.wx *= .6; d.wy *= .6; d.wz *= .6; grounded = true; }
    if (d.wx || d.wy || d.wz) d.q.premultiply(_q.setFromEuler(_e.set(d.wx * dt, d.wy * dt, d.wz * dt)));
    if (d.vx * d.vx + d.vy * d.vy + d.vz * d.vz < 1.5 && (grounded || hit !== -1)) { d.rest += dt; if (d.rest > .5) { d.asleep = true; d.thrown = false; d.vx = d.vy = d.vz = 0; lie(d, grounded); if (grounded) d.y += gy; } } else d.rest = 0;
    putDeb(d);
  }
  for (let i = 0, k = D.length - CAP, n = 0; i < D.length && k > 0 && n < 8; i++) if (D[i].asleep && !D[i].dying) { D[i].dying = true; k--; n++; }
  for (let i = 0; i < DN; i++) if (DT[i] > 0) { DT[i] -= dt; const o = i * 3; if (DT[i] <= 0) DP[o + 1] = -9999; else { DP[o] += DV[o] * dt; DP[o + 1] += DV[o + 1] * dt; DP[o + 2] += DV[o + 2] * dt; DV[o + 1] -= 2 * dt; } }
  if (sndN) { if (!(life && life.crash(sndN))) crash(sndN); sndN = 0; }
}

// the traffic on the avenues round you
const CARS = 380, cars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), carMat(), CARS), PKN = 1500, parked = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), carMat(), PKN); parked.frustumCulled = false; parked.count = 0; scene.add(parked); cars.frustumCulled = false; scene.add(cars);
const CA = []; for (let i = 0; i < CARS; i++) { const r = rnd(), sz = r < .06 ? [2.6, 3.2, 12] : r < .16 ? [2.5, 3.3, 8.5] : r < .3 ? [2.1, 1.9, 5.2] : [1.9, 1.45, 4.6]; CA.push({ a: 0, off: rnd() * 900, dir: rnd() < .5 ? 1 : -1, v: 9 + rnd() * 8, flat: 0, sz, lane: rnd() < .5 ? 3.6 : 7.2 });
  cars.setColorAt(i, r < .06 ? _c.setRGB(.86, .88, .92) : r < .16 ? _c.setRGB(.8, .78, .72) : rnd() < .42 ? _c.setRGB(.95, .75, .1) : rnd() < .5 ? _c.setRGB(.08, .08, .09) : _c.setRGB(.2 + rnd() * .6, .2 + rnd() * .6, .22 + rnd() * .6)); }
function traffic(dt) { if (life.drive) return life.drive(dt, cars, CA); const A = NY.AVES; let a0 = 0; while (a0 < A.length - 1 && A[a0] < head.x - 520) a0++; let a1 = a0; while (a1 < A.length - 1 && A[a1 + 1] < head.x + 520) a1++;
  for (let i = 0; i < CARS; i++) { const c = CA[i]; c.off += c.v * c.dir * dt; if (c.off > 900 || c.off < 0 || c.a < a0 || c.a > a1) { c.off = (c.off % 900 + 900) % 900; if (c.a < a0 || c.a > a1 || rnd() < .3) c.a = a0 + Math.floor(rnd() * (a1 - a0 + 1)); c.flat = 0; }
    const x = A[c.a] + c.dir * (c.lane - 1.8), z = Math.round(head.z / 900) * 900 + c.off - 450 + ((head.z % 900 + 900) % 900 > 450 ? 0 : 0), n = NY.streetOf(z), pk = NY.parkAt(n, x);
    if (!c.flat && Math.hypot(x - head.x, z - head.z) < R_LEG + 2 && headV.lengthSq() > 9) { c.flat = 1; puff(x, 2, z); }
    const ok = !c.flat && inside(x, z) && shoreDist(x, z) > 20 && !(pk && x > pk[3] + 20 && x < pk[4] - 20); _m.compose(_p.set(x, ok ? c.sz[1] / 2 + .25 : -50, z), _q.setFromAxisAngle(UP, c.dir > 0 ? 0 : Math.PI), _s.set(c.sz[0], c.sz[1], c.sz[2])); cars.setMatrixAt(i, _m); }
  cars.instanceMatrix.needsUpdate = true; }

// the street's things round you: lamp posts and their lamps, signals, sign blades, hydrants, bins, mail boxes; utility poles and their sagging wires where the lines still run overhead; the water tanks, bulkheads and sheds on and under the roofs
const PN = 3200, poles = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), PN), SN = 220, sigs = new THREE.InstancedMesh(new THREE.BoxGeometry(.55, 1.4, .55), new THREE.MeshBasicMaterial({ fog: false }), SN); poles.frustumCulled = sigs.frustumCulled = false; poles.count = sigs.count = 0; scene.add(poles, sigs);
const LN = 800, lampGeo = new THREE.BufferGeometry(), LP = new Float32Array(LN * 3); lampGeo.setAttribute('position', new THREE.BufferAttribute(LP, 3).setUsage(THREE.DynamicDrawUsage));
const lamps = new THREE.Points(lampGeo, new THREE.PointsMaterial({ size: 3.2, color: 0xffd9a0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); lamps.frustumCulled = false; scene.add(lamps);
const tanks = new THREE.InstancedMesh(new THREE.LatheGeometry([[.01, 0], [1, 0], [1, 1], [.01, 1.42]].map(p => new THREE.Vector2(p[0], p[1])), 8), new THREE.MeshLambertMaterial({ color: 0x6a4a36 }), 140); tanks.frustumCulled = false; tanks.castShadow = LOOK.shadow; tanks.count = 0; scene.add(tanks);
const WN = 8000, wireGeo = new THREE.BufferGeometry(), WP = new Float32Array(WN * 6); wireGeo.setAttribute('position', new THREE.BufferAttribute(WP, 3).setUsage(THREE.DynamicDrawUsage));
const wires = new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: 0x121316 })); wires.frustumCulled = false; scene.add(wires);
// where the wires are still on poles: uptown's side streets, the far West Side, the far East Side downtown
const PWR = [], polesDown = new Set(), wired = (s, x) => { const H = NY.hood(s, x); return H[2] < 45 ? s >= 96 || x < -1000 || x > 1000 : H[2] <= 50 && x < -1000 && s < 59; };
const lotAt = (x, z) => { const ix = Math.floor(x / CELL), iz = Math.floor(z / CELL); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const list = hash.get((ix + a + 600) * 2000 + iz + b + 600); if (list) for (const L of list) if (Math.abs(x - L.x) < L.fw / 2 && Math.abs(z - L.z) < L.fd / 2) return L; } return null; };
const SIG = [], EXN = 1500;
const extras = boxMesh(EXN + 20, LOOK.shadow), BEN = 400, beGeo = new THREE.BufferGeometry(), BEP = new Float32Array(BEN * 3); beGeo.setAttribute('position', new THREE.BufferAttribute(BEP, 3).setUsage(THREE.DynamicDrawUsage)); extras.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
const beacons = new THREE.Points(beGeo, new THREE.PointsMaterial({ size: 7, color: 0xff2a1a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); beacons.frustumCulled = false; scene.add(beacons);
const FUR = [[.3, .75, .3, [.6, .1, .08]], [.6, .95, .6, [.1, .2, .14]], [.62, 1.25, .58, [.1, .2, .5]], [.48, 1.1, .42, [.75, .6, .1]], [.07, 2.7, .07, [.4, .42, .44]], [.3, 2.9, .85, [.12, .13, .15]], [.5, 1.05, .45, [.6, .12, .1]]].map(f => [f[0], f[1], f[2], new THREE.Color(...f[3])]);
function streetKit(hx, hz) { let n = 0, l = 0, g = 0, wn = 0; SIG.length = 0; PWR.length = 0; const R = 300, A = NY.AVES, dk = _c.setRGB(.16, .17, .18).clone(), gr = new THREE.Color(.05, .32, .16), wood = new THREE.Color(.25, .18, .13), grey = new THREE.Color(.5, .52, .54);
  const pole = (x, y, z, sx, sy, sz, c) => { if (n < PN) { poles.setMatrixAt(n, _m.compose(_p.set(x, y, z), _q.identity(), _s.set(sx, sy, sz))); poles.setColorAt(n++, c); } }, lamp = (x, z) => { if (l < LN) { LP[l * 3] = x; LP[l * 3 + 1] = 8.2; LP[l * 3 + 2] = z; l++; } };
  for (let s = Math.floor(NY.streetOf(hz + R)); s <= Math.ceil(NY.streetOf(hz - R)); s++) { const z = NY.zOf(s); for (let i = 0; i < A.length; i++) { const x = A[i]; if (Math.abs(x - hx) > R + 280) continue; const pk = NY.parkAt(s, x), inPark = pk && x > pk[3] + 5 && x < pk[4] - 5 && s > pk[1] && s < pk[2];
      if (Math.abs(x - hx) < R && inside(x, z) && shoreDist(x, z) > 25 && !inPark) { for (const k of [1, -1]) { pole(x + 12 * k, 4, z + 8 * k, .3, 8, .3, dk); pole(x + 10.6 * k, 7.9, z + 8 * k, 3, .2, .2, dk); lamp(x + 9.4 * k, z + 8 * k); pole(x + 12 * k, 3.4, z + 8 * k, 1.5, .28, .07, gr); pole(x + 12 * k, 3.75, z + 8 * k, .07, .28, 1.5, gr); }
        pole(x - 12, 3, z + 8, .26, 6, .26, dk); pole(x + 12, 3, z - 8, .26, 6, .26, dk); if (g < SN - 1) { sigs.setMatrixAt(g, _m.compose(_p.set(x - 12, 5.6, z + 8), _q.identity(), _s.set(1, 1, 1))); SIG.push(i + s); g++; sigs.setMatrixAt(g, _m.compose(_p.set(x + 12, 5.6, z - 8), _q.identity(), _s.set(1, 1, 1))); SIG.push(i + s); g++; } }
      if (i < A.length - 1 && !inPark) for (let x2 = x + 50, k = 0; x2 < A[i + 1] - 40; x2 += 46, k++) if (Math.abs(x2 - hx) < R && inside(x2, z) && shoreDist(x2, z) > 25 && !NY.parkAt(s, x2)) { const sd = k % 2 ? 8 : -8; pole(x2, 4, z + sd, .3, 8, .3, dk); pole(x2, 7.9, z + sd * .84, .2, .2, 2.6, dk); lamp(x2, z + sd * .7); } } }
  let pk = 0; const hq = (a, b) => { const v = Math.sin(a * 91.3 + b * 47.7) * 43758.5453; return v - Math.floor(v); }, car = (x, y, z, yaw, sx, sy, sz, r) => { if (pk >= PKN) return; parked.setMatrixAt(pk, _m.compose(_p.set(x, y, z), _q.setFromAxisAngle(UP, yaw), _s.set(sx, sy, sz))); parked.setColorAt(pk++, r < .08 ? _c.setRGB(.82, .82, .8) : r < .3 ? _c.setRGB(.07, .07, .08) : r < .5 ? _c.setRGB(.7, .71, .73) : _c.setRGB(.15 + hq(x, 3) * .5, .15 + hq(x, 5) * .4, .18 + hq(x, 9) * .5)); };
  for (let s = Math.floor(NY.streetOf(hz + 230)); s <= Math.ceil(NY.streetOf(hz - 230)); s++) { const z = NY.zOf(s); for (let x = Math.floor((hx - 230) / 5.8) * 5.8; x < hx + 230 && pk < PKN - 2; x += 5.8) { let av = false; for (const a of A) if (Math.abs(a - x) < 17) { av = true; break; } if (av || !inside(x, z) || shoreDist(x, z) < 25 || NY.parkAt(s, x)) continue;
      for (const k of [1, -1]) { const r = hq(x * k, s); if (r > .78) continue; const big = r < .08; car(x, big ? 1.5 : .95, z + 6.5 * k, Math.PI / 2 * k, big ? 2.2 : 1.85, big ? 2.6 : 1.4, big ? 5.6 : 4.5, r); } }
    // the cars in the car parks
    for (const q of carParks.get(s) || []) if (Math.abs(q[0] - hx) < 230) for (const k of [1, -1]) for (let x = q[0] - q[2] / 2 + 1.8; x < q[0] + q[2] / 2 - 1.2; x += 2.7) { const r = hq(x, q[1] * k); if (r < .72) car(x, 1.08, q[1] + k * (q[3] / 2 - 3), k > 0 ? 0 : Math.PI, 1.85, 1.4, 4.5, r); }
    // hydrants, bins, mail boxes, paper boxes, sign posts, kiosks along the kerbs
    for (let x = Math.floor((hx - 170) / 9.5) * 9.5; x < hx + 170 && Math.abs(z - hz) < 200; x += 9.5) { let av = false; for (const a of A) if (Math.abs(a - x) < 16) { av = true; break; } if (av || !inside(x, z) || shoreDist(x, z) < 25 || NY.parkAt(s, x)) continue;
      for (const k of [1, -1]) { const r = hq(x * 1.7 + k, s * 5.1); if (r < .46) { const f = FUR[Math.floor(r / .066)]; pole(x + hq(x, k) * 4, f[1] / 2 + .3, z + 8.75 * k, f[0], f[1], f[2], f[3]); if (f[1] > 2.5 && f[0] < .1) pole(x + hq(x, k) * 4, 2.7, z + 8.75 * k, .45, .6, .04, r < .3 ? gr : FUR[0][3]); } } } }
  for (let i = 0; i < A.length; i++) { const x = A[i]; if (Math.abs(x - hx) > 190) continue; for (let z = Math.floor((hz - 170) / 11) * 11; z < hz + 170; z += 11) { const dz = Math.abs(((z / NY.PITCH) % 1 + 1.5) % 1 - .5) * NY.PITCH; if (dz < 15 || !inside(x, z) || shoreDist(x, z) < 25 || NY.parkAt(NY.streetOf(z), x + 30) || NY.parkAt(NY.streetOf(z), x - 30)) continue;
      for (const k of [1, -1]) { const r = hq(z * 1.3 + k, i * 7.7); if (r < .4) { const f = FUR[Math.floor(r / .058)]; pole(x + 11.8 * k, f[1] / 2 + .3, z, f[2], f[1], f[0], f[3]); } } } }
  // utility poles: a crossarm or two, a transformer on some, the wires hanging between them and dropping to the houses on both sides of the street
  const span = (x0, y0, z0, x1, y1, z1, sag) => { for (let k = 0; k < 6 && wn < WN; k++) { const t0 = k / 6, t1 = (k + 1) / 6, o = wn * 6; WP[o] = lerp(x0, x1, t0); WP[o + 1] = lerp(y0, y1, t0) - sag * 4 * t0 * (1 - t0); WP[o + 2] = lerp(z0, z1, t0); WP[o + 3] = lerp(x0, x1, t1); WP[o + 4] = lerp(y0, y1, t1) - sag * 4 * t1 * (1 - t1); WP[o + 5] = lerp(z0, z1, t1); wn++; } };
  for (let s = Math.floor(NY.streetOf(hz + 270)); s <= Math.ceil(NY.streetOf(hz - 270)); s++) { const zs = NY.zOf(s), z = zs + 8.9; let prev = null, pr = 0;
    for (let i = 0; i < A.length - 1; i++) { if (A[i + 1] < hx - 340 || A[i] > hx + 340 || !wired(s, (A[i] + A[i + 1]) / 2)) { prev = null; continue; } const m = Math.max(2, Math.round((A[i + 1] - A[i] - 38) / 38));
      for (let j = 0; j <= m; j++) { const x = A[i] + 19 + j * (A[i + 1] - A[i] - 38) / m, key = s * 100000 + Math.round(x) + 5000; if (!inside(x, z) || shoreDist(x, z) < 25 || NY.parkAt(s, x) || NY.parkAt(s - .2, x) || polesDown.has(key)) { prev = null; continue; }
        const r = hq(x, s); pole(x, 5.4, z, .34, 10.8, .34, wood); pole(x, 10.1, z, .16, .16, 2.7, wood); if (r > .45) pole(x, 9.1, z, .14, .14, 2, wood); if (r < .32) pole(x, 8.1, z - .62, .72, 1.15, .72, grey); PWR.push({ x, z, key, down: 0 });
        if (prev !== null) { for (const o of [-1.25, -.45, 1.25]) span(prev, 10.25, z + o, x, 10.25, z + o, .75); span(prev, 7.4, z + .12, x, 7.4, z + .12, 1.15); if (r > .45 && pr > .45) for (const o of [-.9, .9]) span(prev, 9.22, z + o, x, 9.22, z + o, .8); }
        for (const sd of [-1, 1]) if (hq(x + sd, s * 3) < .7) { const dx = (hq(x, s * 7 + sd) - .5) * 16, L = lotAt(x + dx, z + (sd < 0 ? -24 : 7)); if (L && L.left === L.total && L.h > 6) span(x, 7.9, z, x + dx, Math.min(L.h - .6, 6.4), sd < 0 ? L.z + L.fd / 2 : L.z - L.fd / 2, .5); }
        prev = x; pr = r; } } }
  wireGeo.setDrawRange(0, wn * 2); wireGeo.attributes.position.needsUpdate = true; G.wires = wn;
  parked.count = pk; parked.instanceMatrix.needsUpdate = true; if (parked.instanceColor) parked.instanceColor.needsUpdate = true;
  // lamps along the parks' paths
  for (let gx = Math.floor((hx - R) / 58) * 58; gx < hx + R; gx += 58) for (let gz = Math.floor((hz - R) / 58) * 58; gz < hz + R; gz += 58) { const x = gx + hq(gx, gz) * 40, z = gz + hq(gz, gx) * 40; if (inside(x, z) && NY.parkAt(NY.streetOf(z), x)) { pole(x, 2.2, z, .22, 4.4, .22, dk); if (l < LN) { LP[l * 3] = x; LP[l * 3 + 1] = 4.6; LP[l * 3 + 2] = z; l++; } } }
  poles.count = n; sigs.count = g; poles.instanceMatrix.needsUpdate = true; if (poles.instanceColor) poles.instanceColor.needsUpdate = true; sigs.instanceMatrix.needsUpdate = true; lampGeo.setDrawRange(0, l); lampGeo.attributes.position.needsUpdate = true; }
function streetTick(dt) { G.kitT -= dt; if (Math.hypot(head.x - G.kitX, head.z - G.kitZ) > 70) { G.kitX = head.x; G.kitZ = head.z; streetKit(head.x, head.z); G.kitT = 0; const rv = 1 - ss(60, 520, shoreDist(head.x, head.z)); if (Math.abs(rv - G.river) > .08) { G.river = rv; air(); } }
  if (G.kitT <= 0) { G.kitT = .5; const ph = Math.floor(G.t / 14); for (let i = 0; i < sigs.count; i++) sigs.setColorAt(i, (SIG[i] + ph) % 2 ? _c.setRGB(.1, 1, .3) : _c.setRGB(1, .12, .08)); if (sigs.instanceColor) sigs.instanceColor.needsUpdate = true;
    let ex = 0, t = 0; const steel = [.5, .52, .55], shed = [.06, .2, .13];
    for (const L of active) { const lay = L.nx * L.nz, topC = (L.ny - 1) * lay; if (ex > EXN - 12) break; if (SPIRE[L.name] && L.occ[topC + ((L.nz - 1) >> 1) * L.nx + ((L.nx - 1) >> 1)] >= 0) put(extras, ex++, L.x, L.h + SPIRE[L.name] / 2, L.z, 3.2, SPIRE[L.name], 3.2, steel, 2);
      // a sidewalk shed over the pavement in front of some
      if (L.face && L.face < 3 && L.i % 8 === 0 && L.h > 12 && L.occ[L.face === 1 ? 0 : lay - 1] >= 0) { const s = L.face === 1 ? -1 : 1, zf = L.z + s * (L.fd / 2 + 1.3); put(extras, ex++, L.x, 3.35, zf, L.fw - .4, 1.1, 2.6, shed, 2); for (const k of [-1, 0, 1]) put(extras, ex++, L.x + k * (L.fw / 2 - .5), 1.55, zf + s * 1.15, .14, 2.5, .14, steel, 2); }
      if (L.form === 1 || L.form === 4 || L.h < 9) continue;
      // on the roof: a stair bulkhead, plant, a chimney on a low house, a water tank on a mid one
      for (let k = 0; k < 3 && ex < EXN; k++) { let c = topC + Math.floor(((L.bulk * (k === 0 ? 3.1 : k === 1 ? 7.3 : 11.7)) % 1) * lay); if (L.mask && !L.mask[c]) c = topC + L.mask.subarray(topC, topC + lay).findIndex(v => v > 0); const id = L.occ[c]; if (id === undefined || id < 0 || (k === 1 && L.bulk < .45)) continue; const small = L.h < 30;
        if (k === 2) { if (small && L.type <= 4) put(extras, ex++, HX[id] + EX[id] * .7, L.h + .9, HZ[id] - EZ[id] * (L.bulk - .5), .9, 1.8, .9, L.col.map(v => v * .7), 2); continue; }
        const w = (k ? 3.2 + L.bulk * 3 : 5 + L.bulk * 4) * (small ? .55 : 1), hgt = (k ? 2 + L.bulk * 2 : 3.5 + L.bulk * 3) * (small ? .7 : 1); put(extras, ex++, HX[id] + (L.bulk - .5) * 2, L.h + hgt / 2, HZ[id] + (.5 - L.bulk) * 2, w, hgt, w * (.7 + L.bulk * .6), k ? [.5, .51, .53] : L.col.map(v => v * .8), 2); }
      if (t < 140 && !L.glass && L.h < 95 && L.h > 17 && (L.i % 3) && L.type !== 9) { const c = topC + (L.i % lay), id = L.occ[c]; if (id >= 0) tanks.setMatrixAt(t++, _m.compose(_p.set(HX[id], L.h + 1.4, HZ[id]), _q.identity(), _s.set(2.1, 3.8, 2.1))); } }
    extras.count = ex; flush(extras); tanks.count = t; tanks.instanceMatrix.needsUpdate = true; } }

// the sky, the light and the weather
const sky = buildSky(scene), WX = { clear: { cloud: .15, rain: 0, snow: 0, mist: 0 }, overcast: { cloud: .8, rain: 0, snow: 0, mist: .05 }, rain: { cloud: .92, rain: 1, snow: 0, mist: .25 }, fog: { cloud: .6, rain: 0, snow: 0, mist: 1 }, snow: { cloud: .88, rain: 0, snow: 1, mist: .3 } }, WXN = Object.keys(WX);
const SK = 80, skyM = new THREE.Matrix4().makeRotationY(NY.GRID).multiply(new THREE.Matrix4().makeScale(1, 1, -1)), sunD = V(), fogC = new THREE.Color(), tc = new THREE.Color();
sky.dome.rotation.y = NY.GRID; sky.dome.scale.set(SK, SK, -SK);
{ const d = new Date(), h = Q.has('hour') ? num('hour', 12) : ((d.getUTCHours() + d.getUTCMinutes() / 60 - 5) % 24 + 24) % 24; G.jd0 = EPH.jdOf(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 5)); G.hour = h; if (Q.has('wx') && WX[Q.get('wx')]) G.wx = Q.get('wx'); }
// the air by the hour, the weather and the place: a haze that deepens to the horizon, more of it when the sun is low; a mist lying on the ground, thicker at dawn and by the rivers
function air() { const wx = WX[G.wx], dawn = Math.max(0, 1 - Math.abs(G.hour - 6.3) / 3.2);
  scene.fog.density = .00021 + .00009 * G.low * G.day + .00006 * dawn + .0003 * wx.cloud + .0007 * wx.rain + .0009 * wx.snow + .0045 * wx.mist * wx.mist;
  AIR.mist[0] = .00022 + .00045 * G.river * (.4 + .6 * dawn) + .0005 * dawn * (1 - wx.rain) + .003 * wx.mist; AIR.mist[1] = 1 / (55 + 80 * wx.mist + 30 * dawn); AIR.mist[2] = 0; AIR.mist[3] = .988; }
// how much of a thing d metres off, seen level from h up, the air takes
const hazeAt = (d, h = 100) => { const k = AIR.mist[1]; return Math.min(AIR.mist[3], 1 - Math.exp(-d * (scene.fog.density + AIR.mist[0] * Math.exp(-h * k)))); };
function setSky() {
  const wx = WX[G.wx], Sk = sky.set(G.jd0 + G.hour / 24, wx, null, .55), day = ss(-5, 10, Sk.e), dim = 1 - .75 * ss(.4, .95, wx.cloud), moon = Sk.moonAlt > 6 && day < .3;
  fogC.copy(Sk.horizon).lerp(tc.setRGB(.55, .58, .62).multiplyScalar(.08 + .92 * day), .3 + .55 * Math.max(wx.cloud, wx.mist)); sky.U.uFogC.value.copy(fogC); scene.fog.color.copy(fogC);
  fogC.lerp(tc.setRGB(.2, .14, .09), .55 * (1 - day)); sky.U.uFogC.value.copy(fogC); scene.fog.color.copy(fogC);
  G.day = day; G.low = 1 - ss(3, 28, Sk.e); air();
  sunD.copy(moon ? Sk.moonDir : Sk.sunDir).applyMatrix4(skyM); sunD.y = Math.max(sunD.y, .14); sunD.normalize(); G.sunD = sunD;
  sun.color.copy(moon ? tc.setRGB(.6, .7, 1) : Sk.sunC); sun.intensity = moon ? .35 * Sk.moonLit : 3.2 * ss(-2, 12, Sk.e) * dim; hemi.color.copy(Sk.mid).lerp(tc.setRGB(1, 1, 1), .4); hemi.groundColor.setRGB(.35, .33, .3); hemi.intensity = .42 + 1.05 * day * (.6 + .4 * dim);
  AIR.sun[0] = sunD.x; AIR.sun[1] = sunD.y; AIR.sun[2] = sunD.z; AIR.sun[3] = .62 + .16 * G.low; const glow = (.09 + .2 * G.low) * day * dim; AIR.sunC[0] = Sk.sunC.r * glow; AIR.sunC[1] = Sk.sunC.g * glow; AIR.sunC[2] = Sk.sunC.b * glow;
  CU.uSunW.value.copy(sunD); CU.uSunC.value.copy(sun.color).multiplyScalar(moon ? 0 : .5 * ss(-1, 8, Sk.e) * dim);
  CU.uNight.value = Math.max(1 - ss(-7, 5, Sk.e), .45 * ss(.75, .95, wx.cloud) * (wx.rain + wx.mist > 0 ? 1 : .5)); CU.uSkyC.value.copy(Sk.mid).lerp(fogC, .5);
  lamps.material.opacity = CU.uNight.value; lamps.material.size = 3.2 / G.view;
  water.material.color.setRGB(.1, .17, .22).lerp(fogC, .35).multiplyScalar(.35 + .65 * day); G.day = day; G.sunE = Sk.e;
  sky.stars.matrix.premultiply(skyM).scale(_s.setScalar(SK));
  rain.visible = wx.rain + wx.snow > 0; rain.material.size = (wx.snow ? 5 : 2.5) / G.view; rain.material.color.set(wx.snow ? 0xffffff : 0xb8c8d8); G.fall = wx.snow ? 9 : 70;
}
setSky();
function weather(dt, cam) { sky.update(dt, 1.5); sky.dome.position.copy(cam); sky.stars.matrix.setPosition(cam); sky.stars.matrixWorldNeedsUpdate = true;
  if (rain.visible) { for (let i = 0; i < RN; i++) { const o = i * 3; RO[o + 1] -= G.fall * dt / 320; if (RO[o + 1] < 0) RO[o + 1] += 1; RP[o] = cam.x + (((RO[o] * 520 - cam.x) % 520 + 520) % 520) - 260; RP[o + 1] = RO[o + 1] * 320 - 40; RP[o + 2] = cam.z + (((RO[o + 2] * 520 - cam.z) % 520 + 520) % 520) - 260; } rainGeo.attributes.position.needsUpdate = true; }
  const tx = Math.round(head.x / 16) * 16, tz = Math.round(head.z / 16) * 16; sun.target.position.set(tx, 0, tz); sun.position.set(tx + sunD.x * 1500, sunD.y * 1500, tz + sunD.z * 1500); sun.target.updateMatrixWorld(); }
const setHour = (h) => { G.hour = ((h % 24) + 24) % 24; setSky(); }, setWx = (w) => { if (WX[w]) { G.wx = w; setSky(); } };

const hands = [0, 1].map(i => {
  const g = renderer.xr.getController(i), fist = new THREE.Mesh(new THREE.SphereGeometry(.095, 14, 10), new THREE.MeshLambertMaterial({ color: 0xd9a57a })); fist.scale.set(1, .85, 1.2); g.add(fist); rig.add(g);
  const h = { g, p: V(), last: V(), v: V(), has: false, src: null, held: null, prev: [] };
  g.addEventListener('connected', e => { h.src = e.data; }); g.addEventListener('disconnected', () => { h.src = null; h.has = false; drop(h); });
  g.addEventListener('squeezestart', () => grab(h)); g.addEventListener('squeezeend', () => drop(h));
  return h;
});
function grab(h) {
  let best = null, bd = 1e9; for (const d of G.debris) { if (d.held || d.dying) continue; const q = Math.hypot(d.x - h.p.x, d.y - h.p.y, d.z - h.p.z) - d.r; if (q < 8 && q < bd) { bd = q; best = d; } }
  if (!best) { let id = -1; for (const [ax, ay, az] of [[0, 0, 0], [0, -4, 0], [5, 0, 0], [-5, 0, 0], [0, 0, 5], [0, 0, -5], [0, 4, 0]]) { id = staticAt(h.p.x + ax, h.p.y + ay, h.p.z + az); if (id >= 0) break; } if (id >= 0) best = breakBlock(id, 0, 0, 0); }
  if (best) { best.held = h; best.asleep = false; h.held = best; buzz(h, .5, 40); }
}
function drop(h) { const d = h.held; if (!d) return; h.held = null; d.held = null; d.thrown = true; d.rest = 0; d.hits = 0; d.vx = h.v.x * 1.6; d.vy = h.v.y * 1.6; d.vz = h.v.z * 1.6; }
const buzz = (h, a, ms) => { try { const hp = h.src && h.src.gamepad && h.src.gamepad.hapticActuators && h.src.gamepad.hapticActuators[0]; if (hp) hp.pulse(a, ms); } catch (e) {} };

const pc = document.createElement('canvas'); pc.width = 384; pc.height = 192; const pg = pc.getContext('2d'), ptex = new THREE.CanvasTexture(pc); ptex.colorSpace = THREE.SRGBColorSpace;
const panel = new THREE.Mesh(new THREE.PlaneGeometry(.22, .11), new THREE.MeshBasicMaterial({ map: ptex, transparent: true, fog: false, toneMapped: false })); panel.position.set(0, .1, -.02); panel.rotation.x = -.9; panel.visible = false; hands[0].g.add(panel);
const hud = document.getElementById('hud'); let hudT = 0;
function where() { const n = Math.round(NY.streetOf(head.z)), av = NY.aveName(head.x), wet = !inside(head.x, head.z), pk = NY.parkAt(n, head.x), hd = wet ? (head.x < -1500 ? 'HUDSON RIVER' : head.z > 3500 ? 'NEW YORK HARBOR' : 'EAST RIVER') : pk ? pk[0] : NY.hood(n, head.x)[0];
  let near = ''; for (const L of active) if (L.name && Math.hypot(L.x - head.x, L.z - head.z) < 170) near = L.name; return [wet ? '' : n >= 1 && n <= 220 ? (head.x < 0 ? 'W ' : 'E ') + n + ' ST' + (av ? ' & ' + av : '') : av, near || hd]; }
function board() {
  const [st, hd] = where(), hh = Math.floor(G.hour), mm = String(Math.floor((G.hour % 1) * 60)).padStart(2, '0'), l3 = hh + ':' + mm + '  ' + G.wx.toUpperCase() + '  ' + G.fps.toFixed(0) + ' FPS', l4 = G.down + ' BLOCKS DOWN';
  if (renderer.xr.isPresenting) { pg.clearRect(0, 0, 384, 192); pg.fillStyle = 'rgba(12,14,20,.84)'; pg.fillRect(0, 0, 384, 192); pg.fillStyle = '#ffd27a'; pg.font = 'bold 30px monospace'; pg.fillText(hd, 12, 42, 360); pg.fillStyle = '#e8e4d8'; pg.font = '25px monospace'; pg.fillText(st, 12, 82, 360); pg.fillText(l3, 12, 126, 360); pg.fillText(l4, 12, 168, 360); ptex.needsUpdate = true; }
  else if (hud) hud.textContent = hd + (st ? '   ' + st : '') + '   ' + l3 + '   ' + l4;
}

const _f = V(), _a = V(), _b = V(), keys = new Set(); let look = null, yawK = false, pitch = 0;
const headReal = () => renderer.xr.isPresenting ? renderer.xr.getCamera().position : camera.position, headQuat = () => renderer.xr.isPresenting ? renderer.xr.getCamera().quaternion : camera.quaternion;
function turn(a) { rig.updateMatrixWorld(true); _a.copy(headReal()).applyMatrix4(rig.matrixWorld); rig.rotation.y += a; rig.updateMatrixWorld(true); _b.copy(headReal()).applyMatrix4(rig.matrixWorld); rig.position.x += _a.x - _b.x; rig.position.z += _a.z - _b.z; }
function goTo(name) { const s = NY.STARTS[name] || NY.STARTS.midtown; rig.rotation.y = s[2]; rig.position.set(s[1], 0, NY.zOf(s[0])); rig.updateMatrixWorld(true); head.copy(headReal()).applyMatrix4(rig.matrixWorld); headLast.copy(head); G.t = 0; G.farT = 0; manage(0, true); }
function input(dt) {
  let mx = 0, mz = 0, tx = 0, fast = keys.has('ShiftLeft') || keys.has('ShiftRight');
  if (keys.has('KeyW')) mz -= 1; if (keys.has('KeyS')) mz += 1; if (keys.has('KeyA')) mx -= 1; if (keys.has('KeyD')) mx += 1;
  for (const h of hands) { const gp = h.src && h.src.gamepad; if (!gp || gp.axes.length < 4) continue; const left = h.src.handedness === 'left', b = i => !!(gp.buttons[i] && gp.buttons[i].pressed); if (left) { mx += gp.axes[2]; mz += gp.axes[3]; if (b(0)) fast = true; } else tx += gp.axes[2];
    if (b(5) && !h.prev[5]) reset(); if (b(4) && !h.prev[4]) { if (left) setWx(WXN[(WXN.indexOf(G.wx) + 1) % WXN.length]); else setHour(G.hour + 2); } h.prev[5] = b(5); h.prev[4] = b(4); }
  if (Math.abs(tx) > .7) { if (!yawK) { turn(-Math.sign(tx) * Math.PI / 6); yawK = true; } } else if (Math.abs(tx) < .3) yawK = false;
  if (Math.hypot(mx, mz) > .2) { _f.set(mx, 0, mz).applyQuaternion(headQuat()); _f.y = 0; if (_f.lengthSq() > 1e-4) { _f.normalize().applyAxisAngle(UP, rig.rotation.y).multiplyScalar(Math.min(1, Math.hypot(mx, mz)) * (fast ? 250 : 42) * dt); rig.position.add(_f); } }
  rig.position.x = clamp(rig.position.x, -6500, 6000); rig.position.z = clamp(rig.position.z, -15500, 8000); if (!LOOK.fly) rig.position.y += ((inside(head.x, head.z) ? 0 : -12) - rig.position.y) * Math.min(1, dt * 3);
  rig.updateMatrixWorld(true);
  head.copy(headReal()).applyMatrix4(rig.matrixWorld); headV.copy(head).sub(headLast).divideScalar(dt); headLast.copy(head);
  for (const h of hands) {
    if (!h.g.visible || !renderer.xr.isPresenting) { h.has = false; continue; }
    h.p.setFromMatrixPosition(h.g.matrixWorld); if (h.has) h.v.copy(h.p).sub(h.last).divideScalar(dt); else h.v.set(0, 0, 0); h.last.copy(h.p); h.has = true;
    if (h.held) { const d = h.held; d.x = h.p.x; d.y = h.p.y; d.z = h.p.z; d.vx = h.v.x; d.vy = h.v.y; d.vz = h.v.z; putDeb(d); continue; }
    const sp = h.v.length(); if (sp > HIT && sp < 900) { const n = strike(h.p.x, h.p.y, h.p.z, R_HAND, h.v.x, h.v.y, h.v.z); if (n) buzz(h, Math.min(1, .35 + n * .12), 70); }
  }
  const ls = Math.hypot(headV.x, headV.z);
  if (G.t > .5 && ls > 4 && ls < 400) { const top = (head.y - rig.position.y) * .5; for (let y = 3; y < top; y += 6) strike(head.x, y, head.z, R_LEG, headV.x * 1.3, 4, headV.z * 1.3); }
}
function step(dt) { G.t += dt; G.clock += dt; input(dt); manage(dt); physics(dt); traffic(dt); streetTick(dt); life.update(dt); }
function reset() { for (const d of G.debris) { if (d.held) d.held.held = null; release(d.id); } G.debris.length = 0; for (const L of [...active]) deactivate(L); for (const L of lots) if (L.left < L.total || L.gone) { L.left = L.total; L.gone = null; L.top = L.h; } G.down = 0; G.farT = 0; polesDown.clear(); G.polesDown = 0; G.kitX = 1e9; manage(0, true); }
function punch(nx = 0, ny = 0) { rig.updateMatrixWorld(true); camera.updateMatrixWorld(true); camera.getWorldPosition(_a); _b.set(nx, ny, .5).unproject(camera).sub(_a).normalize(); let n = 0, after = 0; for (let t = 10; t < 700; t += 5) { const y = _a.y + _b.y * t, k = strike(_a.x + _b.x * t, Math.max(2, y), _a.z + _b.z * t, R_HAND, _b.x * 70, _b.y * 70, _b.z * 70, true); n += k; if (n && ++after > 2) break; if (y < 0) break; } return n; }

function view(k) { G.view = k; camera.near = 2 / k; camera.far = 42000 / k; camera.updateProjectionMatrix(); dust.material.size = 16 / k; setSky(); }
function resize() { if (renderer.xr.isPresenting) return; const w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
window.addEventListener('resize', resize); resize();
window.addEventListener('keydown', e => { keys.add(e.code); audio(); if (e.code === 'KeyR') reset(); if (e.code === 'KeyQ') turn(Math.PI / 12); if (e.code === 'KeyE') turn(-Math.PI / 12); if (e.code === 'KeyT') setHour(G.hour + 2); if (e.code === 'KeyV') setWx(WXN[(WXN.indexOf(G.wx) + 1) % WXN.length]); const k = Object.keys(NY.STARTS)[+e.key - 1]; if (k) goTo(k); });
window.addEventListener('keyup', e => keys.delete(e.code)); window.addEventListener('blur', () => keys.clear());
canvas.addEventListener('pointerdown', e => { audio(); look = { x: e.clientX, y: e.clientY, moved: 0 }; });
window.addEventListener('pointermove', e => { if (!look) return; const dx = e.clientX - look.x, dy = e.clientY - look.y; look.x = e.clientX; look.y = e.clientY; look.moved += Math.abs(dx) + Math.abs(dy); turn(-dx * .004); pitch = clamp(pitch - dy * .004, -1.4, 1.2); camera.rotation.set(pitch, 0, 0); });
window.addEventListener('pointerup', () => { if (look && look.moved < 6) punch(look.x / window.innerWidth * 2 - 1, 1 - look.y / window.innerHeight * 2); look = null; });
life = buildLife({ scene, NY, head, headV, G, inside, shoreDist, trees: TR, rnd, LOOK, month: MONTH, spawn, puff });
pitch = -.25; camera.rotation.set(pitch, 0, 0); goTo(Q.get('at') || 'midtown');

const btn = document.getElementById('vr');
if (navigator.xr && navigator.xr.isSessionSupported) navigator.xr.isSessionSupported('immersive-vr').then(ok => { if (ok) btn.hidden = false; }, () => {});
btn.addEventListener('click', () => { audio(); navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] }).then(s => { renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(1); s.addEventListener('end', () => { panel.visible = false; document.body.classList.remove('in'); view(1); setTimeout(resize, 0); }); return renderer.xr.setSession(s).then(() => { panel.visible = true; document.body.classList.add('in'); view(S); G.t = 0; }); }).catch(e => console.warn('headset session', e)); });

// when the headset runs late: the shadows go, then the far city comes nearer, then fewer buildings are made of blocks
function govern(raw) { if (!renderer.xr.isPresenting || Q.has('hold')) return; G.slow = G.fps && G.fps < 62 ? G.slow + raw : Math.max(0, G.slow - raw * .5); if (G.slow < 4 || LOOK.step > 2) return; G.slow = 0; LOOK.step++;
  if (LOOK.step === 1) { renderer.shadowMap.enabled = false; sun.castShadow = false; scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); }); } else if (LOOK.step === 2) { LOOK.far = 900; G.farT = 0; } else LOOK.near = 150; }
let last = 0, acc = 0, fr = 0, tick = 0; const camW = V();
renderer.setAnimationLoop(now => {
  const raw = (now - last) / 1000; last = now; const dt = clamp(raw, .001, .05), t0 = performance.now();
  step(dt); camW.copy(head); weather(dt, camW); CU.uT.value = G.clock; beacons.material.opacity = CU.uNight.value * (.55 + .45 * Math.sin(G.clock * 3)); beacons.material.size = 7 / G.view;
  if (moved) { near.count = hi + 1; near.instanceMatrix.needsUpdate = true; near.geometry.attributes.aHome.needsUpdate = true; near.geometry.attributes.aKind.needsUpdate = true; near.geometry.attributes.aLot.needsUpdate = true; near.instanceColor.needsUpdate = true; moved = false; }
  dustGeo.attributes.position.needsUpdate = true; G.cost += (performance.now() - t0 - G.cost) * .05;
  if (renderer.shadowMap.enabled && (tick++ % 2 === 0)) renderer.shadowMap.needsUpdate = true;
  renderer.info.reset(); renderer.render(scene, camera);
  acc += raw; fr++; if (acc > .5) { G.fps = fr / acc; acc = 0; fr = 0; govern(.5); } hudT -= raw; if (hudT <= 0) { hudT = .5; board(); }
});
window.__giant = { G, CU, TEX, PWR, hazeAt, lotAt, POOL, life, MONTH, TR, spawn, lots, active, rig, head, renderer, hands, S, LOOK, TOTAL, NY, inside, strike, punch, reset, turn, goTo, setHour, setWx, staticAt, where, lotOf: (name) => lots.find(L => L.name === name),
  simulate(s) { for (let i = 0, n = Math.round(s * 60); i < n; i++) { G.t += 1 / 60; manage(1 / 60); physics(1 / 60); } },
  stats() { let awake = 0, blocks = 0; for (const d of G.debris) if (!d.asleep && !d.dying) awake++; for (const L of active) blocks += L.left; return { lots: lots.length, total: TOTAL, active: active.size, blocks, used, far: far.count + farN.count, mass: mass.count, wires: G.wires, poles: PWR.length, loose: G.debris.length, awake, down: G.down, fps: G.fps, cost: G.cost, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; } };
// the army (army.js) is built once life is and stepped with it; a page stepped by hand (simulate) steps the streets and the war too
const army = buildArmy({ scene, rig, camera, renderer, NY, head, headV, G, Q, S, inside, shoreDist, LOOK, spawn, puff, staticAt, strike, hands, life, reset });
{ const sim = window.__giant.simulate; Object.assign(window.__giant, { army, simulate(s) { for (let i = 0, n = Math.round(s * 60); i < n; i++) { sim(1 / 60); life.react(1 / 60); army.update(1 / 60); } } }); }
