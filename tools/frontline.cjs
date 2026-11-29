// builds TABLETOP FRONTLINE's page: node tools/frontline.cjs  ->  dist/frontline.html (src/frontline/, three bundled in; it has no other files)
const es = require('esbuild'), fs = require('fs');
const js = es.buildSync({ entryPoints: ['src/frontline/main.js'], bundle: true, format: 'esm', target: 'es2022', charset: 'utf8', minify: process.env.MIN !== '0', legalComments: 'none', write: false, logLevel: 'error' }).outputFiles[0].text;
const html = fs.readFileSync('src/frontline/frontline.html', 'utf8').replace('__FRONTLINE__', () => js.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/frontline.html', html); console.log('dist/frontline.html', html.length, 'bytes');
