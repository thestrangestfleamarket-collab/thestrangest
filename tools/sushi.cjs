// builds RAMEN's page: node tools/sushi.cjs  ->  dist/ramen.html (src/sushi/, three bundled in) and dist/sushi-assets/ (data/sushi/: the people, each in a file of their own, and their motion, the surfaces, models, sounds and the late movie, fetched by the page)
const es = require('esbuild'), fs = require('fs'), path = require('path');
// (the tank's look is THE MARKET's own file, src/150ja-tankfx.js: its `./003-shx.js`, the market's start, is answered with src/sushi/shx.js)
(async () => {
const js = (await es.build({ entryPoints: ['src/sushi/main.js'], bundle: true, format: 'esm', target: 'es2022', charset: 'utf8', minify: process.env.MIN !== '0', legalComments: 'none', write: false, logLevel: 'error', plugins: [{ name: 'shx', setup(b) { b.onResolve({ filter: /003-shx\.js$/ }, () => ({ path: path.resolve('src/sushi/shx.js') })); } }] })).outputFiles[0].text;
const html = fs.readFileSync('src/sushi/sushi.html', 'utf8').replace('__SUSHI__', () => js.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/ramen.html', html); fs.rmSync('dist/sushi.html', { force: true });
fs.rmSync('dist/sushi-assets', { recursive: true, force: true }); fs.cpSync('data/sushi', 'dist/sushi-assets', { recursive: true });
// the cars: THE MARKET's, those RAMEN's street names (street.js) out of the market's street traffic and its own cars, and RAMEN's yellow cab and police cruiser (data/sushi/cars.json, tools/ramen-cars.py)
{ const T = JSON.parse(fs.readFileSync('data/traffic.json', 'utf8')), C = JSON.parse(fs.readFileSync('data/cars.json', 'utf8')).cars, R = JSON.parse(fs.readFileSync('data/sushi/cars.json', 'utf8')), pick = (D, ks, f) => Object.fromEntries(ks.map((k) => [k, f(D[k])])), tr = (c) => ({ size: c.size, parts: c.parts });
  fs.writeFileSync('dist/sushi-assets/cars.json', JSON.stringify({ traffic: { ...pick(T, ['pickup', 'hatchback', 'town-car', 'kei-van'], tr), ...pick(R, ['cab', 'cruiser'], tr) }, game: pick(C, ['muscle-car-60s', 'station-wagon-70s', 'wedge-coupe-80s', 'camper-van', 'convertible-60s'], (c) => ({ size: c.size, r: c.r, body: c.body, glass: c.glass, wheel: c.wheel, wheels: c.wheels })) })); }
// the koi are THE MARKET's (data/fishes.json, data/fish.json): the ones the tank names (tank.js)
{ const F = JSON.parse(fs.readFileSync('data/fishes.json', 'utf8')), K = JSON.parse(fs.readFileSync('data/fish.json', 'utf8')), o = { pfkoi: K.pfkoi }; for (const k in F) if (/^koi/.test(k)) o[k] = F[k]; fs.writeFileSync('dist/sushi-assets/koi.json', JSON.stringify(o)); }
// each person in a file of their own, fetched when first needed (pf.js needBody, folk.js needFolk): cast.json and folk.json keep what all of them share
{ const A = 'dist/sushi-assets/', put = (f, o) => fs.writeFileSync(A + f, JSON.stringify(o));
  const C = JSON.parse(fs.readFileSync('data/sushi/cast.json', 'utf8')); fs.mkdirSync(A + 'cast'); for (const k in C.bodies) put('cast/' + k + '.json', C.bodies[k]); put('cast.json', { ...C, bodies: undefined, names: Object.keys(C.bodies) });
  const F = JSON.parse(fs.readFileSync('data/sushi/folk.json', 'utf8')); fs.mkdirSync(A + 'folk'); for (const k in F.folk) put('folk/' + k + '.json', F.folk[k]); put('folk.json', { ...F, folk: undefined, names: Object.keys(F.folk) }); }
if (!fs.existsSync('dist/cantina-assets/hand')) fs.cpSync('data/cantina/hand', 'dist/cantina-assets/hand', { recursive: true }); // the hands' mesh is the cantina's
console.log('dist/ramen.html', html.length, 'bytes, dist/sushi-assets/ copied');
})();
