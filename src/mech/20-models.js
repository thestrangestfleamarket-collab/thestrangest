// CINDERSTRIDE: the other games' models (tools/mech-models.cjs bakes them to plain coloured triangles) made into Cinderwatch geometry,
// so they take its pixel surfaces, its light and its weather like everything else. Credits: docs/mech-credits.md.
const MODELS = {};
const MODEL_METAL = /^(tank|tank2|truck|wreck|cars|van|tractor|trabant|gun|sam|apc|arty|mlrs|harv|jeep|chopper|turret2|hedgehog|pylon|mast|silo|silos|nuke|proc|stacks)$/;
function mwLoadModels(buf) {
  const dv = new DataView(buf); if (dv.getUint32(0, true) !== 0x4843454d) throw new Error('models');
  const jl = dv.getUint32(4, true), index = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, jl))), base = 8 + jl;
  soupRng = makeRng(4711);
  for (const name in index) {
    const e = index[name], metal = MODEL_METAL.test(name), m = MODELS[name] = { dim: e.dim, parts: {}, soup: new Soup() };
    for (const part in e.parts) {
      const [off, n] = e.parts[part], pos = new Int16Array(buf, base + off, n * 9), col = new Uint8Array(buf, base + off + n * 18, n * 3), S = m.parts[part] = new Soup(), o = { uvs: 1.6 };
      for (let t = 0; t < n; t++) {
        const p = t * 9, k = 1 / 8000, c = [Math.pow(col[t * 3] / 255, 2) * 1.35 + .012, Math.pow(col[t * 3 + 1] / 255, 2) * 1.35 + .012, Math.pow(col[t * 3 + 2] / 255, 2) * 1.35 + .012];
        S.tri([pos[p] * k, pos[p + 1] * k, pos[p + 2] * k], [pos[p + 3] * k, pos[p + 4] * k, pos[p + 5] * k], [pos[p + 6] * k, pos[p + 7] * k, pos[p + 8] * k], c, metal ? L_METAL : L_PLAIN, metal ? .62 : .93, o);
      }
      m.soup.merge(S);
    }
  }
}
function mwFetchModels() {
  return fetch('mech-assets/models.bin').then(r => { if (!r.ok) throw new Error('models ' + r.status); return r.arrayBuffer(); }).then(mwLoadModels).catch(e => { console.warn('CINDERSTRIDE: the borrowed models did not load; the land goes without them', e); });
}
