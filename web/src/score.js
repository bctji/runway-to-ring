// score.js — a quiet score, composed as the flight goes: what is played, as numbers. No tune is written down anywhere: chords follow
// one another by their kinship, their notes move as little as they can, and over them now and then a short figure, made
// up afresh for each part of the flight, is said, answered and left alone. Pure: no browser, no audio; the same flight, the same
// music. score-play.js plays it; score-view.js has its switch. MIT.
//
// It knows where the flight is (moodOf) and gets out of the way. On the runway it waits. Through the take-off and the thick air it
// is silent: nothing would be heard of it, and nothing should be. As the roar dies away with the air it comes up in its place, with a pulse, and
// goes on until the drive stops; then, in orbit, it is wide and slow. Near the Ring it hangs on chords that want to go home and do
// not, until the craft is at the port: then they do. Down into the Ring's air, or onto the runway, it says nothing, for that is the
// craft's and the place's to be heard in; and when the drive has stopped and the echo has gone, it comes home once more, softly.
//
// Its scale is the bells' (sound-ring.js, BELLS): the same G and whole ratios over it, so that a bell heard across the band is
// always in tune with whatever is playing.

import { rng } from './sound-beds.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (v) => (Number.isFinite(v) ? v : 0);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const LOWEST = 49;            // Hz, a G: the lowest bell's (196) is two octaves over it
// Each chord's notes over G, in just ratios: its root, its fifth, the one that colours it (its third, or what hangs in its place) and one more.
// A stands a comma lower in the minor chord on it, to be in tune there.
export const CHORDS = {
  G: [1, 3 / 2, 5 / 4, 9 / 8],
  C: [4 / 3, 1, 5 / 3, 5 / 4],
  Em: [5 / 3, 5 / 4, 1, 3 / 2],
  D: [3 / 2, 9 / 8, 1, 3 / 2],            // hung: a fourth where its third would be
  Am: [10 / 9, 5 / 3, 4 / 3, 1],
  Bm: [5 / 4, 15 / 8, 3 / 2, 9 / 8],
};
// What likes to follow what, and how much.
const NEXT = { G: { C: 3, Em: 3, Bm: 2, D: 1, Am: 1 }, C: { G: 3, Am: 2, D: 2, Em: 1 }, Em: { C: 3, Bm: 2, G: 1, Am: 1, D: 1 }, D: { G: 3, Em: 2, C: 1, Am: 1 }, Am: { D: 2, C: 1, Em: 1, G: 1 }, Bm: { C: 2, Em: 2, G: 1 } };

// The parts of a flight. level: how loud, of the loudest it is ever played; chords: which it moves among; bar: s, a chord's length, from and to;
// pad: held notes; glass: how often the figure is said, 0..1; low: the lowest note's strength; bright: how open, 0..1; pulse: 1 where it has one.
// home: it begins at rest, on G.
export const MOODS = {
  none: { level: 0 },
  wait: { level: 0.55, chords: ['G', 'C', 'Em'], bar: [9, 12], pad: 2, glass: 0.45, low: 0.4, bright: 0.4 },
  climb: { level: 1, chords: ['Em', 'C', 'G', 'D'], bar: [5.6, 5.6], pad: 3, glass: 0.2, low: 1, bright: 0.8, pulse: 1 },
  orbit: { level: 0.8, chords: ['G', 'Bm', 'C', 'Em', 'Am'], bar: [11, 16], pad: 3, glass: 0.5, low: 0.55, bright: 0.6, home: true },
  near: { level: 0.7, chords: ['D', 'Am', 'C'], bar: [8, 11], pad: 2, glass: 0.4, low: 0.7, bright: 0.4 },
  home: { level: 0.7, chords: ['G', 'C', 'Em'], bar: [10, 14], pad: 3, glass: 0.45, low: 0.5, bright: 0.5, home: true },
  entry: { level: 0.75, chords: ['Em', 'C', 'Bm'], bar: [9, 12], pad: 2, glass: 0, low: 1, bright: 0.25 },
  glide: { level: 0.55, chords: ['C', 'G', 'Am', 'D'], bar: [9, 12], pad: 2, glass: 0.3, low: 0.4, bright: 0.5 },
  walk: { level: 0.45, chords: ['G', 'C', 'Em', 'Am'], bar: [12, 18], pad: 2, glass: 0.6, low: 0.2, bright: 0.45, home: true },
};

export const WAVE = 170;             // s before the great wave's crest, and after it, that there is no music

