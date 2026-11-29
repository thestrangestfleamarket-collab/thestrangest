// fetches and slims WAR TABLE's own models: node tools/war-models.cjs [name ...]  ->  data/war/m/*.glb (each model as it comes but for a display stand named in `drop`, its pictures made 512 px or less, JPEG unless they have see-through parts); the models as they come are kept in data/full/war/src/ (fetched when missing from Objaverse's copy of Sketchfab). Credits: docs/war-credits.md
const fs = require('fs'), path = require('path'), https = require('https'), sharp = require('sharp');
const ROOT = path.resolve(__dirname, '..'), HF = 'https://huggingface.co/datasets/allenai/objaverse/resolve/main/';
const LIST = JSON.parse(fs.readFileSync(path.join(__dirname, 'war-models.json'), 'utf8'));
const get = (url, to) => new Promise((res, rej) => https.get(url, r => { if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) return get(new URL(r.headers.location, url).href, to).then(res, rej); if (r.statusCode !== 200) return rej(new Error(url + ' ' + r.statusCode)); const f = fs.createWriteStream(to); r.pipe(f); f.on('finish', () => f.close(res)); }).on('error', rej));

async function slim(buf, max, drop) {
  const jl = buf.readUInt32LE(12), json = JSON.parse(buf.subarray(20, 20 + jl).toString('utf8')), bin = buf.subarray(20 + jl + 8, 20 + jl + 8 + buf.readUInt32LE(20 + jl));
  for (const n of json.nodes || []) if (drop && drop.includes(n.mesh)) delete n.mesh;   // a model's own display stand
  const views = json.bufferViews || [], chunks = views.map(v => bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength));
  for (const img of json.images || []) {
    if (img.bufferView === undefined) continue;
    const src = sharp(chunks[img.bufferView]), meta = await src.metadata(), alpha = meta.hasAlpha && !(await src.stats()).isOpaque;
    const out = src.resize({ width: max, height: max, fit: 'inside', withoutEnlargement: true });
    chunks[img.bufferView] = alpha ? await out.png({ compressionLevel: 9 }).toBuffer() : await out.jpeg({ quality: 82 }).toBuffer();
    img.mimeType = alpha ? 'image/png' : 'image/jpeg';
  }
  let at = 0; const parts = [];
  views.forEach((v, i) => { const pad = (4 - at % 4) % 4; if (pad) { parts.push(Buffer.alloc(pad)); at += pad; } v.byteOffset = at; v.byteLength = chunks[i].length; parts.push(chunks[i]); at += chunks[i].length; });
  const pad = (4 - at % 4) % 4; if (pad) parts.push(Buffer.alloc(pad)); const nb = Buffer.concat(parts);
  json.buffers = [{ byteLength: nb.length }];
  let js = Buffer.from(JSON.stringify(json), 'utf8'); if (js.length % 4) js = Buffer.concat([js, Buffer.alloc(4 - js.length % 4, 0x20)]);
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + nb.length, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(js.length, 0); jh.writeUInt32LE(0x4e4f534a, 4); const bh = Buffer.alloc(8); bh.writeUInt32LE(nb.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, jh, js, bh, nb]);
}

(async () => {
  const only = process.argv.slice(2); fs.mkdirSync(path.join(ROOT, 'data/full/war/src'), { recursive: true }); fs.mkdirSync(path.join(ROOT, 'data/war/m'), { recursive: true });
  for (const [name, m] of Object.entries(LIST)) {
    if (only.length && !only.includes(name)) continue;
    const src = path.join(ROOT, 'data/full/war/src', name + '.glb');
    if (!fs.existsSync(src)) await get(HF + m.path, src);
    const out = await slim(fs.readFileSync(src), m.tex || 512, m.drop);
    fs.writeFileSync(path.join(ROOT, 'data/war/m', name + '.glb'), out);
    console.log(name.padEnd(8), (fs.statSync(src).size / 1e6).toFixed(1).padStart(5), 'MB ->', (out.length / 1024).toFixed(0).padStart(5), 'KB  ', m.title);
  }
  process.exit(0);
})();
