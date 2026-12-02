// YOKOCHO's light: every lamp, sign and window is summed once into a 3D grid over the alley (how much light reaches each point, and from where), and every surface reads it; no lamp is worked out while you walk
import * as THREE from 'three';

export const U = {
  uVol: { value: null }, uVolD: { value: null }, uVolMin: { value: new THREE.Vector3() }, uVolInv: { value: new THREE.Vector3(1, 1, 1) },
  uFogC: { value: new THREE.Color(0.028, 0.034, 0.042) }, uFogD: { value: 0.03 }, uSky: { value: new THREE.Color(0.02, 0.026, 0.034) }, uScat: { value: 0.07 },
  uTime: { value: 0 }, uWet: { value: 1 }, uCol: { value: null }, uNrm: { value: null }, uNoise: { value: null }, uAtlas: { value: null }, uGlow: { value: 0.5 }, uLit: { value: 0.32 }, uEmit: { value: 0.75 },
};

// lights: [{x,y,z, c:[r,g,b], r: reach in metres}]; box: {min:[x,y,z], max:[x,y,z]}; cell in metres
export function bake(lights, box, cell = 0.25) {
  const nx = Math.ceil((box.max[0] - box.min[0]) / cell), ny = Math.ceil((box.max[1] - box.min[1]) / cell), nz = Math.ceil((box.max[2] - box.min[2]) / cell), n = nx * ny * nz;
  const E = new Float32Array(n * 3), D = new Float32Array(n * 4);
  for (const L of lights) {
    const R = L.r, R2 = R * R, lx = (L.x - box.min[0]) / cell - 0.5, ly = (L.y - box.min[1]) / cell - 0.5, lz = (L.z - box.min[2]) / cell - 0.5, rc = R / cell;
    const x0 = Math.max(0, Math.floor(lx - rc)), x1 = Math.min(nx - 1, Math.ceil(lx + rc)), y0 = Math.max(0, Math.floor(ly - rc)), y1 = Math.min(ny - 1, Math.ceil(ly + rc)), z0 = Math.max(0, Math.floor(lz - rc)), z1 = Math.min(nz - 1, Math.ceil(lz + rc));
    const lum = 0.3 * L.c[0] + 0.6 * L.c[1] + 0.1 * L.c[2];
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) { const dy = (ly - y) * cell, dz = (lz - z) * cell, s = dy * dy + dz * dz; if (s >= R2) continue; let i = (z * ny + y) * nx + x0;
      for (let x = x0; x <= x1; x++, i++) { const dx = (lx - x) * cell, d2 = dx * dx + s; if (d2 >= R2) continue; const w = 1 - d2 / R2, a = w * w / (d2 + 0.06), k = a * lum / Math.sqrt(d2 + 1e-4);
        E[i * 3] += L.c[0] * a; E[i * 3 + 1] += L.c[1] * a; E[i * 3 + 2] += L.c[2] * a; D[i * 4] += dx * k; D[i * 4 + 1] += dy * k; D[i * 4 + 2] += dz * k; D[i * 4 + 3] += a * lum; } }
  }
  const col = new Uint16Array(n * 4), dir = new Uint8Array(n * 4), h = THREE.DataUtils.toHalfFloat, one = h(1);
  for (let i = 0; i < n; i++) {
    col[i * 4] = h(Math.min(E[i * 3], 60)); col[i * 4 + 1] = h(Math.min(E[i * 3 + 1], 60)); col[i * 4 + 2] = h(Math.min(E[i * 3 + 2], 60)); col[i * 4 + 3] = one;
    const s = D[i * 4 + 3] + 1e-6; dir[i * 4] = 127.5 + 127.5 * D[i * 4] / s; dir[i * 4 + 1] = 127.5 + 127.5 * D[i * 4 + 1] / s; dir[i * 4 + 2] = 127.5 + 127.5 * D[i * 4 + 2] / s;
    const yy = (Math.floor(i / nx) % ny) * cell + box.min[1]; dir[i * 4 + 3] = 255 * Math.min(1, 0.22 + 0.78 * Math.min(1, yy / 7) ** 1.5);   // how much of the sky a point down in the alley sees
  }
  const mk = (d, type) => { const t = new THREE.Data3DTexture(d, nx, ny, nz); t.format = THREE.RGBAFormat; t.type = type; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
  U.uVol.value = mk(col, THREE.HalfFloatType); U.uVolD.value = mk(dir, THREE.UnsignedByteType); U.uVolMin.value.fromArray(box.min); U.uVolInv.value.set(1 / (nx * cell), 1 / (ny * cell), 1 / (nz * cell));
  return { nx, ny, nz };
}

