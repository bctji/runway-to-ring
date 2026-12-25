// rig.mjs — how the craft's parts hang together and move, as data: which part each is fixed to, the point and the line it turns
// about or slides along, and by what. The numbers are craft-shape.js's; what they say when multiplied out is its pose(), and a
// test holds the two together (craft.test.mjs). Metres and radians, x forward, y up, z to the right wing. MIT.

const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], quarter = Math.PI / 2;

/** [{ name, parent, pivot, moves: [{ by, kind: 'turn' | 'slide', at, axis, from, gain, ease }] }], a parent before its children.
 *  by: the key of the state (craft-shape.js, REST), with a place in it where it is a list. The move is from + gain times that, or,
 *  with `ease`, from + gain times the product of its steps: [a, b] goes smoothly from 0 to 1 as the state goes from a to b,
 *  t t (3 - 2 t); [a, b, 'back'] from 1 to 0. hidden: a key that, when it is not nought, takes the part out of the picture. A part's moves apply in turn, the first of them outermost. */
export function rigOf(S) {
  const parts = [], add = (name, parent, pivot, moves = []) => parts.push({ name, parent, pivot: pivot.map((v) => v + 0), moves });
  const turn = (by, at, axis, how) => ({ by, kind: 'turn', at, axis, ...how }), slide = (by, axis, how) => ({ by, kind: 'slide', at: [0, 0, 0], axis, ...how });
  const by1 = (gain, from = 0) => ({ from, gain }), eased = (from, gain, ...ease) => ({ from, gain, ease }), D = S.DOORS, low = S.lowY;
  // the gear's travel (craft-shape.js, gearTravel): the small doors, the big ones that shut again, the legs, and the legs drawing themselves out
  const SMALL = [0, 0.24], BIG = [[0, 0.22], [0.8, 1, 'back']], LEG = [0.18, 0.82], STRETCH = [0.5, 0.88], SHRINK = 0.32;
  add('body', null, [0, 0, 0]);
  for (const [i, side, L] of [[0, -1, 'L'], [1, 1, 'R']]) {
    const hinge = (z0, z1) => [S.HINGE, -0.6, side * (z0 + z1) / 2];
    add(`elevonIn${L}`, 'body', hinge(2.72, 5.7), [turn(`elevon.${i ? 2 : 1}`, hinge(2.72, 5.7), Z, by1(1))]);
    add(`elevonOut${L}`, 'body', hinge(5.7, 8.7), [turn(`elevon.${i ? 3 : 0}`, hinge(5.7, 8.7), Z, by1(1))]);
    const a = S.finAt(S.FIN.hinge, S.FIN.rudder[0]), b = S.finAt(S.FIN.hinge, S.FIN.rudder[1]), d = [b[0] - a[0], b[1] - a[1], side * (b[2] - a[2])], n = Math.hypot(...d), foot = [a[0], a[1], side * a[2]];
    add(`rudder${L}`, 'body', foot, [turn(`rudder.${i}`, foot, d.map((v) => v / n), by1(1))]);
    const e = S.ENGINES[i];
    for (let k = 0; k < S.DUCT.joints; ++k) {
      const p = [S.DUCT.at - k * S.DUCT.step, e.y, e.z], moves = [turn('swivel', p, Z, by1(1 / S.DUCT.joints))];
      if (k === S.DUCT.joints - 1) moves.push(turn('gimbalPitch', p, Z, by1(-1)), turn('gimbalRoll', p, Z, by1(-side)), turn('gimbalYaw', p, Y, by1(1)));
      add(`duct${L}${k}`, k ? `duct${L}${k - 1}` : 'body', p, moves);
    }
    const G = S.GEAR[i + 1], trunnion = [G.x, G.trunnion, G.z], axle = [G.x, S.GROUND + G.wheel, G.z];
    add(`leg${L}`, 'body', trunnion, [turn('gear', trunnion, X, eased(side * quarter, -side * quarter, LEG))]);
    add(`piston${L}`, `leg${L}`, axle, [slide(`compress.${i + 1}`, Y, by1(1)), slide('gear', Y, eased(SHRINK, -SHRINK, STRETCH))]);
    add(`wheel${L}`, `piston${L}`, axle, [turn(`spin.${i + 1}`, axle, Z, by1(1))]);
    const door = (name, x, z, y, moves) => { const at = [(x[0] + x[1]) / 2, y, side * z]; add(`${name}${L}`, 'body', at, moves(at)); };
    door('innerDoor', D.inner.x, D.inner.z[0], low(-3, D.inner.z[0]), (at) => [turn('gear', at, X, eased(0, side * quarter * 0.97, ...BIG))]);
    door('legDoor', D.leg.x, D.leg.z[1], low(-3, D.leg.z[1]), (at) => [turn('gear', at, X, eased(0, -side * quarter * 0.92, SMALL))]);
    door('noseDoor', D.nose.x, D.nose.z, low(9, D.nose.z), (at) => [turn('gear', at, X, eased(0, -side * quarter * 1.02, SMALL))]);
    door('jetTop', D.jetTop.x, D.jetTop.z, S.topY(6.5, D.jetTop.z) - 0.02, (at) => [turn('jet', at, X, by1(side * 1.95))]);
    door('jetLow', D.jetLow.x, D.jetLow.z, low(6.5, D.jetLow.z), (at) => [turn('jet', at, X, by1(-side * quarter * 0.95))]);
    door('post', D.post.x, D.post.z[1], low(-6, D.post.z[1]), (at) => [turn('jet', at, X, by1(-side * quarter * 0.95))]);
  }
  const N = S.GEAR[0], trunnion = [N.x, N.trunnion, 0], axle = [N.x, S.GROUND + N.wheel, 0];
  add('legN', 'body', trunnion, [turn('gear', trunnion, Z, eased(-quarter, quarter, LEG)), turn('steer', trunnion, Y, by1(1))]);
  add('pistonN', 'legN', axle, [slide('compress.0', Y, by1(1)), slide('gear', Y, eased(SHRINK, -SHRINK, STRETCH))]);
  add('wheelN', 'pistonN', axle, [turn('spin.0', axle, Z, by1(1))]);
  add('pilot', 'body', [S.EYE[0], S.EYE[1] - 0.7, 0]);
  parts[parts.length - 1].hidden = 'aboard';   // not drawn where the eye is their own
  add('stick', 'body', S.STICK, [turn('stick.0', S.STICK, Z, by1(0.24)), turn('stick.1', S.STICK, X, by1(0.24))]);
  add('lever', 'body', [10.9, 0.75, -0.45], [slide('lever', X, by1(0.26))]);
  add('probe', 'body', [S.PROBE, 0, 0], [slide('probe', X, by1(2.85, -2.85))]);
  add('probeDoor', 'body', [15.32, 0.21, 0], [turn('probe', [15.32, 0.21, 0], Z, eased(0, 1.9, [0, 0.35]))]);
  if (parts.length !== S.BONES.length || S.BONES.some((n) => !parts.find((p) => p.name === n))) throw new Error(`the craft has other parts now than rig.mjs knows: ${S.BONES.filter((n) => !parts.find((p) => p.name === n)).join(', ')}`);
  return parts;
}