// Where the flight is, for the score: { mood, amount: 0..1 of its level }. s: the core's readouts; x: { dock, deck, autoland, tv (their
// readouts or null), air (ring-air.js's, or null), aside: m along the Ring's axis from its plane, walking, breath (a walker's, 1 with none about), still:
// s since the craft last came to rest or touched down, flown: whether it has left the ground, way: 1 going up, -1 coming down, as last it clearly did,
// wave: s until the Gulf's great wave has its crest here, or since, Infinity with none; climbing: on the drive since it was in the air, sunk: s it has been coming down with the drive out }.
export function moodOf(s, x, out) {
  const set = (mood, amount = 1) => { out.mood = amount > 0 ? mood : 'none'; out.amount = clamp(amount, 0, 1); return out; };
  if (num(s.crashed) > 0.5 || Math.abs(x.wave ?? Infinity) < WAVE) return set('none', 0);   // and before the great wave silence is stronger than anything
  if (x.walking) return set('walk', smooth(0.6, 0.95, x.breath ?? 1));
  const dock = x.dock, deck = x.deck, air = x.air, lit = num(s.throttle) > 0.02, alt = num(s.alt), tas = num(s.tas), near = num(s.ringRange);
  if (dock && num(dock.docked) > 0.5) return set('home');
  if (deck && num(deck.onDeck) > 0.5) return set('home', lit ? 0 : smooth(4, 8, num(x.still)));   // the echo off the walls first
  // down into the open Ring's air, wherever round the wheel, or to the roofed one's deck; or up from it
  const open = air && num(air.open) > 0.5, over = open ? (Math.abs(num(x.aside)) < 700 ? num(air.height) : Infinity) : deck && Math.abs(num(deck.sectorS)) < 3000 ? num(deck.height) : Infinity;
  if (near < 9000 && over > -50 && over < 600) return set('near', smooth(330, 480, over));
  if (num(s.onGround) > 0.5) return lit || tas > 1.5 ? set('none', 0) : x.flown ? set('home', smooth(4, 8, num(x.still))) : set('wait');
  if (x.tv && num(x.tv.on) > 0.5) return set('none', 0);
  if (x.climbing) return set('climb', 0.35 * smooth(18000, 32000, alt) + 0.65 * smooth(32000, 100000, alt));
  if (alt > 118000) return set(near < 12000 ? 'near' : 'orbit');
  if (x.way < 0 && alt > 25000) return set('entry', 1 - 0.8 * smooth(0.25, 0.8, num(x.heat)));   // an entry's fire is its own music
  if (x.way < 0 && !lit && alt > 1200) return set('glide', smooth(1200, 3000, alt) * smooth(6, 14, num(x.sunk)));   // a dive is no glide
  return set('none', 0);
}

// How far it steps back for what the flight itself sounds: 1 for a quiet cabin, 0 where the drive or the air fill it. loud: the
// loudest of them at the ear, of the full-power roar (sound-mix.js's shares).
export function room(loud) { return 1 - 0.9 * smooth(0.12, 0.45, num(loud)); }

// ---- the composer ----------------------------------------------------------------------------------------

const SCALE = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3];        // what the figure moves on between the chords' notes: the bells' five
export class Composer {
  constructor(seed = 0x6e07) {
    this.r = rng(seed);
    this.chord = '';
    this.mood = '';
    this.held = [147, 196, 294];                       // Hz: where the held voices were
    this.figure = null;
    this.said = 0;                                     // bars since the figure was last said
    this.at = 0;                                       // the scale's step the figure last ended on
  }

  pick(weights) {   // one of the keys, as often as its weight
    const list = Object.entries(weights), all = list.reduce((a, [, w]) => a + w, 0);
    let x = this.r() * all;
    for (const [k, w] of list) { x -= w; if (x < 0) return k; }
    return list[list.length - 1][0];
  }

  // A chord's held notes, `count` of them, Hz: one of them, whichever has least far to go, takes the note that colours the chord, and each other the nearest
  // of the chord's that no one has.
  lead(tones, count) {
    const near = (v, of) => {
      let best = 0, cost = Infinity;
      for (const t of of) for (let hz = LOWEST * t; hz < 560; hz *= 2) {
        if (hz < 130 || next.some((x) => x && Math.abs(Math.log2(x / hz)) < 0.14)) continue;   // nor rubbing against another
        const c = Math.abs(Math.log2(hz / this.held[v])) + 0.4 * Math.abs(Math.log2(hz / (170 * 1.5 ** v)));   // near where it was, and near its own place
        if (c < cost) { cost = c; best = hz; }
      }
      return [best, cost];
    };
    const next = new Array(count).fill(0), ways = next.map((_, v) => near(v, [tones[2]])), who = ways.reduce((a, w, v) => (w[1] < ways[a][1] ? v : a), 0);
    if (count) next[who] = ways[who][0];
    for (let v = 0; v < count; v++) if (!next[v]) next[v] = near(v, tones)[0];
    next.forEach((hz, v) => { this.held[v] = hz; });
    return next;
  }

