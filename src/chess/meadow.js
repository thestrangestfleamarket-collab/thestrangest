// SKIRMISH TABLE's meadow, the place round a table whose map asks for it (maps.js look.place 'meadow'): open grass under a pale sky, rolling out to low hills in haze, real trees standing about (HULL DOWN's, copied by the build), mossy rocks, low growth; with look.variant 'river' a slow river runs across it through the field. All of it still and unlit, its light in each point's colour; nothing tall stands before a seat.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const HAZE = 0xb4c4cf, A = '/chess-assets/', GROUND = -0.03, L = new THREE.Vector3(0.45, 0.8, 0.3).normalize(), KINDS = ['beech', 'elm', 'willow'];
const rnd = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const hash = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b); return (hash(i, j) * (1 - s) + hash(i + 1, j) * s) * (1 - t) + (hash(i, j + 1) * (1 - s) + hash(i + 1, j + 1) * s) * t; };
const fbm = (x, y) => 0.6 * vn(x, y) + 0.3 * vn(x * 2.1, y * 2.1) + 0.1 * vn(x * 4.3, y * 4.3);
const clear = (x, z) => Math.abs(x) < 6.8 && Math.abs(z) < 17;

export function makeMeadow(renderer, map) {
  const river = !!(map && map.look && map.look.variant === 'river'), group = new THREE.Group(), Q = rnd(41), haze = new THREE.Color(HAZE), an = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const still = (o, to = group) => { o.raycast = () => {}; o.matrixAutoUpdate = false; o.frustumCulled = false; to.add(o); return o; };
  const pic = (f, wrap) => { const t = new THREE.TextureLoader().load(A + f); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = an; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const at = (x, y, z, ry = 0, s = 1, rx = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0)), new THREE.Vector3(s, s, s));
  // the river's line across the meadow (straight through the field), and the ground: level under the field, rolling beyond, up to hills far off, cut by the river's bed
  const bend = x => Math.sin(x * 0.11) * 2.2 * Math.min(1, Math.max(0, (Math.abs(x) - 5) / 7));
  const floorAt = (x, z) => { const out = Math.max(0, Math.hypot(x / 7.5, z / 8.5) - 1), d = Math.hypot(x, z), bed = river ? Math.max(0, 1 - Math.abs(z - bend(x)) / 2.4) * Math.min(1, Math.max(0, (Math.abs(x) - 4.6) / 1.5)) : 0;
    return GROUND + Math.min(1, out * 0.5) * (fbm(x * 0.09 + 4, z * 0.09) - 0.45) * 2.6 + Math.max(0, d - 38) ** 1.6 * 0.09 - bed * bed * (3 - 2 * bed) * 0.9; };
  const v = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color();
  const bake = (geo, m, tint, { uv = 0, low = 0, top = 1, keep = ['position', 'normal', 'uv'] } = {}) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (!keep.includes(k)) g.deleteAttribute(k);
    if (m) g.applyMatrix4(m); const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, col = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i);
      const d = Math.hypot(v.x, v.z), h = Math.min(0.85, Math.max(0, (d - 14) / 50)), k = (0.55 + 0.45 * Math.max(0, n.dot(L))) * (low ? Math.min(1, low + (1 - low) * (v.y - GROUND) / top) : 1);
      c.setRGB(tint[0] * k, tint[1] * k, tint[2] * k).lerp(haze, h); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      if (uv) U.setXY(i, v.x / uv, v.z / uv); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g; };

  { const g = new THREE.RingGeometry(0.01, 75, 64, 26).rotateX(-Math.PI / 2), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), r = Math.hypot(x, z) || 1, k = 75 * (r / 75) ** 1.6 / r; P.setXYZ(i, x * k, floorAt(x * k, z * k), z * k); } g.computeVertexNormals();
    still(new THREE.Mesh(bake(g, null, [0.7, 0.86, 0.56], { uv: 2.67 }), new THREE.MeshBasicMaterial({ map: pic('board/grass.jpg', true), vertexColors: true }))); }
  if (river) { const gs = []; for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(60, 5.4, 40, 1).rotateX(-Math.PI / 2), P = g.attributes.position;   // the water, either side of the field
        for (let i = 0; i < P.count; i++) { const x = s * (4.4 + (P.getX(i) + 30)); P.setXYZ(i, x, GROUND - 0.3, P.getZ(i) + bend(x)); } gs.push(g); }
    still(new THREE.Mesh(mergeGeometries(gs), new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, vertexShader: 'varying vec3 vP, vCam; void main() { vP = position; vCam = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vP, vCam; void main() { vec3 V = normalize(vCam - vP); float f = pow(1.0 - max(V.y, 0.0), 3.0); vec3 c = mix(vec3(0.07, 0.17, 0.2), vec3(0.3, 0.42, 0.48), f); c = mix(c, vec3(${haze.r.toFixed(3)}, ${haze.g.toFixed(3)}, ${haze.b.toFixed(3)}), clamp((length(vP.xz) - 14.0) / 50.0, 0.0, 0.85)); gl_FragColor = vec4(c, 0.86);
        #include <colorspace_fragment>
      }` }))); }

  // the sky: pale blue down to the haze, soft cloud
  { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const x = cv.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256), R = rnd(9);
    g.addColorStop(0, '#6f93b8'); g.addColorStop(0.5, '#a3bccf'); g.addColorStop(0.78, '#b4c4cf'); g.addColorStop(1, '#b4c4cf'); x.fillStyle = g; x.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 70; i++) { const px = R() * 1024, py = 20 + R() * 130, w = 30 + R() * 80; for (const o of [0, -1024, 1024]) { const q = x.createRadialGradient(px + o, py, 0, px + o, py, w); q.addColorStop(0, `rgba(236,238,236,${0.1 + R() * 0.16})`); q.addColorStop(1, 'rgba(236,238,236,0)'); x.fillStyle = q; x.fillRect(px + o - w, py - w * 0.45, 2 * w, w * 0.9); } }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
    still(new THREE.Mesh(new THREE.SphereGeometry(95, 40, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide }))); }

  // low growth in clumps over the grass
  { const cards = [], IVY = [[15, 525, 255, 770], [275, 530, 480, 755], [545, 535, 730, 755], [795, 530, 1025, 760]];
    for (let i = 0; i < 90; i++) { const a = Q() * 6.283, r = 8 + Q() * Q() * 26, cx = Math.sin(a) * r, cz = Math.cos(a) * r * 1.1; if ((Math.abs(cx) < 6.6 && Math.abs(cz) < 7.6) || (river && Math.abs(cz - bend(cx)) < 2.6)) continue;
      for (let k = 0; k < 6; k++) { const x = cx + (Q() - 0.5) * 1.1, z = cz + (Q() - 0.5) * 1.1, s = 0.25 + Q() * 0.3, [x0, y0, x1, y1] = IVY[Q() * 4 | 0], g = new THREE.PlaneGeometry(s, s), U = g.attributes.uv; for (let j = 0; j < U.count; j++) U.setXY(j, (x0 + U.getX(j) * (x1 - x0)) / 2048, 1 - (y1 - U.getY(j) * (y1 - y0)) / 1024);
        const b = 0.75 + Q() * 0.4; cards.push(bake(g, at(x, floorAt(x, z) + 0.05 + Q() * 0.12, z, Q() * 6, 1, -Math.PI / 2 + (Q() - 0.5) * 0.9), [b * 0.8, b, b * 0.6])); } }
    still(new THREE.Mesh(mergeGeometries(cards), new THREE.MeshBasicMaterial({ map: pic('dungeon/leaf.webp'), vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide }))); }

  // the real trees and rocks, when their files come: some near (whole on a screen, thinned in the headset), more further off (thinned, on a screen only)
  const near = [], far = [], hi = new THREE.Group(), lo = new THREE.Group(), deep = new THREE.Group(); group.add(hi, lo, deep); lo.visible = false;
  const free = (x, z) => !clear(x, z) && !(river && Math.abs(z - bend(x)) < 3.4);
  for (let i = 0, guard = 0; near.length < 7 && guard < 400; guard++) { const a = Q() * 6.283, r = 11 + Q() * 7, x = Math.sin(a) * r, z = Math.cos(a) * r * 1.2; if (!free(x, z) || near.some(t => Math.hypot(t[0] - x, t[1] - z) < 5)) continue; near.push([x, z, 8 + Q() * 5, Q() * 6.283, i++ % 3]); }
  for (let i = 0, guard = 0; far.length < 10 && guard < 400; guard++) { const a = Q() * 6.283, r = 22 + Q() * 22, x = Math.sin(a) * r, z = Math.cos(a) * r; if (!free(x, z)) continue; far.push([x, z, 9 + Q() * 6, Q() * 6.283, i++ % 3]); }
  const load = f => new Promise((ok, no) => new GLTFLoader().load(A + 'jungle/' + f + '.glb', ok, undefined, no));
  const ready = Promise.all([...KINDS.map(k => load('tree_' + k)), ...KINDS.map(k => load('tree_' + k + '_lo')), load('rocks')]).then(all => {
    const parts = s => { const out = []; s.scene.traverse(o => { if (o.isMesh) out.push(o); }); return out; }, rocks = parts(all[6])[0];
    for (let k = 0; k < 3; k++) { const whole = parts(all[k]), thin = parts(all[k + 3]);
      whole.forEach((src, p) => { const leaves = src.material.alphaTest > 0 || src.material.transparent, mat = new THREE.MeshBasicMaterial({ map: src.material.map, vertexColors: true, alphaTest: leaves ? Math.max(0.3, src.material.alphaTest || 0.3) : 0, side: leaves ? THREE.DoubleSide : THREE.FrontSide });
        const set = (list, from, to) => { const gs = list.filter(t => t[4] === k).map(([x, z, h, ry]) => bake(from.geometry, at(x, floorAt(x, z) - 0.1, z, ry, h / 0.93), leaves ? [0.85 + Q() * 0.2, 1.05 + Q() * 0.1, 0.7] : [0.95, 0.9, 0.82], { low: leaves ? 0.6 : 0.7, top: h })); if (gs.length) still(new THREE.Mesh(mergeGeometries(gs), mat), to); };
        set(near, src, hi); if (thin[p]) { set(near, thin[p], lo); set(far, thin[p], deep); } }); }
    const rs = []; for (const [x, z, s, ry] of [[10, -10, 0.8, 1], [-10.5, 9.5, 0.9, 4], [13, 8, 0.6, 2.5]]) if (free(x, z)) rs.push(bake(rocks.geometry, at(x, floorAt(x, z) - 0.05, z, ry, s), [1, 1.02, 0.94], { low: 0.7, top: 1.2 }));
    if (rs.length) still(new THREE.Mesh(mergeGeometries(rs), new THREE.MeshBasicMaterial({ map: rocks.material.map, vertexColors: true })));
  }).catch(err => console.warn('The meadow\'s trees did not load', err));

  return { group, ready, hi, lo, haze: HAZE, quality(xr) { hi.visible = deep.visible = !xr; lo.visible = xr; } };
}
