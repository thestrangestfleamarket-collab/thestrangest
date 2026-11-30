// CINDERWAR: the page: the menu, the start of a war, the loop that steps the war and draws it, and window.__war for the check
const WARGAME = { S: null, L: null, ai: [], me: 0, paused: false, acc: 0, speed: 1, auto: false, last: 0 };
function beginWar(seed, land, level) {
  const bio = BIOMES.find(b => b.key === land) || BIOMES[seed % BIOMES.length]; applyBiomePalette(bio);
  const L = WARGAME.L = newLand(seed, bio), S = WARGAME.S = newWar(L);
  WARGAME.ai = [WARGAME.auto ? newAI(S, 0, level) : null, newAI(S, 1, level)];
  startView(S, L, 0); UI.buildMinimap();
  for (const id of ['top', 'mm', 'side', 'keys']) $(id).hidden = false; $('menu').hidden = true; $('load').hidden = true;
  UI.msg(bio.name + ' · ' + SIDES[0].name + ' against ' + SIDES[1].name);
}
function stepWar() {
  const S = WARGAME.S; for (const a of WARGAME.ai) if (a) a.think();
  S.step(); playEvents(S);
  for (const e of S.events) if (e.t === 'over') endWar(e.winner);
  S.events.length = 0;
}
function endWar(winner) {
  const m = $('menu'), S = WARGAME.S, t = Math.floor(S.t), won = winner === WARGAME.me; m.hidden = false;
  m.firstElementChild.innerHTML = '<h1>' + (won ? 'VICTORY' : 'DEFEAT') + '</h1><p>' + (won ? 'The Black keep is rubble.' : 'Your keep has fallen.') + '<br>' + Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0') + ' · ' + S.players[WARGAME.me].mined + ' gold dug · ' + S.players[WARGAME.me].kills + ' slain · ' + S.players[WARGAME.me].lost + ' lost</p><button class="go" id="again">AGAIN</button>';
  $('again').onclick = () => location.reload(); if (AU.ready) AU.play(won ? 'buildDone' : 'beaconOut', 0, 1);
}
let _acc = 0, _frames = 0, _slow = 0, _fast = 0, _hold = 0, _back = 12;
function frame(now) {
  const raw = (now - WARGAME.last) / 1000, dt = Math.min(.05, Math.max(.001, raw)); WARGAME.last = now; R.frameDt = dt;
  const S = WARGAME.S; if (!S) { requestAnimationFrame(frame); return; }
  if (!WARGAME.paused && !S.over) { WARGAME.acc += dt * WARGAME.speed; let n = 0; while (WARGAME.acc >= WAR.TICK && n++ < 6) { stepWar(); WARGAME.acc -= WAR.TICK; } if (n >= 6) WARGAME.acc = 0; }
  drawFrame(dt, S.over || WARGAME.paused ? 1 : WARGAME.acc / WAR.TICK);
  if (!document.hidden && raw < .25) {
    _acc += raw; _frames++;
    if (_acc >= 2) {
      const ms = _acc / _frames * 1000; R.fpsText = (1000 / ms).toFixed(0) + ' fps ' + R.iw + 'x' + R.ih + ' calls ' + R.renderer.info.render.calls + ' tris ' + R.renderer.info.render.triangles;
      if (ms > 22.5) { _slow++; _fast = 0; } else { _slow = 0; _fast = ms < 18.6 ? _fast + 1 : 0; } _hold -= _acc;
      if (!HASH.noscale) {
        if (_slow >= 3 && R.quality <= .55 && !R.lite) { R.lite = 1; _slow = 0; resizeRenderer(); LT.moon.shadow.mapSize.set(1024, 1024); if (LT.moon.shadow.map) { LT.moon.shadow.map.dispose(); LT.moon.shadow.map = null; } }
        if (_slow >= 2 && R.quality > .55) { R.quality = Math.max(.55, R.quality - (R.quality > .7 ? .3 : .15)); resizeRenderer(); _slow = 0; _hold = _back; _back = Math.min(480, _back * 2); }
        else if (_fast >= 3 && R.quality < 1 && _hold <= 0) { R.quality = Math.min(1, R.quality + .15); resizeRenderer(); _fast = 0; }
      }
      _acc = 0; _frames = 0;
    }
  }
  requestAnimationFrame(frame);
}
const _noTorch = [];
function drawFrame(dt, a) {
  const S = WARGAME.S, t = S.t + (a - 1) * WAR.TICK; SH.uTime.value += dt; R.fade = Math.min(1, R.fade + dt * 1.6);
  beginParts(); G.hbars.length = 0; updateFX(dt, SH.uTime.value);
  UI.update(dt); updateCamera(dt); applyCamera();
  drawWar(S, a, dt, t); UI.world(SH.uTime.value);
  updateDebris(dt, FX.groundAt, () => {});
  updateBiomeLook(dt); updateLights(dt, SH.uTime.value, CAM.x, CAM.z); updateTorchLights(dt, _noTorch, CAM.x, CAM.z); collectMistLights();
  WX.mesh.position.set(CAM.x, CAM.y, CAM.z);
  endParts(); endFX(); renderFrame(); UI.draw(dt);
  if (AU.ready) { let fight = 0; for (const u of S.units) if (u.atk >= 0 && u.seen && u.type !== 'worker') fight++; AU.setAmbience(.35, sat(.55 * S.L.bio.wind), fight > 5 ? 1 : 0); AU.update(dt); }
}
function boot() {
  initRenderer(); initMaterials(); resizeRenderer(); initLights(); initFX(); initWeather(); initKits(); initWarKits(); UI.init();
  G.phase = 'play'; R.fade = 0;
  addEventListener('resize', resizeRenderer);
  R.canvas.addEventListener('webglcontextlost', e => e.preventDefault()); R.canvas.addEventListener('webglcontextrestored', () => location.reload());
  document.addEventListener('visibilitychange', () => { AU.setPaused(document.hidden); if (!document.hidden) WARGAME.last = performance.now(); });
  const pick = { land: HASH.land || '', level: HASH.level === undefined ? 1 : +HASH.level }, seed = HASH.seed ? +HASH.seed : 1 + Math.floor(Math.random() * 9000);
  const row = (id, items, key) => { const box = $(id); items.forEach(([v, label]) => { const b = document.createElement('button'); b.textContent = label; b.className = pick[key] === v ? 'on' : ''; b.onclick = () => { pick[key] = v; for (const c of box.children) c.className = ''; b.className = 'on'; }; box.appendChild(b); }); };
  row('mland', [['', 'Any land']].concat(BIOMES.map(b => [b.key, b.name])), 'land'); row('mlevel', AI_LEVELS.map((l, i) => [i, l.name]), 'level');
  const go = () => { $('menu').hidden = true; $('load').hidden = false; $('load').textContent = 'Raising the land'; setTimeout(() => { if (!AU.ready && !HASH.go) AU.unlock(); beginWar(seed, pick.land, pick.level); WARGAME.last = performance.now(); }, 30); };
  $('mgo').onclick = go; WARGAME.auto = !!HASH.auto; WARGAME.speed = +(HASH.speed || 1);
  window.__war = { W: WARGAME, V, UI, CAM, R, FX, LT, DEFS, get S() { return WARGAME.S; }, simulate(sec) { const n = Math.round(sec / WAR.TICK); for (let i = 0; i < n && !WARGAME.S.over; i++) stepWar(); return WARGAME.S.t; }, toGround, toScreen };
  if (HASH.go) go(); else { $('menu').hidden = false; $('load').hidden = true; }
  WARGAME.last = performance.now(); requestAnimationFrame(frame);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
