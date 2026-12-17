# GAME_DESIGN.md

Legend: [DONE] implemented and tested | [PLANNED n] scheduled for Phase n | [OPEN] needs a decision

## 1. Technology stack (decision)
**HTML5 Canvas 2D + vanilla JavaScript.** No engine, no dependencies, no build step.
- Runs by opening `index.html`; trivial to share and demo (viva/presentation friendly).
- Top-down 2D covers everything required: movement, tile/rect collision, guard vision cones, hiding, timers, inventory, mini-games.
- Fixed 60 Hz timestep gives deterministic guard AI and timers, and makes mechanics testable headlessly in Node.
- Rejected: Phaser/Unity/Godot (setup weight, no real benefit for a top-down game); 3D (cost far above value, brief says playable first).
- Campus photos are used as the reference for layout, colours and landmarks, and as backdrops/props in later phases. They are not rendered 1:1.

## 2. Architecture [DONE]
```
index.html            load order of all scripts
css/style.css         canvas scaling (16:9, 960x540 logical)
js/config.js          ALL tunable rules (rewards, prices, timers, attendance)
js/core/events.js     EventBus + documented event names (systems talk ONLY via events)
js/core/registry.js   Registry class; ItemRegistry, MiniGameRegistry, LevelRegistry
js/core/state.js      single plain-data game state (+ resetState keeping references)
js/core/input.js      keyboard + mouse in logical coordinates
js/core/scene.js      Scene base class + SceneManager (stack, overlays for pause/shop)
js/core/game.js       Game: canvas, input, scenes, fixed-timestep loop
js/ui/widgets.js      text, buttons, campus backdrop helpers
js/scenes/            screens (menu, system check, level placeholder; more later)
js/systems/           rules: score, inventory, shop, attendance, timer, ID (Phases 2-7)
js/entities/          player, guard, teacher, NPCs (Phases 1-6)
js/levels/            level definitions and maps (Level 1 metadata now)
js/minigames/         one file per mini-game, registered in MiniGameRegistry (Phase 5)
tests/                headless Node tests
```
Rules of the architecture:
1. Systems never call each other directly; they emit/subscribe to events (see `CSim.Events`).
2. Content is added by registering definitions (item, mini-game, level), not by editing systems.
3. Rules read numbers from `CSim.Config`; nothing is hard-coded in systems.
4. Score and attendance live in separate state sections and separate systems.
5. Level 1 is data in `LevelRegistry`; future levels register the same way.

## 3. Level 1 rules (from the master brief)
| Rule | Value | Where | Status |
|---|---|---|---|
| Stealth entries required | 3 | `Config.stealth.entriesRequired` | [PLANNED 2] |
| Reward after 3 entries | 100 pts | `Config.stealth.completionReward` | [PLANNED 2] |
| ID card price | 100 pts | `Config.shop.idCardPrice` | [PLANNED 3] |
| Class base reward / mini-game bonus / fail penalty | 50 / +15 / -5 | `Config.classroom` | [PLANNED 4-5] |
| Minimum attendance | 75% | `Config.attendance.minimumPercent` | [PLANNED 6-7] |
| Entry counts only at the safe zone | - | Stage A | [PLANNED 2] |
| Caught by guard / teacher without valid ID | GAME OVER + retry | Stages A, B | [PLANNED 2, 6] |
| Mini-games are optional, abandonable, independently timed, never block the class | - | Phase 5 | [PLANNED 5] |
| Confiscated ID: progress kept, stealth entry required again, replacement purchasable | - | Phase 7 | [PLANNED 7] |

Implemented so far: **configuration, state skeleton, event contract, registries, scene system, main loop, main menu, system-check screen.** No gameplay yet.

## 4. Open questions (need your decision)
1. **Attendance model.** The brief starts attendance at 75% and also confiscates the ID below 75%, so a lecture-based model would punish the very first missed lecture. Current proposal: start with a record of **3 attended / 1 missed = 75%**, so each attended lecture raises it and any miss while at 75% drops below and triggers confiscation. Alternative: start at 4 attended / 1 missed (80%). Configurable in `Config.attendance`.
2. **Group of 2 / roles:** none for the game yet; tell me if tasks should be split by file or system.
3. **Campus layout:** Phase 1 will use a simplified top-down map from the photos. Please confirm the main gate, hostel/academic block and any floor plan you can sketch (see asset catalog).
