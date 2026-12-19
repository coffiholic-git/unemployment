/* Phase 3 headless tests (inventory, shop, College ID Card, Stage B unlock). Run: node tests/phase3.test.js */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
const sandbox = { console }; vm.createContext(sandbox);
for (const s of scripts) vm.runInContext(fs.readFileSync(path.join(root, s), 'utf8'), sandbox, { filename: s });
const CSim = sandbox.CSim, C = CSim.Config, map = CSim.Maps.level1, Inv = CSim.Inventory, E = CSim.Events;

let passed = 0;
const test = (name, fn) => { try { fn(); passed++; console.log('PASS', name); } catch (e) { console.error('FAIL', name, '\n', e.stack); process.exitCode = 1; } };
const DT = 1 / 60;
const fresh = () => { CSim.events.clear(); const g = CSim.boot(null); CSim.resetState(); g.scenes.replace('level1'); return g; };
const L = (g) => g.scenes.stack.find((s) => s.name === 'level1');
const top = (g) => g.scenes.current.name;
const stack = (g) => g.scenes.stack.map((s) => s.name).join('>');
const run = (g, seconds, codes = []) => { codes.forEach((c) => g.input.down.add(c)); for (let i = 0; i < seconds * 60; i++) g.step(DT); codes.forEach((c) => g.input.down.delete(c)); };
const press = (g, code) => { g.input.pressed.add(code); g.step(DT); };
const zone = (id) => map.zones.find((z) => z.id === id);
const click = (g, x, y) => { g.input.mouse.x = x; g.input.mouse.y = y; g.input.mouse.clicked = true; g.step(DT); };
/* Earn the 100 points exactly like a player: three safe-zone entries, each followed by Continue. */
function earn100(g) {
  for (let n = 1; n <= 3; n++) {
    const sc = L(g); sc.guard.grace = 99; const z = zone('safeZone'); sc.player.teleport(z.x + 100, z.y + 60); g.step(DT);
    if (n < 3) press(g, 'Enter');
  }
  assert.strictEqual(top(g), 'stageComplete');
}

test('1 item registry: ID card (100 pts, implemented) + 5 later items, all with the Part 5 fields', () => {
  const items = CSim.ItemRegistry.list(); assert.strictEqual(items.length, 6);
  const id = CSim.ItemRegistry.get('idCard'); assert.strictEqual(id.price, 100); assert.strictEqual(id.price, C.shop.idCardPrice); assert.ok(id.implemented);
  for (const it of items) for (const f of ['name', 'description', 'price', 'maxQuantity', 'unlock', 'effect', 'usage']) assert.ok(it[f] !== undefined, `${it.id}.${f}`);
  assert.deepStrictEqual(['map', 'stopwatch', 'speedBooster', 'hintToken', 'attendanceProtection'].filter((i) => CSim.ItemRegistry.get(i).implemented), [], 'later items are not live yet');
});

test('2 shop is LOCKED before 100 points: cannot buy, nothing changes, B key explains', () => {
  const g = fresh(); assert.strictEqual(Inv.status('idCard').status, 'LOCKED'); assert.match(Inv.status('idCard').reason, /100 points/);
  const r = Inv.buy('idCard'); assert.ok(!r.ok); assert.strictEqual(CSim.state.score.total, 0); assert.strictEqual(CSim.state.id.status, 'NONE');
  press(g, 'KeyB'); assert.strictEqual(top(g), 'level1'); assert.ok(L(g).toast && /locked/i.test(L(g).toast.text));
});

test('3 three entries -> 100 pts -> Stage Complete offers Open Shop; shop shows ID card AVAILABLE, later items LOCKED (Stage B)', () => {
  const g = fresh(); earn100(g);
  assert.strictEqual(CSim.state.score.total, 100); assert.ok(CSim.state.progress.shopUnlocked); assert.ok(!CSim.state.progress.stageBUnlocked);
  press(g, 'Enter'); assert.strictEqual(top(g), 'shop');                         // first button = Open Shop
  assert.strictEqual(Inv.status('idCard').status, 'AVAILABLE'); assert.ok(Inv.canBuy('idCard').ok);
  for (const id of ['map', 'stopwatch', 'speedBooster', 'hintToken', 'attendanceProtection']) { const s = Inv.status(id); assert.strictEqual(s.status, 'LOCKED'); assert.match(s.reason, /Stage B/); assert.ok(!Inv.canBuy(id).ok); }
});

