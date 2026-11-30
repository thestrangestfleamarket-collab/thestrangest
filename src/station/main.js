// STATION's page: the Operations room, walked on a screen or in a headset; every board reads and commands the one simulation (sim.js), which runs here in the page for now
import * as THREE from 'three';
import * as SIM from './sim.js';
import { buildCosmos } from '../space/cosmos.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import RAPIER from '@dimforge/rapier3d-compat';

await RAPIER.init({});

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), BASE = Q.get('assets') || 'station-assets/';
const { COMPS, EQUIP, ALARMS, BAT, RE } = SIM, cmd = (...a) => SIM.cmd(S, ...a);
let S = SIM.create({ seed: Q.has('seed') ? +Q.get('seed') : (Math.random() * 1e9) | 0, wear: true });
['you', 'Okafor', 'Lindqvist', 'Marek', 'Sato', 'Ibarra', 'Devlin', 'Brandt'].forEach((n, i) => SIM.board(S, 'c' + i, ['ops', 'ops', 'eng', 'eng', 'life', 'hab', 'hab', 'med'][i], n));
const G = { mode: '', warp: 1, sel: 0, page: 0, proc: null, held: [null, null, null], mute: false, acc: 0, next: 240 + Math.random() * 240, t: 0 };

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2; renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(1); document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 40000), rig = new THREE.Group(); scene.background = new THREE.Color(0x000004);
rig.add(camera); scene.add(rig); camera.position.set(0, 1.7, 0); camera.rotation.order = 'YXZ'; rig.position.set(0, 0, 3.5);
addEventListener('resize', () => { if (renderer.xr.isPresenting) return; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// ---- sound: a click, and a tone while a serious alarm is not acknowledged ----
let ac = null; const tone = (f, d, v = 0.05, type = 'square') => { if (G.mute || !ac) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.value = v; g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + d); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + d); };

