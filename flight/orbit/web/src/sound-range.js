// sound-range.js — the mountains, by ear (orbit_range.h): rock on either side that answers, each side as late as it is far, and the stronger the squarer its face stands to the way;
// a river, white where it runs steep; and where all of it comes down at once, a cataract, heard a long way off. Pure: no browser, no audio, nothing kept but what the caller hands back
// in. sound-mix.js and sound-engine.js play what this says. MIT.
//
// A steady roar thrown back is a steady roar, and nobody hears it: what one hears of a gorge in flight is that its walls are not flat. A face that stands square to one's way throws the
// sound straight back, and the next, turned a little, throws it elsewhere; at 165 m/s two or three go by in a second, on each side at their own time. So the walls are the core's own rock
// (oc_range_height), looked for level with the craft, square to the Way through the mountains, of which the core has a place every twenty-five metres or so.

import { RE, dot, siteAxes } from './frames.js';

export const RANGE_AT = { lat: 37.5, lon: -105.5, half: 32768 };             // orbit_range.h's, held equal to it by a test
const X = 0, Y = 1, Z = 2, FLOOR = 3, ALONG = 5, HX = 6, HY = 7, FIELDS = 8;   // OC_WAY_*
export const OPEN = 480;                         // m: rock further off than this is not heard to answer
const LOOKS = [25, 60, 100, 150, 210, 280, 360, 440];   // m: where rock is looked for, one place after another, when there was none or some might have come nearer
const SQUARE = 0.07;                             // m a metre: a face that goes away from one's way so fast gives back half as much of it (chosen)
const OTHER = 30, SETTLES = 45;                  // m further off or nearer from one look to the next than any rock one follows; and looks, three quarters of a second, until the other is heard
const DRY = [3500, 1900];                        // m before the pass and after it along the Way, between which there is no water: from the glacier's foot to the spring on the other side
const STEP = 20;                                 // m the water comes down at once to be a fall
const DEG = Math.PI / 180;

const num = (v) => (Number.isFinite(v) ? v : 0);
const sat = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };

const NOWHERE = Object.freeze({ closed: 0, left: 1e9, right: 1e9, leftSquare: 0, rightSquare: 0, pan: 0, river: 0, riverPan: 0, falls: 0, fallsPan: 0 });
// What is said of the mountains, and in `rock` what is kept from look to look: how far the rock on the left was found, and on the right.
export function newValley() { return { ...NOWHERE, rock: [{ far: OPEN, look: 0, steep: 1, square: 0, fresh: 0 }, { far: OPEN, look: 4, steep: 1, square: 0, fresh: 0 }] }; }

// The mountains of a core, or none. The core unpacks them when it is first asked for any of them, a third of a second's work and on a phone a second's: so it is not asked before the craft is near.
export class Mountains {
  // start: { lat, lon }, the site whose axes the page's are.
  constructor(start) {
    const A = siteAxes(start.lat, start.lon), P = siteAxes(RANGE_AT.lat, RANGE_AT.lon);
    this.start = start;
    this.middle = [RE * dot(P.up, A.east), RE * dot(P.up, A.north), RE * dot(P.up, A.up) - RE];
    this.range = undefined;
  }
  // The Range, once the craft has been within `within` m of its middle; null before that, and where the core has none. s: the core's readouts.
  near(m, s, within) {
    if (this.range === undefined && Math.hypot(s.siteE - this.middle[0], s.siteN - this.middle[1], s.siteU - this.middle[2]) < within) this.range = Range.of(m, this.start);
    return this.range || null;
  }
}

export class Range {
  // m: the core's module; null where it has no mountains.
  static of(m, start) { return typeof m._oc_range_way_out === 'function' && m._oc_range_way_out_len() > 0 ? new Range(m, start) : null; }

  constructor(m, start) {
    const at = m._oc_range_way_out() / 8, w = Float64Array.from(m.HEAPF64.subarray(at, at + m._oc_range_way_out_len()));
    this.m = m;
    this.way = w;
    this.n = w.length / FIELDS;
    this.axes = siteAxes(RANGE_AT.lat, RANGE_AT.lon);
    this.site = siteAxes(start.lat, start.lon);
    this.pass = 0;             // where in the Way its highest place is
    this.falls = null;         // where the water's height goes from one place to the next all at once; none in a core that has it run down
    for (let i = 0; i < w.length; i += FIELDS) {
      const j = (i + FIELDS) % w.length, drop = Math.abs(w[j + Z] - w[i + Z]);
      if (w[i + Z] > w[this.pass + Z]) this.pass = i;
      if (drop > STEP && Math.hypot(w[j + X] - w[i + X], w[j + Y] - w[i + Y]) < 60) this.falls = { x: (w[i + X] + w[j + X]) / 2, y: (w[i + Y] + w[j + Y]) / 2, z: (w[i + Z] + w[j + Z]) / 2, half: Math.min(w[i + FLOOR], w[j + FLOOR]), tall: drop };
    }
  }

  // The pass: m east and north on the Range's map, and over the sphere.
  top() { return [this.way[this.pass + X], this.way[this.pass + Y], this.way[this.pass + Z]]; }

