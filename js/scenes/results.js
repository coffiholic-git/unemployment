/* Result overlays: Game Over (with retry), Entry Complete, Stage A Complete. One small base class, three scenes. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  const { UI, Config } = CSim;

  class ChoiceOverlay extends CSim.Scene {
    get isOverlay() { return true; }
    spec() { return { title: '', color: '#fff', lines: [], buttons: [] }; }
    enter(params) {
      this.params = params || {}; this.index = 0; this.s = this.spec();
      const y0 = this.s.buttonY || 300; this.t0 = 0;                              // overlays with more text move their buttons down
      this.s.buttons.forEach((b, i) => (b.rect = { x: 310, y: y0 + i * 62, w: 340, h: 50 }));
    }
    update(dt, input) {
      const n = this.s.buttons.length;
      if (input.wasPressed('ArrowDown') || input.wasPressed('KeyS')) this.index = (this.index + 1) % n;
      if (input.wasPressed('ArrowUp') || input.wasPressed('KeyW')) this.index = (this.index + n - 1) % n;
      const m = input.mouse;
      for (let i = 0; i < n; i++) if (UI.hit(this.s.buttons[i].rect, m.x, m.y)) { this.index = i; if (m.clicked) { this.s.buttons[i].action(); return; } }
      if (input.wasPressed('Enter') || input.wasPressed('Space')) this.s.buttons[this.index].action();
    }
    render(ctx) {
      const { width: W, height: H } = Config.canvas, c = Config.ui.colors, s = this.s;
      UI.dim(ctx, W, H, 0.8);
      const t = UI.now(), pop = Math.min(1, (t - (this.t0 = this.t0 || t)) * 4);       // title punches in
      if (s.kicker) UI.text(ctx, s.kicker, W / 2, 50, { size: 15, align: 'center', color: s.color, weight: '700', spacing: 8 });
      ctx.save(); ctx.translate(W / 2, 112); ctx.scale(1.25 - 0.25 * pop, 1.25 - 0.25 * pop); ctx.globalAlpha = pop;
      UI.gradText(ctx, s.title, 0, 0, s.title.length > 12 ? 52 : 66, [[0, '#ffffff'], [0.4, s.color], [1, s.color]], { spacing: 4, glow: s.color });
      ctx.restore();
      UI.rule(ctx, W / 2, 158, 380);
      s.lines.forEach((l, i) => UI.text(ctx, l, W / 2, 190 + i * 28, { size: 18, align: 'center', color: i ? c.cream : '#fff', weight: '500', spacing: 0.5 }));
      s.buttons.forEach((b, i) => UI.button(ctx, b.rect, b.label, i === this.index));
    }
  }
  const retryLevel = (game) => game.scenes.replace('level1');             // keeps state: entries and score survive a catch
  const toMenu = (game) => game.scenes.replace('mainMenu');

  class GameOverScene extends ChoiceOverlay {
    spec() {
      const st = CSim.state, req = Config.stealth.entriesRequired;
      return { title: 'GAME OVER', kicker: 'B U S T E D', color: Config.ui.colors.red,
        lines: ['Caught by the security guard!', `Your progress is kept: entries ${st.stealth.entries}/${req}, score ${st.score.total}.`],
        buttons: [{ label: 'Retry', action: () => retryLevel(this.game) }, { label: 'Main Menu', action: () => toMenu(this.game) }] };
    }
  }
  class EntrySuccessScene extends ChoiceOverlay {
    spec() {
      const p = this.params, req = Config.stealth.entriesRequired;
      return { title: `ENTRY ${p.count}/${req}`, kicker: 'M I S S I O N   P A S S E D', color: Config.ui.colors.green,
        lines: [`You slipped past security!  +${p.reward} points`, 'Now sneak back out and do it again.'],
        buttons: [{ label: 'Continue', action: () => retryLevel(this.game) }, { label: 'Main Menu', action: () => toMenu(this.game) }] };
    }
  }
  class StageCompleteScene extends ChoiceOverlay {
    spec() {
      return { title: `${Config.stealth.completionReward} POINTS!`, kicker: 'S T A G E   C O M P L E T E', color: Config.ui.colors.yellow,
        lines: ['Stage A complete: three entries without an ID card.', `Score: ${CSim.state.score.total}. The shop is open: the College ID Card costs ${Config.shop.idCardPrice} pts.`],
        buttons: [{ label: 'Open Shop', action: () => { this.game.scenes.pop(); this.game.scenes.push('shop', { from: 'stageComplete' }); } },
          { label: 'Play Again', action: () => { CSim.resetState(); retryLevel(this.game); } }, { label: 'Main Menu', action: () => toMenu(this.game) }] };
    }
  }
  CSim.ChoiceOverlay = ChoiceOverlay;                                  // reused by the Stage B briefing/result screens
  CSim.scenes = CSim.scenes || {};
  CSim.scenes.gameOver = GameOverScene; CSim.scenes.entrySuccess = EntrySuccessScene; CSim.scenes.stageComplete = StageCompleteScene;
})(globalThis);
