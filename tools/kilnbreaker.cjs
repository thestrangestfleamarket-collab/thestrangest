// builds KILNBREAKER's page: node tools/kilnbreaker.cjs  ->  dist/kilnbreaker.html (src/kilnbreaker/, three bundled in) and dist/kilnbreaker-assets/ (data/kilnbreaker/)
const fs = require('fs'), es = require('esbuild');
const js = es.buildSync({ entryPoints: ['src/kilnbreaker/main.js'], bundle: true, format: 'esm', target: 'es2022', charset: 'utf8', minify: process.env.MIN !== '0', legalComments: 'none', write: false, logLevel: 'error' }).outputFiles[0].text;
const html = fs.readFileSync('src/kilnbreaker/kilnbreaker.html', 'utf8').replace('__KILN__', () => js.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/kilnbreaker.html', html);
fs.rmSync('dist/kilnbreaker-assets', { recursive: true, force: true }); fs.cpSync('data/kilnbreaker', 'dist/kilnbreaker-assets', { recursive: true });
console.log('dist/kilnbreaker.html', html.length, 'bytes, dist/kilnbreaker-assets/ copied');
