// boom-math.js — the sound barrier on the page, the sums: where the shock waves stand in the air round the craft, what
// condenses in the flow over it, how the moment shakes an eye, and the words for it. No three.js and no browser here, so the
// tests can read all of it. The core (core/boom.cpp) says what reaches the ground; this is the few kilometres that can be
// seen, where the air is as good as uniform.
//
// The shock waves are drawn as what they are: the envelope of the sound the craft has sent out. What left it at a moment
// when it was faster than sound went out square to its Mach cone, along rays at acos(1/M) from its way, and stands now on a
// ring; all those rings together are the front. So a craft that speeds up through Mach 1 makes a flat disc about itself that
// grows outward and folds back into a cone, closed behind by the wave of the first moment, and nobody has to draw that: it
// comes out. One that slows below Mach 1 lets go of its front, which runs on ahead without it. MIT.

import * as Craft from './craft-shape.js';
import { RE, add, cross, dot, length, scale, sub, unit } from './frames.js';
import { humidity, saturation } from './fx-math.js';

const GAMMA = 1.4, R_AIR = 287.05287;
export const LENGTH = 34.3, NOSE = 16, TAIL = -18.3;   // m: the craft along its axis (craft-shape.js)
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, f) => a + (b - a) * f;
const mix3 = (a, b, f) => [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];

// ---- where the craft has been ---------------------------------------------------------------------

// The craft's way through the last seconds: { t, P (its centre of mass, site frame, m), dir (its way through the air, unit),
// fwd (its nose), mach, a (the speed of sound, m/s), wind (the air's own velocity, m/s) }, asked for at any moment between.
export class Flown {
  constructor({ span = 16, gap = 0.03 } = {}) { Object.assign(this, { span, gap }); this.clear(); }

  clear() { this.s = []; }

  // Time going back, or on by more than the span, starts the way again.
  add(q) {
    const last = this.s[this.s.length - 1];
    if (last && (q.t < last.t || q.t - last.t > this.span)) this.clear();
    else if (last && q.t === last.t) return;
    // how the speed of sound goes with height, 1/s: as the craft has just met it, climbing or diving; flying level, as in the standard air
    const h = heightOver(q.P), then = this.at(q.t - 2), up = then ? h - heightOver(then.P) : 0;
    this.s.push({ ...q, lapse: Math.abs(up) > 20 ? clamp((q.a - then.a) / up, -0.006, 0.006) : h < 11000 ? -0.0039 : 0 });
    // the newest is always kept; the one before it only if it is a gap on from the one before that
    const n = this.s.length;
    if (n >= 3 && this.s[n - 1].t - this.s[n - 3].t < this.gap) this.s.splice(n - 2, 1);
    while (this.s.length > 2 && this.s[1].t < q.t - this.span) this.s.shift();
  }

  get newest() { return this.s[this.s.length - 1] || null; }

  at(t) {
    const s = this.s;
    if (!s.length) return null;
    if (t <= s[0].t) return s[0];
    if (t >= s[s.length - 1].t) return s[s.length - 1];
    let lo = 0, hi = s.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s[m].t <= t) lo = m; else hi = m; }
    const a = s[lo], b = s[hi], f = (t - a.t) / (b.t - a.t);
    return {
      t, P: mix3(a.P, b.P, f), dir: unit(mix3(a.dir, b.dir, f)), fwd: unit(mix3(a.fwd, b.fwd, f)), mach: lerp(a.mach, b.mach, f), a: lerp(a.a, b.a, f), lapse: lerp(a.lapse, b.lapse, f),
      wind: mix3(a.wind, b.wind, f),
    };
  }

  // The last stretch of the way flown past Mach 1, from and to: { from, to, begun, ended }, begun and ended true where Mach 1
  // itself was passed there and the way does not merely run out; null if there is none.
  fast() {
    const s = this.s;
    let hi = s.length - 1;
    while (hi >= 0 && s[hi].mach <= 1) hi--;
    if (hi < 0) return null;
    const through = (a, b) => a.t + ((1 - a.mach) / (b.mach - a.mach)) * (b.t - a.t);
    const ended = hi < s.length - 1, to = ended ? through(s[hi], s[hi + 1]) : s[hi].t;
    let lo = hi;
    while (lo > 0 && s[lo - 1].mach > 1) lo--;
    const begun = lo > 0, from = begun ? through(s[lo - 1], s[lo]) : s[lo].t;
    return to > from ? { from, to, begun, ended } : null;
  }
}

// ---- the shocks' own numbers, from the core ---------------------------------------------------------

// oc_boom_near's table, at a few distances: the bow shock's jump, Pa, the metres from it to the tail shock, and its lead over
// the nose's Mach line. Asked in between, on the logarithm of the distance. That is of a craft long past Mach 1; the lead is what
// the louder parts of the wave have gained on sound since, and takes a second or so to gain (GAIN, chosen), so shocks new made
// stand on what makes them, and draw apart: `grown`, 0 to 1, by the time since Mach 1.
export const NEAR_AT = [1, 4, 16, 64, 256, 1024, 4096];
export class NearShocks {
  constructor(rows) { this.rows = rows; this.grown = 1; }   // rows[i] = { dp, length, lead } at NEAR_AT[i]

