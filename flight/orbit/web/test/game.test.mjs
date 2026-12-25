// Nerve and the jobs as the page has them, without a browser: every name and number is the core's header's; what is new is told once and in its order;
// jobs.json is held to what the core can judge, and says what is wrong with a job that asks for what there is not; the places a job names stand where
// it says; and each job can be done by hand from where it begins, by a made-up player on the stick, and better by a better one. The last needs the core
// as WebAssembly. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUTO, Core, SAS, START } from '../src/core.js';
import { bodyAxes, cross, dot, sub, unit } from '../src/frames.js';
import { DECK_OUT } from '../src/deck-hud.js';
import { DOCK_OUT } from '../src/dock-hud.js';
import { clearOf, ACT, ACTS, CALLS_OUT, DONE_OUT, END, NERVE, NERVE_NO, NERVE_OUT, NerveNews, actWords, keepBest, loadBest, points } from '../src/game-nerve.js';
import { ASKS, FIELDS, JOB, JOBS, JOB_OUT, JOB_ROWS_OUT, KEPT, MARKS, RADIO, ROWS, STONES_MOST, WAYS, HOLD_BRAKES, aheadWords, beginJob, clock, gotWords, jobOf, keepDone, lapClock, lineOf, loadLog, namesKey, nerveOf, numberOf, nextJob, padWay, readLog, rowOf, saidOf, stopsIn, noseHand, placeFrom, standOf, STAND, STAND_LINES } from '../src/game-jobs.js';
import { EVERY, Lap, ahead, keepGhost, keyOf, loadGhost, packed, poseOf, unpacked } from '../src/game-ghost.js';
import { Radio } from '../src/game-radio.js';
import { STAND_EYE, STONE_EYE, WAVE_EYE, moments, reelCamera, reelOf, setUp, standEyeOf, stoneEyeOf, waveEyeOf } from '../src/game-reel.js';
import { clearOfPanels } from '../src/hud.js';
import { JOB_HOURS, hourOf, jobHour } from '../src/hours.js';
import { HOVER, HOVER_OUT } from '../src/hover-hud.js';
import { HELP_PAGES } from '../src/input.js';
import { RangeLand, mapFrom } from '../src/range-land.js';
import { RIG, RIG_OUT } from '../src/rig-shape.js';
import { RING_AIR_OUT } from '../src/ring-air.js';
import { floorOf } from '../src/ring-fly.js';
import { SCENE, handsFor } from '../src/scenes-cards.js';
import { AIMED, BELLS, DRIVE, STONES_OUT, aimOff, hintKeys, ringOf, stoneHint } from '../src/stones-shape.js';
import { SEA_OUT } from '../src/sea-level.js';
import { SHIP_OUT } from '../src/ship-shape.js';
import { alongLine, floorHand, holdHand, hoverer, lineHand, ontoLine, player, racer } from './player.mjs';
import { flyStones } from '../tools/stones-fair.mjs';

const HELP = JSON.stringify(HELP_PAGES).match(/"[^"]*"/g).map((w) => w.slice(1, -1));
const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const noCore = !existsSync(built) && `no module at ${built}: build it first`;
const header = (f) => readFileSync(join(here, '..', '..', 'core', f), 'utf8');
const camel = (n) => n.toLowerCase().replace(/_(\w)/g, (_, c) => c.toUpperCase());
// an enum's names in their order, from the one named first to the one that counts them
const names = (text, from, to) => { const body = text.slice(text.indexOf(`    ${from}`), text.indexOf(`    ${to}`)); return [...body.matchAll(/^    OC_([A-Z0-9_]+)/gm)].map((m) => m[1]); };
const number = (text, name) => Number(text.match(new RegExp(`#define ${name} ([\\d.]+)`))[1]);

test('nerve: its readouts, its acts and why it does not count are orbit_nerve.h\'s, and every act has words and a size that reads', () => {
  const h = header('orbit_nerve.h'), own = (list, cut) => list.map((n) => camel(n.replace(cut, '')));
  assert.deepEqual(NERVE_OUT, own(names(h, 'OC_NERVE_ON =', 'OC_NERVE_OUT_COUNT'), /^NERVE_/));
  assert.deepEqual(ACTS.map((a) => a.id), own(names(h, 'OC_ACT_NONE', 'OC_ACT_COUNT'), /^ACT_/));
  assert.deepEqual(Object.values(ACT), ACTS.map((_, i) => i));
  assert.equal(CALLS_OUT.length, number(h, 'OC_NERVE_CALLS') * 5);
  assert.equal(DONE_OUT.length, 2 * ACTS.length);
  for (const [k, v] of Object.entries(NERVE_NO)) assert.match(h, new RegExp(`OC_NERVE_NO_${k.toUpperCase()} = ${v}[,\\s]`));
  for (const [k, v] of Object.entries({ earth: NERVE.earth, ring: NERVE.ring })) assert.match(h, new RegExp(`OC_NERVE_${k.toUpperCase()} = ${v}`));
  for (const [k, v] of Object.entries({ banked: END.banked, saved: END.saved, wrecked: END.wrecked })) assert.match(h, new RegExp(`OC_NERVE_${k.toUpperCase()} = ${v}`));
  for (const [i, a] of ACTS.entries()) if (i) { const w = actWords({ act: i, size: 7.31 }); assert.match(w, /^[A-Z ]{4,20} · [a-z ]*\d[\d.]*( [a-z/]+)*$/, w); assert.ok(w.length <= 32, `${w}: too long to read beside a craft at 200 m/s`); }
  assert.equal(points(12345.4), '12,345');
});

test('what is new is told once, in its order, and a flight begun again tells nothing of the last', () => {
  const news = new NerveNews(), calls = Object.fromEntries(CALLS_OUT.map((n) => [n, 0])), n = { acts: 3, ends: 1, end: 1, endWorth: 500, endLinks: 2, endT: 4 };
  assert.deepEqual(news.look(n, calls), [], 'the first look is at what was there before');
  Object.assign(calls, { act0: ACT.shave, size0: 8, worth0: 100, nth0: 1, t0: 6.2, act1: ACT.thread, size1: 43, worth1: 380, nth1: 2, t1: 6.1 });
  const told = news.look({ ...n, acts: 5, ends: 2, end: END.saved, endWorth: 960, endLinks: 2, endT: 6.3 }, calls);
  assert.deepEqual(told.map((e) => e.act || `end ${e.end}`), [ACT.thread, ACT.shave, 'end 2']);
  assert.deepEqual(news.look({ ...n, acts: 5, ends: 2 }, calls), []);
  assert.deepEqual(news.look({ ...n, acts: 0, ends: 0 }, calls), [], 'another flight');
  assert.deepEqual(news.look({ ...n, acts: 1, ends: 0 }, calls).map((e) => e.act), [ACT.shave]);
});

test('the best chain is kept, and a page that may keep nothing goes on', () => {
  const kept = {}, storage = () => ({ getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } });
  assert.equal(loadBest(storage), 0);
  keepBest(13299, storage);
  assert.equal(loadBest(storage), 13299);
  for (const bad of ['-4', '1.5', 'x', '1e12']) { kept['runway-to-ring.nerve'] = bad; assert.equal(loadBest(storage), 0, bad); }
  const refuses = () => { throw new Error('no storage here'); };
  assert.equal(loadBest(refuses), 0);
  keepBest(5, refuses);
});

test('a job\'s askings and ways are orbit_job.h\'s, and so are the readouts', () => {
  const h = header('orbit_job.h');
  assert.deepEqual(Object.keys(ASKS), names(h, 'OC_ASK_UP', 'OC_ASK_COUNT').map((n) => camel(n.replace('ASK_', ''))));
  assert.equal(ROWS, number(h, 'OC_JOB_ROWS'));
  assert.equal(FIELDS, names(h, 'OC_JOB_ROW_WHAT', 'OC_JOB_FIELDS').length);
  for (const [i, w] of WAYS.entries()) assert.match(h, new RegExp(`OC_JOB_${w.toUpperCase()} = ${i}\\b`));
  for (const [k, v] of Object.entries({ on: JOB.on, done: JOB.done, lost: JOB.lost })) assert.match(h, new RegExp(`OC_JOB_${k.toUpperCase()} = ${v}\\b`));
  assert.deepEqual(JOB_OUT, names(h, 'OC_JOB_NOW', 'OC_JOB_OUT_COUNT').map((n) => camel(n.replace('JOB_', ''))));
  assert.equal(JOB_ROWS_OUT.length, ROWS * 3);
});

test('jobs.json is whole, its words are few, and a job that asks for what there is not is refused as the page starts', () => {
  assert.ok(JOBS.length >= 4 && JOBS.length <= 13);
  assert.equal(new Set(JOBS.map((j) => j.no)).size, JOBS.length);
  assert.deepEqual(JOBS.map(numberOf), JOBS.map((_, i) => i + 1), 'on the screen they are numbered as they stand, with no holes');
  for (const j of JOBS) {
    const said = j.text.join(' ');
    assert.ok(said.length <= 230, `${j.name}: ${said.length} characters, more than three seconds and a glance`);
    for (const t of j.text) assert.match(t, /^[A-Z].*[.!?]$/, t);
    for (const q of j.asks) {
      for (const l of [q.line, q.hover, q.doing, q.thumb, q.hoverThumb, q.air]) if (l) assert.ok(l.length <= 64, `${j.name}: "${l}"`);
      // a job that a touch screen can fly names no key there: each line that does has another for the thumb, which does not
      if (j.touch) for (const [l, thumb] of [[q.line, q.thumb], [q.hover, q.hoverThumb]]) if (l && namesKey(l)) assert.ok(thumb && !namesKey(thumb), `${j.name}: "${l}" names a key, and a phone has none`);
      if (q.air) assert.ok(!namesKey(q.air) && !/lift|take off/i.test(q.air), `${j.name}: "${q.air}" is said in the air, to a keyboard and to a thumb`);
      assert.ok(q.words.length <= 62 && !/[.]$/.test(q.words), `${j.name}: "${q.words}"`);
    }
    assert.equal(j.rows.every((r) => r.length === FIELDS && r.every(Number.isFinite)), true, j.name);
    assert.equal(jobOf(j.id), j);
    // its keys are keys there are, and few
    const keys = j.keys.flatMap(([k]) => k.split(' '));
    assert.ok(keys.length <= 7 && j.keys.length <= 4 && new Set(keys).size === keys.length, `${j.name}: ${keys}`);
    for (const k of keys) assert.ok(HELP.some((w) => w.split(/[ ,·]+/).includes(k)), `${j.name}: ${k} is on no page of the help`);
    assert.ok(j.touch === null || /^[A-Z].*[.]$/.test(j.touch), j.name);
    // the dispatcher's words: a sentence or two, short enough for a glance, and none said for two things
    const heard = [...j.asks.map((q) => q.said).filter(Boolean), ...j.asks.map((q) => q.missed).filter(Boolean), ...(j.count || []), ...(j.left || []).map((x) => x[1]), ...(j.after || []).map((x) => x[1]), ...j.done, ...(j.gone ? [j.gone] : []), ...(j.firstLap ? [j.firstLap] : []), ...(j.goneWith ? [j.goneWith.replace('%', 'Seven')] : [])];
    for (const w of heard) assert.ok(w.length <= 92 && /^[A-Z].*[.!?]$/.test(w), `${j.name}: "${w}"`);
    assert.equal(new Set(heard).size, heard.length, j.name);
  }
  const good = { id: 'x', no: 99, name: 'X', where: 'here', minutes: 1, scene: 'runway', text: ['A.', 'B.'], keys: [['S', 'pulls']], touch: null, asks: [{ must: 0, ask: 'up', over: 5, line: 'up', words: 'up' }, { may: true, ask: 'mach', mach: 1, words: 'fast' }, { kept: true, ask: 'unsaved', words: 'alone' }], done: ['One.', 'Two.', 'Three.'] };
  assert.equal(readLog({ jobs: [good] })[0].rows[0].join(), '1,0,0,5,0,0,0,0,0');
  const but = (change) => { const j = structuredClone(good); change(j); return () => readLog({ jobs: [j] }); };
  assert.throws(but((j) => { j.asks[0].ask = 'fly'; }), /no asking for "fly"/);
  assert.throws(but((j) => { j.asks[0].metres = 5; }), /has no "metres"/);
  assert.throws(but((j) => { j.asks[1] = { may: true, ask: 'act', act: 'waltz', times: 1, words: 'w' }; }), /no act "waltz"/);
  assert.throws(but((j) => { j.asks[2] = { may: true, ask: 'unsaved', words: 'w' }; }), /is a rule/);
  assert.throws(but((j) => { j.asks.pop(); }), /two things one may/);
  assert.throws(but((j) => { j.asks[0].over = '5'; }), /no number/);
  assert.throws(but((j) => { delete j.asks[0].line; }), /no line/);
  assert.throws(but((j) => { j.scene = 'moon'; }), /no start point called moon/);
  assert.throws(but((j) => { j.text = ['One.']; }), /two sentences/);
  assert.throws(but((j) => { j.keys = [['S']]; }), /its keys/);
  assert.throws(but((j) => { delete j.touch; }), /no touch/);
  assert.throws(but((j) => { j.done.pop(); }), /three last words/);
  assert.throws(but((j) => { j.count = ['A.', 'B.']; }), /not one for each/);
  assert.throws(but((j) => { j.left = [[5, 'Soon.']]; }), /no time to be left/);
  assert.throws(but((j) => { j.musik = 1; }), /has no "musik"/);
  assert.throws(but((j) => { j.asks[1].hover = 'Down'; }), /hover: the line/);
  assert.throws(but((j) => { j.view = 'map'; }), /its view is the chase or the cockpit/);
  assert.throws(but((j) => { j.stones = { many: 3, soon: 400, apart: 40, seed: 1 }; }), /nothing to do about them/);
  assert.throws(but((j) => { j.asks[0] = { must: 0, ask: 'stones', clear: 150, line: 'l', words: 'w', lost: 'x' }; }), /none come/);
  assert.throws(but((j) => { j.asks[0] = { must: 0, ask: 'stones', clear: 150, line: 'l', words: 'w', lost: 'x' }; j.stones = { many: 5, soon: 400, apart: 40, seed: 1 }; }), /its stones: so many, 1 to 4/);
  assert.throws(but((j) => { j.asks[0] = { must: 0, ask: 'stones', clear: 150, line: 'l', words: 'w' }; j.stones = { many: 3, soon: 400, apart: 40, seed: 1 }; }), /nothing to say when it is broken/);
  assert.equal(readLog({ jobs: [(() => { const j = structuredClone(good); j.asks[0].hover = 'Down'; return j; })()] })[0].asks[0].hover, 'Down');
  assert.throws(but((j) => { j.asks.push({ keep: true, ask: 'time', within: 5, words: 'soon' }); }), /nothing to say when it is broken/);
  assert.throws(() => readLog({ jobs: [good, good] }), /twice/);
  assert.throws(() => rowOf({ ask: 'up', over: 1, words: 'w', must: 0, may: true, line: 'l' }, 'there'), /there: one of/);
});

