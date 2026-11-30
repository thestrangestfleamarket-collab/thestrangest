// GIANT: a giant in Manhattan, for a Quest 3 or a screen. The island at its real size (nyc.js); buildings near you are made of blocks that a fist, a leg or a thrown block knocks out, and what they held up falls; farther ones are one shape each; THE MARKET's sky, sun, moon and haze over it by New York's clock
import * as THREE from 'three';
import * as EPH from '../sushi/ephem.js';
import { AIR, installAir } from '../sushi/air.js';
import { buildSky } from '../sushi/sky.js';
import * as NY from './nyc.js';
import { buildLife } from './life.js';
import { buildArmy } from './army.js';

const Q = new URLSearchParams(location.search), num = (k, d) => Q.has(k) ? +Q.get(k) : d;
const S = num('tall', 60), GRAV = 20, R_HAND = 6.5, R_LEG = 6, HIT = 6, CAP = num('cap', 600), DN = 300, POOL = num('pool', 7000), FARCAP = 3600, CELL = 120;
const LOOK = { near: num('near', 200), far: num('far', 2200), shadow: !Q.has('noshadow'), step: 0 };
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
const CU = { uNight: { value: 0 }, uSkyC: { value: new THREE.Color(0x9ec4e8) }, uSunW: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color(0) }, uT: { value: 0 } };
const NOISE = 'float cwH(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\nfloat cwN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(cwH(i), cwH(i + vec2(1.0, 0.0)), f.x), mix(cwH(i + vec2(0.0, 1.0)), cwH(i + vec2(1.0, 1.0)), f.x), f.y); }\nfloat cwB(vec2 f, vec2 a, vec2 b){ return step(a.x, f.x) * step(f.x, b.x) * step(a.y, f.y) * step(f.y, b.y); }';
// the roadway: worn asphalt, lane lines down the streets and avenues, crossings at every corner
const roadMat = () => { const m = new THREE.MeshLambertMaterial({ color: 0xffffff }); m.onBeforeCompile = sh => { sh.uniforms.uAve = { value: NY.AVES }; sh.uniforms.uNight = CU.uNight;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uNight; uniform float uAve[' + NY.AVES.length + '];\n' + NOISE).replace('#include <color_fragment>', `#include <color_fragment>
  { vec3 c = vec3(0.105, 0.108, 0.115) * (0.8 + 0.4 * cwN(vW.xz * 0.3)) * (0.9 + 0.2 * cwN(vW.xz * 2.1)); float dz = abs(fract(vW.z / ${NY.PITCH.toFixed(1)} + 0.5) - 0.5) * ${NY.PITCH.toFixed(1)}, da = 1e5; for (int i = 0; i < ${NY.AVES.length}; i++) da = min(da, abs(vW.x - uAve[i]));
    float lf = clamp(1.0 - (fwidth(vW.x) + fwidth(vW.z)) * 0.8, 0.0, 1.0), on = step(da, 11.0) + step(dz, 8.0);
    float st = step(dz, 0.13) * step(0.45, fract(vW.x / 7.0)) * step(15.0, da), al = (step(abs(da - 3.6), 0.13) + step(abs(da - 7.2), 0.13)) * step(0.45, fract(vW.z / 7.0)) * step(12.0, dz);
    float cw = step(da, 10.6) * step(8.5, dz) * step(dz, 11.3) * step(0.5, fract(vW.x / 1.3)) + step(11.6, da) * step(da, 14.4) * step(dz, 7.6) * step(0.5, fract(vW.z / 1.3));
    c *= 1.0 - 0.25 * lf * min(on, 1.0) * step(0.62, cwN(vec2(vW.x * 0.9, vW.z * 0.07) + cwN(vW.xz * 0.05) * 3.0)); c *= 0.86 + 0.28 * step(0.5, cwH(floor(vW.xz / vec2(9.0, 31.0)))) * lf; { vec2 mh = fract(vW.xz / 23.0) - 0.5; c = mix(c, vec3(0.05), lf * step(length(mh) * 23.0, 0.5) * step(0.4, cwH(floor(vW.xz / 23.0)))); }
    c = mix(c, vec3(0.34, 0.1, 0.08), 0.55 * lf * step(abs(da - 9.0), 1.7) * step(12.0, dz) * step(0.5, cwH(vec2(floor(vW.x / 400.0), 7.0))));
    diffuseColor.rgb = mix(c, vec3(0.74, 0.73, 0.68), min(1.0, st + al + cw) * lf * 0.85 * min(on, 1.0)); }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.7, 0.4) * 0.9 * uNight;'); }; return m; };
// the blocks' own ground: paving with its joints and kerb; a park's turf, worn paths and rock; water
const slabMat = () => { const m = new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.onBeforeCompile = sh => { sh.uniforms.uNight = CU.uNight;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec2 vSu, vSs;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSu = uv;\n#ifdef USE_INSTANCING\nvSs = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[2].xyz)); vW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#endif');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec2 vSu, vSs; uniform float uNight; float cwPk = 0.0;\n' + NOISE).replace('#include <color_fragment>', `#include <color_fragment>
  { vec3 b = diffuseColor.rgb; float park = step(b.r * 1.15, b.g), wet = step(b.g * 1.1, b.b), lf = clamp(1.0 - fwidth(vW.x) * 0.9, 0.0, 1.0); vec2 e2 = min(vSu, 1.0 - vSu) * vSs; float e = min(e2.x, e2.y);
    vec3 pv = b * (0.9 + 0.2 * cwN(vW.xz * 0.7)); pv *= 1.0 - 0.14 * lf * max(step(0.93, fract(vW.x / 1.6)), step(0.93, fract(vW.z / 1.6))); pv = mix(pv, b * 1.2, step(e, 0.45)); pv *= 1.0 - 0.3 * lf * step(0.9, cwN(vW.xz * 0.9)); pv *= mix(1.0, 0.62, smoothstep(1.6, 3.3, e)); pv = mix(pv, vec3(0.16, 0.13, 0.1), lf * step(abs(e - 1.2), 0.5) * step(0.62, cwH(floor(vW.xz / 7.5))) * cwB(fract(vW.xz / 7.5), vec2(0.4), vec2(0.6)));
    float g1 = cwN(vW.xz * 0.045), g2 = cwN(vW.xz * 0.55), pth = min(abs(cwN(vW.xz * 0.011 + 5.0) - 0.5), abs(cwN(vW.xz * 0.017 + 31.0) - 0.5));
    vec3 pk = b * (0.7 + 0.6 * g1) * (0.88 + 0.24 * g2); pk = mix(pk, pk * vec3(0.8, 0.86, 0.7), smoothstep(0.55, 0.7, cwN(vW.xz * 0.021 + 77.0)));
    pk = mix(pk, vec3(0.45, 0.41, 0.33) * (0.9 + 0.2 * g2), 1.0 - smoothstep(0.004, 0.009, pth)); pk = mix(pk, vec3(0.34, 0.34, 0.33) * (0.75 + 0.5 * g2), smoothstep(0.83, 0.87, cwN(vW.xz * 0.028 + 9.0)));
    diffuseColor.rgb = mix(mix(pv, pk, park), b * (0.85 + 0.3 * cwN(vW.xz * 0.15)), wet); cwPk = max(park, wet); }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.7, 0.4) * mix(0.75, 0.12, cwPk) * uNight;'); }; return m; };
const flat = (geo, col, y, o = {}) => { const m = new THREE.Mesh(geo, o.road ? roadMat() : new THREE.MeshLambertMaterial({ color: col })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
const water = flat(new THREE.PlaneGeometry(60000, 60000), 0x2a4254, -3);
{ const s = new THREE.Shape(); SH.forEach((p, i) => i ? s.lineTo(p[0], -p[1]) : s.moveTo(p[0], -p[1])); flat(new THREE.ShapeGeometry(s), 0x3a3b3e, 0, { road: 1 });
  const o = new THREE.Shape(); o.moveTo(-16000, -14000); o.lineTo(16000, -14000); o.lineTo(16000, 22000); o.lineTo(-16000, 22000); const h = new THREE.Path(); OUT.forEach((p, i) => i ? h.lineTo(p[0], -p[1]) : h.moveTo(p[0], -p[1])); o.holes.push(h); flat(new THREE.ShapeGeometry(o), 0x55584e, -.5); }

// the buildings' surface: floors and windows worked out from where a point is on its building, the same on a block and on a far shape; lit at night
// kinds: 0 masonry, 1 glass, 2 plain (no windows), 3 glass hung with lit signs
const cityMat = () => { const m = new THREE.MeshLambertMaterial(); m.onBeforeCompile = sh => { Object.assign(sh.uniforms, CU);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aHome; attribute float aKind; attribute vec4 aLot; varying vec3 vBP; varying vec3 vBN; varying float vKind; varying vec4 vLot;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvBP = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)) + aHome; vBN = normal; vKind = aKind; vLot = aLot;\n#endif');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBP; varying vec3 vBN; varying float vKind; varying vec4 vLot; uniform float uNight, uT; uniform vec3 uSkyC, uSunW, uSunC; float cwLit = 0.0, cwWin = 0.0; vec3 cwGlow = vec3(0.0);\n' + NOISE)
    .replace('#include <color_fragment>', `#include <color_fragment>
  { float kind = floor(vKind + 0.001), roofY = fract(vKind) * 1000.0, top = step(0.5, abs(vBN.y)), plain = step(1.5, kind) * step(kind, 2.5), signs = step(2.5, kind), gl = min(kind, 1.0) * (1.0 - plain), a = abs(vBN.x) > 0.5 ? vBP.z : vBP.x, side = (1.0 - top) * (1.0 - plain);
    vec2 bk = floor(vLot.xy * 0.37); float b1 = cwH(bk), b2 = cwH(bk + 17.0), b3 = cwH(bk + 41.0);
    vec2 cell = vec2(a / mix(mix(2.6, 4.2, b1), mix(1.3, 2.3, b1), gl), vBP.y / mix(mix(3.1, 4.2, b2), mix(3.6, 4.3, b2), gl)), f = fract(cell), id = floor(cell) + bk; float fw = max(fwidth(cell.x), fwidth(cell.y)), fade = clamp(1.0 - (fw - 0.3) * 2.2, 0.0, 1.0), h = cwH(id);
    vec3 base = diffuseColor.rgb, wall = base;
    float bf = clamp(1.0 - (fwidth(vBP.y / 0.45) - 0.25) * 3.0, 0.0, 1.0) * (1.0 - gl), row = floor(vBP.y / 0.45);
    wall *= 1.0 - 0.16 * bf * max(step(0.86, fract(vBP.y / 0.45)), step(0.93, fract(a / 0.95 + row * 0.5))); wall *= 1.0 + 0.06 * (cwH(vec2(floor(a / 0.95 + row * 0.5), row)) - 0.5) * bf;
    wall = mix(wall, base * 1.13, (1.0 - gl) * fade * step(0.91, f.y) * 0.6); wall = mix(wall, base * 1.12, (1.0 - gl) * step(0.5, b2) * fade * (step(f.x, 0.07) + step(0.93, f.x)) * 0.7);
    // the cornice: a deep band with its shadow under it
    wall = mix(wall, base * 1.25, (1.0 - gl) * step(roofY - 1.3, vBP.y) * 0.85); wall *= 1.0 - 0.38 * (1.0 - gl) * step(roofY - 2.3, vBP.y) * step(vBP.y, roofY - 1.3);
    // soot and rain streaks; darker toward the street
    wall *= mix(0.68, 1.0, smoothstep(0.0, 16.0, vBP.y)) * (0.9 + 0.2 * cwN(vBP.xz * 0.05 + vBP.y * 0.03)) * (1.0 - 0.16 * cwN(vec2(a * 0.7, vBP.y * 0.045)) * (1.0 - gl));
    float wv = mix(0.19, 0.31, b3), wt = mix(0.72, 0.86, b1), sp = mix(0.1, 0.34, b3);
    float winM = cwB(f, vec2(0.5 - wv, 0.22), vec2(0.5 + wv, wt)), winG = step(0.05, f.x) * step(sp, f.y), win = mix(winM, winG, gl);
    float trim = (1.0 - gl) * (cwB(f, vec2(0.46 - wv, 0.16), vec2(0.54 + wv, 0.22)) + cwB(f, vec2(0.46 - wv, wt), vec2(0.54 + wv, wt + 0.06)));
    float deep = (1.0 - gl) * winM * max(step(wt - 0.14, f.y), step(f.x, 0.57 - wv)), w = mix(mix(0.24, 0.8, gl) * (1.0 - sp * gl), win, fade) * side * step(4.4, vBP.y);
    vec3 tint = mix(vec3(1.0), b3 > 0.8 ? vec3(1.12, 0.92, 0.72) : vec3(0.8, 0.98, 0.9), gl * b1 * 0.7);
    // glass: the sky in it, brighter up the tower, clouds drifting across, each pane a little off true
    float refl = mix(0.18, mix(0.3, 0.72, smoothstep(0.0, 160.0, vBP.y)), gl) * (0.8 + 0.4 * cwN(vec2(a * 0.02 + uT * 0.01, vBP.y * 0.015)));
    vec3 pane = mix(vec3(0.06, 0.09, 0.13), uSkyC, refl) * tint * (0.94 + 0.12 * h) * (1.0 - 0.55 * deep * fade);
    pane = mix(pane, vec3(0.75, 0.72, 0.64) * (0.5 + 0.5 * base), (1.0 - gl) * step(0.72, h) * step(f.y, mix(wt, 0.22, 0.45)) * fade * 0.8);
    pane = mix(pane, base * 0.9, (1.0 - gl) * step(h, 0.07) * step(f.y, 0.42) * fade);
    wall = mix(wall, base * 1.25, trim * fade * side * step(4.4, vBP.y)); wall = mix(wall, base * 0.5, gl * (1.0 - winG) * fade * 0.75);
    // a fire escape down the front of a low brick house
    float fe = (1.0 - gl) * side * step(roofY, 34.0) * step(0.4, b3) * step(4.4, vBP.y) * step(vBP.y, roofY - 2.5) * step(abs(mod(floor(cell.x), 5.0) - 2.0), 0.5) * fade;
    wall = mix(wall, vec3(0.045), fe * max(step(f.y, 0.1), max(step(abs(f.x - f.y * 0.8 - 0.1), 0.05), step(abs(f.y - 0.36), 0.025) + step(f.x, 0.05) + step(0.95, f.x))) * 0.9); pane *= 1.0 - 0.35 * fe;
    float bay = a / 5.2, shop = side * step(vBP.y, 4.4), sg = shop * cwB(vec2(fract(bay), vBP.y), vec2(0.08, 0.5), vec2(0.92, 3.1)), aw = shop * step(3.1, vBP.y) * step(vBP.y, 3.8) * step(0.45, cwH(vec2(floor(bay), 3.0) + bk));
    vec3 awc = 0.25 + 0.6 * vec3(cwH(vec2(floor(bay), 1.0) + bk), cwH(vec2(floor(bay), 2.0)) * 0.6, cwH(vec2(floor(bay), 5.0)) * 0.5);
    wall = mix(wall * mix(1.0, 0.66, shop), awc, aw); float sgl = sg * clamp(1.0 - (fwidth(bay) - 0.3) * 2.0, 0.0, 1.0);
    vec3 col = mix(wall, pane, w); col = mix(col, vec3(0.08, 0.1, 0.12), sgl);
    { float nb = mix(4.0, 6.0, b1), nf = mix(3.0, 6.0, b3), mf = clamp(1.0 - (fw / nb - 0.3) * 2.2, 0.0, 1.0), pier = step(0.86, fract(cell.x / nb + 0.07)), band = step(0.84, fract(cell.y / nf + b2));
      col *= 1.0 + side * step(4.4, vBP.y) * mf * (mix(0.13, -0.24, gl) * pier + mix(0.11, -0.3, gl) * band * step(0.3, b2)) ; col *= 1.0 + side * 0.1 * (cwH(floor(cell / vec2(nb, nf)) + bk) - 0.5) * mf; col *= 1.0 + side * 0.07 * (cwN(vec2(a * 0.11, vBP.y * 0.09) + bk) - 0.5); }
    // lit signs hung on the lower fronts (Times Square): big panels, each its own colour, changing
    vec2 sc = vec2(a / 11.0, vBP.y / 7.0), sf = fract(sc), si = floor(sc) + bk; float sh2 = cwH(si), sgn = signs * side * step(5.0, vBP.y) * step(vBP.y, 46.0) * step(0.42, sh2) * cwB(sf, vec2(0.06), vec2(0.94));
    vec3 sgc = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + sh2 * 3.0 + floor(uT * (0.15 + sh2 * 0.3) + sh2 * 9.0) * 0.37)); sgc *= 0.55 + 0.45 * cwN(sf * vec2(5.0, 3.0) + floor(uT * 0.6 + sh2 * 5.0));
    col = mix(col, sgc, sgn * 0.9); cwGlow = sgc * sgn * (0.35 + 0.9 * uNight); cwGlow += wall * vec3(1.0, 0.7, 0.4) * 0.5 * uNight * side * smoothstep(20.0, 2.0, vBP.y) * (1.0 - w);
    // the roof: its own covering, a parapet, plant and skylights
    vec2 lp = abs(vBP.xz - vLot.xy), rf = fract(vBP.xz / 3.6); float edge = min(vLot.z * 0.5 - lp.x, vLot.w * 0.5 - lp.y), rh = cwH(floor(vBP.xz / 3.6) + bk), rfd = clamp(1.0 - (fwidth(vBP.x / 3.6) - 0.3) * 2.0, 0.0, 1.0);
    vec3 cover = b2 > 0.72 ? vec3(0.5, 0.51, 0.52) : b3 > 0.93 ? vec3(0.2, 0.33, 0.17) : b1 > 0.6 ? vec3(0.3, 0.27, 0.23) : vec3(0.12, 0.12, 0.13);
    vec3 roofC = cover * (0.75 + 0.5 * cwN(vBP.xz * 0.35)) * (0.9 + 0.2 * cwN(vBP.xz * 2.3)); roofC *= 1.0 - 0.2 * rfd * step(0.94, fract(vBP.x / 7.2 + b1));
    roofC = mix(roofC, vec3(0.58, 0.59, 0.61) * (0.8 + 0.4 * rh), rfd * step(0.9 - 0.05 * gl, rh) * cwB(rf, vec2(0.18), vec2(0.82))); roofC = mix(roofC, vec3(0.3, 0.42, 0.5), rfd * step(rh, 0.035) * cwB(rf, vec2(0.25), vec2(0.75)));
    roofC = mix(roofC, vec3(0.34, 0.35, 0.37), gl * step(lp.x, vLot.z * 0.3) * step(lp.y, vLot.w * 0.3) * 0.8); roofC = mix(roofC, mix(base, vec3(0.5), 0.4) * 0.95, step(edge, 0.8)); roofC *= mix(0.6, 1.0, smoothstep(0.8, 2.2, edge) + step(edge, 0.8));
    col = mix(col, roofC, top * (1.0 - plain)); col *= mix(1.0, 0.5, uNight * (1.0 - plain * 0.5)); diffuseColor.rgb = mix(col, base * mix(1.0, 0.6, uNight), plain);
    // lit windows: each its own near to, whole floors and blocks of floors from far off
    float far2 = step(0.72, cwH(floor(cell / vec2(2.0, 1.0)) + bk + 3.0)) * (0.35 + 0.65 * cwH(floor(cell / vec2(7.0, 2.0)) + bk)) * mix(0.25, 1.0, step(0.35, cwH(vec2(floor(cell.y / 3.0), 5.0) + bk)));
    cwWin = w + sgl * 0.6; cwLit = (w * mix(far2 * 0.42, step(0.66, h) * (0.5 + 0.5 * fract(h * 7.3)), fade) + sgl * 0.9) * uNight; cwLit *= mix(1.0, (0.4 + 0.6 * smoothstep(0.3, 0.85, f.y)) * (0.7 + 0.6 * cwH(id + floor(f * vec2(2.0, 1.0)) * 3.0)) * (1.0 - 0.5 * step(0.8, cwH(id + 9.0)) * step(f.y, 0.6)), fade * (1.0 - sgl)); }`)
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
const boxMesh = (cap, shadow) => { const g = new THREE.BoxGeometry(1, 1, 1); g.setAttribute('aHome', new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3)); g.setAttribute('aKind', new THREE.InstancedBufferAttribute(new Float32Array(cap), 1)); g.setAttribute('aLot', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4));
  const m = new THREE.InstancedMesh(g, cityMat(), cap); m.frustumCulled = false; m.castShadow = m.receiveShadow = shadow; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); m.count = 0; scene.add(m); return m; };
const _m = new THREE.Matrix4(), _p = V(), _s = V(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color();
const put = (mesh, i, x, y, z, sx, sy, sz, col, kind, yaw = 0, hy = y, roof = sy, lot = null) => { mesh.geometry.attributes.aLot.array.set(lot ? [lot.x, lot.z, lot.fw, lot.fd] : [x, z, sx, sz], i * 4); _m.compose(_p.set(x, y, z), _q.setFromAxisAngle(UP, yaw), _s.set(sx, sy, sz)).toArray(mesh.instanceMatrix.array, i * 16); const h = mesh.geometry.attributes.aHome.array; h[i * 3] = x; h[i * 3 + 1] = hy; h[i * 3 + 2] = z; mesh.geometry.attributes.aKind.array[i] = kind + Math.min(roof, 990) / 1000; mesh.instanceColor.array.set(col, i * 3); };
const flush = (mesh) => { mesh.geometry.attributes.aLot.needsUpdate = true; mesh.instanceMatrix.needsUpdate = true; mesh.geometry.attributes.aHome.needsUpdate = true; mesh.geometry.attributes.aKind.needsUpdate = true; mesh.instanceColor.needsUpdate = true; };

// the lots: one building each
const lots = [], rows = new Map(), hash = new Map(), slabs = [], trees = [], hk = (x, z) => (Math.floor(x / CELL) + 600) * 2000 + Math.floor(z / CELL) + 600;
const dims = (L) => { let nx = clamp(Math.round(L.fw / 14), 2, 3), nz = clamp(Math.round(L.fd / 15), 2, 4); const bh = clamp(L.h / 12, 6, 32), ny = Math.max(1, Math.round(L.h / bh)); if (L.taper) { nx = 3; nz = 3; } else if (ny > 8 && nx * nz > 6) { nx = 2; nz = 3; }
  Object.assign(L, { nx, ny, nz, bw: L.fw / nx, bh: L.h / ny, bd: L.fd / nz }); let t = 0; for (let c = 0; c < nx * ny * nz; c++) if (has(L, c)) t++; L.total = L.left = t; L.gone = null; L.occ = null; L.top = L.h; };
const has = (L, c) => { if (!L.taper) return true; const x = c % L.nx, z = Math.floor(c / L.nx) % L.nz, y = Math.floor(c / (L.nx * L.nz)), f = y / L.ny; return f < .56 ? true : f < .86 ? x === 1 || z === 1 : x === 1 && z === 1; };
for (let ai = 0; ai < NY.AVES.length - 1; ai++) { const x0 = NY.AVES[ai] + 15, x1 = NY.AVES[ai + 1] - 15, w = x1 - x0, xm = (x0 + x1) / 2;
  for (let n = -46; n < 228; n++) { const zc = NY.zOf(n + .5); if (!inside(xm, zc) || shoreDist(xm, zc) < 34) continue; const park = NY.parkAt(n + .5, xm), wet = park && park[0] === 'CENTRAL PARK' && NY.WATERS.some(q => n >= q[0] && n < q[1] && xm > q[2] && xm < q[3]);
    slabs.push([xm, zc, park ? w + 31 : w + 8, park ? NY.PITCH + .5 : NY.PITCH - 16, wet ? [.16, .27, .34] : park ? [.2 + rnd() * .12, .34 + rnd() * .12, .16 + rnd() * .06] : [.55, .54, .52]]);
    if (park) { if (!wet) for (let k = 0, grove = rnd(), m = Math.round(w * 64 / 190 * Math.min(1.25, .12 + grove * grove * 1.7)); k < m; k++) trees.push([x0 - 12 + rnd() * (w + 24), zc + (rnd() - .5) * 78, 4 + rnd() * 5, 11 + rnd() * 15]); continue; }
    const k = Math.max(1, Math.round(w / 46)), lw = w / k;
    for (let j = 0; j < k; j++) { const cx = x0 + (j + .5) * lw; if (!inside(cx, zc) || shoreDist(cx, zc) < 30) continue; const H = NY.hood(n + .5, cx), r = rnd();
      let h = lerp(H[1], H[2], Math.pow(rnd(), 1.6)); if (r < H[3]) h = lerp(H[2], H[4], rnd()); const glass = rnd() < H[6] * (h > H[2] ? 1.6 : 1) ? 1 : 0, sh = .76 + rnd() * .42, warm = (rnd() - .5) * .12, col = NY.tone(glass ? 'glass' : (rnd() < .22 ? ['brick', 'stone', 'grey'][Math.floor(rnd() * 3)] : H[5]), rnd()).map((v, k) => Math.min(1, v * sh * (1 + warm * (1 - k))));
      const L = { i: lots.length, x: cx, z: zc, fw: lw - 4, fd: NY.PITCH - 22, h, col, glass: H[0] === 'TIMES SQUARE' && cx > -640 && cx < -230 && n >= 42 && n <= 50 ? 3 : glass, taper: !glass && h > 105 && rnd() < .6 ? 1 : 0, bulk: rnd(), name: '', n, dirty: false, px: 0, pz: 0 }; dims(L); lots.push(L);
      if (!rows.has(n)) rows.set(n, []); rows.get(n).push(L); const key = hk(cx, zc); if (!hash.has(key)) hash.set(key, []); hash.get(key).push(L); } } }
for (const t of NY.TOWERS) { const [x, z] = NY.at(t[1], t[2]); let best = null, bd = 1e9; for (const L of lots) { const d = Math.hypot(L.x - x, L.z - z); if (d < bd && !L.name) { bd = d; best = L; } } if (best && bd < 160) { Object.assign(best, { h: t[3], col: t[4], glass: t[5], taper: t[6], name: t[0] }); dims(best); } }
const TOTAL = lots.reduce((a, L) => a + L.total, 0);

// the ground's pieces, the trees, the far shores, the bridges: never broken
{ const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); const m = new THREE.InstancedMesh(g, slabMat(), slabs.length); m.frustumCulled = false; m.receiveShadow = true;
  slabs.forEach((s, i) => { m.setMatrixAt(i, _m.compose(_p.set(s[0], .3, s[1]), _q.identity(), _s.set(s[2], 1, s[3]))); m.setColorAt(i, _c.setRGB(...s[4])); }); scene.add(m);
  TR = trees.length > 13000 ? trees.filter((_, i) => Math.floor(i * 13000 / trees.length) !== Math.floor((i - 1) * 13000 / trees.length)) : trees; }
const back = boxMesh(3400, false); let bn = 0; const stone = [.62, .6, .56], steel = [.42, .44, .48];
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

// the blocks near you (a pool), and the far shapes
const near = boxMesh(POOL, LOOK.shadow), far = boxMesh(FARCAP, LOOK.shadow), MA = near.instanceMatrix.array; near.instanceMatrix.setUsage(THREE.DynamicDrawUsage); far.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
const HX = new Float32Array(POOL), HY = new Float32Array(POOL), HZ = new Float32Array(POOL), EX = new Float32Array(POOL), EY = new Float32Array(POOL), EZ = new Float32Array(POOL), BL = new Int32Array(POOL), BC = new Int32Array(POOL), ST = new Uint8Array(POOL);
const heap = []; for (let i = 0; i < POOL; i++) heap.push(i); let used = 0, hi = -1, moved = true;
const alloc = () => { const v = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; for (let i = 0; ;) { let a = 2 * i + 1, b = a + 1, m = i; if (a < heap.length && heap[a] < heap[m]) m = a; if (b < heap.length && heap[b] < heap[m]) m = b; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } } used++; if (v > hi) hi = v; return v; };
const release = (v) => { ST[v] = 0; MA.fill(0, v * 16, v * 16 + 16); heap.push(v); for (let i = heap.length - 1; i > 0;) { const p = (i - 1) >> 1; if (heap[p] <= heap[i]) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; } used--; moved = true; };
const active = new Set();
function activate(L) {
  if (L.occ || L.left <= 0 || heap.length < L.left + 40) return false; const { nx, ny, nz } = L, occ = L.occ = new Int32Array(nx * ny * nz).fill(-1), kind = L.glass;
  for (let c = 0; c < occ.length; c++) { if (!has(L, c) || (L.gone && L.gone[c])) continue; const x = c % nx, z = Math.floor(c / nx) % nz, y = Math.floor(c / (nx * nz)), id = alloc(); occ[c] = id; ST[id] = 1; BL[id] = L.i; BC[id] = c;
    HX[id] = L.x - L.fw / 2 + (x + .5) * L.bw; HY[id] = (y + .5) * L.bh; HZ[id] = L.z - L.fd / 2 + (z + .5) * L.bd; EX[id] = L.bw / 2; EY[id] = L.bh / 2; EZ[id] = L.bd / 2; put(near, id, HX[id], HY[id], HZ[id], L.bw - .35, L.bh - .22, L.bd - .35, L.col, kind, 0, HY[id], L.h, L); }
  active.add(L); moved = true; G.farT = 0; return true;
}
function deactivate(L) { const occ = L.occ; if (!occ) return; if (L.left < L.total) { L.gone = new Uint8Array(occ.length); let top = 0; for (let c = 0; c < occ.length; c++) { if (occ[c] < 0 && has(L, c)) L.gone[c] = 1; else if (occ[c] >= 0) top = Math.max(top, Math.floor(c / (L.nx * L.nz)) + 1); } L.top = top * L.bh; } for (let c = 0; c < occ.length; c++) if (occ[c] >= 0) release(occ[c]); L.occ = null; active.delete(L); G.farT = 0; }
function farShapes(hx, hz) { let n = 0, be = 0; const R2 = LOOK.far * LOOK.far, n0 = Math.floor(NY.streetOf(hz + LOOK.far)), n1 = Math.ceil(NY.streetOf(hz - LOOK.far));
  for (let r = n0; r <= n1 && n < FARCAP - 3; r++) { const row = rows.get(r); if (!row) continue; for (const L of row) { const dx = L.x - hx, dz = L.z - hz; if (dx * dx + dz * dz > R2 || L.left <= 0) continue; if (L.h > 140 && L.top >= L.h * .95 && be < BEN) { BEP[be * 3] = L.x; BEP[be * 3 + 1] = L.h + (SPIRE[L.name] || 0) + 3; BEP[be * 3 + 2] = L.z; be++; } if (L.occ || n >= FARCAP - 5) continue; if (SPIRE[L.name] && !L.gone) put(far, n++, L.x, L.h + SPIRE[L.name] / 2, L.z, 3.2, SPIRE[L.name], 3.2, [.5, .52, .55], 2);
    if (L.taper && !L.gone) { const a = L.h * .56, b = L.h * .86; put(far, n++, L.x, a / 2, L.z, L.fw, a, L.fd, L.col, L.glass, 0, a / 2, L.h, L); put(far, n++, L.x, (a + b) / 2, L.z, L.fw / 3, b - a, L.fd, L.col, L.glass, 0, (a + b) / 2, L.h, L); put(far, n++, L.x, (a + b) / 2, L.z, L.fw, b - a, L.fd / 3, L.col, L.glass, 0, (a + b) / 2 + .01, L.h, L); put(far, n++, L.x, (b + L.h) / 2, L.z, L.fw / 3, L.h - b, L.fd / 3, L.col, L.glass, 0, (b + L.h) / 2, L.h, L); }
    else put(far, n++, L.x, L.top / 2, L.z, L.fw, L.top, L.fd, L.col, L.glass, 0, L.top / 2, L.h, L); } }
  far.count = n; flush(far); beGeo.setDrawRange(0, be); beGeo.attributes.position.needsUpdate = true; }
