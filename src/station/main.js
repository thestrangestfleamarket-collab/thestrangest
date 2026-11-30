// STATION's page: the Operations room, walked on a screen or in a headset; every board reads and commands the one simulation (sim.js), which runs here in the page for now
import * as THREE from 'three';
import * as SIM from './sim.js';
import { buildCosmos } from '../space/cosmos.js';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), BASE = Q.get('assets') || 'station-assets/';
const { COMPS, EQUIP, ALARMS, BAT, RE } = SIM, cmd = (...a) => SIM.cmd(S, ...a);
let S = SIM.create({ seed: Q.has('seed') ? +Q.get('seed') : (Math.random() * 1e9) | 0, wear: true });
['you', 'Okafor', 'Lindqvist', 'Marek', 'Sato', 'Ibarra', 'Devlin', 'Brandt'].forEach((n, i) => SIM.board(S, 'c' + i, ['ops', 'ops', 'eng', 'eng', 'life', 'hab', 'hab', 'med'][i], n));
const G = { mode: '', warp: 1, sel: 0, page: 0, mute: false, acc: 0, next: 240 + Math.random() * 240, t: 0 };

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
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

// ---- the room: 14 m by 12 m, windows along the front (-z), a glass floor before them, consoles in an arc, boards on the side walls ----
const W = 7, D = 6, H = 3.4, solid = [];
const lined = (a, b, n) => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = a; g.fillRect(0, 0, 256, 256); g.strokeStyle = b; g.lineWidth = 3; g.strokeRect(1, 1, 254, 254); g.fillStyle = b; for (const [x, y] of [[14, 14], [242, 14], [14, 242], [242, 242]]) g.fillRect(x - 3, y - 3, 6, 6); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(n, n); t.colorSpace = THREE.SRGBColorSpace; return t; };
const mHull = new THREE.MeshStandardMaterial({ map: lined('#3a424b', '#262c33', 5), metalness: 0.5, roughness: 0.6 }), mDeck = new THREE.MeshStandardMaterial({ map: lined('#2a2f36', '#15181c', 10), metalness: 0.6, roughness: 0.5 });
const mDark = new THREE.MeshStandardMaterial({ color: 0x15191e, metalness: 0.7, roughness: 0.45 }), mGlass = new THREE.MeshStandardMaterial({ color: 0x88aacc, transparent: true, opacity: 0.08, roughness: 0.05, metalness: 0.2, depthWrite: false });
const mStrip = new THREE.MeshBasicMaterial({ color: 0xdfeeff }), room = new THREE.Group(); scene.add(room);
const box = (w, h, d, x, y, z, m = mHull, ry = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.y = ry; room.add(b); return b; };
box(2 * W, 0.2, 2 * D - 1.6, 0, -0.1, 0.8, mDeck); box(2 * W, 0.2, 2 * D, 0, H + 0.1, 0, mHull); box(0.2, H, 2 * D, -W - 0.1, H / 2, 0); box(0.2, H, 2 * D, W + 0.1, H / 2, 0);
box(2 * W, H, 0.2, 0, H / 2, D + 0.1); box(2 * W, 0.04, 1.6, 0, -0.02, -D + 0.8, mGlass); box(2 * W, 0.3, 0.25, 0, H - 0.15, -D, mDark); box(2 * W, 0.12, 0.2, 0, -0.06, -D, mDark);
for (let i = -3; i <= 3; i++) box(0.16, H, 0.22, i * W / 3, H / 2, -D, mDark); box(2 * W, H, 0.03, 0, H / 2, -D - 0.05, mGlass);
for (const x of [-4.5, 0, 4.5]) for (const z of [-3.5, 0.5, 4]) box(1.6, 0.04, 0.16, x, H - 0.02, z, mStrip);
box(0.12, 1.0, 0.12, -W + 0.4, 0.5, -D + 1.6, mDark); box(0.12, 1.0, 0.12, W - 0.4, 0.5, -D + 1.6, mDark); box(2 * W - 0.8, 0.06, 0.06, 0, 1.0, -D + 1.6, mDark);
const doorway = box(1.8, 2.4, 0.1, 0, 1.2, D - 0.02, mDark), doorLeaf = box(1.6, 2.2, 0.08, 0, 1.1, D - 0.1, new THREE.MeshStandardMaterial({ color: 0x55616d, metalness: 0.7, roughness: 0.4 }));
const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x202428, 0.5), lamps = [[-4.5, 0], [4.5, 0], [0, -3.5], [0, 4]].map(([x, z]) => { const l = new THREE.PointLight(0xe8f2ff, 30, 14, 1.6); l.position.set(x, H - 0.3, z); scene.add(l); return l; }); scene.add(hemi);

