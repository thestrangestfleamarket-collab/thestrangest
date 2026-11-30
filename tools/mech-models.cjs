// bakes the models CINDERSTRIDE borrows from the other games: node tools/mech-models.cjs  ->  data/mech/models.bin
// Each GLB is flattened to plain triangles with one colour a corner (its picture sampled where the corner lies), thinned to a few
// thousand triangles, and stood on the ground with its longest ground side 1. The page draws them with Cinderwatch's own material,
// so nothing of the original's pictures or shading is kept. Credits: docs/mech-credits.md.
const fs = require('fs'), path = require('path'), sharp = require('sharp'), { MeshoptSimplifier } = require('meshoptimizer');
const ROOT = path.join(__dirname, '..'), T = 'data/tank/m/', W = 'data/war/m/', S = 'data/sniper/m/', SP = 'data/space/m/';
// name, file, triangles kept, parts (node name prefixes that become their own piece)
const LIST = [
  ['tank', T + 'ally.glb', 2600, ['turret']], ['tank2', T + 'foe.glb', 2600, ['turret']], ['truck', T + 'truck.glb', 1800], ['wreck', T + 'wreck.glb', 1800], ['cars', T + 'cars.glb', 1600],
  ['van', T + 'van.glb', 1200], ['tractor', T + 'tractor.glb', 1200], ['trabant', T + 'trabant.glb', 1000],
  ['barn', T + 'barn.glb', 1400], ['h6', T + 'h6.glb', 1200], ['h9', T + 'h9.glb', 1400], ['shop', T + 'shop.glb', 1400], ['cottage', T + 'cottage.glb', 1000], ['villa', T + 'villa.glb', 1200],
  ['mill', T + 'mill.glb', 1400], ['works', T + 'works.glb', 1600], ['church', T + 'church.glb', 2000], ['watertower', T + 'watertower.glb', 1400], ['silos', T + 'silos.glb', 1400],
  ['stacks', T + 'stacks.glb', 1200], ['mast', T + 'mast.glb', 1200], ['pylon', T + 'pylon.glb', 1000],
  ['brokenwall', T + 'brokenwall.glb', 700], ['rubble', T + 'rubble.glb', 800], ['stonewall', T + 'stonewall.glb', 900], ['sandbags', T + 'sandbags.glb', 600], ['hedgehog', T + 'hedgehog.glb', 300],
  ['rocks', T + 'rocks.glb', 800], ['crag', T + 'crag.glb', 1000], ['deadtree', T + 'deadtree.glb', 900],
  ['gun', W + 'gun.glb', 2000], ['sam', W + 'sam.glb', 1600], ['gtwr', W + 'gtwr.glb', 1400], ['atwr', W + 'atwr.glb', 1200], ['pyle', W + 'pyle.glb', 1600], ['hand', W + 'hand.glb', 1400],
  ['fact', W + 'fact.glb', 2000], ['weap', W + 'weap.glb', 1800], ['fix', W + 'fix.glb', 1600], ['tmpl', W + 'tmpl.glb', 1800], ['hpad', W + 'hpad.glb', 800], ['proc', W + 'proc.glb', 1600],
  ['silo', W + 'silo.glb', 1200], ['nuke', W + 'nuke.glb', 1400], ['obli', W + 'obli.glb', 800], ['brik', W + 'brik.glb', 300], ['tib', W + 'tib.glb', 700], ['apc', W + 'apc.glb', 1600],
  ['arty', W + 'arty.glb', 1800], ['mlrs', W + 'mlrs.glb', 1800], ['harv', W + 'harv.glb', 1600], ['jeep', W + 'jeep.glb', 1400],
  ['chopper', S + 'chopper.glb', 1400, ['rotor']], ['barrier', S + 'concrete_road_barrier.glb', 300], ['turret2', SP + 'turret.glb', 1800],
];