function manage(dt, all) {
  G.nearT -= dt; G.farT -= dt; const hx = head.x, hz = head.z;
  if (G.nearT <= 0 || all) { G.nearT = .2; const R = LOOK.near, list = []; for (const L of active) if (Math.hypot(L.x - hx, L.z - hz) > R + 90) deactivate(L);
    for (let r = Math.floor(NY.streetOf(hz + R)); r <= Math.ceil(NY.streetOf(hz - R)); r++) { const row = rows.get(r); if (row) for (const L of row) if (!L.occ && L.left > 0) { const d = Math.hypot(L.x - hx, L.z - hz); if (d < R) list.push([d, L]); } }
    list.sort((a, b) => a[0] - b[0]); for (let i = 0, k = 0; i < list.length && (all || k < 4); i++) if (activate(list[i][1])) k++; }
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

const G = { view: 1, clock: 0, kitT: 0, kitX: 1e9, kitZ: 1e9, debris: [], down: 0, t: 0, fps: 0, cost: 0, nearT: 0, farT: 0, farX: 1e9, farZ: 1e9, hour: 0, wx: 'clear', slow: 0 };
const head = V(), headLast = V(), headV = V();
// what stands at a point: a block's number, -2 a building not yet made of blocks, -1 nothing; HL is its lot
let HL = null;
function staticAt(x, y, z) { if (y < 0) return -1; const ix = Math.floor(x / CELL), iz = Math.floor(z / CELL);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const list = hash.get((ix + a + 600) * 2000 + iz + b + 600); if (!list) continue; for (const L of list) { const lx = x - (L.x - L.fw / 2), lz = z - (L.z - L.fd / 2); if (lx < 0 || lz < 0 || lx >= L.fw || lz >= L.fd || y >= L.h) continue; HL = L;
    if (!L.occ) return L.left > 0 && y < L.top ? -2 : -1; return L.occ[(Math.floor(y / L.bh) * L.nz + Math.floor(lz / L.bd)) * L.nx + Math.floor(lx / L.bw)]; } } return -1; }
