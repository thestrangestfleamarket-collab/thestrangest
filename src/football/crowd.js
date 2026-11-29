// FOURTH & LONG's crowd: every seat holds one of the same real people (COLD BORE's Rocketbox men and women, /sniper-assets/p/, each stood in a pose of its own motion, thinned, its pictures on one sheet). Near your eye they are their bodies, a draw a kind; farther off each is a card with a picture taken of that same body, all the cards one draw, so the stands look the same at every distance. Until they come the stands show STADIUM JAM's simple figure
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { thin } from './players.js';

const BASE = '/sniper-assets/p/', MEN = ['Male_Adult_08', 'Male_Adult_05', 'Male_Adult_03', 'Male_Adult_06'], WOMEN = ['Female_Adult_02', 'Female_Adult_01', 'Female_Adult_04'], FACE = /Eye|Jaw|Tongue/;
// one person, stood at a moment of a motion, as a plain mesh in metres with one picture
function person(src, clip, at, tall, o) {
  const body = SkeletonUtils.clone(src.scene), mixer = new THREE.AnimationMixer(body); if (clip) { const a = mixer.clipAction(clip); a.play(); mixer.setTime(at * clip.duration); } body.updateMatrixWorld(true);
  const meshes = []; body.traverse(m => { if (m.isSkinnedMesh) meshes.push(m); }); const cv = document.createElement('canvas'); cv.width = 512 * meshes.length; cv.height = 512; const g2 = cv.getContext('2d'), parts = [], v = new THREE.Vector3();
  meshes.forEach((m, k) => { const img = m.material.map && m.material.map.image; if (img) g2.drawImage(img, k * 512, 0, 512, 512); m.skeleton.update();
    let g = m.geometry.clone(); const P = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); P.setXYZ(i, v.x, v.y, v.z); uv.setX(i, (k + Math.min(0.999, Math.max(0.001, uv.getX(i)))) / meshes.length); }
    g.computeBoundingBox(); const b = g.boundingBox; g = thin(g, (b.max.x - b.min.x + b.max.y - b.min.y + b.max.z - b.min.z) / (o.fine || 34)); const out = new THREE.BufferGeometry(); out.setAttribute('position', g.attributes.position); out.setAttribute('uv', g.attributes.uv); out.setIndex(g.index); parts.push(out); });
  const geo = mergeGeometries(parts); geo.computeBoundingBox(); const bb = geo.boundingBox, k = tall / (bb.max.y - bb.min.y); geo.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2); geo.scale(k, k, k); geo.computeVertexNormals(); geo.computeBoundingSphere();
  const tex = new THREE.CanvasTexture(cv); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; return { geo, tex };
}
// seats: the stands' instanced figure (its matrices are the seats); U: the crowd's uTime and uEnergy; o.max how many real people at most, o.near how far (yards) they reach
export async function realCrowd(seats, U, o = {}) {
  const gl = new GLTFLoader(), max = o.max || 220, near = o.near || 42, lean = !!o.lean, names = lean ? [MEN[0], MEN[1], WOMEN[0]] : [...MEN, ...WOMEN];
  const [bodies, mi, fi] = await Promise.all([Promise.all(names.map(n => gl.loadAsync(BASE + n + '.glb'))), gl.loadAsync(BASE + 'a_m_idle.glb'), gl.loadAsync(BASE + 'a_f_idle.glb')]);
  const clipOf = (g) => { const c = g.animations[0]; c.tracks = c.tracks.filter(t => !FACE.test(t.name) && (t.name.endsWith('.quaternion') || /Pelvis\.position$/.test(t.name))); return c; }, cm = clipOf(mi), cf = clipOf(fi);
  const group = new THREE.Group(), kinds = [], bob = (m) => { m.onBeforeCompile = (s) => { s.uniforms.uTime = U.uTime; s.uniforms.uEnergy = U.uEnergy; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPh; uniform float uTime, uEnergy;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += uEnergy * 0.16 * abs(sin(uTime * (5.0 + aPh * 3.0) + aPh * 40.0)) * step(0.35, fract(aPh * 7.0 + uEnergy));'); }; m.customProgramCacheKey = () => 'fb-crowd'; return m; };
  bodies.forEach((b, bi) => { const woman = names[bi].startsWith('Female'); for (const at of lean ? [0.2] : [0.15, 0.7]) { const p = person(b, woman ? cf : cm, at, woman ? 1.66 : 1.79, o), per = Math.ceil(max / (names.length * (lean ? 1 : 2)) * 1.6);
    const m = new THREE.InstancedMesh(p.geo, bob(new THREE.MeshLambertMaterial({ map: p.tex, alphaTest: 0.5, side: THREE.DoubleSide })), per); m.geometry.setAttribute('aPh', new THREE.InstancedBufferAttribute(new Float32Array(per), 1)); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(m); kinds.push(m); } });
  const n = seats.count, M = o.matrices || seats.instanceMatrix.array, pos = new Float32Array(n * 3), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pv = new THREE.Vector3(), d = new THREE.Object3D(), last = new THREE.Vector3(1e9, 0, 0);
  const rot = new Float32Array(n * 5); for (let i = 0; i < n; i++) { m4.fromArray(M, i * 16); m4.decompose(pv, q, sc); pos[i * 3] = pv.x; pos[i * 3 + 1] = pv.y; pos[i * 3 + 2] = pv.z; rot[i * 5] = q.x; rot[i * 5 + 1] = q.y; rot[i * 5 + 2] = q.z; rot[i * 5 + 3] = q.w; rot[i * 5 + 4] = sc.x; }
  const kindOf = (i) => (i * 7 + (i >> 3)) % kinds.length;
  // a picture of each kind, from the front, on one sheet
  const R = o.renderer, CW = 128, CH = 256, rt = new THREE.WebGLRenderTarget(CW * kinds.length, CH, { depthBuffer: true }), sc2 = new THREE.Scene(), cam = new THREE.OrthographicCamera(-0.5, 0.5, 1.95, 0, 0.1, 10), was = [R.xr.enabled, R.getRenderTarget(), R.autoClear, R.shadowMap.enabled]; cam.position.set(0, 0, 4);
  sc2.add(new THREE.HemisphereLight(0xffffff, 0x8a8f86, 1.25)); { const l = new THREE.DirectionalLight(0xffffff, 1.5); l.position.set(0.5, 1.2, 1); sc2.add(l); }
  R.xr.enabled = false; R.shadowMap.enabled = false; R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.autoClear = false; R.clear(); kinds.forEach((m, k) => { const one = new THREE.Mesh(m.geometry, new THREE.MeshLambertMaterial({ map: m.material.map, alphaTest: 0.5, side: THREE.DoubleSide })); sc2.add(one); rt.viewport.set(k * CW, 0, CW, CH); R.setRenderTarget(rt); R.render(sc2, cam); sc2.remove(one); one.material.dispose(); });
  rt.viewport.set(0, 0, CW * kinds.length, CH); R.setRenderTarget(was[1]); R.xr.enabled = was[0]; R.autoClear = was[2]; R.shadowMap.enabled = was[3];
  const cg = new THREE.PlaneGeometry(1, 1.95).translate(0, 0.975, 0), cm2 = new THREE.MeshBasicMaterial({ map: rt.texture, alphaTest: 0.5 }), cards = new THREE.InstancedMesh(cg, cm2, n), aK = new Float32Array(n * 3);   // kind, phase, hidden
  cm2.onBeforeCompile = (s) => { s.uniforms.uTime = U.uTime; s.uniforms.uEnergy = U.uEnergy; s.uniforms.uKinds = { value: kinds.length };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aK; uniform float uTime, uEnergy, uKinds;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vec2((aK.x + uv.x) / uKinds, uv.y);')
      .replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); float sz = length((modelViewMatrix * instanceMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz) * (1.0 - step(0.5, aK.z));
        vec3 up = normalize((modelViewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); float hop = uEnergy * 0.16 * abs(sin(uTime * (5.0 + aK.y * 3.0) + aK.y * 40.0)) * step(0.35, fract(aK.y * 7.0 + uEnergy));
        mvPosition.xyz += up * (position.y + hop) * sz + vec3(position.x * sz, 0.0, 0.0); gl_Position = projectionMatrix * mvPosition;`); }; cm2.customProgramCacheKey = () => 'fb-cards';
  for (let i = 0; i < n; i++) { d.position.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); d.quaternion.identity(); d.scale.setScalar(rot[i * 5 + 4]); d.updateMatrix(); cards.setMatrixAt(i, d.matrix); aK[i * 3] = kindOf(i); aK[i * 3 + 1] = (i * 0.6180339) % 1; }
  const aKa = new THREE.InstancedBufferAttribute(aK, 3); cg.setAttribute('aK', aKa); cards.frustumCulled = false; group.add(cards); seats.visible = false; const eyeOff = new Uint8Array(n); let sideKey = '';
  let shown = [], t = 0; const pick = [];
  return { group, kinds, cards, get count() { return shown.length; },
    // eye: where you look from, in the stands' own space (yards); can(i): whether seat i's bank is drawn
    // eye: where you look from, in the stands' own space (yards); can(i): whether seat i's bank is drawn; sides: one word that changes when a bank is shown or hidden; level: how bright the cards are (the bodies are lit by the lamps themselves)
    update(dt, eye, can, sides = '', level = 1) { cm2.color.setScalar(level); t -= dt; if (sides === sideKey && t > 0 && eye.distanceToSquared(last) < 4) return; t = 0.6; last.copy(eye); sideKey = sides; pick.length = 0; const R2 = near * near;
      for (let i = 0; i < n; i++) { const ok = !can || can(i); aK[i * 3 + 2] = ok ? 0 : 1; if (!ok) continue; const dx = pos[i * 3] - eye.x, dy = pos[i * 3 + 1] - eye.y, dz = pos[i * 3 + 2] - eye.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < R2) pick.push(d2, i); }
      const idx = []; for (let k = 0; k < pick.length; k += 2) idx.push(k); idx.sort((a, b) => pick[a] - pick[b]); shown = []; for (const m of kinds) m.count = 0;
      for (let k = 0; k < idx.length && shown.length < max; k++) { const i = pick[idx[k] + 1], m = kinds[kindOf(i)]; if (m.count >= m.instanceMatrix.count) continue;
        d.position.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); d.quaternion.set(rot[i * 5], rot[i * 5 + 1], rot[i * 5 + 2], rot[i * 5 + 3]); d.scale.setScalar(rot[i * 5 + 4]); d.updateMatrix(); m.setMatrixAt(m.count, d.matrix); m.geometry.attributes.aPh.setX(m.count, (i * 0.6180339) % 1); m.count++; aK[i * 3 + 2] = 1; shown.push(i); }
      for (const m of kinds) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aPh.needsUpdate = true; } aKa.needsUpdate = true; } };
}
