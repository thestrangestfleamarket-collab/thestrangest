// EMBERFALL: the page's start and its stand-ins for Cinderwatch's tower defense: these functions take the place of Cinderwatch's own of the same names (a later declaration wins), so its loop, phases and camera run unchanged on a land of EMBERFALL's own
function updateUnits(dt) { emAir(dt); emTick(dt); }

// spray and mist where water falls inside the land, sparks and smoke where lava does (the engine sprays the fall off the land's edge itself)
function emAir(dt) {
  const B = G.B, kind = B.bio.spray;
  for (const f of B.falls) {
    const sx = () => f.x + rr(-1, 1) * f.w;
    if (kind === 'water') {
      if (rnd() < dt * 26) fxSmoke(sx(), f.y + rr(.1, .6), f.z + rr(-.2, .5), rr(-.2, .2), rr(.3, 1), rr(.2, .8), rr(1.2, 2.4), rr(.4, .7), 1.2, .9, 1.15, 1.5, .16, { drag: .5 });
      if (rnd() < dt * 22) fxPart(sx(), f.y + .1, f.z + rr(-.1, .3), rr(-.6, .6), rr(1.2, 2.8), rr(.2, 1.2), rr(.4, .8), rr(.04, .065), .3, .42, .62, { grav: 9, drag: .2 });
      if (rnd() < dt * 9) fxSmoke(sx(), lerp(f.y, f.top, rr(.3, .9)), f.z + rr(-.5, -.1), 0, rr(-.4, .2), rr(.1, .4), rr(.8, 1.4), rr(.3, .5), .7, .9, 1.15, 1.5, .1, { drag: .5 });
    } else if (kind === 'lava') {
      if (rnd() < dt * 12) fxPart(sx(), f.y + rr(.05, .4), f.z + rr(-.2, .3), rr(-.5, .5), rr(.6, 2.2), rr(-.2, .9), rr(.6, 1.3), rr(.045, .075), rr(1.8, 3), rr(.6, 1.1), .12, { grav: 2.5, drag: .4, wob: 1 });
      if (rnd() < dt * 5) fxSmoke(sx(), f.y + rr(.2, .6), f.z + rr(0, .4), rr(-.1, .1), rr(.5, 1.3), rr(.1, .4), rr(1.6, 2.8), rr(.4, .7), 1.1, .16, .12, .11, .3, { drag: .5, rise: .2 });
    }
  }
}

function beginBattle() {
  G.phase = 'play'; G.phaseT = 0; G.nextIn = 1e9; G.lives = G.maxLives; G.spawning = false; G.bossWave = false; G.queue = []; G.mons.length = 0;
  emBegin();
  EM.zoom = clamp(Math.min(CAM.base * CAM.aspect * .96 / 23.5, CAM.base * .94 / 15.2), .7, 2.4);
}

// a board comes alive: its fires and lamps, its air; the watchfire is what the engine's beacon light hangs on, small
function activateBoard(B, lit) {
  B.flames = []; B.beaconFlame = null;
  for (const f of B.fires) B.flames.push(addFlame(Object.assign({ x: f.x, y: f.y, z: f.z, size: f.size, embers: .5, glow: .8, on: lit ? 1 : 0 }, f.fx)));
  for (let i = 0; i < LT.emitters.length; i++) LT.emitters[i] = B.lamps[i] || null;
  LT.beaconPos = B.beacon; LT.beaconOn = lit ? 1 : 0; LT.beaconLevel = 1; LT.beaconMul = B.bio.beacon; LT.envSrc = B.env.slice(0, LT.env.length); LT.envK = lit ? 1 : 0; setBiomeLook(B, lit);
  FX.groundAt = B.heightAt; G.padCov = null;
}
function startRise() {
  if (G.B) { clearDebris(); disposeBoard(G.B); }
  const B = G.B = emBuildBoard(EM.level, G.boardSeed);
  R.scene.add(B.group); activateBoard(B, false); setBoardCasting(B, true);
  for (const p of B.pieces) { p.t = 0; p.delay = sat((p.cx + p.cz + 36) / 72) * 1.7 + rnd() * .25 + (p.kind === 'chunk' ? 0 : 2.0 + rnd() * .3); p.mesh.visible = false; }
  sfx('rise', 0, 0, 1.2); UI.banner(B.bio.name, 3.6, false);
}

