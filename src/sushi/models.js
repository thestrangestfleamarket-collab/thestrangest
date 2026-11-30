// a model off the shelf (data/sushi/m), once per file, in the game's one cheap material; every copy shares it; strew: copies of one model stood about, all of them one drawing a material
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mat } from './ctx.js';
const gl = new GLTFLoader(), got = {}, src = {}, PLAIN = { trashbag: 0x30333a }; gl.setMeshoptDecoder(MeshoptDecoder);
// the file as it comes: its meshes by name (a car's body, paint and glass; a tree's wood and leaves)
export const raw = (file) => (src[file] ||= gl.loadAsync('/sushi-assets/m/' + file + '.glb').then((d) => { const out = {}; d.scene.updateMatrixWorld(true); d.scene.traverse((o) => { if (o.isMesh) { const g = o.geometry.clone().applyMatrix4(o.matrixWorld); out[o.name || o.material.name] = { geo: g, map: o.material.map || null, alpha: o.material.alphaTest > 0 || o.material.transparent }; } }); return out; }));
export const glb = (file, tint = 0xa8a8a8) => (got[file + tint] ||= gl.loadAsync('/sushi-assets/m/' + file + '.glb').then((d) => { d.scene.traverse((o) => { if (o.isMesh) { o.material = PLAIN[file] ? mat({ color: PLAIN[file], roughness: 0.45, emissive: 0x15171b }) : mat({ map: o.material.map, color: tint }); o.castShadow = false; o.userData.nopick = true; } }); return d.scene; }));
// the cars, put together by the build (tools/sushi.cjs): THE MARKET's own (owner, 30 Nov 2026: out of data/traffic.json, its street traffic, and data/cars.json, its cars to drive) and RAMEN's yellow cab and police cruiser (data/sushi/cars.json, tools/ramen-cars.py, in the traffic's form)
// each {size [wide, tall, long], r its wheel's radius, body(look) the coachwork, wheels [{g, at}] each about its hub, whole(look) both as one, glass or null}, in metres, wheels on y 0, nose along +x; a look swaps one of a model's colours for another as it is made ({ 'f5f6f7': 0xd8a032 }), as the market does
let carsP = null; const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const LOOK = { 'town-car': { d6d5d0: 0x17181b, c4c3bd: 0x222327 } }, ONLY = /BODY/, WHEEL = /^WHEEL/;
export const cars = () => (carsP ||= fetch('/sushi-assets/cars.json').then((r) => r.json()).then((D) => { const out = {}, col = new THREE.Color(), nose = (g) => { g.rotateY(Math.PI / 2); g.computeBoundingBox(); g.computeBoundingSphere(); return g; }, hub = (a) => [a[2], a[1], -a[0]];
  const whole = (P) => (look) => mergeGeometries([P.body(look), ...P.wheels.map((w) => w.g.clone().translate(w.at[0], w.at[1], w.at[2]))]);
  // the street traffic's: a part a mesh about its pivot, flat faces
  const tpart = (q, map, at) => { const Q = new Int16Array(b64(q.p).buffer), C = b64(q.c), b = q.b, P = new Float32Array(Q.length), F = new Float32Array(C.length);
    for (let i = 0; i < Q.length; i++) { const a = i % 3; P[i] = b[a] + (Q[i] + 32768) / 65535 * (b[a + 3] - b[a]) + (at ? q.at[a] : 0); }
    for (let i = 0; i < C.length; i += 3) { const t = map && map[(C[i] << 16 | C[i + 1] << 8 | C[i + 2]).toString(16).padStart(6, '0')]; if (t != null) col.setHex(t, THREE.SRGBColorSpace); else col.setRGB(C[i] / 255, C[i + 1] / 255, C[i + 2] / 255, THREE.SRGBColorSpace); F[i] = col.r; F[i + 1] = col.g; F[i + 2] = col.b; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(F, 3)); g.computeVertexNormals(); return g; };
  for (const [k, c] of Object.entries(D.traffic || {})) { const E = Object.entries(c.parts), W = E.filter(([n]) => WHEEL.test(n)), w0 = W[0] && W[0][1];
    const P = (out[k] = { size: c.size, glass: null, r: w0 ? (w0.b[4] - w0.b[1]) / 2 : 0.33, wheels: W.map(([, q]) => ({ g: nose(tpart(q)), at: hub(q.at) })),
      body: (look) => { const map = look || LOOK[k]; return nose(mergeGeometries(E.filter(([n]) => !WHEEL.test(n)).map(([n, q]) => tpart(q, map && ONLY.test(n) ? map : null, true)))); } }); P.whole = whole(P); }
  // the market's own: a part's groups (int16 points over its box, int8 normals, colours at gamma 2.2), one wheel set at each hub
  const gpart = (L) => mergeGeometries(L.map((q) => { const Q = new Int16Array(b64(q.p).buffer), N = new Int8Array(b64(q.n).buffer), C = b64(q.c), n = Q.length, P = new Float32Array(n), Nn = new Float32Array(n), F = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = i % 3; P[i] = Q[i] * q.s[a] + q.o[a]; Nn[i] = N[i] / 127; F[i] = Math.pow(C[i] / 255, 2.2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setAttribute('color', new THREE.BufferAttribute(F, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b64(q.i).buffer), 1)); return g.toNonIndexed(); }));
  for (const [k, c] of Object.entries(D.game || {})) { let made = null; const wl = nose(gpart(c.wheel)), wr = nose(gpart(c.wheel).rotateY(Math.PI));
    const P = (out[k] = { size: c.size, r: c.r, glass: c.glass && c.glass.length ? nose(gpart(c.glass)) : null, wheels: c.wheels.map((w, i) => ({ g: i === 1 || i === 3 ? wr : wl, at: hub(w) })), body: () => (made ||= nose(gpart(c.body))) }); P.whole = whole(P); }
  return out; }));
// spots: [x, y, z, turn, size]
export const strew = (parent, file, spots, tint, o = {}) => glb(file, tint).then((m) => { m.updateMatrixWorld(true); const by = new Map(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  m.traverse((c) => { if (!c.isMesh) return; for (const [x, y, z, ry, s] of spots) { M.compose(v.set(x, y, z), q.setFromEuler(e.set(0, ry || 0, 0)), sc.setScalar(s || 1)).multiply(c.matrixWorld); const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) if (c.geometry.attributes[k]) g.setAttribute(k, c.geometry.attributes[k].clone()); if (c.geometry.index) g.setIndex(c.geometry.index.clone()); g.applyMatrix4(M); if (!by.has(c.material)) by.set(c.material, []); by.get(c.material).push(g.index ? g.toNonIndexed() : g); } });
  const out = []; for (const [mt, gs] of by) { const mm = new THREE.Mesh(mergeGeometries(gs), mt); mm.userData.nopick = true; mm.castShadow = !!o.cast; mm.receiveShadow = true; if (o.cast) mm.layers.enable(2); parent.add(mm); out.push(mm); } return out; }).catch((e) => console.warn(file, e));