test('the best of each is kept: the mark, the time and the nerve each by itself', () => {
  const kept = {}, storage = () => ({ getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } }), [one, two] = JOBS;
  const log = loadLog(storage);
  assert.deepEqual(log, {});
  assert.equal(nextJob(log), one);
  assert.deepEqual(keepDone(log, one.id, { mark: 2, t: 150, nerve: 900 }, storage), { first: true, mark: true, t: true, nerve: true });
  assert.deepEqual(keepDone(log, one.id, { mark: 1, t: 120, nerve: 100 }, storage), { first: false, mark: false, t: true, nerve: false });
  assert.deepEqual(loadLog(storage), { [one.id]: { mark: 2, t: 120, nerve: 900 } });
  assert.equal(nextJob(log), two);
  for (const j of JOBS) keepDone(log, j.id, { mark: j === two ? 2 : 3, t: 9, nerve: 0 }, storage);
  assert.equal(nextJob(log), two, 'all done: the first that could be done better');
  kept[KEPT] = JSON.stringify({ [one.id]: { mark: 7, t: 1, nerve: 1 }, [two.id]: { mark: 1, t: -3, nerve: 0 }, other: { mark: 1, t: 1, nerve: 1 } });
  assert.deepEqual(loadLog(storage), {});
  kept[KEPT] = 'nonsense';
  assert.deepEqual(loadLog(storage), {});
});

test('the radio: a word for a thing done, one at a time and never twice; the guard spoken of now and then; the time while there is some left', () => {
  const job = readLog({ jobs: [{ id: 'x', no: 99, name: 'X', where: 'here', minutes: 1, scene: 'runway', text: ['A.', 'B.'], keys: [['S', 'pulls']], touch: null, count: ['First.', 'Second.', 'Third.'], left: [[20, 'Twenty left.']], after: [[3, 'Three gone.']], done: ['1.', '2.', '3.'], gone: 'Gone.',
    asks: [{ must: 0, ask: 'up', over: 5, line: 'up', words: 'up' }, { must: 0, ask: 'mach', mach: 1, line: 'on', words: 'fast', said: 'Fast.' }, { must: 0, ask: 'mach', mach: 2, line: 'on', words: 'faster' }, { keep: true, ask: 'time', within: 60, words: 'soon', lost: 'late' }, { may: true, ask: 'bank', points: 5, words: 'a', said: 'Rich.' }, { may: true, ask: 'bank', points: 9, words: 'b' }] }] })[0];
  const common = { saved: ['Saved.', 'Again.'], wreck: 'Tea.' }, r = new Radio(job, common), stands = [0, 0, 0, 1, 0, 0], heard = [];
  const at = (t, change = () => {}, saved = 0) => { change(); const w = r.hear({ t, saved }, stands); if (w && w !== heard.at(-1)) heard.push(w); return w; };
  assert.equal(at(0.1), '', 'nothing has happened: a rule that holds is no news');
  assert.equal(at(1, () => { stands[0] = 1; }), 'First.');
  assert.equal(at(1.1, () => { stands[2] = 1; }), 'First.', 'talked over');
  assert.equal(at(1.2, () => { stands[1] = 1; }), 'First.');
  assert.equal(at(2.6), 'Fast.', 'of two that waited, the newer');
  for (let t = 2.7; t < 30; t += 0.1) at(t);
  assert.ok(heard.includes('Three gone.') || r.told.has('Three gone.'));
  assert.equal(at(31, () => {}, 1), 'Saved.');
  assert.equal(at(33.6, () => {}, 2), '', 'every save spoken of');
  assert.equal(at(40.1), 'Twenty left.');
  assert.equal(at(55, () => {}, 3), 'Again.');
  assert.equal(at(56.9, () => { stands[4] = stands[5] = 1; }, 3), 'Rich.');
  assert.equal(new Set(heard).size, heard.length, `${heard}`);
  assert.deepEqual([{ done: true, mark: 2 }, { done: false, why: 4 }, { done: false, why: 0 }].map((e) => Radio.last(job, common, e)), ['2.', 'Gone.', 'Tea.']);
  assert.ok(nerveOf(jobOf('between-appointments')).length > 40 && nerveOf(jobOf('between-appointments')).length < 130 && nerveOf(jobOf('knock-gently')) === '', 'how points are earned, where some are asked for');
  assert.ok(RADIO.saved.length >= 4 && [...RADIO.saved, RADIO.wreck].every((w) => w.length <= 92));
});

test('what is seen again: the acts that were worth most, apart from each other, in the order they came; a landing as it is always seen', () => {
  const acts = [[10, 100], [11, 900], [12, 300], [20, 500], [30, 50], [40, 700], [44, 650]].map(([t, worth]) => ({ t, worth }));
  assert.deepEqual(moments(acts, 50, 5), [11, 40, 44]);
  assert.deepEqual(moments([], 50, 5), [49], 'with none, how it ended');
  const clip = { from: 5, to: 51.5, parts: [] };
  for (const s of reelOf(clip, acts, 50)) assert.ok(s.from >= clip.from && s.to <= clip.to && s.to - s.from > 1.5 && s.speed > 0.3, JSON.stringify(s));
  assert.deepEqual(reelOf(clip, acts, 50, { kind: 'runway', t: 40 }).map((s) => s.cam), ['verge', 'wheels', 'behind']);
});

test('with all aboard the eye goes round to the wave: shoreward of the craft and aside, looking out to sea, the craft in the picture; and under the craft as that climbs, until the crest is there', () => {
  const P = [243190, -455519, -20874], up = [0.0381, -0.0714, 0.9967], shore = [-0.62, 0.78, 0.08], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => a.map((x, i) => x - b[i]), len = (a) => Math.hypot(...a);
  const level = sub(shore, up.map((x) => x * dot(shore, up))), deg = 180 / Math.PI;
  const seen = (e, at) => { const to = sub(at, e.eye), looks = sub(e.target, e.eye); return { off: Math.acos(dot(to, looks) / (len(to) * len(looks))) * deg, over: (Math.asin(dot(to, up) / len(to)) - Math.asin(dot(looks, up) / len(looks))) * deg }; };
  const e = waveEyeOf(P, up, shore);
  assert.ok(dot(sub(e.eye, P), level) > 30 * len(level) && dot(sub(e.target, P), level) < -100 * len(level), 'the eye toward the shore, and what it looks at out to sea');
  assert.ok(Math.abs(dot(sub(e.eye, P), up) - WAVE_EYE.over) < 0.05 && len(sub(e.eye, P)) > 45, 'a little over the craft, and outside the deck\'s quarters, which are 26 m to a side');
  assert.ok(seen(e, P).off < 30, `the craft ${seen(e, P).off.toFixed(0)} degrees from the middle of a picture that is 80 wide`);
  // its look at a craft in the deck's middle goes clear of the quarters, which stand 29 to 43 m shoreward of that middle, 26 m to a side and 10 over the deck: by 8 m at the least
  const side = [level[1] * up[2] - level[2] * up[1], level[2] * up[0] - level[0] * up[2], level[0] * up[1] - level[1] * up[0]].map((x) => x / len(level)), near = [];
  for (let k = 0; k <= 1; k += 0.02) { const at = sub(e.eye, P).map((x, i) => x * k), a = dot(at, level) / len(level), b = Math.abs(dot(at, side)); near.push(Math.hypot(a < 29 ? 29 - a : a > 43 ? a - 43 : 0, Math.max(0, b - 26))); }
  assert.ok(Math.min(...near) > 8, `${Math.min(...near).toFixed(1)} m from the quarters' wall`);
  // the craft 70 m up since, a late lift-off: the eye has stayed 11 m under it, the crest (110 m, 250 m out) stands over the eye, and both are in a picture 50 degrees high
  const high = P.map((x, i) => x + up[i] * 70), under = waveEyeOf(high, up, shore, { climbed: 70 });
  assert.ok(Math.abs(dot(sub(high, under.eye), up) - (WAVE_EYE.under * 70 - WAVE_EYE.over)) < 0.05);
  const crest = sub(P, level.map((x) => x * 250 / len(level))).map((x, i) => x + up[i] * 72);   // the deck stands 40 m up
  assert.ok(seen(under, high).over < 22 && seen(under, crest).over > -3 && seen(under, crest).over < 22, `the craft ${seen(under, high).over.toFixed(0)} degrees over the middle, the crest ${seen(under, crest).over.toFixed(0)}`);
  // and as the crest arrives the eye is up by the craft again
  assert.ok(Math.abs(dot(sub(waveEyeOf(high, up, shore, { climbed: 70, rise: 1 }).eye, high), up) - WAVE_EYE.over) < 0.05 && WAVE_EYE.risen > 0 && WAVE_EYE.rises < 5);
});

test('the mark\'s ring goes round a stone that is near enough to see, and not over it; far off it is the ring any place has', () => {
  // a stone of 5 m: 600 m off at 1.2 px a metre, a speck in the bare ring; 80 m off at 9 px a metre, 90 px across, and the ring outside that
  assert.equal(ringOf(5, 1.2, 720), 24);
  assert.equal(ringOf(5, 0.2, 720), 18);
  assert.equal(ringOf(0, 9, 720), 18);
  assert.ok(ringOf(5, 9, 720) >= 90 + 12 && ringOf(5, 9, 720) < 110);
  assert.equal(ringOf(5, 200, 720), 432, 'never most of the picture');
});

test('with the bells at a stone the eye is beyond the craft from it: the stone in the middle of the picture, the craft before it and not over it', () => {
  const P = [100, 200, 300], stone = [100, 200 + 150, 300 + 40], up = [0, 0, 1], e = stoneEyeOf(P, stone, up), sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a);
  const looks = sub(e.target, e.eye), toCraft = sub(P, e.eye), off = Math.acos(dot(looks, toCraft) / (len(looks) * len(toCraft))) * 180 / Math.PI;
  assert.deepEqual(e.target, stone);
  assert.ok(len(looks) > len(sub(stone, P)) + 0.9 * STONE_EYE.back, 'the craft is between the eye and the stone');
  assert.ok(off > 8 && off < 30 && len(toCraft) > 25 && len(toCraft) < 40, `the craft ${off.toFixed(0)} degrees from the stone in the picture, ${len(toCraft).toFixed(0)} m from the eye`);
  assert.ok(Math.abs(len(e.up) - 1) < 1e-9 && Math.abs(dot(e.up, looks)) / len(looks) < 0.2 && dot(e.up, up) > 0.9);
});

test('the numbers of nerve lie over no mark in the sky: under it or over it, whichever is nearer, and where they were if that is clear', () => {
  const size = [226, 74], room = [70, 610], over = ([x, y], b) => x < b[2] && x + size[0] > b[0] && y < b[3] && y + size[1] > b[1];
  // as a stranger saw it at Mach 1: the box at 936, 262 and "Dallas · 18.4 km" at 1137 to 1245, 320 to 346
  const dallas = [1137, 320, 1245, 346];
  assert.ok(over([936, 262], dallas));
  const to = clearOf([936, 262], size, [dallas], room);
  assert.ok(!over(to, dallas) && to[0] === 936 && to[1] < 262 && to[1] >= room[0], `${to}`);
  assert.deepEqual(clearOf([936, 300], size, [dallas], room), [936, 354]);   // nearer under it
  assert.deepEqual(clearOf([400, 262], size, [dallas], room), [400, 262]);   // clear: as it was
  assert.deepEqual(clearOf([936, 262], size, [], room), [936, 262]);
  // two marks, one over the other: clear of both; and at the top of the picture only under is left
  const two = [dallas, [1100, 230, 1250, 256]], clear = clearOf([936, 262], size, two, room);
  assert.ok(two.every((b) => !over(clear, b)), `${clear}`);
  assert.deepEqual(clearOf([936, 72], size, [[1000, 80, 1100, 106]], room), [936, 114]);
});

test('what a row came to is said where it tells more than the row\'s own words', () => {
  const mach = { ask: 'mach', mach: 1 };
  assert.deepEqual([0, 1.0, 1.004, 1.24].map((got) => gotWords(mach, got)), ['', '', '', 'Mach 1.24']);
  assert.equal(gotWords({ ask: 'hold', secs: 12 }, 7.2), '7 s');
});

test('a line that names a key is known for one, and a line that names none is not', () => {
  for (const l of ['Hold S: lift off', 'hold = and let it run', '6 to hover, a kilometre before the platform', 'Over its deck by W A S D, and − down onto it', 'Space has the crew fly it', 'G puts the wheels down']) assert.ok(namesKey(l), l);
  for (const l of ['Out over the towers, toward the Sun', 'Glide it in, and stop on 17C: GEAR puts the wheels down', 'Up the glacier, and slowly by the hut at the pass: 165 m/s', 'THR to the top, and let it run', 'HOVER, a kilometre before the platform']) assert.ok(!namesKey(l), l);
});

test('the first job\'s line says what is to be done now: to take off on the ground, to climb once off it, and to a thumb what a thumb does', () => {
  const job = jobOf('first-light'), j = { next: 1, settled: 0, stage: 0, t: 12 }, rows = { stands0: 0, got0: 0 };
  assert.equal(lineOf(job, j, rows), 'Take off: let it run, then hold S to lift the nose');
  assert.equal(lineOf(job, j, rows, { touch: true }), 'Take off: let it run, then stick back');
  // 14 m up it is not asked to lift off (the row stands until 25 m), with keys or without
  for (const touch of [false, true]) assert.equal(lineOf(job, j, rows, { air: true, touch }), 'Off the ground: keep the nose up, and climb');
  assert.doesNotMatch(JOBS.flatMap((x) => x.asks.map((q) => q.line)).join(' '), /the numbers/);
  // the air's line is the taking off's alone, and the thumb's goes with a line
  const j3 = { next: 3, settled: 0, stage: 1, t: 60 }, r3 = { stands0: 1, stands1: 1, stands2: 0 };
  assert.match(lineOf(job, j3, r3, { air: true }), /^And faster than sound: hold = and let it run/);
  assert.match(lineOf(job, j3, r3, { air: true, touch: true }), /^And faster than sound: THR to the top, and let it run/);
  const t20 = jobOf('twenty-seconds'), j1 = { next: 1, settled: 0, stage: 0, t: 30 }, r1 = { stands0: 0, got0: 0 };
  assert.match(lineOf(t20, j1, r1, { touch: true }), /^HOVER, a kilometre before the platform/);
  assert.match(lineOf(t20, j1, r1, { touch: true, hover: true }), /^THR down onto the deck/);
  assert.match(lineOf(t20, j1, r1, { touch: true, hover: true, own: true, stand: { is: 'left', far: 500, off: -150 } }), /^The deck is behind you: turn the nose round$/);
  assert.match(lineOf(t20, j1, r1, { touch: true, far: 300 }), /^Too near to stop by it: RESTART$/);
  assert.throws(() => rowOf({ must: 0, ask: 'up', over: 5, line: 'up', thumb: 'hold S', words: 'up' }, 'x'), /thumb/);
  assert.throws(() => rowOf({ must: 0, ask: 'mach', mach: 1, line: 'fast', air: 'faster', words: 'fast' }, 'x'), /air/);
});

