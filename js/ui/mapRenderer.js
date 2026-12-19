/* Draws a map (ground, solids, safe-zone marker) and the overhead layer (tree canopies, gate arch).
   Style follows the reference photos: asphalt road with black/white kerbs, orange/cream blocks, palms, cream walls.
   Everything off-screen is skipped (camera culling). Placeholder art: photos are reference only (see ASSET_CATALOG.md). */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  const COL = {
    grass: '#5d9a47', grassDark: '#4f8a3b', street: '#4a4a4f', asphalt: '#5a5a60', paving: '#e7d3b1', pavingLine: '#d2bb94',
    wall: '#eadfc6', wallTop: '#cdbf9f', orange: '#f26a21', orangeDark: '#c24e10', cream: '#fff0d6', creamDark: '#e4cfa6',
    court: '#2f8f83', courtLine: '#e9f6f3', clay: '#c4663a', dirt: '#a9835a', hedge: '#2f7a3a', hedgeLight: '#3f9a4b',
    pot: '#c8502b', fence: '#303844', glass: 'rgba(11,26,46,0.6)',
  };

  const rect = (ctx, c, o, dx, dy) => { ctx.fillStyle = c; ctx.fillRect(o.x - dx, o.y - dy, o.w, o.h); };

  function drawGround(ctx, cam, map) {
    ctx.fillStyle = COL.grass; ctx.fillRect(0, 0, cam.vw, cam.vh);
    // light grass stripes so movement reads clearly on a plain lawn
    ctx.fillStyle = COL.grassDark;
    const off = (cam.x % 80);
    for (let x = -off; x < cam.vw; x += 80) ctx.fillRect(x, 0, 40, cam.vh);
    const dx = cam.x, dy = cam.y;
    for (const r of map.ground) {
      if (!cam.visible(r)) continue;
      if (r.kind === 'street') {
        rect(ctx, COL.street, r, dx, dy);
        ctx.fillStyle = '#e8e8e0';                                       // centre dashes
        for (let x = Math.floor(r.x / 80) * 80; x < r.x + r.w; x += 80) ctx.fillRect(x - dx, r.y + r.h / 2 - 2 - dy, 40, 4);
      } else if (r.kind === 'road') {
        rect(ctx, COL.asphalt, r, dx, dy);
        ctx.fillStyle = '#e8e8e0';
        ctx.fillRect(r.x + 4 - dx, r.y - dy, 3, r.h); ctx.fillRect(r.x + r.w - 7 - dx, r.y - dy, 3, r.h);        // white edge lines
        for (let y = r.y; y < r.y + r.h; y += 50) ctx.fillRect(r.x + r.w / 2 - 1.5 - dx, y - dy, 3, 26);          // centre line
        // black/white kerb strips along both edges (as in the photos)
        for (let y = r.y; y < r.y + r.h; y += 20) {
          ctx.fillStyle = (y / 20) % 2 ? '#111' : '#f4f4f4';
          ctx.fillRect(r.x - 8 - dx, y - dy, 8, 20); ctx.fillRect(r.x + r.w - dx, y - dy, 8, 20);
        }
      } else if (r.kind === 'plaza') {
        rect(ctx, COL.paving, r, dx, dy); ctx.strokeStyle = COL.pavingLine; ctx.lineWidth = 1;
        for (let x = r.x; x <= r.x + r.w; x += 40) { ctx.beginPath(); ctx.moveTo(x - dx, r.y - dy); ctx.lineTo(x - dx, r.y + r.h - dy); ctx.stroke(); }
        for (let y = r.y; y <= r.y + r.h; y += 40) { ctx.beginPath(); ctx.moveTo(r.x - dx, y - dy); ctx.lineTo(r.x + r.w - dx, y - dy); ctx.stroke(); }
      } else if (r.kind === 'courtFloor') {
        rect(ctx, COL.court, r, dx, dy); ctx.strokeStyle = COL.courtLine; ctx.lineWidth = 3;
        ctx.strokeRect(r.x + 10 - dx, r.y + 10 - dy, r.w - 20, r.h - 20);
        ctx.beginPath(); ctx.moveTo(r.x + r.w / 2 - dx, r.y + 10 - dy); ctx.lineTo(r.x + r.w / 2 - dx, r.y + r.h - 10 - dy); ctx.stroke();
        ctx.beginPath(); ctx.arc(r.x + r.w / 2 - dx, r.y + r.h / 2 - dy, 32, 0, 7); ctx.stroke();
      } else if (r.kind === 'clay') {
        rect(ctx, COL.clay, r, dx, dy); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2;
        ctx.strokeRect(r.x + 14 - dx, r.y + 14 - dy, r.w - 28, r.h - 28);
      } else if (r.kind === 'lane') {
        rect(ctx, COL.dirt, r, dx, dy);
      } else if (r.kind === 'lawnPatch') {
        ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(r.x - dx, r.y - dy, r.w, r.h);
      }
    }
  }

  function label(ctx, text, cx, cy, size, color) {
    if (!text) return;
    ctx.font = `800 ${size}px Segoe UI, Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = color; ctx.fillText(text, cx, cy);
  }

  function drawSolid(ctx, s, dx, dy) {
    const x = s.x - dx, y = s.y - dy, w = s.w, h = s.h;
    switch (s.kind) {
      case 'wall':
        ctx.fillStyle = COL.wall; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = COL.wallTop; ctx.fillRect(x, y, w, 4); break;
      case 'pillar':
        ctx.fillStyle = '#2b3038'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#4a5260'; ctx.fillRect(x, y, w, 5); break;
      case 'gateLeaf':
        ctx.fillStyle = '#c9ccd2'; ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = '#2b3038'; ctx.lineWidth = 2; ctx.beginPath();
        for (let gx = x + 6; gx < x + w; gx += 8) { ctx.moveTo(gx, y + 2); ctx.lineTo(gx, y + h - 2); } ctx.stroke(); break;
      case 'desk':
        ctx.fillStyle = '#8a6a48'; ctx.fillRect(x + 4, y + 10, w - 8, h - 14);                  // table
        ctx.fillStyle = '#3b6fb6'; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 22, Math.PI, 0); ctx.lineTo(x + w / 2 + 22, y + h / 2); ctx.closePath(); ctx.fill(); // umbrella
        ctx.fillStyle = '#fff'; ctx.font = '700 9px Arial'; ctx.textAlign = 'center'; ctx.fillText('SECURITY', x + w / 2, y + h - 6); break;
      case 'planter':
        ctx.fillStyle = COL.pot; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, w / 2, 0, 7); ctx.fill();
        ctx.fillStyle = COL.hedgeLight; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, w / 2 - 4, 0, 7); ctx.fill(); break;
      case 'hedge':
        ctx.fillStyle = COL.hedge; CSim.UI.roundRect(ctx, x, y, w, h, 10); ctx.fill();
        ctx.fillStyle = COL.hedgeLight; CSim.UI.roundRect(ctx, x + 4, y + 3, w - 8, h * 0.45, 8); ctx.fill(); break;
      case 'bikeShed':
        ctx.fillStyle = '#7b8794'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#4e5967'; ctx.fillRect(x, y, w, 8);
        ctx.fillStyle = '#222'; for (let i = 0; i < 4; i++) ctx.fillRect(x + 8 + i * 18, y + 18, 5, h - 26); break;
      case 'bus':
        ctx.fillStyle = '#f5b301'; CSim.UI.roundRect(ctx, x, y, w, h, 8); ctx.fill();
        ctx.fillStyle = '#d99a00'; ctx.fillRect(x + 8, y + 12, w - 16, h - 40);
        ctx.fillStyle = COL.glass; ctx.fillRect(x + 10, y + h - 26, w - 20, 16);               // windscreen (front = south)
        ctx.fillStyle = '#fff'; ctx.font = '700 11px Arial'; ctx.textAlign = 'center'; ctx.fillText('COLLEGE BUS', x + w / 2, y + h / 2 - 14); break;
      case 'fence':
        ctx.fillStyle = COL.fence; ctx.fillRect(x, y, w, h); break;
      case 'hoop':
        ctx.fillStyle = '#222'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#e35d2b'; ctx.fillRect(x + 2, y + 24, w - 4, 12); break;
      case 'plane':
        ctx.fillStyle = '#d7dde5'; ctx.fillRect(x, y + 12, w, 12);                               // fuselage
        ctx.fillStyle = '#b4bdc9'; ctx.beginPath(); ctx.moveTo(x + 30, y + 18); ctx.lineTo(x + 52, y - 12); ctx.lineTo(x + 58, y - 12); ctx.lineTo(x + 56, y + 18); ctx.lineTo(x + 58, y + 48); ctx.lineTo(x + 52, y + 48); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#c0392b'; ctx.fillRect(x, y + 14, 8, 8); break;
      case 'trunk':
        ctx.fillStyle = '#5a3c24'; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, w / 2, 0, 7); ctx.fill(); break;
      case 'building': {
        // roof (cream) + orange facade band on the south side with windows, like the orange/white blocks in the photos
        ctx.fillStyle = COL.cream; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = COL.creamDark; ctx.fillRect(x, y, w, 8);
        const face = Math.min(46, h * 0.3);
        ctx.fillStyle = COL.orange; ctx.fillRect(x, y + h - face, w, face);
        ctx.fillStyle = COL.orangeDark; ctx.fillRect(x, y + h - face, w, 4);
        ctx.fillStyle = COL.glass;
        for (let wx = x + 14; wx < x + w - 24; wx += 34) ctx.fillRect(wx, y + h - face + 12, 20, face - 22);
        ctx.fillStyle = 'rgba(0,0,0,0.06)';                                                       // roof tiles
        for (let ry = y + 22; ry < y + h - face - 6; ry += 24) ctx.fillRect(x + 8, ry, w - 16, 2);
        if (s.door === 'east') { ctx.fillStyle = '#6b2f10'; ctx.fillRect(x + w - 6, y + 120, 6, 60); }
        label(ctx, s.label, x + w / 2, y + (h - face) / 2, 22, 'rgba(194,78,16,0.85)'); break;
      }
      default: ctx.fillStyle = '#f0f'; ctx.fillRect(x, y, w, h);   // unknown kind: loud magenta so it gets noticed
    }
  }

  function drawTree(ctx, t, dx, dy, alpha) {
    ctx.save(); ctx.globalAlpha = alpha;
    const x = t.x - dx, y = t.y - dy;
    if (t.type === 'palm') {
      ctx.strokeStyle = '#1e6b3c'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      for (let a = 0; a < 7; a++) { const ang = (a / 7) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(x, y - 30); ctx.lineTo(x + Math.cos(ang) * t.r * 0.95, y - 30 + Math.sin(ang) * t.r * 0.6); ctx.stroke(); }
      ctx.fillStyle = '#2f8a4c'; ctx.beginPath(); ctx.arc(x, y - 30, 9, 0, 7); ctx.fill();
    } else {
      ctx.fillStyle = '#2d7a38'; ctx.beginPath(); ctx.arc(x, y - 26, t.r, 0, 7); ctx.fill();
      ctx.fillStyle = '#3b9446'; ctx.beginPath(); ctx.arc(x - 10, y - 36, t.r * 0.62, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  const MapRenderer = {
    /* Ground layer + solid objects. */
    drawWorld(ctx, cam, map, opts = {}) {
      drawGround(ctx, cam, map);
      for (const s of map.solids) if (s.kind !== 'trunk' && cam.visible(s)) drawSolid(ctx, s, cam.x, cam.y);
      for (const s of map.solids) if (s.kind === 'trunk' && cam.visible(s)) drawSolid(ctx, s, cam.x, cam.y);
      // safe zone marker (dashed outline + label) - used by the stealth challenge in Phase 2
      const z = map.zones.find((q) => q.tag === 'safe');
      if (z && cam.visible(z)) {
        ctx.save(); ctx.fillStyle = 'rgba(63,181,107,0.18)'; ctx.fillRect(z.x - cam.x, z.y - cam.y, z.w, z.h);
        ctx.setLineDash([10, 8]); ctx.strokeStyle = '#3fb56b'; ctx.lineWidth = 3; ctx.strokeRect(z.x - cam.x, z.y - cam.y, z.w, z.h);
        ctx.restore(); label(ctx, 'SAFE ZONE', z.x + z.w / 2 - cam.x, z.y + z.h - 14 - cam.y, 14, '#1f7a44');
      }
      if (opts.debug) {
        ctx.save(); ctx.strokeStyle = 'rgba(255,0,0,0.9)'; ctx.lineWidth = 1;
        for (const s of map.solids) if (cam.visible(s)) ctx.strokeRect(s.x - cam.x, s.y - cam.y, s.w, s.h);
        ctx.strokeStyle = 'rgba(0,120,255,0.9)';
        for (const z2 of map.zones) if (cam.visible(z2)) ctx.strokeRect(z2.x - cam.x, z2.y - cam.y, z2.w, z2.h);
        ctx.restore();
      }
    },
    /* Overhead layer: drawn AFTER the player. Canopies turn see-through when the player stands under them. */
    drawOverhead(ctx, cam, map, player) {
      for (const t of map.trees) {
        const box = { x: t.x - t.r, y: t.y - t.r - 30, w: t.r * 2, h: t.r * 2 };
        if (!cam.visible(box)) continue;
        const under = Math.hypot(player.x - t.x, (player.y - 20) - (t.y - 28)) < t.r;
        drawTree(ctx, t, cam.x, cam.y, under ? 0.45 : 0.96);
      }
      // sign arch over the main gate (photo: "M S RAMAIAH UNIVERSITY OF APPLIED SCIENCES" board)
      const gt = map.gate, beam = { x: gt.x - 18, y: gt.y - 40, w: gt.w + 36, h: 44 };
      if (cam.visible(beam)) {
        const bx = beam.x - cam.x, by = beam.y - cam.y;
        const under = Math.abs(player.x - (gt.x + gt.w / 2)) < gt.w / 2 && player.y > beam.y && player.y < beam.y + 80;
        ctx.save(); ctx.globalAlpha = under ? 0.45 : 1;
        ctx.fillStyle = 'rgba(255,255,255,0.95)'; CSim.UI.roundRect(ctx, bx, by, beam.w, 28, 4); ctx.fill();
        ctx.fillStyle = '#c2185b'; ctx.fillRect(bx, by + 22, beam.w, 6);
        ctx.fillStyle = '#2b2f8f'; ctx.font = '800 12px Segoe UI, Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('M S RAMAIAH UNIVERSITY', bx + beam.w / 2, by + 11); ctx.restore();
      }
    },
  };

  CSim.MapRenderer = MapRenderer;
})(globalThis);
