// EMBERFALL: a stand: SKIRMISH TABLE's rules (the global SK) played on the field, every action shown by Cinderwatch's bodies, sparks and sounds, the horde's turn planned in the page
const EM = {
  s: null, grid: null, ents: new Map(), sel: null, moves: [], acts: [], hover: null, busy: 0, q: [], floats: [], fires: new Map(), shots: [],
  plan: null, auto: !!HASH.auto, haste: !!HASH.haste, over: null, turn: 0, wave: 1, rand: Math.random, zoom: 1.3, lines: null, fill: null, stands: 0, best: 0, level: 0,
};
const _ec = { c: 0, r: 0 }, _ep = { x: 0, z: 0 }, _eq = { x: 0, z: 0 }, _em = new THREE.Matrix4(), _ek = new THREE.Color();

function emLater(t, fn) { const q = EM.q; let i = q.length; while (i > 0 && q[i - 1].t > t) i--; q.splice(i, 0, { t, fn }); }
function emFloat(ent, text, col) { const e = ent.e; EM.floats.push({ x: e.x, y: e.y + (ent.look.mon ? e.def.top * e.scale / e.def.scale : 1.5 * e.scale) + .3, z: e.z, text, col, t0: G.t }); }
function emBestKey() { return 'emberfall.best.' + EM_LEVELS[EM.level].id; }

function emSpawn(u, pop) {
  const g = EM.grid, p = emPos(g, u.x, u.y), look = emLookOf(u.type), d = SK.G.DIRS[u.facing];
  let e;
  if (look.mon) { e = spawnMonster(look.mon, {}); e.vis = true; e.scale = look.scale * rr(.96, 1.04); }
  else e = { ph: rnd() * 6, flash: 0, flinch: 0, alive: true, tint: null, weapon: look.weapon || null, wScale: look.wScale || 1, shield: look.shield || null, bow: !!look.bow, draw: 0, pitch: 0, staff: !!look.staff, cast: 0, scale: look.scale };
  e.x = p.x; e.z = p.z; e.y = g.y[u.y * GC + u.x]; e.yaw = emYaw(g, d[0], d[1]); e.atk = -1; e.mv = 0;
  const b = e.tint || [1, 1, 1], ent = { id: u.id, type: u.type, owner: u.owner, e, look, hp: u.hp, maxHp: SK.G.stats(u).hp, c: u.x, r: u.y, path: [], yawT: e.yaw, castT: 0, drawT: 0, kx: 0, kz: 0, base: e.tint || null, rest: mulC(b, .55), held: [b[0] * .8, b[1] * .6, b[2] * 1.5] };
  EM.ents.set(u.id, ent);
  if (pop && !EM.haste) { fxDust(p.x, e.y + .1, p.z, 5, .9, { speed: 2 }); fxTimed(4, p.x, e.y + .08, p.z, 2.4, 2.4, 1.3, .5, .2, .6, .4, { ground: true }); }
  return ent;
}
function emKill(ent, dx, dz) {
  const e = ent.e; EM.ents.delete(ent.id); if (EM.sel === ent.id) EM.sel = null;
  if (ent.look.mon) {
    if (!EM.haste) {
      const d = e.def.death;
      shatter(q => rigMonster(q), e, [dx * 2, 1.3, dz * 2], { spread: 1.5, life: d === 'rock' ? .9 : .7 });
      sfx(d === 'bones' ? 'boneRattle' : d === 'rock' ? 'hammer' : 'squelch', e.x, e.z, .8, rnd()); fxDust(e.x, e.y + .1, e.z, 3 + Math.round(e.scale * 2), .5 * e.scale + .2, { a: .35 });
      if (e.torch && e.flame) fxEmbers(e.flame.x, e.flame.y, e.flame.z, 8, .15);
    }
    removeMonster(e);
  } else if (!EM.haste) {
    shatter(q => rigHuman(ent.look.kit, SPEC.foot, q), e, [dx * 1.6, .8, dz * 1.6], { spread: .9, life: .8 });
    fxDust(e.x, e.y + .1, e.z, 3, .5, { a: .35 }); sfx('footmanDie', e.x, e.z, .8);
  }
}
function emWalk(ent, pts) {
  if (!EM.haste) { ent.path = pts; return; }
  const e = ent.e, p = pts[pts.length - 1]; e.x = p.x; e.z = p.z; ent.path = [];
}
function emPath(s, u, x, y) {
  const GM = SK.G, t = GM.stats(u), pass = t.fly || t.hop, key = (a, b) => b * GC + a, cost = new Map([[key(u.x, u.y), 0]]), from = new Map(); let q = [[u.x, u.y]];
  while (q.length) {
    const next = [];
    for (const [px, py] of q) for (const [dx, dy] of Object.values(GM.DIRS)) {
      const nx = px + dx, ny = py + dy; if (!GM.inBounds(s, nx, ny)) continue;
      const v = GM.unitAt(s, nx, ny); if (v && !pass) continue;
      const c = cost.get(key(px, py)) + (t.fly ? 1 : GM.stepCost(s, px, py, nx, ny)), k = key(nx, ny);
      if (c > t.move || (cost.has(k) && cost.get(k) <= c)) continue;
      cost.set(k, c); from.set(k, [px, py]); next.push([nx, ny]);
    }
    q = next;
  }
  if (!from.has(key(x, y))) return null;
  const out = []; let at = [x, y];
  while (at[0] !== u.x || at[1] !== u.y) { out.unshift({ x: at[0], y: at[1] }); at = from.get(key(at[0], at[1])); }
  return out;
}

