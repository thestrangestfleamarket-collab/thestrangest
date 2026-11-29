// HALCYON 747's materials: scanned surfaces, nine metals, plastics, cloth, glass and the reflections they take
import { THREE, canvasTex, loadTex, rnd } from './util.js';
import { patch } from './lighting.js';

function envFrom(renderer, draw) {
  const tex = canvasTex(512, 256, draw, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
  tex.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(renderer); const rt = pm.fromEquirectangular(tex); pm.dispose(); tex.dispose();
  return rt.texture;
}
function noiseTex(size, base, amp, seed = 1, o = {}) {
  return canvasTex(size, size, (c) => {
    const r = rnd(seed), img = c.createImageData(size, size), d = img.data;
    for (let i = 0; i < size * size; i++) { const n = (r() - 0.5) * amp; d[i * 4] = base[0] + n; d[i * 4 + 1] = base[1] + n; d[i * 4 + 2] = base[2] + n; d[i * 4 + 3] = 255; }
    c.putImageData(img, 0, 0);
  }, o);
}

export function makeMaterials(renderer) {
  const night = envFrom(renderer, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0a1024'); g.addColorStop(0.46, '#18233f'); g.addColorStop(0.5, '#2a3552'); g.addColorStop(0.56, '#0b0f1a'); g.addColorStop(1, '#04060a');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    const m = c.createRadialGradient(W * 0.3, H * 0.27, 0, W * 0.3, H * 0.27, 46); m.addColorStop(0, 'rgba(255,255,250,1)'); m.addColorStop(0.2, 'rgba(210,225,255,0.9)'); m.addColorStop(1, 'rgba(120,150,255,0)');
    c.fillStyle = m; c.fillRect(0, 0, W, H);
  });
  const day = envFrom(renderer, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3f77c9'); g.addColorStop(0.47, '#b9d4f0'); g.addColorStop(0.5, '#dfe8f2'); g.addColorStop(0.56, '#8a8f7a'); g.addColorStop(1, '#5d6650');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    const m = c.createRadialGradient(W * 0.3, H * 0.22, 0, W * 0.3, H * 0.22, 60); m.addColorStop(0, 'rgba(255,255,255,1)'); m.addColorStop(0.25, 'rgba(255,250,235,0.9)'); m.addColorStop(1, 'rgba(255,240,210,0)');
    c.fillStyle = m; c.fillRect(0, 0, W, H);
  });
  const cabin = envFrom(renderer, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#d8cbb8'); g.addColorStop(0.3, '#8d8478'); g.addColorStop(0.62, '#4a4640'); g.addColorStop(1, '#1c1b1c');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = '#fff3dc'; for (let i = 0; i < 8; i++) c.fillRect(i * 64 + 6, 18, 46, 9);
    c.fillStyle = '#31406e'; for (let i = 0; i < 16; i++) c.fillRect(i * 32 + 8, 118, 10, 14);
  });
  const std = (o) => patch(new THREE.MeshStandardMaterial(Object.assign({ envMap: cabin, envMapIntensity: 1 }, o)));
  const ext = (o) => new THREE.MeshStandardMaterial(Object.assign({ envMap: night, envMapIntensity: 3.2 }, o));
  const T = '/plane-assets/tex/';
  const grain = () => loadTex(T + 'plastic_normal.jpg', { data: true });
  const mottle = (seed, r) => { const t = noiseTex(256, [236, 236, 236], 34, seed); t.repeat.set(r, r); return t; };
  const NS2 = (v) => new THREE.Vector2(v, v);
  // ---- drawn features only (seams, grooves, grilles); the surface itself comes from scanned materials below
  const tx = (id, kind) => loadTex(T + id + '_' + kind + '.jpg', kind === 'color' ? {} : { data: true });
  // scanned material: colour, normal and roughness from one ambientCG asset. w = tiles per metre when mapped by position.
  const MEAN = {"carpet": [0.043, 0.043, 0.043], "diamondplate008a": [0.1477, 0.1567, 0.1779], "fabric019": [0.8722, 0.8722, 0.8722], "fabric023": [0.0249, 0.0528, 0.0931], "fabric031": [0.169, 0.1671, 0.1856], "fabric036": [0.4911, 0.4911, 0.4911], "fabric061": [0.266, 0.2457, 0.2285], "fabric066": [0.2313, 0.2227, 0.1719], "fabric082a": [0.4681, 0.4739, 0.4855], "fabric083": [0.1504, 0.1391, 0.1503], "leather038": [0.6544, 0.1555, 0.0289], "metal012": [0.6718, 0.7224, 0.7828], "metal027": [0.0273, 0.0262, 0.0356], "metal032": [0.2063, 0.2483, 0.2944], "metal038": [0.1169, 0.1204, 0.1229], "metal048b": [0.9632, 0.75, 0.3233], "metal049a": [0.9723, 0.9635, 0.9204], "metal050a": [0.926, 0.9431, 0.9345], "metal050b": [0.9139, 0.931, 0.9224], "paper001": [0.9092, 0.9008, 0.8841], "plastic012a": [0.0255, 0.0245, 0.0225], "plastic012b": [0.0238, 0.0227, 0.0209], "plastic013a": [0.8531, 0.8209, 0.813], "plastic013b": [0.8322, 0.8005, 0.7927], "plastic018a": [0.2093, 0.2093, 0.2093], "plastic018b": [0.1871, 0.1871, 0.1871], "rubber004": [0.0227, 0.0245, 0.0319], "wood092": [0.4328, 0.1712, 0.0494]};   // average linear colour of each scan, so a tint lands on the intended colour while the scan supplies the variation
  const pbr = (id, o = {}) => { const { w, rep, ns = 1, mapW = true, noColor, tint, rb = 0, ...rest } = o;
    const m = std(Object.assign({ roughness: 1, metalness: 0 }, noColor ? {} : { map: tx(id, 'color') }, { normalMap: tx(id, 'normal'), normalScale: NS2(ns), roughnessMap: tx(id, 'rough') }, rest));
    if (tint !== undefined) { const c = new THREE.Color(tint), mn = noColor ? [1, 1, 1] : MEAN[id]; m.color.setRGB(Math.min(8, c.r / mn[0]), Math.min(8, c.g / mn[1]), Math.min(8, c.b / mn[2])); }
    if (w) m.userData.world = { s: w, map: mapW && !noColor, rb }; else if (rep) for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.repeat.set(rep[0], rep[1]);
    return m; };
  // moulded panel: drawn seams on mesh UVs + scanned plastic roughness and pebble grain by position
  const panel = (featureTex, color, o = {}) => { const m = std(Object.assign({ map: featureTex, color, roughness: 1, normalMap: grain(1), normalScale: NS2(0.5), roughnessMap: tx('plastic013b', 'rough'), side: THREE.DoubleSide }, o)); m.userData.world = { s: 2.2, map: false }; return m; };
  const M = {
    env: { night, cabin, day },
    skin: ext({ color: 0xffffff, metalness: 0.3, roughness: 0.34 }),
    joint: ext({ color: 0x23262c, metalness: 0.2, roughness: 0.7, side: THREE.DoubleSide }),
    rivet: ext({ color: 0xd9dbde, metalness: 0.5, roughness: 0.35 }),
    tyre: ext({ color: 0x0c0c0d, metalness: 0, roughness: 0.9 }),
    fitting: ext({ color: 0x2a2c30, metalness: 0.6, roughness: 0.4 }),
    belly: ext({ color: 0xb9bec6, metalness: 0.3, roughness: 0.4 }),
    wing: ext({ color: 0xffffff, metalness: 0.55, roughness: 0.42, emissive: 0xffffff }),
    nacelle: ext({ color: 0xe6e8ec, metalness: 0.5, roughness: 0.3 }),
    fin: ext({ color: 0xffffff, metalness: 0.3, roughness: 0.35, emissive: 0xffffff }),
    glass: new THREE.MeshStandardMaterial({ color: 0x9fb6c8, metalness: 0.9, roughness: 0.05, envMap: cabin, envMapIntensity: 0.5, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false }),
    // ---- moulded and laminated panels
    wall: pbr('plastic013a', { w: 1.6, tint: 0xcbc7bc, normalMap: grain(1), ns: 0.5 }),
    kick: pbr('plastic018b', { w: 2, tint: 0x6f6d68, side: THREE.DoubleSide, normalMap: grain(1), ns: 0.6 }),
    ceiling: pbr('plastic013a', { w: 1.6, tint: 0xd6d3c8, side: THREE.DoubleSide, normalMap: grain(1), ns: 0.4 }),
    binDoor: pbr('plastic013b', { w: 1.3, tint: 0xc8c8c2, side: THREE.DoubleSide, normalMap: grain(1), ns: 0.35 }),
    bin: pbr('plastic013b', { w: 1.3, tint: 0xc2c2bc, side: THREE.DoubleSide, normalMap: grain(1), ns: 0.35 }),
    reveal: pbr('plastic013a', { w: 2, tint: 0xcfcbc1, side: THREE.DoubleSide }),
    laminate: pbr('fabric082a', { w: 2.5, tint: 0xc4bfb3, side: THREE.DoubleSide, ns: 0.6 }),              // woven-emboss decorative laminate
    lavWall: pbr('plastic013b', { w: 1.6, tint: 0xe2ddd0, side: THREE.DoubleSide, normalMap: grain(1), ns: 0.25 }),
    binIn: pbr('plastic018b', { w: 1.5, tint: 0x8b8a86, side: THREE.DoubleSide }),
    // ---- plastics
    plastic: pbr('plastic013a', { w: 2, tint: 0xcfccc4, normalMap: grain(1), ns: 0.3 }),                                 // tray tables
    white: pbr('plastic013a', { w: 2, tint: 0xf0efea }),
    seatShell: pbr('plastic018a', { w: 2.5, tint: 0xb0ab9f, normalMap: grain(1), ns: 0.45 }),
    greyPlastic: pbr('plastic018b', { w: 2, tint: 0x6f7480, normalMap: grain(1), ns: 0.45 }),
    darkPlastic: pbr('plastic012b', { w: 2.5, tint: 0x2a2c31 }),
    black: pbr('plastic012a', { w: 2.5, tint: 0x111216 }),
    red: pbr('plastic013b', { w: 3, tint: 0xb3261e }),
    vest: pbr('fabric061', { w: 5, tint: 0xe0a51a, noColor: true }),
    cockpitLiner: pbr('plastic018a', { w: 2, tint: 0x8c7b66, normalMap: grain(1), ns: 0.6 }),
    brown: pbr('plastic018a', { w: 2.5, tint: 0x6b4a35, normalMap: grain(1), ns: 0.45 }),
    brownDark: pbr('plastic012b', { w: 2.5, tint: 0x3a2a22 }),
    frame: pbr('metal027', { w: 3, tint: 0x22242a, metalness: 0.5, rb: 0.2, side: THREE.DoubleSide }),
    // ---- metals: each is a different scan and finish
    metal: pbr('metal012', { w: 2, metalness: 0.7, rb: 0.14 }),                              // brushed aluminium: galley structure, work decks
    aluScratched: pbr('metal050b', { w: 2.2, metalness: 0.7, rb: 0.32, tint: 0xc9ccd2 }),    // service-worn aluminium: carts, stowage doors
    aluClean: pbr('metal050a', { w: 3, metalness: 0.8, rb: 0.24, tint: 0xb4b7bd }),         // extruded aluminium: seat tracks, rails
    chrome: pbr('metal049a', { w: 3, metalness: 0.9, rb: 0.07, envMapIntensity: 1.4 }),      // polished: handles, taps, latches
    steel: pbr('metal038', { w: 2.5, metalness: 0.7, rb: 0.0, tint: 0xb4b8be, side: THREE.DoubleSide }),   // stainless: basins, bowls, oven fronts, jugs
    powder: pbr('metal027', { w: 3, metalness: 0.4, rb: 0.15, tint: 0x1b1c20 }),             // black powder coat: pedals
    frame747: pbr('metal032', { w: 3, metalness: 0.3, rb: 0.3, tint: 0xa8a8a4 }),            // painted seat frames
    brass: pbr('metal048b', { w: 4, metalness: 0.9, rb: 0.12 }),
    tread: pbr('diamondplate008a', { w: 3, metalness: 0.7, rb: 0.1, tint: 0x9aa0a8 }),       // tread plate: sills, stair nosings
    // ---- textiles and leather
    carpet: pbr('fabric023', { rep: [1, 1], tint: 0x2b3145, envMapIntensity: 0.15 }),
    fabricEco: pbr('fabric083', { rep: [3, 3], tint: 0xffffff, envMapIntensity: 0.2 }),
    fabricBiz: pbr('fabric061', { rep: [3, 3], tint: 0x6b6f7c, envMapIntensity: 0.2 }),
    jump: pbr('fabric061', { rep: [3, 3], tint: 0x1c2c4e }),
    curtain: pbr('fabric036', { rep: [1, 8], tint: 0x7f93c6, envMapIntensity: 0.25 }),
    blanket: pbr('fabric031', { rep: [2, 2], tint: 0x6f7da6, envMapIntensity: 0.1 }),
    pillow: pbr('fabric019', { rep: [2, 2], envMapIntensity: 0.15 }),
    belt: pbr('fabric066', { rep: [1, 6], tint: 0x3f424a }),
    sheepskin: pbr('fabric019', { rep: [3, 3], tint: 0x8a8b80, ns: 2.2, envMapIntensity: 0.1 }),
    leather: pbr('leather038', { rep: [2, 2], tint: 0xa9825a, envMapIntensity: 0.5 }),
    vinyl: pbr('rubber004', { w: 2, tint: 0x5e6470 }),
    wood: pbr('wood092', { w: 1.6, tint: 0x7a5236 }),
    paper: pbr('paper001', { rep: [1, 1] }),
    tieback: null,
    wash: new THREE.MeshBasicMaterial({ color: 0xffd9a8 }),
    sideWash: new THREE.MeshBasicMaterial({ color: 0x000000 }),
    std,
    washBlue: new THREE.MeshBasicMaterial({ color: 0x2a3d8a }),
    noise: noiseTex,
  };
  M.tieback = M.brass;
  { const ao = tx('metal012', 'color'); ao.channel = 1; ao.repeat.set(0.35, 0.35); M.skin.aoMap = ao; M.skin.aoMapIntensity = 0.9; M.skin.envMapIntensity *= 1.3; }   // scanned grime/wear variation on the paint
  // exterior paint: scanned gloss variation (smudges, fine scratches) over the livery
  for (const k of ['skin', 'wing', 'nacelle', 'belly', 'fin']) { const t = tx('plastic013b', 'rough'); if (k === 'skin') t.channel = 1; else t.repeat.set(5, 5); M[k].roughnessMap = t; M[k].roughness = 1.25; const n = tx('metal050b', 'normal'); if (k === 'skin') n.channel = 1; else n.repeat.set(5, 5); M[k].normalMap = n; M[k].normalScale = NS2(0.6); }
  M.fin.emissiveIntensity = 0; M.wing.emissiveIntensity = 0;
  return M;
}
