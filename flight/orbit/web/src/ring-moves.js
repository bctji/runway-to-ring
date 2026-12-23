// What moves in the open Ring, for life and for scale, as numbers: launches on the lakes and the canals, trams along the
// walls' feet, sheep on the pastures, birds over the water. Where each is comes from the flight's clock and a seed alone,
// so that a flight flown again meets the same boats. Nobody here sails: the Ring's air has no wind. No three.js here. MIT.

import { rng } from './paint.js';
import { DECK_S0, DECK_S1, LAKES, ROUND, TRAM_C, land, placeAt, riverAt, waterAt, wrapS } from './ring-land.js';

const TAU = 2 * Math.PI;

// The launches: rounds of the lakes, well off the shores and the islands, and runs up and down the towns' canals.
// Each: { at(t) -> [s, c, heading: rad from spinward toward +c], speed }.
export function boats(seed = 5151) {
  const r = rng(seed), out = [];
  // a round of a lake: the largest ellipse of its shape that keeps 14 m of water about it, slowly gone round
  const round = (lake, k, n) => {
    const at = (f, u) => [lake.s + lake.a * f * Math.cos(u), lake.c + lake.b * f * Math.sin(u)];
    for (let f = 0.9 - 0.14 * k; f > 0.15; f -= 0.03) {
      let ok = true;
      for (let u = 0; u < TAU && ok; u += 0.02) { const [s, c] = at(f, u); ok = waterAt(wrapS(s), c) > 14; }
      if (!ok) continue;
      let len = 0;
      for (let u = 0, a = at(f, 0); u < TAU; u += 0.02) { const b = at(f, u + 0.02); len += Math.hypot(b[0] - a[0], b[1] - a[1]); a = b; }
      for (let i = 0; i < n; i++) {
        const speed = 2.4 + 2.2 * r(), way = (k + i) % 2 ? -1 : 1, from = r() * TAU;
        out.push({ speed, at: (t) => { const u = from + (way * speed * t * TAU) / len, [s, c] = at(f, u), dx = -lake.a * Math.sin(u) * way, dy = lake.b * Math.cos(u) * way; return [wrapS(s), c, Math.atan2(dy, dx)]; } });
      }
      return;
    }
  };
  const named = (name) => LAKES.find((l) => l.name === name);
  round(named('Broad Lake'), 0, 4); round(named('Broad Lake'), 1, 3); round(named('Broad Lake'), 2, 2);
  round(named('Little Lake'), 0, 3); round(named('Garden Lake'), 0, 3); round(named('Garden Lake'), 1, 2); round(named('the round basin'), 0, 3); round(named('the park lake'), 0, 1);
  round(named('the Long Water'), 0, 2);
  // the canals: there and back along each, keeping to the right
  for (const [a, b, n] of [[140, 1560, 5], [15820, 16880, 3], [17220, 18080, 3], [29700, 31000, 1], [10520, 12700, 2]]) {
    for (let i = 0; i < n; i++) {
      const speed = 2 + r(), run = b - a, from = r() * 2 * run;
      out.push({ speed, at: (t) => { const x = (((from + speed * t) % (2 * run)) + 2 * run) % (2 * run), way = x < run ? 1 : -1, s = way > 0 ? a + x : b - (x - run), q = riverAt(s), g = riverAt(s + 4); const lean = Math.atan2(g.c - q.c, 4); return [s, q.c + way * Math.min(6, q.half * 0.4), way > 0 ? lean : lean + Math.PI]; } });
    }
  }
  return out;
}

// The trams: a line along each wall's foot, once round the wheel and under the deck, TRAMS to a side, evenly spaced.
export const TRAM_MS = 21, TRAMS = 14, TRAM_CAR = 13;   // m/s; how many to a side; and a car's length, m
export function trams(t) {   // [s of its middle, side, way] of each at time t
  const out = [];
  for (const side of [-1, 1]) for (let i = 0; i < TRAMS; i++) out.push([wrapS((i / TRAMS) * ROUND + side * TRAM_MS * t), side, side]);
  return out;
}

// The sheep: a few on each pasture, and by the river in the Fields.
export function sheep(seed = 88) {
  const r = rng(seed), out = [];
  for (const p of land().parcels) {
    if (p.crop !== 'pasture') continue;
    const n = 6 + Math.floor(r() * 9), S = p.s0 + (p.s1 - p.s0) * (0.3 + 0.4 * r());
    for (let i = 0; i < n; i++) {
      const s = S + (r() - 0.5) * 46, lo = Math.abs(land().walkAt(s, p.side)) + 8, c = p.side * (lo + (408 - lo) * (p.v0 + (p.v1 - p.v0) * (0.2 + 0.6 * r())));
      if (placeAt(s, c).crop === 'pasture') out.push([s, c, r() * TAU]);
    }
  }
  return out;
}

// The birds: flocks that go round over the water, each bird a little off its flock's circle.
export function flocks(seed = 404) {
  const r = rng(seed), out = [];
  for (const [s, c, n, R] of [[3900, 60, 11, 120], [6850, -150, 16, 170], [7700, 60, 12, 130], [9340, 40, 10, 130], [17050, 0, 9, 100], [28600, 10, 14, 150], [24720, 226, 8, 90], [1735, 0, 8, 90]]) {
    out.push({ s, c, n, R, up: 12 + 9 * r(), way: r() < 0.5 ? -1 : 1, from: r() * TAU, own: Array.from({ length: n }, () => [r() * 0.5, (r() - 0.5) * 24, (r() - 0.5) * 7, r()]) });
  }
  return out;
}

// Whether a place is on the trams' way, for the map and the sound.
export const onTramway = (s, c) => Math.abs(Math.abs(c) - TRAM_C) < 1.5 && !(wrapS(s) > DECK_S0 && wrapS(s) < DECK_S1);