  at(r) {
    const x = Math.log(clamp(r, NEAR_AT[0], NEAR_AT[NEAR_AT.length - 1]) / NEAR_AT[0]) / Math.log(4), i = Math.min(NEAR_AT.length - 2, Math.floor(x)), f = x - i;
    const a = this.rows[i], b = this.rows[i + 1];
    return { dp: a.dp > 0 && b.dp > 0 ? Math.exp(lerp(Math.log(a.dp), Math.log(b.dp), f)) : lerp(a.dp, b.dp, f), length: LENGTH + this.grown * (lerp(a.length, b.length, f) - LENGTH), lead: this.grown * lerp(a.lead, b.lead, f) };
  }
}
const GAIN = 1.1;   // s
export const grownBy = (since) => 1 - Math.exp(-((Math.max(0, since) / GAIN) ** 2));
export function nearShocks(core) {
  const m = core.m, p = m._malloc(32), rows = [];
  try {
    for (const r of NEAR_AT) { m._oc_boom_near(r, p); const [dp, len, lead] = m.HEAPF64.subarray(p >> 3, (p >> 3) + 3); rows.push({ dp, length: len, lead }); }
  } finally { m._free(p); }
  return new NearShocks(rows);
}

// ---- the front ------------------------------------------------------------------------------------

// The two directions square to a way: up as far as it goes, and to its right.
export function across(dir, up) {
  let u = sub(up, scale(dir, dot(up, dir)));
  if (length(u) < 1e-3) u = sub([1, 0, 0], scale(dir, dir[0]));
  u = unit(u);
  return { u, r: cross(dir, u) };
}

// The shocks that stand on the craft: where on its axis each starts (m ahead of the centre of mass), and how much of the bow
// shock's strength it has near by. The core has the two that go all the way, bow and tail. Between them the canopy and the crank
// of the wing send out their own, weaker (shares chosen), which run into the others within a few of the craft's lengths (`last`, m).
export const SHOCKS = { bow: { at: NOSE, share: 1 }, canopy: { at: 10.5, share: 0.3, last: 110 }, wing: { at: Craft.CRANK, share: 0.55, last: 170 }, tail: { at: TAIL, share: 1 } };
// How far a shock has got ahead of where sound would be, and how strong it is, r from the way: the whole wave is drawn out
// evenly between the bow shock, which gains, and the tail's, which falls back.
export function shockOf(which, near, r) {
  const k = SHOCKS[which], n = near ? near.at(r) : { dp: 0, length: LENGTH, lead: 0 }, f = (NOSE - k.at) / (NOSE - TAIL), back = -Math.max(0, n.length - LENGTH - n.lead);
  return { off: lerp(n.lead, back, f), dp: n.dp * k.share * (k.last ? 1 - smooth(0.35 * k.last, k.last, r) : 1) };
}

// How fast sound goes on its way from where it left to a place `up` m over that: the mean of its speed at either end, by how that
// changes with height (s.lapse, 1/s: minus four thousandths in the lower air). A shock that keeps up with a climbing craft goes with it
// into the same colder air: with the speed it left at, it would stand metres ahead of itself, and too narrow by half.
const meanSound = (s, up) => s.a + 0.5 * (s.lapse || 0) * up;

// Where the sound that left at s.t stands at t: { c, r, n (the share of its normal along the way, 1/M, and across it) }: a ring
// about the way, its middle c, its radius r, for the shock `which` of those above.
export function ringOf(s, t, which, near) {
  const age = Math.max(0, t - s.t), k = 1 / Math.max(s.mach, 1), q = Math.sqrt(Math.max(0, 1 - k * k)), a = meanSound(s, s.a * age * k * dot(s.dir, unit([s.P[0], s.P[1], s.P[2] + RE]))), r = a * age * q, n = shockOf(which, near, r);
  const from = add(s.P, scale(s.fwd, SHOCKS[which].at));
  return { c: add(add(from, scale(s.wind, age)), scale(s.dir, a * age * k + n.off)), r, along: k, out: q, dp: n.dp };
}

// The moments whose rings are drawn, newest first: close together near the craft, where the rings are small and the eye is,
// and near the first moment, where the front closes on the way.
export function moments(from, to, n) {
  const out = [];
  for (let i = 0; i < n; i++) { const x = i / (n - 1); out.push(to - (to - from) * (0.35 * x * x + 0.65 * (1 - Math.cos(Math.PI * x)) / 2)); }
  return out;
}

// The front as a grid: rings by around. Fills pos (site frame less origin), nor, dp and age; returns how many rings.
// here: 1 over the front as it runs out from the craft, going to nought at the ring where it is widest: there it folds, and what
// comes back behind it is the first moment's sound, a wave the ear takes for a rumble and no eye would see.
export function frontGrid(flown, t, which, near, up, origin, rings, around, out) {
  const f = flown.fast();
  if (!f) return 0;
  const ts = moments(f.from, Math.min(f.to, t), rings), all = ts.map((te) => { const s = flown.at(te); return { s, g: ringOf(s, t, which, near) }; });
  let widest = 0, i = 0;
  all.forEach(({ g }, k) => { if (g.r > all[widest].g.r) widest = k; });
  const folds = f.begun && widest > 0 && widest < rings - 1;
  for (let k = 0; k < rings; k++) {
    const { s, g } = all[k], { u, r } = across(s.dir, up), here = !folds ? 1 : k > widest ? 0 : 1 - smooth(0.76, 0.99, g.r / all[widest].g.r);
    for (let j = 0; j < around; j++, i++) {
      const a = (j / (around - 1)) * 2 * Math.PI, c = Math.cos(a), w = Math.sin(a);
      const e = [c * u[0] + w * r[0], c * u[1] + w * r[1], c * u[2] + w * r[2]];
      for (let d = 0; d < 3; d++) {
        out.pos[3 * i + d] = g.c[d] + e[d] * g.r - origin[d];
        out.nor[3 * i + d] = s.dir[d] * g.along + e[d] * g.out;
      }
      out.dp[i] = g.dp;
      out.age[i] = t - ts[k];
      if (out.here) out.here[i] = here;
    }
  }
  return rings;
}

