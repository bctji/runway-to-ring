// shore-land.js — the island's ground for the page, without a browser: the core's own lattice read off it (oc_shore_by), and a mesh whose corners
// stand on that lattice and whose squares are cut as the core cuts them (orbit_shore.h), so that what is drawn is where the ground is. Where the
// ground is flat enough a coarser square does, by so much as a tier lets it be off. In the island's own ways: x shoreward along the way the great
// wave goes, y up, z to the right of that way, from its foot, which is the still sea's level at the middle of its seaward waterline. MIT.

import { RE, add, cross, dot, scale, sub, unit } from './frames.js';
import { LEVEL, TO_SHORE } from './sea-level.js';
import { SHORE } from './shore-level.js';

// m, from the foot: the piece of the lattice that is drawn, in blocks of BLOCK squares; and how far a tier's mesh may lie from the lattice, m, with the coarsest and the finest square it may use
export const FIELD = { a0: -1600, a1: 1520, b0: -4800, b1: 4800, block: 8 };
export const TIERS = { low: { off: 0.8, least: 1, most: 0.8 }, medium: { off: 0.2, least: 1, most: 0.2 }, high: { off: 0.03, least: 1, most: 0.03 }, ultra: { off: 0.01, least: 1, most: 0.01 } };   // most: m, where the finest square a tier may use is still too coarse
const DEEP = -19;                // m: a block wholly under this is never laid bare, and is not drawn

/** A place so far along the way to the shore and aside of it, h m over the sphere, Earth-fixed from the Earth's middle (sea.cpp, seaPlace). */
export function ecefBy(along, aside, h = 0) {
  const x = along * TO_SHORE[0] + aside * TO_SHORE[1], y = along * TO_SHORE[1] - aside * TO_SHORE[0];
  const p = add(add(scale(LEVEL.up, Math.sqrt(RE * RE - x * x - y * y)), scale(LEVEL.east, x)), scale(LEVEL.north, y));
  return scale(p, (RE + h) / RE);
}
/** The island's own frame, Earth-fixed: its foot, and its three ways. */
export function frame() {
  const foot = ecefBy(SHORE.at, 0), y = unit(foot), ahead = sub(ecefBy(SHORE.at + 100, 0), ecefBy(SHORE.at - 100, 0)), x = unit(sub(ahead, scale(y, dot(ahead, y))));
  return { foot, x, y, z: cross(x, y) };
}
/** A place on the lattice in the island's own ways. */
export function inIsland(F, a, b, h) { const p = sub(ecefBy(SHORE.at + a, b, h), F.foot); return [dot(p, F.x), dot(p, F.y), dot(p, F.z)]; }

/** The core's heights on the lattice over FIELD, row by row along; in steps (a generator): { na, nb, h }. by: (along, aside) -> m, the core's oc_shore_by. */
export function* latticeOf(by, rows = 12) {
  const G = SHORE.grid, na = Math.round((FIELD.a1 - FIELD.a0) / G) + 1, nb = Math.round((FIELD.b1 - FIELD.b0) / G) + 1, h = new Float32Array(na * nb);
  for (let i = 0; i < na; i++) {
    for (let j = 0; j < nb; j++) h[i * nb + j] = by(SHORE.at + FIELD.a0 + i * G, FIELD.b0 + j * G);
    if (i % rows === rows - 1) yield;
  }
  return { na, nb, h };
}

/** The lattice's height at any place of the field, as the core has it between corners: m. */
export function heightIn(L, a, b) {
  const G = SHORE.grid, x = (a - FIELD.a0) / G, y = (b - FIELD.b0) / G, i = Math.min(L.na - 2, Math.max(0, Math.floor(x))), j = Math.min(L.nb - 2, Math.max(0, Math.floor(y))), p = x - i, q = y - j;
  const at = (di, dj) => L.h[(i + di) * L.nb + j + dj];
  return p + q < 1 ? at(0, 0) + (at(1, 0) - at(0, 0)) * p + (at(0, 1) - at(0, 0)) * q : at(1, 1) + (at(0, 1) - at(1, 1)) * (1 - p) + (at(1, 0) - at(1, 1)) * (1 - q);
}

// How far the flat pieces of squares `step` lattice squares wide lie from the lattice, at the most, in a block.
function sag(L, i0, j0, n, step) {
  let worst = 0;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
    if (i % step === 0 && j % step === 0) continue;
    const ci = Math.min(n - step, i - (i % step)), cj = Math.min(n - step, j - (j % step)), p = (i - ci) / step, q = (j - cj) / step, at = (di, dj) => L.h[(i0 + ci + di * step) * L.nb + j0 + cj + dj * step];
    const flat = p + q <= 1 ? at(0, 0) + (at(1, 0) - at(0, 0)) * p + (at(0, 1) - at(0, 0)) * q : at(1, 1) + (at(0, 1) - at(1, 1)) * (1 - p) + (at(1, 0) - at(1, 1)) * (1 - q);
    worst = Math.max(worst, Math.abs(flat - L.h[(i0 + i) * L.nb + j0 + j]));
  }
  return worst;
}

