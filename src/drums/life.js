// THE GARAGE's day: the hour going round, the weather and the street's light
import { buildStreet } from './street.js';
import { buildWeather } from './weather.js';
import { dressLand } from './land.js';

export function startLife({ scene, garage, sound, low, Q, readout, $ }) {
  const street = buildStreet(scene, low), weather = buildWeather(scene, low, Q.has('hold') ? 0.2 : undefined);
  const land = dressLand(scene, street, garage, low);
  const L = { street, garage, land, hour: 12 };
  // it is always dusk, evening or night here (owner, 17 Nov 2026): the clock runs from the low sun before it sets to the last dark before first light, then comes round to dusk again, one game hour a real minute
  let dusk = 16.5, dawn = 29; for (let h = 12; h < 24; h += 0.05) if (garage.altAt(h) < 7) { dusk = h; break; } for (let h = 26; h < 34; h += 0.05) if (garage.altAt(h) > -14) { dawn = h; break; }
  const span = dawn - dusk, d0 = new Date(), real = d0.getHours() + d0.getMinutes() / 60, into = (h) => { let k = h < dusk ? h + 24 : h; return k >= dusk && k < dawn ? k - dusk : null; };
  const start = Q.has('hour') ? (into(+Q.get('hour')) ?? 0.5) : (into(real) ?? 0.5), hold = Q.has('hold');
  let offset = 0, t0 = null;

  // a car going by: road noise through the wall, louder with the door up
  let carG = null;
  const carSound = () => { const ac = sound.ctx, n = ac.sampleRate * 2, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); let v = 0; for (let i = 0; i < n; i++) { v += (Math.random() * 2 - 1 - v) * 0.08; d[i] = v; }
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 520; carG = ac.createGain(); carG.gain.value = 0; s.connect(f).connect(carG).connect(sound.out); s.start(); };

  L.note = () => { };
  L.skip = () => { offset += 1; readout.show('AN HOUR ON', L.now); };
  // to an hour of the evening or night (kept inside the window)
  L.to = (h) => { offset = (into(h) ?? 0.5) - start - (hold || t0 === null ? 0 : (L.now - t0) / 60); while (offset < 0) offset += span; };
  L.dusk = dusk; L.dawn = dawn;
  L.now = 0;
  L.weather = weather;
  L.update = (dt, now, cam) => {
    L.now = now; if (t0 === null) t0 = now;
    const run = start + offset + (hold ? 0 : (now - t0) / 60);
    L.hour = (dusk + (run % span)) % 24;
    const day = Math.floor(run / span);
    weather.update(dt, now, L.hour, day, cam || garage.ear);
    garage.setHour(L.hour, now, weather.now);
    land.update(dt, now, garage.sunV, garage.day, garage.dim, weather.now);
    if (now - (L.nearT || -9) > 0.5) { L.nearT = now; const c = cam || garage.ear; land.near(c.x, c.z); }
    street.update(dt, now, L.hour, { day: garage.day });
    if (sound.ctx && sound.ctx.state === 'running') { if (!carG) carSound(); const g = Math.max(0, 1 - street.carNear / 38); carG.gain.value = g * g * (0.05 + 0.3 * garage.door.open); }
  };
  return L;
}
