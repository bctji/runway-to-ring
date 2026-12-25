// ship-shape.js — the supply ship that lies by the platform in the Gulf, as a shape built by code round the boxes the core is solid at (core/rig.cpp, SHIP;
// orbit_rig.h): a flared bow, a house and a bridge well forward, and behind them the long open deck with what it brings. Its own ways: x ahead, y up from its waterline
// amidships, z to starboard; m. No particular ship: it is made up. No three.js here. MIT.

import { Shape, STUFF } from './rig-shape.js';

export const SHIP_OUT = ['along', 'aside', 'up', 'pitch', 'roll', 'speed'];   // orbit_rig.h, oc_ship_out; the angles in degrees
export const SHIP_KIND = { hull: 8, house: 9, mast: 10, cargo: 11 };
const BLUE = [0.022, 0.055, 0.15], RED = [0.36, 0.045, 0.03], WHITE = [0.72, 0.73, 0.70], GREY = [0.22, 0.24, 0.25], DARK = [0.03, 0.033, 0.036], WOOD = [0.24, 0.16, 0.095], ORANGE = [0.86, 0.23, 0.02], YELLOW = [0.75, 0.52, 0.03], GREEN = [0.05, 0.19, 0.12], BUFF = [0.60, 0.42, 0.22];
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v) => Math.min(1, Math.max(0, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// Its lines: how high its side stands at a place along it, and how far out it is there at a height
const STERN = -35.8, STEM = 36.6, WAIST = 3.8, FORE = 8.4;
const sheer = (x) => (x < 11.2 ? WAIST : lerp(FORE, 9.3, smooth(18, STEM, x)));
function breadth(x, y) {
  const deck = 7.95 * Math.sqrt(1 - clamp((x - 17) / (STEM - 17)) ** 2.6), water = 7.8 * (1 - clamp((x - 9) / (33.5 - 9)) ** 1.9), aft = lerp(0.93, 1, smooth(STERN, STERN + 5, x)), up = clamp(y / sheer(x));
  const side = y >= 0 ? lerp(Math.max(0, water), deck, up ** 1.5) : Math.max(0, water) * Math.sqrt(1 - clamp(-y / 5) ** 5);
  return Math.max(0.03, side * aft);
}

export function supplyShip(fine = 1) {
  const S = new Shape(), n = [22, 40, 64][fine], ys = [-4.6, -3.6, -2, -0.2, 0.55, 1.2, 2.4, 3.2, 3.8], xs = [];
  for (let i = 0; i <= n; i++) xs.push(lerp(STERN, STEM, (i / n) ** 0.8));
  // a skin over a grid of points, its normals from its neighbours; out: whether they point the way the grid's hands say
  const skin = (rows, tint) => {
    const at = (i, j) => rows[Math.min(rows.length - 1, Math.max(0, i))][Math.min(rows[0].length - 1, Math.max(0, j))], id = [];
    rows.forEach((row, i) => row.forEach((p, j) => {
      const a = at(i + 1, j).map((v, c) => v - at(i - 1, j)[c]), b = at(i, j + 1).map((v, c) => v - at(i, j - 1)[c]), m = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...m) || 1;
      S.ink(tint(p));
      id.push(S.corner(p, m.map((v) => v / l)));
    }));
    const w = rows[0].length;
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < w; j++) { const k = i * w + j; S.index.push(k + id[0], k + 1 + id[0], k + w + id[0], k + w + id[0], k + 1 + id[0], k + w + 1 + id[0]); }
  };
  const paint = (p) => (p[1] < 0.5 ? RED : p[1] > sheer(p[0]) - 0.5 && p[0] > 11 ? WHITE : BLUE);
  for (const g of [-1, 1]) {
    skin(xs.map((x) => ys.map((y) => [x, y, g * breadth(x, y)]).slice()), paint);
    const fore = xs.filter((x) => x > 11.3);
    skin([11.21, ...fore].map((x) => [0, 0.35, 0.7, 0.93, 1].map((t) => { const y = lerp(WAIST, sheer(x) + 0.0, t); return [x, y, g * breadth(x, y)]; })), paint);
    S.ink(WHITE).tube([STERN + 0.4, WAIST + 0.02, g * 7.5], [11, WAIST + 0.02, g * 7.95], 0.16, 0.16, 5);   // the rubbing strake
  }
  // its transom, the waist's deck, the step up to the forecastle, and that
  for (let j = 0; j + 1 < ys.length; j++) { const [a, b] = [ys[j], ys[j + 1]], [p, q] = [breadth(STERN, a), breadth(STERN, b)]; S.ink(b > 0.6 ? BLUE : RED).quad([STERN, a, -p], [STERN, a, p], [STERN, b, q], [STERN, b, -q], [-1, 0, 0]); }
  const deck = (list, y, tint) => { S.ink(tint, STUFF.plank); for (let i = 0; i + 1 < list.length; i++) { const [a, b] = [list[i], list[i + 1]]; S.quad([a, y(a), -breadth(a, y(a))], [a, y(a), breadth(a, y(a))], [b, y(b), breadth(b, y(b))], [b, y(b), -breadth(b, y(b))], [0, 1, 0]); } };
  deck(xs.filter((x) => x < 11.2).concat(11.21), () => WAIST - 0.02, WOOD);
  deck([11.21, ...xs.filter((x) => x > 11.3)], (x) => sheer(x) - 0.45, GREEN);
  S.ink(WHITE).quad([11.21, WAIST, -7.9], [11.21, WAIST, 7.9], [11.21, FORE, 7.9], [11.21, FORE, -7.9], [-1, 0, 0]);
  // the house, three floors of it, and the bridge over them, wider than it, glass all round
  const panes = (x0, x1, y0, y1, z0, z1, wide, gap) => {
    S.ink([0.012, 0.018, 0.024], STUFF.pane);
    for (let z = z0 + gap; z + wide < z1; z += wide + gap) { S.box(x1, x1 + 0.03, y0, y1, z, z + wide, 'x'); S.box(x0 - 0.03, x0, y0, y1, z, z + wide, 'X'); }
    for (let x = x0 + gap; x + wide < x1; x += wide + gap) { S.box(x, x + wide, y0, y1, z1, z1 + 0.03, 'z'); S.box(x, x + wide, y0, y1, z0 - 0.03, z0, 'Z'); }
  };
  S.ink(WHITE).box(12.8, 26.2, FORE - 0.5, 16.9, -6.9, 6.9, 'y');
  for (let k = 0; k < 3; k++) panes(12.8, 26.2, 10.1 + 2.8 * k, 11.1 + 2.8 * k, -6.9, 6.9, 0.8, 1.35);
  S.ink(WHITE).box(15, 25.9, 16.9, 20.4, -7.8, 7.8);
  S.ink(GREY, STUFF.deck).box(14.8, 26.1, 20.4, 20.55, -7.9, 7.9, 'y');
  panes(15, 25.9, 18.1, 19.6, -7.8, 7.8, 1.25, 0.16);
  if (fine) { S.ink(WHITE).rail([[14.9, 16.9, -7.6], [12.9, 16.9, -6.8], [12.9, 16.9, 6.8], [14.9, 16.9, 7.6]], 1); S.ink(YELLOW).rail([[27, sheer(27) - 0.45, -breadth(27, sheer(27)) + 0.2], [33, sheer(33) - 0.45, -breadth(33, sheer(33)) + 0.2], [35.8, sheer(35.8) - 0.45, 0], [33, sheer(33) - 0.45, breadth(33, sheer(33)) - 0.2], [27, sheer(27) - 0.45, breadth(27, sheer(27)) - 0.2]], 1.3); }
  // two funnels abaft the house, the mast with its radars, a windlass, a boat in orange on each side
  for (const g of [-1, 1]) {
    S.ink(BUFF).box(12.9, 15.6, 16.9, 19.8, g > 0 ? 4.6 : -6.4, g > 0 ? 6.4 : -4.6, 'y');
    S.ink(DARK).tube([14.2, 19.6, g * 5.5], [13.9, 20.6, g * 5.5], 0.42, 0.42, 9, true);
    S.ink(ORANGE, STUFF.boat).tube([17, 13.4, g * 7.05], [21.5, 13.4, g * 7.05], 0.5, 0.5, 9, true);
  }
  S.ink(WHITE).tube([20, 20.5, 0], [20, 28.6, 0], 0.32, 0.16, 8);
  S.tube([20, 24.4, -1.5], [20, 24.4, 1.5], 0.08, 0.08, 5);
  for (const [y, w] of [[23.0, 1.5], [26.0, 1.0]]) S.box(20.3, 20.6, y, y + 0.28, -w, w);
  S.ink(GREY).tube([20, 21.4, 1.2], [20, 22.5, 1.2], 0.55, 0.45, 10, true);
  S.ink(DARK).tube([30.4, 9.6, -1.6], [30.4, 9.6, 1.6], 0.55, 0.55, 10, true);
  // what it brings: containers, tanks, pipes in a cradle, by a throw of the dice that never changes; and the rails that keep it from the side
  const any = (i, j) => { const v = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
    const x = -28 + i * 7.1, z = -4 + j * 4, k = any(i, j + 3), tone = 0.8 + 0.4 * any(i + 5, j);
    if (k < 0.14) continue;
    if (k < 0.62) { S.ink([ORANGE, BLUE, GREEN, WHITE, RED][Math.floor(any(i + 2, j + 7) * 4.999)].map((v) => v * tone)); S.box(x - 3, x + 3, WAIST, WAIST + 2.55, z - 1.2, z + 1.2, 'y'); if (fine) { S.ink(DARK); for (const e of [-3.02, 3.02]) S.box(x + Math.min(e, e * 0.995), x + Math.max(e, e * 0.995), WAIST + 0.1, WAIST + 2.45, z - 0.04, z + 0.04); } }
    else if (k < 0.8) { S.ink(WHITE.map((v) => v * tone)).tube([x - 2.6, WAIST + 1.4, z], [x + 2.6, WAIST + 1.4, z], 1.15, 1.15, 14, true); S.ink(YELLOW); for (const e of [-1.9, 1.9]) S.box(x + e - 0.12, x + e + 0.12, WAIST, WAIST + 1.2, z - 1.1, z + 1.1, 'y'); }
    else { S.ink([0.13, 0.12, 0.11]); for (let p = 0; p < 9; p++) S.tube([x - 3.1, WAIST + 0.4 + 0.5 * Math.floor(p / 3), z - 0.6 + 0.55 * (p % 3)], [x + 3.1, WAIST + 0.4 + 0.5 * Math.floor(p / 3), z - 0.6 + 0.55 * (p % 3)], 0.24, 0.24, fine ? 9 : 6, true); }
  }
  S.ink(YELLOW);
  for (const g of [-1, 1]) S.rail([[-34, WAIST, g * 6.1], [9.5, WAIST, g * 6.1]], 1.5);
  return S;
}

