// builds WAR TABLE's page: node tools/war.cjs  ->  dist/war.html (src/war/, three bundled in) and dist/war-assets/ (data/war/: the engine)
const fs = require('fs'), es = require('esbuild');
const js = es.buildSync({ entryPoints: ['src/war/main.js'], bundle: true, format: 'esm', target: 'es2022', charset: 'utf8', minify: process.env.MIN !== '0', legalComments: 'none', write: false, logLevel: 'error' }).outputFiles[0].text;
const html = fs.readFileSync('src/war/war.html', 'utf8').replace('__WAR__', () => js.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/war.html', html);
fs.rmSync('dist/war-assets', { recursive: true, force: true }); fs.cpSync('data/war', 'dist/war-assets', { recursive: true });
// what stands on the table is other games' own: HULL DOWN's tanks, soldier, trees and buildings, COLD BORE's helicopter and rock (credits in docs/tank-credits.md, docs/sniper-credits.md)
const src = fs.readFileSync('src/war/bodies.js', 'utf8'), files = new Set(['soldier', ...[...src.matchAll(/file: '([a-z0-9_]+)'/g)].map(m => m[1]), ...[...src.matchAll(/'(tree_[a-z_]+)'/g)].map(m => m[1]), ...[...fs.readFileSync('src/war/scenery.js', 'utf8').matchAll(/file: '([a-z0-9_]+)'/g)].map(m => m[1])]);
fs.mkdirSync('dist/war-assets/m', { recursive: true }); fs.mkdirSync('dist/war-assets/tex', { recursive: true });
for (const f of files) { if (!fs.existsSync(`data/war/m/${f}.glb`)) fs.copyFileSync(fs.existsSync(`data/tank/m/${f}.glb`) ? `data/tank/m/${f}.glb` : `data/sniper/m/${f}.glb`, `dist/war-assets/m/${f}.glb`); }
for (const f of fs.readdirSync('dist/war-assets/m')) if (!files.has(f.replace('.glb', ''))) fs.rmSync('dist/war-assets/m/' + f);   // a fetched model no row uses is not shipped
for (const [to, from] of [['grass', 'data/tank/tex/leafy_grass_d.jpg'], ['grass2', 'data/tank/tex/sparse_grass_d.jpg'], ['soil', 'data/tank/tex/farm_soil_d.jpg'], ['rock', 'data/sniper/tex/aerial_rocks_02_d.jpg']]) fs.copyFileSync(from, `dist/war-assets/tex/${to}.jpg`);
console.log('dist/war.html', html.length, 'bytes, dist/war-assets/ copied');
// the weather's sounds are FOURTH & LONG's and HULL DOWN's recordings (docs/football-sounds.md, docs/tank-credits.md)
fs.mkdirSync('dist/war-assets/snd', { recursive: true }); for (const [to, from] of [['rain', 'data/football/snd/rain.mp3'], ['wind', 'data/football/snd/wind.mp3'], ['thunder', 'data/football/snd/thunder.mp3'], ['birds', 'data/tank/snd/birds.mp3']]) fs.copyFileSync(from, `dist/war-assets/snd/${to}.mp3`);
