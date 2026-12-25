// stones-shape.js — the stones off the Ring (orbit_stones.h) as shapes, without a browser: old snow with gravel frozen in it, each a ball of triangles beaten out of
// round by a seeded noise, with pits where something has struck it, darker in them; and how it turns. The core has a stone as a ball of its radius: no corner stands out past that
// by more than a twentieth, so that what one sees is what one hits. MIT.

import { seeded } from './fx-math.js';

export const STONES_OUT = ['n', 'struck', 'next', 'touched', ...Array.from({ length: 4 }, (_, i) => ['e', 'n', 'u', 'radius', 'miss', 'eta', 'range', 'closing', 'push', 'gone'].map((k) => `${k}${i}`)).flat()];

const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const eased = (t) => t * t * (3 - 2 * t);
// a smooth noise of a place, -1 to 1: seeded corners of a net of cubes
function noise(p, seed) {
  const i = p.map(Math.floor), f = p.map((x, k) => eased(x - i[k])), at = (x, y, z) => 2 * seeded(((i[0] + x) * 131 + (i[1] + y) * 1931 + (i[2] + z) * 7919) >>> 0, seed) - 1;
  const mix = (a, b, t) => a + (b - a) * t, plane = (z) => mix(mix(at(0, 0, z), at(1, 0, z), f[0]), mix(at(0, 1, z), at(1, 1, z), f[0]), f[1]);
  return mix(plane(0), plane(1), f[2]);
}

// A ball of triangles, cut fine times: { at: corners' places on it, index }.
function ball(fine) {
  const g = (1 + Math.sqrt(5)) / 2, at = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]].map(unit);
  let index = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let k = 0; k < fine; k++) {
    const seen = new Map(), half = (a, b) => { const key = a < b ? a * 65536 + b : b * 65536 + a; if (!seen.has(key)) { seen.set(key, at.length); at.push(unit(at[a].map((x, i) => x + at[b][i]))); } return seen.get(key); };
    index = index.flatMap(([a, b, c]) => { const x = half(a, b), y = half(b, c), z = half(c, a); return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]]; });
  }
  return { at, index };
}

/** The i-th stone, of radius one: { at, tint, index }, plain numbers; snow is bright, what is frozen into it dark. */
export function stoneShape(i, fine = 4) {
  const { at, index } = ball(fine), pits = Array.from({ length: 9 }, (_, k) => ({ way: unit([seeded(k, 40 + i) - 0.5, seeded(k, 50 + i) - 0.5, seeded(k, 60 + i) - 0.5]), wide: 0.14 + 0.32 * seeded(k, 70 + i) ** 2 }));
  const long = unit([seeded(i, 81) - 0.5, seeded(i, 82) - 0.5, seeded(i, 83) - 0.5]);
  const places = [], tint = [];
  for (const p of at) {
    let r = 0.9 + 0.07 * noise(p.map((x) => x * 1.7 + 9), 11 + i) + 0.035 * noise(p.map((x) => x * 4.1 + 5), 21 + i) + 0.014 * noise(p.map((x) => x * 9.7 + 3), 31 + i);
    r -= 0.1 * (1 - Math.abs(p[0] * long[0] + p[1] * long[1] + p[2] * long[2]));   // longer one way than the others
    let deep = 0;
    for (const { way, wide } of pits) {
      const d = Math.acos(Math.min(1, Math.max(-1, p[0] * way[0] + p[1] * way[1] + p[2] * way[2]))) / wide;
      if (d < 1.35) { const dip = d < 1 ? (1 - d * d) : -0.35 * (1 - ((d - 1.175) / 0.175) ** 2); r -= 0.3 * wide * dip; deep = Math.max(deep, d < 1 ? 1 - d * d : 0); }
    }
    places.push(...p.map((x) => x * Math.min(1.05, r)));
    const dirt = 0.5 + 0.5 * noise(p.map((x) => x * 3.3 + 7), 91 + i), grit = 0.5 + 0.5 * noise(p.map((x) => x * 13 + 2), 95 + i), light = 0.74 - 0.3 * dirt * dirt - 0.16 * grit * dirt - 0.2 * deep;
    tint.push(light * 1.0, light * (0.985 + 0.01 * dirt), light * (0.97 + 0.05 * (1 - dirt)));
  }
  return { at: places, tint, index: index.flat() };
}
/** How the i-th has turned by a time of the flight, s: { axis, angle }, angle in rad. */
export const turned = (i, t) => ({ axis: unit([seeded(i, 101) - 0.5, seeded(i, 102) - 0.5, seeded(i, 103) - 0.5]), angle: (0.05 + 0.09 * seeded(i, 104)) * t });

// ---- what is said of the next one ------------------------------------------------------------------------------------------

