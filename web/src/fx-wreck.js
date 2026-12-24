// What becomes of the craft when it strikes something too hard. Its twelve parts hang on one another by joints, and each
// joint takes so much of a blow and no more: let down a little too fast it loses its legs and slides on its belly, whole;
// flown into the ground it comes apart at every frame. Each piece is then a rigid body that falls, strikes the floor with
// its own corners, tumbles, ploughs and comes to rest, the air holding back the light ones first; and a cloud of torn
// skin goes with them. The cabin is one of the parts and stays whole, always: it is built to.
//
// The core stops the craft dead where it struck (orbit_core.cpp); this is only what is seen of it, worked out in the
// craft's own frame as it lay then, in fixed steps from a seed, so that the same crash always looks the same. The
// mechanics are the textbook's (impulses at the corners, Coulomb's friction, drag by the square of the speed); the
// strengths, the grip and the bounce are chosen. Left out: the pieces do not strike each other, nor anything but the
// floor, and on the Ring the turning's sideways pull on what flies is not felt. No browser here; the tests read it. MIT.

import { add3, cross3, dot3, len3, moved, mul3, shift, still, sub3, times, turn, turned, unit3 } from './craft-mesh.js';
import { ductPose } from './craft-shape.js';
import { seeded } from './fx-math.js';

const both = (x, y, z) => [[x, y, -z], [x, y, z]];
const wing = (s) => [[5.7, -0.6, 2.75], [-14.9, -0.66, 9], [-11.6, -0.6, 8.8], [-15.35, -0.8, 2.77], [-13, -1, 2.75], [-2.5, -1, 2.75], [-2.5, -0.9, 4.5], [-9, -0.15, 3.2]].map(([x, y, z]) => [x, y, s * z]);
const fin = (s) => [[-16.2, 5.1, 3.96], [-13.5, 5.1, 3.96], [-4, 0.1, 1.96], [-15.4, 0.5, 2.2]].map(([x, y, z]) => [x, y, s * z]);
const ring = (x, s) => Array.from({ length: 8 }, (_, i) => [x, 0.05 + Math.sin((i * Math.PI) / 4), s * 1.35 + Math.cos((i * Math.PI) / 4)]);
const leg = (x, z) => [[-0.45, -2.75], [0, -3], [0.45, -2.75], [0, -0.3]].flatMap(([a, y]) => both(x + a, y, 0.33).map((p) => [p[0], p[1], p[2] + z]));

