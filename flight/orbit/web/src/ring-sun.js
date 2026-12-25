// Where the Sun reaches inside the open Ring, in plain numbers: over a rim wall's top, past the yokes across the band and
// the spokes. ring-light.js says the same to the graphics card, term for term. For whatever asks whether a place is in
// the Sun: the tests, the craft's own light, a sound that knows day from night. No three.js here. MIT.
//
// Everything is in the Ring's frame: y the axis, a point at angle a and radius r at (r sin a, y, r cos a).

import { RING } from './core.js';

export const EDGE = RING.width / 2 - 30;   // m: the rim walls' inner faces, from the Ring's plane (over the deck, HALF)
export const HALF = RING.width / 2;
// The yoke across the band at each spoke's end (orbit_core.h's, by way of core.js): from r0 to r1 from the axis,
// `half` metres each way round from the spoke's line.
export const YOKE = RING.yoke;
export const SUN = 0.00465;                // rad: half the Sun's width, which softens a shadow's edge by its distance
export const STEP = (2 * Math.PI) / RING.spokes;   // rad from one spoke to the next
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function offSpoke(x, z, k = Math.round(Math.atan2(x, z) / STEP)) { const a = Math.atan2(x, z) - k * STEP; return [Math.atan2(Math.sin(a), Math.cos(a)), k]; }

// How much of the Sun reaches the point p in the band, d the unit way to the Sun: over the wall's top on the Sun's
// side, past the yokes (solid) and the spokes (a lattice round a lift tube: two fifths of the light). As the
// shaders' sunReach, term for term; a test holds it to a line walked against the solid shapes themselves.
export function sunOver(p, d, edge = EDGE) {
  const side = d[1] < 0 ? -1 : 1, ay = Math.max(Math.abs(d[1]), 1e-3), out = (p[0] + ((edge - side * p[1]) / ay) * d[0]) * d[0] + (p[2] + ((edge - side * p[1]) / ay) * d[2]) * d[2] > 0;
  // light on its way in toward the axis is cut by the wall's inner edge, on its way out by its outer one
  const t = ((out ? HALF : edge) - side * p[1]) / ay, x = p[0] + t * d[0], z = p[2] + t * d[2], soft = 1 + SUN * t;
  const v = smoothstep(-soft, soft, RING.rim - Math.hypot(x, z));
  return v > 0 ? v * (1 - frameShade(p, d)) : 0;
}
export function frameShade(p, d) {
  let shade = 0;
  const a = d[0] * d[0] + d[2] * d[2], b = p[0] * d[0] + p[2] * d[2], rr = p[0] * p[0] + p[2] * p[2];
  const D1 = b * b - a * (rr - YOKE.r1 * YOKE.r1), D0 = b * b - a * (rr - YOKE.r0 * YOKE.r0);
  if (b < 0 && D1 > 0 && rr > YOKE.r1 * YOKE.r1) {
    const t1 = (-b - Math.sqrt(D1)) / a, t0 = D0 > 0 ? (-b - Math.sqrt(D0)) / a : -b / a;
    const [o1, k] = offSpoke(p[0] + t1 * d[0], p[2] + t1 * d[2]), [o0] = offSpoke(p[0] + t0 * d[0], p[2] + t0 * d[2], k);
    const s1 = o1 * YOKE.r1, s0 = o0 * YOKE.r0, soft = 0.5 + SUN * t1;
    if (Math.abs(p[1] + t1 * d[1]) < HALF) shade = smoothstep(-soft, soft, Math.min(Math.max(s0, s1), YOKE.half) - Math.max(Math.min(s0, s1), -YOKE.half));
  }
  const ts = -p[1] / (Math.abs(d[1]) > 1e-4 ? d[1] : 1e-4);
  if (ts > 0) {
    const x = p[0] + ts * d[0], z = p[2] + ts * d[2], r = Math.hypot(x, z), [o, k] = offSpoke(x, z);
    if (r * Math.cos(o) > RING.collar.r && r < YOKE.r0) {
      const across = Math.abs(d[0] * Math.cos(k * STEP) - d[2] * Math.sin(k * STEP)), slide = ((RING.spoke / 2) * across) / Math.max(Math.abs(d[1]), 0.05);
      const soft = 1 + SUN * ts, m = Math.abs(r * Math.sin(o)), h = RING.spoke / 2 + slide;
      shade = Math.max(shade, 0.42 * smoothstep(h + soft, h - soft, m), 0.9 * smoothstep(9 + soft, 9 - soft, m));
    }
  }
  return shade;
}

