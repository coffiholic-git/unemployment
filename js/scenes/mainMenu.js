(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  const { UI, Config } = CSim;

  class MainMenuScene extends CSim.Scene {
    enter() {
      this.index = 0; this.t = 0;
      this.items = [
        { label: 'Start Game', action: () => { CSim.resetState(); this.game.scenes.replace('level1'); } },
        { label: 'System Check', action: () => this.game.scenes.push('systemCheck') },
      ];
      this.items.forEach((it, i) => (it.rect = { x: 330, y: 330 + i * 62, w: 300, h: 50 }));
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
      const { width: W, height: H } = Config.canvas, c = Config.ui.colors, t = this.t;
      UI.sunsetBackdrop(ctx, W, H, t);
      // top bar
      UI.text(ctx, 'RUAS  EDITION', 32, 30, { size: 14, color: c.cream, weight: '600', spacing: 5 });
      UI.text(ctx, 'LEVEL 1  -  THE GATE', W - 32, 30, { size: 14, align: 'right', color: c.cream, weight: '600', spacing: 4 });
      // logo lock-up
      UI.text(ctx, 'C O L L E G E', W / 2, 78, { size: 22, align: 'center', color: '#fff', weight: '700', italic: true, spacing: 8 });
      UI.gradText(ctx, 'SURVIVAL', W / 2, 150, 96, [[0, '#ffe9a8'], [0.35, '#ff8a1f'], [0.7, '#ff3d8b'], [1, '#a3187f']], { spacing: 4, glow: 'rgba(255,61,139,0.8)' });
      UI.gradText(ctx, 'SIMULATOR', W / 2, 232, 52, [[0, '#ffffff'], [1, '#ffc6e0']], { spacing: 14, glow: 'rgba(255,255,255,0.35)' });
      UI.rule(ctx, W / 2, 274, 420);
      UI.text(ctx, 'NO ID.  NO PROBLEM.  (MOSTLY.)', W / 2, 296, { size: 15, align: 'center', color: c.yellow, weight: '600', spacing: 5 });
      this.items.forEach((it, i) => UI.button(ctx, it.rect, it.label, i === this.index));
      // footer
      UI.keycap(ctx, '↑', 28, H - 38, 22); UI.keycap(ctx, '↓', 56, H - 38, 22);
      UI.text(ctx, 'SELECT', 88, H - 27, { size: 13, color: c.cream, weight: '600', spacing: 2 });
      const kw = UI.keycap(ctx, 'ENTER', 172, H - 38, 22);
      UI.text(ctx, 'CONFIRM', 172 + kw + 8, H - 27, { size: 13, color: c.cream, weight: '600', spacing: 2 });
      UI.text(ctx, 'PHASE 4A BUILD  -  CLASSROOMS, FLOORS AND THE COUNTDOWN', W - 28, H - 27, { size: 12, align: 'right', color: 'rgba(255,238,221,0.7)', weight: '500', spacing: 2 });
      UI.vignette(ctx, W, H, 0.6);
    }
  }
  CSim.scenes = CSim.scenes || {}; CSim.scenes.mainMenu = MainMenuScene;
})(globalThis);