// How far out the first shock has got, T s after Mach 1, while the Mach number grows by k a second: what left when it was x past
// Mach 1 has gone a (T - x) along rays sqrt(2 k x) off the way, the most of it with x a third of T.
export const reach = (T, a, k) => ((2 * a * T) / 3) * Math.sqrt((2 * k * T) / 3);

// The front over a place that itself may move. Sound that left at te is there at te + way / a. Off the cone that hour stands
// still, at its least, for a moment inside the way flown past Mach 1: all that left about then is there at once, the shock.
// (The first moment's own sound may be there sooner: it is no shock, the craft was no faster than it.) Returns how long ago
// that hour was (s; below 0, how soon yet), its pressure there, how far off the way, and when it left; null where no such
// moment is: the place is outside the front's widest ring, or square ahead.
export function gone(flown, C, t, which, near) {
  const f = flown.fast();
  if (!f) return null;
  const end = SHOCKS[which].at, arrive = (te) => {
    const s = flown.at(te), d = sub(C, add(add(s.P, scale(s.fwd, end)), scale(s.wind, t - te)));
    return te + length(d) / meanSound(s, heightOver(C) - heightOver(s.P));
  };
  const ts = moments(f.from, Math.min(f.to, t), 60).reverse(), x = ts.map(arrive);
  let at = -1;
  for (let i = 1; i < ts.length - 1; i++) if (x[i] <= x[i - 1] && x[i] < x[i + 1]) at = i;   // the latest, if there were two
  if (at < 0) return null;
  let lo = ts[at - 1], hi = ts[at + 1];
  for (let i = 0; i < 30; i++) { const a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3; if (arrive(a) < arrive(b)) hi = b; else lo = a; }
  const te = (lo + hi) / 2, s = flown.at(te), d = sub(C, add(s.P, scale(s.wind, t - te))), along = dot(d, s.dir), r = Math.sqrt(Math.max(0, dot(d, d) - along * along));
  const n = shockOf(which, near, r);
  return { ago: t - arrive(te) + n.off / (s.a * Math.max(1, s.mach)), dp: n.dp, r, left: te };
}

// The trace of the front on level ground, h below: for the ground's ring of dust. A moment's rays to the ground, each with
// where and when it struck: { x, y (metres ahead of the craft's place then and to its right), t }, or null for one that
// never comes down. around: the ray's angle about the way, from straight down, + right.
export function strikes(s, h, around, up) {
  const { u, r } = across(s.dir, up), k = 1 / s.mach, q = Math.sqrt(1 - k * k), c = -Math.cos(around), w = Math.sin(around);
  const n = add(scale(s.dir, k), scale(add(scale(u, c), scale(r, w)), q)), down = -dot(n, up);
  if (!(s.mach > 1) || down <= 0.02) return null;
  const way = h / down;
  return { p: add(add(add(s.P, scale(s.fwd, NOSE)), scale(n, way)), scale(s.wind, way / s.a)), t: s.t + way / s.a, way };
}

// Where the shocks' foot stands on the ground now (h(P): how high the craft was over it), for one way round the cone: the rays of a
// craft speeding up through Mach 1 do not come down in the order they leave. The first to land left some seconds after Mach 1;
// from then on there are two feet, that of the cone, which keeps up with the craft, and that of the wave that folds, the sound
// of the first moments, which is no faster than sound and falls back from it: some tens of metres apart for as long as the craft
// is not much faster. So the foot is a lens that opens a little behind the craft and runs on with it, wider and wider. { on, back }: a strike each, or null.
export function footOf(flown, t, around, up, h) {
  const f = flown.fast();
  if (!f) return { on: null, back: null };
  const at = (te) => { const s = flown.at(te), k = s.mach > 1 ? strikes(s, h(s.P), around, up) : null; return k && { ...k, s }; }, end = Math.min(f.to, t), when = (te) => { const k = at(te); return k ? k.t : 1e9; };
  let lo = f.from + 1e-4, hi = end, first = lo;
  if (f.begun) {   // the earliest to land
    for (let i = 0; i < 24; i++) { const a = lo + 0.382 * (hi - lo), b = lo + 0.618 * (hi - lo); if (when(a) < when(b)) hi = b; else lo = a; }
    first = (lo + hi) / 2;
  }
  if (when(first) > t) return { on: null, back: null };
  const last = (a, b) => { for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (when(m) <= t) a = m; else b = m; } return at(a); };   // between one that is down and one that is not
  const on = when(end) > t ? last(first, end) : null, back = f.begun ? last(first, f.from + 1e-4) : null;
  return { on, back };
}

// ---- the moment, as it is shown ------------------------------------------------------------------------

