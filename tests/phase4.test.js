/* Phase 4A headless tests (Stage B: campus, blocks, floors, classroom navigation, countdown, challenges). Run: node tests/phase4.test.js */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
const sandbox = { console }; vm.createContext(sandbox);
for (const s of scripts) vm.runInContext(fs.readFileSync(path.join(root, s), 'utf8'), sandbox, { filename: s });
const CSim = sandbox.CSim, C = CSim.Config, E = CSim.Events, Campus = CSim.Campus, Nav = CSim.Nav, Inv = CSim.Inventory;

let passed = 0;
const test = (name, fn) => { try { fn(); passed++; console.log('PASS', name); } catch (e) { console.error('FAIL', name, '\n', e.stack); process.exitCode = 1; } };
const DT = 1 / 60, WALK = C.player.walkSpeed;
const top = (g) => g.scenes.current.name, stack = (g) => g.scenes.stack.map((s) => s.name).join('>');
const SB = (g) => g.scenes.stack.find((s) => s.name === 'stageB');
const press = (g, code) => { g.input.pressed.add(code); g.step(DT); };
const center = Campus.center;
/* A player who has bought the ID card and is about to play challenge `idx` (briefing not yet dismissed). */
function stageB(idx = 0, started = false) {
  CSim.events.clear(); const g = CSim.boot(null); CSim.resetState();
  CSim.state.progress.shopUnlocked = true; CSim.Score.add(100, 'test'); Inv.buy('idCard'); CSim.state.challenge.index = idx;
  g.scenes.replace('stageB'); g.step(DT);                                               // first update shows the briefing
  if (started) press(g, 'Enter');
  return g;
}
/* Step onto a portal the way a player does: arrive outside it, then walk in. */
function usePortal(g, sc, id) {
  const po = sc.area.portals.find((p) => p.id === id); assert.ok(po, 'portal ' + id);
  const out = sc.area.kind === 'quad' ? sc.area.spawns.gate : sc.area.spawns.front; sc.player.teleport(out.x, out.y); g.step(DT);
  const c = center(po); sc.player.teleport(c.x, c.y); g.step(DT);
}
/* Bot: follow A* waypoints with real key presses until `until()` or the area changes. */
function walkTo(g, sc, target, until) {
  const area = sc.area, path = (Nav.findPath(area, { x: sc.player.x, y: sc.player.y }, target) || []).concat([target]);
  for (const wp of path) for (let f = 0; f < 900; f++) {
    if (sc.area !== area || until()) return;
    const dx = wp.x - sc.player.x, dy = wp.y - sc.player.y; if (Math.hypot(dx, dy) < 5) break;
    for (const k of ['KeyA', 'KeyD', 'KeyW', 'KeyS']) g.input.down.delete(k);
    if (dx > 2) g.input.down.add('KeyD'); if (dx < -2) g.input.down.add('KeyA'); if (dy > 2) g.input.down.add('KeyS'); if (dy < -2) g.input.down.add('KeyW');
    g.step(DT);
  }
  for (const k of ['KeyA', 'KeyD', 'KeyW', 'KeyS']) g.input.down.delete(k);
}
function playChallenge(g) {
  const sc = SB(g), d = sc.def, r = Campus.route({ area: d.start.area, x: d.start.x, y: d.start.y }, d.room, new Set(d.closed));
  for (const step of r.steps) { if (sc.cs.phase !== 'running') break; walkTo(g, sc, step.to, () => sc.cs.phase !== 'running'); }
  for (const k of ['KeyA', 'KeyD', 'KeyW', 'KeyS']) g.input.down.delete(k);
  return sc;
}

