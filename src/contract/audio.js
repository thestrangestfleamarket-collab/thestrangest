// CONTRACT's sounds: COLD BORE's recordings (the shot near and far, impacts, the magazine, the sea and the wind), each played as loud as it is near
import { A } from './assets.js';

export class Sfx {
  constructor() {
    this.buf = {};
    const unlock = () => { this.start(); this.ctx?.resume(); };
    addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
  }
  start() {
    if (this.ctx || !A.ok) return;
    try { this.ctx = new AudioContext(); } catch { return; }
    this.out = this.ctx.createGain(); this.out.gain.value = 0.9; this.out.connect(this.ctx.destination);
    for (const k in A.snd) this.ctx.decodeAudioData(A.snd[k].slice(0)).then((b) => { this.buf[k] = b; if (k === 'sea' || k === 'wind') this.loop(k, k === 'sea' ? 0.35 : 0.18); }).catch(() => {});
  }
  loop(k, vol) { const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.buf[k]; s.loop = true; g.gain.value = vol; s.connect(g).connect(this.out); s.start(); }
  play(k, vol = 1, rate = 1) {
    if (!this.ctx || !this.buf[k] || vol < 0.01) return;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.buf[k]; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(this.out); s.start();
  }
  // a sound at a distance: the near recording close by, the far one beyond 25 m
  at(near, far, dist) { if (far && dist > 25) this.play(far, Math.max(0.15, 1 - dist / 120)); else this.play(near, Math.max(0.2, 1 - dist / 40)); }
}
