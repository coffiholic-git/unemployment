/* Central, configurable game rules. Systems read values from here; nothing is hard-coded elsewhere.
   Values come from the master brief (Parts 4-11) and are meant to be tuned. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  CSim.Config = {
    canvas: { width: 960, height: 540 },
    loop: { fixedStep: 1 / 60, maxFrameTime: 0.25 },
    player: { walkSpeed: 140, runSpeed: 230 },            // px/s (used from Phase 1)
    stealth: { entriesRequired: 3, completionReward: 100 }, // Part 4
    shop: { idCardPrice: 100 },                             // Part 5
    classroom: {                                            // Parts 6-7 (illustrative, configurable)
      baseReward: 50, miniGameBonus: 15, miniGameFailPenalty: 5,
      defaultTimeLimit: 180, brownieTimeLimit: 60,
    },
    attendance: {                                           // Part 8 (see GAME_DESIGN.md open question 1)
      minimumPercent: 75,
      startingAttended: 3, startingMissed: 1,               // 3/4 lectures = 75% starting record
    },
    ui: { colors: {
      navy: '#0b1a2e', navyLight: '#16304f', orange: '#f26a21', orangeDark: '#c24e10',
      cream: '#fff4e0', white: '#ffffff', green: '#3fb56b', red: '#e0443e', yellow: '#ffc233',
    } },
  };
})(globalThis);