test('1 campus: 4 identical blocks x 4 floors x 6 rooms + the quad; room ids read block-floor-room (D-204)', () => {
  assert.strictEqual(Campus.areaIds().length, 17); assert.strictEqual(Campus.roomIds().length, 96); assert.strictEqual(new Set(Campus.roomIds()).size, 96);
  for (const id of Campus.roomIds()) assert.match(id, /^[A-D]-[0-3]0[1-6]$/);
  assert.ok(Campus.room('D-204') && Campus.room('D-204').floor === 2 && Campus.room('D-204').block === 'D'); assert.strictEqual(Campus.describeRoom('D-204'), 'D Block, 2nd floor');
  for (const f of [0, 1, 2, 3]) { const geom = (L) => JSON.stringify(Campus.area(L + f).solids); assert.strictEqual(geom('A'), geom('D')); assert.strictEqual(geom('B'), geom('C')); assert.strictEqual(geom('A'), geom('B')); }
  assert.ok(Campus.area('D0').portals.every((p) => p.dir !== 'down') && Campus.area('D3').portals.every((p) => p.dir !== 'up'), 'no stairs down from the ground or up from the roof floor');
});

test('2 every portal is two-way, lands inside its destination off any portal/solid, and every room/portal/spawn is walkable-reachable', () => {
  for (const a of Campus.areas()) for (const p of a.portals) {
    const d = Campus.area(p.to); assert.ok(d, `${p.id} -> ${p.to}`);
    assert.ok(d.portals.some((q) => q.to === a.id), `${p.id} has a way back`);
    const body = { x: p.spawn.x, y: p.spawn.y, w: 18, h: 18 };
    assert.ok(!CSim.Collision.firstHit(body, d.solids), `${p.id} spawn is not inside a wall`);
    assert.ok(d.portals.every((q) => !(p.spawn.x >= q.x && p.spawn.x <= q.x + q.w && p.spawn.y >= q.y && p.spawn.y <= q.y + q.h)), `${p.id} spawn is outside every portal (no instant bounce)`);
    assert.ok(p.spawn.x >= d.bounds.x && p.spawn.x <= d.bounds.x + d.bounds.w && p.spawn.y >= d.bounds.y && p.spawn.y <= d.bounds.y + d.bounds.h);
  }
  for (const a of Campus.areas()) {
    const from = a.kind === 'quad' ? a.spawns.gate : a.spawns.front;
    for (const p of a.portals) { assert.ok(Nav.findPath(a, from, center(p)), `${a.id}:${p.id} reachable`); assert.ok(Nav.findPath(Campus.area(p.to), p.to.length === 1 || p.to === 'quad' ? Campus.area(p.to).spawns.gate : Campus.area(p.to).spawns.front, p.spawn), `${p.to} spawn reachable`); }
    for (const r of a.rooms) assert.ok(Nav.findPath(a, from, { x: r.doorX, y: 150 }), `${r.id} reachable through its door`);
  }
});

test('3 challenges: >=4, varied start/room/time/difficulty/layout, always feasible (optimal walk <= 60% of the limit), closed stairs really force a detour', () => {
  const defs = CSim.ChallengeRegistry.list(); assert.ok(defs.length >= 4);
  assert.strictEqual(new Set(defs.map((d) => d.id)).size, defs.length); assert.ok(new Set(defs.map((d) => d.difficulty)).size >= 3);
  assert.ok(new Set(defs.map((d) => d.timeLimit)).size >= 4); assert.ok(new Set(defs.map((d) => d.start.area + d.start.label)).size >= 3);
  for (const d of defs) {
    assert.ok(Campus.room(d.room), d.room + ' exists'); for (const id of d.closed) assert.ok(Campus.areas().some((a) => a.portals.some((p) => p.id === id)), 'closed portal exists: ' + id);
    const start = { area: d.start.area, x: d.start.x, y: d.start.y }, r = Campus.route(start, d.room, new Set(d.closed));
    assert.ok(r, d.id + ' has a route'); assert.ok(r.length / WALK <= d.timeLimit * 0.6, `${d.id}: ${(r.length / WALK).toFixed(1)}s walk vs ${d.timeLimit}s limit`);
    if (d.closed.length) assert.ok(r.length > Campus.route(start, d.room).length + 100, d.id + ': closures lengthen the route');
  }
});

test('4 Countdown: formats mm:ss, ticks, freezes (Stopwatch hook), expires once at zero', () => {
  const c = new CSim.Countdown(180); assert.strictEqual(c.label, '03:00'); c.update(0.5); assert.strictEqual(c.label, '03:00'); c.update(1); assert.strictEqual(c.label, '02:59');
  c.freeze(10); const r = c.remaining; c.update(9); assert.strictEqual(c.remaining, r); assert.ok(c.frozen); c.update(2); assert.ok(c.remaining < r && !c.frozen);
  c.update(999); assert.ok(c.expired); assert.strictEqual(c.label, '00:00'); assert.strictEqual(CSim.Countdown.format(65.2), '01:06');
});

