# College Survival Simulator
 
A 2D stealth / exploration / mini-game college survival game based on our real campus (RUAS). 
  
## Run  
Double-click `index.html` (any modern browser). No install, no server, no build step. 
 
## Controls 
WASD / arrows move, Shift runs, E hides behind cover, I opens the inventory, B opens the shop (after 100 points), Esc pauses. With a valid ID, walking into the courtyard starts Stage B: reach the named classroom before the countdown ends (walk into stairs to change floor), F3 debug overlay.

## Test
`node tests/phase0.test.js`, `phase1.test.js`, `phase2.test.js`, `phase3.test.js`, `phase4.test.js` (Node 16+, no dependencies)
 
## Docs
- `PROJECT_STATUS.md` - current phase, checkpoint, next instruction
- `GAME_DESIGN.md` - rules and mechanics (only what is implemented is marked as such)
- `assets/reference/ASSET_CATALOG.md` - what the campus photos show and which phase uses them

## UI style
The UI uses a Vice-sunset look (neon pink/orange over deep purple): shared drawing helpers live in `js/ui/widgets.js`, the in-game HUD (mission card, score, guard "wanted" stars, radar) in `js/ui/hud.js`. Colours are in `js/config.js` (`ui.colors`). Display fonts (Oswald, Montserrat) load from Google Fonts when online and fall back to system fonts offline. Maps, collision and gameplay are untouched.

## 3D view (new)
The game now renders in 3D (three.js, bundled in `js/vendor`, works offline). Game rules, maps, collision, guard AI and the HUD are unchanged; `js/ui/view3d.js` reads the same world data and draws it as a 3D scene with a third-person camera.
Camera: drag the mouse or press Q / R to orbit (WASD becomes camera-relative), mouse wheel zooms, F4 switches back to the classic 2D view. If WebGL is unavailable the game falls back to 2D automatically.
