/* Navigation for NPCs: a 20 px grid of cells where an 18 px body fits, plus A* (8 directions, no corner cutting).
   Built once per map and cached on the map object. Reused by tests to prove routes exist. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  const CELL = 20;

  function build(map) {
    if (map._nav) return map._nav;
    const cols = Math.ceil(map.width / CELL), rows = Math.ceil(map.height / CELL), free = new Uint8Array(cols * rows);
    const bs = CSim.Config.guard.bodySize;
    for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
      const b = { x: cx * CELL + CELL / 2, y: cy * CELL + CELL / 2, w: bs, h: bs };
      const inside = b.x - bs / 2 >= 0 && b.y - bs / 2 >= 0 && b.x + bs / 2 <= map.width && b.y + bs / 2 <= map.height;
      free[cy * cols + cx] = inside && !CSim.Collision.firstHit(b, map.solids) ? 1 : 0;
    }
    return (map._nav = { cols, rows, free });
  }
  const cellOf = (v) => Math.floor(v / CELL);

  /* Nearest free cell to a world point (searches outwards a few rings). */
  function snap(nav, x, y) {
    const cx = cellOf(x), cy = cellOf(y);
    for (let r = 0; r <= 6; r++) {
      let best = null, bd = 1e9;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= nav.cols || ny >= nav.rows || !nav.free[ny * nav.cols + nx]) continue;
        const d = Math.hypot(nx * CELL + 10 - x, ny * CELL + 10 - y); if (d < bd) { bd = d; best = [nx, ny]; }
      }
      if (best) return best;
    }
    return null;
  }

  /* Returns an array of {x,y} waypoints from -> to, or null when unreachable. */
  function findPath(map, from, to) {
    const nav = build(map), s = snap(nav, from.x, from.y), e = snap(nav, to.x, to.y);
    if (!s || !e) return null;
    const { cols, rows, free } = nav, idx = (x, y) => y * cols + x;
    const gScore = new Float32Array(cols * rows).fill(Infinity), came = new Int32Array(cols * rows).fill(-1), closed = new Uint8Array(cols * rows);
    const open = [[0, s[0], s[1]]]; gScore[idx(s[0], s[1])] = 0;
    const h = (x, y) => Math.hypot(x - e[0], y - e[1]);
    while (open.length) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
      const [, x, y] = open.splice(bi, 1)[0], id = idx(x, y);
      if (closed[id]) continue; closed[id] = 1;
      if (x === e[0] && y === e[1]) {
        const path = []; let c = id;
        while (c !== -1) { path.push({ x: (c % cols) * CELL + 10, y: Math.floor(c / cols) * CELL + 10 }); c = came[c]; }
        path.reverse(); path.shift();                       // drop the start cell: the mover is already there
        return path;
      }
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || !free[idx(nx, ny)]) continue;
        if (dx && dy && (!free[idx(x + dx, y)] || !free[idx(x, y + dy)])) continue;      // no cutting corners
        const ng = gScore[id] + (dx && dy ? 1.414 : 1), nid = idx(nx, ny);
        if (ng < gScore[nid]) { gScore[nid] = ng; came[nid] = id; open.push([ng + h(nx, ny), nx, ny]); }
      }
    }
    return null;
  }

  CSim.Nav = { CELL, build, snap, findPath };
})(globalThis);