// ---- boards: a canvas you point at; each draw lists its own buttons ----
const PW = 1024, PH = 640, panels = [], C = { ok: '#7fe0a8', dim: '#6f8799', txt: '#cfe6f5', warn: '#ffc857', bad: '#ff5c5c', blue: '#6fc3ff', bg: '#04090d', btn: '#12324a', on: '#1f7a4a', red: '#7a1f1f' };
class Panel {
  constructor(id, title, w, draw, wired) { this.id = id; this.title = title; this.draw = draw; this.wired = wired; this.btns = []; this.cv = document.createElement('canvas'); this.cv.width = PW; this.cv.height = PH; this.g = this.cv.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4; this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, w * PH / PW), new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false })); this.mesh.userData.panel = this; panels.push(this); }
  text(s, x, y, col = C.txt, size = 22, align = 'left') { const g = this.g; g.font = '600 ' + size + 'px ui-monospace, Menlo, Consolas, monospace'; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); }
  bar(x, y, w, h, f, col = C.ok) { const g = this.g; g.fillStyle = '#0c1820'; g.fillRect(x, y, w, h); g.fillStyle = col; g.fillRect(x, y, w * Math.max(0, Math.min(1, f)), h); g.strokeStyle = '#24404f'; g.strokeRect(x + 0.5, y + 0.5, w, h); }
  btn(label, x, y, w, h, fn, col = C.btn) { const g = this.g; g.fillStyle = col; g.fillRect(x, y, w, h); g.strokeStyle = '#3d6a86'; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2); this.text(label, x + w / 2, y + h / 2 + 1, '#eaf6ff', Math.min(20, h * 0.5), 'center'); this.btns.push({ label, x, y, w, h, fn }); }
  kv(k, v, x, y, col = C.txt, w = 300) { this.text(k, x, y, C.dim, 20); this.text(v, x + w, y, col, 22, 'right'); }
  redraw() { const g = this.g; this.btns.length = 0; g.fillStyle = C.bg; g.fillRect(0, 0, PW, PH);
    if (!this.wired && !S.eq.consoles.run) { this.text('NO POWER', PW / 2, PH / 2, '#33414c', 54, 'center'); this.tex.needsUpdate = true; return; }
    const worst = Math.max(0, ...Object.keys(S.alarm).filter(a => !S.alarm[a].ack).map(a => ALARMS[a].lvl)); g.fillStyle = worst >= 4 ? '#5a1010' : worst >= 2 ? '#4a3a08' : '#0b2230'; g.fillRect(0, 0, PW, 54);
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
const SAY = { shed: e => 'Loads shed: ' + e.ids.length + ' breakers tripped', 'rx.scram': e => 'REACTOR SCRAM (' + e.why + ')', 'rx.damage': () => 'CORE DAMAGE', trip: e => EQUIP[e.id].name + ' tripped: ' + e.why, fail: e => (EQUIP[e.id] ? EQUIP[e.id].name : e.id) + ' FAILED', repaired: e => (EQUIP[e.id] ? EQUIP[e.id].name : e.id) + ' repaired', breach: e => 'Hull breach, ' + COMPS[e.comp].name, hit: e => 'IMPACT: ' + COMPS[e.comp].name + ' holed', fire: e => 'Fire, ' + COMPS[e.comp].name, 'fire.out': e => 'Fire out, ' + COMPS[e.comp].name, depress: e => 'Rapid depressurisation, doors closing', kill: e => 'Track ' + e.id + ' (' + e.kind + ') destroyed by ' + e.by, launch: e => 'Hostile launched missile, track ' + e.id, 'ship.hold': e => (e.name || 'Ship') + ' holding at 500 m, wants clearance', 'ship.docked': e => (e.name || 'Ship') + ' docked', burn: e => 'Burn ' + e.dv + ' m/s started', 'burn.done': () => 'Burn complete', 'lock.vacuum': () => 'Airlock at vacuum', 'lock.equal': () => 'Airlock equalised', alarm: e => (['', 'Advisory', 'Caution', 'WARNING', 'EMERGENCY'][e.lvl]) + ': ' + ALARMS[e.id].text, patched: e => COMPS[e.comp].name + ' patched', suppress: e => 'Suppression discharged, ' + COMPS[e.comp].name };
const pStatus = new Panel('status', 'STATION STATUS', 3.2, P => { const e = SIM.elements(S), ops = SIM.air(S, 'ops');
  P.kv('Altitude', km(e.alt) + ' km', 18, 90, C.txt, 290); P.kv('Reactor', kW(S.rx.pe) + (S.rx.scram ? ' SCRAM' : ''), 18, 122, S.rx.scram ? C.bad : C.txt, 290); P.kv('Load', kW(rd('eps.load')), 18, 154, C.txt, 290); P.kv('Battery', (100 * S.bat.e / BAT.cap).toFixed(0) + ' %', 18, 186, C.txt, 290);
  P.kv('Ops air', kPa(ops.P) + ' kPa  ' + degC(ops.T) + ' C', 18, 218, C.txt, 290); P.kv('Coolant', S.lt.T.toFixed(1) + ' K', 18, 250, C.txt, 290); P.kv('Tracks', '' + rd('def.tracks'), 18, 282, C.txt, 290); P.kv('Crew aboard', '' + Object.keys(S.crew).length, 18, 314, C.txt, 290);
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

// consoles stand in an arc facing the windows; the two boards hang on the side walls
[pPower, pLife, pEng, pTraffic, pTac].forEach((P, i) => { const x = (i - 2) * 2.5, z = -1.4 + Math.abs(i - 2) * 0.55, ry = -(i - 2) * 0.22, g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; room.add(g);
  const desk = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.85, 0.7), mDark); desk.position.set(0, 0.425, -0.1); g.add(desk); const back = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.06, 0.08), mDark); back.position.set(0, 1.32, -0.2); back.rotation.x = -0.3; g.add(back);
  P.mesh.position.set(0, 1.33, -0.15); P.mesh.rotation.x = -0.3; g.add(P.mesh); solid.push({ x, z: z - 0.1, r: 1.0 }); });
