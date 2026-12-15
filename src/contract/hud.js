// CONTRACT's HUD: on a screen the page's own lines (clock, health, magazine, who is left, prompts, the hit and hurt marks); in a headset the same on a small board under your view
import * as THREE from 'three';

const $ = (id) => document.getElementById(id);
const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

export class HUD {
  constructor() {
    this.msgs = []; this.hurtT = 0; this.hitT = 0; this.vT = 0;
    this.vc = document.createElement('canvas'); this.vc.width = 1024; this.vc.height = 300;
    this.vtex = new THREE.CanvasTexture(this.vc); this.vtex.colorSpace = THREE.SRGBColorSpace;
    this.vmesh = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.21), new THREE.MeshBasicMaterial({ map: this.vtex, transparent: true, depthTest: false }));
    this.vmesh.position.set(0, -0.32, -1.05); this.vmesh.rotation.x = -0.3; this.vmesh.renderOrder = 30;
  }
  show(on) { $('hud').style.display = on ? 'block' : 'none'; }
  attachVR(camera, on) { if (on && this.vmesh.parent !== camera) camera.add(this.vmesh); if (!on && this.vmesh.parent) this.vmesh.removeFromParent(); }
  msg(text, color = '#fff', big = false) { this.msgs.unshift({ text, color, big, t: performance.now() }); this.msgs.length = Math.min(this.msgs.length, 5); }
  hurt() { this.hurtT = 1; }
  hit() { this.hitT = 1; }
  // d: {role, time, health, max, ammo, rl, enemies, mates, prompt, stun, dead, vr, firstPerson, light}
  update(dt, d) {
    const now = performance.now();
    this.msgs = this.msgs.filter((m) => now - m.t < (m.big ? 7000 : 4500));
    this.hurtT = Math.max(0, this.hurtT - dt * 1.6); this.hitT = Math.max(0, this.hitT - dt * 4);
    const obj = d.role === 'target' ? 'Hold the harbour until dawn, or put both hitmen down' : 'Find the target in the harbour and put them down';
    $('h-role').textContent = d.role === 'target' ? 'TARGET' : 'HITMAN'; $('h-role').className = d.role;
    $('h-time').textContent = fmt(d.time); $('h-obj').textContent = obj;
    $('h-hp').style.width = Math.max(0, d.health / d.max * 100) + '%';
    $('h-ammo').textContent = d.rl > 0 ? 'RELOADING' : `${d.ammo} / 12`;
    $('h-left').textContent = d.role === 'target' ? `Hitmen standing: ${d.enemies}` : `Target: ${d.enemies ? 'alive' : 'down'} · Partner: ${d.mates === null ? 'none' : d.mates ? 'up' : 'down'}`;
    $('h-prompt').textContent = d.prompt || ''; $('h-prompt').style.display = d.prompt ? 'block' : 'none';
    $('h-stun').style.display = d.stun > 0 || d.dead ? 'flex' : 'none';
    $('h-stun').textContent = d.dead ? 'YOU ARE DOWN' : `KNOCKED DOWN ${Math.ceil(d.stun)}`;
    $('h-hurt').style.opacity = this.hurtT * 0.7;
    $('crosshair').style.display = !d.vr && !d.dead ? 'block' : 'none';
    $('crosshair').className = this.hitT > 0 ? 'hit' : '';
    $('h-msgs').innerHTML = this.msgs.map((m) => `<div class="${m.big ? 'big' : ''}" style="color:${m.color}">${m.text}</div>`).join('');
    this.vT -= dt;
    if (d.vr && this.vT <= 0) { this.vT = 0.2; this.drawVR(d, obj); }
  }
  drawVR(d, obj) {
    const x = this.vc.getContext('2d');
    x.clearRect(0, 0, 1024, 300); x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillRect(0, 0, 1024, 300);
    x.font = 'bold 46px sans-serif'; x.fillStyle = d.time < 60 ? '#ff6060' : '#fff'; x.fillText(fmt(d.time), 24, 56);
    x.fillStyle = '#400'; x.fillRect(200, 24, 300, 30); x.fillStyle = d.health / d.max < 0.35 ? '#ff4040' : '#e8e8e8'; x.fillRect(200, 24, 300 * Math.max(0, d.health / d.max), 30);
    x.font = 'bold 34px sans-serif'; x.fillStyle = '#ffd27a'; x.fillText(d.rl > 0 ? 'RELOADING' : `${d.ammo} / 12`, 530, 52);
    x.font = '28px sans-serif'; x.fillStyle = '#ddd'; x.fillText(obj, 24, 105);
    x.fillText('A reload · B or Y torch · X use', 24, 145);
    let y = 195; for (const m of this.msgs.slice(0, 2)) { x.fillStyle = m.color; x.fillText(m.text, 24, y); y += 40; }
    if (d.stun > 0 || d.dead) { x.fillStyle = 'rgba(120,0,0,0.85)'; x.fillRect(0, 0, 1024, 300); x.fillStyle = '#fff'; x.font = 'bold 64px sans-serif'; x.fillText(d.dead ? 'YOU ARE DOWN' : `KNOCKED DOWN ${Math.ceil(d.stun)}`, 150, 170); }
    this.vtex.needsUpdate = true;
  }
}
