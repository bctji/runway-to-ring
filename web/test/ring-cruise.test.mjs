// Ring cruise through the same flight module used by the page. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUTO, Core, DT, RING, SAS } from '../src/core.js';
import { SCENE } from '../src/scenes-cards.js';
import { DECK_OUT } from '../src/deck-hud.js';
import { GUARD_OUT } from '../src/guard-hud.js';
import { TV_OUT } from '../src/tv-hud.js';
import { RING_AIR_OUT, WIND_SEED } from '../src/ring-air.js';
import { RingCruise } from '../src/ring-cruise.js';

const built = process.env.ORBIT_CORE ? resolve(process.env.ORBIT_CORE) : fileURLToPath(new URL('../../build-web-core/orbit_core.js', import.meta.url));
const duration = Number(process.env.ORBIT_CRUISE_SECONDS) || 530;
test('cruise clears the open Ring for at least two laps in every wind and holds speed with no ongoing drive burn', { skip: !existsSync(built) }, async (t) => {
  const c = new Core(await createRequire(import.meta.url)(built)());
  const d = c.addBlock('deck', '_oc_deck_out', '_oc_deck_out_len', DECK_OUT);
  const a = c.addBlock('ringAir', '_oc_ring_air_out', '_oc_ring_air_out_len', RING_AIR_OUT);
  const g = c.addBlock('guard', '_oc_guard_out', '_oc_guard_out_len', GUARD_OUT);
  const v = c.addBlock('tv', '_oc_tv_out', '_oc_tv_out_len', TV_OUT);
  c.reset();
  // The page sets the preferences before cruise. Check that the pilot never changes them or asks
  // for a different autopilot, a reset or fresh fuel, even when the breeze arrives a few frames late.
  for (const [wind, hands, tv, delay] of [[0, 2, 0, 0], [1, 1, 0, 0], [2, 2, 1, 5], [3, 1, 1, 0]]) {
    assert.equal(c.m._oc_scene(SCENE.floor), 1);
    c.m._oc_guard(1);
    c.m._oc_hands(hands);
    c.m._oc_tv(tv);
    if (!delay) c.m._oc_ring_wind(WIND_SEED, wind);
    const s = c.read(), flight = new RingCruise(), fuel = s.prop, start = s.t;
    const seconds = wind === 1 ? Math.max(530, duration) : 530;
    const ticks = Math.round(seconds / DT);
    let max = 0, min = 1e6, low = 1e6, high = 0, cross = 0, bank = 0, vertical = 0;
    let after, error = 0, lapTime, last = 0;
    for (let i = 0; i < ticks; i++) {
      if (delay && i === delay) { c.m._oc_ring_wind(WIND_SEED, wind); c.read(); }
      assert.equal(flight.step(c), s);
      assert.equal(s.auto, AUTO.off);
      assert.equal(s.sas, SAS.hold);
      assert.equal(g.on, 1);
      assert.equal(g.flying, 0);
      assert.equal(s.crashed, 0);
      assert.equal(d.onDeck, 0);
      assert.equal(a.open, 1);
      assert.equal(a.inside, 1);
      assert.equal(v.hands, hands);
      assert.equal(v.on, tv);
      assert.equal(v.flying, 0);
      assert.ok(flight.distance > last && flight.distance - last < 3);
      last = flight.distance;
      if (flight.laps >= 1) lapTime ??= flight.seconds;
      if (flight.seconds >= 2) { after ??= s.prop; assert.equal(s.prop, after); assert.equal(s.throttle, 0); }
      if (flight.seconds > 70) error = Math.max(error, Math.abs(55 - d.height));
      max = Math.max(max, d.height);
      min = Math.min(min, d.height);
      cross = Math.max(cross, Math.abs(d.c));
      bank = Math.max(bank, Math.abs(a.bank));
      vertical = Math.max(vertical, Math.abs(d.vertical));
      low = Math.min(low, -d.along);
      high = Math.max(high, -d.along);
    }
    t.diagnostic(JSON.stringify({ wind, hands, tv, time: s.t - start, turns: flight.turns, lapTime, min, max, error, low, high, cross, bank, vertical, fuel: fuel - s.prop, saves: g.saves, crashed: s.crashed }));
    assert.equal(g.saves, 0);
    assert.equal(a.wind, wind);
    assert.ok(Math.abs(flight.seconds - (s.t - start)) < 1e-6);
    assert.ok(flight.laps >= 2);
    assert.ok(lapTime > 258 && lapTime < 261);
    assert.ok(min > 40 && max < 62 && error < (wind <= 1 ? 2 : 5));
    assert.ok(low > 119 && high < 121);
    assert.ok(cross < 1.5 && bank < 0.25 && vertical < 1.5);
    assert.ok(RING.floor - RING.yoke.r1 - max > 230, 'centre of mass clears the underside of every yoke');
    assert.ok(fuel - s.prop < 0.35);
  }
});
