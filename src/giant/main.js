// GIANT: a test of a giant in a city of big blocks, for a Quest 3 or a screen: a fist or a leg knocks blocks out, and what they held up falls
(function () {
  'use strict';
  const Q = new URLSearchParams(location.search), num = (k, d) => Q.has(k) ? +Q.get(k) : d;
  const S = num('tall', 60), BW = 8, BH = 6, PITCH = 44, NL = Math.max(2, Math.round(num('n', 14) / 2) * 2), HALF = NL * PITCH / 2;
  const MAXH = 14, GRAV = 20, R_HAND = 6.5, R_LEG = 6, HIT = 6, CAP = num('cap', 600), DN = 260;
  let seed = num('seed', 7) >>> 0;
  const rnd = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const V = () => new THREE.Vector3(), clamp = (x, a, b) => x < a ? a : x > b ? b : x;

  const canvas = document.getElementById('gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.xr.enabled = true; renderer.info.autoReset = false;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9ec4e8); scene.fog = new THREE.Fog(0x9ec4e8, 5, 20);
  const rig = new THREE.Group(); rig.scale.setScalar(S); rig.position.set(0, 0, 0); scene.add(rig);
  const camera = new THREE.PerspectiveCamera(70, 1, .05, 80); camera.position.set(0, 1.7, 0); camera.rotation.order = 'YXZ'; rig.add(camera);
  scene.add(new THREE.HemisphereLight(0xcfe2ff, 0x5a544c, 1.5));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.2); sun.position.set(.5, 1, .3); scene.add(sun);

  const tex = (w, h, draw, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } return t; };
  const wall = tex(64, 64, g => { g.fillStyle = '#d9d6d0'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#c4c0b8'; g.fillRect(0, 0, 64, 3); g.fillStyle = '#33475c'; for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) g.fillRect(6 + c * 20, 9 + r * 30, 12, 18); g.fillStyle = '#7fa1bd'; for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) g.fillRect(6 + c * 20, 9 + r * 30, 12, 5); });
  const roof = tex(16, 16, g => { g.fillStyle = '#8c8880'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#7a766f'; g.fillRect(0, 0, 16, 1); g.fillRect(0, 0, 1, 16); });
  const street = tex(128, 128, g => { g.fillStyle = '#3d3f43'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#9a978f'; g.fillRect(25, 25, 78, 78); g.fillStyle = '#6f7a5c'; g.fillRect(30, 30, 68, 68); g.fillStyle = '#d8d2a8'; for (let i = 0; i < 128; i += 16) { g.fillRect(i + 4, 0, 8, 1); g.fillRect(i + 4, 127, 8, 1); g.fillRect(0, i + 4, 1, 8); g.fillRect(127, i + 4, 1, 8); } }, true);
  street.repeat.set(4400 / PITCH, 4400 / PITCH); street.anisotropy = 4;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4400, 4400), new THREE.MeshLambertMaterial({ map: street })); ground.rotation.x = -Math.PI / 2; scene.add(ground);

  const lots = []; let N = 0; const HX = [], HY = [], HZ = [], BL = [], BC = [], COL = [];
  const TONES = [[.86, .84, .8], [.78, .7, .6], [.62, .68, .76], [.7, .58, .5], [.82, .8, .7], [.56, .6, .64], [.74, .76, .7]];
  for (let lz = 0; lz < NL; lz++) for (let lx = 0; lx < NL; lx++) {
    const cx = (lx + .5) * PITCH - HALF, cz = (lz + .5) * PITCH - HALF, d = Math.min(1, Math.hypot(cx, cz) / HALF);
    if (rnd() < .1) { lots.push(null); continue; }
    const nx = 2 + (rnd() < .55 ? 1 : 0), nz = 2 + (rnd() < .55 ? 1 : 0), ny = clamp(Math.round(2 + rnd() * (3 + 11 * (1 - d) * (1 - d))), 2, MAXH), tone = TONES[Math.floor(rnd() * TONES.length)];
    const L = { i: lots.length, nx, ny, nz, ox: cx - nx * BW / 2, oz: cz - nz * BW / 2, occ: new Int32Array(nx * ny * nz), home: null, dirty: false, px: 0, pz: 0 };
    for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
      const c = (y * nz + z) * nx + x, k = (y === 0 ? .8 : 1) * (.94 + rnd() * .1); L.occ[c] = N;
      HX.push(L.ox + (x + .5) * BW); HY.push((y + .5) * BH); HZ.push(L.oz + (z + .5) * BW); BL.push(L.i); BC.push(c); COL.push(tone[0] * k, tone[1] * k, tone[2] * k); N++;
    }
    L.home = L.occ.slice(); lots.push(L);
  }
  const ST = new Uint8Array(N);
  const geo = new THREE.BoxGeometry(BW - .2, BH - .12, BW - .2); geo.clearGroups(); geo.addGroup(0, 12, 0); geo.addGroup(12, 12, 1); geo.addGroup(24, 12, 0);
  const mesh = new THREE.InstancedMesh(geo, [new THREE.MeshLambertMaterial({ map: wall }), new THREE.MeshLambertMaterial({ map: roof })], N);
  mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(mesh);
  const MA = mesh.instanceMatrix.array, _c = new THREE.Color(); let moved = true;
  for (let i = 0; i < N; i++) mesh.setColorAt(i, _c.setRGB(COL[i * 3], COL[i * 3 + 1], COL[i * 3 + 2]));
  const putHome = i => { const o = i * 16; MA.fill(0, o, o + 16); MA[o] = MA[o + 5] = MA[o + 10] = MA[o + 15] = 1; MA[o + 12] = HX[i]; MA[o + 13] = HY[i]; MA[o + 14] = HZ[i]; };
  const _m = new THREE.Matrix4(), _p = V(), _s = V(), _one = new THREE.Vector3(1, 1, 1), _q = new THREE.Quaternion(), _e = new THREE.Euler();
  const putDeb = d => { moved = true; _m.compose(_p.set(d.x, d.y, d.z), d.q, d.k === 1 ? _one : _s.setScalar(d.k)); _m.toArray(MA, d.id * 16); };

  const dustGeo = new THREE.BufferGeometry(), DP = new Float32Array(DN * 3).fill(-9999), DV = new Float32Array(DN * 3), DT = new Float32Array(DN); let dn = 0;
  dustGeo.setAttribute('position', new THREE.BufferAttribute(DP, 3).setUsage(THREE.DynamicDrawUsage));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 11 / S, color: 0xc9c2b6, transparent: true, opacity: .5, depthWrite: false })); dust.frustumCulled = false; scene.add(dust);
  const puff = (x, y, z) => { const i = dn = (dn + 1) % DN; DP[i * 3] = x; DP[i * 3 + 1] = y; DP[i * 3 + 2] = z; DV[i * 3] = (rnd() - .5) * 8; DV[i * 3 + 1] = 2 + rnd() * 5; DV[i * 3 + 2] = (rnd() - .5) * 8; DT[i] = 1.6 + rnd(); };

  let AC = null, lastSnd = 0, sndN = 0;
  const audio = () => { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (AC && AC.state === 'suspended') AC.resume(); };
  const crash = n => { if (!AC || AC.currentTime - lastSnd < .07) return; lastSnd = AC.currentTime; const len = .25 + Math.min(.5, n * .03), b = AC.createBuffer(1, Math.floor(AC.sampleRate * len), AC.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) { const t = i / a.length; a[i] = (Math.random() * 2 - 1) * (1 - t) * (1 - t); }
    const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = 260 + Math.random() * 240; g.gain.value = Math.min(.9, .25 + n * .05); s.connect(f); f.connect(g); g.connect(AC.destination); s.start(); };

  const G = { debris: [], broken: 0, left: N, t: 0, fps: 0, cost: 0, hits: 0 };
  const lotAt = (x, z) => { const lx = Math.floor((x + HALF) / PITCH), lz = Math.floor((z + HALF) / PITCH); return lx < 0 || lz < 0 || lx >= NL || lz >= NL ? null : lots[lz * NL + lx]; };
  const staticAt = (x, y, z) => { const L = lotAt(x, z); if (!L || y < 0) return -1; const cx = Math.floor((x - L.ox) / BW), cz = Math.floor((z - L.oz) / BW), cy = Math.floor(y / BH); return cx < 0 || cz < 0 || cx >= L.nx || cz >= L.nz || cy >= L.ny ? -1 : L.occ[(cy * L.nz + cz) * L.nx + cx]; };
  function breakBlock(id, vx, vy, vz) {
    if (ST[id] !== 0) return null; const L = lots[BL[id]]; ST[id] = 1; L.occ[BC[id]] = -1; L.dirty = true; G.left--; G.broken++; sndN++;
    const d = { id, x: HX[id], y: HY[id], z: HZ[id], vx, vy, vz, q: new THREE.Quaternion(), wx: (rnd() - .5) * 3, wy: (rnd() - .5) * 3, wz: (rnd() - .5) * 3, rest: 0, asleep: false, held: null, thrown: false, k: 1, dying: false };
    G.debris.push(d); puff(d.x, d.y, d.z); return d;
  }
  function hitSphere(cx, cy, cz, r, vx, vy, vz) {
    let n = 0; const x0 = cx - r, x1 = cx + r, z0 = cz - r, z1 = cz + r;
    for (let lz = Math.max(0, Math.floor((z0 + HALF) / PITCH)); lz <= Math.min(NL - 1, Math.floor((z1 + HALF) / PITCH)); lz++) for (let lx = Math.max(0, Math.floor((x0 + HALF) / PITCH)); lx <= Math.min(NL - 1, Math.floor((x1 + HALF) / PITCH)); lx++) {
      const L = lots[lz * NL + lx]; if (!L) continue;
      const ax = Math.max(0, Math.floor((x0 - L.ox) / BW)), bx = Math.min(L.nx - 1, Math.floor((x1 - L.ox) / BW)), az = Math.max(0, Math.floor((z0 - L.oz) / BW)), bz = Math.min(L.nz - 1, Math.floor((z1 - L.oz) / BW)), ay = Math.max(0, Math.floor((cy - r) / BH)), by = Math.min(L.ny - 1, Math.floor((cy + r) / BH));
      for (let y = ay; y <= by; y++) for (let z = az; z <= bz; z++) for (let x = ax; x <= bx; x++) {
        const id = L.occ[(y * L.nz + z) * L.nx + x]; if (id < 0) continue;
        const dx = cx - clamp(cx, HX[id] - BW / 2, HX[id] + BW / 2), dy = cy - clamp(cy, HY[id] - BH / 2, HY[id] + BH / 2), dz = cz - clamp(cz, HZ[id] - BW / 2, HZ[id] + BW / 2);
        if (dx * dx + dy * dy + dz * dz > r * r) continue;
        breakBlock(id, vx * 1.1 + (rnd() - .5) * 6, vy * 1.1 + 3 + rnd() * 5, vz * 1.1 + (rnd() - .5) * 6); const l = Math.hypot(vx, vz) || 1; L.px = vx / l; L.pz = vz / l; n++;
      }
    }
    return n;
  }
  const _seen = new Uint8Array(9 * MAXH), _qu = new Int32Array(9 * MAXH);
  function settle(L) {
    L.dirty = false; const { nx, ny, nz, occ } = L, n = nx * ny * nz; _seen.fill(0, 0, n); let h = 0, t = 0;
    for (let c = 0; c < nx * nz; c++) if (occ[c] >= 0) { _seen[c] = 1; _qu[t++] = c; }
    const go = c => { if (occ[c] >= 0 && !_seen[c]) { _seen[c] = 1; _qu[t++] = c; } };
    while (h < t) { const c = _qu[h++], x = c % nx, z = Math.floor(c / nx) % nz, y = Math.floor(c / (nx * nz)); if (x > 0) go(c - 1); if (x < nx - 1) go(c + 1); if (z > 0) go(c - nx); if (z < nz - 1) go(c + nx); if (y > 0) go(c - nx * nz); if (y < ny - 1) go(c + nx * nz); }
    for (let c = 0; c < n; c++) if (occ[c] >= 0 && !_seen[c]) breakBlock(occ[c], L.px * 5 + (rnd() - .5) * 3, -1 - rnd() * 2, L.pz * 5 + (rnd() - .5) * 3);
    L.dirty = false;
    for (const d of G.debris) if (d.asleep && lotAt(d.x, d.z) === L) { d.asleep = false; d.rest = 0; }
  }
  function kick(cx, cy, cz, r, vx, vy, vz) { for (const d of G.debris) { if (d.held || d.dying) continue; const dx = d.x - cx, dy = d.y - cy, dz = d.z - cz; if (dx * dx + dy * dy + dz * dz < (r + 3) * (r + 3)) { d.vx = vx * 1.1 + (rnd() - .5) * 4; d.vy = vy + 4 + rnd() * 4; d.vz = vz * 1.1 + (rnd() - .5) * 4; d.asleep = false; d.rest = 0; } } }
  function strike(cx, cy, cz, r, vx, vy, vz) { const n = hitSphere(cx, cy, cz, r, vx, vy, vz); kick(cx, cy, cz, r, vx, vy, vz); G.hits += n; return n; }

  function physics(dt) {
    for (const L of lots) if (L && L.dirty) settle(L);
    const D = G.debris;
    for (let i = D.length - 1; i >= 0; i--) {
      const d = D[i];
      if (d.dying) { d.k -= dt * 2.5; if (d.k <= 0) { ST[d.id] = 2; moved = true; MA.fill(0, d.id * 16, d.id * 16 + 16); D.splice(i, 1); } else putDeb(d); continue; }
      if (d.held || d.asleep) continue;
      d.vy -= GRAV * dt; const ox = d.x, oy = d.y, oz = d.z; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      const hit = staticAt(d.x, d.y, d.z);
      if (hit >= 0) {
        const sp = Math.hypot(d.vx, d.vy, d.vz);
        if (sp > (d.thrown ? 12 : 24)) { breakBlock(hit, d.vx * .5, d.vy * .5 + 2, d.vz * .5); d.vx *= .55; d.vy *= .55; d.vz *= .55; }
        else { d.x = ox; d.y = oy; d.z = oz; if (d.vy < 0 && staticAt(ox, oy - BH * .55, oz) >= 0) { d.vy = 0; d.vx *= .5; d.vz *= .5; } else { d.vx *= -.25; d.vz *= -.25; d.vy = Math.min(d.vy, 0); } d.wx *= .5; d.wy *= .5; d.wz *= .5; }
      }
      let grounded = false;
      if (d.y < BH / 2) { d.y = BH / 2; if (d.vy < -3) { d.vy *= -.22; puff(d.x, 1, d.z); } else d.vy = 0; d.vx *= .7; d.vz *= .7; d.wx *= .6; d.wy *= .6; d.wz *= .6; grounded = true; }
      if (d.wx || d.wy || d.wz) { d.q.premultiply(_q.setFromEuler(_e.set(d.wx * dt, d.wy * dt, d.wz * dt))); }
      const slow = d.vx * d.vx + d.vy * d.vy + d.vz * d.vz < 1.5;
      if (slow && (grounded || hit >= 0)) { d.rest += dt; if (d.rest > .6) { d.asleep = true; d.thrown = false; d.vx = d.vy = d.vz = 0; } } else d.rest = 0;
      putDeb(d);
    }
    for (let i = 0, k = D.length - CAP, n = 0; i < D.length && k > 0 && n < 8; i++) if (D[i].asleep && !D[i].dying) { D[i].dying = true; k--; n++; }
    for (let i = 0; i < DN; i++) if (DT[i] > 0) { DT[i] -= dt; const o = i * 3; if (DT[i] <= 0) DP[o + 1] = -9999; else { DP[o] += DV[o] * dt; DP[o + 1] += DV[o + 1] * dt; DP[o + 2] += DV[o + 2] * dt; DV[o + 1] -= 2 * dt; } }
    if (sndN) { crash(sndN); sndN = 0; }
  }

  const hands = [0, 1].map(i => {
    const g = renderer.xr.getController(i), fist = new THREE.Mesh(new THREE.SphereGeometry(.095, 14, 10), new THREE.MeshLambertMaterial({ color: 0xd9a57a })); fist.scale.set(1, .85, 1.2); g.add(fist); rig.add(g);
    const h = { g, p: V(), last: V(), v: V(), has: false, src: null, held: null, grip: false, prev: [] };
    g.addEventListener('connected', e => { h.src = e.data; }); g.addEventListener('disconnected', () => { h.src = null; h.has = false; drop(h); });
    g.addEventListener('squeezestart', () => { h.grip = true; grab(h); }); g.addEventListener('squeezeend', () => { h.grip = false; drop(h); });
    return h;
  });
  function grab(h) {
    let best = null, bd = 11 * 11; for (const d of G.debris) { if (d.held || d.dying) continue; const q = (d.x - h.p.x) ** 2 + (d.y - h.p.y) ** 2 + (d.z - h.p.z) ** 2; if (q < bd) { bd = q; best = d; } }
    if (!best) { let id = -1; for (const [ax, ay, az] of [[0, 0, 0], [0, -4, 0], [4, 0, 0], [-4, 0, 0], [0, 0, 4], [0, 0, -4], [0, 4, 0]]) { id = staticAt(h.p.x + ax, h.p.y + ay, h.p.z + az); if (id >= 0) break; } if (id >= 0) best = breakBlock(id, 0, 0, 0); }
    if (best) { best.held = h; best.asleep = false; h.held = best; buzz(h, .5, 40); }
  }
  function drop(h) { const d = h.held; if (!d) return; h.held = null; d.held = null; d.thrown = true; d.rest = 0; d.vx = h.v.x * 1.6; d.vy = h.v.y * 1.6; d.vz = h.v.z * 1.6; }
  const buzz = (h, a, ms) => { try { const hp = h.src && h.src.gamepad && h.src.gamepad.hapticActuators && h.src.gamepad.hapticActuators[0]; if (hp) hp.pulse(a, ms); } catch (e) {} };

  const pc = document.createElement('canvas'); pc.width = 256; pc.height = 128; const pg = pc.getContext('2d'), ptex = new THREE.CanvasTexture(pc); ptex.colorSpace = THREE.SRGBColorSpace;
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(.17, .085), new THREE.MeshBasicMaterial({ map: ptex, transparent: true })); panel.position.set(0, .09, -.02); panel.rotation.x = -.9; panel.visible = false; hands[0].g.add(panel);
  const hud = document.getElementById('hud'); let hudT = 0;
  function board() {
    const pct = Math.round(100 * (N - G.left) / N), line = pct + '% LEVELLED', sub = G.fps.toFixed(0) + ' FPS  ' + G.debris.length + ' LOOSE';
    if (renderer.xr.isPresenting) { pg.clearRect(0, 0, 256, 128); pg.fillStyle = 'rgba(12,14,20,.82)'; pg.fillRect(0, 0, 256, 128); pg.fillStyle = '#ffd27a'; pg.font = 'bold 34px monospace'; pg.fillText(line, 12, 50); pg.fillStyle = '#e8e4d8'; pg.font = '24px monospace'; pg.fillText(sub, 12, 98); ptex.needsUpdate = true; }
    else if (hud) hud.textContent = line + '   ' + sub;
  }

  const head = V(), headLast = V(), headV = V(), _f = V(), _a = V(), _b = V(), keys = new Set(); let look = null, yawK = false, pitch = 0;
  function turn(a) { rig.updateMatrixWorld(true); _a.copy(headReal()).applyMatrix4(rig.matrixWorld); rig.rotation.y += a; rig.updateMatrixWorld(true); _b.copy(headReal()).applyMatrix4(rig.matrixWorld); rig.position.add(_a.sub(_b)); }
  const headReal = () => renderer.xr.isPresenting ? renderer.xr.getCamera().position : camera.position;
  const headQuat = () => renderer.xr.isPresenting ? renderer.xr.getCamera().quaternion : camera.quaternion;
  function input(dt) {
    let mx = 0, mz = 0, tx = 0;
    if (keys.has('KeyW')) mz -= 1; if (keys.has('KeyS')) mz += 1; if (keys.has('KeyA')) mx -= 1; if (keys.has('KeyD')) mx += 1;
    for (const h of hands) { const gp = h.src && h.src.gamepad; if (!gp || gp.axes.length < 4) continue; const left = h.src.handedness === 'left'; if (left) { mx += gp.axes[2]; mz += gp.axes[3]; } else tx += gp.axes[2]; const b = i => !!(gp.buttons[i] && gp.buttons[i].pressed); if (b(5) && !h.prev[5]) reset(); h.prev[5] = b(5); }
    if (Math.abs(tx) > .7) { if (!yawK) { turn(-Math.sign(tx) * Math.PI / 6); yawK = true; } } else if (Math.abs(tx) < .3) yawK = false;
    if (Math.hypot(mx, mz) > .2) { _f.set(mx, 0, mz).applyQuaternion(headQuat()); _f.y = 0; if (_f.lengthSq() > 1e-4) { _f.normalize().applyAxisAngle(THREE.Object3D.DEFAULT_UP, rig.rotation.y).multiplyScalar(Math.min(1, Math.hypot(mx, mz)) * 42 * dt); rig.position.add(_f); } }
    rig.position.x = clamp(rig.position.x, -HALF - 160, HALF + 160); rig.position.z = clamp(rig.position.z, -HALF - 160, HALF + 160);
    rig.updateMatrixWorld(true);
    head.copy(headReal()).applyMatrix4(rig.matrixWorld); headV.copy(head).sub(headLast).divideScalar(dt); headLast.copy(head);
    for (const h of hands) {
      if (!h.g.visible || !renderer.xr.isPresenting) { h.has = false; continue; }
      h.p.setFromMatrixPosition(h.g.matrixWorld); if (h.has) h.v.copy(h.p).sub(h.last).divideScalar(dt); else h.v.set(0, 0, 0); h.last.copy(h.p); h.has = true;
      if (h.held) { const d = h.held; d.x = h.p.x; d.y = h.p.y; d.z = h.p.z; d.vx = h.v.x; d.vy = h.v.y; d.vz = h.v.z; putDeb(d); continue; }
      const sp = h.v.length(); if (sp > HIT && sp < 900) { const n = strike(h.p.x, h.p.y, h.p.z, R_HAND, h.v.x, h.v.y, h.v.z); if (n) buzz(h, Math.min(1, .35 + n * .12), 70); }
    }
    const ls = Math.hypot(headV.x, headV.z);
    if (G.t > .5 && ls > 4 && ls < 900) { const top = head.y * .5; for (let y = BH / 2; y < top; y += BH) strike(head.x, y, head.z, R_LEG, headV.x * 1.3, 4, headV.z * 1.3); }
  }
  function step(dt) { G.t += dt; input(dt); physics(dt); }
  function reset() { for (const d of G.debris) if (d.held) { d.held.held = null; } G.debris.length = 0; ST.fill(0); for (const L of lots) if (L) { L.occ.set(L.home); L.dirty = false; } for (let i = 0; i < N; i++) putHome(i); G.left = N; G.broken = 0; moved = true; }
  reset();
  function punch(nx = 0, ny = 0) { rig.updateMatrixWorld(true); camera.getWorldPosition(_a); _b.set(nx, ny, .5).unproject(camera).sub(_a).normalize(); let n = 0, after = 0; for (let t = 10; t < 420; t += 5) { const k = strike(_a.x + _b.x * t, Math.max(2, _a.y + _b.y * t), _a.z + _b.z * t, R_HAND, _b.x * 70, _b.y * 70, _b.z * 70); n += k; if (n && ++after > 2) break; if (_a.y + _b.y * t < 0) break; } return n; }

  function resize() { if (renderer.xr.isPresenting) return; const w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  window.addEventListener('resize', resize); resize();
  window.addEventListener('keydown', e => { keys.add(e.code); audio(); if (e.code === 'KeyR') reset(); if (e.code === 'KeyQ') turn(Math.PI / 12); if (e.code === 'KeyE') turn(-Math.PI / 12); }); window.addEventListener('keyup', e => keys.delete(e.code)); window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointerdown', e => { audio(); look = { x: e.clientX, y: e.clientY, moved: 0 }; });
  window.addEventListener('pointermove', e => { if (!look) return; const dx = e.clientX - look.x, dy = e.clientY - look.y; look.x = e.clientX; look.y = e.clientY; look.moved += Math.abs(dx) + Math.abs(dy); turn(-dx * .004); pitch = clamp(pitch - dy * .004, -1.4, 1.2); camera.rotation.set(pitch, 0, 0); });
  window.addEventListener('pointerup', () => { if (look && look.moved < 6) punch(look.x / window.innerWidth * 2 - 1, 1 - look.y / window.innerHeight * 2); look = null; });
  pitch = -.45; camera.rotation.set(pitch, 0, 0); rig.rotation.y = Math.PI / 4;

  const btn = document.getElementById('vr');
  if (navigator.xr && navigator.xr.isSessionSupported) navigator.xr.isSessionSupported('immersive-vr').then(ok => { if (ok) btn.hidden = false; }, () => {});
  btn.addEventListener('click', () => { audio(); navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] }).then(s => { renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(1); s.addEventListener('end', () => { panel.visible = false; document.body.classList.remove('in'); setTimeout(resize, 0); }); return renderer.xr.setSession(s).then(() => { panel.visible = true; document.body.classList.add('in'); G.t = 0; }); }).catch(e => console.warn('headset session', e)); });

  let last = 0, acc = 0, fr = 0;
  renderer.setAnimationLoop(now => {
    const raw = (now - last) / 1000; last = now; const dt = clamp(raw, .001, .05), t0 = performance.now();
    step(dt); if (moved) { mesh.instanceMatrix.needsUpdate = true; moved = false; } dustGeo.attributes.position.needsUpdate = true; G.cost += (performance.now() - t0 - G.cost) * .05;
    renderer.info.reset(); renderer.render(scene, camera);
    acc += raw; fr++; if (acc > .5) { G.fps = fr / acc; acc = 0; fr = 0; } hudT -= raw; if (hudT <= 0) { hudT = .5; board(); }
  });
  window.__giant = { G, N, lots, rig, head, renderer, hands, S, strike, punch, reset, turn, staticAt, simulate(s) { for (let i = 0, n = Math.round(s * 60); i < n; i++) { G.t += 1 / 60; physics(1 / 60); } }, stats() { let awake = 0; for (const d of G.debris) if (!d.asleep && !d.dying) awake++; return { blocks: N, left: G.left, loose: G.debris.length, awake, fps: G.fps, cost: G.cost, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; } };
})();
