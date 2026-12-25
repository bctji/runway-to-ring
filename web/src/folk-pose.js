// folk-pose.js — what somebody is doing, as a skeleton: standing, walking, running, holding on in a wind, going up a ladder, sitting; and with an arm
// or the head beside that, waving, shielding the face, holding a helmet on, following something with the eyes. Each is a function of how
// long they have been at it, of a number of their own and of the wind, and of nothing kept, so that the same moment has the same people. The
// feet and the hands are put where they belong, on the ground, on a rung, before the brow, and the limbs are bent to reach them. The shape
// is folk-shape.js's: +x the way they face, y up, z to their right, m, the origin on the ground under them. folk.js draws it. No three.js. MIT.

import { BONE, DYE } from './folk-shape.js';
import { add, cross, dot, scale, sub, unit } from './frames.js';

const TAU = 2 * Math.PI, clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v)), lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);

// The bones, by their places in what bones() gives.
export const J = { hips: 0, chest: 1, head: 2, thighL: 3, shinL: 4, footL: 5, thighR: 6, shinR: 7, footR: 8, armL: 9, foreL: 10, armR: 11, foreR: 12 };
export const BONES = 13;
// The joints as the shape is made, standing; those out to a side, on the right.
export const REST = { hips: [0, 0.92, 0], waist: [0, 1.02, 0], neck: [-0.006, 1.47, 0], hip: [0, 0.9, 0.085], knee: [0, 0.5, 0.087], ankle: [-0.012, 0.09, 0.083], shoulder: [-0.007, 1.375, 0.165], elbow: [-0.001, 1.12, 0.206], grip: [0.03, 0.8, 0.197] };
const side = (p, g) => [p[0], p[1], g * p[2]];

// ---- turning ------------------------------------------------------------------------------------------------------------
// A turn as its three rows, 9 numbers. Leaning forward, to the right and turning to the right are over nought.
const mul = (A, B) => { const M = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) M[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]; return M; };
const turn = (M, v) => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]];
export function leaning(forward, right = 0, round = 0) {
  const c = Math.cos(forward), s = Math.sin(forward), d = Math.cos(right), e = Math.sin(right), g = Math.cos(round), h = Math.sin(round);
  return mul([g, 0, -h, 0, 1, 0, h, 0, g], mul([c, s, 0, -s, c, 0, 0, 0, 1], [1, 0, 0, 0, d, -e, 0, e, d]));
}
// From three square axes, as they were at rest, to three as they are.
const carry = (X, Y, Z, x, y, z) => { const M = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) M[i * 3 + j] = X[i] * x[j] + Y[i] * y[j] + Z[i] * z[j]; return M; };
const square = (v, to) => unit(sub(v, scale(to, dot(v, to))));

// A limb of two lengths from A that is to reach T, its joint toward `pole`: where the joint is and where the end comes to, which is T unless T is out of reach.
export function limb(A, T, l1, l2, pole) {
  const d = sub(T, A), far = Math.max(1e-6, Math.hypot(...d)), L = clamp(far, Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3), u = scale(d, 1 / far);
  const a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), n = square(pole, u);
  return { joint: add(add(A, scale(u, a)), scale(n, h)), end: add(A, scale(u, L)), short: far - L, hinge: cross(u, n) };   // hinge: square to the plane it bends in
}
// The turn of a length of a limb: from where its two ends are at rest, its hinge across the body, to where they are, and its hinge
const along = (a, b, A, B, hinge) => { const y = unit(sub(a, b)), z = square([0, 0, 1], y), Y = unit(sub(A, B)); return carry(cross(Y, hinge), Y, hinge, cross(y, z), y, z); };
const l = (a, b) => Math.hypot(...sub(a, b)), THIGH = l(REST.hip, REST.knee), SHIN = l(REST.knee, REST.ankle), ARM = l(REST.shoulder, REST.elbow), FORE = l(REST.elbow, REST.grip);

/**
 * The bones of a pose, 12 numbers each (three rows of four), from the shape as it is made to where they are, in the person's own axes; and how far short a foot or
 * a hand fell of where it was to be, m. pose: { hips, pelvis, chest, head: turns as [forward, right, round]; feet, hands: [left, right] }, as rest() gives.
 */
