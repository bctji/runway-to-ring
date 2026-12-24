// score-chain.js — nerve, as music (orbit_nerve.h): a chain of acts is a figure that grows, so that one hears how it stands without looking. Pure: no browser, no
// audio; the same chain, the same music. score-play.js plays it. MIT.
//
// The first act sets a pulse going, low and dry. Each different one after it gives the bar something it did not have, and nothing that was there is
// taken away (LAYERS): the gaps filled, an octave over it, a second foot under it, a run through all sixteen steps; from the sixth on the harmony begins to move, a chord a bar; then held notes, and
// last of all a figure of its own over the whole. As the chain melts all this goes dark, and an act brings the light back. Banked it runs up and home. Broken by
// the guard it stops in the middle of a note, and there is only a breath.
//
// It is on the bells' scale and in the score's own chords (score.js), so that the one can follow the other.

import { CHORDS, LOWEST } from './score.js';
import { rng } from './sound-beds.js';

export const STEPS = 16, STEP_S = 0.14;    // a bar's steps, and how long one is: seven a second, faster than a heart and slower than a wall's pillars
export const LAYERS = 8;                   // different acts it has something new for
const WAYS = [[0, 3, 6, 8, 11, 14], [0, 3, 6, 10, 12, 14], [0, 2, 6, 8, 11, 13]];   // where the pulse falls: three ways to divide a bar unevenly
const MOVES = ['Em', 'C', 'G', 'D'], STILL = ['Em', 'C'];                             // before the sixth it only leans from the one to the other

// A chord's t-th note, at least as high as `from` Hz.
const at = (chord, t, from) => { let hz = LOWEST * CHORDS[chord][t]; while (hz < from) hz *= 2; return hz; };

export class Chain {
  constructor(seed = 0x1e57) { this.seed = seed; this.count = 0; this.begin(); }

  // Another chain: its own pulse and its own figure.
  begin() {
    const r = rng(this.seed + 97 * this.count++);
    this.way = WAYS[Math.floor(WAYS.length * r())];
    this.turn = Math.floor(3 * r());                    // which of the chord's notes the run starts on
    this.figure = [2, 5, 9, 13].map((step) => ({ step, t: Math.floor(4 * r()), up: r() < 0.4 ? 2 : 1 }));
  }

  chord(links, bar) { return links >= 6 ? MOVES[bar % 4] : links >= 3 ? STILL[Math.floor(bar / 2) % 2] : 'Em'; }

  // What a chain of so many different acts plays in its bar-th bar: [{ voice: 'pulse', 'low', 'glass' or 'pad', step, hz, long: s, loud: 0 to 1, pan }], the layers in their order.
  bar(links, bar) {
    const n = Math.min(LAYERS, Math.max(0, Math.floor(links))), chord = this.chord(n, bar), way = this.way, notes = [];
    const put = (voice, step, hz, long, loud, pan = 0) => notes.push({ voice, step, hz, long, loud, pan }), off = [...Array(STEPS).keys()].filter((k) => !way.includes(k));
    const root = at(chord, 0, 48), over = (k, from) => at(chord, k % 4, from);
    if (n >= 1) { put('low', 0, root > 90 ? root / 2 : root, 5 * STEP_S, 1); way.forEach((k, j) => put('pulse', k, over(0, 95), 0.2, j === 0 ? 1 : 0.7)); }
    if (n >= 2) off.filter((_, j) => j % 2 === 0).forEach((k, j) => put('pulse', k, over(1, 95), 0.16, 0.45, j % 2 ? 0.4 : -0.4));   // the gaps, by the fifth
    if (n >= 3) way.forEach((k, j) => put('pulse', k, over(j % 2 ? 2 : 1, 190), 0.22, 0.5, 0.25));                                  // an octave over it, with the third that colours it
    if (n >= 4) { put('low', way[3], over(1, 48) > 90 ? over(1, 48) / 2 : over(1, 48), 2.5 * STEP_S, 0.75); put('low', way[5], root > 90 ? root / 2 : root, 1.6 * STEP_S, 0.75); }
    if (n >= 5) for (let k = 0; k < STEPS; k++) put('pulse', k, over(this.turn + (k % 8 < 5 ? k % 8 : 8 - (k % 8)), k % 8 > 2 && k % 8 < 6 ? 560 : 330), 0.14, k % 4 === 0 ? 0.6 : 0.4, 0.6 * Math.sin(k * 0.8));   // up and down through all sixteen
    if (n >= 6) { put('glass', 4, over(2, 600), 1.2, 0.5, -0.4); put('glass', 12, over(3, 600), 1.2, 0.4, 0.4); }                    // and the chord begins to move (chord)
    if (n >= 7) [0, 1, 2].forEach((t, j) => put('pad', 0, over(t, 190 * 1.35 ** j), STEPS * STEP_S, 0.7, 0.4 * (j - 1)));
    if (n >= 8) this.figure.forEach((f, j) => put('glass', f.step, over(f.t, 600) * f.up, 1.4, 0.8 - 0.1 * j, 0.5 * Math.sin(1.7 * j + bar)));
    return notes;
  }
}

// How loud the chain is, 0 to 1, and how open, Hz: by its different acts, by what is left of it (1 to 0), and by how near and fast it goes now (0 to 1).
export function standing(links, left, hot) {
  const n = Math.min(LAYERS, Math.max(0, links)) / LAYERS, l = Math.min(1, Math.max(0, left)), h = Math.min(1, Math.max(0, hot));
  return { level: links > 0 ? (0.5 + 0.5 * n) * (0.35 + 0.65 * Math.min(1, 1.6 * l)) : 0, open: 260 * Math.pow(22, l * (0.55 + 0.35 * n + 0.1 * h)) };
}

// The way home, when it is banked: up the scale, a note for each of its acts and two more, STEP_S / 2.4 apart, and the chord on G that it comes to. The
// longer the chain was, the longer and higher the run.
const SCALE = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3];
export function homeRun(links) {
  const n = Math.min(12, Math.max(1, Math.round(links))) + 2, notes = [];
  for (let k = 0; k < n; k++) { const s = 10 - n + k; notes.push({ voice: 'glass', at: (k * STEP_S) / 2.4, hz: 8 * LOWEST * SCALE[((s % 5) + 5) % 5] * 2 ** Math.floor(s / 5), long: 0.9, loud: 0.45 + (0.35 * k) / n, pan: 0.5 * Math.sin(k) }); }
  const t = (n * STEP_S) / 2.4;
  for (const [k, hz] of [2 * LOWEST, 4 * LOWEST, 5 * LOWEST, 6 * LOWEST, 8 * LOWEST].entries()) notes.push({ voice: k ? 'pad' : 'low', at: t, hz, long: 1.1 + 0.1 * n, loud: k ? 0.85 : 1, pan: 0.3 * Math.sin(2 * k) });
  notes.push({ voice: 'glass', at: t, hz: 32 * LOWEST, long: 3, loud: 1, pan: 0 });
  return notes;
}
