// autoland-way.js — what the autoland has solved, for the page to show, without a browser: the rest of the way from where the
// craft is to the touch (orbit_autoland.h, oc_autoland_way), solved again a few times a second and flown until the next; the ways
// before it, for as long as it takes to see that it changed its mind; who holds the craft up on the way, the wings, the drive or the
// small thrusters; and once it is down, what it had foreseen at the start of the way against what came. autoland-panel.js and
// autoland-solved.js draw them. MIT.

import { AL_PH } from './autoland-hud.js';
import { fmtDistance } from './hud.js';

const round = Math.round, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// A row of the way, OC_AL_WAY_* of orbit_autoland.h, whose readouts for it are in autoland-hud.js; and how the last solving went, OC_AL_SV_*
export const WAY = ['t', 's', 'h', 'c', 'speed', 'pitch'], WAY_NODES = 32;
export const SV = { none: 0, solved: 1, held: 2 };

// The way as the core has it now: rows { t: s from now, s: m of floor to the pad, h: m over the floor, c: m across, speed, pitch }, from the
// craft to the touch, or waved off to the hover it stops in. None where nothing is solved.
export function readWay(core) {
  const m = core.m, at = m._oc_autoland_way() / 8, heap = m.HEAPF64, n = m._oc_autoland_way_len() / WAY.length, rows = [];
  for (let i = 0; i < n && heap[at + i * WAY.length] >= 0; i++) rows.push(Object.fromEntries(WAY.map((k, j) => [k, heap[at + i * WAY.length + j]])));
  return rows;
}

// Where a way has the craft at a moment of the flight's clock: read off a smooth curve through its rows (each row's own two neighbours
// give its slope), so that a line drawn along it bends as the craft will.
export function on(way, t) {
  const { rows } = way, n = rows.length;
  if (!n) return null;
  if (n === 1 || t <= rows[0].at) return rows[0];
  if (t >= rows[n - 1].at) return rows[n - 1];
  let i = 0;
  while (i < n - 2 && rows[i + 1].at <= t) i++;
  const a = rows[i], b = rows[i + 1], w = b.at - a.at, f = (t - a.at) / w, p = rows[Math.max(0, i - 1)], q = rows[Math.min(n - 1, i + 2)];
  const f2 = f * f, f3 = f2 * f, out = { at: t };
  for (const k of ['s', 'h', 'c', 'speed', 'pitch']) {
    const ma = i ? (b[k] - p[k]) / (b.at - p.at) : (b[k] - a[k]) / w, mb = i < n - 2 ? (q[k] - a[k]) / (q.at - a.at) : (b[k] - a[k]) / w;
    out[k] = (2 * f3 - 3 * f2 + 1) * a[k] + (f3 - 2 * f2 + f) * w * ma + (3 * f2 - 2 * f3) * b[k] + (f3 - f2) * w * mb;
  }
  return out;
}

// The ways solved, the last first. Times are the flight's own, so a mark along one stands still in the world while it is flown.
export const FADE_S = 2.2, KEEP = 7;
export class Ways {
  constructor() { this.clear(); }

  clear() { this.kept = []; this.n = 0; this.t = -Infinity; }

  // A frame's look: whether a new way has been taken up since the last. al: the autoland's readouts; t: the flight's clock; read: gives
  // the way there is now (readWay of the core, or a tape's of a landing seen again).
  see(al, t, read) {
    if (!(al.solveN > 0) || t < this.t) this.clear();
    this.t = t;
    if (!(al.solveN > 0)) return false;
    const n = round(al.solveN);
    if (n === this.n) return false;
    const rows = read().map((r) => ({ ...r, at: t + r.t }));
    if (round(al.phase) < AL_PH.final) rows.shift();        // still falling out to the fix, which is the next: from here to there is no road, but a coast round the wheel
    if (rows.length < 2) { this.clear(); return false; }
    this.n = n;
    if (this.kept[0]) this.kept[0].left = t;                // superseded now: it fades from here
    this.kept.unshift({ n, taken: t, left: null, rows, moved: al.solveMoved || 0 });
    this.kept.length = Math.min(this.kept.length, KEEP);
    return true;
  }

  get way() { return this.kept[0] || null; }

  // The ways given up, each with how much of it is still to be seen, 1 to 0.
  ghosts(t) { return this.kept.slice(1).map((way) => ({ way, share: 1 - (t - way.left) / FADE_S })).filter((g) => g.share > 0 && g.share <= 1); }
}

