// WAR TABLE: the battlefield as a thing on a table: the ground flat, every unit, tree and building a card standing on it that leans to the eye, shadows lying on the ground; drawn from the engine's state each frame
import * as THREE from 'three';
import { TYPE, DRAW, CELL } from './engine.js';

const PAGE = 2048;
const ROLE = { FLAT: 0, CARD: 1 };

// how a kind of thing stands: lean 1 = turns fully to the eye, lower = more upright; foot = where it touches the ground, as a part of its picture
const STAND = {
  [TYPE.TERRAIN]: { lean: 0.5, fx: 0.32, fy: 0.84 },
  [TYPE.BUILDING]: { lean: 0.5, fx: 0.5, fy: 0.8 },
  [TYPE.INFANTRY]: { lean: 0.65, fx: 0.5, fy: 0.68 },
  [TYPE.UNIT]: { lean: 1, fx: 0.5, fy: 0.5, lift: 2 },
  [TYPE.AIRCRAFT]: { lean: 1, fx: 0.5, fy: 0.5, lift: 4 },
  [TYPE.ANIM]: { lean: 0.8, fx: 0.5, fy: 0.6, lift: 3 },
  [TYPE.BULLET]: { lean: 1, fx: 0.5, fy: 0.5, lift: 8 },
  other: { lean: 1, fx: 0.5, fy: 0.5, lift: 1 },
};

const VERT = /* glsl */`
  attribute vec3 aPos;     // map x, map y, lift (map pixels)
  attribute vec4 aRect;    // left, bottom, right, top of the picture from its foot (map pixels)
  attribute vec4 aUv;
  attribute vec4 aTint;
  attribute vec2 aStand;   // lean, depth bias
  uniform vec3 uEye;       // the head, in map space
  uniform vec4 uWindow;    // the part of the map the table shows
  varying vec2 vUv;
  varying vec4 vTint;
  varying vec3 vFlat;
  void main() {
    vec3 P = vec3(aPos.x, aPos.z, aPos.y);
    vec2 corner = vec2(mix(aRect.x, aRect.z, position.x), mix(aRect.y, aRect.w, position.y));
    vec3 right = vec3(1.0, 0.0, 0.0), up = vec3(0.0, 0.0, -1.0);
    if (aStand.x > 0.0) {
      vec3 v = uEye - P;
      float yaw = clamp(atan(v.x, v.z), -0.5, 0.5);
      vec3 h = vec3(sin(yaw), 0.0, cos(yaw));
      float tilt = atan(max(v.y, 0.0), dot(v, h)) * aStand.x;
      right = vec3(cos(yaw), 0.0, -sin(yaw));
      up = cos(tilt) * vec3(0.0, 1.0, 0.0) - sin(tilt) * h;
    }
    vec3 p = P + right * corner.x + up * corner.y;
    vUv = vec2(mix(aUv.x, aUv.z, position.x), mix(aUv.w, aUv.y, position.y));
    vTint = aTint;
    vFlat = vec3(p.xz, aStand.x > 0.0 ? 0.0 : 1.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    gl_Position.z -= aStand.y * 0.00002 * gl_Position.w;
    float m = aStand.x > 0.0 ? 0.0 : 128.0;
    if (aPos.x < uWindow.x - m || aPos.x > uWindow.z + m || aPos.y < uWindow.y - m || aPos.y > uWindow.w + m) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }`;

const FRAG = /* glsl */`
  precision highp float;
  uniform sampler2D map;
  uniform float uCut;
  uniform vec4 uWindow;
  varying vec2 vUv;
  varying vec4 vTint;
  varying vec3 vFlat;
  void main() {
    if (vFlat.z > 0.5 && (vFlat.x < uWindow.x || vFlat.x > uWindow.z || vFlat.y < uWindow.y || vFlat.y > uWindow.w)) discard;
    vec2 px = vUv * ${PAGE}.0, seam = floor(px + 0.5);
    px = seam + clamp((px - seam) / max(fwidth(px), vec2(1e-5)), -0.5, 0.5);
    vec4 c = texture2D(map, px / ${PAGE}.0);
    c.rgb = c.rgb * vTint.rgb + max(vTint.rgb - 1.0, 0.0);
    c.a *= vTint.a;
    if (c.a < uCut) discard;
    gl_FragColor = c;
  }`;

