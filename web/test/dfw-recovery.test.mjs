// Edition 03. The same player controls, flight core and 20 ms contact path as the page. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { why } from './three-here.mjs';
import { built, vessel } from './city-guard-flight.mjs';
import { AUTO, DT, SAS, START } from '../src/core.js';
import { HANDS } from '../src/hands-hud.js';
import { SCENE, handsFor } from '../src/scenes-cards.js';
import { CityGuard } from '../src/city-guard.js';
import { noiseBlocks } from '../src/earth-noise.js';

const skip = why || !existsSync(built);
const dfw = why ? null : await import('../src/dfw-guard.js');
const terrain = why ? null : await import('../src/earth-standing.js');
let field, c, city;
async function setup() {
  if (c) return;
  field = new terrain.Standing({}, [START.lat, START.lon]);
  field.set(noiseBlocks(64), 1, 2600);
  c = await vessel();
  city = new CityGuard();
  city.dfw = new dfw.DfwGuard(field, { plain: built.endsWith('_plain.js') });
}

// "runway" retains the game's actual Earth, gross mass and heading. oc_begin
// supplies controlled low passes from the threshold with the airport index.
function flight({ angle, height = 0, speed = 0, hands = HANDS.free, guard = 1, time, stick, direct = false }) {
  city.reset();
  c.reset();
  const runway = angle === undefined;
  assert.equal(runway ? c.m._oc_scene(SCENE.runway) : c.m._oc_begin(START.lat, START.lon, angle, height, speed, 17000), 1);
  c.m._oc_guard(guard);
  c.m._oc_hands(hands);
  c.read();
  if (runway) c.auto(AUTO.off);
  assert.equal(c.tv.hands, hands);
  assert.equal(c.s.auto, AUTO.off);
  const s = c.s, initial = handsFor(s, c.deck, SAS), changes = [];
  let active = false, stopped = null, minEast = Infinity, applied;
  const east = dfw.airportSites().find(b => b.id === 'dfw-tower-East');
  const controls = c.controls;
  c.controls = h => { applied = h; controls.call(c, h); };
  try {
    for (let i = 0; i < time / DT && !city.hit && !s.crashed; i++) {
      const h = Object.freeze({ ...initial, brake: 0, ...stick?.(i) });
      c.controls(h);
      if (direct) c.step(1);
      else city.step(c, h, 1);
      if (city.active !== active) {
        changes.push([i, city.active ? city.dfw.risk.id : 'returned']);
        active = city.active;
      }
      if (!active && !city.hit) assert.equal(applied, h, 'all axes pass back to the pilot');
      if (active && city.dfw.braking) {
        assert.equal(applied.throttle, 0);
        assert.equal(applied.brake, 1);
        if (Math.abs(h.yaw) > 0.1) assert.equal(applied.yaw, h.yaw);
        if (!stopped && s.tas < 0.4) stopped = s.t;
      }
      minEast = Math.min(minEast, Math.hypot(east.s - s.siteE, east.c - s.siteN));
    }
  } finally {
    c.controls = controls;
  }
  assert.equal(c.guard.on, guard);
  assert.equal(s.crashed, 0);
  if (city.hit) {
    const t = s.t;
    city.step(c, initial, 5);
    assert.equal(s.t, t, 'flight remains latched at impact');
  } else assert.ok(Math.abs(s.t - time) < DT);
  return { hit: city.hit?.id, at: s.t, changes, stopped, minEast, hash: c.hash(), alt: s.alt, speed: s.tas };
}

const aim = i => ({ yaw: i < 77 ? -1 : 0, throttle: i < 2750 ? 1 : 0 });

test('17C manual Q then held full throttle stops once, remains stopped and hands back on release', { skip }, async t => {
  await setup();
  const off = flight({ guard: 0, time: 60, stick: aim });
  const on = flight({ time: 60, stick: aim });
  t.diagnostic(JSON.stringify({ off, on }));
  assert.equal(off.hit, 'dfw-tower-East');
  assert.deepEqual(off.changes, []);
  assert.ok(off.speed > 200);
  assert.equal(on.hit, undefined);
  assert.equal(on.changes.length, 2);
  assert.ok(on.changes[0][0] >= 470 && on.changes[0][0] < 500);
  assert.equal(on.changes[0][1], off.hit);
  assert.deepEqual(on.changes[1], [2750, 'returned']);
  assert.ok(on.stopped > 35 && on.stopped < 42 && on.speed < 0.2);
  assert.ok(on.minEast > 40 && on.minEast < 120);
});