function emShot(kind, ent, tp, ty, dur) {
  if (EM.haste) return; const e = ent.e;
  EM.shots.push({ kind, ax: e.x, ay: e.y + 1.05 * e.scale, az: e.z, bx: tp.x, by: ty, bz: tp.z, t: 0, dur });
}
function emStrike(ent, ev, t, at) {
  const g = EM.grid, tp = emPos(g, ev.x, ev.y), ty = g.y[ev.y * GC + ev.x], e = ent.e, k = ev.kind;
  at(t, () => { if (Math.hypot(tp.x - e.x, tp.z - e.z) > .1) ent.yawT = Math.atan2(tp.x - e.x, tp.z - e.z); });
  if (k === 'ranged') {
    const fly = clamp(Math.hypot(tp.x - e.x, tp.z - e.z) / 16, .16, .4);
    at(t + .12, () => { ent.drawT = .3; }); at(t + .42, () => { emShot('arrow', ent, tp, ty + .8, fly); sfx('bow', e.x, e.z, .8, rnd()); });
    return t + .42 + fly;
  }
  if (k === 'blast' || k === 'flask') {
    at(t + .1, () => { ent.castT = .8; sfx('charge', e.x, e.z, .6, rnd()); }); at(t + .4, () => emShot('fire', ent, tp, ty + .6, .3));
    at(t + .7, () => { if (!EM.haste) { fxExplosion(tp.x, ty + .2, tp.z, .6); sfx('explode', tp.x, tp.z, .8, rnd()); } });
    return t + .7;
  }
  if (k === 'heal') {
    at(t + .1, () => { ent.castT = .8; });
    at(t + .4, () => { if (!EM.haste) { fxTimed(4, tp.x, ty + .08, tp.z, 2.6, 2.6, .5, 1.3, .5, .7, .5, { ground: true }); for (let i = 0; i < 9; i++) fxPart(tp.x + rr(-.3, .3), ty + rr(.1, 1.1), tp.z + rr(-.3, .3), 0, rr(.5, 1.3), 0, rr(.5, .9), .06, .6, 1.8, .7, { drag: .5 }); sfx('buildDone', tp.x, tp.z, .45, rnd()); } });
    return t + .42;
  }
  if (k === 'snare' || k === 'summon') {
    at(t + .1, () => { ent.castT = .8; });
    at(t + .38, () => { if (!EM.haste) { fxBolt([e.x, e.y + 1.5 * e.scale, e.z], [tp.x, ty + .8, tp.z], .3, [.8, .5, 1.6], .07); sfx('zap', tp.x, tp.z, .6, rnd()); } });
    return t + .42;
  }
  at(t + .1, () => { e.atk = 0; });
  return t + .39;
}
function emHurt(ent, dmg, by) {
  const e = ent.e; ent.hp = Math.max(0, ent.hp - dmg); if (EM.haste) return;
  e.flash = 1; e.flinch = 1;
  let dx = 0, dz = 0; if (by) { const a = by.ent.e, l = Math.hypot(e.x - a.x, e.z - a.z) || 1; dx = (e.x - a.x) / l; dz = (e.z - a.z) / l; }
  ent.kx = dx; ent.kz = dz;
  const my = e.y + (ent.look.mon ? (e.hitH || .7) : .85) + .1, k = by && by.kind;
  if (!by || k === 'blast' || k === 'flask' || k === 'cone') { fxEmbers(e.x, e.y + .3, e.z, 8, .25); if (!by) sfx('ignite', e.x, e.z, .4, rnd()); }
  else if (k === 'ranged') { fxSparks(e.x - dx * .2, my, e.z - dz * .2, 4, 3, 2.4, 2.2, 1.6, { size: .05 }); sfx('arrowHit', e.x, e.z, .9, rnd()); }
  else if (k === 'snare') fxSparks(e.x, my, e.z, 5, 3, 1.6, 1, 3, { size: .05 });
  else {
    const a = by.ent.e, rx = Math.cos(CAM.yaw), rz = -Math.sin(CAM.yaw), se = Math.sin(CAM.elev), ux = -se * Math.sin(CAM.yaw), uz = -se * Math.cos(CAM.yaw), big = a.scale > 1.2;
    fxTimed(7, (a.x + e.x) / 2, my, (a.z + e.z) / 2, big ? 2.4 : 1.55, big ? 2.4 : 1.55, 2.1, 2, 1.8, .9, .2, { rot: Math.atan2(dx * ux + dz * uz, dx * rx + dz * rz) });
    const metal = ent.type === 'bulwark' || (ent.look.mon && e.def.death !== 'flesh');
    fxSparks(e.x - dx * .2, my, e.z - dz * .2, metal ? 7 : 3, 3.4, 3, 2.3, 1.2, { size: .055, grav: 7 }); sfx(metal ? 'clash' : 'slash', e.x, e.z, .7, rnd());
    if (big) { fxDust(e.x, e.y + .1, e.z, 6, 1, { speed: 2.4 }); FX.shake = Math.min(1, FX.shake + .3); }
  }
  emFloat(ent, '-' + dmg, ent.owner === 0 ? '#ff8a6a' : '#ffe2a0');
}