export function bones(pose) {
  const out = new Float64Array(BONES * 12), put = (j, R, from, to) => { const t = sub(to, turn(R, from)); for (let i = 0; i < 3; i++) { out[j * 12 + i * 4] = R[i * 3]; out[j * 12 + i * 4 + 1] = R[i * 3 + 1]; out[j * 12 + i * 4 + 2] = R[i * 3 + 2]; out[j * 12 + i * 4 + 3] = t[i]; } };
  const H = leaning(...pose.pelvis), hipsAt = add(REST.hips, pose.hips), onHips = (p) => add(hipsAt, turn(H, sub(p, REST.hips)));
  put(J.hips, H, REST.hips, hipsAt);
  const C = mul(H, leaning(...pose.chest)), waist = onHips(REST.waist), onChest = (p) => add(waist, turn(C, sub(p, REST.waist)));
  put(J.chest, C, REST.waist, waist);
  put(J.head, mul(C, leaning(...pose.head)), REST.neck, onChest(REST.neck));
  let short = 0;
  for (const g of [-1, 1]) {
    const i = g < 0 ? 0 : 1, F = pose.feet[i], hip = side(REST.hip, g), knee = side(REST.knee, g), ankle = side(REST.ankle, g), R = leaning(-F.toes, 0, F.out);
    // the foot turns about its heel with the toes up, and about its ball with them down
    const pivot = F.toes > 0 ? -0.07 : 0.15, at = add(add(F.at, turn(leaning(0, 0, F.out), [pivot, 0, 0])), turn(R, [ankle[0] - pivot, ankle[1], 0]));
    const A = onHips(hip), leg = limb(A, at, THIGH, SHIN, turn(H, F.knee || [1, 0, 0.16 * g]));
    put(g < 0 ? J.thighL : J.thighR, along(hip, knee, A, leg.joint, leg.hinge), hip, A);
    put(g < 0 ? J.shinL : J.shinR, along(knee, ankle, leg.joint, leg.end, leg.hinge), ankle, leg.end);
    put(g < 0 ? J.footL : J.footR, R, ankle, leg.end);
    short = Math.max(short, leg.short);
    const N = pose.hands[i], shoulder = side(REST.shoulder, g), elbow = side(REST.elbow, g), grip = side(REST.grip, g), S = onChest(shoulder), T = N.on === 'ground' ? N.at : onChest(N.at), pole = N.on === 'ground' ? N.elbow : turn(C, N.elbow || [-1, -0.2, 0.25 * g]);
    const arm = limb(S, T, ARM, FORE, pole), hinge = scale(arm.hinge, -1);   // an elbow bends the other way
    put(g < 0 ? J.armL : J.armR, along(shoulder, elbow, S, arm.joint, hinge), shoulder, S);
    put(g < 0 ? J.foreL : J.foreR, along(elbow, grip, arm.joint, arm.end, hinge), grip, arm.end);
    if (N.must) short = Math.max(short, arm.short);
  }
  out.short = short;
  return out;
}
/** Where a point of the shape is in a pose, on one bone or between two. */
export const carried = (M, j, p) => [0, 1, 2].map((i) => M[j * 12 + i * 4] * p[0] + M[j * 12 + i * 4 + 1] * p[1] + M[j * 12 + i * 4 + 2] * p[2] + M[j * 12 + i * 4 + 3]);

// ---- what they do -------------------------------------------------------------------------------------------------------

const foot = (x, z, toes = 0, out = 0, y = 0, knee = null) => ({ at: [x, y, z], toes, out, knee });
const hand = (x, y, z, elbow = null, on = 'chest', must = false) => ({ at: [x, y, z], elbow, on, must });
/** Upright, the arms hanging. */
export const rest = () => ({ hips: [0, -0.008, 0], pelvis: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0], feet: [foot(0.01, -0.095, 0, -0.12), foot(0.01, 0.095, 0, 0.12)], hands: [hand(0.05, 0.815, -0.205), hand(0.05, 0.815, 0.205)] });