test('the line of a thing to do on the hover: when to ask for it and when it is too late, hands off while it stops and turns, the key that brings the ring onto the place, and down only over it', () => {
  const job = jobOf('twenty-seconds'), j = { next: 1, settled: 0, stage: 0, t: 30 }, rows = { stands0: 0, got0: 0 }, at = (is, more = {}) => lineOf(job, j, rows, { hover: is !== 'stops', stand: { is, far: 500, off: 0, ...more } });
  assert.match(lineOf(job, j, rows, { eta: 170 }), /^6 to hover, a kilometre before the platform · the wave in 2:50$/);
  assert.match(lineOf(job, j, rows, { far: 1200 }), /^6 to hover, a kilometre/);
  assert.match(lineOf(job, j, rows, { far: 370 }), /^Too near now to stop by it: Backspace begins again$/);
  assert.match(lineOf(job, j, rows, { far: 900, past: true }), /^Too near now/);
  assert.match(lineOf(job, j, rows, { far: 5000, past: true }), /^6 to hover/, 'round again, from far off');
  assert.match(at('stops'), /^Hands off: it stops by itself, and turns to the deck$/);   // and not "6 to hover" for twenty seconds more: 6 again is to fly away
  assert.match(at('left', { off: -90 }), /^Hands off: it turns its nose to the deck$/);
  assert.match(lineOf(job, j, rows, { hover: true, own: true, stand: { is: 'left', far: 500, off: -90 } }), /^The deck is to your left: Q turns the nose to it$/);
  assert.match(lineOf(job, j, rows, { hover: true, own: true, stand: { is: 'right', far: 500, off: 40 } }), /^The deck is to your right: E turns the nose to it$/);
  assert.match(lineOf(job, j, rows, { hover: true, own: true, stand: { is: 'right', far: 500, off: 170 } }), /^The deck is behind you: Q or E turns the nose$/);
  assert.match(at('short'), /^W to the deck: let go when the ring is on it$/);
  assert.match(at('past'), /^S: back, the ring is past the deck$/);
  assert.match(at('leftward'), /^A: left/);
  assert.match(at('rightward'), /^D: right/);
  assert.match(at('on'), /^Hands off: it comes to a stand over the deck$/);
  assert.match(at('blocked'), /^Something stands in the way: = up, and over it$/);
  assert.match(at('over'), /^− down onto the deck$/);
  assert.match(lineOf(job, j, rows, { hover: true }), /^− down onto the deck$/, 'on its wheels, until they come');
  assert.match(lineOf(job, j, rows, { hover: true, stand: { is: 'short', far: 500, off: 0 }, coming: 2 }), /^Stand still · 0 of 9 aboard$/);
  assert.match(lineOf(job, { ...j, next: 2, stage: 1 }, { ...rows, stands0: 1 }, { hover: true }), /^= up, and over the wave: 120 m over the deck is enough$/);
  assert.match(lineOf(job, { ...j, next: 2, stage: 1 }, { ...rows, stands0: 1 }, { hover: true, above: 119 }), /^= up/);
  assert.match(lineOf(job, { ...j, next: 2, stage: 1 }, { ...rows, stands0: 1 }, { hover: true, above: 121, touch: true }), /^High enough: here it comes$/);
  assert.match(lineOf(job, { ...j, next: 2, stage: 1 }, { ...rows, stands0: 1 }, { hover: true, touch: true }), /^THR up: 120 m over the deck is enough$/);
  for (const is of Object.keys(STAND_LINES)) assert.ok(lineOf(job, j, rows, { hover: true, own: true, stand: { is, far: 500, off: -150 }, eta: 100 }).length <= 72, is);
  // on a phone held on its side a row of the line has room for some 66 letters: every line of this job for a thumb stands in one, with the wave's time after it
  const thumbs = [...Object.values(STAND_LINES).map((l) => l[1].replace('%', 'the deck')), ...job.asks.flatMap((q) => [q.thumb, q.hoverThumb, q.closeThumb, q.enoughLine, q.doing && `${q.doing} · 0 of 9 aboard`]).filter(Boolean)];
  for (const w of thumbs) assert.ok(`${w} · the wave in 0:00`.length <= 64, `${w}: ${`${w} · the wave in 0:00`.length}`);
  // every one of them for a thumb too, with no key named in it; and with keys, each names the one key to hold, or says hands off
  for (const [is, [keys, thumb]] of Object.entries(STAND_LINES)) {
    assert.ok(!namesKey(thumb.replace('%', 'the deck')), `${is}: ${thumb}`);
    assert.ok(namesKey(keys) || /^Hands off/.test(keys), `${is}: ${keys}`);
  }
});

test('to a stand over a place: what is to be done next goes by the ring on the ground, and the page\'s foot turns the nose to the place until the pilot\'s own is on the pedals', () => {
  // the craft at the site's middle, 90 m up, the hover holding it with its nose north (the start point's north: lat 0 for the reckoning); the place 500 m east
  const H = (more = {}) => ({ on: 1, phase: HOVER.hold, heading: 0, forward: 0, right: 0, near: 0, spotE: 0, spotN: 0, spotU: 0, ...more }), P = [0, 0, 90], is = (at, more) => standOf(at, H(more), P, 0).is;
  assert.equal(standOf([500, 0, 40], H({ on: 0 }), P, 0), null);
  assert.equal(standOf([500, 0, 40], H({ phase: HOVER.down }), P, 0), null);
  assert.equal(standOf(null, H(), P, 0), null);
  assert.equal(is([500, 0, 40], { phase: HOVER.rear }), 'stops');
  const east = standOf([500, 0, 40], H(), P, 0);
  assert.deepEqual([east.is, Math.round(east.far), Math.round(east.off)], ['right', 500, 90]);
  assert.equal(is([-500, 0, 40]), 'left');
  assert.equal(is([0, 500, 40]), 'short');
  assert.equal(is([0, 500, 40], { spotN: 495 }), 'on');
  assert.equal(is([0, 500, 40], { spotN: 560 }), 'past');
  assert.equal(is([0, 500, 40], { spotN: 495, spotE: 30 }), 'leftward');
  assert.equal(is([0, 500, 40], { spotN: 495, spotE: -30 }), 'rightward');
  // going at it, the ring is called on it a second before it is: a hand lets go that much after it is told to
  assert.equal(is([0, 500, 40], { spotN: 460, forward: 0 }), 'short');
  assert.equal(is([0, 500, 40], { spotN: 460, forward: 35 }), 'on');
  assert.equal(is([0, 500, 40], { near: 1 }), 'blocked');
  assert.equal(is([0, 8, 40]), 'over');
  assert.equal(is([0, 6, 40], { forward: 6 }), 'on', 'over it, and not standing yet');
  // the craft stands a little off its ring: where the ring is on the place the craft is over it, and never waits between the two
  assert.ok(STAND.over > STAND.on + 1);
  assert.equal(is([0, STAND.on + 1, 40], { spotN: 1.5 }), 'over');
  // over it, and something solid has stopped it going down, as the quarters' wall does a tail: not "down" for ever, but the key toward the place's middle
  assert.equal(is([0, 6, 40], { near: 1 }), 'short');
  assert.equal(is([-6, 0, 40], { near: 1 }), 'leftward');
  assert.equal(is([60, 60, 40]), 'short', 'close by, the nose is left alone, and the ring\'s keys say the way');
  // the foot: the page's turns toward the place, slower as it comes onto it, and lets the pedals be within half a degree; the pilot's has them from its first touch
  const m = {};
  assert.equal(noseHand(standOf([500, 0, 40], H({ phase: HOVER.settle }), P, 0), 0, m), 0);
  assert.equal(noseHand(east, 0, m), 1);
  assert.ok(noseHand({ is: 'short', far: 500, off: -4 }, 0, m) < -0.2 && noseHand({ is: 'short', far: 500, off: -4 }, 0, m) > -0.5);
  assert.equal(noseHand({ is: 'short', far: 500, off: 0.3 }, 0, m), 0);
  assert.equal(noseHand({ is: 'short', far: STAND.eases - 1, off: 20 }, 0, m), 0, 'nearly there');
  assert.equal(noseHand({ is: 'over', far: 5, off: 90 }, 0, m), 0);
  assert.equal(noseHand(east, -1, m), -1);
  assert.equal(noseHand(east, 0, m), 0, 'and it is the pilot\'s from then on');
  assert.equal(noseHand({ is: 'stops' }, 0, m), 0);
  assert.equal(noseHand(east, 0, m), 1, 'until the hover is asked for anew');
  // how far a place is, and that it is behind the nose
  const s = { siteE: 0, siteN: 0, siteU: 50, hdg: 0 };
  assert.deepEqual([Math.round(placeFrom([0, 900, 50], s, 0).far), placeFrom([0, 900, 50], s, 0).past, placeFrom([0, -900, 50], s, 0).past], [900, false, true]);
});

test('on the way to a stand the eye is lifted until the ring on the ground is seen before the craft; and what is seen again of a craft that stood in the air is not its underside', () => {
  // the chase's eye as the page has it over a craft that hovers 90 m up, the nose north: 70 m from it and 0.3 rad over the level; the ring 200 m ahead on the water, as at 40 m/s
  const P = [0, 0, 90], up = [0, 0, 1], base = { eye: [0, -67, 111], target: [0, 0, 87], up }, spot = [0, 200, 0], seen = standEyeOf(base, P, up, spot);
  // where a place stands in the picture, degrees right of its middle and over it
  const on = (cam, at) => { const f = unit(sub(cam.target, cam.eye)), r = unit(cross(f, cam.up)), u = cross(r, f), v = sub(at, cam.eye), z = dot(v, f); return [Math.atan2(dot(v, r), z) * 180 / Math.PI, Math.atan2(dot(v, u), z) * 180 / Math.PI]; };
  const hull = [[0, 18, 90], [0, 9, 90], P, [0, -9, 89], [0, -18, 88]], apart = (cam, at) => Math.min(...hull.map((b) => Math.hypot(on(cam, at)[0] - on(cam, b)[0], on(cam, at)[1] - on(cam, b)[1])));
  // from the chase the ring is behind the craft's tail in the picture; lifted, it is over the nose and clear of it, and the craft and the ring are both in the picture
  assert.ok(apart(base, spot) < 2.5 && on(base, spot)[1] < on(base, hull[0])[1], `the chase: ${apart(base, spot).toFixed(1)} degrees from the hull`);
  assert.ok(apart(seen, spot) > 4 && on(seen, spot)[1] > on(seen, hull[0])[1], `lifted: ${apart(seen, spot).toFixed(1)} degrees from the hull`);
  for (const at of [spot, ...hull]) assert.ok(Math.abs(on(seen, at)[0]) < 1 && Math.abs(on(seen, at)[1]) < 26, `${at} stands at ${on(seen, at).map((v) => v.toFixed(0))} degrees`);
  // straight behind still, so that forward is up the picture; higher, and further off
  assert.ok(seen.eye[2] > 140 && Math.abs(seen.eye[0]) < 1e-9 && seen.eye[1] < -60, `${seen.eye}`);
  // and standing over a deck 40 m up the ring is under the tail, where it is seen past the plumes
  const down = standEyeOf(base, P, up, [0, 0, 40]);
  assert.ok(on(down, [0, 0, 40])[1] < on(down, hull[4])[1] - 5 && on(down, [0, 0, 40])[1] > -24, `${on(down, [0, 0, 40])}`);
  assert.deepEqual(standEyeOf(base, P, up, spot, 0).eye.map((v) => Math.round(v * 1e6) / 1e6), base.eye);
  assert.ok(STAND_EYE.turns > 0.5 && STAND_EYE.turns < 3);
  // the tape of a craft that stands still 90 m up, nose north; and of one that goes by at 150 m/s
  const tape = (v) => ({ from: 0, to: 20, at(t, into) { into.s = { siteE: 0, siteN: v * t, siteU: 90, qw: 1, qx: 0, qy: 0, qz: 0, t }; return into; } }), shot = { cam: 'by', at: 10, from: 8, to: 12 };
  const stood = setUp(shot, tape(0), { s: {} }), went = setUp(shot, tape(150), { s: {} }), there = tape(0).at(9.3, { s: {} }).s;
  assert.ok(stood.eye[2] > there.siteU + 5 && Math.hypot(stood.eye[0] - there.siteE, stood.eye[1] - there.siteN) > 30, `standing, the eye at ${stood.eye}`);
  assert.ok(went.eye[2] < 90 - 5, `going by, under its way: ${went.eye}`);
  const cam = reelCamera(shot, stood, there, 9.3);
  assert.ok(cam.eye[2] > cam.target[2], 'and looks down at it');
});

test('an arrow at the picture\'s edge is moved clear of the panels: up over one in the lower half, down under one in the upper', () => {
  const readouts = [12, 598, 428, 708], top = [12, 10, 606, 60], radio = [393, 652, 890, 694], h = 720;
  assert.equal(clearOfPanels(88, 650, 120, [readouts, top], h), 598 - 34);   // "the deck · 1.09 km", as a stranger saw it across the readouts
  assert.equal(clearOfPanels(640, 650, 100, [readouts, top, radio], h), 652 - 34);
  assert.equal(clearOfPanels(100, 70, 120, [readouts, top], h), 60 + 16);
  assert.equal(clearOfPanels(640, 650, 100, [readouts, top], h), 650, 'beside them, where it was');
  assert.equal(clearOfPanels(640, 360, 100, [readouts, top, radio], h), 360);
});