test('4 buying the ID card: -100 pts, item in inventory, ID VALID, Stage B unlocked, events fired, score bookkeeping', () => {
  const g = fresh(); earn100(g); const ev = [];
  [E.ITEM_PURCHASED, E.ID_STATUS_CHANGED, E.SCORE_CHANGED].forEach((n) => CSim.events.on(n, (p) => ev.push([n, p])));
  const r = Inv.buy('idCard'); assert.ok(r.ok);
  const s = CSim.state;
  assert.strictEqual(s.score.total, 0); assert.strictEqual(s.score.earned, 100); assert.strictEqual(s.score.deducted, 100);
  assert.strictEqual(Inv.quantity('idCard'), 1); assert.ok(s.inventory.idCard.purchased);
  assert.strictEqual(s.id.status, 'VALID'); assert.ok(s.progress.stageBUnlocked); assert.strictEqual(s.progress.stage, 'B');
  assert.deepStrictEqual(ev.map((e) => e[0]), [E.SCORE_CHANGED, E.ID_STATUS_CHANGED, E.ITEM_PURCHASED]);
  assert.strictEqual(ev[0][1].delta, -100); assert.strictEqual(ev[2][1].itemId, 'idCard');
  assert.strictEqual(Inv.status('idCard').status, 'OWNED');
});

test('5 cannot buy twice, cannot buy without enough points (score untouched on failure)', () => {
  const g = fresh(); CSim.state.progress.shopUnlocked = true; CSim.Score.add(99, 'test');
  let r = Inv.buy('idCard'); assert.ok(!r.ok); assert.match(r.reason, /1 more point/); assert.strictEqual(CSim.state.score.total, 99); assert.strictEqual(Inv.quantity('idCard'), 0);
  CSim.Score.add(1, 'test'); assert.ok(Inv.buy('idCard').ok);
  CSim.Score.add(500, 'test'); r = Inv.buy('idCard'); assert.ok(!r.ok); assert.strictEqual(Inv.quantity('idCard'), 1); assert.strictEqual(CSim.state.score.total, 500, 'no charge for a second card');
});

test('6 later items unlock in the list after Stage B but still cannot be bought (COMING_SOON), no points lost', () => {
  const g = fresh(); CSim.state.progress.shopUnlocked = true; CSim.Score.add(300, 'test'); Inv.buy('idCard');
  const before = CSim.state.score.total;
  for (const id of ['map', 'stopwatch', 'speedBooster', 'hintToken', 'attendanceProtection']) {
    assert.strictEqual(Inv.status(id).status, 'COMING_SOON'); const r = Inv.buy(id); assert.ok(!r.ok); assert.match(r.reason, /Coming in Phase/);
  }
  assert.strictEqual(CSim.state.score.total, before); assert.strictEqual(Inv.owned().length, 1);
});

test('7 shop UI by keyboard: Stage Complete -> Open Shop -> Enter buys -> Esc returns to a fresh level outside the gate', () => {
  const g = fresh(); earn100(g); press(g, 'Enter'); assert.strictEqual(top(g), 'shop');
  press(g, 'Enter'); assert.strictEqual(CSim.state.id.status, 'VALID'); assert.ok(g.scenes.current.msg && /Purchased/.test(g.scenes.current.msg.text));
  press(g, 'Enter'); assert.ok(/Already/.test(g.scenes.current.msg.text), 'second Enter explains it is owned'); assert.strictEqual(CSim.state.score.total, 0);
  press(g, 'Escape'); assert.strictEqual(stack(g), 'level1'); assert.strictEqual(L(g).player.y, map.spawn.y, 'restarted outside the gate');
});