// Where in the picture anything beyond the open Ring can be seen by an eye inside it: the box of it, as parts of the picture from
// its left and its bottom edges, { x0, x1, y0, y1 }; null where the floor, the walls and the land that curves up behind them cover it
// all, and nothing out there need be drawn. eye: the Ring's frame; axes: { fwd, right, up }, the camera's in that frame, unit; the
// vertical field of view in degrees. An eye that is not between the walls and over the floor is told the whole picture.
//
// A ray gets out if it is nearer the axis than a wall's top where it crosses that wall's outer face. Along any line across the picture
// that is a quadratic, so it is known exactly on the lines asked: the picture's own four edges, and rows between them.
const WHOLE = { x0: 0, x1: 1, y0: 0, y1: 1 }, LINES = 40, CUT = [0, 0, 0, 0, 0];
export function wayOut(eye, axes, fovDeg, aspect) {
  if (Math.abs(eye[1]) > EDGE - 1 || Math.hypot(eye[0], eye[2]) > RING.floor - 0.5) return WHOLE;
  const ty = Math.tan((fovDeg * Math.PI) / 360), tx = ty * aspect, { fwd: F, right: R, up: U } = axes;
  const top = RING.rim + 3, T2 = top * top;       // the wall taken three metres lower than it stands
  let x0 = 2, x1 = -2, y0 = 2, y1 = -2;
  for (const side of [-1, 1]) {
    const K = HALF - side * eye[1];
    // the ray f + r w for w from -1 to 1: where it gets out, as the ends of that part of it (from, to), or false
    let from = 0, to = 0;
    const along = (fx, fy, fz, rx, ry, rz) => {
      const a0 = side * fy, a1 = side * ry, X0 = eye[0] * a0 + K * fx, X1 = eye[0] * a1 + K * rx, Z0 = eye[2] * a0 + K * fz, Z1 = eye[2] * a1 + K * rz;
      const A = X1 * X1 + Z1 * Z1 - T2 * a1 * a1, B = X0 * X1 + Z0 * Z1 - T2 * a0 * a1, C = X0 * X0 + Z0 * Z0 - T2 * a0 * a0, D = B * B - A * C;
      // cut where it turns from one to the other: the two roots, and where the ray turns to this side
      const root = D > 0 ? Math.sqrt(D) : 0;
      CUT[0] = -1;
      CUT[1] = D > 0 && A !== 0 ? clamp((-B - root) / A, -1, 1) : -1;
      CUT[2] = D > 0 && A !== 0 ? clamp((-B + root) / A, -1, 1) : -1;
      CUT[3] = a1 !== 0 ? clamp(-a0 / a1, -1, 1) : -1;
      CUT[4] = 1;
      CUT.sort((p, q) => p - q);
      from = 2; to = -2;
      for (let i = 0; i < 4; i++) {
        const w = 0.5 * (CUT[i] + CUT[i + 1]);
        if (CUT[i + 1] - CUT[i] < 1e-9 || a0 + a1 * w <= 0 || A * w * w + 2 * B * w + C >= 0) continue;
        from = Math.min(from, CUT[i]);
        to = Math.max(to, CUT[i + 1]);
      }
      return to > from;
    };
    for (let j = 0; j <= LINES; j++) {
      const v = (2 * j) / LINES - 1, h = v * ty;
      if (!along(F[0] + U[0] * h, F[1] + U[1] * h, F[2] + U[2] * h, R[0] * tx, R[1] * tx, R[2] * tx)) continue;
      x0 = Math.min(x0, from); x1 = Math.max(x1, to);
      y0 = Math.min(y0, v - 2 / LINES); y1 = Math.max(y1, v + 2 / LINES);
    }
    for (const u of [-1, 1]) {
      const h = u * tx;
      if (!along(F[0] + R[0] * h, F[1] + R[1] * h, F[2] + R[2] * h, U[0] * ty, U[1] * ty, U[2] * ty)) continue;
      x0 = Math.min(x0, u); x1 = Math.max(x1, u);
      y0 = Math.min(y0, from); y1 = Math.max(y1, to);
    }
  }
  if (x1 < x0) return null;
  const m = 1.5 / LINES;                           // between two rows it may reach a little further than on either
  return { x0: clamp((x0 - m + 1) / 2, 0, 1), x1: clamp((x1 + m + 1) / 2, 0, 1), y0: clamp((y0 + 1) / 2, 0, 1), y1: clamp((y1 + 1) / 2, 0, 1) };
}
