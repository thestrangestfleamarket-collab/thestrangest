// CINDERWAR: the whole war with no screen and no network, thirty steps a second. Everything a player or the computer does goes through cmd(S, player, {...}); what happened comes out in S.events for the page to show and sound
function newWar(L, opt = {}) {
  const N = WAR.N, H = WAR.HALF;
  const S = {
    L, t: 0, tick: 0, units: [], builds: [], byId: new Map(), nextId: 1, events: [], shots: [], occ: new Int32Array(N * N), pass: L.pass, navVer: 1, fields: new Map(), over: null,
    mines: L.mines.map(m => ({ id: m.id, x: m.x, y: m.y, z: m.z, gold: m.gold, max: m.max })), hash: new Map(), groupSeq: 1,
    players: [0, 1].map(i => ({ i, gold: opt.gold === undefined ? 320 : opt.gold, mined: 0, kills: 0, lost: 0, alarm: null, rate: 1 })),
  };
  const cellOf = (x, z) => clamp(Math.floor(z + H), 0, N - 1) * N + clamp(Math.floor(x + H), 0, N - 1);
  const cx = c => -H + (c % N) + .5, cz = c => -H + Math.floor(c / N) + .5;
  const blocked = c => S.pass[c] !== 0 || S.occ[c] !== 0;
  const blockedAt = (x, z) => x <= -H || z <= -H || x >= H || z >= H || blocked(cellOf(x, z));
  S.cellOf = cellOf; S.blockedAt = blockedAt;
  const ev = (t, o) => { o.t = t; S.events.push(o); };

  const HP = new Int32Array(N * N + 8), HK = new Float32Array(N * N + 8);
  function flood(seeds) {
    const d = new Float32Array(N * N).fill(Infinity); let n = 0;
    const push = (c, k) => { let i = n++; while (i > 0) { const p = (i - 1) >> 1; if (HK[p] <= k) break; HP[i] = HP[p]; HK[i] = HK[p]; i = p; } HP[i] = c; HK[i] = k; };
    const pop = () => { const top = HP[0]; n--; if (n > 0) { const c = HP[n], k = HK[n]; let i = 0; for (;;) { let a = i * 2 + 1; if (a >= n) break; if (a + 1 < n && HK[a + 1] < HK[a]) a++; if (HK[a] >= k) break; HP[i] = HP[a]; HK[i] = HK[a]; i = a; } HP[i] = c; HK[i] = k; } return top; };
    for (const c of seeds) if (d[c] !== 0) { d[c] = 0; push(c, 0); }
    while (n > 0) {
      const k0 = HK[0], c = pop(); if (k0 > d[c]) continue;
      const ci = c % N, cj = (c - ci) / N;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue;
        const o = j * N + i; if (blocked(o)) continue;
        if (di && dj && (blocked(cj * N + i) || blocked(j * N + ci))) continue;
        const nd = k0 + (di && dj ? 1.4142 : 1); if (nd < d[o] && n < N * N) { d[o] = nd; push(o, nd); }
      }
    }
    return d;
  }
  function nearestOpen(x, z, max = 12) {
    const c0 = cellOf(x, z); if (!blocked(c0)) return c0; const ci = c0 % N, cj = (c0 - ci) / N; let best = -1, bd = 1e9;
    for (let r = 1; r <= max && best < 0; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const i = ci + di, j = cj + dj; if (i < 1 || j < 1 || i >= N - 1 || j >= N - 1) continue;
      const o = j * N + i; if (blocked(o)) continue; const q = (cx(o) - x) ** 2 + (cz(o) - z) ** 2; if (q < bd) { bd = q; best = o; }
    }
    return best;
  }
  const ringOf = (i0, j0, w) => { const out = []; for (let j = j0 - 1; j <= j0 + w; j++) for (let i = i0 - 1; i <= i0 + w; i++) { if (i >= i0 && i < i0 + w && j >= j0 && j < j0 + w) continue; if (i < 0 || j < 0 || i >= N || j >= N) continue; const o = j * N + i; if (!blocked(o)) out.push(o); } return out; };
  function field(key, seeds) {
    let f = S.fields.get(key);
    if (!f || f.ver !== S.navVer) {
      if (S.fields.size > 48) { let ok = null, ot = 1e18; for (const [k, v] of S.fields) if (v.used < ot) { ot = v.used; ok = k; } S.fields.delete(ok); }
      f = { ver: S.navVer, d: flood(seeds()), used: S.tick }; S.fields.set(key, f);
    }
    f.used = S.tick; return f.d;
  }
  const fieldTo = (x, z) => { const c = nearestOpen(x, z); return c < 0 ? null : field('c' + c, () => [c]); };
  const fieldB = b => field('b' + b.id, () => ringOf(b.i0, b.j0, b.size));
  const fieldM = m => field('m' + m.id, () => ringOf(Math.floor(m.x + H) - 1, Math.floor(m.z + H) - 1, 3));
  S.fieldTo = fieldTo;

  const edgeDist = (e, x, z) => e.u ? Math.max(0, Math.hypot(e.x - x, e.z - z) - e.rad) : Math.hypot(Math.max(0, Math.abs(e.x - x) - e.size / 2), Math.max(0, Math.abs(e.z - z) - e.size / 2));
  function addUnit(owner, type, x, z) {
    const def = DEFS[owner][type], u = { id: S.nextId++, u: true, type, def, owner, x, z, px: x, pz: z, yaw: owner ? .8 : -2.3, hp: def.hp, maxHp: def.hp, rad: def.rad, ord: null, cd: 0, atk: -1, hitAt: -1, hitTgt: 0, scan: S.nextId % 8, carry: 0, stuck: 0, best: 1e9, mv: 0, ph: 0, flash: 0, dead: false, born: S.t };
    S.units.push(u); S.byId.set(u.id, u); return u;
  }
  function footprint(type, x, z) { const size = BUILDS[type].size, i0 = Math.round(x + H - size / 2), j0 = Math.round(z + H - size / 2); return { size, i0, j0, x: -H + i0 + size / 2, z: -H + j0 + size / 2 }; }
  function addBuild(owner, type, x, z, done) {
    const def = DEFS[owner][type], f = footprint(type, x, z);
    const b = { id: S.nextId++, u: false, type, def, owner, x: f.x, z: f.z, y: 0, size: f.size, i0: f.i0, j0: f.j0, rad: f.size / 2, hp: done ? def.hp : def.hp * .1, maxHp: def.hp, built: done ? 1 : 0, done: !!done, queue: [], rally: null, cd: 0, scan: 0, flash: 0, dead: false, born: S.t };
    let lo = 1e9, hi = -1e9; for (let j = 0; j <= f.size; j++) for (let i = 0; i <= f.size; i++) { const h = L.heightAt(-H + f.i0 + i, -H + f.j0 + j); lo = Math.min(lo, h); hi = Math.max(hi, h); } b.y = hi; b.lo = lo;
    for (let j = 0; j < f.size; j++) for (let i = 0; i < f.size; i++) S.occ[(f.j0 + j) * N + f.i0 + i] = b.id;
    S.navVer++; S.builds.push(b); S.byId.set(b.id, b); return b;
  }
  function canPlace(owner, type, x, z) {
    const def = DEFS[owner][type], f = footprint(type, x, z), p = S.players[owner];
    if (def.needs && !S.builds.some(b => b.owner === owner && b.done && b.type === def.needs)) return 'Needs a ' + DEFS[owner][def.needs].name;
    if (p.gold < def.cost) return 'Not enough gold';
    let lo = 1e9, hi = -1e9;
    for (let j = 0; j < f.size; j++) for (let i = 0; i < f.size; i++) { const ci = f.i0 + i, cj = f.j0 + j; if (ci < 1 || cj < 1 || ci >= N - 1 || cj >= N - 1) return 'Off the map'; const o = cj * N + ci; if (S.pass[o] || S.occ[o] || L.kind[o] === K_FORD) return 'Ground is blocked'; }
    for (let j = 0; j <= f.size; j++) for (let i = 0; i <= f.size; i++) { const h = L.heightAt(-H + f.i0 + i, -H + f.j0 + j); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    if (hi - lo > 1.3) return 'Too steep';
    if (!S.builds.some(b => b.owner === owner && b.done && edgeDist(b, f.x, f.z) < WAR.NEAR)) return 'Too far from your buildings';
    for (const m of S.mines) if (Math.hypot(m.x - f.x, m.z - f.z) < f.size / 2 + 2.6) return 'Too close to a mine';
    return '';
  }
  S.canPlace = canPlace; S.footprint = footprint; S.edgeDist = edgeDist;
  S.count = (owner, type) => { let n = 0; for (const u of S.units) if (u.owner === owner && !u.dead && (!type || u.type === type)) n++; return n; };
  S.queued = owner => { let n = 0; for (const b of S.builds) if (b.owner === owner) n += b.queue.length; return n; };
  S.has = (owner, type) => S.builds.some(b => b.owner === owner && b.done && b.type === type);
  S.nearMine = (x, z, max = 1e9) => { let best = null, bd = max; for (const m of S.mines) { if (m.gold <= 0) continue; const d = Math.hypot(m.x - x, m.z - z); if (d < bd) { bd = d; best = m; } } return best; };
  S.nearDrop = (owner, x, z) => { let best = null, bd = 1e9; for (const b of S.builds) { if (b.owner !== owner || !b.done || !b.def.drop) continue; const d = edgeDist(b, x, z); if (d < bd) { bd = d; best = b; } } return best; };

  function spots(n) { const out = [[0, 0]]; for (let k = 1; k < n; k++) { const r = .8 * Math.sqrt(k), a = k * 2.39996; out.push([Math.cos(a) * r, Math.sin(a) * r]); } return out; }
  function own(p, ids) { const out = []; for (const id of ids || []) { const u = S.byId.get(id); if (u && u.u && !u.dead && u.owner === p) out.push(u); } return out; }
  function setOrd(u, o) { u.ord = o; u.stuck = 0; u.best = 1e9; }
  function cmd(p, c) {
    if (S.over) return false;
    const pl = S.players[p];
    if (c.t === 'move' || c.t === 'amove') {
      const us = own(p, c.ids); if (!us.length) return false; const sp = spots(us.length), g = S.groupSeq++;
      us.sort((a, b) => (a.x - c.x) ** 2 + (a.z - c.z) ** 2 - (b.x - c.x) ** 2 - (b.z - c.z) ** 2);
      us.forEach((u, i) => { let gx = c.x + sp[i][0], gz = c.z + sp[i][1]; if (blockedAt(gx, gz)) { const o = nearestOpen(gx, gz, 6); if (o >= 0) { gx = cx(o); gz = cz(o); } } setOrd(u, { t: c.t, x: c.x, z: c.z, gx, gz, g }); });
      return true;
    }
    if (c.t === 'attack') { const us = own(p, c.ids), e = S.byId.get(c.id); if (!e || e.dead || e.owner === p) return false; for (const u of us) setOrd(u, { t: 'attack', id: e.id }); return us.length > 0; }
    if (c.t === 'harvest') { const us = own(p, c.ids).filter(u => u.type === 'worker'), m = S.mines[c.mine]; if (!m) return false; for (const u of us) setOrd(u, { t: 'harvest', mine: m.id, st: u.carry >= u.def.carry ? 'back' : 'go', k: 0 }); return us.length > 0; }
    if (c.t === 'drop') { const us = own(p, c.ids).filter(u => u.type === 'worker'); for (const u of us) { const m = S.nearMine(u.x, u.z); setOrd(u, { t: 'harvest', mine: m ? m.id : -1, st: u.carry ? 'back' : 'go', k: 0 }); } return us.length > 0; }
    if (c.t === 'stop') { for (const u of own(p, c.ids)) setOrd(u, null); return true; }
    if (c.t === 'train') {
      const b = S.byId.get(c.b), def = DEFS[p][c.type]; if (!b || b.u || b.dead || b.owner !== p || !b.done || !def || !b.def.trains || !b.def.trains.includes(c.type)) return false;
      if (pl.gold < def.cost) return 'Not enough gold'; if (b.queue.length >= 6) return 'Queue is full'; if (S.count(p) + S.queued(p) >= WAR.CAP) return 'Army is at its limit';
      pl.gold -= def.cost; b.queue.push({ type: c.type, t: 0 }); return true;
    }
    if (c.t === 'cancel') { const b = S.byId.get(c.b); if (!b || b.u || b.owner !== p || !b.queue.length) return false; const q = b.queue.pop(); pl.gold += DEFS[p][q.type].cost; return true; }
    if (c.t === 'rally') { const b = S.byId.get(c.b); if (!b || b.u || b.owner !== p) return false; b.rally = { x: c.x, z: c.z, mine: c.mine === undefined ? -1 : c.mine }; return true; }
    if (c.t === 'build') { if (!BUILD_KEYS.includes(c.type)) return false; const why = canPlace(p, c.type, c.x, c.z); if (why) return why; pl.gold -= DEFS[p][c.type].cost; const b = addBuild(p, c.type, c.x, c.z, false); ev('place', { e: b }); return true; }
    return false;
  }
  S.cmd = cmd;

  function hurt(e, dmg, by) {
    if (e.dead) return;
    e.hp -= dmg; e.flash = 1; e.hitT = S.t; const pl = S.players[e.owner];
    if (!pl.alarm || S.t - pl.alarm.t > 1 || !e.u) pl.alarm = { x: e.x, z: e.z, t: S.t, b: !e.u };
    if (e.u && by && !by.dead && e.type !== 'worker' && (!e.ord || (e.ord.t === 'amove' && !e.ord.tgt))) { if (e.ord) e.ord.tgt = by.id; else setOrd(e, { t: 'attack', id: by.id, auto: true, hx: e.x, hz: e.z }); }
    if (e.hp <= 0) {
      e.dead = true; S.players[e.owner].lost++; if (by) S.players[by.owner].kills++;
      if (e.u) ev('die', { e, by });
      else { for (let j = 0; j < e.size; j++) for (let i = 0; i < e.size; i++) S.occ[(e.j0 + j) * N + e.i0 + i] = 0; S.navVer++; ev('raze', { e }); if (e.type === 'keep') { S.over = { winner: 1 - e.owner, t: S.t }; ev('over', { winner: 1 - e.owner }); } }
    }
  }
  function findFoe(e, range, wantBuild) {
    let best = null, bs = 1e9; const x = e.x, z = e.z, r = range + 1, i0 = Math.floor((x - r) / 4), i1 = Math.floor((x + r) / 4), j0 = Math.floor((z - r) / 4), j1 = Math.floor((z + r) / 4);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const list = S.hash.get(j * 64 + i); if (!list) continue; for (const o of list) { if (o.owner === e.owner || o.dead) continue; const d = Math.hypot(o.x - x, o.z - z) - o.rad; if (d > range) continue; const s = d + (wantBuild > 0 ? 3 : 0) + (o.type === 'worker' ? 1.5 : 0); if (s < bs) { bs = s; best = o; } } }
    if (wantBuild >= 0) for (const b of S.builds) { if (b.owner === e.owner || b.dead) continue; const d = edgeDist(b, x, z); if (d > range) continue; const s = d + (wantBuild > 0 ? -3 : 3); if (s < bs) { bs = s; best = b; } }
    return best;
  }
  function los(ax, az, bx, bz) { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / .45); for (let k = 1; k < n; k++) { const t = k / n; if (S.pass[cellOf(ax + (bx - ax) * t, az + (bz - az) * t)] || S.occ[cellOf(ax + (bx - ax) * t, az + (bz - az) * t)]) return false; } return true; }
  const DT = WAR.TICK;
  function walk(u, tx, tz, f, direct) {
    let dx = tx - u.x, dz = tz - u.z; const d = Math.hypot(dx, dz); if (d < 1e-4) return 0;
    const c = cellOf(u.x, u.z);
    if (blocked(c)) { const o = nearestOpen(u.x, u.z); if (o >= 0) { dx = cx(o) - u.x; dz = cz(o) - u.z; const l = Math.hypot(dx, dz) || 1; u.x += dx / l * u.def.spd * DT; u.z += dz / l * u.def.spd * DT; u.yaw = Math.atan2(dx, dz); } return d; }
    if (!(direct || d < 1.3 || (d < 9 && los(u.x, u.z, tx, tz))) && f) {
      const ci = c % N, cj = (c - ci) / N; let bc = -1, bd = f[c];
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue; const o = j * N + i; if (blocked(o) || (di && dj && (blocked(cj * N + i) || blocked(j * N + ci)))) continue; if (f[o] < bd) { bd = f[o]; bc = o; } }
      if (bc >= 0) { dx = cx(bc) - u.x; dz = cz(bc) - u.z; } else if (f[c] === Infinity) { const o = nearestOpen(tx, tz); if (o < 0) return d; }
    }
    const l = Math.hypot(dx, dz) || 1, sp = Math.min(u.def.spd * DT, d), nx = u.x + dx / l * sp, nz = u.z + dz / l * sp;
    if (!blockedAt(nx, nz)) { u.x = nx; u.z = nz; } else if (!blockedAt(nx, u.z)) u.x = nx; else if (!blockedAt(u.x, nz)) u.z = nz;
    u.yaw = angDamp(u.yaw, Math.atan2(dx, dz), 12, DT); u.moving = true; return d;
  }
  function strike(u, e) {
    const d = u.def, reach = d.range > 0 ? d.range : .4 + u.rad, ed = edgeDist(e, u.x, u.z);
    if (ed > reach) return false;
    u.yaw = angDamp(u.yaw, Math.atan2(e.x - u.x, e.z - u.z), 14, DT);
    if (u.cd <= 0 && u.hitAt < 0) { u.cd = d.rate; u.atk = 0; u.hitAt = S.t + (d.range > 0 ? .3 : .24); u.hitTgt = e.id; }
    return true;
  }
  function land(u) {
    const d = u.def, e = S.byId.get(u.hitTgt); u.hitAt = -1; if (!e || e.dead) return;
    if (d.proj) { S.shots.push({ kind: d.proj, x0: u.x, z0: u.z, y0: (u.u ? 1.1 : u.def.size * .9 + 1.2), tx: e.x, tz: e.z, tgt: e.id, t: 0, dur: Math.max(.18, Math.hypot(e.x - u.x, e.z - u.z) / (d.proj === 'shell' ? 9 : 17)), dmg: d.dmg, bld: d.bld || 1, splash: d.splash || 0, by: u.id, owner: u.owner }); ev('shoot', { e: u, kind: d.proj }); }
    else { hurt(e, d.dmg * (e.u ? 1 : (d.bld || 1)), u); ev('hit', { e: u, on: e }); }
  }
  function fight(u, e, hold) {
    if (strike(u, e)) return true;
    if (hold) return false;
    const f = e.u ? (Math.hypot(e.x - u.x, e.z - u.z) > 7 ? fieldTo(e.x, e.z) : null) : fieldB(e);
    walk(u, e.x, e.z, f, e.u && Math.hypot(e.x - u.x, e.z - u.z) < 2.5); return false;
  }
  function stepUnit(u) {
    u.px = u.x; u.pz = u.z; u.moving = false; u.cd -= DT; if (u.flash > 0) u.flash = Math.max(0, u.flash - DT * 5);
    if (u.atk >= 0) { u.atk += DT / (u.def.range > 0 ? .7 : .62); if (u.atk >= 1) u.atk = -1; }
    if (u.hitAt >= 0 && S.t >= u.hitAt) land(u);
    const o = u.ord, d = u.def, soldier = u.type !== 'worker';
    if (soldier && (!o || o.t === 'amove') && (S.tick + u.scan) % 8 === 0) {
      const e = findFoe(u, Math.max(d.range + 1.5, 7), d.bld > 1 ? 1 : 0);
      if (e) { if (o) o.tgt = e.id; else setOrd(u, { t: 'attack', id: e.id, auto: true, hx: u.x, hz: u.z }); }
    }
    if (!u.ord) return;
    const q = u.ord;
    if (q.t === 'move' || q.t === 'amove') {
      if (q.t === 'amove' && q.tgt) { const e = S.byId.get(q.tgt); if (e && !e.dead && edgeDist(e, u.x, u.z) < 13) { fight(u, e); return; } q.tgt = 0; }
      const dist = walk(u, q.gx, q.gz, fieldTo(q.x, q.z));
      if (dist < u.best - .02) { u.best = dist; u.stuck = 0; } else u.stuck += DT;
      if (dist < .3 || (u.stuck > 1.2 && dist < 4.5) || u.stuck > 7) setOrd(u, null);
    } else if (q.t === 'attack') {
      const e = S.byId.get(q.id);
      if (!e || e.dead || (q.auto && Math.hypot(e.x - q.hx, e.z - q.hz) > 14)) { if (q.auto && Math.hypot(u.x - q.hx, u.z - q.hz) > 2) setOrd(u, { t: 'move', x: q.hx, z: q.hz, gx: q.hx, gz: q.hz, g: 0 }); else setOrd(u, null); return; }
      fight(u, e);
    } else if (q.t === 'harvest') {
      let m = S.mines[q.mine];
      if (q.st === 'go') {
        if (!m || m.gold <= 0) { m = S.nearMine(u.x, u.z, 45); if (!m) { setOrd(u, null); return; } q.mine = m.id; }
        if (Math.hypot(m.x - u.x, m.z - u.z) < 2.25) { q.st = 'dig'; q.k = d.mineT; } else walk(u, m.x, m.z, fieldM(m));
      } else if (q.st === 'dig') {
        if (!m || m.gold <= 0) { q.st = 'go'; return; }
        u.yaw = angDamp(u.yaw, Math.atan2(m.x - u.x, m.z - u.z), 10, DT); if (u.atk < 0) { u.atk = 0; ev('dig', { e: u, m }); }
        q.k -= DT; if (q.k <= 0) { const take = Math.min(d.carry, m.gold); m.gold -= take; u.carry = take; q.st = 'back'; q.drop = 0; if (m.gold <= 0) ev('spent', { m }); }
      } else {
        let b = S.byId.get(q.drop); if (!b || b.dead || !b.done) { b = S.nearDrop(u.owner, u.x, u.z); if (!b) { setOrd(u, null); return; } q.drop = b.id; }
        if (edgeDist(b, u.x, u.z) < .95) { const p = S.players[u.owner], g = Math.round(u.carry * p.rate); p.gold += g; p.mined += g; u.carry = 0; q.st = 'go'; ev('gold', { e: u, n: g }); } else walk(u, b.x, b.z, fieldB(b));
      }
    }
  }
  function spawnAt(b, type) {
    const ring = ringOf(b.i0, b.j0, b.size); if (!ring.length) return null;
    const r = b.rally || { x: 0, z: 0 }; let best = ring[0], bd = 1e9; for (const c of ring) { const q = (cx(c) - r.x) ** 2 + (cz(c) - r.z) ** 2 + S.rnd() * 3; if (q < bd) { bd = q; best = c; } }
    const u = addUnit(b.owner, type, cx(best), cz(best)); ev('born', { e: u, b });
    if (b.rally && b.rally.mine >= 0 && type === 'worker') setOrd(u, { t: 'harvest', mine: b.rally.mine, st: 'go', k: 0 });
    else if (b.rally) cmd(b.owner, { t: 'move', ids: [u.id], x: b.rally.x, z: b.rally.z });
    else if (type === 'worker') { const m = S.nearMine(u.x, u.z); if (m) setOrd(u, { t: 'harvest', mine: m.id, st: 'go', k: 0 }); }
    return u;
  }
  function stepBuild(b) {
    if (b.flash > 0) b.flash = Math.max(0, b.flash - DT * 5);
    if (!b.done) { const k = DT / b.def.time; b.built += k; b.hp = Math.min(b.maxHp, b.hp + b.maxHp * .9 * k); if (b.built >= 1) { b.built = 1; b.done = true; S.navVer++; ev('built', { e: b }); } return; }
    if (b.queue.length) { const q = b.queue[0]; q.t += DT; if (q.t >= DEFS[b.owner][q.type].time) { if (spawnAt(b, q.type)) b.queue.shift(); else q.t = DEFS[b.owner][q.type].time; } }
    if (b.def.dmg) {
      b.cd -= DT; if (b.hitAt >= 0 && S.t >= b.hitAt) land(b);
      if (b.cd <= 0 && (S.tick + b.id) % 6 === 0) { const e = findFoe(b, b.def.range, -1); if (e) { b.cd = b.def.rate; b.hitAt = S.t + .12; b.hitTgt = e.id; } }
    }
  }
  function step() {
    S.t += DT; S.tick++;
    S.hash.clear(); for (const u of S.units) { const k = Math.floor(u.z / 4) * 64 + Math.floor(u.x / 4); let l = S.hash.get(k); if (!l) S.hash.set(k, l = []); l.push(u); }
    for (const b of S.builds) if (!b.dead) stepBuild(b);
    for (const u of S.units) if (!u.dead) stepUnit(u);
    for (const u of S.units) {
      if (u.dead) continue; const i0 = Math.floor((u.x - 1.2) / 4), i1 = Math.floor((u.x + 1.2) / 4), j0 = Math.floor((u.z - 1.2) / 4), j1 = Math.floor((u.z + 1.2) / 4);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const list = S.hash.get(j * 64 + i); if (!list) continue; for (const o of list) {
        if (o.id <= u.id || o.dead) continue; if (u.type === 'worker' && o.type === 'worker' && u.owner === o.owner) continue;
        let dx = o.x - u.x, dz = o.z - u.z; const d = Math.hypot(dx, dz), need = (u.rad + o.rad) * .92; if (d >= need) continue;
        if (d < 1e-3) { dx = S.rnd() - .5; dz = S.rnd() - .5; } const l = Math.hypot(dx, dz) || 1, push = (need - d) * .5, wu = u.moving === o.moving ? .5 : u.moving ? .7 : .3;
        const ux = u.x - dx / l * push * wu * 2, uz = u.z - dz / l * push * wu * 2, ox = o.x + dx / l * push * (1 - wu) * 2, oz = o.z + dz / l * push * (1 - wu) * 2;
        if (!blockedAt(ux, uz)) { u.x = ux; u.z = uz; } if (!blockedAt(ox, oz)) { o.x = ox; o.z = oz; }
      } }
      u.mv = damp(u.mv, u.moving ? 1 : 0, 10, DT); if (u.moving) u.ph += DT * u.def.spd * 3.1;
    }
    for (let i = S.shots.length - 1; i >= 0; i--) {
      const s = S.shots[i], e = S.byId.get(s.tgt); if (e && !e.dead) { s.tx = e.x; s.tz = e.z; }
      s.t += DT / s.dur; if (s.t < 1) continue;
      const by = S.byId.get(s.by) || { owner: s.owner, dead: true };
      if (s.splash) { for (const o of S.units) if (!o.dead && o.owner !== s.owner) { const d = Math.hypot(o.x - s.tx, o.z - s.tz); if (d < s.splash + o.rad) hurt(o, s.dmg * (1 - .5 * d / (s.splash + o.rad)), by); } for (const b of S.builds) if (!b.dead && b.owner !== s.owner && edgeDist(b, s.tx, s.tz) < s.splash) hurt(b, s.dmg * s.bld, by); ev('boom', { x: s.tx, z: s.tz }); }
      else { if (e && !e.dead) hurt(e, s.dmg * (e.u ? 1 : s.bld * .6), by); ev('thud', { x: s.tx, z: s.tz, on: e }); }
      swapRemove(S.shots, i);
    }
    for (let i = S.units.length - 1; i >= 0; i--) if (S.units[i].dead) { S.byId.delete(S.units[i].id); S.units.splice(i, 1); }
    for (let i = S.builds.length - 1; i >= 0; i--) if (S.builds[i].dead) { S.byId.delete(S.builds[i].id); S.builds.splice(i, 1); }
  }
  S.step = step; S.rnd = makeRng(L.seed * 97 + 3);
  for (let p = 0; p < 2; p++) {
    const b = L.bases[p], k = addBuild(p, 'keep', b.x, b.z, true), sg = p ? 1 : -1;
    for (let i = 0; i < 5; i++) { const c = nearestOpen(b.x + sg * (3.5 + (i % 2)), b.z + sg * 1.2 * (i - 2) - sg * 3.5); const u = addUnit(p, 'worker', cx(c), cz(c)), m = S.nearMine(u.x, u.z); if (m) u.ord = { t: 'harvest', mine: m.id, st: 'go', k: 0 }; }
    k.rally = null;
  }
  return S;
}
