// score-near.js — music for coming nearer: a note each time the way to a place is halved, on chords that want to go home; and home, once, when one is there and still.
// Pure: no browser, no audio; the same flight, the same music. score-play.js plays it, unless music has been put off. MIT.
//
// Nothing here goes by a clock. Far off, the notes are minutes apart and alone; the nearer, the sooner the next one comes, for the way is halved the sooner, and the more there is of each: one
// note, then two, then three. So one hears how near one is without looking, and it cannot go round and round: a mark is passed once on a way. Short of the place it stops, on a chord that
// hangs, and leaves the rest to the place: a landing, a docking, are silent. Only then, when the echo has gone, does it come home, however long ago it left. A sight is not a home: the drive
// stopped above the air, or the pass with all the mountains lying there, opens on another chord, and says no more.
//
// It is in the bells' tuning, as the score is (score.js), and leaves out whatever would be drowned (score-play.js, Conductor): a note half heard is a noise.

import { RE, dot, siteAxes } from './frames.js';
import { CHORDS, Composer, LOWEST } from './score.js';
import { GULF } from './sea-level.js';
import { RANGE_AT } from './sound-range.js';

// The places. from, until: m, the first mark and the last, each half as far as the one before; out: m, how far one must have been for there to be another way in; came: m, and how
// much further off than where one comes to rest for that to be a homecoming; path: the chords on the way, and the last hangs; lat, lon, up: where it is, m over the sphere, if not on the runway (home) or wherever the core has it (the Ring, the pass).
export const PLACES = {
  home: { from: 1024e3, until: 8e3, out: 40e3, came: 5e3, path: ['Em', 'C', 'Am', 'D'] },
  ring: { from: 2048e3, until: 500, out: 20e3, came: 1e3, path: ['Em', 'Bm', 'C', 'Am', 'D'] },   // from its middle: its port is 370 m from there, its floor further
  gulf: { from: 256e3, until: 1e3, out: 20e3, came: 2e3, path: ['Am', 'Em', 'D'], lat: GULF.lat, lon: GULF.lon, up: 40 },
  pass: { from: 512e3, until: 2e3, out: 15e3, came: 10e3, path: ['Bm', 'Em', 'Am', 'D'], lat: RANGE_AT.lat, lon: RANGE_AT.lon },   // the highest place of the Way through the mountains, by the core (survey)
};
const mark = (p, j) => p.from / 2 ** j;
export const marks = (p) => Math.round(Math.log2(p.from / p.until)) + 1;