// (a leg's corners are its own and those of the door that hangs open by it)
// The parts, in the craft's drawing frame, m: its middle, its mass, t, the side it shows the air on the average, m2, the
// part it hangs on, the blow its joint takes, m/s, and the corners it lies on. The order is that of the matrices pose()
// (craft-shape.js) is given: the hull's seven, then what hangs on them.
export const PARTS = [
  { name: 'body', c: [-0.9, 0.3, 0], m: 17, area: 45, on: null, holds: Infinity, at: [...both(-9.4, -1, 2.72), ...both(7.7, -0.95, 2.2), ...both(-1, -1, 2.9), ...both(-7.8, -0.2, 3.2), [4, 2.36, 0], ...both(-9.4, 1.4, 1.5), ...both(7.8, 1.6, 0.6)] },
  { name: 'nose', c: [11.1, 0.1, 0], m: 5, area: 18, on: 'body', holds: 24, at: [[16, -0.3, 0], ...both(7.8, -0.9, 2.2), ...both(7.7, 1.6, 0.7), ...both(10.8, 1.62, 0.7), ...both(13.5, -0.75, 0.9)] },
  { name: 'wingL', c: [-9, -0.65, -5.2], m: 4.5, area: 30, on: 'body', holds: 16, at: wing(-1) },
  { name: 'wingR', c: [-9, -0.65, 5.2], m: 4.5, area: 30, on: 'body', holds: 16, at: wing(1) },
  { name: 'tail', c: [-13, 0.3, 0], m: 6.6, area: 22, on: 'body', holds: 28, at: [...both(-9.4, -1, 2.72), ...both(-15.5, -0.85, 2.6), [-9.2, 1.75, 0], ...both(-10.5, 1.65, 2.4), ...both(-15.6, 1.25, 2.2), ...both(-15.6, 0.35, 2.5)] },
  { name: 'finL', c: [-12.5, 2.8, -2.93], m: 0.7, area: 11, on: 'tail', holds: 8, at: fin(-1) },
  { name: 'finR', c: [-12.5, 2.8, 2.93], m: 0.7, area: 11, on: 'tail', holds: 8, at: fin(1) },
  { name: 'gearN', c: [10, -1.9, 0], m: 0.35, area: 1.2, on: 'nose', holds: 3, at: [...leg(10, 0), ...both(7.7, -1.45, 0.45), ...both(10.75, -1.45, 0.43)] },
  { name: 'gearL', c: [-2.95, -1.9, -3.5], m: 0.6, area: 1.8, on: 'wingL', holds: 3, at: [...leg(-3, -3.5), ...[-3.95, -2.05].flatMap((x) => [[x, -0.9, -3.95], [x, -1.75, -3.95]])] },
  { name: 'gearR', c: [-2.95, -1.9, 3.5], m: 0.6, area: 1.8, on: 'wingR', holds: 3, at: [...leg(-3, 3.5), ...[-3.95, -2.05].flatMap((x) => [[x, -0.9, 3.95], [x, -1.75, 3.95]])] },
  { name: 'ductL', c: [-16.9, 0.05, -1.35], m: 1.2, area: 5, on: 'tail', holds: 11, at: [...ring(-15.6, -1), ...ring(-18.3, -1)] },
  { name: 'ductR', c: [-16.9, 0.05, 1.35], m: 1.2, area: 5, on: 'tail', holds: 11, at: [...ring(-15.6, 1), ...ring(-18.3, 1)] },
];
const INDEX = Object.fromEntries(PARTS.map((p, i) => [p.name, i])), ON = PARTS.map((p) => (p.on ? INDEX[p.on] : -1));
export const STEP = 0.02, REST_AFTER = 30;   // s: a step, and when everything has long lain still
export const ALONG = 0.06;                   // the share of the speed along a floor that counts as a blow: a belly slides, it is not struck
const SOLID = 1 / 3, PASSES = 10, LIFT = 8;  // a solid box's turning inertia against its corners'; the solver's rounds; m/s, how fast what begins under the floor is let out of it

// Of the speed into the floor, how much comes back: less the harder it strikes, for then it crumples. And the friction along
// it, more the faster it goes, for then it ploughs; a metal deck is not ploughed.
const bounce = (speed) => 0.26 / (1 + speed / 8);
export const grip = (speed, soft) => (soft ? 0.5 + speed / 200 : 0.42);

// How hard a strike is: the speed into the floor and a little of the speed along it; with no floor, the whole of the speed.
export function blowOf(v, up, floor) {
  if (!floor) return len3(v);
  const into = Math.max(0, -dot3(v, up)), along = len3(sub3(v, mul3(up, dot3(v, up))));
  return into + ALONG * along;
}

