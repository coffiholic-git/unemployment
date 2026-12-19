/* Player: movement (walk / run), facing, collision. No rendering of HUD here, only the sprite.
   x,y is the centre of an 18x18 body at the player's feet. Reads speeds from CSim.Config.player. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});

  class Player {
    constructor(x, y) {
      const size = CSim.Config.player.bodySize;
      this.body = { x, y, w: size, h: size };
      this.facing = 'down';      // up | down | left | right
      this.moving = false; this.running = false; this.hidden = false; this.hideObject = null;
      this.walkPhase = 0;        // advances with distance travelled; drives the leg animation
      this.speedNow = 0;
      this.heading = Math.PI / 2; // continuous facing angle (radians, 0 = east, PI/2 = south); used by the 3D view
    }
    get x() { return this.body.x; }
    get y() { return this.body.y; }
    teleport(x, y) { this.body.x = x; this.body.y = y; this.moving = false; }

    /* Direction from input: WASD or arrow keys. Returns a unit vector (diagonals normalised) or {0,0}. */
    static readDirection(input) {
      const dx = (input.isDown('KeyD') || input.isDown('ArrowRight') ? 1 : 0) - (input.isDown('KeyA') || input.isDown('ArrowLeft') ? 1 : 0);
      const dy = (input.isDown('KeyS') || input.isDown('ArrowDown') ? 1 : 0) - (input.isDown('KeyW') || input.isDown('ArrowUp') ? 1 : 0);
      const len = Math.hypot(dx, dy);
      return len ? { x: dx / len, y: dy / len } : { x: 0, y: 0 };
    }

    /* Closest cover object (solid tagged hide:true) within reach, or null. Reach = distance from body centre to the rect. */
    nearestCover(solids, reach = 24) {
      let best = null, bd = reach;
      for (const s of solids) {
        if (!s.hide) continue;
        const dx = Math.max(s.x - this.x, 0, this.x - (s.x + s.w)), dy = Math.max(s.y - this.y, 0, this.y - (s.y + s.h));
        const d = Math.hypot(dx, dy); if (d <= bd) { bd = d; best = s; }
      }
      return best;
    }
    hideBehind(obj) { this.hidden = true; this.hideObject = obj; this.moving = false; this.running = false; }
    unhide() { this.hidden = false; this.hideObject = null; }

    update(dt, input, solids, bounds) {
      const P = CSim.Config.player;
      const dir = Player.readDirection(input);
      if (Player.viewYaw && (dir.x || dir.y)) {            // 3D camera orbit: W/A/S/D are relative to where the camera looks
        const c = Math.cos(Player.viewYaw), s = Math.sin(Player.viewYaw), dx = dir.x, dy = dir.y;
        dir.x = dx * c + dy * s; dir.y = -dx * s + dy * c;
      }
      if (dir.x || dir.y) this.heading = Math.atan2(dir.y, dir.x);
      if (this.hidden) {                                   // crouching: any movement key stands you up, otherwise stay put
        if (dir.x || dir.y) this.unhide(); else { this.moving = false; this.running = false; this.speedNow = 0; return; }
      }
      this.running = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
      const speed = this.running ? P.runSpeed : P.walkSpeed;
      const before = { x: this.body.x, y: this.body.y };
      if (dir.x || dir.y) {
        CSim.Collision.moveAndCollide(this.body, dir.x * speed * dt, dir.y * speed * dt, solids, bounds);
        if (Math.abs(dir.x) > Math.abs(dir.y)) this.facing = dir.x > 0 ? 'right' : 'left';
        else this.facing = dir.y > 0 ? 'down' : 'up';
      }
      const moved = Math.hypot(this.body.x - before.x, this.body.y - before.y);
      this.moving = moved > 0.01;                 // false when pushing against a wall
      this.speedNow = dt > 0 ? moved / dt : 0;
      if (this.moving) this.walkPhase += moved * 0.11;
    }

    /* Simple student sprite: shadow, legs, hoodie, backpack (on the back), head. */
    render(ctx, camX = 0, camY = 0) {
      const x = this.body.x - camX, y = this.body.y - camY, c = CSim.Config.ui.colors;
      ctx.save(); ctx.translate(Math.round(x), Math.round(y + 6));
      if (this.hidden) { ctx.globalAlpha = 0.6; ctx.scale(0.85, 0.7); }                   // crouched behind cover
      CSim.Sprites.person(ctx, { kind: 'student', dir: this.facing, phase: this.walkPhase, moving: this.moving, run: this.running });
      ctx.restore();
    }
  }

  Player.viewYaw = 0;   // set by CSim.View3D each frame; 0 = classic 2D controls

  function UI_round(ctx, x, y, w, h, r) { CSim.UI.roundRect(ctx, x, y, w, h, r); }

  CSim.Player = Player;
})(globalThis);
