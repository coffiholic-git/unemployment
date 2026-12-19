/* Game: owns canvas, input, scene manager and the fixed-timestep main loop.
   Fixed timestep keeps timers, guard AI and collisions deterministic and testable. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});

  class Game {
    constructor(canvas) {
      this.canvas = canvas || null;
      this.ctx = canvas ? canvas.getContext('2d') : null;
      this.input = new CSim.Input(canvas);
      this.scenes = new CSim.SceneManager(this);
      this.events = CSim.events; this.state = CSim.state; this.config = CSim.Config;
      this.fps = 0; this._acc = 0; this._last = 0; this._frames = 0; this._fpsT = 0; this.running = false;
    }
    start(firstScene, params) {
      this.scenes.replace(firstScene, params);
      this.running = true;
      requestAnimationFrame((t) => { this._last = t; this._tick(t); });
    }
    step(dt) { this.scenes.update(dt, this.input); this.input.endFrame(); }   // callable directly by tests
    _tick(now) {
      if (!this.running) return;
      const L = this.config.loop;
      let frame = Math.min((now - this._last) / 1000, L.maxFrameTime);       // clamp after tab switches
      this._last = now; this._acc += frame;
      while (this._acc >= L.fixedStep) { this.step(L.fixedStep); this._acc -= L.fixedStep; }
      this.scenes.render(this.ctx);
      if (CSim.View3D) CSim.View3D.endFrame();
      this._frames++; this._fpsT += frame;
      if (this._fpsT >= 0.5) { this.fps = Math.round(this._frames / this._fpsT); this._frames = 0; this._fpsT = 0; }
      requestAnimationFrame((t) => this._tick(t));
    }
    stop() { this.running = false; }
  }

  CSim.Game = Game;
})(globalThis);
