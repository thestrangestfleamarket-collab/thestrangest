// bakes FOURTH & LONG's recorded moves: node tools/football-moves.mjs [folder with UAL1_Standard.glb and UAL2_Standard.glb]  ->  data/football/moves.json
// Quaternius' Universal Animation Library 1 and 2 (CC0; fetched from the mirror tools/chess-creatures.py names when the folder is not given), each clip put onto the Rocketbox body's own bones (data/sniper/p/Male_Adult_08.glb):
// every bone is turned as the library's bone turns from its rest, after the body's rest limb is laid along the library's, and the hips carried at the body's own leg length.
import * as THREE from 'three';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { execFileSync } from 'child_process';

const MIRROR = 'https://media.githubusercontent.com/media/series-ai/jam-ready-assets/main/', LIBS = ['quaternius-universal-animation-library/3D/characters/UAL1_Standard.glb', 'quaternius-universal-animation-library-2/3D/characters/UAL2_Standard.glb'];
// ours: [the library's clip, loops, from second, to second, how much of the hips' travel over the ground is kept (the game moves the man itself)]
const CLIPS = { sprint: ['Sprint_Loop', 1], jog: ['Jog_Fwd_Loop', 1], fall: ['Death01', 0, 0, 0, 0.4], knock: ['Hit_Knockback', 0, 0, 0, 0.35], hitc: ['Hit_Chest', 0], lunge: ['Shield_Dash', 0, 0, 0, 0.3], dive: ['Roll', 0], slide: ['Slide_Start', 0, 0, 0, 0.3], jump: ['Jump_Start', 0], land: ['Jump_Land', 0], air: ['Jump_Loop', 1],
  throw: ['OverhandThrow', 0], block: ['Push_Loop', 1], stiff: ['Punch_Cross', 0], getup: ['LayToIdle', 0], cheer: ['Dance_Loop', 1], ready: ['Crouch_Idle_Loop', 1], creep: ['Crouch_Fwd_Loop', 1], carry: ['Walk_Carry_Loop', 1] };
const MAP = { pelvis: 'Bip01 Pelvis', spine_01: 'Bip01 Spine', spine_02: 'Bip01 Spine1', spine_03: 'Bip01 Spine2', neck_01: 'Bip01 Neck', Head: 'Bip01 Head' };
for (const [s, S] of [['l', 'L'], ['r', 'R']]) Object.assign(MAP, { ['clavicle_' + s]: `Bip01 ${S} Clavicle`, ['upperarm_' + s]: `Bip01 ${S} UpperArm`, ['lowerarm_' + s]: `Bip01 ${S} Forearm`, ['hand_' + s]: `Bip01 ${S} Hand`, ['thigh_' + s]: `Bip01 ${S} Thigh`, ['calf_' + s]: `Bip01 ${S} Calf`, ['foot_' + s]: `Bip01 ${S} Foot`, ['ball_' + s]: `Bip01 ${S} Toe0` });
// the bone each limb points at (source names); a bone not here keeps the body's facing only
const AIM = { spine_01: 'spine_02', spine_02: 'spine_03', spine_03: 'neck_01', neck_01: 'Head' };
for (const s of ['l', 'r']) Object.assign(AIM, { ['clavicle_' + s]: 'upperarm_' + s, ['upperarm_' + s]: 'lowerarm_' + s, ['lowerarm_' + s]: 'hand_' + s, ['thigh_' + s]: 'calf_' + s, ['calf_' + s]: 'foot_' + s, ['foot_' + s]: 'ball_' + s });
const FPS = 20;

