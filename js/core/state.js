/* Single source of truth for save-worthy game data. Plain data only - rules live in systems (Phase 2+).
   Score and attendance are deliberately separate sections (Part 11). */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});

  CSim.createInitialState = function () {
    const C = CSim.Config;
    return {
      progress: { level: 1, stage: 'A', shopUnlocked: false, stageBUnlocked: false },
      score: { total: 0, earned: 0, deducted: 0, recent: [] },
      stealth: { entries: 0, complete: false, catches: 0 },
      id: { status: 'NONE' },                                  // NONE | VALID | CONFISCATED
      inventory: {},                                           // itemId -> {quantity, purchased, used}  (rules: systems/inventory.js)
      attendance: { attended: C.attendance.startingAttended, missed: C.attendance.startingMissed },
      challenge: { active: false, room: null, index: 0, completed: [], failed: 0 },   // index = next challenge to play
    };
  };

  CSim.state = CSim.createInitialState();
  // Retry/restart replaces state in place so references held by systems stay valid.
  CSim.resetState = function () {
    const fresh = CSim.createInitialState();
    for (const k of Object.keys(CSim.state)) delete CSim.state[k];
    Object.assign(CSim.state, fresh);
  };
})(globalThis);
