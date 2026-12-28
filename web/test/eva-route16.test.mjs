import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT, RING } from '../src/core.js';
import { add, cross, dot, length, scale, sub, unit } from '../src/frames.js';
import { EvaRoute16 } from '../src/eva-route16.js';
import { outward } from '../src/walk-math.js';
import { STRUCTURE } from '../src/visit-plan.js';
import { DECK_ANGLE, standing } from '../src/ring-deck-plan.js';
import { makeAirspace } from '../src/airspace.js';
import { avoid16 } from '../src/eva-world16.js';

const R = RING.floor, omega = [0, RING.spin, 0];
const ladder = { s: 2628.39, c: -3.60 }, yard = { s: 2500, c: 130 }, gate = { s: 2543, c: 45 };
const ship = { s: 2643, c: -5 }, park = { s: yard.s + Math.PI * R, c: 130 };
const bank = { s: park.s - 40, c: 130 - Math.sqrt(200 ** 2 - 40 ** 2) };
const place = ({ s, c, h = 1 }) => add(scale(outward(s / R), R - h), [0, c, 0]);
const launch = at => ({
  ...at, active: true, grounded: true, supported: true, settled: 18,
  p: place(at), v: [0, 0, 0], up: scale(outward(at.s / R), -1), drag: [0, 0, 0],
  h: 1, fuel: 18, mass: 160, air: 900, charge: 1, maxAccel: 20,
});
const angle = (a, b) => Math.acos(Math.min(1, Math.max(-1, dot(unit(a), unit(b))))) * 180 / Math.PI;
const sky = makeAirspace({ traffic: null });

// An independent point simulator using the vector form of the rotating terms.
// Never make the reference curve the integrator. Keep spinning, wind, drag,
// lateral authority, burn cost and a real contact threshold in this test.
function flight(from, to, perturb = false) {
  const o = launch(from), director = new EvaRoute16(), epoch = 701.44;
  assert.ok(director.start(o, to, epoch), director.reason);
  const { eta } = director.estimate;
  let maxH = 0, maxSpeed = 0, maxDemand = 0, maxTurn = 0, vacuum = 0, prior = o.up;
  let touch, off, n = 0;
  const poses = [];
  for (; n * DT < eta + 5; ++n) {
    const elapsed = n * DT;
    if (perturb && n === Math.floor(eta * .44 / DT)) o.v = add(o.v, [1, -1.5, .7]);
    const wind = [1.25 * Math.cos(elapsed), -2.5, 0];
    const air = sub(o.v, wind);
    const rho = o.h >= 300 ? 0 : 1.225 * Math.exp(-o.h / 75) * (1 - (o.h / 300) ** 4) ** 2;
    o.drag = scale(air, -.5 * rho * .82 * length(air) / o.mass);
    const cmd = director.guide(o, epoch + elapsed);
    const threat = avoid16(o, sky, { solid: () => 0 });
    assert.ok(!threat, JSON.stringify({ from, to, elapsed, threat, h: o.h }));
    assert.ok(!cmd.failed, cmd.cue + ' at ' + elapsed);
    assert.ok(cmd.aim.every(Number.isFinite));
    if (cmd.done) break;
    maxTurn = Math.max(maxTurn, angle(prior, cmd.align) / DT);
    prior = cmd.align;
    if (touch) {
      assert.equal(length(cmd.accel), 0);
      o.grounded = ++o.settled >= 18;
      continue;
    }
    const turn = angle(o.up, cmd.align);
    o.up = unit(add(o.up, scale(sub(cmd.align, o.up), Math.min(1, 25 * DT / Math.max(.00001, turn)))));
    let push = cmd.accel;
    if (length(push) > 8 && angle(o.up, push) > 45) push = scale(unit(push), 8);
    maxDemand = Math.max(maxDemand, length(cmd.accel));
    assert.ok(length(push) <= o.maxAccel + 1e-8);
    const frame = cross(omega, add(scale(o.v, 2), cross(omega, o.p)));
    const accel = sub(add(push, o.drag), frame);
    const previous = o.p;
    o.p = add(o.p, scale(add(o.v, scale(accel, DT / 2)), DT));
    if (o.h < 320) {
      const hit = sky.cellSweep(previous, o.p, .75);
      assert.ok(!hit, JSON.stringify({ from, to, elapsed, hit }));
    }
    o.v = add(o.v, scale(accel, DT));
    o.mass *= Math.exp(-length(push) * DT / 19613);
    o.fuel = o.mass - 142;
    o.maxAccel = 3200 / o.mass;
    o.h = R - Math.hypot(o.p[0], o.p[2]);
    maxH = Math.max(maxH, o.h);
    maxSpeed = Math.max(maxSpeed, length(o.v));
    if (o.h >= 300) vacuum += DT;
    poses.push([Math.atan2(o.p[0], o.p[2]) * R, o.p[1], o.h]);
    if (o.h > 1) {
      if (!off) off = true;
      o.grounded = o.supported = false;
      o.settled = 0;
    } else if (off) {
      const normal = scale(outward(to.s / R), -1), closing = -dot(o.v, normal);
      touch = { closing, drift: length(add(o.v, scale(normal, closing))), tilt: angle(normal, o.up), miss: length(sub(o.p, place(to))) };
      assert.ok(dot(accel, normal) < 0, 'unload at contact');
      o.supported = true;
      o.settled = 1;
      o.v = [0, 0, 0];
    }
  }
  assert.ok(touch && o.grounded && !director.active && !director.reason, 'real support required');
  assert.ok(touch.miss < .05 && touch.tilt < 1 && touch.closing < .5 && touch.drift < .05, JSON.stringify(touch));
  assert.ok(Math.abs(eta - n * DT) < .5);
  assert.ok(Math.abs(18 - o.fuel - director.estimate.fuelKg) < .25);
  return { poses, elapsed: n * DT, fuel: 18 - o.fuel, maxDemand, maxH, maxSpeed, maxTurn, vacuum, touch };
}

