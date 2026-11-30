// SODIUM RUSH's lit windows: SODIUM LOOP paints each as one flat bright pane; here each kind is given a drawn pane (frame, glazing bars, curtains, blinds, a shop's shelves) that its own light colour shines through
function pane(kind) { const c = document.createElement('canvas'), S = c.width = c.height = 256, k = c.getContext('2d'), g = k.createLinearGradient(0, 0, 0, S), bar = (x, y, w, h, a = 1) => { k.fillStyle = `rgba(0,0,0,${a})`; k.fillRect(x, y, w, h); };
  g.addColorStop(0, '#9a9a9a'); g.addColorStop(0.45, '#ffffff'); g.addColorStop(1, '#c8c8c8'); k.fillStyle = g; k.fillRect(0, 0, S, S);
  if (kind === 'warm') { for (const x of [0, S - 58]) { const f = k.createLinearGradient(x, 0, x + 58, 0); for (let i = 0; i <= 6; i++) f.addColorStop(i / 6, i % 2 ? 'rgba(0,0,0,.5)' : 'rgba(0,0,0,.22)'); k.fillStyle = f; k.fillRect(x, 0, 58, S); } bar(0, 0, S, 46, 0.3); bar(96, 150, 64, 106, 0.42); k.beginPath(); k.arc(128, 142, 26, 0, 7); k.fillStyle = 'rgba(0,0,0,.42)'; k.fill(); }
  if (kind === 'cool') { for (let y = 10; y < S; y += 18) bar(0, y, S, 7, 0.5); bar(0, 0, S, 10, 0.6); }
  if (kind === 'dim') { const f = k.createLinearGradient(0, 0, S, 0); for (let i = 0; i <= 14; i++) f.addColorStop(i / 14, i % 2 ? 'rgba(0,0,0,.55)' : 'rgba(0,0,0,.15)'); k.fillStyle = f; k.fillRect(0, 0, S, S); bar(0, 0, S, 30, 0.45); }
  if (kind === 'shop') { bar(0, 0, S, 34, 0.55); for (const y of [118, 176]) bar(0, y, S, 5, 0.5); let r = 7; const n = () => (r = r * 16807 % 2147483647) / 2147483647; for (const y of [118, 176, 250]) for (let x = 8; x < S - 12;) { const w = 8 + n() * 16, h = 14 + n() * 30; bar(x, y - h, w, h, 0.35 + n() * 0.4); x += w + 3 + n() * 10; } for (const x of [84, 170]) bar(x, 0, 4, S, 0.8); }
  if (kind !== 'shop') { bar(0, 124, S, 8, 0.85); bar(0, 0, S, 8, 0.9); bar(0, S - 10, S, 10, 0.9); bar(0, 0, 8, S, 0.9); bar(S - 8, 0, 8, S, 0.9); } else { bar(0, S - 6, S, 6, 0.9); bar(0, 0, 5, S, 0.9); bar(S - 5, 0, 5, S, 0.9); }
  return c; }
// each pane (two triangles of the merged window mesh) is laid across the whole drawing: across by its longer level edge, up by height
function lay(geo) { const P = geo.attributes.position, U = geo.attributes.uv, I = geo.index, at = i => I ? I.getX(i) : i, n = (I ? I.count : P.count) / 3; if (!U) return;
  for (let t = 0; t + 1 < n; t += 2) { const ids = [...new Set([0, 1, 2, 3, 4, 5].map(k => at(t * 3 + k)))]; let y0 = 1e9, y1 = -1e9, ax = 0, az = 0, far = 0; const x0 = P.getX(ids[0]), z0 = P.getZ(ids[0]);
    for (const i of ids) { const y = P.getY(i), dx = P.getX(i) - x0, dz = P.getZ(i) - z0, d = Math.hypot(dx, dz); y0 = Math.min(y0, y); y1 = Math.max(y1, y); if (d > far) { far = d; ax = dx / d; az = dz / d; } }
    let h0 = 1e9, h1 = -1e9; for (const i of ids) { const h = (P.getX(i) - x0) * ax + (P.getZ(i) - z0) * az; h0 = Math.min(h0, h); h1 = Math.max(h1, h); }
    for (const i of ids) U.setXY(i, h1 - h0 > 0.05 ? ((P.getX(i) - x0) * ax + (P.getZ(i) - z0) * az - h0) / (h1 - h0) : 0.5, y1 - y0 > 0.05 ? (P.getY(i) - y0) / (y1 - y0) : 0.45); }
  U.needsUpdate = true; }
// SODIUM LOOP builds a shop's lit display 2.6 m inside the building, behind its own front wall, so a shopfront shows bare wall: each display pane is brought out to just behind its glazing bars. off(x, z): how far a place is from the road's middle
function front(geo, off) { const P = geo.attributes.position, I = geo.index, at = i => I ? I.getX(i) : i, n = (I ? I.count : P.count) / 3;
  for (let t = 0; t + 1 < n; t += 2) { const ids = [...new Set([0, 1, 2, 3, 4, 5].map(k => at(t * 3 + k)))], a = ids[0]; let far = 0, ax = 0, az = 0, cx = 0, cz = 0;
    for (const i of ids) { cx += P.getX(i) / ids.length; cz += P.getZ(i) / ids.length; const dx = P.getX(i) - P.getX(a), dz = P.getZ(i) - P.getZ(a), d = Math.hypot(dx, dz); if (d > far) { far = d; ax = dx / d; az = dz / d; } }
    if (!far) continue; let nx = -az, nz = ax; if (off(cx + nx, cz + nz) > off(cx - nx, cz - nz)) { nx = -nx; nz = -nz; } for (const i of ids) { P.setX(i, P.getX(i) + nx * 2.36); P.setZ(i, P.getZ(i) + nz * 2.36); } }
  P.needsUpdate = true; geo.computeBoundingSphere(); geo.computeBoundingBox(); }
// scene, mats: SODIUM LOOP's own; like: one of its canvas textures, for its class
function windows(scene, mats, like, renderer, off) { const set = [['winWarm', 'warm'], ['winCool', 'cool'], ['winDim', 'dim'], ['shop', 'shop'], ['shopCool', 'shop']].filter(([m]) => mats[m]);
  scene.traverse(o => { if (!o.isMesh) return; if (o.material === mats.shop || o.material === mats.shopCool) front(o.geometry, off); if (set.some(([m]) => o.material === mats[m])) lay(o.geometry); });
  for (const [m, kind] of set) { const t = new like.constructor(pane(kind)); t.colorSpace = like.colorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true; mats[m].map = t; mats[m].color.multiplyScalar(kind === 'shop' ? 0.72 : 1.25); mats[m].needsUpdate = true; } }
export { windows };
