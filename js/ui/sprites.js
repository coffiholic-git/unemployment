/* Character sprites, realistic style: adult proportions (~7 heads), no outlines, soft gradient shading,
   two-segment limbs with a walk/run cycle, fabric folds, small natural facial features.
   One drawer for the student and the guard. Origin = point between the feet. Drawing only - no game rules. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});

  const STYLES = {
    student: {
      skin: '#d9a07a', skinLt: '#ecbd98', skinDk: '#a8704f', hair: '#1d130f', hairLt: '#3a2a22',
      top: '#c92f6e', topLt: '#e25890', topDk: '#8f1c4d', pants: '#3b5683', pantsLt: '#5b78a6', pantsDk: '#243553',
      shoe: '#ececec', shoeDk: '#a5a5ad', sw: 16, hw: 14, depth: 9, lw: 5.6, aw: 4.2, shoulderY: -42, hipY: -24, headR: 4.5, belly: 0,
    },
    guard: {
      skin: '#c88f68', skinLt: '#dca983', skinDk: '#9a6644', hair: '#1a110c', hairLt: '#2c1e16',
      top: '#3a5680', topLt: '#5877a3', topDk: '#223653', pants: '#1f2a40', pantsLt: '#34415c', pantsDk: '#121927',
      shoe: '#141418', shoeDk: '#000', sw: 21, hw: 19, depth: 12, lw: 7, aw: 5.2, shoulderY: -42, hipY: -24, headR: 4.9, belly: 2.2,
    },
  };

  const lin = (ctx, x0, x1, a, b, c) => { const gr = ctx.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, a); gr.addColorStop(0.5, b); gr.addColorStop(1, c); return gr; };
  const ell = (ctx, x, y, rx, ry, fill, rot = 0) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, 7); ctx.fillStyle = fill; ctx.fill(); };
  /* A rounded limb segment with a light edge so it reads as a cylinder. */
  function limb(ctx, x1, y1, x2, y2, w, dark, light) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = dark; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = light; ctx.lineWidth = w * 0.5; ctx.beginPath(); ctx.moveTo(x1 - w * 0.14, y1); ctx.lineTo(x2 - w * 0.14, y2); ctx.stroke();
  }
  function shoe(ctx, S, x, y, side, lift) {
    const len = side ? 8 : 5.2, h = 3.6;
    ctx.fillStyle = S.shoeDk; ctx.beginPath(); ctx.ellipse(side ? x + 1.6 : x, y - 0.6 - lift, len / 2, h / 2 + 0.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = S.shoe; ctx.beginPath(); ctx.ellipse(side ? x + 1.6 : x, y - 1.4 - lift, len / 2 - 0.2, h / 2, 0, 0, 7); ctx.fill();
  }

  const Sprites = {
    /* opts: kind 'student'|'guard', dir 'up'|'down'|'left'|'right', phase, moving, run, chase */
    person(ctx, o) {
      const S = STYLES[o.kind || 'student'], guard = o.kind === 'guard';
      const dir = o.dir || 'down', side = dir === 'left' || dir === 'right', up = dir === 'up';
      const amp = o.moving ? (o.run || o.chase ? 8 : 5.5) : 0, ph = o.phase || 0, sw = Math.sin(ph) * amp, bob = o.moving ? Math.abs(Math.cos(ph)) * -1.3 : 0;
      ctx.save();
      if (dir === 'left') ctx.scale(-1, 1);
      // contact shadow
      ell(ctx, 0, 1, S.sw * 0.75, 4.2, 'rgba(0,0,0,0.16)'); ell(ctx, 0, 1, S.sw * 0.5, 2.8, 'rgba(0,0,0,0.22)');

      // ---- legs ----
      const hipY = S.hipY + bob * 0.5, lw = S.lw;
      const leg = (hx, fx, lift, dark) => {
        const ax = hx + fx, ay = -1.4 - lift, kx = hx + fx * 0.45 + (side ? 1.4 * (lift > 0 ? 1.8 : 0.6) : 0), ky = hipY + (ay - hipY) * 0.5;
        limb(ctx, hx, hipY, kx, ky, lw, dark ? S.pantsDk : S.pants, dark ? S.pants : S.pantsLt);
        limb(ctx, kx, ky, ax, ay, lw * 0.86, dark ? S.pantsDk : S.pants, dark ? S.pants : S.pantsLt);
        shoe(ctx, S, ax, 0, side, lift);
        if (!guard && !dark) { ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(hx + 1, hipY + 3); ctx.lineTo(kx + 0.6, ky + 1); ctx.stroke(); }   // faded denim highlight
      };
      if (side) { leg(0, -sw, Math.max(0, sw) * 0.35, true); leg(0, sw, Math.max(0, -sw) * 0.35, false); }
      else { const sp = S.hw * 0.26; leg(-sp, 0, Math.max(0, sw) * 0.3, false); ctx.save(); leg(sp, 0, Math.max(0, -sw) * 0.3, false); ctx.restore(); if (o.moving) { /* feet alternate vertically in front/back view */ } }

      ctx.translate(0, bob);
      const sy = S.shoulderY, tw = side ? S.depth : S.sw, hw = side ? S.depth - 1 : S.hw;

      // ---- backpack behind torso (student) ----
      if (!guard && (side || up)) {
        const bx = side ? -tw / 2 - 4.2 : -S.sw / 2 - 1, bw = side ? 6.5 : S.sw + 2, bh = 17;
        ctx.fillStyle = lin(ctx, bx, bx + bw, '#4a3a78', '#2f2354', '#1c1436'); CSim.UI.roundRect(ctx, bx, sy + 1.5, bw, bh, 3); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(bx + 1, sy + 10, bw - 2, 1);                                  // zip line
      }
      // far arm (side view)
      const arm = (ox, handDX, handDY, dark) => {
        const sx = ox, shy = sy + 2.2, hx = sx + handDX, hy = shy + handDY, ex = sx + handDX * 0.45 + (side ? 1.2 : 0), ey = shy + handDY * 0.52;
        limb(ctx, sx, shy, ex, ey, S.aw, dark ? S.topDk : S.top, dark ? S.top : S.topLt);
        limb(ctx, ex, ey, hx, hy, S.aw * 0.88, dark ? S.topDk : S.top, dark ? S.top : S.topLt);
        ell(ctx, hx, hy + 1.2, 1.9, 2.3, dark ? S.skinDk : S.skin);
      };
      const armLen = 17;
      if (side) arm(0, -sw * 0.8, armLen - Math.abs(sw) * 0.25, true);

      // ---- torso ----
      const tb = S.belly, topY = sy, botY = S.hipY + 1;
      ctx.beginPath(); ctx.moveTo(-tw / 2, topY + 2); ctx.quadraticCurveTo(-tw / 2, topY - 0.5, -tw / 2 + 3, topY - 0.5); ctx.lineTo(tw / 2 - 3, topY - 0.5); ctx.quadraticCurveTo(tw / 2, topY - 0.5, tw / 2, topY + 2);
      ctx.quadraticCurveTo(tw / 2 + tb, (topY + botY) / 2, hw / 2 + tb * 0.5, botY); ctx.lineTo(-hw / 2 - tb * 0.5, botY); ctx.quadraticCurveTo(-tw / 2 - tb, (topY + botY) / 2, -tw / 2, topY + 2); ctx.closePath();
      ctx.fillStyle = lin(ctx, -tw / 2 - tb, tw / 2 + tb, S.topLt, S.top, S.topDk); ctx.fill();
      // fabric folds + soft shading under the chest
      ctx.strokeStyle = 'rgba(0,0,0,0.13)'; ctx.lineWidth = 0.9; ctx.beginPath();
      ctx.moveTo(-tw * 0.25, botY - 9); ctx.quadraticCurveTo(-tw * 0.1, botY - 6, -tw * 0.18, botY - 1); ctx.moveTo(tw * 0.22, botY - 11); ctx.quadraticCurveTo(tw * 0.3, botY - 6, tw * 0.2, botY - 1); ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(-hw / 2 - tb * 0.5, botY - 2.5, hw + tb, 2.5);
      if (!guard) {
        if (!up) {
          // hood bunched at the neck + drawstrings + kangaroo pocket
          ctx.fillStyle = S.topDk; ctx.beginPath(); ctx.ellipse(side ? -0.5 : 0, sy + 0.8, side ? 3.6 : 6, 2.6, 0, 0, 7); ctx.fill();
          if (!side) { ctx.strokeStyle = '#efe6ee'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-1.8, sy + 2); ctx.lineTo(-2, sy + 8); ctx.moveTo(1.8, sy + 2); ctx.lineTo(2, sy + 8); ctx.stroke();
            ctx.fillStyle = 'rgba(0,0,0,0.14)'; ctx.beginPath(); ctx.moveTo(-5, botY - 8); ctx.lineTo(5, botY - 8); ctx.lineTo(6, botY - 1); ctx.lineTo(-6, botY - 1); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#2f2354'; ctx.fillRect(-tw / 2 + 1.2, sy + 1, 2, 13); ctx.fillRect(tw / 2 - 3.2, sy + 1, 2, 13); }                 // backpack straps
        } else { ctx.fillStyle = S.topDk; ctx.beginPath(); ctx.ellipse(0, sy + 1.2, 5.5, 2.6, 0, 0, 7); ctx.fill(); }
        ctx.fillStyle = S.topDk; ctx.fillRect(-hw / 2 - 0.5, botY - 2, hw + 1, 2);                                                           // ribbed hem
      } else {
        ctx.fillStyle = '#0d0f16'; ctx.fillRect(-hw / 2 - tb * 0.5, botY - 3.2, hw + tb, 3.2);                                               // leather belt
        if (!up) { ctx.fillStyle = '#c9a444'; ctx.fillRect(side ? 1 : -1.8, botY - 3.4, 3.6, 3.6); }
        if (!up && !side) {
          ctx.fillStyle = S.topDk; ctx.fillRect(-8, sy + 6, 5.5, 5);                                                                          // chest pocket
          ctx.fillStyle = '#c9a444'; ctx.beginPath(); ctx.moveTo(3, sy + 5); ctx.lineTo(6.5, sy + 5); ctx.lineTo(6.5, sy + 9); ctx.lineTo(4.8, sy + 10.5); ctx.lineTo(3, sy + 9); ctx.closePath(); ctx.fill();   // badge
          ctx.fillStyle = '#e8e8ee'; ctx.fillRect(-0.6, sy + 1, 1.2, botY - sy - 4);                                                           // shirt placket
          ctx.fillStyle = '#10131c'; CSim.UI.roundRect(ctx, 6.5, sy - 0.5, 3.2, 6.5, 1); ctx.fill();                                          // shoulder radio
          ctx.fillStyle = S.topDk; ctx.fillRect(-tw / 2 + 0.5, sy - 0.2, 5, 1.8); ctx.fillRect(tw / 2 - 5.5, sy - 0.2, 5, 1.8);                  // epaulettes
        }
        if (side) { ctx.fillStyle = '#c9a444'; ctx.fillRect(-1.2, sy + 5, 2.8, 3); ctx.fillStyle = '#10131c'; ctx.fillRect(-1, botY - 9, 2.4, 6); }   // badge + baton holder
        if (up) { ctx.fillStyle = '#10131c'; CSim.UI.roundRect(ctx, -2, sy - 0.5, 4, 5, 1); ctx.fill(); }
      }
      // collar / neck
      ell(ctx, side ? -0.4 : 0, sy - 1.6, 2.7, 2.6, S.skinDk);
      if (guard) { ctx.fillStyle = S.topDk; ctx.fillRect(side ? -2.6 : -4.4, sy - 0.8, side ? 4.4 : 8.8, 2.2); }

      // near arms
      if (!side) { arm(-tw / 2 + 0.6, -0.8 + sw * 0.02, armLen - 1 - Math.max(0, sw) * 0.5, false); arm(tw / 2 - 0.6, 0.8 - sw * 0.02, armLen - 1 - Math.max(0, -sw) * 0.5, false); }
      else arm(0, sw * 0.8, armLen - Math.abs(sw) * 0.25, false);

      // ---- head ----
      const hr = S.headR, hx = side ? 1.2 : 0, hy = sy - 6.2;
      ctx.fillStyle = lin(ctx, hx - hr, hx + hr, S.skinLt, S.skin, S.skinDk); ctx.beginPath(); ctx.ellipse(hx, hy, hr * 0.92, hr * 1.1, 0, 0, 7); ctx.fill();
      if (side) { ell(ctx, hx - 1.8, hy + 0.5, 1.2, 1.7, S.skinDk); }                                                                          // ear
      // hair
      if (!guard) {
        ctx.fillStyle = S.hair; ctx.beginPath();
        if (up) ctx.ellipse(hx, hy - 0.2, hr * 0.98, hr * 1.14, 0, 0, 7);
        else if (side) { ctx.ellipse(hx - 0.8, hy - 1.2, hr * 0.95, hr * 0.95, 0, Math.PI * 0.55, Math.PI * 2.0); ctx.lineTo(hx + hr * 0.7, hy - 2.2); ctx.lineTo(hx - 0.5, hy + 1.2); }
        else { ctx.ellipse(hx, hy - 1.6, hr * 0.98, hr * 0.98, 0, Math.PI * 1.0, Math.PI * 2.0); ctx.quadraticCurveTo(hx + hr * 0.5, hy - 3.2, hx, hy - 2.7); ctx.quadraticCurveTo(hx - hr * 0.6, hy - 3, hx - hr * 0.95, hy - 1.4); }
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = S.hairLt; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(hx - 2, hy - hr * 0.9); ctx.quadraticCurveTo(hx, hy - hr * 1.15, hx + 2.4, hy - hr * 0.75); ctx.stroke();
      }
      // face
      if (!up) {
        const fx = side ? hx + 2.3 : hx, es = side ? 0 : 1.9;
        ctx.fillStyle = '#20120d';
        if (side) ell(ctx, fx, hy + 0.3, 0.8, 0.9, '#20120d'); else { ell(ctx, fx - es, hy + 0.3, 0.8, 0.9, '#20120d'); ell(ctx, fx + es, hy + 0.3, 0.8, 0.9, '#20120d'); }
        ctx.strokeStyle = S.hair; ctx.lineWidth = 0.8; ctx.beginPath();
        if (side) { ctx.moveTo(fx - 1.1, hy - 1.3); ctx.lineTo(fx + 1.3, hy - 1.2); } else { ctx.moveTo(fx - es - 1.2, hy - 1.3); ctx.lineTo(fx - es + 1.1, hy - 1.4); ctx.moveTo(fx + es - 1.1, hy - 1.4); ctx.lineTo(fx + es + 1.2, hy - 1.3); }
        ctx.stroke();
        ctx.strokeStyle = S.skinDk; ctx.lineWidth = 0.7; ctx.beginPath();                                                                       // nose
        if (side) { ctx.moveTo(fx + 1.3, hy + 0.4); ctx.lineTo(fx + 2.3, hy + 1.9); ctx.lineTo(fx + 1.2, hy + 2.2); } else { ctx.moveTo(fx - 0.3, hy + 0.9); ctx.lineTo(fx - 0.6, hy + 2.1); ctx.lineTo(fx + 0.6, hy + 2.1); }
        ctx.stroke();
        if (guard) { ctx.fillStyle = S.hair; ctx.beginPath(); if (side) ctx.ellipse(fx + 1.3, hy + 3.2, 2, 0.8, 0, 0, 7); else { ctx.ellipse(fx - 1.2, hy + 3.2, 1.7, 0.8, 0.15, 0, 7); ctx.ellipse(fx + 1.2, hy + 3.2, 1.7, 0.8, -0.15, 0, 7); } ctx.fill(); }   // moustache
        ctx.strokeStyle = o.chase ? '#5a1218' : '#7a3b30'; ctx.lineWidth = 0.8; ctx.beginPath();
        if (o.chase) ctx.ellipse(fx + (side ? 1.2 : 0), hy + 4.4, 1.3, 0.9, 0, 0, 7); else { ctx.moveTo(fx + (side ? 0.2 : -1.2), hy + 4.4); ctx.lineTo(fx + (side ? 2.4 : 1.2), hy + 4.4); }
        ctx.stroke();
      }
      // guard cap
      if (guard) {
        const cw = hr + 1.5;
        ctx.fillStyle = lin(ctx, hx - cw, hx + cw, '#2b4068', '#1b2a4a', '#0e1830');
        ctx.beginPath(); ctx.ellipse(hx, hy - 2.6, cw, 4.4, 0, Math.PI, 0); ctx.lineTo(hx + cw, hy - 1.8); ctx.lineTo(hx - cw, hy - 1.8); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#0b1226'; ctx.fillRect(hx - cw, hy - 3.4, cw * 2, 1.7);
        if (!up) {
          ctx.fillStyle = '#0a0f1e'; ctx.beginPath();
          if (side) ctx.ellipse(hx + cw + 1.2, hy - 1.6, 4.6, 1.5, 0, 0, 7); else ctx.ellipse(hx, hy - 1.4, cw + 0.4, 2, 0, 0, Math.PI);
          ctx.fill(); ell(ctx, side ? hx + 2.4 : hx, hy - 5.3, 1.3, 1.3, '#c9a444');
        }
      }
      ctx.restore();
    },
  };
  CSim.Sprites = Sprites;
})(globalThis);
