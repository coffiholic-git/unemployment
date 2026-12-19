/* Stage B (Part 6): get to your classroom before the countdown ends.
   One scene hosts every area (quad + block floors). Moving between areas = stepping into a portal (door, stairs, bridge).
   Rules live in CSim.ChallengeSystem / CSim.Campus; this file wires input, areas, HUD and the briefing/result screens. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  const { Config } = CSim, W = Config.canvas.width, H = Config.canvas.height;
  const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

  class StageBScene extends CSim.Scene {
    enter() {
      const defs = CSim.ChallengeRegistry.list(), st = CSim.state;
      st.challenge.index = Math.min(st.challenge.index, defs.length - 1);
      this.defs = defs; this.index = st.challenge.index; this.def = defs[this.index];
      this.cs = new CSim.ChallengeSystem(this.def); this.closed = new Set(this.def.closed || []);
      this.player = new CSim.Player(this.def.start.x, this.def.start.y);
      this.toast = null; this.hintT = 8; this.briefShown = false; this.currentRoom = null; this.finished = false;
      this.setArea(this.def.start.area, { x: this.def.start.x, y: this.def.start.y });
    }
    setArea(id, pos) {
      this.area = CSim.Campus.area(id);
      this.solids = this.area.solids.concat(this.area.portals.filter((p) => this.closed.has(p.id)).map((p) => ({ kind: 'barrier', x: p.x, y: p.y, w: p.w, h: p.h })));
      this.player.teleport(pos.x, pos.y);
      this.camera = new CSim.Camera(W, H, this.area.width, this.area.height); this.camera.snapTo(pos.x, pos.y);
      this.armed = false; this.currentRoom = null;               // a portal only fires after you have stepped off the one you arrived on
    }
    travel(po) {
      const from = this.area.id; this.setArea(po.to, po.spawn);
      CSim.events.emit(CSim.Events.AREA_CHANGED, { from, to: po.to, portal: po.id });
      this.toast = { text: this.area.name, t: 2.2, color: 'rgba(22,48,79,0.92)' };
    }
    begin() { this.cs.start(); }                                  // called by the briefing screen
    where() { return this.area.kind === 'quad' ? ((this.area.zones.find((z) => inRect(this.player, z)) || {}).name || this.area.name) : this.area.name; }
    update(dt, input) {
      CSim.View3D.update(input, dt);
      if (!this.briefShown) { this.briefShown = true; this.game.scenes.push('challengeBrief', { scene: this }); return; }
      if (input.wasPressed('Escape')) { this.game.scenes.push('pause', { restartLabel: 'Restart Challenge', onRestart: () => this.game.scenes.replace('stageB') }); return; }
      if (input.wasPressed('KeyI')) { this.game.scenes.push('inventory', { from: 'level' }); return; }
      if (input.wasPressed('KeyB')) this.toast = { text: 'The shop is closed during a lecture countdown', t: 2, color: 'rgba(224,68,62,0.9)' };
      if (this.toast) { this.toast.t -= dt; if (this.toast.t <= 0) this.toast = null; }
      if (this.hintT > 0) this.hintT -= dt;
      this.player.update(dt, input, this.solids, this.area.bounds);
      this.camera.follow(this.player.x, this.player.y, dt);
      const p = { x: this.player.x, y: this.player.y };
      const po = this.area.portals.find((q) => !this.closed.has(q.id) && inRect(p, q));
      if (!po) this.armed = true; else if (this.armed) { this.travel(po); return; }
      const room = this.area.rooms.find((r) => inRect(p, r)) || null;
      if (room !== this.currentRoom) {
        this.currentRoom = room;
        if (room && !this.cs.enterRoom(room.id) && this.cs.running) this.toast = { text: `That is ${room.id}, not ${this.def.room}`, t: 2.2, color: 'rgba(224,68,62,0.9)' };
      }
      this.cs.update(dt);
      if (!this.finished && (this.cs.phase === 'success' || this.cs.phase === 'timeout')) { this.finished = true; this.game.scenes.push('challengeResult', { scene: this, result: this.cs.result }); }
    }
    render(ctx) {
      if (CSim.View3D.active() && CSim.View3D.renderArea(this)) { ctx.clearRect(0, 0, W, H); CSim.UI.vignette(ctx, W, H, 0.45); }
      else {
        CSim.AreaRenderer.drawWorld(ctx, this.camera, this.area, this.closed);
        this.player.render(ctx, this.camera.x, this.camera.y);
        CSim.AreaRenderer.drawOverhead(ctx, this.camera, this.area);
        CSim.UI.grade(ctx, W, H);
      }
      CSim.HUD.drawStageB(ctx, {
        number: this.index + 1, total: this.defs.length, title: this.def.title, difficulty: this.def.difficulty, room: this.def.room,
        roomWhere: CSim.Campus.describeRoom(this.def.room), time: this.cs.countdown, limit: this.def.timeLimit, location: this.where(), toast: this.toast, hintT: this.hintT,
      });
    }
  }

  const fmt = (n) => CSim.Countdown.format(n);
  class BriefScene extends CSim.ChoiceOverlay {
    spec() {
      const sc = this.params.scene, d = sc.def;
      return {
        title: `CHALLENGE ${sc.index + 1} OF ${sc.defs.length}`, kicker: 'N E W   M I S S I O N', color: Config.ui.colors.orange, buttonY: 372,
        lines: [`"${d.title}"  -  ${d.difficulty}`, `Reach Room ${d.room} (${CSim.Campus.describeRoom(d.room)})`, `Start: ${d.start.label}     Time limit: ${fmt(d.timeLimit)}`, ...(d.notice ? [d.notice] : []), `Arrive in time: +${Config.classroom.baseReward} points`],
        buttons: [{ label: 'Start Challenge', action: () => { sc.begin(); this.game.scenes.pop(); } }, { label: 'Main Menu', action: () => this.game.scenes.replace('mainMenu') }],
      };
    }
  }
  class ResultScene extends CSim.ChoiceOverlay {
    spec() {
      const r = this.params.result, sc = this.params.scene, st = CSim.state, C = Config.ui.colors;
      const again = { label: 'Play Again', action: () => { CSim.resetState(); this.game.scenes.replace('level1'); } }, menu = { label: 'Main Menu', action: () => this.game.scenes.replace('mainMenu') };
      if (r.levelComplete) return { title: 'LEVEL 1 COMPLETE!', kicker: 'M I S S I O N   P A S S E D', color: C.yellow, lines: [`You reached all ${sc.defs.length} classes on time.`, `Final score: ${st.score.total}`], buttons: [again, menu] };
      if (r.onTime) return { title: 'ON TIME!', kicker: 'M I S S I O N   P A S S E D', color: C.green, lines: [`You reached ${r.room} with ${fmt(r.timeLeft)} to spare.`, `+${r.reward} points   |   Score ${st.score.total}`], buttons: [{ label: 'Next Challenge', action: () => this.game.scenes.replace('stageB') }, menu] };
      return { title: "TIME'S UP", kicker: 'M I S S I O N   F A I L E D', color: C.red, lines: [`The lecture in ${r.room} started without you.`, 'No reward this time. Try again!'], buttons: [{ label: 'Retry Challenge', action: () => this.game.scenes.replace('stageB') }, menu] };
    }
  }

  CSim.scenes = CSim.scenes || {}; CSim.scenes.stageB = StageBScene; CSim.scenes.challengeBrief = BriefScene; CSim.scenes.challengeResult = ResultScene;
})(globalThis);
