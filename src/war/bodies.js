// WAR TABLE: units, trees and buildings as real models standing on the ground, each turned the way the game says it faces (a tank's turret on its own), lit and casting shadows; what a kind is drawn with is one row of KINDS, and a kind with no row stays a picture on a card
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { TYPE } from './engine.js';

// file: the model (in war-assets/m/). size: its longest side on the ground, in map pixels. yaw: turns the model so its front points north.
// parts: 'tank' = nodes hull, turret, gun (the turret and gun turn with the turret's facing). tint: how much of its side's colour it takes.
const TANK = { parts: 'tank', tint: 0.3, yaw: Math.PI }, Q = Math.PI / 2;
const KINDS = {
  // vehicles
  MTNK: { file: 'ally', size: 30, ...TANK }, HTNK: { file: 'ally', size: 40, ...TANK }, LTNK: { file: 'foe', size: 28, ...TANK },
  FTNK: { file: 'ftnk', size: 28, tint: 0.2, yaw: -Q }, STNK: { file: 'stnk', size: 26, tint: 0.15 }, ARTY: { file: 'arty', size: 30, tint: 0.3, yaw: Math.PI },
  MCV: { file: 'mcv', size: 42, tint: 0.25 }, HARV: { file: 'harv', size: 38, tint: 0.3 }, APC: { file: 'apc', size: 28, tint: 0.35 },
  JEEP: { file: 'jeep', size: 22, tint: 0.35, yaw: Q }, BGGY: { file: 'bggy', size: 20, tint: 0.4 }, MLRS: { file: 'mlrs', size: 34, tint: 0.2 }, MSAM: { file: 'msam', size: 38, tint: 0.2, yaw: Q },
  BIKE: { file: 'bike', size: 14, tint: 0.3, yaw: Math.PI }, BOAT: { file: 'boat', size: 44, tint: 0.15 }, LST: { file: 'lst', size: 40, tint: 0.2, yaw: -Q },
  // aircraft
  HELI: { file: 'heli', size: 30, tint: 0.2, air: true }, ORCA: { file: 'orca', size: 30, tint: 0.2, air: true }, TRAN: { file: 'tran', size: 40, tint: 0.3, air: true },
  A10: { file: 'a10', size: 36, air: true, yaw: Math.PI }, C17: { file: 'c17', size: 60, air: true },
  // buildings: still, as the game draws them; a gun or a missile site turns to where it aims
  FACT: { file: 'fact', size: 70, tint: 0.2, still: true }, WEAP: { file: 'weap', size: 68, tint: 0.2, still: true }, PROC: { file: 'proc', size: 60, tint: 0.2, still: true },
  NUKE: { file: 'nuke', size: 40, tint: 0.2, still: true, smoke: true }, NUK2: { file: 'stacks', size: 46, tint: 0.2, still: true, tall: 44, smoke: true }, SILO: { file: 'silo', size: 30, tint: 0.2, still: true },
  PYLE: { file: 'pyle', size: 44, tint: 0.25, still: true }, HAND: { file: 'hand', size: 44, tint: 0.3, still: true }, HQ: { file: 'mast', size: 26, tint: 0.2, still: true, tall: 70 }, EYE: { file: 'mast', size: 26, tint: 0.2, still: true, tall: 70 },
  GTWR: { file: 'gtwr', size: 18, tint: 0.2, still: true, tall: 34 }, ATWR: { file: 'atwr', size: 18, tint: 0.2, still: true, tall: 44 },
  OBLI: { file: 'obli', size: 16, tint: 0.2, still: true, tall: 46 }, GUN: { file: 'gun', size: 22, tint: 0.3, aims: true, yaw: -Q }, SAM: { file: 'sam', size: 30, tint: 0.3, aims: true }, TMPL: { file: 'tmpl', size: 68, tint: 0.2, still: true },
  FIX: { file: 'fix', size: 56, tint: 0.2, still: true }, AFLD: { file: 'weap', size: 80, tint: 0.2, still: true }, HPAD: { file: 'hpad', size: 44, still: true },
  V01: { file: 'church', size: 44, still: true }, V02: { file: 'villa', size: 40, still: true }, V03: { file: 'cottage', size: 36, still: true }, V04: { file: 'cottage', size: 30, still: true },
  V05: { file: 'h6', size: 34, still: true }, V06: { file: 'h9', size: 34, still: true }, V07: { file: 'shop', size: 36, still: true }, V08: { file: 'cottage', size: 26, still: true },
  V09: { file: 'cottage', size: 26, still: true }, V10: { file: 'villa', size: 30, still: true }, V11: { file: 'barn', size: 34, still: true },
};
// things lying on the ground that the game lists apart from its units: walls a cell long, and the green crystal
const OVER = {
  SBAG: { file: 'sbag', size: 24 }, CYCL: { file: 'cycl', size: 24, tall: 14 }, BRIK: { file: 'brik', size: 24 }, BARB: { file: 'cycl', size: 24, tall: 9 }, WOOD: { file: 'cycl', size: 24, tall: 9 },
};
// trees: conifers stand together in some parts of a map and broadleaves in others; willows by water
const CONIFER = ['tree_fir_lo', 'tree_pine_lo', 'tree_spruce_lo'], BROAD = ['tree_birch_lo', 'tree_beech_lo', 'tree_oak_lo'];
const SIDE = { 0: 0xd9b23a, 1: 0xc8322b };   // the two sides' colours (the first house is GDI's gold, the second Nod's red); others stay as they are
const DEATH = 22;                              // infantry's "doing" from here on is a way of dying

