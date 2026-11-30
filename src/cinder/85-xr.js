// CINDERWATCH in a headset: the battlefield as a table in the room (passthrough) or in the dark (VR), a controller's ray for the mouse, the HUD on a board behind it
const XR = (() => {
  const X = {
    on: false, ar: false, session: null, rig: null, cam: null, placed: false,
    scale: 1 / 45, yaw: 0, pos: new THREE.Vector3(0, .85, -.9),
    ray: { has: false, o: new THREE.Vector3(), d: new THREE.Vector3() },
    ctrl: [], active: 0, panel: null, tex: null, bars: null, can: { vr: false, ar: false },
    W: 1600, H: 900, PW: 1.2, PH: .675,
  };
  const _m = new THREE.Matrix4(), _t = new THREE.Matrix4(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _f = new THREE.Vector3(), _q = new THREE.Quaternion(), _inv = new THREE.Matrix4();
  const _head = new THREE.Vector3(), _hr = new THREE.Vector3(), _hu = new THREE.Vector3();
  const NB = 220;

  function placeRig() {
    const k = 1 / X.scale;
    _m.makeRotationY(X.yaw).scale(_v.set(k, k, k)).multiply(_t.makeTranslation(-X.pos.x, -X.pos.y, -X.pos.z));
    X.rig.matrix.copy(_m); X.rig.updateMatrixWorld(true);
  }
  X.size = f => { X.scale = clamp(X.scale * f, 1 / 140, 1 / 9); };

  function init() {
    THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',
      'vec3 CustomToneMapping( vec3 color ) { color = max(color * toneMappingExposure, 0.0); return clamp((color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14), 0.0, 1.0); }');
    const rig = X.rig = new THREE.Group(); rig.matrixAutoUpdate = false; R.scene.add(rig);
    X.cam = new THREE.PerspectiveCamera(60, 1, .05, 60); rig.add(X.cam);
    const tex = X.tex = new THREE.CanvasTexture(document.getElementById('hud')); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
    X.panel = new THREE.Mesh(new THREE.PlaneGeometry(X.PW, X.PH), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    X.panel.renderOrder = 9; X.panel.visible = false; X.panel.frustumCulled = false; rig.add(X.panel);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0, 0, -1]), 3));
    for (let i = 0; i < 2; i++) {
      const g = R.renderer.xr.getController(i), line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xffc46a, transparent: true, opacity: .8, toneMapped: false }));
      line.frustumCulled = false; g.add(line); rig.add(g);
      const c = { g, line, src: null, squeeze: false, last: new THREE.Vector3(), prev: [] }; X.ctrl.push(c);
      g.addEventListener('connected', e => { c.src = e.data; if (e.data && e.data.handedness === 'right') X.active = i; });
      g.addEventListener('disconnected', () => { c.src = null; c.squeeze = false; });
      g.addEventListener('selectstart', () => { X.active = i; });
      g.addEventListener('select', () => { if (!X.on) return; X.active = i; aim(); UI.tap(UI.mx, UI.my); });
      g.addEventListener('squeezestart', () => { c.squeeze = true; c.last.copy(g.position); });
      g.addEventListener('squeezeend', () => { c.squeeze = false; });
    }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NB * 8 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    bg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(NB * 8 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const idx = []; for (let i = 0; i < NB * 2; i++) { const a = i * 4; idx.push(a, a + 1, a + 2, a, a + 2, a + 3); } bg.setIndex(idx);
    X.bars = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, depthWrite: false, transparent: true }));
    X.bars.frustumCulled = false; X.bars.renderOrder = 8; X.bars.visible = false; R.scene.add(X.bars);
    const box = document.getElementById('xr'), nx = navigator.xr;
    if (!box || !nx || !nx.isSessionSupported) return;
    for (const [mode, key, id] of [['immersive-ar', 'ar', 'xrar'], ['immersive-vr', 'vr', 'xrvr']]) {
      const b = document.getElementById(id);
      for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchend']) b.addEventListener(ev, e => e.stopPropagation());
      b.addEventListener('click', () => enter(mode));
      nx.isSessionSupported(mode).then(ok => { X.can[key] = ok; if (ok) { b.hidden = false; box.hidden = false; } }, () => {});
    }
  }

  function enter(mode) {
    if (X.session) return;
    if (!AU.ready) AU.unlock();
    navigator.xr.requestSession(mode, { optionalFeatures: ['local-floor', 'hand-tracking'] }).then(s => {
      const r = R.renderer;
      X.session = s; X.ar = mode === 'immersive-ar'; X.placed = false;
      r.xr.setReferenceSpaceType('local-floor'); r.xr.setFramebufferScaleFactor(+(HASH.xrs || 1)); r.xr.setFoveation(1);
      s.addEventListener('end', leave);
      return r.xr.setSession(s).then(() => {
        X.on = true; R.dw = X.W; R.dh = X.H; R.dpr = 2; R.cssW = X.W / 2; R.cssH = X.H / 2; R.safe = [0, 0, 0, 0];
        const hud = document.getElementById('hud'); hud.width = X.W; hud.height = X.H; hud.style.visibility = 'hidden'; document.getElementById('xr').hidden = true; UI.ctx.imageSmoothingEnabled = false;
        r.toneMapping = THREE.CustomToneMapping; r.getClearColor(_c); r.setClearColor(_c, X.ar ? 0 : 1);
        SH.uXR.value.x = 1; X.panel.visible = true; X.bars.visible = true; UI.closeMenu();
        if (LT.moon.shadow.mapSize.x > 1024) { LT.moon.shadow.mapSize.set(1024, 1024); if (LT.moon.shadow.map) { LT.moon.shadow.map.dispose(); LT.moon.shadow.map = null; } }
      });
    }).catch(e => { console.warn('headset session', e); if (X.session) { try { X.session.end(); } catch (_) {} } X.session = null; });
  }
  const _c = new THREE.Color();
  function leave() {
    const r = R.renderer;
    X.on = false; X.ar = false; X.session = null; X.ray.has = false; SH.uXR.value.x = 0; X.panel.visible = false; X.bars.visible = false;
    r.toneMapping = THREE.NoToneMapping; r.getClearColor(_c); r.setClearColor(_c, 1);
    document.getElementById('hud').style.visibility = ''; document.getElementById('xr').hidden = false; UI.inside = false; UI.mx = UI.my = -1; UI.closeMenu(); setTimeout(resizeRenderer, 0);
  }
  X.enter = enter; X.leave = () => { if (X.session) X.session.end(); };

  function headPose() {
    const hc = R.renderer.xr.getCamera();
    _head.copy(hc.position); _hr.set(1, 0, 0).applyQuaternion(hc.quaternion); _hu.set(0, 1, 0).applyQuaternion(hc.quaternion); _f.set(0, 0, -1).applyQuaternion(hc.quaternion);
  }

  function aim() {
    if (!X.ctrl[X.active].g.visible && X.ctrl[1 - X.active].g.visible) X.active = 1 - X.active;
    const c = X.ctrl[X.active], g = c.g; X.ray.has = false; UI.mx = UI.my = -1; UI.inside = true; UI.touch = false;
    for (const k of X.ctrl) { k.line.visible = k !== c; k.line.scale.z = .25; k.line.material.opacity = .35; }
    c.line.material.opacity = .85;
    if (!g.visible) return;
    X.ray.o.setFromMatrixPosition(g.matrixWorld); X.ray.d.set(0, 0, -1).transformDirection(g.matrixWorld);
    let len = 1.6;
    _inv.copy(X.panel.matrixWorld).invert(); _v.copy(X.ray.o).applyMatrix4(_inv); _w.copy(X.ray.o).add(X.ray.d).applyMatrix4(_inv).sub(_v);
    const t = Math.abs(_w.z) > 1e-6 ? -_v.z / _w.z : -1;
    if (t > 0) {
      const lx = _v.x + _w.x * t, ly = _v.y + _w.y * t, px = (lx / X.PW + .5) * X.W, py = (.5 - ly / X.PH) * X.H;
      if (px >= 0 && px <= X.W && py >= 0 && py <= X.H && UI.over(px, py)) { UI.mx = px; UI.my = py; len = t * X.scale; c.line.visible = true; c.line.scale.z = len; return; }
    }
    X.ray.has = true;
    if (X.ray.d.y < -.02) len = Math.min(3, (.4 - X.ray.o.y) / X.ray.d.y * X.scale);
    c.line.visible = true; c.line.scale.z = Math.max(.05, len);
  }

  function update(dt) {
    headPose();
    if (!X.placed) {
      if (_head.lengthSq() < 1e-6 && !X.tries) { X.tries = 1; return; }
      _f.y = 0; if (_f.lengthSq() < 1e-4) _f.set(0, 0, -1); _f.normalize();
      X.pos.copy(_head).addScaledVector(_f, .95); X.pos.y = Math.max(.3, _head.y - .62);
      X.yaw = PI / 4 - Math.atan2(-_f.x, -_f.z); X.placed = true; X.panelAt = null;
    }
    for (const c of X.ctrl) {
      const gp = c.src && c.src.gamepad;
      if (c.squeeze) { X.pos.add(_v.copy(c.g.position).sub(c.last)); c.last.copy(c.g.position); }
      if (gp) {
        const ax = gp.axes.length >= 4 ? gp.axes[2] : 0, ay = gp.axes.length >= 4 ? gp.axes[3] : 0;
        if (Math.abs(ax) > .25 && Math.abs(ax) > Math.abs(ay)) X.yaw += ax * 1.5 * dt;
        if (Math.abs(ay) > .25 && Math.abs(ay) > Math.abs(ax)) X.size(Math.exp(-ay * 1.1 * dt));
        const b = i => !!(gp.buttons[i] && gp.buttons[i].pressed);
        if (b(4) && !c.prev[4]) UI.callWave();
        c.prev[4] = b(4);
      }
    }
    placeRig();
    _v.copy(X.pos).sub(_head); _v.y = 0; if (_v.lengthSq() < 1e-4) _v.set(0, 0, -1); _v.normalize();
    _w.copy(X.pos).addScaledVector(_v, 17 * X.scale + .1); _w.y = X.pos.y + 5 * X.scale + .06 + X.PH / 2;
    const p = X.panel;
    if (!X.panelAt) { X.panelAt = _w.clone(); X.panelYaw = Math.atan2(-_v.x, -_v.z); }
    else { const k = 1 - Math.exp(-dt * 2.5); X.panelAt.lerp(_w, k); let d = Math.atan2(-_v.x, -_v.z) - X.panelYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); X.panelYaw += d * k; }
    p.position.copy(X.panelAt); p.rotation.set(0, X.panelYaw, 0); p.updateMatrixWorld(true);
    aim();
  }

  function drawBars() {
    const P = X.bars.geometry.attributes.position, K = X.bars.geometry.attributes.color, a = P.array, c = K.array;
    _hr.applyAxisAngle(_upv, X.yaw); _hu.applyAxisAngle(_upv, X.yaw);
    let n = 0;
    const quad = (x, y, z, w, h, r, g, b) => {
      const o = n * 12, hw = w / 2;
      for (let i = 0; i < 4; i++) { const sx = (i === 0 || i === 3) ? -hw : hw, sy = i < 2 ? 0 : h, q = o + i * 3; a[q] = x + _hr.x * sx + _hu.x * sy; a[q + 1] = y + _hr.y * sx + _hu.y * sy; a[q + 2] = z + _hr.z * sx + _hu.z * sy; c[q] = r; c[q + 1] = g; c[q + 2] = b; }
      n++;
    };
    for (const b of G.hbars) {
      if (b.f >= .999 && !b.boss) continue; if (n + 2 > NB * 2) break;
      const w = b.boss ? 3 : .8, h = b.boss ? .2 : .1, f = Math.max(.04, b.f);
      quad(b.x, b.y, b.z, w + .08, h + .08, .02, .02, .03);
      const col = b.man ? [.5, .71, .92] : b.f > .5 ? [.85, .63, .24] : b.f > .25 ? [.88, .46, .17] : [.88, .29, .2];
      quad(b.x - _hr.x * w * (1 - f) / 2 + _hu.x * .04, b.y - _hr.y * w * (1 - f) / 2 + _hu.y * .04, b.z - _hr.z * w * (1 - f) / 2 + _hu.z * .04, w * f, h, col[0], col[1], col[2]);
    }
    X.bars.geometry.setDrawRange(0, n * 6); P.needsUpdate = true; K.needsUpdate = true;
  }

  function render() {
    const r = R.renderer;
    r.info.reset();
    scheduleShadows(G.phase === 'crumble' || G.phase === 'rise');
    drawBars();
    r.toneMappingExposure = R.exposure * R.fade; SH.uXR.value.y = R.exposure * R.fade;
    X.tex.needsUpdate = true;
    r.render(R.scene, X.cam);
  }

  X.init = init; X.update = update; X.render = render;
  return X;
})();