function glb(file) {
  const b = fs.readFileSync(file), n = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + n).toString()), bin = b.subarray(20 + n + 8), nodes = json.nodes;
  nodes.forEach((nd, i) => { nd.i = i; for (const c of nd.children || []) nodes[c].parent = i; });
  const acc = (i) => { const a = json.accessors[i], v = json.bufferViews[a.bufferView], size = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type]; if (a.componentType !== 5126) throw new Error('not floats'); return new Float32Array(bin.buffer, bin.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0), a.count * size).slice(); };
  return { json, nodes, acc, byName: Object.fromEntries(nodes.map(n => [n.name, n])) };
}
const V = () => new THREE.Vector3(), Qn = () => new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);
// every node's world matrix for a pose: pose[i] = { t, r, s } where it differs from rest
function world(g, pose = {}) {
  const out = [], m = new THREE.Matrix4(), go = (i, parent) => { const n = g.nodes[i], p = pose[i] || {}, t = p.t || n.translation || [0, 0, 0], r = p.r || n.rotation || [0, 0, 0, 1], s = p.s || n.scale || [1, 1, 1];
    m.compose(new THREE.Vector3(...t), new THREE.Quaternion(...r), new THREE.Vector3(...s)); out[i] = parent ? parent.clone().multiply(m) : m.clone(); for (const c of n.children || []) go(c, out[i]); };
  g.nodes.forEach(n => { if (n.parent === undefined) go(n.i, null); }); return out;
}
const rot = (m) => { const q = Qn(); m.decompose(V(), q, V()); return q; }, pos = (m) => V().setFromMatrixPosition(m);
function sample(times, vals, size, t, out) {
  let i = 0; while (i < times.length - 2 && times[i + 1] < t) i++; const a = times[i], b = times[Math.min(i + 1, times.length - 1)], u = b > a ? Math.min(1, Math.max(0, (t - a) / (b - a))) : 0, j = Math.min(i + 1, times.length - 1);
  if (size === 4) { const qa = new THREE.Quaternion().fromArray(vals, i * 4), qb = new THREE.Quaternion().fromArray(vals, j * 4); return qa.slerp(qb, u).toArray(); }
  return [0, 1, 2].map(k => vals[i * 3 + k] + (vals[j * 3 + k] - vals[i * 3 + k]) * u);
}