function sideColor(owner, tint, out) { out.setHex(0xffffff); if (tint && SIDE[owner] !== undefined) out.lerp(_c.setHex(SIDE[owner]), tint); return out; }
const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _col = new THREE.Color();

/** One model shared by every thing of its kind: each of its meshes is drawn once for all of them. */
class Flock {
  constructor(scene, root, size, clip, parts, tall, sway) {
    const box = new THREE.Box3().setFromObject(root), dim = box.getSize(new THREE.Vector3()), k = Math.min(size / Math.max(dim.x, dim.z), (tall || size * 1.3) / dim.y);
    this.height = dim.y * k; this.parts = [];
    const center = new THREE.Vector3((box.min.x + box.max.x) / 2, box.min.y, (box.min.z + box.max.z) / 2);
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.isMesh) return;
      const m = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-center.x, -center.y, -center.z)).multiply(o.matrixWorld);
      const mat = o.material.clone(); mat.clippingPlanes = clip; mat.side = THREE.DoubleSide;
      if (mat.metalness !== undefined) { mat.metalness = Math.min(mat.metalness, 0.4); }
      // a tree bends in the wind, more the higher up, each by its own time
      if (sway) mat.onBeforeCompile = (sh) => { sh.uniforms.uTime = sway.uTime; sh.uniforms.uSway = sway.uSway; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uSway;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23, hh = max(transformed.y, 0.0); transformed.x += sin(uTime * 1.9 + ph) * hh * hh * 0.012 * uSway; transformed.z += cos(uTime * 1.4 + ph) * hh * hh * 0.008 * uSway; }'); };
      const mesh = new THREE.InstancedMesh(o.geometry, mat, 64);
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0;
      let role = 0;
      if (parts === 'tank') { for (let a = o; a; a = a.parent) { if (/^turret|^gun/.test(a.name)) role = 1; } }
      if (/rotor/.test(o.name) || (o.parent && /rotor/.test(o.parent.name))) role = 2;
      this.parts.push({ mesh, base: m, role });
      scene.add(mesh);
    });
    this.n = 0;
  }

  begin() { this.n = 0; }

  /** yaw: the body's turn; turret: the turret's; spin: a rotor's */
  add(x, y, z, yaw, turret, spin, color, sy = 1) {
    const i = this.n++;
    for (const p of this.parts) {
      if (i >= p.mesh.instanceMatrix.count) {
        const bigger = new THREE.InstancedBufferAttribute(new Float32Array(p.mesh.instanceMatrix.count * 2 * 16), 16); bigger.array.set(p.mesh.instanceMatrix.array); bigger.setUsage(THREE.DynamicDrawUsage); p.mesh.instanceMatrix = bigger; p.mesh.instanceColor = null;
      }
      _q.setFromEuler(_e.set(0, p.role === 1 ? turret : p.role === 2 ? yaw + spin : yaw, 0));
      _m.compose(_p.set(x, y, z), _q, _s.set(1, sy, 1)).multiply(p.base);
      p.mesh.setMatrixAt(i, _m); p.mesh.setColorAt(i, color);
    }
  }

  end() { for (const p of this.parts) { p.mesh.count = this.n; p.mesh.visible = this.n > 0; p.mesh.instanceMatrix.needsUpdate = true; if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true; } }
}

