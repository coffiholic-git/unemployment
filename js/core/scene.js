/* Scenes = screens (menu, gameplay, shop, pause, game over ...). A stack allows overlays such as Pause/Shop
   to sit on top of gameplay without destroying it. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});

  class Scene {
    constructor(game) { this.game = game; }
    get isOverlay() { return false; }   // overlay scenes let the scene below keep rendering (frozen)
    enter(params) {}
    exit() {}
    update(dt, input) {}
    render(ctx) {}
  }

  class SceneManager {
    constructor(game) { this.game = game; this.factories = new Map(); this.stack = []; }
    register(name, SceneClass) { this.factories.set(name, SceneClass); }
    has(name) { return this.factories.has(name); }
    names() { return [...this.factories.keys()]; }
    get current() { return this.stack[this.stack.length - 1] || null; }

    _make(name, params) {
      const C = this.factories.get(name);
      if (!C) throw new Error(`Unknown scene "${name}"`);
      const s = new C(this.game); s.name = name; s.enter(params || {});
      return s;
    }
    replace(name, params) {                       // swap the whole stack for one scene
      while (this.stack.length) this.stack.pop().exit();
      this.stack.push(this._make(name, params)); this._changed();
    }
    push(name, params) { this.stack.push(this._make(name, params)); this._changed(); }
    pop() { const s = this.stack.pop(); if (s) s.exit(); this._changed(); }
    _changed() { CSim.events.emit(CSim.Events.SCENE_CHANGED, { stack: this.stack.map((s) => s.name) }); }

    update(dt, input) { if (this.current) this.current.update(dt, input); }   // only the top scene updates
    render(ctx) {
      let from = this.stack.length - 1;
      while (from > 0 && this.stack[from].isOverlay) from--;
      for (let i = Math.max(from, 0); i < this.stack.length; i++) this.stack[i].render(ctx);
    }
  }

  CSim.Scene = Scene;
  CSim.SceneManager = SceneManager;
})(globalThis);
