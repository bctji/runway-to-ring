// autoland-math.js — the autoland's geometry, without a browser: the glide path over the wheel's floor, the gates along
// it, where the eye stands to watch the approach, and the wheel seen from its side for the instrument. All of it in the
// Ring's own turning frame, where the path stands still: x its ref, y its axis, z = x cross y, a point at angle a and r
// from the axis at (r sin a, y, r cos a), a growing the way the Ring turns (orbit_core.h). MIT.
//
// Over the pad: s, metres of the floor's arc to the pad's centre, + spinward, the side the craft comes from; h, metres
// over the floor; c, metres along the axis. The path is a straight line in s and h, so in the wheel it is a spiral.

import { AUTOLAND } from './autoland-hud.js';
import { RING } from './core.js';
import { DECK } from './deck-hud.js';
import { add, cross, dot, length, scale, sub, unit } from './frames.js';

const D2R = Math.PI / 180;
const R = RING.floor, D = RING.deck;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// ---- the path ---------------------------------------------------------------------------------------------

export const SLOPE = Math.tan(AUTOLAND.glide * D2R);
export const FIX_OUT = (AUTOLAND.fix - DECK.hover) / SLOPE;          // m of floor from the pad to under the fix
export const DECIDE_OUT = (AUTOLAND.decide - DECK.hover) / SLOPE;    // and to under the decision point
export const pathHeight = (s) => DECK.hover + Math.max(0, s) * SLOPE;

export const padAngle = (k) => D.angle * D2R + ((k - (D.pads - 1) / 2) * D.padSpacing) / R;

// A point over the pad, in the Ring's frame.
export function overPad(pad, s, h, c = 0) {
  const a = padAngle(pad) + s / R, r = R - h;
  return [Math.sin(a) * r, c, Math.cos(a) * r];
}

// The ways at a point of the Ring's frame: up (to the axis), spinward (the way the floor moves) and along the axis.
export function waysAt(p) {
  const rho = Math.hypot(p[0], p[2]) || 1, sa = p[0] / rho, ca = p[2] / rho;
  return { up: [-sa, 0, -ca], spin: [ca, 0, -sa], axis: [0, 1, 0] };
}

// A gate is one dot of deviation each way (autoland-hud.js, DOT): while the craft's middle goes through them it is
// within a dot of the path. One every 200 m of the path, the fix's and the decision point's in place of any that would
// stand close to them. The last is short of the hover point, where the pad's own marks take over.
export const GATE = { every: 200, w: 20, h: 10, clear: 80 };
export function gateList() {
  const own = [{ s: FIX_OUT, kind: 'fix' }, { s: DECIDE_OUT, kind: 'decide' }], step = GATE.every * Math.cos(AUTOLAND.glide * D2R);
  const list = [...own];
  for (let s = step; s < FIX_OUT; s += step) if (own.every((o) => Math.abs(o.s - s) > GATE.clear)) list.push({ s, kind: 'gate' });
  return list.sort((a, b) => b.s - a.s).map((g) => ({ ...g, h: pathHeight(g.s) }));   // in the order they are flown
}

// A gate's corners in the Ring's frame, square to the path: left and right along the axis, its top toward the axis.
export function gateCorners(pad, g, w = GATE.w, h = GATE.h) {
  const mid = overPad(pad, g.s, g.h), v = waysAt(mid), t = AUTOLAND.glide * D2R;
  const top = add(scale(v.up, Math.cos(t)), scale(v.spin, -Math.sin(t)));   // square to the way down the path
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => add(add(mid, scale(v.axis, (i * w) / 2)), scale(top, (j * h) / 2)));
}