// Where and when Mach 1 is, and which way everything goes, is the core's and the air's. What follows is chosen, for a passage that
// anybody sees and hears for what it is (README, "What is stronger than life").
//
// Two shells go out from it: the sound that left the nose as it went through, and that which left the tail, GAP later: they open at
// the speed of sound about the place in the air where each was let go, as a blast's do, and most of each is square across the craft's way,
// where the front stands at Mach 1: a ring. In life those are where the shocks begin, and are felt as shocks only close by; here each is
// one all the way. For whoever is beside the craft the two are GAP apart, a third to half a second, as the Shuttle's two were on
// the ground; the craft's own length would give them a tenth of one (close by, 34 m at 310 m/s).
export const GAP = 0.38;   // s
// Seconds until a shell about a place `to` (from the eye, m), r across by now and growing at a, is over an eye that goes at `eye`, m/s: |to - eye x| = r + a x,
// its first root. An eye that runs from it as fast as it comes has it never: `most`. An eye that does not go evenly gives its way instead of its speed: eye(x), how
// far it will have gone x s from now, m (the chase plane's brakes at Mach 1 and is up to speed again before the second shell has come: taken to go on as it went in
// the last frame, at ten frames a second it had the second 0.2 s after the first). Then by steps to where the shell is first past it, and by halves from there.
export function until(to, r, eye, a, most = 1.5) {
  const dot3 = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], left = dot3(to, to) - r * r;
  if (left <= 0) return 0;
  if (typeof eye === 'function') {
    const lacks = (x) => { const e = eye(x); return Math.hypot(to[0] - e[0], to[1] - e[1], to[2] - e[2]) - r - a * x; };   // m: what the shell has still to go to it
    let lo = 0, hi = Math.min(most, 0.05);
    while (lacks(hi) > 0) { if (hi >= most) return most; lo = hi; hi = Math.min(most, hi + 0.05); }
    for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (lacks(m) > 0) lo = m; else hi = m; }
    return hi;
  }
  const b = dot3(to, eye) + r * a, d = b * b - (dot3(eye, eye) - a * a) * left, x = d >= 0 ? left / (b + Math.sqrt(d)) : -1;
  return x > 0 && x < most ? x : most;
}
// When the second is to be let go, s from now, so that it comes to the eye GAP after the first, which is over it in `first` s (under nought: it has been).
// to: from the eye to the craft's tail as it is now, m; v: the craft's way, m/s; eye: the eye's speed, or its way, as until() has it. An eye far behind has the
// tail's sound on its way for longer than the nose's: level behind a craft that climbs steeply it would come 0.6 s after. (And not before now.)
export function letGoIn(first, to, v, eye, a) {
  const way = typeof eye === 'function' ? eye : (x) => eye.map((e) => e * x);
  let wait = GAP;
  for (let i = 0; i < 16; i++) {
    const w = wait, moved = way(w);   // where the eye is by then; and from there on its way is what is left of it
    wait = Math.max(0, 0.5 * (w + first + GAP - until(to.map((x, k) => x + v[k] * w - moved[k]), 0, way === eye ? (x) => way(w + x).map((e, k) => e - moved[k]) : eye, a)));
  }
  return wait;
}
export const LET_GO = [{ which: 'nose', at: NOSE, after: 0, k: 1 }, { which: 'tail', at: TAIL, after: GAP, k: 0.92 }];
// A shell `age` after it was let go: how far out it is (r, m), how deep the torn cloud behind it (w, m), what a metre of that hides
// (k, 1/m), how much of it is torn away (tear, 0 to 1), and how hard it bends the light (bend, 0 to 1).
export function shellOf(age, sound, air = 1) {
  if (!(age > 0)) return { r: 0, w: 1, k: 0, tear: 0, bend: 0 };
  const r = sound * age, end = 1 - smooth(0.7, 1.5, age);
  return { r, w: Math.min(4 + 0.13 * r, 30), k: air * 0.7 * (40 / (r + 40)) * end * smooth(0.02, 0.12, age), tear: 0.20 + 0.32 * smooth(0.05, 1.0, age), bend: air * end * smooth(0, 0.05, age) / (1 + r / 300) };
}