// Parts that go as one: their mass, the middle of it, how hard it is to turn (and the inverse), their corners.
function assemble(which, parts) {
  let m = 0, c = [0, 0, 0];
  for (const k of which) { m += parts[k].m; c = add3(c, mul3(parts[k].c, parts[k].m)); }
  c = mul3(c, 1 / m);
  const I = [0, 0, 0, 0, 0, 0], put = (d, w) => {   // xx, yy, zz, xy, xz, yz
    I[0] += w * (d[1] * d[1] + d[2] * d[2]); I[1] += w * (d[0] * d[0] + d[2] * d[2]); I[2] += w * (d[0] * d[0] + d[1] * d[1]);
    I[3] -= w * d[0] * d[1]; I[4] -= w * d[0] * d[2]; I[5] -= w * d[1] * d[2];
  };
  const at = [], of = [];
  for (const k of which) {
    const p = parts[k];
    put(sub3(p.c, c), p.m);
    for (const q of p.at) { put(sub3(q, p.c), (SOLID * p.m) / p.at.length); at.push(sub3(q, c)); of.push(k); }
  }
  const reach = Math.max(...at.map(len3));
  return { which, m, c, I, J: inverse(I), at, of, most: Math.min(14, 45 / reach),   // most: rad/s; spun faster it would come to pieces
    area: which.reduce((s, k) => s + parts[k].area, 0) * (which.length > 1 ? 0.55 : 1) };   // together they hide one another
}
function inverse([a, b, c, d, e, f]) {   // of the symmetric [[a d e] [d b f] [e f c]], in the same order
  const A = b * c - f * f, D = e * f - d * c, E = d * f - e * b, det = a * A + d * D + e * E;
  return [A / det, (a * c - e * e) / det, (a * b - d * d) / det, D / det, E / det, (d * e - a * f) / det];
}
const by = (S, x) => [S[0] * x[0] + S[3] * x[1] + S[4] * x[2], S[3] * x[0] + S[1] * x[1] + S[5] * x[2], S[4] * x[0] + S[5] * x[1] + S[2] * x[2]];
const back = (R, x) => [R[0] * x[0] + R[4] * x[1] + R[8] * x[2], R[1] * x[0] + R[5] * x[1] + R[9] * x[2], R[2] * x[0] + R[6] * x[1] + R[10] * x[2]];
const seen = (R, S, x) => turned(R, by(S, back(R, x)));   // a tensor of the body's own axes, on a vector of the world's
const O = [0, 0, 0];
const spun = (R, w, dt) => { const n = len3(w); return n * dt > 1e-9 ? times(turn(O, mul3(w, 1 / n), n * dt), R) : R; };

export class Wreck {
  // v: how it was going when it struck, m/s; up: the floor's up; height: of the centre of mass over the floor, or null for
  // none near; g: how hard things fall there, m/s2; all in the craft's frame. air: its density, of the ground's; soft: the
  // floor can be ploughed; gear: the legs are down; swivel: the ducts', rad; blow: how hard it was struck, m/s, where that is not
  // to be told from its speed at the floor (a tower); seed: the crash's own.
  constructor({ v, up, height = null, g = 9.81, air = 1, soft = true, gear = false, swivel = 0, blow = null, seed = 1 }) {
    Object.assign(this, { v0: [...v], up: unit3(up), floor: height === null ? null : -height, g, air, soft, gear, seed });
    this.parts = PARTS.map((p, k) => (/^duct/.test(p.name) && swivel ? swung(p, swivel) : { ...p, k }));
    this.holds = PARTS.map((p, k) => p.holds * (0.85 + 0.3 * seeded(k, seed + 11)));   // no two joints are quite alike
    this.away = PARTS.map((p) => /^gear/.test(p.name) && !gear);   // folded in, a leg is part of what it is folded into
    this.blow = blow ?? blowOf(this.v0, this.up, this.floor !== null);
    this.begin();
  }

