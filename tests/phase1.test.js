/* Phase 1 headless tests. Run: node tests/phase1.test.js */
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
const startLevel = () => { const g = CSim.boot(null); CSim.resetState(); g.scenes.replace('level1'); return g; };
const hold = (g, codes, frames) => { codes.forEach((c) => g.input.down.add(c)); for (let i = 0; i < frames; i++) g.step(DT); codes.forEach((c) => g.input.down.delete(c)); };
const at = (g, x, y) => { g.scenes.current.player.teleport(x, y); };

test('1 player spawns outside the gate, not inside any solid', () => {
  const g = startLevel(), p = g.scenes.current.player;
  assert.ok(map.spawn.y > map.gate.y + 20, 'spawn is south of the wall');
  assert.strictEqual(CSim.Collision.firstHit(p.body, map.solids), null);
});

test('2 walking moves at walkSpeed; running at runSpeed; diagonals not faster', () => {
  const g = startLevel(), p = g.scenes.current.player;
  at(g, 840, 1000); let y0 = p.y; hold(g, ['KeyW'], 60);
  assert.ok(Math.abs((y0 - p.y) - C.player.walkSpeed) < 3, `walk dist ${y0 - p.y}`);
  at(g, 840, 1000); y0 = p.y; hold(g, ['KeyW', 'ShiftLeft'], 60);
  assert.ok(Math.abs((y0 - p.y) - C.player.runSpeed) < 3, `run dist ${y0 - p.y}`);
  at(g, 780, 1100); const a = { x: p.x, y: p.y }; hold(g, ['KeyW', 'KeyD'], 60);
  assert.ok(Math.abs(Math.hypot(p.x - a.x, p.y - a.y) - C.player.walkSpeed) < 3, 'diagonal speed normalised');
});

test('3 arrow keys and WASD both work; facing updates', () => {
  const g = startLevel(), p = g.scenes.current.player;
  at(g, 800, 900); hold(g, ['ArrowLeft'], 10); assert.strictEqual(p.facing, 'left');
  hold(g, ['KeyD'], 10); assert.strictEqual(p.facing, 'right');
  hold(g, ['ArrowUp'], 5); assert.strictEqual(p.facing, 'up');
});

test('4 solid walls stop the player (no passing through compound wall)', () => {
  const g = startLevel(), p = g.scenes.current.player;
  at(g, 400, 1250); hold(g, ['KeyW', 'ShiftLeft'], 120);       // run north into the south wall, away from the gate
  assert.ok(p.y > map.gate.y + 20 + p.body.h / 2 - 1, `blocked below wall, y=${p.y}`);
  assert.strictEqual(p.moving, false);
});

test('5 no tunnelling: a huge single move cannot cross a 6px fence', () => {
  const body = { x: 1100, y: 770, w: 18, h: 18 };            // just north of basketball fence (y 790-796)
  CSim.Collision.moveAndCollide(body, 0, 400, map.solids, map.bounds);
  assert.ok(body.y + 9 <= 790 + 0.001, `stopped at the fence, y=${body.y}`);
});

test('6 sliding: pushing diagonally into a wall still moves along it', () => {
  const g = startLevel(), p = g.scenes.current.player;
  at(g, 400, 1200); const x0 = p.x; hold(g, ['KeyW', 'KeyD'], 60);
  assert.ok(p.x > x0 + 50, 'slid east along the wall');
});

test('7 world bounds hold the player inside the map', () => {
  const g = startLevel(), p = g.scenes.current.player;
  at(g, 800, 1250); hold(g, ['KeyS', 'ShiftLeft'], 120); assert.ok(p.y <= map.height - 9 + 0.01);
  hold(g, ['KeyA', 'ShiftLeft'], 400); assert.ok(p.x >= 9 - 0.01);
});

test('8 the main gate is walkable: spawn -> through gate -> inside campus', () => {
  const g = startLevel(), p = g.scenes.current.player;
  hold(g, ['KeyW'], 120); assert.ok(p.y < map.gate.y, `inside after walking north, y=${p.y}`);
});

/* ---- reachability: BFS on a 10px grid with the real body size ---- */
function reachable(from, to, extraBlocks = []) {
  const cell = 10, cols = map.width / cell, rows = map.height / cell, solids = map.solids.concat(extraBlocks), bs = C.player.bodySize;
  const free = (cx, cy) => {
    const b = { x: cx * cell + 5, y: cy * cell + 5, w: bs, h: bs };
    return b.x - 9 >= 0 && b.y - 9 >= 0 && b.x + 9 <= map.width && b.y + 9 <= map.height && !CSim.Collision.firstHit(b, solids);
  };
  const seen = new Uint8Array(cols * rows), q = [[Math.floor(from.x / cell), Math.floor(from.y / cell)]];
  if (!free(q[0][0], q[0][1])) return false; seen[q[0][1] * cols + q[0][0]] = 1;
  const goal = (cx, cy) => cx * cell + 5 >= to.x && cx * cell + 5 < to.x + to.w && cy * cell + 5 >= to.y && cy * cell + 5 < to.y + to.h;
  while (q.length) {
    const [x, y] = q.shift(); if (goal(x, y)) return true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || seen[ny * cols + nx] || !free(nx, ny)) continue;
      seen[ny * cols + nx] = 1; q.push([nx, ny]);
    }
  }
  return false;
}
const zone = (id) => map.zones.find((z) => z.id === id);
const block = (z) => [{ x: z.x - 5, y: z.y - 5, w: z.w + 10, h: 1000 }].map((r) => ({ x: r.x, y: z.y + 20, w: r.w, h: 100 }));
// wall plug across a gap: a solid exactly filling the opening
const plugGate = { x: map.gate.x, y: map.gate.y, w: map.gate.w, h: 20 };
const plugWest = { x: 150, y: 1150, w: 50, h: 20 }, plugEast = { x: 1420, y: 1150, w: 60, h: 20 };

