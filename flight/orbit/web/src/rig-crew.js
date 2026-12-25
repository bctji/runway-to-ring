// rig-crew.js — the nine who work on the platform in the Gulf, as plain numbers: where each is and what they do. How many are in the craft, how long they
// have been running to it and how many went by the lifeboat is the core's to say (orbit_rig.h); this puts them on the deck so that it comes out even: about
// their work until there is something to come for; gathered at the door when a craft comes in to land or the great wave is on its way; and when one stands there, across the
// deck to its ladder, in a string, and up it one behind the other. No three.js here. MIT.
//
// Places are the platform's: [m along the way to the shore, m over the still sea, m to the right of that way]; a turn is rad from the first toward the last.

import { phaseAt } from './folk-shape.js';
import { seeded } from './fx-math.js';

export const NINE = 9;
export const CREW = { door: [-19, 40, 6], ahead: 10.2, left: 4.6, run: 5.2, climb: 1.4, setsOut: 0.6, round: 9, boat: 15, last: 13 };   // orbit_rig.h's and rig.cpp's, held equal by a test
const HEAD = [2.75, 2.7];     // m: how far in toward the craft its ladder leans, and how high it goes
const DECK = 40, UPPER = 33, GALLERY = 44.05, WALK = 1.35, HURRY = 2.6, APART = 0.95;   // m; m/s; m between two at the ladder's foot
const HOUSE = { gallery: [-15.9, GALLERY, 0], back: [-3.2, UPPER, 0] };   // where one goes in on another floor, to come out on the landing deck
const INSIDE = 7;             // s on its stairs
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const far = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const near = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// About their work: where, which way they face, what their arms do (folk-shape.js, pose); or two places they go to and fro between.
const WORK = [
  { at: [-20.6, DECK, 8.6], turn: 2.6, arms: 0.35 }, { at: [-21.9, DECK, 7.9], turn: -0.5, arms: 0 }, { from: [-24.5, DECK, -22], to: [-24.5, DECK, 1] }, { at: [-29, DECK, 26.4], turn: 1.6, arms: 0.9 },
  { at: [-16.3, GALLERY, -9.5], turn: Math.PI, arms: 0.3 }, { at: [-16.3, GALLERY, 11], turn: 2.8, arms: 0 }, { at: [14, UPPER, -19.2], turn: -1.5, arms: 2 }, { from: [0, UPPER, 23], to: [21, UPPER, 23] }, { at: [18.5, UPPER, -24.6], turn: -1.2, arms: 0 },
];
/** Where the i-th of them waits when there is something to come for: about the door, not in a row. */
export const waits = (i) => [CREW.door[0] - 0.9 - 1.15 * (i % 3) - 0.5 * seeded(i, 71), DECK, CREW.door[2] + (Math.floor(i / 3) - 1) * 1.5 + 0.7 * (seeded(i, 72) - 0.5)];

/** The ladder's foot beside a craft on the deck, and the way there from the door: craft: { at: [along, up, aside], turn }. */
export function ladder(craft) {
  const c = Math.cos(craft.turn), s = Math.sin(craft.turn), by = (x, z) => [craft.at[0] + x * c - z * s, DECK, craft.at[2] + x * s + z * c];
  const foot = by(CREW.ahead, -CREW.left), nose = by(20.5, 0), side = (p) => c * (p[2] - craft.at[2]) - s * (p[0] - craft.at[0]), over = (p) => side(foot) * side(p) < 0;
  // from: the way to it from a place: round the nose, where the craft lies between. On it one faces the craft's side
  return { foot, head: by(CREW.ahead, -CREW.left + HEAD[0]).map((v, c) => (c === 1 ? DECK + HEAD[1] : v)), from: (p) => (over(p) ? [p, by(13, 5), nose, foot] : [p, foot]), length: far(foot, CREW.door) + (over(CREW.door) ? CREW.round : 0), turn: craft.turn + Math.PI / 2 };
}
/** When the k-th of those who set out is at the ladder's foot, s after they set out. */
export const arrives = (k, length) => CREW.setsOut + length / CREW.run + CREW.climb * k;

/**
 * The lifeboat, s seconds after it let go with whoever was left: off its davit, out and down, and away over the water, whatever the water does. from: where it hung;
 * water: how high the sea is at (along, aside), m; carried: how far on the great wave has carried the water that is there. Its keel's middle, the way its bow points (rad), and how far that is up.
 */
