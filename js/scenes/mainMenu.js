(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  const { UI, Config } = CSim;

  class MainMenuScene extends CSim.Scene {
    enter() {
      this.index = 0; this.t = 0;
      this.items = [
        { label: 'Start Game', action: () => { CSim.resetState(); this.game.scenes.replace('levelPlaceholder'); } },
        { label: 'System Check', action: () => this.game.scenes.push('systemCheck') },
      ];
      this.items.forEach((it, i) => (it.rect = { x: 330, y: 250 + i * 70, w: 300, h: 54 }));
    }
    update(dt, input) {
      this.t += dt;
      if (input.wasPressed('ArrowDown') || input.wasPressed('KeyS')) this.index = (this.index + 1) % this.items.length;
      if (input.wasPressed('ArrowUp') || input.wasPressed('KeyW')) this.index = (this.index + this.items.length - 1) % this.items.length;
      const m = input.mouse;
      this.items.forEach((it, i) => { if (UI.hit(it.rect, m.x, m.y)) { this.index = i; if (m.clicked) it.action(); } });
      if (input.wasPressed('Enter') || input.wasPressed('Space')) this.items[this.index].action();
    }
    render(ctx) {
      const { width: W, height: H } = Config.canvas, c = Config.ui.colors;
      UI.campusBackdrop(ctx, W, H);
      ctx.fillStyle = 'rgba(11,26,46,0.62)'; ctx.fillRect(0, 0, W, H);
      UI.text(ctx, 'COLLEGE', W / 2, 90, { size: 64, align: 'center', color: c.orange, weight: '800' });
      UI.text(ctx, 'SURVIVAL SIMULATOR', W / 2, 150, { size: 44, align: 'center', color: c.cream, weight: '800' });
      UI.text(ctx, 'No ID. No problem. (Mostly.)', W / 2, 200, { size: 18, align: 'center', color: c.yellow, weight: '500' });
      this.items.forEach((it, i) => UI.button(ctx, it.rect, it.label, i === this.index));
      UI.text(ctx, 'Up/Down + Enter, or click', W / 2, H - 56, { size: 14, align: 'center', color: c.cream, weight: '400' });
      UI.text(ctx, 'Phase 0 build: architecture only', W / 2, H - 30, { size: 13, align: 'center', color: c.cream, weight: '400' });
    }
  }
  CSim.scenes = CSim.scenes || {}; CSim.scenes.mainMenu = MainMenuScene;
})(globalThis);
