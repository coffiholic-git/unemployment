/* Collision: axis-aligned boxes. The mover is a square body {x, y, w, h} where x,y is its CENTRE.
   Movement is resolved one axis at a time so the player slides along walls instead of sticking,
   and long moves are split into small sub-steps so nothing can tunnel through a thin wall/fence. */
(function (g) {
  const CSim = (g.CSim = g.CSim || {});
  const MAX_SUBSTEP = 6;   // px; smaller than the thinnest wall (fence = 6 px)

  const overlaps = (b, r) =>
    b.x - b.w / 2 < r.x + r.w && b.x + b.w / 2 > r.x && b.y - b.h / 2 < r.y + r.h && b.y + b.h / 2 > r.y;

  function firstHit(body, solids) {
    for (let i = 0; i < solids.length; i++) if (overlaps(body, solids[i])) return solids[i];
    return null;
  }

  /* Move on one axis by `amount`, stopping flush against whatever solid is hit. */
  function moveAxis(body, axis, amount, solids) {
    const size = axis === 'x' ? body.w : body.h;
    body[axis] += amount;
    const hit = firstHit(body, solids);
    if (hit) {
      const lo = hit[axis], hi = hit[axis] + (axis === 'x' ? hit.w : hit.h);
      body[axis] = amount > 0 ? lo - size / 2 : hi + size / 2;
      return true;
    }
    return false;
  }

  function clampToBounds(body, bounds) {
    body.x = Math.max(bounds.x + body.w / 2, Math.min(bounds.x + bounds.w - body.w / 2, body.x));
    body.y = Math.max(bounds.y + body.h / 2, Math.min(bounds.y + bounds.h - body.h / 2, body.y));
  }

  /* Public: move `body` by (dx, dy) against `solids`, inside `bounds`. Returns {hitX, hitY}. */
  function moveAndCollide(body, dx, dy, solids, bounds) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / MAX_SUBSTEP));
    const sx = dx / steps, sy = dy / steps;
    let hitX = false, hitY = false;
    for (let i = 0; i < steps; i++) {
      if (sx && moveAxis(body, 'x', sx, solids)) hitX = true;
      if (sy && moveAxis(body, 'y', sy, solids)) hitY = true;
      if (bounds) clampToBounds(body, bounds);
    }
    return { hitX, hitY };
  }

  CSim.Collision = { overlaps, firstHit, moveAndCollide };
})(globalThis);
