// builds EYES DOWN's page: node tools/zombie.cjs  ->  dist/zombie.html (src/zombie/, three and Rapier bundled in) and dist/zombie-assets/ (data/zombie/: pictures and models; and what it borrows from other games: DEAD END's recorded sounds and two of its Met prints, YATAI '86's wet tyres)
const es = require('esbuild'), fs = require('fs');
const js = es.buildSync({ entryPoints: ['src/zombie/main.js'], bundle: true, format: 'esm', target: 'es2022', charset: 'utf8', minify: process.env.MIN !== '0', legalComments: 'none', write: false, logLevel: 'error' }).outputFiles[0].text;
const html = fs.readFileSync('src/zombie/zombie.html', 'utf8').replace('__ZOMBIE__', () => js.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/zombie.html', html);
fs.rmSync('dist/zombie-assets', { recursive: true, force: true }); fs.cpSync('data/zombie', 'dist/zombie-assets', { recursive: true });
const BORROW = { 'snd/rain.mp3': 'data/hide/snd/rain.mp3', 'snd/city.mp3': 'data/hide/snd/city.mp3', 'snd/thunder.mp3': 'data/hide/snd/thunder.mp3', 'snd/drip.mp3': 'data/hide/snd/drip.mp3', 'snd/heart.mp3': 'data/hide/snd/heart.mp3',
  'snd/step1.mp3': 'data/hide/snd/step1.mp3', 'snd/step2.mp3': 'data/hide/snd/step2.mp3', 'snd/step3.mp3': 'data/hide/snd/step3.mp3', 'snd/step4.mp3': 'data/hide/snd/step4.mp3', 'snd/carwet.mp3': 'data/sushi/snd/carwet.mp3',
  'art/p20.jpg': 'data/hide/art/p20.jpg', 'art/p12.jpg': 'data/hide/art/p12.jpg' };
for (const [to, from] of Object.entries(BORROW)) { fs.mkdirSync('dist/zombie-assets/' + to.split('/')[0], { recursive: true }); fs.copyFileSync(from, 'dist/zombie-assets/' + to); }
// what the page no longer loads stays out of the copy
for (const f of ['m/throw_pillows_01.glb', 'tex/brown_leather_d.jpg', 'tex/brown_leather_n.jpg', 'tex/brown_leather_a.jpg', 'tex/concrete_wall_006_d.jpg', 'tex/concrete_wall_006_n.jpg', 'tex/concrete_wall_006_a.jpg']) fs.rmSync('dist/zombie-assets/' + f, { force: true });
console.log('dist/zombie.html', html.length, 'bytes, dist/zombie-assets/ copied');
