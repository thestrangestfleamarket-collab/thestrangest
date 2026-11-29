// FOURTH & LONG's sounds, every one a recording (/football-assets/snd/, docs/football-sounds.md): a football crowd's murmur and its roar, the whistle, pads and helmets, the snap, the kick, the catch, rain, wind and thunder; the throw and a grunt are SKIRMISH TABLE's (/chess-assets/sfx/). Until a file has come its sound is the one made in the page, as before
const OWN = ['bed', 'roar', 'cheer', 'groan', 'whistle', 'call', 'hit0', 'hit1', 'hit2', 'hit3', 'hit4', 'down', 'kick', 'catch', 'snap', 'rain', 'wind', 'thunder'], THEIRS = ['grunt', 'woosh0'], LOOPS = { bed: 0, roar: 0, rain: 0, wind: 0 };
export class Sound {
  constructor() { this.ac = null; this.crowdG = null; this.base = 0; this.lvl = 0; this.wx = { rain: 0, wind: 0 }; }
  start() { if (this.ac) { this.ac.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const ac = this.ac = new AC(), n = ac.sampleRate * 2, buf = this.noise = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.4; const g = this.crowdG = ac.createGain(); g.gain.value = 0; src.connect(f).connect(g).connect(ac.destination); src.start();
    this.rec = {}; this.loop = {}; const get = (dir, name) => fetch(dir + name + '.mp3').then(r => r.ok ? r.arrayBuffer() : null).then(b => b && ac.decodeAudioData(b)).then(b => { if (!b) return; this.rec[name] = b; if (name in LOOPS) this.run(name); }).catch(() => {});
    for (const name of OWN) get('/football-assets/snd/', name); for (const name of THEIRS) get('/chess-assets/sfx/', name); }
  // a loop set going, silent until its level is asked for; once the crowd's recording plays, the page's own noise stops
  run(name) { const ac = this.ac, s = ac.createBufferSource(), g = ac.createGain(); s.buffer = this.rec[name]; s.loop = true; g.gain.value = 0; s.connect(g).connect(ac.destination); s.start(0, Math.random() * s.buffer.duration); this.loop[name] = g;
    if (name === 'bed') { this.crowdG.gain.cancelScheduledValues(ac.currentTime); this.crowdG.gain.setTargetAtTime(0, ac.currentTime, 0.3); this.crowd(this.lvl); } else if (name === 'rain' || name === 'wind') this.weather(this.wx); }
  set(name, v, tc = 0.6) { const g = this.loop && this.loop[name]; if (g) g.gain.setTargetAtTime(v, this.ac.currentTime, tc); return !!g; }
  play(names, vol = 0.6, rate = 0.08, at = 0) { const n = names[Math.floor(Math.random() * names.length)], b = this.rec && this.rec[n]; if (!b) return false; const s = this.ac.createBufferSource(), g = this.ac.createGain(); s.buffer = b; g.gain.value = vol; s.playbackRate.value = 1 - rate + Math.random() * rate * 2; s.connect(g).connect(this.ac.destination); s.start(this.ac.currentTime + at); return true; }
  // v: the level the page asks for (0.012 the field alone, 0.035 with the stadium round it)
  crowd(v) { this.lvl = v; if (!this.ac) return; if (!this.set('bed', Math.min(1, v * 16))) this.crowdG.gain.setTargetAtTime(v, this.ac.currentTime, 0.6); }
  cheer(v = 0.25, s = 2.5) { if (!this.ac) return; const t = this.ac.currentTime, k = 0.35 + this.base * 18, roar = this.loop.roar;
    if (roar) { const g = roar.gain; g.cancelScheduledValues(t); g.setTargetAtTime(Math.min(1, v * 1.5 * k), t, 0.18); g.setTargetAtTime(0, t + s, 0.9); if (v >= 0.45) this.play(['cheer'], Math.min(1, v * 1.2 * k), 0.03); return; }
    const g = this.crowdG.gain, base = this.loop.bed ? 0 : this.base || 0; g.cancelScheduledValues(t); g.setTargetAtTime(base + v, t, 0.15); g.setTargetAtTime(base, t + s, 0.9); }
  groan(v = 0.4) { if (this.ac) this.play(['groan'], Math.min(1, v * (0.35 + this.base * 18)), 0.04); }
  // rain, snow and wind, each 0..1: the rain's hiss and the wind's moan (snow falls quiet, on a little wind)
  weather(w = {}) { this.wx = { rain: w.rain || 0, wind: Math.max(w.wind || 0, (w.snow || 0) * 0.3) }; if (!this.ac) return; this.set('rain', Math.min(1, this.wx.rain) * 0.45, 1.5); this.set('wind', Math.min(1, this.wx.wind) * 0.4, 1.5); }
  thunder(delay = 0) { if (this.ac) this.play(['thunder'], 0.9, 0.12, Math.max(0, delay)); }
  tone(f, dur, type = 'sine', vol = 0.15, f2) { if (!this.ac) return; const t = this.ac.currentTime, o = this.ac.createOscillator(), g = this.ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g).connect(this.ac.destination); o.start(t); o.stop(t + dur + 0.02); }
  thud(vol = 0.5, f = 260, dur = 0.16) { if (!this.ac) return; const t = this.ac.currentTime, s = this.ac.createBufferSource(), fl = this.ac.createBiquadFilter(), g = this.ac.createGain(); s.buffer = this.noise; fl.type = 'lowpass'; fl.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(fl).connect(g).connect(this.ac.destination); s.start(t, Math.random()); s.stop(t + dur + 0.02); }
  // long: two blasts, as at a timeout or the end of a quarter
  whistle(long) { if (!this.ac) return; if (this.play(['whistle'], 0.5, 0.02)) { if (long) this.play(['whistle'], 0.5, 0.02, 0.45); return; } this.tone(2900, 0.5, 'square', 0.05); this.tone(3150, 0.5, 'square', 0.04); }
  // v: how hard, 0..1: the lighter or the heavier takes, and from 0.7 a body going down with it
  hit(v = 0.6) { if (!this.ac) return; const i = Math.max(0, Math.min(4, Math.round(v * 4 + Math.random() * 1.2 - 0.6)));
    if (this.play(['hit' + i], 0.45 + 0.45 * v)) { if (v >= 0.7) this.play(Math.random() < 0.5 ? ['down'] : ['grunt'], 0.5, 0.08, 0.08); return; } this.thud(0.7 * v + 0.2, 300, 0.2); this.tone(90, 0.15, 'sine', 0.3 * v, 50); }
  call() { if (this.ac) this.play(['call'], 0.5, 0.05); }
  snap() { if (!this.ac) return; if (!this.play(['snap'], 0.6)) { this.tone(180, 0.09, 'sawtooth', 0.12); this.thud(0.3, 900, 0.07); } }
  catch() { if (!this.ac) return; if (!this.play(['catch'], 0.7)) this.thud(0.4, 1500, 0.05); }
  kick() { if (!this.ac) return; if (!this.play(['kick'], 0.9, 0.04)) { this.tone(140, 0.2, 'sine', 0.5, 45); this.thud(0.5, 500, 0.08); } }
  swish() { if (!this.ac) return; if (!this.play(['woosh0'], 0.4)) this.thud(0.15, 2500, 0.25); }
}
