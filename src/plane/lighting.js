// Cabin lighting from real fixtures only: ceiling wash strips, sidewall strips, reading/lavatory/galley spots,
// cockpit dome + panel glow, and moonlight entering through the windows. No global ambient.
// Implemented as an analytic light model injected into the interior materials (cheap enough for a Quest 3).
import { THREE } from './util.js';
import { state, updaters, on, heightBoxes } from './sys.js';

const NS = 8;
export const LU = {
  uLean: { value: 0 }, uSpotN: { value: NS },
  uWash: { value: new THREE.Color(0) }, uSide: { value: new THREE.Color(0) }, uBounce: { value: new THREE.Color(0) },
  uMoonIn: { value: new THREE.Color(0.010, 0.014, 0.026) }, uMoonSide: { value: new THREE.Vector2(1, 0.35) },
  uDome: { value: new THREE.Color(0) }, uPanel: { value: new THREE.Color(0) },
  uHM: { value: null },
  uSpotP: { value: Array.from({ length: NS }, () => new THREE.Vector4(0, -99, 0, 2)) }, uSpotC: { value: Array.from({ length: NS }, () => new THREE.Vector4()) },
};
const DECL = /* glsl */`
uniform sampler2D uHM;
uniform vec3 uWash, uSide, uBounce, uMoonIn, uDome, uPanel; uniform vec2 uMoonSide; uniform vec4 uSpotP[${NS}]; uniform vec4 uSpotC[${NS}]; uniform float uLean, uSpotN;
varying vec3 vCabPos;
float cSeg(vec2 a, vec2 b, vec2 mn, vec2 mx){ vec2 d = b - a; d += step(abs(d), vec2(1e-4)) * 2e-4; vec2 t0 = (mn - a)/d, t1 = (mx - a)/d; vec2 lo = min(t0,t1), hi = max(t0,t1);
  float tn = max(max(lo.x, lo.y), 0.04), tf = min(min(hi.x, hi.y), 0.96); return tn < tf ? 0.0 : 1.0; }
vec3 cLine(vec3 p, vec3 n, vec2 L, vec3 col){ vec2 d = L - p.yz; float r = length(d); return col * max(dot(n.yz, d / r), 0.0) / max(r, 0.35); }
float cSpec(vec3 p, vec3 n, vec3 v, vec2 L, float sh){ vec2 d = L - p.yz; float r = length(d); vec3 l = vec3(0.0, d / r); l.x = clamp(v.x, -0.7, 0.7); l = normalize(l); return pow(max(dot(n, normalize(l + v)), 0.0), sh) * step(0.0, dot(n, l)) / max(r, 0.5); }
vec3 cabSpec; vec3 cabV; float cabSh;
float hAt(vec2 xz, float up){ vec4 t = texture2D(uHM, vec2(xz.x / 64.0, (xz.y + 3.4) / 6.8)); return up > 0.5 ? 2.73 + t.g * 2.55 : t.r * 2.55; }
float hOcc(vec3 p, float up, float fl){ if (uLean > 1.5) return 0.9; float own = hAt(p.xz, up), o = 0.0, y = max(p.y, own) + 0.02;
  o += clamp((hAt(p.xz + vec2(0.24, 0.0), up) - y) * 2.2, 0.0, 1.0); o += clamp((hAt(p.xz - vec2(0.24, 0.0), up) - y) * 2.2, 0.0, 1.0);
  o += clamp((hAt(p.xz + vec2(0.0, 0.24), up) - y) * 2.2, 0.0, 1.0); o += clamp((hAt(p.xz - vec2(0.0, 0.24), up) - y) * 2.2, 0.0, 1.0);
  return 1.0 - 0.21 * o * smoothstep(1.3, 0.2, p.y - fl); }
float hShade(vec3 p, vec3 L, float up){ if (uLean > 0.5) return 1.0; float own = hAt(p.xz, up), s = 1.0; vec3 d = L - p;
  for (int i = 0; i < 3; i++) { float t = 0.12 + 0.2 * float(i); vec3 q = p + d * t; s *= 1.0 - smoothstep(0.0, 0.12, hAt(q.xz, up) - max(q.y, own + 0.04)); } return s; }
vec3 cabinE(vec3 p, vec3 n){
  vec3 E = vec3(0.0); vec2 q = p.yz; cabSpec = vec3(0.0);
  if (p.y < 2.5) {
    for (int i = 0; i < 2; i++) { float s = i == 0 ? 1.0 : -1.0;
      vec2 Lw = vec2(2.2, s*1.97), Ls = vec2(1.62, s*2.86), Lm = vec2(1.05, s*3.02);
      float vb = cSeg(q, Lw, vec2(1.66, 2.16), vec2(2.29, 3.3)) * cSeg(q, Lw, vec2(1.66, -3.3), vec2(2.29, -2.16)) * cSeg(q, Lw, vec2(1.80, -1.0), vec2(2.34, 1.0));
      vb *= hShade(p, vec3(p.x, Lw), 0.0);
      E += cLine(p, n, Lw, uWash) * vb;
      cabSpec += uWash * cSpec(p, n, cabV, Lw, cabSh) * vb;
      E += cLine(p, n, Ls, uSide) * cSeg(q, Ls, vec2(1.80, -1.0), vec2(2.34, 1.0));
      E += cLine(p, n, Lm, uMoonIn * (i == 0 ? uMoonSide.x : uMoonSide.y)) * 2.2;
    }
    E += uBounce * (0.62 + 0.38*n.y) * (0.45 + 0.55*smoothstep(0.0, 0.9, p.y));
    E *= hOcc(p, 0.0, 0.0);
  } else if (p.x > 6.54) {
    for (int i = 0; i < 2; i++) { float s = i == 0 ? 1.0 : -1.0;
      E += cLine(p, n, vec2(4.52, s*1.38), uWash*0.8 + uSide*0.6) * hShade(p, vec3(p.x, 4.52, s*1.38), 1.0);
      E += cLine(p, n, vec2(3.6, s*2.0), uMoonIn * (i == 0 ? uMoonSide.x : uMoonSide.y)) * 2.2; }
    E += uBounce * (0.62 + 0.38*n.y) * (0.45 + 0.55*smoothstep(2.73, 3.6, p.y));
    E *= hOcc(p, 1.0, 2.73);
  } else {
    vec3 d = vec3(4.5, 4.42, 0.0) - p; float r2 = dot(d,d); E += uDome * max(dot(n, d*inversesqrt(r2)), 0.0) / max(r2, 0.1) + uDome*0.05;
    d = vec3(3.5, 3.45, 0.0) - p; r2 = dot(d,d); E += uPanel * (0.4 + 0.6*max(dot(n, d*inversesqrt(r2)), 0.0)) / max(r2, 0.3);
    E += uMoonIn * (2.5 + 5.0*max(dot(n, normalize(vec3(-0.6, 0.6, 0.5))), 0.0));
  }
  for (int i = 0; i < ${NS}; i++) { if (float(i) >= uSpotN) break; vec3 d = uSpotP[i].xyz - p; float r2 = dot(d,d); vec3 l = d*inversesqrt(r2);
    float sc = smoothstep(uSpotP[i].w, uSpotP[i].w + 0.1, l.y) * max(dot(n,l), 0.0);
    if (sc > 0.001) E += uSpotC[i].rgb * sc / max(r2, 0.08) * hShade(p, uSpotP[i].xyz, p.y > 2.5 ? 1.0 : 0.0); }
  return E;
}`;
const interior = [];
export function patch(mat) {
  mat.userData.envBase = mat.envMapIntensity ?? 1; interior.push(mat);
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, LU);
    sh.vertexShader = 'varying vec3 vCabPos;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 cwp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        cwp = instanceMatrix * cwp;
      #endif
      vCabPos = (modelMatrix * cwp).xyz;`);
    const wm = mat.userData.world; sh.uniforms.uWS = { value: wm ? wm.s : 1 }; sh.uniforms.uRB = { value: wm ? (wm.rb || 0) : 0 };
    if (wm) { // texture by position in the aircraft (metres), so every surface carries the scan at true scale whatever its UVs
      const C = THREE.ShaderChunk, sub = (name, v) => { sh.fragmentShader = sh.fragmentShader.replace('#include <' + name + '>', C[name].replace(new RegExp(v, 'g'), 'wuv')); };
      sub('normal_fragment_begin', 'vNormalMapUv'); sub('normal_fragment_maps', 'vNormalMapUv'); sub('roughnessmap_fragment', 'vRoughnessMapUv'); sh.fragmentShader = sh.fragmentShader.replace('#include <metalnessmap_fragment>', 'roughnessFactor = clamp(roughnessFactor + uRB, 0.03, 1.0);\n#include <metalnessmap_fragment>'); if (wm.map) sub('map_fragment', 'vMapUv');
    }
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', DECL + '\nuniform float uWS, uRB;\nvoid main() {\n  vec3 wan = abs(inverseTransformDirection(normalize(vNormal), viewMatrix)); vec2 wuv = (wan.y > wan.x && wan.y > wan.z ? vCabPos.xz : (wan.x > wan.z ? vCabPos.zy : vCabPos.xy)) * uWS;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      cabV = normalize(cameraPosition - vCabPos); cabSh = mix(90.0, 6.0, material.roughness);
      reflectedLight.directDiffuse += cabinE(vCabPos, inverseTransformDirection(normal, viewMatrix)) * BRDF_Lambert(material.diffuseColor);
      reflectedLight.directSpecular += cabSpec * mix(vec3(0.04), material.diffuseColor, metalnessFactor) * (1.0 - material.roughness) * (cabSh + 2.0) * 0.06;`);
  };
  mat.customProgramCacheKey = () => 'cabin-lit' + (mat.userData.world ? (mat.userData.world.map ? '-wm' : '-w') : '');
  return mat;
}

