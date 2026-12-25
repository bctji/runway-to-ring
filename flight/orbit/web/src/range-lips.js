// Where the Range's water falls: the horseshoe over which the lake goes into the gorge, and where a stream comes off the gorge's rim. Places on the map, the
// way it falls from each, and how far. No three.js here: the tests read it. MIT.

/** The lip of the horseshoe, from side to side: places on the map, m, with the way the water falls from each. */
export function horseshoe(way) {
  const k = way.findIndex((w, i) => i > 0 && w.z > 699 && way[i - 1].z < 690);
  if (k < 0) return null;
  const at = way[k], side = [at.hy, -at.hx], half = at.floor * 0.93, out = [];
  for (let u = -1; u <= 1.0001; u += 1 / 28) {
    const off = u * half, back = -(off * off) / 190 + 1;   // further down at the sides: range.cpp has the same curve
    const fall = [-at.hx * 190 + 2 * off * -side[0], -at.hy * 190 + 2 * off * -side[1]], n = Math.hypot(...fall);
    out.push({ x: at.x + side[0] * off + at.hx * back, y: at.y + side[1] * off + at.hy * back, z: 700, out: [fall[0] / n, fall[1] / n], drop: 700 - way[k - 1].z, along: off });
  }
  return { lip: out, foot: way[k - 1].z, at };
}

// Where a stream comes off the gorge's rim and falls clear: km along the Way, and to which side of it. Found by looking along the walls for the longest drops.
const THIN = [[15.7, -1, 9], [14.55, -1, 6], [20.95, 1, 7], [18.8, -1, 6], [13.65, 1, 5], [11.5, -1, 7]];   // and how wide, m
/** The thin falls: the lip's middle on the map, how high, the way it falls, and how far. */
export function thinFalls(land) {
  return THIN.map(([km, side, wide]) => {
    let best = { drop: 0 };
    for (const w of land.way) {
      if (Math.abs(w.along - km * 1000) > 60) continue;
      const out = [-side * w.hy, side * w.hx], h = [];
      for (let d = 40; d < 460; d += 4) h.push(land.ground(w.x - out[0] * d, w.y - out[1] * d));
      for (let i = 9; i + 5 < h.length; i++) {
        const low = Math.min(...h.slice(i - 9, i)), drop = h[i] - low;
        if ((h[i + 5] - h[i]) / 20 < 1.6 && drop > best.drop) best = { x: w.x - out[0] * (40 + 4 * i), y: w.y - out[1] * (40 + 4 * i), z: h[i], out, drop, wide };
      }
    }
    return best;
  }).filter((b) => b.drop > 120);
}
