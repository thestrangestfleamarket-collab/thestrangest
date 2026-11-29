// WAR TABLE: the map as real ground: a mesh with height (water lies low, rock stands up, the land rolls a little), photographed grass, soil and rock laid over it by what each cell is, a sheet of water, all lit by the sun and darkened where you have not been
import * as THREE from 'three';
import { CELL } from './engine.js';

const LAND = { CLEAR: 0, ROAD: 1, WATER: 2, ROCK: 3, WALL: 4, TIBERIUM: 5, BEACH: 6 };
const STEP = CELL / 2;                       // one vertex every half cell
const WATER = -5, ROCK = 15;                 // heights in map pixels

function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return (hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u) * (1 - v) + (hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u) * v;
}

/** Adds the shroud and nothing else to a lit material: uniforms.shroud is a picture, a texel a cell. */
export function shrouded(material, shared) {
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared, material.userData.uniforms || {});
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMapPos;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMapPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMapPos;\nuniform sampler2D shroud; uniform vec2 uShroudSize; uniform mat4 uToMap;\n' + (material.userData.head || ''))
      .replace('#include <map_fragment>', material.userData.map || '#include <map_fragment>')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n{ vec3 mp = (uToMap * vec4(vMapPos, 1.0)).xyz; float seen = texture2D(shroud, (mp.xz / ${CELL}.0 + 1.0) / uShroudSize).r; gl_FragColor.rgb *= smoothstep(0.15, 0.6, seen); }`);
  };
  return material;
}

export class Land {
  /** land: {w, h, cells} from the engine; tex(name) loads a picture; shared: the shroud's uniforms */
  constructor(land, tex, shared, clip, theater = 2) {
    this.w = land.w; this.h = land.h; this.cells = land.cells;
    this.group = new THREE.Group();
    const nx = this.nx = this.w * 2 + 1, ny = this.ny = this.h * 2 + 1;
    const H = this.heights = new Float32Array(nx * ny), W = new Float32Array(nx * ny * 3);
    const at = (cx, cy) => this.cells[Math.max(0, Math.min(this.h - 1, cy)) * this.w + Math.max(0, Math.min(this.w - 1, cx))];
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        // a vertex takes the mean of the cells that touch it, so shores and cliffs slope instead of stepping
        let h = 0, g = 0, d = 0, r = 0, n = 0;
        for (let b = -1; b <= 0; b++) for (let a = -1; a <= 0; a++) {
          const k = at(Math.floor((i + a) / 2 + 0.25 * (a + 1)), Math.floor((j + b) / 2 + 0.25 * (b + 1)));
          n++;
          if (k === LAND.WATER) { h += WATER; d += 1; }
          else if (k === LAND.ROCK) { h += ROCK; r += 1; }
          else if (k === LAND.ROAD) { d += 1; }
          else if (k === LAND.BEACH) { h += -1.5; d += 0.8; g += 0.2; }
          else { g += 1; }
        }
        const x = i * STEP, y = j * STEP, rock = r / n;
        h = h / n + (noise(x / 70, y / 70) - 0.5) * 5 * (g / n) + rock * (noise(x / 14, y / 14) * 9 + noise(x / 5, y / 5) * 3);
        H[j * nx + i] = h;
        W[(j * nx + i) * 3] = g / n; W[(j * nx + i) * 3 + 1] = d / n; W[(j * nx + i) * 3 + 2] = rock;
      }
    }
    const pos = new Float32Array(nx * ny * 3), uv = new Float32Array(nx * ny * 2), idx = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i; pos[k * 3] = i * STEP; pos[k * 3 + 1] = H[k]; pos[k * 3 + 2] = j * STEP; uv[k * 2] = i * STEP / 80; uv[k * 2 + 1] = j * STEP / 80;
      if (i < nx - 1 && j < ny - 1) idx.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.BufferAttribute(W, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ map: tex('grass'), roughness: 0.95, metalness: 0, vertexColors: true, clippingPlanes: clip });
    // the one photographed grass is turned to the map's climate: desert (0), temperate, winter (3)
    const tint = theater === 0 ? [1.25, 1.05, 0.72] : theater === 3 ? [1.55, 1.7, 1.9] : [0.62, 0.92, 0.45];
    mat.userData.uniforms = { tDirt: { value: tex('soil') }, tRock: { value: tex('rock') }, tGrass2: { value: tex('grass2') }, uGrass: { value: new THREE.Vector3(...tint) } };
    mat.userData.head = 'uniform sampler2D tDirt, tRock, tGrass2; uniform vec3 uGrass;\nfloat patchy(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453), b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5453), c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5453), d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5453); return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }';
    // the vertex colour is not a colour here but how much grass, soil and rock there is at the vertex
    mat.userData.map = 'vec3 gw = vColor.rgb / max(vColor.r + vColor.g + vColor.b, 0.001);\n float pt = smoothstep(0.35, 0.65, patchy(vMapUv * 1.7) * 0.6 + patchy(vMapUv * 5.3) * 0.4);\n vec3 turf = mix(texture2D(map, vMapUv).rgb, texture2D(tGrass2, vMapUv * 1.4).rgb * vec3(1.9, 1.7, 1.3), pt * 0.55) * uGrass * (0.82 + 0.3 * patchy(vMapUv * 0.6));\n diffuseColor.rgb = min(turf, vec3(1.0)) * gw.r + texture2D(tDirt, vMapUv * 1.3).rgb * gw.g + texture2D(tRock, vMapUv * 0.8).rgb * gw.b;';
    shrouded(mat, shared);
    mat.onBeforeCompile = ((inner) => (sh) => { inner(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', ''); })(mat.onBeforeCompile);
    this.mesh = new THREE.Mesh(geo, mat); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.group.add(this.mesh);

    if (this.cells.includes(LAND.WATER)) {
      const wsrc = new THREE.MeshStandardMaterial({ color: 0x2f5f78, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.82, clippingPlanes: clip });
      wsrc.userData.head = 'uniform float uTime;';
      // small waves: the surface's own colour and tilt move with time
      wsrc.userData.map = '{ vec3 mp0 = vMapPos * 60.0; float wv = sin(mp0.x * 1.3 + uTime * 1.6) * sin(mp0.z * 1.7 - uTime * 1.2) + 0.5 * sin(mp0.x * 3.1 - mp0.z * 2.3 + uTime * 2.4); diffuseColor.rgb *= 0.9 + 0.12 * wv; }';
      const wm = shrouded(wsrc, shared);
      this.water = new THREE.Mesh(new THREE.PlaneGeometry(this.w * CELL, this.h * CELL).rotateX(-Math.PI / 2).translate(this.w * CELL / 2, WATER * 0.45, this.h * CELL / 2), wm);
      this.water.receiveShadow = true; this.water.frustumCulled = false; this.water.renderOrder = 1;
      this.group.add(this.water);
    }
  }

  /** How high the ground is at a map position, in map pixels. Things on water ride its surface. */
  height(x, y) {
    const fx = Math.max(0, Math.min(this.nx - 1.001, x / STEP)), fy = Math.max(0, Math.min(this.ny - 1.001, y / STEP));
    const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, H = this.heights, k = j * this.nx + i;
    const h = (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + this.nx] * (1 - u) + H[k + this.nx + 1] * u) * v;
    return Math.max(h, WATER * 0.45);
  }

  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); if (this.water) { this.water.geometry.dispose(); this.water.material.dispose(); } }
}
