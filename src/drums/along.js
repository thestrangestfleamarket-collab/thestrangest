// THE GARAGE's play along: SHARDWAVE's three tracks with their drums left out for you; each note to play flies in from the door onto its drum or cymbal and lands on the beat (a kick is a bar that lands at the pedal), marked on how near you were
import * as THREE from 'three';

const LEAD = 1.5, PERFECT = 0.05, GOOD = 0.12, FAR = 2.7, MAXG = 64, MAXK = 16;
const COL = { kick: 0xff8a2a, snare: 0xff4a4a, hat: 0xffd84a, tom1: 0x4aa8ff, tom2: 0x58e08a, floor: 0xb07aff, crash1: 0x4ce6e6, crash2: 0x4ce6e6, ride: 0xf2efe6 };
const KICKAT = new THREE.Vector3(0.2, 0.3, -0.5);
// SHARDWAVE's tracks (src/wave/main.js): the same tempo, chords, bass, lead and sections
export const TRACKS = [
  { id: 'glass', name: 'GLASS HORIZON', bpm: 104, seed: 11, root: 45, prog: [[0, 'm'], [-4, 'M'], [3, 'M'], [-2, 'M']], kick: 'x.....x...x.....', bass: 'x..x..x.x..x..x.',
    sections: [['intro', 4], ['verse', 8], ['build', 4], ['drop', 8], ['break', 4], ['drop', 8], ['outro', 4]] },
  { id: 'undertow', name: 'NEON UNDERTOW', bpm: 126, seed: 23, root: 43, prog: [[0, 'm'], [3, 'M'], [-2, 'M'], [-4, 'M']], kick: 'x...x...x...x...', bass: '..x...x...x...x.',
    sections: [['intro', 4], ['verse', 8], ['build', 4], ['drop', 8], ['break', 8], ['build', 4], ['drop', 12], ['outro', 4]] },
  { id: 'redline', name: 'REDLINE BLOOM', bpm: 150, seed: 37, root: 40, prog: [[0, 'm'], [-4, 'M'], [-2, 'M'], [3, 'M']], kick: 'x.....x.x.....x.', bass: 'x.x...x.x.x...x.',
    sections: [['intro', 4], ['verse', 8], ['build', 4], ['drop', 16], ['break', 8], ['build', 4], ['drop', 16], ['outro', 4]] },
];
const rngFrom = (seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
for (const tr of TRACKS) {
  tr.stepDur = 60 / tr.bpm / 4; tr.bars = [];
  for (const [type, n] of tr.sections) for (let i = 0; i < n; i++) tr.bars.push({ type, i, n });
  const rnd = rngFrom(tr.seed), pent = [0, 3, 5, 7, 10, 12, 15, 17]; let idx = 3; tr.lead = [];
  for (let b = 0; b < 8; b++) { const bar = new Array(16).fill(null); for (let s = 0; s < 16; s += 2) if (rnd() < (s % 4 === 0 ? 0.8 : 0.5)) { idx = Math.max(0, Math.min(pent.length - 1, idx + Math.floor(rnd() * 5) - 2)); bar[s] = tr.root + 24 + pent[idx]; } tr.lead.push(bar); }
  tr.chart = chart(tr);
}
// the drum part: the track's own kick, a backbeat, time on the hi-hat (the ride in a drop), a crash into each drop and break, snare rolls through a build, a run down the toms out of a verse
function chart(tr) {
  const out = [], put = (bar, s, piece) => out.push({ step: bar * 16 + s, piece });
  tr.bars.forEach((sec, bar) => {
    const ty = sec.type, last = sec.i === sec.n - 1, fill = ty === 'verse' && last, crash = sec.i === 0 && (ty === 'drop' || ty === 'break');
    for (let s = 0; s < 16; s++) {
      if (ty !== 'intro' && ty !== 'break' && tr.kick[s] === 'x' && !(fill && s >= 8)) put(bar, s, 'kick');
      if (ty === 'build') { const every = last ? 2 : sec.i >= sec.n - 2 ? 4 : 8; if (s % every === 0) put(bar, s, 'snare'); continue; }
      if (fill && s >= 8) { if (s % 2 === 0) put(bar, s, ['tom1', 'tom2', 'floor', 'floor'][(s - 8) / 2]); continue; }
      if ((ty === 'verse' || ty === 'drop') && (s === 4 || s === 12)) put(bar, s, 'snare');
      if (crash && s === 0) { put(bar, 0, 'crash1'); continue; }
      const time = ty === 'drop' ? 'ride' : 'hat', every = ty === 'verse' || ty === 'drop' ? 2 : 4;
      if (s % every === 0) put(bar, s, time);
    }
  });
  return out;
}

// the music with no drums in it, laid on the audio clock a little ahead
function band(ctx, out) {
  const bus = ctx.createGain(); bus.gain.value = 0.5; bus.connect(out);
  const dl = ctx.createDelay(1), fb = ctx.createGain(), send = ctx.createGain(); dl.delayTime.value = 0.33; fb.gain.value = 0.3; send.gain.value = 0.3; send.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(bus);
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const tone = (t, outs, type, f0, v, a, d, cut) => { const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = type; o.frequency.value = f0; f.type = 'lowpass'; f.frequency.value = cut;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); o.connect(f).connect(g); for (const x of outs) g.connect(x); o.start(t); o.stop(t + a + d + 0.05); };
  const saw = (t, outs, f0, v, d, cut) => { const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.Q.value = 4; f.frequency.setValueAtTime(cut * 2.2, t); f.frequency.exponentialRampToValueAtTime(cut * 0.5, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    for (const det of [-12, 0, 11]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f0; o.detune.value = det; o.connect(f); o.start(t); o.stop(t + d + 0.05); } f.connect(g); for (const x of outs) g.connect(x); };
  return { bus, step(tr, step, t) {
    const bar = Math.floor(step / 16), s = step % 16, sec = tr.bars[bar]; if (!sec) return;
    const ty = sec.type, [cr, ct] = tr.prog[bar % 4], root = tr.root + cr;
    if ((ty === 'verse' || ty === 'drop' || ty === 'build' || ty === 'outro') && tr.bass[s] === 'x') { tone(t, [bus], 'sawtooth', mtof(root), 0.24, 0.005, tr.stepDur * 1.6, ty === 'drop' ? 700 : 480); tone(t, [bus], 'sine', mtof(root - 12), 0.3, 0.005, tr.stepDur * 1.8, 300); }
    if (s === 0) { const third = ct === 'm' ? 3 : 4, len = tr.stepDur * 16; for (const n of [12, 12 + third, 19, 24]) tone(t, [bus], 'sawtooth', mtof(root + n), ty === 'drop' ? 0.03 : 0.045, 0.25, len, ty === 'intro' || ty === 'break' ? 1100 : 800); }
    const ln = tr.lead[bar % 8][s];
    if ((ty === 'drop' || ty === 'break') && ln != null) { if (ty === 'drop') saw(t, [bus, send], mtof(ln), 0.05, 0.3, 2600); else tone(t, [bus, send], 'triangle', mtof(ln), 0.09, 0.005, 0.4, 3000); }
  } };
}

export function buildAlong(scene, kit, sound, saved, keep) {
  const C = document.createElement('canvas'); C.width = 1024; C.height = 256;
  const g = C.getContext('2d'), tex = new THREE.CanvasTexture(C); tex.colorSpace = THREE.SRGBColorSpace;
  const flat = (o) => new THREE.MeshBasicMaterial(Object.assign({ transparent: true, depthTest: false, fog: false, toneMapped: false }, o));
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.325), flat({ map: tex }));
  board.position.set(0.12, 1.95, -1.85); board.rotation.x = 0.1; board.renderOrder = 19; board.visible = false; scene.add(board);
  const gems = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), flat({ opacity: 0.95 }), MAXG), bars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.035, 0.07), flat({ opacity: 0.9 }), MAXK);
  for (const m of [gems, bars]) { m.renderOrder = 18; m.frustumCulled = false; m.count = 0; m.visible = false; m.setColorAt(0, new THREE.Color()); scene.add(m); }
  // where each note lands: a ring on its piece, a line at the pedal
  const ringG = new THREE.TorusGeometry(1, 0.03, 6, 32).rotateX(Math.PI / 2), UP = new THREE.Vector3(0, 1, 0), marks = {};
  for (const p of kit.pieces) { const m = p.name === 'kick' ? new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.012, 0.012), flat({ color: COL.kick, opacity: 0 })) : new THREE.Mesh(ringG, flat({ color: COL[p.name], opacity: 0 })); m.renderOrder = 17; m.visible = false; scene.add(m); marks[p.name] = m; }
  const A = { on: false, i: Math.min(TRACKS.length - 1, saved.track | 0), board, gems, bars, marks, notes: [], head: 0, score: 0, combo: 0, top: 0, got: 0, hits: 0, last: '', state: 'idle', best: saved.along || {}, mute: false };
  A.clock = () => sound.ctx.currentTime; // (a check can put its own clock here)
  const TR = () => TRACKS[A.i];
  let music = null, shown = '';
  function draw(now) {
    const tr = TR(), len = tr.bars.length * 16 * tr.stepDur, at = Math.max(0, Math.min(1, (now - A.t0) / len)), of = A.head, pct = of ? Math.round(100 * A.got / of) : 0;
    const msg = A.state === 'count' ? 'COUNT IN: ' + (Math.max(0, Math.floor((now - A.t0) / (tr.stepDur * 4)) + 4) % 4 + 1) : A.state === 'done' ? pct + '%  ' + (pct >= 90 ? 'YOU OWN IT' : pct >= 70 ? 'SOLID' : 'AGAIN') : A.last;
    const key = [A.i, A.state, A.score, A.combo, msg, Math.round(at * 200)].join('|'); if (key === shown) return; shown = key;
    g.clearRect(0, 0, 1024, 256); g.fillStyle = 'rgba(8,8,10,.86)'; g.fillRect(0, 0, 1024, 256);
    g.textAlign = 'left'; g.fillStyle = '#ffb347'; g.font = '700 34px system-ui,sans-serif'; g.fillText('PLAY ALONG ' + (A.i + 1) + ' OF ' + TRACKS.length + ' · ' + tr.name + ' · ' + tr.bpm + ' BPM', 28, 48);
    g.fillStyle = '#f2efe6'; g.font = '700 64px system-ui,sans-serif'; g.fillText(String(A.score), 28, 130);
    g.textAlign = 'center'; g.fillStyle = A.combo >= 8 ? '#5ee07a' : '#a8a498'; g.font = '700 40px system-ui,sans-serif'; g.fillText(A.combo > 1 ? A.combo + ' IN A ROW · ×' + mult() : '', 512, 124);
    g.textAlign = 'right'; g.fillStyle = msg === 'PERFECT' ? '#5ee07a' : msg === 'MISS' ? '#ff5a4a' : '#ffd34d'; g.fillText(msg, 996, 124);
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(28, 158, 968, 14); g.fillStyle = '#ffb347'; g.fillRect(28, 158, 968 * at, 14);
    g.textAlign = 'left'; g.fillStyle = '#a8a498'; g.font = '500 22px system-ui,sans-serif'; g.fillText((A.best[tr.id] ? 'BEST ' + A.best[tr.id] + '% · ' : '') + 'left stick ↔ / , . : other tracks', 28, 222);
    g.textAlign = 'right'; g.fillText('each note lands on what to hit; the bar is the kick', 996, 222);
    tex.needsUpdate = true;
  }
  const mult = () => Math.min(4, 1 + (A.combo >> 3));
  function begin() {
    const tr = TR(), beat = tr.stepDur * 4;
    if (music) { music.bus.gain.setTargetAtTime(0, sound.ctx.currentTime, 0.05); const old = music.bus; setTimeout(() => old.disconnect(), 600); music = null; }
    A.t0 = sound.ctx ? A.clock() + 0.4 + beat * 4 : 0; A.step = 0; A.click = 0; A.head = 0; A.score = A.combo = A.top = A.got = A.hits = 0; A.last = ''; A.state = 'count';
    A.notes = tr.chart.map((n) => ({ piece: n.piece, t: A.t0 + n.step * tr.stepDur, done: false, hit: 0 }));
    for (const k in marks) marks[k].userData.flash = 0;
    draw(A.t0 - beat * 4);
  }
  A.start = (on) => { A.on = on ?? !A.on; board.visible = gems.visible = bars.visible = A.on; for (const k in marks) marks[k].visible = false; if (A.on) begin(); else if (music) { music.bus.disconnect(); music = null; } };
  A.go = (d) => { A.i = (A.i + d + TRACKS.length) % TRACKS.length; saved.track = A.i; keep(); if (A.on) begin(); };
  // a hit is matched to the nearest waiting note of its piece; anything else you play is yours to play
  A.hit = (piece) => {
    if (!A.on || !sound.ctx || A.state === 'done') return;
    const t = A.clock(); let best = null, bd = GOOD;
    for (let i = A.head; i < A.notes.length; i++) { const n = A.notes[i]; if (n.t - t > GOOD) break; if (n.done || n.piece !== piece) continue; const d = Math.abs(n.t - t); if (d < bd) { bd = d; best = n; } }
    if (!best) return;
    best.done = true; best.hit = bd < PERFECT ? 2 : 1; A.hits++; A.combo++; A.top = Math.max(A.top, A.combo);
    A.got += bd < PERFECT ? 1 : 0.7; A.score += (bd < PERFECT ? 100 : 60) * mult(); A.last = bd < PERFECT ? 'PERFECT' : t < best.t ? 'EARLY' : 'LATE';
    const m = marks[piece]; m.userData.flash = 0.16; m.userData.good = best.hit;
  };
  const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _c = new THREE.Color(), _e = new THREE.Euler(), land = (piece) => (piece === 'kick' ? KICKAT : kit.P[piece].wc);
  A.update = (dt = 0.016) => {
    if (!A.on || !sound.ctx) return;
    const tr = TR(), now = A.clock(), beat = tr.stepDur * 4, total = tr.bars.length * 16;
    if (A.state === 'done') { if (now - A.doneT > 8) begin(); draw(now); return; }
    // a bar of clicks, then the music, both a little ahead on the audio clock
    if (!A.mute) {
      while (A.click < 4 && A.t0 - (4 - A.click) * beat < now + 0.15) { sound.tick(A.t0 - (4 - A.click) * beat, A.click === 0); A.click++; }
      if (!music) music = band(sound.ctx, sound.out);
      while (A.step < total && A.t0 + A.step * tr.stepDur < now + 0.3) { music.step(tr, A.step, Math.max(A.t0 + A.step * tr.stepDur, sound.ctx.currentTime)); A.step++; }
    }
    if (A.state === 'count' && now >= A.t0 - GOOD) A.state = 'play';
    // notes gone by unplayed
    while (A.head < A.notes.length && (A.notes[A.head].done || now - A.notes[A.head].t > GOOD)) { const n = A.notes[A.head++]; if (!n.done) { n.done = true; A.combo = 0; A.last = 'MISS'; } }
    // the notes in the air: each from high by the door down onto its piece, there on its beat
    let ng = 0, nk = 0; const near = {};
    for (let i = A.head; i < A.notes.length; i++) {
      const n = A.notes[i], left = n.t - now; if (left > LEAD) break; if (n.done) continue;
      const u = 1 - left / LEAD, to = land(n.piece), kick = n.piece === 'kick';
      near[n.piece] = Math.max(near[n.piece] || 0, u);
      _p.set(to.x * (1 + (1 - u) * 0.25), to.y + (1 - u) * (kick ? 0.5 : 1.1), to.z - (1 - u) * FAR);
      _c.setHex(COL[n.piece]);
      if (kick) { if (nk < MAXK) { _m.compose(_p, _q.identity(), _s.set(1, 1, 1)); bars.setMatrixAt(nk, _m); bars.setColorAt(nk++, _c); } }
      else if (ng < MAXG) { const r = Math.min(0.075, kit.P[n.piece].radius * 0.4); _m.compose(_p, _q.setFromEuler(_e.set(0, now * 3 + i, 0)), _s.set(r, r * 1.5, r)); gems.setMatrixAt(ng, _m); gems.setColorAt(ng++, _c); }
    }
    gems.count = ng; bars.count = nk; gems.instanceMatrix.needsUpdate = bars.instanceMatrix.needsUpdate = true; if (gems.instanceColor) gems.instanceColor.needsUpdate = true; if (bars.instanceColor) bars.instanceColor.needsUpdate = true;
    for (const k in marks) {
      const m = marks[k], f = m.userData.flash > 0, a = near[k] || 0; if (f) m.userData.flash -= dt;
      m.visible = f || a > 0; if (!m.visible) continue;
      if (k === 'kick') m.position.copy(KICKAT); else { const P = kit.P[k]; m.position.copy(P.wc).addScaledVector(P.wn, 0.03); m.quaternion.setFromUnitVectors(UP, P.wn); m.scale.setScalar(P.radius * (f ? 1.15 : 1)); }
      m.material.color.setHex(f ? (m.userData.good === 2 ? 0x5ee07a : 0xffd34d) : COL[k]); m.material.opacity = f ? 1 : 0.25 + 0.6 * a * a;
    }
    if (A.state === 'play' && now > A.t0 + total * tr.stepDur + 0.5) { A.state = 'done'; A.doneT = now; const pct = A.notes.length ? Math.round(100 * A.got / A.notes.length) : 0; A.pct = pct; if (pct > (A.best[tr.id] || 0)) { A.best[tr.id] = pct; saved.along = A.best; keep(); } gems.count = bars.count = 0; for (const k in marks) marks[k].visible = false; }
    draw(now);
  };
  return A;
}