const GROUND_VERT = /* glsl */`
  varying vec2 vMap;
  void main() { vMap = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const GROUND_FRAG = /* glsl */`
  precision highp float;
  uniform sampler2D map, shroud;
  uniform vec2 uSize, uShroudSize;
  uniform vec4 uWindow;
  varying vec2 vMap;
  void main() {
    if (vMap.x < uWindow.x || vMap.x > uWindow.z || vMap.y < uWindow.y || vMap.y > uWindow.w) discard;
    vec2 px = vMap, seam = floor(px + 0.5);
    px = seam + clamp((px - seam) / max(fwidth(px), vec2(1e-5)), -0.5, 0.5);
    vec3 c = texture2D(map, px / uSize).rgb;
    float seen = texture2D(shroud, (vMap / ${CELL}.0 + 1.0) / uShroudSize).r;
    gl_FragColor = vec4(c * smoothstep(0.15, 0.6, seen), 1.0);
  }`;

/** Pictures of sprites packed onto big sheets, made as they are first needed. */
class Atlas {
  constructor(renderer) {
    this.renderer = renderer;
    this.pages = [];
    this.entries = new Map();
  }

  page() {
    const texture = new THREE.DataTexture(new Uint8Array(PAGE * PAGE * 4), PAGE, PAGE, THREE.RGBAFormat);
    texture.minFilter = texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    texture.needsUpdate = true;
    this.renderer.initTexture(texture);
    const p = { texture, x: 1, y: 1, row: 0, index: this.pages.length };
    this.pages.push(p);
    return p;
  }

  /** rgba: Uint8Array of w*h*4. Returns {page, u0, v0, u1, v1}. */
  add(key, w, h, rgba) {
    let p = this.pages[this.pages.length - 1];
    if (!p || (p.x + w + 1 > PAGE && p.y + p.row + h + 2 > PAGE)) p = this.page();
    if (p.x + w + 1 > PAGE) { p.x = 1; p.y += p.row + 1; p.row = 0; }
    if (p.y + h + 1 > PAGE) { p = this.page(); }
    const src = new THREE.DataTexture(rgba, w, h, THREE.RGBAFormat);
    src.needsUpdate = true;
    this.renderer.copyTextureToTexture(src, p.texture, null, new THREE.Vector2(p.x, p.y));
    src.dispose();
    const e = { page: p.index, u0: p.x / PAGE, v0: p.y / PAGE, u1: (p.x + w) / PAGE, v1: (p.y + h) / PAGE, w, h };
    p.x += w + 1; p.row = Math.max(p.row, h);
    this.entries.set(key, e);
    return e;
  }
}

/** One draw of many quads from one sheet. */
class Batch {
  constructor(texture, role, uniforms) {
    this.count = 0;
    this.cap = 0;
    this.geo = new THREE.InstancedBufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3));
    this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide,
      uniforms: { map: { value: texture }, uCut: { value: role === ROLE.CARD ? 0.5 : 0.02 }, uEye: uniforms.uEye, uWindow: uniforms.uWindow },
      transparent: role === ROLE.FLAT, depthWrite: role === ROLE.CARD, depthTest: true,
    });
    this.mesh = new THREE.Mesh(this.geo, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = role === ROLE.CARD ? 3 : 2;
    this.grow(512);
  }

  grow(cap) {
    const make = (name, size) => {
      const old = this[name];
      this[name] = new Float32Array(cap * size);
      if (old) this[name].set(old);
      const attr = new THREE.InstancedBufferAttribute(this[name], size);
      attr.setUsage(THREE.DynamicDrawUsage);
      this.geo.setAttribute(name, attr);
    };
    make('aPos', 3); make('aRect', 4); make('aUv', 4); make('aTint', 4); make('aStand', 2);
    this.cap = cap;
  }

  push(x, y, lift, l, b, r, t, e, flip, tr, tg, tb, ta, lean, bias) {
    if (this.count === this.cap) this.grow(this.cap * 2);
    const i = this.count++;
    this.aPos.set([x, y, lift], i * 3);
    this.aRect.set([l, b, r, t], i * 4);
    this.aUv.set(flip ? [e.u1, e.v0, e.u0, e.v1] : [e.u0, e.v0, e.u1, e.v1], i * 4);
    this.aTint.set([tr, tg, tb, ta], i * 4);
    this.aStand.set([lean, bias], i * 2);
  }

  flush() {
    this.geo.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    for (const name of ['aPos', 'aRect', 'aUv', 'aTint', 'aStand']) {
      const a = this.geo.getAttribute(name);
      a.clearUpdateRanges(); a.addUpdateRange(0, this.count * a.itemSize); a.needsUpdate = true;
    }
    this.count = 0;
  }
}

export class Table {
  /** width, depth: the table top in metres. */
  constructor(renderer, engine, width = 1.3, depth = 0.9) {
    this.renderer = renderer;
    this.engine = engine;
    this.width = width; this.depth = depth;
    this.scale = 0.0016;            // metres to a map pixel
    this.center = new THREE.Vector2();
    this.group = new THREE.Group();   // the table: move, turn and size this
    this.root = new THREE.Group();    // the map on it, in map pixels
    this.group.add(this.root);
    this.uniforms = { uEye: { value: new THREE.Vector3(0, 1000, 1000) }, uWindow: { value: new THREE.Vector4() } };
    this.atlas = new Atlas(renderer);
    this.batches = [];
    this.prev = new Map();
    this.now = new Map();
    this.objects = [];
    this.dynamic = [];
    this.marks = [];
    this.map = null;

    const slab = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0x0b0e0c }));
    this.slab = slab; this.group.add(slab);
    const rim = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0x4fbf5e }));
    this.rim = rim; this.group.add(rim);
    this.setSize(width, depth);

    // solid pictures every sheet can draw from: a white square and a ring
    this.white = null;
    this.lines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, depthTest: false }));
    this.lines.frustumCulled = false; this.lines.renderOrder = 5;
    this.root.add(this.lines);
    this.linePos = []; this.lineCol = [];
  }

  setSize(width, depth) {
    this.width = width; this.depth = depth;
    this.slab.scale.set(width + 0.04, 0.03, depth + 0.04); this.slab.position.y = -0.0155;
    this.rim.scale.copy(this.slab.scale); this.rim.position.copy(this.slab.position);
  }

  /** Call when a mission starts or is loaded. */
  reset() {
    const e = this.engine;
    this.map = e.map();
    this.palette = e.palette();
    const g = e.ground(), pal = this.palette;
    const rgba = new Uint8Array(g.w * g.h * 4);
    for (let i = 0; i < g.w * g.h; i++) { const c = g.pixels[i] * 3; rgba[i * 4] = pal[c]; rgba[i * 4 + 1] = pal[c + 1]; rgba[i * 4 + 2] = pal[c + 2]; rgba[i * 4 + 3] = 255; }
    if (this.ground) { this.root.remove(this.ground); this.ground.geometry.dispose(); this.ground.material.uniforms.map.value.dispose(); this.ground.material.dispose(); }
    const tex = new THREE.DataTexture(rgba, g.w, g.h, THREE.RGBAFormat);
    tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
    this.sw = this.map.w + 2; this.sh = this.map.h + 2;
    this.shroudData = new Uint8Array(this.sw * this.sh);
    this.shroudTex = new THREE.DataTexture(this.shroudData, this.sw, this.sh, THREE.RedFormat);
    this.shroudTex.minFilter = this.shroudTex.magFilter = THREE.LinearFilter; this.shroudTex.generateMipmaps = false; this.shroudTex.needsUpdate = true;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, g.w, 0, 0, g.w, 0, g.h, 0, 0, g.h]), 3));
    geo.setIndex([0, 2, 1, 0, 3, 2]);
    this.ground = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG, depthWrite: false,
      uniforms: { map: { value: tex }, shroud: { value: this.shroudTex }, uSize: { value: new THREE.Vector2(g.w, g.h) }, uShroudSize: { value: new THREE.Vector2(this.sw, this.sh) }, uWindow: this.uniforms.uWindow },
    }));
    this.ground.frustumCulled = false; this.ground.renderOrder = 1;
    this.root.add(this.ground);
    this.size = new THREE.Vector2(g.w, g.h);
    this.center.set(g.w / 2, g.h / 2);
    this.scale = 0.0032;
    // sprites keep their sheets across missions unless the theater or the colours changed, which the engine wrapper's cache reset marks
    this.atlas.entries.clear(); for (const p of this.atlas.pages) { p.x = 1; p.y = 1; p.row = 0; }
    this.prev.clear(); this.now.clear();
    this.place();
  }

  /** Keeps the view inside the map and lays the map on the table. */
  place() {
    if (!this.map) return;
    const s = this.scale = THREE.MathUtils.clamp(this.scale, Math.min(this.width / this.size.x, this.depth / this.size.y) * 0.6, 0.006);
    const hw = this.width / s / 2, hd = this.depth / s / 2;
    this.center.x = hw * 2 >= this.size.x ? this.size.x / 2 : THREE.MathUtils.clamp(this.center.x, hw, this.size.x - hw);
    this.center.y = hd * 2 >= this.size.y ? this.size.y / 2 : THREE.MathUtils.clamp(this.center.y, hd, this.size.y - hd);
    this.root.scale.setScalar(s);
    this.root.position.set(-this.center.x * s, 0, -this.center.y * s);
    this.uniforms.uWindow.value.set(this.center.x - hw, this.center.y - hd, this.center.x + hw, this.center.y + hd);
  }

  /** Where a ray from the room meets the table, in map pixels, or null if it misses the table top. */
  pick(ray, out = new THREE.Vector3()) {
    this.group.updateMatrixWorld();
    const inv = _m.copy(this.root.matrixWorld).invert();
    const o = _a.copy(ray.origin).applyMatrix4(inv), d = _b.copy(ray.direction).transformDirection(inv);
    if (Math.abs(d.y) < 1e-6) return null;
    const t = -o.y / d.y;
    if (t <= 0) return null;
    out.set(o.x + d.x * t, o.z + d.z * t, 0);
    const w = this.uniforms.uWindow.value;
    if (out.x < w.x || out.x > w.z || out.y < w.y || out.y > w.w) return null;
    out.z = t * this.root.matrixWorld.getMaxScaleOnAxis();   // metres along the ray (the direction was unit length in the room)
    return out;
  }

  /** A map position as a place in the room. */
  toWorld(x, y, lift = 0, out = new THREE.Vector3()) { return this.root.localToWorld(out.set(x, lift, y)); }

  seen(cellX, cellY) {
    const x = cellX - this.map.x + 1, y = cellY - this.map.y + 1;
    return x >= 0 && y >= 0 && x < this.sw && y < this.sh && this.shroudData[y * this.sw + x] > 0;
  }

  /** Call after each step of the game. */
  tick() {
    const e = this.engine;
    this.objects = e.objects();
    this.dynamic = e.dynamic();
    const sh = e.shroud();
    if (sh && sh.length === this.shroudData.length) {
      for (let i = 0; i < sh.length; i++) this.shroudData[i] = sh[i] ? 255 : 0;
      this.shroudTex.needsUpdate = true;
    }
    this.prev = this.now; this.now = new Map();
    const seen = new Map();
    for (const o of this.objects) {
      const base = `${o.type}:${o.id}:${o.asset}`, n = seen.get(base) || 0;
      seen.set(base, n + 1);
      o.key = `${base}:${n}`;
      this.now.set(o.key, o);
    }
    this.tickAt = performance.now();
  }

  sprite(asset, frame, theater, house, flags) {
    const key = `${asset}|${frame}|${theater ? 1 : 0}|${(flags & DRAW.FADING) ? house : -1}|${flags & DRAW.GHOST ? 1 : 0}`;
    let s = this.atlas.entries.get(key);
    if (s !== undefined) return s;
    const shape = this.engine.shape(asset, frame, theater);
    if (!shape) { this.atlas.entries.set(key, null); return null; }
    const { w, h, pixels } = shape, pal = this.palette, remap = (flags & DRAW.FADING) ? this.engine.remap(house) : null;
    const body = new Uint8Array(w * h * 4), shade = new Uint8Array(w * h * 4);
    let anyBody = false, anyShade = false;
    for (let i = 0; i < w * h; i++) {
      let c = pixels[i];
      if (!c) continue;
      if (c === 4 && (flags & DRAW.GHOST)) { shade[i * 4 + 3] = 120; anyShade = true; continue; }
      if (remap) c = remap[c];
      body[i * 4] = pal[c * 3]; body[i * 4 + 1] = pal[c * 3 + 1]; body[i * 4 + 2] = pal[c * 3 + 2]; body[i * 4 + 3] = 255; anyBody = true;
    }
    s = { w, h, body: anyBody ? this.atlas.add(key + '|b', w, h, body) : null, shade: anyShade ? this.atlas.add(key + '|s', w, h, shade) : null };
    this.atlas.entries.set(key, s);
    return s;
  }

  batch(page, role) {
    const i = page * 2 + role;
    while (this.batches.length <= i) {
      const k = this.batches.length, b = new Batch(this.atlas.pages[k >> 1].texture, k & 1, this.uniforms);
      this.batches.push(b); this.root.add(b.mesh);
    }
    return this.batches[i];
  }

  solid() {
    if (!this.white || !this.atlas.entries.has('#white')) {
      const px = new Uint8Array(4 * 4 * 4).fill(255);
      this.white = this.atlas.add('#white', 4, 4, px);
      const q = 0.25 / PAGE; this.white.u0 += q * 4; this.white.v0 += q * 4; this.white.u1 -= q * 4; this.white.v1 -= q * 4;
    }
    return this.white;
  }

  /** Lays everything out for this frame. eye: the head in the room. */
  draw(eye) {
    if (!this.map) return;
    this.group.updateMatrixWorld();
    this.uniforms.uEye.value.copy(eye).applyMatrix4(_m.copy(this.root.matrixWorld).invert());
    const blend = Math.min(1, (performance.now() - (this.tickAt || 0)) / (this.tickMs || 66));
    const white = this.solid();
    this.linePos.length = 0; this.lineCol.length = 0;

    for (const d of this.dynamic) {
      if (!this.seen(d.cellX + this.map.x, d.cellY + this.map.y) && !this.seen(Math.floor(d.x / CELL) + this.map.x, Math.floor(d.y / CELL) + this.map.y)) continue;
      const s = this.sprite(d.asset, d.frame, d.theater, d.owner, d.flags | (d.owner >= 0 ? DRAW.FADING : 0));
      if (!s) continue;
      let x = d.x, y = d.y;
      if (d.flags & DRAW.CENTER) { x -= s.w >> 1; y -= s.h >> 1; }
      if (s.shade) this.batch(s.shade.page, ROLE.FLAT).push(x, y, 0.05, 0, -s.h, s.w, 0, s.shade, false, 0, 0, 0, 1, 0, 0);
      if (s.body) this.batch(s.body.page, ROLE.FLAT).push(x, y, 0.1, 0, -s.h, s.w, 0, s.body, false, 1, 1, 1, 1, 0, 0);
    }

    let order = 0;
    for (const o of this.objects) {
      if (!this.seen(o.cellX, o.cellY)) continue;
      const s = this.sprite(o.asset, o.frame, o.theater, o.owner, o.flags);
      if (!s) continue;
      let x = o.x, y = o.y;
      const was = this.prev.get(o.key);
      if (was && blend < 1 && Math.abs(was.x - x) < 16 && Math.abs(was.y - y) < 16) { x = was.x + (x - was.x) * blend; y = was.y + (y - was.y) * blend; }
      if (o.flags & DRAW.CENTER) { x -= s.w / 2; y -= s.h / 2; }
      const flip = !!(o.flags & DRAW.FLIP_X);
      const st = (o.type === TYPE.BUILDING && s.h <= 26) ? STAND[TYPE.UNIT] : (STAND[o.type] || STAND.other);
      const fx = s.w * st.fx, fy = Math.min(s.h * st.fy, s.h - 2);
      order++;
      if (s.shade) this.batch(s.shade.page, ROLE.FLAT).push(x, y, 0.2, 0, -s.h, s.w, 0, s.shade, flip, 0, 0, 0, 1, 0, 0);
      if (s.body) {
        const cloaked = o.cloak > 0 || (o.flags & DRAW.PREDATOR);
        const flash = o.flash ? 1.6 : 1;
        const b = this.batch(s.body.page, cloaked ? ROLE.FLAT : ROLE.CARD);
        b.push(x + fx, y + fy, (st.lift || 0) + o.altitude, -fx, fy - s.h, s.w - fx, fy, s.body, flip, flash, flash, flash, cloaked ? 0.35 : 1, st.lean, (order & 63) + (o.baseId ? 40 : 0));
      }
      if (o.selected && !o.baseId && o.maxStrength > 0 && (o.type === TYPE.INFANTRY || o.type === TYPE.UNIT || o.type === TYPE.AIRCRAFT || o.type === TYPE.BUILDING)) {
        // a health bar on a card over it, and its corners marked on the ground
        const hp = Math.max(0, Math.min(1, o.strength / o.maxStrength)), bw = Math.max(14, Math.min(s.w, 48)), top = Math.min(fy, s.h * 0.4) + 3;
        const col = hp > 0.5 ? [0.2, 1, 0.3] : hp > 0.25 ? [1, 0.85, 0.1] : [1, 0.15, 0.1];
        const bb = this.batch(white.page, ROLE.CARD);
        bb.push(x + fx, y + fy, (st.lift || 0) + o.altitude, -bw / 2 - 1, top - 1, bw / 2 + 1, top + 4, white, false, 0, 0, 0, 1, st.lean, 90);
        bb.push(x + fx, y + fy, (st.lift || 0) + o.altitude, -bw / 2, top, -bw / 2 + bw * hp, top + 3, white, false, col[0], col[1], col[2], 1, st.lean, 91);
        const pad = o.type === TYPE.BUILDING ? 0 : 3, x0 = o.type === TYPE.BUILDING ? x : x + s.w / 2 - 9, y0 = o.type === TYPE.BUILDING ? y : y + s.h / 2 - 9;
        const x1 = o.type === TYPE.BUILDING ? x + s.w : x0 + 18, y1 = o.type === TYPE.BUILDING ? y + s.h : y0 + 18, L = 5 + pad;
        for (const [cx, cy, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x1, y1, -1, -1], [x0, y1, 1, -1]]) {
          this.linePos.push(cx, 0.4, cy, cx + dx * L, 0.4, cy, cx, 0.4, cy, cx, 0.4, cy + dy * L);
          for (let k = 0; k < 4; k++) this.lineCol.push(1, 1, 1);
        }
      }
      if (o.lines) for (const l of o.lines) {
        this.linePos.push(l.x, 10, l.y, l.x1, 6, l.y1);
        const c = this.palette.subarray(l.color * 3, l.color * 3 + 3);
        this.lineCol.push(c[0] / 255, c[1] / 255, c[2] / 255, c[0] / 255, c[1] / 255, c[2] / 255);
      }
    }

    for (const m of this.marks) {
      const w = this.uniforms.uWindow.value;
      const clip = (v, a, b) => Math.max(a, Math.min(b, v));
      for (let k = 0; k + 1 < m.points.length; k += 2) {
        const [ax, ay] = m.points[k], [bx, by] = m.points[k + 1];
        this.linePos.push(clip(ax, w.x, w.z), 0.6, clip(ay, w.y, w.w), clip(bx, w.x, w.z), 0.6, clip(by, w.y, w.w));
        this.lineCol.push(...m.color, ...m.color);
      }
    }
    for (const m of this.fills || []) this.batch(white.page, ROLE.FLAT).push(m.x, m.y, 0.5, 0, -m.h, m.w, 0, white, false, m.color[0], m.color[1], m.color[2], m.alpha, 0, 0);

    for (const b of this.batches) b.flush();
    this.lines.geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.linePos, 3));
    this.lines.geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.lineCol, 3));
  }
}

const _m = new THREE.Matrix4(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