test('5 ChallengeSystem: wrong room does nothing; assigned room on time = +reward, progress advances; timeout = no reward, no progress; events fire', () => {
  CSim.events.clear(); CSim.resetState(); const ev = []; [E.CHALLENGE_STARTED, E.ROOM_ENTERED, E.CHALLENGE_ENDED].forEach((n) => CSim.events.on(n, (p) => ev.push([n, p])));
  const def = CSim.ChallengeRegistry.get('c1'), cs = new CSim.ChallengeSystem(def);
  assert.ok(!cs.enterRoom(def.room), 'cannot finish before the briefing is dismissed'); cs.start(); assert.ok(CSim.state.challenge.active);
  cs.update(5); assert.ok(!cs.enterRoom('A-101')); assert.strictEqual(cs.phase, 'running');
  assert.ok(cs.enterRoom('D-103')); assert.strictEqual(cs.phase, 'success');
  assert.strictEqual(CSim.state.score.total, C.classroom.baseReward); assert.strictEqual(CSim.state.challenge.index, 1); assert.deepStrictEqual([...CSim.state.challenge.completed], ['c1']); assert.ok(!CSim.state.challenge.active);
  assert.deepStrictEqual(ev.map((e) => e[0]), [E.CHALLENGE_STARTED, E.ROOM_ENTERED, E.ROOM_ENTERED, E.CHALLENGE_ENDED]); assert.ok(ev[3][1].onTime);
  const again = new CSim.ChallengeSystem(def); again.start(); again.enterRoom('D-103'); assert.strictEqual(CSim.state.challenge.index, 1, 'replaying an old challenge does not skip ahead'); assert.deepStrictEqual([...CSim.state.challenge.completed], ['c1']);
  const c2 = new CSim.ChallengeSystem(CSim.ChallengeRegistry.get('c2')); c2.start(); const before = CSim.state.score.total; c2.update(c2.def.timeLimit + 1);
  assert.strictEqual(c2.phase, 'timeout'); assert.strictEqual(CSim.state.score.total, before); assert.strictEqual(CSim.state.challenge.index, 1); assert.strictEqual(CSim.state.challenge.failed, 1);
  assert.ok(!c2.enterRoom('A-204'), 'too late'); assert.ok(!ev[ev.length - 1][1].onTime);
});

test('6 Stage A -> B: valid ID + courtyard starts Stage B; briefing freezes the clock until Start; clock then runs', () => {
  CSim.events.clear(); const g = CSim.boot(null); CSim.resetState(); CSim.state.progress.shopUnlocked = true; CSim.Score.add(100, 't'); Inv.buy('idCard'); g.scenes.replace('level1');
  const sc = g.scenes.current, z = sc.map ? null : null; const zone = CSim.Maps.level1.zones.find((q) => q.id === 'safeZone'); sc.player.teleport(zone.x + 100, zone.y + 60); g.step(DT);
  assert.strictEqual(top(g), 'stageB'); g.step(DT); assert.strictEqual(stack(g), 'stageB>challengeBrief');
  const b = SB(g); assert.strictEqual(b.def.id, 'c1'); for (let i = 0; i < 120; i++) g.step(DT); assert.strictEqual(b.cs.countdown.remaining, b.def.timeLimit, 'clock frozen during the briefing');
  press(g, 'Enter'); assert.strictEqual(stack(g), 'stageB'); assert.ok(b.cs.running); for (let i = 0; i < 60; i++) g.step(DT); assert.ok(Math.abs(b.cs.countdown.remaining - (b.def.timeLimit - 1)) < 0.1);
});

