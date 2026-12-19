/* Shop and Inventory screens (Part 5). Two overlays sharing one base: Tab switches between them, Esc closes.
   They only ask CSim.Inventory to do things and display what it answers - no rules here. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  const { UI, Config } = CSim;
  const W = Config.canvas.width, H = Config.canvas.height;

  function wrap(str, max) {                                   // greedy word wrap by character count (no canvas measuring: testable headless)
    const out = []; let line = '';
    for (const w of str.split(' ')) { if ((line + ' ' + w).trim().length > max) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); }
    if (line) out.push(line); return out;
  }

  class ItemScreen extends CSim.Scene {
    get isOverlay() { return true; }
    get mode() { return 'shop'; }
    enter(params) {
      this.params = params || {}; this.index = 0; this.msg = null;
      this.tabs = [{ id: 'shop', label: 'Shop', rect: { x: 370, y: 12, w: 120, h: 36 } }, { id: 'inventory', label: 'Inventory', rect: { x: 500, y: 12, w: 140, h: 36 } }];
      this.buy = { x: 494, y: 344, w: 422, h: 44 };
      this.rows = this.items().map((_, i) => ({ x: 24, y: 76 + i * 58, w: 430, h: 52 }));
    }
    items() { return CSim.ItemRegistry.list(); }
    close() {
      if (this.params.from === 'stageComplete') this.game.scenes.replace('level1');   // the level under a finished stage must restart cleanly
      else this.game.scenes.pop();
    }
    switchTo(mode) { if (mode === this.mode) return; this.game.scenes.pop(); this.game.scenes.push(mode, this.params); }
    activate() {}
    update(dt, input) {
      const n = Math.max(1, this.items().length), m = input.mouse;
      if (this.msg) { this.msg.t -= dt; if (this.msg.t <= 0) this.msg = null; }
      if (input.wasPressed('Escape') || input.wasPressed(this.mode === 'shop' ? 'KeyB' : 'KeyI')) { this.close(); return; }
      if (input.wasPressed('Tab')) { this.switchTo(this.mode === 'shop' ? 'inventory' : 'shop'); return; }
      if (input.wasPressed('ArrowDown') || input.wasPressed('KeyS')) this.index = (this.index + 1) % n;
      if (input.wasPressed('ArrowUp') || input.wasPressed('KeyW')) this.index = (this.index + n - 1) % n;
      for (const t of this.tabs) if (m.clicked && UI.hit(t.rect, m.x, m.y)) { this.switchTo(t.id); return; }
      this.rows.forEach((r, i) => { if (m.clicked && UI.hit(r, m.x, m.y)) this.index = i; });
      if (input.wasPressed('Enter') || input.wasPressed('Space') || (m.clicked && UI.hit(this.buy, m.x, m.y))) this.activate();
    }
    header(ctx, title) {
      const c = Config.ui.colors;
      UI.sunsetBackdrop(ctx, W, H, UI.now()); UI.dim(ctx, W, H, 0.9);                  // opaque enough: the level HUD underneath must not show through
      UI.gradText(ctx, title, 24, 32, 30, [[0, '#ffe9a8'], [0.5, '#ff8a1f'], [1, '#ff3d8b']], { align: 'left', spacing: 3, font: UI.FONT, weight: '700' });
      ctx.fillStyle = UI.hotGradient(ctx, 0, W); ctx.fillRect(0, 58, W, 3);
      for (const t of this.tabs) {
        const on = t.id === this.mode;
        ctx.save(); UI.slant(ctx, t.rect.x, t.rect.y, t.rect.w, t.rect.h); ctx.fillStyle = on ? UI.hotGradient(ctx, t.rect.x, t.rect.x + t.rect.w) : 'rgba(43,15,85,0.8)'; ctx.fill();
        ctx.lineWidth = on ? 2 : 1.5; ctx.strokeStyle = on ? '#fff' : 'rgba(255,61,139,0.5)'; ctx.stroke(); ctx.restore();
        UI.text(ctx, t.label.toUpperCase(), t.rect.x + t.rect.w / 2, t.rect.y + t.rect.h / 2 + 1, { size: 17, align: 'center', color: on ? '#fff' : c.cream, weight: '700', italic: true, spacing: 2, shadow: on });
      }
      UI.panel(ctx, W - 214, 12, 192, 36, { accent: c.yellow, alpha: 0.9 });
      UI.text(ctx, 'POINTS', W - 186, 31, { size: 12, color: c.cream, weight: '600', spacing: 2 });
      UI.text(ctx, String(CSim.state.score.total), W - 32, 31, { size: 24, align: 'right', color: c.yellow, weight: '700', italic: true });
    }
    iconBox(ctx, def, x, y, s, dim) {
      UI.roundRect(ctx, x, y, s, s, 8); ctx.fillStyle = dim ? '#3b2f5a' : def.color; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = dim ? 'rgba(255,255,255,0.15)' : '#07020f'; ctx.stroke();
      UI.text(ctx, def.icon, x + s / 2, y + s / 2 + 1, { size: Math.round(s * 0.4), align: 'center', color: '#fff', weight: '800' });
    }
    detailText(ctx, def, x, y, lines) {
      const c = Config.ui.colors;
      UI.text(ctx, def.name, x, y, { size: 26, color: c.white, weight: '800' });
      wrap(def.description, 41).forEach((l, i) => UI.text(ctx, l, x, y + 40 + i * 22, { size: 16, color: c.cream, weight: '400' }));
      (lines || []).forEach((l, i) => UI.text(ctx, l.text, x, y + 40 + wrap(def.description, 41).length * 22 + 14 + i * 24, { size: 15, color: l.color || c.cream, weight: '600' }));
    }
    footer(ctx, hint) {
      const c = Config.ui.colors, s = CSim.state.score;
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(24, 436, W - 48, 1);
      UI.text(ctx, `Earned ${s.earned}   |   Spent / lost ${s.deducted}`, 24, 458, { size: 15, color: c.cream, weight: '600' });
      const recent = s.recent.slice(0, 3).map((r) => `${r.delta >= 0 ? '+' : ''}${r.delta} ${r.reason}`).join('   ');
      UI.text(ctx, recent ? `Recent: ${recent}` : 'Recent: nothing yet', 24, 482, { size: 14, color: c.cream, weight: '400' });
      UI.text(ctx, hint, W / 2, H - 16, { size: 14, align: 'center', color: c.yellow, weight: '600' });
    }
  }

  class ShopScene extends ItemScreen {
    activate() {
      const def = this.items()[this.index], r = CSim.Inventory.buy(def.id), c = Config.ui.colors;
      this.msg = r.ok ? { text: `Purchased ${def.name}!  -${r.price} points`, color: c.green, t: 4 } : { text: r.reason, color: c.red, t: 3 };
    }
    render(ctx) {
      const c = Config.ui.colors, items = this.items(), inv = CSim.Inventory;
      this.header(ctx, 'COLLEGE SHOP');
      items.forEach((d, i) => {
        const r = this.rows[i], st = inv.status(d.id), dim = st.status === 'LOCKED' || st.status === 'COMING_SOON', sel = i === this.index;
        UI.panel(ctx, r.x, r.y, r.w, r.h, { accent: sel ? c.orange : 'rgba(255,255,255,0.18)', alpha: sel ? 0.97 : 0.55 });
        if (sel) { ctx.save(); UI.slant(ctx, r.x, r.y, r.w, r.h); ctx.lineWidth = 2; ctx.strokeStyle = c.orange; ctx.shadowColor = c.orange; ctx.shadowBlur = 10; ctx.stroke(); ctx.restore(); }
        this.iconBox(ctx, d, r.x + 8, r.y + 6, 40, dim);
        UI.text(ctx, d.name, r.x + 60, r.y + 19, { size: 17, color: dim ? '#8897ab' : c.white, weight: '700' });
        const tag = st.status === 'OWNED' ? 'OWNED' : st.status === 'AVAILABLE' ? (CSim.Score.canAfford(d.price) ? 'CAN AFFORD' : 'NEED POINTS') : st.status === 'LOCKED' ? 'LOCKED' : 'COMING SOON';
        const tagCol = st.status === 'OWNED' ? c.green : st.status === 'AVAILABLE' ? (CSim.Score.canAfford(d.price) ? c.yellow : c.red) : '#8897ab';
        UI.text(ctx, tag, r.x + 60, r.y + 38, { size: 12, color: tagCol, weight: '800' });
        UI.text(ctx, `${d.price} pts`, r.x + r.w - 14, r.y + 26, { size: 18, align: 'right', color: dim ? '#8897ab' : c.yellow, weight: '800' });
      });
      // detail panel
      const d = items[this.index], st = inv.status(d.id), chk = inv.canBuy(d.id);
      UI.panel(ctx, 474, 76, 462, 352, { accent: c.orange, slanted: false, alpha: 0.8 });
      this.iconBox(ctx, d, 494, 92, 56, st.status === 'LOCKED' || st.status === 'COMING_SOON');
      this.detailText(ctx, d, 566, 112, []);
      const lines = [{ text: `Price: ${d.price} points`, color: c.yellow }, { text: `How it works: ${d.usage}`, color: c.cream }];
      if (st.status === 'LOCKED' || st.status === 'COMING_SOON') lines.push({ text: `${st.status === 'LOCKED' ? 'Locked' : 'Not available yet'}: ${st.reason}`, color: c.red });
      else if (st.status === 'OWNED') lines.push({ text: st.reason, color: c.green });
      lines.forEach((l, i) => UI.text(ctx, l.text.length > 58 ? l.text.slice(0, 57) + '...' : l.text, 494, 262 + i * 24, { size: 15, color: l.color, weight: '600' }));
      // buy button (disabled look when not purchasable; the click still explains why)
      const b = this.buy; ctx.save(); UI.slant(ctx, b.x, b.y, b.w, b.h); ctx.fillStyle = chk.ok ? UI.hotGradient(ctx, b.x, b.x + b.w) : '#2e2250'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = chk.ok ? '#fff' : 'rgba(255,255,255,0.18)'; ctx.stroke(); ctx.restore();
      UI.text(ctx, st.status === 'OWNED' ? 'OWNED' : chk.ok ? `BUY  -  ${d.price} points` : st.status === 'AVAILABLE' ? `NOT ENOUGH POINTS (${d.price})` : 'LOCKED', b.x + b.w / 2, b.y + b.h / 2 + 1, { size: 20, align: 'center', color: chk.ok ? c.white : '#9d90c4', weight: '700', italic: true, spacing: 2 });
      if (this.msg) { ctx.globalAlpha = Math.min(1, this.msg.t); UI.slant(ctx, 494, 394, 422, 28); ctx.fillStyle = this.msg.color; ctx.fill(); UI.text(ctx, this.msg.text, 705, 409, { size: 15, align: 'center', color: '#fff', weight: '800' }); ctx.globalAlpha = 1; }
      if (CSim.state.progress.stageBUnlocked) UI.text(ctx, 'STAGE B UNLOCKED - you can walk in through the main gate!', W / 2, 500, { size: 15, align: 'center', color: c.green, weight: '800' });
      this.footer(ctx, 'Up/Down: select    Enter: buy    Tab: inventory    Esc: ' + (this.params.from === 'stageComplete' ? 'walk to the gate' : 'close'));
    }
  }

  class InventoryScene extends ItemScreen {
    get mode() { return 'inventory'; }
    items() { return CSim.Inventory.owned().map((o) => o.def); }
    enter(params) { super.enter(params); this.rows = this.items().map((_, i) => ({ x: 24, y: 76 + i * 58, w: 430, h: 52 })); }
    activate() {
      const d = this.items()[this.index]; if (!d) return;
      const r = CSim.Inventory.use(d.id); this.msg = { text: r.ok ? `Used ${d.name}` : r.reason, color: r.ok ? Config.ui.colors.green : Config.ui.colors.orange, t: 3 };
    }
    render(ctx) {
      const c = Config.ui.colors, owned = CSim.Inventory.owned(), st = CSim.state;
      this.header(ctx, 'INVENTORY');
      const idOk = st.id.status === 'VALID';
      if (!owned.length) {
        UI.text(ctx, 'Your inventory is empty.', W / 2, 190, { size: 26, align: 'center', color: c.cream, weight: '800' });
        UI.text(ctx, st.progress.shopUnlocked ? 'Open the shop (B) and buy your College ID Card.' : `Sneak into college ${Config.stealth.entriesRequired} times to earn ${Config.stealth.completionReward} points and unlock the shop.`, W / 2, 232, { size: 17, align: 'center', color: c.cream, weight: '400' });
      }
      owned.forEach(({ def, entry }, i) => {
        const r = this.rows[i], sel = i === this.index;
        UI.panel(ctx, r.x, r.y, r.w, r.h, { accent: sel ? c.orange : 'rgba(255,255,255,0.18)', alpha: sel ? 0.97 : 0.55 });
        if (sel) { ctx.save(); UI.slant(ctx, r.x, r.y, r.w, r.h); ctx.lineWidth = 2; ctx.strokeStyle = c.orange; ctx.shadowColor = c.orange; ctx.shadowBlur = 10; ctx.stroke(); ctx.restore(); }
        this.iconBox(ctx, def, r.x + 8, r.y + 6, 40, false);
        UI.text(ctx, def.name, r.x + 60, r.y + 19, { size: 17, color: c.white, weight: '700' });
        UI.text(ctx, def.passive ? 'PASSIVE - always active' : entry.used ? 'USED' : 'READY TO USE', r.x + 60, r.y + 38, { size: 12, color: c.green, weight: '800' });
        UI.text(ctx, `x${entry.quantity}`, r.x + r.w - 14, r.y + 26, { size: 20, align: 'right', color: c.yellow, weight: '800' });
      });
      UI.panel(ctx, 474, 76, 462, 352, { accent: c.orange, slanted: false, alpha: 0.8 });
      const cur = owned[this.index];
      if (cur) {
        this.iconBox(ctx, cur.def, 494, 92, 56, false); this.detailText(ctx, cur.def, 566, 112, []);
        const lines = [`Quantity: ${cur.entry.quantity}   |   Paid: ${cur.def.price} points`, `How it works: ${cur.def.usage}`, `Status: ${cur.def.id === 'idCard' ? 'ID ' + (idOk ? 'VALID' : st.id.status) : cur.entry.used ? 'used' : 'ready'}`];
        lines.forEach((l, i) => UI.text(ctx, l.length > 58 ? l.slice(0, 57) + '...' : l, 494, 262 + i * 24, { size: 15, color: c.cream, weight: '600' }));
      } else UI.text(ctx, 'Nothing selected', 705, 240, { size: 18, align: 'center', color: '#8897ab', weight: '600' });
      if (this.msg) UI.text(ctx, this.msg.text, 705, 409, { size: 15, align: 'center', color: this.msg.color, weight: '800' });
      this.footer(ctx, 'Up/Down: select    Enter: use    Tab: shop    Esc: close');
    }
  }

  CSim.scenes = CSim.scenes || {}; CSim.scenes.shop = ShopScene; CSim.scenes.inventory = InventoryScene;
})(globalThis);
