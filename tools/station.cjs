// builds STATION's page: node tools/station.cjs  ->  dist/station.html (src/station/, three bundled in) and dist/station-assets/ (the star catalogue, as SPACE FLEET takes it; cloth and furniture from the other games)
const fs = require('fs'), es = require('esbuild');
const js = es.buildSync({ entryPoints: ['src/station/main.js'], bundle: true, format: 'esm', target: 'es2022', charset: 'utf8', minify: process.env.MIN !== '0', legalComments: 'none', write: false, logLevel: 'error' }).outputFiles[0].text;
const html = fs.readFileSync('src/station/station.html', 'utf8').replace('__STATION__', () => js.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync('dist/station-assets', { recursive: true }); fs.writeFileSync('dist/station.html', html);
fs.writeFileSync('dist/station-assets/stars.json', JSON.stringify(JSON.parse(fs.readFileSync('data/stars.json', 'utf8')).s.flatMap(s => s.map(v => Math.round(v * 100)))));
const T = { drums: ['carpet_c', 'carpet_n'], plane: ['fabric019_color', 'fabric019_normal', 'leather038_color', 'leather038_normal'], tank: ['metal_plate_d', 'metal_plate_n', 'fabric_leather_02_d', 'fabric_leather_02_n'], hide: ['beige_wall_001_d', 'beige_wall_001_n'] }, M = { drums: ['potted_plant_04'], zombie: ['wooden_bowl_01'] };   // the other games' photographed cloth and furniture (Poly Haven and ambientCG, CC0)
for (const d of ['tex', 'm']) fs.mkdirSync('dist/station-assets/' + d, { recursive: true });
for (const g in T) for (const t of T[g]) fs.copyFileSync('data/' + g + '/tex/' + t + '.jpg', 'dist/station-assets/tex/' + t + '.jpg'); for (const g in M) for (const m of M[g]) fs.copyFileSync('data/' + g + '/m/' + m + '.glb', 'dist/station-assets/m/' + m + '.glb');
console.log('dist/station.html', html.length, 'bytes');
