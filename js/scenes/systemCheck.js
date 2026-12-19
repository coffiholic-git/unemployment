/* Live self-test screen: shows that the core pieces (event bus, registries, scenes, state, loop) are wired. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  const { UI, Config } = CSim;

  class SystemCheckScene extends CSim.Scene {
    enter() {
      // Event-bus round trip: emit a test event and confirm a subscriber received it.
      let got = false; const off = CSim.events.on('systemcheck:ping', () => { got = true; });
      CSim.events.emit('systemcheck:ping'); off();
      const s = CSim.state, C = Config.attendance;
      const pct = Math.round((100 * s.attendance.attended) / (s.attendance.attended + s.attendance.missed));
      this.rows = [
        ['Event bus round-trip', got],
        ['Scene manager', this.game.scenes.has('mainMenu') && this.game.scenes.stack.length >= 1],
        ['Game state initialised', !!s && s.id.status === 'NONE' && s.score.total === 0],
        ['Starting attendance = minimum (75%)', pct === C.minimumPercent],
        ['Level registry (Level 1 registered)', CSim.LevelRegistry.has(1)],
        ['Campus ready (4 blocks x 4 floors + courtyard, 96 rooms)', CSim.Campus.roomIds().length === 96 && CSim.ChallengeRegistry.size >= 4],
        ['Item registry ready (ID card + 5 later items)', CSim.ItemRegistry.size === 6 && CSim.ItemRegistry.get('idCard').implemented],
        ['Mini-game registry ready (0 yet)', CSim.MiniGameRegistry.size === 0],
      ];
    }
    update(dt, input) { if (input.wasPressed('Escape') || input.mouse.clicked) this.game.scenes.pop(); }
    render(ctx) {
      const { width: W, height: H } = Config.canvas, c = Config.ui.colors;
      UI.sunsetBackdrop(ctx, W, H, UI.now()); UI.dim(ctx, W, H, 0.86);
      UI.gradText(ctx, 'SYSTEM CHECK', 60, 62, 40, [[0, '#ffe9a8'], [0.5, '#ff8a1f'], [1, '#ff3d8b']], { align: 'left', spacing: 4 });
      this.rows.forEach(([label, ok], i) => {
        const y = 122 + i * 44; UI.panel(ctx, 50, y - 17, 820, 34, { accent: ok ? c.green : c.red, alpha: 0.7 });
        UI.text(ctx, ok ? 'PASS' : 'FAIL', 80, y, { size: 18, color: ok ? c.green : c.red, weight: '700', italic: true, spacing: 2 });
        UI.text(ctx, label, 170, y, { size: 18, color: c.cream, weight: '400' });
      });
      UI.text(ctx, `FPS ${this.game.fps}   |   Scenes: ${this.game.scenes.names().join(', ')}`, 60, H - 90, { size: 16, color: c.yellow, weight: '400' });
      UI.text(ctx, 'Esc or click: back', 60, H - 50, { size: 16, color: c.cream, weight: '400' });
    }
  }
  CSim.scenes = CSim.scenes || {}; CSim.scenes.systemCheck = SystemCheckScene;
})(globalThis);
