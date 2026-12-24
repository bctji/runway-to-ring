// Who is about, and where: people walking the ways, standing in twos and threes, sitting on the benches; birds going over;
// boats that ply the canal. All of it follows from the plan, from seeds and from the flight's own clock, so the same
// moment has the same people in the same places, and nothing about them is kept. No three.js here; ground-life.js draws
// them. MIT.

import { Kit, MAT } from './ground-kit.js';
import { ROUND, WATER_M, along, wrapS } from './ground-plan.js';
import { chance } from './ground-street.js';
import { STATION, stationsNear } from './ground-station.js';

const TAU = 2 * Math.PI;

// ---- a person -----------------------------------------------------------------------------------

// The joints a corner of the figure moves with, in aBone: which limb, and how much of the lower joint's bend it has
export const BONE = { body: 0, legL: 1, legR: 2, shinL: 3, shinR: 4, armL: 5, armR: 6, foreL: 7, foreR: 8, head: 9, skirt: 10 };
// Which of a person's own colours a part has, in aTint's fourth number
export const DYE = { none: 0, skin: 1, top: 2, legs: 3, hair: 4, shoes: 5 };

// The figure, 1.7 m tall, its feet at the origin, facing +x. Three of them: trousers and a shirt, a long skirt, a coat
// and a hat. fine: 1, or less for one made of fewer pieces. Returns the kit, with bones: a number to a corner.
export function figure(kind, fine = 1) {
  const k = new Kit(1600), bones = [], sides = (n) => Math.max(4, Math.round(n * fine)), tube = (...a) => { a[8] = sides(a[8]); k.tube(...a); };
  const part = (bone, dye, f) => { const n = k.nv; k.ink(dye === DYE.skin || dye === DYE.hair ? MAT.skin : MAT.cloth, 0.5, 0.5, 0.5, { ao: 0.85, top: 1 }); f(); for (let i = n; i < k.nv; i++) { bones[i] = bone; k.tint[i * 4 + 3] = dye * 25; } };
  // an egg, or a slice of one: middle, half its size each way
  const egg = (x, y, z, a, b, c, from = 0, to = 1) => k.sheet(sides(9), sides(6), (u, v) => { const t = -u * TAU, e = (from + (to - from) * v - 0.5) * Math.PI; return [x + a * Math.cos(e) * Math.cos(t), y + b * Math.sin(e), z + c * Math.cos(e) * Math.sin(t)]; });
  // a body of ovals from one height to the next: [y, half its depth, half its width, how far forward]
  const loft = (rows, n = 10) => k.sheet(sides(n), rows.length - 1, (u, v) => { const q = v * (rows.length - 1), i = Math.min(rows.length - 2, Math.floor(q)), f = q - i, r = rows[i], s = rows[i + 1], t = -u * TAU, L = (j) => r[j] + (s[j] - r[j]) * f; return [L(3) + L(1) * Math.cos(t), L(0), L(2) * Math.sin(t)]; });
  const coat = kind === 2, skirt = kind === 1;
  for (const g of [-1, 1]) {
    const L = g < 0;
    part(L ? BONE.legL : BONE.legR, skirt ? DYE.skin : DYE.legs, () => tube(0, 0.5, g * 0.085, 0, 0.92, g * 0.09, 0.052, 0.078, 7));
    part(L ? BONE.shinL : BONE.shinR, skirt ? DYE.skin : DYE.legs, () => tube(-0.01, 0.07, g * 0.085, 0, 0.51, g * 0.085, 0.036, 0.053, 7));
    part(L ? BONE.shinL : BONE.shinR, DYE.shoes, () => { k.box(-0.075, 0.17, 0, 0.055, g * 0.085 - 0.042, g * 0.085 + 0.042); k.box(-0.075, 0.05, 0.05, 0.1, g * 0.085 - 0.038, g * 0.085 + 0.038); });
    part(L ? BONE.armL : BONE.armR, DYE.top, () => tube(-0.01, 1.13, g * 0.238, 0, 1.4, g * 0.185, 0.037, 0.05, 6));
    part(L ? BONE.armL : BONE.armR, DYE.top, () => egg(0, 1.378, g * 0.176, 0.06, 0.072, 0.062));   // the shoulder, that the arm turns in
    part(L ? BONE.foreL : BONE.foreR, coat || chance(kind, 3) < 0.5 ? DYE.top : DYE.skin, () => tube(0.0, 0.89, g * 0.262, -0.01, 1.14, g * 0.238, 0.028, 0.037, 6));
    part(L ? BONE.foreL : BONE.foreR, DYE.skin, () => egg(0.01, 0.84, g * 0.268, 0.03, 0.055, 0.02));
  }
  part(BONE.body, DYE.top, () => loft([skirt || coat ? [0.95, 0.09, 0.126, 0] : [0.87, 0.109, 0.157, 0], [1.02, 0.094, 0.13, 0], [1.16, 0.108, 0.148, 0.005], [1.32, 0.112, 0.17, 0], [1.41, 0.082, 0.165, -0.008], [1.455, 0.05, 0.07, -0.01]]));
  if (skirt) part(BONE.skirt, DYE.legs, () => loft([[0.3, 0.2, 0.225, 0], [0.55, 0.165, 0.19, 0], [0.8, 0.128, 0.164, 0], [0.95, 0.107, 0.15, 0], [1.03, 0.1, 0.139, 0]], 14));
  else if (coat) part(BONE.skirt, DYE.top, () => loft([[0.52, 0.15, 0.19, 0], [0.75, 0.135, 0.175, 0], [0.95, 0.115, 0.155, 0], [1.05, 0.11, 0.15, 0]], 12));
  else part(BONE.body, DYE.legs, () => loft([[0.8, 0.085, 0.13, 0], [0.88, 0.1, 0.148, 0], [0.98, 0.098, 0.136, 0]]));
  part(BONE.head, DYE.skin, () => { tube(0, 1.42, 0, 0.012, 1.53, 0, 0.044, 0.042, 7); egg(0.02, 1.6, 0, 0.088, 0.112, 0.073); k.box(0.095, 0.122, 1.575, 1.6, -0.011, 0.011, 'lrudfb'); });
  // hair: over the crown, its edge high at the brow, by the ears at the sides, low at the nape
  part(BONE.head, DYE.hair, () => {
    k.sheet(sides(12), sides(5), (u, v) => {
      const t = -u * TAU, front = Math.min(1, Math.max(0, (Math.cos(t) + 0.15) / 0.8)), low = -0.62 + 1.2 * front * front * (3 - 2 * front), e = low + (Math.PI / 2 - low) * v;
      return [0.008 + 0.094 * Math.cos(e) * Math.cos(t), 1.607 + 0.117 * Math.sin(e), 0.08 * Math.cos(e) * Math.sin(t)];
    });
    if (skirt) egg(-0.082, 1.575, 0, 0.05, 0.075, 0.062);
  });
  // eyes, and the brows over them: two dark strokes each, no more, which is what a face is from across a street
  part(BONE.head, DYE.hair, () => { for (const g of [-1, 1]) { k.box(0.094, 0.1035, 1.604, 1.615, g * 0.03 - 0.0095, g * 0.03 + 0.0095, 'lrudfb'); k.box(0.0935, 0.1, 1.63, 1.635, g * 0.031 - 0.014, g * 0.031 + 0.014, 'lrudfb'); } });
  if (coat) part(BONE.head, DYE.legs, () => { tube(0, 1.665, 0, 0, 1.68, 0, 0.16, 0.16, 12, { cap: true }); tube(0, 1.68, 0, 0, 1.765, 0, 0.094, 0.082, 12, { cap: true }); });
  return { kit: k, bones };
}

