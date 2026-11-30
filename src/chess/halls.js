// SKIRMISH TABLE's under-hall, the place round a table whose map asks for it (maps.js look.place 'halls'): Hollowdeep, a hall cut under a mountain by a people long gone. Square pillars a hundred and seventy tiles high in ranks that run off into the dark, stepped feet and heads, beams and a roof almost out of sight, a great stair to a gate, fallen stone, bowls of fire. Its carving is worked out in its shader from where a point is on the stone (courses, flutes, belts of key pattern, cut deep enough to catch the light), lit by the fire bowls, a little cold light from high above, and lost in the dark with distance. Only the flames move, slowly. Nothing tall stands before a seat. `light` is how much of the usual light its pieces stand in.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const A = '/chess-assets/', GROUND = -0.03, H = 170, GAP = 26, W = 7, RANKS = 4;   // the roof's height, the pillars' spacing and width, ranks out from the middle each way
const rnd = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const FIRES = [[-8, -9.5], [8, 9.5], [8, -9.5], [-8, 9.5], [-24, -9], [-24, 9], [18, -30], [-18, 30]];

export function makeHalls(renderer) {
  const group = new THREE.Group(), Q = rnd(61), t = { value: 0 }, an = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const still = o => { o.raycast = () => {}; o.matrixAutoUpdate = false; o.frustumCulled = false; group.add(o); return o; };
  const pic = f => { const x = new THREE.TextureLoader().load(A + f); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = an; x.wrapS = x.wrapT = THREE.RepeatWrapping; return x; };
  const fires = FIRES.map(([x, z]) => new THREE.Vector3(x, GROUND + 1.9, z));
  // the stone: its picture laid on by where a point is, its carving worked out from the same, the fires' light on it, the dark with distance
  const stone = (map, scale, carved) => new THREE.ShaderMaterial({ uniforms: { map: { value: map }, scale: { value: scale }, uF: { value: fires } }, defines: carved ? { CARVED: 1 } : {},
    vertexShader: 'varying vec3 vP, vN, vCam; void main() { vP = position; vN = normal; vCam = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D map; uniform float scale; uniform vec3 uF[${FIRES.length}]; varying vec3 vP, vN, vCam;
      float line(float x, float w) { return smoothstep(w, 0.0, abs(fract(x) - 0.5)); }
      // how deep the stone is cut at a point of a face: block courses, flutes down the shaft, a belt of key pattern every so often
      float cut(vec2 p) { float row = floor(p.y / 2.4), h = line(p.y / 2.4 + 0.5, 0.03) + line(p.x / 3.2 + 0.5 * mod(row, 2.0) + 0.5, 0.022) * step(0.06, fract(p.y / 2.4));
        float belt = step(fract(p.y / 21.0), 0.085); vec2 k = fract(vec2(p.x, p.y) * 1.25) - 0.5;
        float key = step(abs(k.x), 0.34) * step(abs(k.y), 0.34) * (1.0 - step(abs(k.x), 0.2) * step(abs(k.y), 0.2) * step(-0.1, k.x)) ;
        float flute = (1.0 - belt) * smoothstep(0.18, 0.5, abs(fract(p.x * 0.85) - 0.5)) * 0.45 * step(8.0, p.y) * step(p.y, ${(H - 12).toFixed(1)});
        float cx = mod(p.x + 1300.0, 26.0) - 13.0, panel = (1.0 - belt) * step(6.0, p.y) * (smoothstep(0.09, 0.0, abs(abs(cx) - 2.5)) + smoothstep(0.09, 0.0, abs(abs(cx) - 2.15)) * 0.6);   // a sunk panel down each face
        float chev = (1.0 - belt) * step(abs(cx), 2.0) * step(fract(p.y / 21.0), 0.16) * line((p.y + abs(cx) * 1.2) * 0.9, 0.08) * 0.8;   // chevrons above each belt
        return min(1.0, h * 0.9 + belt * (0.25 + key * 0.75) + flute * step(abs(cx), 2.0) + panel + chev); }
      void main() { vec3 n = normalize(vN), V = vCam - vP; float far = length(V); V /= far; if (dot(n, V) < 0.0) n = -n;
        vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z;
        vec3 tx = texture2D(map, vP.zy * scale).rgb * w.x + texture2D(map, vP.xz * scale).rgb * w.y + texture2D(map, vP.xy * scale).rgb * w.z;
        float deep = 0.0;
        #ifdef CARVED
        if (abs(n.y) < 0.5) { vec3 T = normalize(vec3(-n.z, 0.0, n.x)); vec2 p = vec2(dot(vP, T), vP.y); float e = 0.02 + far * 0.0016, c0 = cut(p), cx = cut(p + vec2(e, 0.0)), cy = cut(p + vec2(0.0, e));
          float soft = 1.0 / (1.0 + far * 0.02); n = normalize(n + soft * 0.5 * ((cx - c0) / e * T * 0.25 + (cy - c0) / e * vec3(0.0, 0.25, 0.0))); deep = c0 * soft; }
        #endif
        vec3 lit = vec3(0.016, 0.022, 0.034) * (0.55 + 0.45 * n.y) + vec3(0.05, 0.065, 0.095) * max(dot(n, normalize(vec3(0.3, 0.9, 0.25))), 0.0) * (0.4 + 1.6 * smoothstep(0.0, 120.0, vP.y));
        for (int i = 0; i < ${FIRES.length}; i++) { vec3 L = uF[i] - vP; float d = length(L); lit += vec3(1.0, 0.5, 0.2) * max(dot(n, L / d), 0.0) * 9.0 / (1.0 + d * d * 0.2) * smoothstep(34.0, 6.0, d); }
        vec3 c = tx * lit * (1.0 - 0.45 * deep) * 2.2;
        c = mix(c, vec3(0.008, 0.014, 0.026), 1.0 - exp(-far * 0.0095));
        gl_FragColor = vec4(min(c, vec3(0.9)), 1.0);
        #include <colorspace_fragment>
      }` });
  const boxes = [], floor = [];
  const box = (w, h, d, x, y, z, ry = 0, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); boxes.push(g.translate(x, y + h / 2, z)); };
  // the pillars, in ranks: a stepped foot, the shaft, a stepped head spreading under the roof
  for (let i = -RANKS; i < RANKS; i++) for (let j = -RANKS; j < RANKS; j++) { const x = (i + 0.5) * GAP, z = (j + 0.5) * GAP;
    box(W + 3.4, 1.4, W + 3.4, x, GROUND, z); box(W + 2.2, 1.6, W + 2.2, x, GROUND + 1.4, z); box(W + 1, 1.4, W + 1, x, GROUND + 3, z);
    box(W, H - 16, W, x, GROUND + 4.4, z);
    box(W + 1.4, 2.4, W + 1.4, x, H - 11.6, z); box(W + 3.4, 3, W + 3.4, x, H - 9.2, z); box(W + 6.4, 3.4, W + 6.4, x, H - 6.2, z); box(W + 10, 2.8, W + 10, x, H - 2.8, z); }
  // the beams from head to head, and the roof
  const span = RANKS * 2 * GAP;
  for (let i = -RANKS; i < RANKS; i++) { box(span, 5, 4.4, 0, H - 5, (i + 0.5) * GAP); box(4.4, 5, span, (i + 0.5) * GAP, H - 5, 0); }
  boxes.push(new THREE.PlaneGeometry(span + 60, span + 60).rotateX(Math.PI / 2).translate(0, H, 0));
  // the great stair and its gate, west; fallen stone
  for (let i = 0; i < 16; i++) box(1.7, 0.55 * (i + 1), 15, -27.5 - 1.7 * i, GROUND, 0);
  box(9, 8.8, 19, -59, GROUND, 0); for (const s of [-1, 1]) { box(3.4, 26, 3.4, -57, GROUND + 8.8, s * 6.2); box(2.2, 2, 2.2, -57, GROUND + 34.8, s * 6.2); } box(4.2, 3.4, 17, -57, GROUND + 34.8 - 0.1 + 2, 0);
  boxes.push(new THREE.PlaneGeometry(9, 26).rotateY(Math.PI / 2).translate(-58.6, GROUND + 21.8, 0));
  for (let i = 0; i < 46; i++) { const a = Q() * 6.283, r = 11 + Q() * 60, x = Math.sin(a) * r, z = Math.cos(a) * r, s = 0.5 + Q() * Q() * 3.2; if ((Math.abs(x) < 7 && Math.abs(z) < 18) || (x < -24 && Math.abs(z) < 9)) continue; box(s * (1 + Q()), s * 0.7, s, x, GROUND - s * 0.15, z, Q() * 3, (Q() - 0.5) * 0.5); }
  for (const [x, z, ry] of [[31, 21, 0.4], [-20, -34, 1.9], [44, -8, 2.7]]) for (let k = 0; k < 4; k++) box(W, 5.2, W, x + Math.sin(ry) * k * 6.4, GROUND + 1.2, z + Math.cos(ry) * k * 6.4, ry + k * 0.12, Math.PI / 2 + (Q() - 0.5) * 0.2);   // a pillar that fell, in drums
  // a rift across the hall to the east, a narrow bridge over it and one that broke
  box(15, 0.9, 2.4, 52, GROUND - 0.5, 0); box(5, 0.9, 2.4, 47, GROUND - 0.5, 30); box(3.4, 0.9, 2.4, 57.4, GROUND - 0.7, 30, 0, 0.12);
  for (const z of [-1.4, 1.4]) for (let k = 0; k < 6; k++) box(0.5, 1.1, 0.5, 45.5 + k * 2.6, GROUND + 0.4, z);
  for (const [x, z] of FIRES) { box(1.5, 1.1, 1.5, x, GROUND, z); boxes.push(new THREE.CylinderGeometry(0.75, 0.45, 0.5, 10).translate(x, GROUND + 1.35, z)); }
  const clean = g => { const o = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(o.attributes)) if (!['position', 'normal'].includes(k)) o.deleteAttribute(k); return o; };
  still(new THREE.Mesh(mergeGeometries(boxes.map(clean)), stone(pic('board/wall.jpg'), 0.16, true)));
  floor.push(new THREE.PlaneGeometry(span + 60, span + 60).rotateX(-Math.PI / 2).translate(0, GROUND, 0));
  { const cv = document.createElement('canvas'); cv.width = 64; cv.height = 8; const x = cv.getContext('2d'), g = x.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, '#060504'); g.addColorStop(0.12, '#000'); g.addColorStop(0.5, '#3a1205'); g.addColorStop(0.88, '#000'); g.addColorStop(1, '#060504'); x.fillStyle = g; x.fillRect(0, 0, 64, 8);   // the rift: black, a red glow far down
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; still(new THREE.Mesh(new THREE.PlaneGeometry(13, span + 60).rotateX(-Math.PI / 2).translate(52, GROUND + 0.03, 0), new THREE.MeshBasicMaterial({ map: tx }))); }
  still(new THREE.Mesh(mergeGeometries(floor.map(clean)), stone(pic('dungeon/flag.jpg'), 0.21, false)));

  // the fires: embers in each bowl, a flame that leans and wavers slowly, its glow in the air; far fires down the ranks seen only as glows
  { const flames = [], glow = [], coal = [], dot = (x, y, z, r, k) => { for (const ry of [0, Math.PI / 2]) { const g = new THREE.PlaneGeometry(r, r).rotateY(ry).translate(x, y, z), col = new Float32Array(12); for (let i = 0; i < 4; i++) col.set([k, k * 0.6, k * 0.26], i * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); glow.push(g); } };
    for (const [x, z] of FIRES) { coal.push(new THREE.CircleGeometry(0.66, 10).rotateX(-Math.PI / 2).translate(x, GROUND + 1.57, z)); for (const ry of [0, Math.PI / 2]) flames.push(new THREE.PlaneGeometry(1, 1.9).rotateY(ry).translate(x, GROUND + 2.45, z)); dot(x, GROUND + 2.3, z, 6, 1); }
    for (let i = 0; i < 26; i++) { const a = Q() * 6.283, r = 60 + Q() * 80; dot(Math.sin(a) * r, GROUND + 2 + Q() * 3, Math.cos(a) * r, 5, 0.5); }
    still(new THREE.Mesh(mergeGeometries(coal), new THREE.MeshBasicMaterial({ color: 0xc8581a })));
    still(new THREE.Mesh(mergeGeometries(flames), new THREE.ShaderMaterial({ uniforms: { t }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vU; varying float vS; void main() { vU = uv; vS = position.x * 3.1 + position.z * 1.7; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float t; varying vec2 vU; varying float vS; void main() { float y = vU.y, sway = sin(t * 1.3 + vS + y * 3.0) * 0.07 * y, x = (vU.x - 0.5 - sway) * 2.0; float w = (1.0 - y) * (0.55 + 0.25 * y) + 0.06, body = smoothstep(w, w * 0.25, abs(x)) * smoothstep(0.0, 0.12, y) * smoothstep(1.0, 0.55, y + 0.12 * sin(t * 1.7 + vS));
          vec3 c = mix(vec3(0.95, 0.3, 0.05), vec3(1.0, 0.82, 0.4), smoothstep(0.75, 0.1, y) * smoothstep(w, 0.0, abs(x))); gl_FragColor = vec4(min(c * body, vec3(0.9)), body);
          #include <colorspace_fragment>
        }` }))).renderOrder = 5;
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.3, 'rgba(255,255,255,0.3)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64);
    still(new THREE.Mesh(mergeGeometries(glow), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), vertexColors: true, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }))).renderOrder = 5;
    // cold light falling from somewhere far above, between the ranks
    const rv = document.createElement('canvas'); rv.width = 64; rv.height = 128; const y = rv.getContext('2d'), g1 = y.createLinearGradient(0, 0, 64, 0); g1.addColorStop(0, 'rgba(255,255,255,0)'); g1.addColorStop(0.5, 'rgba(255,255,255,1)'); g1.addColorStop(1, 'rgba(255,255,255,0)'); y.fillStyle = g1; y.fillRect(0, 0, 64, 128);
    y.globalCompositeOperation = 'destination-in'; const g2 = y.createLinearGradient(0, 0, 0, 128); g2.addColorStop(0, 'rgba(0,0,0,0.2)'); g2.addColorStop(0.3, 'rgba(0,0,0,1)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); y.fillStyle = g2; y.fillRect(0, 0, 64, 128);
    const rays = []; for (const [rx, rz, w] of [[26, -26, 9], [-26, 52, 11], [52, 26, 10], [-52, -52, 12], [0, -78, 10]]) for (const ry of [0.3, 1.5]) rays.push(new THREE.PlaneGeometry(w, 120).rotateY(ry).rotateZ(0.2).translate(rx + 10, GROUND + 60, rz));
    still(new THREE.Mesh(mergeGeometries(rays), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(rv), color: 0x9fb8dc, transparent: true, opacity: 0.045, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }))).renderOrder = 6; }

  return { group, ready: Promise.resolve(), fires, haze: 0x020306, light: 0.5, deep: true, quality() {}, tick(now) { t.value = now; } };
}
