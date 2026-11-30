// builds HALCYON GREENS' page: node tools/golf.cjs  ->  dist/golf.html (src/golf/, three bundled in) and dist/golf-assets/ (data/golf/, fetched by the page; koi.json, THE MARKET's koi picked out of data/fishes.json; life.json, its creatures picked out of data/pets/)
const es = require('esbuild'), fs = require('fs');
const js = es.buildSync({ entryPoints: ['src/golf/main.js'], bundle: true, format: 'esm', target: 'es2022', charset: 'utf8', minify: process.env.MIN !== '0', legalComments: 'none', write: false, logLevel: 'error' }).outputFiles[0].text;
const html = fs.readFileSync('src/golf/golf.html', 'utf8').replace('__GOLF__', () => js.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/golf.html', html);
fs.rmSync('dist/golf-assets', { recursive: true, force: true }); fs.cpSync('data/golf', 'dist/golf-assets', { recursive: true });
{ const F = JSON.parse(fs.readFileSync('data/fishes.json', 'utf8')), k = F.koi; fs.writeFileSync('dist/golf-assets/koi.json', JSON.stringify({ p: k.p, u: k.u, i: k.i, skins: ['koi', 'koi_gold', 'koi_showa', 'koi_sanke', 'koi_platinum', 'koi_asagi'].map(n => F[n].t) })); }
{ const KEEP = ['key', 'name', 'rig', 'mesh', 'clips', 'zones', 'size', 'tall', 'license'], o = {}; for (const k of ['duck', 'crow', 'deer', 'frog', 'hare', 'butterfly']) { const d = JSON.parse(fs.readFileSync('data/pets/' + k + '.json', 'utf8')); o[k] = {}; for (const x of KEEP) if (x in d) o[k][x] = d[x]; } fs.writeFileSync('dist/golf-assets/life.json', JSON.stringify(o)); }
console.log('dist/golf.html', html.length, 'bytes, dist/golf-assets/ copied');
