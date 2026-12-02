// YOKOCHO's surfaces: sixteen photographed ones as the layers of two texture arrays (colour; normal and roughness), and a plain one for painted things
import * as THREE from 'three';
export const LAYERS = ['asphalt', 'paving', 'wood_black', 'cedar', 'siding', 'hinoki', 'corrugated', 'iron', 'plaster', 'plaster_grey', 'concrete', 'tile', 'shutter', 'roof', 'metal', 'bamboo', 'plain'];
export const L = Object.fromEntries(LAYERS.map((n, i) => [n, i]));
// metres one repeat of each covers
export const TILE = { asphalt: 2.6, paving: 1.6, wood_black: 1.5, cedar: 1.8, siding: 1.5, hinoki: 1.4, corrugated: 1.6, iron: 1.5, plaster: 2.6, plaster_grey: 2.4, concrete: 3, tile: 1.3, shutter: 1.6, roof: 1.6, metal: 1.2, bamboo: 1.3, plain: 1 };

async function pixels(url, size) {
  const b = await createImageBitmap(await (await fetch(url)).blob(), { resizeWidth: size, resizeHeight: size, resizeQuality: 'high', colorSpaceConversion: 'none' });
  const c = new OffscreenCanvas(size, size).getContext('2d', { willReadFrequently: true }); c.drawImage(b, 0, 0); b.close?.(); return c.getImageData(0, 0, size, size).data;
}
function array(data, size, n, srgb, aniso) {
  const t = new THREE.DataArrayTexture(data, size, size, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
export async function surfaces(base, size, aniso, tick) {
  const n = LAYERS.length, col = new Uint8Array(size * size * 4 * n), nrm = new Uint8Array(size * size * 4 * n), S = size * size * 4;
  await Promise.all(LAYERS.map(async (name, i) => {
    if (name === 'plain') { for (let k = 0; k < S; k += 4) { col[i * S + k] = col[i * S + k + 1] = col[i * S + k + 2] = col[i * S + k + 3] = 255; nrm[i * S + k] = nrm[i * S + k + 1] = 128; nrm[i * S + k + 2] = 120; } return; }
    const [c, m] = await Promise.all([pixels(base + 'tex/' + name + '_c.jpg', size), pixels(base + 'tex/' + name + '_n.jpg', size)]); col.set(c, i * S); nrm.set(m, i * S); tick && tick();
  }));
  return { col: array(col, size, n, true, aniso), nrm: array(nrm, size, n, false, aniso) };
}
// the props' own pictures as one array; each model's picture a layer
export function propArray(images, size) {
  const n = Math.max(1, images.length), d = new Uint8Array(size * size * 4 * n), c = new OffscreenCanvas(size, size).getContext('2d', { willReadFrequently: true });
  images.forEach((im, i) => { c.clearRect(0, 0, size, size); c.drawImage(im, 0, 0, size, size); d.set(c.getImageData(0, 0, size, size).data, i * size * size * 4); });
  return array(d, size, n, true, 4);
}
