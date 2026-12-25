// Nerve, by ear (sound-nerve.js, score-chain.js; orbit_nerve.h has what it is): a wall going by is the craft's own noise thrown back from it, on its side, late and beaten;
// a chain of acts is a figure that grows, goes dark as it melts, and runs home when it is banked; and when the guard saves one everything stops for a breath. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LAYERS, STEPS, STEP_S, Chain, homeRun, standing } from '../src/score-chain.js';
import { CHORDS, LOWEST } from '../src/score.js';
import { ChainPlayer, Conductor } from '../src/score-play.js';
import { BAY_M, C0, LEVEL, mix, newInputs, newMix } from '../src/sound-mix.js';
import { goingBy, newBy } from '../src/sound-nerve.js';
import { fakeAudio } from './fake-audio.mjs';
import { viewMatrix } from './sound-camera.mjs';
import { AUTO, skip, stand } from './sound-stand.mjs';

const near = (a, b, tol, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} is not ${b} within ${tol}`);
const NERVE = { on: 1, why: 0, gap: 999, wayE: 0, wayN: 1, wayU: 0, past: 0, hot: 0, links: 0, left: 0, acts: 0, ends: 0, end: 0, endLinks: 0 };
const FLYING = { thr: 0.5, onGround: 0, gear: 0, rho: 1.2, tas: 150, mach: 150 / C0, qbar: 13500, byGap: 8, byPast: 150 };
const by = (over = {}) => mix(Object.assign(newInputs(), FLYING, over), newMix());
// the page's own camera, looking to a heading
const facing = (deg) => { const h = (deg * Math.PI) / 180; return viewMatrix({ eye: [0, 0, 0], target: [Math.sin(h), Math.cos(h), 0], up: [0, 0, 1] }); };

test('what goes by is on its own side, whichever way the ear is turned; an edge is told once as it comes alongside, the ground under one is none, and where nothing counts nothing goes by', () => {
  const b = newBy(), east = { ...NERVE, gap: 12, past: 150, wayE: 1, wayN: 0 };
  assert.ok(goingBy(east, facing(0), 1, b).pan > 0.99); assert.ok(goingBy(east, facing(180), 1, b).pan < -0.99); near(goingBy(east, facing(90), 1, b).pan, 0, 1e-9, 'dead ahead');
  const north = { ...east, wayE: 0, wayN: 1 }; assert.ok(goingBy(north, facing(270), 1, b).pan > 0.99 && goingBy(north, facing(90), 1, b).pan < -0.99, 'flying west, what is to the north is on the right');
  const e = newBy(), whip = (n, t) => goingBy({ ...NERVE, ...n }, facing(0), t, e).whip;
  assert.equal(whip({}, 1), 0); assert.ok(whip({ gap: 14, past: 160, wayE: 1, wayN: 0 }, 2) > 0.3); assert.equal(whip({ gap: 10, past: 160, wayE: 1, wayN: 0 }, 2.02), 0, 'once');
  whip({}, 3); assert.equal(whip({ gap: 14, past: 160, wayN: 0, wayU: -1 }, 4), 0, 'the ground comes up under one, and is no edge');
  whip({}, 5); assert.equal(whip({ gap: 14, past: 30, wayE: 1, wayN: 0 }, 6), 0, 'at a walk there is none');
  for (const n of [null, { ...east, on: 0 }, { ...east, why: 1 }, { ...east, gap: 999 }, { ...east, gap: NaN }]) assert.equal(goingBy(n, facing(0), 7, newBy()).gap, 999);
  assert.ok(Number.isFinite(goingBy({ ...east, wayE: NaN, past: NaN }, facing(0), 8, newBy()).pan));
});

test('it is the craft\'s own noise coming back: louder the nearer, the faster and the harder the craft is driven; late by the way there and back; and from Mach 1 on, in a vacuum, and on the ground there is none', () => {
  let last = Infinity;
  for (const gap of [2, 4, 8, 15, 30, 45, 58]) { const m = by({ byGap: gap }); assert.ok(m.by > 0 && m.by < last, `${gap} m`); last = m.by; }
  assert.ok(20 * Math.log10(by({ byGap: 6 }).by / by({ byGap: 40 }).by) > 12, 'twelve decibels between six metres and forty');
  for (const over of [{ byGap: 60 }, { byGap: 999 }, { byGap: NaN }, { byPast: 0 }, { mach: 1, tas: C0 }, { mach: 1.3, tas: 1.3 * C0 }, { rho: 0, qbar: 0 }, { onGround: 1 }, { scene: 1 }]) assert.equal(by(over).by, 0, JSON.stringify(over));
  assert.ok(by({ thr: 0 }).by < by().by && by({ thr: 0 }).by > 0, 'gliding, only the wind comes back'); assert.ok(by({ byPast: 40 }).by < 0.6 * by().by);
  // out to the wall and back while the craft goes on: 2 gap / sqrt(c2 - v2)
  near(by().byLate, 16 / Math.sqrt(C0 * C0 - 150 * 150), 1e-6);
  assert.ok(by({ mach: 0.9, tas: 0.9 * C0 }).byLate > 2 * by().byLate, 'the faster, the longer it takes to catch one up');
  near(by().byBeat, 150 / BAY_M, 1e-9, 'its pillars'); assert.ok(by({ byGap: 4 }).byDeep > 2 * by({ byGap: 25 }).byDeep, 'and near by one tells one from the next');
});

const JUST = [1, 10 / 9, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8], inScale = (hz) => { let r = hz / LOWEST; while (r < 1 - 1e-9) r *= 2; while (r >= 2 - 1e-9) r /= 2; return JUST.some((j) => Math.abs(r / j - 1) < 1e-9); };
const told = (q) => `${q.voice} ${q.step} ${q.hz.toFixed(3)}`;

test('a chain grows by ear: each different act adds to the bar and takes nothing away; all in the bells\' scale; another chain another figure, the same the same', () => {
  const c = new Chain(3);
  for (let chain = 0; chain < 6; chain++) {
    c.begin();
    for (let n = 1; n < LAYERS; n++) for (let bar = 0; bar < 4; bar++) {
      const less = c.bar(n, bar), more = c.bar(n + 1, bar);
      assert.ok(more.length > less.length, `${n + 1} are no more than ${n}`);
      if (c.chord(n, bar) === c.chord(n + 1, bar)) { const have = new Set(more.map(told)); for (const q of less) assert.ok(have.has(told(q)), `${told(q)} is gone with the ${n + 1}th`); }
      for (const q of more) assert.ok(inScale(q.hz) && q.step >= 0 && q.step < STEPS && q.hz > 35 && q.hz < 3200, told(q));
      assert.ok(more.some((q) => q.step === 0), 'a bar begins');
    }
    assert.equal(c.bar(LAYERS + 4, 1).length, c.bar(LAYERS, 1).length); assert.equal(c.bar(0, 0).length, 0);
  }
  const a = new Chain(3), b = new Chain(3), seen = new Set();
  for (let k = 0; k < 12; k++) { a.begin(); b.begin(); assert.deepEqual(a.bar(8, 2), b.bar(8, 2)); seen.add(JSON.stringify(a.bar(8, 2))); }
  assert.ok(seen.size > 6, `${seen.size} figures in twelve chains`);
  assert.equal(new Set([0, 1, 2, 3].map((bar) => a.chord(6, bar))).size, 4, 'from the sixth on the harmony moves');
});

test('it goes dark and soft as it melts and opens again with an act; and home is up to G, longer for a longer chain', () => {
  for (const n of [1, 3, 8]) { let last = standing(n, 1, 0); for (let left = 0.95; left >= 0; left -= 0.05) { const s = standing(n, left, 0); assert.ok(s.open < last.open && s.level <= last.level); last = s; } assert.ok(standing(n, 1, 1).open > 4 * standing(n, 0.2, 1).open); }
  assert.equal(standing(0, 1, 1).level, 0); assert.ok(standing(6, 1, 0).level > standing(2, 1, 0).level);
  let was = 0;
  for (const n of [1, 3, 6, 9]) {
    const run = homeRun(n), glass = run.filter((q) => q.voice === 'glass'), last = Math.max(...run.map((q) => q.at)), end = run.filter((q) => q.at === last);
    assert.ok(run.length > was); was = run.length;
    for (let k = 1; k < glass.length; k++) assert.ok(glass[k].hz > glass[k - 1].hz, 'up');
    assert.ok(run.every((q) => inScale(q.hz)) && end.length > 4 && end.every((q) => CHORDS.G.slice(0, 3).some((t) => Math.abs(Math.log2(q.hz / LOWEST / t) % 1) < 1e-9)), 'the chord on G');
  }
});

// The chain's player on a clock of its own: what is struck, and when each of its notes is to begin.
function played() {
  const { ac } = fakeAudio(), starts = [], make = ac.createOscillator;
  ac.createOscillator = () => { const o = make(), begin = o.start; o.start = (t) => { starts.push(t); begin.call(o, t); }; return o; };
  const p = new ChainPlayer({ ac, over: ac.createGain() }), strokes = [], homes = [], stroke = p.stroke.bind(p), home = p.home.bind(p);
  p.stroke = (...a) => { strokes.push(a); stroke(...a); }; p.home = (...a) => { homes.push(a); home(...a); };
  const n = { ...NERVE }, calls = { nth0: 1, nth1: 1, nth2: 1, nth3: 1 }, falls = [], send = p.out.gain.setTargetAtTime.bind(p.out.gain);
  p.out.gain.setTargetAtTime = (v, t, tau) => { falls.push([v, tau]); send(v, t, tau); };
  return { ac, falls, p, n, calls, starts, strokes, homes, run(seconds, figure = true) { for (let k = 0; k < seconds * 60; k++) { ac.currentTime += 1 / 60; p.frame(n, calls, figure, 0.4); } }, act(links, nth = 1) { n.acts++; n.links = links; n.left = 1; calls.nth0 = nth; } };
}

test('an act is struck in the frame it is called, the figure goes on under it without a gap, and banked it goes home', () => {
  const L = played();
  L.run(1); assert.equal(L.starts.length, 0);
  L.act(1); L.run(1 / 60);
  assert.equal(L.strokes.length, 1); assert.ok(L.starts.length > 0 && Math.min(...L.starts) - L.ac.currentTime < 0.02, 'at once');
  L.run(3); L.act(2); L.act(3); L.run(3);
  assert.equal(L.strokes.length, 3, 'two called between two looks are both struck'); assert.ok(L.strokes[2][3] === 0.4, 'on the side it was done');
  // the low note of each bar's first step, a bar apart, from the first to the last
  const steps = L.starts.filter((t) => t > 0).sort((a, b) => a - b), gaps = steps.slice(1).map((t, k) => t - steps[k]);
  assert.ok(Math.max(...gaps) < 4.5 * STEP_S, `a silence of ${Math.max(...gaps).toFixed(2)} s in it`);
  Object.assign(L.n, { links: 0, left: 0, ends: 1, end: 1, endLinks: 3 }); L.run(1);
  assert.equal(L.homes.length, 1); assert.equal(L.homes[0][1], 3);
  const after = L.starts.length; L.run(4); assert.equal(L.starts.length, after, 'and then there is nothing'); assert.equal(L.p.level, 0);
});

test('saved, it stops in the middle of a note; with the music put off only the strokes are left; and what was there before the first look, or in the last flight, is not struck', () => {
  const L = played();
  L.n.acts = 7; L.run(0.5); assert.equal(L.strokes.length, 0, 'the first look');
  L.act(1); L.run(1); L.act(2); L.run(1); assert.equal(L.strokes.length, 2);
  const at = L.ac.currentTime;
  Object.assign(L.n, { links: 0, left: 0, ends: 1, end: 2, endLinks: 2 }); L.run(2);
  assert.equal(L.homes.length, 0); assert.ok(L.falls.at(-1)[0] === 0 && L.falls.at(-1)[1] < 0.03, 'not by degrees'); assert.ok(!L.starts.some((t) => t > at + 0.2), 'no note after it');
  L.act(1, 1); L.run(1, false); const only = L.starts.length; L.run(3, false); assert.equal(L.starts.length, only, 'no figure'); assert.equal(L.strokes.length, 3);
  Object.assign(L.n, { acts: 0, ends: 0, links: 0 }); L.run(1); assert.equal(L.strokes.length, 3, 'another flight');
  L.p.frame(null, null, true); assert.equal(L.p.level, 0);
});

test('the score leaves a chain the room; and with the clock stopped or run on, or on foot, there is no chain', () => {
  const { ac } = fakeAudio(), c = new Conductor({ ac, over: ac.createGain() }), targets = new Proxy({}, { get: () => 0 }), nerve = { ...NERVE };
  const s = { t: 0, alt: 5e5, throttle: 0, vs: 0, tas: 7600, onGround: 0, crashed: 0, ringRange: 5e5, peri: 5e5 }, ctx = { s, core: { nerve, nerveCalls: { nth0: 1 } }, state: { warp: 1 }, walk: null, sound: { targets, speaking: false } };
  const run = (seconds) => { for (let k = 0; k < seconds * 60; k++) { s.t += 1 / 60; ac.currentTime += 1 / 60; c.frame(ctx, true); } };
  run(10); assert.ok(c.player.level > 0.5);
  Object.assign(nerve, { acts: 1, links: 1, left: 1 }); run(0.5); assert.ok(c.player.level === 0 && c.chain.level > 0.4);
  for (const stop of [{ state: { warp: 0 } }, { state: { warp: 1, running: 50 } }, { walk: { v: { on: true, core: { o: { breath: 1 } } } } }]) { const was = { ...ctx }; Object.assign(ctx, stop); run(0.2); assert.equal(c.chain.level, 0, JSON.stringify(stop)); Object.assign(ctx, was); run(0.2); }
  Object.assign(nerve, { links: 0, left: 0, ends: 1, end: 1, endLinks: 1 }); run(3); assert.equal(c.player.level, 0, 'nor at once after it'); run(3); assert.ok(c.player.level > 0.5);
});

test('in the page: the wall from the core\'s own words for it, its edge struck once; and when the guard saves one, all else steps back for a breath drawn in, and let go as the craft is given back', { skip }, async () => {
  const L = await stand({ view: 'cockpit' }), e = L.ctx.sound.engine, ducked = [], duck = e.duck.bind(e);
  e.duck = (how) => { ducked.push(how); duck(how); };
  L.watch('whip', 'breathe', 'caught', 'freed');
  const guard = { on: 1, flying: 0, close: 0 }, names = (name) => L.events.filter((x) => x.name === name), fly = (core) => Object.assign(core.s, { onGround: 0, gear: 0, alt: 150, tas: 160, mach: 0.47, qbar: 15000, throttle: 0.5, auto: 0, crashed: 0, vs: 0 }) && Object.assign(core.guard, guard);
  L.core.nerve = { ...NERVE };
  L.after = fly; L.fly(0.3); assert.equal(L.ctx.sound.targets.by, 0);
  Object.assign(L.core.nerve, { gap: 9, past: 160, wayE: 1, wayN: 0 }); L.fly(0.2);
  assert.ok(L.ctx.sound.targets.by > 0.2 * LEVEL.by); assert.equal(names('whip').length, 1);
  guard.flying = 1; L.fly(1);
  assert.deepEqual(names('breathe').map((x) => x.args[0]), [true]); assert.ok(ducked.length === 1 && ducked[0].depth >= 10);
  guard.flying = 0; L.fly(1);
  assert.deepEqual(names('breathe').map((x) => x.args[0]), [true, false]); assert.equal(ducked.length, 1);
  // for a crew that is called in a dive the guard takes it too, and nobody's breath is held
  L.after = (core) => { fly(core); core.s.auto = AUTO.return; }; L.fly(0.2); guard.flying = 1; L.fly(0.5);
  assert.equal(names('caught').length, 2); assert.equal(names('breathe').length, 2);
});
