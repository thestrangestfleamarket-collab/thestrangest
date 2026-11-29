// Water: gravity-driven droplets for taps and soap, basin fill/drain, and the spiralling rinse of a vacuum flush.
import { THREE } from './util.js';
import { updaters } from './sys.js';

export function makeFluid(app, root) {
  const MAX = 260, im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.0055, 0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85 }), MAX);
  im.frustumCulled = false; im.count = 0; root.add(im);
  const m = new THREE.Matrix4(), col = new THREE.Color(), parts = [], taps = [], bowls = [], basins = [];
  const WATER = 0xcfe6f5, RINSE = 0x3f74e0;
  const api = {
    basin(b) { basins.push(b); b.vol = 0; b.apply(0); return b; },
    drop(x, y, z, vx, vy, vz, c, kill, basin) { if (parts.length < MAX) parts.push({ x, y, z, vx, vy, vz, c, kill, basin, mode: 0 }); },
    tap(spout, dir, basin, secs = 4.2) { taps.push({ spout, dir, basin, t: secs, acc: 0 }); },
    flush(b) { if (b.t > 0) return; b.t = 4.0; b.acc = 0; if (!bowls.includes(b)) bowls.push(b); },
    spray(p, d) { for (let i = 0; i < 70; i++) { const k = 1.6 + Math.random() * 1.8; api.drop(p.x, p.y, p.z, d.x * k + (Math.random() - 0.5) * 0.9, 0.5 + (Math.random() - 0.5) * 1.2, d.z * k + (Math.random() - 0.5) * 0.9, 0xf4f4f0, p.y - 0.45 - Math.random() * 0.2, null); } },
    soap(p, basin) { for (let i = 0; i < 5; i++) api.drop(p.x, p.y - i * 0.01, p.z, 0, -0.1, 0, 0xf4f0e6, basin.killY(), basin); },
  };
  updaters.push((dt) => {
    dt = Math.min(dt, 0.033);
    for (let i = taps.length - 1; i >= 0; i--) {
      const t = taps[i]; t.t -= dt; t.acc += dt * 150;
      while (t.acc >= 1) { t.acc -= 1; api.drop(t.spout.x + (Math.random() - 0.5) * 0.006, t.spout.y, t.spout.z + (Math.random() - 0.5) * 0.006, t.dir.x * 0.18, -0.35, t.dir.z * 0.18, WATER, t.basin.killY(), t.basin); }
      if (t.t <= 0) taps.splice(i, 1);
    }
    for (let i = bowls.length - 1; i >= 0; i--) {
      const b = bowls[i]; b.t -= dt; const e = 4.0 - b.t;
      b.flap.rotation.z = -1.35 * Math.min(1, Math.max(0, e < 3 ? (e - 0.15) * 5 : (3.4 - e) * 3));
      if (e < 1.3) { b.acc += dt * 46; while (b.acc >= 1 && parts.length < MAX) { b.acc -= 1; parts.push({ mode: 1, b, r: b.R * (0.92 + Math.random() * 0.08), ang: Math.random() * 6.283, c: RINSE }); } }
      if (b.t <= 0) { b.t = 0; b.flap.rotation.z = 0; bowls.splice(i, 1); }
    }
    for (const b of basins) { if (b.vol > 0) { b.vol = Math.max(0, b.vol - dt * (0.22 + 0.8 * b.vol)); b.apply(b.vol); } }
    let n = 0;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; let dead = false;
      if (p.mode === 0) { p.vy -= 9.81 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.kill) { dead = true; if (p.basin) p.basin.vol = Math.min(1.2, p.basin.vol + 0.011); } }
      else { const b = p.b; p.r -= (0.035 + 0.3 * (1 - p.r / b.R)) * dt; p.ang += 0.75 / Math.max(p.r, 0.03) * dt; if (p.r < 0.03) dead = true; p.x = b.c.x + Math.cos(p.ang) * p.r * 1.15; p.z = b.c.z + Math.sin(p.ang) * p.r * 0.95; p.y = b.y - (b.R - p.r) * 1.6; }
      if (dead) { parts[i] = parts[parts.length - 1]; parts.pop(); }
    }
    for (const p of parts) { m.makeTranslation(p.x, p.y, p.z); im.setMatrixAt(n, m); im.setColorAt(n, col.set(p.c)); n++; }
    if (n || im.count) { im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
  });
  return api;
}