// ---- where they are -----------------------------------------------------------------------------

const lengths = new WeakMap();   // a way's metres at each of its points
function metres(p) {
  let L = lengths.get(p);
  if (!L) { L = new Float64Array(p.pts.length); for (let i = 1; i < L.length; i++) L[i] = L[i - 1] + Math.hypot(p.pts[i][0] - p.pts[i - 1][0], p.pts[i][1] - p.pts[i - 1][1]); lengths.set(p, L); }
  return L;
}
// The place u metres along a way: [s, c, the way it runs there]
export function onWay(p, u) {
  const L = metres(p);
  let lo = 0, hi = L.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= u) lo = m; else hi = m; }
  const t = Math.min(1, Math.max(0, (u - L[lo]) / (L[hi] - L[lo] || 1))), a = p.pts[lo], b = p.pts[hi];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[1] - a[1], b[0] - a[0])];
}

const BUSY = { quay: 1 / 11, street: 1 / 17, walk: 1 / 52, lane: 1 / 130, trail: 1 / 210 };   // people to a metre of each kind of way (chosen)

// Those on the ways near (s, c), within m, at time t: [{ s, c, turn, pace (m/s; 0 standing), phase, kind, own, scale }]. Each
// goes from end to end of a stretch of their way and back, at a pace of their own.
export function walkers(place, s, c, m, t, most) {
  const out = [];
  for (const p of place.waysNear(s, m)) {
    const L = metres(p), whole = L[L.length - 1], rate = BUSY[p.kind] || 0, id = Math.round(p.pts[0][0] * 7 + p.pts[0][1] * 13);
    if (!rate || whole < 20) continue;
    // stretches of the way, so that a walker is asked after only where they may be near
    const beat = 260, n = Math.max(1, Math.round(whole / beat)), long = whole / n;
    for (let b = 0; b < n; b++) {
      const mid = onWay(p, (b + 0.5) * long);
      if (Math.abs(along(mid[0], s)) > m + long || Math.abs(mid[1] - c) > m + long) continue;
      const count = Math.floor(rate * long + chance(b, id, 1));
      for (let i = 0; i < count; i++) {
        const own = chance(b * 97 + i, id, 2), pace = 0.95 + 0.6 * chance(b * 97 + i, id, 3), start = chance(b * 97 + i, id, 4) * 2 * long;
        const run = (start + pace * t) % (2 * long), back = run > long, u = b * long + (back ? 2 * long - run : run), [ps, pc, turn] = onWay(p, u);
        const side = (chance(b * 97 + i, id, 5) - 0.5) * 2 * (p.half - 0.75) * (p.kind === 'quay' || p.kind === 'street' ? 0.72 : 0.6), x = ps - Math.sin(turn) * side, z = pc + Math.cos(turn) * side;
        if (Math.abs(along(x, s)) > m || Math.abs(z - c) > m) continue;
        if (stationsNear(x, z, -STATION.eaves + 4.4).length) continue;   // a lift's own ground
        out.push({ s: wrapS(x), c: z, turn: turn + (back ? Math.PI : 0), pace, phase: own * TAU + (pace * t) / 0.72 * Math.PI, kind: Math.floor(own * 2.999), own, scale: own < 0.1 ? 0.68 : 0.93 + 0.14 * chance(b * 97 + i, id, 6) });
        // one in three walks with another
        if (own > 0.68) { const g = chance(i, id, 7) < 0.5 ? 0.62 : -0.62; out.push({ s: wrapS(x - Math.sin(turn) * g), c: z + Math.cos(turn) * g, turn: turn + (back ? Math.PI : 0), pace, phase: own * 20 + (pace * t) / 0.72 * Math.PI, kind: Math.floor(((own * 31) % 1) * 2.999), own: (own * 53) % 1, scale: 0.95 + 0.1 * chance(i, id, 8) }); }
        if (out.length >= most) return out;
      }
    }
  }
  return out;
}