test('the stones\' readouts are orbit_stones.h\'s, and the hint under the line goes by where the craft is with the next of them', () => {
  const h = header('orbit_stones.h'), fields = names(h, 'OC_STONE_E', 'OC_STONE_FIELDS').map((n) => camel(n.replace('STONE_', ''))), most = number(h, 'OC_STONES');
  assert.deepEqual(STONES_OUT, [...names(h, 'OC_STONES_N', 'OC_STONES_HEAD').map((n) => camel(n.replace('STONES_', ''))), ...Array.from({ length: most }, (_, i) => fields.map((f) => `${f}${i}`)).flat()]);
  assert.equal(STONES_MOST, most);
  assert.ok(Math.abs(DRIVE - 1.2 * 60000 * 9.80665) < 1 && /T_MAX = 1\.2 \* \(M_DRY \+ M_PROP0\) \* G0/.test(header('internal.h')), 'the drive is the core\'s');
  // the craft at the site's middle, its nose east; a stone east of it, or west; what the core says of the way in (come, lacks) as it is from rest
  const s = (sas, more = {}) => ({ sas, mass: 34000, throttle: 0, siteE: 0, siteN: 0, siteU: 0, qw: 1, qx: 0, qy: 0, qz: 0, ...more });
  const k = (more) => { const r = { next: 1, e0: 600, n0: 0, u0: 0, radius0: 5, range0: 600, closing0: 2, push0: 0, miss0: 0, come: 23, ...more }; return { lacks: Math.max(0, r.come - r.closing0), ...r }; };
  assert.equal(aimOff(k({}), 0, s(0)), 0);
  assert.equal(Math.round(aimOff(k({ e0: -600 }), 0, s(0))), 180);
  assert.equal(stoneHint({ next: 0 }, s(0), SAS), '');
  assert.match(stoneHint(k({}), s(SAS.hold), SAS), /^4: the nose at the next stone$/);
  assert.match(stoneHint(k({ e0: 0, n0: 600 }), s(SAS.target), SAS), /^the nose is coming round to it: wait$/);
  assert.match(stoneHint(k({ noseOff: 20 }), s(SAS.target), SAS), /^the nose is coming round to it: wait$/, 'sliding past it, the hold has the nose off the stone: it is where the hold has it that counts');
  assert.match(stoneHint(k({ e0: 0, n0: 600, noseOff: 2 }), s(SAS.target), SAS), /^Z: go/);
  assert.match(stoneHint(k({}), s(SAS.target), SAS), /^Z: go, to 23 m\/s · 2$/);
  // the call to shut comes early by what the drive pushes on (0.27 s) and by what a hand is late (0.35 s): at 20.8 m/s2, with 12.9 m/s still lacking
  assert.match(stoneHint(k({ closing0: 11 }), s(SAS.target, { throttle: 1 }), SAS), /^X 3: fast enough; turn the bells to it$/, 'the drive pushes on a little after the lever is shut, a hand is late, and the lever stays where it is put');
  assert.match(stoneHint(k({ closing0: 9 }), s(SAS.target, { throttle: 1 }), SAS), /^Z: go/);
  assert.match(stoneHint(k({ closing0: 9, noseOff: 25 }), s(SAS.target, { throttle: 1 }), SAS), /^X: shut the drive · the nose is coming round to it: wait$/, 'the drive pushes the way the nose looks');
  assert.match(stoneHint(k({ closing0: 30 }), s(SAS.retrograde), SAS), /^the bells are coming round to it: wait$/);
  assert.match(stoneHint(k({ closing0: 30 }), s(SAS.retrograde), SAS, { lever: 1 }), /^X: shut the drive · the bells are coming round to it: wait$/);
  const west = { e0: -600 };   // the bells at it now
  assert.match(stoneHint(k({ ...west, closing0: 30 }), s(SAS.retrograde), SAS), /^the bells are at it · Z when near: 1[0-9] s$/);
  // from 30 m/s the drive stops it in 23 m; the bells 34 m off, the craft's middle 17 m more; and 0.62 s at 30 m/s for the drive and the hand: 93 m
  assert.match(stoneHint(k({ ...west, closing0: 30, range0: 96 }), s(SAS.retrograde), SAS), /^the bells are at it · Z when near: 0 s$/);
  assert.match(stoneHint(k({ ...west, closing0: 30, range0: 90 }), s(SAS.retrograde), SAS), /^Z, now: brake in its face · keep it on past the stop$/);
  assert.match(stoneHint(k({ e0: -600, n0: 520, closing0: 30, range0: 170, bellsOff: 41 }), s(SAS.retrograde), SAS), /^Z, now: brake/, 'coming faster than the bells come round, it brakes as soon as the drive brakes at all');
  assert.match(stoneHint(k({ e0: -600, n0: 520, closing0: 30, range0: 400, bellsOff: 41 }), s(SAS.retrograde), SAS), /^the bells are coming round to it: wait$/);
  assert.match(stoneHint(k({ ...west, closing0: 9, range0: 30, e0: -30, n0: 20 }), s(SAS.retrograde, { throttle: 1 }), SAS), /^Z, now: brake/, 'a stop begun is seen through, wherever the bells have swung to');
  assert.match(stoneHint(k({ e0: 600, closing0: -2, range0: 900 }), s(SAS.retrograde, { throttle: 1 }), SAS), /^X 4: the nose at it, and in again$/, 'the drive left on as the next stone becomes another is no stop begun at that one');
  assert.match(stoneHint(k({ ...west, closing0: -3, range0: 30, push0: 0.05 }), s(SAS.retrograde, { throttle: 1 }), SAS), /^Z: keep it on, it is going$/);
  assert.match(stoneHint(k({ ...west, closing0: -3, range0: 40, push0: 0.03, miss0: 180 }), s(SAS.retrograde, { throttle: 1 }), SAS), /^X 4: it is off; the nose at the next$/);
  assert.match(stoneHint(k({ ...west, closing0: 4, range0: 40, push0: 0.03, miss0: 180 }), s(SAS.retrograde, { throttle: 1 }), SAS), /^X 4: it is off/, 'shut as it stops, by what the drive pushes on: not late, which flings the craft off, and not while it still comes at the stone');
  assert.match(stoneHint(k({ ...west, closing0: 8, range0: 40, push0: 0.03, miss0: 180 }), s(SAS.retrograde, { throttle: 1 }), SAS), /^Z, now: brake/);
  assert.match(stoneHint(k({ ...west, closing0: -16, range0: 90 }), s(SAS.retrograde, { throttle: 1 }), SAS), /^X 4: far enough; the nose at it again$/);
  assert.match(stoneHint(k({ ...west, closing0: 3, range0: 900 }), s(SAS.retrograde), SAS), /^4: too slow to brake at; the nose at it$/);
  // at rest beside it there is no room to come in again and turn about: the bells to it, and the drive from there
  assert.match(stoneHint(k({ closing0: 0.5, range0: 80 }), s(SAS.target), SAS), /^3: near enough; turn the bells to it$/);
  assert.match(stoneHint(k({ closing0: 0.5, range0: 80 }), s(SAS.retrograde), SAS), /^the bells are coming round to it: wait$/);
  assert.match(stoneHint(k({ ...west, closing0: 0.5, range0: 80 }), s(SAS.retrograde), SAS), /^Z: blow at it from here$/);
  assert.match(stoneHint(k({ closing0: 0.5, range0: 200 }), s(SAS.target), SAS), /^Z: go/);
  assert.match(stoneHint(k({}), s(SAS.target), SAS, { touch: true }), /^THR up: go/);
  assert.match(stoneHint(k({ closing0: 11 }), s(SAS.target, { throttle: 1 }), SAS, { touch: true }), /^THR down, HOLD: retrograde: fast enough/);
  assert.deepEqual([hintKeys('X 3: fast enough'), hintKeys('Z, now: brake'), hintKeys('the bells are at it · Z when near: 12 s'), hintKeys('X: shut the drive · wait'), hintKeys('4: the nose')], [['X', '3'], ['Z'], [], ['X'], ['4']]);
  for (const sas of [SAS.hold, SAS.target, SAS.retrograde]) for (const closing0 of [-50, -5, 0.5, 8, 45]) for (const range0 of [10, 90, 900]) for (const throttle of [0, 1]) for (const e0 of [600, -600]) for (const touch of [false, true]) {
    const w = stoneHint(k({ closing0, range0, e0 }), s(sas, { throttle }), SAS, { touch });
    assert.ok(w.length > 8 && w.length <= (touch ? 78 : 62) && !/NaN|undefined|-\d/.test(w), w);
    if (!touch && throttle) assert.ok(/^[XZ]/.test(w), `the drive is on, and the line does not say what of it: ${w}`);
  }
  assert.ok(AIMED < BELLS && BELLS <= 25);
  assert.deepEqual([STONES_OUT.indexOf('come'), STONES_OUT.indexOf('lacks'), STONES_OUT.indexOf('noseOff'), STONES_OUT.indexOf('bellsOff')].map((i) => i >= 0), [true, true, true, true]);
});

// ---- flown ---------------------------------------------------------------------------------------------------------------

const RET_OUT = readFileSync(join(here, '..', 'src', 'return-view.js'), 'utf8').match(/export const RET_OUT = \[([^\]]+)\]/)[1].match(/\w+/g);
async function core() {
  const c = new Core(await require(built)());
  c.reset();
  c.addBlock('deck', '_oc_deck_out', '_oc_deck_out_len', DECK_OUT);
  c.addBlock('dock', '_oc_dock_out', '_oc_dock_out_len', DOCK_OUT);
  c.addBlock('ret', '_oc_return_out', '_oc_return_out_len', RET_OUT);
  c.addBlock('nerve', '_oc_nerve_out', '_oc_nerve_out_len', NERVE_OUT);
  c.addBlock('calls', '_oc_nerve_calls_out', '_oc_nerve_calls_out_len', CALLS_OUT);
  c.addBlock('job', '_oc_job_out', '_oc_job_out_len', JOB_OUT);
  c.addBlock('rows', '_oc_job_rows_out', '_oc_job_rows_out_len', JOB_ROWS_OUT);
  c.addBlock('sea', '_oc_sea_out', '_oc_sea_out_len', SEA_OUT);
  c.addBlock('rig', '_oc_rig_out', '_oc_rig_out_len', RIG_OUT);
  c.addBlock('hover', '_oc_hover_out', '_oc_hover_out_len', HOVER_OUT);
  c.addBlock('ship', '_oc_ship_out', '_oc_ship_out_len', SHIP_OUT);
  c.addBlock('ringAir', '_oc_ring_air_out', '_oc_ring_air_out_len', RING_AIR_OUT);
  c.addBlock('stones', '_oc_stones_out', '_oc_stones_out_len', STONES_OUT);
  return c;
}
const D = Math.PI / 180, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const TOWN = [21143, -14922], TURN = 7.84 * D;   // Dallas's middle and how its streets lie (skyline.cpp), as the test below has them from the towers
const uv = (u, v) => [TOWN[0] + u * Math.cos(TURN) - v * Math.sin(TURN), TOWN[1] + u * Math.sin(TURN) + v * Math.cos(TURN)];

test('the places the jobs name are where the towers are: beside the tallest\'s three walls, and over the middle of town', { skip: noCore }, async () => {
  const c = await core(), p = c.m._oc_towers_out() / 8, towers = Array.from({ length: 74 }, (_, i) => Array.from({ length: 7 }, (_, k) => c.m.HEAPF64[p + 7 * i + k]));
  const [x, y, w, d, tall, turn] = towers.reduce((a, b) => (b[4] > a[4] ? b : a));
  assert.ok(tall > 200 && Math.abs(turn - TURN) < 0.001, `${tall} m, turned ${turn / D}`);
  const sides = JOBS.find((j) => j.id === 'between-appointments').asks.filter((q) => q.ask === 'gate').map((q) => {
    const dx = q.e - x, dy = q.n - y, u = Math.cos(turn) * dx + Math.sin(turn) * dy, v = -Math.sin(turn) * dx + Math.cos(turn) * dy, ew = Math.abs(u) > Math.abs(v);
    // each frame stands out from the middle of its wall, from two metres off it to eighty and some; and square to the way past it
    const wall = Math.abs(ew ? u : v) - (ew ? w : d) / 2 - q.wide;
    assert.ok(wall > 0 && wall < 4 && Math.abs(ew ? v : u) < 3, `${q.words}: ${wall.toFixed(1)} m from the wall, ${(ew ? v : u).toFixed(1)} to a side`);
    assert.ok(Math.abs(Math.sin((q.way + turn / D - (ew ? 0 : 90)) * D)) < 0.01, `${q.words}: ${q.way} degrees`);
    const roof = tall - (x * x + y * y) / (2 * 6371000);   // in the site's axes, whose level the ground has fallen away from by here
    assert.ok(q.u + q.high < roof - 15 && q.u - q.high > roof - tall + 100, `from ${q.u - q.high} to ${q.u + q.high} m, beside a tower from ${(roof - tall).toFixed(0)} to ${roof.toFixed(0)}`);
    return ew ? (u > 0 ? 'east' : 'west') : v > 0 ? 'north' : 'south';
  });
  assert.deepEqual(sides, ['east', 'west', 'south']);
  const over = JOBS.find((j) => j.id === 'first-light').asks.find((q) => q.ask === 'pass');
  assert.ok(towers.filter((t) => Math.hypot(t[0] - over.e, t[1] - over.n) < over.within).length > 15, 'nothing much to fly over');
});

