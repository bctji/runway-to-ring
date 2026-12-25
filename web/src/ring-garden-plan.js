// The gardens behind the open Ring's houses, as plain numbers: for each house as much ground as there is free on the side away
// from its street, up to its neighbour's half. ring-gardens.js draws them, the tests read them. No three.js here. MIT.

import { Column, KIND, LAND, along, groundUnder, land, landPlan, wrapS } from './ring-land.js';
import { turnedAbout } from './ring-fronts.js';

export const DEEP_M = 16, LEAST_M = 4.5;   // m: how far a garden goes back from its house at the most, and the least worth a hedge
const STEP = 1.5;

let made = null;
// Each: { house: its house's place in land().houses, s, c: the middle of the plot, a: its turn (the house's), l: along the house,
// d: back from it, back: 1 or -1, the side of the house it is on, own: a number of its own, 0 to 1 }.
export function gardens() {
  if (made) return made;
  const L = land(), at = L.at, n = at.houses.length, plots = Array.from({ length: n }, () => []), out = [], col = new Column();
  const cellOf = (s) => Math.min(n - 1, Math.floor(wrapS(s) / 64));
  L.houses.forEach((h, i) => {
    const back = turnedAbout(h) ? 1 : -1, k = Math.cos(h.a), e = Math.sin(h.a), reach = Math.hypot(h.l / 2 + 5, h.w / 2 + 2 * DEEP_M);
    const place = (u, v) => [h.s + k * u - e * back * v, h.c + e * u + k * back * v];                    // u m along the house, v m back from its middle
    // What is near enough to be in the way, found once and put in the house's own metres (u along it, v back from it): boxes, as
    // their middles, their turn and their halves, with a metre about the other houses and two about the halls; and ways
    const boxes = [], ways = [], box = (o, x, y, house) => {
      const ds = along(o.s, h.s), dc = o.c - h.c, t = (o.a || 0) - h.a;
      boxes.push({ u: ds * k + dc * e, v: back * (dc * k - ds * e), cos: Math.cos(t), sin: back * Math.sin(t), x, y, house });
    };
    for (const list of [at.houses, at.civic, plots]) for (let j = -1; j <= 1; j++) for (const o of list[(cellOf(h.s) + j + n) % n]) {
      if (o === h) continue;
      const x = list === plots ? o.l / 2 + 0.2 : list === at.civic ? (o.r || Math.max(o.l || 1, o.w || 1) / 2) + 2 : o.l / 2 + 1, y = list === plots ? o.d / 2 + 0.2 : list === at.civic ? x : o.w / 2 + 1;
      if (Math.abs(along(o.s, h.s)) < reach + x + y && Math.abs(o.c - h.c) < reach + x + y) box(o, x, y, list === at.houses);
    }
    for (let j = -1; j <= 1; j++) for (const q of at.segs[(cellOf(h.s) + j + n) % n]) {
      const m = reach + q.p.half + 1, s0 = along(q.s0, h.s), s1 = s0 + along(q.s1, q.s0), c0 = q.c0 - h.c, c1 = q.c1 - h.c;
      if (Math.min(s0, s1) > m || Math.max(s0, s1) < -m || Math.min(c0, c1) > m || Math.max(c0, c1) < -m) continue;
      const u = s0 * k + c0 * e, v = back * (c0 * k - s0 * e), du = s1 * k + c1 * e - u, dv = back * (c1 * k - s1 * e) - v;
      ways.push({ u, v, du, dv, l2: du * du + dv * dv || 1, r2: (q.p.half + 1) ** 2 });
    }
    // whether nothing stands at (u, v), nor a house as far again beyond it, whose own garden meets this one half way
    const free = (u, v) => {
      if (Math.abs(h.c + e * u + k * back * v) > LAND - 5) return false;
      for (const o of boxes) {
        const x = u - o.u, y = v - o.v;
        if (Math.abs(x * o.cos + y * o.sin) < o.x && Math.abs(y * o.cos - x * o.sin) < o.y) return false;
        if (o.house) { const z = 2 * v - h.w / 2 - o.v; if (Math.abs(x * o.cos + z * o.sin) < o.x - 0.5 && Math.abs(z * o.cos - x * o.sin) < o.y - 0.5) return false; }
      }
      for (const q of ways) {
        const x = u - q.u, y = v - q.v, t = Math.min(1, Math.max(0, (x * q.du + y * q.dv) / q.l2)), a = x - t * q.du, b = y - t * q.dv;
        if (a * a + b * b < q.r2) return false;
      }
      return true;
    };
    // whether the ground there is anybody's to dig: dry, and not a field, a wood or a pitch
    const soil = (u, v) => {
      const [s, c] = place(u, v), water = col.set(wrapS(s)).water(c);
      if (water > -3) return false;
      if (col.inTheatre(c) || col.inRound(c)) return true;
      const g = col.ground(c, water);
      return g === KIND.meadow || g === KIND.town || g === KIND.park || g === KIND.heath;
    };
    const half0 = h.l / 2 - 0.1, row = (v) => [-1, -0.5, 0, 0.5, 1].every((x) => free(x * half0, v));
    let deep = 0;
    for (let v = STEP; v <= DEEP_M && row(h.w / 2 + v); v += STEP) deep = v;
    while (deep >= LEAST_M && !(soil(-half0, h.w / 2 + deep) && soil(half0, h.w / 2 + deep) && soil(0, h.w / 2 + deep / 2))) deep -= 2 * STEP;
    if (deep < LEAST_M) return;
    // out past the house's ends as well, where nobody else is
    let half = half0;
    for (let m = STEP; m <= 4.5; m += STEP) { let ok = true; for (let v = 0; v <= deep && ok; v += STEP) ok = free(half0 + m, h.w / 2 + v) && free(-half0 - m, h.w / 2 + v); if (!ok) break; half = half0 + m; }
    const [s, c] = place(0, h.w / 2 + deep / 2), p = { house: i, s: wrapS(s), c, a: h.a, l: 2 * half, d: deep, back, own: (h.seed * 61.7) % 1 };
    plots[cellOf(p.s)].push(p);
    out.push(p);
  });
  made = out;
  return out;
}
// The plan as one thread hands it to another (hands.js, ringLand): the land's, with what is kept with each house once it has been
// asked (the ground under it, which way it is turned), and the gardens. Half a second that whoever is handed it does not spend.
export function wholePlan() {
  for (const h of land().houses) { groundUnder(h); turnedAbout(h); }
  return { plan: landPlan(), gardens: gardens() };
}
export function adoptGardens(plots) { if (!made && plots) made = plots; }

// Whether (s, c) is in somebody's garden, or within m metres of one: for whoever would put something there (ring-wood.js).
let byCell = null;
export function gardenAt(s, c, m = 0) {
  if (!byCell) {
    const n = Math.ceil((2 * Math.PI * 5000) / 64);
    byCell = Array.from({ length: n }, () => []);
    for (const p of gardens()) byCell[Math.min(n - 1, Math.floor(p.s / 64))].push(p);
  }
  const n = byCell.length, i = Math.min(n - 1, Math.floor(wrapS(s) / 64));
  for (let j = -1; j <= 1; j++) for (const p of byCell[(i + j + n) % n]) {
    const ds = along(s, p.s), dc = c - p.c, k = Math.cos(p.a), e = Math.sin(p.a);
    if (Math.abs(ds * k + dc * e) < p.l / 2 + m && Math.abs(dc * k - ds * e) < p.d / 2 + m) return true;
  }
  return false;
}
