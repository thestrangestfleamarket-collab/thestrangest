// CONTRACT on each page: the others' bodies and torches from the host's word, shots and their flashes, the breaker's lights, the shadow hand-off and the HUD
import * as THREE from 'three';
import { GAME, SWITCH, AV } from './config.js';
import { Figure } from './people.js';
import { Player } from './player.js';
import { hitBody } from './people.js';

const avName = (p) => (p.role === 'target' ? AV.target : AV.hitman[p.av % AV.hitman.length]);
const angLerp = (a, b, t) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * t; };

export class ClientGame {
  constructor(ctx) {
    this.ctx = ctx; ctx.game = this; this.active = false; this.fx = [];
    this.flashL = new THREE.PointLight(0xffc070, 0, 8, 2); ctx.scene.add(this.flashL);
    // two torches for the others, always present so the scene's lights never change in number
    this.torches = [0, 1].map(() => { const l = new THREE.SpotLight(0xe6eeff, 0, 32, 0.32, 0.45, 2); ctx.scene.add(l, l.target); return l; });
    this.shadowT = 0;
  }

  begin(start, myId) {
    this.cleanup();
    const { scene, hud, input } = this.ctx;
    this.myId = this.ctx.myId = myId; this.me = start.players.find((p) => p.id === myId); this.role = this.me.role;
    this.time = start.duration; this.state = null; this.over = false; this.poseT = 0; this.health = GAME.hp[this.role];
    this.views = new Map();
    let ti = 0;
    for (const p of start.players) {
      if (p.id === myId) continue;
      const f = new Figure(avName(p)); scene.add(f.g);
      this.views.set(p.id, { f, role: p.role, name: p.name, x: p.x, z: p.z, ry: p.ry, pitch: 0, spd: 0, alive: true, torch: this.torches[ti++ % 2] });
    }
    this.player = new Player(this.ctx, { ...this.me, avName: avName(this.me) });
    input.enabled = true; hud.msgs = []; hud.show(true);
    hud.msg(this.role === 'target'
      ? 'You are the TARGET. Two hitmen are coming through the gate. Hold out until dawn or put them down. The breaker in the guard hut kills the floodlights.'
      : 'You are a HITMAN. The target is somewhere in the harbour, armed. Find them and put them down.', '#fff', true);
    this.active = true;
  }

  onMsg(m) {
    if (!this.active) return;
    const { hud, audio, camera } = this.ctx;
    if (m.t === 'state') this.applyState(m);
    else if (m.t === 'fx') {
      const o = new THREE.Vector3().fromArray(m.o), e = new THREE.Vector3().fromArray(m.e);
      if (m.by !== this.myId) { this.flash(o); audio.at('shot', 'shot_far', camera.getWorldPosition(new THREE.Vector3()).distanceTo(o)); }
      else if (m.hit) { hud.hit(); audio.play('impact', 0.5, 1.4); }
      this.tracer(o, e, m.hit);
    } else if (m.t === 'hurt') { hud.hurt(); audio.play('impact', 0.8); }
    else if (m.t === 'msg') hud.msg(m.text, m.color, m.big);
    else if (m.t === 'end') {
      this.over = true;
      const won = (m.winner === 'target') === (this.role === 'target');
      hud.msg(`${won ? 'YOU WIN' : 'YOU LOSE'}: ${m.reason}`, won ? '#7dff9a' : '#ff6060', true);
      this.ctx.onEnd?.(m, won);
    }
  }

  applyState(s) {
    this.state = s; this.time = s.time;
    if (!!s.lights !== this.ctx.world.lightsOn) this.ctx.world.setLights(!!s.lights);
    for (const p of s.pl) {
      if (p.id === this.myId) {
        const pl = this.player;
        this.health = p.health;
        pl.stun = p.stun; pl.ammo = p.ammo; if (pl.rl > 0 && p.rl <= 0 && p.ammo === GAME.mag) this.ctx.audio.play('mag_in', 0.5); pl.rl = p.rl; this.td = p.td;
        if (!p.alive && pl.alive) { pl.alive = false; pl.figure.die(); }
        continue;
      }
      const v = this.views.get(p.id); if (!v) continue;
      Object.assign(v, { x: p.x, z: p.z, ry: p.ry, pitch: p.pitch, spd: p.spd, run: p.run, crouch: p.crouch, light: p.light, hp: p.hp, gun: p.gun, stun: p.stun });
      if (!p.alive && v.alive) { v.alive = false; v.f.die(); }
    }
    for (const [id, v] of this.views) if (!s.pl.some((p) => p.id === id)) { v.f.g.removeFromParent(); v.torch.intensity = 0; this.views.delete(id); }
  }