function emShow(events, path) {
  const g = EM.grid, H = EM.haste; let t = Math.max(G.t, EM.busy), cur = null, acted = false;
  const at = (time, fn) => { if (H) fn(); else emLater(time, fn); };
  for (const ev of events) {
    const ent = ev.id !== undefined ? EM.ents.get(ev.id) : null;
    if (ev.t === 'move' && ent) {
      const pts = (path || [{ x: ev.x, y: ev.y }]).map(q => emPos(g, q.x, q.y));
      ent.c = ev.x; ent.r = ev.y; at(t, () => emWalk(ent, pts)); t += pts.length * TILE / ent.look.speed + .12;
    } else if (ev.t === 'push' && ent) { const p = emPos(g, ev.x, ev.y); ent.c = ev.x; ent.r = ev.y; at(t + .05, () => emWalk(ent, [p])); }
    else if (ev.t === 'act' && ent) { const hit = emStrike(ent, ev, t, at); cur = { ent, kind: ev.kind }; t = hit; acted = true; }
    else if (ev.t === 'hit' && ent) { const by = ev.side === 'burn' ? null : cur, dmg = ev.dmg; at(t, () => emHurt(ent, dmg, by)); }
    else if (ev.t === 'block' && ent) at(t, () => { if (H) return; const e = ent.e; e.flinch = .5; fxSparks(e.x, e.y + .9, e.z, 8, 3.6, 3, 2.6, 1.8, { size: .055, grav: 7 }); sfx('clash', e.x, e.z, .8, rnd()); emFloat(ent, 'Blocked', '#cfd6e2'); });
    else if (ev.t === 'immune' && ent) at(t, () => { if (!H) emFloat(ent, 'No effect', '#a79e8a'); });
    else if (ev.t === 'die' && ent) at(t + .1, () => emKill(ent, ent.kx, ent.kz));
    else if (ev.t === 'heal' && ent) { const amt = ev.amt; at(t, () => { ent.hp = Math.min(ent.maxHp, ent.hp + amt); if (!H && amt > 0) emFloat(ent, '+' + amt, '#9fd08a'); }); }
    else if (ev.t === 'snare' && ent) at(t, () => { if (!H) emFloat(ent, 'Snared', '#cdb2ea'); });
    else if (ev.t === 'free' && ent) at(t, () => { if (!H) emFloat(ent, 'Freed', '#9fd08a'); });
    else if (ev.t === 'face' && ent) { const d = SK.G.DIRS[ev.facing]; at(t, () => { ent.yawT = emYaw(g, d[0], d[1]); if (H) ent.e.yaw = ent.yawT; }); }
    else if (ev.t === 'summon') { const u = SK.G.unitById(EM.s, ev.id); if (u) at(t, () => { if (!EM.ents.has(u.id)) emSpawn(u, true); }); }
    else if (ev.t === 'turn') { const p = ev.player; at(t + (acted ? .3 : 0), () => { if (EM.turn !== p && p === 0 && !H) sfx('uiClick', CAM.x, CAM.z, .5); EM.turn = p; }); }
    else if (ev.t === 'rout') at(t, () => UI.banner(ev.owner === 0 ? 'Your captain has fallen' : 'Their captain has fallen', 2.2, false));
    else if (ev.t === 'wave') {
      const n = ev.n, ids = ev.ids.slice(); t += H ? 0 : .7;
      at(t, () => { EM.wave = n; for (const id of ids) { const u = SK.G.unitById(EM.s, id); if (u && !EM.ents.has(id)) emSpawn(u, true); } if (!H) { UI.banner('Wave ' + n, 2.4, n % 5 === 0); sfx(n % 5 === 0 ? 'hornBoss' : 'horn', CAM.x, CAM.z, 1); } if (n > 1 && !ev.more && !EM.auto) emOffer(); });
      t += H ? 0 : 1.2;
    } else if (ev.t === 'over') at(t + .8, () => emOver());
  }
  if (acted) t += .35;
  EM.busy = H ? G.t : t + .1;
  at(EM.busy, emSync);
}
// A wave held earns one of three: what each is, and what it does to the stand (the rules' own state, so the rules go on from it)
const EM_BOONS = [
  { id: 'rally', name: 'RALLY', text: () => 'All of yours mend half their wounds', run(s) { for (const u of s.units) if (u.owner === 0) u.hp += Math.ceil((SK.G.stats(u).hp - u.hp) / 2); } },
  { id: 'recruit', name: 'RECRUIT', text: b => 'A fresh ' + SK.G.TYPES[b.type].name + ' joins your line', make: () => ({ type: ['bulwark', 'lancer', 'strider', 'slinger', 'mender'][Math.floor(Math.random() * 5)] }),
    run(s, b) { const free = []; for (let y = GR - 3; y < GR; y++) for (let x = 0; x < GC; x++) if (!SK.G.ground(s, x, y).solid && !SK.G.unitAt(s, x, y)) free.push({ x, y }); if (!free.length) return;
      free.sort((p, q) => Math.abs(p.x - 4) + (GR - 1 - p.y) * 2 - Math.abs(q.x - 4) - (GR - 1 - q.y) * 2); const at = free[free.length - 1 > 0 ? Math.min(2, free.length - 1) : 0];
      s.units.push({ id: s.units.reduce((a, u) => Math.max(a, u.id), 0) + 1, type: b.type, owner: 0, x: at.x, y: at.y, facing: 'N', hp: SK.G.TYPES[b.type].hp, rec: 0, snare: 0 }); } },
  { id: 'whet', name: 'WHETSTONES', text: () => '+3 power to every blade and bow of yours', run(s) { for (const u of s.units) if (u.owner === 0 && /melee|line|ranged/.test(SK.G.TYPES[u.type].kind)) u.up = Object.assign({}, u.up, { pow: ((u.up && u.up.pow) || 0) + 3 }); } },
  { id: 'ward', name: 'WARDS', text: () => '+8 health to every one of yours', run(s) { for (const u of s.units) if (u.owner === 0) { u.up = Object.assign({}, u.up, { hp: ((u.up && u.up.hp) || 0) + 8 }); u.hp += 8; } } },
];
function emOffer() { const rest = EM_BOONS.slice(1).sort(() => Math.random() - .5).slice(0, 2); EM.boon = [EM_BOONS[0], ...rest].map(b => Object.assign({ b }, b.make ? b.make() : {})); EM.sel = null; emMarks(); }
function emTake(i) { const o = EM.boon && EM.boon[i]; if (!o || !EM.s) return false; o.b.run(EM.s, o); EM.boon = null; EM.boons = (EM.boons || 0) + 1; emSync(); sfx('uiClick', CAM.x, CAM.z, .9); return true; }
function emSync() {
  const s = EM.s; if (!s) return;
  for (const u of s.units) { let ent = EM.ents.get(u.id); if (!ent) ent = emSpawn(u, false); ent.hp = u.hp; ent.maxHp = SK.G.stats(u).hp; ent.c = u.x; ent.r = u.y; }
  for (const ent of [...EM.ents.values()]) if (!SK.G.unitById(s, ent.id)) emKill(ent, 0, 0);
  emMarks();
}
function emOver() {
  const s = EM.s; if (!s || EM.over) return;
  EM.over = { wave: s.horde.wave, held: s.horde.wave - 1 }; EM.sel = null; emMarks();
  if (EM.over.wave > EM.best) { EM.best = EM.over.wave; try { localStorage.setItem(emBestKey(), '' + EM.best); } catch (e) {} }
  if (!EM.haste) { sfx('beaconOut', CAM.x, CAM.z, 1.1); FX.shake = .6; }
}

