// EMBER BOWL: the start and the frame
let _last = 0, _acc = 0, _frames = 0, _slow = 0, _fast = 0;
function frame(now) {
  if (!XR.on && now - _last < 10.5) return; const raw = (now - _last) / 1000, rdt = Math.min(.05, Math.max(.001, raw)); _last = now; R.frameDt = rdt;
  gameStep(rdt); R.fade = Math.min(1, R.fade + rdt * 1.6); applyCamera();
  if (XR.on) { XRP.budget(raw); XR.update(rdt); UI.draw(); XR.render(); return; }
  renderFrame(); UI.draw();
  // the small frame it draws is made smaller still when frames run late, as CINDERWATCH does
  if (document.hidden || raw > .25) { _acc = 0; _frames = 0; return; } _acc += raw; _frames++;
  if (_acc >= 2) { const ms = _acc / _frames * 1000; if (ms > 22.5) { _slow++; _fast = 0; } else { _slow = 0; _fast = ms < 18.6 ? _fast + 1 : 0; }
    if (!HASH.noscale) { if (_slow >= 2 && R.quality > .55) { R.quality = Math.max(.55, R.quality - .15); resizeRenderer(); UI.key = ''; _slow = 0; } else if (_fast >= 6 && R.quality < 1) { R.quality = Math.min(1, R.quality + .15); resizeRenderer(); UI.key = ''; _fast = 0; } } _acc = 0; _frames = 0; }
}
function boot() {
  initRenderer(); initMaterials(); resizeRenderer(); initLights(); initFX(); initWeather(); initPlayers(); UI.init(); XR.init(); FX.groundAt = () => 0;
  G.night = clamp(HASH.night | 0, 0, NIGHTS.length - 1); if (HASH.level) G.opt.lvl = clamp(HASH.level | 0, 0, 2); if (HASH.mode) G.opt.mode = HASH.mode; snd = new FB.Sound(); newGame(); buildStadium(); setLook(G.night); initMarks(); initExtras();
  addEventListener('resize', () => { resizeRenderer(); UI.key = ''; }); if (window.visualViewport) window.visualViewport.addEventListener('resize', () => { resizeRenderer(); UI.key = ''; });
  R.canvas.addEventListener('webglcontextlost', e => e.preventDefault()); R.canvas.addEventListener('webglcontextrestored', () => location.reload());
  window.__bowl = { G, R, CAM, UI, XR, LT, FX, PK, STAD, ST, EXTRA, setLook, get sim() { return sim; }, newGame, click: UI.click, press: fieldPress, release: fieldRelease, simulate(s) { for (let i = 0, n = Math.round(s * 60); i < n; i++) { sim.step(1 / 60); gameEvents(); } }, tick(dt) { gameStep(dt); R.fade = 1; applyCamera(); renderFrame(); UI.draw(); } };
  const ld = document.getElementById('load'); if (ld) ld.remove(); _last = performance.now(); R.renderer.setAnimationLoop(frame);
}
try { requestAnimationFrame(() => setTimeout(() => { try { boot(); } catch (e) { const ld = document.getElementById('load'); if (ld) ld.innerHTML = 'Ember Bowl could not start.<br><small>It needs a browser with WebGL 2 turned on.</small>'; throw e; } }, 0)); } catch (e) { throw e; }
