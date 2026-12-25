// shore-built.js — what is built on the island, as shapes made by code round the boxes the core is solid at (core/shore.cpp, BOXES; orbit_shore.h): a
// lighthouse on its knoll, the keeper's house, a mole of stone round the harbour's basin with a light on its end, two sheds on the apron; and the boats,
// which are not solid. In the island's own ways: x shoreward of its foot, y up, z to the right; m. No particular lighthouse, harbour or boat: all made
// up. No three.js here. MIT.

import { RE } from './frames.js';
import { Shape, boxesOf } from './rig-shape.js';

export const SHORE_KIND = { lighthouse: 0, house: 1, mole: 2, beacon: 3, shed: 4 };   // orbit_shore.h
export const MADE_OF = { paint: 0, stone: 1, pane: 2, roof: 3, wood: 4, hull: 5, lamp: 6 };   // for the shader (shore-shade.js, BUILT_FRAGMENT)
const WHITE = [0.74, 0.74, 0.71], RED = [0.40, 0.05, 0.035], STONE = [0.30, 0.29, 0.27], SLATE = [0.085, 0.09, 0.10], DARK = [0.03, 0.033, 0.036], WOOD = [0.20, 0.135, 0.08], TAR = [0.045, 0.04, 0.038], GLASS = [0.02, 0.028, 0.035];
const BLUE = [0.03, 0.10, 0.22], GREEN = [0.04, 0.16, 0.10], OCHRE = [0.50, 0.33, 0.06], CREAM = [0.62, 0.58, 0.46];

// The Earth is round under the island: so far under the level of its foot is the still sea at a place of it.
export const drop = (x, z) => (x * x + z * z) / (2 * RE);

/** The boxes as { x0, x1, y0, y1, z0, z1, kind }, from the core's block (oc_shore_boxes_out). */
export const builtBoxes = (block) => boxesOf(block);

// A shape moved to where it stands: its corners are its own until then.
function put(S, from, at) { for (let i = from * 3; i < S.at.length; i += 3) { S.at[i] += at[0]; S.at[i + 1] += at[1]; S.at[i + 2] += at[2]; } }
// A roof of two pitches over a box's top, its ridge along x or along z; and its gables.
function pitched(S, x0, x1, y, z0, z1, rise, alongX, wall) {
  const over = 0.45;
  if (alongX) {
    const zm = (z0 + z1) / 2;
    S.ink(SLATE, MADE_OF.roof);
    S.quad([x0 - over, y - 0.1, z0 - over], [x0 - over, y + rise, zm], [x1 + over, y + rise, zm], [x1 + over, y - 0.1, z0 - over]);
    S.quad([x1 + over, y - 0.1, z1 + over], [x1 + over, y + rise, zm], [x0 - over, y + rise, zm], [x0 - over, y - 0.1, z1 + over]);
    S.ink(wall, MADE_OF.paint);
    for (const x of [x0, x1]) { const n = [x === x0 ? -1 : 1, 0, 0], i = S.corner([x, y, z0], n); S.corner([x, y, z1], n); S.corner([x, y + rise, zm], n); S.index.push(...(x === x0 ? [i, i + 1, i + 2] : [i, i + 2, i + 1])); }
  } else {
    const xm = (x0 + x1) / 2;
    S.ink(SLATE, MADE_OF.roof);
    S.quad([x0 - over, y - 0.1, z1 + over], [xm, y + rise, z1 + over], [xm, y + rise, z0 - over], [x0 - over, y - 0.1, z0 - over]);
    S.quad([x1 + over, y - 0.1, z0 - over], [xm, y + rise, z0 - over], [xm, y + rise, z1 + over], [x1 + over, y - 0.1, z1 + over]);
    S.ink(wall, MADE_OF.paint);
    for (const z of [z0, z1]) { const n = [0, 0, z === z0 ? -1 : 1], i = S.corner([x0, y, z], n); S.corner([x1, y, z], n); S.corner([xm, y + rise, z], n); S.index.push(...(z === z0 ? [i, i + 2, i + 1] : [i, i + 1, i + 2])); }
  }
}