// The craft in the Ring's frame, from the readouts: its place and its velocity there, and the site's axes to it and back.
// s: the core's readouts (site frame); d: the deck's (its velocity against the floor).
export function ringFrame(s) {
  const y = [s.ringAxE, s.ringAxN, s.ringAxU], x = [s.ringRefE, s.ringRefN, s.ringRefU], z = cross(x, y), o = [s.ringE, s.ringN, s.ringU];
  return {
    toRing: (v) => [dot(v, x), dot(v, y), dot(v, z)],
    fromRing: (v) => add(add(scale(x, v[0]), scale(y, v[1])), scale(z, v[2])),
    place: (p) => { const q = sub(p, o); return [dot(q, x), dot(q, y), dot(q, z)]; },
    point: (p) => add(o, add(add(scale(x, p[0]), scale(y, p[1])), scale(z, p[2]))),
  };
}
export function velocityOver(p, d) {
  const v = waysAt(p);
  return add(add(scale(v.spin, d.along), scale(v.axis, d.across)), scale(v.up, d.vertical));
}

// ---- the eye ------------------------------------------------------------------------------------------------
// Behind the craft on its way over the wheel and above it, its up the wheel's: the floor lies level under the view and
// rises ahead, over the pad and on round. The view is aimed between the craft and the pad, so that both are in it: far
// out the pad stands above the craft, up the curve of the floor, and it comes down to meet it. As the craft slows to its
// hover the pad would go behind it: the eye swings out to one side, the Sun's, so that it stays in sight, and over the pad
// sinks to a few metres over the deck, to watch the legs meet it. Worked out from where the craft is and nothing else, so
// that it is the same at any frame rate; look (the drag and the wheel, input.js) turns it round the craft.
export const EYE = { back: 78, rise: 15, near: 60, high: 13, low: 5, swing: 38 * D2R, share: 0.44, most: 16 * D2R };

// place, velocity: the craft's, in the Ring's frame; pad: the pad's number; toGo: m of floor to it; side: 1 or -1, which
// way along the axis the eye swings. Returns the eye, a point to look at and the up, all in the Ring's frame.
export function approachEye({ place, velocity, pad, toGo, side = 1 }, look = { az: 0, el: 0.2, dist: 70 }) {
  const v = waysAt(place), height = R - Math.hypot(place[0], place[2]);
  // the way it is going, over the wheel; near a hover, the way it came: against the spin
  const going = add(velocity, scale(v.spin, -25)), level = sub(going, scale(v.up, dot(going, v.up)));
  const ahead = unit(length(level) > 1 ? level : scale(v.spin, -1)), wide = cross(ahead, v.up);
  const near = 1 - smooth(160, 720, Math.abs(toGo)), down = near * (1 - smooth(DECK.gate - 2, DECK.hover + 4, height));   // 0 on the path, 1 by the pad; and down on it
  const hand = Math.sign(dot(wide, v.axis)) || 1;   // which way along the axis the view's right is
  const az = look.az + EYE.swing * near * side * hand, zoom = clamp(look.dist / 70, 0.36, 12);
  const dist = mix(Math.hypot(EYE.back, EYE.rise), EYE.near, near) * zoom;
  // over the craft by an angle: the path's, a little more as it swings out; and low over the deck at the end
  const over = Math.atan2(EYE.rise, EYE.back) + 0.05 * near, low = Math.asin(clamp((EYE.low - height) / dist, -0.9, 0.9));
  const el = clamp(mix(over, low, down) + (look.el - 0.2), -1.3, 1.45);
  const back = sub(scale(wide, Math.sin(az)), scale(ahead, Math.cos(az)));
  let eye = add(place, add(scale(back, dist * Math.cos(el)), scale(v.up, dist * Math.sin(el))));
  const floor = R - Math.hypot(eye[0], eye[2]);
  if (height < 1000 && floor < 1.6) eye = add(eye, scale(waysAt(eye).up, 1.6 - floor));   // never under the floor
  const toCraft = unit(sub(add(place, scale(v.up, 1.5)), eye)), toPad = unit(sub(overPad(pad < 0 ? 1 : pad, 0, 2), eye));
  const apart = Math.acos(clamp(dot(toCraft, toPad), -1, 1));
  // looked at from the front or the side the pad has no place in the view: the craft alone
  const share = Math.min(EYE.share, EYE.most / Math.max(apart, 1e-6)) * smooth(0.2, 0.9, Math.cos(look.az)) * (1 - smooth(1.4, 2.2, apart));
  return { eye, target: add(eye, scale(unit(add(scale(toCraft, 1 - share), scale(toPad, share))), 100)), up: v.up, ahead, near, down };
}

