// builds CONTRACT's page: node tools/contract.cjs  ->  dist/contract.html (src/contract/, three, three-mesh-bvh and peerjs bundled in) and dist/contract-assets/ (what it uses of COLD BORE's data/sniper/ and HULL DOWN's pistol)
const fs = require('fs'), es = require('esbuild'), path = require('path');
const js = es.buildSync({ entryPoints: ['src/contract/main.js'], bundle: true, format: 'esm', target: 'es2022', charset: 'utf8', minify: process.env.MIN !== '0', legalComments: 'none', write: false, logLevel: 'error' }).outputFiles[0].text;
const html = fs.readFileSync('src/contract/contract.html', 'utf8').replace('__CONTRACT__', () => js.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/contract.html', html);
const src = fs.readFileSync('src/contract/assets.js', 'utf8'), list = (n) => JSON.parse(src.match(new RegExp('export const ' + n + ' = (\\[[^\\]]*\\])'))[1].replace(/'/g, '"'));
const OUT = 'dist/contract-assets'; fs.rmSync(OUT, { recursive: true, force: true }); for (const d of ['tex', 'm', 'p', 'snd']) fs.mkdirSync(path.join(OUT, d), { recursive: true });
const cp = (a, b) => fs.copyFileSync(a, path.join(OUT, b));
for (const t of list('TEX')) for (const k of ['d', 'n', 'a']) cp(`data/sniper/tex/${t}_${k}.jpg`, `tex/${t}_${k}.jpg`);
for (const m of list('MODELS')) cp(m === 'pistol' ? 'data/tank/m/pistol.glb' : `data/sniper/m/${m}.glb`, `m/${m}.glb`);
for (const p of ['Security_Male_01', 'Business_Male_01', 'Business_Male_05']) cp(`data/sniper/p/${p}.glb`, `p/${p}.glb`);
for (const c of list('MOVES')) cp(`data/sniper/p/a_m_${c}.glb`, `p/a_m_${c}.glb`);
for (const s of list('SOUNDS')) cp(`data/sniper/snd/${s}.mp3`, `snd/${s}.mp3`);
console.log('dist/contract.html', html.length, 'bytes, dist/contract-assets/ copied');