function breakBlock(id, vx, vy, vz) {
  if (ST[id] !== 1) return null; const L = lots[BL[id]]; ST[id] = 2; L.occ[BC[id]] = -1; L.left--; L.dirty = true; G.down++; sndN++;
  const d = { id, x: HX[id], y: HY[id], z: HZ[id], ex: EX[id], ey: EY[id], ez: EZ[id], r: (EX[id] + EY[id] + EZ[id]) / 3, vx, vy, vz, q: new THREE.Quaternion(), wx: (rnd() - .5) * 2.4, wy: (rnd() - .5) * 2.4, wz: (rnd() - .5) * 2.4, rest: 0, asleep: false, held: null, thrown: false, k: 1, dying: false, hits: 0 };
  G.debris.push(d); puff(d.x, d.y, d.z); return d;
}
function spawn(x, y, z, ex, ey, ez, col, vx, vy, vz) { if (heap.length < 60) return null; const id = alloc(); ST[id] = 2; BL[id] = -1; HX[id] = x; HY[id] = y; HZ[id] = z; EX[id] = ex; EY[id] = ey; EZ[id] = ez; put(near, id, x, y, z, ex * 2, ey * 2, ez * 2, col, 2);
  const d = { id, x, y, z, ex: ex + .17, ey: ey + .11, ez: ez + .17, r: (ex + ey + ez) / 3, vx, vy, vz, q: new THREE.Quaternion(), wx: (rnd() - .5) * 4, wy: (rnd() - .5) * 4, wz: (rnd() - .5) * 4, rest: 0, asleep: false, held: null, thrown: false, k: 1, dying: false, hits: 9 }; G.debris.push(d); moved = true; return d; }
