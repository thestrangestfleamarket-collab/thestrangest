// WAR TABLE: writes a folder of the game's data from what you own, for the check and for playing a local build without importing each time (never committed, never on the website):
//   node tools/war-data.mjs <out folder> GDI95.ISO [NOD95.ISO] [*.mix] [*.zip] [SETUP.Z]     then     WAR_DATA=<out folder> node tests/war.cjs
import fs from 'node:fs';
import path from 'node:path';
import { collectGameData, missingFiles } from '../src/war/gamedata.js';

const [out, ...args] = process.argv.slice(2);
if (!out || !args.length) { console.error('usage: node tools/war-data.mjs <out folder> <GDI95.ISO> [more .iso/.zip/.mix/.z]'); process.exit(1); }
const sources = args.map((p) => {
  const fd = fs.openSync(p, 'r');
  return { name: path.basename(p), path: p, size: fs.fstatSync(fd).size, async read(offset, length) { const b = Buffer.alloc(length); let n = 0; while (n < length) { const k = fs.readSync(fd, b, n, length - n, offset + n); if (!k) break; n += k; } return new Uint8Array(b.buffer, 0, n); } };
});
const files = await collectGameData(sources, (m) => console.log(m)), missing = missingFiles(files);
if (missing.length) { console.error('missing: ' + missing.join(', ')); process.exit(1); }
const list = [];
for (const [name, bytes] of files) { const f = path.join(out, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, bytes); list.push({ path: name, size: bytes.length }); }
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify({ files: list }));
console.log(list.length + ' files in ' + out);
