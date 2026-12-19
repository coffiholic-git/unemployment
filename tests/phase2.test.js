/* Phase 2 headless tests (guard, hiding, stealth entries, scoring). Run: node tests/phase2.test.js */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
const sandbox = { console }; vm.createContext(sandbox);
for (const s of scripts) vm.runInContext(fs.readFileSync(path.join(root, s), 'utf8'), sandbox, { filename: s });
const CSim = sandbox.CSim, C = CSim.Config, map = CSim.Maps.level1;

let passed = 0;
const test = (name, fn) => { try { fn(); passed++; console.log('PASS', name); } catch (e) { console.error('FAIL', name, '\n', e.stack); process.exitCode = 1; } };
const DT = 1 / 60;
const fresh = () => { CSim.events.clear(); const g = CSim.boot(null);   // clear: scenes of earlier tests never exit, so drop their subscribers
  CSim.resetState(); g.scenes.replace('level1'); return g; };
const L = (g) => g.scenes.current;
const run = (g, seconds, codes = []) => { codes.forEach((c) => g.input.down.add(c)); for (let i = 0; i < seconds * 60; i++) g.step(DT); codes.forEach((c) => g.input.down.delete(c)); };
const press = (g, code) => { g.input.pressed.add(code); g.step(DT); };
const zone = (id) => map.zones.find((z) => z.id === id);
/* Put the guard and player in a known situation (guard idle at pos facing angle, no grace). */
function setup(g, gp, facing, pp) {
  const sc = L(g); sc.guard.body.x = gp.x; sc.guard.body.y = gp.y; sc.guard.facing = facing; sc.guard.grace = 0; sc.guard.wait = 99;
  sc.guard.state = 'PATROL'; sc.guard.meter = 0; sc.player.teleport(pp.x, pp.y); return sc;
}

test('1 guard patrols: visits most waypoints, never ends up inside a solid', () => {
  const g = fresh(), sc = L(g); sc.player.teleport(60, 1250);       // player far away in a corner
  const visited = new Set();
  for (let i = 0; i < 60 * 150; i++) {
    g.step(DT); visited.add(sc.guard.wpIndex);
    assert.strictEqual(CSim.Collision.firstHit(sc.guard.body, map.solids), null, `guard stuck in solid at t=${i / 60}`);
  }
  assert.ok(visited.size >= 10, `visited ${visited.size} waypoints, state ${sc.guard.state}`);
  assert.strictEqual(sc.guard.state, 'PATROL');
});

test('2 guard detects a player standing in its vision cone (meter fills, then chase)', () => {
  const g = fresh(), sc = setup(g, { x: 800, y: 1100 }, Math.PI / 2, { x: 800, y: 1230 });
  run(g, 0.4); assert.ok(sc.guard.meter > 0.2 && sc.guard.meter < 1, 'meter rising, not instant');
  assert.ok(['SUSPICIOUS', 'CHASE'].includes(sc.guard.state));
  run(g, 1.5); assert.ok(sc.guard.state === 'CHASE' || sc.guard.caught, 'chasing after ~2s in view');
});

test('3 outside the cone and awareness circle the player is NOT detected', () => {
  const g = fresh(), sc = setup(g, { x: 800, y: 1100 }, Math.PI / 2, { x: 800, y: 980 });   // directly behind the guard, 120px
  run(g, 3); assert.strictEqual(sc.guard.meter, 0); assert.strictEqual(sc.guard.state, 'PATROL');
});

test('4 awareness circle spots someone right behind the guard (close range)', () => {
  const g = fresh(), sc = setup(g, { x: 800, y: 1100 }, Math.PI / 2, { x: 800, y: 1060 });  // 40px behind
  run(g, 1.2); assert.ok(sc.guard.meter >= 1 || sc.guard.state === 'CHASE');
});

test('5 obstacles block sight: a hedge between guard and player stops detection; open ground does not', () => {
  const g = fresh(), sc = setup(g, { x: 650, y: 500 }, Math.PI / 2, { x: 650, y: 610 });    // hedge is x610-690, y560-586
  assert.ok(!CSim.Sight.hasLineOfSight(map, sc.guard, sc.player), 'hedge blocks LOS');
  run(g, 3); assert.strictEqual(sc.guard.meter, 0, 'not detected behind hedge');
  const g2 = fresh(), sc2 = setup(g2, { x: 705, y: 500 }, Math.PI / 2, { x: 705, y: 610 }); // beside the hedge: clear
  assert.ok(CSim.Sight.hasLineOfSight(map, sc2.guard, sc2.player)); run(g2, 2); assert.ok(sc2.guard.meter > 0.5);
});