export function noiseTex(size = 256) {   // one tiling noise picture, read wherever the page wants noise
  const r = (() => { let s = 9; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();
  const d = new Uint8Array(size * size * 4), layer = (ch, oct) => { const f = new Float32Array(size * size); let amp = 1, tot = 0;
    for (let o = 0; o < oct; o++) { const g = 4 << o, v = new Float32Array(g * g).map(r); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const fx = x / size * g, fy = y / size * g, ix = Math.floor(fx), iy = Math.floor(fy); let tx = fx - ix, ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty); const a = v[iy * g + ix], b = v[iy * g + (ix + 1) % g], c = v[(iy + 1) % g * g + ix], e = v[(iy + 1) % g * g + (ix + 1) % g]; f[y * size + x] += amp * (a + (b - a) * tx + (c - a) * ty + (a - b - c + e) * tx * ty); } tot += amp; amp *= 0.5; }
    for (let i = 0; i < size * size; i++) d[i * 4 + ch] = 255 * f[i] / tot; };
  layer(0, 5); layer(1, 5); layer(2, 3); layer(3, 6);
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; U.uNoise.value = t; return t;
}

const LIGHT = /* glsl */`
uniform sampler3D uVol, uVolD; uniform vec3 uVolMin, uVolInv, uFogC, uSky; uniform float uFogD, uScat, uTime, uWet, uLit;
void volLight(vec3 p, vec3 n, out vec3 diff, out vec3 ld, out vec3 lc) {
  vec3 q = (p - uVolMin) * uVolInv; vec4 c = texture(uVol, q) * uLit, d = texture(uVolD, q);
  vec3 v = d.xyz * 2. - 1.; float k = min(length(v), 1.); ld = v / max(k, 1e-3);
  diff = c.rgb * mix(.3, max(dot(n, ld) * .9 + .1, 0.), k) + uSky * d.a * (.6 + .4 * n.y); lc = c.rgb * k;
}
vec3 fogged(vec3 col, vec3 p) {
  vec3 v = p - cameraPosition; float d = length(v), f = 1. - exp(-uFogD * d);
  vec3 air = uFogC + min(texture(uVol, (p - v * min(.45, 5. / max(d, .01)) - uVolMin) * uVolInv).rgb * uLit, vec3(1.5)) * uScat;
  return mix(col, air, f);
}`;
const VERT = /* glsl */`
attribute float aLayer; attribute vec3 aTint; varying vec3 vW, vN, vT; varying vec2 vUv; varying float vL;
void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vUv = uv; vL = aLayer; vT = aTint; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = /* glsl */`
uniform sampler2DArray uCol, uNrm; uniform sampler2D uNoise; varying vec3 vW, vN, vT; varying vec2 vUv; varying float vL;
${LIGHT}
#ifdef GROUND
uniform sampler2D tRefl; uniform mat4 uReflM; uniform float uReflOn;
float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 ring(vec2 p, float t) { vec2 g = floor(p), f = fract(p); float a = h1(g), b = h1(g + 7.3); vec2 o = vec2(.3 + .4 * a, .3 + .4 * b); float ph = fract(t + a * 5. + b), d = length(f - o), r = ph * .28;
  return normalize(f - o + 1e-4) * sin((d - r) * 60.) * smoothstep(.05, 0., abs(d - r)) * (1. - ph); }
