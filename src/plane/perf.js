// HALCYON 747 in a headset: a lighter picture, and a governor that sheds detail a step at a time until the frame rate holds
import { THREE } from './util.js';
import { updaters, emit } from './sys.js';
import { LU } from './lighting.js';

export function init(app) {
  const { renderer, scene, camera } = app, Q = app.Q;
  const perf = app.perf = { level: 0, fps: 0, max: 3 };
  // every instanced part with many copies down the cabin (seats and what is on them): in the headset only the copies near you, on your deck, are drawn.
  // Each such part gets a stand-in holding just those copies, refilled every frame from the part's own matrices, so whatever moves a seat still shows.
  const parts = []; let found = false;
  const find = () => { found = true; const list = [];
    scene.traverse(o => { if (!o.isInstancedMesh || o.count < 96 || o.userData.leanView || o.name === 'rivets') return;
      const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const bs = g.boundingSphere, a = o.instanceMatrix.array; if (bs.center.length() > 1.5 || bs.radius > 1.5) return;
      let x0 = 1e9, x1 = -1e9; for (let i = 0; i < o.count; i++) { const x = a[i * 16 + 12]; if (x < x0) x0 = x; if (x > x1) x1 = x; } if (x1 - x0 < 6) return;
      list.push(o); });
    for (const o of list) { const v = new THREE.InstancedMesh(o.geometry, o.material, o.count); v.userData.leanView = true; v.frustumCulled = false; v.renderOrder = o.renderOrder; v.layers.mask = o.layers.mask; v.count = 0; v.visible = false; v.matrixAutoUpdate = false; v.matrix.copy(o.matrix);
      if (o.instanceColor) v.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(o.instanceColor.array.length), 3); o.parent.add(v); parts.push({ o, v, r: o.geometry.boundingSphere.radius, was: o.visible }); } };
  const hp = new THREE.Vector3();
  const cull = () => { const L = perf.level, on = L > 0 && renderer.xr.isPresenting && app.player && !app.player.P.fly && !app.player.P.giant; if (on && !found) find();
    let y0 = -1e9, y1 = 1e9; if (on) { camera.getWorldPosition(hp); const fy = app.rig.position.y - app.player.P.jy0; if (fy < 0.3) { y0 = -0.4; y1 = 2.6; } else if (fy > 2.4) { y0 = 2.4; y1 = 5.4; } }
    const R = L >= 3 ? [4, 6, 12] : L >= 2 ? [5, 8, 16] : [6, 10, 18];
    for (const q of parts) { const { o, v } = q;
      if (!on) { if (v.visible) { v.visible = false; o.visible = q.was; } continue; }
      if (!v.visible) { q.was = o.visible; v.visible = q.was; o.visible = false; } if (!q.was) continue;
      const a = o.instanceMatrix.array, b = v.instanceMatrix.array, ca = o.instanceColor && o.instanceColor.array, cb = ca && v.instanceColor.array, r = R[q.r < 0.13 ? 0 : q.r < 0.3 ? 1 : 2], r2 = r * r; let n = 0;
      for (let i = 0, N = o.count; i < N; i++) { const k = i * 16, dx = a[k + 12] - hp.x, dz = a[k + 14] - hp.z; if (dx * dx + dz * dz > r2 || a[k + 13] < y0 || a[k + 13] > y1) continue;
        for (let j = 0; j < 16; j++) b[n * 16 + j] = a[k + j]; if (ca) { cb[n * 3] = ca[i * 3]; cb[n * 3 + 1] = ca[i * 3 + 1]; cb[n * 3 + 2] = ca[i * 3 + 2]; } n++; }
      v.count = n; v.instanceMatrix.needsUpdate = true; if (ca) v.instanceColor.needsUpdate = true; } };
  const outer = ['rivets', 'joints'].map(n => app.air.root.getObjectByName(n)).filter(Boolean), deck = scene.children.find(o => o.name === 'cockpit');
  const maps = []; let stripped = false;
  const strip = (on) => { if (on === stripped) return; stripped = on;
    if (on) scene.traverse(o => { const m = o.material; if (!m || !m.isMeshStandardMaterial || m.userData.lean) return; m.userData.lean = { n: m.normalMap, r: m.roughnessMap }; if (m.normalMap || m.roughnessMap) { m.normalMap = null; m.roughnessMap = null; m.needsUpdate = true; maps.push(m); } });
    else { for (const m of maps) { m.normalMap = m.userData.lean.n; m.roughnessMap = m.userData.lean.r; m.userData.lean = null; m.needsUpdate = true; } maps.length = 0; scene.traverse(o => { if (o.material && o.material.userData && o.material.userData.lean) o.material.userData.lean = null; }); } };
  const apply = () => { const L = perf.level;
    LU.uLean.value = L >= 2 ? 2 : L >= 1 ? 1 : 0; LU.uSpotN.value = L >= 2 ? 2 : L >= 1 ? 4 : 8;
    strip(L >= 3); };
  perf.set = (L) => { L = Math.max(0, Math.min(perf.max, L | 0)); if (L === perf.level) return; perf.level = L; apply(); };
  let was = false, ema = 1 / 72, slow = 0, warm = 0; const near0 = camera.near;
  updaters.push((dt) => {
    const xr = renderer.xr.isPresenting, P = app.player && app.player.P, inside = xr && P && !P.fly && !P.giant;
    for (const o of outer) o.visible = !inside;
    if (deck) deck.visible = !(inside && perf.level > 0 && app.rig.position.y - P.jy0 < 0.3);   // the flight deck is not seen from the main deck                // the hull's rivets and joint lines are not seen from inside it
    if (xr !== was) { was = xr; warm = 0; slow = 0; ema = 1 / 72; camera.near = xr ? 0.08 : near0; camera.updateProjectionMatrix(); perf.set(xr ? Math.max(1, +(Q.get('lean') || 1)) : +(Q.get('lean') || 0)); }
    cull(); ema += (dt - ema) * 0.05; perf.fps = Math.round(1 / Math.max(ema, 1e-3));
    if (!xr || Q.has('lean')) return; warm += dt; if (warm < 4) return;
    if (ema > 1 / 60) slow += dt; else slow = Math.max(0, slow - dt * 2);
    if (slow > 2.5 && perf.level < perf.max) { slow = 0; warm = 2; perf.set(perf.level + 1); }
  });
  if (Q.get('lean')) perf.set(+Q.get('lean'));
}
