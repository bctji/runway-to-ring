// autoland-way.js — what the autoland has solved, for the page to show, without a browser: the rest of the way from where the
// craft is to the touch (orbit_autoland.h, oc_autoland_way), solved again a few times a second and flown until the next; the ways
// before it, for as long as it takes to see that it changed its mind; marks along it for the seconds still to come; the touch it
// foresees; and who holds the craft up on the way, the wings, the drive or the small thrusters. autoland-panel.js and
// autoland-path.js draw them. MIT.

const round = Math.round, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// orbit_autoland.h's readouts for it, after those of autoland-hud.js; and a row of the way, OC_AL_WAY_*
export const SOLVER_OUT = [
  'upAir', 'upDrive', 'upRcs', 'backAir', 'backDrive', 'backRcs', 'turnAir', 'solveN', 'solveAge', 'solveState', 'solveMoved', 'touchT', 'touchS', 'touchC', 'touchSink', 'touchSpread',
];
export const WAY = ['t', 's', 'h', 'c', 'speed', 'pitch'], WAY_NODES = 32;
export const SV = { none: 0, solved: 1, held: 2 };

// The way as the core has it now: rows { t: s from now, s: m of floor to the pad, h: m over the floor, c: m across, speed, pitch }, from the
// craft to the touch. None where the core has no such thing, or nothing solved.
export function readWay(core) {
  if (core.madeWay) return core.madeWay;   // a made-up flight's (test/rehearsal.mjs)
  const m = core.m;
  if (!m || typeof m._oc_autoland_way !== 'function') return [];
  const at = m._oc_autoland_way() / 8, heap = m.HEAPF64, n = m._oc_autoland_way_len() / WAY.length, rows = [];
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

  // A frame's look: whether a new way has been taken up since the last. al: the autoland's readouts, t: the flight's clock.
  see(core, al, t) {
    if (!(al.solveN > 0) || t < this.t) this.clear();
    this.t = t;
    if (!(al.solveN > 0)) return false;
    const n = round(al.solveN);
    if (n === this.n) return false;
    const rows = readWay(core).map((r) => ({ ...r, at: t + r.t }));
    if (rows.length < 2) return false;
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

// The marks of the seconds to come: where the craft will be at every second (or `every` of them) of the flight's clock until the touch.
// They crowd together as it slows.
export function beads(way, t, every = 2) {
  const end = way.rows[way.rows.length - 1].at, out = [];
  for (let k = Math.floor(t / every) + 1; k * every < end - 0.2 && out.length < 90; k++) out.push(on(way, k * every));
  return out;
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

// Kept by place, every so many metres of the way, for a picture of how it went from the one to the other.
export const HELD_EVERY_M = 12;
export class HeldBy {
  constructor() { this.clear(); }

  clear() { this.at = []; }

  see(al) {
    const h = held(al), last = this.at[this.at.length - 1];
    if (last && al.toGo > last.s + 300) this.clear();       // round again
    if (h && (!this.at.length || al.toGo <= this.at[this.at.length - 1].s - HELD_EVERY_M)) this.at.push({ s: al.toGo, air: h.air, drive: h.drive, rcs: h.rcs });
  }
}

// How surely the touch is foreseen: a word for its spread, m.
export const surely = (m) => (m < 0.35 ? 'to the hand' : m < 1.2 ? 'to a stride' : m < 5 ? 'on the mark' : 'on the pad');
export const barOf = (v) => clamp(v, 0, 1);