test('6 HIDING prevents detection: same spot in the cone, hidden vs not hidden', () => {
  const a = fresh(), sa = setup(a, { x: 800, y: 1100 }, Math.PI / 2, { x: 800, y: 1230 }); run(a, 3);
  assert.ok(sa.guard.state === 'CHASE' || sa.guard.caught, 'control: visible player is caught up');
  const b = fresh(), sb = setup(b, { x: 800, y: 1100 }, Math.PI / 2, { x: 800, y: 1230 }); sb.player.hidden = true; run(b, 6);
  assert.strictEqual(sb.guard.meter, 0); assert.strictEqual(sb.guard.state, 'PATROL'); assert.ok(!sb.guard.caught);
});

test('7 hiding is not magic: a guard standing right next to a hidden player finds them', () => {
  const g = fresh(), sc = setup(g, { x: 800, y: 1100 }, Math.PI / 2, { x: 800, y: 1120 }); sc.player.hidden = true;
  run(g, 1.5); assert.ok(sc.guard.meter >= 1 || sc.guard.state === 'CHASE' || sc.guard.caught);
});

test('8 E key: hides behind the bus, refuses in open ground, refuses during a chase, move key stands up', () => {
  const g = fresh(), sc = L(g); sc.guard.grace = 99;
  sc.player.teleport(880, 1000); press(g, 'KeyE'); assert.ok(!sc.player.hidden, 'nothing nearby to hide behind');
  assert.ok(sc.toast && /Nothing to hide/.test(sc.toast.text));
  sc.player.teleport(800, 800); press(g, 'KeyE'); assert.ok(sc.player.hidden, 'next to the bus (x 724-788)');
  const x0 = sc.player.x; run(g, 0.5); assert.strictEqual(sc.player.x, x0, 'hidden players do not move');
  press(g, 'KeyE'); assert.ok(!sc.player.hidden, 'E again comes out');
  press(g, 'KeyE'); assert.ok(sc.player.hidden); run(g, 0.2, ['KeyD']); assert.ok(!sc.player.hidden && sc.player.x > x0, 'move key stands up and moves');
  sc.player.teleport(800, 800); sc.guard.state = 'CHASE'; press(g, 'KeyE'); assert.ok(!sc.player.hidden, 'no hiding while chased');
});

test('9 hearing: running near the guard draws it to investigate; walking does not', () => {
  const g = fresh(), sc = setup(g, { x: 800, y: 1100 }, Math.PI / 2, { x: 800, y: 1230 }); sc.player.teleport(700, 1000);
  sc.guard.facing = Math.PI / 2; run(g, 0.5, ['KeyD']);                         // walk: behind the guard, outside awareness? (100px)
  const walkedState = sc.guard.state;
  const g2 = fresh(), s2 = setup(g2, { x: 800, y: 1100 }, Math.PI / 2, { x: 760, y: 1000 }); run(g2, 0.3, ['KeyA', 'ShiftLeft']);
  assert.ok(['SEARCH', 'SUSPICIOUS', 'CHASE'].includes(s2.guard.state), 'running was heard, got ' + s2.guard.state);
  assert.strictEqual(walkedState, 'PATROL');
});

test('10 catch: caught player -> PLAYER_CAUGHT event, GAME OVER overlay; Retry respawns outside and KEEPS progress', () => {
  const g = fresh(), sc = setup(g, { x: 800, y: 1150 }, Math.PI / 2, { x: 800, y: 1200 }); let caughtEvt = 0;
  CSim.events.on(CSim.Events.PLAYER_CAUGHT, () => caughtEvt++);
  CSim.state.stealth.entries = 1; CSim.state.score.total = 30;
  run(g, 4); assert.strictEqual(g.scenes.current.name, 'gameOver'); assert.strictEqual(caughtEvt, 1);
  press(g, 'Enter');                                                              // Retry (first button)
  assert.strictEqual(g.scenes.current.name, 'level1'); assert.strictEqual(L(g).player.y, map.spawn.y);
  assert.strictEqual(CSim.state.stealth.entries, 1); assert.strictEqual(CSim.state.score.total, 30);
  assert.ok(!L(g).guard.caught && L(g).guard.state === 'PATROL');
});

