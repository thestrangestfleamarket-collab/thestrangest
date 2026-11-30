// EMBER BOWL: the materials, the night's look (one of CINDERWATCH's five lands' light and weather), and the stadium as a diorama: the field on a slab of rock with its lines, numbers and names, stone stands all the way round and their crowd, benches, braziers, banners, goal posts, a scoreboard
const MU = 0.42 / 0.9144, MAT = {}, YD = 0.42, FW = 26.67 * YD, FL = 60 * YD;   // a yard on the table; half the field's width and length (end zones included)
const TEAMS = [{ name: 'EMBERS', jersey: C(0xc8401c), pants: C(0xe8dcc0), helmet: C(0xe2aa3c), sock: C(0xc8401c), css: '#e0622a' }, { name: 'FROST', jersey: C(0x2f5c9c), pants: C(0xc9d4e4), helmet: C(0xcfe0f4), sock: C(0x2f5c9c), css: '#5c96d8' }, { name: '', jersey: C(0xe8e8e8), pants: C(0x16181c), helmet: C(0x16181c), sock: C(0xe8e8e8), css: '#fff' }];
const STAD = { crowd: [], cheer: 0, board: null, boardKey: '', sticks: [] };
function initMaterials() {
  const tex = makeDetailTextures(); SH.uTexA.value = tex.albedo; SH.uTexH.value = tex.height;
  MAT.world = litMaterial('world'); MAT.inst = litMaterial('inst');
}
// the night: the light, mist, ground cover and falling weather of one of CINDERWATCH's lands; wet and wind are what it does to the game
const NIGHTS = [['CLEAR', 'ashen', 0, .15], ['SNOW', 'frost', .6, .3], ['EMBERS', 'ember', 0, .2], ['MIST', 'fen', .3, .05], ['DUST', 'dunes', 0, .6]];
function setLook(i) {
  const N = NIGHTS[i], b = BIOMES.find(x => x.key === N[1]) || BIOMES[0], L = lookOf(b); L.hi[0] *= 1.12; L.mi[0] *= 1.25; L.mist[2] *= .7; G.night = i;
  applyLook(L); setWeather(b.wx, true); SH.uWind.value = b.sway || 1; SH.uCover.value.fromArray(b.cover); SH.uCoverCol.value.fromArray(b.coverCol); SH.uCoverP.value.fromArray(b.coverP);
  STAD.moon = b.moonPos; const sc = LT.moon.shadow.camera; sc.left = -30; sc.right = 30; sc.top = 20; sc.bottom = -20; sc.updateProjectionMatrix();
  if (sim) { sim.wx.wet = N[2]; sim.wx.wind = N[3]; }
}
// words on the grass: each lit dot of CINDERWATCH's pixel letters laid as a small white slab
function fieldText(S, str, cx, cz, dot, rot, col) {
  const w = PX.measure(str), h = PX.CAP, cv = document.createElement('canvas'); cv.width = w + 2; cv.height = h + 4; const g = cv.getContext('2d'); PX.text(g, str, 1, 1, 1, '#ffffff'); const d = g.getImageData(0, 0, cv.width, cv.height).data, c = Math.cos(rot), s = Math.sin(rot);
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 128 && d[(y * cv.width + x) * 4] > 128) { const u = (x - cv.width / 2) * dot, v = (y - cv.height / 2) * dot; S.box(dot * 1.02, .012, dot * 1.02, cx + u * c - v * s, .028, cz + u * s + v * c, col, { jit: 0, rough: .8, emis: .01, r: [0, -rot, 0] }); }
}
// everything here is laid out in metres, a real stadium's, and put in the scene at MU: the table is the true thing made small
function buildStadium() {
  const YD = .9144, FW = 26.67 * YD, FL = 60 * YD, M = MU, S = new Soup(), turfA = C(0x3f6a34), turfB = C(0x375e2e), white = C(0xe8e6da), stone = COL.stone, stoneD = COL.stoneD, rng = makeRng(4242), met = { l: L_METAL, jit: 0 };
  const put = (soup, shadow) => { const m = new THREE.Mesh(soup.build(), MAT.world); m.scale.setScalar(M); m.castShadow = !!shadow; m.receiveShadow = true; m.frustumCulled = false; m.updateMatrixWorld(true); R.scene.add(m); return m; };
  const ZC = -5.5, NEAR = 8, FAR = 24, END = 15, RISE = .42, DEEP = .8;
  // the slab and the turf: a stripe every five yards, the end zones in each side's colour
  S.box(FL * 2 + 52, 3, FW * 2 + 58, 0, -1.53, ZC, COL.earthD, { l: L_DIRT, jit: .03 });
  for (let i = 0; i < 20; i++) S.box(5 * YD, .08, FW * 2, (-47.5 + i * 5) * YD, 0, 0, i % 2 ? turfA : turfB, { l: L_DIRT, rough: .97, jit: .02 });
  for (const s of [0, 1]) S.box(10 * YD, .08, FW * 2, (s ? 55 : -55) * YD, 0, 0, mulC(TEAMS[s].jersey, .7), { l: L_CLOTH, rough: .95, jit: 0 });
  S.box(FL * 2 + 14, .06, FW * 2 + 15, 0, -.02, 0, mulC(turfB, .62), { l: L_DIRT, jit: 0 });
  const line = (x, z, w, d) => S.box(w, .02, d, x, .05, z, white, { jit: 0, rough: .8, emis: .012 });
  for (let y = -50; y <= 50; y += 5) line(y * YD, 0, .1, FW * 2);
  for (const z of [-FW, FW]) line(0, z, FL * 2, .14); for (const x of [-FL, FL]) line(x, 0, .14, FW * 2); line(0, -FW - 1.9, FL * 2 + 3.6, .1); line(0, FW + 1.9, FL * 2 + 3.6, .1);
  for (let y = -49; y < 50; y++) if (y % 5) { for (const z of [-5.64, 5.64]) line(y * YD, z, .1, .6); for (const z of [-FW + .5, FW - .5]) line(y * YD, z, .1, .6); }
  for (const s of [-1, 1]) line(s * 48 * YD, 0, .1, .9);
  for (let y = -40; y <= 40; y += 10) for (const s of [-1, 1]) { fieldText(S, String(50 - Math.abs(y)), y * YD, s * 13.4, .26, s < 0 ? PI : 0, white); if (y) S.box(.5, .02, .28, y * YD + (y < 0 ? -1 : 1) * 2.6, .05, s * 13.4, white, { jit: 0, r: [0, PI / 4, 0] }); }
  for (const s of [0, 1]) fieldText(S, TEAMS[s].name, (s ? 55 : -55) * YD, 0, .52, s ? -HPI : HPI, white);
  fieldText(S, 'EMBER BOWL', 0, 0, .3, 0, mulC(white, .6));
  for (const x of [-50, 50]) for (const z of [-FW, FW]) S.box(.1, .45, .1, x * YD, .23, z, C(0xff6a10), { jit: 0, emis: .05 });   // pylons
  for (const x of [-60, 60]) for (const z of [-FW, FW]) S.box(.1, .45, .1, x * YD, .23, z, C(0xff6a10), { jit: 0, emis: .05 });
  // goal posts, to the inch: the bar ten feet up, eighteen and a half feet wide, the uprights thirty-five feet over it
  for (const s of [-1, 1]) { const x = s * FL, bx = x + s * 1.9; S.cyl(.17, 3.05, bx, 1.52, 0, COL.gold, { l: L_METAL, rough: .4, n: 12 }); S.box(1.9, .17, .17, x + s * .95, 3.05, 0, COL.gold, { l: L_METAL, rough: .4 }); S.box(.15, .15, 5.64, x, 3.05, 0, COL.gold, { l: L_METAL, rough: .4 });
    for (const z of [-2.82, 2.82]) { S.cyl(.07, 10.7, x, 3.05 + 5.35, z, COL.gold, { l: L_METAL, rough: .4, n: 10 }); S.box(.03, .5, .12, x, 13.5, z + .08, C(0xff7a20), { l: L_CLOTH, sway: 1.6, dbl: true, jit: 0 }); }
    S.cyl(.42, 1.8, bx, .9, 0, TEAMS[s < 0 ? 0 : 1].jersey, { l: L_CLOTH, n: 12 }); S.cyl(.5, .06, bx, .03, 0, COL.iron, { l: L_METAL, n: 12 }); }
  // the rock the stadium stands on
  for (let i = 0; i < 70; i++) { const a = i / 70 * TAU, rx = FL + 27, rz = FW + 30; S.rock(rng.range(4, 7.5), Math.cos(a) * rx * rng.range(.97, 1.04), rng.range(-7, -4.5), ZC + Math.sin(a) * rz * rng.range(.97, 1.04), i % 3 ? stoneD : COL.basalt, { sq: .8 }); }
  // the stands: stone steps all the way round, a plank seat on each, an iron rail at the front, stairs up the aisles, a wall and lamps at the back
  const people = [], step = (len, x, z, rows, side, alongX, sec) => { const bx = (wa, hh, da, a, y, d, c, o) => alongX ? S.box(wa, hh, da, x + a, y, z + side * d, c, o) : S.box(da, hh, wa, x + side * d, y, z + a, c, o);
    for (let r = 0; r < rows; r++) { const o = r * DEEP, h = .5 + r * RISE, yy = h;
      bx(len, h + .2, DEEP, 0, h / 2 - .1, o, r % 2 ? stone : stoneD, { l: L_MASON, jit: .03 });
      for (let t = -len / 2; t < len / 2 - .5; t += 9) { const l = Math.min(7.9, len / 2 - t - .3); if (l > .6) { bx(l, .05, .34, t + 1 + l / 2, yy + .42, .12, COL.wood, { l: L_WOOD, jit: .03 }); for (let q = .4; q < l; q += 2.4) bx(.06, .42, .2, t + 1 + q, yy + .21, .12, COL.woodD, { l: L_WOOD, jit: 0 }); } bx(.9, RISE / 2, DEEP / 2, t + .5, yy + RISE / 4, -.2, COL.basalt, { l: L_MASON, jit: .02 }); if (r % 6 === 0) bx(.05, .9, .05, t + .02, yy + .45, -.3, COL.iron, met); }
      if (r === 0) { for (let t = -len / 2; t <= len / 2 + .01; t += 2.5) bx(.05, 1.05, .05, t, yy + .52, -.36, COL.iron, met); bx(len, .05, .05, 0, yy + 1.05, -.36, COL.ironL, met); bx(len, .04, .04, 0, yy + .55, -.36, COL.iron, met); }
      if (r === rows - 1) { bx(len, 2.2, .3, 0, yy + 1.1, DEEP * .5 + .15, stoneD, { l: L_MASON, jit: .04 }); bx(len, .1, .4, 0, yy + 2.25, DEEP * .5 + .15, stone, { l: L_MASON }); for (let t = -len / 2 + 2; t <= len / 2 - 1; t += 8) { bx(.1, 2.6, .1, t, yy + 3.5, DEEP * .5 + .15, COL.woodD, met); bx(.34, .42, .34, t, yy + 4.9, DEEP * .5 + .15, COL.ironL, met); bx(.22, .26, .22, t, yy + 4.9, DEEP * .5 + .15, [3, 1.9, .8], { jit: 0, emis: .9 }); } }
      for (let t = -len / 2 + 1.3; t < len / 2 - .4; t += .56) { const tt = ((t + len / 2) % 9); if (tt < 1.2) continue; if (rng() > .16) { const a = t + rng.range(-.06, .06); people.push(alongX ? [x + a, yy + .44, z + side * (o + .12), 0, side, sec + ((t + len / 2) / len > .5 ? 1 : 0), r] : [x + side * (o + .12), yy + .44, z + a, side, 0, sec, r]); } } } };
  const zf = -(FW + 9), zn = FW + 9, xe = FL + 8;
  step(FL * 2 + 4, 0, zf, FAR, -1, true, 0); step(FL - 6, -(FL / 2 + 2), zn, NEAR, 1, true, 2); step(FL - 6, FL / 2 + 2, zn, NEAR, 1, true, 4); step(FW * 2 + 6, -xe, 0, END, -1, false, 6); step(FW * 2 + 6, xe, 0, END, 1, false, 7);
  // the corners: stone towers that close the bowl, a banner on each
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const rows = sz < 0 ? FAR : NEAR, hh = .5 + Math.min(rows, END) * RISE + 2, x = sx * (xe + 4), z = sz < 0 ? zf - 4 : zn + 2.5; S.box(9, hh, 9, x, hh / 2 - .1, z, stoneD, { l: L_MASON, jit: .04 }); S.box(9.6, .3, 9.6, x, hh, z, stone, { l: L_MASON }); for (let k = 0; k < 4; k++) S.box(1.2, .8, 1.2, x + (k % 2 ? 3.9 : -3.9), hh + .5, z + (k < 2 ? 3.9 : -3.9), stone, { l: L_MASON }); S.box(.5, 1.6, .06, x - sx * 4.53, hh * .55, z, [2.6, 1.7, .7], { jit: 0, emis: .7 });
    S.cyl(.09, 9, x, hh + 4.5, z, COL.woodD, { l: L_WOOD }); S.box(3, 2, .04, x + 1.6, hh + 7.8, z, TEAMS[sx < 0 ? 0 : 1].jersey, { l: L_CLOTH, sway: 1.4, dbl: true, jit: .05 }); }
  // the press box along the top of the far stand, its windows lit; banners on poles over it
  { const y = .5 + FAR * RISE + 2.4, z = zf - FAR * DEEP - 1.6; S.box(46, 3.4, 4.4, 0, y + 1.7, z, COL.woodD, { l: L_WOOD, jit: .03 }); S.box(47, .25, 5.2, 0, y + 3.5, z, COL.wood, { l: L_WOOD }); for (let k = -10; k <= 10; k++) { S.box(1.7, 1.3, .06, k * 2.1, y + 2, z + 2.21, [2.2, 1.6, .8], { jit: 0, emis: .55 }); S.box(.12, 1.5, .1, k * 2.1 + 1.05, y + 2, z + 2.22, COL.woodD, { l: L_WOOD, jit: 0 }); }
    for (let i = 0; i < 12; i++) { const x = -52 + i * 9.5; if (Math.abs(x) < 25) continue; S.cyl(.09, 8, x, y + 3, z, COL.woodD, { l: L_WOOD }); S.box(2.4, 3.2, .04, x + 1.3, y + 5.2, z, TEAMS[i % 2].jersey, { l: L_CLOTH, sway: 1.4, dbl: true, jit: .05 }); } }
  // four light masts: lattice towers with a bank of lamps each
  const masts = [[-(xe + 9), zf - 12], [xe + 9, zf - 12], [-(xe + 9), zn + 10], [xe + 9, zn + 10]];
  for (const [x, z] of masts) { const H = 34; for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) S.box(.22, H, .22, x + dx * .9, H / 2, z + dz * .9, COL.iron, { l: L_METAL, jit: 0, r: [dz * -.018, 0, dx * .018] });
    for (let y = 2; y < H; y += 2.6) { const k = 1 - y / H * .62; for (const a of [0, 1]) { S.box(a ? .1 : 1.8 * k, .1, a ? 1.8 * k : .1, x + (a ? .9 * k : 0), y, z + (a ? 0 : .9 * k), COL.iron, met); S.box(a ? .1 : 1.8 * k, .1, a ? 1.8 * k : .1, x - (a ? .9 * k : 0), y, z - (a ? 0 : .9 * k), COL.iron, met); } S.box(.07, 3.1, .07, x, y + 1.3, z + .9 * k, COL.iron, { l: L_METAL, jit: 0, r: [0, 0, .6] }); S.box(.07, 3.1, .07, x + .9 * k, y + 1.3, z, COL.iron, { l: L_METAL, jit: 0, r: [.6, 0, 0] }); }
    const ry = Math.atan2(-x, -z); S.box(7, 4.2, .5, x, H + 1.5, z, COL.iron, { l: L_METAL, jit: 0, r: [.35, ry, 0] }); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const u = (i - 2) * 1.3, v = (j - 1) * 1.25; S.box(.9, .9, .2, x + Math.cos(ry) * u + Math.sin(ry) * .32, H + 1.5 + v, z - Math.sin(ry) * u + Math.cos(ry) * .32, [5, 4.4, 3.4], { jit: 0, emis: 1, r: [.35, ry, 0] }); } }
  // the low wall round the grass and its boards
  const wall = (x, z, len, ax) => { ax ? S.box(len, 1.1, .3, x, .55, z, stoneD, { l: L_MASON, jit: .04 }) : S.box(.3, 1.1, len, x, .55, z, stoneD, { l: L_MASON, jit: .04 }); ax ? S.box(len, .08, .42, x, 1.14, z, stone, { l: L_MASON }) : S.box(.42, .08, len, x, 1.14, z, stone, { l: L_MASON });
    for (let t = -len / 2 + 2.6, k = 0; t < len / 2 - 2; t += 5.2, k++) { const c = k % 3 === 0 ? TEAMS[0].jersey : k % 3 === 1 ? COL.bone : TEAMS[1].jersey, sgn = (ax ? z : x) > 0 ? -1 : 1; ax ? S.box(4.6, .8, .04, x + t, .56, z + sgn * .17, c, { l: L_CLOTH, jit: .02 }) : S.box(.04, .8, 4.6, x + sgn * .17, .56, z + t, c, { l: L_CLOTH, jit: .02 }); ax ? S.box(3.2, .14, .05, x + t, .56, z + sgn * .18, mulC(c, .45), { jit: 0 }) : S.box(.05, .14, 3.2, x + sgn * .18, .56, z + t, mulC(c, .45), { jit: 0 }); } };
  wall(0, zf + .9, FL * 2 + 14, true); wall(-(xe - .9), 0, FW * 2 + 16, false); wall(xe - .9, 0, FW * 2 + 16, false); wall(-(FL / 2 + 5), zn - .9, FL - 3, true); wall(FL / 2 + 5, zn - .9, FL - 3, true);
  // the sidelines: yard markers, each side's bench and what lies on it, the water table, a rack of balls, the kicking net, cameras on their legs
  for (let yv = -40; yv <= 40; yv += 10) for (const z of [-(FW + 2.6), FW + 2.6]) { S.box(.5, .5, .08, yv * YD, .32, z, C(0xff6a10), { jit: 0, r: [z > 0 ? .25 : -.25, 0, 0] }); S.box(.3, .07, .09, yv * YD, .34, z, white, { jit: 0, r: [z > 0 ? .25 : -.25, 0, 0] }); }
  for (const sd of [-1, 1]) { const bx = sd * 9, bz = FW + 5; S.box(12, .08, .4, bx, .46, bz, COL.wood, { l: L_WOOD }); S.box(12, .4, .06, bx, .8, bz + .2, COL.woodD, { l: L_WOOD }); for (let dx = -5.6; dx <= 5.6; dx += 2.8) { S.box(.1, .46, .36, bx + dx, .23, bz, COL.woodD, { l: L_WOOD }); S.box(.08, .6, .08, bx + dx, .7, bz + .22, COL.woodD, { l: L_WOOD }); }
    for (let k = 0; k < 6; k++) { const hx = bx - 5 + k * 2; S.sph(.14, hx, .64, bz, TEAMS[sd < 0 ? 0 : 1].helmet, { l: L_METAL, rough: .3, w: 12, h: 8, jit: 0 }); S.box(.18, .02, .02, hx, .6, bz - .14, COL.ironL, met); S.box(.4, .03, .26, hx + .8, .52, bz, COL.bone, { l: L_CLOTH, jit: .03 }); S.cyl(.035, .2, hx - .5, .6, bz + .05, C(0x3d8fd0), { n: 8, jit: 0 }); }
    const tx = sd * 18; S.box(1.8, .06, .7, tx, .78, bz, COL.wood, { l: L_WOOD }); for (const dx of [-.8, .8]) for (const dz of [-.28, .28]) S.box(.06, .76, .06, tx + dx, .38, bz + dz, COL.woodD, { l: L_WOOD }); S.cyl(.2, .42, tx - .4, 1.03, bz, C(0xe07818), { n: 12, jit: 0 }); S.cyl(.21, .05, tx - .4, 1.26, bz, white, { n: 12, jit: 0 }); S.box(.05, .04, .1, tx - .4, .9, bz - .23, COL.ironL, met);
    for (let k = 0; k < 8; k++) S.cyl(.035, .09, tx + .1 + (k % 4) * .13, .85, bz - .12 + Math.floor(k / 4) * .16, white, { n: 6, rt: 1.3, jit: 0 });
    const rx = sd * 3; S.box(1.3, .05, .4, rx, .3, bz + 1.2, COL.ironL, { l: L_METAL }); for (const dx of [-.6, .6]) S.box(.04, .3, .36, rx + dx, .15, bz + 1.2, COL.iron, met); for (let k = 0; k < 6; k++) S.sph(.085, rx - .5 + k * .2, .41, bz + 1.2, C(0x7a4a26), { sc: [1, 1, 1.65], w: 8, h: 6, jit: 0 });
    const nx = sd * 24; for (const dz of [-1.1, 1.1]) S.box(.06, 3.2, .06, nx, 1.6, bz + dz, COL.ironL, { l: L_METAL }); S.box(.06, .06, 2.26, nx, 3.2, bz, COL.ironL, { l: L_METAL }); for (let k = 1; k < 16; k++) { S.box(.012, .012, 2.2, nx, k * .2, bz, COL.bone, { jit: 0 }); S.box(.012, 3.1, .012, nx, 1.6, bz - 1.1 + k * .1375, COL.bone, { jit: 0 }); } }
  for (const [cx, cz, ry] of [[-FL - 3, FW + 4, -2.3], [FL + 3, FW + 4, 2.3], [0, FW + 7, PI], [-FL * .6, -FW - 4, .4], [FL * .6, -FW - 4, -.4], [-FL - 5, 0, HPI], [FL + 5, 0, -HPI]]) { for (let k = 0; k < 3; k++) { const a = k / 3 * TAU; S.box(.04, 1.5, .04, cx + Math.sin(a) * .26, .72, cz + Math.cos(a) * .26, COL.iron, { l: L_METAL, jit: 0, r: [Math.cos(a) * .32, 0, -Math.sin(a) * .32] }); }
    S.box(.24, .26, .5, cx, 1.58, cz, [.1, .1, .12], { l: L_METAL, jit: 0, r: [0, ry, 0] }); S.cyl(.08, .2, cx + Math.sin(ry) * .34, 1.58, cz + Math.cos(ry) * .34, [.05, .05, .06], { n: 12, jit: 0, r: [HPI, 0, -ry] }); S.box(.04, .04, .04, cx, 1.74, cz, [4, .3, .2], { jit: 0, emis: 1 }); S.box(.3, .04, .04, cx - Math.cos(ry) * .2, 1.4, cz + Math.sin(ry) * .2 - .3, COL.iron, met); }
  // the scoreboard's frame over the far stand
  const BX = -30, BY = .5 + FAR * RISE + 13, BZ = zf - FAR * DEEP - 4.2; for (const dx of [-7.5, 7.5]) S.box(.6, BY + 4, .6, BX + dx, (BY + 4) / 2, BZ, COL.iron, { l: L_METAL }); S.box(17.6, 7.6, .5, BX, BY, BZ - .3, COL.woodD, { l: L_WOOD }); S.box(18.4, .4, 1.2, BX, BY + 4, BZ, COL.wood, { l: L_WOOD }); for (const dx of [-9.4, 9.4]) for (let k = 0; k < 3; k++) S.box(1.2, 1.6, .9, BX + dx, BY - 2.4 + k * 2.2, BZ, [.08, .08, .09], { jit: 0 });
  put(S, true);
  // the grass, blade by blade
  { const G0 = new Soup(), g1 = C(0x4f8a3a), g2 = C(0x6aa648); for (let i = 0; i < 22000; i++) { const x = rng.range(-FL - 5, FL + 5), z = rng.range(-FW - 6, FW + 6), inb = Math.abs(x) < FL && Math.abs(z) < FW, hh = inb ? rng.range(.05, .09) : rng.range(.08, .2); G0.cone(.016, hh, x, .04 + hh / 2, z, mulC(rng() < .5 ? g1 : g2, rng.range(.6, 1)), { n: 3, sway: .5, jit: 0, r: [rng.range(-.3, .3), rng() * TAU, rng.range(-.3, .3)] }); } STAD.grass = put(G0, false); }
  // the crowd, every one a person: the front rows in full, the rows behind plainer; eight sections that jump one after another when the house cheers
  const secs = []; for (let i = 0; i < 8; i++) secs.push(new Soup());
  for (const [x, y, z, sx, sz, sec, row] of people) { const f = rng(), c = mulC(f < .36 ? TEAMS[0].jersey : f < .7 ? TEAMS[1].jersey : rng.pick([COL.clothT, COL.clothD, COL.leather, COL.bone, COL.slate]), rng.range(.7, 1.1)), k = rng.range(.92, 1.1), h = .55 * k, w = rng.range(.38, .5), C2 = secs[sec], sk = mulC(COL.skin, rng.range(.5, 1.1)), tr = mulC(rng.pick([COL.clothD, COL.slate, COL.leather]), rng.range(.5, .9)), hair = mulC(rng.pick([COL.black, COL.woodD, COL.bone, COL.leather]), rng.range(.6, 1.1)), near = row < 5;
    const fx = -sx, fz = -sz, B = (wa, hh, df, a2, u, d2, col, o2) => C2.box(sx ? df : wa, hh, sx ? wa : df, x + (sx ? 0 : a2) + fx * d2, y + u, z + (sx ? a2 : 0) + fz * d2, col, o2 || { l: L_CLOTH, jit: .06 }), up = rng() < .1;
    B(w, h, .24, 0, h / 2, 0, c); B(.2, .23, .22, 0, h + .16, .01, sk, { jit: .04 }); B(.215, .09, .23, 0, h + .29, -.005, hair, { jit: .04 });
    if (!near) { B(w * .9, .15, .46, 0, .04, .2, tr); if (up) B(w + .16, .5, .1, 0, h + .2, 0, c); continue; }
    B(.05, .06, .03, 0, h + .14, .125, mulC(sk, .9), { jit: 0 });
    for (const sd of [-1, 1]) { B(.15, .15, .46, sd * w * .27, .04, .2, tr); B(.13, .44, .13, sd * w * .27, -.2, .4, tr); B(.12, .08, .26, sd * w * .27, -.4, .45, COL.black, { jit: 0 });
      if (up) { B(.1, .5, .1, sd * (w / 2 + .05), h + .2, 0, c); B(.1, .1, .1, sd * (w / 2 + .05), h + .5, 0, sk, { jit: 0 }); } else { B(.1, .32, .1, sd * (w / 2 + .05), h * .68, .01, c); B(.09, .09, .28, sd * (w / 2 + .05), h * .38, .14, sk, { jit: 0 }); } }
    const q = rng(); if (q < .22) { B(.23, .07, .24, 0, h + .33, 0, c); B(.2, .025, .12, 0, h + .3, .17, mulC(c, .8)); } else if (q < .36) B(w + .03, .09, .27, 0, h - .04, 0, mulC(f < .5 ? TEAMS[0].helmet : TEAMS[1].helmet, .9)); else if (q < .42) { B(.03, .7, .03, w / 2 + .1, h + .35, .08, COL.woodD, { l: L_WOOD, jit: 0 }); B(.4, .26, .015, w / 2 + .32, h + .56, .08, c, { l: L_CLOTH, sway: .8, dbl: true, jit: 0 }); } }
  secs.forEach(C2 => STAD.crowd.push(put(C2, false))); STAD.people = people.length;
  { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 104; const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(16.6, 6.74), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(.85, .85, .85), toneMapped: false })); m.position.set(BX * M, BY * M, (BZ + .02) * M); m.scale.setScalar(M); R.scene.add(m); STAD.board = { cv, t, g: cv.getContext('2d') }; }
  // the fires: great iron bowls on stone piers at the corners of the grass and along the far wall, and the cauldron on the far stand; with the masts they are the light
  const B = new Soup(), spots = [[-FL - 4, FW + 4.5], [FL + 4, FW + 4.5], [-FL - 4, -FW - 4.5], [FL + 4, -FW - 4.5], [-FL * .5, -FW - 6], [0, -FW - 6], [FL * .5, -FW - 6], [0, FW + 6.8], [-FL * .62, FW + 6.5], [FL * .62, FW + 6.5]];
  spots.forEach(([x, z], i) => { const h = i < 4 ? 4.2 : 3, r = i < 4 ? .85 : .6; B.cyl(.34, h, x, h / 2, z, stoneD, { l: L_MASON, n: 8 }); B.cyl(.55, .3, x, .15, z, stone, { l: L_MASON, n: 8 }); B.cyl(r, .5, x, h + .25, z, COL.ironL, { l: L_METAL, rt: 1.5, n: 12 }); B.cyl(r * 1.52, .06, x, h + .5, z, COL.iron, { l: L_METAL, n: 12 });
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; B.box(.4, .28, .24, x + Math.sin(a) * .62, .14, z + Math.cos(a) * .62, k % 2 ? stone : stoneD, { l: L_MASON, jit: .05, r: [0, a, 0] }); } for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + i; B.cyl(.09, r * 1.9, x, h + .62, z, COL.woodD, { l: L_WOOD, n: 6, r: [1.15, a, 0] }); B.box(.04, .7, .04, x + Math.sin(a) * r * .8, h - .1, z + Math.cos(a) * r * .8, COL.iron, { l: L_METAL, jit: 0, r: [Math.cos(a) * .7, 0, -Math.sin(a) * .7] }); }
    addFlame({ x: x * M, y: (h + .8) * M, z: z * M, size: i < 4 ? .85 : .6, layers: i < 4 ? 2 : 1, glow: 1 });
    LT.emitters[i] = { x: x * M, y: (h + 2.4) * M, z: z * M, r: 1, g: .56, b: .26, I: i < 4 ? 46 : 30, range: i < 4 ? 17 : 13, on: 1, alive: true, seed: rng() * 50, spot: false, fl: 1, _spot: 0 }; });
  // the masts' light falls on the grass from each corner, white
  masts.forEach(([x, z], i) => { if (i < 2) LT.emitters[spots.length + i] = { x: x * M * .62, y: 9, z: z * M * .5, r: 1, g: .94, b: .82, I: 60, range: 30, on: 1, alive: true, seed: 0, spot: false, fl: 0, _spot: 0 }; });
  const CX = 30, CY = .5 + FAR * RISE + 2.4, CZ = zf - FAR * DEEP - 5; B.cyl(2.6, 2.2, CX, CY + 5.4, CZ, COL.iron, { l: L_METAL, rt: 1.4, n: 14 }); B.cyl(.9, CY + 4.4, CX, (CY + 4.4) / 2, CZ, COL.basalt, { l: L_ROCK, n: 10 }); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; B.box(.14, 3, .14, CX + Math.sin(a) * 2.2, CY + 3.4, CZ + Math.cos(a) * 2.2, COL.iron, { l: L_METAL, jit: 0, r: [Math.cos(a) * .6, 0, -Math.sin(a) * .6] }); }
  addFlame({ x: CX * M, y: (CY + 7) * M, z: CZ * M, size: 2.6, layers: 2, glow: 1.2, smoke: 1 }); LT.beaconPos = { x: CX * M, y: (CY + 9) * M, z: CZ * M }; LT.beaconBase = 900; LT.beaconLevel = 1; LT.beaconOn = 1;
  put(B, true);
  // the chain crew's sticks on the far sideline: the line of scrimmage and the line to gain
  for (const c of [[.3, .6, 1.4], [1.4, 1.0, .2]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(.05, 2.4, .05).translate(0, 1.2, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0], c[1], c[2]), toneMapped: false })); m.position.z = -(FW + 2) * M; m.scale.setScalar(M); m.add(new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .04, 14).rotateX(HPI).translate(0, 2.4, 0), m.material)); R.scene.add(m); STAD.sticks.push(m); }
}
// the house: its sections hop in turn while it cheers; the scoreboard is repainted when the score or clock changes
function updateStadium(dt) {
  STAD.cheer = Math.max(0, STAD.cheer - dt * .45); const k = Math.min(1, STAD.cheer);
  STAD.crowd.forEach((m, i) => { m.position.y = k * .09 * Math.abs(Math.sin(G.t * 7 + i * 1.1)); });
  const mm = Math.floor(sim.clock / 60), ss = String(Math.floor(sim.clock % 60)).padStart(2, '0'), key = [sim.score, sim.q, mm, ss, sim.phase === 'over', sim.down, sim.poss].join('|'); if (key === STAD.boardKey) return; STAD.boardKey = key;
  const g = STAD.board.g; g.fillStyle = '#0a0c12'; g.fillRect(0, 0, 256, 104); g.fillStyle = TEAMS[0].css; g.fillRect(4, 4, 122, 44); g.fillStyle = TEAMS[1].css; g.fillRect(130, 4, 122, 44);
  PX.text(g, TEAMS[0].name, 65, 8, 2, '#fff', { align: 'c' }); PX.text(g, TEAMS[1].name, 191, 8, 2, '#fff', { align: 'c' }); PX.text(g, String(sim.score[0]), 65, 27, 2, '#fff', { align: 'c' }); PX.text(g, String(sim.score[1]), 191, 27, 2, '#fff', { align: 'c' });
  PX.text(g, sim.phase === 'over' ? 'FINAL' : 'Q' + Math.min(4, sim.q) + '  ' + mm + ':' + ss, 128, 56, 2, '#ffe2a0', { align: 'c' }); PX.text(g, sim.phase === 'over' ? '' : sim.downText + '  ' + sim.yard, 128, 80, 2, '#ffe2a0', { align: 'c' }); STAD.board.t.needsUpdate = true;
}