// One look at a place, d m off. q: what is kept of it, {} at first. Returns the mark one has just come within, or -1. A place seen for the first time, or from somewhere else all at once, is
// neared from there on.
export function nearer(p, q, d) {
  if (!(d >= 0) || !Number.isFinite(d)) { q.last = NaN; return -1; }
  const within = (x) => Math.max(0, Math.ceil(Math.log2(p.from / Math.max(1, x))));   // the first mark no further than x
  if (!(q.last >= 0) || d < q.last / 4 - 50 || d > 4 * q.last + 3000) { q.next = within(d / 1.5); q.far = d; }
  q.last = d;
  q.far = Math.max(q.far, d);
  if (d > p.out) q.next = Math.min(q.next, within(d / 1.5));
  let now = -1;
  while (q.next < marks(p) && d <= mark(p, q.next)) now = q.next++;
  return now;
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export class Nearing {
  // site: { lat, lon } of the start, whose axes the core's places are told in.
  constructor(site, seed = 0x2e1f) {
    this.seed = seed;
    this.site = siteAxes(site.lat, site.lon);
    this.at = { home: [0, 0, 0], ring: [0, 0, 0], gulf: this.sited(PLACES.gulf, 0, 0, PLACES.gulf.up), pass: [NaN, NaN, NaN] };
    this.due = { what: '', place: '', mark: -1, seconds: 0, pan: 0 };
    this.again();
  }

  // Where something is that lies x m east and y north of a place's lat and lon, `up` m over the sphere: site axes, m.
  sited(p, x, y, up) {
    const P = siteAxes(p.lat, p.lon), a = x / RE, b = y / RE, z = Math.sqrt(1 - a * a - b * b), e = [0, 1, 2].map((k) => (RE + up) * (P.up[k] * z + P.east[k] * a + P.north[k] * b));
    return [dot(e, this.site.east), dot(e, this.site.north), dot(e, this.site.up) - RE];
  }
  // The mountains' pass, from the Way the core has through them (sound-range.js, Range), or null where it has none.
  survey(range) { if (range) this.at.pass = this.sited(PLACES.pass, ...range.top()); }

  again() {
    this.composer = new Composer(this.seed);
    this.top = 0;
    this.kept = {};
    for (const name of Object.keys(PLACES)) this.kept[name] = { last: NaN, next: 0, far: 0 };
    this.space = 0;            // 1 with the drive on above the air; 2 once it has stopped there
    this.cut = 0;
    this.over = 0;             // s that what waits will still wait
    this.what = this.where = '';
  }

  // Each frame of the flight. s: the core's readouts; x: the score's (moodOf); dt: s of flight; rate: the clock's; view: the camera's matrixWorldInverse, or null. Returns what is due, or null: { what: 'mark', 'home' or 'open',
  // place, mark, seconds: until the next mark by the ear's clock, as one goes, pan }. A mark that cannot be used is gone; the other two are due for twenty seconds, or until `done`.
  frame(s, x, dt, view, rate = 1) {
    const due = this.due, down = s.onGround > 0.5, alt = s.alt;
    due.what = '';
    this.at.ring[0] = s.ringE; this.at.ring[1] = s.ringN; this.at.ring[2] = s.ringU;
    let best = Infinity;
    for (const name in PLACES) {
      const p = PLACES[name], q = this.kept[name], o = this.at[name], E = o[0] - s.siteE, N = o[1] - s.siteN, U = o[2] - s.siteU, d = Math.hypot(E, N, U), was = q.last;
      const goes = name === 'ring' ? alt > 80e3 : name === 'home' ? alt < 130e3 && s.peri < 60e3 : alt < 40e3;   // over the mountains in orbit one is not on the way to them
      const now = nearer(p, q, goes ? d : NaN);
      if (now >= 0 && d < best) {
        best = d;
        due.what = 'mark'; due.place = name; due.mark = now;
        const pace = was > d && dt > 0 ? (was - d) / dt : 0;
        due.seconds = pace > 0 ? d / 2 / pace / Math.max(1, rate) : Infinity;
        due.pan = view && d > 0 ? clamp((0.7 * (view[0] * E + view[4] * U - view[8] * N)) / d, -0.7, 0.7) : 0;
      }
      // there, and still for long enough that the echo has gone (on the Ring the deck's or the floor's rest, or the port's hold)
      const here = name === 'home' ? down && d < 9000 : name === 'gulf' ? x.onRig && d < 400 : name === 'ring' ? x.onRing : false;
      if (here && x.still > 5 && q.far - d > p.came) { q.far = d; this.waits('home', name); }
      if (name === 'pass' && q.far - d > p.came && Math.hypot(E, N) < 900 && -U > 30 && -U < 1500) { q.far = d; this.waits('open', name); }
    }
    // the drive stopped above the air for the first time since the ground: it has to have been on up there, and not for the last of the way to the Ring
    if (down || alt < 3000) this.space = 0; else if (this.space === 0 && alt > 100e3 && s.throttle > 0.02 && s.ringRange > 20e3) this.space = 1;
    if (this.space === 1 && alt > 100e3) { this.cut = s.throttle > 0.02 ? 0 : this.cut + dt; if (this.cut > 3.5) { this.space = 2; this.waits('open', ''); } }
    if (this.over > 0) { this.over -= dt; due.what = this.what; due.place = this.where; due.pan = 0; }
    return due.what ? due : null;
  }
  // A homecoming or an opening waits for a while until there is silence for it; done, once it has been played.
  waits(what, where) { this.what = what; this.where = where; this.over = 20; }
  done() { this.over = 0; }

  // What is played: a list of { voice, at, hz, long, loud, pan } as the composer's bars are. on: the chord the score is on, if it plays: then one takes from that, and adds only what rings.
  notes(due, on = '') {
    const C = this.composer, r = C.r, out = [];
    if (due.what !== 'mark') {
      const name = due.what === 'home' ? 'G' : 'C', tones = CHORDS[name], long = due.what === 'home' ? 11 : 9;
      let low = LOWEST * tones[0];
      while (low > 84) low /= 2;
      out.push({ voice: 'low', at: 0, hz: low, long, loud: 0.7, pan: 0 });
      C.lead(tones, 3).forEach((hz, v) => out.push({ voice: 'pad', at: 0.7 * v * (0.6 + 0.4 * r()), hz, long: long - 0.5 * v, loud: 0.95 - 0.1 * v, pan: [-0.35, 0.4, 0.05][v] }));
      if (due.what === 'home') { C.figure = C.invent(); C.say(out, tones.slice(0, 3), long); }   // and it ends on the chord itself, not on its ninth
      else {   // up through the chord, and out at the top of it on its ninth
        const up = [3, 1, 2].map((k) => tones[k]).sort((a, b) => a - b);
        [...up.map((t) => 8 * LOWEST * t), 16 * LOWEST * (9 / 8)].forEach((hz, k) => out.push({ voice: 'glass', at: 1.6 + 0.62 * k + 0.12 * r(), hz, long: 3.4, loud: 0.62 + 0.06 * k, pan: 0.5 * (k % 2 ? 1 : -1) }));
      }
      this.top = 0;
      return out;
    }
    const p = PLACES[due.place], n = marks(p), deep = due.mark / (n - 1), name = on || p.path[Math.min(p.path.length - 1, Math.floor((due.mark * p.path.length) / n))], tones = CHORDS[name], long = clamp(0.8 * due.seconds, 2.4, 10);
    if (!on) {
      let low = LOWEST * tones[0];
      while (low > 84) low /= 2;
      out.push({ voice: 'low', at: 0, hz: low, long, loud: 0.22 + 0.3 * deep, pan: 0 });
      C.lead(tones, deep > 0.5 ? 2 : 1).forEach((hz, v) => out.push({ voice: 'pad', at: 0.3 * v, hz, long, loud: 0.55 + 0.35 * deep - 0.1 * v, pan: v ? 0.4 : -0.35 }));
    }
    // what rings: a note or two of the chord, a step or so over where the last one was, from the side the place is on
    for (let k = 0, many = 1 + Math.floor(2.99 * deep); k < many; k++) {
      const to = this.top ? this.top * 2 ** (r() < 0.72 ? 0.24 : -0.2) : 8 * LOWEST;
      let hz = 0, cost = Infinity;
      for (const t of tones) for (let q = 4 * LOWEST * t; q < 1500; q *= 2) { const c = Math.abs(Math.log2(q / to)) + (q === this.top ? 1 : 0); if (q > 330 && c < cost) { cost = c; hz = q; } }
      this.top = hz;
      out.push({ voice: 'glass', at: 0.25 + 0.55 * k + 0.1 * r(), hz, long: 3.2, loud: 0.7 - 0.08 * k, pan: due.pan });
    }
    if (this.top > 1100) this.top /= 2;
    return out;
  }
}
