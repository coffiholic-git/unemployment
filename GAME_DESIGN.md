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
js/ui/mapRenderer.js  draws the map + overhead layer; js/ui/hud.js draws the HUD
js/scenes/            screens (menu, system check, level1, pause; more later)
js/systems/           collision, camera (P1); sight, nav, score, stealth (P2); inventory, shop, attendance, timer, ID (P3-7)
js/entities/          player (Phase 1), guard (Phase 2); teacher, NPCs (Phases 6+)
js/items/             item definitions registered in ItemRegistry (items.js, Phase 3)
js/levels/            level definitions and maps (level1.js metadata, level1Map.js campus map)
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
| Stealth entries required | 3 | `Config.stealth.entriesRequired` | [DONE] |
| Reward after 3 entries | 100 pts (30+30+40) | `Config.stealth.perEntryRewards` | [DONE] |
| ID card price | 100 pts | `Config.shop.idCardPrice` | [DONE] |
| Class base reward / mini-game bonus / fail penalty | 50 / +15 / -5 | `Config.classroom` | [PLANNED 4-5] |
| Minimum attendance | 75% | `Config.attendance.minimumPercent` | [PLANNED 6-7] |
| Entry counts only at the safe zone | - | Stage A | [DONE] |
| Caught by guard / teacher without valid ID | GAME OVER + retry | Stages A, B | guard [DONE], teacher [PLANNED 6] |
| Mini-games are optional, abandonable, independently timed, never block the class | - | Phase 5 | [PLANNED 5] |
| Confiscated ID: progress kept, stealth entry required again, replacement purchasable | - | Phase 7 | [PLANNED 7] |

Implemented so far: **configuration, state skeleton, event contract, registries, scene system, main loop, main menu, system-check screen (Phase 0); campus map, player movement, collision, camera, HUD, pause, zones (Phase 1).** No guard or scoring yet.

## 3a. Phase 1 mechanics [DONE]
- **Movement:** WASD or arrow keys; 140 px/s walking, 230 px/s with Shift (running). Diagonals are normalised (not faster). Values in `Config.player`.
- **Collision:** the player is an 18x18 box at the feet. Solids are rectangles (walls, buildings, fences, hedges, planters, bus, trunks...). Movement is resolved per axis so you slide along walls, and split into <=6 px sub-steps so thin fences cannot be skipped. The world edge is a hard boundary.
- **Map (1600x1300):** public road outside -> compound wall with main gate (160 px opening, sign arch, guard desk, parked bus on the road) -> campus road with black/white kerbs -> basketball court (east), Block A (west), hostel block, main block with atrium entrance, Block C, tennis court, aircraft display, palms/trees. Trees: only the trunk is solid; the canopy is drawn over the player and turns see-through when you stand under it.
- **Safe zone:** the green dashed area in the Main Courtyard. Reaching it shows a message; it does NOT count as an entry until Phase 2.
- **Cover objects:** bus, hedges, planters, bike shed are tagged `hide:true` for the hiding mechanic (Phase 2). Currently they are just solid.
- **Secret lanes (placeholder):** two 50-60 px gaps in the south wall (west lane, east lane) lead into campus behind hedges. Tests prove the safe zone is reachable through each gap alone and that the campus is sealed when all three gaps are blocked.
- **Zones:** named rectangles; entering one emits `world:zone {id,name,tag}`. The HUD shows the current location.
- **HUD:** level/stage, objective, score, entries x/3, ID status, location, controls hint, F3 debug (collision boxes, FPS, coordinates). Guard-detection and attendance readouts are NOT shown yet because those systems do not exist yet.
- **Pause:** Esc opens Resume / Restart Level / Main Menu; the world is frozen while paused.

## 3c. Phase 3 mechanics [DONE]
**Shop + inventory** (`js/items/items.js`, `js/systems/inventory.js`, `js/scenes/shop.js`; numbers in `Config.shop`)
- **Opening the shop:** it unlocks with the 100 points. The Stage Complete screen has an *Open Shop* button; afterwards press **B** in the level (not while the guard is chasing you). **I** opens the inventory, **Tab** switches between them, **Esc** closes. The world is frozen while either is open.
- **Items are data.** `ItemRegistry` holds name, description, price, max quantity, unlock requirement, effect, usage text, implemented flag. Item behaviour is an *effect handler* (`Inventory.registerEffect(kind, {onAcquire,onRemove,onUse})`), so a new item needs no change to the inventory or shop code (proved by test 14).
- **Shop statuses:** OWNED / AVAILABLE (can afford or need points) / LOCKED (shows the unlock requirement) / COMING SOON (unlocked but its phase has not shipped, so there is no working Buy). The six items from the brief are listed: only the College ID Card can be bought now.
- **Buying:** checks status and affordability, deducts through `CSim.Score` (so it appears in "Spent / lost" and Recent), adds the item, runs its handler, emits `shop:purchased`. A failed purchase changes nothing.
- **College ID Card (100 pts):** sets `id.status = VALID`, unlocks **Stage B** (`progress.stageBUnlocked`, `progress.stage = 'B'`). The guard then ignores you (his cone is drawn faint, the HUD says GUARD: ID VERIFIED), the gate says "ID checked - go ahead", the courtyard shows "Checkpoint passed", and no new stealth entry is counted. Max one card at a time.
- **Recovery API for Phase 7:** `Inventory.remove('idCard', 'confiscated')` empties the slot, sets status CONFISCATED, keeps score and progress; a replacement can be bought again (tested). Nothing triggers it yet.
- **Screens show:** points, earned vs spent/lost, last 3 score changes, product list with prices, locked reasons, Buy button, inventory contents with quantity and status.
- **Shop prices of the five later items are placeholders** (`Config.shop.prices`): map 30, stopwatch 40, speed booster 35, hint token 25, attendance protection 60.

