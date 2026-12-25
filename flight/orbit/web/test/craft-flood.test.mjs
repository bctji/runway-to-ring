// The craft's floods turned to the Ring's floor (craft-flood.js): on only with the wheels down, in the dark and under the top of the air; as bright on the floor
// under 100 m as at 100, and falling as the square of the height over it; the sheet the deck's plating draws them on covers their pool from any height; and
// the Ring's land draws the same pool, by the same numbers. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FLOOD, floodAt, floodLight, floodSheet } from '../src/craft-flood.js';

const source = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

test('the floods: out by day, with the wheels up and over the air; as bright on the floor under 100 m as at 100, a quarter of that from the fix', () => {
  assert.equal(floodLight(50, 0), null, 'by day');
  assert.equal(floodLight(50, 1, false), null, 'the wheels up');
  assert.equal(floodLight(FLOOD.from + 1, 1), null, 'over the air');
  assert.deepEqual(floodLight(150, 1), FLOOD.light);
  assert.deepEqual(floodLight(150, 0.5), FLOOD.light.map((x) => x / 2), 'at dusk, half');
  const onFloor = (h) => floodLight(h, 1)[0] * floodAt(h), at100 = onFloor(100);
  for (const h of [80, 40, 20, 8]) assert.ok(Math.abs(onFloor(h) / at100 - 1) < 1e-9, `${h} m up: ${onFloor(h) / at100} of what it is at 100`);
  assert.ok(Math.abs(onFloor(200) / at100 - 0.25) < 1e-9 && Math.abs(onFloor(300 - 1e-9) / at100 - 1 / 9) < 1e-6, `${onFloor(200) / at100} from the fix`);
  assert.ok(onFloor(2) > at100 && floodLight(2, 1)[0] === FLOOD.light[0] * FLOOD.least, 'on its wheels the lamps are never quite out');
  // ahead of straight down, and less than level: the pool's middle is before the nose, and on the floor
  assert.ok(FLOOD.ahead > 0.6 && FLOOD.ahead < 1.2 && Math.cos(FLOOD.ahead) < FLOOD.edge, `${FLOOD.ahead} rad ahead, its edge at ${FLOOD.edge}: straight down is outside it`);
});

test('the plating\'s sheet covers the floods\' pool from 300 m down to the wheels, and is the one fx-light.js lays', () => {
  const beam = [Math.sin(FLOOD.ahead), -Math.cos(FLOOD.ahead), 0];
  for (const h of [299, 200, 90, 30, 3]) {
    const { to, w } = floodSheet([7, h, 0], beam, FLOOD.wide), mid = 7 + h * Math.tan(FLOOD.ahead), half = (h * Math.tan(Math.acos(FLOOD.edge))) / Math.cos(FLOOD.ahead);
    assert.ok(Math.abs(to[0] - mid) < 1e-9 && to[1] === 0, `${h} m up: its middle ${to[0]} m ahead, and ${mid}`);
    // the hot middle, which is all there is to see of it (the cube of the way from the edge in): half way out to the edge either side, and across
    assert.ok(w > 0.5 * half / Math.cos(FLOOD.ahead) && w > half, `${h} m up: the sheet ${w} m either way; the pool ${half} m to a side`);
  }
  assert.match(source('fx-light.js'), /floodSheet\(l\.p, l\.beam, l\.flood\)/);
  assert.match(source('fx-light.js'), /l\.p\[1\] < \(l\.flood \? 320 : 90\)/, 'a flood is taken from high up, and no other lamp');
});

test('the Ring\'s land draws the same pool: the floods\' own angle, edge, place and strength in its shader, from the one place they are written', () => {
  const land = source('ring-ground.js');
  for (const n of ['Math.cos(FLOOD.ahead)', 'Math.sin(FLOOD.ahead)', 'FLOOD.edge.toFixed', 'FLOOD.at[0]', 'FLOOD.land']) assert.ok(land.includes(n), `${n} is not in it`);
  assert.match(land, /uniform vec3 uFlood;/);
  assert.match(source('fx.js'), /floodLight\(/);
  assert.equal([source('fx.js'), land, source('ring-open.js'), source('ring-view.js')].filter((t) => /55 \* Math\.PI|0\.88\b|690000/.test(t)).length, 0, 'a second copy of the floods\' numbers');
});
