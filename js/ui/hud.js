/* HUD (Vice-sunset restyle). Layout, like a modern open-world game:
     top-left   mission card (stage + objective)         top-right  score, entries, "wanted" stars (guard alert)
     bottom-left radar + location + ID chip               bottom-right inventory hotkeys
     bottom-centre context prompt (key-cap), toasts, area-name reveal.
   Reads CSim.state and a small view-model from the scene. Only shows things that really work in the current phase. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  const upper = (s) => String(s).toUpperCase();

  /* ---- small pieces ---- */
  function missionCard(ctx, kicker, title, objective) {
    const c = CSim.Config.ui.colors, UI = CSim.UI, w = 400, lines = wrapText(objective, 44).slice(0, 3), h = 38 + lines.length * 18;
    UI.panel(ctx, 14, 14, w, h, { accent: c.orange });
    UI.text(ctx, upper(kicker), 38, 30, { size: 12, color: c.orange, weight: '700', spacing: 2.5 });
    UI.text(ctx, upper(title), w - 14, 30, { size: 12, color: c.cream, weight: '500', align: 'right', spacing: 1.5 });
    lines.forEach((l, i) => UI.text(ctx, l, 38, 50 + i * 18, { size: 16, color: c.white, weight: '500' }));
  }
  function wrapText(str, max) {
    const out = []; let line = '';
    for (const w of String(str).split(' ')) { if ((line + ' ' + w).trim().length > max) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); }
    if (line) out.push(line); return out;
  }
  function scoreBlock(ctx, W, sub, subColor) {
    const c = CSim.Config.ui.colors, UI = CSim.UI, s = CSim.state;
    UI.text(ctx, 'POINTS', W - 22, 20, { size: 12, align: 'right', color: c.cream, weight: '600', spacing: 3 });
    UI.gradText(ctx, String(s.score.total).padStart(4, '0'), W - 20, 48, 40, [[0, '#fff3a8'], [0.55, '#ffcf3d'], [1, '#ff8a1f']], { align: 'right', font: CSim.UI.FONT, weight: '700', italic: true, spacing: 2, glow: 'rgba(255,138,31,0.6)' });
    if (sub) UI.text(ctx, sub, W - 22, 80, { size: 14, align: 'right', color: subColor || c.cream, weight: '600', spacing: 1.5 });
  }
  /* Wanted-style stars: 0..5 lit. flash = chase (alternates red/blue like police lights). */
  function stars(ctx, W, y, lit, flash) {
    const c = CSim.Config.ui.colors, UI = CSim.UI, t = CSim.UI.now();
    for (let i = 0; i < 5; i++) {
      const cx = W - 34 - (4 - i) * 30, on = i < lit;
      let fill = 'rgba(255,255,255,0.12)', edge = 'rgba(255,255,255,0.25)';
      if (on) { fill = flash ? (Math.floor(t * 4) % 2 ? '#ff3b4e' : '#4aa8ff') : '#ffcf3d'; edge = '#07020f'; }
      UI.star(ctx, cx, y, 12, fill, edge);
    }
  }
  function idChip(ctx, x, y, s) {
    const c = CSim.Config.ui.colors, UI = CSim.UI, ok = s.id.status === 'VALID';
    UI.panel(ctx, x, y, 132, 24, { accent: ok ? c.green : c.red, alpha: 0.82 });
    UI.text(ctx, ok ? 'ID  VALID' : s.id.status === 'NONE' ? 'NO ID CARD' : 'ID  ' + s.id.status, x + 24, y + 13, { size: 13, color: ok ? c.green : c.red, weight: '700', spacing: 1.5 });
  }
  function prompt(ctx, W, H, key, text, color) {
    const c = CSim.Config.ui.colors, UI = CSim.UI;
    ctx.font = `700 17px ${UI.FONT}`; const tw = (ctx.measureText && ctx.measureText(text) && ctx.measureText(text).width) || text.length * 9;
    const w = tw + 74, x = W / 2 - w / 2, y = H - 78;
    UI.panel(ctx, x, y, w, 36, { accent: color || c.yellow, alpha: 0.85 });
    UI.keycap(ctx, key, x + 26, y + 5, 26);
    UI.text(ctx, upper(text), x + 66, y + 19, { size: 17, color: color || c.yellow, weight: '700', italic: true, spacing: 1.5 });
  }
  function toastBanner(ctx, W, y, toast) {
    if (!toast || toast.t <= 0) return;
    const UI = CSim.UI, c = CSim.Config.ui.colors, a = Math.min(1, toast.t * 2);
    ctx.save(); ctx.globalAlpha = a;
    const w = 430, x = W / 2 - w / 2;
    UI.slant(ctx, x, y, w, 34);
    const bad = /rgba\(224|rgba\(255,59/.test(toast.color || '');
    const info = /rgba\(22,48,79/.test(toast.color || '');
    ctx.fillStyle = bad ? 'rgba(180,20,50,0.92)' : info ? 'rgba(43,15,85,0.92)' : 'rgba(12,120,100,0.92)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = bad ? '#ff7a8a' : info ? c.orange : c.teal; ctx.stroke();
    UI.text(ctx, upper(toast.text), W / 2, y + 18, { size: 16, align: 'center', color: '#fff', weight: '700', italic: true, spacing: 1 });
    ctx.restore();
  }
  function keyHints(ctx, W, H, hintT, pairs) {
    if (!(hintT > 0)) return;
    const UI = CSim.UI, c = CSim.Config.ui.colors, y = H - 26;
    ctx.save(); ctx.globalAlpha = Math.min(1, hintT);
    const meas = (t) => { ctx.font = `600 13px ${UI.FONT}`; const m = ctx.measureText && ctx.measureText(upper(t)); return ((m && m.width) || t.length * 8) + t.length * 1; };
    const items = pairs.map(([k, t]) => { const kw = k ? UI.keycapW(ctx, k, 22) : 0, tw = meas(t); return { k, t, kw, tw, w: kw + (k ? 8 : 0) + tw + 22 }; });
    let x = W / 2 - items.reduce((n, i) => n + i.w, 0) / 2;
    for (const it of items) { if (it.k) UI.keycap(ctx, it.k, x, y - 11, 22); UI.text(ctx, upper(it.t), x + it.kw + (it.k ? 8 : 0), y, { size: 13, color: c.cream, weight: '600', spacing: 1 }); x += it.w; }
    ctx.restore();
  }
  /* District-name reveal (bottom-left, above radar) - fades after a few seconds. */
  function areaReveal(ctx, H, name) {
    const UI = CSim.UI, c = CSim.Config.ui.colors, st = HUD._area || (HUD._area = { name: '', t: 0 });
    const nowT = UI.now();
    if (name !== st.name) { st.name = name; st.t0 = nowT; }
    const age = nowT - (st.t0 || 0);
    if (age > 3.6) return;
    const a = age < 0.4 ? age / 0.4 : age > 2.9 ? Math.max(0, (3.6 - age) / 0.7) : 1;
    ctx.save(); ctx.globalAlpha = a;
    UI.gradText(ctx, upper(name), 26 - (1 - Math.min(1, age * 3)) * 30, H - 176, 26, [[0, '#ffffff'], [1, '#ffb7d6']], { align: 'left', font: UI.FONT, weight: '700', italic: true, spacing: 3, glow: 'rgba(255,61,139,0.7)' });
    ctx.restore();
  }
  /* Circular radar. data: { map, px, py, guard:{x,y,facing,state}|null, safe: zone|null } */
  function radar(ctx, cx, cy, r, d) {
    const UI = CSim.UI, c = CSim.Config.ui.colors, span = 640, sc = (r * 2) / span;
    const wx = (x) => cx + (x - d.px) * sc, wy = (y) => cy + (y - d.py) * sc;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
    ctx.fillStyle = '#1a0838'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    const map = d.map;
    for (const gr of map.ground || []) {
      if (gr.kind === 'lawnPatch' || gr.kind === 'lane') continue;
      ctx.fillStyle = gr.kind === 'plaza' ? '#5b2a86' : gr.kind === 'courtFloor' || gr.kind === 'clay' ? '#2b7a8a' : '#3f2a73';
      ctx.fillRect(wx(gr.x), wy(gr.y), gr.w * sc, gr.h * sc);
    }
    for (const s of map.solids || []) {
      if (s.kind === 'building') ctx.fillStyle = '#ff3d8b'; else if (s.kind === 'wall' || s.kind === 'gateLeaf') ctx.fillStyle = '#b8a1e8'; else if (s.kind === 'bus') ctx.fillStyle = '#ffcf3d'; else continue;
      ctx.fillRect(wx(s.x), wy(s.y), Math.max(1.5, s.w * sc), Math.max(1.5, s.h * sc));
    }
    if (d.safe) { ctx.fillStyle = 'rgba(25,224,176,0.35)'; ctx.fillRect(wx(d.safe.x), wy(d.safe.y), d.safe.w * sc, d.safe.h * sc); ctx.strokeStyle = c.green; ctx.lineWidth = 1.5; ctx.strokeRect(wx(d.safe.x), wy(d.safe.y), d.safe.w * sc, d.safe.h * sc); }
    if (d.guard) {                                              // guard blip + facing cone
      const gx = wx(d.guard.x), gy = wy(d.guard.y), chase = d.guard.state === 'CHASE', tint = chase ? '255,59,78' : '255,207,61', f = d.guard.facing || 0;
      ctx.fillStyle = `rgba(${tint},0.3)`; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.arc(gx, gy, 230 * sc, f - 0.61, f + 0.61); ctx.closePath(); ctx.fill();
      ctx.fillStyle = chase && Math.floor(UI.now() * 5) % 2 ? '#4aa8ff' : chase ? '#ff3b4e' : '#ffcf3d';
      ctx.beginPath(); ctx.arc(gx, gy, 4.5, 0, 7); ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#07020f'; ctx.stroke();
    }
    ctx.restore();
    // player arrow (always centred, drawn unclipped)
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(d.heading || 0);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#07020f'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-5, -5.5); ctx.lineTo(-2, 0); ctx.lineTo(-5, 5.5); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    // bezel
    ctx.save(); ctx.lineWidth = 4; ctx.strokeStyle = '#07020f'; ctx.beginPath(); ctx.arc(cx, cy, r + 1, 0, 7); ctx.stroke();
    ctx.lineWidth = 2.5; ctx.strokeStyle = UI.hotGradient(ctx, cx - r, cx + r); ctx.beginPath(); ctx.arc(cx, cy, r + 1, 0, 7); ctx.stroke(); ctx.restore();
  }
  function lowerLeft(ctx, H, s, locName, locSafe, radarData) {
    const UI = CSim.UI, c = CSim.Config.ui.colors, r = 58, cx = 26 + r + 4, cy = H - 26 - r - 4;
    if (radarData) radar(ctx, cx, cy, r, radarData);
    const tx = cx + r + 20;
    UI.panel(ctx, tx, cy - 26, 210, 24, { accent: locSafe ? c.green : c.teal, alpha: 0.82 });
    UI.text(ctx, upper(locName), tx + 24, cy - 13, { size: 14, color: locSafe ? c.green : c.white, weight: '600', spacing: 1.5 });
    idChip(ctx, tx, cy + 2, s);
  }

  const HUD = {
    _area: null,
    draw(ctx, v) {
      const { width: W, height: H } = CSim.Config.canvas, c = CSim.Config.ui.colors, s = CSim.state, UI = CSim.UI;
      UI.hudShade(ctx, W, H);
      const idOk = s.id.status === 'VALID';
      missionCard(ctx, `Level ${s.progress.level} - Stage ${s.progress.stage}`, v.stageName, v.objective);
      scoreBlock(ctx, W, `ENTRIES  ${s.stealth.entries} / ${CSim.Config.stealth.entriesRequired}`);
      // guard alert as wanted stars
      if (v.guard) {
        const gs = v.guard, chase = gs.state === 'CHASE', lit = idOk ? 0 : chase ? 5 : Math.min(4, Math.ceil(gs.meter * 4.0001));
        stars(ctx, W, 106, lit, chase && !idOk);
        UI.text(ctx, idOk ? 'GUARD: ID VERIFIED' : 'GUARD: ' + upper(gs.statusLabel), W - 22, 128, { size: 12, align: 'right', color: idOk ? c.green : chase ? c.red : gs.state === 'PATROL' || gs.state === 'RETURN' ? c.teal : c.yellow, weight: '700', spacing: 2 });
        const meter = idOk ? 0 : gs.meter; ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(W - 172, 138, 150, 4);
        ctx.fillStyle = meter > 0.66 ? c.red : meter > 0.3 ? c.yellow : c.teal; ctx.fillRect(W - 172, 138, 150 * meter, 4);
      }
      lowerLeft(ctx, H, s, v.zoneName, v.zoneTag === 'safe', v.radar);
      areaReveal(ctx, H, v.zoneName);
      if (v.hidden) prompt(ctx, W, H, 'W', 'Hidden - press a move key to come out', c.green);
      else if (v.hidePrompt) prompt(ctx, W, H, 'E', 'Hide behind ' + v.hidePrompt, c.yellow);
      this.strip(ctx);
      toastBanner(ctx, W, 92, v.toast);
      keyHints(ctx, W, H, v.hintT, [['WASD', 'Move'], ['SHIFT', 'Run'], ['E', 'Hide'], ['I', 'Items'], ['B', 'Shop'], ['ESC', 'Pause']]);
      if (v.debug) UI.text(ctx, `FPS ${v.fps}  x:${Math.round(v.px)} y:${Math.round(v.py)}  speed:${Math.round(v.speed)}px/s`, 12, 96, { size: 12, color: '#fff', weight: '400' });
    },

    /* Inventory strip (bottom-right): item hotkeys and owned items. Shared by Stage A and Stage B HUDs. */
    strip(ctx) {
      const { width: W, height: H } = CSim.Config.canvas, c = CSim.Config.ui.colors, s = CSim.state, UI = CSim.UI;
      const owned = CSim.Inventory.owned(), shop = s.progress.shopUnlocked;
      let x = W - 14; const y = H - 62;
      const slot = (key, label, color) => { UI.panel(ctx, x - 92, y, 92, 30, { accent: color, alpha: 0.82 }); UI.keycap(ctx, key, x - 72, y + 4, 22); UI.text(ctx, upper(label), x - 42, y + 16, { size: 12, color: c.cream, weight: '700', spacing: 1.5 }); x -= 100; };
      slot('I', 'Items', c.orange);
      if (shop) slot('B', 'Shop', c.yellow);
      for (const o of owned) {
        UI.roundRect(ctx, x - 30, y, 30, 30, 6); ctx.fillStyle = o.def.color; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#07020f'; ctx.stroke();
        UI.text(ctx, o.def.icon, x - 15, y + 16, { size: 12, align: 'center', color: '#fff', weight: '800' }); x -= 36;
      }
    },

    /* Stage B HUD (Part 6): objective, MAIN COUNTDOWN, destination, location. */
    drawStageB(ctx, v) {
      const { width: W, height: H } = CSim.Config.canvas, c = CSim.Config.ui.colors, s = CSim.state, UI = CSim.UI;
      UI.hudShade(ctx, W, H);
      missionCard(ctx, `Level ${s.progress.level} - Stage ${s.progress.stage}`, `Challenge ${v.number}/${v.total}`, `Reach Room ${v.room}  (${v.roomWhere})`);
      scoreBlock(ctx, W, upper(v.difficulty), v.difficulty === 'Hard' ? c.red : v.difficulty === 'Medium' ? c.yellow : c.green);
      // main countdown, top centre
      const rem = v.time.remaining, low = rem <= 10, danger = rem <= 20, flash = low && Math.floor(rem * 2) % 2;
      const tc = v.time.frozen ? '#5ec8ff' : danger ? c.red : c.white, ec = flash ? '#fff' : v.time.frozen ? '#5ec8ff' : danger ? c.red : c.orange;
      const w = 190, x = W / 2 - w / 2, y = 12;
      ctx.save(); if (danger) { ctx.shadowColor = c.red; ctx.shadowBlur = 16; }
      UI.slant(ctx, x, y, w, 62); ctx.fillStyle = 'rgba(12,4,30,0.9)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = ec; ctx.stroke(); ctx.restore();
      UI.text(ctx, v.time.frozen ? 'TIME FROZEN' : 'TIME REMAINING', W / 2, y + 13, { size: 11, align: 'center', color: v.time.frozen ? '#5ec8ff' : c.cream, weight: '700', spacing: 3 });
      UI.text(ctx, v.time.label, W / 2, y + 40, { size: 38, align: 'center', color: tc, weight: '700', italic: true, spacing: 3 });
      if (v.limit > 0) { const f = Math.max(0, Math.min(1, rem / v.limit)); ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(x + 18, y + 56, w - 36, 3); ctx.fillStyle = tc; ctx.fillRect(x + 18, y + 56, (w - 36) * f, 3); }
      lowerLeft(ctx, H, s, v.location, false, null);
      areaReveal(ctx, H, v.location);
      toastBanner(ctx, W, 92, v.toast);
      this.strip(ctx);
      keyHints(ctx, W, H, v.hintT, [['WASD', 'Move'], ['SHIFT', 'Run'], ['', 'Walk into stairs to change floor'], ['I', 'Items'], ['ESC', 'Pause']]);
    },
  };

  CSim.HUD = HUD;
})(globalThis);
