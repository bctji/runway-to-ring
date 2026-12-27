// Simulated grip poses in the fixed seat frame. No headset, renderer or flight core. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { XRHands } from '../src/xr-hands.js';

const hand = (extra = {}) => ({ pos: [0.3, -0.4, -0.2], quat: [0, 0, 0, 1], axes: [0, 0], squeeze: true, trigger: false, ...extra });
const lever = (z, extra) => hand({ pos: [-0.3, -0.4, z], ...extra });
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-10, `${x} expected ${y}`);
const idle = { pitch: 0, roll: 0, yaw: 0, tx: 0, ty: 0, tz: 0, throttle: null, throttleMoved: false, gripL: false, gripR: false };
const turn = (axis, degrees) => {
  const a = degrees * Math.PI / 360, q = [0, 0, 0, Math.cos(a)];
  q[axis] = Math.sin(a);
  return q;
};
const rightAt = (axis, deg) => hand({ quat: turn(axis, deg) });

test('a wrist pull raises the nose, right lean lowers the right wing and releasing springs back', () => {
  const h = new XRHands(), ask = (axis, degrees) => h.update({ right: rightAt(axis, degrees), dt: 0.25 });
  assert.deepEqual(ask(0, 0), { ...idle, gripR: true });
  assert.ok(ask(0, 35).pitch > 0.99);
  assert.ok(ask(0, -35).pitch < -0.99);
  assert.ok(ask(2, -35).roll > 0.99);
  assert.ok(ask(2, 35).roll < -0.99);
  assert.deepEqual(h.update({ right: hand({ squeeze: false, trigger: true }) }), idle);
  assert.deepEqual(ask(0, 30), { ...idle, gripR: true });
});

test('calibration works at either armrest, independent of position, grip orientation and quaternion sign', () => {
  const h = new XRHands(), grab = turn(1, 90);
  const right = hand({ quat: grab });
  h.update({ right });
  right.pos[0] = -0.45;
  right.quat[1] *= -1; right.quat[3] *= -1;   // browser reusing its arrays
  assert.deepEqual(h.update({ right }), { ...idle, gripR: true });
  const s = Math.sin(Math.PI / 12) / Math.SQRT2, c = Math.cos(Math.PI / 12) / Math.SQRT2;
  // A 30 degree seat-space pull applied after the 90 degree grip turn.
  right.quat = [s, c, s, c].map((x) => -2 * x);
  const a = h.update({ right, dt: 0.2 });
  assert.ok(a.pitch > 0.99);
  assert.equal(a.roll, 0);
  assert.deepEqual(h.update({ right: rightAt(1, 45) }), { ...idle, gripR: true });
});

test('small tremor and thumb drift stay in the dead zones, slow deliberate throttle motion still counts', () => {
  const h = new XRHands(), still = { ...idle, gripL: true, gripR: true, throttle: 0.4 };
  h.update({ left: lever(0), right: hand(), throttle: 0.4 });
  for (let i = 0; i < 360; i++) {
    const d = Math.sin(i * 0.31), axes = [0.12 * d, -0.11 * d];
    assert.deepEqual(h.update({ left: lever(0.002 * d, { axes }), right: hand({ quat: turn(i % 3, 1.8 * d), axes }), throttle: 0.4 }), still);
  }
  for (let i = 0; i < 4; i++) h.update({ left: lever(-0.001 * i), throttle: 0.4 });
  assert.equal(h.update({ left: lever(-0.004), throttle: 0.4 }).throttleMoved, true);
});

test('wrist response over the same interval agrees at 60, 72, 90 and 120 Hz, with adjustable throw', () => {
  function read(hz, stickDegrees) {
    const h = new XRHands({ stickDegrees });
    let s = h.update({ right: hand() });
    for (let i = 0; i < hz / 6; i++) s = h.update({ right: rightAt(2, -15), dt: 1 / hz });
    return s.roll;
  }
  for (const hz of [72, 90, 120]) near(read(hz), read(60));
  assert.ok(read(72, 15) > 0.99 && read(72, 30) < 0.5);
});

