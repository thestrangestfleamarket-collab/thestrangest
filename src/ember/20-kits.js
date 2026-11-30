// EMBERFALL: who stands on the field: your company as Cinderwatch's part-built people, each type in its own dress and arms, and the horde's rows in the rules with the Cinderwatch monsters that draw them
const EMK = {}, EMI = {}, EM_LOOK = {};
const EM_FOES = ['cwskel', 'cwbow', 'cwbrute'];
// the swarm by land: which of Cinderwatch's monsters, how big it is drawn, its name in the rules
const EM_SWARM = { ashen: ['skel', 1.05, 'Skeleton'], frost: ['wolf', 1.3, 'Dire Wolf'], fen: ['ghoul', 1.05, 'Ghoul'], ember: ['spider', 2, 'Cave Spider'], dunes: ['knight', 1, 'Skeleton Knight'] };
const EM_BRUTE = { ashen: ['brute', 1.45], frost: ['jotun', 1.5], fen: ['brute', 1.45], ember: ['golem', 1.3], dunes: ['golem', 1.3] };

function emKit(o) {
  for (const k of ['cloth', 'trim', 'sh', 'arm', 'fore', 'leg', 'boot', 'hat', 'cape', 'plate', 'pauld', 'belt']) if (o[k]) o[k] = mulC(o[k], 1.35);
  const k = {}, cap = 5, limb = 10, skin = C(0xc4926e), lea = C(0x5a4030), black = C(0x08090c), gold = C(0xd9a23a), cl = () => ({ l: L_CLOTH, jit: 0 }), mt = () => ({ l: L_METAL, rough: .45 });
  k.pelvis = new PartBatch(S => {
    S.box(.28, .14, .19, 0, 0, 0, mulC(o.cloth, .7), { l: L_CLOTH }); S.box(.3, .05, .2, 0, .06, 0, o.belt || lea, {});
    if (o.robe) S.cyl(.27, .52, 0, -.27, 0, o.cloth, { n: 8, rt: .66, l: L_CLOTH });
  }, cap, { rad: .12 });
  k.torso = new PartBatch(S => {
    if (o.plate) { S.box(.36, .4, .24, 0, .21, 0, o.plate, mt()); S.box(.14, .36, .25, 0, .2, 0, o.cloth, cl()); S.box(.15, .05, .26, 0, .3, 0, o.trim, cl()); }
    else { S.box(.34, .4, .22, 0, .21, 0, o.cloth, cl()); S.box(.12, .34, .23, 0, .2, 0, o.trim, cl()); }
    S.box(.42, .1, .25, 0, .4, 0, o.sh || o.cloth, o.plate ? mt() : cl()); S.box(.16, .08, .16, 0, .45, 0, skin, {});
    if (o.quiver) { S.box(.09, .34, .09, -.1, .3, -.16, lea, { r: [0, 0, .35] }); for (const dx of [-.025, .025]) S.box(.02, .1, .02, -.19 + dx, .5, -.16, C(0xe0d7c0), { r: [0, 0, .35], jit: 0 }); }
    if (o.cape) S.box(.36, .52, .04, 0, .14, -.14, o.cape, { l: L_CLOTH, r: [.12, 0, 0] });
  }, cap, { rad: .17 });
  k.head = new PartBatch(S => {
    const h = o.head, hc = o.hat;
    S.box(.19, .2, .19, 0, .12, 0, skin, { jit: .04 });
    for (const s of [-1, 1]) S.box(.03, .03, .02, s * .05, .14, .098, black, { jit: 0 });
    if (h === 'great') {
      S.box(.22, .235, .22, 0, .125, 0, hc, mt()); S.box(.17, .03, .02, 0, .15, .111, black, { jit: 0 }); S.box(.03, .17, .02, 0, .1, .114, mulC(hc, 1.25), mt());
      S.box(.04, .13, .2, 0, .3, -.02, o.trim, cl());
    } else if (h === 'hair') {
      S.box(.21, .07, .21, 0, .245, -.005, hc, {}); S.box(.21, .17, .05, 0, .15, -.1, hc, {}); S.box(.17, .1, .05, 0, .04, .085, hc, {});
      for (const s of [-1, 1]) S.box(.04, .12, .04, s * .09, -.02, .09, hc, {});
    } else if (h === 'hood' || h === 'cowl') {
      S.add(gDome(8, 4), { s: [.155, .15, .165], p: [0, .17, -.01], c: hc, l: L_CLOTH }); S.box(.25, .24, .07, 0, .1, -.12, hc, { l: L_CLOTH });
      for (const s of [-1, 1]) S.box(.045, .22, .17, s * .118, .11, -.02, mulC(hc, .85), { l: L_CLOTH });
      if (h === 'hood') S.box(.2, .075, .03, 0, .055, .092, mulC(hc, .7), { l: L_CLOTH }); else S.box(.21, .035, .03, 0, .225, .1, gold, mt());
    } else if (h === 'cap') {
      S.add(gDome(8, 3), { s: [.14, .1, .15], p: [0, .21, 0], c: hc, l: L_CLOTH }); S.box(.16, .025, .12, 0, .215, .12, hc, { l: L_CLOTH });
      S.box(.02, .17, .05, .1, .31, -.02, C(0xc94a3a), { r: [-.4, 0, -.2], jit: 0 }); S.box(.2, .12, .05, 0, .14, -.1, C(0x4a3424), {});
    } else if (h === 'hat') {
      S.cyl(.25, .03, 0, .225, 0, hc, { n: 8, l: L_CLOTH }); S.cone(.135, .36, 0, .41, 0, hc, { n: 6, l: L_CLOTH }); S.cyl(.14, .04, 0, .255, 0, gold, { n: 8, l: L_METAL, rough: .4 });
      S.box(.15, .13, .05, 0, .025, .085, C(0xd8d2c4), {});
    }
  }, cap, { rad: .14 });
  k.uArm = new PartBatch(S => { S.box(.1, .26, .1, 0, -.13, 0, o.arm || o.cloth, o.armM ? mt() : { l: L_CLOTH }); if (o.pauld) S.box(.14, .1, .14, 0, -.03, 0, o.pauld, mt()); }, limb, { rad: .07, shadow: false });
  k.lArm = new PartBatch(S => { if (o.robe) S.box(.115, .2, .115, 0, -.1, 0, o.cloth, { l: L_CLOTH }); else S.box(.085, .24, .085, 0, -.12, 0, o.fore || lea, {}); S.box(.09, .08, .09, 0, -.27, 0, skin, {}); }, limb, { rad: .07, shadow: false });
  k.uLeg = new PartBatch(S => { S.box(.115, .28, .115, 0, -.14, 0, o.leg || mulC(o.cloth, .6), { l: L_CLOTH }); }, limb, { rad: .08, shadow: false });
  k.lLeg = new PartBatch(S => { const b = o.boot || mulC(lea, .7); S.box(.1, .28, .1, 0, -.14, 0, b, {}); S.box(.11, .06, .2, 0, -.29, .045, mulC(b, .85), {}); }, limb, { rad: .08, shadow: false });
  return k;
}

