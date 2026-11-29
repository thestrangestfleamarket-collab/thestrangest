// WAR TABLE: the boards beside the table, each a picture drawn on a canvas that a ray presses: the build panel (money, power, what can be built and how far along it is, the orders) and the banner over the table
import * as THREE from 'three';
import { TYPE } from './engine.js';

const INK = '#dfe8e1', DIM = '#8b9a90', GREEN = '#7ddc6a', LINE = '#2c5a36', BACK = 'rgba(8,14,10,0.92)';

function board(w, h, px) {
  const canvas = document.createElement('canvas');
  canvas.width = px; canvas.height = Math.round(px * h / w);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide, toneMapped: false }));
  return { canvas, g: canvas.getContext('2d'), texture, mesh };
}

/** The build panel. `icon(asset)` returns a canvas with that thing's picture, or null. */
export class Panel {
  constructor(icon) {
    Object.assign(this, board(0.42, 0.63, 640));
    this.icon = icon;
    this.hits = [];
    this.scroll = [0, 0];
    this.state = null;
    this.mode = '';
    this.menu = null;      // when set, a list of {label, id} shown in place of the build list
    this.last = '';
    this.onPress = () => {};
  }

  /** s: the engine's sidebar state; extra: {mode, placing, title} */
  set(s, extra = {}) {
    this.state = s; this.mode = extra.mode || ''; this.placing = extra.placing || null; this.title = extra.title || '';
    const key = JSON.stringify([s && [s.credits, s.power, s.drain, s.columns.map((c) => c.map((e) => [e.asset, Math.round(e.progress * 40), e.completed, e.constructing, e.onHold, e.busy]))], this.mode, this.placing && this.placing.asset, this.scroll, this.menu, this.title, this.hover]);
    if (key === this.last) return;
    this.last = key;
    this.paint();
  }