test('the Milk Run is the place\'s own: under the bridge that is built, round the gorge\'s bends, over the lake past the village, to the hut that stands at the pass', { skip: noCore }, async () => {
  const c = await core(), land = new RangeLand(c), map = mapFrom(START.lat, START.lon), job = jobOf('the-milk-run');
  const at = c.m._oc_range_built_out() / 8, n = c.m._oc_range_built_out_len() / 9, KIND = { deck: 0, arch: 1, house: 3, church: 5, hut: 10 };   // orbit_range.h's boxes: x, y, hx, hy, long, wide, low, top, kind
  const boxes = Array.from({ length: n }, (_, i) => { const [x, y, , , , , low, top, kind] = c.m.HEAPF64.subarray(at + 9 * i, at + 9 * i + 9); return { x, y, low, top, kind }; }), one = (kind) => boxes.filter((b) => b.kind === kind);
  const told = job.asks.filter((q) => q.ask === 'pass').map((q) => {
    const [x, y, h] = map.of([q.e, q.n, q.u]), w = land.way.reduce((a, b) => (Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a));
    return { x, y, h, along: w.along, off: Math.hypot(w.x - x, w.y - y), over: h - w.z, w, q, from: (b) => Math.hypot(b.x - x, b.y - y) };
  });
  for (let i = 1; i < told.length; i++) assert.ok(told[i].along > told[i - 1].along + 2000, 'in their order');
  const [bridge, gorge, village, hut] = told, deck = one(KIND.deck)[0];
  // under the bridge and nowhere else: all of its place is under the arch where that is highest, and over the water
  assert.ok(bridge.from(deck) < 3 && bridge.off < 5, `${bridge.from(deck).toFixed(1)} m from the middle of the deck`);
  const room = Math.min(...[deck, ...one(KIND.arch)].filter((b) => bridge.from(b) < bridge.q.within).map((b) => b.low - bridge.h - Math.sqrt(bridge.q.within ** 2 - bridge.from(b) ** 2)));   // m from the top of its round place up to each piece over it
  assert.ok(room > 0 && room < 15 && bridge.h - bridge.q.within > bridge.w.z && bridge.q.within >= 90, `its place reaches from ${(bridge.h - bridge.q.within).toFixed(0)} m, over the water at ${bridge.w.z.toFixed(0)}, to ${room.toFixed(1)} m under the arch`);
  assert.ok(gorge.w.rim > 500 && gorge.off < 5 && gorge.over > 80 && gorge.over < 200 && gorge.q.within < gorge.w.rim, `${gorge.q.words}: ${gorge.off.toFixed(0)} m off, ${gorge.over.toFixed(0)} up, walls of ${gorge.w.rim.toFixed(0)}`);
  // over the lake, beyond the falls, with the village's church in sight to the left
  const falls = land.way.find((w, i) => i && w.z - land.way[i - 1].z > 20), church = one(KIND.church)[0];
  assert.ok(falls && village.along > falls.along + 3000 && village.off < 5 && Math.abs(village.w.z - 700) < 0.5 && village.over > 60 && village.over < 150, `${village.along.toFixed(0)} m along, the falls at ${falls?.along.toFixed(0)}`);
  assert.ok(village.from(church) < 700 && one(KIND.house).filter((b) => village.from(b) < 800).length > 20, `the church ${village.from(church).toFixed(0)} m off`);
  // and the hut is the one that is built, at the pass: by its door, a little over its roof
  const built = one(KIND.hut)[0], pass = land.way.reduce((a, b) => (b.z > a.z ? b : a));
  assert.ok(one(KIND.hut).length === 1 && hut.from(built) < 3 && hut.h > built.top && hut.h < built.top + 15, `${hut.from(built).toFixed(1)} m from the hut, ${(hut.h - built.top).toFixed(1)} m over its roof`);
  assert.ok(Math.abs(hut.along - pass.along) < 600 && hut.off < hut.q.within && hut.q.fast < 0, `${(hut.along - pass.along).toFixed(0)} m along from the pass, ${hut.off.toFixed(0)} m off the Way`);
});

// Made-up players, one for each job: from what is on the screen, ten times a second.
const PLAYERS = {
  // off the runway, faster than sound low over the fields, slower again, round to the north of town and down the street east of the tallest tower
  'first-light': ({ s, h, m }) => {
    if (s.onGround > 0.5) { h.pitch = s.tas > 95 ? 0.7 : 0; return; }
    if (s.gear > 0.5) { h.pitch = s.pitch < 12 ? 0.4 : 0; if (s.alt > 25) h.gear = false; return; }
    const a = ontoLine(s, { from: uv(47.5, 2600), to: uv(47.5, -1300), alt: 84 }, m, { turns: 600 }), out = Math.hypot(s.siteE - TOWN[0], s.siteN - TOWN[1]);
    player(s, h, m, { at: m.stage ? a.at : [a.at[0], a.at[1], 150], speed: out > 9000 ? 400 : out > 5000 ? 230 : 180 });
  },
  // three passes: the south side, which lies ahead, and then the west and the east, from as far out as it takes to turn onto the line; and again if it was missed
  'between-appointments': ({ s, h, m, stands }) => {
    const passes = [[uv(1500, -50), uv(-1500, -50)], [uv(-50, 1500), uv(-50, -1500)], [uv(50, -1500), uv(50, 1500)]];
    m.i ??= 0;
    const [from, to] = passes[m.i], a = ontoLine(s, { from, to, alt: 172 }, m);
    if (m.stage === 1 && (a.along > 1750 || (a.along > 1000 && Math.abs(a.off) > 90))) { m.stage = 0; for (let k = 0; k < 3; k++) { m.i = (m.i + 1) % 3; if (!(stands[[2, 1, 0][m.i]] > 0)) break; } }
    player(s, h, m, { at: a.at, speed: m.stage === 0 ? 160 : 140 });
  },
  // up the valley 60 m over the river; from the narrows a hundred over it and slower, under the bridge and round the gorge's bends; over the falls, which are seen
  // from afar; fast down the lake; up the glacier, and slowly at the hut. (bold: higher under the arch, where there is less air over it, and faster through the gorge)
  'the-milk-run': ({ s, h, m, c, bold = false }) => {
    const land = (m.land ??= new RangeLand(c)), map = (m.map ??= mapFrom(START.lat, START.lon)), way = land.way, [x, y] = map.of([s.siteE, s.siteN, s.siteU]);
    m.at ??= 0;
    const ahead = (w) => (w.x - x) * w.hx + (w.y - y) * w.hy;
    while (m.at < 1700 && ahead(way[m.at]) < 2.5 * s.tas && Math.hypot(way[m.at].x - x, way[m.at].y - y) < 9000) m.at++;
    const w = way[m.at], k = w.along / 1000, hut = k > 38, over = bold ? 130 : 100;
    let top = w.z;
    for (let i = m.at; k < 30 && way[i].along < w.along + 5 * s.tas; i++) top = Math.max(top, way[i].z);
    const up = hut ? 2350 : top + (k < 8 ? 60 : k > 10.5 ? over : 60 + ((over - 60) * (k - 8)) / 2.5), at = map.at(hut ? -5530 : w.x, hut ? -390 : w.y, up);   // so far from the runway its up is not theirs
    player(s, h, m, { at: [at[0], at[1], up], speed: k < 10.5 ? 235 : k < 23.6 ? (bold ? 200 : 165) : k < 30 ? 220 : k < 36.5 ? 190 : 135 });
  },
  // the crew has it from the start, and docks it: that much anybody can do
  'house-call': ({ c, s, stands }) => {
    const auto = Math.round(s.auto);
    if (!(stands[0] > 0)) { if (auto !== AUTO.crew) c.auto(AUTO.crew); } else if (auto !== AUTO.dock && s.phase >= 6) c.auto(AUTO.dock);
  },
  // the thrusters' keys, as the challenge's pilot has them (challenges.test.mjs): in as fast as the way left allows, kept in the middle
  'knock-gently': ({ s, h, dock: d }) => {
    const key = (e) => (e > 0.015 ? 1 : e < -0.015 ? -1 : 0);
    h.tx = key(clamp(0.05 * d.gap, 0.1, 1.5) - d.closing);
    h.ty = key(clamp(-0.3 * d.offY, -0.5, 0.5) - d.rateY);
    h.tz = key(clamp(-0.3 * d.offZ, -0.5, 0.5) - d.rateZ);
  },
  // low over the sea to the platform, the hover asked for by it, the keys tapped until the deck is under the craft, down, and still; then up, higher than the wave
  // (bold: down already on the way there, and up only as the wave is there)
  'twenty-seconds': ({ c, s, h, m, bold = false }) => {
    const H = c.hover, r = c.rig, toShore = 320 * D, e = -(r.along * Math.sin(toShore) + r.aside * Math.cos(toShore)), n = -(r.along * Math.cos(toShore) - r.aside * Math.sin(toShore)), far = Math.hypot(e, n);
    if (!m.hover) {
      player(s, h, m, { at: [s.siteE + e, s.siteN + n, 85], speed: 200 });
      if (far < 700) { m.hover = 1; Object.assign(h, { pitch: 0, roll: 0, yaw: 0, throttle: 0.5 }); c.controls(h); assert.equal(c.m._oc_hover(1), 1, 'the hover'); }
      return;
    }
    const a = H.heading * D, tap = (off, going) => { const want = clamp(off * 0.25, -25, 25) - going; return (Math.abs(off) < 3 && Math.abs(going) < 1.5) || Math.abs(want) < 1.5 ? 0 : Math.sign(want); };
    const near = Math.round(H.phase) === HOVER.hold && far < 9 && Math.hypot(H.forward, H.right) < 3;
    if (m.hover === 1 && near) m.hover = 2;
    if (m.hover === 2 && c.rows.stands0 > 0) m.hover = 3;
    const moves = m.hover === 1 && H.phase >= HOVER.settle;
    h.pitch = moves ? -tap(e * Math.sin(a) + n * Math.cos(a), H.forward) : 0;
    h.roll = moves ? tap(e * Math.cos(a) - n * Math.sin(a), H.right) : 0;
    h.throttle = m.hover === 3 ? (c.sea.over < 170 && !(bold && c.sea.waveEta > 15.5) ? 1 : 0.5) : (m.hover === 2 && !(r.onDeck > 0.5)) || (bold && moves && far < 400 && r.above > 14) ? 0 : 0.5;   // the lever: up, down, and its middle
  },
  // a practised hand, the core's own way (test_stones.cpp), by the readouts: the nose where its hold has it (4); the drive until the craft's way in lacks nothing; the bells to
  // it (3); the drive again from where that stops the craft forty metres off, and kept on until the stone is off; and beside one that is not, blown at from there
  stones: ({ c, s, h, m }) => {
    const k = c.stones, next = Math.round(k.next) - 1, t = s.t;
    h.throttle = 0;
    if (next < 0) return;
    const range = k[`range${next}`], closing = k[`closing${next}`], push = DRIVE / s.mass, lags = 0.27 * push, beside = range < 110 && Math.abs(closing) < 3;
    if (next !== m.was) Object.assign(m, { was: next, stage: 0, since: t });
    if (m.stage === 0) {
      if (k.lacks < 0.2 * k.come + 1 || beside) { m.stage = 2; c.sas(SAS.retrograde); }
      else if (Math.round(s.sas) !== SAS.target) c.sas(SAS.target);
      else if (t - m.since > 1 && k.noseOff < 3) m.stage = 1;
    } else if (m.stage === 1) {
      h.throttle = k.lacks > lags ? 1 : 0;
      if (!h.throttle) { m.stage = 2; c.sas(SAS.retrograde); }
    } else {
      const late = range < (closing * closing) / (2 * 0.92 * push) + 34 + 17 + 0.27 * Math.max(0, closing);
      if (m.stage === 2 && k.bellsOff < BELLS && (late || beside)) m.stage = 3;
      else if (m.stage === 2 && closing < 1 && !beside) m.was = -1;   // past it: again
      if (m.stage === 3) { const over = closing <= -20 + lags || (closing <= lags && k[`miss${next}`] > 170); h.throttle = over ? 0 : 1; if (over) m.was = -1; }
    }
  },
  // the glide: the nose where it keeps the speed, what is too high flown off from side to side across the line, then the gear, a flare and the brakes
  'the-quiet-one': ({ s, h, m }) => {
    const c = Math.cos(0.3 * D), n = Math.sin(0.3 * D), along = -(s.siteN * c + s.siteE * n), off = -(s.siteE * c - s.siteN * n);
    const was = m.was || [along - s.tas * 0.1, off, s.t - 0.1], dt = Math.max(1e-3, s.t - was[2]);
    m.was = [along, off, s.t];
    const drift = (off - was[1]) / dt, on = (along - was[0]) / dt, angle = Math.atan2(drift, Math.max(20, on)) / D;
    if (s.onGround > 0.5) { h.pitch = clamp(-s.pitch / 10, -0.6, 0.3); h.roll = 0; h.yaw = clamp(-off * 0.03 - drift * 0.15, -1, 1); h.brake = s.tas < 90 ? 1 : 0; return; }
    if (s.alt < 450) h.gear = true;
    const over = s.alt - (285 - along) / 5.75;
    if (over < 260 || s.alt < 900) m.side = 0; else m.side = !m.side ? 1 : off * m.side > 450 ? -m.side : m.side;
    const course = m.side ? 48 * m.side : clamp(-off * 0.09, -40, 40), low = s.alt < 75, bank = clamp((course - angle) * 1.6, low ? -10 : -48, low ? 10 : 48);
    h.roll = clamp((bank - s.roll) / 40, -0.5, 0.5);
    const sink = -clamp((s.alt - 3) * 0.27, 0.7, 24), more = clamp((sink - s.vs) * 0.8, -3, 4), attack = 4.8 * (122 / s.tas) ** 2 * (1 + more / 9.81);
    const nose = low ? Math.asin(s.vs / s.tas) / D + attack : clamp((s.tas - 115 - (m.side ? 0 : clamp(over * 0.35, 0, 45))) * 0.8, -12, 10) - 5;
    h.pitch = clamp((nose - s.pitch) * (low ? 0.3 : 0.05), -0.5, 0.5);
  },
  // from the autoland's fix to the pad in the deck's hold, as somebody does it on a first evening (bold: braking later; short: down two hundred metres
  // before the pad, on the bare deck)
  'night-shift': ({ h, deck, bold = false, short = false }) => holdHand(deck, h, { brakes: bold ? 1.4 : 1, short: short ? 200 : 0 }),
  // round the Ring's floor against the spin, as somebody does it on a first evening: 40 m up at 200 m/s, which is well under the speed that weighs nothing
  // (high: over the thick air most of the way; bold: a practised hand at 400 m/s, which is faster than sound; faster still, and the guard takes the craft at a yoke)
  'once-round': ({ h, m, deck, c, high = false, bold = false }) => floorHand(deck, c.ringAir, h, m, bold ? { high: 35, speed: 400, fine: true } : { high: high ? 85 : 35, speed: 200 }),
};

