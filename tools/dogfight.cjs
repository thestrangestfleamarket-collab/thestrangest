// builds SPACE ACES' page: node tools/dogfight.cjs  ->  dist/dogfight.html (src/dogfight/, three bundled in) and dist/dogfight-assets/ (the ships, rocks, sounds and stars it uses of SPACE FLEET's, data/space/)
const fs = require('fs'), es = require('esbuild');
const js = es.buildSync({ entryPoints: ['src/dogfight/main.js'], bundle: true, format: 'esm', target: 'es2022', charset: 'utf8', minify: process.env.MIN !== '0', legalComments: 'none', write: false, logLevel: 'error' }).outputFiles[0].text;
const html = fs.readFileSync('src/dogfight/dogfight.html', 'utf8').replace('__DOGFIGHT__', () => js.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/dogfight.html', html);
const M = ['fighter', 'fighter2', 'frigate', 'frigate2', 'cruiser', 'cruiser2', 'rock1', 'rock2', 'rock3'], S = ['gun', 'gun2', 'cannon', 'boom_s', 'boom_m', 'boom_l', 'boom_xl', 'hit', 'hit2', 'alarm', 'ambience', 'engine', 'order', 'win', 'lose', 'ui_deny', 'ui_click', 'thrust'];
fs.rmSync('dist/dogfight-assets', { recursive: true, force: true }); fs.mkdirSync('dist/dogfight-assets/m', { recursive: true }); fs.mkdirSync('dist/dogfight-assets/snd', { recursive: true });
for (const m of M) fs.copyFileSync('data/space/m/' + m + '.glb', 'dist/dogfight-assets/m/' + m + '.glb'); for (const s of S) fs.copyFileSync('data/space/snd/' + s + '.mp3', 'dist/dogfight-assets/snd/' + s + '.mp3');
fs.writeFileSync('dist/dogfight-assets/stars.json', JSON.stringify(JSON.parse(fs.readFileSync('data/stars.json', 'utf8')).s.flatMap(s => s.map(v => Math.round(v * 100)))));   // the star catalogue, as SPACE FLEET takes it
console.log('dist/dogfight.html', html.length, 'bytes, dist/dogfight-assets/ copied');
