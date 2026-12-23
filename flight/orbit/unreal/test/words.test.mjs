// The game's words are the page's: the status line, its hint and the readouts, as the bridge writes them in C++
// (Bridge/Words.h), against the page's own functions given the same readouts, letter for letter, over flights that go
// everywhere (test/words_dump.cpp). What the bridge says of its own accord (the autoland, the Ring's air, the thrust
// vectoring, the director) comes after the page's lines, and is not judged here. MIT.
//
//     RTR_WORDS_DUMP=<the built rtr_words_dump> node --test flight/orbit/unreal/test/words.test.mjs

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { register } from 'node:module';
import { before, test } from 'node:test';
import { AUTO, OUT, SAS } from '../../web/src/core.js';
import { DOCK_OUT, dockLines, dockStatus } from '../../web/src/dock-hud.js';
import { DECK_OUT, deckLines, deckStatus } from '../../web/src/deck-hud.js';
import { fixed, fmtClock, fmtDistance, readouts, status } from '../../web/src/hud.js';
import { WALK_OUT } from '../../web/src/walk-core.js';
import { walkLines, walkStatus } from '../../web/src/walk-math.js';

const dump = process.env.RTR_WORDS_DUMP, skip = dump ? false : 'RTR_WORDS_DUMP is not set';
let R, moments = [], numbers = [];

before(async () => {
  if (skip) return;
  // its words are in the file that draws with three.js, which has nothing to do with them: an empty module stands for it
  register(`data:text/javascript,export async function resolve(s, c, next) { return s === 'three' ? { url: 'data:text/javascript,export {}', shortCircuit: true } : next(s, c); }`);
  R = await import('../../web/src/return-view.js').catch((e) => ({ why: e.message }));
  const lines = execFileSync(dump, { encoding: 'utf8', maxBuffer: 1 << 30 }).trim().split('\n').map((l) => JSON.parse(l));
  moments = lines.filter((l) => l.flight);
  numbers = lines.filter((l) => l.decimals !== undefined);
});

const named = (names, list) => { assert.equal(names.length, list.length, 'the page knows another number of readouts'); return Object.fromEntries(names.map((n, i) => [n, list[i]])); };

// what the page would show, put together as its main loop does: the first of its parts that has a status, else the flight's
function page(m) {
  const s = named(OUT, m.out), d = named(DOCK_OUT, m.dock), k = named(DECK_OUT, m.deck), r = named(R.RET_OUT, m.ret), hands = { brake: m.brake, throttle: m.throttle };
  if (m.walking) {
    const o = named(WALK_OUT, m.walk), st = walkStatus(o, m.warp);
    // the one difference meant: the mouse is always the walker's look in the game, with nothing to drag or click
    return { line: st.line, hint: st.hint.replace('drag or click: look', 'the mouse: look'), lines: walkLines(o, m.warp, null) };
  }
  const home = () => {
    const auto = Math.round(s.auto);
    if (auto === AUTO.off && m.homeward) { const own = status(s, m.warp, false, hands); return { line: own.line, hint: own.hint || 'Space: the crew flies home from here' }; }
    return auto === AUTO.return ? R.returnStatus(r, s, { skipping: Boolean(m.skipping) }) : null;
  };
  const st = dockStatus(s, d) || home() || deckStatus(s, k) || status(s, m.warp, false, hands);
  const warp = m.skipping ? 'MAX' : m.warp;
  return { ...st, lines: [...readouts(s, { warp, view: m.view, hands }).split('\n'), ...dockLines(s, d), ...R.returnHud(r, s), ...deckLines(s, k, false, m.lastCrew)] };
}

test('at every moment the game says what the page says', { skip }, (t) => {
  assert.ok(R.returnStatus, `the page's return-view.js will not load here: ${R.why}`);
  const seen = new Set(), wrong = [];
  for (const m of moments) {
    if (Math.round(m.out[OUT.indexOf('auto')]) === AUTO.autoland) continue;   // the bridge's own words
    const p = page(m);
    if (m.warp === 0) p.hint = 'paused · .: time runs again';
    const say = (what, ours, theirs) => { if (ours !== theirs) wrong.push(`${m.flight}, T ${m.out[0].toFixed(1)}: ${what}\n   game: ${ours}\n   page: ${theirs}`); };
    say('the line', m.line, p.line);
    say('the hint', m.hint, p.hint);
    p.lines.forEach((l, i) => say(`line ${i + 1}`, m.lines[i], l));
    seen.add(p.line.replace(/[\d.,]+/g, '#'));
  }
  t.diagnostic(`${moments.length} moments, ${seen.size} different status lines`);
  assert.equal(wrong.length, 0, `${wrong.length} differ, the first of them:\n${wrong.slice(0, 6).join('\n')}`);
  assert.ok(moments.length > 2000 && seen.size >= 40, `${moments.length} moments and ${seen.size} status lines are too few to say so`);
});

test('a number is written as the page writes it', { skip }, () => {
  assert.equal(numbers.length, 20000);
  for (const n of numbers) {
    assert.equal(n.num, n.number.toFixed(n.decimals), `num(${n.number}, ${n.decimals})`);
    assert.equal(n.fixed, fixed(n.number, n.decimals), `fixed(${n.number}, ${n.decimals})`);
    assert.equal(n.distance, fmtDistance(Math.abs(n.number)), `distance(${Math.abs(n.number)})`);
    assert.equal(n.clock, fmtClock(n.number), `clockTime(${n.number})`);
    assert.equal(n.wait, R.fmtWait(Math.abs(n.number)), `wait(${Math.abs(n.number)})`);
  }
});
