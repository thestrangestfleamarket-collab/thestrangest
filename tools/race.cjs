// builds LIVING ROOM GRAND PRIX's page: node tools/race.cjs  ->  dist/race.html (src/race/, three and the night drive's vehicle physics bundled in) and dist/race-assets/ (four of the racing-cars kit's cars from data/cars.json, seven of the night drive's recordings)
const fs = require('fs'), es = require('esbuild');
const js = es.buildSync({ entryPoints: ['src/race/main.js'], bundle: true, format: 'esm', target: 'es2022', charset: 'utf8', minify: process.env.MIN !== '0', legalComments: 'none', write: false, logLevel: 'error' }).outputFiles[0].text;
const html = fs.readFileSync('src/race/race.html', 'utf8').replace('__RACE__', () => js.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/race.html', html);
fs.rmSync('dist/race-assets', { recursive: true, force: true }); fs.mkdirSync('dist/race-assets/snd', { recursive: true });
const all = JSON.parse(fs.readFileSync('data/cars.json', 'utf8')).cars, cars = {};
for (const k of ['convertible-60s', 'muscle-car-60s', 'wedge-coupe-80s', 'station-wagon-70s']) { const c = all[k]; cars[k] = { size: c.size, wheels: c.wheels, eye: c.eye, body: c.body, glass: c.glass, wheel: c.wheel }; }
fs.writeFileSync('dist/race-assets/cars.json', JSON.stringify({ cars }));
for (const n of ['motor_whine', 'tire_skid', 'road_roll', 'crash_light', 'crash_medium', 'warning_beep', 'start_chime']) fs.copyFileSync('data/drive/audio/' + n + '.ogg', 'dist/race-assets/snd/' + n + '.ogg');
console.log('dist/race.html', html.length, 'bytes, dist/race-assets/ written');
