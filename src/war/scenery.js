// WAR TABLE: what the land carries beyond the game's own things, for the eye only and never in a unit's way: boulders and crags on the rock no one can cross, young trees and dead ones on open ground far from roads, and birds that wheel over the table
import * as THREE from 'three';
import { CELL } from './engine.js';

const ROCKS = [{ file: 'rocks', size: 26, tall: 16 }, { file: 'crag', size: 30, tall: 26 }, { file: 'rocks', size: 16, tall: 10 }];
const YOUNG = [{ file: 'tree_fir_lo', size: 8, tall: 12 }, { file: 'tree_birch_lo', size: 8, tall: 11 }, { file: 'tree_spruce_lo', size: 7, tall: 10 }, { file: 'deadtree', size: 12, tall: 16 }];
const rnd = (x, y, k = 0) => { const s = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };

export class Scenery {
  /** land: {w, h, cells}; bodies: for its shared models; height(x, y); seen(cellX, cellY) with cells counted from the map's own corner */
  constructor(land, bodies, scene, clip) {
    this.bodies = bodies; this.items = [];
    const at = (x, y) => (x < 0 || y < 0 || x >= land.w || y >= land.h ? -1 : land.cells[y * land.w + x]);
    for (let y = 0; y < land.h; y++) for (let x = 0; x < land.w; x++) {
      const k = at(x, y), r = rnd(x, y);
      if (k === 3) {
        // rock: most cells carry a boulder, turned and sized by where they are
        if (r < 0.7) this.items.push({ ...ROCKS[Math.floor(rnd(x, y, 1) * ROCKS.length)], x: (x + 0.2 + rnd(x, y, 2) * 0.6) * CELL, y: (y + 0.2 + rnd(x, y, 3) * 0.6) * CELL, yaw: r * 20, cx: x, cy: y });
      } else if (k === 0 && r < 0.05) {
        // open ground: now and then a sapling or a dead tree, but not beside a road, the shore or a wall of rock, where units pass close
        let clear = true;
        for (let b = -1; b <= 1 && clear; b++) for (let a = -1; a <= 1; a++) if (at(x + a, y + b) !== 0) { clear = false; break; }
        if (clear) this.items.push({ ...YOUNG[Math.floor(rnd(x, y, 1) * YOUNG.length)], x: (x + 0.5) * CELL, y: (y + 0.5) * CELL, yaw: r * 90, cx: x, cy: y });
      }
    }
    // birds: a few, each two wings that beat, wheeling over the middle of the table (in the table's own space, so they stay over it as the map slides)
    const wing = new THREE.BufferGeometry();
    wing.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0.4, 0, 0, -0.4, 1.6, 0, 0]), 3)); wing.computeVertexNormals();
    const mat = new THREE.MeshBasicMaterial({ color: 0x1b1d1c, side: THREE.DoubleSide, clippingPlanes: clip });
    this.flock = new THREE.Group(); this.birds = [];
    for (let i = 0; i < 7; i++) {
      const b = new THREE.Group(), l = new THREE.Mesh(wing, mat), r = new THREE.Mesh(wing, mat); r.scale.x = -1; b.add(l, r); b.castShadow = true; l.castShadow = r.castShadow = true;
      this.flock.add(b); this.birds.push({ b, l, r, a: i * 0.9, rad: 0.18 + (i % 3) * 0.07, up: 0.17 + (i % 4) * 0.02, sp: 0.5 + (i % 3) * 0.12 });
    }
    scene.add(this.flock);
  }

  /** table: for the ground's height, what is seen and its size; dt in seconds */
  draw(table, dt) {
    for (const it of this.items) {
      if (!table.seen(it.cx + table.map.x, it.cy + table.map.y)) continue;
      const fl = this.bodies.flock(it.file, it.size, null, it.tall);
      if (fl) fl.add(it.x, table.height(it.x, it.y) - 0.6, it.y, it.yaw, 0, 0, _white);
    }
    const s = 0.012;
    for (const q of this.birds) {
      q.a += dt * q.sp;
      q.b.position.set(Math.cos(q.a) * q.rad * (table.width / 0.9), q.up, Math.sin(q.a) * q.rad * (table.depth / 0.9));
      q.b.rotation.set(0, -q.a, 0); q.b.scale.setScalar(s);
      const flap = Math.sin(q.a * 14) * 0.6; q.l.rotation.z = flap; q.r.rotation.z = -flap;
    }
  }

  dispose(scene) { scene.remove(this.flock); }
}
const _white = new THREE.Color(0xffffff);
