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
        ['Item registry ready (0 items yet)', CSim.ItemRegistry.size === 0],
        ['Mini-game registry ready (0 yet)', CSim.MiniGameRegistry.size === 0],
      ];
    }
    update(dt, input) { if (input.wasPressed('Escape') || input.mouse.clicked) this.game.scenes.pop(); }
    render(ctx) {
      const { width: W, height: H } = Config.canvas, c = Config.ui.colors;
      ctx.fillStyle = c.navy; ctx.fillRect(0, 0, W, H);
      UI.text(ctx, 'SYSTEM CHECK', 60, 60, { size: 34, color: c.orange, weight: '800' });
      this.rows.forEach(([label, ok], i) => {
        UI.text(ctx, ok ? 'PASS' : 'FAIL', 60, 130 + i * 44, { size: 20, color: ok ? c.green : c.red, weight: '800' });
        UI.text(ctx, label, 150, 130 + i * 44, { size: 20, color: c.cream, weight: '400' });
      });
      UI.text(ctx, `FPS ${this.game.fps}   |   Scenes: ${this.game.scenes.names().join(', ')}`, 60, H - 90, { size: 16, color: c.yellow, weight: '400' });
      UI.text(ctx, 'Esc or click: back', 60, H - 50, { size: 16, color: c.cream, weight: '400' });
    }
  }
  CSim.scenes = CSim.scenes || {}; CSim.scenes.systemCheck = SystemCheckScene;
})(globalThis);