test('7 portals: front door, stairs up/down, sky-bridge all work, never bounce back instantly, floor names shown', () => {
  const g = stageB(0, true), sc = SB(g);
  usePortal(g, sc, 'quad:D'); assert.strictEqual(sc.area.id, 'D0'); for (let i = 0; i < 40; i++) g.step(DT); assert.strictEqual(sc.area.id, 'D0', 'no instant bounce back outside');
  usePortal(g, sc, 'D0:stairW:up'); assert.strictEqual(sc.area.id, 'D1'); assert.match(sc.where(), /1st floor/);
  usePortal(g, sc, 'D1:stairE:up'); assert.strictEqual(sc.area.id, 'D2'); usePortal(g, sc, 'D2:stairW:up'); assert.strictEqual(sc.area.id, 'D3');
  usePortal(g, sc, 'D3:bridge'); assert.strictEqual(sc.area.id, 'C3'); for (let i = 0; i < 40; i++) g.step(DT); assert.strictEqual(sc.area.id, 'C3');
  usePortal(g, sc, 'C3:stairE:down'); assert.strictEqual(sc.area.id, 'C2'); usePortal(g, sc, 'C2:stairW:down'); usePortal(g, sc, 'C1:stairW:down'); assert.strictEqual(sc.area.id, 'C0');
  usePortal(g, sc, 'C0:exit'); assert.strictEqual(sc.area.id, 'quad'); assert.ok(sc.player.x > 900, 'came out of the east-side door of C block');
});

test('8 closed stairs are a solid barricade for this challenge only', () => {
  const g = stageB(2, true), sc = SB(g); assert.strictEqual(sc.def.id, 'c3');
  sc.setArea('A0', { x: 150, y: 311 }); for (let i = 0; i < 20; i++) g.step(DT);
  g.input.down.add('KeyA'); for (let i = 0; i < 120; i++) g.step(DT); g.input.down.delete('KeyA');
  assert.strictEqual(sc.area.id, 'A0', 'barricade stops you'); assert.ok(sc.player.x > 105, 'stopped at x=' + sc.player.x);
  const g2 = stageB(0, true), sc2 = SB(g2); sc2.setArea('A0', { x: 150, y: 311 }); g2.input.down.add('KeyA'); for (let i = 0; i < 120; i++) g2.step(DT); g2.input.down.delete('KeyA'); assert.strictEqual(sc2.area.id, 'A1', 'open in challenge 1: you climb');
});

test('9 wrong classroom: friendly warning, clock keeps running; right classroom: success overlay with reward', () => {
  const g = stageB(0, true), sc = SB(g); sc.setArea('D1', { x: 655, y: 380 }); g.step(DT);
  const wrong = Campus.room('D-102'); sc.player.teleport(wrong.cx, wrong.cy); g.step(DT); assert.ok(/not D-103/.test(sc.toast.text)); assert.ok(sc.cs.running); assert.strictEqual(top(g), 'stageB');
  const right = Campus.room('D-103'); sc.player.teleport(right.cx, right.cy); g.step(DT); assert.strictEqual(top(g), 'challengeResult');
  assert.strictEqual(g.scenes.current.s.title, 'ON TIME!'); assert.strictEqual(CSim.state.score.total, C.classroom.baseReward);
});

test('10 time runs out: TIME\'S UP, nothing awarded, Retry restarts the same challenge with a full clock', () => {
  const g = stageB(1, true), sc = SB(g); sc.cs.countdown.remaining = 0.01; g.step(DT); g.step(DT);
  assert.strictEqual(top(g), 'challengeResult'); assert.strictEqual(g.scenes.current.s.title, "TIME'S UP"); assert.strictEqual(CSim.state.score.total, 0);
  press(g, 'Enter'); g.step(DT); assert.strictEqual(stack(g), 'stageB>challengeBrief'); const n = SB(g); assert.notStrictEqual(n, sc); assert.strictEqual(n.def.id, 'c2'); assert.strictEqual(n.cs.countdown.remaining, n.def.timeLimit);
});

