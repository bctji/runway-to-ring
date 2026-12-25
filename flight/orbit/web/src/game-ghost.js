// game-ghost.js — a lap kept, and flown again beside the craft, without a browser: where the craft was over the Ring's floor twice a second (how far
// round, how far from the middle, how high, and which way it lay), packed into whole numbers so that the best lap of a job is some ten kilobytes in the
// browser's storage; where it was at any moment between; how far ahead of it the craft is now, in seconds, at the same way round; and where that is in
// the picture, from the floor under the craft itself. The tape (replay.js) keeps fifty seconds, and a lap is longer: so this keeps its own, and only what
// a ghost needs. It is drawn by game-ghost-view.js, and game-log.js flies it. MIT.

import { RING } from './core.js';
import { add, cross, scale } from './frames.js';

export const EVERY = 0.5;                       // s between two marks
export const LONGEST = 900;                     // s: a lap slower than this is not kept
const ROUND = 2 * Math.PI * RING.floor, D = Math.PI / 180;
const FIELDS = 7, TENTHS = [10, 10, 10, 10, 10, 10, 10000];   // along, across, up (m); heading, pitch, bank (degrees); rounds flown: kept to a tenth, and the rounds to a ten-thousandth
const wrapDeg = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
const wrapM = (a) => ((((a + ROUND / 2) % ROUND) + ROUND) % ROUND) - ROUND / 2;

// A lap as it is flown: mark(t, ...) each frame, kept when it is time. t: s since the job began; d: the deck's readouts (sectorS, c, height, heading);
// ra: the Ring's air's (pitch, bank); rounds: how much of the way round is flown.
export class Lap {
  constructor(marks = []) { this.marks = marks; }
  get t() { return (this.marks.length - 1) * EVERY; }
  mark(t, d, ra, rounds) {
    while (this.marks.length * EVERY <= t + 1e-9 && this.marks.length * EVERY <= LONGEST) this.marks.push([d.sectorS, d.c, d.height, d.heading, ra.pitch, ra.bank, rounds]);
  }

  // Where it was t s in: the same seven numbers, between two marks; null before it began or after it was round.
  at(t) {
    const i = Math.floor(t / EVERY), a = this.marks[i], b = this.marks[i + 1];
    if (!(t >= 0) || !a || !b) return null;
    const u = t / EVERY - i;
    return a.map((v, k) => (k === 0 ? v + wrapM(b[k] - v) * u : k >= 3 && k <= 5 ? v + wrapDeg(b[k] - v) * u : v + (b[k] - v) * u));
  }

  // When it had flown so much of the way round, s; null if it never did.
  when(rounds) {
    const m = this.marks;
    let lo = 0, hi = m.length - 1;
    if (!m.length || m[hi][6] < rounds) return null;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (m[mid][6] < rounds) lo = mid; else hi = mid; }
    const span = m[hi][6] - m[lo][6];
    return (lo + (span > 0 ? (rounds - m[lo][6]) / span : 0)) * EVERY;
  }
}

// How far ahead of the ghost the craft is, s: over nought, ahead. t: s since the job began; rounds: of the way round. null where the ghost never came.
export function ahead(ghost, t, rounds) {
  const when = ghost.when(rounds);
  return when === null ? null : when - t;
}

// As it is kept: { n, v }: whole numbers, each mark's change from the one before, which are small.
export function packed(lap) {
  const v = [];
  lap.marks.forEach((m, i) => m.forEach((x, k) => v.push(Math.round(x * TENTHS[k]) - (i ? Math.round(lap.marks[i - 1][k] * TENTHS[k]) : 0))));
  return { n: lap.marks.length, v };
}
// And read again: a Lap, or null for anything that is not one.
export function unpacked(kept) {
  if (!kept || !Number.isInteger(kept.n) || kept.n < 2 || kept.n > LONGEST / EVERY + 1 || !Array.isArray(kept.v) || kept.v.length !== kept.n * FIELDS || !kept.v.every(Number.isInteger)) return null;
  const marks = [], sum = Array(FIELDS).fill(0);
  for (let i = 0; i < kept.n; i++) marks.push(sum.map((_, k) => (sum[k] += kept.v[i * FIELDS + k]) / TENTHS[k]));
  return new Lap(marks);
}

export const keyOf = (id) => `runway-to-ring.ghost.${id}`;
export function loadGhost(storage, id) {
  try { return unpacked(JSON.parse(storage().getItem(keyOf(id)) || 'null')); } catch { return null; }
}
// true if it is kept; a page that may keep nothing flies on without one.
export function keepGhost(storage, id, lap) {
  try { storage().setItem(keyOf(id), JSON.stringify(packed(lap))); return true; } catch { return false; }
}

// Where a mark is in the picture, and how it lies there: { at, fwd, up }, the site's axes. f: the floor under the craft itself (ring-fly.js, floorOf, at the
// craft's place P), and along: how far round the craft is, m, as the mark's first number is. The mark is so much further round the same wheel.
export function poseOf(mark, f, along, P) {
  const [s, c, h, heading, pitch, bank] = mark, th = wrapM(s - along) / RING.floor;
  // the floor's own ways there: turned about the axis by the angle between; spinward is the way the floor moves
  const out = add(scale(f.up, -Math.cos(th)), scale(f.spin, Math.sin(th))), spin = add(scale(f.spin, Math.cos(th)), scale(f.up, Math.sin(th))), up = scale(out, -1);
  const centre = add(P, add(scale(f.up, RING.floor - f.h), scale(f.axis, -f.c)));   // the wheel's middle, on its axis, in the craft's own plane
  const level = add(scale(spin, Math.cos(heading * D)), scale(f.axis, Math.sin(heading * D)));
  const fwd = add(scale(level, Math.cos(pitch * D)), scale(up, Math.sin(pitch * D))), top = add(scale(up, Math.cos(pitch * D)), scale(level, -Math.sin(pitch * D)));
  const right = cross(fwd, top);
  return { at: add(centre, add(scale(out, RING.floor - h), scale(f.axis, c))), fwd, up: add(scale(top, Math.cos(bank * D)), scale(right, Math.sin(bank * D))) };
}
