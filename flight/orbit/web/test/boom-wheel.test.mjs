// The sound barrier inside the wheel (boom-wheel.js): two blows as the craft goes through Mach 1 in the Ring's air, the tail's GAP after the nose's and softer;
// the rings its shells run over the floor, each a sphere growing at the speed of sound, and given back by the walls; the half of the boom that goes the other
// way round the wheel met again after once round over the sum of the two speeds; the half that goes the craft's way catching up one that slows; nothing over
// the air, nor going down through Mach 1; and the land draws the rings by the same width, in as many as the page hands it. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GAP, LET_GO } from '../src/boom-math.js';
import { BACK, CAUGHT, MET, RING_LASTS, RING_WIDE, ROUND, WALL, WheelBoom } from '../src/boom-wheel.js';

const A = 340.3, source = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
// A craft along the floor: v(t) m/s against the spin, through Mach 1 at t = 10 s, 30 m up, 120 m from the middle; a look sixty times a second.
function fly(wheel, v, until, { inside = true, crossAt = 10, down = false } = {}) {
  const told = [];
  let travel = 0;
  for (let t = 0; t <= until; t += 1 / 60) {
    const going = -v(t);
    travel += going / 60;
    const crossed = t >= crossAt ? 1 : 0;
    for (const e of wheel.step({ t, crossings: down ? 0 : crossed, crossUp: !down, sound: A, inside, travel, going, src: [4000, 120, 2950], air: 1 })) told.push({ t, ...e });
  }
  return told;
}

test('through Mach 1 in the Ring\'s air: the nose\'s blow and the tail\'s, GAP apart, and a word of it; the Earth\'s timetable', () => {
  const told = fly(new WheelBoom(), () => 345, 12), blows = told.filter((e) => e.kind === 'blow');
  assert.deepEqual(blows.map((b) => [b.which, b.from, b.k]), LET_GO.map((l) => [l.which, 'here', l.k]));
  assert.ok(Math.abs(blows[0].t - 10) < 0.02 && Math.abs(blows[1].t - blows[0].t - GAP) < 0.02, `${blows.map((b) => b.t)}`);
  assert.match(told.find((e) => e.kind === 'said').words, /^Mach 1, inside the wheel: 345 m\/s over the floor$/);
  // not over the air, where there is nothing to boom in; not going down through it; and a flight begun again has none of the last one's
  assert.deepEqual(fly(new WheelBoom(), () => 345, 12, { inside: false }), []);
  assert.deepEqual(fly(new WheelBoom(), () => 345, 12, { down: true }), []);
  const again = new WheelBoom();
  fly(again, () => 345, 12);
  assert.equal(again.rings(11).length > 0, true);
  again.step({ t: 0, crossings: 0, crossUp: false, sound: A, inside: true, travel: 0, going: -120, src: [0, 0, 0], air: 1 });
  assert.deepEqual(again.rings(11), []);
});

test('the rings on the floor: each shell a sphere growing at the speed of sound from where the craft was; and as each wall gives the nose\'s back', () => {
  const wheel = new WheelBoom();
  fly(wheel, () => 345, 10.02);
  const at = (t) => wheel.rings(t);
  assert.deepEqual(at(10.2).map((r) => [Math.round(r.r), r.src[1]]), [[Math.round(A * 0.2), 120]], 'the nose\'s alone, before the tail\'s has gone');
  const two = at(11);
  assert.deepEqual(two.map((r) => Math.round(r.r)), [Math.round(A), Math.round(A * (1 - GAP))]);
  assert.ok(two[0].k > two[1].k && two[0].k < 1, `${two.map((r) => r.k)}`);
  // 350 m to the nearer wall, 590 to the other: the nearer gives it back from 1.03 s on, as from 350 m behind itself, the further from 1.73 s
  const three = at(10 + 370 / A), four = at(10 + 600 / A);
  assert.deepEqual(three.map((r) => r.src[1]).sort((a, b) => a - b), [120, 120, 2 * WALL - 120]);
  assert.deepEqual(four.map((r) => r.src[1]).sort((a, b) => a - b), [-2 * WALL - 120, 120, 120, 2 * WALL - 120]);
  const back = four.find((r) => r.src[1] > 500), nose = four.find((r) => r.src[1] === 120);
  assert.ok(Math.abs(back.k / nose.k - BACK) < 1e-9 && back.r === nose.r, 'a wall gives back so much of it, as far on');
  assert.deepEqual(at(10 + RING_LASTS + 0.01), []);
  // the land draws them: as wide as this says, and as many as the page hands it
  const land = source('ring-ground.js'), page = source('boom-ring.js');
  assert.match(land, /import \{ RING_WIDE \} from '\.\/boom-wheel\.js'/);
  assert.equal(Number(land.match(/const BOOM_RINGS = (\d+);/)[1]), Number(page.match(/export const RINGS = (\d+);/)[1]));
  assert.ok(RING_WIDE > 5 && RING_WIDE < 40);
});

test('round the wheel: the half that goes the other way is met after once round over the sum of the speeds, two blows from ahead, softer', () => {
  const v = 391, told = fly(new WheelBoom(), () => v, 70), met = told.filter((e) => e.kind === 'blow' && e.from === 'ahead'), due = 10 + ROUND / (A + v);
  assert.equal(met.length, 2);
  assert.ok(Math.abs(met[0].t - due) < 0.03 && Math.abs(met[1].t - met[0].t - GAP) < 0.02, `met at ${met.map((b) => b.t)}, and it is due at ${due}`);
  assert.ok(Math.abs(met[0].k - MET) < 1e-9 && met[1].k < met[0].k);
  assert.match(told.find((e) => e.kind === 'said' && /^Your own boom/.test(e.words)).words, /it left you 43 s ago$/);
  assert.equal(told.filter((e) => e.from === 'behind').length, 0, 'faster than sound all the way, nothing catches it up');
  assert.equal(fly(new WheelBoom(), () => v, 200).filter((e) => e.kind === 'blow').length, 4, 'once, and no more');
});

test('a craft that slows under Mach 1 is caught up from behind by the half it had outrun, once; one that hangs on Mach 1 is not', () => {
  // 380 m/s for ten seconds, which is 400 m ahead of its own boom; then 250 m/s, and the boom is on it 4.4 s later
  const told = fly(new WheelBoom(), (t) => (t < 20 ? 380 : 250), 40), caught = told.filter((e) => e.from === 'behind');
  assert.equal(caught.length, 1);
  assert.ok(Math.abs(caught[0].t - (20 + (10 * (380 - A)) / (A - 250))) < 0.05 && caught[0].k === CAUGHT, JSON.stringify(caught));
  assert.match(told.find((e) => /caught you up/.test(e.words || '')).words, /^Slower than sound again/);
  assert.equal(fly(new WheelBoom(), (t) => (t < 10.5 ? 343 : 338), 30).filter((e) => e.from === 'behind').length, 0, 'never 200 m ahead of it');
});
