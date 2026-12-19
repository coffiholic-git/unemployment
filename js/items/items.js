/* Item definitions (Part 5). Content is data: add an item by registering it here, never by editing the inventory/shop systems.
   Schema: id, name, icon, color, description, price, maxQuantity, unlock{...}, implemented, passive, effect{kind,...}, usage.
   `unlock` keys are evaluated by CSim.Inventory (shop = shop opened, stageB = Stage B unlocked).
   `effect.kind` selects a handler registered with CSim.Inventory.registerEffect(kind, {onAcquire,onRemove,onUse}).
   Items with implemented:false are shown LOCKED in the shop and cannot be bought until their phase ships their handler. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  const S = CSim.Config.shop, R = CSim.ItemRegistry;

  R.register({
    id: 'idCard', name: 'College ID Card', icon: 'ID', color: '#3fb56b',
    description: 'Your official student ID. The security guard lets you through the gate, teachers recognise you as an enrolled student, and you never have to sneak in again while the card is valid.',
    price: S.idCardPrice, maxQuantity: 1, unlock: { shop: true }, implemented: true, passive: true,
    effect: { kind: 'idCard' }, usage: 'Passive - works automatically at the gate.',
  });

  // ---- Later items: architecture only. Each gets its handler (and implemented:true) in the phase named in `phase`. ----
  R.register({ id: 'map', name: 'College Map', icon: 'MP', color: '#4a90d9', price: S.prices.map, maxQuantity: 1,
    description: 'Shows buildings, floors, corridors and classrooms.', unlock: { stageB: true },
    implemented: false, phase: '4B', passive: true, effect: { kind: 'revealMap' }, usage: 'Open it any time during a classroom challenge.' });
  R.register({ id: 'stopwatch', name: 'Stopwatch', icon: 'SW', color: '#f2a33e', price: S.prices.stopwatch, maxQuantity: 3,
    description: 'Temporarily freezes the classroom countdown.', unlock: { stageB: true },
    implemented: false, phase: '4B', passive: false, effect: { kind: 'freezeTimer', seconds: 10 }, usage: 'Use during a challenge.' });
  R.register({ id: 'speedBooster', name: 'Speed Booster', icon: 'SB', color: '#e0443e', price: S.prices.speedBooster, maxQuantity: 3,
    description: 'Temporarily increases your movement speed.', unlock: { stageB: true },
    implemented: false, phase: '4B', passive: false, effect: { kind: 'speedBoost', multiplier: 1.4, seconds: 10 }, usage: 'Use during a challenge.' });
  R.register({ id: 'hintToken', name: 'Hint Token', icon: 'HT', color: '#9b6bd6', price: S.prices.hintToken, maxQuantity: 5,
    description: 'Reveals the direction towards your assigned classroom.', unlock: { stageB: true },
    implemented: false, phase: '4B', passive: false, effect: { kind: 'hintDirection' }, usage: 'Use during a challenge.' });
  R.register({ id: 'attendanceProtection', name: 'Attendance Protection', icon: 'AP', color: '#2fa9a0', price: S.prices.attendanceProtection, maxQuantity: 1,
    description: 'Protects your attendance from one missed lecture (limits defined with the attendance system).', unlock: { stageB: true },
    implemented: false, phase: 6, passive: false, effect: { kind: 'protectAttendance', lectures: 1 }, usage: 'Consumed automatically on a missed lecture.' });
})(globalThis);
