/* Stands in for Level 1 until Phase 1 builds the environment. Proves state reset + scene replace work. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  const { UI, Config } = CSim;

  class LevelPlaceholderScene extends CSim.Scene {
    update(dt, input) { if (input.wasPressed('Escape') || input.mouse.clicked) this.game.scenes.replace('mainMenu'); }
    render(ctx) {
      const { width: W, height: H } = Config.canvas, c = Config.ui.colors, s = CSim.state;
      ctx.fillStyle = c.navy; ctx.fillRect(0, 0, W, H);
      UI.text(ctx, `LEVEL ${s.progress.level} - STAGE ${s.progress.stage}`, W / 2, 150, { size: 40, align: 'center', color: c.orange, weight: '800' });
      UI.text(ctx, 'Getting Into College', W / 2, 205, { size: 28, align: 'center', color: c.cream });
      UI.text(ctx, 'The campus environment is built in Phase 1.', W / 2, 290, { size: 20, align: 'center', color: c.white, weight: '400' });
      UI.text(ctx, `Score ${s.score.total}   |   ID: ${s.id.status}   |   Entries ${s.stealth.entries}/${Config.stealth.entriesRequired}`, W / 2, 340, { size: 18, align: 'center', color: c.yellow });
      UI.text(ctx, 'Esc or click: back to menu', W / 2, H - 50, { size: 15, align: 'center', color: c.cream, weight: '400' });
    }
  }
  CSim.scenes = CSim.scenes || {}; CSim.scenes.levelPlaceholder = LevelPlaceholderScene;
})(globalThis);
