// builds EMBERFALL's page: node tools/ember.cjs  ->  dist/ember.html (three 0.170 as a classic script, SKIRMISH TABLE's rules and computer bundled as the global SK, then CINDERWATCH's files in order without its UI and src/ember/ after them, one classic script)
const fs = require('fs'), path = require('path'), es = require('esbuild'), min = process.env.MIN !== '0', root = path.join(__dirname, '..');
const safe = s => s.replace(/<\/script/gi, '<\\/script');
const mod = fs.readFileSync(path.join(root, 'node_modules', 'three170', 'build', 'three.module.min.js'), 'utf8'), i = mod.lastIndexOf('export{'), j = mod.lastIndexOf('}');
const three = 'var THREE=(function(){' + mod.slice(0, i) + '\nreturn {' + mod.slice(i + 7, j).split(',').map(s => s.trim()).filter(Boolean).map(s => { const [a, b] = s.split(' as '); return b ? b.trim() + ':' + a.trim() : s + ':' + s; }).join(',') + '};})();';
const rules = es.buildSync({ stdin: { contents: "import * as G from './src/chess/game.js'; import * as AI from './src/chess/ai.js'; export { G, AI };", resolveDir: root }, bundle: true, format: 'iife', globalName: 'SK', write: false, minify: min, target: 'es2020', charset: 'utf8', legalComments: 'none' }).outputFiles[0].text;
const dir = d => fs.readdirSync(path.join(root, d)).filter(f => f.endsWith('.js')).sort().map(f => d + '/' + f);
const files = dir('src/cinder').filter(f => !f.endsWith('/72-ui.js')).concat(dir('src/ember'));
const src = "(function(){\n'use strict';\n" + files.map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n') + '\n})();';
const js = min ? es.transformSync(src, { minify: true, target: 'es2020', charset: 'utf8', legalComments: 'none' }).code : src;
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const html = fs.readFileSync(path.join(root, 'src/ember/ember.html'), 'utf8').replace('__THREE170__', () => safe(three)).replace('__RULES__', () => safe(rules)).replace('__EMBER__', () => safe(js));
fs.writeFileSync(path.join(root, 'dist/ember.html'), html); console.log('dist/ember.html', html.length, 'bytes');
