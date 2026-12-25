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
import { bodyAxes } from '../src/frames.js';
import { DECK_OUT } from '../src/deck-hud.js';
import { DOCK_OUT } from '../src/dock-hud.js';
import { ACT, ACTS, CALLS_OUT, DONE_OUT, END, NERVE, NERVE_NO, NERVE_OUT, NerveNews, actWords, keepBest, loadBest, points } from '../src/game-nerve.js';
import { ASKS, FIELDS, JOB, JOBS, JOB_OUT, JOB_ROWS_OUT, KEPT, MARKS, RADIO, ROWS, WAYS, aheadWords, beginJob, gotWords, jobOf, keepDone, lapClock, lineOf, loadLog, nerveOf, nextJob, readLog, rowOf, saidOf } from '../src/game-jobs.js';
import { EVERY, Lap, ahead, keepGhost, keyOf, loadGhost, packed, poseOf, unpacked } from '../src/game-ghost.js';
import { Radio } from '../src/game-radio.js';
import { moments, reelOf } from '../src/game-reel.js';
import { JOB_HOURS, hourOf, jobHour } from '../src/hours.js';
import { HOVER, HOVER_OUT } from '../src/hover-hud.js';
import { HELP_PAGES } from '../src/input.js';
import { RangeLand, mapFrom } from '../src/range-land.js';
import { RIG_OUT } from '../src/rig-shape.js';
import { RING_AIR_OUT } from '../src/ring-air.js';
import { floorOf } from '../src/ring-fly.js';
import { SCENE, handsFor } from '../src/scenes-cards.js';
import { SEA_OUT } from '../src/sea-level.js';
import { alongLine, floorHand, ontoLine, player, racer } from './player.mjs';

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
  for (const j of JOBS) {
    const said = j.text.join(' ');
    assert.ok(said.length <= 230, `${j.name}: ${said.length} characters, more than three seconds and a glance`);
    for (const t of j.text) assert.match(t, /^[A-Z].*[.!?]$/, t);
    for (const q of j.asks) {
      if (q.line) assert.ok(q.line.length <= 64, `${j.name}: "${q.line}"`);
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
    const heard = [...j.asks.map((q) => q.said).filter(Boolean), ...(j.count || []), ...(j.left || []).map((x) => x[1]), ...(j.after || []).map((x) => x[1]), ...j.done, ...(j.gone ? [j.gone] : [])];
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
  c.addBlock('ringAir', '_oc_ring_air_out', '_oc_ring_air_out_len', RING_AIR_OUT);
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

test('the Milk Run goes along the Way: into the gorge, round its bends, over the lake, and to a hut on level ground', { skip: noCore }, async () => {
  const c = await core(), land = new RangeLand(c), map = mapFrom(START.lat, START.lon), job = jobOf('the-milk-run');
  const told = job.asks.filter((q) => q.ask === 'pass').map((q) => {
    const [x, y, h] = map.of([q.e, q.n, q.u]), w = land.way.reduce((a, b) => (Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a));
    return { along: w.along, off: Math.hypot(w.x - x, w.y - y), over: h - w.z, w, q };
  });
  for (let i = 1; i < told.length; i++) assert.ok(told[i].along > told[i - 1].along + 2000, 'in their order');
  const [gorge, bends, lake, hut] = told;
  for (const t of [gorge, bends]) assert.ok(t.w.rim > 500 && t.off < 5 && t.over > 80 && t.over < 200 && t.q.within < t.w.rim, `${t.q.words}: ${t.off.toFixed(0)} m off, ${t.over.toFixed(0)} up, walls of ${t.w.rim.toFixed(0)}`);
  assert.ok(lake.off < 5 && land.way.some((w) => w.along > lake.along && w.along < lake.along + 3000 && w.floor > 500), 'no lake there');
  assert.ok(hut.off > 60 && hut.off < hut.w.floor && hut.over > 20 && hut.over < 60, `the hut ${hut.off.toFixed(0)} m off the Way, on a floor ${hut.w.floor.toFixed(0)} m to a side`);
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
  // up the valley and through the gorge, low along the river, over the lake, and slower for the hut
  'the-milk-run': ({ s, h, m, c }) => {
    const land = (m.land ??= new RangeLand(c)), map = (m.map ??= mapFrom(START.lat, START.lon)), way = land.way, [x, y] = map.of([s.siteE, s.siteN, s.siteU]);
    m.at ??= 0;
    const ahead = (w) => (w.x - x) * w.hx + (w.y - y) * w.hy;
    while (m.at < 1400 && ahead(way[m.at]) < 2.5 * s.tas && Math.hypot(way[m.at].x - x, way[m.at].y - y) < 9000) m.at++;
    const w = way[m.at], hut = w.along > 29000, up = hut ? Math.min(885, w.z + 34) : w.z + 26, at = map.at(hut ? -5038 : w.x, hut ? 6674 : w.y, up);   // so far from the runway its up is not theirs
    player(s, h, m, { at: [at[0], at[1], up], speed: w.along > 23500 ? 145 : 235 });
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
  // from the autoland's fix to the pad in the deck's hold: the stick held forward while the craft should go faster than it does and let go to slow down, which the
  // hold does by itself; down a slope to twenty metres over the pad; the last of the way on a little stick; and the lever down once it stands over the cross
  // (bold: braking later; short: down two hundred metres before the pad, on the bare deck)
  'night-shift': ({ h, deck: d, bold = false, short = false }) => {
    const to = d.sectorS - (short ? 200 : 0), far = Math.abs(to), v = -d.along * Math.sign(to), want = Math.min(95, Math.sqrt(2 * (bold ? 1.4 : 1) * Math.max(0, far - 8)));
    h.pitch = far > 60 ? (v < want - 1.5 ? -1 : 0) : -clamp((0.3 * to) / 10, -0.85, 0.85);
    h.roll = clamp(d.c * 0.03, -0.5, 0.5);
    const over = far < 4 && Math.abs(d.along) < 1.5, sink = over ? -8 : clamp(0.4 * (Math.min(200, 22 + 0.06 * far) - d.height), -8, 3);
    h.throttle = 0.5 + (Math.abs(sink) < 0.05 ? 0 : Math.sign(sink) * (0.12 + (0.88 * Math.min(8, Math.abs(sink))) / 8)) / 2;   // the lever: its middle holds the height
  },
  // round the Ring's floor against the spin, as somebody does it on a first evening: 40 m up at 200 m/s, which is well under the speed that weighs nothing
  // (high: over the thick air most of the way; bold: a practised hand at 400 m/s, which is faster than sound; faster still, and the guard takes the craft at a yoke)
  'once-round': ({ h, m, deck, c, high = false, bold = false }) => floorHand(deck, c.ringAir, h, m, bold ? { high: 35, speed: 400, fine: true } : { high: high ? 85 : 35, speed: 200 }),
};

// Flies one as the page does: put where it begins, the guard and nerve on, the hands free, the job begun; then its player, till it is over.
export async function flyJob(c, job, hand, most = job.minutes > 6 ? 2400 : 600) {
  c.m._oc_scene(0);
  assert.equal(c.m._oc_scene(SCENE[job.scene]), 1, job.scene);
  c.m._oc_guard(1);
  c.m._oc_nerve(NERVE.earth);
  c.m._oc_hands(1);
  c.read();
  if (Math.round(c.s.auto) !== AUTO.off) c.auto(AUTO.off);
  assert.equal(beginJob(c, job), true, `${job.name}: the core does not know what it asks`);
  const h = { ...handsFor(c.s, c.deck, SAS), ...(job.ready || {}) }, m = {}, t0 = c.s.t, news = new NerveNews(), acts = [], lines = new Set();
  news.look(c.nerve, c.calls);
  while (Math.round(c.job.now) === JOB.on && c.s.t - t0 < most) {
    hand({ c, s: c.s, h, m, dock: c.dock, deck: c.deck, job: c.job, stands: job.asks.map((_, i) => c.rows[`stands${i}`]) });
    c.controls(h);
    c.step(5);
    acts.push(...news.look(c.nerve, c.calls).filter((e) => e.act));
    const line = lineOf(job, c.job, c.rows);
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

test('Twenty Seconds beautifully: down soon, and up only as the wave is there', { skip: noCore }, async (t) => {
  const c = await core(), job = jobOf('twenty-seconds'), r = await flyJob(c, job, (x) => PLAYERS['twenty-seconds']({ ...x, bold: true }));
  t.diagnostic(`${saidOf(job, r.j)}: ${job.asks.map((q, i) => `${r.stands[i] > 0 ? '+' : '-'} ${q.words} ${gotWords(q, r.got[i], c.ret)}`).join(' | ')}; saved ${r.saved}`);
  assert.equal(r.now, JOB.done, saidOf(job, r.j));
  assert.equal(r.mark, 3);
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
  const q = await flyJob(c, jobOf('the-quiet-one'), ({ s, h }) => { h.gear = true; h.brake = s.onGround > 0.5 ? 1 : 0; });
  assert.equal(q.now, JOB.lost);
  assert.match(saidOf(jobOf('the-quiet-one'), q.j), /not runway 17C|craft is lost/);
});