  begin() {
    const draw = (i, k) => 2 * seeded(i * 7 + k, this.seed) - 1, all = this.parts.map((_, k) => k).filter((k) => !this.away[k]);
    this.steps = 0;
    this.marks = [];          // where the heavy pieces have ploughed: runs of { p, wide }, on the floor
    this.scrapes = [];        // and where they touch it now: { p, v, load }
    this.bodies = [{ ...assemble(all, this.parts), R: still(), v: [...this.v0], L: [0, 0, 0], still: 0, run: null }];
    this.bodies[0].p = [...this.bodies[0].c];
    this.come(this.bodies[0]);
    this.part(this.bodies[0], all.filter((k) => ON[k] >= 0 && this.blow > this.holds[k]));
    if (this.bodies.length > 1) {   // it bursts: apart, and the whole of it nowhere
      const mass = this.bodies.reduce((s, b) => s + b.m, 0), hard = 1.2 + Math.min(9, 0.13 * this.blow);
      const kick = this.bodies.map((b, i) => mul3(unit3([b.c[0] * 0.05 + 0.7 * draw(i, 0), b.c[1] * 0.25 + 0.8 * draw(i, 1) + 0.4, b.c[2] * 0.25 + 0.7 * draw(i, 2)]), (hard * (0.45 + 0.55 * seeded(i, this.seed + 5))) / Math.sqrt(b.m / 5 + 0.15)));
      const mean = this.bodies.reduce((s, b, i) => add3(s, mul3(kick[i], b.m / mass)), [0, 0, 0]);
      this.bodies.forEach((b, i) => {
        b.v = add3(b.v, sub3(kick[i], mean));
        b.L = by(b.I, mul3([draw(i, 3), draw(i, 4), draw(i, 5)], (0.25 + 0.1 * hard) / Math.sqrt(b.m / 5 + 0.3)));
      });
    }
  }

  // The core counts a crash by the middle's height, and a nose flown into the ground is by then metres under it: go back
  // the way it came to where it first touched.
  come(b) {
    if (this.floor === null) return;
    const deep = this.floor - Math.min(...b.at.map((q) => dot3(add3(b.p, q), this.up))), into = -dot3(this.v0, this.up);
    if (deep > 0 && into > 5) b.p = sub3(b.p, mul3(this.v0, Math.min(0.6, deep / into)));
  }

  // The joints of these parts let go: what still holds together becomes a body each, going on as it went.
  part(b, gone) {
    if (!gone.length) return;
    const left = new Set(b.which), out = [];
    while (left.size) {
      const group = [left.values().next().value];
      left.delete(group[0]);
      for (let i = 0; i < group.length; i++) for (const k of [...left]) if ((ON[k] === group[i] && !gone.includes(k)) || (ON[group[i]] === k && !gone.includes(group[i]))) { left.delete(k); group.push(k); }
      out.push(assemble(group.sort((x, y) => x - y), this.parts));
    }
    if (out.length < 2) return;
    const w = seen(b.R, b.J, b.L);
    const made = out.map((n) => {
      const d = turned(b.R, sub3(n.c, b.c)), one = { ...n, R: b.R, p: add3(b.p, d), v: add3(b.v, cross3(w, d)), still: 0, run: null };
      one.L = seen(one.R, one.I, w);
      return one;
    });
    this.bodies.splice(this.bodies.indexOf(b), 1, ...made);
  }

  // Move on to `age` seconds after the blow, in whole steps; back again starts afresh.
  to(age) {
    const want = Math.floor(Math.min(Math.max(age, 0), REST_AFTER) / STEP + 1e-9);
    if (want < this.steps) this.begin();
    while (this.steps < want) { this.step(); this.steps++; }
    return this;
  }

  step() {
    const broke = [];
    this.scrapes = [];
    for (const b of this.bodies) {
      if (b.still > 12) { b.v = [0, 0, 0]; b.L = [0, 0, 0]; continue; }
      b.v = add3(b.v, mul3(this.up, -this.g * STEP));
      const slow = (0.5 * 1.225 * this.air * b.area) / (1000 * b.m);
      b.v = mul3(b.v, 1 / (1 + slow * len3(b.v) * STEP));
      const hard = this.floor === null ? null : this.touch(b);
      if (hard) broke.push([b, hard]);
      b.p = add3(b.p, mul3(b.v, STEP));
      const half = spun(b.R, seen(b.R, b.J, b.L), STEP / 2);   // by its turning half a step on
      b.R = spun(b.R, seen(half, b.J, b.L), STEP);
      if (this.floor === null) continue;
      let deep = 0;
      for (const q of b.at) deep = Math.max(deep, this.floor - dot3(add3(b.p, turned(b.R, q)), this.up));
      if (deep > 0) b.p = add3(b.p, mul3(this.up, Math.min(deep, LIFT * STEP)));
    }
    for (const [b, gone] of broke) this.part(b, gone);
  }