/** Where the lamp is, and how high its tower stands: from the lighthouse's box. */
export function lampAt(boxes) {
  const b = boxes.find((q) => q.kind === SHORE_KIND.lighthouse), x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2;
  return { at: [x, b.y1 - 5.2 - drop(x, z), z], foot: [x, z], top: b.y1, wide: 3.4 };
}

/** All of it that stands still. fine: 0 to 2. ground: (x, z) -> m, the island's own height there. */
export function built(boxes, ground, fine = 1) {
  const S = new Shape(), round = [10, 16, 24][fine];
  for (const b of boxes) {
    const from = S.at.length / 3, x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, g = ground(x, z), at = [x, -drop(x, z), z], hx = (b.x1 - b.x0) / 2, hz = (b.z1 - b.z0) / 2;
    if (b.kind === SHORE_KIND.lighthouse) {
      const top = b.y1, walk = top - 8.2;   // the gallery's floor
      S.ink(STONE, MADE_OF.stone).tube([0, g - 1.5, 0], [0, g + 1.6, 0], 4.45, 4.3, round, true);
      // the tower, white, with one broad band of red; it tapers
      const r = (y) => 4.1 - 1.55 * ((y - g) / (walk - g));
      const bands = [[g + 1.6, g + 14, WHITE], [g + 14, g + 23, RED], [g + 23, walk - 0.8, WHITE]];
      for (const [y0, y1, c] of bands) S.ink(c, MADE_OF.paint).tube([0, y0, 0], [0, y1, 0], r(y0), r(y1), round);
      // the gallery: a corbel, a floor, a rail; the lantern, its glass, its roof and its vane
      S.ink(DARK, MADE_OF.paint).tube([0, walk - 0.8, 0], [0, walk, 0], r(walk), 3.7, round);
      S.tube([0, walk, 0], [0, walk + 0.18, 0], 3.7, 3.7, round, true);
      const ring = Array.from({ length: 13 }, (_, i) => [3.55 * Math.cos((i * Math.PI) / 6), walk + 0.18, 3.55 * Math.sin((i * Math.PI) / 6)]);
      S.rail(ring, 1.1);
      S.ink(WHITE, MADE_OF.paint).tube([0, walk + 0.18, 0], [0, walk + 1.5, 0], 2.25, 2.25, round);
      S.ink(GLASS, MADE_OF.pane).tube([0, walk + 1.5, 0], [0, walk + 4.6, 0], 2.2, 2.2, round);
      for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, p = [2.22 * Math.cos(a), 0, 2.22 * Math.sin(a)]; S.ink(DARK, MADE_OF.paint).tube([p[0], walk + 1.5, p[2]], [p[0], walk + 4.6, p[2]], 0.06, 0.06, 3); }
      S.ink(RED, MADE_OF.roof).tube([0, walk + 4.6, 0], [0, walk + 6.9, 0], 2.55, 0.35, round);
      S.ink(DARK, MADE_OF.paint).tube([0, walk + 6.9, 0], [0, top, 0], 0.09, 0.05, 4);
      S.tube([0, walk + 7.3, 0], [0, walk + 7.5, 0], 0.32, 0.32, 8, true);
      // the lens, which is what turns: two bull's eyes back to back, seen through the glass
      S.ink([0.55, 0.6, 0.55], MADE_OF.lamp).tube([0, walk + 2.2, 0], [0, walk + 3.9, 0], 0.75, 0.75, 10, true);
      // a door, and windows up the stair, each a dark pane set a little into the wall
      const pane = (y, a, w, h) => { const rr = r(y) + 0.03, c = Math.cos(a), s = Math.sin(a), n = [c, 0, s], t = [-s, 0, c]; S.ink(GLASS, MADE_OF.pane).quad([rr * c - t[0] * w, y, rr * s - t[2] * w], [rr * c + t[0] * w, y, rr * s + t[2] * w], [rr * c + t[0] * w, y + h, rr * s + t[2] * w], [rr * c - t[0] * w, y + h, rr * s - t[2] * w], n); };
      S.ink(GREEN, MADE_OF.paint);
      { const rr = 4.36, a = Math.PI, c = Math.cos(a), s = Math.sin(a); S.quad([rr * c, g + 0.2, rr * s + 0.6], [rr * c, g + 0.2, rr * s - 0.6], [rr * c, g + 2.3, rr * s - 0.6], [rr * c, g + 2.3, rr * s + 0.6], [c, 0, s]); }
      for (let i = 0; i < 4; i++) pane(g + 6 + i * 7.2, 0.9 + i * 1.7, 0.36, 1.25);
    } else if (b.kind === SHORE_KIND.house) {
      S.ink(WHITE, MADE_OF.paint).box(-hx, hx, g - 1, g + 3.3, -hz, hz, 'yY');
      pitched(S, -hx, hx, g + 3.3, -hz, hz, b.y1 - g - 3.3 - 0.7, false, WHITE);
      S.ink(STONE, MADE_OF.stone).box(hx - 1.5, hx - 0.7, g + 3.3, b.y1, -0.5, 0.5, 'y');
      S.ink(GLASS, MADE_OF.pane);
      for (const z of [-2.6, 2.6]) S.quad([-hx - 0.02, g + 1.1, z + 0.55], [-hx - 0.02, g + 1.1, z - 0.55], [-hx - 0.02, g + 2.4, z - 0.55], [-hx - 0.02, g + 2.4, z + 0.55], [-1, 0, 0]);
      S.ink(GREEN, MADE_OF.paint).quad([-hx - 0.02, g, 0.5], [-hx - 0.02, g, -0.5], [-hx - 0.02, g + 2.1, -0.5], [-hx - 0.02, g + 2.1, 0.5], [-1, 0, 0]);
    } else if (b.kind === SHORE_KIND.mole) {
      // stone, a little wider at its foot; a kerb along either edge of its top; posts to tie up to
      const lean = 0.9, y0 = b.y0, y1 = b.y1, long = hx > hz;
      S.ink(STONE, MADE_OF.stone);
      S.quad([-hx - lean, y0, -hz - lean], [-hx - lean, y0, hz + lean], [-hx, y1, hz], [-hx, y1, -hz]);
      S.quad([hx + lean, y0, hz + lean], [hx + lean, y0, -hz - lean], [hx, y1, -hz], [hx, y1, hz]);
      S.quad([hx + lean, y0, -hz - lean], [-hx - lean, y0, -hz - lean], [-hx, y1, -hz], [hx, y1, -hz]);
      S.quad([-hx - lean, y0, hz + lean], [hx + lean, y0, hz + lean], [hx, y1, hz], [-hx, y1, hz]);
      S.quad([-hx, y1, hz], [hx, y1, hz], [hx, y1, -hz], [-hx, y1, -hz], [0, 1, 0]);
      for (const side of [-1, 1]) { if (long) S.box(-hx, hx, y1, y1 + 0.28, side * hz - (side > 0 ? 0.5 : 0), side * hz + (side > 0 ? 0 : 0.5), 'y'); else S.box(side * hx - (side > 0 ? 0.5 : 0), side * hx + (side > 0 ? 0 : 0.5), y1, y1 + 0.28, -hz, hz, 'y'); }
      const n = Math.max(2, Math.round((long ? 2 * hx : 2 * hz) / 22));
      S.ink(DARK, MADE_OF.paint);
      for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n) * 2 - 1, p = long ? [t * hx, y1 + 0.28, -hz + 1.1] : [-hx + 1.1, y1 + 0.28, t * hz]; S.tube(p, [p[0], p[1] + 0.55, p[2]], 0.16, 0.2, 6, true); }
    } else if (b.kind === SHORE_KIND.beacon) {
      S.ink(WHITE, MADE_OF.paint).tube([0, b.y0, 0], [0, b.y1 - 1.2, 0], 0.55, 0.38, 8);
      S.ink(RED, MADE_OF.paint).tube([0, b.y1 - 1.2, 0], [0, b.y1 - 0.9, 0], 0.7, 0.7, 8, true);
      S.ink([0.7, 0.1, 0.05], MADE_OF.lamp).tube([0, b.y1 - 0.9, 0], [0, b.y1 - 0.3, 0], 0.3, 0.3, 8, true);
      S.ink(RED, MADE_OF.roof).tube([0, b.y1 - 0.3, 0], [0, b.y1, 0], 0.45, 0.05, 8);
    } else if (b.kind === SHORE_KIND.shed) {
      const eaves = b.y1 - 1.9;
      S.ink(TAR, MADE_OF.wood).box(-hx, hx, g - 1, eaves, -hz, hz, 'yY');
      pitched(S, -hx, hx, eaves, -hz, hz, b.y1 - eaves, hx > hz, TAR);
      S.ink(WOOD, MADE_OF.wood).quad([hx + 0.02, g, -1.6], [hx + 0.02, g, 1.6], [hx + 0.02, g + 2.6, 1.6], [hx + 0.02, g + 2.6, -1.6], [1, 0, 0]);
    }
    put(S, from, at);
  }
  return S;
}

