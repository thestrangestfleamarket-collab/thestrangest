// builds EMBER BOWL's page: node tools/ember.cjs  ->  dist/ember.html (CINDERWATCH's drawing files from src/cinder/, then src/ember/'s numbered files, joined in order as one classic script; FOURTH & LONG's rules bundled before them as FB; three 0.170 in the page as a classic script). It has no files of its own: its sounds are /football-assets/snd/, so tools/football.cjs must have run
const fs = require('fs'), path = require('path'), es = require('esbuild'), min = process.env.MIN !== '0';
const safe = s => s.replace(/<\/script/gi, '<\\/script');
const mod = fs.readFileSync(path.join(__dirname, '..', 'node_modules', 'three170', 'build', 'three.module.min.js'), 'utf8'), i = mod.lastIndexOf('export{'), j = mod.lastIndexOf('}');
const three = 'var THREE=(function(){' + mod.slice(0, i) + '\nreturn {' + mod.slice(i + 7, j).split(',').map(s => s.trim()).filter(Boolean).map(s => { const [a, b] = s.split(' as '); return b ? b.trim() + ':' + a.trim() : s + ':' + s; }).join(',') + '};})();';
const rules = es.buildSync({ entryPoints: ['src/ember/rules.js'], bundle: true, format: 'iife', target: 'es2020', charset: 'utf8', minify: min, legalComments: 'none', write: false, logLevel: 'error' }).outputFiles[0].text;
const ENGINE = ['00-util', '10-gfx', '20-post', '29-biome', '40-fx', '41-weather', '50-rig', '70-pixelfont'];   // CINDERWATCH's own, as they are
const src = "(function(){\n'use strict';\n" + [...ENGINE.map(f => 'src/cinder/' + f + '.js'), ...fs.readdirSync('src/ember').filter(f => /^\d.*\.js$/.test(f)).sort().map(f => 'src/ember/' + f)].map(f => fs.readFileSync(f, 'utf8')).join('\n') + '\n})();';
const js = rules + '\n' + (min ? es.transformSync(src, { minify: true, target: 'es2020', charset: 'utf8', legalComments: 'none' }).code : src);
fs.mkdirSync('dist', { recursive: true });
const html = fs.readFileSync('src/ember/ember.html', 'utf8').replace('__THREE170__', () => safe(three)).replace('__EMBER__', () => safe(js));
fs.writeFileSync('dist/ember.html', html); console.log('dist/ember.html', html.length, 'bytes');
