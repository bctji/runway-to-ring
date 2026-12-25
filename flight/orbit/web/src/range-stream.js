// The Range's rivers as a current (core/range_way.h, bedAt): for every place near one, how far down the river it is, how far across, and how the
// river bends there. The ground's shader draws running water by it: streaks that go with the stream, shallows on the inside of a bend, deep water
// on the outside. The beds are the core's own, worked out again here from the Way it tells and from the plan's numbers; a test holds every place
// of them to the core's water (web/test/range.test.mjs). No three.js. MIT.

import { RANGE } from './range-land.js';

export const STREAM = { side: 2048, round: 256, wide: 96, bend: 300 };   // texels to a side; m down the river to once round the phase; m across to the byte's end; and the bend, 1/m, times this
// range_plan.h's: the river's way out of the mountains, and where on the Way the rivers begin and end
export const OUTLET = [[8900, -5300, 880], [9500, -8300, 1000], [11900, -11700, 1200], [15400, -15900, 1500], [20000, -20200, 2200], [25800, -24600, 3200]];
export const WATERS = { snout: 33300, spring: 40700, meet: 56300 };

const rise = (from, to, x) => { const t = x <= from ? 0 : x >= to ? 1 : (x - from) / (to - from); return t * t * (3 - 2 * t); };
function bedNoise(x, seed) {   // -1 to 1, smooth: the core's, bit for bit as far as a double goes
  const at = (k) => { let h = (seed ^ Math.imul(k | 0, 0x8da6b343)) >>> 0; h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x27d4eb2d) >>> 0; h = (h ^ (h >>> 16)) >>> 0; return (h >>> 8) * (2 / 16777216) - 1; };
  const f = Math.floor(x), t = x - f, e = t * t * (3 - 2 * t), a = at(f), b = at(f + 1);
  return a + (b - a) * e;
}
/** How far to the right of its line a river's middle is, m, and half its width (none: 0). on: 0 the Way, 1 the way out. */
export function bedAt(s, floor, on) {
  const room = floor * 0.72 - 45, wander = room > 0 ? room * 0.80 * (0.72 * bedNoise(s / 720, 5 + on) + 0.28 * bedNoise(s / 290, 7 + on)) : 0;
  const aside = on ? wander * rise(0, 900, s) : wander * rise(300, 1300, s) * (1 - rise(WATERS.meet - 1500, WATERS.meet - 400, s)) + 640 * rise(WATERS.meet - 1300, WATERS.meet + 300, s);
  let half = 0;
  if (on) half = 27 + 9 * rise(0, 12000, s);
  else if (s >= 0 && s < WATERS.snout) half = 27 - 13 * rise(5000, 12500, s) - 5 * rise(29500, 31500, s) - 5 * rise(WATERS.snout - 2300, WATERS.snout, s);
  else if (s > WATERS.spring && s < WATERS.meet + 700) half = 3.5 + 9 * rise(WATERS.spring, 52000, s);
  if (half > 0) half *= 1 + 0.22 * bedNoise(s / 310, 9 + on);
  return { aside, half };
}
// The way out as the core draws it: a cubic B-spline toward the plan's places, a place every 25 m (range_way.h, rangeLine, not closed).
function outlet() {
  const out = [], n = OUTLET.length, at = (i) => OUTLET[Math.min(n - 1, Math.max(0, i))], FINE = 512;
  let s = 0, owed = 0, lx = 0, ly = 0;
  for (let i = 0; i < n - 1; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    for (let k = 0; k < FINE; k++) {
      const t = k / FINE, t2 = t * t, t3 = t2 * t;
      const run = (j) => (a[j] + 4 * b[j] + c[j] + 3 * (c[j] - a[j]) * t + 3 * (a[j] - 2 * b[j] + c[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3) / 6;
      const way = (j) => ((c[j] - a[j]) + 2 * (a[j] - 2 * b[j] + c[j]) * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t2) / 2;
      const x = run(0), y = run(1), gone = i + k > 0 ? Math.hypot(x - lx, y - ly) : 0;
      s += gone; owed -= gone; lx = x; ly = y;
      if (owed > 0 && !(i === 0 && k === 0)) continue;
      owed += 25;
      const hx = way(0), hy = way(1), h = Math.hypot(hx, hy), e = t2 * (3 - 2 * t);
      out.push({ x, y, floor: b[2] + (c[2] - b[2]) * e, along: s, hx: hx / h, hy: hy / h });
    }
  }
  return out;
}

/** The rivers' middles, each a list of places [x, y, half its width] in the order the water runs. way: the Way as the core tells it (range-land.js). */
export function riversOf(way) {
  const bed = (line, on, keep) => line.filter((w) => keep(w.along)).map((w) => { const b = bedAt(w.along, w.floor, on); return [w.x + w.hy * b.aside, w.y - w.hx * b.aside, b.half]; }).filter((p) => p[2] > 0);
  return [
    bed(way, 0, (s) => s < WATERS.snout).reverse(),                              // from the glacier's foot by the lake and the gorge to the broad valley: against the Way
    bed(way, 0, (s) => s > WATERS.spring && s < WATERS.meet + 700),              // from under the pass down the long valley
    bed(outlet(), 1, () => true).filter((p) => Math.hypot(p[0], p[1]) < RANGE.out - 1000),   // and out to the plain
  ];
}

/** The map of the current, four bytes a place: the phase of the way down the river as a cosine and a sine (both 128 where no river is near), m to the
 *  right of its middle as one looks down it, and how it bends (over 128: to the left). */
export function streamOf(way) {
  const n = STREAM.side, cell = (2 * RANGE.half) / n, map = new Uint8Array(n * n * 4).fill(128), off = new Float32Array(n * n).fill(1e9), REACH = STREAM.wide + 2 * cell;
  for (const line of riversOf(way)) {
    const m = line.length, run = new Float64Array(m), bend = new Float64Array(m);
    for (let i = 1; i < m; i++) run[i] = run[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    for (let i = 0; i < m; i++) {   // the bend over fifty metres either side, so that the net's corners do not show in it
      const a = line[Math.max(0, i - 2)], b = line[i], c = line[Math.min(m - 1, i + 2)], ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1], lu = Math.hypot(ux, uy) || 1, lv = Math.hypot(vx, vy) || 1;
      bend[i] = (2 * (ux * vy - uy * vx)) / (lu * lv * (lu + lv));
    }
    for (let i = 0; i + 1 < m; i++) {
      const [ax, ay] = line[i], [bx, by] = line[i + 1], dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy || 1, len = Math.sqrt(len2);
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - REACH + RANGE.half) / cell)), i1 = Math.min(n - 1, Math.ceil((Math.max(ax, bx) + REACH + RANGE.half) / cell));
      const j0 = Math.max(0, Math.floor((Math.min(ay, by) - REACH + RANGE.half) / cell)), j1 = Math.min(n - 1, Math.ceil((Math.max(ay, by) + REACH + RANGE.half) / cell));
      for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) {
        const px = (k + 0.5) * cell - RANGE.half - ax, py = (j + 0.5) * cell - RANGE.half - ay, t = Math.min(1, Math.max(0, (px * dx + py * dy) / len2)), ox = px - t * dx, oy = py - t * dy, d = Math.hypot(ox, oy);
        if (d >= off[j * n + k] || d > REACH) continue;
        off[j * n + k] = d;
        const down = ((run[i] + t * len) / STREAM.round) * 2 * Math.PI, right = (ox * dy - oy * dx) / len, at = (j * n + k) * 4, byte = (v) => Math.round(128 + 127 * Math.min(1, Math.max(-1, v)));
        map[at] = byte(0.98 * Math.cos(down));
        map[at + 1] = byte(0.98 * Math.sin(down));
        map[at + 2] = byte(right / STREAM.wide);
        map[at + 3] = byte((bend[i] + (bend[i + 1] - bend[i]) * t) * STREAM.bend);
      }
    }
  }
  return map;
}