// Flies one as the page does: put where it begins, the guard and nerve on, the hands free, the job begun; then its player, till it is over.
export async function flyJob(c, job, hand, most = job.minutes > 6 ? 2400 : 600) {
  c.m._oc_scene(0);
  assert.equal(c.m._oc_scene(SCENE[job.scene]), 1, job.scene);
  c.m._oc_guard(1);
  c.m._oc_nerve(job.nerve === 'ring' ? NERVE.ring : NERVE.earth);   // as the page asks (game-view.js)
  c.m._oc_hands(1);
  c.read();
  if (Math.round(c.s.auto) !== AUTO.off) c.auto(AUTO.off);
  assert.equal(beginJob(c, job), true, `${job.name}: the core does not know what it asks`);
  const h = { ...handsFor(c.s, c.deck, SAS), ...(job.ready || {}) }, m = {}, t0 = c.s.t, news = new NerveNews(), acts = [], lines = new Set();
  news.look(c.nerve, c.calls);
  // the line as the page has it (game-log.js, line), and the page's foot on the pedals on the way to a stand over a place (steer)
  const foot = {}, standing = () => { const q = job.asks[Math.round(c.job.next) - 1]; return q && q.at && q.hover ? standOf(q.at, c.hover, [c.s.siteE, c.s.siteN, c.s.siteU]) : null; };
  const lineNow = () => { const q = job.asks[Math.round(c.job.next) - 1]; return lineOf(job, c.job, c.rows, { above: q && q.enough ? (c.rig.gone > 0.5 ? Infinity : c.rig.above) : 0, coming: c.rig.coming, hover: c.hover.on > 0.5 && (Math.round(c.hover.phase) === HOVER.hold || Math.round(c.hover.phase) === HOVER.down), stand: standing(), own: Boolean(foot.own), ...(q && q.close ? placeFrom(q.at, c.s) : {}) }); };
  while (Math.round(c.job.now) === JOB.on && c.s.t - t0 < most) {
    hand({ c, s: c.s, h, m, dock: c.dock, deck: c.deck, job: c.job, stands: job.asks.map((_, i) => c.rows[`stands${i}`]), line: lineNow() });
    c.controls({ ...h, yaw: noseHand(standing(), h.yaw || 0, foot) });
    c.step(5);
    acts.push(...news.look(c.nerve, c.calls).filter((e) => e.act));
    const line = lineNow();
    assert.doesNotMatch(line, /NaN|undefined|Infinity/);
    if (line) lines.add(line.replace(/\d+:\d\d( left)?/, '…').replace(/\d of 9/, 'some of 9').replace(/[\d.]+ km to go/, 'so far to go'));
  }
  return { now: Math.round(c.job.now), mark: Math.round(c.job.mark), t: c.job.t, nerve: c.job.banked, saved: c.job.saved, acts, lines: [...lines], j: { ...c.job }, stands: job.asks.map((_, i) => Math.round(c.rows[`stands${i}`])), got: job.asks.map((_, i) => c.rows[`got${i}`]) };
}

for (const job of JOBS) {
  test(`${job.name} can be done by hand, from where it begins, in about the time it says`, { skip: noCore }, async (t) => {
    const c = await core();
    assert.ok(PLAYERS[job.id], `nobody has flown ${job.id}: a player for it goes here`);
    const r = await flyJob(c, job, PLAYERS[job.id]);
    t.diagnostic(`${saidOf(job, r.j)}: ${job.asks.map((q, i) => `${r.stands[i] > 0 ? '+' : '-'} ${q.words} ${gotWords(q, r.got[i], c.ret)}`).join(' | ')}; nerve ${points(r.nerve)}, saved ${r.saved}; ${r.lines.join(' > ')}`);
    assert.equal(r.now, JOB.done, saidOf(job, r.j));
    const runs = job.keys.some(([k]) => k === '.') ? 4 : 1;   // a long one, whose card says that time runs faster at a key: most of it at ten times and more
    assert.ok(r.t < job.minutes * 60 * 1.4 * runs, `${r.t.toFixed(0)} s, and the log says ${job.minutes} minutes`);
    assert.ok(MARKS[r.mark] && r.lines.length >= new Set(job.asks.filter((q) => q.must !== undefined).map((q) => q.line)).size);
    // the same hands again: the same job, to the point
    const again = await flyJob(c, job, PLAYERS[job.id]);
    assert.deepEqual([again.t, again.mark, again.nerve, again.acts.length], [r.t, r.mark, r.nerve, r.acts.length]);
  });
}

test('First Light: down a street with a tower on either side and under their roofs is between two of the towers, as its words say; over the roofs is not', { skip: noCore }, async (t) => {
  const c = await core(), job = jobOf('first-light'), row = job.asks.findIndex((q) => q.act === 'thread');
  // the job's own player, down the street east of the tallest tower: no moment with a wall square on either side under 105 m apart, which is nerve's THREADED
  const r = await flyJob(c, job, PLAYERS['first-light']);
  t.diagnostic(`${saidOf(job, r.j)}; ${r.acts.map(actWords).join(', ')}`);
  assert.ok(!r.acts.some((a) => a.act === ACT.thread || a.act === ACT.edge), r.acts.map(actWords).join(', '));
  assert.deepEqual([r.now, r.stands[row], r.mark], [JOB.done, 1, 3], saidOf(job, r.j));
  // the same over the roofs, 150 m up all the way: not between them
  const high = await flyJob(c, job, ({ s, h, m }) => {
    if (s.onGround > 0.5 || s.gear > 0.5) return PLAYERS['first-light']({ s, h, m });
    const a = ontoLine(s, { from: uv(47.5, 2600), to: uv(47.5, -1300), alt: 150 }, m, { turns: 600 }), out = Math.hypot(s.siteE - TOWN[0], s.siteN - TOWN[1]);
    return player(s, h, m, { at: [a.at[0], a.at[1], 150], speed: out > 9000 ? 400 : out > 5000 ? 230 : 180 });
  });
  t.diagnostic(`over them: ${saidOf(job, high.j)}; ${high.acts.map(actWords).join(', ')}`);
  assert.deepEqual([high.now, high.stands[row]], [JOB.done, 0], high.acts.map(actWords).join(', '));
});

test('the Milk Run flown steadily is done without a word from the guard, under the bridge once; and boldly, beautifully', { skip: noCore }, async (t) => {
  const c = await core(), job = jobOf('the-milk-run'), under = (r) => r.acts.filter((a) => a.act === ACT.under);
  const r = await flyJob(c, job, PLAYERS['the-milk-run']), b = await flyJob(c, job, (x) => PLAYERS['the-milk-run']({ ...x, bold: true }));
  for (const [who, f] of [['steadily', r], ['boldly', b]]) t.diagnostic(`${who}: ${saidOf(job, f.j)}; ${under(f).map(actWords).join(', ')}; at the most ${f.got[4].toFixed(0)} m over the ground; nerve ${points(f.nerve)}, saved ${f.saved}`);
  assert.deepEqual([r.now, r.mark, r.saved, under(r).length], [JOB.done, 1, 0, 1], saidOf(job, r.j));
  assert.ok(under(r)[0].size > 50 && under(r)[0].size < 110 && r.got[4] < 450, `${under(r)[0].size} m of air; ${r.got[4]} m over the ground`);
  assert.deepEqual([b.now, b.mark, under(b).length], [JOB.done, 3, 1], saidOf(job, b.j));
  assert.ok(under(b)[0].size < 50 && b.t < 225 && b.t < r.t - 5, `${under(b)[0].size} m of air, in ${b.t.toFixed(0)} s`);
});

test('Twenty Seconds beautifully: down soon, and up only as the wave is there', { skip: noCore }, async (t) => {
  const c = await core(), job = jobOf('twenty-seconds'), r = await flyJob(c, job, (x) => PLAYERS['twenty-seconds']({ ...x, bold: true }));
  t.diagnostic(`${saidOf(job, r.j)}: ${job.asks.map((q, i) => `${r.stands[i] > 0 ? '+' : '-'} ${q.words} ${gotWords(q, r.got[i], c.ret)}`).join(' | ')}; saved ${r.saved}`);
  assert.equal(r.now, JOB.done, saidOf(job, r.j));
  assert.equal(r.mark, 3);
});

test('Stones by one who does only what stands under the line: the keys it begins with, and hands off when it begins with none', { skip: noCore }, async (t) => {
  const c = await core(), job = jobOf('stones'), seen = new Set();
  const r = await flyJob(c, job, ({ s, h }) => {
    const hint = stoneHint(c.stones, s, SAS, { lever: h.throttle }), keys = hintKeys(hint);
    seen.add(hint.replace(/[\d.]+( m\/s| s)/g, 'n').replace(/· \d+$/, '· n'));
    if (keys.includes('Z')) h.throttle = 1;   // the lever stays where a key has put it
    if (keys.includes('X')) h.throttle = 0;
    if (keys.includes('4') && Math.round(s.sas) !== SAS.target) c.sas(SAS.target);
    if (keys.includes('3') && Math.round(s.sas) !== SAS.retrograde) c.sas(SAS.retrograde);
  });
  t.diagnostic(`${saidOf(job, r.j)}: ${(r.got[2] / 1000).toFixed(1)} t left, touched ${c.stones.touched}; ${[...seen].join(' > ')}`);
  assert.equal(r.now, JOB.done, saidOf(job, r.j));
  assert.ok(c.stones.touched === 0 && seen.size >= 7);
});

// A person's hand is 0.2 to 0.4 s late on a keyboard, and looks at a line of words twice a second or so; the drive is 20 m/s2, so that a key 0.4 s late is 8 m/s, or a dozen
// metres of the way to a stone. The line under the job is early by that, and the way it tells has room for more (tools/stones-fair.mjs has the whole table).
test('Stones is fair to a slow hand: whole keys by the line alone, looked at two or four times a second and 0.3 to 0.5 s late, on its own lot and on four others', { skip: noCore }, async (t) => {
  const c = await core(), tries = [];
  for (const seed of [null, 1, 2, 3, 5]) for (const looks of [0.25, 0.5]) for (const lag of [0.3, 0.4, 0.5]) tries.push({ seed, looks, lag, ...flyStones(c, { seed, looks, lag }) });
  const own = tries.filter((r) => r.seed === null), done = (list) => list.filter((r) => 'DWB'.includes(r.mark)).length, the = own.find((r) => r.looks === 0.5 && r.lag === 0.4);
  t.diagnostic(tries.map((r) => `${r.seed ?? 'own'} ${r.looks} ${r.lag}: ${r.mark} ${r.t.toFixed(0)} s`).join(', '));
  assert.ok(!tries.some((r) => r.mark === 'X'), 'a wreck');
  assert.ok(tries.every((r) => r.first > 0 && r.first < 90), 'the first stone was not off in a minute and a half');
  assert.ok('DWB'.includes(the.mark) && the.t < 300, `0.4 s late, twice a second, its own lot: ${the.mark} after ${the.t.toFixed(0)} s`);
  assert.ok(done(own) >= 5 && done(tries) >= 26, `${done(own)} of ${own.length} on its own lot, ${done(tries)} of ${tries.length} in all`);
  // and something is left to be good at: a slow hand does not have it beautifully every time
  assert.ok(tries.filter((r) => r.mark === 'B').length < 0.6 * tries.length);
});

// Somebody who has not flown it: the hover asked for where the line says, or sooner or later than that; then the keys held by the ring on the deck, coarse and late; − down;
// and = when all are in, a second and a half after the dispatcher has said so. up: s before the crest at which the lever goes up, if that is later.
const stranger = ({ at = 1000, lag = 0.4, looks = 0.5, up = 1e9 } = {}) => ({ c, s, h, m }) => {
  // (to the job's mark, which stands 6 m seaward of the deck's middle: a craft set down 10 m shoreward of that middle with its tail to the quarters is stopped 12 m up by their wall)
  const H = c.hover, r = c.rig, toShore = 320 * D, along = r.along + 6, e = -(along * Math.sin(toShore) + r.aside * Math.cos(toShore)), n = -(along * Math.cos(toShore) - r.aside * Math.sin(toShore)), far = Math.hypot(e, n);
  m.ship = Math.min(m.ship ?? 1e9, Math.hypot(r.along + RIG.along - c.ship.along, r.aside - c.ship.aside));   // level, m, to the ship's middle
  if (!m.hover) {
    player(s, h, m, { at: [s.siteE + e, s.siteN + n, 50], speed: 200 });
    if (far < at) { m.hover = 1; Object.assign(h, { pitch: 0, roll: 0, yaw: 0, throttle: 0.5 }); c.controls(h); assert.equal(c.m._oc_hover(1), 1, 'the hover'); }
    return;
  }
  if (m.hover === 1 && Math.round(H.phase) === HOVER.hold && far < 16 && Math.hypot(H.forward, H.right) < 2.5) m.hover = 2;
  if (m.hover === 2 && far > 24 && !(r.onDeck > 0.5)) m.hover = 1;   // drifted off it on the way down: over it again first
  if (m.hover === 2 && c.rows.stands0 > 0) { m.hover = 3; m.in = s.t; m.inEta = c.sea.waveEta; }
  const lever = m.hover === 3 ? (s.t > m.in + 1.1 && c.sea.waveEta < up ? 1 : 0.5) : m.hover === 2 && !(r.onDeck > 0.5) ? 0 : 0.5;
  hoverer(s, H, h, m, { e, n, lever, lag, looks });
};

test('Twenty Seconds by somebody who has not flown it: a coarse hand, late, the guard on and the ship there; asked for where the line says, and sooner, and later', { skip: noCore }, async (t) => {
  const job = jobOf('twenty-seconds');
  assert.match(job.asks[0].line, /a kilometre before/);
  for (const [at, lag, looks] of [[1000, 0.4, 0.5], [2000, 0.4, 0.5], [500, 0.4, 0.5], [1000, 0.8, 1]]) {
    const c = await core(), notes = {}, r = await flyJob(c, job, (x) => { stranger({ at, lag, looks })(x); Object.assign(notes, x.m); });
    assert.equal(r.now, JOB.done, `6 at ${at} m: ${saidOf(job, r.j)}`);
    t.diagnostic(`6 at ${at} m, ${lag} s late: ${saidOf(job, r.j)}; all in ${(job.wave - notes.inEta).toFixed(0)} s after the start, ${notes.inEta.toFixed(0)} s before the crest, which went ${r.got[1].toFixed(0)} m under; the ship cast off and ${c.ship.speed.toFixed(1)} m/s, never nearer than ${notes.ship.toFixed(0)} m; saved ${r.saved}`);
    assert.equal(r.now, JOB.done, `6 at ${at} m: ${saidOf(job, r.j)}`);
    assert.ok(notes.inEta > number(header('orbit_rig.h'), 'OC_RIG_LAST_S') + 8, `6 at ${at} m: the last was in ${notes.inEta.toFixed(1)} s before the crest, and that is no margin for a first evening`);
    assert.ok(r.lines.some((l) => /^− down onto the deck/.test(l)) && r.lines.some((l) => /^Stand still/.test(l)), `${r.lines}`);
    assert.ok(c.ship.along < -300, 'the ship has not gone out to meet it');
  }
});