// Twelve numbers, craft-mesh.js's rows: x' = m0 x + m1 y + m2 z + m3, and so on.
const still = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
export const times = (a, b) => { const o = []; for (let r = 0; r < 3; ++r) for (let c = 0; c < 4; ++c) o.push(a[4 * r] * b[c] + a[4 * r + 1] * b[4 + c] + a[4 * r + 2] * b[8 + c] + (c === 3 ? a[4 * r + 3] : 0)); return o; };
export const shift = (d) => [1, 0, 0, d[0], 0, 1, 0, d[1], 0, 0, 1, d[2]];
function about(p, [x, y, z], a) {
  const c = Math.cos(a), s = Math.sin(a), k = 1 - c, R = [c + x * x * k, x * y * k - z * s, x * z * k + y * s, y * x * k + z * s, c + y * y * k, y * z * k - x * s, z * x * k - y * s, z * y * k + x * s, c + z * z * k];
  const at = [0, 1, 2].map((r) => p[r] - (R[3 * r] * p[0] + R[3 * r + 1] * p[1] + R[3 * r + 2] * p[2]));
  return [R[0], R[1], R[2], at[0], R[3], R[4], R[5], at[1], R[6], R[7], R[8], at[2]];
}

/** What a state's key holds: 'elevon.2' is state.elevon[2]. */
const held = (state, by) => { const [k, i] = by.split('.'); return i === undefined ? state[k] : state[k][Number(i)]; };
const smooth = ([a, b, back], x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))), v = t * t * (3 - 2 * t); return back ? 1 - v : v; };
export const moveOf = (m, state) => m.from + m.gain * (m.ease ? m.ease.reduce((k, e) => k * smooth(e, held(state, m.by)), 1) : held(state, m.by));

/** Each part's matrix in the craft's frame for a state, from the data alone: from where it is drawn to where it is. */
export function poseBy(parts, state) {
  const done = {};
  for (const p of parts) {
    let m = p.parent ? done[p.parent] : still();
    for (const q of p.moves) { const v = moveOf(q, state); m = times(m, q.kind === 'turn' ? about(q.at, q.axis, v) : shift(q.axis.map((x) => x * v))); }
    done[p.name] = m;
  }
  return done;
}

/** A matrix's turn as a quaternion, x y z w. */
export function quaternion(m) {
  const [a, b, c, , d, e, f, , g, h, i] = m, t = a + e + i;
  let q;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(h - f) / s, (c - g) / s, (d - b) / s, s / 4]; }
  else if (a > e && a > i) { const s = Math.sqrt(1 + a - e - i) * 2; q = [s / 4, (b + d) / s, (c + g) / s, (h - f) / s]; }
  else if (e > i) { const s = Math.sqrt(1 + e - a - i) * 2; q = [(b + d) / s, s / 4, (f + h) / s, (c - g) / s]; }
  else { const s = Math.sqrt(1 + i - a - e) * 2; q = [(c + g) / s, (f + h) / s, s / 4, (d - b) / s]; }
  const n = Math.hypot(...q);
  return q.map((v) => v / n);
}

export function inverse(m) {
  const R = [m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]], t = [m[3], m[7], m[11]], row = (i) => -(R[3 * i] * t[0] + R[3 * i + 1] * t[1] + R[3 * i + 2] * t[2]);
  return [R[0], R[1], R[2], row(0), R[3], R[4], R[5], row(1), R[6], R[7], R[8], row(2)];
}
/** Each part's matrix in its parent's frame, which has the craft's axes and stands at the parent's pivot: what a node of the files is given. */
export function localsBy(parts, state) {
  const stand = poseBy(parts, state), out = {}, own = Object.fromEntries(parts.map((p) => [p.name, times(stand[p.name], shift(p.pivot))]));
  for (const p of parts) out[p.name] = p.parent ? times(inverse(own[p.parent]), own[p.name]) : own[p.name];
  return out;
}