test('8 shop UI by mouse: Buy button and Inventory tab work', () => {
  const g = fresh(); earn100(g); press(g, 'Enter'); const s = g.scenes.current;
  click(g, s.buy.x + 20, s.buy.y + 10); assert.strictEqual(CSim.state.id.status, 'VALID');
  click(g, s.tabs[1].rect.x + 10, s.tabs[1].rect.y + 10); assert.strictEqual(top(g), 'inventory');
});

test('9 B opens the shop, I the inventory, Tab switches, Esc closes back to the frozen level', () => {
  const g = fresh(); CSim.state.progress.shopUnlocked = true;
  press(g, 'KeyB'); assert.strictEqual(stack(g), 'level1>shop');
  press(g, 'Tab'); assert.strictEqual(stack(g), 'level1>inventory'); press(g, 'Tab'); assert.strictEqual(stack(g), 'level1>shop');
  press(g, 'Escape'); assert.strictEqual(stack(g), 'level1');
  press(g, 'KeyI'); assert.strictEqual(stack(g), 'level1>inventory'); press(g, 'KeyI'); assert.strictEqual(stack(g), 'level1');
  const sc = L(g), y = sc.player.y; press(g, 'KeyB'); run(g, 1, ['KeyW']); assert.strictEqual(sc.player.y, y, 'world frozen while the shop is open'); press(g, 'Escape');
});

test('10 cannot shop while the guard is chasing', () => {
  const g = fresh(); CSim.state.progress.shopUnlocked = true; L(g).guard.state = 'CHASE'; L(g).guard.grace = 99;
  press(g, 'KeyB'); assert.strictEqual(top(g), 'level1'); assert.ok(/guard/i.test(L(g).toast.text));
});

test('11 with the bought ID: guard waves you through the gate, no new stealth entry, objective + toasts + HUD update', () => {
  const g = fresh(); CSim.state.progress.shopUnlocked = true; CSim.Score.add(100, 't'); Inv.buy('idCard');
  const sc = L(g); sc.guard.body.x = 800; sc.guard.body.y = 1100; sc.guard.facing = Math.PI / 2; sc.guard.grace = 0; sc.guard.wait = 99;
  sc.player.teleport(800, 1200); run(g, 3); assert.strictEqual(sc.guard.meter, 0); assert.ok(!sc.guard.caught); assert.match(sc.objective(), /Stage B unlocked/);
  const gt = zone('gate'); sc.player.teleport(gt.x + 100, gt.y + 40); g.step(DT); assert.ok(/ID checked/.test(sc.toast.text));
  const z = zone('safeZone'); const pts = CSim.state.score.total, ent = CSim.state.stealth.entries; sc.player.teleport(z.x + 100, z.y + 60); g.step(DT);
  assert.strictEqual(CSim.state.stealth.entries, ent); assert.strictEqual(CSim.state.score.total, pts); assert.strictEqual(top(g), 'stageB', 'valid ID + courtyard = Stage B starts (Phase 4)');
});

test('12 without ID after stage complete the guard still catches you, objective points to the shop, progress kept', () => {
  const g = fresh(); CSim.state.progress.shopUnlocked = true; CSim.state.stealth.entries = 3; CSim.state.stealth.complete = true; CSim.Score.add(100, 't');
  const sc = L(g); assert.match(sc.objective(), /Press B to open the shop/);
  sc.guard.body.x = 800; sc.guard.body.y = 1100; sc.guard.facing = Math.PI / 2; sc.guard.grace = 0; sc.guard.wait = 99; sc.player.teleport(800, 1130);
  run(g, 3); assert.strictEqual(top(g), 'gameOver'); assert.strictEqual(CSim.state.score.total, 100); assert.strictEqual(CSim.state.stealth.entries, 3);
});

test('13 remove() API for Phase 7: confiscation empties the slot, status CONFISCATED, score/progress kept, replacement purchasable', () => {
  const g = fresh(); CSim.state.progress.shopUnlocked = true; CSim.Score.add(100, 't'); Inv.buy('idCard'); CSim.Score.add(100, 't');
  const ev = []; CSim.events.on(E.ID_STATUS_CHANGED, (p) => ev.push(p.status));
  assert.ok(Inv.remove('idCard', 'confiscated')); assert.strictEqual(CSim.state.id.status, 'CONFISCATED'); assert.ok(!Inv.has('idCard')); assert.deepStrictEqual(ev, ['CONFISCATED']);
  assert.strictEqual(CSim.state.score.total, 100); assert.ok(CSim.state.progress.stageBUnlocked);
  assert.ok(Inv.buy('idCard').ok); assert.strictEqual(CSim.state.id.status, 'VALID'); assert.ok(!Inv.remove('map'));
});

