// builds CINDERWAR's page: node tools/cinderwar.cjs  ->  dist/cinderwar.html (CINDERWATCH's engine files, src/cinder/, without its game, HUD, headset and main loop, then src/cinderwar/ in order, as one classic script on three 0.170; it has no other files)
const fs = require('fs'), path = require('path'), es = require('esbuild'), min = process.env.MIN !== '0';
const safe = s => s.replace(/<\/script/gi, '<\\/script');
const mod = fs.readFileSync(path.join(__dirname, '..', 'node_modules', 'three170', 'build', 'three.module.min.js'), 'utf8'), i = mod.lastIndexOf('export{'), j = mod.lastIndexOf('}');
const three = 'var THREE=(function(){' + mod.slice(0, i) + '\nreturn {' + mod.slice(i + 7, j).split(',').map(s => s.trim()).filter(Boolean).map(s => { const [a, b] = s.split(' as '); return b ? b.trim() + ':' + a.trim() : s + ':' + s; }).join(',') + '};})();';
const SKIP = /^(62-game|72-ui|85-xr|90-main)\.js$/;
const files = fs.readdirSync('src/cinder').filter(f => f.endsWith('.js') && !SKIP.test(f)).sort().map(f => 'src/cinder/' + f).concat(fs.readdirSync('src/cinderwar').filter(f => f.endsWith('.js')).sort().map(f => 'src/cinderwar/' + f));
const src = "(function(){\n'use strict';\n" + files.map(f => fs.readFileSync(f, 'utf8')).join('\n') + '\n})();';
const js = min ? es.transformSync(src, { minify: true, target: 'es2020', charset: 'utf8', legalComments: 'none' }).code : src;
fs.mkdirSync('dist', { recursive: true });
const html = fs.readFileSync('src/cinderwar/cinderwar.html', 'utf8').replace('__THREE170__', () => safe(three)).replace('__WAR__', () => safe(js));
fs.writeFileSync('dist/cinderwar.html', html); console.log('dist/cinderwar.html', html.length, 'bytes');