test('turn away under braking, return all axes, then brake independently for the airport tree belt', { skip }, async t => {
  await setup();
  const r = flight({ time: 90, stick: i => ({
    yaw: i < 77 ? -1 : i >= 600 && i < 635 ? 1 : 0, throttle: i < 4250 ? 1 : 0,
  }) });
  t.diagnostic(JSON.stringify(r));
  assert.equal(r.hit, undefined);
  const [first, back, second, release] = r.changes;
  assert.equal(first[1], 'dfw-tower-East');
  assert.ok(back[0] >= 600 && back[0] <= 625 && back[1] === 'returned');
  assert.ok(second[0] > back[0] + 150);
  assert.match(second[1], /^dfw-tree-/);
  assert.deepEqual(release, [4250, 'returned']);
  assert.ok(r.stopped > 45 && r.stopped < 80 && r.minEast > 90);
});

test('17C manual takeoff is identical to feeding the same keys straight to the core', { skip }, async () => {
  await setup();
  const stick = i => ({ throttle: 1, pitch: i >= 500 && i < 590 ? 1 : 0, gear: i < 650 });
  const direct = flight({ direct: true, stick, time: 24 });
  const on = flight({ stick, time: 24 });
  assert.ok(on.alt > 120);
  assert.deepEqual(on.changes, []);
  assert.equal(on.hash, direct.hash);
});

test('opposing inputs keep the brakes available, a sustained pull with room can rotate and climb clear', { skip }, async t => {
  await setup();
  const east = dfw.airportSites().find(b => b.id === 'dfw-tower-East');
  const angle = Math.atan2(east.s, east.c) * 180 / Math.PI;
  const confused = flight({ angle, time: 55, stick: i => ({
    throttle: 1, yaw: i < 450 ? 0 : i % 2 ? 1 : -1, roll: i < 450 ? 0 : i % 2 ? -1 : 1,
    pitch: i < 450 ? 0 : i % 3 ? -1 : 1,
  }) });
  assert.equal(confused.hit, undefined);
  assert.ok(confused.minEast > 35 && confused.speed < 0.4 && confused.changes.length < 12);
  const exit = flight({ time: 24, stick: i => ({
    ...aim(i), pitch: i >= 600 && i < 700 ? 1 : 0, gear: i < 750,
  }) });
  t.diagnostic(JSON.stringify({ confused, exit }));
  assert.equal(exit.hit, undefined);
  assert.ok(exit.alt > 90 && exit.minEast < 5 && !city.active);
  assert.ok(exit.changes[1][0] >= 600 && exit.changes[1][0] < 615);
});

test('both keyboard laws clear a slow low tower pass and leave a clean pass over the cab alone', { skip }, async t => {
  await setup();
  const tower = dfw.airportSites().find(b => b.id === 'dfw-tower-East');
  const angle = Math.atan2(tower.s, tower.c) * 180 / Math.PI;
  for (const hands of [HANDS.free, HANDS.calm]) {
    const low = { angle, height: 25, speed: 110, hands, time: 30 };
    const off = flight({ ...low, guard: 0 }), on = flight(low);
    t.diagnostic(JSON.stringify({ hands, off, on }));
    assert.equal(off.hit, tower.id);
    assert.equal(on.hit, undefined);
    assert.equal(on.changes[0][1], tower.id);
    assert.ok(on.changes[0][0] >= 730 && on.changes[0][0] <= 750);
    assert.ok(on.changes.at(-1)[0] < 980 && on.minEast < 5 && on.alt > 100);
    const above = flight({ angle, height: 68, speed: 145, hands, time: 21 });
    assert.ok(above.minEast < 2 && above.alt > tower.h + 8);
    assert.deepEqual(above.changes, []);
  }
});

test('a shallow dip hits a low house or tree with steering off and clears with it on, without a camera', { skip }, async t => {
  await setup();
  for (const [angle, taps, kind] of [[1, 8, 'house'], [2, 6, 'tree']]) {
    const pass = { angle, height: 32, speed: 145, hands: HANDS.calm, time: 35,
      stick: i => ({ pitch: i >= 1037 && i < 1037 + taps ? -1 : 0 }) };
    const off = flight({ ...pass, guard: 0 }), on = flight(pass);
    t.diagnostic(JSON.stringify({ off, on }));
    assert.ok(off.hit?.startsWith('dfw-0-5-' + kind + '-'));
    assert.ok(off.at > 27 && off.at < 29 && off.alt > 5 && off.alt < 14);
    assert.deepEqual(off.changes, []);
    assert.equal(on.hit, undefined);
    assert.ok(on.changes[0][1].startsWith('dfw-0-5-' + kind + '-'));
    assert.ok(on.changes.at(-1)[0] < 1270 && on.alt > 100);
    const level = flight({ ...pass, stick: undefined });
    assert.deepEqual(level.changes, []);
    assert.equal(level.hit, undefined);
  }
});