const putDeb = d => { moved = true; _m.compose(_p.set(d.x, d.y, d.z), d.q, _s.set((d.ex * 2 - .35) * d.k, (d.ey * 2 - .22) * d.k, (d.ez * 2 - .35) * d.k)).toArray(MA, d.id * 16); };
function hitSphere(cx, cy, cz, r, vx, vy, vz, wake) {
  let n = 0; const ix0 = Math.floor((cx - r - 30) / CELL), ix1 = Math.floor((cx + r + 30) / CELL), iz0 = Math.floor((cz - r - 30) / CELL), iz1 = Math.floor((cz + r + 30) / CELL);
  for (let ix = ix0; ix <= ix1; ix++) for (let iz = iz0; iz <= iz1; iz++) { const list = hash.get((ix + 600) * 2000 + iz + 600); if (!list) continue; for (const L of list) {
    if (Math.abs(cx - L.x) > L.fw / 2 + r || Math.abs(cz - L.z) > L.fd / 2 + r || cy - r > L.h) continue; if (!L.occ && !(wake && activate(L))) continue;
    const ox = L.x - L.fw / 2, oz = L.z - L.fd / 2, ax = Math.max(0, Math.floor((cx - r - ox) / L.bw)), bx = Math.min(L.nx - 1, Math.floor((cx + r - ox) / L.bw)), az = Math.max(0, Math.floor((cz - r - oz) / L.bd)), bz = Math.min(L.nz - 1, Math.floor((cz + r - oz) / L.bd)), ay = Math.max(0, Math.floor((cy - r) / L.bh)), by = Math.min(L.ny - 1, Math.floor((cy + r) / L.bh));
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
function strike(cx, cy, cz, r, vx, vy, vz, wake) { const n = hitSphere(cx, cy, cz, r, vx, vy, vz, wake); kick(cx, cy, cz, r, vx, vy, vz); if (life && life.hit(cx, cy, cz, r, vx, vy, vz)) sndN++; return n; }
const _ax = [V(), V(), V()], _fix = new THREE.Quaternion();
function lie(d, ground) { const e = [d.ex, d.ey, d.ez]; let b = 0, by = 0; for (let i = 0; i < 3; i++) { _ax[i].set(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0).applyQuaternion(d.q); if (Math.abs(_ax[i].y) > Math.abs(by)) { by = _ax[i].y; b = i; } }
  d.q.premultiply(_fix.setFromUnitVectors(_ax[b], _p.set(0, Math.sign(by) || 1, 0))); if (ground) d.y = e[b]; }
function physics(dt) {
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
const CARS = 380, cars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), carMat(), CARS), PKN = 900, parked = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), carMat(), PKN); parked.frustumCulled = false; parked.count = 0; scene.add(parked); cars.frustumCulled = false; scene.add(cars);
const CA = []; for (let i = 0; i < CARS; i++) { const r = rnd(), sz = r < .06 ? [2.6, 3.2, 12] : r < .16 ? [2.5, 3.3, 8.5] : r < .3 ? [2.1, 1.9, 5.2] : [1.9, 1.45, 4.6]; CA.push({ a: 0, off: rnd() * 900, dir: rnd() < .5 ? 1 : -1, v: 9 + rnd() * 8, flat: 0, sz, lane: rnd() < .5 ? 3.6 : 7.2 });
  cars.setColorAt(i, r < .06 ? _c.setRGB(.86, .88, .92) : r < .16 ? _c.setRGB(.8, .78, .72) : rnd() < .42 ? _c.setRGB(.95, .75, .1) : rnd() < .5 ? _c.setRGB(.08, .08, .09) : _c.setRGB(.2 + rnd() * .6, .2 + rnd() * .6, .22 + rnd() * .6)); }
