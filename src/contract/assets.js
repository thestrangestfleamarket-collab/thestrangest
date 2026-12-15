// CONTRACT's files: COLD BORE's photographed surfaces, props, people and sounds and HULL DOWN's pistol, copied by tools/contract.cjs into contract-assets/
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AV } from './config.js';

const BASE = 'contract-assets/';
export const TEX = ['asphalt_02', 'concrete_floor_02', 'container_side', 'corrugated_iron', 'painted_concrete', 'wood_floor_deck', 'brick_wall_001'];
export const MODELS = ['pistol', 'barrel_01', 'wooden_crate_02', 'old_military_crate', 'propane_tank', 'covered_car', 'concrete_road_barrier', 'street_lamp_01', 'metal_trash_can', 'ocean_buoy', 'old_tyre', 'metal_jerrycan_green', 'cardboard_box_01'];
export const PEOPLE = [AV.target, ...AV.hitman];
export const MOVES = ['idle', 'walk', 'run', 'crouch'];
export const SOUNDS = ['shot', 'shot_far', 'impact', 'dry', 'mag_in', 'mag_out', 'sea', 'wind'];
const FACE = /Eye|Jaw|lip|Tongue|Mouth|Masseter|Caninus|Cheek|Nose|Finger|Toe|Footsteps|Nub/i;
export const A = { tex: {}, m: {}, p: {}, clip: {}, snd: {}, ok: false };

export async function loadAssets(onProgress) {
  const tl = new THREE.TextureLoader(), gl = new GLTFLoader();
  let done = 0; const total = TEX.length * 3 + MODELS.length + PEOPLE.length + MOVES.length + SOUNDS.length, tick = () => onProgress && onProgress(++done / total);
  const tex = (url, srgb) => tl.loadAsync(BASE + url).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; tick(); return t; });
  const jobs = [];
  for (const s of TEX) { A.tex[s] = {}; jobs.push(tex('tex/' + s + '_d.jpg', true).then((t) => { A.tex[s].d = t; }), tex('tex/' + s + '_n.jpg').then((t) => { A.tex[s].n = t; }), tex('tex/' + s + '_a.jpg').then((t) => { A.tex[s].a = t; })); }
  for (const m of MODELS) jobs.push(gl.loadAsync(BASE + 'm/' + m + '.glb').then((g) => { g.scene.traverse((q) => { if (q.isMesh) { q.castShadow = true; q.receiveShadow = true; } }); A.m[m] = g.scene; tick(); }));
  // each avatar sized to 1.76 m, standing on the ground, facing +Z (as COLD BORE does)
  for (const n of PEOPLE) jobs.push(gl.loadAsync(BASE + 'p/' + n + '.glb').then((g) => {
    g.scene.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g.scene);
    g.scene.traverse((m) => { if (m.isMesh && m.material.transparent) { m.material.transparent = false; m.material.alphaTest = 0.4; } });
    A.p[n] = { scene: g.scene, fit: 1.76 / (b.max.y - b.min.y) }; tick(); }));
  // each motion kept as the bones' turns and the hips' rise, its walk held in place
  for (const c of MOVES) jobs.push(gl.loadAsync(BASE + 'p/a_m_' + c + '.glb').then((g) => {
    const clip = g.animations[0], keep = [];
    for (const t of clip.tracks) {
      if (FACE.test(t.name)) continue;
      if (t.name.endsWith('.quaternion')) keep.push(t);
      else if (/Pelvis\.position$/.test(t.name)) { const v = t.values, n = v.length / 3; for (let a = 0; a < 3; a++) { const d = v[(n - 1) * 3 + a] - v[a]; if (Math.abs(d) > 8) for (let i = 0; i < n; i++) v[i * 3 + a] = v[a] + (v[i * 3 + a] - v[a] - d * i / (n - 1)); } keep.push(t); }
    }
    clip.tracks = keep; clip.name = c; A.clip[c] = clip; tick(); }));
  for (const s of SOUNDS) jobs.push(fetch(BASE + 'snd/' + s + '.mp3').then((r) => r.arrayBuffer()).then((b) => { A.snd[s] = b; tick(); }));
  const res = await Promise.allSettled(jobs), bad = res.filter((r) => r.status === 'rejected');
  if (bad.length) { console.error('CONTRACT: ' + bad.length + ' files did not load', bad[0].reason); throw new Error('Some of the game\'s files did not load. Reload the page to try again.'); }
  A.ok = true;
}

// a photographed surface as a lit material; rep = metres one picture covers
export function surface(slug, o = {}) {
  const t = A.tex[slug];
  return new THREE.MeshStandardMaterial({ map: t.d, normalMap: t.n, roughnessMap: t.a, metalness: o.metal || 0, roughness: o.rough ?? 1, color: o.color ?? 0xffffff, side: o.side ?? THREE.FrontSide });
}