function emDo(player, a) {
  const s = EM.s, GM = SK.G; if (!s) return { ok: false, error: 'no stand' };
  let path = null; if (a.type === 'move') { const u = GM.unitById(s, a.unit); if (u) path = emPath(s, u, a.x, a.y); }
  const res = GM.apply(s, player, a, EM.rand); if (!res.ok) return res;
  emShow(res.events, path); emMarks(); return res;
}
function emMarks() {
  const s = EM.s, GM = SK.G, u = s && EM.sel != null ? GM.unitById(s, EM.sel) : null;
  EM.moves = []; EM.acts = []; if (!u) { EM.sel = null; return; }
  if (EM.over || s.turn !== 0 || !GM.canUse(s, 0, u)) return;
  if (!(s.active && s.active.moved)) EM.moves = GM.reachable(s, u);
  if (!(s.active && s.active.acted)) EM.acts = GM.targets(s, u);
}
function emMine() { return !!EM.s && !EM.boon && !EM.over && !EM.auto && G.phase === 'play' && EM.s.turn === 0 && EM.s.winner === null && G.t >= EM.busy; }
function emClick(c, r) {
  const s = EM.s, GM = SK.G; if (!s || EM.over || EM.auto) return false;
  const u = c >= 0 ? GM.unitAt(s, c, r) : null, has = l => l.some(p => p.x === c && p.y === r);
  if (emMine() && EM.sel != null) {
    if (has(EM.acts)) { emDo(0, { type: 'act', unit: EM.sel, x: c, y: r }); return true; }
    if (has(EM.moves)) { emDo(0, { type: 'move', unit: EM.sel, x: c, y: r }); return true; }
  }
  if (s.active && s.turn === 0) { if (!u || u.id !== s.active.id) sfx('uiDeny', CAM.x, CAM.z, .5); EM.sel = s.active.id; emMarks(); return false; }
  EM.sel = u ? u.id : null; emMarks(); if (u) sfx('uiHover', CAM.x, CAM.z, .8);
  return !!u;
}
function emEnd(facing) {
  if (!emMine()) return false;
  const s = EM.s, u = EM.sel != null ? SK.G.unitById(s, EM.sel) : null, mine = u && u.owner === 0 && (s.active ? s.active.id === u.id : SK.G.canUse(s, 0, u));
  let res = emDo(0, mine ? { type: 'end', unit: u.id, facing: facing || undefined } : { type: 'end' });
  if (!res.ok) res = emDo(0, { type: 'end' });
  EM.sel = null; emMarks(); if (res.ok) sfx('uiClick', CAM.x, CAM.z, .8);
  return res.ok;
}

