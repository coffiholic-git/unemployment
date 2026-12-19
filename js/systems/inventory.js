/* Inventory + shop rules (Part 5). The only code allowed to change state.inventory.
   Money goes through CSim.Score; other systems hear about it via events (ITEM_PURCHASED, ID_STATUS_CHANGED).
   Item behaviour lives in EFFECT HANDLERS keyed by item.effect.kind, so new items never touch this file. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  const E = () => CSim.Events;

  // unlock requirement checks: key in item.unlock -> {met(), text()}
  const REQUIREMENTS = {
    shop: { met: () => CSim.state.progress.shopUnlocked, text: () => `Earn ${CSim.Config.stealth.completionReward} points (${CSim.Config.stealth.entriesRequired} stealth entries) to open the shop` },
    stageB: { met: () => CSim.state.progress.stageBUnlocked, text: () => 'Unlocks in Stage B (buy the College ID Card first)' },
  };

  // effect handlers. idCard: the ID makes the guard ignore you (guard reads state.id.status) and unlocks Stage B.
  const EFFECTS = {
    idCard: {
      onAcquire() {
        const st = CSim.state; st.id.status = 'VALID'; st.progress.stageBUnlocked = true; st.progress.stage = 'B';
        CSim.events.emit(E().ID_STATUS_CHANGED, { status: 'VALID' });
      },
      onRemove(reason) {                                   // used by the confiscation rule in Phase 7
        CSim.state.id.status = reason === 'confiscated' ? 'CONFISCATED' : 'NONE';
        CSim.events.emit(E().ID_STATUS_CHANGED, { status: CSim.state.id.status });
      },
    },
  };

  const Inventory = {
    registerEffect(kind, handler) { EFFECTS[kind] = handler; },          // later phases plug their item behaviour in here
    entry(id) { return CSim.state.inventory[id] || null; },
    quantity(id) { const e = this.entry(id); return e ? e.quantity : 0; },
    has(id) { return this.quantity(id) > 0; },
    /* Every registered item with its current shop status. status: OWNED | AVAILABLE | LOCKED | COMING_SOON */
    status(id) {
      const def = CSim.ItemRegistry.get(id);
      if (!def) return { status: 'LOCKED', reason: 'Unknown item' };
      if (this.quantity(id) >= def.maxQuantity) return { status: 'OWNED', reason: def.maxQuantity === 1 ? 'Already in your inventory' : 'Carrying the maximum' };
      for (const key of Object.keys(def.unlock || {})) {
        const r = REQUIREMENTS[key];
        if (r && !r.met()) return { status: 'LOCKED', reason: r.text() };
      }
      if (!def.implemented) return { status: 'COMING_SOON', reason: `Coming in Phase ${def.phase}` };
      return { status: 'AVAILABLE', reason: '' };
    },
    canBuy(id) {
      const def = CSim.ItemRegistry.get(id), s = this.status(id);
      if (s.status !== 'AVAILABLE') return { ok: false, reason: s.reason };
      if (!CSim.Score.canAfford(def.price)) return { ok: false, reason: `Need ${def.price - CSim.state.score.total} more points` };
      return { ok: true, reason: '' };
    },
    buy(id) {
      const chk = this.canBuy(id); if (!chk.ok) return chk;
      const def = CSim.ItemRegistry.get(id);
      CSim.Score.add(-def.price, `Bought ${def.name}`);                // deduct through the central score system
      this.add(id, 1, true);
      CSim.events.emit(E().ITEM_PURCHASED, { itemId: id });
      return { ok: true, reason: '', price: def.price };
    },
    add(id, qty = 1, purchased = false) {
      const e = CSim.state.inventory[id] || (CSim.state.inventory[id] = { quantity: 0, purchased: false, used: false });
      e.quantity += qty; if (purchased) e.purchased = true;
      const h = EFFECTS[CSim.ItemRegistry.get(id).effect.kind]; if (h && h.onAcquire) h.onAcquire(e);
    },
    remove(id, reason) {                                               // e.g. ID confiscation; keeps score/progress untouched
      if (!this.has(id)) return false;
      delete CSim.state.inventory[id];
      const h = EFFECTS[CSim.ItemRegistry.get(id).effect.kind]; if (h && h.onRemove) h.onRemove(reason);
      return true;
    },
    use(id) {
      const def = CSim.ItemRegistry.get(id), h = def && EFFECTS[def.effect.kind];
      if (!this.has(id)) return { ok: false, reason: 'Not in your inventory' };
      if (def.passive || !h || !h.onUse) return { ok: false, reason: def.passive ? 'Passive item - works automatically' : 'Cannot be used yet' };
      const e = this.entry(id); h.onUse(e, def); e.used = true; e.quantity--; if (e.quantity <= 0) delete CSim.state.inventory[id];
      return { ok: true, reason: '' };
    },
    /* Items the player carries, for the inventory screen / HUD. */
    owned() { return CSim.ItemRegistry.list().filter((d) => this.has(d.id)).map((d) => ({ def: d, entry: this.entry(d.id) })); },
  };
  CSim.Inventory = Inventory;
})(globalThis);
