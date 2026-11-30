// SPACE ACES' picture: SPACE FLEET's ships in each wing's colour, their engine glow, bolts, bursts, the rocks, the marks over ships and the board, all hung off one group (W) in metres so the fight is a field in the room at any size
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildCosmos } from '../space/cosmos.js';
import { CLASS, NAMES, ARENA, WIN, WEAPONS, HIT, rot } from './sim.js';

const BASE = '/dogfight-assets/', SUN = new THREE.Vector3(-0.55, 0.42, 0.72).normalize(), TEAM = [{ name: 'BLUE', c: 0x58b8ff, css: '#58b8ff' }, { name: 'PINK', c: 0xff6fb5, css: '#ff6fb5' }];
const MODELS = ['fighter', 'fighter2', 'frigate', 'frigate2', 'cruiser', 'cruiser2', 'rock1', 'rock2', 'rock3'], _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _c = new THREE.Color(), Z = new THREE.Vector3(0, 0, 1);
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
export { TEAM };
const VIS = 2.5, WW = [0.55, 0.45, 0.35, 1.8, 1.3], WL = [10, 6, 8, 20, 9], WC = [null, null, null, 0xffffff, 0xffc060];   // ships drawn larger than life so the whole field reads; each weapon's shot its own size and colour
export class View {
  constructor(scene) {
    this.scene = scene; const W = this.W = new THREE.Group(); W.matrixAutoUpdate = false; scene.add(W); this.table = true; this.ships = new Map(); this.parts = {};
    scene.add(new THREE.HemisphereLight(0x7f90c0, 0x161a26, 0.7)); const sun = new THREE.DirectionalLight(0xfff1dc, 3.4); sun.position.copy(SUN).multiplyScalar(50); scene.add(sun);
    // bolts: one stretched light each, and the bursts when something is hit or blown up
    this.NB = 260; const bm = this.boltM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }), this.NB); bm.frustumCulled = false; bm.count = 0; bm.setColorAt(0, _c.set(0xffffff)); W.add(bm);
    this.bursts = []; for (let i = 0; i < 28; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false })); s.visible = false; W.add(s); this.bursts.push({ s, t: 0, T: 1, size: 1 }); } this.bn = 0;
    this.bits = []; const bitG = new THREE.TetrahedronGeometry(1), bitM = new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.7, metalness: 0.5 }); for (let i = 0; i < 60; i++) { const m = new THREE.Mesh(bitG, bitM); m.visible = false; W.add(m); this.bits.push({ m, v: new THREE.Vector3(), w: new THREE.Vector3(), t: 0 }); } this.bi = 0;
    // the edge of the fight, faintly; the gun's line and where to aim
    const cage = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(ARENA, 2)), new THREE.LineBasicMaterial({ color: 0x3a7fa8, transparent: true, opacity: 0.12 })); W.add(cage); this.cage = cage;
    const ring = (col, a, b) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 28), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthTest: false, toneMapped: false })); m.visible = false; m.renderOrder = 5; W.add(m); return m; };
    this.sight = ring(0xffffff, 0.8, 1); this.lead = ring(0xffe030, 0.75, 1); this.box = ring(0xff5040, 0.9, 1);
    // the board: the score, your ship, what just happened
    const c = this.bc = document.createElement('canvas'); c.width = 1024; c.height = 384; this.bt = new THREE.CanvasTexture(c); this.bt.colorSpace = THREE.SRGBColorSpace; this.board = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.2325), new THREE.MeshBasicMaterial({ map: this.bt, transparent: true, toneMapped: false })); this.board.renderOrder = 6; scene.add(this.board); this.key = '';
  }
  async load(onStep) {
    const L = new GLTFLoader(); let n = 0;
    fetch(BASE + 'stars.json').then(r => r.json()).then(cat => { const c = this.sky = buildCosmos(cat, SUN); c.scale.setScalar(3); this.scene.add(c); }).catch(() => { });
    await Promise.all(MODELS.map(async name => { const g = await L.loadAsync(BASE + 'm/' + name + '.glb'), parts = []; g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (o.isMesh) { const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); parts.push({ geo, mat: o.material }); } }); this.parts[name] = parts; onStep && onStep(++n / MODELS.length); }));
    // a wing's paint: each hull's own picture, washed with its side's colour
    this.paint = {}; for (const cls of NAMES) for (const t of [0, 1]) this.paint[cls + t] = this.parts[cls + (t ? '2' : '')].map(p => { const m = p.mat.clone(); m.color = m.color.clone().lerp(_c.set(TEAM[t].c), 0.55); if (m.emissive) m.emissiveIntensity = (m.emissiveIntensity || 1) * 0.8; return { geo: p.geo, mat: m }; });
  }
  rocks(list) { for (const r of list) { const g = new THREE.Group(); for (const p of this.parts['rock' + (r.k + 1)]) g.add(new THREE.Mesh(p.geo, p.mat)); g.scale.setScalar(r.r * 2.1); g.position.set(r.p[0], r.p[1], r.p[2]); g.rotation.set(r.r, r.p[0], r.p[2]); this.W.add(g); } }
  ship(s) { let o = this.ships.get(s.id); const key = s.cls + s.team; if (o && o.key === key) return o; if (o) this.W.remove(o.g);
    const g = new THREE.Group(), hull = new THREE.Group(); for (const p of this.paint[key]) hull.add(new THREE.Mesh(p.geo, p.mat)); hull.scale.setScalar(CLASS[s.cls].len * VIS); g.add(hull);
    const burn = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: s.team ? 0xff9ad0 : 0x8fd0ff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false })); burn.position.z = -CLASS[s.cls].len * 0.5 * VIS; g.add(burn);
    const bub = new THREE.Mesh(new THREE.SphereGeometry(CLASS[s.cls].r * HIT * 1.15, 18, 12), new THREE.MeshBasicMaterial({ color: 0x7fdcff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); bub.visible = false; g.add(bub);
    const mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: TEAM[s.team].c, transparent: true, depthTest: false, toneMapped: false })); mark.renderOrder = 4; g.add(mark);
    this.W.add(g); o = { g, hull, burn, mark, bub, fl: 0, key }; this.ships.set(s.id, o); return o; }
  shieldHit(id) { const o = this.ships.get(id); if (o) o.fl = 1; }
  burst(p, size, T, col) { const b = this.bursts[this.bn = (this.bn + 1) % this.bursts.length]; b.s.position.set(p[0], p[1], p[2]); b.s.material.color.set(col); b.t = 0; b.T = T; b.size = size; b.s.visible = true; }
  boom(p, k) { const R = [10, 18, 28][k] || 10; this.burst(p, R * 5, 0.9, 0xffc070); this.burst(p, R * 2.4, 0.45, 0xffffff); for (let i = 0; i < 10 + k * 4; i++) { const b = this.bits[this.bi = (this.bi + 1) % this.bits.length]; b.m.position.set(p[0], p[1], p[2]); b.m.scale.setScalar(0.5 + Math.random() * R * 0.16); b.v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(40 + R * 2); b.w.set(Math.random() * 4, Math.random() * 4, Math.random() * 4); b.t = 2.2; b.m.visible = true; } }
  // o: { me (my ship or null), tgt (the ship I am turned to), lines (what to write), ar }
  update(sim, dt, o) {
    const big = this.table ? 1 : 0, seen = new Set(); if (this.sky) this.sky.visible = !(o.ar && this.table); this.cage.visible = this.table;
    for (const s of sim.ships) { const q = this.ship(s); seen.add(s.id); q.g.visible = s.alive; q.g.position.set(s.p[0], s.p[1], s.p[2]); q.g.quaternion.set(s.q[0], s.q[1], s.q[2], s.q[3]); const L = CLASS[s.cls].len; q.burn.scale.setScalar(L * VIS * (0.35 + 0.6 * s.thr) * (s.in.boost ? 1.5 : 1)); if (q.fl > 0) q.fl = Math.max(0, q.fl - dt * 2.2); const shine = q.fl * 0.45 + (s === o.me && CLASS[s.cls].shield ? 0.06 * s.sh / CLASS[s.cls].shield : 0); q.bub.visible = shine > 0.01; q.bub.material.opacity = shine; q.mark.visible = !!big; q.mark.scale.setScalar(s === o.me ? 34 : 22); q.mark.material.opacity = s === o.me ? 0.9 : 0.55; q.mark.material.color.set(s === o.me ? 0xffe030 : TEAM[s.team].c); }
    for (const [id, q] of this.ships) if (!seen.has(id)) { this.W.remove(q.g); this.ships.delete(id); }
    let n = 0; for (const b of sim.bolts) { if (n >= this.NB) break; _v.set(b.v[0], b.v[1], b.v[2]); const sp = _v.length() || 1; _q.setFromUnitVectors(Z, _v.multiplyScalar(1 / sp)); const pw = b.w >= 0, w = (pw ? WW[b.w] : [0.5, 0.9, 1.6][b.k]) * (big ? 2.6 : 1); _m.compose(_w.set(b.p[0], b.p[1], b.p[2]), _q, _s.set(w, w, (pw ? WL[b.w] : [9, 13, 18][b.k]) * (big ? 1.6 : 1))); this.boltM.setMatrixAt(n, _m); this.boltM.setColorAt(n, _c.set(pw && WC[b.w] ? WC[b.w] : b.team ? 0xff78c0 : 0x78c8ff)); n++; }
    this.boltM.count = n; this.boltM.instanceMatrix.needsUpdate = true; if (this.boltM.instanceColor) this.boltM.instanceColor.needsUpdate = true;
    for (const b of this.bursts) { if (!b.s.visible) continue; b.t += dt; const k = b.t / b.T; if (k >= 1) { b.s.visible = false; continue; } b.s.scale.setScalar(b.size * (0.3 + k * 0.9) * (big ? 1.6 : 1)); b.s.material.opacity = 1 - k; }
    for (const b of this.bits) { if (!b.m.visible) continue; b.t -= dt; if (b.t <= 0) { b.m.visible = false; continue; } b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += b.w.x * dt; b.m.rotation.y += b.w.y * dt; }
    // the sight ahead of your nose; a box on the ship you are turned to and a ring where to shoot to hit it
    const me = o.me, on = me && me.alive; this.sight.visible = this.lead.visible = this.box.visible = false;
    if (on) { const C = { gun: o.gun || CLASS[me.cls].gun }, f = rot(me.q, [0, 0, 1]), cam = o.eye; this.sight.visible = true; this.sight.position.set(me.p[0] + f[0] * 160, me.p[1] + f[1] * 160, me.p[2] + f[2] * 160); this.sight.scale.setScalar(big ? 9 : 3.2); this.face(this.sight, cam);
      const t = o.tgt; if (t && t.alive) { const d = Math.hypot(t.p[0] - me.p[0], t.p[1] - me.p[1], t.p[2] - me.p[2]), T = d / C.gun.speed; this.box.visible = true; this.box.position.set(t.p[0], t.p[1], t.p[2]); this.box.scale.setScalar(CLASS[t.cls].len * VIS * (big ? 1.2 : 0.8)); this.face(this.box, cam);
        if (d < C.gun.speed * C.gun.ttl) { this.lead.visible = true; this.lead.position.set(t.p[0] + (t.v[0] - me.v[0] * 0.5) * T, t.p[1] + (t.v[1] - me.v[1] * 0.5) * T, t.p[2] + (t.v[2] - me.v[2] * 0.5) * T); this.lead.scale.setScalar(Math.max(2.5, d * 0.022) * (big ? 2 : 1)); this.face(this.lead, cam); } } }
    this.draw(sim, o);
  }
  face(m, eye) { if (!eye) return; this.W.worldToLocal(_v.copy(eye)); m.lookAt(_v); }
  draw(sim, o) { const me = o.me, key = [sim.score, sim.over, me && [me.cls, me.next, Math.round(me.hp / 5), Math.round(me.sh / 5), me.alive, Math.ceil(me.dead), me.kills, me.deaths], o.lines, o.n, o.wi, o.xr].join('|'); if (key === this.key) return; this.key = key;
    const g = this.bc.getContext('2d'); g.clearRect(0, 0, 1024, 384); g.fillStyle = 'rgba(6,10,18,.82)'; g.beginPath(); g.roundRect(0, 0, 1024, 384, 26); g.fill(); g.textBaseline = 'middle'; g.textAlign = 'center';
    g.font = '800 84px system-ui, sans-serif'; g.fillStyle = TEAM[0].css; g.fillText(sim.score[0], 400, 70); g.fillStyle = TEAM[1].css; g.fillText(sim.score[1], 624, 70); g.fillStyle = '#8fa3b5'; g.font = '700 30px system-ui, sans-serif'; g.fillText('first to ' + WIN, 512, 72); g.fillText(o.n > 1 ? o.n + ' pilots here' : 'you and the computer', 512, 128);
    if (me) { const C = CLASS[me.cls]; g.textAlign = 'left'; g.fillStyle = TEAM[me.team].css; g.font = '800 40px system-ui, sans-serif'; g.fillText(TEAM[me.team].name + ' · ' + C.name, 40, 190); g.textAlign = 'right'; g.fillStyle = '#cfe0ee'; g.fillText(me.kills + ' down · ' + me.deaths + ' lost', 984, 190);
      const bar = (y, v, max, col, label) => { g.fillStyle = '#1a2533'; g.fillRect(40, y, 944, 30); if (max > 0) { g.fillStyle = col; g.fillRect(40, y, 944 * Math.max(0, v) / max, 30); } g.fillStyle = '#0b0f16'; g.font = '800 22px system-ui, sans-serif'; g.textAlign = 'left'; g.fillText(label, 50, y + 16); };
      bar(226, me.hp, C.hull, '#ffb040', 'HULL'); bar(264, me.sh, C.shield, '#60d8ff', 'SHIELD');
      g.textAlign = 'left'; g.fillStyle = '#ffe07a'; g.font = '800 28px system-ui, sans-serif'; g.fillText('WEAPON: ' + WEAPONS[o.wi | 0].name, 40, 312); g.textAlign = 'right'; g.fillStyle = '#8fa3b5'; g.font = '700 24px system-ui, sans-serif'; g.fillText((o.xr ? 'A / B' : 'WHEEL') + ' changes · ' + ((o.wi | 0) + 1) + ' of ' + WEAPONS.length, 984, 312); }
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '800 38px system-ui, sans-serif'; g.fillText(o.lines || '', 512, 352); this.bt.needsUpdate = true; }
}