function traffic(dt) { if (life.drive) return life.drive(dt, cars, CA); const A = NY.AVES; let a0 = 0; while (a0 < A.length - 1 && A[a0] < head.x - 520) a0++; let a1 = a0; while (a1 < A.length - 1 && A[a1 + 1] < head.x + 520) a1++;
  for (let i = 0; i < CARS; i++) { const c = CA[i]; c.off += c.v * c.dir * dt; if (c.off > 900 || c.off < 0 || c.a < a0 || c.a > a1) { c.off = (c.off % 900 + 900) % 900; if (c.a < a0 || c.a > a1 || rnd() < .3) c.a = a0 + Math.floor(rnd() * (a1 - a0 + 1)); c.flat = 0; }
    const x = A[c.a] + c.dir * (c.lane - 1.8), z = Math.round(head.z / 900) * 900 + c.off - 450 + ((head.z % 900 + 900) % 900 > 450 ? 0 : 0), n = NY.streetOf(z), pk = NY.parkAt(n, x);
    if (!c.flat && Math.hypot(x - head.x, z - head.z) < R_LEG + 2 && headV.lengthSq() > 9) { c.flat = 1; puff(x, 2, z); }
    const ok = !c.flat && inside(x, z) && shoreDist(x, z) > 20 && !(pk && x > pk[3] + 20 && x < pk[4] - 20); _m.compose(_p.set(x, ok ? c.sz[1] / 2 + .25 : -50, z), _q.setFromAxisAngle(UP, c.dir > 0 ? 0 : Math.PI), _s.set(c.sz[0], c.sz[1], c.sz[2])); cars.setMatrixAt(i, _m); }
  cars.instanceMatrix.needsUpdate = true; }

