// First-person player: desktop (mouse + keys) and WebXR (Quest controllers). Collision, sitting, interaction.
import { THREE, clamp, canvasTex, merge, box, cyl } from './util.js';
import { state, updaters, obstacles, interactables, rayBox, emit, on } from './sys.js';
import { UF, CAB_X0, CAB_X1, UP_X1, wallZ } from './airframe.js';
import { STAIR, mainHalfWidth, upperHalfWidth } from './cabin.js';

const RAD = 0.22, EYE = 1.62;
const SPOTS = [
  ['Door 2, main deck', 18.8, 0, 1.6, Math.PI / 2], ['Flight deck', 5.6, UF, 0, Math.PI / 2], ['First class, nose', 8.9, 0, 0, Math.PI / 2],
  ['Upper deck', 23.6, UF, 0.55, Math.PI / 2], ['Economy, over the wing', 33.9, 0, 1.24, -Math.PI / 2], ['Aft galley', 55.1, 0, 1.6, -Math.PI / 2],
];
const FLY_SPOTS = [['Off the port wing', 14, 5, 34, 0.35], ['Ahead of the nose', -26, 4, 9, -1.25], ['Above the tail', 76, 16, 14, 1.2], ['Standing on the wing', 31, 0.2, 12, Math.PI / 2]];

function floorAt(x, z, y) {
  if (x >= STAIR.x0 && x <= STAIR.x1 && z >= STAIR.z0 && z <= STAIR.z1) { const ramp = UF * (x - STAIR.x0) / (STAIR.x1 - STAIR.x0); return ramp <= y + 0.5 ? ramp : 0; }
  return (y > UF - 0.6 && x < UP_X1) ? UF : 0;
}
function resolve(p, y) {
  for (let it = 0; it < 2; it++) for (const o of obstacles) {
    if (!o.on || o.max[1] < y + 0.3 || o.min[1] > y + 1.6) continue;
    const cx = clamp(p.x, o.min[0], o.max[0]), cz = clamp(p.z, o.min[2], o.max[2]), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 >= RAD * RAD) continue;
    if (d2 > 1e-9) { const d = Math.sqrt(d2), k = (RAD - d) / d; p.x += dx * k; p.z += dz * k; }
    else { // centre inside the box: push out along the shallowest axis
      const ex = Math.min(p.x - o.min[0], o.max[0] - p.x), ez = Math.min(p.z - o.min[2], o.max[2] - p.z);
      if (ex < ez) p.x = (p.x - o.min[0] < o.max[0] - p.x) ? o.min[0] - RAD : o.max[0] + RAD; else p.z = (p.z - o.min[2] < o.max[2] - p.z) ? o.min[2] - RAD : o.max[2] + RAD;
    }
  }
  const onStair = p.x >= STAIR.x0 && p.x <= STAIR.x1 && p.z >= STAIR.z0 - 0.05 && p.z <= STAIR.z1 + 0.05 && y > 0.25 && y < UF - 0.05;
  if (onStair) return;
  if (y > UF - 0.6) { p.x = clamp(p.x, 2.95, UP_X1 - RAD); const w = upperHalfWidth(p.x) - RAD; p.z = clamp(p.z, -w, w); }
  else { p.x = clamp(p.x, CAB_X0 + RAD, CAB_X1 - RAD); const w = mainHalfWidth(p.x) - RAD; p.z = clamp(p.z, -w, w); }
}

function textSprite(w = 512, h = 96) {
  const tex = canvasTex(w, h, () => { }, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false })); s.renderOrder = 50; s.visible = false;
  let cur = null;
  s.userData.set = (t) => {
    if (t === cur) return; cur = t; s.visible = !!t; if (!t) return;
    const c = tex.userData.ctx; c.clearRect(0, 0, w, h); c.font = '500 34px "Avenir Next", "Segoe UI", Helvetica, Arial, sans-serif';
    const lines = []; let line = ''; for (const word of t.split(' ')) { if (c.measureText(line + ' ' + word).width > w - 40 && line) { lines.push(line); line = word; } else line = line ? line + ' ' + word : word; } lines.push(line);
    const lh = 40, bh = lines.length * lh + 16, bw = Math.min(w, Math.max(...lines.map(l => c.measureText(l).width)) + 40);
    c.fillStyle = 'rgba(8,12,24,0.78)'; c.beginPath(); c.roundRect((w - bw) / 2, (h - bh) / 2, bw, bh, 14); c.fill();
    c.fillStyle = '#f1ead8'; c.textAlign = 'center'; c.textBaseline = 'middle'; lines.forEach((l, i) => c.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * lh));
    tex.needsUpdate = true;
  };
  return s;
}