test('a throttle grip picks up present power, follows crew until moved, then stays on release and regrips anywhere', () => {
  const h = new XRHands();
  const first = h.update({ left: lever(-0.2), throttle: 0.32 });
  assert.equal(first.throttle, 0.32);
  assert.equal(first.throttleMoved, false);
  assert.equal(h.update({ left: hand({ pos: [-0.55, 0, -0.2] }), throttle: 0.46 }).throttle, 0.46);
  const pushed = h.update({ left: lever(-0.26), throttle: 0.46 });
  near(pushed.throttle, 0.76);
  assert.ok(pushed.throttleMoved);
  assert.deepEqual(h.update({ left: lever(-0.6, { squeeze: false, trigger: true }), throttle: pushed.throttle }), idle);
  const picked = h.update({ left: lever(-0.6), throttle: pushed.throttle });
  near(picked.throttle, 0.76);
  assert.equal(picked.throttleMoved, false);
  near(h.update({ left: lever(-0.5), throttle: picked.throttle }).throttle, 0.26);
});

test('adjustable travel, both stops clamp and excess motion is forgotten on reversal', () => {
  const h = new XRHands({ throttleTravel: 0.16 });
  const ask = (z) => h.update({ left: lever(z), throttle: 0.5 }).throttle;
  near(ask(0), 0.5);
  assert.equal(ask(-0.3), 1);
  near(ask(-0.26), 0.75);
  assert.equal(ask(0), 0);
  near(ask(-0.04), 0.25);
});

test('thumbs command independent yaw and translations, including fine movement, with no squeeze or trigger action', () => {
  const h = new XRHands();
  const thumb = (x, y) => hand({ axes: [x, y], squeeze: false, trigger: true });
  assert.deepEqual(h.update({ left: thumb(1, -1), right: thumb(1, -1) }), { ...idle, yaw: 1, tx: 1, ty: 1, tz: -1 });
  assert.deepEqual(h.update({ left: thumb(-1, 1), right: thumb(-1, 1) }), { ...idle, yaw: -1, tx: -1, ty: -1, tz: 1 });
  const s = h.update({ left: thumb(0.25, -0.25), right: thumb(0, 2) });
  assert.ok(s.tx > 0 && s.tx < 0.1 && s.ty === s.tx && s.tz === 1);
});

test('tracking loss releases only that hand and re-anchors a held grip, with each thumb rearmed at centre', () => {
  const h = new XRHands(), throttle = 0.5;
  h.update({ left: lever(0), right: hand(), throttle });
  const right = hand({ quat: turn(0, 25), axes: [1, 0] });
  const active = h.update({ left: lever(-0.05), right, throttle });
  assert.ok(active.pitch > 0 && active.yaw === 1 && active.throttle === 0.75);
  const lost = h.update({ left: null, right, throttle: active.throttle });
  assert.ok(lost.pitch > 0 && lost.yaw === 1 && lost.throttle === null && !lost.gripL);
  const back = h.update({ left: lever(-0.42, { axes: [0, -1] }), right: null, throttle: active.throttle });
  assert.deepEqual(back, { ...idle, gripL: true, throttle: 0.75 });
  assert.deepEqual(h.update({ right }), { ...idle, gripR: true });
  h.update({ right: rightAt(0, 25) });
  assert.equal(h.update({ right }).yaw, 1);
});

test('focus loss and reset drop old commands, malformed poses cannot create nonfinite inputs', () => {
  const h = new XRHands(), throttle = 0.6;
  const moving = { left: lever(-0.3, { axes: [1, 0] }), right: rightAt(2, 20), throttle };
  for (const reset of [false, true]) {
    h.update({ left: null, right: null });
    h.update({ left: lever(-0.2), right: hand(), throttle });
    assert.ok(h.update(moving).roll < 0);
    if (reset) h.reset();
    else assert.deepEqual(h.update({ ...moving, enabled: false }), idle);
    assert.deepEqual(h.update(moving), { ...idle, gripL: true, gripR: true, throttle });
  }
  assert.deepEqual(h.update({ left: lever(NaN), right: hand({ quat: [0, 0, 0, 0] }), throttle }), idle);
  assert.deepEqual(h.update({ left: lever(0), right: rightAt(0, NaN), throttle: NaN }), idle);
});
