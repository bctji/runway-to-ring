// tools/play.mjs, the page played by real keys in the flight's own time: a key held for a second means what it means to a person,
// however slowly this machine draws, and a frame that is not painted is flown like one that is. Skipped without a built page or
// without Playwright and its Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { play } from '../../tools/play.mjs';

const page = fileURLToPath(new URL('../../build-web/index.html', import.meta.url));
let browser = true;
try { createRequire(import.meta.url)('playwright'); } catch { browser = false; }
const why = !existsSync(page) ? 'no built page: run tools/build.mjs' : !browser ? 'Playwright is not installed' : false;

test('a second of a key is a second of flight, painted or not', { skip: why, timeout: 300000 }, async () => {
  const out = mkdtempSync(join(tmpdir(), 'play-')), x = await play({ page, size: [640, 400], out });
  try {
    await x.tap(' ');                                   // the controls, from the title
    await x.run(1);
    const lever = () => x.p.evaluate(() => window.orbitSketch.ctx.input.hands.throttle);
    // the flight's clock, in steps of it (0.02 s), since it was last asked
    const steps = () => x.p.evaluate(() => { const C = window.playClock, t = window.orbitSketch.core.s.t, n = Math.round((t - (C.asked ?? t)) / 0.02); C.asked = t; return n; });
    // A frame is a step, each of them: not fifty in a second on the whole with one lost here and made up there. (From a clock
    // begun wherever the wall's stood, 20 ms was 20 give or take the last bit, and about every other frame flew none or two.)
    const each = await x.p.evaluate(async () => {
      const o = window.orbitSketch, out = [];
      for (let i = 0; i < 150; i++) { const t = o.core.s.t; await window.playClock.run(1, 20, false); out.push(Math.round((o.core.s.t - t) / 0.02)); }
      return out;
    });
    assert.deepEqual(each.filter((n) => n !== 1), [], `a step in every frame: ${each.join('')}`);
    // And where the clock's number of milliseconds passes a power of two, which is where the step was lost: a number that is
    // not whole has one bit fewer for its fraction from there on, the frame across it was 20 ms less that bit, and the page,
    // which flies whole steps of what it is owed, flew none in it and stayed one behind. Whole milliseconds cross it whole.
    const across = await x.p.evaluate(async () => {
      const o = window.orbitSketch, from = performance.now(), to = 2 ** Math.ceil(Math.log2(from + 1)) + 100, odd = [];
      for (let i = 0; performance.now() < to; i++) { const t = o.core.s.t; await window.playClock.run(1, 20, false); const n = Math.round((o.core.s.t - t) / 0.02); if (n !== 1) odd.push([performance.now(), n]); }
      return { from, to, odd, owed: o.state.debt };
    });
    assert.deepEqual([across.odd, across.owed], [[], 0], `from ${across.from} ms to ${across.to}: frames that were not a step [at, steps], and what the page is left owing`);
    assert.ok(Number.isInteger(across.from), `the clock counts in whole milliseconds: ${across.from}`);
    await steps();
    await x.hold('=', 1);
    assert.equal(await steps(), 50, 'a key held for a second is held for fifty steps of the flight');
    assert.ok(Math.abs(await lever() - 0.6) < 0.03, `the throttle goes up 0.6 in a second (input.js): ${await lever()}`);
    await x.run(1);
    assert.equal(await steps(), 50, 'a second run');
    await x.until('false', 1, 0.25);
    assert.equal(await steps(), 50, 'a second waited for what does not come, looked for every quarter of one');
    await x.tap('=');
    assert.equal(await steps(), 7, 'a tap: 0.08 s down and 0.05 s after');
    // The page stands for three frames (as it does for its shaders at another place, for as long as this machine takes): they
    // are not flight, and ten frames asked for are ten flown.
    const stood = await x.p.evaluate(async () => {
      const o = window.orbitSketch, was = o.state.stood, t = o.core.s.t;
      let k = 3;
      o.state.held = { until: () => --k < 0, words: 'held by a test' };
      await window.playClock.run(10, 20, false);
      return [o.state.stood - was, Math.round((o.core.s.t - t) / 0.02)];
    });
    assert.deepEqual(stood, [3, 10], 'frames stood in, steps flown');
    // the same second and a bit twice from the same place, painted and not, in one piece and frame by frame: the same flight to
    // the last bit, from the start itself (nothing is put right by hand in between)
    const again = async (paint, piece) => {
      await x.start(2);
      await x.down('d');
      await x.p.evaluate(async ([draw, k]) => { for (let i = 0; i < 12; i += k) await window.playClock.run(k, 20, draw); }, [paint, piece]);
      await x.up('d');
      await x.run(1);
      return x.p.evaluate(() => [window.orbitSketch.core.hash(), window.orbitSketch.core.s.t, window.orbitSketch.core.s.roll]);
    };
    const unseen = await again(false, 12), seen = await again(true, 12), singly = await again(false, 1);
    assert.deepEqual(seen, unseen);
    assert.deepEqual(singly, unseen);
    assert.ok(unseen[2] > 0.3, `D banks it to the right: ${unseen[2]}`);
    // a picture takes no time of the flight
    await steps();
    const before = await x.p.evaluate(() => window.orbitSketch.core.hash());
    assert.ok(existsSync(await x.shot('still')));
    assert.deepEqual([await steps(), await x.p.evaluate(() => window.orbitSketch.core.hash())], [0, before], 'a picture is of the moment');
    // what it says of a small window: nothing over the craft; and a picture is a picture
    assert.ok((await x.covered()).share < 0.02, JSON.stringify(await x.covered()));
    assert.ok(existsSync(await x.shot('there')));
    assert.match(await x.line(), /^HAND · /);
    assert.deepEqual(x.faults(), []);
  } finally { await x.close(); rmSync(out, { recursive: true, force: true }); }
});