/** Its lamps: { p, colour, run, size } as lamps.js has them. */
export const shipLamps = () => [
  { p: [20, 28.8, 0], colour: [1, 0.95, 0.85], run: -1, size: 8 }, { p: [22, 18.8, -8], colour: [1, 0.07, 0.03], run: -1, size: 6 }, { p: [22, 18.8, 8], colour: [0.1, 1, 0.4], run: -1, size: 6 }, { p: [STERN, 5, 0], colour: [1, 0.95, 0.85], run: -1, size: 5 },
  ...[-5.5, 0, 5.5].map((z) => ({ p: [12.7, 16.4, z], colour: [1, 0.86, 0.6], run: -1, size: 9 })),
];

/** One of its boxes as it stands now, in the platform's ways, upright round it however it leans: rig.cpp, shipBoxNow. at: { along, aside, up, pitch, roll }, m and rad. */
export function boxNow(b, at) {
  const cp = Math.cos(at.pitch), sp = Math.sin(at.pitch), cr = Math.cos(at.roll), sr = Math.sin(at.roll), long = b.x1 - b.x0, wide = b.z1 - b.z0, x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, h = (b.y0 + b.y1) / 2, high = (b.y1 - b.y0) / 2;
  const up = h * cr - z * sr, right = z * cr + h * sr, ahead = x * cp - up * sp, y = up * cp + x * sp, tall = high * cr + (wide / 2) * Math.abs(sr), L = (long * cp) / 2 + tall * Math.abs(sp), W = (wide * cr) / 2 + high * Math.abs(sr), H = tall * cp + (long / 2) * Math.abs(sp);
  return { kind: b.kind, x0: at.along - ahead - L, x1: at.along - ahead + L, y0: at.up + y - H, y1: at.up + y + H, z0: at.aside - right - W, z1: at.aside - right + W };
}
