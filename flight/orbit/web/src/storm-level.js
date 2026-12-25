// storm-level.js — the storm as the page knows it, with no three.js and no browser: the core's readouts by name (orbit_storm.h), its own level
// (east and north at its middle, and up there), where its cloud is as the core has it, and its lightning, which is made from the storm's seed and the
// flight's clock and from nothing else. MIT.

import { RE, cross, dot, unit } from './frames.js';

export const STORM_OUT = ['on', 'near', 'dist', 'bearing', 'midLat', 'midLon', 'e', 'n', 'u', 'speed', 'from', 'gustE', 'gustN', 'gustU', 'lift', 'rough', 'rain', 'cloud', 'part', 'band', 'pressure'];
export const SHAPE_OUT = ['rmax0', 'lean', 'vmax', 'n', 'a', 'x1', 'x2', 'full', 'end', 'top', 'wallIn', 'wallWide', 'wallFlare', 'bands', 'bandTan', 'bandWide', 'bandFrom', 'bandTo', 'bandTurn', 'bandRate', 'seed', 'canopyWhole', 'canopyArm', 'moatIn', 'moatOut'];
export const PART = { none: 0, bands: 1, wall: 2, eye: 3 };
export const SEEN_TO = 2.6e6;       // m from its middle: further off the eye is shown none of it
export const CORE_RATE = (0.7 * 60) / 24000;   // rad/s: how fast the wall's cores go round (storm.cpp, CORE_RATE)

const D = Math.PI / 180;
const smooth = (a, b, x) => { const s = Math.min(1, Math.max(0, (x - a) / (b - a))); return s * s * (3 - 2 * s); };

/** The core's block of the storm's shape as an object. */
export const shapeOf = (values) => Object.fromEntries(SHAPE_OUT.map((k, i) => [k, values[i]]));

/** The storm's level: east and north at its middle and up there, Earth-fixed and unit. */
export function levelAt(latDeg, lonDeg) {
  const la = latDeg * D, lo = lonDeg * D, u = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)], e = unit(cross([0, 0, 1], u));
  return { e, n: cross(u, e), u };
}
/** An Earth-fixed place from the Earth's middle, in the level's axes; and as r from the middle, th round from east, h up. */
export const inLevel = (L, p) => [dot(p, L.e), dot(p, L.n), dot(p, L.u)];
export function roundOf(P) {
  const m = Math.hypot(...P), k = RE / m;
  return { r: Math.hypot(P[0], P[1]) * k, th: Math.atan2(P[1], P[0]), h: m - RE };
}
/** The place r from the middle, th round, h up, in the level's axes from the Earth's middle. */
export function placeIn(r, th, h) {
  const x = r * Math.cos(th), y = r * Math.sin(th), k = (RE + h) / RE;
  return [x * k, y * k, Math.sqrt(Math.max(0, RE * RE - r * r)) * k];
}

/** How far inside a band of rain a place is, 0..1 (storm.cpp, bandAt): S the shape, its bandTurn as it is now. */
export function bandAt(S, r, th, wide = S.bandWide) {
  const rm = S.rmax0 + 3000 * S.lean, reach = smooth(S.bandFrom, S.bandFrom + 10000, r) * (1 - smooth(S.bandTo - 30000, S.bandTo, r));
  if (reach <= 0) return 0;
  const on = th + Math.log(r / rm) / S.bandTan - S.bandTurn, turn = (2 * Math.PI) / S.bands, off = on - turn * Math.floor(on / turn + 0.5);
  const q = (r * off * S.bandTan) / Math.sqrt(1 + S.bandTan * S.bandTan) / wide;
  return reach * Math.exp(-q * q);
}
/** Where the cloud is, without its billows: the wall, a band, the grey deck, the canopy, 0..1 each (storm.cpp's cloud is the most of them; storm-cloud.js's stormShape is this in GLSL). */
export function shapeAt(S, r, th, h) {
  const top = S.top, rm = S.rmax0 + S.lean * Math.min(17000, Math.max(0, h)), ri = rm - S.wallIn, ro = ri + S.wallWide + S.wallFlare * Math.min(top, Math.max(0, h));
  const wall = smooth(ri - 600, ri + 600, r) * (1 - smooth(ro - 2500, ro + 2500, r)) * (1 - smooth(top - 1500, top, h)) * smooth(150, 500, h);
  const band = bandAt(S, r, th) * smooth(400, 900, h) * (1 - smooth(9000, 11000, h));
  const deck = 0.3 * smooth(ro + S.moatIn, ro + S.moatOut, r) * (1 - smooth(90000, 130000, r)) * smooth(1500, 2200, h) * (1 - smooth(6000, 7500, h));
  const arms = Math.max(1 - smooth(S.canopyWhole, S.canopyWhole + 40000, r), bandAt(S, r, th, S.canopyArm * S.bandWide));
  const canopy = smooth(ri, ri + 3000, r) * (1 - smooth(220000, 255000, r)) * smooth(11000, 12000, h) * (1 - smooth(14000, 15000, h)) * arms;
  return [wall, band, deck, canopy];
}

