/* Central scoring system (Part 11). The only code allowed to change state.score. Emits SCORE_CHANGED. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  const Score = {
    add(amount, reason) {
      const s = CSim.state.score, before = s.total;
      s.total = Math.max(0, s.total + amount);              // score never goes negative
      const applied = s.total - before;
      if (applied > 0) s.earned += applied; else s.deducted += -applied;
      s.recent.unshift({ delta: applied, reason }); s.recent.length = Math.min(s.recent.length, 5);
      CSim.events.emit(CSim.Events.SCORE_CHANGED, { delta: applied, total: s.total, reason });
      return applied;
    },
    canAfford(price) { return CSim.state.score.total >= price; },
  };
  CSim.Score = Score;
})(globalThis);
