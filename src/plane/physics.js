// Small real-time physics: hanging curtain pleats (coupled damped pendulums pushed by the player) and loose soft bodies (pillows).
import { THREE, clamp, lerp } from './util.js';
import { updaters, addInteract, heightBoxes, platforms, obstacles, emit, state } from './sys.js';
import { wallZ, UF, CAB_X0, CAB_X1 } from './airframe.js';

const N = 9, G_L = 9.81 / 1.5, TOP = 2.33, RAD = 0.27;
// Each curtain is one continuous sheet of cloth hung from a ceiling track. A row of coupled pendulums drives it; it hangs
// still unless you push through it or the air is rough.
export function makeCurtains(app, root, material, _unused, defs) {
  material.side = THREE.DoubleSide;
  const SUB = 4, COLS = (N - 1) * SUB + 1, ROWS = 12;
  const curtains = defs.map((d, ci) => {
    const fl = d.floor || 0, top = d.top || TOP, len = top - fl - 0.035;
    const g = new THREE.BufferGeometry(), pos = new Float32Array(COLS * (ROWS + 1) * 3), uv = new Float32Array(COLS * (ROWS + 1) * 2), idx = [];
    for (let r = 0; r <= ROWS; r++) for (let k = 0; k < COLS; k++) { uv[(r * COLS + k) * 2] = k / (COLS - 1) * 2; uv[(r * COLS + k) * 2 + 1] = r / ROWS * 6; }
    for (let r = 0; r < ROWS; r++) for (let k = 0; k < COLS - 1; k++) { const a = r * COLS + k, b = a + 1, c = a + COLS, e = c + 1; idx.push(a, c, b, b, c, e); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; root.add(mesh);
    const c = { ...d, fl, top, len, h: top - fl - 1.1, ci, mesh, pos, closed: 0, s: 0, sv: 0, ax: new Float32Array(N), az: new Float32Array(N), vx: new Float32Array(N), vz: new Float32Array(N), awake: 2, drawn: -1 };
    const z0 = d.z, z1 = d.z + d.dir * 0.24;
    addInteract([d.x - 0.1, fl + 0.3, Math.min(z0, z1)], [d.x + 0.1, top - 0.03, Math.max(z0, z1)], 'Curtain', () => { c.closed = c.closed ? 0 : 1; c.awake = 3; emit('sfx', { name: 'curtain', x: d.x, vol: 0.6 }); });
    return c;
  });
  const zOf = (c, i) => c.z + c.dir * (0.025 + i * lerp(0.024, (c.width - 0.05) / (N - 1), c.s));
  const write = (c) => {
    const amp = lerp(0.045, 0.014, c.s), p = c.pos;
    for (let k = 0; k < COLS; k++) {
      const f = k / SUB, i = Math.min(N - 2, Math.floor(f)), t = f - i, ax = lerp(c.ax[i], c.ax[i + 1], t), az = lerp(c.az[i], c.az[i + 1], t), z = lerp(zOf(c, i), zOf(c, i + 1), t), fold = Math.sin(f * Math.PI * 2 + c.ci) * amp;
      for (let r = 0; r <= ROWS; r++) { const q = r / ROWS, o = (r * COLS + k) * 3, sw = Math.sin(ax) * c.len * q, sz = Math.sin(az) * c.len * q, hem = 1 + 0.25 * q;
        p[o] = c.x + sw + fold * hem * (0.35 + 0.65 * q); p[o + 1] = c.top - c.len * q * Math.cos(Math.max(Math.abs(ax), Math.abs(az)) * 0.9); p[o + 2] = z + sz; }
    }
    c.mesh.geometry.attributes.position.needsUpdate = true; c.mesh.geometry.computeVertexNormals();
  };
  for (const c of curtains) write(c);
  let t = 0;
  updaters.push((dt) => {
    dt = Math.min(dt, 0.033); t += dt; const p = app.playerPos ? app.playerPos() : null; if (!p) return;
    for (const c of curtains) {
      const near = Math.abs(p.x - c.x) < 4 && Math.abs(p.y - c.fl - 1.6) < 1.2, H = c.h; if (near || state.turb > 0.05) c.awake = Math.max(c.awake, 1.5); if (c.awake <= 0) continue; c.awake -= dt;
      c.sv += (60 * (c.closed - c.s) - 11 * c.sv) * dt; c.s = clamp(c.s + c.sv * dt, 0, 1);
      let energy = Math.abs(c.sv);
      for (let i = 0; i < N; i++) {
        const zi = zOf(c, i), qx = c.x + Math.sin(c.ax[i]) * H, qz = zi + Math.sin(c.az[i]) * H;
        let fx = 0, fz = 0, dx = qx - p.x, dz = qz - p.z; const d = Math.hypot(dx, dz);
        if (near && d < RAD) { if (d < 1e-3) { dx = 1; dz = 0; } const k = 260 * (RAD - d) / Math.max(d, 1e-3); fx = dx * k; fz = dz * k; }
        const lx = (i > 0 ? c.ax[i - 1] : c.ax[i]) + (i < N - 1 ? c.ax[i + 1] : c.ax[i]) - 2 * c.ax[i], lz = (i > 0 ? c.az[i - 1] : c.az[i]) + (i < N - 1 ? c.az[i + 1] : c.az[i]) - 2 * c.az[i];
        const rough = state.turb * (0.9 * Math.sin(t * 1.7 + c.x * 3.1 + i * 0.9) + 0.5 * Math.sin(t * 2.9 + i)), gz = state.turb * 0.9 * Math.sin(t * 2.3 + c.x + i * 0.4);
        c.vx[i] += (-G_L * Math.sin(c.ax[i]) - 2.2 * c.vx[i] + 9 * lx + fx / H + rough) * dt;
        c.vz[i] += (-G_L * Math.sin(c.az[i]) - 2.2 * c.vz[i] + 9 * lz + fz / H + gz - c.sv * c.dir * 1.2) * dt;
        c.ax[i] = clamp(c.ax[i] + c.vx[i] * dt, -1.2, 1.2); c.az[i] = clamp(c.az[i] + c.vz[i] * dt, -1.2, 1.2);
        energy += Math.abs(c.vx[i]) + Math.abs(c.vz[i]) + Math.abs(c.ax[i]) + Math.abs(c.az[i]);
      }
      if (energy < 0.004 && !state.turb) { if (c.drawn === 0) continue; for (let i = 0; i < N; i++) c.ax[i] = c.az[i] = c.vx[i] = c.vz[i] = 0; c.drawn = 0; } else c.drawn = 1;   // fully at rest: stop touching it
      write(c);
    }
  });
  return curtains;
}

// Loose soft bodies. defs: [{pos:[x,y,z], yaw}]
export function makeLoose(app, root, im, defs, label = 'Pillow', R = 0.07) {
  im.count = defs.length; im.frustumCulled = false; const SND = { Pillow: 'cloth', Blanket: 'cloth', 'Safety card': 'paper', Magazine: 'paper', 'Paper towel': 'paper' }[label] || 'cup';
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), one = new THREE.Vector3(1, 1, 1), dir = new THREE.Vector3(), last = new THREE.Vector3(), pv = new THREE.Vector3();
  const groundAt = (x, z, y, deck) => { let h = deck ? UF : 0, wall = false; for (const b of platforms) { if (!!b.deck !== !!deck || x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue; if (b.top <= y + 0.1 && b.top > h) h = b.top; }
    for (const b of heightBoxes) { if (!!b.deck !== !!deck || x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue; if (b.top <= y + 0.1) { if (b.top > h) h = b.top; } else if (!b.hollow) wall = true; } return wall ? null : h; };
  const bodies = defs.map((d, i) => {
    const b = { i, p: new THREE.Vector3(...d.pos), v: new THREE.Vector3(), yaw: d.yaw || 0, tilt: d.tilt ?? 1.05, spin: 0, roll: 0, rest: true, it: null };
    b.it = addInteract([0, 0, 0], [0, 0, 0], label, () => {
      app.camera.getWorldDirection(dir); const hl = Math.hypot(dir.x, dir.z) || 1; b.v.set(-dir.x / hl * 1.5 + (Math.random() - 0.5) * 0.6, 3.1, -dir.z / hl * 1.5 + (Math.random() - 0.5) * 0.6); b.p.y += 0.12; b.spin = 5 + Math.random() * 4; b.rest = false; emit('sfx', { name: SND, x: b.p.x, vol: 0.5 });
    });
    return b;
  });
  const write = (b) => { e.set(b.roll, b.yaw, b.tilt); q.setFromEuler(e); m.compose(b.p, q, one); im.setMatrixAt(b.i, m); const t = b.it; t.min[0] = b.p.x - 0.12; t.min[1] = b.p.y - 0.06; t.min[2] = b.p.z - 0.13; t.max[0] = b.p.x + 0.12; t.max[1] = b.p.y + 0.08; t.max[2] = b.p.z + 0.13; };
  for (const b of bodies) write(b); im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
  updaters.push((dt) => {
    dt = Math.min(dt, 0.033); let dirty = false;
    const pp = app.playerPos ? app.playerPos() : null;
    if (pp) { pv.copy(pp).sub(last).divideScalar(dt); last.copy(pp); const sp = Math.hypot(pv.x, pv.z);
      if (sp > 0.4 && sp < 8) for (const b of bodies) { if (!b.rest || Math.abs(b.p.x - pp.x) > 0.3 || Math.abs(b.p.z - pp.z) > 0.3) continue; const feet = pp.y - 1.62; if (b.p.y < feet - 0.05 || b.p.y > feet + 0.3) continue;
        b.v.set(pv.x * 1.3 + (Math.random() - 0.5) * 0.5, 1.2, pv.z * 1.3 + (Math.random() - 0.5) * 0.5); b.p.y += 0.03; b.spin = 3 + Math.random() * 3; b.rest = false; } }
    if (pp && state.turb > 0.2 && Math.random() < state.turb * 1.6 * dt) { const b = bodies[Math.floor(Math.random() * bodies.length)]; if (b.rest && b.p.y > -1 && Math.abs(b.p.x - pp.x) < 9) { b.v.set((Math.random() - 0.5) * 0.5, 0.9 + Math.random() * 0.5, (Math.random() - 0.5) * 0.5); b.p.y += 0.02; b.spin = 2; b.rest = false; } }
    for (const b of bodies) {
      if (b.rest) continue; dirty = true; const deck = b.p.y > UF - 0.3, px = b.p.x, pz = b.p.z;
      b.v.y -= 9.81 * dt; b.v.multiplyScalar(1 - 0.5 * dt); b.p.addScaledVector(b.v, dt);
      const w = wallZ(b.p.x, clamp(b.p.y, deck ? UF + 0.1 : 0.1, deck ? UF + 1.6 : 1.7)) - 0.1; if (Math.abs(b.p.z) > w) { b.p.z = Math.sign(b.p.z) * w; b.v.z *= -0.3; }
      const x0 = deck ? 6.7 : CAB_X0 + 0.1, x1 = deck ? 26.2 : CAB_X1 - 0.1; if (b.p.x < x0 || b.p.x > x1) { b.p.x = clamp(b.p.x, x0, x1); b.v.x *= -0.3; }
      const top = deck ? UF + 1.95 : 2.3; if (b.p.y > top) { b.p.y = top; b.v.y = -Math.abs(b.v.y) * 0.2; }
      let h = groundAt(b.p.x, b.p.z, b.p.y - R, deck);
      if (h === null) { b.p.x = px; b.p.z = pz; b.v.x *= -0.35; b.v.z *= -0.35; h = groundAt(px, pz, b.p.y - R, deck) ?? (deck ? UF : 0); }
      b.tilt += b.spin * dt; b.roll += b.spin * 0.4 * dt;
      if (b.p.y - R < h) {
        b.p.y = h + R; const hit = -b.v.y; b.v.y = hit > 1 ? hit * 0.22 : 0; const f = Math.max(0, 1 - 9 * dt); b.v.x *= f; b.v.z *= f; b.spin *= Math.max(0, 1 - 10 * dt);
        b.tilt += (Math.round(b.tilt / Math.PI) * Math.PI - b.tilt) * Math.min(1, 12 * dt); b.roll += (Math.round(b.roll / Math.PI) * Math.PI - b.roll) * Math.min(1, 12 * dt);
        if (hit > 1.5) emit('sfx', { name: SND, x: b.p.x, vol: Math.min(0.5, hit * 0.08), rate: 0.85 });
        if (b.v.lengthSq() < 0.003 && Math.abs(b.spin) < 0.2) { b.rest = true; b.v.set(0, 0, 0); b.tilt = Math.round(b.tilt / Math.PI) * Math.PI; b.roll = Math.round(b.roll / Math.PI) * Math.PI; }
      }
      write(b);
    }
    if (dirty) im.instanceMatrix.needsUpdate = true;
  });
  return bodies;
}

// Service carts: docked in a galley bay until released, then free-rolling bodies the player can push along the floor.
export function makeCarts(app, ims, set, defs) {
  const m = new THREE.Matrix4(), off = new THREE.Vector3(), R = 0.2, REACH = 0.44;
  const carts = defs.map((d, i) => ({ ...d, i, free: false, pending: false, p: new THREE.Vector3(), v: new THREE.Vector3(), yaw: d.yaw, roll: 0 }));
  const write = (c) => { m.makeRotationY(c.yaw); off.set(-0.19, 0, 0).applyMatrix4(m); m.setPosition(c.p.x - off.x, c.fy, c.p.z - off.z); for (const im of ims) { im.setMatrixAt(c.id, m); im.instanceMatrix.needsUpdate = true; }
    if (c.ob) { c.ob.min[0] = c.p.x - 0.17; c.ob.max[0] = c.p.x + 0.17; c.ob.min[2] = c.p.z - 0.17; c.ob.max[2] = c.p.z + 0.17; }
    const t = c.it; t.min[0] = c.p.x - 0.3; t.min[1] = c.fy + 0.05; t.min[2] = c.p.z - 0.3; t.max[0] = c.p.x + 0.3; t.max[1] = c.fy + 1.05; t.max[2] = c.p.z + 0.3; };
  const api = { carts, toggle(i) { const c = carts[i];
    if (c.free) { c.free = false; if (c.ob) c.ob.on = false; const it = set.items[c.id]; it.p = 1; it.v = 0; set.toggle(c.id, 0); c.it.min = c.home[0].slice(); c.it.max = c.home[1].slice(); }
    else if (!c.pending) { set.toggle(c.id, 1); c.pending = true; }
    emit('sfx', { name: 'latch', x: c.out.x, rate: 0.6 }); } };
  for (const c of carts) c.home = [c.it.min.slice(), c.it.max.slice()];
  updaters.push((dt) => {
    dt = Math.min(dt, 0.033); const pp = app.playerPos ? app.playerPos() : null;
    for (const c of carts) {
      if (c.pending && set.items[c.id].p > 0.97 && !set.active.has(c.id)) { c.pending = false; c.free = true; c.p.copy(c.out); c.v.set(0, 0, 0); if (!c.ob) { c.ob = { min: [0, c.fy, 0], max: [0, c.fy + 1.03, 0], on: true, occ: false, cart: c }; obstacles.push(c.ob); } c.ob.on = true; c.yaw = c.yaw0 = c.yaw; write(c); }
      if (!c.free) continue;
      let moving = c.v.lengthSq() > 1e-4;
      if (pp && Math.abs(pp.y - 1.62 - c.fy) < 0.5) { const dx = c.p.x - pp.x, dz = c.p.z - pp.z, d = Math.hypot(dx, dz); if (d < REACH && d > 1e-3) { const k = (REACH - d) * 55 * dt / d; c.v.x += dx * k; c.v.z += dz * k; moving = true; } }
      if (!moving) continue;
      c.v.multiplyScalar(Math.max(0, 1 - 2.2 * dt)); const px = c.p.x, pz = c.p.z; c.p.x += c.v.x * dt; c.p.z += c.v.z * dt;
      for (const o of obstacles) { if (!o.on || o.cart === c || o.max[1] < c.fy + 0.2 || o.min[1] > c.fy + 1.0) continue; const cx = clamp(c.p.x, o.min[0], o.max[0]), cz = clamp(c.p.z, o.min[2], o.max[2]), dx = c.p.x - cx, dz = c.p.z - cz, d2 = dx * dx + dz * dz; if (d2 >= R * R) continue;
        if (d2 > 1e-9) { const d = Math.sqrt(d2), k = (R - d) / d; c.p.x += dx * k; c.p.z += dz * k; c.v.x -= dx / d * (c.v.x * dx + c.v.z * dz) / d * 1.3; c.v.z -= dz / d * (c.v.x * dx + c.v.z * dz) / d * 1.3; } else { c.p.x = px; c.p.z = pz; c.v.multiplyScalar(-0.3); } }
      const w = wallZ(c.p.x, c.fy + 0.45) - R - 0.02; if (Math.abs(c.p.z) > w) { c.p.z = Math.sign(c.p.z) * w; c.v.z *= -0.3; }
      const x0 = c.fy ? 7.2 : CAB_X0 + R, x1 = c.fy ? 26 : CAB_X1 - R; if (c.p.x < x0 || c.p.x > x1) { c.p.x = clamp(c.p.x, x0, x1); c.v.x *= -0.3; }
      const sp = Math.hypot(c.v.x, c.v.z); if (sp > 0.25) { let t = Math.atan2(-c.v.z, c.v.x), dy = ((t - c.yaw + Math.PI * 1.5) % Math.PI) - Math.PI / 2; c.yaw += dy * Math.min(1, 3 * dt); if (!(performance.now() < c.nextRoll)) { c.nextRoll = performance.now() + 3900; emit('sfx', { name: 'cart_roll', x: c.p.x, vol: 0.5 }); } }
      if (sp < 0.02) c.v.set(0, 0, 0);
      write(c);
    }
  });
  return api;
}