// Through places in turn, smoothly: at q of the way, 0 to 1.
function through(points, q) {
  const n = points.length - 1, i = Math.min(n - 1, Math.max(0, Math.floor(points.findIndex((p) => p[0] > q) - 1 + (points[n][0] <= q ? n + 1 : 0)))), a = points[Math.max(0, i - 1)], b = points[i], c = points[i + 1], d = points[Math.min(n, i + 2)], h = c[0] - b[0], t = clamp((q - b[0]) / h);
  return b.slice(1).map((_, k) => { const p = b[k + 1], r = c[k + 1], m = i > 0 ? ((r - a[k + 1]) / (c[0] - a[0])) * h : r - p, w = i < n - 1 ? ((d[k + 1] - p) / (d[0] - b[0])) * h : r - p; return ((2 * t - 3) * t * t + 1) * p + ((t - 2) * t + 1) * t * m + (3 - 2 * t) * t * t * r + (t - 1) * t * t * w; });
}

// How they go: at so many m/s, strides a second, the share of one that a foot bears, and where it comes down and leaves the ground, m from under the hip.
export function gait(pace, run = pace > 2.6) {
  if (!run) { const v = Math.max(0.3, pace), step = 0.72 * clamp(v / 1.4, 0.55, 1.2), bears = 0.58, ahead = 0.47 * step; return { run: false, rate: v / (2 * step), bears, ahead, behind: ahead - bears * 2 * step }; }
  const v = pace, rate = 1.28 + 0.045 * v, ahead = 0.3, behind = -0.53;
  return { run: true, rate, bears: Math.min(0.46, ((ahead - behind) * rate) / v), ahead, behind };
}

// A leg of somebody going along, w of the way through its stride: the foot under the hip, m; its toes, rad; whether it bears.
export function step(G, w, z, g) {
  const s = w - Math.floor(w), D = G.bears;
  if (s < D) {   // on the ground it goes back as fast as they go forward
    const k = s / D, x = lerp(G.ahead, G.behind, k), toes = G.run ? 0.14 * (1 - smooth(0, 0.25, k)) - 0.95 * smooth(0.5, 1, k) : 0.34 * (1 - smooth(0, 0.22, k)) - 0.62 * smooth(0.55, 1, k);
    return { ...foot(x, z, toes, 0.08 * g), bears: true };
  }
  const q = (s - D) / (1 - D);
  if (!G.run) {
    const [x, y, toes] = through([[0, G.behind, 0, -0.62], [0.28, lerp(G.behind, G.ahead, 0.3), 0.135, -0.85], [0.6, lerp(G.behind, G.ahead, 0.74), 0.075, -0.1], [0.88, G.ahead + 0.035, 0.03, 0.3], [1, G.ahead, 0, 0.34]], q);
    return { ...foot(x, z, toes, 0.08 * g, Math.max(0, y)), bears: false };
  }
  const [x, y, toes] = through([[0, G.behind, 0, -0.95], [0.2, G.behind - 0.03, 0.24, -1.45], [0.42, -0.27, 0.42, -1.35], [0.62, 0.12, 0.34, -0.7], [0.8, 0.4, 0.19, 0.0], [0.93, 0.385, 0.07, 0.2], [1, G.ahead, 0, 0.14]], q);
  return { ...foot(x, z * 0.8, toes, 0.05 * g, Math.max(0, y)), bears: false };
}

