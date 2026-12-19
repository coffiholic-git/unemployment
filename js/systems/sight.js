/* Line of sight. Only tall things block it (walls, buildings, bus, hedges...); low things (planters, fences,
   trunks, desk) do not. Used by the guard for vision and to draw the vision cone clipped by obstacles. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  const BLOCKS = new Set(['wall', 'pillar', 'gateLeaf', 'building', 'bus', 'bikeShed', 'hedge']);

  /* Liang-Barsky: fraction t (0..1) along the segment where it first enters rect r, or null if it misses. */
  function segRectT(x1, y1, dx, dy, r) {
    let t0 = 0, t1 = 1;
    const p = [-dx, dx, -dy, dy], q = [x1 - r.x, r.x + r.w - x1, y1 - r.y, r.y + r.h - y1];
    for (let i = 0; i < 4; i++) {
      if (p[i] === 0) { if (q[i] < 0) return null; continue; }
      const t = q[i] / p[i];
      if (p[i] < 0) { if (t > t1) return null; if (t > t0) t0 = t; }
      else { if (t < t0) return null; if (t < t1) t1 = t; }
    }
    return t0;
  }
  const blockers = (map) => map._blockers || (map._blockers = map.solids.filter((s) => BLOCKS.has(s.kind)));

  const Sight = {
    BLOCKS,
    segRectT,
    /* Is there a clear line between a and b? */
    hasLineOfSight(map, a, b) {
      const dx = b.x - a.x, dy = b.y - a.y;
      for (const r of blockers(map)) if (segRectT(a.x, a.y, dx, dy, r) !== null) return false;
      return true;
    },
    /* Distance a ray from (x,y) at `angle` travels before hitting a blocker (max `range`). */
    castRay(map, x, y, angle, range) {
      const dx = Math.cos(angle) * range, dy = Math.sin(angle) * range;
      let best = 1;
      for (const r of blockers(map)) { const t = segRectT(x, y, dx, dy, r); if (t !== null && t < best) best = t; }
      return best * range;
    },
  };
  CSim.Sight = Sight;
})(globalThis);
