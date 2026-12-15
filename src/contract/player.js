// CONTRACT's own player: on a screen W A S D and the mouse in first or third person (the target's way, and the hitmen's without a headset); in a headset the left stick walks, the right turns, the right trigger fires the pistol in your hand
import * as THREE from 'three';
import { GAME } from './config.js';
import { Figure, makePistol } from './people.js';

const FWD = new THREE.Vector3(0, 0, -1), UP = new THREE.Vector3(0, 1, 0);
const angLerp = (a, b, t) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * t; };

export class Player {
  constructor(ctx, me) {
    this.ctx = ctx; this.role = me.role; this.av = me.av;
    const { scene, camera, renderer } = ctx;
    this.rig = new THREE.Group(); this.rig.position.set(me.x, 0, me.z); scene.add(this.rig); this.rig.add(camera);
    camera.rotation.order = 'YXZ'; camera.position.set(0, 1.62, 0);
    this.pos = this.rig.position; this.yaw = me.ry + Math.PI; this.pitch = 0; this.ry = me.ry;
    this.third = me.role === 'target'; this.crouch = false; this.spd = 0; this.run = false;
    this.alive = true; this.stun = 0; this.ammo = GAME.mag; this.rl = 0; this.camDist = 2.4; this.kick = 0;
    this.figure = new Figure(me.avName); scene.add(this.figure.g);
    this.view = makePistol(); camera.add(this.view); this.view.position.set(0.13, -0.15, -0.34);
    this.light = new THREE.SpotLight(0xe6eeff, 0, 32, 0.32, 0.45, 2); this.light.castShadow = true; this.light.shadow.mapSize.set(1024, 1024); this.light.shadow.bias = -0.001; this.light.shadow.camera.near = 0.2;
    this.lightOn = false; scene.add(this.light, this.light.target);
    // controllers: the pistol goes in the right hand
    this.ctrl = {}; this.ctrlObjs = []; this.turnReady = true; this.btnWas = {};
    for (let i = 0; i < 2; i++) {
      const c = renderer.xr.getController(i);
      if (c.userData.hand) this.ctrl[c.userData.hand] = c;
      c.addEventListener('connected', (e) => { c.userData.hand = e.data.handedness; this.ctrl[e.data.handedness] = c; });
      this.rig.add(c); this.ctrlObjs.push(c);
    }
    this.hand = makePistol();
    const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]);
    this.laser = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.5 })); this.laser.position.copy(this.hand.userData.muzzle.position); this.hand.add(this.laser);
    this.dot = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3030 })); scene.add(this.dot);
    this.blind = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), new THREE.MeshBasicMaterial({ color: 0x200000, side: THREE.BackSide, transparent: true, opacity: 0.85, depthTest: false }));
    this.blind.renderOrder = 20; this.blind.visible = false; camera.add(this.blind);
  }

  get xr() { return this.ctx.renderer.xr.isPresenting; }
  headWorld() { this.rig.updateMatrixWorld(); return this.ctx.camera.position.clone().applyMatrix4(this.rig.matrixWorld); }
  headQuat() { return this.rig.quaternion.clone().multiply(this.ctx.camera.quaternion); }
  gun() { return this.xr ? this.hand : this.third ? this.figure.gun : this.view; }
  muzzle() { const g = this.gun(); g.updateMatrixWorld(true); return g.userData.muzzle.getWorldPosition(new THREE.Vector3()); }

  update(dt) {
    const { input, world, camera, net } = this.ctx, xr = this.xr, can = this.alive && this.stun <= 0;
    this.blind.visible = this.stun > 0 && xr;
    let mx = 0, mz = 0, fire = false, turn = 0, reload = false, use = false, lamp = false;
    if (xr) {
      const right = this.ctrl.right || this.ctrlObjs[0];
      if (this.hand.parent !== right) { right.add(this.hand); this.hand.position.set(0, -0.02, 0.04); }
      const hq = this.headQuat(), f = FWD.clone().applyQuaternion(hq).setY(0).normalize(), r = new THREE.Vector3(-f.z, 0, f.x);
      for (const src of this.ctx.renderer.xr.getSession().inputSources) {
        const gp = src.gamepad; if (!gp) continue;
        const ax = gp.axes.length >= 4 ? gp.axes[2] : gp.axes[0] || 0, ay = gp.axes.length >= 4 ? gp.axes[3] : gp.axes[1] || 0, h = src.handedness;
        const edge = (i) => { const k = h + i, on = !!gp.buttons[i]?.pressed, was = this.btnWas[k]; this.btnWas[k] = on; return on && !was; };
        if (h === 'left') { if (Math.hypot(ax, ay) > 0.15) { mx += f.x * -ay + r.x * ax; mz += f.z * -ay + r.z * ax; } if (edge(4)) use = true; if (edge(5)) lamp = true; }
        else if (h === 'right') {
          if (Math.abs(ax) > 0.7 && this.turnReady) { turn = -Math.sign(ax) * Math.PI / 6; this.turnReady = false; } if (Math.abs(ax) < 0.3) this.turnReady = true;
          if (edge(0)) fire = true; if (edge(4)) reload = true; if (edge(5)) lamp = true;
        }
      }
      this.run = false;
    } else {
      if (input.take('KeyV')) this.third = !this.third;
      if (input.take('KeyC')) this.crouch = !this.crouch;
      if (input.take('KeyR')) reload = true;
      if (input.take('KeyE')) use = true;
      if (input.take('KeyF')) lamp = true;
      if (input.clicks > 0) fire = true;
      this.yaw -= input.dx * 0.0022; this.pitch = THREE.MathUtils.clamp(this.pitch - input.dy * 0.0022, -1.35, 1.3);
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), k = (input.down('KeyW') ? 1 : 0) - (input.down('KeyS') ? 1 : 0), s = (input.down('KeyD') ? 1 : 0) - (input.down('KeyA') ? 1 : 0);
      mx = fx * k + Math.cos(this.yaw) * s; mz = fz * k - Math.sin(this.yaw) * s;
      this.run = (input.down('ShiftLeft') || input.down('ShiftRight')) && k > 0;
      if (this.run) this.crouch = false;
    }
    if (!can) { mx = mz = 0; fire = reload = use = false; turn = 0; }
    if (turn) { const b = this.headWorld(); this.rig.rotation.y += turn; const a = this.headWorld(); this.pos.x += b.x - a.x; this.pos.z += b.z - a.z; }

    // walking, with the head (room-scale too) kept out of walls
    const len = Math.hypot(mx, mz), h = xr ? this.headWorld() : this.pos.clone(), want = h.clone();
    const sp = xr ? GAME.vrSpeed : this.crouch ? GAME.crouch : this.run ? GAME.run : GAME.walk;
    this.spd = 0;
    if (len > 0.01) { want.x += mx / len * sp * Math.min(1, len) * dt; want.z += mz / len * sp * Math.min(1, len) * dt; this.spd = sp * Math.min(1, len); }
    world.collide(want, 0.3); this.pos.x += want.x - h.x; this.pos.z += want.z - h.z;

    if (lamp) { this.lightOn = !this.lightOn; this.ctx.audio.play('dry', 0.25); }
    if (use) net.toHost({ t: 'use' });
    if (reload && this.ammo < GAME.mag && this.rl <= 0) { net.toHost({ t: 'reload' }); this.ctx.audio.play('mag_out', 0.5); }

    // the view
    const head = xr ? this.headWorld() : this.pos.clone().setY(this.alive ? (this.crouch ? 1.12 : 1.62) : 0.5);
    if (!xr) {
      this.rig.rotation.set(0, 0, 0);
      camera.rotation.set(this.pitch + (this.stun > 0 ? 0.4 : 0), this.yaw, this.stun > 0 ? 0.5 : 0, 'YXZ');
      const third = this.third || !this.alive;
      if (third) {
        const back = new THREE.Vector3(0, 0, 1).applyEuler(camera.rotation), right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
        const pivot = head.clone().addScaledVector(right, 0.5).addScaledVector(UP, 0.12), want2 = this.alive ? 2.4 : 4;
        const hit = world.rayWalls(pivot, back, want2 + 0.3) - 0.3; this.camDist = Math.max(0.3, Math.min(want2, hit < this.camDist ? hit : this.camDist + dt * 3));
        camera.position.copy(pivot).addScaledVector(back, this.camDist).sub(this.pos);
      } else camera.position.copy(head).sub(this.pos);
      this.view.visible = !third && this.alive;
    } else this.view.visible = false;
    const aim = xr ? FWD.clone().applyQuaternion(this.hand.getWorldQuaternion(new THREE.Quaternion())) : FWD.clone().applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
    const hf = FWD.clone().applyQuaternion(this.headQuat());
    this.ry = xr ? Math.atan2(hf.x, hf.z) : angLerp(this.ry, Math.atan2(aim.x, aim.z), Math.min(1, dt * 14));
    this.aimPitch = Math.asin(THREE.MathUtils.clamp(aim.y, -1, 1));

    // the body: drawn in third person on a screen, not in the headset or first person
    this.figure.g.visible = !xr && (this.third || !this.alive);
    this.figure.update(dt, { x: this.pos.x, z: this.pos.z, ry: this.ry, spd: this.spd, run: this.run, crouch: this.crouch, aim, stun: this.stun > 0 });
    this.kick = Math.max(0, this.kick - dt * 8); this.view.rotation.x = this.kick * 0.25; this.view.position.z = -0.34 + this.kick * 0.04;

    // the torch rides on the pistol
    const g = this.gun(); g.updateMatrixWorld(true);
    const mp = this.muzzle(), md = FWD.clone().applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion()));
    this.light.position.copy(mp); this.light.target.position.copy(mp).addScaledVector(xr || !this.third ? md : aim, 10);
    this.light.intensity = this.lightOn && this.alive ? 60 : 0;
    this.laser.visible = this.dot.visible = xr && this.alive;
    if (this.laser.visible) { const d = this.ctx.game.rayScene(mp, md, 60); this.laser.scale.z = d; this.dot.position.copy(mp).addScaledVector(md, d); }

    if (fire && this.alive) this.shoot(aim);
  }

  shoot(aim) {
    const now = performance.now() / 1000;
    if (this.last && now - this.last < GAME.cooldown) return;
    if (this.rl > 0) return;
    if (this.ammo <= 0) { this.ctx.audio.play('dry', 0.6); this.ctx.net.toHost({ t: 'reload' }); return; }
    this.last = now;
    const { camera, game, net, audio } = this.ctx, mp = this.muzzle();
    let d;
    if (this.xr) d = FWD.clone().applyQuaternion(this.hand.getWorldQuaternion(new THREE.Quaternion()));
    else { // through the crosshair: find what it rests on, then fire from the muzzle at that
      const eye = camera.getWorldPosition(new THREE.Vector3()), far = game.rayScene(eye, aim, GAME.range, this.ctx.myId);
      d = eye.addScaledVector(aim, far).sub(mp).normalize();
    }
    const R = (v) => +v.toFixed(3);
    net.toHost({ t: 'shoot', o: mp.toArray().map(R), d: d.toArray().map((v) => +v.toFixed(4)) });
    game.flash(mp); audio.play('shot', 0.9); this.kick = 1;
    for (const s of this.ctx.renderer.xr.getSession?.()?.inputSources || []) if (s.handedness === 'right') s.gamepad?.hapticActuators?.[0]?.pulse?.(0.9, 70);
  }

  pose() {
    const xr = this.xr, R = (v) => +v.toFixed(3), m = { t: 'pose', x: R(this.pos.x), z: R(this.pos.z), ry: R(this.ry), pitch: R(this.aimPitch || 0), spd: R(this.spd), run: this.run ? 1 : 0, crouch: this.crouch ? 1 : 0, light: this.lightOn ? 1 : 0 };
    if (xr) {
      const h = this.headWorld(); m.x = R(h.x); m.z = R(h.z); m.hp = [R(h.x), R(h.y), R(h.z)]; m.crouch = h.y < 1.2 ? 1 : 0;
      this.hand.updateMatrixWorld(true); const p = this.hand.getWorldPosition(new THREE.Vector3()), q = this.hand.getWorldQuaternion(new THREE.Quaternion());
      m.gun = [R(p.x), R(p.y), R(p.z), R(q.x), R(q.y), R(q.z), R(q.w)];
    }
    return m;
  }

  dispose() {
    const { scene, camera } = this.ctx;
    scene.add(camera); camera.remove(this.view, this.blind);
    this.hand.removeFromParent(); for (const c of this.ctrlObjs) this.rig.remove(c);
    scene.remove(this.rig, this.figure.g, this.light, this.light.target, this.dot);
  }
}
