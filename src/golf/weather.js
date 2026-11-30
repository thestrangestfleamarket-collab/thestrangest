// Halcyon Greens' weather: showers that come over the vale and pass (a few dry minutes, then a minute or so of rain): streaks falling round you on the wind, rings where they land on the plunge pool's live water, the air thicker while it rains; `?rain` starts in one, `?dry` never has one. rain is 0 to 1; the page gives it to the sound
import * as THREE from 'three';

export function buildWeather(ctx) {
  const { group, updaters, pool, poolWater, rnd, drops = 700, mode = '' } = ctx, eye = new THREE.Vector3(), W = { rain: 0, eye, next: mode === 'rain' ? 0 : 150 + rnd() * 120, left: 0 };
  const R = 9, H = 9, pos = new Float32Array(drops * 6), seed = new Float32Array(drops * 3);
  for (let i = 0; i < drops; i++) { seed[i * 3] = (rnd() - 0.5) * 2 * R; seed[i * 3 + 1] = rnd() * H; seed[i * 3 + 2] = (rnd() - 0.5) * 2 * R; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.LineBasicMaterial({ color: 0xb8c6d6, transparent: true, opacity: 0, depthWrite: false }), lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false; lines.visible = false; lines.renderOrder = 3; lines.userData.dyn = true; group.add(lines);
  const wrap = (v, c, r) => c + ((((v - c + r) % (2 * r)) + 2 * r) % (2 * r)) - r;
  updaters.push((dt, t) => {
    dt = Math.min(dt, 0.05);
    if (mode !== 'dry') { if (W.left > 0) W.left -= dt; else if ((W.next -= dt) < 0) { W.left = 55 + rnd() * 50; W.next = 170 + rnd() * 160; } }
    W.rain += ((W.left > 0 ? 1 : 0) - W.rain) * Math.min(1, dt * 0.25);
    if (W.rain < 0.01) { lines.visible = false; return; }
    lines.visible = true; mat.opacity = 0.34 * W.rain;
    const fall = 8.5, wx = 1.4 + Math.sin(t * 0.13) * 0.8, wz = 0.6, n = Math.round(drops * Math.min(1, W.rain * 1.2));
    for (let i = 0; i < n; i++) { const x = wrap(seed[i * 3] + wx * t, eye.x, R), y = eye.y - 2.5 + ((((seed[i * 3 + 1] - fall * t) % H) + H) % H), z = wrap(seed[i * 3 + 2] + wz * t, eye.z, R), o = i * 6;
      pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; pos[o + 3] = x - wx * 0.035; pos[o + 4] = y + 0.3; pos[o + 5] = z - wz * 0.035; }
    geo.setDrawRange(0, n * 2); geo.attributes.position.needsUpdate = true;
    if (poolWater) for (let k = 0; k < 3; k++) if (rnd() < W.rain) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 3.8; poolWater.poke(Math.cos(a) * r, Math.sin(a) * r, 0.004, 0.06); }
  });
  return W;
}
