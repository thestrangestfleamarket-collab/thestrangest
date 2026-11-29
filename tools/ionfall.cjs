// builds IONFALL ARENA's page: node tools/ionfall.cjs  ->  dist/ionfall.html (src/ionfall/, three bundled in, one file)
const fs = require('fs'), es = require('esbuild');
const js = es.buildSync({ entryPoints: ['src/ionfall/main.js'], bundle: true, format: 'esm', target: 'es2022', charset: 'utf8', minify: process.env.MIN !== '0', legalComments: 'none', write: false, logLevel: 'error' }).outputFiles[0].text;
const html = fs.readFileSync('src/ionfall/ionfall.html', 'utf8').replace('__IONFALL__', () => js.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/ionfall.html', html); console.log('dist/ionfall.html', html.length, 'bytes');
