// CINDERSTRIDE in a headset (after Cinderwatch's 85-xr.js): the land round your mech is a round table in the room (passthrough) or in the dark (VR),
// your mech always at its middle and the land sliding under it. Left stick walks, the right hand points where the guns aim, triggers fire,
// A is the jets, a grip carries the table, the right stick turns and sizes it. The instruments are a board behind the table.
const XR = (() => {
  const X = {
    on: false, ar: false, session: null, rig: null, cam: null, placed: false, scale: 1 / 52, yaw: 0, pos: new THREE.Vector3(0, .8, -.8), clipR: 65, clipM: 1.25,
    ray: { has: false, o: new THREE.Vector3(), d: new THREE.Vector3() }, ctrl: [], panel: null, tex: null, can: { vr: false, ar: false }, W: 1600, H: 900, PW: 1.2, PH: .675,
    move: new THREE.Vector2(), fire1: false, fire2: false, alpha: false, jump: false,
  };
  const _m = new THREE.Matrix4(), _t = new THREE.Matrix4(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _f = new THREE.Vector3(), _head = new THREE.Vector3(), _c = new THREE.Color();
  function placeRig() {
    const k = 1 / X.scale, F = G.focus;
    _m.makeTranslation(F.x, F.y, F.z).multiply(_t.makeRotationY(X.yaw)).scale(_v.set(k, k, k)).multiply(_t.makeTranslation(-X.pos.x, -X.pos.y, -X.pos.z));
    X.rig.matrix.copy(_m); X.rig.updateMatrixWorld(true);
  }
  // the land shown is a disc of one size in the room, so making things smaller brings more of the land in; it never shows less than 30 units round you
  X.size = f => { X.scale = clamp(X.scale * f, 1 / 64, 1 / 8); X.clipR = clamp(X.clipM / X.scale, 30, 80); };
  function init() {
    THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',
      'vec3 CustomToneMapping( vec3 color ) { color = max(color * toneMappingExposure, 0.0); return clamp((color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14), 0.0, 1.0); }');
    const rig = X.rig = new THREE.Group(); rig.matrixAutoUpdate = false; R.scene.add(rig);
    X.cam = new THREE.PerspectiveCamera(60, 1, .02, 500); rig.add(X.cam);
    const tex = X.tex = new THREE.CanvasTexture(document.getElementById('hud')); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
    X.panel = new THREE.Mesh(new THREE.PlaneGeometry(X.PW, X.PH), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    X.panel.renderOrder = 9; X.panel.visible = false; X.panel.frustumCulled = false; rig.add(X.panel);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0, 0, -1]), 3));
    for (let i = 0; i < 2; i++) {
      const g = R.renderer.xr.getController(i), line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xffc46a, transparent: true, opacity: .7, toneMapped: false }));
      line.frustumCulled = false; g.add(line); rig.add(g);
      const c = { g, line, src: null, hand: '', squeeze: false, sel: false, last: new THREE.Vector3(), prev: [] }; X.ctrl.push(c);
      g.addEventListener('connected', e => { c.src = e.data; c.hand = e.data && e.data.handedness || ''; });
      g.addEventListener('disconnected', () => { c.src = null; c.squeeze = c.sel = false; });
      g.addEventListener('selectstart', () => { c.sel = true; }); g.addEventListener('selectend', () => { c.sel = false; });
      g.addEventListener('squeezestart', () => { c.squeeze = true; c.last.copy(g.position); }); g.addEventListener('squeezeend', () => { c.squeeze = false; });
    }
    const box = document.getElementById('xr'), nx = navigator.xr;
    if (!box || !nx || !nx.isSessionSupported) return;
    for (const [mode, key, id] of [['immersive-ar', 'ar', 'xrar'], ['immersive-vr', 'vr', 'xrvr']]) {
      const b = document.getElementById(id);
      for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown']) b.addEventListener(ev, e => e.stopPropagation());
      b.addEventListener('click', () => enter(mode));
      nx.isSessionSupported(mode).then(ok => { X.can[key] = ok; if (ok) { b.hidden = false; box.hidden = !G.started; } }, () => {});
    }
  }
  function enter(mode) {
    if (X.session || !G.started) return;
    if (!AU.ready) AU.unlock();
    navigator.xr.requestSession(mode, { optionalFeatures: ['local-floor'] }).then(s => {
      const r = R.renderer; X.session = s; X.ar = mode === 'immersive-ar'; X.placed = false; X.tries = 0;
      r.xr.setReferenceSpaceType('local-floor'); r.xr.setFramebufferScaleFactor(+(HASH.xrs || 1)); r.xr.setFoveation(1); s.addEventListener('end', leave);
      return r.xr.setSession(s).then(() => {
        X.on = true; R.dw = X.W; R.dh = X.H; R.dpr = 2; R.cssW = X.W / 2; R.cssH = X.H / 2; R.safe = [0, 0, 0, 0];
        const hud = document.getElementById('hud'); hud.width = X.W; hud.height = X.H; hud.style.visibility = 'hidden'; document.getElementById('xr').hidden = true;
        r.toneMapping = THREE.CustomToneMapping; r.getClearColor(_c); r.setClearColor(_c, X.ar ? 0 : 1); SH.uXR.value.x = 1; X.panel.visible = true; HUD.hint = 20;
        if (LT.moon.shadow.mapSize.x > 1024) { LT.moon.shadow.mapSize.set(1024, 1024); if (LT.moon.shadow.map) { LT.moon.shadow.map.dispose(); LT.moon.shadow.map = null; } }
      });
    }).catch(e => { console.warn('headset session', e); if (X.session) { try { X.session.end(); } catch (_) {} } X.session = null; });
  }
  function leave() {
    const r = R.renderer; X.on = false; X.ar = false; X.session = null; X.ray.has = false; SH.uXR.value.x = 0; X.panel.visible = false; X.move.set(0, 0); X.fire1 = X.fire2 = X.jump = false;
    r.toneMapping = THREE.NoToneMapping; r.getClearColor(_c); r.setClearColor(_c, 1); document.getElementById('hud').style.visibility = ''; document.getElementById('xr').hidden = false; setTimeout(resizeRenderer, 0);
  }
  X.enter = enter; X.leave = () => { if (X.session) X.session.end(); };
  function update(dt) {
    const hc = R.renderer.xr.getCamera(); _head.copy(hc.position); _f.set(0, 0, -1).applyQuaternion(hc.quaternion);
    if (!X.placed) {
      if (_head.lengthSq() < 1e-6 && !X.tries) { X.tries = 1; return; }
      _f.y = 0; if (_f.lengthSq() < 1e-4) _f.set(0, 0, -1); _f.normalize();
      X.pos.copy(_head).addScaledVector(_f, .85); X.pos.y = Math.max(.3, _head.y - .6); X.yaw = PI - Math.atan2(-_f.x, -_f.z); X.placed = true; X.panelAt = null;
    }
    X.move.set(0, 0); X.fire1 = X.fire2 = X.alpha = X.jump = false; X.ray.has = false; let aimC = null;
    for (const c of X.ctrl) {
      const gp = c.src && c.src.gamepad, left = c.hand === 'left';
      if (c.squeeze) { X.pos.add(_v.copy(c.g.position).sub(c.last)); c.last.copy(c.g.position); }
      if (!left && c.g.visible) aimC = c; else if (!aimC && c.g.visible) aimC = c;
      if (left) { if (c.sel) X.fire2 = true; } else if (c.sel) X.fire1 = true;
      if (gp) {
        const ax = gp.axes.length >= 4 ? gp.axes[2] : 0, ay = gp.axes.length >= 4 ? gp.axes[3] : 0, b = i => !!(gp.buttons[i] && gp.buttons[i].pressed);
        if (left) { if (Math.hypot(ax, ay) > .18) X.move.set(ax, ay); if (b(4)) X.alpha = true; if (b(5) && !c.prev[5] && G.me) mechCoolant(G.me); c.prev[5] = b(5); }
        else { if (Math.abs(ax) > .3 && Math.abs(ax) > Math.abs(ay)) X.yaw += ax * 1.5 * dt; if (Math.abs(ay) > .3 && Math.abs(ay) > Math.abs(ax)) X.size(Math.exp(-ay * 1.1 * dt)); if (b(4)) X.jump = true; if (b(5) && !c.prev[5] && G.me) mechTarget(G.me); c.prev[5] = b(5); if (b(3) && !c.prev[3]) X.placed = false; c.prev[3] = b(3); }
      }
    }
    X.clipR = clamp(X.clipM / X.scale, 30, 80);
    placeRig();
    // the stick is read against where you face: forward on the stick is away from you across the table
    if (X.move.lengthSq() > 0) { _f.set(0, 0, -1).transformDirection(hc.matrixWorld); _f.y = 0; _f.normalize(); const sx = X.move.x, sy = -X.move.y; X.move.set(_f.x * sy - _f.z * sx, _f.z * sy + _f.x * sx); }
    for (const c of X.ctrl) { c.line.visible = c === aimC; c.line.scale.z = .5; }
    if (aimC) { X.ray.o.setFromMatrixPosition(aimC.g.matrixWorld); X.ray.d.set(0, 0, -1).transformDirection(aimC.g.matrixWorld); X.ray.has = true; }
    _v.copy(X.pos).sub(_head); _v.y = 0; if (_v.lengthSq() < 1e-4) _v.set(0, 0, -1); _v.normalize();
    _w.copy(X.pos).addScaledVector(_v, Math.min(1.4, X.clipR * X.scale + .12)); _w.y = X.pos.y + .1 + X.PH / 2;
    const p = X.panel;
    if (!X.panelAt) { X.panelAt = _w.clone(); X.panelYaw = Math.atan2(-_v.x, -_v.z); }
    else { const k = 1 - Math.exp(-dt * 2.5); X.panelAt.lerp(_w, k); let d = Math.atan2(-_v.x, -_v.z) - X.panelYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); X.panelYaw += d * k; }
    p.position.copy(X.panelAt); p.rotation.set(0, X.panelYaw, 0); p.updateMatrixWorld(true);
  }
  function render() {
    const r = R.renderer; r.info.reset(); scheduleShadows(false);
    r.toneMappingExposure = R.exposure * R.fade; SH.uXR.value.y = R.exposure * R.fade; X.tex.needsUpdate = true; r.render(R.scene, X.cam);
  }
  X.init = init; X.update = update; X.render = render;
  return X;
})();
