// builds THE GARAGE's page: node tools/drums.cjs  ->  dist/drums.html (src/drums/, three bundled in) and dist/drums-assets/ (data/drums/: the recorded kit, the garage's models and surfaces, fetched by the page)
const es = require('esbuild'), fs = require('fs');
const js = es.buildSync({ entryPoints: ['src/drums/main.js'], bundle: true, format: 'esm', target: 'es2022', charset: 'utf8', minify: process.env.MIN !== '0', legalComments: 'none', write: false, logLevel: 'error' }).outputFiles[0].text;
const html = fs.readFileSync('src/drums/drums.html', 'utf8').replace('__DRUMS__', () => js.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/drums.html', html);
fs.rmSync('dist/drums-assets', { recursive: true, force: true }); fs.cpSync('data/drums', 'dist/drums-assets', { recursive: true });
// the kerb's things are COLD BORE's own files (data/sniper/: Poly Haven's, CC0)
for (const n of ['street_lamp_01', 'fire_hydrant']) fs.copyFileSync('data/sniper/m/' + n + '.glb', 'dist/drums-assets/m/' + n + '.glb');
// the cars are THE MARKET's (data/cars.json, the racing-cars kit, CC0): the six that drive on a road
{ const all = JSON.parse(fs.readFileSync('data/cars.json', 'utf8')).cars, cars = {};
  for (const k of ['muscle-car-60s', 'wedge-coupe-80s', 'station-wagon-70s', 'convertible-60s', 'camper-van', 'police-cruiser-80s']) { const c = all[k]; cars[k] = { size: c.size, wheels: c.wheels, body: c.body, glass: c.glass, wheel: c.wheel }; }
  fs.writeFileSync('dist/drums-assets/cars.json', JSON.stringify({ cars })); }
// the trees are HULL DOWN's (six scanned species, each seen from two sides, with their sizes)
for (const f of fs.readdirSync('data/tank/tex')) if (/_d\.webp$/.test(f)) fs.copyFileSync('data/tank/tex/' + f, 'dist/drums-assets/tex/' + f);
fs.copyFileSync('data/tank/trees.json', 'dist/drums-assets/trees.json');
// the pavement is COLD BORE's concrete, the lawns HULL DOWN's grass, the houses' boards and render THE LAST CHANCE's
for (const [from, to] of [['sniper/tex/concrete_floor_02_d', 'walk_c'], ['sniper/tex/concrete_floor_02_n', 'walk_n'], ['tank/tex/leafy_grass_d', 'lawn_c'], ['tank/tex/leafy_grass_n', 'lawn_n'], ...['c', 'n', 'r'].flatMap((k) => [['saloon/tex/siding_' + k, 'siding_' + k], ['saloon/tex/plaster_' + k, 'plaster_' + k]])]) fs.copyFileSync('data/' + from + '.jpg', 'dist/drums-assets/tex/' + to + '.jpg');
fs.copyFileSync('data/sniper/tex/asphalt_02_d.jpg', 'dist/drums-assets/tex/road_c.jpg'); fs.copyFileSync('data/sniper/tex/asphalt_02_n.jpg', 'dist/drums-assets/tex/road_n.jpg');
console.log('dist/drums.html', html.length, 'bytes, dist/drums-assets/ copied');
