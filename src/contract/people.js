// CONTRACT's people: a Rocketbox body on COLD BORE's recorded motion (stand, walk, run, crouch) with HULL DOWN's pistol held out where its owner aims, the arm turned to it after each frame's motion
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { A } from './assets.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), FWD = new THREE.Vector3(0, 0, -1);

// the pistol, turned so its barrel runs along -Z from the grip; muzzle at its far end
export function makePistol() {
  const g = new THREE.Group(), m = A.m.pistol.clone(true);
  const holder = new THREE.Group(); holder.add(m); holder.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(holder), size = b.getSize(new THREE.Vector3());
  const s = 0.2 / Math.max(size.z, 1e-3); holder.scale.setScalar(s); // about 20 cm long
  holder.position.set(-(b.min.x + b.max.x) / 2 * s, -(b.min.y + b.max.y) / 2 * s - 0.02, -(b.min.z + b.max.z) / 2 * s - 0.06);
  g.add(holder);
  g.userData.muzzle = new THREE.Object3D(); g.userData.muzzle.position.set(0, 0.02, -0.17); g.add(g.userData.muzzle);
  g.traverse((q) => { if (q.isMesh) { q.castShadow = true; } });
  return g;
}

export class Figure {
  constructor(av) {
    const src = A.p[av];
    this.g = new THREE.Group(); this.inner = new THREE.Group(); this.g.add(this.inner);
    this.body = SkeletonUtils.clone(src.scene); this.body.scale.multiplyScalar(src.fit); this.inner.add(this.body);
    this.body.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; } });
    const bone = (n) => this.body.getObjectByName(n);
    this.bones = { head: bone('Bip01_Head'), upper: bone('Bip01_R_UpperArm'), fore: bone('Bip01_R_Forearm'), hand: bone('Bip01_R_Hand'), pelvis: bone('Bip01_Pelvis') };
    this.mixer = new THREE.AnimationMixer(this.body); this.acts = {};
    for (const k in A.clip) this.acts[k] = this.mixer.clipAction(A.clip[k]);
    this.cur = null; this.play('idle', 0);
    this.gun = makePistol(); this.g.add(this.gun);
    this.dead = false; this.fall = 0;
  }
  play(name, fade = 0.25) { const a = this.acts[name] || this.acts.idle; if (this.cur === a) return a; a.reset().play(); if (this.cur) this.cur.crossFadeTo(a, fade, false); this.cur = a; return a; }
  // turn a bone so the line to its child points along dir (world space)
  aimBone(bone, child, dir) {
    bone.getWorldPosition(_a); child.getWorldPosition(_b); _b.sub(_a).normalize();
    _q.setFromUnitVectors(_b, dir); bone.getWorldQuaternion(_q2); _q2.premultiply(_q);
    bone.parent.getWorldQuaternion(_q); bone.quaternion.copy(_q.invert().multiply(_q2)); bone.updateMatrixWorld(true);
  }
  // s: {x, z, ry, spd, run, crouch, aim (unit vector, world), gunPose ([x,y,z,qx,qy,qz,qw] to hold the pistol at instead), headY}
  update(dt, s) {
    this.g.position.set(s.x, s.y || 0, s.z); this.g.rotation.y = s.ry;
    if (this.dead) {
      if (this.fall < 1) { this.fall = Math.min(1, this.fall + dt * 2.2); const e = this.fall * this.fall; this.inner.rotation.x = -e * 1.5; this.inner.position.y = 0.12 * e; this.mixer.update(dt * (1 - e)); }
      this.gun.visible = false; return;
    }
    const moving = s.spd > 0.2, name = s.crouch ? 'crouch' : moving ? (s.run ? 'run' : 'walk') : 'idle';
    const a = this.play(name); a.timeScale = moving && !s.crouch ? s.spd / (s.run ? 3.9 : 1.3) : 1;
    this.mixer.update(dt);
    this.g.updateMatrixWorld(true);
    if (s.stun) { this.inner.rotation.z = 0.5; this.gun.visible = false; return; }
    this.inner.rotation.z = 0; this.gun.visible = true;
    const B = this.bones;
    if (s.gunPose) {
      // a headset player's pistol is where their hand really is: point the arm at it
      const p = _b.set(s.gunPose[0], s.gunPose[1], s.gunPose[2]); B.upper.getWorldPosition(_a);
      const dir = p.clone().sub(_a).normalize(); this.aimBone(B.upper, B.fore, dir); this.aimBone(B.fore, B.hand, dir);
      this.gun.position.copy(this.g.worldToLocal(p.clone()));
      this.gun.quaternion.copy(this.g.getWorldQuaternion(_q).invert().multiply(_q2.set(s.gunPose[3], s.gunPose[4], s.gunPose[5], s.gunPose[6])));
    } else if (s.aim) {
      this.aimBone(B.upper, B.fore, s.aim); this.aimBone(B.fore, B.hand, s.aim);
      B.hand.getWorldPosition(_a); this.gun.position.copy(this.g.worldToLocal(_a.addScaledVector(s.aim, 0.05)));
      _q.setFromUnitVectors(FWD, s.aim); this.gun.quaternion.copy(this.g.getWorldQuaternion(_q2).invert().multiply(_q));
    }
  }
  die() { if (!this.dead) { this.dead = true; this.fall = 0; } }
  headPos(out) { return this.bones.head.getWorldPosition(out); }
}

// a ray against a standing body made of a head ball and two capsules: {t, zone} or null
export function hitBody(o, d, max, b) {
  const head = b.headY, mid = head * 0.55;
  const segs = [[[b.x, head, b.z], [b.x, head, b.z], 0.14, 'head'], [[b.x, head - 0.25, b.z], [b.x, mid, b.z], 0.21, 'body'], [[b.x, mid, b.z], [b.x, 0.08, b.z], 0.17, 'legs']];
  let best = null;
  for (const [p, q, r, zone] of segs) {
    const t = raySeg(o, d, max, p, q, r);
    if (t !== null && (!best || t < best.t)) best = { t, zone };
  }
  return best;
}
// first distance along the ray within r of the segment p-q (sampled closely; bodies are small)
function raySeg(o, d, max, p, q, r) {
  const px = p[0], py = p[1], pz = p[2], vx = q[0] - px, vy = q[1] - py, vz = q[2] - pz, vv = vx * vx + vy * vy + vz * vz;
  // closest point of the ray to the segment's middle, then search a short span round it
  const mx = px + vx / 2, my = py + vy / 2, mz = pz + vz / 2;
  const tc = (mx - o.x) * d.x + (my - o.y) * d.y + (mz - o.z) * d.z; if (tc < -1 || tc > max + 1) return null;
  const span = Math.sqrt(vv) / 2 + r + 0.05;
  for (let t = Math.max(0, tc - span); t <= Math.min(max, tc + span); t += 0.02) {
    const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
    let k = vv > 1e-9 ? ((x - px) * vx + (y - py) * vy + (z - pz) * vz) / vv : 0; k = k < 0 ? 0 : k > 1 ? 1 : k;
    const dx = x - (px + vx * k), dy = y - (py + vy * k), dz = z - (pz + vz * k);
    if (dx * dx + dy * dy + dz * dz < r * r) return t;
  }
  return null;
}