function emThink() {
  const s = EM.s; if (!s || EM.boon || EM.over || s.winner !== null || G.t < EM.busy) return;
  const p = s.turn; if (p === 0 && !EM.auto) return;
  if (!EM.plan || !EM.plan.length) {
    EM.plan = SK.AI.plan(s, p, 'hard', EM.rand);
    if (p === 1 && (EM.plan[0].type === 'end' || s.quiet >= 3)) EM.plan = SK.AI.plan(s, 1, 'easy', () => 0);
  }
  const a = EM.plan.shift(); let res = emDo(p, a);
  if (!res.ok) { EM.plan = null; res = emDo(p, { type: 'end' }); }
  if (a.type === 'end' || !res.ok) EM.plan = null;
  if (!EM.haste) EM.busy = Math.max(EM.busy, G.t + .6);
}

function emDropOverlay() { for (const k of ['lines', 'under', 'fill', 'rings']) { const m = EM[k]; if (m) { R.scene.remove(m); m.geometry.dispose(); m.material.dispose(); EM[k] = null; } } }
function emOverlay(g) {
  emDropOverlay();
  const B = G.B, TR = SK.G.TERRAIN, P = [], P2 = [], idx = [], open = (c, r) => c >= 0 && r >= 0 && c < GC && r < GR && !TR[g.tiles[r][c]].solid, bright = B.bio.key === 'frost';
  const same = (c, r, c2, r2) => open(c2, r2) && g.high[r][c] === g.high[r2][c2], top = (x, z) => Math.max(B.surfAt(x - .07, z - .07), B.surfAt(x + .07, z - .07), B.surfAt(x - .07, z + .07), B.surfAt(x + .07, z + .07));
  // a line between two tiles of one level lies on their edge; where the land steps or stops, each open tile keeps its own line at its lip
  const strip = (c0, r0, c1, r1, lip) => {
    const n = 8, w = bright ? .05 : .042; emPos(g, c0, r0, _ep); emPos(g, c1, r1, _eq); const dx = _eq.x - _ep.x, dz = _eq.z - _ep.z, l = Math.hypot(dx, dz), nx = -dz / l * w, nz = dx / l * w, b = P.length / 3;
    for (let k = 0; k <= n; k++) { const x = _ep.x + dx * k / n, z = _ep.z + dz * k / n, y = (lip ? B.surfAt(x, z) : top(x, z)) + .06; P.push(x - nx, y, z - nz, x + nx, y, z + nz); P2.push(x - nx * 2.6, y - .012, z - nz * 2.6, x + nx * 2.6, y - .012, z + nz * 2.6); }
    for (let k = 0; k < n; k++) { const a = b + k * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  };
  const L = .43;
  for (let r = 0; r < GR; r++) for (let c = 0; c < GC; c++) {
    if (!open(c, r)) continue;
    const N = same(c, r, c, r - 1), S = same(c, r, c, r + 1), W = same(c, r, c - 1, r), E = same(c, r, c + 1, r);
    if (S) strip(c - (W && same(c, r + 1, c - 1, r + 1) ? .5 : L), r + .5, c + (E && same(c, r + 1, c + 1, r + 1) ? .5 : L), r + .5); else strip(c - (W ? .5 : L), r + L, c + (E ? .5 : L), r + L, true);
    if (E) strip(c + .5, r - (N && same(c + 1, r, c + 1, r - 1) ? .5 : L), c + .5, r + (S && same(c + 1, r, c + 1, r + 1) ? .5 : L)); else strip(c + L, r - (N ? .5 : L), c + L, r + (S ? .5 : L), true);
    if (!N) strip(c - (W ? .5 : L), r - L, c + (E ? .5 : L), r - L, true);
    if (!W) strip(c - L, r - (N ? .5 : L), c - L, r + (S ? .5 : L), true);
  }
  const mk = (pos, ind, mat) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); geo.setIndex(ind); const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 6; R.scene.add(m); return m; };
  const off = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide };
  if (!bright) { EM.under = mk(P2, idx, new THREE.MeshBasicMaterial(Object.assign({ color: 0x05060a, opacity: .3 }, off))); EM.under.renderOrder = 5; }
  EM.lines = mk(P, idx, new THREE.MeshBasicMaterial(Object.assign({ color: bright ? 0x080a12 : 0xf0e2b4, opacity: bright ? .6 : .5 }, off)));
  { const geo = new THREE.RingGeometry(.47, .62, 28); geo.rotateX(-HPI); const m = EM.rings = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(Object.assign({ opacity: .9 }, off)), 80); m.frustumCulled = false; m.renderOrder = 7; m.count = 0; R.scene.add(m); }
  const Q = [], qi = [], M = 3, h = .44;
  for (let r = 0; r < GR; r++) for (let c = 0; c < GC; c++) {
    const b = Q.length / 3;
    for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) { emPos(g, c - h + 2 * h * i / M, r - h + 2 * h * j / M, _ep); Q.push(_ep.x, B.surfAt(_ep.x, _ep.z) + .05, _ep.z); }
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const a = b + j * (M + 1) + i; qi.push(a, a + 1, a + M + 2, a, a + M + 2, a + M + 1); }
  }
  EM.fill = mk(Q, qi, new THREE.MeshBasicMaterial(Object.assign({ vertexColors: true }, off)));
  EM.fill.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Q.length / 3 * 4), 4).setUsage(THREE.DynamicDrawUsage));
}
function emPaint() {
  if (!EM.fill) return;
  const s = EM.s, K = EM.fill.geometry.attributes.color, a = K.array, n = 16, pulse = .8 + .2 * Math.sin(G.t * 4);
  const set = (c, r, R0, G0, B0, A0) => { const o = (r * GC + c) * n * 4; for (let k = 0; k < n; k++) { a[o + k * 4] = R0; a[o + k * 4 + 1] = G0; a[o + k * 4 + 2] = B0; a[o + k * 4 + 3] = A0; } };
  a.fill(0);
  if (s && !EM.over) {
    const u = EM.sel != null ? SK.G.unitById(s, EM.sel) : null, h = EM.hover, br = G.B.bio.key === 'frost' || G.B.bio.key === 'dunes';
    for (const p of EM.moves) if (br) set(p.x, p.y, 0, .14, .75, .52 * pulse); else set(p.x, p.y, .12, .45, 1, .4 * pulse);
    for (const p of EM.acts) { const v = SK.G.unitAt(s, p.x, p.y), friend = v && u && v.owner === u.owner && SK.G.stats(u).kind === 'heal'; if (friend) set(p.x, p.y, br ? 0 : .15, br ? .45 : .9, br ? .05 : .25, .55 * pulse); else set(p.x, p.y, br ? .85 : 1.3, br ? 0 : .1, br ? 0 : .05, .6 * pulse); }
    if (u) set(u.x, u.y, 1.2, .8, .15, .5);
    if (h) { const o = (h.r * GC + h.c) * n * 4; if (a[o + 3] > 0) for (let k = 0; k < n; k++) a[o + k * 4 + 3] += .22; else set(h.c, h.r, 1, 1, 1, .16); }
  }
  K.needsUpdate = true;
}

