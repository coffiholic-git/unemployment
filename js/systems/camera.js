/* Camera: follows a target, clamped so the view never leaves the world. Logical view = 960x540. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});

  class Camera {
    constructor(viewW, viewH, worldW, worldH) {
      this.vw = viewW; this.vh = viewH; this.ww = worldW; this.wh = worldH; this.x = 0; this.y = 0;
    }
    _target(tx, ty) {
      return {
        x: Math.max(0, Math.min(this.ww - this.vw, tx - this.vw / 2)),
        y: Math.max(0, Math.min(this.wh - this.vh, ty - this.vh / 2)),
      };
    }
    snapTo(tx, ty) { const t = this._target(tx, ty); this.x = t.x; this.y = t.y; }
    follow(tx, ty, dt) {
      const t = this._target(tx, ty), k = 1 - Math.exp(-CSim.Config.camera.follow * dt);   // frame-rate independent lerp
      this.x += (t.x - this.x) * k; this.y += (t.y - this.y) * k;
    }
    visible(r, margin = 0) {   // is rect r on screen?
      return r.x < this.x + this.vw + margin && r.x + r.w > this.x - margin && r.y < this.y + this.vh + margin && r.y + r.h > this.y - margin;
    }
  }

  CSim.Camera = Camera;
})(globalThis);
