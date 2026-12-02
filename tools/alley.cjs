// builds YOKOCHO's page: node tools/alley.cjs  ->  dist/alley.html (src/alley/, three bundled in) and dist/alley-assets/ (data/alley/: its surfaces, props and sign fonts; the sounds it uses of RAMEN's, data/sushi/snd/)
const es = require('esbuild'), fs = require('fs');
const js = es.buildSync({ entryPoints: ['src/alley/main.js'], bundle: true, format: 'esm', target: 'es2022', charset: 'utf8', minify: process.env.MIN !== '0', legalComments: 'none', write: false, logLevel: 'error' }).outputFiles[0].text;
const html = fs.readFileSync('src/alley/alley.html', 'utf8').replace('__ALLEY__', () => js.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/alley.html', html);
fs.rmSync('dist/alley-assets', { recursive: true, force: true }); fs.cpSync('data/alley', 'dist/alley-assets', { recursive: true }); fs.mkdirSync('dist/alley-assets/snd');
for (const n of ['rain', 'roofrain', 'citynight', 'neon', 'eaves', 'simmer', 'step1', 'step2', 'step3', 'step4']) fs.copyFileSync('data/sushi/snd/' + n + '.mp3', 'dist/alley-assets/snd/' + n + '.mp3');
console.log('dist/alley.html', html.length, 'bytes, dist/alley-assets/ copied');
