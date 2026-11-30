// Halcyon Greens' wildlife: THE MARKET's own creatures (Polyfork's, data/pets/, built by MIDNIGHT CRUMBS' loader): ducks that paddle the plunge pool and leave a wake, crows on the wing, deer and a hare on the open ground that bolt when you come close, frogs on the bank that jump in, butterflies. Each moves by its own steering; they come once golf-assets/life.json has
import * as THREE from 'three';
import './pfenv.js';
import '../crumbs/pf.js';

export function buildLife(ctx) {
  const { group, groundH, waterAt, pool, splash, poolWater, updaters, rnd, clear, amount = 1 } = ctx, PF = globalThis.MC.pf;
  const life = { list: [], eye: new THREE.Vector3(0, -99, 0), ready: false }, L = life.list;
  const MAT = { clearcoat: 0, roughness: 0.85, envMapIntensity: 0.5 }, cnt = n => Math.max(1, Math.round(n * amount));
  const make = (kind, len, shadow) => { const P = PF.build(kind, { len, smooth: true, mat: MAT }); P.root.userData.dyn = true; P.mesh.castShadow = !!shadow; P.mesh.frustumCulled = false; group.add(P.root); return P; };
  const face = (c, dt, k = 6) => { let d = c.want - c.h; d = Math.atan2(Math.sin(d), Math.cos(d)); c.h += d * Math.min(1, dt * k); c.P.root.rotation.y = Math.atan2(Math.cos(c.h), Math.sin(c.h)); };
  const dry = (x, z, room) => clear(x, z) > room && waterAt(x, z) < groundH(x, z);
  const spot = (cx, cz, r0, r1, room) => { for (let t = 0; t < 60; t++) { const a = rnd() * 6.283, r = r0 + rnd() * (r1 - r0), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (dry(x, z, room)) return [x, z]; } return null; };

  // one that walks the ground: it stands a while, walks to a new place near its home, and runs from you
  const walker = (kind, len, home, o) => { const P = make(kind, len, o.shadow), c = { kind, P, x: home[0], z: home[1], h: rnd() * 6.28, want: 0, st: 'idle', t: 2 + rnd() * 6, tx: 0, tz: 0, home, o }; c.want = c.h; P.play(PF.pick(P.clips, 'idle')); L.push(c);
    c.step = (dt) => {
      const ex = c.x - life.eye.x, ez = c.z - life.eye.z, near = Math.hypot(ex, ez);
      if (near < o.flee && c.st !== 'run') { const a = Math.atan2(ez, ex) + (rnd() - 0.5), p = spot(c.x + Math.cos(a) * o.flee * 1.6, c.z + Math.sin(a) * o.flee * 1.6, 0, 3, o.room) || spot(home[0], home[1], 0, o.range, o.room); if (p) { c.tx = p[0]; c.tz = p[1]; c.st = 'run'; P.play(PF.pick(P.clips, 'run'), 0.15, 1.3); } }
      if (c.st === 'idle') { if ((c.t -= dt) < 0) { const p = spot(home[0], home[1], 0, o.range, o.room); if (p) { c.tx = p[0]; c.tz = p[1]; c.st = 'walk'; P.play(PF.pick(P.clips, 'walk'), 0.3); } else c.t = 3; } }
      else { const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz), v = c.st === 'run' ? o.run : o.walk; c.want = Math.atan2(dz, dx); face(c, dt, c.st === 'run' ? 9 : 4);
        const nx = c.x + Math.cos(c.h) * v * dt, nz = c.z + Math.sin(c.h) * v * dt; if (dry(nx, nz, o.room * 0.5)) { c.x = nx; c.z = nz; } else c.t = 0, c.st = 'idle';
        if (d < 0.35 || c.st === 'idle') { c.st = 'idle'; c.t = 4 + rnd() * 9; P.play(PF.pick(P.clips, 'idle'), 0.4); } }
      P.root.position.set(c.x, groundH(c.x, c.z), c.z); P.mixer.update(dt);
    }; return c; };
  // a duck on the plunge pool: it paddles about, rides the water's own height and leaves a wake in it
  const duck = () => { const P = make('duck', 0.5, true), a = rnd() * 6.28, r = rnd() * 2.2, c = { kind: 'duck', P, x: pool.x + Math.cos(a) * r, z: pool.z + Math.sin(a) * r, h: rnd() * 6.28, want: 0, v: 0.1, ph: rnd() * 9, w: 0 }; c.want = c.h; P.play(PF.pick(P.clips, 'walk'), 0, 0.5); L.push(c);
    c.step = (dt, t) => {
      let dx = Math.cos(c.h) + Math.cos(t * 0.23 + c.ph) * 0.7, dz = Math.sin(c.h) + Math.sin(t * 0.31 + c.ph * 2) * 0.7; const ox = c.x - pool.x, oz = c.z - pool.z, d = Math.hypot(ox, oz) || 1, e = d - 2.6; if (e > 0) { dx -= ox / d * e * 3; dz -= oz / d * e * 3; }
      for (const o of L) if (o !== c && o.kind === 'duck') { const qx = c.x - o.x, qz = c.z - o.z, q = qx * qx + qz * qz; if (q < 0.6 && q > 1e-5) { dx += qx; dz += qz; } }
      c.want = Math.atan2(dz, dx); face(c, dt, 0.9); const want = 0.1 + 0.14 * Math.sin(t * 0.17 + c.ph) ** 2; c.v += (want - c.v) * Math.min(1, dt); c.x += Math.cos(c.h) * c.v * dt; c.z += Math.sin(c.h) * c.v * dt;
      if ((c.w += dt) > 0.1) { c.w = 0; splash(c.x - Math.cos(c.h) * 0.12, c.z - Math.sin(c.h) * 0.12, 0.0022 + c.v * 0.012); }
      P.root.position.set(c.x, pool.y - 0.16 + (poolWater ? poolWater.at(c.x - pool.x, c.z - pool.z) : 0), c.z); P.root.rotation.z = Math.sin(t * 1.3 + c.ph) * 0.03; P.mixer.update(dt * (0.4 + c.v * 3));
    }; return c; };
  // a crow on the wing: wide turns over the garden, higher and lower
  const crow = (i) => { const P = make('crow', 0.46, false), c = { kind: 'crow', P, a: rnd() * 6.28, r: 9 + rnd() * 9, y: 5 + rnd() * 4, sp: (0.16 + rnd() * 0.1) * (i % 2 ? 1 : -1), ph: rnd() * 9, cx: 6 + rnd() * 6, cz: -6 - rnd() * 8 }; P.play(PF.pick(P.clips, 'fly') || PF.pick(P.clips, 'run')); L.push(c);
    c.step = (dt, t) => { c.a += c.sp * dt; const r = c.r + Math.sin(t * 0.11 + c.ph) * 3, x = c.cx + Math.cos(c.a) * r, z = c.cz + Math.sin(c.a) * r, y = c.y + Math.sin(t * 0.19 + c.ph) * 1.2;
      c.x = x; c.z = z; P.root.position.set(x, y, z); const hx = -Math.sin(c.a) * Math.sign(c.sp), hz = Math.cos(c.a) * Math.sign(c.sp); P.root.rotation.set(0, Math.atan2(hx, hz), -0.35 * Math.sign(c.sp), 'YXZ'); P.mixer.update(dt); }; return c; };
  // a frog on the pool's bank: it sits, and jumps in when you come near or when it likes; it comes out somewhere else
  const frog = () => { const P = make('frog', 0.16, false), c = { kind: 'frog', P, st: 'sit', t: 12 + rnd() * 30, x: 0, z: 0, y: 0, h: 0, want: 0, k: 0, fx: 0, fz: 0, fy: 0 }; L.push(c);
    const sit = () => { for (let n = 0; n < 40; n++) { const a = rnd() * 6.28, r = 4.3 + rnd() * 0.7, x = pool.x + Math.cos(a) * r, z = pool.z + Math.sin(a) * r, g = groundH(x, z); if (g > pool.y + 0.02 && g < pool.y + 0.9) { c.x = x; c.z = z; c.y = g; c.h = c.want = Math.atan2(pool.z - z, pool.x - x); break; } } c.st = 'sit'; c.t = 14 + rnd() * 30; P.root.visible = true; P.play(PF.pick(P.clips, 'idle'), 0.2); };
    sit();
    c.step = (dt) => {
      if (c.st === 'sit') { if ((c.t -= dt) < 0 || Math.hypot(c.x - life.eye.x, c.z - life.eye.z) < 3) { c.st = 'jump'; c.k = 0; c.fx = c.x; c.fz = c.z; c.fy = c.y; P.play(PF.pick(P.clips, 'run'), 0.05, 1.6); } }
      else if (c.st === 'jump') { c.k += dt / 0.55; const k = Math.min(1, c.k), d = 1.5; c.x = c.fx + Math.cos(c.h) * d * k; c.z = c.fz + Math.sin(c.h) * d * k; c.y = c.fy + (pool.y - c.fy) * k + 0.5 * 4 * k * (1 - k); if (k >= 1) { splash(c.x, c.z, 0.035); c.st = 'under'; c.t = 5 + rnd() * 8; P.root.visible = false; } }
      else if ((c.t -= dt) < 0) sit();
      face(c, dt, 20); P.root.position.set(c.x, c.y, c.z); if (c.st !== 'under') P.mixer.update(dt);
    }; return c; };
  // a butterfly over the bank
  const fly = () => { const P = make('butterfly', 0.11, false), p = spot(pool.x - 5, pool.z + 6, 0, 9, 0.3) || [pool.x - 5, pool.z + 6], c = { kind: 'butterfly', P, cx: p[0], cz: p[1], ph: rnd() * 9, x: p[0], z: p[1] }; P.play(PF.pick(P.clips, 'fly')); L.push(c);
    c.step = (dt, t) => { const x = c.cx + Math.sin(t * 0.31 + c.ph) * 2.2 + Math.sin(t * 1.3 + c.ph * 2) * 0.4, z = c.cz + Math.cos(t * 0.23 + c.ph * 3) * 2.2 + Math.cos(t * 1.1 + c.ph) * 0.4, y = groundH(x, z) + 0.7 + Math.sin(t * 0.9 + c.ph) * 0.35 + Math.sin(t * 5 + c.ph) * 0.05;
      P.root.rotation.y = Math.atan2(x - c.x, z - c.z); c.x = x; c.z = z; P.root.position.set(x, y, z); P.mixer.update(dt * 1.4); }; return c; };

  fetch('golf-assets/life.json').then(r => r.ok ? r.json() : null).then((d) => {
    if (!d) return; window.PFDATA = Object.assign(window.PFDATA || {}, d);
    for (let i = 0; i < cnt(2); i++) duck();
    for (let i = 0; i < cnt(3); i++) crow(i);
    for (let i = 0; i < cnt(3); i++) frog();
    for (let i = 0; i < cnt(3); i++) fly();
    const far = spot(0, 0, 16, 30, 3.5); if (far) { for (let i = 0; i < cnt(2); i++) { const p = spot(far[0], far[1], 0, 4, 2) || far; walker('deer', 1.5, p, { walk: 0.55, run: 4.2, flee: 7, range: 9, room: 2, shadow: true }); } }
    const lawn = spot(0, 0, 9, 20, 2); if (lawn) walker('hare', 0.45, lawn, { walk: 0.7, run: 3.6, flee: 4.5, range: 7, room: 1.2, shadow: true });
    life.ready = true;
  }).catch(() => { });
  updaters.push((dt, t) => { dt = Math.min(dt, 0.05); for (const c of L) c.step(dt, t); });
  return life;
}
