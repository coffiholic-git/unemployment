/* Phase 0 headless tests. Run: node tests/phase0.test.js  (no dependencies).
   Loads the same script files, in the same order, as index.html. */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);

const sandbox = { console }; vm.createContext(sandbox);
for (const s of scripts) vm.runInContext(fs.readFileSync(path.join(root, s), 'utf8'), sandbox, { filename: s });
const CSim = sandbox.CSim;

let passed = 0;
const test = (name, fn) => { try { fn(); passed++; console.log('PASS', name); } catch (e) { console.error('FAIL', name, '\n', e.message); process.exitCode = 1; } };

test('all scripts in index.html exist and load', () => { assert.ok(scripts.length >= 12); assert.ok(CSim.Game && CSim.SceneManager && CSim.EventBus); });

test('event bus: emit, once, unsubscribe, handler errors isolated', () => {
  const bus = new CSim.EventBus(); let a = 0, b = 0;
  const off = bus.on('x', () => a++); bus.once('x', () => b++);
  bus.on('x', () => { throw new Error('boom'); }); const origErr = console.error; console.error = () => {};
  bus.emit('x'); bus.emit('x'); off(); bus.emit('x'); console.error = origErr;
  assert.strictEqual(a, 2); assert.strictEqual(b, 1);
});

test('registry: validates required fields and rejects duplicates', () => {
  const r = new CSim.Registry('t', ['id', 'name']);
  r.register({ id: 1, name: 'a' });
  assert.throws(() => r.register({ id: 2 }), /missing "name"/);
  assert.throws(() => r.register({ id: 1, name: 'b' }), /duplicate/);
  assert.strictEqual(r.size, 1);
});

test('level 1 registered with stages A and B; mini-game registry empty (items arrive in Phase 3)', () => {
  assert.strictEqual(JSON.stringify(CSim.LevelRegistry.get(1).stages.map((s) => s.id)), '["A","B"]');
  assert.strictEqual(CSim.MiniGameRegistry.size, 0);
});

test('initial state matches brief: score 0, no ID, attendance exactly 75%', () => {
  const s = CSim.state, pct = (100 * s.attendance.attended) / (s.attendance.attended + s.attendance.missed);
  assert.strictEqual(s.score.total, 0); assert.strictEqual(s.id.status, 'NONE'); assert.strictEqual(pct, 75);
});

test('config matches brief values', () => {
  const C = CSim.Config;
  assert.strictEqual(C.stealth.entriesRequired, 3); assert.strictEqual(C.stealth.completionReward, 100);
  assert.strictEqual(C.shop.idCardPrice, 100); assert.strictEqual(C.classroom.baseReward + C.classroom.miniGameBonus, 65);
  assert.strictEqual(C.classroom.baseReward - C.classroom.miniGameFailPenalty, 45);
});

test('resetState restores defaults and keeps the same object reference', () => {
  const ref = CSim.state; ref.score.total = 999; ref.id.status = 'VALID';
  CSim.resetState();
  assert.strictEqual(CSim.state, ref); assert.strictEqual(ref.score.total, 0); assert.strictEqual(ref.id.status, 'NONE');
});

const makeGame = () => { const g = CSim.boot(null); g.scenes.replace('mainMenu'); return g; };
const press = (g, code) => { g.input.pressed.add(code); g.step(1 / 60); };

test('scene manager: replace/push/pop and SCENE_CHANGED event', () => {
  const g = makeGame(); let last;
  CSim.events.on(CSim.Events.SCENE_CHANGED, (p) => (last = p.stack));
  g.scenes.push('systemCheck'); assert.strictEqual(JSON.stringify(last), '["mainMenu","systemCheck"]');
  g.scenes.pop(); assert.strictEqual(JSON.stringify(last), '["mainMenu"]');
});

test('menu: keyboard navigation opens System Check; all checks PASS', () => {
  const g = makeGame();
  press(g, 'ArrowDown'); press(g, 'Enter');
  assert.strictEqual(g.scenes.current.name, 'systemCheck');
  assert.ok(g.scenes.current.rows.every(([, ok]) => ok), JSON.stringify(g.scenes.current.rows));
  press(g, 'Escape'); assert.strictEqual(g.scenes.current.name, 'mainMenu');
});

test('menu: Start Game resets state and enters Level 1; pause menu returns to main menu', () => {
  const g = makeGame(); CSim.state.score.total = 50;
  press(g, 'Enter');
  assert.strictEqual(g.scenes.current.name, 'level1'); assert.strictEqual(CSim.state.score.total, 0);
  press(g, 'Escape'); assert.strictEqual(g.scenes.current.name, 'pause');   // Phase 1: Esc pauses
  press(g, 'ArrowDown'); press(g, 'ArrowDown'); press(g, 'Enter'); assert.strictEqual(g.scenes.current.name, 'mainMenu');
});

test('menu: mouse click on a button activates it (logical coordinates)', () => {
  const g = makeGame(); const r = g.scenes.current.items[1].rect; g.input.mouse.x = r.x + r.w / 2; g.input.mouse.y = r.y + r.h / 2; g.input.mouse.clicked = true; g.step(1 / 60);
  assert.strictEqual(g.scenes.current.name, 'systemCheck');
});

test('render runs on a stub canvas context without errors for every scene', () => {
  const noop = () => {}, grad = { addColorStop: noop };
  const ctx = new Proxy({}, { get: (t, k) => (k === 'createLinearGradient' ? () => grad : noop), set: () => true });
  const g = makeGame(); g.scenes.render(ctx);
  g.scenes.push('systemCheck'); g.scenes.render(ctx); g.scenes.replace('level1'); g.scenes.render(ctx);
});

console.log(`\n${passed} tests passed`);