const TURNS = 12.6, SURE = 14;   // s to turn the craft about, and m to spare as it stops
export const AIMED = 12, BELLS = 25;   // degrees: the nose within this of the stone, and it points at it; and the bells, which point the way the craft comes, and that is not quite at it
const LAGS = 0.27;                     // s: the drive goes on pushing for this much of its whole push after the lever is shut
export const DRIVE = 706079;     // N: the whole drive, T_MAX (core/internal.h): over the craft's mass it is what it brakes at

/** How far the craft's nose is off the i-th stone, degrees: 0 with the nose at it, 180 with the bells. k: the stones' readouts; s: the craft's. */
export function aimOff(k, i, s) {
  const { qw: w, qx: x, qy: y, qz: z } = s, nose = [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)], to = [k[`e${i}`] - s.siteE, k[`n${i}`] - s.siteN, k[`u${i}`] - s.siteU], far = Math.hypot(...to) || 1;
  return (Math.acos(Math.min(1, Math.max(-1, (nose[0] * to[0] + nose[1] * to[1] + nose[2] * to[2]) / far))) * 180) / Math.PI;
}

// How fast to come at a stone that is so far off, m/s: so that there is time to turn about (it takes thirteen seconds) and two or three to stop.
export const comeAt = (range) => Math.min(45, Math.max(4, (range - 30) / 17));
const OFF = -34, CLEAR = 170, TAIL = 17;   // m/s: going away from it this fast, it has had what the drive can give it; m: passing the hub by this much, it is off its way; and m from the craft's middle to its bells

/** One line on how to go about the next stone, by where the craft is with it and what it is doing: k: the readouts; s: the craft's; SAS: the holds' numbers; push: m/s2 the
    whole drive gives it; lever: where the throttle's lever stands, which stays where it is put (Z full, X shut). It is the way the core's own test flies it
    (test_stones.cpp): the nose at it, on to a speed the way left allows, about, and the drive in its face from where that just stops the craft, kept on past the stop.
    A line begins with the keys to press now, if there are any; with none, hands off. */
export function stoneHint(k, s, SAS, { touch = false, push = DRIVE / (s.mass > 1 ? s.mass : 44000), lever = s.throttle } = {}) {
  const i = Math.round(k.next) - 1;
  if (i < 0) return '';
  const range = k[`range${i}`], closing = k[`closing${i}`], sas = Math.round(s.sas), at = touch ? 'HOLD: the Ring' : '4', about = touch ? 'HOLD: retrograde' : '3', go = touch ? 'THR up' : 'Z', shut = touch ? 'THR down' : 'X';
  const off = s.qw === undefined ? 0 : aimOff(k, i, s), want = comeAt(range), burns = s.throttle > 0.3;
  const stops = (closing * closing) / (2 * 0.92 * push) + SURE + 0.4 * Math.max(0, closing) + TAIL;
  // whatever is to be done next that is not the drive's, the drive is shut first: its lever stays where it was put
  const quiet = (keys, words) => (lever > 0.05 ? (keys ? `${shut}${touch ? ', ' : ' '}${keys}: ${words}` : `${shut}: shut the drive · ${words}`) : keys ? `${keys}: ${words}` : words);
  if (sas === SAS.retrograde) {
    const turned = off > 180 - BELLS, braking = burns && off > 90;   // the drive lit with the bells its way: that is a stop begun, and it is seen through whatever the bells do meanwhile
    if (closing <= OFF || (closing <= 0 && k[`miss${i}`] > CLEAR)) return quiet(at, 'it is off; the nose at the next, or at it again');
    if (closing <= 1) return k[`push${i}`] > 0.004 || braking ? `${go}: keep it on, it is going` : quiet(at, 'the nose at it, and in again');
    if (braking || (turned && range < stops)) return `${go}, now: brake in its face · keep it on past the stop`;
    if (closing < 0.5 * want && range > stops + 40) return quiet(at, 'too slow to brake at; the nose at it');   // as the hold was left by the last stone, or after a pass that missed
    if (!turned) return quiet('', 'the bells are coming round to it: wait');
    return quiet('', `the bells are at it · ${go} when near: ${Math.max(0, (range - stops) / closing).toFixed(0)} s`);
  }
  if (sas !== SAS.target) return closing > 0.8 * want ? quiet(about, 'the bells at the next stone') : quiet(at, 'the nose at the next stone');
  if (burns ? closing >= want - LAGS * push * s.throttle : closing > 0.8 * want) return quiet(about, 'fast enough; turn the bells to it');
  if (off > AIMED && !burns) return quiet('', 'the nose is coming round to it: wait');
  return `${go}: go, to ${want.toFixed(0)} m/s · ${Math.max(0, closing).toFixed(0)}`;
}

/** The keys a line of stoneHint's begins with, as a keyboard has them: [] where it says hands off. */
export const hintKeys = (line) => ((line.match(/^((?:[XZ34] )*[XZ34])[:,]/) || ['', ''])[1].split(' ').filter(Boolean));