// n + 1 places evenly in time along a way, from now to its end.
export function along(way, t, n) {
  const end = way.rows[way.rows.length - 1].at, from = Math.min(Math.max(t, way.rows[0].at), end);
  return Array.from({ length: n + 1 }, (_, i) => on(way, from + ((end - from) * i) / n));
}

// ---- who has the craft -----------------------------------------------------------------------------------------------------
// The shares of what holds it up, toward the Ring's axis: the air's on its wings, the drive's, the small thrusters'; and of what slows it.
// Each 0 to 1 and one together; null where there is nothing to share (it falls free) or the core does not say.
function shared(air, drive, rcs, least) {
  const p = [air, drive, rcs].map((v) => Math.max(0, v || 0)), all = p[0] + p[1] + p[2];
  return air === undefined || all < least ? null : { air: p[0] / all, drive: p[1] / all, rcs: p[2] / all, all };
}
export const held = (al) => shared(al.upAir, al.upDrive, al.upRcs, 0.15);
export const slowed = (al) => shared(al.backAir, al.backDrive, al.backRcs, 0.08);

// In words, for whoever has never seen it: what is holding it up now.
export function heldText(h) {
  if (!h) return 'nothing: it falls free';
  const all = [['the drive', h.drive], ['the wings', h.air], ['the small thrusters', h.rcs]].sort((a, b) => b[1] - a[1]), [a, b] = all;
  if (a[1] > 0.93) return `${a[0]}, alone`;
  if (a[1] - b[1] < 0.1) return `${a[0]} and ${b[0]}, half each`;
  return `${a[0]}, and ${b[0]} ${b[1] > 0.29 ? 'a third' : b[1] > 0.2 ? 'a quarter' : 'a little'}`;
}

// Kept by the flight's clock from the fix on, or from wherever the autoland took it up, for a picture of how it went from the one to the
// other: by the clock and not by the place, for nearly all of that is in the last few hundred metres.
export const HELD_EVERY_S = 0.25, HELD_MOST = 1000;
export class HeldBy {
  constructor() { this.clear(); }

  clear() { this.at = []; }

  see(al, t) {
    if (this.at.length && t < this.at[this.at.length - 1].t) this.clear();   // another flight
    const h = held(al), last = this.at[this.at.length - 1];
    if (!h || round(al.phase) < AL_PH.final || round(al.phase) === AL_PH.landed || (last && t - last.t < HELD_EVERY_S - 1e-6)) return;
    this.at.push({ t, s: al.toGo, air: h.air, drive: h.drive, rcs: h.rcs });
    if (this.at.length > HELD_MOST) this.at.shift();
  }
}

// How it went, in a sentence: from where to where the wings had more than half of the craft, and what had it then.
export function story(at) {
  const wings = at.filter((p) => p.air > 0.5);
  if (wings.length < 8) return 'The drive held it up all the way down';
  return `The wings carried it from ${fmtDistance(wings[0].s)} out to ${fmtDistance(Math.max(0, wings[wings.length - 1].s))}, and the drive set it down`;
}

// ---- foreseen, and as it came ---------------------------------------------------------------------------------------------------
// The first touch the autoland foresaw as it began down the way, to be held to once it is down; and how often it has solved the way.
// A person's hands on the craft, or a wave-off, and that landing is not to be: what it foresees after is the one it is held to.
export class Foretold {
  constructor() { this.clear(); }

  clear() { this.first = null; this.n = 0; }

  see(al, t) {
    const phase = round(al.phase);
    this.n = Math.max(this.n, round(al.solveN || 0));
    if (phase === AL_PH.waveoff) this.first = null;
    if (!this.first && phase >= AL_PH.final && phase <= AL_PH.descend && al.touchT > 0) this.first = { t, s: al.toGo, in: al.touchT, sink: al.touchSink, off: Math.hypot(al.touchS, al.touchC) };
  }

  // Once down, d the deck's readouts of the touch: what was foreseen, what came, and who had held it up. Null where nothing was foreseen.
  result(al, d, heldBy) {
    if (!this.first) return null;
    const { first } = this, at = heldBy.at.slice();
    return { first, came: { in: d.tdT - first.t, sink: d.tdSink, off: d.tdOff }, n: this.n, used: al.propUsed, at, end: d.tdT, say: story(at) };
  }
}

// How often the way has been solved, beside the word SOLVED on the instrument: "276×", for a bare 276 there was a number of nobody knew what.
export const solvedTimes = (n) => `${Math.round(n)}×`;
