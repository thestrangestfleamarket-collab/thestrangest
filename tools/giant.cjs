// builds GIANT's page: node tools/giant.cjs  ->  dist/giant.html (src/giant/main.js as a classic script, three 0.170 put in the page as a classic script too; it has no other files)
const fs = require('fs'), path = require('path'), es = require('esbuild'), min = process.env.MIN !== '0';
const safe = s => s.replace(/<\/script/gi, '<\\/script');
const mod = fs.readFileSync(path.join(__dirname, '..', 'node_modules', 'three170', 'build', 'three.module.min.js'), 'utf8'), i = mod.lastIndexOf('export{'), j = mod.lastIndexOf('}');
const three = 'var THREE=(function(){' + mod.slice(0, i) + '\nreturn {' + mod.slice(i + 7, j).split(',').map(s => s.trim()).filter(Boolean).map(s => { const [a, b] = s.split(' as '); return b ? b.trim() + ':' + a.trim() : s + ':' + s; }).join(',') + '};})();';
const src = fs.readFileSync('src/giant/main.js', 'utf8');
const js = min ? es.transformSync(src, { minify: true, target: 'es2020', charset: 'utf8', legalComments: 'none' }).code : src;
fs.mkdirSync('dist', { recursive: true });
const html = fs.readFileSync('src/giant/giant.html', 'utf8').replace('__THREE170__', () => safe(three)).replace('__GIANT__', () => safe(js));
fs.writeFileSync('dist/giant.html', html); console.log('dist/giant.html', html.length, 'bytes');