const dir = process.argv[2] || path.join(os.tmpdir(), 'ual'); fs.mkdirSync(dir, { recursive: true });
const libs = LIBS.map(u => { const f = path.join(dir, path.basename(u)); if (!fs.existsSync(f)) execFileSync('curl', ['-sL', '--fail', '-o', f, MIRROR + u]); return glb(f); });
const T = glb('data/sniper/p/Male_Adult_08.glb'), S0 = libs[0], Tw = world(T), Sw = world(S0);
const sName = (g, n) => g.byName[n], tOf = (n) => T.byName[MAP[n]];
// facing: the way the toes point
const fwd = (W, g, foot, toe) => { const v = V(); for (const s of [0, 1]) v.add(pos(W[g.byName[toe[s]].i])).sub(pos(W[g.byName[foot[s]].i])); v.y = 0; return v.normalize(); };
const fS = fwd(Sw, S0, ['foot_l', 'foot_r'], ['ball_l', 'ball_r']), fT = fwd(Tw, T, ['Bip01 L Foot', 'Bip01 R Foot'], ['Bip01 L Toe0', 'Bip01 R Toe0']), Y = Qn().setFromUnitVectors(fS, fT), Yi = Y.clone().invert();
const k = pos(Tw[T.byName['Bip01 Pelvis'].i]).y / pos(Sw[S0.byName.pelvis.i]).y, side = pos(Sw[S0.byName.upperarm_l.i]).applyQuaternion(Y).x * pos(Tw[T.byName['Bip01 L UpperArm'].i]).x;
if (side < 0) throw new Error('left and right are crossed');
// each body bone at rest, turned so its limb lies as the library's does
const base = {}; for (const s in MAP) { const t = tOf(s), q = rot(Tw[t.i]); if (AIM[s]) { const dS = pos(Sw[sName(S0, AIM[s]).i]).sub(pos(Sw[sName(S0, s).i])).normalize().applyQuaternion(Y), dT = pos(Tw[tOf(AIM[s]).i]).sub(pos(Tw[t.i])).normalize(); q.premultiply(Qn().setFromUnitVectors(dT, dS)); } base[s] = q; }
const order = []; (function walk(i) { order.push(i); for (const c of T.nodes[i].children || []) walk(c); })(T.nodes.find(n => n.parent === undefined && (n.children || []).length && !n.mesh).i);
const tRev = Object.fromEntries(Object.entries(MAP).map(([s, t]) => [T.byName[t].i, s])), bones = Object.values(MAP), pel = T.byName['Bip01 Pelvis'], pelParentInv = Tw[pel.parent].clone().invert();
const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64'), out = { fps: FPS, bones: bones.map(n => n.replace(/ /g, '_')), clips: {} };
for (const [name, [src, loop, from, to, keep = 1]] of Object.entries(CLIPS)) {
  const g = libs.find(l => l.json.animations.some(a => a.name === src)); if (!g) throw new Error('no clip ' + src); const an = g.json.animations.find(a => a.name === src), rest = world(g), restQ = {}; for (const s in MAP) restQ[s] = rot(rest[g.byName[s].i]);
  const ch = an.channels.map(c => ({ node: c.target.node, path: c.target.path, t: g.acc(an.samplers[c.sampler].input), v: g.acc(an.samplers[c.sampler].output) })), end = Math.max(...ch.map(c => c.t[c.t.length - 1])), t0 = from || 0, t1 = to || end, n = Math.max(2, Math.round((t1 - t0) * FPS) + 1);
  const q = new Int16Array(n * bones.length * 4), p = []; let first = null;
  for (let f = 0; f < n; f++) { const t = t0 + (t1 - t0) * f / (n - 1), pose = {}; for (const c of ch) { const key = c.path === 'rotation' ? 'r' : c.path === 'translation' ? 't' : 's'; (pose[c.node] ||= {})[key] = sample(c.t, c.v, key === 'r' ? 4 : 3, t); }
    const W = world(g, pose), wq = [], want = {}; for (const s in MAP) want[s] = rot(W[g.byName[s].i]).multiply(restQ[s].clone().invert()).premultiply(Y).multiply(Yi).multiply(base[s]);   // the library's turn from rest, in the body's facing, on the body's bone
    for (const i of order) { const nd = T.nodes[i], par = nd.parent !== undefined && wq[nd.parent] ? wq[nd.parent] : rot(Tw[nd.parent ?? i]), s = tRev[i];
      if (s) { wq[i] = want[s]; const l = par.clone().invert().multiply(want[s]); if (l.w < 0) { l.x = -l.x; l.y = -l.y; l.z = -l.z; l.w = -l.w; } const o = (f * bones.length + bones.indexOf(nd.name)) * 4; q[o] = Math.round(l.x * 32767); q[o + 1] = Math.round(l.y * 32767); q[o + 2] = Math.round(l.z * 32767); q[o + 3] = Math.round(l.w * 32767); }
      else wq[i] = nd.parent === undefined ? rot(Tw[i]) : par.clone().multiply(new THREE.Quaternion(...(nd.rotation || [0, 0, 0, 1]))); }
    const pw = pos(W[g.byName.pelvis.i]).sub(pos(W[g.byName.root.i]).setY(0)); if (f === 0) first = pw.clone(); pw.x = first.x + (pw.x - first.x) * keep; pw.z = first.z + (pw.z - first.z) * keep; const pp = pw.applyQuaternion(Y).multiplyScalar(k).applyMatrix4(pelParentInv); p.push(+pp.x.toFixed(2), +pp.y.toFixed(2), +pp.z.toFixed(2)); }
  out.clips[name] = { src, loop, dur: +(t1 - t0).toFixed(3), n, q: b64(q), p }; console.log(name.padEnd(8), src.padEnd(18), (t1 - t0).toFixed(2) + ' s', n, 'frames');
}
fs.mkdirSync('data/football', { recursive: true }); fs.writeFileSync('data/football/moves.json', JSON.stringify(out)); console.log('data/football/moves.json', fs.statSync('data/football/moves.json').size, 'bytes');
