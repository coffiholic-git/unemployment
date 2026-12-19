# PROJECT_STATUS.md

## Current phase
**Phase 4A - Stage B world and classroom navigation: COMPLETE (79 headless tests across 5 suites + real Chromium screenshots, no console errors).** Next: Phase 4B (the four navigation items). Waiting for your instruction.

## Roadmap
| Phase | Goal | Status |
|---|---|---|
| 0 | Architecture, stack, tracking docs, initial app | DONE |
| 1 | Campus map, player movement, collisions, main menu, HUD, main loop, pause | DONE |
| 2 | Guard AI, detection, hiding, alternative routes, 3 entries, 100 pts, game over + retry | DONE |
| 3 | Inventory + shop + ID card + Stage B unlock | DONE |
| 4A | Campus quad, 4 identical blocks x 4 floors, stairs, sky-bridges, classroom objective, main countdown, 4 challenges, briefing/result/level-complete screens | DONE |
| 4B | The four navigation items: Map, Stopwatch, Speed Booster, Hint Token (make them buyable and usable) | NEXT |
| 5 | Mini-game framework + Find My Brownie | todo |
| 6 | Attendance + teacher recognition | todo |
| 7 | 75% rule, ID confiscation, recovery loop | todo |
| 8 | Polish and full test pass | todo |

## DEVELOPMENT CHECKPOINT (Phase 4A)
- **Current development phase:** Phase 4A (complete).
- **Tasks completed:** 17 areas (courtyard + 16 block floors) from one reusable block template; portals (doors, stairs, sky-bridges, exits) with anti-bounce; route planner (`Campus.route`); 4 challenges with start/room/time/difficulty/closed-stairs variety; main countdown; challenge system (success/timeout, reward, progress, events); briefing, TIME'S UP, ON TIME and LEVEL 1 COMPLETE screens; Stage B HUD (objective, countdown, destination, location, difficulty); Stage A -> Stage B hand-over when you enter the courtyard with a valid ID; pause with "Restart Challenge".
- **Files created:** js/levels/campus.js, js/levels/challenges.js, js/systems/countdown.js, js/systems/challenge.js, js/ui/areaRenderer.js, js/scenes/stageB.js, tests/phase4.test.js.
- **Files modified:** index.html, js/core/events.js (ROOM_ENTERED, AREA_CHANGED), state.js (challenge progress), registry.js (ChallengeRegistry), js/scenes/level1.js (hand-over), results.js (reusable overlay + button position), pause.js (custom restart), mainMenu.js, systemCheck.js, js/ui/hud.js (shared inventory strip + Stage B HUD), js/items/items.js (later items now labelled Phase 4B), tests/phase3.test.js (2 tests updated for the hand-over), README.md, GAME_DESIGN.md.
- **Features currently functional:** everything from Phases 0-3, plus all of the above. Test 12 is a bot that plays all four challenges with real key presses (route-following through doors, stairs and the sky-bridge) and reaches LEVEL 1 COMPLETE with 200 points.
- **Not yet implemented:** Map/Stopwatch/Speed Booster/Hint Token effects (listed in the shop as Coming in Phase 4B), mini-games, attendance, teachers, ID confiscation, sound, a way to open the shop between challenges (the B key is blocked during a countdown on purpose).
- **Assumptions I made (all in data files, easy to change):**
  - Block positions: D (front-left) and C (front-right) face each other, B and A are behind them; sky-bridges join D-C and B-A. You said all blocks are the same, so only the letters' positions are guessed.
  - Rooms: 6 per floor, numbered along the corridor; ground floor numbers start with 0 (D-001).
  - Reward for arriving on time is 50 (`Config.classroom.baseReward`); timing limits chosen from measured walking distances.
  - The Stage A outdoor map from Phase 1 was NOT redrawn to match your aerial photo (doing so would require re-tuning the whole stealth level). Stage B uses the photo-based layout instead.
- **Known bugs/limitations:**
  - Tested in headless Node and headless Chromium only. No sound, no touch controls.
  - Late arrival is simply "time out" for now: there is no separate "late but allowed in" state until attendance exists (Phase 6).
  - Block interiors are drawn schematically (desks, door plates, railings); no per-room detail yet.
  - Fixed during testing: Countdown.freeze() used to swallow a whole time step when it ended mid-step.
- **Exact next task:** Phase 4B - make Map (shows the layout and your destination), Stopwatch (freezes the countdown 10 s), Speed Booster (x1.4 for 10 s) and Hint Token (arrow towards the next door/stairs on the route) work, make them buyable (the shop must be reachable between challenges), and add use-keys + HUD indicators.
- **Exact instruction to give me next:** `Start Phase 4B.` (If you would rather skip the items for now and go straight to mini-games, say `Start Phase 5.` instead.)

## How to run / test
- Run: double-click `index.html`. Controls: WASD/arrows move, Shift runs, E hides (Stage A), I inventory, B shop (Stage A, after 100 points), Esc pauses, F3 debug.
- Test: `node tests/phase0.test.js` ... `phase4.test.js` (Node 16+).
- By hand: Start Game -> sneak in 3 times -> Open Shop -> buy the ID -> Esc -> walk straight up through the main gate into the courtyard -> briefing appears -> Start Challenge -> follow the door plates (D-103: into D Block, take a staircase up one floor, third door).

## Needs your input
1. Which block letter is really where (A/B/C/D), if the placeholder (D/C front, B/A behind) is wrong.
2. Is a late arrival "missed lecture" or "allowed in but marked late"? (needed for Phase 6.)
3. Do you want the Stage A outdoor map redrawn to match the aerial photo? It means re-tuning the guard and the sneak-in lanes, so I would do it as its own step.
