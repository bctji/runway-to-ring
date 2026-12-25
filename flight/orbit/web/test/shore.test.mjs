// The island on the page (src/shore*.js) is the core's (core/shore.cpp): the same place and numbers, and the same share of the sea's waves left about
// it, so that the water drawn at its beach is the water that is solid there. The first tests need the core as WebAssembly. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CALM, SHORE, SHORE_OUT, calmAt, inFrom } from '../src/shore-level.js';
import { GULF, TO_SHORE, heightAt, shareAt } from '../src/sea-level.js';

const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const noCore = !existsSync(built) && `no module at ${built}: build it first`;
const header = readFileSync(join(here, '..', '..', 'core', 'orbit_shore.h'), 'utf8');
const define = (n) => Number(header.match(new RegExp(`#define ${n}\\s+\\(?(-?[\\d.]+)`))[1]);
const dice = (n) => { let a = n >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

test('where it is and its readouts are orbit_shore.h\'s', () => {
  assert.equal(SHORE.at, GULF.shoreM);
  assert.deepEqual({ ...SHORE, at: 0 }, { at: 0, half: define('OC_SHORE_HALF_M'), bow: define('OC_SHORE_BOW_M'), grid: define('OC_SHORE_GRID_M'), most: define('OC_SHORE_MOST_M'), from: define('OC_SHORE_FROM_M'), to: define('OC_SHORE_TO_M'),
    wide: define('OC_SHORE_WIDE_M'), lightIn: define('OC_SHORE_LIGHT_IN_M'), lightAside: define('OC_SHORE_LIGHT_ASIDE_M'), harbourIn: define('OC_SHORE_HARBOUR_IN_M'), harbourAside: define('OC_SHORE_HARBOUR_ASIDE_M'),
    harbourLong: define('OC_SHORE_HARBOUR_LONG_M'), harbourWide: define('OC_SHORE_HARBOUR_WIDE_M') });
  assert.deepEqual(CALM, { in: define('OC_SHORE_CALM_IN_M'), out: define('OC_SHORE_CALM_OUT_M'), far: define('OC_SHORE_CALM_FAR_M'), near: define('OC_SHORE_CALM_NEAR_M'), bar: define('OC_SHORE_CALM_BAR'), edge: define('OC_SHORE_CALM_EDGE'),
    up: define('OC_SHORE_CALM_UP_M'), lee: define('OC_SHORE_CALM_LEE_M'), back: define('OC_SHORE_CALM_BACK_M') });
  const names = [...header.slice(header.indexOf('OC_SHORE_NEAR = 0'), header.indexOf('OC_SHORE_COUNT')).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/\bOC_SHORE_([A-Z_]+)\b/g)].map((m) => m[1].toLowerCase());
  assert.deepEqual(SHORE_OUT, names);
});

test('what it takes of the waves is what the core takes, and the water at its beach the water that is solid there', { skip: noCore }, async () => {
  const m = await require(built)(), r = dice(9);
  m._oc_reset(32.91569901, -97.02600098, 180.3);
  const at = m._oc_sea_waves_out() / 8, waves = Float64Array.from(m.HEAPF64.subarray(at, at + m._oc_sea_waves_out_len()));
  let calm = 0, water = 0, partly = 0, shallow = 0;
  for (let i = 0; i < 30000; i++) {
    const along = SHORE.at + (r() - 0.4) * 20000, aside = (r() - 0.5) * 16000, t = r() * 80000, x = along * TO_SHORE[0] + aside * TO_SHORE[1], y = along * TO_SHORE[1] - aside * TO_SHORE[0];
    const c = calmAt(along, aside);
    calm = Math.max(calm, Math.abs(c - m._oc_shore_calm(along, aside)));
    water = Math.max(water, Math.abs(heightAt(waves, x, y, t) - m._oc_sea_level_at(x, y, t)));
    if (c > 0 && c < 1) partly++;
    if (m._oc_shore_by(along, aside) > -3 && Math.abs(inFrom(along, aside)) < 400) shallow++;
    assert.ok(Math.abs(m._oc_shore_at(x, y) - m._oc_shore_by(along, aside)) < 1e-9);
    assert.ok(Math.abs(shareAt(x, y) - c) < 1e-12);   // nothing else has taken anything of them so near the platform
  }
  assert.ok(calm < 1e-12 && water < 1e-6, `they part by ${calm} of the waves, ${water} m of water`);
  assert.ok(partly > 5000 && shallow > 200, `${partly} places where the waves are dying, ${shallow} in the shallows and on the beach: the test asks little`);
});
