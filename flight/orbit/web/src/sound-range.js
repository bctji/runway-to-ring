// sound-range.js — the mountains, by ear (orbit_range.h): a gorge whose two walls answer, each as late as it is far; a river, white where it runs steep; and where all of it comes down at
// once, a cataract, heard a long way off. Pure: no browser,
// no audio, nothing kept but what the caller hands back in. sound-mix.js and sound-engine.js play what this says. MIT.
//
// The core has the Way through the mountains, a place every twenty-five metres or so: the water's height there, half the width of the level ground, and how high the walls stand that
// close it in. From the nearest of those one knows how far off either wall is for whoever flies there, and on which hand. What is chosen: that a wall leans back by LEANS of its height.

import { RE, dot, siteAxes } from './frames.js';

export const RANGE_AT = { lat: 37.5, lon: -105.5, half: 32768 };             // orbit_range.h's, held equal to it by a test
const X = 0, Y = 1, Z = 2, FLOOR = 3, RIM = 4, HX = 6, HY = 7, FIELDS = 8;   // OC_WAY_*
const LEANS = 0.27;
const STEP = 20;                                                             // m the water comes down at once to be a fall

const num = (v) => (Number.isFinite(v) ? v : 0);
const sat = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };

const NOWHERE = Object.freeze({ closed: 0, left: 1e9, right: 1e9, pan: 0, river: 0, riverPan: 0, falls: 0, fallsPan: 0 });
export function newValley() { return { ...NOWHERE }; }

export class Range {
  // m: the core's module; null where it has no mountains. start: { lat, lon }, the site whose axes the page's are.
  static of(m, start) { return typeof m._oc_range_way_out === 'function' && m._oc_range_way_out_len() > 0 ? new Range(m, start) : null; }

  constructor(m, start) {
    const at = m._oc_range_way_out() / 8;
    this.way = Float64Array.from(m.HEAPF64.subarray(at, at + m._oc_range_way_out_len()));
    this.n = this.way.length / FIELDS;
    this.axes = siteAxes(RANGE_AT.lat, RANGE_AT.lon);
    this.site = siteAxes(start.lat, start.lon);
    // the falls: where the water's height goes from one place of the Way to the next all at once; none in a core that has it run down
    this.falls = null;
    for (let i = 0; i < this.way.length; i += FIELDS) {
      const w = this.way, j = (i + FIELDS) % w.length, drop = Math.abs(w[j + Z] - w[i + Z]);
      if (drop > STEP && Math.hypot(w[j + X] - w[i + X], w[j + Y] - w[i + Y]) < 60) this.falls = { x: (w[i + X] + w[j + X]) / 2, y: (w[i + Y] + w[j + Y]) / 2, z: (w[i + Z] + w[j + Z]) / 2, half: Math.min(w[i + FLOOR], w[j + FLOOR]), tall: drop };
    }
  }

  // The highest place of the Way, the pass: m east and north on the Range's map, and over the sphere.
  top() { let i = 0; for (let j = 0; j < this.way.length; j += FIELDS) if (this.way[j + Z] > this.way[i + Z]) i = j; return [this.way[i + X], this.way[i + Y], this.way[i + Z]]; }

  // How far to the ear's right a way on the Range's map lies, m of it. view: the camera's matrixWorldInverse.
  right(ex, ny, view) {
    const { east, north } = this.axes, s = this.site;
    let E = 0, N = 0, U = 0;
    for (let k = 0; k < 3; k++) { const v = east[k] * ex + north[k] * ny; E += v * s.east[k]; N += v * s.north[k]; U += v * s.up[k]; }
    return num(view[0] * E + view[4] * U - view[8] * N);
  }

  // Where one is among them: lat, lon, degrees; alt, m; view: the camera's matrixWorldInverse, or null. Into out: { closed: 0 to 1, how much one is between walls; left, right: m to
  // each, facing the way the Way goes; pan: 1 with the right-hand one on the ear's right, -1 on its left; river: 0 to 1, as near and as white; riverPan; falls: 1 at their foot; fallsPan }.
  at(lat, lon, alt, view, out) {
    Object.assign(out, NOWHERE);
    const la = (num(lat) * Math.PI) / 180, lo = (num(lon) * Math.PI) / 180, p = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)], { east, north, up } = this.axes;
    const x = RE * dot(p, east), y = RE * dot(p, north), w = this.way;
    if (!(dot(p, up) > 0.99) || Math.abs(x) > RANGE_AT.half || Math.abs(y) > RANGE_AT.half || !(alt < 5000) || !Number.isFinite(alt)) return out;
    let best = 0, least = Infinity;
    for (let i = 0; i < w.length; i += FIELDS) { const dx = x - w[i + X], dy = y - w[i + Y], d = dx * dx + dy * dy; if (d < least) { least = d; best = i; } }
    const hx = w[best + HX], hy = w[best + HY], off = (x - w[best + X]) * hy - (y - w[best + Y]) * hx, rim = w[best + RIM], over = alt - w[best + Z];   // off: m to the right of the Way
    const half = w[best + FLOOR] + LEANS * Math.max(0, over);
    out.closed = smooth(90, 340, rim) * (1 - smooth(0.7 * rim, 1.2 * rim, over)) * (1 - smooth(half, half + 120, Math.abs(off)));
    out.left = Math.max(4, half + off);
    out.right = Math.max(4, half - off);
    // the river, by how steep it is there: a hundred and fifty metres of it
    const on = ((best / FIELDS + 6) % this.n) * FIELDS, run = Math.hypot(w[on + X] - w[best + X], w[on + Y] - w[best + Y]), falls = run > 1 ? Math.abs(w[on + Z] - w[best + Z]) / run : 0;
    const white = Math.sqrt(sat((falls - 0.002) / 0.1)), away = Math.hypot(Math.max(0, over), off);
    out.river = (white * (1 + 0.6 * out.closed)) / (1.6 * (1 + (away / 60) ** 1.3));
    if (view) {   // the Way's right hand, in the page's axes, against the ear's
      out.pan = Math.min(1, Math.max(-1, this.right(hy, -hx, view)));
      out.riverPan = (-out.pan * off) / Math.max(20, away);
    }
    // a wall of falling water, as wide as the floor is: by how far its nearer part is
    const f = this.falls;
    if (f) {
      const dx = f.x - x, dy = f.y - y, far = Math.hypot(dx, dy, alt - f.z), d = Math.max(0, far - 0.6 * f.half);
      out.falls = 1 / (1 + (d / (3 * f.tall)) ** 1.25);
      if (view) out.fallsPan = this.right(dx, dy, view) / Math.max(far, f.half);
    }
    return out;
  }
}