// spot-type fixtures (reading lights, lavatory, galley, stair lights). Nearest 8 lit ones are shaded.
export const spots = [];
export function addSpot(pos, color, cut = 0.9, onFlag = true) { const s = { pos, color, cut, on: onFlag }; spots.push(s); return s; }

export function buildHeightMap() {
  const W = 1024, H = 128, d = new Uint8Array(W * H * 4);
  for (const b of heightBoxes) {
    const i0 = Math.max(0, Math.round(b.x0 / 64 * W)), i1 = Math.min(W - 1, Math.round(b.x1 / 64 * W) - 1), j0 = Math.max(0, Math.round((b.z0 + 3.4) / 6.8 * H)), j1 = Math.min(H - 1, Math.round((b.z1 + 3.4) / 6.8 * H) - 1);
    const v = Math.min(255, Math.round((b.top - (b.deck ? 2.73 : 0)) / 2.55 * 255)), ch = b.deck ? 1 : 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = (j * W + i) * 4 + ch; if (d[k] < v) d[k] = v; }
  }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; LU.uHM.value = t;
}
export function init(app) {
  const { M } = app; let cur = -1, acc = 1; buildHeightMap();
  const WASH = [[0, 0, 0], [0.012, 0.014, 0.02], [0.38, 0.3, 0.2], [1.25, 1.12, 0.92]];
  const SIDE = [[0, 0, 0], [0.11, 0.085, 0.055], [0.16, 0.125, 0.085], [0.6, 0.53, 0.44]];
  const ENV = [0.05, 0.18, 0.5, 1];
  updaters.push((dt) => {
    if (cur !== state.cabinMode) {
      cur = state.cabinMode; const w = WASH[cur], s = SIDE[cur];
      LU.uWash.value.setRGB(...w); LU.uSide.value.setRGB(...s);
      LU.uBounce.value.setRGB(w[0] * 0.2 + s[0] * 0.14 + 0.003, w[1] * 0.2 + s[1] * 0.14 + 0.004, w[2] * 0.2 + s[2] * 0.14 + 0.007);
      M.wash.color.setRGB(w[0] * 2.4, w[1] * 2.4, w[2] * 2.4); M.sideWash.color.setRGB(s[0] * 3, s[1] * 3, s[2] * 3);
      for (const m of interior) if (!m.userData.fixedEnv) m.envMapIntensity = m.userData.envBase * ENV[cur];
    }
    LU.uDome.value.setRGB(1, 0.9, 0.76).multiplyScalar(state.storm ? 5 : state.dome ? 2.2 : 0);
    LU.uPanel.value.setRGB(1, 0.72, 0.42).multiplyScalar(0.3 + 0.9 * state.panelLt);
    acc += dt; if (acc < 0.25) return; acc = 0;
    const p = app.playerPos ? app.playerPos() : app.camera.position;
    const lit = spots.filter(s => s.on).map(s => [(s.pos[0] - p.x) ** 2 + (s.pos[1] - p.y) ** 2 * 4 + (s.pos[2] - p.z) ** 2, s]).sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < NS; i++) { const s = lit[i] && lit[i][1]; if (s) { LU.uSpotP.value[i].set(s.pos[0], s.pos[1], s.pos[2], s.cut); LU.uSpotC.value[i].set(s.color[0], s.color[1], s.color[2], 0); } else { LU.uSpotP.value[i].set(0, -99, 0, 2); LU.uSpotC.value[i].set(0, 0, 0, 0); } }
  });
}