// ---- the boats ---------------------------------------------------------------------------------------------------------
// Where each lies, by the island's ways: x, z; the way its bow points, rad from x toward z; how long it is, m; what it is painted; whether it has a house.
export const BOATS = [
  { x: 640, z: 748, turn: 0.04, long: 9.5, paint: BLUE, house: true }, { x: 706, z: 749, turn: Math.PI + 0.05, long: 7.2, paint: GREEN, house: false },
  { x: 622, z: 862, turn: Math.PI / 2 - 0.06, long: 11.5, paint: RED, house: true }, { x: 621, z: 948, turn: Math.PI / 2 + 0.04, long: 6.4, paint: OCHRE, house: false },
  { x: 768, z: 905, turn: 2.2, long: 8.4, paint: CREAM, house: true }, { x: 965, z: 1140, turn: 2.6, long: 10.2, paint: BLUE, house: true },
];
export const DRAUGHT = 0.55;   // m: of its keel under the water it floats in, for one ten metres long

/** One of them, its own ways: x ahead, y up from its waterline, z to starboard. */
export function boat({ long, paint, house }, fine = 1) {
  const S = new Shape(), n = [8, 12, 18][fine], k = long / 10, half = long / 2, beam = 1.55 * k;
  const sheer = (t) => (0.62 + 0.55 * t * t * (t > 0 ? 1 : 0.35)) * k, wide = (t, y) => beam * Math.pow(Math.max(0, 1 - Math.abs(t) ** (t > 0 ? 2.2 : 5)), 0.6) * (0.45 + 0.55 * Math.min(1, Math.max(0, (y + DRAUGHT * k) / (0.9 * k))));
  const ys = [-DRAUGHT, -0.2, 0.12, 0.45, 1].map((u) => u), rows = [];
  for (let i = 0; i <= n; i++) { const t = (i / n) * 2 - 1; rows.push(ys.map((u) => { const y = u < 1 ? u * k : sheer(t); return [t * half, y, wide(t, y)]; })); }
  for (const g of [-1, 1]) {
    const first = S.at.length / 3;
    rows.forEach((row, i) => row.forEach((p, j) => {
      const a = rows[Math.min(n, i + 1)][j], b = rows[Math.max(0, i - 1)][j], c = row[Math.min(ys.length - 1, j + 1)], d = row[Math.max(0, j - 1)];
      const u = [a[0] - b[0], a[1] - b[1], g * (a[2] - b[2])], v = [c[0] - d[0], c[1] - d[1], g * (c[2] - d[2])], m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]].map((q) => q * g), l = Math.hypot(...m) || 1;
      S.ink(p[1] < 0.02 * k ? TAR : j === ys.length - 1 ? WHITE : paint, MADE_OF.hull).corner([p[0], p[1], g * p[2]], m.map((q) => q / l));
    }));
    const w = ys.length;
    for (let i = 0; i < n; i++) for (let j = 0; j + 1 < w; j++) { const q = first + i * w + j; S.index.push(...(g > 0 ? [q, q + w, q + 1, q + 1, q + w, q + w + 1] : [q, q + 1, q + w, q + 1, q + w + 1, q + w])); }
  }
  // the deck inside its gunwale, thwarts, and on the larger ones a house forward of amidships with a mast behind it
  S.ink(WOOD, MADE_OF.wood);
  for (let i = 0; i < n; i++) { const t0 = (i / n) * 2 - 1, t1 = ((i + 1) / n) * 2 - 1, y = 0.42 * k; S.quad([t0 * half, y, wide(t0, y) * 0.94], [t1 * half, y, wide(t1, y) * 0.94], [t1 * half, y, -wide(t1, y) * 0.94], [t0 * half, y, -wide(t0, y) * 0.94], [0, 1, 0]); }
  for (const t of [-0.45, 0.5]) S.box(t * half - 0.12 * k, t * half + 0.12 * k, 0.42 * k, 0.6 * k, -wide(t, 0.6 * k) * 0.95, wide(t, 0.6 * k) * 0.95, 'y');
  if (house) {
    S.ink(WHITE, MADE_OF.paint).box(0.02 * half, 0.42 * half, 0.42 * k, 1.75 * k, -0.62 * beam, 0.62 * beam, 'y');
    S.ink(GLASS, MADE_OF.pane).box(0.2 * half, 0.425 * half, 1.1 * k, 1.5 * k, -0.56 * beam, 0.56 * beam, 'xyY');
    S.ink(DARK, MADE_OF.paint).tube([-0.02 * half, 0.42 * k, 0], [-0.02 * half, 3.6 * k, 0], 0.07 * k, 0.045 * k, 5);
    S.tube([-0.02 * half, 2.2 * k, 0], [-0.55 * half, 1.5 * k, 0], 0.04 * k, 0.035 * k, 4);
  }
  return S;
}

