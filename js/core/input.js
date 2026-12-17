/* Keyboard + mouse input in LOGICAL canvas coordinates (960x540), regardless of CSS scaling. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});

  class Input {
    constructor(canvas) {
      this.canvas = canvas;
      this.down = new Set(); this.pressed = new Set();
      this.mouse = { x: -1, y: -1, clicked: false };
      if (!canvas || !canvas.addEventListener) return;       // headless (tests)
      window.addEventListener('keydown', (e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
        if (!this.down.has(e.code)) this.pressed.add(e.code);
        this.down.add(e.code);
      });
      window.addEventListener('keyup', (e) => this.down.delete(e.code));
      window.addEventListener('blur', () => this.down.clear());
      canvas.addEventListener('mousemove', (e) => this._pos(e));
      canvas.addEventListener('mousedown', (e) => { this._pos(e); this.mouse.clicked = true; canvas.focus(); });
    }
    _pos(e) {
      const r = this.canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (this.canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (this.canvas.height / r.height);
    }
    isDown(code) { return this.down.has(code); }
    wasPressed(code) { return this.pressed.has(code); }     // true for one frame only
    endFrame() { this.pressed.clear(); this.mouse.clicked = false; }
  }

  CSim.Input = Input;
})(globalThis);
