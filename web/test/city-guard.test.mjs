// Ring-space analytic casts, flight tick discipline and optional C++ world delegation. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CityGuard } from '../src/city-guard.js';
import { DT, RING, SAS } from '../src/core.js';

const B = { id: 'tower', zone: 'exchange', l: 20, w: 10, h: 20, s: 0, c: 0 };
const mid = RING.floor * Math.PI / 6;
const near = (a, b, tol = 1e-7) => assert.ok(Math.abs(a - b) < tol, `${a} vs ${b}`);
const pilot = Object.freeze({ pitch: 0, roll: 0, yaw: 0.25, throttle: 0.52, tx: 0.16, ty: -0.5, tz: 0.2, gear: true, brake: 0 });
function mock() {
  return {
    s: { t: 1, auto: 0, crashed: 0, sas: SAS.hold, airLaw: 1, ringRange: 4990, ringE: 0, ringN: 0, ringU: 0,
      ringAxE: 0, ringAxN: 1, ringAxU: 0, ringRefE: 1, ringRefN: 0, ringRefU: 0, vrelE: 1, vrelN: 1, vrelU: 1 },
    deck: { c: 0, sectorS: -mid, height: 10, along: 0, across: 10, vertical: 0, onDeck: 0, apparentG: 1 },
    guard: { on: 1, flying: 0 }, ringAir: { open: 1, inside: 1, airspeed: 65, pitch: 0, bank: 0 }, tv: { flying: 1 },
    calls: [], controls(h) { this.asked = h; },
    step(n) { this.calls.push(n); this.s.t += n * DT; this.deck.c += this.deck.across * DT * n; return this.s; },
  };
}

test('a swept hull cannot skip a narrow building in either direction, including the Ring seam', () => {
  const city = new CityGuard([{ ...B, id: 'far', s: 250 }, B]);
  const p = [-120, 0, 4990], q = [400, 0, 4990];
  const hit = city.sweep(p, q);
  assert.equal(hit.id, 'tower');
  near(hit.fraction, (120 - 10 - 22) / 520);
  assert.equal(city.sweep(q, p).id, 'far');
  near(city.nearest([0, 30, 4990]).metres, 3);
  near(city.nearest([0, 0, 4950]).metres, 8);
  near(city.nearest([0, 0, 4990]).metres, -22);
  assert.equal(city.nearest([0, 300, 4990], 100), null);
  assert.equal(city.sweep([0, 0, 4990], [0, 0, 4990]).fraction, 0);
  assert.equal(city.sweep([0, 0, 4950], [0, 0, 4950]), null);
  const rotated = new CityGuard([{ ...B, s: RING.floor * Math.PI / 2 }]);
  near(rotated.sweep([4990, 0, 120], [4990, 0, -400]).fraction, hit.fraction);
});

test('the analytic sphere cast rounds corners and distinguishes a graze from a miss', () => {
  const city = new CityGuard([B]);
  const hit = (y) => city.sweep([-40, y, 4990], [40, y, 4990], 2);
  near(hit(0).fraction, 28 / 80);
  near(hit(6).fraction, (30 - Math.sqrt(3)) / 80);
  near(hit(7).fraction, 30 / 80);
  assert.equal(hit(7.001), null);
  assert.equal(city.sweep([-40, 6.8, 4978.2], [40, 6.8, 4978.2], 2), null);
  near(city.sweep([-40, 5, 4980], [40, 5, 4980], 0).fraction, 30 / 80);
});

test('outside camera retracts along its line only when blocked, respecting the moving reference basis', () => {
  const city = new CityGuard([B]), c = mock();
  const origin = [-40, 0, 4990], pose = { eye: [40, 0, 4990], up: [0, 0, -1], target: origin };
  const clear = city.camera(c, pose, origin);
  near(clear.eye[0], -12.5);
  assert.equal(clear.target, origin);
  assert.equal(clear.up, pose.up);
  assert.equal(city.cast(c, origin, clear.eye), null);
  const away = { ...pose, eye: [-70, 0, 4990] };
  assert.equal(city.camera(c, away, origin), away);
  Object.assign(c.s, { ringRefE: 0, ringRefU: 1, ringE: 9000, ringN: 2000, ringU: -500 });
  const p = [4010, 2000, -540], q = [4010, 2000, -460];
  near(city.cast(c, p, q).fraction, 0.35);
  c.ringAir.open = 0;
  assert.equal(city.cast(c, p, q), null);
});

