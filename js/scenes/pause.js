/* Pause overlay: Resume / Restart / Main Menu. Sits on top of the level (level stays visible, frozen). */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  const { UI, Config } = CSim;

  class PauseScene extends CSim.Scene {
    get isOverlay() { return true; }
    enter(params) {
      this.index = 0; const p = params || {};
      this.items = [
        { label: 'Resume', action: () => this.game.scenes.pop() },
        { label: p.restartLabel || 'Restart Level', action: p.onRestart || (() => { CSim.resetState(); this.game.scenes.replace('level1'); }) },
        { label: 'Main Menu', action: () => this.game.scenes.replace('mainMenu') },
      ];
      this.items.forEach((it, i) => (it.rect = { x: 330, y: 225 + i * 66, w: 300, h: 50 }));
    }
    update(dt, input) {
      const n = this.items.length;
      if (input.wasPressed('Escape')) { this.game.scenes.pop(); return; }
      if (input.wasPressed('ArrowDown') || input.wasPressed('KeyS')) this.index = (this.index + 1) % n;
      if (input.wasPressed('ArrowUp') || input.wasPressed('KeyW')) this.index = (this.index + n - 1) % n;
      const m = input.mouse;
      for (let i = 0; i < n; i++) if (UI.hit(this.items[i].rect, m.x, m.y)) { this.index = i; if (m.clicked) { this.items[i].action(); return; } }
      if (input.wasPressed('Enter') || input.wasPressed('Space')) this.items[this.index].action();
    }
    render(ctx) {
      const { width: W, height: H } = Config.canvas, c = Config.ui.colors;
      UI.dim(ctx, W, H, 0.72);
      UI.gradText(ctx, 'PAUSED', W / 2, 140, 74, [[0, '#ffe9a8'], [0.5, '#ff8a1f'], [1, '#ff3d8b']], { spacing: 8, glow: 'rgba(255,61,139,0.7)' });
      UI.rule(ctx, W / 2, 190, 360);
      this.items.forEach((it, i) => UI.button(ctx, it.rect, it.label, i === this.index));
    }
  }
  CSim.scenes = CSim.scenes || {}; CSim.scenes.pause = PauseScene;
})(globalThis);