  // The floor against a body's corners: impulses that let none of them through, and friction by how hard each is pressed.
  // Gives the joints that a corner's blow has broken, or null.
  touch(b) {
    const { up, floor } = this, J = b.J, R = b.R, hits = [];
    let w = seen(R, J, b.L), worst = 0, struck = -1;
    for (let i = 0; i < b.at.length; i++) {
      const r = turned(R, b.at[i]), h = dot3(b.p, up) + dot3(r, up) - floor, a = dot3(add3(b.v, cross3(w, r)), up);
      if (h + a * STEP > 0 && h > 0.004) continue;
      hits.push({ r, want: a < -1 ? -a * bounce(-a) : Math.min(0, -h / STEP), jn: 0, jt: [0, 0, 0], n: null });
      if (-a > worst) { worst = -a; struck = b.of[i]; }
    }
    if (!hits.length) { b.still = 0; b.run = null; return null; }
    const push = (r, j) => { b.v = add3(b.v, mul3(j, 1 / b.m)); const t = cross3(r, j); b.L = add3(b.L, t); w = add3(w, seen(R, J, t)); };
    const ease = (r, n) => 1 / b.m + dot3(cross3(seen(R, J, cross3(r, n)), r), n);
    const mu = grip(len3(b.v), this.soft);
    for (const q of hits) q.k = ease(q.r, up);
    for (let pass = 0; pass < PASSES; pass++) for (const q of hits) {
      const was = q.jn;
      q.jn = Math.max(0, was + (q.want - dot3(add3(b.v, cross3(w, q.r)), up)) / q.k);
      if (q.jn !== was) push(q.r, mul3(up, q.jn - was));
      const v = add3(b.v, cross3(w, q.r)), t = sub3(v, mul3(up, dot3(v, up))), fast = len3(t);
      if (fast < 1e-7) continue;
      const d = mul3(t, 1 / fast), whole = sub3(q.jt, mul3(d, fast / ease(q.r, d))), size = len3(whole), most = mu * q.jn;
      const next = size > most ? mul3(whole, most / (size || 1)) : whole;
      push(q.r, sub3(next, q.jt));
      q.jt = next;
    }
    b.L = mul3(b.L, 1 - 1.4 * STEP);                                            // what is dragged over a floor is slowed in its turning too
    const turning = len3(seen(R, J, b.L)), going = len3(b.v);
    if (turning > b.most) b.L = mul3(b.L, b.most / turning);
    b.still = going < 0.14 && turning < 0.10 && hits.length > 2 ? b.still + 1 : 0;
    this.plough(b, hits, going);
    // the blow goes through the struck part's own joints up to the middle, and shakes the others
    if (b.which.length < 2 || worst < 2) return null;
    const path = new Set();
    for (let k = struck; k >= 0; k = ON[k]) path.add(k);
    const gone = b.which.filter((k) => ON[k] >= 0 && b.which.includes(ON[k]) && worst * (path.has(k) ? 1 : 0.6) > this.holds[k]);
    return gone.length ? gone : null;
  }

