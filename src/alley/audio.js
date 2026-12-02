// YOKOCHO's sound: RAMEN's recorded rain and city round you, a hum at some signs and a kitchen at the ramen doors, each from where it is, your steps on the wet ground
export class Sound {
  constructor(base) { this.base = base + 'snd/'; this.buf = {}; this.on = false; this.n = 0; }
  async load(n) { try { return this.buf[n] = await this.ctx.decodeAudioData(await (await fetch(this.base + n + '.mp3')).arrayBuffer()); } catch (e) { return null; } }
  loop(b, gain, pos) { if (!b) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.loop = true; g.gain.value = gain; s.connect(g);
    if (pos) { const p = new PannerNode(this.ctx, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 1.2, rolloffFactor: 1.6, positionX: pos.x, positionY: pos.y, positionZ: pos.z }); g.connect(p).connect(this.out); } else g.connect(this.out);
    s.start(0, Math.random() * b.duration); }
  async start(hums) {
    if (this.on) return; this.on = true; const C = this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.out = C.createGain(); this.out.gain.value = 0.9; this.out.connect(C.destination);
    const [rain, roof, city, neon, eaves, simmer] = await Promise.all(['rain', 'roofrain', 'citynight', 'neon', 'eaves', 'simmer', 'step1', 'step2', 'step3', 'step4'].map((n) => this.load(n)));
    this.loop(rain, 0.5); this.loop(roof, 0.22); this.loop(city, 0.3);
    let k = 0; for (const h of hums || []) { if (k++ > 9) break; this.loop(h.kind === 'kitchen' ? simmer : neon, h.kind === 'kitchen' ? 0.5 : 0.35, h); }
    for (const h of (hums || []).filter((x, i) => i % 5 === 2).slice(0, 4)) this.loop(eaves, 0.4, { x: h.x, y: 0.2, z: h.z });
  }
  step() { if (!this.on) return; const b = this.buf['step' + (1 + this.n++ % 4)]; if (!b) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = 0.92 + Math.random() * 0.16; g.gain.value = 0.3; s.connect(g).connect(this.out); s.start(); }
  listen(p, f) { if (!this.on) return; const l = this.ctx.listener; if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = 0; l.forwardZ.value = f.z; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, 0, f.z, 0, 1, 0); } }
}
