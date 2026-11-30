// the cart's side of Market St (owner, 30 Nov 2026: "on the side of the food cart should only be brick apartments and closed garages, bricks"): a row behind the pavement of brick apartment houses, closed garages and lengths of brick wall, each a block whose front is painted once from the photographed brick and shutters (windows, lintels, a cornice, a stoop and door, a fire escape; a second picture of the windows lit at night)
import * as THREE from 'three';
import { mat } from './ctx.js';
import { rng } from './tex.js';

// west to east, in the cart's metres: a apartments, g closed garages, w a brick wall
export const ROW = [['w', -64, -52], ['a', -52, -38], ['g', -38, -29], ['a', -29, -15], ['g', -15, -9.5], ['a', -9.5, 7], ['g', 7, 16], ['a', 16, 30], ['w', 30, 37], ['a', 37, 51], ['g', 51, 64]];
const PX = 48, GF = 3.5, FL = 3.05, DEEP = 9;   // points a metre, the ground floor's height, a floor's, how deep a block stands
const BRICKS = [['brick_red', '#b89a8c'], ['brick_brown', '#a89a90'], ['brick_orange', '#a08678'], ['brick_dark', '#b0a8a0'], ['brick_painted', '#9a9088']];
const img = (n) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = '/sushi-assets/tex/' + n + '.jpg'; });

