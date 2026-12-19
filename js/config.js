/* Central, configurable game rules. Systems read values from here; nothing is hard-coded elsewhere.
   Values come from the master brief (Parts 4-11) and are meant to be tuned. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  CSim.Config = {
    canvas: { width: 960, height: 540 },
    loop: { fixedStep: 1 / 60, maxFrameTime: 0.25 },
    player: { walkSpeed: 140, runSpeed: 230, bodySize: 18 }, // px/s; bodySize = square collision box at the feet
    camera: { follow: 8 },                                   // higher = snappier camera follow
    stealth: {                                              // Part 4
      entriesRequired: 3, completionReward: 100,
      perEntryRewards: [30, 30, 40],                        // must sum to completionReward (3 entries = exactly 100)
      graceSeconds: 2.5,                                    // guard cannot start detecting for this long after (re)spawn
    },
    guard: {                                                // "medium" difficulty; every value is tunable
      bodySize: 18, walkSpeed: 70, chaseSpeed: 175,         // player walks 140, runs 230 => running outpaces a chase
      coneHalfAngleDeg: 35, coneRange: 230,                 // vision cone
      radius: 65,                                           // close-range awareness circle (360 degrees)
      hideRadius: 32,                                       // a hidden player is only found this close
      hearRadius: 140,                                      // running within this range is heard
      detectTime: 1.1, radiusMult: 2.5, decay: 0.45,        // seconds to fill the meter at range; faster when close; decay/s
      suspicionAt: 0.2, loseTime: 3, searchTime: 4, catchDistance: 22, turnRate: 5,
    },
    shop: {                                                 // Part 5
      idCardPrice: 100,
      // Prices of the later items are PLACEHOLDERS (Phase 3 only sells the ID card); tune when those items go live.
      prices: { map: 30, stopwatch: 40, speedBooster: 35, hintToken: 25, attendanceProtection: 60 },
    },
    classroom: {                                            // Parts 6-7 (illustrative, configurable)
      baseReward: 50, miniGameBonus: 15, miniGameFailPenalty: 5,
      defaultTimeLimit: 180, brownieTimeLimit: 60,
    },
    attendance: {                                           // Part 8 (see GAME_DESIGN.md open question 1)
      minimumPercent: 75,
      startingAttended: 3, startingMissed: 1,               // 3/4 lectures = 75% starting record
    },
    ui: { colors: {                                         // Vice-sunset palette: neon pink / hot orange over deep purple
      navy: '#12062b', navyLight: '#2b0f55', orange: '#ff3d8b', orangeDark: '#b8155e', cream: '#ffeedd', white: '#ffffff',
      green: '#19e0b0', red: '#ff3b4e', yellow: '#ffcf3d', sunset: '#ff8a1f', teal: '#19e0d0', purple: '#7a2cc7', ink: '#07020f',
    } },
  };
})(globalThis);
