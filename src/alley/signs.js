// YOKOCHO's signs, lanterns, paper doors, windows and notices: drawn once into one picture (the atlas), each a named rectangle of it
const FONT = { brush: 'ybrush', fat: 'yfat', round: 'yround', mincho: 'ymincho' };
export async function fonts(base) {
  await Promise.all(Object.entries(FONT).map(async ([k, fam]) => { try { const f = new FontFace(fam, 'url(' + base + 'font/' + k + '.woff2)'); await f.load(); document.fonts.add(f); } catch (e) { console.warn('font', k, e); } }));
}
const rng = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const lin = (h) => { const n = parseInt(h.slice(1), 16), f = (v) => Math.pow(v / 255, 2.2); return [f(n >> 16), f(n >> 8 & 255), f(n & 255)]; };
const ff = (f, px) => '900 ' + px + 'px ' + (FONT[f] || f) + ', "Noto Sans CJK JP", "Hiragino Sans", sans-serif';

// vertical signs: text, font, face, ink
const V = [['ラーメン', 'round', '#f4f1e6', '#16130f'], ['居酒屋', 'brush', '#ecd9a0', '#231208'], ['焼鳥', 'brush', '#b8171c', '#fff1cc'], ['酒', 'brush', '#f3ead6', '#121212'], ['スナック小春', 'round', '#c8408f', '#ffffff'],
  ['中華そば', 'fat', '#f6d21c', '#c1121f'], ['寿司', 'mincho', '#f5f3ea', '#0c2a55'], ['おでん', 'brush', '#f1e2b8', '#5a1a0a'], ['カラオケ', 'fat', '#18a2cb', '#ffffff'], ['麻雀', 'mincho', '#1e8243', '#ffffff'],
  ['大衆酒場', 'fat', '#f3efe0', '#b3161b'], ['もつ焼', 'brush', '#2a1a12', '#f6c65a'], ['喫茶夜汽車', 'round', '#5b3a1e', '#ffe9b0'], ['バー月', 'mincho', '#101828', '#9fd0ff'], ['餃子', 'fat', '#ffffff', '#d21414'],
  ['天ぷら', 'brush', '#efe6cf', '#222222'], ['串カツ', 'fat', '#ffd23a', '#222222'], ['そばうどん', 'brush', '#f1ece0', '#1b3a1b'], ['旅館', 'mincho', '#eeeeee', '#333333'], ['質', 'fat', '#ffe04a', '#bb0000'],
  ['薬', 'fat', '#e8f6ee', '#0a7a3c'], ['炭火焼', 'brush', '#1a1210', '#ff7a3a'], ['立呑み', 'round', '#fff5dc', '#a01818'], ['鮨銀次', 'mincho', '#f6f3ea', '#222222'], ['ホルモン', 'fat', '#d9261c', '#fff6c8'], ['珈琲', 'mincho', '#3a2416', '#f2d9a6']];
const HB = [['大衆酒場たぬき', 'fat', '#f3efe0', '#b3161b'], ['らーめん松', 'brush', '#b8171c', '#fff1cc'], ['居酒屋あかり', 'brush', '#ecd9a0', '#231208'], ['やきとり千鳥', 'round', '#fff5dc', '#a01818'], ['スナック梅乃', 'round', '#3b1d4a', '#ff9be0'],
  ['そば処月の家', 'mincho', '#f1ece0', '#1b3a1b'], ['おでん小春', 'brush', '#f1e2b8', '#5a1a0a'], ['中華そば銀次', 'fat', '#f6d21c', '#c1121f'], ['酒処灯', 'mincho', '#201612', '#ffd9a0'], ['喫茶夜汽車', 'round', '#5b3a1e', '#ffe9b0']];