test('9 safe zone reachable from spawn (all routes open)', () => assert.ok(reachable(map.spawn, zone('safeZone'))));
test('10 alternative route: safe zone reachable when ONLY the main gate is plugged', () => assert.ok(reachable(map.spawn, zone('safeZone'), [plugGate])));
test('11 west lane works alone (gate + east plugged)', () => assert.ok(reachable(map.spawn, zone('safeZone'), [plugGate, plugEast])));
test('12 east lane works alone (gate + west plugged)', () => assert.ok(reachable(map.spawn, zone('safeZone'), [plugGate, plugWest])));
test('13 sealed: with all three gaps plugged the campus is unreachable (walls are really solid)', () => assert.ok(!reachable(map.spawn, zone('safeZone'), [plugGate, plugWest, plugEast])));
test('14 key places reachable: blockA door, main block entrance, basketball court, aircraft, tennis', () => {
  for (const id of ['blockADoor', 'mainBlockEntrance', 'basketball', 'aircraft', 'tennis']) assert.ok(reachable(map.spawn, zone(id)), id);
});

test('15 camera follows the player and never leaves the world', () => {
  const g = startLevel(), L = g.scenes.current;
  at(g, 30, 30); hold(g, [], 90); assert.ok(L.camera.x >= 0 && L.camera.y >= 0);
  at(g, 1590, 1290); hold(g, [], 120);
  assert.ok(L.camera.x <= map.width - 960 + 0.5 && L.camera.y <= map.height - 540 + 0.5);
});

test('16 entering a zone emits ZONE_ENTERED (entry scoring itself is tested in phase2.test.js)', () => {
  const g = startLevel(), seen = [];
  const off = CSim.events.on(CSim.Events.ZONE_ENTERED, (p) => seen.push(p.id));
  const z = zone('safeZone'); at(g, z.x + z.w / 2, z.y + 40); g.step(DT); off();
  assert.ok(seen.includes('safeZone'));
});

test('17 pause freezes the world; Resume continues; Restart resets the player and state', () => {
  const g = startLevel(), L = g.scenes.current;
  g.input.pressed.add('Escape'); g.step(DT); assert.strictEqual(g.scenes.current.name, 'pause');
  const y0 = L.player.y; hold(g, ['KeyW'], 30); assert.strictEqual(L.player.y, y0, 'no movement while paused');
  g.input.pressed.add('Escape'); g.step(DT); assert.strictEqual(g.scenes.current, L);
  hold(g, ['KeyW'], 30); assert.ok(L.player.y < y0, 'moves after resume');
  CSim.state.score.total = 42;
  g.input.pressed.add('Escape'); g.step(DT); g.input.pressed.add('ArrowDown'); g.step(DT); g.input.pressed.add('Enter'); g.step(DT);
  assert.strictEqual(g.scenes.current.name, 'level1'); assert.notStrictEqual(g.scenes.current, L);
  assert.strictEqual(CSim.state.score.total, 0); assert.strictEqual(g.scenes.current.player.y, map.spawn.y);
});

test('18 main loop: Game._tick advances the fixed-step simulation', () => {
  const g = CSim.boot(null); g.scenes.replace('level1'); CSim.resetState(); g.running = true;
  const p = g.scenes.current.player; g.input.down.add('KeyW'); g._last = 0; g._acc = 0;
  global.requestAnimationFrame = () => {}; sandbox.requestAnimationFrame = () => {};
  const ctx = new Proxy({}, { get: (t, k) => (k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
  g.ctx = ctx; const y0 = p.y; g._tick(1000 / 2);          // 0.5s but clamped to 0.25s => 15 steps
  assert.ok(Math.abs((y0 - p.y) - C.player.walkSpeed * 0.25) < 3, `moved ${y0 - p.y}`);
});

test('19 level 1 renders (normal + debug) on a stub canvas without errors', () => {
  const noop = () => {}, ctx = new Proxy({}, { get: (t, k) => (k === 'createLinearGradient' ? () => ({ addColorStop: noop }) : noop), set: () => true });
  const g = startLevel(); g.scenes.render(ctx); g.scenes.current.debug = true; g.scenes.render(ctx);
  g.scenes.push('pause'); g.scenes.render(ctx);
});

test('20 map integrity: every solid has a known drawing kind and positive size; zones inside the world', () => {
  const known = new Set(['wall', 'pillar', 'gateLeaf', 'desk', 'planter', 'hedge', 'bikeShed', 'bus', 'fence', 'hoop', 'plane', 'trunk', 'building']);
  for (const s of map.solids) { assert.ok(known.has(s.kind), s.kind); assert.ok(s.w > 0 && s.h > 0); }
  for (const z of map.zones) assert.ok(z.x >= 0 && z.y >= 0 && z.x + z.w <= map.width && z.y + z.h <= map.height, z.id);
  assert.ok(map.solids.filter((s) => s.hide).length >= 8, 'hiding objects tagged for Phase 2');
});

console.log(`\n${passed} tests passed`);