// the street's things round you: lamp posts and their lamps, signals, sign blades; the water tanks on the roofs
const PN = 1500, poles = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), PN), SN = 220, sigs = new THREE.InstancedMesh(new THREE.BoxGeometry(.55, 1.4, .55), new THREE.MeshBasicMaterial({ fog: false }), SN); poles.frustumCulled = sigs.frustumCulled = false; poles.count = sigs.count = 0; scene.add(poles, sigs);
const LN = 800, lampGeo = new THREE.BufferGeometry(), LP = new Float32Array(LN * 3); lampGeo.setAttribute('position', new THREE.BufferAttribute(LP, 3).setUsage(THREE.DynamicDrawUsage));
const lamps = new THREE.Points(lampGeo, new THREE.PointsMaterial({ size: 3.2, color: 0xffd9a0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); lamps.frustumCulled = false; scene.add(lamps);
const tanks = new THREE.InstancedMesh(new THREE.LatheGeometry([[.01, 0], [1, 0], [1, 1], [.01, 1.42]].map(p => new THREE.Vector2(p[0], p[1])), 8), new THREE.MeshLambertMaterial({ color: 0x6a4a36 }), 90); tanks.frustumCulled = false; tanks.castShadow = LOOK.shadow; tanks.count = 0; scene.add(tanks);
const SIG = [], SPIRE = { 'ONE WORLD TRADE': 124, 'EMPIRE STATE': 62, 'CHRYSLER': 37, 'BANK OF AMERICA': 78, 'ONE VANDERBILT': 30, 'WOOLWORTH': 12, '40 WALL': 14, '70 PINE': 12, 'RIVERSIDE CHURCH': 10 };
const extras = boxMesh(520, LOOK.shadow), BEN = 400, beGeo = new THREE.BufferGeometry(), BEP = new Float32Array(BEN * 3); beGeo.setAttribute('position', new THREE.BufferAttribute(BEP, 3).setUsage(THREE.DynamicDrawUsage)); extras.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
const beacons = new THREE.Points(beGeo, new THREE.PointsMaterial({ size: 7, color: 0xff2a1a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); beacons.frustumCulled = false; scene.add(beacons);
function streetKit(hx, hz) { let n = 0, l = 0, g = 0; SIG.length = 0; const R = 300, A = NY.AVES, dk = _c.setRGB(.16, .17, .18).clone(), gr = new THREE.Color(.05, .32, .16);
  const pole = (x, y, z, sx, sy, sz, c) => { if (n < PN) { poles.setMatrixAt(n, _m.compose(_p.set(x, y, z), _q.identity(), _s.set(sx, sy, sz))); poles.setColorAt(n++, c); } }, lamp = (x, z) => { if (l < LN) { LP[l * 3] = x; LP[l * 3 + 1] = 8.2; LP[l * 3 + 2] = z; l++; } };
  for (let s = Math.floor(NY.streetOf(hz + R)); s <= Math.ceil(NY.streetOf(hz - R)); s++) { const z = NY.zOf(s); for (let i = 0; i < A.length; i++) { const x = A[i]; if (Math.abs(x - hx) > R + 280) continue; const pk = NY.parkAt(s, x), inPark = pk && x > pk[3] + 5 && x < pk[4] - 5 && s > pk[1] && s < pk[2];
      if (Math.abs(x - hx) < R && inside(x, z) && shoreDist(x, z) > 25 && !inPark) { for (const k of [1, -1]) { pole(x + 12 * k, 4, z + 8 * k, .3, 8, .3, dk); pole(x + 10.6 * k, 7.9, z + 8 * k, 3, .2, .2, dk); lamp(x + 9.4 * k, z + 8 * k); pole(x + 12 * k, 3.4, z + 8 * k, 1.5, .28, .07, gr); pole(x + 12 * k, 3.75, z + 8 * k, .07, .28, 1.5, gr); }
        pole(x - 12, 3, z + 8, .26, 6, .26, dk); pole(x + 12, 3, z - 8, .26, 6, .26, dk); if (g < SN - 1) { sigs.setMatrixAt(g, _m.compose(_p.set(x - 12, 5.6, z + 8), _q.identity(), _s.set(1, 1, 1))); SIG.push(i + s); g++; sigs.setMatrixAt(g, _m.compose(_p.set(x + 12, 5.6, z - 8), _q.identity(), _s.set(1, 1, 1))); SIG.push(i + s); g++; } }
      if (i < A.length - 1 && !inPark) for (let x2 = x + 50, k = 0; x2 < A[i + 1] - 40; x2 += 46, k++) if (Math.abs(x2 - hx) < R && inside(x2, z) && shoreDist(x2, z) > 25 && !NY.parkAt(s, x2)) { const sd = k % 2 ? 8 : -8; pole(x2, 4, z + sd, .3, 8, .3, dk); pole(x2, 7.9, z + sd * .84, .2, .2, 2.6, dk); lamp(x2, z + sd * .7); } } }
  let pk = 0; const hq = (a, b) => { const v = Math.sin(a * 91.3 + b * 47.7) * 43758.5453; return v - Math.floor(v); };
  for (let s = Math.floor(NY.streetOf(hz + 230)); s <= Math.ceil(NY.streetOf(hz - 230)); s++) { const z = NY.zOf(s); for (let x = Math.floor((hx - 230) / 5.8) * 5.8; x < hx + 230 && pk < PKN - 2; x += 5.8) { let av = false; for (const a of A) if (Math.abs(a - x) < 17) { av = true; break; } if (av || !inside(x, z) || shoreDist(x, z) < 25 || NY.parkAt(s, x)) continue;
      for (const k of [1, -1]) { const r = hq(x * k, s); if (r > .78) continue; const big = r < .08; parked.setMatrixAt(pk, _m.compose(_p.set(x, big ? 1.5 : .95, z + 6.5 * k), _q.setFromAxisAngle(UP, Math.PI / 2 * k), _s.set(big ? 2.2 : 1.85, big ? 2.6 : 1.4, big ? 5.6 : 4.5))); parked.setColorAt(pk++, r < .08 ? _c.setRGB(.82, .82, .8) : r < .3 ? _c.setRGB(.07, .07, .08) : r < .5 ? _c.setRGB(.7, .71, .73) : _c.setRGB(.15 + hq(x, 3) * .5, .15 + hq(x, 5) * .4, .18 + hq(x, 9) * .5)); } } }
  parked.count = pk; parked.instanceMatrix.needsUpdate = true; if (parked.instanceColor) parked.instanceColor.needsUpdate = true;
  // lamps along the parks' paths
  for (let gx = Math.floor((hx - R) / 58) * 58; gx < hx + R; gx += 58) for (let gz = Math.floor((hz - R) / 58) * 58; gz < hz + R; gz += 58) { const x = gx + hq(gx, gz) * 40, z = gz + hq(gz, gx) * 40; if (inside(x, z) && NY.parkAt(NY.streetOf(z), x)) { pole(x, 2.2, z, .22, 4.4, .22, dk); if (l < LN) { LP[l * 3] = x; LP[l * 3 + 1] = 4.6; LP[l * 3 + 2] = z; l++; } } }
  poles.count = n; sigs.count = g; poles.instanceMatrix.needsUpdate = true; if (poles.instanceColor) poles.instanceColor.needsUpdate = true; sigs.instanceMatrix.needsUpdate = true; lampGeo.setDrawRange(0, l); lampGeo.attributes.position.needsUpdate = true; }
function streetTick(dt) { G.kitT -= dt; if (Math.hypot(head.x - G.kitX, head.z - G.kitZ) > 70) { G.kitX = head.x; G.kitZ = head.z; streetKit(head.x, head.z); G.kitT = 0; }
  if (G.kitT <= 0) { G.kitT = .5; const ph = Math.floor(G.t / 14); for (let i = 0; i < sigs.count; i++) sigs.setColorAt(i, (SIG[i] + ph) % 2 ? _c.setRGB(.1, 1, .3) : _c.setRGB(1, .12, .08)); if (sigs.instanceColor) sigs.instanceColor.needsUpdate = true;
    let ex = 0; for (const L of active) { const lay = L.nx * L.nz, topC = (L.ny - 1) * lay, steel = [.5, .52, .55]; if (SPIRE[L.name] && L.occ[topC + 4] >= 0 && ex < 500) put(extras, ex++, L.x, L.h + SPIRE[L.name] / 2, L.z, 3.2, SPIRE[L.name], 3.2, steel, 2);
      if (L.taper || L.h < 14) continue; for (let k = 0; k < 2 && ex < 500; k++) { const c = topC + Math.floor(((L.bulk * (k ? 7.3 : 3.1)) % 1) * lay), id = L.occ[c]; if (id < 0 || (k && L.bulk < .45)) continue; const w = k ? 3.2 + L.bulk * 3 : 5 + L.bulk * 4, hgt = k ? 2 + L.bulk * 2 : 3.5 + L.bulk * 3; put(extras, ex++, HX[id] + (L.bulk - .5) * 3, L.h + hgt / 2, HZ[id] + (.5 - L.bulk) * 3, w, hgt, w * (.7 + L.bulk * .6), k ? [.5, .51, .53] : L.col.map(v => v * .8), 2); } }
    extras.count = ex; flush(extras);
    let t = 0; for (const L of active) { if (t >= 90 || L.glass || L.taper || L.h > 95 || L.h < 17 || (L.i % 3) === 0) continue; const c = (L.ny - 1) * L.nx * L.nz + (L.i % (L.nx * L.nz)); if (L.occ[c] < 0) continue; const id = L.occ[c]; tanks.setMatrixAt(t++, _m.compose(_p.set(HX[id], L.h + 1.4, HZ[id]), _q.identity(), _s.set(2.1, 3.8, 2.1))); } tanks.count = t; tanks.instanceMatrix.needsUpdate = true; } }

// the sky, the light and the weather
const sky = buildSky(scene), WX = { clear: { cloud: .15, rain: 0, snow: 0, mist: 0 }, overcast: { cloud: .8, rain: 0, snow: 0, mist: .05 }, rain: { cloud: .92, rain: 1, snow: 0, mist: .25 }, fog: { cloud: .6, rain: 0, snow: 0, mist: 1 }, snow: { cloud: .88, rain: 0, snow: 1, mist: .3 } }, WXN = Object.keys(WX);
const SK = 80, skyM = new THREE.Matrix4().makeRotationY(NY.GRID).multiply(new THREE.Matrix4().makeScale(1, 1, -1)), sunD = V(), fogC = new THREE.Color(), tc = new THREE.Color();
sky.dome.rotation.y = NY.GRID; sky.dome.scale.set(SK, SK, -SK);
{ const d = new Date(), h = Q.has('hour') ? num('hour', 12) : ((d.getUTCHours() + d.getUTCMinutes() / 60 - 5) % 24 + 24) % 24; G.jd0 = EPH.jdOf(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 5)); G.hour = h; if (Q.has('wx') && WX[Q.get('wx')]) G.wx = Q.get('wx'); }
function setSky() {
  const wx = WX[G.wx], Sk = sky.set(G.jd0 + G.hour / 24, wx, null, .55), day = ss(-5, 10, Sk.e), dim = 1 - .75 * ss(.4, .95, wx.cloud), moon = Sk.moonAlt > 6 && day < .3;
  fogC.copy(Sk.horizon).lerp(tc.setRGB(.55, .58, .62).multiplyScalar(.08 + .92 * day), .3 + .55 * Math.max(wx.cloud, wx.mist)); sky.U.uFogC.value.copy(fogC); scene.fog.color.copy(fogC);
  fogC.lerp(tc.setRGB(.2, .14, .09), .55 * (1 - day)); sky.U.uFogC.value.copy(fogC); scene.fog.color.copy(fogC);
  scene.fog.density = .00028 + .0003 * wx.cloud + .0007 * wx.rain + .0009 * wx.snow + .0045 * wx.mist * wx.mist; AIR.mist[0] = .0002 + .003 * wx.mist; AIR.mist[1] = 1 / (60 + 80 * wx.mist); AIR.mist[2] = 0; AIR.mist[3] = .985;
  sunD.copy(moon ? Sk.moonDir : Sk.sunDir).applyMatrix4(skyM); sunD.y = Math.max(sunD.y, .14); sunD.normalize(); G.sunD = sunD;
  sun.color.copy(moon ? tc.setRGB(.6, .7, 1) : Sk.sunC); sun.intensity = moon ? .35 * Sk.moonLit : 3.2 * ss(-2, 12, Sk.e) * dim; hemi.color.copy(Sk.mid).lerp(tc.setRGB(1, 1, 1), .4); hemi.groundColor.setRGB(.35, .33, .3); hemi.intensity = .42 + 1.05 * day * (.6 + .4 * dim);
  AIR.sun[0] = sunD.x; AIR.sun[1] = sunD.y; AIR.sun[2] = sunD.z; const glow = .08 * day * dim; AIR.sunC[0] = Sk.sunC.r * glow; AIR.sunC[1] = Sk.sunC.g * glow; AIR.sunC[2] = Sk.sunC.b * glow;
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
function reset() { for (const d of G.debris) { if (d.held) d.held.held = null; release(d.id); } G.debris.length = 0; for (const L of [...active]) deactivate(L); for (const L of lots) if (L.left < L.total || L.gone) { L.left = L.total; L.gone = null; L.top = L.h; } G.down = 0; G.farT = 0; manage(0, true); }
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
  if (LOOK.step === 1) { renderer.shadowMap.enabled = false; sun.castShadow = false; scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); }); } else if (LOOK.step === 2) { LOOK.far = 1400; G.farT = 0; } else LOOK.near = 150; }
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
window.__giant = { G, CU, life, MONTH, TR, spawn, lots, active, rig, head, renderer, hands, S, LOOK, TOTAL, NY, inside, strike, punch, reset, turn, goTo, setHour, setWx, staticAt, where, lotOf: (name) => lots.find(L => L.name === name),
  simulate(s) { for (let i = 0, n = Math.round(s * 60); i < n; i++) { G.t += 1 / 60; manage(1 / 60); physics(1 / 60); } },
  stats() { let awake = 0, blocks = 0; for (const d of G.debris) if (!d.asleep && !d.dying) awake++; for (const L of active) blocks += L.left; return { lots: lots.length, total: TOTAL, active: active.size, blocks, used, far: far.count, loose: G.debris.length, awake, down: G.down, fps: G.fps, cost: G.cost, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; } };
// the army (army.js) is built once life is and stepped with it; a page stepped by hand (simulate) steps the streets and the war too
const army = buildArmy({ scene, rig, camera, renderer, NY, head, headV, G, Q, S, inside, shoreDist, LOOK, spawn, puff, staticAt, strike, hands, life, reset });
{ const sim = window.__giant.simulate; Object.assign(window.__giant, { army, simulate(s) { for (let i = 0, n = Math.round(s * 60); i < n; i++) { sim(1 / 60); life.react(1 / 60); army.update(1 / 60); } } }); }
