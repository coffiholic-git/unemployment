/* Security guard AI.
   States: PATROL -> SUSPICIOUS -> CHASE -> SEARCH -> (return) PATROL.
   Perception: a vision cone (angle + range) and a 360-degree awareness circle, both blocked by tall obstacles
   (line of sight). A hidden player is invisible unless the guard is almost on top of them. Seeing the player fills a
   0..1 detection meter (faster when close); at 1 the guard chases. Running is heard within `hearRadius`.
   All numbers come from CSim.Config.guard. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  const TAU = Math.PI * 2;
  const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

  class Guard {
    constructor(def) {
      const G = CSim.Config.guard;
      this.def = def;
      this.body = { x: def.start.x, y: def.start.y, w: G.bodySize, h: G.bodySize };
      this.facing = def.facing || 0;
      this.state = 'PATROL'; this.meter = 0; this.wpIndex = 0; this.wait = 0; this.t = 0;
      this.path = null; this.repathT = 0; this.lastKnown = null; this.lostT = 0; this.searchT = 0; this.noiseCd = 0;
      this.caught = false; this.sees = false; this.grace = CSim.Config.stealth.graceSeconds;
      this.walkPhase = 0;
    }
    get x() { return this.body.x; }
    get y() { return this.body.y; }

    /* Human-readable status for the HUD. */
    get statusLabel() {
      return { PATROL: 'PATROLLING', SUSPICIOUS: 'SUSPICIOUS', CHASE: 'ALERT - CHASING!', SEARCH: 'SEARCHING', RETURN: 'PATROLLING' }[this.state];
    }

    /* Can the guard see the player right now? (cone or awareness circle, line of sight, hiding) */
    perceive(player, map) {
      const G = CSim.Config.guard, d = Math.hypot(player.x - this.x, player.y - this.y);
      const info = { dist: d, visible: false, inRadius: false, inCone: false };
      const hidden = !!player.hidden;
      if (hidden && d > G.hideRadius) return info;                       // hiding works unless the guard is right next to you
      info.inRadius = d < (hidden ? G.hideRadius : G.radius);
      const toPlayer = Math.atan2(player.y - this.y, player.x - this.x);
      info.inCone = !hidden && d < G.coneRange && Math.abs(angDiff(toPlayer, this.facing)) < (G.coneHalfAngleDeg * Math.PI) / 180;
      if ((info.inCone || info.inRadius) && CSim.Sight.hasLineOfSight(map, this, player)) info.visible = true;
      return info;
    }

    update(dt, ctx) {
      const G = CSim.Config.guard, { player, map } = ctx;
      this.t += dt; this.noiseCd = Math.max(0, this.noiseCd - dt);
      if (this.caught) return;
      const ignore = CSim.state.id.status === 'VALID';                   // a valid ID card: the guard waves you through
      const p = ignore ? { dist: 1e9, visible: false } : this.perceive(player, map);
      this.sees = p.visible;

      // --- detection meter ---
      if (this.grace > 0) { this.grace -= dt; }
      else if (p.visible) {
        const closeness = p.inRadius ? G.radiusMult : 1 + (1 - Math.min(1, p.dist / G.coneRange));
        this.meter = Math.min(1, this.meter + (closeness / G.detectTime) * dt);
        this.lastKnown = { x: player.x, y: player.y };
      } else if (this.state !== 'CHASE') this.meter = Math.max(0, this.meter - G.decay * dt);

      // --- hearing: running nearby draws the guard over ---
      if (!ignore && this.grace <= 0 && player.running && player.moving && !player.hidden && p.dist < G.hearRadius &&
          this.noiseCd <= 0 && (this.state === 'PATROL' || this.state === 'RETURN')) {
        this.lastKnown = { x: player.x, y: player.y }; this.noiseCd = 4; this.startSearch(0.35);
      }

      switch (this.state) {
        case 'PATROL': this.doPatrol(dt, ctx); if (this.meter >= G.suspicionAt) this.state = 'SUSPICIOUS'; break;
        case 'SUSPICIOUS':
          if (this.lastKnown) this.turnToward(Math.atan2(this.lastKnown.y - this.y, this.lastKnown.x - this.x), dt);
          if (this.meter >= 1) this.startChase(); else if (this.meter <= 0.02) this.state = 'PATROL';
          break;
        case 'CHASE': this.doChase(dt, ctx, p); break;
        case 'SEARCH': this.doSearch(dt, ctx); if (this.meter >= 1) this.startChase(); break;
        case 'RETURN': this.doReturn(dt, ctx); if (this.meter >= G.suspicionAt) this.state = 'SUSPICIOUS'; break;
      }
      if (this.state !== 'CHASE' && this.meter >= 1 && p.visible) this.startChase();
    }

    startChase() { this.state = 'CHASE'; this.path = null; this.repathT = 0; this.lostT = 0; }
    startSearch(meter) { this.state = 'SEARCH'; this.path = null; this.repathT = 0; this.searchT = 0; this.meter = Math.max(this.meter, meter || 0); }

    // ---------- behaviours ----------
    doPatrol(dt, ctx) {
      const wps = this.def.patrol, wp = wps[this.wpIndex];
      if (this.wait > 0) {                                               // pause at a waypoint and scan left/right
        this.wait -= dt; this.turnToward((wp.look != null ? wp.look : this.facing) + Math.sin(this.t * 1.6) * 0.7, dt, 2);
        if (this.wait <= 0) this.wpIndex = (this.wpIndex + 1) % wps.length;
        return;
      }
      if (this.moveTo(wp, CSim.Config.guard.walkSpeed, dt, ctx, 8)) this.wait = wp.wait || 0.4;
    }
    doChase(dt, ctx, p) {
      const G = CSim.Config.guard, pl = ctx.player;
      if (p.visible) { this.lostT = 0; this.lastKnown = { x: pl.x, y: pl.y }; } else this.lostT += dt;
      if (p.dist < G.catchDistance && (p.visible || p.dist < G.catchDistance - 4)) {
        this.caught = true; CSim.state.stealth.catches++;
        CSim.events.emit(CSim.Events.PLAYER_CAUGHT, { by: 'guard' }); return;
      }
      if (this.lostT > G.loseTime) { this.startSearch(0.5); return; }
      this.moveTo(this.lastKnown || pl, G.chaseSpeed, dt, ctx, 6);
    }
    doSearch(dt, ctx) {
      const G = CSim.Config.guard;
      if (!this.lastKnown) { this.state = 'RETURN'; return; }
      if (this.moveTo(this.lastKnown, G.walkSpeed * 1.4, dt, ctx, 10)) {   // arrived: look around
        this.searchT += dt; this.turnToward(this.facing + Math.sin(this.t * 2.2) * 1.2, dt, 3);
        if (this.searchT > G.searchTime) { this.meter = 0; this.lastKnown = null; this.state = 'RETURN'; this.path = null; }
      }
    }
    doReturn(dt, ctx) {                                                   // walk back to the nearest patrol waypoint
      const wps = this.def.patrol; let bi = 0, bd = 1e9;
      wps.forEach((w, i) => { const d = Math.hypot(w.x - this.x, w.y - this.y); if (d < bd) { bd = d; bi = i; } });
      this.wpIndex = bi;
      if (this.moveTo(wps[bi], CSim.Config.guard.walkSpeed, dt, ctx, 8)) { this.state = 'PATROL'; this.wait = 0; }
    }

    // ---------- movement ----------
    turnToward(angle, dt, rateMul) {
      const maxStep = CSim.Config.guard.turnRate * (rateMul || 1) * dt, d = angDiff(angle, this.facing);
      this.facing += Math.max(-maxStep, Math.min(maxStep, d));
    }
    /* Follow an A* path to `target`. Returns true once within `arrive` px of it. */
    moveTo(target, speed, dt, ctx, arrive) {
      if (Math.hypot(target.x - this.x, target.y - this.y) <= arrive) { this.path = null; return true; }
      this.repathT -= dt;
      if (!this.path || this.repathT <= 0 || this.pathTarget !== target) {
        this.path = CSim.Nav.findPath(ctx.map, this, target); this.pathTarget = target; this.repathT = this.state === 'CHASE' ? 0.35 : 2;
      }
      let node = this.path && this.path[0];
      while (node && Math.hypot(node.x - this.x, node.y - this.y) < 5) { this.path.shift(); node = this.path[0]; }
      const goal = node || target;
      const dx = goal.x - this.x, dy = goal.y - this.y, len = Math.hypot(dx, dy) || 1;
      this.turnToward(Math.atan2(dy, dx), dt, 1.6);
      const step = Math.min(speed * dt, len);
      const before = { x: this.x, y: this.y };
      CSim.Collision.moveAndCollide(this.body, (dx / len) * step, (dy / len) * step, ctx.map.solids, ctx.map.bounds);
      this.walkPhase += Math.hypot(this.x - before.x, this.y - before.y) * 0.11;
      return false;
    }

    // ---------- drawing ----------
    /* Vision cone clipped by obstacles + awareness ring + sprite. World coordinates shifted by the camera. */
    render(ctx, cam, map, debug) {
      const G = CSim.Config.guard, cx = this.x - cam.x, cy = this.y - cam.y, half = (G.coneHalfAngleDeg * Math.PI) / 180;
      const tint = { PATROL: '255,214,64', RETURN: '255,214,64', SUSPICIOUS: '255,150,40', SEARCH: '255,150,40', CHASE: '235,55,50' }[this.state];
      if (cam.visible({ x: this.x - G.coneRange, y: this.y - G.coneRange, w: G.coneRange * 2, h: G.coneRange * 2 })) {
        ctx.save();
        if (CSim.state.id.status === 'VALID') ctx.globalAlpha = 0.3;      // valid ID: his cone is no threat to you, so draw it faint
        ctx.beginPath(); ctx.moveTo(cx, cy);
        const N = 34;
        for (let i = 0; i <= N; i++) {
          const a = this.facing - half + (2 * half * i) / N, d = CSim.Sight.castRay(map, this.x, this.y, a, G.coneRange);
          ctx.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
        }
        ctx.closePath(); ctx.fillStyle = `rgba(${tint},${0.16 + 0.22 * this.meter})`; ctx.fill();
        ctx.strokeStyle = `rgba(${tint},0.55)`; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.setLineDash([5, 6]); ctx.strokeStyle = `rgba(${tint},0.35)`; ctx.beginPath(); ctx.arc(cx, cy, G.radius, 0, 7); ctx.stroke();
        if (debug) { ctx.strokeStyle = 'rgba(0,255,255,0.5)'; ctx.beginPath(); ctx.arc(cx, cy, G.hearRadius, 0, 7); ctx.stroke(); }
        ctx.restore();
      }
      if (debug && this.path) { ctx.save(); ctx.strokeStyle = 'cyan'; ctx.beginPath(); ctx.moveTo(cx, cy); this.path.forEach((n) => ctx.lineTo(n.x - cam.x, n.y - cam.y)); ctx.stroke(); ctx.restore(); }
      this.drawSprite(ctx, cx, cy);
    }
    drawSprite(ctx, cx, cy) {
      const c = Math.cos(this.facing), sn = Math.sin(this.facing);
      const dir = Math.abs(c) > Math.abs(sn) ? (c > 0 ? 'right' : 'left') : (sn > 0 ? 'down' : 'up');
      const moving = this._wp !== this.walkPhase; this._wp = this.walkPhase;
      ctx.save(); ctx.translate(Math.round(cx), Math.round(cy + 6));
      CSim.Sprites.person(ctx, { kind: 'guard', dir, phase: this.walkPhase, moving, chase: this.state === 'CHASE' });
      ctx.restore();
    }
  }

  CSim.Guard = Guard;
})(globalThis);
