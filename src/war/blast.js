// WAR TABLE: fire and explosions as hot gas in the map's own space, not pictures: each a burst of glowing balls thrown out, swelling and cooling from white through yellow and red, smoke that rises and drifts with the wind, a flash of light on the ground round it, and a scorch left behind
import * as THREE from 'three';

const N = 900, M = 500;
const HEAT = [[1, 0.97, 0.85], [1, 0.82, 0.3], [1, 0.45, 0.08], [0.55, 0.1, 0.02], [0.08, 0.03, 0.02]];

export class Blast {
  constructor(scene, clip) {
    this.scene = scene;
    const ball = new THREE.IcosahedronGeometry(1, 1);
    this.fire = new THREE.InstancedMesh(ball, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, clippingPlanes: clip }), N);
    this.smoke = new THREE.InstancedMesh(ball, new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, depthWrite: false, clippingPlanes: clip }), M);
    for (const m of [this.fire, this.smoke]) { m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, _c.setRGB(0, 0, 0)); m.instanceColor.setUsage(THREE.DynamicDrawUsage); scene.add(m); }
    this.fire.renderOrder = 5; this.smoke.renderOrder = 4;
    this.F = []; this.S = [];
    // two lamps always there (a light added or taken away makes every material be built again), dark until something goes up
    this.lamps = [0, 1].map(() => { const l = new THREE.PointLight(0xffb060, 0, 160, 1.6); scene.add(l); return { l, life: 0 }; });
    this.scorches = [];
    this.wind = new THREE.Vector2();
  }

  /** size: about the picture's width in map pixels */
  explode(x, y, h, size) {
    const n = Math.min(60, 10 + size * 1.2), v = 14 + size * 1.5;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, e = Math.random() * 1.5, s = v * (0.3 + Math.random());
      this.F.push({ x, y: h + 2, z: y, vx: Math.cos(a) * Math.cos(e) * s, vy: Math.sin(e) * s * 1.2 + 4, vz: Math.sin(a) * Math.cos(e) * s, age: 0, life: 0.35 + Math.random() * 0.5, r: size * (0.05 + Math.random() * 0.07) });
    }
    for (let i = 0; i < Math.min(14, 3 + size * 0.3); i++) this.puff(x + (Math.random() - 0.5) * size * 0.5, h + 3 + Math.random() * size * 0.3, y + (Math.random() - 0.5) * size * 0.5, size * 0.16, 0.12);
    const lamp = this.lamps[0].life < this.lamps[1].life ? this.lamps[0] : this.lamps[1];
    lamp.l.position.set(x, h + 10, y); lamp.life = 1; lamp.power = 300 * size;
    if (size > 14) { this.scorches.push({ x, y, r: size * 0.7 }); if (this.scorches.length > 80) this.scorches.shift(); }
    while (this.F.length > N) this.F.shift();
  }

  /** Something burning: a few flames a frame. */
  burn(x, y, h, size, dt) {
    if (Math.random() < dt * 30) this.F.push({ x: x + (Math.random() - 0.5) * size * 0.4, y: h + 1, z: y + (Math.random() - 0.5) * size * 0.4, vx: 0, vy: 9 + Math.random() * 8, vz: 0, age: 0.1, life: 0.5 + Math.random() * 0.4, r: size * 0.12 });
    if (Math.random() < dt * 5) this.puff(x, h + size * 0.5, y, size * 0.14, 0.2);
  }

  puff(x, y, z, r, dark) { this.S.push({ x, y, z, r, age: 0, life: 2.5 + Math.random() * 2, dark: dark + Math.random() * 0.2 }); while (this.S.length > M) this.S.shift(); }

  step(dt, wind) {
    let n = 0;
    for (let i = this.F.length - 1; i >= 0; i--) {
      const p = this.F[i]; p.age += dt;
      if (p.age >= p.life) { this.F.splice(i, 1); continue; }
      p.vy += 14 * dt; p.vx *= 1 - 2.5 * dt; p.vz *= 1 - 2.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    }
    for (const p of this.F) {
      const k = p.age / p.life, f = k * (HEAT.length - 1), a = HEAT[Math.floor(f)], b = HEAT[Math.min(HEAT.length - 1, Math.floor(f) + 1)], u = f - Math.floor(f), r = p.r * (0.6 + k * 1.3);
      _m.makeScale(r, r, r).setPosition(p.x, p.y, p.z); this.fire.setMatrixAt(n, _m);
      this.fire.setColorAt(n, _c.setRGB(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u)); n++;
    }
    this.fire.count = n; this.fire.instanceMatrix.needsUpdate = true; this.fire.instanceColor.needsUpdate = true;
    n = 0;
    for (let i = this.S.length - 1; i >= 0; i--) { const p = this.S[i]; p.age += dt; if (p.age >= p.life) this.S.splice(i, 1); }
    for (const p of this.S) {
      p.y += 6 * dt; p.x += wind.x * 9 * dt; p.z += wind.y * 9 * dt;
      const k = p.age / p.life, r = p.r * (1 + k * 2.2), g = p.dark * (1 - k) + 0.5 * k;
      _m.makeScale(r, r, r).setPosition(p.x, p.y, p.z); this.smoke.setMatrixAt(n, _m); this.smoke.setColorAt(n, _c.setRGB(g, g, g).multiplyScalar(1 - k * 0.5)); n++;
    }
    this.smoke.count = n; this.smoke.instanceMatrix.needsUpdate = true; this.smoke.instanceColor.needsUpdate = true;
    for (const lamp of this.lamps) { lamp.life = Math.max(0, lamp.life - dt * 2.6); lamp.l.intensity = (lamp.power || 0) * lamp.life * lamp.life; }
  }

  reset() { this.F.length = 0; this.S.length = 0; this.scorches.length = 0; }
}
const _m = new THREE.Matrix4(), _c = new THREE.Color();