function emBegin() {
  const B = G.B, GM = SK.G, lv = B.level, g = EM.grid = B.grid, br = EM_BRUTE[B.bio.key] || EM_BRUTE.ashen;
  EM_LOOK.cwbrute.mon = br[0]; EM_LOOK.cwbrute.scale = br[1]; GM.TYPES.cwbrute.name = MON[br[0]].name;
  { const sw = EM_SWARM[B.bio.key] || EM_SWARM.ashen; EM_LOOK.cwskel.mon = sw[0]; EM_LOOK.cwskel.scale = sw[1]; GM.TYPES.cwskel.name = sw[2]; GM.TYPES.cwskel.info = 'Of the horde. Weak alone; +15% damage for each other of its kind beside the target.'; }
  GM.MAPS.ember = { name: lv.name, info: lv.line, cols: GC, rows: GR, zone: 3, mode: 'horde', foes: EM_FOES, tiles: g.tiles, high: g.high };
  const s = GM.newGame('ember', { setup: true }), free = [], team = [], want = GM.defaultTeam('ember', 0), open = m => free.findIndex(f => f.x === m.x && f.y === m.y);
  for (let y = GR - 3; y < GR; y++) for (let x = 0; x < GC; x++) if (!GM.ground(s, x, y).solid) free.push({ x, y });
  const rest = []; for (const m of want) { const i = open(m); if (i >= 0) { free.splice(i, 1); team.push(m); } else rest.push(m); }
  for (const m of rest) { if (!free.length) break; let bi = 0, bd = 1e9; free.forEach((f, i) => { const d = Math.abs(f.x - m.x) + Math.abs(f.y - m.y); if (d < bd) { bd = d; bi = i; } }); const f = free.splice(bi, 1)[0]; team.push({ type: m.type, x: f.x, y: f.y }); }
  if (GM.setTeam(s, 0, team)) GM.placeTeam(s, 0, team);
  GM.begin(s);
  for (const ent of EM.ents.values()) if (ent.look.mon) removeMonster(ent.e);
  EM.ents.clear(); EM.s = s; EM.sel = null; EM.boon = null; EM.over = null; EM.turn = 0; EM.wave = s.horde.wave; EM.plan = null; EM.q.length = 0; EM.floats.length = 0; EM.shots.length = 0; EM.busy = G.t + (EM.haste ? 0 : .8); EM.stands++;
  for (const u of s.units) emSpawn(u, false);
  emOverlay(g); emMarks();
  EM.best = 0; try { EM.best = +localStorage.getItem(emBestKey()) || 0; } catch (e) {}
  UI.titleT = 0; if (EM.stands > 1 && !EM.haste) sfx('horn', CAM.x, CAM.z, 1);
}
function emAgain() {
  if (G.phase !== 'play' || !EM.s) return false;
  for (const ent of [...EM.ents.values()]) if (!ent.look.mon) emKill(ent, 0, 0);
  for (const f of EM.fires.values()) removeFlame(f);
  for (const l of G.B.lamps) l.alive = false;
  EM.fires.clear(); EM.ents.clear(); EM.s = null; EM.grid = null; EM.over = null; EM.sel = null; EM.hover = null; EM.moves = []; EM.acts = []; EM.q.length = 0; EM.floats.length = 0; EM.shots.length = 0; EM.plan = null;
  EM.level = (EM.level + 1) % EM_LEVELS.length;
  emDropOverlay(); setPhase('crumble'); return true;
}