const DOES = {
  stand(t, o, { blown }) {
    const P = rest(), on = o < 0.5 ? -1 : 1, sway = Math.sin(t * 0.7 + o * 9), breath = Math.sin(t * 1.5 + o * 7), how = (o * 7.3) % 1, wide = 0.05 * smooth(4, 16, blown);
    P.hips = [0.004 * sway, -0.014 - 0.02 * wide * 8, 0.02 * on + 0.005 * sway];
    P.pelvis = [0, 0.03 * on, 0.05 * on];
    P.chest = [0.02 + 0.008 * breath, -0.045 * on, -0.04 * on];
    P.feet = [foot(on < 0 ? 0.0 : 0.06, -0.1 - wide, 0, -0.16), foot(on < 0 ? 0.06 : 0.0, 0.1 + wide, 0, 0.16)];
    if (how < 0.2) P.hands = [-1, 1].map((g) => hand(0.055, 1.0, 0.2 * g, [-0.5, 0.1, g]));                                              // on the hips
    else if (how < 0.4) P.hands = [hand(0.17, 1.185, 0.09, [0.1, -1, -0.8]), hand(0.195, 1.215, -0.075, [0.1, -1, 0.8])];              // folded
    else if (how < 0.52) P.hands = [hand(0.05, 0.815, -0.205), hand(0.2, 1.2, 0.13, [-0.2, -1, 0.5])];                               // something held before them
    return P;
  },
  walk(t, o, { pace }) {
    const v = pace ?? 1.4, G = gait(v, false), w = G.rate * t + o, P = rest(), a = Math.cos(TAU * w), brisk = clamp(v / 1.5, 0.6, 1.3);
    P.feet = [step(G, w, -0.075, -1), step(G, w + 0.5, 0.075, 1)];
    P.hips = [0.01, -0.032 - 0.028 * clamp((v - 1.3) / 0.7) - 0.017 * Math.cos(2 * TAU * w) * brisk, -0.018 * Math.sin(TAU * w)];
    P.pelvis = [0.02, 0.03 * Math.sin(TAU * w), 0.09 * a * brisk];
    P.chest = [0.035, -0.03 * Math.sin(TAU * w), -0.17 * a * brisk];
    P.head = [-0.03, 0, 0.08 * a * brisk];
    P.hands = [-1, 1].map((g) => { const f = -g * a * brisk; return hand(0.075 - 0.2 * f, 0.825 + 0.05 * Math.max(0, -f), (0.215 - 0.03 * Math.max(0, -f)) * g); });
    return P;
  },
  run(t, o, { pace, against }) {
    const v = Math.max(2.7, pace ?? 4.6), G = gait(v, true), w = G.rate * t + o, P = rest(), a = Math.cos(TAU * (w - 0.06)), hard = clamp((v - 2.7) / 3.3), D = G.bears;
    P.feet = [step(G, w, -0.07, -1), step(G, w + 0.5, 0.07, 1)];
    P.hips = [0.0, -0.062 - 0.036 * Math.cos(2 * TAU * (w - D / 2)), -0.012 * Math.sin(TAU * w)];
    const lean = 0.1 + 0.08 * hard + 0.012 * clamp(against, 0, 22);
    P.pelvis = [0.45 * lean, 0.04 * Math.sin(TAU * w), 0.15 * a];
    P.chest = [0.75 * lean, -0.05 * Math.sin(TAU * w), -(0.27 + 0.08 * hard) * a];
    P.head = [-0.75 * lean, 0, 0.13 * a];
    P.hands = [-1, 1].map((g) => { const k = 0.5 - 0.5 * g * -a, f = clamp(k); return hand(lerp(-0.13, 0.33, f), lerp(1.0, 1.265, f), lerp(0.262, 0.1, f) * g, [-1, -0.35, 0.55 * g]); });
    return P;
  },
  // Down on a knee, small, one hand on the ground, or on what there is to hold on to (grip, in their own axes), while something tries to have them off it
  hold(t, o, { blown, grip }) {
    const P = rest(), k = 0.3 + 0.7 * smooth(2, 20, blown), j = (f, p) => 0.011 * k * (Math.sin(t * f + o * 17 + p) + 0.6 * Math.sin(t * f * 1.73 + p * 2.1 + o * 5));
    P.hips = [-0.12 + j(9, 0), -0.515 + 0.5 * j(7, 1), 0.02 + j(6.1, 2)];
    P.pelvis = [0.62, -0.1 + j(5, 3), 0.1];
    P.chest = [0.52 + 2 * j(8.3, 1), -0.16 + 2 * j(6.7, 4), -0.05];
    P.head = [-0.72 + 2 * j(9.7, 2), 0.1, 0];
    P.feet = [foot(0.2, -0.15, 0, -0.15, 0, [1, 0.5, -0.5]), foot(-0.46, 0.13, -1.05, 0.05, 0, [0.75, -0.9, 0.12])];
    P.hands = [hand(...(grip || [0.36, 0.05, -0.27]), [-0.3, 0.3, -1], 'ground', true), hand(0.13, 1.7, 0.09, [0.5, -0.5, 0.9])];
    return P;
  },
  // On a seat 0.46 m up, or as high as it is said to be
  sit(t, o, { seat }) {
    const P = rest(), h = seat ?? 0.46, breath = Math.sin(t * 1.4 + o * 6), lean = o < 0.4 ? 0.3 : -0.04;
    P.hips = [0, h - 0.8, 0];
    P.pelvis = [-0.1 + 0.3 * lean, 0, 0];
    P.chest = [0.08 + lean + 0.008 * breath, 0.02 * Math.sin(t * 0.5 + o * 9), 0];
    P.head = [-0.6 * lean, 0, 0];
    P.feet = [-1, 1].map((g) => foot(0.42 + (g > 0 ? 0.04 : 0), 0.105 * g, 0, 0.1 * g));
    P.hands = [-1, 1].map((g) => hand(0.36, h + 0.17, 0.115 * g, [-0.5, -0.4, g], 'ground'));
    return P;
  },
  // Up a ladder that is before them, its rungs `rung` m apart, at `rate` m/s; the origin goes up with them. A hand and the other foot go together, two rungs at a time.
  climb(t, o, { rung = 0.33, rate = 0.62, out = 0.3, first = 0.25 }) {
    const P = rest(), G = climbing(t, { rung, rate }), hold = (w) => { const s = w - Math.floor(w), k = smooth(0.62, 1, s), y = -s * 2 * rung + 2 * rung * k; return { y, off: 0.09 * Math.sin(Math.PI * clamp((s - 0.62) / 0.38)), bears: s < 0.62 }; };
    const a = Math.sin(TAU * G);
    P.hips = [-0.06, -0.035, 0.02 * a];
    P.pelvis = [0.1, 0.03 * a, 0];
    P.chest = [0.02, -0.03 * a, 0];
    P.head = [-0.28, 0, 0];
    // where each takes hold: a rung, whichever is nearest to where it is easy
    const L = hold(G), R = hold(G + 0.5), rungNear = (y) => first + rung * Math.round((y - first) / rung), low = rungNear(0.54), high = rungNear(1.66);
    P.feet = [{ ...foot(out - 0.11 - R.off, -0.13, 0.05, 0, low + R.y), bears: R.bears }, { ...foot(out - 0.11 - L.off, 0.13, 0.05, 0, low + L.y), bears: L.bears }].map((f, i) => ({ ...f, knee: [1, 0.2, (i ? 1 : -1) * 0.45] }));
    P.hands = [{ ...hand(out - L.off, high + L.y, -0.17, [-0.4, -1, -0.6], 'ground', true), bears: L.bears }, { ...hand(out - R.off, high + R.y, 0.17, [-0.4, -1, 0.6], 'ground', true), bears: R.bears }];
    return P;
  },
};
/** How far through its strides somebody on a ladder is after t s. */
export const climbing = (t, { rung = 0.33, rate = 0.62 } = {}) => (rate * t) / (2 * rung);

