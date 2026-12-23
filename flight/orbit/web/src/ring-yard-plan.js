// What stands on the open flight deck's aprons, before the hangars along its two sides, as plain numbers: craft of the
// page's own kind parked nose out, the pods they carry, tanks, screens against their jets, masts of lamps between the
// doors, and tugs, some of them under way. ring-yard.js draws it; whoever walks there can ask what is solid. The deck's
// middle, its pads and the ways between are left clear. No three.js here. MIT.

import { DECK_S0, DECK_S1 } from './ring-land.js';
import { DECK } from './ring-plan.js';
import { RING } from './core.js';
import { rng } from './paint.js';

export const BAYS = 14, BAY_LONG = DECK.arc / BAYS;   // the hangars along each side (ring-walls.js, ring-deck.js), 107 m to each
export const APRON_IN = 404, APRON_OUT = RING.width / 2 - 5;   // m from the Ring's plane: everything that stands still stands between these
export const TUG_C = 397.5;                            // m: the tugs' lane, along the aprons' edge

let made = null;
// Each thing: { kind, s, c: where its middle is; turn: which way it faces, rad from spinward toward +c; l, w, h: its size, m; own: 0..1 }
export function yard() {
  if (made) return made;
  const r = rng(2718), out = [], put = (kind, s, c, turn, l, w, h) => out.push({ kind, s, c, turn, l, w, h, own: r() });
  for (const side of [-1, 1]) for (let id = 0; id < BAYS; id++) {
    const mid = DECK_S0 + (id + 0.5) * BAY_LONG, out_ = -side * (Math.PI / 2), /* facing the deck's middle */ coin = r() < 0.5 ? -1 : 1, last = id === 0 || id === BAYS - 1;
    const hand = id === 0 ? 1 : id === BAYS - 1 ? -1 : coin;   // the side of its door a craft stands to; what it carries stands to the other. At the deck's ends the craft is the side away from the gate
    if (id) put('mast', mid - BAY_LONG / 2, side * 446, out_, 1.4, 9, 17);
    // a door's own half is kept clear: what stands before it stands to one side
    if (r() < 0.44) {
      put('craft', mid + hand * 33, side * (446 + 2 * r()), out_ + (r() - 0.5) * 0.05, 34, 18, 6);
      if (r() < 0.6) put('tug', mid + hand * 33, side * 421, out_, 4.6, 2.3, 1.7);
      if (r() < 0.5) put('stairs', mid + hand * 33 - 5.7, side * 437, 0, 5.5, 1.6, 3.4);
    } else if (r() < 0.5) put('tug', mid + hand * (24 + 12 * r()), side * 430, r() * 6.283, 4.6, 2.3, 1.7);
    const n = r() < 0.68 ? 2 + Math.floor(r() * 4) : 0;
    for (let i = 0; i < (last ? Math.min(n, 3) : n); i++) for (let k = 0, up = 1 + Math.floor(r() * 2.6); k < up; k++) put('pod', mid - hand * (25 + 3.1 * i), side * 478, Math.PI / 2, 6.4, 2.6, 2.7 * (k + 1));
    if (r() < 0.4 && !last) for (const k of [0, 1]) put('tank', mid - hand * (44 - 8.6 * k), side * 455, 0, 7, 7, 8.4);
    if (id && r() < 0.62) put('screen', mid - BAY_LONG / 2, side * 410, 0, 30, 3, 3.4);
  }
  made = out;
  return out;
}

// The tugs under way at time t, s, each with two pods on trucks behind it: there and back along each side's lane.
export const HAULS = 3;
export function hauls(t) {
  const out = [], run = DECK_S1 - DECK_S0 - 120, V = 5.5;
  for (const side of [-1, 1]) for (let i = 0; i < HAULS; i++) {
    const x = (((V * t + ((i + 0.3 * (side + 1)) / HAULS) * 2 * run) % (2 * run)) + 2 * run) % (2 * run), way = x < run ? 1 : -1;
    out.push({ s: DECK_S0 + 60 + (way > 0 ? x : 2 * run - x), c: side * (TUG_C + (way > 0 ? 0 : 3.4)), way, side, i });
  }
  return out;
}