  // The ground's height at a place of the Range's map, m over the sphere.
  height(x, y) {
    const { east, north, up } = this.axes, a = x / RE, b = y / RE, z = Math.sqrt(Math.max(0, 1 - a * a - b * b)), px = up[0] * z + east[0] * a + north[0] * b, py = up[1] * z + east[1] * a + north[1] * b, pz = up[2] * z + east[2] * a + north[2] * b;
    return this.m._oc_range_height(Math.asin(pz) / DEG, Math.atan2(py, px) / DEG);
  }

  // How far to the ear's right a way on the Range's map lies, m of it. view: the camera's matrixWorldInverse.
  right(ex, ny, view) {
    const { east, north } = this.axes, s = this.site;
    let E = 0, N = 0, U = 0;
    for (let k = 0; k < 3; k++) { const v = east[k] * ex + north[k] * ny; E += v * s.east[k]; N += v * s.north[k]; U += v * s.up[k]; }
    return num(view[0] * E + view[4] * U - view[8] * N);
  }

  // The rock on one side, as high as `alt`: followed from where it was found last (q), a few of the core's heights a look. nx, ny: the way out to it, level, a unit vector on the map.
  // Into q: { far: m, OPEN where there is none; square: 0 to 1, how squarely its face there stands to the way past it, and nought for some looks after other rock was found than before: its
  // answer comes at another time, and is not to be heard sliding there }.
  face(q, x, y, alt, nx, ny) {
    const rock = (d, along) => this.height(x + nx * d - ny * along, y + ny * d + nx * along) - alt;
    const was = q.far;
    q.look = (q.look + 1) % LOOKS.length;
    if (LOOKS[q.look] < q.far && rock(LOOKS[q.look], 0) > 0) q.far = LOOKS[q.look];
    q.square = 0;
    if (!(q.far < OPEN)) return;
    let d = q.far, h = rock(d, 0);
    const out = h < 0 ? 1 : -1;
    for (let k = 0, step = 5; k < 7; k++, step *= 1.7) {
      const to = Math.max(4, d + out * step), g = rock(to, 0);
      if ((g < 0) !== (h < 0)) { q.steep = Math.abs((g - h) / (to - d)); d += ((to - d) * h) / (h - g); break; }
      d = to; h = g;
      if (d <= 4 || d >= OPEN) break;
    }
    q.far = Math.min(OPEN, d);
    if (Math.abs(q.far - was) > OTHER) q.fresh = SETTLES; else if (q.fresh > 0) q.fresh--;
    if (!(q.far < OPEN) || q.fresh > 0) return;
    const turned = (rock(d, 12) - rock(d, -12)) / 24 / Math.max(0.3, q.steep);
    q.square = 1 / (1 + (turned / SQUARE) ** 2);
  }

  // Where one is among them: lat, lon, degrees; alt, m; view: the camera's matrixWorldInverse, or null. Into out (newValley): { closed: 0 to 1, how much one is between walls; left, right:
  // m to the rock on either side, facing the way the Way goes, 1e9 where there is none near; leftSquare, rightSquare: 0 to 1, how squarely it stands; pan: 1 with the right-hand one on the
  // ear's right, -1 on its left; river: 0 to 1, as near and as white; riverPan; falls: 1 at their foot; fallsPan }.
  at(lat, lon, alt, view, out) {
    Object.assign(out, NOWHERE);
    const la = num(lat) * DEG, lo = num(lon) * DEG, { east, north, up } = this.axes, px = Math.cos(la) * Math.cos(lo), py = Math.cos(la) * Math.sin(lo), pz = Math.sin(la), w = this.way;
    const x = RE * (px * east[0] + py * east[1] + pz * east[2]), y = RE * (px * north[0] + py * north[1] + pz * north[2]);
    if (!(px * up[0] + py * up[1] + pz * up[2] > 0.99) || Math.abs(x) > RANGE_AT.half || Math.abs(y) > RANGE_AT.half || !(alt < 5000) || !Number.isFinite(alt)) { for (const q of out.rock) q.far = OPEN; return out; }
    let best = 0, least = Infinity;
    for (let i = 0; i < w.length; i += FIELDS) { const dx = x - w[i + X], dy = y - w[i + Y], d = dx * dx + dy * dy; if (d < least) { least = d; best = i; } }
    const hx = w[best + HX], hy = w[best + HY], off = (x - w[best + X]) * hy - (y - w[best + Y]) * hx, over = alt - w[best + Z];   // off: m to the right of the Way
    const [l, r] = out.rock;
    this.face(l, x, y, alt, -hy, hx);
    this.face(r, x, y, alt, hy, -hx);
    if (l.far < OPEN) { out.left = l.far; out.leftSquare = l.square; }
    if (r.far < OPEN) { out.right = r.far; out.rightSquare = r.square; }
    out.closed = (1 - smooth(230, 340, l.far)) * (1 - smooth(230, 340, r.far));
    // the river, by how steep it is there: a hundred and fifty metres of it; and over the pass, from the glacier's foot to the spring on the other side, there is none
    const on = ((best / FIELDS + 6) % this.n) * FIELDS, run = Math.hypot(w[on + X] - w[best + X], w[on + Y] - w[best + Y]), falls = run > 1 ? Math.abs(w[on + Z] - w[best + Z]) / run : 0, past = w[best + ALONG] - w[this.pass + ALONG];
    const white = Math.sqrt(sat((falls - 0.002) / 0.1)) * (1 - smooth(-DRY[0] - 200, -DRY[0], past) * (1 - smooth(DRY[1], DRY[1] + 200, past))), away = Math.hypot(Math.max(0, over), off);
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