  // walls and the others' bodies (the laser sight and the crosshair rest on them)
  rayScene(o, d, max, skip) {
    let best = this.ctx.world.rayWalls(o, d, max);
    for (const [id, v] of this.views) if (id !== skip && v.alive) { const h = hitBody(o, d, best, { x: v.f.g.position.x, z: v.f.g.position.z, headY: v.hp ? v.hp[1] : v.crouch ? 1.12 : 1.64 }); if (h && h.t < best) best = h.t; }
    return best;
  }
  flash(p) { this.flashL.position.copy(p); this.flashL.intensity = 12; this.flashT = 0.05; }
  tracer(a, b, hit) {
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({ color: 0xffe3a0, transparent: true, opacity: 0.8 }));
    const puff = new THREE.Mesh(new THREE.SphereGeometry(hit ? 0.06 : 0.05, 8, 6), new THREE.MeshBasicMaterial({ color: hit ? 0x7a0000 : 0xbbbbbb, transparent: true, opacity: 0.9 }));
    puff.position.copy(b); this.ctx.scene.add(line, puff); this.fx.push({ objs: [line, puff], t: 0, life: hit ? 0.5 : 0.25 });
  }

  update(dt, t) {
    if (!this.active) return;
    const { net, hud, renderer, camera, world, input } = this.ctx, k = 1 - Math.exp(-dt * 14);
    for (const [, v] of this.views) {
      const g = v.f.g, x = g.position.x + (v.x - g.position.x) * k, z = g.position.z + (v.z - g.position.z) * k, ry = angLerp(g.rotation.y, v.ry, k);
      const aim = new THREE.Vector3(Math.sin(ry) * Math.cos(v.pitch), Math.sin(v.pitch), Math.cos(ry) * Math.cos(v.pitch));
      v.f.update(dt, { x, z, ry, spd: v.spd, run: v.run, crouch: v.crouch, aim, gunPose: v.gun, stun: v.stun > 0 });
      // their torch rides on their pistol
      v.torch.intensity = v.light && v.alive ? 60 : 0;
      if (v.torch.intensity) { const mz = v.f.gun.userData.muzzle.getWorldPosition(new THREE.Vector3()), q = v.f.gun.getWorldQuaternion(new THREE.Quaternion()); v.torch.position.copy(mz); v.torch.target.position.copy(mz).add(new THREE.Vector3(0, 0, -10).applyQuaternion(q)); }
    }
    this.player.update(dt);
    this.poseT += dt; if (this.poseT >= 0.05 && !this.over) { this.poseT = 0; net.toHost(this.player.pose()); }
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) this.flashL.intensity = 0; }
    for (const f of this.fx) { f.t += dt; for (const o of f.objs) o.material.opacity = Math.max(0, 0.9 * (1 - f.t / f.life)); }
    this.fx = this.fx.filter((f) => { if (f.t < f.life) return true; for (const o of f.objs) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); } return false; });
    this.shadowT -= dt; if (this.shadowT <= 0) { this.shadowT = 0.5; world.shadowsNear(this.player.headWorld()); }
    world.update(dt, t);

    const vr = renderer.xr.isPresenting; hud.attachVR(camera, vr);
    const pl = this.player, foes = [...this.views.values()].filter((v) => v.role !== this.role), mates = [...this.views.values()].filter((v) => v.role === this.role);
    let prompt = '';
    if (pl.alive && !this.over) {
      if (Math.hypot(pl.pos.x - SWITCH.x, pl.pos.z - SWITCH.z) < GAME.use) prompt = `${vr ? '[X]' : '[E]'} Floodlights ${world.lightsOn ? 'off' : 'on'}`;
      else if (this.role === 'target') for (const v of foes) {
        if (!v.alive || v.stun > 0) continue; const dx = pl.pos.x - v.x, dz = pl.pos.z - v.z, d = Math.hypot(dx, dz);
        if (d < 1.7 && Math.sin(v.ry) * dx / d + Math.cos(v.ry) * dz / d < 0.1) { prompt = (this.td || 0) > 0 ? `Knockdown ready in ${Math.ceil(this.td)}s` : `[E] Knock ${v.name} down`; break; }
      }
      if (!prompt && !vr && !input.locked) prompt = 'Click to play · WASD move · Shift run · C crouch · mouse aim · click fire · R reload · F torch · V view';
    }
    hud.update(dt, { role: this.role, time: this.time, health: this.health, max: GAME.hp[this.role], ammo: pl.ammo, rl: pl.rl, enemies: foes.filter((v) => v.alive).length,
      mates: mates.length ? mates.some((v) => v.alive) : null, prompt, stun: pl.stun, dead: !pl.alive, vr });
  }

  cleanup() {
    if (!this.active) return;
    this.player?.dispose();
    for (const v of this.views.values()) { v.f.g.removeFromParent(); v.torch.intensity = 0; }
    for (const f of this.fx) for (const o of f.objs) o.removeFromParent();
    this.fx = []; this.active = false;
  }
}