test('14 extensibility: a new item + effect handler works with zero changes to the inventory system', () => {
  const g = fresh(); let used = 0;
  CSim.ItemRegistry.register({ id: 'testPen', name: 'Test Pen', description: 'd', price: 10, unlock: { shop: true }, effect: { kind: 'penTest' }, maxQuantity: 2, implemented: true, passive: false, icon: 'TP', color: '#000', usage: 'x' });
  Inv.registerEffect('penTest', { onUse() { used++; } });
  CSim.state.progress.shopUnlocked = true; CSim.Score.add(20, 't'); assert.ok(Inv.buy('testPen').ok); assert.ok(Inv.buy('testPen').ok); assert.ok(!Inv.buy('testPen').ok, 'max 2');
  assert.ok(Inv.use('testPen').ok); assert.strictEqual(used, 1); assert.strictEqual(Inv.quantity('testPen'), 1); assert.ok(!Inv.use('idCard').ok);
});

test('15 BOT PLAYTHROUGH: earn 100, buy the ID with real key presses, then walk in through the main gate with the guard on duty', () => {
  const g = fresh(); earn100(g);
  press(g, 'Enter'); press(g, 'Enter'); press(g, 'Escape');                            // Open Shop -> Buy -> walk to gate
  assert.strictEqual(CSim.state.id.status, 'VALID'); assert.strictEqual(stack(g), 'level1');
  const sc = L(g); let sawSafe = false; sc.guard.grace = 0;
  CSim.events.on(E.ZONE_ENTERED, (z) => { if (z.tag === 'safe') sawSafe = true; });
  run(g, 14, ['KeyW']);                                                                // straight up through the gate and campus road
  assert.ok(sawSafe, `reached the courtyard safe zone at (${Math.round(sc.player.x)},${Math.round(sc.player.y)})`);
  assert.ok(stack(g).startsWith('stageB'), 'handed over to Stage B, never caught: ' + stack(g)); assert.strictEqual(CSim.state.stealth.entries, 3, 'no extra stealth entry counted');
});

test('16 rendering: shop (all rows selected), inventory (empty and full), HUD with ID, no NaN/undefined', () => {
  const noop = () => {}, bad = [];
  const ctx = new Proxy({}, { get: (t, k) => (k === 'createLinearGradient' ? () => ({ addColorStop: noop }) : k === 'measureText' ? () => ({ width: 100 })
    : (...a) => { a.forEach((v, i) => { if (typeof v === 'number' && !Number.isFinite(v)) bad.push(`${String(k)} arg${i}=${v}`); if (v === undefined && ['fillText', 'fillRect', 'arc', 'moveTo', 'lineTo'].includes(k)) bad.push(`${String(k)} arg${i} undefined`); }); }), set: () => true });
  const g = fresh(); g.scenes.push('inventory', { from: 'level' }); g.scenes.render(ctx); g.scenes.pop();         // empty inventory
  CSim.state.progress.shopUnlocked = true; CSim.Score.add(100, 't');
  g.scenes.push('shop', { from: 'level' }); for (let i = 0; i < 6; i++) { g.scenes.render(ctx); press(g, 'ArrowDown'); } g.scenes.pop();
  Inv.buy('idCard'); g.scenes.push('shop', { from: 'level' }); g.scenes.render(ctx); g.scenes.pop();
  g.scenes.push('inventory', { from: 'level' }); g.scenes.render(ctx); press(g, 'Enter'); g.scenes.render(ctx); g.scenes.pop(); g.scenes.render(ctx);
  g.scenes.push('stageComplete', {}); g.scenes.render(ctx); g.scenes.pop();
  assert.deepStrictEqual(bad, []);
});

console.log(`\n${passed} tests passed`);
