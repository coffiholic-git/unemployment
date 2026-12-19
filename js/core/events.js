/* Event bus: the ONLY way independent systems talk to each other (score <-> shop <-> attendance ...).
   Systems emit facts ("score:changed"); other systems/UI subscribe. No system imports another system. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});

  class EventBus {
    constructor() { this.handlers = new Map(); }
    on(name, fn) {
      if (!this.handlers.has(name)) this.handlers.set(name, new Set());
      this.handlers.get(name).add(fn);
      return () => this.off(name, fn);              // returns an unsubscribe function
    }
    once(name, fn) { const off = this.on(name, (p, n) => { off(); fn(p, n); }); return off; }
    off(name, fn) { const s = this.handlers.get(name); if (s) s.delete(fn); }
    emit(name, payload) {
      const s = this.handlers.get(name);
      if (!s) return 0;
      let count = 0;
      for (const fn of [...s]) {                    // copy: handlers may unsubscribe while running
        try { fn(payload, name); count++; } catch (e) { console.error(`[events] handler for "${name}" failed`, e); }
      }
      return count;
    }
    clear() { this.handlers.clear(); }
  }

  /* Documented event contract. Later phases add handlers; the names are fixed now so systems stay decoupled. */
  CSim.Events = Object.freeze({
    SCENE_CHANGED: 'scene:changed',
    ZONE_ENTERED: 'world:zone',               // {id, name, tag}  (Phase 1; Phase 2 uses it for safe-zone entry)
    SCORE_CHANGED: 'score:changed',           // {delta, total, reason}
    ENTRY_REGISTERED: 'stealth:entry',        // {count, required}
    PLAYER_CAUGHT: 'stealth:caught',          // {by}
    ITEM_PURCHASED: 'shop:purchased',         // {itemId}
    ID_STATUS_CHANGED: 'id:changed',          // {status}
    CHALLENGE_STARTED: 'class:started',       // {room, timeLimit}
    CHALLENGE_ENDED: 'class:ended',           // {room, onTime}
    MINIGAME_STARTED: 'minigame:started',     // {id}
    MINIGAME_ENDED: 'minigame:ended',         // {id, success, abandoned}
    ATTENDANCE_CHANGED: 'attendance:changed', // {attended, missed, percent}
    ROOM_ENTERED: 'class:room',               // {roomId, target}  (Phase 4)
    AREA_CHANGED: 'world:area',               // {from, to, portal}  (Phase 4)
    GAME_OVER: 'game:over',                   // {reason}
  });

  CSim.EventBus = EventBus;
  CSim.events = new EventBus();
})(globalThis);
