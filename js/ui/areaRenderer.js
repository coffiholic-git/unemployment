/* Draws Stage B areas (the quad and block floors). Pure drawing from area data; no rules here. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  const COL = { wall: '#ecdfc4', wallEdge: '#b49c74', core: '#d8c5a2', corr: '#f1e6cf', room: '#f8f2e5', orange: '#f26a21', navy: '#16304f', steel: '#aeb8c2', desk: '#c9a36b', grass: '#5f9e57', plaza: '#d6c4aa', roof: '#cf7d70' };
  const R = (ctx, x, y, w, h, f) => { ctx.fillStyle = f; ctx.fillRect(x, y, w, h); };
  const T = (ctx, s, x, y, o) => CSim.UI.text(ctx, s, x, y, o);

  function tape(ctx, p) {                                    // barricade over a closed portal
    R(ctx, p.x, p.y, p.w, p.h, '#2b2b2b');
    ctx.save(); ctx.beginPath(); ctx.rect(p.x, p.y, p.w, p.h); ctx.clip(); ctx.fillStyle = '#ffc233';
    for (let i = -p.h; i < p.w + p.h; i += 18) { ctx.beginPath(); ctx.moveTo(p.x + i, p.y + p.h); ctx.lineTo(p.x + i + 9, p.y + p.h); ctx.lineTo(p.x + i + 9 + p.h, p.y); ctx.lineTo(p.x + i + p.h, p.y); ctx.fill(); }
    ctx.restore(); T(ctx, 'CLOSED', p.x + p.w / 2, p.y + p.h / 2, { size: 13, align: 'center', color: '#fff', weight: '800' });
  }
  function arrow(ctx, x, y, up) {
    ctx.fillStyle = COL.navy; ctx.beginPath();
    if (up) { ctx.moveTo(x, y - 7); ctx.lineTo(x + 8, y + 5); ctx.lineTo(x - 8, y + 5); } else { ctx.moveTo(x, y + 7); ctx.lineTo(x + 8, y - 5); ctx.lineTo(x - 8, y - 5); }
    ctx.fill();
  }
  function portal(ctx, p, closed, area) {
    if (closed) { tape(ctx, p); return; }
    if (p.kind === 'stairs') {
      R(ctx, p.x, p.y, p.w, p.h, '#c9b78f');
      for (let i = 4; i < p.h; i += 7) R(ctx, p.x, p.y + i, p.w, 2, 'rgba(90,70,40,0.35)');
      arrow(ctx, p.x + 18, p.y + p.h / 2, p.dir === 'up'); T(ctx, p.label, p.x + 46, p.y + p.h / 2, { size: 12, align: 'center', color: COL.navy, weight: '800' });
    } else if (p.kind === 'exit' || p.kind === 'bridge') {
      const bridge = p.kind === 'bridge'; R(ctx, p.x, p.y, p.w, p.h, bridge ? 'rgba(160,210,235,0.75)' : '#cdbb94');
      if (!bridge) for (let i = 4; i < p.h; i += 8) R(ctx, p.x, p.y + i, p.w, 2, 'rgba(90,70,40,0.3)');
      T(ctx, p.label, p.x + p.w / 2, p.y + 12, { size: 11, align: 'center', color: COL.navy, weight: '800' });
    } else if (p.kind === 'door') {
      const west = area.solids.find((s) => s.letter === p.letter).side === 'W';
      for (let i = 0; i < p.w; i += 9) R(ctx, p.x + i, p.y, 5, p.h, '#b7a584');
      R(ctx, west ? p.x - 8 : p.x + p.w, p.y, 8, p.h, COL.orange);
      T(ctx, p.label, p.x + p.w / 2, p.y - 12, { size: 13, align: 'center', color: '#fff', weight: '800' });
    }
  }

  function interior(ctx, cam, a, closed, W, H) {
    R(ctx, 0, 0, W, H, '#16304f'); ctx.save(); ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
    const gr = ctx.createLinearGradient(0, 440, 0, a.height); gr.addColorStop(0, '#7da65f'); gr.addColorStop(1, '#4f8a4a'); ctx.fillStyle = gr; ctx.fillRect(0, 440, a.width, a.height - 440);
    R(ctx, 560, 440, 190, a.height - 440, COL.plaza);                                   // courtyard path far below
    for (let x = 80; x < a.width; x += 170) { ctx.fillStyle = 'rgba(30,80,40,0.55)'; ctx.beginPath(); ctx.arc(x, 520, 34, 0, 7); ctx.fill(); }
    R(ctx, 0, 440, a.width, 12, COL.orange);                                            // curved orange balcony edge, as in the photos
    R(ctx, 20, 270, a.width - 40, 160, COL.corr);
    for (let x = 20; x < a.width - 20; x += 50) R(ctx, x, 270, 1, 160, 'rgba(120,90,50,0.13)');
    for (const y of [310, 350, 390]) R(ctx, 20, y, a.width - 40, 1, 'rgba(120,90,50,0.13)');
    R(ctx, 0, 0, a.width, 30, '#16304f');
    for (const z of a.rooms) R(ctx, z.x, z.y, z.w, z.h + 8, COL.room);               // +8 fills the doorway gap in the front wall
    for (const d of a.decor) {
      if (d.kind === 'desk') { CSim.UI.roundRect(ctx, d.x, d.y, d.w, d.h, 4); ctx.fillStyle = COL.desk; ctx.fill(); }
      else if (d.kind === 'teacherDesk') { CSim.UI.roundRect(ctx, d.x, d.y, d.w, d.h, 4); ctx.fillStyle = '#a77d49'; ctx.fill(); }
      else if (d.kind === 'board') R(ctx, d.x, d.y, d.w, d.h, '#2f5b45');
    }
    for (const s of a.solids) {
      if (s.kind === 'wall') { R(ctx, s.x, s.y, s.w, s.h, COL.wall); ctx.strokeStyle = COL.wallEdge; ctx.lineWidth = 1; ctx.strokeRect(s.x + 0.5, s.y + 0.5, s.w - 1, s.h - 1); }
      else if (s.kind === 'stairCore') { R(ctx, s.x, s.y, s.w, s.h, COL.core); T(ctx, 'STAIRS', s.x + s.w / 2, s.y + s.h / 2, { size: 13, align: 'center', color: '#8a7550', weight: '800' }); }
      else if (s.kind === 'railing') { R(ctx, s.x, s.y + 2, s.w, 3, COL.steel); for (let x = s.x; x < s.x + s.w; x += 40) R(ctx, x, s.y, 3, s.h, '#d5dde4'); }
    }
    for (const z of a.rooms) {                                                          // door plates (read these to find your room!)
      CSim.UI.roundRect(ctx, z.doorX - 28, 276, 56, 20, 5); ctx.fillStyle = COL.navy; ctx.fill();
      T(ctx, z.id, z.doorX, 286, { size: 13, align: 'center', color: '#fff', weight: '800' });
    }
    for (const p of a.portals) portal(ctx, p, closed.has(p.id), a);
    if (a.floor === 3) R(ctx, 590, 440, 130, 24, 'rgba(160,210,235,0.8)');
    ctx.restore();
  }

  function quad(ctx, cam, a, closed, W, H) {
    R(ctx, 0, 0, W, H, COL.grass); ctx.save(); ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
    for (let i = 0; i < 90; i++) { const x = (i * 197) % a.width, y = (i * 331) % a.height; ctx.fillStyle = 'rgba(40,100,50,0.25)'; ctx.beginPath(); ctx.ellipse(x, y, 40, 16, 0, 0, 7); ctx.fill(); }
    R(ctx, 500, 0, 500, a.height, COL.plaza);
    for (let y = Math.floor(cam.y / 40) * 40; y < cam.y + H + 40; y += 40) R(ctx, 500, y, 500, 1, 'rgba(120,90,60,0.2)');
    for (let x = 500; x < 1000; x += 50) R(ctx, x, 0, 1, a.height, 'rgba(120,90,60,0.12)');
    R(ctx, 520, 30, 460, 200, '#c98a52'); T(ctx, 'GROUND', 750, 130, { size: 34, align: 'center', color: 'rgba(255,255,255,0.8)', weight: '800' });
    for (let y = 240; y < 1210; y += 24) for (const x of [494, 1000]) R(ctx, x, y, 6, 24, (y / 24) % 2 ? '#222' : '#fff');
    R(ctx, 600, 1225, 300, 14, '#fff'); T(ctx, 'MAIN GATE', 750, 1275, { size: 22, align: 'center', color: '#fff', weight: '800' });
    for (const s of a.solids) {
      if (s.kind === 'block') {
        R(ctx, s.x, s.y, s.w, s.h, COL.roof); R(ctx, s.x + 14, s.y + 14, s.w - 28, s.h - 28, '#dd958a'); R(ctx, s.side === 'W' ? s.x + s.w - 18 : s.x, s.y, 18, s.h, COL.orange);
        T(ctx, s.letter, s.x + s.w / 2, s.y + s.h / 2 - 12, { size: 74, align: 'center', color: 'rgba(255,255,255,0.9)', weight: '800' });
        T(ctx, 'BLOCK', s.x + s.w / 2, s.y + s.h / 2 + 42, { size: 22, align: 'center', color: 'rgba(255,255,255,0.9)', weight: '800' });
      } else if (s.kind === 'canteen') {
        R(ctx, s.x, s.y, s.w, s.h, '#cfd5da'); for (let x = s.x + 20; x < s.x + s.w; x += 46) R(ctx, x, s.y, 14, s.h, 'rgba(90,100,110,0.35)');
        T(ctx, 'CANTEEN', s.x + s.w / 2, s.y + s.h / 2, { size: 38, align: 'center', color: '#fff', weight: '800' });
      } else if (s.kind === 'trunk') { ctx.fillStyle = '#6b4a2b'; ctx.fillRect(s.x, s.y, s.w, s.h); }
    }
    for (const p of a.portals) portal(ctx, p, closed.has(p.id), a);
    ctx.restore();
  }

  CSim.AreaRenderer = {
    drawWorld(ctx, cam, area, closed) { const { width: W, height: H } = CSim.Config.canvas; (area.kind === 'quad' ? quad : interior)(ctx, cam, area, closed || new Set(), W, H); },
    /* above the player: tree canopies and the glass sky-bridges (so walking under them looks right) */
    drawOverhead(ctx, cam, area) {
      if (area.kind !== 'quad') return;
      ctx.save(); ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
      for (const s of area.solids) if (s.kind === 'trunk') { ctx.fillStyle = 'rgba(40,110,50,0.88)'; ctx.beginPath(); ctx.arc(s.cx, s.cy - 10, 46, 0, 7); ctx.fill(); }
      for (const d of area.decor) if (d.kind === 'bridge') {
        R(ctx, d.x, d.y, d.w, d.h, 'rgba(170,215,238,0.55)'); R(ctx, d.x, d.y, d.w, 4, COL.steel); R(ctx, d.x, d.y + d.h - 4, d.w, 4, COL.steel);
        T(ctx, d.label, d.x + d.w / 2, d.y + d.h / 2, { size: 13, align: 'center', color: COL.navy, weight: '800' });
      }
      ctx.restore();
    },
  };
})(globalThis);