/**
 * Where a boat lies now: on the water the core is solid at, or on the ground where that has gone from under it. level: (x, z) -> m, the water's height in the
 * island's ways; ground: the same of the island. { p: [x, y, z], turn, pitch, roll, aground }.
 */
export function boatNow(b, level, ground, t, i = 0) {
  const k = b.long / 10, c = Math.cos(b.turn), s = Math.sin(b.turn), at = (ahead, right) => [b.x + c * ahead - s * right, b.z + s * ahead + c * right];
  const h = (ahead, right) => { const [x, z] = at(ahead, right); return Math.max(level(x, z), ground(x, z) + DRAUGHT * k); };
  const bow = h(0.35 * b.long, 0), stern = h(-0.35 * b.long, 0), port = h(0, -1.1 * k), star = h(0, 1.1 * k), mid = (bow + stern + port + star) / 4, aground = mid > level(b.x, b.z) + 0.05;
  const live = aground ? 0 : 1;   // what the harbour's own small water does to it, which is paint: under a hand's breadth
  return { p: [b.x, mid + live * 0.03 * Math.sin(0.9 * t + 1.7 * i) - drop(b.x, b.z), b.z], turn: b.turn, pitch: Math.atan2(bow - stern, 0.7 * b.long) + live * 0.012 * Math.sin(0.7 * t + i),
    roll: Math.atan2(star - port, 2.2 * k) + live * 0.035 * Math.sin(1.1 * t + 2.3 * i) + (aground ? 0.22 : 0), aground };
}