// ---- outside: the stars, the sun and the Earth below, turned as the orbit turns ----
const sky = new THREE.Group(); scene.add(sky); let cosmos = null;
const e3 = v => new THREE.Vector3(v[0], v[2], -v[1]), sunDir = new THREE.Vector3(1, 0, 0), qRoom = new THREE.Quaternion();
const earth = new THREE.Mesh(new THREE.SphereGeometry(RE / 1000, 96, 64), new THREE.ShaderMaterial({ uniforms: { sun: { value: sunDir } },
  vertexShader: 'varying vec3 vO; varying vec3 vN; varying vec3 vP; void main(){ vO = normalize(position); vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `uniform vec3 sun; varying vec3 vO; varying vec3 vN; varying vec3 vP;
    float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
    float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++) { s += a * n3(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
    void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vP); float d = dot(n, sun), day = smoothstep(-0.12, 0.25, d);
      float e = fbm(vO * 3.1), land = smoothstep(0.5, 0.53, e), ice = smoothstep(0.82, 0.9, abs(vO.y) + 0.08 * fbm(vO * 9.0));
      vec3 sea = mix(vec3(0.01, 0.05, 0.16), vec3(0.02, 0.12, 0.26), fbm(vO * 14.0)), gr = mix(vec3(0.08, 0.2, 0.06), vec3(0.42, 0.34, 0.2), smoothstep(0.35, 0.7, fbm(vO * 7.0 + 3.0)));
      vec3 c = mix(mix(sea, gr, land), vec3(0.9), ice); float cl = smoothstep(0.5, 0.75, fbm(vO * 6.0 + vec3(0.0, 11.0, 0.0)) * (0.7 + 0.6 * fbm(vO * 40.0)));
      c = mix(c, vec3(1.0), cl * 0.9); c *= day * 1.25; c += (1.0 - land) * (1.0 - cl) * pow(max(dot(reflect(-sun, n), v), 0.0), 60.0) * 0.6 * day;
      float city = land * (1.0 - ice) * step(0.72, n3(vO * 160.0)) * step(0.55, fbm(vO * 20.0 + 5.0)); c += vec3(1.0, 0.75, 0.4) * city * (1.0 - day) * 0.8;
      float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0); c += vec3(0.25, 0.5, 1.0) * rim * (0.15 + day); gl_FragColor = vec4(c, 1.0); }` }));
sky.add(earth);
const sunLight = new THREE.DirectionalLight(0xfff2e0, 0); scene.add(sunLight); scene.add(sunLight.target);
fetch(BASE + 'stars.json').then(r => r.json()).then(cat => { const O = S.orb.s ? e3(S.orb.s) : new THREE.Vector3(1, 0, 0); cosmos = buildCosmos(cat, O); cosmos.scale.setScalar(4); sky.add(cosmos); }).catch(() => { });
function skyTick() {
  const up = e3(S.orb.r).normalize(), fwd = e3(S.orb.v).normalize(); fwd.addScaledVector(up, -fwd.dot(up)).normalize(); const right = new THREE.Vector3().crossVectors(fwd, up);
  qRoom.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, fwd.clone().negate())).invert();
  if (cosmos) cosmos.quaternion.copy(qRoom); camera.getWorldPosition(sky.position); sky.position.y = 0;
  earth.quaternion.copy(qRoom).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), SIM.WE * S.t)); earth.position.set(0, -Math.hypot(...S.orb.r) / 1000, 0);
  if (S.orb.s) sunDir.copy(e3(S.orb.s)).applyQuaternion(qRoom); sunLight.position.copy(sunDir).multiplyScalar(50); sunLight.intensity = S.orb.sun ? 2.2 * Math.max(0, -sunDir.z) : 0;
}

// ---- the room: 14 m by 12 m, carpeted and padded, windows along the front (-z) over a glass floor, consoles in an arc, a table and a corner to sit in at the back ----
const W = 7, D = 6, H = 3.2, room = new THREE.Group(); scene.add(room);
const TL = new THREE.TextureLoader(), tx = (n, col) => { const t = TL.load(BASE + 'tex/' + n + '.jpg'); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (col) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const cloth = (color, d, n, o) => new THREE.MeshStandardMaterial({ color, map: d ? tx(d, true) : null, normalMap: n ? tx(n) : null, roughness: 0.96, metalness: 0, ...o });
// a surface's picture is laid by its size in metres, whatever its shape
const lay = (g, tile) => { const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); if (ax >= ay && ax >= az) uv.setXY(i, p.getZ(i) / tile, p.getY(i) / tile); else if (ay >= az) uv.setXY(i, p.getX(i) / tile, p.getZ(i) / tile); else uv.setXY(i, p.getX(i) / tile, p.getY(i) / tile); } return g; };
const hot = (r, g, b) => new THREE.Color(r, g, b);   // these pictures are dark: a colour past 1 lifts them
const mWall = cloth(0xcfc8bd, 'beige_wall_001_d', 'beige_wall_001_n'), mPad = cloth(0xcdbba6, 'fabric019_color', 'fabric019_normal'), mPadD = cloth(0x6b5a54, 'fabric019_color', 'fabric019_normal'), mCarpet = cloth(hot(2.5, 2.3, 2.15), 'carpet_c', 'carpet_n'), mTeal = cloth(0x2f6f78, 'fabric019_color', 'fabric019_normal'), mRust = cloth(0x9a4a30, 'fabric019_color', 'fabric019_normal');
const mCeil = cloth(0x9d968b), mRib = cloth(0x8a8378), mTrim = cloth(0x6a5d52, 'metal_plate_d', 'metal_plate_n', { roughness: 0.55, metalness: 0.45 }), mHous = cloth(0xa39686, 'beige_wall_001_d', 'beige_wall_001_n', { roughness: 0.85 }), mLeather = cloth(hot(0.95, 0.9, 0.9), 'leather038_color', 'leather038_normal', { roughness: 0.6 }), mSeat = cloth(hot(1.6, 1.5, 1.4), 'fabric_leather_02_d', 'fabric_leather_02_n', { roughness: 0.8 }), mDark = cloth(0x211f1e, null, null, { roughness: 0.35 }), mLeaf = cloth(0xb09a96, null, null, { roughness: 0.7 });
const mGlass = new THREE.MeshStandardMaterial({ color: 0x9fb4c4, transparent: true, opacity: 0.07, roughness: 0.05, depthWrite: false }), mStrip = new THREE.MeshBasicMaterial({ color: 0x35302b }), mCove = new THREE.MeshBasicMaterial({ color: 0x8a5a30 }), mGuide = new THREE.MeshBasicMaterial({ color: 0xffa040 });
const put = (g, x, y, z, m, ry = 0, rx = 0, rz = 0, par = room) => { const b = new THREE.Mesh(g, m); b.position.set(x, y, z); b.rotation.set(rx, ry, rz); par.add(b); return b; };
const box = (w, h, d, x, y, z, m = mWall, ry = 0, tile = 1.6) => put(lay(new THREE.BoxGeometry(w, h, d), tile), x, y, z, m, ry);
const soft = (w, h, d, x, y, z, m, r = 0.04, tile = 0.7, par = room, ry = 0, rx = 0) => put(lay(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), tile), x, y, z, m, ry, rx, 0, par);
const blobT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const shade = (x, z, w, d, a = 0.4, ry = 0) => { const m = put(new THREE.PlaneGeometry(w, d), x, 0.006 + Math.random() * 0.004, z, new THREE.MeshBasicMaterial({ map: blobT, transparent: true, opacity: a, depthWrite: false }), 0, -Math.PI / 2); m.rotation.z = ry; return m; };
box(2 * W, 0.2, 2 * D - 1.6, 0, -0.1, 0.8, mCarpet, 0, 1.4); box(2 * W, 0.2, 2 * D, 0, H + 0.1, 0, mCeil); box(0.2, H, 2 * D, -W - 0.1, H / 2, 0); box(0.2, H, 2 * D, W + 0.1, H / 2, 0); box(2 * W, H, 0.2, 0, H / 2, D + 0.1);
box(2 * W, 0.04, 1.6, 0, -0.02, -D + 0.8, mGlass); box(2 * W, 0.5, 0.3, 0, H - 0.25, -D, mWall); box(2 * W, 0.1, 0.24, 0, -0.05, -D, mTrim); box(2 * W, 0.05, 0.1, 0, 0.0, -D + 1.6, mTrim);
for (let i = -3; i <= 3; i++) soft(0.2, H - 0.45, 0.26, i * W / 3, (H - 0.45) / 2, -D, mTrim, 0.06); box(2 * W, H, 0.03, 0, H / 2, -D - 0.08, mGlass);
for (const sx of [-1, 1]) { for (const x of [W - 0.4, 1.2]) soft(0.1, 1.0, 0.1, sx * x, 0.5, -D + 1.6, mTrim, 0.03); soft(W - 1.6, 0.07, 0.09, sx * (W + 0.8) / 2, 1.0, -D + 1.6, mSeat, 0.03); }
// padded panels round the walls, a darker dado under them, a sloped cove with a trough of light over them
for (const sx of [-1, 1]) { for (let k = 0; k < 8; k++) { const z = -D + 0.85 + k * 1.47; soft(0.07, 0.72, 1.4, sx * (W - 0.035), 0.5, z, mPadD, 0.03); if (z < -0.6 || z > 3.0) soft(0.08, 1.5, 1.4, sx * (W - 0.04), 1.72, z, mPad, 0.05); }
  put(lay(new THREE.BoxGeometry(0.9, 0.06, 2 * D), 1.6), sx * (W - 0.3), H - 0.3, 0, mCeil, 0, 0, sx * Math.PI / 4); put(new THREE.BoxGeometry(0.1, 0.02, 2 * D - 0.6), sx * (W - 0.36), H - 0.4, 0, mCove, 0, 0, sx * Math.PI / 4); for (let z = -D + 1.2; z < D; z += 1.47) put(new THREE.BoxGeometry(0.02, 0.025, 0.12), sx * (W - 0.065), 0.13, z, mGuide);
  soft(0.06, 2.16, 3.36, sx * (W - 0.02), 1.75, 1.2, mTrim, 0.02); box(0.06, 0.1, 2 * D, sx * (W - 0.03), 0.05, 0, mTrim); }
for (let k = 0; k < 9; k++) { const x = -W + 0.82 + k * 1.545; if (Math.abs(x) < 1.3) continue; soft(1.47, 0.72, 0.07, x, 0.5, D - 0.035, mPadD, 0.03); soft(1.47, 1.5, 0.08, x, 1.72, D - 0.04, mPad, 0.05); } box(2 * W, 0.1, 0.06, 0, 0.05, D - 0.03, mTrim);
for (const z of [-4.4, -1.5, 1.5, 4.4]) box(2 * W - 1.2, 0.14, 0.3, 0, H - 0.07, z, mRib); for (const x of [-3.4, 0, 3.4]) for (const z of [-2.95, 0, 2.95]) put(new THREE.BoxGeometry(1.9, 0.03, 0.5), x, H - 0.015, z, mStrip);
for (const sx of [-1, 1]) soft(0.28, 2.6, 0.2, sx * 1.0, 1.3, D - 0.04, mTrim, 0.07); soft(2.28, 0.3, 0.2, 0, 2.5, D - 0.04, mTrim, 0.07); box(1.8, 2.4, 0.02, 0, 1.2, D - 0.005, cloth(0x12100f)); put(new THREE.BoxGeometry(0.5, 0.02, 0.01), 0, 2.2, D - 0.02, new THREE.MeshBasicMaterial({ color: 0x8a7a66 })); const doorLeaf = soft(1.7, 2.3, 0.08, 0, 1.15, D - 0.12, mLeaf, 0.03); for (const y of [0.7, 1.15, 1.6]) soft(1.3, 0.3, 0.03, 0, y - 1.15, -0.05, mPad, 0.03, 0.7, doorLeaf);
// night shift: the house lights are down; what lights the room is its screens, two amber coves, two warm pools where people sit, and the Earth
const hemi = new THREE.HemisphereLight(0x8fa6c8, 0x2a2420, 0.09), lamps = [[-5.6, 0], [5.6, 0]].map(([x, z]) => { const l = new THREE.PointLight(0xffa860, 1.3, 8, 1.7); l.position.set(x, H - 0.75, z); scene.add(l); return l; }); scene.add(hemi);
const pools = [[4.1, 2.3, 4.0, 1.5], [-5.0, 1.7, 4.4, 1.0]].map(([x, y, z, k]) => { const l = new THREE.PointLight(0xffc890, k, 5, 1.7); l.position.set(x, y, z); scene.add(l); put(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 16), x, H - 0.011, z, new THREE.MeshBasicMaterial({ color: 0xffe0b0 })); l.userData.k = k; return l; });
const earthshine = new THREE.DirectionalLight(0x7fa8e0, 0); earthshine.position.set(0, -6, -14); scene.add(earthshine);

// ---- physics: the room has walls you cannot pass, and everything loose in it is a body with weight (Rapier); the room's gravity is its gravity plating ----
const phys = new RAPIER.World({ x: 0, y: -9.81, z: 0 }), things = [], rot = (ry = 0, rx = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ'));
const fix = (hx, hy, hz, x, y, z, ry = 0, rx = 0) => phys.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setRotation(rot(ry, rx)).setFriction(0.9));
const fixCyl = (hh, r, x, y, z) => phys.createCollider(RAPIER.ColliderDesc.cylinder(hh, r).setTranslation(x, y, z));
// a loose thing: parts are its shapes, as [kind, sizes, place, density, tilt]
function thing(x, y, z, ry, parts, build, o = {}) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; room.add(g); build(g);
  const b = phys.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation(rot(ry)).setLinearDamping(0.1).setAngularDamping(o.spin ?? 0.5).setCcdEnabled(!!o.small));
  for (const [k, a, p = [0, 0, 0], d = 300, rx = 0] of parts) phys.createCollider((k === 'box' ? RAPIER.ColliderDesc.cuboid(a[0], a[1], a[2]) : k === 'cyl' ? RAPIER.ColliderDesc.cylinder(a[0], a[1]) : RAPIER.ColliderDesc.ball(a[0])).setTranslation(p[0], p[1], p[2]).setRotation(rot(0, rx)).setDensity(d).setFriction(o.grip ?? 0.7).setRestitution(0.05), b);
  const T = { g, b, home: [x, y, z], name: o.name || '' }; if (o.shade) T.sh = shade(x, z, o.shade, o.shade, 0.45); things.push(T); return T; }
fix(W, 0.1, D, 0, -0.1, 0); fix(W, 0.1, D, 0, H + 0.1, 0); fix(0.1, H, D, -W - 0.1, H / 2, 0); fix(0.1, H, D, W + 0.1, H / 2, 0); fix(W, H, 0.1, 0, H / 2, D + 0.1); fix(W, H, 0.1, 0, H / 2, -D - 0.02);
for (const sx of [-1, 1]) fix((W - 1.6) / 2, 0.52, 0.05, sx * (W + 0.8) / 2, 0.52, -D + 1.6);
const mk = c => cloth(c, null, null, { roughness: 0.45 });
function chair(x, z, ry, m = mLeather) { return thing(x, 0, z, ry, [['cyl', [0.02, 0.29], [0, 0.02, 0], 1400], ['cyl', [0.2, 0.04], [0, 0.24, 0], 300], ['box', [0.26, 0.06, 0.25], [0, 0.5, 0], 90], ['box', [0.25, 0.47, 0.065], [0, 1.0, 0.27], 60, 0.12], ['box', [0.035, 0.03, 0.18], [-0.29, 0.7, 0.02], 200], ['box', [0.035, 0.03, 0.18], [0.29, 0.7, 0.02], 200]], g => {
  soft(0.52, 0.12, 0.5, 0, 0.5, 0, m, 0.05, 0.35, g); soft(0.5, 0.95, 0.13, 0, 1.0, 0.27, m, 0.06, 0.35, g, 0, 0.12); for (const sx of [-1, 1]) { soft(0.07, 0.06, 0.36, sx * 0.29, 0.7, 0.02, mSeat, 0.02, 0.3, g); soft(0.04, 0.16, 0.04, sx * 0.29, 0.6, 0.1, mTrim, 0.01, 0.4, g); }
  put(new THREE.CylinderGeometry(0.04, 0.04, 0.42, 10), 0, 0.23, 0, mTrim, 0, 0, 0, g); put(new THREE.CylinderGeometry(0.27, 0.3, 0.04, 20), 0, 0.02, 0, mTrim, 0, 0, 0, g); }, { shade: 1.0, name: 'chair', spin: 1.2 }); }
const mug = (x, y, z, c = 0xe9e4da) => thing(x, y + 0.045, z, Math.random() * 6, [['cyl', [0.045, 0.04], [0, 0, 0], 500]], g => { put(new THREE.CylinderGeometry(0.04, 0.035, 0.09, 14), 0, 0, 0, mk(c), 0, 0, 0, g); put(new THREE.TorusGeometry(0.025, 0.007, 6, 12), 0.045, 0, 0, mk(c), 0, 0, 0, g); put(new THREE.CircleGeometry(0.034, 14), 0, 0.04, 0, cloth(0x2a1a10), 0, -Math.PI / 2, 0, g); }, { small: true, name: 'mug' });
const slate = (x, y, z, ry, lit = 0x1c3b52) => thing(x, y + 0.007, z, ry, [['box', [0.13, 0.006, 0.09], [0, 0, 0], 900]], g => { soft(0.26, 0.012, 0.18, 0, 0, 0, mDark, 0.005, 1, g); put(new THREE.PlaneGeometry(0.23, 0.15), 0, 0.0065, 0, new THREE.MeshBasicMaterial({ color: lit }), 0, -Math.PI / 2, 0, g); }, { small: true, name: 'slate' });
const loose = (w, h, d, x, y, z, ry, m, dens = 200, r = 0.02, name = 'thing') => thing(x, y, z, ry, [['box', [w / 2, h / 2, d / 2], [0, 0, 0], dens]], g => soft(w, h, d, 0, 0, 0, m, r, 0.5, g), { name });
const GL = new GLTFLoader(), model = (n, x, y, z, ry = 0, sc = 1, par = room) => GL.load(BASE + 'm/' + n + '.glb', g => { const o = g.scene; o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(sc); par.add(o); }, undefined, () => { });
// what people use and leave: a table with the end of a meal on it, a corner to sit in, a job half done
{ const tx0 = 4.1, tz = 4.0; soft(2.5, 0.06, 1.15, tx0, 0.74, tz, mDark, 0.03); soft(0.5, 0.7, 0.4, tx0, 0.36, tz, mTrim, 0.08); shade(tx0, tz, 3.4, 2.0, 0.5); fix(1.25, 0.03, 0.575, tx0, 0.74, tz); fix(0.25, 0.355, 0.2, tx0, 0.355, tz);
  chair(tx0 - 0.7, tz - 1.05, Math.PI + 0.25, mSeat); chair(tx0 + 0.6, tz - 1.1, Math.PI - 0.1, mSeat); chair(tx0 - 0.5, tz + 1.05, 0.1, mSeat); chair(tx0 + 1.85, tz + 0.2, -Math.PI / 2 + 0.3, mSeat);
  thing(tx0 + 0.1, 0.77, tz, 0.4, [['cyl', [0.03, 0.13], [0, 0.03, 0], 500]], g => model('wooden_bowl_01', 0, 0, 0, 0, 1, g), { name: 'bowl' });
  for (const [dx, dz, c] of [[0.04, 0.02, 0xc8402a], [0.14, -0.04, 0xd9a520], [0.07, 0.1, 0x7a9a2e], [0.17, 0.06, 0xc8402a]]) thing(tx0 + dx, 0.87, tz + dz, 0, [['ball', [0.038], [0, 0, 0], 700]], g => put(new THREE.SphereGeometry(0.038, 12, 10), 0, 0, 0, cloth(c, null, null, { roughness: 0.6 }), 0, 0, 0, g), { small: true, name: 'fruit', spin: 2 });
  mug(tx0 - 0.7, 0.77, tz - 0.3); mug(tx0 + 0.75, 0.77, tz - 0.32, 0x5f7486); mug(tx0 - 0.45, 0.77, tz + 0.35, 0xc9b28a); slate(tx0 - 0.95, 0.77, tz - 0.02, 0.4); slate(tx0 + 0.55, 0.77, tz + 0.3, -0.25, 0x2c4a2e); }
{ soft(4.2, 0.36, 0.85, -4.7, 0.18, 5.5, mHous, 0.06); soft(0.85, 0.36, 2.0, -6.5, 0.18, 4.1, mHous, 0.06); for (let k = 0; k < 3; k++) { soft(1.36, 0.16, 0.8, -6.08 + k * 1.38, 0.44, 5.5, mPad, 0.07); soft(1.36, 0.6, 0.18, -6.08 + k * 1.38, 0.8, 5.84, mPad, 0.08, 0.7, room, 0, 0.14); }
  for (let k = 0; k < 2; k++) { soft(0.8, 0.16, 0.98, -6.5, 0.44, 3.6 + k * 1.0, mPad, 0.07); soft(0.18, 0.6, 0.98, -6.84, 0.8, 3.6 + k * 1.0, mPad, 0.08); }
  fix(2.1, 0.26, 0.425, -4.7, 0.26, 5.5); fix(0.425, 0.26, 1.0, -6.5, 0.26, 4.1); fix(2.1, 0.3, 0.09, -4.7, 0.8, 5.84, 0, 0.14); fix(0.09, 0.3, 1.0, -6.84, 0.8, 4.1);
  loose(0.42, 0.4, 0.14, -5.4, 0.75, 5.55, 0.5, mRust, 60, 0.06, 'cushion'); loose(0.4, 0.38, 0.14, -6.45, 0.74, 3.5, 1.3, mTeal, 60, 0.06, 'cushion');
  soft(1.3, 0.05, 0.75, -4.9, 0.4, 4.15, mDark, 0.02, 1, room, 0.08); soft(0.4, 0.38, 0.4, -4.9, 0.19, 4.15, mTrim, 0.06); fix(0.65, 0.025, 0.375, -4.9, 0.4, 4.15, 0.08); fix(0.2, 0.19, 0.2, -4.9, 0.19, 4.15);
  model('potted_plant_04', -2.35, 0, 5.5, 0.7, 3); model('potted_plant_04', 6.4, 0, 5.4, 2.1, 3.4); fixCyl(0.25, 0.2, -2.35, 0.25, 5.5); fixCyl(0.28, 0.22, 6.4, 0.28, 5.4);
  shade(-4.7, 5.4, 4.8, 1.5, 0.5); shade(-6.5, 4.1, 1.4, 2.6, 0.5); shade(-4.9, 4.15, 1.8, 1.2, 0.45); shade(-2.35, 5.5, 0.9, 0.9, 0.4); shade(6.4, 5.4, 0.9, 0.9, 0.4);
  mug(-4.55, 0.425, 3.9, 0x8a4b3a); mug(-4.75, 0.425, 4.38); slate(-5.3, 0.425, 3.98, 0.7, 0x3a2f52); for (const [k, c] of [[0, 0x6d3b30], [1, 0x2f4a5c], [2, 0x8a7a4a]]) loose(0.24, 0.035, 0.17, -4.42, 0.4435 + k * 0.036, 4.12, 0.3 * k - 0.4, cloth(c), 500, 0.006, 'book'); }
{ const red = cloth(0x7a3b2e, 'metal_plate_d', 'metal_plate_n', { roughness: 0.6, metalness: 0.3 }); loose(0.5, 0.22, 0.24, 6.3, 0.111, -2.6, 0.4, red, 700, 0.02, 'toolbox'); loose(0.6, 0.02, 0.5, 5.4, 0.011, -2.5, 0.3, mHous, 900, 0.006, 'panel'); loose(0.2, 0.03, 0.03, 5.45, 0.037, -2.5, 1.1, mTrim, 2500, 0.01, 'spanner');
  put(new THREE.TorusGeometry(0.16, 0.02, 8, 24), 6.5, 0.022, -3.4, cloth(0x1f1f1f), 0, Math.PI / 2); for (const [x, z, w, d, a] of [[0, 4.6, 2.2, 2.6, 0.2], [0, 2.4, 2.0, 3.0, 0.16], [-2.5, 0.8, 5, 1.6, 0.13], [2.5, 0.8, 5, 1.6, 0.13], [0, -3.6, 9, 1.6, 0.1]]) shade(x, z, w, d, a); }
{ const c = document.createElement('canvas'); c.width = 512; c.height = 340; const g = c.getContext('2d'); g.fillStyle = '#efe9dc'; g.fillRect(0, 0, 512, 340); g.fillStyle = '#3b3530'; g.font = '700 26px system-ui'; g.fillText('WATCH BILL', 24, 44); g.font = '500 19px system-ui';
  [['ALPHA  0000-0800', 'Okafor · Sato · Brandt'], ['BRAVO  0800-1600', 'Lindqvist · Marek · you'], ['CHARLIE 1600-2400', 'Ibarra · Devlin'], ['', ''], ['Galley duty', 'Devlin (again)'], ['Scrubber B filter', 'due Thursday'], ['Movie night', 'Quarters, 2100']].forEach(([a, b], i) => { g.fillStyle = '#6a5f55'; g.fillText(a, 24, 86 + i * 34); g.fillStyle = '#2a2622'; g.fillText(b, 250, 86 + i * 34); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; soft(1.3, 0.9, 0.04, 2.6, 1.7, D - 0.1, mTrim, 0.02); put(new THREE.PlaneGeometry(1.2, 0.8), 2.6, 1.7, D - 0.125, new THREE.MeshStandardMaterial({ map: t, roughness: 1 }), Math.PI); }
// you: a capsule that walks, pushes what is loose and is stopped by what is not; in the headset a ball on each hand
const pBody = phys.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0.8, 3.5)), pCol = phys.createCollider(RAPIER.ColliderDesc.capsule(0.5, 0.28), pBody), kcc = phys.createCharacterController(0.02);
kcc.enableAutostep(0.2, 0.1, false); kcc.enableSnapToGround(0.3); kcc.setApplyImpulsesToDynamicBodies(true); kcc.setCharacterMass(75);
const fists = [0, 1].map(() => { const b = phys.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -5, 0)); phys.createCollider(RAPIER.ColliderDesc.ball(0.06), b); return b; });

// ---- boards: a canvas you point at; each draw lists its own buttons ----
const PW = 1024, PH = 640, panels = [], C = { ok: '#7fe0a8', dim: '#6f8799', txt: '#cfe6f5', warn: '#ffc857', bad: '#ff5c5c', blue: '#6fc3ff', bg: '#04090d', btn: '#12324a', on: '#1f7a4a', red: '#7a1f1f' };
class Panel {
  constructor(id, title, w, draw, wired) { this.id = id; this.title = title; this.draw = draw; this.wired = wired; this.btns = []; this.cv = document.createElement('canvas'); this.cv.width = PW; this.cv.height = PH; this.g = this.cv.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4; this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, w * PH / PW), new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false })); this.mesh.userData.panel = this; this.glow = new THREE.PointLight(0x8fc8ff, 0, w > 2 ? 8 : 5, 1.7); this.glow.position.set(0, 0.05, w > 2 ? 0.9 : 0.55); this.mesh.add(this.glow); this.lit = 0; this.lvl = 0; panels.push(this); }
  text(s, x, y, col = C.txt, size = 22, align = 'left') { const g = this.g; g.font = '600 ' + size + 'px ui-monospace, Menlo, Consolas, monospace'; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); }
  bar(x, y, w, h, f, col = C.ok) { const g = this.g; g.fillStyle = '#0c1820'; g.fillRect(x, y, w, h); g.fillStyle = col; g.fillRect(x, y, w * Math.max(0, Math.min(1, f)), h); g.strokeStyle = '#24404f'; g.strokeRect(x + 0.5, y + 0.5, w, h); }
  btn(label, x, y, w, h, fn, col = C.btn) { const g = this.g; g.fillStyle = col; g.fillRect(x, y, w, h); g.strokeStyle = '#3d6a86'; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2); this.text(label, x + w / 2, y + h / 2 + 1, '#eaf6ff', Math.min(20, h * 0.5), 'center'); this.btns.push({ label, x, y, w, h, fn }); }
  kv(k, v, x, y, col = C.txt, w = 300) { this.text(k, x, y, C.dim, 20); this.text(v, x + w, y, col, 22, 'right'); }
  redraw() { const g = this.g; this.btns.length = 0; g.fillStyle = C.bg; g.fillRect(0, 0, PW, PH);
    if (!this.wired && !S.eq.consoles.run) { this.text('NO POWER', PW / 2, PH / 2, '#33414c', 54, 'center'); this.tex.needsUpdate = true; this.lit = 0; return; }
    const worst = Math.max(0, ...Object.keys(S.alarm).filter(a => !S.alarm[a].ack).map(a => ALARMS[a].lvl)); g.fillStyle = worst >= 4 ? '#5a1010' : worst >= 2 ? '#4a3a08' : '#0b2230'; g.fillRect(0, 0, PW, 54); this.lit = 1; this.lvl = worst;
    this.text(this.title, 18, 28, '#eaf6ff', 28); this.text(clock(S.t), PW - 18, 28, C.dim, 22, 'right'); this.draw(this); this.tex.needsUpdate = true; }
  press(u, v) { const x = u * PW, y = (1 - v) * PH, b = this.btns.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h); if (!b) return false; b.fn(); tone(880, 0.05, 0.03, 'sine'); this.redraw(); return true; }
}
const clock = t => { const d = Math.floor(t / 86400), h = Math.floor(t / 3600) % 24, m = Math.floor(t / 60) % 60, s = Math.floor(t) % 60, p = n => String(n).padStart(2, '0'); return 'MET ' + d + '/' + p(h) + ':' + p(m) + ':' + p(s); };
const kW = w => (w / 1000).toFixed(0) + ' kW', kPa = p => (p / 1000).toFixed(1), degC = k => (k - 273.15).toFixed(0), km = m => (m / 1000).toFixed(m < 1e4 ? 2 : m < 1e5 ? 1 : 0), rd = id => SIM.read(S, id), tog = v => v ? 0 : 1;
const ab = id => ({ running: 'RUN', off: 'OFF', failed: 'FAIL', tripped: 'TRIP', open: 'OPEN', 'no power': 'DEAD' })[rd('st.' + id)], state = id => rd('st.' + id), scol = s => s === 'running' ? C.ok : s === 'off' ? C.dim : C.bad;

const pPower = new Panel('power', 'ELECTRICAL POWER AND REACTOR', 1.5, P => { const x = S.rx;
  P.text('REACTOR', 18, 84, C.blue, 22); P.kv('Control rods', (x.rods * 100).toFixed(0) + ' %', 18, 116); P.bar(18, 132, 300, 12, x.rods, C.blue); P.kv('Core', x.Tc.toFixed(0) + ' K', 18, 166, x.Tc > 1150 ? C.bad : C.txt); P.bar(18, 182, 300, 12, x.Tc / SIM.RX.melt, x.Tc > 1150 ? C.bad : C.warn);
  P.kv('Fission', kW(x.Pf + x.Pd), 18, 216); P.kv('Available', kW(x.pe), 18, 246); P.kv('Delivered', kW(x.used), 18, 276); P.kv('Efficiency', (x.eta * 100).toFixed(0) + ' %', 18, 306); P.kv('State', x.health <= 0 ? 'DAMAGED' : x.scram ? 'SCRAMMED' : x.auto ? 'AUTO' : 'MANUAL', 18, 336, x.scram ? C.bad : C.ok);
  P.btn('SCRAM', 18, 362, 145, 50, () => cmd('rx.scram'), C.red); P.btn('RESET', 173, 362, 145, 50, () => cmd('rx.reset')); P.btn(x.auto ? 'AUTO ON' : 'AUTO OFF', 18, 420, 145, 44, () => cmd('rx.auto', tog(x.auto)), x.auto ? C.on : C.btn);
  P.btn('RODS -', 173, 420, 68, 44, () => cmd('rx.rods', x.rods - 0.05)); P.btn('RODS +', 250, 420, 68, 44, () => cmd('rx.rods', x.rods + 0.05)); P.btn(x.gen ? 'CONVERTER ON BUS' : 'CONVERTER OFF BUS', 18, 472, 300, 40, () => cmd('rx.gen', tog(x.gen)), x.gen ? C.on : C.btn);
  P.text('SOURCES', 350, 84, C.blue, 22); P.kv('Solar', kW(S.sol.p) + (S.orb.sun ? ' sun' : ' eclipse'), 350, 116, C.txt, 260); const soc = S.bat.e / BAT.cap; P.kv('Battery', (soc * 100).toFixed(0) + ' %  ' + (S.bat.p >= 0 ? '+' : '') + kW(S.bat.p), 350, 146, soc < 0.2 ? C.bad : C.txt, 260); P.bar(350, 162, 260, 12, soc, soc < 0.2 ? C.bad : C.ok);
  P.text('BUSES', 350, 204, C.blue, 22); 'ABE'.split('').forEach((b, i) => P.kv('Bus ' + b, S.bus[b].live ? kW(S.bus[b].load) : 'DEAD', 350, 236 + i * 30, S.bus[b].live ? C.txt : C.bad, 260)); P.kv('Total', kW(rd('eps.load')), 350, 326, C.txt, 260);
  ['AB', 'AE', 'BE'].forEach((t, i) => P.btn('TIE ' + t, 350 + i * 90, 362, 82, 44, () => cmd('tie.set', t, tog(S.tie[t])), S.tie[t] ? C.on : C.btn));
  const ids = Object.keys(EQUIP), n = 12, pages = Math.ceil(ids.length / n); G.page = (G.page + pages) % pages; P.text('BREAKERS ' + (G.page + 1) + '/' + pages, 640, 84, C.blue, 22); P.btn('<', 900, 66, 50, 36, () => G.page--); P.btn('>', 958, 66, 50, 36, () => G.page++);
  ids.slice(G.page * n, G.page * n + n).forEach((id, i) => { const y = 122 + i * 42, st = state(id), e = S.eq[id]; P.text(EQUIP[id].name.slice(0, 22), 640, y, C.txt, 17); P.text(st === 'running' ? (e.w / 1000).toFixed(1) : st, 905, y, scol(st), 17, 'right');
    P.btn(e.trip ? 'RESET' : e.on ? 'OFF' : 'ON', 914, y - 17, 94, 34, () => e.trip ? cmd('brk.close', id) : cmd(e.on ? 'eq.off' : 'eq.on', id), e.trip ? C.red : e.on ? C.on : C.btn); });
});
const pLife = new Panel('life', 'LIFE SUPPORT AND COMPARTMENTS', 1.5, P => {
  ['', 'kPa', 'O2', 'CO2 Pa', 'C', 'state'].forEach((h, i) => P.text(h, [18, 250, 330, 430, 500, 530][i], 78, C.dim, 18, i && i < 5 ? 'right' : 'left'));
  Object.keys(COMPS).forEach((c, i) => { const y = 112 + i * 44, a = SIM.air(S, c), x = S.comp[c], hz = SIM.hazard(S, c), d = c === 'spine' ? null : c === 'lock' ? 'dock-lock' : c + '-spine';
    P.text(COMPS[c].name, 18, y, C.txt, 20); P.text(kPa(a.P), 250, y, a.P < 95e3 && c !== 'lock' ? C.bad : C.txt, 20, 'right'); P.text(kPa(a.o2), 330, y, a.o2 < 19e3 ? C.bad : C.txt, 20, 'right'); P.text(a.co2.toFixed(0), 430, y, a.co2 > 700 ? C.warn : C.txt, 20, 'right'); P.text(degC(a.T), 500, y, a.T > 308 ? C.warn : C.txt, 20, 'right');
    P.text(x.fire > 0 ? 'FIRE' : x.breach > 0 ? 'BREACH' : hz ? hz.toUpperCase() : 'ok', 530, y, x.fire > 0 || x.breach > 0 || hz ? C.bad : C.ok, 20);
    if (d) P.btn(S.door[d].open ? 'DOOR OPEN' : 'DOOR SHUT', 640, y - 18, 130, 36, () => { const r = cmd(S.door[d].open ? 'door.close' : 'door.open', d); if (!r.ok) flash(r.err); }, S.door[d].open ? C.on : C.btn);
    if (x.fire > 0) P.btn('SUPPRESS ' + x.bottles, 780, y - 18, 118, 36, () => cmd('fire.suppress', c), C.red); if (x.breach > 0) P.btn('PATCH', 906, y - 18, 100, 36, () => cmd('patch', c), C.red); });
  const M = S.atm; [['Nitrogen', M.n2, 800], ['Reserve O2', M.o2, 300], ['Water', M.h2o, 2000]].forEach(([k, v, m], i) => { P.kv(k, v.toFixed(0) + ' kg', 18 + i * 250, 488, v < m / 10 ? C.bad : C.txt, 220); P.bar(18 + i * 250, 504, 220, 10, v / m); });
  P.kv('O2 generator', (M.oga * 1000).toFixed(2) + ' mmol/s', 770, 488, scol(state('oga')), 236); P.kv('Scrubbers', ab('cdraA') + ' / ' + ab('cdraB'), 770, 518, state('cdraA') === 'running' && state('cdraB') === 'running' ? C.ok : C.warn, 236);
  P.btn(M.auto ? 'AIR CONTROL AUTO' : 'AIR CONTROL MANUAL', 18, 560, 250, 50, () => cmd('atm.auto', tog(M.auto)), M.auto ? C.on : C.btn); P.btn(M.inhibit ? 'MAKE-UP INHIBITED: RESET' : 'MAKE-UP NORMAL', 280, 560, 340, 50, () => cmd('atm.reset'), M.inhibit ? C.red : C.btn); P.btn(M.o2valve ? 'RESERVE O2 OPEN' : 'RESERVE O2 SHUT', 632, 560, 240, 50, () => cmd('atm.o2valve', tog(M.o2valve)), M.o2valve ? C.on : C.btn);
});
const pEng = new Panel('eng', 'COOLANT, ORBIT AND AIRLOCK', 1.5, P => { const e = SIM.elements(S), L = S.lt, a = SIM.air(S, 'lock');
  P.text('COOLANT', 18, 84, C.blue, 22); P.kv('Loop', L.T.toFixed(1) + ' K', 18, 116, L.T > 300 ? C.bad : C.txt); P.kv('Radiating', kW(L.q), 18, 146); P.kv('Pumps A / B', ab('lt.pumpA') + ' / ' + ab('lt.pumpB'), 18, 176, state('lt.pumpA') === 'running' && state('lt.pumpB') === 'running' ? C.ok : C.bad);
  P.kv('Radiator out', (L.rad * 100).toFixed(0) + '% of ' + (L.health * 100).toFixed(0) + '%', 18, 206); P.btn('-', 18, 224, 60, 40, () => cmd('rad.set', 'lt', L.rad - 0.1)); P.btn('+', 86, 224, 60, 40, () => cmd('rad.set', 'lt', L.rad + 0.1));
  P.kv('Reactor loop', S.ht.T.toFixed(0) + ' K', 18, 296); P.kv('Radiating', kW(S.ht.q), 18, 326); P.kv('Primaries A / B', ab('rx.pumpA') + ' / ' + ab('rx.pumpB'), 18, 356, state('rx.pumpA') === 'running' && state('rx.pumpB') === 'running' ? C.ok : C.bad);
  P.text('ORBIT', 370, 84, C.blue, 22); P.kv('Altitude', km(e.alt) + ' km', 370, 116, e.alt < 350e3 ? C.bad : C.txt, 280); P.kv('Apo / peri km', km(e.apo) + ' / ' + km(e.peri), 370, 146, C.txt, 280); P.kv('Period', (e.period / 60).toFixed(1) + ' min', 370, 176, C.txt, 280);
  P.kv('Speed', e.speed.toFixed(0) + ' m/s', 370, 206, C.txt, 280); P.kv('Over', Math.abs(e.lat).toFixed(1) + (e.lat < 0 ? ' S ' : ' N ') + Math.abs(e.lon).toFixed(1) + (e.lon < 0 ? ' W' : ' E'), 370, 236, C.txt, 280); P.kv('Sun', S.orb.sun ? 'daylight' : 'eclipse', 370, 266, C.txt, 280);
  P.kv('Propellant', S.prop.kg.toFixed(0) + ' kg', 370, 296, C.txt, 280); P.kv('Burn remaining', S.prop.dv.toFixed(2) + ' m/s', 370, 326, S.prop.dv ? C.warn : C.txt, 280);
  [[-1, 'BURN -1.0'], [-0.5, 'BURN -0.5'], [0.5, 'BURN +0.5'], [1, 'BURN +1.0']].forEach(([dv, l], i) => P.btn(l, 370 + (i % 2) * 145, 350 + Math.floor(i / 2) * 52, 135, 44, () => cmd('burn', dv)));
  P.text('AIRLOCK', 700, 84, C.blue, 22); P.kv('Pressure', kPa(a.P) + ' kPa', 700, 116, C.txt, 300); P.kv('Cycle', S.alk.mode, 700, 146, S.alk.mode === 'idle' ? C.txt : C.warn, 300); const er = r => { if (!r.ok) flash(r.err); };
  P.btn('DEPRESS', 700, 170, 145, 48, () => er(cmd('lock.depress'))); P.btn('REPRESS', 855, 170, 145, 48, () => er(cmd('lock.repress'))); for (const [d, l, y] of [['lock-space', 'OUTER HATCH', 228], ['dock-lock', 'INNER DOOR', 284]]) P.btn(l + (S.door[d].open ? ' OPEN' : ' SHUT'), 700, y, 300, 48, () => er(cmd(S.door[d].open ? 'door.close' : 'door.open', d)), S.door[d].open ? C.on : C.btn);
  P.text('GRAVITY PLATING', 18, 420, C.blue, 22); Object.keys(COMPS).forEach((c, i) => P.btn(c.toUpperCase(), 18 + i * 124, 444, 116, 44, () => cmd(S.eq['grav.' + c].on ? 'eq.off' : 'eq.on', 'grav.' + c), S.eq['grav.' + c].run ? C.on : C.red));
  if (G.flash && G.t < G.flashT) P.text(G.flash, PW / 2, 590, C.bad, 24, 'center');
});
const flash = s => { G.flash = s; G.flashT = G.t + 4; tone(180, 0.2, 0.05); };
const selT = () => SIM.tracks(S).find(t => t.id === G.sel), icol = t => t.iff === 'foe' ? C.bad : t.iff === 'friend' ? C.ok : t.iff === 'own' ? C.blue : C.warn;
const pTraffic = new Panel('traffic', 'SENSORS AND TRAFFIC', 1.5, P => { const g = P.g, T = SIM.tracks(S), cx = 290, cy = 350, Rr = 270, rr = d => Rr * Math.min(1, Math.log10(Math.max(100, d) / 100) / 3.3);
  g.strokeStyle = '#1d4a5c'; g.lineWidth = 1.5; for (const d of [1e3, 1e4, 1e5]) { g.beginPath(); g.arc(cx, cy, rr(d), 0, 6.283); g.stroke(); P.text(d / 1000 + ' km', cx + 4, cy - rr(d) + 12, '#2f6f86', 14); } g.fillStyle = C.blue; g.fillRect(cx - 4, cy - 4, 8, 8);
  if (!S.eq.radar.run) P.text('RADAR ' + state('radar').toUpperCase(), cx, cy + 40, C.bad, 24, 'center');
  for (const t of T) { const c = S.con.find(k => k.id === t.id), a = Math.atan2(c.p[0], c.p[1]), r = rr(t.range), x = cx + Math.cos(a) * r, y = cy - Math.sin(a) * r; g.fillStyle = icol(t); g.beginPath(); g.arc(x, y, t.kind === 'hostile' || t.kind === 'ship' ? 7 : 4, 0, 6.283); g.fill(); if (t.id === G.sel) { g.strokeStyle = '#fff'; g.beginPath(); g.arc(x, y, 12, 0, 6.283); g.stroke(); } P.text('' + t.id, x + 10, y - 10, icol(t), 14); }
  P.text('TRACK      RANGE km   RATE m/s   TCA s   MISS m', 590, 82, C.dim, 15); T.slice(0, 9).forEach((t, i) => { const y = 112 + i * 40; P.btn('', 584, y - 18, 430, 36, () => { G.sel = t.id; }, t.id === G.sel ? '#1d4460' : '#0a1620');
    P.text(t.id + ' ' + (t.name || t.kind).slice(0, 9), 592, y, icol(t), 16); P.text(km(t.range), 760, y, C.txt, 16, 'right'); P.text(t.rate.toFixed(0), 850, y, C.txt, 16, 'right'); P.text(t.tca > 0 ? t.tca.toFixed(0) : '-', 920, y, C.txt, 16, 'right'); P.text(t.miss < 1e5 ? t.miss.toFixed(0) : '-', 1006, y, t.miss < 1000 && t.iff !== 'friend' ? C.bad : C.txt, 16, 'right'); });
  const s = selT(); P.btn(S.eq.radar.on ? 'RADAR ON' : 'RADAR OFF', 584, 490, 210, 50, () => cmd(S.eq.radar.on ? 'eq.off' : 'eq.on', 'radar'), S.eq.radar.run ? C.on : C.red);
  if (s && s.kind === 'ship') { if (s.st === 'hold') P.btn('CLEAR TO DOCK', 804, 490, 210, 50, () => cmd('dock.clear', s.id), C.on); else if (s.st === 'docked') P.btn('RELEASE', 804, 490, 210, 50, () => cmd('dock.release', s.id)); else P.text(s.st.toUpperCase(), 909, 515, C.ok, 20, 'center'); }
  P.text(T.length + ' tracks held', 584, 580, C.dim, 18);
});
const pTac = new Panel('tac', 'TACTICAL', 1.5, P => { const s = selT(), Z = S.laser;
  P.text('SELECTED', 18, 84, C.blue, 22); if (s) { P.text(s.id + '  ' + (s.name || s.kind).toUpperCase(), 18, 116, icol(s), 26); P.kv('Range', km(s.range) + ' km', 18, 150); P.kv('Closing', (-s.rate).toFixed(0) + ' m/s', 18, 180); P.kv('Strength', s.hp.toFixed(1), 18, 210); } else P.text('none: pick a track on SENSORS', 18, 116, C.dim, 20);
  P.kv('Coolant loop', S.lt.T.toFixed(1) + ' K', 18, 270, S.lt.T > 300 ? C.bad : C.txt); P.kv('Battery', (100 * S.bat.e / BAT.cap).toFixed(0) + ' %', 18, 300); P.kv('Reactor spare', kW(S.rx.pe - S.rx.used), 18, 330);
  P.text('LASER', 370, 84, C.blue, 22); P.text(state('laser') + (Z.firing ? '  FIRING' : ''), 470, 84, Z.firing ? C.bad : scol(state('laser')), 20); P.btn(S.eq.laser.on ? 'POWER ON' : 'POWER OFF', 370, 104, 150, 50, () => cmd(S.eq.laser.on ? 'eq.off' : 'eq.on', 'laser'), S.eq.laser.run ? C.on : C.btn);
  P.btn('TARGET ' + (Z.tgt || '-'), 530, 104, 150, 50, () => s && cmd('laser.target', s.id)); P.btn(Z.fire ? 'CEASE' : 'FIRE', 690, 104, 150, 50, () => cmd('laser.fire', tog(Z.fire)), Z.fire ? C.red : C.btn);
  ['pdc1', 'pdc2'].forEach((id, i) => { const g = S.pdc[id], y = 190 + i * 120; P.text(id === 'pdc1' ? 'CANNON 1' : 'CANNON 2', 370, y, C.blue, 22); P.text(state(id) + (g.firing ? '  FIRING' : g.hot ? '  HOT' : ''), 500, y, g.firing || g.hot ? C.bad : scol(state(id)), 20); P.text(g.rounds.toFixed(0) + ' rds', 1006, y, g.rounds < 300 ? C.bad : C.txt, 20, 'right');
    P.btn(S.eq[id].on ? 'POWER ON' : 'POWER OFF', 370, y + 20, 150, 50, () => cmd(S.eq[id].on ? 'eq.off' : 'eq.on', id), S.eq[id].run ? C.on : C.btn); P.btn('TARGET ' + (g.tgt || '-'), 530, y + 20, 150, 50, () => s && cmd('pdc.target', id, s.id)); P.btn(g.fire ? 'CEASE' : 'FIRE', 690, y + 20, 150, 50, () => cmd('pdc.fire', id, tog(g.fire)), g.fire ? C.red : C.btn); P.bar(850, y + 36, 156, 16, g.heat / 12, g.hot ? C.bad : C.warn); });
  P.text('INTERCEPTORS', 370, 440, C.blue, 22); P.text(S.icp.n + ' left', 560, 440, S.icp.n < 3 ? C.bad : C.txt, 20); P.btn('LAUNCH AT SELECTED', 370, 460, 310, 54, () => s && cmd('icp.launch', s.id), C.red);
  P.btn('EVERYTHING ON SELECTED', 18, 540, 330, 60, () => { if (!s) return; for (const w of ['laser', 'pdc1', 'pdc2']) cmd('eq.on', w); cmd('laser.target', s.id); cmd('laser.fire', 1); for (const g of ['pdc1', 'pdc2']) { cmd('pdc.target', g, s.id); cmd('pdc.fire', g, 1); } }, C.red);
  P.btn('CEASE ALL', 370, 540, 310, 60, () => { cmd('laser.fire', 0); cmd('pdc.fire', 'pdc1', 0); cmd('pdc.fire', 'pdc2', 0); });
});
const SAY = { shed: e => 'Loads shed: ' + e.ids.length + ' breakers tripped', 'rx.scram': e => 'REACTOR SCRAM (' + e.why + ')', 'rx.damage': () => 'CORE DAMAGE', trip: e => EQUIP[e.id].name + ' tripped: ' + e.why, fail: e => (EQUIP[e.id] ? EQUIP[e.id].name : e.id) + ' FAILED', repaired: e => (EQUIP[e.id] ? EQUIP[e.id].name : e.id) + ' repaired', breach: e => 'Hull breach, ' + COMPS[e.comp].name, hit: e => 'IMPACT: ' + COMPS[e.comp].name + ' holed', fire: e => 'Fire, ' + COMPS[e.comp].name, 'fire.out': e => 'Fire out, ' + COMPS[e.comp].name, depress: e => 'Rapid depressurisation, doors closing', kill: e => 'Track ' + e.id + ' (' + e.kind + ') destroyed by ' + e.by, launch: e => 'Hostile launched missile, track ' + e.id, 'ship.hold': e => (e.name || 'Ship') + ' holding at 500 m, wants clearance', 'ship.docked': e => (e.name || 'Ship') + ' docked', burn: e => 'Burn ' + e.dv + ' m/s started', 'burn.done': () => 'Burn complete', 'lock.vacuum': () => 'Airlock at vacuum', 'lock.equal': () => 'Airlock equalised', alarm: e => (['', 'Advisory', 'Caution', 'WARNING', 'EMERGENCY'][e.lvl]) + ': ' + ALARMS[e.id].text, 'crew.down': e => e.name.toUpperCase() + ' IS DOWN in ' + COMPS[e.comp].name + ' (' + e.why + ')', 'crew.up': e => e.name + ' is back up', patched: e => COMPS[e.comp].name + ' patched', suppress: e => 'Suppression discharged, ' + COMPS[e.comp].name };
const pStatus = new Panel('status', 'STATION STATUS', 3.2, P => { const e = SIM.elements(S), ops = SIM.air(S, 'ops');
  P.kv('Altitude', km(e.alt) + ' km', 18, 90, C.txt, 290); P.kv('Reactor', kW(S.rx.pe) + (S.rx.scram ? ' SCRAM' : ''), 18, 122, S.rx.scram ? C.bad : C.txt, 290); P.kv('Load', kW(rd('eps.load')), 18, 154, C.txt, 290); P.kv('Battery', (100 * S.bat.e / BAT.cap).toFixed(0) + ' %', 18, 186, C.txt, 290);
  P.kv('Ops air', kPa(ops.P) + ' kPa  ' + degC(ops.T) + ' C', 18, 218, C.txt, 290); P.kv('Coolant', S.lt.T.toFixed(1) + ' K', 18, 250, C.txt, 290); P.kv('Tracks', '' + rd('def.tracks'), 18, 282, C.txt, 290); P.kv('Crew aboard', Object.keys(S.crew).length + (rd('crew.down') ? '  ' + rd('crew.down') + ' DOWN' : ''), 18, 314, rd('crew.down') ? C.bad : C.txt, 290);
  P.text('CLOCK RATE', 18, 372, C.blue, 20); [1, 10, 60, 600].forEach((w, i) => P.btn(w + 'x', 18 + i * 76, 392, 68, 48, () => { G.warp = w; }, G.warp === w ? C.on : C.btn));
  P.text('LOG', 360, 84, C.blue, 20); S.log.filter(e => SAY[e.k]).slice(-15).reverse().forEach((e, i) => P.text(clock(e.t).slice(4) + '  ' + SAY[e.k](e).slice(0, 44), 360, 114 + i * 34, e.k === 'alarm' && e.lvl >= 3 || e.k === 'hit' || e.k === 'fail' ? C.bad : C.txt, 18));
}, true);
const DRILL = { 'HULL BREACH': () => SIM.breach(S, pick(['ops', 'eng', 'hab', 'med', 'dock']), 0.004 + Math.random() * 0.01), 'FIRE': () => SIM.ignite(S, pick(['eng', 'hab', 'med', 'dock', 'life'])), 'PUMP FAILURE': () => SIM.fail(S, pick(['lt.pumpA', 'lt.pumpB', 'rx.pumpA', 'rx.pumpB', 'cdraA', 'oga'])),
  'DEBRIS': () => SIM.spawn(S, 'debris', { r: 0.3, mass: 30 + Math.random() * 60, cat: true, hit: 1500, v: [0, -6 - Math.random() * 6, (Math.random() - 0.5) * 4] }), 'SHIP ARRIVAL': () => SIM.spawn(S, 'ship', { name: pick(['Tender', 'Hauler', 'Courier', 'Tug']) + ' ' + (2 + Math.floor(Math.random() * 30)), p: [(Math.random() - 0.5) * 4000, -9000, (Math.random() - 0.5) * 4000] }),
  'HOSTILE': () => { const a = Math.random() * 6.283; SIM.spawn(S, 'hostile', { p: [Math.sin(a) * 40e3, Math.cos(a) * 110e3, (Math.random() - 0.5) * 60e3], v: [0, 0, 0] }); } }, pick = a => a[Math.floor(Math.random() * a.length)];
const pAlarm = new Panel('alarm', 'ALARMS AND DRILLS', 3.2, P => { const A = Object.keys(S.alarm).sort((a, b) => ALARMS[b].lvl - ALARMS[a].lvl || S.alarm[b].t - S.alarm[a].t);
  if (!A.length) P.text('No alarms', 18, 100, C.ok, 24); A.slice(0, 10).forEach((id, i) => { const y = 92 + i * 40, a = ALARMS[id], k = S.alarm[id]; P.text(['', 'ADV', 'CAUT', 'WARN', 'EMER'][a.lvl], 18, y, a.lvl >= 3 ? C.bad : C.warn, 18); P.text(a.text.slice(0, 44), 84, y, k.ack ? C.dim : C.txt, 18); if (!k.ack) P.btn('ACK', 590, y - 16, 60, 32, () => cmd('alarm.ack', id)); });
  if (A.length > 10) P.text('+' + (A.length - 10) + ' more', 18, 500, C.dim, 18); P.btn('ACKNOWLEDGE ALL', 18, 540, 300, 60, () => { for (const id in S.alarm) cmd('alarm.ack', id); });
  P.btn('RESET ALL BREAKERS', 330, 540, 320, 60, () => { for (const id in S.eq) if (S.eq[id].trip) cmd('brk.close', id); }); P.btn('REPAIR ALL FAILED', 330, 472, 320, 60, () => { for (const id in S.eq) if (S.eq[id].failed) cmd('repair', id); for (const [id, o] of [['solar', S.sol], ['rad.lt', S.lt], ['rad.ht', S.ht], ['reactor', S.rx]]) if (o.health < 1) cmd('repair', id); });
  P.text('DRILLS', 690, 84, C.blue, 22); Object.keys(DRILL).forEach((k, i) => P.btn(k, 690, 106 + i * 70, 316, 58, () => DRILL[k](), '#3a2a12'));
}, true);

const PK = Object.keys(SIM.PROCS), pProc = new Panel('proc', 'PROCEDURES', 2.6, P => { const auto = SIM.procFor(S), id = G.proc || auto || 'dock', R = SIM.PROCS[id]; P.text(R.title, 18, 92, auto === id ? C.bad : C.blue, 30); P.text(G.proc ? 'browsing' : auto ? 'for the alarm showing' : 'nothing wrong: a routine one', 18, 126, C.dim, 18);
  R.steps.forEach((st, i) => { const y = 176 + i * 54, ok = st.done ? st.done(S) : null, words = st.text.split(' '); let line = '', n = 0; P.text(ok === null ? '-' : ok ? 'DONE' : 'TO DO', 18, y, ok === null ? C.dim : ok ? C.ok : C.warn, 20); for (const w of words) { if ((line + w).length > 62) { P.text(line, 110, y + n * 24 - 10, C.txt, 20); line = ''; n++; } line += w + ' '; } P.text(line, 110, y + (n ? n * 24 - 10 : 0), C.txt, 20); });
  P.btn('<', 700, 66, 60, 44, () => { G.proc = PK[(PK.indexOf(id) + PK.length - 1) % PK.length]; }); P.btn('>', 768, 66, 60, 44, () => { G.proc = PK[(PK.indexOf(id) + 1) % PK.length]; }); P.btn('FOLLOW ALARMS', 836, 66, 172, 44, () => { G.proc = null; }, G.proc ? C.btn : C.on); P.text('The whole manual: /station/manual', 18, 612, C.dim, 16);
}, true);
// consoles stand in an arc facing the windows; the two boards hang on the side walls
[pPower, pLife, pEng, pTraffic, pTac].forEach((P, i) => { const x = (i - 2) * 2.5, z = -1.4 + Math.abs(i - 2) * 0.55, ry = -(i - 2) * 0.22, g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; room.add(g);
  soft(1.85, 0.82, 0.72, 0, 0.41, -0.1, mHous, 0.07, 1, g); soft(1.9, 0.05, 0.8, 0, 0.845, -0.08, mDark, 0.02, 1, g); soft(1.7, 0.07, 0.12, 0, 0.9, 0.28, mSeat, 0.03, 0.3, g); soft(1.68, 1.1, 0.1, 0, 1.33, -0.21, mHous, 0.04, 1, g, 0, -0.3);
  P.mesh.position.set(0, 1.33, -0.15); P.mesh.rotation.x = -0.3; g.add(P.mesh); shade(x, z - 0.1, 2.6, 1.5, 0.5, ry); const c = Math.cos(ry), sn = Math.sin(ry), at = (lx, lz) => [x + lx * c + lz * sn, z - lx * sn + lz * c];
  fix(0.95, 0.435, 0.4, at(0, -0.08)[0], 0.435, at(0, -0.08)[1], ry); fix(0.84, 0.55, 0.06, at(0, -0.22)[0], 1.33, at(0, -0.22)[1], ry, -0.3); fix(0.85, 0.04, 0.06, at(0, 0.28)[0], 0.9, at(0, 0.28)[1], ry);
  chair(...at([0.3, -0.1, 0.5, 0.1, -0.3][i], 1.15), ry + [0.5, -0.2, 0.9, 0.15, -0.6][i]); if (i === 1) mug(at(-0.7, 0.12)[0], 0.87, at(-0.7, 0.12)[1], 0x5f7486); if (i === 4) slate(at(0.6, 0.1)[0], 0.87, at(0.6, 0.1)[1], ry + 0.3, 0x2c4a2e);
  if (i === 3) put(new THREE.PlaneGeometry(0.09, 0.09), 0.72, 0.9, 0.345, new THREE.MeshBasicMaterial({ color: 0xa89a50 }), 0, 0, 0.08, g); });
pProc.mesh.position.set(-4.7, 2.05, D - 0.13); pProc.mesh.rotation.y = Math.PI; room.add(pProc.mesh); soft(2.74, 1.76, 0.05, -4.7, 2.05, D - 0.1, mTrim, 0.02);
pStatus.mesh.position.set(-W + 0.07, 1.75, 1.2); pStatus.mesh.rotation.y = Math.PI / 2; room.add(pStatus.mesh); pAlarm.mesh.position.set(W - 0.07, 1.75, 1.2); pAlarm.mesh.rotation.y = -Math.PI / 2; room.add(pAlarm.mesh);

// ---- pointing and pressing ----
const veil = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthTest: false, depthWrite: false })); veil.position.z = -0.12; veil.renderOrder = 999; camera.add(veil);
const ray = new THREE.Raycaster(), cursor = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); cursor.visible = false; scene.add(cursor); ray.far = 9;
const meshes = panels.map(p => p.mesh), _o = new THREE.Vector3(), _d = new THREE.Vector3(), _m = new THREE.Matrix4();
function aimFrom(obj) { if (obj === camera) { camera.getWorldPosition(_o); camera.getWorldDirection(_d); } else { _m.identity().extractRotation(obj.matrixWorld); _o.setFromMatrixPosition(obj.matrixWorld); _d.set(0, 0, -1).applyMatrix4(_m); } ray.set(_o, _d); return ray.intersectObjects(meshes, false)[0]; }
function shove(k = 1.4) { const hit = phys.castRay(new RAPIER.Ray(_o, _d), 2.6, true, undefined, undefined, pCol); if (!hit) return false; const b = hit.collider.parent(); if (!b || !b.isDynamic()) return false; const f = Math.min(b.mass(), 25) * k; b.applyImpulseAtPoint({ x: _d.x * f, y: _d.y * f + f * 0.15, z: _d.z * f }, { x: _o.x + _d.x * hit.timeOfImpact, y: _o.y + _d.y * hit.timeOfImpact, z: _o.z + _d.z * hit.timeOfImpact }, true); return true; }
function grab(k, o, d) { if (G.held[k]) { G.held[k] = null; return false; } let T = null; if (d) { const hit = phys.castRay(new RAPIER.Ray(o, d), 2.2, true, undefined, undefined, pCol), b = hit && hit.collider.parent(); T = b && things.find(t => t.b === b); } else { const pr = phys.projectPoint(o, true, undefined, undefined, pCol), b = pr && Math.hypot(pr.point.x - o.x, pr.point.y - o.y, pr.point.z - o.z) < 0.14 && pr.collider.parent(); T = b && things.find(t => t.b === b); }
  if (!T || G.held.includes(T)) return false; G.held[k] = T; T.b.wakeUp(); return true; }
function carry(dt) { for (let k = 0; k < 3; k++) { const T = G.held[k]; if (!T) continue; if (k === 2) { camera.getWorldPosition(_o); camera.getWorldDirection(_d); _o.addScaledVector(_d, T.name === 'chair' ? 1.0 : 0.6); _o.y -= T.name === 'chair' ? 1.3 : 0.15; } else hands[k].c.getWorldPosition(_o);
    const t = T.b.translation(), c = T.b.worldCom(), heavy = T.b.mass() > 8, ox = k === 2 ? t.x : c.x, oy = k === 2 ? t.y : c.y, oz = k === 2 ? t.z : c.z, g = heavy ? 6 : 18, cap = heavy ? 2.5 : 8, v = new THREE.Vector3((_o.x - ox) * g, heavy ? T.b.linvel().y : (_o.y - oy) * g, (_o.z - oz) * g).clampLength(0, cap);
    if (Math.hypot(_o.x - ox, _o.z - oz) > 1.6) { G.held[k] = null; continue; } T.b.wakeUp(); T.b.setLinvel(v, true); const w = T.b.angvel(); T.b.setAngvel({ x: w.x * 0.8, y: w.y * 0.8, z: w.z * 0.8 }, true); } }
function press(obj) { if (obj === camera && G.held[2]) { const T = G.held[2]; G.held[2] = null; camera.getWorldDirection(_d); const f = Math.min(T.b.mass(), 6) * 4; T.b.applyImpulse({ x: _d.x * f, y: _d.y * f + f * 0.2, z: _d.z * f }, true); return true; } if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { } } const h = aimFrom(obj); return h ? !!h.object.userData.panel.press(h.uv.x, h.uv.y) : shove(); }
const hands = [0, 1].map(i => { const c = renderer.xr.getController(i), h = { c, src: null }; rig.add(c); c.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, -0.03), new THREE.Vector3(0, 0, -2.5)]), new THREE.LineBasicMaterial({ color: 0x8fd0ff, transparent: true, opacity: 0.4 })));
  c.addEventListener('connected', e => { h.src = e.data; }); c.addEventListener('disconnected', () => { h.src = null; }); c.addEventListener('selectstart', () => { G.hand = i; press(c); }); c.addEventListener('squeezestart', () => { c.getWorldPosition(_o); grab(i, { x: _o.x, y: _o.y, z: _o.z }); }); c.addEventListener('squeezeend', () => { G.held[i] = null; }); return h; });

// ---- walking ----
const keys = new Set(); let yaw = 0, pitch = 0, snap = false;
addEventListener('keydown', e => { keys.add(e.code); if (e.code === 'KeyM') G.mute = !G.mute; if (e.code === 'KeyE' && G.mode === 'screen') { camera.getWorldPosition(_o); camera.getWorldDirection(_d); grab(2, { x: _o.x, y: _o.y, z: _o.z }, { x: _d.x, y: _d.y, z: _d.z }); } }); addEventListener('keyup', e => keys.delete(e.code));
addEventListener('mousemove', e => { if (document.pointerLockElement !== renderer.domElement) return; yaw -= e.movementX * 0.0022; pitch = Math.max(-1.4, Math.min(1.4, pitch - e.movementY * 0.0022)); });
renderer.domElement.addEventListener('mousedown', () => { if (G.mode !== 'screen') return; if (document.pointerLockElement !== renderer.domElement && !Q.has('nolock')) renderer.domElement.requestPointerLock(); else press(camera); });
function walk(dt) { let mx = 0, mz = 0, heading = yaw;
  if (renderer.xr.isPresenting) { for (const h of hands) { const g = h.src && h.src.gamepad; if (!g) continue; const ax = g.axes[2] || 0, ay = g.axes[3] || 0; if (h.src.handedness === 'left') { mx = ax; mz = ay; } else { if (Math.abs(ax) > 0.7) { if (!snap) { rig.rotation.y -= Math.sign(ax) * Math.PI / 6; snap = true; } } else if (Math.abs(ax) < 0.3) snap = false; } }
    heading = rig.rotation.y + new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y; }
  else { mx = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0); mz = (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0); rig.rotation.y = yaw; camera.rotation.x = pitch; camera.rotation.y = 0; }
  const p = rig.position, on = Math.abs(mx) + Math.abs(mz) >= 0.15, sp = on ? 2.4 * dt : 0, c = Math.cos(heading), s = Math.sin(heading); pBody.setTranslation({ x: p.x, y: pBody.translation().y, z: p.z }, true);
  kcc.computeColliderMovement(pCol, { x: (mx * c + mz * s) * sp, y: -2 * dt, z: (mz * c - mx * s) * sp }, undefined, undefined, k => k.parent() !== fists[0] && k.parent() !== fists[1]); const m = kcc.computedMovement(), t = pBody.translation(); pBody.setNextKinematicTranslation({ x: t.x + m.x, y: t.y + m.y, z: t.z + m.z }); p.x = t.x + m.x; p.z = t.z + m.z; }
let gNow = -9.81; const _v = new THREE.Vector3();
function physics(dt) { const g = S.eq['grav.ops'].run ? -9.81 : 0; if (g !== gNow) { gNow = g; phys.gravity = { x: 0, y: g, z: 0 }; for (const T of things) { T.b.wakeUp(); if (!g) { const m = T.b.mass() * 0.04; T.b.applyImpulse({ x: (Math.random() - 0.5) * m, y: Math.random() * m, z: (Math.random() - 0.5) * m }, true); } } }
  hands.forEach((h, i) => { if (renderer.xr.isPresenting && h.src) { h.c.getWorldPosition(_v); fists[i].setNextKinematicTranslation(_v); } else fists[i].setNextKinematicTranslation({ x: 0, y: -5, z: 0 }); });
  carry(dt); phys.timestep = Math.min(dt, 1 / 30) || 1 / 60; phys.step(); for (const T of things) { if (T.b.isSleeping()) continue; const t = T.b.translation(), r = T.b.rotation(); T.g.position.set(t.x, t.y, t.z); T.g.quaternion.set(r.x, r.y, r.z, r.w); if (T.sh) T.sh.position.set(t.x, T.sh.position.y, t.z); } }

// ---- things that happen on their own: traffic mostly, trouble now and then ----
function director(dt) { if (Q.has('quiet')) return; G.next -= dt * Math.min(G.warp, 10); if (G.next > 0) return; G.next = 300 + Math.random() * 420; const r = Math.random(); DRILL[r < 0.45 ? 'SHIP ARRIVAL' : r < 0.65 ? 'DEBRIS' : r < 0.8 ? 'PUMP FAILURE' : r < 0.88 ? 'FIRE' : r < 0.94 ? 'HULL BREACH' : 'HOSTILE'](); }

let last = 0, turn = 0, beep = 0;
function simulate(s) { SIM.step(S, s); }
function frame(ms) { const dt = Math.min(0.1, (ms - last) / 1000 || 0); last = ms; G.t += dt; G.acc += dt * G.warp; if (G.acc >= 0.25) { simulate(Math.min(G.acc, 20)); G.acc = 0; } director(dt); walk(dt); physics(dt); skyTick();
  const lit = S.eq['lights.ops'].run, red = Object.keys(S.alarm).some(a => ALARMS[a].lvl >= 4 && !S.alarm[a].ack), k = red ? 0.55 + 0.25 * Math.sin(G.t * 3) : 1; for (const l of lamps) { l.intensity = lit ? (red ? 4 * k : 1.3) : 0.2; l.color.setHex(red || !lit ? 0xff4030 : 0xffa860); } const xr = renderer.xr.isPresenting; for (const l of pools) l.visible = !xr, l.intensity = lit ? l.userData.k : 0; for (const l of lamps) l.visible = !xr; hemi.intensity = xr ? 0.2 : 0.09;   // the headset draws by the screens' light and a little more fill mCove.color.setHex(!lit ? 0x1a0808 : red ? 0xff5040 : 0x8a5a30).multiplyScalar(red ? k : 1); mGuide.color.setHex(red ? 0xff3020 : 0xffa040);
  for (const P of panels) { P.glow.intensity += ((P.lit ? (P.mesh.geometry.parameters.width > 2 ? 7 : 4) : 0) - P.glow.intensity) * Math.min(1, dt * 6); P.glow.color.setHex(P.lvl >= 4 ? 0xff7a6a : P.lvl >= 2 ? 0xd8c890 : 0x8fc8ff); }
  earthshine.intensity = 0.1 * Math.max(0, Math.min(1, 0.15 + 1.2 * sunDir.y));
  const me = S.crew.c0; veil.material.opacity += ((me ? Math.min(0.96, (1 - me.hp) * 1.15) : 0) - veil.material.opacity) * Math.min(1, dt * 3);
  doorLeaf.position.x += ((S.door['ops-spine'].open ? 1.75 : 0) - doorLeaf.position.x) * Math.min(1, dt * 5);
  panels[turn++ % panels.length].redraw(); const src = renderer.xr.isPresenting ? hands[G.hand || 0].c : camera, h = G.mode ? aimFrom(src) : null; cursor.visible = !!h; if (h) cursor.position.copy(h.point);
  if (red && G.t > beep) { beep = G.t + 1.6; tone(660, 0.35, 0.04); }
  renderer.render(scene, camera); }
for (const p of panels) p.redraw(); renderer.setAnimationLoop(frame);

function begin(mode) { G.mode = mode; $('lobby').classList.add('hidden'); if (mode === 'screen') { $('dot').style.display = $('hint').style.display = 'block'; if (!Q.has('nolock')) renderer.domElement.requestPointerLock(); } try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); } catch { } }
$('screen').onclick = () => begin('screen');
const vr = $('vr'); if (navigator.xr) navigator.xr.isSessionSupported('immersive-vr').then(ok => { vr.disabled = !ok; vr.textContent = ok ? 'Enter in the headset' : 'No headset found'; }).catch(() => { vr.textContent = 'No headset found'; }); else vr.textContent = 'No headset found';
vr.onclick = async () => { try { const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] }); await renderer.xr.setSession(s); begin('vr'); camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0); s.addEventListener('end', () => { G.mode = ''; $('lobby').classList.remove('hidden'); camera.position.set(0, 1.7, 0); }); } catch (e) { vr.textContent = 'Could not start: ' + e.message; } };

window.__station = { SIM, G, rig, camera, renderer, panels, hands, simulate, things, phys, shove, aimFrom, grab, veil, get S() { return S; }, look(y, p) { yaw = y; pitch = p; }, press: () => press(camera),
  click(panel, label) { const P = panels.find(p => p.id === panel); P.redraw(); const b = P.btns.find(b => b.label === label || b.label.startsWith(label)); if (!b) return false; return P.press((b.x + b.w / 2) / PW, 1 - (b.y + b.h / 2) / PH); } };
