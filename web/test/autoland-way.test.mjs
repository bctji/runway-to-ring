// What the autoland has solved, as the page keeps it to show: a way is read whole and taken up once; a mark along it stands still while
// it is flown, where the craft will be at that second; one given up fades and is gone; and who holds the craft up is told in shares
// that make one, and in words that say the same. Made-up ways (rehearsal.mjs); the core's own are held in autoland-core.test.mjs. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FADE_S, HeldBy, SOLVER_OUT, WAY, Ways, along, beads, held, heldText, on, readWay, slowed } from '../src/autoland-way.js';
import { DEEP_TOP, LAND, deepAir, rehearse } from './rehearsal.mjs';

const near = (a, b, eps, what = '') => assert.ok(Math.abs(a - b) <= eps, `${what} ${a} is not ${b} within ${eps}`);
const flight = (t, more = {}) => rehearse(t, { solver: true, sigmaAt: deepAir, airTop: DEEP_TOP, ...more });
const looked = (ways, t, more) => { const r = flight(t, more); return ways.see({ madeWay: r.autoland.way }, r.autoland, t); };

test('a way is read from the core\'s memory whole, the rows it does not use left out', () => {
  const heap = new Float64Array(64 + 32 * WAY.length).fill(-1), at = 40;
  for (let i = 0; i < 5; i++) heap.set([i * 3, 900 - i * 200, 60 - i * 10, i, 40 - i * 8, 15 - i], at + i * WAY.length);
  const core = { m: { HEAPF64: heap, _oc_autoland_way: () => at * 8, _oc_autoland_way_len: () => 32 * WAY.length } }, rows = readWay(core);
  assert.equal(rows.length, 5);
  assert.deepEqual(rows[2], { t: 6, s: 500, h: 40, c: 2, speed: 24, pitch: 13 });
  assert.deepEqual(readWay({ m: {} }), [], 'a core that solves nothing');
  assert.equal(new Set(SOLVER_OUT).size, SOLVER_OUT.length);
});

test('a new way is taken up once, and the one before it fades away', () => {
  const ways = new Ways();
  let taken = 0, most = 0;
  for (let t = 10; t < 20; t += 0.05) { if (looked(ways, t)) taken++; most = Math.max(most, ways.ghosts(t).length); assert.ok(ways.ghosts(t).every((g) => g.share > 0 && g.share <= 1)); }
  assert.ok(taken >= 29 && taken <= 31, `${taken} ways in ten seconds of three a second`);
  assert.ok(most >= 4 && most <= 6, `${most} before it still to be seen`);
  assert.deepEqual(ways.ghosts(20 + FADE_S + 1), [], 'and none after a while');
  assert.equal(looked(ways, 3), true, 'the clock gone back: another flight');
  assert.equal(ways.kept.length, 1);
  ways.see({ madeWay: [] }, { solveN: 0 }, 4);
  assert.equal(ways.way, null, 'nothing solved, nothing kept');
});

test('a mark along the way stands still while it is flown, where the craft will be at its second, and they crowd as it slows', () => {
  const ways = new Ways();
  looked(ways, 30);
  const at30 = beads(ways.way, 30), at33 = beads(ways.way, 33);   // the same way, three seconds on
  assert.equal(at30.length - at33.length, 1, 'one of them passed');
  at33.forEach((b, i) => { for (const k of ['s', 'h', 'c']) near(b[k], at30[i + 1][k], 1e-9, `mark ${i}`); });
  // by its own way the craft is there at that second: the made-up solver ends near the made-up path, the nearer the later it is asked
  const last = new Ways();
  looked(last, 60);
  for (const b of beads(last.way, 60)) { const r = flight(b.at).autoland; near(b.s, r.toGo, 3, `at ${b.at} s, along`); near(b.h, r.height, 4, 'and up'); }
  const gaps = at30.slice(1).map((b, i) => at30[i].s - b.s).filter((g) => g > 0.5);
  assert.ok(gaps[0] > 100 && gaps.at(-1) < 25, `${gaps[0].toFixed(0)} m apart, then ${gaps.at(-1).toFixed(0)}`);
  const line = along(ways.way, 30, 60);
  assert.equal(line.length, 61);
  near(line[0].s, flight(30).autoland.toGo, 0.5, 'from the craft');
  near(line.at(-1).h, 2.95, 0.1, 'to the touch');
  assert.ok(line.every((p) => Number.isFinite(p.s + p.h + p.c)));
  assert.deepEqual(on(ways.way, 1e9), ways.way.rows.at(-1), 'past its end, its end');
});

test('who holds the craft up: shares that make one, going over from the drive to the wings and back, and words that say so', () => {
  const by = new HeldBy();
  let wings = 0;
  for (let t = 0; t < LAND.touchAt(); t += 0.2) {
    const al = flight(t).autoland, h = held(al), b = slowed(al);
    near(h.air + h.drive + h.rcs, 1, 1e-12, 'one together');
    if (b) near(b.air + b.drive + b.rcs, 1, 1e-12);
    by.see(al);
    wings = Math.max(wings, h.air);
  }
  assert.ok(by.at[0].drive > 0.7 && by.at.at(-1).drive > 0.9 && wings > 0.25, `the drive ${by.at[0].drive.toFixed(2)}, the wings up to ${wings.toFixed(2)}, the drive ${by.at.at(-1).drive.toFixed(2)}`);
  by.at.slice(1).forEach((p, i) => assert.ok(p.s < by.at[i].s, 'by place, on toward the pad'));
  const n = by.at.length;
  by.see({ ...flight(5).autoland });
  assert.ok(n > 200 && by.at.length === 1, 'round again, begun afresh');
  assert.equal(held({ upAir: 0, upDrive: 0.02, upRcs: 0 }), null);
  assert.equal(held({}), null, 'a core that does not say');
  assert.equal(held({ upAir: -2, upDrive: 5, upRcs: 0 }).air, 0, 'what pushes down holds nothing up');
  const say = (air, drive, rcs = 0) => heldText(held({ upAir: air, upDrive: drive, upRcs: rcs }));
  assert.equal(heldText(null), 'nothing: it falls free');
  assert.equal(say(0.1, 9), 'the drive, alone');
  assert.equal(say(4.4, 5), 'the drive and the wings, half each');
  assert.equal(say(6.5, 3.2), 'the wings, and the drive a third');
  assert.match(say(1, 7), /^the drive, and the wings a little$/);
});
