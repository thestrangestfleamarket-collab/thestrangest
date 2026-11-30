// Sound: looping cabin ambience (real recording), low engine rumble layer, wind for outside, and one-shots.
import { clamp } from './util.js';
import { updaters, on, state, emit } from './sys.js';

const FILES = ['cabin_loop', 'wind_loop', 'chime', 'switch', 'latch', 'door', 'flush', 'step', 'tap', 'thunder', 'buckle', 'cart_roll', 'bin_close', 'curtain', 'cloth', 'paper', 'cup', 'spray', 'cockpit_loop'];
const FALLBACK = { buckle: 'switch', bin_close: 'latch', curtain: 'latch', cloth: 'step', paper: 'step', cup: 'step', cart_roll: 'step', spray: 'hiss' };

export async function init(app) {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  const ctx = new AC(), master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
  const buf = {}; let started = false, fly = false;
  const load = async (n) => { try { const r = await fetch(`/plane-assets/sfx/${n}.mp3`); if (!r.ok) throw 0; buf[n] = await ctx.decodeAudioData(await r.arrayBuffer()); } catch (e) { console.warn('sound missing', n); } };
  const loaded = Promise.all(FILES.map(load));
  { const n = Math.floor(ctx.sampleRate * 0.9), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); let lp = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; lp += (w - lp) * 0.35; const e = Math.min(1, i / 600) * Math.pow(1 - i / n, 1.5); d[i] = (w - lp) * e * 0.6; } buf.hiss = b; }   // pressurised-gas hiss, synthesised
  const loop = (b, g, filt) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; const gn = ctx.createGain(); gn.gain.value = g; let n = s; if (filt) { s.connect(filt); n = filt; } n.connect(gn); gn.connect(master); s.start(); return gn; };
  let cabinG, windG, rumbleG, cabinF, ventG, deckG;
  async function start() {
    if (started) { ctx.resume(); return; } started = true; ctx.resume(); await loaded;
    cabinF = ctx.createBiquadFilter(); cabinF.type = 'lowpass'; cabinF.frequency.value = 5000;
    if (buf.cabin_loop) cabinG = loop(buf.cabin_loop, 0.8, cabinF);
    if (buf.wind_loop) windG = loop(buf.wind_loop, 0);
    if (buf.cockpit_loop) deckG = loop(buf.cockpit_loop, 0);
    // deep four-engine rumble: filtered brown noise
    const n = ctx.sampleRate * 6, nb = ctx.createBuffer(1, n, ctx.sampleRate), d = nb.getChannelData(0); let v = 0;
    for (let i = 0; i < n; i++) { v = (v + (Math.random() * 2 - 1) * 0.02) / 1.02; d[i] = v * 3.5; }
    for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i] * k + d[n - 4000 + i] * (1 - k); }
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 95; rumbleG = loop(nb, 0.5, lp);
    { const wn = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), w = wn.getChannelData(0); for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 0.7; ventG = loop(wn, 0, bp); }
    master.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 2.5);
  }
  on('gesture', start); document.getElementById('start')?.addEventListener('click', start); document.getElementById('vr')?.addEventListener('click', start);
  on('fly', (f) => { fly = f; });
  on('sfx', (e) => {
    const b = buf[e.name] || buf[FALLBACK[e.name]]; if (!b || !started) return;
    const p = app.playerPos ? app.playerPos() : { x: e.x ?? 0 }, dist = Math.abs((e.x ?? p.x) - p.x);
    const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = e.rate || 1; const g = ctx.createGain(); g.gain.value = (e.vol ?? 0.8) / (1 + dist * dist * 0.08);
    s.connect(g); g.connect(master); s.start();
  });
  updaters.push((dt) => {
    if (!cabinG && !rumbleG) return; const p = app.playerPos ? app.playerPos() : { x: 30, y: 1 }, t = ctx.currentTime + 0.25;
    // louder over the wing / engines, hushed in the nose and upper deck
    const eng = Math.exp(-Math.pow((p.x - 36) / 16, 2)), up = p.y > 3.2 ? 0.75 : 1, nose = clamp((p.x - 2) / 14, 0.45, 1);
    const inC = (fly ? 0.06 : (0.5 + 0.4 * eng) * up * nose) * (0.55 + 0.15 * (state.packs ?? 3));
    const deck = !fly && p.x < 6.6 && p.y > 3.2 ? 1 : 0; deckG?.gain.linearRampToValueAtTime(deck * 0.55, t);
    cabinG?.gain.linearRampToValueAtTime(inC * (1 - 0.6 * deck), t); cabinF?.frequency.linearRampToValueAtTime(fly ? 900 : 3200 + 3500 * (1 - eng), t);
    rumbleG?.gain.linearRampToValueAtTime((fly ? 1.1 : (0.25 + 0.5 * eng) * up) * (1 + 1.4 * state.turb), t);
    if (state.turb > 0.25 && !fly && Math.random() < state.turb * 2.2 * dt) emit('sfx', { name: Math.random() < 0.5 ? 'latch' : 'switch', x: p.x + (Math.random() - 0.5) * 10, vol: 0.1 + Math.random() * 0.12, rate: 0.6 + Math.random() * 0.8 });
    if (ventG && app.vents) { let g = 0; for (const v of app.vents) if (v.on) { const d2 = (v.x - p.x) ** 2 + (v.y - p.y) ** 2 + (v.z - p.z) ** 2; if (d2 < 9) g += 0.05 * Math.exp(-d2 / 0.6); } ventG.gain.linearRampToValueAtTime(fly ? 0 : Math.min(0.2, g), t); app.ventLevel = g; }
    windG?.gain.linearRampToValueAtTime(fly ? 0.85 : (p.x < 7 && p.y > 3.2 ? 0.12 : 0.02), t);
  });
  app.audio = { ctx, start };
}