const LAN = [['ラーメン', '#d5281e', '#111'], ['焼鳥', '#d5281e', '#111'], ['酒', '#f2e6cc', '#111'], ['おでん', '#d5281e', '#111'], ['居酒屋', '#f2e6cc', '#a01010'], ['祭', '#f2e6cc', '#c01010'], ['営業中', '#d5281e', '#fff'], ['そば', '#f2e6cc', '#111']];
const NOR = [['ラーメン', '#f1ead8', '#b8171c'], ['酒', '#1c2f5e', '#f1ead8'], ['そば', '#f1ead8', '#1c2f5e'], ['湯', '#7a1a14', '#f1ead8'], ['やきとり', '#2a2420', '#e9c46a'], ['おでん', '#1c2f5e', '#f1ead8']];
const RND = [['酒', '#f6f4ec', '#111'], ['湯', '#f6f4ec', '#b01010'], ['麺', '#f6d21c', '#111'], ['氷', '#e8f4ff', '#1040a0']];
const STD = [['営業中', 'fat', '#f6f4ec', '#c01818'], ['生ビール', 'fat', '#ffd23a', '#222'], ['定食', 'brush', '#f1e2b8', '#402010'], ['ハイボール', 'round', '#1c2f5e', '#ffe9a0'], ['ラーメン', 'fat', '#d9261c', '#ffffff']];
const NEON = [['BAR', '#ff4fa8'], ['OPEN', '#48e0ff'], ['スナック', '#ff5a4a'], ['カラオケ', '#7dff6a'], ['酒', '#ffb347']];
const POST = ['アルバイト募集', '火の用心', '冷やし中華', '生ビール', '本日休業', '忘年会', '餃子定食', '焼酎', '禁煙', '防犯'];

function vtext(c, s, x, y, w, h, f, col) {
  const n = s.length, px = Math.min(w * 0.86, h / n * 0.94); c.font = ff(f, px); c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let i = 0; i < n; i++) { const cy = y + (i + 0.5) * h / n; if (s[i] === 'ー') { c.save(); c.translate(x + w / 2, cy); c.rotate(Math.PI / 2); c.scale(1, -1); c.fillText(s[i], 0, 0); c.restore(); } else c.fillText(s[i], x + w / 2, cy + px * 0.03); }
}
function htext(c, s, x, y, w, h, f, col) { const px = Math.min(h * 0.8, w / s.length * 0.96); c.font = ff(f, px); c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x + w / 2, y + h / 2 + px * 0.03, w * 0.96); }
function grime(c, x, y, w, h, r, k) {
  for (let i = 0; i < 14 * k; i++) { const gx = x + r() * w, gy = y + r() * h, gr = (0.05 + r() * 0.25) * Math.min(w, h), g = c.createRadialGradient(gx, gy, 0, gx, gy, gr); g.addColorStop(0, 'rgba(20,14,8,' + (0.05 + r() * 0.1) + ')'); g.addColorStop(1, 'rgba(20,14,8,0)'); c.fillStyle = g; c.fillRect(x, y, w, h); }
  for (let i = 0; i < 10 * k; i++) { const gx = x + r() * w, len = (0.15 + r() * 0.6) * h, g = c.createLinearGradient(0, y, 0, y + len); g.addColorStop(0, 'rgba(30,20,10,' + (0.08 + r() * 0.14) + ')'); g.addColorStop(1, 'rgba(30,20,10,0)'); c.fillStyle = g; c.fillRect(gx, y, 1 + r() * 3, len); }
}
// a lit box: brighter over its tubes, dim at the edges, a dark metal frame
function lightbox(c, x, y, w, h, bg, r, fr = 0.035) {
  c.fillStyle = bg; c.fillRect(x, y, w, h);
  const vert = h > w, g = vert ? c.createLinearGradient(x, 0, x + w, 0) : c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(0,0,0,.34)'); g.addColorStop(0.3, 'rgba(255,255,255,.1)'); g.addColorStop(0.7, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(0,0,0,.34)'); c.fillStyle = g; c.fillRect(x, y, w, h);
  const g2 = vert ? c.createLinearGradient(0, y, 0, y + h) : c.createLinearGradient(x, 0, x + w, 0); g2.addColorStop(0, 'rgba(0,0,0,.3)'); g2.addColorStop(0.12, 'rgba(0,0,0,0)'); g2.addColorStop(0.88, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(0,0,0,.3)'); c.fillStyle = g2; c.fillRect(x, y, w, h);
  grime(c, x, y, w, h, r, 1);
  const t = Math.max(3, Math.min(w, h) * fr); c.fillStyle = '#0b0a09'; c.fillRect(x, y, w, t); c.fillRect(x, y + h - t, w, t); c.fillRect(x, y, t, h); c.fillRect(x + w - t, y, t, h); return t;
}
function paper(c, x, y, w, h, r, warm) {
  const g = c.createRadialGradient(x + w * (0.3 + r() * 0.4), y + h * (0.35 + r() * 0.3), 0, x + w / 2, y + h / 2, Math.max(w, h) * 0.8);
  if (warm) { g.addColorStop(0, '#fff0c4'); g.addColorStop(0.5, '#f3c779'); g.addColorStop(1, '#a8672a'); } else { g.addColorStop(0, '#f1ffee'); g.addColorStop(0.5, '#bfe6c8'); g.addColorStop(1, '#5d8f7c'); }
  c.fillStyle = g; c.fillRect(x, y, w, h);
}
function blob(c, x, y, w, h, r) {   // something standing behind the paper
  c.save(); c.filter = 'blur(' + Math.round(w * 0.03) + 'px)'; c.fillStyle = 'rgba(60,30,10,.35)';
  for (let i = 0; i < 3; i++) { const bx = x + r() * w, bw = w * (0.08 + r() * 0.14), bh = h * (0.2 + r() * 0.4); c.fillRect(bx, y + h - bh, bw, bh); }
  c.restore();
}
function lattice(c, x, y, w, h, nx, ny, t, col) { c.fillStyle = col; for (let i = 0; i <= nx; i++) c.fillRect(Math.round(x + (w - t) * i / nx), y, t, h); for (let j = 0; j <= ny; j++) c.fillRect(x, Math.round(y + (h - t) * j / ny), w, t); }

