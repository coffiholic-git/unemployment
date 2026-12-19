/* Level 1 gameplay scene (Phase 1: free roam of the campus). Owns the player, camera and map.
   Later phases plug the guard, stealth rules, shop and classrooms into this scene via events/systems. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  const { Config } = CSim;

  class Level1Scene extends CSim.Scene {
    enter() {
      this.map = CSim.Maps.level1;
      const { width: W, height: H } = Config.canvas;
      this.player = new CSim.Player(this.map.spawn.x, this.map.spawn.y);
      this.camera = new CSim.Camera(W, H, this.map.width, this.map.height);
      this.camera.snapTo(this.player.x, this.player.y);
      this.guard = new CSim.Guard(this.map.guard);
      this.stealth = new CSim.StealthSystem();
      this.zone = null; this.toast = null; this.hintT = 8; this.debug = false;
      this._updateZone(true);
    }
    /* Which named zone is the player standing in? Emits ZONE_ENTERED on change. */
    zoneAt(x, y) { return this.map.zones.find((z) => x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h) || null; }
    _updateZone(silent) {
      const z = this.zoneAt(this.player.x, this.player.y);
      if ((z && z.id) === (this.zone && this.zone.id)) return;
      this.zone = z;
      if (z) {
        CSim.events.emit(CSim.Events.ZONE_ENTERED, { id: z.id, name: z.name, tag: z.tag });
        if (!silent && z.tag === 'route') this.toast = { text: 'A quiet way in... (' + z.name + ')', t: 2 };
        const idOk = CSim.state.id.status === 'VALID';             // Phase 3: normal entry with a valid ID card
        if (!silent && idOk && z.tag === 'gate') this.toast = { text: 'Guard: "ID checked - go ahead."', t: 2.5 };
        if (!silent && idOk && z.tag === 'safe') this.enterStageB = true;   // checkpoint passed: classes begin (Phase 4)
      }
    }
    exit() { if (this.stealth) this.stealth.dispose(); }
    update(dt, input) {
      CSim.View3D.update(input, dt);
      if (input.wasPressed('Escape')) { this.game.scenes.push('pause'); return; }
      if (input.wasPressed('F3')) this.debug = !this.debug;
      // shop (B) and inventory (I)
      if (input.wasPressed('KeyB')) {
        if (!CSim.state.progress.shopUnlocked) this.toast = { text: `Shop locked - sneak in ${Config.stealth.entriesRequired} times to earn ${Config.stealth.completionReward} points`, t: 2.5, color: 'rgba(224,68,62,0.9)' };
        else if (this.guard.state === 'CHASE') this.toast = { text: 'No time to shop - the guard is on you!', t: 1.5, color: 'rgba(224,68,62,0.9)' };
        else { this.game.scenes.push('shop', { from: 'level' }); return; }
      }
      if (input.wasPressed('KeyI')) { this.game.scenes.push('inventory', { from: 'level' }); return; }
      // hide / unhide (E)
      if (input.wasPressed('KeyE')) {
        if (this.player.hidden) this.player.unhide();
        else {
          const cover = this.player.nearestCover(this.map.solids);
          if (!cover) this.toast = { text: 'Nothing to hide behind here', t: 1.2, color: 'rgba(224,68,62,0.9)' };
          else if (this.guard.state === 'CHASE') this.toast = { text: "Can't hide - the guard is on you! Run!", t: 1.5, color: 'rgba(224,68,62,0.9)' };
          else this.player.hideBehind(cover);
        }
      }
      this.player.update(dt, input, this.map.solids, this.map.bounds);
      this.guard.update(dt, { player: this.player, map: this.map });
      if (this.guard.caught) { this.game.scenes.push('gameOver'); return; }
      this.camera.follow(this.player.x, this.player.y, dt);
      this._updateZone(false);
      if (this.enterStageB) { this.game.scenes.replace('stageB'); return; }
      const out = this.stealth.outcome;                               // entry registered by the stealth system?
      if (out) { this.game.scenes.push(out.type === 'complete' ? 'stageComplete' : 'entrySuccess', out); return; }
      if (this.toast) { this.toast.t -= dt; if (this.toast.t <= 0) this.toast = null; }
      if (this.hintT > 0) this.hintT -= dt;
    }
    objective() {
      const st = CSim.state, need = Config.stealth.entriesRequired - st.stealth.entries;
      if (st.id.status === 'VALID') return 'Stage B unlocked: walk in through the main gate with your ID';
      if (need <= 0) return `Press B to open the shop and buy your College ID Card (${Config.shop.idCardPrice} pts)`;
      return `Sneak past the guard to the Main Courtyard (${need} more ${need === 1 ? 'entry' : 'entries'})`;
    }
    render(ctx) {
      if (CSim.View3D.active() && CSim.View3D.renderLevel1(this)) {      // 3D: the WebGL canvas is underneath, so clear the HUD canvas and draw only the HUD
        ctx.clearRect(0, 0, Config.canvas.width, Config.canvas.height); CSim.UI.vignette(ctx, Config.canvas.width, Config.canvas.height, 0.45);
      } else {
        CSim.MapRenderer.drawWorld(ctx, this.camera, this.map, { debug: this.debug });
        this.guard.render(ctx, this.camera, this.map, this.debug);
        this.player.render(ctx, this.camera.x, this.camera.y);
        CSim.MapRenderer.drawOverhead(ctx, this.camera, this.map, this.player);
        CSim.UI.grade(ctx, Config.canvas.width, Config.canvas.height);
      }
      CSim.HUD.draw(ctx, {
        stageName: CSim.LevelRegistry.get(1).stages.find((s) => s.id === CSim.state.progress.stage).name, objective: this.objective(), zoneName: this.zone ? this.zone.name : 'Campus Grounds',
        zoneTag: this.zone ? this.zone.tag : '', toast: this.toast, hintT: this.hintT, debug: this.debug,
        guard: this.guard, hidden: this.player.hidden,
        radar: { map: this.map, px: this.player.x, py: this.player.y, guard: this.guard, safe: this.map.zones.find((z) => z.tag === 'safe') || null, heading: { up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 }[this.player.facing] || 0 },
        hidePrompt: !this.player.hidden && this.player.nearestCover(this.map.solids) ? this.player.nearestCover(this.map.solids).kind : null,
        fps: this.game.fps, px: this.player.x, py: this.player.y, speed: this.player.speedNow,
      });
    }
  }
  CSim.scenes = CSim.scenes || {}; CSim.scenes.level1 = Level1Scene;
})(globalThis);