// The cloud: from the first white at Mach 0.94 on the shoulders and the canopy, through a collar, to a cone at Mach 1 that is wider
// than the craft is long. Then, `since` s after it, its skirt lets go (discOf): a ring that is left behind in the air, opens, tears, and is
// gone. What stays on the craft (clingOf) is smaller and cleaner, slides back along it, and thins to nothing in a second and a half: so at
// any moment about Mach 1 there is a cone on the craft, which is how anybody knows what they see. air: 0 where the air is too thin
// or too high for any, 1 low down. wide: its rim's radius, m; bell: how it opens, 1 a cone, 2 a trumpet's mouth; shock, sweep: its flat
// back, where on the craft it is (m ahead of its middle) and how far it leans; thick: what a metre of it hides; wall: how much of that there is
// inside its wall, round the craft; hole: how wide its middle has gone, m; flash: the light in it.
export const DISC = 22;   // m
export const CLOUDS_FROM = 0.94;
const NO_CLOUD = { wide: 8, bell: 1, sweep: 0.02, shock: -4, rag: 0.4, collar: 0, thick: 0, tear: 0, hole: 0, wall: 1, flash: 0 };
export function discOf(mach, since = -1, air = 1) {
  if (since >= 0) {
    const open = 1 - Math.exp(-since / 0.22);
    return { wide: DISC + 20 * open, bell: 0.95 + 0.9 * open, sweep: 0.03, shock: -9 - 4 * open, rag: 0.12 + 1.4 * open, collar: 0, thick: air * 0.56 * (1 - smooth(-0.02, 0.24, since)), tear: 0.80 * smooth(0, 0.30, since), hole: 27 * smooth(0, 0.13, since), wall: 1, flash: flashOf(since) };
  }
  if (!(mach > CLOUDS_FROM - 0.01) || mach > 1) return NO_CLOUD;
  const g = smooth(CLOUDS_FROM, 1.0, mach), late = smooth(0.975, 1.0, mach);
  return {
    wide: 7.5 + 6.5 * g + (DISC - 14) * late, bell: 0.80 + 0.15 * late, sweep: 0.03, shock: -1.5 - 7.5 * smooth(0.92, 1.0, mach), rag: 0.45 - 0.33 * late, collar: smooth(0.952, 0.985, mach),
    thick: air * (0.10 + 0.46 * g) * smooth(CLOUDS_FROM - 0.01, CLOUDS_FROM + 0.02, mach), tear: 0.30 * (1 - g), hole: 0, wall: 0.45, flash: 0,
  };
}
export function clingOf(since, air = 1) {
  if (!(since >= 0) || since > 1.5) return NO_CLOUD;
  const go = smooth(0.1, 1.4, since);
  return { wide: 16.5 - 5 * go, bell: 1.15, sweep: 0.06 + 0.40 * go, shock: -8 - 6 * go, rag: 0.10, collar: 1 - smooth(0.1, 0.9, since), thick: air * 0.56 * (1 - smooth(0.35, 1.5, since)), tear: 0.40 * go, hole: 0, wall: 0.16, flash: 0.22 * flashOf(since) };
}
// How hard one of the moment's two is on the eye, g as the shake counts them, for a shell of strength 1 (LET_GO).
export const BLOW = 2.9;
// The chase camera in the first passage, from the craft's middle, m: along the way, out on the side away from the Sun, and up (across the way). Close by
// the shoulder; then behind the quarter as the cone opens, where its round is seen and the craft before and behind it; and at Mach 1 it all
// but stops in the air, so that the rings open whole and the craft flies out of them: it loses `stop` m/s at first and `lose` after, in `ease` s. After
// `back` s it catches up.
export const EYE = { close: { along: 5, out: 32, up: 4 }, wide: { along: -34, out: 54, up: 9 }, from: 0.968, to: 0.999, stop: 310, lose: 110, ease: 0.16, back: 1.1 };
export function eyeOf(mach, since = -1) {
  const pull = since >= 0 ? 1 : smooth(EYE.from, EYE.to, mach), x = Math.max(0, since), mix = (k) => EYE.close[k] + (EYE.wide[k] - EYE.close[k]) * pull;
  return { along: mix('along') - (EYE.lose * x + (EYE.stop - EYE.lose) * EYE.ease * (1 - Math.exp(-x / EYE.ease))), out: mix('out'), up: mix('up') };
}
// The flash: as the cloud lets go it is lit through from inside, two frames of it hard and the rest gone in a quarter of a second.
export const flashOf = (since) => (since < 0 ? 0 : 5.0 * Math.exp(-since / 0.055) + 1.4 * Math.exp(-since / 0.16));
// What the Sun and the sky throw on a white cloud, and what is blinding there. sun, sky, ground: the colours of the lights the scene has
// (main.js; linear, and as strong as they are); sunUp: the sine of the Sun's height. A low Sun counts for rather more than it is where it is
// weak, down by the ground (chosen), and nowhere for so much that the cloud loses its colour and its folds. glare is what white is for the
// flash and the blows: 1 by noon's light; less, and warmer, the darker it is round about, for the eye has opened to that; never nothing.
export function lampsOf(sun, sky, ground, sunUp) {
  const mean = (c) => (c[0] + c[1] + c[2]) / 3, low = 1 - smooth(0.03, 0.30, sunUp), most = Math.max(...sun, 1e-6);
  const gold = [sun[0], Math.max(sun[1], 0.60 * sun[0]), Math.max(sun[2], 0.30 * sun[0])];   // (by the ground the Sun's first light is so red that a cloud in it and in the blue of the sky is pink)
  const light = gold.map((x) => x * Math.min(0.6 + 1.5 * low, (2.6 - 0.8 * low) / most)), round = sky.map((x, i) => 1.7 * x + 0.16 * ground[i]);
  const k = clamp(Math.min(((mean(light) + mean(round)) / 2.8) ** 0.7, Math.sqrt((mean(sky) + mean(ground)) / 0.56)), 0.10, 1), warm = 0.3 * smooth(0, 0.05, light[0]);
  return { light, sky: round, glare: light.map((x) => k * (1 - warm + (warm * x) / Math.max(light[0], 1e-6))) };
}
// How much of all this the air has in it: none where it is too thin to be flown in, less high up.
export const airOf = (qbar, height) => smooth(1500, 9000, qbar) * (1 - 0.25 * smooth(4000, 11000, height)) * (1 - smooth(14000, 21000, height));
// How hard the picture shakes, g as the shake counts them, for the core's own buffet of g: a tenth of a g is felt in the seat and
// hardly seen; so it is drawn by its root, some ten times over at a tenth. Past Mach 1 it is as the core says: gone.
export const shudder = (g) => 3.4 * Math.sqrt(Math.max(0, g)) * smooth(0, 0.03, g);

