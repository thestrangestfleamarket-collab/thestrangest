// FOURTH & LONG's picture: the field, the 22 players (players.js; blocks until their bodies come), the ball, the marks on the grass and the scoreboard. Everything hangs off one group in yards (W), which the page sizes as a table or as a life-size field
import * as THREE from 'three';
import { FIELD } from './sim.js';
import { KIT, loadPlayers, makePlayer } from './players.js';

const TEAM = KIT, NUMS = [55, 66, 67, 72, 76, 12, 81, 84, 88, 44, 23], LINEMEN = /^(C|LG|RG|LT|RT|DE|DT)$/;
const NOW = {}, FAST = { rate: 1.8 }, QUICK = { rate: 1.3 }, JUMP = { at: 0.25, rate: 1.4 }, STIFF = { at: 0.2, rate: 1.4 }, AX = new THREE.Vector3(), X1 = new THREE.Vector3(1, 0, 0);
const M = new THREE.Matrix4(), B = new THREE.Matrix4(), T1 = new THREE.Matrix4(), R1 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), SC = new THREE.Vector3(), SP = new THREE.Sphere(), C = new THREE.Color();

function mergeBoxes(list) { const pos = [], nor = [], idx = []; let off = 0; for (const g of list) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); } for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + off); off += p.count; } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setIndex(idx); return o; }
function fieldTexture() {
  const K = /OculusBrowser|Quest|Pico/i.test(navigator.userAgent) ? 1 : 2, c = document.createElement('canvas'); c.width = 2048 * K; c.height = 912 * K; const g = c.getContext('2d'), px = c.width / 120,   // twice as fine on a screen
    X = (yd) => (yd + 60) * px, Z = (yd) => (yd + FIELD.W) * px;
  for (let i = 0; i < 20; i++) { g.fillStyle = i % 2 ? '#2f7d32' : '#2a722d'; g.fillRect(X(-50 + i * 5), 0, 5 * px + 1, c.height); }
  [[-60, TEAM[0]], [50, TEAM[1]]].forEach(([x, t], i) => { g.fillStyle = t.css; g.fillRect(X(x), 0, 10 * px, c.height); g.save(); g.translate(X(x + 5), c.height / 2); g.rotate(i ? Math.PI / 2 : -Math.PI / 2); g.fillStyle = '#fff'; g.font = '900 ' + 6.5 * px + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t.name, 0, 0); g.restore(); });
  g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = px * 0.35; g.strokeRect(X(-60) + 2, 2, c.width - 4, c.height - 4);
  for (let y = -50; y <= 50; y += 5) { g.beginPath(); g.moveTo(X(y), 0); g.lineTo(X(y), c.height); g.stroke(); }
  g.lineWidth = px * 0.2; for (let y = -49; y < 50; y++) for (const z of [-FIELD.W + 0.4, -6.2, 6.2, FIELD.W - 1.1]) { g.beginPath(); g.moveTo(X(y), Z(z)); g.lineTo(X(y), Z(z + 0.7)); g.stroke(); }
  g.font = '800 ' + 3.4 * px + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let y = -40; y <= 40; y += 10) for (const s of [-1, 1]) { g.save(); g.translate(X(y), Z(s * 17)); if (s < 0) g.rotate(Math.PI); g.fillText(String(50 - Math.abs(y)), 0, 0); g.restore(); }
  g.globalAlpha = 0.5; g.font = '900 ' + 5 * px + 'px system-ui, sans-serif'; g.fillText('4TH & LONG', X(0), Z(0)); g.globalAlpha = 1;
  { let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 60000 * K * K; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,200,0.05)'; g.fillRect(r() * c.width, r() * c.height, 1 + r() * 2, 1 + r() * 3); } }   // the turf's grain
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const img = new Image(); img.onload = () => { g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.85; g.scale(0.28 * K, 0.28 * K); g.fillStyle = g.createPattern(img, 'repeat'); g.fillRect(0, 0, c.width / 0.28, c.height / 0.28); g.restore();   // SKIRMISH TABLE's photographed grass
    g.save(); g.globalCompositeOperation = 'soft-light'; for (let i = 0; i < 24; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.22)'; g.fillRect(i * 5 * px, 0, 5 * px, c.height); } g.restore(); t.needsUpdate = true; }; img.src = '/chess-assets/board/grass.jpg';
  return t;
}
export class View {
  constructor(scene) {
    const W = this.W = new THREE.Group(); scene.add(W); this.table = true;
    const field = this.field = new THREE.Mesh(new THREE.PlaneGeometry(120, FIELD.W * 2), new THREE.MeshLambertMaterial({ map: fieldTexture() })); field.rotation.x = -Math.PI / 2; field.receiveShadow = true; W.add(field);
    // real grass: a photographed lawn laid over the painted field at two sizes, so the blades are there when you stand on it and it does not repeat from above
    { const gt = new THREE.TextureLoader().load('/football-assets/tex/grass.jpg', (t) => { field.material.userData.on.value = 1; }); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.colorSpace = THREE.SRGBColorSpace; gt.anisotropy = 8; const U = { uGrass: { value: gt }, uOn: field.material.userData.on = { value: 0 } };
      field.material.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGrass; uniform float uOn;').replace('#include <map_fragment>', `#include <map_fragment>
        { vec3 g = texture2D(uGrass, vMapUv * vec2(54.0, 24.0)).rgb * 0.6 + texture2D(uGrass, vMapUv * vec2(7.0, 3.1) + 0.37).rgb * 0.4; float white = smoothstep(0.55, 0.9, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * g / vec3(0.058, 0.107, 0.021) * 0.95, uOn * (1.0 - 0.55 * white)); }`); }; }
    const slab = new THREE.Mesh(new THREE.BoxGeometry(132, 1.2, FIELD.W * 2 + 12), new THREE.MeshLambertMaterial({ color: 0x1d5a22 })); slab.position.y = -0.62; W.add(slab);
    // goal posts
    const post = new THREE.MeshLambertMaterial({ color: 0xf2d020 }); for (const s of [-1, 1]) { const g = new THREE.Group(), cyl = (r, h) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 8), post); const a = cyl(0.14, 3.3); a.position.y = 1.65; const bar = cyl(0.1, 6.2); bar.rotation.x = Math.PI / 2; bar.position.y = 3.3; g.add(a, bar); for (const z of [-3.1, 3.1]) { const u = cyl(0.08, 10); u.position.set(0, 8.3, z); g.add(u); } g.position.x = s * 60.3; W.add(g); }
    // the line of scrimmage, the line to gain, where the ball will come down
    const strip = (col) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.3, FIELD.W * 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.75 })); m.rotation.x = -Math.PI / 2; m.position.y = 0.03; W.add(m); return m; };
    this.los = strip(0x3aa0ff); this.gain = strip(0xffe030);
    const ring = (col, a, b) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 28), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.y = 0.05; m.visible = false; W.add(m); return m; };
    this.rBall = ring(0xff7a18, 1.15, 1.5); this.mBall = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.1, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xff7a18 })); this.mBall.visible = false; W.add(this.mBall);   // who has the ball: a ring at his feet, a mark over his head
    this.rCtl = ring(0xffe030, 0.75, 1.0); this.rSel = ring(0xffffff, 0.85, 1.05); this.rHov = ring(0x40e0ff, 0.95, 1.1); this.rLand = ring(0xff5030, 0.8, 1.2); this.rSpot = ring(0xffffff, 0.2, 0.5);
    // the players: torso, helmet, legs, arms
    const lam = () => new THREE.MeshLambertMaterial(), im = (geo, n) => { const m = new THREE.InstancedMesh(geo, lam(), n); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); W.add(m); return m; };
    this.torso = im(new THREE.CylinderGeometry(0.36, 0.22, 0.78, 10), 22); this.helm = im(new THREE.SphereGeometry(0.21, 12, 8), 22); this.legs = im(new THREE.BoxGeometry(0.17, 0.85, 0.17), 44); this.arms = im(new THREE.BoxGeometry(0.13, 0.62, 0.13), 44);
    this.shade = new THREE.InstancedMesh(new THREE.CircleGeometry(0.55, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.28, depthWrite: false }), 23); this.shade.frustumCulled = false; W.add(this.shade);
    for (let i = 0; i < 22; i++) { const t = TEAM[i < 11 ? 0 : 1]; this.torso.setColorAt(i, C.set(t.jersey)); this.helm.setColorAt(i, C.set(t.helmet)); for (const k of [0, 1]) { this.legs.setColorAt(i * 2 + k, C.set(t.pants)); this.arms.setColorAt(i * 2 + k, C.set(t.jersey)); } }
    // the ball at its real size (11 in long, 6.7 in across), pointed, pebbled leather with its laces and seams
    { const pts = []; for (let i = 0; i <= 16; i++) { const u = i / 16 * 2 - 1; pts.push(new THREE.Vector2(0.093 * Math.pow(Math.max(0, 1 - u * u), 0.7), u * 0.153)); }
      const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#6f3716'; g.fillRect(0, 0, 256, 128); let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 5000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.16)' : 'rgba(255,190,130,0.1)'; g.fillRect(r() * 256, r() * 128, 1.5, 1.5); } g.strokeStyle = 'rgba(30,12,4,0.8)'; g.lineWidth = 1.5; for (const x of [0, 64, 128, 192, 256]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); }
      g.fillStyle = '#f1ede2'; g.fillRect(62.5, 40, 3, 48); for (let y = 44; y <= 84; y += 8) g.fillRect(57, y - 1.2, 14, 2.6);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.ball = new THREE.Mesh(new THREE.LatheGeometry(pts, 16).rotateZ(Math.PI / 2), new THREE.MeshLambertMaterial({ map: t })); this.ball.castShadow = true; W.add(this.ball); }
    // a marker over each receiver while the user's quarterback has the ball: green open, red covered
    this.marks = []; for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.9, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0x30e060 })); m.visible = false; W.add(m); this.marks.push(m); }
    this.routes = new THREE.Group(); W.add(this.routes); this.routeMat = [new THREE.LineBasicMaterial({ color: 0xffe030 }), new THREE.LineBasicMaterial({ color: 0xff7a30 })];
    this.phase = new Float32Array(22);
    // the scoreboard: one picture on three boards (behind each end zone and along the far side)
    const sc = this.sc = document.createElement('canvas'); sc.width = 1024; sc.height = 384; this.scTex = new THREE.CanvasTexture(sc); this.scTex.colorSpace = THREE.SRGBColorSpace; const sm = new THREE.MeshBasicMaterial({ map: this.scTex, fog: false });
    this.boards = [[0, 15, -34, 0, 30], [120, 46, 0, -Math.PI / 2, 72], [-120, 46, 0, Math.PI / 2, 72]].map(([x, y, z, ry, w]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.375), sm); m.position.set(x, y, z); m.rotation.y = ry; W.add(m); return m; }); this.scKey = ''; this.tv = null; this.tvT = 0;
    // the two big ones over the end stands are the stadium's televisions: a housing on two legs, a stack of speakers hung at each side, a row of lamps along the top
    { const parts = [], lamps = [], bx = (w, h, d, x, y, z, to = parts) => to.push(new THREE.BoxGeometry(w, h, d).translate(x, y, z)); bx(75, 30, 2.4, 0, 0, -1.3); bx(3, 34, 3, -22, -31, -1.4); bx(3, 34, 3, 22, -31, -1.4); bx(78, 1.6, 4, 0, 15.6, -1);
      for (const s of [-1, 1]) for (let k = 0; k < 7; k++) parts.push(new THREE.BoxGeometry(4.2, 2.6, 3.2).rotateX(0.05 * k).translate(s * 41, 11 - k * 2.9, -0.4 + k * 0.12)); for (let k = -8; k <= 8; k++) bx(2.2, 1.1, 0.5, k * 4.3, 17, 0.2, lamps);
      const body = mergeBoxes(parts), lamp = mergeBoxes(lamps), dark = new THREE.MeshLambertMaterial({ color: 0x15171b }); this.tvLamp = new THREE.MeshBasicMaterial({ color: 0x4a4d52, fog: false });
      for (const b of this.boards.slice(1)) { const g = new THREE.Group(); g.position.copy(b.position); g.rotation.y = b.rotation.y; g.add(new THREE.Mesh(body, dark), new THREE.Mesh(lamp, this.tvLamp)); W.add(g); b.userData.frame = g; } }
  }
  event(e, sim) { const SHOW = { td: ['TOUCHDOWN!', 4.5], first: ['FIRST DOWN', 2.4], int: ['INTERCEPTED!', 3.2], fgood: ["IT'S GOOD!", 3.2], kickoff: ['KICKOFF', 2.2], flag: ['FLAG', 2.2], fumble: ['FUMBLE!', 2.6], timeout: ['TIMEOUT', 2.2] }[e.t]; if (SHOW) { this.tv = { text: SHOW[0], dur: SHOW[1], team: e.t === 'int' ? 1 - sim.poss : sim.poss, kind: e.t }; this.tvT = 0; }
    if (e.t === 'snap') { const c = sim.team(sim.poss).find(p => p.role === 'C'); this.snapFrom = c ? new THREE.Vector3(c.x, 0.35, c.z) : null; this.snapT = 0; }   // the snap is seen: the ball comes back from the center
    if (!this.fig) return; const f = e.t === 'throw' ? this.fig[sim.qb] : e.t === 'windup' ? this.fig[e.id] : null; if (!f) return; if (e.t === 'throw') { f.throw(); f.throwing = true; setTimeout(() => { f.throwing = false; }, 650); } else f.wind(); }
  // a side's colours changed: the end zones and the scoreboard are painted again
  repaint() { const m = this.field.material, old = m.map; m.map = fieldTexture(); old.dispose(); this.scKey = ''; }
  // the players' bodies: until they arrive, and if they never do, the players are drawn as blocks
  async people() {
    try { await loadPlayers(); } catch (e) { return false; }
    this.fig = []; for (let i = 0; i < 22; i++) { const f = makePlayer(i < 11 ? 0 : 1, NUMS[i % 11]); this.W.add(f.g); this.fig.push(f); }
    for (const m of [this.torso, this.helm, this.legs, this.arms]) m.visible = false; return true;
  }
  // the scoreboard and the televisions' show: the score and the down at rest; after a touchdown, a first down, an interception or a kick, the word comes in over moving bands of that side's colour (drawn twelve times a second while it lasts)
  score(sim, dt = 0) {
    const mm = Math.floor(sim.clock / 60), ss = String(Math.floor(sim.clock % 60)).padStart(2, '0'); let show = this.tv; if (show) { this.tvT += dt; if (this.tvT > show.dur) show = this.tv = null; }
    const key = [sim.score, sim.q, mm, ss, sim.phase, sim.msg, sim.down, sim.los, sim.poss, show ? Math.floor(this.tvT * 12) : -1].join('|'); if (key === this.scKey) return; this.scKey = key;
    const g = this.sc.getContext('2d'); g.fillStyle = '#0b0e14'; g.fillRect(0, 0, 1024, 384); g.textBaseline = 'middle'; g.textAlign = 'center';
    [0, 1].forEach(t => { const x = t ? 762 : 262; g.fillStyle = TEAM[t].css; g.fillRect(t ? 524 : 24, 20, 476, 150); g.fillStyle = '#fff'; g.font = '800 44px system-ui, sans-serif'; g.fillText(sim.names[t] + (sim.poss === t && sim.phase !== 'over' ? '  ●' : ''), x, 52); g.font = '900 96px system-ui, sans-serif'; g.fillText(String(sim.score[t]), x, 118); });
    g.fillStyle = '#ffe030'; g.font = '800 50px system-ui, sans-serif'; g.fillText(sim.phase === 'over' ? 'FINAL' : 'Q' + Math.min(4, sim.q) + '   ' + mm + ':' + ss + '   ' + sim.downText + '   ' + sim.yard, 512, 218);
    if (show) { const T = this.tvT, u = Math.min(1, T / 0.35), out = Math.min(1, Math.max(0, (show.dur - T) / 0.3)), ease = 1 - Math.pow(1 - u, 3), col = TEAM[show.team].css, y0 = 184, h = 200 * ease * out;
      g.save(); g.beginPath(); g.rect(0, y0 + 100 - h / 2, 1024, h); g.clip(); g.fillStyle = col; g.fillRect(0, y0, 1024, 200); g.globalAlpha = 0.22; g.fillStyle = '#fff'; for (let i = -2; i < 12; i++) { const x = i * 110 + (T * 160) % 110; g.beginPath(); g.moveTo(x, y0); g.lineTo(x + 50, y0); g.lineTo(x - 30, y0 + 200); g.lineTo(x - 80, y0 + 200); g.fill(); } g.globalAlpha = 1;
      if (show.kind === 'td') for (let i = 0; i < 46; i++) { const fx = (i * 137.5) % 1024, fy = y0 + ((i * 53 + T * (90 + i % 5 * 30)) % 200); g.fillStyle = ['#ffe030', '#ffffff', '#ff7a30'][i % 3]; g.fillRect(fx, fy, 9, 5); }
      const sc = 0.6 + 0.4 * ease + 0.03 * Math.sin(T * 5); g.translate(512 + (1 - ease) * 520, y0 + 100); g.scale(sc, sc); g.fillStyle = 'rgba(0,0,0,0.35)'; g.font = '900 120px system-ui, sans-serif'; g.fillText(show.text, 5, 7); g.fillStyle = '#fff'; g.fillText(show.text, 0, 0); g.restore(); }
    else { g.fillStyle = '#fff'; g.font = '800 ' + (sim.msg.length > 30 ? 40 : 54) + 'px system-ui, sans-serif'; g.fillText(sim.phase === 'dead' || sim.phase === 'over' ? sim.msg : sim.phase === 'pre' && sim.play ? (sim.human[sim.poss] ? sim.play.name : sim.human[1 - sim.poss] ? sim.dplay.name : '') : '', 512, 310); }
    this.scTex.needsUpdate = true;
  }
  // the routes of the user's offense before the snap
  showRoutes(sim, on) {
    const R = this.routes; for (const l of [...R.children]) { l.geometry.dispose(); R.remove(l); } if (!on) return;
    for (const p of sim.team(sim.poss)) { if (!p.way || !p.way.length) continue; const pts = [new THREE.Vector3(p.hx, 0.12, p.hz), ...p.way.map(w => new THREE.Vector3(w.x, 0.12, w.z))]; R.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), this.routeMat[p.job === 'runner' ? 1 : 0])); }
  }
  update(sim, dt, o) {
    const big = this.table ? 1.7 : 1; let n = 0; this.tick = (this.tick || 0) + 1; this.boards[0].visible = this.table; this.boards[1].visible = this.boards[2].visible = !this.table;
    for (const p of sim.P) {
      // life size, a player out of sight is neither posed nor drawn; on the table each body is posed every other frame, half of them a frame
      if (this.fig) { const f = this.fig[p.id], sp = Math.hypot(p.vx, p.vz), down = p.st === 'down', g = f.g; g.visible = o.hide !== p.id; g.position.set(p.x, p.y + (down ? 0.25 : 0), p.z); g.scale.setScalar(big);
        const rec = f.has('knock'); let mv = '', mo = NOW;   // the recorded move for what he is doing; without the recordings the body is tipped as before
        if (rec) { if (down) { mv = p.id === sim.downed ? 'knock' : 'slide'; mo = p.id === sim.downed ? NOW : FAST; } else if (p.mv === 'dive') { mv = 'slide'; mo = FAST; } else if (p.mv === 'hit') { mv = 'lunge'; mo = QUICK; } else if (p.mv === 'jump' || p.mv === 'hurdle') { mv = 'jump'; mo = JUMP; } else if (p.mv === 'stiff') { mv = 'stiff'; mo = STIFF; }
          else if (sim.phase === 'dead' && sim.result && sim.result.k === 'td' && sim.downed >= 0 && sim.P[sim.downed].team === p.team) mv = 'cheer'; else if (sim.phase === 'live' && (p.job === 'block' || p.blk >= 0) && sp < 4 && !f.throwing) mv = 'block'; else if (sim.phase === 'pre' && !sim.isKO && sp < 0.5 && p.id !== sim.qb && !LINEMEN.test(p.role)) mv = 'ready'; }
        if (down && rec) g.position.y = p.y;
        g.rotation.y = Math.atan2(Math.cos(p.face), Math.sin(p.face)) - (p.mv === 'spin' ? (0.45 - p.mvT) * 14 : 0); const want = rec ? (down || mv === 'slide' || mv === 'lunge' ? 0 : Math.min(0.2, sp * 0.02)) : down ? 1.45 : p.mv === 'dive' || p.mv === 'hit' ? 1.15 : Math.min(0.2, sp * 0.02); g.rotation.x += (want - g.rotation.x) * Math.min(1, dt * 12);
        if (g.visible && o.frustum) { SP.center.set(p.x, 1, p.z).applyMatrix4(this.W.matrixWorld); SP.radius = 1.6; g.visible = o.frustum.intersectsSphere(SP); } if (g.visible && o.eye) { SP.center.set(p.x, 1, p.z).applyMatrix4(this.W.matrixWorld); f.lod(o.thin || this.W.scale.x * big * 2 / Math.max(0.01, SP.center.distanceTo(o.eye)) < 0.085); }
        const aim = o.wind === p.id; if (aim) f.wind(); else f.relax(); const half = this.table && o.half && !aim && !f.throwing; if (g.visible && (!half || ((this.tick + p.id) & 1))) f.update(half ? dt * 2 : dt, down ? 0 : sp, sim.phase === 'pre' && !sim.isKO && LINEMEN.test(p.role), down && !rec, mv, mo); M.makeTranslation(p.x, 0.04, p.z); if (!g.visible) M.scale(V.set(0, 0, 0)); this.shade.setMatrixAt(n++, M); continue; }
      const i = p.id, sp = Math.hypot(p.vx, p.vz), down = p.st === 'down', hide = o.hide === i; this.phase[i] += dt * sp * 1.9; const sw = down ? 0.3 : Math.sin(this.phase[i]) * Math.min(1, sp / 5) * 0.9;
      let tilt = down ? -1.45 : p.mv === 'dive' || p.mv === 'hit' ? -1.15 : -Math.min(0.3, sp * 0.03), spin = p.mv === 'spin' ? (0.45 - p.mvT) * 14 : 0;
      E.set(0, -p.face - spin, tilt, 'YZX'); Q.setFromEuler(E); V.set(p.x, (down ? 0.25 : 0) + p.y, p.z); B.compose(V, Q, hide ? SC.set(0, 0, 0) : SC.set(big, big, big));
      const part = (mesh, k, px, py, pz, rz, len) => { M.copy(B).multiply(T1.makeTranslation(px, py, pz)).multiply(R1.makeRotationZ(rz)).multiply(T1.makeTranslation(0, -len / 2, 0)); mesh.setMatrixAt(k, M); };
      part(this.torso, i, 0, 1.64, 0, 0, 0.78); part(this.helm, i, 0.03, 1.84, 0, 0, 0);
      part(this.legs, i * 2, 0, 0.88, -0.14, sw, 0.85); part(this.legs, i * 2 + 1, 0, 0.88, 0.14, -sw, 0.85);
      const arm = p.mv === 'stiff' ? 1.5 : p.mv === 'jump' ? 2.9 : p.id === sim.carrier ? 0.5 : -sw; part(this.arms, i * 2, 0, 1.58, -0.42, arm, 0.62); part(this.arms, i * 2 + 1, 0, 1.58, 0.42, p.mv === 'jump' ? 2.9 : sw, 0.62);
      M.makeTranslation(p.x, 0.04, p.z); if (hide) M.scale(V.set(0, 0, 0)); this.shade.setMatrixAt(n++, M);
    }
    const b = sim.ball, bs = this.table ? 1.5 : 1; M.makeTranslation(b.x, 0.045, b.z); M.scale(V.set(0.5, 1, 0.5)); this.shade.setMatrixAt(22, M);
    for (const m of [this.torso, this.helm, this.legs, this.arms, this.shade]) m.instanceMatrix.needsUpdate = true; this.shade.visible = !o.shadows;
    // the ball: in the hand of whoever holds it, turned as the game says it flies (its long axis and its spin), else along its flight
    const holder = b.st === 'held' && b.by >= 0 && this.fig && b.by !== o.hide ? this.fig[b.by] : null, hp = holder && holder.g.visible && sim.P[b.by].st !== 'down' ? holder.hand(V) : null;
    if (o.ballAt) this.ball.position.copy(o.ballAt); else if (hp) { this.W.worldToLocal(hp); this.ball.position.set(hp.x, hp.y - 0.08, hp.z); } else this.ball.position.set(b.x, Math.max(0.1, b.y), b.z); this.ball.scale.setScalar(bs);
    if (this.snapFrom) { const u = this.snapT / 0.24; this.snapT += dt; if (u >= 1 || b.st !== 'held') this.snapFrom = null; else { this.ball.position.lerpVectors(this.snapFrom, this.ball.position, u); this.ball.position.y += Math.sin(u * Math.PI) * 0.2; } }
    if (b.ax !== undefined && b.st !== 'held' && b.st !== 'dead') { this.ball.quaternion.setFromUnitVectors(X1, AX.set(b.ax, b.ay, b.az).normalize()); this.ball.rotateX(b.roll || 0); }
    else if (b.st === 'air' || b.st === 'kick') { this.spin = (this.spin || 0) + dt * (b.st === 'kick' ? 9 : 60); this.ball.rotation.set(0, Math.atan2(-b.vz, b.vx), Math.atan2(b.vy, Math.hypot(b.vx, b.vz))); if (b.st === 'kick') this.ball.rotateZ(this.spin); else this.ball.rotateX(this.spin); } else if (hp) this.ball.rotation.set(0, holder.g.rotation.y + Math.PI / 2, 0.5); else this.ball.rotation.set(0, 0, 0);
    { const c = sim.phase === 'live' && sim.carrier >= 0 && sim.carrier !== o.hide ? sim.P[sim.carrier] : null; this.rBall.visible = this.mBall.visible = !!c; if (c) { this.rBall.position.x = this.mBall.position.x = c.x; this.rBall.position.z = this.mBall.position.z = c.z; const far = o.far ? Math.hypot(c.x - o.far.x, c.z - o.far.z) : 0; this.mBall.position.y = 3.9 * big + far * 0.04; this.mBall.scale.setScalar(o.far ? 0.7 + far * 0.03 : 1.5); this.rBall.scale.setScalar(this.table ? 1.5 : 1); } }
    const live = sim.phase === 'pre' || sim.phase === 'live' || sim.phase === 'call'; this.los.visible = this.gain.visible = live && !sim.past; this.los.position.x = sim.los; this.gain.position.x = sim.first; this.gain.visible &&= Math.abs(sim.first) < 50;
    const at = (r, id) => { r.visible = id >= 0 && id !== o.hide; if (r.visible) { r.position.x = sim.P[id].x; r.position.z = sim.P[id].z; } };
    at(this.rCtl, sim.ctl); at(this.rSel, o.sel ?? -1); at(this.rHov, o.hover ?? -1);
    this.rLand.visible = b.st === 'air' && !!b.land; if (this.rLand.visible) { this.rLand.position.x = b.land.x; this.rLand.position.z = b.land.z; }
    this.rSpot.visible = !!o.spot; if (o.spot) { this.rSpot.position.x = o.spot.x; this.rSpot.position.z = o.spot.z; }
    const pass = o.targets; let k = 0; if (pass) for (const r of sim.team(sim.poss)) { if (!r.elig || k > 4) continue; const m = this.marks[k++], op = sim.open(r, 0.5); m.visible = true; m.position.set(r.x, 3.4 * big + (o.far ? Math.hypot(r.x - o.far.x, r.z - o.far.z) * 0.04 : 0), r.z); m.scale.setScalar(o.far ? 1 + Math.hypot(r.x - o.far.x, r.z - o.far.z) * 0.035 : 1.6); m.material.color.set(op > 3.5 ? 0x30e060 : op > 2 ? 0xffd030 : 0xff4030); }
    for (; k < 5; k++) this.marks[k].visible = false;
    this.score(sim, dt); for (const b of this.boards.slice(1)) b.userData.frame.visible = b.visible; if (o.night !== undefined) this.tvLamp.color.set(o.night > 0.3 ? 0xfff6dc : 0x4a4d52);
  }
}
