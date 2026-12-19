/* Main classroom countdown (Part 6). A plain timer driven by the fixed-step loop, so it is deterministic and testable.
   freeze() is the hook for the Stopwatch item (Phase 4B): time stops for N seconds, then continues. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  class Countdown {
    constructor(seconds) { this.total = seconds; this.remaining = seconds; this.frozenFor = 0; }
    update(dt) {
      if (this.frozenFor > 0) { const used = Math.min(dt, this.frozenFor); this.frozenFor -= used; dt -= used; }   // only the frozen part of a step is skipped
      if (dt > 0) this.remaining = Math.max(0, this.remaining - dt);
    }
    freeze(seconds) { this.frozenFor = Math.max(this.frozenFor, seconds); }
    get frozen() { return this.frozenFor > 0; }
    get expired() { return this.remaining <= 0; }
    get label() { return Countdown.format(this.remaining); }
    static format(sec) { const s = Math.max(0, Math.ceil(sec)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
  }
  CSim.Countdown = Countdown;
})(globalThis);