export function buildBricks(parent, z0) {
  const group = new THREE.Group(); group.name = 'bricks'; parent.add(group);
  Promise.all(['brick_red', 'brick_brown', 'brick_orange', 'brick_dark', 'brick_painted', 'shutter', 'shutter_rust', 'concrete_dirty'].map(img)).then((L) => { const I = { brick_red: L[0], brick_brown: L[1], brick_orange: L[2], brick_dark: L[3], brick_painted: L[4], shutter: L[5], shutter_rust: L[6], concrete: L[7] };
    const tile = (g, im, x, y, w, h, m, tint) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); const s = m * PX; if (im) for (let yy = y; yy < y + h; yy += s) for (let xx = x; xx < x + w; xx += s) g.drawImage(im, xx, yy, s + 1, s + 1); else { g.fillStyle = '#7a5a4c'; g.fillRect(x, y, w, h); } if (tint) { g.globalCompositeOperation = 'multiply'; g.fillStyle = tint; g.fillRect(x, y, w, h); } g.restore(); };
    const grime = (g, w, h, R) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0.28)'); gr.addColorStop(0.12, 'rgba(0,0,0,0.05)'); gr.addColorStop(0.8, 'rgba(0,0,0,0.08)'); gr.addColorStop(1, 'rgba(0,0,0,0.42)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) { const x = R() * w, y = R() * h * 0.7, l = 40 + R() * 260; const s = g.createLinearGradient(0, y, 0, y + l); s.addColorStop(0, 'rgba(10,8,6,0.22)'); s.addColorStop(1, 'rgba(10,8,6,0)'); g.fillStyle = s; g.fillRect(x, y, 3 + R() * 9, l); } };
    const make = (w, h) => { const a = document.createElement('canvas'), b = document.createElement('canvas'); a.width = b.width = Math.round(w * PX); a.height = b.height = Math.round(h * PX); const g = a.getContext('2d'), e = b.getContext('2d'); e.fillStyle = '#000'; e.fillRect(0, 0, b.width, b.height); return { a, b, g, e }; };
    const block = (x0, x1, h, C, side) => { C.e.globalCompositeOperation = 'lighter'; C.e.globalAlpha = 0.2; C.e.drawImage(C.a, 0, 0); C.e.globalAlpha = 1; C.e.globalCompositeOperation = 'source-over';   // (the street's own light on the brick, as the market's fronts carry theirs)
      const w = x1 - x0, tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
      const front = mat({ map: tex(C.a), roughness: 0.95 }); front.emissive = new THREE.Color(0xffffff); front.emissiveMap = tex(C.b); front.emissiveIntensity = 0.85;
      const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), front); f.rotation.y = Math.PI; f.position.set((x0 + x1) / 2, h / 2, z0); group.add(f);
      const body = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, h - 0.02, DEEP), side); body.position.set((x0 + x1) / 2, h / 2, z0 + DEEP / 2 + 0.01); group.add(body);
      for (const o of [f, body]) { o.castShadow = false; o.receiveShadow = true; o.userData.nopick = true; o.userData.keep = true; } };
    const sideM = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); tile(g, I.brick_dark, 0, 0, 256, 256, 256 / PX, '#6a625c'); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 4); return mat({ map: t, roughness: 1 }); })();
    ROW.forEach(([k, x0, x1], n) => { const R = rng(31 + n * 7), w = x1 - x0, W = w * PX, pick = (a) => a[(R() * a.length) | 0];
      if (k === 'a') {   // an apartment house: four to six floors over a raised ground floor, a stoop to its door, a fire escape down its front
        const floors = 4 + ((R() * 3) | 0), h = GF + floors * FL + 1.1, H = h * PX, C = make(w, h), g = C.g, e = C.e, [bn, tint] = pick(BRICKS), y0 = (m) => H - m * PX;
        tile(g, I[bn], 0, 0, W, H, 1.7, tint); const stone = pick(['#8c867a', '#7a7468', '#9a9282']), trim = pick(['#2a2622', '#3a2a22', '#22262a', '#4a4238']);
        g.fillStyle = stone; g.fillRect(0, y0(0.55), W, 0.55 * PX); g.fillRect(0, y0(GF) - 6, W, 12);   // the water table and the band over the ground floor
        // the cornice: a deep dark shelf on brackets
        g.fillStyle = trim; g.fillRect(0, 0, W, 0.75 * PX); g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, 0.75 * PX, W, 8); g.fillStyle = 'rgba(255,255,255,0.08)'; for (let x = 6; x < W; x += 22) g.fillRect(x, 0.32 * PX, 10, 0.4 * PX);
        const cols = Math.max(3, Math.round(w / 2.6)), cw = W / cols, ww = 1.05 * PX, wh = 1.75 * PX, door = (R() * cols) | 0;
        const win = (cx, top, hh, lit) => { const x = cx - ww / 2; g.fillStyle = stone; g.fillRect(x - 5, top - 9, ww + 10, 9); g.fillRect(x - 6, top + hh, ww + 12, 7);   // lintel and sill
          g.fillStyle = trim; g.fillRect(x, top, ww, hh); g.fillStyle = lit ? '#3a3020' : '#0b0e14'; g.fillRect(x + 3, top + 3, ww - 6, hh - 6); g.fillStyle = trim; g.fillRect(x, top + hh / 2 - 2, ww, 4); g.fillRect(cx - 1.5, top, 3, hh);
          if (lit) { const c = pick(['#ffcf7a', '#ffd9a0', '#f2c06a', '#cfe0ff', '#ffb46a']); e.fillStyle = c; e.globalAlpha = 0.55 + R() * 0.4; e.fillRect(x + 3, top + 3, ww - 6, hh - 6); e.globalAlpha = 1; e.fillStyle = '#000'; e.fillRect(x, top + hh / 2 - 2, ww, 4); e.fillRect(cx - 1.5, top, 3, hh); if (R() < 0.6) { e.fillStyle = 'rgba(0,0,0,0.45)'; e.fillRect(x + 3, top + 3, (ww - 6) * (0.25 + R() * 0.3), hh - 6); } }
          else if (R() < 0.5) { g.fillStyle = 'rgba(200,196,180,0.16)'; g.fillRect(x + 3, top + 3, ww - 6, (hh - 6) * (0.3 + R() * 0.5)); }   // a blind half down
          if (R() < 0.12) { g.fillStyle = '#8a8c88'; g.fillRect(x + 6, top + hh - 0.42 * PX, ww - 12, 0.42 * PX); g.fillStyle = '#3a3c3a'; for (let i = 0; i < 5; i++) g.fillRect(x + 8, top + hh - 0.38 * PX + i * 4, ww - 16, 1.5); } };   // an air conditioner in the sash
        for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) win((c + 0.5) * cw, y0(GF + f * FL + 0.75) - wh, wh, R() < 0.28);
        for (let c = 0; c < cols; c++) { const cx = (c + 0.5) * cw; if (c === door) {   // the stoop: steps, railings, a panelled door under a lit transom
            const dw = 1.15 * PX, dh = 2.3 * PX, top = y0(1.0) - dh; g.fillStyle = stone; g.fillRect(cx - dw / 2 - 10, top - 14, dw + 20, dh + 14); g.fillStyle = pick(['#3a1a14', '#16281c', '#1a2030', '#2a2420']); g.fillRect(cx - dw / 2, top, dw, dh); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(cx - dw / 2 + 8, top + 0.55 * PX, dw - 16, dh - 0.7 * PX);
            g.fillStyle = '#3a3020'; g.fillRect(cx - dw / 2 + 4, top + 4, dw - 8, 0.4 * PX); e.fillStyle = '#ffd08a'; e.globalAlpha = 0.8; e.fillRect(cx - dw / 2 + 4, top + 4, dw - 8, 0.4 * PX); e.globalAlpha = 1;
            for (let s = 0; s < 5; s++) { g.fillStyle = s % 2 ? '#6e685e' : '#807a6e'; g.fillRect(cx - dw / 2 - 16 - s * 3, y0(1.0 - s * 0.2), dw + 32 + s * 6, 0.2 * PX); } g.strokeStyle = '#141414'; g.lineWidth = 4; for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(cx + sx * (dw / 2 + 14), y0(1.9)); g.lineTo(cx + sx * (dw / 2 + 26), y0(0.9)); g.stroke(); } }
          else { win(cx, y0(GF - 0.5), 1.55 * PX, R() < 0.2); g.strokeStyle = '#161616'; g.lineWidth = 2; for (let i = 1; i < 6; i++) { const x = cx - ww / 2 + (i * ww) / 6; g.beginPath(); g.moveTo(x, y0(GF - 0.5)); g.lineTo(x, y0(GF - 0.5) + 1.55 * PX); g.stroke(); } } }   // barred windows either side
        // the fire escape: a balcony at each floor across two windows, ladders between, a drop ladder to the first
        { const c0 = door === 0 ? 1 : 0, xa = (c0 + 0.5) * cw - ww / 2 - 14, xb = (c0 + 1.5) * cw + ww / 2 + 14; g.strokeStyle = '#0c0c0c'; g.fillStyle = '#0c0c0c';
          for (let f = 0; f < floors; f++) { const yb = y0(GF + f * FL + 0.7); g.fillRect(xa, yb, xb - xa, 5); g.lineWidth = 2; g.strokeRect(xa, yb - 0.85 * PX, xb - xa, 0.85 * PX); for (let x = xa + 8; x < xb; x += 9) { g.beginPath(); g.moveTo(x, yb - 0.85 * PX); g.lineTo(x, yb); g.stroke(); }
            g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(xa + 10, yb + 5, xb - xa, 14); g.fillStyle = '#0c0c0c';
            if (f < floors - 1) { g.lineWidth = 3; const lx = f % 2 ? xa + 20 : xb - 20, tx = f % 2 ? xa + 70 : xb - 70; for (const o of [0, 16]) { g.beginPath(); g.moveTo(lx + o, yb); g.lineTo(tx + o, yb - FL * PX); g.stroke(); } g.lineWidth = 2; for (let i = 1; i < 10; i++) { const t = i / 10; g.beginPath(); g.moveTo(lx + (tx - lx) * t, yb - FL * PX * t); g.lineTo(lx + 16 + (tx - lx) * t, yb - FL * PX * t); g.stroke(); } } }
          g.lineWidth = 3; for (const o of [0, 14]) { g.beginPath(); g.moveTo(xa + 30 + o, y0(GF + 0.7)); g.lineTo(xa + 30 + o, y0(GF - 1.3)); g.stroke(); } }
        grime(g, W, H, R); block(x0, x1, h, C, sideM); }
      else if (k === 'g') {   // closed garages: a low brick building, a row of rolled-down shutters, a steel door
        const h = 4.7, H = h * PX, C = make(w, h), g = C.g, [bn, tint] = pick(BRICKS), n2 = Math.max(1, Math.floor((w - 1.4) / 3.3)), sw = 2.9 * PX, sh = 3.0 * PX, gap = (W - 1.2 * PX - n2 * sw) / (n2 + 1);
        tile(g, I[bn], 0, 0, W, H, 1.7, tint); g.fillStyle = '#6e6a62'; g.fillRect(0, 0, W, 0.28 * PX); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(0, 0.28 * PX, W, 6);
        for (let i = 0; i < n2; i++) { const x = gap + i * (sw + gap), y = H - sh, col = pick(['#8a8e90', '#5a6a5c', '#6a5a4a', '#4a5a6e', '#7a7a72']); g.fillStyle = '#77736a'; g.fillRect(x - 10, y - 0.32 * PX, sw + 20, 0.32 * PX); tile(g, R() < 0.4 ? I.shutter_rust : I.shutter, x, y, sw, sh, 1.5, col); g.strokeStyle = '#141414'; g.lineWidth = 5; g.strokeRect(x, y, sw, sh); g.fillStyle = '#1a1a1a'; g.fillRect(x + sw / 2 - 12, H - 16, 24, 10);
          if (R() < 0.5) { g.save(); g.fillStyle = 'rgba(235,230,210,0.75)'; g.font = `bold ${Math.round(0.26 * PX)}px Arial, sans-serif`; g.textAlign = 'center'; g.fillText(pick(['NO PARKING', 'ACTIVE DRIVEWAY', 'KEEP CLEAR', 'NO STANDING']), x + sw / 2, y + sh * 0.42); g.restore(); } }
        { const x = W - 1.15 * PX, y = H - 2.15 * PX; g.fillStyle = '#3c4044'; g.fillRect(x, y, 0.95 * PX, 2.15 * PX); g.strokeStyle = '#141414'; g.lineWidth = 4; g.strokeRect(x, y, 0.95 * PX, 2.15 * PX); g.fillStyle = '#b8b0a0'; g.fillRect(x + 0.72 * PX, y + 1.05 * PX, 8, 14);
          g.fillStyle = '#2a2a2a'; g.fillRect(x + 0.2 * PX, y - 0.5 * PX, 0.5 * PX, 0.22 * PX); C.e.fillStyle = '#ffb060'; C.e.globalAlpha = 0.9; C.e.fillRect(x + 0.26 * PX, y - 0.32 * PX, 0.38 * PX, 0.08 * PX); C.e.globalAlpha = 1; }   // a caged bulb over the door
        grime(g, W, H, R); block(x0, x1, h, C, sideM); }
      else {   // a length of brick wall with its coping and a sheet-steel gate
        const h = 3.3, H = h * PX, C = make(w, h), g = C.g; tile(g, I.brick_dark, 0, 0, W, H, 1.7, '#a8a098'); g.fillStyle = '#6e6a62'; g.fillRect(0, 0, W, 0.2 * PX); for (let x = 3.5 * PX; x < W; x += 4.5 * PX) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x, 0.2 * PX, 0.5 * PX, H); }
        { const gw = 2.6 * PX, x = W * 0.5 - gw / 2, y = H - 2.7 * PX; tile(g, I.shutter_rust, x, y, gw, 2.7 * PX, 1.6, '#6a625a'); g.strokeStyle = '#141414'; g.lineWidth = 5; g.strokeRect(x, y, gw, 2.7 * PX); g.beginPath(); g.moveTo(x + gw / 2, y); g.lineTo(x + gw / 2, H); g.stroke(); }
        grime(g, W, H, R); block(x0, x1, h, C, sideM); } }); });
  return group;
}