// One who knows nothing but the line: flies on as the job begins, hands off; asks for the hover when the mark's distance is under what the line says (or twice that, or
// less), and from then on holds the key the line names for as long as it names it, whole, looked at every `looks` s and done `lag` s later.
const byTheLine = ({ at = 1000, lag = 0.4, looks = 0.5, lean = 0 } = {}) => ({ c, s, h, m, line }) => {
  const q = jobOf('twenty-seconds').asks[0], far = Math.hypot(q.at[0] - s.siteE, q.at[1] - s.siteN, q.at[2] - s.siteU), H = c.hover;
  const looked = lineHand(line, s, h, m, { lag, looks, hover: H.on > 0.5 });
  if (!m.asks && far < at + 500 && !(H.on > 0.5)) h.roll = lean;   // a hand that leans a little on the stick as it comes: the hover turns the way the craft banks, and stands on the other side of the platform
  if (looked && !m.asks && /^6 to hover/.test(line) && far < at) m.asks = s.t + lag;
  if (m.asks > 0 && s.t >= m.asks - 1e-6) { m.asks = -1; m.asked = far; h.roll = 0; c.controls(h); assert.equal(c.m._oc_hover(1), 1, 'the hover'); c.read(); }
  if (!m.held && Math.round(H.phase) === HOVER.hold) { m.held = c.job.t; m.stood = Math.hypot(c.rig.along, c.rig.aside); }
  if (!m.down && c.rig.onDeck > 0.5) { m.down = c.job.t; m.at = [c.rig.along, c.rig.aside]; }
  if (!m.in && c.rows.stands0 > 0) { m.in = c.job.t; m.inEta = c.sea.waveEta; }
  m.words = (m.words || new Set()).add(line.split(' · ')[0]);
  if ((m.seq ??= []).at(-1) !== line.split(' · ')[0]) m.seq.push(line.split(' · ')[0]);
};

test('Twenty Seconds by one who knows nothing but the line, late and coarse, from the job\'s own start: all nine aboard well before the crest in every try, and never told that the deck is behind', { skip: noCore }, async (t) => {
  const job = jobOf('twenty-seconds');
  // late and coarse; and at once and fine, which stops nearest the edge of what counts as over the deck; and leaning, which stands seaward of the platform and comes in with the nose to the quarters
  for (const [at, lag, looks, lean = 0] of [[1000, 0.4, 0.5], [1000, 0.8, 1], [2000, 0.4, 0.5], [2000, 0.8, 1], [1500, 0.8, 1], [700, 0.4, 0.5], [1000, 0, 0.1], [800, 0, 0.1], [1000, 0, 0.1, -0.3], [1000, 0.4, 0.5, -0.3], [1800, 0.4, 0.5, -0.3]]) {
    const c = await core(), m = {}, r = await flyJob(c, job, (x) => { byTheLine({ at, lag, looks, lean })(x); Object.assign(m, x.m); });
    assert.ok(m.down > 0, `6 at ${at} m, ${lag} s late${lean ? ', leaning' : ''}: never on the deck; ${[...m.words].slice(-3).join(' | ')}`);
    t.diagnostic(`6 at ${at} m, ${lag} s late, every ${looks} s${lean ? ', leaning' : ''}: ${saidOf(job, r.j)}; asked for ${m.asked.toFixed(0)} m out; holding after ${m.held.toFixed(0)} s, ${m.stood.toFixed(0)} m off; on the deck after ${m.down.toFixed(0)} s, ${m.at[0].toFixed(0)} m shoreward of its middle; all in after ${m.in.toFixed(0)} s, ${m.inEta.toFixed(0)} s before the crest, which went ${r.got[1].toFixed(0)} m under; saved ${r.saved}`);
    assert.equal(r.now, JOB.done, `6 at ${at} m, ${lag} s late: ${saidOf(job, r.j)}`);
    assert.ok(m.inEta > 40, `6 at ${at} m, ${lag} s late: the last was in ${m.inEta.toFixed(1)} s before the crest`);
    assert.ok(r.got[1] > 40 && r.got[1] < 140, `and the crest goes by where it is seen, ${r.got[1].toFixed(0)} m under one who stops going up when the line says it is enough`);
    assert.ok(r.mark >= 2 && r.saved === 0, `mark ${r.mark}, saved ${r.saved}`);
    assert.ok(![...m.words].some((w) => /behind you|to your (left|right)|Too near/.test(w)), [...m.words].join(' | '));
    assert.ok(!m.seq.slice(m.seq.indexOf('High enough: here it comes')).some((w) => /^= up/.test(w)), `high enough once, it is not asked to go up again as the deck goes: ${m.seq.slice(-4).join(' | ')}`);
    for (const w of ['6 to hover, a kilometre before the platform', 'Hands off: it stops by itself, and turns to the deck', 'W to the deck: let go when the ring is on it', '− down onto the deck', 'Stand still', '= up, and over the wave: 120 m over the deck is enough', 'High enough: here it comes']) assert.ok(m.words.has(w), `${w}: ${[...m.words].join(' | ')}`);
  }
});

test('Twenty Seconds is lost fairly: who hovers from the start is too late, and loses nobody; and whoever has the ninth in at the last moment still gets over the crest', { skip: noCore }, async (t) => {
  const job = jobOf('twenty-seconds'), last = number(header('orbit_rig.h'), 'OC_RIG_LAST_S'), boat = number(header('orbit_rig.h'), 'OC_RIG_BOAT_S');
  // the hover at once, eight kilometres out: it never gets there
  const c = await core(), far = await flyJob(c, job, stranger({ at: 9000 }));
  assert.equal(far.now, JOB.lost);
  assert.match(saidOf(job, far.j), /^Too late: they are in the lifeboat/);
  assert.ok(Math.abs(far.j.t - (job.wave - boat)) < 0.2 && c.s.crashed === 0 && Math.round(c.rig.boat) === 9, `lost after ${far.j.t} s, ${c.rig.boat} in the boat`);
  // the wave let go so that the ninth is in as late as the nine wait for anybody: up a second and a half after that, and over it
  const notes = {}, early = await flyJob(c, job, (x) => { stranger()(x); Object.assign(notes, x.m); });
  assert.equal(early.now, JOB.done);
  const wave = Math.ceil((job.wave - notes.inEta + last + 0.3) * 50) / 50, late = await flyJob(c, { ...job, wave }, (x) => { stranger()(x); Object.assign(notes, x.m); });
  t.diagnostic(`the wave ${wave} s after the start: the ninth in ${notes.inEta.toFixed(1)} s before the crest; ${saidOf(job, late.j)}, ${late.got[1].toFixed(0)} m over it`);
  assert.ok(notes.inEta > last && notes.inEta < last + 1.5, `${notes.inEta}`);
  assert.equal(late.now, JOB.done, saidOf(job, late.j));
  assert.equal(c.s.crashed, 0);
  // and a little later than that the last three are in the boat, and not in a craft that cannot get away any more
  const gone = await flyJob(c, { ...job, wave: wave - 4 }, stranger());
  assert.equal(gone.now, JOB.lost);
  assert.match(saidOf(job, gone.j), /^Too late/);
  // and what the dispatcher says last is so: with some aboard, not that all nine are in the boat
  assert.match(Radio.last(job, RADIO, { done: false, mark: 0, why: Math.round(gone.j.why), aboard: c.rig.aboard }), new RegExp(`^${['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'][c.rig.aboard]} with you, the rest riding over it in an orange boat`));
  assert.match(Radio.last(job, RADIO, { done: false, mark: 0, why: 1, aboard: 0 }), /^All nine are dry/);
  assert.match(Radio.last(job, RADIO, { done: false, mark: 0, why: 1 }), /^All nine are dry/);
  assert.ok(c.rig.aboard >= 5 && c.rig.aboard < 9 && c.rig.aboard + c.rig.boat === 9 && c.s.crashed === 0, `${c.rig.aboard} aboard, ${c.rig.boat} in the boat`);
});

test('Once Round, three ways: high over the thick air, done; low, done well; low and through the sound barrier, beautifully', { skip: noCore }, async (t) => {
  const job = jobOf('once-round'), told = {};
  for (const way of ['high', 'low', 'bold']) {
    const c = await core(), r = told[way] = await flyJob(c, job, (x) => PLAYERS['once-round']({ ...x, high: way === 'high', bold: way === 'bold' }));
    t.diagnostic(`${way}: ${saidOf(job, r.j)} (${lapClock(r.t)}): ${job.asks.map((q, i) => `${r.stands[i] > 0 ? '+' : '-'} ${q.words} ${gotWords(q, r.got[i], c.ret)}`).join(' | ')}; saved ${r.saved}; Mach ${c.s.mach.toFixed(2)} at the line`);
    assert.equal(r.now, JOB.done, saidOf(job, r.j));
  }
  assert.deepEqual([told.high.mark, told.low.mark, told.bold.mark], [1, 2, 3]);
  assert.ok(told.high.got[2] < 0.2, `${told.high.got[2]} of the way round under 60 m, by one who flew at 85`);
  assert.ok(told.bold.t < 90 && told.low.t > 120, `${told.bold.t.toFixed(1)} s and ${told.low.t.toFixed(1)} s`);
  assert.equal(told.bold.saved + told.low.saved + told.high.saved, 0, 'the guard had it');
  // nothing touched, it goes round at the 120 m/s it begins with, and is too slow: lost, by the clock; the power opened and nothing else, it is light, climbs out of
  // its air and over the walls, and that is lost three seconds on, with what to say of each
  const idle = await flyJob(await core(), job, () => {});
  assert.equal(idle.now, JOB.lost);
  assert.match(saidOf(job, idle.j), /^Three and a half minutes/);
  assert.ok(Math.abs(idle.t - 210) < 0.05 && idle.got[0] > 0.7 && idle.got[0] < 0.95, `${idle.t} s, ${idle.got[0]} of the way round`);
  const gone = await flyJob(await core(), job, ({ h }) => { h.throttle = 1; });
  assert.equal(gone.now, JOB.lost);
  assert.match(saidOf(job, gone.j), /^Out of the wheel/);
  assert.ok(gone.t < 60, `${gone.t} s`);
  t.diagnostic(`nothing touched: lost at ${clock(idle.t)}, ${(idle.got[0] * 31.416).toFixed(1)} km round; the power alone: out of the wheel and lost at ${clock(gone.t)}`);
  // nerve counts about the Ring here: nothing for flying high; on one's shadow or not, a little for being low; and through the sound barrier low, the most
  const acts = (r) => r.acts.map((e) => ACTS[e.act].id);
  t.diagnostic(`nerve: high ${points(told.high.nerve)}; low ${points(told.low.nerve)} (${acts(told.low)}); bold ${points(told.bold.nerve)} (${acts(told.bold)})`);
  assert.equal(told.high.nerve, 0);
  assert.ok(acts(told.bold).includes('bang') && told.bold.nerve > told.low.nerve && told.bold.nerve > 1000, `${told.bold.nerve} for ${acts(told.bold)}`);
  assert.ok(nerveOf(job).length > 40 && nerveOf(job) !== nerveOf(jobOf('between-appointments')) && nerveOf(jobOf('night-shift')) === '');
});

test('Night Shift, three ways: down on the cross, done well; braking later, in a minute and a half, beautifully; and down short of the pad is not down on a pad', { skip: noCore }, async (t) => {
  const job = jobOf('night-shift'), told = {};
  for (const way of ['steady', 'bold']) {
    const c = await core(), r = told[way] = await flyJob(c, job, (x) => PLAYERS['night-shift']({ ...x, bold: way === 'bold' }));
    t.diagnostic(`${way}: ${saidOf(job, r.j)} (${lapClock(r.t)}): ${job.asks.map((q, i) => `${r.stands[i] > 0 ? '+' : '-'} ${q.words} ${gotWords(q, r.got[i], c.ret)}`).join(' | ')}; down at ${c.deck.tdSink.toFixed(2)} m/s, ${c.s.prop.toFixed(0)} kg left; saved ${r.saved}`);
    assert.equal(r.now, JOB.done, saidOf(job, r.j));
    assert.ok(c.deck.tdSink < 0.5 && c.deck.tdOff < 1 && Math.round(c.deck.tdPad) === 1, `${c.deck.tdSink} m/s, ${c.deck.tdOff} m from pad ${c.deck.tdPad + 1}'s middle`);
  }
  assert.deepEqual([told.steady.mark, told.bold.mark], [2, 3]);
  assert.ok(told.bold.t < 90 && told.steady.t > 90 && told.steady.t < 110, `${told.bold.t.toFixed(1)} s and ${told.steady.t.toFixed(1)} s`);
  // on the bare deck two hundred metres short: down, whole, and nothing done; and there it sits until the tank's rule ends it, which nothing does on its wheels
  const c = await core(), short = await flyJob(c, job, (x) => PLAYERS['night-shift']({ ...x, short: true }), 150);
  assert.ok(c.deck.onDeck > 0.5 && c.s.crashed < 0.5 && Math.abs(c.deck.sectorS - 200) < 6, `on the deck ${c.deck.onDeck}, ${c.deck.sectorS} m from pad 2`);
  assert.deepEqual([short.now, short.stands[0]], [JOB.on, 0]);
  // hands off it stops and hovers where it is, 190 m up, until the tank is as low as the job lets it be; and the autoland, called, loses it
  const idle = await flyJob(c, job, () => {});
  assert.equal(idle.now, JOB.lost);
  assert.match(saidOf(job, idle.j), /^That was the tank/);
  assert.ok(idle.t > 150 && idle.t < 300, `${idle.t} s`);
  const crew = await flyJob(c, job, ({ c: core_, s }) => { if (s.t > 1235 && Math.round(s.auto) === AUTO.off) core_.auto(AUTO.autoland); });
  assert.match(saidOf(job, crew.j), /^The crew has it/);
});

