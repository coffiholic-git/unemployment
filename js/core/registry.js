/* Generic registry. Items, mini-games and levels each get one, so new content is added by
   registering a definition - never by editing the systems that consume them. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});

  class Registry {
    constructor(kind, requiredFields = ['id']) {
      this.kind = kind; this.required = requiredFields; this.map = new Map();
    }
    register(def) {
      for (const f of this.required) {
        if (def[f] === undefined) throw new Error(`[${this.kind}] definition missing "${f}"`);
      }
      if (this.map.has(def.id)) throw new Error(`[${this.kind}] duplicate id "${def.id}"`);
      this.map.set(def.id, Object.freeze({ ...def }));
      return def;
    }
    get(id) { return this.map.get(id); }
    has(id) { return this.map.has(id); }
    list() { return [...this.map.values()]; }
    get size() { return this.map.size; }
  }

  CSim.Registry = Registry;
  // Item schema = Part 5 inventory fields; `effect` is the gameplay function (every item must have one).
  CSim.ItemRegistry = new Registry('item', ['id', 'name', 'description', 'price', 'unlock', 'effect']);
  // Mini-game: {id, name, create(context) -> object with start/update/render/abandon}. Added in Phase 5.
  CSim.MiniGameRegistry = new Registry('minigame', ['id', 'name', 'create']);
  CSim.LevelRegistry = new Registry('level', ['id', 'name', 'stages']);
  // Classroom challenge: {id, title, difficulty, room, start:{area,x,y,label}, timeLimit, closed:[portalIds]} (Phase 4)
  CSim.ChallengeRegistry = new Registry('challenge', ['id', 'room', 'start', 'timeLimit']);
})(globalThis);