export function boatAt(s, from, water, carried) {
  const g = 9.81, side = Math.sign(from[2]), out = 5.2, away = 3.4, deep = 0.75;   // m/s outward as it falls, and under its own screw; m of it in the water
  // the water it comes down on: it lies on that from then on, wherever the great wave takes it. So long it falls, by how low that water is
  const on = (z) => { let a = from[0]; for (let i = 0; i < 24; i++) a = from[0] + carried(a, z); return a; }, lies = (falls) => { const z = from[2] + side * (out * Math.min(s, falls) + away * Math.max(0, s - falls)), a = on(z); return [a, water(a, z) - deep, z]; };
  let falls = Math.sqrt((2 * from[1]) / g), p = lies(falls);
  for (let i = 0; i < 3; i++) { falls = Math.sqrt((2 * Math.max(1, from[1] - p[1])) / g); p = lies(falls); }
  if (s < falls) return { p: [from[0], from[1] - 0.5 * g * s * s, p[2]], turn: (side * Math.PI) / 2, up: -0.5 * smooth(0, falls, s), wet: 0 };
  const t = s - falls, settled = 1 - Math.exp(-2.2 * t), a = p[0];
  return {
    p: [from[0] + (a - from[0]) * settled, p[1] - 9 * t * Math.exp(-2.6 * t), p[2]], turn: (side * Math.PI) / 2, wet: t,   // under, and up again
    up: Math.atan2(water(a, p[2] + 3 * side) - water(a, p[2] - 3 * side), 6) * settled - 0.5 * (1 - settled), roll: Math.atan2(water(a + 1.5, p[2]) - water(a - 1.5, p[2]), 3) * settled,
  };
}

const line = (pts) => pts.slice(1).reduce((t, b, i) => t + far(pts[i], b), 0);
function back(pts, d) {   // d metres before the end of a way
  for (let i = pts.length - 1; i > 0; i--) { const l = far(pts[i - 1], pts[i]); if (d <= l || i === 1) { const f = l > 1e-6 ? Math.min(1, d / l) : 0; return { p: pts[i].map((v, c) => v + (pts[i - 1][c] - v) * f), turn: Math.atan2(pts[i][2] - pts[i - 1][2], pts[i][0] - pts[i - 1][0]) }; } d -= l; }
  return { p: pts[0], turn: 0 };
}

export class Nine {
  constructor() { this.who = Array.from({ length: NINE }, (_, i) => ({ p: [...(WORK[i].at || WORK[i].from)], turn: WORK[i].turn || 0, gone: 0, walked: 7 * seeded(i, 73), pace: 0, arms: 0, seen: true, way: null })); this.t = null; this.order = this.who.map((_, i) => i); }   // order: who is in first, who next