  // The next bar in this mood, `amount` of it: { seconds, chord, notes: [{ voice: 'pad', 'low', 'glass' or 'pulse', at: s from its start, hz, long: s, loud: 0..1, pan: -1..1 }] }.
  bar(mood, amount = 1) {
    const M = MOODS[mood], r = this.r, notes = [];
    const fresh = mood !== this.mood, seconds = M.bar[0] + (M.bar[1] - M.bar[0]) * r();
    if (fresh) { this.figure = this.invent(); this.said = 1; }
    this.mood = mood;
    if (fresh && M.home && this.chord !== 'G') this.chord = 'G';   // home; and from home to home by way of another
    else {
      const may = {};
      for (const c of M.chords) if (c !== this.chord) may[c] = (NEXT[this.chord] || {})[c] || 0.5;
      this.chord = this.pick(may);
    }
    const tones = CHORDS[this.chord], root = tones[0];

    // the lowest: the chord's root, between forty and eighty hertz
    let low = LOWEST * root;
    while (low > 84) low /= 2;
    notes.push({ voice: 'low', at: 0, hz: low, long: seconds, loud: M.low, pan: 0 });

    const next = this.lead(tones, M.pad);
    next.forEach((hz, v) => { notes.push({ voice: 'pad', at: v * 0.18 * seconds * r(), hz, long: seconds, loud: 0.8 - 0.12 * v, pan: [-0.35, 0.4, 0.05][v] }); });

    // the figure: said now and then, never in two bars running; and by its last note it is on the chord
    if (this.said > 0 && r() < M.glass) { this.say(notes, tones, seconds); this.said = 0; } else this.said++;

    // the pulse: eight to the bar's half, up and down the chord, no two bars alike, as strong as the climb is high
    if (M.pulse) {
      const steps = 16, up = [];
      for (const t of tones) for (let hz = 2 * LOWEST * t; hz < 420; hz *= 2) if (hz > 95) up.push(hz);
      up.sort((a, b) => a - b);
      let k = Math.floor(r() * 3), way = 1;
      for (let j = 0; j < steps; j++) {
        if (r() < 0.86) notes.push({ voice: 'pulse', at: (j / steps) * seconds, hz: up[k], long: 0.3, loud: (j % 4 === 0 ? 0.9 : 0.55) * (0.35 + 0.65 * amount), pan: 0.5 * Math.sin(j * 0.8) });
        k += way * (r() < 0.75 ? 1 : 2);
        if (k >= up.length - 1 || k <= 0) { k = clamp(k, 0, up.length - 1); way = -way; } else if (r() < 0.12) way = -way;
      }
    }
    return { seconds, chord: this.chord, notes };
  }

  // A figure of three to five notes: steps of the scale and how long each is, in parts of a bar.
  invent() {
    const n = 3 + Math.floor(3 * this.r()), out = [];
    for (let k = 0; k < n; k++) out.push({ step: k === 0 ? 0 : Math.round((this.r() - 0.45) * 4.4) || 1, long: [0.06, 0.06, 0.09, 0.12][Math.floor(4 * this.r())] });
    return out;
  }
  say(notes, tones, seconds) {
    const hzOf = (k) => 8 * LOWEST * SCALE[((k % 5) + 5) % 5] * 2 ** Math.floor(k / 5), start = 0.12 + 0.3 * this.r();
    let k = clamp(this.at + Math.round((this.r() - 0.5) * 3), -2, 6), at = start;
    this.figure.forEach((f, j) => {
      k = clamp(k + f.step, -3, 8);
      let hz = hzOf(k);
      if (j === this.figure.length - 1) {                // home to the nearest of the chord's
        let best = hz, cost = Infinity;
        for (const t of tones) for (let q = 4 * LOWEST * t; q < 1700; q *= 2) { const c = Math.abs(Math.log2(q / hz)); if (q > 300 && c < cost) { cost = c; best = q; } }
        hz = best;
      }
      notes.push({ voice: 'glass', at: at * seconds, hz, long: 3.2, loud: 0.75 - 0.08 * j + (j === 0 ? 0.1 : 0), pan: 0.45 * Math.sin(1.7 * k) });
      at += f.long;
    });
    this.at = k;
  }
}