export async function init(app) {
  const { camera, rig, renderer, scene } = app;
  const $ = id => document.getElementById(id);
  const P = { yaw: Math.PI / 2, pitch: 0, seated: null, fly: false, saved: null, spot: 0, flySpot: 0, walked: 0, view: 'first', eyeY: EYE, fov: 72, vy: 0, jy: 0, jy0: 0, dist3: 1.7, oYaw: 0.6, oPitch: 0.18, oDist: 85 };
  rig.position.set(18.8, 0, 1.6); rig.rotation.y = P.yaw; camera.position.set(0, EYE, 0); camera.rotation.order = 'YXZ';
  if (app.Q.get('cam')) return;
  const keys = {}, head = new THREE.Vector3(), fwd = new THREE.Vector3(), tmp = new THREE.Vector3(), q = new THREE.Quaternion();
  const xr = () => renderer.xr.isPresenting;

  // --- desktop input
  const canvas = renderer.domElement;
  addEventListener('keydown', e => { keys[e.code] = true; if (e.code === 'Space' && !e.repeat) jump(); if (e.code === 'KeyE') use(camRay()); if (e.code === 'KeyF') toggleFly(); if (e.code === 'KeyT') nextSpot(); if (e.code === 'KeyB') emit('turbulence'); if (e.code === 'KeyV') nextView(); if (e.code === 'KeyG') toggleGiant(); if (e.code === 'Equal' || e.code === 'NumpadAdd') zoom(-1); if (e.code === 'Minus' || e.code === 'NumpadSubtract') zoom(1); if (e.code === 'KeyL') { state.cabinMode = (state.cabinMode + 1) % 4; } });
  addEventListener('keyup', e => { keys[e.code] = false; });
  canvas.addEventListener('click', () => { if (xr()) return; if (document.pointerLockElement !== canvas) { canvas.requestPointerLock?.()?.catch?.(() => { }); } else use(camRay()); });
  addEventListener('mousemove', e => { if (document.pointerLockElement !== canvas && !(e.buttons & 1)) return;
    if (P.view === 'orbit') { P.oYaw -= e.movementX * 0.004; P.oPitch = clamp(P.oPitch + e.movementY * 0.004, -1.2, 1.45); return; }
    P.yaw -= e.movementX * 0.0022; P.pitch = clamp(P.pitch - e.movementY * 0.0022, -1.45, 1.45); });
  // ---- views: first person, third person (you can see yourself), and a free 360-degree orbit outside the aircraft; wheel or +/- zooms
  const body = new THREE.Group(); body.visible = false; rig.add(body);
  { const skin = app.M.std({ color: 0xc9a183, roughness: 0.7 }), suit = app.M.jump, dark = app.M.darkPlastic, cap = (r, l, x, y, z, rx = 0, m = suit) => { const g = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 4, 10), m); g.position.set(x, y, z); g.rotation.x = rx; body.add(g); return g; };
    cap(0.17, 0.36, 0, 1.2, 0); cap(0.095, 0.05, 0, 1.6, 0, 0, skin); cap(0.1, 0.02, 0, 1.69, 0.01, 0, dark);
    P.arms = [cap(0.05, 0.5, -0.24, 1.14, 0), cap(0.05, 0.5, 0.24, 1.14, 0)]; P.legs = [cap(0.075, 0.68, -0.09, 0.45, 0, 0, dark), cap(0.075, 0.68, 0.09, 0.45, 0, 0, dark)]; }
  const VIEWS = ['first', 'third', 'orbit'], OC = new THREE.Vector3(34, 2, 0), ow = new THREE.Vector3();
  function nextView() { if (xr() || P.giant) return; P.view = VIEWS[(VIEWS.indexOf(P.view) + 1) % 3]; body.visible = P.view !== 'first'; emit('fly', P.view === 'orbit' || P.fly);
    emit('msg', { first: 'First person. Scroll to zoom.', third: 'Third person. Scroll to move the camera in or out.', orbit: 'Outside view. Drag or move the mouse to look all the way round; scroll to zoom.' }[P.view]); }
  function zoom(dir) { if (P.view === 'first') { P.fov = clamp(P.fov + dir * 5, 20, 100); camera.fov = P.fov; camera.updateProjectionMatrix(); } else if (P.view === 'third') P.dist3 = clamp(P.dist3 + dir * 0.25, 0.6, 5); else P.oDist = clamp(P.oDist * (dir > 0 ? 1.12 : 0.89), 8, 600); }
  addEventListener('wheel', e => { if (!xr() && !document.getElementById('overlay')?.classList.contains('off') === false) zoom(Math.sign(e.deltaY)); }, { passive: true });
  app.views = { nextView, zoom };
  // touch look + two-finger walk for phones/tablets
  let touch = null, walkTouch = false;
  canvas.addEventListener('touchstart', e => { touch = [e.touches[0].clientX, e.touches[0].clientY, performance.now(), 0]; walkTouch = e.touches.length > 1; }, { passive: true });
  canvas.addEventListener('touchmove', e => { if (!touch) return; const t = e.touches[0], dx = t.clientX - touch[0], dy = t.clientY - touch[1]; touch[0] = t.clientX; touch[1] = t.clientY; touch[3] += Math.abs(dx) + Math.abs(dy); P.yaw -= dx * 0.005; P.pitch = clamp(P.pitch - dy * 0.005, -1.45, 1.45); walkTouch = e.touches.length > 1; }, { passive: true });
  canvas.addEventListener('touchend', e => { if (touch && touch[3] < 8 && performance.now() - touch[2] < 300 && !e.touches.length) use(camRay()); if (!e.touches.length) { touch = null; walkTouch = false; } else walkTouch = e.touches.length > 1; }, { passive: true });

  // --- UI
  const hint = $('hint'), toast = $('toast'); let toastT = 0;
  const hud = textSprite(768, 200); hud.scale.set(0.6, 0.156, 1); hud.position.set(0, -0.2, -1.0); camera.add(hud);
  const tip = textSprite(); tip.scale.set(0.28, 0.0525, 1); scene.add(tip);
  on('msg', (m) => { toastT = 4.5; if (toast) { toast.textContent = m; toast.classList.add('on'); } if (xr()) hud.userData.set(m); });

  // --- XR controllers
  const ctrls = [0, 1].map(i => {
    const c = renderer.xr.getController(i), g = renderer.xr.getControllerGrip(i); rig.add(c, g);
    g.add(new THREE.Mesh(merge([cyl(0.018, 0.022, 0.11, 0, -0.03, 0.03, [0.9, 0, 0]), cyl(0.045, 0.045, 0.012, 0, 0.0, -0.02, [0.3, 0, 0], 20)]), app.M.darkPlastic));
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xd2ab52, transparent: true, opacity: 0.55 }));
    c.add(line); const o = { c, g, line, pad: null, hand: null, prev: [], snap: false };
    c.addEventListener('connected', e => { o.pad = e.data.gamepad; o.hand = e.data.handedness; });
    c.addEventListener('disconnected', () => { o.pad = null; });
    c.addEventListener('selectstart', () => use(ctrlRay(o)));
    c.addEventListener('squeezestart', () => use(ctrlRay(o)));
    return o;
  });
  const ray = { o: new THREE.Vector3(), d: new THREE.Vector3(), reach: 2.6 };
  function camRay() { camera.getWorldPosition(ray.o); camera.getWorldDirection(ray.d); ray.reach = P.fly || P.view === 'orbit' ? 0 : 1.5 + (P.view === 'third' ? P.camBack || 0 : 0); return ray; }
  function ctrlRay(o) { o.c.getWorldPosition(ray.o); o.c.getWorldQuaternion(q); ray.d.set(0, 0, -1).applyQuaternion(q); ray.reach = P.fly ? 0 : 2.0; return ray; }

  // --- interaction
  function pick(r) {
    let best = null, bd = r.reach;
    for (const it of interactables) { if (!it.enabled || (it.seat && it.seat === P.seated)) continue; const d = rayBox(r.o, r.d, it.min, it.max); if (d < bd) { bd = d; best = it; } }
    if (!best) return null;
    for (const o of obstacles) { if (!o.on || !o.occ) continue; if (rayBox(r.o, r.d, o.min, o.max) < bd - 0.08) return null; }
    return { it: best, d: bd };
  }
  function use(r) { emit('gesture'); if (P.giant) return toggleCut(); const h = pick(r); if (h) h.it.use(h); }
  // ---- model view: the whole aircraft at 1:20, with you standing beside it as a giant. Nothing is simplified; you are scaled up 20 times.
  const GS = 20, cutPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.05);
  function toggleCut() { P.cut = !P.cut; renderer.clippingPlanes = P.cut ? [cutPlane] : []; emit('msg', P.cut ? 'Cutaway: the near half is removed so you can look into both decks.' : 'Cutaway off.'); }
  function toggleGiant() {
    if (P.seated) stand();
    if (!P.giant) { P.g0 = { pos: rig.position.clone(), yaw: xr() ? rig.rotation.y : P.yaw, pitch: P.pitch, fly: P.fly, mode: state.cabinMode }; if (P.view !== 'first') { P.view = 'first'; body.visible = false; }
      P.giant = true; P.fly = true; emit('fly', true); rig.scale.setScalar(GS); rig.position.set(34, 1 - 1.1 * GS, 2.4 * GS); setYaw(0); if (state.cabinMode < 2) state.cabinMode = 2;
      emit('msg', xr() ? 'Model view, 1:20. Walk around it for real, or use the sticks. Trigger cuts it open. Click the left stick to return.' : 'Model view, 1:20. WASD and Space/C move you around it. E cuts it open. G returns.'); }
    else { P.giant = false; if (P.cut) toggleCut(); rig.scale.setScalar(1); rig.position.copy(P.g0.pos); setYaw(P.g0.yaw); P.pitch = P.g0.pitch; P.fly = P.g0.fly; state.cabinMode = P.g0.mode; emit('fly', P.fly); emit('msg', 'Back to full size.'); }
  }
  app.giant = { toggleGiant, toggleCut };

  // --- sitting / flying / teleport
  on('sit', (S) => {
    if (P.seated === S) return; if (!P.seated) { rig.position.y -= P.jy0; P.jy = P.jy0 = P.vy = 0; P.saved = rig.position.clone(); } P.seated = S; P.standLock = 0.6;
    if (xr()) { camera.getWorldPosition(head); rig.position.x += S.eye[0] - head.x; rig.position.y += S.eye[1] - head.y; rig.position.z += S.eye[2] - head.z; }
    else { rig.position.set(S.eye[0], S.fy, S.eye[2]); P.eyeY = S.eye[1] - S.fy; if (S.yaw !== undefined) { P.yaw = Math.PI / 2 + S.yaw; P.pitch = 0; } }
    emit('msg', xr() ? 'Seated. Push the left stick to stand up.' : 'Seated. Press a movement key to stand up.');
  });
  function jump() { if (P.seated || P.fly || P.giant || P.jy > 0 || app.menu?.open) return; P.vy = 2.7; P.jy = 1e-4; }
  function stand() { if (!P.seated) return; P.seated = null; rig.position.copy(P.saved); P.eyeY = EYE; }
  function toggleFly() {
    if (P.giant) return toggleGiant();
    if (P.seated) stand();
    P.fly = !P.fly; emit('fly', P.fly);
    if (P.fly) { P.savedIn = rig.position.clone(); P.savedYaw = P.yaw; goFly(0); }
    else { rig.position.copy(P.savedIn); P.yaw = P.savedYaw; emit('msg', 'Back in the cabin.'); }
  }
  function setYaw(y) { if (xr()) { rig.rotation.y = y; } else { P.yaw = y; P.pitch = 0; } }
  function goFly(i) { P.flySpot = i % FLY_SPOTS.length; const s = FLY_SPOTS[P.flySpot]; rig.position.set(s[1], s[2] - (xr() ? 1.6 : EYE), s[3]); setYaw(s[4]); emit('msg', 'Outside: ' + s[0] + (xr() ? '. Sticks fly, B returns.' : '. WASD + Space/C fly, F returns, T next view.')); }
  function nextSpot() {
    if (P.fly) return goFly(P.flySpot + 1);
    if (P.seated) stand(); P.spot = (P.spot + 1) % SPOTS.length; const s = SPOTS[P.spot]; rig.position.set(s[1], s[2], s[3]); setYaw(s[4]); emit('msg', s[0]);
  }
  // your head may not leave the room you are in: through the hull, the floor, the ceiling or a wall the picture goes black
  const veil = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 10), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); veil.renderOrder = 9998; veil.visible = false; veil.frustumCulled = false; camera.add(veil);
  const veilT = textSprite(512, 96); veilT.scale.set(0.3, 0.056, 1); veilT.position.set(0, 0, -0.35); veilT.renderOrder = 9999; camera.add(veilT);
  const hp = new THREE.Vector3();
  function oob(h) {
    if (P.fly || P.giant || (!xr() && P.view !== 'first') || app.Q.get('cam')) return false;
    if (h.x > STAIR.x0 - 0.4 && h.x < STAIR.x1 + 0.4 && h.z > STAIR.z0 - 0.3 && h.z < STAIR.z1 + 0.3) return false;
    const up = rig.position.y - P.jy0 > UF - 0.6, fl = up ? UF : 0;
    if (h.y < fl + 0.08 || h.y > fl + (up ? 2.05 : 2.45)) return true;
    if (Math.abs(h.z) > wallZ(h.x, h.y) + 0.03) return true;
    for (const o of obstacles) if (o.on && o.max[1] - o.min[1] > 1.3 && h.x > o.min[0] + 0.02 && h.x < o.max[0] - 0.02 && h.z > o.min[2] + 0.02 && h.z < o.max[2] - 0.02 && h.y > o.min[1] && h.y < o.max[1]) return true;
    return false; }
  updaters.push((dt) => { camera.getWorldPosition(hp); const out = oob(hp), m = veil.material; P.oob = out;
    m.opacity = clamp(m.opacity + (out ? dt * 9 : -dt * 5), 0, 1); veil.visible = m.opacity > 0.001; veilT.userData.set(out || m.opacity > 0.5 ? 'OUT OF BOUNDS' : null); });
  app.player = { P, toggleFly, nextSpot, pick, camRay, oob, jump };

  const move = new THREE.Vector3(), headXZ = { x: 0, z: 0 }; let mag0 = 0;
  updaters.push((dt) => {
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) { toast?.classList.remove('on'); hud.userData.set(null); } }
    let mx = 0, mz = 0, my = 0, speed = keys.ShiftLeft ? 3.2 : 1.5, hover = null;
    if (xr()) {
      camera.getWorldPosition(head); camera.getWorldDirection(fwd);
      for (const o of ctrls) {
        if (!o.pad) continue; const a = o.pad.axes, b = o.pad.buttons, ax = a[2] || 0, ay = a[3] || 0;
        const dz2 = v => Math.abs(v) > 0.15 ? v : 0, flying = P.seated && !state.ap && app.flight;
        if (app.menu?.open) { if (o.hand === 'right') { const sy = Math.abs(ay) > 0.6 ? Math.sign(ay) : 0, sx = Math.abs(ax) > 0.6 ? Math.sign(ax) : 0; if (sy && !o.my) app.menu.nav(sy); if (sx && !o.mxl) app.menu.change(sx); o.my = sy; o.mxl = sx; } }
        else if (flying) { const I = app.flight.in; if (o.hand === 'left') { I.thr = -dz2(ay); I.rudder = dz2(ax); } else { I.pitch = dz2(ay); I.roll = dz2(ax); } }
        if (app.menu?.open || flying) { const pr = i => b[i] && b[i].pressed; if (pr(3) && !o.prev[3]) { o.hand === 'left' ? app.menu.toggle() : 0; } if (flying && pr(4) && !o.prev[4]) stand(); if (o.hand === 'right' && pr(0) && !o.prev[0]) use(ctrlRay(o)); for (let i = 0; i < 6; i++) o.prev[i] = pr(i); continue; }
        if (app.flight) { const I = app.flight.in; if (o.hand === 'left') I.thr = I.rudder = 0; else I.pitch = I.roll = 0; }
        if (o.hand === 'left') { if (Math.hypot(ax, ay) > 0.15) { mx += ax; mz += ay; } }
        else {
          if (Math.abs(ax) > 0.6 && !o.snap) { o.snap = true; const ang = -Math.sign(ax) * Math.PI / 6; tmp.set(head.x - rig.position.x, 0, head.z - rig.position.z); const c = Math.cos(ang), s = Math.sin(ang); rig.rotation.y += ang; rig.position.x += tmp.x - (tmp.x * c + tmp.z * s); rig.position.z += tmp.z - (-tmp.x * s + tmp.z * c); }
          if (Math.abs(ax) < 0.3) o.snap = false;
          if (P.fly && Math.abs(ay) > 0.2) my -= ay;
        }
        const pressed = i => b[i] && b[i].pressed, edge = i => { const p = pressed(i), was = o.prev[i]; o.prev[i] = p; return p && !was; };
        if (edge(5)) toggleFly(); if (edge(4)) { if (P.giant) toggleCut(); else if (o.hand === 'right' && !P.fly) jump(); else nextSpot(); } if (edge(3)) { if (o.hand === 'left' && app.menu) app.menu.toggle(); else toggleGiant(); }
        const h = pick(ctrlRay(o)); o.line.scale.z = h ? h.d : (P.fly ? 0.01 : 0.6); o.line.material.opacity = h ? 0.9 : 0.3;
        if (h && (!hover || o.hand === 'right')) hover = { h, p: ray.o.clone().addScaledVector(ray.d, h.d) };
      }
      fwd.y = P.fly ? fwd.y : 0; fwd.normalize();
    } else {
      rig.rotation.y = P.yaw; if (!P.seated) P.eyeY += ((keys.KeyC && !P.fly ? 1.0 : EYE) - P.eyeY) * Math.min(1, dt * 10);
      head.set(rig.position.x, rig.position.y + P.eyeY, rig.position.z);
      if (P.view === 'orbit') { const cp = Math.cos(P.oPitch); ow.set(OC.x + P.oDist * cp * Math.sin(P.oYaw), OC.y + P.oDist * Math.sin(P.oPitch), OC.z + P.oDist * cp * Math.cos(P.oYaw)); rig.updateMatrixWorld(); camera.position.copy(rig.worldToLocal(ow)); camera.lookAt(OC); }
      else { camera.rotation.set(P.pitch, 0, 0); let back = 0;
        if (P.view === 'third') { back = P.dist3; camera.getWorldDirection(fwd); tmp.copy(fwd).negate(); for (const o of obstacles) { if (!o.on || !o.occ) continue; const d = rayBox(head, tmp, o.min, o.max); if (d < back + 0.15) back = Math.max(0.25, d - 0.15); }
          const hy = head.y + tmp.y * back, lim = P.fly ? 99 : (rig.position.y > UF - 0.6 ? UF + 1.9 : 2.3), flo = P.fly ? -99 : rig.position.y + 0.25; if (hy > lim && tmp.y > 0) back = Math.min(back, (lim - head.y) / tmp.y); if (hy < flo && tmp.y < 0) back = Math.min(back, (flo - head.y) / tmp.y);
          if (!P.fly) { const w = (rig.position.y > UF - 0.6 ? upperHalfWidth(head.x) : mainHalfWidth(head.x)) - 0.12, hz = head.z + tmp.z * back; if (Math.abs(hz) > w && Math.abs(tmp.z) > 1e-3) back = Math.min(back, Math.max(0.25, (Math.sign(hz) * w - head.z) / tmp.z)); } }
        P.camBack = back; camera.position.set(0, P.eyeY + Math.sin(-P.pitch) * back, Math.cos(P.pitch) * back); }
      if (body.visible) { const sit = P.seated ? 1 : 0, sw = sit ? 0 : Math.sin(P.walked * 8.7) * Math.min(1, mag0 * 2) * 0.5; body.position.y = sit ? P.eyeY - 1.62 + 0.42 : 0; P.legs[0].rotation.x = sit ? -1.4 : sw; P.legs[1].rotation.x = sit ? -1.4 : -sw; P.legs[0].position.set(-0.09, sit ? 0.86 : 0.45, sit ? -0.3 : 0); P.legs[1].position.set(0.09, sit ? 0.86 : 0.45, sit ? -0.3 : 0); P.arms[0].rotation.x = -sw * 0.7; P.arms[1].rotation.x = sw * 0.7; }
      const arrows = state.ap && !app.menu?.open; mx = (keys.KeyD || (arrows && keys.ArrowRight) ? 1 : 0) - (keys.KeyA || (arrows && keys.ArrowLeft) ? 1 : 0); mz = (keys.KeyS || (arrows && keys.ArrowDown) ? 1 : 0) - (keys.KeyW || (arrows && keys.ArrowUp) || walkTouch ? 1 : 0);
      my = (keys.Space ? 1 : 0) - (keys.KeyC ? 1 : 0);
      if (P.view === 'orbit') fwd.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)); else camera.getWorldDirection(fwd); if (!P.fly) { fwd.y = 0; fwd.normalize(); }
      mag0 = Math.hypot(mx, mz);
      const h = pick(camRay()); if (h) hover = { h, p: ray.o.clone().addScaledVector(ray.d, h.d) };
      else if (ray.reach > 0) { const r0 = ray.reach; ray.reach = r0 + 1.6; const f = pick(ray); ray.reach = r0; if (f) hover = { h: f, p: ray.o.clone().addScaledVector(ray.d, f.d), far: true }; }
    }
    // hover label
    const lab = hover ? hover.h.it.label + (hover.far ? ' · out of reach: move closer or sit down' : '') : '';
    if (hint) hint.textContent = lab && !xr() ? lab : ''; hint?.classList.toggle('on', !!lab && !xr());
    if (hover && xr()) { tip.userData.set(lab); tip.position.copy(hover.p).addScaledVector(ray.d, -0.06); tip.position.y += 0.07; const s = clamp(hover.h.d * 0.32, 0.12, 0.6); tip.scale.set(s, s * 0.1875, 1); } else tip.userData.set(null);

    const mag = Math.hypot(mx, mz);
    if (P.seated) { P.standLock -= dt; if (mag > 0.6 && P.standLock < 0) stand(); return; }
    if (P.fly) {
      const sp = P.giant ? (keys.ShiftLeft ? 80 : 30) : (keys.ShiftLeft ? 40 : 12);
      tmp.set(-fwd.z, 0, fwd.x).normalize(); move.set(0, 0, 0).addScaledVector(fwd, -mz).addScaledVector(tmp, mx); move.y += my;
      rig.position.addScaledVector(move, sp * dt); return;
    }
    const feet = rig.position.y - P.jy0; headXZ.x = head.x; headXZ.z = head.z;
    if (mag > 0.01) {
      const k = Math.min(1, mag) / mag * speed * dt, rx = -fwd.z, rz = fwd.x;
      headXZ.x += (fwd.x * -mz + rx * mx) * k; headXZ.z += (fwd.z * -mz + rz * mx) * k;
      P.walked += speed * dt * Math.min(1, mag); if (P.walked > 0.72) { P.walked = 0; emit('sfx', { name: 'step', x: head.x, vol: 0.35 + Math.random() * 0.15, rate: 0.9 + Math.random() * 0.2 }); }
    }
    resolve(headXZ, feet);
    rig.position.x += headXZ.x - head.x; rig.position.z += headXZ.z - head.z;
    const fy = floorAt(headXZ.x, headXZ.z, feet);
    if (P.vy !== 0 || P.jy > 0) { P.vy -= 9.81 * dt; P.jy += P.vy * dt; if (P.jy <= 0) { P.jy = 0; P.vy = 0; emit('sfx', { name: 'step', x: head.x, vol: 0.6, rate: 0.8 }); } }
    rig.position.y = feet + (fy - feet) * Math.min(1, dt * 12) + P.jy; P.jy0 = P.jy;
  });
  const pp = new THREE.Vector3(); app.playerPos = () => { if (xr()) camera.getWorldPosition(pp); else pp.set(rig.position.x, rig.position.y + P.eyeY, rig.position.z); return pp; };
}