  button(x, y, w, h, label, id, on = false, size = 24) {
    const g = this.g;
    g.fillStyle = on ? '#23492c' : '#121a15'; g.fillRect(x, y, w, h);
    g.strokeStyle = on ? GREEN : LINE; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2);
    g.fillStyle = on ? '#ffffff' : INK; g.font = `600 ${size}px ui-sans-serif, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(label, x + w / 2, y + h / 2 + 1);
    this.hits.push({ x, y, w, h, id });
  }

  paint() {
    const { g, canvas } = this, W = canvas.width, H = canvas.height, s = this.state;
    this.hits = [];
    g.clearRect(0, 0, W, H);
    g.fillStyle = BACK; g.fillRect(0, 0, W, H);
    g.strokeStyle = LINE; g.lineWidth = 3; g.strokeRect(1.5, 1.5, W - 3, H - 3);
    g.textBaseline = 'middle';

    if (this.menu) {
      g.fillStyle = GREEN; g.font = '700 30px ui-monospace, Menlo, Consolas, monospace'; g.textAlign = 'center';
      g.fillText(this.menu.title, W / 2, 60);
      this.menu.items.forEach((it, i) => this.button(60, 120 + i * 86, W - 120, 68, it.label, 'menu:' + it.id, false, 28));
      if (this.menu.text) { g.fillStyle = DIM; g.font = '22px ui-sans-serif, system-ui, sans-serif'; g.textAlign = 'left'; wrap(g, this.menu.text, 40, 140 + this.menu.items.length * 86, W - 80, 30); }
      this.texture.needsUpdate = true;
      return;
    }

    g.fillStyle = GREEN; g.font = '700 22px ui-monospace, Menlo, Consolas, monospace'; g.textAlign = 'left';
    g.fillText(this.title || 'WAR TABLE', 24, 34);
    if (s) {
      g.textAlign = 'right'; g.fillStyle = INK; g.font = '700 34px ui-monospace, Menlo, Consolas, monospace';
      g.fillText('$' + s.credits, W - 24, 36);
      const low = s.drain > s.power, full = Math.max(s.power, s.drain, 1);
      g.fillStyle = '#1d2921'; g.fillRect(24, 62, W - 48, 12);
      g.fillStyle = low ? '#ef6a5b' : GREEN; g.fillRect(24, 62, (W - 48) * Math.min(1, s.power / full), 12);
      g.fillStyle = '#ffffff'; g.fillRect(24 + (W - 48) * Math.min(1, s.drain / full) - 1, 58, 3, 20);
      g.fillStyle = low ? '#ef6a5b' : DIM; g.font = '18px ui-sans-serif, system-ui, sans-serif'; g.textAlign = 'left';
      g.fillText(s.power || s.drain ? `POWER ${s.power} / ${s.drain}${low ? '  LOW' : ''}` : 'NO POWER PLANT', 24, 92);

      const top = 112, tw = 272, th = 150, rows = 3, colX = [24, W - 24 - tw];
      for (let c = 0; c < 2; c++) {
        const list = s.columns[c], x = colX[c];
        this.scroll[c] = Math.max(0, Math.min(this.scroll[c], Math.max(0, list.length - rows)));
        for (let r = 0; r < rows; r++) {
          const e = list[this.scroll[c] + r], y = top + r * (th + 8);
          g.fillStyle = '#0d1410'; g.fillRect(x, y, tw, th);
          if (!e) continue;
          const pic = this.icon(e.asset);
          if (pic) { g.imageSmoothingEnabled = false; g.drawImage(pic, x + 4, y + 4, 176, 132); }
          g.fillStyle = INK; g.font = '600 20px ui-sans-serif, system-ui, sans-serif'; g.textAlign = 'left';
          g.fillText(e.asset, x + 188, y + 24);
          g.fillStyle = DIM; g.font = '20px ui-monospace, Menlo, Consolas, monospace'; g.fillText('$' + e.cost, x + 188, y + 52);
          let note = '', hot = false;
          if (e.completed) { note = e.type === TYPE.BUILDING || e.type === 15 ? 'PLACE' : 'READY'; hot = true; }
          else if (e.onHold) note = 'ON HOLD';
          else if (e.constructing) note = Math.round(e.progress * 100) + '%';
          else if (e.busy) note = 'BUSY';
          if (e.constructing && !e.completed) { g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(x + 4, y + 4, 176, 132 * (1 - e.progress)); }
          if (note) { g.fillStyle = hot ? GREEN : INK; g.font = '700 22px ui-monospace, Menlo, Consolas, monospace'; g.fillText(note, x + 188, y + 100); }
          const placing = this.placing && this.placing.asset === e.asset && this.placing.buildId === e.buildId;
          g.strokeStyle = placing ? '#ffffff' : hot ? GREEN : LINE; g.lineWidth = placing || hot ? 3 : 2; g.strokeRect(x + 1, y + 1, tw - 2, th - 2);
          this.hits.push({ x, y, w: tw, h: th, id: 'build', entry: e });
        }
        const by = top + rows * (th + 8);
        this.button(x, by, tw / 2 - 4, 44, '▲', 'up:' + c, false, 22);
        this.button(x + tw / 2 + 4, by, tw / 2 - 4, 44, '▼', 'down:' + c, false, 22);
      }
    }
    const y0 = H - 196, bw = (W - 48 - 16) / 3;
    this.button(24, y0, bw, 60, 'REPAIR', 'repair', this.mode === 'repair');
    this.button(24 + bw + 8, y0, bw, 60, 'SELL', 'sell', this.mode === 'sell');
    this.button(24 + (bw + 8) * 2, y0, bw, 60, 'MENU', 'menu');
    this.button(24, y0 + 70, bw, 60, 'STOP', 'stop');
    this.button(24 + bw + 8, y0 + 70, bw, 60, 'GUARD', 'guard');
    this.button(24 + (bw + 8) * 2, y0 + 70, bw, 60, 'SCATTER', 'scatter');
    g.fillStyle = DIM; g.font = '18px ui-sans-serif, system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText(this.placing ? 'Point at the ground and pull the trigger to place it. Grip cancels.' : this.mode ? `Pick a building to ${this.mode}. Grip cancels.` : 'Trigger: select and order.  Grip: deselect, or hold to drag the map.', W / 2, H - 28);
    this.texture.needsUpdate = true;
  }

  /** uv: where on the board, from a ray's hit. Returns true if something was pressed. */
  press(uv) {
    const x = uv.x * this.canvas.width, y = (1 - uv.y) * this.canvas.height;
    for (const h of this.hits) {
      if (x < h.x || y < h.y || x > h.x + h.w || y > h.y + h.h) continue;
      if (h.id.startsWith('up:')) { this.scroll[+h.id[3]]--; this.last = ''; this.set(this.state, this); }
      else if (h.id.startsWith('down:')) { this.scroll[+h.id[5]]++; this.last = ''; this.set(this.state, this); }
      else this.onPress(h.id, h.entry);
      return true;
    }
    return false;
  }
}

function wrap(g, text, x, y, width, lineHeight) {
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const next = line ? line + ' ' + word : word;
      if (g.measureText(next).width > width && line) { g.fillText(line, x, y); y += lineHeight; line = word; } else line = next;
    }
    g.fillText(line, x, y); y += lineHeight;
  }
  return y;
}

/** Words over the far side of the table: the mission, what was said, who won. */
export class Banner {
  constructor() {
    Object.assign(this, board(1.0, 0.3, 1024));
    this.until = 0; this.text = '';
    this.mesh.visible = false;
  }

  /** seconds: 0 stays until replaced */
  say(text, seconds = 4, color = INK) {
    this.text = text; this.until = seconds ? performance.now() + seconds * 1000 : 0;
    const { g, canvas } = this;
    g.clearRect(0, 0, canvas.width, canvas.height);
    this.mesh.visible = !!text;
    if (text) {
      g.fillStyle = 'rgba(6,12,8,0.86)'; g.fillRect(0, 0, canvas.width, canvas.height);
      g.strokeStyle = LINE; g.lineWidth = 4; g.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);
      g.fillStyle = color; g.textAlign = 'left'; g.textBaseline = 'middle';
      const lines = text.split('\n'), big = lines.length <= 2 && text.length < 60;
      g.font = `${big ? '700 54px' : '26px'} ui-sans-serif, system-ui, sans-serif`;
      if (big) { g.textAlign = 'center'; lines.forEach((l, i) => g.fillText(l, canvas.width / 2, canvas.height / 2 + (i - (lines.length - 1) / 2) * 66)); }
      else wrap(g, text, 36, 44, canvas.width - 72, 34);
    }
    this.texture.needsUpdate = true;
  }

  tick() { if (this.until && performance.now() > this.until) this.say(''); }
}
