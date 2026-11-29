// builds HALCYON 747's page: node tools/plane.cjs  ->  dist/plane.html (src/plane/, three 0.170 bundled in) and dist/plane-assets/ (data/plane/: surfaces, the Earth's pictures, the stars, sounds)
const fs = require('fs'), path = require('path'), es = require('esbuild');
const T = path.resolve('node_modules/three170');
const js = es.buildSync({ entryPoints: ['src/plane/main.js'], bundle: true, format: 'esm', target: 'es2022', charset: 'utf8', minify: process.env.MIN !== '0', legalComments: 'none', write: false, logLevel: 'error', alias: { three170: path.join(T, 'build/three.module.js') } }).outputFiles[0].text;
const html = fs.readFileSync('src/plane/plane.html', 'utf8').replace('__PLANE__', () => js.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/plane.html', html);
fs.rmSync('dist/plane-assets', { recursive: true, force: true }); fs.cpSync('data/plane', 'dist/plane-assets', { recursive: true }); console.log('dist/plane.html', html.length, 'bytes, dist/plane-assets/ copied');
