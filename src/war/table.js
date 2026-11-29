// WAR TABLE: the battlefield as a thing on a table: the ground flat, every unit, tree and building a card standing on it that leans to the eye, shadows lying on the ground; drawn from the engine's state each frame
import * as THREE from 'three';
import { TYPE, DRAW, CELL } from './engine.js';
import { Land } from './land.js';
import { Bodies } from './bodies.js';
import { Scenery } from './scenery.js';
import { Weather } from './weather.js';
import { Blast } from './blast.js';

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
  constructor(renderer, engine, width = 1.3, depth = 0.9, assets = '/war-assets/') {
    this.renderer = renderer;
    this.engine = engine;
    this.assets = assets;
    renderer.localClippingEnabled = true;
    this.clip = [0, 1, 2, 3].map(() => new THREE.Plane());      // the table top's four edges, in the room: nothing lit is drawn past them
    this.shared = { shroud: { value: null }, uShroudSize: { value: new THREE.Vector2(1, 1) }, uToMap: { value: new THREE.Matrix4() }, uTime: { value: 0 } };
    this.textures = new Map();
    this.width = width; this.depth = depth;
    this.scale = 0.0016;            // metres to a map pixel
    this.center = new THREE.Vector2();
    this.group = new THREE.Group();   // the table: move, turn and size this
    this.root = new THREE.Group();    // the map on it, in map pixels
    this.group.add(this.root);
    this.uniforms = { uEye: { value: new THREE.Vector3(0, 1000, 1000) }, uWindow: { value: new THREE.Vector4() } };
    this.atlas = new Atlas(renderer);
    this.weather = new Weather(this.group, this.shared, width, depth);
    this.bodies = new Bodies(this.root, assets, this.clip, this.shared);
    this.blast = new Blast(this.root, this.clip);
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
    const land = e.land(), g = { w: land.w * CELL, h: land.h * CELL };
    this.sw = this.map.w + 2; this.sh = this.map.h + 2;
    this.shroudData = new Uint8Array(this.sw * this.sh);
    if (this.shroudTex) this.shroudTex.dispose();
    this.shroudTex = new THREE.DataTexture(this.shroudData, this.sw, this.sh, THREE.RedFormat);
    this.shroudTex.minFilter = this.shroudTex.magFilter = THREE.LinearFilter; this.shroudTex.generateMipmaps = false; this.shroudTex.needsUpdate = true;
    this.shared.shroud.value = this.shroudTex; this.shared.uShroudSize.value.set(this.sw, this.sh);
    if (this.land) { this.root.remove(this.land.group); this.land.dispose(); }
    this.land = new Land(land, (n) => this.texture(n), this.shared, this.clip, this.map.theater);
    this.land.addHaze(this.shared, this.uniforms.uWindow);
    this.root.add(this.land.group);
    this.bodies.reset(); this.blast.reset();
    if (this.scenery) this.scenery.dispose(this.group);
    this.scenery = new Scenery(land, this.bodies, this.group, this.clip);
    this.size = new THREE.Vector2(g.w, g.h);
    this.center.set(g.w / 2, g.h / 2);
    this.scale = Math.min(this.width / g.w, this.depth / g.h);   // the whole map on the table to begin with (owner, 29 Nov 2026)
    // sprites keep their sheets across missions unless the theater or the colours changed, which the engine wrapper's cache reset marks
    this.atlas.entries.clear(); for (const p of this.atlas.pages) { p.x = 1; p.y = 1; p.row = 0; }
    this.prev.clear(); this.now.clear(); this.blasted = new Set();
    this.place();
  }

  texture(name) {
    let t = this.textures.get(name);
    if (!t) {
      t = new THREE.TextureLoader().load(this.assets + 'tex/' + name + '.jpg');
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      this.textures.set(name, t);
    }
    return t;
  }

  height(x, y) { return this.land ? this.land.height(x, y) : 0; }

  /** Keeps the view inside the map and lays the map on the table. */
  place() {
    if (!this.map) return;
    const s = this.scale = THREE.MathUtils.clamp(this.scale, Math.min(this.width / this.size.x, this.depth / this.size.y) * 0.6, 0.006);
    const hw = this.width / s / 2, hd = this.depth / s / 2;
    this.center.x = hw * 2 >= this.size.x ? this.size.x / 2 : THREE.MathUtils.clamp(this.center.x, hw, this.size.x - hw);
    this.center.y = hd * 2 >= this.size.y ? this.size.y / 2 : THREE.MathUtils.clamp(this.center.y, hd, this.size.y - hd);
    this.root.scale.setScalar(s);
    this.root.position.set(-this.center.x * s, 7 * s, -this.center.y * s);   // the sea bed is the lowest ground: it sits on the table top
    this.uniforms.uWindow.value.set(this.center.x - hw, this.center.y - hd, this.center.x + hw, this.center.y + hd);
  }

  /** Where a ray from the room meets the table, in map pixels, or null if it misses the table top. */
  pick(ray, out = new THREE.Vector3()) {
    this.group.updateMatrixWorld();
    const inv = _m.copy(this.root.matrixWorld).invert();
    const o = _a.copy(ray.origin).applyMatrix4(inv), d = _b.copy(ray.direction).transformDirection(inv);
    if (Math.abs(d.y) < 1e-6) return null;
    let t = -o.y / d.y;
    // the ground has height: step the meeting point down onto it
    for (let k = 0; k < 5; k++) t = (this.height(o.x + d.x * t, o.z + d.z * t) - o.y) / d.y;
    if (t <= 0) return null;
    out.set(o.x + d.x * t, o.z + d.z * t, 0);
    const w = this.uniforms.uWindow.value;
    if (out.x < w.x || out.x > w.z || out.y < w.y || out.y > w.w) return null;
    out.z = t * this.root.matrixWorld.getMaxScaleOnAxis();   // metres along the ray (the direction was unit length in the room)
    return out;
  }

  /** A map position as a place in the room. */
  toWorld(x, y, lift = 0, out = new THREE.Vector3()) { return this.root.localToWorld(out.set(x, this.height(x, y) + lift, y)); }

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
    this.prev = this.now; this.now = new Map(); this.blasted = new Set();
    const seen = new Map();
    for (const o of this.objects) {
      const base = `${o.type}:${o.id}:${o.asset}`, n = seen.get(base) || 0;
      seen.set(base, n + 1);
      o.key = `${base}:${n}`;
      this.now.set(o.key, o);
    }
    // a damaged vehicle or building that is gone this step has been destroyed: it comes apart
    for (const [key, was] of this.prev) {
      if (this.now.has(key) || was.baseId || was.strength >= was.maxStrength || !this.seen(was.cellX, was.cellY)) continue;
      if (was.type === TYPE.UNIT || was.type === TYPE.BUILDING || was.type === TYPE.AIRCRAFT) { const cx = was.flags & DRAW.CENTER ? was.x : was.x + was.w / 2, cy = was.flags & DRAW.CENTER ? was.y : was.y + was.h / 2; this.bodies.burst(cx, cy, this.height(cx, cy), was.type === TYPE.BUILDING); }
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

  // a round burn mark, dark in the middle and gone at its edge
  scorch() {
    let e = this.atlas.entries.get('#scorch');
    if (!e) { const n = 32, px = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const d = Math.hypot(i - 15.5, j - 15.5) / 15.5; px[(j * n + i) * 4 + 3] = Math.max(0, 1 - d * d) * 255 * (0.6 + 0.4 * Math.sin(i * 1.7) * Math.cos(j * 1.3)); } e = this.atlas.add('#scorch', n, n, px); }
    return e;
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
    this.shared.uToMap.value.copy(_m);
    const hw = this.width / 2, hd = this.depth / 2, gm = this.group.matrixWorld;
    this.clip[0].set(_a.set(1, 0, 0), hw).applyMatrix4(gm); this.clip[1].set(_a.set(-1, 0, 0), hw).applyMatrix4(gm);
    this.clip[2].set(_a.set(0, 0, 1), hd).applyMatrix4(gm); this.clip[3].set(_a.set(0, 0, -1), hd).applyMatrix4(gm);
    this.bodies.begin();
    const blend = Math.min(1, (performance.now() - (this.tickAt || 0)) / (this.tickMs || 66));
    const white = this.solid();
    this.linePos.length = 0; this.lineCol.length = 0;

    for (const d of this.dynamic) {
      if (!this.seen(d.cellX + this.map.x, d.cellY + this.map.y) && !this.seen(Math.floor(d.x / CELL) + this.map.x, Math.floor(d.y / CELL) + this.map.y)) continue;
      const s = this.sprite(d.asset, d.frame, d.theater, d.owner, d.flags | (d.owner >= 0 ? DRAW.FADING : 0));
      if (!s) continue;
      let x = d.x, y = d.y;
      if (d.flags & DRAW.CENTER) { x -= s.w >> 1; y -= s.h >> 1; }
      const gh = this.height(x + s.w / 2, y + s.h / 2) + 0.8;
      if (this.bodies.over(d, Math.floor((x + 2) / CELL) * CELL, Math.floor((y + 2) / CELL) * CELL, gh - 0.8)) continue;
      if (s.shade) this.batch(s.shade.page, ROLE.FLAT).push(x, y, gh, 0, -s.h, s.w, 0, s.shade, false, 0, 0, 0, 1, 0, 0);
      if (s.body) this.batch(s.body.page, ROLE.FLAT).push(x, y, gh + 0.1, 0, -s.h, s.w, 0, s.body, false, 1, 1, 1, 1, 0, 0);
    }

    let order = 0;
    for (const o of this.objects) {
      if (o.type !== TYPE.TERRAIN && !this.seen(o.cellX, o.cellY)) continue;   // the land and its trees are always there; what moves on it is hidden until seen
      if (o.type === TYPE.ANIM) {
        // the game's explosions, fires and smoke are made of hot gas here, not shown as its pictures
        const big = /FBALL|VEH-HIT|ART-EXP|NAPALM|ATOM|FRAG|IONSFX|SAMFIRE|GUNFIRE|MINIGUN|PIFF/.test(o.asset), fire = /FIRE|BURN|FLMSPT|FLAME/.test(o.asset), smoke = /SMOKE/.test(o.asset);
        if (big || fire || smoke) {
          const ax = o.flags & DRAW.CENTER ? o.x : o.x + o.w / 2, ay = o.flags & DRAW.CENTER ? o.y : o.y + o.h / 2, ah = this.height(ax, ay);
          if (big) { if (!this.prev.has(o.key) && !this.blasted.has(o.key)) { this.blasted.add(o.key); this.blast.explode(ax, ay, ah, /PIFF|GUNFIRE|MINIGUN/.test(o.asset) ? 5 : Math.max(10, o.w * 0.7)); } }
          else if (fire) this.blast.burn(ax, ay, ah, Math.max(8, o.w * 0.6), this.bodies.dt);
          else if (Math.random() < this.bodies.dt * 6) this.blast.puff(ax, ah + 6, ay, 3, 0.25);
          continue;
        }
      }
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
      const gx = o.flags & DRAW.CENTER ? x + s.w / 2 : x + fx, gy = o.flags & DRAW.CENTER ? y + s.h / 2 : y + fy, gh = this.height(gx, gy);
      // a kind with a model is drawn as a body on the ground; anything else stays its picture on a card
      const tall = this.bodies.take(o, gx, gy, gh);
      if (tall < 0) continue;
      if (!tall) {
        if (s.shade) this.batch(s.shade.page, ROLE.FLAT).push(x, y, gh + 0.9, 0, -s.h, s.w, 0, s.shade, flip, 0, 0, 0, 1, 0, 0);
        if (s.body) {
          const cloaked = o.cloak > 0 || (o.flags & DRAW.PREDATOR);
          const flash = o.flash ? 1.6 : 1;
          const b = this.batch(s.body.page, cloaked ? ROLE.FLAT : ROLE.CARD);
          b.push(x + fx, y + fy, gh + (st.lift || 0) + o.altitude, -fx, fy - s.h, s.w - fx, fy, s.body, flip, flash, flash, flash, cloaked ? 0.35 : 1, st.lean, (order & 63) + (o.baseId ? 40 : 0));
        }
      }
      if (o.selected && !o.baseId && o.maxStrength > 0 && (o.type === TYPE.INFANTRY || o.type === TYPE.UNIT || o.type === TYPE.AIRCRAFT || o.type === TYPE.BUILDING)) {
        // a health bar on a card over it, and its corners marked on the ground
        const hp = Math.max(0, Math.min(1, o.strength / o.maxStrength)), bw = tall ? Math.max(10, Math.min(tall * 1.2, 44)) : Math.max(14, Math.min(s.w, 48)), top = tall ? tall + 3 : Math.min(fy, s.h * 0.4) + 3, bx = tall ? gx : x + fx, by = tall ? gy : y + fy;
        const col = hp > 0.5 ? [0.2, 1, 0.3] : hp > 0.25 ? [1, 0.85, 0.1] : [1, 0.15, 0.1];
        const bb = this.batch(white.page, ROLE.CARD);
        bb.push(bx, by, gh + (tall ? 0 : (st.lift || 0) + o.altitude), -bw / 2 - 0.6, top - 0.6, bw / 2 + 0.6, top + 2.6, white, false, 0, 0, 0, 1, tall ? 1 : st.lean, 90);
        bb.push(bx, by, gh + (tall ? 0 : (st.lift || 0) + o.altitude), -bw / 2, top, -bw / 2 + bw * hp, top + 2, white, false, col[0], col[1], col[2], 1, tall ? 1 : st.lean, 91);
        const pad = o.type === TYPE.BUILDING ? 0 : 3, r = o.type === TYPE.INFANTRY ? 5 : 10, x0 = o.type === TYPE.BUILDING ? x : x + s.w / 2 - r, y0 = o.type === TYPE.BUILDING ? y : y + s.h / 2 - r;
        const x1 = o.type === TYPE.BUILDING ? x + s.w : x0 + r * 2, y1 = o.type === TYPE.BUILDING ? y + s.h : y0 + r * 2, L = o.type === TYPE.INFANTRY ? 3 : 5 + pad;
        for (const [cx, cy, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x1, y1, -1, -1], [x0, y1, 1, -1]]) {
          this.linePos.push(cx, gh + 1, cy, cx + dx * L, gh + 1, cy, cx, gh + 1, cy, cx, gh + 1, cy + dy * L);
          for (let k = 0; k < 4; k++) this.lineCol.push(1, 1, 1);
        }
      }
      if (o.lines) for (const l of o.lines) {
        this.linePos.push(l.x, this.height(l.x, l.y) + 10, l.y, l.x1, this.height(l.x1, l.y1) + 6, l.y1);
        const c = this.palette.subarray(l.color * 3, l.color * 3 + 3);
        this.lineCol.push(c[0] / 255, c[1] / 255, c[2] / 255, c[0] / 255, c[1] / 255, c[2] / 255);
      }
    }

    for (const m of this.marks) {
      const w = this.uniforms.uWindow.value;
      const clip = (v, a, b) => Math.max(a, Math.min(b, v));
      for (let k = 0; k + 1 < m.points.length; k += 2) {
        const [ax, ay] = m.points[k], [bx, by] = m.points[k + 1];
        { const px = clip(ax, w.x, w.z), py = clip(ay, w.y, w.w), qx = clip(bx, w.x, w.z), qy = clip(by, w.y, w.w); this.linePos.push(px, this.height(px, py) + 1.5, py, qx, this.height(qx, qy) + 1.5, qy); }
        this.lineCol.push(...m.color, ...m.color);
      }
    }
    for (const m of this.fills || []) this.batch(white.page, ROLE.FLAT).push(m.x, m.y, this.height(m.x + m.w / 2, m.y + m.h / 2) + 1.2, 0, -m.h, m.w, 0, white, false, m.color[0], m.color[1], m.color[2], m.alpha, 0, 0);

    this.scenery.draw(this, this.bodies.dt);
    this.blast.step(this.bodies.dt, this.shared.uWind.value);
    for (const sc of this.blast.scorches) { const e = this.scorch(); this.batch(e.page, ROLE.FLAT).push(sc.x - sc.r, sc.y - sc.r, this.height(sc.x, sc.y) + 0.7, 0, -sc.r * 2, sc.r * 2, 0, e, false, 0, 0, 0, 0.75, 0, 0); }
    this.shared.uTime.value += this.bodies.dt;
    this.bodies.end((x, y) => this.height(x, y));
    for (const b of this.batches) b.flush();
    this.lines.geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.linePos, 3));
    this.lines.geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.lineCol, 3));
  }
}

const _m = new THREE.Matrix4(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