test('the supplemental layer defers to pilot preference, crew and v6, but physical contact always stops', () => {
  const city = new CityGuard([B]), c = mock();
  c.deck.c = -40; c.deck.across = 100;
  c.guard.on = 0;
  city.step(c, pilot, 10);
  assert.equal(city.hit.id, 'tower');
  assert.equal(city.hit.kind, 'imminent');
  assert.ok(c.deck.c < -27);
  assert.equal(city.takes, 0);
  assert.equal(c.asked, pilot);
  const freeze = c.s.t;
  city.step(c, pilot, 10);
  assert.equal(c.s.t, freeze);
  city.reset();
  assert.equal(city.hit, null);
  c.ringAir.open = 0;
  city.step(c, pilot, 17);
  assert.equal(c.calls.at(-1), 17);
  assert.equal(city.hit, null);
});

test('trajectory and steering are delegated for TV, reverse, slow and transverse travel with the actual hands', () => {
  const city = new CityGuard([B]), c = mock();
  const seen = [], asked = { ...pilot, yaw: -0.6 };
  let clears = 0;
  city.world = {
    reset() { clears++; },
    threat(d, air, h, hold, core) {
      assert.equal(core, c); assert.equal(d, c.deck); assert.equal(air, c.ringAir);
      assert.equal(h, pilot); assert.equal(hold, c.s.sas === SAS.deck);
      seen.push([d.along, d.across, core.tv.flying]);
      return { b: B, seconds: 1 };
    },
    steer(d, air, h, hold, core) {
      assert.equal(core, c); assert.deepEqual([h.tx, h.ty, h.tz], [0.16, -0.5, 0.2]);
      return asked;
    },
  };
  for (const [along, across, tv] of [[0, 80, 1], [50, 0, 1], [0.2, -1, 0], [-10, 10, 0]]) {
    c.deck.along = along; c.deck.across = across; c.tv.flying = tv;
    assert.equal(city.controls(c, pilot), asked);
    assert.equal(city.active, true);
  }
  c.s.sas = SAS.deck;
  assert.equal(city.controls(c, pilot), asked);
  assert.equal(seen.length, 5);
  c.guard.on = 0;
  assert.equal(city.controls(c, pilot), pilot);
  c.guard.on = 1; c.guard.flying = 1;
  assert.equal(city.controls(c, pilot), pilot);
  c.guard.flying = 0; c.s.auto = 7;
  assert.equal(city.controls(c, pilot), pilot);
  assert.equal(seen.length, 5);
  city.reset();
  assert.equal(clears, 1);
  assert.equal(city.active, false);
});

test('a directed hull alone decides C++ contact even with guard off or negative broad clearance', () => {
  const city = new CityGuard([B]), c = mock();
  c.guard.on = 0;
  const sweeps = [], reads = [];
  city.world = {
    sweep(p, q, radius) { sweeps.push([p, q, radius]); return null; },
    nearest(p, range) { assert.equal(range, 250); return { id: 'tree', zone: B.zone, metres: -5 }; },
    contact(core, p, previous) {
      assert.equal(core, c);
      reads.push([p, previous]);
      return reads.length === 5 ? { id: 'tree', zone: B.zone, fraction: 0.75 } : null;
    },
  };
  city.step(c, pilot, 20);
  assert.deepEqual(c.calls, [1, 1, 1, 1]);
  assert.equal(reads[0][1], null);
  for (let i = 1; i < reads.length; i++) assert.equal(reads[i][1], reads[i - 1][0]);
  assert.equal(city.hit.id, 'tree');
  assert.equal(city.hit.fraction, 0.75);
  assert.equal(city.hit.kind, 'sweep');
  assert.equal(city.closest.metres, -5);
  assert.equal(sweeps.length, 0);
  assert.equal(city.cast(c, [0, -80, 4990], [0, 80, 4990]), null);
  assert.equal(sweeps[0][2], 2);
});