test('Night Shift is flown in the Earth\'s shadow, from the fix until five minutes on; and no other job has an hour that is not its start point\'s', { skip: noCore }, async () => {
  const c = await core(), job = jobOf('night-shift');
  assert.deepEqual(Object.keys(JOB_HOURS), ['night-shift']);
  assert.equal(jobHour('once-round'), null);
  assert.equal(c.m._oc_scene(SCENE[job.scene]), 1);
  assert.equal(c.m._oc_sky_set_epoch(jobHour(job.id)), 1);
  for (let t = 0; t <= 300; t += 60) {
    c.m._oc_step(t ? 3000 : 0);   // none: the Sun where the new hour has it
    const s = c.read(), sun = [s.sunE, s.sunN, s.sunU], r = [s.ringE, s.ringN, s.ringU + 6371000], along = r[0] * sun[0] + r[1] * sun[1] + r[2] * sun[2], off = Math.sqrt(r[0] ** 2 + r[1] ** 2 + r[2] ** 2 - along * along);
    assert.ok(along < -6e6 && off < 6371000 - 3.5e6, `${t} s on: ${(-along / 1000).toFixed(0)} km behind the Earth, ${(off / 1000).toFixed(0)} km from the middle of its shadow`);
  }
  // at the core's own hour, which is the start point's, the Sun is on it
  c.m._oc_sky_set_epoch(hourOf(job.scene));
  c.m._oc_step(0);
  const s = c.read(), r = [s.ringE, s.ringN, s.ringU + 6371000];
  assert.ok(r[0] * s.sunE + r[1] * s.sunN + r[2] * s.sunU > 0, 'the start point\'s own hour is in the shadow too');
});

test('down to a pad in the hold: when to hold the stick and when to let go is said all the way, by how far the craft takes to stop; and down beside the pad, that it is not the pad', () => {
  const at = (sectorS, along, height, more = {}) => padWay({ sectorS, c: 0, height, along, across: 0, onDeck: 0, ...more }, 1);
  // 94 m/s, 3.4 km out, as it begins: it would stop 2.5 km on, as the core does (2,462 m: measured), which is a kilometre short: the stick is to be held
  assert.ok(Math.abs(stopsIn(94.1) - 2462) < 20 && Math.abs(stopsIn(116.4) / 4374 - 1) < 0.05 && Math.abs(stopsIn(122.6) / 5492 - 1) < 0.05, `${stopsIn(94.1)}, ${stopsIn(116.4)}, ${stopsIn(122.6)} m to stop in`);
  assert.equal(at(3425, -94, 200).hint, 'Hold W: as it goes it would stop 1.0 km short of pad 2');
  assert.equal(at(800, -40, 150).hint, 'Hold W: as it goes it would stop 360 m short of pad 2 · −: sink', 'and too high for how near it is, to sink');
  assert.equal(at(stopsIn(94) + 60, -94, 150).hint, 'Let go now: it stops over pad 2 by itself');
  assert.match(at(1500, -94, 120).hint, /^Let go: it will stop 1\.0 km past pad 2, and S brings it back$/);
  assert.equal(at(300, -1, 40).hint, 'Stopped 300 m short of pad 2: W, a little');
  assert.equal(at(-80, 0, 30).hint, 'Stopped 80 m past pad 2: S, a little');
  assert.equal(at(3, 0, 22).hint, 'Over pad 2: hold −, and it sets itself down');
  // on a screen there are no keys in it; and it is the hold's own braking it reckons with
  for (const d of [[3425, -94, 200], [1500, -94, 120], [300, -1, 40], [-80, 0, 30], [3, 0, 22]]) assert.doesNotMatch(padWay({ sectorS: d[0], c: 0, height: d[2], along: d[1], across: 0, onDeck: 0 }, 1, { touch: true }).hint, /(^|[\s,:])[WS=−]([\s,:]|$)/);
  assert.equal(HOLD_BRAKES, Number(readFileSync(join(here, '..', '..', 'core', 'deck.cpp'), 'utf8').match(/A_HOLD = ([\d.]+);/)[1]));
  // down on the floor: on the pad nothing more to say; 200 m short of it, that, and the way off again and to it
  assert.deepEqual(at(2, 0, 2.9, { onDeck: 1 }), { line: null, hint: '' });
  const off = at(200, 0, 2.9, { onDeck: 1 });
  assert.equal(off.line, 'Down, but 200 m from pad 2: = lifts off again');
  assert.equal(off.hint, 'pad 2 is the ring of lights ahead: up, W to it, and − over its cross');
  assert.match(padWay({ sectorS: 400 + 30, c: 40, height: 2.9, along: 0, across: 0, onDeck: 1 }, 2).line, /^Down, but 50 m from pad 3/);
});

test('a ghost: a lap kept twice a second in whole numbers, small enough for the browser, read again as it was; and how far ahead of it one is', () => {
  const lap = new Lap(), round = 2 * Math.PI * 5000;
  // 150 s round at 209 m/s, weaving, the nose and the wings moving; marked at every frame, kept twice a second
  for (let t = 0; t <= 150.001; t += 1 / 60) lap.mark(t, { sectorS: ((7854 - 209.44 * t + round + round / 2) % round) - round / 2, c: 80 * Math.sin(t / 9), height: 40 + 12 * Math.sin(t / 4), heading: 180 - 3 * Math.sin(t / 9) }, { pitch: 2 * Math.cos(t / 4), bank: 20 * Math.cos(t / 9) }, (209.44 * t) / round);
  assert.equal(lap.marks.length, 301);
  assert.equal(lap.t, 150);
  const kept = JSON.stringify(packed(lap));
  assert.ok(kept.length < 12000, `${kept.length} characters for a lap of 150 s`);
  const again = unpacked(JSON.parse(kept));
  for (const t of [0, 0.25, 31.7, 99.99, 149.9]) {
    const a = lap.at(t), b = again.at(t);
    a.forEach((v, k) => assert.ok(Math.abs(v - b[k]) < (k === 6 ? 2e-4 : 0.11), `at ${t} s, number ${k}: ${v} and ${b[k]}`));
  }
  // across the place where the way round begins again, and where the heading does, it goes the short way
  const seam = lap.marks.findIndex((m, i) => i && Math.abs(m[0] - lap.marks[i - 1][0]) > 1000), mid = lap.at((seam - 0.5) * EVERY);
  assert.ok(seam > 0 && Math.abs(Math.abs(mid[0]) - round / 2) < 60, `${mid[0]} m round, half way between ${lap.marks[seam - 1][0]} and ${lap.marks[seam][0]}`);
  assert.ok(Math.abs(Math.abs(new Lap([[0, 0, 0, 179, 0, 0, 0], [0, 0, 0, -179, 0, 0, 0.1]]).at(0.25)[3]) - 180) < 1e-9);
  assert.equal(lap.at(-1), null);
  assert.equal(lap.at(150.2), null);
  // ahead of it: the same way round sooner
  assert.ok(Math.abs(ahead(lap, 70, 0.5) - 5) < 0.01, `${ahead(lap, 70, 0.5)} s ahead, half way round after 70 s where it took 75`);
  assert.ok(Math.abs(ahead(lap, 80, 0.5) + 5) < 0.01);
  assert.equal(ahead(lap, 10, 1.2), null, 'further than it ever came');
  assert.equal(aheadWords(4.96), '5.0 s ahead of your best');
  assert.equal(aheadWords(-0.31), '0.3 s behind your best');
  assert.equal(aheadWords(null), '');
  assert.equal(lapClock(104.96), '1:44.9');
  assert.equal(lapClock(59.99), '0:59.9');
  // kept by the job's name; what is not a lap is none; a page that may keep nothing goes on
  const box = {}, storage = () => ({ getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = v; } });
  assert.equal(loadGhost(storage, 'once-round'), null);
  assert.equal(keepGhost(storage, 'once-round', lap), true);
  assert.equal(loadGhost(storage, 'once-round').marks.length, 301);
  for (const bad of ['nonsense', '{}', '{"n":3,"v":[1,2]}', '{"n":2,"v":[1,2,3,4,5,6,7,1,2,3,4,5,6,0.5]}', '{"n":1e9,"v":[]}']) { box[keyOf('once-round')] = bad; assert.equal(loadGhost(storage, 'once-round'), null, bad); }
  const refuses = () => { throw new Error('no storage here'); };
  assert.equal(loadGhost(refuses, 'x'), null);
  assert.equal(keepGhost(refuses, 'x', lap), false);
  const { rows: _, ...first } = JOBS[0];
  assert.throws(() => readLog({ jobs: [{ ...first, ghost: true }] }), /wants a lap/);
  assert.throws(() => readLog({ jobs: [{ ...first, nerve: 'ring' }] }), /begins in the Ring/);
});

test('a ghost stands in the picture where the craft was: its own mark is where it is and lies as it lies, and an old one is behind it on the same floor', { skip: noCore }, async () => {
  const c = await core(), job = jobOf('once-round'), seen = [];
  await flyJob(c, job, (x) => {
    PLAYERS['once-round'](x);
    const s = c.s, P = [s.siteE, s.siteN, s.siteU], f = floorOf(s, P), lap = new Lap();
    lap.mark(0, c.deck, c.ringAir, 0);
    if (seen.length % 50 === 20) x.h.roll = 1;   // leaning, now and then, so that a bank is among them
    seen.push({ P, f, along: c.deck.sectorS, mark: lap.marks[0], axes: bodyAxes([s.qw, s.qx, s.qy, s.qz]), t: s.t, s: { ringE: s.ringE, ringN: s.ringN, ringU: s.ringU, ringAxE: s.ringAxE, ringAxN: s.ringAxN, ringAxU: s.ringAxU } });   // the wheel as it stood then: it goes by at seven kilometres a second
  }, 30);
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  let most = 0;
  for (const e of seen) {
    const p = poseOf(e.mark, e.f, e.along, e.P);
    most = Math.max(most, Math.abs(e.mark[5]));
    assert.ok(far(p.at, e.P) < 0.01, `${far(p.at, e.P)} m from itself`);
    assert.ok(far(p.fwd, e.axes.fwd) < 0.02 && far(p.up, e.axes.down.map((v) => -v)) < 0.02, `at ${e.t}: its nose ${p.fwd} for ${e.axes.fwd}, its top ${p.up} against ${e.axes.down}, banked ${e.mark[5]}`);
  }
  assert.ok(most > 3, `banked ${most} degrees at the most`);
  // the first mark, seen from where the craft is at the end: behind it, which against the spin is spinward, as far as it has come, and as high over the floor as it was
  const a = seen[0], b = seen.at(-1), p = poseOf(a.mark, b.f, b.along, b.P), there = floorOf(b.s, p.at), chord = 2 * 5000 * Math.sin((a.along - b.along) / 10000);
  assert.ok(a.along - b.along > 3000 && Math.abs(there.h - a.mark[2]) < 0.2 && Math.abs(there.c - a.mark[1]) < 0.2, `${there.h} m up for ${a.mark[2]}, ${there.c} m from the middle for ${a.mark[1]}`);
  const way = [0, 1, 2].map((k) => p.at[k] - b.P[k]);
  assert.ok(way[0] * b.f.spin[0] + way[1] * b.f.spin[1] + way[2] * b.f.spin[2] > 2500 && Math.abs(far(p.at, b.P) - Math.abs(chord)) < 60, `${far(p.at, b.P)} m off, and the chord is ${chord}`);
});

// Ninety seconds from the street's start, by four who fly it: what each has banked, the most that ever stood beside the craft, and what the guard took.
test('the score tells who has flown: over the roofs, high in the street, let alone, and straight round for another', { skip: noCore }, async (t) => {
  const town = { mid: TOWN, turn: TURN }, street = (alt, speed) => ({ s, h, m }) => { const a = alongLine(s, { from: uv(1500, -142.5), to: uv(-1500, -142.5), alt }); player(s, h, m, { at: a.at, speed }); };
  const flown = {
    roofs: street(330, 150), careful: street(145, 110), alone: () => {},
    round: ({ s, h, m }) => racer(s, h, m, { town, rows: [{ v: -142.5, dir: -1 }, { v: 237.5, dir: 1 }], alt: 90, speed: 140 }),
    greedy: ({ s, h, m }) => racer(s, h, m, { town, rows: [{ v: -142.5, dir: -1 }, { v: 332.5, dir: 1 }], alt: 80, speed: 120 }),
  };
  const told = {};
  for (const [name, hand] of Object.entries(flown)) {
    const c = await core();
    assert.equal(c.m._oc_scene(SCENE.streets), 1);
    c.m._oc_guard(1);
    c.m._oc_hands(1);
    c.m._oc_nerve(NERVE.earth);
    c.read();
    const h = handsFor(c.s, c.deck, SAS), m = {}, news = new NerveNews(), r = told[name] = { bank: 0, most: 0, links: 0, lost: 0, saves: 0 };
    news.look(c.nerve, c.calls);
    for (let i = 0; i < 900; i++) {
      hand({ s: c.s, h, m });
      c.controls(h);
      c.step(5);
      if (c.nerve.worth > r.most) { r.most = c.nerve.worth; r.links = Math.round(c.nerve.links); }
      for (const e of news.look(c.nerve, c.calls)) if (e.end === END.saved) { r.lost += e.worth; r.saves++; }
    }
    r.bank = c.nerve.bank;
    t.diagnostic(`${name}: banked ${points(r.bank)}; at the most ${points(r.most)}, ${r.links} different; lost to the guard ${points(r.lost)}`);
  }
  assert.equal(told.roofs.most, 0);
  assert.ok(told.careful.bank > 100 && told.careful.bank < told.alone.bank / 3, 'who holds back gets little');
  assert.ok(told.round.bank > 2 * told.alone.bank && told.round.links >= 5, 'who comes straight round has more than twice what the start gives by itself');
  assert.ok(told.greedy.most > 2 * told.alone.bank && told.greedy.lost > told.greedy.bank, 'and who pushes on loses it');
});

test('left alone, each that can be lost is lost, and says why in a sentence', { skip: noCore }, async () => {
  const c = await core();
  const r = await flyJob(c, jobOf('between-appointments'), () => {});
  assert.equal(r.now, JOB.lost);
  assert.match(saidOf(jobOf('between-appointments'), r.j), /^Four minutes are up/);
  const s = await flyJob(c, jobOf('knock-gently'), ({ s }) => { if (s.t > 1102) c.auto(AUTO.dock); });
  assert.match(saidOf(jobOf('knock-gently'), s.j), /^The crew has it/);
  const st = await flyJob(c, jobOf('stones'), () => {});
  assert.equal(st.now, JOB.lost);
  assert.match(saidOf(jobOf('stones'), st.j), /^One of them has knocked at the port/);
  assert.ok(Math.abs(st.j.t - jobOf('stones').stones.soon) < 15 && c.stones.struck === 1, `after ${st.j.t} s`);
  const q = await flyJob(c, jobOf('the-quiet-one'), ({ s, h }) => { h.gear = true; h.brake = s.onGround > 0.5 ? 1 : 0; });
  assert.equal(q.now, JOB.lost);
  assert.match(saidOf(jobOf('the-quiet-one'), q.j), /not runway 17C|craft is lost/);
});
