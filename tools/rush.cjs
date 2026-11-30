// builds SODIUM RUSH's page: node tools/rush.cjs  ->  dist/rush.html. The picture, world, cars, people and sound are its engine, src/rush/engine.js (the owner's built SODIUM LOOP script, RUSH's own since 30 Nov 2026): it is read, given the hooks below, and joined to the racing (src/rush/); src/rush/page.html is the page, with the racing's own menus and dash added (src/rush/ui.html)
const fs = require('fs'), es = require('esbuild');
let eng = es.transformSync(fs.readFileSync('src/rush/engine.js', 'utf8'), { minify: false, loader: 'js', charset: 'utf8' }).code;
// each hook: what is found (once) and what stands there instead; RUSH is the racing's own object (src/rush/pre.js)
const HOOKS = [
  ['Px = [[0, 0, 2],', 'Px = RUSH.path || [[0, 0, 2],'],   // the road: another line of points makes another road
  ['var zu = [{ name: "Market Row"', 'var zu = RUSH.wards || [{ name: "Market Row"'],
  ['Vn = [0.715, 0.945]', 'Vn = RUSH.quay || [0.715, 0.945]'],
  ['v.mode === "drive" && z(1 / 120), rt(1 / 120, v.mode === "drive"), v.mode === "drive" && T(1 / 120);', 'v.mode === "drive" && !RUSH.hold && z(1 / 120), rt(1 / 120, v.mode === "drive"), v.mode === "drive" && (RUSH.on ? RUSH.step(1 / 120) : T(1 / 120));'],   // a race in place of the deliveries
  ['k && k(), z(1 / 120), rt(1 / 120, true), T(1 / 120), v.t += 1 / 120;', 'k && k(), RUSH.hold || z(1 / 120), rt(1 / 120, true), RUSH.on ? RUSH.step(1 / 120) : T(1 / 120), v.t += 1 / 120;'],
  ['te -= 0.012 * A.v * Z + 0.45', 'te -= (k.drag === void 0 ? 0.012 : k.drag) * A.v * Z + 0.45'],   // each car its own top speed
  ['te = Math.min(Z.base, Math.sqrt(5.5 / Math.max(ce, 1e-3)))', 'te = Math.min(Z.base, Math.sqrt((Z.lat || 5.5) / Math.max(ce, 1e-3)))'],   // a car that races corners and pulls harder than traffic
  ['Z.v += Ue(ne, -9 * q, 3.5 * q)', 'Z.v += Ue(ne, -(Z.dec || 9) * q, (Z.acc || 3.5) * q)'],
  [/Z\.cool = 1\.8, v\.hits\+\+, v\.time -= 3, v\.shake = 1, h\.thud\(\), Zt\("Scrape[^"]*", 1\.2\), A\.v \*= sn\(0\.4, 0\.72, fe\), Z\.v \*= 0\.3/, m => 'Z.cool = 1.8, v.hits++, v.shake = RUSH.on ? 0.6 : 1, h.thud(), RUSH.on ? RUSH.hit(Z) : (v.time -= 3, ' + m.match(/Zt\("Scrape[^"]*", 1\.2\)/)[0] + '), A.v *= sn(RUSH.on ? 0.74 : 0.4, RUSH.on ? 0.9 : 0.72, fe), Z.v *= RUSH.on && Z.race ? 0.85 : 0.3'],
  ['mt(Math.min(16, 7 + v.shift * 2))', 'mt(RUSH.on ? RUSH.traffic : Math.min(16, 7 + v.shift * 2))'],
  ['tt(0), h.start(), L.setDriver("full")', '(RUSH.on ? RUSH.begin() : tt(0)), h.start(), L.setDriver("full")'],
  ['for (let te = 0; te <= 200; te += 10)', 'for (let te = 0; te <= RUSH.gmax; te += 10)'],   // the gauge reads as far as the car goes; its arc is the nitrous
  ['Math.PI * (0.75 + 1.5 * te / 200)', 'Math.PI * (0.75 + 1.5 * te / RUSH.gmax)'],
  ['Et(Math.min(q, 205))', 'Et(Math.min(q, RUSH.gmax + 5))'],
  ['k.arc(Z, Z, 139, Et(0), Et(50))', 'k.arc(Z, Z, 139, Et(0), Et(RUSH.on ? RUSH.arc() : 50))'],
  ['k.strokeStyle = te === 50 ? "#8fdcd0" : "#ebe4d2"', 'k.strokeStyle = !RUSH.on && te === 50 ? "#8fdcd0" : "#ebe4d2"'],
  ['Bt("timer").textContent = vt(v.time), Bt("timer").classList.toggle("low", v.time < 12)', 'Bt("timer").textContent = RUSH.on ? RUSH.clock() : vt(v.time), Bt("timer").classList.toggle("low", !RUSH.on && v.time < 12)'],
  ['yt.fillStyle = "#b9c2bd", yt.fillRect(ne - 2.5, de - 2.5, 5, 5)', 'yt.fillStyle = te.race ? te.cop ? "#6c95ff" : "#8fdcd0" : "#b9c2bd", te.race ? yt.fillRect(ne - 5, de - 5, 10, 10) : yt.fillRect(ne - 2.5, de - 2.5, 5, 5)'],
  [/Dn\.forEach\(\(te, re\) => \{\s+let ne = je\(te\.u, lt\)/, m => '(RUSH.on ? RUSH.marks : Dn).forEach((te, re) => {\n let ne = je(te.u, lt)'],
  [/if \(!q\) return;\s+let k = q\.ctx, Z = 512, Et = 256;/, m => 'if (!q) return;\n if (RUSH.on && v.mode === "drive") { RUSH.terminal(q.ctx); q.texture.needsUpdate = true; return; }\n let k = q.ctx, Z = 512, Et = 256;'],   // the car's own screen, in the headset
  [/Bt\("ward"\)\.textContent = `\$\{Et\} [^`]*`/, m => 'Bt("ward").textContent = RUSH.on ? RUSH.ward(Et) : ' + m.slice(m.indexOf('`'))],
  ['at("Radio silence", "Paused", ', 'at("Radio silence", "Paused", RUSH.on ? RUSH.paused() : '],
  ['P.driver = Ue(P.driver | 0, 0, Qi.length - 1)', 'RUSH.cars(Ji), P.driver = Ue(P.driver | 0, 0, Qi.length - 1)'],   // more cars in the motor pool
  ['function ju(i, t) {', 'RUSH.kit = () => ({ It, Ve, Ne, Ln, ln, Kt, gt, Ft, Se, pe, Di, Ys, Xs, je, kn, Ku, Cr, Pi, ue, Oe, hn, Ae, Dn, Vn, Pr, Qu, pn, Ke, kc, Ji, so, Wt });\n  function ju(i, t) {'],   // the street (src/rush/street.js): SODIUM LOOP's own shapes, materials and road to build with
  [/\$ = st \/ B;(\s+)if \(C \+ \$ > Ae - 4\) break;/, m => '$ = st / B; { const _g = RUSH.gap(C, $, O); if (_g) { if (_g.skip !== void 0) { C = _g.skip; continue; } $ = _g.len; st = $ * B; } }' + m.slice(m.indexOf(';') + 1)],   // the side streets left open
  ['N = et + xt * tt + 0.5, $(st, It(C, N + Ot, V - mt, 0, (N - Ot) / 2, -(V + mt) / 2));', 'N = et + xt * tt + 0.5, RUSH.body($, st, C, N, Ot, V, mt, et, xt, tt, v, O, A, B) || $(st, It(C, N + Ot, V - mt, 0, (N - Ot) / 2, -(V + mt) / 2));'],   // shops hollowed, fire escapes, corner flanks
  ['for (let wt = 1; wt < at; wt++) $("frame", It(0.07, et - 0.6, 0.07, -C / 2 + wt * Ct, et / 2 - 0.1, -0.05));', 'const _k = $; RUSH.shop($, C, et, at, Ct, St, vt, qt, v, O) && ($ = () => {});\n for (let wt = 1; wt < at; wt++) $("frame", It(0.07, et - 0.6, 0.07, -C / 2 + wt * Ct, et / 2 - 0.1, -0.05));'],   // its own shopfronts in place of the one kind (the old one still drawn, unseen, so the town is laid out the same)
  ['for (let wt of [-1, 1]) $("frame", Ne(gt(wt * (C / 2 - 0.5), et - 1.5, 0), gt(wt * (C / 2 - 0.5), et - 0.62, 1.7), 0.04));', 'for (let wt of [-1, 1]) $("frame", Ne(gt(wt * (C / 2 - 0.5), et - 1.5, 0), gt(wt * (C / 2 - 0.5), et - 0.62, 1.7), 0.04));\n $ = _k;'],
  ['} else v !== "Stair Terraces" ? (', '} else RUSH.door($, C, v, O), v !== "Stair Terraces" ? ('],
  ['u.build(d, e);', 'RUSH.street(u, d, e), u.build(d, e);'],
  ['o.position.copy(_), c.update(v.t, _, Y);', 'o.position.copy(_), c.update(v.t, _, Y), RUSH.frame(_);'],   // each frame, with the camera: what of the street is drawn near it (src/rush/street.js)
  ['window.__loop = { readPads: H,', 'window.__loop = { X: { je, kn, $i, Ws, Pi, Ji, kc, Ae, zu, Xs, Dn, Qi, ue, Oe, Yn, mt, Ot, Zt, at, qt, et, xt, D, M, z, rt, T, A, B, v, st, E, nt, h, I, f, m, x, vt, Lt, dt, Ct, St, U, Cr, In, He, Ue, sn }, readPads: H,'],
];
for (const [from, to] of HOOKS) { const n = typeof from === 'string' ? eng.split(from).length - 1 : (eng.match(new RegExp(from.source, 'g')) || []).length; if (n !== 1) throw new Error('the engine (src/rush/engine.js) has changed: a hook was found ' + n + ' times, not once: ' + String(from).slice(0, 70)); eng = eng.replace(from, to); }
eng = eng.split('sodium-loop-').join('sodium-rush-');   // its own saved pick and best
const mini = s => process.env.MIN === '0' ? s : es.transformSync(s, { minify: true, loader: 'js', charset: 'utf8', legalComments: 'none' }).code;
const layer = es.buildSync({ entryPoints: ['src/rush/layer.js'], bundle: true, format: 'iife', target: 'es2022', charset: 'utf8', minify: process.env.MIN !== '0', legalComments: 'none', write: false, logLevel: 'error' }).outputFiles[0].text;
const pre = es.buildSync({ entryPoints: ['src/rush/pre.js'], bundle: true, format: 'iife', target: 'es2022', charset: 'utf8', minify: process.env.MIN !== '0', legalComments: 'none', write: false, logLevel: 'error' }).outputFiles[0].text;
const safe = s => s.replace(/<\/script/gi, '<\\/script');
let html = fs.readFileSync('src/rush/page.html', 'utf8'); if (!html.includes('__RUSH__') || !html.includes('</body>')) throw new Error('src/rush/page.html has changed');
html = html.replace('__RUSH__', () => safe(pre) + '\n' + safe(mini(eng)) + '\n' + safe(layer)).replace('</body>', () => fs.readFileSync('src/rush/ui.html', 'utf8') + '</body>');
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/rush.html', html); fs.rmSync('dist/rush-assets', { recursive: true, force: true });
console.log('dist/rush.html', html.length, 'bytes');