function emInitKits() {
  const steel = C(0x9aa3b2), steelL = C(0xbcc4d0), gold = C(0xd9a23a), wood = C(0x5e452c), lea = C(0x5a4030), N = { rad: .1, shadow: false };
  EMK.knight = emKit({ cloth: C(0x3a62b8), trim: gold, plate: steel, sh: steelL, arm: steel, armM: 1, pauld: steelL, fore: steel, leg: C(0x4a5064), boot: C(0x50566a), head: 'great', hat: steel });
  EMK.berserker = emKit({ cloth: C(0x7a4a2c), trim: C(0xa8321e), sh: C(0x9a7a54), arm: C(0xc4926e), fore: C(0x6a3424), leg: C(0x5a4030), head: 'hair', hat: C(0xd0702a), belt: C(0xa8321e) });
  EMK.rogue = emKit({ cloth: C(0x3a5244), trim: C(0x22302a), arm: C(0x34483c), fore: C(0x2a2622), leg: C(0x2c3432), boot: C(0x242220), head: 'hood', hat: C(0x34503e), cape: C(0x2a3c32) });
  EMK.archer = emKit({ cloth: C(0x5c9440), trim: C(0x8a6a3a), arm: C(0x4f8038), leg: C(0x6a563a), head: 'cap', hat: C(0x4f8038), quiver: 1 });
  EMK.mage = emKit({ cloth: C(0xc03c22), trim: gold, robe: 1, head: 'hat', hat: C(0xb02e1c), belt: gold });
  EMK.cleric = emKit({ cloth: C(0x7c776c), trim: C(0x8a6a2a), robe: 1, head: 'cowl', hat: C(0x7c776c), belt: C(0x8a6a2a) });
  EMK.enchanter = emKit({ cloth: C(0x7448b4), trim: C(0x8fc7ff), robe: 1, head: 'hood', hat: C(0x643ca0), belt: C(0x8fc7ff) });
  EMI.axe = new PartBatch(S => {
    S.seg([0, -.14, 0], [0, .66, 0], .028, .026, wood, { l: L_WOOD, n: 5 });
    for (const s of [-1, 1]) { S.box(.13, .24, .028, s * .1, .5, 0, steel, { l: L_METAL, rough: .4 }); S.box(.035, .32, .02, s * .175, .5, 0, steelL, { l: L_METAL, rough: .3 }); }
    S.cone(.03, .09, 0, .71, 0, steelL, { n: 4, l: L_METAL });
  }, 5, N);
  EMI.dagger = new PartBatch(S => { S.box(.035, .1, .035, 0, 0, 0, lea, {}); S.box(.13, .025, .045, 0, .06, 0, gold, { l: L_METAL }); S.box(.05, .27, .016, 0, .205, 0, steelL, { l: L_METAL, rough: .3 }); S.cone(.026, .07, 0, .375, 0, steelL, { n: 4, l: L_METAL, rough: .3 }); }, 5, N);
  const staff = (orb, emis, top) => new PartBatch(S => {
    S.seg([0, -.55, 0], [0, .93, 0], .028, .024, wood, { l: L_WOOD, n: 5 });
    if (top === 'sun') { S.cyl(.11, .03, 0, 1.04, 0, gold, { n: 8, r: [HPI, 0, 0], l: L_METAL, rough: .35, emis: .02 }); for (let a = 0; a < 4; a++) S.box(.03, .3, .02, 0, 1.04, 0, gold, { l: L_METAL, r: [0, 0, a * PI / 4], emis: .02 }); }
    else for (let a = 0; a < 3; a++) S.seg([0, .9, 0], [Math.cos(a * 2.1) * .09, 1.08, Math.sin(a * 2.1) * .09], .02, .008, wood, { l: L_WOOD, n: 4 });
    S.ico(.07, 0, 1.05, 0, orb, { d: 1, emis, jit: 0 });
  }, 5, N);
  EMI.fire = staff([1, .42, .08], .22); EMI.sun = staff([1, .86, .5], .08, 'sun'); EMI.hex = staff([.5, .7, 1], .16);
  const I = KIT.item;
  Object.assign(EM_LOOK, {
    bulwark: { kit: EMK.knight, weapon: I.blade, shield: I.shieldH, scale: 1.07, speed: 3.2 },
    lancer: { kit: EMK.berserker, weapon: EMI.axe, wScale: 1.05, scale: 1.09, speed: 3.6 },
    strider: { kit: EMK.rogue, weapon: EMI.dagger, scale: 1, speed: 4.6 },
    slinger: { kit: EMK.archer, bow: true, scale: 1.02, speed: 3.4 },
    ember: { kit: EMK.mage, weapon: EMI.fire, staff: true, orb: [2.4, .9, .2], scale: 1.02, speed: 3.2 },
    mender: { kit: EMK.cleric, weapon: EMI.sun, staff: true, orb: [1.6, 1.3, .7], scale: 1.02, speed: 3.2 },
    hexbinder: { kit: EMK.enchanter, weapon: EMI.hex, staff: true, orb: [.7, 1, 2], scale: 1.02, speed: 3.2 },
    cwskel: { mon: 'skel', scale: 1.05, speed: 3.4 }, cwbow: { mon: 'bonebow', scale: 1.05, speed: 3.2 }, cwbrute: { mon: 'brute', scale: 1.45, speed: 2.4 },
  });
  MON.bonebow = Object.assign({}, MON.skel, { name: 'Skeleton archer', blade: false });
  RIGS.bonebow = m => { m.bow = true; return rigHuman(KIT.skel, SPEC.skel, m); };
  EYES.bonebow = EYES.skel;
  Object.assign(SK.G.TERRAIN, {
    q: { name: 'Chasm', solid: true, info: 'Cannot be crossed.' }, h: { name: 'Wall-walk', foot: 'stone' },
    u: { name: 'Deep sand', cost: 2, foot: 'ash', info: 'Two move points to wade in.' }, g: { name: 'Rubble', cost: 2, cover: 0.5, foot: 'stone', info: 'Two move points to climb over; arrows do half damage to whoever is in it.' },
  });
  const T = SK.G.TYPES;
  Object.assign(T, {
    cwskel: Object.assign({}, T.goblin, { name: 'Skeleton', info: 'Of the horde. Weak alone; +15% damage for each other skeleton beside the target.' }),
    cwbow: Object.assign({}, T.gobshot, { name: 'Skeleton Archer', info: 'Of the horde. Short bow, range 2-4.' }),
    cwbrute: Object.assign({}, T.troll, { name: 'Troll', info: 'Of the horde. Slow and huge; mends 3 each of its turns, and its blow knocks the target back a tile.' }),
  });
}
function emLookOf(type) { return EM_LOOK[type] || EM_LOOK.bulwark; }