test('Hop clears deck masts, signal house, fences and the lookout from the ladder and in reverse', t => {
  const deck = standing().map(b => ({ ...b, s0: b.s0 + DECK_ANGLE * R, s1: b.s1 + DECK_ANGLE * R }));
  const terminal = STRUCTURE.map(b => ({ s0: b.s - b.l / 2, s1: b.s + b.l / 2, c0: b.c - b.w / 2, c1: b.c + b.w / 2, h1: b.h1 }));
  const boxes = [...deck, ...terminal];
  for (const [from, to] of [[ladder, yard], [yard, ship], [ladder, gate], [gate, yard], [yard, gate], [gate, ship], [park, bank], [bank, park]]) {
    const { poses, ...result } = flight(from, to, true);
    assert.ok(result.maxH > 35 && result.elapsed < 25 && result.maxDemand < 20);
    for (const [s, c, h] of poses) {
      if (h > 26 || s < 0) continue;
      for (const b of boxes) {
        if (h > b.h1 + 1 || s < b.s0 - .65 || s > b.s1 + .65 || c < b.c0 - .65 || c > b.c1 + .65) continue;
        assert.fail('Blocked at ' + [s, c, h] + ' by ' + JSON.stringify(b));
      }
    }
    if (from === ladder && to === yard) t.diagnostic(JSON.stringify(result));
  }
});

test('Scenic flies through vacuum in both directions with continuous roll and controlled contact', t => {
  for (const [from, to] of [[yard, park], [park, yard]]) {
    const { poses, ...result } = flight(from, to, true);
    assert.ok(result.maxH > 4099 && result.maxH < 4101);
    assert.ok(result.maxTurn < 2.16 && result.maxSpeed > 187 && result.maxSpeed < 188);
    assert.ok(result.vacuum > 68 && result.vacuum < 69 && result.maxDemand < 20);
    for (const [s, c, h] of poses) {
      assert.ok(c > RING.spoke / 2 + 2 && R - h > RING.radiators.r1 + 2);
      if (h < 295 || h > 345) continue;
      const between = R * 2 * Math.PI / RING.spokes;
      assert.ok(Math.abs(s - between * Math.round(s / between)) > RING.yoke.half + 10);
    }
    t.diagnostic(JSON.stringify(result));
  }
});

test('Economy reaches both patches with a finite burn and enough fuel to fly home', t => {
  for (const [from, to] of [[yard, park], [park, yard]]) {
    const { poses, ...result } = flight(from, { ...to, mode: 'economy' });
    t.diagnostic(JSON.stringify(result));
    assert.ok(result.elapsed < 121 && result.maxDemand < 20 && result.maxTurn < 7);
    assert.ok(result.vacuum > 90 && result.fuel < 8.5);
    for (const [s, c, h] of poses) {
      assert.ok(c > RING.spoke / 2 + 2);
      const between = R * 2 * Math.PI / RING.spokes;
      if (Math.abs(s - between * Math.round(s / between)) < RING.yoke.half + 10) assert.ok(h > 390);
    }
  }
});

test('Director checks real supplies and support, isolates the snapshot and never reports timed success', () => {
  const director = new EvaRoute16(), o = launch(yard);
  for (const state of [{ fuel: 7 }, { air: 80 }, { charge: .003 }, { line: 18 }, { failed: true }, { maxAccel: 11 }, { supported: false, grounded: false }]) {
    assert.equal(director.start({ ...o, ...state }, park, 37), false);
    assert.ok(director.reason && !director.active);
  }
  const saved = structuredClone(o);
  assert.ok(director.start(o, park, 37));
  assert.equal(director.start(launch(ladder), park, 37), false);
  assert.ok(director.start(o, park, 37));
  const a = director.guide(o, 37), b = director.guide(o, 48);
  assert.deepEqual(a, b);
  assert.deepEqual(o, saved);
  const airborne = { ...o, grounded: false, supported: false };
  assert.equal(director.guide(airborne, 148).done, false);
  assert.equal(director.guide(airborne, 159).failed, true);
  assert.equal(director.active, false);
});
