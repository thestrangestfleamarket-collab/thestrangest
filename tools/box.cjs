// builds RING FIGHTER's page: node tools/box.cjs  ->  dist/box.html (src/box/, three bundled in)
const es = require('esbuild'), fs = require('fs');
const js = es.buildSync({ entryPoints: ['src/box/main.js'], bundle: true, format: 'esm', target: 'es2022', charset: 'utf8', minify: process.env.MIN !== '0', legalComments: 'none', write: false, logLevel: 'error' }).outputFiles[0].text;
const html = fs.readFileSync('src/box/box.html', 'utf8').replace('__BOX__', () => js.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/box.html', html);
console.log('dist/box.html', html.length, 'bytes');