const CT = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function readGlb(file) {
  const b = fs.readFileSync(path.join(ROOT, file)), jl = b.readUInt32LE(12), json = JSON.parse(b.slice(20, 20 + jl).toString('utf8')), bin = b.slice(20 + jl + 8);
  const acc = i => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView], [K, sz] = CT[a.componentType], n = NC[a.type], st = v.byteStride || sz * n, o0 = (v.byteOffset || 0) + (a.byteOffset || 0), out = new Float32Array(a.count * n);
    const dv = new DataView(bin.buffer, bin.byteOffset + o0), rd = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
    const norm = a.normalized ? { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType] : 0;
    for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) { const x = dv[rd](i * st + k * sz, true); out[i * n + k] = norm ? x / norm : x; }
    return out;
  };
  const img = i => { const im = json.images[i], v = json.bufferViews[im.bufferView]; return bin.slice(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength); };
  return { json, acc, img };
}
const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
function local(n) {
  if (n.matrix) return n.matrix;
  const t = n.translation || [0, 0, 0], q = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1], [x, y, z, w] = q;
  return [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
    2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1];
}

async function bake([name, file, keep, parts]) {
  const { json, acc, img } = readGlb(file), tex = new Map(), N = 48;
  const picture = async i => {
    if (i === undefined) return null; if (tex.has(i)) return tex.get(i);
    const src = json.textures[i].source; let p = null;
    try { p = await sharp(img(src)).resize(N, N, { fit: 'fill' }).ensureAlpha().raw().toBuffer(); } catch (e) { p = null; }
    tex.set(i, p); return p;
  };
  const groups = new Map();            // part -> { pos: [], col: [] } as loose triangles
  const walk = async (ni, M, part) => {
    const n = json.nodes[ni], m = mul(M, local(n));
    if (parts) for (const p of parts) if ((n.name || '').toLowerCase().startsWith(p)) part = p;
    if (n.mesh !== undefined) for (const pr of json.meshes[n.mesh].primitives) {
      if (pr.mode !== undefined && pr.mode !== 4) continue; if (pr.attributes.POSITION === undefined) continue;
      const P = acc(pr.attributes.POSITION), U = pr.attributes.TEXCOORD_0 !== undefined ? acc(pr.attributes.TEXCOORD_0) : null, I = pr.indices !== undefined ? acc(pr.indices) : null;
      const mat = pr.material !== undefined ? json.materials[pr.material] : {}, pbr = mat.pbrMetallicRoughness || {}, sg = mat.extensions && mat.extensions.KHR_materials_pbrSpecularGlossiness;
      const f = (sg && sg.diffuseFactor) || pbr.baseColorFactor || [1, 1, 1, 1], ti = sg && sg.diffuseTexture ? sg.diffuseTexture.index : pbr.baseColorTexture ? pbr.baseColorTexture.index : undefined;
      const pic = await picture(ti), cut = mat.alphaMode === 'MASK' || mat.alphaMode === 'BLEND';
      const lin = c => { c /= 255; return c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); };
      const at = v => {
        if (!pic || !U) return [f[0], f[1], f[2], f[3]];
        const u = U[v * 2] - Math.floor(U[v * 2]), w = U[v * 2 + 1] - Math.floor(U[v * 2 + 1]), o = (Math.min(N - 1, Math.floor(w * N)) * N + Math.min(N - 1, Math.floor(u * N))) * 4;
        return [lin(pic[o]) * f[0], lin(pic[o + 1]) * f[1], lin(pic[o + 2]) * f[2], pic[o + 3] / 255 * f[3]];
      };
      let g = groups.get(part); if (!g) groups.set(part, g = { pos: [], col: [] });
      const cnt = I ? I.length : P.length / 3;
      for (let t = 0; t + 2 < cnt; t += 3) {
        const vs = [0, 1, 2].map(k => I ? I[t + k] : t + k), cs = vs.map(at);
        if (cut && (cs[0][3] + cs[1][3] + cs[2][3]) / 3 < .5) continue;
        for (let k = 0; k < 3; k++) { const v = vs[k], x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]; g.pos.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]); g.col.push(cs[k][0], cs[k][1], cs[k][2]); }
      }
    }
    for (const c of n.children || []) await walk(c, m, part);
  };
  const I4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const r of json.scenes[json.scene || 0].nodes) await walk(r, I4, 'body');
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], total = 0;
  for (const g of groups.values()) { total += g.pos.length / 9; for (let i = 0; i < g.pos.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], g.pos[i + k]); hi[k] = Math.max(hi[k], g.pos[i + k]); } }
  const k = 1 / Math.max(hi[0] - lo[0], hi[2] - lo[2]), cx = (lo[0] + hi[0]) / 2, cz = (lo[2] + hi[2]) / 2, out = [];
  for (const [part, g] of groups) {
    const n = g.pos.length / 3, key = new Map(), remap = new Uint32Array(n), vp = [], vc = [], cn = [];
    for (let i = 0; i < n; i++) {
      const x = (g.pos[i * 3] - cx) * k, y = (g.pos[i * 3 + 1] - lo[1]) * k, z = (g.pos[i * 3 + 2] - cz) * k, h = Math.round(x * 4000) + '_' + Math.round(y * 4000) + '_' + Math.round(z * 4000);
      let j = key.get(h); if (j === undefined) { j = vp.length / 3; key.set(h, j); vp.push(x, y, z); vc.push(0, 0, 0); cn.push(0); }
      remap[i] = j; vc[j * 3] += g.col[i * 3]; vc[j * 3 + 1] += g.col[i * 3 + 1]; vc[j * 3 + 2] += g.col[i * 3 + 2]; cn[j]++;
    }
    for (let j = 0; j < cn.length; j++) { vc[j * 3] /= cn[j]; vc[j * 3 + 1] /= cn[j]; vc[j * 3 + 2] /= cn[j]; }
    let idx = remap; const want = Math.max(60, Math.round(keep * (n / 3) / total)) * 3;
    if (idx.length > want) { const r = MeshoptSimplifier.simplify(idx, new Float32Array(vp), 3, want, .05); idx = r[0]; if (idx.length > want * 1.5) idx = MeshoptSimplifier.simplifySloppy(idx, new Float32Array(vp), 3, want, .1)[0]; }
    const tp = [], tc = [];
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t + 1], c = idx[t + 2]; if (a === b || b === c || a === c) continue;
      for (const v of [a, b, c]) tp.push(vp[v * 3], vp[v * 3 + 1], vp[v * 3 + 2]);
      for (let q = 0; q < 3; q++) tc.push((vc[a * 3 + q] + vc[b * 3 + q] + vc[c * 3 + q]) / 3);
    }
    out.push({ part, tp, tc });
  }
  return { name, dim: [(hi[0] - lo[0]) * k, (hi[1] - lo[1]) * k, (hi[2] - lo[2]) * k], parts: out, from: total };
}