#endif
vec3 bump(vec3 N, vec2 m) {
  vec3 q0 = dFdx(vW), q1 = dFdy(vW); vec2 s0 = dFdx(vUv), s1 = dFdy(vUv); vec3 a = cross(q1, N), b = cross(N, q0), T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y;
  float det = max(dot(T, T), dot(B, B)), sc = det == 0. ? 0. : inversesqrt(det); return normalize(T * (m.x * sc) + B * (m.y * sc) + N * sqrt(max(1. - dot(m, m), 0.)));
}
void main() {
  vec3 uvw = vec3(vUv, floor(vL + .5)); vec4 c = texture(uCol, uvw), nr = texture(uNrm, uvw);
  vec3 N = normalize(vN), n = bump(N, (nr.xy * 2. - 1.) * vec2(1.1, -1.1)), alb = c.rgb * vT, V = normalize(cameraPosition - vW); float rough = nr.b;
  float drip = texture(uNoise, vec2(vW.x + vW.z, vW.y * .08) * .35).a;   // rain running down the walls
  float wet = uWet * mix(.55 + .45 * smoothstep(.35, .7, drip), 1., abs(N.y)); rough = mix(rough, rough * mix(.42, .3, abs(N.y)) + .03, wet); alb *= mix(1., .55, wet);
#ifdef GROUND
  float pm = texture(uNoise, vW.xz * .043).r * .62 + texture(uNoise, vW.zx * .19 + .37).g * .38;
  float pud = smoothstep(.45, .52, pm - (dot(c.rgb, vec3(.33)) - .25) * .22);
  vec2 rp = (ring(vW.xz * 3.1, uTime * 1.3) + ring(vW.zx * 4.7 + 3.3, uTime * 1.7 + .5)) * .12;
  n = normalize(mix(n, vec3(rp.x, 1., rp.y), pud)); rough = mix(rough, .03, pud); alb *= mix(1., .45, pud);
#endif
  vec3 diff, ld, lc; volLight(vW + N * .14, n, diff, ld, lc);
  float a2 = max(rough * rough, .03), sp = min(2. / (a2 * a2) - 2., 600.), ndl = max(dot(n, ld), 0.), ndv = max(dot(n, V), 0.);
  float fr = .04 + .96 * pow(1. - ndv, 5.) * (1. - rough);
  vec3 col = alb * diff + lc * ndl * (sp + 2.) * .125 * pow(max(dot(n, normalize(ld + V)), 0.), sp) * (.04 + .3 * wet * (1. - rough));
#ifdef GROUND
  if (uReflOn > .5) {
    vec4 q = uReflM * vec4(vW, 1.); vec2 ruv = q.xy / q.w + n.xz * (.02 + .5 * rough) / max(q.w * .25, 1.);
    float lod = rough * 4., sm = (.012 + rough * .34) / max(q.w * .1, 1.);
    vec3 R = textureLod(tRefl, ruv + vec2(0., sm * .3), lod).rgb * .33 + textureLod(tRefl, ruv - vec2(0., sm * .3), lod).rgb * .33 + textureLod(tRefl, ruv + vec2(0., sm), lod).rgb * .17 + textureLod(tRefl, ruv - vec2(0., sm), lod).rgb * .17;
    float g = 1. - rough; col += min(R, vec3(6.)) * (.06 + .94 * pow(1. - ndv, 4.)) * mix(g * g * 1.8, 1., pud);
  } else col += fr * (uFogC * 2. + lc * .3);
#else
  col += fr * wet * (uSky * 1.5 + texture(uVol, (vW + reflect(-V, n) * 1.2 - uVolMin) * uVolInv).rgb * uLit * .12);
#endif
  gl_FragColor = vec4(fogged(col, vW), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const share = (extra) => Object.assign({ uVol: U.uVol, uVolD: U.uVolD, uVolMin: U.uVolMin, uVolInv: U.uVolInv, uFogC: U.uFogC, uFogD: U.uFogD, uSky: U.uSky, uScat: U.uScat, uTime: U.uTime, uWet: U.uWet, uLit: U.uLit, uEmit: U.uEmit }, extra);

export const worldMat = () => new THREE.ShaderMaterial({ uniforms: share({ uCol: U.uCol, uNrm: U.uNrm, uNoise: U.uNoise }), vertexShader: VERT, fragmentShader: FRAG });
export const groundMat = (tex, M) => new THREE.ShaderMaterial({ uniforms: share({ uCol: U.uCol, uNrm: U.uNrm, uNoise: U.uNoise, tRefl: { value: tex }, uReflM: { value: M }, uReflOn: { value: 1 } }), vertexShader: VERT, fragmentShader: FRAG, defines: { GROUND: 1 } });

// what is drawn from the atlas: a sign's lit face (aEmit above 0) or a cloth or notice lit by the alley (aEmit 0)
export const atlasMat = () => new THREE.ShaderMaterial({ uniforms: share({ uAtlas: U.uAtlas }), side: THREE.DoubleSide,
  vertexShader: /* glsl */`attribute float aEmit; attribute vec3 aTint; varying vec3 vW, vN, vT; varying vec2 vUv; varying float vE;
void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vUv = uv; vE = aEmit; vT = aTint; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */`uniform sampler2D uAtlas; uniform float uEmit; varying vec3 vW, vN, vT; varying vec2 vUv; varying float vE;
${LIGHT}
void main() { vec4 c = texture2D(uAtlas, vUv); if (c.a < .5) discard; vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.), diff, ld, lc; volLight(vW + n * .14, n, diff, ld, lc);
  vec3 col = c.rgb * vT * (vE * uEmit + diff * (vE > 0. ? .25 : .8));
  gl_FragColor = vec4(fogged(col, vW), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });

// props: scanned models, their own pictures as layers of one array
export const propMat = (tex) => new THREE.ShaderMaterial({ uniforms: share({ uProp: { value: tex } }),
  vertexShader: VERT, fragmentShader: /* glsl */`uniform sampler2DArray uProp; varying vec3 vW, vN, vT; varying vec2 vUv; varying float vL;
${LIGHT}
void main() { vec4 c = texture(uProp, vec3(vUv, floor(vL + .5))); if (c.a < .4) discard; vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.), diff, ld, lc; volLight(vW + n * .1, n, diff, ld, lc);
  vec3 V = normalize(cameraPosition - vW); vec3 col = c.rgb * vT * .6 * diff + lc * pow(max(dot(n, normalize(ld + V)), 0.), 40.) * max(dot(n, ld), 0.) * .25;
  gl_FragColor = vec4(fogged(col, vW), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`, side: THREE.DoubleSide });

// the glow round a lamp: a card that faces you, larger the farther it is through the wet air
export const glowMat = () => new THREE.ShaderMaterial({ uniforms: { uFogD: U.uFogD, uGlow: U.uGlow }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */`attribute vec3 aC; attribute vec4 aG; uniform float uFogD; varying vec2 vQ; varying vec3 vC;
void main() { vec4 mv = viewMatrix * vec4(aC, 1.); float d = -mv.z, s = aG.z * (1. + d * .05); mv.xy += aG.xy * s; mv.z += min(.3, d * .2); vQ = aG.xy; vC = color * aG.w * exp(-uFogD * d * .6) / (1. + d * .03) * smoothstep(.6, 3.5, d); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: /* glsl */`uniform float uGlow; varying vec2 vQ; varying vec3 vC;
void main() { float r = dot(vQ, vQ); if (r > 1.) discard; float f = (1. - r); gl_FragColor = vec4(vC * uGlow * (f * f * f * .55 + exp(-r * 14.) * .45), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`, vertexColors: true });

export const skyMat = () => new THREE.ShaderMaterial({ uniforms: { uFogC: U.uFogC, uNoise: U.uNoise }, side: THREE.BackSide, depthWrite: false,
  vertexShader: `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); gl_Position = p.xyww; }`,
  fragmentShader: /* glsl */`uniform vec3 uFogC; uniform sampler2D uNoise; varying vec3 vD;
void main() { vec3 d = normalize(vD); float c = texture2D(uNoise, d.xz / (abs(d.y) + .35) * .12).r; vec3 col = uFogC * (1. + 1.6 * smoothstep(-.1, .9, d.y) * (.6 + .8 * c)) + vec3(.03, .018, .008) * pow(1. - abs(d.y), 6.);
  gl_FragColor = vec4(col, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });

// rain: streaks in a box that follows you, lit by the alley's light as they fall through it
export function rain(count = 2600) {
  const p = new Float32Array(count * 4 * 4), idx = new Uint32Array(count * 6); let s = 5; const r = () => { s = s * 1664525 + 1013904223 >>> 0; return s / 4294967296; };
  for (let i = 0; i < count; i++) { const x = r(), y = r(), z = r(), w = r(); for (let k = 0; k < 4; k++) p.set([x, y, z, k + w * 0.9], (i * 4 + k) * 4); idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6); }
  const g = new THREE.BufferGeometry(); g.setAttribute('aP', new THREE.BufferAttribute(p, 4)); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 12), 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  const m = new THREE.ShaderMaterial({ uniforms: share({ uHead: { value: new THREE.Vector3() } }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */`attribute vec4 aP; uniform sampler3D uVol; uniform vec3 uVolMin, uVolInv, uHead, uSky; uniform float uTime; varying vec3 vC;
void main() { float k = floor(aP.w), sd = fract(aP.w) / .9; vec3 B = vec3(14., 9., 14.), c = aP.xyz * B; c.y -= uTime * (7.5 + sd * 3.); c.x += c.y * .06;
  c = mod(c - uHead + B * .5, B) - B * .5 + uHead; c.y += 2.5; vec3 dn = normalize(vec3(.06, -1., 0.)); float len = .22 + sd * .2;
  vec3 top = c - dn * len * step(1.5, k), side = normalize(cross(dn, cameraPosition - c)) * (mod(k, 2.) - .5) * .003 * (1. + distance(c, cameraPosition) * .08);
  vec3 w = top + side; vC = (min(texture(uVol, (c - uVolMin) * uVolInv).rgb, vec3(8.)) * .012 + uSky * .25) * (.5 + sd) * smoothstep(0., .4, c.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: /* glsl */`varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh;
}