// Those who stay: some to a bench, facing out from it. benches: furniture()'s
export function sitters(benches) {
  const out = [];
  for (const f of benches) {
    if (f.kind !== 'bench') continue;
    const a = chance(Math.round(f.s * 3), Math.round(f.c * 3), 9);
    for (const [i, x] of [[0, -0.5], [1, 0.42]]) if ((a * (i ? 7.3 : 3.1)) % 1 < 0.34) { const own = (a * (i ? 91 : 47)) % 1; out.push({ s: f.s + x * Math.cos(f.turn) - 0.02 * Math.sin(f.turn), c: f.c + x * Math.sin(f.turn) + 0.02 * Math.cos(f.turn), turn: f.turn + Math.PI / 2, pace: -1, phase: own * 9, kind: Math.floor(own * 1.99), own, scale: 1 }); }
  }
  return out;
}

// Birds, in flocks that wheel about places of their own over the water and the roofs: { s, c, h, turn, bank, phase }
export function birds(s, c, m, t) {
  const out = [];
  for (let j = Math.floor((s - m) / 220); j <= Math.floor((s + m) / 220); j++) {
    const a = chance(j, 1, 70), n = a < 0.25 ? 0 : 5 + Math.floor(a * 16), s0 = j * 220 + 220 * chance(j, 2, 70), c0 = (chance(j, 3, 70) - 0.5) * 560, R = 26 + 40 * chance(j, 4, 70), w = (6.5 + 3 * a) / R, h0 = 9 + 13 * chance(j, 5, 70);
    for (let i = 0; i < n; i++) {
      const lag = chance(j, i, 71) * 1.5, r = R + 9 * (chance(j, i, 72) - 0.5) + 6 * Math.sin(t * 0.23 + i), q = w * t + a * 9 - lag, S = s0 + r * Math.cos(q) * 1.5, C = c0 + r * Math.sin(q);
      if (Math.abs(S - s) > m || Math.abs(C - c) > m) continue;
      out.push({ s: wrapS(S), c: C, h: h0 + 4 * Math.sin(q * 1.7 + i) + 2 * chance(j, i, 73), turn: Math.atan2(Math.cos(q), -1.5 * Math.sin(q)), bank: 0.35, phase: t * (7 + 3 * chance(j, i, 74)) + i * 2.1 });
    }
  }
  return out;
}

// The boats that go up and down the water: one to so many metres of it, down the middle, keeping to the right
export function ferries(place, s, m, t) {
  const out = [], step = 900, n = Math.round(ROUND / step);
  for (let j = 0; j < n; j++) for (const g of [1, -1]) {
    const pace = 1.7 + 0.5 * chance(j, g + 2, 80), S = wrapS(j * step + chance(j, g + 2, 81) * step + g * pace * t);
    if (Math.abs(along(S, s)) > m || !place.riverAt) continue;
    const a = place.riverAt(S), b = place.riverAt(wrapS(S + 6 * g));
    if (a.half < 11 || place.wetAt(S, a.c) < 6) continue;
    const off = g * Math.min(5.5, a.half * 0.36);
    out.push({ s: S, c: a.c + off, h: WATER_M, turn: Math.atan2(b.c - a.c, 6 * g), own: chance(j, g + 2, 82), pace });
  }
  return out;
}
