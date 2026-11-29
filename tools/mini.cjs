// builds THE MARKET IN MINIATURE's page: node tools/mini.cjs  ->  dist/mini.html (src/mini/, three bundled in) and dist/mini-assets/ (data/mini/, the model, fetched by the page)
const es = require('esbuild'), fs = require('fs');
const js = es.buildSync({ entryPoints: ['src/mini/main.js'], bundle: true, format: 'esm', target: 'es2022', charset: 'utf8', minify: process.env.MIN !== '0', legalComments: 'none', write: false, logLevel: 'error' }).outputFiles[0].text;
const html = fs.readFileSync('src/mini/mini.html', 'utf8').replace('__MINI__', () => js.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/mini.html', html);
fs.rmSync('dist/mini-assets', { recursive: true, force: true }); fs.cpSync('data/mini', 'dist/mini-assets', { recursive: true });
console.log('dist/mini.html', html.length, 'bytes, dist/mini-assets/ copied');