// ---- the light through it ---------------------------------------------------------------------------

// How a shock bends light: the air's index of refraction is 1 + 2.77e-4 times its density over sea level's, and across a weak
// shock the density steps by dp / (gamma p). A ray that crosses the sheet at an angle i from its normal turns by that step
// times tan i: a hundred-thousandth of a radian, a hundredth of a pixel. MAGNIFIED is how many times stronger it is drawn.
export const MAGNIFIED = 400;
export const indexStep = (dp, p, rho) => 2.77e-4 * (rho / 1.225) * (dp / (GAMMA * p));

// ---- the vapour -------------------------------------------------------------------------------------

// The water in the air is the page's own (fx-math.js, humidity: a fair autumn day over Texas), so that the cloud at Mach 1, the mist
// of a hard turn and the trail in the cold are of the same air. kg/kg, at a height, a temperature and a pressure; and what air
// at T and p can hold.
export const holds = (T, p) => { const e = saturation(T); return p > 1.2 * e ? (0.622 * e) / (p - e) : 1; };
export const water = (z, T, p) => { const e = humidity(z) * saturation(T, T < 236); return (0.622 * e) / Math.max(p - e, 1); };

// The flow over the wings goes faster than the craft: past Mach 0.8 there is a pocket of it past Mach 1, and near Mach 1 it
// reaches 1.3 (chosen, as wind-tunnel pictures of wings have it). It cools by the energy it gains, (1 + 0.2 M^2) / (1 + 0.2 Ml^2):
// 25 to 35 degrees. What the cold cannot hold comes out as drops, warming the air a little as it does.
//
// How big they are when the shock ends it is what the eye sees. A drop forms on each speck of haze, SPECKS of them in a cubic
// metre (chosen: 15,000 to the cubic centimetre, a city's air low down, and what the clouds of a warm afternoon leave aloft), and
// grows by the vapour that diffuses to it, its radius squared as the time, until they have taken up what there is: 3 microns in
// the 40 ms it takes to cross the wing in the warm air low down, under one up where there is little water to come. So the cloud
// begins as nothing at the shoulder and thickens toward the shock of itself; it is dense low down, a veil at 7 km, a ghost at 10.
//
// Returns the cold air's temperature, the liquid it would come to (kg/m3), the drops' radius as they reach the shock after
// `seconds` in the cold (r, m), and mist, how much of the light a metre of it takes out there (its extinction, 1/m).
export const SPECKS = 1.5e10;
const WATER = 1000, LCP = 2.5e6 / 1005;
export const spread = (T, p) => 2.11e-5 * Math.pow(T / 273.15, 1.94) * (101325 / p);   // m2/s: how fast vapour diffuses through air
export function condense(z, mach, T, p, seconds = 0.045, q = water(z, T, p)) {
  const Ml = mach < 0.8 ? mach : mach < 1 ? 0.95 + 1.85 * (mach - 0.8) : 1.32 + 0.6 * (mach - 1);
  const cool = (1 + 0.2 * mach * mach) / (1 + 0.2 * Ml * Ml), Tc = T * cool, pc = p * Math.pow(cool, 3.5), dew = q / holds(T, p);
  const short = q - holds(Tc, pc);
  if (!(short > 0)) return { T: Tc, liquid: 0, r: 0, mist: 0, dew };
  let lo = Tc, hi = Tc + LCP * q;   // where the heat it gives up leaves it: T + L/c q_s(T) kept
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (m - Tc > LCP * (q - holds(m, pc))) hi = m; else lo = m; }
  const liquid = (pc / (R_AIR * lo)) * (q - holds(lo, pc)), r = grown(liquid, spread(lo, pc), seconds);
  return { T: lo, liquid, r, mist: SPECKS * Math.PI * r * r * hides(r, 0.55e-6), dew };
}
// The radius of the drops, m, after so long in air with `liquid` kg/m3 of vapour too much, diffusing at D m2/s: r dr/dt = D (what is
// still too much) / (water's density), stopping where all of it has gone into them. By quarter steps of the whole.
export function grown(liquid, D, seconds, n = 64) {
  if (!(liquid > 0)) return 0;
  const all = Math.cbrt((3 * liquid) / (4 * Math.PI * WATER * SPECKS)), k = (2 * D * liquid * seconds) / (WATER * all * all), steps = Math.max(n, Math.ceil(5 * k));
  if (k > 12) return all;
  let s = 0;   // the radius over its last, squared
  for (let i = 0; i < steps; i++) { const a = 1 - Math.pow(s, 1.5), m = Math.min(1, s + (0.5 * k * a) / steps), b = 1 - Math.pow(m, 1.5); s = Math.min(1, s + (k * b) / steps); }
  return all * Math.sqrt(s);
}
// How much of the light a drop takes out, in its own shadows: two for a big one, which bends aside as much as it stops; nought
// for one smaller than the light's wave; most, over three, between (van de Hulst's anomalous diffraction, water in air).
export function hides(r, wave) {
  const x = (4 * Math.PI * r * 0.333) / wave;
  return x < 1e-2 ? (x * x) / 2 : 2 - (4 / x) * Math.sin(x) + (4 / (x * x)) * (1 - Math.cos(x));
}
// Bessel's J1, by its integral; and Airy's pattern from it, (2 J1(z) / z)^2, out of a table made the first time it is asked for.
export function j1(x) { let s = 0; const n = 24 + Math.ceil(Math.abs(x)); for (let i = 0; i < n; i++) { const a = (Math.PI * (i + 0.5)) / n; s += Math.cos(a - x * Math.sin(a)); } return s / n; }
let rings = null;
export function airy(z) {
  if (!rings) rings = Float64Array.from({ length: 1202 }, (_, i) => (i ? ((2 * j1(i / 20)) / (i / 20)) ** 2 : 1));
  if (z >= 60) return 4 / (Math.PI * z * z * z);   // its mean, far out
  const i = Math.floor(z * 20), f = z * 20 - i;
  return rings[i] + (rings[i + 1] - rings[i]) * f;
}
// Where drops send the light, against sending it every way alike: half of it is bent round them into a narrow light about the
// Sun, whose rings are the corona (Airy's pattern, its first dark ring at 0.61 of a wave over the radius), and as each colour's
// are its own size, new drops, all of a size, shine there like mother-of-pearl; the other half goes through them, mostly on.
export function scatter(r, wave, angle) {
  const x = (2 * Math.PI * r) / wave, g = 0.72, round = angle < Math.PI / 2 ? x * x * airy(x * Math.sin(angle)) * ((1 + Math.cos(angle)) / 2) ** 2 : 0;
  return 0.5 * round + (0.5 * (1 - g * g)) / Math.pow(1 + g * g - 2 * g * Math.cos(angle), 1.5);
}

