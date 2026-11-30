// CINDERSTRIDE: the machines. A mech is Cinderwatch instanced parts (a dark frame and a painted shell, the shell taking its pilot's colour),
// its legs placed by two-bone reach so the feet stand where they step; turrets and tank drones are the borrowed models as parts.
const WPN = {
  slas: { name: 'SMALL LASER', mount: 'arm', pod: 'pulse', tons: 1, kind: 'beam', dmg: 9, cd: .45, heat: 3.5, range: 22, col: [1.9, .45, .3], snd: 'zap' },
  mlas: { name: 'MEDIUM LASER', mount: 'arm', pod: 'pulse', tons: 2, kind: 'beam', dmg: 24, cd: 1.1, heat: 9, range: 34, col: [.4, 1.8, .5], snd: 'zap' },
  llas: { name: 'LARGE LASER', mount: 'arm', pod: 'gauss', tons: 5, kind: 'beam', dmg: 60, cd: 1.9, heat: 18, range: 50, col: [.6, 1.1, 2.4], snd: 'zap', big: 1 },
  pulse: { name: 'PULSE LASER', mount: 'arm', pod: 'pulse', tons: 4, kind: 'beam', dmg: 6.5, cd: .16, heat: 3, range: 32, col: [.35, 1.7, .7], snd: 'zap', bh: .06 },
  ppc: { name: 'PPC', mount: 'arm', pod: 'gauss', tons: 7, kind: 'shell', dmg: 82, cd: 2.4, heat: 26, speed: 72, range: 58, spread: .004, splash: 1.2, col: [.5, 1, 3.2], snd: 'zap', size: .3, big: 1 },
  flamer: { name: 'FLAMER', mount: 'arm', pod: 'pulse', tons: 1, kind: 'flame', dmg: 3.5, cd: .12, heat: 3, range: 13, col: [2.6, 1.1, .2], snd: 'ignite', bh: .035, burn: 5 },
  mg: { name: 'MACHINE GUN', mount: 'arm', pod: 'auto', tons: 1, kind: 'shell', dmg: 2.4, cd: .07, heat: .6, speed: 62, range: 30, spread: .05, col: [2.6, 1.8, .7], snd: 'arrowHit', size: .07, bh: .04 },
  auto: { name: 'AUTOCANNON/5', mount: 'arm', pod: 'auto', tons: 8, kind: 'shell', dmg: 12, cd: .22, heat: 2.6, speed: 62, range: 48, spread: .022, col: [2.6, 1.5, .5], snd: 'cannon', size: .11, bh: .09 },
  ac20: { name: 'AUTOCANNON/20', mount: 'arm', pod: 'gauss', tons: 14, kind: 'shell', dmg: 135, cd: 2.8, heat: 14, speed: 50, range: 30, spread: .012, splash: 2, col: [2.8, 1.3, .4], snd: 'cannon', size: .24, big: 1 },
  gauss: { name: 'GAUSS RIFLE', mount: 'arm', pod: 'gauss', tons: 15, kind: 'shell', dmg: 105, cd: 2.2, heat: 5, speed: 105, range: 64, spread: .004, splash: 1.6, col: [.7, 1.4, 3], snd: 'cannon', size: .2, big: 1 },
  srm: { name: 'SRM-4', mount: 'rack', pod: 'srm', tons: 3, kind: 'missile', n: 4, dmg: 27, cd: 2.6, heat: 12, speed: 30, turn: 0, splash: 2.1, range: 36, snd: 'bow' },
  ssrm: { name: 'STREAK SRM-2', mount: 'rack', pod: 'srm', tons: 3, kind: 'missile', n: 2, dmg: 30, cd: 2.2, heat: 8, speed: 30, turn: 3, term: .4, splash: 1.8, range: 38, snd: 'bow', homing: 1, lockReq: 1 },
  lrm: { name: 'LRM-6', mount: 'rack', pod: 'lrm', tons: 6, kind: 'missile', n: 6, dmg: 21, cd: 4.2, heat: 20, speed: 25, turn: 2.4, splash: 2.3, range: 62, loft: 1, snd: 'bow', homing: 1 },
  mortar: { name: 'SIEGE MORTAR', mount: 'rack', pod: 'mortar', tons: 9, kind: 'lob', n: 1, dmg: 125, cd: 3.2, heat: 19, splash: 4.6, range: 52, snd: 'cannon', big: 1 },
  tgun: { name: 'SENTRY GUN', kind: 'shell', dmg: 9, cd: .28, heat: 0, speed: 50, range: 34, spread: .05, col: [2.6, .7, .4], snd: 'cannon', size: .09 },
  tcan: { name: 'TANK GUN', kind: 'shell', dmg: 42, cd: 2.4, heat: 0, speed: 60, range: 44, spread: .03, splash: 1.8, col: [2.8, 1.6, .6], snd: 'cannon', size: .16, big: 1 },
};
const EQP = {
  none: { name: 'NOTHING', tons: 0, blurb: '' },
  shield: { name: 'DEFLECTOR SHIELD', tons: 3, blurb: 'Soaks 150 damage, recharges out of fire.' },
  ams: { name: 'ANTI-MISSILE', tons: 2, blurb: 'Shoots down missiles that come near.' },
  ecm: { name: 'ECM SUITE', tons: 2, blurb: 'Doubles lock time on you; no lock past 28.' },
  sinks: { name: 'HEAT SINKS', tons: 3, blurb: 'Sheds heat 40% faster.' },
  armor: { name: 'FERRO PLATE', tons: 4, blurb: 'A quarter more armour everywhere.' },
  masc: { name: 'MASC', tons: 2, blurb: 'Hold Shift to sprint. Runs hot.' },
};
const MECH_CLS = [
  { key: 'kestrel', name: 'KESTREL', wt: 'LIGHT', blurb: 'Fast, long jets, thin plate.', s: .8, hp: 410, speed: 9.6, turn: 3.4, twist: 6, jet: 1.25, r: 1.0, h: 3.3, tons: 13, lo: ['pulse', 'mlas', 'srm', '', 'masc'], alts: [['mg', 'mg', 'ssrm', '', 'ecm'], ['mlas', 'mlas', 'srm', '', 'ams'], ['flamer', 'slas', 'ssrm', '', 'masc']] },
  { key: 'warden', name: 'WARDEN', wt: 'MEDIUM', blurb: 'Autocannon and long missiles.', s: 1, hp: 550, speed: 7.2, turn: 2.6, twist: 4.6, jet: 1, r: 1.25, h: 4.1, tons: 22, lo: ['auto', 'mlas', 'lrm', '', 'shield'], alts: [['llas', 'mlas', 'ssrm', '', 'sinks'], ['auto', 'pulse', 'srm', '', 'ams'], ['ppc', 'mlas', 'lrm', '', 'none']] },
  { key: 'bastion', name: 'BASTION', wt: 'HEAVY', blurb: 'Gauss rifle, siege mortar, slow.', s: 1.22, hp: 830, speed: 5.4, turn: 1.9, twist: 3.4, jet: .7, r: 1.5, h: 5, tons: 32, lo: ['gauss', 'llas', 'mortar', '', 'armor'], alts: [['ppc', 'ppc', 'lrm', '', 'sinks'], ['ac20', 'pulse', 'srm', '', 'shield'], ['auto', 'auto', 'lrm', '', 'ams']] },
  { key: 'colossus', name: 'COLOSSUS', wt: 'ASSAULT', blurb: 'A walking fortress. Two missile mounts.', s: 1.4, hp: 1150, speed: 4.4, turn: 1.5, twist: 2.8, jet: .45, r: 1.7, h: 5.7, tons: 46, lo: ['ac20', 'ppc', 'lrm', 'srm', 'shield'], alts: [['gauss', 'gauss', 'lrm', 'ssrm', 'none'], ['llas', 'llas', 'mortar', 'lrm', 'sinks'], ['ac20', 'auto', 'srm', 'ssrm', 'armor']] },
];
// a loadout is [left arm, right arm, torso mount, second torso mount (the assault only), equipment]; anything not allowed falls back to the chassis's own
function loadoutOf(ci, lo) {
  const C = MECH_CLS[ci], d = C.lo, ok = (k, m) => typeof k === 'string' && WPN[k] && WPN[k].mount === m, a = Array.isArray(lo) ? lo : [];
  const out = [ok(a[0], 'arm') ? a[0] : d[0], ok(a[1], 'arm') ? a[1] : d[1], ok(a[2], 'rack') ? a[2] : d[2], ci === 3 ? (ok(a[3], 'rack') ? a[3] : d[3]) : '', typeof a[4] === 'string' && EQP[a[4]] ? a[4] : d[4]];
  return loadoutTons(out) > C.tons ? d.slice() : out;
}
function loadoutTons(lo) { let t = 0; for (let i = 0; i < 4; i++) if (lo[i] && WPN[lo[i]]) t += WPN[lo[i]].tons; return t + (EQP[lo[4]] ? EQP[lo[4]].tons : 0); }
const MECH_TINTS = [[1.5, .42, .2], [.3, .75, 1.6], [.45, 1.3, .4], [1.5, 1.15, .3], [1.25, .4, 1.3], [.3, 1.3, 1.2], [1.45, .7, .75], [.95, .95, 1.05], [.8, .55, .3], [.55, .5, 1.4], [.9, 1.3, .5], [1.4, .9, .5]];
const MK = {};
function initMechKits() {
  const fr = mulC(COL.iron, .9), frL = COL.ironL, st = COL.steel, pa = [.62, .62, .64], paD = [.44, .44, .46], glass = [.25, .9, 1.1], hot = [1, .45, .1], M = () => ({ l: L_METAL, rough: .55 }), P = () => ({ l: L_METAL, rough: .7, jit: .04 });
  const two = (name, cap, frame, shell, o = {}) => { MK[name] = new PartBatch(frame, cap, o); if (shell) MK[name + 'A'] = new PartBatch(shell, cap, o); };
  two('pelvis', 24, S => { S.box(1.0, .42, .74, 0, 0, 0, fr, M()); S.cyl(.3, 1.5, 0, 0, 0, frL, { n: 8, l: L_METAL, r: [0, 0, HPI] }); S.cyl(.42, .2, 0, .3, 0, st, { n: 10, l: L_METAL, rough: .4 }); S.box(.5, .3, .3, 0, -.22, -.3, fr, M()); },
    S => { S.box(.7, .34, .2, 0, -.02, .4, pa, P()); S.box(.5, .2, .14, 0, -.26, .36, paD, P()); for (const s of [-1, 1]) S.box(.16, .5, .6, s * .56, .02, 0, paD, P()); }, { rad: .4 });
  two('thigh', 48, S => { S.box(.3, 1.0, .36, 0, -.47, 0, fr, M()); S.cyl(.24, .44, 0, 0, 0, frL, { n: 8, l: L_METAL, r: [0, 0, HPI] }); S.cyl(.2, .42, 0, -.95, 0, frL, { n: 8, l: L_METAL, r: [0, 0, HPI] }); S.seg([.0, -.15, -.2], [0, -.8, -.22], .05, .05, st, { l: L_METAL, n: 5 }); },
    S => { S.box(.42, .8, .16, 0, -.45, .2, pa, P()); S.box(.46, .3, .5, 0, -.12, .02, pa, P()); S.box(.1, .7, .34, .2, -.5, 0, paD, P()); S.box(.1, .7, .34, -.2, -.5, 0, paD, P()); }, { rad: .3 });
  two('shin', 48, S => { S.box(.24, 1.05, .3, 0, -.52, 0, fr, M()); S.seg([0, -.1, .16], [0, -.9, .14], .045, .045, st, { l: L_METAL, n: 5 }); S.cyl(.17, .36, 0, -1.05, 0, frL, { n: 8, l: L_METAL, r: [0, 0, HPI] }); },
    S => { S.box(.36, .7, .14, 0, -.6, -.19, pa, P()); S.box(.32, .36, .36, 0, -.2, 0, paD, P()); S.box(.3, .5, .1, 0, -.7, .17, pa, P()); }, { rad: .25 });
  two('foot', 48, S => { S.box(.44, .2, .9, 0, -.1, .12, fr, M()); S.box(.3, .26, .3, 0, -.02, -.1, frL, M()); for (const s of [-1, 1]) S.box(.16, .16, .36, s * .2, -.12, .68, st, { l: L_METAL, rough: .5, r: [.12, s * .2, 0] }); S.box(.2, .16, .26, 0, -.12, -.42, st, M()); },
    S => { S.box(.5, .12, .56, 0, .02, .2, pa, P()); }, { rad: .25 });
  // three torsos
  two('torso0', 12, S => { S.box(.9, .7, 1.3, 0, .55, .05, fr, M()); S.box(.5, .3, .5, 0, .2, -.1, frL, M()); S.cyl(.14, 2.0, 0, .62, -.1, st, { n: 6, l: L_METAL, r: [0, 0, HPI] }); for (const s of [-1, 1]) S.cyl(.13, .5, s * .28, .75, -.72, mulC(COL.black, 3), { n: 6, r: [HPI, 0, 0] }); S.box(.5, .2, .1, 0, .55, .78, glass, { emis: .22, jit: 0, rough: .2 }); },
    S => { S.add(gCyl(4, .55), { s: [.62, 1.3, .5], p: [0, .62, .25], r: [HPI, PI / 4, 0], ro: 'YXZ', c: pa, l: L_METAL, rough: .7 }); S.box(1.02, .34, .9, 0, .92, -.12, pa, P()); S.box(.3, .5, .5, .56, .5, -.1, paD, P()); S.box(.3, .5, .5, -.56, .5, -.1, paD, P()); S.box(.16, .5, .9, 0, 1.2, -.3, paD, { l: L_METAL, r: [-.25, 0, 0] }); }, { rad: .7 });
  two('torso1', 12, S => { S.box(1.3, 1.0, 1.1, 0, .7, 0, fr, M()); S.box(.6, .4, .5, 0, .16, 0, frL, M()); S.cyl(.17, 2.5, 0, .9, 0, st, { n: 6, l: L_METAL, r: [0, 0, HPI] }); S.box(.9, .7, .3, 0, .7, -.66, mulC(fr, .8), M()); for (const s of [-1, 1]) for (const y of [.5, .9]) S.box(.3, .1, .06, s * .26, y, -.83, mulC(COL.black, 3), { jit: 0 }); S.box(.62, .26, .1, 0, 1.02, .6, glass, { emis: .22, jit: 0, rough: .2 }); },
    S => { S.box(1.44, .5, .9, 0, .5, .16, pa, P()); S.box(1.1, .56, .5, 0, .98, .32, pa, { l: L_METAL, r: [-.3, 0, 0] }); S.box(1.5, .2, 1.24, 0, 1.3, -.06, paD, P()); for (const s of [-1, 1]) { S.box(.34, .6, .9, s * .78, .92, -.05, pa, P()); S.box(.2, .9, .5, s * .7, .5, -.2, paD, P()); } S.box(.7, .3, .16, 0, .42, .64, paD, P()); }, { rad: .9 });
  two('torso2', 16, S => { S.box(1.7, 1.2, 1.3, 0, .8, 0, fr, M()); S.box(.8, .4, .7, 0, .16, 0, frL, M()); S.cyl(.2, 3.0, 0, 1.0, 0, st, { n: 6, l: L_METAL, r: [0, 0, HPI] }); S.box(1.2, .9, .4, 0, .8, -.8, mulC(fr, .8), M()); for (const s of [-1, 0, 1]) S.cyl(.14, .3, s * .36, 1.5, -.7, mulC(COL.black, 3), { n: 6 }); S.box(.5, .2, .1, 0, 1.2, .72, glass, { emis: .22, jit: 0, rough: .2 }); },
    S => { S.box(1.9, .7, 1.0, 0, .55, .2, pa, P()); S.box(1.5, .7, .5, 0, 1.16, .36, pa, { l: L_METAL, r: [-.22, 0, 0] }); S.box(1.96, .26, 1.5, 0, 1.52, -.06, paD, P()); for (const s of [-1, 1]) { S.box(.5, .9, 1.2, s * 1.0, 1.0, -.05, pa, P()); S.box(.56, .2, 1.3, s * 1.02, 1.5, -.05, paD, P()); } S.box(1.0, .4, .2, 0, .4, .72, paD, P()); S.box(.3, .3, .5, 0, 1.74, -.4, paD, P()); }, { rad: 1.1 });
  // what the arms carry (pivot at the shoulder, +z forward)
  two('pulse', 32, S => { S.box(.3, .34, .9, 0, 0, .25, fr, M()); for (const [x, y] of [[-.08, .08], [.08, .08], [0, -.08]]) S.cyl(.045, .9, x, y, 1.05, st, { n: 6, l: L_METAL, r: [HPI, 0, 0], rough: .4 }); S.cyl(.12, .1, 0, 0, 1.5, [.3, 1, .5], { n: 8, r: [HPI, 0, 0], emis: .5, jit: 0 }); S.cyl(.16, .3, 0, 0, 0, frL, { n: 8, l: L_METAL, r: [0, 0, HPI] }); },
    S => { S.box(.4, .44, .6, 0, 0, .2, pa, P()); S.box(.34, .1, .4, 0, .24, .7, paD, P()); }, { rad: .3 });
  two('auto', 32, S => { S.box(.4, .46, 1.0, 0, 0, .2, fr, M()); for (const s of [-1, 1]) S.cyl(.075, 1.3, s * .1, -.02, 1.25, st, { n: 8, l: L_METAL, r: [HPI, 0, 0], rough: .4 }); for (const s of [-1, 1]) S.cyl(.1, .16, s * .1, -.02, 1.84, mulC(COL.black, 3), { n: 8, r: [HPI, 0, 0] }); S.box(.26, .3, .5, 0, -.36, .1, frL, M()); S.cyl(.2, .34, 0, 0, 0, frL, { n: 8, l: L_METAL, r: [0, 0, HPI] }); },
    S => { S.box(.5, .56, .7, 0, .02, .1, pa, P()); S.box(.44, .14, .5, 0, .3, .7, paD, P()); }, { rad: .35 });
  two('gauss', 32, S => { S.box(.5, .56, 1.2, 0, 0, .2, fr, M()); S.cyl(.13, 1.9, 0, 0, 1.5, st, { n: 8, l: L_METAL, r: [HPI, 0, 0], rough: .35 }); for (let k = 0; k < 5; k++) S.add(gTorus(8, .22, 4), { s: .2, p: [0, 0, .95 + k * .32], c: [.4, .8, 1.6], emis: .25, jit: 0 }); S.cyl(.24, .4, 0, 0, 0, frL, { n: 8, l: L_METAL, r: [0, 0, HPI] }); },
    S => { S.box(.62, .68, .9, 0, .02, .1, pa, P()); S.box(.3, .2, 1.2, 0, .36, .9, paD, P()); }, { rad: .4 });
  two('srm', 24, S => { S.box(.7, .46, .7, 0, .23, 0, fr, M()); for (const x of [-.17, .17]) for (const y of [.13, .34]) S.cyl(.085, .1, x, y, .36, hot, { n: 6, r: [HPI, 0, 0], emis: .2, jit: 0 }); }, S => { S.box(.8, .12, .8, 0, .52, 0, pa, P()); S.box(.1, .5, .76, .4, .25, 0, paD, P()); S.box(.1, .5, .76, -.4, .25, 0, paD, P()); }, { rad: .35 });
  two('lrm', 24, S => { S.box(1.0, .56, .8, 0, .28, 0, fr, { l: L_METAL, r: [-.22, 0, 0] }); for (const x of [-.3, 0, .3]) for (const y of [.16, .42]) S.cyl(.09, .1, x, y + .08, .42, hot, { n: 6, r: [HPI - .22, 0, 0], emis: .2, jit: 0 }); }, S => { S.box(1.1, .14, .9, 0, .64, -.06, pa, { l: L_METAL, r: [-.22, 0, 0] }); S.box(.12, .6, .86, .56, .3, 0, paD, { l: L_METAL, r: [-.22, 0, 0] }); S.box(.12, .6, .86, -.56, .3, 0, paD, { l: L_METAL, r: [-.22, 0, 0] }); }, { rad: .45 });
  two('mortar', 24, S => { S.box(.9, .4, .9, 0, .2, 0, fr, M()); S.cyl(.26, 1.3, 0, .8, .2, st, { n: 10, l: L_METAL, r: [.6, 0, 0], rough: .4 }); S.cyl(.3, .16, 0, 1.3, .54, mulC(COL.black, 3), { n: 10, r: [.6, 0, 0] }); }, S => { S.box(1.0, .16, 1.0, 0, .46, -.1, pa, P()); S.box(.5, .5, .3, 0, .5, -.4, paD, P()); }, { rad: .45 });
  MK.jet = new PartBatch(S => { S.cone(.2, .5, 0, -.2, 0, [.5, 1.2, 2.2], { n: 6, r: [PI, 0, 0], emis: .9, jit: 0 }); }, 40, { shadow: false });
  MK.shell = new PartBatch(S => { S.cyl(.5, 2.2, 0, 0, 0, [1, .8, .5], { n: 6, r: [HPI, 0, 0], emis: .7, jit: 0 }); }, 200, { shadow: false, rad: .05 });
  MK.rocket = new PartBatch(S => { S.cyl(.09, .7, 0, 0, 0, COL.steel, { n: 6, l: L_METAL, r: [HPI, 0, 0] }); S.cone(.09, .22, 0, 0, .46, [1, .4, .2], { n: 6, r: [HPI, 0, 0], emis: .1 }); for (const r of [0, HPI]) S.box(.34, .02, .2, 0, 0, -.28, COL.iron, { r: [0, 0, r], jit: 0 }); }, 120, { shadow: false, rad: .08 });
  MK.bomb = new PartBatch(S => { S.sph(.26, 0, 0, 0, mulC(COL.iron, .8), { l: L_METAL, w: 7, h: 5, smooth: false }); S.box(.1, .1, .1, 0, .26, 0, COL.ember, { emis: 1, jit: 0 }); }, 24, {});
  MK.crate = new PartBatch(S => { PROP.crate(S, 0, -.45, 0, .9, makeRng(5), 0); S.box(.94, .2, .94, 0, 0, 0, [.2, .9, .5], { emis: .3, jit: 0 }); }, 40, { rad: .45 });
  MK.scrap = new PartBatch(S => { S.box(.5, .12, .36, 0, 0, 0, COL.ironL, { l: L_METAL, r: [.2, .3, .1] }); }, 160, { rad: .12 });
  const use = (key, model, part, size, cap) => { const m = MODELS[model]; if (!m || !m.parts[part]) return; MK[key] = new PartBatch(S => { S.merge(m.parts[part], { s: size }); }, cap, { rad: size * .2 }); };
  use('sentry', 'turret2', 'body', 3.2, 40); use('tankHull', 'tank', 'body', 6.2, 8); use('tankTop', 'tank', 'turret', 6.2, 8);
  if (!MK.sentry) MK.sentry = new PartBatch(S => { S.cyl(.9, .8, 0, .4, 0, fr, { n: 8, l: L_METAL }); S.box(1.1, .7, 1.3, 0, 1.2, 0, frL, M()); for (const s of [-1, 1]) S.cyl(.1, 1.6, s * .3, 1.25, 1.2, st, { n: 6, l: L_METAL, r: [HPI, 0, 0] }); }, 40, { rad: .6 });
  if (!MK.tankHull) { MK.tankHull = new PartBatch(S => { S.box(2.6, 1.0, 5.4, 0, .7, 0, fr, M()); for (const s of [-1, 1]) S.box(.6, .9, 5.8, s * 1.3, .45, 0, mulC(COL.black, 4), M()); }, 8, { rad: 1 }); }
}

