// game-nerve.js — nerve on the page, without a browser (orbit_nerve.h): the readouts and the acts by name, held equal to the header
// by a test; what each act is called and how its size reads; and what is new since the last look: acts called, a chain ended.
// game-view.js shows it beside the craft. MIT.

export const NERVE_OUT = ['on', 'why', 'gap', 'wayE', 'wayN', 'wayU', 'past', 'runs', 'hot', 'sum', 'links', 'worth', 'left', 'bank', 'best', 'acts', 'ends', 'end', 'endWorth', 'endLinks', 'endT', 'times'];
export const NERVE = { off: 0, earth: 1, ring: 2 };
export const NERVE_NO = { none: 0, crew: 1, ground: 2, ring: 3, wreck: 4, high: 5 };
export const END = { none: 0, banked: 1, saved: 2, wrecked: 3 };

// orbit_nerve.h's OC_ACT_*, in its order. words: what is called beside the craft; size: how its measure reads.
const metres = (v) => `${Math.round(v)} m`;
export const ACTS = [
  { id: 'none', words: '', size: () => '' },
  { id: 'thread', words: 'THREADED', size: (v) => `${Math.round(v)} m wide` },
  { id: 'edge', words: 'THREADED ON EDGE', size: (v) => `${Math.round(v)} m wide` },
  { id: 'shave', words: 'SHAVED A WALL', size: metres },
  { id: 'roof', words: 'ROOFTOP', size: metres },
  { id: 'brink', words: 'THE BRINK', size: (v) => `${v.toFixed(1)} s` },
  { id: 'shadow', words: 'ON ITS SHADOW', size: metres },
  { id: 'back', words: 'ON ITS BACK', size: metres },
  { id: 'roll', words: 'LOW ROLL', size: metres },
  { id: 'loop', words: 'LOOP', size: (v) => `foot at ${Math.round(v)} m` },
  { id: 'round', words: 'HARD ROUND', size: (v) => `${v.toFixed(1)} g` },
  { id: 'bang', words: 'DOUBLE BANG', size: (v) => `at ${Math.round(v)} m` },
  { id: 'town', words: 'RIGHT THROUGH TOWN', size: (v) => `${v.toFixed(1)} s` },
  { id: 'slide', words: 'TAIL SLIDE', size: (v) => `${Math.round(v)} m/s` },
  { id: 'still', words: 'STOOD STILL', size: (v) => `${Math.round(v)} m off` },
  { id: 'under', words: 'UNDER IT', size: (v) => `${Math.round(v)} m of air` },
];
export const ACT = Object.fromEntries(ACTS.map((a, i) => [a.id, i]));

const CALLS = 4, FIELDS = ['act', 'size', 'worth', 'nth', 't'];   // OC_NERVE_CALLS and OC_CALL_*
export const CALLS_OUT = Array.from({ length: CALLS }, (_, i) => FIELDS.map((f) => f + i)).flat();
export const DONE_OUT = ACTS.flatMap((a) => [`${a.id}N`, `${a.id}Best`]);   // OC_ACT_*, two numbers each

export const points = (n) => Math.round(n).toLocaleString('en-US');
export const actWords = (c) => `${ACTS[c.act].words}${c.size === '' ? '' : ` · ${ACTS[c.act].size(c.size)}`}`;

// What is new since the last look, oldest first: { act, size, worth, nth, t } for an act called, { end, worth, links, t } for a chain ended.
// An act that ended with its chain in one step comes before it.
export class NerveNews {
  constructor() { this.reset(); }

  reset() { this.acts = this.ends = null; }

  look(n, calls) {
    const acts = Math.round(n.acts), ends = Math.round(n.ends), news = [];
    if (this.acts !== null && acts >= this.acts && ends >= this.ends) {
      for (let i = Math.min(acts - this.acts, CALLS) - 1; i >= 0; i--) news.push({ act: Math.round(calls[`act${i}`]), size: calls[`size${i}`], worth: calls[`worth${i}`], nth: Math.round(calls[`nth${i}`]), t: calls[`t${i}`] });
      if (ends > this.ends) news.push({ end: Math.round(n.end), worth: n.endWorth, links: Math.round(n.endLinks), t: n.endT });
    }
    this.acts = acts;
    this.ends = ends;
    return news.sort((a, b) => a.t - b.t);
  }
}

// The best chain there has been in this browser, for free flight to be flown against.
export const STORE = 'runway-to-ring.nerve';
export function loadBest(storage) { try { const v = Number(storage().getItem(STORE)); return Number.isInteger(v) && v > 0 && v < 1e9 ? v : 0; } catch { return 0; } }
export function keepBest(best, storage) { try { storage().setItem(STORE, String(Math.round(best))); } catch { /* nothing to keep it in: it stands while the page is open */ } }

const GAP = 8;                    // px kept between the numbers and a mark's words
// Where the numbers stand so as to lie over none of the marks in the sky (game-mark.js): at [x, y] if that is clear, or else straight under or over the
// mark in the way, whichever is nearer, between the heights top and bottom. boxes: [left, top, right, bottom] each.
export function clearOf([x, y], [wide, high], boxes, [top, bottom]) {
  const hits = (at) => boxes.find((b) => x < b[2] + GAP && x + wide > b[0] - GAP && at < b[3] + GAP && at + high > b[1] - GAP);
  let at = y;
  for (let tries = 0, b; tries < 4 && (b = hits(at)); tries++) {
    const under = b[3] + GAP, over = b[1] - GAP - high, ways = [under, over].filter((v) => v >= top && v <= bottom && !hits(v)).sort((p, q) => Math.abs(p - y) - Math.abs(q - y));
    at = ways.length ? ways[0] : under <= bottom ? under : over;
  }
  return [x, at];
}