// The same for the picture: a table of the cloud, across from where the air first cools (0) to the shock (1), up by the angle
// from the Sun (its share of a half turn, squared, so that the glory round the Sun has its rows). In each place how bright a little of
// it is in red, green and blue, 1 for a thick white cloud in the Sun, and how much of the light a metre takes out.
export const TABLE = { across: 24, up: 48 };
const WAVES = [0.61e-6, 0.55e-6, 0.465e-6];
export function mistTable(c, D, seconds, out = new Float32Array(4 * TABLE.across * TABLE.up)) {
  for (let i = 0; i < TABLE.across; i++) {
    const u = i / (TABLE.across - 1), r = grown(c.liquid, D, seconds * u, 12), area = SPECKS * Math.PI * r * r, k = WAVES.map((w) => area * hides(r, w));
    for (let j = 0; j < TABLE.up; j++) {
      const angle = Math.PI * (j / (TABLE.up - 1)) ** 2, o = 4 * (j * TABLE.across + i);
      // a third of what one drop sends the eye's way, and a floor of what has gone from drop to drop (both chosen)
      for (let n = 0; n < 3; n++) out[o + n] = k[1] > 0 ? Math.min(12, (0.34 + 0.36 * scatter(r, WAVES[n], angle)) * (k[n] / k[1])) : 0;
      out[o + 3] = k[1];
    }
  }
  return out;
}

export const SHOULDER = 6.5;   // m ahead of the centre of mass: behind the canopy, where the air begins to run faster than the craft

// The craft's body as the cloud's shader takes it, read off the shape that is drawn, each metre from the nose: its middle, up from
// the centreline, its half depth and its half width; past the tail, the two bells.
export const SECTIONS = 36;
export function sections() {
  return Array.from({ length: SECTIONS }, (_, i) => {
    const x = NOSE - i;
    if (x < Craft.MOUTH) return [0, 0, 0];
    if (x < Craft.TAIL) return [Craft.ENGINES[1].y, Craft.BELL.exit, Craft.ENGINES[1].z + Craft.BELL.exit];
    const h = Craft.surfaces(x, 0);
    return [(h.top + h.bottom) / 2, (h.top - h.bottom) / 2, Craft.fuselageWidth(x)];
  });
}

// ---- the shake --------------------------------------------------------------------------------------

