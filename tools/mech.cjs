// builds CINDERSTRIDE's page: node tools/mech.cjs  ->  dist/mech.html (Cinderwatch's engine files of src/cinder/ joined with src/mech/'s as one classic script, three 0.170 and peerjs put in the page) and dist/mech-assets/ (data/mech/: the baked models)
const fs = require('fs'), path = require('path'), es = require('esbuild'), min = process.env.MIN !== '0';
const safe = s => s.replace(/<\/script/gi, '<\\/script');
const mod = fs.readFileSync(path.join(__dirname, '..', 'node_modules', 'three170', 'build', 'three.module.min.js'), 'utf8'), i = mod.lastIndexOf('export{'), j = mod.lastIndexOf('}');
const three = 'var THREE=(function(){' + mod.slice(0, i) + '\nreturn {' + mod.slice(i + 7, j).split(',').map(s => s.trim()).filter(Boolean).map(s => { const [a, b] = s.split(' as '); return b ? b.trim() + ':' + a.trim() : s + ':' + s; }).join(',') + '};})();';
const peer = es.buildSync({ stdin: { contents: "import { Peer } from 'peerjs'; window.Peer = Peer;", resolveDir: path.join(__dirname, '..') }, bundle: true, format: 'iife', target: 'es2020', minify: true, legalComments: 'none', write: false, logLevel: 'error' }).outputFiles[0].text;
const ENGINE = ['00-util', '10-gfx', '20-post', '29-biome', '30-layout', '31-terrain', '32-props', '33-flora', '40-fx', '41-weather', '50-rig', '51-bestiary', '70-pixelfont', '80-audio'];
const files = ENGINE.map(f => 'src/cinder/' + f + '.js').concat(fs.readdirSync('src/mech').filter(f => f.endsWith('.js')).sort().map(f => 'src/mech/' + f));
const src = "(function(){\n'use strict';\n" + files.map(f => fs.readFileSync(f, 'utf8')).join('\n') + '\n})();';
const js = min ? es.transformSync(src, { minify: true, target: 'es2020', charset: 'utf8', legalComments: 'none' }).code : (es.transformSync(src, { target: 'es2020', charset: 'utf8' }), src);
fs.mkdirSync('dist/mech-assets', { recursive: true });
for (const f of fs.readdirSync('data/mech')) fs.copyFileSync('data/mech/' + f, 'dist/mech-assets/' + f);
const html = fs.readFileSync('src/mech/mech.html', 'utf8').replace('__THREE170__', () => safe(three)).replace('__PEER__', () => safe(peer)).replace('__MECH__', () => safe(js));
fs.writeFileSync('dist/mech.html', html); console.log('dist/mech.html', html.length, 'bytes');
