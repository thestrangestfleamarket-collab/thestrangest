// bakes the routes IONFALL ARENA's bots walk: PWCHROME=/opt/pw-browsers/chromium node tools/ionfall-nav.cjs  ->  data/ionfall/nav/<map>.json (the built page walks each arena once, as it would at its start; run after tools/ionfall-assets.py and node tools/ionfall.cjs, then build again)
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), ROOT = path.resolve('dist');
const maps = JSON.parse(fs.readFileSync('data/ionfall/index.json', 'utf8')).maps.map(m => m.id);
const srv = require('http').createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : f.endsWith('.json') ? 'application/json' : 'application/octet-stream' }); r.end(d); }); });
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); fs.mkdirSync('data/ionfall/nav', { recursive: true });
  const b = await chromium.launch({ ...(process.env.PWCHROME ? { executablePath: process.env.PWCHROME } : {}), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const m of maps) { const pg = await b.newPage(); await pg.goto('http://127.0.0.1:' + srv.address().port + '/ionfall.html?bake&map=' + m);
    await pg.waitForFunction(() => window.__ionfall && __ionfall.ready, null, { timeout: 600000 });
    const d = await pg.evaluate(() => __ionfall.navDump()), out = 'data/ionfall/nav/' + m + '.json'; fs.writeFileSync(out, JSON.stringify(d)); console.log(out, d.p.length, 'places,', fs.statSync(out).size, 'bytes'); await pg.close(); }
  await b.close(); srv.close();
})();