/**
 * The mesh for a tier, in steps: { at: Float32Array of x, y, z; way: Int8Array of normals, 4 each; high: Float32Array, m over the sphere; index; squares: how many of
 * each width; off: the furthest any of it lies from the lattice, m }.
 */
export function* meshOf(L, tier = 'high', blocks = 240) {
  const T = TIERS[tier] || TIERS.medium, G = SHORE.grid, n = FIELD.block, F = frame(), at = [], way = [], high = [], index = [], squares = {};
  let off = 0, done = 0;
  const slope = (i, j) => {   // the ground's own lean there, by its neighbours on the lattice
    const h = (a, b) => L.h[Math.min(L.na - 1, Math.max(0, a)) * L.nb + Math.min(L.nb - 1, Math.max(0, b))];
    const v = unit([-(h(i + 1, j) - h(i - 1, j)) / (2 * G), 1, -(h(i, j + 1) - h(i, j - 1)) / (2 * G)]);
    return v.map((c) => Math.round(127 * c));
  };
  for (let i0 = 0; i0 + n < L.na; i0 += n) for (let j0 = 0; j0 + n < L.nb; j0 += n) {
    let top = -1e9;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) top = Math.max(top, L.h[(i0 + i) * L.nb + j0 + j]);
    if (top < DEEP) continue;
    let step = n, lies = sag(L, i0, j0, n, n);
    while (step > T.least && lies > T.off) { step /= 2; lies = step === 1 ? 0 : sag(L, i0, j0, n, step); }
    off = Math.max(off, lies);
    squares[step] = (squares[step] || 0) + (n / step) ** 2;
    const base = at.length / 3, side = n / step + 1;
    for (let i = 0; i < side; i++) for (let j = 0; j < side; j++) {
      const gi = i0 + i * step, gj = j0 + j * step, h = L.h[gi * L.nb + gj];
      at.push(...inIsland(F, FIELD.a0 + gi * G, FIELD.b0 + gj * G, h));
      way.push(...slope(gi, gj), 0);
      high.push(h);
    }
    for (let i = 0; i < side - 1; i++) for (let j = 0; j < side - 1; j++) {   // cut from (1, 0) to (0, 1), as the core cuts it
      const a = base + i * side + j, b = a + side, c = a + 1, d = b + 1;
      index.push(a, c, b, b, c, d);
    }
    if (++done % blocks === 0) yield;
  }
  return { at: new Float32Array(at), way: new Int8Array(way), high: new Float32Array(high), index: new Uint32Array(index), squares, off };
}

/** The lattice as a map for the card: half floats, a row for each step along, a column for each aside; and how a place finds its texel: [a0, b0, 1 / (G na), 1 / (G nb)] with half a texel's offset in the shader. */
export function bedMap(L, toHalf) {
  const data = new Uint16Array(L.na * L.nb);
  for (let i = 0; i < data.length; i++) data[i] = toHalf(Math.max(-60, L.h[i]));
  return { data, wide: L.nb, tall: L.na };
}

/**
 * The sheet that lies on the shallow water about the island, for what is seen through it and for the foam on it: squares `step` lattice squares wide wherever the
 * ground under one is neither dry nor deeper than `deep`, at the still sea's level, in the island's own ways. { at, index }.
 */
export function sheetOf(L, step = 2, deep = -7.5) {
  const G = SHORE.grid, F = frame(), at = [], index = [], seen = new Map();
  const corner = (i, j) => { const k = i * L.nb + j; let n = seen.get(k); if (n === undefined) { n = at.length / 3; at.push(...inIsland(F, FIELD.a0 + i * G, FIELD.b0 + j * G, 0)); seen.set(k, n); } return n; };
  for (let i = 0; i + step < L.na; i += step) for (let j = 0; j + step < L.nb; j += step) {
    let low = 1e9, top = -1e9;
    for (let a = 0; a <= step; a++) for (let b = 0; b <= step; b++) { const h = L.h[(i + a) * L.nb + j + b]; low = Math.min(low, h); top = Math.max(top, h); }
    if (low > 0.9 || top < deep) continue;
    const a = corner(i, j), b = corner(i + step, j), c = corner(i, j + step), d = corner(i + step, j + step);
    index.push(a, c, b, b, c, d);
  }
  return { at: new Float32Array(at), index: new Uint32Array(index) };
}
