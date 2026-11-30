// builds STATION's page: node tools/station.cjs  ->  dist/station.html (src/station/, three bundled in) and dist/station-assets/ (the star catalogue, as SPACE FLEET takes it)
const fs = require('fs'), es = require('esbuild');
const js = es.buildSync({ entryPoints: ['src/station/main.js'], bundle: true, format: 'esm', target: 'es2022', charset: 'utf8', minify: process.env.MIN !== '0', legalComments: 'none', write: false, logLevel: 'error' }).outputFiles[0].text;
const html = fs.readFileSync('src/station/station.html', 'utf8').replace('__STATION__', () => js.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync('dist/station-assets', { recursive: true }); fs.writeFileSync('dist/station.html', html);
fs.writeFileSync('dist/station-assets/stars.json', JSON.stringify(JSON.parse(fs.readFileSync('data/stars.json', 'utf8')).s.flatMap(s => s.map(v => Math.round(v * 100)))));
console.log('dist/station.html', html.length, 'bytes');