export function makeAtlas(scale = 1) {
  const items = [], R = {}, col = {}, list = { v: [], h: [], lantern: [], noren: [], round: [], stand: [], neon: [], poster: [], shoji: [], sdoor: [], win: [], dark: [], vend: [], menu: [], misc: [] };
  const add = (kind, name, w, h, draw, c) => { items.push({ name, w: Math.round(w * scale), h: Math.round(h * scale), draw }); list[kind].push(name); if (c) col[name] = c; };
  const r = rng(77);
  V.forEach(([s, f, bg, fg], i) => add('v', 'v' + i, 150, s.length <= 2 ? 440 : s.length <= 4 ? 620 : 760, (c, x, y, w, h) => { const t = lightbox(c, x, y, w, h, bg, r); vtext(c, s, x + t * 2, y + t * 3, w - t * 4, h - t * 6, f, fg); }, lin(bg).map((v, k) => Math.max(v, lin(fg)[k] * 0.35))));
  HB.forEach(([s, f, bg, fg], i) => add('h', 'h' + i, 620, 150, (c, x, y, w, h) => { const t = lightbox(c, x, y, w, h, bg, r); htext(c, s, x + t * 3, y + t * 2, w - t * 6, h - t * 4, f, fg); }, lin(bg).map((v, k) => Math.max(v, lin(fg)[k] * 0.35))));
  LAN.forEach(([s, bg, fg], i) => add('lantern', 'l' + i, 384, 300, (c, x, y, w, h) => {
    c.fillStyle = bg; c.fillRect(x, y, w, h); const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(0.4, 'rgba(255,220,150,.28)'); g.addColorStop(0.62, 'rgba(255,220,150,.28)'); g.addColorStop(1, 'rgba(0,0,0,.5)'); c.fillStyle = g; c.fillRect(x, y, w, h);
    c.fillStyle = 'rgba(0,0,0,.2)'; for (let j = 1; j < 16; j++) c.fillRect(x, y + Math.round(h * j / 16), w, 2);
    for (let k = 0; k < 2; k++) vtext(c, s, x + w * (0.11 + k * 0.5), y + h * 0.14, w * 0.28, h * 0.72, 'brush', fg);
  }, lin(bg)));
  NOR.forEach(([s, bg, fg], i) => add('noren', 'n' + i, 560, 200, (c, x, y, w, h) => {
    c.fillStyle = bg; c.fillRect(x, y, w, h); grime(c, x, y, w, h, r, 1.5); const n = s.length <= 2 ? 3 : s.length;
    for (let k = 0; k < n; k++) { const ch = s.length <= 2 ? (k === 1 ? s : '') : s[k]; if (ch) htext(c, ch, x + w * k / n, y + h * 0.1, w / n, h * 0.8, 'brush', fg); }
    c.clearRect(x, y + h * 0.985, w, h * 0.02); for (let k = 1; k < n; k++) c.clearRect(x + Math.round(w * k / n) - 2, y + h * 0.32, 4, h * 0.7);
    const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(0.25, 'rgba(0,0,0,0)'); c.fillStyle = g; c.globalCompositeOperation = 'source-atop'; c.fillRect(x, y, w, h); c.globalCompositeOperation = 'source-over';
  }, lin(bg)));
  RND.forEach(([s, bg, fg], i) => add('round', 'r' + i, 256, 256, (c, x, y, w, h) => {
    c.save(); c.beginPath(); c.arc(x + w / 2, y + h / 2, w / 2 - 1, 0, 7); c.clip(); c.fillStyle = bg; c.fillRect(x, y, w, h); const g = c.createRadialGradient(x + w / 2, y + h / 2, w * 0.2, x + w / 2, y + h / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(0,0,0,.3)'); c.fillStyle = g; c.fillRect(x, y, w, h); grime(c, x, y, w, h, r, 0.6);
    htext(c, s, x + w * 0.18, y + h * 0.18, w * 0.64, h * 0.64, 'brush', fg); c.restore(); c.strokeStyle = '#0b0a09'; c.lineWidth = w * 0.045; c.beginPath(); c.arc(x + w / 2, y + h / 2, w / 2 - w * 0.03, 0, 7); c.stroke();
  }, lin(bg)));
  STD.forEach(([s, f, bg, fg], i) => add('stand', 's' + i, 150, 380, (c, x, y, w, h) => { const t = lightbox(c, x, y, w, h, bg, r, 0.05); vtext(c, s, x + t * 2, y + t * 2, w - t * 4, h - t * 4, f, fg); }, lin(bg)));
  NEON.forEach(([s, cl], i) => add('neon', 'e' + i, s.length * 110 + 60, 170, (c, x, y, w, h) => {
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); const px = Math.min(h * 0.62, (w - 40) / s.length * 0.95); c.font = ff('round', px); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    for (const [blur, lw, a, sc] of [[26, 10, 0.55, cl], [10, 7, 0.9, cl], [0, 3, 1, '#ffffff']]) { c.shadowColor = cl; c.shadowBlur = blur; c.strokeStyle = sc; c.globalAlpha = a; c.lineWidth = lw; c.strokeText(s, x + w / 2, y + h / 2); }
    c.restore();
  }, lin(cl)));
  POST.forEach((s, i) => add('poster', 'p' + i, 180, 250, (c, x, y, w, h) => {
    const bg = ['#e9e2cf', '#f4efe2', '#d8cfae', '#e6d2c8', '#cfd9dd'][i % 5], fg = ['#b8171c', '#151515', '#0c2a55', '#151515', '#a01818'][i % 5]; c.fillStyle = bg; c.fillRect(x, y, w, h); grime(c, x, y, w, h, r, 2);
    vtext(c, s, x + w * 0.55, y + h * 0.06, w * 0.36, h * 0.88, i % 2 ? 'brush' : 'fat', fg); c.fillStyle = 'rgba(20,20,20,.55)'; for (let k = 0; k < 4; k++) c.fillRect(x + w * (0.1 + k * 0.1), y + h * 0.1, 3, h * (0.4 + r() * 0.4));
    c.strokeStyle = fg; c.lineWidth = 3; c.strokeRect(x + 6, y + 6, w - 12, h - 12);
  }));
  for (let i = 0; i < 4; i++) add('sdoor', 'sd' + i, 520, 600, (c, x, y, w, h) => {   // a pair of sliding lattice doors, lit from inside
    paper(c, x, y, w, h, r, true); blob(c, x, y, w, h, r); const k = '#17100b';
    if (i === 3) { c.fillStyle = '#2a1b12'; c.fillRect(x, y + h * 0.62, w, h * 0.38); c.fillStyle = 'rgba(0,0,0,.25)'; for (let j = 0; j < 14; j++) c.fillRect(x + w * j / 14, y + h * 0.62, 2, h * 0.38); }
    for (let d = 0; d < 2; d++) { const dx = x + d * w / 2, dw = w / 2; lattice(c, dx, y, dw, h, i === 1 ? 14 : 4, i === 2 ? 3 : i === 1 ? 2 : 6, 5, k); c.fillStyle = k; c.fillRect(dx, y, 14, h); c.fillRect(dx + dw - 14, y, 14, h); c.fillRect(dx, y, dw, 16); c.fillRect(dx, y + h - 26, dw, 26); }
  }, lin('#f3c779'));
  for (let i = 0; i < 4; i++) add('shoji', 'sh' + i, 360, 280, (c, x, y, w, h) => { paper(c, x, y, w, h, r, true); blob(c, x, y, w, h, r); lattice(c, x, y, w, h, i < 2 ? 6 : 12, i % 2 ? 3 : 4, 4, '#17100b'); c.fillStyle = '#17100b'; c.fillRect(x + w / 2 - 6, y, 12, h); }, lin('#f3c779'));
  for (let i = 0; i < 6; i++) add('win', 'w' + i, 340, 280, (c, x, y, w, h) => {   // an upper window with the light on
    const warm = i % 3 !== 2; paper(c, x, y, w, h, r, warm); if (i % 2) { c.fillStyle = warm ? 'rgba(120,60,20,.5)' : 'rgba(40,80,70,.45)'; const cw = w * (0.2 + r() * 0.25); c.fillRect(x, y, cw, h); c.fillRect(x + w - cw * 0.7, y, cw * 0.7, h); c.fillStyle = 'rgba(0,0,0,.14)'; for (let j = 0; j < 9; j++) c.fillRect(x + cw * j / 9, y, 2, h); }
    blob(c, x, y, w, h, r); c.fillStyle = 'rgba(255,255,255,.08)'; for (let j = 0; j < h; j += 5) c.fillRect(x, y + j, w, 2);
    c.fillStyle = '#3d4144'; c.fillRect(x + w / 2 - 5, y, 10, h); c.fillRect(x, y, w, 7); c.fillRect(x, y + h - 9, w, 9); c.fillRect(x, y, 7, h); c.fillRect(x + w - 7, y, 7, h); grime(c, x, y, w, h, r, 0.8);
  }, lin(i % 3 !== 2 ? '#f3c779' : '#bfe6c8'));
  for (let i = 0; i < 3; i++) add('dark', 'd' + i, 340, 280, (c, x, y, w, h) => {
    const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#10161b'); g.addColorStop(0.5, '#1c262c'); g.addColorStop(1, '#0a0e12'); c.fillStyle = g; c.fillRect(x, y, w, h);
    if (i) { c.fillStyle = 'rgba(150,160,150,.12)'; c.fillRect(x, y, w * (0.3 + r() * 0.3), h); } c.fillStyle = '#34383b'; c.fillRect(x + w / 2 - 5, y, 10, h); c.fillRect(x, y, w, 7); c.fillRect(x, y + h - 9, w, 9); c.fillRect(x, y, 7, h); c.fillRect(x + w - 7, y, 7, h);
  });
  for (let i = 0; i < 2; i++) add('vend', 'vd' + i, 300, 540, (c, x, y, w, h) => {
    c.fillStyle = i ? '#c8201c' : '#e9eef2'; c.fillRect(x, y, w, h); c.fillStyle = '#f6fbff'; c.fillRect(x + 16, y + 20, w - 32, h * 0.56); const cols = ['#d22', '#fa2', '#2a6', '#27c', '#eee', '#531', '#e5c', '#1ab'];
    for (let j = 0; j < 3; j++) { for (let k = 0; k < 7; k++) { c.fillStyle = cols[Math.floor(r() * cols.length)]; const bx = x + 26 + k * (w - 52) / 7, by = y + 30 + j * h * 0.18; c.fillRect(bx, by, (w - 52) / 7 - 6, h * 0.11); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(bx, by + h * 0.035, (w - 52) / 7 - 6, h * 0.02); c.fillStyle = k % 3 ? '#1a4fd0' : '#d01a1a'; c.fillRect(bx + 2, by + h * 0.125, (w - 52) / 7 - 10, h * 0.018); } c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x + 16, y + 30 + j * h * 0.18 + h * 0.15, w - 32, 3); }
    c.fillStyle = i ? '#8e1512' : '#b9c2c9'; c.fillRect(x + 16, y + h * 0.62, w - 32, h * 0.34); c.fillStyle = '#0c0c0c'; c.fillRect(x + w * 0.2, y + h * 0.84, w * 0.6, h * 0.08); c.fillRect(x + w * 0.7, y + h * 0.66, w * 0.14, h * 0.1); htext(c, i ? 'つめた〜い' : 'あったか〜い', x + 20, y + h * 0.64, w * 0.5, h * 0.07, 'round', i ? '#fff' : '#d22'); grime(c, x, y, w, h, r, 1);
  }, lin('#e9f4ff'));
  for (let i = 0; i < 3; i++) add('menu', 'm' + i, 300, 220, (c, x, y, w, h) => {   // a lit menu case
    const t = lightbox(c, x, y, w, h, '#f6efd9', r, 0.03), it = ['ラーメン', '餃子', '焼鳥', '生ビール', 'おでん', '定食', '焼酎', 'そば'];
    for (let k = 0; k < 6; k++) vtext(c, it[(k + i * 3) % it.length], x + w - t * 3 - (k + 1) * (w - t * 6) / 6, y + t * 3, (w - t * 6) / 6 * 0.6, h * 0.62, 'brush', k ? '#201410' : '#b8171c');
    c.fillStyle = '#b8171c'; for (let k = 0; k < 6; k++) c.fillRect(x + t * 3 + k * (w - t * 6) / 6 + 6, y + h * 0.76, (w - t * 6) / 6 - 12, h * 0.1);
  }, lin('#f6efd9'));

  add('misc', 'white', 16, 16, (c, x, y, w, h) => { c.fillStyle = '#fff'; c.fillRect(x, y, w, h); });
  items.sort((a, b) => b.h - a.h); const W = Math.round(4096 * Math.min(1, scale * 1.0001)), P = 4; let x = P, y = P, row = 0;
  for (const it of items) { if (x + it.w + P > W) { x = P; y += row + P; row = 0; } it.x = x; it.y = y; x += it.w + P; row = Math.max(row, it.h); }
  const H = Math.ceil((y + row + P) / 256) * 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  for (const it of items) { c.save(); c.beginPath(); c.rect(it.x, it.y, it.w, it.h); c.clip(); it.draw(c, it.x, it.y, it.w, it.h); c.restore(); R[it.name] = { u0: (it.x + 0.75) / W, u1: (it.x + it.w - 0.75) / W, v1: 1 - (it.y + 0.75) / H, v0: 1 - (it.y + it.h - 0.75) / H, a: it.w / it.h }; }
  return { canvas: cv, R, col, list };
}