function updateCamera(dt) {
  const g = EM.grid, away = G.phase !== 'play' || !g;
  CAM.fx = damp(CAM.fx, away ? 0 : g.cx, 2.2, dt); CAM.fz = damp(CAM.fz, away ? 0 : g.cz, 2.2, dt);
  CAM.sx = damp(CAM.sx, CAM.fx, 2, dt); CAM.sz = damp(CAM.sz, CAM.fz, 2, dt);
  if (away) { CAM.man = false; CAM.za = null; }
  if (CAM.za) { const a = CAM.za, z0 = CAM.man ? CAM.mzoom : CAM.zoom, r = a.to / z0; camZoomAt(Math.pow(r, 1 - Math.exp(-dt * (a.rate || 9))), a.px, a.py); if (Math.abs(Math.log(a.to / CAM.mzoom)) < .012 || Math.abs(CAM.mzoom - z0) < 1e-5) CAM.za = null; }
  if (CAM.man) { CAM.x = CAM.sx = CAM.mx; CAM.z = CAM.sz = CAM.mz; CAM.zoom = CAM.mzoom; }
  else { CAM.x = CAM.sx; CAM.z = CAM.sz; const zt = away ? .62 : EM.zoom; CAM.zoom = damp(CAM.zoom, zt, zt < CAM.zoom ? 1.4 : 1, dt); }
  CAM.y = damp(CAM.y, away ? -2.2 : g.cy, 1, dt);
  if (G.B.flames && G.B.flames[0]) G.B.flames[0].on = LT.beaconOn; for (const l of G.B.lamps) l.on = LT.beaconOn;
}

function boot() {
  if (window.matchMedia && matchMedia('(pointer: coarse)').matches && !HASH.noscale) R.quality = .85;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) FX.shakeK = .25;
  initRenderer(); initMaterials(); resizeRenderer(); initLights(); initFX(); initWeather(); initKits(); emInitKits(); UI.init(); XR.init();
  G.boardSeed = HASH.seed ? +HASH.seed : 1; EM.level = clamp(Math.round(+HASH.level || 1) - 1, 0, EM_LEVELS.length - 1);
  if (HASH.seed) EM.rand = makeRng(+HASH.seed * 77 + 5);
  const B = G.B = emBuildBoard(EM.level, G.boardSeed);
  R.scene.add(B.group); activateBoard(B, true);
  applyCamera(); beginBattle();
  CAM.fx = CAM.sx = CAM.x = EM.grid.cx; CAM.fz = CAM.sz = CAM.z = EM.grid.cz; CAM.y = EM.grid.cy; CAM.zoom = EM.zoom;
  window.addEventListener('resize', resizeRenderer);
  window.addEventListener('orientationchange', () => setTimeout(resizeRenderer, 120));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resizeRenderer);
  R.canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  R.canvas.addEventListener('webglcontextrestored', () => location.reload());
  document.addEventListener('visibilitychange', () => { AU.setPaused(document.hidden); UI.dropTouches(); if (!document.hidden) { _last = performance.now(); UI.keepAwake(); } });
  window.addEventListener('blur', () => UI.dropTouches());
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => setTimeout(resizeRenderer, 60));
  window.__ember = {
    G, R, CAM, UI, XR, FX, EM, SK, MON, step, again: emAgain, offer: emOffer, take: emTake, endTurn: emEnd, pick: emClick,
    get state() { return EM.s; }, get grid() { return EM.grid; }, get level() { return EM.level; }, levels: EM_LEVELS, LT,
    board() { const B = G.B; return { id: B.level.id, bio: B.bio.key, pads: B.pads.length, kinds: [...new Set(B.pieces.map(p => p.kind))], pieces: B.pieces.length, fires: B.fires.length, lamps: B.lamps.length, falls: B.falls.length, edgeFall: !!B.fallAt, cave: B.level.cave !== undefined }; },
    ents() { return [...EM.ents.values()].map(n => ({ id: n.id, type: n.type, owner: n.owner, c: n.c, r: n.r, x: n.e.x, y: n.e.y, z: n.e.z, hp: n.hp, scale: n.e.scale, top: n.look.mon ? n.e.def.top * n.e.scale / n.e.def.scale : SPEC.foot.top * n.e.scale, walking: n.path.length > 0 })); },
    tile(c, r) { const g = EM.grid, p = emPos(g, c, r), q = UI.proj(p.x, g.y[r * GC + c] + .05, p.z), d = R.dpr || 1; return { x: q.x / d, y: q.y / d }; },
    ground(x, z) { return G.B.floorAt(x, z); },
    click(c, r) { const p = this.tile(c, r), d = R.dpr || 1; UI.tap(p.x * d, p.y * d); },
    simulate(sec, dt = 1 / 30) { for (let t = 0; t < sec; t += dt) step(dt); R.fade = 1; applyCamera(); },
    tick(dt, render) { R.frameDt = dt; step(dt); R.fade = 1; applyCamera(); if (render) renderFrame(); UI.draw(); },
  };
  if (HASH.ff) { const n = Math.round(+HASH.ff * 30); for (let i = 0; i < n; i++) step(1 / 30); R.fade = 1; }
  const ld = document.getElementById('load'); if (ld) ld.remove();
  if (HASH.manual) return;
  _last = performance.now();
  R.renderer.setAnimationLoop(frame);
}
function start() {
  if (!EMB_ready) { EMB_wait = true; return; }
  try { boot(); }
  catch (e) { const ld = document.getElementById('load'); if (ld) ld.innerHTML = 'Emberfall could not start.<br><small>It needs a browser with WebGL 2 turned on.</small>'; throw e; }
}
EMB_ready = true; if (EMB_wait) start();