  // Where a heavy piece is pressed along the floor it leaves a mark, under its middle and about half as wide as it lies there: its
  // corners come and go as it tumbles, and would draw a scribble.
  plough(b, hits, going) {
    const load = hits.reduce((s, q) => s + q.jn, 0);
    if (!(load > 0)) return;
    const down = (p) => add3(p, mul3(this.up, this.floor - dot3(p, this.up)));
    if (going > 1) this.scrapes.push({ p: down(add3(b.p, mul3(hits.reduce((s, q) => add3(s, mul3(q.r, q.jn)), [0, 0, 0]), 1 / load))), v: [...b.v], load, m: b.m });
    if (b.m < 3 || hits.length < 2) return;
    const p = down(b.p), last = b.run && b.run[b.run.length - 1], gone = last ? len3(sub3(p, last.p)) : 0;
    if (last && gone < 1.3) return;
    const side = going > 0.5 ? unit3(cross3(this.up, b.v)) : [0, 0, 1], wide = 0.5 * Math.max(...hits.map((q) => Math.abs(dot3(q.r, side))));
    if (!last || gone > 9) { b.run = []; this.marks.push(b.run); }
    b.run.push({ p, wide: Math.min(1.5, Math.max(0.4, wide)), hard: Math.min(1, load / (b.m * this.g * STEP * 1.5)) });
  }

  // Which body carries a part, and each part's matrix (craft-mesh.js's rows): from where it was drawn on the craft to where it is.
  carrying(k) { let at = k; while (this.away[at]) at = ON[at]; return this.bodies.find((b) => b.which.includes(at)); }
  matrices() { return this.parts.map((_, k) => { const b = this.carrying(k); return times(shift(b.p), times(b.R, shift(mul3(b.c, -1)))); }); }
  // Where a point drawn on a part is now, and how that part goes.
  where(name, q = null) { const k = INDEX[name], b = this.carrying(k); return { p: add3(b.p, turned(b.R, sub3(q || this.parts[k].c, b.c))), v: b.v, R: b.R }; }

  // Motion and height together, kJ: what the tests watch.
  energy() { return this.bodies.reduce((s, b) => s + 0.5 * b.m * dot3(b.v, b.v) + 0.5 * dot3(b.L, seen(b.R, b.J, b.L)) + b.m * this.g * (dot3(b.p, this.up) - (this.floor ?? 0)), 0); }
}

// A duct as it was swung when the craft struck.
function swung(p, swivel) {
  const side = /L$/.test(p.name) ? -1 : 1, last = ductPose(side, { swivel }), end = last[last.length - 1], n = p.at.length / 2, at = p.at.map((q, i) => (i < n ? q : moved(end, q)));
  return { ...p, at, c: mul3(at.reduce(add3, [0, 0, 0]), 1 / at.length) };
}

// The torn skin: small plates thrown from all over it, that the air stops almost at once and lets flutter down; where there is
// none they fly on. Each is a place, a turn and a size; kind: 0 white skin, 1 a tile, 2 bare metal, 3 the orange.
export class Shards {
  constructor({ count, v, up, floor = null, g = 9.81, air = 1, blow = 20, seed = 1 }) {
    Object.assign(this, { count, v0: [...v], up: unit3(up), floor, g, air, blow, seed });
    this.begin();
  }

  begin() {
    const S = (i, k) => seeded(i * 13 + k, this.seed + 101), D = (i, k) => 2 * S(i, k) - 1, { up } = this;
    this.steps = 0;
    this.all = Array.from({ length: this.count }, (_, i) => {
      const part = PARTS[Math.floor(S(i, 0) * 7)], q = part.at[Math.floor(S(i, 1) * part.at.length)], p = add3(part.c, mul3(sub3(q, part.c), 0.2 + 0.8 * S(i, 2)));
      const along = sub3(this.v0, mul3(up, dot3(this.v0, up))), hard = 3 + Math.min(20, 0.45 * this.blow);
      const v = add3(add3(mul3(along, 0.55 + 0.5 * S(i, 3)), mul3(up, hard * (0.25 + 0.9 * S(i, 4)))), mul3([D(i, 5), 0.5 * D(i, 6), D(i, 7)], hard * 0.8));
      const long = 0.16 + 0.95 * S(i, 8) ** 2.5, r = S(i, 9);
      return {
        p: this.floor === null ? p : add3(p, mul3(up, Math.max(0, this.floor + 0.1 - dot3(p, up)))), v, long, wide: long * (0.35 + 0.6 * S(i, 10)), kind: r < 0.45 ? 0 : r < 0.72 ? 1 : r < 0.92 ? 2 : 3,
        about: unit3([D(i, 11), D(i, 12), D(i, 6) + 0.01]), a: 6.28 * S(i, 5), w: 4 + 16 * S(i, 7), flat: 6.28 * S(i, 3), heavy: 7 + 20 * S(i, 9), down: 0,   // heavy: kg to the m2
      };
    });
  }