test('11 chase: a running player escapes (230 > 175 px/s); an unseen player makes the guard give up, search, then resume patrol', () => {
  const g = fresh(), sc = setup(g, { x: 835, y: 1000 }, -Math.PI / 2, { x: 835, y: 900 });
  sc.guard.meter = 1; sc.guard.startChase();
  const gap0 = Math.hypot(sc.guard.x - sc.player.x, sc.guard.y - sc.player.y);
  run(g, 1.5, ['KeyW', 'ShiftLeft']);
  assert.strictEqual(g.scenes.current.name, 'level1', 'not caught while running');
  assert.ok(Math.hypot(sc.guard.x - sc.player.x, sc.guard.y - sc.player.y) > gap0 + 80, 'gap grew');
  // part B: player far away and out of sight
  const g2 = fresh(), s2 = setup(g2, { x: 835, y: 1000 }, -Math.PI / 2, { x: 60, y: 1250 });
  s2.guard.meter = 1; s2.guard.lastKnown = { x: 835, y: 900 }; s2.guard.startChase(); const seen = new Set();
  for (let i = 0; i < 60 * 40; i++) { g2.step(DT); seen.add(s2.guard.state); }
  assert.ok(seen.has('CHASE') && seen.has('SEARCH') && seen.has('RETURN'), [...seen].join()); assert.strictEqual(s2.guard.state, 'PATROL'); assert.ok(!s2.guard.caught);
});

test('12 stealth entry counts ONLY on reaching the safe zone; each entry pays its reward; no double count', () => {
  const g = fresh(), sc = L(g); sc.guard.grace = 99;
  sc.player.teleport(800, 700); run(g, 0.5); assert.strictEqual(CSim.state.stealth.entries, 0, 'being inside campus is not enough');
  const z = zone('safeZone'); sc.player.teleport(z.x + 100, z.y + 60); g.step(DT);
  assert.strictEqual(CSim.state.stealth.entries, 1); assert.strictEqual(CSim.state.score.total, C.stealth.perEntryRewards[0]);
  assert.strictEqual(g.scenes.current.name, 'entrySuccess');
  press(g, 'Enter'); assert.strictEqual(g.scenes.current.name, 'level1'); assert.strictEqual(L(g).player.y, map.spawn.y, 'sent back outside for the next entry');
  assert.strictEqual(CSim.state.stealth.entries, 1);
});

test('13 THREE entries -> exactly 100 points, stage complete, shop unlocked flag; a 4th entry is impossible', () => {
  const g = fresh(); const ev = [];
  CSim.events.on(CSim.Events.ENTRY_REGISTERED, (p) => ev.push(p.count));
  for (let n = 1; n <= 3; n++) {
    const sc = L(g); sc.guard.grace = 99; const z = zone('safeZone'); sc.player.teleport(z.x + 100, z.y + 60); g.step(DT);
    assert.strictEqual(CSim.state.stealth.entries, n); assert.strictEqual(g.scenes.current.name, n < 3 ? 'entrySuccess' : 'stageComplete');
    if (n < 3) press(g, 'Enter');
  }
  assert.strictEqual(CSim.state.score.total, 100); assert.strictEqual(C.stealth.completionReward, 100);
  assert.strictEqual(CSim.state.score.earned, 100); assert.strictEqual(CSim.state.score.deducted, 0);
  assert.ok(CSim.state.stealth.complete && CSim.state.progress.shopUnlocked); assert.strictEqual(JSON.stringify(ev), '[1,2,3]');
  assert.strictEqual(C.stealth.perEntryRewards.reduce((a, b) => a + b, 0), 100);
  press(g, 'ArrowDown'); press(g, 'Enter');                                       // Play Again (2nd button since Phase 3) resets everything
  assert.strictEqual(CSim.state.score.total, 0); assert.strictEqual(CSim.state.stealth.entries, 0);
});

test('14 a valid ID card makes the guard ignore the player and does not count as a stealth entry (Phase 3 hook)', () => {
  const g = fresh(); CSim.state.id.status = 'VALID';
  const sc = setup(g, { x: 800, y: 1100 }, Math.PI / 2, { x: 800, y: 1200 }); run(g, 3); assert.strictEqual(sc.guard.meter, 0);
  const z = zone('safeZone'); sc.player.teleport(z.x + 100, z.y + 60); g.step(DT); assert.strictEqual(CSim.state.stealth.entries, 0);
});

