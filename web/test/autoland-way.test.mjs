// What the page makes of the way the autoland has solved: read from the core's memory whole, kept and let go as it is solved again,
// a mark on it standing still while it is flown; who holds the craft up, in shares and in words; and what was foreseen, held against
// what came. On ways made up here: that the core's own are flown as they are drawn is autoland-core.test.mjs's to say. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AL_PH } from '../src/autoland-hud.js';
import { FADE_S, Foretold, HELD_EVERY_S, HeldBy, WAY, WAY_NODES, Ways, along, held, heldText, on, readWay, slowed, solvedTimes, story } from '../src/autoland-way.js';

const near = (a, b, e, what = '') => assert.ok(Math.abs(a - b) <= e, `${what} ${a} is not within ${e} of ${b}`);
// Slowing evenly to a stand over the pad in T seconds from 60 m/s, down from 90 m: where that is at t, and the way on from there.
const T = 60, place = (t) => ({ s: 0.5 * (60 / T) * (T - t) ** 2, h: 3 + 87 * ((T - t) / T) ** 2, c: 0, speed: (60 / T) * (T - t), pitch: 20 });
const wayFrom = (t, shove = 0, n = 32) => Array.from({ length: n }, (_, i) => { const x = ((T - t) * i) / (n - 1), p = place(t + x); return { t: x, ...p, h: p.h + shove * Math.sin((Math.PI * i) / (n - 1)) }; });
const solving = (n, more = {}) => ({ phase: AL_PH.final, solveN: n, solveMoved: 0, ...more });

test('a way is read from the core\'s memory whole, the rows it does not use left out', () => {
  const heap = new Float64Array(64 + WAY_NODES * WAY.length).fill(-7), at = 40;
  for (let i = 0; i < WAY_NODES; i++) WAY.forEach((k, j) => { heap[at + i * WAY.length + j] = i < 5 ? 100 * i + j : j === 0 ? -1 : 0; });
  const core = { m: { HEAPF64: heap, _oc_autoland_way: () => at * 8, _oc_autoland_way_len: () => WAY_NODES * WAY.length } };
  const rows = readWay(core);
  assert.equal(rows.length, 5);
  assert.deepEqual(rows[3], { t: 300, s: 301, h: 302, c: 303, speed: 304, pitch: 305 });
  heap[at] = -1;
  assert.deepEqual(readWay(core), [], 'and none at all where nothing is solved');
});

test('a new way is taken up once, and the one before it fades away; none is left of a flight that is over', () => {
  const w = new Ways();
  assert.equal(w.see(solving(0), 10, () => assert.fail('nothing is solved: there is nothing to read')), false);
  assert.ok(w.see(solving(1), 10, () => wayFrom(10)));
  assert.equal(w.see(solving(1), 10.1, () => wayFrom(10.1)), false, 'the same one');
  assert.deepEqual(w.ghosts(10.1), []);
  assert.ok(w.see(solving(2), 10.2, () => wayFrom(10.2, 4)));
  assert.equal(w.way.n, 2);
  const share = (t) => w.ghosts(t).map((g) => g.share);
  assert.deepEqual(share(10.2), [1]);
  near(share(10.2 + FADE_S / 2)[0], 0.5, 1e-9, 'half gone');
  assert.deepEqual(share(10.21 + FADE_S), []);
  w.see(solving(3), 5, () => wayFrom(5));
  assert.deepEqual([w.way.n, w.ghosts(5).length], [3, 0], 'the clock gone back: another flight, and nothing of the last');
  w.see(solving(0), 6, () => []);
  assert.equal(w.way, null, 'a person has it, or it is down');
});

test('still falling out to the fix, the road begins at the fix: from the craft to there it would lie across the pad', () => {
  const w = new Ways(), rows = [{ t: 0, s: -9900, h: 3800, c: -490, speed: 53, pitch: 28 }, ...wayFrom(0).map((r) => ({ ...r, t: r.t + 90 }))];
  w.see(solving(1, { phase: AL_PH.capture }), 100, () => rows);
  assert.equal(w.way.rows[0].at, 190);
  for (const p of along(w.way, 100, 40)) assert.ok(p.s >= 0 && p.h < 91, `${p.s.toFixed(0)} m, ${p.h.toFixed(0)} m up`);
});

test('a mark along the way stands still while it is flown, where the craft will be at its second, and they crowd as it slows', () => {
  const w = new Ways();
  w.see(solving(1), 10, () => wayFrom(10));
  for (const t of [12, 25.5, 40, 59]) { const p = on(w.way, t), q = place(t); near(p.s, q.s, 0.15, `${t} s, along`); near(p.h, q.h, 0.05, 'up'); near(p.speed, q.speed, 0.05, 'how fast'); }
  const pts = along(w.way, 20, 10);
  near(pts[0].s, place(20).s, 0.15, 'from where the craft is now');
  near(pts[10].s, 0, 1e-9, 'to the touch');
  for (let i = 2; i < pts.length; i++) assert.ok(pts[i - 1].s - pts[i].s < pts[i - 2].s - pts[i - 1].s, 'closer together as it slows');
  assert.deepEqual(on(w.way, 1e9), w.way.rows.at(-1), 'and it ends where it ends');
});