// What an arm can do beside: which it is, 0 the left, 1 the right, and where its hand goes.
const ARMS = {
  wave: (t, o) => [1, hand(0.1, 1.86, 0.33 + 0.17 * Math.sin(t * 5.4 + o * 5), [-0.2, -0.3, 1])],
  shield: (t, o) => [1, hand(0.175, 1.635 + 0.006 * Math.sin(t * 7 + o), -0.035, [0.55, -0.25, 0.8])],
  helmet: (t, o) => [0, hand(0.045, 1.745 + 0.004 * Math.sin(t * 9 + o), -0.07, [0.15, -0.1, -1])],
  point: (t, o) => [1, hand(0.52, 1.44 + 0.01 * Math.sin(t * 2 + o), 0.2, [-0.2, -1, 0.4])],
};
// What is asked for in one word and is two things
const WORDS = { wave: ['stand', 'wave'], shield: ['stand', 'shield'], look: ['stand', null], crouch: ['hold', null], helmet: ['stand', 'helmet'], point: ['stand', 'point'] };
export const CAN = [...Object.keys(DOES), ...Object.keys(WORDS)], WITH = Object.keys(ARMS);

/**
 * The pose of somebody who has been doing something for so long. q: { does, arm, since s, own 0..1, pace m/s, wind [x, y, z] m/s in their own axes, look: a point in their own axes
 * that they follow with the head, was and before: what they did until then, and for how long, gone over from in a third of a second; seat, grip, rung, rate, out, first: see above }.
 */