  to(age) {
    const want = Math.floor(Math.min(Math.max(age, 0), REST_AFTER) / STEP + 1e-9);
    if (want < this.steps) this.begin();
    for (; this.steps < want; this.steps++) for (const s of this.all) {
      if (s.down >= 1) continue;
      s.v = add3(s.v, mul3(this.up, -this.g * STEP));
      s.v = mul3(s.v, 1 / (1 + ((0.5 * 1.225 * this.air * 1.1) / s.heavy) * len3(s.v) * STEP));
      s.p = add3(s.p, mul3(s.v, STEP));
      s.a += s.w * STEP;
      if (this.floor === null) continue;
      const deep = this.floor + 0.03 - dot3(s.p, this.up);
      if (deep > 0) {   // down it slides a little, and lies flat
        s.p = add3(s.p, mul3(this.up, deep));
        const into = dot3(s.v, this.up), along = sub3(s.v, mul3(this.up, into)), fast = len3(along);
        s.v = add3(mul3(along, fast > 1e-6 ? Math.max(0, fast - 0.6 * (this.g * STEP - Math.min(0, into))) / fast : 0), mul3(this.up, into < -3 ? -0.25 * into : 0));
        s.w *= 0.8;
        if (len3(s.v) < 1.2) s.down = Math.min(1, s.down + 4 * STEP);
      }
    }
    return this;
  }

  // One plate's axes: its length, its face, and across; tumbling, or once down, flat.
  axes(s) {
    const R = turn(O, s.about, s.a), x = turned(R, [1, 0, 0]), n = turned(R, [0, 1, 0]);
    if (!(s.down > 0)) return { x, n, z: cross3(x, n) };
    const e = unit3(cross3(this.up, Math.abs(this.up[0]) < 0.8 ? [1, 0, 0] : [0, 0, 1])), f = cross3(this.up, e), lies = add3(mul3(e, Math.cos(s.flat)), mul3(f, Math.sin(s.flat)));
    const face = unit3(add3(mul3(n, (1 - s.down) * (dot3(n, this.up) < 0 ? -1 : 1)), mul3(this.up, s.down + 1e-6))), way = add3(mul3(x, 1 - s.down), mul3(lies, s.down)), long = unit3(sub3(way, mul3(face, dot3(way, face))));
    return { x: long, n: face, z: cross3(long, face) };
  }
}

// How the fire of it goes. A fireball that swells and is gone, by the propellant there was to burn, the air there was to burn
// it in and how hard the tanks were struck; and a smoulder, while there is air. 0 to 1.
const fuel = (tonnes) => Math.min(1, Math.sqrt(Math.max(0, tonnes) / 8)), torn = (blow) => Math.min(1, Math.max(0, (blow - 6) / 18));
export const blaze = (age, tonnes, air, blow = 40) => (age < 0 ? 0 : fuel(tonnes) * torn(blow) * (0.3 + 0.7 * Math.min(1, air)) * Math.exp(-age / 0.7));
export const smoulder = (age, tonnes, air, blow = 40) => (age < 0 ? 0 : Math.min(1, age / 0.8) * (0.25 + 0.75 * fuel(tonnes)) * (0.35 + 0.65 * torn(blow)) * Math.min(1, air * 1.6) * Math.exp(-age / 55));