  // t: the flight's time, s. rig: the core's readouts (aboard, coming, boat, home); called: whether there is something to come for; craft: one that stands on the deck, or
  // null; look: a place to look at, or null. Everyone who is still on the platform: { p, turn, pace, phase, arms, tall }.
  at(t, rig, called, craft = null, look = null) {
    const dt = this.t === null ? 0 : t - this.t, jumped = this.t === null || dt < 0 || dt > 2, on = rig.coming > 0 && craft;
    this.t = t;
    const L = on ? ladder(craft) : null, off = Math.round(rig.aboard + rig.boat + rig.home), out = [];
    let before = -APART;       // m to go of whoever is before them: nobody passes, nor stands in another
    if (on && this.order.slice(off).some((i) => !this.who[i].way)) {   // they set out: the nearest will be first at the ladder
      this.first = off - Math.max(0, Math.floor((rig.coming - CREW.setsOut - L.length / CREW.run) / CREW.climb + 1e-6));   // whose turn was the first since then: whoever looks on later counts from there
      for (const i of this.order.slice(off)) { const w = this.who[i]; w.way = { pts: L.from(w.seen && Math.abs(w.p[1] - DECK) < 0.5 ? [...w.p] : waits(i)), from: rig.coming }; }
      this.order = [...this.order.slice(0, off), ...this.order.slice(off).sort((a, b) => line(this.who[a].way.pts) - line(this.who[b].way.pts))];
    }
    for (let j = off; j < NINE; j++) {
      const i = this.order[j], w = this.who[i], was = [...w.p];
      if (on) {
        // by the core's clock: in its turn at the ladder, and before that as near as those before it let it
        const k = Math.max(0, j - this.first), due = arrives(k, L.length), c = rig.coming, all = line(w.way.pts), start = Math.min(w.way.from + 0.18 * (j - off), due - 1), pace = Math.max(CREW.run, all / Math.max(1, due - start)), goal = Math.max(0, before + APART * smooth(0, 2.5, c - w.way.from), all - pace * Math.max(0, c - start)), left = Math.max(goal, (w.way.left ?? all) - (jumped ? 1e3 : 7.5 * dt));   // let by at last, one makes it up at a run
        w.way.left = left;
        before = c >= due ? -APART : left;   // on the ladder one is in nobody's way
        w.seen = true;
        if (c >= due) { const up = Math.min(1, (c - due) / CREW.climb); w.p = L.foot.map((v, c) => v + (L.head[c] - v) * 0.8 * up); w.turn = L.turn; w.pace = 0; w.arms = 2; }
        else { const q = back(w.way.pts, left); w.p = q.p; w.arms = 0; w.turn += near(q.turn, w.turn) * Math.min(1, dt * 9); }
      } else {
        w.way = null;
        const job = WORK[i], home = job.at || job.from, floor = home[1], target = called ? waits(i) : home;
        if (jumped) { w.p = [...target]; w.seen = true; w.gone = 0; }
        else if (called && Math.abs(w.p[1] - DECK) > 0.5) {   // on another floor: to the house, down its stairs, and out of the door
          const door = [floor === GALLERY ? HOUSE.gallery[0] : HOUSE.back[0], floor, w.p[2]];
          if (w.seen) { this.go(w, door, HURRY, dt); if (far(w.p, door) < 0.2) { w.seen = false; w.gone = t; } } else if (t - w.gone > INSIDE + 0.8 * (i % 4)) { w.p = [...CREW.door]; w.seen = true; }
        } else if (!called && floor !== DECK && Math.abs(w.p[1] - floor) > 0.5) {
          if (w.seen) { this.go(w, CREW.door, WALK, dt); if (far(w.p, CREW.door) < 0.3) { w.seen = false; w.gone = t; } } else if (t - w.gone > INSIDE + 0.8 * (i % 4)) { w.p = [...home]; w.seen = true; }
        } else if (!called && job.to) {   // to and fro
          const l = far(job.from, job.to), d = (WALK * t + 11 * i) % (2 * l), f = (d < l ? d : 2 * l - d) / l, q = job.from.map((v, c) => v + (job.to[c] - v) * f);
          this.go(w, q, 2.2 * WALK, dt);
        } else this.go(w, target, called ? HURRY : WALK, dt);
        w.arms = called || w.pace > 0.3 || job.arms === undefined ? 0 : job.arms;
      }
      const moved = far(w.p, was), pace = dt > 0 && !jumped ? moved / dt : 0;
      w.pace += (Math.min(pace, 7) - w.pace) * Math.min(1, dt * 8);
      w.walked += jumped ? 0 : moved;
      if (!on) { const want = moved > 1e-4 && w.pace > 0.2 ? Math.atan2(w.p[2] - was[2], w.p[0] - was[0]) : look && called ? Math.atan2(look[2] - w.p[2], look[0] - w.p[0]) : WORK[i].turn ?? w.turn; w.turn += near(want, w.turn) * (jumped ? 1 : Math.min(1, dt * 4)); }
      if (w.seen) out.push({ i, p: w.p, turn: w.turn, pace: w.pace < 0.08 ? 0 : w.pace, phase: phaseAt(w.walked, Math.max(w.pace, 0.5)) + 6.28 * seeded(i, 74), arms: w.arms, tall: 0.95 + 0.1 * seeded(i, 75) });
    }
    return out;
  }

  go(w, to, pace, dt) { const d = far(w.p, to), s = pace * dt * smooth(0, 0.5, d + 0.15); w.p = d <= s || d < 0.02 ? [to[0], w.p[1], to[2]] : [w.p[0] + ((to[0] - w.p[0]) * s) / d, w.p[1], w.p[2] + ((to[2] - w.p[2]) * s) / d]; }
}