function emTick(dt) {
  const s = EM.s, g = EM.grid, B = G.B; if (!s || !g) return;
  while (EM.q.length && EM.q[0].t <= G.t) EM.q.shift().fn();
  let nr = 0;
  for (const ent of EM.ents.values()) {
    const e = ent.e, u = SK.G.unitById(s, ent.id);
    if (ent.path.length) {
      const w = ent.path[0], dx = w.x - e.x, dz = w.z - e.z, dl = Math.hypot(dx, dz), st = Math.min(dl, ent.look.speed * dt);
      if (dl > .02) { e.x += dx / dl * st; e.z += dz / dl * st; e.ph += st * 6.2 / e.scale; ent.yawT = Math.atan2(dx, dz); }
      if (dl - st < .03) { ent.path.shift(); if (!EM.haste && g.tiles[clamp(Math.round(emCell(g, e.x, e.z, _ec).r), 0, GR - 1)][clamp(Math.round(_ec.c), 0, GC - 1)] === 's') { sfx('splash', e.x, e.z, .5, rnd()); for (let i = 0; i < 5; i++) fxPart(e.x + rr(-.2, .2), e.y + .35, e.z + rr(-.2, .2), rr(-1, 1), rr(1.5, 3), rr(-1, 1), rr(.3, .5), .05, .5, .7, 1, { grav: 9 }); } }
      e.mv = damp(e.mv, 1, 12, dt);
    } else e.mv = damp(e.mv, 0, 10, dt);
    e.y = B.floorAt(e.x, e.z);
    if (EM.rings && nr < 80) { const k = u && u.rec > 0 ? .4 : 1; _em.makeTranslation(e.x, B.surfAt(e.x, e.z) + .08, e.z); EM.rings.setMatrixAt(nr, _em); EM.rings.setColorAt(nr++, ent.owner === 0 ? _ek.setRGB(.16 * k, .5 * k, 1.5 * k) : _ek.setRGB(1.7 * k, .2 * k, .06 * k)); }
    e.yaw = angDamp(e.yaw, ent.yawT, 12, dt);
    if (e.atk >= 0) { e.atk += dt / .58; if (e.atk >= 1) e.atk = -1; }
    e.flash = Math.max(0, e.flash - dt * 7); e.flinch = Math.max(0, e.flinch - dt * 4.5);
    if (ent.castT > 0) { ent.castT = Math.max(0, ent.castT - dt); e.cast = sat(Math.min((.8 - ent.castT) * 6, ent.castT * 4)); }
    if (ent.drawT > 0) { ent.drawT = Math.max(0, ent.drawT - dt); e.draw = ent.drawT > 0 ? sat(1 - ent.drawT / .3) : 0; }
    e.tint = u && u.snare > 0 ? ent.held : u && u.rec > 0 ? ent.rest : ent.base;
    if (ent.look.mon) { e.hp = ent.hp; e.maxHp = ent.maxHp; continue; }
    rigHuman(ent.look.kit, SPEC.foot, e);
    if (ent.look.orb) { const o = ent.look.orb, h = RIGOUT.handR, t = RIGOUT.tip, k = 1.05 / .6; FX.add.push(h.x + (t.x - h.x) * k, h.y + (t.y - h.y) * k, h.z + (t.z - h.z) * k, .5, .5, 0, 0, o[0] * .3, o[1] * .3, o[2] * .3, .35 + .65 * e.cast, 2, 0, 0, 0); }
    G.hbars.push({ x: e.x, y: e.y + 1.55 * e.scale, z: e.z, f: sat(ent.hp / ent.maxHp), boss: false, man: true });
  }
  if (EM.rings) { EM.rings.count = nr; EM.rings.instanceMatrix.needsUpdate = true; if (EM.rings.instanceColor) EM.rings.instanceColor.needsUpdate = true; }
  for (let i = EM.shots.length - 1; i >= 0; i--) {
    const h = EM.shots[i]; h.t += dt; const k = Math.min(1, h.t / h.dur), arc = h.kind === 'arrow' ? .9 : .4, x = lerp(h.ax, h.bx, k), y = lerp(h.ay, h.by, k) + Math.sin(k * PI) * arc, z = lerp(h.az, h.bz, k);
    if (h.kind === 'arrow') KIT.arrow.put(arrowMatrix(x, y, z, h.bx - h.ax, h.by - h.ay + Math.cos(k * PI) * PI * arc, h.bz - h.az), 0, null);
    else { FX.add.push(x, y, z, .7, .7, 0, 0, 3, 1.4, .3, 1, 2, 0, 0, 0); FX.add.push(x, y, z, .22, .22, 0, 0, 4, 3, 1.4, 1, 0, 0, 0, 0); fxPart(x, y, z, rr(-.4, .4), rr(0, .8), rr(-.4, .4), rr(.2, .4), .06, 2.6, 1, .2, { drag: 1 }); }
    if (k >= 1) swapRemove(EM.shots, i);
  }
  for (let i = EM.floats.length - 1; i >= 0; i--) if (G.t - EM.floats[i].t0 > 1.2) EM.floats.splice(i, 1);
  const pools = s.pools || [];
  for (const p of pools) { const k = p.y * GC + p.x; if (!EM.fires.has(k)) { emPos(g, p.x, p.y, _ep); EM.fires.set(k, addFlame({ x: _ep.x, y: g.y[k] + .05, z: _ep.z, size: .8, embers: .7, glow: .8 })); } }
  for (const [k, f] of EM.fires) if (!pools.some(p => p.y * GC + p.x === k)) { removeFlame(f); EM.fires.delete(k); }
  emPaint(); emThink();
}
