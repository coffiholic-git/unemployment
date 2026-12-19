/* Stealth-entry challenge rules (Part 4). Counts an entry ONLY when the player reaches the designated safe zone,
   awards points via the Score system and reports the outcome to the scene. Talks to the world via events only. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});

  class StealthSystem {
    constructor() {
      this.outcome = null;                                   // set to {type:'entry'|'complete', count, reward} for the scene to show
      this._off = CSim.events.on(CSim.Events.ZONE_ENTERED, (z) => this.onZone(z));
    }
    dispose() { if (this._off) this._off(); this._off = null; }
    onZone(z) {
      const st = CSim.state, C = CSim.Config.stealth;
      if (z.tag !== 'safe' || st.stealth.complete || this.outcome) return;
      if (st.id.status === 'VALID') return;                  // with a valid ID the normal entry is used (Phase 3+)
      st.stealth.entries++;
      const n = st.stealth.entries, reward = C.perEntryRewards[n - 1] || 0;
      CSim.Score.add(reward, `Stealth entry ${n}/${C.entriesRequired}`);
      CSim.events.emit(CSim.Events.ENTRY_REGISTERED, { count: n, required: C.entriesRequired });
      if (n >= C.entriesRequired) { st.stealth.complete = true; st.progress.shopUnlocked = true; this.outcome = { type: 'complete', count: n, reward }; }
      else this.outcome = { type: 'entry', count: n, reward };
    }
  }
  CSim.StealthSystem = StealthSystem;
})(globalThis);