test('11 pause freezes the clock; Restart Challenge keeps score and progress; B explains the shop is closed; I opens the inventory', () => {
  const g = stageB(0, true), sc = SB(g); for (let i = 0; i < 60; i++) g.step(DT); const t = sc.cs.countdown.remaining;
  press(g, 'Escape'); assert.strictEqual(stack(g), 'stageB>pause'); assert.match(g.scenes.current.items.map((i) => i.label).join('|'), /Restart Challenge/); for (let i = 0; i < 120; i++) g.step(DT); assert.strictEqual(sc.cs.countdown.remaining, t);
  press(g, 'Escape'); assert.strictEqual(stack(g), 'stageB');
  press(g, 'KeyB'); assert.match(sc.toast.text, /shop is closed/i); assert.strictEqual(stack(g), 'stageB');
  press(g, 'KeyI'); assert.strictEqual(stack(g), 'stageB>inventory'); press(g, 'Escape'); assert.strictEqual(stack(g), 'stageB');
  press(g, 'Escape'); const sel = g.scenes.current.items.findIndex((i) => /Restart/.test(i.label)); for (let i = 0; i < sel; i++) press(g, 'ArrowDown'); press(g, 'Enter');
  assert.ok(SB(g) !== sc && SB(g).def.id === 'c1'); assert.ok(Inv.has('idCard')); assert.strictEqual(CSim.state.id.status, 'VALID');
});

test('12 BOT PLAYTHROUGH: all four challenges with real key presses, Next Challenge between them, then LEVEL 1 COMPLETE', () => {
  const g = stageB(0, true); const seen = [];
  for (let i = 0; i < 4; i++) {
    const sc = playChallenge(g); assert.strictEqual(sc.cs.phase, 'success', `challenge ${i + 1} (${sc.def.id}) finished in time at ${sc.area.id}: ${sc.cs.countdown.label} left`);
    seen.push(sc.def.id); assert.strictEqual(top(g), 'challengeResult');
    if (i < 3) { assert.strictEqual(g.scenes.current.s.title, 'ON TIME!'); press(g, 'Enter'); g.step(DT); assert.strictEqual(stack(g), 'stageB>challengeBrief'); press(g, 'Enter'); }
  }
  assert.deepStrictEqual(seen, ['c1', 'c2', 'c3', 'c4']); assert.strictEqual(g.scenes.current.s.title, 'LEVEL 1 COMPLETE!');
  assert.strictEqual(CSim.state.score.total, 4 * C.classroom.baseReward); assert.strictEqual(CSim.state.challenge.index, 4); assert.strictEqual(CSim.state.challenge.completed.length, 4);
});

test('13 rendering: every area (with and without barricades), HUD, briefing/result/level-complete overlays - no NaN/undefined', () => {
  const noop = () => {}, bad = [];
  const ctx = new Proxy({}, { get: (t, k) => (k === 'createLinearGradient' ? () => ({ addColorStop: noop }) : k === 'measureText' ? () => ({ width: 100 })
    : (...a) => { a.forEach((v, i) => { if (typeof v === 'number' && !Number.isFinite(v)) bad.push(`${String(k)} arg${i}=${v}`); if (v === undefined && ['fillText', 'fillRect', 'arc', 'moveTo', 'lineTo'].includes(k)) bad.push(`${String(k)} arg${i} undefined`); }); }), set: () => true });
  for (const idx of [0, 2]) {
    const g = stageB(idx, true), sc = SB(g);
    for (const a of Campus.areas()) { const s = a.kind === 'quad' ? a.spawns.gate : a.spawns.front; sc.setArea(a.id, s); g.scenes.render(ctx); sc.player.teleport(a.width - 60, Math.min(a.bounds.h - 30, 400)); sc.camera.snapTo(sc.player.x, sc.player.y); g.scenes.render(ctx); }
    sc.cs.countdown.remaining = 8; g.scenes.render(ctx); sc.cs.countdown.freeze(5); g.scenes.render(ctx);
  }
  const g = stageB(0); g.scenes.render(ctx);
  for (const r of [{ outcome: 'success', onTime: true, room: 'D-103', reward: 50, timeLeft: 31.2 }, { outcome: 'timeout', onTime: false, room: 'D-103', reward: 0, timeLeft: 0 }, { outcome: 'success', onTime: true, room: 'A-204', reward: 50, timeLeft: 5, levelComplete: true }]) { g.scenes.push('challengeResult', { scene: SB(g), result: r }); g.scenes.render(ctx); g.scenes.pop(); }
  assert.deepStrictEqual(bad, []);
});

console.log(`\n${passed} tests passed`);
