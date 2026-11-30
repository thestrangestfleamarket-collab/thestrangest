// EMBER BOWL: the materials, the night's look (one of CINDERWATCH's five lands' light and weather), and the stadium as a diorama: the field on a slab of rock with its lines, numbers and names, stone stands all the way round and their crowd, benches, braziers, banners, goal posts, a scoreboard
const MAT = {}, YD = 0.42, FW = 26.67 * YD, FL = 60 * YD;   // a yard on the table; half the field's width and length (end zones included)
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
function buildStadium() {
  const S = new Soup(), turfA = C(0x3f6a34), turfB = C(0x375e2e), white = C(0xe8e6da), stone = COL.stone, stoneD = COL.stoneD, rng = makeRng(4242);
  // the slab and the turf: a stripe every five yards, the end zones in each side's colour
  S.box(FL * 2 + 11, 1.4, FW * 2 + 12, 0, -.72, 0, COL.earthD, { l: L_DIRT, jit: .03 });
  for (let i = 0; i < 20; i++) S.box(5 * YD, .04, FW * 2, (-47.5 + i * 5) * YD, 0, 0, i % 2 ? turfA : turfB, { l: L_DIRT, rough: .97, jit: .02 });
  for (const s of [0, 1]) S.box(10 * YD, .04, FW * 2, (s ? 55 : -55) * YD, 0, 0, mulC(TEAMS[s].jersey, .7), { l: L_CLOTH, rough: .95, jit: 0 });
  S.box(FL * 2 + 4.4, .03, FW * 2 + 4.6, 0, -.012, 0, mulC(turfB, .62), { l: L_DIRT, jit: 0 });
  const line = (x, z, w, d) => S.box(w, .012, d, x, .027, z, white, { jit: 0, rough: .8, emis: .012 });
  for (let y = -50; y <= 50; y += 5) line(y * YD, 0, y % 10 === 0 ? .09 : .06, FW * 2);
  for (const z of [-FW, FW]) line(0, z, FL * 2, .1); for (const x of [-FL, FL]) line(x, 0, .1, FW * 2);
  for (let y = -49; y < 50; y++) if (y % 5) for (const z of [-6.2, 6.2]) line(y * YD, z * YD, .03, .22);
  for (let y = -40; y <= 40; y += 10) for (const s of [-1, 1]) fieldText(S, String(50 - Math.abs(y)), y * YD, s * 17 * YD, .13, s < 0 ? PI : 0, white);
  for (const s of [0, 1]) fieldText(S, TEAMS[s].name, (s ? 55 : -55) * YD, 0, .22, s ? -HPI : HPI, white);
  fieldText(S, 'EMBER BOWL', 0, 0, .12, 0, mulC(white, .6));
  for (const x of [-50, 50]) for (const z of [-FW, FW]) S.box(.1, .26, .1, x * YD, .13, z, C(0xff6a10), { jit: 0, emis: .05 });   // pylons
  // goal posts
  for (const s of [-1, 1]) { const x = s * (FL + .15); S.cyl(.07, 1.3, x, .65, 0, COL.gold, { l: L_METAL, rough: .4 }); S.box(.1, .1, 2.7, x, 1.3, 0, COL.gold, { l: L_METAL, rough: .4 }); for (const z of [-1.3, 1.3]) S.cyl(.05, 2.6, x, 2.6, z, COL.gold, { l: L_METAL, rough: .4 }); }
  // the rock the stadium stands on
  for (let i = 0; i < 54; i++) { const a = i / 54 * TAU, rx = FL + 7, rz = FW + 7.6; S.rock(rng.range(1.2, 2.3), Math.cos(a) * rx * rng.range(.97, 1.04), rng.range(-2.6, -1.8), Math.sin(a) * rz * rng.range(.97, 1.04), i % 3 ? stoneD : COL.basalt, { sq: .8 }); }
  // benches on the near sideline, a water barrel by each
  for (const s of [-1, 1]) { S.box(5.2, .08, .26, s * 6.2, .26, FW + 1.25, COL.wood, { l: L_WOOD }); for (const dx of [-2.3, 0, 2.3]) S.box(.1, .26, .22, s * 6.2 + dx, .13, FW + 1.25, COL.woodD, { l: L_WOOD }); S.cyl(.2, .42, s * 9.4, .21, FW + 1.3, COL.woodL, { l: L_WOOD, n: 8 }); }
  // the stands: stone steps all the way round, the far side tallest, the near side low so the field is seen over it; gaps for the tunnels
  const people = [], step = (len, x, y, z, rows, side, alongX, sec) => { for (let r = 0; r < rows; r++) { const o = r * .75, h = .42 + r * .42, yy = .3 + r * .42;
      if (alongX) S.box(len, h, .75, x, h / 2 - .1, z + side * o, r % 2 ? stone : stoneD, { l: L_MASON, jit: .04 }); else S.box(.75, h, len, x + side * o, h / 2 - .1, z, r % 2 ? stone : stoneD, { l: L_MASON, jit: .04 });
      { const pl = (t0, l) => alongX ? S.box(l, .035, .3, x + t0, yy + .14, z + side * (o + .08), COL.wood, { l: L_WOOD, jit: .03 }) : S.box(.3, .035, l, x + side * (o + .08), yy + .14, z + t0, COL.wood, { l: L_WOOD, jit: .03 });
        const post = (t, hh, yb, dz, c, wd = .035) => alongX ? S.box(wd, hh, wd, x + t, yb + hh / 2, z + side * (o + dz), c, { l: L_METAL, jit: 0 }) : S.box(wd, hh, wd, x + side * (o + dz), yb + hh / 2, z + t, c, { l: L_METAL, jit: 0 });
        for (let t = -len / 2; t < len / 2 - .1; t += 6) { const l = Math.min(5.3, len / 2 - t - .2); if (l > .4) pl(t + .35 + l / 2, l); for (let k = 0; k < 3; k++) (alongX ? S.box(.5, .14, .24, x + t, yy - .12 + k * .14 - .14, z + side * (o - .25 + k * .25), COL.basalt, { l: L_MASON, jit: .02 }) : S.box(.24, .14, .5, x + side * (o - .25 + k * .25), yy - .12 + k * .14 - .14, z + t, COL.basalt, { l: L_MASON, jit: .02 })); }
        for (let t = -len / 2 + .2; t < len / 2; t += .9) post(t, .09, yy + .04, .08, COL.woodD, .05);
        if (r === 0) { for (let t = -len / 2; t <= len / 2 + .01; t += 1.5) post(t, .5, yy, -.36, COL.iron); alongX ? S.box(len, .035, .035, x, yy + .5, z + side * (o - .36), COL.ironL, { l: L_METAL, jit: 0 }) : S.box(.035, .035, len, x + side * (o - .36), yy + .5, z, COL.ironL, { l: L_METAL, jit: 0 }); alongX ? S.box(len, .03, .03, x, yy + .27, z + side * (o - .36), COL.iron, { l: L_METAL, jit: 0 }) : S.box(.03, .03, len, x + side * (o - .36), yy + .27, z, COL.iron, { l: L_METAL, jit: 0 }); }
        if (r === rows - 1) { const bw = side * (o + .42), hh = .9; alongX ? S.box(len, hh, .12, x, yy + hh / 2, z + bw, stoneD, { l: L_MASON, jit: .04 }) : S.box(.12, hh, len, x + bw, yy + hh / 2, z, stoneD, { l: L_MASON, jit: .04 }); for (let t = -len / 2; t <= len / 2 + .01; t += 3) { post(t, 1.5, yy + hh, .42, COL.woodD, .06); const px = alongX ? x + t : x + bw, pz = alongX ? z + bw : z + t; S.box(.14, .18, .14, px, yy + hh + 1.56, pz, COL.ironL, { l: L_METAL, jit: 0 }); S.box(.09, .1, .09, px, yy + hh + 1.56, pz, [3, 1.9, .8], { jit: 0, emis: .9 }); } } }
      for (let t = -len / 2 + .5; t < len / 2 - .5; t += .42) if (rng() > .1) people.push(alongX ? [x + t + rng.range(-.08, .08), yy + .22, z + side * o, 0, side, sec + ((t + len / 2) / len > .5 ? 1 : 0)] : [x + side * o, yy + .22, z + t + rng.range(-.08, .08), side, 0, sec]); } };
  step(FL * 2 - 5, 0, 0, -(FW + 2.3), 7, -1, true, 0); step(FL - 4, -(FL / 2 + .6), 0, FW + 2.5, 2, 1, true, 2); step(FL - 4, FL / 2 + .6, 0, FW + 2.5, 2, 1, true, 4);
  step(FW * 2 - 3, -(FL + 2.4), 0, 0, 4, -1, false, 6); step(FW * 2 - 3, FL + 2.4, 0, 0, 4, 1, false, 7);
  // the crowd, in eight sections that jump one after another when the house cheers
  const secs = []; for (let i = 0; i < 8; i++) secs.push(new Soup());
  for (const [x, y, z, sx, sz, sec] of people) { const f = rng(), c = mulC(f < .36 ? TEAMS[0].jersey : f < .7 ? TEAMS[1].jersey : rng.pick([COL.clothT, COL.clothD, COL.leather, COL.bone, COL.slate]), rng.range(.7, 1.1)), h = rng.range(.26, .36), w = rng.range(.2, .27), C2 = secs[sec], sk = mulC(COL.skin, rng.range(.5, 1.1)), tr = mulC(rng.pick([COL.clothD, COL.slate, COL.leather]), rng.range(.5, .9)), hair = mulC(rng.pick([COL.black, COL.woodD, COL.bone, COL.leather]), rng.range(.6, 1.1));
    // facing the field is -(sx, sz); B(across, up, toward the field) places a box in his own frame
    const fx = -sx, fz = -sz, B = (wa, hh, df, a2, u, d2, col, o2) => C2.box(sx ? df : wa, hh, sx ? wa : df, x + (sx ? 0 : a2) + fx * d2, y + u, z + (sx ? a2 : 0) + fz * d2, col, o2 || { l: L_CLOTH, jit: .06 }), up = rng() < .1;
    B(w, h, .15, 0, h / 2, 0, c); B(.13, .13, .13, 0, h + .085, .01, sk, { jit: .05 }); B(.14, .06, .14, 0, h + .16, -.005, hair, { jit: .05 });
    for (const sd of [-1, 1]) { B(.09, .09, .26, sd * w * .27, .02, .13, tr); if (y < 1) B(.08, .2, .08, sd * w * .27, -.1, .24, tr);
      if (up) { B(.06, .26, .06, sd * (w / 2 + .03), h + .1, 0, c); B(.065, .06, .065, sd * (w / 2 + .03), h + .25, 0, sk, { jit: 0 }); } else B(.06, .2, .06, sd * (w / 2 + .03), h * .62, .01, c); }
    const q = rng(); if (q < .22) { B(.15, .05, .15, 0, h + .19, 0, c); B(.13, .02, .08, 0, h + .17, .1, mulC(c, .8)); } else if (q < .36) B(w + .02, .05, .17, 0, h - .02, 0, mulC(f < .5 ? TEAMS[0].helmet : TEAMS[1].helmet, .9)); else if (q < .42) { B(.02, .34, .02, w / 2 + .06, h + .2, .05, COL.woodD, { l: L_WOOD, jit: 0 }); B(.2, .13, .012, w / 2 + .17, h + .3, .05, c, { l: L_CLOTH, sway: .8, dbl: true, jit: 0 }); } }
  secs.forEach((C2, i) => { const m = new THREE.Mesh(C2.build(), MAT.world); m.receiveShadow = true; m.frustumCulled = false; R.scene.add(m); STAD.crowd.push(m); });
  // banners on poles behind the far stand: they move in the wind
  for (let i = 0; i < 8; i++) { const x = (-52 + i * 15) * YD, z = -(FW + 8.4), c = TEAMS[i % 2].jersey; if (Math.abs(x + 12) < 4) continue; S.cyl(.05, 5.2, x, 2.6 + 1.6, z, COL.woodD, { l: L_WOOD }); S.box(.9, 1.3, .03, x + .5, 6.1, z, c, { l: L_CLOTH, sway: 1.4, dbl: true, jit: .05 }); }
  // the scoreboard's frame, on two timbers behind the far stand
  { const x = -12, z = -(FW + 8.3); for (const dx of [-2.6, 2.6]) S.box(.22, 6.6, .22, x + dx, 3.3, z, COL.woodD, { l: L_WOOD }); S.box(6.5, 2.8, .16, x, 6.1, z - .06, COL.woodD, { l: L_WOOD }); S.box(6.9, .18, .4, x, 7.6, z, COL.wood, { l: L_WOOD }); }
  // what a man standing on the grass would see: blades of it, the low wall and its boards, pads on the posts, the sideline's markers, the benches' kit, cameras, the net
  { const g1 = C(0x4f8a3a), g2 = C(0x6aa648), S0 = S; { const S = new Soup(); for (let i = 0; i < 5200; i++) { const x = rng.range(-FL - 1.6, FL + 1.6), z = rng.range(-FW - 1.7, FW + 1.7), inb = Math.abs(x) < FL && Math.abs(z) < FW, hh = inb ? rng.range(.035, .06) : rng.range(.06, .16); S.cone(.012, hh, x, .02 + hh / 2, z, mulC(rng() < .5 ? g1 : g2, rng.range(.6, 1)), { n: 3, sway: .5, jit: 0, r: [rng.range(-.3, .3), rng() * TAU, rng.range(-.3, .3)] }); } const gm = new THREE.Mesh(S.build(), MAT.world); gm.receiveShadow = true; gm.frustumCulled = false; R.scene.add(gm); STAD.grass = gm; }
    const wall = (x, z, len, ax) => { ax ? S.box(len, .5, .12, x, .25, z, stoneD, { l: L_MASON, jit: .04 }) : S.box(.12, .5, len, x, .25, z, stoneD, { l: L_MASON, jit: .04 }); ax ? S.box(len, .05, .18, x, .52, z, stone, { l: L_MASON }) : S.box(.18, .05, len, x, .52, z, stone, { l: L_MASON });
      for (let t = -len / 2 + 1.2, k = 0; t < len / 2 - 1; t += 2.4, k++) { const c = k % 3 === 0 ? TEAMS[0].jersey : k % 3 === 1 ? COL.bone : TEAMS[1].jersey, sgn = (ax ? z : x) > 0 ? -1 : 1; ax ? S.box(2.1, .34, .02, x + t, .26, z + sgn * .07, c, { l: L_CLOTH, jit: .02 }) : S.box(.02, .34, 2.1, x + sgn * .07, .26, z + t, c, { l: L_CLOTH, jit: .02 }); ax ? S.box(1.5, .06, .025, x + t, .26, z + sgn * .075, mulC(c, .45), { jit: 0 }) : S.box(.025, .06, 1.5, x + sgn * .075, .26, z + t, mulC(c, .45), { jit: 0 }); } };
    wall(0, -(FW + 1.85), FL * 2 + 3.2, true); wall(-(FL + 1.75), 0, FW * 2 + 3.6, false); wall(FL + 1.75, 0, FW * 2 + 3.6, false); wall(-(FL / 2 + 1.4), FW + 1.95, FL - 2, true); wall(FL / 2 + 1.4, FW + 1.95, FL - 2, true);
    for (const sd of [-1, 1]) { const x = sd * (FL + .15); S.cyl(.16, .75, x, .4, 0, TEAMS[sd < 0 ? 0 : 1].jersey, { l: L_CLOTH, n: 10 }); S.cyl(.2, .05, x, .03, 0, COL.iron, { l: L_METAL, n: 10 }); for (const z of [-1.3, 1.3]) S.box(.03, .3, .08, x, 3.86, z + .05, C(0xff7a20), { l: L_CLOTH, sway: 1.6, dbl: true, jit: 0 }); }
    for (let yv = -40; yv <= 40; yv += 10) for (const z of [-(FW + .7), FW + .7]) { S.box(.34, .3, .05, yv * YD, .2, z, C(0xff6a10), { jit: 0, r: [z > 0 ? .25 : -.25, 0, 0] }); S.box(.2, .04, .055, yv * YD, .22, z, white, { jit: 0, r: [z > 0 ? .25 : -.25, 0, 0] }); }
    for (const sd of [-1, 1]) { const bx = sd * 6.2, bz = FW + 1.25; S.box(5.2, .3, .05, bx, .5, bz + .16, COL.woodD, { l: L_WOOD }); for (let k = 0; k < 4; k++) { const hx = bx - 2 + k * 1.3; S.sph(.13, hx, .43, bz, TEAMS[sd < 0 ? 0 : 1].helmet, { l: L_METAL, rough: .3, w: 10, h: 8, jit: 0 }); S.box(.16, .02, .02, hx, .4, bz - .13, COL.ironL, { l: L_METAL, jit: 0 }); S.box(.3, .02, .2, hx + .5, .31, bz, COL.bone, { l: L_CLOTH, jit: .03 }); }
      const tx = sd * 10.6; S.box(1.3, .05, .5, tx, .62, bz, COL.wood, { l: L_WOOD }); for (const dx of [-.6, .6]) for (const dz of [-.2, .2]) S.box(.05, .6, .05, tx + dx, .3, bz + dz, COL.woodD, { l: L_WOOD }); S.cyl(.17, .34, tx - .3, .82, bz, C(0xe07818), { n: 10, jit: 0 }); S.cyl(.18, .04, tx - .3, 1.0, bz, white, { n: 10, jit: 0 }); S.box(.04, .03, .08, tx - .3, .7, bz - .19, COL.ironL, { l: L_METAL, jit: 0 });
      for (let k = 0; k < 6; k++) S.cyl(.03, .07, tx + .1 + (k % 3) * .11, .68, bz - .1 + Math.floor(k / 3) * .12, white, { n: 6, rt: 1.3, jit: 0 });
      const rx = sd * 2.6; S.box(.7, .04, .3, rx, .2, bz + .5, COL.ironL, { l: L_METAL }); for (let k = 0; k < 4; k++) S.sph(.1, rx - .24 + k * .16, .31, bz + .5, C(0x7a4a26), { sc: [1, 1, 1.7], w: 8, h: 6, jit: 0 });
      const nx = sd * 14.2; for (const dz of [-.7, .7]) S.box(.05, 2.2, .05, nx, 1.1, bz + dz, COL.ironL, { l: L_METAL }); S.box(.05, .05, 1.45, nx, 2.2, bz, COL.ironL, { l: L_METAL }); for (let k = 1; k < 10; k++) { S.box(.012, .012, 1.4, nx, k * .22, bz, COL.bone, { jit: 0 }); S.box(.012, 2.1, .012, nx, 1.1, bz - .7 + k * .14, COL.bone, { jit: 0 }); } }
    for (const [cx, cz, ry] of [[-FL - .9, FW + .9, -2.3], [FL + .9, FW + .9, 2.3], [0, FW + 1.75, PI], [-FL * .6, -FW - 1.2, .4], [FL * .6, -FW - 1.2, -.4]]) { for (let k = 0; k < 3; k++) { const a = k / 3 * TAU; S.box(.03, 1.25, .03, cx + Math.sin(a) * .2, .6, cz + Math.cos(a) * .2, COL.iron, { l: L_METAL, jit: 0, r: [Math.cos(a) * .3, 0, -Math.sin(a) * .3] }); }
      S.box(.2, .2, .42, cx, 1.32, cz, [.1, .1, .12], { l: L_METAL, jit: 0, r: [0, ry, 0] }); S.cyl(.07, .14, cx + Math.sin(ry) * .27, 1.32, cz + Math.cos(ry) * .27, [.05, .05, .06], { n: 10, jit: 0, r: [HPI, 0, -ry] }); S.box(.03, .03, .03, cx, 1.45, cz, [4, .3, .2], { jit: 0, emis: 1 }); } }
  const mesh = new THREE.Mesh(S.build(), MAT.world); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; R.scene.add(mesh);
  { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 104; const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6.1, 2.48), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(.85, .85, .85), toneMapped: false })); m.position.set(-12, 6.1, -(FW + 8.3) + .04); R.scene.add(m); STAD.board = { cv, t, g: cv.getContext('2d') }; }
  // braziers: iron bowls on posts at the corners, along the far side and by the benches, each a flame and a lamp; a cauldron behind the far stand is the great fire
  const B = new Soup(), spots = [[-FL - 1, FW + 1], [FL + 1, FW + 1], [-FL - 1, -FW - 1], [FL + 1, -FW - 1], [-FL * .5, -FW - 1.2], [0, -FW - 1.2], [FL * .5, -FW - 1.2], [0, FW + 2.2], [-FL * .55, FW + 1.6], [FL * .55, FW + 1.6]];
  spots.forEach(([x, z], i) => { const h = i < 4 ? 2.2 : 1.6; B.cyl(.07, h, x, h / 2, z, COL.iron, { l: L_METAL }); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; B.box(.16, .12, .1, x + Math.sin(a) * .22, .06, z + Math.cos(a) * .22, k % 2 ? stone : stoneD, { l: L_MASON, jit: .05, r: [0, a, 0] }); } for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + i; B.cyl(.045, .4, x, h + .22, z, COL.woodD, { l: L_WOOD, n: 6, r: [1.1, a, 0] }); B.box(.02, .3, .02, x + Math.sin(a) * .2, h - .1, z + Math.cos(a) * .2, COL.iron, { l: L_METAL, jit: 0, r: [Math.cos(a) * .7, 0, -Math.sin(a) * .7] }); } B.cyl(.3, .22, x, h + .1, z, COL.ironL, { l: L_METAL, rt: 1.5, n: 8 });
    addFlame({ x, y: h + .32, z, size: i < 4 ? .7 : .5, layers: i < 4 ? 2 : 1, glow: 1 });
    LT.emitters[i] = { x, y: h + .6, z, r: 1, g: .56, b: .26, I: i < 4 ? 46 : 30, range: i < 4 ? 17 : 13, on: 1, alive: true, seed: rng() * 50, spot: false, fl: 1, _spot: 0 }; });
  B.cyl(1.1, .9, 6, 4.6, -(FW + 8.6), COL.iron, { l: L_METAL, rt: 1.4, n: 10 }); B.cyl(.3, 4.2, 6, 2.1, -(FW + 8.6), COL.basalt, { l: L_ROCK });
  addFlame({ x: 6, y: 5.3, z: -(FW + 8.6), size: 1.9, layers: 2, glow: 1.2, smoke: 1 }); LT.beaconPos = { x: 6, y: 6.2, z: -(FW + 8.6) }; LT.beaconBase = 900; LT.beaconLevel = 1; LT.beaconOn = 1;
  const bm = new THREE.Mesh(B.build(), MAT.world); bm.castShadow = true; bm.receiveShadow = true; bm.frustumCulled = false; R.scene.add(bm);
  // the chain crew's sticks on the far sideline: the line of scrimmage and the line to gain
  for (const c of [[.3, .6, 1.4], [1.4, 1.0, .2]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(.045, 1.5, .045).translate(0, .75, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0], c[1], c[2]), toneMapped: false })); m.position.z = -FW - .55; const d = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .03, 14).rotateX(HPI).translate(0, 1.5, 0), m.material); m.add(d); R.scene.add(m); STAD.sticks.push(m); }
}
// the house: its sections hop in turn while it cheers; the scoreboard is repainted when the score or clock changes
function updateStadium(dt) {
  STAD.cheer = Math.max(0, STAD.cheer - dt * .45); const k = Math.min(1, STAD.cheer);
  STAD.crowd.forEach((m, i) => { m.position.y = k * .11 * Math.abs(Math.sin(G.t * 7 + i * 1.1)); });
  const mm = Math.floor(sim.clock / 60), ss = String(Math.floor(sim.clock % 60)).padStart(2, '0'), key = [sim.score, sim.q, mm, ss, sim.phase === 'over', sim.down, sim.poss].join('|'); if (key === STAD.boardKey) return; STAD.boardKey = key;
  const g = STAD.board.g; g.fillStyle = '#0a0c12'; g.fillRect(0, 0, 256, 104); g.fillStyle = TEAMS[0].css; g.fillRect(4, 4, 122, 44); g.fillStyle = TEAMS[1].css; g.fillRect(130, 4, 122, 44);
  PX.text(g, TEAMS[0].name, 65, 8, 2, '#fff', { align: 'c' }); PX.text(g, TEAMS[1].name, 191, 8, 2, '#fff', { align: 'c' }); PX.text(g, String(sim.score[0]), 65, 27, 2, '#fff', { align: 'c' }); PX.text(g, String(sim.score[1]), 191, 27, 2, '#fff', { align: 'c' });
  PX.text(g, sim.phase === 'over' ? 'FINAL' : 'Q' + Math.min(4, sim.q) + '  ' + mm + ':' + ss, 128, 56, 2, '#ffe2a0', { align: 'c' }); PX.text(g, sim.phase === 'over' ? '' : sim.downText + '  ' + sim.yard, 128, 80, 2, '#ffe2a0', { align: 'c' }); STAD.board.t.needsUpdate = true;
}
