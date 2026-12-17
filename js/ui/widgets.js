/* Small canvas UI helpers shared by all scenes (menus now, HUD/shop/inventory later). */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  const col = () => CSim.Config.ui.colors;

  const UI = {
    text(ctx, str, x, y, { size = 20, color = col().white, align = 'left', weight = '600', font = 'Segoe UI, Arial, sans-serif' } = {}) {
      ctx.font = `${weight} ${size}px ${font}`; ctx.fillStyle = color;
      ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(str, x, y);
    },
    roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    },
    button(ctx, rect, label, focused) {
      const c = col();
      ctx.save();
      UI.roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
      ctx.fillStyle = focused ? c.orange : c.navyLight; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = focused ? c.cream : c.orangeDark; ctx.stroke();
      UI.text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, { size: 22, align: 'center', color: focused ? c.white : c.cream });
      ctx.restore();
    },
    hit(rect, mx, my) { return mx >= rect.x && mx <= rect.x + rect.w && my >= rect.y && my <= rect.y + rect.h; },
    /* Stylised campus backdrop echoing the reference photos: orange/cream blocks, palm trees, dusk sky. */
    campusBackdrop(ctx, W, H) {
      const c = col();
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#16304f'); sky.addColorStop(0.65, '#f2a35e'); sky.addColorStop(1, '#f7c58a');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      const block = (x, w, h) => {
        ctx.fillStyle = c.orange; ctx.fillRect(x, H - 90 - h, w, h);
        ctx.fillStyle = c.cream; ctx.fillRect(x, H - 90 - h, w, 14);
        ctx.fillStyle = 'rgba(11,26,46,0.55)';
        for (let wy = H - 90 - h + 34; wy < H - 120; wy += 38) for (let wx = x + 14; wx < x + w - 24; wx += 34) ctx.fillRect(wx, wy, 20, 22);
      };
      block(30, 230, 230); block(300, 190, 290); block(690, 240, 250);
      ctx.fillStyle = '#3a3a3a'; ctx.fillRect(0, H - 90, W, 90);            // road
      ctx.fillStyle = '#fff'; for (let x = 0; x < W; x += 48) ctx.fillRect(x, H - 94, 24, 5); // kerb stripes
      ctx.fillStyle = '#0b1a2e'; for (let x = 24; x < W; x += 48) ctx.fillRect(x, H - 94, 24, 5);
      const palm = (x, h) => {
        ctx.strokeStyle = '#2b1d12'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x, H - 90); ctx.lineTo(x + 6, H - 90 - h); ctx.stroke();
        ctx.fillStyle = '#1e6b3c';
        for (let a = -2; a <= 2; a++) { ctx.beginPath(); ctx.ellipse(x + 6 + a * 22, H - 90 - h + Math.abs(a) * 8, 30, 8, a * 0.5, 0, 7); ctx.fill(); }
      };
      palm(530, 230); palm(600, 190); palm(270, 160); palm(960 - 40, 200);
    },
  };

  CSim.UI = UI;
})(globalThis);
