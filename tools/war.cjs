// builds WAR TABLE's page: node tools/war.cjs  ->  dist/war.html (src/war/, three bundled in) and dist/war-assets/ (data/war/: the engine)
const fs = require('fs'), es = require('esbuild');
const js = es.buildSync({ entryPoints: ['src/war/main.js'], bundle: true, format: 'esm', target: 'es2022', charset: 'utf8', minify: process.env.MIN !== '0', legalComments: 'none', write: false, logLevel: 'error' }).outputFiles[0].text;
const html = fs.readFileSync('src/war/war.html', 'utf8').replace('__WAR__', () => js.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/war.html', html);
fs.rmSync('dist/war-assets', { recursive: true, force: true }); fs.cpSync('data/war', 'dist/war-assets', { recursive: true });
console.log('dist/war.html', html.length, 'bytes, dist/war-assets/ copied');
