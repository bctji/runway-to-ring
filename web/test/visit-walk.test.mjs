import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Core, DT } from '../src/core.js';
import { WalkCore, PLACE, USE } from '../src/walk-core.js';
import { LandTeller, tileOf, withDeck } from '../src/walk-land.js';
import { GATEWAY, PLATFORM, GATES, VIEW, HALL, STRUCTURE, CAR, FOUND, OVERLOOK, PAD, LIFT, ENTRY, world } from '../src/visit-plan.js';
import { visit, withVisit, ladder, carAt } from '../src/visit-walk.js';
import { standing } from '../src/ring-deck-plan.js';
const corePath = resolve(process.env.ORBIT_CORE || fileURLToPath(new URL('../../build-web-core/orbit_core.js', import.meta.url)));
const skip = !existsSync(corePath) && 'Flight module unavailable';

test('the terminal avoids parked craft, blast fences, masts, the signal house and vehicle lanes', () => {
  const x = GATEWAY.s - PAD, z = GATEWAY.c;
  for (const b of standing()) {
    assert.ok(b.s1 < x - GATEWAY.l / 2 || b.s0 > x + GATEWAY.l / 2 || b.c1 < z - GATEWAY.w / 2 || b.c0 > z + GATEWAY.w / 2, JSON.stringify(b));
  }
  assert.ok(z + GATEWAY.w / 2 < 75 && z - GATEWAY.w / 2 > 48);
  for (const b of STRUCTURE) {
    assert.ok(Math.abs(b.s - GATEWAY.s) + b.l / 2 <= GATEWAY.l / 2 && Math.abs(b.c - GATEWAY.c) + b.w / 2 <= GATEWAY.w / 2 && b.h1 <= GATEWAY.h, b.kind);
  }
  for (const b of [PLATFORM, ...GATES]) for (const d of [-1, 1]) for (const e of [-1, 1]) {
    assert.deepEqual(tileOf(b.s + d * (b.l / 2 + 0.41), b.c + e * (b.w / 2 + 0.41)), tileOf(LIFT.s, LIFT.c));
  }
});

test('the moving floor stays inside native step limits and cannot open two doors', () => {
  for (const up of [true, false]) {
    let prior = carAt(0, up).height;
    for (let n = 1; n <= 660; n++) {
      const p = carAt(n * DT, up);
      assert.ok(Math.abs(p.height - prior) <= 3 * DT);
      assert.ok(!p.ground || !p.gallery);
      if (p.height > HALL.floor + 1e-5 && p.height < VIEW.floor - 1e-5) assert.deepEqual([p.ground, p.gallery], [0, 0]);
      prior = p.height;
    }
  }
});

for (const approach of [false, true]) test((approach ? 'After autoland' : 'Direct deck start') + ' · a real walk from the ladder through the lift to the ship window and back aboard', { skip }, async (t) => {
  const c = new Core(await createRequire(import.meta.url)(corePath)());
  c.reset();
  c.m._oc_world(1);
  assert.equal(c.m._oc_scene(approach ? 6 : 8),1);
  c.read();
  if (approach) {
    c.step(3600);
    assert.equal(c.s.crashed, 0);
  }
  const wc = new WalkCore(c.m);
  assert.equal(wc.refusal(PLACE.craft),0);
  wc.reset(PLACE.craft);
  visit.reset();
  const land = new LandTeller(wc, withVisit(withDeck({ groundAt: () => 0, wetAt: () => -80, solids: () => [] })));
  const o = wc.o;
  land.round(o.s, o.c, Infinity);
  wc.step(0);
  const start = c.s.t, foot = ladder(o);
  const step = (controls = {}, n = 5) => {
    const cmd = { fwd: 0, right: 0, heading: 0, pitch: 0, run: false, jump: false, use: false, ...controls };
    land.round(o.s, o.c);
    visit.controls(wc, land, cmd);
    wc.controls(cmd);
    visit.step(wc, land, n);
    c.step(n);
    assert.ok(Math.abs(c.s.t - start - o.t) < 1e-6);
  };
  const at = () => [o.s, o.c, o.h].map((x) => x.toFixed(2)).join('/');
  const walk = (p, fast = false) => {
    const dist = () => Math.hypot(o.s - p.s, o.c - p.c);
    for (let n = 0; n < 700 && dist() > 0.27; n++) step({ fwd: 1, heading: Math.atan2(p.c - o.c, p.s - o.s), run: fast && dist() > 4.5 });
    step({}, 40);
    assert.ok(dist() < 0.45, at() + ' stopped short of ' + JSON.stringify(p));
  };
  t.diagnostic('Ladder ' + at() + ' heading ' + o.heading);
  assert.match(visit.status(o,false).line, /GATEWAY/);
  walk(ENTRY, true);
  // Approach the opaque part of the facade. Running must not carry the
  // walker through a closed ground-floor window.
  walk(world(-6,-10.0));
  step({ heading:Math.PI/2, fwd:1, run:true },120);
  assert.ok(o.c < GATEWAY.c + HALL.front, 'walked through a window');
  walk(ENTRY);
  walk(LIFT);
  assert.match(visit.status(o,true).hint, /USE/);
  t.diagnostic('Inside lift ' + at());
  const ride = (to) => {
    const where = [o.s, o.c];
    step({ use: true });
    assert.ok(visit.trip?.aboard);
    for (let i = 0; i < 130; i++) {
      step({ fwd: 1, jump: true, use: true });
      assert.ok(Math.abs(o.h - FOUND.height) < 1e-6, 'left platform at ' + at());
      assert.ok(Math.hypot(o.s - where[0], o.c - where[1]) < 0.04, 'drift on lift ' + at());
      if (!visit.trip) break;
    }
    step();
    assert.ok(Math.abs(o.h - to) < 1e-6, at());
  };
  ride(VIEW.floor);
  const out = world(CAR.x, -4.5);
  walk(out);
  walk(OVERLOOK);
  assert.ok(o.h > 17.99 && o.craft && o.ground && o.breath > 0.99);
  assert.match(visit.status(o,false).hint,/Ship/);
  t.diagnostic('Overlook ' + at());
  step({ fwd: 1, heading: -Math.PI / 2, run: true }, 140);
  assert.ok(o.c > GATEWAY.c + VIEW.front && o.h >= VIEW.floor - 0.01, 'rail');
  walk(out);
  walk(LIFT);
  ride(HALL.floor);
  walk(ENTRY);
  walk(foot, true);
  assert.equal(o.use, USE.board);
  step({ use: true });
  assert.ok(o.aboard);
  assert.equal(land.left, 0);
  t.diagnostic('Aboard in ' + o.t.toFixed(1) + ' simulated seconds');
  visit.reset();
});