pStatus.mesh.position.set(-W + 0.02, 1.75, 1.2); pStatus.mesh.rotation.y = Math.PI / 2; room.add(pStatus.mesh); pAlarm.mesh.position.set(W - 0.02, 1.75, 1.2); pAlarm.mesh.rotation.y = -Math.PI / 2; room.add(pAlarm.mesh);

// ---- pointing and pressing ----
const ray = new THREE.Raycaster(), cursor = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); cursor.visible = false; scene.add(cursor); ray.far = 9;
const meshes = panels.map(p => p.mesh), _o = new THREE.Vector3(), _d = new THREE.Vector3(), _m = new THREE.Matrix4();
function aimFrom(obj) { if (obj === camera) { camera.getWorldPosition(_o); camera.getWorldDirection(_d); } else { _m.identity().extractRotation(obj.matrixWorld); _o.setFromMatrixPosition(obj.matrixWorld); _d.set(0, 0, -1).applyMatrix4(_m); } ray.set(_o, _d); return ray.intersectObjects(meshes, false)[0]; }
function press(obj) { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { } } const h = aimFrom(obj); return !!(h && h.object.userData.panel.press(h.uv.x, h.uv.y)); }
const hands = [0, 1].map(i => { const c = renderer.xr.getController(i), h = { c, src: null }; rig.add(c); c.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, -0.03), new THREE.Vector3(0, 0, -2.5)]), new THREE.LineBasicMaterial({ color: 0x8fd0ff, transparent: true, opacity: 0.4 })));
  c.addEventListener('connected', e => { h.src = e.data; }); c.addEventListener('disconnected', () => { h.src = null; }); c.addEventListener('selectstart', () => { G.hand = i; press(c); }); return h; });

// ---- walking ----
const keys = new Set(); let yaw = 0, pitch = 0, snap = false;
addEventListener('keydown', e => { keys.add(e.code); if (e.code === 'KeyM') G.mute = !G.mute; }); addEventListener('keyup', e => keys.delete(e.code));
addEventListener('mousemove', e => { if (document.pointerLockElement !== renderer.domElement) return; yaw -= e.movementX * 0.0022; pitch = Math.max(-1.4, Math.min(1.4, pitch - e.movementY * 0.0022)); });
renderer.domElement.addEventListener('mousedown', () => { if (G.mode !== 'screen') return; if (document.pointerLockElement !== renderer.domElement && !Q.has('nolock')) renderer.domElement.requestPointerLock(); else press(camera); });
function walk(dt) { let mx = 0, mz = 0, heading = yaw;
  if (renderer.xr.isPresenting) { for (const h of hands) { const g = h.src && h.src.gamepad; if (!g) continue; const ax = g.axes[2] || 0, ay = g.axes[3] || 0; if (h.src.handedness === 'left') { mx = ax; mz = ay; } else { if (Math.abs(ax) > 0.7) { if (!snap) { rig.rotation.y -= Math.sign(ax) * Math.PI / 6; snap = true; } } else if (Math.abs(ax) < 0.3) snap = false; } }
    heading = rig.rotation.y + new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y; }
  else { mx = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0); mz = (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0); rig.rotation.y = yaw; camera.rotation.x = pitch; camera.rotation.y = 0; }
  if (Math.abs(mx) + Math.abs(mz) < 0.15) return; const sp = 2.4 * dt, c = Math.cos(heading), s = Math.sin(heading), p = rig.position; p.x += (mx * c + mz * s) * sp; p.z += (mz * c - mx * s) * sp;
  for (const o of solid) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = o.r + 0.3; if (d < m && d > 1e-4) { p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; } }
  p.x = Math.max(-W + 0.4, Math.min(W - 0.4, p.x)); p.z = Math.max(-D + 0.35, Math.min(D - 0.4, p.z)); }

