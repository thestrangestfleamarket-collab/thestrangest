// WAR TABLE: the game's own recorded sounds, decoded by the engine and played from the spot on the table where they happen
import { CELL } from './engine.js';

export class Sound {
  constructor(engine) {
    this.engine = engine;
    this.ctx = null;
    this.buffers = new Map();
    this.on = true;
    this.lastAt = new Map();
    this.speechEnd = 0;
  }

  /** Call from a click or a trigger pull: a browser only lets sound start then. */
  wake() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.out = this.ctx.createGain(); this.out.gain.value = 0.7; this.out.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  buffer(file) {
    let b = this.buffers.get(file);
    if (b !== undefined) return b;
    const s = this.engine.sound(file);
    b = null;
    if (s && s.samples.length) {
      b = this.ctx.createBuffer(1, s.samples.length, s.rate);
      const out = b.getChannelData(0);
      for (let i = 0; i < out.length; i++) out[i] = s.samples[i] / 32768;
    }
    this.buffers.set(file, b);
    return b;
  }

  /** place: {x, y, z} in the room, or null for a voice in your ear. */
  play(files, place, volume = 1) {
    if (!this.ctx || !this.on || this.ctx.state !== 'running') return 0;
    let b = null;
    for (const f of files) { b = this.buffer(f); if (b) break; }
    if (!b) return 0;
    const now = this.ctx.currentTime, key = files[0];
    if (now - (this.lastAt.get(key) || -1) < 0.06) return 0;
    this.lastAt.set(key, now);
    const src = this.ctx.createBufferSource(); src.buffer = b;
    const gain = this.ctx.createGain(); gain.gain.value = volume;
    src.connect(gain);
    if (place) {
      const pan = this.ctx.createPanner();
      pan.panningModel = 'HRTF'; pan.distanceModel = 'inverse'; pan.refDistance = 0.6; pan.rolloffFactor = 1.2;
      pan.positionX.value = place.x; pan.positionY.value = place.y; pan.positionZ.value = place.z;
      gain.connect(pan); pan.connect(this.out);
    } else gain.connect(this.out);
    src.start();
    return b.duration;
  }

  /** A recording that goes round and round at a loudness that can change: the rain, the wind, the birds. base: where the files are. */
  loop(base, name, volume) {
    if (!this.ctx) return;
    this.loops = this.loops || {};
    let l = this.loops[name];
    if (!l) {
      l = this.loops[name] = { gain: this.ctx.createGain(), ready: false }; l.gain.gain.value = 0; l.gain.connect(this.out);
      fetch(base + 'snd/' + name + '.mp3').then((r) => r.arrayBuffer()).then((b) => this.ctx.decodeAudioData(b)).then((buf) => { const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.connect(l.gain); src.start(); l.ready = true; }).catch(() => {});
    }
    l.gain.gain.setTargetAtTime(this.on ? volume : 0, this.ctx.currentTime, 0.8);
  }

  /** One recording played once, not from the game's own files. */
  once(base, name, volume = 1) {
    if (!this.ctx || !this.on) return;
    this.extra = this.extra || {};
    const go = (buf) => { const src = this.ctx.createBufferSource(), g = this.ctx.createGain(); g.gain.value = volume; src.buffer = buf; src.connect(g); g.connect(this.out); src.start(); };
    if (this.extra[name]) go(this.extra[name]);
    else fetch(base + 'snd/' + name + '.mp3').then((r) => r.arrayBuffer()).then((b) => this.ctx.decodeAudioData(b)).then((buf) => { this.extra[name] = buf; go(buf); }).catch(() => {});
  }

  /** The head, so that sounds come from where the table is. */
  listen(position, forward, up) {
    if (!this.ctx) return;
    const l = this.ctx.listener;
    if (l.positionX) {
      l.positionX.value = position.x; l.positionY.value = position.y; l.positionZ.value = position.z;
      l.forwardX.value = forward.x; l.forwardY.value = forward.y; l.forwardZ.value = forward.z;
      l.upX.value = up.x; l.upY.value = up.y; l.upZ.value = up.z;
    } else if (l.setPosition) { l.setPosition(position.x, position.y, position.z); l.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z); }
  }

  /** The engine's events of one step. toRoom(mapX, mapY) gives a place in the room. */
  events(list, toRoom) {
    for (const e of list) {
      if (e.kind === 'sfx') {
        const v = `.V0${Math.max(0, Math.min(3, e.c))}`;
        const place = e.a > 0 || e.b > 0 ? toRoom(e.a, e.b) : null;
        this.play([e.name + '.AUD', e.name + v, e.name + '.V00', e.name + '.V01'], place, 0.9);
      } else if (e.kind === 'speech' && this.ctx) {
        const wait = Math.max(0, this.speechEnd - this.ctx.currentTime);
        if (wait > 3) continue;
        setTimeout(() => { const d = this.play([e.name + '.AUD'], null, 1); if (this.ctx) this.speechEnd = this.ctx.currentTime + d; }, wait * 1000);
        this.speechEnd = this.ctx.currentTime + wait + 1;
      }
    }
  }
}
export { CELL };