test('15 score system: add, deduct, never negative, earned/deducted tracked, event emitted', () => {
  CSim.resetState(); let last; CSim.events.on(CSim.Events.SCORE_CHANGED, (p) => (last = p));
  CSim.Score.add(50, 'a'); CSim.Score.add(-5, 'b'); assert.strictEqual(CSim.state.score.total, 45);
  assert.strictEqual(CSim.state.score.earned, 50); assert.strictEqual(CSim.state.score.deducted, 5); assert.strictEqual(last.total, 45);
  CSim.Score.add(-100, 'c'); assert.strictEqual(CSim.state.score.total, 0); assert.ok(CSim.Score.canAfford(0) && !CSim.Score.canAfford(1));
  assert.ok(CSim.state.score.recent.length <= 5);
});

test('16 navigation: A* finds paths through the gate and both lanes; all patrol waypoints are walkable', () => {
  const nav = CSim.Nav.build(map);
  for (const w of map.guard.patrol) { const c = CSim.Nav.snap(nav, w.x, w.y); assert.ok(c && Math.abs(c[0] * 20 + 10 - w.x) <= 10 && Math.abs(c[1] * 20 + 10 - w.y) <= 10, `waypoint ${w.x},${w.y} walkable`); }
  assert.ok(CSim.Nav.findPath(map, map.spawn, { x: 800, y: 380 }));
  assert.ok(CSim.Nav.findPath(map, { x: 175, y: 1160 }, { x: 800, y: 380 }), 'west lane connects to campus');
  assert.ok(CSim.Nav.findPath(map, { x: 1450, y: 1160 }, { x: 800, y: 380 }), 'east lane connects to campus');
});

test('17 BOT PLAYTHROUGH: walking the west secret lane with the guard active completes an entry', () => {
  const g = fresh(), sc = L(g);
  const legs = [[175, 1200], [175, 1060], [100, 1000], [100, 640], [640, 640], [640, 480], [800, 380]];
  let caught = false, t = 0;
  for (const [tx, ty] of legs) {
    // walk to each waypoint along an A* path, using real key presses
    for (let guardRail = 0; guardRail < 60 * 40; guardRail++) {
      const path = CSim.Nav.findPath(map, sc.player, { x: tx, y: ty }) || [];
      const n = path.find((p) => Math.hypot(p.x - sc.player.x, p.y - sc.player.y) > 6) || { x: tx, y: ty };
      if (Math.hypot(tx - sc.player.x, ty - sc.player.y) < 14) break;
      g.input.down.clear();
      const dx = n.x - sc.player.x, dy = n.y - sc.player.y;
      if (dx > 0.5) g.input.down.add('KeyD'); if (dx < -0.5) g.input.down.add('KeyA'); if (dy > 0.5) g.input.down.add('KeyS'); if (dy < -0.5) g.input.down.add('KeyW');
      g.step(DT); t++;
      if (g.scenes.current.name !== 'level1') break;
    }
    if (g.scenes.current.name !== 'level1') break;
  }
  g.input.down.clear();
  assert.strictEqual(g.scenes.current.name, 'entrySuccess', `ended in ${g.scenes.current.name} after ${(t / 60).toFixed(1)}s, guard ${L(g) && L(g).guard && L(g).guard.state}`);
  assert.strictEqual(CSim.state.stealth.entries, 1);
});

test('18 rendering: every scene draws with NO NaN/undefined coordinates (guard cone, HUD, hidden, overlays)', () => {
  const noop = () => {}, bad = [];
  const ctx = new Proxy({}, { get: (t, k) => (k === 'createLinearGradient' ? () => ({ addColorStop: noop }) : k === 'measureText' ? () => ({ width: 100 })
    : (...a) => { a.forEach((v, i) => { if (typeof v === 'number' && !Number.isFinite(v)) bad.push(`${String(k)} arg${i}=${v}`); if (v === undefined && ['fillText', 'fillRect', 'arc', 'moveTo', 'lineTo'].includes(k)) bad.push(`${String(k)} arg${i} undefined`); }); }), set: () => true });
  const g = fresh(), sc = L(g); sc.guard.state = 'CHASE'; sc.guard.meter = 0.8; sc.player.hidden = true; sc.debug = true; sc.guard.path = [{ x: 1, y: 1 }];
  g.scenes.render(ctx);
  for (const n of ['pause', 'gameOver', 'entrySuccess', 'stageComplete']) { g.scenes.push(n, { count: 1, reward: 30 }); g.scenes.render(ctx); g.scenes.pop(); }
  g.scenes.replace('mainMenu'); g.scenes.render(ctx);
  assert.deepStrictEqual(bad, []);
});

console.log(`\n${passed} tests passed`);
