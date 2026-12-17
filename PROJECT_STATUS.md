# PROJECT_STATUS.md

## Current phase
**Phase 0 - Project architecture: COMPLETE.** Waiting for instruction to start Phase 1.

## Roadmap
| Phase | Goal | Status |
|---|---|---|
| 0 | Architecture, stack, tracking docs, initial app | DONE |
| 1 | Basic playable environment: map, player movement, collisions, HUD, main loop | NEXT |
| 2 | Guard AI, detection, hiding, alternative routes, 3 entries, 100 pts | todo |
| 3 | Inventory + shop + ID card | todo |
| 4 | Classroom navigation, buildings/floors, main countdown | todo |
| 5 | Mini-game framework + Find My Brownie | todo |
| 6 | Attendance + teacher recognition | todo |
| 7 | 75% rule, ID confiscation, recovery loop | todo |
| 8 | Polish and full test pass | todo |

## DEVELOPMENT CHECKPOINT
- **Current development phase:** Phase 0 (complete).
- **Tasks completed:** stack chosen and documented; folder structure; event bus with fixed event contract; registries for items/mini-games/levels; central config with brief values; state skeleton; input, scene stack, fixed-timestep loop; UI helpers; main menu; System Check screen; Level 1 registered; 12 headless tests; verified in headless Chromium with no console errors.
- **Files created:** index.html, README.md, GAME_DESIGN.md, PROJECT_STATUS.md, css/style.css, js/config.js, js/main.js, js/core/{events,registry,state,input,scene,game}.js, js/ui/widgets.js, js/levels/level1.js, js/scenes/{mainMenu,systemCheck,levelPlaceholder}.js, tests/phase0.test.js, assets/reference/ASSET_CATALOG.md.
- **Files modified:** none (new project).
- **Features currently functional:** boot, main menu (keyboard + mouse), System Check (7 passing self-checks), Start Game -> placeholder screen with state reset, Esc back.
- **Not yet implemented:** everything gameplay-related (Phases 1-8): map, player, guard, stealth, shop, inventory, classrooms, mini-games, attendance, teachers, confiscation, pause menu, game-over screen, sound.
- **Known bugs/limitations:** none known. Verified in headless Chromium only; not yet tried on your own browser/devices. Attendance starting model is an open question (GAME_DESIGN.md section 4).
- **Exact next task:** Phase 1 - build the first campus map (main gate, road, courtyard, hiding objects, safe zone) as a tile/rect map, player walk/run with collisions, camera, basic HUD, main loop.
- **Exact instruction to give me next:** `Start Phase 1. Use assets/reference photos as layout reference. Attendance starts at 3 attended / 1 missed.` (edit the attendance part if you prefer another model)