export function poseOf(q) {
  const [does, arm] = WORDS[q.does] || [q.does || 'stand', null], o = q.own ?? 0.3, t = q.since ?? 0, wind = q.wind || [0, 0, 0], blown = Math.hypot(...wind);
  if (!DOES[does]) throw new Error(`nobody can ${q.does}: ${CAN.join(', ')}`);
  let P = DOES[does](t, o, { ...q, blown, against: -wind[0] });
  if (does === 'stand' || does === 'walk') {   // a wind is leaned into, as far as holds them up: its push over their weight
    const push = (v) => clamp((0.5 * 1.2 * 0.75 * v * Math.abs(v)) / (82 * 9.8), -0.34, 0.34), f = push(-wind[0]), r = push(-wind[2]);
    P.hips = add(P.hips, [0.5 * f, -0.25 * (f * f + r * r), 0.5 * r]);
    P.pelvis = add(P.pelvis, [0.55 * f, 0.6 * r, 0]);
    P.chest = add(P.chest, [0.6 * f, 0.45 * r, 0]);
    P.head = add(P.head, [-0.5 * f, -0.4 * r, 0]);
  }
  const with_ = q.arm || arm;
  if (with_) {
    if (!ARMS[with_]) throw new Error(`no arm can ${with_}: ${WITH.join(', ')}`);
    const [i, h] = ARMS[with_](t, o);
    P.hands[i] = h;
    if (with_ === 'shield') P.head = add(P.head, [0.16, 0, 0]);
    if (with_ === 'wave') P.chest = add(P.chest, [-0.04, -0.07, 0]);
  }
  if (q.look) P = follow(P, q.look);
  const early = 0.34;
  if (q.was && t < early) P = between(poseOf({ ...q, does: q.was, arm: q.wasArm, since: (q.before ?? 0) + t, was: null }), P, smooth(0, early, t));
  return P;
}
// The head turned to a point, and the chest some of the way when it is far round; no further than a neck goes.
function follow(P, at) {
  const eye = [0.02, 1.6 + P.hips[1], P.hips[2]], d = sub(at, eye), round = Math.atan2(d[2], d[0]), up = Math.atan2(d[1], Math.hypot(d[0], d[2])), most = clamp(round, -1.95, 1.95), body = 0.34 * Math.sign(most) * Math.max(0, Math.abs(most) - 0.35);
  const c = P.chest, h = P.pelvis, lean = c[0] + h[0], turned = c[2] + h[2];
  return { ...P, chest: [c[0] - 0.22 * Math.max(0, up - 0.35), c[1], c[2] + body], head: [clamp(-up - lean + 0.22 * Math.max(0, up - 0.35), -1.02, 0.75), 0, clamp(most - turned - body, -1.3, 1.3)] };
}
function between(A, B, k) {
  const feet = (a, b, g) => ({ at: mix(a.at, b.at, k), toes: lerp(a.toes, b.toes, k), out: lerp(a.out, b.out, k), knee: mix(a.knee || [1, 0, 0.16 * g], b.knee || [1, 0, 0.16 * g], k), bears: b.bears });
  // a hand goes round its shoulder and not through it
  const round = (p, S, r, g) => { const d = sub(p, S), h = Math.sqrt(Math.max(0, r * r - dot(d, d))); return add(p, [h, -0.1 * h, 0.35 * g * h]); };
  const M = bones(A), hands = (a, b, i) => {   // a hand on the ground and one before the chest are gone between where they are
    if (a.on === b.on) return { ...b, at: a.on === 'ground' ? mix(a.at, b.at, k) : round(mix(a.at, b.at, k), side(REST.shoulder, i ? 1 : -1), Math.min(0.36, l(a.at, side(REST.shoulder, i ? 1 : -1)), l(b.at, side(REST.shoulder, i ? 1 : -1))), i ? 1 : -1), elbow: mix(a.elbow || [-1, -0.2, i ? 0.25 : -0.25], b.elbow || [-1, -0.2, i ? 0.25 : -0.25], k), must: false };
    const g = i ? 1 : -1, from = carried(M, i ? J.foreR : J.foreL, side(REST.grip, g)), N = bones(B), to = carried(N, i ? J.foreR : J.foreL, side(REST.grip, g));
    const S = mix(carried(M, J.chest, side(REST.shoulder, g)), carried(N, J.chest, side(REST.shoulder, g)), k);
    return hand(...round(mix(from, to, k), S, Math.min(0.36, l(from, S), l(to, S)), g), mix(a.elbow || [-1, -0.2, 0.25 * g], b.elbow || [-1, -0.2, 0.25 * g], k), 'ground');
  };
  return { hips: mix(A.hips, B.hips, k), pelvis: mix(A.pelvis, B.pelvis, k), chest: mix(A.chest, B.chest, k), head: mix(A.head, B.head, k), feet: [0, 1].map((i) => feet(A.feet[i], B.feet[i], i ? 1 : -1)), hands: [0, 1].map((i) => hands(A.hands[i], B.hands[i], i)) };
}

