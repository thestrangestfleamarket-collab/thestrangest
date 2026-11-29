// WAR TABLE: the weather over the table and the hour of the day: cloud whose shadows cross the ground, rain or snow falling into it, mist lying in the low ground, wind, lightning, and the sun's height and colour; each mission has its own, and it changes while you play
import * as THREE from 'three';

// what each kind of weather is: cloud cover, mist, rain, snow, wind, how much sun is left
const KINDS = {
  CLEAR: { cloud: 0.15, mist: 0, rain: 0, snow: 0, wind: 0.3, sun: 1 },
  CLOUD: { cloud: 0.7, mist: 0.05, rain: 0, snow: 0, wind: 0.5, sun: 0.7 },
  RAIN: { cloud: 0.95, mist: 0.2, rain: 0.7, snow: 0, wind: 0.6, sun: 0.4 },
  STORM: { cloud: 1, mist: 0.25, rain: 1, snow: 0, wind: 1, sun: 0.28 },
  FOG: { cloud: 0.5, mist: 0.9, rain: 0, snow: 0, wind: 0.1, sun: 0.55 },
  SNOW: { cloud: 0.9, mist: 0.3, rain: 0, snow: 1, wind: 0.4, sun: 0.55 },
};
const ORDER = ['CLEAR', 'CLOUD', 'RAIN', 'CLEAR', 'FOG', 'STORM', 'CLOUD'];
const HOURS = [10, 17.6, 13, 6.6, 15.5, 8];          // the hour a mission is fought at, by its number
const N = 1400;

const VERT = /* glsl */`
  attribute vec3 seed; attribute float end;
  uniform float uTime, uRate, uSnow; uniform vec2 uSize, uWind; uniform float uHeight;
  varying float vA;
  void main() {
    float sp = mix(1.9, 0.28, uSnow) * (0.8 + seed.y * 0.4), t = fract(seed.y * 7.0 - uTime * sp / uHeight);
    vec3 p = vec3((seed.x - 0.5) * uSize.x, t * uHeight, (seed.z - 0.5) * uSize.y);
    p.xz += uWind * (1.0 - t) * mix(0.12, 0.3, uSnow) + uSnow * 0.02 * vec2(sin(uTime * 1.3 + seed.x * 40.0), cos(uTime * 1.1 + seed.z * 40.0));
    p.y += end * mix(0.035, 0.004, uSnow); p.xz -= end * uWind * 0.01;
    vA = step(seed.y * 0.999, uRate) * mix(0.35, 0.9, uSnow);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = 2.0;
  }`;
const FRAG = /* glsl */`precision highp float; varying float vA; uniform vec3 uColor; void main() { if (vA < 0.01) discard; gl_FragColor = vec4(uColor, vA); }`;

export class Weather {
  /** group: the table's own group (metres); shared: the ground's uniforms, which this fills in; width, depth: the table top */
  constructor(group, shared, width, depth) {
    this.shared = shared;
    Object.assign(shared, { uCloud: { value: 0.2 }, uMist: { value: 0 }, uWet: { value: 0 }, uWind: { value: new THREE.Vector2(1, 0.3) }, uSway: { value: 0.3 } });
    this.now = { ...KINDS.CLEAR }; this.kind = 'CLEAR'; this.hour = 12; this.flash = 0; this.next = 0; this.strike = 9; this.thunder = false; this.t = 0;
    const seed = new Float32Array(N * 2 * 3), end = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { const a = Math.random(), b = Math.random(), c = Math.random(); seed.set([a, b, c, a, b, c], i * 6); end[i * 2 + 1] = 1; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 3)); geo.setAttribute('end', new THREE.BufferAttribute(end, 1));
    this.uniforms = { uTime: shared.uTime, uRate: { value: 0 }, uSnow: { value: 0 }, uSize: { value: new THREE.Vector2(width, depth) }, uWind: { value: new THREE.Vector2() }, uHeight: { value: 0.5 }, uColor: { value: new THREE.Color(0xb8c8d8) } };
    this.fall = new THREE.LineSegments(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, transparent: true, depthWrite: false }));
    this.fall.frustumCulled = false; this.fall.renderOrder = 6; this.fall.visible = false;
    group.add(this.fall);
  }

  /** A mission's own weather and hour. theater 3 is winter: it snows where it would rain. */
  begin(scenario, theater) {
    this.winter = theater === 3; this.desert = theater === 0;
    this.step = scenario; this.hour = HOURS[scenario % HOURS.length];
    this.set(this.pick(), true); this.next = 150;
  }

  pick() { let k = ORDER[this.step % ORDER.length]; if (this.winter && (k === 'RAIN' || k === 'STORM')) k = 'SNOW'; if (this.desert && k !== 'CLEAR' && k !== 'CLOUD') k = 'CLOUD'; return k; }

  set(kind, atOnce = false) { this.kind = kind; this.goal = KINDS[kind] || KINDS.CLEAR; if (atOnce) this.now = { ...this.goal }; }

  /** dt in seconds of play. Returns what the lights should be: {sun: Color, power, fill, dir: Vector3, flash}. */
  tick(dt) {
    this.t += dt; this.next -= dt;
    if (this.next <= 0) { this.step++; this.set(this.pick()); this.next = 120 + Math.random() * 90; }
    for (const k in this.now) this.now[k] += (this.goal[k] - this.now[k]) * Math.min(1, dt * 0.08);
    const w = this.now, S = this.shared;
    S.uCloud.value = w.cloud; S.uMist.value = w.mist; S.uSway.value = 0.15 + w.wind * 0.85;
    S.uWet.value += ((w.rain > 0.15 ? 1 : 0) - S.uWet.value) * Math.min(1, dt * 0.05);
    const a = 0.6 + Math.sin(this.t * 0.05) * 0.5; S.uWind.value.set(Math.cos(a) * w.wind, Math.sin(a) * w.wind);
    const fall = Math.max(w.rain, w.snow);
    this.fall.visible = fall > 0.02; this.uniforms.uRate.value = fall; this.uniforms.uSnow.value = w.snow > w.rain ? 1 : 0;
    this.uniforms.uWind.value.copy(S.uWind.value); this.uniforms.uColor.value.setHex(w.snow > w.rain ? 0xffffff : 0xb8c8d8);
    // lightning: only in a storm, a flash that dies in a third of a second, its thunder a moment after
    this.thunder = false; this.flash = Math.max(0, this.flash - dt * 3.2);
    if (this.kind === 'STORM' && w.rain > 0.8) { this.strike -= dt; if (this.strike <= 0) { this.flash = 1; this.strike = 6 + Math.random() * 14; this.thunder = true; } }
    // the sun: up in the east at six, overhead at noon, down in the west at eighteen; low, it is orange and its shadows long
    const day = THREE.MathUtils.clamp((this.hour - 6) / 12, 0.04, 0.96), alt = Math.sin(day * Math.PI) * 1.15 + 0.12, az = (day - 0.5) * 2.2;
    _dir.set(Math.sin(az) * Math.cos(alt), Math.sin(alt), 0.45 * Math.cos(alt) + 0.25).normalize();
    const low = 1 - Math.min(1, Math.sin(day * Math.PI) * 1.6);
    _sun.setRGB(1, 0.96 - low * 0.28, 0.88 - low * 0.5);
    return { sun: _sun, power: 3.4 * w.sun * (1 - low * 0.35), fill: 0.55 + w.cloud * 0.55 + this.flash * 4, dir: _dir, flash: this.flash };
  }
}
const _dir = new THREE.Vector3(), _sun = new THREE.Color();
export { KINDS as WEATHERS };