// From the deck, beside the pad, a little past it: a person's height up, watching the craft come down the wheel toward them
// through its gates, near by the lens while it is far. look.az walks the eye round the pad.
export const STAND = { across: 34, past: 36, up: 2.4, fills: 5.5, wide: 58, long: 5 };
export function standEye({ place, pad, side = 1 }, look = { az: 0, el: 0.2, dist: 70 }) {
  const p = pad < 0 ? 1 : pad, a = Math.atan2(STAND.across * side, -STAND.past) + look.az, far = Math.hypot(STAND.across, STAND.past) * clamp(look.dist / 70, 0.7, 6);
  const eye = overPad(p, far * Math.cos(a), STAND.up + Math.max(0, look.el - 0.2) * far, far * Math.sin(a)), up = waysAt(overPad(p, 0, 0)).up;
  const v = waysAt(place), target = add(place, scale(v.up, 1)), away = length(sub(target, eye));
  return { eye, target, up, fov: clamp((2 * Math.atan((9 * STAND.fills) / away)) / D2R, STAND.long, STAND.wide) };
}

// The cockpit's eye follows the pad down as it sinks under the nose, by up to `most`: what a pilot does with their neck.
// fwd, up: the craft's own, in any one frame, and toPad the way to the pad there. Returns the way to look.
export const NECK = { most: 24 * D2R, rest: 0.12 };
export function cockpitLook(fwd, up, toPad, toGo) {
  const rest = Math.atan(NECK.rest);                                                        // main.js's own look, a little under the nose
  const under = Math.atan2(-dot(toPad, up), dot(toPad, fwd));                               // the pad, under the nose
  const want = clamp(under - 6 * D2R, rest, NECK.most), a = mix(rest, want, 1 - smooth(150, 900, Math.abs(toGo)));
  return add(scale(fwd, Math.cos(a)), scale(up, -Math.sin(a)));
}

// ---- the wheel from its side ------------------------------------------------------------------------------------
// The instrument's picture: the floor as it curves, to scale, the pad at the lower right and the way in from the upper
// left, in a box w by h pixels. From the fix it holds the whole path, forty degrees of the wheel; it draws in as the craft
// does, until the last of it is the pad, the air over it and the craft coming down. The same scale both ways, always.
export function wheelView(toGo, height, w, h) {
  const s = clamp(toGo, 0, FIX_OUT * 1.05), high = Math.max(height, DECK.hover);
  // what is to be seen: from a little past the pad to a little behind the craft, over the pad's own level
  const ahead = mix(34, 0.10 * s, smooth(300, 1500, s)), behind = s + mix(40, 0.14 * s, smooth(100, 900, s));
  const angle = behind / R, wide = R * Math.sin(angle) + ahead, tall = Math.max(R - (R - high) * Math.cos(angle), 74) * 1.06;
  const k = Math.min(w / wide, h / (tall + 0.13 * tall));                  // px a metre
  const x0 = w - ahead * k - Math.max(0, (w - wide * k) / 2), y0 = h - Math.max(3, 0.09 * h);
  const at = (arc, up) => { const a = arc / R, r = R - up; return [x0 - r * Math.sin(a) * k, y0 - (R - r * Math.cos(a)) * k]; };
  return { k, at, from: -((w - x0) / k) - 5, to: Math.min((x0 / k + 5) / Math.max(0.2, Math.cos(angle)), R * 1.2) };
}

// Points along a line at one height over the floor (or the path's own, for h null), for a polyline of the picture.
export function arcOf(view, from, to, h, n = 48) {
  return Array.from({ length: n + 1 }, (_, i) => { const s = from + ((to - from) * i) / n; return view.at(s, h === null ? pathHeight(s) : h); });
}