// ---- the shape on the bones ------------------------------------------------------------------------------------------------------

/**
 * Which bones each corner of a shape (folk-shape.js, person) goes with, three of them, how much of the second and the third, and how much it flies in a
 * wind, 0 to 1: { on: 3 to a corner, share: 2, flies: 1 }. A limb is one skin over its joint, the waist and the neck bend by degrees, and a skirt or a coat goes with the thighs.
 */
export function skin({ kit, bones: made, dyes }) {
  const n = kit.nv, on = new Uint8Array(n * 3), share = new Float32Array(n * 2), flies = new Float32Array(n);
  // what is worn under something no wind gets at, or it would come out through it: trousers in a boot or a gaiter, a shirt under a coat, and cloth with tape sewn round it
  const any = (bones_, ...dyes_) => made.some((m, i) => bones_.includes(Math.floor(m + 0.005)) && dyes_.includes(dyes[i])), coat = any([BONE.body], DYE.coat), held = any([BONE.legL, BONE.legR], DYE.shoes, DYE.cuff, DYE.band), taped = any([BONE.armL, BONE.armR], DYE.band);
  for (let i = 0; i < n; i++) {
    const b = Math.floor(made[i] + 0.005), k = clamp((made[i] + 0.005 - b) * 1.03), y = kit.pos[i * 3 + 1], z = kit.pos[i * 3 + 2], dye = dyes[i], left = b === BONE.legL || b === BONE.armL || b === BONE.footL || b === BONE.wandL;
    let a = J.hips, c = J.chest, d = 0, s = 0, r = 0, fly = 0;
    if (b === BONE.body) { s = smooth(0.94, 1.24, y); if (dye === DYE.top && !coat) fly = 0.22 * smooth(0.98, 0.86, y); if (dye === DYE.coat) fly = smooth(0.97, 0.5, y); }   // a coat above the waist as below it, or it would part there
    else if (b === BONE.pack) { a = J.chest; }
    else if (b === BONE.head || b === BONE.bun) { a = J.chest; c = J.head; s = dye === DYE.skin && b === BONE.head ? smooth(1.42, 1.51, y) : 1; if (dye === DYE.hair) fly = 0.4 * smooth(1.62, 1.46, y); }
    else if (b === BONE.legL || b === BONE.legR) { a = left ? J.thighL : J.thighR; c = left ? J.shinL : J.shinR; s = k; if (dye === DYE.legs && !held) fly = 0.16 * smooth(0.62, 0.2, y); }
    else if (b === BONE.footL || b === BONE.footR) { a = left ? J.shinL : J.shinR; c = left ? J.footL : J.footR; s = smooth(0.13, 0.075, y); }
    else if (b === BONE.armL || b === BONE.armR) { a = left ? J.armL : J.armR; c = left ? J.foreL : J.foreR; s = k; if ((dye === DYE.top || dye === DYE.coat) && !taped) fly = 0.1; }
    else if (b === BONE.wandL || b === BONE.wandR) { a = left ? J.foreL : J.foreR; }
    else if (b === BONE.skirt) { const w = (dye === DYE.coat ? 0.46 : 0.78) * smooth(0.92, 0.56, y), l_ = smooth(0.07, -0.07, z); c = J.thighL; d = J.thighR; s = w * l_; r = w * (1 - l_); fly = smooth(0.97, 0.5, y); }
    on.set([a, c, d], i * 3); share.set([s, r], i * 2); flies[i] = fly;
  }
  return { on, share, flies };
}
/** Where the shape's corners are in a pose, as the shader has them: 3 numbers each. */
export function posed({ kit }, { on, share }, M) {
  const out = new Float32Array(kit.nv * 3);
  for (let i = 0; i < kit.nv; i++) {
    const p = [kit.pos[i * 3], kit.pos[i * 3 + 1], kit.pos[i * 3 + 2]], s = share[i * 2], r = share[i * 2 + 1];
    let q = scale(carried(M, on[i * 3], p), 1 - s - r);
    if (s > 0) q = add(q, scale(carried(M, on[i * 3 + 1], p), s));
    if (r > 0) q = add(q, scale(carried(M, on[i * 3 + 2], p), r));
    out.set(q, i * 3);
  }
  return out;
}