(async () => {
  await MeshoptSimplifier.ready;
  const index = {}, bufs = []; let off = 0;
  for (const row of LIST) {
    if (!fs.existsSync(path.join(ROOT, row[1]))) { console.log('missing', row[1]); continue; }
    const m = await bake(row), e = index[m.name] = { dim: m.dim.map(x => +x.toFixed(4)), parts: {} }; let nt = 0;
    for (const p of m.parts) {
      const n = p.tp.length / 9, pos = new Int16Array(n * 9), col = new Uint8Array(n * 3);
      for (let i = 0; i < n * 9; i++) pos[i] = Math.max(-32767, Math.min(32767, Math.round(p.tp[i] * 8000)));          // 1/8000 of the longest ground side; up to 4 high
      for (let i = 0; i < n * 3; i++) col[i] = Math.max(0, Math.min(255, Math.round(Math.sqrt(p.tc[i]) * 255)));     // linear colour, square-rooted to keep the darks
      e.parts[p.part] = [off, n]; const a = Buffer.from(pos.buffer), b = Buffer.from(col.buffer), pad = Buffer.alloc((4 - (a.length + b.length) % 4) % 4);
      bufs.push(a, b, pad); off += a.length + b.length + pad.length; nt += n;
    }
    console.log(m.name.padEnd(11), String(m.from).padStart(7), '->', String(nt).padStart(5), 'triangles', m.dim.map(x => x.toFixed(2)).join(' x '));
  }
  let js = Buffer.from(JSON.stringify(index)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]);
  const head = Buffer.alloc(8); head.write('MECH', 0); head.writeUInt32LE(js.length, 4);
  fs.mkdirSync(path.join(ROOT, 'data/mech'), { recursive: true });
  const all = Buffer.concat([head, js, ...bufs]); fs.writeFileSync(path.join(ROOT, 'data/mech/models.bin'), all); console.log('data/mech/models.bin', all.length, 'bytes');
})();
