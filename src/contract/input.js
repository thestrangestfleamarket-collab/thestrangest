// CONTRACT's keyboard and pointer-locked mouse for players on a screen
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.dx = 0; this.dy = 0;
    this.pressed = new Set(); // keys pressed since last frame
    this.clicks = 0;
    this.enabled = false;
    addEventListener('keydown', (e) => {
      if (!this.enabled || e.target.tagName === 'INPUT') return;
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (document.pointerLockElement !== canvas) { canvas.requestPointerLock(); return; }
      if (e.button === 0) this.clicks++;
    });
    addEventListener('mousemove', (e) => {
      if (document.pointerLockElement !== canvas) return;
      this.dx += e.movementX; this.dy += e.movementY;
    });
  }
  get locked() { return document.pointerLockElement === this.canvas; }
  down(code) { return this.keys.has(code); }
  take(code) { const had = this.pressed.has(code); this.pressed.delete(code); return had; }
  endFrame() { this.dx = 0; this.dy = 0; this.clicks = 0; this.pressed.clear(); }
}
