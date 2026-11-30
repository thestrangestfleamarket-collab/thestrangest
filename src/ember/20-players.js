// EMBER BOWL: the players, built from instanced parts as CINDERWATCH's people are (pale parts take each side's colour), and how a body is stood, run, crouched, thrown, hit and laid down: every pose is a row of joint angles, and a body eases from one to the next
const PK = {}, SP = { hip: .59, pelvisH: .1, torsoH: .46, shX: .25, shY: .4, uArm: .25, lArm: .25, hipX: .09, uLeg: .29, lLeg: .29, stride: .7 }, NP = 48;
const DIG = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001010010010', '111101111101111', '111101111001111'];
// every part is modelled to be looked at from a pace away, life size: the table is the same men, shrunk
function initPlayers() {
  const w = [.94, .94, .94], o = () => ({ l: L_CLOTH, jit: .02 }), skin = [.95, .78, .62], dk = mulC(w, .45), met = { l: L_METAL, rough: .35, jit: 0 }, pl = { jit: 0 }, iron = COL.ironL;
  PK.pelvis = new PartBatch(S => { S.box(.27, .14, .17, 0, .02, 0, w, o()); S.box(.29, .035, .19, 0, .095, 0, dk, pl); S.box(.05, .04, .02, 0, .095, .1, COL.gold, met);   // belt and buckle
    S.box(.07, .13, .015, .1, .0, .095, COL.bone, { l: L_CLOTH, jit: 0, sway: .4 }); for (const x of [-.09, .09]) S.box(.07, .07, .02, x, .03, -.09, mulC(w, .85), o()); }, NP, { rad: .14 });
  PK.torso = new PartBatch(S => { S.box(.3, .4, .19, 0, .2, 0, w, o()); S.box(.27, .1, .17, 0, .03, 0, mulC(w, .9), o());
    S.box(.5, .1, .25, 0, .4, 0, w, o()); for (const x of [-1, 1]) { S.sph(.115, x * .225, .42, 0, w, { sc: [1.05, .62, 1.2], l: L_CLOTH, w: 10, h: 6, jit: 0 }); S.box(.115, .03, .262, x * .235, .355, 0, dk, pl); S.box(.03, .012, .262, x * .235, .41, 0, mulC(w, .6), pl); }   // shoulder pads, their trim and stripes
    S.box(.14, .03, .2, 0, .455, 0, dk, pl); S.box(.1, .05, .1, 0, .47, 0, skin, pl);   // collar, neck
    S.box(.3, .015, .192, 0, .02, 0, dk, pl); for (const x of [-.151, .151]) S.box(.004, .3, .06, x, .2, 0, mulC(w, .6), pl); }, NP, { rad: .22 });
  PK.head = new PartBatch(S => { S.sph(.158, 0, .15, 0, w, { sc: [1, 1, 1.1], l: L_METAL, rough: .3, w: 16, h: 12, jit: 0 }); S.box(.034, .012, .31, 0, .306, 0, dk, pl); for (const x of [-.03, .03]) S.box(.012, .01, .3, x, .303, 0, mulC(w, .7), pl);
    for (const x of [-1, 1]) { S.cyl(.03, .012, x * .156, .13, .0, COL.black, { r: [0, 0, HPI], n: 8, jit: 0 }); S.box(.012, .05, .05, x * .158, .16, .07, dk, pl); S.box(.01, .016, .15, x * .15, .045, .09, COL.bone, pl); }   // ear holes, the side marks, chin strap
    S.box(.24, .02, .1, 0, .045, -.03, dk, pl); }, NP, { rad: .17 });
  PK.mask = new PartBatch(S => { const bar = (y, z, wd) => { S.box(wd, .014, .014, 0, y, z, iron, met); for (const x of [-1, 1]) S.box(.014, .014, z - .05, x * wd / 2, y, (z + .05) / 2, iron, met); };
    bar(.125, .178, .2); bar(.085, .186, .2); bar(.045, .176, .19); for (const x of [-.05, 0, .05]) S.box(.012, .095, .012, x, .085, .182, iron, met); S.box(.06, .03, .03, 0, .03, .15, COL.bone, pl); }, NP, { rad: .1, shadow: false });
  PK.face = new PartBatch(S => { S.box(.13, .12, .1, 0, .12, .075, skin, pl); S.box(.03, .04, .025, 0, .115, .13, mulC(skin, .92), pl); for (const x of [-.033, .033]) { S.box(.022, .012, .006, x, .145, .126, [.06, .05, .05], pl); S.box(.03, .014, .006, x, .128, .126, [.02, .02, .02], pl); } S.box(.05, .008, .006, 0, .083, .126, mulC(skin, .6), pl); }, NP, { rad: .1, shadow: false });
  PK.uArm = new PartBatch(S => { S.box(.1, .16, .1, 0, -.08, 0, w, o()); S.box(.105, .025, .105, 0, -.155, 0, dk, pl); S.box(.085, .1, .085, 0, -.2, 0, skin, pl); }, NP * 2, { rad: .07, shadow: false });
  PK.lArm = new PartBatch(S => { S.box(.078, .2, .078, 0, -.1, 0, skin, { jit: .02 }); S.box(.09, .06, .09, 0, -.03, 0, [.12, .12, .13], pl); S.box(.084, .04, .084, 0, -.18, 0, [.95, .95, .95], pl); }, NP * 2, { rad: .06, shadow: false });
  PK.hand = new PartBatch(S => { S.box(.085, .07, .05, 0, -.24, 0, w, o()); for (let i = 0; i < 4; i++) S.box(.017, .05, .04, -.033 + i * .022, -.295, .004, mulC(w, i % 2 ? .9 : 1), pl); S.box(.02, .045, .03, .05, -.25, .02, mulC(w, .9), pl); S.box(.06, .03, .004, 0, -.235, -.028, dk, pl); }, NP * 2, { rad: .05, shadow: false });
  PK.uLeg = new PartBatch(S => { S.box(.12, .29, .13, 0, -.145, 0, w, o()); S.box(.02, .29, .05, .062, -.145, 0, dk, pl); S.box(.09, .13, .02, 0, -.12, .06, mulC(w, .93), o()); S.box(.1, .07, .03, 0, -.265, .06, mulC(w, .88), o()); }, NP * 2, { rad: .08 });
  PK.lLeg = new PartBatch(S => { S.box(.095, .23, .1, 0, -.115, 0, w, o()); for (const y of [-.03, -.055]) S.box(.099, .012, .104, 0, y, 0, [1.5, 1.5, 1.5], pl); S.box(.09, .06, .095, 0, -.2, 0, [1.4, 1.4, 1.4], pl);
    S.box(.1, .06, .2, 0, -.262, .04, COL.black, pl); S.box(.104, .018, .21, 0, -.292, .04, [.9, .9, .9], pl); S.box(.07, .02, .08, 0, -.228, .07, [.9, .9, .9], pl); for (const z of [-.04, .03, .1]) for (const x of [-.03, .03]) S.box(.018, .02, .018, x, -.305, z, [.1, .1, .1], pl); }, NP * 2, { rad: .08 });
  PK.dig = DIG.map(d => new PartBatch(S => { for (let i = 0; i < 15; i++) if (d[i] === '1') S.box(.021, .021, .006, (i % 3 - 1) * .021, (2 - Math.floor(i / 3)) * .021, 0, [1, 1, 1], { jit: 0, emis: .01 }); }, NP * 2, { rad: .06, shadow: false }));
  PK.ball = new PartBatch(S => { const br = C(0x7a4a26); S.sph(.11, 0, 0, 0, br, { sc: [1, 1, 1.75], l: L_PLAIN, rough: .7, w: 14, h: 10, jit: 0 }); S.box(.012, .012, .14, 0, .108, 0, COL.bone, pl); for (let i = -3; i <= 3; i++) S.box(.045, .012, .01, 0, .109, i * .02, COL.bone, pl);
    for (const z of [-.12, .12]) S.cyl(.082, .016, 0, 0, z, COL.bone, { r: [HPI, 0, 0], n: 14, jit: 0 }); }, 2, { rad: .2 });
}
// a pose's joint angles: [lean, twist, crouch, pitch, lift, shR, elR, shL, elL, rzR, rzL, knee]; e.k is how far into a timed pose he is
const _pa = new Float32Array(12), _pb = new Float32Array(12);
function poseOf(pose, e, o) {
  const mv = e.mv, ph = e.ph, k = e.k || 0, sw = Math.sin(ph) * SP.stride * mv;
  o[0] = .16 * mv; o[1] = Math.sin(ph) * .14 * mv; o[2] = 0; o[3] = 0; o[4] = 0; o[5] = .9 * sw - .1; o[6] = -.9 * mv - .25; o[7] = -.9 * sw - .1; o[8] = -.9 * mv - .25; o[9] = -.12; o[10] = .12; o[11] = 0;
  if (pose === 'stance') { o[2] = .2; o[0] = 1.0; o[5] = -1.5; o[6] = -.1; o[7] = -.5; o[8] = -1.2; o[11] = .9; }
  else if (pose === 'ready') { o[2] = .1; o[0] = .35; o[5] = -.35; o[6] = -.9; o[7] = -.35; o[8] = -.9; o[11] = .5; }
  else if (pose === 'under') { o[2] = .12; o[0] = .5; o[5] = -1.0; o[6] = -.5; o[7] = -1.0; o[8] = -.5; o[11] = .5; }
  else if (pose === 'block') { const p = Math.sin(e.t * 7 + e.x) * .12; o[2] = .08; o[0] = .45; o[5] = -1.35 + p; o[6] = -.5; o[7] = -1.35 - p; o[8] = -.5; o[11] = .4; }
  else if (pose === 'throw') { const v = k < .3 ? 0 : easeOut((k - .3) / .7); o[5] = lerp(-2.9, -.5, v); o[6] = lerp(-1.5, -.2, v); o[1] = lerp(-.5, .55, v); o[7] = -.9 + .5 * v; o[8] = -.6; o[0] = .05 + .25 * v; }
  else if (pose === 'aim') { o[5] = -2.9; o[6] = -1.5; o[1] = -.5; o[7] = -1.0; o[8] = -.5; o[0] = .02; }
  else if (pose === 'catch') { o[5] = -2.5; o[7] = -2.5; o[6] = -.5; o[8] = -.5; o[9] = .25; o[10] = -.25; o[0] = -.1; }
  else if (pose === 'jump') { o[5] = -3.0; o[7] = -3.0; o[6] = -.15; o[8] = -.15; o[4] = Math.sin(Math.min(1, k) * PI) * .35; o[11] = .5 * Math.sin(Math.min(1, k) * PI); }
  else if (pose === 'stiff') { o[7] = -1.5; o[8] = -.05; o[10] = .5; o[1] = .3; }
  else if (pose === 'juke') { o[0] = .3; o[2] = .1; o[1] = (e.side || 1) * .5; o[11] = .4; }
  else if (pose === 'dive') { const u = easeOut(k); o[3] = 1.35 * u; o[5] = -2.8; o[7] = -2.8; o[6] = -.1; o[8] = -.1; o[4] = -.25 * u; }
  else if (pose === 'down') { const u = easeOut(k); o[3] = -1.5 * u; o[4] = -.47 * u; o[5] = -.5; o[7] = -2.4; o[6] = -.4; o[8] = -.5; o[11] = .5 * u; }
  else if (pose === 'kick') { const u = Math.sin(Math.min(1, k) * PI); o[0] = -.2 * u; o[5] = -.8; o[7] = .6; o[11] = 0; o[4] = .05 * u; }
  else if (pose === 'cheer') { const b = Math.sin(e.t * 9 + e.x * 3); o[5] = -2.9 + .2 * b; o[7] = -2.9 - .2 * b; o[6] = -.2; o[8] = -.2; o[4] = Math.abs(b) * .1; }
  else if (pose === 'stand') { o[5] = -.1; o[7] = -.1; o[6] = -.2; o[8] = -.2; }
  else if (pose === 'arms') { o[5] = -.9; o[6] = -1.9; o[7] = -.9; o[8] = -1.9; o[9] = .5; o[10] = -.5; }
  return o;
}
// e: { x, y, z, yaw, ph (stride's phase), mv (0..1 how hard he runs), pose, from (the pose he is leaving), bl (0..1 how far he has eased), k, team, hold (he has the ball), s, skin, kickK }; returns the hand that carries
const HAND = new THREE.Vector3(), _skin = [1, 1, 1];
function rigPlayer(e) {
  const T = TEAMS[e.team], sp = SP, mv = e.mv, ph = e.ph, cw = Math.cos(ph), sw = Math.sin(ph) * sp.stride * mv, fl = e.flash || 0, a = poseOf(e.pose, e, _pa);
  if (e.bl < 1 && e.from) { const b = poseOf(e.from, e, _pb), u = easeInOut(e.bl); for (let i = 0; i < 12; i++) a[i] = b[i] + (a[i] - b[i]) * u; }
  let lean = a[0], twist = a[1], crouch = a[2], pitch = a[3], lift = a[4], shR = a[5], elR = a[6], shL = a[7], elL = a[8], rzR = a[9], rzL = a[10], knee = a[11];
  if (e.hold && e.pose !== 'throw' && e.pose !== 'aim' && e.pose !== 'down' && e.pose !== 'under') { shR = -.5 + .25 * sw; elR = -1.7; rzR = .25; }
  const sk = e.skin || 1; _skin[0] = sk; _skin[1] = sk * (.86 + .14 * sk); _skin[2] = sk * (.8 + .2 * sk);
  const bob = -crouch + lift + Math.abs(Math.sin(ph)) * .03 * mv, s = e.s || 1;
  const M0 = xf(_M[0], null, e.x, e.y, e.z, 0, e.yaw, 0, s * (e.wide || 1), s, s * (e.wide || 1));
  const M1 = xf(_M[1], M0, 0, sp.hip + bob, 0, lean * .4 + pitch, twist * .5, 0); PK.pelvis.put(M1, fl, T.pants);
  const M2 = xf(_M[2], M1, 0, sp.pelvisH, 0, lean * .6, twist, 0); PK.torso.put(M2, fl, T.jersey);
  if (e.num) { const t = Math.floor(e.num / 10), u = e.num % 10, nc = T.num || null; for (const back of [0, 1]) { const z = back ? -.098 : .098, ry = back ? PI : 0, k = back ? 1.25 : 1, y = back ? .2 : .22; if (t) PK.dig[t].put(xf(_M[14], M2, (back ? .042 : -.042) * k, y, z, 0, ry, 0, k, k, 1), fl, nc); PK.dig[u].put(xf(_M[15], M2, t ? (back ? -.042 : .042) * k : 0, y, z, 0, ry, 0, k, k, 1), fl, nc); } }
  const M3 = xf(_M[3], M2, 0, sp.torsoH, 0, -lean * .75 - (pitch > 0 ? pitch * .5 : 0), -twist * .8, 0); PK.head.put(M3, fl, T.helmet); if (e.team < 2) PK.mask.put(M3, fl, null); PK.face.put(M3, fl, _skin);
  const M4 = xf(_M[4], M2, sp.shX, sp.shY, 0, shL, 0, rzL), M5 = xf(_M[5], M4, 0, -sp.uArm, 0, elL, 0, 0); PK.uArm.put(M4, fl, T.jersey); PK.lArm.put(M5, fl, _skin); PK.hand.put(M5, fl, e.team < 2 ? T.helmet : _skin);
  const M6 = xf(_M[6], M2, -sp.shX, sp.shY, 0, shR, 0, rzR), M7 = xf(_M[7], M6, 0, -sp.uArm, 0, elR, 0, 0); PK.uArm.put(M6, fl, T.jersey); PK.lArm.put(M7, fl, _skin); PK.hand.put(M7, fl, e.team < 2 ? T.helmet : _skin);
  HAND.set(0, -sp.lArm - .04, .04).applyMatrix4(M7);
  const kick = e.pose === 'kick' ? Math.sin(Math.min(1, e.k) * PI) * 1.5 : 0, kL = Math.max(0, cw) * mv + knee, kR = Math.max(0, -cw) * mv + knee;
  const M10 = xf(_M[10], M1, sp.hipX, 0, 0, -sw - kL * .45 - .5 * knee, 0, 0), M11 = xf(_M[11], M10, 0, -sp.uLeg, 0, kL, 0, 0);
  const M12 = xf(_M[12], M1, -sp.hipX, 0, 0, sw - kR * .45 - .5 * knee - kick, 0, 0), M13 = xf(_M[13], M12, 0, -sp.uLeg, 0, kR, 0, 0);
  PK.uLeg.put(M10, fl, T.pants); PK.lLeg.put(M11, fl, T.sock); PK.uLeg.put(M12, fl, T.pants); PK.lLeg.put(M13, fl, T.sock);
  return HAND;
}
