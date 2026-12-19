/* Shared canvas UI toolkit. Visual language: Vice-City sunset (neon pink -> hot orange over deep purple),
   skewed "italic" panels and buttons, condensed bold type, key-cap prompts, wanted-style stars.
   Pure drawing helpers: no game rules in here. Every helper tolerates a headless/mock canvas (tests). */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  const col = () => CSim.Config.ui.colors;
  const FONT = 'Oswald, "Bebas Neue", "Arial Narrow", "Segoe UI", Arial, sans-serif';
  const TITLE_FONT = 'Montserrat, "Arial Black", "Segoe UI Black", Impact, sans-serif';
  const now = () => ((g.performance && g.performance.now) ? g.performance.now() : Date.now()) / 1000;
  const SKEW = 0.22;                                          // horizontal lean of panels/buttons (tan of the angle)

  const UI = {
    FONT, TITLE_FONT, now,

    /* ---------- text ---------- */
    text(ctx, str, x, y, { size = 20, color = col().white, align = 'left', weight = '600', font = FONT, italic = false, shadow = true, spacing = 0, stroke = null } = {}) {
      ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${font}`;
      ctx.textAlign = align; ctx.textBaseline = 'middle';
      if ('letterSpacing' in ctx || spacing) ctx.letterSpacing = spacing ? spacing + 'px' : '0px';
      if (stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = stroke.w; ctx.strokeStyle = stroke.color; ctx.strokeText(str, x, y); }
      if (shadow) { ctx.fillStyle = 'rgba(7,2,15,0.55)'; ctx.fillText(str, x + 1.5, y + 2); }   // hard drop shadow keeps small text readable
      ctx.fillStyle = color; ctx.fillText(str, x, y);
      if ('letterSpacing' in ctx || spacing) ctx.letterSpacing = '0px';
    },
    /* Text filled with a vertical gradient (titles, score). stops: [[0,'#fff'],[1,'#f0f']] */
    gradText(ctx, str, x, y, size, stops, { align = 'center', weight = '800', font = TITLE_FONT, italic = true, spacing = 0, outline = '#07020f', glow = null } = {}) {
      ctx.save();
      ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${font}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
      if ('letterSpacing' in ctx || spacing) ctx.letterSpacing = spacing ? spacing + 'px' : '0px';
      if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = size * 0.5; }
      if (outline) { ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, size * 0.12); ctx.strokeStyle = outline; ctx.strokeText(str, x, y); }
      ctx.shadowBlur = 0;
      const gr = ctx.createLinearGradient(0, y - size * 0.5, 0, y + size * 0.5);
      stops.forEach(([o, c]) => gr.addColorStop(o, c));
      ctx.fillStyle = gr; ctx.fillText(str, x, y);
      ctx.restore();
    },
    roundRect(ctx, x, y, w, h, r) {
      r = Math.max(0, Math.min(r, w / 2, h / 2));
      ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    },
    /* Parallelogram path (the signature leaning shape of the new UI). */
    slant(ctx, x, y, w, h, k = SKEW) {
      const o = h * k;
      ctx.beginPath(); ctx.moveTo(x + o, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w - o, y + h); ctx.lineTo(x, y + h); ctx.closePath();
    },
    hotGradient(ctx, x0, x1) {                                  // pink -> orange, the brand gradient
      const gr = ctx.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, col().orange); gr.addColorStop(1, col().sunset); return gr;
    },
    hit(rect, mx, my) { return mx >= rect.x && mx <= rect.x + rect.w && my >= rect.y && my <= rect.y + rect.h; },

    /* ---------- components ---------- */
    /* Glass panel: dark translucent slab with a neon edge. opts: accent colour, slanted (bool), alpha. */
    panel(ctx, x, y, w, h, { accent = col().orange, slanted = true, alpha = 0.78, bar = true } = {}) {
      ctx.save();
      if (slanted) UI.slant(ctx, x, y, w, h); else UI.roundRect(ctx, x, y, w, h, 6);
      const gr = ctx.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, `rgba(43,15,85,${alpha})`); gr.addColorStop(1, `rgba(12,4,30,${Math.min(1, alpha + 0.1)})`);
      ctx.fillStyle = gr; ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.stroke();
      if (bar) {
        ctx.fillStyle = accent;
        if (slanted) { const o = h * SKEW; ctx.beginPath(); ctx.moveTo(x + o, y); ctx.lineTo(x + o + 5, y); ctx.lineTo(x + 5, y + h); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill(); }
        else ctx.fillRect(x, y + 4, 4, h - 8);
      }
      ctx.restore();
    },
    button(ctx, rect, label, focused, opts = {}) {
      const c = col(), { x, y, w, h } = rect, pulse = focused ? 0.5 + 0.5 * Math.sin(now() * 6) : 0;
      ctx.save();
      if (focused) { ctx.shadowColor = c.orange; ctx.shadowBlur = 14 + pulse * 10; }
      UI.slant(ctx, x, y, w, h);
      if (focused) ctx.fillStyle = UI.hotGradient(ctx, x, x + w);
      else { const gr = ctx.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(60,24,110,0.82)'); gr.addColorStop(1, 'rgba(18,6,43,0.88)'); ctx.fillStyle = gr; }
      ctx.fill(); ctx.shadowBlur = 0;
      ctx.lineWidth = focused ? 2.5 : 1.5; ctx.strokeStyle = focused ? '#ffffff' : 'rgba(255,61,139,0.55)'; ctx.stroke();
      ctx.restore();
      UI.text(ctx, String(label).toUpperCase(), x + w / 2, y + h / 2 + 1, { size: opts.size || Math.min(26, Math.round(h * 0.5)), align: 'center', color: focused ? '#fff' : c.cream, weight: '700', italic: true, spacing: 2, shadow: focused });
      if (focused) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x - 16, y + h / 2 - 7); ctx.lineTo(x - 5, y + h / 2); ctx.lineTo(x - 16, y + h / 2 + 7); ctx.closePath(); ctx.fill(); }   // selection chevron
    },
    /* Little keyboard key with a letter, for prompts: [E] HIDE */
    keycapW(ctx, label, h = 26) {
      ctx.font = `800 ${Math.round(h * 0.55)}px ${FONT}`;
      const m = ctx.measureText && ctx.measureText(label);
      return Math.max(h, ((m && m.width) || label.length * 9) + 14);
    },
    keycap(ctx, label, x, y, h = 26) {
      const w = UI.keycapW(ctx, label, h);
      ctx.save(); UI.roundRect(ctx, x, y, w, h, 5); ctx.fillStyle = '#f4ecff'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#2b0f55'; ctx.stroke();
      ctx.fillStyle = 'rgba(43,15,85,0.18)'; ctx.fillRect(x + 3, y + h - 6, w - 6, 3); ctx.restore();
      UI.text(ctx, label, x + w / 2, y + h / 2 + 1, { size: Math.round(h * 0.55), align: 'center', color: '#2b0f55', weight: '800', shadow: false });
      return w;
    },
    /* Five-point star (wanted level). */
    star(ctx, cx, cy, r, fill, edge) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; ctx[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
      ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = edge; ctx.lineJoin = 'round'; ctx.stroke();
    },

    /* ---------- atmosphere ---------- */
    /* Animated sunset skyline for menus: striped sun over the sea, skyline, palms. t = seconds. */
    sunsetBackdrop(ctx, W, H, t = 0) {
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#0a0220'); sky.addColorStop(0.28, '#2a0b5e'); sky.addColorStop(0.5, '#a3187f');
      sky.addColorStop(0.64, '#ff3d8b'); sky.addColorStop(0.74, '#ff8a1f'); sky.addColorStop(0.8, '#ffd45e'); sky.addColorStop(0.8001, '#1a0838'); sky.addColorStop(1, '#0a0220');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      const hy = H * 0.8;                                                      // horizon
      // stars
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 46; i++) { const sx = (i * 211) % W, sy = ((i * 97) % (hy * 0.45)); ctx.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(t * 1.3 + i)); ctx.fillRect(sx, sy, 2, 2); }
      ctx.globalAlpha = 1;
      // sun with cut-out stripes
      const sx = W * 0.5, sr = 150, sy = hy - 58 + Math.sin(t * 0.5) * 3;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, hy); ctx.clip();
      ctx.shadowColor = '#ff6a3d'; ctx.shadowBlur = 80;
      const sg = ctx.createLinearGradient(0, sy - sr, 0, sy + sr); sg.addColorStop(0, '#ffe45e'); sg.addColorStop(0.55, '#ff8a1f'); sg.addColorStop(1, '#ff2e93');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = '#c4237f'; for (let i = 0; i < 7; i++) { const yy = sy + 10 + i * 18, hh = 2 + i * 1.6; ctx.fillRect(sx - sr, yy, sr * 2, hh); }   // retro slats
      ctx.restore();
      // far skyline
      const skyline = [[40, 70], [90, 120], [150, 95], [205, 160], [262, 105], [320, 140], [380, 85], [640, 100], [700, 150], [760, 110], [820, 175], [885, 120]];
      ctx.fillStyle = '#2a0b4d';
      for (const [bx, bh] of skyline) { const bw = 46; ctx.fillRect(bx, hy - bh, bw, bh); }
      ctx.fillStyle = 'rgba(255,214,94,0.75)';
      for (const [bx, bh] of skyline) for (let wy = hy - bh + 10; wy < hy - 8; wy += 16) for (let wx = bx + 7; wx < bx + 40; wx += 12) if (((wx * 7 + wy * 13) | 0) % 5 === 0) ctx.fillRect(wx, wy, 4, 6);
      // sea + sun reflection
      const sea = ctx.createLinearGradient(0, hy, 0, H); sea.addColorStop(0, '#3a0a62'); sea.addColorStop(1, '#0a0220'); ctx.fillStyle = sea; ctx.fillRect(0, hy, W, H - hy);
      for (let i = 0; i < 9; i++) { const ww = 190 - i * 17 + Math.sin(t * 2 + i) * 14; ctx.fillStyle = `rgba(255,${120 + i * 8},60,${0.5 - i * 0.045})`; ctx.fillRect(sx - ww / 2, hy + 6 + i * 11, ww, 3); }
      // foreground palms (silhouettes) swaying
      const palm = (x, h, lean, sc) => {
        ctx.save(); ctx.translate(x, H + 4); ctx.strokeStyle = '#07020f'; ctx.fillStyle = '#07020f'; ctx.lineCap = 'round';
        const topX = lean * h, topY = -h, sway = Math.sin(t * 0.9 + x) * 4;
        ctx.lineWidth = 11 * sc; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(lean * h * 0.15, -h * 0.55, topX, topY); ctx.stroke();
        ctx.lineWidth = 6 * sc;
        for (let a = 0; a < 9; a++) {
          const ang = (a / 9) * Math.PI * 2 + 0.2, len = 100 * sc, ex = topX + Math.cos(ang) * len, ey = topY + Math.sin(ang) * len * 0.55 + Math.abs(Math.cos(ang)) * 26 * sc;
          ctx.beginPath(); ctx.moveTo(topX, topY); ctx.quadraticCurveTo(topX + Math.cos(ang) * len * 0.5 + sway, topY - 24 * sc, ex + sway, ey); ctx.stroke();
        }
        ctx.restore();
      };
      palm(70, 330, 0.12, 1.15); palm(160, 230, -0.1, 0.8); palm(W - 80, 350, -0.12, 1.2); palm(W - 175, 240, 0.1, 0.8);
    },
    /* Cinematic edge darkening + warm/purple grade. Cheap enough to run every frame. Skips cleanly on a mock canvas. */
    vignette(ctx, W, H, strength = 0.55) {
      const rg = ctx.createRadialGradient ? ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95) : null;
      if (rg && rg.addColorStop) { rg.addColorStop(0, 'rgba(7,2,15,0)'); rg.addColorStop(1, `rgba(7,2,15,${strength})`); ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H); }
    },
    grade(ctx, W, H) {
      ctx.save(); ctx.globalCompositeOperation = 'soft-light';
      const gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(122,44,199,0.55)'); gr.addColorStop(1, 'rgba(255,120,60,0.55)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); ctx.restore();
      UI.vignette(ctx, W, H);
    },
    /* Soft dark band at the top/bottom so HUD text stays readable over any map colour. */
    hudShade(ctx, W, H) {
      let gr = ctx.createLinearGradient(0, 0, 0, 120); gr.addColorStop(0, 'rgba(7,2,15,0.7)'); gr.addColorStop(1, 'rgba(7,2,15,0)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, 120);
      gr = ctx.createLinearGradient(0, H - 150, 0, H); gr.addColorStop(0, 'rgba(7,2,15,0)'); gr.addColorStop(1, 'rgba(7,2,15,0.7)'); ctx.fillStyle = gr; ctx.fillRect(0, H - 150, W, 150);
    },
    /* Kept for compatibility with older scenes. */
    campusBackdrop(ctx, W, H) { UI.sunsetBackdrop(ctx, W, H, now()); },
    /* Dim + tint the scene below an overlay. */
    dim(ctx, W, H, a = 0.78) {
      const gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, `rgba(30,8,64,${a})`); gr.addColorStop(1, `rgba(7,2,15,${Math.min(1, a + 0.12)})`);
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    },
    /* Thin neon rule with a diamond in the middle, used under titles. */
    rule(ctx, cx, y, w) {
      ctx.save(); const gr = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
      gr.addColorStop(0, 'rgba(255,61,139,0)'); gr.addColorStop(0.5, '#ff8a1f'); gr.addColorStop(1, 'rgba(255,61,139,0)');
      ctx.fillStyle = gr; ctx.fillRect(cx - w / 2, y, w, 2);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(cx, y - 5); ctx.lineTo(cx + 5, y + 1); ctx.lineTo(cx, y + 7); ctx.lineTo(cx - 5, y + 1); ctx.closePath(); ctx.fill(); ctx.restore();
    },
  };

  CSim.UI = UI;
})(globalThis);