// where a mech's legs go: a two-bone reach in the plane it walks in, the knee bending back like a bird's
const _lg = { th: 0, kn: 0, ft: 0 };
function mechLeg(tz, ty, L1, L2) {
  const d = clamp(Math.hypot(tz, ty), .3, L1 + L2 - .02), a0 = Math.atan2(tz, -ty), ka = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), kb = Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
  _lg.th = -(a0 + ka); _lg.kn = PI - kb; _lg.ft = -(_lg.th + _lg.kn); return _lg;
}
const MOUT = { mz: [new THREE.Vector3(), new THREE.Vector3()], rack: new THREE.Vector3(), top: new THREE.Matrix4() };
const _jm = new THREE.Matrix4();
function rigMech(e) {
  const C = e.C, s = C.s, fl = e.flash || 0, tint = e.tint, mv = e.mv || 0, L1 = .95, L2 = 1.05, stand = 1.72 - .1 * mv - (e.crouch || 0) * .5;
  const ph = e.ph || 0, bob = Math.abs(Math.sin(ph * TAU)) * .07 * mv, sway = Math.sin(ph * TAU) * .05 * mv;
  const M0 = xf(_M[0], null, e.x, e.y, e.z, 0, e.yaw, 0, s, s, s);
  const M1 = xf(_M[1], M0, 0, stand + .24 + bob, 0, (e.lean || 0) * .5, 0, sway);
  MK.pelvis.put(M1, fl, null); MK.pelvisA.put(M1, fl, tint);
  for (let i = 0; i < 2; i++) {
    const sd = i ? -1 : 1, p = (ph + (i ? .5 : 0)) % 1, S = 1.5 * mv; let tz, lift = 0;
    if (p < .6) tz = lerp(S / 2, -S / 2, p / .6); else { const u = (p - .6) / .4; tz = lerp(-S / 2, S / 2, easeInOut(u)); lift = Math.sin(u * PI) * .42 * mv; }
    if (e.air) { tz = -.25; lift = .35; }
    const L = mechLeg(tz + .12, -(stand - lift), L1, L2);
    const A = xf(_M[4 + i * 3], M1, sd * .62, -.02, 0, L.th, 0, 0), B = xf(_M[5 + i * 3], A, 0, -L1, 0, L.kn, 0, 0), F = xf(_M[6 + i * 3], B, 0, -L2, 0, L.ft + (lift > 0 ? .25 * lift : 0), 0, 0);
    MK.thigh.put(A, fl, null); MK.thighA.put(A, fl, tint); MK.shin.put(B, fl, null); MK.shinA.put(B, fl, tint); MK.foot.put(F, fl, null); MK.footA.put(F, fl, tint);
  }
  const rc = e.recoil || 0, ci = Math.min(e.ci, 2), lo = e.lo;
  const T = xf(_M[2], M1, 0, .34, 0, -(e.lean || 0) * .3 - rc * .06, e.tw - e.yaw, -sway * .6);
  MK['torso' + ci].put(T, fl, null); MK['torso' + ci + 'A'].put(T, fl, tint); MOUT.top.copy(T);
  const shX = ci === 0 ? .72 : ci === 1 ? 1.05 : 1.34, shY = ci === 0 ? .62 : ci === 1 ? .88 : 1.0, PL = { gauss: 2.4, auto: 1.9, pulse: 1.55 };
  for (let i = 0; i < 2; i++) { if (e.sec[i ? 2 : 1] <= 0) continue; const pod = WPN[lo[i ? 1 : 0]].pod, K = MK[pod], KA = MK[pod + 'A'], mzl = PL[pod], sd = i ? -1 : 1, A = xf(_M[10 + i], T, sd * shX, shY, .1, -(e.pitch || 0), 0, 0); _M[10 + i].multiply(_jm.makeTranslation(0, 0, -(e.rc2 && e.rc2[i] || 0) * .25)); K.put(A, fl, null); KA.put(A, fl, tint); MOUT.mz[i].set(0, 0, mzl).applyMatrix4(A); }
  const Rk = xf(_M[12], T, ci === 0 ? 0 : ci === 1 ? .0 : .55, ci === 0 ? 1.06 : ci === 1 ? 1.4 : 1.66, -.25, 0, 0, 0);
  { const pod = WPN[lo[2]].pod; MK[pod].put(Rk, fl, null); MK[pod + 'A'].put(Rk, fl, tint); }
  if (lo[3]) { const pod = WPN[lo[3]].pod, R2 = xf(_M[14], T, -.6, 1.62, -.3, 0, 0, 0, .85, .85, .85); MK[pod].put(R2, fl, null); MK[pod + 'A'].put(R2, fl, tint); } MOUT.rack.set(0, .5, .5).applyMatrix4(Rk);
  if (e.jetOn > .05) for (const sd of [-1, 1]) MK.jet.put(xf(_M[13], T, sd * (shX * .45), .3, -.85 - .2 * ci, .5, 0, 0, e.jetOn, e.jetOn * (1 + .3 * Math.sin(SH.uTime.value * 50 + sd)), e.jetOn), 0, null);
  return T;
}
function rigSentry(e) {
  const M = xf(_M[0], null, e.x, e.y, e.z, 0, e.tw + (MODELS.turret2 ? PI : 0), 0); MK.sentry.put(M, e.flash || 0, null);
  MOUT.mz[0].set(Math.sin(e.tw) * 1.6 + e.x, e.y + 1.7, Math.cos(e.tw) * 1.6 + e.z); MOUT.mz[1].copy(MOUT.mz[0]);
}
function rigTank(e) {
  const M = xf(_M[0], null, e.x, e.y, e.z, e.tilt || 0, e.yaw + PI, 0); MK.tankHull.put(M, e.flash || 0, e.tint);
  if (MK.tankTop) MK.tankTop.put(xf(_M[1], null, e.x, e.y, e.z, 0, e.tw + PI, 0), e.flash || 0, e.tint);
  MOUT.mz[0].set(Math.sin(e.tw) * 3.4 + e.x, e.y + 1.75, Math.cos(e.tw) * 3.4 + e.z); MOUT.mz[1].copy(MOUT.mz[0]);
}
function rigEnt(e) { return e.kind === 'mech' ? rigMech(e) : e.kind === 'tank' ? rigTank(e) : rigSentry(e); }