// A number from 0 to 1, the same for the same whole numbers: every random thing here is drawn from it.
export function draw(seed, i, j = 0) {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(i + 0x7ed55d16, 0xc2b2ae35) ^ Math.imul(j + 0x165667b1, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

// The hull's own low modes, chosen for a body this long: it bends up and down and side to side, the wings flap, the whole
// twists; how fast (Hz), how damped, and what each does to an eye in it: turned (rad) and shifted (m) for each g.
export const MODES = [
  { f: 4.7, damp: 0.05, pitch: 0.014, yaw: 0, roll: 0, x: 0, y: 0.030, z: 0 },
  { f: 6.1, damp: 0.05, pitch: 0, yaw: 0.010, roll: 0.003, x: 0.018, y: 0, z: 0 },
  { f: 9.3, damp: 0.04, pitch: 0.010, yaw: 0, roll: 0.004, x: 0, y: 0.012, z: 0.006 },
  { f: 13.8, damp: 0.04, pitch: 0.002, yaw: 0.003, roll: 0.014, x: 0.004, y: 0.003, z: 0 },
  { f: 21.0, damp: 0.03, pitch: 0.005, yaw: 0.004, roll: 0.003, x: 0.002, y: 0.004, z: 0 },
];
const KEYS = ['pitch', 'yaw', 'roll', 'x', 'y', 'z'];
export const SHAKE_MOST = { turn: 0.045, shift: 0.30 };   // rad, m: it never goes past these, whatever comes
export const CALM = 0.12;                                // the share left for someone whose system asks for less motion

// The shake at t: a random one, g rms, in the modes, and blows: { t, g }, each struck at its moment and ringing down. It is a
// function of t and what is put in alone, so a flight looked at again shakes the same.
export function shake(t, { rms = 0, blows = [], calm = false, seed = 7 } = {}) {
  const o = { pitch: 0, yaw: 0, roll: 0, x: 0, y: 0, z: 0 };
  MODES.forEach((m, i) => {
    let a = 0;
    if (rms > 0) {   // noise as narrow as the mode is: five tones across its width, their phases drawn
      for (let k = 0; k < 5; k++) a += Math.sin(2 * Math.PI * (m.f * (1 + 2.2 * m.damp * (k - 2 + 0.6 * (draw(seed, i, k) - 0.5))) * t + draw(seed, i, 10 + k)));
      a *= rms * Math.sqrt(2 / 5);
    }
    for (const b of blows) {
      const age = t - b.t;
      if (age < 0 || age > 6) continue;
      const w = 2 * Math.PI * m.f, side = draw(seed, i, Math.round(b.t * 50)) < 0.5 ? -1 : 1;
      a += b.g * side * Math.exp(-m.damp * w * age) * Math.sin(w * age);
    }
    for (const k of KEYS) o[k] += a * m[k];
  });
  for (const k of KEYS) {
    const most = k.length > 1 ? SHAKE_MOST.turn : SHAKE_MOST.shift;
    o[k] = most * Math.tanh(o[k] / most) * (calm ? CALM : 1);
  }
  return o;
}

// How hard a pressure jump strikes, as the shake's blows count: by the root of it, as the ear and the chest have it; 2.5 kPa,
// a craft going over at 300 m, is 2.6 g; 50 Pa, one 15 km up, a third of one.
export const blowOf = (pa) => 0.052 * Math.sqrt(Math.max(0, pa));

// ---- the words --------------------------------------------------------------------------------------

const thousands = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ',');
// At a crossing: Mach 1, where it was, and how fast sound goes there, against the runway's where that is another thing.
export function machWords(b) {
  const c = b.crossTemp - 273.15, a = b.crossTas.toFixed(0);
  return {
    title: b.crossUp > 0.5 ? 'MACH 1' : 'BACK BELOW MACH 1',
    lines: [`${thousands(b.crossAlt)} m up, ${c < 0 ? '−' : ''}${Math.abs(c).toFixed(0)} °C`, `sound goes ${a} m/s here, ${Math.abs(b.crossTas - 340) > 6 ? '340 at the runway' : `${thousands(b.crossTas * 3.6)} km/h`}`],
  };
}

// The readouts' lines near and past Mach 1: the sound barrier's own instruments.
export function boomLines(b, s, narrow = false) {
  const out = [];
  if (!(b.mach > 0.8) || s.alt > 90000 || s.onGround > 0.5) return out;
  const c = b.temp - 273.15, air = `sound ${b.sound.toFixed(0)} m/s at ${c < 0 ? '−' : ''}${Math.abs(c).toFixed(0)} °C`;
  const cone = b.mach > 1 ? `cone ${b.cone.toFixed(0)}°` : `Mach 1 in ${(b.sound - b.tas).toFixed(0)} m/s`;
  out.push(narrow ? `${cone}  a ${b.sound.toFixed(0)}` : `SOUND ${cone}   ${air}${b.buffet > 0.02 ? `   buffet ${b.buffetG.toFixed(2)} g` : ''}`);
  if (b.mach > 1 && !narrow) {
    if (b.reaches > 0.5) out.push(`BOOM  ${b.groundDp.toFixed(0)} Pa on the ground ${(b.groundRange / 1000).toFixed(0)} km on, in ${Math.max(0, b.groundT - s.t).toFixed(0)} s   heard ${(b.carpetLeft / 1000).toFixed(0)} km left to ${(b.carpetRight / 1000).toFixed(0)} right`);
    else out.push(b.effective > 0 ? `BOOM  bent away before the ground (it would take Mach ${b.cutoff.toFixed(2)} level)` : 'BOOM  the shocks go up and forward: nothing comes down');
  }
  return out;
}

// ---- the ground --------------------------------------------------------------------------------------

// What the shocks of a craft at `height` strike first on their way down, of what lies under it (earth-below.js): the tops of a
// cloud that hides most of the ground, or the land, or the sea. { h: how high it is, m; kind }.
export function floorUnder(under, height) {
  const c = under && under.cloud;
  if (c && c.cover > 0.5 && height > c.top + 60) return { h: c.top, kind: 'cloud' };
  return { h: 0, kind: under && under.surface === 'sea' ? 'sea' : 'land' };
}

export const heightOver = (p) => length([p[0], p[1], p[2] + RE]) - RE;

// How much of the line where the fronts meet the ground is drawn at a place: all of it where its bright core (three tenths of its half width, boom-draw.js)
// is some pixels thick to the eye, none where that is a hairline. wide: m, its half width; far: m from the eye; pixels: of the picture, for a tangent of one.
// From a chase plane 150 m up it was a white hair right across the picture, of nobody knew what; from beside the path, low, it is the shock's foot.
export const LINE_CORE = 0.3, LINE_PX = [2.5, 6];
export const lineSeen = (wide, far, pixels) => smooth(LINE_PX[0], LINE_PX[1], (LINE_CORE * wide * pixels) / Math.max(far, 1));