// ---- things that happen on their own: traffic mostly, trouble now and then ----
function director(dt) { if (Q.has('quiet')) return; G.next -= dt * Math.min(G.warp, 10); if (G.next > 0) return; G.next = 300 + Math.random() * 420; const r = Math.random(); DRILL[r < 0.45 ? 'SHIP ARRIVAL' : r < 0.65 ? 'DEBRIS' : r < 0.8 ? 'PUMP FAILURE' : r < 0.88 ? 'FIRE' : r < 0.94 ? 'HULL BREACH' : 'HOSTILE'](); }

let last = 0, turn = 0, beep = 0;
function simulate(s) { SIM.step(S, s); }
function frame(ms) { const dt = Math.min(0.1, (ms - last) / 1000 || 0); last = ms; G.t += dt; G.acc += dt * G.warp; if (G.acc >= 0.25) { simulate(Math.min(G.acc, 20)); G.acc = 0; } director(dt); walk(dt); skyTick();
  const lit = S.eq['lights.ops'].run, red = Object.keys(S.alarm).some(a => ALARMS[a].lvl >= 4 && !S.alarm[a].ack), k = red ? 0.55 + 0.25 * Math.sin(G.t * 3) : 1; for (const l of lamps) { l.intensity = lit ? 30 * k : 2; l.color.setHex(red || !lit ? 0xff5040 : 0xe8f2ff); } hemi.intensity = lit ? 0.5 : 0.08; mStrip.color.setHex(!lit ? 0x331010 : red ? 0xff7060 : 0xdfeeff);
  doorLeaf.position.x += ((S.door['ops-spine'].open ? 1.55 : 0) - doorLeaf.position.x) * Math.min(1, dt * 5);
  panels[turn++ % panels.length].redraw(); const src = renderer.xr.isPresenting ? hands[G.hand || 0].c : camera, h = G.mode ? aimFrom(src) : null; cursor.visible = !!h; if (h) cursor.position.copy(h.point);
  if (red && G.t > beep) { beep = G.t + 1.6; tone(660, 0.35, 0.04); }
  renderer.render(scene, camera); }
for (const p of panels) p.redraw(); renderer.setAnimationLoop(frame);

function begin(mode) { G.mode = mode; $('lobby').classList.add('hidden'); if (mode === 'screen') { $('dot').style.display = $('hint').style.display = 'block'; if (!Q.has('nolock')) renderer.domElement.requestPointerLock(); } try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); } catch { } }
$('screen').onclick = () => begin('screen');
const vr = $('vr'); if (navigator.xr) navigator.xr.isSessionSupported('immersive-vr').then(ok => { vr.disabled = !ok; vr.textContent = ok ? 'Enter in the headset' : 'No headset found'; }).catch(() => { vr.textContent = 'No headset found'; }); else vr.textContent = 'No headset found';
vr.onclick = async () => { try { const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] }); await renderer.xr.setSession(s); begin('vr'); camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0); s.addEventListener('end', () => { G.mode = ''; $('lobby').classList.remove('hidden'); camera.position.set(0, 1.7, 0); }); } catch (e) { vr.textContent = 'Could not start: ' + e.message; } };

window.__station = { SIM, G, rig, camera, renderer, panels, hands, simulate, get S() { return S; }, look(y, p) { yaw = y; pitch = p; }, press: () => press(camera),
  click(panel, label) { const P = panels.find(p => p.id === panel); P.redraw(); const b = P.btns.find(b => b.label === label || b.label.startsWith(label)); if (!b) return false; return P.press((b.x + b.w / 2) / PW, 1 - (b.y + b.h / 2) / PH); } };
