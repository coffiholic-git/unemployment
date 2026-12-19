/* Stage B world (Parts 3 + 6): the campus quad and four IDENTICAL academic blocks (A-D), each with ground + 3 floors.
   Everything is an "area": the quad (outdoors) or one floor of one block. Areas are linked by portals
   (front doors, stairs, sky-bridges). Data only, plus a route planner used by tests and, later, by the Map and Hint items.

   Modelled on the reference photos: open-air balcony corridors facing a courtyard, stairs at both ends of each block,
   wide front steps, sky-bridges joining blocks that face each other on the 3rd floor, canteen beside the ground.
   PLACEHOLDERS (to be confirmed): which letter sits where, room positions inside a floor, and room numbering.
   Room ids follow  <block letter><floor><two digit number>:  D-204 = block D, floor 2, room 04 (ground floor = floor 0). */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});

  const FLOOR_NAMES = ['Ground floor', '1st floor', '2nd floor', '3rd floor'];
  const FLOORS = 4, ROOMS = 6;
  // interior floor geometry (px). Rooms sit north of the balcony corridor; the corridor's south edge is the railing.
  const IW = 1310, IH = 560, WALK_H = 440, ROOM_TOP = 50, ROOM_BOT = 270, X0 = 110, STEP = 180, RW = 170, MID = 655;
  // quad geometry. Blocks on the W side have their door on the east face, and vice versa.
  const QW = 1500, QH = 1300, BW = 400, BH = 300;
  const BLOCKS = { D: { x: 100, y: 640, side: 'W' }, C: { x: 1000, y: 640, side: 'E' }, B: { x: 100, y: 260, side: 'W' }, A: { x: 1000, y: 260, side: 'E' } };
  const BRIDGES = [['D', 'C'], ['B', 'A']];             // blocks that face each other are joined on floor 3

  const roomId = (L, f, n) => `${L}-${f}${String(n).padStart(2, '0')}`;
  const areas = new Map(), rooms = new Map();

  function buildInterior(L, f) {
    const id = L + f, solids = [], zones = [], portals = [], decor = [], roomList = [];
    const S = (kind, x, y, w, h) => solids.push({ kind, x, y, w, h });
    // shell: north wall, outer walls, stair cores at both ends, courtyard void below the balcony
    S('wall', 0, 30, IW, 20); S('wall', 0, 30, 20, WALK_H - 30); S('wall', IW - 20, 30, 20, WALK_H - 30);
    S('stairCore', 20, 50, 90, 220); S('stairCore', IW - 110, 50, 90, 220); S('void', 0, WALK_H, IW, IH - WALK_H);
    // classrooms: walls between rooms, a front wall with a 64 px door gap, furniture
    for (let j = 0; j <= ROOMS; j++) S('wall', X0 + STEP * j, ROOM_TOP, 10, ROOM_BOT - ROOM_TOP);
    for (let n = 0; n < ROOMS; n++) {
      const x0 = X0 + 10 + STEP * n, cx = x0 + RW / 2, rid = roomId(L, f, n + 1);
      S('wall', x0, ROOM_BOT - 8, cx - 32 - x0, 8); S('wall', cx + 32, ROOM_BOT - 8, x0 + RW - (cx + 32), 8);
      const room = { id: rid, name: rid, tag: 'room', x: x0, y: ROOM_TOP + 8, w: RW, h: ROOM_BOT - ROOM_TOP - 16, doorX: cx, doorY: ROOM_BOT + 14, floor: f, block: L };
      zones.push(room); roomList.push(room); rooms.set(rid, { ...room, area: id, cx, cy: ROOM_TOP + 110 });
      decor.push({ kind: 'board', x: x0 + 30, y: ROOM_TOP + 8, w: 110, h: 7 }, { kind: 'teacherDesk', x: cx - 22, y: ROOM_TOP + 26, w: 44, h: 16 });
      for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) decor.push({ kind: 'desk', x: x0 + 20 + c * 52, y: 120 + r * 56, w: 38, h: 22 });
    }
    // railing along the corridor edge (gap where the ground-floor exit / 3rd-floor sky-bridge is)
    const gap = f === 0 || f === 3;
    if (gap) { S('railing', 20, WALK_H - 10, 570, 10); S('railing', 720, WALK_H - 10, IW - 20 - 720, 10); } else S('railing', 20, WALK_H - 10, IW - 40, 10);
    // stairs at both ends (walk into the zone to climb / descend)
    const stair = (end, dir, x, y, to) => portals.push({ id: `${id}:stair${end}:${dir}`, kind: 'stairs', dir, x, y, w: 70, h: 58, to, spawn: { x: end === 'W' ? 150 : IW - 150, y: 350 }, label: dir === 'up' ? 'UP' : 'DOWN' });
    for (const [end, x] of [['W', 30], ['E', IW - 100]]) {
      if (f < FLOORS - 1) stair(end, 'up', x, 282, L + (f + 1));
      if (f > 0) stair(end, 'down', x, 360, L + (f - 1));
    }
    if (f === 0) {                                      // front exit onto the courtyard
      const b = BLOCKS[L], cy = b.y + BH / 2;
      portals.push({ id: `${id}:exit`, kind: 'exit', x: 590, y: 404, w: 130, h: 36, to: 'quad', spawn: { x: b.side === 'W' ? 578 : 922, y: cy }, label: 'EXIT TO COURTYARD' });
    }
    if (f === 3) {                                      // sky-bridge to the facing block
      const pair = BRIDGES.find((p) => p.includes(L)), other = pair.find((x) => x !== L);
      portals.push({ id: `${id}:bridge`, kind: 'bridge', x: 590, y: 404, w: 130, h: 36, to: other + '3', spawn: { x: MID, y: 372 }, label: `SKY-BRIDGE TO ${other} BLOCK`, other });
    }
    return { id, kind: 'interior', letter: L, floor: f, name: `${L} Block - ${FLOOR_NAMES[f]}`, width: IW, height: IH, bounds: { x: 0, y: 0, w: IW, h: WALK_H },
      solids, zones, portals, decor, rooms: roomList, spawns: { front: { x: MID, y: 380 }, stairW: { x: 150, y: 350 }, stairE: { x: IW - 150, y: 350 } } };
  }

  function buildQuad() {
    const solids = [], zones = [], portals = [], decor = [];
    const S = (kind, x, y, w, h, extra) => solids.push(Object.assign({ kind, x, y, w, h }, extra));
    for (const [L, b] of Object.entries(BLOCKS)) {
      S('block', b.x, b.y, BW, BH, { letter: L, side: b.side });
      const cy = b.y + BH / 2, zx = b.side === 'W' ? 500 : 955;
      portals.push({ id: `quad:${L}`, kind: 'door', letter: L, x: zx, y: cy - 45, w: 45, h: 90, to: L + '0', spawn: { x: MID, y: 380 }, label: `${L} BLOCK` });
    }
    S('canteen', 100, 1000, 340, 240);
    for (const [x, y] of [[530, 560], [970, 560], [530, 960], [970, 960], [530, 250], [970, 250], [530, 1150], [970, 1150]]) S('trunk', x - 7, y - 7, 14, 14, { cx: x, cy: y });
    const Z = (id, name, x, y, w, h) => zones.push({ id, name, x, y, w, h, tag: 'area' });
    Z('canteen', 'Canteen', 440, 1080, 80, 90); Z('gate', 'Main Gate (inside)', 600, 1210, 300, 90); Z('ground', 'Ground', 520, 30, 460, 200);
    decor.push({ kind: 'bridge', x: 500, y: 768, w: 500, h: 44, label: 'D - C SKY-BRIDGE' }, { kind: 'bridge', x: 500, y: 388, w: 500, h: 44, label: 'B - A SKY-BRIDGE' });
    return { id: 'quad', kind: 'quad', name: 'Main Courtyard', width: QW, height: QH, bounds: { x: 0, y: 0, w: QW, h: QH }, solids, zones, portals, decor, rooms: [],
      spawns: { gate: { x: 750, y: 1250 }, canteen: { x: 548, y: 1125 } } };
  }

  const quad = buildQuad(); areas.set('quad', quad);
  for (const L of Object.keys(BLOCKS)) for (let f = 0; f < FLOORS; f++) areas.set(L + f, buildInterior(L, f));
  // ground-floor exits need the quad door positions; doors in the quad were created above from the same BLOCKS table

  const pathLength = (path, from) => { let len = 0, p = from; for (const q of path) { len += Math.hypot(q.x - p.x, q.y - p.y); p = q; } return len; };
  const center = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

  /* Shortest walking route from a position to a classroom, over all areas. `closed` = Set of portal ids to avoid.
     Returns { length, steps:[{area, from, to, portal|null}] } or null. Dijkstra over (area, entry point) states. */
  function route(start, targetRoomId, closed) {
    const target = rooms.get(targetRoomId); if (!target) return null;
    closed = closed || new Set();
    const cache = new Map();
    const dist = (area, a, b) => {
      const key = `${area.id}|${a.x},${a.y}|${b.x},${b.y}`;
      if (!cache.has(key)) { const p = CSim.Nav.findPath(area, a, b); cache.set(key, p ? { len: pathLength(p, a) } : null); }
      return cache.get(key);
    };
    const best = new Map(), open = [{ cost: 0, area: start.area, pos: { x: start.x, y: start.y }, steps: [] }];
    while (open.length) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (open[i].cost < open[bi].cost) bi = i;
      const cur = open.splice(bi, 1)[0], key = `${cur.area}|${cur.pos.x},${cur.pos.y}`;
      if (best.has(key)) continue; best.set(key, cur.cost);
      const area = areas.get(cur.area);
      if (cur.area === target.area) {
        const d = dist(area, cur.pos, { x: target.cx, y: target.cy });
        if (d) { const done = cur.cost + d.len; if (!route.bestDone || done < route.bestDone.cost) route.bestDone = { cost: done, steps: [...cur.steps, { area: cur.area, from: cur.pos, to: { x: target.cx, y: target.cy }, portal: null }] }; }
      }
      for (const po of area.portals) {
        if (closed.has(po.id)) continue;
        const c = center(po), d = dist(area, cur.pos, c); if (!d) continue;
        open.push({ cost: cur.cost + d.len, area: po.to, pos: po.spawn, steps: [...cur.steps, { area: cur.area, from: cur.pos, to: c, portal: po.id }] });
      }
    }
    const out = route.bestDone; route.bestDone = null;
    return out ? { length: out.cost, steps: out.steps } : null;
  }

  CSim.Campus = {
    FLOOR_NAMES, FLOORS, ROOMS, BLOCKS, BRIDGES, MID,
    area: (id) => areas.get(id), areaIds: () => [...areas.keys()], areas: () => [...areas.values()],
    room: (id) => rooms.get(id) || null, roomIds: () => [...rooms.keys()],
    route, center,
    /* Human-readable place for a room id: "D Block, 1st floor". */
    describeRoom(id) { const r = rooms.get(id); return r ? `${r.block} Block, ${FLOOR_NAMES[r.floor]}` : id; },
  };
})(globalThis);