## 3d. Phase 4A mechanics [DONE] (Stage B: classroom navigation)
**World** (`js/levels/campus.js`): the courtyard ("quad") plus four IDENTICAL academic blocks A-D, each with ground + 3 floors. Every floor has 6 classrooms along a north row, an open-air balcony corridor facing the courtyard (railing on the south edge), a stairwell at each end, and door plates you must read. Ground floors have a front exit to the courtyard; 3rd floors have a glass **sky-bridge** joining the blocks that face each other (D-C and B-A). The canteen and the ground are landmarks in the courtyard.
- **Moving between areas:** step into a portal (block door, stairs UP/DOWN, exit, sky-bridge). After a portal you must step off it before it can fire again (no bouncing).
- **Room ids:** `<block><floor><nn>`: D-204 = D Block, 2nd floor, room 04; ground floor is floor 0 (D-001..D-006).
- **Start of Stage B:** buy the ID, walk into the main courtyard in Stage A -> Stage B starts with a briefing screen (the clock does not run until you press *Start Challenge*).
- **Challenge** (`js/levels/challenges.js`, `js/systems/challenge.js`): objective "Reach Room X", MAIN COUNTDOWN (`js/systems/countdown.js`, mm:ss, flashes below 10 s). Entering the assigned room in time = **+50 points** (`Config.classroom.baseReward`) and the next challenge unlocks. Wrong room = a warning toast, the clock keeps running. Time out = TIME'S UP, no reward, Retry. Finishing the 4th challenge shows LEVEL 1 COMPLETE.
- **Variety:** four challenges differ in start (main gate / inside B Block / canteen), room, time limit (60/50/40/38 s), difficulty (Easy/Medium/Hard) and layout (barricaded stairs force a detour, e.g. challenge 3 must use the B-to-A sky-bridge). Tests prove every challenge is feasible (optimal walk <= 60% of the limit).
- **Hooks for later phases:** `CHALLENGE_ENDED {room,onTime}` (attendance, Phase 6), `result.adjustments` (mini-game bonuses, Phase 5), `Countdown.freeze()` (Stopwatch, Phase 4B), `Campus.route()` (Map and Hint Token, Phase 4B).
- **Scale note:** the quad is drawn at a smaller scale than the block interiors (a block is 400 px across outside, ~1300 px inside).
- **PLACEHOLDERS:** which letter sits where (D/C front pair, B/A behind), the position of rooms inside a floor, room numbering, and the exact canteen/ground placement. The Stage A outdoor map from Phase 1 was NOT rebuilt from the aerial photo (it would invalidate the stealth tuning); Stage B uses the photo-based layout.

## 4. Open questions (need your decision)
1. **Attendance model.** The brief starts attendance at 75% and also confiscates the ID below 75%, so a lecture-based model would punish the very first missed lecture. Current proposal: start with a record of **3 attended / 1 missed = 75%**, so each attended lecture raises it and any miss while at 75% drops below and triggers confiscation. Alternative: start at 4 attended / 1 missed (80%). Configurable in `Config.attendance`.
2. **Group of 2 / roles:** none for the game yet; tell me if tasks should be split by file or system.
3. **Campus layout:** Phase 1 will use a simplified top-down map from the photos. Please confirm the main gate, hostel/academic block and any floor plan you can sketch (see asset catalog).

## 3b. Phase 2 mechanics [DONE]
**Guard** (`js/entities/guard.js`, numbers in `Config.guard`)
- Patrols a looping route: gate mouth -> up the main road -> back -> out to the public road, pausing at points to scan left/right.
- **Vision cone** (70 degrees, 230 px) and a **360-degree awareness circle** (65 px). Both are blocked by tall obstacles (walls, buildings, bus, hedges, bike shed, gate leaves); low objects (planters, fences, trunks) do not block sight. The drawn cone is clipped by obstacles so you can see where it cannot reach.
- **Detection meter (0..1):** fills while you are seen (about 1.1 s at long range, faster up close, 2.5x inside the awareness circle) and drains when you are not. >=0.2 -> SUSPICIOUS (stops and stares), 1.0 -> CHASE.
- **Hearing:** running within 140 px of a patrolling guard makes him investigate the spot (SEARCH). Walking is silent.
- **CHASE:** follows an A* path at 175 px/s (you run at 230, walk at 140). Catch distance 22 px -> **GAME OVER**. If he loses sight for 3 s he goes to your last known position, searches for 4 s, walks back to the nearest patrol point and resumes.
- A valid ID card (state.id.status = VALID) makes the guard ignore you (Phase 3 sets it).
- 2.5 s grace after every respawn.

**Hiding:** press **E** within ~24 px of a cover object (bus, hedges, planters, bike shed; tagged `hide:true`). While hidden you cannot move, are drawn crouched, and the guard only finds you within 32 px. A move key stands you up. You cannot hide while being chased.

**Stealth entry:** spawn outside -> get past the guard (main gate, or the west/east lane) -> reach the Safe Zone. Entry counted once on arrival (zone event), pays 30 / 30 / 40 points (= 100 total), shows an Entry screen, then you are returned outside. After the third: Stage A complete screen and `progress.shopUnlocked = true`.

**Failure:** caught -> GAME OVER overlay with Retry (keeps entries and score, restarts the current attempt) or Main Menu.

**Score system** (`js/systems/score.js`): the only code that changes `state.score` (total, earned, deducted, last 5 reasons); total never goes below 0; emits `score:changed`.