// A hash of whole numbers to 0..1 (earth-noise.js's, with a seed)
function hash(seed, a, b, c) {
  let h = (seed ^ Math.imul(a, 0x8da6b343) ^ Math.imul(b, 0xd8163841) ^ Math.imul(c, 0xcb1ab31f)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x27d4eb2d) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Lightning. Each second of the flight has four chances: three in the bands (Molinari, Moore and Idone 1999: most of a hurricane's lightning is in
// its outer bands) and one in the wall, which is taken once in twenty seconds or so (chosen: more than nature's). A flash lasts a quarter to half a
// second, in two to four strokes.
export const FLASH = { perSecond: 4, wallOdds: 0.05, bandOdds: 0.55 };
/** The flashes alight at t, or begun within `since` s before it: [{ id, t0, long, r, th, h, bright }], bright 0 once it is over. */
export function flashesAt(S, t, since = 0) {
  const out = [], seed = (S.seed | 0) + 9173, rm = S.rmax0 + 3000 * S.lean;
  for (let s = Math.floor(t - since - 1); s <= Math.floor(t); s++) {
    for (let c = 0; c < FLASH.perSecond; c++) {
      const u = (k) => hash(seed, s, c, k), inWall = c === FLASH.perSecond - 1;
      if (u(0) > (inWall ? FLASH.wallOdds : FLASH.bandOdds)) continue;
      const t0 = s + u(1), long = 0.25 + 0.25 * u(2);
      if (t < t0 || t > t0 + long + since) continue;
      let r, th;
      if (inWall) { r = rm + 3000 * u(3); th = 2 * Math.PI * u(4); }
      else {
        r = 45000 + 140000 * u(3) ** 0.8;
        // on a band, as it is at that moment
        th = S.bandTurn - S.bandRate * (t - t0) - Math.log(r / rm) / S.bandTan + ((2 * Math.PI) / S.bands) * Math.floor(u(4) * S.bands) + ((u(5) - 0.5) * 6000) / r;
      }
      const age = (t - t0) / long, strokes = 2 + Math.floor(3 * u(6));
      const bright = age <= 1 ? (0.35 + 0.65 * u(7)) * Math.max(0, Math.sin(Math.PI * age) ** 0.5) * (0.35 + 0.65 * Math.abs(Math.sin(Math.PI * strokes * age + 6 * u(8)))) : 0;
      out.push({ id: s * FLASH.perSecond + c, t0, long, r, th, h: 4000 + 5000 * u(9), bright, wall: inWall });
    }
  }
  return out;
}

// The rain as it is drawn (storm-rain.js).
export const RAIN = {
  box: 70,          // m: the side of the box of air about the eye that has drops in it
  shutter: 0.012,   // s: how long a drop is drawn out
  fall: 9,          // m/s: how fast heavy rain falls
  full: 50,         // mm/h: the rate at which every drop there is, is drawn
  counts: { low: [700, 0, 0], medium: [2200, 60, 150], high: [4500, 90, 260], ultra: [7000, 120, 400] },   // in the air, on the lens, over the craft
};