test('who holds the craft up: shares that make one, going over from the wings to the drive, and words that say so', () => {
  const up = (upAir, upDrive, upRcs = 0) => held({ upAir, upDrive, upRcs });
  const h = up(3, 6, 1);
  near(h.air + h.drive + h.rcs, 1, 1e-12);
  near(h.drive, 0.6, 1e-12);
  assert.equal(up(0, 0.05), null, 'falling free nothing holds it');
  assert.equal(heldText(null), 'nothing: it falls free');
  assert.equal(up(-0.3, 10).air, 0, 'pushed down by its own jets, the air holds nothing of it');
  near(slowed({ backAir: 2, backDrive: 0, backRcs: -0.4 }).air, 1, 1e-12, 'what pushes it on is not what slows it');
  for (const [a, d, words] of [[4, 0.1, /^the wings, alone$/], [3, 1.1, /^the wings, and the drive a quarter$/], [5, 4.6, /half each$/], [1.5, 7, /^the drive, and the wings a little$/], [0.1, 10, /^the drive, alone$/]]) assert.match(heldText(up(a, d)), words);
});

test('kept by the clock from the fix on, it tells from where to where the wings had the craft', () => {
  // the wings have it from 5 s to 40 s, let go of it over ten seconds, and the drive has the rest
  const share = (t) => Math.min(1, Math.max(0, t / 5)) * (1 - Math.min(1, Math.max(0, (t - 40) / 10)));
  const by = new HeldBy();
  for (let t = -20; t < T; t += 0.02) by.see({ phase: t < 0 ? AL_PH.capture : t < 45 ? AL_PH.final : AL_PH.convert, toGo: t < 0 ? 5000 : place(t).s, upAir: 9 * share(t), upDrive: 9 * (1 - share(t)), upRcs: 0 }, 1000 + t);
  assert.ok(by.at[0].t >= 1000, 'nothing of the push onto the way');
  near(by.at.length, T / HELD_EVERY_S, 12, 'looks');
  near(by.at.find((p) => p.t >= 1045).air, 0.5, 0.03, 'half of it let go at 45 s');
  assert.equal(story(by.at), 'The wings carried it from 1.65 km out to 116 m, and the drive set it down');
  assert.equal(story(by.at.filter((p) => p.air < 0.4)), 'The drive held it up all the way down');
  by.see({ phase: AL_PH.final, toGo: 900, upAir: 9, upDrive: 0, upRcs: 0 }, 50);
  assert.equal(by.at.length, 1, 'the clock gone back: another flight\'s');
});

test('the autoland is held to the first touch it foresaw, and to a new one where that landing is not to be', () => {
  const f = new Foretold(), al = (more) => ({ phase: AL_PH.final, toGo: 3400, solveN: 5, touchT: 68, touchS: 0.3, touchC: -0.4, touchSink: 0.25, propUsed: 0, ...more }), d = { tdT: 1066, tdSink: 0.27, tdOff: 0.02 }, by = new HeldBy();
  f.see(al({ phase: AL_PH.capture, solveN: 3 }), 990);
  assert.equal(f.result(al(), d, by), null, 'not before the way down has begun');
  f.see(al(), 1000);
  f.see(al({ toGo: 3000, solveN: 25, touchT: 61, touchSink: 0.4 }), 1004);
  let r = f.result(al({ solveN: 0, propUsed: 629 }), d, by);
  assert.deepEqual([r.first.in, r.first.sink, r.n, r.used], [68, 0.25, 25, 629]);
  near(r.first.off, 0.5, 1e-12);
  assert.deepEqual(r.came, { in: 66, sink: 0.27, off: 0.02 });
  f.see(al({ phase: AL_PH.waveoff, touchT: 0, solveN: 40 }), 1020);
  f.see(al({ phase: AL_PH.hover, touchT: 0, solveN: 60 }), 1050);
  assert.equal(f.result(al(), d, by), null, 'waved off: that landing is not to be');
  f.see(al({ phase: AL_PH.descend, toGo: 0, touchT: 13, solveN: 70 }), 1053);
  r = f.result(al(), d, by);
  assert.deepEqual([r.first.in, r.came.in, r.n], [13, 13, 70]);
});

test('how often the way was solved is said as a count, not as a bare number', () => {
  assert.deepEqual([4, 275.6].map(solvedTimes), ['4×', '276×']);
});

test('a figure on the instrument is as large as the room between its name and its unit, and never runs into the name', async () => {
  const { fitSize } = await import('../src/autoland-panel.js');
  assert.equal(fitSize(16, 4, 120), 16, 'room enough: its own size');
  // a phone on its side: a cell 88 px wide, SPEED 38 and m/s 20 of it, so 19 px for "70.9": as small as it may be, where at 16 it took 38
  assert.equal(fitSize(16, 4, 88 - 38 - 20 - 11), 10);
  assert.ok(fitSize(16, 4, 34) < 16 && fitSize(16, 4, 34) * 0.6 * 4 <= 34 + 1e-9);
});