export class Bodies {
  /** scene: the map's own group (map pixels); base: where the models are fetched from; clip: the table's edges */
  constructor(scene, base, clip, shared) {
    this.scene = scene; this.base = base; this.clip = clip; this.shared = shared;
    this.loader = new GLTFLoader();
    this.flocks = new Map();      // file+size -> Flock, null while loading, false if it failed
    this.men = new Map();         // an infantryman's key -> his own animated body
    this.soldier = undefined;
    this.max = 48;                // most animated bodies at once; the rest stay cards
    this.clock = performance.now();
    this.debris = [];
    this.smoke = [];
    this.gone = new Map();
  }

  flock(file, size, parts, tall) {
    const key = file + ':' + size;
    let f = this.flocks.get(key);
    if (f === undefined) {
      this.flocks.set(key, null);
      this.loader.load(this.base + 'm/' + file + '.glb', (g) => this.flocks.set(key, new Flock(this.scene, g.scene, size, this.clip, parts, tall, /tree/.test(file) ? this.shared : null)), undefined, () => this.flocks.set(key, false));
      f = null;
    }
    return f;
  }

  man(key) {
    if (this.soldier === undefined) {
      this.soldier = null;
      this.loader.load(this.base + 'm/soldier.glb', (g) => {
        const box = new THREE.Box3().setFromObject(g.scene), h = box.max.y - box.min.y;
        g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
        this.soldier = { scene: g.scene, clips: Object.fromEntries(g.animations.map((a) => [a.name, a])), scale: 13 / h, floor: box.min.y };
      }, undefined, () => { this.soldier = false; });
    }
    if (!this.soldier) return null;
    let m = this.men.get(key);
    if (!m) {
      if (this.men.size >= this.max) return null;
      const body = cloneSkinned(this.soldier.scene), holder = new THREE.Group();
      body.scale.setScalar(this.soldier.scale); body.position.y = -this.soldier.floor * this.soldier.scale;
      body.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.clippingPlanes = this.clip; } });
      holder.add(body); this.scene.add(holder);
      m = { holder, body, mixer: new THREE.AnimationMixer(body), clip: '', action: null, owner: -9 };
      this.men.set(key, m);
    }
    return m;
  }

  play(m, name, once) {
    if (m.clip === name) return;
    const c = this.soldier.clips[name] || this.soldier.clips.idle; if (!c) return;
    const next = m.mixer.clipAction(c);
    next.reset(); next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); next.clampWhenFinished = !!once; next.play();
    if (m.action) m.action.crossFadeTo(next, 0.15, false);
    m.action = next; m.clip = name;
  }

  begin() {
    for (const f of this.flocks.values()) if (f) f.begin();
    this.used = new Set();
    const now = performance.now(); this.dt = Math.min(0.1, (now - this.clock) / 1000); this.clock = now; this.spin = (this.spin || 0) + this.dt * 30;
  }

  /**
   * Draws o as a body if its kind has one. x, y: where it is (map pixels), h: the ground's height there.
   * Returns the body's height (so the card is not drawn and its marks sit above it), or 0 to leave it a card.
   */
  take(o, x, y, h) {
    if (o.baseId || o.sub) return this.kindOf(o) ? -1 : 0;         // a turret or other part of something already drawn whole
    if (o.type === TYPE.INFANTRY) {
      const m = this.man(o.key);
      if (!m) return 0;
      this.used.add(o.key);
      m.holder.position.set(x, h, y); m.holder.rotation.y = Math.PI - o.facing / 256 * Math.PI * 2;
      if (m.owner !== o.owner) { m.owner = o.owner; m.body.traverse((q) => { if (q.isMesh) sideColor(o.owner, 0.45, q.material.color); }); }
      const d = o.doing;
      this.play(m, d >= DEATH ? 'death' : d === 3 ? 'run' : d === 4 || d === 8 ? 'angry' : d === 2 || d === 5 || d === 6 ? 'crouch' : 'idle', d >= DEATH);
      m.mixer.update(this.dt);
      return 13;
    }
    if (o.type === TYPE.TERRAIN) {
      const n = /^TC/.test(o.name) ? 3 : 1, f = [], wood = Math.sin(o.cellX * 0.31) + Math.cos(o.cellY * 0.27 + o.cellX * 0.11) > 0 ? CONIFER : BROAD;
      for (let i = 0; i < n; i++) {
        const r = (o.cellX * 7 + o.cellY * 13 + i * 5), name = wood[r % wood.length];
        const fl = this.flock(name, 20 + (r % 5) * 3, null, 30 + (r % 4) * 6); if (!fl) return 0; f.push(fl);
      }
      // the picture's corner is the top left of its cell; the trunk stands in the cell's lower middle
      f.forEach((fl, i) => fl.add(x + 14 + i * 20, h, y + o.h - 12 - (i % 2) * 14, (o.cellX * 1.7 + i) % 6.28, 0, 0, _col.setHex(0xffffff)));
      return -1;
    }
    const k = this.kindOf(o);
    if (!k) return 0;
    const fl = this.flock(k.file, k.size, k.parts, k.tall);
    if (!fl) return 0;
    // the models' fronts point south as they are stored; the game's facing 0 is north and turns clockwise
    const yaw = k.still ? (k.yaw || 0) : Math.PI - o.facing / 256 * Math.PI * 2 + (k.yaw || 0), turret = o.turret >= 0 && !k.air && !k.aims ? Math.PI - o.turret / 256 * Math.PI * 2 + (k.yaw || 0) : yaw;
    const up = k.air ? Math.max(0, o.turret) * 0.9 : 0, building = /MAKE$/.test(o.asset);
    fl.add(x, h + up, y, yaw, turret, k.air ? this.spin : 0, sideColor(o.owner, k.tint || 0, _col), building ? 0.25 + 0.75 * Math.min(1, o.frame / 20) : 1);
    if (k.smoke && !building) this.puff(x, h + fl.height, y);
    return fl.height + up;
  }

  /** A wall piece or a patch of crystal from the game's list of ground things. True if it was drawn as a body. */
  over(d, x, y, h) {
    const tib = /^TI\d/.test(d.asset), k = tib ? { file: 'tib', size: 6 + Math.min(11, d.frame) * 0.6 } : OVER[d.asset];
    if (!k) return false;
    const fl = this.flock(k.file, k.size, null, k.tall);
    if (!fl) return false;
    if (tib) { const r = d.cellX * 5 + d.cellY * 3; for (let i = 0; i < 3; i++) fl.add(x + 12 + Math.sin(r + i * 2.1) * 7, h, y + 12 + Math.cos(r + i * 2.1) * 7, r + i, 0, 0, _col.setRGB(0.3, 1.0, 0.28)); }
    // a wall's frame says which neighbours it joins: bit 0 north, 1 east, 2 south, 3 west
    else fl.add(x + 12, h, y + 12, (d.frame & 5) && !(d.frame & 10) ? Q : 0, 0, 0, _col.setHex(0xffffff));
    return true;
  }

  /** Smoke from a working chimney: grey puffs that rise, drift and thin out. */
  puff(x, y, z) {
    if (Math.random() > this.dt * 5) return;
    const mesh = new THREE.Mesh(_ball, new THREE.MeshBasicMaterial({ color: 0x9a9a96, transparent: true, opacity: 0.4, depthWrite: false, clippingPlanes: this.clip }));
    mesh.position.set(x, y, z); mesh.scale.setScalar(2);
    this.scene.add(mesh); this.smoke.push({ mesh, life: 4 });
  }

  kindOf(o) { return KINDS[o.name] || null; }

  /** A thing that was there last step and is not now, with no strength left: it comes apart. */
  burst(x, y, h, big) {
    for (let i = 0; i < (big ? 14 : 6); i++) {
      const a = Math.random() * 6.283, v = 20 + Math.random() * (big ? 70 : 40), s = 0.8 + Math.random() * (big ? 2.4 : 1.2);
      const mesh = new THREE.Mesh(_box, new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(0.08, 0.15, 0.12 + Math.random() * 0.2), roughness: 0.9, clippingPlanes: this.clip }));
      mesh.scale.set(s, s * (0.4 + Math.random()), s * (0.6 + Math.random())); mesh.position.set(x, h + 3, y); mesh.castShadow = true;
      this.scene.add(mesh);
      this.debris.push({ mesh, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 40 + Math.random() * 60, wx: Math.random() * 12 - 6, wz: Math.random() * 12 - 6, life: 6 });
    }
  }

  /** ground(x, y): the land's height */
  end(ground) {
    for (const f of this.flocks.values()) if (f) f.end();
    for (const [key, m] of this.men) if (!this.used.has(key)) { this.scene.remove(m.holder); m.body.traverse((q) => { if (q.isMesh) q.material.dispose(); }); this.men.delete(key); }
    const dt = this.dt;
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i], p = d.mesh.position;
      d.vy -= 220 * dt; p.x += d.vx * dt; p.y += d.vy * dt; p.z += d.vz * dt; d.mesh.rotation.x += d.wx * dt; d.mesh.rotation.z += d.wz * dt;
      const g = ground(p.x, p.z) + 0.5;
      if (p.y < g) { p.y = g; d.vy = -d.vy * 0.35; d.vx *= 0.6; d.vz *= 0.6; d.wx *= 0.5; d.wz *= 0.5; if (Math.abs(d.vy) < 8) d.vy = 0; }
      d.life -= dt;
      if (d.life <= 0) { this.scene.remove(d.mesh); d.mesh.material.dispose(); this.debris.splice(i, 1); }
    }
    for (let i = this.smoke.length - 1; i >= 0; i--) {
      const p = this.smoke[i]; p.life -= dt; p.mesh.position.y += 9 * dt; p.mesh.position.x += 4 * dt; p.mesh.scale.multiplyScalar(1 + 0.5 * dt); p.mesh.material.opacity = 0.4 * Math.max(0, p.life / 4);
      if (p.life <= 0) { this.scene.remove(p.mesh); p.mesh.material.dispose(); this.smoke.splice(i, 1); }
    }
  }

  reset() { for (const [, m] of this.men) this.scene.remove(m.holder); this.men.clear(); for (const d of this.debris) this.scene.remove(d.mesh); this.debris.length = 0; for (const p of this.smoke) this.scene.remove(p.mesh); this.smoke.length = 0; }
}
const _box = new THREE.BoxGeometry(1, 1, 1), _ball = new THREE.SphereGeometry(1, 8, 6);
export { KINDS };
