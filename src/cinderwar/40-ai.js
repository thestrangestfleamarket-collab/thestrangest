// CINDERWAR: the computer commander. It sees the war's state and gives the same commands a player gives; it can play either side
const AI_LEVELS = [
  { name: 'Easy', think: 2.2, rate: .85, wave: 9, grow: 3, first: 150 },
  { name: 'Normal', think: 1.3, rate: 1, wave: 7, grow: 4, first: 105 },
  { name: 'Hard', think: .8, rate: 1.3, wave: 6, grow: 5, first: 80 },
];
function newAI(S, p, level = 1) {
  const A = { p, lv: AI_LEVELS[level], next: 1 + p * .37, wave: 0, attacking: false, waveAt: 0, rng: makeRng(S.L.seed * 13 + p * 7 + 1) };
  S.players[p].rate = A.lv.rate;
  const foe = 1 - p, mine = t => S.builds.filter(b => b.owner === p && !b.dead && (!t || b.type === t));
  function site(type, near, rMin, rMax) {
    for (let t = 0; t < 60; t++) { const a = A.rng() * TAU, r = A.rng.range(rMin, rMax), x = near.x + Math.cos(a) * r, z = near.z + Math.sin(a) * r; if (!S.canPlace(p, type, x, z)) return [x, z]; }
    return null;
  }
  A.think = () => {
    if (S.over || S.t < A.next) return; A.next = S.t + A.lv.think;
    const pl = S.players[p], keep = mine('keep')[0]; if (!keep) return;
    const army = [], workers = []; for (const u of S.units) if (u.owner === p && !u.dead) (u.type === 'worker' ? workers : army).push(u);
    const idle = workers.filter(u => !u.ord); if (idle.length) for (const u of idle) { const m = S.nearMine(u.x, u.z, 60); if (m) S.cmd(p, { t: 'harvest', ids: [u.id], mine: m.id }); }
    const wantW = Math.min(14, 6 + Math.floor(S.t / 55));
    if (workers.length + keep.queue.length < wantW && !keep.queue.length) S.cmd(p, { t: 'train', b: keep.id, type: 'worker' });
    const all = mine(), nb = t => all.filter(b => b.type === t).length, enemy = S.builds.find(b => b.owner === foe && b.type === 'keep');
    const toward = enemy ? Math.atan2(enemy.z - keep.z, enemy.x - keep.x) : 0, front = { x: keep.x + Math.cos(toward) * 8, z: keep.z + Math.sin(toward) * 8 };
    let want = null;
    if (!nb('barracks') && S.t > 12) want = 'barracks';
    else if (nb('barracks') && !nb('hall') && S.t > 150) want = 'hall';
    else if (nb('barracks') && nb('tower') < Math.min(4, 1 + Math.floor(S.t / 170))) want = 'tower';
    else if (nb('barracks') < 2 && S.t > 240) want = 'barracks';
    else { const m = S.nearMine(keep.x, keep.z, 70); if (m && nb('depot') < 3) { const d = S.nearDrop(p, m.x, m.z); if (d && S.edgeDist(d, m.x, m.z) > 13 && Math.hypot(m.x - keep.x, m.z - keep.z) < 34) { if (pl.gold >= BUILDS.depot.cost) { for (let t = 0; t < 30; t++) { const a = A.rng() * TAU, x = m.x + Math.cos(a) * 5.5, z = m.z + Math.sin(a) * 5.5; if (!S.canPlace(p, 'depot', x, z)) { S.cmd(p, { t: 'build', type: 'depot', x, z }); break; } } } } } }
    if (want && pl.gold >= BUILDS[want].cost) { const at = site(want, want === 'tower' ? front : keep, want === 'tower' ? 2 : 5, want === 'tower' ? 9 : 11); if (at) S.cmd(p, { t: 'build', type: want, x: at[0], z: at[1] }); }
    const saving = want && pl.gold < BUILDS[want].cost + 60 && S.t > 20;
    if (!saving || army.length < 4) for (const b of all) {
      if (!b.done || b.queue.length >= 2 || b.type === 'keep' || !b.def.trains) continue;
      const r = A.rng(), type = b.type === 'barracks' ? (r < .55 ? 'sword' : 'archer') : (r < .62 ? 'knight' : 'siege');
      if (pl.gold >= DEFS[p][type].cost) S.cmd(p, { t: 'train', b: b.id, type });
      if (!b.rally) S.cmd(p, { t: 'rally', b: b.id, x: front.x, z: front.z });
    }
    const al = pl.alarm, home = al && S.t - al.t < 4 && Math.hypot(al.x - keep.x, al.z - keep.z) < 26;
    if (home && !A.attacking) { const ids = army.filter(u => !u.ord || u.ord.t !== 'attack').map(u => u.id); if (ids.length) S.cmd(p, { t: 'amove', ids, x: al.x, z: al.z }); return; }
    const size = Math.min(34, A.lv.wave + A.wave * A.lv.grow);
    if (!A.attacking && army.length >= size && S.t > A.lv.first) { A.attacking = true; A.wave++; A.waveAt = S.t; A.fresh = true; }
    if (A.attacking) {
      if (army.length < Math.max(2, size * .25)) { A.attacking = false; const ids = army.map(u => u.id); if (ids.length) S.cmd(p, { t: 'move', ids, x: front.x, z: front.z }); return; }
      let tgt = enemy; if (tgt) { let bd = 1e9; const cxm = army.reduce((a, u) => a + u.x, 0) / army.length, czm = army.reduce((a, u) => a + u.z, 0) / army.length; for (const b of S.builds) if (b.owner === foe && !b.dead) { const d = Math.hypot(b.x - cxm, b.z - czm) + (b.type === 'keep' ? -6 : 0); if (d < bd) { bd = d; tgt = b; } } }
      if (tgt) { const ids = army.filter(u => A.fresh || !u.ord).map(u => u.id); A.fresh = false; if (ids.length) S.cmd(p, { t: 'amove', ids, x: tgt.x, z: tgt.z }); }
    }
  };
  return A;
}
